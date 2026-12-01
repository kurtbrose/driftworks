using UnrealBuildTool;

public class HabitatDrum : ModuleRules
{
    public HabitatDrum(ReadOnlyTargetRules Target) : base(Target)
    {
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "InputCore" });
    }
}
