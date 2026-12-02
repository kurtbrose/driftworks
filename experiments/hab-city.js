(async function(){
const threeSpecifier='three';
const THREE=/** @type {import('../src/hab-city-types').Three} */(/** @type {unknown} */(await import(threeSpecifier)));
const crewModule='../assets/characters/quaternius-astronaut/poses.js';await import(crewModule);
const assetUrl=/** @type {(value:string,base?:string)=>string} */ (window.Driftworks.assetUrl);
const DW=/** @type {Required<import('../src/types').DriftworksNamespace>&{habCitySim:typeof import('../src/hab-city-sim'),habCitySocial:typeof import('../src/hab-city-social'),habCamera:import('../src/hab-city-types').CameraControl,miningStudyCrew?:{bakeWalking?:()=>{vertices:number[];color:number[]}[][];poses:{standing:{vertices:number[];color:number[]}[]}|null}}} */(window.Driftworks);
const sim=DW.habCitySim,C=sim.config;
/** @param {string} id */
function $(id){const element=document.getElementById(id);if(!element)throw Error('Missing city control '+id);return /** @type {HTMLInputElement} */(element);}
const nation=window.HabitatNation.createNation({mode:'network'});
const socialByHab=sim.districts.map(d=>DW.habCitySocial.create(nation,sim.boxesFor(d.id),{hab:d.id}));
let social=socialByHab[0];
const state=sim.create(),cameraState=DW.habCamera.create(),scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.domElement.className='city-scene';document.body.prepend(renderer.domElement);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const camera=new THREE.PerspectiveCamera(72,1,.06,7000),sky=DW.flightSkybox.create(document.body,{style:7,fov:72,optics:false});await sky.ready;
scene.add(new THREE.AmbientLight(0xc7dce8,1.35));const sun=new THREE.DirectionalLight(0xffe7c5,2.6);sun.position.set(-50,60,180);scene.add(sun);
const city=new THREE.Group(),hub=new THREE.Group(),cabin=new THREE.Group();scene.add(city,hub,cabin);
/** @param {number|object} color @param {{side?:number;transparent?:boolean;opacity?:number;depthWrite?:boolean;metalness?:number}} [extra] */
const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...extra});
const materials={floor:mat(0xb5c4c5,{side:THREE.DoubleSide}),edge:mat(0x263f48),ivory:mat(0xe0dfcf),blue:mat(0x326677),terracotta:mat(0xb37255),gold:mat(0xb39b62),glass:mat(0x264653,{metalness:.2}),light:new THREE.MeshBasicMaterial({color:0xe0efcd}),green:mat(0x607c50),soil:mat(0x353b2e),foliage:mat(0x3c705d),leaf:mat(0x8aa66c),warm:new THREE.MeshBasicMaterial({color:0xffd69c}),bark:mat(0x72533d),water:new THREE.MeshStandardMaterial({color:0x398e91,roughness:.22,metalness:.35}),cool:new THREE.MeshBasicMaterial({color:0x9be1e8})};
const tile=document.createElement('canvas');tile.width=tile.height=128;const tileContext=tile.getContext('2d');if(!tileContext)throw Error('Tile canvas unavailable');tileContext.fillStyle='#d9e1dd';tileContext.fillRect(0,0,128,128);tileContext.strokeStyle='#c5cfcb';tileContext.lineWidth=1;tileContext.strokeRect(1,1,126,126);const tileTexture=new THREE.CanvasTexture(tile);tileTexture.wrapS=tileTexture.wrapT=THREE.RepeatWrapping;tileTexture.colorSpace=THREE.SRGBColorSpace;materials.floor.map=tileTexture;
const unitBox=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,8),crown=new THREE.SphereGeometry(1,10,7),pot=new THREE.CylinderGeometry(1,.8,1,12),dummy=new THREE.Object3D();
/** @type {Map<string,{material:import('../src/hab-city-types').Material;geometry:import('../src/hab-city-types').Geometry;matrices:import('../src/hab-city-types').Matrix[]}>} */
const batches=new Map();const plain=new THREE.Group(),instanced=new THREE.Group();city.add(plain,instanced);let batched=true;
/** @param {keyof typeof materials} material @param {number[]} position @param {number[]} scale @param {import('../src/hab-city-types').Quat} [quaternion] @param {import('../src/hab-city-types').Geometry} [geometry] */
function part(material,position,scale,quaternion=new THREE.Quaternion(),geometry=unitBox){
  const key=material+':'+geometry.uuid;if(!batches.has(key))batches.set(key,{material:materials[material],geometry,matrices:[]});dummy.position.fromArray(position);dummy.scale.fromArray(scale);dummy.quaternion.copy(quaternion);dummy.updateMatrix();const batch=batches.get(key);if(batch)batch.matrices.push(dummy.matrix.clone());
}
/** @param {number} a */
function radialFrame(a){return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1,0,0),new THREE.Vector3(0,-Math.sin(a),Math.cos(a)),new THREE.Vector3(0,-Math.cos(a),-Math.sin(a))));}
/** @param {number} deck @param {number} x @param {number} a @param {number} [h] */
function at(deck,x,a,h=0){return new THREE.Vector3(...sim.point(x,sim.deckRadius(deck),a)).addScaledVector(new THREE.Vector3(0,-Math.sin(a),Math.cos(a)),h).toArray();}
/** @param {number} deck @param {number} x @param {number} a @param {number[]} size @param {keyof typeof materials} material @param {number} [h] */
function boxOn(deck,x,a,size,material,h=size[1]/2){part(material,at(deck,x,a,h),size,radialFrame(a));}
/** @param {number[]} a @param {number[]} b @param {number} r @param {keyof typeof materials} [material] @param {import('../src/hab-city-types').Node} [parent] */
function tube(a,b,r,material='gold',parent=city){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av),mesh=new THREE.Mesh(cylinder,materials[material]);mesh.position.copy(av.add(bv).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());mesh.scale.set(r,d.length(),r);parent.add(mesh);return mesh;}
/** @param {number} deck @param {boolean} [landing] */
function floorGeometry(deck,landing=false){
  /** @type {number[]} */ const positions=[];
  /** @type {number[]} */ const normals=[];
  /** @type {number[]} */ const uvs=[];const r=sim.deckRadius(deck),xs=[-250,-153,-147,-110,110,250],segments=512;
  /** @param {number} x @param {number} a @param {number} radius @param {number} sign */
  function vertex(x,a,radius,sign){positions.push(x,radius*Math.sin(a),-radius*Math.cos(a));normals.push(0,-Math.sin(a)*sign,Math.cos(a)*sign);uvs.push(x/2,a*r/2);}
  for(let j=0;j<xs.length-1;j++)for(let i=0;i<segments;i++){
    const a=-Math.PI+i*2*Math.PI/segments,b=a+2*Math.PI/segments;
    const x=(xs[j]+xs[j+1])/2,t=(a+b)/2;
    if(landing?!sim.liftOpening(x,t):sim.hole(deck,x,t))continue;
    for(const [rr,sign] of [[r,1],[r+.25,-1]])for(const [x,t] of [[xs[j],a],[xs[j+1],a],[xs[j+1],b],[xs[j],a],[xs[j+1],b],[xs[j],b]])vertex(x,t,rr,sign);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.computeBoundingSphere();return geometry;
}
/** @type {import('../src/hab-city-types').Node[]} */ const landingHatches=[];
const landingMaterial=mat(0x4a7482,{side:THREE.DoubleSide});
for(let deck=0;deck<10;deck++){
  const floor=new THREE.Mesh(floorGeometry(deck),materials.floor);city.add(floor);
  const hatch=new THREE.Mesh(floorGeometry(deck,true),landingMaterial);city.add(hatch);landingHatches.push(hatch);
  // Continuous local route through each deck, with a separated tram strip.
  for(const a of [-.095,.095])boxOn(deck,0,a,[498,.035,.25],'gold',.025);
  // Fascia and luminous soffits articulate each gallery edge.
  if(deck>=4)for(const a of [-.089,.089]){
    boxOn(deck,0,a,[220,.27,.25],'blue',-.08);
    boxOn(deck,0,a,[218,.055,.16],'cool',-.24);
  }
  if(deck>4){
    for(const a of [-.088,.088]){boxOn(deck,0,a,[220,.08,.12],'ivory',1.1);for(let x=-108;x<=108;x+=12)boxOn(deck,x,a,[.08,1.1,.08],'edge');}
  }
}
const ceiling=new THREE.Mesh(new THREE.CylinderGeometry(200,200,500,512,1,true),materials.edge);ceiling.rotation.z=Math.PI/2;city.add(ceiling);
for(const b of sim.boxes){
  if(b.kind==='shop'||b.kind==='tie')continue;
  if(b.kind==='pond'){
    boxOn(b.deck,b.x,b.angle,[b.width,.28,b.depth],'edge',.14);
    boxOn(b.deck,b.x,b.angle,[b.width-.55,.06,b.depth-.55],'water',.32);
    for(const sign of [-1,1]){
      boxOn(b.deck,b.x,b.angle+sign*(b.depth/2-.12)/sim.deckRadius(b.deck),[b.width,.18,.26],'ivory',.38);
      boxOn(b.deck,b.x+sign*(b.width/2-.12),b.angle,[.26,.18,b.depth],'ivory',.38);
    }
    continue;
  }
  if(b.kind==='seat'||b.kind==='rail'){boxOn(b.deck,b.x,b.angle,[b.width,b.height,b.depth],b.kind==='seat'?'ivory':'gold');continue;}
  const color=b.kind==='planter'?'terracotta':(/** @type {('ivory'|'blue'|'terracotta')[]} */(['ivory','blue','terracotta']))[Math.abs(Math.round(b.x/40)+b.deck)%3];
  boxOn(b.deck,b.x,b.angle,[b.width,b.height,b.depth],color);
  if(b.kind==='planter'){
    boxOn(b.deck,b.x,b.angle,[b.width-.3,.12,b.depth-.3],'soil',b.height+.03);
    // Layered planting remains inside the existing solid planter footprint.
    for(let i=0;i<5;i++)part(i%2?'foliage':'leaf',at(b.deck,b.x+(i-2)*(b.width-.8)/5,b.angle,b.height+.3),[Math.min((b.width-.8)/10,.75),.6+(i%3)*.18,(b.depth-.6)/2],radialFrame(b.angle),cylinder);
    // Two small ornamental trees per planter, with low pots and branching crowns.
    for(const offset of [-2.7,2.7]){
      const x=b.x+offset;
      part('terracotta',at(b.deck,x,b.angle,.65),[1.05,1.3,1.05],radialFrame(b.angle),pot);
      part('soil',at(b.deck,x,b.angle,1.31),[.93,.04,.93],radialFrame(b.angle),cylinder);
      part('bark',at(b.deck,x,b.angle,2.3),[.13,2.5,.13],radialFrame(b.angle),cylinder);
      for(let i=0;i<5;i++){
        const t=i*2.4;
        part(i%2?'leaf':'foliage',at(b.deck,x+Math.cos(t)*.65,b.angle+Math.sin(t)*.65/sim.deckRadius(b.deck),3.6+(i%3)*.45),[1.15,1.2,1.05],radialFrame(b.angle),crown);
      }
    }
    continue;
  }
  // Facade glazing and doors use shared immutable box geometry.
  for(const sign of [-1,1]){
    const a=b.angle+sign*(b.depth/2+.04)/sim.deckRadius(b.deck);
    boxOn(b.deck,b.x,a,[b.width-1,1.6,.035],'glass',2.3);
    boxOn(b.deck,b.x+8,a,[1.5,2.4,.05],'edge',1.2);
    boxOn(b.deck,b.x-7,a,[4,.12,.07],'light',3.2);
    boxOn(b.deck,b.x,a,[b.width,.14,.18],'ivory',3.3);
    boxOn(b.deck,b.x,a,[b.width,.22,.15],'edge',.3);
    for(let offset=-b.width/2+2;offset<b.width/2-1;offset+=3){
      boxOn(b.deck,b.x+offset,a,[.075,1.7,.12],'ivory',2.3);
      if((Math.round(offset)+b.deck)%3===0)boxOn(b.deck,b.x+offset+1,a,[1.7,.55,.06],'warm',2.45);
    }
  }
}
// Public-facing shops frame the court, while wide axial paths remain unobstructed.
for(const x of [-80,-40,0,40,80])for(const sign of [-1,1]){
  boxOn(4,x,sign*.13,[28,4.1,8],sign<0?'blue':'terracotta');
  boxOn(4,x,sign*.112,[23,2.6,.08],'glass',1.9);
  boxOn(4,x,sign*.108,[28,.3,3],'ivory',3.8);
  boxOn(4,x,sign*.101,[26,.07,.08],'warm',3.62);
  boxOn(4,x,sign*.111,[27,.3,.12],'edge',.25);
  for(let offset=-10;offset<=10;offset+=5){
    boxOn(4,x+offset,sign*.111,[.12,2.7,.15],'ivory',1.9);
    boxOn(4,x+offset+1.8,sign*.1115,[2.5,.75,.05],'warm',2.1);
  }
}
// Radial ties cross the 50 m annulus; collars make the structural rhythm legible.
for(let x=-225;x<=225;x+=50)for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  tube(sim.point(x,250,a),sim.point(x,200,a),.12);
  for(let deck=0;deck<10;deck++)boxOn(deck,x,a,[.65,.22,.65],'edge',.11);
}
/** @type {import('../src/hab-city-types').Node[]} */ const signs=[];
/** @param {string} text @param {number[]} position @param {number} [width] @param {number} [height] @param {import('../src/hab-city-types').Node} [parent] */
function label(text,position,width=10,height=2,parent=city){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Sign canvas unavailable');const wayfinding=text.startsWith('ROTO-ELEVATOR'),lines=text.split('\n');ctx.fillStyle=wayfinding?'#f3c96b':'#132b34';ctx.fillRect(0,0,1024,256);ctx.fillStyle=wayfinding?'#11252b':'#d9e9df';ctx.font=lines.length>1?'700 48px system-ui':'600 62px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';lines.forEach((line,i)=>ctx.fillText(line,512,128+(i-(lines.length-1)/2)*68,960));
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));mesh.position.fromArray(position);const facing=parent===hub||position[0]<-100?1:-1;mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,facing,0),new THREE.Vector3(0,0,1),new THREE.Vector3(facing,0,0)));parent.add(mesh);signs.push(mesh);return mesh;
}
label('RESIDENTIAL COURT / ALL DECKS',[0,9,-224],24,3);
const tramSign=label('LOCAL TRAM / EAST GARDENS',[-40,-14,-226],12,1.5);
label('ROTO-ELEVATOR\nTURN AROUND / FOLLOW GOLD ARROWS',[-92,0,-223.8],8,1.7);
label('ROTO-ELEVATOR\nPRESS E / ALL DECKS + ZERO-G HUB',[-146,0,-226.5],12,2.2);
// A continuous floor route skirts the central structural tie instead of pointing through it.
boxOn(4,-126,.014,[43,.035,.45],'gold',.035);
boxOn(4,-105,.007,[.45,.035,3.2],'gold',.035);
boxOn(4,-146,.007,[.45,.035,3.2],'gold',.035);
for(const x of [-113,-121,-129,-137]){
  const positions=[...at(4,x-1,.014,.06),...at(4,x+.8,.011,.06),...at(4,x+.8,.017,.06)];
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));city.add(new THREE.Mesh(geometry,materials.gold));
}
for(const a of [-.016,.016])boxOn(4,-148,a,[.35,4.5,.35],'gold');
boxOn(4,-148,0,[.4,.3,7.7],'gold',4.5);
for(let d=0;d<10;d++){
  const text=d<4?'BASEMENT '+(4-d):d===4?'GROUND / COURT':'GALLERY +'+(d-4);
  const sign=label(text,[-140,0,-sim.deckRadius(d)+3.9],5,.7);
}
// Flush pavement inlays break up the long court without obstructing circulation.
for(const a of [-.055,.055]){
  boxOn(4,0,a,[218,.025,1.5],'ivory',.018);
  for(let x=-100;x<=100;x+=20)boxOn(4,x,a,[2,.035,.12],'warm',.04);
}
const shaftMaterial=new THREE.MeshStandardMaterial({color:0x7aafa9,transparent:true,opacity:.12,side:THREE.DoubleSide,depthWrite:false});
for(const x of [-250,250]){const cap=new THREE.Mesh(new THREE.RingGeometry(200,250,256),shaftMaterial);cap.rotation.y=Math.PI/2;cap.position.x=x;city.add(cap);}
const shaft=new THREE.Mesh(new THREE.BoxGeometry(5.8,5.8,244),shaftMaterial);shaft.position.set(-150,0,-126);city.add(shaft);
for(const y of [-2.9,2.9])for(const x of [-152.9,-147.1])tube([x,y,-250],[x,y,-8],.08,'ivory');
// Axial covered walkway leads from the lift to the coaxial rotary transfer.
const axial=new THREE.Mesh(new THREE.CylinderGeometry(10,10,130,32,1,true),shaftMaterial);axial.rotation.z=Math.PI/2;axial.position.x=-210;city.add(axial);
boxOn(4,-150,0,[5,.2,5],'gold',.1);
const liftCar=new THREE.Group();city.add(liftCar);
// Cabin kits use Z-up locally, real window apertures, and separate sliding door leaves.
const transportGlass=new THREE.MeshStandardMaterial({color:0x92cad7,roughness:.18,metalness:.1,transparent:true,opacity:.23,side:THREE.DoubleSide,depthWrite:false});
/** @param {import('../src/hab-city-types').Node} parent @param {number[]} size @param {number[]} p @param {import('../src/hab-city-types').Material} material */
function cabinPanel(parent,size,p,material){const mesh=new THREE.Mesh(unitBox,material);mesh.scale.fromArray(size);mesh.position.fromArray(p);parent.add(mesh);return mesh;}
/** @param {import('../src/hab-city-types').Node} parent @param {number} length @param {number} width @param {number} height @param {boolean} sideDoors */
function encloseCabin(parent,length,width,height,sideDoors){
  cabinPanel(parent,[length,width,.2],[0,0,0],materials.blue);
  cabinPanel(parent,[length+.12,width+.12,.2],[0,0,height],materials.ivory);
  cabinPanel(parent,[length-.5,.12,.05],[0,0,height-.17],materials.warm);
  // Both side walls: opaque sill/header, framed clear windows, and a central entry.
  for(const sign of [-1,1]){
    const y=sign*width/2,door=sideDoors?2.4:0;
    for(const xsign of [-1,1]){
      const span=(length-door)/2,centre=xsign*(door/2+span/2);
      cabinPanel(parent,[span,.12,.65],[centre,y,.42],materials.blue);
      cabinPanel(parent,[span,.12,.28],[centre,y,height-.24],materials.ivory);
      const bays=Math.max(1,Math.ceil(span/2.5));
      for(let i=0;i<bays;i++){
        const x=centre-span/2+(i+.5)*span/bays;
        cabinPanel(parent,[span/bays-.1,.035,height-1.1],[x,y,(height+.5)/2],transportGlass);
        cabinPanel(parent,[.08,.15,height-.8],[x-span/bays/2,y,(height+.6)/2],materials.edge);
      }
      cabinPanel(parent,[.1,.18,height],[xsign*length/2,y,height/2],materials.ivory);
    }
    if(sideDoors)for(const leaf of [-1,1]){
      const slider=new THREE.Group();slider.name='slide-x:'+leaf;parent.add(slider);
      cabinPanel(slider,[1.17,.14,height-.12],[leaf*.6,y,height/2],materials.blue);
      cabinPanel(slider,[.94,.16,height-1.05],[leaf*.6,y,(height+.45)/2],transportGlass);
      // The aperture is transparent glazing rather than a painted window on an opaque slab.
      slider.children[0].scale.z=.55;slider.children[0].position.z=.35;
      cabinPanel(slider,[1.17,.14,.25],[leaf*.6,y,height-.2],materials.ivory);
      cabinPanel(slider,[.07,.17,height-.1],[leaf*1.17,y,height/2],materials.edge);
    }
  }
  for(const sign of [-1,1]){
    const x=sign*length/2,endDoor=!sideDoors&&sign===1,opening=endDoor?Math.min(2.4,width-.4):0;
    if(!endDoor){
      cabinPanel(parent,[.14,width,.65],[x,0,.42],materials.blue);
      cabinPanel(parent,[.035,width-.25,height-1.1],[x,0,(height+.5)/2],transportGlass);
    }else{
      for(const leaf of [-1,1]){
        const slider=new THREE.Group();slider.name='slide-y:'+leaf;parent.add(slider);
        cabinPanel(slider,[.14,opening/2-.02,.65],[x,leaf*opening/4,.42],materials.blue);
        cabinPanel(slider,[.035,opening/2-.1,height-1.1],[x,leaf*opening/4,(height+.5)/2],transportGlass);
        cabinPanel(slider,[.15,.08,height],[x,leaf*opening/2,height/2],materials.edge);
      }
      for(const leaf of [-1,1])cabinPanel(parent,[.14,(width-opening)/2,height],[x,leaf*(opening/2+(width-opening)/4),height/2],materials.ivory);
    }
    cabinPanel(parent,[.15,width,.28],[x,0,height-.24],materials.ivory);
  }
  // Interior hardware stays within the shell and leaves the central aisle clear.
  for(const sign of [-1,1]){
    cabinPanel(parent,[Math.min(length-1,3),.35,.25],[sideDoors?length/2-2:0,sign*(width/2-.35),.55],materials.ivory);
    tube([-length/2+.5,sign*(width/2-.25),1],[-length/2+.5,sign*(width/2-.25),height-.35],.035,'gold',parent);
  }
}
/** @param {import('../src/hab-city-types').Node} node @param {boolean} open @param {number} [dt] */
function cabinDoors(node,open,dt=.05){
  if(node.name.startsWith('slide-')){const [axis,sign]=node.name.slice(6).split(':');const target=open?Number(sign)*1.2:0;if(axis==='x')node.position.x+=(target-node.position.x)*Math.min(1,dt*8);else node.position.y+=(target-node.position.y)*Math.min(1,dt*8);}
  for(const child of node.children)cabinDoors(child,open,dt);
}
encloseCabin(liftCar,5,5,3.2,false);
const tram=new THREE.Group();city.add(tram);tram.quaternion.copy(radialFrame(-.075));
const tramShell=new THREE.Group();tramShell.rotation.x=-Math.PI/2;tram.add(tramShell);encloseCabin(tramShell,14,3,2.9,true);

// A stationary hub with viewports and clearly separated express / residential routes.
/** @param {number[]} size @param {number[]} pos @param {keyof typeof materials} material */
function hubBox(size,pos,material){const mesh=new THREE.Mesh(new THREE.BoxGeometry(size[0],size[1],size[2]),materials[material]);mesh.position.fromArray(pos);hub.add(mesh);return mesh;}
// One non-rotating pressure concourse links all three coaxial transfer ports.
hubBox([65,1360,.4],[-318,650,-8.25],'floor');hubBox([65,1360,.35],[-318,650,12],'edge');
for(const x of [-350,-285]){
  if(x===-350)hubBox([.35,1360,2],[x,650,-7],'ivory');
  else for(const [lo,hi] of [[-30,-10],[10,640],[660,1290],[1310,1330]])hubBox([.35,hi-lo,2],[x,(lo+hi)/2,-7],'ivory');
  hubBox([.35,1360,2],[x,650,11],'ivory');
  for(let y=-25;y<=1325;y+=25){if(x===-285&&sim.districts.some(d=>Math.abs(y-d.y)<12))continue;hubBox([.4,.35,18],[x,y,2],'blue');hubBox([.12,.12,15],[x+(x===-350?.2:-.2),y,2],'cool');}
}
for(const x of [-341,-303])for(const z of [-4,4])tube([x,-25,z],[x,1325,z],.065,'gold',hub);
for(const x of [-339,-305])hubBox([.3,1350,.06],[x,650,-7.98],'cool');
for(const d of sim.districts){
  for(const y of [d.y-18,d.y+18])hubBox([64,.18,.18],[-318,y,11.7],'cool');
  for(const y of [d.y-10,d.y+10])hubBox([.35,.35,14],[-285,y,-.5],'gold');
  hubBox([.35,20,.35],[-285,d.y,6.5],'cool');
  hubBox([12,20,.1],[-292,d.y,-7.95],'blue');
  const bridge=new THREE.Mesh(new THREE.CylinderGeometry(10,10,25,32,1,true),shaftMaterial);bridge.rotation.z=Math.PI/2;bridge.position.set(-285,d.y,0);hub.add(bridge);
  for(const x of [-340,-326])hubBox([2,12,.25],[x,d.y,-7.8],'blue');
  label(`${d.id+1} / ${d.name}\nE / DOCK + SPINE SHUTTLE`,[-287,d.y,4],19,3,hub);
  label('ZERO-G TRANSIT / THREE HABITATS',[-347,d.y,5],25,2.4,hub);
}
const transferWall=new THREE.Mesh(new THREE.CylinderGeometry(10,10,20,48,1,true),shaftMaterial);transferWall.rotation.z=Math.PI/2;transferWall.position.x=-270;cabin.add(transferWall);
for(const x of [-280,-260]){
  const door=new THREE.Group();door.position.x=x;door.name='pressure-door';
  for(const [geometry,material] of /** @type {[import('../src/hab-city-types').Geometry,import('../src/hab-city-types').Material][]} */([[new THREE.RingGeometry(3,10,48),mat(0x263f48,{side:THREE.DoubleSide})],[new THREE.CircleGeometry(3,32),transportGlass]])){
    const panel=new THREE.Mesh(geometry,material);panel.rotation.y=Math.PI/2;door.add(panel);
  }cabin.add(door);
}
for(const x of [-279.8,-274,-266,-260.2]){const rib=new THREE.Mesh(new THREE.TorusGeometry(10,.16,6,48),materials.ivory);rib.rotation.y=Math.PI/2;rib.position.x=x;cabin.add(rib);}

for(let i=0;i<8;i++){const a=i*Math.PI/4;tube(sim.point(-279,9,a),sim.point(-261,9,a),.06,'gold',cabin);}
const cabinFloor=new THREE.Mesh(new THREE.BoxGeometry(18,10,.18),materials.blue);cabinFloor.position.set(-270,0,-8.2);cabin.add(cabinFloor);

// One immutable pose bake shared by all residents. Only instance matrices change.
const poses=DW.miningStudyCrew?.poses;
const walkFrames=DW.miningStudyCrew?.bakeWalking?.()|| (poses?[poses.standing]:[]);
const crowdFrames=poses?[poses.standing,...walkFrames]:[];
/** @type {{meshes:import('../src/hab-city-types').Node[];count:number}[]} */
const crowdBatches=[];
const civilianMode=new URLSearchParams(location.search).has('civilians');
const crowdLink=document.createElement('a');
crowdLink.href=civilianMode?'hab-city.html':'hab-city.html?civilians';
crowdLink.textContent=civilianMode?'Use original residents':'Try generated civilians';
document.querySelector('aside .pause-only')?.append(crowdLink);
const civilians=civilianMode?await (await import(assetUrl('./city-civilians.js',import.meta.url))).createCivilians(city):null;
let residentTime=0;
for(const frame of crowdFrames){
  /** @type {import('../src/hab-city-types').Node[]} */ const meshes=[];
  for(const batch of frame){
    /** @type {number[]} */ const positions=[];
    /** @type {number[]} */ const normals=[];
    for(let i=0;i<batch.vertices.length;i+=6){positions.push(...batch.vertices.slice(i,i+3));normals.push(...batch.vertices.slice(i+3,i+6));}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    const mesh=new THREE.InstancedMesh(geometry,mat(new THREE.Color(.../** @type {[number,number,number]} */(batch.color))),80);
    mesh.frustumCulled=false;city.add(mesh);meshes.push(mesh);
  }
  crowdBatches.push({meshes,count:0});
}
label('GARDEN LINE / WEST',[-100,23,-226.4],8,1.2);
label('GARDEN LINE / EAST',[100,23,-226.4],8,1.2);
const commuterTram=tram.clone();city.add(commuterTram);commuterTram.quaternion.copy(radialFrame(.1));
/** @param {number[]} p @param {number[]} forward @param {number[]} up @param {number} frame @param {number} [residentKey] */
function resident(p,forward,up,frame,residentKey){
  if(civilians?.place(p,forward,up,frame>0,residentTime,residentKey))return;
  const batch=crowdBatches[frame];if(!batch)return;
  const f=new THREE.Vector3(...forward).normalize(),u=new THREE.Vector3(...up),right=new THREE.Vector3(f.y*u.z-f.z*u.y,f.z*u.x-f.x*u.z,f.x*u.y-f.y*u.x);
  // The baked Quaternius suit faces local -Y, with local +Z up.
  dummy.position.fromArray(p);dummy.scale.setScalar(1.8);dummy.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right.multiplyScalar(-1),f.multiplyScalar(-1),u));dummy.updateMatrix();
  for(const mesh of batch.meshes)mesh.setMatrixAt(batch.count,dummy.matrix);batch.count++;
}
/** @param {number} t */
function updateResidents(t){
  residentTime=t;civilians?.begin();
  for(const b of crowdBatches)b.count=0;
  for(const actor of social.actors){
    if(!actor.visible)continue;const a=actor.y/230;
    resident(at(4,actor.x,a),[actor.dirX,actor.dirY*Math.cos(a),actor.dirY*Math.sin(a)],[0,-Math.sin(a),Math.cos(a)],actor.moving?1+Math.floor(actor.distance*1.7%walkFrames.length):0,actor.id);
  }
  const traffic=sim.traffic(t);commuterTram.position.fromArray(sim.point(traffic.trainX,230,.1));
  // Eight passengers ride with each car; at a dwell, four walk through the open side.
  for(const [x,a,stopped] of /** @type {[number,number,boolean][]} */([[traffic.trainX,.1,traffic.stopped],[tram.position.x,-.075,state.mode!=='tram']])){
    for(let i=0;i<8;i++){
      const crossing=stopped&&i<4,side=i%4<2?1:-1,step=crossing?side*(.6+(1+Math.sin(t*.7+i))*.85):side*.55;
      resident(at(4,x+(i<4?(i%2?-.6:.6):(i%2?-4.5:4.5)),a+step/230,.12),[crossing?0:1,crossing?side*Math.cos(a)*Math.sign(Math.cos(t*.7+i)):0,crossing?side*Math.sin(a)*Math.sign(Math.cos(t*.7+i)):0],[0,-Math.sin(a),Math.cos(a)],crossing?1+Math.floor((t*1.8+i*.31)%walkFrames.length):0,100000+(a>0?0:8)+i);
    }
  }
  // Fellow lift riders stay attached to the actual player-operated car.
  if(liftCar.visible)for(let i=0;i<4;i++){
    const walking=!state.ride&&i<2,offset=walking?1.4+Math.max(0,Math.sin(t*.45+i))*4:(i%2?1.4:-1.4);
    resident([liftCar.position.x+offset,i<2?(i%2?-.6:.6):1.3,liftCar.position.z+.15],[walking?Math.sign(Math.cos(t*.45+i))||1:1,0,0],[0,0,1],walking?1+Math.floor((t*1.8+i*.31)%walkFrames.length):0,200000+i);
  }
  for(let i=0;i<4;i++)resident(at(4,-144+i*.8,.015),[-1,0,0],[0,-Math.sin(.015),Math.cos(.015)],0,300000+i);
  for(const batch of crowdBatches)for(const mesh of batch.meshes){mesh.count=batch.count;mesh.instanceMatrix.needsUpdate=true;}
}
function finishBatches(){
  for(const batch of batches.values()){
    const mesh=new THREE.InstancedMesh(batch.geometry,batch.material,batch.matrices.length);batch.matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();instanced.add(mesh);
  }
}
finishBatches();
// Share immutable architecture across real world-space districts; live actors use the active district.
const dynamicNodes=new Set([plain,tram,commuterTram,liftCar,...crowdBatches.flatMap(b=>b.meshes)]);
/** @param {import('../src/hab-city-types').Node} node @param {number} color */
function tint(node,color){
  if(node.material===materials.blue){node.material=node.material.clone();node.material.color.setHex(color);}
  for(const child of node.children)tint(child,color);
}
const districtInteriors=sim.districts.map(d=>{
  const group=new THREE.Group();for(const child of city.children)if(!dynamicNodes.has(child))group.add(child.clone());
  tint(group,d.color);group.position.y=d.y;scene.add(group);return group;
});
const districtDetails=sim.districts.map(d=>{
  const group=new THREE.Group();group.position.y=d.y;scene.add(group);
  /** @param {import('../src/hab-city-types').CityBox} b @param {number[]} size @param {number} height @param {keyof typeof materials} material */
  function detail(b,size,height,material){const mesh=new THREE.Mesh(unitBox,materials[material]);mesh.position.fromArray(at(b.deck,b.x,b.angle,height));mesh.quaternion.copy(radialFrame(b.angle));mesh.scale.fromArray(size);group.add(mesh);}
  for(const b of sim.districtBoxes[d.id]){
    detail(b,[b.width,d.id===1?.9:b.height,b.depth],d.id===1?.45:b.height/2,d.id===1?'terracotta':'ivory');
    if(d.id===1){
      detail(b,[b.width+1,.15,b.depth+1],b.height+.1,'gold');
      for(const x of [-3.5,3.5])for(const sign of [-1,1])detail({...b,x:b.x+x,angle:b.angle+sign*1.8/230},[.1,2.6,.1],1.3,'ivory');
      detail({...b,angle:b.angle+2.04/230},[3,.35,.08],2.2,'warm');
    }
    else{detail(b,[b.width+.2,.12,b.depth+.2],1,'blue');for(const x of [-2,0,2])detail({...b,x:b.x+x},[1.2,.45,.8],1.3,'cool');}
  }
  return group;
});
const transferCabins=sim.districts.map(d=>{const group=cabin.clone();group.position.y=d.y;scene.add(group);return group;});
const hubShuttle=new THREE.Group();hub.add(hubShuttle);
encloseCabin(hubShuttle,8,10,3.2,false);
if(crowdBatches[0])for(const source of crowdBatches[0].meshes){
  const mesh=source.clone();mesh.count=6;
  for(let i=0;i<6;i++){dummy.position.set(i%2?-2:2,(Math.floor(i/2)-1)*2.8,.1);dummy.scale.setScalar(1.8);dummy.quaternion.setFromAxisAngle(new THREE.Vector3(0,0,1),0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.instanceMatrix.needsUpdate=true;hubShuttle.add(mesh);
}
const hubPeople=(crowdBatches[0]?.meshes||[]).map(source=>{const mesh=source.clone();mesh.count=12;hub.add(mesh);return mesh;});
/** @param {number} time */
function updateHubPeople(time){
  for(let i=0;i<12;i++){
    const d=sim.districts[Math.floor(i/4)];dummy.position.set(-330+(i%2)*11,d.y-9+(i%4)*6+Math.sin(time*.13+i),-5+(i%3)*3);
    dummy.scale.setScalar(1.8);dummy.quaternion.setFromAxisAngle(new THREE.Vector3(1,0,0),Math.sin(i*2)*.45);dummy.updateMatrix();
    for(const mesh of hubPeople)mesh.setMatrixAt(i,dummy.matrix);
  }
  for(const mesh of hubPeople)mesh.instanceMatrix.needsUpdate=true;
}
let renderedHab=-1;
// Deliberately retain an identical unbatched A/B path for measured architecture cost.
/** @param {boolean} value */
function setBatched(value){batched=value;if(!value&&!plain.children.length)for(const batch of batches.values())for(const matrix of batch.matrices){const mesh=new THREE.Mesh(batch.geometry,batch.material);mesh.matrixAutoUpdate=false;mesh.matrix.copy(matrix);plain.add(mesh);}plain.visible=!value;instanced.visible=value;}
setBatched(true);$('batch').onchange=()=>setBatched($('batch').checked);
let active=false,jump=false,last=performance.now(),accumulator=0,flight=false;
/** @type {Set<string>} */ const keys=new Set();
/** @type {{frame:number;submit:number;calls:number;triangles:number}[]} */ const samples=[];
function clear(){keys.clear();jump=false;}
/** @param {number} deck @param {number} [x] */
function bookmark(deck,x=-105){sim.resetAt(state,deck,x);Object.assign(cameraState,DW.habCamera.create());flight=false;}
$('enter').onclick=()=>renderer.domElement.requestPointerLock();renderer.domElement.onclick=()=>{if(!active)renderer.domElement.requestPointerLock();};
document.addEventListener('pointerlockchange',()=>{active=document.pointerLockElement===renderer.domElement;document.body.classList.toggle('walking',active);clear();accumulator=0;});
window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
document.addEventListener('mousemove',e=>{if(active)DW.habCamera.look(cameraState,e.movementX,e.movementY);});
function liftMenu(){if(state.mode==='hub'){openDocks();return;}if(state.mode!=='city')return;if(sim.startTram(state))return;const distance=Math.hypot(state.p[0]-C.liftX,sim.angle(state.p)*Math.hypot(state.p[1],state.p[2]));if(distance<7){$('lift-panel').classList.add('open');document.exitPointerLock();}else $('prompt').textContent='The west lift is at axial −150 m, on the central promenade. Approach its blue platform.';}
window.addEventListener('keydown',e=>{
  if(!active)return;if(['Space','KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();keys.add(e.code);
  if(e.code==='Space'&&!e.repeat)jump=true;
  if(e.code==='KeyE'&&!e.repeat)liftMenu();
  if(e.code==='KeyR'&&!flight&&!sim.isHub(state)&&!state.ride)bookmark(4);
  if(e.code==='KeyF'&&!e.repeat&&!flight&&!sim.isHub(state)&&!state.ride){flight=true;state.grounded=false;clear();$('prompt').textContent='Inspection flight / collisions disabled. WASD + R/F vertical. Escape pauses; Court restores walking.';}
});window.addEventListener('keyup',e=>keys.delete(e.code));
for(let deck=0;deck<10;deck++){const button=document.createElement('button');button.textContent=deck<4?'B'+(4-deck):deck===4?'G':'+'+(deck-4);button.onclick=()=>ride(deck);$('decks').append(button);}
/** @param {number|'hub'} target */
function ride(target){if(sim.startRide(state,target)){$('lift-panel').classList.remove('open');renderer.domElement.requestPointerLock();}}
$('ride-hub').onclick=()=>ride('hub');$('cancel-lift').onclick=()=>{$('lift-panel').classList.remove('open');renderer.domElement.requestPointerLock();};
$('court').onclick=()=>bookmark(4);$('upper').onclick=()=>bookmark(8,-120);$('basement').onclick=()=>bookmark(1);$('hub').onclick=()=>{state.ride=null;state.mode='hub';state.p=sim.dock(state.hab);state.v=[0,0,0];state.grounded=false;flight=false;Object.assign(cameraState,DW.habCamera.create());DW.habCamera.look(cameraState,-Math.PI/2/.002,0);};
window.addEventListener('keydown',e=>{if(e.code==='F3'){e.preventDefault();document.body.classList.toggle('diagnostics');}});
function input(){const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),speed=keys.has('ShiftLeft')?6:2.8,a=sim.angle(state.p),localUp=sim.isHub(state)?[0,0,1]:[0,-Math.sin(a),Math.cos(a)],vertical=Number(keys.has('KeyR')||((flight||sim.isHub(state))&&keys.has('Space')))-Number(keys.has('KeyF')),move=DW.habCamera.movement(cameraState,state,f,s,speed*(flight?keys.has('ShiftLeft')?12:3:1),flight||sim.isHub(state),localUp,vertical);return {axial:move[0],around:sim.isHub(state)?move[1]:move[1]*Math.cos(a)+move[2]*Math.sin(a),jump,move,brake:keys.has('KeyX')};}
function openDocks(){
  const bay=sim.districts.reduce((best,d)=>Math.abs(state.p[1]-d.y)<Math.abs(state.p[1]-best.y)?d:best,sim.districts[0]);
  $('dock-title').textContent=`${bay.name} / ROTATION TRANSFER`;
  $('enter-district').textContent=`Enter ${bay.name}`;
  $('enter-district').disabled=Math.hypot(...sim.dock(bay.id).map((v,i)=>v-state.p[i]))>9;
  $('enter-district').onclick=()=>{if(sim.enterDistrict(state,bay.id)){$('dock-panel').classList.remove('open');renderer.domElement.requestPointerLock();}};
  $('enter-district').title=$('enter-district').disabled?'Take the shuttle to this dock first.':'';
  $('dock-panel').classList.add('open');document.exitPointerLock();
}
for(const d of sim.districts){const button=document.createElement('button');button.textContent=`Shuttle → ${d.name}`;button.id='shuttle-'+d.id;button.onclick=()=>{if(sim.startShuttle(state,d.id)){$('dock-panel').classList.remove('open');renderer.domElement.requestPointerLock();}};$('hub-routes').append(button);}
$('cancel-dock').onclick=()=>{$('dock-panel').classList.remove('open');renderer.domElement.requestPointerLock();};
const clockScale=()=>$('clock').value==='4'?4:1;
/** @param {number} now */
function frame(now){requestAnimationFrame(frame);const wallDt=Math.min(.05,(now-last)/1000);last=now;const start=performance.now();
  if(active){accumulator+=wallDt;while(accumulator>=1/240){const h=1/240,control=input();
    if(flight){state.p=state.p.map((v,i)=>v+control.move[i]*h);state.phase+=C.omega*h;state.time+=h;}
    else sim.step(state,h*(state.ride?clockScale():1),control);
    jump=false;accumulator-=h;}
  }
  if(active)for(const population of socialByHab)population.step(wallDt,Number($('social-clock').value));
  social=socialByHab[state.hab];
  city.position.y=sim.districts[state.hab].y;cabin.position.y=city.position.y;
  if(renderedHab!==state.hab){materials.blue.color.setHex(sim.districts[state.hab].color);renderedHab=state.hab;}
  districtInteriors.forEach((group,i)=>{group.rotation.x=state.phase;group.visible=i!==state.hab;});
  districtDetails.forEach((group,i)=>{group.rotation.x=state.phase;group.visible=i===state.hab||sim.isHub(state);});
  hubShuttle.visible=sim.isHub(state)||state.mode==='boarding'||state.mode==='hub-access';hubShuttle.position.fromArray(state.mode==='hub-shuttle'?state.p:sim.dock(state.hab));
  cabinDoors(hubShuttle,sim.doorsOpen(state,'shuttle'),wallDt);
  cabinDoors(liftCar,sim.doorsOpen(state,'lift'),wallDt);
  cabinDoors(tram,sim.doorsOpen(state,'tram'),wallDt);
  cabinDoors(commuterTram,sim.doorsOpen(state,'commuter'),wallDt);
  city.rotation.x=state.phase;
  landingHatches.forEach((hatch,deck)=>{hatch.visible=!state.ride||!['lift','arrival-lift'].includes(state.mode)||Math.abs(Math.hypot(state.p[1],state.p[2])-sim.deckRadius(deck))>3;});
  tram.position.fromArray(state.mode==='tram'?state.p:sim.point(-40,sim.deckRadius(4),-.075));
  const inLock=sim.isLock(state),stationary=sim.isHub(state),viewPhase=sim.framePhase(state);
  transferCabins.forEach((group,i)=>{group.rotation.x=0;group.visible=i!==state.hab;});
  cabin.rotation.x=stationary?0:inLock?(state.cabinPhase??0):state.phase;
  cabin.children.filter(c=>c.name==='pressure-door').forEach(c=>c.visible=['sealing','transfer','checking','arrival-sealing','arrival-transfer','arrival-checking'].includes(state.mode));
  if(state.mode==='lift'||state.mode==='arrival-lift')liftCar.position.fromArray(state.p);else liftCar.position.fromArray(sim.point(C.liftX,sim.deckRadius(state.deck)));
  liftCar.visible=!['axis','arrival-axis','hub','hub-shuttle'].includes(state.mode)&&!inLock;
  updateResidents(state.time);civilians?.end(!sim.isHub(state));updateHubPeople(state.time);
  for(const batch of crowdBatches)for(const mesh of batch.meshes)mesh.visible=!stationary;
  if(active&&!flight&&!stationary)DW.habCamera.update(cameraState,{p:state.p,grounded:state.grounded&&!state.ride},wallDt);
  const pose=DW.habCamera.pose(cameraState,state),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),viewPhase),matrix=new THREE.Matrix4().makeBasis(new THREE.Vector3(...pose.right),new THREE.Vector3(...pose.up),new THREE.Vector3(...pose.back));
  camera.position.fromArray(sim.worldPoint(state,pose.eye));
  for(const sign of signs){const facing=camera.position.x>sign.position.x?1:-1;sign.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,facing,0),new THREE.Vector3(0,0,1),new THREE.Vector3(facing,0,0)));}
 camera.quaternion.setFromRotationMatrix(matrix).premultiply(rotation);camera.updateMatrixWorld();
  if(renderer.domElement.clientWidth!==innerWidth||renderer.domElement.clientHeight!==innerHeight||renderer.domElement.width!==Math.round(innerWidth*renderer.getPixelRatio()))renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();const e=camera.matrixWorld.elements;
  sky.render({eye:camera.position.toArray(),right:[-e[1],e[0],e[2]],up:[-e[5],e[4],e[6]],back:[-e[9],e[8],e[10]]},1,false,0,0);renderer.render(scene,camera);
  samples.push({frame:wallDt*1000,submit:performance.now()-start,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});if(samples.length>600)samples.shift();
  const r=Math.hypot(state.p[1],state.p[2]),viewOmega=stationary?0:inLock?(state.cabinOmega??0):C.omega,g=viewOmega*viewOmega*r/9.81;
  const socialStats=social.summary(),socialHour=Math.floor(social.time/3600)%24,socialMinute=Math.floor(social.time/60)%60;
  $('social-status').textContent=`Daily plans ${String(socialHour).padStart(2,'0')}:${String(socialMinute).padStart(2,'0')} · ${socialStats.visible} plan-driven residents outside · ${socialStats.walking} walking`;
  /** @type {import('../src/hab-city-types').SocialActor|null} */ let nearestPerson=null;
  let nearestDistance=7;
  if(state.mode==='city'&&state.deck===4)for(const actor of social.actors){
    const d=Math.hypot(actor.x-state.p[0],actor.y-sim.angle(state.p)*230);
    if(actor.visible&&d<nearestDistance){nearestPerson=actor;nearestDistance=d;}
  }
  $('resident-info').textContent=nearestPerson?`Resident ${nearestPerson.id} · Plan: ${nearestPerson.person.activity} · heading to ${nearestPerson.person.destination.kind}${nearestPerson.person.destination.hab!==state.hab?' in '+(sim.districts[nearestPerson.person.destination.hab]?.name||'Hab '+nearestPerson.person.destination.hab):''}`:'';
  $('location').textContent=stationary?'CENTRAL HUB / STATIONARY INTERCHANGE':state.ride?'RADIAL LIFT / '+state.mode.toUpperCase():`${sim.districts[state.hab].name} / ${state.deck===4?'GROUND COURT':state.deck<4?'BASEMENT '+(4-state.deck):'GALLERY +'+(state.deck-4)}`;
  $('district-name').textContent=stationary?'ZERO-G / THREE-HAB INTERCHANGE':`${state.hab+1} / ${sim.districts[state.hab].name}`;
  $('readout').textContent=`${flight?'INSPECTION FLIGHT':active?'LIVE':'PAUSED'} · ${g.toFixed(2)} g\n${stationary?'Spine position '+state.p[1].toFixed(0)+' m':'Radius '+r.toFixed(1)+' m · axial '+state.p[0].toFixed(0)+' m'}\nDistrict spin ${(C.omega*30/Math.PI).toFixed(2)} rpm`;
  if(state.ride){$('prompt').textContent=/** @type {Record<string,string>} */({'hub-access':'Crossing the stationary dock bridge.','arrival-exit':'Disembarking onto the destination court.','hub-shuttle':'Zero-G spine shuttle / travelling between habitats.',boarding:'Entering the stationary transfer cabin.','arrival-sealing':'Pressure doors closed / verifying seals.','arrival-transfer':'Spinning up to match the destination habitat.','arrival-checking':'Rotation matched / checking docking seals.','arrival-axis':'Entering the habitat axial access.','arrival-lift':'Descending to the destination court.',tram:'Local tram / travelling east along the court.',lift:'Lift travelling through the decks toward the axis.',axis:'Axial access. The rotating district is behind you.',sealing:'Transfer cabin closed. Checking both pressure doors.',transfer:'Cabin changing rotation to match the stationary hub.',checking:'Stationary docking alignment and seal verification.'})[state.mode];$('route').textContent=`Continuous route · ${state.ride.elapsed.toFixed(1)} s · ${clockScale()}× preview clock. Boarding and return cycle omitted.`;}
  else if(stationary){$('prompt').textContent='ZERO-G / WASD camera-relative thrust · hold Space/R screen-up · F screen-down · X brake. Coast freely; no upright correction. E opens habitat docks and spine shuttle routes.';$('route').textContent='Garden Court ↔ Market Exchange ↔ Research Commons. Shuttle to a dock, then E → Enter to ride its rotation transfer and lift.';}
  else if(!flight){const distance=Math.hypot(state.p[0]-C.liftX,sim.angle(state.p)*r);$('prompt').textContent=distance<7?'PRESS E / ROTO-ELEVATOR. Choose “Zero-g hub / rotary transfer” to continue to the hub.':`ROTO-ELEVATOR / ${Math.round(distance)} m ${state.p[0]>C.liftX?'toward the west end':'toward the east'}. Follow the gold floor arrows.`;$('route').textContent='From the starting view: turn around, follow the gold line to the illuminated entrance, then press E. Lift → axis → rotary transfer → hub.';}
  $('perf').textContent=`${renderer.info.render.calls} draws / ${renderer.info.render.triangles.toLocaleString()} triangles\n${(performance.now()-start).toFixed(2)} ms submission\n${batched?'INSTANCED':'UNBATCHED'} / ${batches.size} architecture batches`;
}
$('loading').hidden=true;requestAnimationFrame(frame);
window.habCity={nation,socialByHab,get social(){return social;},districtInteriors,districtDetails,hubShuttle,liftCar,tram,cabinDoors,crowdBatches,commuterTram,updateResidents,state,sim,camera,scene,renderer,city,hub,cabin,sky,bookmark,setBatched,samples,ready:true};

})().catch(/** @param {unknown} error */ error=>{const element=document.getElementById('loading');if(element)element.textContent='City load failed: '+String(error);console.error(error);});
