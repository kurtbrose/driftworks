# Annulus city architecture prototype

Open `experiments/hab-city.html` from Movement & scale on the experiments index.
This is a separate, walkable 3D architecture prototype. The original small
`hab-drum.html` remains the inertial-jump playground. Neither is integrated with
fighter boarding or the flight mission state.

The optional `?civilians` mode replaces local court, tram and lift residents with
24 generated, rigged MPFB people with 12 outfit templates. Its link is available in the paused city UI.
It preserves social plans and movement, using a provisional procedural walk.
See `assets/characters/mpfb-city/README.md` for generation, export, visual review
and the fixed-camera performance check. Each person uses an 18-bone rig, one
atlas material and approximately 3,400–5,800 triangles. Resident IDs retain the
same model when visibility and draw order change. The source models remain
available through the offline generation pipeline for appearance comparisons.

## Dimensions and layout

The inhabited cylinder has a 250 m outer radius, 200 m inner radius and 500 m
axial length. Ten curved decks are spaced 5 m apart, at radii 250 through 205 m.
The outer radius receives 1 g at 1.89 rpm; the ground court at radius 230 m
receives 0.92 g. These dimensions intentionally distinguish 500 m diameter from
500 m circumference. Areas on different decks have different circumferences.

Deck G is the fifth deck from the outside. B1–B4 lie farther outward and
galleries +1–+5 farther inward. A 220 m-long court has openings in the upper
decks, with galleries and rails around its sides. Repeated apartment envelopes,
shop fronts, planters, benches, radial ties and frozen 1.8 m Quaternius suits
provide metre-scale context. Apartments are exterior envelopes, not furnished
or operable interiors. The 0.24 m tie diameters and connection collars are visual
placeholders, not a structural calculation or validated pressure-vessel design.

## Movement and continuous routes

Click Walk inside. WASD moves, mouse looks, Shift runs, Space jumps, and Escape
pauses and releases the mouse. E interacts with the west lift near axial −150 m
on the central promenade, or the local tram near axial −40 m and angle −0.075.
The tram carries the player 200 m along the local route and disembarks beside
its guideway. E in the hub opens its dock and spine-shuttle routes. Choose a habitat, ride the
shuttle to its dock, press E again and choose Enter to take its rotation transfer
and radial lift to the ground court. The same route works in reverse.

The west lift is about 45 m behind the initial camera direction. Large gold
ROTO-ELEVATOR signs, a gold floor line and west-pointing arrows mark a route
around the central structural tie. The HUD shows distance and the E interaction.
The west lift connects all ten decks. Selecting Zero-g hub / rotary transfer instead
rides continuously inward, follows the axial access route, closes the transfer
doors, changes cabin rotation, verifies alignment, and arrives at the stationary
hub. The outbound tour takes 62 simulated seconds: 16 lift, 11 axial access,
5 closure/checks, 20 rotation change, 5 docking checks and 5 dock access. The
return takes 67 seconds, including cabin entry, spin-up, access, radial descent
and walking out onto the court. The selectable 4×
tour clock accelerates rides only. This is an architectural demonstration, not
the previously discussed 140-second passenger boarding/return cycle or a
validated motion/pressure-control design. A Hermite attitude curve matches
initial spin and stationary final docking; it is not acceleration-limited.

Hub movement is free three-dimensional zero-g suit-assist translation: WASD
follows the camera forward/right axes, holding Space or R thrusts screen-up,
F thrusts screen-down, and X brakes. Space remains a jump on inhabited decks;
in zero-g it provides continuous suit thrust without a jump arc.
Input accelerates toward the requested velocity; releasing it coasts inertially.
There is no automatic upright correction in the hub. Hull contacts stop motion
into the boundary rather than modeling a full suit capsule. Three detailed
habitats connect through a 1.35 km non-rotating concourse; all three are
traversable. This remains a bounded architectural prototype, not a simulated
million-resident settlement.

Paused location buttons are inspection bookmarks. F enters collision-free
inspection flight; WASD, R/F vertical and Shift move around the geometry. Court
restores walking. Inspection flight is not a simulated personal propulsion suit.

## Ownership and physics

`src/hab-city-sim.js` owns dimensions, obstacle boxes, the rotating-frame player,
deck collision, tram/lift rides, spine shuttles and two-way transfer progression. The SI equations
include centrifugal and Coriolis acceleration; grounded control remains a simple
bounded walking motor. Walking has no traction/normal-force limit, and impacts
remove normal velocity rather than simulating human injury, bounce or tumbling.
Floors and ceilings collide as concentric surfaces with authored atrium/lift
openings; local obstacles use swept expanded boxes. This is an approximate
character controller, not capsule contact or a pressure/structural simulation.
Idle lift openings have solid landing hatches on every deck. During prescribed
lift travel only the nearby hatches open visually; the rider stays attached to
the car. An independent outer pressure-hull boundary contains outward motion
even if a deck contact is missed. Regression coverage includes walking across,
standing inside and jumping on the shaft landing, plus post-ride support.

`experiments/hab-city.js` renders the same authored dimensions through local
vendored Three.js. It reuses `hab-camera.js` for quaternion-local mouse look and movement,
unrestricted pitch and stable airborne attitude. Grounded movement projects
camera forward/right onto the deck; a slow roll-only correction encourages
local up without remapping the controls. Airborne and zero-g views do not level. Transit carries the camera with its prescribed frame.
`src/hab-city-types.d.ts` declares the simulation and bounded renderer interfaces.
The `habCity` script profile owns page dependency order.

The existing shared `flightSkybox` draws one complete baked style-7 sky behind
the foreground canvas, using the same 72-degree projection and a fixed sky yaw.
No sky artwork, star overlay, wormhole sampler or production flight sky is changed.
End glazing and hub windows reveal that background. This prototype is desktop
only and establishes no wormhole/XR acceptance.

## Verification and performance

`node tests/hab-city.cjs` covers grounded movement, jumping/recontact, lift range,
deck rides, transfer phases/hub arrival, tram arrival and solid radial ties.
It is registered in the flight group. The shared camera regression remains
`node tests/hab-camera.cjs`. Actual browser input checks exercised walk, jump,
E interactions, deck selection, both rides and closed transfer doors. Labeled
court, gallery, basement, lift, transfer, tram-arrival and hub captures are in
`output/hab-city/` (ignored).

Repeated architecture uses shared immutable geometry/material batches and GPU
instances. A retained unbatched switch reproduces the active habitat’s authored geometry
for A/B diagnosis; inactive habitats keep their static batches. It is under paused controls; F3 shows submitted draw/triangle and
CPU-submission diagnostics. The per-material instances submit more offscreen
triangles than separately culled meshes, trading that cost for fewer draws.

A fixed-pose desktop Chrome headless A/B/B/A pass used a 1440 × 1000 CSS viewport,
DPR 1, full resolution, the default court pose and complete style-7 sky. Each
pass warmed for 0.4 s and sampled 120 frames after initial load/warmup. No other
render probes ran concurrently. The instanced scene submitted 142 draws and
440,416 triangles versus 4,019 draws and 284,008 triangles unbatched. Median
combined frame submission was 1.0–3.7 ms instanced versus 12.5–12.8 ms unbatched;
p95 was 1.2–4.1 versus 14.3–15.1 ms. Median frame cadence stayed about 14.6–14.7 ms
in both cases. These measure CPU submission/cadence, not GPU execution or a
general frame-rate improvement. Raw measurements and fixed camera poses are in
`output/hab-city/performance-final.json` (including source hashes) and
`browser.json`. This does not measure a
populated city, full fleet, mobile device or headset budget.

The added city scripts pass the project's strict TypeScript settings and an
unchecked-any audit when scoped to those files. Repository-wide type checking
still reports older hab/character/vendor errors. Global asset refresh reports an
existing helper-binding issue in `src/audio.js`; generated city URLs were
refreshed. The script-list check passes. The standalone script-manifest regression
has an existing flight module-count mismatch, and the grouped runner inventory
reports an unrelated ungrouped `capital-torpedoes.cjs`. No full-suite or CI pass
is claimed.

Quaternion-control browser regression: an inverted hub view retained its attitude
at idle, mouse-right turned toward screen-right, D translated screen-right and R
translated screen-up without resetting the location. Captures and numeric results
are retained in `output/hab-city/quaternion-zero-g.png` and
`quaternion-input.json`. Unit coverage additionally checks grounded screen-relative
strafe during slow roll alignment, unrestricted poles and airborne axis crossing.

## Visual finish pass

The court uses pale stone paving with fine joints, blue gallery fascias and cool
soffit strips, warmer shop panels, facade mullions and layered planter foliage.
These decorative parts share the existing static instance batches and do not
change collision geometry. The elevator approach sign is raised and smaller to
keep the long court visible. Hub docking ribs, luminous strips and paired gold
handrails provide orientation cues without imposing a zero-g up direction.

A matched Chrome headless before/after/after/before pass at the default paused
court, 1440 × 1000 and DPR 1, warmed each page for 0.9 s and sampled about 154
frames over 2.3 s. Draws increased from 143 to 147; submitted triangles increased
from 440,490 to 1,015,178 (whole-material batches include offscreen detail).
Median CPU submission changed from 0.8–0.9 ms to 1.0 ms, p95 from 1.0 to 1.1 ms.
Frame median/p95 remained 15.0/15.1 ms. GPU execution was not measured. Browser
captures cover the court, gallery and hub; no page errors occurred. Raw results
are in `output/hab-city/visual-polish-performance.json`. Focused city/camera
regressions and the scoped strict type/unchecked-any check passed.


The garden court now has sixteen small ornamental trees in terracotta pots and
two 12 × 5 m shallow reflecting ponds beside the promenade. Pond rims share
simulation obstacle data and block walking into the water; these are solid
landscape basins rather than a swimming/fluid simulation. Tree crowns remain
above their existing planter footprints. A focused regression checks pond
approach collisions. Browser inspection covered the court and pond at walking
height. The added garden detail uses six additional draws (153 total at the
court), about 11,000 additional submitted triangles; the matched renderer-only
comparison retained 0.9–1.0 ms median CPU submission and 15 ms frame cadence.
This comparison used the new simulation layout in both variants. GPU execution
was not measured. Captures and measurements remain under `output/hab-city/`.


## Residents and local traffic

The court has a cast of 32 plan-driven suited residents on obstacle-clear routes, four
lift riders, four waiting residents and eight passengers in each of two trams.
The additional Garden Line tram loops between west/east platforms on a 64-second
schedule, dwelling eight seconds at each end. The original E-operated tram keeps
its existing ride route. Idle passengers choreograph boarding/disembarking at
open tram sides and the lift landing; moving passengers follow their vehicle.
Tram/lift crowds remain decorative and non-colliding, with no boarding/capacity
simulation. Plaza residents now follow social plans as described below. All
residents pause with the scene. The lift still runs on
player request; only the Garden Line operates autonomously.

`habCitySim.traffic(time)` exposes the deterministic visual tram schedule in
district coordinates. The original decorative `pedestrian(time,index)` schedule
has been replaced by the social adapter described below. Regressions cover
station dwells, periodicity, route clearance and facing direction. The shared astronaut pose
loader exposes an optional `bakeWalking()` four-frame sampler; the city calls it
once, shares immutable geometry/materials and updates instance matrices only.
Other consumers retain the original idle/interact poses without walking bakes.

Actual browser input checks confirmed animated time progression, moving Garden
Line, fellow passengers during an E-operated tram ride and a radial lift ride.
Captures are `crowd-walking.png`, `crowd-tram.png` and `crowd-lift.png` under
`output/hab-city/`; no page errors occurred. A 1440 × 1000 DPR-1 Chrome headless
ride sample submitted approximately 1.49 million triangles, with 1.0 ms median
CPU submission, 1.2 ms p95 and 15 ms median frame cadence. This is a readiness
sample across the live ride, not a fixed-pose speedup comparison; GPU execution
was not measured. Raw values are in `crowd-browser.json`. Focused simulation and
camera checks and the scoped strict type/unchecked-any audit pass.


## Social-driven local movement

The plaza cast now uses `HabitatNation.createNation({mode: 'network'})` through
`src/hab-city-social.js`, replacing the decorative back-and-forth pedestrian
schedule. Each habitat adapter selects 32 real resident IDs from a bounded deterministic
sample of that home habitat’s residents walking locally at 08:00. Those identities persist
as their actual national daily plans advance. Only this small cast is embodied;
the scene does not attempt to draw the national population or exact local counts.

The national resident lookup supplies activity, address, destination, progress
and timing. The adapter maps intent to local home/work/shop entrances, garden
social spaces or the Garden Line west access. A four-neighbor navigation grid
inflates the actual court obstacle footprints; cached destination flow fields
route around ponds, planters, benches, ties and platforms. Instance heading and
walking pose follow distance actually traveled. Arriving home/at work or taking
remote transit hides a resident only after reaching the relevant entrance/access.
Returning plans emerge from that same point and walk onwards. Bodies never snap
to a changed plan or a new daily phase. Crowds do not yet avoid one another or
collide with the player.

This is an explicit local venue adaptation: the national graph describes 5 km
habitats, ten decks and many sectors, while this playable scene is 500 m long.
The graph's stop/deck/sector coordinates are not metrically reconstructed here;
its many addresses share a small set of entrances on the court. Remote trips
leave through one access portal. National schedule changes may outpace a person
walking locally; their body keeps moving continuously toward the latest intent.
The nearby-resident HUD labels the national **plan**, which can therefore differ
from their current local action. Offscreen interiors and remote transport are
not simulated in 3D. The tram/lift passenger choreography and vehicle timetables
remain independent of the social model in this first integration; actual
schedule-driven vehicle boarding is future work.

Daily plans can run at 1×, 10× (default) or 60×. Physical walking stays at 1.3 m/s;
pausing freezes both clocks. This control is independent of the existing ride
preview clock. The readout shows the plan clock and plan-driven outdoor count;
within seven metres, it shows the resident ID, planned activity and destination.
`window.habCity.social` exposes the bounded adapter and `nation` the real planner
for inspection. `create(nation, boxes, options)` accepts a compatible resident
lookup, allowing subsequent reaction/override layers to supply changed plans.
The adapter owns local positions/routes only; national state stays in its model.

`node tests/hab-city-social.cjs` exercises actual network plans and IDs, 20 minutes
of accelerated intent, speed/continuity, route clearance, facing, entrance-only
visibility and a real social override changing the physical goal. The check is
registered in the flight group. Existing city transit checks remain separate.


Browser acceptance exercised 60× daily-plan advancement, stable IDs, continuous
movement after a real planner override, the nearby-resident HUD and pause.
`output/hab-city/social-browser.json` records a 1.16 s page-ready time, 1.1 ms
median / 1.3 ms p95 CPU frame submission and 15 ms median cadence at 1440 × 1000
DPR 1. The live sample includes a moved camera and changing visible population;
it is a readiness observation, not a before/after speedup or GPU measurement.
The isolated suit facing check verifies a positive instance-basis determinant
and local −Y facing along the travel direction, with an actual rendered rear view.
Social, city and existing national network regressions pass; the added files pass
scoped strict type and unchecked-any checks. No full-suite or CI result is implied.


## Connected zero-g interchange

Three parallel 500 m diameter/500 m long cylinders share an X-axis direction,
with centre offsets Y = 0, 650 and 1300 m (150 m clear between outer hulls).
Garden Court retains the landscaped plaza; Market Exchange adds canopied stalls
and a warm palette; Research Commons adds workbenches and a cooler palette.
All three reuse ten detailed decks, gardens, apartments, shop fronts, landing
hatches, trams and radial access. They are variants of the same architectural
kit, not three independently authored cities or furnished apartment interiors.
Each has a distinct 32-person social cast. All three plan clocks advance; live
crowd/vehicle meshes are used in the active habitat. Other habitats retain their
static detailed architecture in world space. Moving between habitats does not
replace the cast identities or restart the social clock.

The non-rotating concourse occupies X = −350…−285 m, Y = −25…1325 m and feet
Z = −8…9 m. Illuminated ribs, handholds, window openings, floating commuters,
numbered docks and a six-passenger shuttle make the connecting space readable.
E opens a central route panel. Shuttle journeys use a smooth path with duration
max(4 s, distance / 25 m/s), up to 52 seconds end-to-end, with a peak speed higher
than the average. The 4× ride preview also accelerates these journeys. This is a
prescribed architecture ride, not a vehicle dynamics or capacity model.
Enter is enabled within 9 m of a dock. A stationary cabin then closes, spins up
with an attitude curve matching zero initial and habitat final angular velocity,
checks alignment, crosses axial access and descends to the court. The outbound
sequence reverses that physical route and ends on the same stationary dock.

`state.hab` selects the local rotating habitat. `state.p` is habitat-local during
interior/rotation-transfer travel and world-space in hub/shuttle modes.
`framePhase(state)` and `worldPoint(state, p)` own this transform, keeping both
position and attitude continuous at transfers. District centres remain stationary;
all three cylinders currently share the same spin rate and phase. `dock(hab)`,
`startShuttle(state, hab)` and `enterDistrict(state, hab)` validate transitions;
`boxesFor(hab)` supplies the shared and district-specific collisions. Transit
state remains JSON-safe. Bookmark buttons inspect the currently selected habitat;
Hub preview starts at its dock, facing along the concourse. Returning through a
real transfer preserves the player's camera attitude rather than forcing that
preview orientation. Free-flight Space/R/F and X braking retain camera-relative
zero-g controls throughout the interchange.

The renderer shares immutable geometry/textures for the district copies and
retains the established instanced architecture. Material variants and sparse
market/research fittings distinguish the interiors. No sky renderer or sky asset
changes are involved. This is still an illustrative pressure/structure layout;
rotary seals, pressure management, traffic conflicts and NPC vehicle boarding are
not engineered or simulated. Local social intentions remain mapped to entrances
as described above; cross-hab NPC trips are not physically embodied on shuttles.

`node tests/hab-city-hub.cjs` covers all three destinations, return/outbound trips,
world-position and angular-frame continuity, walking/jumping after arrival,
district fixture collisions, invalid/distant boarding and zero-g translation.
Social regressions also check distinct resident IDs and routes around the market
and lab furnishings. Both checks are registered in the flight group. Actual
browser controls completed Garden dock → Market court → hub → Research court,
including both spin transfers, shuttle menus and correct population selection.
Space thrust in the enlarged hub and nearby market/lab detail were inspected.
Captures and the route result are `output/hab-city/interchange-*` (ignored).

A matched before/after/after/before Chrome headless pass at the default Garden
Court pose, 1440 × 1000 DPR 1, warmed each page for 0.9 s and sampled about 154
frames over 2.3 s. Draws changed from 159 to 182, submitted triangles from
1,491,292 to 2,392,468. Median CPU submission changed from 1.0–1.1 ms to
1.5–1.6 ms; p95 from 1.3–1.4 to 1.9–2.0 ms. Median/p95 cadence remained
15.0/15.1 ms. A live Research arrival observed 1.6 ms median / 1.8 ms p95
submission. These are CPU/cadence readiness observations, not GPU timings or a
performance guarantee for populated whole cities. Raw values are in
`interchange-performance.json` and `interchange-browser.json`. Focused city,
social, hub and camera checks and the scoped strict type/unchecked-any audit
passed. The known global audio-helper refresh issue remains unrelated.


## Enclosed passenger cabins

The two trams, radial lift and zero-g shuttle now use an enclosed cabin kit:
solid floors/roofs, opaque sill/header panels, clear framed side/end glazing,
interior light strips, benches and handholds. Door leaves slide into their side
pockets; tram boarding choreography uses the central openings. Lift walkers use
the front entry. `doorsOpen(state, vehicle)` derives presentation from the ride
state, with a short initial lift boarding interval. The existing scripted rides,
character collision and transport capacities are unchanged: these visual shells
do not add dynamic cabin-wall collision or an interlocked elevator safety model.
The shuttle stays parked at the selected dock while idle and visible during
entry/access rather than disappearing immediately. Its doors close during travel.
The rotary transfer has structural hoops and opaque pressure-door rings around
large central windows. The lift shaft is widened around its cabin to avoid
coincident glass surfaces.

Actual browser input checked closed doors while riding the lift and hub shuttle;
walking-height interior/exterior captures also cover the tram and lift. Captures
are `output/hab-city/cabins-*`. The hub regression checks door-state decisions.
A fixed default-court before/after/after/before comparison at 1440 × 1000 DPR 1,
0.9 s warmup and approximately 154 samples over 2.3 s, changed draws from 182 to
262 and triangles from 2,392,468 to 2,393,468. Median CPU submission changed from
1.4 to 2.0 ms, p95 from 1.6–1.7 to 2.2–2.3 ms; frame median/p95 remained
15.0/15.1 ms. GPU execution and transparent fill cost were not measured. Raw
results are `cabins-performance.json`; this is a desktop prototype readiness
observation, not a whole-city performance claim.
