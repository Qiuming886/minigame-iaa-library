// Local music files and synthesized effects share one lifecycle. Timers only fill a short AudioContext
// clock window; oscillator start times never depend on requestAnimationFrame.
export const BGM_MODES = Object.freeze({ play: 112, rush: 120, chill: 84 });
export const SFX_KINDS = Object.freeze(['hit','paw','crit','break','coin','coinLand','coinShower','uiClick','miss','rustle','flush','bomb','stamp','win','lose','scratch','jackpot','capture','merge','upgrade','poke','oink','bubble','scoop','eat','clang','trap']);
const midi = n => 440 * 2 ** ((n - 69) / 12);
// Original C-major, eight-bar Piggy Trot Theme. The home lullaby shares its motif.
export const PIGGY_THEME = Object.freeze({
  name: 'Piggy Trot Theme', bars: 8, leadCutoff: 2400, bassCutoff: 480,
  harmonic: .16, decay: .165, snortVolume: .075,
  snortHz: Object.freeze([195,275,205]),
  bass: Object.freeze([48,43,45,43,41,48,43,43]),
  melody: Object.freeze([
    [72,76,79,76,74,null,72,74], [76,79,81,79,76,null,74,null],
    [72,76,79,81,79,76,74,72], [74,null,79,76,74,null,72,null],
    [77,76,74,72,74,null,77,79], [76,79,72,null,76,74,72,null],
    [74,76,79,76,74,72,71,74], [72,76,79,null,76,74,72,null]
  ].map(bar=>Object.freeze(bar)))
});

export class GameAudio {
  constructor({ host = globalThis.wx || globalThis.window, doc = globalThis.document,
    every = (fn, ms) => setInterval(fn, ms), cancel = id => clearInterval(id),
    synthBgm = true, tracks = null, now = () => Date.now()/1000 } = {}) {
    this.host=host;this.doc=doc;this.now=now;this.duck=null;this.duckTimer=null;this.every=every;this.cancel=cancel;
    this.synthBgm=synthBgm;this.tracks=tracks;this.bgmEl=null;this.bgmKey=null;
    this.ctx=null;this.muted=false;this.bgmMuted=false;this.sfxMuted=false;this.mode='play';this.unlocked=false;
    this.background=!!doc?.hidden;this.pageHidden=false;this.blocked=false;
    this.timer=null;this.step=0;this.nextTime=0;this.voices=new Set();this.lastSound=new Map();
    this.onVisibility=()=>this.setBackground(this.pageHidden||!!doc?.hidden);
    this.onHide=()=>{this.pageHidden=true;this.setBackground(true);};
    this.onShow=()=>{this.pageHidden=false;this.setBackground(!!doc?.hidden);};
    this.onInterruptBegin=()=>this.setBackground(true);
    this.onInterruptEnd=()=>{this.pageHidden=false;this.setBackground(!!doc?.hidden);};
    doc?.addEventListener?.('visibilitychange',this.onVisibility);
    host?.addEventListener?.('pagehide',this.onHide);host?.addEventListener?.('pageshow',this.onShow);
    host?.onHide?.(this.onHide);host?.onShow?.(this.onShow);
    host?.onAudioInterruptionBegin?.(this.onInterruptBegin);
    host?.onAudioInterruptionEnd?.(this.onInterruptEnd);
  }
  build() {
    const Context=this.host?.AudioContext||this.host?.webkitAudioContext;
    if(!Context&&typeof this.host?.createWebAudioContext!=='function')return false;
    const c=Context?new Context():this.host.createWebAudioContext();
    const master=c.createGain();master.gain.value=this.muted?0:.72;
    const sfx=c.createGain();sfx.gain.value=this.sfxMuted?0:.55;sfx.connect(master);
    let tail=master;
    try{
      if(typeof c.createBiquadFilter==='function'){
        const lowpass=c.createBiquadFilter();lowpass.type='lowpass';lowpass.frequency.value=6200;lowpass.Q.value=.55;
        tail.connect(lowpass);this.lowpass=lowpass;tail=lowpass;
      }
    }catch{this.lowpass=null;}
    try{
      if(typeof c.createDynamicsCompressor==='function'){
        const comp=c.createDynamicsCompressor();
        for(const [key,value] of Object.entries({threshold:-18,knee:18,ratio:5,attack:.003,release:.2}))if(comp[key])comp[key].value=value;
        tail.connect(comp);this.compressor=comp;tail=comp;
      }
    }catch{this.compressor=null;}
    tail.connect(c.destination);
    this.ctx=c;this.master=master;this.sfx=sfx;this.noiseBuffer=null;
    try{
      if(typeof c.createBuffer==='function'&&c.sampleRate){
        const buf=c.createBuffer(1,c.sampleRate,c.sampleRate);
        const data=buf.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        this.noiseBuffer=buf;
      }
    }catch{this.noiseBuffer=null;}
    return true;
  }
  unlock() {
    this.unlocked=true;
    try{this.host?.setInnerAudioOption?.({obeyMuteSwitch:false,mixWithOther:false});}catch{}
    if(!this.muted&&!this.background&&!this.blocked)this.syncTrack();
    try { if(!this.ctx&&!this.build())return Promise.resolve(false); }
    catch { return Promise.resolve(false); }
    return this.resume();
  }
  tryAutoplay() {
    if(this.unlocked||this.muted||this.bgmMuted||this.background||this.blocked||!this.tracks)return;
    const hasWebAudioEl=typeof this.host?.Audio==='function';
    const hasWxAudio=typeof this.host?.createInnerAudioContext==='function';
    if(!hasWebAudioEl&&!hasWxAudio)return;
    const key=this.mode==='chill'&&this.tracks.chill?'chill':'play', src=this.tracks[key];
    if(!src)return;
    try{
      const el=hasWebAudioEl?new this.host.Audio(src):this.host.createInnerAudioContext();
      el.loop=true;if(!hasWebAudioEl)el.src=src;
      const vol=key==='chill'?.32:.48;el.volume=vol;
      const p=el.play?.();
      if(p&&typeof p.then==='function'){
        p.then(()=>{
          if(this.muted||this.background||this.blocked){try{el.pause?.();el.destroy?.();}catch{}return;}
          if(this.bgmEl&&this.bgmEl!==el){try{el.pause?.();el.destroy?.();}catch{}return;}
          this.bgmEl=el;this.bgmKey=key;this.bgmVolume=vol;this.unlocked=true;
        }).catch(()=>{try{el.pause?.();el.destroy?.();}catch{}});
      }else if(hasWxAudio){this.bgmEl=el;this.bgmKey=key;this.bgmVolume=vol;this.unlocked=true;}
    }catch{}
  }
  resume() {
    if(!this.ctx||!this.unlocked||this.muted||this.background||this.blocked)return Promise.resolve(false);
    if(this.ctx.state==='running'){this.startBGM();return Promise.resolve(true);}
    try {
      return Promise.resolve(this.ctx.resume()).then(()=>{
        if(this.muted||this.background||this.blocked){this.silence();return false;}
        this.startBGM();return true;
      }).catch(()=>false); // A later user gesture retries iOS/embedded-browser unlock.
    } catch { return Promise.resolve(false); }
  }
  silence() {
    this.stopBGM();this.stopVoices();
    try { return Promise.resolve(this.ctx?.suspend()).catch(()=>{}); } catch { return Promise.resolve(); }
  }
  setBackground(value) {
    this.background=!!value;
    if(this.background)return this.silence();
    return this.resume();
  }
  setPaused(value) { // Rewarded ads own their audio; keep the game silent underneath.
    this.blocked=!!value;
    return this.blocked?this.silence():this.resume();
  }
  setMuted(value) {
    this.muted=!!value;
    if(this.master){this.master.gain.cancelScheduledValues(this.ctx.currentTime);this.master.gain.setValueAtTime(this.muted?0:.72,this.ctx.currentTime);}
    return this.muted?this.silence():this.unlock();
  }
  setBgmMuted(value) {
    this.bgmMuted=!!value;
    if(this.bgmMuted){this.stopBGM();return Promise.resolve(false);}
    if(this.muted){this.muted=false;if(this.master)this.master.gain.setValueAtTime(.72,this.ctx.currentTime);}
    return this.unlocked?this.resume():this.unlock();
  }
  setSfxMuted(value) {
    this.sfxMuted=!!value;
    if(this.sfx&&this.ctx){this.sfx.gain.cancelScheduledValues?.(this.ctx.currentTime);this.sfx.gain.setValueAtTime(this.sfxMuted?0:.55,this.ctx.currentTime);}
    if(!this.sfxMuted&&this.muted){this.muted=false;if(this.master)this.master.gain.setValueAtTime(.72,this.ctx.currentTime);}
    return this.sfxMuted?Promise.resolve(false):(this.unlocked?this.resume():this.unlock());
  }
  setMode(mode) {
    if(!Object.hasOwn(BGM_MODES,mode)||mode===this.mode)return;
    this.mode=mode;
    this.syncTrack();
    if(this.timer===null)return;
    // Continue the phrase at the next unscheduled eighth, crossfading the old
    // tails. No competing timer, reset-to-bar-one or off-clock tempo drift.
    const c=this.ctx, t=Math.max(c.currentTime+.012,this.nextTime);
    this.retireMusic(t);
    this.makeMusicBus(t);this.nextTime=t;
    this.schedule();
  }
  syncTrack() {
    const hasWebAudioEl = typeof this.host?.Audio === 'function';
    const hasWxAudio = typeof this.host?.createInnerAudioContext === 'function';
    if(!this.tracks||(!hasWebAudioEl&&!hasWxAudio))return false;
    const key=this.mode==='chill'&&this.tracks.chill?'chill':'play', src=this.tracks[key];
    if(!src)return false;
    if(this.muted||this.bgmMuted||this.background||this.blocked||!this.unlocked){try{this.bgmEl?.pause();}catch{}return true;}
    if(!this.bgmEl||this.bgmKey!==key){
      try{this.bgmEl?.pause();this.bgmEl?.destroy?.();}catch{}
      if(hasWebAudioEl){
        this.bgmEl=new this.host.Audio(src);this.bgmEl.loop=true;this.bgmVolume=key==='chill'?.32:.48;this.bgmEl.volume=this.bgmVolume;
        this.bgmEl.addEventListener?.('error',()=>{this.bgmEl=null;this.bgmKey=null;});
      }else{
        this.bgmEl=this.host.createInnerAudioContext();this.bgmEl.src=src;this.bgmEl.loop=true;this.bgmVolume=key==='chill'?.32:.48;this.bgmEl.volume=this.bgmVolume;
        this.bgmEl.onError?.(()=>{this.bgmEl=null;this.bgmKey=null;});
      }
      this.bgmKey=key;
    }
    if(this.duck)this.updateDuck();
    this.bgmEl.playbackRate=this.mode==='rush'?1.08:1;
    try{const p=this.bgmEl.play?.();p?.catch?.(()=>{});}catch{}
    return true;
  }
  duckBgm(duration=1.4,level=.14){
    if(this.muted||this.background||this.blocked||!this.unlocked||(!this.bgmEl&&!this.music))return false;
    const now=this.now(),old=this.duck;
    duration=Number.isFinite(duration)?Math.max(.08,duration):1.4;
    level=Number.isFinite(level)?Math.max(0,Math.min(.14,level)):.14;
    if(!old&&this.bgmEl)this.bgmVolume=this.bgmEl.volume;
    this.duck={started:now,until:Math.max(old?.until||0,now+duration),level:Math.min(old?.level??level,level),from:this.bgmEl?.volume??.35};
    if(this.duckTimer===null)this.duckTimer=this.every(()=>this.updateDuck(),25);
    return true;
  }
  updateDuck(){
    const d=this.duck;if(!d)return;
    const now=this.now(),base=this.bgmVolume??.35,target=Math.min(base,d.level);
    const attack=Math.min(1,Math.max(0,(now-d.started)/.075));
    const release=Math.min(1,Math.max(0,(now-d.until)/.22));
    const volume=now<d.until?d.from+(target-d.from)*attack:target+(base-target)*release;
    if(this.bgmEl)this.bgmEl.volume=Math.max(0,Math.min(1,volume));
    if(this.music){const t=this.ctx.currentTime;this.music.gain.cancelScheduledValues(t);this.music.gain.setValueAtTime(Math.max(.0001,volume),t);}
    if(release>=1)this.clearDuck();
  }
  clearDuck(){
    if(this.duckTimer!==null)this.cancel(this.duckTimer);this.duckTimer=null;
    if(this.duck&&this.bgmEl)this.bgmEl.volume=this.bgmVolume??.48;
    if(this.duck&&this.music)this.music.gain.setValueAtTime(.35,this.ctx.currentTime);
    this.duck=null;
  }
  startBGM() {
    if(this.muted||this.bgmMuted||this.background||this.blocked)return;
    if(this.syncTrack())return;
    if(!this.synthBgm||this.timer!==null||this.ctx?.state!=='running')return;
    this.nextTime=this.ctx.currentTime+.018;this.makeMusicBus(this.nextTime);
    this.schedule();this.timer=this.every(()=>this.schedule(),25);
  }
  stopBGM() {
    this.clearDuck();
    try{this.bgmEl?.pause();}catch{}
    if(this.timer!==null)this.cancel(this.timer);this.timer=null;
    for(const v of [...this.voices])if(v.bus!==this.sfx)this.stopVoice(v);
    this.music?.disconnect();this.music=null;
  }
  retireMusic(t) {
    const old=this.music;if(!old)return;
    old.gain.cancelScheduledValues(t);old.gain.setValueAtTime(.35,t);old.gain.linearRampToValueAtTime(.0001,t+.08);
    for(const v of [...this.voices])if(v.bus===old){
      if(v.start>=t)this.stopVoice(v);else {try{v.source.stop(t+.09);}catch{}}
    }
    if(![...this.voices].some(v=>v.bus===old))old.disconnect();
  }
  makeMusicBus(t) {
    this.music=this.ctx.createGain();this.music.gain.setValueAtTime(.0001,t);
    this.music.gain.linearRampToValueAtTime(.35,t+.08);this.music.connect(this.master);
  }
  schedule() {
    if(this.muted||this.background||this.blocked||this.ctx?.state!=='running')return;
    const interval=30/BGM_MODES[this.mode], now=this.ctx.currentTime;
    // A stalled JS thread skips stale steps rather than firing a catch-up burst.
    if(this.nextTime<now){const skip=Math.ceil((now-this.nextTime)/interval);this.step=(this.step+skip)%64;this.nextTime+=skip*interval;}
    while(this.nextTime<now+.12){this.musicStep(this.step,this.nextTime,interval);this.step=(this.step+1)%64;this.nextTime+=interval;}
  }
  musicStep(step,t,eighth) {
    const chill=this.mode==='chill',bar=Math.floor(step/8),beat=step%8;
    const entry=PIGGY_THEME.melody[bar][beat],bus=this.music;
    const note=(pitch,length,volume,delay=0,type='sine',cutoff=PIGGY_THEME.leadCutoff)=>
      this.tone(midi(pitch),length,type,volume,0,null,{at:t+delay,bus,cutoff});
    if(entry!==null){
      const gain=chill?.085:.10,decay=chill?.36:PIGGY_THEME.decay;
      note(entry,decay,gain);
      note(entry+12,decay,gain*PIGGY_THEME.harmonic);
    }
    // Oom-pah: one rounded footstep on each quarter, quiet fifth on the weak beat.
    if(beat%2===0){
      const root=PIGGY_THEME.bass[bar],pitch=root+(beat===2||beat===6?7:0);
      note(pitch,chill?.29:.21,chill?.065:.11,0,'sine',PIGGY_THEME.bassCutoff);
      note(pitch,.16,chill?.018:.03,0,'triangle',PIGGY_THEME.bassCutoff);
    }
    // Every two bars, a small piggy greeting on a weak eighth. No cymbals/noise.
    if(bar%2===1&&beat===7){
      this.tone(195,.23,'sine',chill?.045:PIGGY_THEME.snortVolume,0,[275,205],
        {at:t,bus,cutoff:380,filterType:'bandpass'});
    }
    if(this.mode==='rush'&&beat%2===1)note(PIGGY_THEME.bass[bar]+12,.13,.025,0,'sine',480);
  }
  track(source,nodes,bus,start) {
    // Bounded polyphony protects both CPU and the mix during twenty-pig cascades.
    if(this.voices.size>=96)this.stopVoice([...this.voices].find(v=>v.bus===this.sfx)||this.voices.values().next().value);
    const voice={source,nodes,bus,start};this.voices.add(voice);
    source.onended=()=>this.cleanVoice(voice);return voice;
  }
  cleanVoice(v) {
    if(!this.voices.delete(v))return;
    for(const n of v.nodes)n.disconnect();
    if(v.bus!==this.sfx&&v.bus!==this.music&&![...this.voices].some(other=>other.bus===v.bus))v.bus.disconnect();
  }
  stopVoice(v) {try{v.source.stop();}catch{}this.cleanVoice(v);}
  stopVoices() {for(const v of [...this.voices])this.stopVoice(v);}
  tone(freq,duration,kind='sine',volume=.12,delay=0,endFreq=null,{at,bus,cutoff=null,filterType='lowpass',vibrato=0}={}) {
    if(this.muted||this.background||this.blocked||this.ctx?.state!=='running')return;
    try{
      const c=this.ctx,t=(at??c.currentTime)+delay,o=c.createOscillator(),g=c.createGain();bus??=this.sfx;
      o.type=kind;o.frequency.setValueAtTime(freq,t);
      if(vibrato){
        const steps=Math.ceil(duration/.025);
        for(let i=1;i<=steps;i++){const u=i/steps,base=freq*((Number(endFreq)||freq)/freq)**u;
          o.frequency.linearRampToValueAtTime(base*(1+Math.sin(u*duration*Math.PI*12)*vibrato),t+u*duration);}
      }else if(Array.isArray(endFreq)){
        o.frequency.exponentialRampToValueAtTime(endFreq[0],t+duration*.42);
        o.frequency.exponentialRampToValueAtTime(endFreq[1],t+duration);
      }else if(endFreq)o.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq),t+duration);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.006);
      g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      const nodes=[o,g];o.connect(g);
      if(cutoff&&typeof c.createBiquadFilter==='function'){
        const f=c.createBiquadFilter();f.type=filterType;f.frequency.value=cutoff;f.Q.value=.55;
        g.connect(f);f.connect(bus);nodes.push(f);
      }else g.connect(bus);
      this.track(o,nodes,bus,t);o.start(t);o.stop(t+duration+.012);
    }catch{}
  }
  noise(duration,volume,frequency=500,delay=0,type='bandpass',{at,bus}={}) {
    if(this.muted||this.background||this.blocked||this.ctx?.state!=='running'||!this.noiseBuffer)return;
    try{
      const c=this.ctx,t=(at??c.currentTime)+delay,s=c.createBufferSource(),g=c.createGain();bus??=this.sfx;
      s.buffer=this.noiseBuffer;
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      const nodes=[s,g];
      if(typeof c.createBiquadFilter==='function'){
        const f=c.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.Q.value=.8;
        s.connect(f);f.connect(g);nodes.push(f);
      }else s.connect(g);
      g.connect(bus);this.track(s,nodes,bus,t);s.start(t);s.stop(t+duration+.01);
    }catch{}
  }
  play(kind,combo=0) {
    if(!SFX_KINDS.includes(kind)||this.muted||this.sfxMuted)return;
    if(this.unlocked&&!this.muted&&!this.background&&!this.blocked&&this.ctx&&this.ctx.state!=='running')this.resume();
    if(['coinLand','scratch','poke','oink'].includes(kind)){
      const now=this.ctx?.currentTime??0,min=kind==='coinLand'?.055:kind==='scratch'?.075:.12;
      if(now-(this.lastSound.get(kind)??-Infinity)<min)return;
      if(this.ctx?.state==='running'&&!this.muted&&!this.background&&!this.blocked)this.lastSound.set(kind,now);
    }
    if(kind==='miss'){this.tone(125,.075,'sine',.09,0,58);this.noise(.045,.025,120);}
    if(kind==='clang'){
      // Inharmonic partials give a little iron pan a bright, short metallic ring.
      [740,1193,1776,2612].forEach((f,i)=>this.tone(f,.32-i*.055,'sine',.085/(i+1),0,f*.98));
      this.noise(.035,.038,2400);
    }
    if(kind==='trap'){
      this.tone(230,.44,'sine',.17,0,[82,115]);
      this.tone(115,.27,'triangle',.065,.055,49);this.noise(.08,.035,180,.035);
    }
    if(kind==='rustle'){this.noise(.16,.055,470);this.tone(210,.08,'triangle',.035,0,125);}
    if(kind==='flush'){this.tone(330,.18,'sine',.1,0,980);this.tone(660,.12,'sine',.035,.035,1280);}
    if(kind==='hit'){
      const detune=.97+Math.random()*.06;
      this.tone(920*detune,.1,'triangle',.11,0,470);this.tone(175*detune,.07,'sine',.16,0,80);
      this.tone(1560*detune,.09,'sine',.045);this.noise(.045,.038,1100);
    }
    if(kind==='break'){
      this.noise(.25,.1,2200);[1174,1568,2093].forEach((f,i)=>this.tone(f,.18,'sine',.055,i*.037));
      this.tone(300,.09,'sine',.12,0,95);
    }
    if(kind==='coin'){
      const level=Math.max(0,Math.min(14,Math.floor(Number(combo)||0))),scale=[0,2,4,7,9];
      const f=midi(79+scale[level%5]+12*Math.floor(level/5));
      this.tone(f,.16,'sine',.066);this.tone(f*1.5,.085,'sine',.022,.009);
    }
    if(kind==='coinLand'){const f=1047*2**(Math.min(9,Math.max(0,Number(combo)||0))/12);this.tone(f,.095,'sine',.055);this.tone(f*1.5,.05,'sine',.016,.012);}
    if(kind==='paw'||kind==='crit'){
      this.tone(155,.2,'sine',.2,0,48);this.noise(.08,.075,280);
      [1047,1319].forEach(f=>this.tone(f,.16,'sine',.045,.018));
    }
    if(kind==='bomb'){this.tone(105,.4,'triangle',.19,0,35);this.noise(.28,.1,250);[0,.05,.11].forEach(d=>this.noise(.05,.045,2400,d));}
    if(kind==='stamp'){this.tone(130,.13,'triangle',.18,0,65);this.noise(.065,.085,580);}
    if(kind==='win'){
      this.duckBgm(1.4,.13);
      [72,76,79,84,88,91].forEach((n,i)=>{
        const delay=i*.115,length=i===5?.64:.25;
        this.tone(midi(n),length,'sawtooth',.24,delay,null,{cutoff:2700});
        this.tone(midi(n-12),length,'triangle',.065,delay);
        this.tone(midi(n+12),.24,'sine',.075,delay+.035);
      });
      [72,76,79,84].forEach(n=>this.tone(midi(n),.65,'triangle',.045,.63));
    }
    if(kind==='lose'){
      this.duckBgm(1.4,.12);
      [59,58,57,56].forEach((n,i)=>{
        const duration=i===3?.62:.26;
        this.tone(midi(n),duration,'sawtooth',.22,i*.22,midi(n-(i===3?5:1)),{cutoff:1100,vibrato:.012});
        this.tone(midi(n-12),duration,'triangle',.055,i*.22,midi(n-13));
      });
      this.noise(.3,.035,350,1.0); // Small breath after the long cartoon sigh.
    }
    if(kind==='coinShower'){
      [84,88,91,86,93,88,95,96].forEach((n,i)=>{
        this.tone(midi(n),.16,'sine',.12,i*.047);
        this.tone(midi(n)*2.37,.09,'sine',.035,i*.047+.008);
      });
    }
    if(kind==='uiClick'){
      this.tone(980,.055,'triangle',.085,0,610);
      this.tone(1760,.04,'sine',.04,.008,1320);this.noise(.025,.018,1700);
    }
    if(kind==='scratch'){this.noise(.1,.036,1450);this.noise(.065,.018,2900,.018);}
    if(kind==='jackpot')[72,76,79,84,88].forEach((n,i)=>this.tone(midi(n),.38,'sine',.065,i*.04));
    if(kind==='capture'){[380,600,900].forEach((f,i)=>this.tone(f,.13,'sine',.085,i*.055,f*1.35));}
    if(kind==='merge')[72,76,79,84,88,91].forEach((n,i)=>{this.tone(midi(n),.38,'sine',.07,i*.055);this.tone(midi(n+12),.14,'sine',.015,i*.055);});
    if(kind==='upgrade'){[1047,1319,1568].forEach((f,i)=>this.tone(f,.22,'sine',.075,i*.075));this.noise(.035,.025,3000);}
    if(kind==='oink'){
      this.tone(185,.23,'triangle',.13,0,[295,215],{cutoff:780,filterType:'bandpass'});
      this.tone(235,.18,'triangle',.10,.17,345,{cutoff:920,filterType:'bandpass'});
      this.tone(185,.22,'sine',.045,0,[295,215]);this.noise(.10,.018,460,.02);
    }
    if(kind==='poke'){const f=combo==='hamster'?880:240;this.tone(f,.11,'sine',.075,0,f*1.4);this.tone(f*1.3,.1,'sine',.035,.075,f*.85);}
    if(kind==='bubble'){const d=this.ctx?.state==='running'?[1,1.08,.94,1.12][(this.bubbleStep=(this.bubbleStep??-1)+1)%4]:1;this.tone(420*d,.14,'sine',.09,0,820*d);this.tone(580*d,.11,'sine',.055,.065,980*d);this.tone(330*d,.12,'sine',.05,.12,680*d);this.noise(.065,.02,2600,.01,'highpass');this.noise(.16,.042,720,.025,'bandpass');}
    if(kind==='scoop'){this.noise(.15,.055,1800,0,'highpass');[1047,1568].forEach((f,i)=>this.tone(f,.18,'sine',.075,.055+i*.075));}
    if(kind==='eat'){for(const delay of [0,.13])this.noise(.065,.055,1250,delay,'bandpass');this.tone(330,.15,'triangle',.075,.035,220);}
  }
  destroy() {
    this.unlocked=false;this.silence();try{this.bgmEl?.destroy?.();}catch{}this.bgmEl=null;
    this.doc?.removeEventListener?.('visibilitychange',this.onVisibility);
    this.host?.removeEventListener?.('pagehide',this.onHide);this.host?.removeEventListener?.('pageshow',this.onShow);
    this.host?.offHide?.(this.onHide);this.host?.offShow?.(this.onShow);
    this.host?.offAudioInterruptionBegin?.(this.onInterruptBegin);
    this.host?.offAudioInterruptionEnd?.(this.onInterruptEnd);
    try{return Promise.resolve(this.ctx?.close()).catch(()=>{});}catch{return Promise.resolve();}
  }
}
