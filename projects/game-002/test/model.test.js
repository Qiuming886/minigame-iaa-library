import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, STAMINA_MAX, STAMINA_REGEN_MS, THEMES, COVER_LAYOUTS, WORLD_BOUNDS, PIG_LIMIT } from '../src/model.js';
import { billFor, PIGS } from '../src/config.js';

test('first hit starts 25 second bill and consumes one of five stamina', () => {
  const game = new GameModel(null, () => .5);
  assert.equal(game.state.phase, 'ready');
  assert.equal(game.state.stamina, 5);
  assert.equal(game.state.pigs.length, 8);
  game.hit(game.state.pigs[0].id, 1000);
  assert.equal(game.state.phase, 'playing');
  assert.equal(game.state.stamina, 4);
  assert.equal(game.state.time, 25);
});

test('bill settlement records paid or unpaid without deducting wallet', () => {
  const game = new GameModel(null, () => .5);
  const id = game.state.pigs[0].id; game.hit(id, 1000); game.hit(id, 1100);
  const cash = game.state.wallet; game.state.time = .01;
  game.tick(.1);
  assert.equal(game.state.phase, 'settled');
  assert.equal(game.state.result.won, false);
  assert.equal(game.state.wallet, cash);
  const next = game.nextStage(); assert.equal(next, true); assert.equal(game.state.stage, 1);
  assert.equal(game.state.stamina, 3);
  game.state.earned = billFor(1).target; game.settle(); assert.equal(game.state.result.won, true);
});

test('paid bill refunds one stamina once and never exceeds cap', () => {
  const game = new GameModel(null, () => .5, 1000);
  game.hit(game.state.pigs[0].id, 1000, { wallNow: 1000 });
  assert.equal(game.state.stamina, 4);
  game.state.earned = game.bill.target;
  game.settle(1000);
  assert.equal(game.state.stamina, STAMINA_MAX);
  game.settle(1000);
  assert.equal(game.state.stamina, STAMINA_MAX);
  assert.equal(game.nextStage(1000), true);
  game.state.stamina = 5;
  game.state.earned = game.bill.target;
  game.settle(1000);
  assert.equal(game.state.stamina, 5);
});

test('failed bill retains coins but does not refund stamina', () => {
  const game = new GameModel(null, () => .5, 1000);
  game.hit(game.state.pigs[0].id, 1000, { wallNow: 1000 });
  const wallet = game.state.wallet;
  game.settle(1000);
  assert.equal(game.state.stamina, 4);
  assert.equal(game.state.wallet, wallet);
});

test('zero stamina blocks both first hit and next challenge without mutation', () => {
  const game = new GameModel(null, () => .5, 1000);
  game.state.stamina = 0;
  game.state.staminaUpdatedAt = 1000;
  assert.deepEqual(game.hit(game.state.pigs[0].id, 1000, { wallNow: 1000 }), [{ kind: 'staminaEmpty' }]);
  assert.equal(game.state.phase, 'ready');
  assert.equal(game.state.pigs[0].hp, game.state.pigs[0].maxHp);
  game.state.phase = 'settled';
  assert.equal(game.nextStage(1000), false);
  assert.equal(game.state.stage, 1);
});

test('stamina regenerates each 180 seconds with carryover and restores from save', () => {
  const game = new GameModel(null, () => .5, 1000);
  game.state.stamina = 1;
  game.state.staminaUpdatedAt = 1000;
  assert.equal(game.recoverStamina(1000 + STAMINA_REGEN_MS - 1), 0);
  assert.equal(game.recoverStamina(1000 + STAMINA_REGEN_MS * 2 + 1500), 2);
  assert.equal(game.state.stamina, 3);
  assert.equal(game.state.staminaUpdatedAt, 1000 + STAMINA_REGEN_MS * 2);
  const restored = new GameModel(game.save(), () => .5, 1000 + STAMINA_REGEN_MS * 4 + 2000);
  assert.equal(restored.state.stamina, 5);
});

test('completed rewarded ad refills stamina and arms opening catpaw frenzy', () => {
  const game = new GameModel(null, () => .5, 1000);
  game.state.stamina = 0;
  game.refillStamina(1000);
  assert.equal(game.state.stamina, 5);
  assert.equal(game.state.pendingFury, true);
  const restored = new GameModel(game.save(), () => .5, 1000);
  restored.hit(restored.state.pigs[0].id, 1000, { wallNow: 1000 });
  assert.equal(restored.state.stamina, 4);
  assert.equal(restored.state.fury, 10);
  assert.equal(restored.state.pendingFury, false);
});

test('six skills obey price, cap, and visible time and weapon growth', () => {
  const game = new GameModel(null, () => .5); game.state.wallet = 1e9;
  for (const id of ['weapon','resonance','hamster','rare','crit','time']) assert.equal(game.upgrade(id), true);
  assert.equal(game.weaponTier, 1); assert.equal(game.duration, 27);
  for (let i=0; i<18; i++) game.upgrade('hamster');
  assert.equal(game.state.skills.hamster, 18);
  assert.equal(game.upgrade('hamster'), false);
});

test('combo grows inside window and resets outside window; crit and fury amplify damage', () => {
  const game = new GameModel(null, () => .99);
  const id = game.state.pigs[0].id;
  game.hit(id, 1000); assert.equal(game.state.combo, 1);
  game.state.pigs.pop(); const gold = game.spawn('gold'); gold.status='running'; gold.coverId=null;
  game.hit(gold.id, 2000); assert.equal(game.state.combo, 2);
  game.hit(gold.id, 5000); assert.equal(game.state.combo, 1);
  game.state.fury = 10; const before = gold.hp; game.hit(gold.id, 5100);
  assert.equal(gold.hp, before - 2);
});

test('reward extension only once after an unpaid bill', () => {
  const game = new GameModel(null, () => .5); game.settle();
  assert.equal(game.extendReward(), true);
  assert.equal(game.state.time, 8); assert.equal(game.state.fury, 10);
  game.settle(); assert.equal(game.extendReward(), false);
});

test('blast clears table and awards coins, resonance chains to nearby pigs', () => {
  const game = new GameModel(null, () => .5); game.state.skills.resonance = 5;
  game.state.pigs = game.state.pigs.slice(0,1);
  const second = game.spawn('crystal'); second.x = .2; second.z = 0;
  const first = game.state.pigs[0]; game.hit(first.id, 1000);
  const events = game.hit(first.id, 1100);
  assert.ok(events.some(e => e.kind === 'chain'));
  assert.ok(events.filter(e => e.kind === 'break').length >= 2);
  game.spawn('pink'); game.state.charge = 100;
  assert.ok(game.useSkill('blast').some(e => e.kind === 'blast'));
  assert.equal(game.state.pigs.length, 0);
});

test('save, load, malformed data and reset retain valid boundaries', () => {
  const game = new GameModel(null, () => .5); game.state.wallet = 281; game.state.skills.weapon = 3;
  const copy = new GameModel(game.save(), () => .5);
  assert.equal(copy.state.wallet, 281); assert.equal(copy.weaponTier, 2);
  assert.equal(copy.load('{bad'), false);
  copy.reset(); assert.equal(copy.state.stage, 1); assert.equal(copy.state.wallet, 0);
  assert.equal(copy.state.pigs.length, 8);
});

test('eight pigs run autonomously and turn back at paper edges', () => {
  const game = new GameModel(null, () => .5);
  assert.equal(game.state.pigs.length, 8);
  const pig = game.state.pigs[0];
  pig.x = 5.39; pig.z = 0; pig.vx = 1; pig.vz = 0;
  game.tick(.1);
  assert.equal(pig.x, 5.4);
  assert.ok(pig.vx < 0);
  const before = pig.x; game.tick(.1);
  assert.ok(pig.x < before);
  game.startRound(1000);
  for (let i = 0; i < 40; i++) game.tick(.1);
  assert.ok(game.state.pigs.length >= 6 && game.state.pigs.length <= 8);
});

test('hit scares nearby pigs into faster escape and gold pig tumbles on heavy hit', () => {
  const game = new GameModel(null, () => .99);
  const target = game.state.pigs[0], neighbor = game.state.pigs[1];
  neighbor.x = target.x + .2; neighbor.z = target.z;
  game.hit(target.id, 1000, { wallNow: 1000 });
  assert.ok(neighbor.fear > 0);
  const before = neighbor.x; game.tick(.1);
  assert.ok(neighbor.x > before);
  game.state.pigs.pop(); const gold = game.spawn('gold'); gold.status='running'; gold.coverId=null;
  gold.x = 0; gold.z = 0;
  game.state.skills.weapon = 2;
  game.hit(gold.id, 1100);
  assert.ok(gold.tumble > 0);
});

test('table shock launches every pig and freezes movement for 1.5 seconds', () => {
  const game = new GameModel(null, () => .5);
  const before = game.state.pigs.map(p => [p.id, p.x, p.z, p.hp]);
  const events = game.useSkill('shock');
  assert.equal(events.filter(e => e.kind === 'shocked').length, before.length);
  assert.ok(game.state.pigs.every(p => p.stun === 1.5 && p.air === .85));
  game.tick(.1);
  for (let i = 0; i < before.length; i++) {
    const pig = game.state.pigs.find(p => p.id === before[i][0]);
    assert.deepEqual([pig.x, pig.z, pig.hp], before[i].slice(1));
  }
  for (let i = 0; i < 15; i++) game.tick(.1);
  assert.ok(game.state.pigs.every(p => p.stun === 0));
});

test('twelve themes have nine matching covers and three layouts', () => {
  const game = new GameModel(null, () => .5);
  assert.deepEqual(THEMES.map(t => t.id), ['jungle','office','beach','store','nightmarket','subway','carnival','bathhouse','mahjong','gym','hotpot','moon']);
  for (let stage=1; stage<=12; stage++) {
    game.state.stage=stage; game.state.covers=game.makeCovers(stage);
    assert.equal(game.theme.id, THEMES[(stage-1)%12].id);
    assert.deepEqual(game.state.covers.map(c=>c.kind),game.theme.props);
    assert.equal(game.state.covers.length,9);
  }
  assert.equal(COVER_LAYOUTS.length,3);
  assert.ok(COVER_LAYOUTS.every(layout=>layout.length===9));
  const a=new GameModel(null,()=>.02), b=new GameModel(null,()=>.52), c=new GameModel(null,()=>.98);
  assert.notDeepEqual(a.state.covers.map(p=>[p.x,p.z]),b.state.covers.map(p=>[p.x,p.z]));
  assert.notDeepEqual(b.state.covers.map(p=>[p.x,p.z]),c.state.covers.map(p=>[p.x,p.z]));
  assert.ok(game.bill.target>150);
});

test('new table has visible pigs and pigs hiding behind identified covers', () => {
  const game = new GameModel(null, () => .5);
  assert.equal(game.state.pigs.filter(p=>p.status==='running').length,3);
  const hidden=game.state.pigs.filter(p=>p.status==='hiding');
  assert.equal(hidden.length,5);
  assert.equal(game.state.covers.length-hidden.length,4);
  for(const p of hidden){const c=game.state.covers.find(c=>c.id===p.coverId);assert.ok(c);assert.deepEqual([p.x,p.z],[c.x,c.z]);}
});

test('tapping a hiding cover gives scare coins and combo, then pig escapes unharmed for pursuit', () => {
  const game = new GameModel(null, () => .5, 1000);
  const pig=game.state.pigs.find(p=>p.status==='hiding'), cover=game.state.covers.find(c=>c.id===pig.coverId);
  const hp=pig.hp, events=game.flushCover(cover.id,1000,{wallNow:1000});
  assert.equal(game.state.phase,'playing');
  assert.ok(events.some(e=>e.kind==='cover'));
  assert.ok(events.some(e=>e.kind==='flush'&&e.pig.id===pig.id));
  assert.ok(events.some(e=>e.kind==='coins'&&e.amount>=4));
  assert.ok(!events.some(e=>e.kind==='hit'||e.kind==='break'));
  assert.equal(game.state.pigs.find(p=>p.id===pig.id)?.hp,hp);
  assert.equal(game.state.combo,1);
  assert.equal(pig.status,'running'); assert.ok(pig.air>0&&pig.fear>0);
  assert.deepEqual(game.hit(pig.id,1010),[]);
  for(let i=0;i<3;i++)game.tick(.1);
  assert.ok(game.hit(pig.id,1400).some(e=>e.kind==='hit'));
});

test('shock flushes every hidden pig and stuns all for 1.5 seconds', () => {
  const game = new GameModel(null, () => .5);
  const hidden=game.state.pigs.filter(p=>p.status==='hiding').length;
  const ids=game.state.pigs.map(p=>p.id);
  const events=game.useSkill('shock');
  assert.equal(events.filter(e=>e.kind==='flush').length,hidden);
  assert.ok(game.state.pigs.every(p=>p.status==='stunned'&&p.stun===1.5));
  for(let i=0;i<15;i++)game.tick(.1);
  assert.ok(game.state.pigs.filter(p=>ids.includes(p.id)).every(p=>p.status==='running'));
});

test('disguise pig carries its cover on tiny stealth steps and reveals for double cash', () => {
  const game = new GameModel(null, () => .2, 1000);
  game.state.pigs.pop();
  const pig = game.spawn('disguise');
  assert.equal(pig.status,'hiding');
  const cover=game.state.covers.find(c=>c.id===pig.coverId);
  const start=cover.x; cover.sneakClock=2.25;
  game.tick(.1); assert.ok(cover.sneak>0);
  game.tick(.1); assert.notEqual(cover.x,start); assert.equal(pig.x,cover.x);
  const events=game.flushCover(cover.id,1000,{wallNow:1000});
  assert.ok(events.some(e=>e.kind==='flush'&&e.pig.type==='disguise'));
  assert.equal(pig.status,'running'); assert.equal(pig.hp,pig.maxHp);
  for(let i=0;i<3;i++)game.tick(.1);
  game.state.skills.weapon=3;
  const smashed=game.hit(pig.id,1400);
  assert.ok(smashed.some(e=>e.kind==='break'&&e.amount>=PIGS.disguise.reward*2));
});

test('empty cover shakes and may release a themed hand drawn creature', () => {
  const game=new GameModel(null,()=>.1,1000);
  const empty=game.state.covers.find(c=>!game.state.pigs.some(p=>p.status==='hiding'&&p.coverId===c.id));
  const events=game.flushCover(empty.id,1000,{wallNow:1000});
  assert.ok(events.some(e=>e.kind==='cover'));
  assert.ok(events.some(e=>e.kind==='emptyCover'&&e.creature==='frog'));
  assert.ok(empty.shake>0);
  assert.equal(game.state.pigs.length,8);
});

test('fury can one shot a hidden pig, while regular cover taps cannot', () => {
  const game=new GameModel(null,()=>.99,1000);
  const pig=game.state.pigs.find(p=>p.status==='hiding');
  game.state.fury=10;
  const events=game.flushCover(pig.coverId,1000,{wallNow:1000});
  assert.ok(events.some(e=>e.kind==='break'&&e.pig.id===pig.id));
  assert.ok(!game.state.pigs.some(p=>p.id===pig.id));
});

test('ten pig album unlocks once, adds five percent per kind, persists and resets', () => {
  const game=new GameModel(null,()=>.99,1000);
  game.state.skills.weapon=3;
  let now=1000;
  for(const type of Object.keys(PIGS)){
    game.state.stage=PIGS[type].unlockStage||1;
    game.state.pigs=[];
    const pig=game.spawn(type); pig.status='running'; pig.coverId=null;
    let events=[];
    for(let i=0;i<40&&game.state.pigs.some(p=>p.id===pig.id);i++)events.push(...game.hit(pig.id,now+=400,{wallNow:1000}));
    assert.ok(events.some(e=>e.kind==='albumUnlock'&&e.type===type));
    assert.equal(game.state.album.length,Object.keys(PIGS).indexOf(type)+1);
  }
  assert.equal(game.state.album.length,10);
  game.state.fever=0; // Isolate the permanent album bonus from the new temporary Fever.
  const sample={id:999,type:'pink',x:0,z:0};
  const events=[]; assert.equal(game.award(100,events,sample),150);
  assert.equal(events.at(-1).amount,150);
  const restored=new GameModel(game.save(),()=>.5,1000);
  assert.deepEqual(restored.state.album,game.state.album);
  restored.reset(); assert.deepEqual(restored.state.album,[]);
});

test('upgraded hamster pulls a hiding pig out and chases it for a separate hit', () => {
  const game=new GameModel(null,()=>.5,1000);
  game.state.skills.hamster=1; game.startRound(1000);
  game.state.hamsterClock=3;
  const first=game.tick(.1);
  const flushed=first.find(e=>e.kind==='flush'&&e.hamster);
  assert.ok(flushed);
  assert.equal(game.state.hamsterChaseId,flushed.pig.id);
  let follow=[];
  for(let i=0;i<6;i++)follow.push(...game.tick(.1));
  assert.ok(follow.some(e=>e.kind==='hit'&&e.hamster&&e.pig.id===flushed.pig.id));
});


test('unpaid retry never unlocks a bill and preserves earnings wallet, upgrades and album', () => {
  let seed=2467;
  const rng=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const game=new GameModel(null,rng,1000);
  game.startRound(1000);
  game.state.wallet=500;game.state.total=500;game.state.album=['pink','gold'];
  assert.equal(game.upgrade('weapon'),true);
  const wallet=game.state.wallet,skills={...game.state.skills},covers=structuredClone(game.state.covers);
  game.state.earned=game.bill.target-1;game.settle(1000);
  assert.equal(game.state.result.won,false);
  assert.equal(game.nextStage(1000),true);
  assert.equal(game.state.stage,1);assert.equal(game.theme.id,'jungle');
  assert.equal(game.state.stamina,3);assert.equal(game.state.earned,0);
  assert.equal(game.state.wallet,wallet);assert.equal(game.state.total,500);
  assert.deepEqual(game.state.skills,skills);assert.deepEqual(game.state.album,['pink','gold']);
  assert.notDeepEqual(game.state.covers,covers);
  assert.equal(game.startRound(1000),true);assert.equal(game.state.stamina,3,'retry was already charged');
  game.settle(1000);assert.equal(game.nextStage(1000),true);assert.equal(game.state.stage,1);
});

test('exact target unlocks stage two and office only after a paid settlement', () => {
  const game=new GameModel(null,()=>.5,1000);
  game.startRound(1000);game.state.earned=game.bill.target;game.settle(1000);
  assert.equal(game.state.result.won,true);assert.equal(game.nextStage(1000),true);
  assert.equal(game.state.stage,2);assert.equal(game.theme.id,'office');
  assert.deepEqual(game.state.covers.map(c=>c.kind),THEMES[1].props);
  assert.equal(game.state.earned,0);assert.equal(game.state.stamina,4);
  assert.equal(game.nextStage(1000),false,'cannot skip another bill from ready');
});

test('panorama covers have three size tiers and spread through all nine depth regions', () => {
  for(const roll of [.01,.5,.99]){
    const game=new GameModel(null,()=>roll,1000);
    assert.equal(game.state.covers.length,9);
    assert.deepEqual(new Set(game.state.covers.map(c=>c.sizeTier)),new Set(['big','med','small']));
    for(const zone of [-1,0,1]){
      const covers=game.state.covers.filter(c=>(c.x < -1.8?-1:c.x>1.8?1:0)===zone);
      assert.equal(covers.length,3);assert.ok(Math.min(...covers.map(c=>c.z))<-.4);assert.ok(Math.max(...covers.map(c=>c.z))>1.3);
    }
    for(const c of game.state.covers){assert.ok(c.x>=-5.4&&c.x<=5.4);assert.ok(c.z>=-2.35&&c.z<=2.25)}
    for(let i=0;i<9;i++)for(let j=i+1;j<9;j++)assert.ok(Math.hypot(game.state.covers[i].x-game.state.covers[j].x,game.state.covers[i].z-game.state.covers[j].z)>1.25);
    for(const zone of [-1,0,1])assert.ok(game.state.pigs.some(p=>p.status==='hiding'&&(p.x < -1.8?-1:p.x>1.8?1:0)===zone));
    assert.ok(game.state.pigs.some(p=>p.type==='disguise'));assert.ok(game.state.pigs.some(p=>p.type==='gold'));
    assert.equal(game.state.pigs.length,PIG_LIMIT);assert.equal(game.spawn(),null);
  }
});

test('pigs bounce at every expanded world boundary', () => {
  for(const [axis,velocity,limit,direction] of [['x','vx',5.4,1],['x','vx',-5.4,-1],['z','vz',2.25,1],['z','vz',-2.35,-1]]){
    const game=new GameModel(null,()=>.5,1000),pig=game.state.pigs[0];
    pig.x=0;pig.z=0;pig.vx=0;pig.vz=0;pig[axis]=limit;pig[velocity]=direction;
    game.tick(.1);assert.equal(pig[axis],limit);assert.equal(Math.sign(pig[velocity]),-direction);
  }
  assert.deepEqual(WORLD_BOUNDS,{minX:-5.4,maxX:5.4,minZ:-2.35,maxZ:2.25});
});

test('V5 save migrates to nine panorama covers without losing wallet, skills, album or stamina', () => {
  const game=new GameModel(null,()=>.5,1000);game.state.wallet=987;game.state.skills.time=2;game.state.album=['disguise','gold'];
  game.startRound(1000);const old=JSON.parse(game.save());old.version=5;old.state.covers=old.state.covers.slice(0,7).map(({sizeTier,...c})=>c);
  const copy=new GameModel(old,()=>.2,1000);
  assert.equal(copy.state.wallet,987);assert.equal(copy.state.skills.time,2);assert.deepEqual(copy.state.album,['disguise','gold']);
  assert.equal(copy.state.stamina,4);assert.equal(copy.state.covers.length,9);assert.equal(JSON.parse(copy.save()).version,8);
  for(const pig of copy.state.pigs.filter(p=>p.status==='hiding')){const cover=copy.state.covers.find(c=>c.id===pig.coverId);assert.deepEqual([pig.x,pig.z],[cover.x,cover.z])}
  const again=new GameModel(copy.save(),()=>.8,1000);assert.deepEqual(again.state.covers,copy.state.covers);
});
