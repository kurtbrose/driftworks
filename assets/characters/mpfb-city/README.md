# Generated city civilians

Four MPFB 2.0.18 humans generated with Blender 5.2.2 LTS on 2026-12-01,
from seeds 1201–1204. The installed MakeHuman system assets and skin packs
supply the meshes, skin, hair, shoes and full outfits. Core graphical assets
are CC0, as documented at https://static.makehumancommunity.org/about/license.html.
MPFB's GPL license applies to the generator software.

Open `experiments/hab-city.html?civilians` for the city trial. The same social
routes, tram passengers and lift riders select among these four models.
Hub residents retain their original presentation. The ordinary city entry
offers a link to the civilian trial and back to the original residents.

Each resident has an independent cloned skeleton and mixer. Geometry and
materials are shared between copies. The exports preserve generated metre
scale, skin weights and clothing masks, use no subdivision, and cap texture
dimensions at 512. Hair and brow alpha use cutouts. Conservative animated
mesh bounds support frustum culling. Unused rigs detach from the scene.
All glTF resources are embedded and served locally.

## Reproduction

Install MPFB and the system/skin packs in Blender, then run from the repo root
with your Blender executable.

```text
blender --background --python tools/generate-city-residents.py
blender --background output/mpfb-city/random-residents.blend --python tools/export-city-residents.py
node tests/city-civilians.cjs
```

The first script saves the editable scene, seed recipes and a still under
ignored `output/mpfb-city/`. It selects adults and guaranteed complete outfits.
The second derives the shipped GLBs without altering that source scene.
MPFB asset packs and version affect random choices. Keep the source scene to
preserve a particular generated batch across generator upgrades.

The one-second walk is a procedural test cycle with arm swing and knee bend.
It has no foot locking, gait retargeting, facial acting or dedicated idle clip.
Standing characters use its neutral frame. These are provisional crowd assets.
The full 163-bone rigs and closed-mouth teeth remain and merit further reduction.

## Performance and visual review

Run `tools/check-city-civilians-browser.cjs` with Playwright available through
`DRIFTWORKS_BROWSER_MODULES`, while serving the repository on port 8000.
The check uses foreground Chrome at 1400 × 900 and DPR 1, pauses camera and
social stepping for matched original/4/all/all/4/original passes, and captures
40 frames per pass after warm-up. It records actual RAF intervals separately
from the city's clamped frame delta. City timings include update and CPU
submission for sky and foreground. GPU execution time is unmeasured.

The close walking screenshots reposition four residents in the actual city for
inspection at two animation times. These are controlled review poses. Normal
play continues to use the existing social routes. Captures and raw timing data
are under ignored `output/mpfb-city/`.

On the local foreground Chrome pass on 2026-12-01, the matched initial court
view measured the following. These timings describe this machine and view.

| Replacement crowd | Draws | Triangles | Median update/submission | p95 |
| --- | ---: | ---: | ---: | ---: |
| Original residents | 268 | 2,403,820 | 14.3 ms | 15.5 ms |
| Four MPFB replacements | 295 | 2,486,528 | 17.0 ms | 18.7 ms |
| 56 MPFB replacements | 609 | 3,504,268 | 29.4 ms | 35.5 ms |

Texture reduction lowered the four GLBs from 84.5 MiB to approximately 16.4 MiB.
Four replacements are a useful trial. Full nearby crowds need further rig and
geometry reduction and distance-based detail. This pass does not establish
readiness for arbitrary population sizes, other hardware, or mobile browsers.
Visual review covered all four front-facing figures at two walk phases in the
city, plus the normal wide court view. Rear/side gait, foot contact, clothing
fit through full motion, and a proper animation library remain unresolved.
