import { iconSVG, drawIcon, traceVector } from './icons.js';

// Shared geometry, type and palette keep the SVG and native Canvas mark aligned.
const FONT='"PingFang SC","Hiragino Sans GB","Yuanti SC","Microsoft YaHei",sans-serif';
const LETTERS=Array.from('狂砸小猪罐').map((char,i)=>({
  char,x:46+i*62,y:[96,90,88,90,96][i],angle:[-6,3,-2,3,-4][i],fill:i%2?'#ffd666':'#ff9db4'
}));
const CLOUD='M 18 111 C 0 100 5 70 24 65 C 17 43 42 30 62 41 C 72 18 106 18 122 35 C 146 14 181 19 192 35 C 215 20 244 27 254 43 C 281 26 310 41 310 62 C 336 62 342 91 324 106 C 310 126 277 117 260 120 C 219 126 194 118 170 122 C 128 128 104 118 81 122 C 56 127 30 123 18 111 Z';
const BADGE='M 16 0 L 100 0 Q 116 0 116 16 Q 116 32 100 32 L 16 32 Q 0 32 0 16 Q 0 0 16 0 Z';
const SPARKLES=[{kind:'coin',x:34,y:9,size:20},{kind:'sparkle',x:98,y:18,size:15},{kind:'sparkle',x:314,y:108,size:14}];

export function titleLogoSVG(){
  const letters=LETTERS.map((a,i)=>`<g transform="translate(${a.x} ${a.y}) rotate(${a.angle})"><g class="logo-letter" style="--letter:${i}"><text x="1" y="4.5" fill="#704128" stroke="#704128" stroke-width="11">${a.char}</text><text fill="${a.fill}" stroke="#5c3522" stroke-width="10">${a.char}</text></g></g>`).join('');
  return `<svg class="title-logo" viewBox="0 0 340 132" role="img" aria-label="狂砸小猪罐，月底救急"><title>狂砸小猪罐 · 月底救急</title><path d="${CLOUD}" fill="#fffaf0" fill-opacity=".88" stroke="#d6bfa1" stroke-width="1.8"/><g font-family='${FONT}' font-weight="900" font-size="50" text-anchor="middle" stroke-linejoin="round" paint-order="stroke fill">${letters}<g transform="translate(167 9) rotate(-3 58 16)"><g class="logo-stamp"><path d="${BADGE}" fill="#f07668" stroke="#5e3622" stroke-width="2.2"/><text x="58" y="22" font-size="18" fill="#fffaf2">月底救急</text></g></g></g><g transform="translate(289 5) scale(1.05)">${iconSVG('pig')}</g>${SPARKLES.map((s,i)=>`<g transform="translate(${s.x} ${s.y}) scale(${s.size/24})"><g class="logo-sparkle" style="--spark:${i}">${iconSVG(s.kind)}</g></g>`).join('')}</svg>`;
}

export function drawTitleLogo(c,x,y,width,time=0,reducedMotion=false){
  const t=reducedMotion?0:time;
  c.save();c.translate(x,y);c.scale(width/340,width/340);c.lineJoin='round';c.lineCap='round';
  traceVector(c,CLOUD);c.save();c.globalAlpha*=.88;c.fillStyle='#fffaf0';c.fill();c.restore();
  c.strokeStyle='#d6bfa1';c.lineWidth=1.8;c.stroke();
  c.font=`900 50px ${FONT}`;c.textAlign='center';c.textBaseline='alphabetic';
  LETTERS.forEach((a,i)=>{
    const wave=reducedMotion?0:Math.sin(t*2.4-i*.65)*3;
    c.save();c.translate(a.x,a.y+wave);c.rotate(a.angle*Math.PI/180);
    c.fillStyle=c.strokeStyle='#704128';c.lineWidth=11;c.strokeText(a.char,1,4.5);c.fillText(a.char,1,4.5);
    c.strokeStyle='#5c3522';c.fillStyle=a.fill;c.lineWidth=10;c.strokeText(a.char,0,0);c.fillText(a.char,0,0);c.restore();
  });
  c.save();c.translate(225,25);c.rotate(-3*Math.PI/180+(reducedMotion?0:Math.sin(t*2)*.017));
  const pulse=1+(reducedMotion?0:Math.sin(t*2)*.012);c.scale(pulse,pulse);c.translate(-58,-16);
  traceVector(c,BADGE);c.fillStyle='#f07668';c.fill();c.strokeStyle='#5e3622';c.lineWidth=2.2;c.stroke();
  c.font=`900 18px ${FONT}`;c.fillStyle='#fffaf2';c.fillText('月底救急',58,22);c.restore();
  drawIcon(c,'pig',289,5,25.2);
  SPARKLES.forEach((s,i)=>{c.save();c.globalAlpha*=reducedMotion?1:.65+.35*Math.sin(t*2.8+i);drawIcon(c,s.kind,s.x,s.y+(reducedMotion?0:Math.sin(t*2+i)*2),s.size);c.restore();});c.restore();
}
