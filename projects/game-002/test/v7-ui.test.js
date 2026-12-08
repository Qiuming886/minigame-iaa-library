import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/model.js';
import { HomeView, createResident, advanceResident } from '../src/homeView.js';
import { drawRoomShell, drawFurniture } from '../src/homeArt.js';
import { doodle } from '../src/doodleStage.js';
import { EventView } from '../src/eventView.js';
import { FURNITURE, HOME_THEMES } from '../src/config.js';

function context(){
  const calls=[],state={calls,depth:0,erased:0,mode:'source-over'};
  return new Proxy(state,{get(o,k){
    if(k in o)return o[k];
    if(k==='save')return ()=>{o.depth++;calls.push([k]);};
    if(k==='restore')return ()=>{assert.ok(o.depth>0);o.depth--;calls.push([k]);};
    if(k==='getImageData')return ()=>{const data=new Uint8ClampedArray(280*116*4);for(let i=3;i<data.length;i+=4)data[i]=i/data.length<o.erased?0:255;return {data};};
    return (...args)=>{for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),`${String(k)} received invalid coordinate`);calls.push([k,...args]);};
  },set(o,k,v){o[k]=v;return true;}});
}
class Element {
  // Match DOM textContent when a price label gains decorative inline SVG.
  set innerHTML(value){this.markup=value;this.textContent=value.replace(/<[^>]*>/g,'');}
  get innerHTML(){return this.markup;}

  constructor(id='',tag='div'){
    this.id=id;this.tagName=tag;this.hidden=false;this.disabled=false;this.inert=false;this.children=[];this.listeners={};this.attributes={};this.style={};this.ctx=context();this.width=360;this.height=204;
    this.rect={left:0,top:0,width:360,height:470};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)};
  }
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  async dispatch(type,extra={}){if(type==='click'&&(this.disabled||this.hidden))return;for(const fn of this.listeners[type]||[])await fn({target:this,button:0,pointerId:1,clientX:10,clientY:10,preventDefault(){},stopPropagation(){},...extra});}
  setAttribute(k,v){this.attributes[k]=v;}
  append(...items){this.children.push(...items);}
  getBoundingClientRect(){return {...this.rect,right:this.rect.left+this.rect.width,bottom:this.rect.top+this.rect.height};}
  getContext(){return this.ctx;}
  focus(){document.activeElement=this;}
  setPointerCapture(){}
}
function setup(t){
  t.mock.method(Date,'now',()=>1000);
  const elements=new Map();globalThis.document={activeElement:null,getElementById(id){if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);},createElement:tag=>new Element('',tag)};
  globalThis.window={devicePixelRatio:1};globalThis.matchMedia=()=>({matches:false});
  const g=new GameModel(null,()=>.5,1000);g.state.wallet=5000;g.state.maxStage=2;g.state.tutorial.homeWelcomed=true;g.markHomeVisited();
  const $=id=>document.getElementById(id),events=[],audio={unlock(){},play(kind){this.last=kind;}};let saved=0,coins=0;
  const options={audio,iaa:{showRewardedAd:async()=>true},onEvents:e=>events.push(...e),onChange:()=>saved++,onCoins:a=>{coins+=a;}};
  return {g,$,events,audio,options,get saved(){return saved;},get coins(){return coins;}};
}

test('eight nest buttons support sequential tap merge and pointer drag merge, with max-level rejection feedback',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.home.nest=[1,1,2,2,8,8,0,0];home.open();
  assert.equal(home.slots.length,8);await home.slots[0].button.dispatch('click');assert.equal(home.selected,0);
  await home.slots[1].button.dispatch('click');assert.deepEqual(f.g.state.home.nest,[0,2,2,2,8,8,0,0]);assert.equal(f.audio.last,'merge');assert.ok(home.flash);
  home.slots.forEach((slot,i)=>{slot.button.rect={left:i*50,top:0,width:45,height:60};});
  const from=home.slots[2].button;await from.dispatch('pointerdown',{clientX:110,clientY:10});await from.dispatch('pointermove',{clientX:160,clientY:10});await from.dispatch('pointerup',{clientX:160,clientY:10});
  assert.deepEqual(f.g.state.home.nest,[0,2,0,3,8,8,0,0]);await from.dispatch('click');assert.equal(home.selected,null,'synthetic click after drag must not select again');
  await home.slots[4].button.dispatch('click');await home.slots[5].button.dispatch('click');assert.match(f.$('home-status').textContent,/Lv.8/);assert.deepEqual(f.g.state.home.nest,[0,2,0,3,8,8,0,0]);
  home.update(2000);for(const slot of home.slots)assert.equal(slot.canvas.ctx.depth,0);
});

test('shop tab buys visible furniture immediately, updates wallet and marks the active item and updates equipment',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);home.open();await f.$('tab-shop').dispatch('click');
  assert.equal(f.$('nest-panel').hidden,true);assert.equal(f.$('furniture-grid').hidden,false);assert.equal(f.$('tab-shop').attributes['aria-expanded'],'true');
  await home.cards[0].button.dispatch('click');assert.equal(f.g.state.wallet,4650);assert.ok(f.g.state.home.ownedItems.includes('forest-wall'));assert.equal(home.cards[0].button.disabled,false);
  assert.match(home.cards[0].label.textContent,/\n已装$/);assert.match(f.$('home-wallet').textContent,/4,650/);home.update(2000);assert.equal(home.room.ctx.depth,0);
  for(const card of home.cards)assert.equal(card.canvas.ctx.depth,0);assert.ok(f.saved>0);
});

test('room renders six furniture and all five pig tiers with finite coordinates and balanced Canvas state at 7fps',t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.home.nest=[1,2,3,4,5,0,0,0];f.g.state.home.ownedItems=FURNITURE.map(x=>x.id);for(const item of FURNITURE)f.g.state.home.equipped[item.slot]=item.id;home.open();home.update(1100);
  const commands=home.room.ctx.calls.length;home.update(1101);assert.equal(home.room.ctx.calls.length,commands,'no redundant draw between boil frames');
  home.update(1200);assert.ok(home.room.ctx.calls.length>commands);assert.equal(home.room.ctx.depth,0);
  assert.equal(home.residents.filter(r=>r.kind==='pig').length,3);
  f.g.state.home.nest=[4,5,0,0,0,0,0,0];home.drawRoom(2,0);assert.ok(home.room.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='财'));
  for(const slot of home.slots)assert.equal(slot.canvas.ctx.depth,0);
});

test('drawer opens collapsed, toggles either label, switches tabs in place and collapses on room, close, Escape or reopen',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);home.open();
  assert.equal(home.drawerOpen,false);assert.equal(home.drawer.inert,true);assert.equal(home.drawer.attributes['aria-hidden'],'true');assert.equal(f.$('tab-nest').attributes['aria-expanded'],'false');
  assert.equal(f.$('home-card').classes.has('drawer-open'),false);assert.equal(home.room.width,360);assert.equal(home.room.height,450);
  await f.$('tab-nest').dispatch('click');assert.equal(home.drawerOpen,true);assert.equal(home.drawer.inert,false);assert.equal(f.$('nest-panel').hidden,false);assert.equal(f.$('shop-panel').hidden,true);
  await f.$('tab-shop').dispatch('click');assert.equal(home.drawerOpen,true);assert.equal(f.$('nest-panel').hidden,true);assert.equal(f.$('shop-panel').hidden,false);
  await f.$('tab-shop').dispatch('click');assert.equal(home.drawerOpen,false);
  await f.$('tab-shop').dispatch('click');await home.room.dispatch('click');assert.equal(home.drawerOpen,false);
  await f.$('tab-nest').dispatch('click');await f.$('drawer-close').dispatch('click');assert.equal(home.drawerOpen,false);assert.equal(document.activeElement,f.$('tab-nest'));
  await f.$('tab-shop').dispatch('click');await home.drawer.dispatch('keydown',{key:'Escape'});assert.equal(home.drawerOpen,false);assert.equal(home.isOpen,true);
  await f.$('tab-shop').dispatch('click');await home.room.dispatch('keydown',{key:'Enter'});assert.equal(home.drawerOpen,false);
  await f.$('tab-nest').dispatch('click');home.close();home.open();assert.equal(home.drawerOpen,false);assert.equal(home.room.height,450);
});

test('six shop sublabels show six items, prices, slots, 6/6 progress and allow owned cross-theme re-equips',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.wallet=1e6;f.g.state.stage=5;home.open();await f.$('tab-shop').dispatch('click');
  assert.equal(home.themeButtons.length,6);assert.equal(home.cards.filter(c=>!c.button.hidden).length,6);
  assert.equal(home.cards[0].label.textContent,'奶油碎花墙纸\n¥350 · +¥1/分\n购买');assert.match(home.cards[0].button.attributes['aria-label'],/墙纸.*价格350元.*每分钟加1元/);
  for(const {button} of home.cards.filter(c=>!c.button.hidden))await button.dispatch('click');
  assert.equal(f.$('home-set-progress').textContent,'奶油森林 6/6 · 齐套房租 +25% / 砸猪 +0%');assert.match(f.$('home-set-progress').attributes['aria-label'],/羁绊已生效/);assert.equal(f.$('home-bonds').textContent,'总加成：房租 ×1.25 · 砸猪 +0%');
  await home.themeButtons[1].button.dispatch('click');assert.equal(home.cards.filter(c=>!c.button.hidden).length,6);assert.equal(home.cards[0].button.hidden,true);
  await home.cards[6].button.dispatch('click');assert.equal(f.g.state.home.equipped.wall,'cat-wall');
  await home.themeButtons[0].button.dispatch('click');assert.equal(home.cards[0].button.disabled,false);assert.match(home.cards[0].label.textContent,/\n换上$/);
  const wallet=f.g.state.wallet;await home.cards[0].button.dispatch('click');assert.equal(f.g.state.wallet,wallet);assert.equal(f.g.state.home.equipped.wall,'forest-wall');assert.equal(home.cards[0].button.disabled,false);assert.match(home.cards[0].label.textContent,/\n已装$/);
  for(const themeButton of home.themeButtons)await themeButton.button.dispatch('click');assert.equal(home.themeId,'abstract');assert.equal(home.cards.filter(c=>!c.button.hidden).length,6);
  assert.equal(f.$('home-card').classes.has('drawer-open'),true);
});

test('every theme and all 36 local furniture draw finite, distinct steady lines across boil frames',t=>{
  const f=setup(t),g=f.g,c=context(),signatures=new Set();
  for(const item of FURNITURE){
    doodle.frame(2);drawFurniture(c,item.id,55,64,.68);assert.equal(c.depth,0);const first=JSON.stringify(c.calls);signatures.add(first);c.calls.length=0;
    doodle.frame(1);drawFurniture(c,item.id,55,64,.68);assert.equal(JSON.stringify(c.calls),first,`${item.id} must not boil`);c.calls.length=0;
  }
  assert.equal(signatures.size,36);
  for(const theme of HOME_THEMES){
    g.state.home.ownedItems=FURNITURE.filter(f=>f.themeId===theme.id).map(f=>f.id);for(const item of FURNITURE.filter(f=>f.themeId===theme.id))g.state.home.equipped[item.slot]=item.id;
    doodle.frame(2);drawRoomShell(c,g);const first=JSON.stringify(c.calls);assert.equal(c.depth,0);c.calls.length=0;
    doodle.frame(1);drawRoomShell(c,g);assert.equal(JSON.stringify(c.calls),first,`${theme.id} walls/floors/window/furniture stay still`);c.calls.length=0;
  }
});

test('forest bond repairs every crack and mansion bond adds drawn stars while reduced motion freezes living residents',t=>{
  const f=setup(t),home=new HomeView(f.g,f.options),c=home.room.ctx;
  f.g.state.home.nest=[1,2,3,4,5,0,0,0];home.open();home.drawRoom(1,0);const initial=JSON.stringify(c.calls);c.calls.length=0;
  f.g.state.wallet=1e6;f.g.state.stage=5;for(const item of FURNITURE)f.g.buyFurniture(item.id,1000);
  home.drawRoom(2,1);assert.notEqual(JSON.stringify(c.calls),initial);assert.equal(c.depth,0);c.calls.length=0;
  globalThis.matchMedia=()=>({matches:true});home.lastFrame=-1;home.update(2000);const length=c.calls.length;home.update(5000);assert.equal(c.calls.length,length);
  // The three known crack seeds disappear as soon as the forest collection is complete.
  const shell=context();drawRoomShell(shell,f.g);const repaired=JSON.stringify(shell.calls);f.g.state.home.ownedItems=f.g.state.home.ownedItems.filter(id=>id!=='forest-floor');shell.calls.length=0;drawRoomShell(shell,f.g);assert.notEqual(JSON.stringify(shell.calls),repaired);
});

test('double claim waits for completed existing IAA adapter and rejects concurrent claim attempts',async t=>{
  const f=setup(t);let resolveAd;f.options.iaa.showRewardedAd=()=>new Promise(resolve=>{resolveAd=resolve;});
  const home=new HomeView(f.g,f.options);f.g.state.home.bank=60;f.g.state.home.bankSeconds=30;home.open();const wallet=f.g.state.wallet;
  const pending=home.collect(true);assert.equal(home.claim.disabled,true);assert.equal(home.double.disabled,true);assert.equal(f.g.state.wallet,wallet);
  await home.collect(true);await home.collect(false);assert.equal(f.g.state.wallet,wallet);
  resolveAd(true);await pending;assert.equal(f.g.state.wallet,wallet+120);assert.equal(f.coins,120);assert.equal(f.g.state.home.bank,0);
  await home.collect(true);assert.equal(f.g.state.wallet,wallet+120,'empty bank cannot repeat paid claim');
});

test('cancelled or failed rewarded ad leaves bank intact and regular collection still works',async t=>{
  const f=setup(t);f.options.iaa.showRewardedAd=async()=>false;const home=new HomeView(f.g,f.options);f.g.state.home.bank=60;home.open();
  await home.collect(true);assert.equal(f.g.state.home.bank,60);assert.equal(f.g.state.wallet,5000);assert.equal(home.claiming,false);
  f.options.iaa.showRewardedAd=async()=>{throw Error('unavailable');};await home.collect(true);assert.equal(f.g.state.home.bank,60);assert.equal(home.claiming,false);
  await home.collect(false);assert.equal(f.g.state.wallet,5060);assert.equal(f.g.state.home.bank,0);
});

test('scratch uses destination-out, waits below 45%, reveals once at threshold and supports all-scratch shortcut',async t=>{
  const f=setup(t);f.g.startRound(1000);f.g.rng=()=>.01;f.g.startEvent('scratch');
  const view=new EventView(f.g,e=>f.events.push(...e));view.update(1000);assert.equal(view.blocking,true);const c=view.canvas.ctx;
  assert.equal(f.$('scratch-note').textContent,'刮开涂层领大奖');
  c.erased=.44;view.erase({x:20,y:20},{x:180,y:20});assert.equal(f.events.length,0);assert.equal(c.globalCompositeOperation,'destination-out');assert.ok(c.calls.some(x=>x[0]==='lineTo'));
  c.erased=.46;view.erase({x:20,y:60},{x:250,y:60});assert.equal(f.events.filter(e=>e.kind==='scratchReward').length,1);assert.equal(view.canvas.hidden,true);assert.equal(view.close.hidden,false);assert.equal(f.g.state.events.active,null);
  view.reveal();assert.equal(f.events.filter(e=>e.kind==='scratchReward').length,1);await view.close.dispatch('click');assert.equal(view.blocking,false);
  // A fresh round exercises the keyboard-friendly shortcut, sharing the same payout path.
  f.g.settle(1000);f.g.nextStage(1000);f.g.startRound(1000);f.g.startEvent('scratch');view.update(2000);assert.equal(f.$('scratch-note').textContent,'刮开涂层领大奖');await view.all.dispatch('click');assert.equal(f.events.filter(e=>e.kind==='scratchReward').length,2);
});

test('rain tap/swipe and accessible cash button share model payout; reset clears overlays',async t=>{
  const f=setup(t);f.g.startRound(1000);f.g.startEvent('moneyRain');const rain=f.g.state.events.active;rain.elapsed=1;
  const view=new EventView(f.g,e=>f.events.push(...e));view.update(1000);assert.equal(view.banner.hidden,false);assert.equal(view.rain.ctx.depth,0);
  assert.equal(view.swipe(360,103.4,{x:0,y:103.4}),true);assert.ok(f.events.some(e=>e.kind==='rainCash'));
  const collected=rain.items.filter(i=>i.collected).length;await view.catch.dispatch('click');assert.ok(rain.items.filter(i=>i.collected).length>=collected);
  f.g.reset();view.reset();assert.equal(view.rain.hidden,true);assert.equal(view.banner.hidden,true);assert.equal(view.modal.hidden,true);
});

test('shop cards cycle purchase, uninstall and free re-equip while preserving bonds and restoring the bare shell',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.wallet=100000;home.open();await f.$('tab-shop').dispatch('click');
  for(const {button} of home.cards.slice(0,6))await button.dispatch('click');
  const wallet=f.g.state.wallet;assert.equal(f.g.setProgress('forest').complete,true);
  for(const {button,label,spec} of home.cards.slice(0,6)){
    assert.equal(button.disabled,false);assert.match(label.textContent,/\n已装$/);assert.match(button.attributes['aria-label'],/点击卸下/);
    await button.dispatch('click');assert.equal(f.g.state.home.equipped[spec.slot],null);assert.match(label.textContent,/\n换上$/);
    assert.ok(f.g.state.home.ownedItems.includes(spec.id));assert.equal(f.g.setProgress('forest').complete,true);assert.equal(f.g.homeRentMultiplier,1.25);
  }
  home.drawRoom(1,0);assert.ok(home.room.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='易碎 勿压'));
  for(const {button} of home.cards.slice(0,6))await button.dispatch('click');assert.equal(f.g.state.wallet,wallet);
  assert.match(f.$('home-rate').textContent,/¥27\.5\/分 · 8小时上限/);assert.doesNotMatch(f.$('home-bonus').textContent,/秒/);
});

test('locked themes can be previewed, show the correct gate and become purchasable at bill three/five',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.wallet=1e6;home.open();await f.$('tab-shop').dispatch('click');
  for(const [themeIndex,stage,previous] of [[1,3,2],[2,5,4]]){
    f.g.state.stage=previous;await home.themeButtons[themeIndex].button.dispatch('click');
    assert.match(f.$('home-set-progress').textContent,new RegExp(`第${stage}关解锁`));
    const cards=home.cards.filter(c=>!c.button.hidden);assert.equal(cards.length,6);
    for(const card of cards){assert.equal(card.button.disabled,true);assert.match(card.label.textContent,new RegExp(`第${stage}关解锁$`));await card.button.dispatch('click');}
    assert.equal(f.g.state.home.ownedItems.length,themeIndex-1);
    f.g.state.stage=stage;home.render();assert.equal(cards[0].button.disabled,false);await cards[0].button.dispatch('click');assert.equal(f.g.state.home.equipped.wall,cards[0].spec.id);
  }
});

test('each resident cycles sleep / idle / play / walk with bounded dwell times and always rests after a walk',()=>{
  for(let index=0;index<4;index++){
    const r=createResident(`resident-${index}`,index===3?'hamster':'pig',index+1,index),seen=new Set();let restTime=0,walkTime=0;
    const bounds={sleep:[5,8],idle:[4,7],play:[3,5],walk:[2.5,4.5]};
    for(let frame=0;frame<1800;frame++){
      seen.add(r.state);assert.ok(r.duration>=bounds[r.state][0]&&r.duration<=bounds[r.state][1]);
      const before=r.state,x=r.x,y=r.y;advanceResident(r,.1);
      assert.ok(r.x>=35&&r.x<=315&&r.y>=200&&r.y<=395);
      if(before==='walk'){walkTime+=.1;if(r.state!=='walk')assert.ok(['sleep','idle','play'].includes(r.state));}
      else{restTime+=.1;if(r.state===before){assert.equal(r.x,x);assert.equal(r.y,y);}}
    }
    assert.deepEqual([...seen].sort(),['idle','play','sleep','walk']);assert.ok(restTime>walkTime,'residents spend more time living than walking');
  }
});

test('room residents are independent, capped at three pigs and one hamster, with sleep and play drawing effects',t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.home.nest=[1,2,3,4,5,1,0,0];home.open();
  assert.equal(home.residents.length,4);assert.equal(home.residents.filter(r=>r.kind==='hamster').length,1);
  assert.ok(new Set(home.residents.map(r=>r.duration)).size>1);
  home.room.ctx.calls.length=0;home.drawRoom(1,0);
  assert.ok(home.room.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='z'));
  assert.ok(home.room.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='♪'));
  const states=home.residents.map(r=>({...r}));home.update(4000);assert.notDeepEqual(home.residents,states);
  for(const r of home.residents)assert.ok(Number.isFinite(r.drawX)&&Number.isFinite(r.drawY));assert.equal(home.room.ctx.depth,0);
});

test('scaled canvas pokes pig/hamster while collapsed or open, emits a heart and speech, and blank clicks still close drawer',async t=>{
  const f=setup(t),home=new HomeView(f.g,f.options);f.g.state.home.nest=[1,2,0,0,0,0,0,0];home.open();
  home.room.rect={left:20,top:30,width:720,height:600};
  for(const kind of ['pig','hamster']){
    const r=home.residents.find(r=>r.kind===kind);assert.ok(r);
    await f.$('tab-shop').dispatch('click');
    await home.room.dispatch('click',{clientX:20+r.drawX*2,clientY:30+r.drawY*600/450});
    assert.equal(r.state,'play');assert.equal(r.poked,true);assert.ok(r.heart>0);assert.equal(f.audio.last,kind==='pig'?'oink':'poke');assert.equal(home.drawerOpen,false);
    assert.match(home.bubble.textContent,kind==='pig'?/哼唧|躺平|摸摸头/:/老板|吱|摸摸头/);
    assert.equal(home.status.textContent,home.bubble.textContent);
    const before=f.g.save();await home.room.dispatch('keydown',{key:'Enter'});assert.equal(f.g.save(),before,'pokes never spend currency or change saved gameplay');
  }
  await f.$('tab-shop').dispatch('click');await home.room.dispatch('click',{clientX:22,clientY:32});assert.equal(home.drawerOpen,false);
});

test('reduced motion freezes resident routines while poke feedback and keyboard interaction remain usable',async t=>{
  const f=setup(t);globalThis.matchMedia=()=>({matches:true});const home=new HomeView(f.g,f.options);f.g.state.home.nest=[1,0,0,0,0,0,0,0];home.open();
  const state=JSON.stringify(home.residents);home.update(20000);assert.equal(JSON.stringify(home.residents),state);
  await home.room.dispatch('keydown',{key:'Enter'});assert.equal(home.residents[0].state,'play');assert.ok(home.residents[0].heart>0);assert.match(home.bubble.textContent,/哼唧/);
  const commands=home.room.ctx.calls.length;home.update(30000);assert.equal(home.room.ctx.calls.length,commands);
});
