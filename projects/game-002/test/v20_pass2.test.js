import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameModel, SAVE_KEY } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { WEAPON_SKINS, ALBUM_MILESTONES, PIGS, resultWon } from '../src/config.js';
import { DoodleStage, weaponPose } from '../src/doodleStage.js';
import { DoodleStage as WxStage } from '../wechat-minigame/src/doodleStage.js';
import { roadmapFor } from '../src/progression.js';
import { h5Fixture } from './helpers/h5.js';
import { canvasContext } from './helpers/home.js';
import { wxMock } from './helpers/wechat.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';

const NOW=1_800_000_000_000,types=Object.keys(PIGS);
const game=(Model=GameModel)=>new Model(null,()=>.5,NOW);
function stars(m,values){m.state.stageStars=Object.fromEntries(values.map((value,i)=>[i+1,value]));m.state.maxStage=Math.max(m.state.stage,values.length);}
for(const [platform,Model] of [['H5',GameModel],['WeChat',WxModel]]){
  test(`V20.2 ${platform}: cosmetic unlock thresholds and invalid equip`,()=>{
    const m=game(Model);
    assert.deepEqual(WEAPON_SKINS.map(s=>s.id),['classic','slipper','fish','pan','goldbrick']);
    assert.equal(m.state.weaponSkin,'classic');assert.equal(m.equipWeaponSkin('classic'),true);
    assert.equal(m.equipWeaponSkin('unknown'),false);
    for(const skin of WEAPON_SKINS.slice(1)){
      m.state.album=[];m.state.stageStars={};
      assert.equal(m.equipWeaponSkin(skin.id),false);
      if(skin.unlockType==='album')m.state.album=types.slice(0,skin.unlockNeed-1);else stars(m,[3,3,2]);
      assert.equal(m.isSkinUnlocked(skin.id),false);
      if(skin.unlockType==='album')m.state.album=types.slice(0,skin.unlockNeed);else stars(m,[3,3,3]);
      const damage=m.weaponDamage;assert.equal(m.equipWeaponSkin(skin.id),true);assert.equal(m.state.weaponSkin,skin.id);assert.equal(m.weaponDamage,damage);
      assert.equal(new Model(m.save(),()=>.5,NOW).state.weaponSkin,skin.id);
    }
  });
  test(`V20.2 ${platform}: milestones pay exactly once and persist`,()=>{
    const m=game(Model);assert.equal(m.albumAttention,false);assert.equal(m.claimAlbumMilestone(3),null);assert.equal(m.claimAlbumMilestone(4),null);
    for(const r of ALBUM_MILESTONES){
      m.state.album=types.slice(0,r.count);assert.equal(m.albumAttention,true);
      const wallet=m.state.wallet,total=m.state.total;
      assert.deepEqual(m.claimAlbumMilestone(r.count),{count:r.count,coins:r.coins,skinId:r.skinId});
      assert.equal(m.state.wallet-wallet,r.coins);assert.equal(m.state.total-total,r.coins);assert.equal(m.albumAttention,false);
      assert.equal(m.claimAlbumMilestone(r.count),null);
      const restored=new Model(m.save(),()=>.5,NOW);assert.equal(restored.claimAlbumMilestone(r.count),null);assert.equal(restored.albumAttention,false);
      assert.deepEqual(restored.state.albumClaimed,m.state.albumClaimed);
    }
    assert.equal(m.state.wallet,6500);
  });
  for(const [ratio,combo,expected] of [[.99,20,0],[1,0,1],[1.349,0,1],[1.35,0,2],[1.749,0,2],[1.75,0,3],[1,15,3],[1,14,1]]){
    test(`V20.2 ${platform}: ${ratio} of target, peak ${combo} gives ${expected} stars`,()=>{
      const m=game(Model);m.startRound(NOW);m.state.earned=m.bill.target*ratio;m.state.roundMaxCombo=combo;
      const event=m.settle(NOW);assert.deepEqual(m.state.result,{won:expected>0,stars:expected});assert.equal(event.paid,expected>0);assert.equal(event.stars,expected);
      assert.equal(m.state.stageStars[1]||0,expected);assert.equal(m.totalStars,expected);
      assert.deepEqual(m.settle(NOW),event);
      const restored=new Model(m.save(),()=>.5,NOW);assert.deepEqual(restored.state.result,m.state.result);assert.deepEqual(restored.state.stageStars,m.state.stageStars);
    });
  }
  test(`V20.2 ${platform}: best stars stay monotonic and peak combo resets only for a new round`,()=>{
    const m=game(Model);m.startRound(NOW);
    for(let i=0;i<15;i++)m.addCombo(i*100,[]);
    m.addCombo(10000,[]);assert.equal(m.state.combo,1);assert.equal(m.state.roundMaxCombo,15);
    m.state.earned=m.bill.target;m.settle(NOW);assert.equal(m.state.result.stars,3);
    m.state.phase='ready';m.startRound(NOW);assert.equal(m.state.roundMaxCombo,0);m.state.earned=m.bill.target;m.settle(NOW);
    assert.equal(m.state.result.stars,1);assert.equal(m.state.stageStars[1],3);assert.equal(roadmapFor(m.state).pageNodes[0].stars,3);
    m.nextStage(NOW);assert.equal(m.state.roundMaxCombo,0);
    m.reset();assert.equal(m.totalStars,0);assert.equal(m.state.roundMaxCombo,0);assert.deepEqual(m.state.albumClaimed,[]);assert.equal(m.state.starChestsClaimed,0);
  });
  test(`V20.2 ${platform}: six-star chests grant scaled coins and overflow stamina once per threshold`,()=>{
    const m=game(Model);assert.equal(m.starChestStep,6);stars(m,[3,2]);assert.equal(m.claimStarChest(),null);
    stars(m,[3,3,3,3]);m.state.stage=4;m.state.stamina=9;m.state.home.parcel.opened=1;
    const coins=Math.max(250,Math.round(280*m.stageCoinScale));assert.equal(m.starChestReady,true);
    assert.deepEqual(m.claimStarChest(),{coins,stamina:2,claimed:1});assert.equal(m.starChestReady,true);
    assert.deepEqual(m.claimStarChest(),{coins,stamina:2,claimed:2});assert.equal(m.claimStarChest(),null);
    assert.equal(m.state.wallet,coins*2);assert.equal(m.state.total,coins*2);assert.equal(m.state.stamina,13);
    const restored=new Model(m.save(),()=>.5,NOW);assert.equal(restored.state.stamina,13);assert.equal(restored.state.starChestsClaimed,2);assert.equal(restored.starChestReady,false);
  });
  test(`V20.2 ${platform}: legacy defaults, hostile fields and suspended combo are sanitized`,()=>{
    const m=game(Model),raw=JSON.parse(m.save());
    for(const key of ['weaponSkin','albumClaimed','stageStars','starChestsClaimed','roundMaxCombo'])delete raw.state[key];
    raw.state.result=false;raw.state.phase='settled';const legacy=new Model(raw,()=>.5,NOW);
    assert.equal(legacy.state.weaponSkin,'classic');assert.deepEqual(legacy.state.albumClaimed,[]);assert.deepEqual(legacy.state.stageStars,{});assert.equal(legacy.totalStars,0);assert.equal(legacy.state.roundMaxCombo,0);assert.equal(resultWon(legacy.state.result),false);assert.equal(legacy.extendReward(),true);
    Object.assign(raw.state,{maxStage:5,album:[...types.slice(0,3),'toString','pink'],weaponSkin:'goldbrick',albumClaimed:[3,3,6,'3',-1],stageStars:{1:3,2:2,3:4,4:1.5,5:'3',6:3,'01':3,'-1':3},starChestsClaimed:100,roundMaxCombo:Infinity});
    const clean=new Model(raw,()=>.5,NOW);assert.equal(clean.state.weaponSkin,'classic');assert.deepEqual(clean.state.albumClaimed,[3]);assert.deepEqual(clean.state.stageStars,{1:3,2:2});assert.equal(clean.state.starChestsClaimed,0);assert.equal(clean.state.roundMaxCombo,0);assert.equal(clean.state.album.length,3);
    m.startRound(NOW);m.state.roundMaxCombo=17;assert.equal(new Model(m.save(),()=>.5,NOW).state.roundMaxCombo,17);
  });
}
for(const [platform,Stage] of [['H5',DoodleStage],['WeChat',WxStage]])test(`V20.2 ${platform}: all skins draw finite balanced strokes and classic keeps five tier signatures`,()=>{
  const scene=Object.create(Stage.prototype),classic=new Set(),skins=new Set();scene.time=.1;
  for(const skin of WEAPON_SKINS)for(let tier=1;tier<=5;tier++)for(const paw of [true,false]){
    for(const age of [.001,.045,.1,.22]){
      scene.time=age;scene.hitMark={skin:skin.id,tier,paw,x:180,y:200,z:0,time:0};const c=canvasContext();scene.drawWeapon(c,{});assert.equal(c.depth,0);assert.ok(c.calls.length>0);
      if(!paw&&age===.1){if(skin.id==='classic')classic.add(JSON.stringify(c.calls));if(tier===1)skins.add(JSON.stringify(c.calls));}
    }
  }
  assert.equal(classic.size,5);assert.equal(skins.size,5);
  for(let tier=1;tier<=5;tier++){
    scene.hitMark={tier,x:180,y:200,z:0,time:0};const a=canvasContext();scene.drawWeapon(a,{});
    scene.hitMark.skin='classic';const b=canvasContext();scene.drawWeapon(b,{});assert.deepEqual(a.calls,b.calls);
  }
  assert.equal(weaponPose({skin:'fish',tier:5,paw:false,z:0},.1).face,weaponPose({tier:1,z:0},.1).face);
});

test('V20.2 H5: milestones, equip, chest and title dots are wired and saved',async t=>{
  const m=game();m.state.album=types;stars(m,[3,3,3]);const f=await h5Fixture(t,m);f.frame(performance.now()+50);
  assert.equal(f.el('title-album-dot').hidden,false);assert.equal(f.el('title-roadmap-dot').hidden,false);
  f.el('title-album').dispatch('click');
  const milestone=()=>f.el('album-milestones').children;
  assert.equal(milestone().length,3);milestone()[0].dispatch('click');assert.equal(f.state.wallet,300);assert.equal(milestone()[0].disabled,true);
  f.el('album-skins').children[4].dispatch('click');assert.equal(f.state.weaponSkin,'goldbrick');
  assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.weaponSkin,'goldbrick');
  milestone()[1].dispatch('click');milestone()[2].dispatch('click');assert.equal(f.el('title-album-dot').hidden,true);
  f.el('album-close').dispatch('click');f.el('title-roadmap').dispatch('click');assert.equal(f.el('roadmap-stars').textContent,'★ 9 / 72');
  const before=f.state.stamina;f.el('roadmap-star-chest').dispatch('click');assert.equal(f.state.stamina,before+2);assert.equal(f.el('roadmap-star-chest').disabled,true);assert.equal(f.el('title-roadmap-dot').hidden,false); // Unclaimed overtake bonuses keep the route dot lit.
  assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.starChestsClaimed,1);
});
for(const won of [true,false])test(`V20.2 H5: result stars ${won?'show three hand-drawn paths':'hide on failure'}`,async t=>{
  const m=game();m.startRound(NOW);m.state.earned=won?m.bill.target*2:0;m.settle(NOW);m.markHomeUnlockSeen();const f=await h5Fixture(t,m);
  assert.equal(f.el('result-stars').hidden,!won);
  if(won){assert.equal(f.el('result-stars').attributes['aria-label'],'3 / 3 星');assert.equal(f.el('result-stars').innerHTML.match(/<svg/g).length,3);assert.match(f.el('result-stars').innerHTML,/完美还清/);}
});
function native(t,width,height){
  const wx=wxMock({width,height,bottom:height-20}),m=game();m.state.album=types;stars(m,[3,3,3]);m.markHomeUnlockSeen();
  const previous=globalThis.wx;globalThis.wx=wx;t.after(()=>{if(previous===undefined)delete globalThis.wx;else globalThis.wx=previous;});
  const a=new WxGameApp({host:wx,canvas:wx.createCanvas(),model:m,width,height,safeTop:64,safeBottom:20,now:()=>NOW,requestFrame:wx.requestFrame,cancelFrame:wx.cancelFrame});t.after(()=>a.destroy());a.skipSplash();return a;
}
function safeTargets(a){
  for(const h of a.hits){assert.ok(h.w>=44&&h.h>=44,h.id+' touch size');assert.ok(h.x>=0&&h.y>=a.safeTop&&h.x+h.w<=a.width+.01&&h.y+h.h<=a.bottom+.01,h.id+' bounds');}
  for(let i=0;i<a.hits.length;i++)for(let j=i+1;j<a.hits.length;j++){
    const a1=a.hits[i],b=a.hits[j],w=Math.min(a1.x+a1.w,b.x+b.w)-Math.max(a1.x,b.x),h=Math.min(a1.y+a1.h,b.y+b.h)-Math.max(a1.y,b.y);assert.ok(w<=0||h<=0,a1.id+' overlaps '+b.id);
  }
  assert.equal(a.c.depth,0);
}
for(const [w,h] of [[320,568],[375,667],[390,844],[768,1024]])test(`V20.2 WeChat ${w}x${h}: rewards actions persist and touch targets stay clear`,t=>{
  const a=native(t,w,h),click=id=>{const hit=a.hits.find(h=>h.id===id);assert.ok(hit,id);hit.action();a.render();};
  a.open('album',true);safeTargets(a);click('album-claim-3');assert.equal(a.model.state.wallet,300);click('album-skin-pan');assert.equal(a.model.state.weaponSkin,'pan');safeTargets(a);
  click('album-next');safeTargets(a);click('close');a.open('roadmap',true);safeTargets(a);click('roadmap-star-chest');assert.equal(a.model.state.starChestsClaimed,1);safeTargets(a);
  a.close();a.screen='play';a.model.state.phase='ready';a.model.startRound(NOW);a.model.state.earned=a.model.bill.target*2;a.model.settle(NOW);a.render();safeTargets(a);
});
test('V20.2 shared source modules remain byte-identical after the build',()=>{
  for(const name of ['config','model','doodleStage','albumView','roadmapView','titleView','journey','progression'])assert.equal(readFileSync(`src/${name}.js`,'utf8'),readFileSync(`wechat-minigame/src/${name}.js`,'utf8'));
});
