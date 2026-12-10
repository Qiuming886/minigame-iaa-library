import { createResident, advanceResident, beginResidentDrag, moveResidentDrag, endResidentDrag, gatherResidents } from './src/homeResidents.js';
import { WIN_CELEBRATION_SECONDS } from './src/journey.js';
import { GameModel, rainY } from './src/model.js';
import { DoodleStage, HIT_STOP } from './src/doodleStage.js';
import { VFX2D } from './src/vfx2d.js';
import { GameAudio } from './src/audio.js';
import { IAAAdapter } from './src/iaa.js';
import { resultWon, FURNITURE_ITEMS, HOME_THEMES, MERGE_PIGS, SHINY_MESSAGE, BGM_TRACKS } from './src/config.js';
import { chapterFor } from './src/progression.js';
import { WxStorage } from './wxStorage.js';
import { WxUI } from './wxUI.js';
const contains=(r,x,y)=>r&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

export class WxGameApp {
  constructor({host=globalThis.wx,canvas,width=375,height=667,dpr=1,safeTop=64,safeBottom=0,now=()=>Date.now(),rng=Math.random,storage,model,audio,iaa,requestFrame,cancelFrame,reducedMotion=false}={}) {
    this.host=host;this.wx=host;this.reducedMotion=reducedMotion;this.albumPage=0;this.canvas=canvas;this.c=canvas.getContext('2d');this.now=now;
    this.storage=storage||new WxStorage(host);this.model=model||new GameModel(this.storage.read(),rng,now());
    this.audio=audio||new GameAudio({host,tracks:BGM_TRACKS});this.iaa=iaa||new IAAAdapter();
    this.audio.muted=this.storage.read('piggy-wx-muted')===true; // Unlock only on a user gesture.
    this.audio.bgmMuted=this.storage.read('piggy-wx-bgm-muted')===true;
    this.audio.sfxMuted=this.storage.read('piggy-wx-sfx-muted')===true;
    this.sceneCanvas=host.createCanvas();this.fxCanvas=host.createCanvas();
    this.scene=new DoodleStage(this.sceneCanvas,{width,height,dpr});this.vfx=new VFX2D(this.fxCanvas,{width,height,dpr});
    this.vfx.reducedMotion=reducedMotion;this.scene.reduced=reducedMotion;this.scene.sync(this.model.state);this.ui=new WxUI(this);this.hits=[];this.screen='splash';this.modal=null;
    this.welfareTab='checkin';this.roadmapTab='route';this.leaderboardPage=0;this.lastVibration=-Infinity;this.roundStarted=this.model.state.phase==='playing';this.settlementTracked=this.model.state.phase==='settled';
    this.splashElapsed=0;this.guideElapsed=0;this.elapsed=0;this.lastSave=now();this.dirty=false;this.hidden=false;this.adBusy=false;this.destroyed=false;
    this.residents=[];this.titlePokes={};this.celebrationRemaining=0;this.resultElapsed=0;this.drawer=null;this.themeIndex=0;this.selectedNest=null;this.bath=false;this.bubbles=[];this.sweeps=[];this.snack=null;this.denyFlash=null;
    this.renameSlot=null;this.roadmapChapter=chapterFor(this.model.state.stage);
    this.pointer=null;this.lastTargets=new Map();this.hitstop=0;this.scratchCells=new Set();this.scratchEvent=null;
    this.requestFrame=requestFrame||globalThis.requestAnimationFrame?.bind(globalThis)||canvas.requestAnimationFrame?.bind(canvas)||(fn=>setTimeout(()=>fn(),16));
    this.cancelFrame=cancelFrame||globalThis.cancelAnimationFrame?.bind(globalThis)||canvas.cancelAnimationFrame?.bind(canvas)||clearTimeout;
    this.resize({width,height,dpr,safeTop,safeBottom});
  }
  resize({width=this.width,height=this.height,dpr=this.dpr,safeTop=this.safeTop,safeBottom=this.safeBottom}) {
    this.width=width;this.height=height;this.dpr=dpr;this.safeTop=safeTop;this.safeBottom=safeBottom;
    this.bottom=height-safeBottom-8;this.stageTop=safeTop+132;this.stageHeight=Math.max(120,this.bottom-this.stageTop-66);
    this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);this.c.setTransform(dpr,0,0,dpr,0,0);
    this.scene.resize(width,this.stageHeight,dpr);this.vfx.resize(width,height,dpr);
    this.touchCancel();this.render(0);
  }
  start(){if(this.running)return;this.running=true;this.previous=this.now();this.schedule();}
  schedule(){if(!this.running||this.hidden||this.destroyed||this.frameId!=null)return;this.frameId=this.requestFrame(()=>{this.frameId=null;this.step();this.schedule();});}
  step(){const now=this.now(),dt=clamp((now-this.previous)/1000,0,.1);this.previous=now;this.update(dt);}
  update(dt){
    if(this.hidden||this.destroyed)return;
    this.elapsed+=dt;
    if(this.celebrationRemaining>0&&!this.modal&&!this.adBusy){
      this.celebrationRemaining=Math.max(0,this.celebrationRemaining-dt);
      if(this.celebrationRemaining<=1e-8){this.celebrationRemaining=0;this.resultElapsed=0;this.audio.play('stamp');}
    }else if(this.model.state.phase==='settled')this.resultElapsed+=dt;
    if(this.modal==='home'){this.syncResidents();if(!this.bath&&!this.reducedMotion)this.residents.forEach(r=>advanceResident(r,dt));}
    if(this.screen==='splash'){this.splashElapsed+=dt;if(this.splashElapsed>=1.5)this.skipSplash();}
    else if(!this.vfx.transitioning&&this.screen==='play'&&!this.modal&&!this.adBusy){
      if(!this.model.state.events.active){
        this.guideElapsed+=dt;
        // Hold-to-smash: holding finger on stage automatically smashes pigs/covers every 135ms.
        const q=this.pointer;
        if(q&&(q.mode==='smash'||(q.mode==='pending'&&this.now()-(q.startedAt??q.time)>=180))&&this.now()-(q.lastHoldHit??0)>=135){
          if(this.scene.pick(q.x,q.y-this.stageTop,100)){q.mode='smash';q.lastHoldHit=this.now();this.hitAt(q.x,q.y);}
        }
      }
      this.hitstop=Math.max(0,this.hitstop-dt);
      this.handle(this.model.encounterVisiblePigs());
      this.finishEarlyWin();this.handle(this.model.tick(dt));this.finishEarlyWin();
    }
    for(const b of this.bubbles)b.age+=dt;this.bubbles=this.bubbles.filter(b=>b.age<.9);
    for(const s of this.sweeps)s.age+=dt;this.sweeps=this.sweeps.filter(s=>s.age<.8);
    if(this.snack){this.snack.age+=dt;if(this.snack.age>4.2)this.snack=null;}
    if(this.now()-this.lastSave>=4000){this.model.recoverStamina(this.now());this.model.accrueHome(this.now());if(this.dirty||this.screen==='play'||this.modal==='home')this.save();else this.lastSave=this.now();}
    this.audio.setMode(this.screen!=='play'||this.modal||this.model.state.phase==='settled'?'chill':this.model.state.fever>0||this.model.state.fury>0||this.model.state.time<6?'rush':'play');
    this.render(this.adBusy?0:dt);
  }
  finishEarlyWin(){
    const s=this.model.state;
    if(s.phase!=='playing'||s.earned<this.model.bill.target){this.billClearedNotified=false;return;}
    if(!this.billClearedNotified&&!s.events.active){
      this.billClearedNotified=true;
      this.notice('账单已还清！剩余时间继续狂砸赚外快！',2600);
    }
  }
  toggleMusic(){this.audio.setMuted(!this.audio.muted);this.storage.write(this.audio.muted,'piggy-wx-muted');}
  toggleBgm(){this.audio.setBgmMuted(!this.audio.bgmMuted);this.storage.write(this.audio.bgmMuted,'piggy-wx-bgm-muted');this.storage.write(this.audio.muted,'piggy-wx-muted');}
  toggleSfx(){this.audio.setSfxMuted(!this.audio.sfxMuted);this.storage.write(this.audio.sfxMuted,'piggy-wx-sfx-muted');this.storage.write(this.audio.muted,'piggy-wx-muted');if(!this.audio.sfxMuted&&!this.audio.muted)this.audio.play('uiClick');}
  pokeTitle(kind){if(this.screen!=='title')return;this.audio.unlock();if(kind==='pink')this.audio.play('hit');this.audio.play(kind==='hamster'?'poke':'oink',kind);this.titlePokes[kind]=this.elapsed;this.render();}
  walletArrival(index=0){this.walletBump=this.elapsed;this.audio.play('coinLand',index);}
  syncResidents(){
    const specs=this.model.state.home.nest.map((level,index)=>({id:`pig-${index}-${level}`,kind:'pig',level,index})).filter(r=>r.level).slice(0,3);
    if(!specs.length)specs.push({id:'starter-pig',kind:'pig',level:1,index:0});
    specs.push({id:'hamster',kind:'hamster',level:0,index:3});
    this.residents=specs.map((spec,i)=>Object.assign(this.residents.find(r=>r.id===spec.id)||createResident(spec.id,spec.kind,spec.level,i),{slot:spec.index,index:spec.index,hamster:spec.kind==='hamster'}));
  }
  finishResidentDrag(cancelled=false){
    const d=this.residentDrag;this.residentDrag=null;if(!d)return;
    const r=endResidentDrag(d,this.model.state.home.equipped,cancelled);
    if(r){this.notice(r.message);this.audio.play(d.resident.hamster?'poke':'oink',d.resident.kind);}
    else if(!cancelled){d.resident.state='play';d.resident.elapsed=0;d.resident.duration=3;d.resident.heart=2;this.notice(d.resident.hamster?'布丁仓鼠：摸摸头，动力加倍！':'哼唧～最喜欢你啦！');}
  }
  render(dt=0){
    const s=this.model.state;
    if(this.screen==='play'&&!this.modal&&!this.adBusy&&!this.vfx.transitioning&&!this.celebrationRemaining&&s.phase==='settled'&&resultWon(s.result)&&this.model.isHomeUnlocked&&!s.tutorial.homeUnlockSeen){
      this.touchCancel();this.modal='homeUnlock';this.audio.play('jackpot');
    }
    this.ui.render(dt);
  }
  dismissHomeUnlock(goHome=false){
    if(this.modal!=='homeUnlock'||this.adBusy)return;
    this.model.markHomeUnlockSeen();this.touchCancel();this.modal=null;this.save();
    if(goHome)this.open('home',true);else this.render();
  }
  deny(id,message){this.denyFlash={id,at:this.elapsed};this.audio.play('miss');this.vibrate('light');this.notice(message);}
  roomCoords(p){const r=this.roomRect;return {x:(p.x-r.x)/r.scale,y:(p.y-(r.drawY??r.y))/(r.scaleY??r.scale)};}
  save(sync=false){this.lastSave=this.now();this.dirty=false;const data=this.model.save();const ok=sync?this.storage.write(data):this.storage.writeAsync(data);if(!ok)this.notice('存档暂存失败，请保留本次游戏');return ok;}
  notice(text,duration=2400){this.toast={text,until:this.now()+duration};if(this.modal==='home')this.homeNotice=text;}
  skipSplash(){if(this.screen!=='splash')return;this.screen='title';this.guideElapsed=0;this.render();}
  coinTransition(action){
    if(this.vfx.transitioning)return false;
    this.audio.unlock();this.touchCancel();
    if(!this.vfx.coinTransition(action))return false;
    this.audio.play('coinShower');return true;
  }
  playFromTitle(){
    if(this.screen!=='title'||this.modal||this.adBusy)return;
    this.coinTransition(()=>{
      this.screen='play';this.titleResumePending=false;this.guideElapsed=0;
      if(this.model.state.phase==='settled')this.advanceRound();
      else{this.announceNewPig();this.openPerks();}
      if(!this.modal)this.handle(this.model.encounterVisiblePigs());
      this.scene.sync(this.model.state);
    });
  }
  backToTitle(){
    if(this.adBusy||this.vfx.transitioning||this.destroyed)return false;
    this.titleResumePending=this.model.state.phase==='playing';
    this.touchCancel();this.modal=null;this.resetPending=false;this.drawer=null;this.renameSlot=null;this.bath=false;this.selectedNest=null;
    this.celebrationRemaining=0;this.hitstop=0;this.lastTargets.clear();this.toast=null;
    this.screen='title';this.previous=this.now();this.audio.setMode('chill');this.save();this.render();return true;
  }
  resetProgress(){
    if(this.modal!=='settings'||this.adBusy)return false;
    if(!this.resetPending){this.resetPending=true;this.render();return false;}
    this.model.reset(this.now());this.homeNotice=null;this.roundStarted=false;this.settlementTracked=false;this.lastSpeedBonus=0;
    this.residents=[];this.scratchCells.clear();this.scratchEvent=null;this.scene.resetView();this.scene.sync(this.model.state);
    this.backToTitle();return true;
  }
  titleShortcut(name){
    if(this.screen!=='title'||this.modal||this.adBusy)return;
    this.audio.unlock();this.open(name,true);
  }
  announceNewPig(){const message=this.model.takePigIntro();if(message){this.notice(message,5000);this.save();}}
  hide(){this.hidden=true;this.touchCancel();if(this.frameId!=null)this.cancelFrame(this.frameId);this.frameId=null;this.audio.setBackground(true);this.save(true);}
  show(){if(this.destroyed)return;this.hidden=false;this.previous=this.now();this.model.recoverStamina(this.now());this.model.accrueHome(this.now());this.audio.setBackground(false);this.schedule();this.render();}
  destroy(){this.hide();this.destroyed=true;this.running=false;this.unbind?.();this.scene.destroy();this.vfx.destroy();this.audio.destroy();}
  open(name,fromTitle=false){if(name==='home'&&!this.model.isHomeUnlocked){this.notice('还清第 1 张账单即可解锁涂鸦小屋！');return;}if(this.adBusy||this.modal==='perks'||!fromTitle&&name!=='settings'&&this.model.state.events.active||this.screen==='splash')return;this.touchCancel();this.modal=name;this.resetPending=false;this.audio.setMode('chill');this.drawer=null;this.renameSlot=null;this.bath=false;this.selectedNest=null;if(name==='album')this.albumPage=0;if(name==='roadmap')this.roadmapChapter=chapterFor(this.model.state.stage);this.model.accrueHome(this.now());if(name==='home'){this.model.checkHomeDiary(this.now());this.save();}this.render();}
  close(){if(this.adBusy||this.modal==='perks')return;this.touchCancel();this.modal=null;this.resetPending=false;this.drawer=null;this.renameSlot=null;this.bath=false;if(this.screen==='play')this.openPerks();this.save();this.render();}
  vibrate(type='light'){
    if(this.hidden||this.destroyed||this.adBusy||this.audio.muted||this.now()-this.lastVibration<40)return false;
    try{
      if(typeof this.wx?.vibrateShort!=='function')return false;
      this.lastVibration=this.now();
      this.wx.vibrateShort({type});
      return true;
    }catch{return false;}
  }
  track(name,data={}){try{this.wx?.reportEvent?.(name,{stage:this.model.state.stage,...data});}catch{}}
  trackStart(){if(!this.roundStarted&&this.model.state.phase==='playing'){this.roundStarted=true;this.track('game_start');}}
  openPerks(){if(this.model.needsPerk){this.model.rollPerks();this.touchCancel();this.modal='perks';this.save();}}
  pickPerk(id,all=false){
    if(this.destroyed||!all&&(this.hidden||this.adBusy))return false;
    const ok=all?this.model.pickAllPerks():this.model.pickPerk(id);
    if(!ok)return false;
    this.track('perk_pick',{perks:this.model.state.activePerks.join(','),all:all?1:0});
    this.modal=null;
    if(!this.model.startRound(this.now()))this.modal='stamina';
    this.trackStart();this.scene.sync(this.model.state);this.save();this.render();return true;
  }
  claimAlbumMilestone(count){
    if(this.adBusy||this.hidden||this.modal!=='album')return null;
    const reward=this.model.claimAlbumMilestone(count);
    if(reward){this.notice(`图鉴奖励 +¥${reward.coins}`);this.audio.play('jackpot');this.save();this.render();}return reward;
  }
  equipWeaponSkin(id){
    if(this.adBusy||this.hidden||this.modal!=='album'||!this.model.equipWeaponSkin(id))return false;
    this.scene.sync(this.model.state);this.audio.play('uiClick');this.save();this.render();return true;
  }
  claimStarChest(){
    if(this.adBusy||this.hidden||this.modal!=='roadmap')return null;
    const reward=this.model.claimStarChest();
    if(reward){this.notice(`宝箱 +¥${reward.coins} · 体力 +2`);this.audio.play('jackpot');this.save();this.render();}return reward;
  }
  claimMeal(id){
    if(this.adBusy||this.hidden||this.modal!=='checkin'||this.welfareTab!=='supply')return null;
    const reward=this.model.claimMeal(id,this.now());
    if(reward){this.notice(`体力 +${reward.stamina}${reward.coins?' · +¥'+reward.coins:''}`);this.audio.play('jackpot');this.save();this.render();}return reward;
  }
  hitBounty(){
    if(this.adBusy||this.hidden||this.modal!=='checkin'||this.welfareTab!=='supply'||!this.model.startBounty(this.now()))return null;
    const result=this.model.hitBounty(this.now());
    if(result){
      this.bountyHitAt=this.elapsed;this.bountyFeedback=result.defeated?`追债成功！赏金 +¥${result.reward}`:`砸掉 ${result.dmg} HP · 掉落 +¥${result.spill}`;
      this.audio.play(result.defeated?'coinShower':'coinLand');this.vibrate(result.defeated?'medium':'light');
      if(result.defeated)this.notice(this.bountyFeedback);
      this.save();this.render();
    }return result;
  }
  claimOvertake(id){
    if(this.adBusy||this.hidden||this.modal!=='roadmap'||this.roadmapTab!=='leaderboard')return null;
    const reward=this.model.claimOvertake(id);
    if(reward){this.notice(`超车奖金 +¥${reward.bonus}`);this.audio.play('jackpot');this.save();this.render();}return reward;
  }
  claimDaily(id){
    if(this.adBusy||this.hidden)return {ok:false};
    const r=this.model.claimDailyQuest(id,this.now());
    if(r.ok){this.track('daily_claim',{id,coins:r.coins,stamina:r.stamina});this.notice(r.coins?`+¥${r.coins.toLocaleString('zh-CN')}`:`体力 +${r.stamina}`);this.audio.play('jackpot');this.save();this.render();}return r;
  }
  get guide(){
    if(this.screen!=='play'||this.modal||this.adBusy||this.hidden||this.vfx.transitioning)return null;
    const target=this.scene.getTutorialTarget();
    return target?{...target,x:target.x/360*this.width,y:target.y/470*this.stageHeight}:null;
  }
  point(event,ending=false){const list=ending?event?.changedTouches:event?.touches;const p=this.pointer?list?.find(t=>(t.identifier??0)===this.pointer.id):list?.[0];return p?{id:p.identifier??0,x:p.clientX??p.x,y:p.clientY??p.y}:null;}
  touchStart(event){
    if(this.hidden||this.adBusy||this.vfx.transitioning)return;
    if(this.pointer){
      const staleLimit=this.pointer.mode==='smash'||this.pointer.mode==='pan'?2500:800;
      if(this.now()-this.pointer.time>staleLimit)this.touchCancel();else return;
    }
    const p=this.point(event);if(!p)return;this.audio.unlock();
    if(this.screen==='splash'){this.skipSplash();return;}
    const candidates=[...this.hits].reverse().filter(r=>contains(r,p.x,p.y));
    const hit=candidates[0]?.id.startsWith('title-poke-')?candidates.filter(r=>r.id.startsWith('title-poke-')).sort((a,b)=>Math.hypot(p.x-a.x-a.w/2,p.y-a.y-a.h/2)-Math.hypot(p.x-b.x-b.w/2,p.y-b.y-b.h/2))[0]:candidates[0];
    this.pointer={...p,startX:p.x,startY:p.y,startedAt:this.now(),time:this.now(),lastHoldHit:this.now(),mode:'pending',hit};
    if(hit){this.pointer.mode='button';this.render();return;}
    if(this.screen==='play'&&!this.modal&&this.model.state.events.active){this.pointer.mode='event';this.eventAt(p);return;}
    if(this.modal==='home'&&this.model.state.tutorial.homeWelcomed&&!this.drawer&&this.renameSlot===null){this.pointer.mode='care';this.careAt(p,false);return;}
    if(this.screen!=='play'||this.modal||this.model.state.phase==='settled'){this.pointer=null;return;}
    if(p.y<this.stageTop||p.y>this.stageTop+this.stageHeight){this.pointer=null;return;}
    if(this.scene.pick(p.x,p.y-this.stageTop)){this.pointer.mode='smash';this.hitAt(p.x,p.y);}
    else this.scene.beginPan();
  }
  touchMove(event){
    const p=this.point(event),q=this.pointer;if(!p||!q||this.hidden||this.adBusy)return;
    const distance=Math.hypot(p.x-q.startX,p.y-q.startY);
    if(q.mode==='button'){if(distance>12)q.cancelled=true;}
    else if(q.mode==='resident'){const pt=this.roomCoords(p);moveResidentDrag(this.residentDrag,pt.x,pt.y);}
    else if(q.mode==='care')this.careAt(p,true);
    else if(q.mode==='event')this.eventAt(p,q);
    else {
      // Allow horizontal drag to pan panorama from ANYWHERE on stage (even starting on a pig or bush).
      if(q.mode==='pending'&&distance>10)q.mode='pan';
      else if(q.mode==='smash'&&distance>18&&Math.abs(p.x-q.startX)>14){q.mode='pan';this.scene.beginPan();}
      if(q.mode==='pan')this.scene.panBy(p.x-q.x,Math.max(.008,(this.now()-q.time)/1000));
    }
    Object.assign(q,{x:p.x,y:p.y,time:this.now()});
  }
  touchEnd(event){
    const p=this.point(event,true),q=this.pointer;
    if(!p||!q)return;
    this.pointer=null;this.scene.endPan();
    if(q.mode==='resident')this.finishResidentDrag();
    else if(q.mode==='button'&&!q.cancelled&&contains(q.hit,p.x,p.y))q.hit.action();
    else if(q.mode==='pending'){const point=this.scene.worldPoint(p.x,p.y-this.stageTop);this.scene.swingAt(point.x,point.z,'miss');this.vfx.whiff(p.x,p.y);this.audio.play('miss');}
    if(!this.running||q.mode==='button'||q.mode==='resident')this.render();
  }
  touchCancel(){this.finishResidentDrag(true);this.pointer=null;this.scene?.endPan();if(this.scene)this.scene.camera.velocity=0;}
  hitAt(x,y){
    if(this.screen!=='play'||this.modal||this.adBusy||this.model.state.events.active)return;
    const target=this.scene.pick(x,y-this.stageTop,100);if(!target)return;
    const key=`${target.kind}:${target.id}`,now=this.now();if(now-(this.lastTargets.get(key)??-Infinity)<105)return;
    this.lastTargets.set(key,now);if(this.lastTargets.size>64)this.lastTargets.delete(this.lastTargets.keys().next().value);
    const hadPigSmashed=this.model.state.tutorial.pigSmashed;
    const events=target.kind==='cover'?this.model.flushCover(target.id,now,{wallNow:now}):target.kind==='trap'?this.model.hitTrap(target.id,now):this.model.hit(target.id,now,{wallNow:now});
    if(events.some(e=>['cover','hit','shieldBreak','trapHit','trapDeflect','phaseMiss'].includes(e.kind))){const p=this.scene.worldPoint(x,y-this.stageTop);this.scene.swingAt(p.x,p.z,target.kind==='cover'?'cover':events.some(e=>e.kind==='phaseMiss')?'miss':events.some(e=>e.kind==='break')?'break':'hit');}
    this.handle(events);
    if((!hadPigSmashed&&this.model.state.tutorial.pigSmashed)||events.some(e=>['settle','trapHit','trapDeflect','albumUnlock','flush'].includes(e.kind)))this.save();
    else if(events.length)this.dirty=true;
  }
  handle(events=[]){
    this.trackStart();
    if(events.some(e=>['break','shieldBreak','trapHit','trapDeflect','feverStart'].includes(e.kind)||e.kind==='hit'&&e.crit))this.vibrate('medium');
    else if(events.some(e=>e.kind==='hit'))this.vibrate('light');
    for(const e of events){
      if(e.kind==='feverStart'){this.audio.setMode('rush');this.audio.play('jackpot');}
      const target=e.pig||e.cover||e.trap;
      const projected=target?this.scene.project(target.x,1.25,target.z):{x:this.width/2,y:this.stageHeight/2};
      const p={x:projected.x,y:projected.y+this.stageTop};
      if(['freezeTime','magnetBurst','phaseMiss','bossPinata','bossBreak'].includes(e.kind)){
        const message={freezeTime:'冰冻 +2.5秒!',magnetBurst:'财神显灵!',phaseMiss:'溜了!',bossPinata:'喷金币!',bossBreak:'BOSS 爆金!'}[e.kind];
        this.vfx.text(p.x,p.y-35,message,e.kind==='bossBreak'?30:22,e.kind==='freezeTime'?'#458fac':'#a66a20');
        if(['magnetBurst','bossPinata'].includes(e.kind)){this.vfx.coinFlight(p.x,p.y,28,this.safeTop+24,12);this.audio.play('coin');}
        if(e.kind==='bossBreak'){this.scene.shake();this.scene.shock();this.vfx.burst(p.x,p.y,'blast');this.audio.play('coinShower');}
      }
      if(e.shiny){this.notice(SHINY_MESSAGE);this.vfx.text(this.width/2,this.height*.4,SHINY_MESSAGE,19);this.audio.play('jackpot');}
      if(e.kind==='albumUnlock'){this.notice(` 新发现：${e.name} · ${e.count}/10`);this.save();}
      if(['trapHit','trapDeflect','trapClear'].includes(e.kind))this.scene.popTrap(e.trap);
      if(e.kind==='shieldBreak'){this.scene.popHelmet(e.pig);this.audio.play('clang');this.vfx.burst(p.x,p.y,'shieldBreak');if(e.hamster)this.scene.hamsterAttack(e.pig);}
      if(e.kind==='trapHit'){this.audio.play('trap');this.scene.shake();this.vfx.burst(p.x,p.y,'trapHit');}
      if(e.kind==='trapDeflect'){this.audio.play('crit');this.audio.play('coin');this.vfx.burst(p.x,p.y,'trapDeflect');this.vfx.coinFlight(p.x,p.y,28,this.safeTop+24,7,i=>this.walletArrival(i));}
      if(e.kind==='trapClear')this.vfx.burst(p.x,p.y,'flush');
      if(e.kind==='hit'){this.scene.markImpact(e.pig);this.hitstop=HIT_STOP;this.vfx.burst(p.x,p.y,e.crit?'paw':'hit',this.model.state.combo);this.audio.play('hit');if(e.crit)this.audio.play('crit');if(e.hamster)this.scene.hamsterAttack(e.pig);}
      if(e.kind==='break'){this.scene.explode(e.pig,7,0);this.vfx.burst(p.x,p.y,e.pig.type==='gold'?'bigbreak':'break',this.model.state.combo,e.amount);this.vfx.coinFlight(p.x,p.y,28,this.safeTop+24,8,i=>this.walletArrival(i));this.audio.play('break');if(['gold','crystal','freezer','magnet','ghost','boss'].includes(e.pig.type)||Math.random()<0.28)this.audio.play('oink');}
      if(e.kind==='coins'){this.audio.play('coin',this.model.state.combo);if(!events.some(e=>e.kind==='break'))this.vfx.coinFlight(p.x,p.y,28,this.safeTop+24,4);}
      if(e.kind==='cover'){this.vfx.rustle(p.x,p.y);this.audio.play('rustle');}
      if(e.kind==='flush'){this.vfx.burst(p.x,p.y,'flush');this.audio.play('flush');if(Math.random()<.38)this.audio.play('oink');}
      if(e.kind==='emptyCover'&&e.creature)this.vfx.creature(p.x,p.y,e.creature);
      if(e.kind==='capture'){this.scene.capture(e.pig);this.audio.play('capture');this.notice('奶猪住进小屋啦！');}
      if(e.kind==='shock'){this.scene.shock();this.audio.play('paw');}
      if(e.kind==='blast'){this.vfx.burst(this.width/2,this.height/2,'blast');this.audio.play('bomb');}
      if(e.kind==='fury')this.audio.play('paw');
      if(e.kind==='rainBomb'){this.audio.play('bomb');this.notice('炸弹！钞票雨少了 1 秒');}
      if(e.kind==='rainCash')this.audio.play('coin');
      if(e.kind==='scratchReward'){this.audio.play('jackpot');this.audio.play('coinShower');this.notice(e.name);}
      if(e.kind==='staminaEmpty')this.open('stamina');
      if(e.kind==='settle'){
        if(!this.settlementTracked){
          this.track(e.paid?'stage_clear':'stage_fail',{earned:Math.floor(this.model.state.earned)});this.settlementTracked=true;
          if(e.paid){this.celebrationRemaining=WIN_CELEBRATION_SECONDS;this.vfx.celebrate(this.width/2,this.stageTop+this.stageHeight*.43);this.audio.play('win');this.audio.play('oink');}
          else{this.audio.play('lose');this.audio.play('stamp');}
          this.resultElapsed=0;
        }
        this.touchCancel();this.save();
      }
    }
    if(this.model.state.events.active&&this.pointer?.mode!=='event')this.touchCancel();
    for(const e of events){
      if(!['adopt','merge'].includes(e.kind))continue;
      const spec=MERGE_PIGS[e.level-1];
      this.homeNotice=`${e.kind==='merge'?'合成进化！获得 ':'获得新伙伴：'}Lv.${e.level} ${spec.name}（¥${spec.ratePerMinute}/分）！${e.shiny?' '+SHINY_MESSAGE:''}`;
      this.notice(this.homeNotice);this.audio.play(e.kind==='merge'?'merge':'oink');
    }
    this.scene.sync(this.model.state);
  }
  next(){if(this.vfx.transitioning||this.celebrationRemaining>0||this.adBusy||this.modal==='perks'||this.modal==='homeUnlock')return;this.coinTransition(()=>this.advanceRound());}
  advanceRound(){if(this.model.nextStage(this.now())){this.roundStarted=false;this.settlementTracked=false;this.lastSpeedBonus=0;this.scene.resetView();this.lastTargets.clear();this.modal=null;this.announceNewPig();this.openPerks();this.save();}else this.open('stamina');}
  upgrade(id){if(this.adBusy)return;if(this.model.upgrade(id,this.now())){this.lastUpgrade={id,at:this.elapsed};this.audio.play('upgrade');this.save();}else this.notice('金币不足或已满级');}
  skill(id){
    if(this.modal||this.adBusy)return;
    const events=this.model.useSkill(id);this.handle(events);
    if(!events.length&&id!=='shock')return this.reward(id);
    this.save();
  }
  async reward(kind){
    if(this.adBusy||this.hidden||!['checkin','rent','extend','stamina','paw','blast','perks','double'].includes(kind))return false;
    if(kind==='perks'&&(!this.model.needsPerk||this.modal!=='perks'))return false;
    if(kind==='double'&&(this.model.state.phase!=='settled'||!resultWon(this.model.state.result)||this.model.state.adDoubled||this.model.state.earned<=0))return false;
    if(kind==='checkin'&&!this.model.canCheckIn(this.now()))return false;
    if(kind==='rent'&&this.model.homeClaimable<1)return false;
    if(kind==='extend'&&(this.model.state.phase!=='settled'||resultWon(this.model.state.result)||this.model.state.adExtended))return false;
    this.touchCancel();this.adBusy=true;this.audio.setPaused(true);this.save();this.render();
    try{
      if(!await this.iaa.showRewardedAd()){this.notice('视频未完成或暂不可用，奖励未领取');return false;}
      if(this.destroyed)return false;
      if(kind==='stamina'){this.model.refillStamina(this.now());this.notice('体力补满！下局开局暴走');}
      if(kind==='checkin')this.checkIn(2);
      if(kind==='rent')this.claimRent(2);
      if(kind==='extend'&&this.model.extendReward())this.settlementTracked=false;
      if(kind==='perks'&&!this.pickPerk(null,true))return false;
      if(kind==='double'){const bonus=this.model.doubleRoundEarnings();if(!bonus)return false;this.notice(`本局翻倍 +¥${bonus.toLocaleString('zh-CN')}`);this.vfx.coinFlight(this.width/2,this.height*.45,28,this.safeTop+24,12,i=>this.walletArrival(i));this.audio.play('jackpot');this.audio.play('coinShower');}
      if(kind==='paw'||kind==='blast'){this.model.state.charge=Math.max(this.model.state.charge,kind==='paw'?55:100);this.handle(this.model.useSkill(kind));}
      this.track('ad_reward',{placement:kind});this.save();return true;
    }catch{this.notice('视频暂不可用，请稍后再试');return false;}
    finally{this.adBusy=false;this.previous=this.now();this.audio.setPaused(false);if(!this.destroyed)this.render();}
  }
  checkIn(multiplier=1){const result=this.model.claimCheckIn(multiplier,this.now());if(result.ok){this.notice(`第 ${result.day} 天已领：${result.reward.name}`);this.audio.play('jackpot');this.save();}return result;}
  share(){this.host.shareAppMessage?.({title:`暴富小猪罐 · 来「${this.model.state.home.name}」做客`,query:'from=stamina'});this.notice('分享面板已打开，返回可继续游戏');}
  claimRent(multiplier=1){const n=this.model.claimHome(multiplier,this.now());this.notice(n?`房租到账 +¥${n.toLocaleString('zh-CN')}`:'小猪正在攒房租');if(n)this.audio.play('coin');this.save();return n;}
  openParcel(){
    if(this.modal!=='home'||!this.model.state.tutorial.homeWelcomed||this.adBusy)return null;
    this.audio.unlock();const reward=this.model.openParcel(this.now());if(!reward)return null;
    this.audio.play('jackpot');this.notice(`拆开门口快递：${reward.title}，${reward.note}`);
    this.homeReward={text:reward.note,at:this.elapsed};
    this.save();this.render();return reward;
  }
  claimHomeDiary(){
    if(this.modal!=='home'||!this.model.state.tutorial.homeWelcomed||this.adBusy)return null;
    this.audio.unlock();const reward=this.model.claimHomeDiary();if(!reward)return null;
    this.audio.play('coin');this.notice(`小猪的私房钱到账 +¥${reward.coins}`);
    this.homeReward={text:`+¥${reward.coins}`,at:this.elapsed};
    this.save();this.render();return reward;
  }
  claimHomeWelcome(){
    const result=this.model.claimHomeWelcome(this.now());if(!result.ok)return result;
    this.audio.play('jackpot');this.audio.play('oink');this.notice('获得初始搭档：呆萌奶猪 + 布丁仓鼠！');
    this.save();this.render();return result;
  }
  nextHomeGuide(){if(!this.model.state.tutorial.homeWelcomed)return;if(this.model.state.tutorial.homeGuideStep===0)this.model.advanceHomeGuide();else this.model.markHomeVisited();this.save();this.render();}
  openHomeDrawer(name){if(!this.model.state.tutorial.homeWelcomed)return;this.touchCancel();this.drawer=name;this.bath=false;this.model.markHomeVisited();this.save();}
  scoop(id=null){const r=this.model.scoopPoop(id,this.now());if(r.ok){this.track('home_care',{action:'scoop'});this.sweeps.push({...r,age:0});this.audio.play('scoop');this.notice('地板干净啦 +¥15');this.save();}return r;}
  feed(kind='apple'){const r=this.model.feedResidents(kind,this.now());this.track('home_care',{action:'feed'});this.snack={kind,age:0};this.syncResidents();gatherResidents(this.residents,180,318);this.audio.play('eat');this.notice('开饭啦！小猪们马上冲过来！');this.save();return r;}
  careAt(p,moving){
    if(!this.roomRect||!contains(this.roomRect,p.x,p.y))return;
    const {x,y}=this.roomCoords(p);
    if(this.bath&&(Math.hypot(x-180,y-332)<92||this.residents.some(r=>Math.hypot(x-(r.drawX??r.x),y-(r.drawY??r.y))<48))){
      if(moving&&this.now()-(this.lastScrub??-Infinity)<140)return;
      if(!moving&&this.now()-(this.lastScrub??-Infinity)<70)return;
      this.lastScrub=this.now();this.model.batheResidents(15,this.now());this.track('home_care',{action:'bath'});
      this.bubbles.push({x,y,age:0},{x:x+(Math.random()-.5)*24,y:y-8,age:0});
      this.audio.play('bubble');this.vibrate('light');
      if(this.model.state.home.care.clean>=100){
        this.bath=false;this.audio.play('jackpot');this.audio.play('oink');
        this.notice('洗白白啦！开心房租 ×1.3！');
      }
      this.save();return;
    }
    if(moving)return;
    const poop=this.model.state.home.care.poops.find(p=>Math.hypot(p.x-x,p.y-y)<28);
    if(poop){this.scoop(poop.id);return;}
    const resident=[...this.residents].reverse().find(r=>Math.hypot(x-(r.drawX??r.x),y-(r.drawY??r.y))<38);
    if(resident){
      this.residentDrag=beginResidentDrag(resident,x,y);if(this.pointer)this.pointer.mode='resident';
      this.audio.play(resident.hamster?'poke':'oink',resident.kind);
    }
  }
  selectNest(index){
    if(this.selectedNest===null){if(this.model.state.home.nest[index])this.selectedNest=index;return;}
    const events=this.model.mergePigs(this.selectedNest,index,this.now());this.selectedNest=null;
    if(events.length){this.handle(events);this.save();}else this.notice('点两只同级猪合成');
  }
  openHomeRename(){this.selectedNest=null;this.renameSlot='home';this.render();}
  openRename(slot){if(!this.model.state.home.nest[slot])return;this.selectedNest=null;this.renameSlot=slot;this.render();}
  rename(name){
    if(this.renameSlot==='home'){
      if(!this.model.renameHome(name)){this.notice('请输入 1–10 字小屋名称');return false;}
      this.notice(`欢迎来到「${this.model.state.home.name}」！`);this.renameSlot=null;this.save();this.render();return true;
    }
    if(!this.model.renamePig(this.renameSlot,name)){this.notice('请输入 1–6 字昵称');return false;}
    this.notice(`${this.model.state.home.pigNames[this.renameSlot]}：这个名字我喜欢！`);this.renameSlot=null;this.save();this.render();return true;
  }
  customRename(){
    const slot=this.renameSlot;if(slot===null)return;
    const isHome=slot==='home';
    if(!this.host.showModal){this.notice(isHome?'当前环境可选下方小屋名称':'当前环境可选下方可爱昵称');return;}
    this.host.showModal({title:isHome?'给小屋起个名字':'给小猪起个名字',editable:true,placeholderText:isHome?'输入 1–10 字小屋名称':'输入 1–6 字昵称',content:isHome?this.model.state.home.name:this.model.state.home.pigNames[slot],
      success:result=>{if(!this.destroyed&&this.renameSlot===slot&&result.confirm)this.rename(result.content);},
      fail:()=>this.notice(isHome?'输入框暂不可用，可先选个小屋名称':'输入框暂不可用，可先选个可爱昵称')});
  }
  adopt(){const e=this.model.adoptBaby(this.now());if(!e.length)this.notice('金币不足或猪窝已满');this.handle(e);this.save();}
  furniture(id){const owned=this.model.state.home.ownedItems.includes(id),ok=owned?this.model.equipFurniture(id,this.now()):this.model.buyFurniture(id,this.now());if(ok){this.audio.play('upgrade');this.save();}else this.notice('尚未解锁或金币不足');return ok;}
  get theme(){return HOME_THEMES[this.themeIndex];}
  get furnitureItems(){return FURNITURE_ITEMS.filter(f=>f.themeId===this.theme.id);}
  eventAt(p,previous=p){
    const active=this.model.state.events.active;if(!active)return;
    if(active.type==='scratch'){
      if(this.scratchEvent!==active){this.scratchEvent=active;this.scratchCells.clear();this.ui.resetScratch(active);}
      const r=this.scratchRect;if(!r)return;
      this.ui.scratchStroke(previous,p,r);
      // Sample the finger segment so a fast sweep cannot skip coating cells.
      const steps=Math.max(1,Math.ceil(Math.hypot(p.x-previous.x,p.y-previous.y)/6));
      for(let k=0;k<=steps;k++){const x=previous.x+(p.x-previous.x)*k/steps,y=previous.y+(p.y-previous.y)*k/steps;
        for(let row=0;row<8;row++)for(let col=0;col<12;col++)if(Math.hypot(r.x+(col+.5)*r.w/12-x,r.y+(row+.5)*r.h/8-y)<24)this.scratchCells.add(row*12+col);
      }
      this.audio.play('scratch');if(this.scratchCells.size>=96*.55){this.handle(this.model.revealScratch());this.touchCancel();this.save();}
    }else {
      const dx=p.x-previous.x,dy=p.y-previous.y,den=dx*dx+dy*dy;
      let hitAny=false;
      for(const item of active.items){
        if(item.collected||active.elapsed<item.delay)continue;
        const x=item.x*this.width,y=this.stageTop+rainY(item,active.elapsed)*this.stageHeight;
        if(y<this.stageTop-10||y>this.stageTop+this.stageHeight+20)continue;
        const t=den?Math.max(0,Math.min(1,((x-previous.x)*dx+(y-previous.y)*dy)/den)):0;
        if(Math.hypot(x-previous.x-dx*t,y-previous.y-dy*t)<=(item.bomb?22:32)){this.handle(this.model.collectRain(item.id));hitAny=true;}
      }
      if(hitAny)this.dirty=true;
    }
    if(!this.running)this.render();
  }
}
