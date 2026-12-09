import { resultWon, rankFor, THEMES } from './config.js';
import { drawTitleArt, TITLE_ART, TITLE_RUNNERS, titleRunnerPose, titleRoomLayout } from './doodleStage.js';
import { drawRoomShell } from './homeArt.js';
import { iconSVG } from './icons.js';
import { titleLogoSVG } from './titleLogo.js';

export function titleCopy(state){
  const stage=state.stage+(state.phase==='settled'&&resultWon(state.result)?1:0);
  return {badge:`${rankFor(state.stage)} · 第 ${state.stage} 关`,play:'马上开砸！',subtitle:`第 ${stage} 关 · ${THEMES[(stage-1)%THEMES.length].name}`};
}
export const TITLE_CAST=TITLE_RUNNERS;
export function titleHit(x,y,time=0,reducedMotion=true,pokes={}){return [...TITLE_CAST].reverse().map(p=>titleRunnerPose(p,time,reducedMotion,pokes)).find(p=>Math.hypot(p.x-x,p.y-y)<=p.r)?.kind||null;}
export class TitleView {
  constructor(model,{play,home,album,welfare,settings,roadmap,stamina,audio,toggleMusic}){
    this.model=model;this.audio=audio;const doc=globalThis.document,$=id=>doc.getElementById(id);this.$=$;
    this.screen=$('title-screen');this.canvas=$('title-art');this.badge=$('title-rank');this.playButton=$('title-play');this.ticket=$('title-ticket');this.music=$('title-music');
    this.motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');this.pokes={};
    if(!this.screen)return;
    $('title-heading').innerHTML=titleLogoSVG();this.screen.hidden=false;
    this.music.addEventListener('click',()=>{if(this.visible){toggleMusic?.();this.updateMusic();}});
    for(const [id,action] of [['title-settings',settings],['title-roadmap',roadmap],['title-stamina',stamina],['title-play',play],['title-home',home],['title-album',album],['title-welfare',welfare]]){
      $(id).addEventListener('click',()=>{if(this.screen.hidden)return;action?.();});
    }
    this.canvas.addEventListener('click',e=>{const r=this.canvas.getBoundingClientRect();const l=this.layout;if(!l)return;this.poke(titleHit((e.clientX-r.left)*this.logicalWidth/r.width/l.scale,(e.clientY-r.top)*this.logicalHeight/r.height/l.scale-l.castY,performance.now()/1000,!!this.motion?.matches,this.pokes));});
    this.canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();this.poke(TITLE_CAST[(this.keyPoke??0)%3].kind);this.keyPoke=(this.keyPoke??0)+1;}});
    const dpr=Math.min(2,globalThis.devicePixelRatio||1);this.dpr=dpr;
    this.c=this.canvas.getContext('2d');
    this.layoutDirty=true;
    const fitArt=()=>{this.layoutDirty=true;this.frame=-1;this.update(performance.now());};
    if(globalThis.ResizeObserver){
      this.layoutObserver=new globalThis.ResizeObserver(fitArt);
      this.layoutObserver.observe(this.screen);
      const ground=this.screen.querySelector?.('.title-ground');if(ground)this.layoutObserver.observe(ground);
    }
    this.update(0);this.playButton.focus();
  }
  get visible(){return !!this.screen&&!this.screen.hidden;}
  poke(kind){
    if(!this.visible||!kind)return false;
    this.audio?.unlock();if(kind==='pink')this.audio?.play('hit');this.audio?.play(kind==='hamster'?'poke':'oink',kind);
    this.pokes[kind]=performance.now()/1000;this.frame=-1;this.update(performance.now());return true;
  }
  updateMusic(){if(!this.music||this.musicReady&&this.lastMuted===this.audio?.muted)return;this.musicReady=true;this.lastMuted=this.audio?.muted;this.music.innerHTML=iconSVG(this.audio?.muted?'muted':'music');this.music.setAttribute('aria-label',this.audio?.muted?'开启声音':'关闭声音');this.music.setAttribute('aria-pressed',String(!this.audio?.muted));}
  update(now){
    if(!this.visible)return;
    const $=this.$,s=this.model.state,copy=titleCopy(s);
    const key=copy.play+copy.subtitle;
    if(key!==this.copyKey){this.copyKey=key;this.playButton.innerHTML=`<span class="cta-sheen-wrap" aria-hidden="true"><span class="cta-sheen"></span></span><span class="cta-peek" aria-hidden="true">${iconSVG('pig','cta-pig')}<em>点我!</em></span><span class="cta-spark cta-spark-l" aria-hidden="true">${iconSVG('sparkle')}</span><span class="cta-spark cta-spark-r" aria-hidden="true">${iconSVG('sparkle')}</span>${iconSVG('mallet','title-mallet')}<b>${copy.play}</b>`;this.ticket.textContent=copy.subtitle;this.playButton.setAttribute('aria-label',`${copy.play} ${copy.subtitle}`);}
    const hudKey=[copy.badge,Math.floor(s.wallet),s.stamina,s.maxStage,s.tutorial.homeVisited,s.home.parcel?.ready,s.home.care?.poops?.length,s.album.length,s.albumClaimed.length,s.starChestsClaimed,s.overtakeClaimed.length,Math.floor(s.total),s.checkin.days,s.checkin.lastDayKey,s.daily.claimed.length,s.meals?.claimed?.length,Math.floor(now/1000)].join('|');
    if(hudKey!==this.hudKey){
      this.hudKey=hudKey;
      this.badge.textContent=copy.badge;
      $('title-wallet').textContent=`¥${Math.floor(s.wallet).toLocaleString('zh-CN')}`;
      $('title-stamina-count').textContent=`${s.stamina}/5`;
      $('title-stamina').setAttribute('aria-label',`体力 ${s.stamina}/5，查看恢复方式`);
      const locked=!this.model.isHomeUnlocked,guide=!locked&&!s.tutorial.homeVisited;
      $('title-home').classList.toggle('is-locked',locked);
      $('title-home').classList.toggle('is-guide',guide);
      $('title-home').setAttribute('aria-label',locked?'涂鸦小屋，2关解锁':guide?'涂鸦小屋，新解锁！领房租':'涂鸦小屋');
      $('title-home-lock').hidden=!locked;$('title-home-callout').hidden=!guide;
      $('title-home-dot').hidden=!this.model.homeAttention;
      $('title-welfare-dot').hidden=!this.model.dailyAttention;
      $('title-album-dot').hidden=!this.model.albumAttention;
      $('title-roadmap-dot').hidden=!(this.model.starChestReady||this.model.leaderboardAttention);
    }
    this.updateMusic();
    if(this.layoutDirty||!this.layout||!globalThis.ResizeObserver){
      const rect=this.canvas.getBoundingClientRect(),width=rect.width||TITLE_ART.width,height=rect.height||TITLE_ART.height;
      const ground=this.screen.querySelector?.('.title-ground')?.getBoundingClientRect();
      const dockTop=ground?ground.top-rect.top:height;
      this.layout=titleRoomLayout(width,height,dockTop);this.logicalWidth=width;this.logicalHeight=height;this.layoutDirty=false;
      if(this.canvas.width!==Math.round(width*this.dpr)||this.canvas.height!==Math.round(height*this.dpr)){
        this.canvas.width=Math.round(width*this.dpr);this.canvas.height=Math.round(height*this.dpr);
      }
    }
    const eq=s.home.equipped,roomKey=`${this.logicalWidth}|${this.logicalHeight}|${this.layout.floorY}|${eq.wall}|${eq.floor}|${eq.bed}|${eq.decor}|${eq.lamp}|${eq.major}`;
    if(roomKey!==this.roomKey){this.frame=-1;this.roomKey=roomKey;}
    const active=Object.values(this.pokes).some(t=>now/1000-t<1.1);
    const frame=this.motion?.matches&&!active?0:Math.floor(now/(active?33:42));
    if(frame===this.frame)return;this.frame=frame;
    this.render(now);
  }
  render(now){
    const {logicalWidth:width,logicalHeight:height,layout}=this;
    this.c.save();this.c.scale(this.canvas.width/width,this.canvas.height/height);this.c.clearRect(0,0,width,height);
    drawTitleArt(this.c,now/1000,!!this.motion?.matches,this.pokes,width,this.model,drawRoomShell,layout);this.c.restore();
  }
}
