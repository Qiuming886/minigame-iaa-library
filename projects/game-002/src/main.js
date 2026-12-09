import { iconSVG, hydrateIcons } from './icons.js';
import { journeySVG, WIN_CELEBRATION_SECONDS } from './journey.js';
import { GameModel, SAVE_KEY } from './model.js';
import { resultWon, PIGS, SKILLS, BGM_TRACKS, THEMES, rankFor, SHINY_MESSAGE } from './config.js';
import { IAAAdapter } from './iaa.js';
import { GameAudio } from './audio.js';
import { VFX2D } from './vfx2d.js';
import { DoodleStage, HIT_STOP } from './doodleStage.js';
import { drawHomeUnlockPreview, drawResultHero } from './homeArt.js';
import { HomeView } from './homeView.js';
import { EventView } from './eventView.js';
import { RoadmapView } from './roadmapView.js';
import { RewardsView } from './rewardsView.js';
import { AlbumView } from './albumView.js';
import { TitleView } from './titleView.js';
import { nextGoalFor } from './progression.js';

const $ = id => document.getElementById(id);
hydrateIcons(document);
const els = { game: $('game'), stage: $('stage'), wallet: $('wallet'), combo: $('combo'),
  name: $('bill-name'), stageLabel: $('stage-label'), timer: $('timer'), fill: $('progress-fill'),
  progress: $('progress-label'), tip: $('tip'), result: $('result'), resultTitle: $('result-title'),
  resultDesc: $('result-desc'), stamp: $('paid-stamp'), extend: $('extend'), skills: $('skills'),
  stamina: $('stamina'), staminaCount: $('stamina-count'), staminaHudTimer: $('stamina-hud-timer'),
  staminaModal: $('stamina-modal'), staminaTitle: $('stamina-title'), staminaDescription: $('stamina-description'),
  staminaNext: $('stamina-next'), staminaModalTimer: $('stamina-modal-timer'), staminaSkills: $('stamina-skills'),
  staminaReturn: $('stamina-return'), staminaAd: $('stamina-ad'), staminaTree: $('stamina-tree'),
  pawSub: $('paw-sub'), shockSub: $('shock-sub'), blastSub: $('blast-sub'),
  panLeft: $('pan-left'), panRight: $('pan-right'), panorama: $('panorama'),
  albumToast: $('toast'), albumResult: $('album-result'), albumStamina: $('album-stamina') };

let saved = null;
try { saved = localStorage.getItem(SAVE_KEY); } catch {}
const model = new GameModel(saved);
const roadmap = new RoadmapView(model,{onChange:retentionChanged});
const album = new AlbumView(model,{onChange:retentionChanged});
let title;
const settingsModal=$('settings-modal');settingsModal.hidden=true;
const homeUnlockModal=$('home-unlock-modal');homeUnlockModal.hidden=true;
let settingsReturnFocus=null;
let titleResumePending=model.state.phase==='playing', titleShortcutActive=false;
els.staminaModal.hidden = true;els.result.hidden=true;
const scene = new DoodleStage($('scene'));
const vfx = new VFX2D($('vfx'));
const audio = new GameAudio({ synthBgm: true, tracks: BGM_TRACKS });
const iaa = new IAAAdapter();
let hitstop = 0, previous = performance.now(), previousSave = 0;
let pointer = null, lastTargets = new Map();
let albumToastTimer, home, eventView, rewards, adBusy = false, pageHidden = false;
scene.sync(model.state);

function save() { try { localStorage.setItem(SAVE_KEY, model.save()); } catch {} }
function at(x, y) { const r = vfx.canvas.getBoundingClientRect(); return { x: x-r.left, y: y-r.top }; }
function pigPoint(pig) { const p = scene.project(pig.x, 1.25, pig.z); return at(p.x, p.y); }
function countdown(ms) { const seconds = Math.ceil(ms / 1000); return `${String(Math.floor(seconds / 60)).padStart(2,'0')}:${String(seconds % 60).padStart(2,'0')}`; }
function openStamina() {
  if (!homeUnlockModal.hidden || !settingsModal.hidden || album.isOpen || rewards?.blocking || home?.isOpen || roadmap.isOpen || adBusy || !title?.visible&&(eventView?.blocking || model.state.events.active)) return;
  model.recoverStamina();
  els.staminaModal.hidden = false;
  els.staminaSkills.hidden = true;
  updateHUD();
  $('stamina-close').focus();
}
function closeStamina() { els.staminaModal.hidden = true; }
const coinPill = els.wallet.closest('.coin-pill');
let bumpTimer = null, impactTimer = null;
function impactShake() {
  els.stage.classList.remove('impact-shake');void els.stage.offsetWidth;els.stage.classList.add('impact-shake');
  clearTimeout(impactTimer);impactTimer=setTimeout(()=>els.stage.classList.remove('impact-shake'),120);
}
function walletTarget() {
  const target=coinPill?.querySelector?.('.coin-icon')||coinPill||els.wallet;
  const r=target.getBoundingClientRect();
  return at(r.left+r.width*.5,r.top+r.height*.5);
}
function bumpWallet(index=0) {
  audio.play('coinLand',index);
  if (!coinPill) return;
  coinPill.classList.remove('bump');
  void coinPill.offsetWidth;
  coinPill.classList.add('bump');
  clearTimeout(bumpTimer);
  bumpTimer = setTimeout(() => coinPill.classList.remove('bump'), 160);
}

function handle(events, impactPoint = null, fromHome = false) {
  if (!events?.length) return;
  if(!fromHome)home?.acquisitionFeedback(events);
  for (const event of events) {
    if(event.kind==='feverStart'){audio.setMode('rush');audio.play('jackpot');}
    if (['freezeTime','magnetBurst','phaseMiss','bossPinata','bossBreak'].includes(event.kind)) {
      const p=pigPoint(event.pig),wt=walletTarget();
      const text={freezeTime:'冰冻 +2.5秒!',magnetBurst:'财神显灵!',phaseMiss:'溜了!',bossPinata:'喷金币!',bossBreak:'BOSS 爆金!'}[event.kind];
      vfx.text(p.x,p.y-40,text,event.kind==='bossBreak'?32:23,event.kind==='freezeTime'?'#458fac':'#a66a20');
      if(['magnetBurst','bossPinata'].includes(event.kind)){vfx.coinFlight(p.x,p.y,wt.x,wt.y,12,bumpWallet);audio.play('coin');}
      if(event.kind==='bossBreak'){scene.shake();scene.shock();impactShake();vfx.burst(p.x,p.y,'blast');audio.play('coinShower');}
    }
    if (event.shiny) { showNotice(SHINY_MESSAGE);const r=els.game.getBoundingClientRect();vfx.text(r.width/2,r.height*.4,SHINY_MESSAGE,20); }
    if (event.kind === 'shieldBreak') {
      const p=pigPoint(event.pig);scene.popHelmet(event.pig);audio.play('clang');
      if(event.hamster)scene.hamsterAttack(event.pig);
      vfx.burst(p.x,p.y,'shieldBreak');
    }
    if (event.kind === 'trapHit'|| event.kind === 'trapDeflect'|| event.kind === 'trapClear') {
      const p=pigPoint(event.trap);scene.popTrap(event.trap);
      if(event.kind==='trapHit'){audio.play('trap');impactShake();vfx.burst(p.x,p.y,'trapHit');}
      else if(event.kind==='trapDeflect'){
        audio.play('crit');audio.play('coin');vfx.burst(p.x,p.y,'trapDeflect');
        const wt=walletTarget();vfx.coinFlight(p.x,p.y,wt.x,wt.y,7,bumpWallet);
      }else vfx.burst(p.x,p.y,'flush');
    }
    if (event.kind === 'capture') {
      scene.capture(event.pig); const p=pigPoint(event.pig);vfx.burst(p.x,p.y,'flush');vfx.text(p.x,p.y-45,'带回小屋!',23);audio.play('capture');
    }
    if (event.kind === 'nurseryFull') { const r=els.game.getBoundingClientRect();vfx.text(r.width/2,r.height*.48,'育儿补贴 +¥60',23); }
    if (event.kind === 'scratchReward') { const r=els.game.getBoundingClientRect();vfx.burst(r.width/2,r.height*.46,'flush');vfx.text(r.width/2,r.height*.38,event.name,23);audio.play('jackpot');audio.play('coinShower'); }
    if (event.kind === 'rainCash') {
      const r=els.stage.getBoundingClientRect(),p=at(r.left+event.item.x*r.width,r.top+event.y*r.height),wt=walletTarget();
      vfx.coinFlight(p.x,p.y,wt.x,wt.y,5,bumpWallet);vfx.text(p.x,p.y-25,'+¥'+event.item.amount,21);audio.play('coin');
    }
    if (event.kind === 'rainBomb') { els.stage.classList.add('rain-shake');setTimeout(()=>els.stage.classList.remove('rain-shake'),400);audio.play('bomb'); }
    if (event.kind === 'babySpawn') { showNotice('奶猪来啦！点击活捉，带回小屋'); }
    if (event.kind === 'hit') {
      impactShake();
      scene.markImpact(event.pig);hitstop=Math.max(hitstop,HIT_STOP);
      const p = pigPoint(event.pig); if (event.hamster) scene.hamsterAttack(event.pig);
      vfx.burst(impactPoint?.x??p.x, impactPoint?.y??p.y, model.weaponTier >= 3 || model.furyActive ? 'paw': 'hit', model.state.combo);

      audio.play('hit');if(event.crit)audio.play('crit');else if(model.weaponTier>=3||model.furyActive)audio.play('paw');
    }
    if (event.kind === 'break') {
      const p = pigPoint(event.pig), wt = walletTarget();
      scene.explode(event.pig, event.pig.type === 'gold'? 8 : 6, 0);
      vfx.coinFlight(p.x, p.y, wt.x, wt.y, event.pig.type === 'gold'? 10 : event.pig.type === 'disguise'|| event.pig.type === 'runner'? 10 : 7, bumpWallet);
      vfx.burst(p.x, p.y, ['gold','bomb'].includes(event.pig.type) ? 'bigbreak': 'break', model.state.combo, event.amount);
      audio.play(event.pig.type === 'bomb'? 'bomb': 'break');if(['gold','crystal','freezer','magnet','ghost','boss'].includes(event.pig.type)||Math.random()<0.28)audio.play('oink');
      hitstop = Math.max(hitstop, HIT_STOP);
      const praise = { 5: '手感起飞!', 10: '老板都怕你!', 15: '这波血赚!', 20: '暴富之神!'}[model.state.combo];
      if (praise) { const r = els.game.getBoundingClientRect(); vfx.text(r.width / 2, r.height * .26, praise, 26, '#c75255'); }
    }
    if (event.kind === 'coins') {
      audio.play('coin', model.state.combo);
      if (!event.pig && !events.some(e=>e.kind==='rainCash')) { const r=els.game.getBoundingClientRect(),wt=walletTarget();vfx.coinFlight(r.width/2,r.height*.45,wt.x,wt.y,7,bumpWallet); }
      if (event.pig && event.amount > 0 && !events.some(e => e.kind === 'break'&& e.pig.id === event.pig.id)) {
        const p = pigPoint(event.pig), wt = walletTarget();
        vfx.coinFlight(p.x, p.y, wt.x, wt.y, Math.min(4, Math.max(2, Math.ceil(event.amount / 6))), bumpWallet);
      }
    }
    if (event.kind === 'cover') { const p = pigPoint(event.cover); vfx.rustle(p.x,p.y); audio.play('rustle'); }
    if (event.kind === 'emptyCover'&& event.creature) { const p = pigPoint(event.cover); vfx.creature(p.x,p.y,event.creature); }
    if (event.kind === 'flush') { const p = pigPoint(event.pig); if(event.hamster)scene.hamsterAttack(event.cover); vfx.text(p.x+(p.x<vfx.w/2?58:-58),p.y-58,event.pig.type==='disguise'?'被发现了!':'别砸我!',19); vfx.burst(p.x,p.y,'flush',model.state.combo); audio.play('flush');if(Math.random()<.38)audio.play('oink'); }
    if (event.kind === 'albumUnlock') { showAlbumToast(event.name); renderAlbum(); }
    if (event.kind === 'chain') { const p = pigPoint(event.pig); vfx.burst(p.x, p.y, 'hit', model.state.combo); }
    if (event.kind === 'fury') { const p = at(window.innerWidth/2, window.innerHeight/2); vfx.burst(p.x,p.y,'paw',model.state.combo); vfx.text(p.x,p.y-60,'猫爪暴走!!',40); audio.play('paw'); }
    if (event.kind === 'shock'|| event.kind === 'blast') {
      if (event.kind === 'shock') scene.shock();
      const r = els.stage.getBoundingClientRect(), p = at(r.left+r.width/2,r.top+r.height/2);
      vfx.burst(p.x,p.y,event.kind === 'blast'? 'blast': 'break',model.state.combo);
      audio.play(event.kind === 'blast'? 'bomb': 'paw');
    }
    if (event.kind === 'settle') beginResult(event.paid);
    if (event.kind === 'staminaEmpty') openStamina();
  }
  scene.sync(model.state); if(canUpdateEvents())eventView?.update(performance.now()); if(home?.isOpen)home.render(); updateHUD(); save();
}

const hudMemo = {};
function setText(el, key, value) { if (hudMemo[key] !== value) { hudMemo[key] = value; el.textContent = value; } }
function setHTML(el, key, value) { if (hudMemo[key] !== value) { hudMemo[key] = value; el.innerHTML = value; } }

function updateHUD() {
  const s = model.state, bill = model.bill;
  const onTitle = title?.visible || titleResumePending;
  const targetMode = onTitle || !settingsModal.hidden || album.isOpen || rewards?.blocking || home?.isOpen || roadmap.isOpen || s.phase==='settled'|| eventView?.blocking || !els.staminaModal.hidden ? 'chill': s.fever>0 || s.fury>0 || s.combo>=12 || (s.phase==='playing'&& s.time<=6) ? 'rush': 'play';
  if (hudMemo.mode !== targetMode) { hudMemo.mode = targetMode; audio.setMode(targetMode); }
  rewards?.update();
  album.render();
  $('home-dot').hidden = !model.homeAttention;
  $('capture-net').hidden = s.phase === 'settled'|| !!s.events.active || !s.pigs.some(p=>p.type==='baby');
  const skillsBlocked = album.isOpen||rewards?.blocking||!!s.events.active||eventView?.blocking||home?.isOpen||roadmap.isOpen||adBusy;
  if (hudMemo.skillsBlocked !== skillsBlocked) { hudMemo.skillsBlocked = skillsBlocked; for(const id of ['paw','shock','blast'])$(id).disabled=skillsBlocked; }
  if (!onTitle) {
    const hints = scene.getHints();
    for (const [side, button] of [['left',els.panLeft],['right',els.panRight]]) {
      button.hidden = !hints[side];
      if (hints[side]) {
        const lbl = `向${side==='left'?'左':'右'}寻找${hints[side].label}`;
        if (hudMemo['hint_'+side] !== lbl) { hudMemo['hint_'+side] = lbl; button.setAttribute('aria-label', lbl); }
      }
    }
    const camVal = String(Math.round(scene.cameraX));
    if (document.activeElement !== els.panorama && hudMemo.camVal !== camVal) {
      hudMemo.camVal = camVal; els.panorama.value = camVal;
      els.panorama.setAttribute('aria-valuetext', `${Math.round(scene.cameraX/290*100)}%，左中右全景`);
    }
  }
  const recovery = s.stamina < 5 ? countdown(model.staminaCountdownMs) : '';
  const stamKey = `${s.stamina}|${recovery}`;
  if (hudMemo.stamKey !== stamKey) {
    hudMemo.stamKey = stamKey;
    els.staminaCount.textContent = `${s.stamina}/5`;
    els.staminaHudTimer.hidden = !recovery; els.staminaHudTimer.textContent = recovery;
    els.stamina.setAttribute('aria-label', `体力 ${s.stamina}/5${recovery ? `，${recovery} 后恢复 1 点` : ''}，查看恢复方式`);
    els.staminaTitle.textContent = s.stamina ? '体力补给站': '体力耗尽啦！';
    els.staminaDescription.textContent = `当前体力 ${s.stamina}/5 · 每 12 分钟免费恢复 1 点`;
    els.staminaNext.hidden = !recovery; els.staminaModalTimer.textContent = recovery || '00:00';
  }
  setText(els.wallet, 'wallet', `¥${Math.floor(s.wallet).toLocaleString('zh-CN')}`);
  setText(els.combo, 'combo', `${s.combo} 连砸`); els.combo.classList.toggle('hot', s.combo >= 10);
  setHTML(els.name, 'name', `<em class="hud-stage-tag">第 ${s.stage} 关</em> ${bill.name}`);
  setText(els.stageLabel, 'stageLabel', `第 ${s.stage} 张账单 · ${model.theme.name}`);
  setText($('rank-title'), 'rankTitle', rankFor(s.stage));
  setText(els.timer, 'timer', String(Math.ceil(s.time)).padStart(2, '0'));
  els.timer.classList.toggle('urgent', s.phase === 'playing'&& s.time <= 6);
  const pct = `${Math.min(100, s.earned / bill.target * 100)}%`;
  if (hudMemo.fill !== pct) { hudMemo.fill = pct; els.fill.style.width = pct; }
  setHTML(els.progress, 'progress', `${iconSVG('coin')} ¥${Math.floor(s.earned).toLocaleString('zh-CN')} / ¥${bill.target.toLocaleString('zh-CN')}`);
  els.tip.hidden = s.phase !== 'ready';
  setText(els.tip, 'tip', '拍草找猪 · 左右拖');
  if(s.phase==='settled'){
    const resKey=`${s.result}|${s.earned}|${Math.floor(s.wallet)}|${s.adDoubled}|${s.stage}`;
    if(hudMemo.resKey!==resKey){hudMemo.resKey=resKey;renderResultSummary(s.result);}
  } else hudMemo.resKey='';
  setText(els.pawSub, 'pawSub', s.fury > 0 ? `暴走 ${Math.ceil(s.fury)}秒` : s.charge >= 55 ? '已充能！': `视频补充 · ${s.charge}%`);
  setText(els.shockSub, 'shockSub', s.shockCooldown > 0 ? `冷却 ${Math.ceil(s.shockCooldown)}秒` : '随时可用');
  setText(els.blastSub, 'blastSub', s.charge >= 100 ? '已充能！': `视频补充 · ${s.charge}%`);
  const pawReady = s.charge >= 55, blastReady = s.charge >= 100;
  if (hudMemo.pawReady !== pawReady) { hudMemo.pawReady = pawReady; $('paw').setAttribute('aria-label',pawReady?'释放猫爪暴走':'看激励视频补充能量，释放猫爪暴走'); $('paw').classList.toggle('ready', pawReady); }
  if (hudMemo.blastReady !== blastReady) { hudMemo.blastReady = blastReady; $('blast').setAttribute('aria-label',blastReady?'释放爆屏技能':'看激励视频补充能量，释放爆屏技能'); $('blast').classList.toggle('ready', blastReady); }
}

function renderAlbum() {
  const unlocked = model.state.album;
  const markup = `<strong>${iconSVG('book')} 小猪图鉴 ${unlocked.length}/${Object.keys(PIGS).length}</strong><span>${Object.entries(PIGS).map(([type,spec])=>`<i class="${unlocked.includes(type)?'found':'unknown'}" title="${unlocked.includes(type)?spec.name:'未发现'}">${unlocked.includes(type)?spec.name:'???'}</i>`).join('')}</span>`;
  els.albumResult.innerHTML = `${iconSVG('book')} 图鉴 ${unlocked.length}/${Object.keys(PIGS).length}`; els.albumStamina.innerHTML = markup;
}
function retentionChanged(message){save();scene.sync(model.state);updateHUD();title?.update(performance.now());showNotice(message);}

function showNotice(message, duration = 2200) {
  els.albumToast.textContent=message;els.albumToast.hidden=false;clearTimeout(albumToastTimer);
  albumToastTimer=setTimeout(()=>{els.albumToast.hidden=true;},duration);
}
function announceNewPig() { const message=model.takePigIntro();if(message){showNotice(message,5000);save();} }
function showAlbumToast(name) {
  els.albumToast.textContent = `新发现：${name} · 金币收益永久 +5%`;
  els.albumToast.hidden = false; clearTimeout(albumToastTimer);
  albumToastTimer = setTimeout(()=>{ els.albumToast.hidden = true; },2200);
}

let lastSpeedBonus = 0, celebrationRemaining = 0, resultEarnedKey='';
let resultOpenAt = null, resultClockAt = 0, resultDisplayedEarned = null, resultCountDone = true;
const resultMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const resultHero = $('result-hero');
$('result-earned').addEventListener('animationend',event=>{
  if(event.animationName==='earned-pop')$('result-earned').classList.remove('resultEarnedPop');
});
function drawResultFrame(now) {
  if(els.result.hidden || resultOpenAt === null)return;
  const reducedMotion = resultMotion?.matches === true;
  const elapsed = Math.max(0, (now-resultOpenAt)/1000);
  const c=resultHero.getContext('2d');
  c.clearRect(0,0,resultHero.width,resultHero.height);
  drawResultHero(c,resultWon(model.state.result),elapsed,reducedMotion,resultHero.width,resultHero.height);
  if(!resultCountDone){
    // A frozen test/host clock must never leave the earnings stuck at zero.
    const snap=reducedMotion||performance.now()<=resultClockAt;
    const progress=snap?1:Math.min(1,elapsed/.55);
    resultDisplayedEarned=Math.floor(model.state.earned*(1-(1-progress)**3));
    if(progress===1){
      resultCountDone=true;resultDisplayedEarned=null;
      if(!snap)$('result-earned').classList.add('resultEarnedPop');
    }
    renderResultSummary(model.state.result);
  }
}

function beginResult(paid){
  paid=resultWon(paid);
  if(!els.result.hidden||celebrationRemaining>0)return;
  pointer=null;scene.endPan();
  if(!paid){audio.play('lose');showResult(false);return;}
  celebrationRemaining=WIN_CELEBRATION_SECONDS;
  const r=els.game.getBoundingClientRect();vfx.celebrate(r.width/2,r.height*.43);audio.play('win');audio.play('oink');
}
let billClearedNotified = false;
function finishEarlyWin(){
  const s=model.state;
  if(s.phase!=='playing'||s.earned<model.bill.target){billClearedNotified=false;return;}
  if(!billClearedNotified&&!s.events.active){
    billClearedNotified=true;
    showNotice('账单已还清！剩余时间继续狂砸赚外快！', 2600);
  }
}
function renderResultSummary(paid) {
  paid=resultWon(paid);
  const stars=paid?(model.state.result?.stars||model.state.stageStars[model.state.stage]||1):0;
  const starRow=$('result-stars');starRow.hidden=!paid;
  const starKey=String(stars);
  if(starRow.getAttribute?.('data-stars')!==starKey){
    starRow.setAttribute('data-stars',starKey);starRow.setAttribute('aria-label',`${stars} / 3 星`);
    starRow.innerHTML=Array.from({length:3},(_,i)=>`<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="${i<stars?'#f5cc5d':'none'}" stroke="#5c3d28" stroke-width="1.8" stroke-linejoin="round" d="M16 3 20 11 29 12 23 19 24 28 16 24 7 28 9 18 2 12 12 10Z"/></svg>`).join('')+`<small>${stars===3?'完美还清！':stars===2?'超额 135% · 再冲 3 星':'超额 135% 得 2 星 · 175% 或 15 连击得 3 星'}</small>`;
  }
  $('home-unlock-banner').hidden=!(paid && model.state.stage===1 && !model.state.tutorial.homeVisited);
  $('double-earnings').hidden=!paid;
  $('double-earnings').disabled=adBusy||model.state.adDoubled||model.state.earned<=0;
  const doubleLabel=`${iconSVG('video')} ${model.state.adDoubled?'本局金币已翻倍':'本局金币 ×2'}`;
  if($('double-earnings').innerHTML!==doubleLabel)$('double-earnings').innerHTML=doubleLabel;
  $('result-rank').textContent = rankFor(model.state.stage);
  $('rank-promotion').hidden = !model.state.rankPromotion;
  $('rank-promotion').textContent = model.state.rankPromotion ? `晋升新头衔：${model.state.rankPromotion}！` : '';
  const bonus = paid && lastSpeedBonus > 0 ? `（含省时奖 ¥${lastSpeedBonus.toLocaleString('zh-CN')}）` : '';
  const displayed=resultDisplayedEarned??Math.floor(model.state.earned);
  $('result-earned').setAttribute('aria-label',`本局获得 +¥${Math.floor(model.state.earned).toLocaleString('zh-CN')}，钱包 ¥${Math.floor(model.state.wallet).toLocaleString('zh-CN')}${bonus}`);
  const earnedKey=[displayed,model.state.wallet,bonus].join('|');
  if(earnedKey!==resultEarnedKey){
    resultEarnedKey=earnedKey;
    $('result-earned').innerHTML=`<div>${iconSVG('coin')}<strong>+¥${displayed.toLocaleString('zh-CN')}</strong></div><span class="result-wallet">钱包 ¥${Math.floor(model.state.wallet).toLocaleString('zh-CN')}</span>`;
    $('result-earned').innerHTML+=bonus?`<small>${bonus}</small>`:'';
  }
  els.resultDesc.textContent = `本局 ¥${Math.floor(model.state.earned).toLocaleString('zh-CN')}${bonus} · 钱包 ¥${Math.floor(model.state.wallet).toLocaleString('zh-CN')}${paid?'':' · 升级再战'}`;
}

function showResult(paid) {
  paid=resultWon(paid);
  els.result.hidden = false;
  resultOpenAt=previous;resultClockAt=performance.now();resultCountDone=resultMotion?.matches===true;
  resultDisplayedEarned=resultCountDone?null:0;resultEarnedKey='';
  $('result-earned').classList.remove('resultEarnedPop');
  const dpr=Math.max(1,window.devicePixelRatio||1);
  resultHero.width=Math.round(260*dpr);resultHero.height=Math.round(96*dpr);
  drawResultHero(resultHero.getContext('2d'),paid,0,resultCountDone,resultHero.width,resultHero.height);
  if(performance.now()<=resultClockAt){resultCountDone=true;resultDisplayedEarned=null;}
  $('result-journey').innerHTML=journeySVG(model.state);
  $('result-journey').setAttribute('aria-label',paid?`第 ${model.state.stage} 关已还清，前往第 ${model.state.stage+1} 关，查看完整路线`:'本关再战，查看完整路线');
  const nextTheme=THEMES[model.state.stage%THEMES.length];
  $('result-roadmap').textContent=`下一站：${nextTheme.name} · 看路线 ▸`;
  $('result-roadmap').setAttribute('aria-label',nextGoalFor(model.state));
  els.stamp.classList.toggle('failed', !paid);
  els.stamp.innerHTML = paid ? '已还清<br>PAID!': '差一点!';
  $('next').textContent = paid ? '解锁下一张账单 →': '再来一局 →';
  const shortfall = Math.max(1, Math.ceil(model.bill.target - model.state.earned));
  els.resultTitle.textContent = paid
    ? (lastSpeedBonus > 0 ? '闪电还清！太强了！': '账单还清！')
    : (model.state.earned >= model.bill.target * .7 ? `只差 ¥${shortfall.toLocaleString('zh-CN')} 就还清！` : '差一点就还清！');
  renderResultSummary(paid);
  els.staminaReturn.hidden = !(paid && model.state.stage <= 3);
  els.extend.hidden = paid;els.extend.disabled=adBusy||model.state.adExtended;
  $('result-route').hidden = !els.extend.hidden;
  renderAlbum(); renderSkills(); audio.setMode('chill'); audio.play('stamp');
  const r = els.game.getBoundingClientRect();
  vfx.burst(r.width/2, r.height*.4, paid ? 'break': 'hit', model.state.combo);
  if(paid && model.isHomeUnlocked && !model.state.tutorial.homeUnlockSeen && homeUnlockModal.hidden){
    // A restored, unseen settlement also lands on its receipt after dismissal.
    title.screen.hidden=true;pointer=null;scene.endPan();
    homeUnlockModal.hidden=false;
    const canvas=$('home-unlock-art'),dpr=Math.max(1,window.devicePixelRatio||1);
    canvas.width=Math.round(260*dpr);canvas.height=Math.round(156*dpr);
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
    drawHomeUnlockPreview(c);
    audio.play('jackpot');$('home-unlock-go').focus();
  }
}

function renderSkills(container = els.skills, upgraded = null) {
  container.replaceChildren();
  for (const spec of SKILLS) {
    const level = model.state.skills[spec.id], cost = model.skillCost(spec.id);
    const button = document.createElement('button'); button.className = 'skill';
    if(spec.id===upgraded){button.classList.add('just-upgraded');button.addEventListener('animationend',()=>{button.classList.remove('just-upgraded');button.classList.add('skill-still');});}
    else if(upgraded)button.classList.add('skill-still');
    button.disabled = level >= spec.max || model.state.wallet < cost;
    button.setAttribute('aria-label',`${spec.name} Lv.${level}，${spec.note}，${level>=spec.max?'已满级':`升级 ¥${cost.toLocaleString('zh-CN')}`}`);
    button.innerHTML = `<span class="skill-badge">${iconSVG(spec.icon)}</span><span class="skill-info"><b>${spec.short}<i>Lv.${level}</i></b><em>${level >= spec.max ? '已满级' : `${iconSVG('coin')}¥${cost.toLocaleString('zh-CN')}`}</em></span>`;
    button.addEventListener('click', () => {
      if(!homeUnlockModal.hidden||!settingsModal.hidden||adBusy||rewards?.blocking)return;
      if (model.upgrade(spec.id)) { audio.play('upgrade'); scene.sync(model.state); renderSkills(els.skills,spec.id); if (!els.staminaSkills.hidden) renderSkills(els.staminaSkills,spec.id); updateHUD(); save(); }
    });
    container.append(button);
  }
}

function inputBlocked() {
  return !homeUnlockModal.hidden||!settingsModal.hidden||title?.visible||vfx.transitioning||album.isOpen||rewards?.blocking||pageHidden||document.hidden||model.state.phase==='settled'||model.state.events.active||eventView?.blocking||home?.isOpen||roadmap.isOpen||adBusy||!els.staminaModal.hidden;
}
function whiffAt(clientX,clientY) {
  if(inputBlocked()||scene.pick(clientX,clientY,88))return;
  const point=scene.worldPoint(clientX,clientY),p=at(clientX,clientY);
  audio.unlock();scene.swingAt(point.x,point.z,'miss');audio.play('miss');vfx.whiff(p.x,p.y);
}
function hitAt(clientX, clientY, swipe = false) {
  if (inputBlocked()) return;
  const target = scene.pick(clientX, clientY, swipe ? 100 : 88);
  if (!target) return;
  const key = `${target.kind}:${target.id}`, now = performance.now();
  if (now - (lastTargets.get(key) ?? -Infinity) < 105) return;
  lastTargets.set(key, now); audio.unlock();
  if(target.kind==='pig'&& model.state.pigs.find(p=>p.id===target.id)?.type==='baby'){handle(model.captureBaby(target.id));return;}
  const point=scene.worldPoint(clientX,clientY);
  const events=target.kind === 'cover'? model.flushCover(target.id,now) : target.kind === 'trap'? model.hitTrap(target.id,now) : model.hit(target.id,now,{swipe});
  if(events.some(e=>['hit','break','cover','shieldBreak','trapHit','trapDeflect','phaseMiss'].includes(e.kind)))scene.swingAt(point.x,point.z,target.kind==='cover'?'cover':events.some(e=>e.kind==='phaseMiss')?'miss':events.some(e=>e.kind==='break')?'break':'hit');
  handle(events,at(clientX,clientY));
}

// Gesture ownership is chosen at the start: creatures -> smash, empty ground -> pan.
// Once a drag owns the camera it cannot accidentally hit a pig passing underneath.
els.stage.addEventListener('pointerdown', event => {
  if(!homeUnlockModal.hidden||!settingsModal.hidden||title?.visible)return;
  if (rewards?.blocking || pointer || event.target.closest('button,input') || event.button !== 0 || home.isOpen || roadmap.isOpen || eventView.blocking || adBusy || !els.staminaModal.hidden) return;
  event.preventDefault(); els.stage.setPointerCapture(event.pointerId);
  if(eventView.swipe(event.clientX,event.clientY)){scene.endPan();pointer={id:event.pointerId,x:event.clientX,y:event.clientY,mode:'rain'};return;}
  if(inputBlocked())return;
  scene.beginPan();
  const target = scene.pick(event.clientX,event.clientY,88);
  pointer = { id:event.pointerId, x:event.clientX, y:event.clientY, startX:event.clientX, startY:event.clientY, time:performance.now(), mode:target?'smash':'pending'};
  if (target) { scene.endPan(); hitAt(event.clientX,event.clientY); }
});
els.stage.addEventListener('pointermove', event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  if(home.isOpen||roadmap.isOpen||eventView.blocking)return;
  if(eventView.swipe(event.clientX,event.clientY,{x:pointer.x,y:pointer.y})){pointer.mode='rain';pointer.x=event.clientX;pointer.y=event.clientY;return;}
  if(pointer.mode==='rain')return;
  const now=performance.now(), dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
  if (pointer.mode==='pending') {
    const tx=event.clientX-pointer.startX,ty=event.clientY-pointer.startY;
    if (Math.hypot(tx,ty)<=10) return;
    pointer.mode=Math.abs(tx)>=Math.abs(ty)*.8?'pan':'smash';
    if (pointer.mode==='smash') scene.endPan();
    else {scene.panBy(tx,(now-pointer.time)/1000);pointer.x=event.clientX;pointer.y=event.clientY;pointer.time=now;return;}
  }
  if (pointer.mode==='pan') scene.panBy(dx,(now-pointer.time)/1000);
  else {
    if (Math.hypot(dx,dy)<3) return;
    const prev=at(pointer.x,pointer.y),next=at(event.clientX,event.clientY);
    vfx.trail(prev.x,prev.y,next.x,next.y,model.furyActive);
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/12));
    for(let i=1;i<=steps;i++)hitAt(pointer.x+dx*i/steps,pointer.y+dy*i/steps,true);
  }
  pointer.x=event.clientX;pointer.y=event.clientY;pointer.time=now;
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])els.stage.addEventListener(name,event=>{
  if(!pointer||pointer.id!==event.pointerId)return;
  const tap=pointer.mode==='pending'&&Math.hypot(event.clientX-pointer.startX,event.clientY-pointer.startY)<=10&&performance.now()-pointer.time<=350;
  // Pointerup may be the only event carrying the drag's final coordinates.
  if(name==='pointerup'&&pointer.mode==='pending'&&!tap){
    const dx=event.clientX-pointer.startX,dy=event.clientY-pointer.startY;
    if(Math.hypot(dx,dy)>10&&Math.abs(dx)>=Math.abs(dy)*.8)scene.panBy(dx,(performance.now()-pointer.time)/1000);
  }
  scene.endPan();pointer=null;
  if(name!=='pointerup')scene.camera.velocity=0;
  if(name==='pointerup'&&tap)whiffAt(event.clientX,event.clientY);
});
for(const [side,button] of [['left',els.panLeft],['right',els.panRight]])button.addEventListener('click',()=>scene.focusHint(side));
els.panorama.addEventListener('input',()=>scene.panTo(Number(els.panorama.value)));
els.stage.addEventListener('keydown',event=>{
  if(event.target!==els.stage||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();scene.panTo(event.key==='Home'?0:event.key==='End'?290:scene.cameraX+(event.key==='ArrowLeft'?-90:90));
});

async function activate(which) {
  if(inputBlocked())return;
  audio.unlock();
  let events = model.useSkill(which);
  if (!events.length && which !== 'shock'&& model.state.phase !== 'settled') {
    adBusy=true;audio.setPaused(true);let rewarded=false;
    try{rewarded=await iaa.showRewarded();}catch{}finally{await audio.setPaused(false);adBusy=false;}
    if(!rewarded)showNotice('视频未完成或暂不可用，奖励未领取');
    if (rewarded) {
      if (which === 'paw') model.state.charge = Math.max(model.state.charge, 55);
      if (which === 'blast') model.state.charge = 100;
      events = model.useSkill(which);
    }
  }
  handle(events);
}
$('paw').addEventListener('click', () => activate('paw'));
$('shock').addEventListener('click', () => activate('shock'));
$('blast').addEventListener('click', () => activate('blast'));
try{audio.muted=localStorage.getItem('piggy-muted')==='true';}catch{}
try{audio.bgmMuted=localStorage.getItem('piggy-bgm-muted')==='true';audio.sfxMuted=localStorage.getItem('piggy-sfx-muted')==='true';}catch{}
function toggleMusic(){audio.setMuted(!audio.muted);try{localStorage.setItem('piggy-muted',String(audio.muted));}catch{}syncMusic();}
function toggleBgm(){audio.setBgmMuted(!audio.bgmMuted);try{localStorage.setItem('piggy-bgm-muted',String(audio.bgmMuted));localStorage.setItem('piggy-muted',String(audio.muted));}catch{}syncMusic();}
function toggleSfx(){audio.setSfxMuted(!audio.sfxMuted);try{localStorage.setItem('piggy-sfx-muted',String(audio.sfxMuted));localStorage.setItem('piggy-muted',String(audio.muted));}catch{}if(!audio.sfxMuted&&!audio.muted)audio.play('uiClick');syncMusic();}
function syncMusic(){
  $('settings-music').textContent=audio.muted?'已关闭':'已开启';$('settings-music').setAttribute('aria-pressed',String(!audio.muted));
  const bgmOff=audio.muted||audio.bgmMuted,sfxOff=audio.muted||audio.sfxMuted;
  if($('settings-bgm')){$('settings-bgm').textContent=bgmOff?'已关闭':'已开启';$('settings-bgm').setAttribute('aria-pressed',String(!bgmOff));}
  if($('settings-sfx')){$('settings-sfx').textContent=sfxOff?'已关闭':'已开启';$('settings-sfx').setAttribute('aria-pressed',String(!sfxOff));}
  $('mute').innerHTML=iconSVG(audio.muted?'muted':'music');$('mute').setAttribute('aria-label',audio.muted?'开启声音':'关闭声音');$('mute').setAttribute('aria-pressed',String(!audio.muted));title?.updateMusic();
}
$('mute').addEventListener('click',toggleMusic);syncMusic();
function openSettings() {
  if(!homeUnlockModal.hidden||adBusy||vfx.transitioning||home.claiming||album.isOpen||rewards.blocking||home.isOpen||roadmap.isOpen||!els.staminaModal.hidden||eventView.blocking)return;
  settingsReturnFocus=title?.visible?$('title-settings'):$('settings-open');
  pointer=null;scene.endPan();scene.camera.velocity=0;settingsModal.hidden=false;syncMusic();updateHUD();$('settings-close').focus();
}
function closeSettings() {settingsModal.hidden=true;previous=performance.now();updateHUD();settingsReturnFocus?.focus();}
function backToTitle() {
  if(!homeUnlockModal.hidden||adBusy||home.claiming||vfx.transitioning)return;
  titleResumePending=model.state.phase==='playing';
  pointer=null;scene.endPan();scene.camera.velocity=0;lastTargets.clear();hitstop=0;celebrationRemaining=0;
  settingsModal.hidden=true;els.staminaModal.hidden=true;els.result.hidden=true;
  title.screen.hidden=false;
  album.close();roadmap.close();home.reset();rewards.reset();
  // Hide event presentation without consuming or discarding the pending reward.
  eventView.activeScratch=null;eventView.pointer=null;$('scratch-modal').hidden=true;$('rain-canvas').hidden=true;$('rain-banner').hidden=true;$('rain-catch').hidden=true;
  audio.setMode('chill');previous=performance.now();save();updateHUD();title.update(previous);$('title-play').focus();
}
$('settings-open').addEventListener('click',openSettings);
$('settings-close').addEventListener('click',closeSettings);
$('settings-music').addEventListener('click',toggleMusic);
$('settings-bgm')?.addEventListener('click',toggleBgm);
$('settings-sfx')?.addEventListener('click',toggleSfx);
settingsModal.addEventListener('click',event=>{if(event.target===settingsModal)closeSettings();});
$('back-title').addEventListener('click',backToTitle);
$('result-back-title').addEventListener('click',backToTitle);
$('reset').addEventListener('click', () => {
  if(adBusy||home.claiming||settingsModal.hidden)return;
  if(window.confirm('重置全部账单、钱包、技能、图鉴、猪窝与装修？')){
    model.reset();lastSpeedBonus=0;eventView.reset();scene.resetView();scene.sync(model.state);renderAlbum();backToTitle();
  }
});
function coinTransition(action){
  if(vfx.transitioning)return false;
  audio.unlock();scene.endPan();pointer=null;
  if(!vfx.coinTransition(action))return false;
  audio.play('coinShower');vfx.canvas.classList.add('coin-transition');els.game.classList.add('coin-transitioning');return true;
}
function advanceRound(){
  if(!model.nextStage()){openStamina();return;}
  lastSpeedBonus=0;announceNewPig();scene.resetView();els.result.hidden=true;scene.sync(model.state);rewards.openPerks();updateHUD();save();
}
function nextRound(){
  if(!homeUnlockModal.hidden||!settingsModal.hidden||vfx.transitioning||celebrationRemaining>0||album.isOpen||rewards.blocking||adBusy||home.isOpen||roadmap.isOpen||eventView.blocking||model.state.events.active)return;
  coinTransition(advanceRound);
}
$('next').addEventListener('click',nextRound);
els.stamina.addEventListener('click', openStamina);
$('stamina-close').addEventListener('click', closeStamina);
els.staminaModal.addEventListener('click', event => { if (event.target === els.staminaModal) closeStamina(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape'&& !els.staminaModal.hidden) closeStamina(); });
els.staminaTree.addEventListener('click', () => { els.staminaSkills.hidden = false; renderAlbum(); renderSkills(els.staminaSkills); els.staminaSkills.scrollIntoView({ block: 'nearest', behavior: 'smooth'}); });
els.staminaAd.addEventListener('click', async () => {
  if(adBusy||home.claiming||els.staminaModal.hidden)return;els.staminaAd.disabled = true;adBusy=true;audio.setPaused(true);
  try {
    if (await iaa.showRewardedAd()) {
      model.refillStamina();
      closeStamina(); scene.sync(model.state); updateHUD(); save();
      const r = els.game.getBoundingClientRect(); vfx.text(r.width/2, r.height*.43, '体力回满!!', 36, '#ff5fa2');
    }
  } catch { showNotice('视频暂时不可用，请稍后再试'); } finally { adBusy=false;audio.setPaused(false);els.staminaAd.disabled = false; }
});
els.extend.addEventListener('click', async () => {
  if(album.isOpen||rewards.blocking||adBusy||home.isOpen||roadmap.isOpen||eventView.blocking||els.result.hidden)return;adBusy=true;audio.setPaused(true);els.extend.disabled=true;
  try {
    if (await iaa.showRewarded() && model.extendReward()) {
      els.result.hidden = true; scene.sync(model.state); updateHUD(); save();
      const r = els.game.getBoundingClientRect(); vfx.text(r.width/2,r.height*.5,'再来8秒!!',42);
    }
  } catch { showNotice('视频暂时不可用，请稍后再试'); }
  finally {adBusy=false;audio.setPaused(false);els.extend.disabled=model.state.adExtended;}
});

home = new HomeView(model, {audio,iaa,onEvents:events=>handle(events,null,true),
  onChange(){scene.sync(model.state);updateHUD();if(!els.result.hidden)renderSkills();save();},
  onCoins(amount,button){const r=button.getBoundingClientRect(),p=at(r.left+r.width/2,r.top),wt=walletTarget();vfx.coinFlight(p.x,p.y,wt.x,wt.y,10,bumpWallet);}
});
eventView = new EventView(model, handle, audio);
async function rewardVideo() {
  if(adBusy)return false;
  adBusy=true;audio.setPaused(true);pointer=null;scene.endPan();save();
  try{const ok=await iaa.showRewardedAd();if(!ok)showNotice('视频未完成或暂不可用，奖励未领取');return ok;}
  catch{showNotice('视频暂不可用，请稍后再试');return false;}
  finally{adBusy=false;audio.setPaused(false);previous=performance.now();}
}
function rewardCoins(amount){
  const r=els.game.getBoundingClientRect(),wt=walletTarget();
  vfx.coinFlight(r.width/2,r.height*.45,wt.x,wt.y,12,bumpWallet);audio.play('jackpot');audio.play('coinShower');
}
rewards=new RewardsView(model,{
  canOpen:()=>homeUnlockModal.hidden&&settingsModal.hidden&&!album.isOpen&&!adBusy&&!home.isOpen&&!roadmap.isOpen&&(titleShortcutActive||!eventView.blocking&&!model.state.events.active)&&els.staminaModal.hidden,
  reward:rewardVideo,changed(){scene.sync(model.state);updateHUD();save();},notice:showNotice,coins:rewardCoins,hit(){audio.play('hit');},
  start(){if(!model.startRound())openStamina();}
});
$('stamina-welfare').addEventListener('click',()=>{
  if(adBusy||els.staminaModal.hidden)return;
  els.staminaModal.hidden=true;rewards.tab='supply';rewards.open(els.stamina);
});
$('double-earnings').addEventListener('click',async()=>{
  const s=model.state;
  if(!homeUnlockModal.hidden||adBusy||home.isOpen||roadmap.isOpen||rewards.blocking||s.phase!=='settled'||!resultWon(s.result)||s.adDoubled||s.earned<=0)return;
  $('double-earnings').disabled=true;
  try{if(await rewardVideo()){const bonus=model.doubleRoundEarnings();if(bonus){rewardCoins(bonus);showNotice(`本局翻倍 +¥${bonus.toLocaleString('zh-CN')}`);renderSkills();updateHUD();save();}}}
  finally{renderResultSummary(s.result);}
});
function dismissHomeUnlock(goHome=false){
  if(homeUnlockModal.hidden)return;
  model.markHomeUnlockSeen();homeUnlockModal.hidden=true;save();
  if(goHome)openHome(true);else $('next').focus();
}
$('home-unlock-go').addEventListener('click',()=>dismissHomeUnlock(true));
$('home-unlock-later').addEventListener('click',()=>dismissHomeUnlock());
function openHome(fromTitle=false){if(!model.isHomeUnlocked){showNotice('还清第 1 张账单即可解锁涂鸦小屋！');return;}if(!homeUnlockModal.hidden||!settingsModal.hidden||album.isOpen||rewards.blocking||roadmap.isOpen||adBusy||(fromTitle!==true&&(eventView.blocking||model.state.events.active))||!els.staminaModal.hidden)return;scene.endPan();pointer=null;home.open();}
function openRoadmap(){if(!homeUnlockModal.hidden||!settingsModal.hidden||album.isOpen||rewards.blocking||adBusy||home.isOpen||!title?.visible&&(eventView.blocking||model.state.events.active)||!els.staminaModal.hidden)return;scene.endPan();pointer=null;roadmap.open();}
$('roadmap-open').addEventListener('click',openRoadmap);$('result-roadmap').addEventListener('click',openRoadmap);$('result-route').addEventListener('click',openRoadmap);$('result-journey').addEventListener('click',openRoadmap);
$('home-open').addEventListener('click',openHome);$('result-home').addEventListener('click',openHome);
$('capture-net').addEventListener('click',()=>{if(!inputBlocked()){audio.unlock();handle(model.captureBaby());}});
// Trap focus in the active notebook card, including an all-scratch keyboard alternative.
document.addEventListener('keydown',event=>{
  const modal=(!homeUnlockModal.hidden?homeUnlockModal:null)||(!settingsModal.hidden?settingsModal:null)||(album.isOpen?album.modal:null)||rewards.activeModal|| (roadmap.isOpen?roadmap.modal:eventView.blocking?$('scratch-modal'):home.isOpen?(home.welcomeOpen?home.welcome:home.renameOpen?home.renameDialog:$('home-modal')):!els.staminaModal.hidden?els.staminaModal:title?.visible?title.screen:null);
  if(!modal||adBusy||home.claiming)return;
  if(event.key==='Escape'){if(!homeUnlockModal.hidden){event.preventDefault();dismissHomeUnlock();return;}if(!settingsModal.hidden){closeSettings();return;}if(album.isOpen){album.close();return;}if(rewards.blocking){if(!rewards.modal.hidden)rewards.close();return;}if(roadmap.isOpen)roadmap.close();else if(home.isOpen){if(home.renameOpen)home.closeRename();else if(home.drawerOpen)home.collapseDrawer();else home.close();}else if(eventView.blocking)eventView.dismiss();return;}
  if(event.key!=='Tab'||!modal.querySelectorAll)return;
  const buttons=[...modal.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(b=>b.getClientRects().length&&!b.closest('[inert]'));
  if(!buttons.length)return;
  const first=buttons[0],last=buttons.at(-1);
  if(!modal.contains?.(document.activeElement)&&document.activeElement!==first&&document.activeElement!==last){event.preventDefault();first.focus();}
  else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
});
function checkpoint() {
  previous=performance.now();pointer=null;scene.endPan();scene.camera.velocity=0;
  model.accrueHome();save();
}
window.addEventListener('pagehide',()=>{pageHidden=true;checkpoint();});
window.addEventListener('pageshow',()=>{pageHidden=false;checkpoint();});
document.addEventListener('visibilitychange',checkpoint);
// Capture first touch anywhere (room, roadmap, scratch and controls included).
document.addEventListener('pointerdown',()=>audio.unlock(),{capture:true,passive:true});
document.addEventListener('touchstart',()=>audio.unlock(),{capture:true,passive:true});
document.addEventListener('click',event=>{
  if(vfx.transitioning){event.preventDefault();event.stopImmediatePropagation();return;}
  audio.unlock();const button=event.target?.closest?.('button');
  if(button&&!button.disabled&&!['title-play','next'].includes(button.id))audio.play('uiClick');
},{capture:true});
document.addEventListener('keydown',event=>{if(vfx.transitioning){event.preventDefault();event.stopImmediatePropagation();}},{capture:true});
document.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key))audio.unlock();},{capture:true});
function canUpdateEvents(){return homeUnlockModal.hidden&&settingsModal.hidden&&!title?.visible&&!vfx.transitioning&&!home?.isOpen&&!album.isOpen&&!rewards?.blocking;}

function openAlbum(returnFocus=$('album-result'),fromTitle=false){
  if(!homeUnlockModal.hidden||!settingsModal.hidden||rewards.blocking||adBusy||home.isOpen||roadmap.isOpen||!els.staminaModal.hidden||!fromTitle&&(eventView.blocking||model.state.events.active))return;
  scene.endPan();pointer=null;album.open(returnFocus);
}
$('album-result').addEventListener('click',()=>openAlbum());
title=new TitleView(model,{audio,toggleMusic,settings:openSettings,roadmap:openRoadmap,stamina:openStamina,
  play(){coinTransition(()=>{title.screen.hidden=true;titleResumePending=false;if(model.state.phase==='settled')advanceRound();else {announceNewPig();rewards.openPerks();$('stage').focus();}if(!rewards.blocking)handle(model.encounterVisiblePigs());updateHUD();});},
  home(){audio.unlock();openHome(true);},
  album(){audio.unlock();openAlbum($('title-album'),true);},
  welfare(){audio.unlock();titleShortcutActive=true;try{rewards.open($('title-welfare'));}finally{titleShortcutActive=false;}}
});
if(!audio.muted&&!document.hidden){audio.setMode('chill');audio.tryAutoplay();}
if(!title.visible)rewards.openPerks();
if(canUpdateEvents())eventView.update(performance.now());
if (model.state.phase === 'settled') showResult(model.state.result);
renderAlbum();
updateHUD();
if(!title.visible)announceNewPig();
function frame(now) {
  const dt = document.hidden||pageHidden ? 0 : Math.max(0, Math.min(.05, (now-previous)/1000 || 0)); previous = now;
  if (model.recoverStamina()) save();
  const visualDt=hitstop>0?0:dt;hitstop=Math.max(0,hitstop-dt);
  if(homeUnlockModal.hidden&&settingsModal.hidden&&!title?.visible&&celebrationRemaining>0&&dt>0&&!adBusy&&!home.isOpen&&!roadmap.isOpen&&!album.isOpen&&!rewards.blocking){
    celebrationRemaining=Math.max(0,celebrationRemaining-dt);
    if(celebrationRemaining<=1e-8){celebrationRemaining=0;showResult(true);}
  }
  if(homeUnlockModal.hidden&&settingsModal.hidden&&!vfx.transitioning&&!title?.visible&&!album.isOpen&&!rewards.blocking&&!roadmap.isOpen&&!home.isOpen&&!eventView.blocking&&!adBusy&&els.staminaModal.hidden&&!document.hidden&&!pageHidden){
    if(!title?.visible)handle(model.encounterVisiblePigs());
    finishEarlyWin();
    handle(model.tick(dt));
    finishEarlyWin();
  }

  scene.tutorialVisible=!inputBlocked()&&!title?.visible&&!document.hidden&&!pageHidden;
  if((!title?.visible||vfx.transitioning)&&!document.hidden&&!pageHidden){
    scene.sync(model.state); scene.update(visualDt, model.state, dt);
  }
  vfx.update(dt, model.state.combo, inputBlocked()?0:model.state.fever);
  const tutorialText=scene.tutorialVisible?scene.getTutorialTarget()?.text||'':'';
  if($('tutorial-status').textContent!==tutorialText)$('tutorial-status').textContent=tutorialText;
  vfx.canvas.classList.toggle('coin-transition',vfx.transitioning);els.game.classList.toggle('coin-transitioning',vfx.transitioning);
  if(canUpdateEvents())eventView.update(now);home.update(now);
  if(!document.hidden&&!pageHidden)title?.update(now);
  if(homeUnlockModal.hidden&&settingsModal.hidden&&!vfx.transitioning&&!title?.visible&&!album.isOpen&&!home.isOpen&&!roadmap.isOpen&&!eventView.blocking&&!adBusy&&els.staminaModal.hidden&&!rewards.blocking)rewards.openPerks();
  updateHUD();
  if(!document.hidden&&!pageHidden)drawResultFrame(now);
  if (now-previousSave > 4000) { model.accrueHome();save(); previousSave = now; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
