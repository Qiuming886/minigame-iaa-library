import test from 'node:test';
import assert from 'node:assert/strict';
import { W, WORLD_W, CAMERA_MAX, spot, depthScale, coverScale, pigLift, PanoramaCamera } from '../src/panorama.js';
import { DoodleStage } from '../src/doodleStage.js';
import { GameModel } from '../src/model.js';

const tick = (camera, n=180) => { for(let i=0;i<n;i++)camera.update(1/60); };
const canvas = { getBoundingClientRect:()=>({left:10,top:20,width:360,height:470}) };
function sceneFor(state) {
  const scene=Object.create(DoodleStage.prototype);
  Object.assign(scene,{state,canvas,camera:new PanoramaCamera(),time:1});return scene;
}

test('650px panorama starts centred and inertia and guided travel stay within edges',()=>{
  assert.equal(W,360);assert.equal(WORLD_W,650);assert.equal(CAMERA_MAX,290);
  const camera=new PanoramaCamera();assert.equal(camera.x,145);
  camera.begin();camera.drag(50,.1);assert.equal(camera.x,95);camera.end();camera.update(.05);
  assert.ok(camera.x<95,'momentum continues in the drag direction');tick(camera);assert.ok(camera.x>=0);
  camera.goTo(999);tick(camera);assert.equal(camera.x,290);
  camera.goTo(-999);tick(camera);assert.equal(camera.x,0);
  camera.begin();camera.drag(-500,.1);camera.end();tick(camera);assert.equal(camera.x,290);
  camera.reset();assert.equal(camera.x,145);assert.equal(camera.velocity,0);
  const reduced=new PanoramaCamera(true);reduced.goTo(290);assert.equal(reduced.x,290);
  reduced.begin();reduced.drag(10,.1);reduced.end();assert.equal(reduced.velocity,0);
});

test('near and far creatures and all cover tiers share one continuous perspective',()=>{
  assert.equal(depthScale(-2.35),.82);assert.equal(depthScale(-.05),1.07);assert.equal(depthScale(2.25),1.32);
  assert.ok(coverScale({z:2,sizeTier:'big'})>coverScale({z:2,sizeTier:'med'}));
  assert.ok(coverScale({z:2,sizeTier:'med'})>coverScale({z:2,sizeTier:'small'}));
  assert.ok(spot(-5.4,-2.35).x>=0);assert.ok(spot(5.4,2.25).x<=650);
  assert.ok(spot(0,-2.35).y<65);assert.ok(spot(0,2.25).y>420);
});

test('screen picking follows camera and depth, with foreground covers occluding pigs',()=>{
  for(const cameraX of [0,145,290])for(const z of [-2.1,0,2.1]){
    const pig={id:1,x:(cameraX+180-325)/54,z,type:'pink',status:'running'},scene=sceneFor({pigs:[pig],covers:[]});
    scene.camera.x=cameraX;
    const p=scene.project(pig.x,0,z);
    assert.equal(Math.round(p.x),190);
    const bodyY=p.y-pigLift('pink')*depthScale(z);
    assert.deepEqual(scene.pick(p.x,bodyY),{kind:'pig',id:1});
    assert.equal(scene.pick(p.x+80,bodyY),null);
    assert.deepEqual(scene.localPoint(p.x,p.y),spot(pig.x,z));
  }
  const pig={id:1,x:0,z:0,type:'pink',status:'running'},cover={id:3,x:0,z:.1,kind:'bush',sizeTier:'big'};
  const scene=sceneFor({pigs:[pig],covers:[cover]});const p=scene.project(0,0,0);
  assert.deepEqual(scene.pick(p.x,p.y-40),{kind:'cover',id:3});
  scene.state.covers[0].z=-.1;
  assert.deepEqual(scene.pick(p.x,p.y-40),{kind:'pig',id:1});
});

test('offscreen hidden and rare pigs yield usable direction navigation without starting a round',()=>{
  const state={phase:'ready',pigs:[{id:1,type:'disguise',status:'hiding',coverId:1,x:-4.6,z:0},{id:2,type:'gold',status:'running',x:5,z:1}],covers:[{id:1,x:-4.6,z:0}]};
  const scene=sceneFor(state),hints=scene.getHints();assert.ok(hints.left);assert.ok(hints.right);
  scene.focusHint('left');tick(scene.camera);assert.equal(scene.cameraX,0);assert.equal(state.phase,'ready');
  assert.equal(scene.getHints().left,null);scene.focusHint('right');tick(scene.camera);assert.equal(scene.cameraX,290);
  assert.equal(scene.getHints().right,null);state.phase='settled';assert.deepEqual(scene.getHints(),{left:null,right:null});
});
