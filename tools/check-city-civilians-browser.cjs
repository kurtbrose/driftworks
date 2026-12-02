const {chromium}=require(require.resolve('playwright',{paths:[process.env.DRIFTWORKS_BROWSER_MODULES||process.cwd()]}));
const fs=require('node:fs');
const assert=require('node:assert/strict');
fs.mkdirSync('output/mpfb-city',{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:false});
 const page=await browser.newPage({viewport:{width:1400,height:900},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>console.log('CONSOLE',m.text()));
 page.on('requestfailed',r=>console.log('FAILED',r.url(),r.failure()));
 try {
 // Pause simulation and input for matched views, leaving the scene renderer intact.
 await page.route('**/hab-city.js*',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync('experiments/hab-city.js','utf8').replace('window.habCity={nation','window.habCity={civilians,cameraState,nation').replaceAll('if(active)', 'if(false&&active)')}));
 await page.goto('http://localhost:8000/experiments/hab-city.html?civilians');
 await page.waitForFunction(()=>window.habCity?.ready,null,{timeout:120000});
 await page.waitForTimeout(3000);
 await page.bringToFront();
 const results=[];
 for(const limit of [0,4,80,80,4,0]) {
  await page.evaluate(limit=>{habCity.civilians.limit=limit;habCity.samples.length=0;},limit);
  await page.waitForTimeout(1500);
  const cadence=await page.evaluate(()=>new Promise(resolve=>{const times=[];let last=performance.now();function frame(now){times.push(now-last);last=now;if(times.length<40)requestAnimationFrame(frame);else resolve(times.slice(1));}requestAnimationFrame(frame);}));
  const data=await page.evaluate(()=>({samples:habCity.samples.slice(-40),people:habCity.civilians.people.filter(p=>p.wrapper.parent===habCity.civilians.group).length,memory:habCity.renderer.info.memory,camera:habCity.camera.position.toArray(),quaternion:habCity.camera.quaternion.toArray(),size:[habCity.renderer.domElement.width,habCity.renderer.domElement.height],visibility:document.visibilityState}));
  assert.equal(data.visibility,'visible');
  assert(data.samples[0].triangles>0);
  if(results.length)assert.deepEqual(data.camera,results[0].camera);
  results.push({limit,cadence,...data});
 }
 fs.writeFileSync('output/mpfb-city/performance.json',JSON.stringify(results,null,2));
 console.log(results.map(r=>({limit:r.limit,people:r.people,submit:r.samples.reduce((s,v)=>s+v.submit,0)/r.samples.length,calls:r.samples[0].calls,triangles:r.samples[0].triangles})));
 await page.screenshot({path:'output/mpfb-city/city-first.png'});
 const moves=await page.evaluate(()=>{
  const before=habCity.social.actors.map(a=>[a.x,a.y]);
  for(let i=0;i<20;i++)habCity.social.step(.05,1);
  return habCity.social.actors.some((a,i)=>Math.hypot(a.x-before[i][0],a.y-before[i][1])>.1);
 });
 assert(moves,'Social routes must move the residents');
 await page.evaluate(()=>{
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
  await page.screenshot({path:`output/mpfb-city/walking-${time}.png`});
 }
 assert.deepEqual(errors,[]);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
