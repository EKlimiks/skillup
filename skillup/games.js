/* Оба раунда сохраняются на устройстве вместе с профилем ученика. */
const WORDS = [
  ['атлас','География','Сборник карт под одной обложкой.','Атласом также называют гладкую ткань. В названии сборника ударение падает на первый слог.'],
  ['пульс','Биология','Его можно нащупать на запястье.','При каждом сокращении сердца по артериям распространяется волна давления.'],
  ['рифма','Литература','Созвучие, которое часто встречается в конце стихотворных строк.','«Река» и «облака» рифмуются благодаря совпадению звуков от ударной гласной.'],
  ['штиль','Погода','Моряки так называют почти полное безветрие.','На шкале Бофорта штилю соответствует ноль баллов.'],
  ['исток','География','Место, где начинается река.','Истоком может быть родник, озеро или тающий ледник.'],
  ['устье','География','Здесь река впадает в другой водоём.','Устье легко найти, если следовать по карте вниз по течению.'],
  ['азарт','Язык','Сильное увлечение игрой или состязанием.','Можно «с азартом» спорить или решать задачу. Слово описывает увлечённость процессом.'],
  ['минус','Математика','Знак между уменьшаемым и вычитаемым.','Перед числом этот же знак может обозначать отрицательное значение.'],
  ['радио','Техника','Способ передавать сигналы с помощью электромагнитных волн.','Радиоволнам для распространения не нужен воздух.'],
  ['озеро','География','Вода заполняет естественное углубление на суше.','Из озера может вытекать река. Так, из Байкала вытекает Ангара.'],
  ['диета','Язык','Режим питания человека.','Слово может описывать привычный рацион или питание, подобранное для конкретной цели.'],
  ['кисть','Искусство','Инструмент, которым художник наносит краску.','У плоской кисти широкий ровный край. Ею удобно закрашивать большие участки.'],
  ['зерно','Растения','У пшеницы оно созревает внутри колоса.','Из зерна получают муку. При подходящих условиях из зародыша развивается новое растение.'],
  ['вихрь','Физика','Поток воздуха или воды, который закручивается вокруг оси.','Завихрения можно увидеть за веслом, когда оно движется в воде.'],
  ['тембр','Музыка','Помогает отличить скрипку от флейты, даже когда они берут одну ноту.','На тембр влияют обертоны и то, как звук начинается и затихает.'],
  ['орган','Музыка','Большой клавишный инструмент с трубами.','В духовом органе звук возникает, когда через трубы проходит воздух.'],
  ['масса','Физика','Эту величину измеряют в килограммах.','При перелёте на Луну масса тела сохраняется, а сила тяжести уменьшается.'],
  ['число','Математика','Ответ на вопрос «сколько?», который можно записать цифрами.','Одно число можно записать по-разному. Например, 12 и XII обозначают одно и то же.'],
  ['песок','Геология','Сыпучий материал из мелких минеральных зёрен.','Зёрна образуются, в частности, при разрушении горных пород.'],
  ['театр','Искусство','Здесь актёры играют спектакль перед зрителями.','Словом «театр» называют и вид искусства, и труппу, и здание.'],
];
const HINT_COST = 4;
function wordMarks(target, guess) {
  const rest = [...target];
  const marks = [...guess].map((c,i) => {
    if (c !== rest[i]) return 'absent';
    rest[i] = null;
    return 'exact';
  });
  [...guess].forEach((c,i) => {
    if (marks[i] === 'exact') return;
    const pos = rest.indexOf(c);
    if (pos >= 0) { marks[i] = 'near'; rest[pos] = null; }
  });
  return marks;
}
function beginWord() {
  const bag = S.arcade?.bag?.length ? S.arcade.bag : shuffledIndices(WORDS.length);
  if (bag.length === WORDS.length && bag.at(-1) === S.arcade?.word?.id) bag.reverse();
  S.arcade ??= {};
  S.arcade.word = { id: bag.pop(), guesses: [], hint: null };
  S.arcade.bag = bag;
  save(false);
}
function wordScreen() {
  const round = S.arcade.word;
  const [word,topic,clue,fact] = WORDS[round.id];
  const won = round.guesses.includes(word);
  const over = won || round.guesses.length >= 6;
  const marks = {exact:'на месте',near:'есть в другом месте',absent:'лишняя'};
  const board = Array.from({length:6},(_,i) => {
    const guess = round.guesses[i];
    const colors = guess ? wordMarks(word,guess) : [];
    return '<div class="word-row">'+Array.from({length:5},(_,j) => {
      const c = guess?.[j] || '';
      const state = colors[j];
      return '<span class="letter '+(state || '')+'" aria-label="'+(state ? c+' — '+marks[state] : 'пусто')+'">'+c+(state ? '<small aria-hidden="true">'+({exact:'✓',near:'↔',absent:'·'}[state])+'</small>' : '')+'</span>';
    }).join('')+'</div>';
  }).join('');
  return gameBack()+'<h1 class="h1">Пять букв</h1><p class="lead">'+topic+' · '+clue+'</p><div class="word-board">'+board+'</div>'+
    (over ? '<section class="card card--pad"><h2>'+(won?'Угадано! ':'Загаданное слово — ')+word+'</h2><p>'+fact+'</p><button class="btn btn--primary" id="word-new">Ещё слово</button></section>' :
    '<p class="muted-note">✓ На месте · ↔ На другой позиции · · Лишняя буква</p><form id="word-form"><label class="field-label" for="word-input">Попытка '+(round.guesses.length+1)+' из 6</label><input id="word-input" class="ans-input" autocomplete="off" spellcheck="false" maxlength="5" required pattern="[А-Яа-яЁё]{5}" aria-describedby="word-error" title="Пять русских букв"><span id="word-error" role="status"></span><button class="btn btn--primary">Проверить слово</button></form>'+
    (round.hint !== null ? '<p class="card card--pad">Буква № '+(round.hint+1)+' — <b>'+word[round.hint].toUpperCase()+'</b></p>' :
    '<button class="btn btn--ghost" id="word-hint" '+(S.gems<HINT_COST?'disabled':'')+'>Открыть букву · '+HINT_COST+' ◆</button>')+
    '<p class="muted-note">У вас '+S.gems+' ◆. Гемы зарабатываются в уроках. Можно играть без подсказки.</p>');
}
function gameBack(){
  return `<div class="game-toolbar"><button class="icon back" id="back-games" aria-label="К меню игр"><svg class="ui-icon" aria-hidden="true"><use href="ui-icons.svg#chevron-left"></use></svg></button>
    <button class="btn btn--ghost" id="restart-game"><svg class="ui-icon" aria-hidden="true"><use href="ui-icons.svg#repeat"></use></svg>Начать заново</button></div>`;
}
function restartGame(){
  const starters={word:beginWord,math:newMath,pairs:startPairs,series:startSeries,bits:newLogicRound,algorithm:newLogicRound};
  if(Object.hasOwn(starters,screen))starters[screen](screen);
  else {
    const previous=S.arcade[screen];
    const next=EXTRA_GAMES[screen].create();
    if(screen==='mosaic')next.scene=previous.scene||0;
    S.arcade[screen]=next;save(false);
  }
  render();
  document.querySelector('#restart-game')?.focus({preventScroll:true});
  toast('Новый раунд');
}
function newMath() {
  const pick=(min,max)=>min+Math.floor(Math.random()*(max-min+1));
  const a=pick(17,43), b=pick(2,7)*40, c=pick(12,28), d=pick(12,28), e=pick(11,24);
  const tasks=[
    {question:`${a} × 19`,answer:a*19,tip:`Умножьте ${a} на 20 и вычтите ${a}.`},
    {question:`15% от ${b}`,answer:b*15/100,tip:`10% — это ${b/10}, ещё 5% — ${b/20}. Сложите их.`},
    {question:`(${c+9}² − ${c}²) ÷ 9`,answer:2*c+9,tip:`Разность квадратов равна (${c+9} − ${c}) × (${c+9} + ${c}). Девятка сокращается.`},
    {question:`${d} × 7 + ${d} × 3`,answer:d*10,tip:`Вынесите общий множитель: ${d} × (7 + 3).`},
    {question:`⅜ от ${8*e}`,answer:3*e,tip:`Разделите ${8*e} на 8 и умножьте ${e} на 3.`},
  ];
  S.arcade ??= {};
  S.arcade.math = {tasks:shuffledIndices(tasks.length).map(i=>tasks[i]), answers:[], index:0};
  save(false);
}
function mathScreen() {
  const {tasks,answers,index} = S.arcade.math;
  const t=tasks[index];
  const heading=gameBack()+'<h1 class="h1">Счёт в уме</h1>';
  if (!t) return heading+'<div class="card card--pad"><h2>Верно '+answers.filter((n,i)=>n===tasks[i].answer).length+' из 5</h2><button class="btn btn--primary" id="math-new">Ещё пять примеров</button></div>';
  const graded=answers.length>index;
  return heading+'<p class="lead">Пример '+(index+1)+' из 5</p><div class="card card--pad"><h2>'+esc(t.question)+' = ?</h2>'+
    (graded ? '<p role="status">'+(answers[index]===t.answer?'Верно.':'Ваш ответ — '+answers[index]+'.')+' '+esc(t.question)+' = '+t.answer+'</p>'+(t.tip?'<p>'+esc(t.tip)+'</p>':'')+'<button class="btn btn--primary" id="math-next">'+(index===4?'Посмотреть результат':'Дальше')+'</button>' :
    '<form id="math-form"><label for="math-input">Ваш ответ</label><input class="ans-input" id="math-input" inputmode="numeric" pattern="[0-9]{1,3}" required maxlength="3"><button class="btn btn--primary">Проверить</button></form>')+'</div>';
}
function bindGames(on) {
  const restart=document.querySelector('#restart-game');
  if(restart){
    restart.hidden=!!document.querySelector('#puzzle-new,#'+screen+'-new');
    restart.addEventListener('click',restartGame);
  }
  on('#to-word','click',()=>{ if(!S.arcade?.word) beginWord(); screen='word';render(); });
  on('#to-math','click',()=>{ const r=S.arcade?.math; if(!r || (!r.answers.length && !r.tasks[0].tip)) newMath(); screen='math';render(); });
  on('#word-new','click',()=>{beginWord();render();});
  on('#math-new','click',()=>{newMath();render();});
  on('#word-input','input',e=>{ e.target.removeAttribute('aria-invalid'); document.querySelector('#word-error').textContent=''; });
  on('#word-form','submit',e=>{
    e.preventDefault();
    const input=document.querySelector('#word-input');
    const guess=input.value.trim().toLowerCase().replace(/ё/g,'е');
    const r=S.arcade.word;
    if(!/^[а-я]{5}$/.test(guess) || r.guesses.length>=6 || r.guesses.includes(WORDS[r.id][0])) return;
    const message = r.guesses.includes(guess) ? 'Вы уже пробовали это слово.' :
      !GUESS_WORDS.has(guess) && !WORDS.some(([word])=>word===guess) ? 'Такого слова нет в словаре игры. Попробуйте другое.' : '';
    if (message) {
      document.querySelector('#word-error').textContent=message;
      input.setAttribute('aria-invalid','true'); input.focus(); input.select(); return;
    }
    r.guesses.push(guess); save(false); render(); document.querySelector('#word-input, #word-new')?.focus();
  });
  on('#word-hint','click',()=>{
    const r=S.arcade.word, word=WORDS[r.id][0];
    if(r.hint!==null || S.gems<HINT_COST || r.guesses.length>=6 || r.guesses.includes(word)) return;
    const hidden=[...word].map((_,i)=>i).filter(i=>!r.guesses.some(g=>g[i]===word[i]));
    r.hint=hidden[0];
    if(r.hint===undefined){r.hint=null;toast('Вы уже нашли место для каждой буквы');return;}
    addGems(-HINT_COST);save();render();
  });
  on('#math-form','submit',e=>{
    e.preventDefault(); const r=S.arcade.math;
    if(r.answers.length!==r.index) return;
    r.answers.push(Number(document.querySelector('#math-input').value));save(false);render();document.querySelector('#math-next')?.focus();
  });
  on('#math-next','click',()=>{S.arcade.math.index++;save(false);render();document.querySelector('#math-input, #math-new')?.focus();});
}
const ELEMENT_PAIRS = [
  ['Кислород', 'O'], ['Золото', 'Au'], ['Железо', 'Fe'], ['Серебро', 'Ag'],
  ['Медь', 'Cu'], ['Водород', 'H'], ['Азот', 'N'], ['Углерод', 'C'],
  ['Гелий', 'He'], ['Кальций', 'Ca'], ['Натрий', 'Na'], ['Калий', 'K'],
];

function startPairs() {
  const elements = shuffledIndices(ELEMENT_PAIRS.length).slice(0, 6);
  const deck = elements.flatMap(id => [id * 2, id * 2 + 1]);
  S.arcade ??= {};
  S.arcade.pairs = { deck: shuffledIndices(deck.length).map(i => deck[i]), open: [], matched: [], moves: 0 };
  save(false);
}

function pairsScreen() {
  const r = S.arcade.pairs;
  const cards = r.deck.map((tile, i) => {
    const id = Math.floor(tile / 2);
    const matched = r.matched.includes(id);
    const visible = matched || r.open.includes(i);
    const label = visible ? ELEMENT_PAIRS[id][tile % 2] : '№ ' + (i + 1);
    return '<button class="pair-tile '+(matched ? 'matched' : visible ? 'flipped' : '')+'" data-pair="'+i+'" '+(visible || r.open.length === 2 ? 'disabled' : '')+'>'+label+'</button>';
  }).join('');
  return gameBack()+'<h1 class="h1">Химические пары</h1><p class="lead">Открывайте по две карточки. Найдите каждому элементу его символ.</p><div class="game-panel"><p>Пар: '+r.matched.length+' / '+r.deck.length/2+' · Ходов: '+r.moves+'</p><div class="pair-grid">'+cards+'</div>'+
    (r.open.length === 2 ? '<p role="status">Эти карточки из разных пар.</p><button id="pairs-hide" class="btn btn--ghost">Закрыть карточки</button>' : '')+
    (r.matched.length === r.deck.length/2 ? '<p role="status">Все пары найдены.</p><button id="pairs-new" class="btn btn--primary">Новый расклад</button>' : '')+'</div>';
}

function startSeries() {
  const tasks = shuffledIndices(5).map(kind => {
    const a = 2 + Math.floor(Math.random()*7);
    const step = 2 + Math.floor(Math.random()*4);
    let seq = [a+step+1], rule;

    for (let i=1; i<=5; i++) {
      const prev=seq[i-1];
      seq.push([prev+i*step, prev*2-step, prev+(i%2?step:-1), prev+(i%2?2:step+2), prev+(seq[i-2]||step)][kind]);
    }
    rule=['Каждая прибавка на '+step+' больше предыдущей', 'Удваиваем число и вычитаем '+step, 'Чередуем +'+step+' и −1', 'Чередуем +2 и +'+(step+2), 'Начиная с третьего числа, складываем два предыдущих'][kind];
    const answer=seq.pop();
    const options=[answer,answer+1,answer+step];
    return {seq,answer,rule,options:shuffledIndices(3).map(i=>options[i])};
  });
  S.arcade ??= {};
  S.arcade.series={tasks, index:0, answers:[]};
  save(false);
}

function seriesScreen() {
  const r=S.arcade.series, task=r.tasks[r.index];
  const heading=gameBack()+'<h1 class="h1">Продолжи ряд</h1>';
  if (!task) return heading+'<section class="game-panel"><h2>Верно '+r.answers.filter((n,i)=>n===r.tasks[i].answer).length+' из 5</h2><button class="btn btn--primary" id="series-new">Ещё пять рядов</button></section>';
  const graded=r.answers.length>r.index;
  return heading+'<p class="lead">Какое число будет следующим? Ряд '+(r.index+1)+' из 5.</p><section class="game-panel"><h2 class="sequence">'+task.seq.join(' · ')+' · ?</h2>'+
    (graded ? '<p role="status">'+(r.answers[r.index]===task.answer?'Верно. ':'Ответ: '+task.answer+'. ')+task.rule+'.</p><button class="btn btn--primary" id="series-next">'+(r.index===4?'Результат':'Дальше')+'</button>' :
    '<div class="series-options">'+task.options.map(n=>'<button class="btn btn--ghost" data-series="'+n+'">'+n+'</button>').join('')+'</div>')+'</section>';
}

function bindPuzzleGames(on) {
  function launch(key, start) {
    if (!S.arcade?.[key]) start();
    screen=key; render();
  }
  on('#to-pairs','click',()=>launch('pairs',startPairs));
  on('#to-series','click',()=>launch('series',startSeries));
  on('#pairs-new','click',()=>{startPairs();render();});
  on('#series-new','click',()=>{startSeries();render();});
  on('#pairs-hide','click',()=>{S.arcade.pairs.open=[];save(false);render();});
  document.querySelectorAll('[data-pair]').forEach(button=>button.addEventListener('click',()=>{
    const r=S.arcade.pairs, i=Number(button.dataset.pair), id=Math.floor(r.deck[i]/2);
    if (r.open.length===2 || r.open.includes(i) || r.matched.includes(id)) return;
    r.open.push(i);
    if (r.open.length===2) {
      r.moves++;
      if (Math.floor(r.deck[r.open[0]]/2)===id) {r.matched.push(id); r.open=[];}
    }
    save(false);render();
  }));
  document.querySelectorAll('[data-series]').forEach(button=>button.addEventListener('click',()=>{
    const r=S.arcade.series;
    if (r.answers.length!==r.index) return;
    r.answers.push(Number(button.dataset.series));save(false);render();
    document.querySelector('#series-next')?.focus();
  }));
  on('#series-next','click',()=>{S.arcade.series.index++;save(false);render();});
}
const OPERATIONS = [
  {name:'Прибавить 3',run:n=>n+3}, {name:'Удвоить',run:n=>2*n},
  {name:'Вычесть 1',run:n=>n-1}, {name:'Прибавить 5',run:n=>n+5},
  {name:'Утроить',run:n=>3*n},
];
function newLogicRound(key) {
  S.arcade ??= {};
  if (key==='bits') {
    S.arcade.bits={target:32+Math.floor(Math.random()*223),width:8,value:0,checked:false};
  } else {
    const start=3+Math.floor(Math.random()*8);
    const ops=[1,0,2];
    // Один множитель и два разных слагаемых дают зависимость от порядка.
    ops[0]=Math.random()<0.5?1:4;
    ops[1]=Math.random()<0.5?0:3;
    const order=shuffledIndices(3).map(i=>ops[i]);
    const goal=order.reduce((n,id)=>OPERATIONS[id].run(n),start);
    S.arcade.algorithm={start,goal,choices:shuffledIndices(OPERATIONS.length),picked:[],checked:false};
  }
  save(false);
}
function bitsScreen(){
  const r=S.arcade.bits, won=r.checked && r.value===r.target;
  const bits=r.width===8?[128,64,32,16,8,4,2,1]:[8,4,2,1];
  return gameBack()+'<h1 class="h1">Двоичный пульт</h1><p class="lead">Соберите число '+r.target+'. Каждый включённый разряд добавляет свой вес.</p><section class="game-panel"><div class="bit-grid">'+bits.map(bit=>{
    const on=!!(r.value & bit);
    return '<button class="bit-switch" data-bit="'+bit+'" aria-pressed="'+on+'" aria-label="Вес '+bit+'" '+(won?'disabled':'')+'><small>Вес '+bit+'</small><b>'+Number(on)+'</b></button>';
  }).join('')+'</div><p class="trace" aria-live="polite">'+(bits.filter(bit=>bit&r.value).join(' + ')||'0')+' = '+r.value+'</p>'+
    (r.checked?'<p role="status">'+(won?'Верно. '+r.value.toString(2).padStart(bits.length,'0')+'₂ = '+r.target+'₁₀.':'Пока получилось '+r.value+'. До цели '+(r.target-r.value>0?'не хватает '+(r.target-r.value):'нужно убрать '+(r.value-r.target))+'.')+'</p>':'')+
    '<button class="btn btn--primary" id="'+(won?'bits-new':'bits-check')+'">'+(won?'Следующее число':'Проверить')+'</button></section>';
}
function algorithmScreen(){
  const r=S.arcade.algorithm, trace=[r.start];
  for(const id of r.picked) trace.push(OPERATIONS[id].run(trace.at(-1)));
  const won=r.checked && trace.at(-1)===r.goal;
  return gameBack()+'<h1 class="h1">Собери алгоритм</h1><p class="lead">На входе '+r.start+'. Выберите три разные команды в таком порядке, чтобы получить '+r.goal+'.</p><section class="game-panel"><div class="command-list">'+r.choices.map(id=>
    '<button class="btn btn--ghost" data-operation="'+id+'" '+(r.picked.length>=3 || r.picked.includes(id)?'disabled':'')+'>'+OPERATIONS[id].name+'</button>').join('')+'</div><ol class="operation-list">'+r.picked.map((id,i)=>'<li>'+OPERATIONS[id].name+' <b>'+trace[i]+' → '+trace[i+1]+'</b></li>').join('')+'</ol>'+
    (r.checked?'<p role="status">'+(won?'Цель достигнута. ':'Измените порядок команд. ')+trace.join(' → ')+'</p>':'')+
    (!won && r.picked.length?'<button class="btn btn--ghost" id="algorithm-undo">Убрать последний шаг</button>':'')+
    '<button class="btn btn--primary" id="'+(won?'algorithm-new':'algorithm-check')+'" '+(r.picked.length!==3?'disabled':'')+'>'+(won?'Новая задача':'Проверить алгоритм')+'</button></section>';
}
function bindLogicGames(on){
  for(const key of ['bits','algorithm']){
    on('#to-'+key,'click',()=>{if(!S.arcade?.[key])newLogicRound(key);screen=key;render();});
    on('#'+key+'-new','click',()=>{newLogicRound(key);render();});
    on('#'+key+'-check','click',()=>{S.arcade[key].checked=true;save(false);render();});
  }
  document.querySelectorAll('[data-bit]').forEach(b=>b.onclick=()=>{
    S.arcade.bits.value^=Number(b.dataset.bit);S.arcade.bits.checked=false;save(false);render();
    document.querySelector('[data-bit="'+b.dataset.bit+'"]')?.focus();
  });
  document.querySelectorAll('[data-operation]').forEach(b=>b.onclick=()=>{
    S.arcade.algorithm.picked.push(Number(b.dataset.operation));save(false);render();
  });
  on('#algorithm-undo','click',()=>{S.arcade.algorithm.picked.pop();S.arcade.algorithm.checked=false;save(false);render();});
}
