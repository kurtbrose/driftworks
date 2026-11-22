'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.DRIFTWORKS_BROWSER_MODULES||process.cwd()]}));
(async()=>{const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined,headless:true});try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8000/experiments/flight.html?craft=mecha&mission=battle');await page.waitForFunction(()=>!document.querySelector('#fly').disabled,null,{timeout:60000});
 await page.evaluate(()=>{const DW=window.Driftworks,step=DW.flightSim.stepInput;window.mechaSamples=[];DW.flightSim.stepInput=function(c,input,dt){step(c,input,dt);if(c.profile.mecha){window.mechaCraft=c;window.mechaSamples.push({speed:Math.hypot(...c.pose.velocity),fire:c.guns.fired});}};});
 await page.click('#fly');await page.waitForFunction(()=>document.body.classList.contains('flight-active'));await page.waitForTimeout(100);for(const [key,speed] of [['w',25],['s',15],['a',15],['d',15],['r',15],['f',15]]){await page.evaluate(()=>mechaSamples.length=0);await page.keyboard.down(key);await page.waitForFunction(speed=>mechaSamples.some(s=>Math.abs(s.speed-speed)<.01),speed,{timeout:5000});await page.keyboard.up(key);await page.waitForTimeout(80);const samples=await page.evaluate(()=>mechaSamples);assert.ok(samples.some(s=>Math.abs(s.speed-speed)<.01),key+' speed '+JSON.stringify(samples.slice(-5)));assert.ok(samples.at(-1).speed<.01,key+' stop');}
 assert.ok(await page.evaluate(()=>mechaCraft.profile.mechaMuzzle.length===3));assert.equal(await page.locator('#profile').isDisabled(),true);
 const skinBatches=await page.evaluate(async()=>{
  const source=performance.getEntriesByType('resource').find(entry=>new URL(entry.name).pathname.endsWith('/studies/mecha-flight.js'));
  const {createMechaFlight}=await import(source.name),art=createMechaFlight(Driftworks);
  const state=mechaCraft.pose,view={state,world:{elapsedSeconds:0}};
  const defender={id:'paint-test',hp:1,mechaDefender:true,pose:state};
  return [art.bodyBatches(view),art.batches(view),art.npcBatches({combat:{time:0,enemies:[defender]}})].map(batches=>
   [false,true].every(equipment=>batches.some(b=>b.texture?.naturalWidth===2048&&
    b.stride===8&&(b.vertices[7]>.5)===equipment))&&
   batches.every(b=>b.vertices.length%((b.stride||6)*3)===0));
 });
 assert.deepEqual(skinBatches,[true,true,true],'player exterior, cockpit arms and defender batches carry painted armor and graphite equipment UVs');
 const shots=await page.evaluate(()=>mechaCraft.guns.fired);await page.keyboard.press('Space');await page.waitForTimeout(150);
 assert.equal(await page.evaluate(()=>mechaCraft.guns.fired),shots);
 await page.mouse.down();await page.waitForFunction(shots=>mechaCraft.guns.fired>shots,shots,{timeout:15000});await page.mouse.up();
 fs.mkdirSync('output/mecha-flight',{recursive:true});await page.screenshot({path:'output/mecha-flight/production.png'});assert.deepEqual(errors,[]);console.log('Production mecha startup, six-axis input, stopping, muzzle and scene passed.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
