(function(root){
  'use strict';
  const tau=2*Math.PI;
  function create(){return {angle:-Math.PI/2,yaw:0,pitch:0};}
  function look(state,dx,dy){
    state.yaw=(state.yaw-dx*.002)%tau;
    state.pitch=(state.pitch-dy*.002)%tau;
  }
  function update(state,body,dt){
    // A free-floating suit keeps its attitude. Radial up is undefined at the axis.
    if(!body.grounded||Math.hypot(body.p[1],body.p[2])<.01)return;
    const target=Math.atan2(body.p[2],body.p[1]);
    const delta=Math.atan2(Math.sin(target-state.angle),Math.cos(target-state.angle));
    state.angle+=Math.max(-3*dt,Math.min(3*dt,delta));
  }
  function pose(state,body){
    const c=Math.cos(state.angle),s=Math.sin(state.angle),cy=Math.cos(state.yaw),sy=Math.sin(state.yaw),cp=Math.cos(state.pitch),sp=Math.sin(state.pitch);
    const up=[0,-c,-s],forward=[cy,-s*sy,c*sy];
    return {
      eye:body.p.map((v,i)=>v+up[i]*1.65),
      right:[sy,s*cy,-c*cy],
      up:up.map((v,i)=>v*cp-forward[i]*sp),
      back:forward.map((v,i)=>-v*cp-up[i]*sp)
    };
  }
  const api={create,look,update,pose};
  if(typeof module!=='undefined')module.exports=api;
  else (root.Driftworks=root.Driftworks||{}).habCamera=api;
})(typeof window==='undefined'?globalThis:window);
