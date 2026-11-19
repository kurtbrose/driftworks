'use strict';
// Development-only rig integration; serve the repository on localhost:8000.
const assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[process.env.DRIFTWORKS_BROWSER_MODULES||process.cwd()]}));
(async()=>{
 const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined,headless:true});
 try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8000/studies/mecha-blockouts.html');await page.waitForFunction(()=>window.mechaMotion);
 assert.equal(await page.locator('#motion option').count(),7);
 assert.equal(await page.locator('#context').inputValue(),'vertical');
 assert.ok(await page.evaluate(()=>{const m=mechaBlockouts.models[0],b=mechaBlockouts.fighter.geometry.boundingBox;return Math.abs(m.userData.neutralHeight*m.scale.y-(b.max.z-b.min.z))<1e-6;}));
 const vertical=await page.evaluate(()=>({angle:mechaBlockouts.ships[0].rotation.x,depth:mechaBlockouts.ships[0].position.z,visible:mechaBlockouts.ships.filter(s=>s.visible).length}));assert.ok(Math.abs(vertical.angle-Math.PI/2)<1e-6);assert.equal(vertical.depth,0);assert.equal(vertical.visible,1);
 await page.selectOption('#context','group');assert.equal(await page.evaluate(()=>mechaBlockouts.ships[0].rotation.x),0);await page.selectOption('#context','vertical');
 assert.deepEqual(await page.evaluate(()=>({count:mechaHangar.crewCount,height:mechaHangar.crewHeight,instances:mechaHangar.crew.children.every(m=>m.isInstancedMesh&&m.count===6)})),{count:6,height:1.8,instances:true});
 await page.uncheck('#hangar');assert.equal(await page.evaluate(()=>mechaHangar.hangar.visible||mechaHangar.crew.visible),false);await page.check('#hangar');
 for(const design of ['0','1','2']){await page.selectOption('#design',design);
 for(const yaw of [-40,0,40]){await page.locator('#gun-yaw').fill(String(yaw));await page.waitForTimeout(50);
 const result=await page.evaluate(()=>({error:mechaMotion.error,reachable:mechaMotion.reachable}));assert.ok(result.reachable);assert.ok(result.error<.001);}}
 await page.uncheck('#arm-ik');await page.selectOption('#motion','CharacterArmature|Walk');await page.waitForTimeout(150);
 const pose=()=>page.evaluate(()=>mechaBlockouts.models[0].userData.limbs[0].thigh.quaternion.toArray());
 const before=await pose();await page.waitForTimeout(200);assert.notDeepEqual(await pose(),before);
 await page.click('#motion-pause');await page.waitForTimeout(50);const paused=await pose();await page.waitForTimeout(100);assert.deepEqual(await pose(),paused);
 await page.selectOption('#motion','');await page.check('#arm-ik');await page.waitForTimeout(50);assert.ok(await page.evaluate(()=>mechaMotion.error<.001));
 await page.click('#walk-review');await page.waitForTimeout(80);assert.equal(await page.locator('#motion-speed').inputValue(),'0.5');assert.equal(await page.locator('#arm-ik').isChecked(),false);
 await page.click('#pilot-mode');await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>mechaPilot.active),true);
 const origin=await page.evaluate(()=>mechaPilotState.position);await page.keyboard.down('w');await page.waitForTimeout(150);await page.keyboard.up('w');await page.waitForTimeout(50);const moved=await page.evaluate(()=>mechaPilotState.position);assert.ok(Math.abs(moved[2]-origin[2])>0.1);await page.waitForTimeout(80);assert.deepEqual(await page.evaluate(()=>mechaPilotState.position),moved);
 await page.keyboard.press('Escape');await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>mechaPilot.active),false);
 assert.deepEqual(errors,[]);console.log('Mecha borrowed motion, pause, and three-design arm IK passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
