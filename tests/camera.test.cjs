'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {setImmediate: tick} = require('node:timers/promises');

const source = readFileSync(join(__dirname, '../app/src/input/gestures.js'), 'utf8');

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

test('a slow hand download can be cancelled without ever opening the camera', async t => {
  let release;
  const {click, $, media} = setup(t,({onProgress})=>new Promise(resolve=>{
    onProgress(32);
    release=resolve;
  }));
  media.getUserMedia=t.mock.fn();
  click('#camBtn');
  assert.match($('#msg').textContent,/32%/);
  click('#mouseBtn');
  release({});
  await tick();
  assert.equal(media.getUserMedia.mock.callCount(),0);
  assert.equal($('#camera').hidden,true);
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
