import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

const out = process.argv[2] || await mkdtemp(join(tmpdir(), 'skillup-results-'));
await mkdir(out, { recursive: true });
const root = fileURLToPath(new URL('../skillup/', import.meta.url));
const accounts = new Map();
const tokens = new Map();
let lag = 0;
let staleOnce = false;
let mergeCount = 0;
let rejectReset = false;
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const json = (res, data, code = 200) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (!path.startsWith('/api/')) {
    const file = path === '/skillup/' ? 'index.html' : path.slice('/skillup/'.length);
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8', '.json': 'application/manifest+json', '.png': 'image/png', '.svg':'image/svg+xml' };
    try {
      if (!path.startsWith('/skillup/') || !types[extname(file)] || file.includes('/')) throw Error('path');
      const data = await readFile(join(root, file));
      res.writeHead(200, { 'Content-Type': types[extname(file)] });
      res.end(data);
    } catch { res.writeHead(404).end(); }
    return;
  }
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const data = raw && JSON.parse(raw);
  if (path === '/api/auth/register' || path === '/api/auth/login') {
    if (path.endsWith('register') && !accounts.has(data.email)) {
      accounts.set(data.email, { user: { id: accounts.size + 1, email: data.email, name: data.name },
        password: data.password, progress: null, revision: 0 });
    }
    const account = accounts.get(data.email);
    if (!account || account.password !== data.password) return json(res, { message: 'Неверная почта или пароль' }, 422);
    const token = 'token-' + account.user.id;
    tokens.set(token, account);
    return json(res, { token, user: account.user });
  }
  const account = tokens.get(req.headers.authorization?.split(' ')[1]);
  if (!account) return json(res, { message: 'Войдите в аккаунт' }, 401);
  if (path === '/api/auth/logout') return json(res, { ok: true });
  if (path === '/api/skillup/account' && req.method === 'DELETE') {
    accounts.delete(account.user.email);
    return json(res, { ok: true });
  }
  if (['/api/skillup/progress', '/api/skillup/merge'].includes(path)) {
    if (data) {
      if (lag) await sleep(lag);
      if (staleOnce) { staleOnce = false; account.revision++; }
      if (data.base_revision !== account.revision) return json(res, {message: 'Сохранён новый прогресс'}, 409);
      if (rejectReset && data.progress.xp === 0) return json(res, {message: 'Сброс временно недоступен'}, 503);
      if (path.endsWith('merge')) mergeCount++;
      const previous = account.progress;
      const p = data.purchase_collection || data.promo_code ? {...previous} : data.progress;
      p.collections=previous?.collections||[];
      p.promoRedeemed=!!previous?.promoRedeemed;
      if(data.promo_code){
        if(p.promoRedeemed || data.promo_code!=='DEMO-FIXTURE')return json(res,{message:'Промокод недоступен'},422);
        p.promoRedeemed=true;p.gems+=9999;
      }
      if(data.purchase_collection && !p.collections.includes(data.purchase_collection)){
        const price={aurora:18,solar:45,prism:90}[data.purchase_collection];
        if(!(price<=p.gems))return json(res,{message:'Недостаточно гемов'},422);
        p.gems-=price;p.collections=[...p.collections,data.purchase_collection];
      }
      if (path.endsWith('merge') && previous) {
        p.xp = Math.max(p.xp, previous.xp);
        p.cards = { ...previous.cards, ...p.cards };
      }
      account.progress = p;
      account.revision++;
    }
    return json(res, { progress: account.progress, revision: account.revision });
  }
  return json(res, {}, 404);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port + '/skillup/';
const profile = await mkdtemp(join(tmpdir(), 'skillup-edge-'));
const edge = spawn(process.env.CHROMIUM_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ['--headless=new', '--disable-gpu', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
  { stdio: 'ignore' });
let ws;
const failures = [];
const exceptions = [];
const tests = [];
try {
  let portFile;
  for (let i = 0; i < 100 && !portFile; i++) {
    portFile = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null);
    if (!portFile) await sleep(100);
  }
  assert(portFile, 'Edge launched');
  const [port, wsPath] = portFile.trim().split(/\r?\n/);
  ws = new WebSocket('ws://127.0.0.1:' + port + wsPath);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  let dialogDecision = true;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const reply = JSON.parse(data);
    if (reply.id) {
      const { resolve, reject } = pending.get(reply.id);
      pending.delete(reply.id);
      if (reply.error) reject(new Error(reply.error.message));
      else resolve(reply.result);
    }
    if (reply.method === 'Page.javascriptDialogOpening') void page('Page.handleJavaScriptDialog', { accept: dialogDecision });
    if (reply.method === 'Runtime.exceptionThrown') exceptions.push(reply.params.exceptionDetails.exception?.description || reply.params.exceptionDetails.text);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const seq = ++id;
    pending.set(seq, { resolve, reject });
    ws.send(JSON.stringify({ method, params, id: seq, sessionId }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const view = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, view.sessionId);
  const ev = async (expression) => {
    const res = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res.result.value;
  };
  const wait = async (expression, timeout = 6500) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      try { if (await ev(expression)) return; } catch {}
      await sleep(40);
    }
    throw new Error('Timed out: ' + expression);
  };
  const click = async (selector) => { assert(await has(selector), 'Missing ' + selector); await ev('document.querySelector(' + JSON.stringify(selector) + ').click()'); };
  const fill = (selector, value) => ev('document.querySelector(' + JSON.stringify(selector) + ').value=' + JSON.stringify(value));
  const input = (selector,value) => ev('(()=>{const f=document.querySelector(' + JSON.stringify(selector) + '); f.value='+JSON.stringify(value)+'; f.dispatchEvent(new Event("input",{bubbles:true}));})()');
  const has = (selector) => ev('!!document.querySelector(' + JSON.stringify(selector) + ')');
  const shot = async (name) => {
    const { data } = await page('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(join(out, name + '.png'), Buffer.from(data, 'base64'));
  };
  const size = (width, height, mobile = false) =>
    page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  const check = async (label, execute) => {
    try {
      await execute();
      console.log('PASS ' + label);
      tests.push(label);
    } catch (error) {
      console.log('FAIL ' + label + ' | ' + error.message);
      failures.push(label + ' | ' + error.message);
    }
  };
  const solve = async () => {
    const card = await ev('session.queue[session.index].card');
    if (card.type === 'choice') await click('[data-opt="' + card.a + '"]');
    else if (card.type === 'build') {
      for (let i = 0; i < card.parts.length; i++) await click('[data-pool="' + i + '"]');
    } else await input('#ans-in', card.accept[0]);
    await click('#check');
    assert(await has('.study-feedback.is-correct'), card.q);
    await click('#next');
  };
  const signIn = async (email, password) => {
    await fill('#au-email', email);
    await fill('#au-pass', password);
    await click('#au-go');
  };
  await page('Page.enable');
  await page('Runtime.enable');
  await page('Page.bringToFront');
  await page('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page('Network.enable');
  await size(1440, 900);
  await page('Page.navigate', { url: base });


  await check('Onboarding steps, back, preferences, protected login', async () => {
    await wait('document.querySelector("#ob-next")');
    assert(await ev('document.querySelector(".nav").hidden'));
    await click('#ob-next');
    await click('#ob-back');
    await click('#ob-next');
    await click('#ob-next');
    await click('[data-goal="10"]');
    await click('#ob-next');
    await click('[data-pick="english"]');
    await click('[data-pick="code"]');
    await click('[data-pick="code"]');
    await click('#ob-done');
    assert(await has('#au-email'));
    assert(await ev('document.querySelector(".nav").hidden'));
  });

  await check('Login validation, registration toggle and confirmation', async () => {
    await signIn('learner@example.test', 'wrong-password');
    await wait('!document.querySelector("#au-error").hidden');
    assert.equal(await ev('document.querySelector("#au-email").value'), 'learner@example.test');
    await click('#au-switch');
    await click('#au-switch');
    await click('#au-switch');
    await fill('#au-name', 'Тестовый ученик');
    await fill('#au-pass2', 'mismatch-password');
    await signIn('learner@example.test', 'sample-password');
    await wait('document.querySelector("#au-error").textContent.includes("не совпадают")');
    await fill('#au-pass2', 'sample-password');
    await click('#au-go');
    await wait('document.querySelector(".hero")');
    assert.equal(await ev('S.settings.goal'), 10);
    assert.equal(await ev('pickedSkills().length'), 1);
  });

  await check('Dashboard, stats, awards, full catalog, map and back routes', async () => {
    await click('#to-map');
    assert.equal(await ev('document.querySelectorAll(".mnode").length'), 5);
    await click('.sksel [data-map="code"]');
    assert(await ev('document.querySelector(".rank__name").textContent.includes("Программирование")'));
    await click('.tree [data-map="science"]');
    assert.equal(await ev('mapSkill'), 'science');
    assert(await ev('document.querySelector(".map__svg path").getAttribute("d").startsWith("M ")'));
    await click('.mnode.is-target');
    assert(await has('.lesson-example'));
    await click('#quit');
    await click('#back-today');
    await click('[data-skill="english"]');
    assert.equal(await ev('mapSkill'), 'english');
    await click('[data-tab="stats"]');
    assert(await has('.activity-chart'));
    await click('[data-tab="awards"]');
    assert(await has('.awards'));
    await click('[data-tab="skills"]');
    assert.equal(await ev('document.querySelectorAll(".lesson").length'), 30);
    assert.equal(await ev('document.querySelectorAll(".lesson:disabled").length'), 24);
    await click('[data-lesson="js-1"]');
    await shot('example-desktop');
    await size(390, 844, true);
    await shot('example-mobile');
    await size(1440, 900);
    assert(await has('.lesson-example code'));
    await click('#quit');
  });

  await check('Choice confirmation, feedback without speech, review queue and persisted input', async () => {
    await click('[data-tab="today"]');
    await click('#start');
    assert(await has('.lesson-example'));
    assert(await ev('document.querySelector("#check").disabled'));
    const wrong = await ev('(session.queue[0].card.a + 1) % session.queue[0].card.options.length');
    await click('[data-opt="' + wrong + '"]');
    assert(await ev('session.answer == null && S.stats.totalAnswers === 0 && !document.querySelector("#check").disabled'));
    await click('#check');
    assert(await has('.study-feedback.is-incorrect'));
    assert.equal(await ev('session.queue.length'), 9);
    assert(!(await has('#speak, .study-hearts, #heart-clock')));
    assert(await ev('typeof speak === "undefined"'));
    await shot('feedback-desktop');
    await click('#next');
    await solve(); await solve(); await solve();
    assert(await has('#ans-in'));
    await input('#ans-in', 'PLEA');
    await click('#quit');
    assert(await ev('session.paused && document.querySelector("#start").textContent.includes("Продолжить")'));
    await page('Page.reload');
    await wait('document.querySelector("#start")');
    await click('#start');
    assert.equal(await ev('document.querySelector("#ans-in").value'), 'PLEA');
    await input('#ans-in', 'PLEASE!');
    await click('#check');
    assert(await has('.study-feedback.is-correct'));
    await click('#next');
    await solve();
    assert.equal(await ev('session.queue[session.index].card.type'), 'build');
    await click('[data-pool="0"]');
    assert(await ev('document.querySelector("#check").disabled'));
    await click('[data-back="0"]');
    assert(await has('[data-pool="0"]'));
    await click('[data-pool="0"]');
    await size(390, 844, true);
    await shot('exercise-mobile');
    assert(await ev('document.documentElement.scrollWidth <= innerWidth'));
    await page('Page.reload');
    await wait('session?.chosen?.length === 1 && document.querySelector("[data-back]")');
    for (let i = 1; i <= 5; i++) await click('[data-pool="' + i + '"]');
    await click('#check');
    assert(await has('.study-feedback.is-correct'));
    await click('#next');
    await solve(); await solve();
    assert(await has('#study-next-lesson'));
    const xp = await ev('S.xp');
    await page('Page.reload');
    await wait('document.querySelector("#done")');
    assert.equal(await ev('S.xp'), xp);
    await click('#study-next-lesson');
    assert.equal(await ev('session.queue[0].lesson.id'), 'en-2');
    await click('#quit');
    await size(1440, 900);
  });

  await check('Personal practice from home, unlimited errors with an old zero-heart account', async () => {
    await click('[data-tab="today"]');
    await ev('S.hearts=0; S.heartsAt=Date.now(); render()');
    assert(await has('#hard-go'));
    await shot('my-practice');
    await click('#hard-go');
    assert.equal(await ev('session.mode'), 'mistakes');
    const before = await ev('S.stats.totalAnswers');
    await click('#skip-answer');
    assert(await has('.is-explained'));
    assert.equal(await ev('S.stats.totalAnswers'), before);
    await click('#next');
    for (let i=0;i<7;i++) {
      const wrong = await ev('(session.queue[session.index].card.a + 1) % session.queue[session.index].card.options.length');
      await click('[data-opt="' + wrong + '"]');
      await click('#check');
      assert(await has('.is-incorrect'));
      await click('#next');
      assert(await has('.study-question'));
    }
    await solve();
    await click('#done');
    assert(await has('#hard-go'));
    await click('#to-map');
    await click('.sksel [data-map="science"]');
    assert(!(await has('#hard-go')));
    await click('.sksel [data-map="english"]');
    await click('#hard-go');
    await solve();
    assert(await ev('document.querySelector(".recap-result").textContent.includes("1 из 1")'));
    await click('#done');
    assert(!(await has('#hard-go')));
  });

  await check('Visible theory and first graded question share a screen on mobile', async () => {
    await click('[data-tab="skills"]');
    await size(390, 844, true);
    await click('[data-lesson="mo-1"]');
    assert(await has('.lesson-example'));
    assert(await has('#answer-form'));
    assert(!(await has('details, #begin, #speak, #heart-clock')));
    await wait('!document.querySelector(".toast")');
    await shot('money-mobile');
    await click('#quit');
    await size(1440,900);
    await click('[data-tab="today"]');
  });

  await check('Focus presets, pause, reset and one reward at completion', async () => {
    const n = await ev('S.stats.focusCount');
    await click('#to-focus');
    for (const m of [15,45,25,5]) {
      await click('[data-min="' + m + '"]');
      assert.equal(await ev('focusState.left'), m * 60);
    }
    await click('#focus-go');
    assert(await ev('document.querySelector("[data-min]").disabled && focusState.running'));
    await click('#focus-go');
    assert(await ev('!focusState.running && focusState.left > 0'));
    await click('#focus-go');
    await ev('focusState.endAt=Date.now()-100');
    await wait('S.stats.focusCount === ' + (n + 1));
    await click('#focus-go');
    assert(await ev('focusState.endAt - Date.now() > 298000'));
    await click('#focus-reset');
    assert(await ev('!focusState.running && focusState.left === 300'));
    await click('#back-today');
  });

  await check('Profile navigation, goal, sound, notifications and installation', async () => {
    await click('#to-me');
    await click('#to-stats');
    assert(await has('.activity-chart'));
    await click('[data-tab="today"]');
    await click('#to-me');
    await click('#to-awards');
    assert(await has('.awards'));
    await click('[data-tab="today"]');
    await click('#to-me');
    await input('#goal', '15');
    assert.notEqual(await ev('S.settings.goal'), 15);
    await click('#sound');assert.equal(await ev('S.settings.sound'),false);
    await click('#profile-save');await wait('S.settings.goal===15 && S.settings.sound');
    await click('#sound');await click('#profile-save');
    await ev('Notification.requestPermission=async()=>"denied"');
    await click('#remind');await click('#profile-save');
    await wait('!document.querySelector("#remind").checked && !document.querySelector("#app").inert');
    await ev('Notification.requestPermission=async()=>"granted"');
    await click('#remind');await click('#profile-save');await wait('S.settings.reminder');
    await click('#remind');await click('#profile-save');await wait('!S.settings.reminder');
    await ev('window.prompted=0; const fakeInstall=new Event("beforeinstallprompt",{cancelable:true}); fakeInstall.prompt=async()=>{prompted++}; fakeInstall.userChoice=Promise.resolve({outcome:"dismissed"}); dispatchEvent(fakeInstall)');
    await click('#install-app');
    await wait('!window.__install && window.prompted === 1');
    await click('#redo-onboard');
    await click('#ob-skip');
    assert(await has('.hero'));
    await click('#to-me');
  });

  await check('Arcade: wallet, duplicate letters, round persistence, both games', async () => {
    assert(!(await has('#to-league')));
    await click('[data-tab="today"]');
    await click('#open-games');await click('#to-word');
    const before = await ev('S.gems');
    assert(before >= 4);
    await click('#word-hint');
    assert.equal(await ev('S.gems'), before-4);
    assert(!(await has('#word-hint')));
    assert.deepEqual(await ev('wordMarks("масса","ааааа")'), ['absent','exact','absent','absent','exact']);
    const target = await ev('WORDS[S.arcade.word.id][0]');
    await click('#back-games'); await click('#to-word');
    await input('#word-input','щщщщщ');
    await ev('document.querySelector("#word-form").requestSubmit()');
    assert.equal(await ev('S.arcade.word.guesses.length'),0);
    assert(await ev('document.querySelector("#word-error").textContent.includes("словаре")'));
    await input('#word-input','книга');
    await ev('document.querySelector("#word-form").requestSubmit()');
    assert.equal(await ev('S.arcade.word.guesses[0]'),'книга');
    await input('#word-input', target);
    await ev('document.querySelector("#word-form").requestSubmit()');
    assert(await has('#word-new'));
    await click('#word-new');
    assert.notEqual(await ev('WORDS[S.arcade.word.id][0]'), target);
    await click('#back-games'); await click('#to-math');
    for(let i=0;i<5;i++){
      await input('#math-input',String(await ev('S.arcade.math.tasks[S.arcade.math.index].answer')));
      await ev('document.querySelector("#math-form").requestSubmit()');
      await click('#math-next');
    }
    assert(await ev('document.body.innerText.includes("Верно 5 из 5")'));
    await click('#math-new');
    assert(await ev('document.querySelector("#math-form button").getBoundingClientRect().top - document.querySelector("#math-input").getBoundingClientRect().bottom >= 12'));
    await click('#back-games'); await click('#to-pairs');
    const deck=await ev('S.arcade.pairs.deck');
    const pair=i=>'[data-pair="'+i+'"]';
    await click(pair(0));
    await click(pair(deck.findIndex(tile=>Math.floor(tile/2)!==Math.floor(deck[0]/2))));
    await click('#pairs-hide');
    for(const id of new Set(deck.map(tile=>Math.floor(tile/2)))){
      await click(pair(deck.indexOf(id*2)));await click(pair(deck.indexOf(id*2+1)));
    }
    await click('#pairs-new');await click('#back-games');await click('#to-series');
    for(let i=0;i<5;i++){
      const n=await ev('S.arcade.series.tasks[S.arcade.series.index].answer');
      await click('[data-series="'+n+'"]');await click('#series-next');
    }
    assert(await ev('document.body.innerText.includes("Верно 5 из 5")'));
    await click('#series-new');await click('#back-games');await click('#back-today');await click('#to-me');
  });

  await check('Nine persistent themes and two interactive computing games',async()=>{
    for(const theme of ['ocean','amber','plum','sand','night','rose','light','forest','violet']){
      await click('input[name="theme"][value="'+theme+'"]');
      assert.equal(await ev('document.documentElement.dataset.theme'),theme);
      await click('#profile-save');
      for(const width of [320,1440]){
        await size(width,900,width===320);
        for(const tab of ['today','skills','stats','awards']){
          await click('[data-tab="'+tab+'"]');
          assert(await ev('document.documentElement.scrollWidth <= innerWidth'));
        }
      }
      await click('[data-tab="today"]');await click('#to-me');
    }
    await click('input[value="forest"]');await click('#profile-save');
    await page('Page.reload'); await wait('document.querySelector(".hero")');
    assert.equal(await ev('document.documentElement.dataset.theme'),'forest');
    await click('#open-games');await click('#to-bits');await click('#bits-check');
    const target=await ev('S.arcade.bits.target');
    for(const bit of [1,2,4,8,16,32,64,128]) if(target&bit) await click('[data-bit="'+bit+'"]');
    await click('#bits-check');assert(await has('#bits-new'));await click('#bits-new');
    await click('#back-games');await click('#to-algorithm');
    const solution=await ev('(()=>{const r=S.arcade.algorithm;for(const a of r.choices)for(const b of r.choices)for(const c of r.choices){if(new Set([a,b,c]).size===3 && [a,b,c].reduce((n,i)=>OPERATIONS[i].run(n),r.start)===r.goal)return [a,b,c]}})()');
    await click('[data-operation="'+solution[0]+'"]');await click('#algorithm-undo');
    for(const id of solution)await click('[data-operation="'+id+'"]');
    await click('#algorithm-check');assert(await has('#algorithm-new'));await click('#algorithm-new');
    await click('#back-games');await click('#back-today');await click('#to-me');
    await click('input[value="light"]');await click('#profile-save');await click('#to-qr');
    await wait('document.querySelector(".qr-page")');
    assert.equal(await ev('document.documentElement.dataset.theme'),'light');
    await click('.qr-page__code a');await wait('document.querySelector(".hero")');
    await click('#to-me');await click('input[value="violet"]');await click('#profile-save');
  });

  await check('Export and import preserve valid data and reject invalid files', async () => {
    await ev('window.exported=null; const originalUrl = URL.createObjectURL; URL.createObjectURL=(blob)=>{window.exported=blob; return originalUrl(blob)}');
    await click('#export');
    const snapshot = await ev('exported.text().then(JSON.parse)');
    assert(snapshot.xp > 0 && snapshot.cards['en-1#0']);
    assert.equal(snapshot.owner, undefined);
    await ev('window.picker=0; document.querySelector("#import-file").click=()=>{picker++}');
    await click('#import');
    assert.equal(await ev('picker'), 1);
    const importFile = (data) => ev('(()=>{const f=document.querySelector("#import-file"); const dt=new DataTransfer(); dt.items.add(new File([' +
      JSON.stringify(JSON.stringify(data)) + '],"backup.json",{type:"application/json"})); f.files=dt.files; f.dispatchEvent(new Event("change")); return true;})()');
    const initialXp = await ev('S.xp');
    await importFile({ xp: 99 });
    await wait('document.querySelector("#toasts").textContent.includes("не похож")');
    assert.equal(await ev('S.xp'), initialXp);
    snapshot.xp = initialXp + 20;
    dialogDecision = false;
    await importFile(snapshot);
    await sleep(150);
    assert.equal(await ev('S.xp'), initialXp);
    dialogDecision = true;
    await importFile(snapshot);
    await wait('S.xp === ' + snapshot.xp);
  });

  await check('Concurrent revision conflicts, late edits and failed reset preserve data', async () => {
    await click('#sync-now');
    await wait('document.querySelector(".synced").textContent.includes("Сохранено")');
    const account = accounts.get('learner@example.test');
    const originalXp = account.progress.xp;
    staleOnce = true;
    await ev('addXp(5); save(); true');
    const update = await ev('syncNow()');
    assert.equal(update.ok, true);
    assert.equal(account.progress.xp, originalXp + 5);
    assert(mergeCount >= 1);
    lag = 350;
    await ev('addXp(5); save(); window.syncTest=syncNow(); true');
    await sleep(125);
    await ev('addXp(10); save(); true');
    const newest = await ev('S.xp');
    await ev('window.syncTest');
    assert.equal(await ev('S.xp'), newest);
    await ev('syncNow()');
    assert.equal(account.progress.xp, newest);
    lag = 0;
    rejectReset = true;
    await click('#reset');
    await wait('!app.inert && document.querySelector("#toasts").textContent.includes("Сброс временно недоступен")');
    assert.equal(await ev('S.xp'), newest);
    assert.equal(account.progress.xp, newest);
    rejectReset = false;
  });

  await check('Offline reload and dirty state sync on reconnect', async () => {
    await wait('navigator.serviceWorker.controller');
    const cache = await ev('caches.keys()');
    assert(cache.includes('skillup-v18'));
    const urls = await ev('caches.open("skillup-v18").then(c=>c.keys()).then(r=>r.map(i=>i.url))');
    for(const file of ['study.js','profile.js','arcade.js','spatial.js','sketch.js','sketch-model.json'])assert(urls.some(url=>url.endsWith('/'+file)));
    assert(urls.every((url) => !url.includes('/api/')));
    await click('#back-today');
    await page('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await page('Page.reload');
    await wait('document.querySelector(".hero") && !navigator.onLine');
    await click('#open-games');
    const ids=await ev('GAME_MENU.map(g=>g[0])');
    for(const id of ids){
      await click('#to-'+id);
      await ev('window.oldRound=S.arcade[screen];window.oldGems=S.gems');
      if(await ev('document.querySelector("#restart-game").hidden'))await click(await has('#puzzle-new')?'#puzzle-new':'#'+id+'-new');
      await click('#restart-game');
      assert(await ev('S.arcade[screen]!==window.oldRound && S.gems===window.oldGems && !navigator.onLine'));
      await click('#back-games');
    }
    await click('[data-category="Творчество"]');await click('#to-sketch');
    await wait('document.querySelector("#sketch-pad")?.dataset.ready');
    await click('#draw-check');assert(await ev('document.querySelector("#draw-result").textContent.includes("штрихов")'));
    await ev('document.querySelector("#sketch-pad").scrollIntoView({block:"center"})');
    const box=await ev('document.querySelector("#sketch-pad").getBoundingClientRect().toJSON()');
    const star=Array.from({length:11},(_,i)=>{
      const angle=Math.PI*i/5-Math.PI/2,radius=i%2?.15:.37;
      return {x:box.x+(0.5+radius*Math.cos(angle))*box.width,y:box.y+(0.5+radius*Math.sin(angle))*box.height};
    });
    await page('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...star[0]});
    for(const point of star.slice(1))await page('Input.dispatchMouseEvent',{type:'mouseMoved',buttons:1,...point});
    await page('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...star.at(-1)});
    const prediction='classifySketch(await getSketchModel(),sketchFeatures(document.querySelector("#sketch-pad"))).label';
    assert.equal(await ev('(async()=>'+prediction+')()'),'star');
    await click('#draw-check');await wait('document.querySelector("#draw-result").textContent.includes("звезду")');
    await click('#ink-undo');assert(await ev('!sketchFeatures(document.querySelector("#sketch-pad"))'));
    await click('#ink-redo');
    await click('#back-games');await click('#to-sketch');await wait('document.querySelector("#sketch-pad")?.dataset.ready');
    assert.equal(await ev('(async()=>'+prediction+')()'),'star');
    await click('#draw-next');assert(await ev('!document.querySelector("#draw-task").textContent.includes("жирафа")'));
    await click('#back-games');
    await click('#back-today');
    await click('#to-me');
    await wait('document.querySelector(".synced").textContent === "Офлайн"');
    await ev('addXp(15); save()');
    const offlineXp = await ev('S.xp');
    await click('#reset');
    assert.equal(await ev('S.xp'), offlineXp);
    await page('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await wait('document.querySelector(".synced").textContent.includes("Сохранено")');
    assert.equal(accounts.get('learner@example.test').progress.xp, offlineXp);
  });

  await check('Playback through all 30 lessons including exact grading of 188 exercises', async () => {
    await click('[data-tab="skills"]');
    const ids = await ev('SKILLS.flatMap(s=>s.lessons.map(l=>l.id))');
    for (const id of ids) {
      if (await ev('!!S.lessons[' + JSON.stringify(id) + ']')) continue;
      await click('[data-lesson="' + id + '"]');
      assert(await has('.lesson-example'));
      for (let attempt = 0; attempt < 20 && !await has('#done'); attempt++) await solve();
      assert(await has('#done'), id + ' did not complete');
      assert(await ev('!!S.lessons[' + JSON.stringify(id) + ']'), id + ' was not saved');
      await click('#done');
    }
    assert.equal(await ev('Object.keys(S.lessons).length'), 30);
    assert.equal(await ev('Object.keys(S.cards).length'), 188);
    await ev('S.cards["sc-1#0"].due=0; S.settings.picked=["english"]; render()');
    assert(await ev('dueCards().some(i=>i.id==="sc-1#0")'));
    await click('[data-tab="today"]');
    await click('#to-me');
    await click('#to-qr');
    await wait('document.querySelector(".qr-page__code img")?.naturalWidth > 0');
    await click('.qr-page__code a');
    await wait('document.querySelector(".hero")');
  });

  await check('Icons, profile decoration and game layouts on portrait, landscape and desktop',async()=>{
    for(const [w,h] of [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1440,900],[1920,1080]]){
      await size(w,h,w<1020);
      await click('[data-tab="today"]');
      await click('#open-games');
      await wait('document.querySelector("#to-word use")?.getBBox().width>0');
      assert.equal(await ev('document.querySelectorAll(".arcade-tile .ui-icon use").length === 13'),true);
      for(const id of ['word','math','pairs','series','bits','algorithm','mosaic','mirrors','circuit','cipher','cargo','lock','focus','map','me']){
        if(id==='focus')await click('#back-today');
        await click('#to-'+id);
        assert(await ev('document.documentElement.scrollWidth <= innerWidth'),id+' at '+w);
        const outside=await ev('Array.from(document.querySelectorAll("#app button,#app input:not([type=file])")).some(el=>{const b=el.getBoundingClientRect();return b.width && (b.right>innerWidth+1 || b.left< -1)})');
        assert.equal(outside,false,id+' controls at '+w);
        if(id==='me'){
          for(const cover of ['peaks','waves','orbit']){
            await click('input[name="profile-cover"][value="'+cover+'"]');
            assert.equal(await ev('document.querySelector(".profile-banner").dataset.cover'),cover);
          }
          await click('input[name="profile-cover"][value="peaks"]');
          await click('#profile-save');
          if(w===390 || w===1440)await shot('decorated-profile-'+w);
        }
        await click(['me','focus','map'].includes(id)?'#back-today':'#back-games');
      }
    }
    await page('Page.reload'); await wait('document.querySelector("#to-me")'); await click('#to-me');
    assert.equal(await ev('document.querySelector(".profile-banner").dataset.cover'),'peaks');
    await click('#back-today');
  });

  await check('Profile photos: upload, replace, persist and remove',async()=>{
    await click('#to-me');
    for(const slot of ['avatar','cover','avatar']){
      await ev(`(async()=>{const c=document.createElement("canvas");c.width=32;c.height=32;const file=new File([await new Promise(r=>c.toBlob(r))],"example.png",{type:"image/png"});const dt=new DataTransfer();dt.items.add(file);const f=document.querySelector('[data-photo="${slot}"]');f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      await wait(`document.querySelector('[data-remove-photo="${slot}"]') && !document.querySelector('[data-photo="${slot}"]').disabled`);
    }
    assert(await ev('!S.profileImages?.avatar'));
    await click('#profile-save');await click('#back-today');await wait('document.querySelector("#to-me img")?.naturalWidth>0');
    await page('Page.reload');await wait('document.querySelector("#to-me img")?.naturalWidth>0');await click('#to-me');
    assert(await ev('document.querySelector(".who__ava img").naturalWidth>0 && document.querySelector(".cover-art img").naturalWidth>0'));
    await click('[data-remove-photo="avatar"]');await click('#profile-cancel');assert(await has('.who__ava img'));
    await click('[data-remove-photo="avatar"]');await click('#back-today');assert(await has('#to-me img'));await click('#to-me');
    await click('[data-remove-photo="avatar"]');await click('[data-remove-photo="cover"]');await click('#profile-save');await click('#back-today');
    assert.equal(await has('#to-me img'),false);
  });

  await check('Collection preview, account purchase, free re-equip and low balance',async()=>{
    await ev('S.gems=29;save()');await click('#to-me');
    await click('input[name=frame][value=aurora]');assert.equal(await ev('S.gems'),29);
    await click('#profile-cancel');assert.equal(await ev('savedFrame()'),'basic');
    await click('input[name=frame][value=prism]');assert(await ev('document.querySelector("#profile-save").disabled'));
    await click('input[name=frame][value=aurora]');await click('#profile-save');
    await wait('S.gems===11 && savedFrame()==="aurora"');
    await click('input[name=frame][value=basic]');await click('#profile-save');
    await click('input[name=frame][value=aurora]');await click('#profile-save');assert.equal(await ev('S.gems'),11);
    await input('#promo-code','demo-fixture');await ev('document.querySelector("#promo-form").requestSubmit()');
    await wait('S.gems===10010 && S.promoRedeemed && !document.querySelector("#app").inert');
    await input('#promo-code','demo-fixture');await ev('document.querySelector("#promo-form").requestSubmit()');
    await wait('!document.querySelector("#app").inert');assert.equal(await ev('S.gems'),10010);
    await click('#back-today');assert.equal(await ev('document.querySelector("#to-me").dataset.frame'),'aurora');
  });

  await check('Spatial puzzles: slide, undo, resume, reflect and finish',async()=>{
    await click('#open-games');await click('[data-category="Пространство"]');await click('#to-mosaic');
    const before=await ev('JSON.stringify(S.arcade.mosaic.tiles)');
    for(let i=0;i<6;i++)await ev(`(()=>{const s=document.querySelector("#mosaic-scene");s.value="${i}";s.dispatchEvent(new Event('change'));})()`);
    assert.equal(await ev('S.arcade.mosaic.scene'),5);
    await click('[data-slide]:not(:disabled)');await click('#back-games');await click('#to-mosaic');
    assert.equal(await ev('S.arcade.mosaic.moves'),1);await click('#slide-undo');
    assert.equal(await ev('JSON.stringify(S.arcade.mosaic.tiles)'),before);
    await ev('Object.assign(S.arcade.mosaic,{tiles:[0,1,2,3,4,5,6,8,7],blank:7});render()');
    await click('[data-slide="8"]');await click('#puzzle-new');await click('#back-games');await click('#to-mirrors');
    const solve=await ev(`(()=>{const r=S.arcade.mirrors,indices=r.layout.flatMap((m,i)=>m?[i]:[]);
      for(let mask=1;mask<16;mask++){const layout=[...r.layout],flips=indices.filter((_,k)=>mask&(1<<k));
        for(const i of flips)layout[i]=layout[i]==='/'?String.fromCharCode(92):'/';
        if(mirrorRay({...r,layout}).won)return flips;}})()`);
    assert(solve);for(const i of solve)await click('[data-mirror="'+i+'"]');
    await click('#puzzle-new');await click('#back-games');await click('#back-today');
  });

  await check('Four new games can be solved, resumed and restarted',async()=>{
    await click('#open-games');await click('[data-category="Пространство"]');
    assert.equal(await ev('document.querySelectorAll(".arcade-tile").length'),3);
    await click('#to-circuit');
    const solve=await ev(`(()=>{const tiles=S.arcade.circuit.tiles.slice(),turns=[];
      function orient(i){if(i===16)return poweredNodes(tiles).size===16;
        const seen=new Set();for(let n=0;n<4;n++,tiles[i]=rotateWire(tiles[i])){
          const mask=tiles[i];if(seen.has(mask))continue;seen.add(mask);
          if([0,1,2,3].some(d=>{const j=neighbor(i,d),wire=!!(mask&(1<<d));return j<0?wire:j<i && wire!==!!(tiles[j]&(1<<((d+2)%4)));}))continue;
          turns[i]=n;if(orient(i+1))return true;
        }return false;}return orient(0)?turns:null;})()`);
    assert(solve);for(let i=0;i<16;i++)for(let n=0;n<solve[i];n++)await click('[data-wire="'+i+'"]');
    assert(await has('#puzzle-new'));await shot('energized-network');await click('#puzzle-new');await click('#back-games');
    assert(await ev(`document.querySelector('[data-category="Пространство"]').getAttribute("aria-pressed")==="true"`));
    await click('[data-category="Все"]');await click('#to-cipher');await input('#cipher-input','ТЕСТ');await ev('document.querySelector("#cipher-form").requestSubmit()');
    assert.equal(await ev('S.arcade.cipher.status'),'wrong');
    await input('#cipher-input',await ev('transmissions[S.arcade.cipher.id][0].toLowerCase()'));await ev('document.querySelector("#cipher-form").requestSubmit()');
    await click('#puzzle-new');await click('#back-games');await click('#to-cargo');
    const mask=await ev('(()=>{const r=S.arcade.cargo;for(let m=1;m<64;m++){const t=cargoTotals(r,m);if(t.weight<=r.capacity && t.value===bestCargo(r))return m;}})()');
    for(let i=0;i<6;i++)if(mask&(1<<i))await click('[data-cargo="'+i+'"]');await click('#cargo-check');await click('#puzzle-new');await click('#back-games');
    await click('#to-lock');await input('#lock-digit-1','x');await ev('document.querySelector("#lock-form").requestSubmit()');assert.equal(await ev('S.arcade.lock.guesses.length'),0);
    assert.deepEqual(await ev('lockMarks("901","999")'),['exact','absent','absent']);
    assert.deepEqual(await ev('lockMarks("090","900")'),['moved','moved','exact']);
    assert.deepEqual(await ev('lockMarks("000","000")'),['exact','exact','exact']);
    assert.deepEqual(await ev('lockMarks("123","135")'),['exact','moved','absent']);
    await input('#lock-digit-1','2');assert(await ev('document.activeElement.id==="lock-digit-2"'));
    await input('#lock-digit-2','');await ev('document.querySelector("#lock-digit-2").dispatchEvent(new KeyboardEvent("keydown",{key:"Backspace",cancelable:true}))');
    assert(await ev('document.activeElement.id==="lock-digit-1" && !document.activeElement.value'));
    await ev('S.arcade.lock.code="901"');const code='901';await input('#lock-digit-1','999');await ev('document.querySelector("#lock-form").requestSubmit()');
    assert.deepEqual(await ev('Array.from(document.querySelectorAll("#lock-last .lock-cell"),cell=>cell.classList[1])'),['exact','absent','absent']);
    await click('#back-games');await click('#to-lock');assert.equal(await ev('document.querySelectorAll(".lock-log li").length'),1);
    await input('#lock-digit-1',code);await ev('document.querySelector("#lock-form").requestSubmit()');await click('#puzzle-new');await click('#back-games');
  });

  await check('Responsive viewports and keyboard focus', async () => {
    await sleep(3000);
    for (const [width, height] of [[320,568],[390,844],[820,1180],[1440,900]]) {
      await size(width, height, width < 1020);
      for (const tab of ['today','skills','stats','awards']) {
        await click('[data-tab="' + tab + '"]');
        assert(await ev('document.documentElement.scrollWidth <= innerWidth'), tab + ' at ' + width);
        if (tab === 'today' || tab === 'skills') await shot(tab + '-' + width);
      }
    }
    await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await ev('document.querySelector(".nav__b").focus()');
    await page('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 });
    await page('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    assert(await ev('document.activeElement.dataset.tab === "skills" && document.activeElement.matches(":focus-visible")'));
    assert(await ev('getComputedStyle(document.activeElement).transitionDuration === "0s"'));
  });

  await check('Successful reset, logout, isolated second account, cancel and confirm account removal', async () => {
    await click('[data-tab="today"]');
    await click('#to-me');
    await click('#reset');
    await wait('S.xp === 0 && !app.inert');
    assert.equal(accounts.get('learner@example.test').progress.xp, 0);
    await click('#logout');
    await wait('document.querySelector("#au-switch")');
    await page('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const accountCopy=await ev('localStorage.getItem(KEY)');
    await click('#guest-games');await click('#to-lock');await input('#lock-digit-1','888');await click('#lock-check');
    await page('Page.reload');await wait('document.querySelector("#guest-games")');await click('#guest-games');await click('#to-lock');
    assert(await ev('S.arcade.lock.guesses.includes("888") && !navigator.onLine'));
    await click('#back-games');await click('#back-today');
    assert.equal(await ev('localStorage.getItem(KEY)'),accountCopy);
    await page('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await click('#au-switch');
    await fill('#au-name', 'Другой ученик');
    await fill('#au-pass2', 'sample-password');
    await signIn('second@example.test', 'sample-password');
    await wait('document.querySelector(".hero")');
    assert.equal(await ev('S.xp'), 0);
    await click('#to-me');
    dialogDecision = false;
    await click('#del-acc');
    assert(await has('#logout'));
    dialogDecision = true;
    await click('#del-acc');
    await wait('document.querySelector("#auth-form")');
    assert(!accounts.has('second@example.test'));
    assert(accounts.has('learner@example.test'));
    await signIn('learner@example.test', 'sample-password');
    await wait('document.querySelector(".hero")');
  });

  await check('No unhandled JavaScript exceptions', async () => assert.deepEqual(exceptions, []));
  console.log('Результаты проверки:', out);
  await writeFile(join(out, 'test-results.json'), JSON.stringify({ tests, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  ws?.close();
  edge.kill();
  server.closeAllConnections();
  server.close();
}
