'use strict';

// Development-time source of script order. Browsers load checked-in script tags,
// and workers retain a generated local list; neither loads this CommonJS module.
const groups = {
  simulation: [
    'src/propulsion.js', 'src/combat.js', 'src/mining-lights.js',
    'src/mining-terrain.js', 'src/mining-landing.js', 'src/logistics.js',
    'src/formations.js', 'src/sim.js'
  ],
  session: ['src/population.js', 'src/session.js', 'src/tactical/camera.js', 'src/wormholes.js'],
  audio: ['src/engine-audio.js', 'src/audio-mixer.js', 'src/ohio-soundtrack.js', 'src/audio.js', 'src/hud.js'],
  meshes: ['src/mesh-builder.js', 'src/mining-rig.js'],
  missions: ['src/missions/flight-missions.js', 'src/missions/mission-ohio.js'],
  fleet: [
    'assets/ships/quaternius-ultimate-spaceships/meshes.js',
    'assets/ships/concept-trio/meshes.js', 'assets/ships/ohio-vehicles/meshes.js',
    'src/ship-catalog.js', 'src/ship-hulls.js', 'src/ship-assets.js', 'src/ship-render.js', 'experiments/ship-packs.js'
  ],
  dialogue: ['experiments/mumble.js', 'experiments/flight-dialogue.js'],
  flightRuntime: [
    'src/fleet-guidance.js', 'src/freighter-physics.js', 'src/freighter-geometry.js', 'src/freighter-sim.js', 'src/convoy-battle.js', 'src/convoy-ambush.js', 'src/convoy-mission.js', 'src/roadside-layout.js', 'src/flight-collision.js', 'src/flight-combat.js', 'src/flight-mission-runtime.js',
    'src/flight-opponent.js', 'src/flight-blockout.js', 'experiments/retail-missiles.js', 'src/flight-missiles.js', 'src/flight-mecha-hull.js', 'src/missions/scramble-encounter.js', 'src/flight-sim.js', 'src/flight-prediction.js'
  ],
  flightAi: ['experiments/flight-ai.js', 'experiments/flight-duel.js'],
  flightView: [
    'experiments/flight-vr.js',
    'experiments/convoy-scenery.js', 'experiments/freighter-flight.js', 'experiments/combat-shields.js', 'experiments/flight-shields.js', 'experiments/shield-pixel-diff.js', 'experiments/flight-presentation.js', 'experiments/flight-diagnostics.js',
    'src/flight/flight-controls.js', 'src/flight/flight-session.js'
  ]
};

const profiles = {
  habCity: {entries: ['src/asset-versions.js', {imports:{three:'vendor/three/build/three.module.js'}}, 'src/missions/flight-missions.js', 'experiments/ellis-optics.js', 'src/sky-system.js', 'src/impact-cues.js', 'src/sky-lighting.js', 'experiments/skybox.js', 'src/hab-camera.js', 'src/hab-city-sim.js', 'experiments/habitat-nation.js', 'src/hab-city-social.js', {src:'experiments/hab-city.js',type:'module'}]},
  hullImpact: {entries: [
    'src/asset-versions.js', '@simulation', 'vendor/three/build/three.global.js',
    'src/asteroid-art.js', 'src/wormholes.js', 'src/scene3d.js',
    'assets/ships/quaternius-ultimate-spaceships/meshes.js',
    'src/ship-catalog.js', 'src/ship-assets.js', 'src/ship-render.js',
    'experiments/guns.js', 'experiments/effects-orbit.js', 'experiments/hull-impact.js'
  ]},
  objectViewer: {entries: [
    'src/asset-versions.js', 'vendor/three/build/three.global.js', 'src/asteroid-art.js', 'src/wormholes.js', 'src/scene3d.js',
    'assets/ships/quaternius-ultimate-spaceships/meshes.js', 'assets/ships/concept-trio/meshes.js',
    'src/ship-catalog.js', 'src/ship-assets.js', 'src/ship-render.js', 'src/aegis-visual.js',
    'src/missions/flight-missions.js', 'experiments/ellis-optics.js', 'src/sky-effects.js',
    'src/sky-lighting.js', 'src/impact-cues.js', 'experiments/skybox.js',
    {src:'studies/object-viewer.js',type:'module'}
  ]},
  convoyGuidanceReview: {entries: ['@headless', 'vendor/three/build/three.global.js', 'src/station-models.js', 'src/tactical/picking.js', 'src/tactical/input3d.js', 'src/scene3d.js', 'src/sky-lighting.js', 'src/sky-system.js', 'src/impact-cues.js', 'experiments/skybox.js', 'experiments/convoy-scenery.js', 'studies/convoy-guidance-model.js', 'studies/convoy-guidance-review.js']},
  hyperbolicFlight: {entries: ['@flight']},
  terrain: {entries: ['@simulation', 'src/asteroid-art.js', '@meshes', 'src/asteroid-terrain.js']},
  ellisBenchmark: {entries: ['@flight'], before: [{src: 'experiments/flight.js', entries: ['tests/fixtures/ellis-benchmark-probe.js']}]},
  // Studies share the production flight dependencies while retaining page-owned setup.
  capitalShields: {entries: ['@flightStudy', 'assets/ships/aegis-kit/shield-envelope.js', 'experiments/capital-shield-pass.js', 'experiments/capital-shields.js']},
  flightStudy: {entries: ['@flight'], omit: ['experiments/flight.js']},
  ellisStudy: {entries: ['@flightStudy', 'experiments/ellis-study.js'], omit: ['experiments/ellis-feedback.js']},
  ellisCapture: {entries: ['@flightStudy'], omit: ['experiments/ellis-feedback.js']},
  tactical: {entries: [
    'src/asset-versions.js', 'vendor/pixi/pixi.min.js', '@simulation', '@session', '@audio',
    '@meshes', 'vendor/three/build/three.global.js', 'src/explosions.js',
    'src/asteroid-art.js', 'src/asteroid-terrain.js', 'src/station-models.js', 'src/tactical/picking.js', 'src/tactical/input3d.js', 'src/scene3d.js', 'src/ship-art.js', 'src/game.js'
  ]},
  headless: {entries: [
    'src/asset-versions.js', '@simulation', 'src/asteroid-art.js', '@session', '@meshes',
    'src/explosions.js', 'src/asteroid-terrain.js', 'src/ship-models.js',
    'experiments/retail-profiles.js', '@missions', 'experiments/retail-weapons.js',
    'experiments/ellis-optics.js', 'experiments/thin-shell-optics.js', 'experiments/flight-hyperbolic.js', 'experiments/guns.js', '@flightRuntime',
    'experiments/flight-model.js', '@fleet', '@dialogue', 'experiments/evacuation-mission.js',
    'src/flight/flight-comms.js', 'src/flight/flight-session.js', '@flightAi', 'experiments/flight-study.js'
  ]},
  sharedTests: {entries: [
    'src/asset-versions.js', '@simulation', 'src/asteroid-art.js', '@session', '@audio',
    '@meshes', 'src/explosions.js', 'src/asteroid-terrain.js', 'src/station-models.js', 'src/tactical/picking.js', 'src/tactical/input3d.js', 'src/scene3d.js', 'src/ship-models.js', 'src/ship-art.js', 'src/game.js',
    'tests/scenario.js', 'tests/population-tests.js', 'experiments/dom.js',
    'experiments/retail-profiles.js', '@missions', 'experiments/ellis-optics.js', 'src/sky-lighting.js', 'src/sky-system.js', 'src/impact-cues.js', 'experiments/skybox.js',
    'experiments/retail-weapons.js', 'experiments/flight-hyperbolic.js', 'experiments/guns.js', '@flightRuntime',
    'experiments/performance.js', 'experiments/input.js', 'experiments/flight-model.js',
    'experiments/radar.js', '@fleet', 'experiments/target-camera.js', '@dialogue',
    'experiments/evacuation-mission.js', 'src/flight/flight-comms.js', 'experiments/flight-radio.js',
    '@flightView', 'experiments/flight-hud.js', '@flightAi', 'experiments/flight-watch.js',
    'experiments/flight-study.js', 'tests/shared-harness.js', 'tests/shared/fixtures.js',
    'tests/shared/simulation.js', 'tests/shared/flight.js', 'tests/shared/rendering.js', 'tests/shared/assets.js', 'tests/shared/artwork.js', 'tests/shared/audio.js', 'tests/shared/tooling.js',
    'tests/tests.js'
  ]},
  browserTests: {entries: ['@sharedTests'], before: [
    {src: 'src/explosions.js', entries: ['src/model-viewer.js', 'vendor/three/build/three.global.js']}
  ]},
  threeTests: {entries: [
    'vendor/three/build/three.global.js', '@simulation', 'src/asteroid-art.js',
    '@session', '@audio', '@meshes', 'src/explosions.js', 'src/asteroid-terrain.js', 'src/station-models.js', 'src/tactical/picking.js', 'src/tactical/input3d.js', 'src/scene3d.js', 'src/ship-art.js', 'src/game.js'
  ], omit: ['src/mining-landing.js']},
  asteroidTests: {entries: ['@threeTests'], omit: ['vendor/three/build/three.global.js', 'src/explosions.js']},
  scenarios: {entries: ['@simulation', 'src/population.js', 'src/session.js', 'tests/scenario.js']},
  studyWorker: {entries: [
    '@simulation', 'experiments/retail-profiles.js', 'experiments/retail-weapons.js',
    'experiments/flight-hyperbolic.js', 'experiments/guns.js', '@missions', '@flightRuntime', 'experiments/flight-model.js',
    '@fleet', '@flightAi', 'experiments/flight-study.js'
  ], omit: ['src/mining-lights.js', 'src/mining-terrain.js', 'src/mining-landing.js', 'assets/ships/ohio-vehicles/meshes.js']},
  flight: {entries: [
    'src/asset-versions.js', 'vendor/pixi/pixi.min.js', '@simulation', '@session', '@audio',
    'experiments/gpu-diagnostics.js', '@meshes', 'src/model-viewer.js',
    'vendor/three/build/three.global.js', 'src/explosions.js', 'src/asteroid-art.js',
    'src/asteroid-terrain.js', 'src/station-models.js', 'src/tactical/picking.js', 'src/tactical/input3d.js', 'src/scene3d.js', 'src/ship-art.js', 'src/game.js', 'experiments/dom.js', 'experiments/retail-profiles.js',
    'experiments/flight-model.js', 'experiments/radar.js', '@missions', 'src/sky-effects.js',
    'experiments/ellis-feedback.js', 'experiments/ellis-optics.js', 'experiments/thin-shell-optics.js', 'experiments/ellis-renderer.js',
    'src/sky-lighting.js', 'src/sky-system.js', 'src/impact-cues.js', 'experiments/skybox.js', 'experiments/retail-weapons.js', 'experiments/flight-hyperbolic.js', 'experiments/guns.js',
    'experiments/input.js', '@flightRuntime', 'experiments/performance.js',
    '@fleet', '@dialogue', 'experiments/evacuation-mission.js',
    {src: 'experiments/evacuation-scenery.js', type: 'module'},
    'src/flight/flight-comms.js', 'experiments/comms-display.js', 'experiments/face-blend.js',
    'experiments/flight-portraits.js', 'experiments/flight-radio.js', 'experiments/target-camera.js',
    'experiments/flight-scenery.js', 'src/missions/ohio-scenery.js', '@flightView', 'experiments/gpu-ui.js', 'experiments/flight-hud.js',
    {imports: {three: 'vendor/three/build/three.module.js'}},
    {src: 'assets/characters/quaternius-astronaut/poses.js', type: 'module'},
    '@flightAi', 'experiments/flight-watch.js',
    'src/aegis-sim.js', 'src/aegis-visual.js', 'src/aegis-battle.js', 'experiments/aegis-flight.js', 'experiments/hyperbolic-battle.js', 'experiments/hyperbolic-flyby.js', 'experiments/flight-studies.js', {src:'experiments/multiplayer-flight.js',type:'module'}, 'experiments/flight.js'
  ]}
};

// Required load-time boundaries. Optional renderer resources stay profile-owned.
const dependencies = {
  'src/missions/mission-ohio.js': ['src/missions/flight-missions.js'],
  'src/freighter-sim.js': ['src/fleet-guidance.js', 'src/freighter-physics.js', 'src/freighter-geometry.js'],
  'experiments/freighter-flight.js': ['experiments/convoy-scenery.js', 'src/freighter-sim.js'],
  'src/flight-collision.js': ['src/sim.js'],
  'src/flight-combat.js': ['src/flight-collision.js'],
  'src/flight-missiles.js': ['src/flight-combat.js', 'src/flight-mission-runtime.js', 'experiments/retail-missiles.js'],
  'src/convoy-mission.js': ['src/fleet-guidance.js', 'src/convoy-battle.js'],
  'src/flight-sim.js': ['src/missions/flight-missions.js', 'src/flight-combat.js', 'src/flight-mission-runtime.js', 'src/flight-opponent.js', 'src/flight-blockout.js', 'src/missions/scramble-encounter.js'],
  'src/sim.js': ['src/propulsion.js', 'src/combat.js', 'src/logistics.js', 'src/formations.js'],
  'src/asteroid-terrain.js': ['src/sim.js', 'src/asteroid-art.js', 'src/mining-rig.js'],
  'src/scene3d.js': ['src/asteroid-art.js', 'src/wormholes.js'],
  'src/tactical/input3d.js': ['src/sim.js','src/tactical/picking.js'],
  'src/station-models.js': ['src/mesh-builder.js'],
  'experiments/skybox.js': ['experiments/ellis-optics.js','src/sky-lighting.js','src/impact-cues.js'],
  'experiments/flight-hud.js': ['src/flight-prediction.js'],
  'src/ship-art.js': ['src/sim.js', 'src/asteroid-art.js'],
  'src/audio.js': ['src/engine-audio.js','src/audio-mixer.js','src/ohio-soundtrack.js'],
  'src/game.js': ['src/tactical/picking.js','src/ship-art.js', 'src/sim.js', 'src/tactical/camera.js', 'src/asteroid-art.js'],
  'src/ship-assets.js': ['src/ship-catalog.js'],
  'src/aegis-visual.js': ['src/ship-render.js'],
  'src/ship-render.js': ['src/ship-catalog.js', 'src/ship-assets.js'],
  'experiments/ship-packs.js': ['src/ship-catalog.js', 'src/ship-hulls.js', 'src/ship-assets.js', 'src/ship-render.js', 'assets/ships/quaternius-ultimate-spaceships/meshes.js', 'assets/ships/concept-trio/meshes.js'],
  'experiments/convoy-scenery.js': ['src/ship-render.js'],
  'src/missions/ohio-scenery.js': ['src/mesh-builder.js', 'experiments/flight-scenery.js'],
  'experiments/flight.js': ['src/missions/ohio-scenery.js'],
  'experiments/flight-scenery.js': ['src/roadside-layout.js'],
  'src/flight/flight-session.js': ['src/roadside-layout.js','src/sim.js', 'experiments/flight-model.js', 'src/flight-combat.js', 'src/flight-mission-runtime.js', 'src/flight-opponent.js', 'src/flight-blockout.js', 'experiments/retail-missiles.js', 'src/flight-missiles.js', 'src/flight-sim.js', 'src/flight/flight-comms.js'],
  'experiments/aegis-flight.js': ['src/aegis-sim.js', 'src/aegis-visual.js', 'src/aegis-battle.js'],
  'experiments/hyperbolic-battle.js': ['experiments/flight-hyperbolic.js', 'src/aegis-sim.js', 'src/aegis-visual.js', 'src/aegis-battle.js', 'experiments/aegis-flight.js'],
    'experiments/hyperbolic-flyby.js': ['experiments/flight-hyperbolic.js', 'src/flight/flight-session.js', 'experiments/flight-presentation.js'],
  'experiments/flight-duel.js': ['experiments/flight-ai.js'],
  'experiments/flight-study.js': ['experiments/flight-duel.js']
};

function resolve(name, definitions = {groups, profiles, dependencies}) {
  function expand(name, stack = []) {
    if (stack.includes(name)) throw new Error('Script manifest cycle: ' + [...stack, name].join(' -> '));
    const profile = definitions.profiles[name];
    const entries = profile ? profile.entries : definitions.groups[name];
    if (!entries) throw new Error('Unknown script profile/group: ' + name);
    const expandEntries = entries => entries.flatMap(entry =>
      typeof entry === 'string' && entry.startsWith('@') ? expand(entry.slice(1), [...stack, name]) :
        [typeof entry === 'string' ? {src: entry} : entry]);
    let scripts = expandEntries(entries);
    for (const src of profile?.omit || []) {
      if (!scripts.some(script => script.src === src)) throw new Error(name + ': cannot omit absent script ' + src);
      scripts = scripts.filter(script => script.src !== src);
    }
    for (const insertion of profile?.before || []) {
      const index = scripts.findIndex(script => script.src === insertion.src);
      if (index < 0) throw new Error(name + ': missing insertion point ' + insertion.src);
      scripts.splice(index, 0, ...expandEntries(insertion.entries));
    }
    return scripts;
  }
  if (!definitions.profiles[name]) throw new Error('Unknown script profile: ' + name);
  const scripts = expand(name);
  const positions = new Map();
  for (const [index, script] of scripts.entries()) {
    const paths = script.imports ? Object.values(script.imports) : [script.src];
    for (const file of paths) {
      if (typeof file !== 'string' || !/^(src|experiments|assets|tests|vendor|studies)\/[\w/.-]+\.js$/.test(file) || file.split('/').includes('..')) {
        throw new Error(name + ': expected repository-relative JavaScript path: ' + file);
      }
    }
    if (script.imports) continue;
    if (positions.has(script.src)) throw new Error(name + ': duplicate script ' + script.src);
    if (script.type && script.type !== 'module') throw new Error(name + ': unsupported script type ' + script.type);
    positions.set(script.src, index);
  }
  for (const [consumer, prerequisites] of Object.entries(definitions.dependencies)) {
    if (!positions.has(consumer)) continue;
    for (const dependency of prerequisites) {
      if (!positions.has(dependency) || positions.get(dependency) >= positions.get(consumer)) {
        throw new Error(name + ': load ' + dependency + ' before ' + consumer);
      }
    }
  }
  return scripts;
}

function files(name) {
  return resolve(name).map(script => {
    if (!script.src || script.type) throw new Error(name + ': Node/classic-worker loader cannot execute module scripts or import maps');
    return script.src;
  });
}

module.exports = {groups, profiles, dependencies, resolve, files};
