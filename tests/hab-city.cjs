const assert=require('node:assert/strict'),sim=require('../src/hab-city-sim.js'),h=1/240;
let state=sim.create();for(let i=0;i<240;i++)sim.step(state,h);assert(state.grounded);assert(Math.abs(Math.hypot(state.p[1],state.p[2])-230)<1e-7);
const x=state.p[0];for(let i=0;i<240;i++)sim.step(state,h,{axial:2.8});assert(state.p[0]>x+2);
sim.step(state,h,{jump:true});assert(!state.grounded);let peak=230;for(let i=0;i<300;i++){sim.step(state,h);peak=Math.min(peak,Math.hypot(state.p[1],state.p[2]));}assert(peak<229.5);assert(state.grounded);
assert(!sim.startRide(state,'hub'),'Cannot summon lift from a distant position');
sim.resetAt(state,4,-146);assert(sim.startRide(state,8));for(let i=0;i<3000&&state.ride;i++)sim.step(state,h);assert.equal(state.deck,8);assert.equal(state.mode,'city');
sim.resetAt(state,4,-146);assert(sim.startRide(state,'hub'));const modes=new Set();for(let i=0;i<15000&&state.mode!=='hub';i++){sim.step(state,h);modes.add(state.mode);}assert.equal(state.mode,'hub');for(const mode of ['lift','axis','sealing','transfer','checking'])assert(modes.has(mode));assert(Math.abs(state.cabinPhase)<1e-9);assert(state.p.every(Number.isFinite));
assert(sim.hole(8,0,0));assert(!sim.hole(4,0,0));assert.equal(sim.deckRadius(9),205);
sim.resetAt(state,4,-40,-.075);assert(sim.startTram(state));for(let i=0;i<5000&&state.ride;i++)sim.step(state,h);assert.equal(state.mode,'city');assert(Math.abs(state.p[0]-160)<.01);
sim.resetAt(state,4,-80);for(let i=0;i<1000;i++)sim.step(state,h,{axial:6});assert(state.p[0]<-75,'Radial ties are solid at occupied deck height');
for(let deck=0;deck<10;deck++){
  sim.resetAt(state,deck,-146);for(let i=0;i<500;i++)sim.step(state,h,{axial:-2.8});for(let i=0;i<1500;i++)sim.step(state,h);
  assert(Math.abs(Math.hypot(state.p[1],state.p[2])-sim.deckRadius(deck))<1e-6,'Walking across shaft stays on deck '+deck);
  sim.resetAt(state,deck,-150);for(let i=0;i<1000;i++)sim.step(state,h);
  assert(state.grounded&&state.deck===deck,'Standing inside idle lift is supported on deck '+deck);
}
sim.resetAt(state,4,-150);sim.step(state,h,{jump:true});for(let i=0;i<500;i++)sim.step(state,h);assert(state.grounded&&state.deck===4,'Jump lands on lift hatch');
state.p=sim.point(-150,255);state.v=[0,0,-10];state.grounded=false;sim.step(state,h);assert(Math.hypot(state.p[1],state.p[2])<=250.000001,'Outer hull contains a body even after missed deck contact');
state.mode='hub';state.p=[-320,0,0];state.v=[0,0,0];state.ride=null;
for(let i=0;i<240;i++)sim.step(state,h,{move:[0,0,2]});assert(state.p[2]>.5&&!state.grounded,'Hub permits vertical zero-g translation');
const coast=state.v.slice(),height=state.p[2];for(let i=0;i<120;i++)sim.step(state,h);assert.deepEqual(state.v,coast,'No automatic hub velocity damping');assert(state.p[2]>height);
for(let i=0;i<240;i++)sim.step(state,h,{brake:true});assert(Math.hypot(...state.v)<.05,'Explicit suit brake arrests drift');
console.log('Hab city: grounded walking, jump/landing, lift access, deck ride, closed-transfer sequence and hub arrival passed');

for(const pond of sim.boxes.filter(b=>b.kind==='pond')){
  sim.resetAt(state,4,pond.x-pond.width/2-2,pond.angle);
  for(let i=0;i<720;i++)sim.step(state,h,{axial:2.8});
  assert(state.p[0]<pond.x-pond.width/2,'Pond rim blocks walking into water');
}

assert(sim.traffic(0).stopped&&sim.traffic(34).stopped,'Train dwells at both stops');
assert(!sim.traffic(16).stopped&&sim.traffic(16).trainX>-100,'Train travels between stations');
assert.deepEqual(sim.traffic(16),sim.traffic(80),'Traffic cycle repeats without a jump');
for(let i=0;i<32;i++)for(let t=0;t<450;t+=.7){
  const p=sim.pedestrian(t,i);
  assert(p.x>=-95.001&&p.x<=95.001,'Pedestrian stays in plaza');
  for(const b of sim.boxes.filter(b=>b.deck===4)){
    const q=sim.local(sim.point(p.x,230,p.angle),b);
    assert(Math.abs(q[0])>b.width/2+.3||Math.abs(q[1])>b.depth/2+.3,'Pedestrian route clears landscape');
  }
  const next=sim.pedestrian(t+.01,i),dx=next.x-p.x;
  if(Math.abs(dx)>.0001&&Math.abs(p.x)<94.9)assert(dx*p.direction>0,'People face their walking direction');
}
