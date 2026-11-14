'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createFlight}=require('../tools/headless.cjs');
const flight=createFlight({mission:'fleet-evacuation',seed:29}),DW=flight.DW;
// The production capital facade is browser-owned; exercise it without a GPU,
// using its actual simulation, asset and visual geometry rather than dummy rigs.
const context=vm.createContext({window:{Driftworks:DW},console});
for(const file of ['assets/ships/aegis-kit/flight-rig.js','src/aegis-sim.js','src/aegis-visual.js','src/aegis-battle.js','experiments/aegis-flight.js','experiments/convoy-scenery.js'])vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8'),context,{filename:file});
DW.flightMissions.current=()=>DW.flightMissions.resolve('fleet-evacuation');
const rig=DW.convoyScenery.createArrivalFleet(),view=flight.snapshot();rig.reset(view.combat);
const plan=view.combat.convoy.evacuation,U=DW.sim.METERS_PER_UNIT;
assert.equal(rig.geometry().length,0,'Patrol does not reveal either capital');
assert.equal(plan.capitals[0].mainBatteryClear,false,'Remote Harrow is not a local main-battery target');
if(view.combat.convoy.director.attention){
 plan.warningAt=22;plan.incidentAt=28;view.combat.convoy.director.attention.phase='ready';
 view.combat.time=view.combat.convoy.elapsed=28;DW.convoyMission.step(view.combat,0);
}
view.combat.time=view.combat.convoy.elapsed=32;DW.convoyMission.step(view.combat,0);
const remote=rig.geometry();assert(remote.length>0&&remote.every(batch=>DW.wormholes.resolve(batch).region===1&&DW.wormholes.resolve(batch).lensCenter===plan.capitals[1].position),'Remote capital supplies its real chart and shared optical hull center');assert.equal(rig.telemetry().shots,0);
const remoteBuffers=remote.map(batch=>batch.vertices),remoteOwner=remote[0].placement;
assert(remoteOwner.portalClip,'Registered staged remote capital retains its source aperture mask');
rig.geometry({region:1});assert.equal(remoteOwner.portalClip,undefined,'Harrow is unmasked when viewed directly in its own space');rig.geometry();
const portal=view.combat.convoy.arrivalPortal;
view.combat.time=portal.opensAt;
rig.geometry();assert.equal(remoteOwner.visible,false,'Remote capital is hidden before its aperture opens');
view.combat.time=portal.opensAt+1;rig.geometry();assert.equal(remoteOwner.visible,true);
assert(DW.wormholes.skyView(view.combat.wormholes,0,view.combat.time,U).radius<650,'Opening radius gates remote hull visibility through the shared compositor');
view.combat.time=portal.closesAt;rig.geometry();assert.equal(remoteOwner.visible,false,'Closed aperture cannot leak a remote hull');
view.combat.time=32;
plan.rescueAt=96;plan.bastionClearAt=116;plan.exit.opensAt=96;
view.combat.time=view.combat.convoy.elapsed=96;DW.convoyMission.step(view.combat,0);
const gap=Math.hypot(...plan.exit.position.map((v,k)=>(v-portal.position[k])*U));
assert(gap>=plan.exit.radiusM+portal.radiusM+250-1e-6,'Rescue and hostile mouths must have disjoint physical volumes with clearance');
const atOpening=rig.geometry(),openingOwners=[...new Set(atOpening.map(batch=>batch.placement))];
assert(openingOwners.some(owner=>owner.visible===false),'A newly opening rescue mouth cannot reveal its capital at zero aperture');
view.combat.time=view.combat.convoy.elapsed=97;
const growing=rig.geometry().filter(batch=>batch.placement.visible&&batch.placement.portalClip);
assert(growing.some(batch=>batch.placement.portalClip[3]<plan.exit.radiusM/U),'Remote geometry uses the growing aperture, not a full-size hole');
view.combat.time=view.combat.convoy.elapsed=99;
const geometry=rig.geometry(),buffers=geometry.map(batch=>batch.vertices);assert(geometry.length>remote.length);assert(geometry.some(batch=>DW.wormholes.resolve(batch).clipPlane),'Bastion emerges across the rescue plane');
const owner=geometry.find(batch=>DW.wormholes.resolve(batch).clipPlane).placement;
assert.equal(owner.lensCenter,plan.capitals[0].position,'Bastion hull parts share one optical center instead of individual component pivots');
assert.equal(owner.lensRadius,750,'Bastion hull and plumes share finite-body optics');
const plumes=rig.effects(view.state,false);assert(plumes.length>0);assert(plumes.filter(batch=>!batch.independent).every(batch=>batch.placement===owner||batch.placement===remoteOwner),'capital hull and effects have one owner');
const b=plan.capitals[0],target=view.combat.enemies.find(ship=>ship.team==='enemy');assert(target);
// Isolate local support well clear of both mouth volumes. Gun positions inside
// an excised mouth are not valid local firing positions.
b.position.splice(0,3,...plan.exit.position.map((v,k)=>v+(k===0?10000/U:0)));
target.hp=target.maxHp=10000;target.shield=0;const local=[-650,-500,220],co=Math.cos(b.heading),si=Math.sin(b.heading);
target.pose.eye=b.position.map((v,k)=>v+([co*local[0]-si*local[1],si*local[0]+co*local[1],local[2]][k])/U);
target.pose.velocity=[0,0,0];
view.combat.enemies=view.combat.enemies.filter(ship=>ship.team==='ally'||ship===target);DW.flightSim.collisionChanged(view.combat);
target.pose.region=1;DW.flightSim.collisionChanged(view.combat);const shotsBefore=rig.telemetry().capitals[0].shots;
for(let i=0;i<120;i++)rig.step(1/30,view);
assert.equal(rig.telemetry().capitals[0].shots,shotsBefore,'Point defense must not fire at same-coordinate craft in another space');
assert(rig.telemetry().mounts.filter(m=>m.kind!=='heavy').every(m=>m.targetId!==target.id));
target.pose.region=0;DW.flightSim.collisionChanged(view.combat);
for(let i=0;i<600;i++)rig.step(1/30,view);
const liveEffects=rig.effects(view.state,false),rounds=liveEffects.filter(batch=>batch.independent);assert(rounds.some(batch=>batch.vertices.length>0),'Actual capital rounds reach the effect renderer');assert(rounds.every(batch=>!batch.placement&&batch.lensCenter),'Rounds own their physical space and optical center rather than the firing hull mask');
assert(rounds.some(batch=>batch.region===1&&batch.vertices.length),'Remote capital rounds are submitted through the mouth before crossing');
const returnRounds=rig.effects({...view.state,region:1},false).filter(batch=>batch.independent);assert(returnRounds.some(batch=>batch.region===0&&batch.vertices.length),'Local rounds remain visible to the return observer');
const report=rig.telemetry();assert(report.shots>0&&report.hits>0,'Bastion provides actual point-defense support after arriving');assert(target.hp<10000);assert.equal(report.launches,0);
assert(report.mounts.slice(0,24).filter(m=>m.kind==='heavy').every(m=>m.shots===0),'Bastion does not fire at remote capital coordinates');
view.combat.enemies=view.combat.enemies.filter(ship=>ship.team==='ally');DW.flightSim.collisionChanged(view.combat);
const quietShots=rig.telemetry().capitals[0].shots;for(let i=0;i<300;i++)rig.step(1/30,view);assert.equal(rig.telemetry().capitals[0].shots,quietShots,'No live fighter targets means no fresh volleys during extraction');
assert.equal(rig.geometry(),geometry);assert(rig.geometry().every((batch,i)=>batch.vertices===buffers[i]));assert(remoteBuffers.every(buffer=>geometry.some(batch=>batch.vertices===buffer)),'Arrival retains shared immutable buffers');
const remoteState=plan.capitals[1];assert.equal(remoteState.region,1,'Remote capital retains physical space membership after rig reset');
const rayStart=remoteState.position.map((v,k)=>v+(k===0?2000/U:0)),rayEnd=remoteState.position.map((v,k)=>v-(k===0?2000/U:0));
const remoteRound={region:1,position:rayStart,direction:[-1,0,0],weapon:DW.retailWeapons[0],age:0};
const remoteContact=rig.hit(rayStart,rayEnd,remoteRound);assert(remoteContact,'Remote capital participates in collision in its own space');
const integrityBefore=remoteState.integrity;assert(rig.damage(remoteContact,10,view.combat,1));assert(remoteState.integrity<integrityBefore,'Region-aware impact damages the remote capital');
// Actual freighter assets retain shared buffers but own distinct optical images.
const root=require('node:path').join(__dirname,'..'),meta=JSON.parse(fs.readFileSync(require('node:path').join(root,'assets/ships/industrial-kit/convoy-flight.json'),'utf8')),bytes=fs.readFileSync(require('node:path').join(root,'assets/ships/industrial-kit/convoy-flight.bin'));
DW.convoyScenery.install(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const cargo=DW.convoyScenery.geometry(view.combat),liveCargo=view.combat.convoy.ships.filter(ship=>ship.hull>0&&!ship.arrived);
assert(cargo.length&&liveCargo.length);
for(const ship of liveCargo){const parts=cargo.filter(batch=>batch.placement.lensCenter===ship.position);assert(parts.length,'Each freighter has its own return-view image');assert(parts.every(batch=>batch.placement.region===0&&!batch.instanceOffsets&&batch.basis.length===9));}
const repeatCargo=DW.convoyScenery.geometry(view.combat);assert(cargo.every((batch,i)=>batch.vertices===repeatCargo[i].vertices),'Freighter optical images reuse immutable mesh buffers');
const cargoEffects=DW.convoyScenery.effects(view.combat,{...view.state,region:1});assert(cargoEffects.filter(batch=>batch.placement).every(batch=>liveCargo.some(ship=>ship.position===batch.placement.lensCenter)),'Freighter engines share their ship optical center');
const initial=b.position.slice();DW.convoyBattle.updateEvacuation(view.combat,1);assert.notDeepEqual(rig.telemetry().capitals[0].position,initial,'Renderer observes mission-owned movement');
flight.reset();const reset=flight.snapshot();rig.reset(reset.combat);assert.equal(rig.geometry().length,0);assert(rig.telemetry().capitals.every(ship=>ship.integrity===20000));
reset.combat.convoy.complete=true;const shots=rig.telemetry().shots;rig.step(1/30,reset);assert.equal(rig.telemetry().shots,shots);
console.log('PASS staged evacuation capitals: hidden patrol, remote aperture, Bastion arrival plane, actual PD support, finite hangars, immutable geometry and replacement-state reset',JSON.stringify({shots:report.shots,hits:report.hits}));
