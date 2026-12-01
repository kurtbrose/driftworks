# Script loading

The development-time source of shared script lists is
`tools/script-manifest.cjs`. It contains ordered groups and named profiles.
Groups collect dependencies commonly loaded together; profiles compose those
groups and declare context-specific additions or omissions. Required load-time
boundaries are checked before a profile can be used. Unknown groups, cycles,
duplicate scripts and invalid paths fail immediately.

The manifest does not run in the browser. The site still deploys as ordinary
static files, with relative script URLs and vendored libraries. Serving a fresh
checkout requires no generation, package installation or runtime fetch of the
manifest.

## Consumers

| Profile | Consumer |
| --- | --- |
| `tactical` | Generated script tags in `rts.html` |
| `flight` | Generated tags/import map in the flight lab and Ellis benchmark |
| `flightStudy` | Ellis growth, aiming and curved-performance pages; flight dependencies without boot |
| `ellisStudy`, `ellisCapture` | Observation lab and capital benchmark with their explicit feedback/entry-point differences |
| `sharedTests` | `tests/helpers/shared-runtime.cjs`; loads the runtime and shared harness for Node groups |
| `browserTests` | Generated tags in `tests/index.html`; derives from `sharedTests` with viewer resources |
| `headless` | `tools/headless.cjs`; CPU terrain and flight without the Pixi game or Three scene controller |
| `terrain` | CPU terrain regression runtime; simulation, geology, mining geometry and asteroid terrain only |
| `scenarios` | `tests/scenarios.cjs` |
| `threeTests`, `asteroidTests` | Renderer submission, texture-prewarming and asteroid bridge test loaders |
| `studyWorker` | Generated dependency array in `experiments/flight-study-worker.js` |

Other standalone labs keep their own script lists. The effects comparison retains
inline replacement code between dependencies, so it remains page-owned. Move them to a profile
when sharing their dependencies becomes useful. The manifest does not claim to
describe every script loaded anywhere in the repository.

## Changing a dependency

1. Edit the shared group or relevant profile in `tools/script-manifest.cjs`.
   Add a required load-time boundary to `dependencies` when a script captures
   another module during initialization.
2. Run `npm run refresh:assets`. It updates the marked script blocks, the worker
   array, and asset versions. Commit the generated files with the manifest.
3. Run `npm run check:scripts` and focused checks for the affected consumers.

Do not manually edit inside `script-manifest` comment markers. Inline page setup
and the asset-version helper remain outside the generated HTML block. Module
scripts and the flight import map are explicit profile entries. Node and classic
worker loaders reject profiles containing either. The flight page uses
`import('driftworks/ohio-scenery')` when Ohio is selected. The flight import map
resolves that name to the local, versioned ES module file. The static gameplay
package includes files referenced by import maps. A manifest import key starting
with `./` names a repository-relative module URL. The generator makes the key
relative to the consuming page and versions its target URL. This lets Ohio use
a plain relative import for the shared roadside loader in browsers and Node.

`src/ship-art.js` must follow
simulation and asteroid geology and precede `src/game.js`; this is checked as a
required dependency. `src/asteroid-terrain.js` follows simulation, geology and
mining geometry. World-backed `scene3d` instances use that same terrain module.
Headless consumers use the CPU
module directly rather than loading the scene controller for terrain helpers.
`src/flight-collision.js` follows simulation units and precedes
`src/flight-combat.js`. The `flightRuntime` group then loads mission lifecycle,
opponent policy and fallback artwork before `src/flight-sim.js`, in browser,
headless and study-worker profiles. Ship catalog, hull queries, browser assets
and rendering load before the legacy `ship-packs.js` facade. Capital simulation,
visual resources and battle orchestration load before `aegis-flight.js`.
The browser controller loads `flight-studies.js` before `flight.js`.

`npm run check:scripts` checks every declared script exists, checks profile order,
and rejects stale generated blocks or extra external scripts outside those
blocks. It does not write files. `node tests/script-manifest.cjs` covers invalid
definitions, browser/Node parity, relative URLs, module attributes, worker paths,
asset-version compatibility and repeatable generation.

The study worker still fetches each local dependency once, hashes the fetched
source, and executes that same source in order. Generation changes the source
of its list, not its cache or replay policy.


The audio group loads `ohio-soundtrack.js` before the audio compatibility facade.
World-backed scenes load `station-models.js`, `tactical/picking.js` and
`tactical/input3d.js` before `scene3d.js`. The Object Viewer uses
`scene3d.createActorStudy` with its own camera and loads the shared materials and
batch placement helpers. The skybox follows Ellis optics, sky lighting and
impact cues.
`flightRuntime` includes numeric trajectory prediction, so it is available to
headless consumers before the HUD loads.

## Flight startup

The flight page starts after its classic scripts have loaded. The launch button
waits for ship textures, renderer texture preparation, and the selected sky.
Convoy missions also wait for their scenery textures through the same readiness
promise. Mission-specific imports can run before presentation mounts.

Multiplayer flight imports its entry point only for `?multiplayer=1`.
The entry point and its client and protocol imports are absent from solo
patrol requests.

Evacuation loads its scenery module through the flight import map. This keeps
the depot decoder, refueling timeline, arm geometry, and scenery texture
requests off patrol startup. The Evacuation runtime checks scenery readiness
before advancing its scripted events.

In a local Chrome comparison of Asteroid Patrol, the number of resource
requests recorded by Ready fell from 198 to 191. The Evacuation module,
its three direct imports, and the depot textures were absent from the
changed patrol trace. These counts describe one run under each revision.

A cold local Chrome run of Asteroid Patrol recorded 4.07 MB of response bodies
across the astronaut GLB, the pose script, GLTFLoader, and the two Three.js
module files. The GLB accounted for 1.94 MB. The pose script published its two
10,558-triangle poses about 222 ms after the GLB response ended. That interval
includes decoding, sampling, and browser scheduling. It does not measure a
delay to the Ready gate, and the Three.js module files can have other consumers.
