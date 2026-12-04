import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, HOME_CAP_SECONDS } from '../src/model.js';
import { FURNITURE, HOME_THEMES, HOME_SLOTS, LEGACY_FURNITURE, MERGE_PIGS, SCRATCH_REWARDS } from '../src/config.js';
import { rainHits } from '../src/eventView.js';
const close = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);
const game = (rng=()=>.5) => new GameModel(null,rng,1000);

for (const [i,spec] of SCRATCH_REWARDS.entries()) test(`scratch awards ${spec.id} once and persists its unrevealed prize`,()=>{
  const g=game();g.startRound(1000);g.state.staminaUpdatedAt=Date.now();g.rng=()=>i/4+.01;
  assert.equal(g.startEvent('scratch')[0].type,'scratch');const time=g.state.time;
  g.tick(.1);assert.equal(g.state.time,time);assert.deepEqual(g.hit(g.state.pigs[0].id),[]);
  const restored=new GameModel(g.save(),()=>.99,Date.now());assert.equal(restored.state.events.active.reward,spec.id);
  const wallet=restored.state.wallet,stamina=restored.state.stamina;
  const events=restored.revealScratch();assert.equal(events[0].reward,spec.id);
  if(spec.id==='coins')assert.equal(restored.state.wallet-wallet,188);
  if(spec.id==='fury')assert.equal(restored.state.fury,10);
  if(spec.id==='stamina')assert.equal(restored.state.stamina,Math.min(5,stamina+1));
  if(spec.id==='baby')assert.deepEqual(restored.state.home.nest,[1,0,0,0,0,0,0,0]);
  const snapshot=restored.save();assert.deepEqual(restored.revealScratch(),[]);assert.equal(restored.save(),snapshot);
});

test('scratch stamina respects 5/5 cap and baby prize pays exact subsidy for a full nest',()=>{
  const g=game();g.startRound(1000);g.rng=()=>.51;g.state.stamina=5;g.startEvent('scratch');g.revealScratch();assert.equal(g.state.stamina,5);
  const full=game();full.startRound(1000);full.state.home.nest.fill(1);full.state.album=['pink','gold'];full.rng=()=>.99;full.startEvent('scratch');full.revealScratch();assert.equal(full.state.wallet,60);assert.equal(full.state.home.nest.length,8);
});

test('money rain creates 12–16 cash and 2–3 fake bombs, cash awards exact amount once',()=>{
  for(const roll of [0,.5,.999]){
    const g=game(()=>roll);g.startRound(1000);g.startEvent('moneyRain');const rain=g.state.events.active;
    assert.ok(rain.items.filter(i=>!i.bomb).length>=12&&rain.items.filter(i=>!i.bomb).length<=16);
    assert.ok([2,3].includes(rain.items.filter(i=>i.bomb).length));
    rain.elapsed=1;g.state.album=['gold','pink'];g.state.home.nest.fill(5);
    const cash=rain.items.find(i=>!i.bomb&&i.delay===0),wallet=g.state.wallet,earned=g.state.earned;
    assert.ok(cash.amount>=18&&cash.amount<=35);assert.equal(g.collectRain(cash.id)[0].kind,'rainCash');
    assert.equal(g.state.wallet-wallet,cash.amount);assert.equal(g.state.earned-earned,cash.amount);assert.deepEqual(g.collectRain(cash.id),[]);
  }
});

test('fake bomb only removes one rain second, never any wallet, bill earnings or stamina',()=>{
  const g=game();g.startRound(1000);g.state.wallet=541;g.state.earned=120;g.startEvent('moneyRain');const rain=g.state.events.active;rain.elapsed=1;
  const bomb=rain.items.find(i=>i.bomb);assert.equal(g.collectRain(bomb.id)[0].kind,'rainBomb');assert.equal(rain.remaining,4);
  assert.equal(g.state.wallet,541);assert.equal(g.state.earned,120);assert.equal(g.state.stamina,4);assert.deepEqual(g.collectRain(bomb.id),[]);
  const time=g.state.time;for(let i=0;i<40;i++)g.tick(.1);assert.equal(g.state.events.active,null);assert.equal(g.state.time,time);
  g.tick(.1);assert.ok(g.state.time<time);
});

test('rain swipe detects fast segments and excludes unreleased, missed and collected items',()=>{
  const cash={id:1,x:.5,delay:0,speed:.3,amount:20,collected:false},rain={elapsed:1,items:[cash,{...cash,id:2,delay:3},{...cash,id:3,collected:true}]};
  assert.deepEqual(rainHits(rain,{x:0,y:103.4},{x:360,y:103.4},360,470).map(i=>i.id),[1]);
  assert.deepEqual(rainHits(rain,{x:0,y:300},{x:360,y:300},360,470),[]);
});

test('midpoint and rare break triggers stay unique, exclusive, bounded and reset per round',()=>{
  const g=game(()=>.1);g.startRound(1000);g.state.time=12.51;
  assert.ok(g.tick(.1).some(e=>e.kind==='eventStart'));assert.equal(g.state.events.active.type,'scratch');
  assert.deepEqual(g.startEvent('moneyRain'),[]);g.revealScratch();assert.deepEqual(g.startEvent('scratch'),[]);
  assert.ok(g.startEvent('moneyRain').length);g.state.events.active.remaining=.01;g.tick(.1);
  assert.equal(g.state.events.used.length,2);assert.deepEqual(g.startEvent('scratch'),[]);
  g.settle(1000);g.nextStage(1000);assert.deepEqual(g.state.events.used,[]);
  const rare=game(()=>.1);rare.startRound(1000);rare.state.pigs=[];const pig=rare.spawn('gold');const events=[];rare.destroy(pig,events,0);assert.ok(events.some(e=>e.kind==='eventStart'));
});

test('one occasional baby spawns alive and remains inside panorama and eight-pig cap',()=>{
  const g=game();g.startRound(1000);g.state.time=19.01;
  assert.ok(g.tick(.1).some(e=>e.kind==='babySpawn'));assert.equal(g.state.pigs.length,8);
  const baby=g.state.pigs.find(p=>p.type==='baby');assert.equal(baby.status,'running');const before=baby.x;g.tick(.1);assert.notEqual(baby.x,before);assert.ok(Number.isFinite(baby.z));
  for(let i=0;i<10;i++)g.tick(.1);assert.equal(g.state.pigs.filter(p=>p.type==='baby').length,1);
});

test('tapping baby captures alive into eight slots without break or smashing album changes',()=>{
  const g=game();g.state.pigs=[];const baby=g.spawn('baby');const events=g.hit(baby.id,1000,{wallNow:1000});
  assert.ok(events.some(e=>e.kind==='capture'));assert.ok(!events.some(e=>e.kind==='hit'||e.kind==='break'));
  assert.ok(!g.state.pigs.some(p=>p.id===baby.id));assert.deepEqual(g.state.home.nest,[1,0,0,0,0,0,0,0]);assert.deepEqual(g.state.album,[]);assert.equal(g.state.stamina,4);
  assert.deepEqual(g.captureBaby(baby.id),[]);
});

test('full nest converts capture to exact ¥60 subsidy and blast preserves babies alive',()=>{
  const g=game();g.startRound(1000);g.state.pigs=[];g.state.home.nest.fill(1);g.state.album=['pink','gold'];const baby=g.spawn('baby');
  const events=g.captureBaby(baby.id,1000);assert.ok(events.some(e=>e.kind==='nurseryFull'));assert.equal(g.state.wallet,60);assert.equal(g.state.home.nest.length,8);
  g.state.pigs=[];g.state.home.nest.fill(0);g.spawn('baby');g.state.charge=100;
  const blast=g.useSkill('blast');assert.ok(blast.some(e=>e.kind==='capture'));assert.ok(!blast.some(e=>e.kind==='break'));assert.equal(g.state.home.nest[0],1);
});

test('all eight merge tiers pay specified rates, same-level merges upgrade one slot and free one',()=>{
  assert.deepEqual(MERGE_PIGS.map(p=>p.ratePerMinute),[6,16,42,100,220,480,1050,2400]);
  for(let lv=1;lv<8;lv++){
    const g=game();g.state.home.nest=[lv,lv,0,0,0,0,0,0];
    const events=g.mergePigs(0,1,1000);assert.equal(events[0].level,lv+1);assert.deepEqual(g.state.home.nest,[0,lv+1,0,0,0,0,0,0]);assert.equal(g.state.home.highestLevel,lv+1);
    assert.equal(g.nestRatePerMinute,MERGE_PIGS[lv].ratePerMinute);assert.ok(g.homeBonus>0&&g.homeBonus<=.35);
  }
});

test('different-level, empty, same slot, invalid slot and capped Lv.8 merges are refused without mutation',()=>{
  const g=game();g.state.home.nest=[1,2,8,8,0,0,0,0];
  for(const pair of [[0,1],[4,5],[0,0],[2,3],[-1,0],[1,6],[NaN,1],[1.5,1]]){const saved=g.save();assert.deepEqual(g.mergePigs(...pair,1000),[]);assert.equal(g.save(),saved);}
});

test('adoption cost slowly increases, insufficient funds/full nest never charge money',()=>{
  const g=game();g.state.wallet=1000;const cost=g.adoptionCost;assert.equal(cost,80);assert.equal(g.adoptBaby(1000)[0].kind,'adopt');assert.equal(g.state.wallet,920);assert.equal(g.adoptionCost,102);
  g.state.wallet=0;assert.deepEqual(g.adoptBaby(1000),[]);assert.equal(g.state.home.adopted,1);
  g.state.wallet=1000;g.state.home.nest.fill(1);assert.deepEqual(g.adoptBaby(1000),[]);assert.equal(g.state.wallet,1000);
});

test('furniture purchases settle minute income before installing and never charge twice',()=>{
  const g=game();g.state.wallet=10000;g.state.home.nest[0]=1;
  assert.equal(g.buyFurniture('forest-bed',61000),true);assert.equal(g.state.wallet,9000);assert.equal(g.state.home.bank,6);assert.equal(g.homeRatePerMinute,9);
  assert.equal(g.accrueHome(121000),15);assert.equal(g.buyFurniture('forest-bed',121000),false);assert.equal(g.buyFurniture('unknown',121000),false);
  for(const f of FURNITURE.slice(0,6).filter(f=>f.slot!=='bed'))assert.equal(g.buyFurniture(f.id,121000),true);
  assert.equal(g.state.home.ownedItems.length,6);assert.equal(g.homeRatePerMinute,42);
  const poor=game();assert.equal(poor.buyFurniture('forest-bed',1000),false);assert.equal(poor.state.wallet,0);
});

test('merge settles the prior minute rate and combined online/offline rent caps at two hours',()=>{
  const g=game();g.state.home.nest=[1,1,0,0,0,0,0,0];g.mergePigs(0,1,61000);assert.equal(g.state.home.bank,12);
  assert.equal(g.accrueHome(121000),28);assert.equal(g.accrueHome(121000),28);assert.equal(g.accrueHome(1000),28);
  g.accrueHome(1000+3*3600000);assert.equal(g.state.home.bankSeconds,HOME_CAP_SECONDS);const full=g.state.home.bank;
  g.accrueHome(1000+5*3600000);assert.equal(g.state.home.bank,full);
  const copy=new GameModel(g.save(),()=>.5,1000+10*3600000);assert.equal(copy.state.home.bank,full);
});

test('regular/double idle claims clear bank and cannot replay or advance current bill progress',()=>{
  for(const multiplier of [1,2]){
    const g=game();g.state.home.nest[0]=1;g.accrueHome(61000);const earned=g.state.earned;
    assert.equal(g.claimHome(multiplier,61000),6*multiplier);assert.equal(g.state.wallet,6*multiplier);assert.equal(g.state.total,6*multiplier);assert.equal(g.state.earned,earned);
    assert.equal(g.claimHome(multiplier,61000),0);assert.equal(g.state.home.bankSeconds,0);assert.equal(g.claimHome(3,61000),0);
    assert.equal(g.accrueHome(121000),6);
  }
});

for(const version of [5,6])test(`V${version} migration preserves wallet, skills, album, stamina and challenge; V7 is durable and resettable`,()=>{
  const g=game();g.startRound(1000);Object.assign(g.state,{wallet:987,total:1123,album:['pink','gold']});g.state.skills.hamster=3;
  const raw=JSON.parse(g.save());raw.version=version;delete raw.state.home;delete raw.state.events;
  const copy=new GameModel(raw,()=>.5,1000);for(const key of ['wallet','total','album','skills','stamina','staminaUpdatedAt','phase','roundPaid'])assert.deepEqual(copy.state[key],g.state[key]);
  assert.equal(copy.state.home.lastAccrualAt,1000);assert.equal(copy.state.home.bank,0);assert.equal(JSON.parse(copy.save()).version,8);
  copy.state.wallet=2000;copy.receiveBaby(1000);copy.buyFurniture('forest-bed',1000);copy.accrueHome(11000);
  const restored=new GameModel(copy.save(),()=>.5,21000);close(restored.state.home.bank,180/60);assert.deepEqual(restored.state.home.nest,[1,0,0,0,0,0,0,0]);assert.deepEqual(restored.state.home.ownedItems,['forest-bed']);
  restored.reset();assert.equal(restored.state.wallet,0);assert.equal(restored.state.home.bank,0);assert.equal(restored.homeRatePerMinute,0);assert.deepEqual(restored.state.home.nest,[0,0,0,0,0,0,0,0]);assert.deepEqual(restored.state.home.ownedItems,[]);assert.deepEqual(restored.state.events.used,[]);
});

test('malformed V7 home state is sanitized and future timestamps cannot mint phantom offline earnings',()=>{
  const g=game(),raw=JSON.parse(g.save());raw.version=7;raw.state.home={nest:[9,-2,NaN,2,1,5,5],furniture:['bed','bed','bogus'],bank:Infinity,bankSeconds:999999,lastAccrualAt:999999,highestLevel:99};
  const restored=new GameModel(raw,()=>.5,1000);assert.deepEqual(restored.state.home.nest,[8,0,0,2,1,5,5,0]);assert.deepEqual(restored.state.home.ownedItems,['forest-bed']);assert.equal(restored.state.home.bank,0);assert.equal(restored.state.home.lastAccrualAt,1000);assert.equal(restored.state.home.highestLevel,8);
});


test('V7.6 catalog has exactly six themes, six unique slots per theme and the specified economy',()=>{
  assert.equal(FURNITURE.length,36);assert.equal(new Set(FURNITURE.map(f=>f.id)).size,36);assert.equal(HOME_THEMES.length,6);
  const prices=[[450,650,1000,1400,2000,2800],[3200,4600,6600,9400,12600,16800],[30000,45000,66000,92000,120000,165000],[220000,440000,660000,880000,1100000,1320000],[1200000,2400000,3600000,4800000,6000000,7200000],[8000000,16000000,24000000,32000000,40000000,48000000]];
  const rates=[[1,2,3,4,5,7],[4,5,7,9,12,16],[28,38,50,66,86,115],[90,180,270,360,450,540],[450,900,1350,1800,2250,2700],[2400,4800,7200,9600,12000,14400]];
  HOME_THEMES.forEach((theme,i)=>{const items=FURNITURE.filter(f=>f.themeId===theme.id);assert.deepEqual(items.map(f=>f.slot),HOME_SLOTS);assert.deepEqual(items.map(f=>f.price),prices[i]);assert.deepEqual(items.map(f=>f.ratePerMinute),rates[i]);assert.ok(items.every(f=>f.name&&f.note));});
  const g=game();assert.deepEqual(Object.values(g.state.home.equipped),Array(6).fill(null));assert.deepEqual(g.setProgress('unknown'),{owned:0,total:0,complete:false});
});

test('mixed-theme loadouts pay only equipped minute rates, with free switching and durable ownership',()=>{
  const g=game();g.state.stage=5;g.state.wallet=1e6;g.receiveBaby(1000);
  assert.equal(g.buyFurniture('forest-wall',61000),true);assert.equal(g.state.home.bank,6);assert.equal(g.homeRatePerMinute,7);
  assert.equal(g.buyFurniture('cat-floor',121000),true);assert.equal(g.state.home.bank,13);assert.equal(g.homeRatePerMinute,12);
  assert.equal(g.buyFurniture('mansion-major',181000),true);assert.equal(g.state.home.bank,25);assert.equal(g.homeRatePerMinute,127);
  assert.equal(g.buyFurniture('cat-wall',241000),true);assert.equal(g.state.home.bank,152);assert.equal(g.homeRatePerMinute,130);
  const wallet=g.state.wallet;assert.equal(g.equipFurniture('forest-wall',301000),true);assert.equal(g.state.home.bank,282);assert.equal(g.homeRatePerMinute,127);assert.equal(g.state.wallet,wallet);
  assert.deepEqual(g.state.home.equipped,{wall:'forest-wall',floor:'cat-floor',bed:null,decor:null,lamp:null,major:'mansion-major'});
  assert.equal(g.state.home.ownedItems.length,4);
  for(const id of ['unknown','forest-bed']){const saved=g.save();assert.equal(g.equipFurniture(id,361000),false);assert.equal(g.save(),saved);}
  assert.equal(g.buyFurniture('forest-wall',361000),false);
  const restored=new GameModel(g.save(),()=>.5,301000);assert.deepEqual(restored.state.home,g.state.home);
});

for(const [index,theme] of HOME_THEMES.entries())test(`${theme.name} bond unlocks at 6/6 ownership and updates both idle rent and real pig payouts`,()=>{
  const g=game();g.state.wallet=1e9;g.state.stage=theme.unlockStage;const items=FURNITURE.filter(f=>f.themeId===theme.id);
  for(const item of items.slice(0,5))g.buyFurniture(item.id,1000);
  assert.deepEqual(g.setProgress(theme.id),{owned:5,total:6,complete:false});assert.equal(g.homeRentMultiplier,1);assert.equal(g.homeSetBonus,0);
  const priorRate=g.homeRatePerMinute;g.buyFurniture(items[5].id,11000);close(g.state.home.bank,priorRate/6);
  assert.deepEqual(g.setProgress(theme.id),{owned:6,total:6,complete:true});assert.equal(g.homeRentMultiplier,[1.5,1.8,2.2,1.45,1.55,1.7][index]);assert.equal(g.homeSetBonus,[0,.15,.3,.12,.15,.18][index]);
  assert.equal(g.homeRatePerMinute,[33,95.4,842.6,2740.5,14647.5,85680][index]);close(g.accrueHome(21000),(priorRate+g.homeRatePerMinute)/6);
  const events=[],wallet=g.state.wallet;assert.equal(g.award(100,events,{type:'pink'}),[100,115,130,112,115,118][index]);assert.equal(g.state.wallet-wallet,[100,115,130,112,115,118][index]);
  const cashWallet=g.state.wallet;g.award(100,[]);assert.equal(g.state.wallet-cashWallet,100,'non-pig prizes stay exact');
});

test('multiple owned bonds multiply rent and add smash bonuses even with a cross-theme loadout',()=>{
  const g=game();g.state.wallet=1e6;g.state.stage=5;for(const f of FURNITURE.slice(0,18))assert.equal(g.buyFurniture(f.id,1000),true);
  assert.ok(Math.abs(g.homeRentMultiplier-5.94)<1e-9);assert.ok(Math.abs(g.homeSetBonus-.45)<1e-9);assert.equal(g.homeRatePerMinute,2275.02);
  g.equipFurniture('forest-wall',1000);g.equipFurniture('cat-floor',1000);g.equipFurniture('forest-bed',1000);
  const base=1+5+3+66+86+115;assert.equal(g.homeRatePerMinute,Number((base*5.94).toFixed(6)));assert.ok(HOME_THEMES.slice(0,3).every(t=>g.setProgress(t.id).complete));
  const earned=g.state.earned;assert.equal(g.award(100,[],{type:'gold'}),145);assert.equal(g.state.earned-earned,145);
  const copy=new GameModel(g.save(),()=>.5,1000);assert.equal(copy.homeRatePerMinute,g.homeRatePerMinute);assert.equal(copy.homeBonus,g.homeBonus);
});

test('all six V7 IDs migrate without losing ownership, money or pigs and applying new minute rates',()=>{
  const original=game();original.startRound(1000);original.state.wallet=9876;original.state.skills.hamster=3;original.state.album=['pink','gold'];
  const raw=JSON.parse(original.save());raw.version=7;raw.state.home={nest:[1,0,0,0,0,0],adopted:7,furniture:Object.keys(LEGACY_FURNITURE),bank:123,bankSeconds:10,lastAccrualAt:1000,highestLevel:1};
  const g=new GameModel(raw,()=>.5,11000);for(const key of ['wallet','skills','album','phase','earned','pigs','stamina'])assert.deepEqual(g.state[key],original.state[key]);
  assert.deepEqual(g.state.home.ownedItems,Object.values(LEGACY_FURNITURE).map(f=>f.id));assert.equal(g.state.home.adopted,7);
  assert.deepEqual(g.state.home.equipped,{wall:null,floor:null,bed:'forest-bed',decor:'forest-decor',lamp:'forest-lamp',major:'cat-major'});
  close(g.state.home.bank,123+34/6);assert.equal(g.state.home.bankSeconds,20);assert.equal(g.homeRatePerMinute,34);
  const copy=new GameModel(g.save(),()=>.5,11000);assert.deepEqual(copy.state.home,g.state.home);close(copy.accrueHome(21000),123+34/3);
  assert.equal(copy.equipFurniture('mansion-major',21000),true);assert.equal(copy.homeRatePerMinute,133);assert.equal(copy.equipFurniture('forest-major',21000),true);assert.equal(copy.homeRatePerMinute,25);
  close(copy.state.home.bank,123+34/3,'changing away from an expensive piece cannot erase saved money');
  const again=new GameModel(copy.save(),()=>.5,21000);close(again.state.home.bank,123+34/3);assert.equal(JSON.parse(again.save()).version,8);
});

test('V7 migration respects the old two-hour cap and migrates each old item independently',()=>{
  for(const [id,item] of Object.entries(LEGACY_FURNITURE)){
    const raw=JSON.parse(game().save());raw.version=7;raw.state.home={furniture:[id,id,'bogus','__proto__'],nest:[],bank:77,bankSeconds:7199,lastAccrualAt:1000};
    const copy=new GameModel(raw,()=>.5,21000);assert.deepEqual(copy.state.home.ownedItems,[item.id]);const spec=FURNITURE.find(f=>f.id===item.id);assert.equal(copy.state.home.equipped[spec.slot],item.id);
    assert.equal(copy.state.home.bank,77+spec.ratePerMinute/60);assert.equal(copy.state.home.bankSeconds,7200);assert.equal(copy.accrueHome(31000),77+spec.ratePerMinute/60);
  }
});

test('V7.5 sanitizes inventory and invalid loadouts while preserving already-earned savings at zero rate',()=>{
  const raw=JSON.parse(game().save());Object.assign(raw.state.home,{ownedItems:['forest-wall','forest-wall','bogus'],equipped:{wall:'mansion-wall',floor:'forest-wall',bed:'forest-bed',invalid:'forest-wall'},bank:90000,lastAccrualAt:1000});
  const g=new GameModel(raw,()=>.5,21000);assert.deepEqual(g.state.home.ownedItems,['forest-wall']);assert.deepEqual(Object.values(g.state.home.equipped),Array(6).fill(null));assert.equal(g.state.home.bank,90000);assert.equal(g.homeRatePerMinute,0);
  assert.equal(g.claimHome(1,21000),90000);assert.equal(g.state.wallet,90000);
});

test('formal game entry remains local Canvas with no CDN, Three.js, image stickers or remote font requests',()=>{
  const files=['index.html','styles.css','src/main.js','src/homeView.js','src/homeArt.js','src/config.js','src/model.js','src/eventView.js','src/doodleStage.js','src/vfx2d.js'];
  const source=files.map(file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')).join('\n');
  assert.doesNotMatch(source,/<img\b|new Image\(|THREE\.|three\.js|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
  assert.doesNotMatch(source,/@import|fonts\.google|cdn\./i);
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  for(const file of ['src/main.js','src/homeView.js','src/eventView.js']){
    const js=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    for(const match of js.matchAll(/\$\('([^']+)'\)/g))if(!match[1].endsWith('-'))assert.ok(html.includes(`id="${match[1]}"`),`${match[1]} missing in entry`);
  }
});

test('clicking every equipped slot uninstalls it, preserves collection bonds and settles old minute income',()=>{
  const g=game();g.state.wallet=1e6;g.state.stage=5;
  for(const item of FURNITURE.slice(0,18))assert.equal(g.buyFurniture(item.id,1000),true);
  const owned=[...g.state.home.ownedItems],wallet=g.state.wallet,bonus=g.homeSetBonus,multiplier=g.homeRentMultiplier;
  let time=1000,expected=0;
  for(const slot of HOME_SLOTS){
    const id=g.state.home.equipped[slot],rate=g.homeRatePerMinute;time+=60000;expected+=rate;
    assert.equal(g.equipFurniture(id,time),true);assert.equal(g.state.home.equipped[slot],null);close(g.state.home.bank,expected);
    assert.deepEqual(g.state.home.ownedItems,owned);assert.equal(g.state.wallet,wallet);
    assert.equal(g.homeSetBonus,bonus);assert.equal(g.homeRentMultiplier,multiplier);assert.ok(HOME_THEMES.slice(0,3).every(t=>g.setProgress(t.id).complete));
  }
  assert.equal(g.homeRatePerMinute,0);close(g.accrueHome(time+60000),expected);
  const restored=new GameModel(g.save(),()=>.5,time+60000);assert.deepEqual(restored.state.home.equipped,g.state.home.equipped);assert.deepEqual(restored.state.home.ownedItems,owned);
  for(const item of FURNITURE.slice(0,6))assert.equal(restored.equipFurniture(item.id,time+60000),true);
  assert.equal(restored.state.wallet,wallet);assert.equal(restored.homeRatePerMinute,130.68);
});

test('all five pigs produce exactly one minute rate in 60 seconds, with fractional seconds and partitioned accrual',()=>{
  for(const spec of MERGE_PIGS){
    const g=game();g.state.home.nest[0]=spec.level;
    close(g.accrueHome(2000),spec.ratePerMinute/60);
    close(g.accrueHome(61000),spec.ratePerMinute);
    const split=game();split.state.home.nest[0]=spec.level;
    for(let now=1100;now<=61000;now+=100)split.accrueHome(now);
    close(split.state.home.bank,spec.ratePerMinute);
    assert.equal(split.claimHome(1,61000),spec.ratePerMinute);
  }
});

for(const theme of HOME_THEMES.slice(1))test(`${theme.id} rejects all six purchases until bill ${theme.unlockStage}, including failed retries`,()=>{
  const g=game();g.state.stage=theme.unlockStage-1;g.state.wallet=1e9;
  const items=FURNITURE.filter(f=>f.themeId===theme.id),saved=g.save();
  assert.equal(g.isThemeUnlocked(theme.id),false);
  for(const item of items)assert.equal(g.buyFurniture(item.id,61000),false);
  assert.equal(g.save(),saved,'locked purchases cannot spend money or mutate home timers');
  g.startRound(1000);g.state.earned=g.bill.target-1;g.settle(1000);g.nextStage(1000);
  assert.equal(g.state.stage,theme.unlockStage-1);assert.equal(g.buyFurniture(items[0].id,1000),false);
  g.startRound(1000);g.state.earned=g.bill.target;g.settle(1000);g.nextStage(1000);
  assert.equal(g.state.stage,theme.unlockStage);assert.equal(g.isThemeUnlocked(theme.id),true);
  for(const item of items)assert.equal(g.buyFurniture(item.id,1000),true);
});

test('V7.5 stored balances survive intact and only new minute rates accrue online and offline',()=>{
  const raw=JSON.parse(game().save());raw.version=7.5;
  Object.assign(raw.state.home,{nest:[1,0,0,0,0,0],ownedItems:['forest-wall'],equipped:{wall:'forest-wall'},bank:12345.75,bankSeconds:30,lastAccrualAt:1000});
  const immediate=new GameModel(raw,()=>.5,1000);assert.equal(immediate.state.home.bank,12345.75);
  const offline=new GameModel(raw,()=>.5,61000);assert.equal(offline.state.home.bank,12352.75);assert.equal(offline.homeRatePerMinute,7);
  immediate.accrueHome(61000);assert.equal(immediate.state.home.bank,offline.state.home.bank);
  const again=new GameModel(offline.save(),()=>.5,61000);assert.equal(again.state.home.bank,12352.75);
  assert.equal(again.equipFurniture('forest-wall',61000),true);assert.equal(again.state.home.equipped.wall,null);
  assert.equal(new GameModel(again.save(),()=>.5,121000).state.home.bank,12358.75);
});
