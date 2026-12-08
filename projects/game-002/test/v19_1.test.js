import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drawResultHero} from '../src/homeArt.js';
import {drawResultHero as wxHero} from '../wechat-minigame/src/homeArt.js';
import {GameModel} from '../src/model.js';
import {SKILLS} from '../src/config.js';
import {WxGameApp} from '../wechat-minigame/wxApp.js';
import {canvasMock,wxMock} from './helpers/wechat.js';
import {h5Fixture} from './helpers/h5.js';

for(const [platform,draw] of [['H5',drawResultHero],['WeChat',wxHero]])for(const paid of [true,false]){
  test(`V19.1 ${platform} ${paid?'win':'loss'} hero: animated, balanced and static with reduced motion`,()=>{
    const frames=[];
    for(const t of [0,.12,.35,1,4]){
      const c=canvasMock().ctx;draw(c,paid,t);assert.equal(c.depth,0);
      assert.ok(c.calls.some(q=>q[0]==='fillText'&&q[1]===(paid?'已还清!':'差一点!')));
      assert.equal(c.calls.filter(q=>q[0]==='fillText'&&q[1]==='¥').length,paid?5:0);
      frames.push(c.calls);
    }
    assert.notDeepEqual(frames[0],frames[3]);
    const a=canvasMock().ctx,b=canvasMock().ctx;
    draw(a,paid,0,true,520,192);draw(b,paid,17,true,520,192);
    assert.deepEqual(a.calls,b.calls);assert.equal(a.depth,0);assert.equal(b.depth,0);
    for(const [w,h] of [[0,96],[260,NaN],[-1,96]]){const c=canvasMock().ctx;draw(c,paid,0,false,w,h);assert.equal(c.calls.length,0);}
  });
}
function settled(paid=true){
  const m=new GameModel(null,()=>.99);m.startRound();m.state.earned=paid?1000:100;m.state.wallet=10000;m.settle();m.markHomeUnlockSeen();return m;
}
const count=f=>Number(f.el('result-earned').innerHTML.match(/<strong>\+¥([\d,]+)<\/strong>/)[1].replaceAll(',',''));
test('V19.1 H5 counter eases from zero to earned, keeps final accessible, pops once and survives upgrades',async t=>{
  let now=1000;t.mock.method(performance,'now',()=>now+=.001);
  const f=await h5Fixture(t,settled()),total=f.state.earned,start=1000;
  assert.equal(count(f),0);assert.match(f.el('result-earned').attributes['aria-label'],/本局获得 \+¥1,000/);
  now=start+275;f.frame(now);assert.ok(count(f)>=874&&count(f)<=875);
  const card=f.el('skills').children[0];card.dispatch('click');
  assert.equal(f.state.skills.weapon,1);assert.ok(f.el('skills').children[0].classes.has('just-upgraded'));
  assert.equal(f.el('skills').children[1].classes.has('just-upgraded'),false);
  f.el('skills').children[0].dispatch('animationend');assert.equal(f.el('skills').children[0].classes.has('just-upgraded'),false);
  now=start+551;f.frame(now);assert.equal(count(f),total);assert.ok(f.el('result-earned').classes.has('resultEarnedPop'));
  f.el('result-earned').dispatch('animationend',{animationName:'earned-pop'});assert.equal(f.el('result-earned').classes.has('resultEarnedPop'),false);
  f.state.earned*=2;now+=50;f.frame(now);assert.equal(count(f),total*2);
  assert.match(f.el('result-earned').attributes['aria-label'],/\+¥2,000/);
});
test('V19.1 H5 frozen clock snaps immediately, reduced motion snaps without a completion pop',async t=>{
  t.mock.method(performance,'now',()=>1000);const f=await h5Fixture(t,settled(false));
  assert.equal(count(f),100);f.frame(1000);assert.equal(count(f),100);
  assert.equal(f.el('result-earned').classes.has('resultEarnedPop'),false);
});
test('V19.1 H5 reduced-motion change completes counter and freezes hero',async t=>{
  let now=1000;t.mock.method(performance,'now',()=>now+=.001);const f=await h5Fixture(t,settled());
  const c=canvasMock().ctx;f.el('result-hero').getContext=()=>c;f.media.matches=true;
  now=1020;f.frame(now);assert.equal(count(f),1000);assert.equal(f.el('result-earned').classes.has('resultEarnedPop'),false);
  const first=c.calls.slice();c.calls=[];now=1200;f.frame(now);assert.deepEqual(c.calls,first);assert.equal(c.depth,0);
});
test('V19.1 H5 skills expose six distinct icon badges, levels, costs and full accessible descriptions',async t=>{
  const m=settled();m.state.skills.time=SKILLS.find(s=>s.id==='time').max;
  const f=await h5Fixture(t,m),cards=f.el('skills').children;assert.equal(cards.length,6);
  cards.forEach((card,i)=>{
    const spec=SKILLS[i];assert.match(card.innerHTML,new RegExp(`class="skill-badge"><svg[^>]*data-icon="${spec.icon}"`));
    assert.match(card.innerHTML,/<span class="skill-info"><b>.*<i>Lv\.\d+<\/i><\/b><em>/);
    assert.doesNotMatch(card.innerHTML,/<small>/);assert.ok(!card.innerHTML.includes(spec.tag));
    assert.ok(card.attributes['aria-label'].includes(spec.note));
  });
  assert.match(cards[5].innerHTML,/已满级/);assert.equal(cards[5].disabled,true);
});
test('V19.1 H5 compact actions, hero order and reduced-motion CSS cover every new animation',()=>{
  const html=readFileSync('index.html','utf8'),css=readFileSync('styles.css','utf8');
  assert.match(html,/id="result-hero"[^>]*width="260" height="96" aria-hidden="true"><\/canvas>\s*<h1 id="result-title"/);
  const row=html.match(/<div class="result-sub-actions">([\s\S]*?)<\/div>/)[1];
  assert.deepEqual([...row.matchAll(/<button id="([^"]+)"/g)].map(m=>m[1]),['double-earnings','extend','result-back-title']);
  assert.match(row,/id="result-back-title"[^>]*><span data-doodle="home"/);
  assert.match(css,/\.result-sub-actions\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\);gap:8px/);
  for(const animation of ['modal-pop','earned-pop','skill-pop','cta-pulse'])assert.match(css,new RegExp('@keyframes '+animation));
  const reduced=css.slice(css.lastIndexOf('@media(prefers-reduced-motion:reduce)'));
  for(const selector of ['.rewards-card','.home-unlock-card','.home-welcome-card','.stamina-card','.checkin-card','.skills .skill','.resultEarnedPop strong','.result-actions #next'])assert.ok(reduced.includes(selector));
  assert.equal(readFileSync('src/homeArt.js','utf8'),readFileSync('wechat-minigame/src/homeArt.js','utf8'));
});
function native(t,width,height,reducedMotion=false){
  const host=wxMock({width,height}),audio={muted:true,play(){},unlock(){},setMode(){},setBackground(){},destroy(){}};
  const original=globalThis.wx;globalThis.wx=host;t.after(()=>{if(original===undefined)delete globalThis.wx;else globalThis.wx=original;});
  const a=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:64,safeBottom:20,audio,reducedMotion});
  t.after(()=>a.destroy());a.screen='play';a.model.markHomeUnlockSeen();a.model.state.phase='settled';a.model.state.wallet=100000;
  return a;
}
for(const [w,h] of [[320,568],[375,667],[390,844],[430,932]])for(const paid of [true,false])test(`V19.1 native ${w}×${h} ${paid?'win':'loss'} has two action columns and safe nonoverlapping targets throughout motion`,t=>{
  const a=native(t,w,h);Object.assign(a.model.state,{result:paid,earned:paid?1000:100});
  for(const elapsed of [0,.12,.28,.55,1]){
    a.resultElapsed=elapsed;a.elapsed=elapsed;a.c.calls=[];a.render();assert.equal(a.c.depth,0);
    const next=a.hits.find(b=>b.id==='next'),video=a.hits.find(b=>b.id===(paid?'double-earnings':'extend')),home=a.hits.find(b=>b.id==='result-back-title');
    assert.equal(video.y,home.y);assert.equal(video.w,home.w);assert.ok(video.x+video.w<home.x);assert.ok(video.y>=next.y+next.h);
    assert.equal(a.hits.filter(b=>b.id.startsWith('upgrade-')).length,6);
    for(const b of a.hits){assert.ok(b.w>=44&&b.h>=44,b.id);assert.ok(b.x>=0&&b.x+b.w<=w,b.id);assert.ok(b.y>=a.safeTop&&b.y+b.h<=a.bottom,b.id);}
    for(let i=0;i<a.hits.length;i++)for(let j=i+1;j<a.hits.length;j++){
      const b=a.hits[i],c=a.hits[j];assert.ok(b.x+b.w<=c.x||c.x+c.w<=b.x||b.y+b.h<=c.y||c.y+c.h<=b.y,`${b.id}/${c.id}`);
    }
    const earned=elapsed>=.55?a.model.state.earned:Math.floor(a.model.state.earned*(1-(1-elapsed/.55)**3));
    assert.ok(a.c.calls.some(q=>q[0]==='fillText'&&q[1]===`+¥${earned.toLocaleString('zh-CN')}`));
  }
  a.upgrade('weapon');assert.equal(a.model.state.skills.weapon,1);assert.deepEqual(a.lastUpgrade,{id:'weapon',at:a.elapsed});
  if(paid)a.model.state.adDoubled=true;else a.model.state.adExtended=true;
  a.render();assert.ok(!a.hits.some(b=>b.id===(paid?'double-earnings':'extend')));assert.ok(a.hits.some(b=>b.id==='result-back-title'));
});
test('V19.1 native reduced motion shows final earnings and a stable settlement',t=>{
  const a=native(t,320,568,true);Object.assign(a.model.state,{result:true,earned:4242});
  a.c.calls=[];a.ui.result();const first=a.c.calls.slice();assert.ok(first.some(q=>q[1]==='+¥4,242'));
  a.elapsed=2;a.resultElapsed=2;a.c.calls=[];a.ui.result();assert.deepEqual(a.c.calls,first);assert.equal(a.c.depth,0);
});
