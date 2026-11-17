const assert=require('node:assert/strict'),camera=require('../src/hab-camera.js');
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0),body={p:[0,0,-16],grounded:false};
let state=camera.create(),first=camera.pose(state,body);
for(const z of [-1,-.001,0,.001,1,16]){body.p[2]=z;camera.update(state,body,1/60);assert.deepEqual(camera.pose(state,body).back,first.back);assert.deepEqual(camera.pose(state,body).up,first.up);}
body.grounded=true;const old=state.q.slice();camera.update(state,body,1/60);assert(2*Math.acos(Math.min(1,Math.abs(dot(old,state.q))))<.04,'Landing transport is bounded');
for(const pitch of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
 state=camera.create();camera.look(state,0,-pitch/.002);const pose=camera.pose(state,body);
 const right=camera.movement(state,body,0,1,1,true),left=camera.movement(state,body,0,-1,1,true);
 assert(dot(right,pose.right)>.999999&&dot(left,pose.right)<-.999999,'Free-space strafe follows screen at every pitch');
 const walking=camera.movement(state,body,0,1,1,false,[0,0,1]);assert(dot(walking,pose.right)>0,'Ground strafe never points screen-left');
 camera.look(state,8,0);const after=camera.pose(state,body);assert(dot(after.back.map(v=>-v),pose.right)>0,'Mouse right turns toward screen right even inverted');
 for(const axis of [after.up,after.right,after.back])assert(Math.abs(Math.hypot(...axis)-1)<1e-10);
 assert(Math.abs(dot(after.up,after.right))<1e-10);
}
state=camera.create();camera.look(state,0,-Math.PI/.002);body.p=[0,0,-16];body.grounded=false;const inverted=state.q.slice();for(let i=0;i<600;i++)camera.update(state,body,1/60);assert.deepEqual(state.q,inverted,'Zero gravity never invents an upright frame');
body.grounded=true;let previous=camera.pose(state,body);for(let i=0;i<600;i++){camera.update(state,body,1/60);const pose=camera.pose(state,body);assert(dot(previous.up,pose.up)>.999,'Upright encouragement is gradual');const move=camera.movement(state,body,0,1,1,false,[0,0,1]);assert(dot(move,pose.right)>=-1e-10);previous=pose;}assert(dot(previous.up,[0,0,1])>.999,'Ground contact eventually levels roll');
console.log('Hab quaternion camera: inverted mouse/strafe, poles, axis crossing, no zero-g leveling and gradual grounded leveling passed');
