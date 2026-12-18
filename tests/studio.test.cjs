'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const createSoftGame = require('./fixtures/soft-game.cjs');

test('studio wax preserves bare faces, local colours, thickness and legacy strokes', async () => {
  const {studio} = await createSoftGame();
  const {rgba,depth} = studio.waxLayer({mask:[0,1,152,904],color:2,thickness:15});
  assert.equal(depth[0],0);
  assert.equal(rgba[3],0);
  assert.deepEqual(rgba.slice(4,8),rgba.slice(8,12));
  assert.notDeepEqual(rgba.slice(8,11),rgba.slice(12,15));
  assert.ok(depth[3]>depth[2]);
});

test('an uncoated studio toy yields without any shell feedback', async () => {
  const {studio,model,THREE,fingers,events,createPressContact} = await createSoftGame();
  model.select(studio.makeToy(studio.squishy('toast')));
  model.reset();
  const height = model.surfaceZ(0,0);
  const ray = new THREE.Raycaster(new THREE.Vector3(0,0,5),new THREE.Vector3(0,0,-1));
  const finger = Object.assign(createPressContact(THREE),{pid:1,sx:0,sy:0,hold:0,boost:0});
  assert.ok(model.beginPointer(finger,ray));
  fingers.set(1,finger);
  events.cracks=events.crush=0;
  for(let i=0;i<40;i++){
    model.advancePointer(finger,ray.ray,1/30);
    model.advance(1/30);
  }
  assert.ok(model.surfaceZ(0,0)<height-.05);
  assert.equal(events.cracks+events.crush,0);
});

test('both variants of every studio shape can crack, rebound and reset', async () => {
  const {studio,model,THREE,scene,fingers,events,createPressContact} = await createSoftGame();
  assert.equal(studio.ids.length,12);
  for(const id of studio.ids)for(const variant of [0,1]){
    const label = id+' '+variant;
    const work = studio.squishy(id,variant);
    const geo = studio.geometryFor(work);
    const pin = studio.front(new THREE.Mesh(geo),0,0);
    work.decorations.push({...pin,kind:'蝴蝶结',rotation:30,size:1.2});
    work.wax.mask = Array.from({length:geo.index.count/3},(_,i)=>i%9?502:0);
    work.wax.mask[pin.face]=704;
    const toy = studio.makeToy(work);
    model.select(toy);
    model.reset();
    const core = scene.children.find(m=>m.geometry?.hasAttribute('juice')).geometry;
    const piece = toy.studio.decorationGroup.children.at(-1);
    const height = ()=>model.surfaceZ(0,0);
    const before = height(),anchorZ = piece.position.z;
    const point = model.keyboardPoint(new THREE.Vector3());
    assert.ok(point.z>before,label);
    const ray = new THREE.Raycaster(new THREE.Vector3(0,0,5),new THREE.Vector3(0,0,-1));
    events.cracks=events.crush=0;
    for(const pid of [1,2]){
      const finger = Object.assign(createPressContact(THREE),{pid,sx:0,sy:0,hold:0,boost:0});
      ray.ray.origin.x=(pid-1)*.24;
      assert.ok(model.beginPointer(finger,ray),label);
      fingers.set(pid,finger);
    }
    for(let i=0;i<40;i++){
      for(const f of fingers.values()){
        ray.ray.origin.x=(f.pid-1)*.24;
        model.advancePointer(f,ray.ray,1/30);
      }
      model.advance(1/30);
    }
    const pressed = height();
    assert.ok(pressed<before-.05,`${label} press ${before} -> ${pressed}`);
    assert.ok(events.cracks+events.crush>0,label+' crack');
    assert.ok(piece.position.z<anchorZ-.02,label+' anchor');
    fingers.clear();
    for(let i=0;i<40;i++)model.advance(1/30);
    assert.ok(height()>pressed+.03,`${label} rebound ${pressed} -> ${height()}`);
    assert.ok(core.attributes.position.array.every(Number.isFinite),label);
    model.reset();
    assert.ok(Math.abs(height()-before)<.015,label+' reset');
    geo.dispose();
  }
});
