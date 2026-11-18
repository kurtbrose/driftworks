const assert=require('node:assert/strict'),sim=require('../src/hab-city-sim.js');
const h=1/120,state=sim.create();
function finish(){
  let last=sim.worldPoint(state),lastPhase=sim.framePhase(state),maxStep=0;const modes=new Set();
  for(let i=0;i<20000&&state.ride;i++){
    sim.step(state,h);const p=sim.worldPoint(state),d=Math.hypot(...p.map((v,j)=>v-last[j]));
    const phase=sim.framePhase(state);assert(Math.abs(Math.atan2(Math.sin(phase-lastPhase),Math.cos(phase-lastPhase)))<.1,'Orientation frame never snaps');lastPhase=phase;
    assert(p.every(Number.isFinite));assert(d<1,'World position remains continuous through coordinate/frame changes');
    maxStep=Math.max(maxStep,d);last=p;modes.add(state.mode);
  }
  assert(!state.ride,'Trip completes');return {modes,maxStep};
}
assert.equal(sim.districts.length,3);
assert(!sim.enterDistrict(state,1),'Cannot enter a district from another interior');
for(const hab of [1,2,0]){
  sim.resetAt(state,4,-146);assert(sim.startRide(state,'hub'));
  const outbound=finish();assert(outbound.modes.has('hub-access'));
  assert.equal(state.mode,'hub');assert.deepEqual(state.p,sim.dock(state.hab));
  if(hab!==state.hab)assert(!sim.enterDistrict(state,hab),'Cannot board a distant dock');
  assert(sim.startShuttle(state,hab));assert.equal(state.mode,'hub-shuttle');
  finish();assert.equal(state.mode,'hub');assert.deepEqual(state.p,sim.dock(hab));
  assert(sim.enterDistrict(state,hab));
  const incoming=finish();for(const mode of ['boarding','arrival-sealing','arrival-transfer','arrival-checking','arrival-axis','arrival-lift','arrival-exit'])assert(incoming.modes.has(mode));
  assert.equal(state.hab,hab);assert.equal(state.deck,4);assert(state.grounded);assert.equal(state.mode,'city');
  assert.deepEqual(state.p,sim.point(-146,230));
  const startX=state.p[0];for(let i=0;i<120;i++)sim.step(state,h,{axial:2.8});assert(state.grounded&&state.p[0]>startX+2,'Walk on destination deck');
  sim.step(state,h,{jump:true});for(let i=0;i<360;i++)sim.step(state,h);assert(state.grounded,'Jump returns to destination floor');
  const world=sim.worldPoint(state);assert(Math.abs(Math.hypot(world[1]-sim.districts[hab].y,world[2])-230)<1e-8);
}
sim.resetAt(state,8,-146);assert(sim.startRide(state,'hub'));finish();
assert(sim.enterDistrict(state,state.hab));assert.equal(state.deck,4,'Ground-court destination replaces a higher departure deck');finish();assert(state.grounded&&state.deck===4);
state.mode='hub';state.p=[-320,650,0];state.v=[0,0,0];state.grounded=false;
for(let i=0;i<240;i++)sim.step(state,h,{move:[0,2,2]});assert(state.p[1]>651&&state.p[2]>1&&!state.grounded,'Full concourse supports three-dimensional zero-g thrust');
assert.deepEqual(sim.worldPoint(state),state.p,'Hub never inherits habitat spin or offset');
assert(!sim.startShuttle(state,99));assert(!sim.enterDistrict(state,-1));
for(const hab of [1,2]){
  state.hab=hab;const b=sim.districtBoxes[hab][0];sim.resetAt(state,4,b.x-b.width/2-2,b.angle);
  for(let i=0;i<360;i++)sim.step(state,h,{axial:2.8});assert(state.p[0]<b.x-b.width/2,'District-specific interior fixtures collide');
}
assert.equal(sim.districtBoxes[1][0].kind,'market');assert.equal(sim.districtBoxes[2][0].kind,'laboratory');
console.log('Hab hub: three destinations, shuttle, both rotation transfers, continuous world frames, landing and zero-g passed');

const boarding=sim.create();assert(sim.doorsOpen(boarding,'lift'));
sim.resetAt(boarding,4,-146);sim.startRide(boarding,'hub');
boarding.ride.elapsed=.5;assert(sim.doorsOpen(boarding,'lift'),'Lift admits boarding passengers');
boarding.ride.elapsed=5;assert(!sim.doorsOpen(boarding,'lift'),'Lift doors close after boarding');
boarding.mode='arrival-exit';assert(sim.doorsOpen(boarding,'lift'),'Destination doors open for disembarking');
boarding.mode='tram';assert(!sim.doorsOpen(boarding,'tram'));
boarding.mode='hub-shuttle';assert(!sim.doorsOpen(boarding,'shuttle'));
boarding.mode='hub';assert(sim.doorsOpen(boarding,'shuttle'));
boarding.time=0;assert(sim.doorsOpen(boarding,'commuter'));
boarding.time=16;assert(!sim.doorsOpen(boarding,'commuter'));
