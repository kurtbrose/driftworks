// Offline authoring compositor coverage; gameplay is tested in flight-skybox.cjs.
const skyRuntimeSource=['src/sky-lighting.js','src/sky-system.js','src/impact-cues.js','tools/skybox-source.js'].map(file=>require('node:fs').readFileSync(require('node:path').join(__dirname,'..',file),'utf8')).join('\n');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const shaders = [], values = {}, handlers = {}, mipmaps = [];
const gl = new Proxy({
  VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,
  createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
  getShaderParameter: () => true, getProgramParameter: () => true,
  shaderSource: (_shader, source) => shaders.push(source),
  getUniformLocation: (_program, name) => name,
  uniform1f: (name, value) => { values[name] = value; }, getAttribLocation: () => 0,
  uniform4fv: (name,value) => {values[name]=Array.from(value);},
  uniform2f:(name,x,y)=>{values[name]=[x,y];},viewport:(...viewport)=>{values.viewport=viewport;},
  uniform3fv: (name,value) => {values[name]=Array.from(value);},
  generateMipmap: target => mipmaps.push(target)
}, { get: (target, key) => key in target ? target[key] : () => {} });
const selector = {value: '', children: [], appendChild(option) { this.children.push(option); }, addEventListener(name, fn) { handlers[name] = fn; }};
const brightness = {value: '1', addEventListener(name, fn) { this[name] = fn; }};
const quality = {value: '1.5', addEventListener(name, fn) { this[name] = fn; }};
let skyContextOptions;
const canvas = {dataset:{},width: 0, height: 0, setAttribute() {}, getContext: (_type,options) => {skyContextOptions=options;return gl;}};
let stored = '3';
const context = {window: {Driftworks: {}, devicePixelRatio: 2, localStorage: {getItem: () => stored, setItem: (_key, value) => { stored = value; }}}, document: {getElementById: id => ({'skybox-style': selector, 'skybox-brightness': brightness, 'skybox-quality': quality}[id] || null), createElement: name => name === 'canvas' ? canvas : {}}, Image: class {}, Float32Array};
context.URL=URL; context.document.baseURI='http://localhost:8000/experiments/flight.html';
context.document.currentScript={getAttribute:()=> '../src/asset-versions.js'};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '../src/asset-versions.js'), 'utf8'), context);
vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../src/missions/flight-missions.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../src/missions/mission-ohio.js'),'utf8'),context);
vm.runInNewContext(['src/sky-lighting.js','src/sky-system.js','src/impact-cues.js','tools/skybox-source.js'].map(file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8')).join('\n'), context);
const sky = context.window.Driftworks.flightSkybox.create({clientWidth: 800, clientHeight: 600, prepend() {}},{preserveDrawingBuffer:true,styleControls:true});
assert.equal(skyContextOptions.preserveDrawingBuffer,true,'XR sky sampling must retain the completed WebGL image');
const pose = {right: [1,0,0], up: [0,0,1], back: [0,-1,0]};
assert.equal(selector.children.length, 13);
assert.equal(selector.value, '3', 'restores the selected flight sky');
sky.render(pose, 1, false);
assert.equal(values.style, 3);
assert.equal(canvas.width, 1600);
selector.value = '6'; handlers.change();
sky.render(pose, .25, false);
assert.equal(values.style, 6, 'selection reaches the sky shader');
assert.equal(stored, '6');
assert.equal(canvas.width, 1600, 'sky defaults to native resolution independently of scene quality');
assert.equal(values.pixelRatio, 2);
assert.ok(shaders.find(source => source.includes('float size=(0.75+star.w*1.05)*pixelRatio;gl_PointSize=size;')), 'star size does not depend on depth or focal length');
brightness.value='2'; brightness.input();
quality.value='1'; quality.change(); sky.render(pose, .25, false);
assert.equal(values.exposure, 2, 'brightness reaches the sky independently of star brightness');
assert.equal(canvas.width,1600,'native quality uses display resolution');
assert.equal(values.pixelRatio,2,'point footprint tracks backing pixels to preserve CSS size');
quality.value='2'; quality.change(); sky.render(pose, .25, false);
assert.equal(canvas.width,2400,'supersampling respects the sky pixel budget cap');
selector.value = '99'; handlers.change(); sky.render(pose, 1, false);
assert.equal(values.style, 0, 'invalid choices recover to the original sky');
sky.render(pose, 1, true);
assert.equal(sky.getRenderStats().points, 0, 'empty comparison still hides the sky');
console.log('PASS flight skybox: selection, persistence, native resolution and fixed star sizes');
context.window.Driftworks.sim={METERS_PER_UNIT:20};
sky.render({...pose,eye:[10,20,30]},1,false,0,0,{position:[12,22,32],radius:210});
assert.deepEqual(values.arrivalMouth,[240,440,640,210]);assert.deepEqual(values.arrivalEye,[200,400,600]);
sky.render(pose,1,false);assert.deepEqual(values.arrivalMouth,[0,0,0,0],'Expired mouths clear their lens uniforms');
console.log('PASS local arrival lens: metre conversion, translated observer and expired-mouth reset');


async function testHeroComposition() {
  const layout=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../assets/backgrounds/hero-layout-v1.json'),'utf8'));
  let requests=0;
  context.URL=URL;
  context.window.location={href:'http://localhost:8000/experiments/flight.html'};
  const lighting=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../assets/backgrounds/sky-lighting-v1.json'),'utf8'));
  context.window.fetch=async url => {assert.ok(new URL(url).searchParams.has('v'),'sky manifests carry content versions');requests++;if(new URL(url).pathname.endsWith('.bin'))return {ok:true,arrayBuffer:async()=>{const bytes=fs.readFileSync(require('node:path').join(__dirname,'..',new URL(url).pathname));return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);}};return {ok:true,json:async()=>String(url).includes('sky-lighting')?lighting:layout};};
  context.window.localStorage.getItem=()=>null;
  const imageUrls=[];
  context.Image=class {set src(value){imageUrls.push(value);queueMicrotask(()=>this.onload());}};
  vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../src/missions/flight-missions.js'),'utf8'),context);
  vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../src/missions/mission-ohio.js'),'utf8'),context);
  vm.runInNewContext(skyRuntimeSource,context);
  selector.children.length=0;
  const api=context.window.Driftworks.flightSkybox;
  const renderer=api.create({clientWidth:800,clientHeight:600,prepend(){}});
  assert.equal(selector.value,'7','new installations start with the authored hero composition');
  renderer.render(pose,1,false);
  await new Promise(setImmediate);
  renderer.render(pose,1,false);
  assert.equal(renderer.getRenderStats().drawCalls,3,'one focal feature plus black and crisp stars');
  assert.ok(imageUrls.every(url=>new URL(url).searchParams.has('v')), 'every sky image is content-versioned');
  assert.equal(requests,7,'layout, lighting manifest and five HDR probes are each loaded once');
  assert.equal(renderer.getLighting().radiance.length,512*256*4);
  assert.equal(renderer.getLighting().sh.length,9);
  renderer.setLightingEnabled(false);assert.equal(renderer.getLighting(),null);renderer.setLightingEnabled(true);
  assert.equal(imageUrls.filter(url=>url.includes('/features/')).length,4,'unique landmarks share four source textures');
  for(const choice of ['8','9']){selector.value=choice;handlers.change();renderer.render(pose,1,false);assert.equal(renderer.getRenderStats().drawCalls,choice==='8'?4:3,'nebula landmarks are separate unique features, other families remain isolated');}
  for(const feature of layout.features){
    const frame=api.featureFrame(feature,layout.library[feature.asset].aspect);
    assert.equal(frame.length,30);
    assert.ok(Array.from(frame).every(Number.isFinite));
    const wrapped=api.featureFrame({...feature,yaw:feature.yaw+360},layout.library[feature.asset].aspect);
    frame.forEach((value,i)=>assert.ok(Math.abs(value-wrapped[i])<1e-6,'spherical seam preserves feature placement'));
  }
  const geometry=api.featureFrame({asset:'test',yaw:90,pitch:0,roll:0,widthDeg:20,gain:1},1);
  assert.ok(Math.abs(geometry[1]-1)<1e-6 && geometry[0]>0 && geometry[2]<0,'tangent corners preserve image orientation');
  renderer.setStyle(8);renderer.setExposure(.75);renderer.render(pose,1,false);assert.equal(values.exposure,.75,'art-review API changes sky exposure independently');
  selector.value='1';handlers.change();renderer.render(pose,1,false);
  assert.equal(renderer.getRenderStats().drawCalls,2,'procedural choices do not draw hero features');
  const second=api.create({clientWidth:800,clientHeight:600,prepend(){}},{style:8});second.render(pose,1,false);await new Promise(setImmediate);second.render(pose,1,false);renderer.setStyle(8);assert.equal(second.getLighting(),renderer.getLighting(),'multiple renderer instances share one precomputed environment cache');assert.equal(requests,8,'second scene loads its layout but reuses lighting and HDR probes');
  const panoramaMips=mipmaps.length;
  second.setStyle(10);second.render(pose,1,false);await new Promise(setImmediate);second.render(pose,1,false);assert.equal(second.getRenderStats().drawCalls,2,'river panorama and crisp foreground stars use two draws');assert.equal(JSON.stringify(second.getLighting().sh),JSON.stringify(lighting.families.river.sh),'stellar streams select their derived lighting');assert.equal(canvas.dataset.river,'ready');assert.ok(imageUrls.some(url=>url.includes('star-river-photo-v3-8k.jpg')),'river uses the local generated photographic texture');
  assert.equal(mipmaps.length-panoramaMips,1,'River mipmaps are baked once on texture upload');second.render(pose,1,false);assert.equal(mipmaps.length-panoramaMips,1,'No per-frame sky mipmap generation');
  second.setStyle(11);second.render(pose,1,false);await new Promise(setImmediate);second.render(pose,1,false);
  assert.equal(canvas.dataset.woven,'ready');assert.equal(second.getRenderStats().drawCalls,2,'Woven sky stays one baked panorama plus one star batch');
  assert.equal(values.style,11,'Selectable woven style reaches panorama shader without entering mission landmark branch');
  assert.equal(JSON.stringify(second.getLighting().sh),JSON.stringify(lighting.families.woven.sh));
  assert.ok(imageUrls.some(url=>url.includes('star-river-woven-v1-8k.jpg')));
  assert.equal(mipmaps.length-panoramaMips,2,'Each distinct panorama uploads once');
  second.setStyle(10);second.render(pose,1,false);second.setStyle(11);second.render(pose,1,false);assert.equal(mipmaps.length-panoramaMips,2,'Panoramas cached across selection changes');
  console.log('PASS hero sky: local asset reuse, fixed layout, sphere seams, orientation and separate star pass');
}
async function testOhioSky() {
  const buffers=[], images=[],vectors={},units={},draws=[],blends=[],uploads=[];
  const ohioGl=new Proxy({...gl,bufferData:(_target,data)=>buffers.push(Array.from(data)),uniform3fv:(name,value)=>{vectors[name]=Array.from(value);},uniform1i:(name,value)=>{units[name]=value;},drawArrays:(_mode,_first,count)=>draws.push(count),blendFunc:(...args)=>blends.push(args),texImage2D:(...args)=>uploads.push(args)},{get:(target,key)=>key in target?target[key]:()=>{}});
  const ohioCanvas={...canvas,dataset:{},getContext:()=>ohioGl};
  const ohioContext={...context,window:{...context.window,Driftworks:{},location:{search:'?mission=ohio'},fetch:()=>{throw new Error('Ohio must use bundled images directly');}},
    document:{...context.document,createElement:name=>name==='canvas'?ohioCanvas:{}},
    Image:class {set src(value){images.push(value);queueMicrotask(()=>this.onload&&this.onload());}}};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../src/asset-versions.js'),'utf8'),ohioContext);
  vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../src/missions/flight-missions.js'),'utf8'),ohioContext);
  vm.runInNewContext(fs.readFileSync(require('node:path').resolve(__dirname,'../src/missions/mission-ohio.js'),'utf8'),ohioContext);
  vm.runInNewContext(skyRuntimeSource,ohioContext);
  const renderer=ohioContext.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){}});
  renderer.render(pose,1,false);
  assert.equal(renderer.getRenderStats().drawCalls,2,'Pending images still render black placeholders and stars');
  assert.equal(uploads.filter(args=>args.length===9&&args[3]===1&&args[4]===1&&args[8].length===4&&args[8][3]===0).length,2,'Both compact samplers have complete transparent-black placeholders before decoding');
  draws.length=0;blends.length=0;
  await new Promise(setImmediate);renderer.render(pose,1,false);
  assert.equal(ohioCanvas.dataset.ohio,'ready');
  assert.ok(images.some(url=>new URL(url).pathname.endsWith('/assets/backgrounds/ohio-planet-v1.png')));
  assert.ok(images.some(url=>new URL(url).pathname.endsWith('/assets/backgrounds/features/warm-sun-v1.png')));
  assert.equal(images.length,2,'Ohio only loads the two compact source textures, without an unused panorama');
  assert.equal(buffers.filter(data=>data.length===30).length,0,'Ohio no longer allocates or draws landmark quads');
  const api=ohioContext.window.Driftworks.flightSkybox;
  for(const [prefix,feature] of [['ohioPlanet',{asset:'ohio',yaw:90,pitch:4,roll:0,widthDeg:44,gain:1}],['ohioSun',{asset:'sun',yaw:225,pitch:30,roll:0,widthDeg:7,gain:1}]]){
    const frame=api.featureFrame(feature,1),center=vectors[prefix+'Center'],right=vectors[prefix+'Right'],up=vectors[prefix+'Up'];
    for(let vertex=0;vertex<30;vertex+=5){
      const ray=frame.slice(vertex,vertex+3),dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0),depth=dot(ray,center);
      assert.ok(Math.abs((1-dot(ray,right)/depth)/2-(1-frame[vertex+3]))<1e-5,'Single-pass projection preserves unmirrored image longitude');
      assert.ok(Math.abs((1-dot(ray,up)/depth)/2-frame[vertex+4])<1e-5,'Single-pass projection preserves image latitude');
    }
  }
  const sun=vectors.ohioSunCenter;
  assert.ok(sun[0]<0&&sun[1]<0&&sun[2]>0,'sun remains behind the left shoulder above the plane');
  assert.equal(units.ohioPlanet,2);assert.equal(units.ohioSun,3);
  assert.deepEqual(draws,[6,3200],'Only the opaque fullscreen background and crisp point stars are submitted');
  assert.equal(blends.length,1,'Only the star pass blends; Ohio images compose in the opaque background');
  assert.equal(renderer.getRenderStats().drawCalls,2);
  renderer.render({...pose,right:[-1,0,0],back:[0,1,0]},1,false);
  assert.equal(renderer.getRenderStats().drawCalls,2,'Turning away adds no landmark passes');
  renderer.render(pose,1,true);assert.equal(renderer.getRenderStats().drawCalls,0,'Empty comparison still skips the entire sky');
  console.log('PASS Ohio sky: two compact images in one opaque sky draw, identical geographic UVs and sun bearing, separate crisp stars');
}

testHeroComposition().then(testOhioSky).catch(error=>{console.error(error);process.exitCode=1;});

const pathLighting=require('node:path'),cryptoLighting=require('node:crypto');
const layoutPath=pathLighting.join(__dirname,'../assets/backgrounds/hero-layout-v1.json');
const layoutLighting=JSON.parse(fs.readFileSync(layoutPath,'utf8'));
const textLighting=file=>Buffer.from(fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n'));
const sourceLighting=Buffer.concat([textLighting(layoutPath),...Object.values(layoutLighting.library).map(asset=>fs.readFileSync(pathLighting.join(pathLighting.dirname(layoutPath),asset.file))),...Object.values(layoutLighting.extraImages || {}).map(file=>fs.readFileSync(pathLighting.join(pathLighting.dirname(layoutPath),file)))]);
const bakedLighting=JSON.parse(fs.readFileSync(pathLighting.join(__dirname,'../assets/backgrounds/sky-lighting-v1.json'),'utf8'));
assert.equal(cryptoLighting.createHash('sha256').update(sourceLighting).digest('hex'),bakedLighting.sourceHash,'rebake sky lighting after changing the layout or art');
for(const [key,file] of [['processorHash','bake-sky-lighting.py'],['composerHash','compose-skybox.py']])assert.equal(cryptoLighting.createHash('sha256').update(textLighting(pathLighting.join(__dirname,'../tools',file))).digest('hex'),bakedLighting[key],'rebake lighting after changing its preprocessing');
for(const probe of Object.values(bakedLighting.families)){
  assert.equal(probe.sh.length,9);assert.ok(probe.sh.every(color=>color.length===3&&color.every(Number.isFinite)));
  const image=fs.readFileSync(pathLighting.join(__dirname,'../assets/backgrounds',probe.map));
  assert.equal(image.readUInt32BE(16),512);assert.equal(image.readUInt32BE(20),256);
  const hdr=fs.readFileSync(pathLighting.join(__dirname,'../assets/backgrounds',probe.radiance));
  assert.equal(hdr.length,512*256*4*4);
  let maximum=0;
  for(let i=0;i<hdr.length;i+=16){for(let channel=0;channel<3;channel++){const value=hdr.readFloatLE(i+channel*4);assert.ok(Number.isFinite(value)&&value>=0);maximum=Math.max(maximum,value);}assert.equal(hdr.readFloatLE(i+12),1);}
  assert.ok(maximum>1,'Native PMREM receives unclipped normalized HDR energy');
}
console.log('PASS sky lighting assets: source hash, finite diffuse SH and power-of-two reflection maps');

// Isolate the lattice fixture from the asynchronous hero-image checks above.
const gridControl={checked:true};
const latticeContext={window:{Driftworks:{assetUrl:context.window.Driftworks.assetUrl,sim:{METERS_PER_UNIT:60}},devicePixelRatio:2,localStorage:{getItem:()=>null},location:{search:'?mission=ellis'}},document:{...context.document,getElementById:id=>id==='bridge-grid'?gridControl:null},Image:class{},Float32Array,URL,URLSearchParams,location:{search:'?mission=ellis'}};
gl.getExtension=()=>({});
for(const file of ['src/missions/flight-missions.js','src/missions/mission-ohio.js','experiments/ellis-optics.js','experiments/skybox.js'])vm.runInNewContext(file==='experiments/skybox.js'?skyRuntimeSource:fs.readFileSync(pathLighting.join(__dirname,'..',file),'utf8'),latticeContext);
const latticeSky=latticeContext.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){}});
const latticePose={...pose,eye:[0,-40,1550/60],region:0};latticeSky.render(latticePose,1,false);
assert.equal(values.bridgeGrid,1);assert(values.bridgeGridPixel>0);
const latticeFragment=shaders.find(s=>s.includes('vec4 ellisLatticeWire('));assert(latticeFragment);
assert(latticeFragment.startsWith('#extension GL_EXT_shader_texture_lod : enable'));
assert(latticeFragment.includes('texture2DLodEXT(ellisTable,uv,0.)'),'Grid lookup does not rely on implicit derivatives in ray branches');
assert(!latticeFragment.includes('texture2D(ellisTable,uv)'));
gridControl.checked=false;latticeSky.render(latticePose,1,false);assert.equal(values.bridgeGrid,0,'Live toggle bypasses the spatial grid');
console.log('PASS Ellis lattice: production shader integration, fixed-LOD sampling, pixel width and live toggle');
// The comparison changes the live sky only; pages without the control keep Ellis.
assert.equal(values.bridgeThinShell,0,'ordinary Ellis scene defaults to Ellis optics');
const originalElements=latticeContext.document.getElementById,thinControl={checked:true};
latticeContext.document.getElementById=id=>id==='bridge-thin-shell'?thinControl:originalElements(id);
latticeSky.render(latticePose,1,false);assert.equal(values.bridgeThinShell,1,'thin shell activates without rebuilding the renderer');
thinControl.checked=false;latticeSky.render(latticePose,1,false);assert.equal(values.bridgeThinShell,0,'same-pose comparison restores Ellis');
thinControl.checked=true;latticeSky.render({...latticePose,region:1},1,false);assert.equal(values.bridgeThinShell,1);assert.equal(values.ellisRegion,1,'thin-shell comparison supports the return chart');
latticeContext.document.getElementById=originalElements;latticeSky.render(latticePose,1,false);assert.equal(values.bridgeThinShell,0,'removing the study control restores the default');
assert(latticeFragment.includes('if(bridgeThinShell>.5)')&&latticeFragment.includes('}else if(bridgeLookup>.5)'),'thin shell and Ellis are mutually exclusive ray paths');
assert(latticeFragment.includes('if(bridgeThinShell<.5&&bridgeLookup>.5&&bridgeOutline>.5)'),'thin shell never draws the Ellis 600 m outline');
console.log('PASS thin-shell comparison: live toggle, both charts, absent-control default and Ellis overlay isolation');


// Exercise the production angular-distance expression independently of the LUT.
const rimMath=latticeFragment.match(/float eyeRadius=[\s\S]*?float edge=abs\(angle-cone\);/)[0]
 .replace(/float /g,'let ');
const rimDistance=new Function('offset','along','max','length','asin','acos','clamp','abs',rimMath+';return edge;');
function edgeAt(radius,angle){return rimDistance([radius,0,0],-radius*Math.cos(angle),Math.max,v=>Math.hypot(...v),Math.asin,Math.acos,(v,a,b)=>Math.max(a,Math.min(b,v)),Math.abs);}
for(const radius of [2.00001,2.1,3,10,100]){
 const cone=Math.asin(2/Math.max(2.000001,radius));
 assert(edgeAt(radius,cone)<.002,'Outline follows the outer lensing volume at near and distant views');
 assert(edgeAt(radius,Math.PI)>.5,'Looking away from the throat never produces a rim');
 if(radius>2.01)for(const delta of [-.001,.001])assert(Math.abs(edgeAt(radius,cone+delta)-.001)<1e-8,'Angular width is stable on both sides');
}
assert(latticeFragment.includes('side<.5?vec3(1.,.48,.10):vec3(.22,1.,.38)'),'Local chart colors are orange for asteroid and green for Rime');
assert(latticeFragment.includes('smoothstep(2.,2.05,length(offset))'),'Inside the lensing volume there is no false safe-sky silhouette');
// The entire bent-ray cone must be enclosed, including returning b>1 rays.
for(const radius of [2.1,3,10])for(const impact of [1,1.5,1.99])assert(Math.asin(impact/radius)<Math.asin(2/radius),'Returning distorted images are inside the warning boundary');
console.log('PASS Ellis outline: outer lensing volume, local chart colors, interior suppression and angular width');

assert.equal(values.bridgeOutline,1,'Navigation outline remains enabled by default');
latticeContext.location.search=latticeContext.window.location.search='?mission=ellis&bridgeOutline=0';
latticeSky.render(latticePose,1,false);assert.equal(values.bridgeOutline,0,'Sky-only diagnostics can suppress the outline');

assert(latticeFragment.includes('#extension GL_OES_standard_derivatives : enable'));
assert(latticeFragment.includes('bridgeFootprint=max(length(dFdx(outgoing)),length(dFdy(outgoing)))'),'Footprint uses final bent rays before destination branches');
assert(latticeFragment.indexOf('bridgeFootprint=max(')<latticeFragment.indexOf('if(destination>.5)'),'Derivatives are evaluated outside divergent destination branches');
assert(latticeFragment.includes('footprint/radius')&&latticeFragment.includes('footprint>moonPixel*1.5&&r>.94'),'Limb reconstruction follows the deformed pixel footprint');
console.log('PASS Ellis limb filtering: bent-ray footprint, bounded coverage and selective disk-edge reconstruction');

const fallbackStart=shaders.length;gl.getExtension=()=>null;
latticeContext.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){}});
const fallbackFragment=shaders.slice(fallbackStart).find(source=>source.includes('vec3 jadeSatellites('));
assert(fallbackFragment&&!fallbackFragment.includes('dFdx(outgoing)'),'No derivative calls on unsupported WebGL contexts');
assert(!fallbackFragment.includes('#extension GL_OES_standard_derivatives'),'No unsupported extension requirement');
console.log('PASS Ellis limb fallback: shader remains usable without derivative/LOD extensions');

const motionFragment=shaders.find(source=>source.includes('gl_FragColor=motionDots'));
assert(motionFragment&&motionFragment.includes('ellisIntegral(e.b,u)'),'Motion dots use the shared finite geodesics');
assert(motionFragment.includes('texture2DLodEXT(motionTable,uv,0.)'),'Motion distance lookup has explicit LOD in divergent branches');
latticeSky.render(latticePose,1,false,0,.65);
assert.equal(values.motionOpacity,.65);assert.equal(values.ellisRegion,0);
assert.equal(values.motionPixel,2/(600/Math.tan(Math.PI/8)),'Pixel floor uses CSS dimensions rather than device pixels');
latticeSky.render({...latticePose,region:1},1,false,0,.65);assert.equal(values.ellisRegion,1,'Motion pass follows the live chart');
console.log('PASS optical motion sky: shared geodesics, explicit-LOD arc table, live opacity/chart and CSS pixel floor');

// Sustained native afterburner travel must not zoom into the background art.
// Capture the real shader inputs, including any positional matrix uploads.
const backgroundShaders=[],backgroundUniforms={};
const backgroundGl=new Proxy({...gl,
  shaderSource:(_shader,source)=>backgroundShaders.push(source),
  uniform3fv:(name,value)=>{backgroundUniforms[name]=Array.from(value);},
  uniformMatrix4fv:(name,_transpose,value)=>{backgroundUniforms[name]=Array.from(value);}
},{get:(target,key)=>key in target?target[key]:()=>{}});
const backgroundCanvas={dataset:{},width:0,height:0,setAttribute(){},getContext:()=>backgroundGl};
const backgroundContext={...context,Image:class {},
  window:{devicePixelRatio:1,Driftworks:{assetUrl:value=>value,flightMissions:{current:()=>context.window.Driftworks.flightMissions.resolve('hyperbolic')}}},
  document:{getElementById:()=>null,createElement:name=>name==='canvas'?backgroundCanvas:{}}
};
vm.runInNewContext(skyRuntimeSource,backgroundContext);
const fixedSky=backgroundContext.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){}},{style:3,optics:false});
const nativeFlight=require('../tools/headless.cjs').createFlight({mission:'hyperbolic',enabled:false,seed:29});
function backgroundInputs(pose){
  for(const key of Object.keys(backgroundUniforms))delete backgroundUniforms[key];
  fixedSky.render(pose,1,false,0);
  return JSON.parse(JSON.stringify(backgroundUniforms));
}
const initialPose=JSON.parse(JSON.stringify(nativeFlight.snapshot().state)),initialInputs=backgroundInputs(initialPose);
for(const duration of [5,5,50]){
  nativeFlight.advance(duration,{boost:true});
  const state=nativeFlight.snapshot().state;
  assert(Math.max(...state.spaceFrame.flat().map(Math.abs))>1,'Native travel changes the accumulated chart transform');
  assert.deepEqual(backgroundInputs(state),initialInputs,'Straight afterburner travel leaves every sky direction unchanged');
}
assert(!backgroundShaders.some(source=>/hyperbolicForward|hyperbolicInverse/.test(source)),'Background shaders have no accumulated positional boost');
const distant={...initialPose,eye:[1e30,-1e30,1e30]};
assert.deepEqual(backgroundInputs(distant),initialInputs,'Background does not acquire finite-shell parallax at large coordinates');
const turned={...initialPose,right:initialPose.back,back:initialPose.right.map(v=>-v)};
assert.notDeepEqual(backgroundInputs(turned),initialInputs,'Camera rotation still changes the sky projection');
assert.deepEqual(backgroundInputs(initialPose),initialInputs,'Returning to the original heading restores the sky projection');
console.log('PASS hyperbolic sky: 60 seconds native afterburner, distant coordinates and chart boosts leave background sampling unchanged; rotation remains active');

// Native XR draws use the world renderer's context and each eye's asymmetric projection.
const originalSize=[canvas.width,canvas.height],beforeXRShaders=shaders.length;
const nativeImages=[],savedImage=context.Image;context.Image=class{set src(value){nativeImages.push(this);}};
const nativeSky=context.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){throw Error('Native sky must not create an onscreen canvas');}},{context:gl,style:3,cueControls:false});
context.Image=savedImage;
const nativeMipCount=mipmaps.length;nativeImages[0].onload();assert.equal(mipmaps.length,nativeMipCount+1,'XR panorama builds a filtered mip chain on upload');
const projection=[.9,0,0,0,0,1.2,0,0,.07,-.03,-1,-1,0,0,-.1,0];
nativeSky.renderEye(pose,{right:pose.right,up:pose.up,back:pose.back,offset:[0,0,0],projection,viewport:{x:720,y:0,width:720,height:900}},false);
assert.deepEqual(values.viewport,[720,0,720,900]);assert.deepEqual(values.xrProjectionCenter,[.07,-.03]);
assert.equal(mipmaps.length,nativeMipCount+1,'Eye frames reuse the uploaded mip chain');
assert.equal(values.focal,1.2);assert(Math.abs(values.aspect-1.2/.9)<1e-12);assert.deepEqual([canvas.width,canvas.height],originalSize);
const nativeShaders=shaders.slice(beforeXRShaders);assert(nativeShaders.every(source=>source.startsWith('#version 300 es')));
assert(nativeShaders.some(source=>source.includes('out highp vec4 xrColor;')));
assert(nativeShaders.some(source=>source.includes('gl_Position.xy-=xrProjectionCenter*gl_Position.w;')));
assert(nativeShaders.some(source=>source.includes('(screen.x+xrProjectionCenter.x)')));
assert(nativeShaders.some(source=>source.includes('max(3.,size)')&&source.includes('brightness*=size*size')),'XR stars have a stable footprint with energy normalization');
console.log('PASS native XR sky: shared context, explicit eye viewport, asymmetric projection, GLSL 3 conversion and no source canvas resize');

// The hybrid changes sky rays and motion cues, without mutating mission optics.
for(const query of ['?mission=thin-shell','?mission=thin-shell&bridgeSky=ellis']){
 const hybrid=query.includes('bridgeSky=ellis');
 const scope={...latticeContext,window:{...latticeContext.window,Driftworks:{...latticeContext.window.Driftworks},location:{search:query}},location:{search:query}};
 for(const file of ['src/missions/flight-missions.js','experiments/thin-shell-optics.js','experiments/skybox.js'])vm.runInNewContext(file==='experiments/skybox.js'?skyRuntimeSource:fs.readFileSync(pathLighting.join(__dirname,'..',file),'utf8'),scope);
 const start=shaders.length,renderer=scope.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){}});
 for(const region of [0,1]){
  renderer.render({...latticePose,region},1,false);
  assert.equal(values.bridgeThinShell,hybrid?0:1);
  assert.equal(values.ellisRegion,region);
  if(hybrid){assert.equal(values.bridgeGrid,0);assert.equal(values.bridgeOutline,0);}
 }
 const motion=shaders.slice(start).find(source=>source.includes('uniform float motionOpacity'));
 assert(motion,'wormhole motion shader compiled');
 assert.equal(motion.includes('#define MOTION_THIN_SHELL'),!hybrid,'motion cues use the selected sky metric');
 assert.equal(scope.window.Driftworks.flightMissions.current().sky.thinShell,true,'finite-source and gameplay metric stays thin shell');
}
console.log('PASS hybrid sky: opt-in Ellis background and motion in both charts, thin-shell gameplay preserved');

// Sky ownership comes from the same mouth declaration used for traversal.
const skyLink={id:'swapped',mouths:[{space:0,position:[0,-2000,1550],radius:300,sky:'rime'},{space:1,position:[12000,-2000,1550],radius:300,sky:'asteroid'}]};
skyLink.mouths.reverse();
latticeContext.window.Driftworks.flightMissions.define('sky-link-test',{sky:{connection:skyLink}},'ellis');
latticeContext.window.location.search=latticeContext.location.search='?mission=sky-link-test';
vm.runInNewContext(skyRuntimeSource,latticeContext);
const linkedSky=latticeContext.window.Driftworks.flightSkybox.create({clientWidth:800,clientHeight:600,prepend(){}});
linkedSky.render(latticePose,1,false);assert.deepEqual(values.bridgeSpaceSkies,[1,0],'destination skies follow mouth data rather than a mission-specific region switch');
console.log('PASS wormhole sky ownership: both endpoint presets come from the shared space link');
