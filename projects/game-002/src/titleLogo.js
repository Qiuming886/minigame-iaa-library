import { iconSVG, drawIcon } from './icons.js';

// Airy Japanese/Korean die-cut sticker lettering: crisp cocoa outline + creamy white sticker halo, zero clunky box.
const FONT='"Yuanti SC","STYuanti","Hiragino Maru Gothic ProN","PingFang SC","Microsoft YaHei",sans-serif';
const LETTERS=[
  {char:'暴',x:126,y:58,size:46,angle:-6,gold:true},
  {char:'富',x:214,y:58,size:46,angle:5,gold:true},
  {char:'小',x:88,y:116,size:54,angle:-5,gold:false},
  {char:'猪',x:170,y:113,size:56,angle:2,gold:false},
  {char:'罐',x:252,y:116,size:54,angle:5,gold:false}
];
const SPARKLES=[
  {kind:'coin',x:68,y:24,size:22},
  {kind:'sparkle',x:262,y:20,size:17},
  {kind:'sparkle',x:28,y:96,size:14},
  {kind:'sparkle',x:298,y:86,size:15}
];

export function titleLogoSVG(){
  const letters=LETTERS.map((l,i)=>`<g transform="translate(${l.x} ${l.y}) rotate(${l.angle})"><g class="logo-letter" style="--letter:${i}">
    <text x="0" y="5" font-size="${l.size}" fill="#9b7b66" fill-opacity=".22" stroke="#9b7b66" stroke-opacity=".22" stroke-width="17">${l.char}</text>
    <text x="0" y="0" font-size="${l.size}" fill="#fffdf8" stroke="#fffdf8" stroke-width="16">${l.char}</text>
    <text x="0" y="0" font-size="${l.size}" fill="url(#${l.gold?'logo-gold':'logo-pink'})" stroke="#663c27" stroke-width="4.8">${l.char}</text>
  </g></g>`).join('');
  return `<svg class="title-logo" viewBox="0 0 340 138" role="img" aria-label="暴富小猪罐"><title>暴富小猪罐</title><defs><linearGradient id="logo-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffe785"/><stop offset="100%" stop-color="#f7b249"/></linearGradient><linearGradient id="logo-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffb8cc"/><stop offset="100%" stop-color="#f2799c"/></linearGradient></defs><g font-family='${FONT}' font-weight="900" text-anchor="middle" stroke-linejoin="round" paint-order="stroke fill">${letters}</g><g class="logo-stamp" transform="translate(170 22) scale(.01)" opacity="0">${iconSVG('pig')}</g>${SPARKLES.map((s,i)=>`<g transform="translate(${s.x} ${s.y}) scale(${s.size/24})"><g class="logo-sparkle" style="--spark:${i}">${iconSVG(s.kind)}</g></g>`).join('')}</svg>`;
}

export function drawTitleLogo(c,x,y,width,time=0,reducedMotion=false){
  const t=reducedMotion?0:time;
  c.save();c.translate(x,y);c.scale(width/340,width/340);c.lineJoin='round';c.lineCap='round';
  c.textAlign='center';c.textBaseline='alphabetic';
  LETTERS.forEach((l,i)=>{
    const wave=reducedMotion?0:Math.sin(t*2.4-i*.65)*2.6;
    c.save();c.translate(l.x,l.y+wave);c.rotate(l.angle*Math.PI/180);c.font=`900 ${l.size}px ${FONT}`;
    c.save();c.globalAlpha=.22;c.strokeStyle='#9b7b66';c.lineWidth=17;c.strokeText(l.char,0,5);c.restore();
    c.strokeStyle='#fffdf8';c.lineWidth=16;c.strokeText(l.char,0,0);c.fillStyle='#fffdf8';c.fillText(l.char,0,0);
    c.strokeStyle='#663c27';c.lineWidth=4.8;c.strokeText(l.char,0,0);
    c.fillStyle=l.gold?'#f9bf56':'#f58ba9';c.fillText(l.char,0,0);
    c.restore();
  });
  SPARKLES.forEach((s,i)=>{
    c.save();c.globalAlpha=reducedMotion?1:.65+.35*Math.sin(t*2.8+i);
    drawIcon(c,s.kind,s.x,s.y+(reducedMotion?0:Math.sin(t*2+i)*2),s.size);c.restore();
  });
  c.restore();
}
