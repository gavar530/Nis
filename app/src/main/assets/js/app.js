/** ChronoAge 2.0 — UI controller */
(function () {
  const E = window.AgeCalcEngine;
  const $ = (id) => document.getElementById(id);
  const B = window.AndroidBridge || null;
  const K = { set: 'chronoage_settings_v2', prof: 'age_calculator_profiles_v1', dob: 'chronoage_dob_v2', ev: 'chronoage_event_v2' };
  const DEF = { theme: 'auto', accent: 'violet', splash: true, haptic: true, ticker: true, life: 80,
    n: { daily: false, weekly: false, monthly: false, bday: false, event: false, time: '09:00', wday: 2, mday: 1 } };
  let pushT = null;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
      if (B && B.setReminders) { clearTimeout(pushT); pushT = setTimeout(pushN, 400); }
    },
    clear() { try { Object.values(K).forEach((k) => localStorage.removeItem(k)); } catch (_) {} }
  };
  let S = Object.assign({}, DEF, store.get(K.set, {}));
  S.n = Object.assign({}, DEF.n, S.n);
  let last = null, tickBase = 0, toastT = null, splashT = null, op = 1, wipeArm = false;
  const fmt = (n) => Number(n).toLocaleString('en-US');
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  const dFmt = (d, o) => d.toLocaleDateString('en-US', o || { day: 'numeric', month: 'short', year: 'numeric' });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const todayISO = () => E.formatISODate(new Date());

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2000);
  }
  function haptic() { if (S.haptic && B && B.haptic) { try { B.haptic(); } catch (_) {} } }
  function saveS() { store.set(K.set, S); }

  /* ---------- Theme & settings ---------- */
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const dark = S.theme === 'auto' ? (mq ? mq.matches : true) : S.theme === 'dark';
    const r = document.documentElement;
    r.dataset.theme = dark ? 'dark' : 'light'; r.dataset.accent = S.accent;
    document.querySelector('meta[name=theme-color]').content = dark ? '#070a14' : '#eef1ff';
    if (B && B.setTheme) { try { B.setTheme(!dark); } catch (_) {} }
    document.querySelectorAll('#themeseg button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.theme));
    document.querySelectorAll('#accents button').forEach((b) => b.classList.toggle('on', b.dataset.v === S.accent));
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', () => S.theme === 'auto' && applyTheme());
  $('themeseg').addEventListener('click', (e) => { const v = e.target.dataset.v; if (v) { S.theme = v; saveS(); applyTheme(); haptic(); } });
  $('accents').addEventListener('click', (e) => { const v = e.target.dataset.v; if (v) { S.accent = v; saveS(); applyTheme(); haptic(); } });
  $('theme-quick').addEventListener('click', () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; saveS(); applyTheme(); haptic(); });
  [['s-splash', 'splash'], ['s-haptic', 'haptic'], ['s-ticker', 'ticker']].forEach(([id, key]) => {
    $(id).checked = !!S[key];
    $(id).addEventListener('change', () => { S[key] = $(id).checked; saveS(); haptic(); if (key === 'ticker') tick(); });
  });
  $('s-life').value = S.life;
  $('s-life').addEventListener('change', () => { S.life = Math.min(120, Math.max(40, parseInt($('s-life').value, 10) || 80)); $('s-life').value = S.life; saveS(); render(); });
  $('wipe').addEventListener('click', () => {
    if (!wipeArm) { wipeArm = true; $('wipe').textContent = 'Tap again to confirm'; setTimeout(() => { wipeArm = false; $('wipe').textContent = 'Clear all data'; }, 3000); return; }
    if (B && B.setReminders) { try { B.setReminders('{}'); } catch (_) {} }
    store.clear(); S = Object.assign({}, DEF); wipeArm = false; location.reload();
  });
  if (B && B.version) { try { $('ver').textContent = B.version(); } catch (_) {} }

  /* ---------- Splash ---------- */
  const splash = $('splash');
  function hideSplash() { splash.classList.add('out'); clearTimeout(splashT); }
  $('skip').addEventListener('click', hideSplash);
  if (S.splash) splashT = setTimeout(hideSplash, 2200); else splash.classList.add('out');

  /* ---------- Tabs ---------- */
  let tab = 'home';
  function go(name) {
    tab = name;
    ['home', 'compare', 'tools', 'insights', 'settings'].forEach((t) => $('tab-' + t).classList.toggle('hidden', t !== name));
    document.querySelectorAll('#bnav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    window.scrollTo(0, 0);
  }
  $('bnav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { go(b.dataset.tab); haptic(); } });
  window.__onBack = () => { if (tab !== 'home') { go('home'); return true; } return false; };

  /* ---------- Age calculation ---------- */
  const dob = $('dob'), target = $('target');
  function showErr(msg) { $('err').textContent = msg; $('err').classList.toggle('hidden', !msg); }

  function render() {
    const d = E.parseLocalDate(dob.value), t = E.parseLocalDate(target.value);
    const has = !!d && !!t;
    $('empty').classList.toggle('hidden', has); $('results').classList.toggle('hidden', !has);
    $('ins-empty').classList.toggle('hidden', has); $('ins-body').classList.toggle('hidden', !has);
    last = null; $('zpill').textContent = '✨ —';
    if (!has) { showErr(''); return; }
    if (d > t) { showErr('Date of Birth, "Age as of" date se baad ki nahi ho sakti.'); $('results').classList.add('hidden'); $('ins-body').classList.add('hidden'); return; }
    showErr('');
    const diff = E.calcCalendarDiff(d, t), days = E.utcDays(d, t), weeks = Math.floor(days / 7);
    const wk = d.toLocaleDateString('en-US', { weekday: 'long' });
    const zod = E.getWesternZodiac(d.getMonth() + 1, d.getDate()), chi = E.getChineseZodiac(d.getFullYear());
    $('y').textContent = diff.years; $('m').textContent = diff.months; $('d').textContent = diff.days; $('h').textContent = fmt(weeks);
    $('born').textContent = 'Born on ' + wk + ', ' + dFmt(d); $('zpill').textContent = '✨ ' + zod;
    $('tm').textContent = fmt(diff.years * 12 + diff.months); $('tw').textContent = fmt(weeks); $('td').textContent = fmt(days);
    $('th').textContent = fmt(days * 24); $('tmin').textContent = fmt(days * 1440);
    const nb = E.getNextBirthday(d, t);
    $('bdays').textContent = nb.daysLeft; $('bdate').textContent = nb.daysLeft === 0 ? '🎉 Happy Birthday!' : dFmt(nb.nextBday, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    $('bpct').textContent = nb.progressPct + '%'; $('bbar').style.width = nb.progressPct + '%';
    $('rbar').style.strokeDashoffset = 339.3 * (1 - nb.progressPct / 100);
    $('iz').textContent = zod; $('ic').textContent = chi; $('is').textContent = E.getBirthstone(d.getMonth() + 1);
    $('iw').textContent = wk; $('ig').textContent = E.getGeneration(d.getFullYear()); $('iy').textContent = d.getFullYear();
    const yrs = days / 365.2425, lp = Math.min(100, Math.round((yrs / S.life) * 100));
    $('lifepct').textContent = lp + '%'; $('lifebar').style.width = lp + '%'; $('lifelbl').textContent = 'of ' + S.life + ' years';
    const f = [['❤️ Heartbeats', days * 1440 * 72], ['🌬️ Breaths taken', days * 1440 * 16], ['🌙 Full moons seen', days / 29.53],
      ['🌍 Km travelled around Sun', yrs * 940e6], ['😴 Years spent sleeping', days / 3 / 365.2425]];
    $('facts').innerHTML = f.map(([l, v]) => '<div><span>' + l + '</span><b>' + (v < 100 ? v.toFixed(1) : compact.format(Math.floor(v))) + '</b></div>').join('');
    $('planets').innerHTML = E.getPlanetaryAges(days).map((p) => '<div><span>' + p.name + ' ' + p.symbol + '</span><b>' + p.age + '</b></div>').join('');
    $('miles').innerHTML = E.getMilestones(d, days).map((m) => '<div><div><b>' + m.label + '</b><small>' + dFmt(m.date) + '</small></div><span class="badge ' + (m.achieved ? 'done' : 'soon') + '">' + (m.achieved ? 'Done' : 'Upcoming') + '</span></div>').join('');
    tickBase = days * 86400; last = { diff, wk, zod, days, nb: nb.daysLeft };
    tick();
  }
  function tick() {
    const live = target.value === todayISO(), box = $('secs').parentElement;
    box.classList.toggle('hidden', !S.ticker || !last);
    if (!last) return;
    const n = new Date(), s = live ? n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds() : 0;
    $('secs').textContent = fmt(tickBase + s);
  }
  setInterval(tick, 1000);

  function onDob() { store.set(K.dob, dob.value); render(); }
  dob.addEventListener('input', onDob); target.addEventListener('input', render);
  $('today-btn').addEventListener('click', () => { target.value = todayISO(); render(); haptic(); });

  /* ---------- Profiles ---------- */
  const profs = () => { const p = store.get(K.prof, []); return Array.isArray(p) ? p : []; };
  function renderProfiles() {
    const l = profs();
    $('profiles').innerHTML = l.length ? l.map((p, i) => '<div class="chip"><button type="button" data-l="' + i + '">' + esc(p.name) + '</button><button type="button" class="x" data-x="' + i + '" aria-label="Remove">&times;</button></div>').join('') : '<span class="muted">Koi saved birthday nahi</span>';
  }
  $('profiles').addEventListener('click', (e) => {
    const l = profs(), b = e.target.closest('button'); if (!b) return;
    if (b.dataset.l !== undefined && l[b.dataset.l]) { dob.value = l[b.dataset.l].dob; onDob(); toast('Loaded ' + l[b.dataset.l].name); haptic(); }
    if (b.dataset.x !== undefined) { l.splice(Number(b.dataset.x), 1); store.set(K.prof, l); renderProfiles(); }
  });
  $('psave').addEventListener('click', () => {
    const name = $('pname').value.trim();
    if (!name) return toast('Pehle naam likhiye');
    if (!E.parseLocalDate(dob.value)) return toast('Valid birth date chuniye');
    const l = profs().filter((p) => p.name.toLowerCase() !== name.toLowerCase());
    l.unshift({ name, dob: dob.value }); store.set(K.prof, l.slice(0, 10));
    $('pname').value = ''; renderProfiles(); toast('Saved ' + name); haptic();
  });

  /* ---------- Share / copy ---------- */
  function summary() {
    if (!last) return '';
    const { diff, wk, zod, days, nb } = last;
    return '🎂 ChronoAge\nAge: ' + diff.years + 'y ' + diff.months + 'm ' + diff.days + 'd\nBorn on: ' + wk + ' • ' + zod + '\nDays lived: ' + fmt(days) + '\nNext birthday in: ' + nb + ' days';
  }
  function copyText(text, ok) {
    const done = () => toast(ok);
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(() => fb()); } else fb();
    function fb() {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (_) { toast('Copy nahi ho paya'); }
      document.body.removeChild(ta);
    }
  }
  function share(text) {
    haptic();
    if (!text) return toast('Pehle birth date chuniye');
    if (B && B.share) { try { B.share(text); return; } catch (_) {} }
    if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
    copyText(text, 'Copied!');
  }
  $('share').addEventListener('click', () => share(summary()));
  $('share-top').addEventListener('click', () => share(summary()));
  $('copy').addEventListener('click', () => { haptic(); last ? copyText(summary(), 'Age summary copied!') : toast('Pehle birth date chuniye'); });
  $('shareapp').addEventListener('click', () => share('🎂 ChronoAge — free, offline, ad-free Age Calculator. Exact age, birthday countdown, planets & more!'));

  /* ---------- Compare ---------- */
  function compare() {
    const a = E.parseLocalDate($('c1').value), b = E.parseLocalDate($('c2').value);
    if (!a || !b) { $('cmain').textContent = '—'; $('csub').textContent = 'Select two dates'; return; }
    const lo = a <= b ? a : b, hi = a <= b ? b : a, df = E.calcCalendarDiff(lo, hi), n = E.utcDays(lo, hi);
    $('cmain').textContent = df.years + 'y ' + df.months + 'm ' + df.days + 'd';
    $('csub').textContent = fmt(n) + ' days • ' + fmt(Math.floor(n / 7)) + ' weeks';
  }
  $('c1').addEventListener('input', compare); $('c2').addEventListener('input', compare);
  $('cswap').addEventListener('click', () => { const v = $('c1').value; $('c1').value = $('c2').value; $('c2').value = v; compare(); haptic(); });

  /* ---------- Date add / subtract ---------- */
  function dateCalc() {
    const b = E.parseLocalDate($('tbase').value), n = Math.max(0, parseInt($('tamt').value, 10) || 0);
    if (!b) { $('tres').textContent = '—'; $('tsub').textContent = ''; return; }
    const r = E.addToDate(b, op * n, $('tunit').value), diff = E.utcDays(new Date(), r);
    $('tres').textContent = dFmt(r, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    $('tsub').textContent = diff === 0 ? 'Aaj hi!' : diff > 0 ? fmt(diff) + ' days from today' : fmt(-diff) + ' days ago';
  }
  $('opseg').addEventListener('click', (e) => { const v = e.target.dataset.op; if (!v) return; op = Number(v); document.querySelectorAll('#opseg button').forEach((b) => b.classList.toggle('on', b === e.target)); dateCalc(); haptic(); });
  ['tbase', 'tamt', 'tunit'].forEach((id) => $(id).addEventListener('input', dateCalc));

  /* ---------- Event countdown ---------- */
  function event() {
    const ev = store.get(K.ev, null), d = ev && E.parseLocalDate(ev.date);
    if (!d) { $('evtitle').textContent = 'Countdown'; $('evres').textContent = '—'; $('evsub').textContent = 'Set an event to start counting'; return; }
    const n = E.utcDays(new Date(), d);
    $('evtitle').textContent = ev.name || 'Event';
    $('evres').textContent = n === 0 ? 'Aaj hai! 🎉' : n > 0 ? fmt(n) + ' days left' : fmt(-n) + ' days ago';
    $('evsub').textContent = dFmt(d, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  }
  $('evsave').addEventListener('click', () => {
    if (!E.parseLocalDate($('evdate').value)) return toast('Event date chuniye');
    store.set(K.ev, { name: $('evname').value.trim() || 'Event', date: $('evdate').value }); event(); toast('Event saved'); haptic();
  });
  $('evclear').addEventListener('click', () => { store.set(K.ev, null); $('evname').value = ''; $('evdate').value = ''; event(); haptic(); });

  /* ---------- Notifications ---------- */
  function pushN() {
    if (!B || !B.setReminders) return;
    const n = S.n, ev = store.get(K.ev, null);
    const cfg = { time: n.time, wday: n.wday, mday: n.mday, dob: store.get(K.dob, '') || '',
      daily: n.daily, weekly: n.weekly, monthly: n.monthly, bday: n.bday,
      profiles: profs().map((p) => ({ name: p.name, dob: p.dob })),
      event: n.event && ev ? { name: ev.name, date: ev.date } : null };
    try { B.setReminders(JSON.stringify(cfg)); } catch (_) {}
  }
  let permDenied = false;
  function nStatus() {
    const ok = !!(B && B.notifEnabled && B.notifEnabled());
    $('nstatus').textContent = !B ? 'Notifications sirf Android app mein kaam karte hain.' : ok ? '✅ Notifications allowed hain.' : '⚠️ Notifications band hain — "Allow" dabaiye.';
    $('nperm').classList.toggle('hidden', !B || ok); $('ntest').classList.toggle('hidden', !B || !ok);
    $('nperm').textContent = permDenied ? 'Open settings' : 'Allow notifications';
  }
  window.__onNotifPerm = (ok) => { permDenied = !ok; nStatus(); toast(ok ? 'Notifications on 🔔' : 'Allow nahi hua — Open settings dabaiye'); if (ok) pushN(); };
  $('nperm').addEventListener('click', () => { if (!B) return; haptic(); permDenied && B.openNotifSettings ? B.openNotifSettings() : B.requestNotifPermission(); });
  $('ntest').addEventListener('click', () => { haptic(); B && B.testNotification && B.testNotification(); toast('Test notification bheja'); });
  ['daily', 'weekly', 'monthly', 'bday', 'event'].forEach((k) => {
    $('n-' + k).checked = !!S.n[k];
    $('n-' + k).addEventListener('change', () => {
      S.n[k] = $('n-' + k).checked; saveS(); haptic();
      if (S.n[k] && B && B.notifEnabled && !B.notifEnabled()) B.requestNotifPermission();
    });
  });
  for (let i = 1; i <= 28; i++) $('n-mday').insertAdjacentHTML('beforeend', '<option value="' + i + '">' + i + '</option>');
  $('n-time').value = S.n.time; $('n-wday').value = S.n.wday; $('n-mday').value = S.n.mday;
  $('n-time').addEventListener('change', () => { S.n.time = $('n-time').value || '09:00'; saveS(); });
  $('n-wday').addEventListener('change', () => { S.n.wday = Number($('n-wday').value); saveS(); });
  $('n-mday').addEventListener('change', () => { S.n.mday = Number($('n-mday').value); saveS(); });
  document.addEventListener('visibilitychange', nStatus);

  /* ---------- Init ---------- */
  const hr = new Date().getHours();
  $('greet').textContent = (hr < 5 ? 'Shubh raatri 🌙' : hr < 12 ? 'Suprabhat ☀️' : hr < 17 ? 'Namaste 👋' : hr < 21 ? 'Shubh sandhya 🌇' : 'Shubh raatri 🌙');
  const td = todayISO();
  dob.max = td; target.value = td; dob.value = store.get(K.dob, '') || '';
  $('tbase').value = td; $('c1').value = ''; $('c2').value = td;
  const sev = store.get(K.ev, null); if (sev) { $('evname').value = sev.name; $('evdate').value = sev.date; }
  applyTheme(); renderProfiles(); nStatus(); pushN(); render(); compare(); dateCalc(); event();
})();
