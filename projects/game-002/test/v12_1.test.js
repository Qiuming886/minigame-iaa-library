import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel, STAMINA_MAX, localDayKey, SAVE_KEY } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { PERKS, DAILY_QUESTS } from '../src/config.js';
import { DoodleStage, weaponPose, SWING_IMPACT } from '../src/doodleStage.js';
import { VFX2D } from '../src/vfx2d.js';
import { GameAudio } from '../src/audio.js';
import { IAAAdapter } from '../src/iaa.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';

const day=n=>new Date(2026,11,n,12).getTime();
const make=(Model=GameModel,stage=2)=>{
  const m=new Model(null,()=>.99,day(3));m.state.stage=stage;m.state.maxStage=stage;
  m.state.covers=[];m.state.pigs=[];m.state.events={used:[],active:null,halfChecked:true,rareChecked:true,babyChecked:true};
  return m;
};
function pig(m,type='pink',hp=100){
  m.state.pigs=[];const p=m.spawn(type);assert.ok(p);Object.assign(p,{hp,maxHp:hp,shield:0,x:0,z:0,status:'running',coverId:null,exposedTimer:0});return p;
}
function perk(m,id){m.state.perkChoices=[id,...PERKS.filter(p=>p.id!==id).slice(0,2).map(p=>p.id)];assert.equal(m.pickPerk(id),true);m.startRound(day(3));m.state.pigs=[];}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function native(t,{stage=1,width=375,height=812}={}){
  const wx=wxMock({width,height,bottom:height-20});
  const original=Object.fromEntries(['wx','document','window','matchMedia'].map(k=>[k,globalThis[k]]));
  delete globalThis.document;delete globalThis.window;delete globalThis.matchMedia;globalThis.wx=wx;
  t.after(()=>{for(const [k,v] of Object.entries(original))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});const m=make(WxModel,stage);let time=day(3),complete=true;
  const vibrations=[],tracks=[],modes=[];wx.vibrateShort=data=>vibrations.push(data);wx.reportEvent=(name,data)=>tracks.push({name,...data});
  const audio={muted:false,unlock(){},play(){},setMode(mode){modes.push(mode)},setPaused(){},setBackground(){},destroy(){},setMuted(v){this.muted=v}};
  const app=new WxGameApp({host:wx,model:m,canvas:wx.createCanvas(),width,height,safeTop:64,safeBottom:20,now:()=>time,audio,
    iaa:{showRewardedAd:async()=>typeof complete==='function'?await complete():complete},requestFrame:wx.requestFrame,cancelFrame:wx.cancelFrame});
  t.after(()=>app.destroy());app.skipSplash();app.playFromTitle();app.update(.55);
  return {app,m,wx,vibrations,tracks,modes,ad:value=>{complete=value},advance(ms){time+=ms},click(id){app.render();const hit=app.hits.find(h=>h.id===id);assert.ok(hit,id);hit.action();app.render();}};
}

test('V12.1 config defines six named perks and exactly three daily rewards',()=>{
  assert.equal(PERKS.length,6);assert.equal(new Set(PERKS.map(p=>p.id)).size,6);
  assert.deepEqual(DAILY_QUESTS.map(({id,target,coins=0,stamina=0})=>[id,target,coins,stamina]),[['smash',15,180,0],['care',1,0,2],['grow',1,260,0]]);
});

for(const [host,Model] of [['H5',GameModel],['WeChat',WxModel]]){
  test(`V12.1 ${host}: first stage skips perks; rolls are unique, stable and cover all six`,()=>{
    const first=make(Model,1);assert.deepEqual(first.rollPerks(),[]);assert.equal(first.pickPerk('bigHammer'),false);assert.equal(first.pickAllPerks(),false);
    first.state.activePerks=['bigHammer','redbullHamster'];assert.equal(first.hitRadiusScale,1);assert.equal(first.hamsterLevel,0);
    const seen=new Set();
    for(const value of [0,.2,.5,.8,.999]){const m=make(Model);m.rng=()=>value;const choices=m.rollPerks();assert.equal(choices.length,3);assert.equal(new Set(choices).size,3);choices.forEach(id=>seen.add(id));assert.deepEqual(m.rollPerks(),choices);choices.pop();assert.equal(m.state.perkChoices.length,3);}
    assert.equal(seen.size,6);
  });
  test(`V12.1 ${host}: pick one or all offered perks once, persist within round, clear on settlement and retry`,()=>{
    for(const all of [false,true]){
      const m=make(Model),choices=m.rollPerks();assert.equal(m.pickPerk('invalid'),false);
      assert.equal(all?m.pickAllPerks():m.pickPerk(choices[0]),true);assert.deepEqual(m.state.activePerks,all?choices:[choices[0]]);
      assert.equal(m.pickAllPerks(),false);assert.equal(m.pickPerk(choices[1]),false);
      const copy=new Model(m.save(),()=>.99,day(3));assert.deepEqual(copy.state.activePerks,m.state.activePerks);assert.equal(copy.state.perkPicked,true);
      m.startRound(day(3));m.state.fever=4;m.state.feverCooldown=10;m.settle(day(3));
      assert.deepEqual(m.state.activePerks,[]);assert.equal(m.state.fever,0);assert.equal(m.state.perkPicked,false);
      m.state.adDoubled=true;assert.equal(m.nextStage(day(3)),true);assert.equal(m.state.stage,2);assert.equal(m.state.perkChoices.length,3);assert.equal(m.state.adDoubled,false);
    }
  });
  test(`V12.1 ${host}: big hammer actually extends model hit radius by 45 percent`,()=>{
    const m=make(Model);perk(m,'bigHammer');const p=pig(m);assert.equal(m.hitRadiusScale,1.45);
    assert.ok(m.hitPoint(.9,0,1000).some(e=>e.kind==='hit'));assert.equal(p.hp,99);
    assert.deepEqual(m.hitPoint(1.05,0,1100),[]);m.state.activePerks=[];assert.deepEqual(m.hitPoint(.9,0,1200),[]);
  });
  test(`V12.1 ${host}: redbull hamster grants a temporary worker and doubles actual attack frequency`,()=>{
    const m=make(Model);perk(m,'redbullHamster');const p=pig(m);assert.equal(m.state.skills.hamster,0);assert.equal(m.hamsterLevel,1);assert.equal(m.hamsterInterval,1.195);
    m.state.hamsterClock=1.10;m.tick(.1);assert.ok(p.hp<100);assert.equal(m.state.skills.hamster,0);
    m.state.skills.hamster=4;assert.equal(m.hamsterInterval,(2.5-4*.11)/2);
    m.settle(day(3));assert.equal(m.hamsterLevel,4);assert.equal(m.hamsterInterval,2.5-4*.11);
  });
  test(`V12.1 ${host}: critical gold rain adds 30 percent only to a critical shatter`,()=>{
    for(const critical of [true,false]){
      const m=make(Model);perk(m,'critGoldRain');m.state.album=['pink'];const p=pig(m,'pink',1);m.rng=()=>critical?0:.99;
      const events=m.hit(p.id,1000),base=Math.ceil(18*m.stageCoinScale);
      assert.equal(events.find(e=>e.kind==='break').amount,Math.ceil(Number((base*1.05*(critical?1.3:1)).toFixed(8))));
    }
  });
  test(`V12.1 ${host}: boss buster deflects a pan for coins without losing time or combo`,()=>{
    const m=make(Model);perk(m,'bossBuster');Object.assign(m.state,{time:20,combo:7,traps:[{id:999,x:0,z:0}]});
    const events=m.hitTrap(999);assert.equal(events[0].kind,'trapDeflect');assert.equal(m.state.time,20);assert.equal(m.state.combo,7);assert.equal(m.state.wallet,Math.ceil(35*m.stageCoinScale));assert.deepEqual(m.hitTrap(999),[]);
  });
  test(`V12.1 ${host}: combo flow gives two per hit with a 3.5 second window, including flushed pigs`,()=>{
    const m=make(Model);perk(m,'comboFlow');const p=pig(m);m.hit(p.id,1000);assert.equal(m.state.combo,2);m.hit(p.id,4500);assert.equal(m.state.combo,4);m.hit(p.id,8001);assert.equal(m.state.combo,2);
    m.state.covers=[{id:99,x:0,z:0}];Object.assign(p,{status:'hiding',coverId:99});m.flushCover(99,11000);assert.equal(m.state.combo,4);
  });
  test(`V12.1 ${host}: coin magnet and Fever multiply pig income, never unrelated rewards`,()=>{
    const m=make(Model);perk(m,'coinMagnet');m.state.fever=4;
    const p=pig(m);assert.equal(m.award(100,[],p),203);assert.equal(m.award(100,[]),100);assert.equal(m.award(100,[],null,true),203);
    m.state.fever=0;assert.equal(m.award(100,[],p),135);
  });
  test(`V12.1 ${host}: twelfth combo triggers four-second Fever once, cooldown and event pause are respected`,()=>{
    const m=make(Model);m.startRound(day(3));const p=pig(m);const events=[];
    for(let i=0;i<12;i++)events.push(...m.hit(p.id,1000+i*100));
    assert.equal(m.state.combo,12);assert.deepEqual(events.filter(e=>e.kind==='feverStart'),[{kind:'feverStart',duration:4}]);assert.equal(m.state.fever,4);assert.equal(m.state.feverCooldown,10);
    assert.ok(!m.hit(p.id,2300).some(e=>e.kind==='feverStart'));
    m.state.events.active={type:'scratch',reward:'coins'};m.tick(.1);assert.equal(m.state.fever,4);m.state.events.active=null;
    for(let i=0;i<41;i++)m.tick(.1);assert.equal(m.state.fever,0);assert.ok(m.state.feverCooldown>5);
    assert.ok(!m.hit(p.id,2400).some(e=>e.kind==='feverStart'));
    m.state.feverCooldown=.05;m.tick(.1);assert.equal(m.state.feverCooldown,0);assert.ok(m.hit(p.id,2500).some(e=>e.kind==='feverStart'));
  });
  test(`V12.1 ${host}: Fever penetrates helmet and ghost, doubles normal damage and expires cleanly`,()=>{
    const m=make(Model,11);m.startRound(day(3));m.state.fever=4;m.state.feverCooldown=10;const p=pig(m);p.shield=1;
    const events=m.hit(p.id,1000);assert.ok(events.some(e=>e.kind==='shieldBreak'));assert.equal(events.find(e=>e.kind==='hit').damage,2);assert.equal(p.hp,98);
    const ghost=pig(m,'ghost');ghost.phased=true;assert.equal(m.hit(ghost.id,1100).find(e=>e.kind==='hit').damage,2);
    m.state.fever=0;assert.equal(m.hit(ghost.id,1200)[0].kind,'phaseMiss');m.settle(day(3));assert.equal(m.state.feverCooldown,0);
  });
  test(`V12.1 ${host}: round double is successful-settlement only, floors earned and cannot be repeated after reload`,()=>{
    const m=make(Model);m.state.earned=500.9;assert.equal(m.doubleRoundEarnings(),0);m.startRound(day(3));assert.equal(m.doubleRoundEarnings(),0);m.settle(day(3));
    const wallet=m.state.wallet,total=m.state.total;assert.equal(m.doubleRoundEarnings(),500);assert.equal(m.state.wallet,wallet+500);assert.equal(m.state.total,total+500);assert.equal(m.state.earned,500.9);assert.equal(m.doubleRoundEarnings(),0);
    const copy=new Model(m.save(),()=>.99,day(3));assert.equal(copy.doubleRoundEarnings(),0);copy.nextStage(day(3));assert.equal(copy.state.adDoubled,false);
    for(const earned of [0,-1,Infinity,NaN]){Object.assign(copy.state,{phase:'settled',result:true,earned,adDoubled:false});assert.equal(copy.doubleRoundEarnings(),0);}
    Object.assign(copy.state,{phase:'settled',result:false,earned:100});assert.equal(copy.doubleRoundEarnings(),0);
  });
  test(`V12.1 ${host}: daily smash counts actual non-baby destruction once, including chains`,t=>{
    t.mock.method(Date,'now',()=>day(3));const m=make(Model);m.startRound(day(3));
    const p=pig(m,'pink',1);m.hit(p.id);m.hit(p.id);assert.equal(m.state.daily.progress.smash,1);
    const baby=pig(m,'baby',1);m.destroy(baby,[],0);assert.equal(m.state.daily.progress.smash,1);
    const bomb=pig(m,'bomb',1);m.spawn('pink');m.state.pigs[1].x=.2;m.state.pigs[1].z=0;m.state.pigs[1].hp=1;m.destroy(bomb,[],0);assert.equal(m.state.daily.progress.smash,3);
    for(let i=0;i<20;i++)m.destroy(pig(m,'pink',1),[],0);assert.equal(m.state.daily.progress.smash,15);
  });
  test(`V12.1 ${host}: care and growth advance only successful actions; claims do not alter bill earnings`,t=>{
    t.mock.method(Date,'now',()=>day(3));
    for(const action of ['scoopPoop','batheResidents','feedResidents']){const m=make(Model);m[action]();assert.equal(m.state.daily.progress.care,1);}
    const m=make(Model);assert.equal(m.scoopPoop(999,day(3)).ok,false);assert.equal(m.state.daily.progress.care,0);assert.equal(m.upgrade('weapon'),false);assert.equal(m.state.daily.progress.grow,0);
    m.state.wallet=1000;m.upgrade('weapon');assert.equal(m.state.daily.progress.grow,1);const wallet=m.state.wallet;
    assert.deepEqual(m.claimDailyQuest('grow',day(3)),{ok:true,id:'grow',coins:260,stamina:0});assert.equal(m.state.wallet,wallet+260);assert.equal(m.state.earned,0);assert.equal(m.claimDailyQuest('grow',day(3)).ok,false);
    const merged=make(Model);merged.state.home.nest[0]=merged.state.home.nest[1]=1;assert.equal(merged.mergePigs(0,0,day(3)).length,0);merged.mergePigs(0,1,day(3));assert.equal(merged.state.daily.progress.grow,1);
  });
  test(`V12.1 ${host}: local midnight resets progress/claims; attention includes check-in and stamina caps at seven`,t=>{
    // Isolate quest attention from the new lunch subsidy, which has its own coverage.
    t.mock.method(Date,'now',()=>day(3));const m=make(Model);m.state.meals={dayKey:localDayKey(day(3)),claimed:['lunch']};assert.equal(m.dailyAttention,true);m.state.checkin.days=7;assert.equal(m.dailyAttention,false);
    m.feedResidents('apple',day(3));assert.equal(m.dailyAttention,true);assert.deepEqual(m.claimDailyQuest('care',day(3)),{ok:true,id:'care',coins:0,stamina:2});assert.equal(m.state.stamina,STAMINA_MAX+2);assert.equal(m.dailyAttention,false);
    const copy=new Model(m.save(),()=>.99,day(3));assert.equal(copy.state.stamina,7);assert.equal(copy.claimDailyQuest('care',day(3)).ok,false);
    assert.equal(m.claimDailyQuest('care',day(4)).ok,false);assert.equal(m.state.daily.dayKey,'2026-12-04');assert.deepEqual(m.state.daily.claimed,[]);assert.equal(m.state.daily.progress.care,0);
    m.feedResidents('apple',day(4));assert.equal(m.claimDailyQuest('care',day(4)).stamina,0);assert.equal(m.state.stamina,7);
    assert.equal(localDayKey(new Date(2026,11,3,23,59,59).getTime()),'2026-12-03');assert.equal(localDayKey(new Date(2026,11,4,0,0,0).getTime()),'2026-12-04');
  });
  test(`V12.1 ${host}: old and malformed saves migrate without temporary perk or reward leakage`,()=>{
    for(const version of [1,2,3,5,6,7,7.5,7.6,8]){
      const m=make(Model),raw=JSON.parse(m.save());raw.version=version;
      for(const key of ['daily','activePerks','perkChoices','perkPicked','fever','feverCooldown','adDoubled'])delete raw.state[key];
      const copy=new Model(raw,()=>.99,day(3));assert.deepEqual(copy.state.activePerks,[]);assert.equal(copy.state.perkChoices.length,3);assert.equal(copy.state.fever,0);assert.equal(copy.state.adDoubled,false);assert.equal(copy.claimDailyQuest('smash',day(3)).ok,false);
    }
    const raw=JSON.parse(make(Model).save());Object.assign(raw.state,{activePerks:['fake','bigHammer','bigHammer'],perkChoices:['fake'],perkPicked:'true',fever:Infinity,feverCooldown:-20,adDoubled:'true',daily:{dayKey:'2026-12-03',progress:{smash:Infinity,care:-2,grow:999},claimed:['grow','grow','care','fake']}});
    const m=new Model(raw,()=>.99,day(3));assert.deepEqual(m.state.activePerks,[]);assert.deepEqual(m.state.daily.progress,{smash:0,care:0,grow:1});assert.deepEqual(m.state.daily.claimed,['grow']);assert.equal(m.state.fever,0);assert.equal(m.state.adDoubled,false);
    raw.state.stage=1;raw.state.perkPicked=true;assert.deepEqual(new Model(raw,()=>.99,day(3)).state.activePerks,[]);
  });
}

test('V12.1 shared canvas increases picking and hammer size, draws temporary hamster and Fever border',t=>{
  globalThis.wx=wxMock();t.after(()=>delete globalThis.wx);
  const m=make();perk(m,'bigHammer');const p=pig(m),canvas=canvasMock(),scene=new DoodleStage(canvas,{width:360,height:470,dpr:1});scene.sync(m.state);
  const center=scene.project(p.x,1.25,p.z);assert.ok(scene.pick(center.x+58,center.y));m.state.activePerks=[];assert.equal(scene.pick(center.x+58,center.y),null);
  m.state.activePerks=['bigHammer'];scene.swingAt(0,0);assert.equal(scene.hitMark.bigHammer,true);
  const large=weaponPose(scene.hitMark,SWING_IMPACT),small=weaponPose({...scene.hitMark,bigHammer:false},SWING_IMPACT);assert.equal(large.size/small.size,1.22);
  m.state.activePerks=['redbullHamster'];scene.update(.016,m.state);assert.equal(canvas.ctx.depth,0);assert.equal(m.state.skills.hamster,0);
  const fx=new VFX2D(canvas,{width:360,height:640,dpr:1});canvas.ctx.calls=[];fx.update(.016,12,4);assert.ok(canvas.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='暴富 FEVER！'));assert.equal(canvas.ctx.depth,0);
  canvas.ctx.calls=[];fx.update(.016,0,0);assert.ok(!canvas.ctx.calls.some(c=>c[1]==='暴富 FEVER！'));scene.destroy();fx.destroy();
});

test('V12.1 WeChat first-stage has no perk modal; next/retry and reopening saved ready rounds offer exactly three choices',t=>{
  const f=native(t);assert.equal(f.app.modal,null);f.m.state.earned=150;f.m.settle(day(3));f.app.next();f.app.update(.55);assert.equal(f.app.modal,'perks');
  f.app.render();assert.equal(f.app.hits.filter(h=>h.id.startsWith('perk-')).length,4);f.app.close();assert.equal(f.app.modal,'perks');
  f.click('perk-'+f.m.state.perkChoices[0]);assert.equal(f.app.modal,null);assert.equal(f.m.state.phase,'playing');assert.equal(f.tracks.filter(e=>e.name==='game_start').length,1);assert.equal(f.tracks.filter(e=>e.name==='perk_pick').length,1);
  f.m.settle(day(3));f.app.next();f.app.update(.55);assert.equal(f.app.modal,'perks');
});

test('V12.1 WeChat all-perks video cancels/errors safely, locks input, and rewards once on completion',async t=>{
  const f=native(t,{stage:2}),choices=[...f.m.state.perkChoices];f.ad(false);assert.equal(await f.app.reward('perks'),false);assert.deepEqual(f.m.state.activePerks,[]);
  f.ad(()=>{throw Error('no fill')});assert.equal(await f.app.reward('perks'),false);assert.equal(f.app.adBusy,false);
  let finish;f.ad(()=>new Promise(r=>finish=r));const pending=f.app.reward('perks');assert.equal(f.app.adBusy,true);f.app.update(.1);assert.equal(f.m.state.phase,'ready');assert.equal(f.app.pickPerk(choices[0]),false);assert.equal(await f.app.reward('perks'),false);
  finish(true);assert.equal(await pending,true);assert.deepEqual(f.m.state.activePerks,choices);assert.equal(f.m.state.phase,'playing');assert.equal(f.tracks.filter(e=>e.name==='ad_reward').length,1);assert.equal(await f.app.reward('perks'),false);
});

test('V12.1 WeChat settlement video pays exactly once, saves and flies coins; failures hide the action',async t=>{
  const f=native(t);f.m.markHomeUnlockSeen();f.m.state.earned=150;f.m.settle(day(3));f.app.render();assert.ok(f.app.hits.some(h=>h.id==='double-earnings'));
  f.ad(false);assert.equal(await f.app.reward('double'),false);assert.equal(f.m.state.wallet,0);
  f.ad(true);assert.equal(await f.app.reward('double'),true);assert.equal(f.m.state.wallet,150);assert.equal(f.app.vfx.coins.length,12);assert.equal(JSON.parse(f.wx.storage.get(SAVE_KEY)).state.adDoubled,true);assert.equal(await f.app.reward('double'),false);
  f.app.render();assert.ok(!f.app.hits.some(h=>h.id==='double-earnings'));f.m.state.result=false;f.m.state.adDoubled=false;f.app.render();assert.ok(!f.app.hits.some(h=>h.id==='double-earnings'));
});

test('V12.1 WeChat vibration chooses medium over light, throttles 40ms, skips mute/background and tolerates unsupported APIs',t=>{
  const f=native(t),p=pig(f.m);f.app.handle([{kind:'hit',pig:{...p}},{kind:'break',pig:{...p},amount:1}]);assert.deepEqual(f.vibrations,[{type:'medium'}]);
  assert.equal(f.app.vibrate('light'),false);f.advance(39);assert.equal(f.app.vibrate('light'),false);f.advance(1);assert.equal(f.app.vibrate('light'),true);
  f.advance(40);f.app.audio.muted=true;assert.equal(f.app.vibrate('medium'),false);f.app.audio.muted=false;f.app.hide();assert.equal(f.app.vibrate('medium'),false);f.app.show();
  f.wx.vibrateShort=()=>{throw Error('unsupported')};assert.equal(f.app.vibrate('light'),false);delete f.wx.vibrateShort;assert.equal(f.app.vibrate('light'),false);
  f.wx.reportEvent=()=>{throw Error('unsupported')};assert.doesNotThrow(()=>f.app.track('game_start'));delete f.wx.reportEvent;assert.doesNotThrow(()=>f.app.track('game_start'));
});

for(const kind of ['hit','shieldBreak','trapHit','trapDeflect','feverStart'])test(`V12.1 WeChat ${kind} reaches the required short vibration`,t=>{
  const f=native(t),event={kind,pig:{x:0,z:0},trap:{x:0,z:0}};f.app.handle([event]);assert.equal(f.vibrations[0].type,kind==='hit'?'light':'medium');
});

test('V12.1 WeChat funnel records starts, clears/fails, care and successful daily claims only',t=>{
  const f=native(t);f.m.startRound(day(3));f.app.handle([]);f.app.handle([]);assert.equal(f.tracks.filter(e=>e.name==='game_start').length,1);
  f.app.handle([f.m.settle(day(3))]);f.app.handle([f.m.settle(day(3))]);assert.equal(f.tracks.filter(e=>e.name==='stage_fail').length,1);
  f.app.next();f.app.update(.55);f.m.startRound(day(3));f.app.handle([]);f.m.state.earned=150;f.app.handle([f.m.settle(day(3))]);assert.equal(f.tracks.filter(e=>e.name==='stage_clear').length,1);
  f.app.scoop();f.app.feed();f.app.claimDaily('care');f.app.claimDaily('care');f.app.claimDaily('smash');
  assert.deepEqual(f.tracks.filter(e=>e.name==='home_care').map(e=>e.action),['scoop','feed']);assert.equal(f.tracks.filter(e=>e.name==='daily_claim').length,1);
  f.app.open('checkin');f.click('welfare-daily');assert.equal(f.app.welfareTab,'daily');assert.ok(f.app.c.calls.some(c=>c[0]==='fillText'&&c[1]==='已领取'));
});

test('V12.1 WeChat Fever keeps rush music even at zero combo; modal time and Fever are frozen',t=>{
  const f=native(t);f.m.startRound(day(3));f.m.state.fever=4;f.m.state.combo=0;f.app.update(.1);assert.equal(f.modes.at(-1),'rush');
  f.app.open('checkin');const time=f.m.state.time,fever=f.m.state.fever;f.app.update(.1);assert.equal(f.m.state.time,time);assert.equal(f.m.state.fever,fever);assert.equal(f.modes.at(-1),'chill');
});

for(const [width,height] of [[320,568],[375,667],[390,844]])test(`V12.1 WeChat ${width}×${height} perk/welfare/result targets stay inside safe bounds`,t=>{
  const f=native(t,{stage:2,width,height});
  for(const modal of ['perks','checkin',null])for(const tab of ['checkin','daily']){
    f.app.modal=modal;f.app.welfareTab=tab;if(!modal){f.m.state.earned=450;f.m.settle(day(3));}f.app.render();
    for(const hit of f.app.hits){assert.ok(hit.x>=0&&hit.x+hit.w<=width,hit.id);assert.ok(hit.y>=f.app.safeTop&&hit.y+hit.h<=f.app.bottom+1,`${hit.id}: ${hit.y+hit.h}`);assert.ok(hit.h>=44,hit.id);}
  }
});

test('V12.1 H5 first stage is unobstructed, next opens perk modal, blocks gameplay and starts immediately after picking',async t=>{
  const f=await h5Fixture(t);assert.equal(f.el('perk-modal').hidden,true);assert.equal(f.el('welfare-modal').hidden,true);
  Object.assign(f.state,{phase:'settled',result:true,earned:150});f.el('next').dispatch('click');f.finishTransition();assert.equal(f.state.stage,2);assert.equal(f.el('perk-modal').hidden,false);assert.equal(f.el('perk-choices').children.length,3);
  const time=f.state.time;f.frame(performance.now()+100);assert.equal(f.state.time,time);f.el('home-open').dispatch('click');assert.equal(f.el('home-modal').hidden,true);
  f.el('perk-choices').children[0].dispatch('click');assert.equal(f.state.phase,'playing');assert.equal(f.el('perk-modal').hidden,true);assert.equal(f.state.activePerks.length,1);
});

test('V12.1 H5 all-perks ad completion/cancel uses real handlers and blocks concurrent single-pick',async t=>{
  let complete;t.mock.method(IAAAdapter.prototype,'showRewardedAd',()=>new Promise(r=>complete=r));
  const m=make();m.rollPerks();const f=await h5Fixture(t,m),choices=[...f.state.perkChoices];f.el('title-play').dispatch('click');f.finishTransition();f.el('perk-all').dispatch('click');f.el('perk-choices').children[0].dispatch('click');assert.equal(f.state.perkPicked,false);
  complete(false);await flush();assert.deepEqual(f.state.activePerks,[]);assert.equal(f.el('perk-modal').hidden,false);
  f.el('perk-all').dispatch('click');complete(true);await flush();assert.deepEqual(f.state.activePerks,choices);assert.equal(f.state.phase,'playing');assert.equal(f.el('perk-modal').hidden,true);
});

test('V12.1 H5 settlement double blocks next during ad, grants once and persists, with coin flight',async t=>{
  let complete;t.mock.method(IAAAdapter.prototype,'showRewardedAd',()=>new Promise(r=>complete=r));
  const m=make(GameModel,1);m.state.earned=150;m.settle();const f=await h5Fixture(t,m);f.el('home-unlock-later').dispatch('click');assert.equal(f.el('double-earnings').hidden,false);
  f.el('double-earnings').dispatch('click');f.el('next').dispatch('click');f.finishTransition();assert.equal(f.state.stage,1);complete(false);await flush();assert.equal(f.state.wallet,0);
  f.el('double-earnings').dispatch('click');complete(true);await flush();assert.equal(f.state.wallet,150);assert.equal(f.state.adDoubled,true);assert.equal(f.el('double-earnings').hidden,false);assert.equal(f.el('double-earnings').disabled,true);assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.adDoubled,true);assert.ok(f.flights.length>0);
});

test('V12.1 H5 welfare tabs combine seven check-ins and three task claims with pause/focus return',async t=>{
  t.mock.method(Date,'now',()=>day(3));const m=make(GameModel,1);m.feedResidents();m.state.phase='playing';const f=await h5Fixture(t,m);
  f.el('welfare-open').dispatch('click');assert.equal(f.el('welfare-modal').hidden,false);assert.equal(f.el('checkin-days').children.length,7);assert.equal(f.el('daily-quests').children.length,3);
  const time=f.state.time;f.frame(performance.now()+50);assert.equal(f.state.time,time);f.el('welfare-daily').dispatch('click');assert.equal(f.el('welfare-daily-panel').hidden,false);
  f.el('daily-quests').children[1].children[1].dispatch('click');assert.equal(f.state.stamina,7);assert.deepEqual(f.state.daily.claimed,['care']);
  f.el('welfare-checkin').dispatch('click');f.el('checkin-claim').dispatch('click');await flush();assert.equal(f.state.checkin.days,1);assert.equal(f.state.wallet,196);
  f.el('welfare-close').dispatch('click');assert.equal(document.activeElement,f.el('welfare-open'));assert.equal(f.el('welfare-modal').hidden,true);
});

test('V12.1 shared source files are byte-for-byte synchronized to WeChat',()=>{
  for(const file of ['config','model','doodleStage','vfx2d'])assert.equal(readFileSync(`src/${file}.js`,'utf8'),readFileSync(`wechat-minigame/src/${file}.js`,'utf8'));
});

test('V12.1 smash daily pays 180 once, survives reload and expires across local midnight',t=>{
  t.mock.method(Date,'now',()=>day(3));const m=make();m.startRound(day(3));
  for(let i=0;i<15;i++)m.destroy(pig(m,'pink',1),[],0);
  const wallet=m.state.wallet,total=m.state.total,earned=m.state.earned;
  assert.deepEqual(m.claimDailyQuest('smash',day(3)),{ok:true,id:'smash',coins:180,stamina:0});assert.equal(m.state.wallet,wallet+180);assert.equal(m.state.total,total+180);assert.equal(m.state.earned,earned);
  assert.equal(new GameModel(m.save(),()=>.99,day(3)).claimDailyQuest('smash',day(3)).ok,false);
  const copy=new GameModel(m.save(),()=>.99,day(4));assert.equal(copy.state.daily.progress.smash,0);assert.deepEqual(copy.state.daily.claimed,[]);
});

test('V12.1 a pending all-perks reward safely resumes after background; zero stamina still opens supply',async t=>{
  const f=native(t,{stage:2});f.m.state.stamina=0;let finish;f.ad(()=>new Promise(r=>finish=r));const pending=f.app.reward('perks');f.app.hide();finish(true);
  assert.equal(await pending,true);assert.equal(f.m.state.perkPicked,true);assert.equal(f.m.state.phase,'ready');assert.equal(f.app.modal,'stamina');assert.equal(f.vibrations.length,0);f.app.show();
});

test('V12.1 destroyed native app cannot receive late ad reward or telemetry',async t=>{
  const f=native(t,{stage:2});let finish;f.ad(()=>new Promise(r=>finish=r));const pending=f.app.reward('perks');f.app.destroy();finish(true);assert.equal(await pending,false);assert.equal(f.m.state.perkPicked,false);assert.equal(f.tracks.length,0);
});

test('V12.1 H5 welfare refreshes its task rows at local midnight',async t=>{
  let now=day(3);t.mock.method(Date,'now',()=>now);const m=make(GameModel,1);m.feedResidents();const f=await h5Fixture(t,m);
  f.el('welfare-open').dispatch('click');f.el('welfare-daily').dispatch('click');assert.equal(f.el('daily-quests').children[1].children[1].textContent,'领取');
  now=day(4);f.frame(performance.now()+40);assert.equal(f.el('daily-quests').children[1].children[1].textContent,'未完成');assert.equal(f.state.daily.dayKey,'2026-12-04');
});

test('V12.1 H5 Fever switches to rush and keeps its celebration off the welfare modal',async t=>{
  const modes=[],fevers=[];t.mock.method(GameAudio.prototype,'setMode',m=>modes.push(m));t.mock.method(VFX2D.prototype,'update',(dt,combo,fever)=>fevers.push(fever));
  const f=await h5Fixture(t);f.el('title-screen').hidden=true;Object.assign(f.state,{phase:'playing',fever:4,time:20});f.frame(performance.now()+30);assert.equal(modes.at(-1),'rush');assert.ok(fevers.at(-1)>0);
  f.el('welfare-open').dispatch('click');f.frame(performance.now()+60);assert.equal(modes.at(-1),'chill');assert.equal(fevers.at(-1),0);
});
