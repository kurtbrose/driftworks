'use strict';
// Development-only GPU regression. Serve the repository on localhost:8000 first.
// No browser package is shipped or required by the static site.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.DRIFTWORKS_BROWSER_MODULES||process.cwd()]}));
const root=path.resolve(__dirname,'..'),scratch=path.join(root,'.scratch/wormhole-placement'),output=path.join(root,'output/wormhole-placement');
fs.mkdirSync(scratch,{recursive:true});fs.mkdirSync(output,{recursive:true});
const scripts=[...new Set(require('./script-manifest.cjs').files('threeTests').concat(['src/asset-versions.js','src/missions/flight-missions.js','experiments/ellis-optics.js','experiments/thin-shell-optics.js','experiments/ellis-renderer.js','src/sky-lighting.js','src/sky-system.js','src/impact-cues.js','experiments/skybox.js']))];
const html=`<!doctype html><base href="/experiments/"><style>html,body{margin:0;background:black}#view{width:640px;height:480px}</style><div id="view"></div><script>window.DRIFTWORKS_TEST_MODE=true;</script>${scripts.map(f=>`<script src="../../${f}"></script>`).join('\n')}`;
fs.writeFileSync(path.join(scratch,'browser.html'),html);
(async()=>{
 const browser=await chromium.launch({channel:process.env.DRIFTWORKS_BROWSER_CHANNEL||(process.platform==='win32'?'chrome':undefined),headless:!process.argv.includes('--visible'),args:process.env.CI?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
 const page=await browser.newPage({viewport:{width:640,height:480},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.location().url+': '+m.text());});
 try{
  await page.goto('http://localhost:8000/.scratch/wormhole-placement/browser.html');
  const results=await page.evaluate(()=>{
   const D=window.Driftworks;let w=D.sim.createInitialWorld();Object.assign(w,{asteroids:[],ships:[],platforms:[],wrecks:[],packets:[],selectedShipIds:[]});w.combat.drones=[];
   const host=document.querySelector('#view'),viewer=D.scene3d.create(host,()=>w,next=>{w=next;},{study:true});
   const owner={},data=new Float32Array([-2,0,-2,0,0,1,2,0,-2,0,0,1,2,0,2,0,0,1,-2,0,-2,0,0,1,2,0,2,0,0,1,-2,0,2,0,0,1]);
   const hull={vertices:data,color:[1,0,0],finish:0,placement:owner},effect={vertices:data,color:[0,1,0],placement:owner};
   const canvas=host.querySelector('canvas.scene3d-canvas')||host.querySelector('canvas'),gl=canvas.getContext('webgl2');
   if(!gl)throw Error('Expected production WebGL2 renderer');
   function pixels(actors,effects){viewer.setStudyActors(actors);viewer.setStudyEffects(effects);viewer.render(w,1,0,0);const p=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
   function mask(p){const a=[];for(let i=0;i<p.length;i+=4)a.push(p[i]>8||p[i+1]>8||p[i+2]>8);return a;}
   const rows=[];
   for(const degrees of [-55,0,55]){
    const a=degrees*Math.PI/180,back=[Math.sin(a),-Math.cos(a),0];viewer.setSurfaceCamera({eye:back.map(v=>v*10),right:[-back[1],back[0],0],up:[0,0,1],back});
    owner.visible=true;owner.clipPlane=undefined;owner.portalClip=undefined;const full=mask(pixels([hull],[])).filter(Boolean).length;
    if(full<1000)throw Error('Empty/undersized GPU fixture');
    for(const mode of ['front','back','aperture'])for(const offset of [-.5,0,.5]){
     D.wormholes.mouth(owner,[offset,mode==='aperture'?-1:0,0],[1,0,0],.35,mode);
     const h=mask(pixels([hull],[])),e=mask(pixels([],[effect]));let mismatch=0,hits=0;
     for(let i=0;i<h.length;i++){if(h[i]!==e[i])mismatch++;if(h[i])hits++;}
     if(mismatch>Math.max(12,full*.02))throw Error('Hull/effect pixel masks differ: '+JSON.stringify({degrees,mode,offset,mismatch,full,hits}));
     if(hits===0||hits>=full)throw Error('Fixture did not exercise partial visibility');
     rows.push({degrees,mode,offset,mismatch,full,hits});
    }
   }
   // A closed aperture must not reveal an unmasked remote object. Also check
   // that a tiny opening reveals only a small fraction of its final image.
   const opening=[];
   for(const time of [9,10,10.5,11,12,13,19,20,21]){
    const phase=D.wormholes.phase(time,{opensAt:10,closesAt:20});
    owner.visible=true;D.wormholes.mouth(owner,[0,-1,0],[1,0,0],.35*phase.amount,'aperture');
    const count=mask(pixels([hull],[effect])).filter(Boolean).length;
    if(!phase.visible&&count)throw Error('Closed aperture leaked remote pixels at '+time);
    opening.push({time,amount:phase.amount,count});
   }
   if(!(opening[2].count<opening[5].count&&opening[5].count>0))throw Error('Growing aperture did not bound the remote image');
   owner.visible=true;
   // A source-side mask must never slice geometry outside the mouth silhouette.
   D.wormholes.clear(owner);const uncut=mask(pixels([hull],[]));
   D.wormholes.mouth(owner,[100,0,0],[1,0,0],.35,'front');
   const outside=mask(pixels([hull],[]));
   if(outside.some((v,i)=>v!==uncut[i]))throw Error('Offscreen mouth sliced an unrelated hull');
   // Negative control: the old missing-effect-owner bug must fail this oracle.
   D.wormholes.mouth(owner,[0,0,0],[1,0,0],.35,'front');
   const correct=mask(pixels([hull],[]));effect.placement=undefined;
   const escaped=mask(pixels([],[effect]));let negativeControl=0;
   for(let i=0;i<correct.length;i++)if(correct[i]!==escaped[i])negativeControl++;
   if(negativeControl<100)throw Error('GPU oracle did not detect detached effect ownership');
   effect.placement=owner;
   owner.visible=false;const hidden=mask(pixels([hull],[effect])).filter(Boolean).length;if(hidden)throw Error('Hidden owner leaked pixels');
   owner.visible=true;owner.clipPlane=undefined;owner.portalClip=undefined;pixels([hull],[effect]);
   // Independent mission spaces can share coordinates without leaking hulls/effects.
   viewer.setSurfaceCamera({region:1,eye:[0,-10,0],right:[1,0,0],up:[0,0,1],back:[0,-1,0]});viewer.setStudySpaceFilter(true);
   const local={vertices:data,color:[1,0,0],region:0},remote={vertices:data,color:[0,1,0],region:1};
   const isolated=pixels([local,remote],[{vertices:data,color:[1,0,0],region:0}]);let foreign=0,present=0;
   for(let i=0;i<isolated.length;i+=4){if(isolated[i]>8)foreign++;if(isolated[i+1]>8)present++;}
   if(foreign||!present)throw Error('Independent chart leaked local hull/effect pixels: '+JSON.stringify({foreign,present}));
   viewer.setSurfaceCamera({region:0,eye:[0,-10,0],right:[1,0,0],up:[0,0,1],back:[0,-1,0]});
   const returned=pixels([local,remote],[]);let restored=0,remoteLeak=0;
   for(let i=0;i<returned.length;i+=4){if(returned[i]>8)restored++;if(returned[i+1]>8)remoteLeak++;}
   if(!restored||remoteLeak)throw Error('Returning to source failed to restore hull visibility');
   const U=D.sim.METERS_PER_UNIT,links=[{id:'los-a',mouths:[{space:0,position:[0,0,0],radius:100,sky:'local'},{space:7,position:[10000,0,0],radius:100,sky:'hostile'}]},{id:'los-b',mouths:[{space:0,position:[500,600,0],radius:80,sky:'local'},{space:42,position:[-8000,1200,0],radius:80,sky:'reception'}]}];
   viewer.setStudyLinks(links,10);
   const solid=[];for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){const a=(axis+1)%3,b=(axis+2)%3;for(const uv of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){const point=[0,0,0],normal=[0,0,0];point[axis]=2*sign;point[a]=2*uv[0];point[b]=2*uv[1];normal[axis]=sign;solid.push(...point,...normal);}}const losData=new Float32Array(solid);
   const los=[];function observe(space,center,direction){viewer.setSurfaceCamera({region:space,eye:center.map(v=>v/U),right:[direction,0,0],up:[0,0,1],back:[0,-direction,0]});}
   function body(space,center){return {vertices:losData,color:[1,0,0],region:space,origin:center.map(v=>v/U),lensCenter:center.map(v=>v/U),lensRadius:2*Math.sqrt(3)*U};}
   function count(batch){const value=mask(pixels([batch],[])).filter(Boolean).length;los.push(value);return value;}
   observe(0,[0,-300,0],1);const transmitted=body(7,[10000,300,0]);if(count(transmitted)<100)throw Error('Opposite-space hull vanished through registered mouth');
   const worldEffect=new Float32Array(losData);for(let i=0;i<worldEffect.length;i+=6){for(let k=0;k<3;k++)worldEffect[i+k]+=transmitted.origin[k];worldEffect[i+3]=0;worldEffect[i+4]=0;worldEffect[i+5]=1;}
   const h=mask(pixels([transmitted],[])),e=mask(pixels([],[{...transmitted,vertices:worldEffect,color:[0,1,0]}]));let pairedMismatch=0;for(let i=0;i<h.length;i++)if(h[i]!==e[i])pairedMismatch++;
   if(pairedMismatch>20)throw Error('Registered hull/effect images disagree: '+pairedMismatch);
   if(count(body(0,[0,300,0])))throw Error('Local hull leaked through occluding mouth');
   if(count(body(7,[10000,-300,0])))throw Error('Unreachable remote hull leaked into source space');
   // A long capital near the throat must remain a window image, even when
   // finite-body continuation classifies its protruding sections as local.
   const windowData=new Float32Array(data);for(let i=0;i<windowData.length;i+=6){windowData[i]*=3000/U;windowData[i+1]=300/U;windowData[i+2]*=3000/U;}
   viewer.setStudyLinks(undefined,10);
   const aperture=mask(pixels([{vertices:windowData,color:[1,0,0],placement:{portalClip:[0,0,0,100/U]}}],[]));
   viewer.setStudyLinks(links,10);
   for(const x of [0,90,180]){
    const capitalData=new Float32Array(losData);for(let i=0;i<capitalData.length;i+=6){capitalData[i]*=350/U;capitalData[i+1]*=200/U;capitalData[i+2]*=90/U;}
    const capital={...body(7,[10000+x,120,0]),vertices:capitalData,lensRadius:750,portalClip:[0,0,0,100/U]};
    const visible=mask(pixels([capital],[]));let leaked=0,hits=0;
    for(let i=0;i<visible.length;i++)if(visible[i]){hits++;if(!aperture[i])leaked++;}
    if(!hits||leaked>12)throw Error('Remote capital escaped its window: '+JSON.stringify({x,hits,leaked}));
    if(x===0){const unmasked=mask(pixels([{...capital,portalClip:undefined}],[]));let escaped=0;for(let i=0;i<unmasked.length;i++)if(unmasked[i]&&!aperture[i])escaped++;if(escaped<100)throw Error('Capital window negative control did not reproduce escaped hull sections');}
   }
   const theta=100*Math.PI/180,limb=body(7,[10000+110*Math.sin(theta),110*Math.cos(theta),0]);
   if(count(limb)===0)throw Error('Occluded fighter center erased its visible near-throat sections');
   observe(7,[10000,300,0],-1);if(count(body(0,[0,-300,0]))<100)throw Error('Return-side fighter visibility failed');
   observe(0,[500,360,0],1);if(count(body(42,[-8000,1440,0]))<100)throw Error('Second linked mouth used canonical chart IDs/coordinates');
   const stats=viewer.getRenderStats();if(stats.bridgeCaptures!==0)throw Error('Registered fighter optics added scene captures');
   observe(0,[0,-300,0],1);viewer.setStudyLinks(undefined,10);if(count(transmitted)!==0)throw Error('LOS negative control failed to reproduce old region filter');
   viewer.setStudyLinks(links,10);if(count(transmitted)<100)throw Error('Re-enabling linked optics failed');
   const canonical={id:'canonical-check',mouths:[{space:0,position:[0,-2000,1550],radius:300,sky:'asteroid'},{space:1,position:[12000,-2000,1550],radius:300,sky:'rime'}]},scaled=new Float32Array(losData);for(let i=0;i<scaled.length;i+=6)for(let k=0;k<3;k++)scaled[i+k]*=3;
   const referenceBody={...body(1,[12000+330*Math.sin(theta),-2000+330*Math.cos(theta),1550]),vertices:scaled,lensRadius:6*Math.sqrt(3)*U};
   observe(0,[0,-2900,1550],1);viewer.setStudyLinks([canonical],10);const generalized=mask(pixels([referenceBody],[]));
   viewer.setStudyLinks(undefined,10);const oldUrl=location.href;history.replaceState({},'','?mission=thin-shell');viewer.setStudyBridge(true);const established=mask(pixels([referenceBody],[]));let canonicalMismatch=0,canonicalPixels=0;for(let i=0;i<generalized.length;i++){if(generalized[i]!==established[i])canonicalMismatch++;if(established[i])canonicalPixels++;}
   if(!canonicalPixels||canonicalMismatch>Math.max(20,canonicalPixels*.02))throw Error('Registered optics changed established thin-shell hull LOS: '+JSON.stringify({canonicalMismatch,canonicalPixels}));
   viewer.setStudyBridge(false);history.replaceState({},'',oldUrl);
   return {rows,opening,hidden,negativeControl,foreign,present,los,pairedMismatch,canonicalMismatch,canonicalPixels,width:canvas.width,height:canvas.height};
  });
  await page.evaluate(async()=>{
   Driftworks.flightMissions.define('sky-preload-test',{sky:{linkedEnvironments:['reception','hostile']}},'default');history.replaceState({},'','?mission=sky-preload-test');
   const host=document.createElement('div');Object.assign(host.style,{width:'320px',height:'240px'});document.body.appendChild(host);
   window.overlapSky=Driftworks.flightSkybox.create(host,{preserveDrawingBuffer:true});window.overlapHost=host;await window.overlapSky.ready;
  });
  await page.waitForLoadState('networkidle');
  const skyOverlap=await page.evaluate(()=>{
   const sky=window.overlapSky,canvas=window.overlapHost.querySelector('canvas'),gl=canvas.getContext('webgl');
   const pose={eye:[0,0,0],right:[1,0,0],up:[0,0,1],back:[0,-1,0]};
   const near={position:[0,20,0],radius:100},far={position:[3,40,0],radius:200};
   function pixels(a,b){sky.render(pose,1,false,0,0,{...a,other:b});const p=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
   const first=pixels(near,far),second=pixels(far,near);let mismatch=0,lit=0;
   for(let i=0;i<first.length;i++){if(first[i]!==second[i])mismatch++;if(i%4!==3&&first[i]>0)lit++;}
   if(mismatch)throw Error('Overlapping mouth order changes sky pixels: '+mismatch);
   if(!lit)throw Error('Overlapping sky fixture is empty');
   return {mismatch,lit};
  });
  await page.evaluate(()=>overlapSky.render({eye:[0,0,0],right:[1,0,0],up:[0,0,1],back:[0,-1,0]},1,false,0,0,{position:[0,20,0],radius:100,sky:1}));
  await page.waitForFunction(()=>overlapHost.querySelector('canvas').dataset.linkedSky==='ready');
  const spacePixels=await page.evaluate(()=>{
   const sky=overlapSky,canvas=overlapHost.querySelector('canvas'),gl=canvas.getContext('webgl'),pose={eye:[0,0,0],right:[1,0,0],up:[0,0,1],back:[0,-1,0]};
   function pixels(localSky){sky.render(pose,1,false,0,0,{position:[0,0,0],radius:0,localSky});const p=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
   const local=pixels(0),reception=pixels(1),hostile=pixels(2);let changed=0,distinct=0;
   for(let i=0;i<local.length;i++){if(local[i]!==reception[i])changed++;if(reception[i]!==hostile[i])distinct++;}
   if(changed<1000||distinct<1000)throw Error('Linked destination skies did not visibly change');
   return {changed,distinct};
  });
  assert.equal(results.rows.length,27);assert.deepEqual(errors,[]);
  await page.screenshot({path:path.join(output,'gpu-fixture.png')});fs.writeFileSync(path.join(output,'gpu.json'),JSON.stringify({results,skyOverlap,spacePixels,errors},null,2)+'\n');
  console.log('PASS shared wormhole GPU placement: 27 hull/effect pixel-mask comparisons and hidden-owner suppression; nearest-mouth sky order and linked fighter LOS verified');
 }catch(error){if(errors.length)console.error(errors.join('\n'));throw error;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
