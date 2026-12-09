import { iconSVG, drawIcon } from './icons.js';

// Rounded storybook Chinese typeface stack: Yuanti SC / Hiragino Maru first for genuine plump kawaii lettering.
const FONT='"Yuanti SC","STYuanti","Hiragino Maru Gothic ProN","PingFang SC","Microsoft YaHei",sans-serif';
const LETTERS=[
  {char:'暴',x:52,y:103,size:52,angle:-5,gold:true},
  {char:'富',x:112,y:100,size:52,angle:4,gold:true},
  {char:'小',x:172,y:101,size:46,angle:-3,gold:false},
  {char:'猪',x:228,y:100,size:46,angle:3,gold:false},
  {char:'罐',x:284,y:102,size:46,angle:-4,gold:false}
];
const SPARKLES=[
  {kind:'coin',x:32,y:18,size:22},
  {kind:'sparkle',x:94,y:12,size:15},
  {kind:'sparkle',x:236,y:13,size:16},
  {kind:'coin',x:288,y:20,size:20}
];

function roundedRectPath(x,y,w,h,r){
  return `M ${x+r} ${y} H ${x+w-r} Q ${x+w} ${y} ${x+w} ${y+r} V ${y+h-r} Q ${x+w} ${y+h} ${x+w-r} ${y+h} H ${x+r} Q ${x} ${y+h} ${x} ${y+h-r} V ${y+r} Q ${x} ${y} ${x+r} ${y} Z`;
}

export function titleLogoSVG(){
  const board=roundedRectPath(14,44,312,84,26);
  const inner=roundedRectPath(21,51,298,70,20);
  const letters=LETTERS.map((l,i)=>`<g transform="translate(${l.x} ${l.y}) rotate(${l.angle})"><g class="logo-letter" style="--letter:${i}"><text x="1" y="4.5" font-size="${l.size}" fill="#6e3e26" stroke="#6e3e26" stroke-width="11">${l.char}</text><text x="0" y="0" font-size="${l.size}" fill="url(#${l.gold?'logo-gold':'logo-pink'})" stroke="#5c3522" stroke-width="9.5">${l.char}</text></g></g>`).join('');
  const scallops=Array.from({length:11},(_,i)=>`<circle cx="${38+i*26.4}" cy="46" r="14" fill="${i%2?'#ffd8e4':'#ffedf3'}"/>`).join('');
  const mascot=`<g transform="translate(170 37)"><g class="logo-stamp">
    <ellipse cx="-19" cy="-16" rx="7" ry="10" transform="rotate(-24 -19 -16)" fill="#ffb4c8" stroke="#5c3522" stroke-width="2.2"/>
    <ellipse cx="19" cy="-16" rx="7" ry="10" transform="rotate(24 19 -16)" fill="#ffb4c8" stroke="#5c3522" stroke-width="2.2"/>
    <ellipse cx="0" cy="-1" rx="28" ry="21" fill="#ffc4d4" stroke="#5c3522" stroke-width="2.4"/>
    <path d="M -11 -21 L -8 -32 L -1 -25 L 5 -34 L 11 -25 L 17 -31 L 14 -20 Z" fill="#ffd866" stroke="#5c3522" stroke-width="2" stroke-linejoin="round"/>
    <path d="M -13 -4 Q -10 -9 -7 -4 M 7 -4 Q 10 -9 13 -4" fill="none" stroke="#5c3522" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="-17" cy="3" rx="4.5" ry="2.6" fill="#ff89a8" opacity=".75"/>
    <ellipse cx="17" cy="3" rx="4.5" ry="2.6" fill="#ff89a8" opacity=".75"/>
    <ellipse cx="0" cy="4" rx="10" ry="6.8" fill="#ff9bb5" stroke="#5c3522" stroke-width="1.9"/>
    <circle cx="-3.5" cy="4" r="1.5" fill="#5c3522"/><circle cx="3.5" cy="4" r="1.5" fill="#5c3522"/>
    <ellipse cx="-20" cy="11" rx="7" ry="5" fill="#ffb4c8" stroke="#5c3522" stroke-width="2"/>
    <ellipse cx="20" cy="11" rx="7" ry="5" fill="#ffb4c8" stroke="#5c3522" stroke-width="2"/>
  </g></g>`;
  const flowers=`<g transform="translate(24 118)"><ellipse cx="-7" cy="2" rx="7" ry="4" transform="rotate(-28 -7 2)" fill="#a8d59b" stroke="#5c3522" stroke-width="1.5"/><circle cx="2" cy="0" r="5.5" fill="#fffaf0" stroke="#5c3522" stroke-width="1.5"/><circle cx="2" cy="0" r="2.2" fill="#ffd666"/></g><g transform="translate(316 54)"><ellipse cx="6" cy="-4" rx="6.5" ry="3.6" transform="rotate(24 6 -4)" fill="#a8d59b" stroke="#5c3522" stroke-width="1.5"/><circle cx="-1" cy="1" r="5" fill="#fffaf0" stroke="#5c3522" stroke-width="1.5"/><circle cx="-1" cy="1" r="2" fill="#ff9db4"/></g>`;
  return `<svg class="title-logo" viewBox="0 0 340 138" role="img" aria-label="暴富小猪罐"><title>暴富小猪罐</title><defs><linearGradient id="logo-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff09e"/><stop offset="55%" stop-color="#ffd057"/><stop offset="100%" stop-color="#f5a638"/></linearGradient><linearGradient id="logo-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffd2df"/><stop offset="55%" stop-color="#ff97b5"/><stop offset="100%" stop-color="#f06d95"/></linearGradient><clipPath id="board-clip"><path d="${board}"/></clipPath></defs><path d="${board}" transform="translate(0 5)" fill="#b89572" opacity=".48"/><path d="${board}" fill="#fff9ee" stroke="#5c3522" stroke-width="2.6"/><g clip-path="url(#board-clip)">${scallops}<path d="M 14 58 Q 170 64 326 58" fill="none" stroke="#f0b6c6" stroke-width="1.6"/></g><path d="${inner}" fill="none" stroke="#e4cfa8" stroke-width="1.5" stroke-dasharray="5 4"/>${mascot}<g font-family='${FONT}' font-weight="900" text-anchor="middle" stroke-linejoin="round" paint-order="stroke fill">${letters}</g>${flowers}<g transform="translate(159 24) scale(.01)" opacity="0">${iconSVG('pig')}</g>${SPARKLES.map((s,i)=>`<g transform="translate(${s.x} ${s.y}) scale(${s.size/24})"><g class="logo-sparkle" style="--spark:${i}">${iconSVG(s.kind)}</g></g>`).join('')}</svg>`;
}

function drawRounded(c,x,y,w,h,r){
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
}

export function drawTitleLogo(c,x,y,width,time=0,reducedMotion=false){
  const t=reducedMotion?0:time;
  c.save();c.translate(x,y);c.scale(width/340,width/340);c.lineJoin='round';c.lineCap='round';
  // Shadow + cream signboard plaque
  c.save();c.globalAlpha=.48;drawRounded(c,14,49,312,84,26);c.fillStyle='#b89572';c.fill();c.restore();
  drawRounded(c,14,44,312,84,26);c.fillStyle='#fff9ee';c.fill();c.strokeStyle='#5c3522';c.lineWidth=2.6;c.stroke();
  c.save();drawRounded(c,14,44,312,84,26);c.clip();
  for(let i=0;i<11;i++){c.beginPath();c.arc(38+i*26.4,46,14,0,Math.PI*2);c.fillStyle=i%2?'#ffd8e4':'#ffedf3';c.fill();}
  c.restore();
  c.save();c.setLineDash?.([5,4]);drawRounded(c,21,51,298,70,20);c.strokeStyle='#e4cfa8';c.lineWidth=1.5;c.stroke();c.restore();
  // Peeking crowned pink piggy mascot
  const bob=reducedMotion?0:Math.sin(t*2.2)*2;
  c.save();c.translate(170,37+bob);
  for(const side of [-1,1]){c.save();c.translate(side*19,-16);c.rotate(side*.42);c.beginPath();c.ellipse(0,0,7,10,0,0,Math.PI*2);c.fillStyle='#ffb4c8';c.fill();c.strokeStyle='#5c3522';c.lineWidth=2.2;c.stroke();c.restore();}
  c.beginPath();c.ellipse(0,-1,28,21,0,0,Math.PI*2);c.fillStyle='#ffc4d4';c.fill();c.strokeStyle='#5c3522';c.lineWidth=2.4;c.stroke();
  c.beginPath();c.moveTo(-11,-21);c.lineTo(-8,-32);c.lineTo(-1,-25);c.lineTo(5,-34);c.lineTo(11,-25);c.lineTo(17,-31);c.lineTo(14,-20);c.closePath();c.fillStyle='#ffd866';c.fill();c.strokeStyle='#5c3522';c.lineWidth=2;c.stroke();
  c.beginPath();c.ellipse(0,4,10,6.8,0,0,Math.PI*2);c.fillStyle='#ff9bb5';c.fill();c.strokeStyle='#5c3522';c.lineWidth=1.9;c.stroke();
  for(const side of [-1,1]){c.beginPath();c.ellipse(side*20,11,7,5,0,0,Math.PI*2);c.fillStyle='#ffb4c8';c.fill();c.strokeStyle='#5c3522';c.lineWidth=2;c.stroke();}
  c.restore();
  // Puffy rounded 5-character lettering
  c.textAlign='center';c.textBaseline='alphabetic';
  LETTERS.forEach((l,i)=>{
    const wave=reducedMotion?0:Math.sin(t*2.4-i*.65)*2.8;
    c.save();c.translate(l.x,l.y+wave);c.rotate(l.angle*Math.PI/180);c.font=`900 ${l.size}px ${FONT}`;
    c.strokeStyle='#6e3e26';c.lineWidth=11;c.strokeText(l.char,1,4.5);c.fillStyle='#6e3e26';c.fillText(l.char,1,4.5);
    c.strokeStyle='#5c3522';c.lineWidth=9.5;c.strokeText(l.char,0,0);
    c.fillStyle=l.gold?'#ffd057':'#ff97b5';c.fillText(l.char,0,0);
    c.restore();
  });
  SPARKLES.forEach((s,i)=>{
    c.save();c.globalAlpha=reducedMotion?1:.65+.35*Math.sin(t*2.8+i);
    drawIcon(c,s.kind,s.x,s.y+(reducedMotion?0:Math.sin(t*2+i)*2),s.size);c.restore();
  });
  c.restore();
}
