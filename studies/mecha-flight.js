import * as THREE from 'three';
import {createMechaBlockout} from './mecha-model.js?v=e573dc5d891e';
import {solveArm} from './mecha-motion.js?v=546c569ff16f';
function asset(){const root=createMechaBlockout(1,{cockpit:'torso',pose:'float'}),data=root.userData;root.scale.setScalar(12.8/data.neutralHeight);const gun=data.limbs.find(l=>l.weapon).weapon;data.upper.add(gun);gun.position.set(.2,.65,2);gun.rotation.set(0,0,0);root.updateMatrixWorld(true);const eye=data.upper.localToWorld(new THREE.Vector3(0,1.45,-.2));return {root,data,gun,eye};}
function pose(a,direction){a.gun.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);a.root.updateMatrixWorld(true);for(const limb of a.data.limbs){solveArm(limb,a.gun.localToWorld(new THREE.Vector3(limb.s===1?0:-.35,0,limb.s===1?0:.5)),a.data.upper.localToWorld(new THREE.Vector3(limb.s*4,-2.4,.2)));limb.wrist.quaternion.copy(limb.wrist.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(a.gun.quaternion));}a.root.updateMatrixWorld(true);}
function bake(a,full){const groups=new Map(),meshes=[],moving=new Set();const forearms=full==='forearms';for(const l of a.data.limbs)(forearms?l.elbow:l.arm).traverse(n=>{if(n.isMesh)moving.add(n);});a.gun.traverse(n=>{if(n.isMesh)moving.add(n);});if(full&&!forearms)a.root.traverse(n=>{if(n.isMesh&&n.visible&&(full!=='body'||!moving.has(n)))meshes.push(n);});else meshes.push(...moving);
 for(const mesh of new Set(meshes)){
  const {material,geometry}=mesh,key=material.uuid;
  const texture=material.map?.image;
  if(!groups.has(key)){
   const color=texture?material.color.clone().convertLinearToSRGB():material.color;
   groups.set(key,{key,vertices:[],color:color.toArray(),texture,stride:texture?8:6});
  }
  const out=groups.get(key).vertices;
  const {position,normal,uv}=geometry.attributes,index=geometry.index;
  const normalMatrix=new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const v=new THREE.Vector3(),d=new THREE.Vector3();
  for(let i=0;i<(index?index.count:position.count);i++){
   const order=Math.floor(i/3)*3+[0,2,1][i%3],k=index?index.getX(order):order;
   v.fromBufferAttribute(position,k).applyMatrix4(mesh.matrixWorld).sub(a.eye);
   d.fromBufferAttribute(normal,k).applyMatrix3(normalMatrix).normalize();
   out.push(v.x,v.z,v.y,d.x,d.z,d.y);
   if(texture)out.push(uv.getX(k),uv.getY(k));
  }
 }
 return [...groups.values()].map(g=>({...g,vertices:new Float32Array(g.vertices)}));}
function combine(parts){const groups=new Map();for(const p of parts){if(!groups.has(p.key))groups.set(p.key,{color:p.color,texture:p.texture,stride:p.stride,arrays:[],length:0});const g=groups.get(p.key);g.arrays.push(p.vertices);g.length+=p.vertices.length;}return [...groups.values()].map(g=>{const v=new Float32Array(g.length);let offset=0;for(const a of g.arrays){v.set(a,offset);offset+=a.length;}return {vertices:v,color:g.color,texture:g.texture,stride:g.stride};});}
function place(local,p,U){const basis=new Float32Array([p.right[0],p.right[1],p.right[2],-p.back[0],-p.back[1],-p.back[2],p.up[0],p.up[1],p.up[2]]);return local.map(g=>({vertices:g.vertices,color:g.color,texture:g.texture,stride:g.stride,staticGeometry:true,origin:p.eye,scale:1/U,basis,region:p.region||0}));}
function walkSetup(a){const rest=a.data.limbs.map(l=>({thigh:l.thigh.quaternion.clone(),knee:l.knee.quaternion.clone(),ankle:l.ankle.quaternion.clone()}));for(const l of a.data.limbs){l.thigh.quaternion.identity();l.knee.quaternion.identity();l.ankle.quaternion.identity();}a.root.updateMatrixWorld(true);const feet=a.data.limbs.map(l=>l.ankle.getWorldPosition(new THREE.Vector3())),ground=Math.min(...a.data.limbs.map(l=>new THREE.Box3().setFromObject(l.foot).min.y))+.22;for(let i=0;i<rest.length;i++){const l=a.data.limbs[i];l.thigh.quaternion.copy(rest[i].thigh);l.knee.quaternion.copy(rest[i].knee);l.ankle.quaternion.copy(rest[i].ankle);}a.root.updateMatrixWorld(true);return {rest,feet,ground,height:a.eye.y-ground,blend:0,key:'',local:[]};}
function walkingBody(a,walk,state,time){const grip=state.hullGrip,attached=grip?.phase==='attached',hop=grip?.hopTime,body=state.mechaBody,aim=state.back.map(v=>-v),dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0),yaw=body?Math.atan2(dot(aim,body.right),-dot(aim,body.back)):0,pitch=body?Math.asin(Math.max(-1,Math.min(1,dot(aim,body.up)))):attached?grip.pitch:0,aimPitch=Math.round(pitch*40)/40,aimYaw=Math.round(yaw*40)/40,strafe=attached?0:Math.round(state.ramp[0]/3)*.2,key=(attached?'walk-'+Math.floor(grip.distance*4)+'-'+(grip.speed>0)+(grip.speed===0&&walk.blend>0?'-'+Math.floor(time*10):''):grip?'launch-'+Math.floor(grip.launchTime*20):'air')+'-'+aimPitch+'-'+aimYaw+'-'+strafe+'-'+(hop===undefined?'':Math.floor(hop*24));if(walk.key!==key){walk.key=key;walk.blend=attached?Math.min(1,walk.blend+(grip.speed>0?.35:-.5)):grip?walk.blend:0;walk.blend=Math.max(0,walk.blend);for(let i=0;i<a.data.limbs.length;i++){const l=a.data.limbs[i],rest=walk.rest[i];l.thigh.quaternion.copy(rest.thigh);l.knee.quaternion.copy(rest.knee);l.ankle.quaternion.copy(rest.ankle);if(attached||grip){const foot=walk.feet[i].clone(),cycle=((grip.distance/4+i*.5)%1+1)%1,swing=cycle<.5,z=swing?-1+cycle*4:3-cycle*4;foot.z+=z*walk.blend;foot.y+=.22+(grip.footHeights?.[i]||0)+(swing?Math.sin(cycle*Math.PI*2)*.55*walk.blend:0);a.root.updateMatrixWorld(true);solveArm({arm:l.thigh,elbow:l.knee,wrist:l.ankle},foot,new THREE.Vector3(l.s*2,4,8));l.ankle.quaternion.copy(l.ankle.parent.getWorldQuaternion(new THREE.Quaternion()).invert());if(grip.phase==='launching'||hop!==undefined){const blend=hop===undefined?1-Math.max(0,grip.launchTime/.45):Math.sin(Math.PI*Math.min(1,hop/.9));l.thigh.quaternion.slerp(rest.thigh,blend);l.knee.quaternion.slerp(rest.knee,blend);l.ankle.quaternion.slerp(rest.ankle,blend);}}}const stride=grip?Math.sin(grip.distance*Math.PI):0;
        a.gun.position.set(.2-.30*strafe+.8*Math.sin(aimYaw),.65+.33*stride*walk.blend+.6*Math.sin(aimPitch),2);
        pose(a,new THREE.Vector3(Math.sin(aimYaw)*Math.cos(aimPitch),Math.sin(aimPitch),Math.cos(aimYaw)*Math.cos(aimPitch)));
        walk.local=bake(a,true);
        // Frame the exterior assembly through the window without putting
        // the pilot eye inside the near shoulder or weapon housing.
        walk.arms=bake(a,'forearms').map(batch=>{
            const vertices=batch.vertices;
            for(let i=0;i<vertices.length;i+=batch.stride){
                vertices[i]+=1.35;
                vertices[i+1]+=3.8;
                vertices[i+2]-=.5;
            }
            return batch;
        });}let p=body?{...state,...body}:state;if(grip&&!body){const n=state.right.map((v,i)=>state.up[i]*Math.cos(grip.pitch)-state.back[i]*Math.sin(grip.pitch));if(grip.phase==='launching'){const blend=Math.max(0,Math.min(1,1-grip.launchTime/.45));for(let i=0;i<3;i++)n[i]=n[i]*(1-blend)+state.up[i]*blend;}const length=Math.hypot(...n);for(let i=0;i<3;i++)n[i]/=length;const back=[state.right[1]*n[2]-state.right[2]*n[1],state.right[2]*n[0]-state.right[0]*n[2],state.right[0]*n[1]-state.right[1]*n[0]];p={...state,up:n,back};}return {local:walk.local,arms:walk.arms,pose:p};}
const deckOutline=[[-220,-24],[-175,-24],[-175,-12],[-140,-12],[-140,12],[-175,12],[-175,24],[-220,24]];
const deckVertices=(()=>{const v=[];for(let i=0;i<deckOutline.length;i++){const a=deckOutline[i],b=deckOutline[(i+1)%deckOutline.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),x=-(b[1]-a[1])/length*.09,y=(b[0]-a[0])/length*.09,points=[[a[0]+x,a[1]+y],[b[0]+x,b[1]+y],[b[0]-x,b[1]-y],[a[0]-x,a[1]-y]];for(const k of [0,1,2,0,2,3])v.push(points[k][0],points[k][1],39.6,0,0,1);}return new Float32Array(v);})();
// Cockpit geometry is in metres relative to the pilot eye. Keep the
// center and lower sightline clear when aiming down at the deck.
function cockpitBatches(){
    const root=new THREE.Group(),gun=new THREE.Group();
    const frame=new THREE.MeshBasicMaterial({color:0x354750});
    const trim=new THREE.MeshBasicMaterial({color:0x748b93});
    function panel(x,y,z,width,height,depth,material,roll=0){
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);
        mesh.position.set(x,y,z);
        mesh.rotation.z=roll;
        root.add(mesh);
    }
    panel(0,-.49,1.15,1.8,.16,.31,frame);
    panel(0,-.41,1.22,1.40,.035,.08,trim);
    for(const side of [-1,1]){
        panel(side*.72,-.25,1.2,.095,.52,.12,frame,side*-.32);
        panel(side*.62,-.38,1.18,.20,.055,.10,trim);
    }
    root.scale.setScalar(3);
    root.updateMatrixWorld(true);
    return bake({root,data:{limbs:[]},gun,eye:new THREE.Vector3()},true);
}
// NPC articulated buffers are prepared at 10 Hz, not rebuilt at render cadence.
export function createMechaFlight(DW){const own=asset();pose(own,new THREE.Vector3(0,0,1));const muzzle=own.gun.localToWorld(new THREE.Vector3(0,0,3.5)).sub(own.eye);DW.arcade.mechaProfile.mechaMuzzle=[muzzle.x,muzzle.z,muzzle.y];DW.arcade.mechaProfile.mechaGunLength=3.5*own.root.scale.x;const cache=new Map(),walk=walkSetup(own),cockpit=cockpitBatches();
 return {eyeHeight:walk.height,deckBatches(frame){const c=Math.cos(frame.heading),s=Math.sin(frame.heading);return [{vertices:deckVertices,color:[.95,.62,.1],finish:7,staticGeometry:true,origin:frame.position,scale:1/DW.sim.METERS_PER_UNIT,basis:new Float32Array([c,s,0,-s,c,0,0,0,1])}];},bodyBatches(view){const data=walkingBody(own,walk,view.state,view.world.elapsedSeconds);return place(data.local,data.pose,DW.sim.METERS_PER_UNIT);},muzzle:DW.arcade.mechaProfile.mechaMuzzle,batches(view){
     const data=walkingBody(own,walk,view.state,view.world.elapsedSeconds);
     return place(cockpit,view.state,DW.sim.METERS_PER_UNIT)
         .concat(place(data.arms,view.state,DW.sim.METERS_PER_UNIT));
 },npcBatches(view){const result=[],live=new Set();for(const craft of view.combat.enemies){if(!craft.mechaDefender||craft.hp<=0)continue;live.add(craft.id);let entry=cache.get(craft.id);if(!entry){const model=asset();entry={asset:model,body:bake(model,'body'),at:-Infinity,local:[]};cache.set(craft.id,entry);}if(view.combat.time-entry.at>=.1||view.combat.time<entry.at){const p=craft.pose,aim=craft.mechaAim||p,f=aim.back.map(v=>-v),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);pose(entry.asset,new THREE.Vector3(dot(f,p.right),dot(f,p.up),-dot(f,p.back)).normalize());entry.local=combine(entry.body.concat(bake(entry.asset,false)));entry.at=view.combat.time;}result.push(...place(entry.local,craft.pose,DW.sim.METERS_PER_UNIT));}for(const [id] of cache)if(!live.has(id))cache.delete(id);return result;}};
}
