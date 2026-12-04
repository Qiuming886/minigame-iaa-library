import { drawIcon } from './src/icons.js';
import { drawTitleLogo } from './src/titleLogo.js';
import { drawJourney } from './src/journey.js';
import { TITLE_CAST } from './src/titleView.js';
import { doodle, drawHamster, drawMergePig, drawPigPreview, drawTitleArt, TITLE_ART, titleRunnerPose } from './src/doodleStage.js';
import { drawRoomShell, drawDirtMarks, drawPoop, drawSnack, drawBathBubble, drawBroomSweep, drawFurniture, drawBathtubBack, drawBathtubFront, drawBathTowel } from './src/homeArt.js';
import { drawRoadmapMap } from './src/roadmapView.js';
import { roadmapFor } from './src/progression.js';
import { SKILLS, CHECKIN_REWARDS, SCRATCH_REWARDS, rankFor, PIGS, PIG_NICKNAMES, MERGE_PIGS, PERKS, DAILY_QUESTS } from './src/config.js';
import { albumCards, albumSummary } from './src/albumView.js';
import { titleCopy } from './src/titleView.js';
import { rainY } from './src/model.js';
const {P,tear,wobblyLine:line,wobblyBlob:blob,star}=doodle;
export const HEALTH_NOTICE=['抵制不良游戏，拒绝盗版游戏。','注意自我保护，谨防受骗上当。','适度游戏益脑，沉迷游戏伤身。','合理安排时间，享受健康生活。'];
const money=n=>Math.floor(n).toLocaleString('zh-CN');

export class WxUI {
  constructor(app){this.a=app;this.c=app.c;}
  text(value,x,y,size=16,color=P.ink,align='left',maxWidth){
    const c=this.c;c.save();c.fillStyle=color;c.font=`700 ${size}px Kaiti, STKaiti, sans-serif`;c.textAlign=align;c.textBaseline='middle';
    if(maxWidth)c.fillText(String(value),x,y,maxWidth);else c.fillText(String(value),x,y);c.restore();
  }
  paper(x,y,w,h,fill=P.pale){tear(this.c,x,y,w,h,fill,P.ink,Math.floor(x+y)+123);}
  button(id,label,x,y,w,h,action,{disabled=false,fill=P.pale,size=15,icon=null}={}){
    const a=this.a,pressed=a.pointer?.hit?.id===id&&!a.pointer.cancelled;
    this.paper(x,y,w,h,disabled?'#e3dbc9':pressed?P.gold:fill);
    icon ||= ({home:'home','title-home':'home','title-album':'book','title-checkin':'gift',roadmap:'map','result-home':'home','result-album':'book',checkin:'gift',stamina:'bolt',mute:a.audio.muted?'muted':'music','title-music':a.audio.muted?'muted':'music','perk-all':'video','double-earnings':'video',extend:'video','stamina-ad':'video','checkin-double':'video','rent-double':'video',scoop:'broom',bath:'tub',feed:'apple','rename-custom':'pen',paw:'paw',shock:'grass',blast:'bolt'})[id];
    if(icon)drawIcon(this.c,icon,x+7,y+(h-20)/2,20);
    const parts=label.split('\n');parts.forEach((s,i)=>this.text(s,x+w/2+(icon?11:0),y+h/2+(i-(parts.length-1)/2)*18,i?12:size,disabled?'#777064':P.ink,'center',w-(icon?35:10)));
    if(!disabled)a.hits.push({id,x,y,w,h,action:()=>{if(!['title-play','next'].includes(id))a.audio.play('uiClick');action();}});
  }
  bar(x,y,w,value,total,fill=P.mint){this.paper(x,y,w,9,'#e5d8bd');this.c.fillStyle=fill;this.c.fillRect(x+2,y+2,Math.max(0,(w-4)*Math.min(1,value/total)),5);}
  render(dt){
    const a=this.a,c=this.c,s=a.model.state,w=a.width;
    a.vfx.update(a.hidden?0:dt,s.combo,s.fever);a.hits=[];
    c.setTransform(a.dpr,0,0,a.dpr,0,0);c.clearRect(0,0,w,a.height);c.fillStyle=P.paper;c.fillRect(0,0,w,a.height);
    if(a.screen==='splash'){this.splash();return;}
    if(a.screen==='title'){
      this.title();
      if(a.modal){a.hits=[];if(a.modal==='home')this.home();if(a.modal==='checkin')this.checkin();if(a.modal==='album')this.album();}
      if(a.vfx.transitioning){c.drawImage(a.fxCanvas,0,0,w,a.height);a.hits=[];}
      return;
    }
    const frozen=!!a.modal||a.adBusy||s.phase==='settled'||!!s.events.active;
    a.scene.tutorialVisible=!frozen&&!a.adBusy&&!a.hidden&&!a.vfx.transitioning;
    a.scene.update(frozen?0:dt,s,dt);c.drawImage(a.sceneCanvas,0,a.stageTop,w,a.stageHeight);
    this.hud();this.skills();
    if(!a.vfx.transitioning)c.drawImage(a.fxCanvas,0,0,w,a.height);
    if(s.phase==='settled'&&!a.celebrationRemaining)this.result();
    if(s.events.active)this.event();
    if(a.modal==='home')this.home();
    if(a.modal==='roadmap')this.roadmap();
    if(a.modal==='stamina')this.stamina();
    if(a.modal==='perks')this.perks();
    if(a.modal==='checkin')this.checkin();
    if(a.modal==='album')this.album();
    if(a.toast&&a.now()<a.toast.until){
      const chars=Array.from(a.toast.text),perLine=Math.max(10,Math.floor((w-48)/14)),lines=[];
      while(chars.length)lines.push(chars.splice(0,perLine).join(''));
      this.paper(12,a.stageTop+8,w-24,lines.length*20+16,P.gold);
      lines.forEach((line,i)=>this.text(line,w/2,a.stageTop+26+i*20,14,P.ink,'center',w-40));
    }
    if(a.vfx.transitioning){c.drawImage(a.fxCanvas,0,0,w,a.height);a.hits=[];}
    if(a.adBusy){c.fillStyle='rgba(43,36,32,.55)';c.fillRect(0,a.safeTop,w,a.bottom-a.safeTop);this.paper(20,a.height/2-35,w-40,70);this.text('视频播放中…',w/2,a.height/2,20,P.ink,'center');a.hits=[];}
  }
  splash(){
    const a=this.a,w=a.width,top=a.safeTop,available=a.bottom-top;
    star(this.c,w*.22,top+available*.15,22,P.gold,P.ink,30);
    this.text('月底救急',w/2,top+available*.22,32,P.ink,'center');
    this.text('狂砸小猪罐',w/2,top+available*.31,34,P.red,'center');
    drawMergePig(this.c,1,w/2,top+available*.47,44,a.elapsed,10);
    this.paper(w/2-62,top+available*.61,124,36,P.mint);this.text('8+ 适龄提示',w/2,top+available*.61+18,16,P.ink,'center');
    HEALTH_NOTICE.forEach((t,i)=>this.text(t,w/2,top+available*.73+i*20,12,P.ink,'center',w-24));
    this.text('轻点跳过 · 1.5 秒后进入封面',w/2,a.bottom-12,12,P.soft,'center');
  }
  title(){
    const a=this.a,w=a.width,h=a.bottom-a.safeTop,y=a.safeTop,copy=titleCopy(a.model.state),c=this.c;
    const paper=c.createRadialGradient?.(w*.5,a.height*.34,0,w*.5,a.height*.34,Math.hypot(w*.5,a.height*.66));
    paper?.addColorStop(0,'#fffaf0');paper?.addColorStop(.58,'#faf0d7');paper?.addColorStop(1,'#f1e1bc');
    c.fillStyle=paper||'#faf0d7';c.fillRect(0,0,w,a.height);
    c.fillStyle='rgba(156,130,102,0.08)';for(let row=27;row<a.height;row+=28)c.fillRect(0,row,w,1);
    this.text(copy.badge,16,y+22,12,'#674d38','left',w-125);
    this.button('title-music','',w-106,y,44,44,()=>a.toggleMusic());this.text('8+',w-33,y+23,13,P.ink,'center');
    const logoWidth=Math.min(w-20,350),logoY=y+48;
    drawTitleLogo(c,(w-logoWidth)/2,logoY,logoWidth,a.elapsed,a.reducedMotion);
    const playY=a.bottom-162,artY=logoY+logoWidth*126/340-28;
    const scale=Math.min(w/TITLE_ART.width,Math.max(0,playY-48-artY)/360),artX=(w-TITLE_ART.width*scale)/2;
    c.save();c.translate(artX,artY);c.scale(scale,scale);drawTitleArt(c,a.elapsed,a.reducedMotion,a.titlePokes,TITLE_ART.width);c.restore();
    const desk=c.createLinearGradient?.(0,playY-68,0,playY+99+55);
    desk?.addColorStop(0,'#f1e1bc00');desk?.addColorStop(.26,'#f1e1bc');desk?.addColorStop(1,'#f1e1bc');
    c.fillStyle=desk||'#f1e1bc';c.fillRect(0,playY-68,w,a.height-playY+68);
    for(const runner of TITLE_CAST){const p=titleRunnerPose(runner,a.elapsed,a.reducedMotion,a.titlePokes),size=Math.max(44,p.r*1.6*scale);a.hits.push({id:'title-poke-'+p.kind,x:artX+p.x*scale-size/2,y:artY+p.y*scale-size/2,w:size,h:size,action:()=>a.pokeTitle(p.kind)});}
    const pressed=a.pointer?.hit?.id==='title-play'&&!a.pointer.cancelled,pulse=a.reducedMotion||pressed?1:1+Math.sin(a.elapsed*2.4)*.018;
    // Independent paper ticket: outside the button and its breathing transform.
    const ticketWidth=Math.min(w-44,copy.subtitle.length*12+24);
    c.save();c.translate(w/2,playY-23);c.rotate(-.035);this.paper(-ticketWidth/2,-14,ticketWidth,28,P.pale);this.text(copy.subtitle,0,0,12,'#73462e','center',ticketWidth-14);c.restore();
    const ring=a.reducedMotion?.3:(a.elapsed/2.2)%1;
    c.save();c.translate(w/2,playY+36);c.scale(1+ring*.11,1+ring*.26);c.globalAlpha=a.reducedMotion?.2:(1-ring)*.65;
    c.setLineDash?.([8,6]);this.rounded(-w/2+20,-36,w-40,76,26,null,'#e89b3c',3);c.setLineDash?.([]);c.restore();
    c.save();c.translate(w/2,playY+36+(pressed?5:0));c.rotate(-.018);c.scale(pulse,pulse);c.translate(-w/2,-playY-36);
    this.rounded(22,playY+(pressed?2:7),w-44,74,25,P.ink);
    const fill=c.createLinearGradient?.(0,playY,0,playY+74);fill?.addColorStop(0,'#ffce54');fill?.addColorStop(.56,'#ff9838');fill?.addColorStop(1,'#ef6937');
    this.rounded(22,playY,w-44,74,25,fill||'#ff9838',P.ink,3.5);
    c.save();c.setLineDash?.([6,5]);this.rounded(28,playY+6,w-56,62,20,null,'rgba(255,248,231,.72)',1.8);c.setLineDash?.([]);c.restore();
    c.save();c.translate(w/2-72,playY+36);c.rotate(a.reducedMotion?-.16:Math.sin(a.elapsed*3.6)*.22-.12);drawIcon(c,'mallet',-21,-22,42);c.restore();
    c.save();c.font='900 30px Kaiti, STKaiti, sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=5;c.strokeStyle=P.ink;c.lineJoin='round';c.strokeText(copy.play,w/2+22,playY+39);c.fillStyle='#fffaf0';c.fillText(copy.play,w/2+22,playY+39);c.restore();
    const bob=a.reducedMotion?0:Math.sin(a.elapsed*4.2)*3;
    c.save();c.translate(w-58,playY-4+bob);c.rotate(.12);this.rounded(-36,-12,72,24,10,'#fff4b8',P.ink,2.2);this.text('点我狂砸!',0,0,12,P.ink,'center');c.restore();
    c.restore();
    a.hits.push({id:'title-play',x:22,y:playY,w:w-44,h:78,action:()=>a.playFromTitle()});
    const bw=(w-60)/3;
    [['home','涂鸦小屋','home'],['album','小猪图鉴','book'],['checkin','福利任务','gift']].forEach(([id,label,icon],i)=>{
      const x=22+i*(bw+8),by=playY+99;
      this.rounded(x,by+3,bw,55,12,'#c5b18b');this.rounded(x,by,bw,55,12,[P.pale,'#fff2cf','#f9e4df'][i],'#9c8266',1.5);
      drawIcon(c,icon,x+bw/2-11,by+5,22);this.text(label,x+bw/2,by+41,12,'#67482f','center',bw-6);
      a.hits.push({id:'title-'+id,x,y:by,w:bw,h:55,action:()=>{a.audio.play('uiClick');a.titleShortcut(id);}});
    });
  }
  rounded(x,y,w,h,r,fill,stroke=null,lineWidth=1.5){
    const c=this.c;c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lineWidth;c.stroke();}
  }

  album(){
    const a=this.a,r=this.overlay('小猪图鉴',640),page=a.albumPage===1?1:0;
    this.closeButton(r);this.text(albumSummary(a.model.state),a.width/2,r.y+70,13,'#674d38','center',r.w-24);
    const cards=albumCards(a.model.state).slice(page*5,page*5+5),cw=(r.w-36)/2,ch=(r.h-178)/3;
    cards.forEach((card,i)=>{
      const x=r.x+14+i%2*(cw+8),y=r.y+94+Math.floor(i/2)*(ch+8);
      this.paper(x,y,cw,ch,card.unlocked?'#fff2d7':P.paper);
      drawPigPreview(this.c,card.type,card.unlocked,x+cw/2,y+(ch-38)*.6,Math.min(.95,(ch-43)/104));
      this.text(card.name,x+cw/2,y+ch-30,14,P.ink,'center',cw-8);
      this.text(card.note,x+cw/2,y+ch-11,12,'#674d38','center',cw-8);
    });
    const foot=r.y+r.h-56;
    this.button('album-prev','上一页',r.x+14,foot,84,44,()=>{a.albumPage=0;},{disabled:page===0,size:14});
    this.text(`${page+1} / 2`,a.width/2,foot+22,14,P.ink,'center');
    this.button('album-next','下一页',r.x+r.w-98,foot,84,44,()=>{a.albumPage=1;},{disabled:page===1,size:14});
  }
  hud(){
    const a=this.a,s=a.model.state,w=a.width,y=a.safeTop;
    const bump=a.reducedMotion?1:1+.22*Math.max(0,1-(a.elapsed-(a.walletBump??-10))/.28);
    this.c.save();this.c.translate(28,y+24);this.c.scale(bump,bump);drawIcon(this.c,'coin',-12,-12,24);this.c.restore();
    this.text(`${money(s.wallet)}`,46,y+23,22,P.ink,'left',w-184);
    this.text(rankFor(s.stage),16,y+57,12,'#705022');
    this.text(`图鉴 ${s.album.length}/${Object.keys(PIGS).length}`,w-16,y+57,11,P.soft,'right');
    this.button('stamina',''+s.stamina+'/5',w-125,y,109,48,()=>a.open('stamina'),{fill:P.gold});
    this.text(`第 ${s.stage} 关 · ${a.model.bill.name}`,16,y+83,15,P.ink,'left',w-95);
    this.text(`${Math.ceil(s.time)}秒`,w-16,y+83,22,s.time<6?P.red:P.ink,'right');
    this.bar(16,y+101,w-32,s.earned,a.model.bill.target);
    this.text(`¥${money(s.earned)} / ${money(a.model.bill.target)} · ${s.combo}连砸`,w/2,y+119,12,P.soft,'center');
    const gap=8,bw=(w-32-gap*3)/4;
    const daily=a.model.refreshDaily(a.now()),attention=a.model.canCheckIn(a.now())||DAILY_QUESTS.some(q=>daily.progress[q.id]>=q.target&&!daily.claimed.includes(q.id));
    [['home','小屋',()=>a.open('home')],['roadmap','路线',()=>a.open('roadmap')],['checkin','福利',()=>a.open('checkin')],['mute',a.audio.muted?'开音':'静音',()=>a.toggleMusic()]].forEach(([id,label,fn],i)=>this.button(id,label,16+i*(bw+gap),y+130,bw,44,fn,{size:14}));
    if(attention){this.c.fillStyle=P.red;this.c.beginPath();this.c.arc(16+2*(bw+gap)+bw-8,y+136,4,0,Math.PI*2);this.c.fill();}
  }
  perks(){
    const a=this.a,r=this.overlay('本局开挂 · 三选一',402),x=r.x+16,w=r.w-32;
    this.text('仅限本局 · 选好就开砸',x,r.y+64,13,P.soft);
    a.model.state.perkChoices.forEach((id,i)=>{const p=PERKS.find(p=>p.id===id);this.button('perk-'+id,p.name+'\n'+p.note,x,r.y+88+i*74,w,64,()=>a.pickPerk(id),{fill:i===1?P.mint:P.paper,size:18});});
    this.button('perk-all','视频：我全都要！',x,r.y+320,w,54,()=>a.reward('perks'),{fill:P.gold,size:18});
  }
  skills(){
    const a=this.a,s=a.model.state,bw=(a.width-32-16)/3,y=a.bottom-58;
    [['paw','猫爪暴走',s.fury>0?`${Math.ceil(s.fury)}秒暴走`:s.charge>=55?'充能就绪':'视频补充'],['shock','震草惊猪',s.shockCooldown>0?`${Math.ceil(s.shockCooldown)}秒冷却`:'拍出全场小猪'],['blast','全屏狂爆',s.charge>=100?'充能就绪':`${s.charge}% · 视频补充`]].forEach(([id,name,note],i)=>this.button(id,name+'\n'+note,16+i*(bw+8),y,bw,56,()=>a.skill(id),{fill:i===1?P.mint:P.gold,disabled:s.phase==='settled'||!!s.events.active||id==='shock'&&s.shockCooldown>0}));
  }
  overlay(title,height,offset=0){
    const a=this.a;a.hits=[];this.c.fillStyle='rgba(43,36,32,.35)';this.c.fillRect(0,a.safeTop,a.width,a.bottom-a.safeTop);
    const h=Math.min(height,a.bottom-a.safeTop-8),x=12,y=Math.max(a.safeTop+4,Math.min(a.bottom-h,(a.safeTop+a.bottom-h)/2+offset)),w=a.width-24;
    this.paper(x,y,w,h);this.text(title,x+16,y+30,23,P.ink,'left',w-92);
    return {x,y,w,h};
  }
  closeButton(r){this.button('close','关闭',r.x+r.w-64,r.y+8,56,44,()=>this.a.close(),{size:14});}
  result(){
    const a=this.a,s=a.model.state,shortfall=Math.max(1,Math.ceil(a.model.bill.target-s.earned));
    const title=s.result?(a.lastSpeedBonus>0?'闪电还清！太强了！':'账单还清！'):(s.earned>=a.model.bill.target*.7?`只差 ¥${money(shortfall)} 就还清！`:'还差一点点');
    const age=Math.min(1,a.resultElapsed/.35),offset=a.reducedMotion?0:Math.cos(age*Math.PI*1.5)*(1-age)*14;
    const r=this.overlay(title,435,offset),x=r.x+14,w=r.w-28;
    this.paper(x,r.y+57,66,32,s.result?P.mint:P.pink);this.text(s.result?'已还清':'再战',x+33,r.y+73,17,P.red,'center');
    this.text(`本局 ¥${money(s.earned)}${a.lastSpeedBonus?' · 省时 +'+money(a.lastSpeedBonus):''}`,x+76,r.y+73,13,P.ink,'left',w-76);
    const promotion=s.rankPromotion?`晋升新头衔：${s.rankPromotion}！`:rankFor(s.stage);
    if(s.rankPromotion)this.paper(x,r.y+86,w,16,P.gold);
    this.text(promotion,a.width/2,r.y+94,12,s.rankPromotion?'#8a4f23':'#705022','center',w-4);
    drawJourney(this.c,s,x,r.y+99,w,a.resultElapsed,a.reducedMotion);
    a.hits.push({id:'result-map',x,y:r.y+99,w,h:56,action:()=>a.open('roadmap')});
    this.button('result-album','',r.x+r.w-64,r.y+8,52,44,()=>a.open('album'));
    this.button('next',s.result?'下一关':'再战',x,r.y+156,(w-8)/2,48,()=>a.next(),{fill:P.gold,size:20});
    this.button('result-home','涂鸦小屋',x+(w+8)/2,r.y+156,(w-8)/2,48,()=>a.open('home'));
    if(s.result&&!s.adDoubled&&s.earned>0)this.button('double-earnings','本局金币 ×2',x,r.y+214,w,44,()=>a.reward('double'),{fill:P.gold});
    else if(!s.result)this.button('extend','视频 +8秒',x,r.y+214,w,44,()=>a.reward('extend'),{disabled:s.adExtended});
    else this.text('✓ 本局金币已翻倍',a.width/2,r.y+236,16,P.soft,'center');
    const cw=(w-8)/2;
    SKILLS.forEach((spec,i)=>{const level=s.skills[spec.id],cost=a.model.skillCost(spec.id);this.button('upgrade-'+spec.id,`${spec.short} Lv.${level}\n${level>=spec.max?'已满级':'¥'+money(cost)}`,x+i%2*(cw+8),r.y+268+Math.floor(i/2)*52,cw,46,()=>a.upgrade(spec.id),{disabled:level>=spec.max||s.wallet<cost,size:15});});
  }
  roadmap(){
    const a=this.a,r=this.overlay('手绘冒险路线',a.bottom-a.safeTop-8),p=roadmapFor(a.model.state,a.roadmapChapter);this.closeButton(r);
    this.text(p.summary,r.x+16,r.y+66,16);this.bar(r.x+16,r.y+83,r.w-32,p.cleared,24);
    const bw=(r.w-40)/2;
    ['第 1–12 关\n逆袭篇','第 13–24 关\n暴富篇'].forEach((label,i)=>this.button('chapter-'+i,label,r.x+16+i*(bw+8),r.y+102,bw,48,()=>{a.roadmapChapter=i;},{fill:p.chapter===i?P.gold:P.paper,size:14}));
    const scale=Math.min((r.w-24)/340,(r.h-180)/460),x=r.x+(r.w-340*scale)/2,y=r.y+156;
    this.c.save();this.c.translate(x,y);this.c.scale(scale,scale);drawRoadmapMap(this.c,p);this.c.restore();
    if(p.chapter===1)this.text(p.endless.status==='current'?` ${p.endless.name}`:'第25关起无尽模式 · '+p.endless.statusText,a.width/2,r.y+r.h-12,12,P.ink,'center',r.w-24);
  }
  stamina(){
    const a=this.a,r=this.overlay('体力补给站',326),s=a.model.state;this.closeButton(r);
    this.text(`当前体力 ${s.stamina}/5`,a.width/2,r.y+89,26,P.ink,'center');
    const seconds=Math.ceil(Math.max(0,180000-(a.now()-s.staminaUpdatedAt))/1000);
    this.text(s.stamina>=5?'体力已满，出发砸猪！':`每 3 分钟恢复 1 点 · 下次 ${seconds}秒`,a.width/2,r.y+125,14,P.soft,'center');
    this.button('stamina-ad','视频补满体力 + 开局暴走',r.x+16,r.y+153,r.w-32,54,()=>a.reward('stamina'),{fill:P.gold});
    this.button('share','分享给朋友',r.x+16,r.y+218,r.w-32,48,()=>a.share(),{fill:P.mint});
    this.text('分享不影响奖励 · 金币仅为游戏数值',a.width/2,r.y+290,12,P.soft,'center');
  }
  checkin(){
    const a=this.a,r=this.overlay('福利 / 任务',550),s=a.model.state;this.closeButton(r);
    const daily=a.model.refreshDaily(a.now()),tabW=(r.w-36)/2;
    [['checkin','7 日签到'],['daily','今日 3 条任务']].forEach(([id,label],i)=>this.button('welfare-'+id,label,r.x+14+i*(tabW+8),r.y+60,tabW,44,()=>{a.welfareTab=id;},{fill:a.welfareTab===id?P.gold:P.paper}));
    if(a.welfareTab==='daily'){
      DAILY_QUESTS.forEach((q,i)=>{const y=r.y+124+i*94,claimed=daily.claimed.includes(q.id),done=daily.progress[q.id]>=q.target;
        this.paper(r.x+14,y,r.w-28,82,P.paper);this.text(q.name,r.x+24,y+23,15,P.ink,'left',r.w-132);
        this.text(`${daily.progress[q.id]}/${q.target} · ${q.coins?'金币 +'+q.coins:'体力 +'+q.stamina}`,r.x+24,y+54,13,P.soft);
        this.button('daily-'+q.id,claimed?'已领取':done?'领取':'未完成',r.x+r.w-96,y+17,72,48,()=>a.claimDaily(q.id),{disabled:claimed||!done,fill:P.mint,size:14});
      });this.text('每天零点刷新 · 达标即可免费领',a.width/2,r.y+430,13,P.soft,'center');return;
    }
    const rowH=Math.min(46,(r.h-203)/7),first=r.y+112;
    CHECKIN_REWARDS.forEach((reward,i)=>{
      const y=first+i*rowH,claimed=i<s.checkin.days,current=i===s.checkin.days;
      this.paper(r.x+14,y,r.w-28,rowH-5,claimed?'#e5e4cf':current?P.gold:P.paper);
      this.text(`${claimed?'✓':'第'}${i+1}${claimed?'天':'天'}`,r.x+23,y+(rowH-5)/2,13);
      this.text(reward.name,r.x+78,y+(rowH-5)/2,13,P.ink,'left',r.w-100);
    });
    const y=first+rowH*7+6,bw=(r.w-36)/2,can=a.model.canCheckIn(a.now());
    this.button('checkin-claim',can?'领取今日奖励':s.checkin.days===7?'七日已领完':'今日已签到',r.x+14,y,bw,48,()=>a.checkIn(),{disabled:!can,fill:P.mint,size:14});
    this.button('checkin-double','金币 ×2',r.x+22+bw,y,bw,48,()=>a.reward('checkin'),{disabled:!can,fill:P.gold,size:14});
    this.text('累计签到 · 小猪/体力不翻倍 · 满窝折现金币',a.width/2,y+65,11,P.soft,'center',r.w-20);
  }
  home(){
    const a=this.a,s=a.model.state,w=a.width,top=a.safeTop;
    a.hits=[];this.c.fillStyle=P.paper;this.c.fillRect(0,top,w,a.bottom-top);
    this.text('我的涂鸦小屋',16,top+27,24);
    this.button('close','关闭',w-72,top+4,56,44,()=>a.close(),{size:14});
    this.text(`¥${money(s.wallet)} · 清洁 ${Math.round(s.home.care.clean)}% · 饱腹 ${Math.round(s.home.care.hunger)}%`,16,top+63,14,P.ink,'left',w-32);
    const controls=a.bottom-176,roomTop=top+82,scale=Math.min((w-24)/360,(controls-roomTop-8)/450),rx=(w-360*scale)/2;
    a.roomRect={x:rx,y:roomTop,w:360*scale,h:450*scale,scale};
    this.c.save();this.c.translate(rx,roomTop);this.c.scale(scale,scale);drawRoomShell(this.c,a.model);
    a.syncResidents();
    if(a.bath)drawBathtubBack(this.c,180,344,a.elapsed);
    const residents=[...a.residents].sort((r,t)=>Number(r.dragging)-Number(t.dragging)||r.y-t.y);
    residents.forEach((resident,i)=>{
      const {level,index=9}=resident,sleeping=resident.state==='sleep'&&!a.bath;
      const x=a.bath?180+(i-(residents.length-1)/2)*Math.min(44,128/Math.max(1,residents.length-1)):resident.x;
      const y=a.bath?326+(a.reducedMotion?0:Math.sin(a.elapsed*3+i)*2.5):resident.y-(resident.dragging?12:0);
      resident.drawX=x;resident.drawY=y;
      if(resident.dragging){this.c.save();this.c.globalAlpha=.18;blob(this.c,x,y+25,24,7,P.ink,null,1800,'oval',0);this.c.restore();}
      this.c.save();this.c.translate(x,y);
      if(resident.dragging){this.c.scale(1.12,1.12);for(const dx of [-12,12])line(this.c,dx,12,dx+Math.sin(a.elapsed*22+dx)*5,22,P.ink,2,1801+dx);}
      if(sleeping){this.c.rotate(-.07);this.c.scale(1,.82);}
      if(resident.hamster){this.c.scale(.78,.78);drawHamster(this.c,{x:0,y:23,z:-1.4},{resting:resident.state!=='walk',eyesClosed:sleeping});}
      else drawMergePig(this.c,level,0,0,17,a.reducedMotion?0:a.elapsed,index,{resting:resident.state!=='walk',eyesClosed:sleeping,shiny:s.home.shiny[index]});
      this.c.restore();
      if(a.bath)drawBathTowel(this.c,x,y-30);
      else if(sleeping)this.text('Zzz',x+19,y-31,14,P.soft,'center');
      else if(resident.furniture==='decor')for(let k=0;k<3;k++)drawIcon(this.c,'sparkle',x-25+k*18,y-38,13);
      else if(resident.heart>0){drawIcon(this.c,'heart',x+7,y-41,18);if(resident.furniture==='major')drawIcon(this.c,'music',x-26,y-38,16);}
      if(!a.bath&&!resident.hamster)this.text(s.home.pigNames[index]||MERGE_PIGS[level-1].name,x,y+29,11,'#70553d','center',70);
      if(s.home.care.clean<85)drawDirtMarks(this.c,x,y,index+1600,Math.min(1,(85-s.home.care.clean)/40),a.elapsed);
    });
    if(a.bath)drawBathtubFront(this.c,180,344,a.elapsed);
    for(const p of s.home.care.poops)drawPoop(this.c,p.x,p.y,a.elapsed,p.id+1500);
    for(const b of a.bubbles)drawBathBubble(this.c,b.x,b.y-b.age*20,8+b.age*12,1-b.age/.9);
    for(const sweep of a.sweeps)drawBroomSweep(this.c,sweep.x,sweep.y,sweep.age/.8);
    if(a.snack)drawSnack(this.c,a.snack.kind,180,318,a.snack.age/2.4);
    this.c.restore();
    const bw=(w-48)/3;
    [['scoop',`铲屎 (${s.home.care.poops.length})`,()=>a.scoop()],['bath',a.bath?'搓搓小猪！':'搓泡泡洗澡',()=>{a.touchCancel();a.bath=!a.bath;if(a.bath){a.audio.play('oink');a.audio.play('bubble');}a.notice(a.bath?'按住小猪，来回搓泡泡':'洗澡完成');}],['feed','投喂零食',()=>{a.feed(['apple','melon','tea'][s.home.care.fedCount%3]);}]].forEach(([id,label,fn],i)=>this.button(id,label,16+i*(bw+8),controls,bw,48,fn,{fill:id==='bath'&&a.bath?P.mint:P.pale,size:14}));
    this.text(`房租 ¥${money(a.model.homeClaimable)} · ¥${a.model.homeRatePerMinute.toFixed(1)}/分${a.model.isHomeHappy?'· 开心 ×1.3':''}`,16,controls+65,13,P.ink,'left',w-32);
    this.button('rent','收房租',16,controls+80,(w-40)/2,44,()=>a.claimRent(),{fill:P.gold,disabled:a.model.homeClaimable<1});
    this.button('rent-double','房租 ×2',24+(w-40)/2,controls+80,(w-40)/2,44,()=>a.reward('rent'),{disabled:a.model.homeClaimable<1});
    this.button('nest','合成猪窝 ▴',16,controls+132,(w-40)/2,44,()=>{a.drawer='nest';a.bath=false;},{fill:P.mint});
    this.button('shop','装修商店 ▴',24+(w-40)/2,controls+132,(w-40)/2,44,()=>{a.drawer='shop';a.bath=false;},{fill:P.pink});
    if(a.drawer)this.drawer();
    if(a.renameSlot!==null)this.rename();
  }
  rename(){
    const a=this.a,r=this.overlay('给小猪起个名字',338),bw=(r.w-40)/2;
    this.button('rename-cancel','取消',r.x+r.w-64,r.y+8,56,44,()=>{a.renameSlot=null;},{size:14});
    this.text('选个可爱昵称，或输入 1–6 字',a.width/2,r.y+68,14,P.soft,'center');
    PIG_NICKNAMES.forEach((name,i)=>this.button('rename-name-'+i,name,r.x+16+i%2*(bw+8),r.y+91+Math.floor(i/2)*56,bw,48,()=>a.rename(name),{fill:P.mint}));
    this.button('rename-custom','自定义昵称',r.x+16,r.y+267,r.w-32,48,()=>a.customRename(),{fill:P.gold});
  }
  drawer(){
    const a=this.a,w=a.width,h=Math.min(395,a.bottom-a.safeTop-62),y=a.bottom-h;
    a.hits=[];this.c.fillStyle='rgba(43,36,32,.25)';this.c.fillRect(0,a.safeTop,w,y-a.safeTop);this.paper(8,y,w-16,h,P.pale);
    this.text(a.drawer==='nest'?'8 格合成猪窝':'6 套手绘家具',22,y+26,22);
    this.button('drawer-close','收起',w-76,y+5,56,44,()=>{a.drawer=null;a.selectedNest=null;},{size:14});
    if(a.drawer==='nest'){
      const cw=(w-48)/4,ch=90;
      a.model.state.home.nest.forEach((level,i)=>{const x=12+i%4*(cw+8),yy=y+64+Math.floor(i/4)*(ch+8);
        const home=a.model.state.home;
        this.button('nest-'+i,'',x,yy,cw,ch,()=>a.selectNest(i),{fill:a.selectedNest===i?P.gold:P.paper});blob(this.c,x+cw/2,yy+60,cw*.4,10,'#d6ce9d',P.ink,700+i,'oval',1);drawMergePig(this.c,level,x+cw/2,yy+34,18,a.elapsed,i,{shiny:home.shiny[i]});
        this.text(level?(home.pigNames[i]||`Lv.${level}`):'+ 空位',x+cw/2,yy+76,12,P.ink,'center',cw-4);
        if(level){drawIcon(this.c,'pen',x+cw-25,yy+1,20);a.hits.push({id:'rename-'+i,x:x+cw-44,y:yy-8,w:44,h:44,action:()=>a.openRename(i)});}
      });
      this.text('同级二合一 · 10% 闪光房租 ×1.5',w/2,y+273,13,P.soft,'center');
      this.button('adopt',`领养奶猪 ¥${money(a.model.adoptionCost)}`,22,y+296,w-44,50,()=>a.adopt(),{fill:P.gold,disabled:!a.model.state.home.nest.includes(0)||a.model.state.wallet<a.model.adoptionCost});
    }else{
      this.button('theme-prev','‹',16,y+56,44,44,()=>{a.themeIndex=(a.themeIndex+5)%6;});
      const theme=a.theme,progress=a.model.setProgress(theme.id);
      this.text(theme.name+` ${progress.owned}/6`,w/2,y+70,17,P.ink,'center');
      this.text(a.model.isThemeUnlocked(theme.id)?`齐套房租 ×${theme.rentMultiplier} · 砸猪 +${Math.round(theme.smashBonus*100)}%`:`第 ${theme.unlockStage} 关解锁`,w/2,y+91,11,P.soft,'center');
      this.button('theme-next','›',w-60,y+56,44,44,()=>{a.themeIndex=(a.themeIndex+1)%6;});
      const cw=(w-40)/2,ch=(h-120-16)/3;
      a.furnitureItems.forEach((item,i)=>{const x=16+i%2*(cw+8),yy=y+112+Math.floor(i/2)*(ch+6),owned=a.model.state.home.ownedItems.includes(item.id),equipped=a.model.state.home.equipped[item.slot]===item.id;
        this.button('furniture-'+item.id,'',x,yy,cw,ch,()=>a.furniture(item.id),{disabled:!owned&&(!a.model.isThemeUnlocked(theme.id)||a.model.state.wallet<item.price),fill:equipped?'#d7e9d6':P.paper});
        drawFurniture(this.c,item.id,x+25,yy+ch/2,.28);
        this.text(item.name,x+48,yy+18,12,P.ink,'left',cw-54);
        this.text(`¥${money(item.price)} · +${item.ratePerMinute}/分`,x+48,yy+38,10,P.soft,'left',cw-54);
        this.text(owned?equipped?'已装 · 点此卸下':'换上':a.model.isThemeUnlocked(theme.id)?'购买':`第${theme.unlockStage}关解锁`,x+48,yy+ch-13,12,P.red,'left',cw-54);
      });
    }
  }
  event(){
    const a=this.a,e=a.model.state.events.active;a.hits=[];
    if(e.type==='scratch'){
      if(a.scratchEvent!==e){a.scratchEvent=e;a.scratchCells.clear();}
      const r=this.overlay('手绘刮刮乐',340);this.text('手指滑动，刮开涂层领大奖',a.width/2,r.y+77,15,P.soft,'center');
      const box={x:r.x+22,y:r.y+108,w:r.w-44,h:150};a.scratchRect=box;this.paper(box.x,box.y,box.w,box.h,P.gold);
      this.text(SCRATCH_REWARDS.find(r=>r.id===e.reward).name,a.width/2,box.y+76,20,P.ink,'center',box.w-10);
      for(let row=0;row<8;row++)for(let col=0;col<12;col++)if(!a.scratchCells.has(row*12+col)){this.c.fillStyle=(row+col)%2?'#a9ae9d':'#babdaa';this.c.fillRect(box.x+col*box.w/12,box.y+row*box.h/8,box.w/12+1,box.h/8+1);}
      this.text(`已刮开 ${Math.floor(a.scratchCells.size/96*100)}% · 刮开 55% 自动领奖`,a.width/2,r.y+292,13,P.ink,'center');
    }else{
      this.c.fillStyle='rgba(255,248,231,.88)';this.c.fillRect(0,a.stageTop,a.width,a.stageHeight);
      this.text(`天降钞票雨 ${e.remaining.toFixed(1)}秒`,a.width/2,a.stageTop+24,24,P.red,'center');
      this.text('点击接钞票 · 避开炸弹',a.width/2,a.stageTop+53,15,P.ink,'center');
      for(const item of e.items){const q=rainY(item,e.elapsed);if(item.collected||e.elapsed<item.delay||q<0||q>1.1)continue;const x=item.x*a.width,y=a.stageTop+q*a.stageHeight;if(y>a.stageTop+a.stageHeight-12)continue;
        if(item.bomb){blob(this.c,x,y,20,20,'#484542',P.ink,item.id);line(this.c,x,y-20,x+9,y-31,P.ink,3,item.id);star(this.c,x+10,y-32,6,P.red,P.ink,item.id);}
        else {this.paper(x-25,y-16,50,32,P.mint);this.text('¥'+item.amount,x,y,16,P.ink,'center');}
      }
    }
  }
}
