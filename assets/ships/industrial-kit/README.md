# Industrial family — geometry study 02

Open [the shipyard](../../../studies/industrial-kit.html) through the repository
HTTP server. All geometry, paint and inspection controls run locally with the
vendored Three.js library. No build step, package install or runtime service is
needed. This remains a standalone modeling study, not a flight-integrated asset.

## Construction language

Shared hardware: ivory pressure cabins, dark structural steel, ochre handling
fittings, oxide/slate cargo panels, replaceable service machinery, exposed feed
lines, hollow expansion bells and three-axis maneuvering cassettes.

| Vessel | Approximate external L × W × H | Layout |
| --- | --- | --- |
| Yard tug | 23.0 × 10.4 × 8.0 m | Offset pressure capsule, auxiliary pod, three-point capture fitting, twin drives |
| Spine hauler | 55.4 × 15.5 × 10.4 m | Three open truss bays, staggered external cargo, small upper pod |
| Orbital tanker | 58.8 × 15.0 × 11.0 m | Three caged spheres, connected transfer line and EVA service bus |
| Salvage carrier | 44.9 × 22.5 × 10.4 m | Open recovery bed, offset cabin, external stores, two radial capture arms |
| Bulk-fluid carrier | 77.4 × 19.3 × 13.0 m | Two large domed vessels, restraint frames, linked plumbing, radial manipulator |

Dimensions include antennas, fittings and the default crane pose; they are
design-study proportions rather than gameplay collision envelopes. The family
view retains the same metre scale for all five ships. Individual inspection
views frame each object separately.

## Editable parts and coordinates

The source is **kit.js**, an ordinary ES module importing the local Three.js
mapping supplied by the review page. Eleven factories are available through
part(name, options): cabin, truss, cargo, tank, engine, coupler, service, crane,
rcs, bulkTank, latticeCrane. assembly(name) accepts the five vessel names, kit, or fleet.

Units are metres; +X is aft, +Y is the authoring dorsal axis, +Z starboard.
These are zero-G craft: the authoring axis does not define a gravity vector. Part origins are at their
structural centres. The dimensions export lists nominal module envelopes;
use actual geometry bounds for clearance including fittings. Truss and tank
bays connect at X ±6 m and repeat every 12 m. Adjacent bays omit the second
copy of their shared front frame. Tank joints include transfer couplers and
bridging equipment buses. The tug uses a shortened truss; the salvage bed uses shallow
side rails. Small cargo/crew variants are explicit scaled child groups.

Module socket coordinates are stored in userData.sockets and exported to glTF
node extras. Handling shoulder, elbow, telescoping carriage and capture-wrist groups remain
separate. setCranePose(root, deployment) accepts the review's 0–1 range; exports
retain the current joint transforms and named pivots, without animation clips.

The mesh helpers build closed chamfered panels with outward flat face normals,
indexed spheres, structural beams, curved pipes and hollow lathed engine bells.
Geometry and materials are shared across repeated modules. Markings and paint
wear are atlas pixels, not individual stripe meshes.

## Paint and portable exports

panels.png is a deterministic 2048 × 2048 atlas with sixteen local panel tiles.
Rebuild it with Pillow using:

    python tools/build-industrial-atlas.py

The atlas has no dependency on the concept images. It uses an available local
monospace font; font rasterization can differ between authoring machines.

The review's **Download editable glTF** embeds the paint atlas and mesh buffers,
shares repeated mesh/accessor data, preserves part/joint transforms and exports
emissive strength. glTF UVs are converted from the Three texture origin; panel
text remains outward-facing on every side. **Preview exported glTF** re-imports
the embedded file with the vendored GLTFLoader and displays that result. It
checks bounds and mapped mesh counts; visual comparison remains a separate step.

Optional dependency-free offline export:

    node tools/export-industrial-kit.cjs
    node tools/export-industrial-kit.cjs salvager

Default destination: output/industrial-kit/gltf/ (ignored). Select any part or
vessel by name; an optional second argument selects an output directory.
These files contain textures and can be imported individually into a DCC.
The authoring source stays procedural; no editable Blender source is claimed.

## Display batching and measured cost

batchStatic(root) makes a root-local static review copy, baking child transforms
and grouping compatible triangles by material. The viewer attaches it at an
identity root. The editable source tree remains intact for export and arm
pose updates. A pose change rebuilds only the review copy; ordinary frames
reuse the same GPU geometry. disposeBatch releases that copy's geometry without
disposing the shared source geometry/materials. This is a review helper, not a
production flight renderer integration.

Historical pre-zero-G measurements, recorded in the foreground shipyard, 624 × 888 CSS viewport, 936 × 1332 backing
resolution, DPR 1.5. Fixed fitted 3/4 camera, grid/wireframe/rotation off, current
textured ship only, four directional lights plus hemisphere lighting, cached
2048-pixel static shadows. No simulation, effects, traffic or collision work.
Each A/B/B/A leg warms for 25 frames and samples 90 frames. Source and batched
legs preserve camera, resolution and every triangle. Render submission is timed
with performance.now; GPU execution is **not** measured.

| Ship | Triangles retained | Main draws source → batched | CPU submit median | CPU submit p95 | Frame cadence median |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hauler | 37,564 | 765 → 9 | 2.55 → 0.20 ms | 2.95 → 0.30 ms | 14.8 → 14.8 ms |
| Salvager | 31,552 | 674 → 9 | 2.40 → 0.20 ms | 2.80 → 0.25 ms | 14.7 → 14.6 ms |

These measurements justify batching the detailed static display; they do not
establish a gameplay speedup or a universal frame budget. The sampler downloads
its configuration and raw leg summaries. Workspace summaries and labeled
captures are under output/industrial-kit/ (ignored).

## Verification and remaining work

node tests/industrial-kit.cjs checks finite geometry/unit normals, outward atlas
orientation, index/buffer validity, UV-origin conversion, embedded materials,
mesh reuse, transformed batch bounds/triangle counts, crane pivots, sockets and
an unobstructed ray into the engine throat. It is registered in the artwork group.

Browser inspection included all four ships in 3/4 view, hauler/tanker/salvager
undersides, tug/engine aft views, the salvage bed from above, crane deployment at
0/0.5/1, and textured hauler/tanker export previews. Captures are labeled in
output/industrial-kit/. These checks establish this modeling iteration, not
approval of every surface from every angle.

Still open: richer surface-specific wear, interiors, engineering load/mass and
thermal plausibility, collision/LOD/breakup contracts and a measured performance
pass in an actual flight scene before runtime readiness. The review's articulated
cranes are modeling pivots, not a physical recovery solver.

## Suited crew and fighter scale references

The vessel views now start with **Suited crew + fighter** enabled. Three frozen
1.80 m Quaternius astronauts in high-visibility orange suits float in mixed
orientations beside each vessel; a
calibrated 12 m Spitfire sits clear alongside. The family view has three crew
per ship and one fighter. Smaller component views omit these references; the large tank/crane views retain them.

The figures reuse quaternius-astronaut/poses.js and its existing local CC0 source;
the fighter reuses aegis-kit/reference-fighter.js with its authored 9 metres per
unit conversion. scale.js caches shared static geometry/materials and preserves
these physical sizes across every view. The camera includes visible references
in its framing. Ship dimension readouts and editable glTF exports remain ship-only;
the benchmark temporarily hides references to preserve its ship-only workload.
References are included in PNG renders. The earlier performance table excludes them.

## Zero-G pressure cabins and cargo handling

The primary cabin is an ellipsoidal pressure shell with three recessed octagonal
viewports, sealed lateral access collars, radial EVA handholds, external service
packs and a circular aft connector. Auxiliary crew pods use rounded pressure
vessels too. There are no windshields, road-style doors or steps.

bulkTank is a 28 m transport module around a continuous 24 m × 11 m vessel:
a 16 m barrel with two 4 m ellipsoidal heads. Circumferential restraints,
structural bands, equipment buses, manifold valves and a pump cassette remain
separate geometry. Tile 15 supplies weld seams and small fluid stencils.
No rated fluid capacity, mass or engineering certification is assigned.

The legacy factory names crane and latticeCrane now create small and large
rigid handling arms. Both have shoulder/elbow joints, a telescoping carriage,
a rotating wrist and three positive capture jaws. There are no hoist ropes,
counterweights or world-vertical compensation. The large arm mounts radially
between the bulk carrier's tanks; salvage arms mount on opposing hull faces.

**Arm configuration** calls setCranePose(root, fraction). **Arm reach** calls
setArmExtension(root, fraction), translating the carriage along its local axis:
2.2 m on the large arm and 1.2 m on the small arm. Fractions clamp to 0–1.
setHoistPayout remains a compatibility alias for setArmExtension; it no longer
models a hanging load. Exports preserve named joints and the current pose.
This is articulated modeling geometry, not a physical cargo-recovery solver.

The tank's service strips use ribbed equipment covers and short EVA handholds,
rather than guarded walkways. Lower frame members carry structural connections;
they do not act as landing skids. The tug uses a radial three-point capture
fitting. Crew references float in different attitudes and retain 1.80 m stature
independently of their world-space Y bounds.

Focused checks cover finite geometry, transformed batching, export integrity,
tank dimensions/outward winding, preserved actor scale, rigid arm extension
and covariance under arbitrary whole-rig rotation. Browser captures for this
iteration live under output/industrial-kit/zero-g/ (ignored).

Direct review links accept ?model=bulkCarrier, ?model=cabin, ?model=bulkTank or
?model=latticeCrane. Flight integration, collision, rated loading and fluid
gameplay remain outside this modeling pass.

### Zero-G carrier review measurement

Kit revision 2235656bffbe retains **68,802 triangles** with **630 → 8** ship-only
main draws. At 624 × 888 CSS / 936 × 1332 backing, DPR 1.5, matched A/B/B/A
sampling recorded CPU submission median **1.90 → 0.15 ms**, p95 **2.20 → 0.20 ms**.
Frame cadence median was **13.3 → 13.3 ms**, p95 **13.5 → 13.7 ms**. GPU execution
was unmeasured. Each leg warmed for 25 frames and sampled 90, with a fixed fitted
3/4 camera, references hidden, cached 2048 shadows and no simulation/effects.
The reference actors returned after timing. Full npm run check passed 145/145.

Visual inspection covered the cabin close-up, large arm at both articulation
extremes and full extension, tug 3/4, salvager top, carrier 3/4 and belly, plus
the textured carrier after glTF re-import. These checks cover this study only;
flight-scene performance, collision and engineering loads remain unmeasured.

## DW-14 route assembly study

Open ?model=modular in the shipyard. The route builder treats the ship as a
sequence of rigid scaffold modules, with interchangeable contents inside. This
extends the original fleet study using its existing containers, pressure cabins,
service cassettes, drives and large domed fluid vessel. Existing fleet views
remain available for comparison. The new module standard is an explicit study;
it does not silently rescale the original 12 m truss or every legacy ship.

A structural bay is 14 m long. Four longerons occupy Y/Z ±6.2 m, with braced
perimeter faces, end frames, four corner locks and paired utility connections.
Adjacent bay socket planes coincide exactly; the joint is rigid, with loads
carried around the perimeter rather than through a flexible train coupling.
There is no gravity-defined floor. A single cabin assembly and a drive bank
connect through load-spreading terminal adapters.

| Insert | Standard bays | Contents |
| --- | ---: | --- |
| Container rack | 1 | Four unchanged box cargo modules and corner restraints |
| Fluid sphere | 1 | 9.6 m sphere, restraint rings and transfer fittings |
| Service machinery | 1 | Four service cassettes, radiators and radial handling arm |
| Crew pressure module | 1 | Rounded cabin, auxiliary vessel and service packs |
| Empty scaffold | 1 | Open structure for inspection or later payload designs |
| Bulk vessel | 2 | Shared continuous 24 × 11 m domed fluid vessel |

The **Route loadout** presets are Container run, Mixed freight, Bulk-fluid
transfer and Field support. Change each module's insert, use its arrows to
reorder it, or add/remove modules. The study accepts one to six modules, with
double-length fluid modules counting as two structural bays. Terminal cabin
and drive assemblies remain attached at the ends. **Assembly separation**
translates modules apart for inspection; separated views are exploded diagrams,
not operating ships. Changing a preset restores coupled spacing.

Source APIs: moduleStandard, routePresets, standardBay(type), and
buildConsist(types, {separation}). For example,
buildConsist(['cargo','bulkFluid','empty']) creates four structural bays.
assembly('modular') returns the default mixed consist. Per-module sockets,
payload identity, span, manifest and bay bounds are JSON-safe node metadata
and survive embedded glTF export. Each bay is a separate named hierarchy.
The UI exports its current arrangement and articulation.

Focused regressions cover interface alignment, double-bay spacing, payload
validation, cargo containment, explosion without rescaling, exact static
batching, embedded exports and viewer syntax. Browser inspection additionally
checks route switching, payload swaps, reordering, count limits and round trips.
Captures, timing evidence and individual module/route exports are stored in
output/industrial-kit/modular/ (ignored). Route planning, mass/fuel budgets,
collision, cargo operations and actual flight integration remain future work.

### DW-14 measured review cost

Kit revision ff90512804d8, foreground shipyard, 624 × 888 CSS / 936 × 1332
backing, DPR 1.5. Fixed fitted 3/4 view with every module visible. References
were included in framing and hidden during timing. Each A/B/B/A leg warmed
for 25 frames and sampled 90; 2048 static shadows were cached. This task's tests and asset builds finished before timing; no simulation or effects ran.

| Six-module consist | Triangles retained | Draws source → batched | CPU submit median | CPU submit p95 | Cadence median | Cadence p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Container racks | 103,802 | 1,951 → 9 | 5.20 → 0.20 ms | 6.80 → 0.20 ms | 13.3 → 13.3 ms | 17.9 → 18.5 ms |
| Crew pressure modules | 208,238 | 1,255 → 8 | 3.55 → 0.15 ms | 4.25 → 0.20 ms | 13.3 → 13.3 ms | 13.9 → 14.1 ms |

These compare editable sources with exact static material batches. GPU time
was not measured; cadence medians stayed unchanged and occasional longer frames
persisted, so this does not establish GPU headroom or a whole-game speedup.
The full repository check passed **145/145 entries**. Visual inspection covered
all four route presets, the mixed consist coupled/exploded, six-module limits,
reordering/swapping/removal, and textured mixed-consist glTF re-import.

## Standard-parts fleet exploration

Open [the fleet study](../../../studies/industrial-fleet.html) for nine proposed
working configurations at a common metre scale and an interchangeable insert bench.
The standalone recipe module is `studies/industrial-fleet-kit.js`; it reuses
DW-14 frames and the original cabin, drive, cargo, service and manipulator parts.
Four new insert proposals add external thermal panels, a workshop, a sensor mast
and service stores. Single spines vary in length and loading; paired spines and
a transverse three-hull carrier explore broader silhouettes. Each lane retains
its own pressure cabin and drive bank. These are rigid assemblies, not docking
or construction gameplay. The original route builder and flight assets are unchanged.

The power insert has external wings and the survey insert has an external mast;
the old internal payload envelope does not describe these appendages. Treat them
as concept geometry until attachment loads, clearance, collision, thermal behavior
and flight-scene performance are established. Static display batching preserves
the editable source assemblies. No production readiness is claimed.

Visual review for this pass covered the nine-ship overview at shared scale,
the eight-insert bench, and the recovery catamaran close-up in three-quarter
view. The overview capture is `output/industrial-fleet/fleet.png` (ignored).
Undersides, every individual recipe, deployed-arm clearance and flight behavior
remain unreviewed. Regression checks cover standard interfaces, lane/bay counts
and preserved geometry under static batching.

## Freighter finish and layout pass (2026-11-08)

[Freighter finishes](../../../studies/freighter-finishes.html) compares closed
service sills, open perimeter rails and crossed braces on each production
carrier. Drag to orbit; cycle views for bow, stern and belly. The atlas toggle
compares painted detail with plain surfaces. This intentional review page uses
Three.js; flight continues to use the existing static-buffer renderer.

`buildFreighter(name, {treatment})` authors the three existing flight model IDs.
Container carriers have two parallel three-bay cargo lanes and closed lower
service sills. Bulk-fluid carriers have two parallel double-vessel lanes and
open rails. Mixed ships retain one spine. Both wider layouts share one cabin
and four-engine drive bank, with terminal crossmembers joining the cargo lanes.
Interior locks follow their lane; no locks float in the centre gap. Module pitch,
payload scale, terminal positions and engine effect anchors stay in metres.
The exporter rebuilds the exact collision tree from the final geometry.

Painted access panels, fasteners, vents, rubbed edges and seams use the existing
2048-square color atlas. There are no added runtime textures or shader features.
The static export remains 9 / 9 / 8 material batches for container / mixed /
fluid. Triangle counts changed from 70,826 / 67,262 / 54,114 to
99,658 / 65,294 / 64,506. The wider silhouettes deliberately add cargo geometry;
paint detail adds none. GPU geometry remains shared across convoy instances.

Focused checks: `node tests/freighter-finishes.cjs`, industrial-kit geometry and
export checks, convoy collision and mission checks. The high-speed collision
fixture now targets the middle of a cargo side, avoiding the new corner contact
that can deflect rather than reverse the fighter's lateral velocity.

Visual review includes container stern three-quarter and tanker stern/belly
in the finish viewer. Captures are under ignored `output/freighter-detail/`.
This is an initial visual pass for further art direction; no whole-game GPU
headroom or every-angle visual approval is claimed.

The foreground production convoy comparison used the unchanged starting cockpit
camera, 1838 x 1461 backing resolution, DPR 1.5, production artwork, 100% render
scale, normal effects, frozen actors/projectiles and 30 freighters. Each old/new
asset run used OFF/ON/ON/OFF, 20 warm-up and 90 sample frames per block.
Original assets: ON CPU median/p95 3.10/3.80 ms, 95 draws, 2,045,998 triangles;
OFF 1.50/1.80 ms, 39 draws, 123,498 triangles. Revised assets: ON 3.10/3.60 ms,
95 draws, 2,418,558 triangles; OFF 1.40/1.70 ms, 39 draws, 123,498 triangles.
All legs had 13.30/13.40 ms median/p95 rAF cadence. This supports unchanged
submission cost in this snapshot despite broader silhouettes; it establishes
neither GPU headroom nor live-combat FPS. No GPU timer was used. Tests/builds
were complete during the measured revised run. The old run reused the original
geometry/collision bake with the current atlas and current renderer. Capital
preparation was outside sampling and varied strongly between page loads.
The runtime convoy starting view was also inspected in motion; engine effects
remain aligned to the shared central drive bank.

## Purpose-built freight packaging (2026-11-08)

The default `buildFreighter` now packages cargo around its job. The earlier
DW-14 layouts remain available through `{packaging:'frame'}` and the review's
Previous frame option; the standard module builder itself remains available.
The comparison uses a common camera fit for each old/new pair.

The large carrier retains 24 unchanged containers in three exchangeable
cassettes. Longitudinal pitch is 10.6 m, lateral pitch 5.1 m. A 1.1 m central
channel contains the thrust spine, cassette shear webs and corner locks. Whole
cassettes are intended to release radially; this is a design premise, not an
implemented cargo-handling simulation. Overall length/height/width changes from
64.4 / 13.5 / 27.4 m to about 54.1 / 10.9 / 20.4 m. The smaller local feeder
carries eight containers and has no empty trailing scaffold bay.

The tanker retains four unchanged 24 m long, 11 m diameter capsule vessels.
They sit at 25 m longitudinal and 12.4 m lateral pitch. Conformal collars and
short inboard struts transmit loads to the continuous centre spine; a common
transfer bus, isolation valves, pump cassettes and shielded transfer ports
explain fluid handling. Rectangular cages and remote corner locks are gone.
Pressure-vessel atlas tiles use inspection covers rather than ventilation slots.
No capacity, structural certification or mass/fuel recalibration is claimed.

The command module and four drive cassettes share ivory chamfered housings,
dark metal joints, ochre collars/conduits and matching service-pack dimensions.
The front uses small recessed viewports. The legacy bulb cabin is retained in
the previous-frame comparison and the original industrial study.

`convoy-flight.json` now optionally provides `engineMouths` in flight metres,
matching its baked geometry. The scenery loader uses these anchors and retains
its manifest-length fallback for older bakes. Collision trees are rebuilt from
the exact final render geometry. Model IDs and saved convoy state stay compatible.

Container / feeder / tanker now use 7 / 7 / 6 shared material batches and
66,368 / 32,852 / 33,292 triangles, versus 9 / 9 / 8 and
99,658 / 65,294 / 64,506 in the previous pass. The geometry binary changes from
22,027,968 to 12,721,152 bytes. These reductions come from removing vacant
structure and simplifying the command housing; cargo and tank scale is retained.

Visual inspection covered new container bow/stern, tanker bow/belly, the small
feeder, and old/new switching. The viewport now gives controls their own column.
Captures are under ignored `output/freighter-packaging/`. The shapes are design
proposals for further art direction, not validated spacecraft engineering.

### Verification and measured convoy cost

Focused packaging/source-bake tests, the five-mode convoy collision suite, the
complete convoy mission regression and strict application type checking passed.
The chase fixture stages its player in a defined 400 m interception envelope
after wingman fire begins, preserving a real chase/aim/gun path while avoiding a
race in which the wing finishes before the player arrives. No gameplay weapon,
AI, health or collision rules were changed for this art pass.

Matched foreground starting-cockpit samples used 1838 x 1461 backing pixels,
DPR 1.5, 100% production artwork, normal effects, frozen AI/projectiles and 30
freighters. Each before/after run used OFF/ON/ON/OFF, 20 warm-up frames and 90
samples per block. No builds or tests ran during timing; GPU time was unmeasured.
Before: ON CPU median/p95 3.60/4.50 ms, 95 draws, 2,418,558 triangles;
OFF 1.80/2.20 ms, 39 draws, 123,498 triangles. After: ON 3.00/3.40 ms,
89 draws, 1,449,098 triangles; OFF 1.40/1.80 ms, 39 draws, 123,498 triangles.
Both runs recorded 13.30/13.40 ms median/p95 rAF cadence. Background timing
variation also changed the OFF baseline, so these samples support the reduction
in submitted geometry and acceptable submission cost in this scene, not a
precise whole-game speedup or GPU-headroom claim. Capital preparation was
outside timing (1,475.6 / 1,531.8 ms). The actual convoy was inspected in motion,
with engine glow aligned to the shortened ships' authored exhaust anchors.

## Hardware close-up and curve-density review (2026-11-08)

The freighter review now isolates the command module, one engine, or the full
engine bank. Inspection found full generic atlas panels repeatedly mapped onto
shell faces, trim, hatches and vent frames. Hardware now addresses dedicated,
padded regions of tile 14: quiet ivory shell paint, plain graphite trim, one
access-cover graphic, a louver inset, and a separate cargo registry label. The
chamfers use quiet paint/trim instead of fragments of text and panel borders.
The 2048-square atlas and shared paint material remain unchanged in number and
resolution. Tile 14's old whole-tile registry use is remapped to its new label
rectangle. There are no new runtime texture fetches or shader features.

The original engine's 2,912 triangles comprised: rings 960, bell 704, pipes 480,
cylinders 384, panel housings 264, and supports 120. Its smooth normals were
already present; excessive subdivision was mainly on incidental hardware.
The revised engine has 1,824 triangles: rings 320, bell 704, pipes 160,
cylinders 256, housings 264 and supports 120. The bell retains 32 angular
segments for its silhouette. Its small neck ring uses 16 segments, outer rim
24, thin torus sections four sides, conduits ten path steps/four sides and
small cylinders 16 sides. Interpolated vertex normals retain smooth lighting;
silhouette faceting remains visible at sufficiently extreme magnification.

Across 120 visible engines this removes 130,560 submitted triangles, from
349,440 to 218,880. Whole-ship instancing shares buffers and material draws;
it does not eliminate per-instance vertex/pixel work. This was a bounded
geometry cleanup, not evidence that 3k triangles alone caused a bottleneck.

Draw/material counts remain 7 / 7 / 6 for container / feeder / tanker. Triangle
counts are now 62,016 / 28,500 / 28,940; the binary is 11,467,776 bytes. Editable
metre dimensions, hollow engine bell, sockets, module placement and engine
anchors remain intact. The exact collision bake was rebuilt for the coarser
hardware. Focused packaging/UV tests, industrial geometry/export checks and the
five-mode convoy collision suite pass. Regressions cover padded UVs, quiet shell
regions, smooth ring seams and a 2,000-triangle engine budget.

Visual inspection covered command front/side/underside, engine front, bell,
side/underside, and the assembled four-engine bank. Labeled captures are in
ignored `output/freighter-surfaces/`. Shell graphics are deliberately restrained;
this pass does not add a normal map or photographic microdetail.

The matched foreground convoy measurement retained the starting cockpit camera,
1838 x 1461 backing resolution, DPR 1.5, 100% production artwork, 30 freighters
and normal effects. AI/projectiles were frozen; each run used OFF/ON/ON/OFF,
20 warm-up and 90 samples per block. Builds/tests were idle during sampling.
Before: ON CPU median/p95 3.00/3.50 ms, 89 draws, 1,449,098 triangles;
OFF 1.50/1.70 ms, 39 draws, 123,498 triangles. After: ON 3.20/4.20 ms,
89 draws, 1,318,538 triangles; OFF 1.70/2.10 ms, 39 draws, 123,498 triangles.
Both had 13.30/13.40 ms median/p95 rAF cadence. The baseline moved too; no
submission or frame-cadence improvement was demonstrated. GPU execution was
not timed. This confirms a modest geometry saving with unchanged draws, not a
claim that the original engine count was an established gameplay bottleneck.
Capital preparation, outside sampling, was 1,513.1 / 1,685.4 ms.


## Command and drive close-up polish (2026-11-08)

The front viewports now sit 105 mm behind their protective rim. The port rims
use 24 angular segments and four tube sides with smooth normals, retaining a
round close-up outline without the former 40-by-6 tessellation. Rear command
collars use 16 sides. The command module now has 1,582 triangles versus 2,252.

The engine bell's inner liner uses the existing darker steel material while
the outer shell and rim retain their brighter metal finish. The profile is
split at the lip without adding profile stations or changing the 32-sided bell
silhouette, hollow throat or exhaust anchor. Its two existing materials batch
with the other steel and edge parts, so the isolated engine still has five
material batches. The engine now has 1,826 triangles; a flush identification
mark accounts for the two added triangles relative to the previous pass.

Both modules have restrained E-04 / C-01 identification marks in dedicated
hardware-atlas rectangles, separate from the quiet paint and trim regions.
These are opaque two-triangle surface marks using the existing shared atlas,
not transparent decal passes. The access-cover latch has a clearer metal edge
and recess painted into its existing graphic. No additional runtime textures,
materials or shader features were added.

The review now offers named rear-quarter, front-quarter, underside, aft, front,
side and top cameras. Visual checks covered engine three-quarter/liner and
command front-quarter/front, including the round port outlines and hatch latch.
Captures are under ignored `output/freighter-polish/`. Focused regressions cover
the actual glass-to-rim depth, identification marks, darker liner, shared material
batches and the existing geometry/UV/normal/engine-throat contracts. The industrial
kit suite, freighter checks and five-mode convoy collision suite passed.

Final container / feeder / tanker triangles are 61,354 / 27,838 / 28,278, with
7 / 7 / 6 shared material batches. The runtime binary is 11,277,120 bytes.

A foreground production-convoy readiness sample at the unchanged starting
cockpit camera used 1838 x 1461 backing pixels, DPR 1.5 and 100% production
artwork. OFF/ON/ON/OFF, 20 warm-up and 90 frames per block, frozen AI/projectiles,
normal effects, no concurrent builds/tests. ON CPU median/p95 was 3.30/4.20 ms,
89 draws and 1,298,678 triangles; OFF was 1.70/2.30 ms, 39 draws and 123,498
triangles. Both had 13.30/13.40 ms median/p95 rAF cadence. GPU execution was not
measured; this is a readiness sample, not a whole-game speedup claim. Capital
preparation was 1,744.5 ms, outside sampling. Counts preserve existing draws and
remove 19,860 triangles from the preceding 30-ship snapshot.


## Observation-bay cockpit variant (2026-11-08)

The compact command module now has a projecting, faceted observation bay in
place of its two small portholes. Two broad forward panes, two side panes and
three overhead panes wrap around the pilot-facing end. An octagonal ivory
pressure frame, central front mullion and protected opaque lower sill retain
the industrial design language shared with the engine housings. Each glass
panel is planar, slightly inset in a darker gasket, with outward triangle
winding. The glass uses the existing opaque glazing material; there is no added
transparency pass, environment-map fetch or interior model.

The command module is now about 9.0 m long rather than 7.8 m, preserving its
attachment point and metre scale. Cargo packing, spine, engines, exhaust anchors
and model IDs are unchanged. The canopy uses simple twelve-triangle mullions;
the module has 1,368 triangles rather than the former 1,582, and still five
material batches. Complete container / feeder / tanker assets have
61,140 / 27,624 / 28,064 triangles and retain 7 / 7 / 6 batches. The geometry
binary is 11,215,488 bytes. The exact collision bake includes the projecting bay.

Focused freighter regressions verify seven windows, the forward projection,
replacement of the old glass cylinders, planar panes, outward winding, shared
materials and matching source bake. The industrial geometry/export suite and
five-mode convoy collision suite passed. Visual inspection covered the command
front-quarter, front and roof, plus the complete container carrier silhouette.
Labeled captures are under ignored `output/freighter-cupola/`.

A foreground starting-cockpit readiness sample used 1838 x 1461 backing pixels,
DPR 1.5, 100% production artwork, normal effects and frozen AI/projectiles.
OFF/ON/ON/OFF blocks warmed for 20 frames and sampled 90, with builds/tests idle.
ON CPU submission median/p95 was 3.00/3.40 ms, 89 draws and 1,292,258 triangles;
OFF was 1.40/1.80 ms, 39 draws and 123,498 triangles. Both had 13.30/13.40 ms
median/p95 rAF cadence. GPU execution was not measured; these are current-scene
readiness figures, not a claimed whole-game speedup. Capital preparation was
1,496.0 ms outside sampling. The additional glazing introduces no material draws.


### Pointed angular prow iteration

The observation bay now tapers more strongly toward a chevron windscreen.
Two forward glass facets sweep back from a central vertical prow ridge; four
planar roof facets carry that ridge into the pressure housing. A mirrored shear
of the tapered loft gives the pointed plan silhouette. The roof and lower sill
are divided at the centreline so each window remains flat rather than twisting
a quad. There are now eight glazed panes. The rear housing, service packs,
spine connection and engine-family styling are retained.

The command module is about 10.0 m long and has 1,446 triangles, 78 more than
the first observation-bay version; its five material batches are unchanged.
No texture, material or shader feature was added. The final container / feeder /
tanker counts are 61,218 / 27,702 / 28,142 triangles, still 7 / 7 / 6 material
batches; the binary is 11,237,952 bytes. The exact hull bake includes the new prow.

Focused checks verify the opposed windscreen normals, forward sweep, eight
panes, planar glazing, outward winding, authored scale and shared batches. The
industrial geometry/export and five-mode convoy collision suites passed.
Visual inspection covered close front-quarter and top views plus the complete
container carrier. Captures are under ignored `output/freighter-prow/`.


## Production freighter alignment passes (2026-11-08)

Structural attachment, service-plumbing and whole-assembly checks corrected:

- Cargo locks had a 60 mm gap above the shear web. Their bases now overlap the
  web and reach the container corner fittings.
- Container RCS pods occupied the narrow inter-container channel, with jets
  entering payload space. They now sit on short outboard brackets; opposite
  sides orient their lateral nozzles outward. Cargo packing remains unchanged.
- Tanker RCS pods intersected a domed tank or the rear pump package. Fore pods
  now attach at the forward coupling; rear pods attach outside the pump housing.
  Clearance checks cover the domed tank envelope and pump geometry.
- Radiators crossed upper engine housings and vent packs, and their booms began
  outside solid supports. The panels now sit 2.2 m farther forward, ahead of the
  drives, with booms rooted inside the service housing and meeting panel undersides.
- Coupling reinforcement rails stood away from their shaft and ended unsupported.
  The compact freighters now seat those rails into the coupling cylinder.
- Tank valve bodies, handwheels and pipe runs did not share an axis or a complete
  connection to the common bus. Each branch now has a tank-penetrating outlet,
  aligned valve, vertical stem, three-spoke handwheel and connected riser/crosslink.
  Wheels sit above the shared manifold with clearance.
- The pump shield touched hatch handles and lacked supports. It now clears the
  handles on four standoffs. Transfer ports formerly buried inside the cassette
  now project from the lower fascia, clear of ventilation grilles and RCS pods.

The legacy framed comparison and original assembly layouts retain their earlier
geometry. These fixes apply to the three compact production freighters. Engine
positions, exhaust anchors, cargo/tank dimensions, materials and metre scale are
preserved. The container carrier's overall width grows to about 24.4 m because
its small maneuvering pods now sit outside the 20.4 m cargo block.

The review adds Cargo cassette, Tank valve branch, Pump + shield and RCS mounting
inspection views. Source and batched transformed bounds, actual lock/web/cargo
contact, radiator/drive separation, boom anchor containment, coupling seating,
RCS orientation and clearance, valve/stem/wheel alignment, manifold connections,
shield/hatch clearance and exposed transfer ports have focused regressions.
Visual inspection covered container and tanker undersides, the feeder as a whole,
engine bank front/rear quarters, cassette side, RCS mount quarter, valve quarter/top
and the pump/shield package. Captures are in ignored `output/freighter-alignment/`.

Final container / feeder / tanker counts are 61,266 / 27,750 / 27,846 triangles,
still 7 / 7 / 6 material batches. The binary is 11,218,752 bytes. Collision trees
were rebuilt from the exact final geometry. No simulation rules were changed.

The industrial geometry/export suite, attachment regressions and five-mode convoy
collision suite passed on this pass. A foreground production readiness sample
used the starting cockpit pose, 1838 x 1461 backing pixels, DPR 1.5, 100% production
artwork, normal effects, frozen AI/projectiles, and idle builds/tests. OFF/ON/ON/OFF
blocks warmed for 20 frames and sampled 90. ON CPU submission median/p95 was
3.10/3.60 ms, 89 draws, 1,292,598 triangles; OFF was 1.50/1.90 ms, 39 draws,
123,498 triangles. Both had 13.30/13.40 ms median/p95 rAF cadence. GPU execution
was unmeasured. This establishes the current scene cost, not a whole-game
speedup; capital preparation was 1,680.3 ms outside sampling.


## Bevel atlas sampling correction (2026-11-08)

The pixelated edge bands were a UV-mapping artifact: generic chamfers stretched
a roughly nine-pixel-square atlas-border crop over long physical bevels. That
crop included the panel outline and its wear marks, producing large camouflage-
like patches beside otherwise sharp decals. Generic bevels now sample one fixed
texel from a reserved flat-paint swatch in each tile's gutter. Face artwork keeps
its detailed mapping, and the dedicated hardware-region mapping is preserved.
The generator fills the eight-by-eight swatches deterministically with each
paint color. No additional texture, material, shader or geometry was introduced.

A focused regression checks diagonal chamfer normals against the fixed swatch
UV, using real service-panel geometry. Freighter and industrial geometry/export
checks passed. Exact baked position/normal fingerprints, triangle counts and
material batch counts match the preceding alignment revision for all three
production variants. Only UVs/atlas pixels and source fingerprints changed.
Visual review repeated the pump-and-shield close-up, including the long bevels
beside the face decals. Captures are under ignored `output/freighter-edge-paint/`.

## Flush RCS caution paint (2026-11-08)

RCS warning stripes now use a two-triangle surface marking on the flat housing
roof, cropped within the shared atlas hazard tile. The old chamfered warning
slab and its striped side faces are removed. The marking stays clear of roof
bevels and adds no texture or material batch. Each RCS saves 42 triangles
(5,040 across 120 units); this is a geometry reduction, not a measured FPS claim.
Production geometry and exact collision bakes were regenerated. Focused freighter,
industrial-kit and convoy-collision checks passed, and the RCS mounting was
visually inspected in the review page. Capture: `output/freighter-caution/`.

## Clean tank paint (2026-11-08)

Removed the atlas generator's random dark border chips, which read as loose
pixel clusters when stretched over vessel shells. Pressure and bulk vessel
tiles also omit scattered scratch strokes. Seams, identification markings and
subtle paint grain remain. Texture dimensions, geometry and material batches
are unchanged. Freighter checks passed; tanker surfaces were visually reviewed.

## Sealed transfer hardware (2026-11-08)

Removed exposed valve handwheels, spokes and stems from the compact tanker
branches, plus manual wheel fittings from the source bulk-tank module. Retained
the isolation bodies and connected transfer plumbing. The production tanker
now has 26,638 triangles (1,040 fewer), still six material batches. Regenerated
geometry and exact collision bakes; reviewed the isolated transfer branch.

## Dome UV correction (2026-11-08)

Bulk-vessel domes now sample quiet paint from the shared atlas swatch instead
of wrapping rectangular panel borders into rings and pinching pixels at the
poles. Duplicated tangent vertices separate barrel and head UVs while keeping
the same positions, smooth normals, triangle count and material batches. Barrel
seams remain. Reviewed the tanker front view and regenerated production bakes.

## Illustrated dome texture (2026-11-08)

Generated head-on ivory pressure-shell artwork is retained in dome-source-v1.png
(native 1254 square). The atlas builder resamples it once with Lanczos, matches
the ivory field and packs a 2048-square region beside the original atlas, making
panels.png 4096 by 2048. Resampling does not add source detail. Domed-head UVs
project local Y/Z onto this drawing, with opposite U orientation at each end to
keep stencils readable. Separate tangent vertices keep the barrel mapping intact.
There is no polar UV pinch and no custom shader. Existing texture filtering and
mipmaps handle minification; unlimited close-up magnification is not pixel-free.

Authoring texture repeat.x is 0.5; both flight and glTF exporters bake that scale
into U. Original atlas regions and material batches stay shared. Geometry and
collision positions are unchanged: tanker 26,638 triangles and six batches. The
atlas doubles base RGBA storage from 16 to 32 MiB (about 21.3 MiB additional
with mipmaps), shared by the fleet. No frame-time improvement is claimed.
Front close-up reviewed; evidence lives in output/freighter-dome-uv/.

## Illustrated cylinder barrels (2026-11-08)

barrel-source-v1.png is generated matching ivory panel artwork (native 1254
square). The atlas builder prepares a 2048x1024 strip with a 32-pixel quiet
perimeter, normalizes the paint field, and packs it below the existing sheet.
The atlas is now 4096x3072, shared by the fleet. Barrel UVs map the full 16m
length and circumference into that strip; domes keep their separate projection.
No custom shader, geometry or material batch was added.

The authoring map now uses repeat (.5, 2/3) and offset (0, 1/3). Flight and glTF
exports bake U*.5 and (1-V)*2/3, keeping every atlas region in the same pixel
location. Base RGBA storage is 48 MiB (about 64 MiB with mipmaps), 16 MiB base
more than the dome-only atlas. Frame time is not benchmarked for this art pass.
Front/quarter and side surfaces and ordinary flight integration were reviewed;
focused geometry/export and collision checks cover the rebuilt production bake.

### Barrel wrap coverage correction

Removed generated blank margins around the circumference before packing the
barrel strip. Its first and last bands now share a weld-bearing row, while only
the axial ends fade to quiet paint. UVs sample eight pixels inside those bands.
Top-view inspection confirms continuous weld rings across the former blank gap;
matched pixel rows preserve line detail at the join. Atlas size, triangles and
batches are unchanged.

### Slight seam weight increase

The atlas builder blends 25 percent of a three-pixel minimum filter into only
the generated dome and barrel regions, adding a small dark-edge footprint so
fine welds retain more coverage when minified. Broad paint and highlights are
preserved. Compared the same rear-quarter view before/after; no texture-size,
geometry, material, shader or draw-count changes.

## Cargo paint and operator atlas (2026-11-09)

Cargo modules retain their approximately 9.65x4.55x4.55m bodies and existing
heavy corner interfaces. Generated cargo-source-v1.png supplies one neutral
512-square face sheet in previously blank atlas pixels (2048,2048). Its long
side, end doors and roof have separate UV regions. The shipped PNG contains
only that neutral recipe; cargo-paint.js builds eight colored tiles once in
Canvas, with white ink and dark hardware protected from the recolor.

Eight operators have distinct names, simple emblems and serials. Two of eight finishes (one quarter of a balanced load)
carry broad bands, diagonal sashes or contrasting roof bands that remain
visible at gameplay distance; others stay mostly solid. Corrugation pitch, faded
paint, repair patches and identification bands add variation without another
image download. Logos and liveries are ordinary Canvas drawings, not shaders.
The same prepared texture feeds study meshes, flight batches and target views.

Atlas dimensions and GPU storage remain 4096x3072 / about 64 MiB with mipmaps.
The neutral tile adds 367,803 bytes to the PNG versus the preceding commit;
small paint/decal recipes are code. Palette preparation measured about 212ms
once in the initial study and 281ms in the final flight load on this machine, excluding flight PNG encoding/decoding.
There is no per-frame recoloring. No frame-time speedup is claimed.

Baked corrugation and registry artwork replace small side-rib/label meshes.
Container carrier: 48,426 triangles / seven batches; feeder: 23,358 / seven.
The production binary shrinks from 11,070,528 to 9,448,512 bytes. Source geometry,
paint selection and exporter UVs have focused coverage, as do label color
protection, one-time preparation and variant placement. Browser glTF exports
can embed a prepared painted atlas; offline Node exports use the neutral source
region as a fallback. Original generated source images are authoring inputs
and are not fetched by gameplay.

### Stable random cargo loads

Each freighter ID yields a stable seed and each box has an independent slot.
A small integer recipe selects one of eight recipes per box; repeats are allowed
and bold liveries average one quarter fleet-wide. The review page has a Shuffle
cargo button. Source factories accept cargoSeed for reproducible inspection.

The flight bake encodes box identity in the integer part of cargo U coordinates.
The existing raw and PBR vertex stages decode that identity and choose an atlas
tile from one four-byte seed per instance. Fragment shading, texture size, mesh
buffers and instance/draw counts remain shared. Non-cargo batches explicitly
disable this selection, and target previews use the same freighter seed.
Regression coverage checks the actual cargo-01..cargo-30 IDs produce thirty
distinct stable load combinations and verifies all 24/8 box identities in the
production binary. Geometry/collision positions remain unchanged by seeding.

## Tanker operator liveries (2026-11-09)

Four fictional operators reuse the downloaded dome/barrel artwork: Solstar
Energy, Verdant Fuels, Polar Transfer and Meridian Chemical. Canvas replaces
only warm, light, low-chroma beige paint; dark stencils, gray weld details,
ochre accents and highlights retain their original color. Operator rings,
emblems and names are separate one-time painted markings. The dome ring sits
outside technical stencils; barrel registry rows are cleared using aligned
unlettered source paint and redrawn in space separate from the livery bands.

A ship's stable seed selects a coherent operator; three pods always match and
the fourth occasionally has a replacement operator. The source review uses
the same recipe and the Shuffle fleet control. Existing per-instance atlas
selection also covers tank shells and target previews. No vertices, draws,
material batches or texture dimensions were added. Tanker UV tags start at U64
and encode pod plus head/barrel identity; the vertex stage restores the correct
operator's projected dome and periodic barrel region.

Runtime packing divides the former 2048-square dome into four 1024-square
operator regions, and the former 2048x1024 barrel into four 1024x512 regions.
This trades close-up texel density for four fleet liveries while keeping the
4096x3072 atlas allocation and the downloaded image bytes unchanged. The source
art is retained at its original resolution; offline Node glTF keeps neutral
full-resolution artwork as a fallback. The prepared atlas measured 771ms once
for cargo and tanker recipes combined on this machine, excluding flight image
encoding/decoding. No steady-state frame-time claim is made.

Reviewed dome/side label clearances and the selectively recolored quarter view.
Focused tests cover operator coherence, occasional replacement selection, exact
RGB preservation of non-beige examples, export geometry and renderer submission.

The paint mask includes warm blended weld-edge pixels so beige halos do not
remain against blue/green finishes. It preserves highly saturated ochre decals
and dark/neutral printed details; regressions include a warm antialiased fringe
and unchanged stencil/ochre/highlight samples.

### Operator-specific band patterns

Solstar has no colored rings or barrel bands. Verdant has one broad head ring
and one barrel band. Polar uses paired thin head rings and three narrow barrel
bands. Meridian uses one broad ring and an asymmetric barrel arrangement: one
wide band near one end and two thin accents at the far end. Text areas stay
clear, and recipes remain coherent per ship. These are one-time Canvas markings;
no download image, geometry, texture allocation or renderer feature was added.

### Flight lettering orientation

The convoy bake uses the proper rotation `[-z, -x, y]` from authored
coordinates into flight coordinates. Preserve triangle order and UVs together:
the former `[z, -x, y]` reflection plus reversed winding mirrored printed
labels. Component and fitting centers, normals and exhaust mounts use the
same rotation. Metre scale, batch counts and geometry detail are unchanged.
