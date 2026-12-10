import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawRoadmapMap, RoadmapView } from '../src/roadmapView.js';
import { roadmapFor } from '../src/progression.js';
import { doodle } from '../src/doodleStage.js';

const names=['丛林','办公桌','海岛','便利店','夜市','地铁','游乐场','澡堂','麻将馆','健身房','海底捞','月球'];
const progress=(stage,result=null,maxStage=stage)=>roadmapFor({stage,result,maxStage});
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Model the actual Canvas state stack (including affine transforms and dashes),
// so finite local arguments cannot conceal broken translated label positions.
function recordingCanvas(width=340,height=460) {
  const calls=[],texts=[],strokes=[],stack=[];
  const state={matrix:[1,0,0,1,0,0],dash:[8,2],globalAlpha:.6,globalCompositeOperation:'destination-over',fillStyle:'initial',strokeStyle:'initial',lineWidth:7,lineCap:'butt',lineJoin:'miter',font:'12px serif',textAlign:'left',textBaseline:'alphabetic'};
  const snapshot=()=>structuredClone(state),initial=snapshot();
  let path=[];
  const position=(x,y)=>{const [a,b,c,d,e,f]=state.matrix;return [a*x+c*y+e,b*x+d*y+f];};
  const methods={
    save(){stack.push(snapshot());},
    restore(){assert.ok(stack.length>0,'restore cannot underflow');Object.assign(state,stack.pop());},
    setTransform(...matrix){state.matrix=matrix;},
    translate(x,y){const [a,b,c,d,e,f]=state.matrix;state.matrix=[a,b,c,d,e+a*x+c*y,f+b*x+d*y];},
    rotate(angle){const [a,b,c,d,e,f]=state.matrix,co=Math.cos(angle),si=Math.sin(angle);state.matrix=[a*co+c*si,b*co+d*si,c*co-a*si,d*co-b*si,e,f];},
    scale(x,y){const [a,b,c,d,e,f]=state.matrix;state.matrix=[a*x,b*x,c*y,d*y,e,f];},
    setLineDash(dash){state.dash=[...dash];},
    beginPath(){path=[];},moveTo(x,y){path.push(position(x,y));},lineTo(x,y){path.push(position(x,y));},
    arc(x,y,r,start,end){assert.ok(r>=0);for(let i=0;i<=24;i++){const angle=start+(end-start)*i/24;path.push(position(x+r*Math.cos(angle),y+r*Math.sin(angle)));}},
    stroke(){strokes.push({color:state.strokeStyle,width:state.lineWidth,dash:[...state.dash],path:[...path]});},
    fillText(text,x,y){texts.push({text,position:position(x,y),color:state.fillStyle,font:state.font});},
    fill(){},fillRect(){},closePath(){},clip(){}
  };
  const ctx=new Proxy(state,{
    get(o,key){
      if(key in methods)return (...args)=>{
        for(const arg of args.flat())if(typeof arg==='number')assert.ok(Number.isFinite(arg),`${key} received ${arg}`);
        calls.push([key,...structuredClone(args)]);methods[key](...args);
      };
      assert.ok(key in o,`unexpected Canvas method/property ${String(key)}`);return o[key];
    },
    set(o,key,value){if(typeof value==='number')assert.ok(Number.isFinite(value),String(key));calls.push(['set',key,value]);o[key]=value;return true;}
  });
  return {canvas:{width,height,getContext:()=>ctx},ctx,calls,texts,strokes,stack,snapshot,initial};
}

for(let stage=1;stage<=24;stage++)test(`roadmap stage ${stage}: twelve in-bounds stops per chapter, finite geometry, balanced state and one current pig`,()=>{
  const r=recordingCanvas(),p=progress(stage),before=structuredClone(p);
  drawRoadmapMap(r.canvas,p);
  const expectedNames=stage>=13?[...names.slice(0,11),'火星']:names;
  const labels=r.texts.filter(t=>expectedNames.includes(t.text));
  assert.deepEqual(labels.map(t=>t.text),expectedNames);assert.equal(new Set(labels.map(t=>t.position.join(','))).size,12);
  for(const {position:[x,y]} of r.texts)assert.ok(x>=0&&x<=340&&y>=0&&y<=460,`text outside map: ${x},${y}`);
  for(const {path} of r.strokes)for(const point of path)assert.ok(point.every(Number.isFinite));
  const markers=r.texts.filter(t=>t.text==='你在这');assert.equal(markers.length,1);
  const [mx,my]=markers[0].position,[lx,ly]=labels[(stage-1)%12].position;assert.ok(Math.abs(mx-lx)<2&&ly-my>60&&ly-my<70);
  assert.equal(r.texts.filter(t=>t.text==='✓').length,Math.min((stage-1)%12,11));
  assert.equal(r.strokes.filter(s=>s.color==='#d39933'&&s.width===3.5).length,Math.min((stage-1)%12,11));
  assert.equal(r.strokes.filter(s=>s.dash.join(',')==='3,6').length,11-Math.min((stage-1)%12,11));
  assert.equal(r.stack.length,0);assert.deepEqual(r.snapshot(),r.initial);assert.deepEqual(p,before);
});

test('roadmap is steady across boil frames, redraws all terrain, and changes its drawing signature with progress',()=>{
  const signatures=new Set();
  for(const p of [progress(1),progress(3),progress(8),progress(12),progress(12,true),progress(13),progress(19)]){
    const a=recordingCanvas(),b=recordingCanvas();doodle.frame(37);drawRoadmapMap(a.canvas,p);doodle.frame(2);drawRoadmapMap(b.canvas,p);
    assert.deepEqual(a.calls,b.calls);signatures.add(JSON.stringify(a.calls));
    for(const color of ['#f6eedb','#dce7bf','#f2dfab','#efd3ca','#cee3d9','#344662'])assert.ok(a.calls.some(c=>c[0]==='set'&&c[1]==='fillStyle'&&c[2]===color),color);
  }
  assert.equal(signatures.size,7,'second chapter has its own progress and heading');
});

test('first-chapter settlement retains twelve paid stamps; infinity activates only on entry, gifts unlock at 3/5/8/12/16',()=>{
  const p=progress(12,true),r=recordingCanvas();drawRoadmapMap(r.canvas,p);
  assert.equal(r.texts.filter(t=>t.text==='✓').length,12);assert.equal(r.texts.filter(t=>t.text==='你在这').length,0);
  assert.ok(r.texts.some(t=>t.text==='还清12关 → 暴富篇'));assert.equal(p.nodes[12].status,'locked');
  assert.deepEqual(p.nodes.filter(n=>n.gift).map(n=>n.stage),[3,5,8,12,16]);
  assert.equal(p.summary,'已还清 12/24 关');
  const old=progress(1,null,9);assert.equal(old.cleared,8);assert.equal(old.nodes[8].status,'open');assert.ok(old.nodes[8].milestoneUnlocked);
  const revisit=recordingCanvas();drawRoadmapMap(revisit.canvas,old);assert.equal(revisit.stack.length,0);
});

test('roadmap scales all twelve labels consistently at 2x and restores caller state even when drawing throws',()=>{
  const a=recordingCanvas(),b=recordingCanvas(680,920),p=progress(7);drawRoadmapMap(a.canvas,p);drawRoadmapMap(b.canvas,p);
  assert.deepEqual(b.texts.map(t=>t.position),a.texts.map(t=>t.position.map(n=>n*2)));
  assert.deepEqual(b.snapshot(),b.initial);
  const broken=recordingCanvas();
  // Throw after the outer save, before primitives create their nested saves.
  const badCanvas={width:340,height:460,getContext:()=>new Proxy(broken.ctx,{get(o,k){if(k==='fillRect')return ()=>{throw new Error('canvas failed');};return o[k];}})};
  assert.throws(()=>drawRoadmapMap(badCanvas,p),/canvas failed/);assert.equal(broken.stack.length,0);assert.deepEqual(broken.snapshot(),broken.initial);
  assert.doesNotThrow(()=>drawRoadmapMap({getContext:()=>null},p));
});

test('roadmap markup places local Canvas above a compact semantic index with no external resources',()=>{
  const html=read('index.html'),css=read('styles.css'),source=read('src/roadmapView.js');
  assert.match(html,/<canvas id="roadmap-canvas" class="roadmap-canvas" width="340" height="460" aria-label="24关双篇章手绘冒险路线图"><\/canvas>/);
  assert.ok(html.indexOf('id="roadmap-progress"')<html.indexOf('id="roadmap-canvas"'));
  assert.ok(html.indexOf('id="roadmap-canvas"')<html.indexOf('<ol id="roadmap-nodes"'));
  assert.doesNotMatch(html+css+source,/roadmap-note|roadmap-entry|roadmap-milestone/);
  assert.match(css,/\.roadmap-canvas\{[^}]*width:100%[^}]*height:auto[^}]*aspect-ratio:340\/460/);
  assert.match(css,/\.roadmap-node\{[^}]*white-space:nowrap/);
  for(const code of [html,css,source,read('src/doodleStage.js'),read('src/progression.js')]){
    // Inline SVG namespaces identify the format and never request a resource.
    assert.doesNotMatch(code.replaceAll('http://www.w3.org/2000/svg',''),/https?:\/\/|@import\b|new\s+Image\b|\bfetch\s*\(/);
  }
  assert.doesNotMatch(source,/\bdrawImage\s*\(/);
});

test('opening redraws current progress, resets map scroll, keeps twelve single-line entries and restores focus',t=>{
  const r=recordingCanvas(),elements=new Map(),listeners=new Map();
  const element=id=>{
    if(!elements.has(id))elements.set(id,{id,hidden:false,style:{},attributes:{},children:[],scrollTop:200,
      ...(id==='roadmap-canvas'?r.canvas:{}),
      setAttribute(k,v){this.attributes[k]=v;},addEventListener(k,fn){listeners.set(id+':'+k,fn);},
      replaceChildren(){this.children=[];},append(item){this.children.push(item);},focus(){document.activeElement=this;}});
    return elements.get(id);
  };
  const oldDocument=globalThis.document;t.after(()=>{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;});
  globalThis.document={getElementById:element,createElement:()=>element('li-'+elements.size),activeElement:element('caller')};
  const model={state:{stage:1,maxStage:1,result:null}},view=new RoadmapView(model);view.open();
  assert.equal(element('roadmap-card').scrollTop,0);assert.equal(view.isOpen,true);assert.equal(document.activeElement.id,'roadmap-close');
  const initial=JSON.stringify(r.calls),entries=element('roadmap-nodes').children;assert.equal(entries.length,12);
  for(const item of entries){assert.doesNotMatch(item.innerHTML,/<(?:p|h3|br|div)\b/);assert.match(item.innerHTML,/ · .* · .*¥.* · /);}
  assert.equal(entries[0].attributes['aria-current'],'step');
  view.close();assert.equal(document.activeElement.id,'caller');assert.equal(element('roadmap-open').attributes['aria-expanded'],'false');
  model.state={stage:8,maxStage:8,result:null};r.calls.length=0;view.open();
  assert.notEqual(JSON.stringify(r.calls),initial);assert.equal(element('roadmap-nodes').children.length,12);
  assert.equal(element('roadmap-progress').attributes['aria-valuenow'],'7');assert.equal(element('roadmap-fill').style.width,`${7/24*100}%`);
  assert.equal(element('roadmap-nodes').children[7].attributes['aria-current'],'step');
  assert.match(element('roadmap-nodes').children[7].attributes['aria-label'],/发疯工位.*已达成/);
  listeners.get('roadmap-modal:click')({target:element('roadmap-card')});assert.equal(view.isOpen,true);
  listeners.get('roadmap-modal:click')({target:element('roadmap-modal')});assert.equal(view.isOpen,false);
});
