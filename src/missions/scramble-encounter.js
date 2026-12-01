(function () {
    'use strict';
    /** @typedef {import('../flight-combat-types').Combat} Combat */
    /** @typedef {import('../flight-combat-types').Craft} Craft */
    /** @typedef {import('../flight-sim-types').FlightState} FlightState */
    /** @typedef {import('../flight-sim-types').Vector} Vector */
    /** @typedef {import('../../experiments/types').ScrambleGeometry} Geometry */
    /** @typedef {import('../../experiments/types').ScrambleCraftSetup} CraftSetup */
    /** @typedef {import('../../experiments/types').ScriptedRaidShot} RaidShot */
    var DW=/** @type {Required<import('../types').DriftworksNamespace>} */(window.Driftworks);
    var raidSeconds=10, firstRaider=3;
    // Times are measured from sortie start. Targets are initial roster slots.
    var passes=[
        {offset:0, side:-1, target:0, from:.8, until:8, damage:100000, releaseArmor:true},
        {offset:.6, side:1, target:1, from:1.6, until:3.5, damage:16, releaseArmor:false},
        {offset:1.1, side:1, target:1, from:2.1, until:4.2, damage:16, releaseArmor:false}
    ];
    var endRaider=firstRaider+passes.length;

    /** @param {Combat} t @param {FlightState} player @param {Geometry} geometry
     * @param {CraftSetup} craftSetup */
    function start(t,player,geometry,craftSetup) {
        var U=DW.sim.METERS_PER_UNIT, {face,add,scale,unit}=geometry;
        player.eye=[-103.5/U,-25/U,1200];player.velocity=[0,0,0];player.ramp=[0,0,0];player.throttle=1;
        player.right=[1,0,0];player.up=[0,0,1];player.back=[0,-1,0];
        t.scramble={beat:0};
        t.enemies.forEach(function(e,i){
            e.team=i<3?'ally':'enemy';
            e.pose.eye=[(-103.5+(i===0?-12:i===1?12:28))/U,(i<3?-16:1100+(i-3)*160)/U,1200+(i<3?0:220)/U];
            e.pose.right=[1,0,0];e.pose.up=[0,0,1];e.pose.back=[0,-1,0];
            e.pose.velocity=[0,0,0];e.pose.throttle=1;
            e.hangarLaunch={remaining:raidSeconds};
            if(i===0||i>=3)e.plotArmor=true;
        });
        // A fight is already underway immediately beyond the hangar mouth.
        // Uneven, overlapping encounters: pursuit, crossing, escape and recovery.
        // Slots alternate teams, but neither positions nor targets form mirrored pairs.
        var melee=[
            [-128,205,48,5,83,0,.35],[52,294,105,8,57,1,-.8],
            [114,173,-32,9,71,2,.6],[-42,382,67,6,96,0,-.2],
            [-185,344,-58,1,46,1,1.1],[28,192,136,10,78,0,-.65],
            [176,438,24,3,64,3,.5],[-71,146,-46,0,91,2,-1],
            [-8,478,172,11,54,0,.15],[142,315,82,2,87,0,-.45],
            [-116,258,119,7,69,0,.9],[73,414,-76,4,43,3,-.3]
        ];
        melee.forEach(function(slot,index){
            var side=index%2,pose=DW.arcade.create(0),target=melee[slot[3]],mode=['attack','break','evade','recover'][slot[5]];
            pose.eye=[(-103.5+slot[0])/U,slot[1]/U,1200+slot[2]/U];
            var direction=[target[0]-slot[0],target[1]-slot[1],target[2]-slot[2]];
            if(mode!=='attack')direction=[direction[1]*(index%3?1:-1),-direction[0],80-index*17];
            face(pose,direction);
            var c=Math.cos(slot[6]),sn=Math.sin(slot[6]),right=pose.right.slice(),up=pose.up.slice();
            pose.right=add(scale(right,c),scale(up,sn));pose.up=add(scale(up,c),scale(right,-sn));
            pose.velocity=scale(pose.back,-slot[4]);pose.ramp=[0,0,slot[4]];pose.throttle=.65+(index%4)*.1;
            var craft=craftSetup.create('scramble-furball-'+index,pose,side?'enemy':'ally');
            craft.controller='ai';craft.index=6+index;craft.callsign=(side?'Raider ':'Cover ')+(index+4);
            craft.skill=index%3;craft.pilot=['Rookie','Veteran','Ace'][craft.skill];craft.mode=mode;
            craft.decision=(index%5)*.047;craft.until=.45+(index%7)*.31;
            craft.targetId='scramble-furball-'+slot[3];craft.retarget=1.7+(index%5)*.23;
            craft.goal=add(pose.eye,scale(unit(direction),260/U));
            craftSetup.equipDefault(craft);
            if(t.useHullModels)craft.collision={kind:'model',modelId:DW.shipPackModels.craftModel(craft,'mixed',t.wave).id};
            t.enemies.push(craft);
        });
    }

    /** @param {Combat} t @param {Craft} craft */
    function ownsRaiderFire(t,craft) {
        var index=t.enemies.indexOf(craft);
        return t.time<raidSeconds&&index>=firstRaider&&index<endRaider;
    }

    /** @param {Craft} craft @param {Vector} goal */
    function clearanceGoal(craft,goal) {
        var U=DW.sim.METERS_PER_UNIT;
        if(craft.pose.eye[1]*U<120&&goal[1]*U<180)return [goal[0],goal[1]+(180/U-goal[1]),goal[2]];
        return goal;
    }

    /** @param {Combat} t @param {Geometry} geometry @param {RaidShot} fire */
    function raid(t,geometry,fire) {
        if(t.time>=raidSeconds)return;
        var U=DW.sim.METERS_PER_UNIT, {face,add,scale}=geometry;
        t.enemies.slice(firstRaider,endRaider).forEach(function(e,i){
            var pass=passes[i],run=t.time-pass.offset,side=pass.side,phase=run*.85+i*1.7;
            var x=-103.5+side*(125-16*run)+Math.sin(phase)*28;
            var y=600-85*run,z=420-85*run+Math.sin(run*.65+i)*18;
            var velocity=[side*-16+Math.cos(phase)*23.8,-85,-85+Math.cos(run*.65+i)*11.7];
            e.pose.eye=[x/U,y/U,1200+z/U];e.pose.velocity=velocity;
            face(e.pose,velocity);
            // Roll into the escape rather than sliding an upright hull down a rail.
            var bank=Math.sin(run*.7+i)*.65,c=Math.cos(bank),sn=Math.sin(bank),right=e.pose.right.slice(),up=e.pose.up.slice();
            e.pose.right=add(scale(right,c),scale(up,sn));e.pose.up=add(scale(up,c),scale(right,-sn));
            var victim=t.enemies[pass.target];
            var weapon=Object.assign({},DW.retailWeapons[0],{damage:pass.damage,shieldFactor:1,armorFactor:1,fireWait:.13});
            var burst=victim.hp>0&&t.time>pass.from&&t.time<pass.until;
            fire(e,victim,weapon,burst,pass.releaseArmor);
        });
    }

    DW.scrambleEncounter={start:start,ownsRaiderFire:ownsRaiderFire,clearanceGoal:clearanceGoal,raid:raid};
}());
