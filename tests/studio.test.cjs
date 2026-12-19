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

test('both variants of every studio shape keep the press and flattened charm until reset', async () => {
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
    assert.ok(piece.scale.z<.6&&piece.scale.x>1.2,label+' flatten');
    const shape=core.attributes.position.array.slice(),scale=piece.scale.clone();
    fingers.clear();
    for(let i=0;i<40;i++)model.advance(1/30);
    assert.ok(core.attributes.position.array.every((v,i)=>v===shape[i]),label+' hold');
    assert.ok(piece.scale.equals(scale),label+' keep charm');
    assert.ok(core.attributes.position.array.every(Number.isFinite),label);
    model.reset();
    assert.ok(Math.abs(height()-before)<.015,label+' reset');
    assert.equal(piece.scale.z,1.2);
    geo.dispose();
  }
});

test('paw pads and overhanging decorations can be pressed independently',async()=>{
  const {studio,model,THREE,fingers,createPressContact}=await createSoftGame();
  const work=studio.squishy('paw');
  const pin=studio.front(new THREE.Mesh(studio.geometryFor(work)),0,.7);
  work.decorations.push({...pin,kind:'蝴蝶结',size:1.5,rotation:0});
  const original=JSON.stringify(work),toy=studio.makeToy(work);
  model.select(toy);model.reset();
  const parts=toy.studio.decorationGroup.children,pad=parts[0],bow=parts.at(-1);
  for(const [x,y,obj] of [[.22,.89,bow],[0,-.21,pad]]){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,y,5),new THREE.Vector3(0,0,-1));
    const finger=Object.assign(createPressContact(THREE),{pid:1,sx:0,sy:0,hold:0,boost:0});
    assert.ok(model.beginPointer(finger,ray));
    fingers.set(1,finger);
    for(let i=0;i<38;i++){model.advancePointer(finger,ray.ray,1/30);model.advance(1/30);}
    fingers.clear();model.advance(1/30);
    assert.ok(obj.scale.z<.6);
    if(obj===bow)assert.equal(pad.scale.z,1);
  }
  assert.ok(bow.scale.z<.6);
  assert.equal(JSON.stringify(work),original);
});

test('only filled toys burst on a deep press, stain the surface and reset cleanly',async()=>{
  const {studio,model,THREE,scene,fingers,createPressContact}=await createSoftGame();
  for(const [id,filling,expected] of [['paw',undefined,null],['paw','#ff3355','#ff3355'],['chocolate',undefined,'#ffd7bc'],['chocolate',null,null]]){
    const work=studio.squishy(id);
    if(filling!==undefined)work.filling=filling;
    const toy=studio.makeToy(work);
    assert.equal(toy.juice?.color??null,expected);
    model.select(toy);model.reset();
    const stain=scene.children.find(m=>m.geometry?.hasAttribute('juice')).geometry.attributes.juice.array;
    const syrup=scene.getObjectByName('studio-filling');
    assert.equal(syrup.visible,false);
    let firstArea=0;
    const ray=new THREE.Raycaster(new THREE.Vector3(0,0,5),new THREE.Vector3(0,0,-1));
    const f=Object.assign(createPressContact(THREE),{pid:1,sx:0,sy:0,hold:0,boost:0});
    assert.ok(model.beginPointer(f,ray));fingers.set(1,f);
    for(let i=0;i<39;i++){
      model.advancePointer(f,ray.ray,1/30);model.advance(1/30);
      if(i===12)assert.ok(!stain.some(Boolean));
      if(syrup.visible&&!firstArea)firstArea=stain.filter(v=>v>.12).length;
    }
    fingers.clear();model.advance(1/30);
    assert.equal(stain.some(Boolean),!!expected);
    assert.equal(syrup.visible,!!expected);
    if(expected){
      assert.equal(syrup.material.uniforms.tint.value.getHexString(),expected.slice(1));
      assert.ok(firstArea>0&&stain.filter(v=>v>.12).length>firstArea);
    }
    model.reset();
    assert.equal(syrup.visible,false);
    assert.ok(!stain.some(Boolean));
  }
});
