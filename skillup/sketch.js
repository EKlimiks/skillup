/* Скетчбук рисует только новый участок штриха. История записывается в IndexedDB по одному штриху. */
const SKETCH_SIZE=768;
const PAPER='#fffaf1';
const INKS=[['Графит','#29283c'],['Коралл','#df5b49'],['Охра','#bc8024'],['Лес','#25826b'],['Индиго','#5654af'],['Малина','#b94177']];
const DRAW_TASKS=[
  ['giraffe','жирафа','Вытяни шею и добавь небольшие рожки.'],
  ['fish','рыбу','Нарисуй овальное тело и хвостовой плавник.'],
  ['star','звезду','Попробуй выделить пять лучей.'],
  ['tree','дерево','Обозначь крону и ствол.'],
  ['bicycle','велосипед','Соедини два колеса рамой.'],
  ['umbrella','зонт','Добавь купол и ручку.'],
  ['airplane','самолёт','Выдели крылья и хвост.'],
  ['apple','яблоко','Добавь черенок и выемку сверху.'],
];
let closeSketch=null, sketchModel=null, sketchDatabase=null;
function sketchDB(){
  if(!sketchDatabase)sketchDatabase=new Promise((resolve,reject)=>{
    const req=indexedDB.open('skillup-sketch',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('ink',{keyPath:['owner','id']});
    req.onsuccess=()=>{
      const db=req.result;
      db.onversionchange=()=>{db.close();sketchDatabase=null;};
      resolve(db);
    };
    req.onerror=()=>reject(req.error);
  }).catch(error=>{sketchDatabase=null;throw error;});
  return sketchDatabase;
}
function sketchRange(owner){return IDBKeyRange.bound([owner,''],[owner,'\uffff']);}
function sketchWrite(db,action){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('ink','readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    action(tx.objectStore('ink'));
  });
}
async function removeSketch(owner){
  await sketchWrite(await sketchDB(),store=>store.delete(sketchRange(owner)));
  localStorage.removeItem('skillup.sketch-task.'+owner);
}
function getSketchModel(){
  if(!sketchModel)sketchModel=fetch('sketch-model.json').then(async response=>{
    if(!response.ok)throw Error();
    const model=await response.json();
    model.weights=model.layers.map(layer=>Float32Array.from(atob(layer.bytes),c=>{
      const n=c.charCodeAt(0);return (n<128?n:n-256)*layer.scale;
    }));
    return model;
  }).catch(error=>{sketchModel=null;throw error;});
  return sketchModel;
}
function sketchFeatures(canvas){
  const small=document.createElement('canvas');small.width=small.height=192;
  const ctx=small.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,192,192);
  const rgba=ctx.getImageData(0,0,192,192).data;
  const ink=[];let left=192,top=192,right=-1,bottom=-1;
  for(let i=0;i<192*192;i++){
    const p=i*4;
    if(Math.max(255-rgba[p],250-rgba[p+1],241-rgba[p+2])<36)continue;
    ink.push(i);const x=i%192,y=Math.floor(i/192);
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(ink.length<18 || right-left<3 || bottom-top<3)return null;
  const scale=14/Math.max(right-left,bottom-top);
  const features=new Float32Array(256);
  for(const i of ink){
    const x=Math.floor((i%192-(right+left)/2)*scale+8);
    const y=Math.floor((Math.floor(i/192)-(bottom+top)/2)*scale+8);
    features[y*16+x]=1;
  }
  return features;
}
function classifySketch(model,input){
  const [w,b,u,c]=model.weights, hidden=b.slice(),scores=c.slice();
  for(let i=0;i<input.length;i++)if(input[i]){
    for(let j=0;j<hidden.length;j++)hidden[j]+=w[i*hidden.length+j];
  }
  for(let j=0;j<hidden.length;j++)if(hidden[j]>0){
    for(let k=0;k<scores.length;k++)scores[k]+=hidden[j]*u[j*scores.length+k];
  }
  const order=Array.from(scores.keys()).sort((a,b)=>scores[b]-scores[a]);
  return {label:model.classes[order[0]],clear:scores[order[0]]-scores[order[1]]>=1.15};
}
function sketchScreen(){
  return `<button class="icon back" id="back-games" aria-label="К меню игр"><svg class="ui-icon" aria-hidden="true"><use href="ui-icons.svg#chevron-left"/></svg></button>
    <h1 class="h1">Скетчбук</h1>
    <div class="sketch-task"><div><small>Задание</small><h2 id="draw-task"></h2></div><button class="btn btn--ghost" id="draw-next">Сменить</button></div>
    <div class="sketch-studio"><div class="sketch-paper"><canvas id="sketch-pad" width="768" height="768" aria-label="Холст для рисования пальцем, стилусом или мышью"></canvas></div>
    <div class="sketch-check"><button class="btn btn--primary" id="draw-check">Проверить сходство</button><p id="draw-result" role="status"></p></div>
    <div class="sketch-tools"><div class="ink-palette" role="group" aria-label="Цвет кисти">${INKS.map(([name,color],i)=>`<button data-ink="${i}" aria-label="${name}" title="${name}" aria-pressed="${i===0}" style="--ink:${color}"></button>`).join('')}</div>
    <div class="sketch-controls"><label>Кисть <select id="pen-size"><option value="5">Тонкая</option><option value="10" selected>Средняя</option><option value="22">Широкая</option></select></label><button id="eraser" aria-pressed="false">Ластик</button></div>
    <div class="sketch-controls"><button id="ink-undo" disabled>Отменить</button><button id="ink-redo" disabled>Вернуть</button><button id="ink-clear" disabled>Очистить</button></div></div></div>

    <div class="sketch-footer"><span id="ink-status" role="status">Открываем рисунок…</span><button class="btn btn--ghost" id="ink-export">Скачать PNG</button></div>
    <details class="sketch-info"><summary>Как работает проверка</summary><p>Модель ищет знакомые контуры восьми предметов. Подсказка поможет добавить детали. Рисунок обрабатывается на этом устройстве.</p><p>Для обучения использованы рисунки Google <a href="https://quickdraw.withgoogle.com/data" target="_blank" rel="noopener">Quick, Draw!</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p></details>`;
}
function paintInk(ctx,stroke,start=0){
  const {points,width,color}=stroke;
  ctx.lineWidth=width;ctx.fillStyle=ctx.strokeStyle=color;ctx.lineCap=ctx.lineJoin='round';
  if(start===0){
    ctx.beginPath();ctx.arc(points[0],points[1],width/2,0,2*Math.PI);ctx.fill();
    start=2;
  }
  if(start>=points.length)return;
  ctx.beginPath();ctx.moveTo(points[start-2],points[start-1]);
  for(let i=start;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  ctx.stroke();
}
async function bindSketch(){
  const el=id=>document.getElementById(id),canvas=el('sketch-pad'),ctx=canvas.getContext('2d',{alpha:false});
  const owner=guestReturnState?'guest':'user:'+S.owner,taskKey='skillup.sketch-task.'+owner;
  const base=document.createElement('canvas');base.width=base.height=SKETCH_SIZE;
  const baseCtx=base.getContext('2d',{alpha:false});
  function paper(c){c.fillStyle=PAPER;c.fillRect(0,0,SKETCH_SIZE,SKETCH_SIZE);}
  paper(baseCtx);paper(ctx);
  const recent=[],redo=[];
  let active=null,pointer=null,rect,drawn=0,frame=0,closed=false,ready=false,db=null;
  let ink=0,eraser=false,archived=false,pending=0,writeFailed=false,task=0,revision=0;
  try{const id=Number(localStorage.getItem(taskKey));if(DRAW_TASKS[id])task=id;}catch{}
  const taskTitle=()=>{el('draw-task').textContent='Нарисуй '+DRAW_TASKS[task][1];};
  taskTitle();
  function invalidate(){revision++;el('draw-result').textContent='';}
  function controls(){
    el('ink-undo').disabled=!recent.length;el('ink-redo').disabled=!redo.length;
    el('ink-clear').disabled=!archived&&!recent.length;
  }
  function status(){
    if(closed)return;
    el('ink-status').textContent=writeFailed?'Сохранение недоступно. Скачай PNG.':pending?'Сохранение…':'Сохраняется на этом устройстве';
  }
  function persist(action){
    if(!db)return;
    pending++;status();
    sketchWrite(db,action).catch(()=>{writeFailed=true;}).finally(()=>{pending--;status();});
  }
  function remember(stroke){
    recent.push(stroke);
    if(recent.length>24){paintInk(baseCtx,recent.shift());archived=true;}
  }
  function repaint(){ctx.drawImage(base,0,0);for(const stroke of recent)paintInk(ctx,stroke);controls();}
  function flush(){
    if(frame)cancelAnimationFrame(frame);frame=0;
    if(active && active.points.length>drawn){paintInk(ctx,active,drawn);drawn=active.points.length;}
  }
  function finish(){
    if(!active)return;
    flush();
    const stroke=active;active=null;pointer=null;
    stroke.points=Int16Array.from(stroke.points);
    remember(stroke);redo.length=0;persist(store=>store.put(stroke));controls();
  }
  function sample(event){
    const x=Math.round((event.clientX-rect.left)*SKETCH_SIZE/rect.width);
    const y=Math.round((event.clientY-rect.top)*SKETCH_SIZE/rect.height);
    const points=active.points;
    if(points.length && points.at(-2)===x && points.at(-1)===y)return;
    points.push(x,y);
  }
  // Keep the drawing gesture out of the browser's tap and long-press recognizers.
  canvas.addEventListener('touchstart',event=>event.preventDefault(),{passive:false});
  canvas.onpointerdown=e=>{
    if(!ready||active||e.button!==0)return;
    invalidate();rect=canvas.getBoundingClientRect();pointer=e.pointerId;
    active={owner,id:Date.now().toString(36)+'-'+crypto.randomUUID(),width:Number(el('pen-size').value)*(eraser?2:1),color:eraser?PAPER:INKS[ink][1],points:[]};
    drawn=0;canvas.setPointerCapture(pointer);sample(e);flush();
  };
  canvas.onpointermove=e=>{
    if(!active || pointer!==e.pointerId)return;
    for(const point of e.getCoalescedEvents?.() || [])sample(point);
    sample(e);
    if(!frame)frame=requestAnimationFrame(flush);
  };
  canvas.onpointerup=e=>{if(e.pointerId===pointer){sample(e);finish();}};
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===pointer)finish();};
  function visibility(){if(document.hidden)finish();}
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',finish);
  closeSketch=()=>{
    finish();closed=true;
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',finish);
    closeSketch=null;
  };
  function palette(){
    document.querySelectorAll('[data-ink]').forEach(b=>b.setAttribute('aria-pressed',String(!eraser && Number(b.dataset.ink)===ink)));
    el('eraser').setAttribute('aria-pressed',String(eraser));
  }
  document.querySelectorAll('[data-ink]').forEach(b=>b.onclick=()=>{ink=Number(b.dataset.ink);eraser=false;palette();});
  el('eraser').onclick=()=>{eraser=!eraser;palette();};
  el('ink-undo').onclick=()=>{finish();const last=recent.pop();if(!last)return;redo.push(last);persist(store=>store.delete([owner,last.id]));invalidate();repaint();};
  el('ink-redo').onclick=()=>{finish();const last=redo.pop();if(!last)return;remember(last);paintInk(ctx,last);persist(store=>store.put(last));invalidate();controls();};
  el('ink-clear').onclick=()=>{
    if(!confirm('Очистить весь рисунок?'))return;
    finish();archived=false;recent.length=redo.length=0;paper(baseCtx);invalidate();repaint();
    persist(store=>store.delete(sketchRange(owner)));
  };
  el('ink-export').onclick=()=>{if(!ready)return;finish();canvas.toBlob(blob=>{
    if(!blob || closed)return;
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='SkillUp-скетч.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  },'image/png');};
  el('draw-next').onclick=()=>{task=(task+1+Math.floor(Math.random()*(DRAW_TASKS.length-1)))%DRAW_TASKS.length;
    try{localStorage.setItem(taskKey,String(task));}catch{}invalidate();taskTitle();
  };
  el('draw-check').onclick=async()=>{
    if(!ready)return;
    finish();const stamp=revision,input=sketchFeatures(canvas),out=el('draw-result');
    if(!input){out.textContent='Добавь несколько штрихов и проверь ещё раз.';return;}
    out.textContent='Проверяем…';
    try{
      const answer=classifySketch(await getSketchModel(),input);
      if(closed||stamp!==revision)return;
      const [id,name,hint]=DRAW_TASKS[task],other=DRAW_TASKS.find(t=>t[0]===answer.label);
      out.textContent=answer.clear && answer.label===id?'Похоже на '+name+'!':
        (answer.clear && other?'Пока больше похоже на '+other[1]+'. ':'Пока трудно распознать рисунок. ')+hint;
    }catch{if(!closed && stamp===revision)out.textContent='Модель ещё не загрузилась. Открой скетчбук при подключении к сети.';}
  };
  try{
    db=await sketchDB();if(closed)return;
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('ink'),req=tx.objectStore('ink').openCursor(sketchRange(owner));
      req.onsuccess=()=>{const cursor=req.result;if(cursor&&!closed){remember(cursor.value);cursor.continue();}};
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    });
  }catch{writeFailed=true;}
  if(!closed){repaint();ready=true;canvas.dataset.ready='true';status();}
}
