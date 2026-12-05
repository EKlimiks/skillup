/* Привязка локального прогресса и синхронизация с аккаунтом SkillUp. */

const API = new URL('/api/', location.href);
const AUTH_KEY = 'skillup.auth';
const PROGRESS_MAPS = ['cards', 'lessons', 'days', 'quests', 'achievements',
  'xpDays', 'minutes', 'perfectDays', 'touchDays', 'chestDays'];
const PROGRESS_NUMBERS = ['xp', 'streak', 'bestStreak', 'freezes', 'gems',
  'combo', 'bestCombo'];
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);
const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

let auth = (() => {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
  } catch {
    return null;
  }
})();

const isOnline = () => navigator.onLine;
const loggedIn = () => !!auth?.token;
const accountId = (user) => String(user?.id ?? user?.email ?? '');

function setAuth(data) {
  auth = data;
  try {
    if (data) localStorage.setItem(AUTH_KEY, JSON.stringify(data));
    else localStorage.removeItem(AUTH_KEY);
  } catch {
    /* Вход продолжает работать до закрытия страницы. */
  }
}

async function req(path, { method = 'GET', body } = {}) {
  const token = auth?.token;
  const headers = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let res;
  let data;
  try {
    res = await fetch(new URL(path.slice(1), API), {
      method, headers, cache: 'no-store', signal: controller.signal,
      body: body ? JSON.stringify(body) : undefined,
    });
    data = await res.json().catch(() => null);
  } catch {
    throw new Error('Нет связи с сервером SkillUp');
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    let message = Object.values(data?.errors || {}).flat()[0] || data?.message || 'Ошибка ' + res.status;
    if (res.status === 401 && token && auth?.token === token) {
      setAuth(null);
      message = 'Сессия истекла. Войдите снова.';
    }
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }
  if (res.status !== 204 && !data) throw new Error('Сервер SkillUp вернул неожиданный ответ');
  return data;
}

function signIn(data) {
  const owner = accountId(data?.user);
  if (!data?.token || !owner) throw new Error('Сервер не подтвердил вход');
  if (S.owner !== owner) {
    const settings = S.settings;
    if (S.owner) {
      try { localStorage.setItem('skillup.account.' + S.owner, JSON.stringify(S)); } catch {}
    }
    S = load('skillup.account.' + owner);
    S.settings = { ...settings, ...S.settings, onboarded: true,
      picked: S.settings.picked || settings.picked,
      goal: S.owner ? S.settings.goal : settings.goal };
    S.owner = owner;
    session = null;
    focusState.running = false;
    restoreSession();
  }
  setAuth({ token: data.token, user: data.user });
  save(false);
}

async function apiRegister(name, email, password, password_confirmation) {
  const data = await req('/auth/register', {
    method: 'POST',
    body: { name, email, password, password_confirmation, device_name: 'SkillUp Web' },
  });
  signIn(data);
  save();
  await syncNow();
}

async function apiLogin(email, password) {
  const data = await req('/auth/login', {
    method: 'POST',
    body: { email, password, device_name: 'SkillUp Web' },
  });
  signIn(data);
  await syncNow();
}

async function apiLogout() {
  clearTimeout(pushTimer);
  if (S.syncAt && isOnline()) await syncNow();
  if (isOnline()) {
    try { await req('/auth/logout', { method: 'POST' }); } catch {}
  }
  setAuth(null);
}

async function apiDeleteAccount() {
  await req('/skillup/account', { method: 'DELETE', body: { confirm: true } });
  clearTimeout(pushTimer);
  session = null;
  persistSession();
  try { localStorage.removeItem('skillup.account.' + S.owner); } catch {}
  setAuth(null);
  resetLocalProgress();
}

function progressPayload(state = S, revision) {
  const keys = [...PROGRESS_NUMBERS, ...PROGRESS_MAPS, 'version', 'lastActive', 'stats', 'skillsTouched', 'settings','collections','promoRedeemed'];
  const progress = Object.fromEntries(keys.map((key) => [key, state[key]]));
  return { progress, client_updated_at: new Date(state.syncAt || Date.now()).toISOString(), base_revision: revision };
}

function validProgressFile(data) {
  if (!isRecord(data) || !isCount(data.xp) || !isRecord(data.cards) || !isRecord(data.stats)) return false;
  const validMap = (key, check) => data[key] === undefined ||
    (isRecord(data[key]) && Object.values(data[key]).every(check));
  return PROGRESS_NUMBERS.every((key) => data[key] === undefined || isCount(data[key])) &&
    Object.values(data.stats).every(isCount) &&
    ['days', 'xpDays', 'minutes', 'perfectDays', 'achievements', 'wrongDays'].every((key) => validMap(key, isCount)) &&
    validMap('cards', (card) => isRecord(card) && Number.isFinite(card.ef) && card.ef >= 1.3 &&
      ['interval', 'due', 'reps', 'lapses'].every((key) => isCount(card[key]))) &&
    validMap('lessons', isDay) &&
    validMap('touchDays', (ids) => Array.isArray(ids) && ids.every((id) => typeof id === 'string')) &&
    validMap('quests', (quest) => Array.isArray(quest?.list) && quest.list.every((item) =>
      item && typeof item.id === 'string' && isCount(item.progress) && isCount(item.need) && item.need > 0));
}

/* Словари старых версий API иногда приходят как пустые массивы. */
function applyProgress(progress) {
  if (!progress || typeof progress !== 'object') return;
  if (typeof progress.promoRedeemed==='boolean')S.promoRedeemed=progress.promoRedeemed;
  if (Array.isArray(progress.collections)) S.collections=progress.collections.filter(id=>['aurora','solar','prism'].includes(id));
  for (const key of PROGRESS_MAPS) {
    const value = progress[key];
    if (value && typeof value === 'object') S[key] = Array.isArray(value) ? {} : value;
  }
  for (const key of PROGRESS_NUMBERS) {
    const value = progress[key];
    if (isCount(value)) S[key] = value;
  }
  if (progress.lastActive === null || isDay(progress.lastActive)) S.lastActive = progress.lastActive;
  if (Array.isArray(progress.skillsTouched)) {
    S.skillsTouched = progress.skillsTouched.filter((id) => SKILLS.some((skill) => skill.id === id));
  }
  for (const key of Object.keys(blank().stats)) {
    const value = progress.stats?.[key];
    if (isCount(value)) S.stats[key] = value;
  }
  const settings = progress.settings;
  if (settings) {
    if (Number.isInteger(settings.goal) && settings.goal >= 5 && settings.goal <= 60) S.settings.goal = settings.goal;
    if (typeof settings.reminder === 'boolean') S.settings.reminder = settings.reminder;
    if (typeof settings.sound === 'boolean') S.settings.sound = settings.sound;
    if (typeof settings.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(settings.reminderTime)) S.settings.reminderTime = settings.reminderTime;
    if (Array.isArray(settings.picked)) S.settings.picked = settings.picked;
  }
  save(false);
}

let pushTimer = null;
let inFlight = null;
let syncStatus = '';

function syncNow() {
  if (!loggedIn()) return Promise.resolve({ error: 'Войдите в аккаунт' });
  if (!isOnline()) return Promise.resolve({ error: 'Нет сети. Изменения сохранены на устройстве.' });
  if (inFlight) return inFlight;
  clearTimeout(pushTimer);
  setSyncState('wait');
  inFlight = syncProgress().finally(() => { inFlight = null; });
  return inFlight;
}

async function resetSyncedProgress() {
  const before = await syncNow();
  if (!before.ok) return before;
  const token = auth?.token;
  const fresh = { ...blank(), owner: S.owner, settings: S.settings, syncRevision: S.syncRevision };
  clearTimeout(pushTimer);
  setSyncState('wait');
  inFlight = (async () => {
    try {
      const remote = await req('/skillup/progress', {
        method: 'PUT',
        body: progressPayload(fresh, fresh.syncRevision),
      });
      if (auth?.token !== token) return { error: 'Аккаунт изменился' };
      S = fresh;
      S.syncRevision = remote.revision;
      session = null;
      persistSession();
      applyProgress(remote.progress);
      setSyncState('ok');
      return { ok: true };
    } catch (error) {
      setSyncState('err');
      return { error: error.status === 409 ? 'Прогресс изменился на другом устройстве. Повторите сброс.' : error.message };
    }
  })().finally(() => { inFlight = null; });
  return inFlight;
}

async function syncProgress() {
  const token = auth.token;
  const localEdit = S.syncAt;
  try {
    let remote;
    for (let attempt = 0; attempt < 3; attempt++) {
      remote = await req('/skillup/progress');
      if (auth?.token !== token) return { error: 'Аккаунт изменился' };
      if (S.syncAt !== localEdit) return { pending: true };
      if (!localEdit && remote.progress) break;

      const merge = remote.progress && (attempt > 0 || remote.revision > (S.syncRevision || 0));
      try {
        remote = await req(merge ? '/skillup/merge' : '/skillup/progress', {
          method: merge ? 'POST' : 'PUT',
          body: progressPayload(S, remote.revision),
        });
        break;
      } catch (error) {
        if (error.status !== 409 || attempt === 2) throw error;
      }
    }
    if (auth?.token !== token) return { error: 'Аккаунт изменился' };
    S.syncRevision = remote.revision;
    if (S.syncAt === localEdit) {
      S.syncAt = 0;
      applyProgress(remote.progress);
      save(false);
      setSyncState('ok');
      return { ok: true };
    }
    save(false);
    return { pending: true };
  } catch (error) {
    setSyncState('err');
    if (error.status === 401 && !loggedIn()) render();
    return { error: error.message };
  } finally {
    if (auth?.token === token && S.syncAt && S.syncAt !== localEdit) scheduleSync();
  }
}

function scheduleSync() {
  clearTimeout(pushTimer);
  if (!loggedIn()) return;
  setSyncState(isOnline() ? 'pending' : 'offline');
  if (isOnline()) pushTimer = setTimeout(syncNow, 2500);
}

function setSyncState(state = syncStatus) {
  syncStatus = state;
  const el = document.querySelector('.synced');
  if (!el) return;
  el.textContent = {
    ok: 'Сохранено в аккаунте', err: 'Не удалось синхронизировать',
    wait: 'Синхронизация…', pending: 'Есть изменения на устройстве', offline: 'Офлайн',
  }[state] || 'Прогресс на устройстве';
  el.className = 'synced synced--' + state;
}

window.addEventListener('online', () => { if (loggedIn()) syncNow(); });
window.addEventListener('offline', () => setSyncState('offline'));
