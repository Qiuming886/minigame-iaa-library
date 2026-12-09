import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameModel,SAVE_KEY} from '../src/model.js';
import {GameAudio} from '../src/audio.js';
import {WxGameApp} from '../wechat-minigame/wxApp.js';
import {h5Fixture} from './helpers/h5.js';
import {wxMock} from './helpers/wechat.js';
const NOW=new Date(2026,11,7,12).getTime();
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function native(t,{width=375,height=812}={}){
  const host=wxMock({width,height}),modes=[],audio={muted:false,play(){},unlock(){},setMuted(v){this.muted=v;},setMode(m){modes.push(m);},setBackground(){},destroy(){}};
  const originalWx=globalThis.wx;globalThis.wx=host;t.after(()=>{if(originalWx===undefined)delete globalThis.wx;else globalThis.wx=originalWx;});
  const app=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:64,safeBottom:20,now:()=>NOW,audio,rng:()=>.99});
  t.after(()=>app.destroy());app.skipSplash();
  const click=id=>{app.render();const h=app.hits.find(h=>h.id===id);assert.ok(h,`available action: ${id}`);const p={identifier:1,clientX:h.x+h.w/2,clientY:h.y+h.h/2};app.touchStart({touches:[p]});app.touchEnd({changedTouches:[p]});};
  return {app,host,audio,modes,click};
}
function play(f){f.el('title-play').dispatch('click');f.finishTransition();}

test('V18 H5 Settings owns reset, synchronizes music, traps Escape and pauses gameplay',async t=>{
  const modes=[];t.mock.method(GameAudio.prototype,'setMode',m=>modes.push(m));
  const f=await h5Fixture(t);f.el('title-settings').dispatch('click');
  assert.equal(f.el('settings-modal').hidden,false);assert.equal(document.activeElement,f.el('settings-close'));
  f.el('settings-music').dispatch('click');assert.equal(f.storage.get('piggy-muted'),'true');assert.equal(f.el('settings-music').attributes['aria-pressed'],'false');assert.match(f.el('title-music').innerHTML,/muted/);
  f.key('Escape');assert.equal(f.el('settings-modal').hidden,true);assert.equal(document.activeElement,f.el('title-settings'));
  play(f);Object.assign(f.state,{phase:'playing',time:17,wallet:1234});f.el('settings-open').dispatch('click');
  f.frame(performance.now()+50);assert.equal(f.state.time,17);assert.equal(modes.at(-1),'chill');
  f.el('shock').dispatch('click');assert.equal(f.state.time,17);
  let confirms=0;window.confirm=()=>{confirms++;return false;};f.el('reset').dispatch('click');assert.equal(f.state.wallet,1234);assert.equal(f.el('settings-modal').hidden,false);
  window.confirm=()=>{confirms++;return true;};f.el('reset').dispatch('click');assert.equal(confirms,2);
  const saved=JSON.parse(f.storage.get(SAVE_KEY)).state;
  assert.equal(saved.wallet,0);assert.equal(saved.stage,1);assert.equal(saved.tutorial.grassTapped,false);assert.equal(f.el('title-screen').hidden,false);assert.equal(f.el('settings-modal').hidden,true);
  const html=readFileSync('index.html','utf8'),settings=html.match(/<section id="settings-modal"[\s\S]*?<\/section>/)[0];
  assert.match(settings,/id="reset"/);assert.match(settings,/role="dialog" aria-modal="true"/);assert.equal((html.match(/id="reset"/g)||[]).length,1);
  assert.doesNotMatch(html.match(/<div class="hud-top">[\s\S]*?<div class="rank-title"/)[0],/id="reset"/);
});

for(const settled of [false,true])test(`V18 H5 return home from ${settled?'settlement':'gameplay'} preserves progress and resumes safely`,async t=>{
  const modes=[];t.mock.method(GameAudio.prototype,'setMode',m=>modes.push(m));
  const f=await h5Fixture(t);play(f);Object.assign(f.state,{phase:settled?'settled':'playing',result:settled,roundPaid:true,time:17,wallet:4242,earned:settled?150:20});
  f.frame(performance.now()+50);const time=f.state.time,stamina=f.state.stamina;
  f.el(settled?'result-back-title':'back-title').dispatch('click');
  assert.equal(f.el('title-screen').hidden,false);assert.equal(f.el('result').hidden,true);assert.equal(f.el('title-wallet').textContent,'¥4,242');
  assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.wallet,4242);
  for(let i=1;i<=5;i++)f.frame(performance.now()+i*50);
  assert.equal(f.state.time,time);assert.equal(modes.at(-1),'chill');assert.equal(f.state.stamina,stamina);
  play(f);assert.equal(f.el('title-screen').hidden,true);assert.equal(f.state.stage,settled?2:1);assert.equal(f.state.stamina,stamina-(settled?1:0));
  if(!settled){f.frame(performance.now()+500);assert.ok(f.state.time<time);}
});

test('V18 H5 hub preserves suspended scratch events and makes all hub destinations available',async t=>{
  const f=await h5Fixture(t);play(f);Object.assign(f.state,{phase:'playing',time:17});f.state.events.active={type:'scratch',reward:'coins'};
  f.frame(performance.now()+50);assert.equal(f.el('scratch-modal').hidden,false);
  f.el('back-title').dispatch('click');assert.equal(f.el('scratch-modal').hidden,true);
  for(const [open,modal,close] of [['title-roadmap','roadmap-modal','roadmap-close'],['title-stamina','stamina-modal','stamina-close'],['title-settings','settings-modal','settings-close']]){
    f.el(open).dispatch('click');assert.equal(f.el(modal).hidden,false,open);f.el(close).dispatch('click');
  }
  f.frame(performance.now()+100);assert.equal(f.state.events.active.type,'scratch');assert.equal(f.state.time,17);
  play(f);f.frame(performance.now()+150);assert.equal(f.el('scratch-modal').hidden,false);
});

test('V18 H5 check-in renders 3+3+1 cards, claims once and live-syncs wallet and dots',async t=>{
  t.mock.method(Date,'now',()=>NOW);const f=await h5Fixture(t);f.el('title-welfare').dispatch('click');
  let cards=f.el('checkin-days').children;assert.equal(cards.length,7);assert.equal(f.el('checkin-days').className,'checkin-grid');
  assert.match(cards[0].className,/today/);assert.match(cards[0].innerHTML,/今日可领/);assert.match(cards[6].className,/checkin-day7/);assert.match(cards[6].innerHTML,/¥3,888 \+ 开局暴走/);
  assert.deepEqual(cards.map(c=>c.attributes['data-day']),['1','2','3','4','5','6','7']);
  f.el('checkin-claim').dispatch('click');await flush();f.el('checkin-claim').dispatch('click');await flush();
  assert.equal(f.state.checkin.days,1);assert.equal(f.state.wallet,188);cards=f.el('checkin-days').children;assert.match(cards[0].innerHTML,/checkin-stamp.*已领/);assert.ok(!cards.some(c=>c.className.includes('today')));
  f.el('welfare-close').dispatch('click');f.frame(performance.now()+50);assert.equal(f.el('title-wallet').textContent,'¥188');assert.equal(f.el('title-welfare-dot').hidden,false); // The lunchtime subsidy is still unclaimed.
  play(f);Object.assign(f.state,{wallet:6900,earned:4242,phase:'settled',result:true});f.frame(performance.now()+100);
  assert.equal(f.el('wallet').textContent,'¥6,900');assert.match(f.el('result-earned').innerHTML,/data-icon="coin".*\+¥4,242.*钱包 ¥6,900/);
});

test('V18 WeChat settings toggle persists; reset requires a fresh two-tap confirmation',t=>{
  const f=native(t),a=f.app;f.click('title-settings');assert.equal(a.modal,'settings');f.click('settings-music');assert.equal(f.host.storage.get('piggy-wx-muted'),true);
  a.model.state.wallet=1234;f.click('reset');assert.equal(a.model.state.wallet,1234);assert.equal(a.resetPending,true);
  assert.ok(a.c.calls.some(c=>c[0]==='fillText'&&c[1]==='再次点击确认清空'));
  f.click('close');f.click('title-settings');assert.equal(a.resetPending,false);f.click('reset');assert.equal(a.model.state.wallet,1234);f.click('reset');
  assert.equal(a.model.state.wallet,0);assert.equal(a.model.state.stage,1);assert.equal(a.model.state.tutorial.grassTapped,false);assert.equal(a.screen,'title');assert.equal(a.modal,null);assert.equal(f.modes.at(-1),'chill');
  f.click('title-play');a.update(.55);a.model.startRound(NOW);f.click('settings-open');const time=a.model.state.time;a.update(2);assert.equal(a.model.state.time,time);f.click('close');a.update(.05);assert.ok(a.model.state.time<time);
});

for(const settled of [false,true])test(`V18 WeChat return from ${settled?'settlement':'gameplay'} freezes timer and resumes without extra cost`,t=>{
  const f=native(t),a=f.app;a.model.markHomeUnlockSeen();f.click('title-play');a.update(.55);a.model.startRound(NOW);
  Object.assign(a.model.state,{phase:settled?'settled':'playing',result:settled,earned:settled?150:20,wallet:4242,time:17});a.render();
  const stamina=a.model.state.stamina;f.click(settled?'result-back-title':'back-title');const saved=JSON.parse(f.host.storage.get(SAVE_KEY)).state;
  assert.equal(saved.wallet,4242);assert.equal(saved.time,17);assert.equal(a.screen,'title');assert.equal(a.modal,null);assert.equal(f.modes.at(-1),'chill');
  a.update(2);assert.equal(a.model.state.time,17);assert.equal(a.model.state.stamina,stamina);
  for(const [button,modal] of [['title-roadmap','roadmap'],['title-stamina','stamina']]){f.click(button);assert.equal(a.modal,modal);f.click('close');assert.equal(a.screen,'title');}
  f.click('title-play');a.update(.55);assert.equal(a.screen,'play');assert.equal(a.model.state.stage,settled?2:1);
  if(!settled){assert.equal(a.model.state.stamina,stamina);a.update(.05);assert.ok(a.model.state.time<17);}
});

for(const [width,height] of [[320,568],[375,667],[430,932]])test(`V18 native hub, check-in, settings and receipt fit ${width}×${height}`,t=>{
  const f=native(t,{width,height}),a=f.app;
  const safe=()=>{for(const b of a.hits){const minHeight=['next','checkin-claim','checkin-double','double-earnings','extend'].includes(b.id)?48:44;assert.ok(b.w>=44&&b.h>=minHeight,b.id);assert.ok(b.x>=0&&b.x+b.w<=width,b.id);assert.ok(b.y>=a.safeTop&&b.y+b.h<=a.bottom,b.id);}assert.equal(a.c.depth,0);};
  safe();f.click('title-checkin');safe();a.c.calls=[];a.render();
  const days=a.c.calls.filter(c=>c[0]==='fillText'&&/^第 [1-7] 天/.test(c[1]));assert.equal(days.length,7);
  assert.equal(days[0][3],days[1][3]);assert.equal(days[1][3],days[2][3]);assert.equal(days[3][3],days[5][3]);assert.ok(days[6][3]>days[5][3]);
  assert.ok(a.c.calls.some(c=>c[1]==='¥3,888 + 开局暴走'));f.click('checkin-claim');assert.equal(a.model.state.wallet,188);assert.equal(a.model.state.checkin.days,1);assert.equal(a.checkIn().ok,false);
  f.click('close');f.click('title-settings');safe();f.click('close');f.click('title-play');a.update(.55);
  a.model.markHomeUnlockSeen();a.model.state.wallet=6900;a.model.state.earned=4242;a.model.state.phase='settled';a.model.state.result=true;a.resultElapsed=.55;a.c.calls=[];a.render();safe();
  assert.ok(a.c.calls.some(c=>c[1]==='+¥4,242'));assert.ok(a.c.calls.some(c=>c[1]==='钱包 ¥6,900'));
  assert.equal(a.hits.filter(h=>h.id.startsWith('upgrade-')).length,6);assert.ok(!a.hits.some(h=>['result-home','result-album','result-map'].includes(h.id)));
  for(let i=0;i<a.hits.length;i++)for(let j=i+1;j<a.hits.length;j++){const b=a.hits[i],c=a.hits[j];assert.ok(b.x+b.w<=c.x||c.x+c.w<=b.x||b.y+b.h<=c.y||c.y+c.h<=b.y,`${b.id} overlaps ${c.id}`);}
});

test('V18 native return home suspends rain and hub touches cannot collect invisible rewards',t=>{
  const f=native(t),a=f.app;f.click('title-play');a.update(.55);a.model.startRound(NOW);
  a.model.state.events.active={type:'moneyRain',elapsed:1,remaining:5,items:[{id:1,x:.5,delay:0,speed:.3,amount:27,collected:false,bomb:false}]};
  a.render();f.click('settings-open');const rain=a.model.state.events.active;a.update(.1);assert.equal(rain.remaining,5);f.click('close');
  f.click('back-title');const wallet=a.model.state.wallet;a.update(.1);
  const p={identifier:1,clientX:0,clientY:a.stageTop+100};a.touchStart({touches:[p]});a.touchEnd({changedTouches:[p]});
  assert.equal(a.model.state.wallet,wallet);assert.equal(rain.remaining,5);assert.equal(rain.items[0].collected,false);
  f.click('title-play');a.update(.55);a.update(.05);assert.ok(rain.remaining<5);
});
