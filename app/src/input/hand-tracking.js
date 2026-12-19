// 游戏和手势测试页共用同一套模型和识别参数。点击摄像头按钮时才加载运行库。
async function createHandTracker() {
  const runtime = new URL('vendor/mediapipe-0.10.14', document.baseURI).href;
  const modelAssetPath = new URL('vendor/hand-landmarker/hand_landmarker.task', document.baseURI).href;
  const { FilesetResolver, HandLandmarker } = await import(runtime + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(runtime + '/wasm');

  // Leave WebGL to the 3D scene. Software GPU startup can stall the video stream.
  const delegate = 'CPU';
  const landmarker = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath, delegate },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  });
  return { landmarker, delegate, modelSrc: '本地文件' };
}
