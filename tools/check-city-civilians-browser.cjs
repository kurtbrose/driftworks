const {chromium}=require(require.resolve('playwright',{paths:[process.env.DRIFTWORKS_BROWSER_MODULES||process.cwd()]}));
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const crypto=require('node:crypto');
const option=name=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:null;
const reference=option('--reference');
const comparison=option('--compare');
let requestReference=reference||comparison;
const output=option('--output')||'output/mpfb-city';
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:false});
 const page=await browser.newPage({viewport:{width:1400,height:900},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>console.log('CONSOLE',m.text()));
 page.on('requestfailed',r=>console.log('FAILED',r.url(),r.failure()));
 try {
 if(reference||comparison)await page.route('**/resident-*.glb*',route=>{
  const name=path.basename(new URL(route.request().url()).pathname);
  return route.fulfill({contentType:'model/gltf-binary',body:fs.readFileSync(path.join(requestReference||'assets/characters/mpfb-city',name))});
 });
 if(reference||comparison)await page.route('**/mpfb-city/catalog.json*',route=>route.fulfill({contentType:'application/json',body:fs.readFileSync(path.join(requestReference||'assets/characters/mpfb-city','catalog.json'))}));
 // Pause simulation and input for matched views, leaving the scene renderer intact.
 await page.route('**/hab-city.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync('experiments/hab-city.js','utf8').replace('const civilians=','let civilians=').replace('window.habCity={nation',`window.habCity={civilians,cameraState,
 buildCivilians:()=>import('./city-civilians.js').then(m=>m.createCivilians(city)),
 replaceCivilians:value=>{civilians.group.removeFromParent();civilians=value;city.add(value.group);window.habCity.civilians=value;},nation`).replaceAll('if(active)', 'if(false&&active)')}));
 await page.goto('http://localhost:8000/experiments/hab-city.html?civilians');
 await page.waitForFunction(()=>window.habCity?.ready,null,{timeout:120000});
 await page.waitForTimeout(3000);
 await page.bringToFront();
 if(comparison){
  requestReference=null;
  await page.evaluate(async()=>{
   window.crowdVariants={full:habCity.civilians,lean:await habCity.buildCivilians()};
   crowdVariants.lean.group.removeFromParent();
  });
  if(!process.argv.includes('--population-change')){
  const poseErrors=await page.evaluate(()=>{
   return [0,1,2,3].map(index=>{
    const snapshots=['full','lean'].map(variant=>{
     const person=crowdVariants[variant].people[index];
     person.mixer.setTime(.37);
     person.wrapper.updateMatrixWorld(true);
     const points={};
     person.wrapper.traverse(bone=>{
      if(!bone.isBone||!/^(head|wrist[LR]|foot[LR])$/.test(bone.name))return;
      const point=bone.getWorldPosition(bone.position.clone());
      points[bone.name]=person.wrapper.worldToLocal(point).toArray();
     });
     return points;
    });
    const names=Object.keys(snapshots[0]);
    if(names.length!==5)throw Error('Missing walking rig anchors');
    return Math.max(...names.map(name=>Math.hypot(...snapshots[0][name].map((value,i)=>value-snapshots[1][name][i]))));
   });
  });
  assert(poseErrors.every(error=>error<.01),'Rig reduction must preserve animated head, wrist and foot anchors');
  fs.writeFileSync(path.join(output,'pose-errors.json'),JSON.stringify(poseErrors,null,2));
  }
 }
 const revisions=directory=>JSON.parse(fs.readFileSync(path.join(directory,'catalog.json'))).map(record=>{
  const file=record.file;
  const bytes=fs.readFileSync(path.join(directory,file));
  return {file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 });
 fs.writeFileSync(path.join(output,'metadata.json'),JSON.stringify({reference,comparison,revisions:revisions(reference||'assets/characters/mpfb-city'),fullRevisions:comparison?revisions(comparison):null,viewport:[1400,900],dpr:1,foreground:true,browser:await browser.version()},null,2));
 const results=[];
 const passes=process.argv.includes('--visual-only')?[]:comparison?['original','full','lean','lean','full','original']:[0,4,80,80,4,0];
 for(const variant of passes) {
  const limit=typeof variant==='number'?variant:variant==='original'?0:80;
  if(comparison)await page.evaluate(variant=>habCity.replaceCivilians(crowdVariants[variant==='original'?'lean':variant]),variant);
  await page.evaluate(limit=>{habCity.civilians.limit=limit;habCity.samples.length=0;},limit);
  await page.waitForTimeout(1500);
  const cadence=await page.evaluate(()=>new Promise(resolve=>{const times=[];let last=performance.now();function frame(now){times.push(now-last);last=now;if(times.length<40)requestAnimationFrame(frame);else resolve(times.slice(1));}requestAnimationFrame(frame);}));
  const data=await page.evaluate(()=>({samples:habCity.samples.slice(-40),people:habCity.civilians.people.filter(p=>p.wrapper.parent===habCity.civilians.group).length,memory:habCity.renderer.info.memory,camera:habCity.camera.position.toArray(),quaternion:habCity.camera.quaternion.toArray(),size:[habCity.renderer.domElement.width,habCity.renderer.domElement.height],visibility:document.visibilityState}));
  assert.equal(data.visibility,'visible');
  assert(data.samples[0].triangles>0);
  if(results.length){
   assert.deepEqual(data.camera,results[0].camera);
   assert.deepEqual(data.quaternion,results[0].quaternion);
   assert.deepEqual(data.size,results[0].size);
  }
  if(comparison&&variant!=='original')assert.equal(data.people,56);
  results.push({variant,limit,cadence,...data});
 }
 fs.writeFileSync(path.join(output,'performance.json'),JSON.stringify(results,null,2));
 console.log(results.map(r=>({variant:r.variant,limit:r.limit,people:r.people,submit:r.samples.reduce((s,v)=>s+v.submit,0)/r.samples.length,calls:r.samples[0].calls,triangles:r.samples[0].triangles})));
 await page.evaluate(()=>{
  if(window.crowdVariants)habCity.replaceCivilians(crowdVariants.lean);
  habCity.civilians.limit=80;
 });
 await page.waitForTimeout(500);
 await page.screenshot({path:path.join(output,'city-first.png')});
 const moves=await page.evaluate(()=>{
  const before=habCity.social.actors.map(a=>[a.x,a.y]);
  for(let i=0;i<20;i++)habCity.social.step(.05,1);
  return habCity.social.actors.some((a,i)=>Math.hypot(a.x-before[i][0],a.y-before[i][1])>.1);
 });
 assert(moves,'Social routes must move the residents');
 const identityStable=await page.evaluate(async()=>{
  const capture=()=>new Map(habCity.civilians.people.filter(p=>p.wrapper.parent===habCity.civilians.group).map(p=>[p.residentKey,p.variant]));
  const before=capture();
  habCity.social.actors.reverse();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const after=capture();
  habCity.social.actors.reverse();
  return before.size>0&&[...before].every(([key,variant])=>!after.has(key)||after.get(key)===variant);
 });
 assert(identityStable,'Resident appearance must survive changes in draw order');
 await page.evaluate(()=>{
  if(window.crowdVariants)habCity.replaceCivilians(crowdVariants.lean);
  habCity.civilians.limit=80;
  habCity.social.actors.forEach((actor,i)=>{
   actor.visible=i<4;actor.x=-100;actor.y=(i-1.5)*1.4;
   actor.dirX=-1;actor.dirY=0;actor.moving=true;actor.distance=1;
  });
  document.querySelector('aside').style.display='none';
 });
 for(const time of [.2,.7]) {
  await page.evaluate(time=>habCity.state.time=time,time);
  await page.waitForTimeout(500);
  await page.screenshot({path:path.join(output,`walking-${time}.png`)});
 }
 for(const [view,x,y] of [['front',-1,0],['side',0,1],['rear',1,0],['three-quarter',-.707,.707]]){
  await page.evaluate(({x,y})=>{
   habCity.state.p[0]=-103.2;
   habCity.social.actors.slice(0,4).forEach(actor=>{actor.dirX=x;actor.dirY=y;});
  },{x,y});
  await page.waitForTimeout(300);
  await page.screenshot({path:path.join(output,`close-${view}.png`)});
 }
 if(process.argv.includes('--review-all')){
  const variants=await page.evaluate(()=>habCity.civilians.variantCount);
  for(let first=0;first<variants;first+=4){
   for(const [view,x,y] of [['front',-1,0],['side',0,1],['rear',1,0]]){
    await page.evaluate(({first,x,y,view})=>{
     habCity.state.p[0]=-103.8;
     habCity.social.actors.slice(0,4).forEach((actor,i)=>{actor.id=first+i;actor.dirX=x;actor.dirY=y;});
     document.querySelector('#prompt').textContent=`Generated variants ${first}–${first+3} / ${view}`;
    },{first,x,y,view});
    await page.waitForTimeout(300);
    await page.screenshot({path:path.join(output,`batch-${first}-${view}.png`)});
   }
  }
 }
 assert.deepEqual(errors,[]);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
