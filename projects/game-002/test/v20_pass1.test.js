import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel, STAMINA_MAX } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { PARCEL_COOLDOWN_MS, PARCEL_STAGES_STEP, PARCEL_REWARDS, DIARY_MIN_OFFLINE_MS, DIARY_TEMPLATES, MERGE_PIGS } from '../src/config.js';
import { weaponPose, WEAPON_SCALE, DoodleStage } from '../src/doodleStage.js';
import { drawParcelBox } from '../src/homeArt.js';
import { makeHome, canvasContext } from './helpers/home.js';
import { wxMock } from './helpers/wechat.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';

const NOW=1_800_000_000_000;
const model=(Model=GameModel)=>{const m=new Model(null,()=>.5,NOW);m.state.stage=m.state.maxStage=2;return m;};
const choose=(m,index)=>{m.rng=()=>(index+.5)/PARCEL_REWARDS.length;};

test('V20 paw tiers have tightened size and face while exact base and bigHammer multipliers survive',()=>{
  assert.equal(WEAPON_SCALE,1.28);
  for(let tier=1;tier<=5;tier++)for(const paw of [false,true]){
    const h={tier,paw,x:180,y:200,z:0};
    const p=weaponPose(h,.1),big=weaponPose({...h,bigHammer:true},.1),isPaw=paw||tier>=3;
    const multiplier=isPaw?(tier===5?1.18:tier>=4?1.1:1.04):1;
    assert.equal(p.size,1.28*multiplier);assert.equal(p.face,(isPaw?23:16)*p.size);
    assert.equal(big.size,1.28*1.22*multiplier);
    assert.ok(Math.abs(big.size/p.size-1.22)<1e-12);
    if(isPaw)assert.ok(p.face<34*1.28*(tier===5?1.52:tier>=4?1.3:1.12));
  }
  const scene=Object.create(DoodleStage.prototype),signatures=new Set();scene.time=.1;
  for(let tier=1;tier<=5;tier++){
    const c=canvasContext();scene.hitMark={tier,x:180,y:200,z:0,time:0};scene.drawWeapon(c,{});
    assert.equal(c.depth,0);signatures.add(JSON.stringify(c.calls));
  }
  assert.equal(signatures.size,5);
});

for(const [platform,Model] of [['H5',GameModel],['WeChat',WxModel]]){
  test(`V20 ${platform}: first parcel is ready, attention is unlock-gated and each opening is single-use`,()=>{
    const m=new Model(null,()=>.5,NOW);
    assert.deepEqual(m.state.home.parcel,{ready:true,nextAt:NOW,opened:0,stagesSince:0});
    assert.equal(m.homeAttention,false);assert.equal(m.openParcel(NOW),null);
    m.state.stage=2;m.markHomeVisited();m.state.home.care.poops=[];
    assert.equal(m.homeAttention,true);choose(m,1);
    assert.equal(m.openParcel(NOW).kind,'stamina');assert.equal(m.homeAttention,false);
    assert.deepEqual(m.state.home.parcel,{ready:false,nextAt:NOW+PARCEL_COOLDOWN_MS,opened:1,stagesSince:0});
    assert.equal(m.openParcel(NOW),null);
  });
  for(let index=0;index<4;index++)test(`V20 ${platform}: ${PARCEL_REWARDS[index].kind} reward accounting`,()=>{
    const m=model(Model);choose(m,index);m.state.home.nest[0]=8;m.state.home.highestLevel=8;
    const before=m.state.wallet,total=m.state.total,rate=m.homeRatePerMinute,result=m.openParcel(NOW);
    assert.deepEqual(Object.keys(result).sort(),['amount','kind','note','title']);
    assert.equal(result.kind,PARCEL_REWARDS[index].kind);
    if(index===0||index===3){
      assert.equal(result.amount,index===0?Math.round(160*m.stageCoinScale):Math.max(80,Math.round(rate*30)));
      assert.equal(m.state.wallet-before,result.amount);assert.equal(m.state.total-total,result.amount);
    }else{
      assert.equal(m.state.wallet,before);assert.equal(m.state.total,total);
      if(index===1){assert.equal(result.amount,2);assert.equal(m.state.stamina,STAMINA_MAX+2);}
      else {assert.equal(result.amount,1);assert.equal(m.state.home.nest[1],1);assert.equal(m.state.home.shiny[1],false);assert.equal(m.state.home.pigNames[1],'');assert.equal(m.state.home.highestLevel,8);}
    }
  });
  test(`V20 ${platform}: full nest falls back to scaled coins, rent has a floor and baby rent is not retroactive`,()=>{
    const m=model(Model);m.state.home.nest.fill(1);choose(m,2);
    const r=m.openParcel(NOW);assert.equal(r.kind,'coins');assert.equal(r.amount,Math.round(220*m.stageCoinScale));
    assert.equal(m.state.wallet,r.amount);assert.equal(m.state.total,r.amount);assert.ok(m.state.home.nest.every(l=>l===1));
    const empty=model(Model);choose(empty,3);assert.equal(empty.openParcel(NOW).amount,80);
    const baby=model(Model);choose(baby,2);baby.openParcel(NOW+60_000);assert.equal(baby.state.home.bank,0);
  });
  test(`V20 ${platform}: cooldown boundary, stage refill, failed rounds and duplicate settlement`,()=>{
    assert.equal(PARCEL_STAGES_STEP,2);assert.equal(PARCEL_COOLDOWN_MS,7_200_000);
    const m=model(Model);choose(m,0);m.openParcel(NOW);
    m.accrueHome(NOW+PARCEL_COOLDOWN_MS-1);assert.equal(m.state.home.parcel.ready,false);
    m.accrueHome(NOW+PARCEL_COOLDOWN_MS);assert.equal(m.state.home.parcel.ready,true);
    m.openParcel(NOW+PARCEL_COOLDOWN_MS);
    m.state.phase='playing';m.state.earned=0;m.settle(NOW+PARCEL_COOLDOWN_MS);
    assert.equal(m.state.home.parcel.stagesSince,0);
    for(let win=1;win<=2;win++){
      assert.ok(m.nextStage(NOW+PARCEL_COOLDOWN_MS));m.state.earned=m.bill.target;
      m.settle(NOW+PARCEL_COOLDOWN_MS);m.settle(NOW+PARCEL_COOLDOWN_MS);
      assert.equal(m.state.home.parcel.ready,win===2);assert.equal(m.state.home.parcel.stagesSince,win%2);
    }
    m.openParcel(NOW+PARCEL_COOLDOWN_MS);assert.equal(m.state.home.parcel.stagesSince,0);
  });
  test(`V20 ${platform}: parcel progress and accumulated stamina survive save/load`,()=>{
    const m=model(Model);choose(m,1);m.openParcel(NOW);
    m.accrueHome(NOW+PARCEL_COOLDOWN_MS);m.openParcel(NOW+PARCEL_COOLDOWN_MS);
    m.state.home.parcel.stagesSince=1;
    const loaded=new Model(m.save(),()=>.5,NOW+PARCEL_COOLDOWN_MS);
    assert.deepEqual(loaded.state.home.parcel,m.state.home.parcel);
    assert.equal(loaded.state.stamina,9);assert.equal(loaded.openParcel(NOW+PARCEL_COOLDOWN_MS),null);
    assert.equal(new Model(m.save(),()=>.5,NOW+2*PARCEL_COOLDOWN_MS).state.home.parcel.ready,true);
  });
  test(`V20 ${platform}: diary unlock and exact ten-minute threshold, placeholders, pending idempotence and single claim`,()=>{
    assert.equal(DIARY_MIN_OFFLINE_MS,600_000);assert.equal(DIARY_TEMPLATES.length,6);
    const m=new Model(null,()=>.5,NOW);assert.equal(m.checkHomeDiary(NOW+DIARY_MIN_OFFLINE_MS),null);
    m.state.stage=2;m.state.home.name='摸鱼屋';m.state.home.nest[0]=1;m.state.home.pigNames[0]='小懒';
    assert.equal(m.checkHomeDiary(NOW-1),null);assert.equal(m.checkHomeDiary(NOW+DIARY_MIN_OFFLINE_MS-1),null);
    for(let i=0;i<DIARY_TEMPLATES.length;i++){
      m.rng=()=>(i+.5)/DIARY_TEMPLATES.length;
      const at=NOW+(i+1)*DIARY_MIN_OFFLINE_MS,entry=m.checkHomeDiary(at);
      assert.equal(entry.coins,Math.max(38,Math.round(68*m.stageCoinScale)));assert.equal(entry.at,at);
      assert.match(entry.text,/摸鱼屋/);assert.match(entry.text,/小懒/);assert.ok(entry.text.includes(String(entry.coins)));assert.doesNotMatch(entry.text,/\{(?:home|pig|coins)\}/);
      assert.strictEqual(m.checkHomeDiary(at+DIARY_MIN_OFFLINE_MS),entry);assert.equal(m.state.home.diary.lastAt,at);
      const before=m.state.wallet,total=m.state.total;assert.deepEqual(m.claimHomeDiary(),{text:entry.text,coins:entry.coins});
      assert.equal(m.state.wallet-before,entry.coins);assert.equal(m.state.total-total,entry.coins);assert.equal(m.claimHomeDiary(),null);
      assert.equal(m.checkHomeDiary(at),null);
    }
  });
  test(`V20 ${platform}: pending and claimed diary persist, unnamed pigs use the shared label`,()=>{
    const m=model(Model),at=NOW+DIARY_MIN_OFFLINE_MS,entry=m.checkHomeDiary(at);
    assert.ok(entry.text.includes(MERGE_PIGS[0].name));
    const loaded=new Model(m.save(),()=>.1,at+1);assert.deepEqual(loaded.state.home.diary,m.state.home.diary);
    assert.deepEqual(loaded.checkHomeDiary(at+2),entry);loaded.claimHomeDiary();
    const claimed=new Model(loaded.save(),()=>.1,at+3);assert.equal(claimed.state.home.diary.pending,null);assert.equal(claimed.claimHomeDiary(),null);
    assert.equal(claimed.state.wallet,entry.coins);assert.equal(claimed.state.total,entry.coins);
  });
  test(`V20 ${platform}: legacy defaults and malformed new save fields are sanitized`,()=>{
    const m=model(Model),raw=JSON.parse(m.save());delete raw.state.home.parcel;delete raw.state.home.diary;
    const legacy=new Model(JSON.stringify(raw),()=>.5,NOW);
    assert.deepEqual(legacy.state.home.parcel,{ready:true,nextAt:NOW,opened:0,stagesSince:0});assert.deepEqual(legacy.state.home.diary,{lastAt:NOW,pending:null});
    const h=m.sanitizeHome({parcel:{ready:'false',opened:-4,nextAt:Infinity,stagesSince:999},diary:{lastAt:Infinity,pending:{text:'bad',coins:Infinity,at:NOW}}},NOW);
    assert.deepEqual(h.parcel,{ready:true,nextAt:NOW,opened:0,stagesSince:1});assert.deepEqual(h.diary,{lastAt:NOW,pending:null});
    for(const value of [null,[],false,'bad']){
      const h=m.sanitizeHome({parcel:value,diary:value},NOW);assert.equal(h.parcel.ready,true);assert.equal(h.diary.pending,null);
    }
  });
}

test('V20 parcel art is deterministic when frozen, animated otherwise, finite and Canvas-balanced',()=>{
  const render=t=>{const c=canvasContext();drawParcelBox(c,68,356,t,2500);assert.equal(c.depth,0);return c.calls;};
  assert.deepEqual(render(0),render(0));assert.notDeepEqual(render(0),render(.5));
  assert.ok(render(0).every(c=>c[0]!=='drawImage'));
});

test('V20 H5 room tap and accessible pill open parcels with feedback; diary opens and claims once',t=>{
  const f=makeHome(t),{home,g,$}=f;choose(g,0);
  $('home-room').dispatch('click',f.point(68,356));assert.equal(g.state.home.parcel.opened,1);
  assert.ok(f.sounds.includes('jackpot'));assert.match($('home-bubble').textContent,/拆开门口快递/);
  assert.ok(home.floatTexts.length);assert.equal($('home-parcel').hidden,true);assert.equal(f.coins.length,1);
  g.state.home.parcel.ready=true;home.render();$('home-parcel').focus();$('home-parcel').dispatch('click');assert.equal(g.state.home.parcel.opened,2);assert.equal(document.activeElement,$('home-close'));
  g.state.home.diary.lastAt=1000-DIARY_MIN_OFFLINE_MS;home.close();home.open();assert.equal($('home-diary').hidden,false);
  assert.equal($('home-diary-text').textContent,g.state.home.diary.pending.text);
  const coins=g.state.home.diary.pending.coins,before=g.state.wallet;$('home-diary-claim').dispatch('click');
  assert.equal(g.state.wallet,before+coins);assert.equal($('home-diary').hidden,true);$('home-diary-claim').dispatch('click');assert.equal(g.state.wallet,before+coins);
  g.state.tutorial.homeWelcomed=false;g.state.home.parcel.ready=true;g.state.home.diary.pending={text:'欢迎之后再读',coins:68,at:1000};home.render();
  assert.equal($('home-diary').hidden,true);assert.equal($('home-parcel').hidden,true);assert.equal(home.openParcel(),null);assert.equal(home.claimHomeDiary(),null);
});

function native(t,width,height,{guide=false,reducedMotion=false}={}){
  const host=wxMock({width,height}),sounds=[],m=model(WxModel);
  Object.assign(m.state.tutorial,{homeWelcomed:true,homeVisited:!guide,homeUnlockSeen:true});m.state.home.diary.lastAt=NOW-DIARY_MIN_OFFLINE_MS;
  const original=globalThis.wx;globalThis.wx=host;t.after(()=>{if(original===undefined)delete globalThis.wx;else globalThis.wx=original;});
  const audio={muted:true,play(k){sounds.push(k);},unlock(){},setMode(){},setBackground(){},destroy(){}};
  const a=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:64,safeBottom:20,model:m,audio,now:()=>NOW,reducedMotion});
  t.after(()=>a.destroy());a.screen='title';a.open('home',true);
  const click=id=>{a.render();const hit=a.hits.find(h=>h.id===id);assert.ok(hit,id);const p={identifier:1,clientX:hit.x+hit.w/2,clientY:hit.y+hit.h/2};a.touchStart({touches:[p]});a.touchEnd({changedTouches:[p]});};
  return {a,host,sounds,click};
}
for(const [w,h] of [[320,568],[375,667],[390,844]])for(const guide of [false,true])test(`V20 native ${w}×${h} guide=${guide}: visible, nonoverlapping touch targets and persisted rewards`,t=>{
  const {a,click,sounds}=native(t,w,h,{guide}),m=a.model;
  assert.ok(m.state.home.diary.pending);assert.equal(a.c.depth,0);
  const targets=a.hits.filter(h=>['home-parcel','home-diary-claim'].includes(h.id));assert.equal(targets.length,2);
  for(const hit of targets){
    if(hit.id==='home-parcel')assert.ok(hit.y>=a.roomRect.y,'parcel stays below diary');
    assert.ok(hit.w>=44&&hit.h>=44);assert.ok(hit.x>=0&&hit.x+hit.w<=w);assert.ok(hit.y>=a.safeTop&&hit.y+hit.h<=a.bottom);
    for(const other of a.hits.filter(h=>h!==hit))assert.ok(hit.x+hit.w<=other.x||other.x+other.w<=hit.x||hit.y+hit.h<=other.y||other.y+other.h<=hit.y,`${hit.id}/${other.id}`);
  }
  choose(m,0);click('home-parcel');assert.equal(m.state.home.parcel.opened,1);assert.ok(sounds.includes('jackpot'));assert.match(a.homeNotice,/拆开门口快递/);
  assert.ok(a.homeReward.text);assert.ok(!a.hits.some(h=>h.id==='home-parcel'));
  const before=m.state.wallet,coins=m.state.home.diary.pending.coins;click('home-diary-claim');assert.equal(m.state.wallet,before+coins);
  assert.equal(m.state.home.diary.pending,null);assert.ok(!a.hits.some(h=>h.id==='home-diary-claim'));
  const saved=new WxModel(a.storage.read(),()=>.5,NOW);assert.equal(saved.state.wallet,m.state.wallet);assert.equal(saved.state.home.parcel.ready,false);assert.equal(saved.state.home.diary.pending,null);
});

test('V20 new shared implementations are synchronized to WeChat and H5 controls are native buttons',()=>{
  for(const name of ['config','model','doodleStage','homeArt'])assert.equal(readFileSync(`src/${name}.js`,'utf8'),readFileSync(`wechat-minigame/src/${name}.js`,'utf8'));
  const html=readFileSync('index.html','utf8');for(const id of ['home-parcel','home-diary-claim'])assert.match(html,new RegExp(`<button id="${id}"[^>]*type="button"`));
});
