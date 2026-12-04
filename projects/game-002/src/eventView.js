import { SCRATCH_REWARDS } from './config.js';
import { rainY } from './model.js';
import { doodle } from './doodleStage.js';
const { P, tear, txt, wobblyLine, wobblyBlob, coin, star } = doodle;

// Segment testing catches fast swipes between pointer samples as well as taps.
export function rainHits(rain, from, to, width, height) {
  return rain.items.filter(item => {
    if (item.collected || rain.elapsed < item.delay) return false;
    const x=item.x*width, y=rainY(item,rain.elapsed)*height;
    if (y < 0 || y > height+20) return false;
    const dx=to.x-from.x,dy=to.y-from.y,den=dx*dx+dy*dy;
    const t=den ? Math.max(0,Math.min(1,((x-from.x)*dx+(y-from.y)*dy)/den)) : 0;
    return Math.hypot(x-from.x-dx*t,y-from.y-dy*t) <= (item.bomb ? 20 : 27);
  });
}

export class EventView {
  constructor(model,onEvents,audio=null) {
    this.model=model;this.onEvents=onEvents;this.audio=audio;
    const $=id=>document.getElementById(id);
    this.modal=$('scratch-modal');this.canvas=$('scratch-coating');this.result=$('scratch-prize');
    this.all=$('scratch-all');this.close=$('scratch-close');this.banner=$('rain-banner');this.rain=$('rain-canvas');this.catch=$('rain-catch');
    this.modal.hidden=true;this.banner.hidden=true;this.rain.hidden=true;this.catch.hidden=true;
    this.returnFocus=null;this.activeScratch=null;this.pointer=null;
    this.all.addEventListener('click',()=>this.reveal());
    this.close.addEventListener('click',()=>this.dismiss());
    this.catch.addEventListener('click',()=>{
      const rain=this.model.state.events.active;
      if(rain?.type!=='moneyRain')return;
      const item=rain.items.find(i=>!i.bomb&&!i.collected&&rain.elapsed>=i.delay&&rainY(i,rain.elapsed)>.02&&rainY(i,rain.elapsed)<1);
      if(item)this.onEvents(this.model.collectRain(item.id));
    });
    this.canvas.addEventListener('pointerdown',e=>{
      if(this.model.state.events.active?.type!=='scratch'||this.pointer)return;
      e.preventDefault();this.canvas.setPointerCapture(e.pointerId);
      this.pointer={id:e.pointerId,point:this.scratchPoint(e)};this.erase(this.pointer.point,this.pointer.point);
    });
    this.canvas.addEventListener('pointermove',e=>{
      if(!this.pointer||e.pointerId!==this.pointer.id)return;
      const p=this.scratchPoint(e);this.erase(this.pointer.point,p);if(this.pointer)this.pointer.point=p;
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])this.canvas.addEventListener(type,()=>{this.pointer=null;});
  }
  get blocking(){return !this.modal.hidden;}
  scratchPoint(e){const r=this.canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*280,y:(e.clientY-r.top)/r.height*116};}
  openScratch(active){
    this.activeScratch=active;this.returnFocus=document.activeElement;this.modal.hidden=false;this.close.hidden=true;this.all.hidden=false;
    this.result.textContent=SCRATCH_REWARDS.find(r=>r.id===active.reward).name;
    document.getElementById('scratch-note').textContent='刮开涂层领大奖';
    const c=this.canvas.getContext('2d');this.canvas.width=280;this.canvas.height=116;
    c.globalCompositeOperation='source-over';c.fillStyle='#a7aaa0';c.fillRect(0,0,280,116);
    for(let i=0;i<190;i++)wobblyLine(c,(i*37)%280,0,(i*37)%280-34,116,i%2?'#bbc0b2':'#91958d',2,i,.8);
    tear(c,18,31,244,50,'#b6b9ac',P.ink,2001);txt(c,'刮开这点小幸运',140,58,22,P.ink,-.025,2002,'center');
    this.canvas.hidden=false;this.all.focus();
  }
  erase(from,to){
    if(this.model.state.events.active?.type!=='scratch')return;
    this.audio?.play('scratch');
    const c=this.canvas.getContext('2d');c.save();c.globalCompositeOperation='destination-out';c.lineWidth=34;c.lineCap='round';
    c.beginPath();c.moveTo(from.x,from.y);c.lineTo(to.x,to.y);c.stroke();c.beginPath();c.arc(to.x,to.y,17,0,Math.PI*2);c.fill();c.restore();
    const pixels=c.getImageData(0,0,280,116).data;let clear=0,total=0;
    for(let i=3;i<pixels.length;i+=4){total++;if(pixels[i]<128)clear++;}
    if(clear/total>=.45)this.reveal();
  }
  reveal(){
    if(this.model.state.events.active?.type!=='scratch')return;
    this.pointer=null;this.canvas.getContext('2d').clearRect(0,0,280,116);this.canvas.hidden=true;this.all.hidden=true;this.close.hidden=false;
    document.getElementById('scratch-note').textContent='好运已到账！';
    this.onEvents(this.model.revealScratch());this.close.focus();
  }
  dismiss(){if(this.model.state.events.active?.type==='scratch')return;this.modal.hidden=true;this.activeScratch=null;this.returnFocus?.focus();}
  swipe(cx,cy,previous=null){
    const active=this.model.state.events.active;if(active?.type!=='moneyRain')return false;
    const r=this.rain.getBoundingClientRect(),to={x:cx-r.left,y:cy-r.top},from=previous?{x:previous.x-r.left,y:previous.y-r.top}:to;
    for(const item of rainHits(active,from,to,r.width,r.height))this.onEvents(this.model.collectRain(item.id));
    return true;
  }
  update(time){
    const active=this.model.state.events.active;
    if(active?.type==='scratch'&&this.activeScratch!==active)this.openScratch(active);
    const isRain=active?.type==='moneyRain';this.banner.hidden=!isRain;this.rain.hidden=!isRain;this.catch.hidden=!isRain;
    if(!isRain)return;
    this.banner.textContent=`老板发错红包！划屏抢钱躲炸弹！ ${active.remaining.toFixed(1)}秒`;
    const r=this.rain.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
    if(this.rain.width!==Math.round(r.width*d)||this.rain.height!==Math.round(r.height*d)){this.rain.width=Math.round(r.width*d);this.rain.height=Math.round(r.height*d);}
    const c=this.rain.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,r.width,r.height);doodle.frame(Math.floor(time/142.86)%3);
    for(const item of active.items){
      if(item.collected||active.elapsed<item.delay)continue;
      const x=item.x*r.width,y=rainY(item,active.elapsed)*r.height;if(y>r.height+40)continue;
      c.save();c.translate(x,y);c.rotate(Math.sin(active.elapsed*3+item.id)*.23);
      if(item.bomb){wobblyBlob(c,0,0,16,17,'#5c5952',P.ink,item.id);wobblyLine(c,0,-15,7,-26,P.ink,2,item.id);star(c,8,-27,6,P.red,P.ink,item.id);txt(c,'假',0,1,11,P.pale,0,item.id,'center');}
      else if(item.variant===2)coin(c,0,0,15,P,item.id);
      else {tear(c,-26,-14,52,28,item.variant?P.pink:P.mint,P.ink,item.id);wobblyBlob(c,0,0,10,10,null,P.ink,item.id+3,'oval',1);txt(c,'¥',0,0,16,P.ink,0,item.id,'center');for(const side of [-1,1])wobblyLine(c,side*17,-7,side*17,7,P.ink,1,item.id+side);}
      c.restore();
    }
  }
  reset(){this.modal.hidden=true;this.activeScratch=null;this.pointer=null;this.update(0);}
}
