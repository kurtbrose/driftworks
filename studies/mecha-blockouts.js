import * as THREE from 'three';
import {OrbitControls} from '../vendor/three/examples/jsm/controls/OrbitControls.js';
import {createMechaMotion} from './mecha-motion.js?v=546c569ff16f';
import {createMechaHangar} from './mecha-hangar.js?v=1c357ee14227';
import {createMechaPilot} from './mecha-pilot.js?v=2f6ed5a0ffe4';
const $=id=>document.getElementById(id),stage=$('stage');
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));stage.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color('#101820');
const camera=new THREE.PerspectiveCamera(36,1,.1,2000),controls=new OrbitControls(camera,renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd4e8ff,0x544c40,2));const sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(20,40,30);scene.add(sun);
const rim=new THREE.DirectionalLight(0x80baff,1.5);rim.position.set(-30,10,-20);scene.add(rim);
const grid=new THREE.GridHelper(160,160,0x47616d,0x22323c);scene.add(grid);const content=new THREE.Group();scene.add(content);
const mats={armor:new THREE.MeshStandardMaterial({color:0xd8dce0,roughness:.65,metalness:.3}),dark:new THREE.MeshStandardMaterial({color:0x28343e,roughness:.6,metalness:.55}),metal:new THREE.MeshStandardMaterial({color:0x6d7b85,roughness:.4,metalness:.7}),red:new THREE.MeshStandardMaterial({color:0xb23b32,roughness:.6}),glass:new THREE.MeshStandardMaterial({color:0x123b4c,metalness:.5,roughness:.23,transparent:true,opacity:.38,depthWrite:false}),glow:new THREE.MeshStandardMaterial({color:0x8be6ff,emissive:0x279ac0,emissiveIntensity:1.2}),pilot:new THREE.MeshStandardMaterial({color:0xf3ae43,roughness:.8,transparent:true,opacity:.8,depthTest:false})};
// Shared chamfered housing: broad planes and clipped corners, not detail greebles.
const housingGeometry=(()=>{const shape=new THREE.Shape(),p=[[-.36,-.5],[.36,-.5],[.5,-.36],[.5,.36],[.36,.5],[-.36,.5],[-.5,.36],[-.5,-.36]];p.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const g=new THREE.ExtrudeGeometry(shape,{depth:.8,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.06,bevelThickness:.1});g.translate(0,0,-.4);return g;})();
const boxGeometry=new THREE.BoxGeometry(1,1,1),jointGeometry=new THREE.CylinderGeometry(.5,.5,1,12),pilotGeometry=new THREE.CapsuleGeometry(.325,.6,4,8);
const shoulderGeometries=[new THREE.SphereGeometry(1,8,5,0,Math.PI*2,0,Math.PI*.66),new THREE.CylinderGeometry(.28,.65,1,5),new THREE.ConeGeometry(.65,1,4)];
// Octagonal cross-sections form a tapered aerospace hull, with no rectangular chest face.
function torsoHull(rings){const positions=[],outline=[[-1,-.55],[-.55,-1],[.55,-1],[1,-.55],[1,.55],[.55,1],[-.55,1],[-1,.55]];
 const ring=([y,width,depth,z])=>outline.map(([x,d])=>[x*width,y,d*depth+z]);const rows=rings.map(ring);
 const tri=(a,b,c)=>positions.push(...a,...b,...c);
 for(let r=0;r<rows.length-1;r++)for(let i=0;i<8;i++){const j=(i+1)%8;tri(rows[r][i],rows[r+1][i],rows[r+1][j]);tri(rows[r][i],rows[r+1][j],rows[r][j]);}
 for(let i=1;i<7;i++){tri(rows[0][0],rows[0][i+1],rows[0][i]);const last=rows.at(-1);tri(last[0],last[i],last[i+1]);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();return g;}
const torsoGeometries=[torsoHull([[-.65,.8,.65,0],[.4,1.7,1.15,.1],[1.65,1.8,1.05,.05],[2.65,1.0,.65,-.1]]),torsoHull([[-.7,.6,.6,0],[.6,1.35,1.15,.35],[1.7,1.65,.9,.1],[2.6,.75,.6,-.2]]),torsoHull([[-.6,.45,.45,0],[.6,.65,.65,-.15],[1.7,.85,.6,-.2],[2.5,.55,.45,-.3]])];
function part(parent,pos,size,material='armor',chamfer=true){const m=new THREE.Mesh(chamfer?housingGeometry:boxGeometry,mats[material]);m.position.set(...pos);m.scale.set(...size);parent.add(m);return m;}
function group(parent,pos){const g=new THREE.Group();g.position.set(...pos);parent.add(g);return g;}
function joint(parent,pos,radius,width,axis='x'){const m=new THREE.Mesh(jointGeometry,mats.metal);m.position.set(...pos);m.scale.set(radius*2,width,radius*2);if(axis==='x')m.rotation.z=Math.PI/2;parent.add(m);return m;}
function nozzle(parent,pos,size){part(parent,pos,size,'dark');part(parent,[pos[0],pos[1],pos[2]+size[2]*.51],[size[0]*.65,size[1]*.65,.08],'glow',false);}
const descriptions=[
 'A · Bastion: broad armor, compact limbs, twin backpack engines. Heavy defensive silhouette.',
 'B · Kestrel: tapered chest, shoulder pods and deep calf engine housings. Closest to the aerospace reference.',
 'C · Needle: narrow exposed core, long limbs, tall equipment spars and long gun. Closest to the third reference.'
];
function build(index){
 const root=new THREE.Group(),upper=group(root,[0,10,0]),slim=index===2,w=index===0?1.18:slim?.76:1,limbs=[];
 part(root,[0,8.2,0],[2.7*w,1.5,2.0],'dark');joint(root,[0,9.1,0],.8,.8,'y');
 const core=new THREE.Mesh(torsoGeometries[index],mats[slim?'dark':'armor']);upper.add(core);
 // Separate swept breast plates leave the central hull and waist visible.
 for(const s of [-1,1]){const plate=part(upper,[s*(slim?.95:1.2),1.45,slim?.35:.75],[slim?.55:.75,slim?2.0:1.65,.55]);plate.rotation.z=s*-.45;plate.rotation.y=s*.32;
 const marking=part(upper,[s*(slim?.98:1.28),1.65,slim?.67:1.08],[.15,.65,.07],'red',false);marking.rotation.z=s*-.45;}
 const spine=part(upper,[0,-.45,-.2],[.7,1.4,.8],'metal');spine.rotation.x=.12;
 const head=group(upper,[0,3.25,0]);
 const headCockpit=$('cockpit').value==='head';
 part(head,[0,headCockpit?.35:.15,0],headCockpit?[1.95,2.05,2.05]:[1.05,.95,1.15]);
 part(head,[0,headCockpit?.5:.23,headCockpit?1.05:.6],headCockpit?[1.48,1.1,.12]:[.8,.17,.1],headCockpit?'glass':'glow',false);
 part(head,[0,headCockpit?1.05:.65,0],[.18,.4,1.3],'red',false);
 const pilot=new THREE.Mesh(pilotGeometry,mats.pilot);pilot.position.set(0,headCockpit?3.55:1.45,headCockpit?.05:.25);pilot.renderOrder=3;upper.add(pilot);pilot.visible=$('pilot').checked;
 if(!headCockpit)part(upper,[0,1.5,1.25],[1.55,1.3,.15],'glass',false);
 // Twin main engines and shoulder maneuvering pods.
 for(const s of [-1,1]){
  part(upper,[s*1.3*w,1.4,-1.65],[1.3,3.2,1.55],'dark');nozzle(upper,[s*1.3*w,.8,-2.2],[1.05,1.4,.6]);
  if(index>0){const spar=part(upper,[s*(slim?2.15:2.55),slim?4.0:2.1,-1.2],[slim?.8:.9,slim?5.8:2.5,.85]);spar.rotation.z=s*(slim?-.12:.15);part(upper,[s*2.2,3.1,-1.15],[.7,.25,.9],'red',false);}
  const shoulder=group(upper,[s*(2.5*w),2,0]);joint(shoulder,[0,0,0],.65,.9);
  // A rounded armor cowl, B swept engine fairing, C narrow blade plate.
  // Leave the shoulder bearing and upper-arm actuator visible below the shell.
  const shell=new THREE.Mesh(shoulderGeometries[index],mats.armor);
  shell.position.set(s*.4,.25,-.2);
  shell.scale.set(...(index===0?[1.25,.9,1.3]:index===1?[1.7,2.1,1.9]:[1.0,2.1,.85]));
  shell.rotation.z=s*(index===0?-.3:index===1?-.55:-.75);shell.rotation.x=index===0?-.15:.3;shoulder.add(shell);
  const actuator=part(shoulder,[s*.15,-.65,-.2],[.35,1.25,.4],'metal');actuator.rotation.z=s*.2;
  const arm=group(shoulder,[s*.2,-.7,0]);part(arm,[0,-1.1,0],[.85,2.0,.9],'dark');
  const elbow=group(arm,[0,-2.2,0]);joint(elbow,[0,0,0],.45,.9);part(elbow,[0,-1.1,0],[1.15,2.0,1.25]);const wrist=group(elbow,[0,-2.25,0]);part(wrist,[0,0,0],[.8,.65,.85],'dark');let weapon;
  const thigh=group(root,[s*1.15*w,7.9,0]);joint(thigh,[0,0,0],.6,1);
  part(thigh,[0,-1.45,0],[slim?.85:1.45,2.6,slim?1.0:1.65]);part(thigh,[s*.65,-.6,.1],[.45,1.6,1.6],'red');
  const knee=group(thigh,[0,-3.1,0]);joint(knee,[0,0,0],.48,1);part(knee,[0,-.1,.6],[1.25,.9,.7]);
  part(knee,[0,-1.65,-.15],[slim?.95:1.7,3.0,slim?1.05:2.15]);
  nozzle(knee,[0,-1.6,-(slim?.9:1.4)],[slim?.65:1.1,1.8,.65]);
  const ankle=group(knee,[0,-3.3,.5]);joint(ankle,[0,.2,-.2],.25,.65);const foot=part(ankle,[0,0,0],[slim?.8:1.4,.6,slim?1.65:2.3]);
  if(s===1){const gun=group(elbow,[0,-2.1,.65]);weapon=gun;gun.rotation.x=Math.PI/2;part(gun,[0,0,1.3],[.6,.8,slim?5.8:3.8],'dark');part(gun,[0,.15,.7],[.8,.5,1.8]);part(gun,[0,0,slim?4.3:3.35],[.3,.35,.3],'metal',false);if(slim){gun.rotation.x=.9;gun.position.y=-1.6;}}
  limbs.push({s,thigh,knee,ankle,foot,arm,elbow,wrist,weapon});
 }
 root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(root);const neutralHeight=bounds.max.y-bounds.min.y;
 if($('pose').value==='float')for(const {s,thigh,knee,arm,elbow} of limbs){thigh.rotation.x=s===1?-.3:.2;thigh.rotation.z=s*.1;knee.rotation.x=.4;arm.rotation.x=s===1?-1.05:-.2;elbow.rotation.x=-.35;}
 upper.rotation.y=THREE.MathUtils.degToRad(Number($('aim').value));root.userData={upper,pilot,index,neutralHeight,baseY:bounds.min.y,limbs};
 // Normalize the neutral source envelope to the selected height. Pose never changes scale.
 return root;
}
// Enclosed triangle volume per component. Summing components is an approximation:
// overlapping armor contributes twice, but empty silhouette space contributes nothing.
function solidVolume(object){let volume=0;object.updateMatrixWorld(true);object.traverse(mesh=>{if(!mesh.isMesh||mesh.material===mats.pilot||mesh.material===mats.glass)return;const p=mesh.geometry.attributes.position,idx=mesh.geometry.index;let sum=0;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<(idx?idx.count:p.count);i+=3){a.fromBufferAttribute(p,idx?idx.getX(i):i);b.fromBufferAttribute(p,idx?idx.getX(i+1):i+1);c.fromBufferAttribute(p,idx?idx.getX(i+2):i+2);sum+=a.dot(b.cross(c))/6;}volume+=Math.abs(sum*mesh.matrixWorld.determinant());});return volume;}
let models=[],fighter;const ships=[];
function rebuild(){for(const m of models)content.remove(m);models=[];const selection=$('design').value,indices=selection==='all'?[0,1,2]:[Number(selection)],height=Number($('height').value);
 const referenceVolume=ships.reduce((sum,s)=>sum+solidVolume(s),0)/Math.max(1,ships.length);
 // Flight meshes use -Z forward here; their unrotated Z extent becomes nose-up height.
 fighter.geometry.computeBoundingBox();const fighterHeight=fighter.geometry.boundingBox.max.z-fighter.geometry.boundingBox.min.z;
 indices.forEach((i,j)=>{const m=build(i);const scale=$('sizing').value==='parity'?fighterHeight/m.userData.neutralHeight:$('sizing').value==='volume'?Math.cbrt(referenceVolume/solidVolume(m)):height/m.userData.neutralHeight;m.scale.setScalar(scale);m.userData.pilot.scale.setScalar(1/scale);m.userData.estimatedVolume=referenceVolume;m.position.x=selection==='all'?(j-1)*12:0;m.position.y=-m.userData.baseY*scale+.1;content.add(m);models.push(m);});
 const context=$('context').value;
 ships.forEach((ship,i)=>{ship.visible=$('fighter').checked&&(context==='group'||i===0);const positions=selection==='all'?[[-12,5,-15],[0,5,-15],[12,5,-15]]:[[-14,5,0],[14,5,0],[28,5,0]];ship.position.set(...positions[i]);ship.rotation.set(0,[-.25,.55,-.6][i],0);
 if(context==='vertical'&&i===0){ship.rotation.set(Math.PI/2,0,0);ship.position.set(selection==='all'?24:9,0,0);ship.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(ship);ship.position.y=.1-bounds.min.y;}});
 $('height').disabled=$('sizing').value!=='height';$('heightValue').value=$('sizing').value!=='height'?models.map(m=>(m.userData.neutralHeight*m.scale.y).toFixed(1)).join(' / ')+' m':height+' m';$('aimValue').value=$('aim').value+'°';$('notes').textContent=(selection==='all'?descriptions.join('\n\n'):descriptions[Number(selection)])+($('sizing').value==='parity'?' Neutral height matches the nose-up Challenger. Single-design views place ships at the same depth for scale comparison.':$('sizing').value==='volume'?' Approximate solid volume matched to the mean of the three fighters; component overlaps are counted.':'');
 $('status').textContent='Original blockouts · '+(selection==='all'?'A / B / C':String.fromCharCode(65+Number(selection)))+' · '+$('cockpit').selectedOptions[0].text;
 window.mechaBlockouts={models,fighter,ships,renderer,scene,camera};
}
let view='perspective';function fit(){navigation.reset();content.updateMatrixWorld(true);const b=new THREE.Box3();for(const o of content.children)if(o.visible)b.expandByObject(o);const center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3()),radius=Math.max(size.x,size.y,size.z)*.5,distance=radius/Math.sin(camera.fov*Math.PI/360)*1.18;const dir={perspective:[.25,.12,1],front:[0,.04,1],side:[1,.04,0],rear:[0,.08,-1]}[view];camera.position.copy(center).add(new THREE.Vector3(...dir).normalize().multiplyScalar(distance));controls.target.copy(center);controls.update();}
const navigation=window.Driftworks.modelViewer.create(stage,{
 worldUp:[0,1,0],pose(){camera.updateMatrixWorld();const e=camera.matrixWorld.elements;return {eye:camera.position.toArray(),right:[e[0],e[1],e[2]],up:[e[4],e[5],e[6]],back:[e[8],e[9],e[10]],distance:camera.position.distanceTo(controls.target),focal:1/Math.tan(camera.fov*Math.PI/360)};},
 fly(p){controls.enabled=false;camera.position.fromArray(p.eye);camera.up.fromArray(p.up);camera.lookAt(new THREE.Vector3(...p.eye).sub(new THREE.Vector3(...p.back)));},
 orbit(p,target){controls.enabled=true;camera.up.set(0,1,0);camera.position.fromArray(p.eye);controls.target.fromArray(target);controls.update();},
 pick(eye,direction){return new THREE.Raycaster(new THREE.Vector3(...eye),new THREE.Vector3(...direction)).intersectObject(content,true)[0]?.point.toArray()||null;}
});
renderer.domElement.addEventListener('pointerdown',e=>{controls.mouseButtons.LEFT=navigation.gesture(e,false)==='pan'?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;},true);
new ResizeObserver(()=>{renderer.setSize(stage.clientWidth,stage.clientHeight);camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();}).observe(stage);
for(const id of ['design','height','cockpit','pose','fighter','context','sizing'])$(id).onchange=()=>{rebuild();fit();};$('pilot').onchange=()=>models.forEach(m=>m.userData.pilot.visible=$('pilot').checked);
$('aim').oninput=()=>{models.forEach(m=>m.userData.upper.rotation.y=THREE.MathUtils.degToRad(Number($('aim').value)));$('aimValue').value=$('aim').value+'°';};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;fit();});$('fit').onclick=fit;
try{for(const name of ['Challenger','Spitfire','Zenith']){const source=window.Driftworks.shipPacks[0].models.find(m=>m.name===name),v=source.texturedVertices,p=[],n=[],uv=[];for(let i=0;i<v.length;i+=8){p.push(v[i],v[i+2],-v[i+1]);n.push(v[i+3],v[i+5],-v[i+4]);uv.push(v[i+6],v[i+7]);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const t=await new THREE.TextureLoader().loadAsync('../assets/ships/quaternius-ultimate-spaceships/'+source.texture);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;const ship=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:t,roughness:.7}));ship.name=source.name;ships.push(ship);content.add(ship);}fighter=ships[0];rebuild();fit();}catch(e){$('status').textContent='Ship references failed: '+e.message;console.error(e);}
const hangarScene=await createMechaHangar(scene);grid.visible=false;window.mechaHangar=hangarScene;
$('hangar').onchange=()=>{hangarScene.setVisible($('hangar').checked);grid.visible=!$('hangar').checked;};
$('crew-view').onclick=()=>{navigation.reset();camera.position.set(5,6,26);controls.target.set(0,4,0);controls.update();};
const motion=await createMechaMotion(document);let lastFrame=performance.now();
const pilot=createMechaPilot({stage,camera,controls,getModels:()=>models,navigation,doc:document});window.mechaPilot=pilot;
$('walk-review').onclick=()=>{$('motion').value='CharacterArmature|Walk';$('motion-speed').value='0.5';$('arm-ik').checked=false;view='side';fit();};
renderer.setAnimationLoop(now=>{const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;motion.update(models,dt);pilot.update(dt);if(!pilot.active&&!navigation.isFlying())controls.update();renderer.render(scene,camera);});window.addEventListener('pagehide',()=>{pilot.dispose();navigation.dispose();motion.dispose();renderer.setAnimationLoop(null);renderer.dispose();},{once:true});
