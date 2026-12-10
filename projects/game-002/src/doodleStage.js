// The drawing primitives and pig silhouette below are the original Concept A Canvas strokes.
import { THEMES, weaponTierFor, environmentFor } from './config.js';
import { W, H, WORLD_W, CAMERA_MAX, depthScale, spot, coverScale, coverBounds, sizeOf, pigLift, PanoramaCamera } from './panorama.js';
const TAU=Math.PI*2;
const palettes={a:{paper:'#f6eedb',ink:'#2b2420',soft:'#9c8266',pink:'#f295a8',gold:'#f4cd58',mint:'#8ecfc0',red:'#d85b55',floor:'#e5d8bd',pale:'#fff8e7',button:'#c8a77a'}};
let boil=0;
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const rand=(n)=>{let x=Math.sin(n*127.1+78.233)*43758.5453;return x-Math.floor(x)};
    const jit=(id,amp=1)=>((rand(id*17+boil*89)-.5)*2*amp);
    const rgba=(hex,a)=>{let h=hex.slice(1);return `rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${a})`};
    function pathLine(c,x1,y1,x2,y2,seed=1,amp=1.6){c.beginPath();for(let k=0;k<=6;k++){let t=k/6,x=x1+(x2-x1)*t+(k===0||k===6?0:jit(seed+k,amp)),y=y1+(y2-y1)*t+(k===0||k===6?0:jit(seed+20+k,amp));k?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
    function wobblyLine(c,x1,y1,x2,y2,color,width=2,seed=1,amp=1.6){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';pathLine(c,x1,y1,x2,y2,seed,amp)}
    function shape(c,x,y,rx,ry,seed=1,kind='oval'){c.beginPath();let n=24;for(let i=0;i<=n;i++){let a=TAU*i/n,co=Math.cos(a),si=Math.sin(a),pear=kind==='pear'?(1+.17*si):1,superX=kind==='squircle'?Math.sign(co)*Math.pow(Math.abs(co),.67):co,superY=kind==='squircle'?Math.sign(si)*Math.pow(Math.abs(si),.72):si,angular=kind==='spiky'?(1+.055*Math.sin(a*9+seed)):1;let f=1+.048*Math.sin(a*3+seed)+.028*Math.cos(a*7+seed*2),dx=jit(seed*31+i,kind==='spiky'?2.1:1.1),dy=jit(seed*17+i,1.2),px=x+superX*rx*f*pear*angular+dx,py=y+superY*ry*f*angular+dy;i?c.lineTo(px,py):c.moveTo(px,py)}c.closePath()}
    function offRegisterFill(c,x,y,rx,ry,color,seed,kind='oval',shift=4){c.save();c.translate(shift*(seed%2?1:-1),shift*(seed%3?-.55:.7));shape(c,x,y,rx,ry,seed,kind);c.fillStyle=color;c.fill();c.restore()}
    function wobblyBlob(c,x,y,rx,ry,fill,stroke,seed=1,kind='oval',width=3){if(fill)offRegisterFill(c,x,y,rx,ry,fill,seed,kind,3.5);shape(c,x,y,rx,ry,seed,kind);if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke()}}
    function crossHatch(c,x,y,w,h,color,seed=1,count=9){c.save();c.beginPath();c.rect(x,y,w,h);c.clip();for(let i=-h;i<w+h;i+=Math.max(5,w/count)){wobblyLine(c,x+i,y+h,x+i+h,y,color,.65,seed+i,1)}c.restore()}
    function crayonStipple(c,x,y,rx,ry,color,seed=1,count=65){c.save();shape(c,x,y,rx,ry,seed);c.clip();c.fillStyle=color;for(let i=0;i<count;i++){let px=x+(rand(seed*93+i*7)-.5)*rx*2,py=y+(rand(seed*31+i*11)-.5)*ry*2,r=.35+rand(seed+i*19)*1.8;c.globalAlpha=.12+rand(i+seed)*.26;c.fillRect(px,py,r*2,r*.8)}c.restore();}
    function paperGrain(p){let tile=typeof globalThis.wx?.createCanvas==='function'?globalThis.wx.createCanvas():globalThis.document?.createElement?.('canvas');if(!tile)throw new Error('A Canvas factory is required');tile.width=128;tile.height=128;let q=tile.getContext('2d');q.clearRect(0,0,128,128);for(let i=0;i<2000;i++){let x=rand(i*3+22)*128,y=rand(i*8+72)*128,light=rand(i*7+34)>.53;q.fillStyle=light?'rgba(255,255,255,.17)':'rgba(30,24,18,.045)';q.fillRect(x,y,.6+rand(i)*1.4,.5+rand(i+4)*1.3)}return tile}
    function txt(c,s,x,y,size,color,angle=0,seed=1,align='left',weight='900'){c.save();c.translate(x+jit(seed,.5),y+jit(seed+3,.5));c.rotate(angle+jit(seed+5,.008));c.fillStyle=color;c.font=`${weight} ${size}px "Kaiti","STKaiti","KaiTi","HanziPen SC","Comic Sans MS",cursive`;c.textAlign=align;c.textBaseline='middle';c.fillText(s,0,0);c.restore()}
    function coin(c,x,y,r,p,seed){wobblyBlob(c,x,y,r,r*.83,p.gold,p.ink,seed,'oval',2);wobblyBlob(c,x,y,r*.72,r*.56,null,p.ink,seed+5,'oval',.9);txt(c,'¥',x,y,Math.max(9,r*1.3),p.ink,-.12,seed,'center')}
    function star(c,x,y,r,color,ink,seed){c.save();c.beginPath();for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/5,rr=(i%2?r*.44:r)*(1+jit(seed+i,.05));let px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?c.lineTo(px,py):c.moveTo(px,py)}c.closePath();c.fillStyle=color;c.fill();c.lineWidth=2;c.strokeStyle=ink;c.stroke();c.restore()}
    function lightning(c,x,y,s,p,seed){let pts=[[-.1,-1],[-.55,.1],[-.04,-.03],[-.35,1],[.58,-.26],[.04,-.16],[.35,-1]];c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(x+a*s+jit(seed+i,1),y+b*s+jit(seed+i+11,1)):c.moveTo(x+a*s,y+b*s));c.closePath();c.fillStyle=p.gold;c.fill();c.strokeStyle=p.ink;c.lineWidth=2;c.stroke()}
    function spiral(c,x,y,r,p,seed){c.beginPath();for(let i=0;i<35;i++){let a=i*.33,rr=r*(1-i/38);let px=x+Math.cos(a)*rr+jit(seed+i,.35),py=y+Math.sin(a)*rr+jit(seed+i+41,.35);i?c.lineTo(px,py):c.moveTo(px,py)}c.strokeStyle=p.red;c.lineWidth=2.5;c.stroke()}
    function tear(c,x,y,w,h,fill,ink,seed){c.beginPath();for(let i=0;i<=8;i++){let px=x+w*i/8,py=y+jit(seed+i,2.1);i?c.lineTo(px,py):c.moveTo(px,py)}for(let i=1;i<=4;i++)c.lineTo(x+w+jit(seed+10+i,2.1),y+h*i/4);for(let i=7;i>=0;i--)c.lineTo(x+w*i/8,y+h+jit(seed+20+i,2.1));for(let i=3;i>=1;i--)c.lineTo(x+jit(seed+40+i,2.1),y+h*i/4);c.closePath();c.fillStyle=fill;c.fill();if(ink){c.strokeStyle=ink;c.lineWidth=1.8;c.stroke()}}
    function paintMark(c,x1,y1,x2,y2,color,width,seed){c.save();c.lineCap='butt';for(let i=-2;i<=2;i++)wobblyLine(c,x1,y1+i*2,x2,y2+i*2,rgba(color,.65),width/5,seed+i,2.5);c.restore()}
    function drawCrown(c,x,y,s,p,seed){c.save();c.translate(x,y);c.rotate(-.13);let pts=[[-.75,.45],[-.9,-.55],[-.3,-.18],[0,-.9],[.36,-.18],[.88,-.6],[.75,.48]];c.beginPath();pts.forEach(([px,py],i)=>i?c.lineTo(px*s+jit(seed+i,1),py*s+jit(seed+i+8,1)):c.moveTo(px*s,py*s));c.closePath();c.fillStyle=p.gold;c.fill();c.strokeStyle=p.ink;c.lineWidth=2.3;c.stroke();for(let i=-1;i<=1;i++)wobblyBlob(c,i*s*.5,-s*.36,s*.055,s*.07,p.red,null,seed+i+34,'oval',0);c.restore()}
    function drawPig(g,pig,t){let {c,p,style}=g;let x=pig.x,y=pig.y+pigBounceOffset(pig,t,pig.motionScale||1,pig.reducedMotion),s=pig.size,dir=pig.vx>=0?1:-1,type=pig.type,stroke=style==='d'?rgba(p.ink,.58):style==='b'?'#121716':p.ink,main=type==='freezer'?'#a9deef':type==='magnet'?'#e87768':type==='ghost'?'#e7e7ee':type==='boss'?'#f2cd8a':type==='baby'?p.pale:type==='gold'?p.gold:type==='crystal'?p.mint:type==='disguise'?'#cfb98d':type==='bomb'?(style==='b'?'#596d67':style==='d'?'#876f68':'#484542'):type==='runner'?(style==='b'?p.mint:style==='c'?'#dbe1e8':style==='d'?p.mint:p.pale):p.pink;
      c.save();c.translate(x,y);let squash=pig.impact>0?Math.cos((1-pig.impact/.22)*Math.PI/2):0;c.scale(dir*(1+squash*.27),1-squash*.3);let run=pig.resting?0:Math.sin(t*(type==='runner'||type==='disguise'?19:12)+pig.phase),leg=pig.legLength??(pig.resting?(pig.preview&&type==='runner'?23:7):type==='runner'?37:type==='baby'?15:25);
      if(!pig.preview)wobblyBlob(c,0,s*.45+leg,s*.93,s*.17,rgba(style==='b'?'#101313':p.soft,.18),null,62,'oval',0);
      // Legs come from behind the body, and alternate at different speeds.
      for(let i=-1;i<=1;i+=2){let bx=i*s*.31,ey=s*.45+leg,ex=bx+run*(i===-1?15:-15);wobblyLine(c,bx,s*.36,ex,ey,stroke,style==='d'?2.2:3.1,51+i,2);wobblyLine(c,ex,ey,ex+(i===1?12:-10),ey+2+Math.abs(run)*3,stroke,2.3,54+i,1.5)}
      if(type==='runner'){for(let i=0;i<3;i++)wobblyLine(c,-s*1.15-i*11,s*.18+i*5,-s*1.6-i*12,s*.2+i*5,style==='b'?p.mint:p.soft,1.7,77+i,1.6)}
      // A curl, rough ears and one deliberately uneven silhouette.
      wobblyLine(c,-s*.77,-s*.08,-s*1.08,-s*.32,stroke,2,68,2);spiral(c,-s*1.08,-s*.36,s*.2,{...p,red:stroke},69);
      wobblyBlob(c,-s*.38,-s*.76,s*.22,s*.38,main,stroke,70,'spiky',style==='d'?1.3:2.7);
      wobblyBlob(c,s*.42,-s*.74,s*.19,s*.35,main,stroke,71,'spiky',style==='d'?1.3:2.7);
      let shapeKind=style==='a'?'pear':style==='b'?'spiky':style==='d'?'squircle':'oval';
      wobblyBlob(c,0,0,s*(style==='d'?1.02:1),s*(style==='d'?.72:.76),main,stroke,72+g.idx,shapeKind,style==='d'?1.5:style==='a'?4.1:3.2);
      if(pig.flash>0){c.save();c.globalAlpha=pig.flash/.08*.62;shape(c,0,0,s,s*.76,72+g.idx,shapeKind);c.fillStyle='#fffdf0';c.fill();c.restore()}
      const cracks=Math.max(0,Math.ceil((pig.maxHp-pig.hp)/Math.max(1,pig.maxHp)*4));
      for(let i=0;i<cracks;i++){let xx=-s*.52+i*s*.23;wobblyLine(c,xx,-s*.48,xx+6,-s*.16,rgba(p.ink,.7),1.4,130+i);wobblyLine(c,xx+6,-s*.16,xx+2,s*.12,rgba(p.ink,.65),1.2,140+i)}
      if(style==='a'||style==='d')crayonStipple(c,0,0,s,s*.75,style==='a'?p.red:p.ink,76,style==='d'?120:78);
      if(style==='c'){shape(c,-2,-2,s*1.02,s*.74,73,'oval');c.strokeStyle=rgba(p.ink,.52);c.lineWidth=.8;c.stroke();shape(c,2,1,s*1.01,s*.73,74,'oval');c.stroke();crossHatch(c,-s*.74,s*.23,s*1.2,s*.34,rgba(p.ink,.29),53,18)}
      if(style==='b'){paintMark(c,-s*.65,-s*.42,s*.54,-s*.34,p.gold,3.4,87);for(let i=0;i<3;i++)wobblyLine(c,-s*.64+i*5,s*.39,-s*.5+i*7,s*.56,p.pink,2.2,88+i,1.3)}
      // Cheeks intentionally overrun the body line.
      if(style==='a'||style==='d'){wobblyBlob(c,-s*.61,s*.16,s*.24,s*.17,p.pink,null,79,'oval',0);wobblyBlob(c,s*.56,s*.17,s*.23,s*.16,p.pink,null,80,'oval',0)}
      if(style==='d'){wobblyBlob(c,-s*.6,s*.15,s*.25,s*.18,p.red,null,81,'oval',0);wobblyBlob(c,s*.6,s*.16,s*.25,s*.18,p.red,null,82,'oval',0)}
      // A crooked snout, and style-specific expressions.
      let snoutFill=style==='b'?p.gold:style==='c'?p.pale:style==='d'?'#efb3a1':'#f8b8af';
      wobblyBlob(c,s*.37,s*.06,s*.37,s*.25,snoutFill,stroke,83,'oval',style==='d'?1:2);
      wobblyBlob(c,s*.2,s*.055,s*.045,s*.065,stroke,null,84,'oval',0);wobblyBlob(c,s*.54,s*.014,s*.045,s*.06,stroke,null,85,'oval',0);
      if(style==='a'){if(pig.eyesClosed){wobblyLine(c,-s*.5,-s*.23,-s*.2,-s*.2,stroke,2,91);wobblyLine(c,-s*.2,-s*.2,-s*.1,-s*.27,stroke,1.5,92)}else if(pig.status==='stunned'){for(let i=0;i<2;i++){let ex=-s*.43+i*s*.47;wobblyLine(c,ex-4,-s*.25,ex+4,-s*.16,stroke,2.2,91+i);wobblyLine(c,ex+4,-s*.25,ex-4,-s*.16,stroke,2.2,94+i)}}else if(pig.fear>0||pig.air>0){wobblyBlob(c,-s*.32,-s*.23,s*.11,s*.13,p.pale,stroke,92,'oval',1.8);wobblyBlob(c,-s*.32,-s*.22,s*.045,s*.06,stroke,null,93,'oval',0);wobblyLine(c,-s*.52,-s*.43,-s*.16,-s*.48,stroke,2.4,94)}else{wobblyLine(c,-s*.43,-s*.27,-s*.18,-s*.25,stroke,2.8,91);wobblyBlob(c,-s*.32,-s*.18,s*.048,s*.07,stroke,null,92,'oval',0);wobblyLine(c,-s*.47,-s*.38,-s*.21,-s*.46,stroke,2.4,93)}}
      if(style==='b'){wobblyLine(c,-s*.56,-s*.41,-s*.14,-s*.31,stroke,5,91);wobblyBlob(c,-s*.32,-s*.16,s*.065,s*.07,stroke,null,92,'oval',0);paintMark(c,-s*.7,s*.37,-s*.25,s*.31,p.mint,2,91)}
      if(style==='c'){wobblyBlob(c,-s*.53,-s*.24,s*.19,s*.22,p.pale,p.ink,92,'oval',1.5);wobblyBlob(c,-s*.12,-s*.28,s*.17,s*.21,p.pale,p.ink,93,'oval',1.5);wobblyBlob(c,-s*.39,-s*.23,s*.052,s*.1,p.ink,null,94,'oval',0);wobblyBlob(c,-s*.26,-s*.26,s*.052,s*.1,p.ink,null,95,'oval',0);wobblyBlob(c,-s*.41,s*.28,s*.13,s*.16,p.red,p.ink,96,'oval',1);wobblyLine(c,-s*.89,-s*.13,-s*1.01,s*.08,p.ink,1.5,99)}
      if(style==='d'){wobblyBlob(c,-s*.41,-s*.19,s*.048,s*.075,p.ink,null,91,'oval',0);wobblyBlob(c,s*.06,-s*.18,s*.048,s*.075,p.ink,null,92,'oval',0);wobblyLine(c,-s*.11,s*.28,s*.02,s*.3,p.ink,1.4,93,.5)}
      if(type==='baby'){
        wobblyBlob(c,s*.4,s*.2,s*.25,s*.18,p.mint,p.ink,166,'oval',1.4);
        wobblyBlob(c,s*.4,s*.26,s*.13,s*.13,null,p.ink,167,'oval',1.5);
        if(!pig.resting)for(let i=0;i<2;i++)heart(c,(i?1:-1)*s*.8,-s*(1.35+Math.sin(t*3+i)*.18),s*.22,p.pink,168+i);
      }
      drawSpecialPig(c,pig,s,p,t);
      if(type==='gold'&&!pig.shield)drawCrown(c,-s*.06,-s*.9,s*.4,p,101);
      if(type==='bomb'){wobblyLine(c,-s*.1,-s*.78,s*.14,-s*1.17,stroke,3,102);star(c,s*.18,-s*1.23,7,p.red,p.ink,103)}
      if(type==='runner'){wobblyBlob(c,-s*.72,-s*.51,s*.05,s*.11,p.mint,null,105,'oval',0)}
      if(type==='disguise'){leafAt(c,-s*.14,-s*.78,8,108);wobblyBlob(c,-s*.46,-s*.17,s*.1,s*.12,p.pale,p.ink,109,'oval',1.6);wobblyBlob(c,-s*.46,-s*.15,s*.04,s*.06,p.ink,null,110)}
      if(pig.shield>0&&pig.status!=='hiding'){c.save();c.translate(-s*.08,-s*.88);c.rotate(-.12);c.scale(s/39,s/39);drawHelmet(c,pig.id||1);c.restore();}
      c.restore();
      let bubble=type==='runner'?'别砸我!':type==='bomb'?'救命!!':type==='gold'?'房租晚两天!':'诶?';let by=y-s-27;let bx=clamp(x,65,WORLD_W-65);if(!pig.quiet&&(type==='runner'||type==='gold'||type==='baby')){if(type==='baby')bubble='带我回家!';tear(c,bx-52,by-11,104,25,style==='b'?p.gold:style==='d'?p.pale:p.pale,style==='b'?null:rgba(p.ink,.45),106+pig.phase);txt(c,bubble,bx,by+2,type==='gold'?14:16,style==='b'?'#171b1a':style==='c'?p.red:p.ink,-.08,107,'center')}}
const P=palettes.a;
const previewTiles=new WeakMap();
function previewPig(c,type){
  drawPig({c,p:P,style:'a',idx:0},{type,x:0,y:0,size:32,phase:1,vx:1,
    hp:10,maxHp:10,resting:true,quiet:true,preview:true},0);
}

export function drawWeaponPreview(c,skinId='classic',unlocked=true,x=0,y=0,scale=1){
  const previousBoil=boil;boil=0;c.save();
  try{
    c.translate(x,y);c.scale(scale,scale);
    if(!unlocked)c.globalAlpha=.38;
    if(skinId==='slipper'){
      // Cute star magic wand (魔法仙女棒)
      c.rotate(-.24);
      wobblyLine(c,0,2,0,26,P.ink,6,570);wobblyLine(c,0,2,0,26,unlocked?'#f7c5d3':'#cfc3ac',3.2,571);
      wobblyBlob(c,-7,4,6,3.8,unlocked?P.pink:'#c4b8a4',P.ink,572,'oval',1.4);
      wobblyBlob(c,7,4,6,3.8,unlocked?P.pink:'#c4b8a4',P.ink,573,'oval',1.4);
      star(c,0,-10,16,unlocked?P.gold:'#d4cab6',P.ink,574);
      if(unlocked){star(c,-17,-20,4,P.pink,P.ink,575);star(c,18,-18,3.5,P.pale,P.ink,576);}
    }else if(skinId==='fish'){
      // Cute pearl milk tea hammer (珍珠奶茶锤)
      c.rotate(-.16);
      wobblyLine(c,2,-24,8,-11,P.ink,5.5,580);wobblyLine(c,2,-24,8,-11,unlocked?'#ef7d6e':'#bfb4a2',2.8,581);
      tear(c,-13,-12,26,28,unlocked?'#f3d5a5':'#cec5b6',P.ink,582);
      wobblyLine(c,-15,-12,15,-12,P.ink,3,583);
      wobblyBlob(c,0,-12,15,4,unlocked?'#fff9ec':'#dad2c4',P.ink,584,'oval',1.5);
      for(const [bx,by] of [[-7,11],[0,12],[7,11],[-4,6],[4,6]])wobblyBlob(c,bx,by,2.8,2.6,unlocked?'#543624':'#8f8576',null,585+bx,'oval',0);
      if(unlocked){wobblyBlob(c,-6,-2,2.5,1.8,P.pink,null,588);wobblyBlob(c,6,-2,2.5,1.8,P.pink,null,589);}
    }else if(skinId==='pan'){
      // Cute swirl lollipop (彩虹棒棒糖)
      c.rotate(-.22);
      wobblyLine(c,0,5,0,26,P.ink,5.5,590);wobblyLine(c,0,5,0,26,'#fff8ec',3,591);
      wobblyBlob(c,-6,9,5,3.2,unlocked?P.mint:'#c7beae',P.ink,592,'oval',1.2);
      wobblyBlob(c,6,9,5,3.2,unlocked?P.mint:'#c7beae',P.ink,593,'oval',1.2);
      wobblyBlob(c,0,-8,16,16,unlocked?'#f79cb2':'#cbc2b2',P.ink,594,'oval',2.2);
      c.beginPath();c.strokeStyle=unlocked?'#fff7e6':'#e5ded1';c.lineWidth=2.6;c.lineCap='round';
      for(let a=0;a<Math.PI*3.4;a+=.35){const r=1.8+a*1.15;const px=Math.cos(a)*r,py=-8+Math.sin(a)*r;if(a===0)c.moveTo(px,py);else c.lineTo(px,py);}
      c.stroke();
    }else if(skinId==='goldbrick'){
      // Cute gold bar with pink bow (暴富黄金砖)
      c.rotate(-.14);
      tear(c,-21,-12,42,27,unlocked?'#c49139':'#b4a892',P.ink,600);
      tear(c,-21,-12,38,21,unlocked?P.gold:'#cfc4af',P.ink,601);
      txt(c,'发财',-2,-1,12,P.ink,-.04,602,'center');
      wobblyBlob(c,-17,-14,5.5,3.5,unlocked?P.pink:'#c4b8a4',P.ink,604,'oval',1.3);
      wobblyBlob(c,-8,-15,5.5,3.5,unlocked?P.pink:'#c4b8a4',P.ink,605,'oval',1.3);
      if(unlocked)star(c,18,-15,5,P.pale,P.ink,603);
    }else{
      c.rotate(-.32);
      wobblyLine(c,0,2,14,27,P.ink,7,503);wobblyLine(c,0,2,14,27,'#b58e65',4,504);
      wobblyBlob(c,-2,-6,21,12,P.red,P.ink,502,'squircle',2.4);
      wobblyLine(c,-11,-9,6,-9,'#f7b8a8',1.6,505);
    }
  }finally{c.restore();boil=previousBoil;}
}

// One fixed contour for both states, independent of the stage's boiling-line clock.
// Cache per host: no DOM is needed in WeChat, and no canvases are allocated per frame.
export function drawPigPreview(c,type,unlocked,x=0,y=0,scale=1){
  const previousBoil=boil;boil=0;c.save();
  try{
    c.translate(x,y);c.scale(scale,scale);
    if(unlocked){previewPig(c,type);return;}
    const host=globalThis.wx?.createCanvas?globalThis.wx:globalThis.document?.createElement?globalThis.document:null;
    let tiles=host&&previewTiles.get(host);
    if(host&&!tiles){tiles=new Map();previewTiles.set(host,tiles);}
    let tile=tiles?.get(type);
    if(!tile){
      tile=host?.createCanvas?host.createCanvas():host?.createElement?host.createElement('canvas'):
        typeof globalThis.OffscreenCanvas==='function'?new globalThis.OffscreenCanvas(320,224):null;
      if(!tile)throw new Error('drawPigPreview needs a Canvas factory (wx, DOM or OffscreenCanvas)');
      tile.width=320;tile.height=224;const q=tile.getContext('2d');
      q.save();q.scale(2,2);q.translate(88,64);previewPig(q,type);q.restore();
      q.save();q.globalCompositeOperation='source-in';q.fillStyle='#877d70';q.fillRect(0,0,320,224);q.restore();
      tiles?.set(type,tile);
    }
    c.drawImage(tile,-88,-64,160,112);
    txt(c,'?',0,-2,30,'#fff9ec',-.07,511,'center');
  }finally{c.restore();boil=previousBoil;}
}

// The same floor poses drive drawing, pointer mapping and native hit targets.
export const TITLE_ART = Object.freeze({width:360,height:400});
// Kept for older art consumers; the title no longer draws a wheel.
export const TITLE_EARTH = Object.freeze({x:180,y:252,r:162});
export const TITLE_RUNNERS = Object.freeze([
  {kind:'pink',x:173,y:274,r:34}, {kind:'gold',x:272,y:260,r:36}, {kind:'hamster',x:81,y:284,r:28}
]);
export function titleRunnerPose(runner,time=0,reducedMotion=false,pokes={}){
  const age=time-(pokes[runner.kind]??-Infinity),active=age>=0&&age<1.1;
  const hop=!reducedMotion&&active?Math.sin(Math.min(1,age/.6)*Math.PI)*38:0;
  const bob=reducedMotion?0:Math.abs(Math.sin(time*9+runner.x))*3.5;
  return {...runner,y:runner.y-bob-hop,age:active?age:null};
}
// Room architecture grows vertically; residents and furniture retain their aspect ratio.
export function titleRoomLayout(width,height,dockTop=height){
  const scale=width/TITLE_ART.width;
  const floorY=Math.min(height*.49,dockTop-110*scale)/scale;
  return {scale,height:height/scale,floorY,castY:floorY-209};
}
const titleWindowScale=({floorY=209,windowTop=0})=>Math.max(.3,Math.min(.75,(floorY-windowTop-12)/111));
export function drawCozyRoom(c,{height=400,floorY=209,windowTop=0,wallPaint=null,floorPaint=null}={}){
  c.save();
  c.fillStyle='#fff1d6';c.fillRect(0,0,360,height);
  if(wallPaint)wallPaint();
  else{
    c.fillStyle='rgba(255,250,242,0.58)';
    for(let x=0;x<360;x+=28)c.fillRect(x,0,14,floorY);
  }
  c.fillStyle='#ddc6a2';c.fillRect(0,floorY,360,height-floorY);
  if(floorPaint)floorPaint();
  else for(let y=floorY+24,row=0;y<height;y+=32,row++){
    wobblyLine(c,0,y,360,y,'#b69d7a',.8,800+row);
    for(let x=30+(row%2)*54;x<360;x+=108)wobblyLine(c,x,y-32,x,y,'#b69d7a',.7,820+row+x);
  }
  // Cocoa skirting, cozy bunting flags, mini shelf, and curtained sunlit casement.
  wobblyLine(c,0,floorY,360,floorY,'#a9815c',5,850);
  wobblyLine(c,0,floorY-4,360,floorY-4,'#fffaf0',2,851);
  // Subtle pastel bunting across upper wall
  c.save();c.strokeStyle='#b89572';c.lineWidth=1.2;c.beginPath();c.moveTo(0,36);c.quadraticCurveTo(180,62,360,36);c.stroke();
  const flagColors=['#ffd0dc','#ffe596','#cde6c8'];
  for(let i=0;i<9;i++){
    const u=(i+.5)/9,fx=u*360,fy=36+Math.sin(u*Math.PI)*20;
    c.beginPath();c.moveTo(fx-9,fy);c.lineTo(fx+9,fy);c.lineTo(fx,fy+14);c.closePath();
    c.fillStyle=flagColors[i%3];c.fill();c.strokeStyle='#9c7b58';c.lineWidth=1;c.stroke();
  }
  c.restore();
  const windowScale=titleWindowScale({floorY,windowTop});
  // Left cozy wall shelf with tiny milk tea & mini golden coin jar
  const shelfY=floorY-58*windowScale;
  tear(c,22,shelfY,68,7,'#cba477','#8c6a4a',840);
  tear(c,34,shelfY-20,16,20,'#f5d5a6','#8c6a4a',841);wobblyLine(c,43,shelfY-28,45,shelfY-19,'#e8735b',2,842);
  wobblyBlob(c,69,shelfY-11,10,9,'#ffd666','#8c6a4a',843,'oval',1.4);
  c.save();c.translate(180,floorY-12-111*windowScale);c.scale(windowScale/.75,windowScale);c.translate(-180,0);
  const wy=0;
  tear(c,124,wy,112,108,'#fffaf0','#9c7b58',852);
  tear(c,132,wy+7,96,92,'#d6eef2','#9c7b58',853);
  wobblyBlob(c,209,wy+25,11,11,'#f4cd58',null,854);
  wobblyBlob(c,159,wy+31,18,5,'#fffdf6',null,855);
  wobblyBlob(c,174,wy+80,42,17,'#a2bea2',null,856);
  wobblyLine(c,180,wy+5,180,wy+101,'#9c7b58',2,857);
  wobblyLine(c,129,wy+53,232,wy+53,'#9c7b58',2,858);
  // Soft blush curtains framing left & right of window
  for(const side of [-1,1]){
    const cx=side<0?124:236;
    c.beginPath();c.moveTo(cx,wy);c.quadraticCurveTo(cx-side*20,wy+42,cx-side*4,wy+96);c.lineTo(cx,wy+102);c.closePath();
    c.fillStyle='#ffd8e2';c.fill();c.strokeStyle='#9c7b58';c.lineWidth=1.5;c.stroke();
  }
  tear(c,119,wy+103,123,8,'#cba477','#9c7b58',859);
  c.restore();
  wobblyBlob(c,185,floorY+81,112,35,'#c4d9be','#9c7b58',860,'oval',1.4);
  wobblyBlob(c,185,floorY+81,103,28,null,'#fffaf0',861,'oval',2);
  for(let i=0;i<9;i++)wobblyLine(c,106+i*19,floorY+105,104+i*19,floorY+112,'#fffaf0',2,862+i);
  // A starter plant is part of the house, even before the shop unlocks.
  tear(c,303,floorY-10,29,27,'#d59c7d','#9c7b58',880);
  wobblyLine(c,318,floorY-9,318,floorY-62,'#6d8057',2,881);
  for(let i=0;i<4;i++)wobblyBlob(c,318+(i%2?9:-9),floorY-25-i*11,12,6,'#a2bea2','#6d8057',882+i,'oval',1);
  c.restore();
}
function titleSunlight(c,t,{height=400,floorY=209,windowTop=0}={}){
  const ws=titleWindowScale({floorY,windowTop}),top=floorY-12-104*ws;
  c.save();c.fillStyle='rgba(255, 240, 185, 0.22)';
  for(const [start,width] of [[133,35],[184,39]]){
    const x=180+(start-180)*ws/.75,w=width*ws/.75;
    c.beginPath();c.moveTo(x,top);c.lineTo(x+w,top);
    c.lineTo(x+w+115,Math.min(height,floorY+170));c.lineTo(x+70,Math.min(height,floorY+170));c.closePath();c.fill();
  }
  for(let i=0;i<12;i++){
    const x=118+(i*47)%205+Math.sin(t*.35+i)*6,y=floorY-102+(i*29)%204+Math.sin(t*.5+i)*7;
    c.globalAlpha=.38+Math.sin(t*.7+i)*.16;
    if(i%4===0)star(c,x,y,2.5,'#fffaf0','#e4bd76',900+i);
    else wobblyBlob(c,x,y,1.5,1.5,'#fffaf0',null,900+i);
  }
  c.restore();
}
function titleCoinBurst(c,pose,reducedMotion){
  const age=reducedMotion?.35:pose.age;
  c.save();c.globalAlpha=reducedMotion?1:Math.min(1,(1.1-age)*4);
  for(let i=0;i<3;i++){
    const spread=i-1;
    // A short outward hop settles into two shrinking bounces alongside the runner.
    const lift=age<.6?Math.sin(age/.6*Math.PI)*20:Math.abs(Math.sin((age-.6)*Math.PI/.22))*Math.max(0,8*(1-(age-.6)/.5));
    const x=pose.x+spread*(22+age*17),y=pose.y+20-lift-(i===1?9:0);
    c.save();c.translate(x,y);c.rotate(reducedMotion?spread*.18:spread*age*3);
    coin(c,0,0,6+i%2,P,720+i);c.restore();
  }
  c.restore();
}
function titleRunner(c,pose,t){
  c.save();c.translate(pose.x,pose.y);
  if(pose.kind==='hamster'){
    drawHamster(c,{x:0,y:24,z:0},{run:Math.sin(t*11),eyesClosed:t%5>4.8});
  }else{
    // The shared pose owns the body bob; only drawPig's alternating legs animate here.
    const phase=pose.kind==='pink'?0:1.4;
    drawPig({c,p:P,style:'a',idx:0},{type:pose.kind,x:0,y:-Math.sin(t*5+phase)*2.5,
      size:pose.kind==='pink'?29:30,phase,vx:1,legLength:9,hp:10,maxHp:10,quiet:true,preview:true},t);
    wobblyBlob(c,-18,4,6,4,'#ed778f',null,730);
    if(pose.kind==='pink'&&pose.age===null){
      c.save();c.translate(28,-23);c.rotate(-.35);
      wobblyBlob(c,0,0,2.5,5,'#a8d9dd',P.ink,731,'pear',1);c.restore();
    }
  }
  c.restore();
}
function titleRunnerReaction(c,pose,reducedMotion){
  if(pose.age===null)return;
  const lift=reducedMotion?0:Math.sin(pose.age/1.1*Math.PI)*5;
  if(pose.kind==='hamster'){
    heart(c,pose.x-22,pose.y-31-lift,8,P.pink,740);
    star(c,pose.x+23,pose.y-25-lift,5,P.gold,P.ink,741);
  }else{
    star(c,pose.x+(pose.kind==='gold'?29:-31),Math.max(10,pose.y-22-lift),8,P.gold,P.ink,742);
    titleCoinBurst(c,pose,reducedMotion);
    if(pose.kind==='pink'){
      // Keep the speech pill to the left so it remains visible at the hop's apex.
      c.save();c.translate(pose.x-61,Math.max(14,pose.y-22));
      tear(c,-23,-11,46,22,'#fffdf6',P.ink,743);
      wobblyLine(c,20,9,29,16,P.ink,1,744,.3);
      txt(c,'哎哟!',0,0,13,P.ink,-.04,745,'center');c.restore();
    }
  }
}
// Injecting the room painter keeps homeArt -> doodleStage a one-way dependency.
// Legacy callers without a model/painter still get a complete furnished starter room.
export function drawTitleArt(c,time=0,reducedMotion=false,pokes={},width=300,model=null,roomDraw=null,layout={height:400,floorY:209,castY:0}){
  const t=reducedMotion?0:time,previousBoil=boil;boil=0;c.save();
  try{
    c.scale(width/TITLE_ART.width,width/TITLE_ART.width);
    if(roomDraw)roomDraw(c,model,{...layout,title:true});else drawCozyRoom(c,layout);
    titleSunlight(c,t,layout);
    boil=Math.floor(t*7);
    c.translate(0,layout.castY);
    const poses=TITLE_RUNNERS.map(r=>titleRunnerPose(r,time,reducedMotion,pokes));
    for(const runner of TITLE_RUNNERS)wobblyBlob(c,runner.x,runner.y+27,runner.r*.83,6,'rgba(92,53,34,0.14)',null,710+runner.x);
    for(const pose of [...poses].sort((a,b)=>a.y-b.y))titleRunner(c,pose,t);
    if(poses.every(p=>p.age===null)){
      heart(c,55,244+Math.sin(t*.8)*4,4,'#efb4b5',910);
      txt(c,'Zzz',300,211+Math.sin(t*.6)*3,11,'#9c7b58',-.08,911,'center');
    }
    for(const pose of poses)titleRunnerReaction(c,pose,reducedMotion);
  }finally{c.restore();boil=previousBoil;}
}

function drawSpecialPig(c,pig,s,p,t){
  const seed=(pig.id||pig.phase||1)*17;
  if(pig.type==='crystal'){
    // Three mint-glass shards give the fragile pig its own collectible contour.
    for(const [i,x] of [-.32,0,.32].entries()){
      const top=-s*(i===1?1.58:1.3),bottom=-s*.72;
      c.beginPath();c.moveTo(x*s,top);c.lineTo((x+.15)*s,(top+bottom)/2);
      c.lineTo(x*s,bottom);c.lineTo((x-.15)*s,(top+bottom)/2);c.closePath();
      c.fillStyle=p.mint;c.fill();c.strokeStyle=p.ink;c.lineWidth=1.5;c.stroke();
      wobblyLine(c,x*s,top+3,x*s,bottom-2,p.pale,1.5,seed+i,.4);
    }
  }
  if(pig.type==='freezer'){
    tear(c,-s*.48,-s*1.42,s*.94,s*.56,'#c7eff7',p.ink,seed);
    wobblyLine(c,-s*.35,-s*1.3,s*.23,-s*1.1,p.pale,4,seed+1);
    for(const [x,y] of [[-s*1.15,-s*.76],[s*.9,-s*.91]])for(let i=0;i<3;i++){
      const a=i*Math.PI/3;wobblyLine(c,x-Math.cos(a)*7,y-Math.sin(a)*7,x+Math.cos(a)*7,y+Math.sin(a)*7,'#5b9ebb',1.5,seed+i+2);
    }
  }
  if(pig.type==='magnet'){
    tear(c,-s*.8,-s*1.07,s*1.6,s*.22,p.ink,p.ink,seed);
    tear(c,-s*.4,-s*1.5,s*.8,s*.5,p.red,p.ink,seed+1);
    txt(c,'财',0,-s*1.22,s*.34,p.gold,0,seed+2,'center');
    wobblyBlob(c,-s*.1,s*.4,s*.5,s*.19,p.gold,p.ink,seed+3,'pear',1.6);
    wobblyBlob(c,-s*.1,s*.27,s*.2,s*.13,p.gold,p.ink,seed+4,'oval',1);
    for(const side of [-1,1])star(c,side*s*.72,-s*1.03,5,p.gold,p.ink,seed+5+side);
  }
  if(pig.type==='ghost'){
    // A crooked bedsheet hem, with face holes and the pig's pink nose peeking out.
    c.save();c.globalAlpha*=.82;c.beginPath();c.moveTo(-s*.95,s*.55);
    c.bezierCurveTo(-s*1.12,-s*1.35,s*.97,-s*1.35,s*.98,s*.55);
    for(let i=5;i>=0;i--)c.lineTo(-s*.95+i*s*.38,s*(i%2?.76:.5));
    c.closePath();c.fillStyle=p.pale;c.fill();c.strokeStyle=p.ink;c.lineWidth=2.5;c.stroke();c.restore();
    for(const x of [-s*.35,s*.13])wobblyBlob(c,x,-s*.23,s*.1,s*.14,p.ink,null,seed+x);
    wobblyBlob(c,s*.1,s*.19,s*.25,s*.17,p.pink,p.ink,seed+7,'oval',1.2);
    for(const x of [0,s*.18])wobblyBlob(c,x,s*.19,s*.03,s*.05,p.ink,null,seed+8+x);
  }
  if(pig.type==='boss'){
    drawCrown(c,0,-s*1.15,s*.7,p,seed);
    for(const x of [-s*.53,s*.03])tear(c,x,-s*.39,s*.4,s*.25,p.ink,p.ink,seed+x);
    wobblyLine(c,-s*.15,-s*.29,s*.08,-s*.29,p.ink,3,seed+1);
    wobblyLine(c,-s*.5,s*.43,s*.53,s*.42,p.gold,5,seed+2);
    coin(c,0,s*.53,s*.13,p,seed+3);
    for(let i=0;i<3;i++)star(c,(i-1)*s*.72,-s*.7+Math.sin(t*2+i)*4,4,p.gold,p.ink,seed+10+i);
  }
}

export function drawShinyHalo(c,x,y,size,t=0,seed=1){
  for(let i=0;i<5;i++){
    const angle=i*TAU/5+t*.5;
    star(c,x+Math.cos(angle)*size*1.4,y+Math.sin(angle)*size*1.15-5,3.5+Math.sin(t*3+i),P.gold,'#a17a29',seed+i);
  }
}
function drawHelmet(c,seed){
  for(const side of [-1,1])wobblyBlob(c,side*28,0,7,4,null,P.ink,seed+side,'oval',2);
  wobblyBlob(c,0,-5,28,17,'#a9b9c3',P.ink,seed,'squircle',2.6);
  wobblyBlob(c,0,7,32,5,'#d9e5e9',P.ink,seed+3,'oval',2);
  wobblyLine(c,-16,-13,8,-17,'#f4fbff',4,seed+6,.7);
  wobblyLine(c,15,-12,21,-4,'#738c9d',2,seed+7,.5);
}
function drawTrap(c,trap,t){
  const pt=spot(trap.x,trap.z),d=depthScale(trap.z),seed=trap.id*13;
  c.save();c.translate(pt.x,pt.y);c.scale(d,d);
  c.globalAlpha=clamp((trap.life-trap.age)/.45,0,1);
  c.save();c.setLineDash([5,5]);wobblyBlob(c,0,0,43,17,null,'#db4544',seed,'oval',2);c.restore();
  drawPan(c,seed);
  txt(c,'黑锅',0,13,12,'#b83537',-.05,seed+7,'center');
  const hop=Math.sin(t*8+seed)*3;
  txt(c,'! 别砸',0,-58+hop,19,'#d7383e',-.08,seed+8,'center');
  c.save();c.globalAlpha*=.35;c.setLineDash([3,5]);
  for(const side of [-1,1]){const x=side*22;wobblyLine(c,x,-42,x+Math.sin(t*3+side)*5,-77,P.soft,1.5,seed+10+side);}
  c.restore();c.restore();
}
function drawPan(c,seed){
  wobblyLine(c,23,-22,45,-40,P.ink,10,seed+1);wobblyLine(c,23,-23,44,-41,'#53504c',6,seed+2);
  wobblyBlob(c,0,-18,32,23,'#363532',P.ink,seed+3,'oval',3);
  wobblyBlob(c,0,-19,25,17,'#454441','#77736c',seed+4,'oval',1.3);
  for(const [a,b] of [[-1,1],[1,-1]]){wobblyLine(c,a*12,-30,b*12,-9,'#fff5e9',7,seed+5);wobblyLine(c,a*12,-30,b*12,-9,'#ed5a4f',4,seed+6);}
}
function drawCover(c,cover,t,hidden){
  const {x,y}=spot(cover.x,cover.z), seed=cover.id*43, k=cover.kind;
  const rustling=hidden&&Math.sin(t*2.4+seed)>.82;
  c.save();c.translate(x,y);c.scale(coverScale(cover),coverScale(cover));c.translate(0,-20);c.rotate(Math.sin(t*15+seed)*(cover.shake>0?.12:rustling?.045:.008));
  if(cover.sneak>0){const step=Math.sin(t*24+seed)*8;for(const side of [-1,1]){let sx=side*17;wobblyLine(c,sx,12,sx+step*side,31,P.ink,2.4,seed+side);wobblyLine(c,sx+step*side,31,sx+step*side+side*8,32,P.ink,2,seed+side+4)}}
  wobblyBlob(c,0,20,43,9,rgba(P.soft,.14),null,seed);
  const leaf=(xx,yy,rx,ry,col,ss)=>{wobblyBlob(c,xx,yy,rx,ry,col,P.ink,ss,'oval',2);wobblyLine(c,xx-rx*.4,yy,xx+rx*.5,yy-ry*.2,rgba(P.ink,.3),.8,ss+1)};
  if(['bush','fern','palm','cactus'].includes(k)){
    if(k==='palm'){wobblyLine(c,4,19,0,-59,P.ink,9,seed);wobblyLine(c,4,19,0,-59,'#b99465',6,seed+1);for(let i=0;i<5;i++)leaf(Math.sin(i*2.5)*26,-56+Math.cos(i*2.5)*11,25,8,i%2?P.mint:'#93b68d',seed+i)}
    else if(k==='cactus'){wobblyBlob(c,0,-3,17,33,P.mint,P.ink,seed,'pear',3);wobblyLine(c,-14,-6,-29,-14,P.ink,3,seed+1);wobblyLine(c,-29,-14,-31,-29,P.ink,3,seed+2);wobblyLine(c,15,3,28,-2,P.ink,3,seed+3);wobblyLine(c,28,-2,28,-18,P.ink,3,seed+4);tear(c,-23,18,46,10,P.button,P.ink,seed+5)}
    else for(let i=0;i<(k==='fern'?6:5);i++){let xx=(i-2.4)*16;leaf(xx,-13-Math.sin(i*1.9)*10,22,17,i%2?P.mint:'#83ad80',seed+i)}
  }else if(k==='hollow'){
    wobblyBlob(c,0,-11,43,47,'#b29972',P.ink,seed,'pear',3.2);
    wobblyBlob(c,3,3,23,29,'#756f52',P.ink,seed+1,'pear',2.3);
    wobblyBlob(c,3,8,16,19,'#514d39',null,seed+2);
    for(let i=0;i<6;i++)leaf(-34+i*13,-31-Math.sin(i)*8,12,7,i%2?P.mint:'#93b68d',seed+i+7);
    for(const xx of [-32,31])wobblyLine(c,xx,-13,xx+4,13,rgba(P.ink,.4),1.2,seed+xx);
  }else if(k==='boxes'){
    for(const [xx,yy,ww,hh] of [[-39,-21,78,45],[-29,-55,53,34],[2,-80,34,25]]){
      tear(c,xx,yy,ww,hh,P.button,P.ink,seed+yy);wobblyLine(c,xx+ww*.5,yy,xx+ww*.5,yy+hh,P.pale,5,seed+yy+1);tear(c,xx+7,yy+8,17,11,P.pale,rgba(P.ink,.5),seed+yy+2);
    }
  }else if(k==='shelf'){
    tear(c,-38,-80,76,104,P.button,P.ink,seed);
    for(let row=0;row<3;row++){for(let col=0;col<4;col++)tear(c,-31+col*17,-70+row*29,13,20,[P.red,P.mint,P.gold,P.pale][(row+col)%4],rgba(P.ink,.65),seed+row*4+col);wobblyLine(c,-37,-46+row*29,37,-46+row*29,P.ink,2,seed+row+20)}
    txt(c,'夜 宵',0,-89,13,P.red,-.04,seed+31,'center');
  }else if(k==='mushroom'){wobblyBlob(c,0,6,17,23,P.pale,P.ink,seed,'pear');wobblyBlob(c,0,-20,42,25,P.red,P.ink,seed+2,'oval',3);for(let i=0;i<4;i++)wobblyBlob(c,(i-1.5)*16,-23+(i%2)*7,5,4,P.pale,null,seed+i+3)}
  else if(k==='rock'||k==='shell'){wobblyBlob(c,0,3,42,24,k==='rock'?'#aab19c':'#efc8a7',P.ink,seed,'squircle',3);for(let i=0;i<4;i++)wobblyLine(c,-22+i*13,7,-12+i*13,-8,rgba(P.ink,.23),1,seed+i)}
  else if(k==='box'||k==='snacks'||k==='crate'||k==='basket'){tear(c,-39,-28,78,52,k==='crate'||k==='basket'?P.mint:P.button,P.ink,seed);wobblyLine(c,-37,-9,37,-7,P.ink,1.4,seed+1);wobblyLine(c,-4,-27,-4,22,P.ink,1.2,seed+2);if(k==='snacks')txt(c,'零食',0,4,13,P.ink,-.08,seed,'center');if(k==='crate'||k==='basket')for(let i=0;i<4;i++)wobblyLine(c,-31+i*17,-12,-31+i*17,18,P.ink,1.2,seed+i+5)}
  else if(k==='papers'){for(let i=0;i<4;i++){tear(c,-34+i*2,-8-i*9,70,16,P.pale,P.ink,seed+i);wobblyLine(c,-18,-4-i*9,17,-4-i*9,P.soft,1,seed+i+10)}}
  else if(k==='coffee'||k==='noodles'){wobblyBlob(c,0,-4,30,29,k==='coffee'?P.pale:P.gold,P.ink,seed,'squircle',3);wobblyLine(c,-27,-28,28,-29,P.ink,3,seed+1);txt(c,k==='coffee'?'咖啡':'泡面',0,0,15,P.ink,0,seed+2,'center');if(k==='coffee')wobblyBlob(c,35,-5,10,14,null,P.ink,seed+3)}
  else if(k==='monitor'){tear(c,-38,-59,76,66,P.pale,P.ink,seed);wobblyLine(c,-26,-24,25,-24,P.mint,3,seed+3);wobblyLine(c,0,15,0,26,P.ink,3,seed+4);wobblyLine(c,-19,27,18,27,P.ink,3,seed+5)}
  else if(k==='umbrella'){wobblyLine(c,0,19,0,-70,P.ink,3,seed);wobblyBlob(c,0,-67,49,25,P.pink,P.ink,seed+1,'oval',3);for(let i=-1;i<=1;i++)wobblyLine(c,0,-91,i*30,-48,P.pale,5,seed+i+3)}
  else if(k==='castle'){
    tear(c,-40,-27,80,51,P.button,P.ink,seed);
    for(let i=-1;i<=1;i++){const top=i===0?-87:-61,xx=i*28-11;tear(c,xx,top,23,70,P.button,P.ink,seed+i+3);for(let j=0;j<3;j++)tear(c,xx+j*9-1,top-7,7,10,P.button,P.ink,seed+i*7+j+10)}
    wobblyBlob(c,0,6,12,19,'#b5986e',P.ink,seed+30,'pear',1.8);wobblyLine(c,1,-89,1,-105,P.ink,1.4,seed+31);tear(c,2,-105,19,11,P.red,P.ink,seed+32);
  }
  else if(k==='ring'){wobblyBlob(c,0,-3,35,27,P.red,P.ink,seed);wobblyBlob(c,0,-3,19,14,P.floor,P.ink,seed+1);for(let i=-1;i<=1;i++)wobblyLine(c,i*22,-18,i*22+7,13,P.pale,5,seed+i+2)}
  else if(k==='coconuts'){for(let i=-1;i<=1;i++)wobblyBlob(c,i*24,5-(i%2)*8,18,18,P.button,P.ink,seed+i)}
  else if(k==='cat'){tear(c,-40,-24,80,48,P.button,P.ink,seed);wobblyBlob(c,0,-23,20,20,P.pale,P.ink,seed+1);wobblyBlob(c,-14,-41,8,9,P.pale,P.ink,seed+2,'spiky');wobblyBlob(c,14,-41,8,9,P.pale,P.ink,seed+3,'spiky');txt(c,'招财',0,1,12,P.red,0,seed+4,'center')}
  else drawChapterProp(c,k,seed,t);
  if(hidden){wobblyBlob(c,-10,-23,3,4,P.ink,null,seed+90);wobblyBlob(c,4,-22,3,4,P.ink,null,seed+91);wobblyLine(c,-16,-32,-11,-36,P.ink,1.3,seed+93);wobblyLine(c,1,-35,8,-32,P.ink,1.3,seed+94);if(Math.floor(t*1.7+seed)%5===0)wobblyBlob(c,21,-32,8,15,P.pink,P.ink,seed+95,'spiky',1.6)}
  if(cover.shake>0||rustling){for(let i=0;i<3;i++)wobblyLine(c,-36+i*36,-37,-42+i*43,-52,P.soft,2,seed+i+50)}
  c.restore();
}
// Every chapter prop uses the same off-register fill, ink and crayon primitives.
function drawChapterProp(c,k,seed,t){
  const line=(x,y,a,b,col=P.ink,w=2)=>wobblyLine(c,x,y,a,b,col,w,seed+x+y);
  const box=(x,y,w,h,col=P.pale)=>tear(c,x,y,w,h,col,P.ink,seed+x+y);
  const blob=(x,y,rx,ry,col=P.mint)=>wobblyBlob(c,x,y,rx,ry,col,P.ink,seed+x+y,'oval',2);
  const label=(str,x=0,y=0,col=P.ink)=>txt(c,str,x,y,12,col,-.03,seed,'center');
  const wheels=()=>{blob(-24,23,7,7,P.ink);blob(24,23,7,7,P.ink);};
  const canopy=(color=P.red)=>{box(-40,-30,80,49,P.button);for(const x of [-38,38])line(x,15,x,-72);box(-47,-77,94,22,color);for(let x=-37;x<43;x+=20)line(x,-76,x,-57,P.pale,5);};
  switch(k){
    case 'tub': blob(0,-1,44,27,P.button);blob(0,-19,44,13,P.pale);for(let x=-32;x<40;x+=16)line(x,-5,x,21,P.soft);line(-41,7,41,7,P.ink,3);break;
    case 'towel': box(-31,-56,62,75,P.pink);for(let y=-45;y<12;y+=13)line(-25,y,25,y,P.pale,3);for(let x=-28;x<32;x+=9)line(x,17,x,26);break;
    case 'duck': blob(0,2,38,23,P.gold);blob(20,-24,21,21,P.gold);blob(39,-20,12,5,P.red);blob(24,-30,3,3,P.ink);blob(-7,0,18,11,P.gold);break;
    case 'bed': box(-42,-21,84,30,P.mint);box(-38,-26,22,12,P.pale);for(const x of [-36,36])line(x,9,x,27,P.ink,4);label('搓背专座',8,-7);break;
    case 'basin': blob(0,1,40,25,P.pale);blob(0,-12,40,15,P.mint);line(-28,6,29,6,P.red,2);label('喜',0,15,P.red);break;
    case 'slipper': for(const x of [-20,20]){blob(x,-5,15,33,P.mint);blob(x,-18,14,12,P.gold);line(x-11,-11,x+11,-11);}break;
    case 'heater': box(-42,-52,84,68,P.pale);for(let x=-32;x<40;x+=13)box(x,-48,8,59,P.button);for(const x of [-30,30])line(x,16,x,25);break;
    case 'sign': box(-34,-64,68,72,P.pale);label('搓澡',0,-42,P.red);label('38',0,-14,P.red);for(const x of [-25,25])line(x,9,x,25);break;
    case 'mjtable': box(-43,-43,86,50,P.button);box(-47,-49,94,20,'#81ae8a');for(const x of [-34,34])line(x,7,x,27,P.ink,5);for(let i=0;i<5;i++)box(-31+i*13,-55,10,12,P.pale);break;
    case 'tile': box(-28,-66,56,86,P.pale);label('八',0,-44,P.red);label('萬',0,-10,P.red);line(22,-60,22,13,P.mint,3);break;
    case 'mug': box(-26,-44,52,63,P.pale);blob(34,-15,12,18,null);blob(0,-44,26,8,P.button);label('茶',0,-10,P.red);break;
    case 'seeds': blob(0,7,43,15,P.pale);for(let i=0;i<18;i++)blob(-30+(i*13)%62,-3-Math.floor(i/6)*7,3,7,i%2?P.button:P.ink);break;
    case 'fan': line(0,24,0,-26,P.mint,7);blob(0,24,30,6,P.mint);blob(0,-39,35,35,null);for(let i=0;i<3;i++){const a=i*TAU/3;blob(Math.cos(a)*16,-39+Math.sin(a)*16,16,9,P.mint);}blob(0,-39,6,6,P.gold);break;
    case 'catstatue': blob(0,0,30,25,P.pale);blob(0,-30,24,22,P.pale);for(const x of [-17,17])blob(x,-49,8,11,P.pale);blob(-30,-21,9,20,P.pale);label('招财',0,5,P.red);for(const x of [-9,9])line(x-3,-33,x+3,-33);break;
    case 'thermos': box(-20,-57,40,77,P.red);blob(0,-57,21,8,P.gold);blob(28,-20,11,25,null);box(-12,-70,24,12,P.button);label('福',0,-17,P.gold);break;
    case 'lantern': line(0,-80,0,-64);blob(0,-26,34,39,P.red);for(const x of [-17,0,17])line(x,-58,x,6,P.gold);for(const x of [-8,0,8])line(x,14,x,29,P.gold);label('胡',0,-27,P.gold);break;
    case 'dumbbell': line(-37,0,37,0,P.ink,9);for(const x of [-34,34]){box(x-9,-28,18,56,'#8d9e9a');box(x-17,-19,9,38,P.mint);}break;
    case 'treadmill': box(-44,0,88,20,'#8d9e9a');box(-34,2,63,9,P.ink);line(28,0,22,-64,P.ink,5);box(4,-76,43,20,P.mint);label('明天练',0,-24);break;
    case 'yogaball': blob(0,-12,39,39,P.pink);for(let y=-32;y<18;y+=13)line(-28,y,28,y,P.pale,1);break;
    case 'protein': box(-30,-56,60,75,P.pale);box(-33,-63,66,13,P.ink);box(-30,-30,60,30,P.mint);label('蛋白粉',0,-15);break;
    case 'scale': box(-33,-37,66,56,P.pale);box(-19,-28,38,18,P.mint);label('???',0,-19);for(const x of [-18,18])blob(x,6,8,4,P.pink);break;
    case 'rope': blob(0,-19,33,38,null);for(const x of [-29,29]){line(x,-32,x,-3,P.red,8);line(x,-32,x,-3,P.ink,1);}break;
    case 'rack': for(const x of [-35,35]){line(x,25,x,-65,P.ink,4);line(x-8,25,x+8,25);}line(-35,-62,35,-62,P.ink,4);box(-25,-60,49,50,P.pink);line(-18,-20,17,-20,P.pale,3);break;
    case 'jug': blob(0,-10,31,37,P.mint);box(-15,-56,30,15,P.gold);blob(35,-17,10,23,null);label('吨吨',0,-7);break;
    case 'sandbag': line(0,-90,0,-64,P.ink,4);blob(0,-20,26,48,P.red);for(let y=-50;y<14;y+=12)line(-4,y,4,y+7,P.pale);break;
    case 'pot': blob(0,0,44,28,P.ink);blob(0,-15,43,21,P.red);blob(-17,-15,20,15,P.pale);line(-1,-34,2,4,P.ink,3);for(const x of [-49,49])blob(x,-2,8,7,null);break;
    case 'beef': blob(0,10,44,15,P.pale);for(let i=0;i<8;i++){const x=-27+i%4*18,y=-4-Math.floor(i/4)*18;blob(x,y,11,12,P.pink);blob(x,y,5,7,P.pale);}break;
    case 'tripe': blob(0,10,44,15,P.pale);for(let i=0;i<6;i++){box(-31+i*11,-29+(i%2)*7,11,37,'#73716c');for(let j=0;j<3;j++)line(-29+i*11,-20+j*8,-24+i*11,-17+j*8,P.pale,1);}break;
    case 'sauce': blob(0,0,34,25,P.pale);blob(0,-14,34,13,P.button);for(let i=0;i<8;i++)blob(-22+i*6,-17+i%2*6,3,2,P.mint);break;
    case 'apron': box(-28,-46,56,65,P.red);line(-14,-46,-12,-67,P.pale,3);line(-12,-67,12,-67,P.pale,3);line(12,-67,14,-46,P.pale,3);box(-16,-11,32,22,P.pale);label('捞',0,-28,P.pale);break;
    case 'icejelly': blob(0,1,36,24,P.pale);blob(0,-12,37,13,'#c99a73');for(let i=0;i<7;i++)blob(-25+i*8,-11+i%2*5,4,3,i%2?P.red:P.gold);line(22,-18,30,-49,P.ink,3);break;
    case 'chopsticks': box(-23,-31,46,52,P.button);for(let x=-17;x<24;x+=8)line(x,-28,x+4,-73,P.ink,3);label('筷',0,2);break;
    case 'neon': box(-42,-60,84,70,P.red);box(-36,-54,72,58,P.pale);label('海底捞',0,-35,P.red);label('凌晨加菜',0,-13);break;
    case 'grill': canopy();box(-33,-13,66,20,'#73716a');for(let x=-26;x<30;x+=14){line(x,-36,x+9,-12,P.button,2);for(let y=-30;y<-16;y+=6)blob(x+4,y,5,3,P.red);}label('深夜烤串',0,-66,P.pale);break;
    case 'marketumbrella': line(0,23,0,-85);blob(0,-66,47,23,P.gold);for(const x of [-31,0,31])line(0,-87,x,-45,P.red,3);box(-32,4,64,12,P.button);break;
    case 'jellycart': box(-36,-39,72,56,P.mint);for(const x of [-21,3,23])blob(x,-40,10,6,P.pale);label('冰粉',0,-12);wheels();break;
    case 'ringstall': box(-38,-16,76,37,P.button);for(let i=0;i<5;i++){blob(-27+i*14,-24-(i%2)*12,6,9,[P.red,P.gold,P.mint][i%3]);blob(-28+i*13,6,8,4,null);}label('套圈',0,-52);break;
    case 'stewpot': blob(0,-4,35,28,'#9d8c79');blob(0,-25,36,12,P.red);for(const x of [-42,42])blob(x,-8,8,5,null);for(const x of [-15,0,15]){line(x,-33,x-4,-44,P.soft,1);line(x-4,-44,x+3,-52,P.soft,1);}break;
    case 'stool': box(-24,-18,48,12,P.red);for(const x of [-19,19]){line(x,-5,x*1.2,25,P.red,5);line(x,-5,x*1.2,25,P.ink,1);}line(-19,10,19,10);break;
    case 'beercrate': box(-32,-22,64,43,P.gold);for(const x of [-21,0,21]){box(x-5,-37,10,28,P.mint);line(x,-37,x,-45,P.ink,4);}for(let x=-24;x<30;x+=12)line(x,-13,x,14);break;
    case 'lanternpost': line(0,24,0,-66,P.ink,4);line(-24,-60,24,-60);for(const x of [-18,18]){line(x,-60,x,-48);blob(x,-31,14,20,P.red);line(x,-11,x,-2,P.gold,3);line(x,-45,x,-16,P.gold,1);}break;
    case 'menuboard': box(-30,-74,60,87,'#657268');for(let i=0;i<4;i++)line(-20,-52+i*15,21,-53+i*15,P.pale,2);line(-25,14,-33,27);line(25,14,33,27);label('夜市',0,-64,P.gold);break;
    case 'traindoor': box(-39,-86,78,110,'#bfd2ce');for(const x of [-33,4]){box(x,-76,29,48,'#81a9b1');line(x+10,-15,x+10,14);}line(0,-85,0,24);label('请先下后上',0,-94);break;
    case 'ticketmachine': box(-34,-86,68,109,P.mint);box(-25,-74,50,33,'#73959b');label('购票',0,-58,P.pale);box(-23,-29,19,12,P.gold);line(7,-20,25,-20,P.ink,4);box(-20,3,39,12,'#8b9289');break;
    case 'turnstile': box(-36,-32,72,55,'#afbdb2');box(-26,-40,21,11,P.mint);line(7,-12,39,-20,P.ink,5);line(7,-12,23,8,P.ink,5);label('→',-12,-12);break;
    case 'bench': box(-39,-41,78,28,P.button);box(-43,-4,86,10,P.button);for(const x of [-32,32])line(x,5,x,25,P.ink,4);for(let i=0;i<3;i++)line(-36,-34+i*8,37,-34+i*8,P.soft,1);break;
    case 'stationbin': box(-25,-40,50,64,'#8fa59d');blob(0,-42,28,8,P.mint);box(-17,-37,34,12,P.ink);label('回收',0,1);break;
    case 'backpack': blob(0,-7,25,30,P.pink);blob(0,4,16,15,P.red);line(-14,-33,-14,-43);line(-14,-43,14,-43);line(14,-43,14,-33);line(-31,-26,-31,9,P.soft,4);break;
    case 'briefcase': box(-29,-22,58,43,P.button);line(-12,-22,-12,-33);line(-12,-33,12,-33);line(12,-33,12,-22);line(-27,-1,27,-1);box(-5,-5,10,10,P.gold);break;
    case 'platformsign': line(0,25,0,-40,P.ink,4);box(-30,-68,60,33,P.mint);label('2号线 →',0,-52);line(-20,25,20,25);break;
    case 'routeboard': box(-40,-83,80,94,P.pale);line(-26,-64,25,-64,P.red,3);line(-26,-40,25,-40,'#5e9f9e',3);for(const x of [-23,0,23]){blob(x,-64,4,4,P.pale);blob(x,-40,4,4,P.pale);}label('下一站 暴富',0,-13);for(const x of [-29,29])line(x,11,x,25);break;
    case 'carousel': line(0,20,0,-82,P.gold,6);blob(0,-62,49,25,P.pink);for(const x of [-30,30]){line(x,-42,x,7);blob(x,0,12,7,P.pale);line(x-8,5,x-10,18);}star(c,0,-93,10,P.gold,P.ink,seed);break;
    case 'clawmachine': box(-39,-85,78,109,P.pink);box(-31,-77,62,65,'#c3ddd6');line(0,-76,0,-47);line(0,-47,-12,-35);line(0,-47,12,-35);for(const x of [-19,6,20])blob(x,-23,10,10,[P.gold,P.pink,P.mint][(x+19)%3]);box(-25,0,50,17,P.pale);label('抓好运',0,8);break;
    case 'popcorn': box(-33,-33,66,50,P.red);for(let i=0;i<9;i++)blob(-27+i%5*13,-40-Math.floor(i/5)*10,8,7,P.pale);label('爆米花',0,-7,P.pale);wheels();break;
    case 'balloonbooth': box(-32,-7,64,27,P.button);for(let i=0;i<4;i++){const x=-30+i*19;line(0,-6,x,-46);blob(x,-58-(i%2)*12,13,18,[P.red,P.mint,P.gold,P.pink][i]);}label('心愿气球',0,8);break;
    case 'basketball': box(-35,-69,70,91,P.mint);box(-29,-62,58,33,P.pale);blob(0,-28,15,5,P.red);for(const x of [-12,0,12])line(x,-25,x*.6,-10,P.soft,1);blob(0,7,12,12,P.button);line(-10,7,10,7);break;
    case 'gift': box(-26,-27,52,49,P.pink);box(-30,-34,60,12,P.gold);line(0,-33,0,20,P.red,5);blob(-11,-41,11,7,P.mint);blob(11,-41,11,7,P.mint);break;
    case 'teddy': blob(-18,-30,10,10,P.button);blob(18,-30,10,10,P.button);blob(0,1,28,27,P.button);blob(0,-19,23,22,P.button);blob(0,-10,12,8,P.pale);for(const x of [-8,8])blob(x,-24,2,3,P.ink);blob(0,-13,3,3,P.ink);break;
    case 'parksign': line(0,25,0,-63,P.button,6);box(-34,-59,68,22,P.pink);box(-27,-31,54,22,P.mint);label('摩天轮 →',0,-48);label('← 梦想',0,-20);break;
    case 'ticketbooth': canopy(P.mint);box(-26,-46,52,32,P.pale);label('快乐售票',0,-66);label('¥ 5',0,-30,P.red);break;
    case 'rocket': box(-22,-68,44,88,P.pale);c.beginPath();c.moveTo(-23,-68);c.lineTo(0,-104);c.lineTo(23,-68);c.closePath();c.fillStyle=P.red;c.fill();c.strokeStyle=P.ink;c.stroke();blob(0,-47,13,15,P.mint);for(const side of [-1,1]){line(side*22,-7,side*37,20,P.red,10);line(side*22,-7,side*37,20,P.ink,1);}label('自由号',0,-12);break;
    case 'moondome': blob(0,-16,45,44,'#d0dad7');box(-44,4,88,20,'#aab9ba');blob(0,1,17,25,P.mint);for(const x of [-27,27])blob(x,-27,10,12,P.pale);line(-39,-35,38,-35,P.soft,1);break;
    case 'rover': box(-34,-24,68,35,P.pale);box(-21,-46,36,24,P.mint);for(const x of [-28,28])blob(x,19,12,12,'#8c9394');line(20,-24,27,-66);blob(27,-68,5,5,P.gold);break;
    case 'radar': line(0,24,0,-40,P.ink,4);blob(0,-48,37,20,P.pale);line(-30,-56,18,-25);line(18,-25,33,-65);blob(33,-65,5,5,P.red);line(-24,24,24,24);break;
    case 'moonflag': blob(0,15,39,20,'#b9c3c4');line(0,7,0,-68);box(1,-68,38,27,P.red);star(c,13,-55,6,P.gold,P.ink,seed);break;
    case 'meteor': for(let i=0;i<3;i++){blob(-20+i*20,10-(i%2)*17,20,17,'#acb5b8');blob(-22+i*20,7-(i%2)*17,6,4,'#8c999c');}break;
    case 'spacebox': box(-31,-32,62,55,'#b7c9c8');for(const x of [-22,22])line(x,-30,x,21,P.gold,4);label('氧气',0,-7);break;
    case 'helmet': blob(0,-10,29,31,'#c9e4e0');blob(0,-10,20,22,P.pale);box(-24,15,48,11,'#99b3b7');line(-17,-26,-5,-32,P.pale,4);break;
    case 'solar': line(-17,24,-17,-31);line(17,24,17,-31);box(-42,-76,84,47,'#7394a4');for(const x of [-22,0,22])line(x,-75,x,-31,P.pale,1);line(-41,-52,40,-52,P.pale,1);break;
    case 'log': blob(0,-5,42,24,P.button);blob(29,-5,15,22,P.pale);blob(29,-5,8,13,null);break;
    case 'flowers': for(let i=0;i<5;i++){let x=-30+i*15;line(x,22,x,-18-i%2*12,'#74957b');blob(x,-19-i%2*12,12,9,i%2?P.pink:P.gold);}break;
    case 'vine': line(-30,23,-25,-80,P.button,9);for(let i=0;i<5;i++)blob(-25+(i%2?17:-12),-58+i*16,18,8,P.mint);line(-30,-64,32,-78,P.ink,2);break;
    case 'stapler': box(-25,-6,50,20,'#a7b1ae');box(-24,-22,49,13,P.red);break;
    case 'keyboard': box(-35,-12,70,30,P.pale);for(let i=0;i<18;i++)box(-30+i%6*10,-7+Math.floor(i/6)*8,6,4,P.mint);break;
    case 'files': for(let i=0;i<4;i++){box(-30+i*17,-39-i%2*7,15,62,[P.mint,P.pink,P.gold,P.pale][i]);label('档',-23+i*17,-10);}break;
    case 'chair': box(-30,-76,60,51,P.mint);box(-34,-6,68,14,P.mint);line(0,-26,0,-6);line(0,7,0,24);line(-29,25,29,25);break;
    case 'bucket': box(-21,-20,42,43,P.gold);blob(0,-22,23,7,P.pale);line(-21,-20,-12,-42);line(-12,-42,17,-40);line(17,-40,21,-20);break;
    case 'starfish': star(c,0,-3,33,P.pink,P.ink,seed);break;
    case 'cooler': box(-33,-29,66,51,P.mint);box(-37,-35,74,12,P.pale);line(-32,-12,32,-12);break;
    case 'surfboard': blob(0,-35,24,64,P.mint);line(-14,-79,15,16,P.red,4);break;
    case 'bottle': box(-11,-44,22,57,P.mint);box(-7,-57,14,15,P.gold);box(-12,-18,24,18,P.pale);break;
    case 'register': box(-32,-9,64,31,P.button);box(-24,-40,46,30,P.pale);label('¥888',0,-24);break;
    case 'fridge': box(-35,-86,70,109,P.mint);box(-27,-76,54,72,P.pale);for(let i=0;i<6;i++)box(-21+i%3*17,-66+Math.floor(i/3)*30,11,22,[P.pink,P.gold,P.mint][i%3]);label('冰 冰',0,12);break;
  }
}
// The ground follows the interactive world; the skyline moves at only 55%.
function drawBackdrop(c,theme,t,grain,cameraX,mars=false){
  c.fillStyle=(mars?'#e7b99a':({beach:'#edd8b0',jungle:'#e3dfc4',store:'#eee4d1',nightmarket:'#b5aca2',subway:'#d4e5df',carnival:'#efd2cb',bathhouse:'#dce8df',mahjong:'#c6d9b7',gym:'#e3dfd2',hotpot:'#efcfc0',moon:'#d4d7d4'})[theme])||P.paper;c.fillRect(0,0,W,H);
  c.save();c.translate(-cameraX,0);
  if(['bathhouse','mahjong','gym','hotpot'].includes(theme)){
    for(let y=100;y<H;y+=48)wobblyLine(c,0,y,WORLD_W,y,theme==='mahjong'?'#91b18a':'#c3b89f',1,2800+y,.4);
    for(let x=0;x<WORLD_W;x+=62)wobblyLine(c,x,95,x+40,H,'#b4bba4',.8,2900+x,.3);
  }else if(theme==='subway'){
    for(let y=100;y<H;y+=48)wobblyLine(c,0,y,WORLD_W,y,'#99b9b4',1,1700+y,.5);
    for(let x=-100;x<WORLD_W;x+=60)wobblyLine(c,x,90,x+130,H,'#99b9b4',1,1800+x,.5);
    for(let x=0;x<WORLD_W;x+=14)wobblyLine(c,x,138,x+7,157,P.gold,5,1900+x,.3);
  }else if(theme==='moon'){
    for(let i=0;i<18;i++){const x=rand(i+34)*WORLD_W,y=130+rand(i+74)*340;wobblyBlob(c,x,y,10+rand(i+29)*18,4+rand(i+51)*7,mars?'#d49371':'#bbc2c2',mars?'#b57252':'#9ca9aa',2000+i,'oval',1);}
  }else if(theme==='nightmarket'){
    for(let i=0;i<45;i++){const x=rand(i+23)*WORLD_W,y=115+rand(i+87)*350;wobblyLine(c,x,y,x+5,y+1,'#958d85',1,2100+i,.5);}
  }else if(theme==='carnival'){
    for(let y=122;y<H;y+=58)for(let x=0;x<WORLD_W;x+=66)wobblyBlob(c,x+(y%3)*9,y,24,9,null,'#d7b3ad',2200+x+y,'oval',.8);
  }else if(theme==='office'){
    for(let x=0;x<WORLD_W;x+=27)wobblyLine(c,x,88,x,H,'#ccd3c2',.65,800+x,.35);
    for(let y=105;y<H;y+=27)wobblyLine(c,0,y,WORLD_W,y,'#ccd3c2',.65,900+y,.35);
  }else if(theme==='store'){
    for(let y=90;y<H;y+=55)wobblyLine(c,0,y,WORLD_W,y,'#cbbda5',.7,800+y,.4);
    for(let x=-120;x<WORLD_W;x+=65)wobblyLine(c,x,90,x+140,H,'#cbbda5',.7,900+x,.4);
  }else{
    for(let i=0;i<24;i++){let x=12+rand(i+11)*626,y=110+rand(i+65)*340;wobblyLine(c,x,y,x+10,y-4,rgba(P.soft,.18),.9,400+i)}
    if(theme==='jungle'){
      c.beginPath();c.moveTo(530,92);c.bezierCurveTo(660,230,530,343,634,470);c.lineTo(650,470);c.lineTo(650,92);c.closePath();c.fillStyle='#bfd8ce';c.fill();
      wobblyLine(c,564,202,579,262,'#eef4d8',2,720);wobblyLine(c,574,350,605,411,'#eef4d8',2,721);
    }else for(const [x,y] of [[50,305],[345,207],[590,395]])star(c,x,y,7,'#d49d7a',rgba(P.ink,.4),x);
  }
  c.restore();
  c.save();c.translate(-cameraX*.55,0);
  if(theme==='jungle'){
    for(let layer=0;layer<2;layer++){
      c.beginPath();c.moveTo(-50,100);for(let x=-50;x<=WORLD_W+50;x+=20)c.lineTo(x,58+layer*18+Math.sin(x*.018+layer*2)*16+Math.cos(x*.032)*7);c.lineTo(WORLD_W+50,105);c.lineTo(-50,105);c.fillStyle=layer?'#bccaa4':'#d0d9b7';c.fill();
    }
    for(let i=0;i<10;i++){const x=i*76+8;wobblyLine(c,x,0,x+3,44,rgba(P.ink,.25),1.4,500+i);leafAt(c,x+3,41,13,600+i)}
  }else if(theme==='office'){
    for(let i=0;i<3;i++){const x=18+i*206;tear(c,x,-10,178,98,'#d6e5de',rgba(P.ink,.5),807+i);for(let j=0;j<3;j++)wobblyBlob(c,x+28+j*53,22+(j%2)*14,25,10,P.pale,null,830+j+i);wobblyLine(c,x+88,-5,x+88,87,P.soft,2,840+i);wobblyLine(c,x+2,59,x+175,59,P.soft,2,850+i)}
  }else if(theme==='beach'){
    c.fillStyle='#c0dedb';c.fillRect(0,0,WORLD_W,91);
    for(let row=0;row<4;row++){c.beginPath();for(let x=0;x<=WORLD_W;x+=9){const y=54+row*12+Math.sin(x*.028+t*.9+row)*4;x?c.lineTo(x,y):c.moveTo(x,y)}c.strokeStyle=row===3?P.pale:'#8fbfbf';c.lineWidth=row===3?3:1;c.stroke()}
    for(const x of [92,403,596]){wobblyLine(c,x,24,x,59,P.soft,1.4,x);c.beginPath();c.moveTo(x-2,24);c.lineTo(x-24,52);c.lineTo(x-2,52);c.closePath();c.fillStyle=P.pale;c.fill();wobblyLine(c,x-27,61,x+10,61,P.soft,1,x+1)}
  }else if(theme==='nightmarket'){
    c.fillStyle='#71686a';c.fillRect(0,0,WORLD_W,94);
    for(let i=0;i<13;i++){const x=i*54;wobblyLine(c,x,-3,x+54,12,P.ink,1.4,2300+i);const y=30+Math.sin(i*.6)*10;wobblyLine(c,x+26,5,x+26,y-12,P.gold,1,2310+i);wobblyBlob(c,x+26,y,15,19,i%2?P.gold:P.red,P.ink,2320+i,'oval',1.5);wobblyLine(c,x+26,y+18,x+26,y+26,P.gold,2,2340+i);}
  }else if(theme==='subway'){
    tear(c,0,6,WORLD_W,85,'#b4ccc8',P.ink,2400);
    for(let x=12;x<WORLD_W;x+=85){tear(c,x,35,66,40,'#7fa4ac',P.ink,2401+x);wobblyLine(c,x+32,36,x+32,74,P.pale,2,2402+x);}
    wobblyLine(c,25,21,599,21,P.red,3,2403);for(let x=36;x<620;x+=57)wobblyBlob(c,x,21,4,4,P.pale,P.ink,2404+x,'oval',1);txt(c,'早高峰 · 下一站好日子',321,8,12,P.ink,0,2405,'center');
  }else if(theme==='carnival'){
    const cx=424,cy=21,r=65;
    wobblyLine(c,cx,cy,cx-42,94,P.soft,3,2500);wobblyLine(c,cx,cy,cx+42,94,P.soft,3,2501);wobblyBlob(c,cx,cy,r,r,null,P.soft,2502,'oval',2);
    for(let i=0;i<10;i++){const a=i*TAU/10+t*.09,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;wobblyLine(c,cx,cy,x,y,P.soft,1,2503+i);tear(c,x-8,y,16,14,i%2?P.pink:P.mint,P.ink,2520+i);}
    for(let i=0;i<16;i++){const x=i*44,y=13+Math.sin(i*.5)*12;wobblyLine(c,x,y,x+44,13+Math.sin((i+1)*.5)*12,P.ink,1,2540+i);c.beginPath();c.moveTo(x,y);c.lineTo(x+15,y+23);c.lineTo(x+29,y+1);c.closePath();c.fillStyle=[P.red,P.gold,P.mint][i%3];c.fill();c.stroke();}
  }else if(['bathhouse','mahjong','gym','hotpot'].includes(theme)){
    tear(c,0,0,WORLD_W,95,theme==='mahjong'?'#a7c59f':theme==='gym'?'#cfdfdb':P.pale,P.ink,3000);
    if(theme==='bathhouse'){
      for(let x=0;x<WORLD_W;x+=44)wobblyLine(c,x,0,x,94,'#aac4bb',1,3010+x);
      for(let y=22;y<95;y+=24)wobblyLine(c,0,y,WORLD_W,y,'#aac4bb',1,3020+y);
      txt(c,'搓澡38',325,36,28,P.red,0,3030,'center');
    }else if(theme==='gym'){
      for(let x=10;x<WORLD_W;x+=128){tear(c,x,10,115,75,'#dfebe6',P.ink,3040+x);wobblyLine(c,x+15,65,x+75,20,P.pale,5,3041+x);}
      tear(c,190,8,270,30,P.red,P.ink,3050);txt(c,'明天一定练',325,23,21,P.pale,0,3051,'center');
    }else{
      for(let x=36;x<WORLD_W;x+=86){wobblyLine(c,x,0,x,18,P.ink,1,3060+x);wobblyBlob(c,x,39,19,23,P.red,P.ink,3061+x);wobblyLine(c,x,62,x,74,P.gold,3,3062+x);}
      txt(c,theme==='mahjong'?'奶奶说：再来一圈':'凌晨三点 · 再加一盘',325,84,16,P.red,0,3070,'center');
      if(theme==='mahjong')for(let x=10;x<WORLD_W;x+=45){c.beginPath();c.moveTo(x,4);c.lineTo(x+30,4);c.lineTo(x+15,23);c.closePath();c.fillStyle=x%2?P.gold:P.mint;c.fill();c.stroke();}
    }
    if(theme==='bathhouse'||theme==='hotpot')for(let i=0;i<7;i++){
      const x=i*100+20,yy=65+Math.sin(t*1.1+i)*5;
      wobblyLine(c,x,yy,x-6,yy-15,'#b1b4a5',1.2,3080+i);wobblyLine(c,x-6,yy-15,x+3,yy-29,'#b1b4a5',1.2,3090+i);
    }
  }else if(theme==='moon'){
    c.fillStyle=mars?'#4f262e':'#34465c';c.fillRect(0,0,WORLD_W,96);
    for(let i=0;i<28;i++)star(c,rand(i+205)*WORLD_W,6+rand(i+275)*77,2+rand(i+299)*3,mars?P.gold:P.pale,mars?P.gold:P.pale,2600+i);
    wobblyBlob(c,415,38,mars?24:31,mars?24:31,'#79b3cb',P.pale,2640,'oval',1.5);for(const [x,y] of [[406,24],[424,45],[397,42]])wobblyBlob(c,x,y,mars?7:10,mars?4:6,'#9dc7ac',null,2641+x);
    if(mars)wobblyBlob(c,180,34,14,14,'#f4df97',P.pale,2645,'oval',1.2);
    wobblyLine(c,3,96,WORLD_W,94,mars?'#b57252':'#9ca9aa',2,2649);
  }else{
    for(let i=0;i<9;i++){const x=12+i*74;tear(c,x,8,65,82,'#d7c6a8',rgba(P.ink,.4),980+i);for(let row=0;row<2;row++)for(let col=0;col<4;col++)tear(c,x+5+col*14,20+row*34,10,23,['#c5c9a3','#e7bf9d','#c6d6c3'][col%3],null,1000+i+col);wobblyLine(c,x,49,x+65,49,rgba(P.ink,.3),2,1030+i)}
    for(let i=0;i<15;i++){const x=i*45;c.beginPath();c.moveTo(x,-5);c.lineTo(x+45,-5);c.lineTo(x+45,17);c.quadraticCurveTo(x+22,28,x,17);c.closePath();c.fillStyle=i%2?P.pale:'#d9887c';c.fill();c.strokeStyle=rgba(P.ink,.5);c.lineWidth=1;c.stroke()}
  }
  c.restore();
  if(grain){c.globalAlpha=.55;c.fillStyle=grain;c.fillRect(0,0,W,H);c.globalAlpha=1;}
}
export const stageChapter = stage => stage >= 13 ? 2 : 1;

// Painted behind every playable object, so the night wash never tints targets.
export function drawChapter2Atmosphere(c,stage,t,cameraX,reduced){
  if(stageChapter(stage)!==2)return;
  const previousBoil=boil;if(reduced){t=0;boil=0;}
  c.save();
  try{
    const sky=c.createLinearGradient(0,0,0,240);
    sky.addColorStop(0,'rgba(65, 58, 112, 0.22)');
    sky.addColorStop(.48,'rgba(132, 104, 143, 0.16)');
    sky.addColorStop(.76,'rgba(244, 205, 88, 0.10)');
    sky.addColorStop(1,'rgba(244, 205, 88, 0)');
    c.fillStyle=sky;c.fillRect(0,0,W,240);
    c.translate(-cameraX*.25,0);
    // Trace both edges of a crescent; no opaque cutout over the scenery.
    c.save();c.translate(322,89);c.rotate(-.22);c.beginPath();
    for(let i=0;i<=24;i++){
      const a=-1.27-(TAU-2*1.27)*i/24;
      const x=Math.cos(a)*22+jit(3400+i,.45),y=Math.sin(a)*22+jit(3430+i,.45);
      i?c.lineTo(x,y):c.moveTo(x,y);
    }
    for(let i=1;i<=18;i++){
      const u=i/18;
      c.lineTo(6.5-Math.sin(u*Math.PI)*13+jit(3460+i,.35),21-42*u+jit(3480+i,.35));
    }
    c.closePath();c.fillStyle='#fff0b5';c.fill();c.strokeStyle='#ba9145';c.lineWidth=1.8;c.lineJoin='round';c.stroke();
    wobblyLine(c,-16,-7,-17,4,'#e6c976',1,3500,.4);c.restore();
    for(let i=0;i<6;i++){
      c.globalAlpha=.58+.22*Math.sin(t*1.4+i*1.7);
      star(c,84+i*40,[78,118,91,129,68,109][i],4+i%3*.7,'#f4cd58','#b28a47',3510+i*10);
    }
  }finally{c.restore();boil=previousBoil;}
}

// Sparse, tiny foreground glints leave silhouettes and navigation readable.
export function drawChapter2Foreground(c,stage,t,reduced){
  if(stageChapter(stage)!==2)return;
  const previousBoil=boil;if(reduced){t=0;boil=0;}
  c.save();
  try{
    for(let i=0;i<9;i++){
      const x=24+i*38+(reduced?0:Math.sin(t*.6+i*2)*3);
      const y=H-24-((i*43+t*(5+i%3))%(H-100)),r=1+i%3*.3;
      c.globalAlpha=.5+.15*Math.sin(t*.8+i);c.fillStyle=P.gold;
      if(i%2){
        c.beginPath();c.moveTo(x,y-r*1.5);c.lineTo(x+r,y+jit(3580+i,.25));
        c.lineTo(x,y+r*1.5);c.lineTo(x-r,y);c.closePath();
      }else shape(c,x,y,r,r,3600+i);
      c.fill();
    }
    c.globalAlpha=1;c.strokeStyle='rgba(244, 205, 88, 0.16)';c.lineWidth=1;
    c.strokeRect(.5,.5,W-1,H-1);
  }finally{c.restore();boil=previousBoil;}
}

function drawForeground(c,theme,t,cameraX,mars=false){
  c.save();c.beginPath();c.rect(0,H-38,64,38);c.rect(W-64,H-38,64,38);c.clip();c.translate(-cameraX*1.25,0);
  // A moving foreground strip is clipped to the two very bottom corners.
  for(let x=-60;x<WORLD_W*1.25+80;x+=90){
    c.save();c.translate(x,474);c.rotate(Math.sin(t*1.2+x)*.018);
    if(theme==='jungle'){
      for(let i=0;i<4;i++){const xx=(i-1.5)*15;wobblyLine(c,0,7,xx,-25-i%2*8,'#748b64',2,1400+i);wobblyBlob(c,xx*.8,-14-i%2*9,17,7,i%2?'#a5bf91':'#91ad83',rgba(P.ink,.5),1420+i,'oval',1.2)}
    }else if(theme==='office'){
      tear(c,-28,-18,66,40,P.pale,rgba(P.ink,.5),1440);for(let i=0;i<4;i++)wobblyLine(c,-21+i*12,-20,-21+i*12,-12,P.soft,1,1441+i);wobblyLine(c,18,9,49,-22,P.gold,5,1450);wobblyLine(c,49,-22,53,-26,P.ink,2,1451);
    }else if(theme==='beach'){
      for(let i=0;i<3;i++)wobblyLine(c,-5+i*9,12,-14+i*15,-26+i*5,'#92ab85',3,1460+i);wobblyBlob(c,26,-6,16,10,'#edc4a0',rgba(P.ink,.5),1470);for(let i=0;i<3;i++)wobblyLine(c,18+i*7,-13,26,-2,P.soft,.9,1471+i);
    }else if(theme==='nightmarket'){
      wobblyBlob(c,0,-10,17,14,P.red,P.ink,2700);wobblyLine(c,0,-26,0,-32,P.gold,2,2701);for(let i=-1;i<=1;i++)wobblyLine(c,i*7,3,i*7,16,P.gold,2,2702+i);
    }else if(theme==='subway'){
      tear(c,-25,-19,50,35,P.gold,P.ink,2720);txt(c,'小心站台',0,-3,10,P.ink,0,2721,'center');
    }else if(theme==='carnival'){
      tear(c,-24,-18,48,27,P.pink,P.ink,2740);star(c,0,-4,9,P.gold,P.ink,2741);wobblyLine(c,0,-19,0,13,P.red,2,2742);
    }else if(theme==='moon'){
      wobblyBlob(c,0,-3,28,19,mars?'#c97859':'#a6b4b9',P.ink,2760);wobblyBlob(c,-6,-6,8,4,mars?'#9e5339':'#7e949b',null,2761);star(c,29,-19,6,P.gold,P.ink,2762);
    }else{
      wobblyLine(c,-25,-23,26,-17,P.soft,3,1480);wobblyLine(c,26,-17,21,14,P.soft,3,1481);for(let i=0;i<4;i++)wobblyLine(c,-21+i*13,-20,-18+i*12,8,P.soft,1,1490+i);
    }
    c.restore();
  }
  c.restore();
}
function leafAt(c,x,y,r,seed){wobblyBlob(c,x,y,r,r*.45,P.mint,P.ink,seed,'oval',1)}
export function drawHamster(c,point,pose={}){
  const {x,y,z}=point;c.save();c.translate(x,y);c.scale(depthScale(z),depthScale(z));c.translate(0,-24);
  // 1) Tiny perky round ears tucked behind the mochi silhouette.
  for(const side of [-1,1]){
    wobblyBlob(c,side*15,-18,6.2,6,'#dfac6e',P.ink,314+side,'oval',1.8);
    wobblyBlob(c,side*15,-17.5,3,2.8,'#f5aeb9',null,320+side);
  }
  // 2) Two tiny stubby feet peeking out underneath.
  for(const side of [-1,1])wobblyBlob(c,side*10+(pose.run||0)*side*5,22-Math.max(0,(pose.run||0)*side)*5,5,3,'#f4b8c2',P.ink,330+side,'oval',1.2);
  // 3) Unified squishy mochi-pear hamster body (warm honey-apricot coat + snowy white cheeks & belly).
  wobblyBlob(c,0,2,24,21,'#f2c98a',P.ink,313,'pear',2.2);
  // Classic golden-hamster cream mask covering lower cheeks and round tummy.
  c.save();
  c.beginPath();c.ellipse(0,9,19,13,0,0,TAU);c.fillStyle='#fff9ec';c.fill();
  c.beginPath();c.ellipse(0,-3,5.5,7,0,0,TAU);c.fillStyle='#fff9ec';c.fill();
  c.restore();
  // Cute tiny hair tuft on top of head.
  wobblyLine(c,-1,-19,1,-23,P.ink,1.4,335,.2);
  // 4) Kawaii low-set sparkling round eyes & rosy puffed cheeks.
  for(const side of [-1,1]){
    const ex=side*9.2;
    if(pose.eyesClosed){
      c.beginPath();c.arc(ex,-3,3.6,Math.PI*.1,Math.PI*.9);c.strokeStyle=P.ink;c.lineWidth=1.7;c.lineCap='round';c.stroke();
    }else{
      c.beginPath();c.ellipse(ex,-4,3.4,3.8,0,0,TAU);c.fillStyle=P.ink;c.fill();
      c.beginPath();c.arc(ex-1.1,-5.4,1.25,0,TAU);c.fillStyle='#ffffff';c.fill();
      c.beginPath();c.arc(ex+1.0,-2.6,.6,0,TAU);c.fillStyle='#ffffff';c.fill();
    }
    // Rosy oval cheek blush.
    c.beginPath();c.ellipse(side*15.5,1.5,4.6,2.8,0,0,TAU);c.fillStyle='#f7a3b4';c.globalAlpha=.72;c.fill();c.globalAlpha=1;
    // Delicate short whiskers.
    for(let i=0;i<2;i++)wobblyLine(c,side*19,1+i*3.2,side*25,0+i*5,P.ink,.8,345+i+side,.2);
  }
  // 5) Tiny pink nose and happy 'w' mouth nestled right between the eyes.
  c.beginPath();c.ellipse(0,-1.5,2.2,1.5,0,0,TAU);c.fillStyle='#f28b9c';c.fill();
  c.beginPath();c.moveTo(-4,1.2);c.quadraticCurveTo(-2,4.6,0,1.5);c.quadraticCurveTo(2,4.6,4,1.2);c.strokeStyle=P.ink;c.lineWidth=1.2;c.lineCap='round';c.stroke();
  // 6) Tiny striped sunflower seed hugged by two chubby paws on the belly.
  c.save();c.translate(0,11.5);c.rotate(.18);
  c.beginPath();c.ellipse(0,0,3.2,5.2,0,0,TAU);c.fillStyle='#5c524b';c.fill();c.strokeStyle=P.ink;c.lineWidth=1;c.stroke();
  c.beginPath();c.moveTo(0,-4.2);c.lineTo(0,4.2);c.strokeStyle='#f6eedb';c.lineWidth=1.1;c.stroke();
  c.restore();
  for(const side of [-1,1])wobblyBlob(c,side*6.5,12,4,3.2,'#f7d9aa',P.ink,355+side,'oval',1.1);
  c.restore();
}
// The head follows a toy arc while the wrist turns clockwise (mirrored at left). Its flat striking face lands at (h.x, h.y)
// for every depth, weapon tier and mirrored hand, including the contact squash.
export const SWING_DURATION = .24;
export const SWING_IMPACT = .045;
export const HIT_STOP = .028;
export const WEAPON_SCALE = 1.28;
export function weaponPose(h, age) {
  if (!h || age < 0 || age >= SWING_DURATION) return null;
  const contactQ=SWING_IMPACT/SWING_DURATION, prepQ=contactQ*.45;
  const q = age / SWING_DURATION, mode = h.mode || 'hit';
  const solid = mode === 'hit' || mode === 'break', side = h.side || 1;
  const amplitude = solid ? 1 : mode === 'cover' ? .72 : .55;
  let angle, arc, lift = 0, squash = 0;
  if (q < prepQ) {
    angle = -(.8 + 32 * Math.PI / 180 * (q / prepQ)) * amplitude;
    arc = 1 + .65 * (q / prepQ);
  } else if (q < contactQ) {
    const u = (q - prepQ) / (contactQ-prepQ);
    angle = -(.8 + 32 * Math.PI / 180) * amplitude * (1 - u * u * u);
    arc = 1.65 * (1 - u * u * u);
  } else {
    // A 28ms visual contact hold, followed by a springier recoil on ceramic.
    const hold = HIT_STOP / SWING_DURATION;
    const u = clamp((q - contactQ - hold) / (1-contactQ-hold), 0, 1);
    arc = (solid ? .83 : mode === 'cover' ? .52 : .18) * Math.sin(u * Math.PI * .78);
    angle = -amplitude * arc;
    lift = (solid ? 14 : mode === 'cover' ? 10 : 3) * Math.sin(u * Math.PI / 2);
    squash = u === 0 ? (solid ? .2 : mode === 'cover' ? .04 : .08) : (solid ? -.1 : 0) * Math.sin(u * Math.PI);
  }
  const tier = h.tier || 1, paw = h.paw || tier >= 3 && !['slipper','fish','pan','goldbrick'].includes(h.skin);
  const size = WEAPON_SCALE * (h.bigHammer ? 1.22 : 1) * (paw ? tier === 5 ? 1.18 : tier >= 4 ? 1.1 : 1.04 : 1);
  const face = (paw ? 23 : 16) * size, d = depthScale(h.z);
  const headX = 80 * amplitude * Math.sin(arc);
  const headY = -face - 100 * amplitude * (1 - Math.cos(arc)) - lift;
  return { side, angle:angle||0, size, face, squash, d,
    x: h.x + side * headX * d, y: h.y + headY * d,
    alpha: q < prepQ ? .4+.6*q/prepQ : q < .62 ? 1 : Math.pow((1 - q) / .38, .8),
    contact: age >= SWING_IMPACT && age < SWING_IMPACT + HIT_STOP };
}
// One shared offset keeps dark-phase eye glints aligned with airborne pigs.
export function pigBounceOffset(pig,time,scale=1,reduced=false) {
  if(reduced)return 0;
  return ((pig.resting?0:Math.sin(time*5+(pig.phase??pig.id))*2.5)-(pig.air>0?Math.sin((1-pig.air/.85)*Math.PI)*22:0))*scale;
}
export function environmentDarkness(time,reduced=false) {
  if(reduced)return .18;
  const phase=((time%4.4)+4.4)%4.4;
  if(phase<2.2||phase>=4)return 0;
  if(phase<2.8)return .24*(1-Math.cos((phase-2.2)/.6*Math.PI*4));
  return .44+.04*Math.sin((phase-2.8)/1.2*Math.PI);
}
export class DoodleStage {
 constructor(canvas, { width, height, dpr } = {}) {
   this.canvas=canvas;this.c=canvas.getContext('2d');this.state=null;this.time=0;this.weaponTime=0;this.grain=paperGrain(P);this.grainPattern=null;this.backdropCache=null;this.backdropKey='';this.fragments=[];this.coins=[];this.captures=[];this.impactCues=[];this.visualHits=new Map();
   this.explicitSize=Boolean(width&&height);
   this.reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
   this.camera=new PanoramaCamera(this.reduced);this.resize(width,height,dpr);
   this.onResize=()=>this.resize();globalThis.window?.addEventListener?.('resize',this.onResize);
 }
 get cameraX(){return this.camera.x}
 rect(){
   if(this.explicitSize)return {left:0,top:0,width:this.width,height:this.height};
   const r=this.canvas.getBoundingClientRect?.();
   return r&&r.width>0&&r.height>0?r:{left:0,top:0,width:this.width,height:this.height};
 }
 resize(width,height,dpr){
   if(width&&height)this.explicitSize=true;
   const r=this.explicitSize?null:this.canvas.getBoundingClientRect?.();
   this.width=width||r?.width||this.width||this.canvas.width||W;
   this.height=height||r?.height||this.height||this.canvas.height||H;
   this.dpr=Math.max(1,Math.min(dpr||globalThis.devicePixelRatio||this.dpr||1,2));
   this.canvas.width=Math.round(this.width*this.dpr);this.canvas.height=Math.round(this.height*this.dpr);
   this.c.setTransform(this.canvas.width/W,0,0,this.canvas.height/H,0,0);
 }
 destroy(){globalThis.window?.removeEventListener?.('resize',this.onResize);}
 sync(state){this.state=state}
 getTutorialTarget(){
   const s=this.state;
   if(this.tutorialVisible===false||!s||s.stage!==1||s.phase==='settled'||s.events.active||s.tutorial?.pigSmashed||!s.tutorial)return null;
   const projected=(kind,o)=>{
     const pt=spot(o.x,o.z),d=depthScale(o.z),b=kind==='cover'?coverBounds(o):null;
     const y=b?b.y:pt.y-pigLift(o.type)*d-(o.air>0?Math.sin((1-o.air/.85)*Math.PI)*22*d:0);
     return {kind,id:o.id,[kind]:o,x:pt.x-this.cameraX,y};
   };
   const nearest=list=>list.sort((a,b)=>Math.hypot(a.x-W/2,a.y-H/2)-Math.hypot(b.x-W/2,b.y-H/2))[0];
   if(!s.tutorial.grassTapped){
     const covers=s.covers.filter(c=>s.pigs.some(p=>p.status==='hiding'&&p.coverId===c.id));
     const grass=covers.filter(c=>['bush','fern'].includes(c.kind));
     const target=nearest((grass.length?grass:covers).map(c=>projected('cover',c)));
     return target?{...target,step:1,text:'点草丛，拍出小猪！'}:null;
   }
   const pigs=s.pigs.filter(p=>p.type!=='baby'&&p.status!=='hiding');
   const pig=pigs.find(p=>p.id===s.tutorialPigId);
   const target=pig?projected('pig',pig):nearest(pigs.map(p=>projected('pig',p)));
   return target?{...target,step:2,text:'快砸碎它赚金币！'}:null;
 }
 drawTutorial(c){
   const p=this.getTutorialTarget();if(!p||p.x<12||p.x>W-12||p.y<30||p.y>H-30)return;
   const t=this.reduced?0:this.time,bob=this.reduced?0:Math.sin(t*6)*4;
   c.save();
   const ring=this.reduced?.4:(t*1.1)%1;
   c.globalAlpha=.65*(1-ring*.8);wobblyBlob(c,p.x,p.y,19+ring*17,10+ring*9,null,P.red,1870,'oval',2);c.globalAlpha=1;
   const bx=clamp(p.x-98,10,W-206),by=clamp(p.y-105,64,H-150);
   tear(c,bx,by,196,34,P.pale,'#865031',1871);
   txt(c,p.text,bx+98,by+17,16,'#73462e',0,1872,'center');
   // A little mitten with its index finger pointing down at the exact hit area.
   c.translate(p.x+8,p.y-31+bob);c.rotate(-.18);c.beginPath();c.moveTo(-5,20);
   c.quadraticCurveTo(-11,24,-12,16);c.lineTo(-12,-4);c.quadraticCurveTo(-23,-4,-23,-12);
   c.quadraticCurveTo(-23,-19,-15,-14);c.lineTo(-7,-10);c.lineTo(-6,-22);
   c.quadraticCurveTo(2,-28,6,-20);c.quadraticCurveTo(22,-21,20,-6);c.lineTo(15,4);c.lineTo(0,4);c.lineTo(0,16);c.quadraticCurveTo(0,20,-5,20);c.closePath();
   c.fillStyle=P.pale;c.fill();c.strokeStyle='#865031';c.lineWidth=2.2;c.lineJoin='round';c.stroke();
   wobblyLine(c,-3,-22,13,-21,P.pink,4,1874,.5);c.restore();
 }
 resetView(){this.camera.reset();this.fragments=[];this.coins=[];this.captures=[];this.hitMark=null;this.hamsterTarget=null;this.impactCues=[];this.shakeTime=0;this.visualHits.clear()}
 beginPan(){this.camera.begin()}
 panBy(dx,dt){this.camera.drag(dx/this.rect().width*W,dt)}
 endPan(){this.camera.end()}
 panTo(x){this.camera.goTo(x)}
 project(x,_y,z){const p=spot(x,z),r=this.rect();return {x:r.left+(p.x-this.cameraX)/W*r.width,y:r.top+(p.y-(_y||0)*22*depthScale(z))/H*r.height}}
 localPoint(cx,cy){const r=this.rect();return {x:(cx-r.left)/r.width*W+this.cameraX,y:(cy-r.top)/r.height*H}}
 worldPoint(cx,cy){const p=this.localPoint(cx,cy);return {x:(p.x-WORLD_W/2)/54,z:(p.y-246)/79}}
 pick(cx,cy,extra=0){
   if(!this.state)return null;
   const {x,y}=this.localPoint(cx,cy),pad=extra>90?12:9;
   const radius=this.state.stage>=2&&this.state.phase!=='settled'&&this.state.activePerks?.includes('bigHammer')?1.45:1;
   const objects=[...this.state.covers.map(cover=>({kind:'cover',o:cover})),...this.state.pigs.filter(p=>p.status!=='hiding').map(pig=>({kind:'pig',o:pig}))].sort((a,b)=>b.o.z-a.o.z);
   for(const {kind,o} of objects){
     const pt=spot(o.x,o.z),d=kind==='cover'?coverScale(o):depthScale(o.z);
     if(kind==='pig'){
       const s=sizeOf(o.type)*d;
       const bodyY=pt.y-pigLift(o.type)*d+s*.14-(o.air>0?Math.sin((1-o.air/.85)*Math.PI)*22*d:0),rx=s*1.15+pad,ry=s*1.24+pad;
       if(((x-pt.x)/(rx*radius))**2+((y-bodyY)/(ry*radius))**2<1)return {kind,id:o.id};
     }else{
       const b=coverBounds(o);
       if(((x-b.x)/((b.rx+pad)*radius))**2+((y-b.y)/((b.ry+pad)*radius))**2<1)return {kind,id:o.id};
     }
   }
   // Only consider traps after pigs and props, so a pig beside a pan wins.
   for(const trap of this.state.traps||[]){
     const pt=spot(trap.x,trap.z),d=depthScale(trap.z);
     if(((x-pt.x)/((35*d+pad)*radius))**2+((y-(pt.y-18*d))/((25*d+pad)*radius))**2<1)return {kind:'trap',id:trap.id};
   }
   return null;
 }
 getHints(){
   const sides={left:null,right:null};if(!this.state||this.state.phase==='settled')return sides;
   for(const pig of this.state.pigs){
     const hidden=pig.status==='hiding',cover=hidden?this.state.covers.find(c=>c.id===pig.coverId):null;
     if(!hidden&&pig.type!=='gold'&&pig.type!=='disguise'&&pig.type!=='baby')continue;
     const pt=spot(cover?.x??pig.x,cover?.z??pig.z),side=pt.x<this.cameraX?'left':pt.x>this.cameraX+W?'right':null;
     if(!side)continue;
     const priority=pig.type==='baby'?4:pig.type==='gold'?3:pig.type==='disguise'?2:1,distance=Math.abs(pt.x-(this.cameraX+W/2));
     if(!sides[side]||priority>sides[side].priority||priority===sides[side].priority&&distance<sides[side].distance)sides[side]={x:pt.x,priority,distance,label:pig.type==='baby'?'奶猪!':pig.type==='gold'?'金猪!':pig.type==='disguise'?'伪装猪':'有动静',color:pig.type==='gold'||pig.type==='disguise'?P.red:'#567859'};
   }
   return sides;
 }
 focusHint(side){const target=this.getHints()[side];if(target)this.panTo(target.x-W/2)}
 swingAt(x,z,mode='hit'){
   const point=spot(x,z);
   this.hitMark={...point,z,mode,skin:this.state?.weaponSkin||'classic',side:point.x-this.cameraX<W*.3?-1:1,time:this.weaponTime??this.time,tier:weaponTierFor(this.state?.skills.weapon||0),paw:this.state?.fury>0,bigHammer:this.state?.stage>=2&&this.state?.phase!=='settled'&&this.state?.activePerks?.includes('bigHammer')};
 }
 // Feedback is synchronous with input. Kept for older callers without a queue.
 deferImpact(callback,pigs=[]){for(const pig of pigs)this.markImpact(pig);callback();}
 markImpact(pig){this.visualHits.set(pig.id,{time:this.time,pig:{...pig}});}
 hit(pig){this.swingAt(pig.x,pig.z,'hit')}
 hamsterAttack(target){if(target)this.hamsterTarget={...spot(target.x,target.z),z:target.z};this.hamsterTime=this.time}
 hamsterPoint(){let x=38+(this.time*48)%(WORLD_W-76),z=1.6+Math.sin(this.time*.65)*.25,y=spot(0,z).y;const age=this.time-this.hamsterTime;if(this.hamsterTarget&&age>=0&&age<.55){const f=Math.sin(age/.55*Math.PI);x+=(this.hamsterTarget.x-x)*f;y+=(this.hamsterTarget.y-y)*f;z+=(this.hamsterTarget.z-z)*f}return {x,y,z}}
 capture(pig){this.captures.push({...spot(pig.x,pig.z),age:0});}
 shock(){this.shockTime=.4}
 shake(){if(!this.reduced)this.shakeTime=.14;}
 popHelmet(pig){
   const p=spot(pig.x,pig.z),d=depthScale(pig.z);
   this.fragments.push({kind:'helmet',x:p.x,y:p.y-(pigLift(pig.type)+sizeOf(pig.type)*.88)*d,vx:(pig.id%2?1:-1)*95*d,vy:-200*d,age:0,rotation:-.12,vr:(pig.id%2?1:-1)*9,ground:p.y,size:d,seed:pig.id,bounced:false});
   this.fragments=this.fragments.slice(-80);
 }
 popTrap(trap){
   const p=spot(trap.x,trap.z),d=depthScale(trap.z);
   this.fragments.push({kind:'pan',x:p.x,y:p.y,vx:(trap.id%2?1:-1)*145*d,vy:-235*d,age:0,rotation:0,vr:10,ground:p.y,size:d,seed:trap.id*13,bounced:false});
   this.fragments=this.fragments.slice(-80);
 }
 explode(pig,shardCount=7,coinCount=6){
   const origin=spot(pig.x,pig.z),d=depthScale(pig.z),bodyY=origin.y-pigLift(pig.type)*d,color=pig.type==='gold'?P.gold:pig.type==='crystal'?P.mint:pig.type==='bomb'?'#595453':pig.type==='disguise'?'#cfb98d':P.pink;
   for(let i=0;i<shardCount;i++){const angle=i*TAU/shardCount+rand(i+pig.id)*.3;this.fragments.push({x:origin.x,y:bodyY,vx:Math.cos(angle)*(75+rand(i+2)*75)*d,vy:(-100-rand(i+4)*75)*d,age:0,rotation:angle,vr:(i%2?1:-1)*4,ground:origin.y,color,size:(6+rand(i+7)*6)*d,bounced:false})}
   for(let i=0;i<coinCount;i++){const angle=i*TAU/coinCount;this.coins.push({x:origin.x,y:bodyY,sx:origin.x,sy:bodyY,vx:Math.cos(angle)*(75+rand(i+31)*70)*d,vy:(-145-rand(i+35)*75)*d,age:0,ground:origin.y,scale:d,bounced:false,magnet:false,arc:i%2?22:-22})}
   this.fragments=this.fragments.slice(-80);this.coins=this.coins.slice(-90);
 }
 drawWeapon(c,state){
   const h=this.hitMark, pose=weaponPose(h,(this.weaponTime??this.time)-(h?.time||0));if(!pose)return;
   const {side,angle,d,size,face,squash}=pose,custom=!h.paw&&['slipper','fish','pan','goldbrick'].includes(h.skin),paw=h.paw||h.tier>=3&&!custom;
   c.save();c.globalAlpha=pose.alpha;c.translate(pose.x,pose.y);c.scale(side*d,d);c.rotate(angle);
   // Squash around the sole, rather than pulling the striking face off its target.
   c.translate(0,face);c.scale(1+squash,1-squash);c.translate(0,-face);c.scale(size,size);
   if(custom){
     if(h.skin==='slipper'){
       // Magic star wand (魔法仙女棒)
       wobblyLine(c,5,8,34,58,P.ink,8,570);wobblyLine(c,5,8,34,58,'#f7c5d3',4.5,571);
       wobblyBlob(c,-2,10,8,5,P.pink,P.ink,572,'oval',1.6);wobblyBlob(c,12,8,8,5,P.pink,P.ink,573,'oval',1.6);
       star(c,0,-8,20,P.gold,P.ink,574);
       star(c,-20,-18,5,P.pink,P.ink,575);star(c,21,-16,4.5,P.pale,P.ink,576);
     }else if(h.skin==='fish'){
       // Pearl milk tea hammer (珍珠奶茶锤)
       wobblyLine(c,5,10,32,56,P.ink,8,580);wobblyLine(c,5,10,32,56,'#b58e65',4.5,581);
       wobblyLine(c,-2,-30,5,-14,P.ink,6,582);wobblyLine(c,-2,-30,5,-14,'#ef7d6e',3,583);
       tear(c,-16,-16,32,32,'#f3d5a5',P.ink,584);
       wobblyBlob(c,0,-16,18,5,'#fff9ec',P.ink,585,'oval',1.6);
       for(const [bx,by] of [[-8,10],[0,11],[8,10],[-4,4],[4,4]])wobblyBlob(c,bx,by,3.2,3,'#543624',null,586+bx,'oval',0);
       wobblyBlob(c,-7,-4,3,2,P.pink,null,588);wobblyBlob(c,7,-4,3,2,P.pink,null,589);
     }else if(h.skin==='pan'){
       // Swirl lollipop (彩虹棒棒糖)
       wobblyLine(c,6,10,34,58,P.ink,8,590);wobblyLine(c,6,10,34,58,'#fff8ec',4.5,591);
       wobblyBlob(c,-2,12,7,4.5,P.mint,P.ink,592,'oval',1.5);wobblyBlob(c,11,10,7,4.5,P.mint,P.ink,593,'oval',1.5);
       wobblyBlob(c,0,-6,20,20,'#f79cb2',P.ink,594,'oval',2.6);
       c.beginPath();c.strokeStyle='#fff7e6';c.lineWidth=3.2;c.lineCap='round';
       for(let a=0;a<Math.PI*3.4;a+=.35){const r=2.2+a*1.45;const px=Math.cos(a)*r,py=-6+Math.sin(a)*r;if(a===0)c.moveTo(px,py);else c.lineTo(px,py);}
       c.stroke();
     }else{
       // Cute gold brick with pink bow (暴富黄金砖)
       tear(c,-19,-17,38,30,'#c49139',P.ink,600);
       tear(c,-19,-17,34,24,P.gold,P.ink,601);
       txt(c,'发财',-2,-5,12,P.ink,-.04,602,'center');
       wobblyBlob(c,-15,-19,6,4,P.pink,P.ink,604,'oval',1.5);wobblyBlob(c,-6,-20,6,4,P.pink,P.ink,605,'oval',1.5);
       star(c,17,-20,5,P.pale,P.ink,603);
     }
   }
   else if(paw){wobblyBlob(c,0,0,23,19,h.tier===5?P.gold:'#f4a9bd',P.ink,502,'pear',3.5);for(const [px,py] of [[-18,-18],[-7,-25],[7,-26],[19,-17]])wobblyBlob(c,px,py,5.5,7.5,h.tier===5?P.gold:'#f4a9bd',P.ink,503+px,'oval',2);wobblyBlob(c,0,3,12,8.5,'#e87995',P.ink,510,'oval',1.5);for(const px of [-14,0,14])wobblyBlob(c,px,-15,3,3.5,'#e87995',null,511+px)}
   else{wobblyLine(c,5,10,43,70,P.ink,10,503);wobblyLine(c,5,10,43,70,'#b58e65',6,504);wobblyBlob(c,0,0,h.tier===2?40:31,16,h.tier===2?P.gold:P.red,P.ink,502,'squircle',3.2);if(h.tier===2)star(c,-12,-4,5,P.pale,P.ink,508)}
   if(paw&&h.tier>=4){for(let i=0;i<3;i++)wobblyBlob(c,-29+i*5,-6-i*6,6,13,null,[P.mint,P.pink,P.gold][i],530+i,'oval',2);for(const side of [-1,1])lightning(c,side*31,-17,9,P,540+side);}
   if(paw&&h.tier===5){drawCrown(c,0,-39,15,P,550);txt(c,'财',0,3,14,P.red,0,551,'center');for(const side of [-1,1])star(c,side*35,9,6,P.gold,P.ink,552+side);}
   c.restore();
 }
 advanceDebris(dt){
   this.fragments=this.fragments.filter(f=>f.age<1.25);
   for(const f of this.fragments){f.age+=dt;f.vy+=510*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.rotation+=f.vr*dt;if(f.y>f.ground&&!f.bounced){f.y=f.ground;f.vy=-Math.abs(f.vy)*.29;f.vx*=.55;f.bounced=true}}
   this.coins=this.coins.filter(k=>k.age<1.35);
   for(const k of this.coins){k.age+=dt;if(!k.magnet){k.vy+=500*dt;k.x+=k.vx*dt;k.y+=k.vy*dt;if(k.y>=k.ground){if(!k.bounced){k.y=k.ground;k.vy=-135;k.bounced=true;k.vx*=.4}else{k.magnet=true;k.sx=k.x;k.sy=k.y;k.magnetAge=0}}}else{k.magnetAge+=dt;const u=clamp(k.magnetAge/.54,0,1),e=u*u*(3-2*u);k.x=k.sx+(this.cameraX+65-k.sx)*e+k.arc*Math.sin(u*Math.PI);k.y=k.sy+(-65-k.sy)*e-28*Math.sin(u*Math.PI);if(u>=1)k.age=2}}
 }
 drawFragment(c,f){c.save();c.globalAlpha=clamp((1.25-f.age)/.45,0,1);c.translate(f.x,f.y);c.rotate(f.rotation);if(f.kind==='helmet'||f.kind==='pan'){c.scale(f.size,f.size);if(f.kind==='helmet')drawHelmet(c,f.seed);else drawPan(c,f.seed);}else{c.beginPath();c.moveTo(-f.size,-f.size*.7);c.lineTo(f.size*.75,-f.size*.38);c.lineTo(f.size*.34,f.size);c.lineTo(-f.size*.7,f.size*.58);c.closePath();c.fillStyle=f.color;c.fill();c.strokeStyle=P.ink;c.lineWidth=1.5;c.stroke();}c.restore()}
 drawCoin(c,k){c.save();c.globalAlpha=k.age>1.1?clamp((1.35-k.age)/.25,0,1):1;coin(c,k.x,k.y,7*k.scale,P,120+Math.floor(k.age*10));c.restore()}
 drawNavigation(c,state){
   for(const [side,hint] of Object.entries(this.getHints()))if(hint){
     const x=side==='left'?3:301,y=H*.53,bob=this.reduced?0:Math.sin(this.time*3)*1.5;
     c.save();c.translate(0,bob);tear(c,x,y-20,56,46,P.pale,rgba(P.ink,.5),1600+(side==='left'?0:5));
     const mid=x+28,dir=side==='left'?-1:1;wobblyLine(c,mid-dir*10,y-6,mid+dir*9,y-6,hint.color,2.2,1610);wobblyLine(c,mid+dir*9,y-6,mid+dir*2,y-12,hint.color,2.2,1611);wobblyLine(c,mid+dir*9,y-6,mid+dir*2,y+1,hint.color,2.2,1612);
     txt(c,hint.label,mid,y+11,12.5,hint.color,-.03,1613,'center');c.restore();
   }
   const x=124,y=458,width=112;
   wobblyLine(c,x,y,x+width,y,rgba(P.ink,.42),1.4,1650,.6);
   for(const pig of state.pigs){if(pig.status!=='hiding'&&pig.type!=='gold'&&pig.type!=='disguise')continue;const px=x+spot(pig.x,pig.z).x/WORLD_W*width,dy=this.reduced?0:Math.sin(this.time*3+pig.id)*1.4;wobblyBlob(c,px,y-5+dy,1.9,2.1,pig.type==='gold'||pig.type==='disguise'?P.red:'#64875e',null,1660+pig.id)}
   const vx=x+this.cameraX/WORLD_W*width,vw=W/WORLD_W*width;
   c.save();c.globalAlpha=.55;tear(c,vx,y-2,vw,5,P.pale,rgba(P.ink,.65),1680);c.restore();
 }
 // Environmental pass uses a fixed number of primitives; no canvases or random noise.
 render() {
   if(!this.state||this.state.phase!=='playing')return;
   const env=environmentFor(this.state.stage);if(!env)return;
   const c=this.c,t=this.reduced?0:this.time;
   const hit=this.hitMark,age=hit?(this.weaponTime??this.time)-hit.time:Infinity;
   c.save();
   if(env.id==='flicker'){
     const alpha=environmentDarkness(t,this.reduced);
     if(alpha>0){c.fillStyle=`rgba(18,22,38,${alpha})`;c.fillRect(0,0,W,H);}
     if(alpha>.12){
       let lights=0;
       if(hit&&age>=0&&age<.5){this.environmentGlow(hit.x-this.cameraX,hit.y,1-age/.5);lights++;}
       c.fillStyle=P.pale;
       for(const pig of this.state.pigs){
         if(pig.status==='hiding'||pig.phased)continue;
         const pt=spot(pig.x,pig.z),d=depthScale(pig.z),x=pt.x-this.cameraX;
         if(x<-30||x>W+30)continue;
         const y=pt.y-pigLift(pig.type)*d+pigBounceOffset(pig,this.time)*d;
         if(lights<3&&(pig.type==='gold'||pig.type==='boss')){this.environmentGlow(x,y,.75);lights++;}
         const eye=x-sizeOf(pig.type)*.32*d*(pig.vx>=0?1:-1);
         c.fillRect(eye-1.3,y-sizeOf(pig.type)*.2*d,2.6,2.6);
         c.fillRect(eye+4,y-sizeOf(pig.type)*.2*d+.6,1.5,1.5);
       }
     }
   }else if(env.id==='mist'){
     let nearest=-1,distance=Infinity;
     if(!this.reduced&&hit&&age>=0&&age<.5)for(let i=0;i<3;i++){
       const x=((i*157+t*13)%(W+160))-80,y=H*.43+i*47;
       const dist=(x-(hit.x-this.cameraX))**2+(y-hit.y)**2;
       if(dist<distance){distance=dist;nearest=i;}
     }
     for(let i=0;i<3;i++){
       let x=((i*157+t*13)%(W+160))-80;const y=H*.43+i*47;
       if(i===nearest)x+=(x>=hit.x-this.cameraX?1:-1)*24*Math.sin(age/.5*Math.PI);
       wobblyBlob(c,x,y,96,22,'rgba(246,244,234,0.30)',null,2300+i,'oval',0);
     }
   }else if(env.id==='disco'){
     const beat=(Math.sin(t*Math.PI*2/1.6)+1)/2,sweep=Math.sin(t*.65)*32;
     for(let i=0;i<2;i++){
       c.globalAlpha=this.reduced?.55:(i?1-beat:beat);
       c.fillStyle=i?'rgba(255,118,164,0.12)':'rgba(255,214,92,0.14)';
       c.beginPath();c.moveTo(i?W:0,0);c.lineTo(W*.32+sweep+i*65,H);c.lineTo(W*.65+sweep+i*65,H);c.closePath();c.fill();
     }
     c.globalAlpha=1;
   }else if(env.id==='lowgrav'){
     c.strokeStyle=P.pale;c.lineWidth=1.2;c.beginPath();
     for(let i=0;i<8;i++){
       const x=24+(i*53)%(W-40)+Math.sin(t*.35+i)*5,y=H-((i*61+t*9)%H);
       c.moveTo(x-2,y);c.lineTo(x+2,y);c.moveTo(x,y-3);c.lineTo(x,y+3);
     }
     c.stroke();
   }
   if(!this.state.events?.active){
     tear(c,12,10,W-24,24,P.pale,P.soft,2330);
     c.font='11px sans-serif';c.textAlign='left';c.textBaseline='middle';c.fillStyle=P.ink;
     c.fillText(`${env.name} · ${env.tip}`,20,22,W-40);
   }
   c.restore();
 }
 environmentGlow(x,y,strength) {
   const c=this.c;c.save();
   if(!this.environmentGradient){
     this.environmentGradient=c.createRadialGradient(0,0,2,0,0,64);
     this.environmentGradient.addColorStop(0,'rgba(255,222,143,.42)');
     this.environmentGradient.addColorStop(1,'rgba(255,222,143,0)');
   }
   c.translate(x,y);c.globalAlpha=strength;c.fillStyle=this.environmentGradient;
   c.fillRect(-64,-64,128,128);c.restore();
 }
 update(dt,state,realDt=dt){
   this.state=state;
   const env=state.phase==='playing'?environmentFor(state.stage):null;
   // The 45ms downstroke follows real time even during a visual hit-stop.
   this.weaponTime=(this.weaponTime??this.time)+realDt;
   this.time+=dt;this.camera.update(dt);
   const guide=this.getTutorialTarget();
   if(guide&&!this.camera.dragging&&(guide.x<40||guide.x>W-40))this.camera.goTo(this.cameraX+guide.x-W/2);
   const due=this.impactCues.filter(cue=>cue.time<=this.time);
   this.impactCues=this.impactCues.filter(cue=>cue.time>this.time);
   for(const cue of due)cue.callback();
   for(const [id,hit] of this.visualHits)if(this.time-hit.time>.22)this.visualHits.delete(id);
   boil=this.reduced?0:Math.floor((globalThis.performance?.now?.()??Date.now())/142.86)%3;
   const c=this.c,theme=THEMES[(state.stage-1)%THEMES.length].id;c.clearRect(0,0,W,H);
   c.save();if(this.shakeTime>0){this.shakeTime=Math.max(0,this.shakeTime-realDt);c.translate(Math.sin(this.time*105)*2*this.shakeTime/.14,Math.cos(this.time*88)*1.5*this.shakeTime/.14);}
   const mars=this.state.stage>=24&&theme==='moon';
   if(!this.grainPattern&&this.grain&&typeof c.createPattern==='function')this.grainPattern=c.createPattern(this.grain,'repeat');
   // Cache static themes onto one offscreen canvas (WORLD_W x H) so 60fps gameplay avoids redrawing 300+ backdrop paths per frame.
   const canCache=!['carnival','bathhouse','hotpot'].includes(theme)&&typeof globalThis.wx?.createCanvas==='function';
   if(canCache){
     const bKey=`${theme}|${mars?1:0}|${Math.round(this.cameraX*.55)}`;
     if(!this.backdropCache){this.backdropCache=globalThis.wx.createCanvas();this.backdropCache.width=W;this.backdropCache.height=H;}
     if(this.backdropKey!==`${theme}|${mars?1:0}|${Math.round(this.cameraX)}`){
       const bc=this.backdropCache.getContext('2d');
       bc.setTransform(1,0,0,1,0,0);bc.clearRect(0,0,W,H);
       const prevBoil=boil;boil=0;
       drawBackdrop(bc,theme,0,null,this.cameraX,mars);
       boil=prevBoil;
       this.backdropKey=`${theme}|${mars?1:0}|${Math.round(this.cameraX)}`;
     }
     c.drawImage(this.backdropCache,0,0,W,H);
     if(this.grainPattern){c.globalAlpha=.55;c.fillStyle=this.grainPattern;c.fillRect(0,0,W,H);c.globalAlpha=1;}
   }else{
     drawBackdrop(c,theme,this.reduced?0:this.time,this.grainPattern,this.cameraX,mars);
   }
   drawChapter2Atmosphere(c,state.stage,this.time,this.cameraX,this.reduced);
   this.advanceDebris(dt);
   const waiting=[...this.visualHits.values()].filter(hit=>this.time-hit.time<.075&&!state.pigs.some(p=>p.id===hit.pig.id)).map(hit=>hit.pig);
   const objects=[...state.covers.map(cover=>({y:spot(cover.x,cover.z).y,cover})),...[...state.pigs,...waiting].filter(p=>p.status!=='hiding').map(pig=>({y:spot(pig.x,pig.z).y,pig})),...this.fragments.map(fragment=>({y:fragment.ground,fragment})),...this.coins.map(coin=>({y:coin.ground,coin}))];
   if(state.skills.hamster||state.stage>=2&&state.phase!=='settled'&&state.activePerks?.includes('redbullHamster')){const hamster=this.hamsterPoint();objects.push({y:hamster.y,hamster})}
   for(const trap of state.traps||[])objects.push({y:spot(trap.x,trap.z).y,trap});
   objects.sort((a,b)=>a.y-b.y);
   c.save();c.translate(-this.cameraX,0);
   for(const o of objects){
     if(o.cover)drawCover(c,o.cover,this.time,state.pigs.some(p=>p.status==='hiding'&&p.coverId===o.cover.id));
     else if(o.pig){
       const visual=this.visualHits.get(o.pig.id),age=visual?this.time-visual.time:0;
       const pig=visual?{...o.pig,impact:age<0?0:Math.max(0,.22-age),flash:age<0?0:Math.max(0,.08-age)}:o.pig,pt=spot(o.pig.x,o.pig.z),d=depthScale(pig.z),bodyY=pt.y-pigLift(pig.type)*d;
       c.save();if(pig.type==='ghost'&&pig.phased)c.globalAlpha=.3;c.translate(pt.x,bodyY);c.scale(d,d);c.translate(-pt.x,-bodyY);
       drawPig({c,p:P,style:'a',idx:0},{...pig,x:pt.x,y:bodyY,size:sizeOf(pig.type),phase:pig.id,vx:pig.vx||1,motionScale:env?.id==='lowgrav'?1.45:1,reducedMotion:env?.id==='lowgrav'&&this.reduced},this.time);
       if(pig.stun>0)for(let i=0;i<3;i++){const a=this.time*5+i*TAU/3;star(c,pt.x+Math.cos(a)*20,bodyY-45+Math.sin(a)*7,5,P.gold,P.ink,300+i)}
       c.restore();
     }else if(o.trap)drawTrap(c,o.trap,this.reduced?0:this.time);
     else if(o.hamster)drawHamster(c,o.hamster);
     else if(o.fragment)this.drawFragment(c,o.fragment);
     else if(o.coin)this.drawCoin(c,o.coin);
   }
   this.drawWeapon(c,state);
   for(const net of this.captures){
     net.age+=dt;const u=Math.min(1,net.age/.8);
     c.save();c.globalAlpha=1-u;c.translate(net.x,net.y-35-u*70);c.scale(1-u*.35,1-u*.35);
     wobblyBlob(c,0,0,32,30,P.pale,P.ink,1800,'oval',2);
     for(let i=-2;i<=2;i++){wobblyLine(c,-25,i*10,25,i*10,P.soft,1,1801+i);wobblyLine(c,i*10,-25,i*10,25,P.soft,1,1810+i)}
     wobblyLine(c,22,22,51,53,P.ink,4,1820);txt(c,'回家喽!',0,-40,16,P.red,0,1821,'center');c.restore();
   }
   this.captures=this.captures.filter(n=>n.age<.8);
   c.restore();drawForeground(c,theme,this.reduced?0:this.time,this.cameraX,mars);
   drawChapter2Foreground(c,state.stage,this.time,this.reduced);
   if(this.shockTime>0){this.shockTime-=dt;c.fillStyle=rgba(P.pale,this.shockTime*.3);c.fillRect(0,0,W,H)}
   this.render();
   this.drawNavigation(c,state);
   c.restore();
   this.drawTutorial(c);
 }
}

function heart(c,x,y,r,color,seed=1){
  c.save();c.translate(x,y);c.beginPath();c.moveTo(0,r*.8);c.bezierCurveTo(-r*1.7,-r*.2,-r*.8,-r*1.5,0,-r*.5);c.bezierCurveTo(r*.9,-r*1.5,r*1.7,-r*.2,0,r*.8);c.fillStyle=color;c.fill();c.strokeStyle=P.red;c.lineWidth=1;c.stroke();c.restore();
}
export function drawMergePig(c,level,x,y,size,t=0,seed=1,pose={}){
  if(!level)return;
  c.save();c.translate(x,y);c.scale(size/32,size/32);
  drawPig({c,p:P,style:'a',idx:0},{x:0,y:0,size:32,phase:seed,vx:1,hp:1,maxHp:1,type:level===1?'baby':level===3?'gold':'pink',quiet:true,...pose},t);c.restore();
  if(pose.shiny)drawShinyHalo(c,x,y,size,t,seed);
  if(level===4){
    // Offset beyond the body silhouette so the strapped rocket stays readable at nest size.
    const rx=x-size*1.1;
    tear(c,rx-size*.24,y-size*.95,size*.48,size*1.35,P.mint,P.ink,seed+1900);
    c.beginPath();c.moveTo(rx-size*.25,y-size*.94);c.lineTo(rx,y-size*1.38);c.lineTo(rx+size*.25,y-size*.94);c.closePath();c.fillStyle=P.red;c.fill();c.strokeStyle=P.ink;c.lineWidth=1.5;c.stroke();
    wobblyBlob(c,rx,y-size*.55,size*.11,size*.15,P.pale,P.ink,seed+1901,'oval',1);
    star(c,rx,y+size*.68+Math.sin(t*12)*size*.09,size*.33,P.gold,P.ink,seed+1902);
    star(c,rx,y+size*.6,size*.18,P.red,P.red,seed+1903);
    wobblyLine(c,x-size*.85,y-size*.03,x+size*.35,y+size*.28,P.button,3,seed+1904);
  }
  if(level===2){
    for(const xx of [-.5,.15])tear(c,x+size*xx,y-size*.3,size*.38,size*.2,P.ink,P.ink,seed+1910+xx);
    wobblyLine(c,x-size*.1,y-size*.2,x+size*.2,y-size*.2,P.ink,2,1912);
    wobblyLine(c,x-size*.45,y+size*.5,x+size*.3,y+size*.5,P.gold,4,1913);
    coin(c,x,y+size*.62,size*.12,P,1914);
  }
  if(level===3)wobblyLine(c,x-size*.12,y+size*.17,x-size*.72,y+size*.04,'#5e865d',2,1920);
  if(level===5){
    tear(c,x-size*.8,y-size*1.25,size*1.6,size*.35,P.red,P.ink,seed+1930);
    tear(c,x-size*.45,y-size*1.65,size*.9,size*.45,P.mint,P.ink,seed+1931);
    txt(c,'财',x,y-size*1.38,size*.4,P.gold,0,seed+1932,'center');
    for(let i=0;i<2;i++){
      const xx=x+Math.cos(t*2+i*Math.PI)*size*1.3, yy=y+Math.sin(t*2+i*Math.PI)*size*.45;
      c.beginPath();[[-1,-.4],[-.65,.5],[.65,.5],[1,-.4],[.4,0],[0,-.35],[-.4,0]].forEach(([a,b],j)=>j?c.lineTo(xx+a*size*.28,yy+b*size*.28):c.moveTo(xx+a*size*.28,yy+b*size*.28));c.closePath();c.fillStyle=P.gold;c.fill();c.strokeStyle=P.ink;c.lineWidth=1.2;c.stroke();
      lightning(c,xx,yy-size*.35,size*.16,P,seed+1940+i);
    }
  }
  if(level>=6){
    c.save();c.translate(x,y);c.scale(size/32,size/32);
    if(level===6){
      tear(c,-30,-34,60,10,P.pale,P.ink,seed+1960);wobblyLine(c,25,-31,40,-18,P.red,4,seed+1961);txt(c,'厨',0,-29,9,P.red,0,seed+1962,'center');
      wobblyLine(c,24,14,48,-20,P.button,2,seed+1963);for(let i=0;i<3;i++)wobblyBlob(c,35+i*5,-2-i*7,7,4,i%2?P.gold:P.red,P.ink,seed+1964+i,'oval',1.2);
    }
    if(level===7){
      wobblyLine(c,-24,-26,23,-27,P.mint,3,seed+1970);for(const xx of [-20,0,20])star(c,xx,-40-Math.abs(xx)*.1,9,P.gold,P.ink,seed+1971+xx);
      const by=-42+Math.sin(t*2)*4;wobblyLine(c,20,15,48,by+15,P.soft,1,seed+1972);wobblyBlob(c,48,by,12,17,P.mint,P.ink,seed+1973,'pear',1.7);star(c,48,by,5,P.gold,P.ink,seed+1974);
    }
    if(level===8){
      wobblyBlob(c,0,-4,42,46,null,'#6899a4',seed+1980,'oval',2.5);wobblyLine(c,-23,-35,-10,-42,P.pale,4,seed+1981);tear(c,-29,34,58,8,P.mint,P.ink,seed+1982);drawCrown(c,0,-56,20,P,seed+1983);
      for(let i=0;i<2;i++){const a=t*.8+i*Math.PI,px=Math.cos(a)*56,py=Math.sin(a)*22;wobblyBlob(c,px,py,9,9,i?P.mint:P.pink,P.ink,seed+1984+i,'oval',1);wobblyBlob(c,px,py,15,4,null,P.gold,seed+1986+i,'oval',1);star(c,-px,-py-26,5,P.gold,P.ink,seed+1988+i);}
    }
    c.restore();
  }
}
export const doodle = { P, wobblyLine, wobblyBlob, tear, txt, coin, star, lightning, heart,
  paperGrain, drawHamster, drawMergePig, frame(value){boil=value;} };

// Shared wanted-poster illustration. It never touches the live stage or its FX.
export function drawBountyPig(c, { time=0, hitAge=Infinity, reduced=false, defeated=false, skin='classic', tier=1, specId='boss' }={}) {
  c.save();
  const impact=hitAge>=0&&hitAge<.3, bounce=reduced?0:impact?Math.sin(hitAge*65)*5*(1-hitAge/.3):Math.sin(time*3)*2;
  c.translate(140+bounce,66);
  c.rotate(reduced?0:Math.sin(time*4)*.025);
  c.scale(1,defeated ? .7 : 1);
  drawPigPreview(c,'boss',true,0,0,1.05);
  // Small ink props give each daily debtor a different silhouette.
  if(specId==='landlord'){
    wobblyBlob(c,49,-8,8,8,null,P.ink,881,'oval',2);
    for(let i=0;i<3;i++){wobblyLine(c,46+i*5,-1,46+i*5,18,P.gold,3,882+i);wobblyLine(c,46+i*5,15,51+i*5,15,P.ink,2,885+i);}
  }else if(specId==='milktea'){
    tear(c,40,0,20,25,P.pale,P.ink,888);wobblyLine(c,50,0,55,-16,P.red,3,889);
  }else if(specId==='pie'){
    wobblyBlob(c,51,8,15,8,P.gold,P.ink,890,'oval',2);wobblyLine(c,43,5,55,10,P.ink,1,891);
  }else if(specId==='cart'){
    tear(c,35,0,29,18,P.mint,P.ink,892);for(const x of [41,59])wobblyBlob(c,x,23,4,4,P.ink,null,893+x);
  }else if(specId==='v50'||specId==='coupon'){
    tear(c,37,-8,29,30,P.pale,P.ink,895);txt(c,specId==='v50'?'50':'满减',51,7,12,P.red,0,896,'center');
  }
  c.restore();
  if(hitAge>=0&&hitAge<.65){
    c.save();
    const t=reduced ? .3 : hitAge/.65;
    c.globalAlpha=1-t;
    for(let i=0;i<(defeated?16:7);i++){
      const angle=i*2.399,x=140+Math.cos(angle)*(24+t*90),y=57+Math.sin(angle)*(20+t*48)+t*t*18;
      if(i%3===0)star(c,x,y,5,P.gold,P.ink,900+i);
      else {wobblyBlob(c,x,y,5,6,P.gold,P.ink,900+i,'oval',1);wobblyLine(c,x,y-3,x,y+3,P.ink,1,920+i);}
    }
    c.restore();
    if(!reduced)DoodleStage.prototype.drawWeapon.call({time:hitAge,hitMark:{skin,tier,paw:false,x:140,y:62,z:0,time:0}},c,{});
  }
}
