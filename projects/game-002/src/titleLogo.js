import { iconSVG, drawIcon, traceVector } from './icons.js';

// Commercial-free SIL OFL ZCOOL KuaiLe (站酷快乐体) vector glyph outlines for 暴富小猪罐.
const GLYPHS = {"暴": "M 62.1 64.2 L 67.1 70.9 L 56.3 79.0 L 84.2 83.9 L 82.6 93.1 L 54.2 88.1 L 55.7 79.5 L 54.5 80.4 L 52.1 77.3 L 52.5 89.0 L 48.1 93.9 L 33.1 95.0 L 32.3 85.6 L 43.0 84.8 L 42.3 66.4 L 51.8 66.1 L 51.9 70.5 L 61.1 63.6 L 58.5 62.1 L 34.5 64.4 L 33.2 65.4 L 41.6 71.8 L 41.2 79.5 L 11.8 97.1 L 7.0 89.1 L 30.3 75.1 L 26.8 72.5 L 31.1 66.9 L 10.3 82.0 L 4.7 74.4 L 16.0 66.2 L 9.3 66.8 L 8.5 57.4 L 28.6 55.5 L 28.8 52.0 L 15.6 52.8 L 15.0 43.4 L 29.2 42.5 L 29.3 40.4 L 28.2 40.5 L 23.5 37.8 L 20.3 31.0 L 10.0 32.4 L 8.7 23.0 L 16.2 22.0 L 12.3 13.6 L 16.6 7.0 L 74.2 7.0 L 78.7 13.1 L 72.5 32.8 L 68.5 36.0 L 60.3 36.9 L 60.5 40.3 L 74.3 39.4 L 75.0 48.9 L 61.1 49.8 L 61.2 52.4 L 85.3 50.1 L 86.2 59.5 L 74.6 60.6 L 87.2 67.8 L 82.6 75.9 L 62.1 64.2 Z M 25.9 20.7 L 57.3 16.5 L 58.6 25.9 L 30.1 29.7 L 30.6 30.8 L 64.5 27.0 L 67.7 16.4 L 24.0 16.4 L 25.9 20.7 Z M 38.7 41.8 L 51.1 41.0 L 50.9 38.0 L 38.8 39.3 L 38.7 41.8 Z M 38.2 54.6 L 51.9 53.3 L 51.7 50.4 L 38.3 51.3 L 38.2 54.6 Z", "富": "M 72.1 35.7 L 75.0 25.3 L 17.6 24.0 L 18.3 36.0 L 8.8 36.7 L 7.7 19.5 L 12.6 14.4 L 41.0 15.1 L 40.3 12.4 L 49.6 10.0 L 50.9 15.3 L 81.3 16.0 L 85.7 22.0 L 81.2 38.2 L 72.1 35.7 Z M 20.7 27.0 L 67.2 26.0 L 67.5 35.5 L 21.0 36.5 L 20.7 27.0 Z M 23.3 58.4 L 18.6 53.7 L 18.6 42.3 L 23.3 37.5 L 67.5 38.3 L 72.1 43.9 L 70.1 54.5 L 65.5 58.4 L 23.3 58.4 Z M 61.5 48.9 L 61.7 47.7 L 28.1 47.2 L 28.1 48.9 L 61.5 48.9 Z M 6.2 74.4 L 11.9 74.0 L 12.7 64.4 L 17.5 60.0 L 74.6 60.8 L 79.3 65.3 L 80.5 87.7 L 75.8 92.7 L 15.5 94.0 L 10.6 88.9 L 11.0 83.6 L 6.8 83.9 L 6.2 74.4 Z M 21.5 73.3 L 36.6 72.2 L 37.1 69.9 L 21.8 69.7 L 21.5 73.3 Z M 44.6 81.2 L 44.1 83.9 L 70.7 83.3 L 70.1 70.2 L 46.7 70.0 L 46.4 71.5 L 63.6 70.3 L 64.2 79.8 L 44.6 81.2 Z M 20.5 84.4 L 34.4 84.1 L 34.8 81.9 L 20.6 82.9 L 20.5 84.4 Z", "小": "M 23.0 83.6 L 45.3 73.5 L 40.3 12.8 L 49.7 12.0 L 54.9 76.0 L 52.2 80.6 L 27.0 92.1 L 23.0 83.6 Z M 4.9 70.3 L 21.9 32.4 L 30.5 36.3 L 13.4 74.1 L 4.9 70.3 Z M 60.8 41.9 L 68.5 36.4 L 87.0 62.5 L 79.4 68.0 L 60.8 41.9 Z", "猪": "M 52.7 94.9 L 47.7 90.9 L 46.2 80.7 L 37.5 83.0 L 35.2 73.9 L 44.8 71.3 L 43.6 62.7 L 35.8 68.7 L 30.0 61.2 L 52.7 43.7 L 37.0 43.3 L 37.3 33.9 L 51.9 34.2 L 52.9 24.9 L 39.7 26.0 L 38.8 16.7 L 54.0 15.4 L 54.7 8.7 L 64.0 9.7 L 63.5 14.6 L 79.0 13.2 L 79.8 22.5 L 62.5 24.0 L 61.4 34.4 L 64.5 34.5 L 81.5 21.3 L 87.3 28.7 L 79.4 34.8 L 89.7 35.0 L 89.5 44.4 L 67.6 44.0 L 58.6 51.0 L 84.7 48.9 L 89.7 54.0 L 85.9 88.4 L 81.5 92.5 L 52.7 94.9 Z M 26.1 32.5 L 27.8 47.9 L 32.7 44.9 L 37.5 53.0 L 28.9 58.2 L 31.3 80.8 L 29.3 85.0 L 14.3 95.5 L 8.9 87.8 L 21.7 79.0 L 20.0 63.5 L 8.4 70.5 L 3.5 62.5 L 18.9 53.2 L 17.3 38.6 L 7.8 45.3 L 2.4 37.5 L 13.5 29.8 L 3.2 21.2 L 9.3 13.9 L 21.6 24.2 L 30.2 18.2 L 35.5 25.9 L 26.1 32.5 Z M 52.8 60.9 L 53.9 68.9 L 74.2 63.4 L 76.5 72.5 L 55.3 78.2 L 56.3 85.2 L 76.9 83.7 L 79.7 58.7 L 52.8 60.9 Z", "罐": "M 36.9 15.7 L 43.3 15.6 L 43.1 12.9 L 52.6 12.0 L 52.9 15.3 L 69.7 14.9 L 70.7 10.2 L 80.0 12.2 L 79.4 14.7 L 86.5 14.5 L 86.6 24.0 L 77.4 24.2 L 53.8 24.8 L 53.9 26.0 L 44.5 26.9 L 44.3 25.1 L 37.1 25.2 L 36.9 15.7 Z M 27.3 31.6 L 26.7 41.2 L 33.6 40.7 L 34.4 50.2 L 26.1 50.8 L 24.5 76.9 L 25.7 76.6 L 25.7 65.2 L 34.5 65.2 L 32.6 63.2 L 46.0 50.0 L 42.0 49.7 L 37.6 45.1 L 37.1 32.5 L 42.2 27.6 L 58.7 29.0 L 63.1 34.2 L 61.7 46.4 L 56.7 50.6 L 48.0 50.1 L 53.7 55.7 L 48.8 60.6 L 48.2 89.9 L 38.7 89.6 L 39.1 70.0 L 35.2 66.0 L 35.2 89.5 L 25.7 89.5 L 25.7 86.4 L 9.2 89.7 L 3.5 85.0 L 4.1 60.2 L 13.6 60.5 L 13.1 79.2 L 14.8 78.9 L 16.5 51.5 L 8.6 52.1 L 7.9 42.6 L 17.1 41.9 L 17.7 31.6 L 12.5 31.6 L 10.1 36.5 L 1.6 32.2 L 11.1 13.0 L 19.6 17.2 L 17.2 22.1 L 33.7 22.1 L 33.7 31.6 L 27.3 31.6 Z M 54.7 54.7 L 60.8 54.3 L 59.9 52.7 L 68.0 47.9 L 64.0 43.6 L 64.0 32.2 L 68.2 27.5 L 85.2 25.6 L 90.4 31.2 L 87.6 45.4 L 82.6 49.2 L 68.5 48.4 L 68.0 47.9 L 71.4 53.7 L 86.1 52.7 L 86.6 61.4 L 73.9 62.2 L 73.8 64.2 L 85.2 63.4 L 85.9 71.9 L 73.6 72.7 L 73.6 74.0 L 84.4 73.1 L 85.1 81.6 L 73.3 82.6 L 73.3 85.0 L 88.0 84.6 L 88.1 93.0 L 52.2 93.7 L 52.1 85.4 L 63.7 85.2 L 63.8 83.4 L 54.6 84.1 L 53.9 75.6 L 64.0 74.8 L 64.0 73.3 L 54.9 73.9 L 54.2 65.4 L 64.3 64.8 L 64.3 62.7 L 55.2 63.2 L 54.7 54.7 Z M 79.1 39.5 L 79.7 35.7 L 73.5 36.5 L 73.5 39.1 L 79.1 39.5 Z M 52.7 40.9 L 53.1 38.0 L 46.7 37.5 L 46.9 40.5 L 52.7 40.9 Z"};
const LETTERS = [
  { char: '暴', x: 96, y: 12, scale: 0.54, angle: -6, gold: true },
  { char: '富', x: 186, y: 12, scale: 0.54, angle: 5, gold: true },
  { char: '小', x: 52, y: 66, scale: 0.62, angle: -5, gold: false },
  { char: '猪', x: 138, y: 63, scale: 0.64, angle: 2, gold: false },
  { char: '罐', x: 224, y: 66, scale: 0.62, angle: 5, gold: false }
];
const SPARKLES = [
  { kind: 'coin', x: 54, y: 18, size: 22 },
  { kind: 'sparkle', x: 262, y: 16, size: 17 },
  { kind: 'sparkle', x: 22, y: 92, size: 14 },
  { kind: 'sparkle', x: 302, y: 82, size: 15 }
];

export function titleLogoSVG() {
  const letters = LETTERS.map((l, i) => {
    const d = GLYPHS[l.char], cx = 50, cy = 50;
    return `<g transform="translate(${l.x} ${l.y}) scale(${l.scale}) rotate(${l.angle} ${cx} ${cy})"><g class="logo-letter" style="--letter:${i}">
      <path d="${d}" transform="translate(0 7)" fill="#8e6a54" fill-opacity=".22" stroke="#8e6a54" stroke-opacity=".22" stroke-width="26"/>
      <path d="${d}" fill="#fffdf8" stroke="#fffdf8" stroke-width="25"/>
      <path d="${d}" fill="url(#${l.gold ? 'logo-gold' : 'logo-pink'})" stroke="#633a25" stroke-width="7.5" paint-order="stroke fill"/>
    </g></g>`;
  }).join('');
  return `<svg class="title-logo" viewBox="0 0 340 138" role="img" aria-label="暴富小猪罐"><title>暴富小猪罐</title><defs><linearGradient id="logo-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffe98a"/><stop offset="100%" stop-color="#f7b044"/></linearGradient><linearGradient id="logo-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffbfd2"/><stop offset="100%" stop-color="#f2749a"/></linearGradient></defs><g stroke-linejoin="round" stroke-linecap="round">${letters}</g><g class="logo-stamp" transform="translate(170 22) scale(.01)" opacity="0">${iconSVG('pig')}</g>${SPARKLES.map((s, i) => `<g transform="translate(${s.x} ${s.y}) scale(${s.size / 24})"><g class="logo-sparkle" style="--spark:${i}">${iconSVG(s.kind)}</g></g>`).join('')}</svg>`;
}

export function drawTitleLogo(c, x, y, width, time = 0, reducedMotion = false) {
  const t = reducedMotion ? 0 : time;
  c.save(); c.translate(x, y); c.scale(width / 340, width / 340); c.lineJoin = 'round'; c.lineCap = 'round';
  LETTERS.forEach((l, i) => {
    const d = GLYPHS[l.char], wave = reducedMotion ? 0 : Math.sin(t * 2.4 - i * 0.65) * 2.6;
    c.save();
    c.translate(l.x, l.y + wave);
    c.scale(l.scale, l.scale);
    c.translate(50, 50); c.rotate(l.angle * Math.PI / 180); c.translate(-50, -50);
    c.save(); c.translate(0, 7); c.globalAlpha = 0.22; traceVector(c, d); c.strokeStyle = '#8e6a54'; c.lineWidth = 26; c.stroke(); c.fillStyle = '#8e6a54'; c.fill(); c.restore();
    traceVector(c, d); c.strokeStyle = '#fffdf8'; c.lineWidth = 25; c.stroke(); c.fillStyle = '#fffdf8'; c.fill();
    traceVector(c, d); c.strokeStyle = '#633a25'; c.lineWidth = 7.5; c.stroke();
    c.fillStyle = l.gold ? '#f9be55' : '#f588a8'; c.fill();
    c.restore();
  });
  SPARKLES.forEach((s, i) => {
    c.save(); c.globalAlpha = reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(t * 2.8 + i);
    drawIcon(c, s.kind, s.x, s.y + (reducedMotion ? 0 : Math.sin(t * 2 + i) * 2), s.size); c.restore();
  });
  c.restore();
}
