import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel } from '../src/model.js';
import { FURNITURE } from '../src/config.js';
import { GameAudio, SFX_KINDS } from '../src/audio.js';

const now=1000, model=()=>{const g=new GameModel(null,()=>.5,now);g.state.maxStage=2;g.markHomeVisited();return g;};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

test('care defaults include an immediately scoopable poop and independent per-save state',()=>{
  const g=model(),c=g.state.home.care;
  assert.deepEqual(c,{clean:78,hunger:72,poops:[{id:1,x:148,y:356}],nextPoopId:2,lastCareAt:now,poopClock:0,fedCount:0,bathCount:0,scoopCount:0});
  assert.equal(g.isHomeHappy,false);assert.equal(g.homeCareMultiplier,1);assert.equal(g.homeAttention,true);
  c.poops.pop();assert.equal(model().state.home.care.poops.length,1);
});

test('clean, full residents activate x1.3 immediately after scooping, on top of furniture bonds',()=>{
  const g=model();g.state.home.nest[0]=2;g.state.home.ownedItems=FURNITURE.filter(f=>f.themeId==='forest').map(f=>f.id);
  g.state.home.equipped.bed='forest-bed';const rate=g.homeRatePerMinute;
  g.scoopPoop(null,now);assert.equal(g.isHomeHappy,true);assert.equal(g.homeCareMultiplier,1.3);near(g.homeRatePerMinute,rate*1.3);
  g.state.home.care.hunger=59.99;assert.equal(g.homeCareMultiplier,1);near(g.homeRatePerMinute,rate);
  g.state.home.care.hunger=60;g.state.home.care.clean=60;assert.equal(g.homeCareMultiplier,1.3);
  g.state.home.care.clean=59.99;assert.equal(g.homeCareMultiplier,1);
});

test('scoop removes a specified ID, caps cleanliness and grants exactly 15 to wallet and total',()=>{
  const g=model(),c=g.state.home.care;g.addHomePoop();c.clean=98;
  const p={...c.poops[1]},res=g.scoopPoop(p.id,now);
  assert.deepEqual(res,{ok:true,...p,reward:15,remaining:1,clean:100,happy:false});
  assert.deepEqual(c.poops,[{id:1,x:148,y:356}]);assert.equal(c.scoopCount,1);assert.equal(g.state.wallet,15);assert.equal(g.state.total,15);
  g.scoopPoop(null,now);assert.equal(c.poops.length,0);assert.equal(g.state.wallet,30);assert.equal(c.scoopCount,2);
});

test('empty floor and stale poop IDs cannot change cleanliness, counters or rewards',()=>{
  const g=model(),saved=g.save();assert.equal(g.scoopPoop(999,now).ok,false);assert.equal(g.save(),saved);
  g.scoopPoop(null,now);const after=g.save();
  assert.deepEqual(g.scoopPoop(null,now),{ok:false,reward:0,remaining:0,clean:88,happy:true});assert.equal(g.save(),after);
});

test('bath restores 34 by default and tips only when crossing full from below 95',()=>{
  const g=model(),c=g.state.home.care;
  assert.deepEqual(g.batheResidents(undefined,now),{ok:true,before:78,clean:100,sparkling:true,reward:10,happy:false});
  for(let i=0;i<20;i++)assert.equal(g.batheResidents(24,now).reward,0);
  assert.equal(g.state.wallet,10);assert.equal(g.state.total,10);assert.equal(c.bathCount,21);
  for(const [before,reward] of [[94,10],[95,0],[99,0],[0,0]]){c.clean=before;assert.equal(g.batheResidents(24,now).reward,reward);}
});

test('bath accepts incremental scrubbing and rejects negative or non-finite amounts',()=>{
  const g=model(),c=g.state.home.care;c.clean=30;
  assert.equal(g.batheResidents(24,now).clean,54);assert.equal(g.batheResidents(24,now).clean,78);assert.equal(g.batheResidents(24,now).clean,100);
  c.clean=20;for(const amount of [-50,NaN,Infinity,-Infinity,'34'])assert.equal(g.batheResidents(amount,now).clean,20);
});

test('food restores 28, rotates snack IDs, and full bellies give no repeated gifts',()=>{
  const g=model(),c=g.state.home.care;
  assert.deepEqual(g.feedResidents(undefined,now),{ok:true,snackId:'apple',before:72,hunger:100,full:true,reward:8,happy:false});
  for(const kind of ['apple','melon','tea']){const res=g.feedResidents(kind,now);assert.equal(res.snackId,kind);assert.equal(res.reward,0);}
  assert.equal(g.state.wallet,8);assert.equal(g.state.total,8);assert.equal(c.fedCount,4);
  c.hunger=94;assert.equal(g.feedResidents('melon',now).reward,8);c.hunger=95;assert.equal(g.feedResidents('tea',now).reward,0);
  c.hunger=0;assert.equal(g.feedResidents('unknown',now).snackId,'apple');assert.equal(c.hunger,28);
});

test('care decays at the specified per-minute rates and produces a poop after 300 seconds',()=>{
  const g=model(),c=g.state.home.care;g.accrueHome(now+299_000);
  near(c.clean,78-299/60*1);near(c.hunger,72-299/60*.8);assert.equal(c.poops.length,1);near(c.poopClock,299);
  g.accrueHome(now+300_000);assert.equal(c.poops.length,2);near(c.poopClock,0);assert.equal(c.lastCareAt,now+300_000);
  const clean=c.clean;g.accrueHome(now+600_000);near(c.clean,clean-5*1.4);assert.equal(c.poops.length,3);
});

test('offline care caps decay at eight hours, production at 600 seconds and floor at three',()=>{
  const g=model(),c=g.state.home.care;c.clean=100;c.hunger=100;c.poops=[];
  g.accrueHome(now+99_000_000);near(c.clean,0);near(c.hunger,0);assert.equal(c.poops.length,2);near(c.poopClock,0);
  const saved=g.save();for(const time of [NaN,Infinity,now,now+99_000_000])g.accrueHome(time);assert.equal(g.save(),saved);
  g.accrueHome(now+199_000_000);assert.equal(c.clean,0);assert.equal(c.hunger,0);assert.equal(c.poops.length,3);
});

test('care continues when the rent bank is full or the room earns no rent',()=>{
  for(const full of [false,true]){const g=model(),c=g.state.home.care;if(full){g.state.home.bankSeconds=28800;g.state.home.nest[0]=1;}
    g.accrueHome(now+600_000);assert.ok(c.clean<78);assert.ok(c.hunger<72);assert.equal(c.poops.length,3);
  }
});

test('generated poops stay on safe floor, separated by 36, uniquely numbered, with no gameplay RNG use',()=>{
  const g=model(),c=g.state.home.care;g.rng=()=>assert.fail('care must not consume gameplay RNG');
  let last=1;for(let i=0;i<100;i++){
    while(c.poops.length<3){const p=g.addHomePoop();assert.ok(p);assert.ok(p.id>last);last=p.id;}
    for(const p of c.poops){assert.ok(p.x>=92&&p.x<=282&&p.y>=296&&p.y<=396);assert.ok(c.poops.every(q=>p===q||Math.hypot(p.x-q.x,p.y-q.y)>=36));}
    assert.equal(g.addHomePoop(),null);g.scoopPoop(null,now);
  }
});

test('full floor consumes production intervals, so scooping does not release a poop backlog',()=>{
  const g=model(),c=g.state.home.care;g.accrueHome(now+600_000);assert.equal(c.poops.length,3);near(c.poopClock,0);
  g.scoopPoop(null,now+600_000);g.accrueHome(now+899_000);assert.equal(c.poops.length,2);
  g.accrueHome(now+900_000);assert.equal(c.poops.length,3);
});

test('each care action first accrues elapsed time and pending poop production',()=>{
  for(const action of [g=>g.scoopPoop(null,now+305_000),g=>g.batheResidents(24,now+305_000),g=>g.feedResidents('tea',now+305_000)]){
    const g=model();action(g);const c=g.state.home.care;assert.equal(c.lastCareAt,now+305_000);assert.equal(c.poopClock,5);assert.ok(c.poops.length>=1);assert.ok(c.hunger<=100);
  }
});

test('settlement leaves life traces and adds a poop every 3-4 rounds, capped at three poops and zero stats',()=>{
  const g=model(),c=g.state.home.care;g.settle(now);assert.equal(c.clean,72);assert.equal(c.hunger,64);assert.equal(c.poops.length,1);assert.equal(c.poopClock,90);
  const saved=g.save();g.settle(now);assert.equal(g.save(),saved);
  g.state.phase='playing';g.settle(now);assert.equal(c.poops.length,1);assert.equal(c.poopClock,180);
  g.state.phase='playing';g.settle(now);assert.equal(c.poops.length,1);assert.equal(c.poopClock,270);
  g.state.phase='playing';c.clean=2;c.hunger=3;g.settle(now);assert.equal(c.clean,0);assert.equal(c.hunger,0);assert.equal(c.poops.length,2);assert.equal(c.poopClock,60);
});

test('care needs drive home attention even without affordable items, merges or bank balance',()=>{
  const g=model(),c=g.state.home.care;c.poops=[];g.state.home.parcel.ready=false;assert.equal(g.homeAttention,false);
  c.clean=49;assert.equal(g.homeAttention,true);c.clean=50;assert.equal(g.homeAttention,false);
  c.hunger=49;assert.equal(g.homeAttention,true);c.hunger=50;assert.equal(g.homeAttention,false);
});

test('save/load preserves care, monotonic IDs, counters, bank and care reward currency',()=>{
  const g=model();g.scoopPoop(null,now);g.feedResidents('tea',now);g.batheResidents(34,now);g.addHomePoop();
  const loaded=new GameModel(g.save(),()=>.5,now);assert.deepEqual(loaded.state.home,g.state.home);assert.equal(loaded.state.wallet,g.state.wallet);assert.equal(loaded.state.total,g.state.total);
  assert.ok(loaded.addHomePoop().id>g.state.home.care.poops.at(-1).id);
});

test('all supported legacy save versions get the default care without changing their default rate',()=>{
  for(const version of [1,2,3,5,6,7,7.5,7.6,8]){const g=model(),raw=JSON.parse(g.save());raw.version=version;delete raw.state.home.care;raw.state.home.nest[0]=1;
    const loaded=new GameModel(raw,()=>.5,now);assert.deepEqual(loaded.state.home.care,model().state.home.care);assert.equal(loaded.homeCareMultiplier,1);assert.equal(loaded.homeRatePerMinute,6);
  }
});

test('care deserialization sanitizes NaN, infinities, counters, timestamps, IDs and unsafe poop geometry',()=>{
  const g=model(),raw={care:{clean:Infinity,hunger:-99,poops:[null,{id:0,x:120,y:330},{id:4,x:-999,y:999},{id:4,x:250,y:310},{id:5,x:94,y:395},{id:6,x:NaN,y:320},{id:7,x:280,y:300},{id:8,x:200,y:350}],nextPoopId:-5,lastCareAt:Infinity,poopClock:Infinity,fedCount:NaN,bathCount:-1,scoopCount:1e20}};
  const c=g.sanitizeHome(raw,now).care;assert.equal(c.clean,78);assert.equal(c.hunger,0);assert.equal(c.lastCareAt,now);assert.equal(c.poopClock,0);
  assert.equal(c.fedCount,0);assert.equal(c.bathCount,0);assert.equal(c.scoopCount,1e9);assert.equal(c.poops.length,3);assert.equal(c.nextPoopId,9);
  assert.deepEqual(c.poops[0],{id:4,x:92,y:396});assert.equal(new Set(c.poops.map(p=>p.id)).size,3);
  const bad=g.sanitizeHome({care:{clean:NaN,hunger:undefined,poops:'bad',nextPoopId:NaN,lastCareAt:-1,poopClock:-5}},now).care;
  assert.equal(bad.clean,78);assert.equal(bad.hunger,72);assert.deepEqual(bad.poops,model().state.home.care.poops);assert.equal(bad.lastCareAt,0);assert.equal(bad.poopClock,0);
});

test('care load clamps future clocks and fractional IDs without losing a valid empty floor',()=>{
  const c=model().sanitizeHome({care:{clean:101,hunger:120,poops:[],nextPoopId:8.9,lastCareAt:now+5000,poopClock:999,fedCount:2.8}},now).care;
  assert.equal(c.clean,100);assert.equal(c.hunger,100);assert.deepEqual(c.poops,[]);assert.equal(c.nextPoopId,8);assert.equal(c.lastCareAt,now);assert.ok(c.poopClock>=0&&c.poopClock<300);assert.equal(c.fedCount,2);
});

test('new care ASMR works without audio support and has distinct local synthesis',()=>{
  const a=new GameAudio({host:{},doc:null}),tones=[],noises=[];
  for(const kind of ['bubble','scoop','eat']){assert.ok(SFX_KINDS.includes(kind));assert.doesNotThrow(()=>a.play(kind));}
  a.tone=(...args)=>tones.push(args);a.noise=(...args)=>noises.push(args);
  a.play('bubble');assert.equal(tones[0][0],420);assert.equal(tones[0][5],820);assert.ok(noises.length>0);
  tones.length=0;noises.length=0;a.play('scoop');assert.equal(tones.length,2);assert.ok(tones[1][4]>tones[0][4]);assert.equal(noises[0][4],'highpass');
  tones.length=0;noises.length=0;a.play('eat');assert.equal(noises.length,2);assert.equal(noises[0][4],'bandpass');assert.ok(noises[1][3]>noises[0][3]);assert.equal(tones[0][2],'triangle');
});
