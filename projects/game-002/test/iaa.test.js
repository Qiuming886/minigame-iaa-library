import test from 'node:test';
import assert from 'node:assert/strict';
import { IAAAdapter } from '../src/iaa.js';

for(const ended of [true,false])test(`native rewarded video completion=${ended} gates payout and removes listeners`,async()=>{
  const listeners={},ad={show:async()=>{},onClose:fn=>{listeners.close=fn;},onError:fn=>{listeners.error=fn;},offClose:()=>{delete listeners.close;},offError:()=>{delete listeners.error;}};
  globalThis.wx={createRewardedVideoAd:()=>ad};
  try{const result=new IAAAdapter('test-local-unit').showRewardedAd();listeners.close({isEnded:ended});assert.equal(await result,ended);assert.deepEqual(listeners,{});}finally{delete globalThis.wx;}
});

test('native rewarded video errors or absent unit id grant no reward',async()=>{
  const listeners={},ad={show:async()=>{},onClose:fn=>{listeners.close=fn;},onError:fn=>{listeners.error=fn;},offClose:()=>{delete listeners.close;},offError:()=>{delete listeners.error;}};
  globalThis.wx={createRewardedVideoAd:()=>ad};
  try{assert.equal(await new IAAAdapter('').showRewardedAd(),false);const result=new IAAAdapter('test-local-unit').showRewardedAd();listeners.error();assert.equal(await result,false);assert.deepEqual(listeners,{});}finally{delete globalThis.wx;}
});

for(const cancel of [false,true])test(`browser IAA demo ${cancel?'cancels without reward':'waits three seconds before explicit claim'}`,async t=>{
  const element=()=>({listeners:{},disabled:false,textContent:'',addEventListener(type,fn){this.listeners[type]=fn;},focus(){document.activeElement=this;},setAttribute(){},remove(){this.removed=true;}});
  const button=element(),dismiss=element(),shade=element(),originalFocus=element();button.disabled=true;
  shade.querySelector=selector=>selector==='.ad-cancel'?dismiss:button;let interval;
  t.mock.method(globalThis,'setInterval',fn=>{interval=fn;return 1;});t.mock.method(globalThis,'clearInterval',()=>{});
  globalThis.document={activeElement:originalFocus,createElement:()=>shade,body:{append(){}}};
  const promise=new IAAAdapter('',{preview:true}).showRewardedAd();assert.equal(document.activeElement,dismiss);
  if(cancel){dismiss.listeners.click();assert.equal(await promise,false);assert.equal(shade.removed,true);assert.equal(document.activeElement,originalFocus);return;}
  button.listeners.click();assert.equal(shade.removed,undefined);interval();interval();assert.equal(button.disabled,true);interval();assert.equal(button.disabled,false);assert.equal(document.activeElement,button);
  button.listeners.click();assert.equal(await promise,true);assert.equal(shade.removed,true);assert.equal(document.activeElement,originalFocus);
});

for(const platform of ['wx','tt'])for(const result of [undefined,{}, {isEnded:false},{isEnded:true}])test(`${platform} requires explicit completion: ${JSON.stringify(result)}`,async()=>{
 const listeners={};let units=0;
 const ad={show:async()=>{},onClose:fn=>listeners.close=fn,onError:fn=>listeners.error=fn,offClose:()=>delete listeners.close,offError:()=>delete listeners.error};
 globalThis[platform]={createRewardedVideoAd:({adUnitId})=>{assert.equal(adUnitId,'real-unit');units++;return ad;}};
 try{const adapter=new IAAAdapter('real-unit');const pending=adapter.showRewarded();assert.equal(await adapter.showRewarded(),false);listeners.close(result);assert.equal(await pending,result?.isEnded===true);assert.equal(units,1);assert.deepEqual(listeners,{});}finally{delete globalThis[platform];}
});

test('production Web never simulates ad rewards; missing native capability never falls back to demo',async()=>{
 assert.equal(await new IAAAdapter().showRewarded(),false);
 globalThis.tt={};try{assert.equal(await new IAAAdapter('unit',{preview:true}).showRewarded(),false);}finally{delete globalThis.tt;}
});

for(const loadFails of [false,true])test(`native show failure retries load safely (load failure=${loadFails})`,async()=>{
 const listeners={};let shows=0,loads=0;
 const ad={show(){shows++;if(shows===1)throw new Error('not loaded');return Promise.resolve();},load(){loads++;return loadFails?Promise.reject(new Error('no fill')):Promise.resolve();},onClose:fn=>listeners.close=fn,onError:fn=>listeners.error=fn,offClose:()=>delete listeners.close,offError:()=>delete listeners.error};
 globalThis.tt={createRewardedVideoAd:()=>ad};
 try{const adapter=new IAAAdapter('unit'),pending=adapter.showRewarded();await new Promise(r=>setImmediate(r));if(!loadFails)listeners.close({isEnded:true});assert.equal(await pending,!loadFails);assert.equal(loads,1);assert.equal(shows,loadFails?1:2);assert.deepEqual(listeners,{});assert.equal(adapter.busy,false);}finally{delete globalThis.tt;}
});
