'use strict';

function startSqueezeGame(THREE, RoomEnvironment, makeToy) {
  const $ = selector => document.querySelector(selector);
  const canvas = $('#gl');

  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
  catch(e){const f=$('#fail');f.textContent='这个浏览器没打开 3D（WebGL）。换个浏览器，或者在系统设置里打开硬件加速再试。';f.hidden=false;throw e;}
  const dpr=Math.min(window.devicePixelRatio||1,2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(30,1,0.1,80);
  const pmrem=new THREE.PMREMGenerator(renderer);
  const room=new RoomEnvironment(renderer);
  scene.environment=pmrem.fromScene(room,0.04).texture;
  room.dispose();pmrem.dispose();
  scene.background=new THREE.Color();
  const sun=new THREE.DirectionalLight(0xffffff,1.5);
  sun.position.set(-2.4,6,3.2);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-3.2,right:3.2,top:3.2,bottom:-3.2,near:1,far:16});
  sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.025;
  scene.add(sun,sun.target);

  const fingers = new Map();
  const events = {cracks:0, crush:0, land:0, ticks:0, squish:0};
  let pressId = 0, toy;
  const nextId = () => ++pressId;
  const feedback = createToyFeedback(fingers);
  const soft = createSoftBody({THREE, renderer, scene, sun, fingers, events, feedback});
  const getModel = () => soft;
  const gestures = createGestureInput({
    THREE, camera, fingers, getModel, getToy: () => toy, soft, feedback, nextId
  });
  const pointer = createPointerInput({
    THREE, camera, canvas, fingers, getModel, soft, feedback, nextId,
    isCameraOn: () => gestures.active
  });

  function fit() {
    const width = canvas.clientWidth || innerWidth, height = canvas.clientHeight || innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width/height;
    soft.fit(camera, width, height);
    gestures.resize();
  }
  function reset() {
    pointer.clear();
    gestures.reset();
    soft.reset();
  }
  $('#resetBtn').addEventListener('click', () => { feedback.unlock(); reset(); });
  let last, animation;
  function resume(work) {
    toy = makeToy(work);
    soft.select(toy);
    $('#toyName').textContent = $('#toyName').title = toy.name;
    document.documentElement.style.setProperty('--bg', toy.background);
    scene.background.set(toy.background);
    reset();
    fit();
    addEventListener('resize', fit);
    last = performance.now();
    animation = requestAnimationFrame(frame);
    window.__niniGameReady = true;
  }
  function pause() {
    if (!animation) return;
    cancelAnimationFrame(animation);
    animation = null;
    removeEventListener('resize', fit);
    pointer.clear();
    gestures.stopCam();
    window.__niniGameReady = false;
  }
  function frame(now) {
    animation = requestAnimationFrame(frame);
    const dt = Math.min((now-last)/1000, 1/30);
    last = now;
    if (dt <= 0) return;
    gestures.update(dt);
    pointer.update(dt);
    const redraw = soft.advance(dt);
    feedback.flush(events);
    if (redraw) renderer.render(scene, camera);
    gestures.draw();
  }
  return {resume, pause};
}
