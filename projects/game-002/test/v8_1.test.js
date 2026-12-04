import test from 'node:test';
import assert from 'node:assert/strict';
import { DoodleStage, SWING_DURATION, SWING_IMPACT, HIT_STOP, weaponPose } from '../src/doodleStage.js';
import { W, H, WORLD_W, PanoramaCamera, depthScale, sizeOf, pigLift, spot } from '../src/panorama.js';
import { GameAudio } from '../src/audio.js';
import { VFX2D } from '../src/vfx2d.js';
import { GameModel } from '../src/model.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function canvasContext(){
  const c={calls:[],depth:0,globalAlpha:1};
  return new Proxy(c,{get(o,key){
    if(key in o)return o[key];
    return (...args)=>{
      for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),`${String(key)}: ${arg}`);
      if(key==='save')o.depth++;
      if(key==='restore'){o.depth--;assert.ok(o.depth>=0);}
      o.calls.push([key,...args]);
    };
  },set(o,key,value){if(typeof value==='number')assert.ok(Number.isFinite(value));o[key]=value;return true;}});
}
function stage(width=390,height=500){
  const s=Object.create(DoodleStage.prototype);
  Object.assign(s,{time:0,camera:new PanoramaCamera(),state:{skills:{weapon:0},fury:0},
    canvas:{getBoundingClientRect:()=>({left:12,top:144,width,height})}});
  return s;
}

for(const mode of ['hit','break','cover','miss'])test(`${mode}: left, centre and right finger coordinates land exactly at the flat striking face`,()=>{
  for(const width of [375,390])for(const cameraX of [0,145,290])for(const screenFraction of [.08,.5,.92])for(let level=0;level<=10;level++){
    const s=stage(width);s.camera.x=cameraX;s.state.skills.weapon=level;
    const cx=12+width*screenFraction,cy=365,world=s.worldPoint(cx,cy),target=spot(world.x,world.z);
    s.swingAt(world.x,world.z,mode);
    assert.equal(s.hitMark.mode,mode);assert.equal(s.hitMark.side,screenFraction<.3?-1:1);
    const p=weaponPose(s.hitMark,SWING_IMPACT+.001);
    assert.equal(p.contact,true);assert.equal(p.angle,0);
    near(p.x,target.x);near(p.y+p.face*p.d,target.y);
    const screen=s.project(world.x,0,world.z);near(screen.x,cx);near(screen.y,cy);
    // Compression is centred on the sole: the sole remains exactly at target.
    const soleY=p.face+(p.face-p.face)*(1-p.squash);near(p.y+soleY*p.d,target.y);
  }
});

test('toy swing has 32° preparation, a fast exact impact, 28ms contact hold and mode-specific elastic recoil',()=>{
  assert.equal(SWING_DURATION,.24);
  const h={x:150,y:300,z:0,tier:1,side:1,mode:'hit'};
  const first=weaponPose(h,0),raised=weaponPose(h,SWING_IMPACT*.45),contact=weaponPose(h,SWING_IMPACT+.00001),rebound=weaponPose(h,.24*.76);
  near(first.angle-raised.angle,32*Math.PI/180);assert.ok(raised.y<first.y);
  assert.ok(weaponPose(h,SWING_IMPACT-.001).y>raised.y);assert.ok(weaponPose(h,SWING_IMPACT-.001).angle>raised.angle,'right-hand downstroke rotates clockwise');assert.equal(contact.angle,0);assert.equal(contact.squash,.2);
  assert.equal(weaponPose(h,SWING_IMPACT+HIT_STOP-.0001).contact,true);
  assert.equal(weaponPose(h,SWING_IMPACT+HIT_STOP+.0001).contact,false);
  const cover=weaponPose({...h,mode:'cover'},.24*.76),miss=weaponPose({...h,mode:'miss'},.24*.76);
  assert.ok(Math.abs(rebound.angle)>Math.abs(cover.angle)&&Math.abs(cover.angle)>Math.abs(miss.angle));assert.ok(rebound.squash<0);assert.equal(miss.squash,0);
  assert.ok(rebound.alpha<1);assert.equal(first.alpha,.4);assert.equal(weaponPose(h,.24),null);assert.equal(weaponPose(h,-.01),null);
});

test('all weapon tiers, fury paws, hands and modes draw finite geometry without an idle weapon or Canvas stack leaks',()=>{
  const s=stage(),c=canvasContext();s.drawWeapon(c,{});assert.equal(c.calls.length,0);
  for(const mode of ['hit','break','cover','miss'])for(const hand of [-1,1])for(const level of [0,1,3,6,9])for(const fury of [0,1]){
    s.state.skills.weapon=level;s.state.fury=fury;s.time=0;
    const x=(s.cameraX+(hand<0?40:280)-WORLD_W/2)/54;s.swingAt(x,0,mode);
    for(const q of [0,.1,.22,.35,.45,.5,.7,.9,.999]){s.time=q*SWING_DURATION;s.drawWeapon(c,{});assert.equal(c.depth,0);assert.ok(c.globalAlpha>=0&&c.globalAlpha<=1);}
  }
  c.calls=[];s.time=1;s.drawWeapon(c,{});assert.equal(c.calls.length,0);
});

test('swing direction depends on visible viewport, and the complete arc mirrors around the finger target',()=>{
  for(const cameraX of [0,145,290]){
    const s=stage();s.camera.x=cameraX;
    const left=s.worldPoint(12+39,365),right=s.worldPoint(12+351,365);
    s.swingAt(left.x,left.z,'hit');const l={...s.hitMark};s.swingAt(right.x,right.z,'hit');const r={...s.hitMark};
    for(const q of [.1,.22,.35,.45,.7,.9]){
      const a=weaponPose(l,.24*q),b=weaponPose(r,.24*q);
      near(a.x-l.x,-(b.x-r.x));near(a.y-l.y,b.y-r.y);assert.ok(a.side<0&&b.side>0);
    }
  }
});

test('larger far pigs have forgiving hit areas at both mobile widths while depth remains bounded',()=>{
  assert.deepEqual(['pink','gold','runner','bomb','baby'].map(sizeOf),[39,42,35,37,26]);
  assert.equal(depthScale(-99),.82);assert.equal(depthScale(99),1.32);
  for(const width of [375,390])for(const type of ['pink','gold','runner','crystal','disguise','bomb','baby']){
    const s=stage(width),pig={id:1,type,x:0,z:-2.35,status:'running'};s.state={pigs:[pig],covers:[]};
    const centre=spot(0,pig.z),rx=sizeOf(type)*depthScale(pig.z)*1.15;
    const cx=12+(centre.x-s.cameraX+rx+7)/W*width;
    const cy=144+(centre.y-pigLift(type)*depthScale(pig.z))/H*500;
    assert.deepEqual(s.pick(cx,cy,88),{kind:'pig',id:1});
    assert.ok((rx+9)*2/W*width>=44,'even distant babies have thumb-sized targets');
  }
});

test('whiff makes one quiet pencil ring, exactly three dust specks and small text, with no stars, trails or coins',()=>{
  const c=canvasContext(),v=Object.create(VFX2D.prototype);Object.assign(v,{ctx:c,w:390,h:693,items:[],coins:[],lines:[],comboframe:0});
  v.whiff(150,300);assert.equal(v.items.length,5);assert.equal(v.items.filter(p=>p.type==='dustRing').length,1);assert.equal(v.items.filter(p=>p.type==='dust').length,3);
  assert.ok(v.items.some(p=>p.type==='whiffText'&&p.label==='空!'&&p.size===14));
  assert.ok(v.items.every(p=>!['star','spark','coin','speedline'].includes(p.type)));assert.deepEqual(v.coins,[]);assert.deepEqual(v.lines,[]);
  for(let i=0;i<40;i++)v.update(.016);assert.equal(c.depth,0);assert.equal(v.items.length,0);assert.equal(v.coins.length,0);
});

test('miss sound is lower and shorter than ceramic hit, and cover uses a distinct rustle',()=>{
  const a=new GameAudio(),tones=[],noises=[];a.tone=(...args)=>tones.push(args);a.noise=(...args)=>noises.push(args);
  a.play('miss');const miss=tones[0];assert.ok(miss[0]<=150&&miss[1]<=.08);assert.ok(noises[0][1]<.04);
  tones.length=0;noises.length=0;a.play('hit');assert.ok(tones[0][0]>miss[0]*5);assert.ok(tones[0][1]>miss[1]);
  tones.length=0;noises.length=0;a.play('rustle');assert.ok(noises[0][0]>.1);assert.equal(tones[0][0],210);
});

test('feedback runs synchronously once, briefly renders a shattered pig, and clears visuals between rounds',()=>{
  globalThis.document={createElement:()=>({getContext:()=>canvasContext()})};globalThis.window={addEventListener(){}};
  globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:false});
  const c=canvasContext(),canvas={getContext:()=>c,getBoundingClientRect:()=>({left:0,top:0,width:390,height:500})};
  const s=new DoodleStage(canvas),g=new GameModel(null,()=>.99,1000);g.state.covers=[];g.state.pigs=[];s.sync(g.state);
  const pig={id:999,x:0,z:0,type:'pink',status:'running',hp:0,maxHp:1,phase:0},calls=[];
  s.swingAt(0,0,'break');s.deferImpact(()=>calls.push('contact'),[pig]);s.update(.05,g.state);
  assert.deepEqual(calls,['contact']);assert.ok(c.calls.some(a=>a[0]==='translate'&&a[1]===325),'destroyed pig remains visible during anticipation');
  s.update(.057,g.state);assert.deepEqual(calls,['contact']);s.update(.002,g.state);assert.deepEqual(calls,['contact']);
  s.update(.05,g.state);assert.deepEqual(calls,['contact']);assert.equal(c.depth,0);
  s.resetView();s.update(.2,g.state);assert.deepEqual(calls,['contact']);assert.equal(s.impactCues.length,0);assert.equal(s.visualHits.size,0);assert.equal(s.hitMark,null);
});
