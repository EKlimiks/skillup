/* ═══════════════════════════════════════════════════════════════
   SkillUp — интерфейс.

   Экраны переключаются вручную, без библиотек: состояние экрана в
   переменной, отрисовка — обычные функции, создающие разметку.
   ═══════════════════════════════════════════════════════════════ */

const app = document.getElementById('app');
let tab = 'today';
let session = null;      // текущее занятие
let lessonView = null;   // открытый урок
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
  const nextSkill = skills.find((skill) => nextLesson(skill));
  const next = nextSkill && nextLesson(nextSkill);
  const hearts = heartsNow();
  const initial = auth.user?.name?.trim().charAt(0).toUpperCase() || 'У';
  const date = new Intl.DateTimeFormat('ru', { weekday: 'long', day: 'numeric', month: 'long' }).format();

  const questRows = questsToday().list.map((q) => {
    const def = QUESTS.find((x) => x.id === q.id);
    const percent = Math.min(100, Math.round((q.progress / q.need) * 100));
    return `<div class="quest ${q.done ? 'is-done' : ''}">
      <span class="quest__ico" aria-hidden="true">${q.done ? '✓' : def.icon}</span>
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
      <div class="topbar__brand"><span class="brand-mark" aria-hidden="true">↗</span>SkillUp</div>
      <p class="topbar__date">${esc(date)}</p>
      <h1 class="h1">Сегодня</h1>
    </div>
    <div class="topbar__right">
      <span class="topbar__gems" aria-label="Гемы: ${S.gems}"><span aria-hidden="true">◆</span> ${S.gems}</span>
      <button class="topbar__me" id="to-me" aria-label="Профиль">${esc(initial)}</button>
    </div>
  </header>

  <div class="today-grid">
    <div class="today-stack">
      <section class="hero" aria-labelledby="hero-title">
        <div class="hero__copy">
          <p class="hero__eyebrow">${queue ? 'Интервальное повторение' : next ? esc(nextSkill.name) + ' · ' + next.minutes + ' мин' : 'Ваши навыки'}</p>
          <h2 id="hero-title">${queue ? 'Время повторить' : next ? esc(next.title) : 'Все уроки пройдены'}</h2>
          <p>${queue
            ? `На сегодня: ${queue} ${plural(queue, 'карточка', 'карточки', 'карточек')}.`
            : next ? esc(nextSkill.about) : 'Откройте каталог, чтобы вернуться к знакомой теме.'}</p>
          <button class="btn btn--primary" id="start" ${!queue && next ? `data-next-lesson="${next.id}"` : ''}>
            ${queue ? 'Повторить карточки' : next ? 'Открыть урок' : 'К списку навыков'} <span aria-hidden="true">↗</span>
          </button>
        </div>
        <div class="hero__level">
          <span class="hero__plant" aria-hidden="true">${plantStage()[0]}</span>
          <b>Уровень ${lv.level}</b>
          <div class="hero__meter" aria-hidden="true"><i style="width:${lv.percent}%"></i></div>
          <span>${lv.into} / ${lv.need} XP</span>
        </div>
      </section>

      <section aria-labelledby="skills-today-title">
        <h2 class="sect" id="skills-today-title">Мои навыки</h2>
        <div class="skills-mini">
          ${skills.map((s) => {
            const p = skillProgress(s);
            return `<button class="mini" data-skill="${s.id}">
              <span class="mini__ico" aria-hidden="true" style="--skill:${s.color}">${s.icon}</span>
              <span class="mini__name">${esc(s.name)}</span>
              <span class="mini__count">${p.lessonsDone} из ${p.lessons} уроков</span>
              <span class="mini__bar"><i style="width:${p.percent}%;background:${s.color}"></i></span>
            </button>`;
          }).join('')}
        </div>
      </section>

      <div class="quick-actions">
        <button class="card--mapbtn" id="to-map">
          <span class="mapbtn__ico" aria-hidden="true">⌘</span>
          <span class="mapbtn__body"><b>Карта развития</b><i>Порядок уроков и прогресс</i></span>
          <span class="mapbtn__go" aria-hidden="true">›</span>
        </button>
        <button class="card--mapbtn" id="to-focus">
          <span class="mapbtn__ico" aria-hidden="true">◷</span>
          <span class="mapbtn__body"><b>Таймер фокуса</b><i>От 5 до 45 минут</i></span>
          <span class="mapbtn__go" aria-hidden="true">›</span>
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
        <div class="daily-card__hearts"><span>Сердечки</span><b>${hearts} / ${HEARTS_MAX} <span aria-hidden="true">♥</span></b></div>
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
        <span class="skill__ico" aria-hidden="true">${s.icon}</span>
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
            <span class="lesson__dot" aria-hidden="true">${done ? '✓' : locked ? '·' : '→'}</span>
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
  const cells = heatmap(18);
  const total = S.stats.totalAnswers;
  const acc = total ? Math.round((S.stats.correct / total) * 100) : 0;
  const lv = levelInfo(S.xp);

  const heat = cells.map((c) => {
    const lvl = c.count === 0 ? 0 : c.count < 6 ? 1 : c.count < 14 ? 2 : c.count < 26 ? 3 : 4;
    return `<i class="cell cell--${c.future ? 'x' : lvl}" title="${c.date}: ${c.count}"></i>`;
  }).join('');

  return `<h1 class="h1">Статистика</h1>
  <div class="grid2">
    ${statCard(total, 'всего ответов')}
    ${statCard(acc + '%', 'правильных')}
    ${statCard(S.stats.lessonsDone, 'уроков пройдено')}
    ${statCard(activeDays(), 'дней занятий')}
    ${statCard(lv.level, 'уровень')}
  </div>

  <h2 class="sect">Активность за 18 недель</h2>
  <div class="card card--pad">
    <div class="heat">${heat}</div>
    <div class="heat__legend">
      <span>меньше</span>
      <i class="cell cell--0"></i><i class="cell cell--1"></i><i class="cell cell--2"></i>
      <i class="cell cell--3"></i><i class="cell cell--4"></i>
      <span>больше</span>
    </div>
  </div>

  <h2 class="sect">Карточки по уровням</h2>
  <div class="card card--pad">${cardBreakdown()}</div>

  <h2 class="sect">Сравнение недель</h2>
  <div class="card card--pad">${weekCompare()}</div>`;
}

/**
 * Сравнение текущей недели с прошлой: видно, стало ли заниматься
 * больше или наступил спад.
 */
function weekCompare() {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

  const sum = (from, days) => {
    let n = 0;
    for (let i = 0; i < days; i++) {
      const d = new Date(from);
      d.setDate(d.getDate() + i);
      n += S.days[dayKey(d)] || 0;
    }
    return n;
  };

  const thisWeek = sum(monday, 7);
  const lastMonday = new Date(monday);
  lastMonday.setDate(lastMonday.getDate() - 7);
  const lastWeek = sum(lastMonday, 7);

  const diff = thisWeek - lastWeek;
  const pct = lastWeek === 0 ? (thisWeek > 0 ? 100 : 0) : Math.round((diff / lastWeek) * 100);
  const max = Math.max(thisWeek, lastWeek, 1);

  return `<div class="wk">
    <div class="wk__row">
      <span class="wk__k">Эта неделя</span>
      <span class="wk__bar"><i style="width:${(thisWeek / max) * 100}%"></i></span>
      <b class="wk__v">${thisWeek}</b>
    </div>
    <div class="wk__row">
      <span class="wk__k">Прошлая</span>
      <span class="wk__bar wk__bar--dim"><i style="width:${(lastWeek / max) * 100}%"></i></span>
      <b class="wk__v">${lastWeek}</b>
    </div>
  </div>
  <div class="wk__res ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">
    ${lastWeek === 0 && thisWeek === 0
      ? 'Пока нет данных за эти недели'
      : diff > 0
        ? `На ${diff} ${plural(diff, 'ответ', 'ответа', 'ответов')} больше, чем на прошлой неделе (+${pct}%)`
        : diff < 0
          ? `На ${-diff} ${plural(-diff, 'ответ', 'ответа', 'ответов')} меньше, чем на прошлой неделе`
          : 'Столько же, сколько на прошлой неделе'}
  </div>`;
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
        <div class="award__ico">${on ? a.icon : '🔒'}</div>
        <div class="award__name">${esc(a.name)}</div>
        <div class="award__text">${esc(a.text)}</div>
        ${on ? `<div class="award__date">${new Date(S.achievements[a.id]).toLocaleDateString('ru-RU')}</div>` : ''}
      </div>`;
    }).join('')}
  </div>`;
}

/* ─────────────── экран «Я» ─────────────── */

function screenMe() {
  const lv = levelInfo(S.xp);
  const total = S.stats.totalAnswers;
  const acc = total ? Math.round((S.stats.correct / total) * 100) : 0;
  const got = Object.keys(S.achievements).length;
  const initial = auth.user?.name?.trim().charAt(0).toUpperCase() || 'У';

  const account = loggedIn()
    ? `<div class="card card--pad who">
        <div class="who__ava">${esc(initial)}</div>
        <div class="who__body">
          <b>${esc(auth.user?.name || 'Пользователь')}</b>
          <i>${esc(auth.user?.email || '')}</i>
          <span class="synced" role="status"></span>
        </div>
      </div>
      <div class="card card--pad">
        <p class="muted-note" style="margin:0 0 14px">
          Прогресс сохраняется в аккаунт и переносится между устройствами:
          начали на телефоне — продолжили на компьютере.
        </p>
        <button class="btn btn--ghost" id="sync-now">Сохранить сейчас</button>
        <button class="btn btn--quiet" id="logout">Выйти из аккаунта</button>
        <button class="btn btn--quiet danger" id="del-acc">Удалить аккаунт и данные</button>
      </div>`
    : `<div class="card card--pad">
        <b class="me__h">Аккаунт</b>
        <p class="muted-note">Сейчас прогресс хранится только в этом телефоне.
        Аккаунт позволит переносить его между устройствами и не потерять
        при очистке браузера.</p>
        <button class="btn btn--primary" id="to-auth">Войти или создать аккаунт</button>
      </div>`;

  return `<button class="icon back" id="back-today">‹</button>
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
      <span>Звуки и вибрация</span>
      <input type="checkbox" id="sound" ${S.settings.sound !== false ? 'checked' : ''}>
    </label>
    <button class="btn btn--quiet" id="redo-onboard">Пройти знакомство заново</button>
    <button class="btn btn--quiet" id="to-qr">QR-код для установки</button>
    <button class="btn btn--quiet" id="export">Скачать прогресс файлом</button>
    <button class="btn btn--quiet" id="import">Загрузить прогресс из файла</button>
    <input type="file" id="import-file" accept=".json,application/json" style="display:none">
    <button class="btn btn--quiet danger" id="reset">Сбросить весь прогресс</button>
  </div>

  <h2 class="sect">Установка на телефон</h2>
  <div class="card card--pad">
    <p class="muted-note" style="margin:0 0 12px">Приложение ставится на домашний экран: своя иконка, полный экран, работа без интернета.</p>
    <button class="btn btn--ghost" id="install-app" style="display:none">Установить приложение</button>
    <p class="muted-note" id="install-hint" style="display:none;margin:0">
      Android: Chrome предложит установку сам — меню «⋮» → «Установить приложение».
      iPhone: Safari → «Поделиться» → «На экран Домой».
      QR-код для сканирования — <a href="qr.html" style="color:var(--accent)">здесь</a>.
    </p>
  </div>

  <h2 class="sect">Магазин</h2>
  <div class="card card--pad">
    <p class="muted-note" style="margin:0 0 12px">У вас 💎 <b style="color:var(--text)">${S.gems || 0}</b>. Гемы даются за верные ответы, уроки, задания и фокус.</p>
    <div class="shop">
      <div class="shop__i">
        <div class="shop__ico">❤️</div>
        <div class="shop__body">
          <b>Восстановить сердечки</b>
          <i>Сразу 5 из 5</i>
        </div>
        <button class="shop__buy" id="buy-hearts" ${heartsNow() >= 5 ? 'disabled' : ''}>30 💎</button>
      </div>
    </div>
  </div>

  <h2 class="sect">Лига недели</h2>
  <div class="card card--pad">
    <p class="muted-note" style="margin:0 0 12px">Соревнование по опыту за неделю. Нужен аккаунт — таблица считается на сервере между всеми игроками.</p>
    <button class="btn btn--ghost" id="to-league">Открыть лигу</button>
  </div>

  <h2 class="sect">О приложении</h2>
  <div class="card card--pad muted-note">
    <p style="margin:0 0 10px"><b style="color:var(--text)">SkillUp</b> — короткие уроки
    с интервальным повторением. Карточки возвращаются по алгоритму SM-2:
    то, что вы помните хорошо, показывается реже, а трудное — чаще.</p>
    <p style="margin:0">Работает без интернета. Прогресс хранится в телефоне,
    а с аккаунтом — ещё и на сервере.</p>
  </div>`;
}

/* ─────────────── занятие карточками ─────────────── */

function startSession(nextId) {
  /* Практика — только карточки, у которых подошёл срок повторения.
     Новые карточки изучаются в уроках, а не «в лоб». */
  const due = dueCards();
  if (!due.length) {
    tab = 'skills';
    if (nextId) lessonView = { id: nextId, reading: false };
    render();
    return;
  }
  session = { queue: due, index: 0, revealed: false, correct: 0, wrong: 0, gems: 0, startedAt: Date.now() };
  render();
}

/* Сохраняем знаки, влияющие на смысл числа, кода или сокращения. */
const normAns = (s) => String(s ?? '').normalize('NFKC').toLowerCase()
  .replace(/ё/g, 'е').replace(/[‘’]/g, "'").replace(/[‐‑–—−]/g, '-')
  .trim().replace(/[.!?…]+$/u, '').replace(/\s*([,\[\]])\s*/g, '$1')
  .replace(/\s+/g, ' ');

function checkAnswer(given, accept) {
  const answer = normAns(given);
  return !!answer && accept.some((variant) => normAns(variant) === answer);
}

/** Оценка ответа любого типа: верно → q=4, ошибка → q=1 и минус сердечко. */
function gradeAnswer(ok, picked) {
  if (session.answer) return;
  const item = session.queue[session.index];
  const fresh = !S.cards[item.id];
  if (ok) {
    session.correct++;
    if (fresh) session.gems = (session.gems || 0) + 1;
  } else {
    session.wrong++;
    spendHeart();
  }
  review(item.id, ok ? 4 : 1);
  session.answer = { ok, picked };
  if (!ok) session.queue.push(item);   // ошибся — карточка вернётся в конце занятия
  /* отклик: звук и лёгкая вибрация на ошибке (Android) */
  if (ok) snd.ok(); else { snd.bad(); try { if (S.settings.sound) navigator.vibrate?.(60); } catch (e) {} }
  /* сердечки кончились — занятие на паузе с экраном восстановления */
  if (S.hearts <= 0) screen = 'nohearts';
  render();
  document.querySelector('#next, #hearts-continue, #hearts-quit')?.focus({ preventScroll: true });
}

/** Плашка результата с правильным ответом и объяснением. */
function feedbackHtml(ok, card) {
  const right = card.options ? esc(card.options[card.a]) : (card.a != null ? esc(card.a) : '');
  const sound = canSpeakAnswer(card)
    ? ' <button class="speak" id="speak" aria-label="Произнести ответ">🔊</button>' : '';
  return `<div class="fb ${ok ? 'fb--ok' : 'fb--bad'}" role="status">
    <b>${ok ? 'Верно!' : 'Неверно'}</b>
    ${!ok && card.type === 'type' ? `<span class="fb__ex">Ваш ответ: ${esc(session.answer.picked)}</span>` : ''}
    ${!ok && right ? ` — правильный ответ: <b>${right}</b>${sound}` : (ok && sound ? sound : '')}
    ${card.explain ? `<span class="fb__ex">${esc(card.explain)}</span>` : ''}
  </div>
  <button class="btn btn--primary" id="next">Продолжить</button>`;
}

/** Содержимое карточки зависит от типа вопроса. */
function sessionBody(item) {
  const card = item.card || {};
  const type = card.type || 'flip';
  const ans = session.answer || null;

  if (type === 'choice') {
    /* варианты перемешиваются, но порядок запоминается: при повторной
       отрисовке этой же карточки (плашка результата) кнопки не прыгают */
    const key = item.id + '#' + session.index;
    if (!session.optMap || session.optMap.key !== key) {
      const order = (card.options || []).map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      session.optMap = { key, order };
    }
    const opts = session.optMap.order.map((origI) => {
      const o = card.options[origI];
      let cls = 'choice__b';
      if (ans) {
        if (origI === card.a) cls += ' is-right';
        else if (origI === ans.picked) cls += ' is-wrong';
        else cls += ' is-dim';
      }
      return `<button class="${cls}" data-opt="${origI}" ${ans ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('');
    return `<h1 class="flip__q" tabindex="-1">${esc(card.q)}</h1>
      <div class="choice">${opts}</div>
      ${ans ? feedbackHtml(ans.ok, card) : ''}`;
  }

  if (type === 'type') {
    return `<h1 class="flip__q" tabindex="-1">${esc(card.q)}</h1>
      ${ans ? '' : `
        <form id="answer-form">
          <label for="ans-in" class="field-label">Ваш ответ</label>
          <input class="ans-input" id="ans-in" type="text" autocomplete="off"
            autocapitalize="off" spellcheck="false" placeholder="Введите ответ" required>
          <button class="btn btn--primary" id="check">Проверить</button>
        </form>`}
      ${ans ? feedbackHtml(ans.ok, card) : ''}`;
  }

  if (type === 'build') {
    /* плитки-слова как в Duolingo: собираем фразу постукиванием.
       Порядок плиток перемешивается и запоминается, чтобы при
       перерисовке карточки они не прыгали. */
    const key = item.id + '#' + session.index;
    if (!session.build || session.build.key !== key) {
      const order = (card.parts || []).map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      session.build = { key, order, chosen: [] };
    }
    const chosen = session.build.chosen;
    const answerRow = chosen
      .map((origI) => `<button class="tile tile--in" data-back="${origI}" ${ans ? 'disabled' : ''}>${esc(card.parts[origI])}</button>`).join('');
    const pool = session.build.order
      .filter((origI) => !chosen.includes(origI))
      .map((origI) => `<button class="tile" data-pool="${origI}">${esc(card.parts[origI])}</button>`).join('');
    return `<h1 class="flip__q" tabindex="-1">${esc(card.q)}</h1>
      <div class="tiles">
        <div class="tiles__row" aria-label="Ваш ответ">${answerRow || '<span class="tiles__empty">Выберите слова в нужном порядке</span>'}</div>
        ${pool && !ans ? `<div class="tiles__row tiles__pool" aria-label="Доступные слова">${pool}</div>` : ''}
      </div>
      ${ans ? '' : `<button class="btn btn--primary" id="check-build" ${chosen.length === card.parts.length ? '' : 'disabled'}>Проверить</button>`}
      ${ans ? feedbackHtml(ans.ok, card) : ''}`;
  }

  /* flip — честная самопроверка */
  return `<h1 class="flip__q" tabindex="-1">${esc(card.q)}</h1>
    ${session.revealed
      ? `<div class="flip__a" tabindex="-1">${esc(card.a)}${canSpeakAnswer(card) ? ' <button class="speak" id="speak" aria-label="Произнести ответ">🔊</button>' : ''}</div>
         <div class="flip__hint">${esc(card.hint || '')}</div>`
      : `<button class="btn btn--primary" id="reveal">Показать ответ</button>`}`;
}

function screenSession() {
  const item = session.queue[session.index];
  if (!item) return sessionDone();

  const pct = Math.round((session.index / session.queue.length) * 100);
  const st = S.cards[item.id];
  const isNew = !st;
  const type = (item.card && item.card.type) || 'flip';
  const typeLabel = type === 'choice' ? 'выбор' : type === 'type' ? 'ввод'
    : type === 'build' ? 'собери фразу' : 'самопроверка';

  return `<div class="sess">
    <div class="sess__top">
      <button class="icon" id="quit" aria-label="Выйти из занятия">✕</button>
      <div class="sess__bar" role="progressbar" aria-label="Прогресс занятия" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
      <div class="sess__count"><span class="hearts" aria-label="Сердечки: ${heartsNow()}">♥ ${heartsNow()}</span> <span>${session.index + 1} / ${session.queue.length}</span></div>
    </div>

    <div class="sess__skill">
      ${item.skill.icon} ${esc(item.skill.name)} · ${esc(item.lesson.title)}
      ${isNew ? '<span class="tag">новая</span>' : ''}
      <span class="tag">${typeLabel}</span>
    </div>

    <div class="flip ${type === 'flip' && session.revealed ? 'is-open' : ''}" id="flip">
      ${sessionBody(item)}
    </div>

    ${type === 'flip' && session.revealed ? `
      <div class="rate">
        <div class="rate__label">Насколько легко вспомнилось?</div>
        <div class="rate__row">
          <button class="rate__b rate__b--bad" data-q="1">Забыл</button>
          <button class="rate__b rate__b--hard" data-q="3">Сложно</button>
          <button class="rate__b rate__b--good" data-q="4">Хорошо</button>
          <button class="rate__b rate__b--easy" data-q="5">Легко</button>
        </div>
      </div>` : ''}
  </div>`;
}

function finishSession() {
  if (session.finished) return;
  const minutes = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
  const lessonId = session.isLesson ? session.queue[0].lesson.id : null;
  const first = lessonId && !S.lessons[lessonId];
  if (lessonId) completeLesson(lessonId, session.wrong, minutes);
  else addMinutes(minutes);
  session.finished = { minutes, xp: session.correct * 5 + (first ? 40 : 0),
    gems: (session.gems || 0) + (first ? 10 : 0) };
}

function advanceSession() {
  session.index++;
  session.revealed = false;
  session.answer = null;
  render();
  document.querySelector('.flip__q, #done, #hearts-quit')?.focus({ preventScroll: true });
}

function sessionDone() {
  finishSession();
  const { minutes, xp, gems } = session.finished;
  const cards = new Set(session.queue.map((item) => item.id)).size;
  const total = session.correct + session.wrong;
  const acc = total ? Math.round((session.correct / total) * 100) : 0;
  return `<div class="done">
    <div class="done__ico">🎉</div>
    <h1 class="h1">Занятие завершено</h1>
    <p class="lead">${cards} ${plural(cards, 'карточка', 'карточки', 'карточек')} · ${minutes} мин</p>
    <div class="grid3">
      ${statCard(session.correct, 'верно')}
      ${statCard(session.wrong, 'ошибок')}
      ${statCard(acc + '%', 'точность')}
    </div>
    <div class="done__gain">+${xp} XP${gems ? ` · +${gems} 💎` : ''}</div>
    <button class="btn btn--primary" id="done">Продолжить</button>
  </div>`;
}

/* Пауза, когда кончились сердечки. Занятие не теряется:
   после восстановления продолжаем с той же карточки. */
function screenNoHearts() {
  const canBuy = (S.gems || 0) >= 30;
  const ready = heartsNow() > 0;
  const minutes = HEART_REFILL_MS / 60000;
  return `<div class="done">
    <div class="done__ico">💔</div>
    <h1 class="h1">${ready ? 'Можно продолжить' : 'Сердечки закончились'}</h1>
    <p class="lead">${ready ? 'Сердечко восстановилось. Продолжите с той же карточки.' : `Одно сердечко восстанавливается за ${minutes} минут. Занятие поставлено на паузу.`}</p>
    ${ready ? '<button class="btn btn--primary" id="hearts-continue">Продолжить занятие</button>'
      : canBuy ? '<button class="btn btn--primary" id="hearts-buy">Восстановить за 30 💎</button>' : ''}
    <button class="btn btn--quiet" id="hearts-quit">Завершить занятие</button>
  </div>`;
}

/* ─────────────── урок ─────────────── */

function screenLesson() {
  const skill = SKILLS.find((s) => s.lessons.some((l) => l.id === lessonView.id));
  const lesson = skill.lessons.find((l) => l.id === lessonView.id);
  const done = !!S.lessons[lesson.id];

  if (!lessonView.reading) {
    return `<div class="lesson-view">
      <button class="icon back" id="back" aria-label="Назад">‹</button>
      <div class="sess__skill">${skill.icon} ${esc(skill.name)}</div>
      <h1 class="h1">${esc(lesson.title)}</h1>
      <div class="lead">${lesson.minutes} мин · ${lesson.cards.length} ${plural(lesson.cards.length, 'карточка', 'карточки', 'карточек')}</div>
      <div class="card card--pad theory">${lesson.theory.split('\n').map((part) => `<p>${esc(part)}</p>`).join('')}</div>
      <button class="btn btn--primary" id="begin">${done ? 'Повторить карточки' : 'Перейти к карточкам'}</button>
    </div>`;
  }
  return screenSession();
}

/* ─────────────── отрисовка ─────────────── */

function render() {
  const nav = document.querySelector('.nav');
  const accessible = S.settings.onboarded && loggedIn() && screen !== 'auth';
  const immersive = !!(session || lessonView);
  nav.hidden = !accessible || immersive;
  const page = !accessible ? 'welcome' : immersive ? 'study' : screen || tab;
  if (document.body.dataset.page !== page || lessonView && !lessonView.reading) window.scrollTo(0, 0);
  document.body.dataset.page = page;
  if (session && session.index < session.queue.length && !heartsNow()) screen = 'nohearts';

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

  if (screen === 'nohearts') {
    app.innerHTML = screenNoHearts();
    bind();
  } else if (screen === 'league') {
    app.innerHTML = screenLeague();
    bind();
  } else if (screen === 'focus') {
    app.innerHTML = screenFocus();
    bind();
  } else if (screen === 'auth') {
    app.innerHTML = screenAuth();
    bindAuth();
  } else if (lessonView) {
    app.innerHTML = screenLesson();
    bind();
  } else if (session) {
    app.innerHTML = session.index >= session.queue.length ? sessionDone() : screenSession();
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
      lessonView = { id: b.dataset.lesson, reading: false };
      render();
    });
  });

  on('#begin', 'click', () => {
    const skill = SKILLS.find((s) => s.lessons.some((l) => l.id === lessonView.id));
    const lesson = skill.lessons.find((l) => l.id === lessonView.id);
    const queue = lesson.cards.map((card, i) => ({
      id: `${lesson.id}#${i}`, card, lesson, skill,
    }));
    session = { queue, index: 0, revealed: false, correct: 0, wrong: 0, gems: 0, startedAt: Date.now(), isLesson: true };
    lessonView.reading = true;
    render();
  });

  on('#back', 'click', () => { lessonView = null; render(); });

  on('#reveal', 'click', () => {
    session.revealed = true;
    render();
    document.querySelector('.flip__a')?.focus();
  });

  /* выбор варианта — оценка автоматическая */
  document.querySelectorAll('[data-opt]').forEach((b) => {
    b.addEventListener('click', () => {
      gradeAnswer(Number(b.dataset.opt) === session.queue[session.index].card.a, Number(b.dataset.opt));
    });
  });

  /* ввод ответа — сверяем с допустимыми формулировками */
  on('#answer-form', 'submit', (e) => {
    e.preventDefault();
    const item = session.queue[session.index];
    const given = (document.getElementById('ans-in') || {}).value || '';
    if (!given.trim()) return;
    gradeAnswer(checkAnswer(given, item.card.accept || []), given);
  });

  /* плитки-слова: в ответ и обратно */
  document.querySelectorAll('[data-pool]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!session.build) return;
      session.build.chosen.push(Number(b.dataset.pool));
      render();
      document.querySelector('[data-pool], #check-build')?.focus();
    });
  });
  document.querySelectorAll('[data-back]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!session.build) return;
      const i = Number(b.dataset.back);
      const idx = session.build.chosen.lastIndexOf(i);
      if (idx >= 0) session.build.chosen.splice(idx, 1);
      render();
      document.querySelector(`[data-pool="${i}"]`)?.focus();
    });
  });
  on('#check-build', 'click', () => {
    const item = session.queue[session.index];
    if (session.build?.chosen.length !== item.card.parts.length) return;
    const joined = session.build.chosen.map((i) => item.card.parts[i]).join(' ');
    gradeAnswer(checkAnswer(joined, [item.card.a, ...(item.card.accept || [])]), joined);
  });

  /* дальше — к следующей карточке */
  on('#next', 'click', advanceSession);

  /* сердечки кончились: восстановить за гемы или завершить */
  on('#hearts-continue', 'click', () => {
    if (!heartsNow()) return;
    screen = null;
    render();
    document.querySelector('#next, .flip__q')?.focus();
  });
  on('#hearts-buy', 'click', () => {
    if ((S.gems || 0) < 30) { toast('Не хватает гемов', 'info'); return; }
    S.gems -= 30;
    S.hearts = HEARTS_MAX;
    S.heartsAt = Date.now();
    save();
    screen = null;
    render();
    toast('Сердечки восстановлены — продолжаем!', 'quest');
  });
  on('#hearts-quit', 'click', () => {
    session = null;
    lessonView = null;
    screen = null;
    tab = 'today';
    render();
  });

  on('#quit', 'click', () => { session = null; lessonView = null; render(); });

  on('#done', 'click', () => {
    lessonView = null;
    session = null;
    render();
  });

  document.querySelectorAll('[data-q]').forEach((b) => {
    b.addEventListener('click', () => {
      const q = Number(b.dataset.q);
      const item = session.queue[session.index];
      const fresh = !S.cards[item.id];
      if (q >= 3) { session.correct++; if (fresh) session.gems = (session.gems || 0) + 1; snd.ok(); }
      else { session.wrong++; spendHeart(); snd.bad(); try { if (S.settings.sound) navigator.vibrate?.(60); } catch (e) {} }
      review(item.id, q);
      /* ошибся — вернуть карточку в конец очереди этого занятия */
      if (q < 3) session.queue.push(item);
      advanceSession();
    });
  });

  on('#goal', 'input', (e) => {
    S.settings.goal = Number(e.target.value);
    document.getElementById('goalVal').textContent = S.settings.goal;
    save();
  });

  on('#remind', 'change', (e) => {
    S.settings.reminder = e.target.checked;
    save();
    if (e.target.checked) askNotify();
  });

  on('#sound', 'change', (e) => { S.settings.sound = e.target.checked; save(); });

  /* загрузка прогресса из файла — перенос между устройствами без аккаунта */
  on('#import', 'click', () => {
    const f = document.getElementById('import-file');
    if (f) f.click();
  });
  on('#import-file', 'change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const p = JSON.parse(rd.result);
        if (!validProgressFile(p)) throw new Error('Формат файла');
        applyProgress(p);
        if (p.wrongDays) S.wrongDays = p.wrongDays;
        if (isCount(p.lateSessions)) S.lateSessions = p.lateSessions;
        if (isCount(p.earlySessions)) S.earlySessions = p.earlySessions;
        save();
        render();
        toast('Прогресс загружен', 'quest');
      } catch (err) {
        toast('Файл не похож на прогресс SkillUp', 'info');
      }
    };
    rd.readAsText(file);
  });

  on('#reset', 'click', async () => {
    if (!isOnline()) { toast('Подключитесь к сети, чтобы сбросить прогресс в аккаунте', 'info'); return; }
    if (confirm('Сбросить прогресс на устройстве и в аккаунте? Это нельзя отменить.')) {
      const before = await syncNow();
      if (!before.ok) { toast(before.error || 'Дождитесь окончания синхронизации', 'info'); return; }
      resetLocalProgress();
      const result = await syncNow();
      render();
      toast(result.error || 'Прогресс сброшен', 'info');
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

  /* ── лига и магазин ── */
  on('#to-league', 'click', () => {
    screen = 'league';
    leagueData = null;
    render();
    loadLeague();
  });
  on('#league-refresh', 'click', () => {
    leagueData = null;
    render();
    loadLeague();
  });
  on('#buy-hearts', 'click', () => {
    if ((S.gems || 0) < 30) { toast('Не хватает гемов', 'info'); return; }
    S.gems -= 30;
    S.hearts = HEARTS_MAX;
    S.heartsAt = Date.now();
    save();
    render();
    toast('Сердечки восстановлены!', 'quest');
  });

  /* озвучка фразы */
  on('#speak', 'click', () => {
    const item = session.queue[session.index];
    if (item && typeof item.card.a === 'string') speak(item.card.a);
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
    return;
  }
  const p = await Notification.requestPermission();
  if (p === 'granted') toast('Напоминание включено', 'quest');
  else toast('Разрешение не выдано', 'info');
}

/** Проверяем раз в минуту: если время подошло и сегодня не занимались — напоминаем. */
setInterval(async () => {
  if (!loggedIn() || !S.settings.reminder || window.Notification?.permission !== 'granted') return;
  const now = new Date();
  const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  if (hhmm !== S.settings.reminderTime) return;
  if (S.lastActive === today()) return;
  const key = 'skillup.notified.' + today();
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
    toast(`Фокус завершён: +${focusState.minutes * 4} XP`, 'quest');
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

  return `<button class="icon back" id="back-today">‹</button>
  <h1 class="h1">Режим фокусировки</h1>
  <p class="lead">${m} минут на одну задачу. За завершение — ${m * 4} XP и 5 гемов.</p>

  <div class="focus__ring">
    ${progressRing(percent, 230, 12, 'var(--accent)')}
    <div class="focus__time">
      <b>${focusTime(left)}</b>
      <span>${focusState.running ? 'Идёт фокус' : left === 0 ? 'Фокус завершён' : left < total ? 'На паузе' : 'Можно начинать'}</span>
    </div>
  </div>

  <div class="focus__pick">
    ${[5, 15, 25, 45].map((v) => `<button class="focus__p ${m === v ? 'is-on' : ''}" data-min="${v}">${v} мин</button>`).join('')}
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

/* ─────────────── празднование уровня ─────────────── */

function celebrate(level) {
  const el = document.createElement('div');
  el.className = 'celebrate';
  el.innerHTML = `<div class="celebrate__card">
    <div class="celebrate__stars">✨</div>
    <b>Уровень ${level}!</b>
    <span>Растёте на глазах</span>
  </div>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 1800);
  setTimeout(() => el.remove(), 2500);
  snd.level();
}

/* ─────────────── сессия переживает перезагрузку ─────────────── */

function persistSession() {
  try {
    if (session) {
      const saved = { ...session, queue: session.queue.map((item) => item.id) };
      localStorage.setItem('skillup.session', JSON.stringify({ session: saved, lessonView, tab, screen, mapSkill, owner: S.owner }));
    } else {
      localStorage.removeItem('skillup.session');
    }
  } catch (e) {
    /* приватный режим — просто не сохраняем сессию */
  }
}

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

  /* ─────────────── лига недели ─────────────── */

let leagueData = null;

function screenLeague() {
  const isLogged = loggedIn();
  return `<button class="icon back" id="back-today">‹</button>
  <h1 class="h1">Лига недели</h1>
  <p class="lead">Кто набрал больше опыта за эту неделю — считается с понедельника.</p>
  ${!isLogged
    ? `<div class="card card--pad">
        <p class="muted-note" style="margin:0 0 14px">Лига сравнивает игроков по аккаунтам — войдите, чтобы участвовать. Прогресс при этом останется в телефоне.</p>
        <button class="btn btn--primary" id="to-auth">Войти или создать аккаунт</button>
      </div>`
    : leagueData === null
      ? `<div class="card card--pad"><p class="muted-note" style="margin:0">Загружаем таблицу…</p></div>`
      : leagueData.error
        ? `<div class="card card--pad"><p class="muted-note" style="margin:0">Не удалось загрузить лигу: ${esc(leagueData.error)}</p></div>`
        : leagueRows()}
  ${isLogged ? `<button class="btn btn--quiet" id="league-refresh">Обновить</button>` : ''}`;
}

function leagueRows() {
  const board = (leagueData && leagueData.board) || [];
  if (!board.length) {
    return `<div class="card card--pad"><p class="muted-note" style="margin:0">Пока в лиге пусто — наберите опыт, чтобы появиться в таблице.</p></div>`;
  }
  const medals = ['🥇', '🥈', '🥉'];
  const rows = board.slice(0, 20).map((u, i) => `
    <div class="lg__row ${u.me ? 'is-me' : ''}">
      <span class="lg__pos">${i < 3 ? medals[i] : (i + 1)}</span>
      <span class="lg__name">${esc(u.name)}${u.me ? ' <i>(вы)</i>' : ''}</span>
      <b class="lg__xp">${esc(u.xp)} XP</b>
    </div>`).join('');
  return `<div class="card card--pad lg">
    <div class="lg__head">Игрок · опыт за неделю</div>
    ${rows}
  </div>`;
}

async function loadLeague() {
  try {
    leagueData = await req('/skillup/league');
  } catch (e) {
    leagueData = { error: e.message };
  }
  if (screen === 'league') render();
}

/* ─────────────── озвучка ─────────────── */

function speak(text, lang) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang || (/[A-Za-z]{3,}/.test(text) ? 'en-US' : 'ru-RU');
    u.rate = 0.88;
    window.speechSynthesis.speak(u);
  } catch (e) {
    /* без синтеза речи приложение работает как раньше */
  }
}

function canSpeakAnswer(card) {
  return session.queue[session.index].skill.id === 'english' &&
    typeof card.a === 'string' && /[a-z]/i.test(card.a) && !/[а-яё]/i.test(card.a);
}

/* ─────────────── запуск ─────────────── */

/* Сессия, прерванная перезагрузкой, восстанавливается */
try {
  if (loggedIn() && !S.owner) {
    S.owner = accountId(auth.user);
    save(S.xp > 0);
  }
  const saved = JSON.parse(localStorage.getItem('skillup.session') || 'null');
  if (loggedIn() && saved?.session && (!saved.owner || saved.owner === S.owner)) {
    const cards = new Map(SKILLS.flatMap((skill) => skill.lessons.flatMap((lesson) =>
      lesson.cards.map((card, index) => {
        const id = `${lesson.id}#${index}`;
        return [id, { id, card, lesson, skill }];
      }))));
    const queue = saved.session.queue.map((item) => cards.get(typeof item === 'string' ? item : item.id));
    if (queue.length && queue.every(Boolean) && saved.session.index >= 0 && saved.session.index <= queue.length) {
      session = { ...saved.session, queue };
      if (typeof saved.session.queue[0] !== 'string') {
        session.optMap = null;
        session.build = null;
        if (session.answer && typeof session.answer.picked === 'number') session.answer.picked = null;
      }
      lessonView = saved.lessonView || null;
      tab = saved.tab || tab;
      mapSkill = saved.mapSkill || null;
      screen = saved.screen || null;
    }
  }
  localStorage.removeItem('skillup.session');
} catch (e) {
  /* повреждённая сессия — начинаем заново */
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
setInterval(() => {
  if (screen === 'nohearts' && heartsNow() && !document.querySelector('#hearts-continue')) render();
}, 1000);

render();
if (loggedIn()) {
  if (isOnline()) syncNow().then((result) => {
    if (result.ok && !session && !lessonView && !screen && tab === 'today') render();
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
