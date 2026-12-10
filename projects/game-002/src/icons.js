// One set of hand-drawn vector paths for inline SVG and the native Canvas host.
const ink = '#2b2420', gold = '#f4cd58', pink = '#f295a8', cream = '#fff8e7', mint = '#8ecfc0';
const path = (d, fill = 'none') => ({ d, fill });
const oval = (x,y,rx,ry,fill) => path(`M ${x-rx} ${y} C ${x-rx} ${y-ry*1.34} ${x+rx} ${y-ry*1.34} ${x+rx} ${y} C ${x+rx} ${y+ry*1.34} ${x-rx} ${y+ry*1.34} ${x-rx} ${y} Z`,fill);
export const ICONS = Object.freeze({
  gear:[path('M 9 2 L 15 2 L 16 6 L 20 5 L 23 10 L 20 13 L 22 17 L 18 21 L 14 19 L 11 23 L 6 21 L 6 17 L 2 15 L 3 9 L 7 8 Z',cream),oval(12,12,4,4,gold)],
  back:[path('M 10 4 L 2 12 L 10 20 M 3 12 L 16 12 Q 22 12 21 20')],
  coin:[oval(12,12,9,9,gold),path('M 8 7 L 12 12 L 16 7 M 8 12 L 16 12 M 8 15 L 16 15 M 12 12 L 12 18')],
  bolt:[path('M 14 2 L 4 14 L 11 13 L 9 22 L 21 9 L 14 10 Z',gold)],
  home:[path('M 5 11 L 4 21 L 20 20 L 19 10 Z',cream),path('M 2 12 L 12 3 L 22 12',pink),path('M 10 21 L 10 14 L 15 14 L 15 20',mint)],
  map:[path('M 2 5 L 9 3 L 16 6 L 22 3 L 21 21 L 15 23 L 8 20 L 2 22 Z',mint),path('M 9 3 L 8 20 M 16 6 L 15 23 M 5 14 L 7 10 M 11 12 L 13 15 M 17 14 L 19 10')],
  gift:[path('M 4 10 L 21 10 L 20 22 L 4 21 Z',pink),path('M 2 7 L 22 7 L 22 11 L 2 11 Z',gold),path('M 12 7 L 12 21 M 12 7 C 1 8 5 -2 12 7 C 19 -2 24 8 12 7')],
  book:[path('M 2 4 Q 7 2 12 5 Q 17 2 22 4 L 21 21 Q 17 19 12 22 Q 7 19 3 21 Z',cream),path('M 12 5 L 12 21'),oval(7,11,3,3,pink),path('M 16 8 L 19 8 M 16 12 L 19 12 M 16 16 L 19 16')],
  music:[path('M 9 17 L 9 5 L 21 2 L 21 15 M 9 9 L 21 6'),oval(5,18,4,3,mint),oval(17,16,4,3,pink)],
  muted:[path('M 9 17 L 9 5 L 21 2 L 21 15'),oval(5,18,4,3,mint),path('M 3 2 L 22 22')],
  reset:[path('M 5 9 C 9 -1 23 3 21 14 C 20 23 7 24 3 17 M 5 2 L 5 9 L 12 10',cream)],
  mallet:[path('M 10 11 L 15 11 L 14 22 Q 12 23 10 22 Z','#d4a275'),path('M 3 5 Q 3 3 6 3 L 18 3 Q 21 3 21 5 L 21 11 Q 21 13 18 13 L 6 13 Q 3 13 3 11 Z',gold),path('M 6 3 L 6 13 M 18 3 L 18 13')],
  tub:[path('M 3 12 L 21 12 Q 21 21 16 21 L 8 21 Q 3 20 3 12 Z',mint),path('M 2 12 L 22 12 M 6 21 L 5 23 M 18 21 L 19 23'),oval(8,8,4,3,cream),oval(15,5,3,3,cream),oval(20,8,2,2,cream)],
  broom:[path('M 15 2 L 9 14'),path('M 7 11 L 14 15 L 11 23 L 1 18 Z',gold),path('M 6 15 L 4 19 M 9 16 L 7 21 M 12 16 L 10 21')],
  apple:[path('M 12 8 C 3 1 -1 14 6 21 Q 9 24 12 21 Q 16 24 20 18 C 25 8 17 3 12 8 Z',pink),path('M 12 7 L 13 2 M 14 4 Q 18 0 21 3 Q 18 7 14 4',mint),path('M 6 10 Q 4 13 6 16')],
  video:[path('M 2 4 L 22 3 L 21 21 L 3 21 Z',cream),path('M 9 7 L 17 12 L 9 17 Z',pink),path('M 3 7 L 5 7 M 3 17 L 5 17 M 19 6 L 21 6 M 19 18 L 21 18')],
  crown:[path('M 2 5 L 7 10 L 12 3 L 17 10 L 22 5 L 19 20 L 5 21 Z',gold),path('M 6 17 L 18 16')],
  sparkle:[path('M 12 2 L 15 8 L 22 10 L 17 15 L 18 22 L 12 18 L 5 22 L 7 14 L 2 9 L 9 8 Z',gold)],
  pen:[path('M 3 16 L 16 2 L 22 7 L 8 21 L 2 23 Z',gold),path('M 3 16 L 8 21 M 14 5 L 19 10 M 3 21 L 5 20')],
  pig:[path('M 4 9 L 3 2 L 10 6 M 15 6 L 21 2 L 20 10',pink),oval(12,13,10,8,pink),oval(12,16,5,3,cream),path('M 7 11 L 8 11 M 16 11 L 17 11 M 10 16 L 10 17 M 14 16 L 14 17')],
  heart:[path('M 12 21 C -4 12 1 -2 12 7 C 23 -2 28 12 12 21 Z',pink)],
  paw:[oval(12,17,7,5,pink),oval(4,9,3,4,pink),oval(11,5,3,4,pink),oval(18,7,3,4,pink)],
  grass:[path('M 2 21 L 22 21 M 5 19 Q 6 10 2 9 Q 10 9 11 17 Q 8 6 12 2 Q 17 9 15 17 Q 20 8 23 11 L 20 20',mint)],
  clock:[oval(12,12,10,10,cream),path('M 12 5 L 12 12 L 17 15')],
  shield:[path('M 3 4 L 12 1 L 22 5 L 20 15 Q 17 21 12 23 Q 5 20 3 13 Z',mint),path('M 7 12 L 11 16 L 18 8')],
  hamster:[oval(5,6,4,4,'#e9ac76'),oval(19,6,4,4,'#e9ac76'),oval(12,14,10,8,'#f2c98a'),path('M 7 12 L 8 12 M 16 12 L 17 12 M 11 15 L 13 15 M 12 16 L 12 18')],
  moon:[path('M 19 3 C 2 -2 -4 20 13 23 Q 20 23 23 16 C 12 23 7 6 19 3 Z',gold)],
  office:[path('M 3 3 L 21 4 L 20 16 L 4 16 Z',mint),path('M 12 16 L 12 21 M 6 22 L 18 22 M 7 8 L 16 8')],
  beach:[path('M 2 12 Q 10 -4 22 12 Z',pink),path('M 12 3 L 12 22 M 6 22 L 18 22 M 12 3 Q 7 7 8 12')],
  store:[path('M 3 9 L 21 9 L 21 22 L 3 22 Z',cream),path('M 4 2 L 20 2 L 23 9 L 1 9 Z',pink),path('M 6 3 L 5 9 M 12 3 L 12 9 M 18 3 L 19 9 M 9 22 L 9 14 L 15 14 L 15 22')],
  train:[path('M 5 2 Q 12 0 19 2 L 21 18 L 3 18 Z',mint),path('M 7 5 L 17 5 L 18 12 L 6 12 Z',cream),path('M 7 19 L 4 23 M 17 19 L 20 23 M 7 15 L 8 15 M 16 15 L 17 15')],
  wheel:[oval(12,10,8,8,pink),path('M 12 2 L 12 18 M 4 10 L 20 10 M 6 4 L 18 16 M 6 16 L 18 4 M 12 10 L 5 23 L 20 23 Z')],
  tile:[path('M 5 2 L 21 3 L 20 22 L 4 21 Z',cream),path('M 8 7 L 17 7 L 17 14 L 8 14 Z M 12 4 L 12 19')],
  gym:[path('M 7 12 L 17 12 M 3 7 L 7 7 L 7 18 L 3 18 Z M 17 6 L 21 6 L 21 18 L 17 18 Z',mint)],
  pot:[path('M 3 12 L 21 12 Q 22 23 12 22 Q 2 23 3 12 Z',pink),path('M 1 14 L 3 14 M 21 14 L 23 14 M 7 8 Q 4 5 8 2 M 13 8 Q 10 5 14 2 M 19 8 Q 16 5 20 2')],
  infinity:[path('M 12 12 C -2 -6 -2 30 12 12 C 26 -6 26 30 12 12')],
  lock:[path('M 7 11 L 7 7 C 7 2.5 17 2.5 17 7 L 17 11'),path('M 4 11 L 20 11 L 19 22 L 5 22 Z',gold),path('M 12 15 L 12 18')],
  roller:[path('M 4 4 Q 4 2 7 2 L 17 2 Q 20 2 20 4 L 20 9 Q 20 11 17 11 L 7 11 Q 4 11 4 9 Z',mint),path('M 20 6 L 22 6 L 22 13 L 12 13 L 12 15'),path('M 10 15 L 14 15 L 13.5 22 Q 12 23 10.5 22 Z',gold)]
});
export function iconSVG(name, className = '') {
  const parts=ICONS[name]||ICONS.sparkle;
  return `<svg class="doodle-icon ${className}" data-icon="${name}" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false" stroke="#2b2420" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${parts.map(p=>`<path d="${p.d}" fill="${p.fill}"/>`).join('')}</svg>`;
}
// Restricted local path grammar; no Path2D dependency on WeChat.
export function traceVector(c,d){
  const tokens=d.match(/[MLQCZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi)||[];
  const args={M:2,L:2,Q:4,C:6,Z:0};let i=0;
  c.beginPath();
  while(i<tokens.length){const op=tokens[i++],n=args[op];if(n===undefined)throw new Error('Unknown vector command');const a=tokens.slice(i,i+n).map(Number);i+=n;
    if(op==='M')c.moveTo(...a);if(op==='L')c.lineTo(...a);if(op==='Q')c.quadraticCurveTo(...a);if(op==='C')c.bezierCurveTo(...a);if(op==='Z')c.closePath();}
}
export function drawIcon(c,name,x,y,size=24){
  c.save();c.translate(x,y);c.scale(size/24,size/24);c.strokeStyle=ink;c.lineWidth=1.9;c.lineCap='round';c.lineJoin='round';
  for(const p of ICONS[name]||ICONS.sparkle){traceVector(c,p.d);if(p.fill!=='none'){c.fillStyle=p.fill;c.fill();}c.stroke();}c.restore();
}
export function hydrateIcons(doc){for(const el of doc.querySelectorAll?.('[data-doodle]')||[])el.innerHTML=iconSVG(el.getAttribute('data-doodle'));}
