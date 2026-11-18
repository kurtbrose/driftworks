/** @param {{Driftworks?:{habCitySim?:unknown}}} root */
(function(root){
  'use strict';
  const config={radius:250,innerRadius:200,length:500,deckCount:10,deckSpacing:5,gravity:9.81,liftX:-150,omega:0};
  config.omega=Math.sqrt(config.gravity/config.radius);
  const districts=[{id:0,name:'GARDEN COURT',y:0,color:0x326677},{id:1,name:'MARKET EXCHANGE',y:650,color:0xb67545},{id:2,name:'RESEARCH COMMONS',y:1300,color:0x6978a0}];
  /** @param {number} hab */
  const dock=hab=>[-292,districts[hab].y,-8];
  /** @param {import('./hab-city-types').CityState} state */
  const isHub=state=>state.mode==='hub'||state.mode==='hub-shuttle';
  /** @param {import('./hab-city-types').CityState} state */
  const isLock=state=>['transfer','checking','boarding','arrival-sealing','arrival-transfer','arrival-checking','hub-access'].includes(state.mode);
  /** @param {import('./hab-city-types').CityState} state */
  const framePhase=state=>isHub(state)?0:isLock(state)?state.cabinPhase??0:state.phase;
  /** @param {import('./hab-city-types').CityState} state @param {number[]} [p] */
  function worldPoint(state,p=state.p){
    if(isHub(state))return p.slice();const a=framePhase(state),c=Math.cos(a),s=Math.sin(a);
    return [p[0],p[1]*c-p[2]*s+districts[state.hab].y,p[1]*s+p[2]*c];
  }
  /** @param {number} deck */
  const deckRadius=deck=>config.radius-deck*config.deckSpacing;
  /** @param {number[]} p */
  const angle=p=>Math.atan2(p[1],-p[2]);
  /** @param {number} x @param {number} r @param {number} [a] */
  function point(x,r,a=0){return [x,r*Math.sin(a),-r*Math.cos(a)];}
  /** @param {number} deck @param {number} x @param {number} a */
  function hole(deck,x,a){return Math.abs(x-config.liftX)<3&&Math.abs(a)<.018 || deck>4&&Math.abs(x)<110&&Math.abs(a)<.085;}
  /** @param {number} x @param {number} a */
  function liftOpening(x,a){return Math.abs(x-config.liftX)<3&&Math.abs(a)<.018;}
  /** @type {import('./hab-city-types').CityBox[]} */
  const boxes=[];
  // Repeatable metre-scale apartments around every deck. The main court stays open.
  for(let deck=0;deck<10;deck++)for(let lane=0;lane<16;lane++)for(let bay=0;bay<12;bay++){
    const a=(lane+.5)*Math.PI/8,x=-220+bay*40;
    boxes.push({deck,x,angle:a,width:25,depth:17,height:3.8,kind:'apartment'});
  }
  // Approachable low planters on the main public court, shared render/collision data.
  for(const x of [-85,-45,35,75])for(const a of [-.055,.055])boxes.push({deck:4,x,angle:a,width:9,depth:3,height:.7,kind:'planter'});
  for(const x of [-10,55])boxes.push({deck:4,x,angle:.06,width:12,depth:5,height:.45,kind:'pond'});
  for(const x of [-80,-40,0,40,80])for(const sign of [-1,1])boxes.push({deck:4,x,angle:sign*.13,width:28,depth:8,height:4.1,kind:'shop'});
  for(const x of [-90,-50,30,70])for(const sign of [-1,1])boxes.push({deck:4,x,angle:sign*.044,width:7,depth:1,height:.45,kind:'seat'});
  for(const x of [-100,100])boxes.push({deck:4,x,angle:.088,width:18,depth:2,height:.2,kind:'seat'});
  for(const a of [-.064,-.086])for(const [x,width] of [[-150,180],[105,270]])boxes.push({deck:4,x,angle:a,width,depth:.12,height:.7,kind:'rail'});
  for(let x=-225;x<=225;x+=50)for(let i=0;i<32;i++)boxes.push({deck:0,x,angle:i*Math.PI/16,width:.24,depth:.24,height:50,kind:'tie'});
  const districtBoxes=districts.map(d=>d.id===0?[]:[-60,-20,20,60].map(x=>({deck:4,x,angle:d.id===1?-.02:.02,width:d.id===1?8:7,depth:4,height:d.id===1?2.6:1,kind:d.id===1?'market':'laboratory'})));
  /** @param {number} hab */
  const boxesFor=hab=>boxes.concat(districtBoxes[hab]||[]);
  /** @returns {import('./hab-city-types').CityState} */
  function create(){return {hab:0,p:point(-105,deckRadius(4)),v:[0,0,0],deck:4,grounded:true,mode:'city',time:0,phase:0,ride:null,flight:false};}
  /** @param {import('./hab-city-types').CityState} state @param {number} [deck] @param {number} [x] @param {number} [a] */
  function resetAt(state,deck=4,x=-105,a=0){state.p=point(x,deckRadius(deck),a);state.v=[0,0,0];state.deck=deck;state.mode='city';state.ride=null;state.grounded=true;state.flight=false;}
  // H is inward height from the tangent deck plane.
  /** @param {number[]} p @param {import('./hab-city-types').CityBox} b */
  function local(p,b){const c=Math.cos(b.angle),s=Math.sin(b.angle);return [p[0]-b.x,p[1]*c+p[2]*s,deckRadius(b.deck)-p[1]*s+p[2]*c];}
  /** @param {number[]} q @param {import('./hab-city-types').CityBox} b @param {boolean} [vector] */
  function world(q,b,vector=false){const c=Math.cos(b.angle),s=Math.sin(b.angle),r=vector?-q[2]:deckRadius(b.deck)-q[2];return [q[0]+(vector?0:b.x),q[1]*c+r*s,q[1]*s-r*c];}
  /** @param {import('./hab-city-types').CityState} state @param {number[]} previous */
  function collideBoxes(state,previous){
    for(const b of boxesFor(state.hab)){
      const radius=Math.hypot(state.p[1],state.p[2]);
      if(Math.abs(state.p[0]-b.x)>b.width/2+2||radius>deckRadius(b.deck)+3||radius<deckRadius(b.deck)-b.height-3)continue;
      const a=local(previous,b),z=local(state.p,b),lo=[-b.width/2-.3,-b.depth/2-.3,-1.8],hi=[b.width/2+.3,b.depth/2+.3,b.height];
      let enter=0,leave=1,axis=-1,sign=0,miss=false;
      for(let i=0;i<3;i++){const d=z[i]-a[i];if(Math.abs(d)<1e-10){if(a[i]<lo[i]||a[i]>hi[i])miss=true;continue;}let n=(lo[i]-a[i])/d,f=(hi[i]-a[i])/d,s=-1;if(n>f){[n,f]=[f,n];s=1;}if(n>=enter){enter=n;axis=i;sign=s;}leave=Math.min(leave,f);}
      if(miss||axis<0||enter>leave||enter<0||enter>1)continue;
      const hit=a.map((v,i)=>v+(z[i]-v)*enter);hit[axis]+=sign*1e-7;state.p=world(hit,b);
      const n=[0,0,0];n[axis]=sign;const normal=world(n,b,true),into=state.v.reduce((sum,v,i)=>sum+v*normal[i],0);
      if(into<0)state.v=state.v.map((v,i)=>v-into*normal[i]);
      if(axis===2&&sign===1)state.grounded=true;
    }
  }
  /** @param {import('./hab-city-types').CityState} state @param {number|'hub'} target */
  function startRide(state,target){
    if(state.ride||state.mode!=='city'||Math.hypot(state.p[0]-config.liftX,angle(state.p)*Math.hypot(state.p[1],state.p[2]))>7)return false;
    state.ride={target,elapsed:0,startP:state.p.slice(),startR:Math.hypot(state.p[1],state.p[2]),startPhase:state.phase};state.v=[0,0,0];state.mode='lift';return true;
  }
  /** @param {import('./hab-city-types').CityState} state @param {number} hab */
  function startShuttle(state,hab){
    if(state.mode!=='hub'||state.ride||!districts[hab])return false;
    const destination=dock(hab),distance=Math.hypot(...destination.map((v,i)=>v-state.p[i]));
    state.ride={target:'spine',hab,elapsed:0,startP:state.p.slice(),duration:Math.max(4,distance/25)};
    state.mode='hub-shuttle';state.v=[0,0,0];state.grounded=false;return true;
  }
  /** @param {import('./hab-city-types').CityState} state @param {number} hab */
  function enterDistrict(state,hab){
    if(state.mode!=='hub'||state.ride||!districts[hab]||Math.hypot(...dock(hab).map((v,i)=>v-state.p[i]))>9)return false;
    state.hab=hab;state.deck=4;state.p[1]-=districts[hab].y;
    state.ride={target:'district',hab,elapsed:0,startP:state.p.slice(),endPhase:state.phase+config.omega*32-Math.round((state.phase+config.omega*32)/(2*Math.PI))*2*Math.PI};
    state.mode='boarding';state.cabinPhase=0;state.cabinOmega=0;state.v=[0,0,0];state.grounded=false;return true;
  }
  /** @param {number} t */
  function smooth(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
  /** @param {import('./hab-city-types').CityState} state */
  function startTram(state){
    if(state.ride||state.mode!=='city'||state.deck!==4||Math.hypot(state.p[0]+40,(angle(state.p)+.075)*deckRadius(4))>8)return false;
    state.ride={target:'tram',elapsed:0};state.mode='tram';state.v=[0,0,0];return true;
  }
  /** @param {import('./hab-city-types').CityState} state @param {number} dt */
  function rideStep(state,dt){
    const ride=state.ride;if(!ride)return;ride.elapsed+=dt;const t=ride.elapsed;
    if(ride.target==='spine'){
      const destination=dock(ride.hab??0),u=smooth(t/(ride.duration??4)),origin=ride.startP??destination;
      state.p=origin.map((v,i)=>v+(destination[i]-v)*u);
      if(t>=(ride.duration??4)){state.hab=ride.hab??0;state.p=destination;state.ride=null;state.mode='hub';}
      return;
    }
    if(ride.target==='district'){
      if(t<7){state.mode='boarding';const origin=ride.startP??[-292,0,-8],u=smooth(t/7);state.p=origin.map((v,i)=>v+([-270,0,-8][i]-v)*u);state.cabinPhase=0;state.cabinOmega=0;}
      else if(t<12){state.mode='arrival-sealing';state.p=point(-270,8);state.cabinPhase=0;state.cabinOmega=0;}
      else if(t<32){
        state.mode='arrival-transfer';const u=(t-12)/20,end=ride.endPhase??0,w=config.omega;
        state.cabinPhase=(-2*u*u*u+3*u*u)*end+(u*u*u-u*u)*20*w;
        state.cabinOmega=(-6*u*u+6*u)*end/20+(3*u*u-2*u)*w;state.p=point(-270,8);
      }else if(t<37){state.mode='arrival-checking';state.p=point(-270,8);state.cabinPhase=(ride.endPhase??0)+config.omega*(t-32);state.cabinOmega=config.omega;}
      else if(t<48){state.mode='arrival-axis';state.p=point(-270+120*smooth((t-37)/11),8);}
      else if(t<64){state.mode='arrival-lift';state.p=point(config.liftX,8+(230-8)*smooth((t-48)/16));}
      else if(t<67){state.mode='arrival-exit';state.p=point(-150+4*smooth((t-64)/3),230);}
      else{state.mode='city';state.deck=4;state.p=point(-146,230);state.ride=null;state.v=[0,0,0];state.grounded=true;}
      return;
    }
    if(ride.target==='tram'){
      state.mode='tram';state.p=point(-40+200*smooth(t/18),deckRadius(4),-.075);state.grounded=true;
      if(t>=18){state.ride=null;state.mode='city';state.p=point(160,deckRadius(4),-.05);}return;
    }
    if(typeof ride.target==='number'){
      const end=deckRadius(ride.target),duration=Math.max(2,Math.abs(end-(ride.startR??0))/5);
      state.p=point(config.liftX+((ride.startP?.[0]??config.liftX)-config.liftX)*(1-smooth(t/2)),(ride.startR??0)+(end-(ride.startR??0))*smooth(t/duration));state.grounded=true;
      if(t>=duration)state.p=point(config.liftX+4*smooth((t-duration)/2),end);
      if(t>=duration+2){state.deck=ride.target;state.mode='city';state.ride=null;}
      return;
    }
    if(t<16){state.mode='lift';state.p=point(config.liftX+((ride.startP?.[0]??config.liftX)-config.liftX)*(1-smooth(t/2)),(ride.startR??0)+(8-(ride.startR??0))*smooth(t/16));}
    else if(t<27){state.mode='axis';state.p=point(config.liftX+(-270-config.liftX)*smooth((t-16)/11),8);}
    else if(t<32){state.mode='sealing';state.p=point(-270,8);ride.lockPhase=state.phase;}
    else if(t<52){
      state.mode='transfer';const u=(t-32)/20,w=config.omega,start=ride.lockPhase??state.phase;
      if(ride.endPhase===undefined)ride.endPhase=Math.round((start+w*10)/(2*Math.PI))*2*Math.PI;
      // Hermite attitude: matching initial angular velocity and stationary final dock.
      state.cabinPhase=(2*u*u*u-3*u*u+1)*start+(u*u*u-2*u*u+u)*20*w+(-2*u*u*u+3*u*u)*ride.endPhase;
      state.cabinOmega=(6*u*u-6*u)*(start-ride.endPhase)/20+(3*u*u-4*u+1)*w;
      state.p=point(-270,8);
    }else if(t<57){state.mode='checking';state.cabinPhase=ride.endPhase;state.cabinOmega=0;state.p=point(-270,8);}
    else if(t<62){state.mode='hub-access';state.p=point(-270-22*smooth((t-57)/5),8);state.cabinPhase=ride.endPhase;state.cabinOmega=0;}
    else{state.mode='hub';state.ride=null;state.cabinPhase=0;state.cabinOmega=0;state.p=dock(state.hab);state.v=[0,0,0];state.grounded=false;}
  }
  /** @param {import('./hab-city-types').CityState} state @param {number} dt @param {import('./hab-city-types').CityInput} [input] */
  function step(state,dt,input={}){
    state.time+=dt;state.phase+=config.omega*dt;
    if(state.ride){rideStep(state,dt);return;}
    if(state.mode==='hub'){
      // Zero-g translation: camera-relative suit assist, inertial coasting, explicit brake.
      const desired=input.move||[input.axial||0,input.around||0,0],moving=Math.hypot(...desired)>.001;
      state.grounded=false;
      for(let i=0;i<3;i++){
        if(moving)state.v[i]+=Math.max(-2.5*dt,Math.min(2.5*dt,desired[i]-state.v[i]));
        if(input.brake)state.v[i]*=Math.exp(-4*dt);
        state.p[i]+=state.v[i]*dt;
        const lo=[-350,-25,-8],hi=[-285,1325,9];
        if(state.p[i]<lo[i]||state.p[i]>hi[i]){state.p[i]=Math.max(lo[i],Math.min(hi[i],state.p[i]));state.v[i]=0;}
      }return;
    }
    const old=state.p.slice(),p=state.p,v=state.v,r=Math.hypot(p[1],p[2]),ny=p[1]/r,nz=p[2]/r,w=config.omega;
    if(state.grounded){
      const tangent=-nz*v[1]+ny*v[2],change=Math.max(-18*dt,Math.min(18*dt,(input.around||0)-tangent));
      v[0]+=Math.max(-18*dt,Math.min(18*dt,(input.axial||0)-v[0]));v[1]-=nz*change;v[2]+=ny*change;
      if(input.jump){v[1]-=ny*4;v[2]-=nz*4;state.grounded=false;}
    }
    // Rotating frame equations: centrifugal and Coriolis acceleration, no air control.
    const ay=w*w*p[1]+2*w*v[2],az=w*w*p[2]-2*w*v[1];
    v[1]+=ay*dt;v[2]+=az*dt;for(let i=0;i<3;i++)p[i]+=v[i]*dt;
    let radius=Math.hypot(p[1],p[2]);state.grounded=false;
    for(let deck=0;deck<config.deckCount;deck++){
      const floor=deckRadius(deck),oldR=Math.hypot(old[1],old[2]);
      // Idle shaft landings are closed pressure hatches. Prescribed rides bypass
      // character collision above; an unboarded visitor never encounters an open pit.
      if(hole(deck,p[0],angle(p))&&!liftOpening(p[0],angle(p)))continue;
      /** @type {number|null} */ let boundary=null;
      let ground=false;
      if(oldR<=floor+.001&&radius>=floor){boundary=floor;ground=true;}
      else if(oldR>=floor+2.05-.001&&radius<=floor+2.05)boundary=floor+2.05;
      if(boundary!==null){const n=[p[1]/radius,p[2]/radius],speed=v[1]*n[0]+v[2]*n[1];p[1]=n[0]*boundary;p[2]=n[1]*boundary;v[1]-=n[0]*speed;v[2]-=n[1]*speed;radius=boundary;if(ground){state.grounded=true;state.deck=deck;}}
    }
    // The pressure hull remains solid independently of deck/atrium openings.
    if(radius>config.radius){const y=p[1]/radius,z=p[2]/radius,speed=v[1]*y+v[2]*z;p[1]=y*config.radius;p[2]=z*config.radius;if(speed>0){v[1]-=speed*y;v[2]-=speed*z;}radius=config.radius;state.grounded=true;state.deck=0;}
    const inner=config.innerRadius+1.8;
    if(radius<inner){p[1]*=inner/radius;p[2]*=inner/radius;const speed=v[1]*p[1]/inner+v[2]*p[2]/inner;if(speed<0){v[1]-=speed*p[1]/inner;v[2]-=speed*p[2]/inner;}}
    if(Math.abs(p[0])>249){p[0]=Math.sign(p[0])*249;v[0]=0;}
    collideBoxes(state,old);
  }
  /** Visual traffic, in district coordinates. Fixed lanes avoid ponds, planters and ties.
   * @param {number} time */
  function traffic(time){
    const cycle=((time%64)+64)%64;
    const u=cycle<8?0:cycle<30?smooth((cycle-8)/22):cycle<38?1:1-smooth((cycle-38)/26);
    return {trainX:-100+200*u,trainDirection:cycle<38?1:-1,stopped:cycle<8||cycle>=30&&cycle<38,cycle};
  }
  /** Cabin presentation follows ride state; door leaves are animated by the renderer.
   * @param {import('./hab-city-types').CityState} state
   * @param {'lift'|'tram'|'commuter'|'shuttle'} vehicle */
  function doorsOpen(state,vehicle){
    if(vehicle==='shuttle')return state.mode!=='hub-shuttle';
    if(vehicle==='tram')return state.mode!=='tram';
    if(vehicle==='commuter')return traffic(state.time).stopped;
    return !state.ride||state.mode==='arrival-exit'||state.mode==='lift'&&(state.ride.elapsed<2);
  }
  const api={doorsOpen,framePhase,worldPoint,districts,dock,isHub,isLock,startShuttle,enterDistrict,districtBoxes,boxesFor,traffic,config,boxes,deckRadius,point,angle,hole,liftOpening,create,resetAt,startRide,startTram,step,local,world};
  if(typeof module!=='undefined')module.exports=api;else{if(!root.Driftworks)root.Driftworks={};root.Driftworks.habCitySim=api;}
})(/** @type {{Driftworks?:{habCitySim?:unknown}}} */(typeof window==='undefined'?globalThis:window));
