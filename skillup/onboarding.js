/* ═══════════════════════════════════════════════════════════════
   SkillUp — знакомство и вход.

   Знакомство показывается один раз при первом запуске и состоит из
   четырёх шагов: приветствие, как это работает, цель на день и выбор
   навыков. На каждом шаге можно пропустить — тогда приложение
   откроется сразу, а знакомство можно будет пройти позже из профиля.
   ═══════════════════════════════════════════════════════════════ */

let obStep = 0;
let obGoal = 20;
let obPicked = [];

/* ─────────────── знакомство ─────────────── */

function screenOnboarding() {
  const steps = ['welcome', 'how', 'goal', 'skills'];
  const cur = steps[obStep];

  /* полоска прогресса знакомства */
  const dots = steps.map((_, i) => `<i class="ob__dot ${i <= obStep ? 'is-on' : ''}"></i>`).join('');

  if (cur === 'welcome') {
    return `<div class="ob">
      <div class="ob__steps">${dots}</div>
      <div class="ob__logo">
        <div class="ob__mark">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3l5.2 5.6h-2.4V19H9.2V8.6H6.8z" fill="currentColor"/>
          </svg>
        </div>
        <h1 class="ob__title">SkillUp</h1>
      </div>
      <p class="ob__lead">Изучайте новое короткими уроками и возвращайтесь к карточкам, когда их пора повторить.</p>
      <div class="ob__feats">
        <div class="ob__feat"><b>${SKILLS.reduce((n, s) => n + s.lessons.reduce((m, l) => m + l.cards.length, 0), 0)}</b><span>карточек</span></div>
        <div class="ob__feat"><b>${SKILLS.length}</b><span>навыков</span></div>
        <div class="ob__feat"><b>${ACHIEVEMENTS.length}</b><span>наград</span></div>
      </div>
      <button class="btn btn--primary" id="ob-next">Начать</button>
      ${loggedIn()?'':guestGamesButton()}
      <button class="btn btn--quiet" id="ob-skip">Пропустить знакомство</button>
      <p class="ob__note">Знакомство можно пройти позже в профиле</p>
    </div>`;
  }

  if (cur === 'how') {
    const cards = [
      ['📘', 'Короткие уроки', 'Теория на 3–5 минут, сразу за ней — карточки для закрепления'],
      ['🔁', 'Интервальное повторение', 'После удачных ответов карточка будет появляться реже'],
      ['📈', 'Видимый прогресс', 'Опыт, уровни, гемы и карта развития навыков'],
    ];
    return `<div class="ob">
      <div class="ob__steps">${dots}</div>
      <h1 class="ob__h">Как это работает</h1>
      <div class="ob__cards">
        ${cards.map((c, i) => `<div class="ob__card" style="animation-delay:${i * 90}ms">
          <span class="ob__ico">${uiIcon(c[0])}</span>
          <b>${c[1]}</b>
          <span>${c[2]}</span>
        </div>`).join('')}
      </div>
      <button class="btn btn--primary" id="ob-next">Дальше</button>
      <button class="btn btn--quiet" id="ob-back">Назад</button>
    </div>`;
  }

  if (cur === 'goal') {
    const opts = [
      [5, 'Спокойно', '5 карточек в день'],
      [10, 'Обычно', '10 карточек в день'],
      [20, 'Серьёзно', '20 карточек в день'],
      [40, 'Интенсивно', '40 карточек в день'],
    ];
    return `<div class="ob">
      <div class="ob__steps">${dots}</div>
      <h1 class="ob__h">Цель на день</h1>
      <p class="ob__lead2">Сколько карточек готовы проходить ежедневно? Цель всегда можно изменить.</p>
      <div class="ob__opts">
        ${opts.map(([v, name, sub]) => `<button class="ob__opt ${obGoal === v ? 'is-on' : ''}" data-goal="${v}">
          <b>${name}</b><span>${sub}</span>
        </button>`).join('')}
      </div>
      <button class="btn btn--primary" id="ob-next">Дальше</button>
      <button class="btn btn--quiet" id="ob-back">Назад</button>
    </div>`;
  }

  /* выбор навыков */
  return `<div class="ob">
    <div class="ob__steps">${dots}</div>
    <h1 class="ob__h">Что интересно?</h1>
    <p class="ob__lead2">Отметьте навыки, которые хотите развивать. Можно выбрать несколько или все.</p>
    <div class="ob__skills">
      ${SKILLS.map((s) => `<button class="ob__skill ${obPicked.includes(s.id) ? 'is-on' : ''}"
          data-pick="${s.id}" aria-pressed="${obPicked.includes(s.id)}">
        <span class="ob__sico" style="background:${s.color}22;color:${s.color}">${uiIcon(s.icon)}</span>
        <span class="ob__sname">${esc(s.name)}</span>
        <span class="ob__scheck">${obPicked.includes(s.id) ? '✓' : ''}</span>
      </button>`).join('')}
    </div>
    <button class="btn btn--primary" id="ob-done">
      ${obPicked.length === 0 ? 'Начать со всех навыков' : `Поехали · выбрано ${obPicked.length}`}
    </button>
    <button class="btn btn--quiet" id="ob-back">Назад</button>
  </div>`;
}

function bindOnboarding() {
  const on = (sel, fn) => {
    const el = document.querySelector(sel);
    if (el) el.addEventListener('click', fn);
  };

  on('#ob-next', () => { obStep = Math.min(3, obStep + 1); render(); });
  on('#ob-back', () => { obStep = Math.max(0, obStep - 1); render(); });
  on('#guest-games',enterGuestGames);
  on('#ob-skip', finishOnboarding);
  on('#ob-done', finishOnboarding);

  document.querySelectorAll('[data-goal]').forEach((b) => {
    b.addEventListener('click', () => { obGoal = Number(b.dataset.goal); render(); });
  });

  document.querySelectorAll('[data-pick]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.pick;
      obPicked = obPicked.includes(id) ? obPicked.filter((x) => x !== id) : [...obPicked, id];
      render();
    });
  });
}

function finishOnboarding() {
  S.settings.goal = obGoal;
  /* если ничего не выбрали — берём все навыки, иначе приложение
     выглядело бы пустым */
  S.settings.picked = obPicked.length ? obPicked : SKILLS.map((s) => s.id);
  S.settings.onboarded = true;
  save();
  obStep = 0;
  tab = 'today';
  toast('Добро пожаловать в SkillUp!', 'level');
  render();
}

/* ─────────────── вход и регистрация ─────────────── */

/* Вход и регистрация. */

let authMode = 'login';
let authBusy = false;

function screenAuth() {
  const isLogin = authMode === 'login';
  return `<div class="ob auth">
    <div class="auth__brand"><span class="brand-mark" aria-hidden="true"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="ui-icons.svg#trending-up"></use></svg></span>SkillUp</div>
    <h1 class="ob__h" tabindex="-1">${isLogin ? 'Вход в SkillUp' : 'Создать аккаунт'}</h1>
    <p class="ob__lead2">${isLogin
      ? 'Войдите, чтобы открыть уроки и свой прогресс.'
      : 'С аккаунтом можно продолжить обучение на другом устройстве.'}</p>

    <form class="card card--pad auth__form" id="auth-form">
      ${isLogin ? '' : `<label class="fld"><span>Имя</span>
        <input id="au-name" name="name" type="text" autocomplete="name" required></label>`}
      <label class="fld"><span>Электронная почта</span>
        <input id="au-email" name="email" type="email" autocomplete="username" required></label>
      <label class="fld"><span>Пароль</span>
        <input id="au-pass" name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required ${isLogin ? '' : 'minlength="8" aria-describedby="auth-password-hint"'}></label>
      ${isLogin ? '' : `<p class="field-note" id="auth-password-hint">Минимум 8 символов</p>
      <label class="fld"><span>Повторите пароль</span>
        <input id="au-pass2" name="password_confirmation" type="password" autocomplete="new-password" minlength="8" required></label>`}

      <p class="fld__err" id="au-error" role="alert" hidden></p>
      <button class="btn btn--primary" id="au-go" type="submit">
        ${isLogin ? 'Войти' : 'Создать аккаунт'}
      </button>
      <button class="btn btn--quiet" id="au-switch" type="button">
        ${isLogin ? 'Зарегистрироваться' : 'У меня уже есть аккаунт'}
      </button>
    </form>
    ${guestGamesButton()}
  </div>`;
}

function guestGamesButton(){
  return '<button type="button" class="btn btn--ghost" id="guest-games">Играть без аккаунта</button>';
}
function enterGuestGames(){
  if(authBusy || loggedIn() || guestReturnState)return;
  guestReturnState=S;S=load(GUEST_GAME_KEY);
  arcadeCategory='Все';screen='arcade';render();
  document.querySelector('#arcade-heading')?.focus();
}
function bindAuth() {
  document.querySelector('#guest-games')?.addEventListener('click',enterGuestGames);
  document.getElementById('au-switch').addEventListener('click', () => {
    authMode = authMode === 'login' ? 'register' : 'login';
    render();
    document.querySelector('.auth .ob__h')?.focus();
  });
  document.getElementById('auth-form').addEventListener('submit', doAuth);
}

async function doAuth(event) {
  event.preventDefault();
  if (authBusy) return;

  const form = event.currentTarget;
  const data = new FormData(form);
  const isLogin = authMode === 'login';
  const email = data.get('email').trim();
  const pass = data.get('password');
  const name = data.get('name')?.trim();
  const pass2 = data.get('password_confirmation');
  const note = form.querySelector('#au-error');
  const submit = form.querySelector('#au-go');
  const showError = (message) => { note.textContent = message; note.hidden = false; };

  if (!isLogin && !name) { showError('Укажите имя'); return; }
  if (!isLogin && pass !== pass2) { showError('Пароли не совпадают'); return; }
  note.hidden = true;
  authBusy = true;
  for (const control of form.elements) control.disabled = true;
  form.setAttribute('aria-busy', 'true');
  submit.textContent = 'Подождите…';

  try {
    if (isLogin) await apiLogin(email, pass);
    else await apiRegister(name, email, pass, pass2);
    if (!loggedIn()) throw new Error('Войдите в аккаунт ещё раз');
    screen = null;
    tab = 'today';
    toast(isLogin ? 'Вы вошли' : 'Аккаунт создан', 'quest');
    render();
  } catch (error) {
    showError(error.message || 'Не удалось выполнить запрос');
  } finally {
    authBusy = false;
    for (const control of form.elements) control.disabled = false;
    form.removeAttribute('aria-busy');
    submit.textContent = isLogin ? 'Войти' : 'Создать аккаунт';
  }
}
