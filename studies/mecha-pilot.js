import * as THREE from 'three';
// Isolated arcade handling probe. No production combat/session state is changed.
export function createMechaPilot({stage,camera,controls,getModels,navigation,doc}){
 const $=id=>doc.getElementById(id),keys=new Set();let active=false,yaw=0,pitch=0,home=null,root=null,bodyYaw=0;
 const reticle=doc.createElement('div');reticle.textContent='+';reticle.style.cssText='position:absolute;left:50%;top:50%;color:#a9e9ef;font:24px monospace;pointer-events:none;display:none';stage.append(reticle);
 const clear=()=>keys.clear();const keydown=e=>{if(!active)return;if(e.code==='Escape'){stop();return;}if(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}};
 const keyup=e=>keys.delete(e.code);const mouse=e=>{if(!active||doc.pointerLockElement!==stage)return;yaw-=e.movementX*.002;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.002,-.55,.55);};
 function stop(){if(!active)return;active=false;clear();reticle.style.display='none';if(doc.pointerLockElement===stage)doc.exitPointerLock();if(root&&home){root.position.copy(home.position);root.quaternion.copy(home.rotation);camera.fov=home.fov;camera.updateProjectionMatrix();}controls.enabled=true;navigation.reset();$('pilot-mode').textContent='Pilot mecha · chest view';$('pilot-status').textContent='Inspection mode';$('fit').click();}
 $('pilot-mode').onclick=()=>{if(active){stop();return;}if(getModels().length!==1){$('design').value='1';$('design').dispatchEvent(new Event('change'));}root=getModels()[0];home={position:root.position.clone(),rotation:root.quaternion.clone(),fov:camera.fov};yaw=Math.PI;pitch=0;bodyYaw=Math.PI;root.rotation.y=bodyYaw;root.position.z=14;active=true;clear();navigation.reset();controls.enabled=false;camera.fov=70;camera.updateProjectionMatrix();reticle.style.display='block';$('motion').value='';$('arm-ik').checked=true;$('pilot-mode').textContent='Exit piloting';stage.requestPointerLock?.()?.catch(stop);};
 doc.addEventListener('keydown',keydown);doc.addEventListener('keyup',keyup);doc.addEventListener('mousemove',mouse);window.addEventListener('blur',clear);doc.addEventListener('visibilitychange',clear);
 const lock=()=>{if(active&&doc.pointerLockElement!==stage)stop();};doc.addEventListener('pointerlockchange',lock);
 return {get active(){return active;},update(dt){if(!active)return;if(getModels()[0]!==root){stop();return;}
 const diff=THREE.MathUtils.euclideanModulo(yaw-bodyYaw+Math.PI,Math.PI*2)-Math.PI;bodyYaw+=THREE.MathUtils.clamp(diff,-dt*1.5,dt*1.5);root.rotation.y=bodyYaw;
 const x=Number(keys.has('KeyA'))-Number(keys.has('KeyD')),z=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),y=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
 const move=new THREE.Vector3(x,y,z);if(move.lengthSq()>0)move.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw).multiplyScalar(10*dt);root.position.add(move);root.position.x=THREE.MathUtils.clamp(root.position.x,-30,36);root.position.z=THREE.MathUtils.clamp(root.position.z,-24,20);root.position.y=THREE.MathUtils.clamp(root.position.y,home.position.y,home.position.y+8);
 $('gun-yaw').value=String(THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(yaw-bodyYaw),-40,40));$('gun-pitch').value=String(THREE.MathUtils.radToDeg(pitch));root.updateMatrixWorld(true);
 // Torso front faces +Z, so chest view looks along +Z, away from the hull.
 const eye=root.userData.upper.localToWorld(new THREE.Vector3(0,1.45,1.55));camera.position.copy(eye);camera.up.set(0,1,0);const forward=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));camera.lookAt(eye.clone().add(forward));
 $('pilot-status').textContent='WASD strafe · Q down / E up · mouse aim · Esc exit · 10 m/s limit · hangar movement probe, no combat';window.mechaPilotState={active,position:root.position.toArray(),yaw,pitch};
 },dispose(){stop();doc.removeEventListener('keydown',keydown);doc.removeEventListener('keyup',keyup);doc.removeEventListener('mousemove',mouse);doc.removeEventListener('pointerlockchange',lock);window.removeEventListener('blur',clear);doc.removeEventListener('visibilitychange',clear);}};
}
