import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel, SAVE_KEY } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { DoodleStage, drawTitleArt, TITLE_ART, TITLE_EARTH, TITLE_RUNNERS } from '../src/doodleStage.js';
import { DoodleStage as WxStage, drawTitleArt as wxArt } from '../wechat-minigame/src/doodleStage.js';
import { drawTitleLogo, titleLogoSVG } from '../src/titleLogo.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';
import { coverBounds } from '../src/panorama.js';
const NOW=new Date(2026,11,4,12).getTime();
const read=p=>readFileSync(p,'utf8');
function stage(t,Stage,model){
  const old=globalThis.wx;globalThis.wx={createCanvas:canvasMock};
  t.after(()=>{if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
  const s=new Stage(canvasMock(),{width:360,height:470,dpr:1});s.sync(model.state);t.after(()=>s.destroy());return s;
}
for(const [platform,Model,Stage,art] of [['H5',GameModel,DoodleStage,drawTitleArt],['WeChat',WxModel,WxStage,wxArt]]){
  test(`V15 ${platform} sketchbook receipt horizon and running trio render finite balanced idle frames`,()=>{
    assert.deepEqual(TITLE_ART,{width:360,height:400});assert.deepEqual(TITLE_EARTH,{x:180,y:252,r:162});
    assert.deepEqual(TITLE_RUNNERS.map(r=>r.kind),['pink','gold','hamster']);
    for(const time of [0,2,21,42,63,84]){
      const c=canvasMock().ctx;art(c,time,false,{},360);
      assert.ok(c.calls.some(([k,x,y])=>k==='translate'&&x===TITLE_EARTH.x&&y===TITLE_EARTH.y));
      assert.ok(c.calls.some(([k,text])=>k==='fillText'&&text==='月底账单 · PAID?'));
      assert.ok(c.calls.some(([k,text])=>k==='fillText'&&text==='房租 ¥2,500'));
      assert.equal(c.depth,0);
    }
    const a=canvasMock().ctx,b=canvasMock().ctx;art(a,0,true);art(b,123,true);assert.deepEqual(a.calls,b.calls);
  });
  test(`V15 ${platform} actual occupied grass → tracked escaped pig → permanent completion and save reload`,t=>{
    const m=new Model(null,()=>.5,NOW),s=stage(t,Stage,m);
    assert.deepEqual(m.state.tutorial,{grassTapped:false,pigSmashed:false,homeUnlockSeen:false,homeWelcomed:false,homeVisited:false,homeGuideStep:0});
    const first=s.getTutorialTarget();assert.equal(first.step,1);assert.ok(['bush','fern'].includes(first.cover.kind));
    assert.deepEqual(s.pick(first.x,first.y),{kind:'cover',id:first.id});
    const occupied=m.state.covers.filter(c=>['bush','fern'].includes(c.kind)&&m.state.pigs.some(p=>p.status==='hiding'&&p.coverId===c.id));
    const distances=occupied.map(c=>{const b=coverBounds(c);return Math.hypot(b.x-s.cameraX-180,b.y-235);});
    assert.equal(Math.hypot(first.x-180,first.y-235),Math.min(...distances));
    const events=m.flushCover(first.id,100,{wallNow:NOW});assert.ok(events.some(e=>e.kind==='flush'));
    const second=s.getTutorialTarget();assert.equal(second.step,2);assert.equal(second.id,events.find(e=>e.kind==='flush').pig.id);
    const saved=new Model(m.save(),()=>.5,NOW);assert.deepEqual(saved.state.tutorial,{grassTapped:true,pigSmashed:false,homeUnlockSeen:false,homeWelcomed:false,homeVisited:false,homeGuideStep:0});
    second.pig.x+=.1;second.pig.air=0;second.pig.exposedTimer=0;
    assert.notEqual(s.getTutorialTarget().x,second.x);
    const before=m.state.wallet;
    for(let i=0;i<20&&!m.state.tutorial.pigSmashed;i++)m.hit(second.id,500+i*200);
    assert.ok(m.state.wallet>before);assert.deepEqual(m.state.tutorial,{grassTapped:true,pigSmashed:true,homeUnlockSeen:false,homeWelcomed:false,homeVisited:false,homeGuideStep:0});assert.equal(s.getTutorialTarget(),null);
    const loaded=new Model(m.save(),()=>.5,NOW);assert.equal(loaded.state.tutorial.pigSmashed,true);
    loaded.state.phase='settled';loaded.state.result=false;loaded.nextStage(NOW);assert.equal(loaded.state.tutorial.pigSmashed,true);
  });
  test(`V15 ${platform} empty grass, hamster flush and nonlethal hit cannot skip interactive steps`,t=>{
    const m=new Model(null,()=>.99,NOW),s=stage(t,Stage,m);
    const empty=m.state.covers.find(c=>!m.state.pigs.some(p=>p.status==='hiding'&&p.coverId===c.id));
    m.flushCover(empty.id,1,{wallNow:NOW});assert.equal(m.state.tutorial.grassTapped,false);
    let p=s.getTutorialTarget();m.flushCover(p.id,2,{hamster:true});assert.equal(m.state.tutorial.grassTapped,false);
    // A different occupied cover still advances on the player's successful tap.
    p=s.getTutorialTarget();m.flushCover(p.id,3);p=s.getTutorialTarget();p.pig.hp=100;p.pig.exposedTimer=0;
    m.hit(p.id,4);assert.equal(m.state.tutorial.pigSmashed,false);assert.equal(s.getTutorialTarget().step,2);
    m.hit(p.id,200,{hamster:true,forceKill:true});assert.equal(m.state.tutorial.pigSmashed,false);
  });
  test(`V15 ${platform} guide drawing is finite and balanced; reduced motion freezes hand and ripple`,t=>{
    const m=new Model(null,()=>.5,NOW),s=stage(t,Stage,m);
    for(const step of [1,2]){
      if(step===2)m.flushCover(s.getTutorialTarget().id,100,{wallNow:NOW});
      const a=canvasMock().ctx,b=canvasMock().ctx;s.reduced=true;s.time=0;s.drawTutorial(a);s.time=123;s.drawTutorial(b);
      assert.deepEqual(a.calls,b.calls);assert.equal(a.depth,0);assert.equal(b.depth,0);
      s.reduced=false;s.time=.2;s.drawTutorial(b);assert.notDeepEqual(a.calls,b.calls);assert.equal(b.depth,0);
      assert.ok(a.calls.some(([k,text])=>k==='fillText'&&text===(step===1?'点草丛，拍出小猪！':'快砸碎它赚金币！')));
    }
    for(const patch of [{stage:2},{phase:'settled'},{events:{active:{type:'scratch'}}},{tutorial:{grassTapped:true,pigSmashed:true}}]){
      const prev={...m.state};Object.assign(m.state,patch);assert.equal(s.getTutorialTarget(),null);Object.assign(m.state,prev);
    }
    s.tutorialVisible=false;assert.equal(s.getTutorialTarget(),null);
  });
  for(const version of [1,2,3,5,6,7,7.5,7.6,8])test(`V15 ${platform} old v${version} save does not restart onboarding`,()=>{
    const raw=JSON.parse(new Model(null,()=>.5,NOW).save());raw.version=version;delete raw.state.tutorial;
    let loaded=new Model(raw,()=>.5,NOW);assert.deepEqual(loaded.state.tutorial,{grassTapped:true,pigSmashed:true,homeUnlockSeen:false,homeWelcomed:false,homeVisited:false,homeGuideStep:0});
    raw.state.tutorial={grassTapped:true};loaded=new Model(raw,()=>.5,NOW);assert.equal(loaded.state.tutorial.pigSmashed,true);
  });
  test(`V15 ${platform} stage 2 migration suppresses a partial tutorial`,()=>{
    const m=new Model(null,()=>.5,NOW),raw=JSON.parse(m.save());raw.state.stage=2;
    assert.deepEqual(new Model(raw,()=>.5,NOW).state.tutorial,{grassTapped:true,pigSmashed:true,homeUnlockSeen:false,homeWelcomed:false,homeVisited:false,homeGuideStep:0});
  });
}
test('V15 SVG five round path letters wave independently; stamp and stars animate with a reduced-motion stop',()=>{
  const svg=titleLogoSVG(),css=read('styles.css');assert.equal((svg.match(/class="logo-letter"/g)||[]).length,5);
  assert.match(svg,/stroke-width="14"/);assert.match(svg,/stroke="#fff8e7"/);assert.doesNotMatch(svg,/<text\b|<image\b/);
  for(const name of ['logo-wave','logo-stamp','logo-sparkle','cta-ring'])assert.ok(css.includes('@keyframes '+name));
  assert.match(css,/animation-delay:calc\(var\(--letter\)/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.logo-letter[^}]*animation:none!important/);
  const a=canvasMock().ctx,b=canvasMock().ctx;drawTitleLogo(a,0,0,340,0,true);drawTitleLogo(b,0,0,340,42,true);assert.deepEqual(a.calls,b.calls);
  drawTitleLogo(b,0,0,340,1,false);assert.notDeepEqual(a.calls,b.calls);assert.equal(b.depth,0);
});
test('V15 independent CTA ticket, crescent highlight, coral gradient, ring and single compact title layout',()=>{
  const html=read('index.html'),css=read('styles.css');assert.match(html,/id="title-ticket"[\s\S]*class="cta-ring"[\s\S]*id="title-play"/);
  assert.match(css,/#title-art\{[^}]*margin:-28px 0 0;flex:none/);assert.doesNotMatch(css,/justify-content:space-between[^}]*\}[^]*\.title-inner h1\{margin:4px 6px/);
  assert.match(css,/\.title-play::before\{[^}]*background:#e8735b/);assert.match(css,/\.title-play::after\{[^}]*border:1\.4px dashed/);
  assert.match(css,/\.title-ground\{[^}]*linear-gradient\(180deg,#f1e1bc00/);
});
test('V15 toast belongs to stage below HUD, and live tutorial has an accessible status',()=>{
  const html=read('index.html'),css=read('styles.css');assert.match(html,/<\/header>\s*<section class="stage"[^>]*>\s*<div class="album-toast" id="toast"/);
  assert.match(css,/\.stage #toast\{position:absolute;top:8px/);assert.match(css,/\.stage\{top:var\(--hud-height\)/);
  assert.doesNotMatch(css,/@keyframes album-pop\{[^}]*translateY\(-/);
  assert.match(html,/id="tutorial-status"[^>]*role="status"/);assert.doesNotMatch(css,/top:15\.5%/);
});
test('V15 H5 real pointer handlers complete both steps and persist without HUD toast overlap',async t=>{
  const f=await h5Fixture(t,new GameModel(null,()=>.5,NOW));f.el('title-play').dispatch('click');f.finishTransition();f.frame(1000);
  const first=f.scene.getTutorialTarget();assert.equal(first.step,1);
  const tap=p=>{f.el('stage').dispatch('pointerdown',{clientX:p.x,clientY:p.y});f.el('stage').dispatch('pointerup',{clientX:p.x,clientY:p.y});};
  tap(first);assert.equal(f.state.tutorial.grassTapped,true);let second=f.scene.getTutorialTarget();assert.equal(second.step,2);
  second.pig.hp=1;second.pig.exposedTimer=0;tap(second);
  assert.equal(f.state.tutorial.pigSmashed,true);assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.tutorial.pigSmashed,true);
  assert.equal(f.scene.getTutorialTarget(),null);assert.ok(f.el('toast').textContent);assert.doesNotMatch(f.el('title-play').innerHTML,/<small/);
  assert.match(f.el('title-ticket').textContent,/第 1 关/);
});
for(const [width,height] of [[320,568],[375,667],[390,844]])test(`V15 native ${width}×${height}: touch tutorial, ticket, controls and toast stay within safe bounds`,t=>{
  const wx=wxMock({width,height}),old=globalThis.wx;globalThis.wx=wx;let now=NOW;
  const audio={muted:false,unlock(){},play(){},setMode(){},setBackground(){},destroy(){}};
  const app=new WxGameApp({host:wx,canvas:wx.createCanvas(),width,height,now:()=>now,audio,rng:()=>.5});
  t.after(()=>{app.destroy();if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
  app.skipSplash();for(const hit of app.hits){assert.ok(hit.x>=0&&hit.x+hit.w<=width);assert.ok(hit.y>=app.safeTop&&hit.y+hit.h<=app.bottom);}
  const play=app.hits.find(h=>h.id==='title-play'),ticket=app.c.calls.find(q=>q[0]==='fillText'&&String(q[1]).startsWith('第 1 关 ·'));
  assert.ok(ticket);assert.ok(play.h>=44);
  app.playFromTitle();app.update(.55);let guide=app.guide;assert.equal(guide.step,1);
  const tap=p=>{now+=350;const pt={identifier:1,clientX:p.x,clientY:app.stageTop+p.y};app.touchStart({touches:[pt]});app.touchEnd({changedTouches:[pt]});};
  tap(guide);guide=app.guide;assert.equal(guide.step,2);guide.pig.hp=1;guide.pig.exposedTimer=0;tap(guide);
  assert.equal(app.model.state.tutorial.pigSmashed,true);assert.equal(app.guide,null);
  assert.equal(JSON.parse(wx.storage.get(SAVE_KEY)).state.tutorial.pigSmashed,true);
  app.c.calls.length=0;app.notice('新发现：摸鱼隐身猪 · 金币收益永久 +5%');app.render();
  const toast=app.c.calls.find(q=>q[0]==='fillText'&&String(q[1]).startsWith('新发现'));
  assert.ok(toast[3]>=app.stageTop+8);assert.equal(app.c.depth,0);assert.equal(app.scene.c.depth,0);
});
test('V15 all affected shared modules are byte-identical; no remote assets or system emoji',()=>{
  for(const name of ['doodleStage','titleView','titleLogo','model'])assert.equal(read(`src/${name}.js`),read(`wechat-minigame/src/${name}.js`));
  for(const file of ['index.html','src/titleLogo.js','src/titleView.js','src/doodleStage.js','wechat-minigame/wxUI.js']){
    const s=read(file);assert.doesNotMatch(s,/[\u{1F300}-\u{1FAFF}]/u);assert.doesNotMatch(s,/(?:src|href)=["']https?:\/\//);
  }
});
