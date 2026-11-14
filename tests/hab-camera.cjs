const assert=require('node:assert/strict'),camera=require('../src/hab-camera.js');
const state=camera.create(),body={p:[0,0,-16],grounded:false};
const first=camera.pose(state,body);
for(const z of [-1,-.001,0,.001,1,16]){body.p[2]=z;camera.update(state,body,1/60);assert.deepEqual(camera.pose(state,body).back,first.back);assert.deepEqual(camera.pose(state,body).up,first.up);}
body.grounded=true;const previous=state.angle;camera.update(state,body,1/60);assert(Math.abs(state.angle-previous)<=.050001,'Landing bounds frame realignment');
for(const pitch of [Math.PI/2,-Math.PI/2,3*Math.PI/2]){
  state.pitch=pitch-1e-5;const a=camera.pose(state,body);camera.look(state,0,-.01);const b=camera.pose(state,body);
  assert(a.up.reduce((sum,v,i)=>sum+v*b.up[i],0)>.999999,'Looking through vertical stays continuous');
  assert(a.right.reduce((sum,v,i)=>sum+v*b.right[i],0)>.999999);
  for(const axis of [b.up,b.right,b.back])assert(Math.abs(Math.hypot(...axis)-1)<1e-10);
}
console.log('Hab camera: airborne axis crossing, bounded landing and unrestricted vertical look passed');
