import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as h5 from '../src/model.js';
import * as wx from '../wechat-minigame/src/model.js';
import {WxGameApp} from '../wechat-minigame/wxApp.js';
import {h5Fixture} from './helpers/h5.js';
import {wxMock} from './helpers/wechat.js';
const NOW=Date.now(),NOTICE='还清第 1 张账单即可解锁涂鸦小屋！';
const model=Model=>new Model(null,()=>.99,NOW);
function native(t,width=375,height=812){
  const host=wxMock({width,height}),audio={muted:false,play(){},unlock(){},setMode(){},setBackground(){},destroy(){}};
  const oldWx=globalThis.wx;globalThis.wx=host;t.after(()=>{if(oldWx===undefined)delete globalThis.wx;else globalThis.wx=oldWx;});
  const app=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:24,safeBottom:20,now:()=>NOW,audio,rng:()=>.99});
  t.after(()=>app.destroy());app.skipSplash();
  const click=id=>{app.render();const hit=app.hits.find(h=>h.id===id);assert.ok(hit,id);const p={identifier:1,clientX:hit.x+hit.w/2,clientY:hit.y+hit.h/2};app.touchStart({touches:[p]});app.touchEnd({changedTouches:[p]});};
  const texts=()=>{app.c.calls.length=0;app.render();return app.c.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);};
  return {app,host,click,texts};
}
for(const [platform,{GameModel,HOME_UNLOCK_STAGE}] of [['H5',h5],['WeChat',wx]]){
  test(`V18.1 ${platform}: Stage 1 locks Home and attention; victory or Stage 2 unlocks immediately`,()=>{
    assert.equal(HOME_UNLOCK_STAGE,2);const m=model(GameModel);
    assert.equal(m.isHomeUnlocked,false);assert.equal(m.homeAttention,false);
    m.state.wallet=1e6;m.state.home.bank=100;assert.equal(m.homeAttention,false);
    m.state.phase='settled';m.state.result=false;assert.equal(m.isHomeUnlocked,false);
    m.state.result=true;assert.equal(m.isHomeUnlocked,true);assert.equal(m.homeAttention,true);
    for(const field of ['stage','maxStage']){const n=model(GameModel);n.state[field]=2;assert.equal(n.isHomeUnlocked,true);n.state.home.care.poops=[];n.state.home.parcel.ready=false;assert.equal(n.homeAttention,true);n.markHomeVisited();assert.equal(n.homeAttention,false);}
    const n=model(GameModel);n.startRound(NOW);n.state.earned=n.bill.target;n.settle();assert.equal(n.isHomeUnlocked,true);
    assert.equal(new GameModel(n.save(),()=>.99,NOW).isHomeUnlocked,true);
  });
  test(`V18.1 ${platform}: legacy migration covers progression, furniture, adoption and each care counter`,()=>{
    const base=JSON.parse(model(GameModel).save());delete base.state.tutorial.homeVisited;
    const loaded=raw=>new GameModel(raw,()=>.99,NOW).state.tutorial;
    assert.equal(loaded(base).homeVisited,false);
    for(const patch of [s=>s.maxStage=3,s=>s.home.ownedItems=['forest-wall'],s=>s.home.adopted=1,...['fedCount','bathCount','scoopCount'].map(key=>s=>s.home.care[key]=1)]){
      const raw=structuredClone(base);patch(raw.state);assert.equal(loaded(raw).homeVisited,true);
      raw.state.tutorial.homeVisited=false;assert.equal(loaded(raw).homeVisited,false,'explicit false survives migration');
    }
    base.state.tutorial.homeVisited=true;assert.equal(loaded(base).homeVisited,true);
    base.state.tutorial.homeGuideStep=1;assert.equal(loaded(base).homeGuideStep,1);
    for(const bad of [-1,2,'1',null]){base.state.tutorial.homeGuideStep=bad;assert.equal(loaded(base).homeGuideStep,0);}
  });
  for(const care of ['scoop','bath','feed'])test(`V18.1 ${platform}: ${care} advances only to manage and survives reload`,()=>{
    const m=model(GameModel);m.state.maxStage=2;
    if(care==='scoop')m.scoopPoop(null,NOW);if(care==='bath')m.batheResidents(7,NOW);if(care==='feed')m.feedResidents('apple',NOW);
    assert.equal(m.state.tutorial.homeGuideStep,1);assert.equal(m.state.tutorial.homeVisited,false);
    const n=new GameModel(m.save(),()=>.99,NOW);assert.equal(n.state.tutorial.homeGuideStep,1);assert.equal(n.state.tutorial.homeVisited,false);
  });
}
test('V18.1 H5: locked title and other Home entries explain the gate without opening',async t=>{
  const f=await h5Fixture(t);assert.ok(f.el('title-home').classes.has('is-locked'));
  assert.equal(f.el('title-home-lock').hidden,false);assert.equal(f.el('title-home-dot').hidden,true);assert.equal(f.el('title-home-callout').hidden,true);
  for(const id of ['title-home','home-open','result-home']){f.el(id).dispatch('click');assert.equal(f.el('home-modal').hidden,true);assert.equal(f.el('toast').textContent,NOTICE);}
});
for(const end of ['home-guide-next','tab-nest','tab-shop'])test(`V18.1 H5: guide advances, reopens at step 2 and persists completion via ${end}`,async t=>{
  const m=model(h5.GameModel);m.state.maxStage=2;const f=await h5Fixture(t,m);
  assert.ok(f.el('title-home').classes.has('is-guide'));assert.equal(f.el('title-home-callout').hidden,false);
  f.el('title-home').dispatch('click');f.el('home-welcome-claim').dispatch('click');assert.equal(f.el('home-modal').hidden,false);assert.equal(f.el('home-guide').hidden,false);assert.match(f.el('home-guide-text').textContent,/1\/2/);
  f.el(end==='home-guide-next'?'home-guide-next':'care-scoop').dispatch('click');assert.match(f.el('home-guide-text').textContent,/2\/2/);assert.equal(f.state.tutorial.homeVisited,false);
  assert.equal(JSON.parse(f.storage.get(h5.SAVE_KEY)).state.tutorial.homeGuideStep,1);
  f.el('home-close').dispatch('click');f.el('title-home').dispatch('click');assert.match(f.el('home-guide-text').textContent,/2\/2/);
  f.el(end).dispatch('click');assert.equal(f.el('home-guide').hidden,true);assert.equal(f.state.tutorial.homeVisited,true);
  const saved=f.storage.get(h5.SAVE_KEY);assert.equal(new h5.GameModel(saved).state.tutorial.homeVisited,true);
  f.el('home-close').dispatch('click');f.frame(performance.now()+50);assert.ok(!f.el('title-home').classes.has('is-guide'));
  f.el('title-home').dispatch('click');assert.equal(f.el('home-guide').hidden,true);
});
for(const [paid,stage,visited,visible] of [[true,1,false,true],[false,1,false,false],[true,2,false,false],[true,1,true,false]])test(`V18.1 H5: settlement banner paid=${paid} stage=${stage} visited=${visited}`,async t=>{
  const m=model(h5.GameModel);Object.assign(m.state,{phase:'settled',result:paid,stage});m.state.tutorial.homeVisited=visited;
  const f=await h5Fixture(t,m);assert.equal(f.el('home-unlock-banner').hidden,!visible);
});
for(const [width,height] of [[320,568],[375,812],[430,932]])test(`V18.1 WeChat ${width}×${height}: lock, callout, two guide steps and receipt fit`,t=>{
  const {app:a,host,click,texts}=native(t,width,height);assert.ok(texts().includes('2关解锁'));
  click('title-home');assert.equal(a.modal,null);assert.equal(a.toast.text,NOTICE);
  a.model.state.phase='settled';a.model.state.result=true;assert.ok(texts().includes('新解锁! 领房租'));
  a.screen='play';a.render();click('home-unlock-later');assert.ok(texts().includes('新玩法解锁：涂鸦小屋！'));
  for(const h of a.hits){assert.ok(h.y>=a.safeTop,h.id);assert.ok(h.y+h.h<=a.bottom,h.id);}
  a.screen='title';click('title-home');click('home-welcome-claim');assert.equal(a.modal,'home');assert.ok(texts().some(s=>s.includes('新手引导 1/2')));
  const next=a.hits.find(h=>h.id==='home-guide-next');assert.ok(next.y+next.h<=a.roomRect.y);assert.ok(a.roomRect.y+a.roomRect.h<a.hits.find(h=>h.id==='nest').y);assert.ok(a.hits.find(h=>h.id==='scoop').x>a.width/2);
  click('home-guide-next');assert.equal(a.model.state.tutorial.homeGuideStep,1);assert.ok(texts().some(s=>s.includes('新手引导 2/2')));
  click('close');click('title-home');assert.equal(a.model.state.tutorial.homeVisited,false);
  click('home-guide-next');assert.equal(a.model.state.tutorial.homeVisited,true);assert.ok(!a.hits.some(h=>h.id==='home-guide-next'));
  assert.equal(new wx.GameModel(host.storage.get(wx.SAVE_KEY)).state.tutorial.homeVisited,true);
  click('close');assert.ok(!texts().includes('新解锁! 领房租'));assert.equal(a.c.depth,0);
});
for(const end of ['nest','shop'])test(`V18.1 WeChat: care then ${end} completes and saves guide`,t=>{
  const {app:a,host,click}=native(t);a.model.state.maxStage=2;click('title-home');click('home-welcome-claim');click('feed');assert.equal(a.model.state.tutorial.homeGuideStep,1);
  click(end);assert.equal(a.drawer,end);assert.equal(a.model.state.tutorial.homeVisited,true);assert.equal(JSON.parse(host.storage.get(wx.SAVE_KEY)).state.tutorial.homeVisited,true);
});
test('V18.1: guide layout reserves room space and the title animation honors reduced motion',()=>{
  const html=readFileSync('index.html','utf8'),css=readFileSync('styles.css','utf8');
  assert.match(html,/id="home-guide-text" role="status" aria-live="polite"/);
  assert.match(html,/home-room-stage/);assert.match(css,/\.home-room-stage\{position:relative;flex:1;min-height:0\}/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.home-unlock-pill,#title-home.is-guide \[data-doodle\]\{animation:none\}\}/);
});
