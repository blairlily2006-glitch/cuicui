'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {setImmediate: tick} = require('node:timers/promises');

const source = readFileSync(join(__dirname, '../app/src/input/gestures.js'), 'utf8');

test('basic tracking requires a steady fist, spread fingers, then a fist, and releases on loss',()=>{
  const {centerPose,quickGrip}=Function(source+'\nreturn {centerPose,quickGrip}')();
  const frame=new Uint8ClampedArray(64*64*4);
  const fill=(x,y,w,h,color)=>{
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)frame.set(color,4*(64*j+i));
  };
  const presses=[],hints=[];
  const step=quickGrip(on=>presses.push(on),hint=>hints.push(hint));
  for(const palm of [[235,175,134],[75,51,38]]){
    fill(0,0,64,64,[50,90,110]);
    assert.equal(centerPose(frame),'');
    fill(20,20,25,24,palm);
    assert.equal(centerPose(frame),'fist');
    for(let i=0;i<4;i++)fill(20+7*i,4,4,16,palm);
    assert.equal(centerPose(frame),'open');
  }
  function hold(pose,t){step(pose,t);step(pose,t+200);}
  hold('open',0);hold('fist',400);hold('open',4000);
  assert.deepEqual(presses,[]);
  hold('fist',4500);hold('open',5000);hold('fist',5400);
  hold('open',6000);hold('fist',6400);hold('',7000);step('',7400);
  assert.deepEqual(presses,[true,false,true,false]);
  assert.equal(hints.at(-1),'center');
});

function setup(t, waitForHandAssets=async()=>({})) {
  const nodes = {};
  const noop = () => {};
  const $ = selector => nodes[selector] ??= Object.assign(new EventTarget(), {
    hidden: true, classList: {toggle: noop}, setAttribute: noop,
    getContext: () => ({clearRect: noop, setTransform: noop}),
    getBoundingClientRect: () => ({}), play: async () => {}
  });
  const track = Object.assign(new EventTarget(), {stop: t.mock.fn()});
  const stream = {getTracks: () => [track], getVideoTracks: () => [track]};
  const media = {getUserMedia: async () => stream};
  const tracker = {close: t.mock.fn()};
  const create = Function('document','window','navigator','HandPose','createHandTracker','waitForHandAssets',
    `${source}\nreturn createGestureInput;`)(
    {querySelector: $, addEventListener: noop}, {isSecureContext: true, addEventListener: noop},
    {mediaDevices: media}, {}, async () => ({landmarker: tracker}), waitForHandAssets
  );
  const THREE = {MathUtils: {clamp: (x, lo, hi) => Math.min(hi, Math.max(lo, x))}, Vector3: class {}};
  const input = create({THREE, fingers: new Map(), getModel: noop});
  t.after(input.stopCam);
  const click = id => $(id).dispatchEvent(new Event('click'));
  return {input, $, click, media, track, stream, tracker};
}

test('preview starts immediately and cancellation stops both video and a slow download', async t => {
  let release,signal;
  const {click, $, media, track, stream, input} = setup(t,({onProgress,signal:abort})=>new Promise(resolve=>{
    signal=abort;
    onProgress(32);
    release=resolve;
  }));
  media.getUserMedia=t.mock.fn(async()=>stream);
  click('#camBtn');
  assert.equal(media.getUserMedia.mock.callCount(),1);
  await tick();
  assert.equal($('#vid').srcObject,stream);
  assert.equal($('#preview').hidden,false);
  assert.match($('#msg').textContent,/32%/);
  click('#mouseBtn');
  release({});
  await tick();
  assert.equal(signal.aborted,true);
  assert.equal(track.stop.mock.callCount(),1);
  assert.equal(input.active,false);
  assert.equal($('#camera').hidden,true);
});

test('model download failure closes the live preview and offers a retry', async t => {
  let fail;
  const {click, $, track} = setup(t,()=>new Promise((_,reject)=>{fail=reject;}));
  click('#camBtn');
  await tick();
  fail(Error('offline'));
  await tick();
  assert.equal(track.stop.mock.callCount(),1);
  assert.equal($('#vid').srcObject,null);
  assert.equal($('#goBtn').hidden,false);
  assert.match($('#msg').textContent,/手势资源加载失败/);
});

test('a late camera grant after cancellation releases the stream without showing it', async t => {
  const {click, $, media, stream, track} = setup(t);
  let grant;
  media.getUserMedia = () => new Promise(resolve => { grant = resolve; });
  click('#camBtn');
  await tick();
  click('#mouseBtn');
  grant(stream);
  await tick();
  assert.equal(track.stop.mock.callCount(), 1);
  assert.equal($('#vid').srcObject, null);
  assert.equal($('#camera').hidden, true);
});

test('camera denial is retryable, and a disconnected camera releases the tracker', async t => {
  const {click, $, media, stream, track, tracker, input} = setup(t);
  media.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
  click('#camBtn');
  await tick();
  assert.match($('#msg').textContent, /访问被拒绝/);
  assert.equal($('#goBtn').hidden, false);
  media.getUserMedia = async () => stream;
  click('#goBtn');
  await tick();
  assert.equal(input.active, true);
  assert.equal($('#vid').srcObject, stream);
  assert.equal($('#preview').hidden, false);
  track.dispatchEvent(new Event('ended'));
  assert.equal(input.active, false);
  assert.equal(tracker.close.mock.callCount(), 1);
  assert.equal($('#vid').srcObject, null);
  assert.match($('#msg').textContent, /已断开/);
  assert.equal($('#goBtn').hidden, false);
});
