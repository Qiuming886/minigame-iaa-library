import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel } from '../src/model.js';
import { drawTitleArt, titleRoomLayout, titleRunnerPose, TITLE_RUNNERS } from '../src/doodleStage.js';
import { drawRoomShell } from '../src/homeArt.js';
import { TitleView } from '../src/titleView.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { canvasMock, wxMock } from './helpers/wechat.js';
import { h5Fixture } from './helpers/h5.js';

for(const theme of ['forest','cat','cyber','bath','abstract','mansion']){
  test(`V22 title room reflects all six equipped ${theme} slots without mutating the save`,()=>{
    const model=new GameModel(),layout=titleRoomLayout(390,844,630);
    const paint=()=>{const c=canvasMock().ctx;drawTitleArt(c,0,true,{},390,model,drawRoomShell,layout);assert.equal(c.depth,0);return c.calls;};
    const initial=paint();
    for(const slot of ['wall','floor','bed','lamp','decor','major']){
      model.state.home.equipped[slot]=`${theme}-${slot}`;
      const before=model.save(),furnished=paint();
      assert.notDeepEqual(furnished,initial,slot);
      assert.equal(model.save(),before);
      model.state.home.equipped[slot]=null;assert.deepEqual(paint(),initial,`removing ${slot} restores starter room`);
    }
  });
}

test('V22 injected room painter receives the live model before residents, with a safe model-free fallback',()=>{
  const model=new GameModel(),c=canvasMock().ctx;let called=0;
  drawTitleArt(c,1,false,{},360,model,(ctx,current,options)=>{
    called++;assert.equal(current,model);assert.equal(options.title,true);
    assert.ok(!ctx.calls.some(([op,x,y])=>op==='translate'&&TITLE_RUNNERS.some(p=>p.x===x&&p.y===y)));
    drawRoomShell(ctx,current,options);
  });
  assert.equal(called,1);assert.equal(c.depth,0);
  for(const value of [null,model]){
    const fallback=canvasMock().ctx;drawTitleArt(fallback,0,true,{},360,value);
    assert.ok(fallback.calls.some(([op,x,y,w,h])=>op==='fillRect'&&x===0&&y===0&&w===360&&h===400));
    assert.equal(fallback.depth,0);
  }
});

test('V22 H5 full-bleed input follows canvas offset, DPR, resize and poke hops; reduced motion refreshes equipment',async t=>{
  let title;const update=TitleView.prototype.update;
  t.mock.method(TitleView.prototype,'update',function(...args){title=this;return update.apply(this,args);});
  let now=1000;t.mock.method(performance,'now',()=>now);
  const f=await h5Fixture(t);const canvas=f.el('title-art'),screen=f.el('title-screen');
  const before=JSON.stringify(f.state);
  for(const [width,height,dpr] of [[320,568,1],[375,667,2],[430,932,2]]){
    title.dpr=dpr;
    canvas.getBoundingClientRect=()=>({left:23,top:41,width,height});
    screen.querySelector=()=>({getBoundingClientRect:()=>({top:41+height-190})});
    title.update(now);
    assert.equal(canvas.width,Math.round(width*dpr));assert.equal(canvas.height,Math.round(height*dpr));
    const l=title.layout;
    for(const r of TITLE_RUNNERS){
      const p=titleRunnerPose(r,now/1000,false,title.pokes);
      canvas.dispatch('click',{clientX:23+p.x*l.scale,clientY:41+(p.y+l.castY)*l.scale});
      assert.equal(title.pokes[r.kind],now/1000);
      now+=300;title.update(now);
      const hop=titleRunnerPose(r,now/1000,false,title.pokes);
      canvas.dispatch('click',{clientX:23+hop.x*l.scale,clientY:41+(hop.y+l.castY)*l.scale});
      assert.equal(title.pokes[r.kind],now/1000);
      now+=1200;title.update(now);
    }
  }
  assert.equal(JSON.stringify(f.state),before);
  f.media.matches=true;title.update(now);let paints=0;
  const render=TitleView.prototype.render;
  t.mock.method(title,'render',function(...args){paints++;return render.apply(this,args);});
  title.update(now+1000);assert.equal(paints,0);
  f.state.home.equipped.bed='forest-bed';title.update(now+1100);assert.equal(paints,1);
  delete f.state.home.equipped.bed;title.update(now+1200);assert.equal(paints,2);
});

for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]]){
  test(`V22 native ${width}×${height} keeps room residents clear of controls and both HUD pill bounds identical`,t=>{
    const host=wxMock({width,height}),audio={muted:true,play(){},unlock(){},setMode(){},setBackground(){},destroy(){}};
    const previousWx=globalThis.wx;globalThis.wx=host;
    t.after(()=>{if(previousWx===undefined)delete globalThis.wx;else globalThis.wx=previousWx;});
    const app=new WxGameApp({host,canvas:host.createCanvas(),width,height,safeTop:64,safeBottom:20,audio,reducedMotion:true});
    t.after(()=>app.destroy());app.skipSplash();
    const hits=app.hits,play=hits.find(h=>h.id==='title-play'),stamina=hits.find(h=>h.id==='title-stamina');
    for(const kind of ['pink','hamster','gold']){
      const h=hits.find(h=>h.id==='title-poke-'+kind);
      assert.ok(h.y+h.h<play.y-8);assert.ok(h.x>=0&&h.x+h.w<=width);
      h.action();assert.equal(app.titlePokes[kind],app.elapsed);
    }
    const rect=({x,y,w,h})=>({x,y,w,h});
    app.screen='game';app.render();assert.deepEqual(rect(app.hits.find(h=>h.id==='stamina')),rect(stamina));
    assert.equal(app.c.depth,0);
  });
}

test('V22 room dependency remains acyclic and native sources match the shared files',()=>{
  const read=p=>readFileSync(p,'utf8');
  assert.doesNotMatch(read('src/doodleStage.js'),/from ['"].*homeArt/);
  for(const module of ['doodleStage','homeArt','titleView'])assert.equal(read(`src/${module}.js`),read(`wechat-minigame/src/${module}.js`));
  const css=read('styles.css');assert.doesNotMatch(css,/#title-art\{[^}]*!important|\.title-ground::before/);
  assert.match(css,/box-shadow:0 4px 0 #9c7b58,0 6px 12px rgba\(92,53,34,0.16\)/);
});
