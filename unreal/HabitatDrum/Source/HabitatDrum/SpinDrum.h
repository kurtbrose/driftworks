#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Pawn.h"
#include "SpinDrum.generated.h"

struct FDrumBody
{
    FVector Position;
    FVector Velocity;
    bool Grounded = true;
};

UCLASS()
class ASpinDrumPawn : public APawn
{
    GENERATED_BODY()

public:
    ASpinDrumPawn();
    void Tick(float DeltaSeconds) override;

protected:
    void BeginPlay() override;

private:
    UPROPERTY()
    TObjectPtr<class UCameraComponent> Camera;

    UPROPERTY()
    TObjectPtr<USceneComponent> Drum;

    UPROPERTY()
    TArray<TObjectPtr<class USkeletalMeshComponent>> People;

    FDrumBody Player;
    TArray<FDrumBody> Crew;
    TArray<double> Heading;
    FQuat Attitude = FQuat::Identity;
    FVector EyeUp = FVector::UpVector;
    double Phase = 0;
    double Accumulator = 0;
    bool JumpQueued = false;
    bool SpinPaused = false;
};

UCLASS()
class ASpinDrumMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    ASpinDrumMode();
};
