'use strict';

const {readFileSync} = require('node:fs');
const {join} = require('node:path');

module.exports = async function createSoftGame() {
  const site = join(__dirname, '../../app');
  const read = file => readFileSync(join(site, file), 'utf8');
  const three = readFileSync(join(site, 'vendor/three-r160/three.module.js'), 'base64');
  const THREE = await import('data:text/javascript;base64,' + three);
  // Exercise the shipped meshes and physics. The tests only stub texture painting and sound.
  const noop = () => {};
  const paint = {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}), putImageData:noop,
    createLinearGradient: () => ({addColorStop: noop}), measureText: () => ({width: 60}),
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, ellipse: noop, roundRect: noop,
    fill: noop, fillRect: noop, clearRect: noop, fillText: noop, stroke: noop, drawImage: noop,
    save: noop, restore: noop, translate: noop, scale: noop
  };
  const document = {createElement: () => ({getContext: () => paint})};
  const scripts = Array.from(read('index.html').matchAll(/<script src="(src\/[^"]+)"/g), match => read(match[1]));
  // Historical physics cases still exercise these meshes outside the DIY app.
  for (const file of ['tomato','chocolate/mold','chocolate/topping','apple/clay-grain',
    'apple/model','apple/pull','apple/stack','seal','catalog']) {
    scripts.push(read(`src/toys/${file}.js`));
  }
  const models = [read('src/studio/catalog.js'),read('src/studio/models.js')].join('\n')
    .replace(/^(import |export \{).*$/gm,'').replaceAll('export ','');
  const {createSoftBody, createToyCatalog, createPressContact, AppleStack, studio} = Function('document','matchMedia',
    scripts.join('\n') + `\nfunction studio(T){${models}
      return {ids,squishy,makeToy,geometryFor,waxLayer,front};}
      return {createSoftBody, createToyCatalog, createPressContact, AppleStack, studio};`
  )(document,()=>({matches:true}));
  const scene = new THREE.Scene(), fingers = new Map(), events = {cracks:0, crush:0, land:0, ticks:0, squish:0};
  const model = createSoftBody({
    THREE, scene, fingers, events, sun: new THREE.DirectionalLight(), onCanRoll: noop,
    renderer: {capabilities: {getMaxAnisotropy: () => 1}},
    feedback: {snap: noop, crush: noop, splash: noop, vibrate: noop, crinkle: noop}
  });
  return {THREE, scene, fingers, events, model, toys:createToyCatalog(), createPressContact, studio:studio(THREE),
    createAppleStack:()=>new AppleStack(THREE,null,events)};
};
