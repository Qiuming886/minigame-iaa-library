import assert from 'node:assert/strict';
import { GameModel } from '../../src/model.js';
import { HomeView } from '../../src/homeView.js';

export function canvasContext(){
  const stack=[],state={calls:[],depth:0,globalAlpha:1};
  return new Proxy(state,{get(o,key){
    if(key in o)return o[key];
    return (...args)=>{
      for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),`${String(key)}: ${arg}`);
      if(key==='save'){stack.push({globalAlpha:o.globalAlpha});o.depth++;}
      if(key==='restore'){assert.ok(o.depth>0);Object.assign(o,stack.pop());o.depth--;}
      o.calls.push([key,...args]);
    };
  },set(o,key,v){if(typeof v==='number')assert.ok(Number.isFinite(v),String(key));if(key==='globalAlpha')assert.ok(v>=0&&v<=1);o[key]=v;return true;}});
}
class Element {
  // Match DOM textContent when a price label gains decorative inline SVG.
  set innerHTML(value){this.markup=value;this.textContent=value.replace(/<[^>]*>/g,'');}
  get innerHTML(){return this.markup;}

  constructor(id=''){
    this.id=id;this.hidden=false;this.disabled=false;this.children=[];this.attributes={};this.listeners={};this.ctx=canvasContext();this.width=360;this.height=450;
    this.classes=new Set();this.classList={toggle:(key,on)=>on?this.classes.add(key):this.classes.delete(key),add:key=>this.classes.add(key),remove:key=>this.classes.delete(key)};
    this.rect={left:12,top:60,width:360,height:600};this.captures=new Set();
  }
  append(...items){this.children.push(...items);}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
  dispatch(k,extra={}){for(const fn of this.listeners[k]||[])fn({button:0,pointerId:1,preventDefault(){},stopPropagation(){},...extra});}
  getContext(){return this.ctx;}
  getBoundingClientRect(){return this.rect;}
  focus(){document.activeElement=this;}
  setPointerCapture(id){this.captures.add(id);}
  hasPointerCapture(id){return this.captures.has(id);}
  releasePointerCapture(id){this.captures.delete(id);}
}
export function makeHome(t,{reduced=false}={}){
  let time=0;const elements=new Map(),sounds=[],coins=[];let changes=0;
  t.mock.method(Date,'now',()=>1000);t.mock.method(performance,'now',()=>time);
  const original={document:globalThis.document,matchMedia:globalThis.matchMedia};
  t.after(()=>{for(const [key,value] of Object.entries(original)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}});
  globalThis.document={activeElement:null,getElementById(id){if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);},createElement:()=>new Element()};
  globalThis.matchMedia=()=>({matches:reduced});
  const g=new GameModel(null,()=>.5,1000);g.state.home.nest[0]=1;g.state.maxStage=2;g.state.tutorial.homeWelcomed=true;g.markHomeVisited();
  const home=new HomeView(g,{audio:{unlock(){},play:kind=>sounds.push(kind)},onChange:()=>changes++,onEvents(){},onCoins:(amount,button)=>coins.push({amount,button}),iaa:{showRewardedAd:async()=>false}});
  const $=id=>document.getElementById(id),point=(x,y)=>{const r=home.room.rect;return {clientX:r.left+x*r.width/360,clientY:r.top+y*r.height/450};};
  home.open();
  return {home,g,$,sounds,coins,point,setTime(ms){time=ms;},tick(ms){time=ms;home.update(ms);},get changes(){return changes;}};
}
