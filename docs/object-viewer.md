# Flight object viewer

For original space-mecha silhouette experiments, open
`studies/mecha-blockouts.html`. It compares three articulated code-built
blockouts among the deployed Quaternius Challenger, Spitfire and Zenith meshes and flight textures.
The formation places ships nearby at different depths; a Challenger-only option remains.
Shoulders explore rounded cowls, swept fairings and narrow plates around exposed
bearings rather than square armor boxes.
Torso studies use tapered octagonal hull sections, swept separate breast plates
and exposed waist structure; Needle keeps a narrow dark mechanical core.
Height, head/torso cockpit, a fixed-size seated pilot envelope, floating pose and upper-body yaw
are adjustable. These are proposed proportions under inspection lighting,
not flight handling, cockpit-fit certification or runtime asset acceptance.
The pilot envelope is a cutaway overlay; detailed interiors are not modeled.
Default scaling matches each mecha's neutral height to the nose-up Challenger's
actual mesh length, with a torso cockpit. Single-design views place the
ships at the same depth; use Front for a perspective-neutral scale comparison.
The default ship context stands the unchanged Challenger mesh nose-up beside
the mecha, at the same depth with its lowest point aligned to deck height.
The group and horizontal single-ship contexts remain available.
The optional volume mode matches estimated solid mesh volume to the mean
of the three Quaternius fighters. It sums enclosed component volumes (including
overlaps), excludes canopy/pilot overlays, and does not count empty silhouette
space. Manual height remains available; this is an art comparison, not mass data.

The blockout page also loads the local CC0 Quaternius astronaut animation source.
`studies/mecha-motion.js` retargets upper/lower arm and leg bone directions onto
the rigid pivots, preserving mecha segment lengths and suppressing root travel.
The source rig's sanitized names are mapped explicitly; this is a limited limb
retargeter, not a general humanoid import system. Select gun idle, shooting, hit,
interact, wave or diagnostic walk; pause and half speed help inspection.
Two-bone arm IK overrides borrowed arm motion when enabled. Gun yaw/elevation
drive a primary grip and support grip; elbow poles select the outward bend and
unreachable targets clamp to arm reach. The readout reports residual grip error.
There is no armor collision avoidance, detailed wrist rig or gameplay targeting
integration. Disable IK to inspect the borrowed arm clips themselves.
Independent ankle pivots now follow the source foot orientation. Review walk
selects half-speed walk, disables arm IK and opens a side view. Root height
keeps the lowest foot at the deck, but there is no planted-foot stride solver;
sliding, human gait exaggeration and armor intersection remain review issues.
Pilot mecha starts an isolated chest-view arcade probe: pointer-locked mouse
aim, WASD movement, Q/E vertical movement, 10 m/s combined movement cap and
immediate stop on release. Torso heading follows the view while gun IK handles
off-axis aim. Escape restores inspection. Movement is bounded to the study bay;
it has no craft collisions, firing, damage or production flight-session wiring.
Focused integration check: `node tests/mecha-motion-browser.cjs` with the static
server running and Playwright available through `DRIFTWORKS_BROWSER_MODULES`.

The default setting is an experimental capital-ship hangar (not the production
Aegis bay geometry), reusing the Aegis deck texture. Six 1.8 m Quaternius suited
crew provide a human scale reference. The source idle pose is skinned once into
static geometry and repeated with instancing, preserving the original material
and texture. Hangar and crew toggle together; Crew scale view frames the central
mecha and nearby crew. Orbit remains available inside the bay.
A frozen headless Chrome comparison at 1210 x 1050, DPR 1, 15 warm-up renders
and 40 samples per ABBA block measured 58/98 draws and 6,168/69,840 triangles
without/with hangar and crew. Median CPU submission was 0.3/0.4 ms; p95
0.4/0.5 ms. Cadence stayed about 13.3 ms. These are study-only measurements,
not foreground-browser GPU timings or production combat acceptance. Captures
and raw measurements are under ignored `output/mecha-motion/`.

Open `experiments/object-viewer.html` from **Object viewer** in the homepage quick
launch. This is the only general ship/object viewer exposed in Experiments.
Earlier import and capital kit tools are archived as `studies/legacy-*.html`; old viewer
bookmarks redirect here and retain compatible selections and camera links.

Choose fighters/bombers, the production Aegis capital hull, the three production
freighters, the commuter and double-decker passenger liners, or an Ellis wormhole.
Choose the surrounding sky independently. Liners retain their authored metre
scale, glazing opacity and emissive material groups through the same batched
flight exports used by the evacuation mission. These are exterior models;
passenger accommodation is suggested rather than a complete interior.
Freighters have a cargo/operator seed and Shuffle button; changing the seed
preserves the camera. The wormhole is a 600 m throat at the scene origin, with
independent local/destination skies and a side selector. It uses the shared
Ellis background optics, not a sphere with a special mouth texture.

Drag to orbit, wheel to zoom, right-drag to pan, and double-click a visible
surface to focus. Fit object restores framing. Camera presets and the optional
turntable work across families. Inspection fill is the default; Sky lighting
uses the engine's existing environment-lighting support. Copy view link saves
the selected object, skies, cargo seed, lighting, effects and camera.

`studies/object-viewer.js` uses `scene3d.createActorStudy` to submit production
ship batches and effects from an explicit camera pose. It uses the same ship
materials as flight and needs no tactical world, input controller, or game boot.
The Aegis view supplies an intact, idle pose to the production visual rig.
Freighter inspection and flight share the baked mesh decoder. The inspector
prepares the atlas once and passes the selected seed to the existing cargo
shader. `flightSkybox` renders complete baked environments and applies Ellis
optics to the selected throat. The `objectViewer` script manifest lists only
the renderer, asset and environment dependencies, and the page controller.

The capital selection represents the current runtime Aegis hull. Earlier
cruiser/carrier kit configurations remain authoring studies, not additional
runtime ships. This viewer does not add a mission or change flight behavior.
Wormhole inspection covers orbit, rim and near-throat views from either side;
it does not establish acceptance for gameplay crossings or foreground lensing.

Focused browser regression: serve the repository, then run
`node tests/object-viewer-browser.cjs`. Use the in-app browser for visual review;
automated checks run headlessly by default. Supply Playwright through the
existing `DRIFTWORKS_BROWSER_MODULES` development-only setting if it is outside
the repository. `--measure` records matched asset-on/off CPU submission and
browser cadence in the actual viewer. Captures and measurements go under
`output/object-viewer/`; GPU execution is not measured.
