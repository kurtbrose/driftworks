import * as THREE from 'three';
import {GLTFLoader} from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
export async function createMechaHangar(scene){
 const hangar=new THREE.Group(),crew=new THREE.Group();hangar.name='Capital ship hangar study';crew.name='Suited scale crew · 1.8 m';scene.add(hangar,crew);
 const box=new THREE.BoxGeometry(1,1,1),steel=new THREE.MeshStandardMaterial({color:0x45515d,roughness:.8}),dark=new THREE.MeshStandardMaterial({color:0x202c37,roughness:.85}),stripe=new THREE.MeshStandardMaterial({color:0xd5a64b,roughness:.8}),lamp=new THREE.MeshBasicMaterial({color:0xb8dbe9});
 function part(pos,size,material){const m=new THREE.Mesh(box,material);m.position.set(...pos);m.scale.set(...size);hangar.add(m);return m;}
 const loader=new THREE.TextureLoader();const deck=await loader.loadAsync('../assets/ships/aegis-kit/hangar-v1/deck.png');deck.colorSpace=THREE.SRGBColorSpace;deck.wrapS=deck.wrapT=THREE.RepeatWrapping;deck.repeat.set(3,2);
 part([4,-.2,-3],[82,.4,58],new THREE.MeshStandardMaterial({map:deck,color:0x8d9aa3,roughness:.9}));
 // Open launch mouth faces +Z. Roof ribs and a high roof keep the orbit view usable.
 part([4,11,-32],[82,22,1],dark);part([-37,11,-3],[1,22,58],dark);part([45,11,-3],[1,22,58],dark);
 part([4,23,-12],[82,1,40],dark);
 for(const x of [-34,-18,-2,14,30,43]){part([x,11,-31.2],[.6,22,1],steel);part([x,22,-12],[.6,1,40],steel);part([x,21.3,-12],[.2,.12,28],lamp);}
 for(const x of [-29,-13,3,19,35]){part([x,.015,-3],[.12,.025,40],stripe);part([x+5,.02,13],[9,.025,.15],stripe);}
 // Repeated static crew are skinned once at the source pose, then instanced.
 const gltf=await new GLTFLoader().loadAsync('../assets/characters/quaternius-astronaut/original/Astronaut%20by%20Quaternius%20-%203hC2i0CTuO.glb');
 const actor=gltf.scene,mixer=new THREE.AnimationMixer(actor),idle=gltf.animations.find(c=>c.name.endsWith('|Idle_Neutral'));if(idle){mixer.clipAction(idle).play();mixer.update(.1);}actor.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(actor),scale=1.8/(bounds.max.y-bounds.min.y);
 const places=[[-4,0,4,.2],[4,0,5,-.4],[-12,0,5,1.1],[13,0,5,-.6],[25,0,5,-1.0],[7,0,-9,.5]],dummy=new THREE.Object3D();
 actor.traverse(mesh=>{if(!mesh.isMesh)return;const geometry=mesh.geometry.clone(),p=geometry.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(mesh.isSkinnedMesh)mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);v.y-=bounds.min.y;v.multiplyScalar(scale);p.setXYZ(i,v.x,v.y,v.z);}geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const batch=new THREE.InstancedMesh(geometry,mesh.material,places.length);for(let i=0;i<places.length;i++){const [x,y,z,yaw]=places[i];dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);}batch.computeBoundingSphere();crew.add(batch);});
 mixer.stopAllAction();mixer.uncacheRoot(actor);
 return {hangar,crew,crewHeight:1.8,crewCount:places.length,setVisible(value){hangar.visible=value;crew.visible=value;}};
}
