import { AD_UNIT_ID, ENABLE_AD_PREVIEW } from './config.js';

export class IAAAdapter {
  constructor(adUnitId = AD_UNIT_ID, { preview = ENABLE_AD_PREVIEW } = {}) {
    this.adUnitId=adUnitId;this.ad=null;this.allowPreview=preview;this.busy=false;
  }
  showRewardedAd() { return this.showRewarded(); }
  async showRewarded() {
    if(this.busy)return false;
    this.busy=true;
    try {
      const platform=typeof wx!=='undefined'?wx:typeof tt!=='undefined'?tt:null;
      if(platform){
        if(!this.adUnitId||typeof platform.createRewardedVideoAd!=='function')return false;
        if(!this.ad)this.ad=platform.createRewardedVideoAd({adUnitId:this.adUnitId});
        const ad=this.ad;
        return await new Promise(resolve=>{
          let finished=false;
          const finish=rewarded=>{
            if(finished)return;finished=true;
            ad.offClose(onClose);ad.offError(onError);resolve(rewarded);
          };
          const onClose=result=>finish(result?.isEnded===true);
          const onError=()=>finish(false);
          ad.onClose(onClose);ad.onError(onError);
          Promise.resolve().then(()=>{if(!finished)return ad.show();}).catch(()=>{
            if(finished)return;
            return Promise.resolve().then(()=>ad.load()).then(()=>{if(!finished)return ad.show();}).catch(onError);
          });
        });
      }
      return this.allowPreview?await this.preview():false;
    }catch{return false;}finally{this.busy=false;}
  }

  preview() {
    const doc=globalThis.document;
    if(!doc?.createElement||!doc.body)return Promise.resolve(false);
    return new Promise(resolve => {
      const shade = doc.createElement('div');
      shade.className = 'ad-preview';
      shade.innerHTML = '<div class="ad-card"><b>激励演示</b><p>浏览器预览 · 3 秒后领取</p><div class="ad-meter"><i></i></div><button disabled>请稍候 3</button><button class="ad-cancel">暂不领取</button></div>';
      doc.body.append(shade);
      const button = shade.querySelector('button'), cancel = shade.querySelector('.ad-cancel'), previousFocus=doc.activeElement;
      shade.setAttribute('role','dialog');shade.setAttribute('aria-modal','true');shade.setAttribute('aria-label','激励视频演示');
      let finished=false;
      const finish=rewarded=>{if(finished)return;finished=true;clearInterval(timer);shade.remove();previousFocus?.focus();resolve(rewarded);};
      let remaining = 3;
      const timer = setInterval(() => {
        remaining--;
        button.textContent = remaining ? `请稍候 ${remaining}` : '领取奖励';
        if (!remaining) { clearInterval(timer); button.disabled = false; button.focus(); }
      }, 1000);
      button.addEventListener('click', () => { if (remaining) return; finish(true); });
      cancel.addEventListener('click',()=>finish(false));cancel.focus();
      shade.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();finish(false);}else if(event.key==='Tab'){event.preventDefault();(doc.activeElement===cancel&&!button.disabled?button:cancel).focus();}});
    });
  }
}
