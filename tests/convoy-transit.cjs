'use strict';
const assert = require('node:assert/strict');
const {createFlight} = require('../tools/headless.cjs');
const {DW, session, reset, advance} = createFlight({mission: 'convoy-transit'});
const {combat, state} = session.snapshot();
const {convoy, wormholes} = combat;
const units = DW.sim.METERS_PER_UNIT;
assert.equal(combat.enemies.length, 0);
assert.equal(convoy.ships.length, 30);
for (const link of wormholes.slice(0,1)) {
  for (const [index, mouth] of link.mouths.entries()) {
    const destination = link.mouths[1 - index];
    Object.assign(state,{region:mouth.space,
      eye:mouth.position.map((v,k)=>(v-(k===1?mouth.radius+3:0))/units),
      right:[1,0,0],up:[0,0,1],back:[0,-1,0],velocity:[0,250,0],
      ramp:[0,0,250],rates:[0,0,0],throttle:0});
    advance(.1,{throttle:0});
    assert.equal(state.region,destination.space);
    assert.equal(combat.roundOver,false,'a quiet transit must not trigger the furball end banner');
    assert.equal(DW.wormholes.skyView(wormholes,state.region,combat.time,units).localSky,
      destination.sky==='local'?0:destination.sky);
  }
}
const quadrants = [new Set(), new Set()];
const crossingTimes = [[], []];
const bearings = [];
let pursuitRaid=false;
const jadeRaids=[];
state.region=1;
const gate=wormholes[1], pursuit=wormholes[2];
assert.equal(DW.wormholes.phase(combat.time,gate.lifecycle).state,"closed");

for (let tick = 0; tick < 560 * 60 && !convoy.complete; tick++) {
  const before = convoy.ships.map(ship => ({region: ship.region || 0, position: ship.position}));
  combat.time = tick / 60;
  DW.convoyMission.step(combat, 1 / 60);
  const wave=combat.enemies.filter(craft=>craft.hp>0&&craft.pose.region===1);
  if(wave.length){
    jadeRaids.push(combat.time);
    wave.forEach(craft=>{craft.hp=0;});
  }
  if (convoy.ships.every(ship => ship.region===2) && state.region!==2) {
    assert.equal(DW.wormholes.phase(combat.time,gate.lifecycle).state,'open');
    const mouth=gate.mouths[0];
    Object.assign(state,{region:1,eye:mouth.position.map((v,k)=>(v-(k===1?mouth.radius+3:0))/units),
      right:[1,0,0],up:[0,0,1],back:[0,-1,0],velocity:[0,250,0],ramp:[0,0,250],rates:[0,0,0],throttle:0});
    advance(.05,{throttle:0});
    assert.equal(state.region,2);
  }
  for(const craft of combat.enemies.filter(craft=>craft.hp>0&&craft.pose.region===2)){
    assert.equal(DW.wormholes.phase(combat.time,gate.lifecycle).state,'closed');
    assert.equal(DW.wormholes.phase(combat.time,pursuit.lifecycle).state,'open');
    pursuitRaid=true;
    craft.hp=0;
  }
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
    if(old.region===1)bearings.push({at:tick/60,normal:offset.map(v=>v/Math.hypot(...offset))});
  });
}

assert.ok(convoy.complete, 'all freighters clear Rime and the pursuit is defeated');
assert.ok(jadeRaids.length>=2 && pursuitRaid, 'Jade attackers replenish and Rime pursuit deploys');
assert.ok(jadeRaids.every((time,index)=>!index||time-jadeRaids[index-1]<=30), 'cleared waves leave at most 30 seconds between attack deployments');
assert.ok(gate.lifecycle.opensAt-jadeRaids.at(-1)<=30, 'the opening follows the last Jade wave within 30 seconds');
const opposite = bearings.some((a,i)=>bearings.slice(i+1).some(b=>b.at-a.at<2&&a.normal.reduce((sum,v,k)=>sum+v*b.normal[k],0)<-.7));
assert.ok(opposite, 'some freighters enter on nearly opposite sides within two seconds');
const rapid = Math.max(...bearings.map(a=>bearings.filter(b=>b.at>=a.at&&b.at-a.at<10).length));
assert.ok(rapid>=20, 'a large part of the formation dives through together');
for (const [index, times] of crossingTimes.entries()) {
  assert.equal(times.length, 30);
  assert.ok(quadrants[index].size >= 3, 'freighters approach from multiple bearings');
  console.log('Mouth '+index+' crossing window: '+times[0]+' to '+times.at(-1));
}
assert.equal(reset().combat.convoy.ships.filter(ship => ship.region || ship.arrived).length, 0);
console.log('Convoy cleared both mouths in ' + convoy.elapsed.toFixed(1) + ' seconds; entry quadrants ' + quadrants.map(q => q.size).join(', ') + '; ' + rapid + ' crossed within ten seconds; Jade waves at ' + jadeRaids.map(t=>t.toFixed(1)).join(', '));
