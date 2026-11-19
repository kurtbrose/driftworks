import * as THREE from 'three';
import {GLTFLoader} from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
const down=new THREE.Vector3(0,-1,0),position=o=>o.getWorldPosition(new THREE.Vector3());
// Aim a rigid segment in world space, then express it in its parent's frame.
function pointSegment(node,direction){const parent=node.parent.getWorldQuaternion(new THREE.Quaternion()).invert();node.quaternion.copy(parent.multiply(new THREE.Quaternion().setFromUnitVectors(down,direction.clone().normalize())));node.updateWorldMatrix(false,true);}
export function solveArm(limb,target,pole){
 const shoulder=position(limb.arm),a=position(limb.elbow).distanceTo(shoulder),b=position(limb.wrist).distanceTo(position(limb.elbow));
 const delta=target.clone().sub(shoulder),requested=delta.length(),distance=THREE.MathUtils.clamp(requested,Math.abs(a-b)+.001,a+b-.001),axis=delta.normalize();
 const bend=pole.clone().sub(shoulder);bend.addScaledVector(axis,-bend.dot(axis));if(bend.lengthSq()<1e-8)bend.set(1,0,0).addScaledVector(axis,-axis.x);bend.normalize();
 const along=(a*a-b*b+distance*distance)/(2*distance),out=Math.sqrt(Math.max(0,a*a-along*along));
 const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(bend,out),end=shoulder.clone().addScaledVector(axis,distance);
 pointSegment(limb.arm,elbow.sub(shoulder));pointSegment(limb.elbow,end.sub(position(limb.elbow)));
 return {error:position(limb.wrist).distanceTo(target),reachable:requested<a+b&&requested>Math.abs(a-b)};
}
export async function createMechaMotion(doc){
 const $=id=>doc.getElementById(id);let source,mixer,action,previous='',loadError='';
 try{const asset=await new GLTFLoader().loadAsync('../assets/characters/quaternius-astronaut/original/Astronaut%20by%20Quaternius%20-%203hC2i0CTuO.glb');source=asset.scene;mixer=new THREE.AnimationMixer(source);
 source.updateMatrixWorld(true);source.userData.footBind={};for(const side of ['L','R'])source.userData.footBind[side]=source.getObjectByName('Foot'+side).getWorldQuaternion(new THREE.Quaternion()).invert();
 for(const clip of asset.animations.filter(c=>/\|(Idle_Gun|Gun_Shoot|HitRecieve|Interact|Wave|Walk)$/.test(c.name))){const name=clip.name.split('|').pop();const option=new Option(name.replaceAll('_',' '),clip.name);$('motion').append(option);}source.userData.clips=asset.animations;$('motion').value='CharacterArmature|Idle_Gun';
 }catch(e){loadError=e.message;$('motion-status').textContent='Animation source failed: '+loadError;}
 let paused=false;$('motion-pause').onclick=()=>{paused=!paused;$('motion-pause').textContent=paused?'Resume motion':'Pause motion';};
 function direction(a,b){return position(source.getObjectByName(b.replaceAll('.',''))).sub(position(source.getObjectByName(a.replaceAll('.','')))).normalize();}
 function retarget(root){const {upper,limbs}=root.userData;upper.updateWorldMatrix(true,true);
 // Copy bone directions, not raw local quaternions: the astronaut has a different rest rig.
 for(const limb of limbs){const side=limb.s===1?'R':'L';for(const [node,a,b] of [[limb.thigh,'UpperLeg.','LowerLeg.'],[limb.knee,'LowerLeg.','Foot.'],[limb.arm,'UpperArm.','LowerArm.'],[limb.elbow,'LowerArm.','Wrist.']]){
 const d=direction(a+side,b+side);d.applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));pointSegment(node,d);}
 const delta=source.getObjectByName('Foot'+side).getWorldQuaternion(new THREE.Quaternion()).multiply(source.userData.footBind[side]);
 limb.ankle.quaternion.copy(limb.ankle.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(root.getWorldQuaternion(new THREE.Quaternion())).multiply(delta));limb.ankle.updateWorldMatrix(false,true);}
 }
 return {update(models,dt){
 const clip=$('motion').value,ik=$('arm-ik').checked;if(mixer){if(clip!==previous){mixer.stopAllAction();action=source.userData.clips.find(c=>c.name===clip);if(action)mixer.clipAction(action).reset().play();previous=clip;}mixer.update(paused?0:dt*Number($('motion-speed').value));source.updateMatrixWorld(true);}
 let error=0,reachable=true;
 for(const root of models){const data=root.userData;
 if(!data.rest){data.rest=data.limbs.flatMap(l=>[l.arm,l.elbow,l.thigh,l.knee,l.ankle]).map(node=>({node,q:node.quaternion.clone()}));data.weapon=data.limbs.find(l=>l.weapon).weapon;data.gunParent=data.weapon.parent;data.gunPosition=data.weapon.position.clone();data.gunQuaternion=data.weapon.quaternion.clone();}
 data.rest.forEach(({node,q})=>node.quaternion.copy(q));root.updateMatrixWorld(true);
 if(clip&&source)retarget(root);
 if(clip.endsWith('|Walk')){if(data.walkBaseY===undefined)data.walkBaseY=root.position.y;root.position.y=data.walkBaseY;root.updateMatrixWorld(true);let low=Infinity;for(const limb of data.limbs)low=Math.min(low,new THREE.Box3().setFromObject(limb.foot).min.y);root.position.y+=.03-low;root.updateMatrixWorld(true);}else if(data.walkBaseY!==undefined){root.position.y=data.walkBaseY;delete data.walkBaseY;root.updateMatrixWorld(true);}
 const gun=data.weapon;
 if(ik){if(gun.parent!==data.upper)data.upper.add(gun);const yaw=THREE.MathUtils.degToRad(Number($('gun-yaw').value)),pitch=THREE.MathUtils.degToRad(Number($('gun-pitch').value));gun.position.set(.2,window.mechaPilot?.active?0:-.6,window.mechaPilot?.active?1.5:1.2);gun.rotation.set(-pitch,yaw,0,'YXZ');root.updateMatrixWorld(true);
 for(const limb of data.limbs){const target=gun.localToWorld(new THREE.Vector3(limb.s===1?0:-.35,0,limb.s===1?0:.5));const pole=data.upper.localToWorld(new THREE.Vector3(limb.s*4,-2.4,.2));const result=solveArm(limb,target,pole);error=Math.max(error,result.error);reachable&&=result.reachable;
 // Keep both rigid hand blocks aligned with their grips.
 limb.wrist.quaternion.copy(limb.wrist.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(gun.getWorldQuaternion(new THREE.Quaternion())));}
 }else{if(gun.parent!==data.gunParent)data.gunParent.add(gun);gun.position.copy(data.gunPosition);gun.quaternion.copy(data.gunQuaternion);}
 }
 $('motion-status').textContent=loadError?'Source load failed: '+loadError:(clip?'Borrowed astronaut clip · root translation suppressed':'Static pose')+(ik?' · arm IK '+(reachable?'tracking':'reach limited')+' · grip error '+error.toFixed(3)+' m':'');
 window.mechaMotion={clip,ik,error,reachable,paused,source};
 },dispose(){mixer?.stopAllAction();mixer?.uncacheRoot(source);source?.traverse(n=>{n.geometry?.dispose();if(n.material){for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();}});}};
}
