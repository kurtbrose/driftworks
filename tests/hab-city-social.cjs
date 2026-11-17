const assert=require('node:assert/strict');
const {createNation}=require('../experiments/habitat-nation.js');
const social=require('../src/hab-city-social.js'),sim=require('../src/hab-city-sim.js');
const nation=createNation({mode:'network'}),engine=social.create(nation,sim.boxes);
assert.equal(engine.actors.length,32);
assert.equal(new Set(engine.actors.map(a=>a.id)).size,32,'Stable distinct national identities');
const ids=engine.actors.map(a=>a.id);
for(const actor of engine.actors){
  assert.deepEqual(actor.person,nation.resident(actor.id,engine.time),'Initial intent is a real social-model state');
  assert(engine.clear(actor.x,actor.y),'Residents spawn on clear routes');
}
let moved=0,hidden=0;
for(let i=0;i<2400;i++){
  const before=engine.actors.map(a=>[a.x,a.y]);engine.step(.05,10);
  for(let j=0;j<engine.actors.length;j++){
    const actor=engine.actors[j],dx=actor.x-before[j][0],dy=actor.y-before[j][1],distance=Math.hypot(dx,dy);
    assert(distance<=1.3*.05+1e-8,'Clock acceleration never teleports or accelerates physical walking');
    assert(engine.clear(actor.x,actor.y),'Local motor clears ponds, planters, benches, columns and platforms');
    if(distance>.00001){moved++;assert(dx*actor.dirX+dy*actor.dirY>=-1e-8,'Heading follows actual travel');}
    if(!actor.visible){hidden++;assert.equal(actor.path.length,0,'Residents only disappear at entrances');}
  }
}
assert(moved>1000&&hidden>0,'People actually travel and enter buildings/transit');
assert.deepEqual(engine.actors.map(a=>a.id),ids,'Schedule changes do not replace cast identities');
assert.equal(engine.summary().cast,32);
assert(engine.summary().routeFields<100,'Route fields shared by destination, not accumulated per frame');

// A social-model override must alter the local destination, without repositioning the body.
const actor=engine.actors[0],position=[actor.x,actor.y],oldGoal=actor.goal.slice(),now=engine.time;
const venue={hab:0,kind:'social',deck:4,stop:oldGoal[0]===80?0:4,sector:0};
nation.override(actor.id,{start:now,end:now+10000,activity:'socializing',location:venue,destination:venue});
for(let i=0;i<6;i++)engine.step(.05,1);
assert.deepEqual(actor.goal,engine.venue(venue,'social',actor.id),'Changed social state drives a different venue');
assert.notDeepEqual(actor.goal,oldGoal);
assert(Math.hypot(actor.x-position[0],actor.y-position[1])<=1.3*.3+1e-8);
assert.equal(actor.person.activity,'socializing');
assert(actor.visible,'An indoor/remote resident emerges at its entrance when given a local plan');
assert.throws(()=>engine.step(Infinity),/Invalid/);
console.log('Hab city social: real resident identities/plans, continuous routed movement, obstacles, entrances, facing and changed social intent passed');

for(const hab of [1,2]){
  const local=social.create(nation,sim.boxesFor(hab),{hab,count:8});
  for(const actor of local.actors)assert(actor.id>=hab*200000&&actor.id<(hab+1)*200000,'Each district uses its own resident identities');
  for(let i=0;i<600;i++){
    local.step(.05,10);for(const actor of local.actors)assert(local.clear(actor.x,actor.y),'Routes clear district-specific market/lab fixtures');
  }
}
