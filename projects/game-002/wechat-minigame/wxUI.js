import { drawIcon } from './src/icons.js';
import { drawTitleLogo } from './src/titleLogo.js';
import { TITLE_CAST } from './src/titleView.js';
import { doodle, drawBountyPig, drawHamster, drawMergePig, drawPigPreview, drawWeaponPreview, drawTitleArt, TITLE_ART, titleRunnerPose, titleRoomLayout } from './src/doodleStage.js';
import { drawParcelBox, drawResultHero, drawHomeUnlockPreview, drawRoomShell, drawDirtMarks, drawPoop, drawSnack, drawBathBubble, drawBroomSweep, drawFurniture, drawBathtubBack, drawBathtubFront, drawBathTowel } from './src/homeArt.js';
import { drawRoadmapMap, drawComingSoonCard } from './src/roadmapView.js';
import { roadmapFor } from './src/progression.js';
import { COMING_SOON_CHAPTER, COMING_SOON_THEMES, COMING_SOON_SKINS, resultWon, WEAPON_SKINS, ALBUM_MILESTONES, SKILLS, CHECKIN_REWARDS, SCRATCH_REWARDS, rankFor, PIGS, PIG_NICKNAMES, HOME_NAMES, MERGE_PIGS, PERKS, DAILY_QUESTS } from './src/config.js';
import { albumCards, albumSummary } from './src/albumView.js';
import { titleCopy } from './src/titleView.js';
import { rainY, STAMINA_REGEN_MS } from './src/model.js';
const {P,tear,txt,wobblyLine:line,wobblyBlob:blob,coin,star}=doodle;
export const HEALTH_NOTICE=['抵制不良游戏，拒绝盗版游戏。','注意自我保护，谨防受骗上当。','适度游戏益脑，沉迷游戏伤身。','合理安排时间，享受健康生活。'];
// UI-only tokens; the start screen has its own shared storybook palette.
const UI_INK = '#5c3d28';
const UI = Object.freeze({
  ink:UI_INK,soft:'#8a6c52',paper:'#fffaf0',tint:'#f6ebd5',border:'#cbb38e',
  primary:'#e8735b',primaryShadow:'#a54332',gold:'#f5cc5d',goldShadow:'#b98b28',
  mint:'#cde2d3',danger:'#c6473f',card:'#fffdf7',scrim:'rgba(58,42,28,.52)'
});
const PRIMARY_ACTIONS = new Set(['next','checkin-claim','home-unlock-go','home-welcome-claim','rent']);
const VIDEO_ACTIONS = new Set(['double-earnings','checkin-double','perk-all','stamina-ad','rent-double','extend']);
const money=n=>Math.floor(n).toLocaleString('zh-CN');

export class WxUI {
  constructor(app){this.a=app;this.c=app.c;this.scratchCanvas=null;this.scratchCardRef=null;this.homeShellCanvas=null;this.homeShellKey='';}
  resetScratch(active){
    this.scratchCardRef=active;
    if(!this.scratchCanvas&&typeof this.a.host?.createCanvas==='function'){
      this.scratchCanvas=this.a.host.createCanvas();
      this.scratchCanvas.width=280;this.scratchCanvas.height=116;
    }
    if(!this.scratchCanvas)return;
    const sc=this.scratchCanvas.getContext('2d');
    sc.save();sc.globalCompositeOperation='source-over';sc.clearRect(0,0,280,116);
    sc.fillStyle='#a7aaa0';sc.fillRect(0,0,280,116);
    for(let i=0;i<110;i++)line(sc,(i*29)%280,0,(i*29)%280-34,116,i%2?'#bbc0b2':'#91958d',2,i,.8);
    tear(sc,18,31,244,50,'#b6b9ac',P.ink,2001);
    txt(sc,'刮开这点小幸运',140,58,22,P.ink,-.025,2002,'center');
    sc.restore();
  }
  scratchStroke(from,to,box){
    if(!this.scratchCanvas||!box)return;
    const sc=this.scratchCanvas.getContext('2d');
    const fx=(from.x-box.x)/box.w*280,fy=(from.y-box.y)/box.h*116;
    const tx=(to.x-box.x)/box.w*280,ty=(to.y-box.y)/box.h*116;
    sc.save();sc.globalCompositeOperation='destination-out';sc.lineWidth=36;sc.lineCap='round';sc.lineJoin='round';
    sc.beginPath();sc.moveTo(fx,fy);sc.lineTo(tx,ty);sc.stroke();
    sc.beginPath();sc.arc(tx,ty,18,0,Math.PI*2);sc.fill();
    sc.restore();
  }
  text(value,x,y,size=16,color=UI.ink,align='left',maxWidth,weight=700){
    const c=this.c;c.save();c.fillStyle=color;c.font=`${weight} ${size}px Kaiti, STKaiti, sans-serif`;c.textAlign=align;c.textBaseline='middle';
    if(maxWidth)c.fillText(String(value),x,y,maxWidth);else c.fillText(String(value),x,y);c.restore();
  }
  paper(x,y,w,h,fill=UI.paper,{modal=false,stroke=UI.border,lineWidth=1.8,radius=12}={}){
    const c=this.c;c.save();
    if(modal){c.shadowColor='rgba(58,40,24,.28)';c.shadowBlur=34;c.shadowOffsetY=18;}
    this.rounded(x,y+(modal?7:3),w,h,modal?[18,20,17,19]:radius,'rgba(92,61,40,.18)');
    c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
    this.rounded(x,y,w,h,modal?[18,20,17,19]:radius,fill,modal?UI.ink:stroke,modal?2.5:lineWidth);c.restore();
  }
  button(id,label,x,y,w,h,action,{disabled=false,onDisabled=null,fill=UI.tint,size=15,icon=null,plain=false}={}){
    const a=this.a,c=this.c,pressed=!disabled&&a.pointer?.hit?.id===id&&!a.pointer.cancelled;
    const denyAge=a.denyFlash?.id===id?a.elapsed-a.denyFlash.at:99,denying=denyAge>=0&&denyAge<.38;
    const shakeX=denying&&!a.reducedMotion?Math.sin(denyAge*52)*5*(1-denyAge/.38):0;
    x+=shakeX;
    const title=id.startsWith('title-'),primary=PRIMARY_ACTIONS.has(id),video=VIDEO_ACTIONS.has(id);
    const card=/^(upgrade-|perk-|nest-\d|furniture-)/.test(id)&&id!=='perk-all',close=['close','drawer-close','rename-cancel'].includes(id);
    const danger=id==='reset'||denying,lip=primary?UI.primaryShadow:video?UI.goldShadow:'rgba(92,61,40,.14)';
    if(primary||video)fill=primary?UI.primary:UI.gold;
    else if(danger)fill='#fdf0ee';
    else if(card&&fill===UI.tint&&!id.startsWith('furniture-'))fill=UI.card;
    const dy=pressed?3:0,radius=close?22:primary||video||id.startsWith('perk-')?14:12;
    c.save();if(disabled&&!denying)c.globalAlpha*=.52;
    if(id==='stamina'){
      this.rounded(x,y+5,w,34,17,pressed?UI.tint:UI.paper,UI.border,1.5);
    }else if(title){
      // Preserve hub hit rectangles while keeping the stamina pill airy.
      if(id==='title-stamina')this.rounded(x,y+5,w,34,17,pressed?UI.tint:UI.paper,UI.border,1.5);
      else if(!plain)tear(c,x,y,w,h,pressed?P.gold:P.pale,P.ink,Math.floor(x+y)+123);
      else if(pressed)this.rounded(x,y,w,h,12,P.gold);
    }else if(!plain){
      if(!disabled&&!close&&!danger)this.rounded(x,y+4,w,h,radius,lip);
      this.rounded(x,y+dy,w,h,radius,fill,danger?'#d98c86':primary||video?UI.ink:card&&id.startsWith('upgrade-')&&!disabled?UI.ink:UI.border,primary||video?2.2:1.8);
    }else if(pressed)this.rounded(x,y,w,h,12,UI.tint);
    if(id==='next'&&!a.reducedMotion&&!pressed){
      c.save();c.globalAlpha=.08+.08*(1+Math.sin(a.elapsed*Math.PI*2/2.4))/2;
      this.rounded(x+3,y+3,w-6,h-6,11,UI.paper);c.restore();
    }
    icon ||= ({'back-title':'back','settings-open':'gear','title-settings':'gear','title-roadmap':'map','title-stamina':'bolt','settings-music':a.audio.muted?'muted':'music',home:'home','title-home':'home','title-album':'book','title-checkin':'gift',roadmap:'map','result-back-title':'home','result-home':'home','result-album':'book',checkin:'gift',stamina:'bolt',mute:a.audio.muted?'muted':'music','title-music':a.audio.muted?'muted':'music','perk-all':'video','double-earnings':'video',extend:'video','stamina-ad':'video','checkin-double':'video','rent-double':'video',scoop:'broom',bath:'tub',feed:'apple','rename-custom':'pen',paw:'paw',shock:'grass',blast:'bolt'})[id];
    const perk=id.startsWith('perk-')&&!video,iconSize=perk?28:20,parts=label.split('\n');
    let groupCenter=false,iconX=x+(label?(perk?16:7):(w-iconSize)/2),textX=perk?x+56:x+w/2+(icon?11:0);
    if(icon&&label&&!perk&&parts.length===1&&id!=='stamina'&&id!=='title-stamina'){
      c.save();c.font=`${title?700:primary||video?900:800} ${size}px Kaiti, STKaiti, sans-serif`;
      const tw=Math.min(w-iconSize-20,c.measureText?c.measureText(parts[0]).width:parts[0].length*size);
      c.restore();
      const groupW=iconSize+6+tw,startX=x+Math.max(8,(w-groupW)/2);
      iconX=startX;textX=startX+iconSize+6+tw/2;groupCenter=true;
    }
    if(id==='stamina'||id==='title-stamina')this.badgeIcon('bolt',x+5,y+(h-24)/2);
    else if(icon)drawIcon(c,icon,iconX,y+dy+(h-iconSize)/2,iconSize);
    parts.forEach((part,i)=>{
      const color=title?P.ink:primary?UI.paper:danger?UI.danger:disabled?UI.soft:i&&id.startsWith('upgrade-')?'#c9493b':i?UI.soft:UI.ink;
      this.text(part,groupCenter?textX:(perk?x+56:x+w/2+(icon?11:0)),y+dy+h/2+(i-(parts.length-1)/2)*18,i?12:size,color,perk?'left':'center',w-(perk?72:icon?35:10),title?700:i?700:primary||video||perk?900:800);
    });c.restore();
    if(!disabled)a.hits.push({id,x:x-shakeX,y,w,h,action:()=>{if(!['title-play','next'].includes(id))a.audio.play('uiClick');action();}});
    else if(onDisabled)a.hits.push({id,x:x-shakeX,y,w,h,action:onDisabled});
  }
  bar(x,y,w,value,total,fill=UI.primary){
    this.rounded(x,y,w,9,4.5,UI.tint,UI.border,1);
    const progress=Math.max(0,(w-4)*Math.min(1,value/total));
    if(progress)this.rounded(x+2,y+2,progress,5,Math.min(2.5,progress/2),fill);
  }
  render(dt){
    const a=this.a,c=this.c,s=a.model.state,w=a.width;
    const motionKey=[a.screen,a.modal,a.modal==='home'&&!s.tutorial.homeWelcomed,s.phase==='settled'&&!a.celebrationRemaining,a.welfareTab].join('|');
    if(motionKey!==this.motionKey){this.motionKey=motionKey;this.modalOpenedAt=a.elapsed;}
    a.vfx.update(a.hidden?0:dt,s.combo,s.fever);a.hits=[];
    c.setTransform(a.dpr,0,0,a.dpr,0,0);c.clearRect(0,0,w,a.height);c.fillStyle=P.paper;c.fillRect(0,0,w,a.height);
    if(a.screen==='splash'){this.splash();return;}
    if(a.screen==='title'){
      this.title();
      if(a.modal){a.hits=[];if(a.modal==='home')this.home();if(a.modal==='checkin')this.checkin();if(a.modal==='album')this.album();if(a.modal==='settings')this.settings();if(a.modal==='roadmap')this.roadmap();if(a.modal==='stamina')this.stamina();}
      if(a.vfx.transitioning){c.drawImage(a.fxCanvas,0,0,w,a.height);a.hits=[];}
      return;
    }
    const frozen=!!a.modal||a.adBusy||s.phase==='settled'||!!s.events.active;
    a.scene.tutorialVisible=!frozen&&!a.adBusy&&!a.hidden&&!a.vfx.transitioning;
    a.scene.update(frozen?0:dt,s,dt);c.drawImage(a.sceneCanvas,0,a.stageTop,w,a.stageHeight);
    this.hud();this.skills();
    if(!a.vfx.transitioning&&(a.vfx.items.length||a.vfx.coins.length||s.fever>0||s.combo>=3))c.drawImage(a.fxCanvas,0,0,w,a.height);
    if(s.phase==='settled'&&!a.celebrationRemaining)this.result();
    if(s.events.active)this.event();
    if(a.modal==='home')this.home();
    if(a.modal==='roadmap')this.roadmap();
    if(a.modal==='stamina')this.stamina();
    if(a.modal==='perks')this.perks();
    if(a.modal==='checkin')this.checkin();
    if(a.modal==='album')this.album();
    if(a.modal==='settings')this.settings();
    if(a.modal==='homeUnlock')this.homeUnlock();
    if(a.modal!=='home'&&a.modal!=='homeUnlock'&&a.toast&&a.now()<a.toast.until){
      const chars=Array.from(a.toast.text),perLine=Math.max(10,Math.floor((w-48)/14)),lines=[];
      while(chars.length)lines.push(chars.splice(0,perLine).join(''));
      this.paper(12,a.stageTop+8,w-24,lines.length*20+16,UI.gold);
      lines.forEach((line,i)=>this.text(line,w/2,a.stageTop+26+i*20,14,UI.ink,'center',w-40));
    }
    if(a.vfx.transitioning){c.drawImage(a.fxCanvas,0,0,w,a.height);a.hits=[];}
    if(a.adBusy){c.fillStyle=UI.scrim;c.fillRect(0,a.safeTop,w,a.bottom-a.safeTop);this.paper(20,a.height/2-35,w-40,70,UI.paper,{modal:true});this.text('视频播放中…',w/2,a.height/2,20,UI.ink,'center');a.hits=[];}
  }
  splash(){
    const a=this.a,c=this.c,w=a.width,top=a.safeTop,available=a.bottom-top,t=a.reducedMotion?0:a.elapsed;
    // Soft cream pastel striped wallpaper + warm center radial sunlight
    c.fillStyle='#fff3da';c.fillRect(0,0,w,a.height);
    c.fillStyle='rgba(255,250,242,0.62)';
    for(let sx=0;sx<w;sx+=28)c.fillRect(sx,0,14,a.height);
    const glow=c.createRadialGradient?.(w/2,top+available*.44,12,w/2,top+available*.44,Math.min(w,available)*.52);
    glow?.addColorStop(0,'rgba(255,232,160,0.45)');glow?.addColorStop(1,'rgba(255,243,218,0)');
    if(glow){c.fillStyle=glow;c.fillRect(0,0,w,a.height);}
    // Cozy pastel bunting flags draped along the top safe edge
    c.save();c.strokeStyle='#b89572';c.lineWidth=1.2;c.beginPath();c.moveTo(0,top+10);c.quadraticCurveTo(w/2,top+34,w,top+10);c.stroke();
    const flagColors=['#ffd0dc','#ffe596','#cde6c8'];
    for(let i=0;i<9;i++){
      const u=(i+.5)/9,fx=u*w,fy=top+10+Math.sin(u*Math.PI)*18;
      c.beginPath();c.moveTo(fx-9,fy);c.lineTo(fx+9,fy);c.lineTo(fx,fy+14);c.closePath();
      c.fillStyle=flagColors[i%3];c.fill();c.strokeStyle='#9c7b58';c.lineWidth=1;c.stroke();
    }
    c.restore();
    // ZCOOL KuaiLe bubbly hand-lettered 暴富小猪罐 logo
    const logoW=Math.min(w-44,available<520?210:276),logoY=top+available*.09;
    drawTitleLogo(c,(w-logoW)/2,logoY,logoW,t,a.reducedMotion);
    // Sunlit mint rug + bouncing crowned pig & pudding hamster duo
    const heroY=top+available*.45,hop=a.reducedMotion?0:Math.abs(Math.sin(t*5.5))*7;
    blob(c,w/2,heroY+28,96,24,'#cde4c6','#9c7b58',910,'oval',1.5);
    blob(c,w/2,heroY+28,86,18,null,'#fffaf0',911,'oval',1.6);
    c.save();c.translate(w/2-38,heroY+14-hop*.65);c.scale(.86,.86);drawHamster(c,{x:0,y:0,z:0},{run:Math.sin(t*9)});c.restore();
    drawMergePig(c,3,w/2+22,heroY+4-hop,36,t,10);
    star(c,w/2-74,heroY-24+(a.reducedMotion?0:Math.sin(t*3)*3),7,P.gold,P.ink,912);
    star(c,w/2+76,heroY-18+(a.reducedMotion?0:Math.cos(t*3)*3),6,P.pink,P.ink,913);
    drawIcon(c,'coin',w/2+56,heroY-44+(a.reducedMotion?0:Math.sin(t*4)*3),18);
    // Animated strawberry-peach loading progress bar with riding piggy icon
    const barW=Math.min(248,w-64),barX=(w-barW)/2,barY=top+available*.59,prog=Math.min(1,Math.max(.08,a.elapsed/1.45));
    this.rounded(barX,barY,barW,16,8,'#fffaf0','#8c6a4a',1.8);
    const fillW=Math.max(14,(barW-4)*prog),barGrad=c.createLinearGradient?.(barX,barY,barX+barW,barY);
    barGrad?.addColorStop(0,'#ffc29e');barGrad?.addColorStop(1,'#f07466');
    this.rounded(barX+2,barY+2,fillW,12,6,barGrad||'#f07466',null,0);
    drawIcon(c,'pig',barX+fillW-8,barY-16,22);
    this.text(`正在布置暴富小屋… ${Math.round(prog*100)}%`,w/2,barY+28,12,'#7a5236','center',w-32);
    // Clean WeChat compliance footer (8+ badge + Health Notice)
    const badgeY=top+available*.69;
    this.rounded(w/2-54,badgeY,108,28,14,'#d9ebd6','#8c6a4a',1.5);
    this.text('8+ 适龄提示',w/2,badgeY+14,13,UI.ink,'center');
    HEALTH_NOTICE.forEach((lineText,i)=>this.text(lineText,w/2,badgeY+44+i*18,11,UI.soft,'center',w-28));
    this.text('轻点屏幕跳过',w/2,a.bottom-10,11,'#9c7b58','center');
  }
  title(){
    const a=this.a,w=a.width,h=a.bottom-a.safeTop,y=a.safeTop,copy=titleCopy(a.model.state),c=this.c;
    const logoWidth=Math.min(w-32,h<580?210:270),logoY=y+82;
    const playY=a.bottom-170,layout=titleRoomLayout(w,a.height,playY-8),scale=layout.scale;
    layout.windowTop=(logoY+logoWidth*138/340+8)/scale;
    drawTitleArt(c,a.elapsed,a.reducedMotion,a.titlePokes,w,a.model,drawRoomShell,layout);
    const shade=c.createLinearGradient(0,playY-30,0,a.height);
    shade.addColorStop(0,'rgba(92,53,34,0)');shade.addColorStop(1,'rgba(92,53,34,0.12)');
    c.fillStyle=shade;c.fillRect(0,playY-30,w,a.height-playY+30);
    this.button('title-roadmap','',10,y,52,44,()=>a.titleShortcut('roadmap'),{plain:true});
    if(a.model.starChestReady||a.model.leaderboardAttention)blob(c,54,y+7,4.5,4.5,P.red,null,2810);
    const walletX=68,walletW=Math.max(82,w-202);
    this.rounded(walletX,y+5,walletW,34,17,UI.paper,UI.border,1.5);this.badgeIcon('coin',walletX+6,y+10);
    this.text(`¥${money(a.model.state.wallet)}`,walletX+32,y+22,15,UI.ink,'left',walletW-40);
    this.button('title-stamina',a.model.state.stamina+'/5',w-128,y,66,44,()=>a.titleShortcut('stamina'),{size:13});
    this.button('title-settings','',w-58,y,48,44,()=>a.titleShortcut('settings'),{plain:true});
    this.text(`${copy.badge} · 8+`,w/2,y+58,11,UI.soft,'center',w-40);
    // The compact music control is in Settings; retain its native action ID there.
    drawTitleLogo(c,(w-logoWidth)/2,logoY,logoWidth,a.elapsed,a.reducedMotion);
    for(const runner of TITLE_CAST){const p=titleRunnerPose(runner,a.elapsed,a.reducedMotion,a.titlePokes),size=Math.max(44,p.r*1.6*scale);a.hits.push({id:'title-poke-'+p.kind,x:p.x*scale-size/2,y:(layout.castY+p.y)*scale-size/2,w:size,h:size,action:()=>a.pokeTitle(p.kind)});}
    const pressed=a.pointer?.hit?.id==='title-play'&&!a.pointer.cancelled,pulse=a.reducedMotion||pressed?1:1+Math.sin(a.elapsed*2.8)*.03;
    const cx=w/2,cy=playY+34,pw=242,ph=66;
    c.save();c.translate(cx,cy+(pressed?5:0));c.scale(pulse,2-pulse);
    c.save();c.shadowColor='rgba(163,66,58,.24)';c.shadowBlur=18;c.shadowOffsetY=8;
    if(!pressed)this.rounded(-pw/2,-ph/2+6,pw,ph,33,'#a3423a');c.restore();
    const berry=c.createLinearGradient(0,-ph/2,0,ph/2);berry.addColorStop(0,'#ffbc9e');berry.addColorStop(.54,'#f58274');berry.addColorStop(1,'#e4645c');
    this.rounded(-pw/2,-ph/2,pw,ph,33,berry,'#5c3522',2.5);
    this.rounded(-pw/2+18,-ph/2+6,pw-36,13,7,'rgba(255,255,255,.45)');
    c.save();c.setLineDash([5,4]);this.rounded(-pw/2+5,-ph/2+5,pw-10,ph-10,28,null,'rgba(255,248,240,.62)',1.4);c.restore();
    c.save();c.translate(-68,0);c.rotate(a.reducedMotion?-.12:Math.sin(a.elapsed*3.4)*.18-.08);drawIcon(c,'mallet',-16,-16,32);c.restore();
    c.font='900 26px "PingFang SC","Hiragino Sans GB","Yuanti SC","Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#8a332d';c.fillText(copy.play,16.5,2,156);c.fillStyle='#fffdf8';c.fillText(copy.play,16.5,0,156);
    const peekY=a.reducedMotion?0:Math.sin(a.elapsed*3.5)*3;
    this.rounded(pw/2-78,-ph/2-21+peekY,68,24,12,'#ffe484','#5c3522',1.8);
    drawIcon(c,'pig',pw/2-73,-ph/2-19+peekY,19);this.text('点我!',pw/2-33,-ph/2-9+peekY,11,'#5c3522','center');
    drawIcon(c,'sparkle',-pw/2-8,-ph/2-8,18);drawIcon(c,'sparkle',pw/2-10,ph/2-10,16);
    c.restore();
    c.save();c.font='800 12px Kaiti, STKaiti, sans-serif';const stageWidth=Math.min(w-32,c.measureText(copy.subtitle).width+24);c.restore();
    this.rounded(cx-stageWidth/2,cy+ph/2+7,stageWidth,24,12,'rgba(255,250,240,.85)','#b89d7d',1.4);
    this.text(copy.subtitle,cx,cy+ph/2+19,12,'#7a5236','center',stageWidth-24);
    a.hits.push({id:'title-play',x:cx-pw/2,y:cy-ph/2,w:pw,h:ph,action:()=>a.playFromTitle()});
    [['home','home'],['album','book'],['checkin','gift']].forEach(([id,icon],i)=>{
      const sx=cx+(i-1)*82,sy=a.bottom-34;
      c.save();c.shadowColor='rgba(92,53,34,0.16)';c.shadowBlur=12;c.shadowOffsetY=6;
      c.beginPath();c.arc(sx,sy+4,27,0,Math.PI*2);c.fillStyle='#9c7b58';c.fill();c.restore();
      c.beginPath();c.arc(sx,sy,25,0,Math.PI*2);c.fillStyle=[P.pale,'#fff3d1','#fce6e2'][i];c.fill();c.strokeStyle='#fffaf0';c.lineWidth=4;c.stroke();
      drawIcon(c,icon,sx-14,sy-14,28);
      if(id==='home'&&a.model.homeAttention||id==='checkin'&&a.model.dailyAttention||id==='album'&&a.model.albumAttention){c.beginPath();c.arc(sx+19,sy-18,4.5,0,Math.PI*2);c.fillStyle=P.red;c.fill();}
      if(id==='home'){
        if(!a.model.isHomeUnlocked){this.rounded(sx-29,sy+12,58,19,6,P.pale,'#8c6a4a');this.text('2关解锁',sx,sy+22,11,P.soft,'center');}
        else if(!a.model.state.tutorial.homeVisited){
          const pulse=a.reducedMotion?0:Math.sin(a.elapsed*3),lift=a.reducedMotion?0:Math.sin(a.elapsed*3)*3;
          c.beginPath();c.arc(sx,sy,29+pulse*1.5,0,Math.PI*2);c.strokeStyle='#c28a28';c.lineWidth=2.5;c.stroke();
          this.rounded(sx-53,sy-52+lift,106,23,9,P.gold,'#8c6a4a');this.text('新解锁! 领房租',sx,sy-40+lift,12,P.ink,'center');
        }
      }
      a.hits.push({id:'title-'+id,x:sx-26,y:sy-26,w:52,h:52,action:()=>{a.audio.play('uiClick');a.titleShortcut(id);}});
    });
  }
  badgeIcon(kind,x,y){
    const c=this.c;c.save();c.shadowColor='rgba(156,123,88,.3)';c.shadowBlur=4;c.shadowOffsetY=2;
    drawIcon(c,kind,x,y,24);c.restore();
  }
  rounded(x,y,w,h,r,fill,stroke=null,lineWidth=1.5){
    const c=this.c,[tl,tr,br,bl]=(Array.isArray(r)?r:[r,r,r,r]).map(v=>Math.min(v,w/2,h/2));
    c.beginPath();c.moveTo(x+tl,y);c.lineTo(x+w-tr,y);c.quadraticCurveTo(x+w,y,x+w,y+tr);c.lineTo(x+w,y+h-br);c.quadraticCurveTo(x+w,y+h,x+w-br,y+h);c.lineTo(x+bl,y+h);c.quadraticCurveTo(x,y+h,x,y+h-bl);c.lineTo(x,y+tl);c.quadraticCurveTo(x,y,x+tl,y);c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lineWidth;c.stroke();}
  }

  album(){
    const a=this.a,r=this.overlay('小猪图鉴',640),page=a.albumPage===1?1:0;
    this.closeButton(r);this.text(albumSummary(a.model.state),a.width/2,r.y+70,13,'#674d38','center',r.w-24);
    const s=a.model.state,mw=(r.w-44)/3;
    ALBUM_MILESTONES.forEach((reward,i)=>{
      const claimed=s.albumClaimed.includes(reward.count),ready=s.album.length>=reward.count&&!claimed;
      this.button('album-claim-'+reward.count,`${reward.count}/10 ${claimed?'✓已领':`¥${reward.coins}`}`,r.x+14+i*(mw+8),r.y+86,mw,44,()=>a.claimAlbumMilestone(reward.count),{disabled:!ready,fill:claimed?UI.mint:ready?UI.gold:UI.tint,size:11});
    });
    const sw=(r.w-52)/5,shortNames={classic:'木锤',slipper:'仙女棒',fish:'奶茶锤',pan:'棒棒糖',goldbrick:'暴富砖'};
    WEAPON_SKINS.forEach((skin,i)=>{
      const unlocked=a.model.isSkinUnlocked(skin.id),equipped=s.weaponSkin===skin.id,sx=r.x+14+i*(sw+6),sy=r.y+136;
      this.button('album-skin-'+skin.id,'',sx,sy,sw,62,()=>a.equipWeaponSkin(skin.id),{disabled:!unlocked,fill:equipped?UI.mint:unlocked?UI.paper:UI.tint,size:10});
      drawWeaponPreview(this.c,skin.id,unlocked,sx+sw/2,sy+24,.62);
      if(!unlocked)drawIcon(this.c,'lock',sx+sw-15,sy+4,12);
      this.text(shortNames[skin.id]||skin.name,sx+sw/2,sy+50,10,unlocked?UI.ink:UI.soft,'center',sw-4);
    });
    drawIcon(this.c,'lock',r.x+14,r.y+205,12);
    this.text(`神秘限定皮肤：${COMING_SOON_SKINS.map(skin=>skin.name).join(' · ')}（敬请期待）`,r.x+30,r.y+212,10,UI.soft,'left',r.w-44);
    const cards=albumCards(s).slice(page*5,page*5+5),cw=(r.w-36)/2,ch=(r.h-310)/3;
    cards.forEach((card,i)=>{
      const x=r.x+14+i%2*(cw+8),y=r.y+234+Math.floor(i/2)*(ch+8);
      this.paper(x,y,cw,ch,card.unlocked?'#fff2d7':UI.paper);
      if(ch<76){
        drawPigPreview(this.c,card.type,card.unlocked,x+20,y+ch/2,.32);
        this.text(card.name,x+42+(cw-46)/2,y+ch/2-9,12,UI.ink,'center',cw-46);
        this.text(card.note,x+42+(cw-46)/2,y+ch/2+10,10,'#674d38','center',cw-46);
      }else{
        drawPigPreview(this.c,card.type,card.unlocked,x+cw/2,y+(ch-34)*.5,Math.min(.7,(ch-34)/104));
        this.text(card.name,x+cw/2,y+ch-24,12,UI.ink,'center',cw-8);
        this.text(card.note,x+cw/2,y+ch-8,10,'#674d38','center',cw-8);
      }
    });
    const foot=r.y+r.h-56;
    this.button('album-prev','上一页',r.x+14,foot,84,44,()=>{a.albumPage=0;},{disabled:page===0,size:14});
    this.text(`${page+1} / 2`,a.width/2,foot+22,14,UI.ink,'center');
    this.button('album-next','下一页',r.x+r.w-98,foot,84,44,()=>{a.albumPage=1;},{disabled:page===1,size:14});
  }
  hud(){
    const a=this.a,s=a.model.state,w=a.width,y=a.safeTop;
    this.button('back-title','',10,y,52,44,()=>a.backToTitle(),{plain:true});
    const walletX=68,walletW=Math.max(82,w-202),bump=a.reducedMotion?1:1+.22*Math.max(0,1-(a.elapsed-(a.walletBump??-10))/.28);
    this.rounded(walletX,y+5,walletW,34,17,UI.paper,UI.border,1.5);
    this.c.save();this.c.translate(walletX+18,y+22);this.c.scale(bump,bump);this.badgeIcon('coin',-12,-12);this.c.restore();
    this.text(`¥${money(s.wallet)}`,walletX+32,y+22,15,UI.ink,'left',walletW-40);
    this.button('stamina',s.stamina+'/5',w-128,y,66,44,()=>a.open('stamina'),{size:13});
    this.button('settings-open','',w-58,y,48,44,()=>a.open('settings'),{plain:true});
    this.text(`第 ${s.stage} 关 · ${a.model.bill.name}`,16,y+72,15,UI.ink,'left',w-95);
    this.rounded(w-76,y+52,60,40,14,UI.tint,UI.border,1.8);
    this.text(`${Math.ceil(s.time)}秒`,w-46,y+72,20,s.time<6?UI.danger:UI.ink,'center');
    this.bar(16,y+94,w-32,s.earned,a.model.bill.target);
    drawIcon(this.c,'coin',16,y+107,16);
    this.text(`¥${money(s.earned)} / ¥${money(a.model.bill.target)} · ${s.combo}连砸`,w/2,y+116,12,UI.soft,'center',w-72);
  }
  settings(){
    const a=this.a,r=this.overlay('游戏设置',368),bw=(r.w-40)/2;this.closeButton(r);
    const allOff=a.audio.muted,bgmOff=allOff||a.audio.bgmMuted,sfxOff=allOff||a.audio.sfxMuted;
    this.text('全部声音',r.x+16,r.y+82,15);
    this.button('settings-music',allOff?'已静音':'已开启',r.x+16,r.y+100,r.w-32,46,()=>a.toggleMusic(),{fill:allOff?UI.tint:UI.mint});
    this.text('单独开关',r.x+16,r.y+168,15);
    this.button('settings-bgm',`音乐：${bgmOff?'关':'开'}`,r.x+16,r.y+186,bw,46,()=>a.toggleBgm(),{fill:bgmOff?UI.tint:UI.mint,size:14});
    this.button('settings-sfx',`音效：${sfxOff?'关':'开'}`,r.x+24+bw,r.y+186,bw,46,()=>a.toggleSfx(),{fill:sfxOff?UI.tint:UI.mint,size:14});
    this.text('账单、钱包与小屋将重新开始。',a.width/2,r.y+268,13,UI.soft,'center',r.w-32);
    this.button('reset',a.resetPending?'再次点击确认清空':'重置进度',r.x+16,r.y+292,r.w-32,50,()=>a.resetProgress(),{fill:a.resetPending?UI.tint:UI.paper});
  }
  perks(){
    const a=this.a,r=this.overlay('本局开挂 · 三选一',402),x=r.x+16,w=r.w-32;
    this.text('仅限本局 · 选好就开砸',x,r.y+64,13,UI.soft);
    a.model.state.perkChoices.forEach((id,i)=>{const p=PERKS.find(p=>p.id===id);this.button('perk-'+id,p.name+'\n'+p.note,x,r.y+88+i*74,w,64,()=>a.pickPerk(id),{fill:UI.card,size:18,icon:p.icon});});
    this.button('perk-all','视频：我全都要！',x,r.y+320,w,54,()=>a.reward('perks'),{fill:UI.gold,size:18});
  }
  skills(){
    const a=this.a,s=a.model.state,bw=(a.width-32-16)/3,y=a.bottom-54;
    [['paw','猫爪暴走',s.fury>0?`${Math.ceil(s.fury)}秒`:s.charge>=55?'就绪':'充能'],['shock','震草惊猪',s.shockCooldown>0?`${Math.ceil(s.shockCooldown)}秒`:'就绪'],['blast','全屏狂爆',s.charge>=100?'就绪':`${s.charge}%`]].forEach(([id,name,note],i)=>this.button(id,name+'\n'+note,16+i*(bw+8),y,bw,50,()=>a.skill(id),{fill:i===1?UI.mint:UI.gold,disabled:s.phase==='settled'||!!s.events.active||id==='shock'&&s.shockCooldown>0,size:14}));
  }
  modalY(height,offset=0){
    const a=this.a,age=Math.min(1,Math.max(0,(a.elapsed-(this.modalOpenedAt??a.elapsed))/.4));
    const spring=a.reducedMotion?0:Math.cos(age*Math.PI*1.5)*(1-age)*10;
    return Math.max(a.safeTop+4,Math.min(a.bottom-height-4,(a.safeTop+a.bottom-height)/2+offset+spring));
  }
  overlay(title,height,offset=0){
    const a=this.a;a.hits=[];this.c.fillStyle=UI.scrim;this.c.fillRect(0,a.safeTop,a.width,a.bottom-a.safeTop);
    const h=Math.min(height,a.bottom-a.safeTop-8),x=12,y=this.modalY(h,offset),w=a.width-24;
    this.paper(x,y,w,h,UI.paper,{modal:true});if(title)this.text(title,x+16,y+30,23,UI.ink,'left',w-92);
    return {x,y,w,h};
  }
  closeButton(r){this.button('close','关闭',r.x+r.w-64,r.y+8,56,44,()=>this.a.close(),{size:14});}
  result(){
    const a=this.a,s=a.model.state,shortfall=Math.max(1,Math.ceil(a.model.bill.target-s.earned));
    const title=resultWon(s.result)?(a.lastSpeedBonus>0?'闪电还清！太强了！':'账单还清！'):(s.earned>=a.model.bill.target*.7?`只差 ¥${money(shortfall)} 就还清！`:'还差一点点');
    const r=this.overlay('',548),x=r.x+12,w=r.w-24;
    // Reserve the action and skill rows first; only illustration space compresses.
    const stars=resultWon(s.result)?(s.result?.stars||s.stageStars[s.stage]||1):0,starSpace=stars?30:0;
    const heroH=Math.max(0,Math.min(96,r.h-423-starSpace)),heroW=heroH*260/96;
    this.c.save();this.c.translate((a.width-heroW)/2,r.y+6);
    drawResultHero(this.c,resultWon(s.result),a.resultElapsed,a.reducedMotion,heroW,heroH);this.c.restore();
    const titleY=r.y+heroH+22+starSpace;
    this.text(title,a.width/2,titleY-starSpace,19,UI.ink,'center',w);
    if(stars){for(let i=0;i<3;i++)star(this.c,a.width/2-24+i*24,titleY-7,9,i<stars?UI.gold:UI.paper,UI.ink,2820+i);}
    const progress=a.reducedMotion?1:Math.min(1,a.resultElapsed/.55);
    const earned=Math.floor(s.earned*(1-(1-progress)**3));
    const pop=a.reducedMotion?1:1+.07*Math.sin(Math.PI*Math.max(0,Math.min(1,(a.resultElapsed-.55)/.32)));
    this.rounded(x,titleY+17,w,46,14,'#fff3d4','#e0be70',1.8);
    this.c.save();this.c.translate(a.width/2,titleY+40);this.c.scale(pop,pop);
    drawIcon(this.c,'coin',-102,-15,30);this.text(`+¥${money(earned)}`,17,0,30,'#c9493b','center',w-62);this.c.restore();
    this.text(`钱包 ¥${money(s.wallet)}`,a.width/2,titleY+79,13,UI.ink,'center',w);
    const unlock=resultWon(s.result)&&s.stage===1&&!s.tutorial.homeVisited;
    const note=a.lastSpeedBonus?`含省时奖 ¥${money(a.lastSpeedBonus)}`:s.rankPromotion?`晋升新头衔：${s.rankPromotion}！`:resultWon(s.result)&&s.stage<=3?'连胜奖励：体力 +1 返还！':'';
    if(unlock){this.text('新玩法解锁：涂鸦小屋！',a.width/2,titleY+94,12,UI.ink,'center',w);this.text('回首页躺赚房租',a.width/2,titleY+109,11,UI.soft,'center',w);}
    else if(note)this.text(note,a.width/2,titleY+99,11,UI.soft,'center',w);
    const actionY=titleY+121,cw=(w-8)/2;
    this.button('next',resultWon(s.result)?'解锁下一张账单 →':'再来一局 →',x,actionY,w,48,()=>a.next(),{size:18});
    if(resultWon(s.result))this.button('double-earnings',s.adDoubled?'本局金币已翻倍':'本局金币 ×2',x,actionY+56,cw,48,()=>a.reward('double'),{disabled:s.adDoubled||s.earned<=0,size:12});
    else this.button('extend','视频 +8秒',x,actionY+56,cw,48,()=>a.reward('extend'),{disabled:s.adExtended,size:13});
    this.button('result-back-title','返回首页',x+cw+8,actionY+56,cw,48,()=>a.backToTitle(),{size:13});
    this.text(unlock&&note?note:'升级一下，下局更强',a.width/2,actionY+116,12,UI.soft,'center');
    SKILLS.forEach((spec,i)=>this.skillCard(spec,i,x+i%2*(cw+8),actionY+130+Math.floor(i/2)*49,cw,44));
  }
  skillCard(spec,index,x,y,w,h){
    const a=this.a,c=this.c,level=a.model.state.skills[spec.id],cost=a.model.skillCost(spec.id),maxed=level>=spec.max,disabled=maxed||a.model.state.wallet<cost;
    this.button('upgrade-'+spec.id,'',x,y,w,h,()=>a.upgrade(spec.id),{disabled,fill:UI.card,onDisabled:()=>a.deny('upgrade-'+spec.id,maxed?'该技能已满级！':`金币不足！还差 ¥${money(cost-a.model.state.wallet)}`)});
    const age=a.elapsed-(a.lastUpgrade?.at??-10),upgraded=a.lastUpgrade?.id===spec.id;
    const entrance=Math.max(0,Math.min(1,(a.resultElapsed-index*.035)/.35));
    const scale=a.reducedMotion?1:upgraded&&age<.34?1+.12*Math.sin(age/.34*Math.PI):.88+.12*entrance+.05*Math.sin(entrance*Math.PI);
    c.save();c.translate(x+23,y+h/2);c.scale(scale,scale);
    blob(c,0,0,18,18,['#fff3cf','#e1eee4','#f8e2e5'][index%3],'#d4b583',2600+index,'oval',1.8);
    drawIcon(c,spec.icon,-13,-13,26);c.restore();
    const tx=x+46,available=w-50,pill=27,nameWidth=available-pill-3;
    this.text(spec.short,tx,y+13,Math.min(13,nameWidth/4),UI.ink,'left',nameWidth);
    this.rounded(x+w-pill-4,y+5,pill,16,8,UI.tint);
    this.text(`Lv.${level}`,x+w-pill/2-4,y+13,9,UI.soft,'center',pill-2);
    if(level<spec.max)drawIcon(c,'coin',tx,y+25,13);
    this.text(level>=spec.max?'已满级':`¥${money(cost)}`,tx+(level<spec.max?15:0),y+32,12,disabled?UI.soft:'#c9493b','left',available-(level<spec.max?15:0),900);
  }

  roadmap(){
    const a=this.a,r=this.overlay('逆袭冒险路线',a.roadmapTab==='leaderboard'?570:a.bottom-a.safeTop-8);this.closeButton(r);
    const bw=(r.w-40)/2;
    [['route','逆袭路线'],['leaderboard','身价榜']].forEach(([id,label],i)=>this.button('roadmap-'+id,label,r.x+16+i*(bw+8),r.y+60,bw,44,()=>{a.roadmapTab=id;},{fill:a.roadmapTab===id?UI.gold:UI.tint}));
    if(a.roadmapTab==='leaderboard'){this.leaderboard(r);return;}
    const p=roadmapFor(a.model.state,a.roadmapChapter);
    this.text(`${p.summary} · ★ ${a.model.totalStars}/72`,r.x+16,r.y+132,12,UI.ink,'left',r.w-142);
    this.button('roadmap-star-chest',a.model.starChestReady?'领星级宝箱':`宝箱 ${a.model.totalStars%6}/6★`,r.x+r.w-118,r.y+110,102,44,()=>a.claimStarChest(),{disabled:!a.model.starChestReady,fill:a.model.starChestReady?UI.gold:UI.tint,size:12});
    const chapterWidth=(r.w-44)/3;
    ['逆袭篇 · 1–12关','暴富篇 · 13–24关','25–36关·敬请期待'].forEach((label,i)=>this.button('chapter-'+i,label,r.x+16+i*(chapterWidth+6),r.y+160,chapterWidth,44,()=>{a.roadmapChapter=i;},{fill:a.roadmapChapter===i?UI.mint:UI.tint,size:11}));
    if(a.roadmapChapter===2){drawComingSoonCard(this.c,r.x+12,r.y+210,r.w-24,r.h-222);return;}
    const scale=Math.min((r.w-24)/340,(r.h-228)/460),x=r.x+(r.w-340*scale)/2,y=r.y+210;
    this.c.save();this.c.translate(x,y);this.c.scale(scale,scale);drawRoadmapMap(this.c,p);this.c.restore();
    if(p.chapter===1)this.text(p.endless.status==='current'?` ${p.endless.name}`:'第25关起无尽模式 · '+p.endless.statusText,a.width/2,r.y+r.h-12,12,UI.ink,'center',r.w-24);
  }
  leaderboard(r){
    const a=this.a,rows=a.model.leaderboardRows(),player=rows.find(row=>row.isPlayer),count=Math.max(1,Math.floor((r.h-218)/64)),pages=Math.ceil(rows.length/count);
    a.leaderboardPage=Math.min(a.leaderboardPage||0,pages-1);
    this.paper(r.x+14,r.y+114,r.w-28,43,UI.gold);
    this.text(`第 ${player.rank} 名 · ${player.name}`,r.x+22,r.y+127,14,UI.ink,'left',r.w-44);
    this.text(`身价 ¥${money(player.worth)} · ${player.rankTitle}`,r.x+22,r.y+146,12,UI.ink,'left',r.w-44);
    const avatars=['boss','gold','magnet','ghost','freezer','bomb','runner','crystal','disguise','pink','gold','pink'];
    rows.slice(a.leaderboardPage*count,(a.leaderboardPage+1)*count).forEach((row,i)=>{
      const x=r.x+14,y=r.y+165+i*64,w=r.w-28,globalIdx=a.leaderboardPage*count+i;
      this.paper(x,y,w,58,row.isPlayer?'#fff0ba':UI.card);
      const medalFill=row.rank===1?'#ffd866':row.rank===2?'#e4eaf0':row.rank===3?'#f0c6a2':UI.tint;
      this.rounded(x+6,y+17,22,22,11,medalFill,UI.border,1.2);
      if(row.rank===1)drawIcon(this.c,'crown',x+9,y+20,16);else this.text(String(row.rank),x+17,y+28,11,UI.ink,'center');
      drawPigPreview(this.c,row.isPlayer?'pink':avatars[globalIdx%avatars.length],true,x+48,y+31,.33);
      const labelW=row.isPlayer?w-76:w-170;
      this.text(row.name,x+68,y+18,12,UI.ink,'left',labelW);
      this.text(`¥${money(row.worth)}${row.isPlayer?' · 你':row.passed?' · 已超越':''}`,x+68,y+40,11,UI.soft,'left',labelW);
      if(!row.isPlayer)this.button('overtake-'+row.id,row.claimable?`领超车奖\n+¥${money(row.overtakeBonus)}`:row.passed?'✓ 已领':'待超越',x+w-100,y+7,92,44,()=>a.claimOvertake(row.id),{disabled:!row.claimable,fill:UI.gold,size:12});
    });
    const y=r.y+r.h-50;
    this.button('leaderboard-prev','上一页',r.x+14,y,80,44,()=>{a.leaderboardPage--;},{disabled:a.leaderboardPage===0,size:13});
    this.text(`${a.leaderboardPage+1} / ${pages}`,a.width/2,y+22,13,UI.soft,'center');
    this.button('leaderboard-next','下一页',r.x+r.w-94,y,80,44,()=>{a.leaderboardPage++;},{disabled:a.leaderboardPage===pages-1,size:13});
  }
  stamina(){
    const a=this.a,r=this.overlay('体力补给站',382),s=a.model.state;this.closeButton(r);
    this.text(`当前体力 ${s.stamina}/5`,a.width/2,r.y+89,26,UI.ink,'center');
    const seconds=Math.ceil(Math.max(0,STAMINA_REGEN_MS-(a.now()-s.staminaUpdatedAt))/1000);
    this.text(s.stamina>=5?'体力已满，出发砸猪！':`每 12 分钟恢复 1 点 · 下次 ${seconds}秒`,a.width/2,r.y+125,14,UI.soft,'center');
    this.button('stamina-ad','视频补满体力 + 开局暴走',r.x+16,r.y+153,r.w-32,54,()=>a.reward('stamina'),{fill:UI.gold});
    this.button('stamina-welfare','摸鱼补给 / 免费通缉',r.x+16,r.y+218,r.w-32,48,()=>{a.welfareTab='supply';a.open('checkin',a.screen==='title');},{fill:UI.gold});
    this.button('share','分享给朋友',r.x+16,r.y+274,r.w-32,48,()=>a.share(),{fill:UI.tint});
    this.text('分享不影响奖励 · 金币仅为游戏数值',a.width/2,r.y+352,12,UI.soft,'center');
  }
  checkin(){
    const a=this.a,r=this.overlay('福利 / 任务',550),s=a.model.state;this.closeButton(r);
    const daily=a.model.refreshDaily(a.now()),tabW=(r.w-44)/3;
    [['checkin','7日签到'],['daily','今日任务'],['supply','补给/通缉']].forEach(([id,label],i)=>this.button('welfare-'+id,label,r.x+14+i*(tabW+8),r.y+60,tabW,44,()=>{a.welfareTab=id;},{fill:a.welfareTab===id?UI.gold:UI.tint,size:13}));
    if(a.welfareTab==='supply'){this.supplies(r);return;}
    if(a.welfareTab==='daily'){
      DAILY_QUESTS.forEach((q,i)=>{const y=r.y+124+i*94,claimed=daily.claimed.includes(q.id),done=daily.progress[q.id]>=q.target;
        this.paper(r.x+14,y,r.w-28,82,UI.paper);this.text(q.name,r.x+24,y+23,15,UI.ink,'left',r.w-132);
        if(q.coins)drawIcon(this.c,'coin',r.x+24,y+44,16);
        this.text(`${daily.progress[q.id]}/${q.target} · ${q.coins?'+¥'+money(q.coins):'体力 +'+q.stamina}`,r.x+44,y+54,12,UI.soft);
        this.button('daily-'+q.id,claimed?'已领取':done?'领取':'未完成',r.x+r.w-96,y+17,72,48,()=>a.claimDaily(q.id),{disabled:claimed||!done,fill:UI.mint,size:14});
      });this.text('每天零点刷新 · 达标即可免费领',a.width/2,r.y+430,13,UI.soft,'center');return;
    }
    const can=a.model.canCheckIn(a.now()),cw=(r.w-46)/3,gap=9,first=r.y+116,ch=Math.min(126,(r.h-288)/2);
    CHECKIN_REWARDS.forEach((reward,i)=>{
      const wide=i===6,x=r.x+14+(wide?0:i%3*(cw+gap)),y=wide?first+2*(ch+gap):first+Math.floor(i/3)*(ch+gap),w=wide?r.w-28:cw,h=wide?76:ch;
      const claimed=i<s.checkin.days,today=can&&i===s.checkin.days;
      const entrance=a.reducedMotion?1:Math.max(0,Math.min(1,(a.elapsed-(this.modalOpenedAt??a.elapsed)-i*.035)/.4));
      const scale=.94+.06*entrance+.025*Math.sin(entrance*Math.PI);
      this.c.save();this.c.translate(x+w/2,y+h/2);this.c.scale(scale,scale);this.c.translate(-x-w/2,-y-h/2);
      let fill=claimed?UI.tint:today?'#fff3cf':UI.card;
      if(wide){fill=this.c.createLinearGradient(x,y,x+w,y);fill.addColorStop(0,'#fff1c2');fill.addColorStop(1,'#ffe394');}
      if(today)this.rounded(x-3,y-3,w+6,h+6,16,'rgba(245,204,93,.22)');
      this.paper(x,y,w,h,fill,{radius:13,stroke:wide?UI.ink:today?'#d4941d':UI.border,lineWidth:wide?2.2:today?2.5:1.8});
      this.text(`第 ${i+1} 天${wide?' · 逆袭大奖':''}`,wide?x+59:x+w/2,y+16,12,UI.ink,wide?'left':'center',w-8);
      drawIcon(this.c,reward.pigLevel?'pig':reward.staminaFull&&!reward.coins?'bolt':'coin',wide?x+12:x+w/2-16,wide?y+19:y+26,28);
      const label=reward.coins?`¥${money(reward.coins)}${wide?' + 开局暴走':''}`:reward.pigLevel?`Lv.${reward.pigLevel} 小猪`:'体力补满 + 暴走';
      this.text(label,wide?x+59:x+w/2,wide?y+40:y+62,12,UI.ink,wide?'left':'center',wide?w-70:w-8);
      if(claimed){this.c.save();this.c.translate(x+w-23,y+h-14);this.c.rotate(-.16);this.rounded(-18,-9,36,18,1,null,UI.danger);this.text('已领',0,0,12,UI.danger,'center');this.c.restore();}
      else if(today)this.text('今日可领',wide?x+w-44:x+w/2,y+h-12,11,'#76500e','center');
      this.c.restore();
    });
    const y=first+2*(ch+gap)+88,bw=(r.w-36)/2;
    this.button('checkin-claim',can?'领取今日奖励':s.checkin.days===7?'七日已领完':'今日已签到',r.x+14,y,bw,48,()=>a.checkIn(),{disabled:!can,fill:UI.mint,size:14});
    this.button('checkin-double','金币 ×2',r.x+22+bw,y,bw,48,()=>a.reward('checkin'),{disabled:!can,fill:UI.gold,size:14});
    this.text('累计签到 · 小猪/体力不翻倍 · 满窝折现金币',a.width/2,y+64,11,UI.soft,'center',r.w-20);
  }
  supplies(r){
    const a=this.a,s=a.model.state,c=this.c,w=(r.w-40)/3;
    this.text('摸鱼饭点补给',r.x+14,r.y+120,15);
    a.model.mealStatus(a.now()).forEach((meal,i)=>{
      const x=r.x+14+i*(w+6),y=r.y+134;
      this.paper(x,y,w,107,UI.tint);
      this.text(meal.name,x+w/2,y+15,12,UI.ink,'center',w-6);
      this.text(`${meal.startHour}:00–${meal.endHour}:00`,x+w/2,y+33,10,UI.soft,'center',w-6);
      this.text(`+2体力${meal.coins?' +¥188':''}`,x+w/2,y+49,10,UI.soft,'center',w-4);
      this.button('meal-'+meal.id,meal.claimed?'已领':meal.active?'领补贴':'未到点',x+4,y+59,w-8,44,()=>a.claimMeal(meal.id),{disabled:meal.claimed||!meal.active,fill:UI.gold,size:12});
    });
    const spec=a.model.dailyBounty(a.now()),b=s.bounty,y=r.y+250,h=r.h-258;
    if(this.bountyDay!==spec.dayKey){this.bountyDay=spec.dayKey;a.bountyHitAt=undefined;a.bountyFeedback='';}
    this.paper(r.x+14,y,r.w-28,h,'#fff1cf',{stroke:UI.ink});
    this.text('每日通缉猪 · 零体力追债',a.width/2,y+15,11,UI.danger,'center');
    this.text(spec.name,a.width/2,y+36,17,UI.ink,'center',r.w-46);
    this.text(spec.tagline,a.width/2,y+55,11,UI.soft,'center',r.w-46);
    const artH=Math.max(44,h-130),scale=Math.min((r.w-40)/280,artH/116),artY=y+64;
    c.save();c.translate(a.width/2-140*scale,artY);c.scale(scale,scale);
    drawBountyPig(c,{time:a.elapsed,hitAge:a.bountyHitAt===undefined?Infinity:a.elapsed-a.bountyHitAt,reduced:a.reducedMotion,defeated:b.cleared,skin:s.weaponSkin,tier:a.model.weaponTier,specId:spec.id});c.restore();
    if(!spec.cleared)a.hits.push({id:'bounty-hit',x:r.x+20,y:artY,w:r.w-40,h:artH,action:()=>a.hitBounty()});
    this.bar(r.x+26,y+h-61,r.w-52,spec.cleared?0:b.maxHp?b.hp:spec.hp,b.maxHp||spec.hp);
    this.text(`${spec.cleared?'今日已归案':b.active?'继续砸！':'点猪开砸'} · 赏金 ¥${money(b.reward||spec.reward)}`,a.width/2,y+h-35,13,UI.ink,'center',r.w-46);
    this.text(spec.cleared?'赏金已到账，明天再来！':a.bountyFeedback||'点上方通缉猪，每天一份赏金',a.width/2,y+h-15,11,UI.soft,'center',r.w-46);
  }
  home(){
    const a=this.a,s=a.model.state,w=a.width,top=a.safeTop;
    const showGuide=s.tutorial.homeWelcomed&&!s.tutorial.homeVisited,controls=a.bottom-62;
    const diary=s.tutorial.homeWelcomed?s.home.diary.pending:null;
    // Diary floats as a pig speech bubble inside the room, so it never squeezes the room height.
    const bannerBottom=showGuide?top+134:top+76;
    // Full-bleed edge-to-edge & top-to-bottom room (wall-to-wall, floor all the way behind bottom buttons).
    const roomTop=bannerBottom,roomBoxH=Math.max(40,controls-roomTop-4);
    const scaleX=w/346,scaleY=Math.max(scaleX,(a.height-roomTop)/425);
    const rx=-7*scaleX,drawY=roomTop-12*scaleY;
    a.hits=[];this.c.fillStyle=UI.paper;this.c.fillRect(0,0,w,a.height);
    a.roomRect={x:rx,y:roomTop,w:360*scaleX,h:roomBoxH,scale:scaleX,drawY,scaleY};
    this.c.save();this.c.beginPath();this.c.rect(0,roomTop,w,a.height-roomTop);this.c.clip();
    // Cache static room shell (wall, floor, window, equipped furniture) onto an offscreen canvas so Home runs at 60fps.
    const shellKey=JSON.stringify(s.home.equipped)+'|'+(a.model.setProgress('forest').complete?1:0)+'|'+a.dpr;
    if(!this.homeShellCanvas&&typeof a.host?.createCanvas==='function')this.homeShellCanvas=a.host.createCanvas();
    if(this.homeShellCanvas){
      if(this.homeShellKey!==shellKey){
        const sd=Math.min(2,a.dpr||1);
        this.homeShellCanvas.width=Math.round(360*sd);this.homeShellCanvas.height=Math.round(450*sd);
        const sc=this.homeShellCanvas.getContext('2d');
        sc.setTransform(sd,0,0,sd,0,0);sc.clearRect(0,0,360,450);
        drawRoomShell(sc,a.model);
        this.homeShellKey=shellKey;
      }
      this.c.drawImage(this.homeShellCanvas,rx,drawY,360*scaleX,450*scaleY);
    }else{
      this.c.save();this.c.translate(rx,drawY);this.c.scale(scaleX,scaleY);drawRoomShell(this.c,a.model);this.c.restore();
    }
    // Draw poops BEFORE bathtub & residents so poops sit on the floor behind the tub (never floating on top).
    const mapY=y=>drawY+y*scaleY;
    for(const p of s.home.care.poops){this.c.save();this.c.translate(rx+p.x*scaleX,mapY(p.y));this.c.scale(scaleX,scaleX);drawPoop(this.c,0,0,a.elapsed,p.id+1500);this.c.restore();}
    a.syncResidents();
    if(a.bath){this.c.save();this.c.translate(rx+180*scaleX,mapY(344));this.c.scale(scaleX,scaleX);drawBathtubBack(this.c,0,0,a.elapsed);this.c.restore();}
    const residents=[...a.residents].sort((r,t)=>Number(r.dragging)-Number(t.dragging)||r.y-t.y);
    residents.forEach((resident,i)=>{
      const {level,index=9}=resident,sleeping=resident.state==='sleep'&&!a.bath;
      const x=a.bath?180+(i-(residents.length-1)/2)*Math.min(44,128/Math.max(1,residents.length-1)):resident.x;
      const y=a.bath?326+(a.reducedMotion?0:Math.sin(a.elapsed*3+i)*2.5):resident.y-(resident.dragging?12:0);
      resident.drawX=x;resident.drawY=y;
      const sx=rx+x*scaleX,sy=mapY(y);
      this.c.save();this.c.translate(sx,sy);this.c.scale(scaleX,scaleX);
      if(resident.dragging){this.c.save();this.c.globalAlpha=.18;blob(this.c,0,25,24,7,UI.ink,null,1800,'oval',0);this.c.restore();}
      this.c.save();
      if(resident.dragging){this.c.scale(1.12,1.12);for(const dx of [-12,12])line(this.c,dx,12,dx+Math.sin(a.elapsed*22+dx)*5,22,UI.ink,2,1801+dx);}
      if(sleeping){this.c.rotate(-.07);this.c.scale(1,.82);}
      if(resident.hamster){this.c.scale(.78,.78);drawHamster(this.c,{x:0,y:23,z:-1.4},{resting:resident.state!=='walk',eyesClosed:sleeping});}
      else drawMergePig(this.c,level,0,0,17,a.reducedMotion?0:a.elapsed,index,{resting:resident.state!=='walk',eyesClosed:sleeping,shiny:s.home.shiny[index]});
      this.c.restore();
      if(a.bath)drawBathTowel(this.c,0,-30);
      else if(sleeping)this.text('Zzz',19,-31,14,UI.soft,'center');
      else if(resident.furniture==='decor')for(let k=0;k<3;k++)drawIcon(this.c,'sparkle',-25+k*18,-38,13);
      else if(resident.heart>0){drawIcon(this.c,'heart',7,-41,18);if(resident.furniture==='major')drawIcon(this.c,'music',-26,-38,16);}
      if(!a.bath&&!resident.hamster)this.text(s.home.pigNames[index]||MERGE_PIGS[level-1].name,0,29,11,'#70553d','center',70);
      if(s.home.care.clean<85)drawDirtMarks(this.c,0,0,index+1600,Math.min(1,(85-s.home.care.clean)/40),a.elapsed);
      this.c.restore();
    });
    if(a.bath){
      this.c.save();this.c.translate(rx+180*scaleX,mapY(344));this.c.scale(scaleX,scaleX);drawBathtubFront(this.c,0,0,a.elapsed);this.c.restore();
      // Live bath progress bar floating right above the bathtub so player sees exact rubs remaining.
      const cleanVal=Math.round(s.home.care.clean),leftHits=Math.max(0,Math.ceil((100-cleanVal)/15));
      const bwBath=186,bhBath=34,bxBath=rx+180*scaleX-bwBath/2,byBath=Math.max(roomTop+8,mapY(258)-bhBath);
      this.rounded(bxBath,byBath+2,bwBath,bhBath,14,'rgba(92,61,40,.16)');
      this.rounded(bxBath,byBath,bwBath,bhBath,14,'rgba(255,253,246,.96)',UI.ink,1.6);
      this.text(leftHits>0?`搓泡泡 ${cleanVal}% · 还需 ${leftHits} 下`:'洗白白啦！',bxBath+bwBath/2,byBath+11,11,UI.ink,'center',bwBath-14);
      this.rounded(bxBath+12,byBath+21,bwBath-24,8,4,'#e4eef2');
      if(cleanVal>0)this.rounded(bxBath+12,byBath+21,Math.max(8,(bwBath-24)*cleanVal/100),8,4,'#6ec4dd');
    }
    for(const b of a.bubbles){this.c.save();this.c.translate(rx+b.x*scaleX,mapY(b.y)-b.age*20*scaleX);this.c.scale(scaleX,scaleX);drawBathBubble(this.c,0,0,8+b.age*12,1-b.age/.9);this.c.restore();}
    for(const sweep of a.sweeps){this.c.save();this.c.translate(rx+sweep.x*scaleX,mapY(sweep.y));this.c.scale(scaleX,scaleX);drawBroomSweep(this.c,0,0,sweep.age/.8);this.c.restore();}
    if(a.snack){this.c.save();this.c.translate(rx+180*scaleX,mapY(318));this.c.scale(scaleX,scaleX);drawSnack(this.c,a.snack.kind,0,0,a.snack.age/4.2);this.c.restore();}
    this.c.restore();
    // Top header bar floating cleanly above the full-width room.
    this.c.fillStyle=UI.paper;this.c.fillRect(0,0,w,top+74);
    const homeTitle=s.home.name||'我的涂鸦小屋',maxTitleW=w-136;
    this.text(homeTitle,16,top+27,22,UI.ink,'left',maxTitleW);
    let measured=homeTitle.length*22;
    if(this.c.measureText){this.c.save();this.c.font='700 22px Kaiti, STKaiti, sans-serif';measured=Math.ceil(this.c.measureText(homeTitle).width);this.c.restore();}
    const titleW=Math.min(maxTitleW,measured);
    drawIcon(this.c,'pen',16+titleW+8,top+17,18);
    a.hits.push({id:'home-rename',x:12,y:top+4,w:Math.min(w-92,titleW+40),h:44,action:()=>{a.audio.play('uiClick');a.openHomeRename();}});
    this.button('close','关闭',w-72,top+4,56,44,()=>a.close(),{size:14});
    // Visual status pills: [coin wallet + rate] [tub clean bar] [apple hunger bar]
    const barY=top+49,pillH=24,cleanPct=Math.max(0,Math.min(1,s.home.care.clean/100)),hungerPct=Math.max(0,Math.min(1,s.home.care.hunger/100));
    const statW=68,gapStat=6,hungerX=w-14-statW,cleanX=hungerX-gapStat-statW,walletPillW=Math.max(108,cleanX-14-gapStat);
    this.rounded(14,barY,walletPillW,pillH,12,'#fffdf6',UI.border,1.4);
    drawIcon(this.c,'coin',19,barY+3,18);
    this.text(`¥${money(s.wallet)}`,40,barY+12,13,UI.ink,'left',walletPillW-68);
    this.text(`+${a.model.homeRatePerMinute.toLocaleString('zh-CN',{maximumFractionDigits:0})}/分`,14+walletPillW-6,barY+12,10,UI.soft,'right',46);
    const drawStatPill=(px,iconName,pct,fill)=>{
      this.rounded(px,barY,statW,pillH,12,'#fffdf6',UI.border,1.4);
      drawIcon(this.c,iconName,px+5,barY+4,16);
      const bx=px+24,bw=statW-30,by=barY+8,bh=8;
      this.rounded(bx,by,bw,bh,4,'#efe4ce');
      if(pct>.02)this.rounded(bx,by,Math.max(6,bw*pct),bh,4,pct<.35?UI.primary:fill);
    };
    drawStatPill(cleanX,'tub',cleanPct,'#7cc4d9');
    drawStatPill(hungerX,'apple',hungerPct,'#f2b949');
    if(showGuide){
      const manage=s.tutorial.homeGuideStep===1;
      this.paper(12,top+78,w-24,54,UI.tint);
      const lines=manage?['新手引导 2/2：猪窝合成，装修买家具','永久加成砸猪金币！']:['新手引导 1/2：点右侧圆钮铲屎/搓澡/喂食','小猪开心，房租 ×1.3！'];
      lines.forEach((line,i)=>this.text(line,20,top+95+i*20,12,UI.ink,'left',w-116));
      this.button('home-guide-next',manage?'知道了!':'下一步',w-86,top+83,66,44,()=>a.nextHomeGuide(),{fill:UI.tint,size:13});
    }
    if(diary){
      // Cute floating pig speech bubble inside the room with clean 2-line wrapping (never squished).
      const bw=Math.min(w-24,336),bh=58,bx=(w-bw)/2,by=roomTop+6;
      this.c.save();
      this.rounded(bx,by+3,bw,bh,18,'rgba(92,61,40,.14)');
      this.rounded(bx,by,bw,bh,18,'#fffdf6',UI.ink,2);
      this.c.beginPath();this.c.moveTo(bx+40,by+bh-1);this.c.lineTo(bx+32,by+bh+10);this.c.lineTo(bx+54,by+bh-1);this.c.closePath();
      this.c.fillStyle='#fffdf6';this.c.fill();
      this.c.beginPath();this.c.moveTo(bx+40,by+bh);this.c.lineTo(bx+32,by+bh+10);this.c.lineTo(bx+54,by+bh);
      this.c.strokeStyle=UI.ink;this.c.lineWidth=2;this.c.stroke();
      this.c.restore();
      drawIcon(this.c,'pig',bx+10,by+14,30);
      const textAreaW=bw-132,perLine=Math.max(10,Math.floor(textAreaW/12)),chars=Array.from(diary.text);
      const l1=chars.slice(0,perLine).join(''),rest=chars.slice(perLine);
      const l2=rest.length>perLine?rest.slice(0,perLine-1).join('')+'…':rest.join('');
      if(l2){
        this.text(l1,bx+46,by+20,12,UI.ink,'left',textAreaW);
        this.text(l2,bx+46,by+38,12,UI.ink,'left',textAreaW);
      }else{
        this.text(l1,bx+46,by+29,12,UI.ink,'left',textAreaW);
      }
      this.rounded(bx+bw-82,by+13,72,32,16,UI.gold,UI.ink,1.6);
      this.text(`+¥${money(diary.coins)}`,bx+bw-46,by+29,12,UI.ink,'center',66);
      a.hits.push({id:'home-diary-claim',x:bx,y:by,w:bw,h:bh,action:()=>a.claimHomeDiary()});
    }
    if(s.home.parcel.ready){
      const compact=controls-bannerBottom<90,half=compact?22:28,artScale=compact?.7:1;
      const px=Math.max(38,rx+68*scaleX),py=Math.min(controls-half-8,Math.max(bannerBottom+(diary?72:0)+half+2,mapY(336)));
      this.c.save();this.c.translate(px,py);this.c.scale(artScale,artScale);
      drawParcelBox(this.c,0,0,a.reducedMotion?0:a.elapsed,2500);this.c.restore();
      a.hits.push({id:'home-parcel',x:px-half,y:py-half,w:half*2,h:half*2,action:()=>a.openParcel()});
    }
    if(a.homeReward&&a.elapsed-a.homeReward.at<1.5){
      const age=a.elapsed-a.homeReward.at;
      this.c.save();this.c.globalAlpha=Math.min(1,(1.5-age)*2);
      this.text(a.homeReward.text,w/2,controls-56-(a.reducedMotion?0:age*20),15,UI.ink,'center',w-48);this.c.restore();
    }
    // Floating circular care buttons on the right side of the room (keeps bottom dock clean & airy).
    const careSize=46,careGap=8,careX=w-careSize-12,careStartY=controls-careSize*3-careGap*2-10;
    const careItems=[
      ['scoop','broom','铲屎',s.home.care.poops.length,()=>a.scoop()],
      ['bath','tub',a.bath?'搓猪':'搓澡',0,()=>{a.touchCancel();a.bath=!a.bath;if(a.bath){a.audio.play('oink');a.audio.play('bubble');}a.notice(a.bath?'按住小猪，来回搓泡泡':'洗澡完成');}],
      ['feed','apple','喂食',0,()=>{a.feed(['apple','melon','tea'][s.home.care.fedCount%3]);}]
    ];
    careItems.forEach(([id,iconName,_label,badge,fn],i)=>{
      const cy=careStartY+i*(careSize+careGap),active=id==='bath'&&a.bath;
      const pressed=a.pointer?.hit?.id===id&&!a.pointer.cancelled,dy=pressed?2:0;
      this.c.save();
      this.rounded(careX,cy+3,careSize,careSize,careSize/2,'rgba(92,61,40,.18)');
      this.rounded(careX,cy+dy,careSize,careSize,careSize/2,active?UI.mint:'#fffdf6',active?UI.ink:UI.border,active?2:1.8);
      drawIcon(this.c,iconName,careX+(careSize-26)/2,cy+dy+(careSize-26)/2,26);
      if(badge>0){
        this.rounded(careX+careSize-15,cy+dy-3,18,16,8,UI.danger,'#fffdf6',1.4);
        this.text(String(badge),careX+careSize-6,cy+dy+5,10,'#fffdf6','center',16);
      }
      this.c.restore();
      a.hits.push({id,x:careX,y:cy,w:careSize,h:careSize,action:()=>{a.audio.play('uiClick');fn();}});
    });
    // Single-row icon-first bottom dock: [pig nest] [coin rent] [video x2] [home shop]
    const navSize=52,navY=controls+2,dblW=64,gap=8;
    const nestX=12,shopX=w-12-navSize;
    const centerLeft=nestX+navSize+gap,centerRight=shopX-gap;
    const rentW=Math.max(84,centerRight-centerLeft-dblW-6),rentX=centerLeft,dblX=rentX+rentW+6;
    const drawCircleNav=(id,iconName,cx,fn)=>{
      const pressed=a.pointer?.hit?.id===id&&!a.pointer.cancelled,dy=pressed?2:0;
      this.c.save();
      this.rounded(cx,navY+3,navSize,navSize,navSize/2,'rgba(92,61,40,.20)');
      this.rounded(cx,navY+dy,navSize,navSize,navSize/2,'#fffdf6',UI.ink,2);
      drawIcon(this.c,iconName,cx+(navSize-28)/2,navY+dy+(navSize-28)/2,28);
      this.c.restore();
      a.hits.push({id,x:cx,y:navY,w:navSize,h:navSize,action:()=>{a.audio.play('uiClick');fn();}});
    };
    drawCircleNav('nest','pig',nestX,()=>a.openHomeDrawer('nest'));
    drawCircleNav('shop','roller',shopX,()=>a.openHomeDrawer('shop'));
    const canRent=a.model.homeClaimable>=1;
    // Hero jelly pill for rent collection (coin icon + amount, zero wordy clutter).
    {
      const pressed=canRent&&a.pointer?.hit?.id==='rent'&&!a.pointer.cancelled,dy=pressed?3:0,ry=controls+3,rh=50;
      this.c.save();if(!canRent)this.c.globalAlpha=.55;
      this.rounded(rentX,ry+4,rentW,rh,25,UI.primaryShadow);
      this.rounded(rentX,ry+dy,rentW,rh,25,UI.primary,UI.ink,2.2);
      this.c.save();this.c.globalAlpha=.22;this.rounded(rentX+14,ry+dy+5,rentW-28,10,5,'#ffffff');this.c.restore();
      const rentText=canRent?`¥${money(a.model.homeClaimable)}`:'攒房租';
      this.c.save();this.c.font='900 16px Kaiti, STKaiti, sans-serif';
      const tw=Math.min(rentW-36,this.c.measureText?this.c.measureText(rentText).width:rentText.length*14);
      this.c.restore();
      const gw=22+6+tw,gx=rentX+(rentW-gw)/2;
      drawIcon(this.c,'coin',gx,ry+dy+(rh-22)/2,22);
      this.text(rentText,gx+22+6+tw/2,ry+dy+rh/2,16,UI.paper,'center',rentW-34,900);
      this.c.restore();
      if(canRent)a.hits.push({id:'rent',x:rentX,y:ry,w:rentW,h:rh,action:()=>{a.audio.play('uiClick');a.claimRent();}});
    }
    // Compact golden x2 video pill right next to the rent hero pill.
    {
      const pressed=canRent&&a.pointer?.hit?.id==='rent-double'&&!a.pointer.cancelled,dy=pressed?3:0,ry=controls+3,rh=50;
      this.c.save();if(!canRent)this.c.globalAlpha=.55;
      this.rounded(dblX,ry+4,dblW,rh,25,UI.goldShadow);
      this.rounded(dblX,ry+dy,dblW,rh,25,UI.gold,UI.ink,2.2);
      drawIcon(this.c,'video',dblX+10,ry+dy+(rh-18)/2,18);
      this.text('×2',dblX+43,ry+dy+rh/2,15,UI.ink,'center',28,900);
      this.c.restore();
      if(canRent)a.hits.push({id:'rent-double',x:dblX,y:ry,w:dblW,h:rh,action:()=>{a.audio.play('uiClick');a.reward('rent');}});
    }
    if(showGuide){
      if(s.tutorial.homeGuideStep===0)this.guidePulse(careX-2,careStartY-2,careSize+4,careSize*3+careGap*2+4);
      else for(const id of ['nest','shop']){const hit=a.hits.find(h=>h.id===id);this.guidePulse(hit.x,hit.y,hit.w,hit.h);}
    }
    if(a.drawer)this.drawer();
    if(a.homeNotice&&s.tutorial.homeWelcomed&&(!a.toast||a.now()<a.toast.until)){
      // Compact auto-width pill floating near the top of the room so it never covers the bathtub, parcel or care buttons.
      const maxW=w-48,perLine=Math.max(10,Math.floor((maxW-28)/13)),chars=Array.from(a.homeNotice),lines=[];
      while(chars.length)lines.push(chars.splice(0,perLine).join(''));
      let textW=0;this.c.save();this.c.font='700 12px Kaiti, STKaiti, sans-serif';
      for(const l of lines)textW=Math.max(textW,this.c.measureText?this.c.measureText(l).width:l.length*12);this.c.restore();
      const pw=Math.min(maxW,textW+32),ph=lines.length*17+12,px=(w-pw)/2;
      const py=a.drawer?top+54:bannerBottom+(diary?76:10);
      const age=a.toast?Math.max(0,(a.toast.until-a.now())/1000):1,alpha=Math.min(1,age*3);
      this.c.save();this.c.globalAlpha=alpha;
      this.rounded(px,py+2,pw,ph,ph/2>16?14:ph/2,'rgba(92,61,40,.16)');
      this.rounded(px,py,pw,ph,ph/2>16?14:ph/2,'rgba(255,248,226,.96)',UI.ink,1.6);
      lines.forEach((text,i)=>this.text(text,w/2,py+ph/2+(i-(lines.length-1)/2)*17,12,UI.ink,'center',pw-20));
      this.c.restore();
    }
    if(a.renameSlot!==null)this.rename();
    if(!s.tutorial.homeWelcomed)this.homeWelcome();
  }
  guidePulse(x,y,w,h){
    const c=this.c,pulse=this.a.reducedMotion ? .5 : (1+Math.sin(this.a.elapsed*Math.PI*2/1.35))/2;
    c.save();
    this.rounded(x-2,y-2,w+4,h+4,16,null,'#d99a14',2.6);
    c.globalAlpha=.25+pulse*.35;
    this.rounded(x-4,y-4,w+8,h+8,18,null,UI.gold,2.5+pulse*3.5);
    c.restore();
  }
  homeUnlock(){
    const a=this.a,c=this.c,w=Math.min(350,a.width-32),h=Math.min(440,a.bottom-a.safeTop-8),x=(a.width-w)/2,y=this.modalY(h);
    a.hits=[];c.fillStyle=UI.scrim;c.fillRect(0,a.safeTop,a.width,a.bottom-a.safeTop);
    this.paper(x,y,w,h,UI.paper,{modal:true});
    c.save();c.translate(a.width/2,y+26);c.rotate(-.07);
    tear(c,-63,-14,126,28,'#fff9ec',UI.danger,2400);this.text('新玩法解锁！',0,0,14,UI.danger,'center');c.restore();
    this.text('涂鸦小屋开张啦！',a.width/2,y+65,26,UI.ink,'center',w-24);
    const artHeight=Math.min(156,Math.max(40,h-270)),artWidth=Math.min(w-28,artHeight*260/156);
    c.save();c.translate((a.width-artWidth)/2,y+86);drawHomeUnlockPreview(c,artWidth,artHeight);c.restore();
    this.text('养猪合高阶 · 买家具永久加砸猪金币 ·',a.width/2,y+h-167,13,UI.soft,'center',w-24);
    this.text('离线 8 小时躺赚房租',a.width/2,y+h-145,13,UI.soft,'center',w-24);
    this.button('home-unlock-go','立即去小屋领搭档！',x+16,y+h-119,w-32,48,()=>a.dismissHomeUnlock(true),{fill:UI.gold,size:18});
    this.button('home-unlock-later','先看结算',x+16,y+h-61,w-32,44,()=>a.dismissHomeUnlock(),{fill:UI.tint,size:14});
  }
  homeWelcome(){
    const a=this.a,c=this.c,w=Math.min(350,a.width-32),h=340,x=(a.width-w)/2,y=this.modalY(h);
    a.hits=[];c.fillStyle=UI.scrim;c.fillRect(0,a.safeTop,a.width,a.bottom-a.safeTop);
    this.paper(x,y,w,h,UI.paper,{modal:true});this.text('小屋开张大礼包！',a.width/2,y+32,24,UI.ink,'center',w-24);
    this.text('两位搭档，陪你把小日子过红火。',a.width/2,y+63,13,UI.soft,'center',w-24);
    this.paper(x+12,y+87,w-24,78,UI.tint);drawIcon(c,'pig',x+22,y+103,44);
    this.text('Lv.1 呆萌奶猪 · 初始房客',x+76,y+109,15,UI.ink,'left',w-90);
    this.text('免费入住猪窝躺赚 ¥6/分',x+76,y+139,13,UI.ink,'left',w-90);
    this.paper(x+12,y+177,w-24,88,UI.tint);drawIcon(c,'hamster',x+22,y+195,44);
    this.text('布丁仓鼠 · 免费室友',x+76,y+197,15,UI.ink,'left',w-90);
    this.text('陪玩作伴，升级「打工仓鼠」',x+76,y+222,12,UI.ink,'left',w-90);
    this.text('技能还会上场自动敲罐！',x+76,y+244,12,UI.ink,'left',w-90);
    this.button('home-welcome-claim','收下搭档，开始经营！',x+16,y+280,w-32,48,()=>a.claimHomeWelcome(),{fill:UI.gold,size:16});
  }
  rename(){
    const a=this.a,isHome=a.renameSlot==='home',r=this.overlay(isHome?'给小屋起个名字':'给小猪起个名字',338),bw=(r.w-40)/2;
    this.button('rename-cancel','取消',r.x+r.w-64,r.y+8,56,44,()=>{a.renameSlot=null;},{size:14});
    this.text(isHome?'选个有趣名字，或输入 1–10 字':'选个可爱昵称，或输入 1–6 字',a.width/2,r.y+68,14,UI.soft,'center');
    (isHome?HOME_NAMES:PIG_NICKNAMES).forEach((name,i)=>this.button('rename-name-'+i,name,r.x+16+i%2*(bw+8),r.y+91+Math.floor(i/2)*56,bw,48,()=>a.rename(name),{fill:UI.tint}));
    this.button('rename-custom',isHome?'自定义名称':'自定义昵称',r.x+16,r.y+267,r.w-32,48,()=>a.customRename(),{fill:UI.tint});
  }
  drawer(){
    const a=this.a,w=a.width,h=Math.min(395,a.bottom-a.safeTop-62),y=a.bottom-h;
    a.hits=[];this.c.fillStyle=UI.scrim;this.c.fillRect(0,a.safeTop,w,y-a.safeTop);this.paper(8,y,w-16,h,UI.paper,{modal:true});
    this.text(a.drawer==='nest'?'合成猪窝':'小屋装修店',22,y+26,22);
    this.button('drawer-close','收起',w-76,y+5,56,44,()=>{a.drawer=null;a.selectedNest=null;},{size:14});
    if(a.drawer==='nest'){
      const cw=(w-48)/4,ch=90;
      a.model.state.home.nest.forEach((level,i)=>{const x=12+i%4*(cw+8),yy=y+64+Math.floor(i/4)*(ch+8);
        const home=a.model.state.home;
        this.button('nest-'+i,'',x,yy,cw,ch,()=>a.selectNest(i),{fill:a.selectedNest===i?UI.gold:UI.card});blob(this.c,x+cw/2,yy+60,cw*.4,10,'#d6ce9d',UI.ink,700+i,'oval',1);drawMergePig(this.c,level,x+cw/2,yy+34,18,a.elapsed,i,{shiny:home.shiny[i]});
        this.text(level?(home.pigNames[i]||`Lv.${level}`):'+ 空位',x+cw/2,yy+76,12,UI.ink,'center',cw-4);
        if(level){drawIcon(this.c,'pen',x+cw-25,yy+1,20);a.hits.push({id:'rename-'+i,x:x+cw-44,y:yy-8,w:44,h:44,action:()=>a.openRename(i)});}
      });
      this.text('同级二合一 · 10% 闪光房租 ×1.5',w/2,y+273,13,UI.soft,'center');
      const nestFull=!a.model.state.home.nest.includes(0),adoptCost=a.model.adoptionCost;
      this.button('adopt',`领养奶猪 ¥${money(adoptCost)}`,22,y+296,w-44,50,()=>a.adopt(),{fill:UI.tint,disabled:nestFull||a.model.state.wallet<adoptCost,onDisabled:()=>a.deny('adopt',nestFull?'猪窝已满！先合成两只同级猪':`金币不足！还差 ¥${money(adoptCost-a.model.state.wallet)}`)});
    }else{
      this.text(`新品预告：${COMING_SOON_THEMES.map(theme=>theme.name).join(' · ')}（敬请期待）`,w/2,y+h-14,10,UI.soft,'center',w-40);
      this.button('theme-prev','‹',16,y+56,44,44,()=>{a.themeIndex=(a.themeIndex+5)%6;});
      const theme=a.theme,progress=a.model.setProgress(theme.id),themeOpen=a.model.isThemeUnlocked(theme.id);
      if(!themeOpen)drawIcon(this.c,'lock',w/2-62,y+61,16);
      this.text(theme.name+` ${progress.owned}/6`,w/2+(themeOpen?0:8),y+70,17,UI.ink,'center');
      this.text(themeOpen?`齐套房租 +${Math.round((theme.rentMultiplier-1)*100)}% · 砸猪 +${Math.round(theme.smashBonus*100)}%`:`第 ${theme.unlockStage} 关解锁`,w/2,y+91,11,UI.soft,'center');
      this.button('theme-next','›',w-60,y+56,44,44,()=>{a.themeIndex=(a.themeIndex+1)%6;});
      const cw=(w-40)/2,ch=(h-120-36)/3;
      a.furnitureItems.forEach((item,i)=>{const x=16+i%2*(cw+8),yy=y+112+Math.floor(i/2)*(ch+6),owned=a.model.state.home.ownedItems.includes(item.id),equipped=a.model.state.home.equipped[item.slot]===item.id,locked=!owned&&!themeOpen;
        this.button('furniture-'+item.id,'',x,yy,cw,ch,()=>a.furniture(item.id),{disabled:!owned&&(!themeOpen||a.model.state.wallet<item.price),fill:equipped?UI.mint:locked?UI.tint:UI.card,onDisabled:()=>a.deny('furniture-'+item.id,locked?`还清第 ${theme.unlockStage-1} 关解锁「${theme.name}」`:`金币不足！还差 ¥${money(item.price-a.model.state.wallet)}`)});
        if(locked){this.c.save();this.c.globalAlpha=.38;drawFurniture(this.c,item.id,x+25,yy+ch/2,.28);this.c.restore();drawIcon(this.c,'lock',x+16,yy+ch/2-9,18);}
        else drawFurniture(this.c,item.id,x+25,yy+ch/2,.28);
        this.text(item.name,x+48,yy+18,12,locked?UI.soft:UI.ink,'left',cw-54);
        drawIcon(this.c,'coin',x+46,yy+31,14);
        this.text(`¥${money(item.price)} · +¥${item.ratePerMinute.toLocaleString('zh-CN')}/分`,x+62,yy+38,10,UI.soft,'left',cw-68);
        this.text(owned?equipped?'已装 · 点此卸下':'换上':themeOpen?'购买':`第${theme.unlockStage}关解锁`,x+48,yy+ch-13,12,locked?UI.soft:UI.danger,'left',cw-54);
      });
    }
  }
  event(){
    const a=this.a,e=a.model.state.events.active;a.hits=a.hits.filter(h=>['back-title','settings-open'].includes(h.id));
    if(e.type==='scratch'){
      if(a.scratchEvent!==e){a.scratchEvent=e;a.scratchCells.clear();this.resetScratch(e);}
      else if(this.scratchCardRef!==e)this.resetScratch(e);
      const r=this.overlay('幸运刮刮乐',340);this.text('手指滑动，刮开涂层领大奖',a.width/2,r.y+77,15,UI.soft,'center');
      const box={x:r.x+22,y:r.y+108,w:r.w-44,h:150};a.scratchRect=box;this.paper(box.x,box.y,box.w,box.h,UI.gold);
      this.text(SCRATCH_REWARDS.find(r=>r.id===e.reward).name,a.width/2,box.y+76,20,UI.ink,'center',box.w-10);
      if(this.scratchCanvas){
        this.c.save();this.c.beginPath();this.c.rect(box.x+2,box.y+2,box.w-4,box.h-4);this.c.clip();
        this.c.drawImage(this.scratchCanvas,box.x+2,box.y+2,box.w-4,box.h-4);
        this.c.restore();
      }
      this.text(`已刮开 ${Math.floor(a.scratchCells.size/96*100)}% · 刮开 55% 自动领奖`,a.width/2,r.y+292,13,UI.ink,'center');
    }else{
      this.c.fillStyle='rgba(255,248,231,.88)';this.c.fillRect(0,a.stageTop,a.width,a.stageHeight);
      this.text(`天降钞票雨 ${e.remaining.toFixed(1)}秒`,a.width/2,a.stageTop+24,24,UI.danger,'center');
      this.text('划屏抢钱 · 避开假币炸弹',a.width/2,a.stageTop+53,15,UI.ink,'center');
      for(const item of e.items){
        const q=rainY(item,e.elapsed);if(item.collected||e.elapsed<item.delay||q<0||q>1.1)continue;
        const x=item.x*a.width,y=a.stageTop+q*a.stageHeight;if(y>a.stageTop+a.stageHeight-12)continue;
        this.c.save();this.c.translate(x,y);this.c.rotate(Math.sin(e.elapsed*3+item.id)*.23);
        if(item.bomb){
          blob(this.c,0,0,17,18,'#5c5952',P.ink,item.id);
          line(this.c,0,-16,7,-27,P.ink,2,item.id);
          star(this.c,8,-28,6,P.red,P.ink,item.id);
          txt(this.c,'假',0,1,12,P.pale,0,item.id,'center');
        }else if(item.variant===2){
          coin(this.c,0,0,17,P,item.id);
        }else{
          tear(this.c,-27,-15,54,30,item.variant?P.pink:P.mint,P.ink,item.id);
          blob(this.c,0,0,10,10,null,P.ink,item.id+3,'oval',1);
          txt(this.c,'¥',0,0,17,P.ink,0,item.id,'center');
          for(const side of [-1,1])line(this.c,side*18,-7,side*18,7,P.ink,1,item.id+side);
        }
        this.c.restore();
      }
    }
  }
}
