import * as THREE from 'three';
// Painted hull plates, coated equipment and bare linkages share a small
// palette per frame. Flight's batch baker reads these same material colors.
const liveries = [
 {armor:0xb28545, panel:0x6f634b, shoulder:0x785436, accent:0xe9c66e, stencil:0xf4e5c3},
 {armor:0xc6d1cc, panel:0x657f85, shoulder:0xc94f27, accent:0xf07639, stencil:0xf1e4c4},
 {armor:0x65768e, panel:0x3c4c62, shoulder:0x42536a, accent:0xd8ca46, stencil:0xf4eac1},
];
const finishes = liveries.map(livery => {
 const painted = Object.fromEntries(Object.entries(livery).map(([name,color]) =>
  [name,new THREE.MeshStandardMaterial({color,roughness:.64,metalness:.16})]));
 return {
  ...painted,
  dark:new THREE.MeshStandardMaterial({color:0x253139,roughness:.7,metalness:.35}),
  metal:new THREE.MeshStandardMaterial({color:0x899797,roughness:.38,metalness:.62}),
  glass:new THREE.MeshStandardMaterial({color:0x123b4c,metalness:.5,roughness:.23,transparent:true,opacity:.38,depthWrite:false}),
  glow:new THREE.MeshStandardMaterial({color:0x8be6ff,emissive:0x279ac0,emissiveIntensity:1.2}),
  pilot:new THREE.MeshStandardMaterial({color:0xf3ae43,roughness:.8,transparent:true,opacity:.8,depthTest:false}),
 };
});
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
function group(parent,pos){const g=new THREE.Group();g.position.set(...pos);parent.add(g);return g;}

const stripe = new THREE.PlaneGeometry(1,1);
const panelShape = new THREE.Shape()
 .moveTo(-.5,-.32).lineTo(-.32,-.5).lineTo(.5,-.5).lineTo(.5,.32)
 .lineTo(.32,.5).lineTo(-.5,.5).closePath();
const panelFace = new THREE.ShapeGeometry(panelShape);
const digits = [
 ['111','101','101','101','111'],
 ['010','110','010','010','111'],
 ['111','001','111','100','111'],
 ['111','001','111','001','111'],
];
const serials = [1,2,3].map(number => {
 const shapes = [];
 for (const [digit,rows] of [digits[0],digits[number]].entries()) {
  rows.forEach((row,y) => {
   // Join consecutive pixels so the stencil has no internal raster seams.
   for (const run of row.matchAll(/1+/g)) {
    const x = digit * 4 + run.index - 3.5, top = 2.5 - y, end = x + run[0].length;
    shapes.push(new THREE.Shape().moveTo(x,top-1).lineTo(end,top-1)
     .lineTo(end,top).lineTo(x,top).closePath());
   }
  });
 }
 return new THREE.ShapeGeometry(shapes).scale(1/7,1/5,1);
});

// These marks sit flush against the chamfered housing's flat cap in
// part-local coordinates, so they follow articulation in either renderer.
function dress(housing,mats,{side=1,aft=false,serial,vents=false}={}){
 const face = group(housing,[0,0,aft?-.510:.510]);
 if(aft)face.rotation.y=Math.PI;
 function mark(geometry,material,x,y,w,h,offset=0){
  const mesh = new THREE.Mesh(geometry,mats[material]);
  mesh.position.set(x,y,offset);
  mesh.scale.set(w,h,1);
  mesh.userData.surfaceMark=true;
  face.add(mesh);
  return mesh;
 }
 mark(panelFace,'dark',0,0,.64,.76);
 const inset=mark(panelFace,'panel',0,0,.615,.735,.010);
 if(side<0)inset.rotation.z=Math.PI;
 mark(stripe,'accent',side*.315,.08,.076,.46,.020);
 if(vents){
  for(const y of [-.16,-.05,.06])mark(stripe,'dark',0,y,.39,.039,.020);
 }else if(serial!==undefined){
  mark(serials[serial],'stencil',0,.01,.36,.27,.020);
 }else{
  mark(stripe,'stencil',-side*.108,-.23,.18,.028,.020);
 }
}
export const descriptions=[
 'A · Bastion: broad armor, compact limbs, twin backpack engines. Heavy defensive silhouette.',
 'B · Kestrel: tapered chest, shoulder pods and deep calf engine housings. Closest to the aerospace reference.',
 'C · Needle: narrow exposed core, long limbs, tall equipment spars and long gun. Closest to the third reference.'
];
export function createMechaBlockout(index,options={}){
 const mats=finishes[index];
 function part(parent,pos,size,material='armor',chamfer=true){const m=new THREE.Mesh(chamfer?housingGeometry:boxGeometry,mats[material]);m.position.set(...pos);m.scale.set(...size);parent.add(m);return m;}
 function joint(parent,pos,radius,width,axis='x'){const m=new THREE.Mesh(jointGeometry,mats.metal);m.position.set(...pos);m.scale.set(radius*2,width,radius*2);if(axis==='x')m.rotation.z=Math.PI/2;parent.add(m);return m;}
 function nozzle(parent,pos,size){part(parent,pos,size,'dark');part(parent,[pos[0],pos[1],pos[2]+size[2]*.51],[size[0]*.65,size[1]*.65,.08],'glow',false);}
 const root=new THREE.Group(),upper=group(root,[0,10,0]),slim=index===2,w=index===0?1.18:slim?.76:1,limbs=[];
 part(root,[0,8.2,0],[2.7*w,1.5,2.0],'dark');joint(root,[0,9.1,0],.8,.8,'y');
 const core=new THREE.Mesh(torsoGeometries[index],mats[slim?'dark':'armor']);upper.add(core);
 // Separate swept breast plates leave the central hull and waist visible.
 for(const s of [-1,1]){const plate=part(upper,[s*(slim?.95:1.2),1.45,slim?.35:.75],[slim?.55:.75,slim?2.0:1.65,.55]);plate.rotation.z=s*-.45;plate.rotation.y=s*.32;
 dress(plate,mats,{side:s});}
 const spine=part(upper,[0,-.45,-.2],[.7,1.4,.8],'metal');spine.rotation.x=.12;
 const head=group(upper,[0,3.25,0]);
 const headCockpit=options.cockpit==='head';
 part(head,[0,headCockpit?.35:.15,0],headCockpit?[1.95,2.05,2.05]:[1.05,.95,1.15]);
 part(head,[0,headCockpit?.5:.23,headCockpit?1.05:.6],headCockpit?[1.48,1.1,.12]:[.8,.17,.1],headCockpit?'glass':'glow',false);
 part(head,[0,headCockpit?1.05:.65,0],[.18,.4,1.3],'accent',false);
 const pilot=new THREE.Mesh(pilotGeometry,mats.pilot);pilot.position.set(0,headCockpit?3.55:1.45,headCockpit?.05:.25);pilot.renderOrder=3;upper.add(pilot);pilot.visible=!!options.pilot;
 if(!headCockpit)part(upper,[0,1.5,1.25],[1.55,1.3,.15],'glass',false);
 // Twin main engines and shoulder maneuvering pods.
 for(const s of [-1,1]){
  const pack=part(upper,[s*1.3*w,1.4,-1.65],[1.3,3.2,1.55],'panel');
  dress(pack,mats,{side:s,aft:true,vents:true});nozzle(upper,[s*1.3*w,.8,-2.2],[1.05,1.4,.6]);
  if(index>0){const spar=part(upper,[s*(slim?2.15:2.55),slim?4.0:2.1,-1.2],[slim?.8:.9,slim?5.8:2.5,.85]);spar.rotation.z=s*(slim?-.12:.15);part(upper,[s*2.2,3.1,-1.15],[.7,.25,.9],'accent',false);}
  const shoulder=group(upper,[s*(2.5*w),2,0]);joint(shoulder,[0,0,0],.65,.9);
  // A rounded armor cowl, B swept engine fairing, C narrow blade plate.
  // Leave the shoulder bearing and upper-arm actuator visible below the shell.
  const shell=new THREE.Mesh(shoulderGeometries[index],mats.shoulder);
  shell.position.set(s*.4,.25,-.2);
  shell.scale.set(...(index===0?[1.25,.9,1.3]:index===1?[1.7,2.1,1.9]:[1.0,2.1,.85]));
  shell.rotation.z=s*(index===0?-.3:index===1?-.55:-.75);shell.rotation.x=index===0?-.15:.3;shoulder.add(shell);
  const actuator=part(shoulder,[s*.15,-.65,-.2],[.35,1.25,.4],'metal');actuator.rotation.z=s*.2;
  const arm=group(shoulder,[s*.2,-.7,0]);part(arm,[0,-1.1,0],[.85,2.0,.9],'dark');
  const elbow=group(arm,[0,-2.2,0]);joint(elbow,[0,0,0],.45,.9);const gauntlet=part(elbow,[0,-1.1,0],[1.15,2.0,1.25]);dress(gauntlet,mats,{side:s,vents:true});const wrist=group(elbow,[0,-2.25,0]);part(wrist,[0,0,0],[.8,.65,.85],'dark');let weapon;
  const thigh=group(root,[s*1.15*w,7.9,0]);joint(thigh,[0,0,0],.6,1);
  part(thigh,[0,-1.45,0],[slim?.85:1.45,2.6,slim?1.0:1.65]);part(thigh,[s*.65,-.6,.1],[.45,1.6,1.6],'panel');
  const knee=group(thigh,[0,-3.1,0]);joint(knee,[0,0,0],.48,1);const kneePlate=part(knee,[0,-.1,.6],[1.25,.9,.7]);dress(kneePlate,mats,{side:s,serial:s===1?index:undefined});
  const greave=part(knee,[0,-1.65,-.15],[slim?.95:1.7,3.0,slim?1.05:2.15]);
  dress(greave,mats,{side:s});
  nozzle(knee,[0,-1.6,-(slim?.9:1.4)],[slim?.65:1.1,1.8,.65]);
  const ankle=group(knee,[0,-3.3,.5]);joint(ankle,[0,.2,-.2],.25,.65);const foot=part(ankle,[0,0,0],[slim?.8:1.4,.6,slim?1.65:2.3],'panel');
  if(s===1){const gun=group(elbow,[0,-2.1,.65]);weapon=gun;gun.rotation.x=Math.PI/2;part(gun,[0,0,1.3],[.6,.8,slim?5.8:3.8],'dark');part(gun,[0,.15,.7],[.8,.5,1.8]);part(gun,[0,0,slim?4.3:3.35],[.3,.35,.3],'metal',false);if(slim){gun.rotation.x=.9;gun.position.y=-1.6;}}
  limbs.push({s,thigh,knee,ankle,foot,arm,elbow,wrist,weapon});
 }
 root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(root);const neutralHeight=bounds.max.y-bounds.min.y;
 if(options.pose==='float')for(const {s,thigh,knee,arm,elbow} of limbs){thigh.rotation.x=s===1?-.3:.2;thigh.rotation.z=s*.1;knee.rotation.x=.4;arm.rotation.x=s===1?-1.05:-.2;elbow.rotation.x=-.35;}
 upper.rotation.y=THREE.MathUtils.degToRad(Number(options.aim||0));root.userData={upper,pilot,index,neutralHeight,baseY:bounds.min.y,limbs};
 // Normalize the neutral source envelope to the selected height. Pose never changes scale.
 return root;
}
