import {GameModel,SAVE_KEY} from '../../src/model.js';
import {DoodleStage} from '../../src/doodleStage.js';
import {GameAudio} from '../../src/audio.js';
import {VFX2D} from '../../src/vfx2d.js';
class Element {
  constructor(id='',tag='div'){this.id=id;this.tagName=tag;this.hidden=false;this.children=[];this.listeners={};this.attributes={};this.value='145';this.classes=new Set();this.classList={toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};this.style={}}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
  dispatch(name,extra={}){for(const fn of this.listeners[name]||[])fn({target:this,button:0,pointerId:1,clientX:180,clientY:200,preventDefault(){},stopPropagation(){},...extra})}
  closest(){return ['button','input'].includes(this.tagName)?this:null}
  getBoundingClientRect(){return {left:0,top:0,width:360,height:470}}
  getContext(){return context}
  setAttribute(name,value){this.attributes[name]=value}
  replaceChildren(){this.children=[]} append(...children){this.children.push(...children)}
  focus(){document.activeElement=this} setPointerCapture(){} scrollIntoView(){}
}
const context=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(280*116*4).fill(255)}),createLinearGradient:()=>({addColorStop(){}})}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
let nonce=0;
export async function h5Fixture(t,model=new GameModel(null,()=>.99,Date.now())){
 const keys=['document','window','matchMedia','devicePixelRatio','requestAnimationFrame','localStorage'];
 const original=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 t.after(()=>{for(const [key,value] of Object.entries(original))if(value===undefined)delete globalThis[key];else globalThis[key]=value;});
 let captured,fx;const transition=VFX2D.prototype.coinTransition;t.mock.method(VFX2D.prototype,'coinTransition',function(...args){fx=this;return transition.apply(this,args);});const flights=[];const sync=DoodleStage.prototype.sync;
 t.mock.method(DoodleStage.prototype,'sync',function(state){captured=this;sync.call(this,state)});
 t.mock.method(GameAudio.prototype,'unlock',()=>{});t.mock.method(GameAudio.prototype,'play',()=>{});
 t.mock.method(VFX2D.prototype,'coinFlight',(...args)=>flights.push(args));
 const elements=new Map(),documentListeners=new Map(),windowListeners=new Map();
 const listen=(map,type,fn)=>map.set(type,[...(map.get(type)||[]),fn]);
 const dispatch=(map,type,event={})=>{for(const fn of map.get(type)||[])fn(event);};
 globalThis.document={activeElement:null,getElementById(id){if(!elements.has(id))elements.set(id,new Element(id,['pan-left','pan-right','next'].includes(id)?'button':id==='panorama'?'input':'div'));return elements.get(id)},createElement:tag=>new Element('',tag),addEventListener(type,fn){listen(documentListeners,type,fn)}};
 globalThis.window={addEventListener(type,fn){listen(windowListeners,type,fn)},devicePixelRatio:1};const media={matches:false};globalThis.matchMedia=()=>media;globalThis.devicePixelRatio=1;
 let scheduledFrame;globalThis.requestAnimationFrame=callback=>{scheduledFrame=callback;};
 const storage=new Map([[SAVE_KEY,model.save()]]);globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 await import(`../../src/main.js?v121=${++nonce}`);
 return {media,flights,get fx(){return fx;},finishTransition:()=>fx?.update(.55),el:id=>elements.get(id),scene:captured,state:captured.state, storage,docEvent:(type,event={})=>dispatch(documentListeners,type,event),winEvent:type=>dispatch(windowListeners,type),frame:now=>scheduledFrame(now),key:(key,extra={})=>dispatch(documentListeners,'keydown',{key,preventDefault(){},...extra})};
}

