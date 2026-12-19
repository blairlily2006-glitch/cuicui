import * as T from 'three';
import {fillingColor} from './catalog.js';
export {squishy,ids,categories,catalog,members,physicsReady} from './catalog.js';

// The module may download before the deferred clay-surface script has run.
let sphere;
const baseSphere=()=>sphere??=icosphere(4);
const box=(x,y,z,p,w,h,d)=>{
  const k=(Math.abs(x)**p+Math.abs(y)**p+Math.abs(z)**p)**(-1/p);
  return [x*w*k,y*h*k,z*d*k];
};
export function shapeOf({shapeId:id,variant:v}) {
  return (x,y,z)=>{
    switch(id){
      case 'toast':return box(x,y,z,v?3.6:6,.86+.07*y,.86,.46);
      case 'chocolate':{
        // Sculpt the six squares into the paintable surface.
        const h=v?.56:.84;
        const [u,w,d]=box(x,y,z,8,1,h,.32);
        const dx=(u-.64*Math.round(u/.64))/.29,dy=(Math.abs(w)/h-.48)/.435;
        const relief=.085*Math.exp(-(dx**6+dy**6));
        return [u,w,d+relief*T.MathUtils.smoothstep(d,.18,.29)];
      }
      case 'pop':return box(x,y,z,v?6:3,.69,.94,.45);
      case 'tart':return box(x,y,z,2.5,.97,.97,v?.65:.44);
      case 'orange':return [x,y*(v?.73:.9),z*.92];
      case 'strawberry':return [x*(.93+y*(v?.12:.31)),y*(v?.87:1),z*(.82+.22*y)];
      case 'melon':return [x*(v?.97:.83-.52*y),y*.88,z*.44];
      case 'avocado':return [x*(.81-y*(v?.03:.23)),y*1.06,z*.52];
      case 'paw':return [x*(v?1:.89),y*.81,z*.56];
      case 'bunny':return [x*.94,y*.79,z*.69];
      case 'penguin':return [x*(.88-.11*y),y*(v?1.09:.92),z*.74];
      case 'frog':return [x*(v?1.1:.97),y*.76,z*.74];
    }
  };
}

// Surface ordering must match createSoftBody's icosphere, including its centering.
export function geometryFor(work) {
  const s=createClaySurface(T,baseSphere());
  s.reshape({shape:shapeOf(work)});
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(s.rest,3));
  geo.setAttribute('normal',new T.BufferAttribute(s.normals,3));
  geo.setIndex(new T.BufferAttribute(s.faces,1));
  geo.setAttribute('color',new T.BufferAttribute(bodyColors(work),3));
  return geo;
}
export function bodyColors({shapeId:id,palette}) {
  const sphere=baseSphere();
  const [a,b]=palette.map(c=>new T.Color(c)),c=new T.Color();
  const rgb=new Float32Array(sphere.v.length*3);
  sphere.v.forEach(([x,y,z],i)=>{
    let blend=0;
    if(id==='toast')blend=(Math.max(Math.abs(x),Math.abs(y))-.73*z)*14;
    if(id==='tart'||id==='avocado')blend=id==='tart'?(z-.56)*18:(.43-z)*18;
    if(id==='melon')blend=(-y-.59)*22;
    if(id==='pop')blend=(y-.39+.09*Math.sin(x*15))*30;
    if(id==='penguin'||id==='frog')blend=(z-.69-y*(id==='frog'?1.4:.55)-(id==='frog'?.68:0))*21;
    if(id==='chocolate')blend=(.16-Math.abs(z))*20;
    c.copy(a).lerp(b,T.MathUtils.clamp(blend,0,1)).toArray(rgb,3*i);
  });
  return rgb;
}
const ballGeo=new T.SphereGeometry(1,32,22);
const cubeGeo=new T.IcosahedronGeometry(1,9);
const pos=cubeGeo.attributes.position;
for(let i=0;i<pos.count;i++)pos.setXYZ(i,...box(pos.getX(i),pos.getY(i),pos.getZ(i),5,1,1,1));
cubeGeo.computeVertexNormals();
const dark='#422723', pink='#ff8094', white='#fffdf9';
export function clay(parent,color,x,y,z,w,h=w,d=w,tilt=0,geo=ballGeo){
  const obj=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:color===dark?.28:.56}));
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.z=tilt;
  obj.castShadow=true;obj.receiveShadow=true;
  parent.add(obj);
  return obj;
}
function mouth(g,x,y,size){
  const points=[];
  for(let i=0;i<=12;i++){
    const angle=Math.PI*i/12;
    points.push(new T.Vector3(-Math.cos(angle)*size,-Math.sin(angle)*size*.68,0));
  }
  const tube=new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.021,10,false);
  clay(g,dark,x,y,.02,1,1,1,0,tube);
  for(const side of [-1,1])clay(g,dark,x+side*size,y,.02,.021);
}
function eye(g,x,y,z,r){
  clay(g,dark,x,y,z,r,r*1.14,r*.78);
  clay(g,white,x-r*.28,y+r*.37,z+r*.67,r*.23);
}
function flower(g,x,y,z,r,c){
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;
    clay(g,c,x+Math.sin(a)*r,y+Math.cos(a)*r,z,r*.79,r*.92,r*.6,a);
  }
  clay(g,'#ffc338',x,y,z+r*.5,r*.82);
}
export function charm(kind){
  const g=new T.Group();
  if(kind==='眼睛'||kind==='表情')for(const s of [-1,1])eye(g,s*.24,.04,.03,.073);
  if(kind==='嘴巴'||kind==='表情')mouth(g,0,-.04,.085);
  if(kind==='腮红')for(const s of [-1,1])clay(g,pink,s*.32,-.06,.03,.13,.068,.044);
  if(kind==='蝴蝶结'){
    for(const s of [-1,1]){
      clay(g,'#ff729b',s*.14,0,.07,.16,.14,.095,s*.31,cubeGeo);
      clay(g,'#ec4275',s*.09,-.14,.025,.065,.13,.04,s*.46,cubeGeo);
    }
    clay(g,'#ffadbe',0,0,.13,.092);
  }
  if(kind==='星星')for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;
    clay(g,'#ffcc42',.093*Math.sin(a),.093*Math.cos(a),.03,.093,.146,.075,-a);
  }
  if(kind==='爱心')for(const s of [-1,1])clay(g,'#ff5070',s*.074,0,.03,.125,.2,.08,-s*.65);
  if(kind==='奶油')for(let i=0;i<4;i++)clay(g,white,i*i*.006,i*.075-.1,.07,.21-i*.046,.094,.13-i*.02,i*.16);
  if(kind==='糖珠')['#f75475','#9d72da','#ffdc5d','#80d7eb','#f89161'].forEach((c,i)=>clay(g,c,.17*Math.sin(i*2.5),.14*Math.cos(i*2.5),.04,.055));
  if(kind==='贴纸')flower(g,0,0,.04,.105,white);
  return g;
}

const vec=()=>new T.Vector3();
export function anchor(mesh,hit){
  const {a,b,c}=hit.face, p=mesh.geometry.attributes.position;
  const tri=new T.Triangle(...[a,b,c].map(i=>vec().fromBufferAttribute(p,i)));
  return {face:hit.faceIndex,weights:tri.getBarycoord(mesh.worldToLocal(hit.point.clone()),vec()).toArray()};
}
export function front(mesh,x,y){
  mesh.updateWorldMatrix(true,false);
  const ray=new T.Raycaster(mesh.localToWorld(new T.Vector3(x,y,3)),new T.Vector3(0,0,-1).transformDirection(mesh.matrixWorld));
  const hit=ray.intersectObject(mesh,false)[0];
  return hit&&anchor(mesh,hit);
}
const Z=new T.Vector3(0,0,1);
export function align(obj,data,geo,shell,thickness=0){
  const piece=shell?.pieces[shell.facePieces[data.face]];
  const intact=piece&&!piece.crushed;
  const p=intact?geo.attributes.restPose:geo.attributes.position;
  const normal=intact?geo.attributes.restNormal:geo.attributes.normal;
  const n=vec(),v=vec();
  obj.position.setScalar(0);
  data.weights.forEach((w,k)=>{
    const i=geo.index.array[3*data.face+k];
    obj.position.addScaledVector(v.fromBufferAttribute(p,i),w);
    n.addScaledVector(v.fromBufferAttribute(normal,i),w);
  });
  n.normalize();
  obj.position.addScaledVector(n,(intact||!shell?thickness:0)+(data.lift||0));
  obj.quaternion.identity();
  if(!data.upright)obj.quaternion.setFromUnitVectors(Z,n);
  obj.rotateZ(data.rotation*Math.PI/180);
  obj.scale.setScalar(data.size);
  if(intact){
    obj.position.sub(v.fromArray(piece.c0)).applyQuaternion(piece.mesh.quaternion).add(piece.mesh.position);
    obj.quaternion.premultiply(piece.mesh.quaternion);
  }
}

export function details(work,mesh,smile=false){
  const {shapeId:id,variant,palette:[a,b,c]}=work;
  const group=new T.Group();
  function attach(x,y,draw,upright=false){
    const hit=front(mesh,x,y);
    if(!hit)return;
    const obj=new T.Group();
    draw(obj);
    obj.userData.pin={...hit,rotation:0,size:1,upright};
    group.add(obj);
  }
  if(id==='strawberry'){
    for(let row=0;row<5;row++)for(let col=-3;col<=3;col++){
      const x=(col+row%2*.5)*.29,y=.59-row*.31;
      if(Math.abs(x)<.61&&y<.31&&y>-.34)continue;
      attach(x,y,g=>clay(g,c,0,0,.003,.033,.063,.022,x*.29));
    }
    attach(0,.77,g=>{
      for(const s of [-1,1]){
        clay(g,b,.45*s,.07,-.21,.39,.135,.15,-s*.45);
        clay(g,b,.225*s,-.023,.013,.333,.154,.119,-s*.82);
      }
      clay(g,b,0,-.07,.06,.156,.31,.115,.2);
      clay(g,b,.045,.264,-.14,.086,.21,.092,-.34);
    },true);
  }
  if(id==='toast')attach(.04,.45,g=>clay(g,c,0,0,.06,.226,.17,.076,-.23,cubeGeo));
  if(id==='tart')for(let i=0;i<7;i++)attach(.57*Math.cos(i*2),.53*Math.sin(i*2),g=>clay(g,c,0,0,0,.09,.047,.018,i));
  if(id==='orange')attach(0,variant?.63:.73,g=>{
    clay(g,c,0,.16,-.12,.065,.18,.07,.09);
    clay(g,b,.22,.215,-.07,.29,.12,.08,.46);
  },true);
  if(id==='melon')for(let i=-2;i<=2;i++)attach(i*.28,.18-.083*i*i,g=>clay(g,c,0,0,.01,.038,.073,.03,i*.4));
  if(id==='avocado')attach(0,-.41,g=>clay(g,c,0,0,.005,.37,.37,.18));
  if(id==='pop')attach(0,-.78,g=>clay(g,c,0,-.21,-.37,.137,.39,.11,0,cubeGeo),true);
  if(id==='paw'){
    attach(0,-.21,g=>clay(g,b,0,0,0,.46,.34,.14));
    for(const x of [-.61,-.22,.22,.61])attach(x,.5-.38*Math.abs(x),g=>clay(g,b,0,0,.02,.159,.201,.108,-x*.58));
  }
  if(id==='penguin')attach(0,.1,g=>clay(g,c,0,0,.03,.14,.073,.11));
  if(id==='bunny'){
    for(const s of [-1,1])attach(s*.36,.56,g=>{
      const h=variant?.36:.54;
      clay(g,a,s*.05,h*.55,-.34,.222,h,.19,-s*.18);
      clay(g,b,s*.061,h*.63,-.191,.12,h*.7,.071,-s*.18);
    },true);
    attach(0,0,g=>clay(g,c,0,0,.02,.075,.054,.05));
  }
  if(id==='frog'){
    for(const s of [-1,1])attach(s*.52,.46,g=>{
      clay(g,a,0,.134,-.13,.327,.335,.293);
      eye(g,0,.14,.147,.095);
    },true);
    attach(.68,.32,g=>flower(g,0,0,.04,.093,c));
  }
  if(smile){
    const y=id==='avocado'?.28:id==='penguin'?.21:-.055;
    for(const s of [-1,1]){
      if(id!=='frog')attach(s*.309,y,g=>eye(g,0,0,.045,.084));
      attach(.463*s,y-.121,g=>clay(g,id==='strawberry'?'#ff9d9a':pink,0,0,.025,.122,.069,.033));
    }
    if(id!=='penguin')attach(0,y-.067,g=>mouth(g,0,0,.091));
  }
  work.decorations.forEach((data,i)=>{
    const obj=charm(data.kind);
    obj.userData={pin:data,index:i};
    group.add(obj);
  });
  return group;
}
export function dispose(group){
  group.traverse(obj=>{
    if(obj.geometry!==ballGeo&&obj.geometry!==cubeGeo)obj.geometry?.dispose();
    obj.material?.map?.dispose();
    obj.material?.dispose();
  });
  group.removeFromParent();
}

export const waxColors=['#ffffff','#fff9ed','#ffc5d4','#ffe08a','#b9dcff'];
const tints=waxColors.map(c=>new T.Color(c).toArray());
export const waxFinish=({gloss=65})=>({
  roughness:.6-.0045*gloss,clearcoat:.18+.008*gloss,clearcoatRoughness:.5-.004*gloss
});
// Zero is bare clay. Older drafts used 1 for every coated face.
export function waxLayer(wax){
  const {mask}=wax,rgba=new Float32Array(mask.length*4),depth=new Float32Array(mask.length);
  let sum=0,count=0;
  for(let f=0;f<mask.length;f++){
    const code=mask[f];
    if(!code)continue;
    const tint=code===1?wax.color:code%10;
    const amount=(code===1?wax.thickness:Math.floor(code/10))/100;
    rgba.set(tints[tint],4*f);
    rgba[4*f+3]=(tint===0?.14:.31)+amount*(tint===0?.21:.34);
    depth[f]=.009+.022*amount;
    sum+=depth[f];count++;
  }
  return {rgba,depth,mean:count?sum/count:0};
}

// A wide pad spans both the dent and its rim. Bind its flattened footprint
// to surface triangles so the rim cannot swallow the pad during a deep press.
function bindPalm(mesh,pad){
  const ball=pad.children[0],geo=ball.geometry=new T.SphereGeometry(1,24,16);
  const pos=geo.attributes.position,original=pos.clone();
  const xy=vec(),point=vec(),v=vec(),inverse=new T.Matrix4();
  const pins=Array.from({length:pos.count},(_,i)=>{
    xy.fromBufferAttribute(pos,i).multiply(ball.scale);
    return front(mesh,xy.x*1.22,-.21+xy.y*1.08);
  });
  let flat=false;
  return (surface,pressure)=>{
    if(!pressure&&!flat)return;
    flat=pressure>0;
    const blend=T.MathUtils.smoothstep(pressure,0,.85);
    ball.updateWorldMatrix(true,false);
    inverse.copy(ball.matrixWorld).invert();
    pins.forEach((pin,i)=>{
      v.fromBufferAttribute(original,i);
      if(pin&&flat){
        point.setScalar(0);
        pin.weights.forEach((w,k)=>{
          const j=surface.index.array[3*pin.face+k];
          point.addScaledVector(xy.fromBufferAttribute(surface.attributes.position,j),w);
        });
        point.z+=.022+v.z*ball.scale.z*pad.scale.z;
        v.lerp(point.applyMatrix4(inverse),blend);
      }
      pos.setXYZ(i,v.x,v.y,v.z);
    });
    pos.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
}

export function makeToy(data){
  const mesh=new T.Mesh(geometryFor(data),new T.MeshStandardMaterial());
  const decorationGroup=details(data,mesh);
  const palm=data.shapeId==='paw'?bindPalm(mesh,decorationGroup.children[0]):null;
  dispose(mesh);
  const layer=waxLayer(data.wax),finish=waxFinish(data.wax);
  const name=data.title||data.name;
  const filling=fillingColor(data);
  // Keep compression in the play session, never in the saved decoration pins.
  const parts=decorationGroup.children.map(obj=>{
    const bounds=new T.Box3().setFromObject(obj);
    const size=bounds.getSize(vec()).multiplyScalar(obj.userData.pin.size);
    return {obj,center:bounds.getCenter(vec()),radius:Math.max(size.x,size.y)*.5,press:0};
  });
  const center=vec();
  return {
    label:`${name} · 我的作品`,name,background:'#fff8f0',resetLabel:'重新捏一捏',
    help:'这是你亲手制作的作品。',shape:shapeOf(data),
    juice:filling?{color:filling,core:filling,size:[.027,.072]}:null,
    draw(ctx,w,h){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);},
    core:'#ffffff',coreSheen:'#fff1e4',chip:['#fffdf5','#fcebe0'],crumb:['#ffffff','#fbeade'],
    shell:{thickness:layer.mean,rough:finish.roughness,coat:finish.clearcoat,
      coatRough:finish.clearcoatRoughness,edge:[1,1,1],edgeAmt:.25,speck:0},
    flex:.09,hardness:.48,displayScale:.84,studio:{
      bodyColors:bodyColors(data),waxMask:data.wax.mask,layer,decorationGroup,
      dispose:()=>dispose(decorationGroup),
      reset(){for(const part of parts)part.press=0;},
      sync(geo,shell,fingers){
        for(const part of parts){
          const {obj,radius}=part;
          const pin=obj.userData.pin;
          align(obj,pin,geo,shell,layer.depth[pin.face]);
          center.copy(part.center).multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position);
          for(const f of fingers.values()){
            const distance=Math.hypot(center.x-f.sqx,center.y-f.sqy);
            const contact=f.part===obj&&Math.hypot(f.sqx-f.startX,f.sqy-f.startY)<radius+.18;
            const weight=contact?1:1-T.MathUtils.smoothstep(distance,radius*.55,radius+.32);
            if(center.z>-.05||contact)part.press=Math.max(part.press,weight*f.p);
          }
          const p=part.press;
          obj.scale.set(1+.33*p,1+.12*p,1-.81*p).multiplyScalar(pin.size);
          if(palm&&part===parts[0]&&(fingers.size||!p))palm(geo,p);
        }
      }
    }
  };
}
