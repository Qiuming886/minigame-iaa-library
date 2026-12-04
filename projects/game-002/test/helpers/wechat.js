import assert from 'node:assert/strict';
import { setup } from './audio.js';

export function canvasMock(){
  const methods=['clearRect','fillRect','strokeRect','beginPath','closePath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','arc','ellipse','rect','clip','fill','stroke','translate','scale','rotate','setTransform','transform','setLineDash','fillText','strokeText'];
  const c={calls:[],depth:0,globalAlpha:1},stack=[];
  for(const name of methods)c[name]=(...args)=>{for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),`${name} has nonfinite argument`);c.calls.push([name,...args]);};
  c.save=()=>{stack.push({globalAlpha:c.globalAlpha});c.depth++;};
  c.restore=()=>{assert.ok(c.depth>0,'balanced canvas restore');Object.assign(c,stack.pop());c.depth--;};
  c.createPattern=()=>({});c.measureText=text=>({width:String(text).length*14});
  for(const kind of ['createLinearGradient','createRadialGradient'])c[kind]=(...args)=>{
    assert.ok(args.every(Number.isFinite));c.calls.push([kind,...args]);
    return {addColorStop(offset,color){assert.ok(offset>=0&&offset<=1);c.calls.push(['addColorStop',offset,color]);}};
  };
  c.drawImage=(image,...args)=>{assert.ok(image.width>0&&image.height>0);c.calls.push(['drawImage',...args]);};
  const canvas={width:300,height:150,getContext(type){assert.equal(type,'2d');return c;}};c.canvas=canvas;canvas.ctx=c;return canvas;
}

export function wxMock({width=375,height=812,ratio=3,bottom=778,storage=new Map()}={}){
  const handlers=new Map(),frames=new Map(),canvases=[],contexts=[];
  const AudioContext=setup().host.AudioContext;let frameId=0;
  const ad={closes:new Set(),errors:new Set(),shows:0,loads:0,mode:'complete',
    onClose(fn){this.closes.add(fn);},offClose(fn){this.closes.delete(fn);},onError(fn){this.errors.add(fn);},offError(fn){this.errors.delete(fn);},
    show(){this.shows++;if(this.mode==='error')return Promise.reject(new Error('no fill'));if(this.mode!=='pending')queueMicrotask(()=>this.finish(this.mode==='complete'));return Promise.resolve();},
    load(){this.loads++;return this.mode==='error'?Promise.reject(new Error('load failed')):Promise.resolve();},
    finish(isEnded){for(const f of [...this.closes])f({isEnded});},destroy(){this.closes.clear();this.errors.clear();}
  };
  const wx={canvases,contexts,frames,storage,ad,handlers,shares:[],
    createCanvas(){const c=canvasMock();canvases.push(c);return c;},
    getWindowInfo(){return {windowWidth:width,windowHeight:height,pixelRatio:ratio,statusBarHeight:44,safeArea:{top:44,bottom}};},
    getSystemInfoSync(){return this.getWindowInfo();},getMenuButtonBoundingClientRect(){return {left:width-96,right:width-8,top:48,bottom:80,width:88,height:32};},
    getStorageSync(k){return storage.get(k);},setStorageSync(k,v){storage.set(k,v);},
    createRewardedVideoAd({adUnitId}){assert.ok(adUnitId);return ad;},
    createWebAudioContext(){const c=new AudioContext();contexts.push(c);return c;},
    showShareMenu(options){this.shareMenu=options;},shareAppMessage(options){this.shares.push(options);},
    emit(name,event){for(const f of handlers.get(name)||[])f(event);},
    requestFrame(fn){frames.set(++frameId,fn);return frameId;},cancelFrame(id){frames.delete(id);}
  };
  for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','ShareAppMessage','WindowResize']){
    wx['on'+name]=fn=>{if(!handlers.has(name))handlers.set(name,new Set());handlers.get(name).add(fn);};
    wx['off'+name]=fn=>handlers.get(name)?.delete(fn);
  }
  return wx;
}
