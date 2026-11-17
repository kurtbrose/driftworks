/** @param {{Driftworks?:{habCitySocial?:unknown}}} root */
(function(root){
  'use strict';
  /**
   * A bounded cast adapter, not a projection of all national occupants.
   * The national timetable owns intent; this motor owns continuous local travel.
   * @param {import('./hab-city-types').SocialNation} nation
   * @param {import('./hab-city-types').CityBox[]} boxes
   * @param {{count?:number;startTime?:number;ids?:number[];hab?:number}} [options]
   */
  function create(nation,boxes,options={}){
    const hab=options.hab??0;
    const spacing=2,nx=109,ny=25,radius=230,clearance=.65;
    const obstacles=boxes.filter(b=>b.deck===4||b.kind==='tie');
    /** @param {number} x @param {number} y */
    function clear(x,y){
      const a=y/radius,py=radius*Math.sin(a),pz=-radius*Math.cos(a);
      return !obstacles.some(b=>{
        const c=Math.cos(b.angle),s=Math.sin(b.angle),localY=py*c+pz*s;
        return Math.abs(x-b.x)<b.width/2+clearance&&Math.abs(localY)<b.depth/2+clearance;
      });
    }
    const free=new Uint8Array(nx*ny);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)free[j*nx+i]=Number(clear(-108+i*spacing,-24+j*spacing));
    /** @param {number} cell */
    const point=cell=>[-108+(cell%nx)*spacing,-24+Math.floor(cell/nx)*spacing];
    /** @param {number[]} p */
    function nearest(p){
      let best=0,distance=Infinity;
      for(let cell=0;cell<free.length;cell++)if(free[cell]){
        const q=point(cell),d=(q[0]-p[0])**2+(q[1]-p[1])**2;
        if(d<distance){distance=d;best=cell;}
      }
      return best;
    }
    /** Cached shortest-path fields are shared by residents heading to the same door.
     * @type {Map<number,Int32Array>} */
    const fields=new Map();
    /** @param {number} goal */
    function field(goal){
      const cached=fields.get(goal);if(cached)return cached;
      const next=new Int32Array(free.length).fill(-1),queue=new Int32Array(free.length);let head=0,tail=1;
      queue[0]=goal;next[goal]=goal;
      while(head<tail){
        const cell=queue[head++],x=cell%nx,y=Math.floor(cell/nx);
        for(const neighbor of [x>0?cell-1:-1,x<nx-1?cell+1:-1,y>0?cell-nx:-1,y<ny-1?cell+nx:-1]){
          if(neighbor>=0&&free[neighbor]&&next[neighbor]===-1){next[neighbor]=cell;queue[tail++]=neighbor;}
        }
      }
      fields.set(goal,next);return next;
    }
    /** @param {number[]} from @param {number[]} to */
    function route(from,to){
      const goal=nearest(to),next=field(goal);let cell=nearest(from);
      if(next[cell]<0)return [];
      const path=[point(cell)];
      while(cell!==goal){cell=next[cell];path.push(point(cell));}
      return path;
    }
    /** Local venue entrances deliberately stand in for the nation's larger address graph.
     * @param {import('./hab-city-types').SocialLocation} address
     * @param {string} [kind]
     * @param {number} [id] */
    function venue(address,kind=address.kind,id=0){
      const x=-80+40*((address.stop??5)%5);
      if(kind==='social')return [x,(id%2?1:-1)*6];
      return [x,kind==='work'?24:-24];
    }
    /** @param {import('./hab-city-types').SocialPerson} person */
    function intent(person){
      const kind=person.location.kind,access=[-100,20];
      if(person.location.hab!==hab)return {goal:access,hide:true};
      if(kind==='walk')return {goal:person.activity==='walking to access'?access:venue(person.destination,person.destination.kind,person.id),hide:false};
      if(['home','work','shop','social'].includes(kind))return {goal:venue(person.location,kind,person.id),hide:kind==='home'||kind==='work'};
      return {goal:access,hide:person.activity!=='waiting'};
    }
    let time=options.startTime??8*3600,poll=0;
    const count=options.count??32;
    /** @type {number[]} */ const ids=options.ids?[...options.ids]:[];
    if(!options.ids){
      // Deterministic, bounded selection of real local walkers; identities never swap later.
      for(let i=0;i<6000&&ids.length<count;i++){
        const id=hab*200000+(i*7919)%200000,p=nation.resident(id,time);
        if(p.location.hab===hab&&p.location.kind==='walk')ids.push(id);
      }
      for(let id=hab*200000;ids.length<count&&id<(hab+1)*200000;id++)if(!ids.includes(id))ids.push(id);
    }
    /** @type {import('./hab-city-types').SocialActor[]} */ const actors=[];
    for(const id of ids){
      const person=nation.resident(id,time),wanted=intent(person);
      const previous={work:'home',shop:'work',social:'shop',home:'social'};
      const source=person.activity==='walking to destination'?[-100,20]:venue(person.location,previous[/** @type {keyof typeof previous} */(person.destination.kind)]||'home',id);
      const path=route(source,wanted.goal),index=Math.min(path.length-1,Math.floor(person.progress*path.length));
      const p=path[Math.max(0,index)]||point(nearest(source));
      actors.push({id,x:p[0],y:p[1],dirX:1,dirY:0,moving:false,visible:true,distance:id*.13,person,path:path.slice(Math.max(0,index+1)),goal:wanted.goal,hideAtGoal:wanted.hide});
    }
    /** @param {number} dt @param {number} [rate] */
    function step(dt,rate=1){
      if(!Number.isFinite(dt)||dt<0||dt>.1||!Number.isFinite(rate)||rate<0)throw Error('Invalid social step');
      time+=dt*rate;poll-=dt;
      if(poll<=0){
        poll=.25;
        for(const actor of actors){
          actor.person=nation.resident(actor.id,time);const wanted=intent(actor.person);
          if(wanted.goal[0]!==actor.goal[0]||wanted.goal[1]!==actor.goal[1]){
            actor.path=route([actor.x,actor.y],wanted.goal);actor.goal=wanted.goal;
          }
          actor.hideAtGoal=wanted.hide;
        }
      }
      for(const actor of actors){
        actor.moving=false;let budget=1.3*dt;
        while(budget>0&&actor.path.length){
          const goal=actor.path[0],dx=goal[0]-actor.x,dy=goal[1]-actor.y,d=Math.hypot(dx,dy);
          if(d<1e-7){actor.path.shift();continue;}
          const travel=Math.min(budget,d);actor.dirX=dx/d;actor.dirY=dy/d;
          actor.x+=actor.dirX*travel;actor.y+=actor.dirY*travel;actor.distance+=travel;
          actor.moving=true;budget-=travel;if(travel>=d)actor.path.shift();
        }
        // Disappear only at a door/access point, never midway along a public path.
        actor.visible=actor.path.length>0||!actor.hideAtGoal;
      }
    }
    return {actors,step,route,clear,venue,intent,get time(){return time;},summary:()=>({time,cast:actors.length,visible:actors.filter(a=>a.visible).length,walking:actors.filter(a=>a.visible&&a.moving).length,routeFields:fields.size})};
  }
  const api={create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else{if(!root.Driftworks)root.Driftworks={};root.Driftworks.habCitySocial=api;}
})(/** @type {{Driftworks?:{habCitySocial?:unknown}}} */(typeof window==='undefined'?globalThis:window));
