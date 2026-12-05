const COLLECTIONS = {
  basic:{name:'Без рамки',cost:0},
  aurora:{name:'Северное сияние',cost:18,icon:'mountain'},
  solar:{name:'Солнечная корона',cost:45,icon:'crown'},
  prism:{name:'Призма',cost:90,icon:'gem'},
};
const COVERS={orbit:'Орбиты',peaks:'Горы',waves:'Волны'};
let profileDraft=null;
function savedFrame(){return S.collections?.includes(S.profileFrame) && Object.hasOwn(COLLECTIONS,S.profileFrame)?S.profileFrame:'basic';}
function savedTheme(){try{return localStorage.getItem('skillup.theme') || 'violet';}catch{return 'violet';}}
function editProfile(){
  if(!profileDraft){
    profileDraft={state:S,profileCover:Object.hasOwn(COVERS,S.profileCover)?S.profileCover:'orbit',
      profileImages:{...S.profileImages},frame:savedFrame(),theme:savedTheme(),
      goal:S.settings.goal,reminder:S.settings.reminder,sound:S.settings.sound!==false,changes:new Set(),uploads:{},busy:false};
  }
  return profileDraft;
}
function leaveProfile(){
  if(!profileDraft)return;
  profileDraft=null;applyTheme(savedTheme());
}
function profilePhoto(slot,state=S){
  const src=state.profileImages?.[slot];
  return typeof src==='string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src)?src:'';
}
function avatarContent(state){
  const photo=profilePhoto('avatar',state);
  const initial=auth.user?.name?.trim().charAt(0).toUpperCase()||'У';
  return photo?`<img src="${photo}" alt="">`:esc(initial);
}
function profileCost(d){return S.collections?.includes(d.frame)?0:COLLECTIONS[d.frame].cost;}
function coverPicker(d){
  return '<fieldset class="cover-picker"><legend>Обложка</legend>'+Object.entries(COVERS).map(([id,label])=>
    `<label><input type="radio" name="profile-cover" value="${id}" ${!profilePhoto('cover',d) && d.profileCover===id?'checked':''}>${label}</label>`).join('')+'</fieldset>';
}
function collectionSeal(frame){
  const c=COLLECTIONS[frame];
  return c?.icon?`<span class="collection-seal" data-frame="${frame}"><svg class="ui-icon" aria-hidden="true"><use href="ui-icons.svg#${c.icon}"></use></svg>${c.name}</span>`:'';
}
function collectionPicker(d){
  return `<fieldset class="collections"><legend>Коллекции за гемы</legend><p class="muted-note">В набор входят рамка для фото и знак на обложку. Покупка сохраняется в аккаунте. У вас ${S.gems} ${plural(S.gems,'гем','гема','гемов')}.</p><div class="collection-grid">${Object.entries(COLLECTIONS).map(([id,c])=>
    `<label><input type="radio" name="frame" value="${id}" ${id===d.frame?'checked':''}><i class="frame-swatch" data-frame="${id}" aria-hidden="true"></i><span><b>${c.name}</b><small>${!c.cost?'Стандартная':S.collections?.includes(id)?'В коллекции':c.cost+' гемов'}</small></span></label>`).join('')}</div></fieldset>`;
}
function photoControls(slot,title,d){
  return `<div class="photo-controls"><label>${title}<input type="file" data-photo="${slot}" accept="image/jpeg,image/png,image/webp"></label>${profilePhoto(slot,d)?`<button type="button" class="btn btn--quiet" data-remove-photo="${slot}">Удалить ${slot==='avatar'?'фото':'обложку'}</button>`:''}</div>`;
}
async function setProfilePhoto(event){
  const input=event.currentTarget,file=input.files[0],slot=input.dataset.photo,d=editProfile();
  if(!file || d.busy)return;
  const report=t=>{const el=document.querySelector('#photo-status');if(el)el.textContent=t;};
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024){
    report('Выберите JPG, PNG или WebP размером до 12 МБ.');input.value='';return;
  }
  const task=Symbol();d.uploads[slot]=task;updateProfileBar();
  const url=URL.createObjectURL(file);
  try{
    report('Подготовка изображения…');
    const img=new Image();img.src=url;await img.decode();
    if(profileDraft!==d || d.uploads[slot]!==task)return;
    const canvas=document.createElement('canvas'),limit=slot==='avatar'?360:1080;
    const scale=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    d.profileImages[slot]=canvas.toDataURL('image/jpeg',0.82);d.changes.add('images');render();
  }catch{if(profileDraft===d && d.uploads[slot]===task)report('Не удалось открыть изображение. Попробуйте другой файл.');}
  finally{URL.revokeObjectURL(url);if(d.uploads[slot]===task)delete d.uploads[slot];input.value='';if(profileDraft===d)updateProfileBar();}
}
function updateProfileBar(){
  const bar=document.querySelector('.profile-editbar'),d=profileDraft;if(!bar || !d)return;
  const saveButton=bar.querySelector('#profile-save'),cost=profileCost(d),pending=Object.keys(d.uploads).length;
  bar.hidden=!d.changes.size && !pending;
  const shortage=cost>S.gems;
  saveButton.textContent=cost?'Купить за '+cost+' и сохранить':'Сохранить';
  saveButton.disabled=d.busy || !!pending || shortage;
  bar.querySelector('[role=status]').textContent=d.busy?'Сохранение…':pending?'Подготовка фото…':shortage?'Нужно ещё '+(cost-S.gems)+' '+plural(cost-S.gems,'гем','гема','гемов'):'Предпросмотр';
}
async function updateWallet(action){
  if(!isOnline())throw Error('Для изменения баланса подключитесь к интернету.');
  const owner=auth?.token;
  const synced=await syncNow();
  if(!synced.ok)throw Error(synced.error || 'Синхронизация ещё идёт. Повторите покупку.');
  if(!owner || auth?.token!==owner)throw Error('Аккаунт изменился.');
  if(action.purchase_collection && S.collections?.includes(action.purchase_collection))return;
  const snapshot=progressPayload(S,S.syncRevision);
  const request=req('/skillup/progress',{method:'PUT',body:{...snapshot,...action}});
  inFlight=request.then(reply=>{
    if(auth?.token!==owner)throw Error('Аккаунт изменился.');
    if(action.promo_code && !reply.progress?.promoRedeemed)throw Error('Сервер не подтвердил активацию.');
    if(action.purchase_collection && !reply.progress?.collections?.includes(action.purchase_collection))throw Error('Сервер не подтвердил покупку. Обновите страницу.');
    S.collections=reply.progress.collections;
    S.promoRedeemed=!!reply.progress.promoRedeemed;
    S.gems=Math.max(0,reply.progress.gems+S.gems-snapshot.progress.gems);
    S.syncRevision=reply.revision;
    save(false);
    return {ok:true};
  }).catch(cause=>({error:cause.message,cause})).finally(()=>{inFlight=null;});
  const result=await inFlight;
  if(result.cause)throw result.cause;
}
async function saveProfile(){
  const d=profileDraft;if(!d || d.busy || !d.changes.size || Object.keys(d.uploads).length)return;
  d.busy=true;updateProfileBar();
  const nav=document.querySelector('.nav');app.inert=nav.inert=true;
  try{
    if(d.changes.has('reminder') && d.reminder && !S.settings.reminder)d.reminder=await askNotify();
    if(profileCost(d))await updateWallet({purchase_collection:d.frame});
    if(profileDraft!==d || S!==d.state || !loggedIn())return;
    const settings={...S.settings};
    for(const key of ['goal','sound','reminder'])if(d.changes.has(key))settings[key]=d[key];
    const change={settings};
    if(d.changes.has('images'))change.profileImages={...d.profileImages};
    if(d.changes.has('cover'))change.profileCover=d.profileCover;
    if(d.changes.has('frame'))change.profileFrame=d.frame;
    const oldTheme=savedTheme();
    if(d.changes.has('theme'))localStorage.setItem('skillup.theme',d.theme);
    try{localStorage.setItem(KEY,JSON.stringify({...S,...change}));}
    catch(error){if(d.changes.has('theme'))localStorage.setItem('skillup.theme',oldTheme);throw error;}
    Object.assign(S,change);
    save(['goal','sound','reminder'].some(k=>d.changes.has(k)));
    leaveProfile();render();toast('Профиль сохранён','quest');
  }catch(error){
    toast(error.name==='QuotaExceededError'?'Не хватает места для фото. Выберите изображение поменьше.':error.status===409?'Баланс обновился на другом устройстве. Проверьте сумму и повторите покупку.':error.message || 'Не удалось сохранить профиль.');
  }finally{app.inert=nav.inert=false;d.busy=false;updateProfileBar();}
}
function bindProfile(on){
  if(!document.querySelector('.profile-banner'))return;
  const d=editProfile();
  on('#promo-form','submit',async event=>{
    event.preventDefault();
    const form=event.currentTarget,button=form.querySelector('button'),code=form.querySelector('input').value.trim().toUpperCase();
    if(button.disabled || !code)return;
    const nav=document.querySelector('.nav');
    button.disabled=app.inert=nav.inert=true;
    let message;
    try{
      await updateWallet({promo_code:code});message='Начислено 9 999 гемов. Баланс: '+S.gems+'.';
      render();
    }catch(error){message=error.status===409?'Баланс изменился. Повторите активацию.':error.message;}
    finally{
      app.inert=nav.inert=button.disabled=false;
      const status=document.querySelector('#promo-status');
      if(status)status.textContent=message;
    }
  });
  on('.cover-picker','change',e=>{
    if(!Object.hasOwn(COVERS,e.target.value))return;
    delete d.uploads.cover;delete d.profileImages.cover;d.profileCover=e.target.value;
    d.changes.add('cover');d.changes.add('images');render();document.querySelector('input[name="profile-cover"]:checked')?.focus({preventScroll:true});
  });
  on('.collections','change',e=>{
    if(!Object.hasOwn(COLLECTIONS,e.target.value))return;
    d.frame=e.target.value;d.changes.add('frame');
    document.querySelector('.who__ava').dataset.frame=d.frame;document.querySelector('.seal-slot').innerHTML=collectionSeal(d.frame);updateProfileBar();
  });
  on('.theme-picker','change',e=>{d.theme=e.target.value;applyTheme(d.theme);d.changes.add('theme');updateProfileBar();});
  on('#goal','input',e=>{d.goal=Number(e.target.value);document.querySelector('#goalVal').textContent=d.goal;d.changes.add('goal');updateProfileBar();});
  for(const [id,key] of [['sound','sound'],['remind','reminder']])on('#'+id,'change',e=>{d[key]=e.target.checked;d.changes.add(key);updateProfileBar();});
  document.querySelectorAll('[data-photo]').forEach(i=>i.addEventListener('change',setProfilePhoto));
  document.querySelectorAll('[data-remove-photo]').forEach(b=>b.onclick=()=>{
    delete d.uploads[b.dataset.removePhoto];delete d.profileImages[b.dataset.removePhoto];d.changes.add('images');render();
  });
  on('#profile-cancel','click',()=>{leaveProfile();render();toast('Изменения отменены');});
  on('#profile-save','click',saveProfile);updateProfileBar();
}
