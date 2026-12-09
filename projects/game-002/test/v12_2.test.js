import { TitleView } from '../src/titleView.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel, SAVE_KEY } from '../src/model.js';
import { PIGS } from '../src/config.js';
import { doodle, drawPigPreview, drawTitleArt } from '../src/doodleStage.js';
import { drawPigPreview as wxPreview } from '../wechat-minigame/src/doodleStage.js';
import { albumCards, albumSummary } from '../src/albumView.js';
import { titleCopy } from '../src/titleView.js';
import { GameAudio } from '../src/audio.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';

const types=Object.keys(PIGS),now=new Date(2026,11,3,12).getTime();
function globals(t,values){
  const old=Object.fromEntries(Object.keys(values).map(k=>[k,globalThis[k]]));
  for(const [k,v] of Object.entries(values))if(v===undefined)delete globalThis[k];else globalThis[k]=v;
  t.after(()=>{for(const [k,v] of Object.entries(old))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
}
function traceCanvas(){
  const canvas=canvasMock(),c=canvas.ctx,stack=[],save=c.save,restore=c.restore;c.writes=[];
  const defaults={fillStyle:'#000000',strokeStyle:'#000000',globalCompositeOperation:'source-over',font:'10px sans-serif',lineWidth:1};
  for(const [key,initial] of Object.entries(defaults)){
    let value=initial;Object.defineProperty(c,key,{get:()=>value,set:v=>{value=v;c.writes.push([key,v]);},configurable:true});
  }
  c.save=()=>{stack.push(Object.fromEntries(Object.keys(defaults).map(k=>[k,c[k]])));save();};
  c.restore=()=>{restore();Object.assign(c,stack.pop());};
  return canvas;
}
const geometry=c=>c.calls.filter(([name])=>['beginPath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo','arc','ellipse','closePath'].includes(name));
for(const [platform,draw] of [['H5',drawPigPreview],['WeChat',wxPreview]])for(const type of types){
  test(`V12.2 ${platform} ${type}: full-color and identical source-in silhouette, defaults and balanced Canvas`,t=>{
    const tiles=[],factory=()=>{const c=traceCanvas();tiles.push(c);return c;};
    globals(t,platform==='H5'?{wx:undefined,document:{createElement:tag=>{assert.equal(tag,'canvas');return factory();}}}:{document:undefined,window:undefined,wx:{createCanvas:factory}});
    const color=traceCanvas().ctx,locked=traceCanvas().ctx;
    doodle.frame(83);draw(color,type,true);draw(locked,type,false);
    assert.equal(color.depth,0);assert.equal(locked.depth,0);assert.equal(tiles.length,1);
    const q=tiles[0].ctx;assert.equal(q.depth,0);assert.equal(q.globalCompositeOperation,'source-over');
    assert.ok(color.writes.some(([key,v])=>key==='fillStyle'&&v!=='#877d70'&&v.startsWith('#')));
    assert.deepEqual(geometry(q),geometry(color),'silhouette uses the exact colored contour');
    const composite=q.writes.findIndex(([key,v])=>key==='globalCompositeOperation'&&v==='source-in');
    assert.ok(composite>=0);assert.deepEqual(q.writes[composite+1],['fillStyle','#877d70']);
    assert.ok(locked.calls.some(([name,text])=>name==='fillText'&&text==='?'));
    assert.ok(locked.calls.some(([name])=>name==='drawImage'));assert.equal(locked.globalCompositeOperation,'source-over');
    assert.ok(!locked.calls.some(([name])=>name==='fillRect'),'never source-in the destination background');
    draw(locked,type,false,20,30,.7);assert.equal(tiles.length,1,'one cached tile per species per host');assert.equal(locked.depth,0);
  });
}

test('V12.2 all colors and special features remain distinctive, no DOM needed for colorful cover',t=>{
  globals(t,{wx:undefined,document:undefined,window:undefined});
  const expected={pink:'#f295a8',crystal:'#8ecfc0',gold:'#f4cd58',bomb:'#484542',freezer:'#c7eff7',magnet:'#d85b55',ghost:'#fff8e7',boss:'#f2cd8a'};
  const silhouettes=[];
  for(const type of types){const c=traceCanvas().ctx;drawPigPreview(c,type,true,50,60,1.2);silhouettes.push(JSON.stringify(geometry(c)));if(expected[type])assert.ok(c.writes.some(([k,v])=>k==='fillStyle'&&v===expected[type]),type);if(type==='magnet')assert.ok(c.calls.some(([k,v])=>k==='fillText'&&v==='财'));}
  assert.equal(new Set(silhouettes).size,10);
  const a=traceCanvas().ctx,b=traceCanvas().ctx,still=traceCanvas().ctx;
  drawTitleArt(a,0);drawTitleArt(b,2);assert.notDeepEqual(a.calls,b.calls);
  drawTitleArt(still,0,true);b.calls=[];doodle.frame(999);drawTitleArt(b,33,true);assert.deepEqual(still.calls,b.calls,'reduced-motion also freezes line boil');
  assert.equal(a.depth,0);assert.equal(b.depth,0);
  for(const color of ['#f295a8','#f4cd58','#f2c98a','#5c524b'])assert.ok(a.writes.some(([k,v])=>k==='fillStyle'&&v===color),color);
});

test('V12.2 OffscreenCanvas fallback runs without document or wx',t=>{
  globals(t,{document:undefined,wx:undefined,OffscreenCanvas:class {constructor(){return traceCanvas();}}});
  const c=traceCanvas().ctx;drawPigPreview(c,'boss',false);assert.equal(c.depth,0);assert.ok(c.calls.some(([k,v])=>k==='fillText'&&v==='?'));
});

test('V12.2 shared codex has ten cards, exact encounter hints and 5 percent per discovered species',()=>{
  const s={album:[]},cards=albumCards(s);assert.equal(cards.length,10);
  assert.ok(cards.every(c=>c.name==='???'&&!c.unlocked));assert.ok(cards.slice(0,6).every(c=>c.note==='关卡中偶遇'));
  assert.deepEqual(cards.slice(6).map(c=>c.note),[5,8,11,15].map(n=>`第 ${n} 关出没`));
  s.album=types;assert.ok(albumCards(s).every(c=>c.unlocked&&c.name===PIGS[c.type].name));assert.equal(albumSummary(s),'已点亮 10 / 10 · 砸猪金币 +50%');
});

test('V12.2 encounter records visible pigs before a kill, ignores hidden/baby/phased ghost and persists once',()=>{
  const m=new GameModel(null,()=>.99,now);m.state.pigs=[
    {type:'pink',status:'running'},{type:'freezer',status:'hiding'},{type:'baby',status:'running'},{type:'ghost',status:'running',phased:true}];
  assert.deepEqual(m.encounterVisiblePigs().map(e=>e.type),['pink']);assert.deepEqual(m.encounterVisiblePigs(),[]);
  m.state.pigs[1].status='running';m.state.pigs[3].phased=false;
  assert.deepEqual(m.encounterVisiblePigs().map(e=>e.type),['freezer','ghost']);
  assert.deepEqual(new GameModel(m.save(),()=>.99,now).state.album,['pink','freezer','ghost']);
});

for(const [phase,result,stage,label] of [['ready',null,1,'马上开砸！'],['playing',null,1,'马上开砸！'],['settled',true,4,'马上开砸！'],['settled',false,4,'马上开砸！'],['ready',null,8,'马上开砸！']]){
  test(`V12.2 title copy: ${phase}/${result}/stage ${stage}`,()=>{
    assert.equal(titleCopy({phase,result,stage,maxStage:stage}).play,label);
  });
}

test('V12.2 H5 initial cover remains until an explicit entry, primary unlocks audio and does not double-spend stamina',async t=>{
  const f=await h5Fixture(t);let unlocks=0;t.mock.method(GameAudio.prototype,'unlock',()=>unlocks++);
  assert.equal(f.el('title-screen').hidden,false);assert.match(f.el('title-play').innerHTML,/<b>马上开砸！<\/b>/);assert.equal(f.el('title-art').width,360);
  f.el('home-open').dispatch('click');assert.equal(f.el('home-modal').hidden,true);assert.equal(f.el('title-screen').hidden,false);f.el('home-close').dispatch('click');
  f.el('shock').dispatch('click');assert.equal(f.state.phase,'ready');assert.equal(f.el('title-screen').hidden,false);
  const stamina=f.state.stamina;f.el('title-play').dispatch('click');f.finishTransition();assert.equal(f.el('title-screen').hidden,true);assert.ok(unlocks>0);assert.equal(f.state.stamina,stamina);
  assert.ok(f.state.album.length>0,'entering the stage records actual encounters');
});

for(const [entry,modal] of [['home','home-modal'],['album','album-modal'],['welfare','welfare-modal']]){
  test(`V12.2 H5 title ${entry} shortcut opens its real view over cover without spending stamina`,async t=>{
    const f=await h5Fixture(t);if(entry==='home')f.state.maxStage=2;const stamina=f.state.stamina;
    f.el('title-'+entry).dispatch('click');assert.equal(f.el('title-screen').hidden,false);assert.equal(f.el(modal).hidden,false);assert.equal(f.state.stamina,stamina);
    if(entry==='album'){f.el('album-close').dispatch('click');assert.equal(document.activeElement,f.el('title-album'));}
    if(entry==='welfare')assert.equal(f.el('daily-quests').children.length,3);
  });
}

test('V12.2 H5 saved settlement continues advertised stage and waits for perk selection',async t=>{
  const m=new GameModel(null,()=>.99,now);Object.assign(m.state,{stage:4,maxStage:4,phase:'settled',result:true});
  m.markHomeUnlockSeen();const f=await h5Fixture(t,m);assert.match(f.el('title-play').attributes['aria-label'],/马上开砸！ 第 5 关/);
  f.el('title-play').dispatch('click');f.finishTransition();assert.equal(f.state.stage,5);assert.equal(f.el('result').hidden,true);assert.equal(f.el('perk-modal').hidden,false);
  assert.equal(f.state.phase,'ready');
});

test('V12.2 H5 zero-stamina continuation opens supply without silently advancing',async t=>{
  const m=new GameModel(null,()=>.99,Date.now());Object.assign(m.state,{phase:'settled',result:true,stamina:0});
  m.markHomeUnlockSeen();const f=await h5Fixture(t,m);f.el('title-play').dispatch('click');f.finishTransition();assert.equal(f.state.stage,1);assert.equal(f.el('stamina-modal').hidden,false);
});

test('V12.2 H5 restored active round waits behind cover and resumes on entry',async t=>{
  const m=new GameModel(null,()=>.99,Date.now());m.startRound();m.state.time=20;
  const f=await h5Fixture(t,m);f.frame(performance.now()+50);assert.equal(f.state.time,20);
  f.el('title-play').dispatch('click');f.finishTransition();f.frame(performance.now()+100);assert.ok(f.state.time<20);
});

test('V12.2 H5 all ten live cards reveal names immediately and closing restores settlement and focus',async t=>{
  const m=new GameModel(null,()=>.99,Date.now());Object.assign(m.state,{phase:'settled',result:false,album:[]});
  const f=await h5Fixture(t,m);f.el('album-result').dispatch('click');assert.equal(f.el('album-modal').hidden,false);
  assert.equal(f.el('result').hidden,false);assert.equal(f.el('title-screen').hidden,false,'outside buttons never dismiss cover');
  const cards=()=>f.el('album-grid').children;assert.equal(cards().length,10);
  assert.ok(cards().every(c=>c.children[1].textContent==='???'));
  for(const type of types){f.state.album.push(type);f.frame(performance.now()+100);const c=cards().find(c=>c.attributes['data-type']===type);assert.equal(c.className,'album-card found');assert.equal(c.children[1].textContent,PIGS[type].name);}
  assert.equal(f.el('album-summary').textContent,'已点亮 10 / 10 · 砸猪金币 +50%');
  f.key('Escape');assert.equal(f.el('album-modal').hidden,true);assert.equal(f.el('result').hidden,false);assert.equal(document.activeElement,f.el('album-result'));
});

test('V12.2 H5 album freezes gameplay and skills, and resumes after backdrop close',async t=>{
  const f=await h5Fixture(t);f.el('title-play').dispatch('click');f.finishTransition();Object.assign(f.state,{phase:'playing',time:20});
  f.el('album-result').dispatch('click');f.el('shock').dispatch('click');f.frame(performance.now()+50);assert.equal(f.state.time,20);assert.equal(f.state.shockCooldown,0);
  f.el('album-modal').dispatch('click');f.frame(performance.now()+100);assert.ok(f.state.time<20);
});

function native(t,{width=390,height=844,model=new GameModel(null,()=>.99,now)}={}){
  const wx=wxMock({width,height,bottom:height-20});globals(t,{wx,document:undefined,window:undefined});let unlocked=0;
  const audio={muted:false,unlock(){unlocked++},play(){},setMode(){},setBackground(){},destroy(){}};
  const app=new WxGameApp({host:wx,canvas:wx.createCanvas(),model,width,height,safeTop:64,safeBottom:20,now:()=>now,audio,requestFrame:wx.requestFrame,cancelFrame:wx.cancelFrame});
  t.after(()=>app.destroy());
  const click=id=>{app.render();const b=app.hits.find(h=>h.id===id);assert.ok(b,id);const p={identifier:1,clientX:b.x+b.w/2,clientY:b.y+b.h/2};app.touchStart({touches:[p]});app.touchEnd({changedTouches:[p]});};
  const texts=()=>app.c.calls.filter(([n])=>n==='fillText').map(([,s])=>s);
  return {app,wx,click,texts,unlocks:()=>unlocked};
}

test('V12.2 WeChat splash -> title -> play, no countdown or hidden-stage taps while at title',t=>{
  const f=native(t),a=f.app;a.update(1.49);assert.equal(a.screen,'splash');a.update(.01);assert.equal(a.screen,'title');
  assert.equal(a.guideElapsed,0);assert.equal(a.model.state.album.length,0,'cover is not an encounter');
  a.model.state.phase='playing';const time=a.model.state.time;a.update(.1);assert.equal(a.model.state.time,time);
  a.touchStart({touches:[{identifier:1,clientX:10,clientY:230}]});a.touchEnd({changedTouches:[{identifier:1,clientX:10,clientY:230}]});assert.equal(a.screen,'title');
  f.click('title-play');f.app.update(.55);assert.equal(a.screen,'play');assert.ok(f.unlocks()>0);a.update(.05);assert.ok(a.model.state.time<time);assert.ok(a.model.state.album.length>0);
});

for(const [entry,modal] of [['home','home'],['album','album'],['checkin','checkin']])test(`V12.2 WeChat title ${entry} shortcut and close return to title`,t=>{
  const f=native(t);if(entry==='home')f.app.model.state.maxStage=2;f.app.skipSplash();f.click('title-'+entry);if(entry==='home')f.click('home-welcome-claim');assert.equal(f.app.modal,modal);assert.equal(f.app.screen,'title');assert.equal(f.app.model.state.stamina,5);f.click('close');assert.equal(f.app.modal,null);assert.equal(f.app.screen,'title');
});

for(const paid of [false,true])test(`V12.2 WeChat saved ${paid?'paid':'failed'} round continues correct stage`,t=>{
  const model=new GameModel(null,()=>.99,now);Object.assign(model.state,{stage:4,maxStage:4,phase:'settled',result:paid});
  const f=native(t,{model});f.app.skipSplash();assert.ok(f.texts().includes('马上开砸！'));assert.ok(f.texts().some(text=>text.startsWith(`第 ${paid?5:4} 关 ·`)));f.click('title-play');f.app.update(.55);assert.equal(model.state.stage,paid?5:4);assert.equal(f.app.modal,'perks');
});

test('V12.2 WeChat both codex pages show ten unknowns and all ten live colors; close preserves settlement',t=>{
  const f=native(t),a=f.app;a.skipSplash();f.click('title-album');
  for(let page=0;page<2;page++){
    a.albumPage=page;a.c.calls=[];a.render();assert.equal(f.texts().filter(s=>s==='???').length,5);assert.equal(f.texts().filter(s=>s==='?').length,5);
    for(const card of albumCards(a.model.state).slice(page*5,page*5+5))assert.ok(f.texts().includes(card.note));
  }
  f.click('album-prev');assert.equal(a.albumPage,0);f.click('album-next');assert.equal(a.albumPage,1);
  a.model.state.album=types;
  for(let page=0;page<2;page++){a.albumPage=page;a.c.calls=[];a.render();assert.equal(f.texts().filter(s=>s==='???'||s==='?').length,0);for(const type of types.slice(page*5,page*5+5))assert.ok(f.texts().includes(PIGS[type].name));}
  f.click('close');a.screen='play';Object.assign(a.model.state,{phase:'settled',result:false});a.render();f.click('result-back-title');f.click('title-album');assert.equal(a.modal,'album');assert.equal(a.albumPage,0);
  a.update(.1);assert.equal(a.model.state.phase,'settled');f.click('close');assert.equal(a.screen,'title');assert.ok(a.hits.some(h=>h.id==='title-play'));assert.equal(a.model.state.result,false);assert.equal(a.c.depth,0);
});

for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]])test(`V12.2 native title and both codex pages fit ${width}×${height} with >=44px controls`,t=>{
  const f=native(t,{width,height}),a=f.app;a.skipSplash();
  const check=()=>{for(const b of a.hits){assert.ok(b.w>=44&&b.h>=44,b.id);assert.ok(b.x>=0&&b.x+b.w<=width,b.id);assert.ok(b.y>=a.safeTop&&b.y+b.h<=a.bottom,b.id);}assert.equal(a.c.depth,0);};
  check();assert.ok(a.hits.find(b=>b.id==='title-play').h>=54);f.click('title-album');check();f.click('album-next');check();f.click('close');
});

test('V12.2 H5 markup/CSS provide paper cover, 360×400 full-globe art, scrollable 2-column album and reduced motion',()=>{
  const html=readFileSync('index.html','utf8'),css=readFileSync('styles.css','utf8');
  assert.match(html,/<section id="title-screen"[^>]*>/);assert.doesNotMatch(html.match(/<section id="title-screen"[^>]*>/)[0],/hidden/);
  assert.match(html,/<canvas id="title-art" width="360" height="400"/);assert.match(html,/<button class="result-album" id="album-result"/);
  assert.match(css,/\.album-grid\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)[^}]*overflow-y:auto/);
  assert.match(css,/\.title-play\{[^}]*min-height:66px[^}]*font-size:28px/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  for(const file of ['albumView','titleView','doodleStage','model'])assert.equal(readFileSync(`src/${file}.js`,'utf8'),readFileSync(`wechat-minigame/src/${file}.js`,'utf8'));
});


test('V12.2 H5 reduced-motion and background stop cover repainting; normal motion resumes',async t=>{
  const f=await h5Fixture(t);let paints=0;
  const render=TitleView.prototype.render;
  t.mock.method(TitleView.prototype,'render',function(...args){paints++;return render.apply(this,args);});
  f.media.matches=true;f.frame(1000);f.frame(2000);assert.equal(paints,0);
  f.media.matches=false;f.frame(3000);assert.equal(paints,1);
  document.hidden=true;f.frame(4000);assert.equal(paints,1);
  document.hidden=false;f.frame(5000);assert.equal(paints,2);
  f.el('title-play').dispatch('click');f.finishTransition();f.frame(6000);assert.equal(paints,2);
});

test('V12.2 native album pauses the active round and resumes with discovered state intact',t=>{
  const f=native(t),a=f.app;a.skipSplash();f.click('title-play');f.app.update(.55);a.model.startRound(now);
  const album=[...a.model.state.album],time=a.model.state.time;a.open('album');a.update(.1);assert.equal(a.model.state.time,time);
  f.click('close');a.update(.1);assert.ok(a.model.state.time<time);for(const type of album)assert.ok(a.model.state.album.includes(type));
});

for(const [entry,modal,close] of [['home','home-modal','home-close'],['album','album-modal','album-close'],['welfare','welfare-modal','welfare-close']])test(`V12.2 H5 saved scratch waits behind title and ${entry}, then resumes unchanged`,async t=>{
  const m=new GameModel(null,()=>.99,Date.now());m.startRound();m.startEvent('scratch');if(entry==='home')m.state.maxStage=2;
  const f=await h5Fixture(t,m),reward=f.state.events.active.reward;
  assert.equal(f.el('title-screen').hidden,false);assert.equal(f.el('scratch-modal').hidden,true);
  f.el('title-'+entry).dispatch('click');assert.equal(f.el(modal).hidden,false);
  f.frame(performance.now()+50);assert.equal(f.el('scratch-modal').hidden,true);assert.equal(f.state.events.active.reward,reward);
  f.el(close).dispatch('click');f.frame(performance.now()+100);assert.equal(f.el('title-screen').hidden,false);assert.equal(f.el('scratch-modal').hidden,true);assert.equal(f.state.events.active.reward,reward);
  f.el('title-play').dispatch('click');f.finishTransition();f.frame(performance.now()+150);assert.equal(f.el('scratch-modal').hidden,false);assert.equal(f.state.events.active.reward,reward);
});

for(const entry of ['home','album','checkin'])test(`V12.2 WeChat saved scratch survives title ${entry} shortcut and closing`,t=>{
  const model=new GameModel(null,()=>.99,now);model.startRound(now);model.startEvent('scratch');if(entry==='home')model.state.maxStage=2;
  const f=native(t,{model}),reward=model.state.events.active.reward;f.app.skipSplash();f.click('title-'+entry);if(entry==='home')f.click('home-welcome-claim');
  assert.equal(f.app.modal,entry);f.app.update(.1);assert.equal(model.state.events.active.reward,reward);
  assert.equal(model.state.album.length,0,'covered stage does not count as encountered');f.click('close');assert.equal(f.app.modal,null);assert.equal(model.state.events.active.reward,reward);
});
