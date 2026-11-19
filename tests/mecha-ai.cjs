'use strict';
const assert=require('node:assert/strict'),{loadRuntime}=require('../tools/headless.cjs');
const DW=loadRuntime(),U=DW.sim.METERS_PER_UNIT,t=DW.flightSim.create('battle'),p=DW.arcade.create(0);p.eye=[0,300/U,0];t.player.pose=p;
const e=DW.flightSim.createCraft('defender',DW.arcade.create(0),'enemy');e.profile=DW.arcade.mechaProfile;e.controller='ai';e.pose.eye=[0,0,0];e.pose.back=[0,-1,0];e.pose.right=[1,0,0];e.pose.up=[0,0,1];e.mechaDefender={home:[0,0,0],phase:0,targetTimer:0,retreatUntil:0};t.enemies=[e];
let fired=false,independent=false;for(let i=0;i<600;i++){t.time=i/60;DW.flightOpponent.stepMecha(t,e,1/60);assert.ok(Math.hypot(...e.pose.velocity)<=15.00001);assert.ok(Math.hypot(...e.pose.eye)*U<100);fired||=e.fire;independent||=Math.abs(e.mechaAim.back[0]-e.pose.back[0])>.01;}
assert.ok(fired,'fires when clear and aligned');assert.ok(independent,'gun aim differs from body heading');
p.eye=[0,2000/U,0];for(let i=0;i<90;i++){t.time+=1/60;DW.flightOpponent.stepMecha(t,e,1/60);}assert.equal(e.targetId,null);assert.equal(e.fire,false);
e.pose.eye=[400/U,0,0];DW.flightOpponent.stepMecha(t,e,1/60);assert.equal(e.mode,'mecha-return');assert.ok(e.pose.velocity[0]<0);
e.hp=20;e.damagedAt=t.time;DW.flightOpponent.stepMecha(t,e,1/60);assert.equal(e.mode,'mecha-retreat');
p.eye=[0,300/U,0];e.pose.eye=[0,0,0];e.hp=100;e.mechaDefender.retreatUntil=0;for(let i=0;i<300;i++){t.time+=1/60;DW.flightOpponent.stepMecha(t,e,1/60,()=>[0,1,0]);assert.equal(e.fire,false);assert.equal(Math.hypot(...e.pose.velocity),0);}
const friend=DW.flightSim.createCraft('friendly-blocker',DW.arcade.create(0),'enemy');t.enemies.push(friend);for(let i=0;i<180;i++){friend.pose.eye=e.pose.eye.map((v,k)=>(v+p.eye[k])*.5);t.time+=1/60;DW.flightOpponent.stepMecha(t,e,1/60);assert.equal(e.fire,false,'holds fire through friendly');}t.enemies.pop();
assert.doesNotThrow(()=>JSON.stringify(e));console.log('Mecha defender tether, bounded strafe, independent aim, firing, retreat and obstruction passed.');
e.pose.eye=[0,0,0];e.mechaDefender.home=[0,0,0];e.hp=100;t.player.hp=1000;t.player.maxHp=1000;t.enabled=true;t.openingStep=100;
for(let i=0;i<300;i++)DW.flightSim.step(t,t.player.pose,1/60,0);
assert.ok(e.guns.fired>0,'integrated sim branch fires projectiles');
