import { COMING_SOON_CHAPTER } from './config.js';
import { iconSVG, drawIcon } from './icons.js';
import { roadmapFor, chapterFor } from './progression.js';
import { doodle, drawPigPreview } from './doodleStage.js';

const RIVAL_AVATARS=['boss','gold','magnet','ghost','freezer','bomb','runner','crystal','disguise','pink','gold','pink'];

const { P, wobblyLine: line, wobblyBlob: blob, tear, txt, star } = doodle;
const MAP_WIDTH = 340, MAP_HEIGHT = 460;
// From the grassy starting shore, the route doubles back through town to the moon.
const STOPS = [
  [60, 410], [170, 410], [278, 395],
  [278, 316], [170, 313], [60, 313],
  [60, 225], [170, 229], [278, 225], [278, 151],
  [170, 124], [60, 124]
];
const SKY = '#344662', PENCIL = '#746b60';

function land(c, points, fill, pencil, seed) {
  c.save();
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();c.fillStyle = fill;c.fill();c.clip();
  // Sparse overlapping pencil strokes, all deterministic and local to the paper.
  for (let y = 8; y < MAP_HEIGHT; y += 7) {
    line(c, 2, y, 338, y + 14, pencil, .7, seed + y, 2);
  }
  c.restore();
}

function drawTerrain(c, chapter = 0) {
  c.fillStyle = P.paper;c.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  land(c, [[7,350],[72,345],[163,357],[245,347],[333,355],[331,451],[8,452]], '#dce7bf', '#c4d0a4', 10);
  land(c, [[8,271],[89,278],[167,270],[253,282],[332,274],[333,355],[245,347],[163,357],[72,345],[7,350]], '#f2dfab', '#e0c996', 20);
  land(c, [[7,160],[81,171],[180,169],[250,134],[332,131],[332,274],[253,282],[167,270],[89,278],[8,271]], '#efd3ca', '#dfb8b0', 30);
  land(c, [[172,169],[250,134],[332,131],[332,274],[253,282],[200,270]], '#cee3d9', '#b3d1c5', 40);
  land(c, [[8,8],[333,9],[332,131],[250,134],[180,169],[81,171],[7,160]], SKY, '#405475', 50);

  // Grass, flowers and a tiny palm, with blue/white sea foam on the starting shore.
  for (const [x,y] of [[23,373],[128,384],[309,434]]) {
    line(c,x,y,x-5,y-8,'#69805c',1.2,x);line(c,x,y,x+5,y-10,'#69805c',1.2,y);
    for(let i=0;i<4;i++)blob(c,x+6+Math.cos(i*Math.PI/2)*3,y-13+Math.sin(i*Math.PI/2)*3,2,2,P.pink,null,x+i);
    blob(c,x+6,y-13,1.5,1.5,P.gold,null,y);
  }
  line(c,30,402,33,376,P.ink,3,61);
  line(c,30,402,33,376,'#b49366',1.6,62);
  for(const [x,y] of [[18,372],[21,380],[43,372],[45,380]]){
    blob(c,x,y,10,3,'#89ad79',P.ink,x,'oval',.8);line(c,33,376,x,y,'#69805c',.8,y);
  }
  for(let i=0;i<4;i++){
    const x=215+i*29,y=443+Math.sin(i)*3;
    line(c,x,y,x+17,y-3,'#6aaabd',3,70+i);line(c,x+3,y-2,x+14,y-3,P.pale,1.5,80+i);
  }
  // A desk tucked into the meadow between the first three destinations.
  tear(c,145,368,37,5,'#b79871',P.ink,81);
  line(c,149,375,148,386,P.ink,1.2,82);line(c,179,375,181,385,P.ink,1.2,83);
  tear(c,154,354,20,13,P.pale,P.ink,84);line(c,163,367,164,370,P.ink,1,85);

  // Corner store awning, hanging lanterns, and the rails into the next district.
  tear(c,220,335,30,17,P.pale,P.ink,90);
  tear(c,215,330,40,8,P.red,P.ink,91);
  for(let i=0;i<4;i++)line(c,219+i*10,331,220+i*10,337,P.pale,3,92+i);
  tear(c,231,341,7,11,P.mint,P.ink,97);
  for(const x of [119,206]){
    line(c,x,283,x,288,P.ink,1,100+x);blob(c,x,294,6,8,P.red,P.ink,101+x,'oval',1);
    line(c,x,287,x,300,P.gold,1,102+x);line(c,x,302,x,306,P.red,1,103+x);
  }
  for(const y of [286,293])line(c,22,y,100,y-2,PENCIL,1.5,y);
  for(let x=25;x<100;x+=9)line(c,x,284,x+2,295,PENCIL,1,x);

  // A miniature fairground and bathhouse; opposite them, mahjong and a dumbbell.
  blob(c,116,187,19,19,null,'#9d6d69',117,'oval',1.2);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,x=116+Math.cos(a)*19,y=187+Math.sin(a)*19;
    line(c,116,187,x,y,'#9d6d69',.8,120+i);blob(c,x,y+2,3,3,P.gold,'#9d6d69',130+i,'oval',.7);
  }
  line(c,116,187,105,213,'#9d6d69',1.5,140);line(c,116,187,126,213,'#9d6d69',1.5,141);
  blob(c,205,263,17,7,P.mint,P.ink,142,'oval',1.2);
  for(const x of [197,206,215]){line(c,x,251,x-2,245,'#8d7a72',1,x);line(c,x-2,245,x+1,240,'#8d7a72',1,x+3);}
  tear(c,304,181,16,23,P.pale,P.ink,143);txt(c,'中',312,192,11,P.red,0,144,'center');
  line(c,217,188,240,188,P.ink,3,145);
  for(const x of [217,240])tear(c,x-3,180,6,16,'#849b9a',P.ink,146+x);

  // Moon (Chapter 1) or Red Mars planet (Chapter 2), stars and a paper rocket in the final sky.
  if(chapter===1){
    blob(c,44,45,21,21,'#e47358','#9e3e2b',150,'oval',1.4);
    for(const [x,y,r] of [[36,40,4],[51,48,3],[41,54,2.2]])blob(c,x,y,r,r,'#c9573e',null,152+x);
    c.save();c.translate(44,45);c.rotate(-.24);blob(c,0,0,30,6,null,'#f6d479',158,'oval',2);c.restore();
  }else{
    blob(c,44,45,20,20,'#f4df97',null,150);
    blob(c,54,38,18,19,SKY,null,151);
    for(const [x,y,r] of [[32,45,3],[39,59,2],[27,54,1.5]])blob(c,x,y,r,r,'#c4ad77',null,152+x);
  }
  for(const [x,y,r] of [[92,25,4],[206,27,4],[315,27,3],[223,76,4],[22,85,3],[119,97,3],[310,109,4]])star(c,x,y,r,P.gold,'#e3cb86',x+y);
  c.save();c.translate(280,62);c.rotate(.4);
  blob(c,0,0,9,22,P.pale,P.ink,160,'pear',1.3);
  blob(c,0,-4,4,5,P.mint,P.ink,161,'oval',1);
  tear(c,-13,10,6,12,P.red,P.ink,162);tear(c,8,10,6,12,P.red,P.ink,163);
  line(c,-3,23,-1,34,P.gold,3,164);line(c,3,23,5,31,P.red,2,165);c.restore();
  // A steaming hotpot ushers in the lunar district.
  blob(c,218,111,15,8,P.red,P.pale,166,'oval',1);
  line(c,218,104,218,117,P.pale,1.3,167);
  for(const x of [211,224])line(c,x,99,x-2,92,P.pale,1,168+x);
}

function routeSegment(c, index) {
  const a=STOPS[index],b=STOPS[index+1],prev=STOPS[Math.max(0,index-1)],next=STOPS[Math.min(STOPS.length-1,index+2)];
  c.beginPath();
  // Catmull–Rom samples give the route soft S bends; pencil wobble stays steady.
  for(let step=0;step<=24;step++){
    const t=step/24,t2=t*t,t3=t2*t;
    const point=[0,1].map(axis=>.5*((2*a[axis])+(-prev[axis]+b[axis])*t+(2*prev[axis]-5*a[axis]+4*b[axis]-next[axis])*t2+(-prev[axis]+3*a[axis]-3*b[axis]+next[axis])*t3));
    point[1]+=Math.sin(t*Math.PI)*Math.sin(step*.8+index)*.65;
    if(step)c.lineTo(...point);else c.moveTo(...point);
  }
  c.stroke();
}

function drawGift(c,x,y,unlocked) {
  tear(c,x-5,y-4,10,9,P.gold,unlocked?'#8b542e':PENCIL,200+x);
  line(c,x,y-4,x,y+5,'#a65b43',1,210+x);
  star(c,x,y-6,4,P.gold,'#8b542e',220+x);
}

function drawStop(c,node,index) {
  const [x,y]=STOPS[index],current=node.status==='current',paid=node.status==='paid';
  const sky=index===10||index===11||index===12,r=current?20:15;
  if(current)blob(c,x,y,25,25,null,P.gold,300+index,'oval',3);
  blob(c,x,y,r,r,paid?'#f0bd73':current?P.gold:'#f4ebd7',paid?P.red:current?P.ink:PENCIL,320+index,'oval',paid?2.4:1.3);
  if(current){
    // Front-facing pig portrait replaces the chapter digit only at the current stop.
    c.save();c.translate(x,y);c.scale(.65,.65);
    for(const side of [-1,1])blob(c,side*12,-12,6,10,P.pink,P.ink,350+side,'spiky',1.6);
    blob(c,0,0,20,17,'#f6b7b4',P.ink,360,'pear',2);
    blob(c,0,7,9,6,'#ef91a2',P.ink,365,'oval',1.3);
    c.fillStyle=P.ink;
    for(const side of [-1,1]){
      c.beginPath();c.arc(side*7,-4,1.7,0,Math.PI*2);c.fill();
      c.fillRect(side*3-1,6,2,3);
    }
    c.restore();
    tear(c,x-25,y-41,50,16,P.pale,P.ink,369+index);
    txt(c,'你在这',x,y-34,14,P.ink,-.04,370+index,'center');
  }else txt(c,paid?'✓':String(node.stage),x,y+1,paid?21:17,paid?'#a5453b':P.ink,-.04,380+index,'center');
  // Paint a little of the local ground behind names where the road turns upward.
  const labelGround=sky?SKY:index<3?'#dce7bf':index<6?'#f2dfab':index<8?'#efd3ca':'#cee3d9';
  const labelWidth=node.mapName.length*16+4;
  tear(c,x-labelWidth/2,y+21,labelWidth,20,labelGround,null,390+index);
  txt(c,node.mapName,x,y+31,16,sky?P.pale:P.ink,.015,400+index,'center');
  if(node.stars)for(let i=0;i<3;i++)star(c,x-12+i*12,y+45,5,i<node.stars?P.gold:labelGround,sky?P.pale:P.ink,410+index*3+i);
  if(node.gift)drawGift(c,x+25,y+12,node.giftUnlocked);
}

/** Paint the complete local, steady Concept A map. Progress is read-only. */
export function drawRoadmapMap(canvas, progress) {
  const isCanvas=typeof canvas?.getContext==='function';
  const c=isCanvas?canvas.getContext('2d'):canvas;
  if(!c)return; // The semantic list remains available without Canvas support.
  doodle.frame(0);
  c.save();
  try {
    if(isCanvas)c.setTransform(canvas.width/MAP_WIDTH,0,0,canvas.height/MAP_HEIGHT,0,0);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';c.setLineDash([]);
    drawTerrain(c,progress.chapter);
    txt(c,progress.chapter === 1 ? '暴富篇 · 冲向火星': '逆袭篇 · 奔向月球',167,46,16,P.pale,0,190,'center');
    txt(c,progress.chapter === 1 ? '还清24关 → 无尽冲榜': '还清12关 → 暴富篇',167,69,12,P.gold,0,191,'center');
    c.lineCap='round';c.lineJoin='round';
    for(let i=0;i<STOPS.length-1;i++){
      c.setLineDash([]);c.strokeStyle=P.paper;c.lineWidth=9;routeSegment(c,i);
      const paid = i < progress.cleared - (progress.chapter || 0)*12;
      c.strokeStyle=paid?'#d39933':PENCIL;c.lineWidth=paid?3.5:2;
      c.setLineDash(paid?[]:[3,6]);routeSegment(c,i);
    }
    c.setLineDash([]);
    progress.pageNodes.forEach((node,index)=>drawStop(c,node,index));
  } finally { c.restore(); }
}

/** Shared responsive preview; locked scenes are informational, never hit targets. */
export function drawComingSoonCard(c,x,y,w,h) {
  c.save();
  tear(c,x,y,w,h,P.pale,P.soft,2400);
  const text=(value,xx,yy,size,max=w-24)=>{c.font=`${size}px sans-serif`;c.fillStyle=P.ink;c.textAlign='center';c.textBaseline='middle';c.fillText(value,xx,yy,max);};
  star(c,x+27,y+24,8,P.gold,P.soft,2401);
  text('敬请期待',x+w/2,y+24,20);
  text(COMING_SOON_CHAPTER.subtitle,x+w/2,y+51,11);
  const gap=8,bw=(w-32-gap)/2,row=Math.min(54,(h-112)/3);
  COMING_SOON_CHAPTER.stages.forEach((name,i)=>{
    const bx=x+16+(i%2)*(bw+gap),by=y+69+Math.floor(i/2)*row;
    tear(c,bx,by,bw,row-6,i%2?P.paper:'#e4eadb',P.soft,2410+i);
    drawIcon(c,'lock',bx+7,by+(row-6)/2-7,14);
    text(name,bx+bw/2+8,by+(row-6)/2,12,bw-32);
  });
  text('更多高能机关与神秘新猪即将上线，',x+w/2,y+h-29,11);
  text('敬请期待！',x+w/2,y+h-13,11);
  c.restore();
}

export class RoadmapView {
  constructor(model, {onChange=()=>{}}={}) {
    this.onChange=onChange;this.tab='route';
    this.doc=globalThis.document;
    if(!this.doc)throw new Error('Use drawRoadmapMap in a native Canvas host');
    this.model = model;
    this.modal = this.doc.getElementById('roadmap-modal');
    this.card = this.doc.getElementById('roadmap-card');
    this.trigger = this.doc.getElementById('roadmap-open');
    this.closeButton = this.doc.getElementById('roadmap-close');
    this.canvas = this.doc.getElementById('roadmap-canvas');
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    this.canvas.width = MAP_WIDTH * ratio;this.canvas.height = MAP_HEIGHT * ratio;
    this.modal.hidden = true;
    this.chest=this.doc.getElementById('roadmap-star-chest');
    this.chest.addEventListener('click',()=>{const reward=this.model.claimStarChest();if(reward){this.render();this.onChange(`宝箱 +¥${reward.coins} · 体力 +2`);}});
    for(const tab of ['route','leaderboard'])this.doc.getElementById('roadmap-'+tab+'-tab').addEventListener('click',()=>{this.tab=tab;this.render();});
    this.closeButton.addEventListener('click', () => this.close());
    this.modal.addEventListener('click', event => { if (event.target === this.modal) this.close(); });
    for (let i=0;i<3;i++) this.doc.getElementById('roadmap-chapter-'+i).addEventListener('click', () => { this.chapter=i;this.render(); });
  }
  get isOpen() { return !this.modal.hidden; }
  open() {
    this.chapter = chapterFor(this.model.state.stage);
    this.render();
    this.returnFocus = this.doc.activeElement;
    this.modal.hidden = false;
    this.card.scrollTop = 0;
    this.trigger.setAttribute('aria-expanded', 'true');
    this.closeButton.focus();
  }
  render() {
    for(const tab of ['route','leaderboard']){
      this.doc.getElementById('roadmap-'+tab+'-tab').setAttribute('aria-selected',String(this.tab===tab));
      this.doc.getElementById('roadmap-'+tab+'-panel').hidden=this.tab!==tab;
    }
    if(this.tab==='leaderboard'){this.renderLeaderboard();return;}
    const progress = roadmapFor(this.model.state, this.chapter);
    this.doc.getElementById('roadmap-stars').textContent=`★ ${this.model.totalStars} / 72`;
    this.chest.disabled=!this.model.starChestReady;
    this.chest.className=`paper-button${this.model.starChestReady?' reward-ready':''}`;
    this.chest.innerHTML=this.model.starChestReady?`${iconSVG('gift')}领星级宝箱`:`${iconSVG('gift')}宝箱 ${this.model.totalStars%6}/6★`;
    for (let i=0;i<3;i++) this.doc.getElementById('roadmap-chapter-'+i).setAttribute('aria-pressed', String(i===this.chapter));
    this.doc.getElementById('roadmap-summary').textContent = progress.summary;
    const meter = this.doc.getElementById('roadmap-progress');
    meter.setAttribute('aria-valuenow', String(progress.cleared));
    meter.setAttribute('aria-valuemax', '24');
    this.doc.getElementById('roadmap-fill').style.width = `${progress.cleared/24*100}%`;
    if(this.chapter===2){
      this.doc.getElementById('roadmap-summary').textContent=COMING_SOON_CHAPTER.title;
      this.doc.getElementById('roadmap-endless').hidden=true;
      const previewHeight=300,ratio=this.canvas.width/MAP_WIDTH;
      this.canvas.height=previewHeight*ratio;this.canvas.style.aspectRatio=`${MAP_WIDTH} / ${previewHeight}`;
      const c=this.canvas.getContext('2d');
      if(c){c.save();c.setTransform(ratio,0,0,ratio,0,0);drawComingSoonCard(c,0,0,MAP_WIDTH,previewHeight);c.restore();}
      const list=this.doc.getElementById('roadmap-nodes');list.replaceChildren();
      for(const name of COMING_SOON_CHAPTER.stages){const item=this.doc.createElement('li');item.className='roadmap-node';item.innerHTML=`${iconSVG('lock')} ${name} · 敬请期待`;list.append(item);}
      this.canvas.setAttribute('aria-label',COMING_SOON_CHAPTER.subtitle+'。更多高能机关与神秘新猪即将上线，敬请期待！');
      return;
    }
    this.canvas.height=MAP_HEIGHT*this.canvas.width/MAP_WIDTH;this.canvas.style.aspectRatio=`${MAP_WIDTH} / ${MAP_HEIGHT}`;
    this.canvas.setAttribute('aria-label','24关双篇章手绘冒险路线图');
    drawRoadmapMap(this.canvas, progress);
    const list = this.doc.getElementById('roadmap-nodes');
    list.replaceChildren();
    for (const node of progress.pageNodes) {
      const item = this.doc.createElement('li');
      item.className = `roadmap-node ${node.status}`;
      if (node.status === 'current') item.setAttribute('aria-current', 'step');
      const amount=node.target.toLocaleString('zh-CN');
      item.setAttribute('aria-label', `第${node.stage}关，${node.mapName}，${node.name}，¥${amount}，${node.statusText}${node.stars?`，${node.stars}星`:""}。${node.milestone}${node.giftUnlocked?'，家具已解锁':''}${node.milestoneUnlocked?'，已达成':''}`);
      item.innerHTML = `<span class="roadmap-number">${node.stage}</span> · <span class="roadmap-scene">${iconSVG(node.icon)} ${node.mapName}</span> · <span class="roadmap-amount">¥${amount}</span> · <strong class="roadmap-state">${node.statusText}</strong>${node.stars?` <span class="roadmap-earned-stars" aria-label="${node.stars}星">${'★'.repeat(node.stars)}${'☆'.repeat(3-node.stars)}</span>`:''}`;
      list.append(item);
    }
    const endless=this.doc.getElementById('roadmap-endless');
    endless.hidden=this.chapter!==1;
    endless.textContent=` 第25关起 · ${progress.endless.statusText} · ${progress.endless.name}`;
  }
  renderLeaderboard() {
    const rows=this.model.leaderboardRows(),player=rows.find(row=>row.isPlayer),list=this.doc.getElementById('leaderboard-rows');
    const summary=this.doc.getElementById('leaderboard-summary');
    const nextRival=rows[player.rank-2]||null;
    summary.replaceChildren();
    const hero=this.doc.createElement('div');hero.className='lb-hero-top';
    const pCanvas=this.doc.createElement('canvas');pCanvas.width=84;pCanvas.height=84;pCanvas.className='lb-avatar';pCanvas.setAttribute('aria-hidden','true');
    const pc=pCanvas.getContext?.('2d');if(pc){pc.save();pc.scale(1.5,1.5);drawPigPreview(pc,'pink',true,28,31,.42);pc.restore();}
    const pInfo=this.doc.createElement('div');pInfo.className='lb-hero-info';
    const pTitle=this.doc.createElement('strong');pTitle.textContent=`第 ${player.rank} 名 · ${player.name}`;
    const pSub=this.doc.createElement('small');pSub.innerHTML=`${iconSVG('coin')}身价 ¥${player.worth.toLocaleString('zh-CN')} · `;
    const pRankSpan=this.doc.createElement('span');pRankSpan.textContent=player.rankTitle;pSub.append(pRankSpan);
    pInfo.append(pTitle,pSub);hero.append(pCanvas,pInfo);summary.append(hero);
    const progWrap=this.doc.createElement('div');progWrap.className='lb-next-wrap';
    const progText=this.doc.createElement('small');
    if(nextRival){
      const gap=Math.max(0,nextRival.worth-player.worth),pct=Math.min(100,Math.round(player.worth/Math.max(1,nextRival.worth)*100));
      progText.textContent=`距超越「${nextRival.name}」还差 ¥${gap.toLocaleString('zh-CN')}`;
      const bar=this.doc.createElement('div');bar.className='lb-next-bar';
      const fill=this.doc.createElement('i');fill.style.width=`${pct}%`;bar.append(fill);
      progWrap.append(progText,bar);
    }else{progText.textContent='全服登顶！你就是暴富天花板！';progWrap.append(progText);}
    summary.append(progWrap);
    list.replaceChildren();
    rows.forEach((row,idx)=>{
      const item=this.doc.createElement('li');item.className='leaderboard-row'+(row.isPlayer?' is-player':'')+(row.rank<=3?` rank-top-${row.rank}`:'');
      const badge=this.doc.createElement('span');badge.className='lb-rank-badge';
      if(row.rank===1)badge.innerHTML=iconSVG('crown');else badge.textContent=String(row.rank);
      const av=this.doc.createElement('canvas');av.width=76;av.height=76;av.className='lb-avatar';av.setAttribute('aria-hidden','true');
      const ac=av.getContext?.('2d');if(ac){ac.save();ac.scale(1.4,1.4);drawPigPreview(ac,row.isPlayer?'pink':RIVAL_AVATARS[idx%RIVAL_AVATARS.length],true,27,30,.4);ac.restore();}
      const label=this.doc.createElement('span');label.className='lb-info';
      const name=this.doc.createElement('strong'),worth=this.doc.createElement('small');
      name.textContent=row.name;
      worth.innerHTML=`${iconSVG('coin')}¥${row.worth.toLocaleString('zh-CN')}`;
      if(row.isPlayer||row.passed){const tag=this.doc.createElement('em');tag.textContent=row.isPlayer?` · ${row.rankTitle}`:' · 已超越';worth.append(tag);}
      label.append(name,worth);item.append(badge,av,label);
      if(!row.isPlayer){
        const button=this.doc.createElement('button');button.className='paper-button';button.disabled=!row.claimable;
        if(row.claimable)button.innerHTML=`${iconSVG('gift')}领 +¥${row.overtakeBonus.toLocaleString('zh-CN')}`;
        else button.textContent=row.passed?'✓ 已领':'待超越';
        button.addEventListener('click',()=>{if(!this.isOpen||this.tab!=='leaderboard')return;const reward=this.model.claimOvertake(row.id);if(reward){this.render();this.onChange(`超车奖金 +¥${reward.bonus}`);}});item.append(button);
      }
      list.append(item);
    });
  }
  close() {
    this.modal.hidden = true;
    this.trigger.setAttribute('aria-expanded', 'false');
    (this.returnFocus || this.trigger).focus();
  }
}
