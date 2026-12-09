import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as h5 from '../src/model.js';
import * as wx from '../wechat-minigame/src/model.js';
import {drawHomeUnlockPreview} from '../src/homeArt.js';
import {drawHomeUnlockPreview as wxPreview} from '../wechat-minigame/src/homeArt.js';
import {GameAudio} from '../src/audio.js';
import {WxGameApp} from '../wechat-minigame/wxApp.js';
import {h5Fixture} from './helpers/h5.js';
import {canvasMock,wxMock} from './helpers/wechat.js';
const NOW=Date.now();

for(const [platform,{GameModel},draw] of [['H5',h5,drawHomeUnlockPreview],['WeChat',wx,wxPreview]]){
  test(`V18.3 ${platform}: postcard clips, draws coins and keeps finite geometry and balanced state`,()=>{
    for(const [w,h] of [[260,156],[180,108],[520,312]]){
      const c=canvasMock().ctx;draw(c,w,h);assert.equal(c.depth,0);
      assert.ok(c.calls.some(q=>q[0]==='clip'));assert.equal(c.calls.filter(q=>q[0]==='fillText'&&q[1]==='¥').length,2);
      assert.ok(c.calls.filter(q=>q[0]==='fill').length>40);
    }
    const c=canvasMock().ctx;draw(c,NaN,156);draw(c,0,0);assert.equal(c.depth,0);assert.equal(c.calls.length,0);
  });
  test(`V18.3 ${platform}: legacy evidence migrates seen, fresh/unvisited saves remain eligible, explicit booleans win`,()=>{
    const m=new GameModel(null,()=>.99,NOW);assert.equal(m.state.tutorial.homeUnlockSeen,false);
    const base=JSON.parse(m.save());delete base.state.tutorial.homeUnlockSeen;
    const read=raw=>new GameModel(raw,()=>.99,NOW).state.tutorial.homeUnlockSeen;
    assert.equal(read(base),false);base.state.maxStage=2;assert.equal(read(base),false);
    for(const mutate of [s=>s.tutorial.homeVisited=true,s=>s.tutorial.homeWelcomed=true,s=>s.maxStage=3,s=>s.home.ownedItems=['forest-bed'],s=>s.home.adopted=1]){
      const raw=structuredClone(base);mutate(raw.state);assert.equal(read(raw),true);
      for(const value of [true,false]){raw.state.tutorial.homeUnlockSeen=value;assert.equal(read(raw),value);}
      raw.state.tutorial.homeUnlockSeen='false';assert.equal(read(raw),true);
    }
    m.markHomeUnlockSeen();assert.equal(read(m.save()),true);m.reset();assert.equal(m.state.tutorial.homeUnlockSeen,false);
  });
}

async function h5Win(t){
  const f=await h5Fixture(t),sounds=[],canvas=document.getElementById('home-unlock-art'),c=canvasMock().ctx;
  canvas.getContext=()=>c;window.devicePixelRatio=3;t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));
  f.el('title-play').dispatch('click');f.finishTransition();let clock=performance.now();
  const win=(target=150)=>{Object.assign(f.state,{phase:'playing',result:null,earned:target,wallet:target,time:.01});for(let i=0;i<32;i++){clock+=50;f.frame(clock);}};
  win();return {...f,sounds,canvas,c,win};
}
for(const action of ['go','later','escape'])test(`V18.3 H5: Stage 1 win -> ${action}, persisted once with focus and input isolation`,async t=>{
  const f=await h5Win(t),modal=f.el('home-unlock-modal'),go=f.el('home-unlock-go'),later=f.el('home-unlock-later');
  assert.equal(modal.hidden,false);assert.equal(f.el('result').hidden,false);assert.equal(document.activeElement,go);
  assert.equal(f.canvas.width,780);assert.equal(f.canvas.height,468);assert.equal(f.c.depth,0);
  assert.ok(f.c.calls.some(q=>q[0]==='setTransform'&&q[1]===3));assert.equal(f.sounds.filter(s=>s==='jackpot').length,1);
  const before=JSON.stringify(f.state);f.el('next').dispatch('click');f.el('home-open').dispatch('click');f.el('settings-open').dispatch('click');
  f.el('welfare-open').dispatch('click');assert.equal(f.el('welfare-modal').hidden,true);
  f.el('stage').dispatch('pointerdown');f.el('shock').dispatch('click');assert.equal(JSON.stringify(f.state),before);
  assert.equal(f.el('home-modal').hidden,true);assert.equal(f.el('settings-modal').hidden,true);
  modal.querySelectorAll=()=>[go,later];for(const b of [go,later])b.getClientRects=()=>[{}];
  f.key('Tab',{shiftKey:true});assert.equal(document.activeElement,later);f.key('Tab');assert.equal(document.activeElement,go);
  f.el('next').focus();f.key('Tab');assert.equal(document.activeElement,go);
  if(action==='escape')f.key('Escape');else f.el(`home-unlock-${action}`).dispatch('click');
  assert.equal(modal.hidden,true);assert.equal(f.state.tutorial.homeUnlockSeen,true);
  assert.equal(JSON.parse(f.storage.get(h5.SAVE_KEY)).state.tutorial.homeUnlockSeen,true);
  assert.equal(new h5.GameModel(f.storage.get(h5.SAVE_KEY)).state.tutorial.homeUnlockSeen,true);
  if(action==='go'){
    assert.equal(f.el('home-modal').hidden,false);assert.equal(f.el('home-welcome').hidden,false);assert.equal(document.activeElement,f.el('home-welcome-claim'));
    assert.equal(f.state.tutorial.homeWelcomed,false);f.el('home-welcome-claim').dispatch('click');assert.equal(f.state.home.nest[0],1);f.el('home-close').dispatch('click');
  }else{assert.equal(f.el('result').hidden,false);assert.equal(f.el('home-modal').hidden,true);assert.equal(document.activeElement,f.el('next'));}
  const jackpots=f.sounds.filter(s=>s==='jackpot').length;
  f.el('next').dispatch('click');f.finishTransition();f.el('perk-choices').children[0].dispatch('click');
  f.win(new h5.GameModel(f.storage.get(h5.SAVE_KEY)).bill.target);assert.equal(f.state.stage,2);assert.equal(f.state.result.won,true);assert.equal(f.el('result').hidden,false);assert.equal(modal.hidden,true);assert.equal(f.sounds.filter(s=>s==='jackpot').length,jackpots);
});

test('V18.3 H5: failed settlement never opens unlock',async t=>{
  const m=new h5.GameModel();m.startRound();m.state.earned=0;m.settle();const f=await h5Fixture(t,m);
  assert.equal(f.el('home-unlock-modal').hidden,true);
});
test('V18.3 H5: restored unseen victory opens once and Escape returns to visible settlement',async t=>{
  const m=new h5.GameModel();m.startRound();m.state.earned=150;m.settle();const f=await h5Fixture(t,m);
  assert.equal(f.el('home-unlock-modal').hidden,false);f.key('Escape');assert.equal(f.el('title-screen').hidden,true);assert.equal(f.el('result').hidden,false);
});

function native(t,width,height,reducedMotion){
  const host=wxMock({width,height}),sounds=[],audio={muted:false,play:k=>sounds.push(k),unlock(){},setMode(){},setBackground(){},destroy(){}};
  const old=globalThis.wx;globalThis.wx=host;t.after(()=>{if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
  const a=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:24,safeBottom:20,now:()=>NOW,audio,rng:()=>.99,reducedMotion});t.after(()=>a.destroy());
  const click=id=>{a.render();const hit=a.hits.find(h=>h.id===id);assert.ok(hit,id);const p={identifier:1,clientX:hit.x+hit.w/2,clientY:hit.y+hit.h/2};a.touchStart({touches:[p]});a.touchEnd({changedTouches:[p]});};
  a.skipSplash();click('title-play');a.update(.55);a.model.startRound(NOW);
  return {a,host,sounds,click};
}
for(const [w,h,reduced] of [[320,568,false],[375,812,false],[430,932,true],[812,430,true]])for(const action of ['go','later'])test(`V18.3 WeChat ${w}×${h}: win -> ${action} once, safe isolated targets and welcome`,t=>{
  const {a,host,sounds,click}=native(t,w,h,reduced),s=a.model.state;
  Object.assign(s,{earned:150,wallet:150,time:.01});a.update(.01);assert.equal(s.phase,'settled');assert.equal(a.modal,null);
  a.update(1);assert.equal(a.modal,null);a.update(.4);assert.equal(a.modal,'homeUnlock');
  assert.deepEqual(a.hits.map(h=>h.id),['home-unlock-go','home-unlock-later']);
  for(const b of a.hits){assert.ok(b.h>=44&&b.w>=44);assert.ok(b.y>=a.safeTop&&b.y+b.h<=a.bottom);assert.ok(b.x>=0&&b.x+b.w<=w);}
  assert.equal(a.c.depth,0);assert.equal(sounds.filter(k=>k==='jackpot').length,1);a.update(.1);assert.equal(sounds.filter(k=>k==='jackpot').length,1);
  const saved=a.model.save();a.next();assert.equal(a.model.save(),saved);assert.equal(a.vfx.transitioning,false);
  click(`home-unlock-${action}`);assert.equal(s.tutorial.homeUnlockSeen,true);assert.equal(JSON.parse(host.storage.get(wx.SAVE_KEY)).state.tutorial.homeUnlockSeen,true);
  if(action==='go'){
    assert.equal(a.modal,'home');assert.deepEqual(a.hits.map(b=>b.id),['home-welcome-claim']);assert.equal(s.tutorial.homeWelcomed,false);
    click('home-welcome-claim');assert.equal(s.home.nest[0],1);click('close');
  }else{assert.equal(a.modal,null);assert.equal(s.phase,'settled');assert.ok(a.hits.some(b=>b.id==='next'));}
  const jackpots=sounds.filter(k=>k==='jackpot').length;
  click('next');a.update(.55);a.pickPerk(a.model.state.perkChoices[0]);s.earned=a.model.bill.target;s.time=.01;a.update(.01);a.update(1.4);
  assert.equal(s.phase,'settled');assert.equal(a.modal,null);assert.equal(sounds.filter(k=>k==='jackpot').length,jackpots);
});
test('V18.3 WeChat: failed settlement never shows unlock',t=>{
  const {a}=native(t,375,812,false);a.model.state.time=0;a.update(.01);assert.equal(a.model.state.result.won,false);assert.equal(a.modal,null);
});
test('V18.3 H5 dialog semantics and shared illustration source stay synchronized',()=>{
  const html=readFileSync('index.html','utf8');assert.match(html,/id="home-unlock-modal" class="rewards-modal" role="dialog" aria-modal="true" aria-labelledby="home-unlock-heading" hidden/);
  assert.equal(readFileSync('src/homeArt.js','utf8'),readFileSync('wechat-minigame/src/homeArt.js','utf8'));
  assert.equal(readFileSync('src/model.js','utf8'),readFileSync('wechat-minigame/src/model.js','utf8'));
});
