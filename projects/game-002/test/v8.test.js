import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GameModel, THEMES, STAMINA_MAX } from '../src/model.js';
import { BILLS, SKILLS, MERGE_PIGS, HOME_SLOTS, billFor } from '../src/config.js';
import { roadmapFor, nextGoalFor } from '../src/progression.js';
import { DoodleStage, doodle, drawMergePig } from '../src/doodleStage.js';

const game = () => new GameModel(null, () => .99, 1000);

test('twelve exact chapter bills and distinct nine-prop worlds advance through the paid-round path and loop after chapter twelve', () => {
  assert.deepEqual(BILLS.slice(0,12).map(b => b.target), [150,420,1050,2400,5200,10500,20000,36000,64000,110000,185000,310000]);
  assert.deepEqual(BILLS.slice(0,12).map(b => b.name), ['本月奶茶续命债','老板画的大饼债','防晒霜分期账单','凌晨三点关东煮债','小龙虾啤酒局欠费','迟到扣工资补差','抓娃娃上头血本债','搓澡加盐奶浴账单','胡牌给红包应急债','一年只去一次私教债','甩面小哥加菜账单','逃离地球船票尾款']);
  assert.equal(THEMES.length, 12);
  for (const theme of THEMES) { assert.equal(theme.props.length,9); assert.equal(new Set(theme.props).size,9); }
  const g=game();
  for(let stage=1;stage<=18;stage++){
    const now=1000+(stage-1)*3600000;g.recoverStamina(now);
    assert.equal(g.state.stage,stage);assert.equal(g.state.maxStage,stage);
    assert.equal(g.theme.id,THEMES[(stage-1)%12].id);
    assert.deepEqual(g.state.covers.map(c=>c.kind),g.theme.props);
    assert.deepEqual([...new Set(g.state.covers.map(c=>c.sizeTier))].sort(),['big','med','small']);
    assert.deepEqual(g.bill,billFor(stage));g.startRound(now);g.state.earned=g.bill.target;
    assert.equal(g.settle(now).paid,true);assert.equal(roadmapFor(g.state).cleared,Math.min(24,stage));
    assert.equal(g.nextStage(now),true);
  }
});

test('infinite bills extend the final V12 bill and strictly increase from stage twenty-five', () => {
  assert.equal(billFor(13).target,471000);
  for(let stage=25;stage<=40;stage++){
    assert.equal(billFor(stage).target,Math.round(BILLS.at(-1).target*Math.pow(1.52,stage-24)/500)*500);
    assert.ok(billFor(stage).target>billFor(stage-1).target);
  }
});

test('roadmap distinguishes paid, current and locked chapters and counts a paid result before moving on', () => {
  const g=game();let p=roadmapFor(g.state);
  assert.equal(p.nodes.length,25);assert.equal(p.cleared,0);assert.equal(p.nodes[0].statusText,'当前');assert.equal(p.nodes[1].statusText,'未解锁');assert.equal(p.nodes[1].stage,2);
  g.startRound(1000);g.state.earned=150;g.settle(1000);p=roadmapFor(g.state);
  assert.equal(p.cleared,1);assert.equal(p.highest,1);assert.equal(p.nodes[0].statusText,'✓ 已还清');
  g.nextStage(1000);p=roadmapFor(g.state);assert.equal(p.nodes[1].status,'current');assert.equal(p.nodes[0].status,'paid');
  g.state.earned=0;g.settle(1000);g.nextStage(1000);assert.equal(roadmapFor(g.state).cleared,1,'failed retry cannot invent cleared bills');
});

for(const [stage,id,label] of [[3,'cat','吸猫电竞'],[5,'mansion','暴富豪宅'],[8,'cyber','发疯工位'],[12,'bath','东北搓澡'],[16,'abstract','抽象宇宙']])test(`reaching chapter ${stage} unlocks ${label} in roadmap and furniture, permanently`,()=>{
  const g=game();Object.assign(g.state,{stage:stage-1,maxStage:stage-1});
  assert.equal(g.isThemeUnlocked(id),false);assert.equal(roadmapFor(g.state).nodes[stage-1].milestoneUnlocked,false);
  g.startRound(1000);g.state.earned=g.bill.target;g.settle(1000);g.nextStage(1000);
  const p=roadmapFor(g.state);assert.equal(p.highest,stage);assert.equal(p.cleared,stage-1);assert.equal(g.isThemeUnlocked(id),true);
  assert.match(p.nodes[stage-1].milestone,new RegExp(label));assert.equal(p.nodes[stage-1].giftUnlocked,true);
  assert.equal(p.nodes[stage-1].milestoneUnlocked,stage!==12,'the chapter badge still requires clearing Stage 12');
  g.state.stage=1;const copy=new GameModel(g.save(),()=>.99,1000);assert.equal(copy.state.maxStage,stage);assert.equal(copy.isThemeUnlocked(id),true);
});

test('chapter twelve celebrates the moon and the twenty-fifth node shows the current infinite bill without resetting main progress',()=>{
  const g=game();Object.assign(g.state,{stage:12,maxStage:12,result:false});
  assert.equal(roadmapFor(g.state).nodes[11].milestoneUnlocked,false);
  g.state.result=true;let p=roadmapFor(g.state);assert.equal(p.cleared,12);assert.equal(p.nodes[11].milestoneUnlocked,true);assert.match(p.nodes[11].milestone,/财务自由登月/);
  Object.assign(g.state,{stage:31,maxStage:31,result:null});p=roadmapFor(g.state);
  assert.equal(p.cleared,24);assert.equal(p.nodes[24].status,'current');assert.equal(p.nodes[24].target,billFor(31).target);assert.equal(p.summary,'已还清 24/24 关 · 全通！无尽模式');assert.equal(p.highest,31);
});

test('next-goal previews guide both wins and retries through cats, mansion, moon and infinite play',()=>{
  const g=game();assert.match(nextGoalFor(g.state),/第 2 关 摸鱼办公桌.*第 3 关.*吸猫电竞/);
  for(const [stage,pattern] of [[3,/第 4 关.*第 5 关.*暴富豪宅/],[5,/第 6 关.*第 8 关.*发疯工位/],[7,/第 8 关.*第 8 关.*发疯工位/],[8,/第 9 关.*第 12 关.*东北搓澡/],[11,/第 12 关.*东北搓澡.*第 12 张.*登月/],[12,/第 13 关 涂鸦丛林.*第 16 关.*抽象宇宙.*暴富篇/],[16,/第 17 关.*暴富篇/],[24,/第 25 关 涂鸦丛林.*无限冲榜/]]){
    Object.assign(g.state,{stage,result:false});assert.match(nextGoalFor(g.state),/再试一次/);assert.match(nextGoalFor(g.state),pattern);
  }
});

test('all six skills reach their exact deeper caps, charge exponential prices and reject max-level or unaffordable purchases',()=>{
  assert.deepEqual(SKILLS.map(s=>[s.id,s.max,s.base]),[['weapon',18,75],['resonance',20,110],['hamster',18,130],['rare',20,100],['crit',20,95],['time',15,90]]);
  const g=game();g.state.wallet=1e9;
  for(const spec of SKILLS){
    let previous=0;
    for(let level=0;level<spec.max;level++){
      const cost=g.skillCost(spec.id);assert.equal(cost,Math.round(spec.base*Math.pow(1.92,level)));assert.ok(cost>previous);previous=cost;
      const wallet=g.state.wallet;assert.equal(g.upgrade(spec.id),true);assert.equal(g.state.wallet,wallet-cost);assert.equal(g.state.skills[spec.id],level+1);
    }
    const saved=g.save();assert.equal(g.upgrade(spec.id),false);assert.equal(g.save(),saved);
  }
  assert.equal(g.duration,55);const poor=game();assert.equal(poor.upgrade('time'),false);assert.equal(poor.state.skills.time,0);
  assert.equal(g.upgrade('invalid'),false);
});

test('weapon evolves in five exact visual tiers with smooth damage at every level and bonus time applies to every new round',()=>{
  const g=game(),tiers=[1,1,2,2,2,2,3,3,3,3,4,4,4,4,4,5,5,5,5];let damage=0;
  for(let level=0;level<=18;level++){
    g.state.combo=0;g.state.fever=0;g.state.skills.weapon=level;assert.equal(g.weaponTier,tiers[level]);assert.ok(g.weaponDamage>damage);damage=g.weaponDamage;
    g.state.pigs=[];const pig=g.spawn('gold');pig.status='running';pig.hp=pig.maxHp=1000;
    const event=g.hit(pig.id,1000,{wallNow:1000}).find(e=>e.kind==='hit');assert.equal(event.damage,damage);
  }
  g.state.skills.time=15;g.settle(1000);g.state.result=false;g.nextStage(1000);assert.equal(g.state.time,55);g.startRound(1000);assert.equal(g.state.time,55);
});

test('eight nest slots make Lv.8 reachable from 128 adopted Lv.1 pigs without seeding higher tiers',()=>{
  const g=game();g.state.wallet=1e12;assert.equal(g.state.home.nest.length,8);
  for(let i=0;i<128;i++){
    assert.equal(g.adoptBaby(1000)[0]?.kind,'adopt');
    for(let level=1;level<8;level++){
      const from=g.state.home.nest.indexOf(level),to=g.state.home.nest.indexOf(level,from+1);
      if(from>=0&&to>=0)assert.equal(g.mergePigs(from,to,1000)[0].level,level+1);
    }
  }
  assert.deepEqual(g.state.home.nest.filter(Boolean),[8]);assert.equal(g.state.home.highestLevel,8);
  assert.equal(MERGE_PIGS[7].name,'月球亿万猪皇');assert.equal(g.nestRatePerMinute,2400);
  g.state.home.nest=[8,8,0,0,0,0,0,0];const saved=g.save();assert.deepEqual(g.mergePigs(0,1,1000),[]);assert.equal(g.save(),saved);
  const copy=new GameModel(g.save(),()=>.99,1000);assert.deepEqual(copy.state.home.nest,g.state.home.nest);assert.equal(copy.state.home.highestLevel,8);
});

for(const version of [5,6,7,7.5,7.6,8])test(`V${version} migration preserves all durable progress, equipped items and maximum stage`,()=>{
  const g=game();Object.assign(g.state,{stage:6,maxStage:11,wallet:456789,total:987654,album:['pink','gold'],stamina:3,pendingFury:true});
  Object.assign(g.state.skills,{weapon:4,hamster:5,crit:5,time:5});
  Object.assign(g.state.home,{nest:[1,2,3,4,5,1],ownedItems:['cat-bed','forest-wall'],equipped:{...g.state.home.equipped,bed:'cat-bed',wall:'forest-wall'},bank:987.5,highestLevel:5});
  const raw=JSON.parse(g.save());raw.version=version;const copy=new GameModel(raw,()=>.99,1000);
  for(const key of ['wallet','total','skills','album','stamina','pendingFury','maxStage'])assert.deepEqual(copy.state[key],g.state[key]);
  assert.deepEqual(copy.state.home.nest,[1,2,3,4,5,1,0,0]);assert.deepEqual(copy.state.home.ownedItems,g.state.home.ownedItems);
  assert.deepEqual(copy.state.home.equipped,g.state.home.equipped);assert.equal(copy.state.home.bank,987.5);
  assert.equal(copy.state.home.highestLevel,5);assert.equal(copy.isThemeUnlocked('mansion'),true);assert.equal(JSON.parse(copy.save()).version,8);
  delete raw.state.maxStage;assert.equal(new GameModel(raw,()=>.99,1000).state.maxStage,6);
});

test('migration reconstructs chapter five through eight covers from pre-V8 themes while retaining cover ids and hidden pigs',()=>{
  const g=game();const raw=JSON.parse(g.save());raw.version=7.6;Object.assign(raw.state,{stage:7,maxStage:7});
  const copy=new GameModel(raw,()=>.99,1000);assert.deepEqual(copy.state.covers.map(c=>c.kind),THEMES[6].props);
  assert.deepEqual(copy.state.covers.map(c=>c.id),g.state.covers.map(c=>c.id));
  for(const pig of copy.state.pigs.filter(p=>p.status==='hiding')){const cover=copy.state.covers.find(c=>c.id===pig.coverId);assert.deepEqual([pig.x,pig.z],[cover.x,cover.z]);}
});

// Offscreen Canvas command recorder: rejects non-finite geometry and unbalanced saves.
function canvasContext(){
  const state={depth:0,calls:[]};
  return new Proxy(state,{get(o,key){
    if(key in o)return o[key];
    return (...args)=>{
      for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),`${String(key)} got ${arg}`);
      if(key==='save')o.depth++;if(key==='restore'){o.depth--;assert.ok(o.depth>=0,'Canvas restore underflow');}
      o.calls.push([key,...args]);if(key==='createPattern')return 'paper-pattern';
    };
  },set(o,key,value){if(typeof value==='number')assert.ok(Number.isFinite(value));o[key]=value;return true;}});
}
function offscreen(){const ctx=canvasContext();return {width:360,height:470,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:360,height:470})};}
for(const [index,theme] of THEMES.entries())test(`${theme.id}: all nine dedicated covers and parallax layers draw finite geometry with balanced Canvas state`,()=>{
  globalThis.document={createElement:()=>offscreen()};globalThis.window={addEventListener(){}};globalThis.matchMedia=()=>({matches:false});globalThis.devicePixelRatio=1;
  const g=game();g.state.stage=index+1;g.state.covers=g.makeCovers(index+1);const canvas=offscreen(),scene=new DoodleStage(canvas);scene.sync(g.state);
  for(const cameraX of [0,145,290]){scene.camera.x=cameraX;scene.update(.05,g.state);assert.equal(canvas.getContext().depth,0);}
  assert.ok(canvas.getContext().calls.length>500);
});

test('Lv.6–8 accessories and five weapon tiers have unique finite drawing signatures with no Canvas stack leaks',()=>{
  const signatures=new Set();
  for(let level=1;level<=8;level++){
    const c=canvasContext();doodle.frame(1);drawMergePig(c,level,50,50,23,1,level);assert.equal(c.depth,0);signatures.add(JSON.stringify(c.calls));
    const tiny=canvasContext();drawMergePig(tiny,level,50,40,19,0,1,{resting:true});assert.equal(tiny.depth,0);
  }
  assert.equal(signatures.size,8);const scene=Object.create(DoodleStage.prototype);scene.time=1;
  const weaponSignatures=new Set();
  for(let tier=1;tier<=5;tier++){const c=canvasContext();scene.hitMark={x:180,y:200,z:0,time:.85,tier,paw:false};scene.drawWeapon(c,{});assert.equal(c.depth,0);weaponSignatures.add(JSON.stringify(c.calls));}
  assert.equal(weaponSignatures.size,5);
});

test('all eight scene layers produce different Canvas signatures and reduced motion freezes the carnival wheel',()=>{
  globalThis.document={createElement:()=>offscreen()};globalThis.window={addEventListener(){}};globalThis.matchMedia=()=>({matches:true});globalThis.devicePixelRatio=1;
  const g=game(),canvas=offscreen(),scene=new DoodleStage(canvas),c=canvas.getContext(),signatures=new Set();
  g.state.pigs=[];g.state.covers=[];
  for(let stage=1;stage<=12;stage++){g.state.stage=stage;c.calls=[];scene.update(0,g.state);signatures.add(JSON.stringify(c.calls));assert.equal(c.depth,0);}
  assert.equal(signatures.size,12);g.state.stage=7;c.calls=[];scene.update(1,g.state);const first=JSON.stringify(c.calls);c.calls=[];scene.update(2,g.state);assert.equal(JSON.stringify(c.calls),first);
});

test('production entry uses local resources, no external CDN, sticker images or Three.js, and keeps steady room architecture',()=>{
  const files=['index.html','styles.css',...readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.js')).map(f=>`src/${f}`)];
  for(const file of files){const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.doesNotMatch(source,/(?:src|href)\s*=\s*["'](?:https?:)?\/\//i,file);
    assert.doesNotMatch(source,/(?:import\s+.*?from\s*|import\s*\()\s*["'](?:https?:)?\/\//i,file);
    assert.doesNotMatch(source,/cdn\.(?:jsdelivr|unpkg)|three\.module|new THREE\.|new Image\(/i,file);
  }
  const art=readFileSync(new URL('../src/homeArt.js',import.meta.url),'utf8');assert.match(art,/doodle\.frame\(0\)/);
  assert.deepEqual(HOME_SLOTS,['wall','floor','bed','decor','lamp','major']);
  assert.equal(STAMINA_MAX,5);
});
