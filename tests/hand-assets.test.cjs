const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {gzipSync,gunzipSync} = require('node:zlib');
const source = readFileSync(join(__dirname,'../app/src/input/hand-tracking.js'),'utf8');
const url = 'https://example.test/hand.task';

test('compressed model and both engine variants reconstruct the bundled files exactly',()=>{
  for (const file of [
    'hand-landmarker/hand_landmarker.task',
    'mediapipe-0.10.14/wasm/vision_wasm_internal.wasm',
    'mediapipe-0.10.14/wasm/vision_wasm_nosimd_internal.wasm'
  ]) {
    const path=join(__dirname,'../app/vendor',file);
    const original=readFileSync(path);
    const size=768*1024;
    for(let offset=0;offset<original.length;offset+=size){
      const chunk=gunzipSync(readFileSync(`${path}.parts/${offset/size}.bin`));
      assert.deepEqual(chunk,original.subarray(offset,offset+size));
    }
  }
});

test('only a truncated part retries and a subsequent visit can reuse all parts',async()=>{
  const stored=new Map(),requests=[0,0,0];
  const cache={
    match:async key=>stored.get(key)?.clone(),
    put:async(key,data)=>stored.set(key,data)
  };
  const size=768*1024;
  const chunks=[Buffer.alloc(size,1),Buffer.alloc(size,2),Buffer.alloc(19,3)];
  const read=Function('fetch',source+'\nreturn handParts;')(async path=>{
    const i=Number(path.split('/').pop().split('.')[0]);
    const compressed=gzipSync(chunks[i]);
    requests[i]++;
    return new Response(i===1&&requests[i]===1 ? compressed.subarray(0,-4) : compressed);
  });
  const expected=Buffer.concat(chunks);
  for(let visit=0;visit<2;visit++){
    let last=0;
    const bytes=await read(cache,url,expected.length,new AbortController().signal,n=>{
      assert.ok(n>last&&n<=expected.length);
      last=n;
    },2);
    assert.equal(last,expected.length);
    assert.deepEqual(Buffer.from(bytes),expected);
    assert.deepEqual(requests,[1,2,1]);
  }
});

test('slow first parts reduce concurrency without losing or repeating any part',async()=>{
  let active=0,requests=0,peakAfterFirstBatch=0;
  const size=768*1024;
  const read=Function('Date','download',source+`
    handAsset=download;
    return handParts;
  `)({now:()=>requests>=4?5000:0},async(_,path)=>{
    const later=++requests>4;
    if(later)peakAfterFirstBatch=Math.max(peakAfterFirstBatch,++active);
    await new Promise(resolve=>setImmediate(resolve));
    if(later)active--;
    return new Uint8Array(size).fill(Number(path.split('/').pop().split('.')[0]));
  });
  const bytes=await read(null,url,10*size,new AbortController().signal,()=>{},4);
  assert.equal(requests,10);
  assert.equal(peakAfterFirstBatch,2);
  for(let i=0;i<10;i++)assert.equal(bytes[i*size],i);
});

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
  const hands=Function('setTimeout','prepare',source+`
    prepareHands=prepare;
    return {preloadHandTracker,createHandTracker};
  `)(()=>{},job=>new Promise((resolve,reject)=>{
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
