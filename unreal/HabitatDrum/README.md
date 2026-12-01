# Habitat Drum

A standalone Unreal Engine 5.8 experiment based on the
[browser drum](../../docs/hab-drum.md). The deck is 16 m from the axis and
rotates once every 38 seconds, giving roughly 0.045 g at the deck. Eight
mannequins and the player share the same inertial contact solver.

On Windows, install Unreal Engine 5.8 with Templates and Feature Packs, plus
Visual Studio with MSVC C++ and the Windows SDK. From the repository root run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File unreal/HabitatDrum/build.ps1
```

Then double-click **Play Habitat Drum.bat**. Use WASD and mouse, Shift to run,
Space to jump, T to stop or restart spin, and R to reset the player. The HUD
shows the spin rate, apparent deck gravity, and contact state. The game window
may take longer to appear on the first launch while Unreal compiles shaders.

The level is generated at runtime from primitive meshes. `DrumLayout.inl`
mirrors the eight tangent building boxes in `src/hab-physics.js`. The solver
steps in SI units at 240 Hz and converts to Unreal centimeters at the rendering
boundary. A jump adds a 4 m/s inward impulse, after which velocity stays inertial
until contact. Buildings use swept expanded boxes, and the deck uses analytic
cylinder contact. The mannequin patrols provide motion and scale for this
experiment. The habitat population model, pedestrian collision, and general
rigid-body physics are outside this prototype.
