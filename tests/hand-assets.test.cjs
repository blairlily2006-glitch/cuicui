const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const source = readFileSync(join(__dirname,'../app/src/input/hand-tracking.js'),'utf8');
const url = 'https://example.test/hand.task';

test('hand downloads retry truncated responses and reuse the valid cache entry',async()=>{
  let requests=0,stored;
  const cache={
    match:async()=>stored?.clone(),
    put:async(key,data)=>{assert.equal(key,url);stored=data;}
  };
  const asset=Function('fetch',source+'\nreturn handAsset;')(
    async()=>new Response(++requests===1?'ab':'abcd')
  );
  const read=()=>asset(cache,url,4,new AbortController().signal,()=>{});
  assert.equal(new TextDecoder().decode(await read()),'abcd');
  assert.equal(new TextDecoder().decode(await read()),'abcd');
  assert.equal(requests,2);
});

test('a storage failure does not prevent hand loading, cancellation does not retry',async()=>{
  const cache={match:async()=>{throw Error('blocked');},put:async()=>{throw Error('full');}};
  const controller=new AbortController();
  let requests=0;
  const asset=Function('fetch',source+'\nreturn handAsset;')(async()=>{
    requests++;
    controller.signal.throwIfAborted();
    return new Response('abcd');
  });
  const read=()=>asset(cache,url,4,controller.signal,()=>{});
  assert.equal((await read()).length,4);
  controller.abort();
  await assert.rejects(read(),{name:'AbortError'});
  assert.equal(requests,2);
});

test('preload and camera share one pending job and abort before starting inference',async()=>{
  let starts=0,release;
  const hands=Function('prepare',source+`
    prepareHands=prepare;
    return {preloadHandTracker,createHandTracker};
  `)(job=>new Promise((resolve,reject)=>{
    starts++;
    job.controller.signal.addEventListener('abort',()=>reject(job.controller.signal.reason));
    release=resolve;
  }));
  const controller=new AbortController();
  hands.preloadHandTracker();
  const tracker=hands.createHandTracker({signal:controller.signal});
  controller.abort();
  await assert.rejects(tracker,{name:'AbortError'});
  assert.equal(starts,1);
  const retry=hands.createHandTracker();
  release({HandLandmarker:{createFromOptions:async()=>({ok:true})}});
  assert.equal((await retry).landmarker.ok,true);
  assert.equal(starts,2);
});
