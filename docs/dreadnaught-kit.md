# Aegis modular capital ship study

For the separate fitted shield surface, short local waves and measured patch
comparison, see [Capital shield patches](capital-shields.md). The shield bake
does not change the capital's visible mesh, articulation or collision geometry.

Open `experiments/dreadnaught-kit.html` through the ordinary static server. This
self-contained Three.js experiment uses only the vendored library and controls.
It is separate from gameplay and does not change simulation or saved ships.

The supplied Aegis concept is visual reference, not a mesh source. These are
original procedural blockouts: lance/command prows, armored/hangar/utility hulls,
standard/heavy drives, and turret/cargo/sensor dorsal attachments. The preset
selector assembles three sample families. Mid-hull count and mission controls
allow recombination; nonstandard mission sections alternate with armored hulls.
The battleship preset uses continuous armored sections; utility sections remain
an explicit option rather than the default battleship silhouette.

## Reference study, second pass

The reference's visual hierarchy is a dark structural spine wrapped in broad,
chamfered armor, with narrow recessed service bands and relatively sparse raised
equipment. The second pass replaces rectangular roof slabs with faceted armor
segments, uses open octagonal coupling rings, and makes the prow progressively
thicker through multiple tapered stations. The dark bow core is smaller than
its armor shell to avoid coplanar surface flicker.

Armor hatches, vent grooves, fasteners and paired window strips provide scale
without textures. A stepped command citadel, cylindrical twin barrels, reinforced
engine housings and swept stern fins establish larger silhouette landmarks.
Lighting is less blue so the neutral warm armor remains readable. Camera presets
account for viewport aspect ratio, including tall embedded panels.

This remains a geometry study: there are no authored textures, baked occlusion,
weathering or decals. Small-scale material wear and less repetitive equipment
layouts are useful future passes after the kit's silhouettes are settled.

### Armor bevel comparison / review only

Open [the side-by-side bevel study](../studies/aegis-bevel-review.html) through the
static server. The default now compares real bevels (left) with the baked normal
map (right); both selectors retain the earlier original/flat-shading controls.
It extracts the first armor band of `M_1_standard` from the current
authoring source, in metres, and compares the original flat-shaded geometry with
a 0.6 m edge-setback bevel. Both sides use the same neutral material and camera.
The candidate menu separates bevel-only flat shading from face-area-weighted
normals; Current on both sides is a camera/lighting control. Drag, zoom, orbit,
and three-quarter/side/close/underside/distant presets are synchronized.

`node tools/bake-aegis-bevel.cjs` regenerates the isolated data; `--check` checks
freshness. `tools/lib/convex-bevel.cjs` merges coplanar source triangles into face
planes, adds bisector cutting planes at manifold edges, intersects the resulting
convex half-spaces, and weights shared vertex normals by complete polygon area.
It rejects nonconvex/open input or a bevel that consumes an original face. This
is deliberately a convex-section experiment, not a general imported-mesh beveler.
The source geometry, production rig, textures, collision and pivots are unchanged.

Run `node tools/check-aegis-bevel.cjs` for immutable-source, watertightness,
normal-length and bounds checks. Its optional `--browser` uses a development-only
Playwright installation selected by `DRIFTWORKS_BROWSER_MODULES`. Captures in
`output/aegis-bevel-*.png` were visually inspected at three-quarter, edge close-up,
underside and distant views, plus flat-bevel and matching-original controls.
The weighted version softens narrow edge transitions; broad faces remain quiet.
At distance the difference is small. This is a neutral geometry review, without
approval for full-ship appearance or production integration.

The earlier geometry-only foreground ABBA measurement uses the existing `scene3d` renderer,
one active viewport while measuring, 20 warmup + 90 measured frames per block,
719 x 673 backing pixels at DPR approximately 1, and no combat/effects. It reports
60 to 316 triangles, one draw each, approximately 0.2 ms median / 0.3 ms p95 CPU
submission and 13.3 / 13.4 ms frame cadence for both. See
`studies/aegis-bevel-metrics.json` for the source hash and conditions. These small
timings do not establish a GPU or whole-combat performance budget; those remain
unmeasured until a full-ship integration is requested.

#### Baked normals and GPU comparison

##### Smaller atlas experiment

Both the section and fleet studies now have an Atlas selector. The section's
left selector can retain the 2048 map while the right side changes size; the
fleet benchmark can compare the selected map against either real bevels or the
2048 reference. For example, open
[512 versus 2048](../studies/aegis-bevel-review.html?atlas=512&baseline=bakedReference)
or the [512 fleet](../studies/aegis-fleet-review.html?atlas=512).

`tools/bake-aegis-normal.cjs` also writes 1024 x 512, 512 x 256 and 256 x 128
variants. Each is filtered directly from the high-resolution linear normal
vectors and renormalized before encoding. They use identical UVs and geometry;
there is no extra runtime edge processing. This filtering retains subpixel edge
contributions instead of missing bevels through sparse geometry sampling.

| Atlas | RGBA8 plus mipmaps | Saving versus original | Visual observation |
| --- | --- | --- | --- |
| 2048 x 1024 | 10.67 MiB | reference | Original edge detail |
| 1024 x 512 | 2.67 MiB | 75% | Close-up remains close to the original |
| 512 x 256 | 0.67 MiB | 93.75% | Slightly broader/softer highlights; useful at fleet distances |
| 256 x 128 | 0.17 MiB | 98.44% | More obvious broadening in close-up; distant differences are small |

Visual inspection covered edge close-ups at all three reduced sizes, the 512
three-quarter/underside section and close fleet view, and 256 three-quarter,
distant and formation views. Captures are in ignored `output/aegis-atlas-*.png`.
These are neutral armor comparison observations, not production visual approval.
1024 is the conservative close-flyby candidate; 512 is a stronger memory-saving
candidate when modest close-up softening is acceptable. Production assets and
the original atlas remain unchanged.

All three sizes were compared directly against 2048 in six- and twelve-ship
overview and close-flyby scenes, twice each, with uncapped Chrome presentation,
matched poses and resolution (1600 x 720 backing pixels / DPR 1). Each mode gets
360 valid asynchronous GPU samples per ABBA run after 60 warmup frames per
block. Both maps use the same 60-triangle armor geometry, same shader and same
draw count; each selected map is shared among ships. The direct comparisons
show **no repeatable GPU speedup** from shrinking the map. For example, six-ship
overview medians for 2048 versus 512 were 1.105/1.103 ms and 1.106/1.112 ms;
twelve-ship overview was 2.092/2.176 ms and 2.058/2.046 ms. Other runs had larger
timing variation or regressions. Memory savings are established; a speed gain
is not. Existing mipmap filtering already samples lower-resolution levels at
distance, which is a plausible reason shrinking the base texture does not
automatically reduce rendering time; these timings do not isolate that cause.

The comparison viewer retains the reference and previously used textures for
switching, so the table is the selected atlas's storage cost, not total viewer
VRAM usage. These runs do not test behavior under VRAM exhaustion. Summaries,
per-block timings and conditions are in `studies/aegis-atlas-results.json`; raw
samples are generated in `output/aegis-atlas-metrics.json`.
`node tools/check-aegis-atlas.cjs` validates PNG dimensions and encoded normal
lengths; `--browser` captures comparisons and reruns the measurements, `--visual`
limits that browser run to section captures, and `--smoke` verifies size deep
links. The bake's `--check` covers all variants deterministically.

For the follow-up with complete ships, open the
[fleet comparison](../studies/aegis-fleet-review.html). It offers six or twelve
Aegis ships, overview, close-flyby, distant and underside cameras, and a GPU ABBA
button. Twenty standard armor bands per ship are replaced; all other production
triangles, textures and authored component poses are retained. Replacement armor
uses the same neutral finish in both variants. This is a frozen rendering
workload, not a combat simulation or a full production material integration.

`tools/bake-aegis-fleet.cjs` extracts the band centers from the authoring source
and records its hash plus the production rig hash. `studies/aegis-fleet-build.js`
removes the corresponding production surfaces (88 UV-split triangles per band),
then substitutes either 316 geometric-bevel triangles or 60 baked-normal
triangles. The frozen rest of the ship is grouped by compatible material.
Geometry is prepared once and shared between ships in **both** modes. The baked
mode shares one image, one GPU texture and one armor buffer between all ships;
the browser check verifies those identities. The atlas remains 10.7 MiB total
with mipmaps, not 10.7 MiB per ship. Geometry savings likewise are shared:
339,840 vertex-buffer bytes, while submitted work falls by 5,120 triangles per
fully visible ship. The review adapter now transforms object-space normals by
the actor basis and heading; the fleet includes opposing small headings.

At 1600 x 753 backing pixels / DPR 1 on the RTX 3070 Ti (ANGLE D3D11), overview
submission is 96 draws and 269,544 versus 238,824 triangles for six ships, or 192
draws and 539,088 versus 477,648 for twelve. Each ABBA block warms for 60 frames
and samples 180 frames, giving 360 samples per mode per run. Two runs per view
were recorded. Frustum culling is retained, so flyby views submit fewer batches;
both modes have matching draw counts. Pose, viewport, visibility and positive
draw checks are enforced; invalid/disjoint GPU samples reject the run.

Default Chrome presentation gave highly variable GPU elapsed measurements, many
near the 13.3 ms refresh interval. Those runs did not establish a winner. The
diagnostic repeat using `--disable-frame-rate-limit --disable-gpu-vsync` gave:

| Fleet / view | Real bevel median GPU ms (two runs) | Shared baked median GPU ms (two runs) |
| --- | --- | --- |
| Six / overview | 1.233, 1.244 | 1.139, 1.147 |
| Six / close flyby | 0.369, 0.364 | 0.336, 0.327 |
| Twelve / overview | 1.323, 1.403 | 1.282, 1.297 |
| Twelve / close flyby | 0.428, 0.430 | 0.432, 0.416 |

The uncapped results favor baked normals by about 8-10% for six ships and 3-8%
for the twelve-ship overview; the twelve-ship close flyby is effectively tied.
CPU submission and frame cadence change little, and GPU p95 has large outliers
in flyby views. This supports a modest, view-dependent GPU benefit in this
rendering workload, not a general FPS improvement or a claim that texture
mapping always wins. The fixed shared texture memory cost still exceeds the
saved shared vertex storage. Production combat, effects and other GPUs remain
unmeasured. No production asset or gameplay behavior is changed.

Per-block summaries, device, poses, source hashes and both presentation modes
are saved in `studies/aegis-fleet-results.json`. Regenerate raw samples and
screenshots in ignored `output/` with `node tools/check-aegis-fleet.cjs --browser`
and `--browser --uncapped` (using the same development Playwright path as the
section check). Without `--browser`, the check verifies immutable input and
triangle conservation outside the replaced bands. Overview, close-up, distant
and underside captures were visually inspected in both modes for six and twelve
ships. These are geometry-comparison checks, not full-ship visual approval.

`node tools/bake-aegis-normal.cjs` projects the actual weighted bevel mesh onto
26 coplanar charts of the original 60-triangle section. Each atlas texel stores
an interpolated high-mesh object-space normal, not color or a fixed highlight.
The offline rasterizer selects the frontmost projected surface, normalizes its
normal, and dilates chart gutters. The 2048 x 1024 RGBA8 atlas is approximately
490 KiB on disk, 8 MiB uncompressed, or 10.7 MiB including mipmaps per context.
The original positions/normals are exact; only UVs are appended. `--check`
verifies deterministic bake freshness. All authoring dependencies are built-in
Node modules and locally vendored assets; no runtime network dependency is added.

The review-only `studies/aegis-normal-renderer.js` adapter uses the existing
`scene3d` shader with a compile-time baked-normal variant: one linear-data texture
sample, decode and normalization. No runtime edge finding occurs, and the real
bevel shader does not execute this sample. The isolated section uses identity transforms; the fleet adapter also applies
actor basis and heading. Nonuniform scale and the production material pipeline
would require separate integration. Neither runtime
ship geometry nor the production renderer is changed. The normal map cannot
round silhouettes or alter geometric shadows. Close-up chart edges are slightly
sharper than the real bevels at this resolution. Three-quarter, close-up,
underside, distant and dragged views were visually inspected in
`output/aegis-normal-*.png`; this is a comparison, not full-ship visual approval.

The GPU button always measures real weighted bevels versus the baked version,
independently of the display selectors. It uses asynchronous
`EXT_disjoint_timer_query_webgl2` around the complete `scene3d` render (including
clear), with the second viewport paused. Each ABBA block has 30 warmup and 120
measured frames. Hidden/resized views, wrong draw counts, disjoint timing,
invalid results and query timeouts reject the run. Unsupported timers report
unavailable, never substitute CPU or frame cadence. UI results identify their
camera preset; repeat measurements before inferring a speedup.

Two ABBA runs per view on an RTX 3070 Ti / ANGLE D3D11, at 719 x 673 backing
pixels and DPR approximately 1, produced these ranges of run medians:

| View | Real bevel GPU ms | Baked normal GPU ms |
| --- | --- | --- |
| Three-quarter | 0.056-0.178 | 0.102-0.166 |
| Edge close-up | 0.100-0.224 | 0.110-0.127 |
| Distant | 0.075-0.078 | 0.081-0.088 |

Both submit one draw, with 316 versus 60 triangles. The runs show substantial
timing variability (p95 values reach 3.4 ms) and the apparent winner changes
between runs. These measurements establish **no reliable baked-map speedup**;
they are not evidence of equivalent performance or a whole-ship/fleet budget.
The memory cost is clear even though the timing difference is inconclusive.
Raw samples, per-block summaries, source hashes, device and view conditions are
saved in `studies/aegis-normal-gpu-metrics.json` (240 valid GPU samples per mode
per run). No disjoint/invalid samples were retained.

`node tools/check-aegis-normal.cjs` verifies geometry preservation, UV bounds and
source hashes. `--browser` checks actual shader variants and linear texture
handling, captures the comparison and repeats the GPU runs; `--browser --guards`
checks rejection of disjoint timers and the unavailable-timer fallback.

### Approved surface treatment / production default

The approved panel treatment is the default on armed and unarmed capital ships.
The [surface taste test](../studies/aegis-surface-review.html) retains the original
comparison in the production `scene3d` renderer.
Use A/B with a fixed camera, or the armor, service belt, underside, hangar, stern,
whole-ship and combat-distance presets. Drag/wheel and slow orbit inspect motion;
the damage toggle exercises the original rig's destruction/reset presentation.
Studio and flight-environment lighting use the same settings for both candidates.

This candidate adds a shared 2048 × 1024 surface atlas, per-source-mesh UVs,
restrained panel layouts, cavity-edge shading and maintenance markings. It keeps
the original positions, normals, hull scale, material batch boundaries, turret
pivots and gameplay collision. Moving/damageable assemblies retain their original
rig-owned batches. `aegisFlight.load()` awaits the local baked atlas before the
rig is created; immutable UV buffers are shared across instances. It adds no
triangles, lights, transparent layers or draw calls. Unarmed ships keep seven
material batches; atlas swatches preserve the plain finish of merged idle parts.
The approved BAY 01 stencil occupies atlas tile six and twelve existing hangar
roof-bevel triangles. Both sides have independently oriented UVs. The remaining
hull, turrets, lights and gameplay geometry are unchanged by this marking pass.
The [marking comparison](../studies/aegis-markings-review.html) keeps the previous
unmarked UVs as A and the current production finish as B.

Regenerate the source-bound review UVs with
`node tools/bake-aegis-flight.cjs --surface-study`; add `--check` to verify freshness.
This option writes only `studies/aegis-surface-data.js`, and refuses a stale
production rig. The normal bake embeds hull and heavy-turret surface metadata in `flight-rig.js`.
`tools/lib/aegis-surface-uv.cjs` owns UV layout;
`studies/aegis-surface-study.js` owns the atlas and reversible batch adapter.
`node tests/aegis-surface-study.cjs` checks exact geometry/normals, atlas bounds,
shared poses, damage ownership and the source hash; it is in the artwork group.
It also exercises production loading, default textures, unchanged idle draw count,
exact positions/normals, cross-instance sharing and stride-aware optical bounds.
The atlas is authored offline with `node tools/bake-aegis-surface-atlas.cjs`
using a local `@napi-rs/canvas` package (set `NODE_PATH` if needed). The offline
bake uses Consolas Bold to match the approved browser lettering; set
`AEGIS_MARKING_FONT` to that font file when it is not in the default Windows path.
This font is used only by the offline bake; the runtime loads the PNG.
These authoring dependencies are not required to serve the site. Re-bake the shield envelope
after regenerating the rig so its source fingerprint stays current.

`rig.setSurfaceDetail(enabled, scope?)` switches presentation only, without replacing
actor arrays or changing damage, targeting, simulation or pivot ownership.
Battle and unarmed patrol wrappers forward it. The optional `turrets` scope
compares the heavy-turret finish against the approved hull-only baseline.
Turret damage uses original collision vertices; reset restores the selected finish. The flight diagnostics include
**Benchmark capital surface detail** and **Benchmark turret finish**, which freezes the same real combat scene
and toggles only this finish in ABBA order, restoring the default afterward.

The review's Measure A/B button freezes its camera and runs ABBA with 20 warm-up
and 90 measured frames per block. Hidden/resized views invalidate the run.
Measurements cover scene synchronization and render submission, not GPU execution
or combined combat simulation. See [candidate evidence](benchmarks/aegis-surface-2026-10-26.md).
The user approved this visual direction. The recorded production comparison uses
both capitals, eight hostiles and two wingmen; GPU timing remains unmeasured.

## Kit convention

- Long axis is X; bow is negative X; dorsal is positive Y.
- Every spine interface has a nominal 10 wide by 8 high octagonal profile.
- Mid-hull modules are 16 units long. Connectors belong to each module.
- Dorsal attachment origins are local (0, 4.1, 0), shifted 3.5 units toward the bow on the final hull. The final hull also carries
  a fixed command tower aft of its attachment socket.
- Each mid-hull also has an independently configured ventral socket. The same
  attachment geometry rotates 180 degrees around X, preserving forward-pointing
  weapons and outward normals. Explosion offsets move each bank away from its
  own hull surface. The Underside camera preset exposes the lower bank.
- One model unit represents 9 meters for the optional nominal length readout.
  This is an art study, independent of simulation calibration.
- Major modules are named groups. Armor and details remain separate meshes
  within those groups. Explosion offsets are inspection transforms only.

The OBJ button exports assembled positions with stable named spine, dorsal and ventral attachment objects,
regardless of explosion or turntable settings. It exports geometry only, without
materials, UVs, lights or socket metadata. These intersecting component meshes
are intended for visual modeling, not watertight fabrication. The three saved
OBJ examples in `assets/ships/aegis-kit/` can be imported directly into Blender.

Run `node tests/dreadnaught-kit.cjs` for finite geometry and OBJ export checks.
Use `node tests/dreadnaught-kit.cjs --export` to regenerate all three OBJ samples.
The Node test executes the HTML module with the real vendored Three.js geometry
and stubs browser rendering. Orbiting, lighting and controls need browser review.

## Escort scale references

Four 12 m Spitfire stand-ins accompany the hull at true scale (12/9 model units
long), with an independent visibility toggle. Escort detail frames the formation
next to the hull for a close scale comparison without enlarging the fighters.
These reuse the Quaternius CC0
Spitfire used by `studyViewer.referenceFighter` in the other model studies.
`tools/bake-aegis-reference.cjs` extracts only that mesh and its existing surface
finishes from the vendored ship pack into `assets/ships/aegis-kit/reference-fighter.js`.
The generated asset includes source identity, license and source mesh hash.
Run that script after changing the source fighter or shared finish generator.
Escorts are separate scene objects: they neither explode with the kit nor appear
in its OBJ export. Their small size alongside the capital hull is intentional.

## Live flight scenario

Open `experiments/flight.html?aegis=1` or choose Aegis from the mission list.
This uses the ordinary flight simulator controls, physics, HUD, NPCs, projectile
stepping and damage resolver. The player flies between allied and red-team
1,305 m battleships exchanging main-battery fire. Customized bench configurations
are not passed through. The ships patrol on bounded opposing arcs at about
12 m/s. Outside the scripted bridge encounter, each surviving ship turns toward
the nearest broadside to its opponent at up to 0.035 rad/s (2 degrees/s),
scaled by its surviving engine fraction. Hull masking and dorsal/ventral firing
arcs still apply; a broadside exposes the facing deck rather than all 12 guns. Red starts 1,500 m across the beam and
180 m higher, allowing the allied dorsal and hostile ventral batteries clear
firing arcs. Red illumination and red bolts distinguish the opposing ship.

Each battery has a fixed pedestal, yaw joint and pitch joint. The generated
flight asset separates the immutable hull from twelve main batteries and twelve
small point-defense mounts, with meter-based pivots and Z-up geometry. The main
batteries track only the opposing capital. They slew at 0.35 rad/s in yaw and
0.25 rad/s in elevation, settle before short twin-barrel salvos, and pause
an independently randomized 2.8-5.2 seconds between salvos, keeping the
original average cadence and two twin volleys per burst. Initial delays vary
per gun and per faction. Each battery
chooses a continuous random 3D hull point for the next salvo: longitudinal,
lateral and vertical offsets vary independently. Empty through-hangar volume
is excluded. The guns do not converge on a midline or fire in an ordered sequence. Unguided main rounds travel at 700 m/s
with an 8-second lifetime, 35 m visual length and 20 damage. Swept proxy-hull
contacts emit the fighter destruction effect at a smaller 5 m scale, inherit
the struck ship's drift, and reduce the opponent's 20,000 integrity;
zero integrity disables propulsion, weapons and allied hangar launches, without
a capital breakup effect. Reset restores both ships. Small PD mounts use 22%
of the main turret geometry scale and handle opposing fighters (including the
player for red AA).
`experiments/aegis-flight.js` limits PD yaw to 2.8 rad/s and elevation to 2.2 rad/s,
retains valid targets within 900 m, solves a constant-velocity intercept and
fires only after alignment. Its rounds travel at 450 m/s, live for 2 seconds
and deal 3 damage before the shared weapon modifiers. Upper and lower banks use
their own outward hemispheres, with an elevation limit of 84.6 degrees. The
readout counts confirmed enemy shield/hull hits separately from hull impacts.
Conservative hull and bridge boxes block firing lines and projectiles. These
same coarse boxes stop player hull crossings; they are not mesh-accurate
collision shapes. Turrets use the existing projectile renderer and shared
fighter damage resolver. Pausing freezes their clocks and projectiles; Reset
clears tracking and shots. Static hull buffers are reused between frames.
Turret vertices are also immutable and shared between identical meshes. Each
mount updates one column-major rotation basis; the existing scene shader applies
rotation and pivot translation on the GPU. Drawing or pausing allocates no new
turret vertex buffers or batch arrays. PD rounds request at most four cosmetic
scorch projections per fighter per second; collision, hit reporting and damage
still run for every round. Ordinary fighter weapons retain their mark behavior.

`node tools/benchmark-aegis.cjs` measures geometry preparation and scorch cost
locally. The original CPU transform path recreated 1,230,336 vertex bytes per
frame and took about 2 ms in the development benchmark. The matrix path recreates
zero vertex bytes and took roughly 0.02 ms on the same machine. These are CPU
microbenchmarks, not end-to-end FPS measurements.
Projectile collision also reuses a source-mesh triangle hierarchy, traversed in
entry-distance order and pruned once a closer hit is known. Scalar face/edge/
vertex sweeps retain the spherical bolt-head rules. Differential tests compare
2,400 indexed sweeps with the original implementation, including stationary and
degenerate cases. The performance overlay's optional Aegis stage timings separate
simulation, PD, scene preparation and HUD work to identify future regressions.
Scorch projection reuses that hierarchy to visit only triangles near the impact;
80 additional comparisons check exact agreement with full-mesh clipping.
Fighter and wreck scorch meshes likewise stay in model-local coordinates and
use GPU poses. `sourceScorchGeometry` rebuilds cached layers only when mark
identity or hull ownership changes; the legacy posed-vertex method remains
available. This prevents accumulating burns and drifting wrecks from adding
per-frame projection and vertex-upload work.

Aegis mode and the Ellis centerline patrol load
`assets/ships/aegis-kit/flight-rig.js`. Normal flight and the asteroid mission
retain their existing setup. Regenerate that asset with
`node tools/bake-aegis-flight.cjs` after changing ship geometry or pivots, then run
`node tools/refresh-flight-assets.cjs` after changing simulator scripts.
`node tests/aegis-flight.cjs` checks asset freshness, tracking limits, both firing
hemispheres, shared damage, allied safety, collision, reset and buffer reuse.
It includes a fighter crossing at 170 m/s, rather than relying only on stationary
targets. The dreadnaught remains at its designed 1,305 m length.



## Repeatable performance comparison

In Aegis flight, press F3 and choose **Benchmark Aegis on / off** under
Renderer diagnostics. It pauses flight and renders the same snapshot, camera,
resolution, sky and fighters in OFF/ON/ON/OFF order. Each block discards 20 warm-up
frames and measures 90 frames using uncapped requestAnimationFrame scheduling,
independent of the normal active/paused caps. Results report CPU submission,
browser frame interval and actual submitted draws/triangles. The ship and its
current projectile effects are the only rendering difference. Simulation stays
frozen; this is not a total-game or GPU-timer benchmark. The ship is restored and
flight stays paused afterwards. Keep the tab foreground and avoid changing
settings or resizing while it runs.

`node tools/benchmark-aegis-encounter.cjs` supplies the complementary CPU test:
eight scripted fighters cross upper/lower PD banks for six seconds at 60 updates
per second, using the actual Spitfire collision mesh, projectiles and damage.
It warms both cases and reports six samples per case plus median update cost.
The OFF case performs the same scripted fighter movement without the capital
update; ordinary fighter AI, rendering and audio are excluded. Large target HP
keeps the collision workload fixed. `--compare path/to/result.json` checks exact
shot counts, confirmed hits and remaining health against a saved result.
`--reference COMMIT` alternates six AB/BA pairs with that commit's targeting,
training resolver and hull-query module, keeping assets and other modules identical, and asserts exact
combat agreement. `--contacts 128 --no-fire` isolates the targeting workload at a larger contact
count. Timing is diagnostic, never a pass/fail threshold. See the
[recorded comparison](benchmarks/aegis-2026-10-20.md) for measurements and limits.
The [projectile collision comparison](benchmarks/collision-2026-10-23.md) records
the later spatial broad phase, conservative sleeping and allocation reductions.

Target positions are converted once per update, then each mount retains its
valid lock or randomly samples a valid contact. Independent seeded per-mount reservoir
sampling spreads acquisition beyond the closest fighter, avoids sorting and
keeps resets reproducible. Locks persist until the target dies or leaves range
or the mount hemisphere. The damage resolver's optional `onDamage` callback reports only
real shield/hull loss, once per trace, including lethal hits. PD uses this rather
than scanning all fighters' health before and after every projectile segment;
existing trace callers still receive the same impact point.

The study renderer caches bounds for immutable static vertex arrays. It tests
the transformed source box against the exact camera clip planes before issuing
actor draw calls. Rotation, scale, turret bases and source stride are respected;
near-plane intersections and camera-inside cases stay visible. Off-screen actors
remain in simulation and retain their GPU buffers. Shadow passes and model-viewer
picking retain their prior behavior, and dynamic effects retain their existing
submission path. This applies to static fighter and wreck batches as well as
capital hulls. `tests/study-culling.cjs` compares 1,500 transformed cases against
an independent corner/clip-plane oracle.


AA rounds use standard allied fighter green bolts, including the source weapon's
10 m trail, 0.9 m collision/visual head radius, 450 m/s speed and 2 s lifetime.
Their maximum acquisition range follows speed times lifetime (900 m); predicted
intercepts must also fit the lifetime. PD damage and firing cadence remain as
configured for the capital mount.

The study effect setter retains the complete submitted batch list. Fighter shots
(three color groups and impacts) plus fighter engines already consume five
batches; capital projectile/impact batches are appended after them. The old
five-batch cutoff discarded all AA artwork even while its damage simulation
continued. The regression checks all nine batches survive the renderer boundary.

AA aim still solves a constant-velocity intercept; projectiles remain unguided
after launch. A fighter changing velocity during the longer flight time can
naturally evade them. No extra spread, homing or deliberate aim penalty is added.
Historical performance replays recorded with 2,200 m/s AA are not combat-equivalent
to this tuning; use a reference with matching weapon settings for exact replay
comparisons.


AA mounts wait for 0.12 s of aligned tracking below 0.8 rad/s of combined yaw/pitch
slew before starting a 0.55–0.65 s burst (usually 3–5 twin volleys). They then pause
for 0.8–1.32 s while continuing to track. Mount durations and initial delays differ
to avoid synchronized salvos. Losing alignment, clear firing line, target or slow
tracking interrupts the burst and starts the pause. This gates only new shots;
existing rounds continue their normal flight and collisions. All timers use the
paused simulation clock and reset with the rig.


For viewing variety, a mount with a live in-range enemy and no recent shots may
fire one speculative twin volley after 2.8–4.6 seconds of silence. These shots
follow the current barrel direction (standard twin-gun convergence), rather than
snapping to the predicted intercept. The barrels must point within 45 degrees of
the target/lead and have a clear forward ray past the ship hull. Each such volley
starts a normal rest interval and resets the silence timer; any accurate shot
also resets it. Normal aligned bursts remain preferred. Pausing freezes these
timers and disabled combat or missing/out-of-range enemies cannot trigger them.


## Through-hull hangars and mixed segments

Open **Individual hull segments** in the kit to choose each segment's hull,
upper attachment and lower attachment independently. The Dreadnaught preset uses
armored / hangar / armored / utility / armored / armored hulls. Preset changes
reset the overrides; the reset button returns to the bulk controls' layout.
OBJ export retains separate named segment and attachment objects.

The hangar is an open box across the beam, with a deck, ceiling, end walls,
portal frames and runway lights. Its center has no spine or closed rear wall.
The flight bake records module positions and conservative 90 m × 20 m clear
apertures. Runtime collision partitions the hull around these apertures so a
player or projectile can pass through either side while floors, ceilings and
end walls remain solid. Flight currently uses the baked mixed Dreadnaught
preset; edits in the kit are authoring previews and do not automatically replace
the running flight asset. Regenerate with `node tools/bake-aegis-flight.cjs`.

In the Aegis encounter the initial allied wing is staged inside the hangar.
The first fighter launches after one second, then one every three seconds,
alternating port and starboard mouths (and cycling hangars if several are baked).
Each craft spends 2.2 seconds moving straight at 60 m/s before normal combat AI
takes control in clear space. Launch poses use the flight model's handedness,
and collision hulls follow the same selected fleet artwork as other fighters.
The hangar maintains up to eight live wingmen and replaces losses; dead launched
craft are removed from the active list once their ordinary wreck copy exists.
Existing wreck limits remain in force. Pause, disabled combat, player death and
between-wave countdowns suppress launches.

`AegisFlightRig.reset(combat)` stages the allied wing and opts that experiment
combat into `hangarSupport`. Subsequent furball waves retain surviving allied craft and their original hull
art while spawning their enemies, leaving new allies for the hangar; an empty allied roster does not end a wave while
reinforcements are available. Other flight modes retain their ordinary spawn and
wave behavior. Temporary `Craft.hangarLaunch.remaining` is JSON-safe and is
removed when departure hands over to AI. Tests cover independent slot choices,
mesh and collision through-rays, deck/end-wall solidity, alternating departures,
launch pose orientation, AI handoff, wing limits, replenishment and reset.

`aegisFlight.createBattle()` composes two independent rigs behind the existing
flight-rig interface. `create()` remains the stationary single-ship harness for
benchmarks and focused tests. Both ships share immutable mesh buffers; hull and
turret bases, muzzle vectors, launch poses and collision queries transform
through each ship's current heading and position. The battle telemetry includes
per-capital position, heading, integrity, round count and confirmed hits.

Hangar roof and deck armor reuse the neighboring hull's four ribbed plate bays,
pale/armor alternation, dark service recesses, cyan/amber lights and maintenance
hatches. Interior light strips stand clear of the floor and ceiling to prevent
depth fighting at flight-view distances; the through passage stays open.

## Shared runtime optimization policy

Capital rendering preparation belongs to `aegis-flight.js`, not mission code.
`aegisFlight.create({state, opponent, unarmed: true})` uses the shared unarmed
representation: hull and fixed idle turrets are combined into seven material
batches, with mount offsets baked in authored metres. This prepared resource
and its immutable GPU vertex arrays are cached per source asset revision and
shared by every instance; origins and rotation bases remain actor-owned.
The Ellis patrol only supplies its route and region ownership and requests this
common representation. Other unarmed capital traffic can use the same factory.

Armed ships use the same factory with the default articulated representation.
They retain independently tracked turret pivots, shared immutable meshes and GPU
pose transforms on every map. The seven-draw whole-ship representation applies
to fixed turrets; armed ships require separate articulated draws. Batching must
never freeze working guns to reproduce an unarmed benchmark. Changing source
asset identity invalidates both preparations together, without editing authoring
geometry, collision, weapon rules, scale or livery. Regression coverage checks
cross-instance resource sharing, exact authored vertices/normals and pivot
translation, independent poses, revision invalidation, and live armed combat.

## Zone-defense sortie integration

`flight.html?mission=battle` automatically loads the same local Aegis asset and
uses `aegisFlight.createBattle({battlefield:true})`. `reset(combat)` anchors the
pair in the player's sortie frame at offsets (-1100, 1800, 300) and
(1100, 2100, 650) metres (right, forward, up). Their authored -X bows face one another with a
20-degree offset from the engagement line to expose their gun decks. The two rigs retain their original
1,305 m hulls, independent articulated mounts, faction livery, SI weapons,
bounded motion and shared immutable mesh buffers. Heavy batteries damage the
opposing capital; point defense uses the existing fighter targeting/damage path.
Player hull contact and projectile interception use the existing capital boxes.

Battlefield mode leaves the thirty zone-owned fighters intact on reset and does
not enable the standalone sandbox's hangar/replacement ownership. The five fighter
zones retain their existing centers and pursuit rules. Default `createBattle()`
keeps the standalone high-altitude engagement and hangar behavior unchanged.

The battle's lab offers two separate frozen ABBA comparisons: distant squadrons
on/off with capitals retained, and capital ships on/off with fighters retained.
Use a camera where the hulls are visibly submitted; an offscreen pair mostly
measures effect work and cannot establish the cost of drawing the ships. See
[the battlefield comparison](benchmarks/battle-capitals-2026-10-25.md).

## Targetable flight systems

Armed rigs expose 24 turret assemblies and five separate drives. The kit keeps
named `engine_*` groups with nozzle pivots; the bake exports `engines` alongside
`turrets`. Hull batches exclude those assemblies. Unarmed traffic merges both
back into its shared material batches, retaining its existing draw cost.

`rig.components()` returns stable IDs, current/max HP and world positions for
HUD targeting. U cycles living enemy systems, then clears selection. Heavy guns
have 180 HP, point defense 70 HP, and engines 240 HP. Projectile queries use
cached component-local bounds before exact triangle intersection in the current
articulated frame. They remain read-only. `TerrainHit.onImpact(point, bolt,
combat)` runs only after the training resolver selects the nearest struck
surface, so convergence probes and nearer fighters cannot damage a component.
`rig.damage` routes the finalized hit to that surface; hull impacts below a gun
do not damage its bounding box. Damage also reduces parent hull integrity once.
The structural stern proxy ends at 652.5 m; exposed engine meshes resolve their
own rear contacts.

A destroyed mount freezes its aim and cannot fire; already launched rounds
continue their normal damage resolution. Each destroyed drive removes one fifth
of the capital's patrol/turn rate. With all five gone it stays at its current
pose. Each part emits one inherited-velocity destruction flash and receives a
local tiled soot texture, including extinguished engine faces. Wreck buffers are
created once on destruction; reset restores shared intact buffers and health.
These are encounter-local states, not additions to saved RTS worlds.

Use [the component inspection lab](../studies/capital-systems-check.html) for
whole-ship, turret and drive views, individual destruction/reset and matched
intact/damaged rendering samples. See [measured readiness](benchmarks/capital-systems-2026-10-26.md).

## Aegis review map

Use the [Object Viewer](../experiments/object-viewer.html?family=capitals&object=aegis)
for the current hull, including engine bells, the graphite structure and the
window belt. Use [Capital Systems](../studies/capital-systems-check.html) for
component damage and reset. The [faction livery](../studies/aegis-belt-production-review.html),
[window brightness](../studies/aegis-window-distance-review.html), and
[armor normal](../studies/aegis-armor-normal-review.html) reviews still compare
distinct treatments. The structural reference rig remains a geometry test
fixture. The bevel and fleet reviews serve the armor-normal tooling. The legacy
dreadnaught kit supplies the geometry bakers.

The window-box and belt prototype, nozzle and structure taste tests, and
copied flight baselines were retired after those production choices shipped.
Their validation notes, measurements and art provenance remain alongside the
studies. Retrieve an original page, probe, or generated rig from revision
`054bc681` if a historical comparison needs to be reproduced.

## Approved hangar interior

The flight bake removes the old raised stripe and light blocks and stores three
`interiors` batches: deck, ceiling and bulkheads. Each has six-float authored
vertices; deck, ceiling and bulkheads carry an `AegisSurfaceFinish` with a local `atlas`
override. The loader shares those textures and prepared buffers across ships.
Idle ships retain seven hull batches plus the interior batches. Surface
toggles/reset preserve the selected textures; collision dimensions, launch
anchors and articulated component ownership are unchanged.

Art and flight-operations intent are recorded in
`assets/ships/aegis-kit/hangar-v1/design.txt`. Lift, taxiing and recovery remain
design intent; the existing launch logic is unchanged. The original review
baseline is frozen in `studies/aegis-hangar-before-rig.js`.

Ship albedo textures use trilinear mipmaps, including non-power-of-two images
(WebGL2), plus anisotropic filtering capped at 4x or the hardware limit. Raw
and PBR variants share these sampler settings. This keeps thin deck markings
and bulkhead seams stable under minification; MSAA alone does not filter
texture-internal edges. Source artwork is retained for close approaches.

## Approved windows

All 480 authored windows, including the 48 narrower nose windows, retain their
original geometry and normals. The flight bake moves them into a fourth
`interiors` batch with a shared 1024 x 256 `window-atlas.png`. Rebuild that atlas
with `tools/bake-aegis-window-atlas.cjs`; its painter lives in
`tools/lib/aegis-window-atlas.cjs`. Frames, rooms, partitions and reflections
are painted depth, without transparency, dynamic lights or added triangles.

`AegisSurfaceFinish.shader` optionally selects the renderer finish. Windows use
`-2`, retaining the custom shader with an interior albedo illumination floor
instead of the exterior PBR material. Surface toggles and reset restore this
selection. The window-only revision had eleven logical idle batches; empty source batches and
visibility affected submitted draw counts. This stage preceded the production
inset window belts described below.

## Approved service panels

The service belt uses atlas tile two for recessed panels, a maintenance hatch
and ventilation slats. The approved painter lives in
`tools/lib/aegis-service-panels.cjs` and is included by the existing surface
atlas bake. Its finish color is `[.065,.075,.08]`; geometry, UV layouts, texture
dimensions, material ownership and draw batching are unchanged.
The original atlas is retained in `studies/aegis-service-before-atlas.png` for
the review comparison.

## Approved open engine bells

The nozzle bake replaces capped exhaust discs with a 32-sided bell: outer
wall, defined lip, tapered inner liner and throat recessed 13.8 m. Across five
engines this adds 480 triangles (3180 to 3660 engine triangles). The original
engine pivots and five material batches per engine remain independent for hits,
destruction and reset. Engine batches may carry `AegisSurfaceFinish`; the loader
deduplicates local atlas overrides across interiors and engines. The turret-only
finish switch excludes engines. Wrecks replace the nozzle finish and reset
restores shared intact buffers. Exact component collision follows the new bell.

`tools/lib/aegis-nozzle.cjs` authors geometry and the shared 1024 x 512 atlas.
Run `tools/bake-aegis-flight.cjs`, then `tools/bake-aegis-engine-atlas.cjs` with
the offline canvas dependency. The idle ship combines finished engine geometry
into one static atlas batch, giving twelve logical batches rather than eleven.
The engine texture and GPU geometry are shared across instances; no new dynamic
lights or transparent glow passes are introduced.

## Constant window illumination

Lit windows use a constant 1.95x albedo illumination boost at every distance.
The original two unlit atlas tiles remain dark; original geometry, atlas detail,
frames, mipmaps and window size are retained. There is no distance-dependent
brightness fade. Finish `-1` remains the original interior treatment for A/B
review; finish `-2` adds this boost on the existing 4 x 2 window atlas.

## Structural finish coverage

The exposed utility frame, couplings, rails and ventral pods use the dark
charcoal material in `assets/ships/aegis-kit/structure-v1/`. Its ImageGen prompt
and original asset are retained there. The flight baker selects substantial
dark/trim source meshes, excludes thin service belts and tiny vents, and maps
every dominant face before batching, including narrow sides and end caps.

The bake moves 283 source meshes (6000 triangles) to one `structure` interior
batch. Positions, normals and winding are unchanged. This adds one shared
static material draw per visible ship; the idle rig has thirteen logical batches.
Textures and prepared buffers remain shared across instances. The shield baker
includes the redistributed structure so the shield geometry does not change.
Use `node tools/bake-aegis-flight.cjs --structure-study` to regenerate the
review data against `studies/aegis-structure-before-rig.js`.

## Armor wrap candidate (review only)

`node tools/bake-aegis-flight.cjs --armor-study` exports source-mesh ranges and
continuous cross-section UVs to `studies/aegis-armor-wrap-data.js`, without
changing the production rig. The authoring helper in
`studies/aegis-armor-wrap.cjs` unwraps the contour around each armor piece,
with a UV cut on the negative-Z side in authoring space at the window belt.
Crossing triangles are split on that plane; the shape and flat normals stay
unchanged. The atlas layout mirrors the generated upper strip for the lower
half. Axial end surfaces sample a quiet painted region instead of a white
flat-color swatch. Bay identification retains its separate atlas tile.

The candidate covers the nose, exposed inner ends and articulated armor too.
It adds 1068 triangles per complete ship, retains the existing draw/material
batch count, and uses the same 2048 x 1024 atlas footprint. It is awaiting visual
approval at `studies/aegis-armor-review.html`; production still uses the approved
original armor. Run the area, bounds, and UV continuity checks with
`node studies/aegis-armor-wrap-probe.cjs`.
The retained candidate records predate the production inset belt. The probe
currently fails its surface-area check against the current rig.

## Historical window-belt and scale comparison

The prototype compared 480 individual window boxes with flat painted belts and
shallow inset openings. It preserved the room images and silhouettes on the
existing armor. The prototype flat and inset variants removed 4,608 and 2,964
triangles per ship, respectively, while keeping the window material draw. The
2048 x 1280 atlas cost about 13.3 MiB with RGBA mipmaps, compared with 1.3 MiB
for the window-box atlas. See [validation](../studies/aegis-belt-validation.txt)
and the recorded flight samples in `studies/`.

The scale fixture used the existing 12 m Spitfire, astronauts calibrated to
2.0 m in suits, and metre markers. Its provisional cutaway used 3.3 m deck
spacing. The same review compared personnel doors at approximately 2.5 m while
holding the large cargo shutter fixed. Production adopted the inset belt and
the revised personnel frames.

## Production baked windows and faction livery

The production bake now replaces all 480 individual window boxes with the
approved shallow inset belts on the existing production armor. It uses the
shared local `belt-atlas.png`; no production resource depends on `output/`.
`tools/lib/aegis-window-belts.cjs` clips the real hull facets, cuts the openings,
and adds their shallow returns. The main bake preserves all moving parts,
anchors and metre coordinates. The broader generated armor-wrap study remains
separate; promoting the windows does not promote its armor texture.

The personnel frames in `hangar-v1/bulkhead.png` now measure approximately
2.5 m rather than 4.3 m. The large cargo shutter is unchanged. This replacement
keeps the same dimensions, material and draw cost. Source edit prompts and the
2 m suited-crew comparison are retained in `output/aegis-hangar-door-scale-*`.

Both factions share the same geometry and texture images. Enemy armor receives
a muted oxide-red material tint, while dark machinery, room lights, engine
textures and hangar interiors retain their original colors. This replaces the
old rule that raised dark blue-gray metal to bright red. It requires neither
an extra atlas nor a shader variant. `studies/aegis-belt-production-review.html`
compares allied and red-faction materials using the production loader.


### Production armor normal default

Aegis standard armor uses `assets/ships/aegis-kit/armor-normal.png`, a shared
512 x 256 object-space map (0.67 MiB with mipmaps), generated by
`node tools/bake-aegis-armor-normal.cjs` from the approved bevel study.
The JSON chart descriptors project a separate UV channel onto the 20 standard
bands once per shared mesh. The 1,760 original paint-split triangles, original
paint UVs, colors, markings, windows, fittings and collision geometry remain
unchanged. No normal texture is substituted for the diffuse atlas. UV (0,0)
marks unaffected triangles; both regular and sky-lit materials retain their
original normals there. Hull transforms rotate the sampled normals with the ship.

`studies/aegis-armor-normal-review.html` compares the production ship with and
without this lighting layer. The browser check is
`node tools/check-aegis-armor-normal.cjs` (set `DRIFTWORKS_BROWSER_MODULES` to a
Playwright installation). Close armor, underside, service belt and whole ship
were captured in studio and flight lighting; paint and fittings remain visible.
At 1600 x 828, DPR 1, the armor view submits 56 draws / 28,136 triangles in both
modes. ABBA with 20 warm-up and 90 measured frames per block gave flight-lighting
CPU medians 0.6 ms original / 0.7 ms rounded, frame medians 0.8 / 0.9 ms on the
local uncapped browser. These are CPU/cadence measurements, not GPU timings or a
speedup claim. The earlier fleet GPU experiment remains the evidence for the
geometry comparison; reducing atlas size primarily saves memory.


### Runtime ownership separation

The production rig now composes `src/aegis-sim.js` (numeric weapons, health,
collision and launches), `src/aegis-visual.js` (shared buffers, materials,
textures and effects) and `src/aegis-battle.js` (battle/patrol orchestration).
`experiments/aegis-flight.js` preserves the existing rig interface.

The 2026-10-29 comparison used the unchanged `flight-rig.js` revision
`1beda87c9e3b`. The production armor review scene at 1600 x 828 backing pixels,
DPR 1, used the same fixed close-armor camera and studio lighting. Four ABBA
blocks used 20 warm-up and 60 measured frames each. Both versions submitted
56 draws and 28,136 triangles. CPU submission medians were 0.7 ms before and
0.6 ms after; p95 was 0.9–1.0 ms before and 0.8 ms after. These small local
CPU differences do not establish a speedup; GPU execution was not measured.
The geometry probe retained 133 batches / 40,364 triangles and zero recreated
vertex bytes per frame. Complete capital-battle state and posed geometry matched
the prior implementation across 360 frames including component destruction and
reset. Whole-ship, close armor, underside, hangar, stern and far captures were
inspected; metre scale, materials, turrets, windows and engine appearance remain
consistent. The browser flight and extracted shield controls also loaded without
runtime errors. Temporary captures and timings are in `output/module-boundaries/`.

The actual battle flight scene was also compared frozen before launch at time
zero, seed 29, 1600 x 1000 backing pixels, DPR 1, using the same ABBA warm-up
and sample counts. Each version contained 30 fighters and two capital rigs and
submitted 201 draws / 460,759 triangles. Submission medians ranged 3.4–3.6 ms
before and 3.4–3.7 ms after; p95 ranged 4.2–4.4 ms before and 3.8–4.5 ms after.
No new bottleneck was demonstrated. This checks the production rendering path;
it does not establish a live-combat GPU or whole-game frame budget.

## Standard-parts battle fleet exploration

Open [the military fleet shipyard](../studies/aegis-modular-fleet.html) for eight
capital configurations at the same metre scale: picket frigate, missile destroyer,
fleet cruiser, escort carrier, battlecruiser, fleet carrier, arsenal dreadnaught,
and command/support cruiser. The separate industrial study is preserved at
[the civilian fleet review](../studies/industrial-fleet.html).

This review uses the original procedural armor, prow, drive, turret and bridge
language. `node tools/extract-aegis-kit.cjs` extracts those primitives from the
original authoring page into `studies/aegis-module-primitives.js`; `--check`
rejects stale copies. No source is fetched or evaluated at runtime. Import-map
aliases ensure the section builder and viewer share one primitive module.

`studies/aegis-modular-kit.js` adds four proposed 144 m mission sections: missile
magazine, flight operations with external control galleries, reactor/cooling
wings, and sensor cheeks. Original armored, through-hangar and utility sections
remain available. Each recipe defines the hull sequence and independent upper
and lower socket fits. The bridge uses a common stern-terminal mount, keeping
mission-section roofs clear of its footprint. Select a ship to swap individual sections and attachments,
reset its recipe, or separate the spine modules. Whole-fleet and section-bench
views are labeled and retain a common physical scale; individual views refit the
camera. Authoring geometry retains its exact nine metres per unit conversion.

These are offline geometry concepts, not flight-ready assets. Static batching
preserves the editable assembly and turret pivots in the source tree, while the
review copy freezes their current pose. Production textures, shield envelopes,
weapons/magazines, thermal rules, collision, hangar launch contracts and actual
flight-scene performance still require integration and validation. The new
external cooling/sensor geometry exceeds the original hull envelope. Existing
production rigs, physical dimensions and gameplay remain unchanged.

Visual inspection for this pass covered the labeled eight-ship overview, all
seven section types on the bench, the missile destroyer assembled and separated,
and the fleet carrier in three-quarter and top views. Browser interaction also
verified a destroyer section swap and the resulting custom manifest. Captures
are under `output/aegis-modular/` (ignored). Individual undersides, every custom
combination, and runtime behavior remain unreviewed. Reserved mission hardware
sockets cannot receive additional attachments; other combinations are geometry
proposals rather than validated combat/engineering loadouts.

### Labeled parts toybox

Open [the toybox](../studies/aegis-toybox.html) to unpack the whole military kit:
two prows, seven mid-hulls, two drives, six attachment entries, and the command
citadel and coupling ring. The complete gun bank is listed alongside its main
and point-defense turrets, so its subassemblies can be inspected separately.
The catalog in `studies/aegis-toybox-kit.js` constructs each item from the same
factories as the fleet; it does not rescale parts for display. All overview items
retain nine metres per authoring unit, with nonoverlapping layout bounds.

Click an overview label or choose an inventory entry to focus on one part.
Previous/Next walks the 19 entries in catalog order. Individual inspection offers six camera presets including top, side, underside
and engine views; orbit/zoom remain available. The overview uses a fixed top
camera and adapts its grid to the viewport so labels stay separated. Individual
inspection fits the camera and reports actual external dimensions; these are
not nominal coupling lengths or collision envelopes. `?part=attachment-pd`, for
example, opens a stable part link. The bare socket is its actual mounting plate,
not a fictional hull section. The bridge is unpacked from the stern terminal,
and upper/lower installations reuse the same attachment geometry by rotation.

Toybox visual checks covered the labeled overview in narrow/tall and wide
viewports, point-defense close-up, through-hangar underside and heavy-drive rear.
Label selection, Next navigation, camera switching and part-link reload were
exercised in the browser. Captures are in `output/aegis-toybox/` (ignored).
This verifies the inventory presentation, not every part from every angle or
production readiness. Original capital and industrial fleet views are retained.

### Low-cost surface review

The toybox now includes Original/Candidate material switching and two focused
improvement notes for every inventory entry. `?part=prow-lance&finish=candidate`
opens the first comparison. Switching finish preserves camera pose, and switching
parts retains the selected finish. Targeted stencils, deck paint, array patterns,
bridge glazing and heat stains in the notes are proposals, not applied artwork.

The first candidate in `studies/aegis-toybox-finish.js` uses two deterministic
256-square RGBA textures shared across all treated materials: restrained paint
variation and a roughness map. Their RGBA8 storage with mipmaps is about 683 KiB.
One-time triangle-plane UV projection adds two floats per batched vertex, with
one 64 m repeat pitch across differently sized parts. The material-role changes
separate painted armor, dull recesses and exposed metal; emissive materials are
left unchanged. No triangles or draws are added, but texture sampling, UV buffers
and extra material variants have a cost. Actual flight performance is unmeasured.
The adapter operates on the disposable review batches; production assets and
shared authoring materials remain untouched. Original mode restores the exact
original material objects.

Individual original/candidate captures for all nineteen entries were visually
reviewed at the common three-quarter inspection angle via labeled contact
sheets. Captures and sheets are under `output/aegis-toybox-finish/` (ignored).
The general pass is subtle and does not replace surface-specific work: hangar
deck paint, missile identifiers, sensor faces and engine collar finishes are the
stronger next targeted candidates. Undersides, all rotations, fleet-distance
readability and actual combat performance remain outside this visual pass.

### Lighting inspection and surface-line correction

The toybox's Lighting button cycles Studio, White grazing, Amber/blue,
Magenta/cyan and Hard rim rigs. A light sweep rotates the same lights around
the part while the camera stays in place. Pause it, or scrub Light angle, to
compare Original/Candidate at an identical illumination phase. Manual scrubbing
pauses the sweep. Rig and phase are preserved in `lighting` and `lightAngle`
query parameters; e.g. `&lighting=grazing&lightAngle=0`. Preset and finish changes
do not rebuild the part or reset the camera. Low-fill rigs deliberately reveal
moving specular highlights rather than judging roughness under the studio wash.
The three directional lights and hemisphere light are reused; no shadows or
additional geometry are introduced.

The earlier candidate texture's dark grid and stepped quadrants were removed:
they crossed authored armor plates and looked like spurious seams. The shared
maps now contain only low-amplitude surface grain and roughness variation.
Existing structural panel boundaries remain authored geometry. This correction
does not imply approval of the overall material candidate.

Browser validation covered all five lighting modes, cycle wraparound, playing
the sweep and pausing by manual scrubbing. Fixed-camera original/candidate
captures under white grazing light were compared for both three-quarter and
underside views; rendered surface pixels change, although the dark underside
remains a subtle comparison. The corrected underside no longer shows the old
texture-grid line. Colored and rim-light captures are in
`output/aegis-toybox-lighting/` (ignored). These checks exercise inspection tools
and this reported artifact, not every material/view combination or approval of
the candidate finish.

### P01 roof vent texture

P01 Candidate mode now replaces its sixteen existing flat roof inserts with a
shared louvered vent treatment: seven recessed slots, metal lips, a perimeter
frame, corner fasteners and two restrained ochre alignment tabs. Original mode
retains the previous flat finish. `studies/aegis-prow-vents.js` constructs one
deterministic 256-square color tile; it uses the original box-face UVs rather
than projecting a pattern across the hull. The static batcher preserves those
UVs only for the explicitly marked roof material; ordinary surface materials
retain their existing projection path.

This review adds no geometry, preserves all part dimensions, and costs one
additional material batch for the isolated roof inserts and about 341 KiB for
the shared RGBA8 tile with mipmaps. Both modes keep the same isolated batch;
this is one draw more than the earlier unsplit toybox prow. P02, the other parts,
the military fleet and production rigs are unchanged. The texture is a baked
visual treatment, not modeled vent depth or a gameplay cooling system.

Visual checks covered P01 Original/Candidate at the same three-quarter camera
in ordinary Studio light, the Candidate under white grazing light and from
above, and the Candidate zoomed
out to about 150 px long. At that distant size the louvers merge into stable
vent patches; individual slats and fasteners are close-view detail. Captures
are in `output/aegis-prow-vents/` (ignored). This is a focused toybox proposal,
not approval of the full ship or all lighting/view combinations.

### Sensor and command equipment detailing

`studies/aegis-equipment-detail.js` supplies shared sensor, attachment and
command factories to the toybox and military fleet study. The revised naval
silhouette uses broad armored deckhouses, integrated planar sensor faces,
roof overhangs and short enclosed upper structures. Exposed lattice bracing,
crossarms, dishes and radome poles have been removed. The sensor assembly is
approximately 40 � 38 � 33 m; the command citadel is 46 � 56 � 47 m.

The original stepped command decks retain 286 individual window panes in
wraparound banks, with additional panes on solid bridge wings. The main panes
are approximately 1.2 m wide by 0.675 m high. Mount origins, fore/aft orientation
and nine metres per authoring unit are preserved. These review bounds are not
production collision or shield envelopes. Geometry is shared by both finish
modes; Original/Candidate still compares surface finishes. The military study's
sensor hull, sensor sockets and command-drive terminals reuse these factories.
Existing gameplay rigs and saved ships are unchanged. Materials remain shared
and static geometry is merged by material; there are no individual window lights.
Actual flight integration and performance remain untested.

Visual inspection covered the command and sensor parts at three-quarter studio
lighting, plus both assemblies on the complete picket ship. Captures are retained in `output/aegis-naval/` (ignored). Focused checks
cover enclosed structures, sensor proportions, window scale, normals and batching.
The earlier imagegen vent experiment remains separately recoverable in the Git
stash named `Paused P01 imagegen vent exploration`.
