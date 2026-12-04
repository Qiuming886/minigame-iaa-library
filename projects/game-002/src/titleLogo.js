import { iconSVG, drawIcon, traceVector } from './icons.js';
// Original stroke lettering. These are drawn coordinates, never font outlines.
const GLYPHS=[
  'M 6 8 Q 23 23 8 44 M 7 27 L 21 16 M 9 3 Q 25 21 22 48 L 14 49 M 30 8 L 51 7 M 30 27 L 50 26 M 27 47 L 54 46 M 41 9 L 40 46',
  'M 4 8 L 25 7 M 17 9 Q 16 20 5 30 M 11 24 L 23 24 L 22 47 L 11 47 Z M 32 7 L 54 7 M 32 7 L 32 48 L 55 48 M 39 19 L 49 19 L 49 36 L 39 36 Z M 44 12 L 44 43',
  'M 28 4 L 29 44 Q 30 52 20 48 M 14 20 Q 11 33 4 39 M 41 19 Q 45 30 53 36',
  'M 4 8 Q 18 19 6 33 M 5 25 L 18 15 M 7 3 Q 24 21 19 49 L 12 48 M 29 10 L 48 10 M 38 4 L 38 24 M 27 24 L 55 23 M 51 7 Q 46 24 26 35 M 34 33 L 51 33 L 51 49 L 33 49 Z M 35 41 L 49 41',
  'M 7 5 L 3 17 M 6 11 L 22 11 M 3 25 L 23 25 M 14 12 L 14 45 M 4 34 L 5 48 L 24 48 L 23 34 M 30 7 L 53 7 M 36 3 L 36 12 M 47 3 L 47 12 M 29 17 L 38 17 L 38 25 L 29 25 Z M 44 17 L 54 17 L 54 25 L 44 25 Z M 33 29 L 27 38 M 34 31 L 34 50 M 35 33 L 54 33 M 34 41 L 53 41 M 34 49 L 55 49 M 43 30 L 43 49'
];
const STAMP=[
  'M 2 22 L 3 3 L 16 3 L 16 23 L 11 22 M 4 10 L 15 10 M 4 16 L 15 16',
  'M 8 2 L 10 5 M 2 6 L 20 6 M 3 7 L 2 23 M 8 10 L 18 9 M 8 10 L 8 21 L 13 19 M 8 15 L 19 15 M 14 10 Q 14 22 21 22 M 12 24 L 16 24',
  'M 1 7 L 11 7 M 6 3 L 6 23 L 2 22 M 1 12 L 3 15 M 11 11 L 8 16 M 1 20 L 11 14 M 15 3 L 12 11 M 15 7 L 22 7 M 20 8 Q 20 18 12 23 M 14 10 Q 15 19 22 23',
  'M 7 2 L 3 7 M 6 4 L 17 4 L 13 9 M 3 10 L 20 10 L 20 18 L 4 18 M 4 14 L 20 14 M 6 21 Q 6 27 18 23 M 2 21 L 1 24 M 12 20 L 14 22 M 20 21 L 23 24'
];
const transforms=GLYPHS.map((_,i)=>({x:18+i*59,y:48+(i%2?2:-2),angle:[-5,3,-3,3,-2][i]}));
// Optical weight compensation keeps counters open in the denser 猪 / 罐.
const WEIGHTS=[13,12,14,10,8.5];
const HIGHLIGHTS=['M 30 6 L 38 6','M 4 6 L 13 5','M 27 5 L 27 14','M 29 8 L 35 8','M 30 5 L 35 5'];
const SPARKLES=[{kind:'coin',x:42,y:10,size:20},{kind:'sparkle',x:104,y:15,size:15},{kind:'sparkle',x:317,y:103,size:16}];
export function titleLogoSVG(){
  const letters=GLYPHS.map((d,i)=>{const a=transforms[i];return `<g transform="translate(${a.x} ${a.y}) rotate(${a.angle} 28 26)"><g class="logo-letter" style="--letter:${i}"><path d="${d}" stroke="#865031" stroke-width="${WEIGHTS[i]+1}" transform="translate(1 4)"/><path d="${d}" stroke="#73462e" stroke-width="${WEIGHTS[i]}"/><path d="${d}" stroke="${i%2?'#ffcf65':'#f8a2ad'}" stroke-width="${WEIGHTS[i]*.69}" transform="translate(-.7 -1)"/><path d="${HIGHLIGHTS[i]}" stroke="#fff8e7" stroke-width="2.6" transform="translate(-1 -2)"/></g></g>`;}).join('');
  return `<svg class="title-logo" viewBox="0 0 340 126" role="img" aria-label="狂砸小猪罐，月底救急"><title>狂砸小猪罐 · 月底救急</title><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M 9 43 Q 4 36 10 31 L 21 40 M 303 42 L 317 31 Q 326 38 316 49" fill="#f295a8" stroke="#73462e" stroke-width="3"/><path d="M 11 114 Q 147 124 322 113" stroke="#f4cd58" stroke-width="4"/>${letters}<g transform="translate(224 8) rotate(9 50 14)"><g class="logo-stamp" stroke="#bd4843"><path d="M 0 0 L 103 1 L 102 30 L 1 29 Z" stroke-width="2.5"/>${STAMP.map((d,i)=>`<path d="${d}" transform="translate(${4+i*24} 2) scale(.9)" stroke-width="1.9"/>`).join('')}</g></g></g><g transform="translate(151 7) scale(.7)">${iconSVG('pig')}</g>${SPARKLES.map((s,i)=>`<g transform="translate(${s.x} ${s.y}) scale(${s.size/28})"><g class="logo-sparkle" style="--spark:${i}">${iconSVG(s.kind)}</g></g>`).join('')}</svg>`;
}
export function drawTitleLogo(c,x,y,width,time=0,reducedMotion=false){
  const t=reducedMotion?0:time;
  c.save();c.translate(x,y);c.scale(width/340,width/340);c.lineJoin='round';c.lineCap='round';
  traceVector(c,'M 9 43 Q 4 36 10 31 L 21 40 M 303 42 L 317 31 Q 326 38 316 49');c.fillStyle='#f295a8';c.fill();c.strokeStyle='#73462e';c.lineWidth=3;c.stroke();
  GLYPHS.forEach((d,i)=>{
    const a=transforms[i],wave=reducedMotion?0:Math.sin(t*2.4-i*.65)*3;
    c.save();c.translate(a.x+28,a.y+26+wave);c.rotate(a.angle*Math.PI/180);c.translate(-28,-26);
    c.save();c.translate(1,4);traceVector(c,d);c.strokeStyle='#865031';c.lineWidth=WEIGHTS[i]+1;c.stroke();c.restore();
    traceVector(c,d);c.strokeStyle='#73462e';c.lineWidth=WEIGHTS[i];c.stroke();c.translate(-.7,-1);traceVector(c,d);c.strokeStyle=i%2?'#ffcf65':'#f8a2ad';c.lineWidth=WEIGHTS[i]*.69;c.stroke();
    traceVector(c,HIGHLIGHTS[i]);c.strokeStyle='#fff8e7';c.lineWidth=2.6;c.stroke();c.restore();
  });
  c.save();c.translate(224,8);c.rotate(.157+(reducedMotion?0:Math.sin(t*2)*.025));const pulse=1+(reducedMotion?0:Math.sin(t*2)*.018);c.scale(pulse,pulse);c.strokeStyle='#bd4843';c.lineWidth=2.5;traceVector(c,'M 0 0 L 103 1 L 102 30 L 1 29 Z');c.stroke();
  STAMP.forEach((d,i)=>{c.save();c.translate(4+i*24,2);c.scale(.9,.9);traceVector(c,d);c.lineWidth=1.9;c.stroke();c.restore();});c.restore();
  drawIcon(c,'pig',151,7,20);
  SPARKLES.forEach((s,i)=>{c.save();c.globalAlpha=reducedMotion?1:.65+.35*Math.sin(t*2.8+i);drawIcon(c,s.kind,s.x,s.y+(reducedMotion?0:Math.sin(t*2+i)*2),s.size);c.restore();});c.restore();
}
