import {categories,catalog,ids,members,squishy,physicsReady,fillingColor} from './catalog.js';

let T,align,anchor,makeToy,waxColors,waxLayer,waxFinish,clear,showcase,editor,draw;
let engine,gameScripts,startSqueezeGame,RoomEnvironment,preloadHands;
const mobile=matchMedia('(pointer: coarse), (max-width: 760px)').matches;
function canPrefetch(){
  const net=navigator.connection;
  return !document.hidden&&!net?.saveData&&!/2g|3g/.test(net?.effectiveType||'');
}
async function originalModules(){
  const scripts=$('#gameScripts').content.querySelectorAll('script');
  gameScripts??=Promise.all(Array.from(scripts,source=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.async=false;
    script.src=source.getAttribute('src')+'?v=3';
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
  })));
  const [T,models,view,room]=await Promise.all([
    import('three'),import('./models.js'),import('./view.js'),
    mobile?{}:import('three/addons/environments/RoomEnvironment.js'),gameScripts
  ]);
  return {T,models,view,RoomEnvironment:room.RoomEnvironment,
    startSqueezeGame:window.startSqueezeGame,preloadHandTracker:window.preloadHandTracker};
}
async function loadRuntime(){
  // A stalled mobile request must not block the original, independent script URLs.
  const bundle=import('./workbench.js?v=3');
  let timer;
  const fallback=new Promise(resolve=>{
    const start=()=>{
      if(!timer)return;
      clearTimeout(timer);timer=null;
      resolve(originalModules());
    };
    timer=setTimeout(start,3500);
    bundle.catch(start);
  });
  try{
    const runtime=await Promise.any([bundle,fallback]);
    // models.js also runs as a standalone module with the classic surface helpers.
    if(runtime.icosphere)Object.assign(window,{icosphere:runtime.icosphere,createClaySurface:runtime.createClaySurface});
    ({T,RoomEnvironment,startSqueezeGame,preloadHandTracker:preloadHands}=runtime);
    ({align,anchor,makeToy,waxColors,waxLayer,waxFinish}=runtime.models);
    ({clear,showcase,editor,draw}=runtime.view);
  }finally{clearTimeout(timer);}
}
function loadEditor(){
  return engine??=loadRuntime().catch(error=>{engine=null;throw error;});
}

const $=s=>document.querySelector(s);
const page=$('#page');
let homeMarkup;
const guide=$('#guide');
const guideSteps=[
  ['选一颗喜欢的捏捏','先选种类，再点一个造型。选好下方的款式，就能进入配色。'],
  ['调颜色，加点小惊喜','分部位上色，勾选「爆浆内馅」就能选浆液颜色。下一步，给它贴上喜欢的装饰。'],
  ['翻个面，裹上脆皮','在表面滑动刷蜡，点「背面」翻转，用左右箭头补齐侧面。覆盖达到 80% 后就能凝固。'],
  ['捏一捏，听听脆响','保存后点「开始捏压」。按住捏扁，松手保留形状，点回转箭头复原。用摄像头时，先握拳再张开手掌，拿起后再握拳捏压。']
];
const coach=document.createElement('aside');
coach.id='coach';
coach.innerHTML='<span role="status"></span><button type="button" aria-label="跳过本步提示">跳过</button>';
const learned=new Set();
try{
  for(const key of JSON.parse(localStorage.getItem('nini-steps')||'[]'))learned.add(key);
}catch{}
let currentHint,gestureTimer;
function finishHint(key){
  if(!key||learned.has(key))return;
  learned.add(key);
  try{localStorage.setItem('nini-steps',JSON.stringify([...learned]));}catch{}
  if(key===currentHint)coach.remove();
}
coach.lastElementChild.onclick=()=>finishHint(currentHint);
function hint(text,key=step){
  if(learned.has(key))return;
  currentHint=key;
  const host=key==='home'?$('.launch'):key==='gesture'?$('#camera'):key==='press'?$('#app'):$('.flow>h1');
  if(!host)return;
  coach.dataset.topic=key;
  if(coach.firstElementChild.textContent!==text)coach.firstElementChild.textContent=text;
  if(coach.parentNode!==host)host.append(coach);
}
window.niniInputHint=state=>{
  if(state==='press'){finishHint('press');return;}
  clearTimeout(gestureTimer);
  coach.remove();
  if(state==='off')return;
  hint({
    prepare:'整只手入镜。先握拳，再张开拿起，最后握紧捏压。',
    center:'把拳头放在预览框中央，停一下。',
    spread:'掌心保持居中，3 秒内向上张开五指。',
    close:'拿起来了！保持居中，握拳捏压。',
    relax:'张开五指松手，再握拳继续捏。',
    frame:'让整只手出现在镜头里。',
    fist:'手已入镜，握拳停一下，先别移动。',
    open:'3 秒内张开手掌，拿起捏捏。',
    squeeze:'拿稳了！手停住，再握拳捏压。',
    release:'捏到了！松开手，形状会保留。'
  }[state],'gesture');
  if(state==='release')gestureTimer=setTimeout(()=>finishHint('gesture'),2600);
};
function openGuide(){
  let index=step==='complete'?3:step==='wax'?2:['color','decorate'].includes(step)?1:0;
  function display(){
    $('#guideCount').textContent=`${index+1} / ${guideSteps.length}`;
    $('#guideArt').style.backgroundPositionX=`${index*100/(guideSteps.length-1)}%`;
    $('#guideTitle').textContent=guideSteps[index][0];
    $('#guideText').textContent=guideSteps[index][1];
    $('#prevGuide').disabled=!index;
    $('#nextGuide').textContent=index===guideSteps.length-1?'知道了':'下一步';
  }
  $('#prevGuide').onclick=()=>{if(index>0){index--;display();}};
  $('#nextGuide').onclick=()=>{if(++index===guideSteps.length)guide.close();else display();};
  $('#skipGuide').onclick=()=>guide.close();
  display();
  guide.showModal();
}
const steps=['category','shape','color','decorate','wax','complete'];
const labels=['种类','造型','配色','装饰','裹蜡','完成'];
const icon=name=>`<i class="icon" style="--i:var(--icon-${name})"></i>`;
const iconNode=name=>{
  const node=document.createElement('i');
  node.className='icon';
  node.style.setProperty('--i',`var(--icon-${name})`);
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
  if(!$('#begin .icon'))page.innerHTML=homeMarkup;
  $('#begin').disabled=false;
  $('#begin').onclick=()=>{finishHint('home');restart();};
  if(!work)hint('点「开始制作」，选一个喜欢的造型。','home');
  if(work&&!$('#resume')){
    $('.launch').insertAdjacentHTML('beforeend',button('resume',work.cured?'查看上次作品':'继续上次制作','plain'));
    $('#resume').onclick=()=>go(limit());
  }
  const host=$('#showcase'),cover=host.querySelector('img');
  const animate=()=>{
    if(canPrefetch())loadSheet(0);
    if(mobile||!canPrefetch()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    requestAnimationFrame(()=>{if(host.isConnected)loadEditor().then(()=>{
      if(host.isConnected&&!host.querySelector('canvas'))showcase(host);
    }).catch(()=>{});});
  };
  cover.onerror=()=>{
    if(!host.isConnected)return;
    if(!cover.dataset.retried){
      cover.dataset.retried='1';
      cover.src='src/studio/cover.webp?retry=1';
    }else{
      cover.onerror=null;
      cover.src='src/studio/mark.svg';
    }
  };
  cover.onload=animate;
  if(cover.complete)cover.naturalWidth?animate():cover.onerror();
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
const sheets=[];
function loadSheet(index){
  if(sheets[index])return;
  const image=sheets[index]=new Image();
  const url=`src/studio/models${index}.webp`;
  const setSheet=src=>page.style.setProperty(`--models${index}`,`url("${src}")`);
  image.onerror=()=>{
    if(!image.src.endsWith('?retry=1')){
      image.src=url+'?retry=1';
      setSheet(image.src);
    }else{
      page.classList.add(`missing-sheet-${index}`);
      sheets[index]=null;
    }
  };
  image.onload=()=>page.classList.remove(`missing-sheet-${index}`);
  image.src=url;
  setSheet(url);
}
function thumbnail(id,variant=0){
  const i=ids.indexOf(id);
  const sheet=variant===1?1:0;
  loadSheet(sheet);
  return `<i class="thumbnail sheet-${sheet}" role="img" aria-label="${catalog[id].name}" style="background-image:var(--models${sheet});background-position:${i%4*100/3}% ${Math.floor(i/4)*50}%"></i>`;
}
function chooseCategory(){
  heading('今天想做哪一类？');
  hint('点选喜欢的种类，看看有哪些造型。');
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
  hint(!work?'先选一个造型。':$('#next').disabled?'在造型下方选一个款式。':'款式选好了，点「下一步」去配色。');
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
  function turn(a){yaw=a;view.mesh.rotation.y=a;draw();view.onTurn?.();}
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
  hint('选部位再点色板。想捏出流心？勾选「爆浆内馅」。');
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
    hint(filled.checked?'点内馅旁的色块，选流心颜色。':'不加内馅也可以，点「下一步」去装饰。');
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
  hint(work.decorations.length?'拖动装饰调整位置，再调大小和角度。':'点选装饰贴上去，也可以直接开始裹蜡。');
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
  function waxHint(){
    const ratio=covered/total;
    hint(!$('#next').disabled?'覆盖达标！点「凝固蜡层」定型。':
      !covered?'选大刷子，按住捏捏来回滑动，先刷正面。':
      ratio<.30?'沿着边缘继续刷，把这一面涂满。':
      ratio<.57&&Math.cos(yaw)>.8?'点「背面」翻转，再刷另一面。':
      ratio<.57?'刷满背面，别漏掉边缘。':'用左右箭头转到侧面，补刷到 80%。');
  }
  view.onTurn=waxHint;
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
    waxHint();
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
    const images=await capture(data,view);
    await putWork({id:data.id,work:data,updated:data.updatedAt,...images});
    notice('已保存到我的 DIY 作品');
  }catch{notice('保存失败，请检查浏览器存储设置');}
  finally{button.disabled=false;}
}
function complete(){
  bench('你的作品完成了',`<label class="namefield">给它取个名字 <input id="workname" maxlength="30" value="${escapeText(work.title||work.name)}"></label>
    <div class="row">${button('save','保存作品','cta')}${button('reedit',icon('pencil')+'再编辑一次','plain')}</div>
    ${button('play','开始捏压 '+icon('arrow-right'),'cta')}`);
  const title=$('#workname');
  hint('起名后点「保存作品」，再点「开始捏压」。');
  const view=show();
  waxOverlay(view,work.wax);
  title.oninput=()=>{work.title=title.value.trim();persist();};
  $('#save').onclick=e=>saveWork(e.currentTarget,view);
  $('#reedit').onclick=()=>go('color');
  $('#play').onclick=()=>location.hash='#/squish';
}
function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function capture(data,view){
  let holder;
  try{
    if(!view){
      const visit=navigation;
      await loadEditor();
      if(visit!==navigation)throw Error('Page changed');
      holder=document.createElement('div');holder.className='capture';document.body.append(holder);
      view=editor(holder,data,0);
      waxOverlay(view,data.wax);
    }else draw();
    const {canvas}=view,small=document.createElement('canvas');
    const scale=Math.min(1,320/Math.max(canvas.width,canvas.height));
    small.width=Math.round(canvas.width*scale);small.height=Math.round(canvas.height*scale);
    small.getContext('2d').drawImage(canvas,0,0,small.width,small.height);
    const thumb=small.toDataURL('image/webp',.85);
    // Snapshot synchronously; encoding can finish after the editor is released.
    return new Promise((resolve,reject)=>canvas.toBlob(png=>png?resolve({thumb,png}):reject(Error('PNG unavailable'))));
  }finally{if(holder){holder.remove();clear();}}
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
      entries.unshift({id:'draft',work,draft:true});
    }
    list.innerHTML=entries.length?`<div class="saved">${entries.map(e=>`<article><button class="reopen" data-view="${e.id}" title="查看作品">${e.thumb?`<img loading="lazy" decoding="async" alt="${escapeText(e.work.title||e.work.name)}">`:thumbnail(e.work.shapeId,e.work.variant)}</button>
      <h2>${escapeText(e.work.title||e.work.name)}</h2><p>${escapeText(e.work.name)} · ${e.draft?'当前作品，尚未保存':new Date(e.updated).toLocaleDateString('zh-CN')}</p>
      <div class="row"><button data-edit="${e.id}">${icon('pencil')}继续编辑</button><button data-wax="${e.id}">${icon('paintbrush')}重新裹蜡</button><button data-play="${e.id}" ${e.work.cured&&physicsReady(e.work.shapeId)?'':'disabled'}>${icon('arrow-right')}捏压</button><button data-export="${e.id}" aria-label="导出作品图片">${icon('download')}</button>${e.draft?'':`<button data-delete="${e.id}" aria-label="删除作品">${icon('trash-2')}</button>`}</div>
      ${physicsReady(e.work.shapeId)?'':'<p class="hint unavailable">捏压适配中</p>'}</article>`).join('')}</div>`:`<div class="empty"><span>♡</span><h2>还没有收藏作品</h2><p>完成第一颗捏捏后，它会留在这里。</p>${button('startfirst','开始制作 '+icon('arrow-right'),'cta')}</div>`;
    list.querySelectorAll('.reopen').forEach((el,i)=>{
      if(entries[i].thumb)el.querySelector('img').src=entries[i].thumb;
    });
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
        else if(action==='export')exportWork(entry).catch(()=>notice('导出失败，请重新加载后重试'));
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
async function exportWork(entry){
  const png=entry.draft?(await capture(entry.work)).png:entry.png;
  const url=png?URL.createObjectURL(png):entry.thumb;
  if(!url)return notice('这件作品还没有预览图');
  const link=document.createElement('a');link.href=url;link.download=`${entry.work.title||entry.work.name}.png`;link.click();
  if(png)setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function limit(){
  if(!categories[category])return 'category';
  if(!work||!members(category).includes(work.shapeId))return 'shape';
  if(work.variant===null||work.variant===undefined)return 'shape';
  return !work.colored?'color':!work.decorated?'decorate':!work.cured?'wax':'complete';
}
let game,navigation=0,loadTimer;
function loading(error){
  clearTimeout(loadTimer);
  page.innerHTML=`<section class="loading"><p role="status"></p>${button('retryLoad','重新加载','cta')}${button('cancelLoad',icon('arrow-left')+'返回','plain')}</section>`;
  const status=$('.loading p'),retry=$('#retryLoad');
  status.textContent=error||'正在加载 3D 工作台…';
  retry.hidden=!error;
  retry.onclick=()=>location.reload();
  if(!error)loadTimer=setTimeout(()=>{
    status.textContent='加载时间较长，可以继续等待或重新加载。';
    retry.hidden=false;
  },7500);
  $('#cancelLoad').onclick=()=>location.hash=step==='color'?path('shape'):'#/';
}
async function route(){
  const visit=++navigation;
  clearTimeout(loadTimer);
  if(guide?.open)guide.close();
  clear?.();yaw=0;
  undoStack=[];future=[];
  game?.pause();
  const url=new URL(location.href);
  url.searchParams.delete('toy');
  if(url.hash==='#/classic')url.hash='#/';
  if(url.href!==location.href)history.replaceState(null,'',url);
  const hash=location.hash;
  if(step&&hash===path(steps[steps.indexOf(step)+1]))finishHint(step);
  if(step==='complete'&&hash==='#/squish')finishHint(step);
  coach.remove();
  step=steps.find(s=>hash===path(s));
  window.scrollTo(0,0);
  $('#app').hidden=true;$('#studio').hidden=false;
  if(hash==='#/collection'){
    page.classList.add('making');collection();
    if(canPrefetch())loadEditor().catch(()=>{});
    return;
  }
  const play=hash==='#/squish'&&limit()==='complete';
  if((hash==='#/squish'&&!play)||steps.indexOf(step)>steps.indexOf(limit())){
    step=limit();history.replaceState(null,'',path(step));
  }
  page.classList.toggle('making',!!step);
  const render={category:chooseCategory,shape:chooseShape,color,decorate,wax,complete}[step]||home;
  if(!play&&!step)return home();
  if(step==='category'||step==='shape'){
    render();
    if(canPrefetch())loadEditor().catch(()=>{});
    return;
  }
  try{
    if(!editor)loading();
    await loadEditor();
    if(visit!==navigation)return;
    if(play){
      page.replaceChildren();
      $('#studio').hidden=true;$('#app').hidden=false;
      game??=startSqueezeGame(T,RoomEnvironment,makeToy);
      game.resume(structuredClone(work));
      hint((fillingColor(work)?'按住挤出流心。':'按住捏扁，松手定型。')+'点顶部摄像头，用手势捏。','press');
    }else{
      render();
    }
    if(canPrefetch())preloadHands();
  }catch(error){
    if(visit!==navigation)return;
    console.error(error);
    $('#app').hidden=true;$('#studio').hidden=false;
    loading('3D 工作台加载失败，请检查网络和图形加速后重试。');
  }finally{if(visit===navigation)clearTimeout(loadTimer);}
}
export function startStudio(){
  homeMarkup=page.innerHTML;
  try{
    const draft=JSON.parse(localStorage.getItem('nini-draft'));
    if(draft&&categories[draft.category]){
      category=draft.category;
      if(draft.work?.schemaVersion===1&&members(category).includes(draft.work.shapeId))work=draft.work;
    }
  }catch{}
  $('#saveGame').onclick=e=>saveWork(e.currentTarget);
  if(guide?.showModal)$('#help').onclick=openGuide;
  else if($('#help'))$('#help').hidden=true;
  window.addEventListener('webglcontextlost',event=>{
    const canvas=event.target;
    if(canvas.closest?.('#showcase')){
      $('#showcase').classList.remove('ready');
      clear();
    }else if(canvas.closest?.('#stage')||canvas.id==='gl'&&!$('#app').hidden){
      game?.pause();
      clear?.();
      $('#app').hidden=true;$('#studio').hidden=false;
      loading('图形渲染已中断，请重新加载以继续。');
    }
  },true);
  window.addEventListener('hashchange',route);
  route();
  window.__cuipiReady=true;
}
