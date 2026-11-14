(function(){
    'use strict';
    /** @typedef {import('../experiments/types').Vector} Vector */
    /** @typedef {import('../experiments/types').Batch} Batch */
    /** @typedef {import('../experiments/types').FlightView} FlightView */
    var DW=/** @type {Required<import('../src/types').DriftworksNamespace>} */(window.Driftworks);
    var U=DW.sim.METERS_PER_UNIT;
    /** Cease new fire at convoy completion; existing rounds still own their lifetime.
     * @param {import('../experiments/types').Combat} combat */
    function weaponsEnabled(combat){return combat.enabled&&!(combat.convoy&&combat.convoy.complete);}
    /** @param {Vector} a @param {Vector} b */
    function sub(a,b){return a.map(function(v,i){return v-b[i];});}
    /** @param {Vector} a @param {Vector} b */
    function dot(a,b){return a.reduce(function(n,v,i){return n+v*b[i];},0);}
    /** @param {number} n @param {number} lo @param {number} hi */
    function clamp(n,lo,hi){return Math.max(lo,Math.min(hi,n));}
    /** @param {number} angle */
    function wrap(angle){return Math.atan2(Math.sin(angle),Math.cos(angle));}
    /** @param {number} current @param {number} goal @param {number} limit */
    function approach(current,goal,limit){return current+clamp(goal-current,-limit,limit);}
    /** Earliest positive constant-velocity intercept, relative meters and m/s.
     * @param {Vector} r @param {Vector} v @param {number} speed */
    function interceptTime(r,v,speed){
        var a=dot(v,v)-speed*speed,b=2*dot(r,v),c=dot(r,r);
        if(Math.abs(a)<1e-8)return b<0?-c/b:null;
        var discriminant=b*b-4*a*c;if(discriminant<0)return null;
        var root=Math.sqrt(discriminant),one=(-b-root)/(2*a),two=(-b+root)/(2*a);
        var time=Math.min(one>0?one:Infinity,two>0?two:Infinity);return Number.isFinite(time)?time:null;
    }
    /** World-aligned proxy boxes in meters; bow narrows toward its tip. */
    var boxes=Array.from({length:8},/** @param {unknown} _ @param {number} i */function(_,i){var a=i/8,b=(i+1)/8;return {min:[-652.5+a*333,-45*Math.pow(b,.82),-36*Math.pow(b,1.2)],max:[-652.5+b*333,45*Math.pow(b,.82),36*Math.pow(b,1.2)]};});
    boxes.push({min:[-319.5,-47.5,-38],max:[697,47.5,38]},{min:[480,-27,38],max:[529,27,79]});
    /** Segment/AABB intersection, including starting inside. @param {Vector} a @param {Vector} b @param {{min:number[];max:number[]}[]} boxes */
    function traceBoxes(a,b,boxes){
        var best=Infinity,normal=[0,0,0];
        boxes.forEach(function(box){
            var lo=0,hi=1,n=[0,0,0];
            for(var k=0;k<3;k++){
                var d=b[k]-a[k];
                if(Math.abs(d)<1e-10){if(a[k]<box.min[k]||a[k]>box.max[k])return;continue;}
                var near=(box.min[k]-a[k])/d,far=(box.max[k]-a[k])/d,sign=-1;
                if(near>far){var tmp=near;near=far;far=tmp;sign=1;}
                if(near>lo){lo=near;n=[0,0,0];n[k]=sign;}
                hi=Math.min(hi,far);if(lo>hi)return;
            }
            if(lo<=hi&&lo>=0&&lo<=1&&lo<best){best=lo;normal=n;}
        });
        return best===Infinity?null:{fraction:best,point:a.map(function(v,i){return v+(b[i]-v)*best;}),normal:normal};
    }
    /** @type {WeakMap<number[],Float32Array>} */var collisionBuffers=new WeakMap();
    /** @param {import('../experiments/types').AegisRigOptions} [options] @returns {import('../experiments/types').AegisSimulation} */
    function create(options){
        /** @type {import('../experiments/types').ShotSpace} */var shotMetric=false;
        /** @type {boolean|'thin-shell'} */var bridgeMetric=options&&options.bridge?(DW.flightMissions.current().sky.thinShell?'thin-shell':true):false;
        var sourceAsset=DW.aegisFlightAsset,unarmed=!!(options&&options.unarmed),origin=options?options.state.position:[0,0,1200],team=options?options.state.team:'ally';
        var asset=unarmed?Object.assign({},sourceAsset,{turrets:[],engines:[]}):sourceAsset;
        /** Collision meshes retain the same Float32 rounding as the displayed source.
         * @param {number[]} values */function vertices(values){var cached=collisionBuffers.get(values);if(!cached){cached=new Float32Array(values.map(function(v,i){return i%6<3?v/U:v;}));collisionBuffers.set(values,cached);}return cached;}
        /** @param {Vector} p @param {boolean} [inverse] */function rotate(p,inverse){var a=(options?options.state.heading:0)*(inverse?-1:1),c=Math.cos(a),s=Math.sin(a);return [c*p[0]-s*p[1],s*p[0]+c*p[1],p[2]];}
        var hangars=asset.hangars||[],collisionBoxes=boxes.slice();
        if(!unarmed)collisionBoxes[8]={min:boxes[8].min,max:[652.5,47.5,38]};
        hangars.forEach(function(h){
            /** @type {typeof boxes} */var cut=[];
            collisionBoxes.forEach(function(box){
                var lo=Math.max(box.min[0],h.position[0]-h.halfWidth),hi=Math.min(box.max[0],h.position[0]+h.halfWidth),bottom=h.position[2]-h.halfHeight,top=h.position[2]+h.halfHeight;
                if(lo>=hi||top<=box.min[2]||bottom>=box.max[2]){cut.push(box);return;}
                if(box.min[0]<lo)cut.push({min:box.min.slice(),max:[lo,box.max[1],box.max[2]]});
                if(hi<box.max[0])cut.push({min:[hi,box.min[1],box.min[2]],max:box.max.slice()});
                if(bottom>box.min[2])cut.push({min:[lo,box.min[1],box.min[2]],max:[hi,box.max[1],bottom]});
                if(top<box.max[2])cut.push({min:[lo,box.min[1],top],max:[hi,box.max[1],box.max[2]]});
            });collisionBoxes=cut;
        });
        /** @param {Vector} a @param {Vector} b */function hullHit(a,b){return traceBoxes(a,b,collisionBoxes);}
        var launchClock=1,launched=0;
        /** @type {import('../experiments/types').AegisBatteryTarget[]} */var batteryTargets=[];
        var batteryTargetId='',batterySearchAfter=0;
        var weapon=Object.assign({},DW.retailWeapons[0],{name:'Aegis point defense',fireWait:.16,damage:3});
        var heavyWeapon=Object.assign({},weapon,{name:'Aegis main battery',speed:700,lifetime:8,length:35,headRadius:2.5,tailRadius:2,damage:20,fireWait:.55});
        var mounts=asset.turrets.map(function(t,index){
            return {source:t,routeWait:0,route:/** @type {{direction:Vector;distance:number}|null} */(null),aimOffset:[0,0,0],yaw:0,elevation:0,targetId:'',randomState:(Math.imul(index+1,2654435761)>>>0),settled:0,burst:0,rest:0,specWait:0,specPause:2.8+(index%7)*.3,burstLength:.55+(index%3)*.05,burstPause:.8+(index%5)*.13,guns:DW.flightGuns.create()};
        });
        var engines=(asset.engines||[]).map(function(e){return {source:e};});
        // Tiny cached local bounds are independent of visual triangle count.
        var parts=mounts.map(function(m){return makePart(m.source.id,m.source.kind,m.source.position,m.source.batches,m);}).concat(engines.map(function(e){return makePart(e.source.id,'engine',e.source.position,e.source.batches,null);}));
        /** @param {string} id @param {string} kind @param {Vector} position @param {{vertices:number[]}[]} batches @param {typeof mounts[number]|null} mount */
        function makePart(id,kind,position,batches,mount){
            var collision=batches.map(function(b){return {vertices:vertices(b.vertices)};});
            var lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
            collision.forEach(function(b){for(var i=0;i<b.vertices.length;i+=6)for(var k=0;k<3;k++){lo[k]=Math.min(lo[k],b.vertices[i+k]*U);hi[k]=Math.max(hi[k],b.vertices[i+k]*U);}});
            var radius=Math.hypot(...lo.map(function(v,k){return Math.max(Math.abs(v),Math.abs(hi[k]));}))+1e-6;
            return {radius:radius,id:id,kind:kind,position:position,hp:kind==='heavy'?180:kind==='engine'?240:70,maxHp:kind==='heavy'?180:kind==='engine'?240:70,mount:mount,box:{min:lo,max:hi},original:collision};
        }
        var lastSurface=/** @type {{point:Vector;part:typeof parts[number]|null;shield?:boolean}|null} */(null);
        /** @param {typeof parts[number]} part @param {Vector} p */
        function partLocal(part,p){
            var d=sub(p,part.position),m=part.mount;if(!m)return d;
            var c=Math.cos(m.yaw),sn=Math.sin(m.yaw),ce=Math.cos(m.elevation),se=Math.sin(m.elevation),x=c*d[0]+sn*d[1];
            return [ce*x-se*d[2],-sn*d[0]+c*d[1],se*x+ce*d[2]];
        }
        /** @param {Vector} a @param {Vector} b @param {typeof mounts[number]} [ignore] */
        function partHit(a,b,ignore){
            var best=/** @type {{part:typeof parts[number];fraction:number}|null} */(null);
            parts.forEach(function(p){
                if(ignore&&p.mount===ignore)return;
                // Rotation-invariant bounds reject distant segments before allocating
                // local rays or evaluating turret trigonometry. Exact hits stay unchanged.
                for(var axis=0;axis<3;axis++)if(Math.min(a[axis],b[axis])>p.position[axis]+p.radius||Math.max(a[axis],b[axis])<p.position[axis]-p.radius)return;
                var start=partLocal(p,a),end=partLocal(p,b);if(!traceBoxes(start,end,[p.box]))return;
                var d=sub(end,start),fraction=Infinity;
                p.original.forEach(function(batch){var v=batch.vertices;
                    for(var i=0;i<v.length;i+=18){
                        var ax=v[i]*U,ay=v[i+1]*U,az=v[i+2]*U,ex=v[i+6]*U-ax,ey=v[i+7]*U-ay,ez=v[i+8]*U-az,fx=v[i+12]*U-ax,fy=v[i+13]*U-ay,fz=v[i+14]*U-az;
                        var px=d[1]*fz-d[2]*fy,py=d[2]*fx-d[0]*fz,pz=d[0]*fy-d[1]*fx,det=ex*px+ey*py+ez*pz;if(Math.abs(det)<1e-9)continue;
                        var tx=start[0]-ax,ty=start[1]-ay,tz=start[2]-az,u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;
                        var qx=ty*ez-tz*ey,qy=tz*ex-tx*ez,qz=tx*ey-ty*ex,w=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(w<0||u+w>1)continue;
                        var t=(fx*qx+fy*qy+fz*qz)/det;if(t>=0&&t<=1&&t<fraction)fraction=t;
                    }
                });
                if(fraction<Infinity&&(!best||fraction<best.fraction))best={part:p,fraction:fraction};
            });return best;
        }
        /** Smooth cross-sections shared with the visible shield envelope. @param {Vector} p */
        function shieldField(p){
            var profiles=DW.aegisShieldEnvelope&&DW.aegisShieldEnvelope.profiles;
            if(!profiles)return Math.hypot(p[0]/810,p[1]/190,p[2]/190)-1;
            var first=profiles[0],last=profiles[profiles.length-1];
            if(p[0]<first.x||p[0]>last.x)return 1+Math.min(Math.abs(p[0]-first.x),Math.abs(p[0]-last.x));
            var at=(p[0]-first.x)/(last.x-first.x)*(profiles.length-1),i=Math.min(profiles.length-2,Math.floor(at)),f=at-i,a=profiles[i],b=profiles[i+1];
            var w=a.w+(b.w-a.w)*f,lo=a.lo+(b.lo-a.lo)*f,hi=a.hi+(b.hi-a.hi)*f;
            return Math.pow(p[1]/w,4)+Math.pow((p[2]-(hi+lo)/2)/((hi-lo)/2),4)-2;
        }
        /** @param {Vector} a @param {Vector} b */
        function shieldHit(a,b){
            if(unarmed||options&&options.state.integrity<=10000||shieldField(a)<0)return null;
            if(!traceBoxes(a,b,[{min:[-820,-200,-200],max:[820,200,200]}]))return null;
            var distance=Math.hypot(...sub(b,a)),steps=Math.max(1,Math.ceil(distance/4)),previous=0;
            for(var i=1;i<=steps;i++){
                var f=i/steps,p=a.map(function(v,k){return v+(b[k]-v)*f;});
                if(shieldField(p)<=0){var lo=previous,hi=f;for(var j=0;j<20;j++){var mid=(lo+hi)/2;if(shieldField(a.map(function(v,k){return v+(b[k]-v)*mid;}))>0)lo=mid;else hi=mid;}
                    p=a.map(function(v,k){return v+(b[k]-v)*hi;});var n=p.map(function(_,k){var plus=p.slice(),minus=p.slice();plus[k]+=.01;minus[k]-=.01;return shieldField(plus)-shieldField(minus);}),size=Math.hypot(...n)||1;
                    return {fraction:hi,point:p,normal:n.map(function(v){return v/size;})};
                }previous=f;
            }return null;
        }
        /** Finalized projectile impacts only: visibility/convergence probes never mutate health.
         * @param {Vector} point @param {number} amount @param {import('../experiments/types').Combat} combat */
        function damage(point,amount,combat){
            if(unarmed||options&&options.state.integrity<=0||!Number.isFinite(amount)||amount<=0)return false;
            if(lastSurface&&lastSurface.shield&&Math.hypot(...sub(point,lastSurface.point))<1e-7){recordImpact(point,amount);shieldHits.push({point:local(point),time:seconds,heavy:amount>=20});if(shieldHits.length>32)shieldHits.shift();damageHull(amount,combat);return true;}
            var p=local(point),part=lastSurface&&Math.hypot(...sub(point,lastSurface.point))<1e-7?lastSurface.part:parts.find(function(part){var q=partLocal(part,p);return q.every(function(v,k){return v>=part.box.min[k]-.05&&v<=part.box.max[k]+.05;});});
            if(!part&&!collisionBoxes.some(function(box){return p.every(function(v,k){return v>=box.min[k]-.05&&v<=box.max[k]+.05;});}))return false;
            if(options||part&&part.hp>0)recordImpact(point,amount);
            damageHull(amount,combat);
            if(!part||part.hp<=0)return !!options;
            if(DW.flightMissions&&DW.flightMissions.resolve(combat.mode).combatSandbox)return true;
            part.hp=Math.max(0,part.hp-amount);
            if(part.hp===0){
                if(part.mount){part.mount.targetId='';part.mount.burst=0;}
                combat.flashes.push({position:world(part.position),velocity:options?options.state.velocity.map(function(v){return v/U;}):[0,0,0],age:0,scale:part.kind==='heavy'?6:4,destruction:true});
            }
            return true;
        }
        /** Receiver-local finalized heavy impacts; probes never enter this journal.
         * @param {Vector} point @param {number} amount */
        function recordImpact(point,amount){if(amount<20)return;impactHits.push({point:local(point),time:seconds});if(impactHits.length>32)impactHits.shift();}
        /** Hull destruction disables every surviving system once; wrecks remain collidable.
         * @param {number} amount @param {import('../experiments/types').Combat} combat */
        function damageHull(amount,combat){
            if(!options||DW.flightMissions&&DW.flightMissions.resolve(combat.mode).combatSandbox)return;
            var before=options.state.integrity;
            options.state.integrity=Math.max(0,before-amount);
            if(before>0&&options.state.integrity===0){
                parts.forEach(function(p){p.hp=0;if(p.mount){p.mount.targetId='';p.mount.burst=0;}});
                combat.flashes.push({position:origin.slice(),velocity:options.state.velocity.map(function(v){return v/U;}),age:0,scale:40,destruction:true,region:options.state.region||0});
            }
        }
        function components(){return parts.map(function(p){return {id:'capital-'+team+'-'+p.id,kind:p.kind,hp:p.hp,maxHp:p.maxHp,position:world(p.position)};});}
        /** @type {WeakMap<import('../experiments/types').FlightState,Vector>} */var contactEyes=new WeakMap();
        var seconds=0,contacts=0,confirmedHits=0,torpedoClock=6,torpedoRemaining=0,torpedoTube=0;
        /** @type {{point:Vector;time:number}[]} */var impactHits=[];
        /** @type {{point:Vector;time:number;heavy:boolean}[]} */var shieldHits=[];
        /** @param {Vector} p */function local(p){return rotate(p.map(function(v,i){return (v-origin[i])*U;}),true);}
        /** @param {Vector} p */function world(p){return rotate(p).map(function(v,i){return v/U+origin[i];});}
        /** Independent continuous hull aim coordinates in the opposing ship's frame.
         * @param {typeof mounts[number]} m */function randomAim(m){
            /** @returns {number} */function random(){m.randomState=(Math.imul(m.randomState,1664525)+1013904223)>>>0;return m.randomState/4294967296;}
            m.aimOffset=[-300+random()*920,-40+random()*80,-32+random()*64];
            // Alternate hull pressure with live subsystem targets to avoid a disarmed stalemate.
            var rig=options&&options.opponentRig,candidates=rig&&rig.components?rig.components().filter(function(p){return p.hp>0;}):[];
            if(options&&options.opponent.integrity<=10000&&candidates.length&&random()<.5){
                var chosen=candidates[Math.floor(random()*candidates.length)],delta=chosen.position.map(function(v,i){return (v-options.opponent.position[i])*U;}),angle=options.opponent.heading,c=Math.cos(angle),s=Math.sin(angle);
                m.aimOffset=[c*delta[0]+s*delta[1],-s*delta[0]+c*delta[1],delta[2]];
                return;
            }
            // Avoid deliberately aiming down an empty through-hangar passage.
            hangars.forEach(function(h){if(Math.abs(m.aimOffset[0]-h.position[0])<h.halfWidth&&Math.abs(m.aimOffset[2]-h.position[2])<h.halfHeight)m.aimOffset[0]=h.position[0]+h.halfWidth+10+random()*25;});
        }
        /** @param {import('../experiments/types').Combat} [combat] */
        function reset(combat){torpedoClock=6;torpedoRemaining=0;torpedoTube=0;batteryTargetId='';batterySearchAfter=0;batteryTargets=[];shieldHits=[];impactHits=[];lastSurface=null;parts.forEach(function(p){p.hp=p.maxHp;});launchClock=1;launched=0;if(!unarmed&&combat&&hangars.length){combat.hangarSupport=true;combat.enemies=combat.enemies.filter(function(e){return e.team!=='ally';});}contactEyes=new WeakMap();seconds=0;contacts=0;confirmedHits=0;mounts.forEach(function(m,i){m.routeWait=-(i%12)*.01;m.route=null;m.yaw=0;m.elevation=0;m.targetId='';m.settled=0;m.burst=0;m.specWait=m.specPause;m.randomState=Math.imul(i+1+(team==='enemy'?97:0),2654435761)>>>0;m.rest=m.source.kind==='heavy'?.15+m.randomState/4294967296*3.5:i*.037;if(m.source.kind==='heavy')randomAim(m);m.guns=DW.flightGuns.create();m.guns.cooldown=i*.013;});}
        /** Main batteries engage the opposing hull, never the fighter roster.
         * @param {typeof mounts[number]} m @param {number} dt @param {FlightView} view */
        function stepHeavy(m,dt,view){
            if(!options)return;
            var selected=options.batteryTargets?batteryTargets.find(function(t){return t.id===batteryTargetId;}):null;
            if(options.batteryTargets&&!selected){
                m.targetId='';m.burst=0;
                DW.flightGuns.step(m.guns,view.state,heavyWeapon,false,dt,function(a,b,bolt){return traceRound(m,view,a,b,bolt);},undefined,undefined,undefined,shotMetric);return;
            }
            var opponent=selected||options.opponent,p=m.source.position,side=m.source.side;
            var heading=selected?0:options.opponent.heading,ch=Math.cos(heading),sh=Math.sin(heading),offset=selected?[0,0,0]:m.aimOffset;
            var target=opponent.position.map(function(v,i){return v+(i===0?ch*offset[0]-sh*offset[1]:i===1?sh*offset[0]+ch*offset[1]:offset[2])/U;});
            var bridge=!!options.bridge||!!(view.combat.wormholes&&view.combat.wormholes.length),path=/** @type {{direction:Vector;distance:number}|null} */(null);
            if(bridge){
                m.routeWait-=dt;
                if(m.routeWait<=0){
                    var start=world(p),route=DW.flightGuns.ballisticPath(start,target,options.state.region||0,opponent.region||0,shotMetric);
                    if(route){var travel=route.distance*U/heavyWeapon.speed;target=target.map(function(v,i){return v+opponent.velocity[i]*travel/U;});route=DW.flightGuns.ballisticPath(start,target,options.state.region||0,opponent.region||0,shotMetric);}
                    m.route=route;m.routeWait+=.12;
                }
                path=m.route;
            }
            if(bridge&&path){const route=path;target=world(p).map(function(v,i){return v+route.direction[i]*route.distance;});}
            var relative=sub(local(target),p),velocity=bridge?[0,0,0]:rotate(opponent.velocity,true),time=interceptTime(relative,velocity,heavyWeapon.speed);
            var travelTime=time===null?0:time;
            var aim=(!bridge?(options.state.region||0)===(opponent.region||0):!!path)&&time!==null&&time<=heavyWeapon.lifetime?target.map(function(v,i){return v+(bridge?0:opponent.velocity[i]*travelTime/U);}):null;
            var d=aim?sub(local(aim),p):relative,goalYaw=wrap(Math.atan2(d[1],d[0])-Math.PI),goalElevation=side*clamp(Math.atan2(d[2]*side,Math.hypot(d[0],d[1])),bridge?-.2:0,Math.PI*.47);
            m.targetId=selected?selected.id:'capital-'+options.opponent.team;
            m.yaw+=clamp(wrap(goalYaw-m.yaw),-.35*dt,.35*dt);m.elevation=approach(m.elevation,goalElevation,.25*dt);
            var cy=Math.cos(m.yaw),sy=Math.sin(m.yaw),ce=Math.cos(m.elevation),se=Math.sin(m.elevation),forward=[-cy*ce,-sy*ce,se];
            var clear=!!aim&&(bridge||d[2]*side>0)&&Math.abs(wrap(goalYaw-m.yaw))<.018&&Math.abs(goalElevation-m.elevation)<.018&&!hullHit(p.map(function(v,i){return v+forward[i]*45.1;}),local(aim));
            if(clear&&aim&&view.combat.wormholes&&view.combat.wormholes.length){
                var actual=DW.wormholes.advanceRay(view.combat.wormholes,world(p),rotate(forward),Math.hypot(...sub(local(aim),p))/U,options.state.region||0,view.combat.time,U);
                if(actual.region!==(opponent.region||0))clear=false;
            }
            var active=options.state.mainBatteryClear!==false&&weaponsEnabled(view.combat)&&!view.combat.dead&&!view.combat.roundOver&&options.state.integrity>0&&opponent.integrity>0;
            if(clear)m.rest=Math.max(0,m.rest-dt);m.settled=clear?m.settled+dt:0;
            if(!clear&&m.burst>0){m.burst=0;m.rest=3;}
            if(active&&clear&&m.settled>.25&&m.rest<=0&&m.burst<=0)m.burst=.7;
            DW.flightGuns.step(m.guns,{region:options&&options.state.region||0,eye:world(p),right:rotate([-sy,cy,0]),up:rotate([cy*se,sy*se,ce]),back:rotate(forward.map(function(v){return -v;}))},heavyWeapon,active&&clear&&m.burst>0,dt,
                function(a,b,bolt){return traceRound(m,view,a,b,bolt);},aim?function(){return aim;}:undefined,2,[[-7.65,45.09,-.45*side],[7.65,45.09,-.45*side]],shotMetric);
            if(m.burst>0){m.burst=Math.max(0,m.burst-dt);if(m.burst<=0){
                m.randomState=(Math.imul(m.randomState,1664525)+1013904223)>>>0;
                m.rest=2.8+m.randomState/4294967296*2.4;
                randomAim(m);
            }}
        }
        var roundObserver=/** @type {((a:Vector,b:Vector,bolt:import('../experiments/types').Bolt,hit:Vector|null,heavy:boolean,view:FlightView)=>void)|null} */(null);
        /** Already-fired rounds retain their damage after a mount is destroyed.
         * @param {typeof mounts[number]} m @param {FlightView} view @param {Vector} a @param {Vector} b @param {import('../experiments/types').Bolt} bolt */
        function traceRound(m,view,a,b,bolt){
            var point=traceRoundHit(m,view,a,b,bolt);
            if(roundObserver)roundObserver(a,point||b,bolt,point,m.source.kind==='heavy',view);
            return point;
        }
        /** @param {typeof mounts[number]} m @param {FlightView} view @param {Vector} a @param {Vector} b @param {import('../experiments/types').Bolt} bolt */
        function traceRoundHit(m,view,a,b,bolt){
            var own=(bolt.region||0)!==(options&&options.state.region||0)?null:hit(a,b,m,bolt),opponentRig=options&&options.opponentRig,other=opponentRig&&(!options||(bolt.region||0)===(options.opponent.region||0))?opponentRig.hit(a,b,bolt):null;
            var point=other&&(!own||Math.hypot(...sub(other,a))<Math.hypot(...sub(own,a)))?other:own;
            if(m.source.kind==='heavy'&&!(options&&options.batteryTargets)){
                if(point===other&&other&&options){
                    if(opponentRig&&opponentRig.damage)opponentRig.damage(other,bolt.weapon.damage,view.combat);else options.opponent.integrity=Math.max(0,options.opponent.integrity-bolt.weapon.damage);
                    // Sustained evacuation salvos use impact flashes; actual capital
                    // destruction still owns its full breakup/explosion effect.
                    confirmedHits++;view.combat.flashes.push({position:other.slice(),velocity:options.opponent.velocity.map(function(v){return v/U;}),age:0,scale:5,destruction:view.combat.mode!=='fleet-evacuation',region:options.opponent.region||0});
                }return point;
            }
            /** @type {import('../experiments/types').TerrainHit} */var surface=function(){return point;};
            surface.onImpact=function(p,round){if(opponentRig&&opponentRig.damage&&opponentRig.damage(p,round.weapon.damage,view.combat))confirmedHits++;};
            return DW.flightSim.trace(view.combat,a,b,bolt,team==='ally'?'player':'capital-enemy',surface,view.state,.25,function(){confirmedHits++;if(team==='enemy'&&view.combat.convoy&&view.combat.convoy.evacuation)view.combat.convoy.evacuation.capitalHits++;});
        }
        /** @param {number} elapsed @param {FlightView} view */
        function step(elapsed,view){
            bridgeMetric=options&&options.bridge?(DW.flightMissions.resolve(view.combat.mode).sky.thinShell?'thin-shell':true):false;
            shotMetric=view.combat.wormholes&&view.combat.wormholes.length?{links:view.combat.wormholes,time:view.combat.time}:bridgeMetric;
            if(!Number.isFinite(elapsed)||elapsed<=0)return;
            var dt=Math.min(.1,elapsed),combat=view.combat;seconds+=dt;
            if(options&&options.batteryTargets){
                batteryTargets=options.batteryTargets(combat).filter(function(t){return t.integrity>0;});
                if(seconds>=batterySearchAfter||batteryTargetId!==''&&!batteryTargets.some(function(t){return t.id===batteryTargetId;})){
                    var origin=options.state.position,region=options.state.region||0;
                    var current=batteryTargets.find(function(t){return t.id===batteryTargetId;});
                    /** @param {import('../experiments/types').AegisBatteryTarget} target */
                    function reachable(target){var route=DW.flightGuns.ballisticPath(origin,target.position,region,target.region,shotMetric);return !!route&&route.distance*U<=heavyWeapon.speed*heavyWeapon.lifetime;}
                    if(!current||!reachable(current)){
                        batteryTargets.sort(function(a,b){return Math.hypot(...sub(a.position,origin))-Math.hypot(...sub(b.position,origin));});
                        var candidate=batteryTargets.find(reachable);batteryTargetId=candidate?candidate.id:'';
                    }
                    batterySearchAfter=seconds+.75;
                }
            }
            // A smooth shield catches fast incoming craft before hull corners can trap them.
            DW.flightSim.participants(combat).forEach(function(craft){
            var pose=craft.pose;if(craft.hp<=0||craft.hangarLaunch||options&&(pose.region||0)!==(options.state.region||0))return;
            var lastEye=contactEyes.get(pose),responded=false;
            var current=local(pose.eye),previous=lastEye||current,velocity=sub(pose.velocity,options?options.state.velocity:[0,0,0]);
            var shell=Math.hypot(...velocity)>30?shieldHit(previous,current):null;
            if(shell){
                var point=shell.point,n=shell.normal;
                var normal=rotate(n),inward=dot(velocity,normal);
                if(inward<0){responded=true;pose.eye=world(point.map(function(v,i){return v+n[i]*3;}));pose.velocity=pose.velocity.map(function(v,i){return v-1.8*inward*normal[i];});contacts++;
                    shieldHits.push({point:point.slice(),time:seconds,heavy:false});if(shieldHits.length>32)shieldHits.shift();
                }
            }else if(lastEye){var collision=hullHit(previous,current);if(collision){
                var localNormal=collision.normal,normal=rotate(localNormal),inward=dot(velocity,normal);
                pose.eye=world(collision.point.map(function(v,i){return v+localNormal[i]*3;}));
                if(inward<0){responded=true;pose.velocity=pose.velocity.map(function(v,i){return v-1.8*inward*normal[i];});}contacts++;
            }}if(responded)pose.ramp=[dot(pose.velocity,pose.right),dot(pose.velocity,pose.up),-dot(pose.velocity,pose.back)];
            contactEyes.set(pose,local(pose.eye));
            if(responded)DW.flightSim.collisionChanged(combat,craft);
            });
            if(!unarmed&&(team==='ally'||options&&options.bridge)&&combat.hangarSupport&&hangars.length&&weaponsEnabled(combat)&&!combat.dead&&!combat.roundOver&&(!options||options.state.integrity>0)){
                launchClock=Math.max(0,launchClock-dt);
                var allies=combat.enemies.filter(function(e){return e.hp>0&&e.team===team;});
                if(launchClock<=0&&allies.length<8){
                    var hangar=hangars[Math.floor(launched/2)%hangars.length],side=launched%2?1:-1,pose=DW.arcade.create(0);
                    pose.eye=world(hangar.position);pose.right=rotate([side,0,0]);pose.up=[0,0,1];pose.back=rotate([0,-side,0]);pose.velocity=rotate([0,side*60,0]).map(function(v,i){return v+(options?options.state.velocity[i]:0);});pose.throttle=.7;pose.ramp=[0,0,0];pose.region=options&&options.state.region||0;
                    var craft=DW.flightSim.createCraft('aegis-launch-'+(options&&options.bridge?team+'-':'')+(++launched),pose,team);
                    craft.index=(launched-1)%8;craft.artWave=combat.wave;craft.callsign='Bay '+launched;craft.controller='ai';craft.opponentStyle=options&&options.bridge?'fso-breaker':combat.opponentStyle||'baseline';if(options&&options.bridge)craft.skill=2;craft.mode='launch';craft.goal=world([hangar.position[0],side*160,hangar.position[2]]);craft.hangarLaunch={remaining:2.2};
                    DW.flightSim.equip(craft,DW.arcade.profiles[0],DW.flightSim.defaultWeapon(DW.arcade.profiles[0]));
                    if(combat.useHullModels){var selection=combat.hullModels?combat.hullModels[team]:'mixed';craft.collision={kind:'model',modelId:DW.shipPackModels.craftModel(craft,selection,combat.wave).id};}
                    combat.enemies=combat.enemies.filter(function(e){return e.hp>0||!e.id.startsWith('aegis-launch-');});
                    combat.enemies.push(craft);launchClock=3;
                }
            }
            if(unarmed)return;
            if(options&&options.opponentRig&&DW.flightMissiles){
                var owner='capital-'+team,enemy=options.opponent,region=options.state.region||0;
                DW.flightMissiles.state(combat).missiles.forEach(function(m){if(m.torpedo&&m.owner===owner)m.targetPoint=enemy.position.slice();});
                torpedoClock-=dt;
                if(weaponsEnabled(combat)&&combat.missilesEnabled!==false&&options.state.integrity>0&&enemy.integrity>0&&region===(enemy.region||0)&&torpedoClock<=0){
                    if(!torpedoRemaining)torpedoRemaining=6;
                    var side=local(enemy.position)[1]>=0?1:-1;
                    DW.flightMissiles.launchTorpedo(combat,owner,team,world([-180+(torpedoTube%3)*90,side*62,12]),rotate([0,side,0]),enemy.position,region);
                    torpedoTube++;torpedoRemaining--;torpedoClock=torpedoRemaining?.32:20;
                }
            }

            var roster=DW.flightSim.alive(combat);if(team==='enemy'&&combat.player.hp>0)roster=roster.concat([combat.player]);
            var targets=roster.filter(function(c){return (c.team||'enemy')!==team&&(c.pose.region||0)===(options&&options.state.region||0);}).map(function(c){return {craft:c,position:local(c.pose.eye)};});
            var incoming=DW.flightMissiles?DW.flightMissiles.torpedoTargets(combat,team,options&&options.state.region||0).map(function(c){return {craft:c,position:local(c.pose.eye)};}):[];
            DW.flightSim.collisionBatch(combat,function(){mounts.forEach(function(m){
                var part=parts.find(function(p){return p.mount===m;});
                if(part&&part.hp<=0){DW.flightGuns.step(m.guns,view.state,m.source.kind==='heavy'?heavyWeapon:weapon,false,dt,function(a,b,bolt){return traceRound(m,view,a,b,bolt);},undefined,undefined,undefined,shotMetric);return;}
                if(m.source.kind==='heavy'){stepHeavy(m,dt,view);return;}
                var p=m.source.position,side=m.source.side;
                // Retain a valid lock; each mount independently samples a new contact.
                var range2=weapon.speed*weapon.speed*weapon.lifetime*weapon.lifetime;
                /** @param {{position:Vector}} candidate */
                function eligible(candidate){var q=candidate.position,dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];return dz*side>2&&dx*dx+dy*dy+dz*dz<range2;}
                var contacts=incoming.some(eligible)?incoming:targets;
                var retained=contacts.find(function(candidate){return candidate.craft.id===m.targetId;});
                var target=/** @type {import('../experiments/types').Craft|null} */(retained&&eligible(retained)?retained.craft:null),count=0;
                if(!target)for(var candidate of contacts){
                    if(!eligible(candidate))continue;
                    count++;
                    // Seeded per-mount reservoir sampling avoids nearest-target dogpiles
                    // and candidate arrays/sorts, while keeping resets reproducible.
                    m.randomState=(Math.imul(m.randomState,1664525)+1013904223)>>>0;
                    if(m.randomState/4294967296<1/count)target=candidate.craft;
                }
                m.targetId=target?target.id:'';
                var goalYaw=0,goalElevation=side*.08,aim=/** @type {Vector|null} */(null);
                if(target){
                    var d=sub(local(target.pose.eye),p),flight=interceptTime(d,rotate(target.pose.velocity,true),weapon.speed);
                    if(flight!==null&&flight<=weapon.lifetime){
                        var travelTime=flight,velocity=target.pose.velocity;aim=target.pose.eye.map(function(v,i){return v+velocity[i]*travelTime/U;});
                        if(combat.wormholes&&combat.wormholes.length){
                            var visible=DW.flightGuns.ballisticPath(world(p),target.pose.eye,options&&options.state.region||0,target.pose.region||0,shotMetric);
                            const linkedAim=visible?DW.flightGuns.lead({eye:world(p),right:[1,0,0],up:[0,0,1],back:[0,-1,0],region:options&&options.state.region||0},target.pose,weapon,shotMetric,10):null;
                            aim=linkedAim?world(p).map(function(v,k){return v+linkedAim.direction[k]*linkedAim.distance;}):null;
                        }
                        d=sub(local(aim||target.pose.eye),p);goalYaw=wrap(Math.atan2(d[1],d[0])-Math.PI);
                        goalElevation=side*clamp(Math.atan2(d[2]*side,Math.hypot(d[0],d[1])),0,Math.PI*.47);
                    }
                }
                var previousYaw=m.yaw,previousElevation=m.elevation;
                m.yaw+=clamp(wrap(goalYaw-m.yaw),-2.8*dt,2.8*dt);
                m.elevation=approach(m.elevation,goalElevation,2.2*dt);
                var yaw=m.yaw,el=m.elevation;
                var forward=[-Math.cos(yaw)*Math.cos(el),-Math.sin(yaw)*Math.cos(el),Math.sin(el)];
                var up=[Math.cos(yaw)*Math.sin(el),Math.sin(yaw)*Math.sin(el),Math.cos(el)];
                var right=[-Math.sin(yaw),Math.cos(yaw),0];
                var ready=!!target&&!!aim&&Math.abs(wrap(goalYaw-m.yaw))<.035&&Math.abs(goalElevation-el)<.035;
                if(ready&&aim){var aimDirection=sub(local(aim),p),distance=Math.hypot.apply(null,aimDirection);if(dot(forward,aimDirection)/distance<.999)ready=false;var muzzle=p.map(function(v,i){return v+forward[i]*10.12;});if(hullHit(muzzle,local(aim)))ready=false;}
                // Fire only after the mount settles; track through the pauses.
                var slewRate=Math.hypot(m.yaw-previousYaw,m.elevation-previousElevation)/dt;
                var stable=weaponsEnabled(combat)&&(!options||options.state.integrity>0)&&ready&&slewRate<=.8;
                m.rest=Math.max(0,m.rest-dt);
                m.settled=stable?m.settled+dt:0;
                if(!stable&&m.burst>0){m.burst=0;m.rest=m.burstPause;}
                if(stable&&m.settled>=.12&&m.burst<=0&&m.rest<=0)m.burst=m.burstLength;
                // A quiet mount can occasionally loose one twin volley along its barrels.
                // Never redirect this imperfect shot to the target or sweep a continuous hose.
                if(weaponsEnabled(combat)&&target)m.specWait=Math.max(0,m.specWait-dt);
                var speculative=false;
                if(weaponsEnabled(combat)&&(!options||options.state.integrity>0)&&target&&!stable&&m.burst<=0&&m.rest<=0&&m.specWait<=0&&m.guns.cooldown<=1e-9){
                    var toward=sub(local(aim||target.pose.eye),p),span=Math.hypot.apply(null,toward);
                    if(span>0&&dot(forward,toward)/span>=.70710678){
                        var launch=p.map(function(v,k){return v+forward[k]*9.9;}),end=p.map(function(v,k){return v+forward[k]*weapon.speed*weapon.lifetime;});
                        speculative=!hullHit(launch,end);
                    }
                }
                var trigger=((stable&&m.burst>0)||speculative)&&(!(combat.wormholes&&combat.wormholes.length)||!!aim);
                if(trigger&&combat.wormholes&&combat.wormholes.length&&target){
                    var shotStart=world(p),direction=rotate(forward),reach=aim?Math.hypot(...sub(local(aim),p)):weapon.speed*weapon.lifetime;
                    var actual=DW.wormholes.advanceRay(combat.wormholes,shotStart,direction,reach/U,options&&options.state.region||0,combat.time,U);
                    if(actual.region!==(target.pose.region||0))trigger=false;
                }
                if(trigger&&team==='ally'&&combat.convoy){
                    var reach=aim?Math.hypot(...sub(local(aim),p)):weapon.speed*weapon.lifetime;
                    var muzzle=world(p.map(function(v,k){return v+forward[k]*10.12;}));
                    var end=world(p.map(function(v,k){return v+forward[k]*reach;}));
                    // Cover both barrels, not only the central aim ray. Never fire
                    // through live civilian hulls, even during an imperfect volley.
                    if(DW.convoyMission.trace(combat,muzzle,end,weapon.headRadius+2))trigger=false;
                }
                var firedBefore=m.guns.fired;
                DW.flightGuns.step(m.guns,{region:options&&options.state.region||0,eye:world(p),right:rotate(right),up:rotate(up),back:rotate(forward.map(function(v){return -v;}))},weapon,trigger,dt,
                    function(a,b,bolt){
                        return traceRound(m,view,a,b,bolt);
                    },
                    !speculative&&aim?function(){return aim;}:undefined,2,[[-1.683,9.9,-.099*side],[1.683,9.9,-.099*side]],shotMetric);
                if(m.guns.fired>firedBefore){m.specWait=m.specPause;if(speculative)m.rest=m.burstPause;}
                if(m.burst>0){m.burst=Math.max(0,m.burst-dt);if(m.burst<=0)m.rest=m.burstPause;}
            });});
        }
         /** @param {Vector} a @param {Vector} b @param {typeof mounts[number]} [ignore] @param {import('../experiments/types').Bolt} [bolt] */function hit(a,b,ignore,bolt){
            var la=local(a),lb=local(b),relative=bolt?sub(bolt.direction.map(function(v){return v*bolt.weapon.speed;}),options?options.state.velocity:[0,0,0]):[0,0,0],shell=bolt&&!bolt.visibilityProbe&&Math.hypot(...relative)>30?shieldHit(la,lb):null;
            if(shell){var shieldPoint=world(shell.point);lastSurface={point:shieldPoint.slice(),part:null,shield:true};return shieldPoint;}
            var h=hullHit(la,lb),p=partHit(la,lb,ignore),component=p&&(!h||p.fraction<h.fraction)?p:null;
            var fraction=component?component.fraction:h?h.fraction:Infinity;
            var point=Number.isFinite(fraction)?a.map(function(v,i){return v+(b[i]-v)*fraction;}):null;
            if(!bolt||!bolt.visibilityProbe)lastSurface=point?{point:point.slice(),part:component?component.part:null}:null;return point;
        }
        function readout(){if(unarmed)return 'AEGIS / 1,305 m · UNARMED';var shots=mounts.reduce(function(n,m){return n+m.guns.fired;},0);return 'AEGIS / 1,305 m\n12 heavy batteries standing by · 12 point-defense mounts\nPD: '+shots+' rounds / '+confirmedHits+' confirmed hits\n'+seconds.toFixed(1)+' s · '+contacts+' hull contacts'+(hangars.length?'\nHangar: '+launched+' fighters launched':'');}
        function telemetry(){return {seconds:seconds,contacts:contacts,launches:launched,shots:mounts.reduce(function(n,m){return n+m.guns.fired;},0),hits:confirmedHits,mounts:mounts.map(function(m){return {yaw:m.yaw,elevation:m.elevation,side:m.source.side,kind:m.source.kind,targetId:m.targetId,shots:m.guns.fired,aimPoint:m.source.kind==='heavy'?m.aimOffset.slice():undefined};})};}
        function visualState(){return {linkedShots:typeof shotMetric==='object',asset:sourceAsset,unarmed:unarmed,origin:origin,team:team,mounts:mounts,parts:parts,shieldHits:shieldHits,impactHits:impactHits,seconds:seconds,bridgeMetric:bridgeMetric};}
        reset();return {observeRounds:function(observer){roundObserver=observer;},visualState:visualState,setMountAim:function(index,yaw,elevation){var m=mounts[index];if(m){m.yaw=yaw;m.elevation=elevation;}},reset:reset,step:step,readout:readout,hit:/** @param {Vector} a @param {Vector} b @param {import('../experiments/types').Bolt} [bolt] */function(a,b,bolt){return hit(a,b,undefined,bolt);},damage:damage,components:components,telemetry:telemetry};
    }
    DW.aegisSim={create:create};
}());
