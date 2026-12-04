const COLORS = ['#f4cd58', '#f295a8', '#8ecfc0', '#d66a60', '#e9ac76', '#93a7a0'];
const rand = (a, b) => a + Math.random() * (b - a);

export class VFX2D {
  constructor(canvas, { width, height, dpr } = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.items = []; this.lines = []; this.coins = []; this.comboframe = 0;
    this.reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
    this.resize(width,height,dpr); this.onResize=()=>this.resize(); globalThis.window?.addEventListener?.('resize',this.onResize);
  }
  get transitioning(){return !!this.transition;}
  coinTransition(onMidpoint){
    if(this.transition)return false;
    const hues=['#f8d868','#f2be3c','#ffe588'];
    this.transition={age:0,midpoint:false,onMidpoint,coins:Array.from({length:32},(_,i)=>{
      const col=i%6,row=Math.floor(i/6),nx=(col+.5)/6+rand(-.06,.06);
      return {
        x:Math.max(.05,Math.min(.95,nx)),
        row,
        // Staggered heights above the top edge so coins pour continuously like real gravity rain.
        startY:-24-row*64-rand(0,36),
        vy0:rand(460,680),
        gravity:rand(4600,5600),
        size:rand(.85,1.25),
        phase:rand(0,Math.PI*2),
        spin:rand(-5.5,5.5),
        hue:hues[i%3],
        spark:i%3===0
      };
    })};
    return true;
  }
  updateTransition(dt){
    const tr=this.transition;if(!tr)return;
    const DURATION=.55,MID=.24;
    tr.age+=Math.max(0,Number.isFinite(dt)?dt:0);
    if(!tr.midpoint&&tr.age>=MID-1e-8){tr.midpoint=true;const callback=tr.onMidpoint;tr.onMidpoint=null;callback?.();}
    if(tr.age>=DURATION-1e-8){this.transition=null;return;}
    const c=this.ctx,t=tr.age/DURATION;
    c.save();
    // Subtle warm paper dim only at peak coin density so the cut is invisible without flashing yellow.
    const veil=Math.sin(Math.min(1,t)*Math.PI);
    c.globalAlpha=this.reducedMotion?veil*.88:veil*.42;
    c.fillStyle='#f6eedb';c.fillRect(0,0,this.w,this.h);
    const baseR=Math.min(34,Math.max(20,this.w/12));
    for(const p of tr.coins){
      const radius=baseR*p.size;
      const elapsed=tr.age;
      const y=this.reducedMotion
        ?(p.row+.5)*this.h/6
        :p.startY+p.vy0*elapsed+.5*p.gravity*elapsed*elapsed;
      if(!this.reducedMotion&&(y<-radius*3||y>this.h+radius*3))continue;
      const vy=p.vy0+p.gravity*elapsed;
      const x=p.x*this.w;
      const alpha=this.reducedMotion?veil:1;
      // 1) Vertical falling speed-streaks trailing straight ABOVE the coin -> unmistakable downward gravity!
      if(!this.reducedMotion){
        const streak=Math.min(72,vy*.036);
        c.save();c.globalAlpha=.34;c.lineCap='round';
        c.strokeStyle='#fff8e0';c.lineWidth=radius*.38;
        c.beginPath();c.moveTo(x,y-radius*.7);c.lineTo(x,y-radius*.7-streak);c.stroke();
        c.strokeStyle='#e5a938';c.lineWidth=2;
        c.beginPath();c.moveTo(x-radius*.42,y-radius*.5);c.lineTo(x-radius*.42,y-radius*.5-streak*.7);c.stroke();
        c.beginPath();c.moveTo(x+radius*.42,y-radius*.5);c.lineTo(x+radius*.42,y-radius*.5-streak*.6);c.stroke();
        c.restore();
      }
      // 2) Chunky 3D-rimmed hand-drawn gold coin tumbling downward.
      c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(this.reducedMotion?.08:p.phase+elapsed*p.spin);
      // Warm bronze coin edge thickness for weight.
      c.beginPath();c.arc(2.5,3.5,radius*.82,0,Math.PI*2);c.fillStyle='#b67924';c.fill();c.strokeStyle='#2b2420';c.lineWidth=2;c.stroke();
      // Main gold face + inner rim + ¥ emblem.
      this.shape(c,'coin',radius,p.hue);
      // Specular shine arc.
      c.beginPath();c.arc(-radius*.22,-radius*.22,radius*.22,Math.PI*1.1,Math.PI*1.65);c.strokeStyle='#fffdf2';c.lineWidth=2.2;c.lineCap='round';c.stroke();
      c.restore();
      if(p.spark&&!this.reducedMotion){
        c.save();c.globalAlpha=.88;c.translate(x+radius*.78,y-radius*.65);
        this.shape(c,'spark',6.5,'#fffdf2');c.restore();
      }
    }
    c.restore();
  }
  coinFlight(x, y, tx, ty, count = 8, onArrive = null) {
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI * .9, -Math.PI * .1), sp = rand(95, 220);
      this.coins.push({
        x, y, sx: x, sy: y, tx, ty,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 45,
        age: -i * .032, popLife: rand(.24, .34), flyLife: rand(.36, .48),
        cx: 0, cy: 0, phase: 'pop', size: rand(9.5, 12.5),
        rot: rand(-.4, .4), vr: rand(-9, 9), onArrive, index:i
      });
    }
    this.coins = this.coins.slice(-70);
  }
  celebrate(x,y){
    for(let i=0;i<(this.reducedMotion?12:54);i++){
      const angle=-Math.PI+(i%27)/26*Math.PI,speed=rand(100,300);
      this.items.push({type:i%3?'confetti':'coin',x:x+rand(-24,24),y,vx:this.reducedMotion?0:Math.cos(angle)*speed,vy:this.reducedMotion?0:Math.sin(angle)*speed-90,age:0,life:1.4,size:rand(6,11),rotation:rand(-1,1),vr:rand(-5,5),hue:COLORS[i%COLORS.length]});
    }
    this.items.push({type:'winStamp',x,y:y-55,age:0,life:1.4,rotation:-.12,size:44,hue:'#bd4843'});
  }
  resize(width,height,dpr) {
    const r=this.canvas.getBoundingClientRect?.();
    const d=Math.max(1,Math.min(2,dpr||globalThis.window?.devicePixelRatio||this.dpr||1));
    this.dpr=d;this.w=width||r?.width||this.w||this.canvas.width||360;this.h=height||r?.height||this.h||this.canvas.height||640;
    this.canvas.width=Math.round(this.w*d);this.canvas.height=Math.round(this.h*d);
    this.ctx.setTransform(d,0,0,d,0,0);
  }
  destroy(){this.transition=null;globalThis.window?.removeEventListener?.('resize',this.onResize);}
  burst(x, y, mode = 'hit', combo = 0, amount = 0) {
    if (['shieldBreak','trapHit','trapDeflect'].includes(mode)) {
      const hue=mode==='shieldBreak'?'#a6d3ed':mode==='trapHit'?'#ed4548':'#f4cd58';
      this.items.push({type:'ring',x,y,age:0,life:.34,size:mode==='trapHit'?78:64,hue});
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,speed=rand(100,185);
        this.items.push({type:mode==='trapHit'?'bolt':mode==='trapDeflect'?'star':'spark',x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-60,age:0,life:.52,size:rand(7,12),rotation:angle,vr:rand(-6,6),hue});
      }
      const label=mode==='shieldBreak'?'铛! 破防!':mode==='trapHit'?'背黑锅! -2秒':'反杀老板!';
      this.text(Math.max(92,Math.min(this.w-92,x)),y-57,label,mode==='trapHit'?25:24,hue,true);
      this.items=this.items.slice(-140);return;
    }
    const huge = mode === 'bigbreak'|| mode === 'blast', broken = huge || mode === 'break';
    const n = huge ? mode === 'blast'? 18 : 14 : broken ? 8 : mode === 'flush'? 3 : 4;
    if(mode!=='flush'){
      this.items.push({type:'impactStar',x,y,age:0,life:.18,size:broken?38:29,hue:'#f4cd58'});
      for(let i=0;i<3;i++)this.items.push({type:'speedline',x,y,age:0,life:.16,angle:-Math.PI*.85+i*Math.PI*.31,size:55,hue:'#2b2420'});
    }
    this.items.push({ type: 'ring', x, y, age: 0, life: .34, size: huge ? 125 : broken ? 82 : 55, hue: mode === 'paw'? '#f295a8': '#f4cd58'});
    if (huge) for (let i = 0; i < 5; i++) this.items.push({ type: 'speedline', x, y, age: 0, life: .25, angle: i*Math.PI*2/5, size: 90, hue: '#f4cd58'});
    const types = ['star', 'spark', 'bolt', 'heart', 'paw'];
    for (let i = 0; i < n; i++) {
      const angle = i*Math.PI*2/n + rand(-.22,.22), speed = rand(85, huge ? 330 : 220);
      let type = types[i % types.length];
      if (mode === 'paw'&& i % 3 === 0) type = 'paw';
      if (combo > 10 && i % 4 === 0) type = 'bolt';
      this.items.push({ type, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 80,
        age: 0, life: rand(.42, .72), size: rand(7, huge ? 19 : 14),
        rotation: rand(-1, 1), vr: rand(-8, 8), hue: COLORS[i % COLORS.length] });
    }
    if (mode !== 'flush') this.text(x + (x < this.w/2 ? 80 : -80), y - 62, broken ? '碎了!': mode === 'paw'? '啪!': '砰!', huge ? 30 : 23);
    if (amount) this.text(x + (x < this.w/2 ? 84 : -84), y - 89, '+¥'+ Math.round(amount), 20, '#e9b448');
    this.items = this.items.slice(-140);
  }
  text(x, y, label, size = 38, hue = '#c75255', priority = false) {
    const words=this.items.filter(item=>item.type==='text');
    if(words.length>=2){const replace=words.find(item=>!item.priority);if(!replace&&!priority)return;this.items.splice(this.items.indexOf(replace||words[0]),1);}
    this.items.push({ type: 'text', x, y, label, size, hue, priority, vx: rand(-15, 15), vy: -48, age: 0, life: .74, rotation: rand(-.12, .12), vr: rand(-.25, .25) });
  }
  whiff(x,y) {
    this.items.push({type:'dustRing',x,y,age:0,life:.3,size:19,hue:'#a2a09b'});
    for(let i=0;i<3;i++)this.items.push({type:'dust',x:x+(i-1)*7,y,vx:(i-1)*21,vy:-28-i*7,
      age:0,life:.32,size:2.5+i*.4,rotation:0,vr:.5,hue:'#aaa7a0'});
    this.items.push({type:'whiffText',x,y:y-17,label:'空!',size:14,hue:'#79614c',vx:0,vy:-24,age:0,life:.42,rotation:-.08,vr:0});
    this.items=this.items.slice(-140);
  }
  rustle(x,y) {
    for (let i=0;i<3;i++) {
      const angle=i*2.2, speed=rand(55,110);
      this.items.push({type:'leaf',x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-70,
        age:0,life:rand(.4,.7),size:rand(6,10),rotation:angle,vr:rand(-4,4),hue:i%2?'#8ecfc0':'#c4a478'});
    }
  }
  creature(x,y,type){
    this.items.push({type:'creature',creature:type,x,y,vx:rand(80,130)*(x<this.w/2?1:-1),vy:-125,age:0,life:.9,size:12,rotation:0,vr:5,hue:type==='frog'?'#83ad80':type==='crab'?'#dd8e75':'#f2adbd'});
    this.text(x+(x<this.w/2?65:-65),y-49,'咦?',18,'#b75e58');
  }
  trail(x1, y1, x2, y2, fury = false) {
    this.lines.push({ x1, y1, x2, y2, age: 0, life: .24, fury });
    if(Math.random()<.25)this.items.push({ type: fury ? 'paw': 'spark', x: x2, y: y2, vx: rand(-30,30), vy: -45, age: 0, life: .38, size: 7, rotation: 0, vr: 3, hue: fury?'#f295a8':'#f4cd58'});
  }
  update(dt, combo = 0, fever = 0) {
    const c = this.ctx; c.clearRect(0, 0, this.w, this.h);
    this.comboframe += dt;
    if (combo >= 10) this.frenzy(c, combo);
    if (fever > 0) this.feverFrame(c);
    this.lines = this.lines.filter(p => p.age < p.life);
    for (const l of this.lines) {
      l.age += dt; c.save(); c.globalAlpha = 1 - l.age / l.life;
      c.lineCap = 'round'; c.strokeStyle = '#2b2420'; c.lineWidth = 12;
      c.beginPath(); c.moveTo(l.x1, l.y1); c.lineTo(l.x2, l.y2); c.stroke();
      c.strokeStyle = '#f295a8'; c.lineWidth = 9; c.stroke();
      c.strokeStyle = '#f4cd58'; c.lineWidth = 3; c.stroke();
      if(l.fury){c.strokeStyle='#8ecfc0';c.lineWidth=2;c.beginPath();c.moveTo(l.x1,l.y1+8);c.lineTo(l.x2,l.y2+8);c.stroke()}
      c.restore();
    }
    this.items = this.items.filter(p => p.age < p.life);
    for (const p of this.items) {
      p.age += dt; if (p.age < 0) continue;
      const q = p.age / p.life;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 230 * dt; p.rotation += p.vr * dt; }
      c.save(); c.translate(p.x + Math.sin(p.age*39)*.65, p.y + Math.cos(p.age*31)*.65); c.rotate(p.rotation || 0); c.globalAlpha = q < .72 ? 1 : (1 - q) / .28;
      if(p.type==='winStamp'){
        const scale=this.reducedMotion?1:Math.min(1.08,.5+q*5);c.scale(scale,scale);c.strokeStyle=p.hue;c.lineWidth=4;c.strokeRect(-109,-37,218,74);
        c.strokeRect(-104,-32,208,64);c.font='900 44px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=p.hue;c.fillText('还清了！',0,1);
      } else if(p.type==='confetti'){
        c.fillStyle=p.hue;c.strokeStyle='#2b2420';c.lineWidth=1.4;c.beginPath();c.moveTo(-p.size,0);c.lineTo(p.size*.7,-4);c.lineTo(p.size,3);c.lineTo(-p.size*.6,6);c.closePath();c.fill();c.stroke();
      } else if (p.type === 'dustRing') {
        c.globalAlpha*=.45*(1-q);c.beginPath();c.ellipse(0,0,p.size*(.35+q),p.size*(.12+q*.3),0,0,Math.PI*2);
        c.strokeStyle=p.hue;c.lineWidth=1;c.stroke();
      } else if(p.type === 'whiffText') {
        c.globalAlpha*=.7;c.font=`700 ${p.size}px "Kaiti","STKaiti",cursive`;c.textAlign='center';c.fillStyle=p.hue;c.fillText(p.label,0,0);
      } else if (p.type === 'speedline') {
        const start = p.size * (.3 + q * .43), end = p.size * (.92 + q * .12);
        c.rotate(p.angle); c.lineCap = 'round'; c.beginPath(); c.moveTo(start, 0); c.lineTo(end, 0);
        c.strokeStyle = p.hue; c.lineWidth = (p.hue === '#2a1812'? 3.5 : 6) * (1-q); c.stroke();
      } else if (p.type === 'ring') {
        const r=p.size*(q*.88+.08);c.beginPath();for(let i=0;i<=24;i++){const a=i*Math.PI/12,rr=r*(1+Math.sin(i*7+p.x)*.025);i?c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):c.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}c.strokeStyle='#2b2420';c.lineWidth=3*(1-q);c.stroke();c.strokeStyle=p.hue;c.lineWidth=2*(1-q);c.stroke();
      } else if(p.type==='impactStar'){
        this.shape(c,'star',p.size*(1-q*.35),p.hue,6);
      } else if (p.type === 'burst') {
        this.shape(c, 'star', p.size * (1 - q), '#f4cd58', 10);
      } else if (p.type === 'creature') {
        c.fillStyle=p.hue;c.strokeStyle='#2b2420';c.lineWidth=1.5;
        if(p.creature==='butterfly'){c.beginPath();c.ellipse(-8,0,8,6,-.3,0,7);c.ellipse(8,0,8,6,.3,0,7);c.fill();c.stroke();c.fillRect(-1,-7,2,14)}
        else {c.beginPath();c.ellipse(0,0,11,8,0,0,7);c.fill();c.stroke();for(const dx of [-7,7]){c.beginPath();c.arc(dx,-7,3,0,7);c.fill();c.stroke();c.fillStyle='#2b2420';c.fillRect(dx,-8,2,2);c.fillStyle=p.hue}}
      } else if (p.type === 'text') {
        const scale = q < .14 ? .4 + q / .14 * .75 : 1 + Math.sin(Math.min(1, q) * Math.PI) * .08;
        c.scale(scale, scale); c.font = `900 ${p.size}px "Kaiti","STKaiti","HanziPen SC",cursive`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.strokeStyle = '#2b2420'; c.lineWidth = 5; c.strokeText(p.label, 0, 0);
        c.fillStyle = p.hue; c.fillText(p.label, -1, -1);
      } else this.shape(c, p.type, p.size * (q < .12 ? .5 + q * 5 : 1), p.hue);
      c.restore();
    }
    this.coins = this.coins.filter(coin => {
      coin.age += dt;
      if (coin.age < 0) return true;
      if (coin.phase === 'pop') {
        coin.x += coin.vx * dt; coin.y += coin.vy * dt; coin.vy += 540 * dt; coin.rot += coin.vr * dt;
        if (coin.y > coin.sy + 18 && coin.vy > 0) { coin.y = coin.sy + 18; coin.vy *= -.42; coin.vx *= .78; }
        if (coin.age >= coin.popLife) {
          coin.phase = 'fly'; coin.age = 0; coin.sx = coin.x; coin.sy = coin.y;
          coin.cx = (coin.sx + coin.tx) * .5 + rand(-55, 55);
          coin.cy = Math.min(coin.sy, coin.ty) - rand(18, 56);
        }
      } else {
        const u = Math.min(1, coin.age / coin.flyLife), e = u * u * (3 - 2 * u), inv = 1 - e;
        coin.x = inv * inv * coin.sx + 2 * inv * e * coin.cx + e * e * coin.tx;
        coin.y = inv * inv * coin.sy + 2 * inv * e * coin.cy + e * e * coin.ty;
        coin.rot += coin.vr * dt * .6;
        if (u >= 1) {
          this.items.push({ type: 'spark', x: coin.tx + rand(-6, 6), y: coin.ty + rand(-4, 4), vx: rand(-25, 25), vy: rand(-35, 10), age: 0, life: .28, size: rand(6, 9), rotation: rand(-1, 1), vr: 6, hue: '#f4cd58'});
          if (coin.onArrive) coin.onArrive(coin.index);
          return false;
        }
      }
      c.save(); c.translate(coin.x, coin.y); c.rotate(coin.rot);
      const scale = coin.phase === 'fly'? 1 - Math.min(1, coin.age / coin.flyLife) * .25 : 1;
      c.scale(scale, scale);
      this.shape(c, 'coin', coin.size, '#f4cd58');
      c.restore();
      return true;
    });
    this.updateTransition(dt);
  }
  feverFrame(c) {
    const time = this.reducedMotion ? 0 : this.comboframe;
    c.save(); c.lineCap = 'round';
    for (let i=0;i<6;i++) {
      const inset=4+i*3;
      c.strokeStyle=COLORS[(i+Math.floor(time*7))%COLORS.length]; c.lineWidth=2;
      c.beginPath();
      for(let j=0;j<=24;j++) {
        const y=inset+(this.h-inset*2)*j/24,wiggle=Math.sin(j*2+Math.floor(time*7)) * 2;
        j?c.lineTo(inset+wiggle,y):c.moveTo(inset+wiggle,y);
      }
      c.stroke();c.beginPath();c.moveTo(this.w-inset,inset);c.lineTo(this.w-inset+2,this.h-inset);c.stroke();
      c.beginPath();c.moveTo(inset,inset);c.lineTo(this.w-inset,inset+2);c.moveTo(inset,this.h-inset);c.lineTo(this.w-inset,this.h-inset-2);c.stroke();
    }
    for(let i=0;i<10;i++) {
      c.save();c.translate(i%2?this.w-17:17,30+(i*73+time*35)%(this.h-60));c.rotate(Math.sin(time*3+i)*.4);
      this.shape(c,'star',8+i%3,'#f4cd58');c.restore();
    }
    c.font=`900 ${Math.min(30,this.w/12)}px Kaiti, STKaiti, cursive`;c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#2b2420';c.lineWidth=4;c.strokeText('暴富 FEVER！',this.w/2,this.h*.28);
    c.fillStyle='#f4cd58';c.fillText('暴富 FEVER！',this.w/2,this.h*.28);c.restore();
  }
  frenzy(c, combo) {
    c.save(); c.globalAlpha = Math.min(.25, .07 + combo / 200); c.strokeStyle = combo >= 35 ? '#f295a8': '#f4cd58'; c.lineWidth = 2;
    c.strokeRect(5, 6, this.w - 11, this.h - 12);
    for (let i = 0; i < 8; i++) {
      const y = (i * 57 + this.comboframe * 160) % this.h; c.beginPath();
      const left = i % 2 === 0; c.moveTo(left ? -10 : this.w + 10, y); c.lineTo(left ? 40 : this.w - 40, y - 38); c.stroke();
    } c.restore();
  }
  shape(c, type, s, color, points = 5) {
    c.beginPath();
    if (type === 'star'|| type === 'spark') {
      const n = type === 'spark'? 4 : points;
      for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? s * (type === 'spark'? .16 : .46) : s; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
    } else if (type === 'leaf') { c.moveTo(-s,0); c.quadraticCurveTo(-s*.2,-s*.8,s,0); c.quadraticCurveTo(-s*.2,s*.7,-s,0); c.closePath();
    } else if (type === 'bolt') { c.moveTo(-s*.1,-s); c.lineTo(s*.6,-s*.22); c.lineTo(s*.15,-s*.12); c.lineTo(s*.42,s); c.lineTo(-s*.58,s*.04); c.lineTo(-s*.08,-s*.04); c.closePath();
    } else if (type === 'heart') { c.moveTo(0,s*.85); c.bezierCurveTo(-s*1.5,-s*.08,-s*.65,-s*1.1,0,-s*.45); c.bezierCurveTo(s*.65,-s*1.1,s*1.5,-s*.08,0,s*.85); c.closePath();
    } else if (type === 'crown') { c.moveTo(-s,-s*.5); c.lineTo(-s*.6,s*.25); c.lineTo(0,-s*.7); c.lineTo(s*.6,s*.25); c.lineTo(s,-s*.5); c.lineTo(s*.75,s*.75); c.lineTo(-s*.75,s*.75); c.closePath();
    } else if (type === 'paw') { c.ellipse(0,s*.37,s*.68,s*.5,0,0,7); for (const [x,y] of [[-.7,-.5],[-.23,-.85],[.32,-.82],[.77,-.42]]) { c.moveTo(x*s+s*.2,y*s); c.ellipse(x*s,y*s,s*.21,s*.26,0,0,7); } }
    else if (type === 'coin') { c.arc(0,0,s*.8,0,7); }
    else if (type === 'sweat') { c.moveTo(0,-s); c.bezierCurveTo(s*1.2,0,s*.7,s,0,s); c.bezierCurveTo(-s*.7,s,-s*1.2,0,0,-s); }
    else if (type === 'anger') { for (let i = 0; i < 4; i++) { const a=i*Math.PI/2; c.moveTo(Math.cos(a)*s*.2,Math.sin(a)*s*.2); c.lineTo(Math.cos(a)*s,Math.sin(a)*s); } }
    else if (type === 'swirl') { for(let i=0;i<28;i++){const a=i*.38,r=s*(1-i/32),x=Math.cos(a)*r,y=Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y)} }
    else if (type === 'dust') { c.moveTo(-s,0);c.bezierCurveTo(-s*.3,-s*.5,s*.3,-s*.2,s,0);c.bezierCurveTo(s*.25,s*.45,-s*.5,s*.36,-s,0);c.closePath(); }
    else { c.moveTo(-s*.7,-s); c.bezierCurveTo(s*1.4,-s*.1,-s*1.4,s*.1,s*.7,s); c.lineTo(s*.2,s*.7); c.bezierCurveTo(-s*.5,0,s*.5,0,-s*.7,-s); }
    if(type==='swirl'){c.lineCap='round';c.strokeStyle='#2b2420';c.lineWidth=Math.max(2,s*.19);c.stroke();c.strokeStyle=color;c.lineWidth=Math.max(1,s*.11);c.stroke();return}
    c.lineJoin = 'round'; if(type==='dust'){c.fillStyle=color;c.globalAlpha*=.45;c.fill();c.strokeStyle=color;c.lineWidth=.7;c.stroke();return;} c.strokeStyle = '#2b2420'; c.lineWidth = Math.max(2,s*.13); c.stroke(); c.fillStyle = color; c.fill();
    c.save();c.globalAlpha*=.35;c.translate(2,-2);c.strokeStyle=color;c.lineWidth=Math.max(1,s*.15);c.stroke();c.restore();
    if (type === 'coin') { c.fillStyle = '#2b2420'; c.font = `900 ${s}px "Kaiti",cursive`; c.textAlign='center'; c.textBaseline='middle'; c.fillText('¥',0,1); }
    if (type === 'paw') { c.fillStyle = '#ffadd3'; c.beginPath(); c.ellipse(0,s*.34,s*.4,s*.27,0,0,7); c.fill(); }
  }
}
