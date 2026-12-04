// Shared by drawing, picking, camera navigation and deterministic geometry tests.
export const W = 360, H = 470, WORLD_W = 650;
export const CAMERA_MAX = WORLD_W - W;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const depthScale = z => { const t=clamp((z+2.35)/4.6,0,1);return (1-t)*.82+t*1.32; };
export const spot = (x, z) => ({ x: WORLD_W / 2 + x * 54, y: 246 + z * 79 });
export const coverScale = cover => depthScale(cover.z) * ({ big: 1.38, med: 1, small: .78 }[cover.sizeTier] || 1);
export const sizeOf = type => type === 'boss' ? 39 * 1.45 : type === 'baby' ? 26 : type === 'gold' ? 42 : type === 'runner' ? 35 : type === 'bomb' ? 37 : 39;
export const pigLift = type => sizeOf(type) * .45 + (type === 'runner' ? 37 : type === 'baby' ? 15 : 25);

// Shared obstacle silhouettes keep spawning and pointer picking in agreement.
const COVER_HEIGHTS = {tub:70,towel:89,duck:82,bed:63,basin:69,slipper:81,bottle:87,heater:89,sign:102,mjtable:85,tile:105,mug:90,seeds:67,fan:103,stool:64,catstatue:102,thermos:108,lantern:115,dumbbell:76,treadmill:112,yogaball:91,protein:105,scale:75,rope:91,rack:110,jug:103,sandbag:125,pot:75,beef:82,tripe:80,sauce:72,bench:89,apron:107,icejelly:88,chopsticks:113,neon:99,grill:105,marketumbrella:111,menuboard:100,traindoor:115,ticketmachine:115,routeboard:112,carousel:125,clawmachine:115,balloonbooth:110,basketball:99,ticketbooth:105,rocket:140,moondome:95,radar:100,solar:110,vine:120,chair:109,surfboard:130,fridge:115,palm:106,hollow:93,boxes:104,shelf:113,monitor:87,umbrella:114,castle:130,cat:82,cactus:79,mushroom:70};
export function coverBounds(cover) {
  const p=spot(cover.x,cover.z),d=coverScale(cover),height=(COVER_HEIGHTS[cover.kind]||60)*d;
  return {x:p.x,y:p.y-height*.47,rx:(cover.kind==='bush'||cover.kind==='fern'?63:46)*d,ry:height*.55};
}

export class PanoramaCamera {
  constructor(reduced = false) { this.x = CAMERA_MAX / 2; this.velocity = 0; this.target = null; this.dragging = false; this.reduced = reduced; }
  begin() { this.dragging = true; this.target = null; this.velocity = 0; }
  drag(dx, dt = 1 / 60) {
    const before = this.x;
    this.x = clamp(this.x - dx, 0, CAMERA_MAX);
    this.velocity = clamp((this.x - before) / Math.max(.008, dt), -1100, 1100);
  }
  end() { this.dragging = false; if (this.reduced) this.velocity = 0; }
  goTo(x) { this.target = clamp(x, 0, CAMERA_MAX); this.velocity = 0; this.dragging = false; if (this.reduced) { this.x = this.target; this.target = null; } }
  reset() { this.x = CAMERA_MAX / 2; this.velocity = 0; this.target = null; this.dragging = false; }
  update(dt) {
    if (this.dragging) return;
    if (this.target !== null) {
      this.x += (this.target - this.x) * (1 - Math.exp(-dt * 11));
      if (Math.abs(this.target - this.x) < .2) { this.x = this.target; this.target = null; }
    } else if (Math.abs(this.velocity) > 1) {
      const decay = Math.exp(-dt * 7);
      this.x = clamp(this.x + this.velocity * (1 - decay) / 7, 0, CAMERA_MAX);
      this.velocity *= decay;
      if (this.x === 0 || this.x === CAMERA_MAX) this.velocity = 0;
    }
  }
}
