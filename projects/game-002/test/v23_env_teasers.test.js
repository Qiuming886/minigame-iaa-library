import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGE_ENVIRONMENTS, environmentFor, COMING_SOON_CHAPTER, COMING_SOON_THEMES, COMING_SOON_SKINS, BILLS, HOME_THEMES, FURNITURE_ITEMS, WEAPON_SKINS } from '../src/config.js';
import { ROADMAP_CHAPTERS } from '../src/progression.js';
import { GameModel } from '../src/model.js';
import { DoodleStage, environmentDarkness, pigBounceOffset } from '../src/doodleStage.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';

const modes={flicker:[4,10,16,22],mist:[8,15,20],disco:[5,9,17,21],lowgrav:[12,24]};
test('V23 exact stage mappings and previews preserve all playable tables',()=>{
  for(let stage=1;stage<=36;stage++){
    const id=Object.keys(modes).find(id=>modes[id].includes(stage));
    assert.equal(environmentFor(stage),id?STAGE_ENVIRONMENTS[id]:null);
  }
  assert.deepEqual([BILLS.length,HOME_THEMES.length,FURNITURE_ITEMS.length,WEAPON_SKINS.length,ROADMAP_CHAPTERS.length],[24,6,36,5,2]);
  for(const value of [COMING_SOON_CHAPTER,COMING_SOON_THEMES,COMING_SOON_SKINS]){
    assert.ok(Object.isFrozen(value));assert.ok(Object.keys(value).length);
    assert.doesNotMatch(JSON.stringify(value),/\p{Extended_Pictographic}|\uFE0F/u);
  }
  assert.equal(COMING_SOON_CHAPTER.stages.length,6);
  assert.equal(COMING_SOON_THEMES.length,2);assert.equal(COMING_SOON_SKINS.length,2);
});
function stageFixture(t,stage,reduced=false){
  const previous=globalThis.wx;globalThis.wx=wxMock();t.after(()=>{globalThis.wx=previous;});
  const model=new GameModel(),canvas=canvasMock(),scene=new DoodleStage(canvas,{width:390,height:470,dpr:1});
  Object.assign(model.state,{stage:24,phase:'playing',covers:[],pigs:[]});
  for(const [i,type] of ['pink','gold','boss','ghost'].entries()){
    const pig=model.spawn(type);Object.assign(pig,{x:(i-1)*1.5,z:0,status:'running',air:.4,vx:1});
  }
  model.state.stage=stage;
  scene.reduced=reduced;scene.sync(model.state);scene.tutorialVisible=false;
  return {model,scene,c:canvas.ctx};
}
for(const [id,stages] of Object.entries(modes))for(const reduced of [false,true])test(`V23 ${id} finite balanced render, reduced motion ${reduced}`,t=>{
  const {model,scene,c}=stageFixture(t,stages[0],reduced);
  scene.hitMark={x:180,y:230,time:0,mode:'hit',tier:0};
  for(const time of [0,.1,.4,.51,2.2,2.35,2.65,2.8,3.3,3.99,4,4.4,18]){
    scene.time=time;scene.weaponTime=.25;c.calls.length=0;
    scene.update(0,model.state,0);assert.equal(c.depth,0);
    assert.ok(c.calls.some(call=>call[0]==='fillText'&&call[1].startsWith(STAGE_ENVIRONMENTS[id].name)));
  }
  scene.hitMark=null;model.state.pigs=[];c.calls.length=0;scene.time=1;scene.render();const first=[...c.calls];
  c.calls.length=0;scene.time=2;scene.render();
  if(reduced)assert.deepEqual(c.calls,first,'reduced environmental pass is static');
  model.state.events.active={type:'scratch'};c.calls.length=0;scene.render();
  assert.ok(!c.calls.some(call=>call[0]==='fillText'),'badge yields to active event');
  for(const phase of ['ready','settled']){model.state.phase=phase;c.calls.length=0;scene.render();assert.equal(c.calls.length,0);}
});
test('V23 flicker cycle stays capped; glow is cached, bounded, and hiding pigs stay hidden',t=>{
  for(let t=0;t<8.8;t+=.01){const alpha=environmentDarkness(t);assert.ok(alpha>=0&&alpha<=.48);}
  for(const t of [0,1,2.19,4,4.39,4.4])assert.equal(environmentDarkness(t),0);
  assert.ok(environmentDarkness(3.3)>.12);assert.equal(environmentDarkness(3,true),environmentDarkness(0,true));
  const {model,scene,c}=stageFixture(t,4);scene.time=3.3;scene.weaponTime=3.3;
  scene.hitMark={x:180,y:250,time:3.1};c.calls.length=0;scene.render();
  assert.equal(c.calls.filter(call=>call[0]==='createRadialGradient').length,1);
  assert.equal(c.calls.filter(call=>call[0]==='fillRect'&&call[3]===128).length,3);
  assert.equal(c.calls.filter(call=>call[0]==='fillRect'&&call[3]===2.6).length,4);
  model.state.pigs.forEach(pig=>pig.status='hiding');scene.hitMark=null;c.calls.length=0;scene.render();
  assert.ok(!c.calls.some(call=>call[0]==='createRadialGradient'||call[0]==='fillRect'&&call[3]===2.6));
});
test('V23 low gravity multiplies bounce and airborne lift by 1.45',()=>{
  const pig={id:1,air:.425};
  assert.equal(pigBounceOffset(pig,1,1.45),pigBounceOffset(pig,1)*1.45);
  assert.equal(pigBounceOffset(pig,1,1.45,true),0);
});
function appFixture(t,width,height){
  const host=wxMock({width,height}),audio={play(){},unlock(){},setMode(){},setBackground(){},destroy(){}};
  const previous=globalThis.wx;globalThis.wx=host;t.after(()=>{globalThis.wx=previous;});
  const app=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:92,safeBottom:20,audio,reducedMotion:true});
  t.after(()=>app.destroy());app.skipSplash();return app;
}
function checkHits(a){
  for(const h of a.hits){
    assert.ok(h.h>=44&&h.w>=44,`${h.id} has a 44px target`);
    assert.ok(h.x>=0&&h.y>=0&&h.x+h.w<=a.width&&h.y+h.h<=a.height,`${h.id} in bounds`);
  }
  for(let i=0;i<a.hits.length;i++)for(const b of a.hits.slice(i+1)){
    const aHit=a.hits[i];assert.ok(!(aHit.x<b.x+b.w&&b.x<aHit.x+aHit.w&&aHit.y<b.y+b.h&&b.y<aHit.y+aHit.h),`${aHit.id} overlaps ${b.id}`);
  }
  assert.equal(a.c.depth,0);
}
for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]])test(`V23 native teasers and existing navigation at ${width}x${height}`,t=>{
  const a=appFixture(t,width,height);a.open('roadmap',true);
  const before=a.model.save();
  for(const chapter of [2,0,1,2]){
    a.hits.find(h=>h.id==='chapter-'+chapter).action();a.c.calls.length=0;a.render();checkHits(a);
    if(chapter===2){const labels=a.c.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);
      for(const label of ['敬请期待',COMING_SOON_CHAPTER.subtitle,...COMING_SOON_CHAPTER.stages])assert.ok(labels.includes(label),label);
      assert.ok(!a.hits.some(h=>/scene|stage-2[5-9]/.test(h.id)));
    }
  }
  assert.equal(a.model.save(),before);
  a.model.state.maxStage=24;a.model.state.stage=24;a.model.state.wallet=1e12;
  a.modal='home';a.drawer='shop';a.model.state.tutorial.homeWelcomed=true;a.model.state.tutorial.homeGuideStep=2;
  for(let theme=0;theme<6;theme++){a.themeIndex=theme;a.hits=[];a.ui.drawer();checkHits(a);assert.equal(a.hits.filter(h=>h.id.startsWith('furniture-')).length,6);}
  a.hits.find(h=>h.id==='theme-next').action();assert.equal(a.themeIndex,0);
  a.model.state.album=['pink','runner','bomb','disguise','gold','crystal','freezer','magnet','ghost','boss'];
  a.model.state.stageStars=Array(24).fill(3);
  a.modal='album';a.drawer=null;a.render();checkHits(a);
  assert.equal(a.hits.filter(h=>h.id.startsWith('album-skin-')).length,5);
  assert.ok(a.c.calls.some(c=>c[0]==='fillText'&&c[1].startsWith('神秘限定皮肤：')));
});
test('V23 H5 third chapter is read-only, reversible, and preview strips use separate data',async t=>{
  const f=await h5Fixture(t);f.el('title-roadmap').dispatch('click');
  for(const chapter of [2,0,1,2]){
    f.el('roadmap-chapter-'+chapter).dispatch('click');
    assert.equal(f.el('roadmap-nodes').children.length,chapter===2?6:12);
    assert.equal(f.el('roadmap-chapter-'+chapter).attributes['aria-pressed'],'true');
  }
  assert.match(f.el('roadmap-summary').textContent,/25–36/);
  assert.ok(f.el('roadmap-endless').hidden);
  assert.match(f.el('home-shop').textContent,/赛博霓虹屋 · 星际云端屋/);
  assert.match(f.el('album-skins-preview').innerHTML,/星月魔杖 · 锦鲤金锤/);
});
test('V23 ordinary native breaks oink only below 28 percent; specials still always oink',t=>{
  const a=appFixture(t,390,844),sounds=[];t.mock.method(a.audio,'play',sound=>sounds.push(sound));
  let roll=.279;t.mock.method(Math,'random',()=>roll);
  for(const type of ['pink','runner','bomb','disguise','gold','crystal','freezer','magnet','ghost','boss'])for(const value of [.279,.28,.99]){
    roll=value;sounds.length=0;a.handle([{kind:'break',pig:{id:1,type,x:0,z:0},amount:1}]);
    assert.equal(sounds.includes('oink'),value<.28||['gold','crystal','freezer','magnet','ghost','boss'].includes(type),`${type}: ${value}`);
  }
});
test('V23 environmental drawing introduces no URLs, blur, random noise or offscreen canvas allocations',()=>{
  const source=readFileSync('src/doodleStage.js','utf8'),pass=source.slice(source.indexOf(' render()'),source.indexOf(' update(dt,state'));
  assert.doesNotMatch(pass,/Math\.random|createCanvas|createElement|OffscreenCanvas|filter\s*=/);
  for(const file of ['src/config.js','src/main.js','wechat-minigame/wxApp.js'])assert.doesNotMatch(readFileSync(file,'utf8'),/\p{Extended_Pictographic}|https?:\/\//u);
});
