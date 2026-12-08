import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME_THEMES, MERGE_PIGS } from '../src/config.js';
import { makeHome } from './helpers/home.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('V10.1 static entry copy uses the brief labels and preserves accessible Canvas and controls',()=>{
  const html=read('index.html');
  for(const [id,text] of Object.entries({tip:'拍草找猪 · 左右拖','home-rate':'¥0/分 · 8小时上限','home-adopt':'领养奶猪 ¥80','home-bubble':'戳一戳，或抱到家具上','home-status':'点两只同级猪合成','stamina-ad':'看视频回满体力 + 暴走','stamina-tree':'升级技能','scratch-note':'刮开涂层领大奖','scratch-all':'全刮开','scratch-close':'收下继续'})){
    const plain=html.replace(/<span data-doodle="[^"]+"[^>]*><\/span>\s*/g,'');
    const content=plain.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`));assert.equal(content?.[1],text,id);
  }
  assert.match(html,/<p class="nest-help">同级二合一 · 10% 闪光房租 ×1\.5<\/p>/);
  assert.match(html,/<p class="scratch-pool">¥188 \/ 暴走 \/ 体力 \/ 奶猪<\/p>/);
  assert.match(html,/id="home-set-progress"[^>]*tabindex="0"/);
  assert.match(read('styles.css'),/\.home-set-progress\{[^}]*white-space:nowrap;overflow-x:auto/);
});

test('V10.1 savings displays the real minute rate, switches exactly at eight hours and resets to the short defaults',t=>{
  const {g,home,$}=makeHome(t);
  g.state.home.nest.fill(0);home.renderBank();assert.equal($('home-rate').textContent,'¥0/分 · 8小时上限');
  g.state.home.nest[0]=1;g.state.home.bankSeconds=28799;home.renderBank();assert.equal($('home-rate').textContent,'¥6/分 · 8小时上限');
  g.state.home.bankSeconds=28800;home.renderBank();assert.equal($('home-rate').textContent,'¥6/分 · 已满');
  g.state.home.nest.fill(0);home.renderBank();assert.equal($('home-rate').textContent,'¥0/分 · 已满');
  home.reset();assert.equal($('home-bubble').textContent,'戳一戳，或抱到家具上');assert.equal($('home-status').textContent,'点两只同级猪合成');
});

test('V10.1 all eight nest tiers fit two short lines while accessible labels keep full names and exact income',t=>{
  const {g,home,$}=makeHome(t);g.state.home.nest=MERGE_PIGS.map(p=>p.level);home.render();
  for(const [i,{label,button}] of home.slots.entries()){
    const lines=label.textContent.split('\n');assert.equal(lines.length,2);assert.ok(lines[0].length<=10);
    assert.match(lines[0],new RegExp(`^Lv\\.${i+1} `));assert.equal(lines[1],`¥${MERGE_PIGS[i].ratePerMinute}/分`);
    assert.ok(button.attributes['aria-label'].includes(MERGE_PIGS[i].name));
  }
  assert.equal(home.slots[0].label.textContent,'Lv.1 奶猪\n¥6/分');assert.equal(home.adopt.disabled,true);
  g.state.home.nest.fill(0);g.state.wallet=80;home.render();
  assert.ok(home.slots.every(slot=>slot.label.textContent==='+ 空位'));assert.equal(home.adopt.disabled,false);assert.equal($('home-adopt').textContent,'领养奶猪 ¥80');
});

test('V10.1 theme labels show real configured bonuses, current unlock gates and total owned-set bonuses',t=>{
  const {g,home,$}=makeHome(t);g.state.wallet=1e9;
  for(const theme of HOME_THEMES){
    home.themeId=theme.id;g.state.stage=1;home.render();
    const core=`${theme.name} 0/6 · 齐套房租 +${Math.round((theme.rentMultiplier-1)*100)}% / 砸猪 +${Math.round(theme.smashBonus*100)}%`;
    assert.equal($('home-set-progress').textContent,core+(theme.unlockStage>1?` · 第${theme.unlockStage}关解锁`:''));
    g.state.stage=theme.unlockStage;home.render();assert.equal($('home-set-progress').textContent,core);
  }
  g.state.stage=16;for(const {spec} of home.cards)g.buyFurniture(spec.id,1000);home.render();
  assert.equal($('home-bonds').textContent,'总加成：房租 ×3.25 · 砸猪 +85%');
  assert.match($('home-set-progress').textContent,/6\/6/);assert.match($('home-set-progress').attributes['aria-label'],/羁绊已生效/);
});

test('V10.1 furniture retains all four short states and exact price/rent; equipped items remain removable',t=>{
  const {g,home}=makeHome(t);g.state.wallet=1e9;
  for(const theme of HOME_THEMES){
    home.themeId=theme.id;g.state.stage=1;home.render();
    for(const card of home.cards.filter(c=>c.spec.themeId===theme.id)){
      const {button,label,spec}=card,lines=label.textContent.split('\n');assert.equal(lines.length,3);
      assert.equal(lines[0],spec.name);assert.equal(lines[1],`¥${spec.price.toLocaleString('zh-CN')} · +¥${spec.ratePerMinute.toLocaleString('zh-CN')}/分`);
      assert.equal(lines[2],theme.unlockStage>1?`第${theme.unlockStage}关解锁`:'购买');
      assert.equal(button.disabled,theme.unlockStage>1);
    }
  }
  g.state.stage=12;home.themeId='forest';const card=home.cards[0];g.buyFurniture(card.spec.id,1000);home.render();
  assert.equal(card.label.textContent.split('\n')[2],'已装');assert.equal(card.button.disabled,false);assert.match(card.button.attributes['aria-label'],/点击卸下/);
  card.button.dispatch('click');assert.equal(card.label.textContent.split('\n')[2],'换上');assert.ok(g.state.home.ownedItems.includes(card.spec.id));
  const wallet=g.state.wallet;card.button.dispatch('click');assert.equal(card.label.textContent.split('\n')[2],'已装');assert.equal(g.state.wallet,wallet);
});
