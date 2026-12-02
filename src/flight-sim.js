(function () {
    'use strict';
    /** @typedef {import('../src/types').DriftworksNamespace} DriftworksNamespace */
    /** @typedef {import('./flight-sim-types').Vector} Vector */
    /** @typedef {import('../experiments/types').Identity} Identity */
    /** @typedef {import('./flight-combat-types').Combat} Combat */
    /** @typedef {import('./flight-combat-types').RadioEvent} RadioEvent */
    /** @typedef {import('./flight-sim-types').Pose} Pose */
    /** @typedef {import('./flight-sim-types').FlightState} FlightState */
    /** @typedef {import('./flight-sim-types').FlightInput} FlightInput */
    /** @typedef {import('./flight-combat-types').Craft} Craft */
    /** @typedef {import('./flight-combat-types').Weapon} Weapon */
    /** @typedef {import('./flight-combat-types').Bolt} Bolt */
    /** @typedef {import('./flight-combat-types').TerrainHit} TerrainHit */
    /** @typedef {import('./flight-combat-types').Hit} Hit */
    /** @typedef {import('./flight-combat-types').ArtCraft} ArtCraft */
    /** @typedef {import('../experiments/types').Batch} Batch */
    /** @typedef {import('./flight-combat-types').Guns} Guns */
    var DW = /** @type {Required<DriftworksNamespace>} */ (window.Driftworks), U = DW.sim.METERS_PER_UNIT;
    var opponentPolicy=DW.flightOpponent;
    var intercept=opponentPolicy.intercept,steer=opponentPolicy.steer,trackAim=opponentPolicy.trackAim,decide=opponentPolicy.decide,progressFreeSpace=opponentPolicy.progressFreeSpace;
    var geometry=DW.flightBlockout.geometry;
    var collision = DW.flightCollision;
    if (!collision) throw new Error('Flight collision module did not load.');
    // Compatibility exports delegate to the modules that own collision and combat.
    var sphereHit=collision.sphereHit, hullHit=collision.hullHit;
    var combat=DW.flightCombat;
    var shieldContacts=combat.shieldContacts, damageCraft=combat.damageCraft;
    var damagePlayer=combat.damagePlayer, trace=combat.trace, radioEvent=combat.radioEvent;
    var setCollisionMode=collision.setMode,collisionBatch=collision.batch;
    var collisionChanged=collision.changed,collisionStats=collision.stats;
    var collisionRadius=collision.radius,collisionNearby=collision.nearby;
    /** @param {Combat} combat */
    function mission(combat){return DW.flightMissions.resolve(combat.mode);}
    /** @param {Combat} t @returns {import('./flight-combat-types').ShotSpace} */
    function shotSpace(t){return t.wormholes&&t.wormholes.length?{links:t.wormholes,time:t.time}:t.player.pose.curvature||(mission(t).sky.thinShell?'thin-shell':!!mission(t).sky.wormhole);}
    /** @param {Combat} combat */
    function openingPending(combat){return DW.flightMissionRuntime.openingPending(combat);}
    /** @param {Vector} a @param {Vector} b */
    function add(a, b) {
        return a.map(function (x, i) {
            return x + b[i];
        });
    }
    /** @param {Vector} a @param {Vector} b */
    function sub(a, b) {
        return a.map(function (x, i) {
            return x - b[i];
        });
    }
    /** @param {Vector} v @param {number} n */
    function scale(v, n) {
        return v.map(function (x) {
            return x * n;
        });
    }
    /** @param {Vector} a @param {Vector} b */
    function dot(a, b) {
        return a.reduce(function (s, x, i) {
            return s + x * b[i];
        }, 0);
    }
    /** @param {Vector} v */
    function length(v) {
        return Math.hypot.apply(null, v);
    }
    /** @param {Vector} v */
    function unit(v) {
        var n = length(v);
        return n > 1e-8 ? scale(v, 1 / n) : [0, 1, 0];
    }
    /** @param {Vector} a @param {Vector} b */
    function cross(a, b) {
        return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    }
    /** @param {Pose} pose @param {Vector} target */
    function spaceDelta(pose,target){if(!pose.curvature)return sub(target,pose.eye);var path=DW.flightHyperbolic.path(pose.eye,target,pose.curvature);return scale(path.direction,path.distance);}
    /** @param {Pose} pose @param {Vector} vector */
    function offset(pose,vector){return pose.curvature?DW.flightHyperbolic.offset(pose.eye,vector,pose.curvature):add(pose.eye,vector);}
    // Cast slots also own the recurring voices; names stay stable across waves.
    var pilotCallsigns = DW.flightMissions.resolve().encounter.callsigns;
    /** @param {Identity | null} [craft] */
    function callsign(craft) {
        if (!craft || craft.id === 'control')
            return 'Control';
        if (craft.callsign)
            return craft.callsign;
        return typeof craft.index === 'number' && Number.isFinite(craft.index) ? pilotCallsigns[Math.abs(Math.floor(craft.index)) % pilotCallsigns.length] : 'Unknown';
    }
    /** Every participant owns its pose, defenses, weapons and collision shape.
     * @param {string} id @param {FlightState} pose @param {string} team @returns {Craft} */
    function createCraft(id, pose, team) {
        return { id: id, index: 0, callsign: id, team: team, controller: 'input', pose: pose,
            profile: DW.arcade.profiles[0], hp: 100, maxHp: 100, shield: 120, maxShield: 120,
            collision: { kind: 'sphere', radiusM: 7 }, weaponIndex: 0, pilot: '', skill: 0, mode: 'idle', decision: 0,
            until: 0, goal: pose.eye.slice(), guns: DW.flightGuns.create(), damagedAt: -100,
            hitFlash: 0, fire: false, targetId: null, retarget: 0 };
    }
    /** @param {Craft} craft @param {import('./flight-sim-types').Demand} controls @param {number} dt */
    function stepInput(craft, controls, dt) {
        if (craft.hp <= 0) { craft.fire = false; return; }
        var state = craft.pose;
        if (controls.throttle !== null) state.throttle = controls.throttle;
        state.throttle = Math.max(-1, Math.min(1, state.throttle + controls.throttleRate * dt * .5));
        if (controls.stop) state.throttle = 0;
        if(craft.profile.mecha)state.throttle=controls.stop?0:Math.max(-1,Math.min(1,controls.throttle===null?controls.throttleRate:controls.throttle));
        craft.fire = controls.fire;
        if(DW.flightMissiles)DW.flightMissiles.input(craft,controls);
        DW.arcade.step(state, craft.profile, controls, dt);
    }
    /** Shared manual/duel tick: controlled movement, combat/NPCs, then controlled guns.
     * The optional observer samples metrics after combat and before controlled gun damage.
     * Scenery rotation, contact, audio, clocks and termination belong to the caller.
     * @param {Combat} t @param {import('./flight-sim-types').Demand} controls @param {Weapon} weapon
     * @param {number} dt @param {number} radius @param {TerrainHit} [terrainHit]
     * @param {() => void} [afterCombat] @param {() => void} [afterMovement] @param {TerrainHit} [sightHit] */
    function stepControlled(t, controls, weapon, dt, radius, terrainHit, afterCombat, afterMovement, sightHit) {
        var craft = t.player, pose = craft.pose, guns = craft.guns;
        var missilesBefore=DW.flightMissiles?DW.flightMissiles.rack(craft).fired:0;
        var convoyCraft=t.convoy?participants(t).map(function(c){return c.pose.eye.slice();}):null;
        var convoyShips=t.convoy?t.convoy.ships.map(function(s){return s.position.slice();}):null;
        var transit=t.convoy?.transitNavigation;
        var previousRegions=transit&&t.convoy?{craft:participants(t).map(function(c){return c.pose.region||0;}),ships:t.convoy.ships.map(function(s){return s.region||0;})}:undefined;
        var travelers=/** @type {import('./flight-sim-types').Pose[]} */(t.wormholes?[pose,...t.enemies.map(function(c){return c.pose;}),...t.wrecks.map(function(c){return c.pose;})]:[]);
        var beforeTravel=travelers.map(function(p){return p.eye.slice();});
        DW.flightSim.stepInput(craft, controls, dt);
        var hullBefore = t.hull, shieldBefore = t.shield, hitBefore = t.lastHit;
        DW.flightSim.step(t, pose, dt, radius, terrainHit, function(){
            var changed=false;travelers.forEach(function(p,i){if(DW.wormholes.travel(t.wormholes||[],beforeTravel[i],p,t.time,U))changed=true;});
            if(changed){t.targetId=null;t.targetLocked=false;DW.flightSim.collisionChanged(t);}
            if(afterMovement)afterMovement();
        },sightHit);
        var convoyImpact=convoyCraft&&convoyShips?DW.convoyMission.collide(t,convoyCraft,convoyShips,dt,previousRegions):false;
        var playerDamaged = t.hull < hullBefore || t.shield < shieldBefore;
        if (afterCombat) afterCombat();
        var firedBefore = guns.fired, hitsBefore = guns.hits;
        // Finish the gun tick after death to age existing bolts; suppress new fire.
        collisionBatch(t,function(){DW.flightGuns.step(guns, pose, weapon, !mission(t).weaponsDisabled && !t.dead && !openingPending(t) && !DW.flightMissionRuntime.launchWeaponsHeld(t) && controls.fire, dt, function (start, end, bolt) {
            return DW.flightSim.trace(t, start, end, bolt, 'player', terrainHit, pose);
        }, function () { return DW.flightSim.convergencePoint(t, craft, weapon, terrainHit); }, craft.profile.gunMounts, DW.flightSim.gunAnchors(craft), shotSpace(t));});
        return { playerDamaged: playerDamaged, fired: guns.fired > firedBefore || !!DW.flightMissiles&&DW.flightMissiles.rack(craft).fired>missilesBefore,
            impact: convoyImpact || guns.hits > hitsBefore || t.lastHit > hitBefore };
    }
    /** @param {Combat} t @returns {Craft[]} */
    function participants(t) { return [t.player].concat(t.enemies); }
    /** Apply shared flight/duel model choices before stepping or rendering.
     * @param {Combat} t @param {string} ally @param {string} enemy */
    function configureHulls(t, ally, enemy) {
        t.useHullModels = true;
        t.hullModels = { ally: ally, enemy: enemy };
        participants(t).forEach(function (craft) {
            if(craft.mechaDefender||craft.profile.mecha){craft.collision={kind:'sphere',radiusM:6.4};return;}
            var selection = (craft.team || 'enemy') === 'ally' ? ally : enemy;
            var id = DW.shipPackModels.craftModel(craft, selection, t.wave).id;
            if (craft.collision.kind === 'model' && craft.collision.modelId === id) return;
            craft.collision = { kind: 'model', modelId: id };
            // Surface marks belong to their original mesh.
            craft.scorches = [];
        });
    }
    /** @param {Craft} craft @returns {Vector[] | undefined} */
    function gunAnchors(craft) {
        if(craft.profile.mecha&&craft.profile.mechaMuzzle)return [craft.profile.mechaMuzzle];
        if (craft.collision.kind !== 'model') return undefined;
        var entry = DW.shipPackModels.find(craft.collision.modelId);
        return DW.shipPackModels.gunAnchors(entry ? entry.model : DW.shipPackModels.craftModel(craft, '', 1));
    }
    /** @param {Combat} t @param {FlightState} pose */
    function bindPlayer(t, pose) { t.player.pose = pose; return t.player; }
    /** @param {string} mode @returns {Combat} */
    function create(mode) {
        var player = createCraft('player', DW.arcade.create(0), 'ally');
        var t = /** @type {Combat} */ ({ mode: mode || 'training', openingStep: 0, roundOver: false, enabled: true, time: 0, wave: 0, countdown: 3,
            player: player, enemies: [], wrecks: [], kills: 0, targetId: null, targetLocked: false, slots: [], slotTimer: 0,
            flashes: [], radioEvents: [], radioSerial: 0, playerKills: 0, configured: false, hull: 100, shield: 120, lastHit: -100, hitFlash: 0, dead: false });
        // Compatibility views for the HUD and older local callers; craft state is canonical.
        Object.defineProperties(t, {
            hull: { enumerable: false, get: function () { return t.player.hp; }, set: function (/** @type {number} */ v) { t.player.hp = v; } },
            shield: { enumerable: false, get: function () { return t.player.shield || 0; }, set: function (/** @type {number} */ v) { t.player.shield = v; } },
            maxHull: { enumerable: false, get: function () { return t.player.maxHp; }, set: function (/** @type {number} */ v) { t.player.maxHp = v; } },
            maxShield: { enumerable: false, get: function () { return t.player.maxShield; }, set: function (/** @type {number} */ v) { t.player.maxShield = v; } },
            lastHit: { enumerable: false, get: function () { return t.player.damagedAt; }, set: function (/** @type {number} */ v) { t.player.damagedAt = v; } },
            hitFlash: { enumerable: false, get: function () { return t.player.hitFlash || 0; }, set: function (/** @type {number} */ v) { t.player.hitFlash = v; } },
            dead: { enumerable: false, get: function () { return t.player.hp <= 0; }, set: function (/** @type {boolean} */ v) { t.player.hp = v ? 0 : t.player.hp || t.player.maxHp; } }
        });
        return t;
    }
    /** First supported default primary; unsupported subsystem weapons are not approximated.
     * @param {import('./flight-sim-types').Profile} profile */
    function defaultWeapon(profile) {
        var found = (profile.defaultWeapons || []).map(function (name) { return DW.retailWeapons.findIndex(function (w) { return w.name === name; }); }).find(function (i) { return i >= 0; });
        return found === undefined ? 0 : found;
    }
    /** @param {Combat} t @param {import('./flight-sim-types').Profile} profile @param {boolean} [unshielded] */
    function configure(t, profile, unshielded) {
        t.configured = true;
        t.player.profile = profile;
        t.player.weaponIndex = defaultWeapon(profile);
        t.maxHull = profile.hull === undefined ? 100 : profile.hull;
        t.maxShield = unshielded ? 0 : profile.shield === undefined ? 120 : profile.shield;
        t.hull = t.maxHull; t.shield = t.maxShield;
        if(DW.flightMissiles)DW.flightMissiles.reset(t.player);
    }
    /** @param {Craft} e @param {import('./flight-sim-types').Profile} profile @param {number} weaponIndex @param {boolean} [unshielded] */
    function equip(e, profile, weaponIndex, unshielded) {
        e.profile = profile; e.maxHp = profile.hull === undefined ? 90 : profile.hull; e.hp = e.maxHp;
        e.maxShield = unshielded ? 0 : profile.shield || 0; e.shield = e.maxShield; e.weaponIndex = weaponIndex;
        if(DW.flightMissiles)DW.flightMissiles.reset(e);
    }
    /** @param {Pick<Combat, 'enemies'>} t */
    function alive(t) {
        return t.enemies.filter(function (e) {
            return e.hp > 0;
        });
    }
    /** @param {Pose} pose @param {Vector} direction */
    function face(pose, direction) {
        var forward = unit(direction), reference = Math.abs(forward[2]) > .95 ? [0, 1, 0] : [0, 0, 1];
        pose.right = unit(cross(forward, reference));
        pose.up = unit(cross(pose.right, forward));
        pose.back = scale(forward, -1);
    }
    var encounterGeometry={face:face,add:add,scale:scale,unit:unit};
    /** @param {Combat} t @param {FlightState} player @param {number} radius */
    function spawn(t, player, radius) {
        bindPlayer(t, player);
        t.wave++;
        t.countdown = 0;
        t.slotTimer = 0;
        t.slots = [];
        var count = mission(t).sky.convoyRoute ? 0 : mission(t).encounter.count || Math.min(6,t.wave+2);
        t.roundOver = false;
        var retainedAllies=t.hangarSupport?t.enemies.filter(function(e){return e.hp>0&&e.team==='ally';}):[];
        t.enemies = [];
        // Stagger both wings within two seconds, even in large encounters.
        for (var i = 0; i < count; i++) {
            var pose = DW.arcade.create(radius), lateral = (i - (count - 1) / 2) * 180;
            pose.eye = add(player.eye, add(scale(player.back, -(350 + i * 65) / U), add(scale(player.right, lateral / U), scale(player.up, (85 + (i % 2) * 65) / U))));
            var safe = radius + 90 / U;
            if (!mission(t).emptySpace&&length(pose.eye) < safe)
                pose.eye = scale(unit(pose.eye), safe);
            face(pose, sub(player.eye, pose.eye));
            pose.throttle = .6;
            var skill = Math.min(2, Math.floor((t.wave - 1 + i) / 3));
            t.enemies.push(Object.assign(createCraft('wave-' + t.wave + '-' + i, pose, 'enemy'), {
                controller: 'ai', opponentStyle:t.opponentStyle||'baseline', collision: { kind: 'sphere', radiusM: 9 }, shield: 0, maxShield: 0,
                index: i, callsign: mission(t).encounter.callsigns[i] || callsign({ index: i }), profile: DW.arcade.profiles[i % 3 === 1 ? 1 : 0],
                hp: 90, maxHp: 90, pilot: ['Rookie', 'Veteran', 'Ace'][skill], skill: skill,
                mode: 'approach', decision: (i % 16) * .13, goal: player.eye.slice()
            }));
            if (t.configured) {
                var craft = t.enemies[t.enemies.length - 1];
                equip(craft, craft.profile, defaultWeapon(craft.profile));
            }
        }
        if (mission(t).encounter.kind==='furball') {
            // Two opposing wings meet above the near side of the asteroid.
            var center = add(player.eye, add(scale(player.back, -450 / U), scale(player.up, 40 / U)));
            if (!mission(t).emptySpace&&length(center) < radius + 100 / U)
                center = scale(unit(center), radius + 100 / U);
            var wingSize=Math.ceil(count/2);
            t.enemies.forEach(function (e, i) {
                e.team = i < wingSize ? 'ally' : 'enemy';
                var side = i < wingSize ? -1 : 1, j = i % wingSize;
                e.pose.eye = add(center, add(scale(player.right, side * (300 + (j % 2) * 80) / U), add(scale(player.back, (j - (wingSize-1)/2) * 65 / U), scale(player.up, ((j % 3) - 1) * 85 / U))));
                face(e.pose, sub(center, e.pose.eye));
                e.pose.throttle = .85;
                e.pose.velocity = scale(e.pose.back, -45);
                e.goal = center.slice();
                e.targetId = null;
                e.retarget = 0;
            });
        }
        if((t.mode==='battle'||mission(t).combatSandbox)) {
            var half=Math.ceil(count/2);
            t.enemies.forEach(function(e,i){
                var local=i%half, zone=mission(t).combatSandbox?0:Math.floor(local/3), slot=local%3;
                var lane=mission(t).combatSandbox?[0,1950,475]:zone===0?[0,450,100]:zone===1?[-1600,1800,650]:zone===2?[1600,2000,1000]:zone===3?[-2600,3600,1200]:[2500,3900,700];
                var home=add(player.eye,add(scale(player.right,lane[0]/U),add(scale(player.back,-lane[1]/U),scale(player.up,lane[2]/U))));
                e.battleZone={id:zone,center:home,radiusM:1000};
                // Independent approach positions and headings, never a rigid formation.
                var side=e.team==='ally'?-1:1, jitter=i*2.399963;
                e.pose.eye=add(home,add(scale(player.right,(side*280+Math.sin(jitter)*140)/U),add(scale(player.back,Math.cos(jitter)*230/U),scale(player.up,Math.sin(jitter*1.7)*180/U))));
                face(e.pose,sub(add(home,scale(player.up,Math.sin(jitter)*70/U)),e.pose.eye));
                e.pose.velocity=scale(e.pose.back,-(40+slot*11));
                e.goal=home.slice();e.decision=(i%7)*.09;
            });
        }
        var reserve=mission(t).encounter.reinforcements,art=mission(t).encounter.craftModels||[];
        if(reserve){
            var half=Math.ceil(count/2),split=reserve.rosterSplit;
            t.rosterNext={ally:half,enemy:half};t.replacementSerial=0;
            t.enemies.forEach(function(e,i){e.index=i<half?i:split+i-half;e.callsign=mission(t).encounter.callsigns[e.index];});
        }
        t.enemies.forEach(function(e){if(art.length)e.modelId=art[e.index%art.length]||undefined;});
        if (t.useHullModels) t.enemies.forEach(function (e) {
            var selection = t.hullModels ? ((e.team || 'enemy') === 'ally' ? t.hullModels.ally : t.hullModels.enemy) : 'mixed';
            e.collision = { kind: 'model', modelId: DW.shipPackModels.craftModel(e, selection, t.wave).id };
        });
        if(t.hangarSupport)t.enemies=t.enemies.filter(function(e){return e.team!=='ally';}).concat(retainedAllies);
        t.launchRadioStep=mission(t).launchOpening?.radio.length ? 0 : undefined;
        if(t.mode==='scramble')DW.scrambleEncounter.start(t,player,encounterGeometry,{
            create:createCraft,
            equipDefault:function(craft){equip(craft,craft.profile,defaultWeapon(craft.profile));}
        });
        if(t.mode==='convoy'||t.mode==='fleet-evacuation'||mission(t).sky.convoyRoute)DW.convoyMission.start(t,player);
        if(t.mode==='evacuation')DW.evacuationMission.start(t,player);
        if(t.mode==='ellis'||t.mode==='thin-shell')t.enemies.forEach(function(e,i){
            var region=i%4>=2?1:0,shift=(region-(player.region||0))*12000/U;
            e.pose.region=region;e.pose.eye[0]+=shift;e.goal[0]+=shift;
        });
        if(player.curvature)t.enemies.forEach(function(e){e.pose.curvature=player.curvature;e.pose.eye=DW.flightHyperbolic.offset(player.eye,sub(e.pose.eye,player.eye),player.curvature||650);e.goal=DW.flightHyperbolic.offset(player.eye,sub(e.goal,player.eye),player.curvature||650);});
        var target = t.enemies.find(function (e) {
            return e.team !== 'ally'&&(mission(t).sky.wormhole||(e.pose.region||0)===(t.player.pose.region||0));
        });
        t.targetId = target ? target.id : null;
        t.targetLocked = false;
    }
    /** @type {WeakMap<Combat,number>} */var nextTeamAssessment=new WeakMap();
    /** Objectives steer loose teams, not actors. Existing dogfight steering owns combat.
     * @param {Combat} t @param {Craft[]} roster */
    function objectiveTeams(t,roster){
        if(t.mode!=='battle'||t.convoy||mission(t).combatSandbox||!t.fighterObjectives)return;
        if(t.time<(nextTeamAssessment.get(t)||0))return;nextTeamAssessment.set(t,t.time+.5);
        var objectives=t.fighterObjectives.filter(function(o){return o.active;});
        /** @type {Map<string,Craft[]>} */var teams=new Map();
        roster.forEach(function(c){
            if(c.hp<=0||c.controller==='input'||c.mechaDefender||c.hangarLaunch)return;
            var subjects=objectives.filter(function(o){return o.team===c.team&&o.region===(c.pose.region||0);});
            if(!subjects.length){if(c.fighterOrder){delete c.fighterOrder;delete c.battleZone;c.decision=0;c.retarget=0;}return;}
            if(!c.fighterOrder){
                // Initial roster forms five independent teams. Reinforcements fill casualties first.
                var counts=[0,0,0,0,0];roster.forEach(function(other){if(other.hp>0&&other.team===c.team&&other.fighterOrder)counts[other.fighterOrder.wing]++;});
                var wing=c.battleZone?c.battleZone.id%5:counts.indexOf(Math.min.apply(null,counts));
                var subject=subjects.reduce(function(a,b){return length(sub(a.position,c.pose.eye))<length(sub(b.position,c.pose.eye))?a:b;});
                c.fighterOrder={wing:wing,role:wing===0?'close-guard':wing<3?'screen':wing===3?'interceptor':'reserve',objectiveId:subject.id,focusId:null,reassessAt:0};
            }
            var key=c.team+':'+(c.pose.region||0)+':'+c.fighterOrder.wing;
            var team=teams.get(key)||[];team.push(c);teams.set(key,team);
        });
        /** @type {Map<string,number>} */var assigned=new Map();
        teams.forEach(function(members){
            const order=members[0].fighterOrder;if(!order)return;
            var own=members[0],region=own.pose.region||0;
            const subject=objectives.find(function(o){return o.id===order.objectiveId&&o.region===region;})||objectives.find(function(o){return o.team===own.team&&o.region===region;});if(!subject)return;
            var threats=roster.filter(function(c){return c.hp>0&&c.team!==own.team&&(c.pose.region||0)===region&&length(sub(c.pose.eye,subject.position))*U<(order.role==='close-guard'?1700:4500);});
            var focus=threats.find(function(c){return c.id===order.focusId;});
            if(!focus||t.time>=order.reassessAt){
                var score=Infinity;focus=undefined;
                for(var c of threats){
                    var distance=length(sub(c.pose.eye,subject.position))*U;
                    var defending=order.role==='reserve'&&roster.some(function(friend){return friend.hp>0&&friend.team===own.team&&friend.id===c.targetId;});
                    var value=distance+(assigned.get(c.id)||0)*900-(defending?1400:0);
                    if(value<score){score=value;focus=c;}
                }
                order.focusId=focus?focus.id:null;order.reassessAt=t.time+6;
            }
            if(focus)assigned.set(focus.id,(assigned.get(focus.id)||0)+members.length);
            var forward=[-Math.cos(subject.heading),-Math.sin(subject.heading),0],side=[-forward[1],forward[0],0];
            var toward=focus?unit(sub(add(focus.pose.eye,scale(focus.pose.velocity,2/U)),subject.position)):forward;
            var distance=focus?length(sub(focus.pose.eye,subject.position))*U:0;
            var reach=order.role==='close-guard'?0:order.role==='screen'?Math.min(1200,distance*.45):order.role==='interceptor'?Math.max(0,distance-600):Math.min(1700,distance*.6);
            var flank=order.wing===1?-850:order.wing===2?850:order.role==='close-guard'?-650:order.role==='reserve'?450:0;
            // Stay above the capital's broad hull. Screen offsets rotate with its heading.
            var center=add(subject.position,add(scale(toward,reach/U),add(scale(side,flank/U),[0,0,(order.role==='interceptor'?650:450)/U])));
            members.forEach(function(c){
                c.fighterOrder=Object.assign({},order,{objectiveId:subject.id});
                var previous=c.battleZone;c.battleZone={id:order.wing,center:center.slice(),radiusM:order.role==='close-guard'?1000:1400,returning:previous&&previous.returning};
            });
        });
    }
    /** Cleared battle wings wait briefly, then reinforce a nearby less crowded front.
     * Timers are transient policy state, never part of serialized craft data. */
    var clearedSince=new WeakMap();
    /** @param {Combat} t @param {Craft[]} roster */
    function reinforceBattleZones(t,roster){
        if(t.mode!=='battle'||t.convoy||mission(t).combatSandbox)return;
        /** @type {Map<string,Craft[]>} */var groups=new Map();
        roster.forEach(function(c){
            if(c.hp<=0||!c.battleZone||c.fighterOrder||c.controller==='input'||c.mechaDefender||c.hangarLaunch)return;
            var key=c.team+':'+(c.pose.region||0)+':'+c.battleZone.id;
            var group=groups.get(key)||[];group.push(c);groups.set(key,group);
        });
        groups.forEach(function(members){
            var own=members[0],region=own.pose.region||0;const zone=own.battleZone;if(!zone)return;
            var hostiles=roster.filter(function(c){return c.hp>0&&c.team!==own.team&&(c.pose.region||0)===region;});
            if(hostiles.some(function(c){return length(sub(c.pose.eye,zone.center))*U<=zone.radiusM;})){
                members.forEach(function(c){clearedSince.delete(c);});return;
            }
            members.forEach(function(c){if(!clearedSince.has(c))clearedSince.set(c,t.time);});
            if(members.some(function(c){return t.time-clearedSince.get(c)<5;}))return;
            var center=members.reduce(function(sum,c){return add(sum,c.pose.eye);},[0,0,0]).map(function(v){return v/members.length;});
            /** @type {NonNullable<Craft["battleZone"]>|null} */var best=null;
            var bestScore=Infinity,seen=new Set();
            for(var target of hostiles){
                var front=target.battleZone;
                if(!front||front.id===zone.id||seen.has(front.id))continue;seen.add(front.id);
                // Count prior reservations too: separate cleared wings need not all pick the same fight.
                var frontId=front.id;
                var friends=roster.filter(function(c){return c.hp>0&&c.team===own.team&&(c.pose.region||0)===region&&c.battleZone&&c.battleZone.id===frontId;}).length;
                var score=length(sub(front.center,center))*U+friends*600;
                if(score<bestScore){best=front;bestScore=score;}
            }
            if(!best)return;var destination=best;
            members.forEach(function(c){
                c.battleZone={id:destination.id,center:destination.center.slice(),radiusM:destination.radiusM};
                c.targetId=null;c.retarget=0;c.decision=0;c.until=0;c.gunGoal=undefined;c.wingEngagedUntil=0;
                clearedSince.delete(c);opponentPolicy.forget(c);
            });
        });
    }
    /** Zone ownership limits pursuit; real opponents inside a neighboring zone's
     * overlap (including the player) remain eligible. @param {Craft} own @param {Craft} other */
    function zoneEligible(own,other) {
        var zone=own.battleZone;
        return !zone || length(sub(other.pose.eye,zone.center))*U<=zone.radiusM && length(sub(other.pose.eye,own.pose.eye))*U<1200;
    }
    /** @param {Combat} t @param {Craft} shooter @param {Craft} target @param {Weapon} weapon */
    function firingSolution(t,shooter,target,weapon){
        if(shooter.hp<=0||target.hp<=0||(shooter.team||'enemy')===(target.team||'enemy'))return null;
        if(t.wormholes&&t.wormholes.length&&!DW.flightGuns.ballisticPath(shooter.pose.eye,target.pose.eye,shooter.pose.region||0,target.pose.region||0,shotSpace(t)))return null;
        var anchors=gunAnchors(shooter),launch=anchors&&anchors.length?anchors.reduce(function(sum,p){return sum+Math.max(0,p[1]);},0)/anchors.length:4;
        return DW.flightGuns.lead(shooter.pose,target.pose,weapon,shotSpace(t),launch);
    }
    /** Resolve a shared muzzle aim point only along the crosshair ray; no target snapping or lead.
     * @param {Combat} t @param {Craft} shooter @param {Weapon} weapon @param {TerrainHit} [terrainHit]
     * @returns {Vector | null} */
    function convergencePoint(t, shooter, weapon, terrainHit) {
        var start = shooter.pose.eye;
        if((mission(t).sky.wormhole||shooter.pose.curvature)&&shooter===t.player){
            var target=t.enemies.find(function(c){return c.id===t.targetId&&c.hp>0;}),solution=target?firingSolution(t,shooter,target,weapon):null;
            // Choose convergence RANGE only. The point stays exactly on the
            // player's firing ray; turning off the pip must still miss.
            return solution?offset(shooter.pose,scale(shooter.pose.back,-solution.distance)):null;
        }
        if(shooter.pose.curvature&&shooter.gunValid&&shooter.gunGoal)return offset(shooter.pose,scale(shooter.pose.back,-length(spaceDelta(shooter.pose,shooter.gunGoal))));
        if(mission(t).sky.thinShell&&shooter.gunValid&&shooter.gunGoal)return add(start,scale(shooter.pose.back,-length(sub(shooter.gunGoal,start))));
        var end = offset(shooter.pose, scale(shooter.pose.back, -weapon.speed * weapon.lifetime / U));
        var terrain = terrainHit&&!(shooter.pose.region||0) ? terrainHit(start, end) : null;
        var best = terrain ? length(sub(terrain, start)) : Infinity;
        var point = /** @type {Vector | null} */ (null);
        /** @param {Craft} craft */function checkHull(craft) {
            if (craft === shooter || craft.hp <= 0 || (!craft.convoyModel&&(craft.team || 'enemy') === (shooter.team || 'enemy')) || (craft.pose.region||0)!==(shooter.pose.region||0)) return;
            var hit = hullHit(craft, start, end);
            if (!hit) return;
            var distance = length(sub(hit.point, start));
            // The gun controller retracts its launch points for point-blank surfaces.
            if (distance * U > .01 && distance < best) { best = distance; point = hit.point; }
        }
        if(t.convoy)collision.sweep(t,start,end,0).forEach(function(entry){checkHull(entry.craft);});
        else participants(t).forEach(checkHull);
        return point;
    }
    /** @param {Combat} t @param {number} dt @param {TerrainHit} [terrainHit] */
    function stepWrecks(t, dt, terrainHit) {
        t.wrecks = t.wrecks.filter(function (w) {
            w.age += dt;
            if (w.age >= 120)
                return false;
            var p = w.pose, before=p.eye.slice(),next = add(p.eye, scale(p.velocity, dt / U)), hit = terrainHit&&!(p.region||0) ? terrainHit(p.eye, next) : null;
            if (hit) {
                p.velocity = [0, 0, 0];
                w.spin = 0;
            }
            else
                p.eye = next;
            var angle = w.spin * dt, c = Math.cos(angle), s = Math.sin(angle);
            /** @param {Vector} v */
            function rotate(v) {
                return add(add(scale(v, c), scale(cross(w.axis, v), s)), scale(w.axis, dot(w.axis, v) * (1 - c)));
            }
            p.back = unit(rotate(p.back));
            p.right = unit(cross(rotate(p.up), p.back));
            p.up = unit(cross(p.back, p.right));
            if(p.curvature){var after=DW.flightHyperbolic.offset(before,sub(p.eye,before),p.curvature);p.right=DW.flightHyperbolic.transport(before,after,p.right,p.curvature);p.up=DW.flightHyperbolic.transport(before,after,p.up,p.curvature);p.back=DW.flightHyperbolic.transport(before,after,p.back,p.curvature);p.velocity=DW.flightHyperbolic.transport(before,after,p.velocity,p.curvature);p.eye=after;}
            return true;
        });
    }
    /** Replace each lost AI slot with the next cast member on its own team.
     * Launch origins are supplied by the session in scene units; no terrain or browser resources here.
     * @param {Combat} t @param {FlightState} player @param {number} radius */
    function replenish(t,player,radius){
        const config=mission(t).encounter.reinforcements;if(!config||!t.rosterNext)return;
        var names=mission(t).encounter.callsigns,art=mission(t).encounter.craftModels||[];
        var assigned=new Set(t.enemies.filter(function(e){return e.hp>0;}).map(function(e){return e.index;}));
        t.enemies=t.enemies.map(function(old){
            if(old.hp>0)return old;
            var side=/** @type {'ally'|'enemy'} */(old.team==='ally'?'ally':'enemy'),next=t.rosterNext;
            if(!next)return old;
            var index=0;do{index=(side==='enemy'?config.rosterSplit:0)+(next[side]++%config.rosterSplit);}while(assigned.has(index));assigned.add(index);
            var pose=DW.arcade.create(radius),direction=t.reinforcementDirection||[0,-.6,.8];
            pose.eye=(t.reinforcementOrigin||[0,0,radius+10/U]).slice();face(pose,direction);
            pose.velocity=scale(direction,config.launchSpeed);pose.throttle=1;
            var craft=createCraft('reserve-'+(t.replacementSerial=(t.replacementSerial||0)+1),pose,side);
            craft.index=index;craft.callsign=names[index];craft.modelId=art[index%art.length]||undefined;
            craft.skill=old.skill;craft.pilot=old.pilot;craft.controller='ai';craft.opponentStyle=t.opponentStyle||'baseline';craft.profile=DW.arcade.profiles[index%3===1?1:0];
            equip(craft,craft.profile,defaultWeapon(craft.profile));
            craft.hangarLaunch={remaining:config.launchSeconds};craft.mode='launch';craft.goal=player.eye.slice();
            if(t.useHullModels){var selection=t.hullModels?(side==='ally'?t.hullModels.ally:t.hullModels.enemy):'mixed';craft.collision={kind:'model',modelId:DW.shipPackModels.craftModel(craft,selection,t.wave).id};}
            return craft;
        });
    }
    // A tick-local index follows sequential movement. Entries retain the original
    // living roster order, including craft destroyed later in this tick.
    /** @param {Craft[]} living */
    function separationGrid(living) {
        var cell=64/U;
        /** @typedef {{craft:Craft,order:number,x:number,y:number,z:number,region:number}} Neighbor */
        /** @typedef {Map<number,Map<number,Map<number,Neighbor[]>>>} RegionCells */
        /** @type {Map<number,RegionCells>} */ var regions=new Map();
        /** @param {number} region @param {number} x @param {number} y @param {number} z */
        function bucket(region,x,y,z){
            var xs=regions.get(region);if(!xs){xs=new Map();regions.set(region,xs);}
            var ys=xs.get(x);if(!ys){ys=new Map();xs.set(x,ys);}
            var zs=ys.get(y);if(!zs){zs=new Map();ys.set(y,zs);}
            var result=zs.get(z);if(!result){result=[];zs.set(z,result);}return result;
        }
        var entries=new Map(living.map(function(craft,order){var p=craft.pose.eye,entry={craft:craft,order:order,x:Math.floor(p[0]/cell),y:Math.floor(p[1]/cell),z:Math.floor(p[2]/cell),region:craft.pose.region||0};bucket(entry.region,entry.x,entry.y,entry.z).push(entry);return [craft,entry];}));
        return {
            nearby:/** @param {Craft} craft */ function(craft){
                var p=craft.pose.eye,x=Math.floor(p[0]/cell),y=Math.floor(p[1]/cell),z=Math.floor(p[2]/cell),xs=regions.get(craft.pose.region||0);
                /** @type {Neighbor[]} */ var result=[];
                if(xs)for(var i=x-1;i<=x+1;i++){
                    var ys=xs.get(i);if(!ys)continue;
                    for(var j=y-1;j<=y+1;j++){var zs=ys.get(j);if(!zs)continue;
                        for(var k=z-1;k<=z+1;k++){var near=zs.get(k);if(near)for(var entry of near)result.push(entry);}
                    }
                }
                result.sort(function(a,b){return a.order-b.order;});
                return result.map(function(entry){return entry.craft;});
            },
            moved:/** @param {Craft} craft */ function(craft){
                var entry=entries.get(craft);if(!entry)return;var p=craft.pose.eye,x=Math.floor(p[0]/cell),y=Math.floor(p[1]/cell),z=Math.floor(p[2]/cell),region=craft.pose.region||0;
                if(x===entry.x&&y===entry.y&&z===entry.z&&region===entry.region)return;
                var before=bucket(entry.region,entry.x,entry.y,entry.z);before.splice(before.indexOf(entry),1);
                entry.x=x;entry.y=y;entry.z=z;entry.region=region;bucket(region,x,y,z).push(entry);
            }
        };
    }
    /** @param {Combat} t @param {FlightState} player @param {number} dt @param {number} radius @param {TerrainHit} [terrainHit] @param {() => void} [afterMovement] @param {TerrainHit} [sightHit] */
    function step(t, player, dt, radius, terrainHit, afterMovement, sightHit) {
        if (!t.enabled){if(afterMovement)afterMovement();return;}
        bindPlayer(t, player);
        stepWrecks(t, dt, terrainHit);
        t.time += dt;
        if (openingPending(t)){if(afterMovement)afterMovement();return;}
        participants(t).forEach(function (e) {
            e.hitFlash = Math.max(0, (e.hitFlash || 0) - dt);
            if (e.hp > 0 && e.maxShield !== undefined && t.time - e.damagedAt > 7)
                e.shield = Math.min(e.maxShield, (e.shield || 0) + 12 * dt);
        });
        t.flashes = t.flashes.filter(function (f) {
            f.age += dt;
            return f.age < (f.destruction ? 5.5 : f.warhead ? 1.1 : .22);
        });
        if(t.convoy)DW.convoyMission.step(t,dt);
        replenish(t,player,radius);
        var living = alive(t);
        if (!t.dead && t.mode !== 'cinematic' && t.mode !== 'asteroid-patrol' && t.mode !== 'evacuation' && t.mode !== 'scramble' && t.mode !== 'convoy' && t.mode !== 'fleet-evacuation' && !mission(t).sky.convoyRoute && (!living.length || t.roundOver)) {
            t.countdown -= dt;
            if (t.countdown <= 0) {
                spawn(t, player, radius);
                living = alive(t);
            }
        }
        t.slotTimer -= dt;
        if (t.slotTimer <= 0) {
            // Two committed attack slots rotate every six seconds; other pilots reposition.
            var offset = Math.floor(t.time / 6) % Math.max(1, living.length);
            t.slots = living.slice(offset).concat(living.slice(0, offset)).slice(0, 2).map(function (e) {
                return e.id;
            });
            t.slotTimer = 3;
        }
        /** @param {Craft} e */function fireGuns(e){
            if(t.scramble&&DW.scrambleEncounter.ownsRaiderFire(t,e))return;
            var primary=DW.retailWeapons[e.weaponIndex||0],trigger=e.fire;
            if(trigger&&t.wormholes&&t.wormholes.length){
                var intended=participants(t).concat(t.convoy?DW.convoyMission.targets(t):[]).concat(DW.flightMissiles?DW.flightMissiles.torpedoTargets(t,e.team||'enemy',e.pose.region||0):[]).find(function(c){return c.id===e.targetId;}),solution=intended?firingSolution(t,e,intended,primary):null;
                trigger=!!solution&&dot(scale(e.pose.back,-1),solution.direction)>Math.cos(.12);
                if(trigger&&solution&&intended){var actual=DW.wormholes.advanceRay(t.wormholes,e.pose.eye,scale(e.pose.back,-1),solution.distance,e.pose.region||0,t.time,U);if(actual.region!==(intended.pose.region||0))trigger=false;}
            }
            DW.flightGuns.step(e.guns, e.mechaAim||e.pose, primary, trigger, dt, function (start, end, bolt) {
                return trace(t, start, end, bolt, e, terrainHit, player);
            }, function () { return e.mechaDefender?null:convergencePoint(t, e, DW.retailWeapons[e.weaponIndex || 0], terrainHit); }, e.profile.gunMounts, e.mechaDefender?[[0,0,0]]:gunAnchors(e), shotSpace(t));
        }
        /** @param {Craft} craft @param {Craft} other */function linkedNeighbors(craft,other){return !!t.wormholes&&t.wormholes.some(function(link){return DW.wormholes.phase(t.time,link.lifecycle).traversable&&link.mouths.some(function(m){return m.space===(craft.pose.region||0);})&&link.mouths.some(function(m){return m.space===(other.pose.region||0);});});}
        var neighbors=separationGrid(living), roster=participants(t).concat(t.convoy?DW.convoyMission.targets(t):[]), byId=new Map(((t.mode==='battle'||mission(t).combatSandbox)||t.convoy?roster:living).map(function(craft){return [craft.id,craft];}));
        objectiveTeams(t,roster);
        reinforceBattleZones(t,roster);
        // Snapshot wing decisions before moving any fighter, so handoff does not
        // depend on roster order. Existing raid/escort/withdrawal directors own
        // their missions; this covers ordinary free-space and battle-screen travel.
        /** @type {Map<string,{goal:Vector,speed:number}>} */var wingPlans=new Map();
        if(mission(t).encounter.kind==='furball'&&(mission(t).emptySpace||!!t.convoy||(t.mode==='battle'||mission(t).combatSandbox))&&!t.scramble&&!player.curvature&&!mission(t).sky.wormhole){
            /** @type {Map<string,Craft[]>} */var wings=new Map();
            t.enemies.forEach(function(c){
                if(c.controller==='input'||c.mechaDefender||c.convoyRaider||t.convoy&&!c.convoyBattle||c.hangarLaunch)return;
                var key=c.team+':'+(c.pose.region||0)+':'+(c.battleZone?c.battleZone.id:'open');
                var list=wings.get(key)||[];list.push(c);wings.set(key,list);
            });
            wings.forEach(function(list){for(var start=0;start<list.length;start+=3){
                var members=list.slice(start,start+3).filter(function(c){return c.hp>0;});if(!members.length||members.length<2&&!members[0].fighterOrder)continue;
                var center=members.reduce(function(sum,c){return add(sum,c.pose.eye);},[0,0,0]).map(function(v){return v/members.length;});
                var opponents=participants(t).filter(function(c){return c.hp>0&&c.team!==members[0].team&&(c.pose.region||0)===(members[0].pose.region||0)&&(!members[0].battleZone||length(sub(c.pose.eye,members[0].battleZone.center))*U<members[0].battleZone.radiusM);});
                var target=opponents.reduce(function(best,c){return !best||length(sub(c.pose.eye,center))<length(sub(best.pose.eye,center))?c:best;},/** @type {Craft|undefined} */(undefined));
                const order=members[0].fighterOrder,zone=members[0].battleZone;
                if(order&&zone){
                    // Travel to the job even when its threats are not yet in gun/pursuit range.
                    // Once inside, preserve ordinary combat handoff and local separation.
                    var fromObjective=length(sub(center,zone.center))*U;
                    if(fromObjective>zone.radiusM||!target&&fromObjective>zone.radiusM*.65){
                        members.forEach(function(c){wingPlans.set(c.id,opponentPolicy.wingTravel(c,members,zone.center));});continue;
                    }
                    var focused=opponents.find(function(c){return c.id===order.focusId;});
                    if(focused)target=focused;
                }
                if(!target)continue;
                var nearest=Infinity;
                members.forEach(function(c){opponents.forEach(function(other){nearest=Math.min(nearest,length(sub(c.pose.eye,other.pose.eye))*U);});});
                var contact=nearest<1100||members.some(function(c){return t.time-c.damagedAt<3;});
                if(contact)members.forEach(function(c){c.wingEngagedUntil=t.time+8;});
                if(contact||nearest<1800&&members.some(function(c){return (c.wingEngagedUntil||0)>0;})||members.some(function(c){return t.time<(c.wingEngagedUntil||0);})){
                    members.forEach(function(c){if(c.mode==='wing-travel'){c.decision=0;c.retarget=0;c.until=0;c.gunGoal=undefined;opponentPolicy.forget(c);}});continue;
                }
                var destination=add(target.pose.eye,scale(target.pose.velocity,2/U));
                if(order&&zone){var delta=sub(destination,zone.center),reach=length(delta)*U;if(reach>zone.radiusM*.65)destination=add(zone.center,scale(unit(delta),zone.radiusM*.65/U));}
                members.forEach(function(c){wingPlans.set(c.id,opponentPolicy.wingTravel(c,members,destination));});
            }});
        }
        var launchWing=mission(t).launchOpening?.wing;
        collisionBatch(t,function(){t.enemies.forEach(function (e) {
            if (e.controller !== 'input') e.fire = false;
            if(e.hp>0&&e.hangarLaunch){
                var launchAt=launchWing?.startSeconds[e.index];
                if(launchWing&&launchAt!==undefined&&e.team==='ally'){
                    var launchAge=Math.max(0,t.time-launchAt);
                    e.pose.velocity=[0,Math.min(launchWing.maxSpeed,launchAge*launchWing.acceleration),0];
                    e.pose.ramp=[0,0,e.pose.velocity[1]];
                    if(e.pose.eye[1]*U>launchWing.clearance)e.hangarLaunch.remaining=0;
                }
                e.pose.eye=add(e.pose.eye,scale(e.pose.velocity,dt/U));
                e.hangarLaunch.remaining-=dt;e.fire=false;
                if(e.hangarLaunch.remaining<=0){delete e.hangarLaunch;if(t.scramble&&e.team==='enemy')delete e.plotArmor;e.mode='approach';e.goal=player.eye.slice();e.decision=0;}
            } else if (e.hp > 0 && e.controller !== 'input') {
                if(e.mechaDefender){opponentPolicy.stepMecha(t,e,dt,sightHit||terrainHit);neighbors.moved(e);collision.moved(t,e);fireGuns(e);return;}
                var coverage=t.convoy&&t.convoy.coverage&&t.convoy.coverage[e.id];
                var coveragePoint=coverage?coverage.map(function(v){return v/U;}):null;
                var escortThreat=coveragePoint&&living.some(function(c){return c.team==='enemy'&&coveragePoint&&length(sub(c.pose.eye,coveragePoint))*U<1800;});
                if(DW.convoyBattle.stepEvacuationWing(t,e,dt)){neighbors.moved(e);collision.moved(t,e);fireGuns(e);return;}
                if(t.convoy&&!(e.pose.region||0)&&e.team==='ally'&&!e.convoyBattle&&!escortThreat){e.targetId=null;DW.convoyMission.stepWing(e,player,e.index,dt,t);neighbors.moved(e);collision.moved(t,e);fireGuns(e);return;}
                if(t.convoy&&!(e.pose.region||0)&&e.team==='enemy'&&DW.convoyMission.stepRaider(t,e,dt)){neighbors.moved(e);collision.moved(t,e);fireGuns(e);return;}
                var wingPlan=wingPlans.get(e.id);
                if(wingPlan){
                    e.mode='wing-travel';e.goal=wingPlan.goal;e.targetId=null;e.gunValid=false;
                    stepInput(e,Object.assign({},steer(e.pose,e.goal),{throttle:Math.min(1,wingPlan.speed/e.profile.maxVelocity[2]),throttleRate:0,fire:false,boost:false}),dt);
                    neighbors.moved(e);collision.moved(t,e);fireGuns(e);return;
                }
                /** @type {FlightState|null} */ var opponent = null;
                if (mission(t).encounter.kind==='furball') {
                    e.retarget -= dt;
                    var target = e.targetId ? byId.get(e.targetId) : undefined;
                    if(target&&coveragePoint&&length(sub(target.pose.eye,coveragePoint))*U>2200)target=undefined;
                    if(target && !(target.hp > 0 && target.team !== e.team && ((target.pose.region||0)===(e.pose.region||0)||(t.mode==='cinematic'||t.mode==='thin-shell')||linkedNeighbors(e,target)) && zoneEligible(e,target)))target=undefined;
                    if((t.mode==='cinematic'||t.mode==='thin-shell')&&target&&(target.pose.region||0)!==(e.pose.region||0)&&living.some(function(other){return other.hp>0&&other.team!==e.team&&(other.pose.region||0)===(e.pose.region||0);}))target=undefined;
                    if (!target || e.retarget <= 0) {
                        // Only the nearest three are used. Stable insertion preserves
                        // roster tie order without sorting every opponent or recomputing distances.
                        /** @type {{craft:Craft,distance:number}[]} */ var choices=[];
                        (e.battleZone||t.convoy&&e.team==='enemy'?roster:living).forEach(function(other){
                            if(coverage&&length(sub(other.pose.eye,coverage.map(function(v){return v/U;})))*U>2200)return;
                            if(!(other.hp>0)||other.team===e.team||((other.pose.region||0)!==(e.pose.region||0)&&(t.mode!=='cinematic'&&t.mode!=='thin-shell')&&!linkedNeighbors(e,other))||!zoneEligible(e,other))return;
                            var distance=length(spaceDelta(e.pose,other.pose.eye))-(e.fighterOrder&&e.fighterOrder.focusId===other.id?1500/U:0)+((other.pose.region||0)===(e.pose.region||0)?0:100000),at=0;
                            while(at<choices.length&&choices[at].distance<=distance)at++;
                            if(at<3){choices.splice(at,0,{craft:other,distance:distance});if(choices.length>3)choices.pop();}
                        });
                        var choice=e.fighterOrder&&choices.find(function(option){return option.craft.id===e.fighterOrder?.focusId;})||choices[e.index % choices.length];
                        target = choice ? choice.craft : undefined;
                        e.targetId = target ? target.id : null;
                        e.retarget = 2.5 + (e.index % 3) * .7;
                    }
                    opponent = target ? target.pose : null;
                }
                if(!opponent&&!e.battleZone){var candidate=roster.find(function(other){return other.hp>0&&((other.pose.region||0)===(e.pose.region||0)||linkedNeighbors(e,other))&&(other.team||'enemy')!==(e.team||'enemy');});opponent=candidate?candidate.pose:null;if(candidate&&t.wormholes)e.targetId=candidate.id;}
                var torpedo=DW.flightMissiles&&DW.flightMissiles.torpedoTargets(t,e.team||'enemy',e.pose.region||0).filter(function(c){return length(sub(c.pose.eye,e.pose.eye))*U<1100;}).sort(function(a,b){return length(sub(a.pose.eye,e.pose.eye))-length(sub(b.pose.eye,e.pose.eye));})[0];
                if(torpedo){opponent=torpedo.pose;if(e.targetId!==torpedo.id){e.decision=0;opponentPolicy.forget(e);}e.targetId=torpedo.id;e.mode='attack';}
                var opponentSpace=opponent&&opponent.region||0,linkedTarget=opponent&&t.wormholes&&t.wormholes.find(function(link){return DW.wormholes.phase(t.time,link.lifecycle).traversable&&link.mouths.some(function(m){return m.space===(e.pose.region||0);})&&link.mouths.some(function(m){return m.space===opponentSpace;});});
                var opticalRoute=opponent&&linkedTarget?DW.flightGuns.ballisticPath(e.pose.eye,opponent.eye,e.pose.region||0,opponent.region||0,shotSpace(t)):null;
                var canShootAcross=opticalRoute&&opticalRoute.distance*U<Math.min(760,DW.retailWeapons[e.weaponIndex||0].speed*DW.retailWeapons[e.weaponIndex||0].lifetime);
                var transit=opponent&&(opponent.region||0)!==(e.pose.region||0)&&((t.mode==='cinematic'||t.mode==='thin-shell')||!!linkedTarget&&!canShootAcross);
                if(transit){
                    // Navigate to the other chart through its physical mouth, then
                    // hand the fighter straight back to ordinary pursuit AI.
                    var endpoint=linkedTarget&&linkedTarget.mouths.find(function(m){return m.space===(e.pose.region||0);}),mouth=endpoint?endpoint.position.map(function(v){return v/U;}):[(e.pose.region||0)*12000/U,-2000/U,1550/U];
                    e.goal=mouth;e.mode='transit';e.pose.throttle=1;e.decision=0;opponentPolicy.forget(e);e.gunValid=false;
                }
                else if (opponent) trackAim(t, e, opponent);
                else { opponentPolicy.forget(e); e.gunValid = false; }
                if(opponent&&!transit&&(e.opponentStyle==='fso-pursuit'||e.opponentStyle==='fso-breaker'))progressFreeSpace(t,e,opponent,dt);
                e.decision -= dt;
                if (e.decision <= 0 && opponent && !transit)
                    decide(t, e, opponent);
                if(torpedo&&!transit){e.mode='attack';e.goal=e.gunGoal||torpedo.pose.eye;e.pose.throttle=.85;}
                var goal = e.mode === 'attack' && (!e.opponentStyle || e.opponentStyle === 'baseline') ? (e.gunGoal || e.goal) : e.goal;
                if(opponent&&t.wormholes&&(opponent.region||0)===(e.pose.region||0)&&e.gunValid===false){
                    const observed=opponent.eye;var obstacle=t.wormholes.flatMap(function(link){return DW.wormholes.phase(t.time,link.lifecycle).traversable?link.mouths.filter(function(m){return m.space===(e.pose.region||0)&&DW.wormholes.occluded(e.pose.eye,observed,[{position:m.position.map(function(v){return v/U;}),radius:m.radius/U}]);}):[];})[0];
                    if(obstacle){var radial=unit(sub(e.pose.eye,obstacle.position.map(function(v){return v/U;}))),aside=unit([-radial[1],radial[0],0]);if(length(aside)<.1)aside=[1,0,0];var reach=obstacle.radius/U;
                        goal=add(e.pose.eye,add(scale(aside,(e.index%2?-1:1)*reach*.8),scale(radial,reach*.3+100/U)));e.goal=goal;
                    }
                }
                if(e.battleZone) {
                    var zone=e.battleZone, fromHome=length(sub(e.pose.eye,zone.center))*U;
                    if(fromHome>zone.radiusM)zone.returning=true;
                    if(fromHome<zone.radiusM*.6)zone.returning=false;
                    if(zone.returning || !opponent) {
                        var phase=t.time*.09+e.index*2.399963;
                        goal=add(zone.center,[Math.sin(phase)*180/U,Math.cos(phase*.73)*180/U,Math.sin(phase*1.31)*100/U]);
                        e.goal=goal;e.mode=fromHome>zone.radiusM*.6?'return-zone':'patrol';
                        e.pose.throttle=.75;e.gunValid=false;
                    }
                }
                var future = add(e.pose.eye, scale(e.pose.velocity, 1.6 / U)), avoid = radius + 65 / U;
                if (!mission(t).emptySpace&&!(e.pose.region||0)&&(length(future) < avoid || length(e.pose.eye) < avoid))
                    goal = add(e.pose.eye, add(scale(unit(e.pose.eye), 400 / U), scale(e.pose.right, 180 / U)));
                // Clear the carrier's mouth while still allowing normal break/evade steering.
                if(t.scramble)goal=DW.scrambleEncounter.clearanceGoal(e,goal);
                // Separate nearby craft using steering demand, never velocity changes.
                (e.pose.curvature?living:neighbors.nearby(e)).forEach(function (other) {
                    if (other.id === e.id||(other.pose.region||0)!==(e.pose.region||0))
                        return;
                    var away = scale(spaceDelta(e.pose,other.pose.eye),-1), d = length(away) * U;
                    if (d < 50)
                        goal = add(goal, scale(unit(away), (50 - d) * 8 / U));
                });
                var control = steer(e.pose, goal), distance = opponent ? opticalRoute?opticalRoute.distance*U:length(spaceDelta(e.pose,opponent.eye))*U : Infinity;
                control.roll = e.mode === 'evade' ? Math.sin(t.time * 1.8 + e.index) * .65 : 0;
                control.boost = !!opponent && distance > 1200 && dot(unit(spaceDelta(e.pose,goal)), scale(e.pose.back, -1)) > .95;
                stepInput(e, Object.assign({ throttle: e.pose.throttle, throttleRate: 0, fire: false }, control), dt);
                // Conservative safety shell keeps AI craft clear of the asteroid.
                var safe = radius + 20 / U;
                if (!mission(t).emptySpace&&!(e.pose.region||0)&&length(e.pose.eye) < safe) {
                    e.pose.eye = scale(unit(e.pose.eye), safe);
                    e.mode = 'break';
                    e.until = t.time + 2;
                }
                var aim = unit(spaceDelta(e.pose,e.gunGoal || e.goal)), aligned = dot(aim, scale(e.pose.back, -1));
                var primary = DW.retailWeapons[e.weaponIndex || 0];
                e.fire = !!opponent && !transit && ((mission(t).encounter.kind==='furball') || t.slots.indexOf(e.id) >= 0) && e.mode === 'attack' && distance > 130 && distance < Math.min(760, primary.speed * primary.lifetime) && e.gunValid !== false && aligned > Math.cos(Math.atan2(5, Math.max(130, distance)));
            }
            neighbors.moved(e);
            collision.moved(t,e);
            if(!mission(t).sky.wormhole)fireGuns(e);
        });
        shieldContacts(t,dt);
        if(afterMovement)afterMovement();
        if(mission(t).sky.wormhole)t.enemies.forEach(fireGuns);
        if(DW.flightMissiles)DW.flightMissiles.step(t,dt,terrainHit,shotSpace(t),sightHit);
        });
        if(t.scramble){
            var story=t.scramble;
            // Scripted passes still fire real projectiles through the normal hull and damage paths.
            DW.scrambleEncounter.raid(t,encounterGeometry,function(e,victim,weapon,burst,releaseArmor){
                const aim=DW.flightGuns.lead(e.pose,victim.pose,weapon,false,0);
                DW.flightGuns.step(e.guns,e.pose,weapon,burst,dt,function(start,end,bolt){
                    if(victim.hp<=0)return null;
                    var hit=hullHit(victim,start,end,bolt.weapon.headRadius||0);
                    if(!hit)return null;
                    if(releaseArmor)delete victim.plotArmor;
                    damageCraft(t,victim,bolt.weapon,e);
                    story.beat++;
                    t.flashes.push({position:hit.point.slice(),velocity:victim.pose.velocity.map(function(v){return v/U;}),age:0,scale:2,destruction:false});
                    return hit.point;
                },aim?function(){return aim.point;}:undefined,1,[[0,0,0]]);
            });
        }
        replenish(t,player,radius);
        var nowAlive = alive(t);
        if (living.length && !nowAlive.length)
            t.countdown = 5;
        if (t.mode!=='hyperbolic' && t.mode!=='cinematic' && t.mode!=='evacuation' && t.mode!=='convoy' && t.mode!=='fleet-evacuation' && !mission(t).sky.convoyRoute && !mission(t).encounter.reinforcements && (mission(t).encounter.kind==='furball') && !t.roundOver && t.wave > 0 && ((!t.hangarSupport&&!nowAlive.some(function (e) {
            return e.team === 'ally';
        })) || !nowAlive.some(function (e) {
            return e.team === 'enemy';
        }))) {
            t.roundOver = true;
            t.countdown = 5;
        }
        var targets = nowAlive.filter(function (e) {
            return e.team !== 'ally'&&(mission(t).sky.wormhole||(e.pose.region||0)===(t.player.pose.region||0));
        });
        if (t.targetId && !nowAlive.concat(t.convoy?DW.convoyMission.targets(t):[]).some(function (e) {
            return e.id === t.targetId&&(mission(t).sky.wormhole||(e.pose.region||0)===(player.region||0));
        }))
            { t.targetId = targets.length ? targets[0].id : null; t.targetLocked = false; }
    }
    /** Acquire the nearest hull crossed by the forward sight line; retain the last contact in empty space.
     * @param {Combat} t @param {FlightState} state */
    function acquireTarget(t, state) {
        var living = alive(t).concat(t.convoy?DW.convoyMission.targets(t):[]).filter(function(e){return mission(t).sky.wormhole||!!t.wormholes||(e.pose.region||0)===(state.region||0);});
        if (!living.some(function (e) { return e.id === t.targetId; })) {
            t.targetId = null;
            t.targetLocked = false;
        }
        if (t.targetLocked) return;
        if(mission(t).sky.wormhole||t.wormholes){
            // Select the visible primary image, using its apparent rigid hull bound.
            // Collision itself still tests the authored hull along the curved shot.
            var nearest=Infinity;
            living.forEach(function(craft){
                var path=DW.flightGuns.ballisticPath(state.eye,craft.pose.eye,state.region||0,craft.pose.region||0,shotSpace(t));if(!path)return;
                var along=-dot(path.direction,state.back);if(along<=0)return;
                var off=path.distance*Math.sqrt(Math.max(0,1-along*along));
                if(off<=collisionRadius(craft)&&path.distance<nearest){nearest=path.distance;t.targetId=craft.id;}
            });
            return;
        }
        var start = state.eye, move=scale(state.back,-1000000),best=Infinity;
        if(state.curvature){var extent=living.reduce(function(max,c){return Math.max(max,length(spaceDelta(state,c.pose.eye))+collisionRadius(c));},1);move=sub(offset(state,scale(state.back,-extent)),start);}
        var route=mission(t).sky.wormhole?DW.flightGuns.bridgeTravel(start,move,state.region||0):{segments:[{start:start,end:add(start,move),region:state.region||0}]},traveled=0;
        route.segments.forEach(function(segment){
            living.forEach(function(craft){
                if((craft.pose.region||0)!==segment.region)return;
                var hit=hullHit(craft,segment.start,segment.end);if(!hit)return;
                var distance=traveled+length(sub(hit.point,segment.start));if(distance<best){best=distance;t.targetId=craft.id;}
            });traveled+=length(sub(segment.end,segment.start));
        });
    }
    /** @param {Combat} t */
    function toggleTargetLock(t) {
        t.targetLocked = !t.targetLocked && alive(t).concat(t.convoy?DW.convoyMission.targets(t):[]).some(function (e) { return e.id === t.targetId; });
    }
    /** @param {Combat} t */
    function cycle(t) {
        t.targetLocked = false;
        var list = alive(t).filter(function (e) {
            return e.team !== 'ally'&&(mission(t).sky.wormhole||(e.pose.region||0)===(t.player.pose.region||0));
        }), index = list.findIndex(function (e) {
            return e.id === t.targetId;
        });
        t.targetId = list.length ? list[(index + 1) % list.length].id : null;
    }
    /** @param {Combat} t @param {Guns} playerGuns */
    function allGuns(t, playerGuns) {
        var result = { bolts: playerGuns.bolts.slice(), impacts: playerGuns.impacts.concat(t.flashes.filter(function(f){return !f.destruction;})) };
        t.enemies.forEach(function (e) {
            e.guns.bolts.forEach(function(b){result.bolts.push(Object.assign({},b,{team:e.team||'enemy'}));});
            e.guns.impacts.forEach(function(hit){result.impacts.push(hit);});
        });
        if(t.convoy&&t.convoy.evacuation)t.convoy.evacuation.guns.bolts.forEach(function(b){result.bolts.push(b);});
        if(DW.flightMissiles){
            var missiles=DW.flightMissiles.state(t);
            missiles.missiles.forEach(function(m){result.bolts.push({missile:true,trail:m.trail,curvature:m.curvature,position:m.position,direction:m.direction,age:m.age,region:m.region,weapon:m.weapon,team:m.team});});
            missiles.decoys.forEach(function(d){result.impacts.push({position:d.position,region:d.region,age:(d.age%.2),scale:1.3});});
        }
        return result;
    }
    DW.flightSim = { rebaseGeometry:function(t){if(t.player.pose.curvature){DW.flightHyperbolic.rebase(t,function(c){return opponentPolicy.trackFor(c);});collision.changed(t);}}, setCollisionMode: setCollisionMode, collisionBatch: collisionBatch, collisionStats: collisionStats, collisionChanged: collisionChanged, stepControlled: stepControlled, acquireTarget: acquireTarget, toggleTargetLock: toggleTargetLock, gunAnchors: gunAnchors, stepInput: stepInput, createCraft: createCraft, participants: participants, configureHulls: configureHulls, bindPlayer: bindPlayer, hullHit: hullHit, firingSolution:firingSolution, convergencePoint: convergencePoint, defaultWeapon:defaultWeapon, configure:configure, equip:equip, callsign: callsign, create: create, alive: alive, spawn: spawn, stepWrecks: stepWrecks, steer: steer, intercept: intercept, sphereHit: sphereHit, damageCraft: damageCraft, damageEnemy: damageCraft, damagePlayer: damagePlayer, trace: trace, step: step, cycle: cycle, geometry: geometry, allGuns: allGuns };
    DW.training = DW.flightSim; // Compatibility for saved probes and external callers.
}());

