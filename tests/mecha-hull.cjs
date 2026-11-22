'use strict';
const assert=require('node:assert/strict'),{loadRuntime}=require('../tools/headless.cjs'),DW=loadRuntime(),U=DW.sim.METERS_PER_UNIT;
global.window={Driftworks:{}};
require('../assets/ships/aegis-kit/flight-rig.js');
const frame={id:'capital-ally',position:[0,0,100],heading:.3,velocity:[5,0,0],angularVelocity:.04,integrity:20000};
// Isolate movement and edge transitions on a small synthetic surface.
const deck={query(frame,a,b){
    if(frame.integrity<=0)return null;
    const start=DW.flightMechaHull.local(frame,a),end=DW.flightMechaHull.local(frame,b);
    const t=(38-start[2])/(end[2]-start[2]);
    if(!Number.isFinite(t)||t<0||t>1)return null;
    const point=start.map((v,i)=>v+t*(end[i]-v));
    if(point[0]<-220||point[0]>-140||Math.abs(point[1])>24)return null;
    return {owner:frame.id,localPoint:point,point:DW.flightMechaHull.world(frame,point),localNormal:[0,0,1],normal:[0,0,1]};
}};
const env={frames:()=>[frame],query:deck.query};
const real=DW.flightMechaHull.createHull(window.Driftworks.aegisFlightAsset);
const enemy={...frame,id:'capital-enemy'};
for(const [from,to] of [
    [[70,180,4],[70,0,4]], // outer flank
    [[-103.5,30,5],[-103.5,30,-30]], // hangar floor
    [[70,0,-100],[70,0,0]] // underside
]){
    const hit=real.query(enemy,DW.flightMechaHull.world(enemy,from),DW.flightMechaHull.world(enemy,to));
    assert.ok(hit,'real structural surface');
    const mech=DW.arcade.create(0);
    mech.eye=hit.point.map((v,i)=>v+hit.normal[i]*11/U);
    mech.velocity=[80,0,0];
    const environment={frames:()=>[enemy],query:real.query,capture:real.capture};
    assert.equal(DW.flightMechaHull.tryAttach(mech,environment,9),false,'fast passes do not snap');
    mech.velocity=enemy.velocity.slice();
    assert.ok(DW.flightMechaHull.tryAttach(mech,environment,9));
    assert.equal(mech.hullGrip.owner,enemy.id);
    assert.ok(mech.up.every((v,i)=>Math.abs(v-hit.normal[i])<1e-6));
    DW.flightMechaHull.step(mech,{throttle:null,throttleRate:1,fire:false},1/120,environment);
    assert.ok(mech.hullGrip.distance>0,'can walk along captured surface');
}
const start=DW.flightMechaHull.world(frame,[-200,0,160]),end=DW.flightMechaHull.world(frame,[-200,0,0]),surface=deck.query(frame,start,end);assert.ok(surface);assert.equal(surface.localPoint[2],38);
const state=DW.arcade.create(0);state.eye=surface.point.slice();DW.flightMechaHull.attach(state,surface,frame,9);assert.equal(state.hullGrip.phase,'attached');
const input={throttle:null,throttleRate:1,side:0,pitch:0,yaw:0,fire:false};const before=state.eye.slice();for(let i=0;i<120;i++)DW.flightMechaHull.step(state,input,1/120,env);assert.ok(Math.abs(state.hullGrip.distance-5)<.001);
const beforeAim=state.hullGrip.heading.slice();
DW.flightMechaHull.step(state,{...input,throttleRate:0,lookDelta:[0,.8]},1/120,env);
assert.ok(state.hullGrip.aimYaw>.79,'deck aim leads the chassis');
assert.ok(Math.hypot(...state.hullGrip.heading.map((v,i)=>v-beforeAim[i]))<.001);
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
const edge=deck.query(frame,DW.flightMechaHull.world(frame,[-140.1,0,80]),DW.flightMechaHull.world(frame,[-140.1,0,0]));
state.back=[-Math.cos(frame.heading),-Math.sin(frame.heading),0];
DW.flightMechaHull.attach(state,edge,frame,9);
DW.flightMechaHull.step(state,input,1/30,env);
assert.ok(state.hullGrip,'walking stops at the edge');
DW.flightMechaHull.hop(state);
DW.flightMechaHull.step(state,input,1/30,env);
assert.equal(state.hullGrip,undefined,'hopping over the edge releases the grip');
assert.equal(DW.flightMechaHull.tryAttach(state,env,9),false,'outside the deck');
DW.flightMechaHull.attach(state,edge,frame,9);
DW.flightMechaHull.launch(state);frame.integrity=0;DW.flightMechaHull.step(state,input,1/120,env);assert.equal(state.hullGrip,undefined);assert.doesNotThrow(()=>JSON.stringify(state));console.log('Hull support and armor contact, walking distance, moving/turning anchor, launch, reattach and destroyed-owner release passed.');
