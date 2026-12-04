import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawTitleArt, TITLE_ART, TITLE_RUNNERS, titleRunnerPose, doodle } from '../src/doodleStage.js';
import { drawTitleArt as wxArt } from '../wechat-minigame/src/doodleStage.js';
import { titleLogoSVG } from '../src/titleLogo.js';
import { titleLogoSVG as wxLogo } from '../wechat-minigame/src/titleLogo.js';
import { titleHit, TitleView } from '../src/titleView.js';
import { GameAudio } from '../src/audio.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';

const read=p=>readFileSync(p,'utf8');
function recording(){
  const c=canvasMock().ctx;
  // Record paints too: geometry alone cannot detect a missing flash or wrong palette.
  for(const method of ['fill','stroke','fillRect','fillText']){
    const original=c[method];
    c[method]=(...args)=>{c.calls.push(['paint',method,method==='stroke'?c.strokeStyle:c.fillStyle,c.globalAlpha]);original(...args);};
  }
  return c;
}
const coins=c=>c.calls.filter(([op,text])=>op==='fillText'&&text==='¥').length;
const hasText=(c,text)=>c.calls.some(([op,value])=>op==='fillText'&&value===text);
const hasPaint=(c,color)=>c.calls.some(([op,,value])=>op==='paint'&&value===color);

test('V16 SVG 砸 keeps 匚 and an open-bottom 巾 in every stroke layer on both hosts',()=>{
  for(const svg of [titleLogoSVG(),wxLogo()]){
    const paths=[...svg.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1]);
    const za=paths.filter(d=>d.startsWith('M 4 8 L 25 7'));
    assert.equal(za.length,3);
    for(const path of za){
      const right=path.slice(path.indexOf('M 32 7'));
      assert.match(right,/^M 32 7 L 54 7 M 32 7 L 32 48 L 55 48/);
      assert.match(right,/M 39 37 L 39 19 L 49 19 L 49 37 M 44 12 L 44 43$/);
      assert.doesNotMatch(right,/Z|L 39 36/);
    }
    assert.equal((svg.match(/class="logo-letter"/g)||[]).length,5);
    assert.match(svg,/月底救急/);assert.doesNotMatch(svg,/logo-ear/);
  }
});

test('V16 cast geometry and hit testing follow recoil through its complete lifetime',()=>{
  assert.deepEqual(TITLE_ART,{width:360,height:400});
  assert.deepEqual(TITLE_RUNNERS,[{kind:'pink',x:184,y:214,r:74},{kind:'hamster',x:66,y:274,r:34},{kind:'gold',x:298,y:266,r:34}]);
  for(const r of TITLE_RUNNERS)for(const reduced of [false,true]){
    for(const age of [-.01,0,.1,.3,.8,1.099,1.1,2]){
      const p=titleRunnerPose(r,age,reduced,{[r.kind]:0});
      assert.equal(p.age,age>=0&&age<1.1?age:null);
      if(reduced)assert.equal(p.y,r.y);
      else if(age===.3)assert.ok(p.y<r.y-35);
      assert.equal(titleHit(p.x,p.y,age,reduced,{[r.kind]:0}),r.kind);
    }
  }
});

for(const [platform,draw] of [['H5',drawTitleArt],['WeChat',wxArt]]){
  test(`V16 ${platform} paper, tape, giant bank and toy mallet draw with finite balanced Canvas state`,()=>{
    for(const time of [0,.1,.3,.7,1.099,1.1,123])for(const reduced of [false,true]){
      const c=recording();draw(c,time,reduced,{pink:0,hamster:0,gold:0},360);
      assert.equal(c.depth,0);
      for(const color of ['#fffdf5','#f2d896','#f295a8','#f2c98a','#c89a68','#e85a4a','#f4cd58'])assert.ok(hasPaint(c,color),color);
      for(const label of ['本月待还账单','急!','¥¥¥','戳猪试砸!'])assert.ok(hasText(c,label),label);
    }
  });
  test(`V16 ${platform} mallet travels to contact, squashes and flashes the bank, then throws exactly five coins`,()=>{
    const idle=recording(),hit=recording(),recoil=recording(),done=recording();
    draw(idle,.1,false,{},360);draw(hit,.1,false,{pink:0},360);draw(recoil,.3,false,{pink:0},360);draw(done,1.1,false,{pink:0},360);
    assert.ok(hasText(idle,'休想砸我!'));assert.ok(hasText(hit,'哎哟! 爆金币!'));
    assert.equal(coins(hit)-coins(idle),5);assert.equal(coins(recoil)-coins(idle),5);assert.equal(coins(done),coins(idle));
    assert.ok(hasPaint(hit,'#ffffff'));assert.ok(hasPaint(hit,'#fff0bf'));assert.ok(hasPaint(hit,'#a8d9dd'));
    assert.ok(hit.calls.some(([op,x,y])=>op==='scale'&&x>1&&y<1),'impact squash');
    assert.ok(idle.calls.some(([op,x,y])=>op==='translate'&&x===258&&y<100),'poised mallet');
    assert.ok(hit.calls.some(([op,x,y])=>op==='translate'&&x===192&&y>125&&y<160),'mallet lands over the slot');
    assert.notDeepEqual(hit.calls,recoil.calls);assert.equal(hit.depth,0);assert.equal(recoil.depth,0);
    const expired=recording();draw(expired,1.1,false,{},360);assert.deepEqual(done.calls,expired.calls);
  });
  test(`V16 ${platform} reduced motion freezes idle and active reactions, including the static coin ring`,()=>{
    const idle=recording(),later=recording();draw(idle,0,true,{},360);draw(later,123,true,{},360);assert.deepEqual(idle.calls,later.calls);
    for(const kind of ['pink','hamster','gold']){
      const a=recording(),b=recording(),c=recording();
      draw(a,.1,true,{[kind]:0},360);draw(b,.8,true,{[kind]:0},360);draw(c,123,true,{[kind]:122.5},360);
      assert.deepEqual(a.calls,b.calls);assert.deepEqual(a.calls,c.calls);assert.notDeepEqual(a.calls,idle.calls);
      assert.equal(a.depth,0);if(kind==='pink')assert.equal(coins(a)-coins(idle),5);
    }
    const future=recording();draw(future,0,true,{pink:1},360);assert.deepEqual(future.calls,idle.calls);
  });
}

test('V16 title drawing restores the shared boiling-line clock and both hosts paint identically',()=>{
  const before=canvasMock().ctx,after=canvasMock().ctx;doodle.frame(47);
  doodle.wobblyLine(before,0,0,30,10,'#000');drawTitleArt(recording(),123,true,{pink:122.5});doodle.wobblyLine(after,0,0,30,10,'#000');
  assert.deepEqual(before.calls,after.calls);doodle.frame(0);
  for(const reduced of [false,true])for(const time of [0,.1,.3,.7,1.1]){
    const a=recording(),b=recording();drawTitleArt(a,time,reduced,{pink:0},360);wxArt(b,time,reduced,{pink:0},360);assert.deepEqual(a.calls,b.calls);
  }
});

test('V16 H5 pointer and keyboard smash play hit + oink, reset reactions, and preserve the round',async t=>{
  const f=await h5Fixture(t),sounds=[];let title;
  t.mock.method(GameAudio.prototype,'play',k=>sounds.push(k));
  const poke=TitleView.prototype.poke;t.mock.method(TitleView.prototype,'poke',function(kind){title=this;return poke.call(this,kind);});
  const before=JSON.stringify(f.state);
  f.el('title-art').dispatch('click',{clientX:184,clientY:214*470/400});assert.deepEqual(sounds,['hit','oink']);
  title.pokes.pink=-10;sounds.length=0;
  f.el('title-art').dispatch('keydown',{key:'Enter'});assert.deepEqual(sounds,['hit','oink']);assert.ok(title.pokes.pink>=0);
  assert.equal(JSON.stringify(f.state),before);assert.equal(f.el('title-screen').hidden,false);
  f.el('title-screen').hidden=true;sounds.length=0;assert.equal(title.poke('pink'),false);assert.deepEqual(sounds,[]);
});

for(const [width,height] of [[320,568],[375,667],[390,844]])for(const reducedMotion of [false,true]){
  test(`V16 native ${width}×${height} reduced=${reducedMotion}: all cast targets stay above the CTA and touch triggers the shared reaction`,t=>{
    const wx=wxMock({width,height}),old=globalThis.wx;globalThis.wx=wx;const sounds=[];
    const audio={muted:false,unlock(){},play:k=>sounds.push(k),setMode(){},setBackground(){},destroy(){}};
    const app=new WxGameApp({host:wx,canvas:wx.createCanvas(),width,height,audio,reducedMotion});app.skipSplash();
    t.after(()=>{app.destroy();if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
    const before=app.model.save();
    for(const kind of ['pink','hamster','gold']){
      app.render();const hit=app.hits.find(h=>h.id==='title-poke-'+kind),play=app.hits.find(h=>h.id==='title-play');
      assert.ok(hit.w>=44&&hit.h>=44);assert.ok(hit.y+hit.h<play.y);assert.ok(hit.x>=0&&hit.x+hit.w<=width);
      const p={identifier:1,clientX:hit.x+hit.w/2,clientY:hit.y+hit.h/2};app.touchStart({touches:[p]});app.touchEnd({changedTouches:[p]});
      assert.equal(app.screen,'title');assert.equal(app.titlePokes[kind],app.elapsed);
      if(kind==='pink')assert.ok(hasText(app.c,'哎哟! 爆金币!'));
      app.update(.3);
    }
    assert.deepEqual(sounds,['hit','oink','poke','oink']);assert.equal(app.model.save(),before);
    assert.equal(app.c.depth,0);assert.ok(app.c.calls.some(([op,,color])=>op==='addColorStop'&&color==='#faf0d7'));
  });
}

test('V16 H5 desk, native fade, accessible description and generated modules are synced',()=>{
  const css=read('styles.css'),html=read('index.html'),ui=read('wechat-minigame/wxUI.js');
  assert.match(css,/radial-gradient\(circle at 50% 34%,#fffaf0 0%,#faf0d7 58%,#f1e1bc 100%\)/);
  assert.match(css,/repeating-linear-gradient\([^}]*rgba\(156,130,102,0\.08\)[^}]*28px/);
  assert.match(css,/\.title-ground\{[^}]*#f1e1bc00 0%,#f1e1bc 26%,#f1e1bc 100%/);
  assert.match(css,/\.title-shortcuts button\{[^}]*box-shadow:0 3px #c5b18b/);
  assert.match(html,/aria-label="戳粉猪试砸，挥锤爆金币！/);assert.doesNotMatch(ui,/#cfe3be|#b4c69e/);
  for(const file of ['doodleStage','titleLogo','titleView'])assert.equal(read(`src/${file}.js`),read(`wechat-minigame/src/${file}.js`));
});
