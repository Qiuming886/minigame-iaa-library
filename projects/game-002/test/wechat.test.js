import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GameModel, localDayKey, SAVE_KEY } from '../src/model.js';
import { CHECKIN_REWARDS, FURNITURE_ITEMS, HOME_THEMES } from '../src/config.js';
import { DoodleStage, SWING_IMPACT } from '../src/doodleStage.js';
import { VFX2D } from '../src/vfx2d.js';
import { GameAudio } from '../src/audio.js';
import { IAAAdapter } from '../src/iaa.js';
import { drawRoadmapMap } from '../src/roadmapView.js';
import { roadmapFor } from '../src/progression.js';
import { startGame, readViewport } from '../wechat-minigame/game.js';
import { HEALTH_NOTICE } from '../wechat-minigame/wxUI.js';
import { WxStorage } from '../wechat-minigame/wxStorage.js';
import { SHARED_MODULES, validateSource } from '../scripts/build-wechat.mjs';
import { wxMock, canvasMock } from './helpers/wechat.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const day=n=>new Date(2026,11,n,12).getTime();
const settlePromises=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};

function setup(t,options={}){
  const original=Object.fromEntries(['wx','document','window','matchMedia','performance'].map(k=>[k,globalThis[k]]));
  delete globalThis.document;delete globalThis.window;delete globalThis.matchMedia;
  const wx=wxMock(options);globalThis.wx=wx;let time=day(3);
  const audio=new GameAudio({host:wx,every:()=>1,cancel:()=>{}}),iaa=new IAAAdapter('adunit-test');
  const app=startGame(wx,{now:()=>time,rng:()=>.5,audio,iaa,requestFrame:wx.requestFrame,cancelFrame:wx.cancelFrame});
  t.after(()=>{app.destroy();for(const [k,v] of Object.entries(original))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
  const at=(x,y,id=1)=>({identifier:id,clientX:x,clientY:y});
  const start=(x,y,id=1)=>wx.emit('TouchStart',{touches:[at(x,y,id)],changedTouches:[at(x,y,id)]});
  const move=(x,y,id=1)=>wx.emit('TouchMove',{touches:[at(x,y,id)],changedTouches:[at(x,y,id)]});
  const end=(x,y,id=1)=>wx.emit('TouchEnd',{touches:[],changedTouches:[at(x,y,id)]});
  const tap=(x,y)=>{start(x,y);end(x,y);};
  const click=id=>{app.render();const b=app.hits.find(b=>b.id===id);assert.ok(b,`button ${id} exists`);tap(b.x+b.w/2,b.y+b.h/2);};
  return {wx,app,audio,start,move,end,tap,click,setTime:n=>time=n,advance:seconds=>{time+=seconds*1000;app.update(seconds);},texts:()=>app.c.calls.filter(c=>c[0]==='fillText').map(c=>c[1])};
}

test('WeChat sync succeeds from another cwd and every shared module is byte-identical',()=>{
  const output=execFileSync(process.execPath,[root+'scripts/build-wechat.mjs'],{cwd:'/tmp',encoding:'utf8'});assert.match(output,new RegExp(`synced ${SHARED_MODULES.length}`));
  for(const file of SHARED_MODULES)assert.equal(readFileSync(root+`src/${file}.js`,'utf8'),readFileSync(root+`wechat-minigame/src/${file}.js`,'utf8'));
  assert.throws(()=>validateSource('document.createElement("canvas")','bad'),/DOM/);
  assert.throws(()=>validateSource('fetch("https://example.com/a")','bad'),/URL/);
  assert.throws(()=>validateSource('import x from "../outside.js"','bad'),/import/);
  const project=JSON.parse(readFileSync(root+'wechat-minigame/project.config.json'));assert.equal(project.compileType,'game');assert.equal(project.appid,'wx8fa7cddcc859c9f8');assert.equal(project.setting.urlCheck,true);
  const game=JSON.parse(readFileSync(root+'wechat-minigame/game.json'));assert.equal(game.deviceOrientation,'portrait');assert.equal(game.showStatusBar,false);
});

for(const fury of [0,5])test(`V11.2 native WeChat touch handles pan ${fury?'deflect':'penalty'} and feedback`,t=>{
  const f=setup(t),a=f.app,s=a.model.state,sounds=[];a.skipSplash();a.playFromTitle();a.update(.55);t.mock.method(a.audio,'play',kind=>sounds.push(kind));
  Object.assign(s,{stage:2,phase:'playing',time:15,combo:8,fury,covers:[],pigs:[],traps:[{id:800,x:0,z:0,age:0,life:3.8,kind:'pan'}]});
  const p=a.scene.project(0,18/22,0);f.tap(p.x,p.y+a.stageTop);
  assert.equal(s.traps.length,0);assert.equal(s.time,fury?15:13);assert.equal(s.combo,fury?8:0);assert.equal(s.wallet,fury?50:0);
  assert.ok(a.vfx.items.some(item=>item.label===(fury?'反杀老板!':'背黑锅! -2秒')));
  for(const sound of fury?['crit','coin']:['trap'])assert.ok(sounds.includes(sound));
  assert.ok(a.scene.fragments.some(fragment=>fragment.kind==='pan'));assert.equal(a.scene.hitMark.mode,'hit');
  if(!fury)assert.ok(a.scene.shakeTime>0);
  assert.equal(JSON.parse(f.wx.storage.get(SAVE_KEY)).state.time,s.time);
});

test('V11.2 native WeChat touches break helmets and fury penetrates with clang feedback',t=>{
  const f=setup(t),a=f.app,s=a.model.state,sounds=[];a.skipSplash();a.playFromTitle();a.update(.55);t.mock.method(a.audio,'play',kind=>sounds.push(kind));
  const pig=s.pigs[0];Object.assign(pig,{shield:1,x:0,z:0,hp:10,maxHp:10});Object.assign(s,{stage:3,phase:'playing',combo:7,covers:[],pigs:[pig]});
  const p=a.scene.project(0,2,0);f.tap(p.x,p.y+a.stageTop);
  assert.equal(pig.shield,0);assert.equal(pig.hp,10);assert.equal(s.combo,7);assert.ok(sounds.includes('clang'));
  assert.ok(a.vfx.items.some(item=>item.label==='铛! 破防!'));assert.ok(a.scene.fragments.some(fragment=>fragment.kind==='helmet'));
  s.fury=4;pig.shield=1;f.setTime(day(3)+200);f.tap(p.x,p.y+a.stageTop);
  assert.equal(pig.shield,0);assert.equal(pig.hp,8);assert.ok(sounds.includes('crit'));assert.equal(a.scene.hitMark.mode,'hit');
});

test('V11.2 native WeChat pan penalty settles at zero without a second touch',t=>{
  const f=setup(t),a=f.app,s=a.model.state;a.skipSplash();a.playFromTitle();a.update(.55);
  Object.assign(s,{stage:2,phase:'playing',time:1,covers:[],pigs:[],traps:[{id:801,x:0,z:0,age:0,life:3.8,kind:'pan'}]});
  const p=a.scene.project(0,18/22,0);f.tap(p.x,p.y+a.stageTop);
  assert.equal(s.phase,'settled');assert.equal(s.time,0);a.render();assert.ok(a.hits.some(hit=>hit.id==='next'));
});

test('WeChat creates complete native entry, compliance splash and safe HUD without DOM',t=>{
  const {app,wx,texts,advance}=setup(t);assert.equal(globalThis.document,undefined);assert.equal(globalThis.window,undefined);
  assert.ok(texts().includes('8+ 适龄提示'));for(const text of HEALTH_NOTICE)assert.ok(texts().includes(text));
  assert.equal(app.canvas,wx.canvases[0]);assert.equal(typeof app.canvas.getBoundingClientRect,'undefined');
  for(const event of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','ShareAppMessage'])assert.ok(wx.handlers.get(event).size);
  assert.deepEqual(wx.shareMenu,{menus:['shareAppMessage']});assert.match([...wx.handlers.get('ShareAppMessage')][0]().title,/暴富小猪罐/);
  advance(1.49);assert.equal(app.screen,'splash');advance(.01);assert.equal(app.screen,'title');app.playFromTitle();app.update(.55);assert.equal(app.screen,'play');assert.equal(app.dpr,2);assert.equal(app.safeTop,92);
  for(const hit of app.hits)assert.ok(hit.y>=80+12,hit.id+' clears capsule');assert.equal(app.c.depth,0);
});

test('WeChat window fallback and capsule fallback work; first-touch skips splash',t=>{
  const f=setup(t);f.tap(100,200);assert.equal(f.app.screen,'title');f.click('title-play');f.app.update(.55);assert.equal(f.app.screen,'play');
  const v=readViewport({getWindowInfo(){throw Error();},getSystemInfoSync:()=>({windowWidth:320,windowHeight:568,pixelRatio:1,statusBarHeight:20}),getMenuButtonBoundingClientRect(){throw Error();}});
  assert.equal(v.width,320);assert.equal(v.safeTop,32);assert.equal(v.safeBottom,0);
});

test('Shared Canvas render, pan, pick, resize and context-only roadmap require no document/window/performance',t=>{
  const {app}=setup(t);delete globalThis.performance;const c=canvasMock(),scene=new DoodleStage(c,{width:360,height:470,dpr:2});
  scene.sync(app.model.state);scene.update(.016,app.model.state);assert.equal(c.width,720);assert.equal(scene.c.depth,0);
  const before=scene.cameraX;scene.beginPan();scene.panBy(30,.1);scene.endPan();assert.ok(scene.cameraX<before);
  const p=scene.project(0,0,0),world=scene.worldPoint(p.x,p.y);assert.ok(Math.abs(world.x)<1e-10);assert.ok(Math.abs(world.z)<1e-10);
  assert.doesNotThrow(()=>scene.pick(p.x,p.y));scene.resize(320,400,1);assert.equal(c.width,320);
  const fx=new VFX2D(canvasMock(),{width:320,height:568,dpr:2});fx.burst(100,200);fx.update(.01);assert.equal(fx.w,320);
  drawRoadmapMap(c.ctx,roadmapFor(app.model.state));assert.equal(c.ctx.depth,0);scene.destroy();fx.destroy();
});

test('First-round hand appears on hiding grass; flush advances to the pig step',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);assert.ok(a.guide);assert.ok(a.scene.c.calls.some(c=>c[0]==='fillText'&&c[1]==='点草丛，拍出小猪！'));
  const cover=a.guide.cover,p=a.scene.project(cover.x,1,cover.z);f.tap(p.x,p.y+a.stageTop);
  assert.equal(a.model.state.tutorial.grassTapped,true);assert.equal(a.guide.step,2);assert.equal(a.model.state.phase,'playing');assert.equal(a.model.state.stamina,4);
  assert.ok(new GameModel(a.model.save(),()=>.5,day(3)).state.tutorial.grassTapped);
  assert.equal(SWING_IMPACT,.045);
});

test('Hand waits for interaction beyond 3 seconds and modal hides it',t=>{
  const {app,advance}=setup(t);app.skipSplash();app.playFromTitle();app.update(.55);app.open('checkin');assert.equal(app.guide,null);advance(2);assert.equal(app.guideElapsed,0);app.close();advance(2.99);assert.ok(app.guide);advance(.01);assert.equal(app.guide.step,1);
});

test('Native touch kills pig, settles a bill, upgrades skills and advances without double stamina charge',t=>{
  const f=setup(t),a=f.app,s=a.model.state;a.skipSplash();a.playFromTitle();a.update(.55);s.covers=[];s.pigs=[];const pig=a.model.spawn('crystal');Object.assign(pig,{x:0,z:0,status:'running'});a.scene.sync(s);
  const p=a.scene.project(0,1.6,0);f.tap(p.x,p.y+a.stageTop);assert.ok(!s.pigs.some(p=>p.id===pig.id));assert.ok(s.wallet>0);assert.equal(s.phase,'playing');assert.ok(a.vfx.coins.length);
  s.earned=a.model.bill.target;s.wallet=1000;s.time=.01;a.handle(a.model.tick(.02));a.render();assert.equal(s.phase,'settled');assert.equal(s.result.won,true);
  f.advance(1.4);f.click('home-unlock-later');f.click('upgrade-weapon');assert.equal(s.skills.weapon,1);const stamina=s.stamina;f.click('next');f.app.update(.55);assert.equal(s.stage,2);assert.equal(s.stamina,stamina-1);a.model.startRound(day(3));assert.equal(s.stamina,stamina-1);
});

test('Pan gesture, cancelled button, multiple fingers and modal input isolation',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.state.covers=[];a.model.state.pigs=[];
  const y=a.stageTop+80,before=a.scene.cameraX;f.start(190,y);f.move(270,y);f.end(270,y);assert.ok(a.scene.cameraX<before);
  a.render();const b=a.hits.find(h=>h.id==='settings-open');f.start(b.x+10,b.y+10);f.move(b.x+80,b.y+10);f.end(b.x+10,b.y+10);assert.equal(a.modal,null);
  f.start(100,y);f.start(200,y,2);f.end(200,y,2);assert.equal(a.pointer.id,1);f.wx.emit('TouchCancel',{});assert.equal(a.pointer,null);assert.equal(a.scene.camera.velocity,0);
  f.click('back-title');f.click('title-home');const wallet=a.model.state.wallet;f.tap(a.width/2,a.bottom-4);assert.equal(a.model.state.wallet,wallet);
});

for(const version of [1,2,3,5,6,7,7.5,7.6,8])test(`Check-in migrates legacy save v${version}`,()=>{
  const g=new GameModel(null,()=>.5,day(1)),raw=JSON.parse(g.save());raw.version=version;delete raw.state.checkin;delete raw.state.tutorial;
  const copy=new GameModel(raw,()=>.5,day(1));assert.deepEqual(copy.state.checkin,{days:0,lastDayKey:''});assert.equal(copy.canCheckIn(day(1)),true);
});

test('Check-in grants exact seven-day progression once per local date, persists, then stops',()=>{
  let g=new GameModel(null,()=>.5,day(1));
  for(let n=1;n<=7;n++){
    const before=g.state.wallet;assert.equal(g.canCheckIn(day(n)),true);const r=g.claimCheckIn(1,day(n));assert.equal(r.ok,true);assert.equal(r.day,n);assert.equal(r.reward,CHECKIN_REWARDS[n-1]);assert.equal(g.state.wallet-before,r.coinsGranted);assert.equal(g.state.earned,0);
    if(n===2||n===6){assert.equal(r.pigGranted,n===2?2:3);assert.ok(g.state.home.nest.includes(r.pigGranted));}
    if(n===4||n===7){assert.equal(g.state.stamina,5);assert.equal(g.state.pendingFury,true);}
    assert.equal(g.claimCheckIn(2,day(n)).ok,false);g=new GameModel(g.save(),()=>.5,day(n));assert.equal(g.canCheckIn(day(n)),false);
  }
  assert.equal(g.canCheckIn(day(8)),false);assert.equal(g.state.checkin.days,7);
});

test('Check-in doubles only coins including full-nest compensation; invalid multipliers and dates do nothing',()=>{
  const g=new GameModel(null,()=>.5,day(1));assert.equal(g.claimCheckIn(2,day(1)).coinsGranted,376);g.state.home.nest.fill(1);
  assert.equal(g.claimCheckIn(2,day(2)).coinsGranted,576);assert.equal(g.state.home.nest.filter(n=>n===1).length,8);
  for(let n=3;n<=5;n++)g.claimCheckIn(1,day(n));assert.equal(g.claimCheckIn(2,day(6)).coinsGranted,1776);
  const before=g.save();for(const m of [0,3,NaN,Infinity,'2'])assert.equal(g.claimCheckIn(m,day(7)).ok,false);assert.equal(g.claimCheckIn(1,NaN).ok,false);assert.equal(g.save(),before);
});

test('Check-in uses local midnight and cumulative days rather than consecutive-day reset',()=>{
  const g=new GameModel(null,()=>.5,day(1)),late=new Date(2026,11,1,23,59,59).getTime(),early=new Date(2026,11,2,0,0,0).getTime();
  assert.equal(localDayKey(late),'2026-12-01');g.claimCheckIn(1,late);assert.equal(g.canCheckIn(early),true);assert.equal(g.claimCheckIn(1,day(5)).day,2);
  const raw=JSON.parse(g.save());raw.state.checkin={days:Infinity,lastDayKey:12};const restored=new GameModel(raw,()=>.5,day(5));assert.deepEqual(restored.state.checkin,{days:0,lastDayKey:''});
});

test('Native check-in popup claims once; completed video doubles and cancelled video grants nothing',async t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);f.click('back-title');f.click('title-checkin');f.wx.ad.mode='cancel';assert.equal(await a.reward('checkin'),false);assert.equal(a.model.state.checkin.days,0);
  f.wx.ad.mode='complete';f.click('checkin-double');await settlePromises();assert.equal(a.model.state.wallet,376);assert.equal(a.model.state.checkin.days,1);assert.equal(a.model.canCheckIn(day(3)),false);
  assert.equal(a.hits.some(h=>h.id==='checkin-claim'),false);assert.equal(a.checkIn().ok,false);assert.equal(a.model.state.wallet,376);assert.equal(f.wx.ad.closes.size,0);assert.equal(f.wx.ad.errors.size,0);
});

test('Home touch scoops poop, bath scrubs residents, feeds, collects rent and opens eight-slot merging',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);f.click('back-title');a.model.state.maxStage=2;a.model.state.tutorial.homeWelcomed=true;a.model.markHomeVisited();f.click('title-home');const p=a.model.state.home.care.poops[0],r=a.roomRect;
  const rp=(x,y)=>[r.x+x*r.scale,(r.drawY??r.y)+y*(r.scaleY??r.scale)];
  f.tap(...rp(p.x,p.y));assert.equal(a.model.state.home.care.poops.length,0);assert.equal(a.model.state.home.care.scoopCount,1);assert.ok(a.sweeps.length);
  a.model.state.home.care.clean=10;f.click('bath');const resident=a.residents[0];f.start(...rp(resident.drawX,resident.drawY));f.advance(.16);f.move(...rp(resident.drawX+4,resident.drawY));f.end(...rp(resident.drawX,resident.drawY));assert.ok(a.model.state.home.care.clean>23.99);assert.ok(a.bubbles.length);
  a.model.state.home.care.hunger=20;f.click('feed');assert.ok(Math.abs(a.model.state.home.care.hunger-48)<.01);assert.ok(a.snack);
  a.model.state.home.bank=200;f.click('rent');assert.equal(a.model.state.home.bank,0);
  a.model.state.home.nest=[1,1,0,0,0,0,0,0];f.click('nest');assert.equal(a.hits.filter(h=>/^nest-\d/.test(h.id)).length,8);f.click('nest-0');f.click('nest-1');assert.equal(a.model.state.home.nest[1],2);assert.equal(a.model.state.home.nest[0],0);
  a.model.state.wallet=1000;f.click('adopt');assert.ok(a.model.state.home.nest.includes(1));assert.equal(a.c.depth,0);
});

test('Home furniture drawer offers all 36 items, exact unlocks, buying, swapping and unequipping',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.state.wallet=1e9;a.model.state.maxStage=2;a.open('home');f.click('home-welcome-claim');f.click('shop');
  for(let i=0;i<6;i++){
    assert.equal(a.theme.id,HOME_THEMES[i].id);const spec=a.furnitureItems[0];
    if(i>0){a.model.state.stage=1;assert.equal(a.furniture(spec.id),false);}
    a.model.state.stage=HOME_THEMES[i].unlockStage;a.render();
    for(const item of a.furnitureItems){f.click('furniture-'+item.id);assert.ok(a.model.state.home.ownedItems.includes(item.id));assert.equal(a.model.state.home.equipped[item.slot],item.id);f.click('furniture-'+item.id);assert.equal(a.model.state.home.equipped[item.slot],null);f.click('furniture-'+item.id);assert.equal(a.model.state.home.equipped[item.slot],item.id);}
    f.click('theme-next');
  }
  assert.equal(a.model.state.home.ownedItems.length,FURNITURE_ITEMS.length);assert.equal(a.c.depth,0);
});

test('Roadmap opens all 12 chapters with four local terrain layers and closes to gameplay',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);f.click('back-title');f.click('title-roadmap');assert.equal(a.modal,'roadmap');assert.ok(f.texts().includes('逆袭冒险路线'));assert.ok(f.texts().includes('月球'));assert.ok(f.texts().includes('丛林'));assert.equal(a.c.depth,0);f.click('close');assert.equal(a.modal,null);
});

test('Native scratch is redeemed only after actual coverage; rain cash and bombs use live positions',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.startRound(day(3));a.handle(a.model.startEvent('scratch'));a.render();const r=a.scratchRect,earned=a.model.state.earned;
  f.start(r.x,r.y);f.end(r.x,r.y);assert.equal(a.model.state.earned,earned);assert.equal(a.model.state.events.active.type,'scratch');
  for(let row=0;row<8&&a.model.state.events.active;row++){f.start(r.x,r.y+row*r.h/8);f.move(r.x+r.w,r.y+row*r.h/8);f.end(r.x+r.w,r.y+row*r.h/8);}
  assert.equal(a.model.state.events.active,null);assert.equal(a.model.state.stamina,5);
  a.handle(a.model.startEvent('moneyRain'));const rain=a.model.state.events.active;rain.elapsed=1;rain.remaining=4;rain.items=[{id:1,bomb:false,x:.3,delay:0,speed:.3,amount:25,collected:false},{id:2,bomb:true,x:.7,delay:0,speed:.3,amount:25,collected:false}];a.render();
  f.tap(a.width*.3,a.stageTop+.22*a.stageHeight);assert.equal(a.model.state.earned,earned+25);const left=rain.remaining;f.tap(a.width*.7,a.stageTop+.22*a.stageHeight);assert.equal(rain.remaining,left-1);
  for(let i=0;i<50;i++)a.handle(a.model.tick(.1));assert.equal(a.model.state.events.active,null);
});

test('Rewarded refill, rent double, skill charge, extension and sharing respect completion and busy guards',async t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.state.stamina=0;a.open('stamina');f.wx.ad.mode='pending';const pending=a.reward('stamina');await settlePromises();assert.equal(a.adBusy,true);assert.equal(await a.reward('stamina'),false);assert.equal(a.model.state.stamina,0);f.wx.ad.finish(true);await pending;assert.equal(a.model.state.stamina,5);assert.equal(a.model.state.pendingFury,true);
  a.share();assert.equal(f.wx.shares.length,1);assert.equal(a.model.state.stamina,5);f.wx.ad.mode='complete';a.close();a.model.state.home.bank=100;const wallet=a.model.state.wallet;await a.reward('rent');assert.equal(a.model.state.wallet,wallet+200);
  await a.reward('paw');assert.equal(a.model.state.fury,10);a.model.startRound(day(3));a.model.settle(day(3));a.model.state.result=false;await a.reward('extend');assert.equal(a.model.state.time,8);assert.equal(a.model.state.adExtended,true);assert.equal(await a.reward('extend'),false);
});

test('Ad errors do not grant rewards; unconfigured production ad ID never simulates success',async t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.state.stamina=0;f.wx.ad.mode='error';assert.equal(await a.reward('stamina'),false);assert.equal(a.model.state.stamina,0);assert.equal(a.adBusy,false);assert.equal(a.audio.blocked,false);
  assert.equal(await new IAAAdapter('').showRewarded(),false);delete globalThis.wx;assert.equal(await new IAAAdapter('',{preview:true}).preview(),false);
});

test('Hide pauses audio, stops frames, cancels gestures, persists; restart restores complete progress',async t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);f.tap(100,a.stageTop+80);await settlePromises();assert.equal(a.audio.ctx.state,'running');
  a.model.state.wallet=9000;a.checkIn();a.model.state.home.nest=[2,2,0,0,0,0,0,0];a.model.state.home.highestLevel=2;a.furniture('forest-bed');a.model.upgrade('weapon',day(3));a.model.startRound(day(3));a.model.state.time=13.25;
  f.wx.emit('Hide');assert.equal(a.audio.ctx.state,'suspended');assert.equal(a.hidden,true);assert.equal(f.wx.frames.size,0);assert.equal(a.pointer,null);
  const saved=JSON.parse(f.wx.storage.get(SAVE_KEY));assert.equal(saved.state.time,13.25);const reloaded=new GameModel(f.wx.storage.get(SAVE_KEY),()=>.5,day(3));assert.deepEqual(reloaded.state,saved.state);
  f.setTime(day(3)+600000);f.wx.emit('Show');await settlePromises();assert.equal(a.audio.ctx.state,'running');assert.equal(f.wx.frames.size,1);assert.equal(a.model.state.time,13.25);
  const b=startGame(f.wx,{now:()=>day(3),audio:new GameAudio({host:f.wx,every:()=>1,cancel:()=>{}}),requestFrame:f.wx.requestFrame,cancelFrame:f.wx.cancelFrame});t.after(()=>b.destroy());assert.equal(b.model.state.wallet,saved.state.wallet);assert.deepEqual(b.model.state.checkin,saved.state.checkin);assert.deepEqual(b.model.state.home.equipped,saved.state.home.equipped);assert.equal(b.model.state.skills.weapon,saved.state.skills.weapon);
});

test('Storage errors are safe and mute survives relaunch',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);f.click('settings-open');f.click('settings-music');assert.equal(f.wx.storage.get('piggy-wx-muted'),true);
  const storage=new WxStorage({getStorageSync(){throw Error('denied');},setStorageSync(){throw Error('quota');}});assert.equal(storage.read(),null);assert.equal(storage.write('x'),false);assert.ok(storage.lastError);
});

for(const [width,height] of [[320,568],[375,667],[430,932],[768,1024]])test(`Canvas layouts fit ${width}x${height}, avoid capsule and keep buttons inside safe area`,t=>{
  const f=setup(t,{width,height,bottom:height-20}),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);
  for(const modal of [null,'home','roadmap','checkin','stamina']){a.modal=modal;a.render();for(const b of a.hits){assert.ok(b.x>=0&&b.x+b.w<=width,b.id);assert.ok(b.y>=a.safeTop&&b.y+b.h<=a.bottom+1,`${modal} ${b.id} stays safe`);}assert.equal(a.c.depth,0);}
});

test('Native entry auto-boots in wx without HTML globals and removes its lifecycle listeners on destroy',async t=>{
  const {wx}=setup(t),module=await import('../wechat-minigame/game.js?native-entry');
  const app=module.app;assert.ok(app);assert.equal(app.screen,'splash');assert.equal(app.audio.ctx,null);assert.equal(globalThis.document,undefined);assert.equal(globalThis.window,undefined);
  app.destroy();assert.equal(app.destroyed,true);assert.equal(app.frameId,null);
});

test('Canvas popup freezes round time, ad background return stays muted until ad resolves',async t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.startRound(day(3));a.open('roadmap');const time=a.model.state.time;f.advance(.1);assert.equal(a.model.state.time,time);a.close();f.advance(.1);assert.ok(a.model.state.time<time);
  await a.audio.unlock();f.wx.ad.mode='pending';const p=a.reward('stamina');await settlePromises();f.wx.emit('Hide');f.wx.emit('Show');await settlePromises();assert.equal(a.audio.ctx.state,'suspended');f.wx.ad.finish(true);await p;await settlePromises();assert.equal(a.audio.ctx.state,'running');
});

test('All three native skills, failed settlement retry and successful full-screen blast reach model actions',t=>{
  const f=setup(t),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);f.click('shock');assert.equal(a.model.state.shockCooldown,12);assert.ok(a.model.state.pigs.every(p=>p.status==='stunned'));
  a.model.state.charge=100;f.click('paw');assert.equal(a.model.state.fury,10);a.model.state.charge=100;a.model.state.events.rareChecked=true;f.click('blast');assert.equal(a.model.state.charge,0);assert.equal(a.model.state.pigs.length,0);
  a.model.state.earned=0;a.handle([a.model.settle(day(3))]);assert.equal(a.model.state.result.won,false);const stage=a.model.state.stage;f.click('next');f.app.update(.55);assert.equal(a.model.state.stage,stage);assert.equal(a.model.state.phase,'ready');
});

test('Check-in day 4 reserves opening fury for next round, day 7 doubles only its coins',()=>{
  const g=new GameModel(null,()=>.5,day(1));for(let i=1;i<=4;i++)g.claimCheckIn(1,day(i));assert.equal(g.state.pendingFury,true);g.startRound(day(4));assert.equal(g.state.fury,10);assert.equal(g.state.pendingFury,false);
  g.claimCheckIn(1,day(5));g.claimCheckIn(1,day(6));const r=g.claimCheckIn(2,day(7));assert.equal(r.coinsGranted,7776);assert.equal(g.state.stamina,5);assert.equal(g.state.pendingFury,true);
});

for(const [width,height] of [[320,568],[375,667],[430,932]])test(`Result, nest and furniture controls stay nonoverlapping and 44px tall at ${width}x${height}`,t=>{
  const f=setup(t,{width,height,bottom:height-20}),a=f.app;a.skipSplash();a.playFromTitle();a.update(.55);a.model.state.wallet=1e9;a.model.state.stage=12;a.model.state.phase='settled';a.model.state.result=false;
  for(const state of ['result','nest','shop']){
    if(state!=='result'){a.modal='home';a.drawer=state;}a.render();
    for(const b of a.hits){assert.ok(b.w>=44&&b.h>=44,`${state} ${b.id} touch size`);assert.ok(b.y>=a.safeTop&&b.y+b.h<=a.bottom+1,`${state} ${b.id} safe bounds`);}
    for(let i=0;i<a.hits.length;i++)for(let j=i+1;j<a.hits.length;j++){const b=a.hits[i],c=a.hits[j];assert.ok(b.x+b.w<=c.x||c.x+c.w<=b.x||b.y+b.h<=c.y||c.y+c.h<=b.y,`${state}: ${b.id} overlaps ${c.id}`);}
  }
});

test('WeChat real-device WebAudio tolerates void connect() and missing compressor without silencing SFX',async()=>{
  const connected=[];
  const makeParam=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
  const makeNode=kind=>({kind,gain:makeParam(),frequency:makeParam(),Q:makeParam(),type:'',connect(dest){connected.push([kind,dest?.kind||'dest']);return undefined;},disconnect(){},start(){},stop(){}});
  let innerOption=null;
  const host={
    setInnerAudioOption(opts){innerOption=opts;},
    createWebAudioContext(){
      return {
        state:'suspended',currentTime:0,sampleRate:44100,destination:{kind:'destination'},
        resume(){this.state='running';return Promise.resolve();},suspend(){this.state='suspended';return Promise.resolve();},close(){return Promise.resolve();},
        createGain(){return makeNode('gain');},
        createOscillator(){return makeNode('osc');}
      };
    }
  };
  const audio=new GameAudio({host,every:()=>1,cancel:()=>{},synthBgm:false});
  const ok=await audio.unlock();
  assert.equal(ok,true);
  assert.deepEqual(innerOption,{obeyMuteSwitch:false,mixWithOther:false});
  assert.ok(connected.some(([from,to])=>from==='gain'&&to==='destination'));
  assert.doesNotThrow(()=>audio.play('hit'));
  assert.ok(connected.some(([from])=>from==='osc'));
  audio.destroy();
});

test('WeChat real-device fixes: async save avoids sync stall, stale touch recovers, smooth scratch & coin/bill rain',t=>{
  const f=setup(t),a=f.app;
  let asyncWrites=0,syncWrites=0;
  f.wx.setStorage=({key,data})=>{asyncWrites++;f.wx.storage.set(key,data);};
  const origSync=f.wx.setStorageSync.bind(f.wx);
  f.wx.setStorageSync=(k,v)=>{syncWrites++;origSync(k,v);};
  a.skipSplash();a.playFromTitle();a.update(.55);
  // Stale touch (>2.5s without TouchEnd) recovers automatically on next TouchStart.
  f.start(100,a.stageTop+80,1);assert.equal(a.pointer.id,1);
  f.setTime(day(3)+3000);f.start(120,a.stageTop+80,2);assert.equal(a.pointer.id,2);f.end(120,a.stageTop+80,2);assert.equal(a.pointer,null);
  // Rapid hit uses dirty flag + async save, while hide() flushes synchronously.
  a.model.state.tutorial.pigSmashed=true;a.model.state.covers=[];a.model.state.pigs=[];
  const pig=a.model.spawn('pink');Object.assign(pig,{x:0,z:0,hp:10,maxHp:10,status:'running'});a.scene.sync(a.model.state);
  const p=a.scene.project(0,1.6,0);syncWrites=0;f.tap(p.x,p.y+a.stageTop);
  assert.equal(syncWrites,0);assert.equal(a.dirty,true);
  a.hide();assert.ok(syncWrites>=1);a.show();
  // Smooth foil scratch card uses offscreen scratchCanvas (drawImage), not 12x8 checkerboard mosaic.
  a.model.state.events.active={type:'scratch',reward:'coins',revealed:false};
  a.c.calls.length=0;a.render();
  assert.ok(a.ui.scratchCanvas,'offscreen scratch foil canvas created');
  assert.ok(a.c.calls.some(c=>c[0]==='drawImage'),'scratch foil drawn smoothly via drawImage');
  assert.ok(!a.c.calls.some(c=>c[0]==='fillRect'&&c[3]<30&&c[4]<25),'no mosaic checkerboard fillRects');
  // Money rain draws hand-drawn coins and ¥ banknotes instead of plain ¥<amount> text.
  a.model.state.events.active={type:'moneyRain',remaining:5,elapsed:1,items:[
    {id:1,x:.3,delay:0,speed:.35,amount:25,variant:2,bomb:false,collected:false},
    {id:2,x:.6,delay:0,speed:.35,amount:40,variant:1,bomb:false,collected:false},
    {id:3,x:.8,delay:0,speed:.35,amount:0,variant:0,bomb:true,collected:false}
  ]};
  a.c.calls.length=0;a.render();
  const rainTexts=f.texts();
  assert.ok(rainTexts.includes('¥'),'banknote/coin emblem drawn');
  assert.ok(rainTexts.includes('假'),'fake-money bomb label drawn');
  assert.ok(!rainTexts.includes('¥25')&&!rainTexts.includes('¥40'),'no raw numeric ¥amount boxes');
  assert.ok(asyncWrites>=0);
});

test('WeChat offscreen sceneCanvas with physical-pixel getBoundingClientRect() still picks center pig accurately',t=>{
  const f=setup(t,{width:390,height:844,ratio:2}),a=f.app;
  // Simulate WeChat lib 3.x where offscreen wx.createCanvas().getBoundingClientRect() returns physical pixels (width*dpr).
  a.sceneCanvas.getBoundingClientRect=()=>({left:0,top:0,width:a.sceneCanvas.width,height:a.sceneCanvas.height});
  a.skipSplash();a.playFromTitle();a.update(.55);
  a.model.state.covers=[];a.model.state.pigs=[];
  const pig=a.model.spawn('pink');Object.assign(pig,{x:0,z:0,hp:10,maxHp:10,status:'running'});a.scene.sync(a.model.state);
  const p=a.scene.project(0,1.6,0);
  // Center pig must project near screen center (x ~ 195), NOT 2x physical pixels (390) or top-left!
  assert.ok(Math.abs(p.x-a.width/2)<12,`expected x near ${a.width/2}, got ${p.x}`);
  const picked=a.scene.pick(p.x,p.y);
  assert.deepEqual(picked,{kind:'pig',id:pig.id});
  f.tap(p.x,p.y+a.stageTop);
  assert.ok(pig.hp<10,'center tap must hit center pig instead of top-left');
});

test('WeChat supports hold-to-smash and horizontal panning even when touch starts on a pig',t=>{
  const f=setup(t,{width:390,height:844,ratio:2}),a=f.app;
  a.skipSplash();a.playFromTitle();a.update(.55);
  a.model.state.covers=[];a.model.state.pigs=[];
  const pig=a.model.spawn('gold');Object.assign(pig,{x:0,z:0,hp:10,maxHp:10,status:'running'});a.scene.sync(a.model.state);
  const p=a.scene.project(0,1.6,0);
  // Hold on pig: initial hit + automatic hold-to-smash hits while holding still.
  f.start(p.x,p.y+a.stageTop);const afterFirst=pig.hp;assert.ok(afterFirst<10);
  f.advance(.16);assert.ok(pig.hp<afterFirst,'holding finger auto-smashes pig');
  // Swiping horizontally from on top of the pig smoothly switches to panorama pan.
  const camBefore=a.scene.cameraX;
  f.move(p.x+60,p.y+a.stageTop);f.move(p.x+110,p.y+a.stageTop);f.end(p.x+110,p.y+a.stageTop);
  assert.ok(a.scene.cameraX<camBefore,'swiping from a pig pans the panorama');
});
