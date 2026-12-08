import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as h5 from '../src/model.js';
import * as wx from '../wechat-minigame/src/model.js';
import {MERGE_PIGS, SHINY_MESSAGE} from '../src/config.js';
import {GameAudio} from '../src/audio.js';
import {WxGameApp} from '../wechat-minigame/wxApp.js';
import {h5Fixture} from './helpers/h5.js';
import {makeHome} from './helpers/home.js';
import {wxMock} from './helpers/wechat.js';
const NOW=1000;
const adoption='获得新伙伴：Lv.1 呆萌奶猪（¥6/分）！';
const evolution=`合成进化！获得 Lv.2 ${MERGE_PIGS[1].name}（¥${MERGE_PIGS[1].ratePerMinute}/分）！`;

for(const [platform,{GameModel}] of [['H5',h5],['WeChat',wx]]){
  test(`V18.2 ${platform}: welcome grants a real rent-earning pig once, without retroactive rent or spending`,()=>{
    const m=new GameModel(null,()=>0,NOW),h=m.state.home,wallet=m.state.wallet;
    assert.equal(m.state.tutorial.homeWelcomed,false);assert.equal(m.homeRatePerMinute,0);
    h.pigNames[0]='stale';h.shiny[0]=true;
    assert.deepEqual(m.claimHomeWelcome(NOW+60000),{ok:true,pigGranted:1});
    assert.deepEqual(h.nest,[1,0,0,0,0,0,0,0]);assert.equal(h.pigNames[0],'');assert.equal(h.shiny[0],false);
    assert.equal(h.highestLevel,1);assert.equal(m.state.tutorial.homeWelcomed,true);assert.equal(h.bank,0);
    assert.equal(m.nestRatePerMinute,6);assert.ok(m.homeRatePerMinute>0);assert.equal(m.state.wallet,wallet);
    m.accrueHome(NOW+120000);assert.ok(h.bank>0);
    const saved=m.save();assert.deepEqual(m.claimHomeWelcome(NOW+180000),{ok:false,pigGranted:0});assert.equal(m.save(),saved);
    const copy=new GameModel(saved,()=>.99,NOW+120000);assert.equal(copy.state.tutorial.homeWelcomed,true);assert.deepEqual(copy.claimHomeWelcome(),{ok:false,pigGranted:0});
  });
  test(`V18.2 ${platform}: existing pigs and a full nest are preserved when claiming`,()=>{
    for(const nest of [[0,0,3,0,0,0,0,0],Array(8).fill(2)]){
      const m=new GameModel(null,()=>.99,NOW);Object.assign(m.state.home,{nest,highestLevel:7});
      m.state.home.pigNames[2]='布布';m.state.home.shiny[2]=true;const before=structuredClone(m.state.home);
      assert.deepEqual(m.claimHomeWelcome(NOW),{ok:true,pigGranted:0});assert.deepEqual(m.state.home,before);
    }
  });
  test(`V18.2 ${platform}: legacy migration and explicit boolean flags survive reload`,()=>{
    const base=JSON.parse(new GameModel(null,()=>.99,NOW).save());delete base.state.tutorial.homeWelcomed;
    const read=raw=>new GameModel(raw,()=>.99,NOW).state.tutorial.homeWelcomed;
    assert.equal(read(base),false);
    for(const change of [s=>s.tutorial.homeVisited=true,s=>s.home.nest[4]=1,s=>s.maxStage=3]){
      const raw=structuredClone(base);change(raw.state);assert.equal(read(raw),true);
      for(const value of [false,true]){raw.state.tutorial.homeWelcomed=value;assert.equal(read(raw),value);}
    }
    base.state.maxStage=2;assert.equal(read(base),false);
    for(const bad of [null,0,'true']){base.state.tutorial.homeWelcomed=bad;assert.equal(read(base),false);}
  });
}

for(const end of ['home-guide-next','tab-nest','tab-shop'])test(`V18.2 H5: welcome -> care pulse -> tabs pulse -> ${end}, with saved progress`,async t=>{
  const m=new h5.GameModel();m.state.maxStage=2;const f=await h5Fixture(t,m),sounds=[];
  t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));
  const pulse=id=>f.el(id).classes.has('guide-pulse');
  f.el('title-home').dispatch('click');assert.equal(f.el('home-welcome').hidden,false);assert.equal(f.el('home-guide').hidden,true);
  assert.equal(document.activeElement,f.el('home-welcome-claim'));assert.equal(pulse('home-care-dock'),false);
  f.el('tab-nest').dispatch('click');assert.equal(f.state.tutorial.homeVisited,false,'welcome cannot be skipped by a tab');
  f.el('home-guide-next').dispatch('click');assert.equal(f.state.tutorial.homeGuideStep,0);
  f.el('home-welcome-claim').dispatch('click');assert.equal(f.el('home-welcome').hidden,true);assert.equal(f.el('home-guide').hidden,false);
  assert.equal(f.state.home.nest[0],1);assert.equal(pulse('home-care-dock'),true);assert.equal(pulse('tab-nest'),false);
  assert.ok(sounds.includes('jackpot'));assert.ok(sounds.includes('oink'));assert.match(f.el('home-bubble').textContent,/呆萌奶猪 \+ 布丁仓鼠/);
  assert.equal(JSON.parse(f.storage.get(h5.SAVE_KEY)).state.tutorial.homeWelcomed,true);
  f.el(end==='home-guide-next'?'home-guide-next':'care-feed').dispatch('click');
  assert.equal(pulse('home-care-dock'),false);assert.equal(pulse('tab-nest'),true);assert.equal(pulse('tab-shop'),true);
  f.el('home-close').dispatch('click');f.el('title-home').dispatch('click');assert.equal(f.el('home-welcome').hidden,true);assert.equal(pulse('tab-nest'),true);
  f.el(end).dispatch('click');assert.equal(f.el('home-guide').hidden,true);
  for(const id of ['home-care-dock','tab-nest','tab-shop'])assert.equal(pulse(id),false);
  assert.equal(new h5.GameModel(f.storage.get(h5.SAVE_KEY)).state.tutorial.homeVisited,true);
});

test('V18.2 H5: adoption and merge announce level, name, rent and sound; failed adoption does not celebrate',t=>{
  const {g,home,sounds}=makeHome(t);g.state.wallet=1000;
  home.adopt.dispatch('click');assert.equal(home.status.textContent,adoption);assert.equal(home.bubble.textContent,adoption);assert.equal(sounds.filter(s=>s==='oink').length,1);
  home.merge(0,1);assert.equal(home.status.textContent,evolution);assert.equal(home.bubble.textContent,evolution);assert.equal(sounds.filter(s=>s==='merge').length,1);
  const count=sounds.length;g.state.wallet=0;home.adopt.dispatch('click');assert.equal(sounds.length,count);assert.equal(home.status.textContent,'腾空位或攒金币');
});

test('V18.2 H5: capturing a baby during play leaves an acquisition notice inside Home',async t=>{
  const m=new h5.GameModel();m.state.maxStage=2;m.claimHomeWelcome();m.markHomeVisited();
  const f=await h5Fixture(t,m),sounds=[];t.mock.method(GameAudio.prototype,'play',kind=>sounds.push(kind));
  f.el('title-play').dispatch('click');f.finishTransition();
  f.state.pigs=[{id:99,type:'baby',x:0,z:0,hp:1,maxHp:1,status:'running'}];f.el('capture-net').dispatch('click');
  assert.equal(f.state.home.nest.filter(Boolean).length,2);assert.ok(sounds.includes('oink'));
  f.el('home-open').dispatch('click');assert.equal(f.el('home-bubble').textContent.startsWith(adoption),true);assert.equal(f.el('home-status').textContent,f.el('home-bubble').textContent);
});

function native(t,width=375,height=812,reducedMotion=false){
  const host=wxMock({width,height}),sounds=[],audio={muted:false,play:kind=>sounds.push(kind),unlock(){},setMode(){},setBackground(){},destroy(){}};
  const oldWx=globalThis.wx;globalThis.wx=host;t.after(()=>{if(oldWx===undefined)delete globalThis.wx;else globalThis.wx=oldWx;});
  const app=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:24,safeBottom:20,now:()=>NOW,audio,rng:()=>.99,reducedMotion});
  t.after(()=>app.destroy());app.skipSplash();app.model.state.maxStage=2;
  const click=id=>{app.render();const hit=app.hits.find(h=>h.id===id);assert.ok(hit,id);const p={identifier:1,clientX:hit.x+hit.w/2,clientY:hit.y+hit.h/2};app.touchStart({touches:[p]});app.touchEnd({changedTouches:[p]});};
  const texts=()=>{app.c.calls.length=0;app.render();return app.c.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);};
  return {app,host,sounds,click,texts};
}
for(const [width,height,reduced] of [[320,568,false],[375,812,false],[430,932,true],[812,430,true]])test(`V18.2 WeChat ${width}×${height}: welcome isolation, safe targets and both pulse steps`,t=>{
  const {app:a,host,sounds,click,texts}=native(t,width,height,reduced),rings=[];
  const pulse=a.ui.guidePulse.bind(a.ui);t.mock.method(a.ui,'guidePulse',(...rect)=>{rings.push(rect);pulse(...rect);});
  const render=()=>{rings.length=0;return texts();};
  click('title-home');assert.ok(render().includes('小屋开张大礼包！'));assert.equal(rings.length,0);
  assert.deepEqual(a.hits.map(h=>h.id),['home-welcome-claim']);const claim=a.hits[0];assert.ok(claim.y>=a.safeTop&&claim.y+claim.h<=a.bottom);assert.ok(claim.h>=44);
  const before=a.model.save(),p={identifier:1,clientX:5,clientY:a.roomRect.y+10};a.touchStart({touches:[p]});a.touchEnd({changedTouches:[p]});assert.equal(a.model.save(),before);
  click('home-welcome-claim');assert.ok(!render().includes('小屋开张大礼包！'));assert.equal(rings.length,1);
  const care=a.hits.find(h=>h.id==='feed');assert.ok(rings[0][1]<=care.y&&rings[0][1]+rings[0][3]>=care.y+care.h);
  assert.equal(a.model.state.home.nest[0],1);assert.ok(sounds.includes('jackpot'));assert.ok(sounds.includes('oink'));
  assert.equal(JSON.parse(host.storage.get(wx.SAVE_KEY)).state.tutorial.homeWelcomed,true);
  click('home-guide-next');render();assert.equal(rings.length,2);
  for(const [i,id] of ['nest','shop'].entries()){const hit=a.hits.find(h=>h.id===id);assert.deepEqual(rings[i],[hit.x,hit.y,hit.w,hit.h]);}
  click('home-guide-next');render();assert.equal(rings.length,0);assert.equal(a.model.state.tutorial.homeVisited,true);
  click('close');click('title-home');assert.ok(!render().includes('小屋开张大礼包！'));assert.equal(a.c.depth,0);
});

test('V18.2 WeChat: adoption, merge and received/captured pigs show feedback on title Home and play Home',t=>{
  const {app:a,click,texts,sounds}=native(t);click('title-home');click('home-welcome-claim');click('nest');a.model.state.wallet=1000;
  click('adopt');assert.equal(a.homeNotice,adoption);assert.equal(texts().filter(s=>typeof s==='string').join('').includes(adoption),true);
  click('nest-0');click('nest-1');assert.equal(a.homeNotice,evolution);assert.ok(sounds.includes('merge'));
  click('drawer-close');click('close');a.handle(a.model.receiveBaby(NOW));assert.equal(a.homeNotice,adoption);
  click('title-home');assert.ok(texts().join('').includes(adoption));click('close');
  a.screen='play';a.model.state.stage=2;a.model.startRound(NOW);a.model.state.pigs.pop();const baby=a.model.spawn('baby');a.handle(a.model.captureBaby(baby.id,NOW));
  a.open('home');assert.equal(a.homeNotice,adoption);assert.ok(texts().join('').includes(adoption));
  a.model.rng=()=>0;a.handle(a.model.receiveBaby(NOW));assert.ok(a.homeNotice.includes(SHINY_MESSAGE));assert.ok(a.homeNotice.includes(adoption));
});

test('V18.2: H5 companion illustrations, live feedback and reduced-motion static highlight are present',()=>{
  const html=readFileSync('index.html','utf8'),css=readFileSync('styles.css','utf8');
  const welcome=html.slice(html.indexOf('<section id="home-welcome"'),html.indexOf('<section id="rename-dialog"'));
  for(const text of ['小屋开张大礼包！','data-doodle="pig"','data-doodle="hamster"','免费入住猪窝，每分钟躺赚 ¥6 房租！','升级「打工仓鼠」技能还会上场自动敲罐！','收下搭档，开始经营！'])assert.ok(welcome.includes(text),text);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.guide-pulse\{animation:none;box-shadow:/);
  assert.match(css,/\.home-guide\{border:1\.8px solid var\(--ui-border-soft\);background:var\(--ui-paper-tint\)/);
});
