import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawTitleArt, TITLE_ART, TITLE_RUNNERS, titleRunnerPose } from '../src/doodleStage.js';
import { drawTitleArt as wxTitleArt } from '../wechat-minigame/src/doodleStage.js';
import { titleHit } from '../src/titleView.js';
import { VFX2D } from '../src/vfx2d.js';
import { VFX2D as WxVFX } from '../wechat-minigame/src/vfx2d.js';
import { GameAudio, SFX_KINDS } from '../src/audio.js';
import { GameAudio as WxAudio } from '../wechat-minigame/src/audio.js';
import { GameModel } from '../src/model.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';
import { setup as audioSetup } from './helpers/audio.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const NOW=new Date(2026,11,4,12).getTime();

for(const [platform,draw] of [['H5',drawTitleArt],['WeChat',wxTitleArt]]){
  test(`V14 ${platform} rolling receipt, complete cast, finite geometry and balanced Canvas`,()=>{
    const a=canvasMock().ctx,b=canvasMock().ctx,colors=[];
    Object.defineProperty(a,'fillStyle',{set:v=>colors.push(v),get:()=>colors.at(-1)});
    draw(a,0,false,{},TITLE_ART.width);draw(b,2,false,{},TITLE_ART.width);
    assert.ok(colors.includes('#fffdf4'));assert.ok(colors.includes('#fffdf6'));
    for(const color of ['#f295a8','#f4cd58','#f2c98a'])assert.ok(colors.includes(color));
    assert.notDeepEqual(a.calls,b.calls);assert.ok(b.calls.some(([k,v])=>k==='rotate'&&v===-2*.16),'bill turns counterclockwise');
    for(const label of ['奶茶 ¥28','房租 ¥2,500'])assert.ok(a.calls.some(([k,v])=>k==='fillText'&&v===label));
    assert.equal(a.depth,0);assert.equal(b.depth,0);assert.ok(a.calls.some(([k,v])=>k==='fillText'&&v==='¥'));
    const legacy=canvasMock().ctx;draw(legacy);assert.ok(legacy.calls.some(([k,x,y])=>k==='scale'&&x===300/360&&y===300/360));
  });
  test(`V14 ${platform} reduced motion freezes wheel, runners, coins and boiling strokes`,()=>{
    const a=canvasMock().ctx,b=canvasMock().ctx;draw(a,0,true);draw(b,123,true);
    assert.deepEqual(a.calls,b.calls);assert.equal(a.depth,0);assert.equal(b.depth,0);
  });
}
for(const r of TITLE_RUNNERS)test(`V14 ${r.kind} jump and hit target move together; reduced motion retains a static reaction`,()=>{
  const p=titleRunnerPose(r,.3,false,{[r.kind]:0});assert.ok(p.y<r.y-35);assert.equal(titleHit(p.x,p.y,.3,false,{[r.kind]:0}),r.kind);
  const still=titleRunnerPose(r,.3,true,{[r.kind]:0});assert.equal(still.y,r.y);assert.equal(still.age,.3);
  const a=canvasMock().ctx,b=canvasMock().ctx;drawTitleArt(a,.3,true,{});drawTitleArt(b,.3,true,{[r.kind]:0});assert.notDeepEqual(a.calls,b.calls);assert.equal(b.depth,0);
});
for(const [platform,Fx] of [['H5',VFX2D],['WeChat',WxVFX]])for(const reducedMotion of [false,true]){
  test(`V14 ${platform} ${reducedMotion?'reduced':'falling'} 32-coin transition cuts at .24 and cleans at .55 exactly once`,()=>{
    const fx=new Fx(canvasMock(),{width:390,height:844});fx.reducedMotion=reducedMotion;let cuts=0;
    assert.equal(fx.coinTransition(()=>cuts++),true);assert.equal(fx.transition.coins.length,32);
    assert.equal(fx.coinTransition(()=>cuts+=100),false);fx.update(.239);assert.equal(cuts,0);
    fx.update(.001);assert.equal(cuts,1);assert.equal(fx.transitioning,true);fx.update(.309);assert.equal(fx.transitioning,true);
    fx.update(.001);assert.equal(fx.transitioning,false);assert.equal(fx.transition,null);fx.update(1);assert.equal(cuts,1);assert.equal(fx.ctx.depth,0);fx.destroy();
  });
}
test('V14 stalled frame still performs one cut, destruction cancels pending cuts, and zero dt pauses transition',()=>{
  const fx=new VFX2D(canvasMock());let n=0;fx.coinTransition(()=>n++);fx.update(0);assert.equal(fx.transition.age,0);
  fx.update(2);assert.equal(n,1);assert.equal(fx.transitioning,false);fx.coinTransition(()=>n++);fx.destroy();fx.update(1);assert.equal(n,1);
});

function musicFixture(Audio){
  let now=0,id=0;const timers=new Map(),tracks=[];
  class Media {constructor(src){this.src=src;this.volume=1;this.paused=true;tracks.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}destroy(){this.destroyed=true;}addEventListener(){}onError(){}}
  const host=Audio===WxAudio?{createWebAudioContext:()=>new (audioSetup().host.AudioContext)(),createInnerAudioContext:()=>new Media()}: {AudioContext:audioSetup().host.AudioContext,Audio:Media};
  const a=new Audio({host,doc:null,tracks:{play:'local-play',chill:'local-chill'},now:()=>now,every:(fn,ms)=>{assert.equal(ms,25);timers.set(++id,fn);return id;},cancel:id=>timers.delete(id)});
  return {a,timers,tracks,advance:t=>{now+=t;for(const fn of [...timers.values()])fn();}};
}
for(const Audio of [GameAudio,WxAudio])for(const kind of ['win','lose'])test(`V14 ${Audio===GameAudio?'HTML Audio':'wx InnerAudio'} ${kind} smoothly ducks and restores the original music volume`,async()=>{
  const f=musicFixture(Audio),a=f.a;await a.unlock();a.bgmEl.volume=.41;a.play(kind);assert.ok(a.duck);assert.equal(a.bgmEl.volume,.41);
  f.advance(.025);assert.ok(a.bgmEl.volume<.41&&a.bgmEl.volume>.14);f.advance(.05);near(a.bgmEl.volume,kind==='win'?.13:.12);
  f.advance(1.325);near(a.bgmEl.volume,kind==='win'?.13:.12);f.advance(.11);assert.ok(a.bgmEl.volume>.14&&a.bgmEl.volume<.41);
  f.advance(.11);near(a.bgmEl.volume,.41);assert.equal(f.timers.size,0);assert.equal(a.duck,null);await a.destroy();
});
test('V14 overlapping emotional effects extend one duck timer; changing tracks restores the new mode volume',async()=>{
  const f=musicFixture(GameAudio),a=f.a;await a.unlock();a.play('win');f.advance(.7);a.play('lose');assert.equal(f.timers.size,1);
  a.setMode('chill');near(a.bgmEl.volume,.13);f.advance(.8);near(a.bgmEl.volume,.12);
  f.advance(.82);near(a.bgmEl.volume,.32);assert.equal(f.timers.size,0);await a.destroy();
});
for(const action of ['setMuted','setBackground','setPaused','destroy'])test(`V14 ${action} cancels ducking without late music revival`,async()=>{
  const f=musicFixture(WxAudio),a=f.a;await a.unlock();a.play('win');f.advance(.1);const media=a.bgmEl;
  await a[action](true);assert.equal(f.timers.size,0);assert.equal(a.duck,null);assert.ok(media.paused);f.advance(3);assert.ok(media.paused);await a.destroy();
});
test('V14 distinct loud six-note fanfare, descending vibrato trombone, eight coins and gentle click',()=>{
  const a=new GameAudio({host:{},doc:null}),notes=[];a.tone=(...v)=>notes.push(v);a.noise=()=>{};
  a.play('win');const horns=notes.filter(n=>n[2]==='sawtooth');assert.equal(horns.length,6);assert.ok(horns.every((n,i)=>n[3]>=.22&&n[3]<=.26&&(!i||n[0]>horns[i-1][0])));
  notes.length=0;a.play('lose');const trombone=notes.filter(n=>n[2]==='sawtooth');assert.equal(trombone.length,4);assert.ok(trombone.every((n,i)=>n[3]===.22&&n[6].vibrato>0&&(!i||n[0]<trombone[i-1][0])));
  notes.length=0;a.play('coinShower');assert.ok(SFX_KINDS.includes('coinShower'));assert.equal(notes.length,16);assert.equal(new Set(notes.filter((_,i)=>i%2===0).map(n=>n[4])).size,8);
  notes.length=0;a.play('uiClick');assert.ok(SFX_KINDS.includes('uiClick'));assert.ok(notes.length>=2);assert.ok(notes.every(n=>n[1]<=.06&&n[3]<.1));
});

for(const result of [null,true,false])test(`V14 H5 real main-button handlers delay ${result===null?'entry':result?'next bill':'retry'} and reject double activation`,async t=>{
  const m=new GameModel(null,()=>.99,NOW);m.markHomeUnlockSeen();if(result!==null)Object.assign(m.state,{phase:'settled',result,stage:4,maxStage:4});
  const f=await h5Fixture(t,m),sounds=[];t.mock.method(GameAudio.prototype,'play',s=>sounds.push(s));f.frame(1000);
  f.el('title-play').dispatch('click');const stamina=f.state.stamina;
  assert.equal(f.el('title-screen').hidden,false);assert.equal(f.fx.transitioning,true);f.el('title-play').dispatch('click');assert.equal(sounds.filter(s=>s==='coinShower').length,1);
  for(let i=1;i<=4;i++)f.frame(1000+i*50);f.frame(1239);assert.equal(f.el('title-screen').hidden,false);
  f.frame(1240);assert.equal(f.el('title-screen').hidden,true);assert.equal(f.state.stage,result?5:result===false?4:1);
  const time=f.state.time;f.el('shock').dispatch('click');assert.equal(f.state.shockCooldown,0);
  for(let i=1;i<=6;i++)f.frame(1240+i*50);f.frame(1550);assert.equal(f.fx.transitioning,false);assert.equal(f.state.time,time);
  assert.equal(f.state.stamina,stamina-(result===null?0:1));
});
test('V14 H5 settlement next button, reduced-motion fade and hidden-page suspension',async t=>{
  const f=await h5Fixture(t);f.frame(1000);f.el('title-play').dispatch('click');f.finishTransition();
  Object.assign(f.state,{phase:'settled',result:true});f.el('next').dispatch('click');f.fx.reducedMotion=true;
  document.hidden=true;f.frame(2000);assert.equal(f.fx.transition.age,0);assert.equal(f.state.stage,1);
  document.hidden=false;for(let i=1;i<=11;i++)f.frame(2000+i*50);assert.equal(f.state.stage,2);assert.equal(f.fx.transitioning,false);assert.equal(f.el('perk-modal').hidden,false);
});
test('V14 H5 UI click capture covers shortcut, close and dynamic tab buttons; disabled controls stay quiet',async t=>{
  const f=await h5Fixture(t),sounds=[];t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
  for(const id of ['title-home','album-close','roadmap-open','welfare-tab-daily'])f.docEvent('click',{target:{closest:()=>({id})}});
  f.docEvent('click',{target:{closest:()=>({id:'disabled',disabled:true})}});assert.deepEqual(sounds,['uiClick','uiClick','uiClick','uiClick']);
  f.el('title-play').dispatch('click');let blocked=0;f.docEvent('click',{preventDefault(){blocked++;},stopImmediatePropagation(){blocked++;}});assert.equal(blocked,2);
});
function native(t,options={}){
  const wx=wxMock({width:390,height:844}),old=globalThis.wx;globalThis.wx=wx;
  const sounds=[],audio={muted:false,unlock(){},play:k=>sounds.push(k),setMode(){},setBackground(){},destroy(){}};
  const app=new WxGameApp({host:wx,canvas:wx.createCanvas(),width:390,height:844,now:()=>NOW,audio,...options});app.skipSplash();
  t.after(()=>{app.destroy();if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
  const click=id=>{app.render();const hit=app.hits.find(h=>h.id===id);assert.ok(hit,id);const p={identifier:1,clientX:hit.x+hit.w/2,clientY:hit.y+hit.h/2};app.touchStart({touches:[p]});app.touchEnd({changedTouches:[p]});};
  return {app,sounds,click};
}
for(const reducedMotion of [false,true])test(`V14 native touch play/next uses ${reducedMotion?'static fade':'waterfall'}, pauses gameplay and survives hide/show`,t=>{
  const {app:a,sounds,click}=native(t,{reducedMotion});click('title-play');assert.equal(a.screen,'title');assert.equal(a.vfx.transitioning,true);a.playFromTitle();assert.equal(sounds.filter(s=>s==='coinShower').length,1);
  a.update(.239);assert.equal(a.screen,'title');a.hide();a.update(2);assert.equal(a.vfx.transition.age,.239);a.show();a.update(.001);assert.equal(a.screen,'play');assert.equal(a.hits.length,0);
  a.update(.31);assert.equal(a.vfx.transitioning,false);assert.ok(a.hits.length);a.model.markHomeUnlockSeen();Object.assign(a.model.state,{phase:'settled',result:true});a.render();click('next');assert.equal(a.model.state.stage,1);
  a.update(.24);assert.equal(a.model.state.stage,2);assert.equal(a.modal,'perks');a.update(.31);assert.equal(a.vfx.transitioning,false);assert.ok(a.hits.some(h=>h.id.startsWith('perk-')));assert.equal(a.c.depth,0);
});
test('V14 native navigation and tab buttons play one uiClick while title animals keep their own voice',t=>{
  const {app:a,sounds,click}=native(t);click('title-poke-pink');assert.deepEqual(sounds,['hit','oink']);click('title-checkin');assert.equal(sounds.at(-1),'uiClick');
  const tab=a.hits.find(h=>h.id.includes('daily'));assert.ok(tab);click(tab.id);assert.equal(sounds.at(-1),'uiClick');click('close');assert.equal(sounds.at(-1),'uiClick');
});
test('V14 shared source stays byte-identical across platforms',()=>{
  for(const file of ['audio','doodleStage','titleView','vfx2d'])assert.equal(readFileSync(`src/${file}.js`,'utf8'),readFileSync(`wechat-minigame/src/${file}.js`,'utf8'));
});
