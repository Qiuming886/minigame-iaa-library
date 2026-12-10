export const RESIDENT_DURATIONS={sleep:[5,8],idle:[4,7],play:[3,5],walk:[2.5,4.5]};
const restStates=['sleep','idle','play'];
// Each resident owns a tiny PRNG: home animation never consumes gameplay RNG.
function roll(r){r.seed=(Math.imul(r.seed,1664525)+1013904223)>>>0;return r.seed/4294967296;}
export function residentDuration(r,state){const [min,max]=RESIDENT_DURATIONS[state];return min+roll(r)*(max-min);}
function destination(r,state){
  if(state==='sleep')return {x:52+(r.index%3)*32,y:254+Math.floor(r.index/3)*28};
  const places=[{x:174,y:345},{x:252,y:309},{x:292,y:208},{x:178,y:215}];
  const candidates=places.filter(p=>Math.hypot(p.x-r.x,p.y-r.y)>25);
  const p=candidates[Math.floor(roll(r)*candidates.length)];
  return {x:p.x+(r.index%2)*10,y:p.y+(r.index%3)*8};
}
export function createResident(id,kind,level,index){
  const r={id,kind,level,index,seed:2077+index*977+level*31,state:restStates[index%3],restIndex:index%3,elapsed:0,heart:0,poked:false,x:0,y:0};
  Object.assign(r,destination(r,r.state));r.duration=residentDuration(r,r.state);return r;
}
export function advanceResident(r,dt){
  if(r.dragging)return r;
  dt=Number.isFinite(dt)?Math.max(0,dt):0;r.heart=Math.max(0,r.heart-dt);
  while(dt>0){
    const step=Math.min(dt,r.duration-r.elapsed);r.elapsed+=step;dt-=step;
    if(r.state==='walk'){
      const f=r.elapsed/r.duration,ease=f*f*(3-2*f);
      r.x=r.from.x+(r.target.x-r.from.x)*ease;r.y=r.from.y+(r.target.y-r.from.y)*ease;
    }
    if(r.elapsed<r.duration)break;
    r.elapsed=0;r.poked=false;r.furniture=null;
    if(r.state==='walk'){r.state=r.nextState;r.duration=residentDuration(r,r.state);}
    else{
      r.restIndex=(r.restIndex+1)%3;r.nextState=restStates[r.restIndex];
      r.from={x:r.x,y:r.y};r.target=destination(r,r.nextState);r.state='walk';r.duration=residentDuration(r,'walk');
    }
  }
  return r;
}

export function furnitureAt(x,y,equipped={}){
  if(x>=30&&x<=145&&y>=215&&y<=295)return 'bed';
  if(equipped.major&&x>=205&&x<=325&&y>=215&&y<=310)return 'major';
  if(equipped.decor&&x>=245&&x<=335&&y>=125&&y<=215)return 'decor';
  return null;
}
export function beginResidentDrag(r,x,y){
  const before={...r};r.dragging=true;r.furniture=null;
  return {resident:r,before,startX:x,startY:y,dx:r.x-x,dy:r.y-y,moved:false};
}
export function moveResidentDrag(d,x,y){
  if(!d)return;
  d.moved ||= Math.hypot(x-d.startX,y-d.startY)>6;
  d.resident.x=Math.max(22,Math.min(338,x+d.dx));d.resident.y=Math.max(100,Math.min(420,y+d.dy));
  d.resident.drawX=d.resident.x;d.resident.drawY=d.resident.y-12;
}
export function gatherResidents(residents,tx=180,ty=318){
  if(!Array.isArray(residents))return;
  const n=residents.length;
  residents.forEach((r,i)=>{
    if(r.dragging)return;
    const spread=n>1?(i-(n-1)/2)*34:0;
    r.from={x:r.x,y:r.y};
    r.target={x:Math.max(40,Math.min(320,tx+spread)),y:Math.max(200,Math.min(390,ty+(i%2?10:-6)))};
    r.state='walk';r.nextState='play';r.elapsed=0;r.duration=0.68;r.furniture=null;r.heart=3.2;
  });
}
export function endResidentDrag(d,equipped={},cancelled=false){
  if(!d)return null;const r=d.resident;
  if(cancelled||!d.moved){Object.assign(r,d.before);r.dragging=false;return null;}
  r.dragging=false;r.elapsed=0;r.poked=false;r.furniture=null;r.furniture=furnitureAt(r.x,r.y,equipped);
  r.state=r.furniture==='bed'?'sleep':r.furniture?'play':'idle';r.duration=r.furniture?7:1.1;r.heart=r.furniture==='major'?3:0;
  if(r.furniture==='bed'){r.x=Math.max(50,Math.min(126,r.x));r.y=254;}
  if(r.furniture==='major'){r.x=Math.max(226,Math.min(306,r.x));r.y=259;}
  if(r.furniture==='decor'){r.x=Math.max(256,Math.min(320,r.x));r.y=201;}
  r.drawX=r.x;r.drawY=r.y;
  return {slot:r.furniture,message:r.furniture==='bed'?'软乎乎的，秒睡！':r.furniture==='major'?'躺平真爽呀！':r.furniture==='decor'?'这个宝贝会发光耶！':'轻轻落地，继续溜达！'};
}
