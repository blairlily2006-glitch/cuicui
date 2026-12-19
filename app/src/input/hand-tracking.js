// 游戏和手势测试页共用同一套模型和识别参数。点击摄像头按钮时才加载运行库。
async function createHandTracker({signal, onProgress} = {}) {
  const runtime = new URL('vendor/mediapipe-0.10.14', document.baseURI).href;
  const modelAssetPath = new URL('vendor/hand-landmarker/hand_landmarker.task', document.baseURI).href;
  const { FilesetResolver, HandLandmarker } = await import(runtime + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(runtime + '/wasm');

  // Download both large files in parallel. Count decoded bytes, even on compressed responses.
  let received = 0;
  const total = (files.wasmBinaryPath.includes('nosimd') ? 9294247 : 9423986) + 7819105;
  async function download(url) {
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error(`Hand tracking asset: HTTP ${response.status}`);
    if (!response.body || !onProgress) return response.arrayBuffer();
    const reader = response.body.getReader();
    const chunks = [];
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onProgress(Math.min(100, Math.floor(100 * received / total)));
    }
    return new Blob(chunks).arrayBuffer();
  }
  const [wasm, model] = await Promise.all([download(files.wasmBinaryPath), download(modelAssetPath)]);
  const wasmUrl = URL.createObjectURL(new Blob([wasm], {type:'application/wasm'}));
  // Leave WebGL to the 3D scene. Software GPU startup can stall the video stream.
  const delegate = 'CPU';
  try {
    const landmarker = await HandLandmarker.createFromOptions({...files, wasmBinaryPath:wasmUrl}, {
      baseOptions: { modelAssetBuffer:new Uint8Array(model), delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    });
    return { landmarker, delegate, modelSrc: '本地文件' };
  } finally {
    URL.revokeObjectURL(wasmUrl);
  }
}
