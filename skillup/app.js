const ICON_NAMES = {
  "🗣": "messages-square",
  "⌨️": "keyboard",
  "🎯": "target",
  "💳": "wallet",
  "🔬": "microscope",
  "💼": "briefcase-business",
  "▤": "layers",
  "↗": "trending-up",
  "⌘": "map",
  "◷": "timer",
  "◎": "crosshair",
  "🌱": "sprout",
  "🔥": "flame",
  "💯": "medal",
  "🏔": "mountain",
  "📘": "book-open",
  "🎓": "graduation-cap",
  "🧭": "compass",
  "⭐": "star",
  "🌟": "sparkles",
  "✅": "badge-check",
  "👑": "crown",
  "⏱": "timer",
  "🧘": "focus",
  "💎": "gem",
  "🦉": "moon",
  "🐦": "bird",
  "✨": "sparkles",
  "🔁": "repeat",
  "📈": "chart-column",
  "🌿": "leaf",
  "🪴": "flower-2",
  "🌳": "tree-deciduous",
  "🌲": "trees",
  "🏆": "trophy",
  "✓": "check",
  "🔒": "lock-keyhole",
  "▶": "play",
  "·": "lock-keyhole",
  "→": "arrow-right"
};
function uiIcon(key) {
  const name=ICON_NAMES[key] || "award";
  return '<svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#'+name+'"></use></svg>';
}

/* ═══════════════════════════════════════════════════════════════
   SkillUp — интерфейс.

   Экраны переключаются вручную, без библиотек: состояние экрана в
   переменной, отрисовка — обычные функции, создающие разметку.
   ═══════════════════════════════════════════════════════════════ */

const app = document.getElementById('app');
let tab = 'today';
let session = null;      // текущее занятие
let screen = null;       // отдельный экран: 'auth' или null

/* ─────────────── уведомления ─────────────── */

function toast(text, kind) {
  const box = document.createElement('div');
  box.className = 'toast toast--' + (kind || 'info');
  box.textContent = text;
  const stack = document.getElementById('toasts');
  if (stack.childElementCount >= 3) stack.firstElementChild.remove();
  stack.appendChild(box);
  setTimeout(() => box.classList.add('out'), 2400);
  setTimeout(() => box.remove(), 3000);
}

/* ─────────────── вспомогательное ─────────────── */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function progressRing(percent, size, stroke, color) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (percent / 100) * c;
  return `<svg class="ring" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
      stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"
      transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dashoffset .6s cubic-bezier(.4,0,.2,1)"/>
  </svg>`;
}

/* ─────────────── экран «Сегодня» ─────────────── */

function screenToday() {
  const lv = levelInfo(S.xp);
  const queue = dueCards().length;
  const goal = S.settings.goal;
  const done = S.days[today()] || 0;
  const percent = Math.min(100, Math.round((done / goal) * 100));
  const skills = pickedSkills();
  const nextSkill = skills.find((skill) => nextLesson(skill)) || SKILLS.find((skill) => nextLesson(skill));
  const next = nextSkill && nextLesson(nextSkill);
  const paused = session?.paused ? session.queue[session.index] : null;
  const mistakes = reviewMistakes();
  const initial = auth.user?.name?.trim().charAt(0).toUpperCase() || 'У';
  const date = new Intl.DateTimeFormat('ru', { weekday: 'long', day: 'numeric', month: 'long' }).format();

  const questRows = questsToday().list.map((q) => {
    const def = QUESTS.find((x) => x.id === q.id);
    const percent = Math.min(100, Math.round((q.progress / q.need) * 100));
    return `<div class="quest ${q.done ? 'is-done' : ''}">
      <span class="quest__ico" aria-hidden="true">${uiIcon(q.done ? '✓' : def.icon)}</span>
      <div class="quest__body">
        <div class="quest__text">${esc(def.text.replace('{n}', q.need))}</div>
        <div class="quest__bar"><i style="width:${percent}%"></i></div>
      </div>
      <div class="quest__score">
        <b>+${def.xp} XP</b>
        <span>${q.done ? 'Готово' : `${q.progress} / ${q.need}`}</span>
      </div>
    </div>`;
  }).join('');

  return `<header class="topbar">
    <div>
      <div class="topbar__brand"><span class="brand-mark" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#trending-up"></use></svg></span>SkillUp</div>
      <p class="topbar__date">${esc(date)}</p>
      <h1 class="h1">Сегодня</h1>
    </div>
    <div class="topbar__right">
      <span class="topbar__gems" aria-label="Гемы: ${S.gems}"><span aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#gem"></use></svg></span> ${S.gems}</span>
      <button class="topbar__me" id="to-me" aria-label="Профиль">${esc(initial)}</button>
    </div>
  </header>

  <div class="today-grid">
    <div class="today-stack">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero__copy">
          <p class="hero__eyebrow">${paused ? 'Занятие на паузе' : queue ? 'Интервальное повторение' : next ? esc(nextSkill.name) + ' · ' + next.minutes + ' мин' : 'Ваши навыки'}</p>
          <h2 id="hero-title">${paused ? esc(paused.lesson.title) : queue ? 'Время повторить' : next ? esc(next.title) : 'Все уроки пройдены'}</h2>
          <p>${paused ? 'Продолжите с сохранённого задания.' : queue
            ? `На сегодня: ${queue} ${plural(queue, 'карточка', 'карточки', 'карточек')}.`
            : next ? esc(nextSkill.about) : 'Откройте каталог, чтобы вернуться к знакомой теме.'}</p>
          <button class="btn btn--primary" id="start" ${!queue && next ? `data-next-lesson="${next.id}"` : ''}>
            ${paused ? 'Продолжить занятие' : queue ? 'Начать повторение' : next ? 'Начать урок' : 'К списку навыков'} <span aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#trending-up"></use></svg></span>
          </button>
        </div>
        <div class="hero__level">
          <span class="hero__plant" aria-hidden="true">${uiIcon(plantStage()[0])}</span>
          <b>Уровень ${lv.level}</b>
          <div class="hero__meter" aria-hidden="true"><i style="width:${lv.percent}%"></i></div>
          <span>${lv.into} / ${lv.need} XP</span>
        </div>
      </section>

      ${mistakes.length ? mistakePanel(mistakes) : ''}
      <section aria-labelledby="skills-today-title">
        <h2 class="sect" id="skills-today-title">Мои навыки</h2>
        <div class="skills-mini">
          ${skills.map((s) => {
            const p = skillProgress(s);
            return `<button class="mini" data-skill="${s.id}">
              <span class="mini__ico" aria-hidden="true" style="--skill:${s.color}">${uiIcon(s.icon)}</span>
              <span class="mini__name">${esc(s.name)}</span>
              <span class="mini__count">${p.lessonsDone} из ${p.lessons} уроков</span>
              <span class="mini__bar"><i style="width:${p.percent}%;background:${s.color}"></i></span>
            </button>`;
          }).join('')}
        </div>
      </section>

      <section><h2 class="sect">Игровая пауза</h2><div class="quick-actions">
        <button class="card--mapbtn" id="to-word"><span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#grid-2x2"></use></svg></span><span class="mapbtn__body"><b>Пять букв</b><i>Угадайте слово по значению</i></span></button>
        <button class="card--mapbtn" id="to-math"><span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#calculator"></use></svg></span><span class="mapbtn__body"><b>Счёт в уме</b><i>Пять примеров без таймера</i></span></button>
        <button class="card--mapbtn" id="to-pairs"><span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#flask-conical"></use></svg></span><span class="mapbtn__body"><b>Химические пары</b><i>Найдите элемент и его символ</i></span></button>
        <button class="card--mapbtn" id="to-series"><span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#chart-no-axes-combined"></use></svg></span><span class="mapbtn__body"><b>Продолжи ряд</b><i>Найдите закономерность в числах</i></span></button>
        <button class="card--mapbtn" id="to-bits"><span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#sliders-horizontal"></use></svg></span><span class="mapbtn__body"><b>Двоичный пульт</b><i>Соберите число из четырёх битов</i></span></button>
        <button class="card--mapbtn" id="to-algorithm"><span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#workflow"></use></svg></span><span class="mapbtn__body"><b>Собери алгоритм</b><i>Подберите порядок команд</i></span></button>
      </div></section>

      <div class="quick-actions">
        <button class="card--mapbtn" id="to-map">
          <span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#map"></use></svg></span>
          <span class="mapbtn__body"><b>Карта развития</b><i>Порядок уроков и прогресс</i></span>
          <span class="mapbtn__go" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#chevron-right"></use></svg></span>
        </button>
        <button class="card--mapbtn" id="to-focus">
          <span class="mapbtn__ico" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#timer"></use></svg></span>
          <span class="mapbtn__body"><b>Таймер фокуса</b><i>От 5 до 45 минут</i></span>
          <span class="mapbtn__go" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#chevron-right"></use></svg></span>
        </button>
      </div>
    </div>

    <div class="today-stack">
      <section class="card card--pad daily-card" aria-labelledby="daily-title">
        <h2 id="daily-title">Цель на день</h2>
        <div class="daily-card__content">
          <div class="goal">
            ${progressRing(percent, 100, 7, percent >= 100 ? 'var(--ok)' : 'var(--accent)')}
            <div class="goal__in"><b>${done}</b><span>из ${goal}</span></div>
          </div>
          <div class="goal__text">
            <b>${percent >= 100 ? 'Цель выполнена' : `Ещё ${goal - done} ${plural(goal - done, 'ответ', 'ответа', 'ответов')}`}</b>
            <span class="muted-note">${percent >= 100 ? 'На сегодня достаточно' : 'До дневной цели'}</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="quests-title">
        <h2 class="sect" id="quests-title">Задания дня</h2>
        <div class="card card--pad daily-quests">${questRows}</div>
      </section>

      ${isMonday() ? `<section><h2 class="sect">Итоги прошлой недели</h2>
        <div class="card card--pad">${weekCard()}</div></section>` : ''}
    </div>
  </div>`;
}

const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
};

/* Растение на «Сегодня» растёт вместе с уровнем */
const PLANT_STAGES = [
  ['🌱', 'росток'], ['🌿', 'побеги'], ['🪴', 'растение'],
  ['🌳', 'дерево'], ['🌲', 'лес'], ['🏆', 'вершина'],
];
const plantStage = () => PLANT_STAGES[Math.min(5, Math.floor(levelInfo(S.xp).level / 2))];

const isMonday = () => new Date().getDay() === 1;

function weekCard() {
  const w = lastWeekSummary();
  const items = [
    [w.answers, 'ответов'], [w.minutes, 'минут'], [w.lessons, 'уроков'],
  ];
  return `<div class="wk-sum">${items.map(([v, l]) => `
    <div class="wk-sum__i"><b>${v}</b><span>${l}</span></div>`).join('')}
  </div>
  <p class="wk-sum__res">${w.answers === 0
    ? 'На прошлой неделе было тихо — начните новую с одной карточки.'
    : 'Хорошая неделя. Продолжайте в том же духе!'}</p>`;
}

/* ─────────────── экран «Навыки» ─────────────── */

function screenSkills() {
  return `<h1 class="h1">Навыки</h1>
  <p class="lead">${SKILLS.length} направлений с уроками по 3–5 минут.</p>
  <div class="skills-grid">${SKILLS.map((s) => {
    const p = skillProgress(s);
    const target = nextLesson(s);
    return `<section class="card card--skill" style="--skill:${s.color}">
      <div class="skill__head">
        <span class="skill__ico" aria-hidden="true">${uiIcon(s.icon)}</span>
        <div class="skill__meta">
          <div class="skill__name">${esc(s.name)}</div>
          <div class="skill__about">${esc(s.about)}</div>
        </div>
        <div class="skill__pct">${p.lessonsDone} / ${p.lessons}</div>
      </div>
      <div class="bar"><i style="width:${p.percent}%;background:${s.color}"></i></div>
      <div class="skill__lessons">
        ${s.lessons.map((l) => {
          const done = !!S.lessons[l.id];
          const opened = seenLesson(l.id);
          const locked = !done && target && target.id !== l.id;
          return `<button class="lesson ${done ? 'is-done' : locked ? '' : 'is-current'}" data-lesson="${l.id}" ${locked ? 'disabled' : ''}>
            <span class="lesson__dot" aria-hidden="true">${uiIcon(done ? '✓' : locked ? '·' : '→')}</span>
            <span class="lesson__body">
              <span class="lesson__title">${esc(l.title)}</span>
              <span class="lesson__sub">${l.cards.length} ${plural(l.cards.length, 'карточка', 'карточки', 'карточек')} · ${l.minutes} мин${opened && !done ? ' · начат' : ''}${locked ? ' · закрыт' : ''}</span>
            </span>
            <span class="lesson__go">${locked ? '🔒' : '›'}</span>
          </button>`;
        }).join('')}
      </div>
    </section>`;
  }).join('')}</div>`;
}

/* ─────────────── экран «Статистика» ─────────────── */

function screenStats() {
  const dates = Array.from({length:7}, (_,i)=>daysAgo(6-i));
  const counts = dates.map(date=>S.days[date] || 0);
  const max = Math.max(1,...counts);
  const total = S.stats.totalAnswers;
  const level = levelInfo(S.xp);
  const bars = dates.map((date,i)=>{
    const day = new Date(date+'T12:00:00').toLocaleDateString('ru',{weekday:'short'});
    return `<div class="activity-day" title="${date}"><b>${counts[i]}</b><div class="activity-track"><i style="height:${100*counts[i]/max}%"></i></div><span>${day}</span></div>`;
  }).join('');
  return `<h1 class="h1">Моя статистика</h1>
    <section class="card card--pad"><h2>Последние 7 дней</h2>
      <p>${counts.reduce((a,b)=>a+b,0)} ответов · ${dates.reduce((sum,d)=>sum+(S.xpDays[d]||0),0)} XP</p>
      <div class="activity-chart">${bars}</div>
    </section>
    <h2 class="sect">За всё время</h2><div class="grid2">
      ${statCard(total ? Math.round(S.stats.correct/total*100)+'%' : '—','точность · '+S.stats.correct+' из '+total)}
      ${statCard(Object.keys(S.lessons).length+' / 30','пройдено уроков')}
      ${statCard(activeDays(),'дней с ответами')}
      ${statCard(S.xp,'XP · уровень '+level.level)}
    </div><h2 class="sect">Прогресс по навыкам</h2><div class="card card--pad">${SKILLS.map(skill=>{
      const done=skillProgress(skill).lessonsDone;
      return `<div class="bd"><span class="bd__k">${esc(skill.name)}</span><span class="bd__bar"><i style="width:${done*20}%"></i></span><b>${done}/5</b></div>`;
    }).join('')}</div>`;
}

function statCard(value, label) {
  return `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
}

function cardBreakdown() {
  const buckets = { 'новые': 0, '1–6 дней': 0, '1–4 недели': 0, 'больше месяца': 0 };
  for (const skill of SKILLS) {
    for (const lesson of skill.lessons) {
      lesson.cards.forEach((c, i) => {
        const st = S.cards[`${lesson.id}#${i}`];
        if (!st) return;
        if (st.interval === 0) buckets['новые']++;
        else if (st.interval <= 6) buckets['1–6 дней']++;
        else if (st.interval < 30) buckets['1–4 недели']++;
        else buckets['больше месяца']++;
      });
    }
  }
  const max = Math.max(1, ...Object.values(buckets));
  return Object.entries(buckets).map(([k, v]) => `
    <div class="bd">
      <span class="bd__k">${k}</span>
      <span class="bd__bar"><i style="width:${(v / max) * 100}%"></i></span>
      <b class="bd__v">${v}</b>
    </div>`).join('');
}

/* ─────────────── экран «Награды» ─────────────── */

function screenAwards() {
  /* секретные достижения не видны, пока не открыты */
  const visible = ACHIEVEMENTS.filter((a) => !a.hidden || S.achievements[a.id]);
  const got = Object.keys(S.achievements).length;
  return `<h1 class="h1">Награды</h1>
  <p class="lead">Открыто ${got} из ${ACHIEVEMENTS.length}. Секретные появляются только после открытия.</p>
  <div class="awards">
    ${visible.map((a) => {
      const on = !!S.achievements[a.id];
      return `<div class="award ${on ? 'is-on' : ''}">
        <div class="award__ico">${uiIcon(on ? a.icon : '🔒')}</div>
        <div class="award__name">${esc(a.name)}</div>
        <div class="award__text">${esc(a.text)}</div>
        ${on ? `<div class="award__date">${new Date(S.achievements[a.id]).toLocaleDateString('ru-RU')}</div>` : ''}
      </div>`;
    }).join('')}
  </div>`;
}

/* ─────────────── экран «Я» ─────────────── */

const COVERS = {orbit:'Орбиты', peaks:'Горы', waves:'Волны'};
function profileCover() {
  return Object.hasOwn(COVERS,S.profileCover) ? S.profileCover : 'orbit';
}
function coverPicker() {
  return '<fieldset class="cover-picker"><legend>Обложка профиля</legend>'+Object.entries(COVERS).map(([id,label])=>
    '<label><input type="radio" name="profile-cover" value="'+id+'" '+(!profilePhoto('cover') && profileCover()===id?'checked':'')+'>'+label+'</label>').join('')+'</fieldset>';
}

function profilePhoto(slot) {
  const src=S.profileImages?.[slot];
  return typeof src === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src) ? src : '';
}
function photoControls(slot, title) {
  const present=!!profilePhoto(slot);
  return `<div class="photo-controls"><label>${title}
    <input type="file" data-photo="${slot}" accept="image/jpeg,image/png,image/webp"></label>
    ${present ? `<button type="button" class="btn btn--quiet" data-remove-photo="${slot}">Удалить ${slot==='avatar'?'фото':'обложку'}</button>` : ''}
  </div>`;
}
async function setProfilePhoto(event) {
  const input=event.currentTarget, file=input.files[0], slot=input.dataset.photo;
  if (!file) return;
  const owner=S.owner, state=S;
  const message=document.querySelector('#photo-status');
  const current=()=>S===state && S.owner===owner && loggedIn() && input.isConnected;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>12*1024*1024) {
    message.textContent='Выберите JPG, PNG или WebP размером до 12 МБ.';input.value='';return;
  }
  input.disabled=true;message.textContent='Подготовка изображения…';
  const url=URL.createObjectURL(file);
  try {
    const img=new Image(); img.src=url; await img.decode();
    if(!current())return;
    const canvas=document.createElement('canvas'), limit=slot==='avatar'?360:1080;
    const scale=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const previous=S.profileImages;
    S.profileImages={...previous,[slot]:canvas.toDataURL('image/jpeg',0.82)};
    try { localStorage.setItem(KEY,JSON.stringify(S)); } catch(error) {S.profileImages=previous;throw error;}
    render();toast('Изображение сохранено на устройстве');
  } catch {
    if(current())message.textContent='Не удалось сохранить изображение. Попробуйте другой файл или освободите место.';
  } finally {URL.revokeObjectURL(url);input.disabled=false;input.value='';}
}
function bindProfilePhotos(){
  document.querySelectorAll('[data-photo]').forEach(input=>input.addEventListener('change',setProfilePhoto));
  document.querySelectorAll('[data-remove-photo]').forEach(button=>button.onclick=()=>{
    delete S.profileImages[button.dataset.removePhoto];save(false);render();
  });
}

function screenMe() {
  const lv = levelInfo(S.xp);
  const total = S.stats.totalAnswers;
  const acc = total ? Math.round((S.stats.correct / total) * 100) : 0;
  const got = Object.keys(S.achievements).length;
  const initial = auth.user?.name?.trim().charAt(0).toUpperCase() || 'У';

  const account = loggedIn()
    ? `<section class="card profile-banner" data-cover="${profileCover()}"><div class="cover-art" aria-hidden="true">${profilePhoto('cover') ? `<img src="${profilePhoto('cover')}" alt="">` : ''}</div><div class="card--pad who">
        <div class="who__ava">${profilePhoto('avatar') ? `<img src="${profilePhoto('avatar')}" alt="Фото профиля">` : esc(initial)}</div>
        <div class="who__body">
          <b>${esc(auth.user?.name || 'Пользователь')}</b>
          <i>${esc(auth.user?.email || '')}</i>
          <span class="synced" role="status"></span>
        </div>
      </div>
      ${coverPicker()}
      <div class="profile-upload">${photoControls('avatar','Фото профиля')}${photoControls('cover','Своя обложка')}
        <p class="muted-note">JPG, PNG или WebP до 12 МБ. Фото хранятся на этом устройстве.</p>
        <span id="photo-status" role="status"></span>
      </div>
      </section>
      <div class="card card--pad">
        <p class="muted-note" style="margin:0 0 14px">
          Прогресс сохраняется в аккаунт и переносится между устройствами:
          начали на телефоне — продолжили на компьютере.
        </p>
        <button class="btn btn--ghost" id="sync-now">Сохранить сейчас</button>
        <button class="btn btn--quiet" id="logout">Выйти из аккаунта</button>

      </div>`
    : `<div class="card card--pad">
        <b class="me__h">Аккаунт</b>
        <p class="muted-note">Сейчас прогресс хранится только в этом телефоне.
        Аккаунт позволит переносить его между устройствами и не потерять
        при очистке браузера.</p>
        <button class="btn btn--primary" id="to-auth">Войти или создать аккаунт</button>
      </div>`;

  return `<button class="icon back" id="back-today" aria-label="На главную"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#chevron-left"></use></svg></button>
  <h1 class="h1">Профиль</h1>

  ${account}

  <div class="btn-row" style="margin-top:14px">
    <button class="btn btn--ghost" id="to-stats">Статистика</button>
    <button class="btn btn--ghost" id="to-awards">Награды · ${got}</button>
  </div>

  <div class="grid2" style="margin-top:14px">
    ${statCard(lv.level, 'уровень')}
    ${statCard(S.xp, 'опыта')}
    ${statCard(acc + '%', 'точность')}
    ${statCard(got, 'награды')}
    ${statCard(S.stats.mastered, 'освоено')}
  </div>

  <h2 class="sect">Настройки</h2>
  ${themePicker()}
  <div class="card card--pad">
    <label class="row">
      <span>Цель в день</span>
      <input type="range" id="goal" min="5" max="60" step="5" value="${S.settings.goal}">
      <b id="goalVal">${S.settings.goal}</b>
    </label>
    <label class="row">
      <span>Напоминание в ${esc(S.settings.reminderTime)} при открытом SkillUp</span>
      <input type="checkbox" id="remind" ${S.settings.reminder ? 'checked' : ''}>
    </label>
    <label class="row">
      <span>Короткие сигналы при ответе и вибрация</span>
      <input type="checkbox" id="sound" ${S.settings.sound !== false ? 'checked' : ''}>
    </label>
    <button class="btn btn--quiet" id="redo-onboard">Пройти знакомство заново</button>
  </div>
  <h2 class="sect">Файл прогресса</h2>
  <div class="card card--pad profile-actions">
    <button class="btn btn--quiet" id="export">Скачать прогресс файлом</button>
    <button class="btn btn--quiet" id="import">Загрузить прогресс из файла</button>
    <input type="file" id="import-file" accept=".json,application/json" style="display:none">

  </div>

  <h2 class="sect">Установка на телефон</h2>
  <div class="card card--pad">
    <p class="muted-note" style="margin:0 0 12px">Приложение ставится на домашний экран: своя иконка, полный экран, работа без интернета.</p>
    <button class="btn btn--ghost" id="to-qr">QR-код для установки</button>
    <button class="btn btn--ghost" id="install-app" style="display:none">Установить приложение</button>
    <p class="muted-note" id="install-hint" style="display:none;margin:0">
      Android: Chrome предложит установку сам — меню «⋮» → «Установить приложение».
      iPhone: Safari → «Поделиться» → «На экран Домой».
      QR-код для сканирования — <a href="qr.html" style="color:var(--accent)">здесь</a>.
    </p>
  </div>

  <h2 class="sect">О приложении</h2>
  <div class="card card--pad muted-note">
    <p style="margin:0 0 10px"><b style="color:var(--text)">SkillUp</b> — короткие уроки
    с интервальным повторением. Карточки возвращаются по алгоритму SM-2:
    то, что вы помните хорошо, показывается реже, а трудное — чаще.</p>
    <p style="margin:0">Работает без интернета. Прогресс хранится в телефоне,
    а с аккаунтом — ещё и на сервере.</p>
  </div>
  <h2 class="sect">Удаление данных</h2>
  <div class="card card--pad profile-actions">
    <button class="btn btn--quiet danger" id="reset">Сбросить весь прогресс</button>
    <button class="btn btn--quiet danger" id="del-acc">Удалить аккаунт и данные</button>
  </div>`;
}

/* ─────────────── занятие карточками ─────────────── */

/* ─────────────── отрисовка ─────────────── */

function render() {
  const nav = document.querySelector('.nav');
  const accessible = S.settings.onboarded && loggedIn() && screen !== 'auth';
  const studying = session && !session.paused;
  const immersive = !!studying;
  nav.hidden = !accessible || immersive;
  const page = !accessible ? 'welcome' : immersive ? 'study' : screen || tab;
  if (document.body.dataset.page !== page) window.scrollTo(0, 0);
  document.body.dataset.page = page;

  /* знакомство показывается до всего остального и без нижнего меню,
     чтобы не отвлекать */
  if (!S.settings.onboarded) {
    if (nav) nav.hidden = true;
    app.innerHTML = screenOnboarding();
    bindOnboarding();
    return;
  }

  /* Аккаунт обязателен: без него карточки и уроки недоступны.
     Гость видит только знакомство и экран входа. */
  if (!loggedIn()) {
    if (nav) nav.hidden = true;
    app.innerHTML = screenAuth();
    bindAuth();
    return;
  }

  if (['word','math','pairs','series','bits','algorithm'].includes(screen)) {
    const games = {word:wordScreen, math:mathScreen, pairs:pairsScreen, series:seriesScreen,bits:bitsScreen,algorithm:algorithmScreen};
    app.innerHTML = games[screen]();
    bind();
  } else if (screen === 'focus') {
    app.innerHTML = screenFocus();
    bind();
  } else if (screen === 'auth') {
    app.innerHTML = screenAuth();
    bindAuth();
  } else if (studying) {
    app.innerHTML = screenSession();
    bind();
  } else {
    app.innerHTML = tab === 'today' ? screenToday()
      : tab === 'map' ? screenMap()
      : tab === 'skills' ? screenSkills()
      : tab === 'stats' ? screenStats()
      : tab === 'awards' ? screenAwards()
      : screenMe();
    bind();
    /* линии карты считаем после вставки в документ: до этого у узлов
       ещё нет координат */
    if (tab === 'map') { bindMap(); drawMapLines(); }
  }

  document.querySelectorAll('.nav__b').forEach((b) => {
    const active = b.dataset.tab === tab && !immersive && !screen;
    b.classList.toggle('is-on', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  persistSession();
  setSyncState();

  /* кнопка установки: показываем, когда браузер готов, иначе — подсказку */
  const ib = document.getElementById('install-app');
  if (ib) {
    if (window.__install) {
      ib.style.display = 'block';
    } else {
      const ih = document.getElementById('install-hint');
      if (ih) ih.style.display = 'block';
    }
  }
}

/* ─────────────── обработчики ─────────────── */

function bind() {
  const on = (sel, ev, fn) => {
    const el = document.querySelector(sel);
    if (el) el.addEventListener(ev, fn);
  };

  on('#start', 'click', (e) => startSession(e.currentTarget.dataset.nextLesson));

  document.querySelectorAll('[data-skill]').forEach((b) => {
    b.addEventListener('click', () => { mapSkill = b.dataset.skill; tab = 'map'; render(); });
  });

  document.querySelectorAll('[data-lesson]').forEach((b) => {
    b.addEventListener('click', () => {
      /* уроки открываются по очереди: заблокированные не открываем,
         даже если клик пришёл программно */
      if (b.disabled) return;
      beginLesson(b.dataset.lesson);
    });
  });

  bindStudy(on);
  on('.cover-picker','change',e=>{
    if(!Object.hasOwn(COVERS,e.target.value)) return;
    if(S.profileImages?.cover){ delete S.profileImages.cover; }
    S.profileCover=e.target.value;
    save(false);render();
    document.querySelector('input[name="profile-cover"]:checked')?.focus();
  });
  bindProfilePhotos();
  bindGames(on);
  bindPuzzleGames(on);
  bindLogicGames(on);

  on('#goal', 'input', (e) => {
    S.settings.goal = Number(e.target.value);
    document.getElementById('goalVal').textContent = S.settings.goal;
    save();
  });

  on('#remind', 'change', async (event) => {
    const checkbox = event.currentTarget;
    const state = S;
    checkbox.disabled = true;
    try {
      const enabled = checkbox.checked && await askNotify();
      if (S === state && loggedIn()) {
        S.settings.reminder = enabled;
        checkbox.checked = enabled;
        save();
      }
    } finally {
      checkbox.disabled = false;
    }
  });

  on('#sound', 'change', (e) => { S.settings.sound = e.target.checked; save(); });

  /* загрузка прогресса из файла — перенос между устройствами без аккаунта */
  on('#import', 'click', () => {
    const f = document.getElementById('import-file');
    if (f) f.click();
  });
  on('#import-file', 'change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    e.target.value = '';
    const token = auth?.token;
    try {
      const progress = JSON.parse(await file.text());
      if (token !== auth?.token) return;
      if (!validProgressFile(progress)) throw new Error('Формат файла');
      if (S.xp && !confirm('Заменить текущий прогресс данными из файла?')) return;
      applyProgress(progress);
      if (progress.wrongDays) S.wrongDays = progress.wrongDays;
      if (isCount(progress.lateSessions)) S.lateSessions = progress.lateSessions;
      if (isCount(progress.earlySessions)) S.earlySessions = progress.earlySessions;
      session = null;
      save();
      render();
      toast('Прогресс загружен', 'quest');
    } catch {
      toast('Файл не похож на прогресс SkillUp', 'info');
    }
  });

  on('#reset', 'click', async () => {
    if (!isOnline()) { toast('Подключитесь к сети, чтобы сбросить прогресс в аккаунте', 'info'); return; }
    if (!confirm('Сбросить прогресс на устройстве и в аккаунте? Это нельзя отменить.')) return;
    const nav = document.querySelector('.nav');
    app.inert = nav.inert = true;
    try {
      const result = await resetSyncedProgress();
      if (result.ok) focusState.running = false;
      toast(result.ok ? 'Прогресс сброшен' : result.error || 'Дождитесь окончания синхронизации',
        result.ok ? 'quest' : 'info');
      render();
    } finally {
      app.inert = nav.inert = false;
    }
  });

  /* ── профиль и аккаунт ── */
  on('#to-auth', 'click', () => { screen = 'auth'; authMode = 'login'; render(); });
  on('#to-me', 'click', () => { tab = 'me'; render(); });
  on('#to-map', 'click', () => { tab = 'map'; render(); });
  on('#back-today', 'click', () => { screen = null; tab = 'today'; render(); });
  on('#to-focus', 'click', () => { screen = 'focus'; render(); });

  /* ── фокус ── */
  document.querySelectorAll('[data-min]').forEach((b) => {
    b.addEventListener('click', () => {
      focusState.minutes = Number(b.dataset.min);
      focusState.left = focusState.minutes * 60;
      focusState.running = false;
      render();
    });
  });
  on('#focus-go', 'click', () => {
    if (focusState.running) {
      /* пауза: запоминаем, сколько осталось */
      focusState.left = Math.max(0, Math.ceil((focusState.endAt - Date.now()) / 1000));
      focusState.running = false;
    } else {
      if (!focusState.left) focusState.left = focusState.minutes * 60;
      focusState.endAt = Date.now() + focusState.left * 1000;
      focusState.running = true;
    }
    render();
  });
  on('#focus-reset', 'click', () => {
    focusState.left = focusState.minutes * 60;
    focusState.running = false;
    render();
  });
  on('#to-stats', 'click', () => { tab = 'stats'; render(); });
  on('#to-awards', 'click', () => { tab = 'awards'; render(); });

  on('#logout', 'click', async (e) => {
    e.currentTarget.disabled = true;
    await apiLogout();
    focusState.running = false;
    authMode = 'login';
    toast('Вы вышли из аккаунта', 'info');
    render();
  });

  on('#del-acc', 'click', async () => {
    if (!confirm('Удалить аккаунт вместе со всем прогрессом на сервере? Это нельзя отменить.')) return;
    try {
      await apiDeleteAccount();
      focusState.running = false;
      authMode = 'login';
      toast('Аккаунт удалён', 'info');
    } catch (e) {
      toast(e.message, 'info');
    }
    render();
  });

  on('#sync-now', 'click', async () => {
    const r = await syncNow();
    toast(r.error || (r.pending ? 'Новые изменения ещё сохраняются' : 'Прогресс сохранён в аккаунт'),
      r.ok ? 'quest' : 'info');
    if (tab === 'me' && !screen) render();
  });

  on('#redo-onboard', 'click', () => {
    obStep = 0;
    obGoal = S.settings.goal;
    obPicked = S.settings.picked || [];
    S.settings.onboarded = false;
    save();
    render();
  });

  /* страница с QR-кодом: удобно показать другу — тот сканирует камерой */
  on('#to-qr', 'click', () => { location.href = 'qr.html'; });

  /* установка приложения: кнопка работает через событие браузера */
  on('#install-app', 'click', async () => {
    if (!window.__install) return;
    window.__install.prompt();
    try {
      await window.__install.userChoice;
    } catch (e) {
      /* пользователь передумал — не страшно */
    }
    window.__install = null;
    render();
  });

  /* Выгрузка прогресса файлом: если человек захочет перенести его
     вручную или просто сохранить копию */
  on('#export', 'click', () => {
    const { progress } = progressPayload();
    const { wrongDays, earlySessions, lateSessions } = S;
    const blob = new Blob([JSON.stringify({ ...progress, wrongDays, earlySessions, lateSessions }, null, 2)],
      { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `skillup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Файл сохранён', 'info');
  });

}

/* ─────────────── напоминания ─────────────── */

async function askNotify() {
  if (!('Notification' in window)) {
    toast('Уведомления не поддерживаются', 'info');
    return false;
  }
  try {
    if (await Notification.requestPermission() === 'granted') {
      toast('Напоминание включено', 'quest');
      return true;
    }
  } catch {}
  toast('Браузер не разрешил уведомления', 'info');
  return false;
}

/** Проверяем раз в минуту: если время подошло и сегодня не занимались — напоминаем. */
setInterval(async () => {
  if (!loggedIn() || !S.settings.reminder || window.Notification?.permission !== 'granted') return;
  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  if (hhmm !== S.settings.reminderTime) return;
  if (S.lastActive === today()) return;
  const key = 'skillup.notified.' + S.owner + '.' + today();
  try {
    if (localStorage.getItem(key)) return;
    const options = { body: 'Пора позаниматься', icon: 'icon-192.png' };
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification('SkillUp', options);
    else new Notification('SkillUp', options);
    localStorage.setItem(key, '1');
  } catch {}
}, 60000);

/* ─────────────── режим фокусировки ─────────────── */

let focusState = { minutes: 25, left: 25 * 60, running: false, endAt: 0 };

/* Тикающий таймер: пока идёт фокус, обновляем циферблат на экране.
   Перерисовываем только сам экран фокуса — другие экраны не трогаем. */
setInterval(() => {
  if (!focusState.running) return;
  if (Date.now() >= focusState.endAt) {
    focusState.running = false;
    focusState.left = 0;
    completeFocus(focusState.minutes);
    snd.level();
    toast(`Фокус завершён: +${focusXp(focusState.minutes)} XP`, 'quest');
    if (screen === 'focus') render();
    return;
  }
  if (screen === 'focus') updateFocusClock();
}, 500);

function updateFocusClock() {
  const left = Math.max(0, Math.ceil((focusState.endAt - Date.now()) / 1000));
  const clock = document.querySelector('.focus__time b');
  const line = document.querySelector('.focus__ring circle:last-child');
  if (clock) clock.textContent = focusTime(left);
  if (line) line.setAttribute('stroke-dashoffset',
    Number(line.getAttribute('stroke-dasharray')) * left / (focusState.minutes * 60));
}

const focusTime = (left) => String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');

function screenFocus() {
  const m = focusState.minutes;
  const left = focusState.running
    ? Math.max(0, Math.ceil((focusState.endAt - Date.now()) / 1000))
    : focusState.left;
  const total = m * 60;
  const percent = Math.min(100, Math.round(((total - left) / total) * 100));

  return `<button class="icon back" id="back-today" aria-label="На главную"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#chevron-left"></use></svg></button>
  <h1 class="h1">Режим фокусировки</h1>
  <p class="lead">${m} минут на одну задачу. За завершение — ${focusXp(m)} XP и 5 гемов.</p>

  <div class="focus__ring">
    ${progressRing(percent, 230, 12, 'var(--accent)')}
    <div class="focus__time">
      <b>${focusTime(left)}</b>
      <span>${focusState.running ? 'Идёт фокус' : left === 0 ? 'Фокус завершён' : left < total ? 'На паузе' : 'Можно начинать'}</span>
    </div>
  </div>

  <div class="focus__pick">
    ${[5, 15, 25, 45].map((v) => `<button class="focus__p ${m === v ? 'is-on' : ''}" data-min="${v}" aria-pressed="${m === v}" ${focusState.running ? 'disabled' : ''}>${v} мин</button>`).join('')}
  </div>

  <button class="btn btn--primary" id="focus-go">${focusState.running ? 'Пауза' : left === 0 ? 'Начать заново' : left < total ? 'Продолжить' : 'Начать'}</button>
  <button class="btn btn--quiet" id="focus-reset">Сбросить</button>
  <p class="muted-note" style="margin-top:16px">Совет: уберите телефон в другую комнату и закройте лишние вкладки. Один отрезок — одна задача.</p>`;
}

/* ─────────────── звуки ─────────────── */

let audioCtx = null;
function beep(freq, dur, type, gain) {
  try {
    if (S.settings.sound === false) return;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.value = gain || 0.12;
    o.connect(g);
    g.connect(audioCtx.destination);
    const t = audioCtx.currentTime;
    o.start(t);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.stop(t + dur + 0.02);
  } catch (e) {
    /* без звука приложение обязано работать */
  }
}
const snd = {
  ok: () => { beep(660, 0.12); setTimeout(() => beep(880, 0.14), 90); },
  bad: () => beep(220, 0.22, 'triangle', 0.09),
  level: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.22), i * 110)),
};

/* ─────────────── итоги прошлой недели ─────────────── */

function lastWeekSummary() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const last = new Date(monday);
  last.setDate(last.getDate() - 7);
  let answers = 0;
  let minutes = 0;
  let lessons = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(last);
    d.setDate(d.getDate() + i);
    const k = dayKey(d);
    answers += S.days[k] || 0;
    minutes += S.minutes[k] || 0;
    lessons += Object.values(S.lessons).filter((v) => v === k).length;
  }
  return { answers, minutes, lessons };
}

/* ─────────────── запуск ─────────────── */

if (loggedIn()) {
  if (!S.owner) {
    S.owner = accountId(auth.user);
    save(S.xp > 0);
  }
  if (S.owner === accountId(auth.user)) restoreSession(true);
}

document.querySelector('.nav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (!button) return;
  tab = button.dataset.tab;
  screen = null;
  render();
  const heading = app.querySelector('.h1');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: true });
});
window.addEventListener('resize', drawMapLines);

render();
if (loggedIn()) {
  if (isOnline()) syncNow().then((result) => {
    if (result.ok && (!session || session.paused) && !screen && tab === 'today') render();
  });
  else setSyncState('offline');
}

/* Сообщаем браузеру, что приложение готово к установке */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__install = e;
  const install = document.getElementById('install-app');
  if (install) install.style.display = 'block';
  const hint = document.getElementById('install-hint');
  if (hint) hint.style.display = 'none';
});
