/* Уроки и повторение SkillUp. Идентификатор задания совпадает с ключом прогресса. */

const STUDY_FORMAT = 2;
const PRACTICE_SIZE = 10;

function newSession(queue, isLesson = false) {
  return { queue, index: 0, correct: 0, wrong: 0, earnedXp: 0, gems: 0, startedAt: Date.now(), isLesson };
}

function startSession(nextId) {
  if (session?.paused) {
    resumeSession();
    return;
  }
  const due = dueCards();
  if (!due.length) {
    if (nextId) { beginLesson(nextId); return; }
    tab = 'skills';
    render();
    return;
  }
  startPractice(due);
}

function resumeSession() {
  session.paused = false;
  screen = null;
  render();
  focusStudy();
}

function pauseSession() {
  if (!session.index && !session.answer && !session.draft && session.selection == null && !session.chosen?.length) {
    session = null;
    render();
    document.querySelector('.mnode.is-target, .lesson.is-current, #hard-go, #start')?.focus({ preventScroll: true });
    return;
  }
  session.paused = true;
  screen = null;
  tab = 'today';
  render();
  document.querySelector('#start')?.focus();
}

function startPractice(queue, mode = 'due') {
  if (!queue.length) return;
  if (session?.paused && !confirm('Начать другое занятие? Уже отмеченные ответы сохранятся.')) return;
  session = newSession(queue.slice(0, mode === 'mistakes' ? 3 : PRACTICE_SIZE));
  session.mode = mode;
  screen = null;
  render();
  focusStudy();
}

function focusStudy() {
  document.querySelector('.study-question, #done')?.focus({ preventScroll: true });
}

function beginLesson(id) {
  const { skill, lesson } = getLesson(id);
  if (session?.paused) {
    if (session.isLesson && session.queue[0].lesson.id === lesson.id) { resumeSession(); return; }
    if (!confirm('Начать другой урок? Уже отмеченные ответы сохранятся.')) return;
  }
  const queue = lesson.cards.map((card, i) => ({ id: `${lesson.id}#${i}`, card, lesson, skill }));
  if (lesson.guide.first) queue.unshift(...queue.splice(lesson.guide.first, 1));
  screen = null;
  session = newSession(queue, true);
  render();
  focusStudy();
}

function getLesson(id) {
  const skill = SKILLS.find((item) => item.lessons.some((lesson) => lesson.id === id));
  return { skill, lesson: skill.lessons.find((lesson) => lesson.id === id) };
}

const normAns = (s) => String(s ?? '').normalize('NFKC').toLowerCase()
  .replace(/ё/g, 'е').replace(/[‘’]/g, "'").replace(/[‐‑–—−]/g, '-')
  .trim().replace(/[.!?…]+$/u, '').replace(/\s*([,\[\]])\s*/g, '$1')
  .replace(/\s+/g, ' ');

function checkAnswer(given, accept) {
  const answer = normAns(given);
  return !!answer && accept.some((variant) => normAns(variant) === answer);
}

function shuffledIndices(length) {
  const order = Array.from({ length }, (_, index) => index);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function gradeAnswer(ok, picked) {
  if (session.answer) return;
  const item = session.queue[session.index];
  const xpBefore = S.xp, gemsBefore = S.gems;
  if (ok) {
    session.correct++;
    snd.ok();
  } else {
    session.queue.push(item);
    if (picked !== null) {
      session.wrong++;
      snd.bad();
      if (S.settings.sound) {
        try { navigator.vibrate?.(60); } catch {}
      }
    } else session.skipped = (session.skipped || 0) + 1;
  }
  if (picked !== null) review(item.id, ok ? 4 : 1, item.skill.id);
  session.earnedXp = (session.earnedXp || 0) + S.xp - xpBefore;
  session.gems += S.gems - gemsBefore;
  session.answer = { ok, picked };
  render();
  document.getElementById('next').focus({ preventScroll: true });
  document.querySelector('.study-feedback')?.scrollIntoView({ block: 'nearest' });
}

function exerciseAnswer(card) {
  return card.type === 'choice' ? card.options[card.a] : card.a;
}

function studyFeedback(item) {
  const { ok, picked } = session.answer;
  const { card } = item;
  const answer = exerciseAnswer(card);
  return `<div class="study-feedback ${ok ? 'is-correct' : picked === null ? 'is-explained' : 'is-incorrect'}">
    <div role="status">
      <strong>${ok ? 'Верно' : 'Разберём ответ'}</strong>
      ${!ok ? `<p>Правильный ответ: <b>${esc(answer)}</b></p>` : ''}
      ${!ok && picked != null && card.type !== 'choice' ? `<p class="study-your-answer">Ваш ответ: ${esc(picked)}</p>` : ''}
      <p>${esc(card.explain)}</p>
    </div>

  </div>
  <button type="button" class="btn btn--primary" id="next">Продолжить</button>`;
}

function choiceField(card) {
  session.order ??= shuffledIndices(card.options.length);
  return `<fieldset class="study-options" aria-labelledby="exercise-title" ${session.answer ? 'disabled' : ''}>
    ${session.order.map((index) => {
      const picked = session.answer?.picked === index;
      const feedback = !session.answer ? '' : index === card.a ? ' is-right' : picked ? ' is-wrong' : '';
      return `<label class="study-option${feedback}">
        <input type="radio" name="option" value="${index}" data-opt="${index}" ${session.selection === index ? 'checked' : ''}>
        <span class="study-option__text">${esc(card.options[index])}</span>
      </label>`;
    }).join('')}
  </fieldset>`;
}

function buildField(card) {
  session.order ??= shuffledIndices(card.parts.length);
  session.chosen ??= [];
  const chosen = session.chosen.map((index) =>
    `<button type="button" class="tile tile--in" data-back="${index}" ${session.answer ? 'disabled' : ''}>${esc(card.parts[index])}</button>`).join('');
  const pool = session.order.filter((index) => !session.chosen.includes(index)).map((index) =>
    `<button type="button" class="tile" data-pool="${index}">${esc(card.parts[index])}</button>`).join('');
  return `<div class="tiles">
    <div class="tiles__row" aria-label="Ваш ответ">${chosen || '<span class="tiles__empty">Здесь появятся выбранные слова</span>'}</div>
    ${pool && !session.answer ? `<div class="tiles__row tiles__pool" aria-label="Доступные слова">${pool}</div>` : ''}
  </div>`;
}

function textField() {
  if (session.answer) return '';
  return `<label for="ans-in" class="field-label">Ваш ответ</label>
    <input class="ans-input" id="ans-in" name="answer" type="text" autocomplete="off"
      autocapitalize="off" spellcheck="false" maxlength="200" value="${esc(session.draft || '')}" placeholder="Введите ответ">`;
}

function answerReady(card) {
  if (card.type === 'choice') return session.selection != null;
  if (card.type === 'build') return session.chosen?.length === card.parts.length;
  return !!session.draft?.trim();
}

function screenSession() {
  const item = session.queue[session.index];
  if (!item) return sessionDone();

  const { card } = item;
  const total = new Set(session.queue.map((entry) => entry.id)).size;
  const pending = new Set(session.queue.slice(session.index + Number(!!session.answer?.ok)).map((entry) => entry.id)).size;
  const done = total - pending;
  const guide = session.isLesson && session.index === 0 && !session.answer ? item.lesson.guide : null;
  const instruction = { choice: 'Выберите ответ', type: 'Введите ответ' }[card.type];
  const body = card.type === 'choice' ? choiceField(card) : card.type === 'build' ? buildField(card) : textField();

  return `<div class="study">
    <header class="study-header">
      <button class="icon" id="quit" aria-label="Приостановить занятие" title="Приостановить"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#x"></use></svg></button>
      <div class="study-progress">
        <div class="study-progress__label"><span>${session.index >= total ? 'Работа над ошибками' : session.isLesson ? 'Упражнения' : session.mode === 'mistakes' ? 'Мои повторы' : 'Повторение'}</span><b>${done} / ${total}</b></div>
        <div class="sess__bar" role="progressbar" aria-label="Решено заданий" aria-valuenow="${done}" aria-valuemax="${total}"><i style="width:${done / total * 100}%"></i></div>
      </div>
    </header>

    <form class="study-form" id="answer-form">
      <div class="study-exercise">
        <div class="study-context">${esc(item.skill.name)} <span aria-hidden="true">·</span> ${esc(item.lesson.title)}</div>
        ${guide ? `<aside class="lesson-example" aria-label="Пример к заданию">
          <h2>${esc(guide.idea)}</h2>
          ${item.skill.id === 'code' ? `<pre class="study-code"><code>${esc(guide.example)}</code></pre>` : `<p>${esc(guide.example)}</p>`}
          <p class="lesson-takeaway">${esc(guide.takeaway)}</p>
        </aside>` : ''}
        ${instruction ? `<p class="study-instruction">${instruction}</p>` : ''}
        <h1 class="study-question" id="exercise-title" tabindex="-1">${esc(card.q)}</h1>
        ${card.code ? `<pre class="study-code"><code>${esc(card.code)}</code></pre>` : ''}
        ${body}
      </div>
      <div class="study-actions">
        ${session.answer ? studyFeedback(item) : `<div class="study-actions__buttons">
          <button type="button" class="btn btn--ghost" id="skip-answer">Разобрать</button>
          <button type="submit" class="btn btn--primary" id="check" ${answerReady(card) ? '' : 'disabled'}>Проверить</button>
        </div>`}
      </div>
    </form>
  </div>`;
}

function finishSession() {
  if (session.finished) return;
  const minutes = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
  const lessonId = session.isLesson ? session.queue[0].lesson.id : null;
  const xpBefore = S.xp, gemsBefore = S.gems;
  if (lessonId) completeLesson(lessonId, session.wrong + (session.skipped || 0), minutes);
  else addMinutes(minutes);
  session.finished = { minutes, xp: (session.earnedXp ?? session.correct * 5) + S.xp - xpBefore,
    gems: (session.gems || 0) + S.gems - gemsBefore };
}

function clearExercise() {
  session.answer = null;
  session.order = null;
  session.selection = null;
  session.chosen = null;
  session.draft = '';
}

function persistSession() {
  if (!S.owner) return;
  const key = 'skillup.session.' + S.owner;
  try {
    if (!session) {
      localStorage.removeItem(key);
      return;
    }
    const saved = { ...session, queue: session.queue.map((entry) => entry.id) };
    localStorage.setItem(key, JSON.stringify({
      format: STUDY_FORMAT, session: saved, tab, screen, mapSkill, owner: S.owner,
    }));
  } catch {}
}

function restoreSession(allowLegacy = false) {
  const key = 'skillup.session.' + S.owner;
  const legacyKey = 'skillup.session';
  try {
    const current = localStorage.getItem(key);
    const legacy = !current && allowLegacy ? localStorage.getItem(legacyKey) : null;
    const saved = JSON.parse(current || legacy || 'null');
    if (!saved?.session || (saved.owner && saved.owner !== S.owner)) return;
    const index = saved.session.index;
    const cards = new Map(SKILLS.flatMap((skill) => skill.lessons.flatMap((lesson) =>
      lesson.cards.map((card, i) => {
        const id = `${lesson.id}#${i}`;
        return [id, { id, card, lesson, skill }];
      }))));
    const queue = saved.session.queue.map((item) => cards.get(typeof item === 'string' ? item : item.id));
    if (!queue.length || !queue.every(Boolean) || !Number.isInteger(index) || index < 0 || index > queue.length) return;
    session = { ...saved.session, queue };
    if (saved.format !== STUDY_FORMAT) {
      /* Ответ прежнего формата уже учтён. */
      if (session.answer && index < queue.length) session.index++;
      clearExercise();
    }
    tab = saved.tab || tab;
    mapSkill = saved.mapSkill || null;
    if (legacy) {
      persistSession();
      localStorage.removeItem(legacyKey);
    }
  } catch {}
}

function advanceSession() {
  session.index++;
  clearExercise();
  render();
  window.scrollTo(0, 0);
  focusStudy();
}

function sessionDone() {
  finishSession();
  const { minutes, xp, gems } = session.finished;
  const cards = new Set(session.queue.map((item) => item.id)).size;
  const total = session.correct + session.wrong;
  const acc = total ? Math.round((session.correct / total) * 100) : 0;
  const skill = session.queue[0].skill;
  const next = session.isLesson && nextLesson(skill);
  return `<div class="done study-result">
    <div class="study-result__mark" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#check"></use></svg></div>
    <h1 class="h1">${session.isLesson ? 'Урок пройден' : 'Повторение завершено'}</h1>
    <p class="lead">Решено ${cards} из ${cards} · ${minutes} мин</p>
    ${session.mode === 'mistakes' ? `<p class="recap-result">Закреплено в подборке: ${new Set(session.queue.filter(item => S.cards[item.id]?.reps >= 2).map(item => item.id)).size} из ${cards}</p>` : ''}
    <div class="grid3">
      ${statCard(acc + '%', 'точность ответов')}
      ${statCard('+' + xp, 'XP за занятие')}
      ${statCard('+' + gems, 'гемов за занятие')}
    </div>
    ${next ? `<button type="button" class="btn btn--primary" id="study-next-lesson" data-next="${next.id}">Дальше · ${esc(next.title)}</button>` : ''}
    <button type="button" class="btn ${next ? 'btn--ghost' : 'btn--primary'}" id="done">${session.isLesson ? 'К навыкам' : 'На главную'}</button>
  </div>`;
}

function bindStudy(on) {
  on('#quit', 'click', pauseSession);
  on('#hard-go', 'click', () => startPractice(reviewMistakes(tab === 'map' ? mapSkill : null), 'mistakes'));
  on('#done', 'click', () => {
    tab = session.isLesson ? 'skills' : 'today';
    session = null;
    render();
  });
  on('#study-next-lesson', 'click', (event) => {
    session = null;
    tab = 'skills';
    beginLesson(event.currentTarget.dataset.next);
  });

  const item = session && !session.paused && session.queue[session.index];
  if (!item) return;
  const { card } = item;
  const changed = () => {
    const check = document.getElementById('check');
    if (check) check.disabled = !answerReady(card);
    persistSession();
  };

  on('#answer-form', 'change', (event) => {
    if (event.target.name !== 'option') return;
    session.selection = Number(event.target.value);
    changed();
  });
  on('#ans-in', 'input', (event) => {
    session.draft = event.target.value;
    changed();
  });
  on('#answer-form', 'submit', (event) => {
    event.preventDefault();
    const input = event.currentTarget.querySelector('#ans-in');
    if (input) session.draft = input.value;
    if (session.answer || !answerReady(card)) return;
    if (card.type === 'choice') gradeAnswer(session.selection === card.a, session.selection);
    else if (card.type === 'build') {
      const answer = session.chosen.map((i) => card.parts[i]).join(' ');
      gradeAnswer(checkAnswer(answer, [card.a, ...(card.accept || [])]), answer);
    } else gradeAnswer(checkAnswer(session.draft, card.accept), session.draft);
  });
  on('#skip-answer', 'click', () => gradeAnswer(false, null));
  on('#next', 'click', advanceSession);

  for (const button of document.querySelectorAll('[data-pool], [data-back]')) {
    button.addEventListener('click', () => {
      if (session.answer) return;
      if (button.dataset.pool !== undefined) {
        session.chosen.push(Number(button.dataset.pool));
        render();
        document.querySelector('[data-pool], #check')?.focus();
      } else {
        const index = Number(button.dataset.back);
        session.chosen = session.chosen.filter((i) => i !== index);
        render();
        document.querySelector(`[data-pool="${index}"]`)?.focus();
      }
    });
  }
}
