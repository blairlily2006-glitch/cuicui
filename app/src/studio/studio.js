import * as T from 'three';
import {categories,catalog,members,squishy,details,align,charm,bodyColors,shapeOf,geometryFor,dispose,front,physicsReady} from './models.js';
import {clear,showcase,preview,editor,draw} from './view.js';

const $=s=>document.querySelector(s);
const page=$('#page');
const steps=['category','shape','color','decorate','wax','complete'];
const labels=['种类','造型','配色','装饰','裹蜡','完成'];
const icon=name=>`<i class="icon" style="--i:url(vendor/lucide/icons/${name}.svg)"></i>`;
const iconNode=name=>{
  const node=document.createElement('i');
  node.className='icon';
  node.style.setProperty('--i',`url(vendor/lucide/icons/${name}.svg)`);
  return node;
};
const button=(id,label,cls='')=>`<button id="${id}" class="${cls}">${label}</button>`;
const path=step=>'#/create/'+step;
const go=nextStep=>{
  if(step!==nextStep){
    undoStack=[];future=[];historyScope='';historyTarget=null;
  }
  location.hash=path(nextStep);
};
const bind=(key,fn)=>page.querySelectorAll(`[data-${key}]`).forEach(el=>el.onclick=()=>fn(el.dataset[key]));
let category=null,work=null,step,yaw=0,noticeTimer;
const palettes=['#fff7df','#ffd876','#ffa678','#ff7884','#ffb6ce','#e3b7fe','#bcc4ff','#9ddafb','#8ce0cb','#b0d883','#aa7358','#563d36'];
let selected=0,part=0,brush=.38,undoStack=[],future=[],historyScope='',historyTarget=null;
const kinds=['眼睛','嘴巴','腮红','蝴蝶结','星星','爱心','奶油','糖珠','贴纸'];
const emptyDraft=()=>({category,work});
function notice(text){
  clearTimeout(noticeTimer);
  $('#notice').textContent=text;
  noticeTimer=setTimeout(()=>$('#notice').textContent='',2600);
}
function persist(){
  try{localStorage.setItem('nini-draft',JSON.stringify(emptyDraft()));}
  catch{notice('浏览器无法保存当前进度');}
}
function home(){
  page.innerHTML=`<section class="hero">
    <div class="headline"><h1>Nini Studio</h1><p>Make it. Wax it. Squish it.</p></div>
    <div id="showcase" aria-label="吐司、草莓和青蛙捏捏"></div>
    <div class="launch">${button('begin','开始制作 '+icon('arrow-right'),'cta')}
    ${work?button('resume',work.cured?'查看上次作品':'继续上次制作','plain'):''}</div></section>`;
  $('#begin').onclick=restart;
  if(work)$('#resume').onclick=()=>go(limit());
  showcase($('#showcase'));
}
function restart(){
  category=null;work=null;persist();go('category');
}
function heading(title){
  const index=steps.indexOf(step);
  page.innerHTML=`<nav class="steps">${labels.map((s,i)=>`<span class="${i===index?'active':i<index?'done':''}"><b>${i<index?icon('check'):i+1}</b>${s}</span>`).join('')}</nav>
    <section class="flow"><h1>${title}</h1><div id="content"></div><div class="actions">
    ${button('back',icon('arrow-left')+(index?'上一步':'首页'),'plain')}
    ${index>0?button('next','下一步 '+icon('arrow-right'),'cta'):''}</div></section>`;
  $('#back').onclick=()=>index?go(steps[index-1]):location.hash='#/';
}
function chooseCategory(){
  heading('今天想做哪一类？');
  $('#content').innerHTML=`<div class="shelves">${categories.map((name,i)=>`
    <button data-category="${i}"><strong>${name}</strong><span>${members(i).map(id=>`<img alt="${catalog[id].name}" src="${preview(id)}">`).join('')}</span>${icon('chevron-right')}</button>`).join('')}</div>`;
  bind('category',n=>{
    if(category!==+n)work=null;
    category=+n;persist();go('shape');
  });
}
function chooseShape(){
  heading('选择你的捏捏');
  $('#content').innerHTML=`<div class="row">${categories.map((c,i)=>`<button data-cat="${i}" aria-pressed="${i===category}">${c}</button>`).join('')}</div>
    <div class="lineup">${members(category).map(id=>`<button data-id="${id}" aria-pressed="${work?.shapeId===id}">
    <img src="${preview(id,work?.shapeId===id?(work.variant??0):0)}" alt="">${catalog[id].name}</button>`).join('')}</div>
    <div class="row variants">${work?catalog[work.shapeId].variants.map((v,i)=>`<button data-variant="${i}" aria-pressed="${work.variant===i}">${v}</button>`).join(''):''}</div>`;
  bind('cat',c=>{if(+c!==category){category=+c;work=null;persist();chooseShape();}});
  bind('id',id=>{
    if(work?.shapeId!==id){
      work=squishy(id);
      work.variant=null;
      part=0;selected=0;
      persist();chooseShape();
    }
  });
  bind('variant',v=>{
    if(work&&work.variant!==+v){
      work.variant=+v;
      work.colored=work.decorated=work.cured=false;
      persist();chooseShape();
    }
  });
  $('#next').disabled=!work||work.variant===null||work.variant===undefined;
  $('#next').onclick=()=>go('color');
}
function bench(title,tools){
  heading(title);
  $('#content').innerHTML=`<div class="bench"><div class="model"><div id="stage"></div>
    <div class="row spins">${button('left',icon('chevron-left'))}${button('front','正面')}${button('right',icon('chevron-right'))}${button('flip','背面')}</div></div>
    <div class="tools">${tools}</div></div>`;
  $('#left').title='向左转';$('#right').title='向右转';
}
function show(){
  const view=editor($('#stage'),work,yaw);
  function turn(a){yaw=a;view.mesh.rotation.y=a;draw();}
  $('#left').onclick=()=>turn(yaw-Math.PI/4);
  $('#right').onclick=()=>turn(yaw+Math.PI/4);
  $('#front').onclick=()=>turn(0);
  $('#flip').onclick=()=>turn(Math.PI);
  return view;
}
function color(part=0){
  const info=catalog[work.shapeId];
  const colors=['fff7df','ffd876','ffa678','ff7884','ffb6ce','e3b7fe','bcc4ff','9ddafb','8ce0cb','b0d883','aa7358','563d36'];
  bench('调出喜欢的颜色',`<h2>配色部位</h2><div class="row">${info.parts.map((name,i)=>`<button data-part="${i}" aria-pressed="${part===i}">${name}</button>`).join('')}</div>
    <h2>马卡龙色板</h2><div class="swatches">${colors.map(c=>`<button aria-label="#${c}" data-color="#${c}" style="background:#${c}"></button>`).join('')}</div>
    <label class="custom"><input type="color" value="${work.palette[part]}">自定义颜色 <output></output></label>
    ${button('default',icon('rotate-ccw')+'恢复配色','plain')}`);
  const picker=$('.custom input');
  function paint(c){
    if(c!==work.palette[part]){
      work.palette[part]=c;
      work.colored=work.decorated=work.cured=false;
      persist();
    }
    picker.value=c;
    $('.custom output').textContent=c.toUpperCase();
    for(const swatch of page.querySelectorAll('[data-color]'))swatch.setAttribute('aria-pressed',swatch.dataset.color===c);
    show();
  }
  bind('part',i=>color(+i));bind('color',paint);
  picker.oninput=()=>paint(picker.value);
  $('#default').onclick=()=>{work.palette=[...info.colors];work.colored=work.decorated=work.cured=false;persist();color(part);};
  $('#next').onclick=()=>{work.colored=true;persist();go('decorate');};
  paint(work.palette[part]);
}
function snapshot(){
  undoStack.push(JSON.stringify(step==='wax'?work.wax.mask:work.decorations));
  if(undoStack.length>24)undoStack.shift();
  future.length=0;
}
function useHistory(scope){
  if(scope!==historyScope||work!==historyTarget){
    undoStack=[];future=[];historyScope=scope;historyTarget=work;
  }
}
function restore(value){
  if(step==='wax')work.wax.mask=JSON.parse(value);
  else work.decorations=JSON.parse(value);
  persist();
}
function undo(){
  if(!undoStack.length)return;
  future.push(JSON.stringify(step==='wax'?work.wax.mask:work.decorations));
  restore(undoStack.pop());step==='wax'?wax():decorate();
}
function redo(){
  if(!future.length)return;
  undoStack.push(JSON.stringify(step==='wax'?work.wax.mask:work.decorations));
  restore(future.pop());step==='wax'?wax():decorate();
}
function options(){
  return `<h2>装饰</h2><div class="charms">${kinds.map(k=>`<button data-kind="${k}" aria-label="添加${k}">${charmIcon(k)}</button>`).join('')}</div>
    <div class="row">${button('undo',icon('undo-2'))}${button('redo',icon('redo-2'))}${button('remove',icon('trash-2')+'删除')}${button('resetdecor',icon('rotate-ccw')+'清空','plain')}</div>
    <label class="range">大小 <input id="size" type="range" min=".55" max="1.8" step=".05" value="${work.decorations[selected]?.size||1}"></label>
    <label class="range">旋转 <input id="angle" type="range" min="-180" max="180" step="5" value="${work.decorations[selected]?.rotation||0}"></label>
    <p class="hint">${work.decorations.length?'拖动画布里的装饰来摆放':'选择一个装饰，然后拖动到喜欢的位置'}</p>`;
}
function charmIcon(kind){
  const map={眼睛:'◉',嘴巴:'⌣',腮红:'●',蝴蝶结:'🎀',星星:'✦',爱心:'♥',奶油:'❀',糖珠:'⁙',贴纸:'✿'};
  return `<span aria-hidden="true">${map[kind]}</span>`;
}
function decorate(){
  useHistory('decorate');
  bench('摆上可爱的装饰',options());
  const view=show();
  function refreshDecorationControls(){
    const data=work.decorations[selected];
    if($('#size'))$('#size').value=data?.size||1;
    if($('#angle'))$('#angle').value=data?.rotation||0;
  }
  function decorationAt(e){
    const hit=view.hit(e,view.parts);
    let obj=hit?.object;
    while(obj&&obj!==view.parts&&!Number.isInteger(obj.userData?.index))obj=obj.parent;
    return Number.isInteger(obj?.userData?.index)?obj.userData.index:null;
  }
  bind('kind',kind=>{
    snapshot();
    const pin=front(view.mesh,0,0)||{face:0,weights:[.333,.333,.334]};
    work.decorations.push({kind,...pin,size:1,rotation:0});
    selected=work.decorations.length-1;
    persist();decorate();
  });
  $('#undo').onclick=undo;$('#redo').onclick=redo;
  $('#remove').onclick=()=>{
    if(!work.decorations.length)return;
    snapshot();work.decorations.splice(selected,1);selected=Math.max(0,selected-1);persist();decorate();
  };
  $('#resetdecor').onclick=()=>{
    if(!work.decorations.length)return;snapshot();work.decorations=[];selected=0;persist();decorate();
  };
  for(const [id,key] of [['size','size'],['angle','rotation']]){
    $('#'+id).oninput=e=>{
      if(!work.decorations.length)return;
      work.decorations[selected][key]=key==='rotation'?+e.target.value:+e.target.value;
      persist();
      const piece=view.parts.children.find(o=>o.userData.index===selected);
      if(piece)align(piece,work.decorations[selected],view.mesh.geometry);
      draw();
    };
  }
  $('#next').onclick=()=>{work.decorated=true;persist();go('wax');};
  let dragging=false,changed=false;
  const target=view.canvas;
  target.onpointerdown=e=>{
    if(!work.decorations.length)return;
    target.setPointerCapture(e.pointerId);
    dragging=true;changed=false;
    const decoration=decorationAt(e);
    if(decoration!==null){
      selected=decoration;
      refreshDecorationControls();
    }
    const h=view.hit(e);
    if(h){
      snapshot();changed=true;
      work.decorations[selected]={...work.decorations[selected],...anchorFromHit(view.mesh,h)};
      const piece=view.parts.children.find(o=>o.userData.index===selected);
      if(piece)align(piece,work.decorations[selected],view.mesh.geometry);
      persist();draw();
    }
  };
  target.onpointermove=e=>{
    if(!dragging)return;
    const h=view.hit(e);if(!h)return;
    if(!changed){snapshot();changed=true;}
    work.decorations[selected]={...work.decorations[selected],...anchorFromHit(view.mesh,h)};
    const piece=view.parts.children.find(o=>o.userData.index===selected);
    if(piece)align(piece,work.decorations[selected],view.mesh.geometry);
    persist();draw();
  };
  target.onpointerup=()=>{dragging=false;};
}
function anchorFromHit(mesh,hit){
  const {a,b,c}=hit.face,p=mesh.geometry.attributes.position;
  const tri=new T.Triangle(...[a,b,c].map(i=>new T.Vector3().fromBufferAttribute(p,i)));
  return {face:hit.faceIndex,weights:tri.getBarycoord(mesh.worldToLocal(hit.point.clone()),new T.Vector3()).toArray()};
}
function waxColors(){return ['#ffffff','#fff9ed','#ffc5d4','#ffe08a','#b9dcff'];}
function waxOverlay(view){
  view.mesh.userData.overlay?.removeFromParent();
  view.mesh.userData.overlay?.geometry.dispose();
  view.mesh.userData.overlay?.material.dispose();
  const geo=view.mesh.geometry,idx=geo.index.array,mask=work.wax.mask,faces=[];
  for(let f=0;f<mask.length;f++)if(mask[f])faces.push(idx[3*f],idx[3*f+1],idx[3*f+2]);
  if(!faces.length)return;
  const overlay=new T.Mesh(geo.clone(),new T.MeshPhysicalMaterial({
    color:waxColors()[work.wax.color],roughness:.3,clearcoat:.72,clearcoatRoughness:.2,
    transparent:true,opacity:work.wax.color===0?.25:.52,depthWrite:false,side:T.DoubleSide
  }));
  overlay.geometry.setIndex(faces);
  const p=overlay.geometry.attributes.position,n=overlay.geometry.attributes.normal;
  const lift=.006+work.wax.thickness/10000;
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*lift,p.getY(i)+n.getY(i)*lift,p.getZ(i)+n.getZ(i)*lift);
  overlay.geometry.computeVertexNormals();
  overlay.renderOrder=2;overlay.userData.overlay=true;
  view.mesh.add(overlay);view.mesh.userData.overlay=overlay;
  draw();
}
function editorGeometry(){return geometryFor(work);}
function wax(){
  useHistory('wax');
  if(!work.wax.mask.length)work.wax.mask=Array(5120).fill(0);
  bench('一笔一笔裹上薄蜡',`<h2>蜡层颜色</h2><div class="waxswatches">${waxColors().map((c,i)=>`<button data-wax="${i}" aria-label="${['透明','奶白','粉色','黄色','蓝色'][i]}" aria-pressed="${work.wax.color===i}" style="--sw:${c}"></button>`).join('')}</div>
    <h2>刷子</h2><div class="row">${['小','中','大'].map((name,i)=>`<button data-brush="${i}" aria-pressed="${brush===([.24,.38,.58][i])}">${name}</button>`).join('')}</div>
    <label class="range">蜡层厚度 <input id="thickness" type="range" min="15" max="100" value="${work.wax.thickness}"></label>
    <div class="coverage"><span>表面覆盖</span><b id="percent">0%</b><div><i id="bar"></i></div></div>
    <button id="waxundo" class="plain">${icon('undo-2')} 撤销</button><p class="hint">拖动刷子涂抹正反两面；完成覆盖一半表面后即可凝固。</p>`);
  const view=show(),geo=view.mesh.geometry,mask=work.wax.mask;
  $('#thickness').oninput=e=>{work.wax.thickness=+e.target.value;persist();waxOverlay(view);};
  bind('wax',i=>{work.wax.color=+i;persist();wax();});
  bind('brush',i=>{brush=[.24,.38,.58][+i];wax();});
  const faceCount=geo.index.count/3;
  if(mask.length!==faceCount)work.wax.mask=Array(faceCount).fill(0);
  const areas=new Float32Array(faceCount),centers=Array.from({length:faceCount},()=>new T.Vector3());
  const p=geo.attributes.position,idx=geo.index.array;
  let total=0,covered=0;
  for(let f=0;f<faceCount;f++){
    const ids=[idx[3*f],idx[3*f+1],idx[3*f+2]],a=new T.Vector3().fromBufferAttribute(p,ids[0]),b=new T.Vector3().fromBufferAttribute(p,ids[1]),c=new T.Vector3().fromBufferAttribute(p,ids[2]);
    areas[f]=b.clone().sub(a).cross(c.clone().sub(a)).length()/2;total+=areas[f];centers[f].copy(a).add(b).add(c).multiplyScalar(1/3);
  }
  function update(){
    covered=0;
    for(let i=0;i<faceCount;i++)if(mask[i])covered+=areas[i];
    const ratio=covered/total;
    $('#percent').textContent=Math.round(ratio*100)+'%';$('#bar').style.width=Math.round(ratio*100)+'%';
    $('#next').disabled=ratio<.5;
    persist();waxOverlay(view);
  }
  let previous=null,painting=false,strokeStart;
  function paintAt(e){
    const h=view.hit(e);if(!h)return;
    const point=view.mesh.worldToLocal(h.point.clone());
    const from=previous||point;
    const dist=point.distanceTo(from),stepsN=Math.max(1,Math.ceil(dist/(brush*.29)));
    for(let j=0;j<=stepsN;j++){
      const center=from.clone().lerp(point,j/stepsN);
      for(let f=0;f<faceCount;f++)if(centers[f].distanceTo(center)<brush)mask[f]=1;
    }
    previous=point;
    update();
  }
  view.canvas.onpointerdown=e=>{
    painting=true;previous=null;strokeStart=JSON.stringify(mask);
    view.canvas.setPointerCapture(e.pointerId);paintAt(e);
  };
  view.canvas.onpointermove=e=>{if(painting)paintAt(e);};
  view.canvas.onpointerup=()=>{
    if(painting&&JSON.stringify(mask)!==strokeStart){undoStack.push(strokeStart);future=[];}
    painting=false;previous=null;
  };
  $('#waxundo').onclick=()=>{
    if(!undoStack.length)return;
    future.push(JSON.stringify(mask));
    work.wax.mask=JSON.parse(undoStack.pop());wax();
  };
  $('#next').replaceChildren(document.createTextNode('完成裹蜡 '),iconNode('arrow-right'));
  $('#next').onclick=()=>{
    if(covered/total<.5)return;
    work.cured=true;persist();
    $('#next').disabled=true;
    const model=$('#stage');model.classList.add('curing');
    setTimeout(()=>{persist();go('complete');},1000);
  };
  update();
}
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('nini-studio',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('works',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
async function putWork(entry){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('works','readwrite');tx.objectStore('works').put(entry);
    tx.oncomplete=()=>{db.close();resolve(entry);};tx.onerror=()=>reject(tx.error);
  });
}
async function allWorks(){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const req=db.transaction('works').objectStore('works').getAll();
    req.onsuccess=()=>{db.close();resolve(req.result.sort((a,b)=>b.updated-a.updated));};req.onerror=()=>reject(req.error);
  });
}
async function removeWork(id){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('works','readwrite');tx.objectStore('works').delete(id);
    tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
  });
}
function makeToy(data){
  const mesh=new T.Mesh(geometryFor(data),new T.MeshStandardMaterial());
  const decorationGroup=details(data,mesh,false);
  mesh.geometry.dispose();
  mesh.material.dispose();
  const drawTexture=(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);
  };
  return {
    label:`${data.name} · 我的作品`,name:data.name,background:'#fff8f0',resetLabel:'重新捏一捏',
    help:'这是你亲手制作的作品。鼠标或手指按住 3D 模型，就能感受柔软回弹。',
    shape:shapeOf(data),draw:drawTexture,core:'#ffffff',coreSheen:'#fff1e4',chip:['#a06b56','#cf9a75'],crumb:['#a06b56','#cf9a75'],
    shell:{thickness:.012+data.wax.thickness/10000,rough:.36,coat:.72,coatRough:.22,edge:[1,1,1],edgeAmt:.035,speck:0},
    flex:.09,hardness:.48,displayScale:.84,studio:{
      shapeId:data.shapeId,bodyColors:bodyColors(data),decorations:data.decorations,
      waxMask:data.wax.mask,waxColor:waxColors()[data.wax.color],waxOpacity:data.wax.color===0?.38:.72,
      decorationGroup
    }
  };
}
window.__niniStudioAdapter={
  createToy:makeToy,
  disposeToy:toy=>dispose(toy.studio?.decorationGroup)
};
async function complete(){
  const ready=physicsReady(work.shapeId);
  bench('你的作品完成了',`<label class="namefield">给它取个名字 <input id="workname" maxlength="30" value="${escapeText(work.title||work.name)}"></label>
    <div class="row">${button('save','保存到我的作品','cta')}${button('reedit',icon('pencil')+'再编辑一次','plain')}</div>
    ${ready?button('play','开始捏压 '+icon('arrow-right'),'cta'):'<p class="hint unavailable">这款造型的捏压适配正在制作中。作品可以先保存，后续可继续编辑。</p>'}`);
  const title=$('#workname');
  const view=editor($('#stage'),work,yaw);waxOverlay(view);
  $('#save').onclick=async()=>{
    try{
      work.title=title.value.trim()||work.name;
      work.id??=crypto.randomUUID();
      work.createdAt??=Date.now();
      work.updatedAt=Date.now();
      persist();
      const thumb=await capture(work);
      await putWork({id:work.id,work:structuredClone(work),updated:work.updatedAt,thumb});
      complete();
      notice('作品已保存到我的作品');
    }catch(e){notice('保存失败，请检查浏览器存储设置');}
  };
  $('#reedit').onclick=()=>go('decorate');
  $('#play')?.addEventListener('click',()=>{
    if(!work.cured||!work.shapeId)return;
    try{localStorage.setItem('nini-squish-work',JSON.stringify(work));}catch{}
    location.hash='#/squish';
  });
}
function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function capture(data){
  clear();
  const holder=document.createElement('div');holder.className='capture';document.body.append(holder);
  const view=editor(holder,data,0);draw();
  waxOverlay(view);draw();
  const uri=view.canvas.toDataURL('image/png');
  holder.remove();clear();
  return uri;
}
async function collection(){
  page.innerHTML=`<section class="flow collection-page"><h1>我的作品</h1><p>每一颗都是独一无二的。</p><div id="works"></div>
    <div class="actions">${button('backhome',icon('arrow-left')+'回到首页','plain')}</div></section>`;
  $('#backhome').onclick=()=>location.hash='#/';
  try{
    const entries=await allWorks();
    $('#works').innerHTML=entries.length?`<div class="saved">${entries.map(e=>`<article><img src="${e.thumb||preview(e.work.shapeId,e.work.variant)}" alt="${escapeText(e.work.title||e.work.name)}">
      <h2>${escapeText(e.work.title||e.work.name)}</h2><p>${escapeText(e.work.name)} · ${new Date(e.updated).toLocaleDateString('zh-CN')}</p>
      <div class="row"><button data-edit="${e.id}">${icon('pencil')}继续编辑</button><button data-wax="${e.id}">${icon('paintbrush')}重新裹蜡</button><button data-play="${e.id}" ${e.work.cured&&physicsReady(e.work.shapeId)?'':'disabled'}>${icon('arrow-right')}捏压</button><button data-export="${e.id}" aria-label="导出作品图片">${icon('download')}</button><button data-delete="${e.id}" aria-label="删除作品">${icon('trash-2')}</button></div>
      ${physicsReady(e.work.shapeId)?'':'<p class="hint unavailable">捏压适配中</p>'}</article>`).join('')}</div>`:`<div class="empty"><span>♡</span><h2>还没有收藏作品</h2><p>完成第一颗捏捏后，它会留在这里。</p>${button('startfirst','开始制作 '+icon('arrow-right'),'cta')}</div>`;
    $('#startfirst')?.addEventListener('click',restart);
    for(const action of ['edit','wax','play','delete','export']){
      bind(action,id=>{
        const entry=entries.find(e=>e.id===id);if(!entry)return;
        if(action==='delete')removeWork(id).then(collection);
        else if(action==='export')download(entry.thumb,`${entry.work.title||entry.work.name}.png`);
        else{
          category=categories.indexOf(categoryFor(entry.work.shapeId));work=structuredClone(entry.work);
          if(action==='wax')work.cured=false;
          persist();
          if(action==='play'&&work.cured&&physicsReady(work.shapeId))location.hash='#/squish';
          else go(action==='wax'?'wax':'decorate');
        }
      });
    }
  }catch{ $('#works').innerHTML='<p class="hint">无法打开本地作品库。</p>'; }
}
function categoryFor(id){return categories[Math.floor(['toast','chocolate','tart','pop','orange','strawberry','melon','avocado','paw','bunny','penguin','frog'].indexOf(id)/4)];}
function download(url,name){
  if(!url)return notice('这件作品还没有预览图');
  const link=document.createElement('a');link.href=url;link.download=name;link.click();
}
function limit(){
  if(!categories[category])return 'category';
  if(!work||!members(category).includes(work.shapeId))return 'shape';
  if(work.variant===null||work.variant===undefined)return 'shape';
  return !work.colored?'color':!work.decorated?'decorate':!work.cured?'wax':'complete';
}
function route(){
  if(location.hash==='#/squish'&&work?.cured){
    document.body.classList.add('squishing');
    $('#studio').hidden=true;$('#app').hidden=false;
    if(!window.__niniGameStarted){
      window.__niniGameStarted=true;
      const url=new URL(location.href);url.searchParams.delete('toy');history.replaceState(null,'',url);
      import('three/addons/environments/RoomEnvironment.js').then(({RoomEnvironment})=>{
        window.startSqueezeGame(T,RoomEnvironment,structuredClone(work));
      }).catch(()=>{
        window.__niniGameStarted=false;
        window.__niniGameLoading=false;
        notice('3D 捏压工作台加载失败，请刷新页面重试');
      });
      window.__niniGameLoading=true;
    } else if(window.__niniGameReady&&window.loadNiniStudioToy){
      try{window.loadNiniStudioToy(structuredClone(work));}
      catch{notice('无法载入这件作品，请返回完成页后重试');}
    }
    return;
  }
  document.body.classList.remove('squishing');
  $('#app').hidden=true;$('#studio').hidden=false;
  clear();yaw=0;
  const hash=location.hash;
  step=steps.find(s=>hash===path(s));
  if(hash==='#/collection'){page.className='making';collection();return;}
  if(hash==='#/squish'||steps.indexOf(step)>steps.indexOf(limit())){
    if(hash==='#/squish'&&!work?.cured){step=limit();history.replaceState(null,'',path(step));}
    else if(hash==='#/squish')return;
    step=limit();history.replaceState(null,'',path(step));
  }
  page.className=step?'making':'';
  const render={category:chooseCategory,shape:chooseShape,color,decorate,wax,complete}[step]||home;
  render();
  window.scrollTo(0,0);
}
export function startStudio(){
  try{
    const draft=JSON.parse(localStorage.getItem('nini-draft'));
    if(draft&&categories[draft.category]){
      category=draft.category;
      if(draft.work?.schemaVersion===1&&members(category).includes(draft.work.shapeId))work=draft.work;
    }
  }catch{}
  window.addEventListener('hashchange',route);
  route();
  window.__cuipiReady=true;
}
