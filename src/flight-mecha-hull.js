(function(){
    'use strict';
    /** @typedef {import('../experiments/types').Vector} Vector */
    /** @typedef {import('../experiments/types').MechaHullFrame} Frame */
    /** @typedef {import('../experiments/types').MechaHullSurface} Surface */
    /** @typedef {import('../experiments/types').MechaHullEnvironment} Environment */
    /** @typedef {import('../experiments/types').FlightState} State */
    var DW=/** @type {Required<import('../src/types').DriftworksNamespace>} */(window.Driftworks),U=DW.sim.METERS_PER_UNIT;
    /** @param {Vector} a @param {Vector} b */function add(a,b){return a.map(function(v,i){return v+b[i];});}
    /** @param {Vector} a @param {Vector} b */function sub(a,b){return a.map(function(v,i){return v-b[i];});}
    /** @param {Vector} a @param {number} n */function scale(a,n){return a.map(function(v){return v*n;});}
    /** @param {Vector} a @param {Vector} b */function dot(a,b){return a.reduce(function(s,v,i){return s+v*b[i];},0);}
    /** @param {Vector} a @param {Vector} b */function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
    /** @param {Vector} a */function unit(a){var n=Math.hypot(...a);return n>1e-8?scale(a,1/n):[1,0,0];}
    /** @param {Vector} a @param {number} angle */function rotate(a,angle){var c=Math.cos(angle),s=Math.sin(angle);return [a[0]*c-a[1]*s,a[0]*s+a[1]*c,a[2]];}
    /** @param {Frame} frame @param {Vector} point */function world(frame,point){return add(frame.position,scale(rotate(point,frame.heading),1/U));}
    /** @param {Frame} frame @param {Vector} point */function local(frame,point){return rotate(scale(sub(point,frame.position),U),-frame.heading);}
    /** @param {Frame} frame @param {Vector} point */function velocityAt(frame,point){var r=rotate(point,frame.heading),omega=frame.angularVelocity||0;return add(frame.velocity,[-omega*r[1],omega*r[0],0]);}
    /**
     * Share one carrier-local index between both instances of the capital.
     * Static hangar geometry uses the same coordinates as the outer armor.
     * @param {import('../experiments/types').AegisFlightAsset} asset
     */
    function createHull(asset){
        const size=24;
        /** @typedef {{a:Vector;b:Vector;c:Vector;normal:Vector;winding:number}} Triangle */
        /** @type {Map<string,Triangle[]>} */const cells=new Map();
        for(const batch of [...asset.batches,...(asset.interiors||[])]){
            const vertices=batch.vertices;
            for(let i=0;i<vertices.length;i+=18){
                const a=vertices.slice(i,i+3),b=vertices.slice(i+6,i+9),c=vertices.slice(i+12,i+15);
                const plane=cross(sub(b,a),sub(c,a));
                if(Math.hypot(...plane)<.15)continue;
                const winding=Math.sign(dot(plane,vertices.slice(i+3,i+6)))||1;
                const normal=unit(scale(plane,winding));
                const triangle={a,b,c,normal,winding};
                const low=a.map((v,j)=>Math.floor(Math.min(v,b[j],c[j])/size));
                const high=a.map((v,j)=>Math.floor(Math.max(v,b[j],c[j])/size));
                for(let x=low[0];x<=high[0];x++)for(let y=low[1];y<=high[1];y++)for(let z=low[2];z<=high[2];z++){
                    const key=x+','+y+','+z;
                    const bin=cells.get(key);
                    if(bin)bin.push(triangle);
                    else cells.set(key,[triangle]);
                }
            }
        }

        /** @param {Vector} a @param {Vector} b @param {number} padding */
        function nearby(a,b,padding){
            const low=a.map((v,j)=>Math.floor((Math.min(v,b[j])-padding)/size));
            const high=a.map((v,j)=>Math.floor((Math.max(v,b[j])+padding)/size));
            /** @type {Set<Triangle>} */const found=new Set();
            for(let x=low[0];x<=high[0];x++)for(let y=low[1];y<=high[1];y++)for(let z=low[2];z<=high[2];z++){
                const bin=cells.get(x+','+y+','+z);
                if(bin)for(const triangle of bin)found.add(triangle);
            }
            return found;
        }
        /** @param {Triangle} t @param {Vector} p */
        function inside(t,p){
            const winding=t.winding;
            return winding*dot(cross(sub(t.b,t.a),sub(p,t.a)),t.normal)>=-.0001&&
                winding*dot(cross(sub(t.c,t.b),sub(p,t.b)),t.normal)>=-.0001&&
                winding*dot(cross(sub(t.a,t.c),sub(p,t.c)),t.normal)>=-.0001;
        }
        /** @param {Frame} frame @param {Vector} point @param {Vector} normal @returns {Surface} */
        function contact(frame,point,normal){
            return {owner:frame.id,localPoint:point,localNormal:normal,point:world(frame,point),normal:rotate(normal,frame.heading)};
        }
        /** @param {Frame} frame @param {Vector} a @param {Vector} b @returns {Surface|null} */
        function query(frame,a,b){
            if(frame.integrity<=0)return null;
            const start=local(frame,a),end=local(frame,b),delta=sub(end,start);
            let best=Infinity,result=null;
            for(const t of nearby(start,end,0)){
                const approach=dot(delta,t.normal);
                if(approach>=-1e-8)continue;
                const fraction=dot(sub(t.a,start),t.normal)/approach;
                if(fraction<0||fraction>1||fraction>=best)continue;
                const point=add(start,scale(delta,fraction));
                if(!inside(t,point))continue;
                best=fraction;
                result=contact(frame,point,t.normal);
            }
            return result;
        }
        /** @param {Frame} frame @param {State} state @param {number} height @returns {Surface|null} */
        function capture(frame,state,height){
            if(frame.integrity<=0)return null;
            const eye=local(frame,state.eye),up=rotate(state.up,-frame.heading);
            let best=Infinity,result=null;
            for(const t of nearby(eye,eye,height+3)){
                const clearance=dot(sub(eye,t.a),t.normal);
                if(clearance<1.25||clearance>height+3)continue;
                const point=sub(eye,scale(t.normal,clearance));
                if(!inside(t,point))continue;
                const relative=sub(state.velocity,velocityAt(frame,point));
                if(dot(relative,rotate(t.normal,frame.heading))>1.5||Math.hypot(...relative)>23)continue;
                const score=Math.abs(height-clearance)+2*(1-dot(t.normal,up));
                if(score>=best)continue;
                best=score;
                result=contact(frame,point,t.normal);
            }
            return result;
        }
        return {query,capture};
    }
    /** @param {State} state @param {Surface} surface @param {Frame} frame @param {number} height */
    function attach(state,surface,frame,height){delete state.mechaBody;var forward=scale(state.back,-1),n=surface.normal,projected=sub(forward,scale(n,dot(forward,n))),tangent=unit(Math.hypot(...projected)>.001?projected:cross(n,state.right));state.hullGrip={owner:surface.owner,point:surface.localPoint.slice(),normal:surface.localNormal.slice(),heading:rotate(tangent,-frame.heading),pitch:0,phase:'attached',launchTime:0,distance:0,height:height,speed:0};state.eye=add(surface.point,scale(n,height/U));state.right=unit(cross(tangent,n));state.up=n.slice();state.back=scale(tangent,-1);state.velocity=velocityAt(frame,surface.localPoint);state.ramp=[0,0,0];state.throttle=0;}
    /** @param {State} state @param {Environment} environment @param {number} height */
    function tryAttach(state,environment,height){
        if(state.hullGrip)return false;
        const up=[0,0,1],feet=sub(state.eye,scale(up,height/U));
        for(const frame of environment.frames()){
            if(environment.capture){
                const nearby=environment.capture(frame,state,height);
                if(!nearby)continue;
                attach(state,nearby,frame,height);
                return true;
            }
            const surface=environment.query(frame,add(feet,scale(up,1/U)),sub(feet,scale(up,2/U)));
            if(!surface)continue;
            const relative=sub(state.velocity,velocityAt(frame,surface.localPoint));
            // Allow a full 15 m/s descent beside the normally cruising capital.
            if(dot(relative,surface.normal)>.01||Math.hypot(...relative)>23)continue;
            attach(state,surface,frame,height);
            return true;
        }
        return false;
    }
    const hopDuration=.9, hopHeight=3;
    /** @param {State} state */
    function hop(state){
        const grip=state.hullGrip;
        if(grip?.phase==='attached'&&grip.hopTime===undefined)grip.hopTime=0;
    }
    /** @param {State} state */function launch(state){if(state.hullGrip&&state.hullGrip.phase==='attached'){delete state.hullGrip.hopTime;state.hullGrip.phase='launching';state.hullGrip.launchTime=.45;}}
    /** @param {State} state @param {import('../experiments/types').Demand} input @param {number} dt @param {Environment} environment */
    function step(state,input,dt,environment){const grip=state.hullGrip;if(!grip)return;const frame=environment.frames().find(function(f){return f.id===grip.owner&&f.integrity>0;});if(!frame){delete state.hullGrip;return;}
        if(dt>0&&(input.vertical||0)>.2)launch(state);
        var n=rotate(grip.normal,frame.heading),forward=rotate(grip.heading,frame.heading),right=unit(cross(forward,n));
        if(grip.phase==='launching'){if(grip.launchTime<=0){delete state.hullGrip;return;}grip.launchTime-=dt;state.velocity=add(velocityAt(frame,grip.point),scale(n,15));state.eye=add(state.eye,scale(state.velocity,dt/U));grip.speed=0;return;}
        let lift=0, verticalSpeed=0;
        if(grip.hopTime!==undefined){
            grip.hopTime+=dt;
            if(grip.hopTime>=hopDuration)delete grip.hopTime;
            else {
                const angle=Math.PI*grip.hopTime/hopDuration;
                lift=hopHeight*Math.sin(angle);
                verticalSpeed=hopHeight*Math.PI/hopDuration*Math.cos(angle);
            }
        }
        const yawLimit=75*Math.PI/180;
        const yawDemand=(input.yaw||0)*dt*1.3+(dt?input.lookDelta?.[1]||0:0);
        let aimYaw=Math.max(-yawLimit,Math.min(yawLimit,(grip.aimYaw||0)+yawDemand));
        const previousSlew=state.mechaBody?.slew||0;
        const goalSlew=Math.sign(aimYaw)*Math.min(.65,Math.sqrt(2*1.6*Math.abs(aimYaw)));
        let slew=previousSlew+Math.max(-1.6*dt,Math.min(1.6*dt,goalSlew-previousSlew));
        let yaw=slew*dt;
        if(Math.sign(yaw)===Math.sign(aimYaw)&&Math.abs(yaw)>=Math.abs(aimYaw)){yaw=aimYaw;slew=0;}
        forward=add(scale(forward,Math.cos(yaw)),scale(right,-Math.sin(yaw)));
        right=unit(cross(forward,n));
        grip.heading=rotate(forward,-frame.heading);
        aimYaw-=yaw;
        grip.aimYaw=aimYaw;
        grip.pitch=Math.max(-.55,Math.min(.55,grip.pitch+(input.pitch||0)*dt+(dt?input.lookDelta?.[0]||0:0)));
        var thrust=input.stop?0:input.throttle===null?input.throttleRate:input.throttle,side=input.stop?0:input.side||0,norm=Math.max(1,Math.hypot(thrust,side)),move=scale(add(scale(forward,thrust/norm),scale(right,side/norm)),grip.hopTime===undefined?5:9),point=world(frame,grip.point),next=add(point,scale(move,dt/U));
        var surface=environment.query(frame,add(next,scale(n,2/U)),sub(next,scale(n,3/U)));grip.speed=0;
        if(!surface&&grip.hopTime!==undefined){
            state.eye=add(next,scale(n,(grip.height+lift)/U));
            state.velocity=add(add(velocityAt(frame,local(frame,next)),move),scale(n,verticalSpeed));
            delete state.hullGrip;
            return;
        }
        if(surface&&dot(surface.normal,n)>.96&&Math.abs(dot(sub(surface.point,point),n))*U<1.5){grip.point=surface.localPoint;grip.normal=surface.localNormal;point=surface.point;n=surface.normal;grip.speed=Math.hypot(...move);grip.distance+=grip.speed*dt;}
        state.eye=add(point,scale(n,(grip.height+lift)/U));state.velocity=add(add(velocityAt(frame,grip.point),grip.speed?move:[0,0,0]),scale(n,verticalSpeed));state.ramp=[0,0,0];state.throttle=0;
        grip.footHeights=[-1,1].map(function(side,i){var cycle=(grip.distance/4+i*.5)%1,stride=grip.speed?(cycle<.5?-1+cycle*4:3-cycle*4):0,foot=add(point,scale(add(scale(right,side*1.1),scale(forward,stride)),1/U)),hit=environment.footQuery&&environment.footQuery(frame,add(foot,scale(n,4/U)),sub(foot,scale(n,3/U)));return hit?Math.max(-.8,Math.min(2,dot(sub(hit.point,point),n)*U)):0;});
        forward=unit(sub(forward,scale(n,dot(forward,n))));right=unit(cross(forward,n));state.mechaBody={right,up:n,back:scale(forward,-1),slew};
        const aimForward=add(scale(forward,Math.cos(aimYaw)),scale(right,-Math.sin(aimYaw)));
        var aim=unit(add(scale(aimForward,Math.cos(grip.pitch)),scale(n,Math.sin(grip.pitch))));state.right=unit(cross(aimForward,n));state.back=scale(aim,-1);state.up=unit(cross(state.back,state.right));state.rates=[0,0,0];
    }
    DW.flightMechaHull={createHull:createHull,world:world,local:local,attach:attach,tryAttach:tryAttach,launch:launch,hop:hop,step:step};
}());
