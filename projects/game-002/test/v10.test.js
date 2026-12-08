import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES, BILLS, BGM_TRACKS, HOME_THEMES, HOME_SLOTS, FURNITURE_ITEMS, billFor } from '../src/config.js';
import { GameModel } from '../src/model.js';
import { roadmapFor } from '../src/progression.js';
import { drawHamster, DoodleStage, doodle, weaponPose, SWING_IMPACT, HIT_STOP, WEAPON_SCALE } from '../src/doodleStage.js';
import { drawFurniture } from '../src/homeArt.js';
import { VFX2D } from '../src/vfx2d.js';
import { BGM_MODES, PIGGY_THEME } from '../src/audio.js';
import { makeHome, canvasContext } from './helpers/home.js';
import { setup } from './helpers/audio.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

for(const [id,stage,props] of [
  ['bathhouse',8,['tub','towel','duck','bed','basin','slipper','bottle','heater','sign']],
  ['mahjong',9,['mjtable','tile','mug','seeds','fan','stool','catstatue','thermos','lantern']],
  ['gym',10,['dumbbell','treadmill','yogaball','protein','scale','rope','rack','jug','sandbag']],
  ['hotpot',11,['pot','beef','tripe','sauce','bench','apron','icejelly','chopsticks','neon']]
])test(`V10 ${id}: exact nine props survive round-trip saves and render distinct finite shapes`,t=>{
  const f=makeHome(t),g=f.g;g.state.stage=stage;g.state.covers=g.makeCovers(stage);g.state.pigs=[];
  assert.equal(g.theme.id,id);assert.deepEqual(g.theme.props,props);
  assert.deepEqual(new GameModel(g.save(),()=>.5,1000).state.covers,g.state.covers);
  const c=canvasContext();globalThis.devicePixelRatio=1;globalThis.window={addEventListener(){}};
  const s=new DoodleStage({getContext:()=>c,getBoundingClientRect:()=>({width:390,height:500})});s.sync(g.state);
  const signatures=new Set();
  for(const cover of g.state.covers){c.calls=[];s.update(0,{...g.state,covers:[{...cover,id:1,x:0,z:0,sizeTier:'med'}]});assert.equal(c.depth,0);signatures.add(JSON.stringify(c.calls));}
  assert.equal(signatures.size,9);assert.deepEqual(g.state.covers.map(c=>c.kind),props);
});

test('V10 twelve bills finish at 310K, then enter the second chapter and loop scenery',()=>{
  const g=new GameModel(null,()=>.5,1000);
  assert.equal(THEMES.length,12);assert.equal(BILLS.length,24);assert.equal(billFor(12).target,310000);assert.equal(billFor(13).target,471000);
  Object.assign(g.state,{stage:12,maxStage:12});g.startRound(1000);g.state.earned=g.bill.target;g.settle(1000);let route=roadmapFor(g.state);
  assert.equal(route.cleared,12);assert.equal(route.nodes.length,25);assert.equal(route.nodes[11].id,'moon');assert.equal(route.nodes[12].status,'locked');
  assert.equal(route.summary,'已还清 12/24 关');assert.equal(route.nodes[11].mapName,'月球');
  assert.equal(g.nextStage(1000),true);assert.equal(g.theme.id,'jungle');route=roadmapFor(g.state);
  assert.equal(route.nodes[12].status,'current');assert.equal(route.nodes[12].target,g.bill.target);assert.equal(route.cleared,12);
  assert.equal(route.nodes[12].mapName,'丛林');assert.equal(route.nodes[12].statusText,'当前');
});

for(const [themeId,stage,multiplier,bonus] of [['cyber',8,1.4,.15],['bath',12,1.45,.18],['abstract',16,1.5,.22]])
test(`V10 ${themeId}: six distinct steady furniture, exact unlock, full-set bonus and persistent loadout`,()=>{
  const g=new GameModel(null,()=>.5,1000),items=FURNITURE_ITEMS.filter(f=>f.themeId===themeId),signatures=new Set();
  assert.deepEqual(items.map(i=>i.slot),HOME_SLOTS);assert.equal(items.length,6);
  const spec=HOME_THEMES.find(t=>t.id===themeId);assert.equal(spec.unlockStage,stage);assert.equal(spec.rentMultiplier,multiplier);assert.equal(spec.smashBonus,bonus);
  g.state.wallet=1e9;g.state.stage=stage-1;for(const item of items)assert.equal(g.buyFurniture(item.id,1000),false);
  g.state.stage=stage;
  for(const item of items){
    assert.equal(g.buyFurniture(item.id,1000),true);const c=canvasContext();doodle.frame(2);drawFurniture(c,item.id,80,100,.8);assert.equal(c.depth,0);
    const first=JSON.stringify(c.calls);c.calls=[];doodle.frame(1);drawFurniture(c,item.id,80,100,.8);assert.equal(JSON.stringify(c.calls),first);signatures.add(first);
  }
  assert.equal(signatures.size,6);assert.equal(g.homeRentMultiplier,multiplier);assert.equal(g.homeSetBonus,bonus);
  near(g.homeRatePerMinute,items.reduce((n,i)=>n+i.ratePerMinute,0)*multiplier);
  assert.equal(g.award(100,[],{type:'pink'}),Math.round(100*(1+bonus)));
  const copy=new GameModel(g.save(),()=>.5,1000);assert.deepEqual(copy.state.home,g.state.home);
});

test('V10 empty nest shows a free Lv.1 starter and hamster without altering ownership, save or minute income',t=>{
  const {g,home}=makeHome(t);g.state.home.nest.fill(0);const before=g.save();home.syncResidents();
  assert.deepEqual(home.residents.map(r=>[r.id,r.kind,r.level]),[['starter-pig','pig',1],['hamster','hamster',0]]);
  const starter=home.residents[0];home.syncResidents();assert.equal(home.residents[0],starter);
  assert.equal(g.homeRatePerMinute,0);assert.equal(g.save(),before);assert.deepEqual(g.state.home.nest,Array(8).fill(0));
  g.state.home.nest[4]=2;home.syncResidents();assert.deepEqual(home.residents.map(r=>r.id),['pig-4-2','hamster']);
  assert.equal(g.nestRatePerMinute,16);g.state.home.nest.fill(0);home.syncResidents();assert.equal(home.residents[0].id,'starter-pig');
});

test('V10 starter pig joins feeding, bubble baths, play and sleep through the ordinary resident path',t=>{
  const {g,home}=makeHome(t);g.state.home.nest.fill(0);home.syncResidents();const pig=home.residents[0];
  home.pokeResident(pig);assert.equal(pig.state,'play');assert.ok(pig.heart>0);
  home.feedCare();assert.ok(home.activeSnack);home.setBathMode(true);assert.equal(home.scrubAt(pig.x,pig.y),true);
  for(const state of ['walk','sleep','idle','play']){pig.state=state;pig.elapsed=.5;home.drawRoom(1,1);assert.equal(home.room.ctx.depth,0);}
  assert.equal(g.nestRatePerMinute,0);
});

test('V10 hamster draws squishy mochi body after rear ears, cream mask, sparkling eyes, rosy cheeks and sunflower seed',()=>{
  const c=canvasContext(),fills=[],base=new Proxy(c,{set(o,k,v){if(k==='fillStyle')fills.push(v);o[k]=v;return true;}});
  doodle.frame(0);drawHamster(base,{x:80,y:90,z:0});assert.equal(c.depth,0);
  assert.ok(fills.indexOf('#dfac6e')<fills.indexOf('#f2c98a'));assert.ok(fills.indexOf('#f5aeb9')<fills.indexOf('#f2c98a'));
  assert.ok(fills.includes('#fff9ec'));assert.ok(fills.includes('#f7a3b4'));assert.ok(fills.includes('#5c524b'));
  const sparkles=c.calls.filter(a=>a[0]==='arc'&&a[3]===1.25);assert.equal(sparkles.length,2);
  c.calls=[];drawHamster(base,{x:80,y:90,z:0},{eyesClosed:true});assert.equal(c.depth,0);
  assert.equal(c.calls.filter(a=>a[0]==='arc'&&a[3]===3.6).length,2);
});

test('V10 settlement markup has a small route capsule, one-line album and a primary plus two-column secondary actions',()=>{
  const html=read('index.html'),result=html.slice(html.indexOf('<div class="result"'),html.indexOf('<div class="roadmap-modal"'));
  assert.doesNotMatch(result,/next-goal|album-badges|下一步目标/);assert.match(result,/id="result-title"[\s\S]*id="result-roadmap"/);
  assert.match(result,/class="result-album" id="album-result"/);assert.match(result,/class="result-actions">\s*<button id="next"[\s\S]*class="result-sub-actions"[\s\S]*id="double-earnings"[\s\S]*id="extend"[\s\S]*id="result-back-title"/);
  assert.match(html,/aria-valuemax="24"/);assert.match(read('styles.css'),/\.result-sub-actions\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\);gap:8px\}/);
});

test('V10 45ms enlarged hammer keeps exact contact, independent of the 28ms scene pause',t=>{
  const {g}=makeHome(t),c=canvasContext();globalThis.window={addEventListener(){}};globalThis.devicePixelRatio=1;
  const s=new DoodleStage({getContext:()=>c,getBoundingClientRect:()=>({width:390,height:500})});s.sync(g.state);s.swingAt(0,0,'hit');
  assert.equal(SWING_IMPACT,.045);assert.equal(HIT_STOP,.028);assert.equal(WEAPON_SCALE,1.28);
  assert.equal(weaponPose(s.hitMark,.0449).contact,false);assert.equal(weaponPose(s.hitMark,.045).contact,true);assert.equal(weaponPose(s.hitMark,.0731).contact,false);
  s.update(0,g.state,.028);assert.equal(s.time,0);near(s.weaponTime,.028);s.update(.017,g.state,.017);
  const p=weaponPose(s.hitMark,s.weaponTime-s.hitMark.time);assert.equal(p.contact,true);near(p.size,1.28);near(p.y+p.face*p.d,s.hitMark.y);
  let calls=0;s.deferImpact(()=>calls++);assert.equal(calls,1);assert.equal(s.impactCues.length,0);
});

test('V10 hit star has six points plus three speed lines; rustle and empty ground stay separate',()=>{
  const c=canvasContext(),v=Object.create(VFX2D.prototype);Object.assign(v,{ctx:c,w:390,h:844,items:[],coins:[],lines:[],comboframe:0});
  v.burst(100,200,'hit');assert.equal(v.items.filter(p=>p.type==='impactStar').length,1);assert.equal(v.items.filter(p=>p.type==='speedline').length,3);
  const shapes=[];const original=v.shape;v.shape=function(...args){shapes.push(args);return original.apply(this,args);};v.update(.016);
  assert.ok(shapes.some(args=>args[1]==='star'&&args[4]===6));assert.equal(c.depth,0);
  v.items=[];v.rustle(100,200);assert.equal(v.items.length,3);assert.ok(v.items.every(p=>p.type==='leaf'));
  v.items=[];v.whiff(100,200);assert.ok(v.items.every(p=>!['speedline','impactStar'].includes(p.type)));assert.equal(v.items.filter(p=>p.type==='dustRing').length,1);
});

test('V10 Piggy Trot: exact tempo, C-major motif, bass walk, local synthesis and gentle instrument envelopes',()=>{
  assert.deepEqual(BGM_TRACKS,{play:'./assets/audio/bgm_play.m4a',chill:'./assets/audio/bgm_chill.m4a'});assert.equal(BGM_MODES.play,112);assert.equal(BGM_MODES.chill,84);
  assert.equal(PIGGY_THEME.melody.length,8);assert.ok(PIGGY_THEME.melody.every(b=>b.length===8));
  assert.ok(PIGGY_THEME.melody.flat().filter(n=>n!==null).every(n=>[0,2,4,5,7,9,11].includes(n%12)));
  assert.deepEqual(PIGGY_THEME.bass,[48,43,45,43,41,48,43,43]);
  const {a}=setup(),notes=[];a.music={};a.tone=(...args)=>notes.push(args);a.musicStep(0,1,30/112);
  assert.equal(notes[0][1],.165);assert.equal(notes[0][2],'sine');near(notes[1][0]/notes[0][0],2);near(notes[1][3]/notes[0][3],.16);
  assert.equal(notes[0][6].cutoff,2400);assert.ok(notes.slice(2).every(n=>n[6].cutoff<=480));
  const lead=notes[0][0];notes.length=0;a.mode='chill';a.musicStep(0,1,30/84);assert.equal(notes[0][0],lead);assert.ok(notes[0][1]>.165&&notes[0][3]<.1);
});

test('V10 actual audio graph filters every BGM oscillator, has no noise/harsh waves and whispers one snort every two bars',async()=>{
  const {a}=setup();await a.unlock();a.stopBGM();const c=a.ctx;
  for(const mode of ['play','rush','chill']){
    a.mode=mode;a.makeMusicBus(c.currentTime);const from=c.nodes.length;
    for(let step=0;step<64;step++)a.musicStep(step,c.currentTime+step*30/BGM_MODES[mode],30/BGM_MODES[mode]);
    const nodes=c.nodes.slice(from),sources=nodes.filter(n=>n.kind==='osc');assert.ok(sources.length>64);assert.ok(nodes.every(n=>n.kind!=='noise'));
    assert.ok(sources.every(n=>['sine','triangle'].includes(n.type)));
    for(const source of sources){const gain=source.connections[0],filter=gain.connections[0];assert.equal(filter.kind,'filter');assert.ok(filter.frequency.value<=2400);}
    const snorts=sources.filter(n=>n.frequency.events[0][1]===195);assert.equal(snorts.length,4);
    for(const snort of snorts){assert.deepEqual(snort.frequency.events.map(e=>e[1]),[195,275,205]);const gain=snort.connections[0];assert.equal(gain.connections[0].type,'bandpass');assert.ok(gain.gain.events.every(e=>e[1]<=.075));}
    a.stopBGM();assert.equal(a.voices.size,0);assert.ok(nodes.every(n=>n.disconnected));
  }
  await a.destroy();
});


test('V10 all six owned bonds add rent bonuses and add exact smash percentages across a mixed-theme room',()=>{
  const g=new GameModel(null,()=>.5,1000);g.state.wallet=1e9;g.state.stage=16;
  for(const item of FURNITURE_ITEMS)assert.equal(g.buyFurniture(item.id,1000),true);
  assert.equal(g.state.home.ownedItems.length,36);near(g.homeRentMultiplier,3.25);near(g.homeSetBonus,.85);
  for(const id of ['forest-wall','cat-floor','cyber-bed','bath-decor','abstract-lamp','mansion-major']){if(g.state.home.equipped[id.split('-')[1]]!==id)assert.equal(g.equipFurniture(id,1000),true);}
  near(g.homeRatePerMinute,8443.5);assert.equal(g.award(100,[],{type:'pink'}),185);
  const copy=new GameModel(g.save(),()=>.5,61000);near(copy.state.home.bank,8443.5);near(copy.homeRatePerMinute,g.homeRatePerMinute);
  assert.deepEqual(copy.state.home.equipped,g.state.home.equipped);assert.equal(copy.state.home.ownedItems.length,36);
});
