import * as THREE from 'three';
import {createMechaBlockout} from './mecha-model.js?v=5ef4b45062fb';
import {solveArm} from './mecha-motion.js?v=546c569ff16f';
// The same articulated asset as the hangar study, exported through flight batches.
export function createMechaFlight(DW){
 const root=createMechaBlockout(1,{cockpit:'torso',pose:'float'}),data=root.userData;
 root.scale.setScalar(12.8/data.neutralHeight);const gun=data.limbs.find(l=>l.weapon).weapon;data.upper.add(gun);gun.position.set(.2,.65,2.0);gun.rotation.set(0,0,0);root.updateMatrixWorld(true);
 for(const limb of data.limbs){solveArm(limb,gun.localToWorld(new THREE.Vector3(limb.s===1?0:-.35,0,limb.s===1?0:.5)),data.upper.localToWorld(new THREE.Vector3(limb.s*4,-2.4,.2)));limb.wrist.quaternion.copy(limb.wrist.parent.getWorldQuaternion(new THREE.Quaternion()).invert());}
 root.updateMatrixWorld(true);const eye=data.upper.localToWorld(new THREE.Vector3(0,1.45,-.2)),muzzle=gun.localToWorld(new THREE.Vector3(0,0,3.5)).sub(eye);
 DW.arcade.mechaProfile.mechaMuzzle=[muzzle.x,muzzle.z,muzzle.y];
 const groups=new Map(),meshes=[];for(const l of data.limbs)l.arm.traverse(n=>{if(n.isMesh)meshes.push(n);});gun.traverse(n=>{if(n.isMesh)meshes.push(n);});
 const seen=new Set();for(const mesh of meshes){if(seen.has(mesh))continue;seen.add(mesh);const material=mesh.material,key=material.uuid;if(!groups.has(key))groups.set(key,{vertices:[],color:material.color.toArray()});const out=groups.get(key).vertices,p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal,index=mesh.geometry.index,normal=new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld),v=new THREE.Vector3(),d=new THREE.Vector3();
 for(let i=0;i<(index?index.count:p.count);i++){const order=Math.floor(i/3)*3+[0,2,1][i%3],k=index?index.getX(order):order;v.fromBufferAttribute(p,k).applyMatrix4(mesh.matrixWorld).sub(eye);d.fromBufferAttribute(n,k).applyMatrix3(normal).normalize();out.push(v.x,v.z,v.y,d.x,d.z,d.y);}}
 const local=[...groups.values()].map(g=>({...g,vertices:new Float32Array(g.vertices)}));
 return {muzzle:DW.arcade.mechaProfile.mechaMuzzle,batches(view){const p=view.state,U=DW.sim.METERS_PER_UNIT;return local.map(g=>{const v=new Float32Array(g.vertices.length);for(let i=0;i<v.length;i+=6)for(let a=0;a<3;a++){v[i+a]=p.eye[a]+(p.right[a]*g.vertices[i]-p.back[a]*g.vertices[i+1]+p.up[a]*g.vertices[i+2])/U;v[i+3+a]=p.right[a]*g.vertices[i+3]-p.back[a]*g.vertices[i+4]+p.up[a]*g.vertices[i+5];}return {vertices:v,color:g.color,region:p.region||0};});}};
}
