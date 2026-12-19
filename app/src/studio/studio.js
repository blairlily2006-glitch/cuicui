import {categories,catalog,ids,members,squishy,physicsReady,fillingColor} from './catalog.js';

let T,align,anchor,makeToy,waxColors,waxLayer,waxFinish,clear,showcase,editor,draw;
let engine,gameScripts;
function loadEditor(){
  return engine??=Promise.all([import('three'),import('./models.js'),import('./view.js')])
    .then(([three,models,view])=>{
      T=three;
      ({align,anchor,makeToy,waxColors,waxLayer,waxFinish}=models);
      ({clear,showcase,editor,draw}=view);
    });
}
function loadGame(){
  const scripts=$('#gameScripts').content.querySelectorAll('script');
  return gameScripts??=Promise.all(Array.from(scripts,source=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.async=false;
    script.src=source.getAttribute('src');
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
  })));
}

const $=s=>document.querySelector(s);
const page=$('#page');
const homeMarkup=page.innerHTML;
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
const go=nextStep=>{location.hash=path(nextStep);};
const bind=(key,fn)=>page.querySelectorAll(`[data-${key}]`).forEach(el=>el.onclick=()=>fn(el.dataset[key]));
let category=null,work=null,step,yaw=0,noticeTimer;
const palettes=['#fff7df','#ffd876','#ffa678','#ff7884','#ffb6ce','#e3b7fe','#bcc4ff','#9ddafb','#8ce0cb','#b0d883','#aa7358','#563d36'];
let selected=0,brush=.38,undoStack=[],future=[];
const kinds=['眼睛','嘴巴','表情','腮红','蝴蝶结','星星','爱心','奶油','糖珠','贴纸'];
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
  if(!$('#begin'))page.innerHTML=homeMarkup;
  $('#begin').disabled=false;
  $('#begin').onclick=restart;
  if(work&&!$('#resume')){
    $('.launch').insertAdjacentHTML('beforeend',button('resume',work.cured?'查看上次作品':'继续上次制作','plain'));
    $('#resume').onclick=()=>go(limit());
  }
  const host=$('#showcase'),cover=host.querySelector('img');
  // Let the cover paint before starting the optional animated scene.
  const animate=()=>loadEditor().then(()=>{if(host.isConnected&&!host.querySelector('canvas'))showcase(host);}).catch(()=>{});
  if(cover.complete)requestAnimationFrame(animate);
  else cover.onload=cover.onerror=animate;
}
function restart(){
  category=null;work=null;persist();go('category');
}
function heading(title){
  const index=steps.indexOf(step);
  page.innerHTML=`<nav class="steps">${labels.map((s,i)=>`<span class="${i===index?'active':i<index?'done':''}"><b>${i<index?icon('check'):i+1}</b>${s}</span>`).join('')}</nav>
    <section class="flow"><h1>${title}</h1><div id="content"></div><div class="actions">
    ${button('back',icon('arrow-left')+(index?'上一步':'首页'),'plain')}
    ${index>0&&step!=='complete'?button('next','下一步 '+icon('arrow-right'),'cta'):''}</div></section>`;
  $('#back').onclick=()=>index?go(steps[index-1]):location.hash='#/';
}
function thumbnail(id,variant=0){
  const i=ids.indexOf(id);
  return `<i class="thumbnail" role="img" aria-label="${catalog[id].name}" style="background-image:url(src/studio/models${variant===1?1:0}.webp);background-position:${i%4*100/3}% ${Math.floor(i/4)*50}%"></i>`;
}
function chooseCategory(){
  heading('今天想做哪一类？');
  $('#content').innerHTML=`<div class="shelves">${categories.map((name,i)=>`
    <button data-category="${i}"><strong>${name}</strong><span>${members(i).map(id=>thumbnail(id)).join('')}</span>${icon('chevron-right')}</button>`).join('')}</div>`;
  bind('category',n=>{
    if(category!==+n)work=null;
    category=+n;persist();go('shape');
  });
}
function chooseShape(){
  heading('选择你的捏捏');
  $('#content').innerHTML=`<div class="row">${categories.map((c,i)=>`<button data-cat="${i}" aria-pressed="${i===category}">${c}</button>`).join('')}</div>
    <div class="lineup">${members(category).map(id=>`<button data-id="${id}" aria-pressed="${work?.shapeId===id}">
    ${thumbnail(id,work?.shapeId===id?work.variant:0)}${catalog[id].name}</button>`).join('')}</div>
    <div class="row variants">${work?catalog[work.shapeId].variants.map((v,i)=>`<button data-variant="${i}" aria-pressed="${work.variant===i}">${v}</button>`).join(''):''}</div>`;
  bind('cat',c=>{if(+c!==category){category=+c;work=null;persist();chooseShape();}});
  bind('id',id=>{
    if(work?.shapeId!==id){
      work=squishy(id);
      work.variant=null;
      selected=0;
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
  // Suppress browser flings after a stroke so the next tap reaches the controls.
  if(step==='decorate'||step==='wax')view.canvas.ontouchstart=e=>e.preventDefault();
  function turn(a){yaw=a;view.mesh.rotation.y=a;draw();}
  $('#left').onclick=()=>turn(yaw-Math.PI/4);
  $('#right').onclick=()=>turn(yaw+Math.PI/4);
  $('#front').onclick=()=>turn(0);
  $('#flip').onclick=()=>turn(Math.PI);
  return view;
}
function color(part=0){
  const info=catalog[work.shapeId];
  bench('调出喜欢的颜色',`<h2>配色部位</h2><div class="row">${info.parts.map((name,i)=>`<button data-part="${i}" aria-pressed="${part===i}">${name}</button>`).join('')}</div>
    <h2>马卡龙色板</h2><div class="swatches">${palettes.map(c=>`<button aria-label="${c}" data-color="${c}" style="background:${c}"></button>`).join('')}</div>
    <label class="custom"><input type="color" value="${work.palette[part]}">自定义颜色 <output></output></label>
    <div class="filling"><label><input type="checkbox" id="filled">爆浆内馅</label>
      <input type="color" id="fillingColor" aria-label="内馅颜色" title="内馅颜色" value="#ff5070"></div>
    ${button('default',icon('rotate-ccw')+'恢复配色','plain')}`);
  const picker=$('.custom input'),filled=$('#filled'),filling=$('#fillingColor');
  function changed(){
    work.colored=work.decorated=work.cured=false;
    persist();
  }
  function syncFilling(){
    const color=fillingColor(work);
    filled.checked=!!color;
    filling.disabled=!color;
    if(color)filling.value=color;
  }
  filled.onchange=()=>{
    if(filled.checked){
      delete work.filling;
      if(!fillingColor(work))work.filling=filling.value;
    }else work.filling=null;
    changed();syncFilling();
  };
  filling.oninput=()=>{work.filling=filling.value;changed();};
  function paint(c){
    if(c!==work.palette[part]){
      work.palette[part]=c;
      changed();
    }
    syncFilling();
    picker.value=c;
    $('.custom output').textContent=c.toUpperCase();
    for(const swatch of page.querySelectorAll('[data-color]'))swatch.setAttribute('aria-pressed',swatch.dataset.color===c);
    show();
  }
  bind('part',i=>color(+i));bind('color',paint);
  picker.oninput=()=>paint(picker.value);
  $('#default').onclick=()=>{work.palette=[...info.colors];delete work.filling;changed();color(part);};
  $('#next').onclick=()=>{work.colored=true;persist();go('decorate');};
  paint(work.palette[part]);
}
function snapshot(){
  undoStack.push(JSON.stringify(step==='wax'?work.wax.mask:work.decorations));
  if(undoStack.length>24)undoStack.shift();
  future.length=0;
  invalidate();
  historyButtons();
}
function invalidate(){
  work.cured=false;
  if(step==='decorate')work.decorated=false;
}
function historyButtons(){
  $('#undo').disabled=!undoStack.length;
  $('#redo').disabled=!future.length;
  $('#undo').title='撤销';
  $('#redo').title='重做';
  $('#undo').onclick=undo;
  $('#redo').onclick=redo;
}
function restore(value){
  invalidate();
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
  return `<h2>装饰</h2><div class="charms">${kinds.map(k=>`<button data-kind="${k}" title="${k}" aria-label="添加${k}">${charmIcon(k)}</button>`).join('')}</div>
    <div class="row">${button('undo',icon('undo-2'))}${button('redo',icon('redo-2'))}${button('remove',icon('trash-2')+'删除')}${button('resetdecor',icon('rotate-ccw')+'清空','plain')}</div>
    <label class="range">大小 <input id="size" type="range" min=".55" max="1.8" step=".05" value="${work.decorations[selected]?.size||1}"></label>
    <label class="range">旋转 <input id="angle" type="range" min="-180" max="180" step="5" value="${work.decorations[selected]?.rotation||0}"></label>`;
}
function charmIcon(kind){
  const map={眼睛:'◉',嘴巴:'⌣',表情:'☺',腮红:'●',蝴蝶结:'🎀',星星:'✦',爱心:'♥',奶油:'❀',糖珠:'⁙',贴纸:'✿'};
  return `<span aria-hidden="true">${map[kind]}</span>`;
}
function decorate(){
  selected=Math.max(0,Math.min(selected,work.decorations.length-1));
  bench('摆上可爱的装饰',options());
  const view=show();
  historyButtons();
  for(const id of ['size','angle','remove','resetdecor'])$('#'+id).disabled=!work.decorations.length;
  function movePiece(){
    const piece=view.parts.children.find(o=>o.userData.index===selected);
    align(piece,work.decorations[selected],view.mesh.geometry);
    draw();
  }
  function refreshDecorationControls(){
    const data=work.decorations[selected];
    if($('#size'))$('#size').value=data?.size||1;
    if($('#angle'))$('#angle').value=data?.rotation||0;
  }
  function decorationAt(e){
    const hit=view.hit(e,view.parts),surface=view.hit(e);
    if(surface&&hit?.distance>surface.distance+.03)return null;
    let obj=hit?.object;
    while(obj&&obj!==view.parts&&!Number.isInteger(obj.userData?.index))obj=obj.parent;
    return Number.isInteger(obj?.userData?.index)?obj.userData.index:null;
  }
  bind('kind',kind=>{
    const box=view.canvas.getBoundingClientRect();
    const hit=view.hit({clientX:box.left+box.width/2,clientY:box.top+box.height/2});
    if(!hit)return;
    snapshot();
    const pin=anchor(view.mesh,hit);
    work.decorations.push({kind,...pin,size:1,rotation:0});
    selected=work.decorations.length-1;
    persist();decorate();
  });
  $('#remove').onclick=()=>{
    if(!work.decorations.length)return;
    snapshot();work.decorations.splice(selected,1);selected=Math.max(0,selected-1);persist();decorate();
  };
  $('#resetdecor').onclick=()=>{
    if(!work.decorations.length)return;snapshot();work.decorations=[];selected=0;persist();decorate();
  };
  for(const [id,key] of [['size','size'],['angle','rotation']]){
    const slider=$('#'+id);
    let editing=false;
    slider.oninput=()=>{
      if(!editing)snapshot();
      editing=true;
      work.decorations[selected][key]=+slider.value;
      movePiece();
    };
    slider.onchange=slider.onpointercancel=()=>{editing=false;persist();};
  }
  $('#next').replaceChildren(document.createTextNode('开始裹蜡 '),iconNode('arrow-right'));
  $('#next').onclick=()=>{work.decorated=true;persist();go('wax');};
  let dragging=null,changed=false;
  const target=view.canvas;
  target.onpointerdown=e=>{
    if(!work.decorations.length||!e.isPrimary||e.button!==0)return;
    target.setPointerCapture(e.pointerId);
    dragging=e.pointerId;changed=false;
    const decoration=decorationAt(e);
    if(decoration!==null){
      selected=decoration;
      refreshDecorationControls();
    }else target.onpointermove(e);
  };
  target.onpointermove=e=>{
    if(dragging!==e.pointerId)return;
    const h=view.hit(e);if(!h)return;
    if(!changed){snapshot();changed=true;}
    Object.assign(work.decorations[selected],anchor(view.mesh,h));
    movePiece();
  };
  target.onpointerup=target.onpointercancel=target.onlostpointercapture=e=>{
    if(dragging!==e.pointerId)return;
    dragging=null;
    if(changed)persist();
  };
}
function waxOverlay(view,wax,wet=false){
  const base=view.mesh.geometry;
  let overlay=view.overlay;
  if(!overlay){
    const geo=base.toNonIndexed();
    geo.setAttribute('color',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*4),4));
    overlay=view.overlay=new T.Mesh(geo,new T.MeshPhysicalMaterial({
      vertexColors:true,transparent:true,depthWrite:false
    }));
    overlay.renderOrder=2;
    view.mesh.add(overlay);
  }
  const {position:p,normal:n,color}=overlay.geometry.attributes;
  const {rgba,depth}=waxLayer(wax),src=base.attributes.position;
  const lifts=new Float32Array(src.count),counts=new Uint8Array(src.count);
  for(let i=0;i<p.count;i++){
    const v=base.index.array[i],f=Math.floor(i/3);
    if(depth[f]){lifts[v]+=depth[f];counts[v]++;}
    color.setXYZW(i,rgba[f*4],rgba[f*4+1],rgba[f*4+2],rgba[f*4+3]);
  }
  for(let i=0;i<p.count;i++){
    const v=base.index.array[i],lift=lifts[v]/(counts[v]||1);
    p.setXYZ(i,src.getX(v)+n.getX(i)*lift,src.getY(v)+n.getY(i)*lift,src.getZ(v)+n.getZ(i)*lift);
  }
  for(const obj of view.parts.children){
    const pin=obj.userData.pin;
    align(obj,pin,base,null,depth[pin.face]);
  }
  p.needsUpdate=color.needsUpdate=true;
  Object.assign(overlay.material,waxFinish(wax));
  if(wet)overlay.material.roughness*=.45;
  draw();
}
const requiredCoverage=.8;
function wax(){
  const layer=work.wax;
  bench('一笔一笔裹上薄蜡',`<h2>蜡层颜色</h2><div class="waxswatches">${waxColors.map((c,i)=>`<button data-wax="${i}" aria-label="${['透明','奶白','粉色','黄色','蓝色'][i]}" aria-pressed="${layer.color===i}" style="--sw:${c}"></button>`).join('')}</div>
    <h2>刷子</h2><div class="row">${['小','中','大'].map((name,i)=>`<button data-brush="${i}" aria-pressed="${brush===([.24,.38,.58][i])}">${name}</button>`).join('')}</div>
    <label class="range">蜡层厚度 <input id="thickness" type="range" min="15" max="100" value="${work.wax.thickness}"></label>
    <label class="range">光泽 <input id="gloss" type="range" min="0" max="100" value="${layer.gloss??65}"></label>
    <div class="coverage"><span>表面覆盖 · 凝固目标 ${requiredCoverage*100}%</span><b id="percent">0%</b><div><i id="bar"></i></div></div>
    <div class="row">${button('undo',icon('undo-2'))}${button('redo',icon('redo-2'))}</div>`);
  const view=show(),geo=view.mesh.geometry;
  historyButtons();
  $('#thickness').oninput=e=>{layer.thickness=+e.target.value;persist();};
  $('#gloss').oninput=e=>{layer.gloss=+e.target.value;invalidate();persist();waxOverlay(view,layer,true);};
  function choose(key,i){
    for(const el of page.querySelectorAll(`[data-${key}]`))el.setAttribute('aria-pressed',el.dataset[key]===i);
  }
  bind('wax',i=>{layer.color=+i;persist();choose('wax',i);});
  bind('brush',i=>{brush=[.24,.38,.58][+i];choose('brush',i);});
  const faceCount=geo.index.count/3;
  if(layer.mask.length!==faceCount)layer.mask=Array(faceCount).fill(0);
  const mask=layer.mask;
  const areas=new Float32Array(faceCount),centers=Array.from({length:faceCount},()=>new T.Vector3());
  const normals=[];
  const p=geo.attributes.position,idx=geo.index.array;
  let total=0,covered=0;
  for(let f=0;f<faceCount;f++){
    const ids=[idx[3*f],idx[3*f+1],idx[3*f+2]],a=new T.Vector3().fromBufferAttribute(p,ids[0]),b=new T.Vector3().fromBufferAttribute(p,ids[1]),c=new T.Vector3().fromBufferAttribute(p,ids[2]);
    if(mask[f]===1)mask[f]=layer.thickness*10+layer.color;
    const cross=b.clone().sub(a).cross(c.clone().sub(a));
    areas[f]=cross.length()/2;total+=areas[f];normals.push(cross.normalize());
    centers[f].copy(a).add(b).add(c).multiplyScalar(1/3);
  }
  function update(){
    covered=0;
    for(let i=0;i<faceCount;i++)if(mask[i])covered+=areas[i];
    const ratio=covered/total;
    const percent=Math.floor(ratio*100);
    $('#percent').textContent=percent+'%';$('#bar').style.width=percent+'%';
    $('#next').disabled=ratio<requiredCoverage&&!work.cured;
    waxOverlay(view,layer,!work.cured);
  }
  let previous=null,painting=null,changed=false;
  const touched=new Set();
  function paintAt(e){
    const h=view.hit(e);
    if(!h){previous=null;return;}
    const point=view.mesh.worldToLocal(h.point.clone());
    const normal=normals[h.faceIndex];
    const from=previous&&previous.normal.dot(normal)>.3?previous.point:point;
    const line=from.distanceToSquared(point)>1e-10?new T.Line3(from,point):null;
    const nearest=point.clone();
    let dirty=false;
    for(let f=0;f<faceCount;f++){
      if(touched.has(f)||normals[f].dot(normal)<.05)continue;
      if(line)line.closestPointToPoint(centers[f],true,nearest);
      if(centers[f].distanceToSquared(nearest)>brush*brush)continue;
      touched.add(f);
      const amount=Math.min(100,layer.thickness+Math.floor(mask[f]/10));
      const code=amount*10+layer.color;
      if(code===mask[f])continue;
      if(!changed){snapshot();changed=true;}
      mask[f]=code;dirty=true;
    }
    previous={point,normal};
    if(dirty)update();
  }
  view.canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    painting=e.pointerId;previous=null;changed=false;touched.clear();
    view.canvas.setPointerCapture(e.pointerId);paintAt(e);
  };
  view.canvas.onpointermove=e=>{if(painting===e.pointerId)paintAt(e);};
  view.canvas.onpointerup=view.canvas.onpointercancel=view.canvas.onlostpointercapture=e=>{
    if(painting!==e.pointerId)return;
    if(changed)persist();
    painting=null;previous=null;
  };
  $('#next').replaceChildren(document.createTextNode('凝固蜡层 '),iconNode('arrow-right'));
  $('#next').onclick=()=>{
    if(work.cured)return go('complete');
    if(covered/total<requiredCoverage)return;
    $('.flow').inert=true;
    $('#next').textContent='凝固中…';
    const model=$('#stage');model.classList.add('curing');
    const start=performance.now(),mat=view.overlay.material,finish=waxFinish(layer);
    function cure(now){
      if(!model.isConnected||location.hash!==path('wax'))return;
      const progress=Math.min(1,(now-start)/900);
      mat.roughness=finish.roughness*(.45+.55*progress);
      mat.clearcoat=finish.clearcoat*(.6+.4*progress);
      draw();
      if(progress<1)requestAnimationFrame(cure);
      else{work.cured=true;persist();go('complete');}
    }
    requestAnimationFrame(cure);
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
async function accessWorks(mode,operation){
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('works',mode);
      const req=operation(tx.objectStore('works'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
const putWork=entry=>accessWorks('readwrite',store=>store.put(entry));
const removeWork=id=>accessWorks('readwrite',store=>store.delete(id));
async function allWorks(){
  const entries=await accessWorks('readonly',store=>store.getAll());
  return entries.sort((a,b)=>b.updated-a.updated);
}
async function saveWork(button,view){
  if(!work?.cured||button.disabled)return;
  button.disabled=true;
  try{
    work.title=work.title?.trim()||work.name;
    work.id??=crypto.randomUUID();
    work.createdAt??=Date.now();
    work.updatedAt=Date.now();
    persist();
    const data=structuredClone(work);
    const thumb=view?view.canvas.toDataURL('image/png'):capture(data);
    await putWork({id:data.id,work:data,updated:data.updatedAt,thumb});
    notice('已保存到我的 DIY 作品');
  }catch{notice('保存失败，请检查浏览器存储设置');}
  finally{button.disabled=false;}
}
function complete(){
  bench('你的作品完成了',`<label class="namefield">给它取个名字 <input id="workname" maxlength="30" value="${escapeText(work.title||work.name)}"></label>
    <div class="row">${button('save','保存作品','cta')}${button('reedit',icon('pencil')+'再编辑一次','plain')}</div>
    ${button('play','开始捏压 '+icon('arrow-right'),'cta')}`);
  const title=$('#workname');
  const view=show();
  waxOverlay(view,work.wax);
  title.oninput=()=>{work.title=title.value.trim();persist();};
  $('#save').onclick=e=>saveWork(e.currentTarget,view);
  $('#reedit').onclick=()=>go('color');
  $('#play').onclick=()=>location.hash='#/squish';
}
function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function capture(data){
  const holder=document.createElement('div');holder.className='capture';document.body.append(holder);
  try{
    const view=editor(holder,data,0);
    waxOverlay(view,data.wax);
    return view.canvas.toDataURL('image/png');
  }finally{holder.remove();clear();}
}
async function collection(){
  page.innerHTML=`<section class="flow collection-page"><h1>我的 DIY 作品</h1><p>每一颗都是独一无二的。</p><div id="works"></div>
    <div class="actions">${button('backhome',icon('arrow-left')+'回到首页','plain')}</div></section>`;
  $('#backhome').onclick=()=>location.hash='#/';
  const list=$('#works');
  try{
    const entries=await allWorks();
    if(!list.isConnected)return;
    const saved=entries.find(e=>e.id===work?.id);
    if(limit()==='complete'&&(!saved||JSON.stringify(saved.work)!==JSON.stringify(work))){
      await loadEditor();
      if(!list.isConnected)return;
      entries.unshift({id:'draft',work,thumb:capture(work),draft:true});
    }
    list.innerHTML=entries.length?`<div class="saved">${entries.map(e=>`<article><button class="reopen" data-view="${e.id}" title="查看作品">${e.thumb?`<img src="${e.thumb}" alt="${escapeText(e.work.title||e.work.name)}">`:thumbnail(e.work.shapeId,e.work.variant)}</button>
      <h2>${escapeText(e.work.title||e.work.name)}</h2><p>${escapeText(e.work.name)} · ${e.draft?'当前作品，尚未保存':new Date(e.updated).toLocaleDateString('zh-CN')}</p>
      <div class="row"><button data-edit="${e.id}">${icon('pencil')}继续编辑</button><button data-wax="${e.id}">${icon('paintbrush')}重新裹蜡</button><button data-play="${e.id}" ${e.work.cured&&physicsReady(e.work.shapeId)?'':'disabled'}>${icon('arrow-right')}捏压</button><button data-export="${e.id}" aria-label="导出作品图片">${icon('download')}</button>${e.draft?'':`<button data-delete="${e.id}" aria-label="删除作品">${icon('trash-2')}</button>`}</div>
      ${physicsReady(e.work.shapeId)?'':'<p class="hint unavailable">捏压适配中</p>'}</article>`).join('')}</div>`:`<div class="empty"><span>♡</span><h2>还没有收藏作品</h2><p>完成第一颗捏捏后，它会留在这里。</p>${button('startfirst','开始制作 '+icon('arrow-right'),'cta')}</div>`;
    $('#startfirst')?.addEventListener('click',restart);
    for(const action of ['view','edit','wax','play','delete','export']){
      bind(action,id=>{
        const entry=entries.find(e=>e.id===id);if(!entry)return;
        if(action==='delete'){
          if(!confirm(`删除作品“${entry.work.title||entry.work.name}”？`))return;
          removeWork(id).then(()=>{
            if(work?.id===id&&!entries.some(e=>e.draft)){work=null;category=null;persist();}
            if(list.isConnected)collection();
          }).catch(()=>notice('删除失败，请重试'));
        }
        else if(action==='export')download(entry.thumb,`${entry.work.title||entry.work.name}.png`);
        else{
          if(!entry.draft&&entries.some(e=>e.draft)&&!confirm('当前作品尚未保存，切换将替换这份草稿。继续吗？'))return;
          category=categories.findIndex((_,i)=>members(i).includes(entry.work.shapeId));
          if(category<0)return notice('暂不支持这件作品的造型');
          work=structuredClone(entry.work);
          selected=0;
          if(action==='wax'){work.cured=false;work.wax.mask=[];}
          persist();
          if(action==='play'&&work.cured&&physicsReady(work.shapeId))location.hash='#/squish';
          else go(action==='wax'?'wax':action==='view'?'complete':'color');
        }
      });
    }
  }catch{list.innerHTML='<p class="hint">无法打开本地作品库。</p>';}
}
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
let game,navigation=0;
function loading(){
  page.innerHTML=`<section class="loading"><p role="status">正在加载 3D 工作台…</p>${button('cancelLoad',icon('arrow-left')+'返回','plain')}</section>`;
  $('#cancelLoad').onclick=()=>location.hash=step==='color'?path('shape'):'#/';
}
async function route(){
  const visit=++navigation;
  clear?.();yaw=0;
  undoStack=[];future=[];
  game?.pause();
  const url=new URL(location.href);
  url.searchParams.delete('toy');
  if(url.hash==='#/classic')url.hash='#/';
  if(url.href!==location.href)history.replaceState(null,'',url);
  const hash=location.hash;
  step=steps.find(s=>hash===path(s));
  window.scrollTo(0,0);
  $('#app').hidden=true;$('#studio').hidden=false;
  if(hash==='#/collection'){page.className='making';collection();return;}
  const play=hash==='#/squish'&&limit()==='complete';
  if((hash==='#/squish'&&!play)||steps.indexOf(step)>steps.indexOf(limit())){
    step=limit();history.replaceState(null,'',path(step));
  }
  page.className=step?'making':'';
  const render={category:chooseCategory,shape:chooseShape,color,decorate,wax,complete}[step]||home;
  if(!play&&!step)return home();
  if(step==='category'||step==='shape'){
    render();
    loadEditor().catch(()=>{});
    return;
  }
  try{
    if(!editor||(play&&!game))loading();
    if(play){
      const [{RoomEnvironment}]=await Promise.all([import('three/addons/environments/RoomEnvironment.js'),loadEditor(),loadGame()]);
      if(visit!==navigation)return;
      page.replaceChildren();
      $('#studio').hidden=true;$('#app').hidden=false;
      game??=window.startSqueezeGame(T,RoomEnvironment,makeToy);
      game.resume(structuredClone(work));
    }else{
      await loadEditor();
      if(visit===navigation)render();
    }
  }catch(error){
    if(visit!==navigation)return;
    console.error(error);
    $('#app').hidden=true;$('#studio').hidden=false;
    loading();
    $('.loading p').textContent='3D 工作台加载失败，请检查网络和图形加速后刷新。';
  }
}
export function startStudio(){
  try{
    const draft=JSON.parse(localStorage.getItem('nini-draft'));
    if(draft&&categories[draft.category]){
      category=draft.category;
      if(draft.work?.schemaVersion===1&&members(category).includes(draft.work.shapeId))work=draft.work;
    }
  }catch{}
  $('#saveGame').onclick=e=>saveWork(e.currentTarget);
  window.addEventListener('hashchange',route);
  route();
  window.__cuipiReady=true;
}
