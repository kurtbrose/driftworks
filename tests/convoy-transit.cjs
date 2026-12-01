'use strict';
const assert = require('node:assert/strict');
const {createFlight} = require('../tools/headless.cjs');
const {DW, session, reset, advance} = createFlight({mission: 'convoy-transit'});
const {combat, state} = session.snapshot();
const {convoy, wormholes} = combat;
const units = DW.sim.METERS_PER_UNIT;
assert.equal(combat.enemies.length, 0);
assert.equal(convoy.ships.length, 30);
for (const link of wormholes) {
  for (const [index, mouth] of link.mouths.entries()) {
    const destination = link.mouths[1 - index];
    Object.assign(state,{region:mouth.space,
      eye:mouth.position.map((v,k)=>(v-(k===1?mouth.radius+3:0))/units),
      right:[1,0,0],up:[0,0,1],back:[0,-1,0],velocity:[0,250,0],
      ramp:[0,0,250],rates:[0,0,0],throttle:0});
    advance(.1,{throttle:0});
    assert.equal(state.region,destination.space);
    assert.equal(DW.wormholes.skyView(wormholes,state.region,combat.time,units).localSky,
      destination.sky==='local'?0:destination.sky);
  }
}
const quadrants = [new Set(), new Set()];
const crossingTimes = [[], []];

for (let tick = 0; tick < 400 * 60 && !convoy.complete; tick++) {
  const before = convoy.ships.map(ship => ({region: ship.region || 0, position: ship.position}));
  DW.convoyMission.step(combat, 1 / 60);
  convoy.ships.forEach((ship, index) => {
    const old = before[index];
    if ((ship.region || 0) === old.region) return;
    assert.equal(ship.region, old.region + 1);
    const [source, destination] = wormholes[old.region].mouths;
    const offset = old.position.map((value, axis) => value * units - source.position[axis]);
    assert.ok(Math.abs(Math.hypot(...offset) - source.radius) < 1);
    assert.ok(Math.abs(Math.hypot(...ship.position.map((value, axis) => value * units - destination.position[axis])) - destination.radius) < 1);
    quadrants[old.region].add((offset[0] > 0 ? 1 : 0) + (offset[2] > 0 ? 2 : 0));
    crossingTimes[old.region].push(tick / 60);
  });
}

assert.ok(convoy.complete, 'all freighters clear Rime');
for (const [index, times] of crossingTimes.entries()) {
  assert.equal(times.length, 30);
  assert.ok(quadrants[index].size >= 3, 'freighters approach from multiple bearings');
  assert.ok(times.at(-1) - times[0] > 10, 'the crossing is spread across individual arrivals');
}
assert.equal(reset().combat.convoy.ships.filter(ship => ship.region || ship.arrived).length, 0);
console.log('Convoy cleared both mouths in ' + convoy.elapsed.toFixed(1) + ' seconds; entry quadrants ' + quadrants.map(q => q.size).join(', '));
