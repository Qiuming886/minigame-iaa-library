import { iconSVG } from './icons.js';
import { PERKS, DAILY_QUESTS, CHECKIN_REWARDS } from './config.js';

// H5 notebook controls. The model remains the authority for every claim.
export class RewardsView {
  constructor(model, { canOpen, reward, changed, notice, coins, start }) {
    Object.assign(this, { model, canOpen, reward, changed, notice, coins, start });
    const $ = id => document.getElementById(id); this.$ = $;
    this.perkModal=$('perk-modal'); this.modal=$('welfare-modal');
    this.perkModal.hidden=true; this.modal.hidden=true; this.tab='checkin';
    $('welfare-open').addEventListener('click',()=>this.open());
    $('welfare-close').addEventListener('click',()=>this.close());
    for(const tab of ['checkin','daily']) $('welfare-'+tab).addEventListener('click',()=>{if(!this.busy){this.tab=tab;this.render();}});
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
    for(const tab of ['checkin','daily']){$('welfare-'+tab).setAttribute('aria-selected',String(this.tab===tab));$('welfare-'+tab+'-panel').hidden=this.tab!==tab;}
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
    this.dayKey=daily.dayKey;
  }
  update() {
    const daily=this.model.refreshDaily();
    this.$('welfare-dot').hidden=!this.model.dailyAttention;
    if(!this.modal.hidden&&this.dayKey!==daily.dayKey)this.render();
    if(!this.model.needsPerk)this.perkModal.hidden=true;
  }
}
