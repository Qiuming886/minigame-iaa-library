import { doodle, drawMergePig, drawHamster, drawCozyRoom } from './doodleStage.js';
const {P,tear,txt,wobblyLine:line,wobblyBlob:blob,star,coin,heart}=doodle;

// Logical room coordinates; callers freeze t at zero for reduced motion.
export function drawParcelBox(c, x, y, t = 0, seed = 2500) {
  const bounce = Math.sin(t * 3.2) * 2.6, tilt = Math.sin(t * 2.1) * .04;
  const rr = (rx, ry, rw, rh, rad) => {
    c.beginPath(); c.moveTo(rx + rad, ry); c.lineTo(rx + rw - rad, ry);
    c.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad); c.lineTo(rx + rw, ry + rh - rad);
    c.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh); c.lineTo(rx + rad, ry + rh);
    c.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad); c.lineTo(rx, ry + rad);
    c.quadraticCurveTo(rx, ry, rx + rad, ry); c.closePath();
  };
  c.save(); c.translate(x, y);
  // Soft warm floor shadow
  c.fillStyle = 'rgba(92,61,40,.16)';
  c.beginPath(); c.ellipse(0, 21, 24 - bounce * .4, 5.5, 0, 0, Math.PI * 2); c.fill();
  c.translate(0, bounce); c.rotate(tilt);
  // Cream gift box body
  rr(-21, -7, 42, 26, 7); c.fillStyle = '#fff4e0'; c.fill();
  // Soft pastel blush stripes on box body
  c.save(); c.clip();
  c.fillStyle = '#fde2dc';
  c.fillRect(-15, -7, 6, 26); c.fillRect(9, -7, 6, 26);
  c.restore();
  rr(-21, -7, 42, 26, 7); c.strokeStyle = '#5c3d28'; c.lineWidth = 2; c.stroke();
  // Vertical butter-gold satin ribbon on body
  c.fillStyle = '#f8cf5c'; c.fillRect(-5, -7, 10, 26);
  c.strokeStyle = '#c48b28'; c.lineWidth = 1.1; c.strokeRect(-5, -7, 10, 26);
  // Plump strawberry-pink gift lid overhanging body slightly
  rr(-24, -17, 48, 12, 6); c.fillStyle = '#f5958c'; c.fill();
  c.fillStyle = 'rgba(255,255,255,.32)'; rr(-20, -15, 22, 3.5, 2); c.fill();
  c.fillStyle = '#f8cf5c'; c.fillRect(-5, -17, 10, 12);
  rr(-24, -17, 48, 12, 6); c.strokeStyle = '#5c3d28'; c.lineWidth = 2; c.stroke();
  // Puffy butter-gold bow on top
  c.fillStyle = '#f8cf5c'; c.strokeStyle = '#5c3d28'; c.lineWidth = 1.8;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(0, -17);
    c.bezierCurveTo(s * 6, -29, s * 18, -28, s * 14, -18);
    c.bezierCurveTo(s * 12, -14, s * 4, -15, 0, -17);
    c.fill(); c.stroke();
  }
  c.beginPath(); c.arc(0, -18, 4.2, 0, Math.PI * 2); c.fillStyle = '#ffe285'; c.fill(); c.stroke();
  // Soft twinkling golden 4-point sparkles (no harsh black outlines)
  for (const [sx, sy, ph] of [[-28, -16, 0], [29, -8, 1.8], [22, -24, 3.2]]) {
    const r = 3.2 + Math.sin(t * 4.5 + ph) * 1.4;
    c.save(); c.translate(sx, sy); c.fillStyle = '#f8cf5c';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rad = i % 2 ? r * .32 : r;
      if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath(); c.fill(); c.restore();
  }
  c.restore();
}

// Logical 260 × 96 postcard; callers own clearing and device-pixel scaling.
export function drawResultHero(c, paid, t = 0, reducedMotion = false, width = 260, height = 96) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
  t=reducedMotion?1:Math.max(0,Number.isFinite(t)?t:0);
  doodle.frame(0);
  c.save();c.scale(width/260,height/96);
  blob(c,130,61,119,32,paid?'#fff1c7':'#f3e7d8',null,2400,'oval',0);
  if(paid){
    const hop=reducedMotion?0:Math.abs(Math.sin(t*7))*8;
    const pigHop=reducedMotion?0:Math.abs(Math.sin(t*7+1.2))*8;
    // Raised paws and ribbons frame the familiar pudding hamster and crown pig.
    for(const [x,y] of [[76,62-hop],[184,61-pigHop]])for(const side of [-1,1]){
      line(c,x+side*20,y,x+side*31,y-18,P.ink,2,2410+x+side);
      blob(c,x+side*31,y-18,4,3,P.pink,P.ink,2412+x+side,'oval',1);
    }
    drawHamster(c,{x:76,y:85-hop,z:0},{eyesClosed:true});
    drawMergePig(c,3,184,61-pigHop,24,0,2420,{resting:true,eyesClosed:true});
    for(const [x,y,r] of [[110,83,11],[132,84,12],[151,82,10],[120,71,10],[139,70,10]])coin(c,x,y,r,P,2430+x);
    for(let i=0;i<10;i++){
      const x=21+i*23+(reducedMotion?0:Math.sin(t*2+i)*3),y=16+(i%3)*11+(reducedMotion?0:Math.sin(t*3+i)*4);
      const color=['#e8735b','#f5cc5d','#9ecbb3','#eda5b5'][i%4];
      line(c,x,y,x+3,y+5,color,2.5,2450+i);line(c,x+3,y+5,x+1,y+8,color,2,2460+i);
    }
    for(const [i,x,y] of [[0,36,56],[1,117,25],[2,228,63]]){
      const twinkle=reducedMotion?1:.75+Math.sin(t*5+i)*.25;
      star(c,x,y,5*twinkle,P.gold,P.ink,2470+i);
    }
  }else{
    drawMergePig(c,1,86,61,28,0,2480,{resting:true,type:'pink'});
    // Wide worried eyes, falling sweat and two small seated feet.
    for(const side of [-1,1]){
      blob(c,86+side*10,51,5,6,P.pale,P.ink,2481+side,'oval',1);
      blob(c,87+side*10,53,1.7,2,P.ink,null,2484+side,'oval',0);
      blob(c,86+side*19,85,7,4,P.pink,P.ink,2487+side,'oval',1);
      const drop=reducedMotion?2:(t*12+side*4)%9;
      blob(c,86+side*29,43+drop,2.5,4.5,'#9acbdc',P.ink,2490+side,'pear',.7);
    }
    // An open, visibly empty wallet with a stitched flap.
    polygon(c,[[147,65],[149,43],[190,48],[199,71]],'#c6936b',2500);
    polygon(c,[[146,66],[195,66],[191,84],[150,86]],'#b9845f',2510);
    polygon(c,[[151,64],[158,55],[188,59],[192,67]],'#5c3d28',2520);
    line(c,155,78,185,77,'#f3dfba',1,2525);
    const fx=168+Math.sin(t*3)*8,fy=39+Math.cos(t*4)*3;
    for(let i=0;i<4;i++)line(c,145+i*5,38+i%2*3,147+i*5,39+i%2*3,P.soft,.8,2530+i);
    blob(c,fx-2,fy-3,3,2,P.pale,P.soft,2540,'oval',.6);
    blob(c,fx+2,fy-3,3,2,P.pale,P.soft,2541,'oval',.6);
    blob(c,fx,fy,2,1.5,P.ink,null,2542,'oval',0);
    const sigh=reducedMotion?0:Math.sin(t*2)*2;
    for(const [x,y,r] of [[124,47,3],[131,42,4],[138,37,6]])blob(c,x,y+sigh,r,r*.7,P.pale,P.soft,2550+x,'oval',.8);
  }
  // Stamp lands large, compresses, then settles; reduced motion uses its final pose.
  const q=Math.min(1,t/.35),slam=reducedMotion||q===1?1:1+(1-q)*(.55*Math.cos(q*Math.PI*3));
  c.save();c.translate(207,24);c.rotate(-.13);c.scale(slam,slam);
  const ink=paid?'#bd4b43':'#987565';
  c.strokeStyle=ink;c.lineWidth=1.8;c.strokeRect(-31,-11,62,22);
  txt(c,paid?'已还清!':'差一点!',0,0,15,ink,0,2560,'center');
  c.restore();c.restore();
}

// A self-contained postcard shared by DOM Canvas and native WeChat Canvas.
export function drawHomeUnlockPreview(c, width = 260, height = 156) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
  c.save();
  c.scale(width/260,height/156);
  tear(c,3,3,254,150,'#fff9ec',P.ink,2200);
  c.clip();
  polygon(c,[[10,10],[250,10],[250,99],[10,99]],'#f5e3bc',2210);
  polygon(c,[[10,99],[250,99],[266,156],[-6,156]],'#deb787',2220);
  for(const y of [115,134,152])line(c,5,y,255,y,'#bc9168',1,2225+y);
  for(const x of [30,80,180,230])line(c,x,100,x+(x-130)*.2,156,'#bc9168',1,2230+x);
  // Blue sky, soft clouds and a sunbeam reaching the rug.
  polygon(c,[[142,68],[193,68],[228,139],[111,139]],'#f9e9b5',2240);
  tear(c,140,19,69,62,P.pale,P.ink,2250);
  tear(c,145,24,59,51,'#c8e5ef',P.ink,2251);
  blob(c,191,35,8,8,P.gold,null,2252,'oval',0);
  for(const [x,y,r] of [[155,43,8],[163,40,10],[172,44,8]])blob(c,x,y,r,4,P.pale,null,2253+x,'oval',0);
  line(c,175,22,175,77,P.ink,1.5,2254);line(c,142,55,207,55,P.ink,1.5,2255);
  tear(c,136,78,77,6,P.button,P.ink,2256);
  tear(c,31,28,40,34,P.pale,P.ink,2260);heart(c,51,45,9,P.pink,2261);
  blob(c,133,128,82,18,'#b6cfb4',P.ink,2270,'oval',1.5);
  blob(c,133,128,70,12,'#dbe6c7',P.soft,2271,'oval',1);
  drawMergePig(c,1,94,108,30,0,2280,{resting:true,eyesClosed:true});
  c.save();c.translate(170,132);c.scale(1.05,1.05);drawHamster(c,{x:0,y:0,z:0},{eyesClosed:true});c.restore();
  for(const [x,y,r] of [[23,72,8],[111,32,8],[234,57,9],[216,129,6]]){
    star(c,x,y,r,P.gold,'#b88630',2290+x);
    line(c,x+9,y-9,x+12,y-12,P.gold,1.5,2300+x);
  }
  coin(c,37,115,10,P,2310);coin(c,229,94,9,P,2311);
  heart(c,130,85,5,P.pink,2320);heart(c,67,76,4,P.pink,2321);
  c.restore();
}
const colors={forest:['#f3e8c7','#b9c99b'],cat:['#d5e9df','#799d96'],mansion:['#f7ecd4','#d2a94d'],cyber:['#e4e2c8','#b7c6a3'],bath:['#dbe9de','#b0c6bb'],abstract:['#d9d4e4','#bfb3d3']};
function polygon(c,points,fill,seed=600){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();
  points.forEach(([x,y],i)=>{const next=points[(i+1)%points.length];line(c,x,y,...next,P.ink,1.3,seed+i);});
}
function crown(c,x,y,size=1){c.save();c.translate(x,y);c.scale(size,size);polygon(c,[[-18,7],[-22,-12],[-10,-5],[0,-19],[10,-5],[22,-12],[18,7]],P.gold,610);line(c,-16,2,16,2,P.red,2,620);c.restore();}
function flower(c,x,y){for(let i=0;i<5;i++)blob(c,x+Math.cos(i*1.26)*3,y+Math.sin(i*1.26)*3,2.6,2.3,'#e1b0a1',null,630+i,'oval',0);blob(c,x,y,1.8,1.8,P.gold,null,639,'oval',0);line(c,x,y+5,x-3,y+10,'#8b9b76',.7,640);}

export function drawPoop(c,x,y,t=0,seed=1500){
  c.save();c.translate(x,y);
  for(let i=0;i<3;i++)blob(c,i===2?2:0,-i*6,15-i*4,7-i,'#9c704c',P.ink,seed+i,'oval',1.5);
  blob(c,-5,-8,2.4,1.2,'#e2bc89',null,seed+4,'oval',0);
  c.globalAlpha=.4;
  for(let j=0;j<2;j++)for(let i=0;i<6;i++){
    const yy=-24-i*3,xx=-6+j*12+Math.sin(t*1.8+i*.9+j)*2;
    line(c,xx,yy,-6+j*12+Math.sin(t*1.8+(i+1)*.9+j)*2,yy-3,'#8f8c7c',1,seed+10+j*6+i);
  }
  c.restore();
}

export function drawSnack(c,kind,x,y,progress=0,seed=1550){
  progress=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
  if(progress>=1)return;
  c.save();c.translate(x,y);const scale=1-progress*.85;c.scale(scale,scale);c.globalAlpha=1-progress*.45;
  if(kind==='melon'){
    polygon(c,[[-18,-12],[18,-12],[0,17]],'#83ab7b',seed);
    polygon(c,[[-14,-10],[14,-10],[0,11]],'#e7877a',seed+4);
    for(const [xx,yy] of [[-7,-6],[6,-5],[0,2]])blob(c,xx,yy,1.2,2,P.ink,null,seed+8+xx,'oval',0);
  }else if(kind==='tea'){
    polygon(c,[[-12,-14],[12,-14],[9,17],[-9,17]],'#dec39d',seed);
    line(c,5,-10,9,-28,P.ink,2,seed+5);line(c,-14,-14,14,-14,P.pale,4,seed+6);
    line(c,-14,-14,14,-14,P.ink,1.4,seed+7);
    for(let i=0;i<6;i++)blob(c,-6+(i%3)*6,8+Math.floor(i/3)*5,1.8,1.8,P.ink,null,seed+8+i,'oval',0);
    line(c,-6,-7,-7,1,P.pale,2,seed+15);
  }else{
    blob(c,-5,1,10,13,'#cf6f68',P.ink,seed,'pear',1.6);blob(c,5,1,10,13,'#df8275',P.ink,seed+1,'pear',1.6);
    line(c,0,-10,2,-20,P.ink,2,seed+2);blob(c,8,-18,7,3,'#88ae83',P.ink,seed+3,'oval',1);
    line(c,-8,-5,-9,0,P.pale,2,seed+4);
  }
  // A paper-coloured nibble cut grows with each bite.
  if(progress>.15)blob(c,13,1,4+progress*6,4+progress*6,P.paper,null,seed+20,'oval',0);
  c.restore();
}

export function drawDirtMarks(c,x,y,seed=1600,intensity=1,t=0){
  const level=Math.max(.25,Math.min(1,Number.isFinite(intensity)?intensity:1));
  c.save();
  // Clear warm-brown mud splotches on cheeks & belly that fade out as you scrub.
  const spots=[[-11,-2,4.8,3.2],[7,3,5.6,3.4],[-2,-10,4.2,2.6],[12,-7,3.8,2.4]];
  const count=level>=.7?4:level>=.45?3:2;
  c.globalAlpha=.42+level*.46;
  for(let i=0;i<count;i++){
    const [dx,dy,rx,ry]=spots[i];
    blob(c,x+dx,y+dy,rx,ry,'#7d5e42','#4d3826',seed+i,'oval',.9);
    line(c,x+dx-rx*.55,y+dy-1,x+dx+rx*.55,y+dy+1,'#543e2a',1,seed+10+i);
  }
  // Rising wavy gray-green stink wisps above head when noticeably dirty.
  if(level>=.45){
    c.globalAlpha=.38+level*.35;
    for(const dx of [-8,8]){
      const lift=Math.sin(t*2.6+dx)*2.5;
      line(c,x+dx,y-22+lift,x+dx-3,y-29+lift,'#7d8c65',1.5,seed+20+dx);
      line(c,x+dx-3,y-29+lift,x+dx+2,y-36+lift,'#7d8c65',1.4,seed+21+dx);
    }
  }
  // Tiny cute buzzing doodle fly orbiting when very dirty.
  if(level>=.75){
    const fx=x+Math.cos(t*4.5+seed)*18,fy=y-24+Math.sin(t*6.2+seed)*6;
    c.globalAlpha=.85;
    blob(c,fx,fy,2.2,1.6,'#2b2420',null,seed+30,'oval',0);
    blob(c,fx-1.5,fy-2,2,1.2,'#fff9ec','#2b2420',seed+31,'oval',.6);
    blob(c,fx+1.5,fy-2,2,1.2,'#fff9ec','#2b2420',seed+32,'oval',.6);
  }
  c.restore();
}

export function drawBathBubble(c,x,y,r,alpha=1){
  c.save();c.globalAlpha=Math.max(0,Math.min(1,alpha))*.65;
  blob(c,x,y,r,r,'#e5f5fa','#625e58',1620,'oval',.8);
  c.globalAlpha=Math.max(0,Math.min(1,alpha))*.85;
  for(let i=0;i<4;i++){const a=-2.8+i*.27,b=a+.27;line(c,x+Math.cos(a)*r*.65,y+Math.sin(a)*r*.65,x+Math.cos(b)*r*.65,y+Math.sin(b)*r*.65,'#ffffff',1.4,1622+i);}
  blob(c,x+r*.3,y+r*.25,r*.13,r*.13,'#ffffff',null,1628,'oval',0);c.restore();
}

export function drawBathtubBack(c,x,y,t=0){
  c.save();c.translate(x,y);
  // Soft warm steam curls rising behind the wooden bubble tub.
  c.globalAlpha=.42;
  for(const dx of [-58,0,58]){
    const lift=Math.sin(t*2.2+dx)*3;
    line(c,dx,-42+lift,dx-5,-58+lift,'#ffffff',2.4,1660+dx);
    line(c,dx-5,-58+lift,dx+3,-72+lift,'#ffffff',2,1661+dx);
  }
  c.globalAlpha=1;
  // Back tub rim & warm sky-blue bath water surface.
  blob(c,0,-16,96,24,'#e8d7bc',P.ink,1665,'oval',2);
  blob(c,0,-14,84,17,'#bfe7f2','#7eb6c7',1666,'oval',1.2);
  c.restore();
}

export function drawBathTowel(c,x,y){
  c.save();c.translate(x,y);
  tear(c,-11,-6,22,9,'#fffdf8',P.ink,1670);
  line(c,-8,-2,8,-2,'#d9ccb8',1.1,1671);
  c.restore();
}

export function drawBathtubFront(c,x,y,t=0){
  c.save();c.translate(x,y);
  // Fluffy white bubble foam mounds across the water rim.
  for(let i=-4;i<=4;i++){
    const bob=Math.sin(t*2.8+i)*1.5;
    blob(c,i*19,-11+bob,14+(i%2?2:0),10,'#ffffff','#9eb3b8',1672+i,'oval',1);
  }
  // Cozy warm cream porcelain/wooden tub front body + cute little feet.
  polygon(c,[[-92,-8],[92,-8],[78,34],[-78,34]],'#f8ecd7',1680);
  line(c,-86,10,86,10,'#d4b483',2.2,1685);
  line(c,-82,22,82,22,'#d4b483',2.2,1686);
  for(const sx of [-62,62])blob(c,sx,36,10,5,'#d4b483',P.ink,1688+sx,'oval',1.5);
  // Adorable little yellow rubber ducky bobbing on the right foam!
  const dy=Math.sin(t*3.2)*2;
  c.save();c.translate(64,-18+dy);
  blob(c,0,2,9,6.5,'#f7d354',P.ink,1690,'oval',1.4);
  blob(c,-4,-6,5.5,5,'#f7d354',P.ink,1691,'oval',1.4);
  blob(c,-10,-5,3.2,2,'#e57a44',P.ink,1692,'oval',1);
  blob(c,-5.5,-7,1.2,1.2,P.ink,null,1693,'oval',0);
  c.restore();
  c.restore();
}

export function drawBroomSweep(c,x,y,progress){
  const p=Math.max(0,Math.min(1,progress));c.save();c.translate(x,y);c.globalAlpha=1-p;c.rotate(-.8+p*1.6);
  line(c,0,-29,0,1,P.ink,3,1640);polygon(c,[[-5,-2],[5,-2],[12,13],[-12,13]],'#d8b86c',1641);
  for(let i=0;i<4;i++)line(c,-8+i*5,5,-9+i*6,12,'#8f7043',1,1646+i);
  c.restore();c.save();c.globalAlpha=1-p;
  for(let i=0;i<5;i++){const a=i*1.26;star(c,x+Math.cos(a)*(12+p*25),y+Math.sin(a)*(8+p*18)-p*10,3.5,P.gold,P.ink,1650+i);}
  line(c,x-22,y+12-p*10,x+22,y+8-p*16,'#c69e4e',1,1658);c.restore();
}

export function drawWall(c,theme,x,y,w,h){
  doodle.frame(0);
  tear(c,x,y,w,h,colors[theme]?.[0]||'#eee1c5',P.ink,701);
  c.save();c.beginPath();c.rect(x+2,y+2,w-4,h-4);c.clip();
  if(theme==='forest')for(let yy=y+17;yy<y+h;yy+=29)for(let xx=x+15;xx<x+w;xx+=31)flower(c,xx+(Math.round(yy)%2)*8,yy);
  if(theme==='cat'){
    for(let xx=x+12;xx<x+w;xx+=22)line(c,xx,y,xx,y+h,'#9fc4b7',.7,xx+710);
    for(let yy=y+12;yy<y+h;yy+=22)line(c,x,yy,x+w,yy,'#9fc4b7',.7,yy+720);
    for(let xx=x+20;xx<x+w;xx+=78){blob(c,xx,y+39,4,3,'#86b3a3',null,730+xx,'oval',0);for(let j=0;j<3;j++)blob(c,xx-5+j*4,y+33,1.5,2,'#86b3a3',null,740+j,'oval',0);}
  }
  if(theme==='cyber')for(let yy=y+20;yy<y+h;yy+=44)for(let xx=x+10;xx<x+w;xx+=80){
    tear(c,xx,yy-12,65,29,(xx+yy)%3?P.gold:P.mint,P.ink,760+xx+yy);
    txt(c,(Math.floor(xx/80)+Math.floor(yy/44))%2?'已读乱回':'禁止蕉绿',xx+32,yy+2,10,P.ink,0,761+xx+yy,'center');
  }
  if(theme==='bath'){
    for(let xx=x+24;xx<x+w;xx+=28)line(c,xx,y,xx,y+h,'#98b3a8',1,770+xx);
    for(let yy=y+28;yy<y+h;yy+=28)line(c,x,yy,x+w,yy,'#98b3a8',1,771+yy);
    tear(c,x+8,y+8,70,28,P.pale,P.ink,772);txt(c,'搓澡38',x+43,y+22,16,P.red,0,773,'center');
  }
  if(theme==='abstract'){
    for(let i=0;i<15;i++)star(c,x+8+(i*43)%(w-16),y+9+(i*31)%(h-18),3.5,P.gold,P.ink,780+i);
    const xx=x+w*.68,yy=y+h*.4;blob(c,xx,yy,18,17,P.pink,P.ink,796);blob(c,xx,yy,30,6,null,P.ink,797);
    blob(c,x+w*.22,y+h*.63,22,7,P.mint,P.ink,798);blob(c,x+w*.22,y+h*.63-7,10,9,P.pale,P.ink,799);
    txt(c,'V我50',x+w*.55,y+h*.8,12,P.ink,0,795,'center');
  }
  if(theme==='mansion')for(let yy=y+19;yy<y+h;yy+=38)for(let xx=x+17;xx<x+w;xx+=43)star(c,xx,yy,5,P.gold,'#b99552',750+xx+yy);
  c.restore();
}
export function drawFloor(c,theme,x,y,w,h){
  doodle.frame(0);
  const left=x-10,right=x+w+10,bottom=y+h;
  polygon(c,[[x,y],[x+w,y],[right,bottom],[left,bottom]],theme==='cat'?'#eeeadd':theme==='mansion'?'#f3eddf':'#ddc6a2',800);
  c.save();c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(right,bottom);c.lineTo(left,bottom);c.closePath();c.clip();
  const rows=[0,.12,.29,.51,.76,1];
  const edge=(col,f)=>x+w*col+(col-.5)*20*f;
  if(theme==='cyber'||theme==='abstract'){
    for(let row=0;row<5;row++)for(let col=0;col<7;col++){
      const a=rows[row],b=rows[row+1];polygon(c,[[edge(col/7,a),y+h*a],[edge((col+1)/7,a),y+h*a],[edge((col+1)/7,b),y+h*b],[edge(col/7,b),y+h*b]],(row+col)%2?(theme==='cyber'?'#b5c4a5':'#bcb2d4'):P.pale,940+row*7+col);
    }
    if(theme==='abstract')for(let i=0;i<9;i++){const xx=x+14+(i*47)%(w-28),yy=y+12+(i*29)%(h-24);blob(c,xx,yy,12,4,P.pale,null,980+i,'oval',0);blob(c,xx-4,yy-3,5,4,P.pale,null,990+i,'oval',0);}
  }else if(theme==='bath'){
    for(let yy=y+10;yy<bottom;yy+=18)for(let xx=x+7;xx<right;xx+=20)blob(c,xx+(Math.floor(yy/18)%2)*6,yy,8,5,(xx+yy)%3?'#b3bdb1':'#ddd7bd',P.soft,995+xx+yy,'oval',.7);
  }else if(theme==='cat'){
    for(let row=0;row<5;row++)for(let col=0;col<7;col++){
      const a=rows[row],b=rows[row+1];
      polygon(c,[[edge(col/7,a),y+h*a],[edge((col+1)/7,a),y+h*a],[edge((col+1)/7,b),y+h*b],[edge(col/7,b),y+h*b]],(row+col)%2?'#7a8e85':'#f4ecd7',810+row*7+col);
    }
  }else if(theme==='mansion'){
    for(let i=1;i<5;i++){const xx=x+i*w/5;line(c,xx,y,xx+(i-2.5)*9,bottom,'#ba9a5a',1.4,860+i);}
    for(const f of rows.slice(1))line(c,left,y+h*f,right,y+h*f,'#ba9a5a',1.2,870+f);
    for(let i=0;i<8;i++){const xx=x+15+i*44,yy=y+18+(i%3)*h*.24;line(c,xx,yy,xx+14,yy+15,'#bfc0b0',.8,880+i);line(c,xx+14,yy+15,xx+8,yy+28,'#bfc0b0',.7,890+i);}
  }else if(theme==='forest'){
    for(let yy=y-24;yy<bottom;yy+=30)for(let xx=x;xx<right;xx+=46){line(c,xx,yy,xx+23,yy+19,'#ad8e65',1,900+xx+yy);line(c,xx+23,yy+19,xx+46,yy,'#ad8e65',1,901+xx+yy);line(c,xx+4,yy+7,xx+19,yy+20,'#c3a67c',.6,902+xx+yy);line(c,xx,yy+8,xx+23,yy+27,'#ad8e65',.7,903+xx+yy);line(c,xx+23,yy+27,xx+46,yy+8,'#ad8e65',.7,904+xx+yy);line(c,xx,yy,xx,yy+8,'#ad8e65',.7,905+xx+yy);}
  }else{
    for(const f of rows.slice(1))line(c,left,y+h*f,right,y+h*f,'#b69d7a',.8,920+f);
    for(let i=0;i<6;i++)line(c,x+i*w/6,y,x+i*w/6+(i-2.5)*7,bottom,'#b69d7a',.6,930+i);
  }
  c.restore();
}

// All 36 previews and room objects share these local, steady sketch silhouettes.
export function drawFurniture(c,id,x,y,scale=1){
  doodle.frame(0);c.save();c.translate(x,y);c.scale(scale,scale);
  const [theme,slot]=id.split('-');
  if(slot==='wall')drawWall(c,theme,-49,-63,98,83);
  else if(slot==='floor')drawFloor(c,theme,-44,-44,88,66);
  else if(['cyber','bath','abstract'].includes(theme))drawAbstractFurniture(c,theme,slot);
  else if(id==='forest-bed'){
    tear(c,-55,-20,110,40,P.mint,P.ink,301);for(let i=0;i<4;i++)blob(c,-37+i*24,-18,21,16,P.pale,P.ink,302+i,'oval',1.2);
    tear(c,-49,-23,36,19,P.pale,P.ink,308);tear(c,-4,-17,54,32,P.pink,P.ink,309);for(const xx of [-47,47])line(c,xx,20,xx,29,P.ink,3,304+xx);
  }else if(id==='forest-decor'){
    tear(c,-20,-3,39,29,P.button,P.ink,310);line(c,0,0,0,-60,P.ink,2,311);
    for(let i=0;i<5;i++)blob(c,(i%2?1:-1)*13,-16-i*10,18,9,i%2?P.mint:'#a3b981',P.ink,312+i,'oval',1.5);
    tear(c,23,9,22,19,'#e8c99c',P.ink,318);line(c,34,8,34,-19,P.ink,1.5,319);blob(c,34,-15,9,14,P.mint,P.ink,320);
  }else if(id==='forest-lamp'){
    line(c,0,24,0,-65,P.ink,3,321);blob(c,0,25,23,5,P.button,P.ink,322);blob(c,0,-55,25,24,P.gold,P.ink,323,'oval',1.8);blob(c,10,-62,20,21,'#f3e8c7',null,324,'oval',0);star(c,-8,-51,5,P.pale,P.ink,325);
  }else if(id==='forest-major'){
    blob(c,0,-4,54,34,P.mint,P.ink,330,'pear',2);blob(c,0,8,42,17,'#b4d9bc',P.ink,331,'oval',1.7);tear(c,-18,-27,37,25,P.pink,P.ink,332);line(c,-19,16,21,16,P.soft,1,333);
  }else if(id==='cat-bed'){
    polygon(c,[[-48,-18],[-45,-49],[-22,-31],[22,-31],[45,-49],[48,-18]],P.mint,340);blob(c,0,-1,56,34,P.mint,P.ink,346,'oval',2);blob(c,0,7,41,19,P.pale,P.ink,347,'oval',2);tear(c,-26,-6,38,18,P.pink,P.ink,348);for(const xx of [-30,30])line(c,xx,-10,xx+(xx<0?-13:13),-15,P.ink,1.3,349+xx);
  }else if(id==='cat-decor'){
    blob(c,0,26,43,7,P.button,P.ink,350);for(const xx of [-23,23])line(c,xx,23,xx,-65,P.button,7,351+xx);
    for(let i=0;i<3;i++){const xx=i%2?9:-6,yy=9-i*30;tear(c,xx-27,yy-21,54,25,i%2?P.mint:'#ddc3a0',P.ink,360+i);blob(c,xx,yy-6,11,9,P.ink,P.ink,364+i,'oval',1);line(c,xx-27,yy-22,xx+27,yy-22,P.soft,1,368+i);}
  }else if(id==='cat-lamp'){
    line(c,0,25,0,-37,P.ink,2.7,370);blob(c,0,27,26,5,'#8caf9b',P.ink,371);
    polygon(c,[[-29,-39],[-29,-72],[-12,-58],[12,-58],[29,-72],[29,-39]],P.pink,372);line(c,-22,-44,-22,-60,P.mint,4,379);line(c,-22,-60,-9,-49,P.mint,4,380);line(c,9,-49,22,-60,P.mint,4,381);line(c,22,-60,22,-44,P.mint,4,382);
  }else if(id==='cat-major'){
    tear(c,-52,-71,104,96,'#b2cdb5',P.ink,390);tear(c,-45,-64,90,39,'#4f675f',P.ink,391);line(c,0,-62,0,-27,P.mint,1,392);star(c,-23,-44,10,P.pink,P.pale,393);star(c,23,-44,10,P.gold,P.pale,394);tear(c,-56,-22,112,20,P.gold,P.ink,395);
    for(const xx of [-27,27]){line(c,xx,-10,xx,-23,P.ink,2,396+xx);blob(c,xx,-24,4,4,P.red,P.ink,397+xx);blob(c,xx+13,-12,3,3,P.pink,P.ink,398+xx);}txt(c,'双 人 摸 鱼',0,12,10,P.ink,0,399,'center');
  }else if(id==='mansion-bed'){
    tear(c,-57,-32,114,58,'#c77788',P.ink,1001);crown(c,0,-42,.9);tear(c,-52,-11,104,34,'#e7a2ad',P.ink,1002);for(const xx of [-33,13])tear(c,xx,-20,25,19,P.pale,P.ink,1003+xx);line(c,-48,24,-50,32,'#ba984a',4,1004);line(c,48,24,50,32,'#ba984a',4,1005);
  }else if(id==='mansion-decor'){
    tear(c,-38,-72,76,100,'#d5b66c',P.ink,1010);tear(c,-31,-66,62,72,'#f1e4c6',P.ink,1011);drawMergePig(c,3,0,-33,18,0,1012);line(c,-29,-61,25,0,'#fff8e7',2,1013);tear(c,-26,13,52,10,P.pale,P.ink,1014);txt(c,'招 财',0,18,10,P.ink,0,1015,'center');
  }else if(id==='mansion-lamp'){
    line(c,0,-84,0,-54,'#b49651',2,1020);blob(c,0,-42,44,8,P.gold,P.ink,1021);for(let i=0;i<5;i++){const xx=(i-2)*17,yy=-13+Math.abs(i-2)*-7;line(c,xx,-40,xx,yy,'#ba984a',1.2,1022+i);polygon(c,[[xx,yy-5],[xx+6,yy+3],[xx,yy+13],[xx-6,yy+3]],i%2?P.pale:P.mint,1030+i*4);}star(c,0,-59,8,P.gold,P.ink,1051);
  }else if(id==='mansion-major'){
    tear(c,-58,-17,116,44,'#e7d0a2',P.ink,1060);tear(c,-64,-25,128,13,P.pale,P.ink,1061);line(c,-55,20,55,20,'#bb944a',2,1062);tear(c,-48,-73,96,12,P.gold,P.ink,1063);
    for(let i=0;i<3;i++){const xx=-31+i*31;tear(c,xx-10,-55,20,29,i===1?P.mint:P.pink,P.ink,1070+i);line(c,xx+3,-51,xx+7,-67,P.ink,1.5,1074+i);for(let j=0;j<3;j++)blob(c,xx-5+j*5,-31,1.6,1.6,P.ink,null,1078+j,'oval',0);}txt(c,'奶 茶 自 由',0,5,12,P.ink,0,1085,'center');
  }
  c.restore();
}

function banana(c,x,y,s=1){
  c.save();c.translate(x,y);c.scale(s,s);c.beginPath();c.moveTo(-24,-17);c.bezierCurveTo(-20,23,23,33,30,-12);c.bezierCurveTo(12,9,-4,8,-24,-17);c.closePath();c.fillStyle=P.gold;c.fill();c.strokeStyle=P.ink;c.lineWidth=2;c.stroke();line(c,-25,-19,-21,-24,P.ink,4,1800);c.restore();
}
function steam(c,x,y){for(let i=-1;i<=1;i++){line(c,x+i*13,y,x+i*13-4,y-13,P.soft,1,1810+i);line(c,x+i*13-4,y-13,x+i*13+2,y-25,P.soft,1,1820+i);}}
function drawAbstractFurniture(c,theme,slot){
  const box=(x,y,w,h,col=P.pale)=>tear(c,x,y,w,h,col,P.ink,1900+x+y);
  const label=(s,x,y,size=11,col=P.ink)=>txt(c,s,x,y,size,col,0,1901+x+y,'center');
  if(theme==='cyber'){
    if(slot==='bed'){
      box(-54,-8,108,24,'#afbdac');for(const x of [-43,43]){line(c,x-8,16,x+9,33,P.ink,3,1910+x);line(c,x+8,16,x-9,33,P.ink,3,1911+x);}
      box(-45,-16,35,17,P.pale);blob(c,12,-8,26,10,P.ink,P.ink,1912);label('午休勿扰',12,-8,9,P.pale);
    }else if(slot==='decor'){
      box(-27,11,54,17,P.button);box(-21,-42,42,53,P.gold);blob(c,0,-45,27,17,P.button,P.ink,1920);line(c,-13,-47,13,-43,P.ink,2,1921);line(c,19,-51,36,-72,P.ink,3,1922);blob(c,36,-74,7,5,P.button,P.ink,1923);label('功德+1',0,-15,11);
    }else if(slot==='lamp'){
      line(c,0,23,0,-20,P.ink,3,1930);blob(c,0,24,25,5,P.button,P.ink,1931);banana(c,0,-42,1.1);for(const x of [-40,40])line(c,x,-45,x*1.15,-51,P.gold,3,1932+x);label('禁止蕉绿',0,10,10);
    }else if(slot==='major'){
      box(-60,-12,120,17,P.button);for(const x of [-47,47])line(c,x,5,x,31,P.ink,4,1940+x);
      for(const x of [-39,0,39]){box(x-18,-65,36,43,P.mint);box(x-14,-61,28,30,'#677e72');label('摸鱼中',x,-46,8,P.pale);line(c,x,-22,x,-13,P.ink,2,1941+x);}
      box(-18,-8,36,9,P.pale);blob(c,0,21,19,7,P.pink,P.ink,1942);
    }
  }else if(theme==='bath'){
    if(slot==='bed'){
      box(-56,-10,112,42,P.button);box(-58,-21,116,38,P.red);box(-48,-29,33,16,P.pale);
      for(let i=0;i<8;i++){const x=-39+(i%4)*26,y=-8+Math.floor(i/4)*17;for(let j=0;j<5;j++)blob(c,x+Math.cos(j*1.26)*5,y+Math.sin(j*1.26)*5,4,3,P.pink,null,1950+i*5+j,'oval',0);blob(c,x,y,2,2,P.gold,null,1999+i,'oval',0);}
    }else if(slot==='decor'){
      box(-23,-55,46,78,P.red);box(-25,-63,50,13,P.button);blob(c,0,-55,21,7,P.pale,P.ink,2000);blob(c,30,-17,10,27,null,P.ink,2001);for(const x of [-10,2,11])blob(c,x,-55,3,2,P.red,null,2002+x);steam(c,0,-69);label('枸杞续命',0,-17,10,P.gold);
    }else if(slot==='lamp'){
      line(c,0,-84,0,-63,P.ink,3,2010);box(-38,-63,76,76,P.pale);for(const x of [-19,19])for(const y of [-43,-7]){blob(c,x,y,14,14,P.gold,P.ink,2011+x+y);blob(c,x-4,y-4,4,4,P.pale,null,2012+x+y);}
    }else if(slot==='major'){
      blob(c,0,0,56,32,P.button,P.ink,2020);for(let x=-40;x<50;x+=17)line(c,x,-7,x,24,P.soft,1,2021+x);
      blob(c,0,-20,56,17,P.pale,P.ink,2022);for(let i=0;i<6;i++)blob(c,-35+i*14,-22-(i%2)*5,9,7,'#d9ece4',P.soft,2030+i,'oval',1);
      blob(c,19,-31,13,10,P.gold,P.ink,2040);blob(c,26,-44,8,9,P.gold,P.ink,2041);blob(c,34,-43,5,2,P.red,null,2042);blob(c,28,-46,1.5,1.5,P.ink,null,2043);steam(c,-12,-43);
    }
  }else if(theme==='abstract'){
    if(slot==='bed'){
      blob(c,0,24,40,4,'#bfb3d3',null,2050);blob(c,0,-3,57,17,P.mint,P.ink,2051);blob(c,0,-24,36,26,P.pale,P.ink,2052);box(-23,-27,46,14,P.pink);for(const x of [-37,0,37])blob(c,x,1,5,4,P.gold,P.ink,2053+x);line(c,-18,18,-22,25,P.soft,1,2054);line(c,18,18,22,25,P.soft,1,2055);
    }else if(slot==='decor'){
      box(-29,15,58,13,P.mint);banana(c,0,-15,1.25);box(-22,-21,18,11,P.ink);box(2,-21,18,11,P.ink);line(c,-4,-17,2,-17,P.ink,2,2060);line(c,-18,-20,-13,-15,P.pale,1,2061);label('蕉个朋友',0,22,10);
    }else if(slot==='lamp'){
      line(c,0,-86,0,-61,P.ink,2,2070);blob(c,0,-31,32,32,'#bdb4d4',P.ink,2071);
      for(let row=0;row<4;row++)for(let col=0;col<4;col++)box(-21+col*12,-53+row*12,10,10,[P.pink,P.gold,P.mint,P.pale][(row+col)%4]);
      for(const x of [-47,47])star(c,x,-24,8,P.gold,P.ink,2072+x);
    }else if(slot==='major'){
      box(-50,-54,100,77,P.mint);box(-39,-44,78,30,P.ink);label('暴富进行中',0,-29,11,P.gold);box(-32,-5,64,12,P.button);
      for(let i=0;i<3;i++){box(-22+i*6,7+i*6,47,20,P.gold);label('50',2+i*6,17+i*6,9);}
      line(c,-33,-54,-33,-70,P.ink,2,2080);star(c,-33,-76,8,P.gold,P.ink,2081);label('星际印钞',0,-65,11);
    }
  }
}

export function drawRoomShell(c,model,options={}){
  if(options.title){
    const equipped=model?.state?.home?.equipped||{},floorY=options.floorY;
    drawCozyRoom(c,{...options,
      wallPaint:equipped.wall?()=>drawWall(c,equipped.wall.split('-')[0],-3,-3,366,floorY+3):null,
      floorPaint:equipped.floor?()=>drawFloor(c,equipped.floor.split('-')[0],-3,floorY,366,options.height-floorY+3):null});
    const places={bed:[69,floorY+28,.78],decor:[292,floorY-10,.65],lamp:equipped.lamp==='mansion-lamp'?[61,floorY-60,.8]:[42,floorY-8,.8],major:[285,floorY+32,.8]};
    for(const slot of ['lamp','decor','bed','major'])if(equipped[slot])drawFurniture(c,equipped[slot],...places[slot]);
    return;
  }
  doodle.frame(0);const h=model.state.home;
  c.fillStyle=P.paper;c.fillRect(0,0,360,450);
  // Broad back wall and two narrow side walls open onto a spacious floor.
  polygon(c,[[7,12],[25,25],[25,187],[7,437]],'#e5d6b6',1100);
  polygon(c,[[335,25],[353,12],[353,437],[335,187]],'#dfceb0',1110);
  drawWall(c,h.equipped.wall?.split('-')[0],25,25,310,162);
  drawFloor(c,h.equipped.floor?.split('-')[0],25,187,310,250);
  if(!model.setProgress('forest').complete)for(const [x,y] of [[43,58],[305,61],[100,173]]){line(c,x,y,x+6,y+11,P.soft,1,1120+x);line(c,x+6,y+11,x+2,y+22,P.soft,1,1121+x);}
  // Window scenery and frame are stable even while the residents stroll.
  tear(c,128,59,106,111,P.pale,P.ink,1140);tear(c,135,66,92,97,'#d6e6d8',P.ink,1141);
  blob(c,208,84,10,10,P.gold,null,1142,'oval',0);blob(c,157,88,17,6,P.pale,null,1143,'oval',0);
  polygon(c,[[136,143],[159,117],[186,142],[209,124],[226,148],[226,162],[136,162]],'#a2bea2',1144);
  line(c,181,61,181,169,P.ink,2,1152);line(c,130,116,232,116,P.ink,2,1153);tear(c,122,168,119,7,P.button,P.ink,1154);
  if(!h.equipped.bed){tear(c,31,244,111,36,P.button,P.ink,1160);line(c,85,247,85,278,P.pale,4,1161);txt(c,'易碎 勿压',85,263,12,P.ink,-.04,1162,'center');}
  const places={bed:[86,254,.94],decor:[293,167,.77],lamp:h.equipped.lamp==='mansion-lamp'?[58,107,.83]:[58,201,.83],major:[264,265,.95]};
  for(const slot of ['lamp','decor','bed','major'])if(h.equipped[slot])drawFurniture(c,h.equipped[slot],...places[slot]);
}
