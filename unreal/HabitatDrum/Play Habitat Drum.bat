@echo off
setlocal
set "ENGINE=C:\Program Files\Epic Games\UE_5.8"
if not exist "%~dp0Binaries\Win64\UnrealEditor-HabitatDrum.dll" (
    echo Run build.ps1 first.
    pause
    exit /b 1
)
start "" "%ENGINE%\Engine\Binaries\Win64\UnrealEditor.exe" "%~dp0HabitatDrum.uproject" -game -windowed -ResX=1280 -ResY=720 -NoSplash
