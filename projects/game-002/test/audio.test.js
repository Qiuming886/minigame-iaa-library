import test from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio, BGM_MODES, SFX_KINDS } from '../src/audio.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
import { setup } from './helpers/audio.js';

test('unsupported Web Audio and rejected resume remain silent and retry on a later gesture',async()=>{
 const a=new GameAudio({host:{},doc:null});assert.equal(await a.unlock(),false);assert.doesNotThrow(()=>a.play('break'));
 const f=setup();f.a.build();f.a.ctx.resume=()=>Promise.reject(new Error('gesture required'));
 assert.equal(await f.a.unlock(),false);assert.equal(f.timers.size,0);
 f.a.ctx.resume=Object.getPrototypeOf(f.a.ctx).resume;assert.equal(await f.a.unlock(),true);assert.equal(f.timers.size,1);await f.a.destroy();
});

test('first unlock builds one protected graph and repeated gestures use one scheduler and one cached noise buffer',async()=>{
 const {a,timers}=setup();assert.equal(a.ctx,null);await a.unlock();const c=a.ctx;
 for(let i=0;i<20;i++)await a.unlock();assert.equal(a.ctx,c);assert.equal(timers.size,1);assert.equal(c.buffers,1);
 assert.deepEqual(a.sfx.connections,[a.master]);assert.deepEqual(a.master.connections,[a.lowpass]);assert.deepEqual(a.lowpass.connections,[a.compressor]);assert.deepEqual(a.compressor.connections,[c.destination]);
 assert.equal(a.lowpass.type,'lowpass');assert.ok(a.lowpass.frequency.value<=6500);assert.ok(a.compressor.ratio.value>1);
 await a.destroy();assert.equal(timers.size,0);
});

for(const kind of SFX_KINDS)test(`ASMR ${kind}: finite layered envelopes, protected SFX routing and cleanup`,async()=>{
 const {a}=setup();await a.unlock();a.stopBGM();const c=a.ctx,start=c.nodes.length;
 a.play(kind,9);const voices=[...a.voices];assert.ok(voices.length>=2,kind);
 assert.ok(voices.every(v=>v.bus===a.sfx));assert.ok(c.nodes.slice(start).every(n=>!n.connections.includes(c.destination)));
 for(const v of voices){assert.ok(v.source.stopTime>v.start);assert.ok(v.nodes.some(n=>n.gain.events.some(e=>e[0]==='exp')));}
 c.advance(3);assert.equal(a.voices.size,0);assert.ok(voices.every(v=>v.nodes.every(n=>n.disconnected)));
 await a.destroy();
});

for(const [mode,bpm] of Object.entries(BGM_MODES))test(`${mode}: eight-bar clocked phrase at ${bpm} BPM with no timer/frame dependency`,async()=>{
 const {a,pump}=setup();a.setMode(mode);await a.unlock();const recorded=[];
 const original=a.musicStep.bind(a);a.musicStep=(s,t,e)=>{recorded.push({s,t,e});original(s,t,e);};
 // Start from an exact phrase boundary, then exercise jittered polling for 2 loops.
 a.stopBGM();a.step=0;a.startBGM();
 for(let i=1;recorded.length<130;i++){a.ctx.advance(.5+i*.031);pump();}
 assert.equal(recorded[0].s,0);assert.equal(recorded[64].s,0);assert.equal(recorded[128].s,0);
 for(let i=1;i<recorded.length;i++)near(recorded[i].t-recorded[i-1].t,30/bpm);
 near(recorded[64].t-recorded[0].t,64*30/bpm);assert.ok(a.voices.size<=96);
 await a.destroy();
});

test('mode changes preserve phrase position, crossfade old tails and never stack timers',async()=>{
 const {a,timers,pump}=setup();await a.unlock();const c=a.ctx,old=a.music,next=a.nextTime,step=a.step;
 a.setMode('rush');assert.equal(a.step,step);near(a.nextTime,next);assert.equal(timers.size,1);assert.notEqual(a.music,old);
 assert.ok(old.gain.events.some(e=>e[0]==='linear'&&e[1]===.0001));
 c.advance(next-.05);pump();near(a.nextTime,next+30/BGM_MODES.rush);
 const bus=a.music;a.setMode('rush');a.setMode('toString');a.setMode('invalid');assert.equal(a.music,bus);assert.equal(a.mode,'rush');
 a.setMode('chill');c.advance(a.nextTime-.04);pump();assert.equal(a.mode,'chill');assert.equal(timers.size,1);
 await a.destroy();
});

test('rush adds quiet rounded weak-beat bass; every mode has no cymbals or noise',async()=>{
 const {a}=setup();await a.unlock();a.stopBGM();
 const render=mode=>{a.mode=mode;a.makeMusicBus(a.ctx.currentTime);const from=a.ctx.nodes.length;a.musicStep(1,a.ctx.currentTime,30/BGM_MODES[mode]);const nodes=a.ctx.nodes.slice(from);a.stopBGM();return nodes;};
 const play=render('play'),rush=render('rush'),chill=render('chill');
 assert.ok(rush.filter(n=>n.kind==='osc').length>play.filter(n=>n.kind==='osc').length);
 assert.ok([...rush,...play,...chill].every(n=>n.kind!=='noise'));assert.ok([...rush,...play,...chill].filter(n=>n.kind==='osc').every(n=>['sine','triangle'].includes(n.type)));
 assert.ok(chill.every(n=>n.kind!=='noise'));await a.destroy();
});

test('a stalled scheduler skips stale beats without a past-time burst or unbounded work',async()=>{
 const {a,pump}=setup();await a.unlock();a.ctx.advance(8);const n=a.ctx.nodes.length;pump();
 const sources=a.ctx.nodes.slice(n).filter(n=>n.startTime!==undefined);assert.ok(sources.length<20);assert.ok(sources.every(n=>n.startTime>=8));await a.destroy();
});

test('coin climbs the pentatonic scale across tiers and hit has slight pitch variation',t=>{
 const {a}=setup(),frequencies=[];a.tone=f=>frequencies.push(f);a.noise=()=>{};
 const notes=[];for(let combo=0;combo<15;combo++){frequencies.length=0;a.play('coin',combo);notes.push(frequencies[0]);}
 assert.ok(notes.every((n,i)=>!i||n>notes[i-1]));
 let random=0;t.mock.method(Math,'random',()=>random+=.25);
 frequencies.length=0;a.play('hit');const first=frequencies[0];frequencies.length=0;a.play('hit');assert.notEqual(first,frequencies[0]);
});

for(const [kind,min] of [['coinLand',.055],['scratch',.075],['poke',.12]])test(`${kind} throttles repeated input using the audio clock`,async()=>{
 const {a}=setup();await a.unlock();a.stopBGM();a.play(kind);const count=a.voices.size;
 for(let i=0;i<20;i++)a.play(kind);assert.equal(a.voices.size,count);
 a.ctx.advance(.5+min-.001);a.play(kind);assert.equal(a.voices.size,count);
 a.ctx.advance(.5+min+.001);const before=a.voices.size;a.play(kind);assert.ok(a.voices.size>before);await a.destroy();
});

test('twenty simultaneous pig breaks keep bounded polyphony, one noise buffer and complete mute',async()=>{
 const {a,timers}=setup();await a.unlock();for(let i=0;i<20;i++)for(const k of ['hit','paw','break','coin','bomb'])a.play(k,i);
 assert.equal(a.voices.size,96);assert.equal(a.ctx.buffers,1);await a.setMuted(true);
 assert.equal(timers.size,0);assert.equal(a.voices.size,0);assert.equal(a.master.gain.value,0);assert.equal(a.ctx.state,'suspended');
 const n=a.ctx.nodes.length;for(const k of SFX_KINDS)a.play(k);assert.equal(a.ctx.nodes.length,n);
 await a.setMuted(false);assert.equal(a.ctx.state,'running');assert.equal(timers.size,1);await a.destroy();
});

test('visibility, pagehide and pageshow suspend every sound, preserve mute and recover only in foreground',async()=>{
 const {a,doc,host,timers}=setup();await a.unlock();a.play('win');doc.hidden=true;doc.emit('visibilitychange');
 assert.equal(a.ctx.state,'suspended');assert.equal(timers.size,0);assert.equal(a.voices.size,0);
 const n=a.ctx.nodes.length;a.play('coin');await a.unlock();assert.equal(a.ctx.nodes.length,n);
 doc.hidden=false;doc.emit('visibilitychange');await Promise.resolve();assert.equal(timers.size,1);
 host.emit('pagehide');assert.equal(a.ctx.state,'suspended');doc.emit('visibilitychange');await a.unlock();assert.equal(timers.size,0);
 host.emit('pageshow');await Promise.resolve();assert.equal(timers.size,1);
 await a.setMuted(true);doc.hidden=true;doc.emit('visibilitychange');doc.hidden=false;doc.emit('visibilitychange');host.emit('pageshow');
 assert.equal(timers.size,0);assert.equal(a.ctx.state,'suspended');await a.destroy();
 assert.ok([...doc.listeners.values(),...host.listeners.values()].every(f=>!f.length));
});

test('resume resolving after backgrounding cannot restart music or leak audio',async()=>{
 const {a,doc,timers}=setup();a.build();let resolve;a.ctx.resume=()=>new Promise(r=>resolve=()=>{a.ctx.state='running';r();});
 const pending=a.unlock();doc.hidden=true;doc.emit('visibilitychange');resolve();assert.equal(await pending,false);
 assert.equal(timers.size,0);assert.equal(a.ctx.state,'suspended');await a.destroy();
});

test('rewarded ad pause survives foreground events, then resumes the selected mode once',async()=>{
 const {a,host,timers}=setup();await a.unlock();await a.setPaused(true);host.emit('pageshow');await a.unlock();
 a.setMode('chill');assert.equal(a.ctx.state,'suspended');assert.equal(timers.size,0);
 await a.setPaused(false);assert.equal(a.mode,'chill');assert.equal(timers.size,1);await a.destroy();
});
