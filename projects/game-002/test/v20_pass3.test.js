import test from 'node:test';
import assert from 'node:assert/strict';
import { GameModel, STAMINA_MAX, SAVE_KEY, localDayKey } from '../src/model.js';
import { GameModel as WxModel } from '../wechat-minigame/src/model.js';
import { MEAL_SUBSIDIES, WANTED_BOUNTIES, LEADERBOARD_RIVALS } from '../src/config.js';
import { drawBountyPig } from '../src/doodleStage.js';
import { WxGameApp } from '../wechat-minigame/wxApp.js';
import { h5Fixture } from './helpers/h5.js';
import { canvasContext } from './helpers/home.js';
import { wxMock } from './helpers/wechat.js';
const at=(day=9,hour=12,min=0)=>new Date(2026,11,day,hour,min).getTime();
const game=(Model=GameModel)=>new Model(null,()=>.5,at());
const battleState=m=>JSON.stringify(Object.fromEntries(['stage','phase','time','earned','stamina','pigs','events','activePerks','combo','roundMaxCombo','fever','fury','roundPaid'].map(key=>[key,m.state[key]])));
for(const [platform,Model] of [['H5',GameModel],['WeChat',WxModel]]){
  test(`V20.3 ${platform}: meal windows include start and exclude end, including midnight`,()=>{
    for(const spec of MEAL_SUBSIDIES){
      const m=game(Model);
      assert.equal(m.claimMeal(spec.id,at(9,spec.startHour-1,59)),null);
      assert.equal(m.mealStatus(at(9,spec.startHour)).find(row=>row.id===spec.id).active,true);
      assert.equal(m.mealStatus(at(9,spec.endHour)).find(row=>row.id===spec.id).active,false);
      assert.equal(m.claimMeal(spec.id,at(9,spec.endHour)),null);
      assert.equal(m.claimMeal(spec.id,NaN),null);
      assert.equal(m.claimMeal('missing',at()),null);
    }
  });
  test(`V20.3 ${platform}: meal grants, overflow, once per day, save/load and reset`,()=>{
    let m=game(Model);
    for(const spec of MEAL_SUBSIDIES){
      const now=at(9,spec.startHour),before=m.state.stamina,coins=m.state.wallet;
      assert.deepEqual(m.claimMeal(spec.id,now),{id:spec.id,name:spec.name,stamina:2,coins:spec.coins});
      assert.equal(m.state.stamina,before+2);assert.equal(m.state.wallet,coins+spec.coins);assert.equal(m.state.total,m.state.wallet);
      assert.equal(m.claimMeal(spec.id,now),null);
      m=new Model(m.save(),()=>.5,now);assert.equal(m.state.stamina,before+2);assert.equal(m.claimMeal(spec.id,now),null);
    }
    assert.equal(m.state.stamina,STAMINA_MAX+6);assert.equal(m.state.wallet,188);
    assert.deepEqual(m.mealStatus(at(10)).map(row=>row.claimed),[false,false,false]);
    assert.equal(m.claimMeal('lunch',at(10)).stamina,2);
    const fresh=new Model(m.save(),()=>.5,at(11));assert.deepEqual(fresh.state.meals.claimed,[]);
  });
  test(`V20.3 ${platform}: attention follows hour boundary and quests never subtract overflow`,t=>{
    let now=at(9,10,59);t.mock.method(Date,'now',()=>now);const m=game(Model);m.state.checkin.days=7;
    assert.equal(m.dailyAttention,false);now=at();assert.equal(m.dailyAttention,true);
    m.claimMeal('lunch',now);assert.equal(m.dailyAttention,false);
    now=at(9,17);assert.equal(m.dailyAttention,true);m.claimMeal('offwork',now);
    m.state.daily.progress.care=1;const stamina=m.state.stamina;
    assert.equal(m.claimDailyQuest('care',now).stamina,0);assert.equal(m.state.stamina,stamina);assert.equal(m.dailyAttention,false);
    now=at(9,20);assert.equal(m.dailyAttention,true);now=at(10,0);assert.equal(m.dailyAttention,false);
  });
  test(`V20.3 ${platform}: bounty rotates once per local day on a seven-day cycle`,()=>{
    const m=game(Model),ids=new Set();
    for(let i=0;i<7;i++){
      const spec=m.dailyBounty(at(9+i,0));ids.add(spec.id);
      assert.equal(spec.id,m.dailyBounty(at(9+i,23,59)).id);
      assert.equal(spec.dayKey,localDayKey(at(9+i)));assert.equal(spec.reward,Math.max(260,Math.round(280*m.stageCoinScale*spec.rewardMult)));
    }
    assert.equal(ids.size,7);assert.equal(m.dailyBounty(at()).id,m.dailyBounty(at(16)).id);assert.equal(m.dailyBounty(NaN),null);
  });
  test(`V20.3 ${platform}: bounty spills and jackpot exactly once without affecting stage`,()=>{
    const m=game(Model);m.startRound(at());m.state.time=13.2;m.state.skills.weapon=3;m.state.weaponSkin='classic';
    const before=battleState(m),wallet=m.state.wallet,total=m.state.total;
    assert.equal(m.hitBounty(at()),null);const start=m.startBounty(at());assert.equal(start.maxHp,Math.max(12,start.spec.hp));
    let hits=0,r;do{r=m.hitBounty(at());hits++;assert.equal(r.dmg,3);}while(!r.defeated);
    assert.equal(m.state.wallet-wallet,start.reward+hits*Math.max(5,Math.round(start.reward*.03)));
    assert.equal(m.state.total-total,m.state.wallet-wallet);assert.equal(battleState(m),before);assert.equal(r.hp,0);
    assert.equal(m.hitBounty(at()),null);assert.equal(m.startBounty(at()),null);
    const restored=new Model(m.save(),()=>.5,at());assert.equal(restored.state.bounty.active,false);assert.equal(restored.dailyBounty(at()).cleared,true);assert.equal(restored.startBounty(at()),null);
    assert.ok(restored.startBounty(at(10)));assert.equal(restored.dailyBounty(at(10)).cleared,false);
  });
  test(`V20.3 ${platform}: restart and reload resume HP; midnight cancels yesterday's battle`,()=>{
    let m=game(Model);m.startBounty(at());m.hitBounty(at());const hp=m.state.bounty.hp,coins=m.state.wallet,reward=m.state.bounty.reward;
    assert.equal(m.startBounty(at()).hp,hp);m=new Model(m.save(),()=>.5,at());assert.equal(m.state.bounty.active,false);assert.equal(m.hitBounty(at()),null);
    assert.equal(m.startBounty(at()).hp,hp);assert.equal(m.state.wallet,coins);assert.equal(m.state.bounty.reward,reward);
    assert.equal(m.hitBounty(at(10,0)),null);assert.equal(m.state.wallet,coins);assert.equal(m.state.bounty.active,false);assert.equal(m.state.bounty.hp,0);
    assert.ok(m.startBounty(at(10)));assert.equal(m.state.bounty.hp,m.state.bounty.maxHp);
  });
  test(`V20.3 ${platform}: leaderboard is descending, uses custom name and passes ties`,()=>{
    const m=game(Model);m.state.home.name='摸鱼大王';m.state.wallet=250;m.state.total=250;
    const rows=m.leaderboardRows(),player=rows.find(row=>row.isPlayer);
    assert.equal(m.netWorth,500);assert.equal(rows.length,13);assert.equal(player.name,'摸鱼大王');assert.ok(player.rankTitle);
    rows.forEach((row,i)=>{assert.equal(row.rank,i+1);if(i)assert.ok(rows[i-1].worth>=row.worth);});
    assert.equal(rows.find(row=>row.id===LEADERBOARD_RIVALS[0].id).claimable,true);assert.equal(player.claimable,false);
    assert.ok(player.rank<rows.find(row=>row.id===LEADERBOARD_RIVALS[0].id).rank);
  });
  test(`V20.3 ${platform}: overtake awards once, persist and reset`,()=>{
    const m=game(Model),r=LEADERBOARD_RIVALS[0];assert.equal(m.leaderboardAttention,false);assert.equal(m.claimOvertake(r.id),null);assert.equal(m.claimOvertake('player'),null);
    m.state.wallet=r.worth;assert.equal(m.leaderboardAttention,true);
    assert.deepEqual(m.claimOvertake(r.id),{id:r.id,name:r.name,bonus:r.overtakeBonus});assert.equal(m.state.wallet,r.worth+r.overtakeBonus);assert.equal(m.state.total,r.overtakeBonus);
    assert.equal(m.leaderboardAttention,false);assert.equal(m.claimOvertake(r.id),null);
    const restored=new Model(m.save(),()=>.5,at());assert.equal(restored.claimOvertake(r.id),null);assert.deepEqual(restored.state.overtakeClaimed,[r.id]);
    restored.reset();assert.deepEqual(restored.state.overtakeClaimed,[]);assert.equal(restored.state.bounty.cleared,false);assert.deepEqual(restored.state.meals.claimed,[]);
  });
  test(`V20.3 ${platform}: missing and hostile retention fields are sanitized`,()=>{
    const m=game(Model),raw=JSON.parse(m.save());for(const key of ['meals','bounty','overtakeClaimed'])delete raw.state[key];
    let clean=new Model(raw,()=>.5,at());assert.deepEqual(clean.state.meals.claimed,[]);assert.equal(clean.state.bounty.active,false);assert.deepEqual(clean.state.overtakeClaimed,[]);
    raw.state.meals={dayKey:localDayKey(at()),claimed:['lunch','lunch','nope',null]};raw.state.overtakeClaimed=['wang','wang','player',{},null];raw.state.bounty={dayKey:localDayKey(at()),active:true,cleared:'true',hp:Infinity,maxHp:-1,reward:1e99,specId:'bogus'};
    clean=new Model(raw,()=>.5,at());assert.deepEqual(clean.state.meals.claimed,['lunch']);assert.deepEqual(clean.state.overtakeClaimed,['wang']);assert.equal(clean.state.bounty.active,false);assert.equal(clean.state.bounty.cleared,false);assert.equal(clean.state.bounty.reward,0);
  });
}
test('V20.3 wanted art uses balanced finite canvas strokes for every debtor and equipped skin',()=>{
  for(const spec of WANTED_BOUNTIES)for(const skin of ['classic','slipper','fish','pan','goldbrick'])for(const reduced of [false,true]){
    const c=canvasContext();drawBountyPig(c,{specId:spec.id,skin,tier:3,time:1,hitAge:.1,reduced,defeated:skin==='goldbrick'});assert.equal(c.depth,0);assert.ok(c.calls.length>0);
  }
});
test('V20.3 H5 welfare claims and bounty hit controls save rewards and keep stage paused',async t=>{
  t.mock.method(Date,'now',()=>at());const m=game();m.startRound(at());m.state.time=14;
  const f=await h5Fixture(t,m),click=id=>f.el(id).dispatch('click');click('title-welfare');click('welfare-supply');
  assert.equal(f.el('welfare-supply-panel').hidden,false);assert.equal(f.el('meal-cards').children.length,3);
  const before=f.state.stamina;f.el('meal-cards').children[0].children[2].dispatch('click');assert.equal(f.state.stamina,before+2);
  const snapshot=JSON.stringify([f.state.time,f.state.earned,f.state.pigs,f.state.events]);
  click('bounty-hit');assert.ok(f.state.bounty.hp<f.state.bounty.maxHp);f.frame(performance.now()+500);assert.equal(f.state.time,14);
  for(let i=0;i<30;i++)click('bounty-hit');assert.equal(f.state.bounty.cleared,true);assert.equal(f.el('bounty-hit').disabled,true);
  assert.equal(JSON.stringify([f.state.time,f.state.earned,f.state.pigs,f.state.events]),snapshot);
  assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.bounty.cleared,true);click('welfare-close');f.frame(performance.now()+600);assert.equal(f.el('title-roadmap-dot').hidden,false);
});
test('V20.3 H5 leaderboard renders custom names as text and claims from the route tab',async t=>{
  t.mock.method(Date,'now',()=>at());const m=game();m.state.wallet=500;m.state.home.name='<猪王>';
  const f=await h5Fixture(t,m),click=id=>f.el(id).dispatch('click');click('title-roadmap');click('roadmap-leaderboard-tab');
  assert.equal(f.el('roadmap-route-panel').hidden,true);assert.match(JSON.stringify(f.el('leaderboard-summary')),/<猪王>/);
  const rows=f.el('leaderboard-rows').children;assert.equal(rows.length,13);
  const button=rows.flatMap(row=>row.children).find(el=>el.tagName==='button'&&!el.disabled);assert.ok(button);button.dispatch('click');
  assert.deepEqual(f.state.overtakeClaimed,['wang']);assert.equal(JSON.parse(f.storage.get(SAVE_KEY)).state.overtakeClaimed[0],'wang');assert.equal(f.el('title-roadmap-dot').hidden,true);
});
function safeTargets(a){
  for(const h of a.hits){assert.ok(h.w>=44&&h.h>=44,h.id+' size');assert.ok(h.x>=0&&h.y>=a.safeTop&&h.x+h.w<=a.width+.01&&h.y+h.h<=a.bottom+.01,h.id+' bounds');}
  for(let i=0;i<a.hits.length;i++)for(let j=i+1;j<a.hits.length;j++){const h=a.hits[i],b=a.hits[j];assert.ok(Math.min(h.x+h.w,b.x+b.w)<=Math.max(h.x,b.x)||Math.min(h.y+h.h,b.y+b.h)<=Math.max(h.y,b.y),h.id+' overlaps '+b.id);}
  assert.equal(a.c.depth,0);
}
for(const [width,height] of [[320,568],[375,667],[390,844],[430,932]])test(`V20.3 WeChat ${width}x${height}: supply and leaderboard targets, payouts, pagination and paused stage`,t=>{
  const host=wxMock({width,height,bottom:height-20}),old=globalThis.wx;globalThis.wx=host;t.after(()=>{if(old===undefined)delete globalThis.wx;else globalThis.wx=old;});
  const m=game(WxModel);m.startRound(at());m.state.time=12;m.state.wallet=60000000;
  const a=new WxGameApp({host,canvas:host.createCanvas(),model:m,width,height,safeTop:64,safeBottom:20,now:()=>at(),requestFrame:host.requestFrame,cancelFrame:host.cancelFrame});t.after(()=>a.destroy());a.skipSplash();a.screen='play';a.render();
  const click=id=>{const hit=a.hits.find(h=>h.id===id);assert.ok(hit,id);hit.action();a.render();};
  click('stamina');safeTargets(a);click('stamina-welfare');safeTargets(a);click('meal-lunch');assert.equal(m.state.stamina,6);
  const snapshot=battleState(m);click('bounty-hit');a.update(.2);assert.equal(m.state.time,12);safeTargets(a);
  while(!m.state.bounty.cleared)click('bounty-hit');assert.equal(battleState(m),snapshot);safeTargets(a);
  click('close');a.open('roadmap',true);click('roadmap-leaderboard');safeTargets(a);
  const seen=new Set();let claimed=0;
  for(let page=0;page<15;page++){
    for(const h of a.hits.filter(h=>h.id.startsWith('overtake-'))){seen.add(h.id);click(h.id);claimed++;safeTargets(a);}
    if(!a.hits.some(h=>h.id==='leaderboard-next'))break;click('leaderboard-next');safeTargets(a);
  }
  assert.equal(claimed,12);assert.equal(seen.size,12);assert.equal(m.leaderboardAttention,false);assert.equal(JSON.parse(host.storage.get(SAVE_KEY)).state.overtakeClaimed.length,12);
  a.hidden=true;assert.equal(a.hitBounty(),null);assert.equal(a.claimMeal('supper'),null);assert.equal(a.claimOvertake('wang'),null);
});

test('V20.3 H5 mid-round stamina shortcut pauses the stage and resumes without another stamina payment',async t=>{
  t.mock.method(Date,'now',()=>at());const f=await h5Fixture(t,game());
  const click=id=>f.el(id).dispatch('click');click('title-play');f.finishTransition();
  f.state.phase='playing';f.state.time=18;f.state.events.active=null;
  click('stamina');assert.equal(f.el('stamina-modal').hidden,false);
  const stamina=f.state.stamina;click('stamina-welfare');assert.equal(f.el('stamina-modal').hidden,true);assert.equal(f.el('welfare-supply-panel').hidden,false);
  click('bounty-hit');f.frame(performance.now()+300);assert.equal(f.state.time,18);assert.equal(f.state.stamina,stamina);
  click('welfare-close');f.frame(performance.now()+400);assert.ok(f.state.time<18);assert.equal(f.state.stamina,stamina);
});
