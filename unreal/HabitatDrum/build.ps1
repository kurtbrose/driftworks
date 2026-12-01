param([string]$EngineRoot = 'C:/Program Files/Epic Games/UE_5.8')

$ErrorActionPreference = 'Stop'
$project = Join-Path $PSScriptRoot 'HabitatDrum.uproject'
$mannequins = Join-Path $EngineRoot 'Templates/TemplateResources/High/Characters/Content/Mannequins'
$content = Join-Path $PSScriptRoot 'Content/Characters'
if (-not (Test-Path -LiteralPath $mannequins)) {
    throw "Install Unreal's Templates and Feature Packs component. Missing $mannequins"
}
New-Item -ItemType Directory -Force $content | Out-Null
Copy-Item -LiteralPath $mannequins -Destination $content -Recurse -Force

& (Join-Path $EngineRoot 'Engine/Build/BatchFiles/Build.bat') HabitatDrumEditor Win64 Development "-Project=$project" -WaitMutex
exit $LASTEXITCODE
