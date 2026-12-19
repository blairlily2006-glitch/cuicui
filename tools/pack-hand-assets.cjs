// Regenerate the static downloads when upgrading the bundled MediaPipe files.
const {readFileSync, writeFileSync, mkdirSync} = require('node:fs');
const {join} = require('node:path');
const {gzipSync} = require('node:zlib');

const root = join(__dirname, '../app/vendor');
const files = [
  'hand-landmarker/hand_landmarker.task',
  'mediapipe-0.10.14/wasm/vision_wasm_internal.wasm',
  'mediapipe-0.10.14/wasm/vision_wasm_nosimd_internal.wasm'
];
const chunkSize = 768 * 1024;
for (const file of files) {
  const path = join(root, file);
  const data = readFileSync(path);
  mkdirSync(`${path}.parts`, {recursive:true});
  for (let offset = 0; offset < data.length; offset += chunkSize) {
    const chunk = data.subarray(offset, offset + chunkSize);
    writeFileSync(`${path}.parts/${offset / chunkSize}.bin`, gzipSync(chunk, {level:9}));
  }
}
