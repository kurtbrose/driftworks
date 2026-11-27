(async function () {
    'use strict';
    /** @typedef {import('./types').Pose} Pose */
    /** @typedef {import('./types').Vector} Vector */
    const DW = /** @type {Required<import('../src/types').DriftworksNamespace>} */ (window.Driftworks);
    /** @param {string} id */
    function element(id) {
        const node = document.getElementById(id);
        if (!node) throw new Error('Missing hull impact control #' + id);
        return node;
    }
    const host = element('viewer');
    const status = element('status');
    const speed = /** @type {HTMLSelectElement} */ (element('speed'));
    const effect = /** @type {HTMLSelectElement} */ (element('effect'));
    const timeline = /** @type {HTMLInputElement} */ (element('timeline'));
    const loop = /** @type {HTMLInputElement} */ (element('loop'));
    const play = element('play');
    const units = DW.sim.METERS_PER_UNIT;
    const modelId = 'quaternius-ultimate-spaceships:Spitfire';
    try {
        const createOrbit = window.effectsOrbit;
        if (!createOrbit) throw new Error('Missing inspection camera');
        const scene = DW.scene3d.createActorStudy(host,units);
        const orbit = createOrbit(host,{yaw:-.67,pitch:.43,distance:34/units,minDistance:15/units,maxDistance:110/units});
        /** @returns {Pose} */
        function camera() {
            const {yaw,pitch,distance}=orbit.pose();
            /** @type {Vector} */ const back=[Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)];
            /** @type {Vector} */ const right=[-Math.sin(yaw),Math.cos(yaw),0];
            const up=[-right[1]*back[2],right[0]*back[2],right[1]*back[0]-right[0]*back[1]];
            return {eye:back.map(v=>v*distance),back:back,right:right,up:up};
        }
        const selection=DW.shipCatalog.find(modelId);
        if (!selection) throw new Error('Missing Spitfire model');
        const textures=await DW.shipAssets.loadTextures([modelId]);
        const actor=DW.shipRender.sourceGeometry(selection.model,[{eye:[0,0,0],right:[1,0,0],back:[0,-1,0],up:[0,0,1]}],units,textures.get(modelId));
        scene.setStudyActors([Object.assign(actor,{staticGeometry:true})]);
        const home=camera();
        const point=DW.scene3d.pickStudyBatches(/** @type {[number,number,number]} */(home.eye),/** @type {[number,number,number]} */(home.back.map(v=>-v)),[
            {data:actor.vertices,stride:8,origin:[0,0,0],rotation:0,spin:0,scale:[1,1,1]}
        ]);
        if (!point) throw new Error('The scripted shot missed its hull fixture');
        const impactPoint=point;
        const duration=Number(timeline.max);
        const defaults=DW.flightGuns.getVisualOptions();
        let age=0,last=0,playing=true;
        function toggle(){playing=!playing;if(playing&&age>=duration)age=0;}
        function replay(){age=0;playing=true;}
        play.onclick=toggle;
        element('replay').onclick=replay;
        element('camera').onclick=orbit.reset;
        effect.onchange=()=>{
            DW.flightGuns.setVisualOptions(Object.assign({},defaults,{layeredImpacts:effect.value==='layered'}));
            replay();
        };
        timeline.oninput=()=>{age=Number(timeline.value);playing=false;};
        window.effectsView={playing:()=>playing,toggle:toggle,replay:replay,resetCamera:orbit.reset,speed:speed,timeline:timeline};
        status.textContent='Spitfire · authored flight scale';
        /** @param {number} now */
        function draw(now){
            const dt=last?Math.min(.05,(now-last)/1000):0;
            last=now;
            if(playing){
                age+=dt*Number(speed.value);
                if(age>=duration){
                    if(loop.checked)age%=duration;
                    else{age=duration;playing=false;}
                }
            }
            const pose=camera(), warhead=effect.value==='warhead';
            scene.setSurfaceCamera(/** @type {Parameters<typeof scene.setSurfaceCamera>[0]} */(pose));
            const impacts=age<(warhead?1.1:.22)?[{position:impactPoint,age:age,warhead:warhead,scale:warhead?4:1}]:[];
            scene.setStudyEffects(DW.flightGuns.geometry({bolts:[],impacts:impacts},pose));
            scene.draw(dt);
            timeline.value=String(age);
            play.textContent=playing?'Pause':'Play';
            requestAnimationFrame(draw);
        }
        requestAnimationFrame(draw);
    } catch(error) {
        status.textContent=String(error);
    }
}());
