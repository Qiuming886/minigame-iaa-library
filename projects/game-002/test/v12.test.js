import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel, ghostPhased } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { BILLS, THEMES, PIGS, RANK_TITLES, rankFor, billFor, NEST_SLOTS, MERGE_PIGS, SKILLS, SHINY_MESSAGE } from '../src/config.js';
import { roadmapFor, chapterFor } from '../src/progression.js';
import { drawRoadmapMap } from '../src/roadmapView.js';
import { drawMergePig } from '../src/doodleStage.js';
import { sizeOf, pigLift, depthScale } from '../src/panorama.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { wxMock } from './helpers/wechat.js';
import { makeHome, canvasContext } from './helpers/home.js';

const newBills=['丛林露营天幕债','人体工学椅分期债','马尔代夫VIP岛债','便利店包场宵夜债','夜市龙虾王冠债','头等舱升舱账单','游乐场VIP免排队债','搓澡黄金包间债','雀神锦标赛报名债','私教十年至尊卡债','火锅底料股东账单','火星买房首付账单'];
const specials=[['freezer',5,2,48],['magnet',8,3,68],['ghost',11,2,96],['boss',15,10,240]];
const make=(Model=GameModel,stage=1)=>{
  const g=new Model(null,()=>.99,1000);
  Object.assign(g.state,{stage,maxStage:stage,pigs:[],covers:g.makeCovers(stage)});
  g.startRound(1000);g.state.pigs=[];g.state.events.rareChecked=true;g.state.events.halfChecked=true;g.state.events.babyChecked=true;
  return g;
};
const running=(g,type)=>{const p=g.spawn(type);assert.ok(p,type);Object.assign(p,{status:'running',coverId:null,exposedTimer:0});return p;};
const rngFor=initial=>{let seed=initial;return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};};

test('V12 uses V17 targets and adds twelve named bills at rounded 1.52 growth; infinity starts at 25',()=>{
  assert.equal(BILLS.length,24);assert.deepEqual(BILLS.slice(12).map(b=>b.name),newBills);
  assert.deepEqual(BILLS.slice(0,12).map(b=>b.target),[150,420,1050,2400,5200,10500,20000,36000,64000,110000,185000,310000]);
  for(let stage=13;stage<=24;stage++){
    const ratio=billFor(stage).target/billFor(stage-1).target;assert.ok(ratio>=1.519&&ratio<=1.521);
    const g=make(GameModel,stage);assert.equal(g.theme.id,THEMES[(stage-1)%12].id);assert.ok(Number.isFinite(g.stageCoinScale));
  }
  assert.equal(billFor(25).name,'打工人第25月生存账单');assert.equal(billFor(26).name,'打工人第26月生存账单');
  assert.equal(billFor(25).target,Math.round(BILLS[23].target*1.52/500)*500);
});

test('V12 six rank titles cover every boundary and remain at the final rank in endless play',()=>{
  const expected=['吃土实习生','奶茶自由人','摸鱼大师','拆迁暴发户','月球包租公','宇宙猪皇首富'];
  assert.deepEqual(RANK_TITLES.map(r=>r.title),expected);
  for(const [index,[start,end]] of [[1,3],[4,7],[8,11],[12,15],[16,20],[21,99]].entries())for(let stage=start;stage<=end;stage++)assert.equal(rankFor(stage),expected[index]);
});

test('V12 roadmap auto-selects two pages of exactly twelve S-route nodes; 24/24 never resets in endless play',()=>{
  for(let stage=1;stage<=30;stage++){
    const state={stage,maxStage:stage,result:null},p=roadmapFor(state),copy=structuredClone(state);
    assert.equal(p.nodes.length,25);assert.equal(p.chapter,chapterFor(stage));assert.equal(p.pageNodes.length,12);
    assert.equal(p.cleared,Math.min(24,stage-1));assert.match(p.summary,new RegExp(`${p.cleared}/24`));
    const c=canvasContext();drawRoadmapMap({width:340,height:460,getContext:()=>c},p);assert.equal(c.depth,0);
    assert.equal(c.calls.filter(call=>call[0]==='fillText'&&call[1]==='你在这').length,stage<=24?1:0);
    assert.deepEqual(state,copy);
    for(const chapter of [0,1])assert.deepEqual(roadmapFor(state,chapter).pageNodes.map(n=>n.stage),Array.from({length:12},(_,i)=>chapter*12+i+1));
  }
  const paid=roadmapFor({stage:24,maxStage:24,result:true});assert.equal(paid.cleared,24);assert.equal(paid.endless.status,'locked');
  assert.equal(roadmapFor({stage:25,maxStage:25}).endless.status,'current');
});

for(const [host,Model] of [['H5',GameModel],['WeChat',WxModel]]){
  test(`V12 ${host}: rank promotions survive settlement/reload and never repeat on retries`,()=>{
    const g=make(Model);const promotions=[];
    for(let stage=1;stage<=24;stage++){
      const now=1000+(stage-1)*3600000;g.recoverStamina(now);
      g.state.earned=g.bill.target;g.settle(now);assert.equal(g.nextStage(now),true);
      if(g.state.rankPromotion){
        promotions.push(g.state.stage);assert.equal(g.state.rankPromotion,rankFor(g.state.stage));
        g.startRound(now);g.settle(now);
        const copy=new Model(g.save(),()=>.99,now);assert.equal(copy.state.rankPromotion,rankFor(g.state.stage));
        assert.equal(g.nextStage(now),true);assert.equal(g.state.rankPromotion,null); // failed retry
      }
      g.startRound(now);
    }
    assert.deepEqual(promotions,[4,8,12,16,21]);
  });

  test(`V12 ${host}: exact species stats, hard unlock gates (including forced spawn and forged saves), one boss`,()=>{
    assert.equal(Object.keys(PIGS).length,10);
    for(const [type,stage,hp,reward] of specials){
      assert.deepEqual([PIGS[type].unlockStage,PIGS[type].hp,PIGS[type].reward],[stage,hp,reward]);
      const g=make(Model,stage-1);assert.equal(g.spawn(type),null);
      g.state.stage=stage;const p=running(g,type);assert.equal(p.maxHp,Math.round(hp*g.stageHpScale));
      const raw=JSON.parse(g.save());raw.state.stage=stage-1;raw.state.phase='settled';assert.ok(!new Model(raw,()=>.99,1000).state.pigs.some(p=>p.type===type));
    }
    const g=make(Model,15),boss=running(g,'boss');assert.equal(g.spawn('boss'),null);
    const raw=JSON.parse(g.save());raw.state.pigs.push({...boss,id:10000});assert.equal(new Model(raw,()=>.99,1000).state.pigs.filter(p=>p.type==='boss').length,1);
    g.hit(boss.id,1000,{forceKill:true});assert.ok(g.spawn('boss'));
  });

  test(`V12 ${host}: first four stages retain original species, every special is sampled only after unlocking`,()=>{
    for(let stage=1;stage<=16;stage++){
      const g=make(Model,stage),seen=new Set();
      for(let i=0;i<1000;i++){g.state.pigs=[];g.rng=()=>i/1000;const p=g.spawn();assert.ok(p);seen.add(p.type);assert.ok((PIGS[p.type].unlockStage||1)<=stage);}
      for(const [type,unlock] of specials)assert.equal(seen.has(type),stage>=unlock,`${stage}: ${type}`);
    }
  });

  test(`V12 ${host}: debut pig and one-time introduction at stages 5/8/11/15; save/retry cannot replay it`,()=>{
    for(const [type,stage] of specials){
      const g=make(Model,stage);g.state.pigs=[];g.fillTable();assert.ok(g.state.pigs.some(p=>p.type===type));
      assert.match(g.takePigIntro(),new RegExp(PIGS[type].name));assert.equal(g.takePigIntro(),null);
      const copy=new Model(g.save(),()=>.99,1000);assert.equal(copy.takePigIntro(),null);
      copy.settle(1000);copy.nextStage(1000);assert.equal(copy.takePigIntro(),null);
    }
    assert.equal(make(Model,4).takePigIntro(),null);
  });

  test(`V12 ${host}: freezer refunds precisely 2.5 seconds once, including a blast`,()=>{
    for(const blast of [false,true]){
      const g=make(Model,5),pig=running(g,'freezer');g.state.time=.1;g.state.charge=100;
      const events=blast?g.useSkill('blast'):g.hit(pig.id,1000,{forceKill:true});
      assert.equal(g.state.time,2.6);const e=events.find(e=>e.kind==='freezeTime');assert.equal(e.seconds,2.5);assert.equal(e.pig.id,pig.id);
      assert.deepEqual(g.hit(pig.id),[]);assert.equal(g.state.time,2.6);g.tick(.1);assert.ok(g.state.time>2.4);
    }
  });

  test(`V12 ${host}: magnet reveals every distant hidden pig and credits the exact scaled extra burst`,()=>{
    const g=make(Model,8),magnet=running(g,'magnet');g.state.album=['magnet'];
    const hidden=[running(g,'pink'),running(g,'disguise'),running(g,'gold')];
    hidden.forEach((p,i)=>Object.assign(p,{status:'hiding',coverId:g.state.covers[i*3].id,hideClock:3,x:i===0?-5:5,z:2}));
    const wallet=g.state.wallet,events=g.hit(magnet.id,1000,{forceKill:true});
    assert.ok(hidden.every(p=>p.status==='running'&&p.coverId===null&&p.air>0&&p.fear>0&&p.hideClock===0));
    assert.equal(events.filter(e=>e.kind==='flush').length,3);
    const burst=events.find(e=>e.kind==='magnetBurst');assert.equal(burst.amount,Math.ceil(45*g.stageCoinScale));
    assert.equal(g.state.wallet-wallet,events.filter(e=>e.kind==='coins').reduce((sum,e)=>sum+e.amount,0));
  });

  test(`V12 ${host}: ghost cycles 1.6s visible / 0.8s phased, misses do no damage, fury bypasses`,()=>{
    const g=make(Model,11),p=running(g,'ghost');
    for(const [age,phased] of [[0,false],[1.59,false],[1.6,true],[2.39,true],[2.4,false],[4,true]])assert.equal(ghostPhased(age),phased);
    p.age=1.59;g.tick(.01);assert.equal(p.phased,true);
    const hp=p.hp,combo=g.state.combo,charge=g.state.charge,wallet=g.state.wallet;
    const missed=g.hit(p.id,1000,{forceKill:true});assert.equal(missed[0].kind,'phaseMiss');assert.equal(missed[0].text,'溜了!');
    assert.deepEqual([p.hp,g.state.combo,g.state.charge,g.state.wallet],[hp,combo,charge,wallet]);
    const copy=new Model(g.save(),()=>.99,1000);assert.equal(copy.state.pigs.find(q=>q.id===p.id).phased,true);
    p.age=2.39;g.tick(.01);assert.equal(p.phased,false);p.age=1.6;p.phased=true;g.state.fury=10;
    assert.ok(g.hit(p.id,1200,{forceKill:true}).some(e=>e.kind==='break'));
  });

  test(`V12 ${host}: visible ghost destruction pays triple base coins plus normal album bonus`,()=>{
    const g=make(Model,11),p=running(g,'ghost');g.state.album=['ghost'];
    const events=g.hit(p.id,1000,{forceKill:true}),base=Math.ceil(96*g.stageCoinScale*3);
    assert.equal(events.find(e=>e.kind==='break').amount,Math.ceil(Number((base*1.05).toFixed(8))));
  });

  test(`V12 ${host}: boss pays piñata coins on every direct hit and a single large final reward`,()=>{
    const g=make(Model,15),p=running(g,'boss');g.state.album=['boss'];g.state.feverCooldown=10; // Isolate normal piñata damage; V12.1 covers Fever.
    let hits=0,bursts=0,ends=0;
    while(g.state.pigs.includes(p)){
      const wallet=g.state.wallet,events=g.hit(p.id,1000+hits*250);hits++;
      const drip=events.find(e=>e.kind==='bossPinata');assert.equal(drip.amount,Math.ceil(16*g.stageCoinScale));bursts++;
      assert.equal(g.state.wallet-wallet,events.filter(e=>e.kind==='coins').reduce((n,e)=>n+e.amount,0));
      ends+=events.filter(e=>e.kind==='bossBreak').length;assert.ok(hits<=p.maxHp);
    }
    assert.equal(hits,Math.round(10*g.stageHpScale));assert.equal(bursts,hits);assert.equal(ends,1);
  });

  test(`V12 ${host}: nickname trims/truncates by Unicode characters, rejects invalid slots/empty names, survives save`,()=>{
    const g=make(Model),h=g.state.home;g.receiveBaby(1000);
    assert.equal(g.renamePig(0,'  旺财  '),true);assert.equal(h.pigNames[0],'旺财');
    for(const [slot,name] of [[-1,'猪'],[8,'猪'],[.5,'猪'],[1,'猪'],[0,'   '],[0,null],[0,123]]){const save=g.save();assert.equal(g.renamePig(slot,name),false);assert.equal(g.save(),save);}
    assert.equal(g.renamePig(0,'😀😁😂😃😄😅😆'),true);assert.equal(Array.from(h.pigNames[0]).length,6);
    g.renamePig(0,'  一二三四五六七  ');assert.equal(h.pigNames[0],'一二三四五六');
    assert.deepEqual(new Model(g.save(),()=>.99,1000).state.home.pigNames,h.pigNames);
  });

  test(`V12 ${host}: merge prioritizes target nickname, falls back to source, clears source identity before reuse`,()=>{
    for(const target of ['', '元宝']){
      const g=make(Model),h=g.state.home;g.receiveBaby(1000);g.receiveBaby(1000);g.renamePig(0,'旺财');if(target)g.renamePig(1,target);
      g.mergePigs(0,1,1000);assert.equal(h.pigNames[1],target||'旺财');assert.equal(h.pigNames[0],'');assert.equal(h.nest[0],0);
      g.receiveBaby(1000);assert.equal(h.pigNames[0],'');
    }
  });

  test(`V12 ${host}: adoption and merging use strict 10% threshold; either shiny parent guarantees inheritance`,()=>{
    for(const roll of [0,.099999,.1,.999])for(const operation of ['adopt','merge']){
      const g=make(Model),h=g.state.home;g.state.wallet=1000;if(operation==='merge')h.nest=[1,1,0,0,0,0,0,0];g.rng=()=>roll;
      const e=(operation==='adopt'?g.adoptBaby(1000):g.mergePigs(0,1,1000))[0],slot=operation==='adopt'?0:1;
      assert.equal(e.shiny,roll<.1);assert.equal(h.shiny[slot],roll<.1);
    }
    for(const shinySlot of [0,1]){
      const g=make(Model),h=g.state.home;h.nest=[1,1,0,0,0,0,0,0];h.shiny[shinySlot]=true;g.rng=()=>{throw new Error('inherited sparkle needs no reroll');};
      assert.equal(g.mergePigs(0,1,1000)[0].shiny,true);assert.deepEqual(h.shiny,[false,true,false,false,false,false,false,false]);
    }
  });

  test(`V12 ${host}: shiny rent is exactly 1.5x per pig; merge accrues prior rate and offline reload preserves it`,()=>{
    const g=make(Model),h=g.state.home;h.nest=[1,2,0,0,0,0,0,0];h.shiny[0]=true;
    assert.equal(g.nestRatePerMinute,9+16);h.shiny[1]=true;assert.equal(g.nestRatePerMinute,(6+16)*1.5);
    h.nest[1]=1;assert.equal(g.nestRatePerMinute,18);g.mergePigs(0,1,61000);assert.equal(h.bank,18);assert.equal(g.nestRatePerMinute,24);
    const copy=new Model(g.save(),()=>.99,121000);assert.equal(copy.state.home.bank,42);assert.equal(copy.state.home.shiny[1],true);
  });

  test(`V12 ${host}: legacy saves migrate fixed-length name/shiny arrays without losing progress or inventing shinies`,()=>{
    for(const version of [1,2,3,5,6,7,7.5,7.6,8]){
      const g=make(Model,12),raw=JSON.parse(g.save());raw.version=version;raw.state.wallet=456;raw.state.home.nest=[1,2,3];
      delete raw.state.home.shiny;delete raw.state.home.pigNames;
      const copy=new Model(raw,()=>.99,1000);assert.equal(copy.state.wallet,456);assert.equal(copy.state.stage,12);
      assert.deepEqual(copy.state.home.pigNames,Array(NEST_SLOTS).fill(''));assert.deepEqual(copy.state.home.shiny,Array(NEST_SLOTS).fill(false));
      assert.deepEqual(copy.state.home.nest,[1,2,3,0,0,0,0,0]);
    }
    const raw=JSON.parse(make(Model).save());Object.assign(raw.state.home,{nest:[1,0,2],pigNames:['  暴富  ','残留',123,'幽灵'],shiny:[true,true,'true',true]});
    const h=new Model(raw,()=>.99,1000).state.home;assert.deepEqual(h.pigNames,['暴富','','','','','','','']);assert.deepEqual(h.shiny,[true,false,false,false,false,false,false,false]);
  });
}

for(const seed of [1,2,3])test(`V12 complete 24-stage run, seed ${seed}: earned upgrades and five taps/sec, hourly stamina recovery, no ad rewards or forced kills`,t=>{
  let now=1000; t.mock.method(Date,'now',()=>now);
  const g=new GameModel(null,rngFor(seed),now);let clicks=0;
  for(let stage=1;stage<=24;stage++){
    now=1000+(stage-1)*3600000;g.recoverStamina(now);
    assert.equal(g.state.stage,stage);g.startRound(now);
    for(let tick=0;tick<1000&&g.state.phase==='playing'&&g.state.earned<g.bill.target;tick++){
      if(g.state.events.active?.type==='scratch')g.revealScratch();
      if(g.state.events.active?.type==='moneyRain'){g.tick(.1);g.tick(.1);continue;}
      if(g.state.shockCooldown===0)g.useSkill('shock');
      if(g.state.charge>=100)g.useSkill('blast');else if(g.state.charge>=55&&!g.furyActive)g.useSkill('paw');
      const pig=g.state.pigs.find(p=>p.type!=='baby'&&(!p.phased||g.furyActive));
      if(pig)g.hit(pig.id,now+(clicks++)*200,{wallNow:now});g.tick(.1);g.tick(.1);
    }
    assert.equal(g.settle(now).paid,true,`seed ${seed}, stage ${stage}`);
    for(let n=0;n<100;n++){
      const skill=SKILLS.filter(s=>g.state.skills[s.id]<s.max).sort((a,b)=>g.skillCost(a.id)-g.skillCost(b.id))[0];
      if(!skill||!g.upgrade(skill.id))break;
    }
    assert.equal(g.nextStage(now),true);
  }
  assert.equal(g.state.stage,25);assert.ok(clicks<24*125);
});

test('V12 H5 pencil opens an independent form, validation/random/save/cancel work; nickname follows actual slot in room and bubble',t=>{
  const {g,home,$}=makeHome(t);g.state.home.nest=[0,0,0,0,1,0,0,0];home.render();home.syncResidents();
  assert.equal(home.slots[0].rename.hidden,true);assert.equal(home.slots[4].rename.hidden,false);
  home.slots[4].rename.dispatch('click');assert.equal(home.renameOpen,true);assert.equal(home.selected,null);
  home.renameInput.value=' ';$('rename-form').dispatch('submit');assert.equal(home.renameOpen,true);assert.match($('rename-error').textContent,/1–6/);
  $('rename-random').dispatch('click');assert.ok(home.renameInput.value.length>0);
  home.renameInput.value=' 小甜饼 ';$('rename-form').dispatch('submit');assert.equal(g.state.home.pigNames[4],'小甜饼');assert.equal(home.renameOpen,false);
  assert.equal(document.activeElement,home.slots[4].rename);assert.match(home.slots[4].label.textContent,/小甜饼/);
  home.pokeResident(home.residents[0]);assert.match(home.bubble.textContent,/^小甜饼：/);
  home.room.ctx.calls=[];home.drawRoom(0);assert.ok(home.room.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='小甜饼'));
  home.openRename(4);home.renameInput.value='取消这个';$('rename-cancel').dispatch('click');assert.equal(g.state.home.pigNames[4],'小甜饼');
});

test('V12 H5 shiny adoption/merge shows celebration, rate and golden halo on both nest and resident',t=>{
  const {g,home}=makeHome(t);g.rng=()=>0;g.state.wallet=1000;home.adopt.dispatch('click');
  assert.equal(g.state.home.shiny[1],true);assert.ok(home.bubble.textContent.includes(SHINY_MESSAGE));assert.match(home.bubble.textContent,/获得新伙伴/);assert.ok(home.floatTexts.some(t=>t.text===SHINY_MESSAGE));
  assert.match(home.slots[1].label.textContent,/闪光.*\n¥9\/分/);
  home.merge(0,1);assert.equal(g.state.home.shiny[1],true);assert.match(home.slots[1].label.textContent,/¥24\/分/);
  const plain=canvasContext(),shiny=canvasContext();drawMergePig(plain,2,60,50,20,0,1);drawMergePig(shiny,2,60,50,20,0,1,{shiny:true});assert.ok(shiny.calls.length>plain.calls.length);assert.equal(shiny.depth,0);
});

function native(t,width=375,height=812){
  const previous=globalThis.wx,wx=wxMock({width,height,bottom:height-20});globalThis.wx=wx;
  const audio={muted:false,unlock(){},play(){},setMode(){},setBackground(){},destroy(){}};
  const a=new WxGameApp({host:wx,canvas:wx.createCanvas(),width,height,safeTop:80,now:()=>1000,rng:()=>.99,audio,requestFrame:()=>1,cancelFrame(){}});
  t.after(()=>{a.destroy();if(previous===undefined)delete globalThis.wx;else globalThis.wx=previous;});a.skipSplash();a.playFromTitle();a.update(.55);
  const click=id=>{a.render();const r=a.hits.find(r=>r.id===id);assert.ok(r,id);const p={identifier:1,clientX:r.x+r.w/2,clientY:r.y+r.h/2};a.touchStart({touches:[p]});a.touchEnd({changedTouches:[p]});};
  return {a,wx,click};
}

test('V12 native roadmap auto-locates current chapter, switches both ways, and displays rank and 10-species album',t=>{
  const {a,click}=native(t);Object.assign(a.model.state,{stage:16,maxStage:16});click('back-title');click('title-roadmap');assert.equal(a.roadmapChapter,1);
  click('chapter-0');assert.equal(a.roadmapChapter,0);click('chapter-1');assert.equal(a.roadmapChapter,1);click('close');
  a.c.calls=[];a.render();const texts=a.c.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);assert.ok(texts.some(text=>text.includes(rankFor(16))));assert.ok(a.model.state.album.length>0,'entering the stage discovers visible pigs');assert.ok(a.hits.some(h=>h.id==='title-album'));
  a.screen='play';
  Object.assign(a.model.state,{phase:'settled',result:true,rankPromotion:rankFor(16)});a.c.calls=[];a.render();assert.ok(a.c.calls.some(c=>c[1]===`晋升新头衔：${rankFor(16)}！`));
});

for(const [width,height] of [[320,568],[375,812],[430,932]])test(`V12 native ${width}×${height}: pencil/presets/editable modal cancel and custom save; no DOM or out-of-safe-area controls`,t=>{
  const {a,wx,click}=native(t,width,height);a.model.receiveBaby(1000);a.model.state.maxStage=2;click('back-title');click('title-home');click('home-welcome-claim');click('nest');click('rename-0');assert.equal(a.renameSlot,0);
  for(const r of a.hits){assert.ok(r.w>=44&&r.h>=44);assert.ok(r.x>=0&&r.x+r.w<=width);assert.ok(r.y>=80&&r.y+r.h<=a.bottom);}
  click('rename-name-0');assert.equal(a.model.state.home.pigNames[0],'暴富');
  click('rename-0');let options;wx.showModal=o=>{options=o;};click('rename-custom');assert.equal(options.editable,true);
  options.success({confirm:false,content:'不改'});assert.equal(a.model.state.home.pigNames[0],'暴富');
  options.success({confirm:true,content:'  摸鱼王  '});assert.equal(a.model.state.home.pigNames[0],'摸鱼王');assert.equal(a.renameSlot,null);
  click('drawer-close');a.c.calls=[];a.render();assert.ok(a.c.calls.some(c=>c[0]==='fillText'&&c[1]==='摸鱼王'));assert.equal(a.c.depth,0);
  const r=a.residents[0];a.careAt({x:a.roomRect.x+r.x*a.roomRect.scale,y:a.roomRect.y+r.y*a.roomRect.scale},false);assert.match(a.toast.text,/摸鱼王/);
  a.model.rng=()=>0;a.model.state.wallet=1000;a.adopt();assert.ok(a.toast.text.includes(SHINY_MESSAGE));assert.match(a.toast.text,/获得新伙伴/);
});

test('V12 all special silhouettes have finite drawing/picking geometry and 1.45x boss body, phase translucency restores Canvas state',t=>{
  const {a}=native(t);const g=make(GameModel,15);a.scene.sync(g.state);assert.equal(sizeOf('boss'),sizeOf('pink')*1.45);
  const signatures=new Set();
  for(const [type] of specials){
    g.state.covers=[];g.state.pigs=[];const pig=running(g,type);Object.assign(pig,{id:1,x:0,z:0,vx:1});a.scene.c.calls=[];a.scene.update(0,g.state);
    signatures.add(JSON.stringify(a.scene.c.calls));assert.equal(a.scene.c.depth,0);
    const pt=a.scene.project(0,0,0),y=pt.y-pigLift(type)*depthScale(0)/470*a.scene.height;
    assert.deepEqual(a.scene.pick(pt.x,y),{kind:'pig',id:pig.id});
    if(type==='ghost'){const alphas=[];let alpha=a.scene.c.globalAlpha;Object.defineProperty(a.scene.c,'globalAlpha',{get:()=>alpha,set:value=>{alphas.push(value);alpha=value;},configurable:true});pig.phased=true;a.scene.update(0,g.state);assert.equal(a.scene.c.globalAlpha,1);assert.ok(alphas.includes(.3),'phased body must draw translucently');}
  }
  assert.equal(signatures.size,4);
});

test('V12 native effect handlers render all special feedback and synchronize first-arrival notices',t=>{
  const {a}=native(t);Object.assign(a.model.state,{stage:5,maxStage:5});a.announceNewPig();assert.match(a.toast.text,/冰镇摸鱼猪/);
  a.toast=null;a.announceNewPig();assert.equal(a.toast,null);
  const texts=[];a.vfx.text=(x,y,text)=>{assert.ok(Number.isFinite(x)&&Number.isFinite(y));texts.push(text);};
  const p={id:1,type:'boss',x:0,z:0};for(const kind of ['freezeTime','magnetBurst','phaseMiss','bossPinata','bossBreak'])a.handle([{kind,pig:p,amount:1}]);
  for(const label of ['冰冻 +2.5秒!','财神显灵!','溜了!','BOSS 爆金!'])assert.ok(texts.includes(label));assert.ok(a.scene.shakeTime>0);
});

test('V12 both entry points bind model rank, introductions, special effects and ten-species album without external assets',()=>{
  for(const path of ['src/main.js','wechat-minigame/wxApp.js','wechat-minigame/wxUI.js']){
    const code=readFileSync(new URL('../'+path,import.meta.url),'utf8');assert.doesNotMatch(code,/https?:\/\/|\bfetch\s*\(/);
    if(!path.endsWith('wxUI.js'))for(const kind of ['freezeTime','magnetBurst','phaseMiss','bossBreak','SHINY_MESSAGE','takePigIntro'])assert.ok(code.includes(kind),`${path} ${kind}`);
  }
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');for(const id of ['rank-title','result-rank','rank-promotion','rename-input','roadmap-chapter-0','roadmap-chapter-1'])assert.ok(html.includes(`id="${id}"`));
});
