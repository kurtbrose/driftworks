(function (root) {
  'use strict';
  // Inertial coordinates, metres/seconds. Drum axis is X. No fictitious gravity.
  const radius = 16, halfLength = 30;
  // Tangent boxes in drum-local coordinates. Shared directly with the level mesh.
  const structures = [
    {x:-10,angle:-Math.PI/2,width:5,depth:4,height:1.1,color:0xb18a54},
    {x:-2,angle:-Math.PI/2-.18,width:6,depth:5,height:2.5,color:0x4f777c},
    {x:7,angle:-Math.PI/2-.25,width:7,depth:6,height:4,color:0x536b89},
    {x:17,angle:-Math.PI/2-.1,width:5,depth:5,height:2.7,color:0x8c6555},
    {x:-4,angle:-Math.PI/2+.65,width:9,depth:5,height:3.2,color:0x687e62},
    {x:11,angle:-Math.PI/2+.75,width:6,depth:4,height:1.5,color:0xb18a54},
    {x:-13,angle:.3,width:7,depth:5,height:3,color:0x4f777c},
    {x:4,angle:2.5,width:10,depth:5,height:4,color:0x536b89}
  ];
  function boxPoint(p, box, phase) {
    const a=box.angle+phase, c=Math.cos(a), s=Math.sin(a);
    return [p[0]-box.x,-p[1]*s+p[2]*c,radius-p[1]*c-p[2]*s];
  }
  function boxWorld(p, box, phase, vector=false) {
    const a=box.angle+phase,c=Math.cos(a),s=Math.sin(a), radial=vector?-p[2]:radius-p[2];
    return [p[0]+(vector?0:box.x),radial*c-p[1]*s,radial*s+p[1]*c];
  }
  function collideStructures(body, previous, phase, dt, omega, boxes) {
    for(const box of boxes) {
      const a=boxPoint(previous,box,phase-omega*dt), b=boxPoint(body.p,box,phase);
      const lo=[-box.width/2-.3,-box.depth/2-.3,-1.8], hi=[box.width/2+.3,box.depth/2+.3,box.height];
      if(b[2]>=box.height&&b[2]<=box.height+1e-5&&b[0]>=lo[0]&&b[0]<=hi[0]&&b[1]>=lo[1]&&b[1]<=hi[1]) {
        const n=boxWorld([0,0,1],box,phase,true),p=body.p;
        const relative=[body.v[0],body.v[1]+omega*p[2],body.v[2]-omega*p[1]];
        if(relative.reduce((sum,v,i)=>sum+v*n[i],0)<=1e-6){body.grounded=true;continue;}
      }
      let enter=0,leave=1,axis=-1,sign=0,miss=false;
      for(let i=0;i<3;i++) {
        const d=b[i]-a[i];
        if(Math.abs(d)<1e-12){if(a[i]<lo[i]||a[i]>hi[i])miss=true;continue;}
        let near=(lo[i]-a[i])/d,far=(hi[i]-a[i])/d,n=-1;
        if(near>far){[near,far]=[far,near];n=1;}
        if(near>=enter){enter=near;axis=i;sign=n;}
        leave=Math.min(leave,far);
      }
      if(miss||axis<0||enter>leave||enter<0||enter>1)continue;
      const hit=a.map((v,i)=>v+(b[i]-v)*enter);hit[axis]+=sign*1e-7;
      const normal=[0,0,0];normal[axis]=sign;
      const n=boxWorld(normal,box,phase,true), p=boxWorld(hit,box,phase);
      const wall=[0,-omega*p[2],omega*p[1]], relative=body.v.map((v,i)=>v-wall[i]);
      const into=relative.reduce((v,x,i)=>v+x*n[i],0);
      body.p=p;
      if(into<0)body.v=body.v.map((v,i)=>v-into*n[i]);
      if(axis===2&&sign===1){body.grounded=true;body.impact=Math.max(body.impact,-into);}
    }
  }
  function create(x = 0, angle = -Math.PI / 2, omega = 2 * Math.PI / 38) {
    const y = radius * Math.cos(angle), z = radius * Math.sin(angle);
    return {p: [x, y, z], v: [0, -omega * z, omega * y], grounded: true, impact: 0};
  }
  function step(body, dt, omega, axial = 0, around = 0, jump = false, phase = 0, boxes = []) {
    const previous=body.p.slice();
    const p = body.p, v = body.v;
    let r = Math.hypot(p[1], p[2]), ny = p[1] / r, nz = p[2] / r;
    if (body.grounded) {
      // Friction/muscular acceleration acts only while touching the rotating wall.
      const tangent = -nz * v[1] + ny * v[2];
      const change = Math.max(-18 * dt, Math.min(18 * dt, omega * r + around - tangent));
      v[1] -= nz * change; v[2] += ny * change;
      v[0] += Math.max(-18 * dt, Math.min(18 * dt, axial - v[0]));
      if (jump) { v[1] -= ny * 4; v[2] -= nz * 4; body.grounded = false; }
    }
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
    r = Math.hypot(p[1], p[2]); ny = p[1] / r; nz = p[2] / r;
    body.grounded = false; body.impact = 0;
    if (r >= radius) {
      const outward = v[1] * ny + v[2] * nz;
      body.impact = Math.max(0, outward);
      p[1] = ny * radius; p[2] = nz * radius;
      if (outward > 0) { v[1] -= ny * outward; v[2] -= nz * outward; }
      body.grounded = true;
    }
    if (Math.abs(p[0]) > halfLength) {
      p[0] = Math.sign(p[0]) * halfLength;
      if (p[0] * v[0] > 0) v[0] *= -.15;
    }
    collideStructures(body,previous,phase,dt,omega,boxes);
  }
  const api = {radius, halfLength, structures, boxPoint, boxWorld, create, step};
  if (typeof module !== 'undefined') module.exports = api;
  else (root.Driftworks = root.Driftworks || {}).habPhysics = api;
})(typeof window === 'undefined' ? globalThis : window);
