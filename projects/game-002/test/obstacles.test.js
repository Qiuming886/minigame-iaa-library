import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, WORLD_BOUNDS } from '../src/model.js';
import { THEMES } from '../src/config.js';
import { DoodleStage } from '../src/doodleStage.js';
import { VFX2D } from '../src/vfx2d.js';
import { SFX_KINDS } from '../src/audio.js';
import { spot, depthScale, coverBounds } from '../src/panorama.js';
import { canvasMock } from './helpers/wechat.js';
import { setup as audioSetup } from './helpers/audio.js';

const wallNow = new Date(2026,11,3,12).getTime();
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const advance = (model,seconds) => {
  const events=[];
  for(let i=0;i<Math.round(seconds*100);i++)events.push(...model.tick(.01));
  return events;
};
function round(stage=2,rng=()=>.5){
  const m=new GameModel(null,rng,wallNow),s=m.state;
  s.stage=stage;s.covers=m.makeCovers(stage);s.pigs=[];m.startRound(wallNow);
  Object.assign(s.events,{babyChecked:true,rareChecked:true,halfChecked:true});s.time=100;
  return m;
}
function pan(model,x=0,z=0){
  const t={id:model.state.nextId++,x,z,age:0,life:3.8,kind:'pan'};
  model.state.traps.push(t);return t;
}
function armored(model,type='pink'){
  model.state.pigs=[];const pig=model.spawn(type);
  Object.assign(pig,{shield:1,hp:10,maxHp:10,status:'running',coverId:null,exposedTimer:0,x:0,z:0});return pig;
}
function stageFixture(t){
  const old=globalThis.wx;globalThis.wx={createCanvas:canvasMock};
  t.after(()=>{if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
  const canvas=canvasMock(),scene=new DoodleStage(canvas,{width:360,height:470,dpr:1});
  t.after(()=>scene.destroy());return {canvas,scene};
}

test('stage 1 stays free of traps and helmets throughout a round, including low RNG',()=>{
  for(const value of [0,.17,.5,.999]){
    const m=round(1,()=>value);
    for(let i=0;i<20;i++){
      advance(m,1);assert.deepEqual(m.state.traps,[]);assert.equal(m.state.trapClock,0);
      for(const type of ['pink','disguise','gold','runner','crystal','bomb','baby']){
        m.state.pigs=[];assert.equal(m.spawn(type).shield,0);
      }
    }
  }
});

for(const stage of [2,3,4,5])test(`stage ${stage}: timed pans appear in 4.2–5.5 seconds with the correct cap`,()=>{
  for(const value of [0,.5,.999]){
    const m=round(stage,()=>value),s=m.state,delay=4.2+1.3*value;
    advance(m,Math.floor((delay-.01)*100)/100);assert.equal(s.traps.length,0);
    advance(m,.02);assert.equal(s.traps.length,1);assert.ok(s.trapInterval>=4.2&&s.trapInterval<=5.5);
    const first=s.traps[0];assert.equal(first.kind,'pan');assert.equal(first.life,3.8);assert.ok(first.age<.02);
    const second=m.spawnTrap();assert.equal(!!second,stage>=5);
    const cap=stage>=5?2:1;assert.equal(s.traps.length,cap);assert.equal(m.spawnTrap(),null);
    s.trapClock=s.trapInterval;advance(m,.01);assert.equal(s.traps.length,cap);
  }
});

test('pan spawning avoids real cover silhouettes, edges and other pans for every chapter',()=>{
  for(let theme=0;theme<THEMES.length;theme++)for(const value of [.01,.4,.8]){
    const stage=theme+1+THEMES.length,m=round(stage,()=>value),s=m.state;
    for(let i=0;i<2;i++){
      const trap=m.spawnTrap();assert.ok(trap,`chapter ${theme} RNG ${value} has safe ground`);
      assert.ok(trap.x>WORLD_BOUNDS.minX&&trap.x<WORLD_BOUNDS.maxX&&trap.z>WORLD_BOUNDS.minZ&&trap.z<WORLD_BOUNDS.maxZ);
      const p=spot(trap.x,trap.z),d=depthScale(trap.z);
      for(const cover of s.covers){const b=coverBounds(cover);assert.ok(((p.x-b.x)/(b.rx+39*d+8))**2+((p.y-18*d-b.y)/(b.ry+26*d+8))**2>1);}
    }
    assert.ok(Math.hypot(s.traps[0].x-s.traps[1].x,s.traps[0].z-s.traps[1].z)>=1.55);
  }
});

test('pans disappear at 3.8 seconds without rewards or penalties',()=>{
  const m=round(),s=m.state,t=pan(m);advance(m,3.79);
  assert.ok(s.traps.some(p=>p.id===t.id));near(s.time,96.21);
  assert.deepEqual(advance(m,.01).filter(e=>e.kind.startsWith('trap')),[]);
  assert.equal(s.traps.length,0);near(s.time,96.2);assert.equal(s.wallet,0);
});

test('ready, settled and blocking events cannot spawn, age or hit pans',()=>{
  const m=round(),s=m.state,t=pan(m);s.trapClock=4;
  for(const phase of ['ready','settled']){
    s.phase=phase;advance(m,1);assert.equal(t.age,0);assert.equal(s.trapClock,4);
    assert.equal(m.spawnTrap(),null);assert.deepEqual(m.hitTrap(t.id),[]);
  }
  s.phase='playing';s.events.active={type:'scratch',reward:'small'};
  advance(m,2);assert.equal(t.age,0);assert.equal(s.trapClock,4);assert.equal(s.time,100);
  assert.equal(m.spawnTrap(),null);assert.deepEqual(m.hitTrap(t.id),[]);
  s.events.active=null;advance(m,.1);near(t.age,.1);near(s.trapClock,4.1);
});

test('normal pan hit deducts exactly 2 seconds, clears combo and is idempotent',()=>{
  const m=round(),s=m.state,t=pan(m);Object.assign(s,{time:15,combo:12,lastHit:900,charge:45,wallet:90,earned:40,total:120});
  const events=m.hitTrap(t.id,1000);
  assert.deepEqual(events,[{kind:'trapHit',trap:t,penaltySeconds:2}]);
  assert.equal(s.time,13);assert.equal(s.combo,0);assert.equal(s.charge,45);assert.equal(s.wallet,90);assert.equal(s.earned,40);
  assert.equal(s.traps.length,0);assert.deepEqual(m.hitTrap(t.id,1001),[]);assert.equal(s.time,13);
});

for(const remaining of [.5,2])test(`pan penalty at ${remaining} seconds settles immediately once`,()=>{
  const m=round(),s=m.state,t=pan(m);s.time=remaining;
  assert.deepEqual(m.hitTrap(t.id).map(e=>e.kind),['trapHit','settle']);
  assert.equal(s.time,0);assert.equal(s.phase,'settled');assert.equal(s.result.won,false);
  assert.deepEqual(m.hitTrap(t.id),[]);
});

test('fury deflect pays the exact stage-scaled amount without combo, charge or time loss',()=>{
  const m=round(5),s=m.state,t=pan(m);s.fury=1;s.combo=17;s.charge=60;s.lastHit=500;
  s.album=['gold'];s.home.highestLevel=8;
  const amount=Math.ceil(35*m.stageCoinScale),events=m.hitTrap(t.id,1000);
  assert.deepEqual(events,[{kind:'trapDeflect',trap:t,amount}]);
  assert.equal(s.wallet,amount);assert.equal(s.earned,amount);assert.equal(s.total,amount);
  assert.equal(s.combo,17);assert.equal(s.lastHit,500);assert.equal(s.time,100);assert.equal(s.charge,60);
});

test('blast clears every pan without punishment, including when not in fury',()=>{
  const m=round(5),s=m.state;pan(m,-2);pan(m,2);s.pigs=[];s.charge=99;s.combo=9;
  assert.deepEqual(m.useSkill('blast'),[]);assert.equal(s.traps.length,2);
  s.charge=100;const events=m.useSkill('blast');
  assert.equal(s.traps.length,0);assert.equal(events.filter(e=>e.kind==='trapClear').length,2);
  assert.ok(!events.some(e=>['trapHit','trapDeflect'].includes(e.kind)));
  assert.equal(s.time,100);assert.equal(s.combo,9);assert.equal(s.wallet,0);
});

test('hamsters break armor and hit pigs without ever triggering a pan',()=>{
  const m=round(3),s=m.state,p=armored(m),t=pan(m);s.covers=[];s.skills.hamster=18;
  m.fillTable();[s.pigs[0],s.pigs[4]]=[s.pigs[4],s.pigs[0]]; // RNG .5 targets the armored pig.
  const first=advance(m,1);assert.ok(first.some(e=>e.kind==='shieldBreak'&&e.hamster));assert.equal(p.hp,10);
  assert.ok(s.traps.some(other=>other.id===t.id));
  const events=advance(m,15);assert.ok(events.some(e=>e.kind==='hit'&&e.hamster));
  assert.ok(![...first,...events].some(e=>e.kind==='trapHit'||e.kind==='trapDeflect'));near(s.time,84);
  s.pigs=[];const target=pan(m);assert.deepEqual(m.hitPoint(target.x,target.z,1000,{hamster:true}),[]);
});

test('hitPoint prefers a cover, then a visible pig, then a pan',()=>{
  const m=round(3),s=m.state,t=pan(m),p=armored(m);
  s.covers=[{id:99,x:0,z:0}];assert.equal(m.hitPoint(0,0)[0].kind,'cover');assert.equal(s.traps.length,1);
  s.covers=[];assert.equal(m.hitPoint(0,0)[0].kind,'shieldBreak');assert.equal(s.traps.length,1);
  p.status='hiding';assert.equal(m.hitPoint(0,0)[0].kind,'trapHit');assert.deepEqual(m.hitTrap(t.id),[]);
});

test('helmet eligibility, stage thresholds and probability cap match the brief',()=>{
  for(const stage of [1,2,3,4,9,10,50])for(const type of ['pink','disguise','gold','runner','crystal','bomb','baby']){
    const chance=Math.min(.32,.18+(stage-3)*.02),eligible=stage>=3&&['pink','disguise','gold'].includes(type);
    for(const value of [0,chance-.00001,chance,.99]){
      const m=round(stage,()=>Math.max(0,value));m.state.pigs=[];
      assert.equal(m.spawn(type).shield,eligible&&value<chance?1:0,`${stage} ${type} ${value}`);
    }
  }
});

test('normal armor hit removes only the shield, scares pig and preserves HP and combo',()=>{
  const m=round(3),s=m.state,p=armored(m);s.combo=11;s.lastHit=800;s.charge=37;s.feverCooldown=10; // Test normal armor contacts outside Fever.
  const events=m.hit(p.id,1000);
  assert.deepEqual(events,[{kind:'shieldBreak',pig:{...p},hamster:false}]);
  assert.equal(p.shield,0);assert.equal(p.hp,10);assert.equal(p.fear,1.6);
  assert.equal(s.combo,11);assert.equal(s.lastHit,800);assert.equal(s.charge,37);assert.equal(s.wallet,0);
  const second=m.hit(p.id,1150);assert.equal(second[0].kind,'hit');assert.equal(p.hp,9);assert.equal(s.combo,12);
});

for(const mode of ['crit','upgradedCrit','fury','forceKill'])test(`${mode} shatters a helmet and penetrates in the same hit`,()=>{
  const m=round(3),s=m.state,p=armored(m);s.combo=7;s.lastHit=900;
  if(mode==='crit')m.rng=()=>0;
  if(mode==='upgradedCrit'){s.skills.crit=5;m.rng=()=>.3;}
  if(mode==='fury')s.fury=5;
  const events=m.hit(p.id,1000,{forceKill:mode==='forceKill'});
  assert.deepEqual(events.slice(0,2).map(e=>e.kind),['shieldBreak','hit']);
  assert.equal(events.filter(e=>e.kind==='shieldBreak').length,1);assert.equal(p.shield,0);assert.equal(s.combo,8);
  assert.equal(p.hp,mode==='forceKill'?0:8);assert.equal(events[1].crit,mode!=='forceKill');
  if(mode==='forceKill')assert.ok(events.some(e=>e.kind==='break'));
});

test('hidden and freshly flushed pigs retain armor until an eligible hit',()=>{
  const m=round(3),s=m.state,p=armored(m),c=s.covers[0];
  Object.assign(p,{status:'hiding',coverId:c.id,x:c.x,z:c.z});
  assert.ok(m.hit(p.id,1000).some(e=>e.kind==='flush'));assert.equal(p.shield,1);
  assert.deepEqual(m.hit(p.id,1010),[]);assert.equal(p.hp,10);
  assert.equal(m.hit(p.id,1020,{ignoreExpose:true})[0].kind,'shieldBreak');
});

test('fury flush destroys armor before the normal hit and kill events',()=>{
  const m=round(3),s=m.state,p=armored(m),c=s.covers[0];s.fury=5;
  Object.assign(p,{status:'hiding',coverId:c.id,x:c.x,z:c.z});
  const events=m.flushCover(c.id,1000),kinds=events.map(e=>e.kind);
  assert.ok(kinds.indexOf('shieldBreak')<kinds.indexOf('hit'));assert.ok(kinds.includes('break'));assert.equal(p.shield,0);
});

test('all legacy save versions migrate absent obstacle fields to safe defaults',()=>{
  const original=round(3);const raw=JSON.parse(original.save());
  delete raw.state.traps;delete raw.state.trapClock;delete raw.state.trapInterval;
  for(const p of raw.state.pigs)delete p.shield;
  for(const version of [1,2,3,5,6,7,7.5,7.6,8]){
    const m=new GameModel({...raw,version},()=>.5,wallNow);
    assert.deepEqual(m.state.traps,[]);assert.equal(m.state.trapClock,0);
    assert.ok(m.state.pigs.every(p=>p.shield===0));assert.doesNotThrow(()=>m.tick(.1));
  }
});

test('obstacles survive save/reload, reject corrupt fields and keep IDs unique',()=>{
  const m=round(5);m.state.pigs=[];m.state.covers=m.makeCovers(5);const p=armored(m),t=pan(m);
  m.state.trapClock=2.7;m.state.trapInterval=4.6;t.age=1.1;
  const loaded=new GameModel(m.save(),()=>.5,wallNow);
  assert.deepEqual(loaded.state.traps,[t]);assert.equal(loaded.state.pigs.find(q=>q.id===p.id).shield,1);
  assert.equal(loaded.state.trapClock,2.7);assert.equal(loaded.state.trapInterval,4.6);
  assert.ok(loaded.spawnTrap().id>t.id);
  const raw=JSON.parse(m.save());raw.state.traps=[null,{...t,x:Infinity},{...t,age:3.8},t,{...t},{...t,id:t.id+1,x:3}];
  raw.state.trapClock=NaN;raw.state.trapInterval=-100;raw.state.nextId=1;
  const sanitized=new GameModel(raw,()=>.5,wallNow);
  assert.equal(sanitized.state.traps.length,2);assert.equal(sanitized.state.trapClock,0);assert.equal(sanitized.state.trapInterval,0);
  assert.ok(sanitized.state.nextId>t.id+1);
  raw.state.stage=1;const first=new GameModel(raw,()=>.5,wallNow);
  assert.deepEqual(first.state.traps,[]);assert.ok(first.state.pigs.every(q=>q.shield===0));
});

test('settlement, next round and reset clear obstacle timers and pans',()=>{
  const m=round(3),s=m.state;pan(m);s.trapClock=3;s.trapInterval=4.4;s.earned=m.bill.target;
  m.settle(wallNow);assert.deepEqual(s.traps,[]);assert.equal(s.trapClock,0);
  assert.ok(m.nextStage(wallNow));assert.deepEqual(s.traps,[]);assert.equal(s.trapInterval,0);
  m.reset();assert.equal(m.state.stage,1);assert.deepEqual(m.state.traps,[]);assert.ok(m.state.pigs.every(p=>p.shield===0));
});

test('Canvas picking finds pans across camera/depth and always prefers nearby visible pigs',t=>{
  const {scene}=stageFixture(t),m=round(3),s=m.state;s.covers=[];s.pigs=[];scene.sync(s);
  for(const z of [-1.8,0,1.8])for(const cameraX of [0,145,290]){
    s.traps=[];const trap=pan(m,0,z);scene.camera.x=cameraX;const p=scene.project(trap.x,18/22,z);
    assert.deepEqual(scene.pick(p.x,p.y,88),{kind:'trap',id:trap.id});
    const pig=armored(m);pig.z=z;
    assert.deepEqual(scene.pick(p.x,p.y,100),{kind:'pig',id:pig.id});
    pig.status='hiding';assert.deepEqual(scene.pick(p.x,p.y),{kind:'trap',id:trap.id});s.pigs=[];
  }
});

test('Canvas draws warnings, helmets and spinning debris with finite coordinates and balanced saves',t=>{
  const {scene,canvas}=stageFixture(t),m=round(3),s=m.state;const p=armored(m);pan(m,1.5);scene.sync(s);
  const fills=[];Object.defineProperty(canvas.ctx,'fillStyle',{get:()=>fills.at(-1),set:v=>fills.push(v)});
  scene.update(.016,s);assert.equal(canvas.ctx.depth,0);
  assert.ok(canvas.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='! 别砸'));
  assert.ok(canvas.ctx.calls.some(c=>c[0]==='fillText'&&c[1]==='黑锅'));
  assert.ok(fills.includes('#a9b9c3'));assert.ok(fills.includes('#363532'));
  fills.length=0;p.status='hiding';scene.update(.016,s);assert.ok(!fills.includes('#a9b9c3'));
  p.status='running';scene.popHelmet(p);scene.popTrap(s.traps[0]);scene.shake();const start=scene.fragments[0].rotation;
  for(let i=0;i<90;i++){
    scene.update(.016,s);assert.equal(canvas.ctx.depth,0);
    for(const f of scene.fragments)for(const key of ['x','y','vx','vy','rotation','size'])assert.ok(Number.isFinite(f[key]));
    if(i===0)assert.notEqual(scene.fragments[0].rotation,start);
  }
  assert.equal(scene.fragments.length,0);assert.equal(scene.shakeTime,0);
});

for(const [mode,label,hue] of [['shieldBreak','铛! 破防!','#a6d3ed'],['trapHit','背黑锅! -2秒','#ed4548'],['trapDeflect','反杀老板!','#f4cd58']]){
  test(`${mode} uses distinct doodle particles and keeps its label visible through a kill cascade`,()=>{
    const canvas=canvasMock(),vfx=new VFX2D(canvas,{width:360,height:640,dpr:1});
    vfx.burst(180,260,mode);assert.ok(vfx.items.some(p=>p.type==='ring'&&p.hue===hue));
    if(mode==='trapDeflect')assert.equal(vfx.items.filter(p=>p.type==='star'&&p.hue===hue).length,8);
    vfx.burst(180,260,'hit');vfx.burst(180,260,'break',1,30);
    assert.ok(vfx.items.some(p=>p.type==='text'&&p.label===label&&p.hue===hue));
    for(let i=0;i<65;i++){vfx.update(.016);assert.equal(canvas.ctx.depth,0);}
    assert.equal(vfx.items.length,0);vfx.destroy();
  });
}

for(const kind of ['clang','trap'])test(`${kind} audio has finite layered envelopes, mute/pause gates and cleanup`,async()=>{
  assert.ok(SFX_KINDS.includes(kind));const {a}=audioSetup();await a.unlock();a.stopBGM();a.play(kind);
  const voices=[...a.voices];assert.ok(voices.length>=3);assert.ok(voices.every(v=>v.bus===a.sfx));
  if(kind==='trap')assert.ok(voices.some(v=>v.source.frequency.events.filter(e=>e[0]==='exp').length===2));
  a.ctx.advance(2);assert.equal(a.voices.size,0);assert.ok(voices.every(v=>v.nodes.every(n=>n.disconnected)));
  await a.setMuted(true);a.play(kind);assert.equal(a.voices.size,0);
  await a.setMuted(false);await a.setBackground(true);a.play(kind);assert.equal(a.voices.size,0);
  await a.setBackground(false);await a.setPaused(true);a.play(kind);assert.equal(a.voices.size,0);await a.destroy();
});
