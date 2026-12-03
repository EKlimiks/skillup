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
    '<p class="muted-note">✓ На месте · ↔ На другой позиции · · Лишняя буква</p><form id="word-form"><label class="field-label" for="word-input">Попытка '+(round.guesses.length+1)+' из 6</label><input id="word-input" class="ans-input" autocomplete="off" spellcheck="false" maxlength="5" required pattern="[А-Яа-яЁё]{5}" title="Пять русских букв"><button class="btn btn--primary">Проверить слово</button></form>'+
    (round.hint !== null ? '<p class="card card--pad">Буква № '+(round.hint+1)+' — <b>'+word[round.hint].toUpperCase()+'</b></p>' :
    '<button class="btn btn--ghost" id="word-hint" '+(S.gems<HINT_COST?'disabled':'')+'>Открыть букву · '+HINT_COST+' ◆</button>')+
    '<p class="muted-note">У вас '+S.gems+' ◆. Гемы зарабатываются в уроках. Можно играть без подсказки.</p>');
}
function gameBack() {return '<button class="icon back" id="back-today" aria-label="На главную">‹</button>';}
function newMath() {
  const tasks = Array.from({length:5},() => {
    const a=2+Math.floor(Math.random()*11), b=2+Math.floor(Math.random()*11);
    const op=['+','−','×'][Math.floor(Math.random()*3)];
    return { question: Math.max(a,b)+' '+op+' '+Math.min(a,b), answer: op==='+'?a+b:op==='×'?a*b:Math.abs(a-b) };
  });
  S.arcade ??= {};
  S.arcade.math = {tasks, answers:[], index:0};
  save(false);
}
function mathScreen() {
  const {tasks,answers,index} = S.arcade.math;
  const t=tasks[index];
  const heading=gameBack()+'<h1 class="h1">Счёт в уме</h1>';
  if (!t) return heading+'<div class="card card--pad"><h2>Верно '+answers.filter((n,i)=>n===tasks[i].answer).length+' из 5</h2><button class="btn btn--primary" id="math-new">Ещё пять примеров</button></div>';
  const graded=answers.length>index;
  return heading+'<p class="lead">Пример '+(index+1)+' из 5</p><div class="card card--pad"><h2>'+t.question+' = ?</h2>'+
    (graded ? '<p role="status">'+(answers[index]===t.answer?'Верно.':'Ваш ответ — '+answers[index]+'.')+' '+t.question+' = '+t.answer+'</p><button class="btn btn--primary" id="math-next">'+(index===4?'Посмотреть результат':'Дальше')+'</button>' :
    '<form id="math-form"><label for="math-input">Ваш ответ</label><input class="ans-input" id="math-input" inputmode="numeric" pattern="[0-9]{1,3}" required maxlength="3"><button class="btn btn--primary">Проверить</button></form>')+'</div>';
}
function bindGames(on) {
  on('#to-word','click',()=>{ if(!S.arcade?.word) beginWord(); screen='word';render(); });
  on('#to-math','click',()=>{ if(!S.arcade?.math) newMath(); screen='math';render(); });
  on('#word-new','click',()=>{beginWord();render();});
  on('#math-new','click',()=>{newMath();render();});
  on('#word-form','submit',e=>{
    e.preventDefault();
    const input=document.querySelector('#word-input');
    const guess=input.value.trim().toLowerCase().replace(/ё/g,'е');
    const r=S.arcade.word;
    if(!/^[а-я]{5}$/.test(guess) || r.guesses.length>=6 || r.guesses.includes(WORDS[r.id][0])) return;
    if(r.guesses.includes(guess)){toast('Эта попытка уже была');input.select();return;}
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
