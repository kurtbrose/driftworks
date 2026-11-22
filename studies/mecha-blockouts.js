import * as THREE from 'three';
import {createMechaBlockout,descriptions} from './mecha-model.js?v=77b091a2c1b8';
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
// Enclosed triangle volume per component. Summing components is an approximation:
// overlapping armor contributes twice, but empty silhouette space contributes nothing.
function solidVolume(object){let volume=0;object.updateMatrixWorld(true);object.traverse(mesh=>{if(!mesh.isMesh||mesh.material.transparent||mesh.userData.surfaceMark)return;const p=mesh.geometry.attributes.position,idx=mesh.geometry.index;let sum=0;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<(idx?idx.count:p.count);i+=3){a.fromBufferAttribute(p,idx?idx.getX(i):i);b.fromBufferAttribute(p,idx?idx.getX(i+1):i+1);c.fromBufferAttribute(p,idx?idx.getX(i+2):i+2);sum+=a.dot(b.cross(c))/6;}volume+=Math.abs(sum*mesh.matrixWorld.determinant());});return volume;}
let models=[],fighter;const ships=[];
function rebuild(){for(const m of models)content.remove(m);models=[];const selection=$('design').value,indices=selection==='all'?[0,1,2]:[Number(selection)],height=Number($('height').value);
 const referenceVolume=ships.reduce((sum,s)=>sum+solidVolume(s),0)/Math.max(1,ships.length);
 // Flight meshes use -Z forward here; their unrotated Z extent becomes nose-up height.
 fighter.geometry.computeBoundingBox();const fighterHeight=fighter.geometry.boundingBox.max.z-fighter.geometry.boundingBox.min.z;
 indices.forEach((i,j)=>{const m=createMechaBlockout(i,{cockpit:$('cockpit').value,pilot:$('pilot').checked,pose:$('pose').value,aim:Number($('aim').value)});const scale=$('sizing').value==='parity'?fighterHeight/m.userData.neutralHeight:$('sizing').value==='volume'?Math.cbrt(referenceVolume/solidVolume(m)):height/m.userData.neutralHeight;m.scale.setScalar(scale);m.userData.pilot.scale.setScalar(1/scale);m.userData.estimatedVolume=referenceVolume;m.position.x=selection==='all'?(j-1)*12:0;m.position.y=-m.userData.baseY*scale+.1;content.add(m);models.push(m);});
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
