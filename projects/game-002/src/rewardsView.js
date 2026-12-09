import { drawBountyPig } from './doodleStage.js';
import { iconSVG } from './icons.js';
import { PERKS, DAILY_QUESTS, CHECKIN_REWARDS } from './config.js';

// H5 notebook controls. The model remains the authority for every claim.
export class RewardsView {
  constructor(model, { canOpen, reward, changed, notice, coins, start, hit=()=>{} }) {
    Object.assign(this, { model, canOpen, reward, changed, notice, coins, start, hit });
    const $ = id => document.getElementById(id); this.$ = $;
    this.perkModal=$('perk-modal'); this.modal=$('welfare-modal');
    this.perkModal.hidden=true; this.modal.hidden=true; this.tab='checkin';
    $('welfare-open').addEventListener('click',()=>this.open());
    $('welfare-close').addEventListener('click',()=>this.close());
    for(const tab of ['checkin','daily','supply']) $('welfare-'+tab).addEventListener('click',()=>{if(!this.busy){this.tab=tab;this.render();}});
    $('bounty-hit').addEventListener('click',()=>this.hitBounty());
    $('perk-all').addEventListener('click',()=>this.all());
    $('checkin-claim').addEventListener('click',()=>this.checkIn());
    $('checkin-double').addEventListener('click',()=>this.checkIn(true));
  }
  get blocking() { return !this.modal.hidden || !this.perkModal.hidden && this.model.needsPerk; }
  get activeModal() { return !this.modal.hidden ? this.modal : !this.perkModal.hidden && this.model.needsPerk ? this.perkModal : null; }
  openPerks() {
    if(!this.model.needsPerk)return;
    this.model.rollPerks(); this.perkModal.hidden=false;
    const list=this.$('perk-choices'); list.replaceChildren();
    for(const id of this.model.state.perkChoices){
      const p=PERKS.find(p=>p.id===id),button=document.createElement('button');
      button.className='perk-choice';button.innerHTML=`<b>${iconSVG(p.icon)} ${p.name}</b><small>${p.note}</small>`;
      button.addEventListener('click',()=>{if(!this.busy&&this.model.pickPerk(id))this.finishPick();});list.append(button);
    }
    list.children[0]?.focus();this.changed();
  }
  finishPick() { this.perkModal.hidden=true;this.start();this.changed();this.$('stage').focus(); }
  async all() {
    if(this.busy||!this.model.needsPerk||this.perkModal.hidden)return;
    this.busy=true;this.$('perk-all').disabled=true;
    try{if(await this.reward()&&this.model.pickAllPerks())this.finishPick();}
    finally{this.busy=false;this.$('perk-all').disabled=false;}
  }
  open(returnFocus=this.$('welfare-open')) {
    if(this.blocking||!this.canOpen())return;
    this.returnFocus=returnFocus;this.modal.hidden=false;this.$('welfare-open').setAttribute('aria-expanded','true');this.render();this.$('welfare-close').focus();
  }
  close() { if(this.busy)return;this.modal.hidden=true;this.$('welfare-open').setAttribute('aria-expanded','false');this.returnFocus?.focus();this.changed(); }
  reset() { this.modal.hidden=true;this.perkModal.hidden=true; }
  async checkIn(double=false) {
    if(this.busy||this.modal.hidden||!this.model.canCheckIn())return;
    this.busy=true;this.render();
    try {
      if(double&&!await this.reward())return;
      const r=this.model.claimCheckIn(double?2:1);
      if(r.ok){this.notice(`第 ${r.day} 天已领：${r.reward.name}`);if(r.coinsGranted)this.coins(r.coinsGranted);this.changed();}
    } finally {this.busy=false;this.render();}
  }
  render() {
    const $=this.$,s=this.model.state,daily=this.model.refreshDaily();
    for(const tab of ['checkin','daily','supply']){$('welfare-'+tab).setAttribute('aria-selected',String(this.tab===tab));$('welfare-'+tab+'-panel').hidden=this.tab!==tab;}
    const rows=$('checkin-days');rows.replaceChildren();
    const can=this.model.canCheckIn();
    rows.className='checkin-grid';
    CHECKIN_REWARDS.forEach((r,i)=>{
      const row=document.createElement('div'),claimed=i<s.checkin.days,today=can&&i===s.checkin.days;
      row.className=`checkin-card${i===6?' checkin-day7':''} ${claimed?'claimed':today?'today':'locked'}`;
      row.setAttribute('data-day',String(i+1));
      const label=r.coins?`¥${r.coins.toLocaleString('zh-CN')}${r.staminaFull?' + 开局暴走':''}`:r.pigLevel?`Lv.${r.pigLevel} 小猪`:'体力补满 + 暴走';
      row.innerHTML=`<small>第 ${i+1} 天${i===6?' · 逆袭大奖':''}</small>${iconSVG(r.pigLevel?'pig':r.staminaFull&&!r.coins?'bolt':'coin')}<b>${label}</b>${claimed?'<em class="checkin-stamp">已领</em>':today?'<em class="checkin-badge">今日可领</em>':''}`;
      rows.append(row);
    });
    $('checkin-claim').textContent=can?'领取今日奖励':s.checkin.days===7?'七日已领完':'今日已签到';
    $('checkin-claim').disabled=$('checkin-double').disabled=this.busy||!can;
    const quests=$('daily-quests');quests.replaceChildren();
    for(const q of DAILY_QUESTS){
      const row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');row.className='daily-quest';
      label.innerHTML=`<b>${q.name}</b><small>${daily.progress[q.id]}/${q.target} · ${q.coins?iconSVG('coin')+' +¥'+q.coins.toLocaleString('zh-CN'):'体力 +'+q.stamina}</small>`;
      const claimed=daily.claimed.includes(q.id);button.textContent=claimed?'已领取':daily.progress[q.id]>=q.target?'领取':'未完成';
      button.disabled=this.busy||claimed||daily.progress[q.id]<q.target;
      button.addEventListener('click',()=>{if(this.busy||this.modal.hidden)return;const r=this.model.claimDailyQuest(q.id);if(r.ok){if(r.coins)this.coins(r.coins);this.notice(r.coins?`+¥${r.coins.toLocaleString('zh-CN')}`:`体力 +${r.stamina}`);this.changed();this.render();}});
      row.append(label,button);quests.append(row);
    }
    this.renderSupply();
    this.dayKey=daily.dayKey;
    this.hour=new Date(Date.now()).getHours();
  }
  renderSupply() {
    const $=this.$, meals=$('meal-cards');meals.replaceChildren();
    for(const meal of this.model.mealStatus()){
      const card=document.createElement('div'), label=document.createElement('strong'), note=document.createElement('small'), button=document.createElement('button');
      card.className='meal-card';label.textContent=meal.name;note.textContent=meal.note;
      button.textContent=meal.claimed?'已领':meal.active?'领补贴':'未到点';button.disabled=this.busy||meal.claimed||!meal.active;
      button.addEventListener('click',()=>{
        if(this.busy||this.modal.hidden)return;
        const r=this.model.claimMeal(meal.id);if(!r)return;
        this.notice(`体力 +${r.stamina}${r.coins?' · +¥'+r.coins:''}`);if(r.coins)this.coins(r.coins);this.renderSupply();this.changed();
      });card.append(label,note,button);meals.append(card);
    }
    const spec=this.model.dailyBounty(),b=this.model.state.bounty;
    $('bounty-name').textContent=spec.name;$('bounty-tagline').textContent=spec.tagline;
    $('bounty-hit').disabled=this.busy||spec.cleared;
    $('bounty-hit').setAttribute('aria-label',spec.cleared?'今日已归案':b.active?'砸通缉猪':'开始零体力追债');
    $('bounty-action').textContent=spec.cleared?'今日已归案':b.active?'继续砸！':'点猪开砸 · 0 体力';
    $('bounty-hp').max=b.maxHp||spec.hp;$('bounty-hp').value=spec.cleared?0:b.maxHp?b.hp:spec.hp;
    $('bounty-reward').textContent=`赏金 ¥${(b.reward||spec.reward).toLocaleString('zh-CN')}`;
    if(this.bountyDay!==spec.dayKey){this.bountyDay=spec.dayKey;this.bountyHitAt=undefined;$('bounty-feedback').textContent='点通缉猪开砸，每天一份赏金';}
    if(spec.cleared)$('bounty-feedback').textContent='赏金已到账，明天再来追债！';
    this.drawBounty();
  }
  hitBounty() {
    if(this.busy||this.modal.hidden||this.tab!=='supply')return;
    if(!this.model.startBounty())return;
    const result=this.model.hitBounty();if(!result)return;
    this.hit();this.bountyHitAt=performance.now();
    this.$('bounty-feedback').textContent=result.defeated?`追债成功！赏金 +¥${result.reward}`:`砸掉 ${result.dmg} HP · 掉落 +¥${result.spill}`;
    if(result.defeated){this.coins(result.reward);this.notice(`追债成功！赏金 +¥${result.reward}`);}
    this.renderSupply();this.changed();
  }
  drawBounty() {
    if(this.modal.hidden||this.tab!=='supply')return;
    const canvas=this.$('bounty-art'),c=canvas.getContext('2d');if(!c)return;
    const b=this.model.state.bounty,now=performance.now()/1000;
    c.save();c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,280,116);
    drawBountyPig(c,{time:now,hitAge:this.bountyHitAt===undefined?Infinity:now-this.bountyHitAt/1000,reduced:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,defeated:b.cleared,skin:this.model.state.weaponSkin,tier:this.model.weaponTier,specId:b.specId||this.model.dailyBounty().id});c.restore();
  }
  update() {
    const daily=this.model.refreshDaily();
    this.$('welfare-dot').hidden=!this.model.dailyAttention;
    if(!this.modal.hidden&&(this.dayKey!==daily.dayKey||this.hour!==new Date(Date.now()).getHours()))this.render();
    this.drawBounty();
    if(!this.model.needsPerk)this.perkModal.hidden=true;
  }
}
