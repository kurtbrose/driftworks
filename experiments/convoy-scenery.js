(function(){
    'use strict';
    var DW=/** @type {Required<import('../src/types').DriftworksNamespace>} */(window.Driftworks),U=DW.sim.METERS_PER_UNIT;
    /** @typedef {import('./types').Batch} Batch */
    /** @type {Record<string,Batch[]>} */var models={};
    /** @type {{cargoSeed:(id:string)=>number}} */
    var cargoRecipes={cargoSeed:function(id){var seed=17;for(var i=0;i<String(id).length;i++)seed=(seed*31+String(id).charCodeAt(i))%4093;return seed;}};
    /** @type {Record<string,number[][]>} */var mouths={};
    /** Authored factory origins, metre scale, normals and atlas UVs; shared GPU buffers.
     * @param {import('./types').ConvoyAsset} meta @param {ArrayBuffer} bytes @param {HTMLImageElement} [image] */
    function install(meta,bytes,image){
        DW.convoyMission.installCollision(meta,bytes);
        models={};cache=new WeakMap();
        Object.keys(meta.variants).forEach(function(name){
            var end=-7+meta.variants[name].manifest.reduce(function(n,p){return n+(p==='bulkFluid'?28:14);},0);
            mouths[name]=meta.variants[name].engineMouths||[[-3,-2.8],[-3,2.8],[3,-2.8],[3,2.8]].map(function(p){return [p[0],-end-11.4,p[1],1.85];});
            models[name]=DW.shipRender.freighterBatches(meta.variants[name],bytes,U,image);
        });
    }
    /** @type {WeakMap<import('./types').ConvoyState,{key:string;batches:Batch[]}>} */var cache=new WeakMap();
    /** @type {HTMLImageElement|undefined} */var texture;
    var ready=Promise.resolve(true);
    /** @type {WeakMap<import('./types').ConvoyState,import('./types').RenderPlacement>} */var cargoPlacements=new WeakMap();
    /** @param {import('./types').ConvoyState} state */function cargoPlacement(state){
        var p=cargoPlacements.get(state);if(!p){p={};cargoPlacements.set(state,p);}
        DW.wormholes.clear(p);p.region=0;
        var exit=state.evacuation&&state.elapsed>=state.evacuation.rescueAt?state.evacuation.exit:null;
        if(exit)DW.wormholes.mouth(p,exit.position,exit.normal,exit.radiusM/U*DW.wormholes.phase(state.elapsed,exit).amount,'back');
        return p;
    }
    if(['convoy','fleet-evacuation','convoy-transit'].includes(DW.flightMissions.current().id)){
        texture=new Image();var image=texture,assetUrl=/** @type {(value:string)=>string} */(window.Driftworks.assetUrl);
        ready=Promise.all([
            fetch(assetUrl('../assets/ships/industrial-kit/convoy-flight.json')).then(function(r){if(!r.ok)throw Error(r.statusText);return /** @type {Promise<import('./types').ConvoyAsset>} */(r.json());}),
            fetch(assetUrl('../assets/ships/industrial-kit/convoy-flight.bin')).then(function(r){if(!r.ok)throw Error(r.statusText);return r.arrayBuffer();}),
            new Promise(/** @param {(value:boolean)=>void} resolve @param {(reason:Error)=>void} reject */function(resolve,reject){image.onload=function(){resolve(true);};image.onerror=function(){reject(Error('Industrial paint atlas unavailable'));};image.src=assetUrl('../assets/ships/industrial-kit/panels.png');})
        ]).then(async function(values){var paint=await /** @type {Promise<{cargoSeed:(id:string)=>number;prepareCargoImage:(image:HTMLImageElement)=>Promise<HTMLImageElement>}>} */(import(assetUrl('../assets/ships/industrial-kit/cargo-paint.js')));cargoRecipes=paint;var painted=await paint.prepareCargoImage(image);texture=painted;DW.convoyScenery.texture=painted;image.onload=null;image.onerror=null;image.removeAttribute('src');install(/** @type {import('./types').ConvoyAsset} */(values[0]),values[1],painted);return true;}).catch(/** @param {unknown} error */function(error){console.error('Convoy ships:',error);return false;});
    }
    /** Reuse the production idle Aegis rig, including its materials, scale and hull contacts.
     * @returns {import('./types').AegisFlightRig} */
    function createArrivalFleet(){
        if(DW.flightMissions.current().id==='fleet-evacuation')return createEvacuationFleet();
        var started=performance.now(),layout=DW.convoyMission.arrivalFleet();
        var ships=layout.map(function(ship){var state={team:/** @type {'ally'} */('ally'),position:ship.position.slice(),heading:ship.heading,velocity:[0,0,0],integrity:20000};return DW.aegisFlight.create({state:state,opponent:state,unarmed:true});});
        // These actors are stationary. Prepare once; each ship keeps its own GPU pose.
        var batches=ships.flatMap(function(ship){return ship.geometry();});
        DW.convoyScenery.arrivalPreparationMs=performance.now()-started;
        return {reset:function(combat){ships.forEach(function(ship){ship.reset(combat);});},
            step:function(dt,view){ships.forEach(function(ship){ship.step(dt,view);});},
            geometry:function(){return batches;},effects:function(pose,shields){return ships.flatMap(function(ship){return ship.effects(pose,shields);});},
            readout:function(){return 'RECEPTION FLEET / BASTION + VIGILANT';},
            hit:function(a,b,bolt){var hits=ships.map(function(ship){return ship.hit(a,b,bolt);}).filter(function(hit){return !!hit;});hits.sort(function(one,two){return Math.hypot.apply(null,one.map(function(v,k){return v-a[k];}))-Math.hypot.apply(null,two.map(function(v,k){return v-a[k];}));});return hits[0]||null;},
            damage:function(point,amount,combat){return ships.some(function(ship){return !!ship.damage&&ship.damage(point,amount,combat);});},
            telemetry:function(){var stats=ships.map(function(ship){return ship.telemetry();});return {seconds:stats[0].seconds,contacts:stats.reduce(function(n,s){return n+s.contacts;},0),launches:0,shots:0,hits:0,mounts:[]};}};
    }
    /** Armed capitals observe the mission's numeric plan; no second movement clock.
     * @returns {import('./types').AegisFlightRig} */
    function createEvacuationFleet(){
        var states=DW.convoyBattle.capitals(),configs=states.map(function(state,i){return {batteryTargets:/** @type {import('./types').AegisRigOptions['batteryTargets']} */(undefined),state:state,opponent:states[1-i],opponentRig:/** @type {import('./types').AegisFlightRig|undefined} */(undefined)};});
        configs[1].batteryTargets=function(combat){const convoy=combat.convoy;return convoy&&!convoy.complete?convoy.ships.filter(function(ship){return ship.hull>0&&!ship.arrived;}).map(function(ship){return {id:ship.id,position:ship.position,velocity:ship.velocity,region:0,integrity:ship.hull};}):[];};
        var placements=states.map(function(){return /** @type {import('./types').RenderPlacement} */({visible:false});});
        var ships=configs.map(function(config,i){return DW.wormholes.bindRig(DW.aegisFlight.create(config),placements[i]);});configs.forEach(function(config,i){config.opponentRig=ships[1-i];});
        /** @type {import('./types').FleetEvacuation|undefined} */var plan;
        /** @type {Parameters<import('./types').AegisFlightRig['reset']>[0]} */var renderCombat;
        var groups=ships.map(function(ship){return ship.geometry();}),batches=groups.flat();
        /** @param {number} [space] */function updatePlacements(space){
            space=space||0;
            placements.forEach(function(p,i){p.visible=!!states[i].present;p.region=space;p.lensCenter=states[i].position;p.lensRadius=750;DW.wormholes.clear(p);});
            if(plan){
                var time=renderCombat?renderCombat.time:0,entry=renderCombat&&renderCombat.convoy&&renderCombat.convoy.arrivalPortal;
                var entryPhase=entry?DW.wormholes.phase(time,entry):{amount:0,visible:false};
                placements[1].visible=!!states[1].present&&entryPhase.visible;
                DW.wormholes.mouth(placements[1],plan.entry,[0,1,0],650/U*entryPhase.amount,'aperture');
                var exitPhase=DW.wormholes.phase(time,plan.exit);
                placements[0].visible=!!states[0].present&&exitPhase.visible;
                DW.wormholes.mouth(placements[0],plan.exit.position,plan.exit.normal,plan.exit.radiusM/U*exitPhase.amount,exitPhase.amount<1?'aperture':'back');
                if(space===1){DW.wormholes.clear(placements[1]);placements[1].visible=!!states[1].present;placements[0].visible=false;}
                else if(space!==0){placements[0].visible=false;placements[1].visible=false;}
                if(renderCombat&&renderCombat.wormholes){placements[1].region=states[1].region||1;placements[1].lensCenter=states[1].position;placements[1].lensRadius=750;DW.wormholes.clear(placements[1]);}
                // A staged remote hull stays behind a window even when its
                // optical continuation classifies individual sections as local.
                if(space===0)DW.wormholes.mouth(placements[1],plan.entry,[0,1,0],650/U*entryPhase.amount,'aperture');
            }
        }
        /** @param {import('./types').Pose} [pose] */function geometry(pose){
            updatePlacements(pose&&pose.region);
            ships.forEach(function(ship){ship.geometry();});
            var active=states.map(function(state,i){return state.present?groups[i]:[];}).flat();
            if(active.length!==batches.length||active.some(function(batch,i){return batch!==batches[i];}))batches=active;
            return batches;
        }
        return {reset:function(combat){
                renderCombat=combat;
                plan=combat&&combat.convoy?combat.convoy.evacuation:undefined;
                var fresh=plan?plan.capitals:DW.convoyBattle.capitals();
                states.forEach(function(state,i){var source=fresh[i];state.position.splice(0,3,...source.position);state.heading=source.heading;state.velocity=source.velocity.slice();state.integrity=source.integrity;state.present=!!source.present;state.remote=!!source.remote;state.region=source.region||0;state.mainBatteryClear=source.mainBatteryClear;ships[i].reset();});
                if(plan){plan.capitals=states;if(combat&&combat.convoy)combat.convoy.arrivalFleet=states;}
            },step:function(dt,view){if(view.combat.convoy)ships.forEach(function(ship,i){if(states[i].present)ship.step(dt,view);});},
            geometry:geometry,
            effects:function(pose,shields){updatePlacements(pose.region);return ships.flatMap(function(ship,i){return states[i].present?ship.effects(pose,shields):[];});},
            readout:function(){return states.filter(function(s){return s.present;}).map(function(ship){return ship.callsign+' / '+Math.ceil(ship.integrity/200)+'%';}).join(' / ');},
            hit:function(a,b,bolt){var space=bolt&&bolt.region||0,hits=ships.flatMap(function(ship,i){var point=states[i].present&&(states[i].region||0)===space?ship.hit(a,b,bolt):null;return point?[point]:[];});hits.sort(function(one,two){return Math.hypot(...one.map(function(v,k){return v-a[k];}))-Math.hypot(...two.map(function(v,k){return v-a[k];}));});return hits[0]||null;},
            damage:function(point,amount,combat,region){var space=region===undefined?combat.player.pose.region||0:region;return ships.some(function(ship,i){return !!states[i].present&&(states[i].region||0)===space&&!!ship.damage&&ship.damage(point,amount,combat);});},
            components:function(){var space=renderCombat&&renderCombat.player.pose.region||0;return ships.flatMap(function(ship,i){return states[i].present&&(states[i].region||0)===space&&ship.components?ship.components():[];});},
            telemetry:function(){var stats=ships.map(function(ship){return ship.telemetry();});return {seconds:stats[0].seconds,contacts:stats.reduce(function(n,s){return n+s.contacts;},0),launches:0,shots:stats.reduce(function(n,s){return n+s.shots;},0),hits:stats.reduce(function(n,s){return n+s.hits;},0),mounts:stats.flatMap(function(s){return s.mounts;}),capitals:states.map(function(ship,i){return {team:ship.team,position:ship.position.slice(),heading:ship.heading,integrity:ship.integrity,shots:stats[i].shots,hits:stats[i].hits};})};}};
    }
    DW.convoyScenery={createArrivalFleet:createArrivalFleet,arrivalPreparationMs:0,preview:function(name,id){return (models[name]||[]).map(function(batch){return Object.assign({},batch,{cargoSeed:id?cargoRecipes.cargoSeed(id):0});});},visible:true,ready:ready,texture:texture,install:install,effects:function(combat,view){
        if(!combat.convoy||!this.visible)return [];
        var state=combat.convoy,placement=cargoPlacement(state);
        var effects=state.ships.filter(function(s){return s.hull>0&&(!state.evacuation||!s.arrived);}).map(function(s,index){
            var axes=DW.fleetGuidance.frame(s.forward||[0,1,0]);
            var batch=DW.shipRender.engineGeometry([{index:index,hp:1,pose:{eye:s.position,right:axes.right,back:axes.back,up:axes.up,velocity:s.velocity,throttle:1}}],'',1,U,view,state.elapsed,mouths[s.model]||[]);DW.wormholes.own([batch],Object.assign({},placement,{region:s.region||0,lensCenter:s.position,lensRadius:100}));return batch;
        });
        // Registered mouths are optical boundaries, not luminous solid hoops.
        // A world-space ribbon has finite width that expands at grazing angles
        // and gets projected again by the foreground lens. Let the shared sky
        // optics supply their silhouette; retain exhaust on both sides.
        if(combat.wormholes&&combat.wormholes.length)return effects;
        /** @type {{position:number[];radiusM:number;life?:import("./types").WormholeLife}[]} */
        var portals=[state.arrivalPortal,state.evacuation?state.evacuation.exit:undefined].flatMap(function(portal){return portal?[{position:portal.position,radiusM:portal.radiusM||210,life:portal}]:[];});
        if((view.region||state.transitNavigation)&&combat.wormholes)portals=combat.wormholes.flatMap(function(link){var mouth=link.mouths.find(function(m){return m.space===(view.region||0);});return mouth?[{position:mouth.position.map(function(v){return v/U;}),radiusM:mouth.radius,life:link.lifecycle}]:[];});
        portals.forEach(function(portal){
        var phase=DW.wormholes.phase(combat.time,portal.life);
        if(phase.visible){
            var age=portal.life?.opensAt===undefined?1:combat.time-portal.life.opensAt,radius=portal.radiusM*phase.amount/U;
            /** @type {number[]} */var vertices=[];
            // Tangent silhouette of the spherical mouth, rather than a debug globe.
            var normal=view.eye.map(function(v,k){return v-portal.position[k];}),distance=Math.hypot.apply(null,normal);
            if(distance>radius&&radius>0){
                normal=normal.map(function(v){return v/distance;});
                var axis=Math.abs(normal[2])<.9?[0,0,1]:[0,1,0];
                var right=[normal[1]*axis[2]-normal[2]*axis[1],normal[2]*axis[0]-normal[0]*axis[2],normal[0]*axis[1]-normal[1]*axis[0]],length=Math.hypot.apply(null,right);
                right=right.map(function(v){return v/length;});
                var up=[normal[1]*right[2]-normal[2]*right[1],normal[2]*right[0]-normal[0]*right[2],normal[0]*right[1]-normal[1]*right[0]],rim=radius*Math.sqrt(1-radius*radius/(distance*distance));
                var occluders=portals.flatMap(function(other){return other&&other!==portal?[{position:other.position,radius:other.radiusM*DW.wormholes.phase(combat.time,other.life).amount/U}]:[];});
                for(var i=0;i<192;i++){
                    var a=i*Math.PI/96,b=(i+1)*Math.PI/96,middle=(a+b)/2;
                    var sample=portal.position.map(function(v,k){return v+normal[k]*radius*radius/distance+(right[k]*Math.cos(middle)+up[k]*Math.sin(middle))*rim;});
                    if(DW.wormholes.occluded(view.eye,sample,occluders))continue;
                    [[a,-1],[b,-1],[b,1],[a,-1],[b,1],[a,1]].forEach(function(pair){
                        var angle=pair[0],r=rim*(1+pair[1]*.018),point=portal.position.map(function(v,k){return v+normal[k]*radius*radius/distance+(right[k]*Math.cos(angle)+up[k]*Math.sin(angle))*r;});
                        vertices.push(point[0],point[1],point[2],pair[1],0,Math.min(1,age));
                    });
                }
            }
            effects.push({vertices:new Float32Array(vertices),color:state.evacuation&&portal.radiusM===state.evacuation.exit.radiusM?[.1,.8,1]:[.3,.12,1],region:view.region||0,shieldGlow:true});
        }
        });
        return effects;
    },geometry:function(combat){
        if(!combat.convoy||!this.visible)return [];
        var state=combat.convoy;
        if(combat.wormholes&&combat.wormholes.length){
            // A formation has no single optical image. Keep immutable model
            // buffers shared, but place each freighter in its own finite image.
            var owner=cargoPlacement(state);
            return state.ships.filter(function(ship){return ship.hull>0&&(!state.evacuation||!ship.arrived);}).flatMap(function(ship){
                var axes=DW.fleetGuidance.frame(ship.forward||[0,1,0]),basis=new Float32Array(axes.right.concat(axes.back.map(function(v){return -v;}),axes.up));
                var placement=Object.assign({},owner,{region:ship.region||0,lensCenter:ship.position,lensRadius:100});
                return (models[ship.model]||[]).map(function(batch){return Object.assign({},batch,{origin:ship.position,basis:basis,cargoSeed:cargoRecipes.cargoSeed(ship.id),placement:placement});});
            });
        }
        var key=state.ships.map(function(s){return s.id+':'+s.model+':'+(s.hull>0&&(!state.evacuation||!s.arrived)?'1':'0');}).join('|'),cached=cache.get(state);
        if(!cached||cached.key!==key){
            /** @type {Batch[]} */var batches=[];
            Object.keys(models).forEach(function(name){
                var ships=state.ships.filter(function(s){return s.hull>0&&(!state.evacuation||!s.arrived)&&s.model===name;});if(!ships.length)return;
                var offsets=new Float32Array(ships.flatMap(function(s){return [s.slot[0],s.slot[1],s.slot[2]-1200];}));
                var rights=new Float32Array(offsets.length),forwards=new Float32Array(offsets.length),ups=new Float32Array(offsets.length);
                models[name].forEach(function(batch){batches.push(Object.assign({},batch,{instanceOffsets:offsets,instanceCargoSeeds:new Float32Array(ships.map(function(s){return cargoRecipes.cargoSeed(s.id);})),instanceRights:rights,instanceForwards:forwards,instanceUps:ups}));});
            });
            cached={key:key,batches:batches};cache.set(state,cached);
        }
        var origin=/** @type {[number,number,number]} */([0,0,1200]);
        var currentBatches=cached.batches;
        Object.keys(models).forEach(function(name){
            var ships=state.ships.filter(function(s){return s.hull>0&&(!state.evacuation||!s.arrived)&&s.model===name;}),batch=currentBatches.find(function(b){return b.vertices===models[name][0].vertices;});
            if(!batch||!batch.instanceOffsets)return;
            var offsets=batch.instanceOffsets;
            var rights=batch.instanceRights,forwards=batch.instanceForwards,ups=batch.instanceUps;
            ships.forEach(function(s,i){offsets.set([s.position[0],s.position[1],s.position[2]-1200],i*3);var axes=DW.fleetGuidance.frame(s.forward||[0,1,0]);if(rights)rights.set(axes.right,i*3);if(forwards)forwards.set(axes.back.map(function(v){return -v;}),i*3);if(ups)ups.set(axes.up,i*3);});
        });
        var placement=cargoPlacement(state);
        return cached.batches.map(function(batch){return Object.assign({},batch,{origin:origin,dynamicInstances:true,placement:placement});});
    }};
}());
