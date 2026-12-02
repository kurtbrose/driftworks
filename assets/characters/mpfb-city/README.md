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

Each resident has an independent 18-bone skeleton and mixer. Geometry and
materials are shared between copies. The exports preserve generated metre
scale and clothing masks. Skin weights collapse onto retained ancestor bones.
Each person has one mesh, one matte material and one 512px atlas. Skin and outfit
occupy approximately 248px regions, with smaller regions for hair, eyes and shoes.
Atlas padding protects mipmap edges; hair and brows use alpha cutouts.
Conservative animated mesh bounds support frustum culling. Unused rigs detach
from the scene. All glTF resources are embedded and served locally.

## Reproduction

Install MPFB and the system/skin packs in Blender, then run from the repo root
with your Blender executable.

```text
blender --background --python tools/generate-city-residents.py
blender --background output/mpfb-city/random-residents.blend --python tools/export-city-residents.py
blender --background --factory-startup --python tools/simplify-city-residents.py
node tests/city-civilians.cjs
```

The first script saves the editable scene, seed recipes and a still under
ignored `output/mpfb-city/`. It selects adults and guaranteed complete outfits.
The second retains full GLBs under `output/mpfb-city/full/`. The third derives
the shipped crowd GLBs without altering those full exports or the source scene.
The simplifier accepts `-- --source <directory>` to use a retained full batch.
MPFB asset packs and version affect random choices. Keep the source scene to
preserve a particular generated batch across generator upgrades.

The one-second walk is a procedural test cycle with arm swing and knee bend.
It has no foot locking, gait retargeting, facial acting or dedicated idle clip.
Standing characters use its neutral frame. These are provisional crowd assets.
Facial, finger and toe bones collapse into their retained parents. Closed-mouth
teeth and tongue meshes are omitted. Individual finger motion and facial acting
would require a different character detail level. Decimation uses 12% of the
source geometry, with 35% retained on the layered overalls to prevent shirt
poke-through. The eyes retain their existing low-poly geometry.

## Performance and visual review

Run `tools/check-city-civilians-browser.cjs` with Playwright available through
`DRIFTWORKS_BROWSER_MODULES`, while serving the repository on port 8000.
The check uses foreground Chrome at 1400 × 900 and DPR 1, pauses camera and
social stepping for matched original/4/all/all/4/original passes, and captures
40 frames per pass after warm-up. It records actual RAF intervals separately
from the city's clamped frame delta. City timings include update and CPU
submission for sky and foreground. GPU execution time is unmeasured.

For a full-versus-reduced comparison, add
`--compare output/mpfb-city/full --output output/mpfb-reduction/final`.
This loads both variants in one browser and alternates full/reduced/reduced/full
at the same fixed camera, bracketed by the original residents. Both variants
remain in memory, and the inactive crowd detaches from the scene. The check
asserts matching camera pose, dimensions, foreground visibility and resident
count. It records GLB hashes alongside measurements. `--reference <directory>`
can run a standalone source pass, and `--visual-only` captures inspection views.

The close walking screenshots reposition four residents in the actual city for
inspection at two animation times. These are controlled review poses. Normal
play continues to use the existing social routes. Captures and raw timing data
are under ignored `output/mpfb-city/`.

On the initial full-rig foreground Chrome pass on 2026-12-01, the initial court
view measured the following. These timings describe this machine and view.

| Replacement crowd | Draws | Triangles | Median update/submission | p95 |
| --- | ---: | ---: | ---: | ---: |
| Original residents | 268 | 2,403,820 | 14.3 ms | 15.5 ms |
| Four MPFB replacements | 295 | 2,486,528 | 17.0 ms | 18.7 ms |
| 56 MPFB replacements | 609 | 3,504,268 | 29.4 ms | 35.5 ms |

Texture reduction first lowered the four GLBs from 84.5 MiB to 16.4 MiB.
The subsequent rig/mesh/atlas reduction lowers them to approximately 1.9 MiB.
Per-person geometry falls from 36,088–49,144 triangles to 3,569–5,830.

The subsequent same-browser full/reduced/reduced/full check on the same date
measured 56 replacements at the fixed initial court camera, with both asset
variants retained in memory throughout.

| 56-person variant | Draws | Triangles | Median update/submission | p95 |
| --- | ---: | ---: | ---: | ---: |
| Full 163-bone models | 609 | 3,504,268 | 27.6 ms | 30.0 ms |
| Reduced 18-bone models | 297 | 2,001,974 | 15.7 ms | 16.4 ms |

This is a 43% reduction in whole-scene median CPU update/submission time for
this view. Original-resident bookends measured 15.1 ms median and 20.5 ms p95.
Actual RAF intervals measured 26.7 ms median with full models and 13.3 ms with
reduced models. These cadence readings include browser scheduling and refresh
quantization. GPU execution time remains unmeasured. Final GLB hashes and raw
samples are in `output/mpfb-reduction/final/`. The four delivered GLBs total
2,005,860 bytes, down from 17,207,912 bytes for the full 512px exports.

Visual review covered all four people at two walk phases and closer front,
side, rear and three-quarter views in the actual city. Side and rear comparisons
against the full models exposed overall shirt poke-through at 12% geometry,
which was corrected by retaining 35% on that outfit. Faces and clothes have
reduced texture detail and silhouettes are more angular. Foot contact and the
placeholder gait remain rough. This pass covers the current four models and
does not establish arbitrary clothing combinations or population sizes.
