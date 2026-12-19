import * as T from 'three';
import {geometryFor,details,align,charm,dispose,squishy} from './models.js';

const mobile=matchMedia('(pointer: coarse), (max-width: 760px)').matches;
let renderer,canvas;
function ensureRenderer(){
  if(renderer)return;
  renderer=new T.WebGLRenderer({antialias:!mobile,alpha:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  canvas=renderer.domElement;
}
const scene=new T.Scene(), camera=new T.OrthographicCamera(-2,2,2,-2,.1,40);
camera.position.z=10;
const sun=new T.DirectionalLight(0xfff6ed,2.12);
sun.position.set(-4,7,5);
sun.castShadow=true;
sun.shadow.mapSize.setScalar(mobile?512:1024);
Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});
sun.shadow.normalBias=.012;
sun.shadow.bias=-.0004;
const rim=new T.DirectionalLight(0xffecd9,2.1);
rim.position.set(3,4,-4);
scene.add(new T.HemisphereLight(0xfffaff,0xffd1cc,1.75),sun,rim);
const stage=new T.Group();
scene.add(stage);
export const draw=()=>renderer.render(scene,camera);
let observer,frame;
export function clear(){
  if(!renderer)return;
  observer?.disconnect();
  cancelAnimationFrame(frame);
  canvas.parentElement?.classList.remove('ready');
  canvas.remove();
  renderer.setSize(1,1,false);
  for(const child of [...stage.children])dispose(child);
  for(const key of ['onpointerdown','onpointermove','onpointerup','onpointercancel','onpointerleave','onlostpointercapture','ontouchstart'])canvas[key]=null;
}
function resize(w,h,width,height,dpr){
  const x=Math.max(width,height*w/h)/2,y=x*h/w;
  Object.assign(camera,{left:-x,right:x,top:y,bottom:-y});
  camera.updateProjectionMatrix();
  renderer.setDrawingBufferSize(w,h,Math.min(dpr,Math.sqrt((mobile?850000:2400000)/(w*h))));
  draw();
}
function mount(host,w,h){
  host.append(canvas);
  const fit=()=>resize(host.clientWidth||1,host.clientHeight||1,w,h,Math.min(devicePixelRatio,mobile?1.5:2));
  observer=new ResizeObserver(fit);
  observer.observe(host);
  fit();
}
function toy(work,smile){
  const mesh=new T.Mesh(geometryFor(work),new T.MeshStandardMaterial({vertexColors:true,roughness:.5}));
  mesh.castShadow=mesh.receiveShadow=true;
  const parts=details(work,mesh,smile);
  for(const obj of parts.children)align(obj,obj.userData.pin,mesh.geometry);
  mesh.add(parts);
  stage.add(mesh);
  return {mesh,parts};
}
function contact(x,y,r){
  const map=document.createElement('canvas');
  map.width=map.height=128;
  const ctx=map.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#913e33aa');g.addColorStop(.48,'#b8624f59');g.addColorStop(1,'#cd675300');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const plane=new T.Mesh(new T.PlaneGeometry(2*r,.47*r),new T.MeshBasicMaterial({map:new T.CanvasTexture(map),transparent:true,depthWrite:false}));
  plane.position.set(x,y,-1.8);
  stage.add(plane);
}
export function showcase(host){
  ensureRenderer();
  const cast=[];
  for(const [id,x,y,scale,tilt,yaw,base] of [
    ['toast',-1.8,-.04,1.04,.22,.33,-1.01],['frog',1.8,-.17,1.08,-.15,-.32,-.99],
    ['strawberry',0,.06,1.22,-.08,.08,-1.25]]){
    const {mesh}=toy(squishy(id),true);
    mesh.scale.setScalar(scale);
    mesh.position.set(x,y,id==='strawberry'?.7:0);
    mesh.rotation.set(.08,yaw,tilt);
    cast.push({mesh,y,yaw,tilt});
    contact(x,base,1.36);
  }
  for(const [kind,x,y,s,r] of [['爱心',-2.63,1.12,.87,.35],['星星',2.61,1.04,1.02,-.32],
    ['星星',-1.32,-1.19,.83,.24],['贴纸',1.33,-1.12,.88,0],['贴纸',-.69,1.06,.79,.28]]){
    const mesh=charm(kind);
    mesh.position.set(x,y,1.25);mesh.rotation.z=r;mesh.scale.setScalar(s);
    stage.add(mesh);
  }
  mount(host,6.75,3.32);
  host.classList.add('ready');
  let target=0,turn=0,last=0;
  canvas.onpointermove=e=>target=(e.offsetX/canvas.clientWidth-.5)*.55;
  canvas.onpointerleave=()=>target=0;
  function tick(t){
    frame=requestAnimationFrame(tick);
    if(t-last<32||document.hidden)return;
    last=t;
    turn+=(target-turn)*.12;
    cast.forEach(({mesh,y,yaw,tilt},i)=>{
      mesh.position.y=y+.026*Math.sin(t*.002+i*2);
      mesh.rotation.y=yaw+turn;
      mesh.rotation.z=tilt+.024*Math.cos(t*.0016+i);
    });
    draw();
  }
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)tick(0);
}
const previews=new Map();
export function preview(id,variant=0){
  ensureRenderer();
  const key=id+variant;
  if(!previews.has(key)){
    const {mesh}=toy(squishy(id,variant),true);
    mesh.rotation.set(.09,-.18,-.08);
    if(id==='bunny')mesh.position.y=-.32;
    if(id==='pop')mesh.position.y=.18;
    resize(320,320,2.65,2.65,1);
    previews.set(key,canvas.toDataURL());
    clear();
  }
  return previews.get(key);
}
export function editor(host,work,yaw=0){
  clear();
  ensureRenderer();
  const {mesh,parts}=toy(work,false);
  mesh.rotation.y=yaw;
  if(work.shapeId==='bunny')mesh.position.y=-.33;
  if(work.shapeId==='pop')mesh.position.y=.16;
  mount(host,3,3.14);
  const ray=new T.Raycaster();
  function hit(e,object=mesh){
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(e.clientX-box.left)*2/box.width-1,y:1-(e.clientY-box.top)*2/box.height},camera);
    return ray.intersectObject(object,object!==mesh)[0];
  }
  return {mesh,parts,hit,canvas};
}
