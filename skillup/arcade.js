/* Раунды сохраняются вместе с локальным состоянием аккаунта. */
const EXTRA_GAMES = {
  circuit: {title:'Энергосеть', intro:'Поворачивайте узлы на четверть оборота. Подайте ток от станции ко всем 16 узлам.', create:newCircuit, panel:circuitPanel},
  cipher: {title:'Шифровальщик', intro:'Каждую букву сдвинули по алфавиту на одинаковое число позиций. Восстановите сообщение.', create:newCipher, panel:cipherPanel},
  cargo: {title:'Грузовой отсек', intro:'Подберите самый ценный груз, который поместится на борту. Каждый контейнер можно взять один раз.', create:newCargo, panel:cargoPanel},
  lock: {title:'Кодовый замок', intro:'Подберите три разные цифры от 1 до 6. После каждого хода замок подскажет, сколько цифр вы нашли.', create:newLock, panel:lockPanel},
};
const directions=['север','восток','юг','запад'];
function neighbor(i,dir){
  if(dir===0)return i>=4?i-4:-1;
  if(dir===1)return i%4!==3?i+1:-1;
  if(dir===2)return i<12?i+4:-1;
  return i%4!==0?i-1:-1;
}
function rotateWire(mask){return ((mask<<1)&15)|(mask>>3);}
function poweredNodes(tiles){
  const found=new Set([5]), queue=[5];
  for(const i of queue) for(let d=0;d<4;d++){
    const j=neighbor(i,d);
    if(j<0 || found.has(j) || !(tiles[i] & (1<<d)) || !(tiles[j] & (1<<((d+2)%4))))continue;
    found.add(j);queue.push(j);
  }
  return found;
}
function newCircuit(){
  const tiles=Array(16).fill(0), seen=new Set([5]);
  function visit(i){
    for(const d of shuffledIndices(4)){
      const j=neighbor(i,d);
      if(j<0 || seen.has(j))continue;
      tiles[i]|=1<<d;tiles[j]|=1<<((d+2)%4);
      seen.add(j);visit(j);
    }
  }
  visit(5);
  for(let i=0;i<16;i++){
    const turns=Math.floor(Math.random()*4);
    for(let n=0;n<turns;n++) tiles[i]=rotateWire(tiles[i]);
  }
  if(poweredNodes(tiles).size===16){
    const leaf=tiles.findIndex(mask=>[1,2,4,8].includes(mask));
    tiles[leaf]=rotateWire(tiles[leaf]);
  }
  return {tiles,turns:0};
}
function circuitPanel(r){
  const live=poweredNodes(r.tiles), won=live.size===16;
  const lines=['M24 24V0','M24 24H48','M24 24V48','M24 24H0'];
  const cells=r.tiles.map((mask,i)=>{
    const exits=directions.filter((_,d)=>mask&(1<<d));
    const label=(i===5?'Станция':'Узел')+' '+(Math.floor(i/4)+1)+', '+(i%4+1)+'. '+(live.has(i)?'Под током':'Отключён')+'. '+exits.join(', ');
    return `<button class="wire ${live.has(i)?'lit':''}" data-wire="${i}" aria-label="${label}" ${won?'disabled':''}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${lines.filter((_,d)=>mask&(1<<d)).join(' ')}"/>${i===5?'<rect x="17" y="17" width="14" height="14" rx="3"/>':'<circle cx="24" cy="24" r="5"/>'}</svg></button>`;
  }).join('');
  return `<div class="circuit-meter"><span>Узлы под током</span><strong>${live.size} / 16</strong></div><div class="power-track" aria-hidden="true"><i style="width:${live.size/16*100}%"></i></div><div class="wire-grid">${cells}</div><p role="status">${won?'Все узлы получают питание!':'Квадратом отмечена станция. Светлая линия показывает, докуда дошёл ток.'} Ходов: ${r.turns}.</p>${won?nextRound('Новая сеть'):''}`;
}
const cipherAlphabet='АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const transmissions=[
  ['ОРБИТА','Путь спутника вокруг планеты'],['ИМПУЛЬС','Короткий сигнал'],['СПЕКТР','Полоса цветов после призмы'],
  ['КРИСТАЛЛ','Твёрдое тело с упорядоченной решёткой'],['СПУТНИК','Он вращается вокруг планеты'],['КВАНТ','Порция энергии'],
  ['РАДИУС','Отрезок от центра до окружности'],['ВЕКТОР','У него есть длина и направление'],['ЧАСТОТА','Число колебаний в секунду'],
];
function newCipher(){return {id:shuffledIndices(transmissions.length)[0],shift:2+Math.floor(Math.random()*9),status:''};}
function cipherPanel(r){
  const [word,hint]=transmissions[r.id];
  const shifted=Array.from(word,c=>cipherAlphabet[(cipherAlphabet.indexOf(c)+r.shift)%32]).join('');
  return `<div class="puzzle-readout"><small>Перехват · сдвиг +${r.shift}</small><strong>${shifted}</strong></div><p>${hint}. Отсчитайте ${r.shift} букв назад по кругу.</p><details class="puzzle-hint"><summary>Алфавит без Ё</summary><p>${cipherAlphabet.split('').join(' ')}</p></details>${r.status==='won'?'<p role="status">Сообщение прочитано: '+word+'.</p>'+nextRound('Следующее сообщение'):`<form id="cipher-form" class="puzzle-form"><label for="cipher-input">Расшифровка</label><input id="cipher-input" class="ans-input" required maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn btn--primary">Проверить</button></form><p role="status">${r.status==='wrong'?'Пока не совпало. Проверьте направление сдвига.':''}</p>`}`;
}
const cargoNames=['Оптика','Датчики','Образцы','Топливо','Стекло','Сплав'];
function cargoTotals(r,mask){
  let weight=0,value=0;
  r.items.forEach((item,i)=>{if(mask&(1<<i)){weight+=item.weight;value+=item.value;}});
  return {weight,value};
}
function bestCargo(r){
  let best=0;
  for(let mask=1;mask<(1<<r.items.length);mask++){
    const {weight,value}=cargoTotals(r,mask);
    if(weight<=r.capacity && value>best)best=value;
  }
  return best;
}
function newCargo(){
  return {capacity:16+Math.floor(Math.random()*5),items:cargoNames.map(()=>({weight:3+Math.floor(Math.random()*7),value:7+Math.floor(Math.random()*18)})),mask:0,checked:false};
}
function cargoPanel(r){
  const total=cargoTotals(r,r.mask), best=bestCargo(r), won=r.checked && total.weight<=r.capacity && total.value===best;
  const items=r.items.map((v,i)=>`<button class="cargo-item" data-cargo="${i}" aria-pressed="${!!(r.mask&(1<<i))}" ${won?'disabled':''}><b>${cargoNames[i]}</b><span>${v.weight} кг · ${v.value} очк.</span></button>`).join('');
  return `<div class="circuit-meter"><span>Масса груза</span><strong>${total.weight} / ${r.capacity} кг</strong></div><div class="cargo-grid">${items}</div><p>Ценность груза: <b>${total.value}</b></p><p role="status">${total.weight>r.capacity?'Перегруз на '+(total.weight-r.capacity)+' кг. Снимите часть груза.':won?'Лучший груз собран!':r.checked?'Можно набрать ещё '+(best-total.value)+' очк. Попробуйте другой состав.':''}</p>${won?nextRound('Новая погрузка'):'<button class="btn btn--primary" id="cargo-check" '+(!r.mask || total.weight>r.capacity?'disabled':'')+'>Отправить груз</button>'}`;
}
function newLock(){return {code:shuffledIndices(6).slice(0,3).map(i=>i+1).join(''),guesses:[]};}
function lockScore(code,guess){
  const exact=Array.from(guess).filter((c,i)=>c===code[i]).length;
  return [exact,Array.from(guess).filter(c=>code.includes(c)).length-exact];
}
function lockPanel(r){
  const won=r.guesses.includes(r.code);
  const rows=r.guesses.map(g=>{const [exact,misplaced]=lockScore(r.code,g);return `<li><b>${g}</b><span>На месте: ${exact} · На другой позиции: ${misplaced}</span></li>`;}).join('');
  return `<div class="puzzle-readout"><small>Трёхзначный код</small><strong>${won?r.code:'• • •'}</strong></div>${rows?'<ol class="lock-log">'+rows+'</ol>':''}${won?'<p role="status">Замок открыт. Ходов: '+r.guesses.length+'.</p>'+nextRound('Новый код'):'<form id="lock-form" class="puzzle-form"><label for="lock-input">Три разные цифры от 1 до 6</label><input id="lock-input" class="ans-input" inputmode="numeric" pattern="[1-6]{3}" maxlength="3" required autocomplete="off"><button class="btn btn--primary">Проверить код</button><span id="lock-error" role="status"></span></form>'}`;
}
function nextRound(label){return '<button class="btn btn--primary" id="puzzle-new">'+label+'</button>';}
function extraGameScreen(){
  const g=EXTRA_GAMES[screen];
  return gameBack()+'<h1 class="h1">'+g.title+'</h1><p class="lead">'+g.intro+'</p><section class="game-panel">'+g.panel(S.arcade[screen])+'</section>';
}
function bindExtraGames(on){
  const refresh=(sel)=>{save(false);render();if(sel)document.querySelector(sel)?.focus({preventScroll:true});};
  for(const [id,g] of Object.entries(EXTRA_GAMES))on('#to-'+id,'click',()=>{
    S.arcade??={};S.arcade[id]??=g.create();screen=id;refresh();
  });
  if(!Object.hasOwn(EXTRA_GAMES,screen))return;
  const r=S.arcade[screen];
  on('#puzzle-new','click',()=>{S.arcade[screen]=EXTRA_GAMES[screen].create();refresh();});
  document.querySelectorAll('[data-wire]').forEach(b=>b.onclick=()=>{
    const i=Number(b.dataset.wire);r.tiles[i]=rotateWire(r.tiles[i]);r.turns++;
    refresh(poweredNodes(r.tiles).size===16?'#puzzle-new':'[data-wire="'+i+'"]');
  });
  on('#cipher-form','submit',e=>{e.preventDefault();const guess=document.querySelector('#cipher-input').value.trim().toUpperCase().replace(/Ё/g,'Е');r.status=guess===transmissions[r.id][0]?'won':'wrong';refresh(r.status==='won'?'#puzzle-new':'#cipher-input');});
  document.querySelectorAll('[data-cargo]').forEach(b=>b.onclick=()=>{r.mask^=1<<Number(b.dataset.cargo);r.checked=false;refresh('[data-cargo="'+b.dataset.cargo+'"]');});
  on('#cargo-check','click',()=>{r.checked=true;refresh(cargoTotals(r,r.mask).value===bestCargo(r)?'#puzzle-new':'#cargo-check');});
  on('#lock-form','submit',e=>{
    e.preventDefault();const field=document.querySelector('#lock-input'),guess=field.value;
    if(!/^[1-6]{3}$/.test(guess) || new Set(guess).size!==3 || r.guesses.includes(guess)){
      document.querySelector('#lock-error').textContent=r.guesses.includes(guess)?'Этот код уже проверяли.':'Введите три разные цифры от 1 до 6.';field.select();return;
    }
    r.guesses.push(guess);refresh(guess===r.code?'#puzzle-new':'#lock-input');
  });
}
