# Rotating habitat playground

Open `experiments/hab-drum.html`. This standalone FPS level prototype uses the
existing habitat's 72 × 34 m envelope and local Quaternius astronaut asset; it
does not yet connect to a flight-session boarding transition. The interior
pressure deck has radius 16 m and length 62 m. It does not replace the exterior
production habitat mesh.

`src/hab-physics.js` owns inertial SI positions and velocities. The rotating wall
transfers tangential speed through bounded contact acceleration. The curved deck
removes outward normal velocity at impact; axial end walls bounce with low
restitution. Jump applies a 4 m/s inward impulse. Airborne bodies have no forces
or steering; apparent centrifugal and Coriolis effects emerge in the rotating
view. Physics runs at 240 Hz with capped frame catch-up. Spin edits change wall
velocity, never rebase airborne crew velocity.

WASD walks, Shift runs, Space jumps, mouse looks, E calls nearby crew, R resets.
Escape releases the mouse and pauses. Camera up points toward the axis even
airborne: a comfort convention rather than suit attitude physics. Eight crew
patrol axially and contact the deck, buildings and end walls. They face their
actual velocity relative to the drum, retaining their last heading at rest.
No crew-to-crew collision, full capsule collision, air drag, handheld weapons
or combat encounter yet.
Suit radio uses the flight Mumble synthesis/transmission worker with subtitles
and no portrait display. Suits retain the supplied helmet artwork.

Run `node tests/hab-physics.cjs` for rotating contact, inertial flight, recontact,
zero rotation, end-wall impacts, roof landing/jumping, swept building-side
collision and rotating-roof support regressions.

## Windows and jump course

Both end caps are lightly tinted windows with rotating structural mullions.
The shared `flightSkybox` renderer draws the complete baked `style-7` environment
behind an alpha Three.js foreground canvas. It uses the same 75-degree field of
view and camera basis, with a fixed 90-degree sky yaw to put the galaxy through
the forward window. There are no independent stars or feature overlays and no
wormhole in this level. Existing flight/XR sky sampling is unchanged.

Eight tangent boxes in `habPhysics.structures` supply both rendering dimensions
and collision. Roofs range from 1.1 to 4 m above their tangent deck plane.
Collision sweeps the feet between previous/current rotating box frames, expanded
by a 0.3 m horizontal body radius and 1.8 m height. Contact removes velocity into
the moving surface relative to its local wall velocity. Roof contacts support
walking and jumping, using the body's current radius for the spin velocity.
This remains an approximate character body, not a general rigid-body engine.

Browser review: both windows, building course, a landing on the rotating 4 m
roof, and all eight crew headings were checked. Captures live under
`output/hab-drum/`. The shared sky reports one background draw; no sky artwork
was rebaked. This review does not establish wormhole or XR acceptance.
