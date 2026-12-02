# Generated city civilians

24 MPFB 2.0.18 humans generated with Blender 5.2.2 LTS on 2026-12-01,
from seeds 1201–1224. The installed MakeHuman system assets and skin packs
supply the meshes, skin, hair, shoes and full outfits. Core graphical assets
are CC0, as documented at https://static.makehumancommunity.org/about/license.html.
MPFB's GPL license applies to the generator software.

Open `experiments/hab-city.html?civilians` for the city trial. The same social
routes, tram passengers and lift riders select among these four models.
The catalog drives model loading and resident IDs choose a stable variant.
Per-variant pools reuse independently animated instances when visibility changes.
The batch includes 12 male and 12 female adults and 12 complete outfit templates,
covering casual clothing, workwear, formal suits and sportswear, with varied
skin, hair, body proportions and age. Hub residents retain their original presentation. The ordinary city entry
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
Its default count is 24. Append `-- --count <number>` to generate a different
batch size. Outfit templates cycle within each body's matching template group,
with randomized bodies, skin, hair and shoes from reproducible seeds.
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
placeholder gait remain rough. That initial pass covered four models and
does not establish arbitrary clothing combinations or population sizes.

## Expanded 24-person batch

The expanded batch contains 24 seeded people and 12 outfit templates. Each model
uses 18 bones, one material and a single 512px atlas, at 3,363–5,755 triangles.
The complete catalog totals 10,970,100 bytes, approximately 10.5 MiB.
The generator records the outfit and seed in each catalog entry. Resident IDs
select stable variants, with separate stable IDs for tram passengers, lift riders
and the waiting queue. Changing draw order does not change a resident's appearance.

The fresh same-browser comparison retained the previous four-person catalog
and the expanded catalog in memory, alternating each with 56 visible residents.

| Catalog | Draws | Triangles | Median update/submission | p95 |
| --- | ---: | ---: | ---: | ---: |
| Previous four people | 297 | 2,004,456 | 6.4 ms | 8.2 ms |
| Expanded 24 people | 297 | 1,968,476 | 6.4 ms | 7.8 ms |

Both measured 13.3 ms median RAF cadence. This comparison shows similar CPU
render/update cost at the same visible population. GPU execution time remains
unmeasured. This is a fresh run with different absolute timings from the earlier
four-person reduction measurements. Raw data, hashes and labeled captures are
under `output/mpfb-city/batch-final/`.

Use `--review-all` on the browser check to capture every catalog entry in groups
of four, facing front, side and rear. `--population-change` skips the matching
rig-anchor comparison when `--compare` supplies a different cast. The final
review inspected all 24 variants from those three directions at street distance.
Full-source comparisons exposed severe breakup of the close-fitting `short04`
hair cap after decimation. That 1,050-triangle cap now retains its source geometry
and the four affected variants were rechecked. Some source clothing still shows
ankle and hip artifacts. The gait remains provisional and facial acting is absent.
