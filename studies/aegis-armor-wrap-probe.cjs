'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={window:{}};for(const file of ['assets/ships/aegis-kit/flight-rig.js','studies/aegis-armor-wrap-data.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),ctx);
const asset=ctx.window.Driftworks.aegisFlightAsset,records=ctx.window.AegisArmorWrapData.records,groups=new Map();let added=0,oldArea=0,newArea=0,joins=0,nose=0;
function area(v,stride){let a=0;for(let i=0;i<v.length;i+=stride*3){const p=v.slice(i,i+3),b=v.slice(i+stride,i+stride+3).map((x,k)=>x-p[k]),c=v.slice(i+stride*2,i+stride*2+3).map((x,k)=>x-p[k]);a+=Math.hypot(b[1]*c[2]-b[2]*c[1],b[2]*c[0]-b[0]*c[2],b[0]*c[1]-b[1]*c[0])/2;}return a;}
for(const r of records){const b=r.batch>=0?asset.batches[r.batch]:asset.turrets[r.turret].batches[r.part],old=b.vertices.slice(r.start,r.start+r.length),a=area(old,6),next=area(r.vertices,8);assert(Math.abs(a-next)<Math.max(.001,a*1e-5),'surface area preserved');oldArea+=a;newArea+=next;added+=r.added;if(r.batch>=0&&old[0]<-400)nose++;
 for(let k=0;k<3;k++){const values=old.filter((v,i)=>i%6===k),newValues=r.vertices.filter((v,i)=>i%8===k);assert(Math.abs(Math.min(...values)-Math.min(...newValues))<2e-6);assert(Math.abs(Math.max(...values)-Math.max(...newValues))<2e-6);}
 const seen=new Map();for(let i=0;i<r.vertices.length;i+=8){const p=r.vertices.slice(i,i+8);assert(p.every(Number.isFinite));assert(p[6]>=0&&p[6]<=1&&p[7]>=0&&p[7]<=1);assert(Math.abs(Math.hypot(...p.slice(3,6))-1)<1e-4);if(Math.abs(p[3])>.8||p[6]>.5)continue;const key=p.slice(0,3).join(','),uv=seen.get(key);if(uv){assert(Math.abs(uv[0]-p[6])<2e-6);const dv=Math.abs(uv[1]-p[7]);assert(dv<2e-6||Math.abs(dv-1000/1024)<2e-6,'shared contour vertex has continuous UVs except hidden belt join');joins++;}else seen.set(key,p.slice(6,8));}
 const key=r.batch>=0?'s'+r.batch:'t'+r.turret+':'+r.part;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
}
for(const list of groups.values()){
 let end=0;
 for(const r of list.sort((a,b)=>a.start-b.start)){
  assert(r.start>=end,'ranges do not overlap');
  end=r.start+r.length;
 }
}
console.log(JSON.stringify({meshes:records.length,addedTriangles:added,oldArea,newArea,verifiedSharedVertices:joins,noseMeshes:nose}));
