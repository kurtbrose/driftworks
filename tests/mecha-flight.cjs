'use strict';
const assert=require('node:assert/strict'),{loadRuntime}=require('../tools/headless.cjs');
const DW=loadRuntime(),p=DW.arcade.mechaProfile;
const demand=(extra={})=>Object.assign({throttle:null,throttleRate:0,pitch:0,yaw:0,roll:0,side:0,vertical:0,fire:false,boost:false},extra);
for(const [input,speed] of [[{throttleRate:1},25],[{throttleRate:-1},15],[{side:1},15],[{side:-1},15],[{vertical:1},15],[{vertical:-1},15],[{throttleRate:1,boost:true},25]]){
 const state=DW.arcade.create(0),craft=DW.flightSim.createCraft('mecha',state,'ally');craft.profile=p;
 DW.flightSim.stepInput(craft,demand(input),1/120);assert.ok(Math.abs(Math.hypot(...state.velocity)-speed)<1e-9,JSON.stringify(input));
 DW.flightSim.stepInput(craft,demand(),1/120);assert.equal(Math.hypot(...state.velocity),0,'release stops');
}
const state=DW.arcade.create(0),craft=DW.flightSim.createCraft('mecha',state,'ally');craft.profile=p;DW.flightSim.stepInput(craft,demand({throttleRate:1,side:1,vertical:1}),1/120);assert.ok(Math.abs(state.ramp[2]-25)<1e-9);assert.ok(Math.abs(Math.hypot(state.ramp[0],state.ramp[1])-15)<1e-9);
const beforeAim=state.back.slice();
DW.flightSim.stepInput(craft,demand({lookDelta:[.25,0],side:1}),1/120);
assert.ok(Math.abs(state.back[2]-beforeAim[2])>.2,'mouse elevation changes aim during strafe');
const aim=state.back.slice();
DW.flightSim.stepInput(craft,demand({side:1}),1/120);
assert.deepEqual(state.back,aim,'neutral mouse demand stops turning');
const split=DW.arcade.create(0);split.throttle=1;
DW.arcade.step(split,p,demand({lookDelta:[0,1],throttleRate:1}),1/120);
assert.ok(Math.abs(split.back[0])>.8,'aim responds immediately');
assert.ok(Math.abs(split.mechaBody.back[0])<.02,'chassis turns at its own rate');
assert.ok(Math.abs(split.velocity[0])<1e-9&&split.velocity[1]>24,'thrust follows chassis');
const alignment=()=>split.back.reduce((sum,v,i)=>sum+v*split.mechaBody.back[i],0);
assert.ok(alignment()<.6);
for(let i=0;i<300;i++)DW.arcade.step(split,p,demand(),1/120);
assert.ok(alignment()>.999,'chassis catches stopped aim');
assert.equal(DW.arcade.profiles.some(p=>p.mecha),false,'fighter catalog unchanged');
const session=DW.flightSession.create({seed:1729,terrainHit:()=>null,visibilityHit:()=>null});session.reset({mode:'training',enabled:false,profile:p});
const config={profile:p,weapon:DW.retailWeapons[0]};session.advance(.25,demand({throttleRate:1}),config);assert.ok(Math.abs(Math.hypot(...session.snapshot().state.velocity)-25)<1e-9);session.advance(.1,demand(),config);assert.equal(Math.hypot(...session.snapshot().state.velocity),0);
console.log('Mecha forward/reverse/strafe/vertical limits, no boost, diagonals and stopping passed.');
