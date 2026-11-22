'use strict';
const assert=require('node:assert/strict'),{loadRuntime}=require('../tools/headless.cjs'),DW=loadRuntime(),U=DW.sim.METERS_PER_UNIT;
global.window={Driftworks:{}};require('../assets/ships/aegis-kit/flight-rig.js');const deck=DW.flightMechaHull.createDeck(window.Driftworks.aegisFlightAsset),frame={id:'capital-ally',position:[0,0,100],heading:.3,velocity:[5,0,0],angularVelocity:.04,integrity:20000},env={frames:()=>[frame],query:deck.query,footQuery:deck.armorQuery};
const start=DW.flightMechaHull.world(frame,[-200,0,160]),end=DW.flightMechaHull.world(frame,[-200,0,0]),surface=deck.query(frame,start,end);assert.ok(surface);assert.equal(surface.localPoint[2],38);assert.ok(deck.armorQuery(frame,start,end).localPoint[2]>38);assert.ok(deck.triangles<11796);
const state=DW.arcade.create(0);state.eye=surface.point.slice();DW.flightMechaHull.attach(state,surface,frame,9);assert.equal(state.hullGrip.phase,'attached');
const input={throttle:null,throttleRate:1,side:0,pitch:0,yaw:0,fire:false};const before=state.eye.slice();for(let i=0;i<120;i++)DW.flightMechaHull.step(state,input,1/120,env);assert.ok(Math.abs(state.hullGrip.distance-5)<.001);
const beforeHop=state.hullGrip.distance;
DW.flightMechaHull.hop(state);
let peak=0;
for(let i=0;i<120;i++){
    DW.flightMechaHull.step(state,input,1/120,env);
    peak=Math.max(peak,DW.flightMechaHull.local(frame,state.eye)[2]-47);
}
assert.ok(peak>2.9);
assert.equal(state.hullGrip.hopTime,undefined);
assert.ok(state.hullGrip.distance-beforeHop>8,'hop carries walking input');
frame.position[0]+=10/U;frame.heading+=.01;DW.flightMechaHull.step(state,{...input,throttleRate:0},1/120,env);const anchored=DW.flightMechaHull.world(frame,state.hullGrip.point);assert.ok(Math.abs(Math.hypot(...state.eye.map((v,i)=>v-anchored[i]))*U-9)<1e-6);
DW.flightMechaHull.launch(state);assert.equal(state.hullGrip.phase,'launching');DW.flightMechaHull.step(state,{...input,throttleRate:0},1/120,env);assert.ok(Math.abs(state.velocity[1])>1,'launch inherits turning-point velocity');for(let i=0;i<56;i++)DW.flightMechaHull.step(state,{...input,throttleRate:0},1/120,env);assert.equal(state.hullGrip,undefined);assert.equal(DW.flightMechaHull.tryAttach(state,env,9),false);state.eye[2]-=5.5/U;state.velocity=[40,0,-1];assert.equal(DW.flightMechaHull.tryAttach(state,env,9),false,'fast pass');
state.velocity=[0,0,5];assert.equal(DW.flightMechaHull.tryAttach(state,env,9),false,'moving away');
state.velocity=[0,0,-15];assert.ok(DW.flightMechaHull.tryAttach(state,env,9),'controlled descent');
DW.flightMechaHull.launch(state);frame.integrity=0;DW.flightMechaHull.step(state,input,1/120,env);assert.equal(state.hullGrip,undefined);assert.doesNotThrow(()=>JSON.stringify(state));console.log('Hull support and armor contact, walking distance, moving/turning anchor, launch, reattach and destroyed-owner release passed.');
