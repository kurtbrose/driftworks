#include "SpinDrum.h"

#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Engine.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, HabitatDrum, "HabitatDrum");

namespace
{
constexpr double Radius = 16;
constexpr double HalfLength = 30;
constexpr double Step = 1.0 / 240;
constexpr double Spin = 2 * UE_DOUBLE_PI / 38;
constexpr double Cm = 100;
constexpr double PatrolLanes[] = {-2.30, -2.23, -2.16, -2.09, -1.38, -1.33, -1.28, -1.23};

struct FBuilding
{
    double X, Angle, Width, Depth, Height;
    uint32 Color;
};

constexpr FBuilding Buildings[] = {
#include "DrumLayout.inl"
};

FVector Radial(double Angle)
{
    return FVector(0, FMath::Cos(Angle), FMath::Sin(Angle));
}

FVector WallVelocity(const FVector& Position, double Omega)
{
    return FVector::CrossProduct(FVector(Omega, 0, 0), Position);
}

FDrumBody MakeBody(double X, double Angle, double Omega = Spin)
{
    const FVector Position = FVector(X, 0, 0) + Radius * Radial(Angle);
    return {Position, WallVelocity(Position, Omega), true};
}

FTransform BuildingFrame(const FBuilding& Building, double Phase)
{
    const FVector Out = Radial(Building.Angle + Phase);
    return FTransform(FRotationMatrix::MakeFromXZ(FVector::ForwardVector, -Out).ToQuat(),
        FVector(Building.X, 0, 0) + Radius * Out);
}

void ContactBuilding(FDrumBody& Body, const FVector& Previous, const FBuilding& Building,
    double Phase, double Omega)
{
    const FTransform Frame = BuildingFrame(Building, Phase);
    const FVector A = BuildingFrame(Building, Phase - Omega * Step).InverseTransformPosition(Previous);
    const FVector B = Frame.InverseTransformPosition(Body.Position);
    const FVector Low(-Building.Width / 2 - .3, -Building.Depth / 2 - .3, -1.8);
    const FVector High(-Low.X, -Low.Y, Building.Height);
    const FVector RoofNormal = Frame.GetUnitAxis(EAxis::Z);
    if (B.Z >= High.Z && B.Z <= High.Z + 1e-5 &&
        B.X >= Low.X && B.X <= High.X && B.Y >= Low.Y && B.Y <= High.Y &&
        FVector::DotProduct(Body.Velocity - WallVelocity(Body.Position, Omega), RoofNormal) <= 1e-6)
    {
        Body.Grounded = true;
        return;
    }

    double Enter = 0, Leave = 1, Sign = 0;
    int32 Axis = INDEX_NONE;
    for (int32 I = 0; I < 3; ++I)
    {
        const double Delta = B[I] - A[I];
        if (FMath::Abs(Delta) < 1e-12)
        {
            if (A[I] < Low[I] || A[I] > High[I])
                return;
            continue;
        }
        const double Near = ((Delta > 0 ? Low[I] : High[I]) - A[I]) / Delta;
        const double Far = ((Delta > 0 ? High[I] : Low[I]) - A[I]) / Delta;
        if (Near >= Enter)
        {
            Enter = Near;
            Axis = I;
            Sign = Delta > 0 ? -1 : 1;
        }
        Leave = FMath::Min(Leave, Far);
    }
    if (Axis == INDEX_NONE || Enter > Leave || Enter > 1)
        return;

    FVector Hit = FMath::Lerp(A, B, Enter);
    Hit[Axis] += Sign * 1e-7;
    FVector LocalNormal = FVector::ZeroVector;
    LocalNormal[Axis] = Sign;
    const FVector Normal = Frame.TransformVectorNoScale(LocalNormal);
    Body.Position = Frame.TransformPosition(Hit);
    const double Into = FVector::DotProduct(Body.Velocity - WallVelocity(Body.Position, Omega), Normal);
    Body.Velocity -= FMath::Min(Into, 0.0) * Normal;
    Body.Grounded |= Axis == 2 && Sign > 0;
}

void Advance(FDrumBody& Body, const FVector& Walk, bool Jump, double Phase, double Omega,
    bool WithBuildings = true)
{
    const FVector Previous = Body.Position;
    if (Body.Grounded)
    {
        const FVector Out = FVector(0, Previous.Y, Previous.Z).GetSafeNormal();
        const FVector Around = FVector::CrossProduct(FVector::ForwardVector, Out);
        const FVector Change = Walk + WallVelocity(Previous, Omega) - Body.Velocity;
        Body.Velocity.X += FMath::Clamp(Change.X, -18 * Step, 18 * Step);
        Body.Velocity += Around * FMath::Clamp(FVector::DotProduct(Change, Around), -18 * Step, 18 * Step);
        if (Jump)
            Body.Velocity -= Out * 4;
    }
    Body.Position += Step * Body.Velocity;
    Body.Grounded = false;
    const FVector RadialPosition(0, Body.Position.Y, Body.Position.Z);
    if (RadialPosition.SizeSquared() >= Radius * Radius)
    {
        const FVector Out = RadialPosition.GetSafeNormal();
        Body.Position = FVector(Body.Position.X, 0, 0) + Radius * Out;
        Body.Velocity -= FMath::Max(FVector::DotProduct(Body.Velocity, Out), 0.0) * Out;
        Body.Grounded = true;
    }
    if (FMath::Abs(Body.Position.X) > HalfLength)
    {
        Body.Position.X = FMath::Clamp(Body.Position.X, -HalfLength, HalfLength);
        if (Body.Position.X * Body.Velocity.X > 0)
            Body.Velocity.X *= -.15;
    }
    if (WithBuildings)
        for (const FBuilding& Building : Buildings)
            ContactBuilding(Body, Previous, Building, Phase, Omega);
}

FVector LocalUp(const FDrumBody& Body)
{
    return FVector(0, -Body.Position.Y, -Body.Position.Z).GetSafeNormal();
}

void TestPhysics()
{
    FDrumBody Body = MakeBody(0, -UE_DOUBLE_PI / 2);
    for (int32 I = 0; I < 2400; ++I)
        Advance(Body, FVector::ZeroVector, false, 0, Spin, false);
    checkf(Body.Grounded && Body.Position.Y > 10, TEXT("Deck should carry the body around"));
    Advance(Body, FVector::ZeroVector, true, 0, Spin, false);
    const FVector BallisticVelocity = Body.Velocity;
    for (int32 I = 0; I < 120; ++I)
        Advance(Body, FVector(8, 3, 0), false, 0, Spin, false);
    checkf(!Body.Grounded && Body.Velocity == BallisticVelocity, TEXT("Airborne velocity must be inertial"));
    for (int32 I = 0; I < 4000 && !Body.Grounded; ++I)
        Advance(Body, FVector::ZeroVector, false, 0, Spin, false);
    checkf(Body.Grounded, TEXT("Jump should return to the drum"));

    FDrumBody Stopped = MakeBody(0, -UE_DOUBLE_PI / 2, 0);
    Advance(Stopped, FVector::ZeroVector, true, 0, 0, false);
    for (int32 I = 0; I < 120; ++I)
        Advance(Stopped, FVector::ZeroVector, false, 0, 0, false);
    checkf(!Stopped.Grounded && Stopped.Velocity.Z > 3.9, TEXT("Stopped drum jump should float"));

    const FBuilding& Building = Buildings[0];
    FDrumBody Falling{BuildingFrame(Building, 0).TransformPosition(FVector(0, 0, Building.Height + 1)),
        FVector(0, 0, -8), false};
    for (int32 I = 0; I < 60; ++I)
        Advance(Falling, FVector::ZeroVector, false, 0, 0);
    checkf(Falling.Grounded && FMath::Abs(Falling.Position.Z + Radius - Building.Height) < .001,
        TEXT("Building roof should support a landing"));
    UE_LOG(LogTemp, Display, TEXT("SPIN_DRUM_PHYSICS_OK"));
}
}

ASpinDrumMode::ASpinDrumMode()
{
    DefaultPawnClass = ASpinDrumPawn::StaticClass();
}

ASpinDrumPawn::ASpinDrumPawn()
{
    PrimaryActorTick.bCanEverTick = true;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("InertialOrigin")));
    Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
    Camera->SetupAttachment(RootComponent);
    Camera->SetFieldOfView(88);
    Drum = CreateDefaultSubobject<USceneComponent>(TEXT("RotatingDrum"));
    Drum->SetupAttachment(RootComponent);
}

void ASpinDrumPawn::BeginPlay()
{
    Super::BeginPlay();
    TestPhysics();
    Player = MakeBody(-24, -UE_DOUBLE_PI / 2);
    Camera->SetRelativeLocation(Cm * (Player.Position + 1.65 * LocalUp(Player)));

    UStaticMesh* Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
    UStaticMesh* Cylinder = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    auto AddMesh = [this](UStaticMesh* Mesh, const FVector& Position, const FQuat& Rotation,
        const FVector& Scale, const FLinearColor& Color)
    {
        auto* Piece = NewObject<UStaticMeshComponent>(this);
        Piece->SetupAttachment(Drum);
        Piece->SetStaticMesh(Mesh);
        Piece->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Piece->SetRelativeTransform(FTransform(Rotation, Cm * Position, Scale));
        auto* Material = Piece->CreateDynamicMaterialInstance(0);
        if (Material)
            Material->SetVectorParameterValue(TEXT("Color"), Color);
        Piece->RegisterComponent();
    };

    for (int32 I = 0; I < 96; ++I)
    {
        const double Angle = I * 2 * UE_DOUBLE_PI / 96;
        const FVector Out = Radial(Angle);
        const FQuat Rotation = FRotationMatrix::MakeFromXZ(FVector::ForwardVector, -Out).ToQuat();
        const FLinearColor DeckColor = I % 12 == 0 ? FLinearColor(.36f, .22f, .08f) :
            FLinearColor(.075f, .10f, .12f) * (I % 2 ? 1.2f : 1.f);
        AddMesh(Cube, Out * (Radius + .15), Rotation, FVector(62, 1.08, .30), DeckColor);
        for (double X : {-25., 0., 25.})
            AddMesh(Cube, FVector(X, 0, 0) + Out * (Radius - .025), Rotation,
                FVector(.13, 1.08, .05), FLinearColor(.22f, .33f, .34f));
    }
    for (double X : {-30.6, 30.6})
    {
        AddMesh(Cylinder, FVector(X, 0, 0), FQuat(FVector::RightVector, UE_DOUBLE_PI / 2),
            FVector(33, 33, 1), FLinearColor(.12f, .16f, .19f));
        AddMesh(Cube, FVector(X * .979, 0, 0), FQuat::Identity,
            FVector(.2, 26, .45), FLinearColor(.48f, .25f, .08f));
    }
    for (const FBuilding& Building : Buildings)
    {
        const FTransform Frame = BuildingFrame(Building, 0);
        const FLinearColor Color(FColor::FromHex(FString::Printf(TEXT("%06x"), Building.Color)));
        AddMesh(Cube, Frame.TransformPosition(FVector(0, 0, (Building.Height - .5) / 2)),
            Frame.GetRotation(), FVector(Building.Width, Building.Depth, Building.Height + .5), Color);
        AddMesh(Cube, Frame.TransformPosition(FVector(0, 0, Building.Height - .10)),
            Frame.GetRotation(), FVector(Building.Width + .12, Building.Depth + .12, .15), Color * 1.6f);
    }

    for (double X : {-24., -12., 0., 12., 24.})
    {
        auto* Light = NewObject<UPointLightComponent>(this);
        Light->SetupAttachment(Drum);
        Light->SetRelativeLocation(FVector(X * Cm, 0, 0));
        Light->SetIntensity(700000);
        Light->SetAttenuationRadius(3600);
        Light->SetCastShadows(false);
        Light->RegisterComponent();
    }

    const TCHAR* Meshes[] = {
        TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple.SKM_Manny_Simple"),
        TEXT("/Game/Characters/Mannequins/Meshes/SKM_Quinn_Simple.SKM_Quinn_Simple")
    };
    auto* Jog = LoadObject<UAnimSequence>(nullptr,
        TEXT("/Game/Characters/Mannequins/Anims/Unarmed/Jog/MF_Unarmed_Jog_Fwd.MF_Unarmed_Jog_Fwd"));
    for (int32 I = 0; I < 8; ++I)
    {
        Crew.Add(MakeBody(-20 + I * 5, PatrolLanes[I]));
        Heading.Add(I < 4 ? 1 : -1);
        auto* Person = NewObject<USkeletalMeshComponent>(this);
        Person->SetupAttachment(RootComponent);
        auto* Mesh = LoadObject<USkeletalMesh>(nullptr, Meshes[I % 2]);
        checkf(Mesh && Jog, TEXT("Run build.ps1 to install the template mannequins and jog animation"));
        Person->SetSkeletalMesh(Mesh);
        Person->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Person->RegisterComponent();
        Person->PlayAnimation(Jog, true);
        People.Add(Person);
    }
    UE_LOG(LogTemp, Display, TEXT("SPIN_DRUM_READY: %d crew, jog animation=%d"), People.Num(), Jog != nullptr);
}

void ASpinDrumPawn::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    const auto* PC = Cast<APlayerController>(GetController());
    if (!PC)
        return;

    float MouseX, MouseY;
    PC->GetInputMouseDelta(MouseX, MouseY);
    Attitude = (FQuat(Attitude.GetUpVector(), MouseX * .0025) *
        FQuat(Attitude.GetRightVector(), MouseY * .0025) * Attitude).GetNormalized();
    JumpQueued |= PC->WasInputKeyJustPressed(EKeys::SpaceBar);
    if (PC->WasInputKeyJustPressed(EKeys::T))
        SpinPaused = !SpinPaused;
    const double Omega = SpinPaused ? 0 : Spin;
    if (PC->WasInputKeyJustPressed(EKeys::R))
    {
        Player = MakeBody(-24, -UE_DOUBLE_PI / 2, Omega);
        Attitude = FQuat::Identity;
        EyeUp = FVector::UpVector;
        JumpQueued = false;
    }
    const double Forward = int(PC->IsInputKeyDown(EKeys::W)) - int(PC->IsInputKeyDown(EKeys::S));
    const double Right = int(PC->IsInputKeyDown(EKeys::D)) - int(PC->IsInputKeyDown(EKeys::A));
    const double Speed = PC->IsInputKeyDown(EKeys::LeftShift) ? 5.5 : 3.2;
    Accumulator += FMath::Min(double(DeltaSeconds), .10);
    while (Accumulator >= Step)
    {
        Phase = FMath::UnwindRadians(Phase + Omega * Step);
        const FVector Up = LocalUp(Player);
        FVector Walk = FVector::VectorPlaneProject(Attitude.GetForwardVector(), Up).GetSafeNormal() * Forward +
            FVector::VectorPlaneProject(Attitude.GetRightVector(), Up).GetSafeNormal() * Right;
        Walk = Walk.GetClampedToMaxSize(1) * Speed;
        Advance(Player, Walk, JumpQueued && Player.Grounded, Phase, Omega);
        JumpQueued = false;
        if (Player.Grounded)
        {
            EyeUp = LocalUp(Player);
            const FVector View = Attitude.GetForwardVector();
            const FVector DesiredUp = FVector::VectorPlaneProject(EyeUp, View).GetSafeNormal();
            const double Roll = FMath::Atan2(FVector::DotProduct(View, FVector::CrossProduct(Attitude.GetUpVector(), DesiredUp)),
                FVector::DotProduct(Attitude.GetUpVector(), DesiredUp));
            Attitude = (FQuat(View, FMath::Clamp(Roll, -1.2 * Step, 1.2 * Step)) * Attitude).GetNormalized();
        }
        for (int32 I = 0; I < Crew.Num(); ++I)
        {
            auto& Body = Crew[I];
            if (Body.Position.X * Heading[I] > 27)
                Heading[I] *= -1;
            const FVector Side = FVector::CrossProduct(FVector::ForwardVector, -LocalUp(Body));
            const double Angle = FMath::Atan2(Body.Position.Z, Body.Position.Y);
            const double SideSpeed = FMath::Clamp(20 * FMath::UnwindRadians(PatrolLanes[I] + Phase - Angle), -2., 2.);
            Advance(Body, FVector(Heading[I] * (2.6 + .14 * I), 0, 0) + Side * SideSpeed,
                false, Phase, Omega);
        }
        Accumulator -= Step;
    }

    Drum->SetRelativeRotation(FQuat(FVector::ForwardVector, Phase));
    Camera->SetRelativeLocationAndRotation(Cm * (Player.Position + 1.65 * EyeUp), Attitude);
    for (int32 I = 0; I < People.Num(); ++I)
    {
        const auto& Body = Crew[I];
        const FVector Relative = Body.Velocity - WallVelocity(Body.Position, Omega);
        const FVector ForwardAxis = Relative.SizeSquared() > .04 ? Relative.GetSafeNormal() : FVector(Heading[I], 0, 0);
        const FQuat Rotation = FRotationMatrix::MakeFromZX(LocalUp(Body), ForwardAxis).ToQuat();
        People[I]->SetRelativeLocationAndRotation(Cm * Body.Position, Rotation);
        People[I]->SetPlayRate(FMath::Clamp(Relative.Size() / 3.2, .0, 1.4));
    }
    GEngine->AddOnScreenDebugMessage(42, .1f, FColor::White,
        FString::Printf(TEXT("WASD move | Shift run | Space jump | T toggle spin | R reset\n%.2f rpm | %.3f g at deck | %s"),
            Omega * 60 / (2 * UE_DOUBLE_PI), Omega * Omega * Radius / 9.80665,
            Player.Grounded ? TEXT("on deck") : TEXT("inertial flight")));
}
