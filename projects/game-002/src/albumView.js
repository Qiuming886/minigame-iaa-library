import { PIGS } from './config.js';
import { drawPigPreview } from './doodleStage.js';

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
  constructor(model){
    this.model=model;this.doc=globalThis.document;
    this.modal=this.doc.getElementById('album-modal');this.modal.hidden=true;
    this.grid=this.doc.getElementById('album-grid');this.summary=this.doc.getElementById('album-summary');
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
    const key=Object.keys(PIGS).filter(type=>this.model.state.album.includes(type)).join(',');
    if(!force&&key===this.key)return;this.key=key;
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
