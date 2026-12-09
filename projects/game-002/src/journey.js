import { resultWon, THEMES } from './config.js';
import { iconSVG, drawIcon } from './icons.js';
export const WIN_CELEBRATION_SECONDS = 1.4;
export function journeyFor(state){
  const from=state.stage,to=from+(resultWon(state.result)?1:0);
  const stop=n=>({stage:n,name:THEMES[(n-1)%THEMES.length].name,icon:THEMES[(n-1)%THEMES.length].icon});
  return {from:stop(from),to:stop(to),paid:resultWon(state.result)};
}
export function journeySVG(state){
  const j=journeyFor(state);
  return `<span class="journey-stop">${iconSVG(j.from.icon)}<b>第 ${j.from.stage} 关</b><small>${j.from.name}</small></span><span class="journey-path ${j.paid?'journey-paid':''}"><i class="journey-pig">${iconSVG('pig')}</i><i class="journey-star">${iconSVG('sparkle')}</i></span><span class="journey-stop">${iconSVG(j.to.icon)}<b>第 ${j.to.stage} 关</b><small>${j.to.name}</small></span>`;
}
export function drawJourney(c,state,x,y,w,elapsed=0,reduced=false){
  const j=journeyFor(state),p=j.paid?(reduced?1:Math.min(1,Math.max(0,elapsed)/1.15)):0,left=x+62,right=x+w-62;
  c.save();c.strokeStyle='#756149';c.lineWidth=2;c.setLineDash([4,5]);c.beginPath();c.moveTo(left,y+24);c.quadraticCurveTo(x+w/2,y+40,right,y+24);c.stroke();c.setLineDash([]);
  [j.from,j.to].forEach((stop,i)=>{const cx=i?x+w-35:x+35;drawIcon(c,stop.icon,cx-11,y,22);c.fillStyle='#2b2420';c.font='700 12px sans-serif';c.textAlign='center';c.fillText(`第 ${stop.stage} 关`,cx,y+38);c.font='11px sans-serif';c.fillText(stop.name,cx,y+53,72);});
  drawIcon(c,'pig',left+(right-left)*p-13,y+9-(reduced?0:Math.abs(Math.sin(p*24))*4),26);
  if(j.paid&&p>=1)drawIcon(c,'sparkle',right-7,y-7,18);c.restore();
}
