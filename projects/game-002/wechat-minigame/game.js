import { WxGameApp } from './wxApp.js';

export function readViewport(host) {
  let info={};
  try{info=host.getWindowInfo?.()||host.getSystemInfoSync?.()||{};}
  catch{try{info=host.getSystemInfoSync?.()||{};}catch{}}
  let capsule=null;
  try{capsule=host.getMenuButtonBoundingClientRect?.();}catch{}
  const width=info.windowWidth||375,height=info.windowHeight||667;
  const capsuleBottom=capsule?.bottom??((capsule?.top||0)+(capsule?.height||0));
  const safeTop=Math.max(info.safeArea?.top||0,info.statusBarHeight||0,capsuleBottom)+12;
  return {width,height,dpr:Math.max(1,Math.min(info.pixelRatio||1,2)),safeTop,
    safeBottom:Math.max(0,height-(info.safeArea?.bottom??height)),capsule};
}

export function startGame(host=globalThis.wx, options={}) {
  // Ensure game audio plays even when iOS hardware silent switch is enabled.
  try{host.setInnerAudioOption?.({obeyMuteSwitch:false,mixWithOther:false});}catch{}
  // The first wx canvas is the on-screen canvas. All later ones are layers.
  const canvas=host.createCanvas();
  const app=new WxGameApp({host,canvas,...readViewport(host),...options});
  const share=()=>({title:'暴富小猪罐 · 一起敲猪还账单',query:'from=share'});
  host.showShareMenu?.({menus:['shareAppMessage']});
  host.onShareAppMessage?.(share);
  const bindings={TouchStart:e=>app.touchStart(e),TouchMove:e=>app.touchMove(e),TouchEnd:e=>app.touchEnd(e),TouchCancel:e=>app.touchCancel(e),Hide:()=>app.hide(),Show:()=>app.show(),WindowResize:()=>app.resize(readViewport(host))};
  for(const [name,fn] of Object.entries(bindings))host[`on${name}`]?.(fn);
  app.unbind=()=>{for(const [name,fn] of Object.entries(bindings))host[`off${name}`]?.(fn);host.offShareAppMessage?.(share);};
  app.start();return app;
}
export const app=globalThis.wx?startGame():null;
