import assert from 'node:assert/strict';
import { GameAudio } from '../../src/audio.js';

class Param {
  constructor(){this.value=0;this.events=[];}
  setValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t));this.events.push(['set',v,t]);this.value=v;}
  linearRampToValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t));this.events.push(['linear',v,t]);this.value=v;}
  exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t));this.events.push(['exp',v,t]);this.value=v;}
  cancelScheduledValues(t){this.events.push(['cancel',t]);}
}
class Node {
  constructor(ctx,type){this.ctx=ctx;this.kind=type;this.connections=[];this.frequency=new Param();this.gain=new Param();this.Q=new Param();}
  connect(n){assert.ok(n);this.connections.push(n);return n;}
  disconnect(){this.disconnected=true;}
  start(t=0){assert.ok(Number.isFinite(t)&&t>=this.ctx.currentTime-1e-8,'source never scheduled in the past');this.startTime=t;}
  stop(t=this.ctx.currentTime){this.stopTime=t;}
}
class Context {
  constructor(){this.currentTime=.5;this.state='suspended';this.sampleRate=8000;this.nodes=[];this.destination={};this.resumes=0;this.suspends=0;}
  node(type){const n=new Node(this,type);this.nodes.push(n);return n;}
  createGain(){return this.node('gain');} createBiquadFilter(){return this.node('filter');}
  createOscillator(){return this.node('osc');} createBufferSource(){return this.node('noise');}
  createDynamicsCompressor(){const n=this.node('compressor');for(const p of ['threshold','knee','ratio','attack','release'])n[p]=new Param();return n;}
  createBuffer(_,n){this.buffers=(this.buffers||0)+1;const data=new Float32Array(n);return {getChannelData:()=>data};}
  resume(){this.resumes++;this.state='running';return Promise.resolve();}
  suspend(){this.suspends++;this.state='suspended';return Promise.resolve();}
  close(){this.state='closed';return Promise.resolve();}
  advance(time){this.currentTime=time;for(const n of this.nodes)if(n.stopTime<=time&&!n.ended){n.ended=true;n.onended?.();}}
}
function emitter(){const listeners=new Map();return {hidden:false,listeners,addEventListener(k,fn){listeners.set(k,[...(listeners.get(k)||[]),fn]);},removeEventListener(k,fn){listeners.set(k,listeners.get(k).filter(f=>f!==fn));},emit(k){for(const fn of listeners.get(k)||[])fn();}};}
export function setup(){
  const doc=emitter(),host=emitter(),timers=new Map();host.AudioContext=Context;let id=0;
  const a=new GameAudio({host,doc,every:(fn,ms)=>{assert.equal(ms,25);timers.set(++id,fn);return id;},cancel:i=>timers.delete(i)});
  return {a,doc,host,timers,pump:()=>{for(const fn of timers.values())fn();}};
}

