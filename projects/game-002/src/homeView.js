import { HOME_CAP_SECONDS } from './model.js';
import { COMING_SOON_THEMES, FURNITURE, NEST_SLOTS, MERGE_PIGS, HOME_THEMES, SLOT_NAMES, PIG_NICKNAMES, HOME_NAMES, SHINY_MESSAGE } from './config.js';
import { doodle, drawMergePig } from './doodleStage.js';
import { drawParcelBox, drawFurniture, drawRoomShell, drawPoop, drawSnack, drawDirtMarks, drawBathBubble, drawBroomSweep, drawBathtubBack, drawBathtubFront, drawBathTowel } from './homeArt.js';
export { drawFurniture } from './homeArt.js';
const {P,wobblyLine:line,wobblyBlob:blob,star,heart,txt}=doodle;
const number=n=>Number(n.toFixed(2)).toLocaleString('zh-CN');
const PIG_LABELS=['奶猪','潮猪','土豪猪','飞猪','财神猪','烤串猪','星光猪','猪皇'];

export { RESIDENT_DURATIONS, createResident, advanceResident } from './homeResidents.js';
import { createResident, advanceResident, residentDuration as duration, beginResidentDrag, moveResidentDrag, endResidentDrag } from './homeResidents.js';
import { iconSVG } from './icons.js';

export class HomeView {
  constructor(model,{onChange,onEvents,audio,iaa,onCoins}){
    Object.assign(this,{model,onChange,onEvents,audio,iaa,onCoins});
    const $=id=>document.getElementById(id);this.modal=$('home-modal');this.card=$('home-card');this.drawer=$('home-drawer');this.room=$('home-room');this.grid=$('nest-grid');this.shop=$('furniture-grid');this.adopt=$('home-adopt');this.status=$('home-status');
    $('home-shop').textContent=`新品预告：${COMING_SOON_THEMES.map(theme=>theme.name).join(' · ')}（敬请期待）`;
    this.parcel=$('home-parcel');this.diary=$('home-diary');
    this.parcel.addEventListener('click',()=>this.openParcel());
    $('home-diary-claim').addEventListener('click',()=>this.claimHomeDiary());
    this.homeTitle=$('home-title');this.homeRename=$('home-rename');
    if(this.homeRename){this.homeRename.innerHTML=iconSVG('pen');this.homeRename.addEventListener('click',()=>this.openHomeRename());}
    if(this.homeTitle)this.homeTitle.addEventListener('click',()=>this.openHomeRename());
    this.renameDialog=$('rename-dialog');this.renameInput=$('rename-input');this.renameSlot=null;this.renameDialog.hidden=true;
    $('rename-cancel').addEventListener('click',()=>this.closeRename());
    $('rename-random').addEventListener('click',()=>{const list=this.renameSlot==='home'?HOME_NAMES:PIG_NICKNAMES;this.renameInput.value=list[Math.floor(Math.random()*list.length)];this.renameInput.focus();});
    $('rename-form').addEventListener('submit',e=>{e.preventDefault();this.confirmRename();});
    this.guideStep=model.state.tutorial.homeGuideStep;
    this.welcome=$('home-welcome');this.welcome.hidden=true;
    $('home-welcome-claim').addEventListener('click',()=>{
      this.audio.unlock();const result=this.model.claimHomeWelcome();if(!result.ok)return;
      this.audio.play('jackpot');this.audio.play('oink');this.sayCare('获得初始搭档：呆萌奶猪 + 布丁仓鼠！');
      this.changed();$('home-guide-next').focus();
    });
    this.welcome.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();$('home-welcome-claim').focus();}});
    $('home-guide-next').addEventListener('click',()=>{if(!this.model.state.tutorial.homeWelcomed)return;if(this.guideStep===0)this.model.advanceHomeGuide();else this.model.markHomeVisited();this.changed();});
    this.modal.hidden=true;this.selected=null;this.tab='nest';this.drawerOpen=false;this.themeId=HOME_THEMES[0].id;this.themeButtons=[];this.lastFrame=-1;this.claiming=false;this.slots=[];this.cards=[];this.flash=null;
    this.claim=$('home-claim');this.double=$('home-double');this.bubble=$('home-bubble');this.residents=[];this.residentClock=null;this.pokeCount=0;
    this.bathMode=false;this.bubbles=[];this.careEffects=[];this.floatTexts=[];this.activeSnack=null;this.snackIndex=0;this.lastScrub=-Infinity;this.roomPointer=null;this.suppressBathClickUntil=0;
    this.bath=$('care-bath');this.scoop=$('care-scoop');this.feed=$('care-feed');
    this.bath.addEventListener('click',()=>this.toggleBath());
    this.scoop.addEventListener('click',()=>this.scoopCare());
    this.feed.addEventListener('click',()=>this.feedCare());
    $('home-close').addEventListener('click',()=>this.close());
    for(const tab of ['nest','shop'])$('tab-'+tab).addEventListener('click',()=>this.toggleDrawer(tab));
    $('drawer-close').addEventListener('click',()=>this.collapseDrawer());
    this.room.addEventListener('click',e=>this.tapRoom(e));
    this.room.addEventListener('keydown',e=>{
      if(!this.bathMode&&!this.drawerOpen&&['b','s','d'].includes(e.key?.toLowerCase())){
        e.preventDefault();this.syncResidents();const r=this.residents[Math.max(0,this.pokeCount-1)%this.residents.length],dest={b:[86,254],s:[264,265],d:[293,167]}[e.key.toLowerCase()];
        this.residentDrag=beginResidentDrag(r,r.x,r.y);moveResidentDrag(this.residentDrag,...dest);this.finishResidentDrag();return;
      }
      if(e.key==='Enter'||e.key===' '){e.preventDefault();if(this.drawerOpen)this.collapseDrawer(false);else{this.syncResidents();const r=this.residents[this.pokeCount%this.residents.length];if(this.bathMode){if(this.scrubAt(r.drawX??r.x,r.drawY??r.y))this.pokeCount++;}else this.pokeResident(r);}}});
    this.room.addEventListener('pointerdown',e=>{
      if(e.button!==0||this.roomPointer!==null||this.residentDrag||this.drawerOpen)return;
      if(!this.bathMode){
        const p=this.roomPoint(e);if(this.parcelAt(p.x,p.y)||this.poopAt(p.x,p.y))return;
        this.syncResidents();const r=[...this.residents].reverse().find(r=>Math.hypot((r.drawX??r.x)-p.x,(r.drawY??r.y)-p.y)<30);
        if(!r)return;this.finishSnack();this.residentDrag=beginResidentDrag(r,p.x,p.y);this.residentDrag.id=e.pointerId;
        this.room.setPointerCapture(e.pointerId);this.audio.unlock();this.audio.play(r.kind==='pig'?'oink':'poke',r.kind);this.lastFrame=-1;return;
      }
      const parcelPoint=this.roomPoint(e);if(this.parcelAt(parcelPoint.x,parcelPoint.y))return;
      this.roomPointer=e.pointerId;this.gestureScrubbed=false;this.room.setPointerCapture(e.pointerId);
      const p=this.roomPoint(e);if(!this.poopAt(p.x,p.y)&&this.scrubAt(p.x,p.y)){this.gestureScrubbed=true;this.suppressBathClickUntil=performance.now()+700;}
    });
    this.room.addEventListener('pointermove',e=>{
      if(this.residentDrag?.id===e.pointerId){const p=this.roomPoint(e);moveResidentDrag(this.residentDrag,p.x,p.y);this.lastFrame=-1;return;}
      if(!this.bathMode||this.roomPointer!==e.pointerId)return;
      const p=this.roomPoint(e);if(!this.poopAt(p.x,p.y)&&this.scrubAt(p.x,p.y)){this.gestureScrubbed=true;this.suppressBathClickUntil=performance.now()+700;}
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])this.room.addEventListener(type,e=>{
      if(this.residentDrag?.id===e.pointerId){this.finishResidentDrag(type!=='pointerup');return;}
      if(this.roomPointer!==e.pointerId)return;
      if(this.gestureScrubbed)this.suppressBathClickUntil=performance.now()+700;
      this.roomPointer=null;
      if(this.room.hasPointerCapture?.(e.pointerId))this.room.releasePointerCapture(e.pointerId);
    });
    this.drawer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.collapseDrawer();}});
    for(const theme of HOME_THEMES){
      const button=document.createElement('button');button.textContent=theme.shortName;button.setAttribute('type','button');
      button.addEventListener('click',()=>{this.themeId=theme.id;this.changed();});
      $('home-theme-tabs').append(button);this.themeButtons.push({button,theme});
    }
    this.adopt.addEventListener('click',()=>{
      this.audio.unlock();const events=this.model.adoptBaby();this.onEvents(events);if(events.length)this.acquisitionFeedback(events);else this.status.textContent='腾空位或攒金币';this.changed();
    });
    for(let i=0;i<NEST_SLOTS;i++){
      const button=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('span');
      canvas.width=100;canvas.height=86;canvas.setAttribute('aria-hidden','true');button.className='nest-slot';button.append(canvas,label);
      button.addEventListener('click',()=>{if(!this.suppressClick)this.select(i);this.suppressClick=false;});
      button.addEventListener('pointerdown',e=>{if(e.button!==0||!this.model.state.home.nest[i])return;this.drag={index:i,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};button.setPointerCapture(e.pointerId);});
      button.addEventListener('pointermove',e=>{if(this.drag?.id===e.pointerId&&Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)>8){this.drag.moved=true;button.classList.add('dragging');}});
      button.addEventListener('pointerup',e=>{
        if(this.drag?.id!==e.pointerId)return;
        if(this.drag.moved){const target=this.slots.findIndex(slot=>{const r=slot.button.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;});this.merge(i,target);this.suppressClick=true;}
        this.drag=null;button.classList.remove('dragging');
      });
      for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,()=>{this.drag=null;button.classList.remove('dragging');});
      const cell=document.createElement('div'),rename=document.createElement('button');cell.className='nest-cell';
      rename.className='nest-rename';rename.innerHTML=iconSVG('pen');rename.setAttribute('type','button');
      rename.addEventListener('click',e=>{e.stopPropagation();this.openRename(i);});
      cell.append(button,rename);this.grid.append(cell);this.slots.push({button,canvas,label,rename});
    }
    for(const spec of FURNITURE){
      const button=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('span');button.className='furniture-card';canvas.width=110;canvas.height=95;canvas.setAttribute('aria-hidden','true');button.append(canvas,label);
      button.addEventListener('click',()=>{
        this.audio.unlock();const owned=this.model.state.home.ownedItems.includes(spec.id);
        const equipped=this.model.state.home.equipped[spec.slot]===spec.id;
        const changed=owned?this.model.equipFurniture(spec.id):this.model.buyFurniture(spec.id);
        if(changed){this.audio.play('upgrade');this.status.textContent=equipped?'已卸下，收藏保留':owned?'已换上':'新家具入住啦';this.bubble.textContent=this.status.textContent;this.changed();}
      });
      this.shop.append(button);this.cards.push({button,canvas,label,spec});
      drawFurniture(canvas.getContext('2d'),spec.id,55,64,.68);
    }
    this.claim.addEventListener('click',()=>this.collect(false));this.double.addEventListener('click',()=>this.collect(true));
  }
  get isOpen(){return !this.modal.hidden;}
  get renameOpen(){return !this.renameDialog.hidden;}
  get welcomeOpen(){return !this.welcome.hidden;}
  openHomeRename(){
    this.selected=null;this.drag=null;this.renameSlot='home';
    const title=document.getElementById('rename-title'),label=document.getElementById('rename-label');
    if(title)title.textContent='给小屋起个名字';if(label)label.textContent='小屋名称（1–10 字）';
    this.renameInput.value=this.model.state.home.name;
    document.getElementById('rename-error').textContent='';this.renameDialog.hidden=false;this.renameInput.focus();
  }
  openRename(slot){
    if(!this.model.state.home.nest[slot])return;
    this.selected=null;this.drag=null;this.renameSlot=slot;
    const title=document.getElementById('rename-title'),label=document.getElementById('rename-label');
    if(title)title.textContent='给小猪起个名字';if(label)label.textContent='昵称（1–6 字）';
    this.renameInput.value=this.model.state.home.pigNames[slot];
    document.getElementById('rename-error').textContent='';this.renameDialog.hidden=false;this.renameInput.focus();
  }
  closeRename(){const slot=this.renameSlot;this.renameDialog.hidden=true;this.renameSlot=null;if(slot==='home')this.homeRename?.focus();else this.slots[slot]?.rename.focus();}
  confirmRename(){
    if(this.renameSlot==='home'){
      if(!this.model.renameHome(this.renameInput.value)){document.getElementById('rename-error').textContent='给小屋取个 1–10 字的名字吧';return false;}
      this.bubble.textContent=`欢迎来到「${this.model.state.home.name}」！`;
      this.closeRename();this.changed();return true;
    }
    if(!this.model.renamePig(this.renameSlot,this.renameInput.value)){document.getElementById('rename-error').textContent='给小猪取个 1–6 字的昵称吧';return false;}
    this.bubble.textContent=`${this.model.state.home.pigNames[this.renameSlot]}：这个名字我喜欢！`;
    this.closeRename();this.changed();return true;
  }
  shinyFeedback(events){
    if(!events.some(e=>e.shiny))return;
    this.floatCare(SHINY_MESSAGE,180,175);this.audio.play('jackpot');
  }
  acquisitionFeedback(events){
    for(const e of events){
      if(!['adopt','merge'].includes(e.kind))continue;
      const spec=MERGE_PIGS[e.level-1];
      this.sayCare(`${e.kind==='merge'?'合成进化！获得 ':'获得新伙伴：'}Lv.${e.level} ${spec.name}（¥${spec.ratePerMinute}/分）！${e.shiny?' '+SHINY_MESSAGE:''}`);
      this.audio.play(e.kind==='merge'?'merge':'oink');
    }
    this.shinyFeedback(events);
  }
  open(){if(!this.model.isHomeUnlocked)return;this.drawerOpen=false;this.residentClock=null;this.returnFocus=document.activeElement;this.model.accrueHome();this.model.checkHomeDiary();this.modal.hidden=false;this.render();this.lastFrame=-1;this.update(performance.now());document.getElementById(this.welcomeOpen?'home-welcome-claim':'home-close').focus();this.onChange();}
  close(){if(this.claiming)return;this.closeRename();this.clearCareInteraction();this.modal.hidden=true;this.selected=null;this.returnFocus?.focus();this.onChange();}
  toggleDrawer(tab){
    if(!this.model.state.tutorial.homeWelcomed)return;
    this.setBathMode(false);
    this.drawerOpen=!(this.drawerOpen&&this.tab===tab);this.tab=tab;if(this.drawerOpen&&!this.model.state.tutorial.homeVisited){this.model.markHomeVisited();this.onChange();}this.render();
  }
  collapseDrawer(focus=true){
    if(!this.drawerOpen)return;
    this.drawerOpen=false;this.render();if(focus)document.getElementById('tab-'+this.tab).focus();
  }
  changed(){this.render();this.lastFrame=-1;this.onChange();}
  syncResidents(){
    const specs=this.model.state.home.nest.map((level,index)=>({id:`pig-${index}-${level}`,kind:'pig',level,index})).filter(r=>r.level).slice(0,3);
    if(!specs.length)specs.push({id:'starter-pig',kind:'pig',level:1,index:0});
    specs.push({id:'hamster',kind:'hamster',level:0,index:3});
    this.residents=specs.map((spec,i)=>Object.assign(this.residents.find(r=>r.id===spec.id)||createResident(spec.id,spec.kind,spec.level,spec.kind==='hamster'?3:i),{slot:spec.index}));
  }
  pokeResident(r){
    if(!r)return false;
    r.state='play';r.elapsed=0;r.duration=duration(r,'play');r.heart=2.2;r.poked=true;
    const lines=r.kind==='hamster'?['老板，摸鱼被你发现啦！','吱！今天也有好好打工！','摸摸头，动力加倍！']:['哼唧～最喜欢你啦！','今天也要一起躺平呀！','摸摸头，烦恼飞走咯！'];
    const name=r.kind==='pig'? this.model.state.home.pigNames[r.slot] : '';
    this.bubble.textContent=(name?name+'：':'')+lines[this.pokeCount++%lines.length];this.status.textContent=this.bubble.textContent;
    this.audio.unlock();this.audio.play(r.kind==='pig'?'oink':'poke',r.kind);this.lastFrame=-1;this.update(performance.now());return true;
  }
  finishResidentDrag(cancelled=false){
    const d=this.residentDrag;if(!d)return;
    this.residentDrag=null;
    const result=endResidentDrag(d,this.model.state.home.equipped,cancelled);
    if(d.moved||cancelled)this.suppressBathClickUntil=performance.now()+700;
    if(this.room.hasPointerCapture?.(d.id))this.room.releasePointerCapture(d.id);
    if(result){this.sayCare(result.message);this.audio.play(d.resident.kind==='pig'?'oink':'poke',d.resident.kind);if(result.slot==='decor')this.careEffects.push({type:'sparkle',x:d.resident.x,y:d.resident.y-25,age:0});}
    this.lastFrame=-1;
  }
  tapRoom(e){
    this.syncResidents();const {x,y}=this.roomPoint(e);
    if(this.parcelAt(x,y)&&performance.now()>=this.suppressBathClickUntil){this.openParcel();return;}
    const poop=this.poopAt(x,y);
    if(poop){this.scoopCare(poop.id);return;}
    if(performance.now()<this.suppressBathClickUntil){this.suppressBathClickUntil=0;return;}
    if(this.bathMode){this.scrubAt(x,y);this.collapseDrawer(false);return;}
    const resident=[...this.residents].sort((a,b)=>b.y-a.y).find(r=>Math.hypot((r.drawX??r.x)-x,(r.drawY??r.y)-y)<25);
    if(resident)this.pokeResident(resident);
    this.collapseDrawer(false);
  }
  parcelAt(x,y){return this.model.state.home.parcel.ready&&Math.abs(x-68)<=34&&Math.abs(y-350)<=36;}
  openParcel(){
    if(!this.model.state.tutorial.homeWelcomed)return null;
    this.audio.unlock();const reward=this.model.openParcel();if(!reward)return null;
    this.audio.play('jackpot');this.floatCare(reward.note,90,320);
    this.sayCare(`拆开门口快递：${reward.title}，${reward.note}`);
    if(['coins','rent'].includes(reward.kind))this.onCoins?.(reward.amount,this.parcel);
    this.changed();if(document.activeElement===this.parcel)document.getElementById('home-close').focus();return reward;
  }
  claimHomeDiary(){
    if(!this.model.state.tutorial.homeWelcomed)return null;
    this.audio.unlock();const reward=this.model.claimHomeDiary();if(!reward)return null;
    this.audio.play('coin');this.floatCare(`私房钱 +¥${reward.coins}`,180,180);
    this.sayCare(`小猪的私房钱到账 +¥${reward.coins}`);this.onCoins?.(reward.coins,document.getElementById('home-diary-claim'));
    this.changed();if(document.activeElement===document.getElementById('home-diary-claim'))document.getElementById('home-close').focus();return reward;
  }
  renderSurprises(){
    const s=this.model.state,pending=s.home.diary.pending;
    this.parcel.hidden=!s.tutorial.homeWelcomed||!s.home.parcel.ready;
    this.diary.hidden=!s.tutorial.homeWelcomed||!pending;
    if(pending){
      document.getElementById('home-diary-text').textContent=pending.text;
      document.getElementById('home-diary-claim').textContent=`收下私房钱 +¥${pending.coins.toLocaleString('zh-CN')}`;
    }
  }
  roomPoint(e){const r=this.room.getBoundingClientRect();return {x:(e.clientX-r.left)*360/r.width,y:(e.clientY-r.top)*450/r.height};}
  poopAt(x,y){return this.model.state.home.care.poops.find(p=>Math.hypot(p.x-x,p.y-y)<=28);}
  sayCare(message){this.bubble.textContent=message;this.status.textContent=message;}
  setBathMode(active){
    this.finishResidentDrag(true);this.bathMode=active;this.bath.setAttribute('aria-pressed',String(active));this.room.classList.toggle('bath-mode',active);
    if(!active){const id=this.roomPointer;this.roomPointer=null;this.gestureScrubbed=false;if(id!==null&&this.room.hasPointerCapture?.(id))this.room.releasePointerCapture(id);}
  }
  toggleBath(){
    this.audio.unlock();this.setBathMode(!this.bathMode);
    if(this.bathMode){this.finishSnack();this.collapseDrawer(false);this.audio.play('oink');this.audio.play('bubble');this.sayCare('泡进泡泡大浴缸啦！点一点或搓一搓小猪！');}
    else this.sayCare('泡泡先休息，随时再来洗香香。');
    this.changed();
  }
  floatCare(text,x,y){this.floatTexts.push({text,x,y,age:0});this.floatTexts=this.floatTexts.slice(-10);}
  rewardCare(res,button,text,x,y){
    if(!res.reward)return;
    this.floatCare(`+¥${res.reward} ${text}`,x,y);this.onCoins?.(res.reward,button);
  }
  scoopCare(id=null){
    this.audio.unlock();this.collapseDrawer(false);const res=this.model.scoopPoop(id);
    if(!res.ok){this.sayCare('地板亮晶晶的，一颗便便也没有啦！');this.changed();return res;}
    this.audio.play('scoop');this.careEffects.push({type:'broomSweep',x:res.x,y:res.y,age:0});
    this.careEffects=this.careEffects.slice(-16);
    this.rewardCare(res,this.scoop,'铲屎奖励',res.x,res.y-20);
    this.sayCare(res.happy?'地板干净啦！大家好开心，房租 ×1.3！':'轻轻一扫，小屋又干净了一点！');this.changed();return res;
  }
  scrubAt(x,y,now=performance.now()){
    if(!this.bathMode||now-this.lastScrub<180)return false;
    this.syncResidents();const r=[...this.residents].reverse().find(r=>Math.hypot((r.drawX??r.x)-x,(r.drawY??r.y)-y)<38);
    if(!r)return false;
    this.lastScrub=now;this.audio.unlock();const res=this.model.batheResidents(24);
    r.state='play';r.elapsed=0;r.duration=duration(r,'play');r.heart=2;r.poked=true;
    this.audio.play('bubble');
    for(let i=0;i<7;i++)this.bubbles.push({x:x+Math.cos(i*2.4)*18,y:y-8+Math.sin(i*2.4)*13,r:3+(i%4)*1.6,age:0,life:1.2+(i%3)*.22,drift:Math.sin(i+this.pokeCount)*8});
    this.bubbles=this.bubbles.slice(-56);
    if(res.sparkling){
      this.careEffects.push({type:'sparkle',x:r.x,y:r.y-10,age:0});this.careEffects=this.careEffects.slice(-16);
      this.floatCare('亮晶晶 ',r.x,r.y-36);this.sayCare('洗得香喷喷亮晶晶！');
      this.rewardCare(res,this.bath,'亮晶晶小费',r.x,r.y-58);
      // Keep bubble mode available for gentle play even at full cleanliness.
    }
    this.changed();return true;
  }
  feedCare(){
    this.audio.unlock();this.setBathMode(false);this.collapseDrawer(false);this.syncResidents();
    const kinds=['apple','melon','tea'],kind=kinds[this.snackIndex++%3],x=175+(this.snackIndex%3)*16,y=345;
    const res=this.model.feedResidents(kind);
    this.activeSnack={kind,x,y,age:0};this.audio.play('eat');
    this.residents.forEach((r,i)=>{
      r.state='walk';r.elapsed=0;r.duration=.65;r.from={x:r.x,y:r.y};
      r.target={x:x+Math.cos(i*2.4)*24,y:y+Math.sin(i*2.4)*20};r.nextState='play';r.heart=2.4;r.poked=false;
    });
    const lines={apple:'咔嚓咔嚓！红苹果真甜！',melon:'咔嚓咔嚓！西瓜甜到心里啦！',tea:'吨吨吨！珍珠奶茶续命成功！'};
    this.sayCare(res.before>=95?'小肚子圆滚滚啦，不过还是好开心！':lines[kind]);
    this.floatCare(kind==='tea'?'吨吨!':'咔嚓!',x,y-25);this.rewardCare(res,this.feed,'开心回礼',x,y-48);this.changed();return res;
  }
  finishSnack(){
    if(!this.activeSnack)return;
    this.activeSnack=null;
    for(const r of this.residents){r.state='play';r.elapsed=0;r.duration=duration(r,'play');r.heart=1.4;}
  }
  advanceCare(dt,reduced=false){
    for(const list of [this.bubbles,this.careEffects,this.floatTexts])for(const e of list)e.age+=dt;
    this.bubbles=this.bubbles.filter(e=>e.age<e.life);this.careEffects=this.careEffects.filter(e=>e.age<.85);this.floatTexts=this.floatTexts.filter(e=>e.age<1.5);
    if(this.activeSnack){
      this.activeSnack.age+=dt;
      for(const r of this.residents){
        if(reduced){r.x=r.target?.x??r.x;r.y=r.target?.y??r.y;}
        else if(r.state==='walk')advanceResident(r,dt);
        if(this.activeSnack.age>=.65){r.state='play';r.elapsed=this.activeSnack.age-.65;r.heart=2;}
      }
      if(this.activeSnack.age>=2.4)this.finishSnack();
    }
  }
  clearCareInteraction(){
    this.setBathMode(false);this.finishSnack();this.bubbles=[];this.careEffects=[];this.floatTexts=[];this.lastScrub=-Infinity;this.suppressBathClickUntil=0;
  }
  renderCare(){
    const $=id=>document.getElementById(id),c=this.model.state.home.care;
    $('home-clean').innerHTML=iconSVG('tub')+` ${Math.round(c.clean)}%`;$('home-clean').setAttribute('aria-label',`清洁度 ${Math.round(c.clean)}%`);
    $('home-hunger').innerHTML=iconSVG('apple')+` ${Math.round(c.hunger)}%`;$('home-hunger').setAttribute('aria-label',`饱腹度 ${Math.round(c.hunger)}%`);
    $('home-happy').hidden=!this.model.isHomeHappy;$('home-happy').setAttribute('aria-label','开心加成：房租乘以 1.3');
    const badge=$('care-poop-badge');badge.textContent=String(c.poops.length);badge.hidden=!c.poops.length;
    this.scoop.setAttribute('aria-label',`铲掉一颗便便，地板剩余 ${c.poops.length} 颗`);
  }
  select(index){
    const level=this.model.state.home.nest[index];
    if(this.selected===null){if(level){this.selected=index;this.status.textContent='再点一只同级猪';this.render();}return;}
    if(this.selected===index){this.selected=null;this.render();return;}
    this.merge(this.selected,index);
  }
  merge(from,to){
    this.audio.unlock();const events=this.model.mergePigs(from,to);this.selected=null;
    if(events.length){this.flash={slot:to,until:performance.now()+800};this.onEvents(events);this.acquisitionFeedback(events);}
    else this.status.textContent='需同级 · 最高 Lv.8';
    this.changed();
  }
  async collect(double){
    if(this.claiming)return;
    this.model.accrueHome();if(this.model.homeClaimable<1)return;
    this.audio.unlock();this.claiming=true;if(double)this.audio.setPaused?.(true);this.renderBank();
    try{
      if(double&&!await this.iaa.showRewardedAd()){this.status.textContent='未完成视频，金币还在储蓄罐里。';return;}
      if(double)await this.audio.setPaused?.(false);
      const amount=this.model.claimHome(double?2:1);
      this.status.textContent=amount?`已收下 ¥${amount.toLocaleString('zh-CN')}${double?'，双倍到账！':'，房租稳了！'}`:'储蓄罐正在努力攒钱。';
      if(amount){this.audio.play('coin');this.onCoins(amount,this.claim);}
      this.onChange();
    }catch{this.status.textContent='视频暂时不可用，金币仍在罐里。';}
    finally{this.claiming=false;if(double)this.audio.setPaused?.(false);this.changed();}
  }
  renderBank(){
    const $=id=>document.getElementById(id),h=this.model.state.home,amount=this.model.homeClaimable;
    $('home-bank').innerHTML=`${iconSVG('coin')} ¥${amount.toLocaleString('zh-CN')}`;
    $('home-rate').textContent=`¥${number(this.model.homeRatePerMinute)}/分 · ${h.bankSeconds>=HOME_CAP_SECONDS?'已满':'8小时上限'}`;
    this.claim.disabled=this.claiming||!amount;this.double.disabled=this.claiming||!amount;
    this.double.textContent=this.claiming?'领取中…':'视频 ×2';
    this.double.setAttribute('aria-label','看激励视频，双倍领取房租储蓄罐金币');
    this.renderCare();this.renderSurprises();
  }
  render(){
    const $=id=>document.getElementById(id),s=this.model.state,h=s.home;
    this.guideStep=s.tutorial.homeGuideStep;
    const welcoming=!s.tutorial.homeWelcomed,guiding=!welcoming&&!s.tutorial.homeVisited;
    this.welcome.hidden=!welcoming;
    // Keep the welcome card as the only keyboard/pointer interaction surface.
    for(const child of this.card.children)child.inert=welcoming&&child!==this.welcome;
    $('home-guide').hidden=!guiding;
    $('home-care-dock').classList.toggle('guide-pulse',guiding&&this.guideStep===0);
    for(const tab of ['nest','shop'])$('tab-'+tab).classList.toggle('guide-pulse',guiding&&this.guideStep===1);
    $('home-guide-text').textContent=this.guideStep===0?'新手引导 1/2：点右侧洗澡/铲屎/喂食，开心房租 ×1.3！':'新手引导 2/2：点下方「猪窝」领养合成、「装修」买家具永久加砸猪金币！';
    $('home-guide-next').textContent=this.guideStep===0?'下一步':'知道了!';
    this.card.classList.toggle('drawer-open',this.drawerOpen);
    this.drawer.classList.toggle('shop-drawer',this.tab==='shop');
    this.drawer.setAttribute('aria-hidden',String(!this.drawerOpen));this.drawer.inert=welcoming||!this.drawerOpen;
    $('nest-panel').hidden=this.tab!=='nest';
    $('shop-panel').hidden=this.tab!=='shop';
    this.shop.hidden=this.tab!=='shop';
    for(const tab of ['nest','shop']){
      const active=this.drawerOpen&&this.tab===tab;
      $('tab-'+tab).setAttribute('aria-expanded',String(active));$('tab-'+tab).setAttribute('aria-pressed',String(active));$('tab-'+tab).classList.toggle('selected',active);
    }
    if(this.homeTitle)this.homeTitle.textContent=h.name;
    $('home-wallet').innerHTML=`${iconSVG('coin')}钱包 ¥${Math.floor(s.wallet).toLocaleString('zh-CN')}`;
    $('home-bonus').textContent=`¥${number(this.model.homeRatePerMinute)}/分 · 砸猪 +${number(this.model.homeBonus*100)}%`;
    this.themeButtons.forEach(({button,theme})=>{const active=theme.id===this.themeId,open=this.model.isThemeUnlocked(theme.id);button.classList.toggle('selected',active);button.classList.toggle('locked',!open);button.innerHTML=open?theme.shortName:`${iconSVG('lock','lock-icon')} ${theme.shortName}`;button.setAttribute('aria-pressed',String(active));});
    const theme=HOME_THEMES.find(t=>t.id===this.themeId),progress=this.model.setProgress(this.themeId);
    const unlocked=this.model.isThemeUnlocked(theme.id);
    $('home-set-progress').textContent=`${theme.name} ${progress.owned}/${progress.total} · 齐套房租 +${number((theme.rentMultiplier-1)*100)}% / 砸猪 +${number(theme.smashBonus*100)}%${unlocked?'':` · 第${theme.unlockStage}关解锁`}`;
    $('home-set-progress').setAttribute('aria-label',`${$('home-set-progress').textContent}，${progress.complete?'羁绊已生效':'集齐解锁'}，${theme.note}`);
    $('home-bonds').textContent=`总加成：房租 ×${number(this.model.homeRentMultiplier)} · 砸猪 +${number(this.model.homeSetBonus*100)}%`;
    this.adopt.innerHTML=`${iconSVG('coin')}领养奶猪 ¥${this.model.adoptionCost.toLocaleString('zh-CN')}`;this.adopt.disabled=!h.nest.includes(0)||s.wallet<this.model.adoptionCost;
    this.slots.forEach(({button,label,rename},i)=>{
      const lv=h.nest[i],name=h.pigNames[i]||PIG_LABELS[lv-1],rate=(MERGE_PIGS[lv-1]?.ratePerMinute||0)*(h.shiny[i]?1.5:1);
      button.classList.toggle('selected',this.selected===i);button.setAttribute('aria-pressed',String(this.selected===i));
      button.setAttribute('aria-label',`${i+1}号草垫，${lv?`Lv.${lv} ${h.pigNames[i]||MERGE_PIGS[lv-1].name}${h.shiny[i]?'，闪光限定':''}，每分钟${rate}元`:'空位'}`);
      label.textContent=lv?`${h.shiny[i]?'闪光 ':''}Lv.${lv} ${name}\n¥${rate}/分`:'+ 空位';
      rename.hidden=!lv;rename.setAttribute('aria-label',`给${name||'小猪'}改名`);
    });
    this.cards.forEach(({button,label,spec})=>{
      const owned=h.ownedItems.includes(spec.id),equipped=h.equipped[spec.slot]===spec.id,locked=!owned&&!unlocked;
      button.hidden=spec.themeId!==this.themeId;button.disabled=!owned&&(!unlocked||s.wallet<spec.price);
      button.classList.toggle('owned',owned);button.classList.toggle('equipped',equipped);button.classList.toggle('locked',locked);
      const state=equipped?'已装':owned?'换上':locked?`${iconSVG('lock','lock-icon')}第${theme.unlockStage}关解锁`:'购买';
      const plainState=equipped?'已装':owned?'换上':locked?`第${theme.unlockStage}关解锁`:'购买';
      label.innerHTML=`${spec.name}\n${iconSVG('coin')}¥${spec.price.toLocaleString('zh-CN')} · +¥${number(spec.ratePerMinute)}/分\n${state}`;
      button.setAttribute('aria-label',`${spec.name}，${SLOT_NAMES[spec.slot]}，${plainState}${equipped?'，点击卸下':owned?'，已拥有':''}，${owned?'':`价格${spec.price}元，`}每分钟加${spec.ratePerMinute}元，${spec.note}`);
      button.setAttribute('aria-pressed',String(equipped));
    });
    this.renderBank();
  }
  drawRoom(t,boilFrame=0){
    const c=this.room.getContext('2d');this.syncResidents();
    // Never resize on drawer transitions: the upper half remains in the same place.
    if(this.room.width!==360)this.room.width=360;if(this.room.height!==450)this.room.height=450;
    drawRoomShell(c,this.model);
    if(this.model.setProgress('mansion').complete){
      doodle.frame(0);
      for(let i=0;i<7;i++)star(c,40+(i*47)%285,45+(i*53+t*5)%260,3.5,P.gold,'#a8874c',1200+i);
    }
    doodle.frame(boilFrame);
    if(this.model.state.home.parcel.ready)drawParcelBox(c,68,356,t,2500);
    for(const p of this.model.state.home.care.poops)drawPoop(c,p.x,p.y,t,1500+p.id*17);
    if(this.activeSnack){const s=this.activeSnack;drawSnack(c,s.kind,s.x,s.y,Math.max(0,(s.age-.65)/1.75),1550);}
    if(this.bathMode){
      drawBathtubBack(c,180,344,t);
      const list=this.residents,n=list.length;
      list.forEach((r,i)=>{
        const bx=180+(i-(n-1)/2)*Math.min(44,128/Math.max(1,n-1||1)),by=326+Math.sin(t*3+i)*2.5;
        const ox=r.x,oy=r.y;r.x=bx;r.y=by;
        this.drawResident(c,r,t);
        drawBathTowel(c,bx,by-30);
        r.x=ox;r.y=oy;r.drawX=bx;r.drawY=by;
      });
      drawBathtubFront(c,180,344,t);
    }else{
      for(const r of [...this.residents].sort((a,b)=>Number(a.dragging)-Number(b.dragging)||a.y-b.y))this.drawResident(c,r,t);
    }
    doodle.frame(0);
    this.drawCareEffects(c);
  }
  drawCareEffects(c){
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const b of this.bubbles)drawBathBubble(c,b.x+(reduced?0:Math.sin(b.age*3)*b.drift),b.y-(reduced?0:b.age*28),b.r,1-b.age/b.life);
    for(const e of this.careEffects){
      if(e.type==='broomSweep')drawBroomSweep(c,e.x,e.y,reduced?.5:e.age/.85);
      else{c.save();c.globalAlpha=1-e.age/.85;for(let i=0;i<6;i++){const a=i*1.05,d=20+(reduced?0:e.age*25);star(c,e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,4,P.gold,P.ink,1680+i);}c.restore();}
    }
    for(const f of this.floatTexts){c.save();c.globalAlpha=Math.min(1,(1.5-f.age)*2);txt(c,f.text,Math.max(75,Math.min(260,f.x)),f.y-(reduced?0:f.age*22),13,'#71501c',-.03,1690,'center');c.restore();}
    if(this.activeSnack?.age>=.65){
      const s=this.activeSnack;for(let i=0;i<5;i++){const p=reduced?.3:(s.age*2+i*.2)%1;blob(c,s.x+Math.cos(i*2.1)*(9+p*15),s.y-8-p*16,1.6,1.2,i%2?P.gold:P.pink,null,1700+i,'oval',0);}
    }
  }
  drawResident(c,r,t){
    const sleeping=r.state==='sleep',resting=r.state!=='walk',playing=r.state==='play';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const breath=resting&&!reduced?Math.sin(t*1.7+r.index)*.018:0;
    const jump=playing&&!reduced?(r.poked&&r.elapsed<.7?Math.sin(Math.PI*r.elapsed/.7)*15:Math.abs(Math.sin(r.elapsed*(this.activeSnack?13:4)))*(this.activeSnack?2:5)):0;
    if(r.dragging){c.save();c.globalAlpha=.18;blob(c,r.x,r.y+13,24,7,P.ink,null,1800,'oval',0);c.restore();}
    const x=r.x,y=r.y-jump-(r.dragging?12:0);r.drawX=x;r.drawY=y;
    const eyesClosed=sleeping||(r.state==='idle'&&r.elapsed%3.2<.22);
    c.save();c.translate(x,y);if(r.dragging){c.scale(1.12,1.12);for(const dx of [-12,12])line(c,dx,12,dx+Math.sin(t*22+dx)*5,22,P.ink,2,1801+dx);}
    c.scale(1+breath,(sleeping?.82:r.state==='idle'?.94:1)-breath);
    if(sleeping)c.rotate(-.07);
    if(r.kind==='pig')drawMergePig(c,r.level,0,0,17,resting?0:t*.6,r.index+20,{resting,eyesClosed,shiny:this.model.state.home.shiny[r.slot]});
    else{c.scale(.78,.78);c.translate(0,23);doodle.drawHamster(c,{x:0,y:0,z:-1.4},{resting,eyesClosed});}
    c.restore();
    if(r.id==='starter-pig')txt(c,'Lv.1 呆萌粉奶猪',x,y+26,10,P.soft,0,1435,'center');
    else if(r.kind==='pig')txt(c,this.model.state.home.pigNames[r.slot]||PIG_LABELS[r.level-1],x,y+27,11,'#70553d',0,1435+r.slot,'center');
    const clean=this.model.state.home.care.clean;
    if(clean<85)drawDirtMarks(c,x,y,r.index+1600,Math.min(1,(85-clean)/40),t);
    // Effects use steady charcoal strokes; only their opacity/position changes.
    doodle.frame(0);
    if(sleeping){
      for(let i=0;i<3;i++){
        const phase=(r.elapsed*.35+i*.33)%1;c.save();c.globalAlpha=(1-phase)*.55;
        txt(c,i===2?'Z':'z',x+12+phase*15,y-25-phase*22,9+i*2,P.soft,-.08,1400+i,'center');c.restore();
      }
    }else if(r.furniture==='decor'){for(let i=0;i<3;i++)star(c,x-20+i*20,y-31-Math.sin(t*2+i)*3,4,P.gold,P.ink,1780+i);}
    else if(r.heart>0)heart(c,x+9,y-30-(2.2-r.heart)*8,7,P.pink,1410+r.index);
    if(playing&&r.furniture==='major'){txt(c,'♪',x-20,y-32,17,P.soft,0,1784,'center');}
    else if(playing&&!r.heart){txt(c,'♪',x+13,y-33+Math.sin(r.elapsed*2)*3,17,P.soft,-.12,1420,'center');}
    else if(r.state==='idle'&&r.elapsed>2&&r.elapsed<3.8)txt(c,'…',x+18,y-28,12,P.soft,0,1430,'center');
  }
  update(now){
    if(!this.isOpen)return;
    this.model.accrueHome();this.renderBank();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animating=this.residentDrag||this.activeSnack||this.bubbles.length||this.careEffects.length||this.floatTexts.length;
    const frame=reduced&&!animating?0:Math.floor(now/(animating&&!reduced?33.33:142.86));if(frame===this.lastFrame)return;this.lastFrame=frame;
    this.syncResidents();const dt=this.residentClock===null?0:Math.min(1,Math.max(0,(now-this.residentClock)/1000));this.residentClock=now;
    if(!reduced&&!this.activeSnack&&!this.bathMode)this.residents.forEach(r=>advanceResident(r,dt));
    this.advanceCare(dt,reduced);
    const boilFrame=reduced?0:Math.floor(now/280)%3,t=reduced?0:now/1000;
    this.drawRoom(t,boilFrame);
    this.slots.forEach(({canvas},i)=>{const c=canvas.getContext('2d');c.clearRect(0,0,100,86);doodle.frame(0);blob(c,50,65,44,15,'#d6ce9d',P.ink,500+i,'oval',1.6);for(let j=0;j<7;j++)line(c,17+j*10,65,23+j*10,59,P.soft,.7,510+j+i);doodle.frame(boilFrame);drawMergePig(c,this.model.state.home.nest[i],50,40,19,t,i+30,{shiny:this.model.state.home.shiny[i]});if(this.flash?.slot===i&&now<this.flash.until)for(let k=0;k<5;k++)star(c,50+Math.cos(t*5+k*1.26)*36,35+Math.sin(t*5+k*1.26)*24,5,P.gold,P.ink,520+k);});
    doodle.frame(0);
  }
  reset(){if(this.claiming)return;this.closeRename();this.clearCareInteraction();this.snackIndex=0;this.modal.hidden=true;this.drawerOpen=false;this.themeId=HOME_THEMES[0].id;this.selected=null;this.flash=null;this.drag=null;this.residents=[];this.residentClock=null;this.pokeCount=0;this.bubble.textContent='戳一戳，或抱到家具上';this.status.textContent='点两只同级猪合成';this.changed();}
}
