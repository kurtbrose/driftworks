'use strict';
const assert=require('node:assert/strict');
const {createFlight}=require('../tools/headless.cjs');
const f=createFlight({mission:'battle',seed:29}),U=f.DW.sim.METERS_PER_UNIT;
let t=f.snapshot().combat;
t.player.hp=t.player.maxHp=1e9;
assert.equal(t.enemies.length,30);
for(let zone=0;zone<5;zone++) {
 const wing=t.enemies.filter(e=>e.battleZone.id===zone);
 assert.equal(wing.length,6);assert.equal(wing.filter(e=>e.team==='ally').length,3);
 assert.ok(wing.every(e=>e.collision.kind==='model'),'real model hulls');
}
const homes=t.enemies.map(e=>JSON.stringify(e.battleZone.center));
f.advance(25,{stop:true});t=f.snapshot().combat;
assert.ok(t.enemies.reduce((n,e)=>n+e.guns.fired,0)>100,'real gunfire');
assert.ok(t.enemies.reduce((n,e)=>n+e.guns.hits,0)>0,'real damage');
assert.ok(new Set(t.enemies.filter(e=>e.hp>0).map(e=>e.battleZone.id)).size>1,'remaining combat stays distributed');
t.enemies.forEach((e,i)=>{if(e.hp>0&&JSON.stringify(e.battleZone.center)===homes[i])assert.ok(Math.hypot(...e.pose.eye.map((v,k)=>(v-e.battleZone.center[k])*U))<1300,'bounded zone pursuit');});
const own=t.enemies.find(e=>e.hp>0&&e.team==='enemy'),home=own.battleZone.center;
own.pose.eye=home.map((v,k)=>v+(k===0?1400/U:0));own.targetId=t.player.id;own.retarget=0;
const before=own.pose.eye.slice();f.advance(.05,{stop:true});
assert.equal(own.mode,'return-zone');assert.equal(own.targetId,null,'no distant fallback target');assert.equal(own.fire,false);
assert.ok(Math.hypot(...own.pose.eye.map((v,k)=>(v-before[k])*U))<30,'return uses physics, not teleportation');
// A player crossing into the defended zone is a real eligible opponent.
t.enemies.filter(e=>e.team==='ally').forEach(e=>{e.pose.eye=home.map((v,k)=>v+(k===0?5000/U:0));});
f.snapshot().state.eye=home.map((v,k)=>v+(k===0?100/U:0));
own.pose.eye=home.slice();own.targetId=null;own.retarget=0;
f.advance(.05,{stop:true});assert.equal(own.targetId,t.player.id);
const ordinary=createFlight({mission:'furball',seed:29});assert.equal(ordinary.snapshot().combat.enemies.length,16);assert.ok(ordinary.snapshot().combat.enemies.every(e=>!e.battleZone));
console.log('PASS battle zones: real model hulls, live fire/damage, distributed ownership, physical return, pursuit limits and player intrusion');

// Cleared survivors reinforce without moving their pose or abandoning live local fights.
const relief=createFlight({mission:'battle',seed:29}),r=relief.snapshot().combat;
r.wave=0;r.player.hp=r.player.maxHp=1e9;relief.snapshot().state.eye=[10000,10000,10000];
const survivors=r.enemies.filter(e=>e.team==='ally'&&e.battleZone.id===0);
r.enemies.filter(e=>e.team==='enemy'&&e.battleZone.id===0).forEach(e=>e.hp=0);
r.enemies.forEach(e=>{e.plotArmor=true;e.damagedAt=-100;});
relief.advance(.05,{stop:true});
assert(survivors.every(e=>e.battleZone.id===0),'brief lull before relocation');
r.time+=5.1;
const positions=survivors.map(e=>e.pose.eye.slice());
relief.advance(.05,{stop:true});
assert(survivors.every(e=>e.battleZone.id!==0),'cleared wing joins another front');
assert.equal(new Set(survivors.map(e=>e.battleZone.id)).size,1,'wing shares destination');
survivors.forEach((e,i)=>assert(Math.hypot(...e.pose.eye.map((v,k)=>(v-positions[i][k])*U))<30,'reinforcement uses physical flight'));
assert(survivors.every(e=>e.mode==='wing-travel'),'survivors travel to the new fight');
// A lone survivor also relocates, and a live local opponent prevents relocation.
const lone=createFlight({mission:'battle',seed:29}),l=lone.snapshot().combat;
l.wave=0;l.player.hp=l.player.maxHp=1e9;lone.snapshot().state.eye=[10000,10000,10000];
const solo=l.enemies.find(e=>e.team==='ally'&&e.battleZone.id===0);
l.enemies.filter(e=>e.battleZone.id===0&&e!==solo).forEach(e=>e.hp=0);
l.enemies.forEach(e=>e.plotArmor=true);
lone.advance(.05,{stop:true});l.time+=5.1;lone.advance(.05,{stop:true});
assert.notEqual(solo.battleZone.id,0,'single survivor can reinforce');
const held=l.enemies.find(e=>e.team==='ally'&&e.battleZone.id===3);
assert.equal(held.battleZone.id,3,'active front stays assigned');
console.log('PASS cleared-zone reinforcement: lull, shared destination, physical travel, single survivors and active-front retention');
