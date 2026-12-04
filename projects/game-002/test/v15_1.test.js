import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import * as config from '../src/config.js';
import * as wxConfig from '../wechat-minigame/src/config.js';
import * as art from '../src/doodleStage.js';
import * as wxArt from '../wechat-minigame/src/doodleStage.js';
import { canvasMock } from './helpers/wechat.js';

const NOW=new Date(2026,11,4,12).getTime();
function recordingCanvas(){
  const canvas=canvasMock(),c=canvas.ctx;
  for(const name of ['fill','stroke','fillRect','strokeRect']){
    const original=c[name];
    c[name]=(...args)=>{
      const style=name.startsWith('fill')?c.fillStyle:c.strokeStyle;
      c.calls.push(['paint',name,typeof style==='object'?'gradient':style,c.globalAlpha,c.lineWidth]);
      original(...args);
    };
  }
  return canvas;
}
function stageFixture(t,Model,Stage){
  const oldWx=globalThis.wx;
  globalThis.wx={createCanvas:canvasMock};
  const canvas=recordingCanvas(),model=new Model(null,()=>.5,NOW);
  const scene=new Stage(canvas,{width:375,height:470,dpr:2});scene.sync(model.state);
  t.after(()=>{scene.destroy();if(oldWx===undefined)delete globalThis.wx;else globalThis.wx=oldWx;});
  return {scene,model,c:canvas.ctx};
}

for(const [platform,Model,cfg,draw] of [['H5',GameModel,config,art],['WeChat',WxModel,wxConfig,wxArt]]){
  test(`V15.1 ${platform} skills preserve base prices, scale by 2.55 and charge the quoted cost`,()=>{
    const m=new Model(null,()=>.5,NOW);
    for(const spec of cfg.SKILLS){
      assert.equal(m.skillCost(spec.id),spec.base);
      for(let level=0;level<spec.max;level++){
        const cost=Math.round(spec.base*2.55**level);
        assert.equal(m.skillCost(spec.id),cost);
        m.state.wallet=cost-1;assert.equal(m.upgrade(spec.id,NOW),false);
        assert.equal(m.state.wallet,cost-1);assert.equal(m.state.skills[spec.id],level);
        m.state.wallet=cost;assert.equal(m.upgrade(spec.id,NOW),true);
        assert.equal(m.state.wallet,0);assert.equal(m.state.skills[spec.id],level+1);
      }
      m.state.wallet=1e9;assert.equal(m.upgrade(spec.id,NOW),false);
    }
    assert.equal(m.skillCost('unknown'),Infinity);
  });

  test(`V15.1 ${platform} adoption starts at 80, scales by 1.28 and caps growth at 40`,()=>{
    const m=new Model(null,()=>.5,NOW);
    assert.equal(m.adoptionCost,80);
    for(let n=0;n<=45;n++){
      m.state.home.adopted=n;m.state.home.nest.fill(0);
      const cost=Math.round(80*1.28**Math.min(40,n));assert.equal(m.adoptionCost,cost);
      m.state.wallet=cost-1;assert.deepEqual(m.adoptBaby(NOW),[]);
      assert.equal(m.state.home.adopted,n);assert.equal(m.state.wallet,cost-1);
      m.state.wallet=cost;assert.equal(m.adoptBaby(NOW)[0].kind,'adopt');
      assert.equal(m.state.wallet,0);assert.equal(m.state.home.adopted,n+1);
      assert.equal(m.adoptionCost,Math.round(80*1.28**Math.min(40,n+1)));
    }
  });

  test(`V15.1 ${platform} 36 furniture items span six increasing budgets and unlock through Chapter 2`,()=>{
    const {HOME_THEMES,FURNITURE_ITEMS,HOME_SLOTS}=cfg;
    assert.deepEqual(HOME_THEMES.map(x=>x.unlockStage),[1,3,5,8,12,16]);
    assert.equal(FURNITURE_ITEMS.length,36);assert.equal(new Set(FURNITURE_ITEMS.map(x=>x.id)).size,36);
    const totals=HOME_THEMES.map(theme=>{
      const items=FURNITURE_ITEMS.filter(x=>x.themeId===theme.id);
      assert.deepEqual(items.map(x=>x.slot),HOME_SLOTS);
      for(let i=1;i<items.length;i++)assert.ok(items[i].price>items[i-1].price);
      return items.reduce((sum,x)=>sum+x.price,0);
    });
    assert.deepEqual(totals,[8300,53200,518000,4620000,25200000,168000000]);
    for(let i=1;i<totals.length;i++)assert.ok(totals[i]>totals[i-1]);
  });

  test(`V15.1 ${platform} atmosphere begins at 13, persists in endless play and skips Chapter 1`,()=>{
    for(const stage of [1,4,12,13,24,25,100]){
      assert.equal(draw.stageChapter(stage),stage>=13?2:1);
      const c=recordingCanvas().ctx;
      draw.drawChapter2Atmosphere(c,stage,4,145,false);draw.drawChapter2Foreground(c,stage,4,false);
      assert.equal(c.depth,0);assert.equal(c.globalAlpha,1);
      if(stage<13)assert.deepEqual(c.calls,[]);
      else{
        assert.ok(c.calls.some(q=>q[0]==='createLinearGradient'&&q[4]===240));
        assert.ok(c.calls.some(q=>q[0]==='addColorStop'&&q[1]===0&&q[2].endsWith('0.22)')));
        assert.ok(c.calls.some(q=>q[0]==='addColorStop'&&q[1]===1&&q[2].endsWith(', 0)')));
        assert.ok(c.calls.some(q=>q[0]==='translate'&&q[1]===-145*.25));
        assert.ok(c.calls.some(q=>q[0]==='strokeRect'&&q[3]===359&&q[4]===469));
      }
    }
  });

  test(`V15.1 ${platform} stars and nine dust motes animate gently and freeze under reduced motion`,()=>{
    for(const drawLayer of [draw.drawChapter2Atmosphere,draw.drawChapter2Foreground]){
      const render=(time,reduced)=>{
        const c=recordingCanvas().ctx;c.globalAlpha=.8;
        if(drawLayer===draw.drawChapter2Atmosphere)drawLayer(c,13,time,145,reduced);
        else drawLayer(c,13,time,reduced);
        assert.equal(c.depth,0);assert.equal(c.globalAlpha,.8);return c.calls;
      };
      assert.deepEqual(render(0,true),render(123,true));
      assert.notDeepEqual(render(0,false),render(2,false));
    }
    const sky=recordingCanvas().ctx;draw.drawChapter2Atmosphere(sky,13,2,0,true);
    assert.equal(sky.calls.filter(q=>q[0]==='paint'&&q[1]==='fill'&&q[2]==='#f4cd58').length,6);
    const dust=recordingCanvas().ctx;draw.drawChapter2Foreground(dust,13,2,false);
    const dots=dust.calls.filter(q=>q[0]==='paint'&&q[1]==='fill');assert.equal(dots.length,9);
    assert.ok(dots.every(q=>q[3]>=.35&&q[3]<=.65));
    assert.ok(dust.calls.some(q=>q[0]==='paint'&&q[1]==='strokeRect'&&q[2]==='rgba(244, 205, 88, 0.16)'&&q[4]===1));
  });

  test(`V15.1 ${platform} Stage 13 update keeps the wash behind targets and foreground behind navigation`,t=>{
    const {scene,model,c}=stageFixture(t,Model,draw.DoodleStage);
    Object.assign(model.state,{stage:13,maxStage:13});model.startRound(NOW);
    const pig=model.state.pigs[0];Object.assign(pig,{status:'running',coverId:null,shield:1});
    model.spawnTrap();
    for(const reduced of [false,true])for(const cameraX of [0,145,290]){
      scene.reduced=reduced;scene.camera.x=cameraX;c.calls.length=0;scene.update(.016,model.state);
      assert.equal(c.depth,0);assert.equal(c.globalAlpha,1);
      const wash=c.calls.findIndex(q=>q[0]==='fillRect'&&q[3]===360&&q[4]===240);
      const helmet=c.calls.findIndex(q=>q[0]==='paint'&&q[2]==='#a9b9c3');
      const trap=c.calls.findIndex(q=>q[0]==='fillText'&&q[1]==='黑锅');
      const foreground=c.calls.findIndex(q=>q[0]==='rect'&&q[2]===432);
      const edge=c.calls.findIndex(q=>q[0]==='strokeRect');
      assert.ok(wash>=0&&helmet>wash&&trap>wash);assert.ok(foreground>helmet&&foreground>trap&&edge>foreground);
      assert.ok(c.calls.slice(edge+1).some(q=>q[0]==='moveTo'&&q[1]===124&&q[2]===458),'navigation follows atmosphere');
    }
    // All twelve repeated scenes plus endless mode keep the same finite Canvas contract.
    for(let stage=14;stage<=25;stage++){
      model.state.stage=stage;model.state.covers=model.makeCovers(stage);c.calls.length=0;
      scene.update(.016,model.state);assert.equal(c.depth,0);
    }
  });
}

test('V15.1 changed shared modules are byte-identical in H5 and WeChat',()=>{
  for(const name of ['model','config','doodleStage','progression','roadmapView'])assert.equal(
    readFileSync(new URL(`../src/${name}.js`,import.meta.url),'utf8'),
    readFileSync(new URL(`../wechat-minigame/src/${name}.js`,import.meta.url),'utf8')
  );
});
