const assert=require('node:assert/strict');
const {createFlight,dt}=require('../tools/headless.cjs');
for(const controls of [{stop:true},{boost:true,throttle:1,yaw:.7,pitch:.4}]){
 const f=createFlight({mission:'scramble',seed:29});
 let s=f.snapshot(),c=s.combat;
 assert.equal(s.world.asteroids.length,0);
 const wing=c.enemies.slice(0,3);
 assert(wing[0].pose.eye[0]<s.state.eye[0]);
 assert(wing[1].pose.eye[0]>s.state.eye[0]&&wing[2].pose.eye[0]>wing[1].pose.eye[0]);
 assert.equal(wing[0].pose.eye[1],wing[1].pose.eye[1]);
 assert.equal(wing[1].pose.eye[1],wing[2].pose.eye[1]);
 f.advance(.4,controls);c=f.snapshot().combat;
 assert(c.enemies[0].pose.velocity[1]>0);
 assert.equal(c.enemies[1].pose.velocity[1],0);
 assert.equal(c.enemies[2].pose.velocity[1],0);
 let hitTick=false;
 for(let tick=0;tick<720;tick++){
  c=f.snapshot().combat;
  const before=c.enemies[0].hp,hits=c.enemies[3].guns.hits;
  f.advance(dt,controls);c=f.snapshot().combat;
  if(tick===240)assert(c.enemies.slice(0,3).every(ship=>!ship.hangarLaunch),'All wingmen leave launch holds by 2.4 seconds');
  if(before>0&&c.enemies[0].hp===0){
   assert(c.enemies[3].guns.hits>hits,'Loss occurs on an actual projectile/hull contact');
   assert(c.enemies[3].guns.impacts.length>0,'Contact has a visible impact');
   assert(c.enemies[0].pose.eye[1]>47.5/f.DW.sim.METERS_PER_UNIT,'Victim clears the flight deck before impact');
   hitTick=true;
  }
 }
 assert(c.enemies.slice(1,3).every(ship=>!ship.hangarLaunch),'Wingmen use combat AI as soon as they clear the deck');
 assert(c.enemies.slice(1,3).some(ship=>Math.abs(ship.pose.velocity[0])+Math.abs(ship.pose.velocity[2])>5),'Wingmen maneuver instead of riding straight launch rails');
 assert(c.enemies.slice(6).reduce((n,ship)=>n+ship.guns.fired,0)>12,'Live furball fires real shots');
 assert(c.enemies.slice(6).some(ship=>ship.guns.hits>0),'Live battle shots connect');
 assert(hitTick,'The left fighter is hit independently of player maneuvering');
 assert.equal(c.enemies[0].hp,0);

 assert(c.wrecks.some(w=>w.id===c.enemies[0].id+'-wreck'));
 assert(f.transcript.some(l=>l.text.includes('ALL FIGHTERS')));
 assert.equal(c.playerKills||0,0,'Scripted attacker owns the kill');
 f.reset();assert.equal(f.snapshot().combat.scramble.beat,0);
 assert.equal(f.snapshot().combat.launchRadioStep,0);
 assert(f.snapshot().combat.enemies[0].hp>0);
}
// Negative control: removing the actual incoming shots must prevent the loss.
{
 const f=createFlight({mission:'scramble',seed:29});
 const gun=f.snapshot().combat.enemies[3].guns,step=f.DW.flightGuns.step;
 f.DW.flightGuns.step=function(guns,pose,weapon,trigger,...rest){
  return step(guns,pose,weapon,guns===gun?false:trigger,...rest);
 };
 f.advance(4.4,{stop:true});
 assert(f.snapshot().combat.enemies[0].hp>0,'No incoming bolt means no unexplained explosion');
 assert.equal(gun.hits,0);
}
{
 const f=createFlight({mission:'scramble',seed:29});
 const {combat,guns}=f.snapshot(),runtime=f.DW.flightMissionRuntime;
 const missiles=f.DW.flightMissiles.rack(combat.player);
 const fire={throttle:null,throttleRate:0,stop:true,fire:true,secondary:true};
 missiles.banks=[{name:'Tempest',ammo:2,capacity:200}];
 f.session.advance(dt,fire,f.config);
 assert.equal(guns.fired,0);
 assert.equal(missiles.fired,0);
 combat.time=8.1;
 assert.equal(runtime.launchRadioCue(combat,true),null);
 assert.match(runtime.launchRadioCue(combat,false).text,/ALL FIGHTERS/);
 assert.match(runtime.launchRadioCue(combat,false).text,/Plunging fire/);
 assert.equal(runtime.launchRadioCue(combat,false),null,'Loss cue waits for the casualty');
 combat.enemies[0].hp=0;
 assert.match(runtime.launchRadioCue(combat,false).text,/Two is gone/);
 assert.equal(runtime.launchRadioCue(combat,false).speaker,'LANCER THREE');
 assert.match(runtime.launchRadioCue(combat,false).text,/weapons free/);
 assert.equal(runtime.launchRadioCue(combat,true),null);
 assert.equal(runtime.launchWeaponsHeld(combat),true,'Hold lasts through the final call');
 f.session.advance(dt,fire,f.config);
 assert.equal(guns.fired,0);
 assert.equal(missiles.fired,0);
 assert.equal(runtime.launchRadioCue(combat,false),null);
 assert.equal(runtime.launchWeaponsHeld(combat),false);
 f.session.advance(dt,fire,f.config);
 assert(guns.fired>0);
 assert(missiles.fired>0);
}
console.log('PASS SCRAMBLE: staggered launch, real bolt/hull destruction, ordered radio, weapon release and reset');
