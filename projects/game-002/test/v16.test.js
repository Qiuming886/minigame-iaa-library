import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawTitleArt, TITLE_ART, TITLE_EARTH, TITLE_RUNNERS, titleRunnerPose, doodle } from '../src/doodleStage.js';
import { drawTitleArt as wxArt, TITLE_EARTH as wxEarth } from '../wechat-minigame/src/doodleStage.js';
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
  // Record paints too: geometry alone cannot detect a missing fill or wrong palette.
  for(const method of ['fill','stroke','fillRect','fillText']){
    const original=c[method];
    c[method]=(...args)=>{c.calls.push(['paint',method,method==='stroke'?c.strokeStyle:c.fillStyle,c.globalAlpha,c.lineWidth]);original(...args);};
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

test('V16.1 cast geometry and hit testing follow the trot and hop through their complete lifetime',()=>{
  assert.deepEqual(TITLE_ART,{width:360,height:400});
  assert.deepEqual(TITLE_EARTH,{x:180,y:252,r:162});assert.deepEqual(wxEarth,TITLE_EARTH);
  assert.ok(Object.isFrozen(TITLE_ART)&&Object.isFrozen(TITLE_EARTH)&&Object.isFrozen(TITLE_RUNNERS));
  assert.deepEqual(TITLE_RUNNERS,[{kind:'pink',x:156,y:68,r:34},{kind:'gold',x:224,y:74,r:36},{kind:'hamster',x:96,y:96,r:28}]);
  for(const r of TITLE_RUNNERS)for(const reduced of [false,true]){
    for(const age of [-.01,0,.1,.3,.8,1.099,1.1,2]){
      const p=titleRunnerPose(r,age,reduced,{[r.kind]:0});
      assert.equal(p.age,age>=0&&age<1.1?age:null);
      if(reduced)assert.equal(p.y,r.y);
      else{
        const bob=Math.abs(Math.sin(age*9+r.x))*3.5;
        const hop=p.age===null?0:Math.sin(Math.min(1,age/.6)*Math.PI)*38;
        assert.ok(Math.abs(p.y-(r.y-bob-hop))<1e-10);
      }
      assert.equal(titleHit(p.x,p.y,age,reduced,{[r.kind]:0}),r.kind);
    }
  }
});

for(const [platform,draw] of [['H5',drawTitleArt],['WeChat',wxArt]]){
  test(`V16.1 ${platform} receipt wheel, sky and running trio draw with finite balanced Canvas state`,()=>{
    for(const time of [0,.1,.3,.7,1.099,1.1,123])for(const reduced of [false,true]){
      const c=recording();draw(c,time,reduced,{pink:0,hamster:0,gold:0},360);
      assert.equal(c.depth,0);
      for(const color of ['#fffdf4','#fffdf6','#e8d8b8','#f295a8','#f2c98a','#f4cd58','#f7dc83'])assert.ok(hasPaint(c,color),color);
      for(const label of ['奶茶 ¥28','房租 ¥2,500','宵夜 ¥68','外卖 ¥45','咖啡 ¥32','花呗 ¥888','猫粮 ¥120','水电 ¥160','月底账单 · PAID?','急!','待还'])assert.ok(hasText(c,label),label);
    }
  });
  test(`V16.1 ${platform} serrated paper and its eight entries rotate counterclockwise beneath the runners`,()=>{
    for(const time of [0,1,4,123]){
      const c=recording();draw(c,time,false,{},360);
      const origin=c.calls.findIndex(([op,x,y])=>op==='translate'&&x===180&&y===252);
      assert.deepEqual(c.calls[origin+1],['rotate',-time*.16]);
      const edge=c.calls.slice(origin+3,origin+147);
      assert.equal(edge.length,144);assert.equal(edge[0][0],'moveTo');
      assert.ok(edge.slice(1).every(([op])=>op==='lineTo'));
      const radii=edge.map(([,x,y])=>Math.hypot(x,y));
      for(let i=0;i<radii.length;i++)assert.ok(Math.abs(radii[i]-(i%2?159:162))<.6);
      assert.ok(c.calls.some(([op,method,color,,width])=>op==='paint'&&method==='stroke'&&color==='#2b2420'&&width===3));
      assert.equal(c.calls.filter(([op,method,color])=>op==='paint'&&method==='stroke'&&color==='rgba(156,130,102,0.45)').length,8);
      for(const r of TITLE_RUNNERS){
        const pose=titleRunnerPose(r,time);
        assert.ok(c.calls.some(([op,x,y],i)=>i>origin&&op==='translate'&&x===pose.x&&y===pose.y),r.kind);
      }
    }
  });
  for(const kind of ['pink','gold','hamster'])test(`V16.1 ${platform} ${kind} hops with its own reaction, then expires cleanly`,()=>{
    const idle=recording(),hit=recording(),hop=recording(),done=recording();
    draw(idle,.1,false,{},360);draw(hit,.1,false,{[kind]:0},360);draw(hop,.3,false,{[kind]:0},360);draw(done,1.1,false,{[kind]:0},360);
    const extraCoins=kind==='hamster'?0:3;
    assert.equal(coins(hit)-coins(idle),extraCoins);assert.equal(coins(hop)-coins(idle),extraCoins);assert.equal(coins(done),coins(idle));
    assert.notDeepEqual(hit.calls,idle.calls);assert.notDeepEqual(hit.calls,hop.calls);
    if(kind==='pink'){assert.ok(hasText(hit,'哎哟!'));assert.ok(hasPaint(idle,'#a8d9dd'));}
    if(kind==='hamster')assert.ok(hit.calls.filter(([op,method,color])=>op==='paint'&&method==='fill'&&color==='#f295a8').length>idle.calls.filter(([op,method,color])=>op==='paint'&&method==='fill'&&color==='#f295a8').length,'pink heart');
    assert.equal(hit.depth,0);assert.equal(hop.depth,0);
    const expired=recording();draw(expired,1.1,false,{},360);assert.deepEqual(done.calls,expired.calls);
  });
  test(`V16.1 ${platform} reduced motion freezes the whole scene and active reactions, including coin pops`,()=>{
    const idle=recording(),later=recording();draw(idle,0,true,{},360);draw(later,123,true,{},360);assert.deepEqual(idle.calls,later.calls);
    for(const kind of ['pink','hamster','gold']){
      const a=recording(),b=recording(),c=recording();
      draw(a,.1,true,{[kind]:0},360);draw(b,.8,true,{[kind]:0},360);draw(c,123,true,{[kind]:122.5},360);
      assert.deepEqual(a.calls,b.calls);assert.deepEqual(a.calls,c.calls);assert.notDeepEqual(a.calls,idle.calls);
      assert.equal(a.depth,0);assert.equal(coins(a)-coins(idle),kind==='hamster'?0:3);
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
  f.el('title-art').dispatch('click',{clientX:156,clientY:68*470/400});assert.deepEqual(sounds,['hit','oink']);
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
      if(kind==='pink')assert.ok(hasText(app.c,'哎哟!'));
      app.update(.3);
    }
    assert.deepEqual(sounds,['hit','oink','poke','oink']);assert.equal(app.model.save(),before);
    assert.equal(app.c.depth,0);assert.ok(app.c.calls.some(([op,,color])=>op==='addColorStop'&&color==='#faf0d7'));
  });
}

test('V16.1 H5 paper, native fade, accessible description and generated modules are synced',()=>{
  const css=read('styles.css'),html=read('index.html'),ui=read('wechat-minigame/wxUI.js');
  assert.match(css,/radial-gradient\(circle at 50% 34%,#fffaf0 0%,#faf0d7 58%,#f1e1bc 100%\)/);
  assert.match(css,/repeating-linear-gradient\([^}]*rgba\(156,130,102,0\.08\)[^}]*28px/);
  assert.match(css,/\.title-ground\{[^}]*#f1e1bc00 0%,#f1e1bc 26%,#f1e1bc 100%/);
  assert.match(css,/\.title-shortcuts button \[data-doodle\]\{[^}]*box-shadow:0 3px 0 #c5b18b/);
  assert.match(html,/aria-label="布丁仓鼠、粉猪和皇冠金猪在滚动账单上奔跑；戳小猪跳跃爆金币，逗仓鼠冒爱心/);assert.doesNotMatch(ui,/#cfe3be|#b4c69e/);
  for(const file of ['doodleStage','titleLogo','titleView'])assert.equal(read(`src/${file}.js`),read(`wechat-minigame/src/${file}.js`));
});
