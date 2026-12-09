import { PIGS, ALBUM_MILESTONES, WEAPON_SKINS, COMING_SOON_SKINS } from './config.js';
import { drawPigPreview, drawWeaponPreview } from './doodleStage.js';
import { iconSVG } from './icons.js';

const tags={pink:'斜眼偷偷摸鱼',crystal:'一砸就碎',disguise:'藏在草丛里',runner:'长腿跑得快',gold:'皇冠藏大钱',bomb:'炸开连环赚',freezer:'砸碎 +2.5秒',magnet:'惊猪再喷金币',ghost:'现身金币 ×3',boss:'每砸一下喷金'};
export function albumCards(state){
  return Object.entries(PIGS).map(([type,spec])=>{
    const unlocked=state.album.includes(type);
    return {type,unlocked,name:unlocked?spec.name:'???',note:unlocked?tags[type]:
      spec.unlockStage?`第 ${spec.unlockStage} 关出没`:'关卡中偶遇'};
  });
}
export function albumSummary(state){
  const count=albumCards(state).filter(card=>card.unlocked).length;
  return `已点亮 ${count} / 10 · 砸猪金币 +${count*5}%`;
}

// Only instantiated by H5; data helpers above are shared with native Canvas UI.
export class AlbumView {
  constructor(model,{onChange=()=>{}}={}){
    this.onChange=onChange;
    this.model=model;this.doc=globalThis.document;
    this.modal=this.doc.getElementById('album-modal');this.modal.hidden=true;
    this.grid=this.doc.getElementById('album-grid');this.summary=this.doc.getElementById('album-summary');
    this.milestones=this.doc.getElementById('album-milestones');this.skins=this.doc.getElementById('album-skins');
    this.doc.getElementById('album-skins-preview').innerHTML=`${iconSVG('lock')} 神秘限定皮肤：${COMING_SOON_SKINS.map(skin=>skin.name).join(' · ')}（敬请期待）`;
    this.closeButton=this.doc.getElementById('album-close');
    this.closeButton.addEventListener('click',()=>this.close());
    this.modal.addEventListener('click',e=>{if(e.target===this.modal)this.close();});
  }
  get isOpen(){return !this.modal.hidden;}
  open(returnFocus){
    this.returnFocus=returnFocus||this.doc.activeElement;this.modal.hidden=false;
    this.render(true);this.grid.scrollTop=0;this.closeButton.focus();
  }
  close(){this.modal.hidden=true;this.returnFocus?.focus();}
  render(force=false){
    if(!this.isOpen)return;
    const s=this.model.state,key=[s.album.join(','),s.albumClaimed.join(','),s.weaponSkin,this.model.totalStars].join('|');
    if(!force&&key===this.key)return;this.key=key;
    this.milestones.replaceChildren();this.skins.replaceChildren();
    for(const reward of ALBUM_MILESTONES){
      const claimed=s.albumClaimed.includes(reward.count),ready=s.album.length>=reward.count;
      const button=this.doc.createElement('button');button.id=`album-claim-${reward.count}`;
      button.innerHTML=claimed?`<span>${reward.count}/10</span><b>✓ 已领</b>`:`<span>${reward.count}/10</span><b>${iconSVG('coin')}¥${reward.coins}</b>`;
      button.disabled=claimed||!ready;button.className=claimed?'milestone-claimed':ready?'reward-ready':'milestone-locked';
      button.setAttribute('aria-label',`${reward.count}/10 图鉴奖励，${claimed?'已领':`领 ¥${reward.coins}`}`);
      button.addEventListener('click',()=>{const result=this.model.claimAlbumMilestone(reward.count);if(result){this.render(true);this.onChange(`图鉴奖励 +¥${result.coins}`);}});
      this.milestones.append(button);
    }
    const shortNames={classic:'木锤',slipper:'仙女棒',fish:'奶茶锤',pan:'棒棒糖',goldbrick:'暴富砖'};
    for(const skin of WEAPON_SKINS){
      const unlocked=this.model.isSkinUnlocked(skin.id),equipped=s.weaponSkin===skin.id;
      const button=this.doc.createElement('button'),canvas=this.doc.createElement('canvas'),name=this.doc.createElement('strong'),hint=this.doc.createElement('small');
      button.id=`album-skin-${skin.id}`;button.disabled=!unlocked;button.className=`skin-card ${equipped?'equipped':unlocked?'unlocked':'locked'}`;
      button.setAttribute('aria-pressed',String(equipped));
      button.setAttribute('aria-label',`${skin.name}，${equipped?'装备中':unlocked?'点击换上':skin.note}`);
      canvas.width=96;canvas.height=80;canvas.setAttribute('aria-hidden','true');
      const c=canvas.getContext('2d');if(c){c.save();c.scale(1.6,1.6);drawWeaponPreview(c,skin.id,unlocked,30,25,.88);c.restore();}
      name.textContent=shortNames[skin.id]||skin.name;
      hint.innerHTML=equipped?'✓ 装备':unlocked?'换上':`${iconSVG('lock','lock-icon')}${skin.unlockType==='stars'?`${skin.unlockNeed}★`:`${skin.unlockNeed}种`}`;
      button.append(canvas,name,hint);button.addEventListener('click',()=>{if(this.model.equipWeaponSkin(skin.id)){this.render(true);this.onChange(`已换上${skin.name}`);}});
      this.skins.append(button);
    }
    this.summary.textContent=albumSummary(this.model.state);this.grid.replaceChildren();
    for(const card of albumCards(this.model.state)){
      const item=this.doc.createElement('article'),canvas=this.doc.createElement('canvas');
      const name=this.doc.createElement('strong'),note=this.doc.createElement('small');
      item.className=`album-card ${card.unlocked?'found':'unknown'}`;item.setAttribute('data-type',card.type);
      name.textContent=card.name;note.textContent=card.note;
      canvas.width=280;canvas.height=192;canvas.setAttribute('aria-hidden','true');
      const c=canvas.getContext('2d');c.save();c.scale(2,2);drawPigPreview(c,card.type,card.unlocked,70,56,.88);c.restore();
      item.append(canvas,name,note);this.grid.append(item);
    }
  }
}
