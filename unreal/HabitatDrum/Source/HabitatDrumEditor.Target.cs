using UnrealBuildTool;

public class HabitatDrumEditorTarget : TargetRules
{
    public HabitatDrumEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V7;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_8;
        ExtraModuleNames.Add("HabitatDrum");
    }
}
