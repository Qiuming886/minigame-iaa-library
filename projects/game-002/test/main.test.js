import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, SAVE_KEY } from '../src/model.js';
import { DoodleStage } from '../src/doodleStage.js';
import { GameAudio } from '../src/audio.js';
import { IAAAdapter } from '../src/iaa.js';
import { VFX2D } from '../src/vfx2d.js';
import { pigLift, depthScale } from '../src/panorama.js';

class Element {
  constructor(id='',tag='div'){this.id=id;this.tagName=tag;this.hidden=false;this.children=[];this.listeners={};this.attributes={};this.value='145';this.classes=new Set();this.classList={toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};this.style={}}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
  dispatch(name,extra={}){for(const fn of this.listeners[name]||[])fn({target:this,button:0,pointerId:1,clientX:180,clientY:200,preventDefault(){},stopPropagation(){},...extra})}
  closest(){return ['button','input'].includes(this.tagName)?this:null}
  getBoundingClientRect(){return {left:0,top:0,width:360,height:470}}
  getContext(){return context}
  setAttribute(name,value){this.attributes[name]=value}
  replaceChildren(){this.children=[]} append(...children){this.children.push(...children)}
  focus(){document.activeElement=this} setPointerCapture(){} scrollIntoView(){}
}
const context=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(280*116*4).fill(255)})}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
let captured,fx;
const transition=VFX2D.prototype.coinTransition;VFX2D.prototype.coinTransition=function(...args){fx=this;return transition.apply(this,args);};
const sync=DoodleStage.prototype.sync;
DoodleStage.prototype.sync=function(s){captured=this;sync.call(this,s)};
GameAudio.prototype.unlock=function(){};
GameAudio.prototype.play=function(){};
VFX2D.prototype.burst=function(){};
let nonce=0;
async function fixture(paid=null){
 const model=new GameModel(null,()=>.5,Date.now());model.markHomeUnlockSeen(); // Settlement controls are tested after onboarding.
 if(paid!==null){model.startRound();model.state.wallet=1000;model.state.album=['pink','gold'];model.state.skills.crit=1;model.state.earned=paid?model.bill.target:model.bill.target-1;model.settle()}
 const elements=new Map(),documentListeners=new Map(),windowListeners=new Map();
 const listen=(map,type,fn)=>map.set(type,[...(map.get(type)||[]),fn]);
 const dispatch=(map,type,event={})=>{for(const fn of map.get(type)||[])fn(event);};
 globalThis.document={activeElement:null,getElementById(id){if(!elements.has(id))elements.set(id,new Element(id,['pan-left','pan-right','next'].includes(id)?'button':id==='panorama'?'input':'div'));return elements.get(id)},createElement:tag=>new Element('',tag),addEventListener(type,fn){listen(documentListeners,type,fn)}};
 globalThis.window={addEventListener(type,fn){listen(windowListeners,type,fn)},devicePixelRatio:1};globalThis.matchMedia=()=>({matches:false});globalThis.devicePixelRatio=1;
 let scheduledFrame;globalThis.requestAnimationFrame=callback=>{scheduledFrame=callback;};
 const storage=new Map([[SAVE_KEY,model.save()]]);globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 await import(`../src/main.js?test=${++nonce}`);
 // This legacy fixture exercises the gameplay surface, bypassing the title transition.
 elements.get('title-screen').hidden=true;
 return {els:id=>elements.get(id),scene:captured,state:captured.state, storage,docEvent:(type,event={})=>dispatch(documentListeners,type,event),winEvent:type=>dispatch(windowListeners,type),frame:now=>scheduledFrame(now),key:(key,extra={})=>dispatch(documentListeners,'keydown',{key,preventDefault(){},...extra})};
}

test('failed result offers upgrades and +8 seconds, then retries stage one with the upgrade',async()=>{
 const {els,scene,state}=await fixture(false);
 assert.equal(els('paid-stamp').innerHTML,'差一点!');assert.equal(els('next').textContent,'再来一局 →');
 assert.equal(els('extend').hidden,false);assert.equal(els('result-desc').textContent,'本局 ¥149 · 钱包 ¥1,000 · 升级再战');
 els('skills').children[0].dispatch('click');const wallet=state.wallet;assert.equal(state.skills.weapon,1);
 assert.equal(els('result-desc').textContent,`本局 ¥149 · 钱包 ¥${wallet.toLocaleString('zh-CN')} · 升级再战`);
 scene.camera.x=290;els('next').dispatch('click');fx?.update(.55);
 assert.equal(state.stage,1);assert.equal(state.earned,0);assert.equal(state.wallet,wallet);assert.equal(state.skills.weapon,1);
 assert.deepEqual(state.album,['pink','gold']);assert.equal(state.stamina,3);assert.equal(els('result').hidden,true);assert.equal(scene.cameraX,145);
});

test('paid result unlocks the next bill and switches jungle to office',async()=>{
 const {els,state}=await fixture(true);
 assert.equal(els('result-desc').textContent,'本局 ¥150 · 钱包 ¥1,000');
 assert.equal(els('paid-stamp').innerHTML,'已还清<br>PAID!');assert.equal(els('next').textContent,'解锁下一张账单 →');assert.equal(els('extend').hidden,true);
 els('next').dispatch('click');fx?.update(.55);assert.equal(state.stage,2);assert.equal(state.covers[0].kind,'monitor');assert.equal(state.stamina,4);
});

test('empty-ground drag owns camera and does not hit pigs moving under the pointer',async()=>{
 const {els,scene,state}=await fixture();state.pigs=[];state.covers=[];
 assert.equal(els('tip').textContent,'拍草找猪 · 左右拖');
 els('stage').dispatch('pointerdown',{clientX:210,clientY:280});
 // A moving pig enters the finger path after the drag has started on empty ground.
 state.pigs.push({id:99,type:'pink',x:0,z:1,age:0,status:'running',hp:2,maxHp:2});
 els('stage').dispatch('pointermove',{clientX:110,clientY:280});els('stage').dispatch('pointerup');
 assert.equal(scene.cameraX,245);assert.equal(state.phase,'ready');assert.equal(state.stamina,5);assert.equal(state.pigs[0].hp,2);
 scene.camera.update(.03);assert.ok(scene.cameraX>245,'soft inertia follows release');
});

test('pig-started swipe hits immediately and never drags the camera',async()=>{
 const {els,scene,state}=await fixture();state.covers=[];state.pigs=state.pigs.slice(0,1);
 const pig=state.pigs[0];pig.x=0;pig.z=0;
 const p=scene.project(0,0,0),y=p.y-pigLift(pig.type)*depthScale(0);
 els('stage').dispatch('pointerdown',{clientX:p.x,clientY:y});
 assert.equal(state.phase,'playing');assert.equal(state.stamina,4);assert.ok(pig.hp<pig.maxHp);
 els('stage').dispatch('pointermove',{clientX:p.x-100,clientY:y});els('stage').dispatch('pointerup');
 assert.equal(scene.cameraX,145);assert.equal(scene.camera.velocity,0);
});

test('direction hint and panorama range navigate without spending stamina or hitting',async()=>{
 const {els,scene,state}=await fixture();const before=state.wallet;
 assert.ok(scene.getHints().left);els('pan-left').dispatch('click');for(let i=0;i<120;i++)scene.camera.update(1/60);
 assert.equal(scene.cameraX,0);assert.equal(state.phase,'ready');assert.equal(state.stamina,5);assert.equal(state.wallet,before);
 els('panorama').value='290';els('panorama').dispatch('input');for(let i=0;i<120;i++)scene.camera.update(1/60);
 assert.equal(scene.cameraX,290);assert.equal(state.stamina,5);
});


test('home card pauses active bill and supports return from result without losing round state',async()=>{
 const {els,state,frame}=await fixture();captured.state.maxStage=2;state.phase='playing';state.time=20;
 els('home-open').dispatch('click');assert.equal(els('home-modal').hidden,false);
 frame(performance.now()+50);assert.equal(state.time,20);
 els('home-close').dispatch('click');frame(performance.now()+100);assert.ok(state.time<20);
 assert.equal(state.stamina,5,'opening the room does not spend stamina');
});

test('scratch remains paused during reveal feedback, shortcut pays once and closing resumes bill',async()=>{
 const {els,state,frame}=await fixture();state.phase='playing';state.time=10;state.events.halfChecked=true;state.events.babyChecked=true;
 state.events.used=['scratch'];state.events.active={type:'scratch',reward:'coins'};
 frame(performance.now()+50);assert.equal(els('scratch-modal').hidden,false);assert.equal(state.time,10);
 els('scratch-all').dispatch('click');assert.equal(state.wallet,188);assert.equal(state.events.active,null);
 els('scratch-all').dispatch('click');assert.equal(state.wallet,188);frame(performance.now()+100);assert.equal(state.time,10);
 els('scratch-close').dispatch('click');frame(performance.now()+150);assert.ok(state.time<10);
});

test('rain gesture catches cash without smashing pigs, panning or spending another stamina',async()=>{
 const {els,state,scene}=await fixture();state.phase='playing';state.time=10;
 state.events.active={type:'moneyRain',elapsed:1,remaining:5,items:[{id:1,x:.5,delay:0,speed:.3,amount:27,collected:false,bomb:false}]};
 const hp=state.pigs[0].hp;
 els('stage').dispatch('pointerdown',{clientX:180,clientY:103.4});els('stage').dispatch('pointerup');
 assert.equal(state.wallet,27);assert.equal(state.earned,27);assert.equal(state.time,10);assert.equal(state.pigs[0].hp,hp);assert.equal(scene.cameraX,145);assert.equal(state.stamina,5);
});

test('net button captures baby to nest and leaves six original smashing album entries intact',async()=>{
 const {els,state}=await fixture();state.pigs=[{id:99,type:'baby',x:0,z:0,hp:1,maxHp:1,status:'running'}];
 els('capture-net').dispatch('click');assert.deepEqual(state.home.nest,[1,0,0,0,0,0,0,0]);assert.ok(!state.pigs.some(p=>p.id===99));assert.deepEqual(state.album,[]);
 assert.equal(els('capture-net').hidden,true);assert.equal(state.phase,'playing');assert.equal(state.stamina,4);
});


test('home Escape from outside the drawer collapses it first, then returns to the game',async()=>{
 const {els,key}=await fixture();captured.state.maxStage=2;els('home-open').dispatch('click');els('home-welcome-claim').dispatch('click');assert.equal(els('home-modal').hidden,false);assert.equal(els('tab-shop').attributes['aria-expanded'],'false');
 els('tab-shop').dispatch('click');assert.equal(els('tab-shop').attributes['aria-expanded'],'true');key('Escape');assert.equal(els('home-modal').hidden,false);assert.equal(els('tab-shop').attributes['aria-expanded'],'false');key('Escape');assert.equal(els('home-modal').hidden,true);
});

test('roadmap pauses a live bill, renders twelve states per chapter and returns focus on Escape or close',async()=>{
 const {els,state,frame,key}=await fixture();state.phase='playing';state.time=20;
 els('roadmap-open').focus();els('roadmap-open').dispatch('click');
 assert.equal(els('roadmap-modal').hidden,false);assert.equal(els('roadmap-open').attributes['aria-expanded'],'true');
 assert.equal(els('roadmap-nodes').children.length,12);assert.equal(els('roadmap-summary').textContent,'已还清 0/24 关');
 assert.match(els('roadmap-nodes').children[0].innerHTML,/丛林.*150.*当前/);
 assert.match(els('roadmap-nodes').children[0].attributes['aria-label'],/第1关.*本月奶茶续命债/);
 assert.equal(els('roadmap-nodes').children[0].attributes['aria-current'],'step');els('roadmap-chapter-1').dispatch('click');assert.match(els('roadmap-nodes').children[0].innerHTML,/13.*丛林.*471,000.*未解锁/);assert.match(els('roadmap-endless').textContent,/第25关起/);els('roadmap-chapter-0').dispatch('click');
 frame(performance.now()+50);assert.equal(state.time,20);assert.equal(els('paw').disabled,true);
 els('home-open').dispatch('click');assert.equal(els('home-modal').hidden,true);
 key('Escape');assert.equal(els('roadmap-modal').hidden,true);assert.equal(document.activeElement,els('roadmap-open'));
 frame(performance.now()+100);assert.ok(state.time<20);assert.equal(state.stamina,5);
 els('roadmap-open').dispatch('click');els('roadmap-close').dispatch('click');assert.equal(els('roadmap-open').attributes['aria-expanded'],'false');
});

test('roadmap reveals reached milestones, keeps highest-stage progress and reads current data on every open',async()=>{
 const {els,state}=await fixture();Object.assign(state,{stage:5,maxStage:5});els('roadmap-open').dispatch('click');
 assert.equal(els('roadmap-summary').textContent,'已还清 4/24 关');assert.equal(els('roadmap-fill').style.width,`${4/24*100}%`);assert.equal(els('roadmap-progress').attributes['aria-valuenow'],'4');
 assert.match(els('roadmap-nodes').children[2].innerHTML,/已还清/);assert.match(els('roadmap-nodes').children[2].attributes['aria-label'],/吸猫电竞.*已达成/);
 assert.match(els('roadmap-nodes').children[4].innerHTML,/当前/);assert.match(els('roadmap-nodes').children[4].attributes['aria-label'],/暴富豪宅.*已达成/);
 els('roadmap-close').dispatch('click');Object.assign(state,{stage:12,maxStage:12,result:true});els('roadmap-open').dispatch('click');
 assert.equal(els('roadmap-summary').textContent,'已还清 12/24 关');assert.equal(els('roadmap-fill').style.width,'50%');assert.match(els('roadmap-nodes').children[11].innerHTML,/已还清/);assert.match(els('roadmap-nodes').children[11].attributes['aria-label'],/登月.*已达成/);
});

test('result next-goal strip stays visible on wins and retries and opens the full roadmap',async()=>{
 for(const paid of [true,false]){
   const {els,state}=await fixture(paid);assert.match(els('result-roadmap').textContent,/下一站：摸鱼办公桌 · 看路线 ▸/);
   if(!paid)assert.match(els('result-roadmap').attributes['aria-label'],/再试一次/);
   els('result-roadmap').focus();els('result-roadmap').dispatch('click');assert.equal(els('roadmap-modal').hidden,false);
   assert.match(els('roadmap-summary').textContent,paid?/1\/24/:/0\/24/);assert.equal(state.stage,1);
   els('roadmap-close').dispatch('click');assert.equal(document.activeElement,els('result-roadmap'));assert.equal(els('result').hidden,false);
 }
});

test('roadmap overlay blocks skills and capture gestures, ignores card clicks and closes on its backdrop',async t=>{
 t.mock.method(Date,'now',()=>1000);
 const {els,state,frame}=await fixture();state.pigs=[{id:100,type:'baby',x:0,z:0,hp:1,maxHp:1,status:'running'}];
 els('roadmap-open').dispatch('click');const before=JSON.stringify(state);
 els('shock').dispatch('click');els('capture-net').dispatch('click');frame(performance.now()+50);
 assert.equal(JSON.stringify(state),before);
 els('roadmap-modal').dispatch('click',{target:els('roadmap-nodes')});assert.equal(els('roadmap-modal').hidden,false);
 els('roadmap-modal').dispatch('click');assert.equal(els('roadmap-modal').hidden,true);
});


test('roadmap keyboard focus stays inside its close control when tabbing in either direction',async()=>{
 const {els,key}=await fixture();els('roadmap-open').focus();els('roadmap-open').dispatch('click');
 const close=els('roadmap-close');close.getClientRects=()=>[{}];close.closest=()=>null;
 els('roadmap-modal').querySelectorAll=()=>[close];key('Tab');assert.equal(document.activeElement,close);
 key('Tab',{shiftKey:true});assert.equal(document.activeElement,close);
 key('Escape');assert.equal(document.activeElement,els('roadmap-open'));
});

// V8.1: dispatch real handlers, rather than testing copies of the gesture rules.
for(const shift of [0,10])test(`empty-ground short tap (${shift}px) whiffs once without changing gameplay or camera`,async t=>{
 const sounds=[],whiffs=[];t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));t.mock.method(VFX2D.prototype,'whiff',(...p)=>whiffs.push(p));
 const {els,scene,state}=await fixture();state.covers=[];state.pigs=[];state.combo=7;state.charge=33;
 const before=JSON.stringify(state),camera=scene.cameraX;
 els('stage').dispatch('pointerdown',{clientX:160,clientY:300});
 els('stage').dispatch('pointermove',{clientX:160+shift,clientY:300});
 assert.equal(scene.hitMark,undefined,'wait for release before deciding empty-ground tap');
 els('stage').dispatch('pointerup',{clientX:160+shift,clientY:300});
 assert.deepEqual(sounds,['miss']);assert.deepEqual(whiffs,[[160+shift,300]]);
 scene.update(.1,state);assert.deepEqual(sounds,['miss']);scene.update(.01,state);
 assert.deepEqual(sounds,['miss']);assert.deepEqual(whiffs,[[160+shift,300]]);scene.update(.1,state);assert.equal(whiffs.length,1);
 assert.equal(els('stage').classes.has('impact-shake'),false);assert.equal(scene.hitMark.mode,'miss');assert.equal(scene.cameraX,camera);assert.equal(scene.camera.velocity,0);
 assert.equal(JSON.stringify(state),before,'no stamina, HP, combo, coins, charge, phase or timer change');
 scene.camera.update(.1);assert.equal(scene.cameraX,camera);
});

for(const shift of [-11,11,-100,100])test(`empty-ground drag ${shift}px pans with no whiff, even after returning to its start`,async t=>{
 let whiffs=0;const sounds=[];t.mock.method(VFX2D.prototype,'whiff',()=>whiffs++);t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
 const {els,state,scene}=await fixture();state.pigs=[];state.covers=[];const before=JSON.stringify(state);
 els('stage').dispatch('pointerdown',{clientX:180,clientY:300});
 els('stage').dispatch('pointermove',{clientX:180+shift,clientY:300});
 assert.equal(scene.cameraX,145-shift,'full displacement is preserved when crossing the threshold');
 els('stage').dispatch('pointermove',{clientX:180,clientY:300});
 els('stage').dispatch('pointerup',{clientX:180,clientY:300});
 assert.equal(whiffs,0);assert.deepEqual(sounds,[]);assert.equal(JSON.stringify(state),before);
});

for(const end of ['pointercancel','lostpointercapture'])test(`${end} never produces a whiff and stops inertia`,async t=>{
 let whiffs=0;t.mock.method(VFX2D.prototype,'whiff',()=>whiffs++);
 const {els,state,scene}=await fixture();state.pigs=[];state.covers=[];
 els('stage').dispatch('pointerdown',{clientX:180,clientY:300});els('stage').dispatch(end,{clientX:180,clientY:300});
 assert.equal(whiffs,0);assert.equal(scene.cameraX,145);assert.equal(scene.camera.velocity,0);assert.equal(scene.hitMark,undefined);
});

test('release-only displacement greater than 10px pans rather than whiffing',async t=>{
 let whiffs=0;t.mock.method(VFX2D.prototype,'whiff',()=>whiffs++);
 const {els,state,scene}=await fixture();state.pigs=[];state.covers=[];
 els('stage').dispatch('pointerdown',{clientX:180,clientY:300});els('stage').dispatch('pointerup',{clientX:220,clientY:300});
 assert.equal(scene.cameraX,105);assert.equal(whiffs,0);
});

test('empty-ground hold, pig moving onto release, and overlays suppress whiff',async t=>{
 let whiffs=0;t.mock.method(VFX2D.prototype,'whiff',()=>whiffs++);
 const {els,state,scene}=await fixture();state.pigs=[];state.covers=[];
 let now=1000;t.mock.method(performance,'now',()=>now);
 els('stage').dispatch('pointerdown',{clientX:180,clientY:300});now+=500;
 els('stage').dispatch('pointerup',{clientX:180,clientY:300});assert.equal(whiffs,0);
 const pig={id:600,type:'baby',x:0,z:0,status:'running',hp:1,maxHp:1};const point=scene.project(0,0,0),y=point.y-pigLift('baby')*depthScale(0);
 els('stage').dispatch('pointerdown',{clientX:point.x,clientY:y});state.pigs=[pig];
 els('stage').dispatch('pointerup',{clientX:point.x,clientY:y});assert.equal(whiffs,0);assert.equal(pig.hp,1);
 state.pigs=[];els('roadmap-open').dispatch('click');els('stage').dispatch('pointerdown');els('stage').dispatch('pointerup');assert.equal(whiffs,0);
});

test('pig, cover and baby gestures keep their own feedback and use the finger coordinate for a swing',async t=>{
 let whiffs=0;const sounds=[];t.mock.method(VFX2D.prototype,'whiff',()=>whiffs++);t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
 const {els,state,scene}=await fixture();state.covers=[];state.pigs=state.pigs.slice(0,1);
 const pig=state.pigs[0];pig.x=0;pig.z=0;pig.hp=pig.maxHp=100;
 const p=scene.project(0,0,0),x=p.x+12,y=p.y-pigLift(pig.type)*depthScale(0);
 els('stage').dispatch('pointerdown',{clientX:x,clientY:y});els('stage').dispatch('pointerup',{clientX:x,clientY:y});
 assert.equal(scene.hitMark.mode,'hit');assert.ok(Math.abs(scene.hitMark.x-scene.cameraX-x)<1e-8);assert.ok(Math.abs(scene.hitMark.y-y)<1e-8);
 assert.equal(pig.flash,.08);assert.equal(pig.impact,.22);assert.ok(sounds.includes('hit'));scene.update(.11,state);assert.equal(sounds.filter(k=>k==='hit').length,1);assert.equal(els('stage').classes.has('impact-shake'),true);assert.equal(whiffs,0);
 state.pigs=[];state.covers=[{id:500,kind:'bush',x:0,z:1,sizeTier:'med'}];
 const cover=scene.project(0,0,1);els('stage').dispatch('pointerdown',{clientX:cover.x,clientY:cover.y-25});els('stage').dispatch('pointerup',{clientX:cover.x,clientY:cover.y-25});
 assert.equal(scene.hitMark.mode,'cover');assert.ok(sounds.includes('rustle'));assert.equal(whiffs,0);
 state.covers=[];state.pigs=[{id:700,type:'baby',x:0,z:0,status:'running',hp:1,maxHp:1}];
 const baby=scene.project(0,0,0),by=baby.y-pigLift('baby')*depthScale(0);
 els('stage').dispatch('pointerdown',{clientX:baby.x,clientY:by});els('stage').dispatch('pointerup',{clientX:baby.x,clientY:by});
 assert.equal(state.home.nest[0],1);assert.equal(whiffs,0);assert.ok(sounds.includes('capture'));
});

test('ceramic break keeps instant model damage, presents stars, shards, coins and sound on the same input',async t=>{
 const bursts=[],flights=[],sounds=[];
 t.mock.method(VFX2D.prototype,'burst',(...args)=>bursts.push(args));t.mock.method(VFX2D.prototype,'coinFlight',(...args)=>flights.push(args));t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));
 const {els,state,scene}=await fixture();state.covers=[];state.pigs=state.pigs.slice(0,1);
 const pig=state.pigs[0];Object.assign(pig,{type:'pink',x:0,z:0,hp:1,maxHp:1});
 const p=scene.project(0,0,0),y=p.y-pigLift('pink')*depthScale(0);
 els('stage').dispatch('pointerdown',{clientX:p.x,clientY:y});els('stage').dispatch('pointerup',{clientX:p.x,clientY:y});
 assert.equal(state.pigs.some(p=>p.id===pig.id),false);assert.ok(state.wallet>0);assert.equal(scene.hitMark.mode,'break');
 assert.ok(bursts.some(b=>b[2]==='break'));assert.equal(flights.length,1);assert.ok(sounds.includes('hit'));assert.ok(sounds.includes('break'));
 scene.update(.11,state);assert.ok(bursts.some(b=>b[2]==='break'));assert.equal(flights.length,1);assert.ok(flights[0][4]>=7);
 assert.ok(scene.fragments.length>0);assert.ok(sounds.includes('hit'));assert.ok(sounds.includes('break'));assert.ok(!sounds.includes('miss'));
 assert.equal(els('stage').classes.has('impact-shake'),true);
});

test('release-only horizontal displacement still pans, while a long stationary press never whiffs',async t=>{
 let now=1000,whiffs=0;t.mock.method(performance,'now',()=>now);t.mock.method(VFX2D.prototype,'whiff',()=>whiffs++);
 const {els,state,scene}=await fixture();state.pigs=[];state.covers=[];
 els('stage').dispatch('pointerdown',{clientX:180,clientY:300});now+=100;
 els('stage').dispatch('pointerup',{clientX:160,clientY:300});assert.equal(scene.cameraX,165);scene.camera.reset();
 els('stage').dispatch('pointerdown',{clientX:180,clientY:300});now+=400;
 els('stage').dispatch('pointerup',{clientX:180,clientY:300});scene.update(.2,state);
 assert.equal(whiffs,0);assert.equal(scene.cameraX,145);assert.equal(state.stamina,5);
});

// V9: exercise the actual main/view handlers and their audio/lifecycle wiring.
test('BGM follows combo, fury, final six seconds and overlays, then returns to play',async t=>{
 const modes=[];t.mock.method(GameAudio.prototype,'setMode',m=>modes.push(m));
 const {els,state,frame}=await fixture();captured.state.maxStage=2;const tick=()=>frame(performance.now()+30);
 assert.equal(modes.at(-1),'chill');els('title-screen').hidden=true;tick();assert.equal(modes.at(-1),'play');state.phase='playing';state.time=20;state.events.halfChecked=true;state.events.babyChecked=true;
 state.combo=12;tick();assert.equal(modes.at(-1),'rush');state.combo=0;state.fury=3;tick();assert.equal(modes.at(-1),'rush');
 state.fury=0;state.time=5;tick();assert.equal(modes.at(-1),'rush');state.time=20;tick();assert.equal(modes.at(-1),'play');
 els('home-open').dispatch('click');assert.equal(modes.at(-1),'chill');els('home-close').dispatch('click');assert.equal(modes.at(-1),'play');
 els('roadmap-open').dispatch('click');tick();assert.equal(modes.at(-1),'chill');els('roadmap-close').dispatch('click');tick();assert.equal(modes.at(-1),'play');
});

test('first touch/keyboard unlock and mute button control the shared audio system',async t=>{
 let unlocks=0;const muted=[];t.mock.method(GameAudio.prototype,'unlock',()=>unlocks++);
 t.mock.method(GameAudio.prototype,'setMuted',function(v){muted.push(v);this.muted=v;});
 const {els,docEvent,key}=await fixture();assert.equal(unlocks,0);docEvent('pointerdown');key('Enter');docEvent('click');assert.equal(unlocks,3);
 els('mute').dispatch('click');els('mute').dispatch('click');assert.deepEqual(muted,[true,false]);assert.equal(els('mute').attributes['aria-label'],'关闭声音');
});

test('hidden/pagehide checkpoint immediately saves wallet, nest and event state; BFCache returns without timer catch-up',async()=>{
 const {state,storage,docEvent,winEvent,frame,scene}=await fixture();Object.assign(state,{phase:'playing',time:20,wallet:987,combo:7});
 state.home.nest[0]=3;state.events.active={type:'moneyRain',elapsed:1,remaining:5,items:[]};
 document.hidden=true;docEvent('visibilitychange');let saved=JSON.parse(storage.get(SAVE_KEY)).state;
 assert.equal(saved.wallet,987);assert.equal(saved.home.nest[0],3);assert.equal(saved.events.active.remaining,5);
 frame(performance.now()+5000);assert.equal(state.time,20);assert.equal(state.events.active.remaining,5);
 document.hidden=false;winEvent('pagehide');state.wallet=988;winEvent('pagehide');saved=JSON.parse(storage.get(SAVE_KEY)).state;assert.equal(saved.wallet,988);
 frame(performance.now()+10000);assert.equal(state.events.active.remaining,5);assert.equal(scene.camera.velocity,0);
 winEvent('pageshow');frame(performance.now()+30);assert.ok(state.events.active.remaining<5&&state.events.active.remaining>4.9);
});

test('scratch input plays friction; reveal pays and plays jackpot once while all competing overlays stay closed',async t=>{
 const sounds=[];t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
 const {els,state,frame}=await fixture();captured.state.maxStage=2;state.phase='playing';state.time=18;
 state.events.active={type:'scratch',reward:'coins'};state.events.used=['scratch'];frame(performance.now()+30);
 els('scratch-coating').dispatch('pointerdown');assert.ok(sounds.includes('scratch'));
 for(const id of ['home-open','roadmap-open','stamina'])els(id).dispatch('click');
 assert.equal(els('home-modal').hidden,true);assert.equal(els('roadmap-modal').hidden,true);assert.equal(els('stamina-modal').hidden,true);
 els('scratch-all').dispatch('click');els('scratch-all').dispatch('click');assert.equal(state.wallet,188);assert.equal(sounds.filter(k=>k==='jackpot').length,1);
 els('home-open').dispatch('click');assert.equal(els('home-modal').hidden,true);frame(performance.now()+50);assert.equal(state.time,18);
 els('scratch-close').dispatch('click');els('home-open').dispatch('click');assert.equal(els('home-modal').hidden,false);
});

test('money rain blocks competing overlays and wallet landing emits coinLand at arrival',async t=>{
 const sounds=[],flights=[];t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
 t.mock.method(VFX2D.prototype,'coinFlight',(...args)=>flights.push(args));
 const {els,state}=await fixture();state.phase='playing';state.time=12;
 state.events.active={type:'moneyRain',elapsed:1,remaining:5,items:[{id:1,x:.5,delay:0,speed:.3,amount:27,collected:false,bomb:false}]};
 for(const id of ['home-open','roadmap-open','stamina'])els(id).dispatch('click');
 assert.equal(els('home-modal').hidden,true);assert.equal(els('roadmap-modal').hidden,true);assert.equal(els('stamina-modal').hidden,true);
 els('stage').dispatch('pointerdown',{clientX:180,clientY:103.4});els('stage').dispatch('pointerup');
 assert.equal(state.wallet,27);assert.equal(flights.length,1);assert.ok(sounds.includes('coin'));assert.ok(!sounds.includes('coinLand'));
 flights[0][5]();assert.ok(sounds.includes('coinLand'));
 els('rain-catch').dispatch('click');assert.equal(state.wallet,27);
});

for(const paid of [true,false])test(`settlement emits ${paid?'win':'lose'} once and switches BGM to chill`,async t=>{
 const sounds=[],modes=[];t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));t.mock.method(GameAudio.prototype,'setMode',m=>modes.push(m));
 const {state,frame}=await fixture();Object.assign(state,{phase:'playing',time:.001,earned:paid?150:0});
 const start=performance.now();for(let i=1;i<=32;i++)frame(start+i*50);
 assert.equal(state.result.won,paid);assert.equal(sounds.filter(k=>k===(paid?'win':'lose')).length,1);assert.ok(sounds.includes('stamp'));assert.equal(modes.at(-1),'chill');
});

test('home blocks stamina, capture, skill and next actions without timer penetration',async t=>{
 t.mock.method(Date,'now',()=>1000);
 const {els,state,frame}=await fixture();captured.state.maxStage=2;state.phase='playing';state.time=18;state.pigs=[{id:999,type:'baby',x:0,z:0,hp:1,status:'running'}];
 els('home-open').dispatch('click');const before=JSON.stringify(state);
 for(const id of ['stamina','capture-net','paw','shock','blast','next','roadmap-open'])els(id).dispatch('click');frame(performance.now()+50);
 assert.equal(els('stamina-modal').hidden,true);assert.equal(els('roadmap-modal').hidden,true);assert.equal(JSON.stringify(state),before);
});

test('rewarded skill pauses audio and timer, prevents competing claims and resumes once',async t=>{
 let complete,calls=0;const paused=[];
 t.mock.method(IAAAdapter.prototype,'showRewarded',()=>{calls++;return new Promise(r=>complete=r);});
 t.mock.method(GameAudio.prototype,'setPaused',v=>paused.push(v));
 const {els,state,frame}=await fixture();state.phase='playing';state.time=18;state.charge=0;
 els('paw').dispatch('click');els('paw').dispatch('click');els('shock').dispatch('click');els('home-open').dispatch('click');frame(performance.now()+40);
 assert.equal(calls,1);assert.equal(state.time,18);assert.equal(els('home-modal').hidden,true);assert.deepEqual(paused,[true]);
 complete(true);await new Promise(r=>setImmediate(r));assert.deepEqual(paused,[true,false]);assert.equal(state.fury,10);
});


// V10 exercises the real handlers, including countdown continuity during hit-stop.
for(const fury of [0,5])test(`V11.2 H5 pointer hits a pan and ${fury?'deflects':'takes the penalty'} with audio and feedback`,async t=>{
  const sounds=[],bursts=[];
  t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));
  t.mock.method(VFX2D.prototype,'burst',(...args)=>bursts.push(args));
  const {els,state,scene,storage}=await fixture();
  Object.assign(state,{stage:2,phase:'playing',time:15,combo:8,fury,covers:[],pigs:[],traps:[{id:800,x:0,z:0,age:0,life:3.8,kind:'pan'}]});
  const p=scene.project(0,18/22,0);
  els('stage').dispatch('pointerdown',{clientX:p.x,clientY:p.y});els('stage').dispatch('pointerup',{clientX:p.x,clientY:p.y});
  assert.equal(state.traps.length,0);assert.equal(state.time,fury?15:13);assert.equal(state.combo,fury?8:0);
  assert.equal(state.wallet,fury?50:0);assert.ok(bursts.some(args=>args[2]===(fury?'trapDeflect':'trapHit')));
  for(const sound of fury?['crit','coin']:['trap'])assert.ok(sounds.includes(sound));
  assert.equal(scene.hitMark.mode,'hit');assert.ok(scene.fragments.some(f=>f.kind==='pan'));
  if(!fury)assert.ok(els('stage').classes.has('impact-shake'));
  assert.equal(JSON.parse(storage.get(SAVE_KEY)).state.time,state.time);
});

test('V11.2 H5 normal armor contact swings, plays clang and throws the helmet without losing HP',async t=>{
  t.mock.method(Math,'random',()=>.5);const sounds=[],bursts=[];
  t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));t.mock.method(VFX2D.prototype,'burst',(...args)=>bursts.push(args));
  const {els,state,scene}=await fixture();const pig=state.pigs[0];
  Object.assign(pig,{shield:1,x:0,z:0,hp:10,maxHp:10});Object.assign(state,{stage:3,phase:'playing',combo:7,covers:[],pigs:[pig]});
  const p=scene.project(0,pigLift('pink')/22,0);
  els('stage').dispatch('pointerdown',{clientX:p.x,clientY:p.y});els('stage').dispatch('pointerup',{clientX:p.x,clientY:p.y});
  assert.equal(pig.shield,0);assert.equal(pig.hp,10);assert.equal(state.combo,7);
  assert.ok(sounds.includes('clang'));assert.ok(!sounds.includes('hit'));assert.ok(bursts.some(args=>args[2]==='shieldBreak'));
  assert.equal(scene.hitMark.mode,'hit');assert.ok(scene.fragments.some(f=>f.kind==='helmet'));
});

test('V11.2 H5 pan penalty opens settlement immediately when time reaches zero',async()=>{
  const {els,state,scene}=await fixture();
  Object.assign(state,{stage:2,phase:'playing',time:1,covers:[],pigs:[],traps:[{id:801,x:0,z:0,age:0,life:3.8,kind:'pan'}]});
  const p=scene.project(0,18/22,0);els('stage').dispatch('pointerdown',{clientX:p.x,clientY:p.y});
  assert.equal(state.phase,'settled');assert.equal(state.time,0);assert.equal(els('result').hidden,false);
});

test('V10 settlement retains accessible icon-first skill buttons, compact album and working secondary routes',async()=>{
  for(const paid of [true,false]){
    const {els}=await fixture(paid);captured.state.maxStage=2;
    assert.match(els('album-result').innerHTML,/data-icon="book".*图鉴 2\/10/);assert.equal(els('skills').children.length,6);
    for(const button of els('skills').children){
      assert.match(button.innerHTML,/^<span class="skill-badge"><svg.*?<\/svg><\/span><span class="skill-info"><b>[^<]+<i>Lv\.\d+<\/i><\/b><em>(?:<svg.*?<\/svg>¥[\d,]+|已满级)<\/em><\/span>$/);
      assert.ok(button.attributes['aria-label'].includes('升级'));assert.doesNotMatch(button.innerHTML,/<p>/);
    }
    assert.equal(els('extend').hidden,paid);assert.equal(els('result-route').hidden,!paid);
    if(paid){els('result-route').dispatch('click');assert.equal(els('roadmap-modal').hidden,false);els('roadmap-close').dispatch('click');}
    els('result-home').dispatch('click');assert.equal(els('home-modal').hidden,false);
  }
});

test('V10 28ms visual hit-stop advances the bill timer and accepts repeated hits without waiting for animation',async t=>{
  let now=1000;t.mock.method(performance,'now',()=>now);
  const {els,state,scene,frame}=await fixture();Object.assign(state,{phase:'playing',time:20,covers:[],pigs:state.pigs.slice(0,1)});
  const pig=state.pigs[0];Object.assign(pig,{type:'pink',x:0,z:0,hp:100,maxHp:100});
  const p=scene.project(0,0,0),y=p.y-pigLift('pink')*depthScale(0);
  els('stage').dispatch('pointerdown',{clientX:p.x,clientY:y});els('stage').dispatch('pointerup',{clientX:p.x,clientY:y});
  const hp=pig.hp,visualTime=scene.time;now+=16;frame(now);
  assert.ok(state.time<20);assert.equal(scene.time,visualTime);assert.ok(scene.weaponTime>visualTime);
  now+=120;els('stage').dispatch('pointerdown',{clientX:p.x,clientY:y});els('stage').dispatch('pointerup',{clientX:p.x,clientY:y});
  assert.ok(pig.hp<hp);const time=state.time;frame(now);assert.ok(state.time<time);
});


test('V12 H5 rank transition highlights the new title on settlement and introduces the next special once',async()=>{
 const {els,state,frame}=await fixture(true);Object.assign(state,{stage:3,maxStage:3});
 els('next').dispatch('click');fx?.update(.55);assert.equal(state.stage,4);assert.equal(els('rank-title').textContent,'奶茶自由人');
 state.phase='playing';state.time=.01;frame(performance.now()+100);
 assert.equal(els('rank-promotion').hidden,false);assert.equal(els('rank-promotion').textContent,'晋升新头衔：奶茶自由人！');
 assert.equal(els('result-rank').textContent,'奶茶自由人');
 state.result=true;els('next').dispatch('click');fx?.update(.55);assert.equal(state.stage,5);assert.match(els('toast').textContent,/新猪登场.*冰镇摸鱼猪/);
 assert.deepEqual(state.seenPigIntros,['freezer']);
});

test('V12 H5 rename form saves the selected pig nickname and Escape returns focus without closing the home',async()=>{
 const {els,state,storage,key}=await fixture();captured.state.maxStage=2;state.home.nest[2]=1;
 els('home-open').dispatch('click');els('tab-nest').dispatch('click');
 const pencil=els('nest-grid').children[2].children[1];pencil.dispatch('click');
 assert.equal(els('rename-dialog').hidden,false);assert.equal(document.activeElement,els('rename-input'));
 els('rename-input').value='  小甜饼  ';els('rename-form').dispatch('submit');
 assert.equal(state.home.pigNames[2],'小甜饼');assert.equal(JSON.parse(storage.get(SAVE_KEY)).state.home.pigNames[2],'小甜饼');
 pencil.dispatch('click');key('Escape');assert.equal(els('rename-dialog').hidden,true);assert.equal(els('home-modal').hidden,false);assert.equal(document.activeElement,pencil);
});
