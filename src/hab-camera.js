/** @param {{Driftworks?:{habCamera?:unknown}}} root */
(function(root){
  'use strict';
  /** @typedef {import('./hab-city-types').CameraState} State */
  /** @param {number[]} a @param {number[]} b */
  function dot(a,b){return a.reduce((sum,v,i)=>sum+v*b[i],0);}
  /** @param {number[]} a @param {number[]} b */
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  /** @param {number[]} a */
  function unit(a){const length=Math.hypot(...a);return length>1e-10?a.map(v=>v/length):a.map(()=>0);}
  /** @param {number[]} a @param {number[]} b */
  function multiply(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];}
  /** @param {number[]} axis @param {number} angle */
  function rotation(axis,angle){const s=Math.sin(angle/2);return [...axis.map(v=>v*s),Math.cos(angle/2)];}
  /** @param {number[]} q @param {number[]} v */
  function rotate(q,v){const t=cross(q,v).map(x=>2*x),u=cross(q,t);return v.map((x,i)=>x+q[3]*t[i]+u[i]);}
  /** @returns {State} */
  function create(){return {q:[-.5,.5,.5,-.5],supportUp:[0,0,1]};}
  /** @param {State} state @param {number} dx @param {number} dy */
  function look(state,dx,dy){
    // Both mouse axes belong to the current camera frame, including when inverted.
    state.q=unit(multiply(multiply(state.q,rotation([0,1,0],-dx*.002)),rotation([1,0,0],-dy*.002)));
  }
  /** @param {State} state @param {{p:number[];grounded:boolean}} body @param {number} dt @param {number[]} [localUp] */
  function update(state,body,dt,localUp){
    if(!body.grounded||(!localUp&&Math.hypot(body.p[1],body.p[2])<.01))return;
    const target=unit(localUp||[0,-body.p[1],-body.p[2]]);
    // Transport the support/eye frame gradually after landing; never derive it at the axis.
    const swing=cross(state.supportUp,target),angle=Math.acos(Math.max(-1,Math.min(1,dot(state.supportUp,target))));
    if(angle>1e-8){const axis=Math.hypot(...swing)>1e-8?unit(swing):unit(cross(state.supportUp,Math.abs(state.supportUp[0])<.9?[1,0,0]:[0,1,0]));const q=rotation(axis,Math.min(angle,dt*1.2));state.supportUp=unit(rotate(q,state.supportUp));state.q=unit(multiply(q,state.q));}
    const forward=rotate(state.q,[0,0,-1]),up=rotate(state.q,[0,1,0]);
    const desired=target.map((v,i)=>v-forward[i]*dot(target,forward));
    if(Math.hypot(...desired)<.05)return; // Looking vertically has no unique upright roll.
    const normalized=unit(desired),roll=Math.atan2(dot(forward,cross(up,normalized)),dot(up,normalized));
    state.q=unit(multiply(rotation(forward,Math.max(-.8*dt,Math.min(.8*dt,roll))),state.q));
  }
  /** @param {State} state @param {{p:number[]}} body */
  function pose(state,body){return {eye:body.p.map((v,i)=>v+state.supportUp[i]*1.65),right:rotate(state.q,[1,0,0]),up:rotate(state.q,[0,1,0]),back:rotate(state.q,[0,0,1])};}
  /** @param {State} state @param {{p:number[]}} body @param {number} forward @param {number} strafe @param {number} speed @param {boolean} [free] @param {number[]} [localUp] @param {number} [vertical] */
  function movement(state,body,forward,strafe,speed,free=false,localUp=state.supportUp,vertical=0){
    const view=pose(state,body),v=view.right.map((x,i)=>x*strafe-view.back[i]*forward+(free?view.up[i]*vertical:0));
    const up=unit(localUp),projected=free?v:v.map((x,i)=>x-up[i]*dot(v,up));
    if(Math.hypot(...projected)<.01)return [0,0,0];
    return unit(projected).map(x=>x*speed);
  }
  const api={create,look,update,pose,movement};
  if(typeof module!=='undefined')module.exports=api;else{if(!root.Driftworks)root.Driftworks={};root.Driftworks.habCamera=api;}
})(/** @type {{Driftworks?:{habCamera?:unknown}}} */(typeof window==='undefined'?globalThis:window));
