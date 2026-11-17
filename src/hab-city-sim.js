/** @param {{Driftworks?:{habCitySim?:unknown}}} root */
(function(root){
  'use strict';
  const config={radius:250,innerRadius:200,length:500,deckCount:10,deckSpacing:5,gravity:9.81,liftX:-150,omega:0};
  config.omega=Math.sqrt(config.gravity/config.radius);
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
  /** @returns {import('./hab-city-types').CityState} */
  function create(){return {p:point(-105,deckRadius(4)),v:[0,0,0],deck:4,grounded:true,mode:'city',time:0,phase:0,ride:null,flight:false};}
  /** @param {import('./hab-city-types').CityState} state @param {number} [deck] @param {number} [x] @param {number} [a] */
  function resetAt(state,deck=4,x=-105,a=0){state.p=point(x,deckRadius(deck),a);state.v=[0,0,0];state.deck=deck;state.mode='city';state.ride=null;state.grounded=true;state.flight=false;}
  // H is inward height from the tangent deck plane.
  /** @param {number[]} p @param {import('./hab-city-types').CityBox} b */
  function local(p,b){const c=Math.cos(b.angle),s=Math.sin(b.angle);return [p[0]-b.x,p[1]*c+p[2]*s,deckRadius(b.deck)-p[1]*s+p[2]*c];}
  /** @param {number[]} q @param {import('./hab-city-types').CityBox} b @param {boolean} [vector] */
  function world(q,b,vector=false){const c=Math.cos(b.angle),s=Math.sin(b.angle),r=vector?-q[2]:deckRadius(b.deck)-q[2];return [q[0]+(vector?0:b.x),q[1]*c+r*s,q[1]*s-r*c];}
  /** @param {import('./hab-city-types').CityState} state @param {number[]} previous */
  function collideBoxes(state,previous){
    for(const b of boxes){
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
    state.ride={target,elapsed:0,startR:Math.hypot(state.p[1],state.p[2]),startPhase:state.phase};state.v=[0,0,0];state.mode='lift';return true;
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
    if(ride.target==='tram'){
      state.mode='tram';state.p=point(-40+200*smooth(t/18),deckRadius(4),-.075);state.grounded=true;
      if(t>=18){state.ride=null;state.mode='city';state.p=point(160,deckRadius(4),-.05);}return;
    }
    if(typeof ride.target==='number'){
      const end=deckRadius(ride.target),duration=Math.max(2,Math.abs(end-(ride.startR??0))/5);
      state.p=point(config.liftX,(ride.startR??0)+(end-(ride.startR??0))*smooth(t/duration));state.grounded=true;
      if(t>=duration){state.deck=ride.target;state.mode='city';state.ride=null;state.p[0]+=4;}
      return;
    }
    if(t<16){state.mode='lift';state.p=point(config.liftX,(ride.startR??0)+(8-(ride.startR??0))*smooth(t/16));}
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
    else{state.mode='hub';state.ride=null;state.cabinPhase=0;state.cabinOmega=0;state.p=[-292,0,-8];state.v=[0,0,0];state.grounded=false;}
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
        const lo=[-350,-18,-8],hi=[-285,18,9];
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
  /** @param {number} time @param {number} index */
  function pedestrian(time,index){
    const speed=.85+(index%5)*.09,period=380/speed,phase=((time+index*7.3)%period)/period;
    return {x:phase<.5?-95+380*phase:285-380*phase,angle:(index%2?1:-1)*(.023+(index%3)*.006),direction:phase<.5?1:-1};
  }
  const api={traffic,pedestrian,config,boxes,deckRadius,point,angle,hole,liftOpening,create,resetAt,startRide,startTram,step,local,world};
  if(typeof module!=='undefined')module.exports=api;else{if(!root.Driftworks)root.Driftworks={};root.Driftworks.habCitySim=api;}
})(/** @type {{Driftworks?:{habCitySim?:unknown}}} */(typeof window==='undefined'?globalThis:window));
