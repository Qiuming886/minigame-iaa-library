import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawPoop, drawSnack, drawDirtMarks, drawBathBubble, drawBroomSweep } from '../src/homeArt.js';
import { doodle } from '../src/doodleStage.js';
import { canvasContext, makeHome } from './helpers/home.js';

test('care buttons and capsules expose default status, count and immediate happy multiplier',t=>{
  const f=makeHome(t);assert.match(f.$('home-clean').innerHTML,/data-icon="tub".*78%/);assert.match(f.$('home-hunger').innerHTML,/data-icon="apple".*72%/);assert.equal(f.$('home-happy').hidden,true);
  assert.equal(f.$('care-poop-badge').textContent,'1');assert.equal(f.$('care-poop-badge').hidden,false);
  f.$('care-scoop').dispatch('click');assert.equal(f.$('care-poop-badge').hidden,true);assert.equal(f.$('home-happy').hidden,false);
  assert.equal(f.g.homeRatePerMinute,7.8);assert.match(f.$('home-rate').textContent,/7.8/);assert.match(f.$('home-wallet').textContent,/15/);
  assert.equal(f.coins[0].amount,15);assert.equal(f.coins[0].button,f.$('care-scoop'));assert.equal(f.sounds.at(-1),'scoop');assert.ok(f.changes>0);
});

test('direct poop taps use scaled canvas coordinates and precede both resident pokes and bath mode',t=>{
  const f=makeHome(t);f.home.room.rect={left:37,top:80,width:720,height:900};const r=f.home.residents[0];
  Object.assign(r,{x:148,y:356,drawX:148,drawY:356});f.$('care-bath').dispatch('click');
  f.home.room.dispatch('click',f.point(148+27,356));assert.equal(f.g.state.home.care.poops.length,0);assert.equal(f.g.state.home.care.scoopCount,1);
  assert.equal(f.g.state.home.care.bathCount,0);assert.equal(f.sounds.at(-1),'scoop');assert.equal(f.home.pokeCount,0);
  const before=f.coins.length;f.$('care-scoop').dispatch('click');assert.equal(f.coins.length,before);assert.equal(f.home.bubble.textContent,'地板亮晶晶的，一颗便便也没有啦！');
});

test('bath mode closes drawer, toggles pressed state, supports keyboard and exits for management tools',t=>{
  const f=makeHome(t);f.$('tab-shop').dispatch('click');assert.equal(f.home.drawerOpen,true);f.$('care-bath').dispatch('click');
  assert.equal(f.home.drawerOpen,false);assert.equal(f.home.bathMode,true);assert.equal(f.$('care-bath').attributes['aria-pressed'],'true');assert.ok(f.home.room.classes.has('bath-mode'));
  assert.match(f.home.bubble.textContent,/点一点或搓一搓/);f.home.room.dispatch('keydown',{key:'Enter'});assert.equal(f.g.state.home.care.bathCount,1);assert.equal(f.g.state.home.care.clean,100);
  assert.equal(f.home.bubbles.length,7);assert.equal(f.sounds.at(-1),'bubble');assert.equal(f.coins.at(-1).amount,10);assert.match(f.home.bubble.textContent,/香喷喷亮晶晶/);
  f.$('care-bath').dispatch('click');assert.equal(f.home.bathMode,false);f.$('care-bath').dispatch('click');f.$('tab-nest').dispatch('click');assert.equal(f.home.bathMode,false);
});

test('held pointer scrubs pig and hamster every 180ms, with no duplicate synthetic-click reward',t=>{
  const f=makeHome(t),c=f.g.state.home.care;c.clean=30;f.$('care-bath').dispatch('click');
  const pig=f.home.residents.find(r=>r.kind==='pig'),hamster=f.home.residents.find(r=>r.kind==='hamster');
  const p=f.point(pig.drawX,pig.drawY),h=f.point(hamster.drawX,hamster.drawY);
  f.home.room.dispatch('pointerdown',p);assert.equal(c.clean,54);assert.equal(c.bathCount,1);assert.equal(f.home.roomPointer,1);assert.ok(f.home.room.hasPointerCapture(1));
  f.setTime(179);f.home.room.dispatch('pointermove',p);assert.equal(c.bathCount,1);
  f.setTime(180);f.home.room.dispatch('pointermove',h);assert.equal(c.clean,78);assert.equal(c.bathCount,2);assert.equal(hamster.state,'play');assert.equal(hamster.heart,2);
  f.setTime(360);f.home.room.dispatch('pointermove',p);assert.equal(c.clean,100);assert.equal(c.bathCount,3);assert.equal(f.coins.length,1);
  f.setTime(1500);f.home.room.dispatch('pointerup',p);assert.equal(f.home.roomPointer,null);assert.equal(f.home.room.hasPointerCapture(1),false);
  f.home.room.dispatch('click',p);assert.equal(c.bathCount,3);assert.equal(f.coins.length,1);assert.equal(f.home.bubbles.length,21);
});

test('bath ignores blank room, unrelated pointers and canceled gestures, and bounds bubble effects',t=>{
  const f=makeHome(t),c=f.g.state.home.care;f.$('care-bath').dispatch('click');
  f.home.room.dispatch('pointerdown',f.point(180,420));assert.equal(c.bathCount,0);
  const r=f.home.residents[0],p=f.point(r.drawX,r.drawY);
  f.home.room.dispatch('pointermove',{...p,pointerId:2});assert.equal(c.bathCount,0);
  f.home.room.dispatch('pointercancel',p);f.home.room.dispatch('pointermove',p);assert.equal(c.bathCount,0);
  for(let i=0;i<100;i++)f.home.scrubAt(r.x,r.y,i*180);
  assert.ok(f.home.bubbles.length<=56);assert.ok(f.home.careEffects.length<=16);assert.ok(f.home.floatTexts.length<=10);assert.equal(f.coins.length,1);
});

test('feeding rotates apple, melon, tea, gathers every resident and eats the snack in 2.4s',t=>{
  const f=makeHome(t);f.g.state.home.nest=[1,2,3,0,0,0,0,0];f.home.syncResidents();
  const starts=f.home.residents.map(r=>({x:r.x,y:r.y}));f.$('care-feed').dispatch('click');
  assert.equal(f.home.activeSnack.kind,'apple');assert.equal(f.home.residents.length,4);assert.ok(f.home.residents.every(r=>r.state==='walk'));
  assert.equal(f.sounds.at(-1),'eat');assert.equal(f.coins[0].amount,8);assert.equal(f.coins[0].button,f.$('care-feed'));assert.match(f.home.bubble.textContent,/红苹果真甜/);
  f.tick(350);assert.ok(f.home.residents.some((r,i)=>r.x!==starts[i].x||r.y!==starts[i].y));
  f.tick(700);assert.ok(f.home.residents.every(r=>Math.hypot(r.x-f.home.activeSnack.x,r.y-f.home.activeSnack.y)<=25));assert.ok(f.home.residents.every(r=>r.state==='play'&&r.heart>0));
  f.tick(1400);f.tick(2100);assert.ok(f.home.activeSnack);f.tick(2450);assert.equal(f.home.activeSnack,null);
  f.$('care-feed').dispatch('click');assert.equal(f.home.activeSnack.kind,'melon');assert.match(f.home.bubble.textContent,/小肚子圆滚滚/);
  f.$('care-feed').dispatch('click');assert.equal(f.home.activeSnack.kind,'tea');f.$('care-feed').dispatch('click');assert.equal(f.home.activeSnack.kind,'apple');assert.equal(f.coins.length,1);
});

test('reduced motion still completes snacks and fades care effects while resident routines stay still',t=>{
  const f=makeHome(t,{reduced:true});f.$('care-feed').dispatch('click');f.tick(400);f.tick(1200);f.tick(2000);f.tick(2600);
  assert.equal(f.home.activeSnack,null);assert.equal(f.home.floatTexts.length,0);
  f.$('care-bath').dispatch('click');f.home.room.dispatch('keydown',{key:' '});assert.equal(f.home.bubbles.length,7);
  f.tick(3000);f.tick(3800);f.tick(4600);assert.equal(f.home.bubbles.length,0);assert.equal(f.home.careEffects.length,0);
  assert.equal(f.home.room.ctx.depth,0);
});

test('closing, reset and switching to bath cancel food and pointer state without deferred rewards',t=>{
  const f=makeHome(t);f.$('care-feed').dispatch('click');f.$('care-bath').dispatch('click');assert.equal(f.home.activeSnack,null);
  const r=f.home.residents[0];f.home.room.dispatch('pointerdown',f.point(r.x,r.y));const balance=f.g.state.wallet;
  f.home.close();assert.equal(f.home.bathMode,false);assert.equal(f.home.roomPointer,null);assert.equal(f.home.bubbles.length,0);assert.equal(f.home.floatTexts.length,0);assert.equal(f.home.room.hasPointerCapture(1),false);
  f.home.open();f.tick(1000);assert.equal(f.g.state.wallet,balance);f.$('care-feed').dispatch('click');f.home.reset();assert.equal(f.home.activeSnack,null);assert.equal(f.home.snackIndex,0);
});

test('all care art and snack bite stages draw finite, different doodles with a balanced canvas stack',()=>{
  const signatures=new Set();
  for(const kind of ['apple','melon','tea'])for(const p of [0,.25,.75,1]){const c=canvasContext();drawSnack(c,kind,180,340,p,1550);assert.equal(c.depth,0);assert.equal(c.globalAlpha,1);if(p===1)assert.equal(c.calls.length,0);else signatures.add(JSON.stringify(c.calls));}
  assert.equal(signatures.size,9);
  for(const fn of [c=>drawPoop(c,148,356,2,1500),c=>drawDirtMarks(c,100,200),c=>drawBathBubble(c,140,300,8,.6),c=>drawBroomSweep(c,148,356,.4)]){const c=canvasContext();doodle.frame(1);fn(c);assert.ok(c.calls.length>10);assert.equal(c.depth,0);assert.equal(c.globalAlpha,1);}
  doodle.frame(0);
});

test('dirty residents lose their mud after washing; care overlays render and expire without stack leaks',t=>{
  const f=makeHome(t);f.g.state.home.care.clean=54;const c=canvasContext(),r=f.home.residents[0];
  f.home.drawResident(c,r,1);const dirty=c.calls.filter(a=>a[0]==='fill').length;c.calls.length=0;
  f.g.batheResidents(34,1000);f.home.drawResident(c,r,1);assert.ok(c.calls.filter(a=>a[0]==='fill').length<dirty);
  f.$('care-scoop').dispatch('click');assert.equal(f.home.careEffects[0].type,'broomSweep');f.tick(200);assert.ok(f.home.room.ctx.calls.some(a=>a[0]==='fillText'&&a[1].includes('铲屎奖励')));
  f.tick(1000);f.tick(1800);assert.equal(f.home.careEffects.length,0);assert.equal(f.home.floatTexts.length,0);assert.equal(f.home.room.ctx.depth,0);
});

test('care markup provides button and keyboard alternatives, readable labels and at least 46px targets',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
  for(const id of ['care-bath','care-scoop','care-feed'])assert.match(html,new RegExp(`<button id="${id}"[^>]*aria-label=`));
  assert.match(css,/\.home-care-dock button\{[^}]*min-width:46px[^}]*min-height:46px/);assert.match(css,/\.home-care-bars\{[^}]*font-size:12px/);assert.match(css,/\.home-room\.bath-mode\{touch-action:none/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.home-care-dock button/);
});
