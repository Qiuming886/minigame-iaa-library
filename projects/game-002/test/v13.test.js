import { titleRoomLayout } from '../src/doodleStage.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ICONS, iconSVG, drawIcon } from '../src/icons.js';
import { titleLogoSVG, drawTitleLogo } from '../src/titleLogo.js';
import { titleHit, titleCopy, TITLE_CAST } from '../src/titleView.js';
import { journeyFor, journeySVG, drawJourney, WIN_CELEBRATION_SECONDS } from '../src/journey.js';
import { furnitureAt } from '../src/homeResidents.js';
import { GameModel, localDayKey } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { SKILLS } from '../src/config.js';
import { GameAudio, SFX_KINDS } from '../src/audio.js';
import { VFX2D } from '../src/vfx2d.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { makeHome } from './helpers/home.js';
import { h5Fixture } from './helpers/h5.js';
import { setup as audioSetup } from './helpers/audio.js';
const NOW=new Date(2026,11,3,23,59,59).getTime();
const rngFor=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function native(t,options={}){
  const wx=wxMock({width:390,height:844}),sounds=[],audio={muted:false,unlock(){this.unlocked=true;},play:(...a)=>sounds.push(a),setMuted(v){this.muted=v;},setMode(){},setBackground(){},destroy(){}};
  const originalWx=globalThis.wx;globalThis.wx=wx;t.after(()=>{if(originalWx===undefined)delete globalThis.wx;else globalThis.wx=originalWx;});
  const app=new WxGameApp({host:wx,canvas:wx.createCanvas(),width:390,height:844,safeTop:64,safeBottom:20,now:()=>NOW,audio,...options});
  t.after(()=>app.destroy());app.skipSplash();
  const touch=(x,y)=>({identifier:1,clientX:x,clientY:y});
  const start=(x,y)=>app.touchStart({touches:[touch(x,y)]}),move=(x,y)=>app.touchMove({touches:[touch(x,y)]}),end=(x,y)=>app.touchEnd({changedTouches:[touch(x,y)]});
  const click=id=>{app.render();const b=app.hits.find(h=>h.id===id);assert.ok(b,id);start(b.x+b.w/2,b.y+b.h/2);end(b.x+b.w/2,b.y+b.h/2);};
  return {app,sounds,audio,click,start,move,end};
}

test('V13 shipped UI and data contain no system Emoji or external assets',()=>{
  const files=['index.html','styles.css',...readdirSync('src').filter(f=>f.endsWith('.js')).map(f=>'src/'+f),...readdirSync('wechat-minigame').filter(f=>f.endsWith('.js')).map(f=>'wechat-minigame/'+f)];
  for(const file of files){const source=readFileSync(file,'utf8');assert.doesNotMatch(source,/[\p{Extended_Pictographic}\uFE0F]/u,file);assert.doesNotMatch(source,/(?:src|href)=["']https?:/i,file);}
});
test('V13 all 17 specified icons share SVG stroke tokens and draw natively without DOM or Path2D',()=>{
  for(const name of ['coin','bolt','home','map','gift','book','music','muted','reset','mallet','tub','broom','apple','video','crown','sparkle','pen']){
    assert.ok(ICONS[name]);const svg=iconSVG(name);assert.match(svg,/stroke="#2b2420" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/);assert.match(svg,/aria-hidden="true"/);
    const c=canvasMock().ctx;drawIcon(c,name,2,3,44);assert.ok(c.calls.some(q=>q[0]==='stroke'));assert.equal(c.depth,0);
  }
});
test('V13 logo has embedded pig, coin and badge without bitmap assets',()=>{
  const svg=titleLogoSVG();assert.match(svg,/暴富小猪罐/);assert.doesNotMatch(svg,/<image/);assert.match(svg,/data-icon="pig"/);assert.match(svg,/data-icon="coin"/);
  const c=canvasMock().ctx;drawTitleLogo(c,0,0,340);assert.equal(c.depth,0);assert.ok(c.calls.filter(q=>q[0]==='stroke').length>=15);
});
test('V13 oink has two warm filtered nasal glides and increasing coin landing pitches',async()=>{
  assert.ok(SFX_KINDS.includes('oink'));const {a}=audioSetup();a.synthBgm=false;await a.unlock();a.play('oink');
  const osc=a.ctx.nodes.filter(n=>n.kind==='osc');assert.deepEqual(osc[0].frequency.events.map(e=>e[1]),[185,295,215]);assert.deepEqual(osc[1].frequency.events.map(e=>e[1]),[235,345]);
  assert.ok(osc[1].startTime>osc[0].startTime);assert.ok(a.ctx.nodes.filter(n=>n.kind==='filter'&&n.type==='bandpass').length>=2);
  const pitches=[];for(const i of [0,3,7]){a.ctx.currentTime+=.1;a.play('coinLand',i);pitches.push(a.ctx.nodes.filter(n=>n.kind==='osc').at(-2).frequency.events[0][1]);}assert.ok(pitches[0]<pitches[1]&&pitches[1]<pitches[2]);await a.destroy();
});
for(const {kind,x,y} of TITLE_CAST)test(`V13 H5 cover poke ${kind}: scaled hit, unlock, sound, does not start round`,async t=>{
  assert.equal(titleHit(x,y),kind);const f=await h5Fixture(t),sounds=[];let unlock=0;t.mock.method(GameAudio.prototype,'unlock',()=>unlock++);t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
  f.el('title-art').dispatch('click',{clientX:x,clientY:y+titleRoomLayout(360,470).castY});
  assert.ok(unlock);assert.ok(sounds.includes(kind==='hamster'?'poke':'oink'));assert.equal(f.el('title-screen').hidden,false);assert.equal(f.state.phase,'ready');assert.equal(f.state.stamina,5);
});
test('V13 H5 title music button persists and synchronizes both switches; keyboard cover works',async t=>{
  const f=await h5Fixture(t);f.el('title-music').dispatch('click');assert.equal(f.storage.get('piggy-muted'),'true');assert.match(f.el('mute').innerHTML,/data-icon="muted"/);
  f.el('title-music').dispatch('click');assert.equal(f.storage.get('piggy-muted'),'false');assert.match(f.el('title-music').innerHTML,/data-icon="music"/);
  assert.match(f.el('title-play').innerHTML,/<b>马上开砸！<\/b>/);assert.equal(f.el('title-ticket').textContent,'第 1 关 · 涂鸦丛林');
  const sounds=[];t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));f.el('title-art').dispatch('keydown',{key:'Enter'});assert.ok(sounds.includes('oink'));assert.equal(titleHit(0,0),null);
});
test('V13 native cover uses all three hit targets and independent music switch',t=>{
  const f=native(t);for(const kind of ['pink','gold','hamster']){f.click('title-poke-'+kind);assert.equal(f.app.screen,'title');assert.ok(Object.hasOwn(f.app.titlePokes,kind));}
  assert.deepEqual(f.sounds.map(s=>s[0]),['hit','oink','oink','poke']);f.click('title-settings');f.click('settings-music');assert.equal(f.audio.muted,true);assert.equal(f.app.model.state.stamina,5);
});
test('V13 coin batches bounce then follow arcs to exact HUD center, arrive once and make gold stars',()=>{
  const fx=new VFX2D(canvasMock(),{width:390,height:844,dpr:1}),arrivals=[];fx.coinFlight(230,500,28,24,8,i=>arrivals.push(i));
  assert.equal(fx.coins.length,8);assert.ok(fx.coins.every(c=>c.phase==='pop'&&c.tx===28&&c.ty===24));
  for(let i=0;i<35;i++)fx.update(.02);assert.ok(fx.coins.some(c=>c.phase==='fly'));
  for(let i=0;i<50;i++)fx.update(.02);assert.equal(fx.coins.length,0);assert.deepEqual([...arrivals].sort((a,b)=>a-b),[0,1,2,3,4,5,6,7]);fx.update(.1);assert.equal(arrivals.length,8);fx.destroy();
});
test('V13 H5 win plays out full timer, settles at zero, waits 1.4 seconds, then animates clickable journey',async t=>{
  const f=await h5Fixture(t);f.el('title-play').dispatch('click');f.finishTransition();const sounds=[];t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
  Object.assign(f.state,{phase:'playing',earned:150,wallet:150,total:150,time:10});f.state.events.halfChecked=true;f.state.events.babyChecked=true;const start=performance.now();f.frame(start+50);
  assert.equal(f.state.phase,'playing');assert.equal(f.el('result').hidden,true);
  f.state.time=.01;f.frame(start+100);
  assert.equal(f.state.phase,'settled');assert.equal(f.el('result').hidden,true);assert.equal(f.state.earned,150);assert.equal(sounds.filter(s=>s==='win').length,1);
  for(let i=3;i<=21;i++)f.frame(start+i*50);assert.equal(f.el('result').hidden,true);
  for(let i=22;i<=32;i++)f.frame(start+i*50);assert.equal(f.el('result').hidden,false);assert.equal(f.state.earned,150);assert.equal(sounds.filter(s=>s==='win').length,1);
  assert.match(f.el('result-journey').innerHTML,/journey-paid.*data-icon="pig"/);f.el('home-unlock-later').dispatch('click');f.el('result-journey').dispatch('click');assert.equal(f.el('roadmap-modal').hidden,false);
});
test('V13 native celebration is idempotent, pauses when hidden and reveals result after full delay',t=>{
  const f=native(t),a=f.app;a.playFromTitle();a.update(.55);a.model.startRound(NOW);Object.assign(a.model.state,{earned:150,wallet:150,time:10});a.model.state.events.halfChecked=true;a.model.state.events.babyChecked=true;a.update(.05);
  assert.equal(a.model.state.phase,'playing');a.model.state.time=.01;a.update(.05);
  assert.equal(a.celebrationRemaining,WIN_CELEBRATION_SECONDS);assert.ok(a.vfx.items.some(p=>p.type==='winStamp'));assert.ok(!a.hits.some(h=>h.id==='next'));
  a.handle([a.model.settle(NOW)]);assert.equal(f.sounds.filter(s=>s[0]==='win').length,1);a.hide();a.update(10);assert.equal(a.celebrationRemaining,1.4);a.show();
  a.update(1.39);assert.ok(!a.hits.some(h=>h.id==='next'));a.update(.01);f.click('home-unlock-later');assert.ok(a.hits.some(h=>h.id==='result-back-title'));assert.ok(!a.hits.some(h=>h.id==='result-map'));assert.ok(a.hits.some(h=>h.id==='next'));assert.equal(a.model.state.earned,150);
});
for(const [stage,result,to] of [[1,true,2],[12,true,13],[24,true,25],[25,true,26],[7,false,7]])test(`V13 journey ${stage}/${result} has correct next station`,()=>{
  const state={stage,result},j=journeyFor(state);assert.equal(j.to.stage,to);assert.equal(j.paid,result);assert.match(journeySVG(state),new RegExp(`第 ${to} 关`));
  const a=canvasMock().ctx,b=canvasMock().ctx;drawJourney(a,state,0,0,340,0);drawJourney(b,state,0,0,340,1.4);assert.equal(a.depth,0);assert.equal(b.depth,0);if(result)assert.notDeepEqual(a.calls,b.calls);
});
for(const kind of ['pig','hamster'])for(const [slot,x,y,state] of [['bed',86,254,'sleep'],['major',264,265,'play'],['decor',293,167,'play'],['floor',180,380,'idle']])test(`V13 H5 drag ${kind} to ${slot}: pose, feedback, retained location, no currency mutation`,t=>{
  const f=makeHome(t);Object.assign(f.g.state.home.equipped,{major:'forest-major',decor:'forest-decor'});const r=f.home.residents.find(r=>r.kind===kind);
  Object.assign(r,{x:175,y:340,drawX:175,drawY:340});const wallet=f.g.state.wallet;
  f.home.room.dispatch('pointerdown',f.point(175,340));assert.equal(r.dragging,true);f.tick(150);assert.equal(r.x,175);
  f.home.room.dispatch('pointermove',f.point(x,y));f.home.room.dispatch('pointerup',f.point(x,y));assert.equal(r.dragging,false);assert.equal(r.state,state);assert.equal(r.furniture,slot==='floor'?null:slot);assert.equal(f.g.state.wallet,wallet);
  const message=f.home.bubble.textContent;f.home.room.dispatch('click',f.point(x,y));assert.equal(f.home.bubble.textContent,message);f.tick(300);assert.equal(r.state,state);assert.equal(f.home.room.ctx.depth,0);
});
test('V13 dragging cancellation, multi-touch, empty furniture and bath exclusion',t=>{
  const f=makeHome(t),r=f.home.residents[0];Object.assign(r,{x:175,y:340,drawX:175,drawY:340});f.home.room.dispatch('pointerdown',f.point(175,340));
  f.home.room.dispatch('pointermove',{...f.point(86,254),pointerId:2});assert.equal(r.x,175);f.home.room.dispatch('pointermove',f.point(86,254));f.home.room.dispatch('pointercancel',f.point(86,254));assert.equal(r.x,175);assert.equal(r.dragging,false);
  assert.equal(furnitureAt(264,265,{}),null);f.home.room.dispatch('pointerdown',f.point(175,340));f.home.toggleBath();assert.equal(r.dragging,false);assert.equal(f.home.residentDrag,null);
  f.home.room.dispatch('pointerdown',f.point(r.drawX,r.drawY));assert.equal(f.home.residentDrag,null);f.home.close();assert.equal(f.home.roomPointer,null);
});
test('V13 keyboard can place selected pig on bed, sofa and decor without dragging',t=>{
  const f=makeHome(t);Object.assign(f.g.state.home.equipped,{major:'forest-major',decor:'forest-decor'});
  for(const [key,slot]of [['b','bed'],['s','major'],['d','decor']]){f.home.room.dispatch('keydown',{key});assert.equal(f.home.residents[0].furniture,slot);}
});
for(const kind of ['pig','hamster'])test(`V13 native ${kind} drag retains positions on furniture and draws layered bath/towels`,t=>{
  const f=native(t),a=f.app;a.playFromTitle();a.update(.55);a.model.state.maxStage=2;a.model.state.tutorial.homeWelcomed=true;a.model.markHomeVisited();a.open('home');Object.assign(a.model.state.home.equipped,{major:'forest-major',decor:'forest-decor'});
  const r=a.residents.find(r=>r.kind===kind),rect=a.roomRect,point=(x,y)=>[rect.x+x*rect.scale,(rect.drawY??rect.y)+y*(rect.scaleY??rect.scale)];
  for(const [slot,x,y]of [['bed',86,254],['major',264,265],['decor',293,167]]){
    Object.assign(r,{x:175,y:340,drawX:175,drawY:340});f.start(...point(175,340));f.move(...point(x,y));f.end(...point(x,y));assert.equal(r.furniture,slot);a.update(.1);assert.equal(a.residents.find(p=>p.id===r.id),r);
  }
  const before={x:r.x,y:r.y};f.click('bath');assert.ok(a.bath);assert.equal(r.x,before.x);assert.ok(r.drawY>320);const clean=a.model.state.home.care.clean;
  f.start(...point(r.drawX,r.drawY));f.end(...point(r.drawX,r.drawY));assert.ok(a.model.state.home.care.clean>clean);assert.equal(a.c.depth,0);
  f.click('bath');assert.equal(r.x,before.x);assert.equal(r.y,before.y);
});
for(const Model of [GameModel,WxModel])test(`V13 ${Model===GameModel?'H5':'WeChat'} upgrade uses injected date across midnight without resetting unrelated daily progress`,()=>{
  const m=new Model(null,()=>.99,NOW);m.state.wallet=1000;m.refreshDaily(NOW);m.state.daily.progress.smash=5;m.upgrade('weapon',NOW);assert.equal(m.state.daily.dayKey,localDayKey(NOW));assert.equal(m.state.daily.progress.smash,5);assert.equal(m.state.daily.progress.grow,1);
  m.upgrade('weapon',NOW+2000);assert.equal(m.state.daily.dayKey,localDayKey(NOW+2000));assert.equal(m.state.daily.progress.smash,0);assert.equal(m.state.daily.progress.grow,1);
});
for(const seed of [1,2,3,7,19])test(`V13 1–24 tightened curve, earned upgrades only, 5 taps/sec with hourly stamina recovery, seed ${seed}`,t=>{
  let now=NOW; t.mock.method(Date,'now',()=>now);
  const m=new GameModel(null,rngFor(seed),now);let clicks=0;
  for(let stage=1;stage<=24;stage++){
    now=NOW+(stage-1)*3600000;m.recoverStamina(now);
    assert.equal(m.stageCoinScale,Math.pow(1.42,stage-1));assert.equal(m.stageHpScale,1+(stage-1)*.38);
    if(m.needsPerk){m.rollPerks();m.pickPerk(m.state.perkChoices[0]);}m.startRound(now);
    for(let tick=0;tick<1000&&m.state.phase==='playing'&&m.state.earned<m.bill.target;tick++){
      if(m.state.events.active?.type==='scratch')m.revealScratch();
      if(m.state.events.active?.type==='moneyRain'){m.tick(.1);m.tick(.1);continue;}
      if(m.state.shockCooldown===0)m.useSkill('shock');
      if(m.state.charge>=100)m.useSkill('blast');else if(m.state.charge>=55&&!m.furyActive)m.useSkill('paw');
      const p=m.state.pigs.find(p=>p.type!=='baby'&&(!p.phased||m.furyActive));if(p)m.hit(p.id,now+(clicks++)*200,{wallNow:now});m.tick(.1);m.tick(.1);
    }
    assert.equal(m.settle(now).paid,true,`stage ${stage}, ${m.state.earned}/${m.bill.target}`);
    for(let n=0;n<100;n++){const spec=SKILLS.filter(s=>m.state.skills[s.id]<s.max).sort((a,b)=>m.skillCost(a.id)-m.skillCost(b.id))[0];if(!spec||!m.upgrade(spec.id,now))break;}
    assert.ok(m.state.wallet>=0);assert.equal(m.nextStage(now),true);
  }
  assert.equal(m.state.stage,25);assert.ok(clicks<24*275);assert.equal(titleCopy(m.state).play,'马上开砸！');
});
test('V13 rare pigs and BOSS oink, each smash emits 5–10 coins targeting the native top-left icon',t=>{
  const f=native(t),a=f.app;a.playFromTitle();a.update(.55);
  for(const type of ['pink','gold','crystal','freezer','magnet','ghost','boss']){
    a.vfx.coins=[];f.sounds.length=0;
    a.handle([{kind:'break',pig:{id:7,type,x:0,z:0},amount:20}]);
    assert.ok(a.vfx.coins.length>=5&&a.vfx.coins.length<=10);assert.ok(a.vfx.coins.every(c=>c.tx===28&&c.ty===a.safeTop+24));
    if(type!=='pink')assert.ok(f.sounds.some(s=>s[0]==='oink'));
    a.vfx.coins[0].onArrive(7);assert.equal(a.walletBump,a.elapsed);assert.deepEqual(f.sounds.at(-1),['coinLand',7]);
  }
});
