// Both the game and the diagnostic page use the same versioned local assets.
let handJob;

async function handAsset(cache, url, size, signal, progress) {
  try {
    const hit = await cache?.match(url);
    if (hit) {
      const bytes = new Uint8Array(await hit.arrayBuffer());
      if (bytes.length === size) {
        progress(size);
        return bytes;
      }
    }
  } catch {} // Storage may be restricted or full in private browsing.
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {signal, cache:attempt ? 'reload' : 'default'});
      if (!response.ok) throw Error(`Hand tracking asset: HTTP ${response.status}`);
      const reader = response.body?.getReader();
      const bytes = reader ? new Uint8Array(size) : new Uint8Array(await response.arrayBuffer());
      let offset = reader ? 0 : bytes.length;
      while (reader) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes.set(value, offset);
        offset += value.length;
        progress(offset);
      }
      if (offset !== size) throw Error('Incomplete hand tracking asset');
      progress(size);
      if (cache) cache.put(url, new Response(bytes)).catch(()=>{});
      return bytes;
    } catch (error) {
      if (attempt || signal.aborted) throw error;
    }
  }
}

async function prepareHands(job) {
  const handRuntime = new URL('vendor/mediapipe-0.10.14', document.baseURI).href;
  const handModel = new URL('vendor/hand-landmarker/hand_landmarker.task', document.baseURI).href;
  const {signal} = job.controller;
  const cache = (async()=>{
    try { return await window.caches?.open('nini-hands-0.10.14-v1'); } catch {}
  })();
  const sizes = [7819105,9423986], loaded = [0,0];
  const download = async (url,i) => handAsset(await cache,url,sizes[i],signal,n=>{
    loaded[i] = n;
    const percent = Math.floor(100*(loaded[0]+loaded[1])/(sizes[0]+sizes[1]));
    if (percent <= job.percent) return;
    job.percent = percent;
    job.listeners.forEach(fn=>fn(percent));
  });
  const [model, runtime] = await Promise.all([
    download(handModel,0),
    (async()=>{
      const {FilesetResolver, HandLandmarker} = await import(handRuntime + '/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(handRuntime + '/wasm');
      if (files.wasmBinaryPath.includes('nosimd')) sizes[1] = 9294247;
      const wasm = await download(files.wasmBinaryPath,1);
      return {HandLandmarker,files,wasm};
    })()
  ]);
  return {...runtime,model};
}

function getHandJob() {
  if (handJob) return handJob;
  const job = handJob = {controller:new AbortController(),listeners:new Set(),percent:0};
  const forget = ()=>{ if (handJob === job) handJob = null; };
  job.ready = prepareHands(job).then(result=>{
    // Keep the decoded buffers only briefly after speculative loading.
    job.expiry = setTimeout(forget, 30000);
    return result;
  },error=>{
    forget();
    job.controller.abort();
    throw error;
  });
  return job;
}

function preloadHandTracker() {
  getHandJob().ready.catch(()=>{});
}

async function waitForHandAssets({signal,onProgress} = {}) {
  if (signal?.aborted) throw new DOMException('Cancelled','AbortError');
  const job = getHandJob();
  const report = n=>onProgress?.(n);
  const cancel = ()=>{
    job.listeners.delete(report);
    if (!job.listeners.size) {
      job.controller.abort();
      if (handJob === job) handJob = null;
    }
  };
  job.listeners.add(report);
  signal?.addEventListener('abort',cancel,{once:true});
  try {
    report(job.percent);
    const assets = await job.ready;
    if (signal?.aborted) throw new DOMException('Cancelled','AbortError');
    return assets;
  } finally {
    job.listeners.delete(report);
    signal?.removeEventListener('abort',cancel);
  }
}

async function createHandTracker({signal,onProgress,assets} = {}) {
  const {HandLandmarker,files,wasm,model} = assets || await waitForHandAssets({signal,onProgress});
  if (signal?.aborted) throw new DOMException('Cancelled','AbortError');
  let wasmUrl;
  try {
    wasmUrl = URL.createObjectURL(new Blob([wasm], {type:'application/wasm'}));
    const delegate = 'CPU';
    const landmarker = await HandLandmarker.createFromOptions({...files, wasmBinaryPath:wasmUrl}, {
      baseOptions: {modelAssetBuffer:model, delegate},
      runningMode:'VIDEO', numHands:2,
      minHandDetectionConfidence:0.5, minHandPresenceConfidence:0.5, minTrackingConfidence:0.5
    });
    if (signal?.aborted) { landmarker.close(); throw new DOMException('Cancelled','AbortError'); }
    return {landmarker,delegate,modelSrc:'本地文件'};
  } finally {
    if (wasmUrl) URL.revokeObjectURL(wasmUrl);
  }
}
