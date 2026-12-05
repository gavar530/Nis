/**
 * ChronoAge App Lock v3
 * - PIN 6-digit (purane 4-digit users chalte rahenge; pehle unlock pe auto-upgrade hota hai)
 * - PBKDF2-SHA256 (200k) + random salt + constant-time compare; weak fallback hata diya (fail-closed)
 * - Galat PIN lockout: 5 ke baad 30s -> 1m -> 5m -> 15m -> 1h (restart ke baad bhi persist)
 * - 12-digit recovery code (sirf ek baar dikhta hai). Purana "Erase all data & unlock" backdoor HATA diya
 * - App background me jate hi content hide; lock overlay tamper-guard (MutationObserver)
 * - Biometric result native se verify (nonce + HMAC) — agar native me biometricVerify ho
 * - Native "Data Guard" hook: B.setGuard / B.guardStatus / B.openGuardSetup (DataGuard.kt dekho)
 */
(function () {
  'use strict';
  const CA = window.CA, K = CA.K, store = CA.store, t = CA.t, B = CA.B, $ = (id) => document.getElementById(id);
  K.lock = 'chronoage_lock_v2'; // same key: purane users apne-aap upgrade ho jayenge
  let PIN_LEN = (() => { try { return +localStorage.getItem('chronoage_pinlen') === 4 ? 4 : 6; } catch (_) { return 6; } })();
  const REC_LEN = 12, ITER = 200000, GRACE_MS = 10000; // GRACE_MS = 0 => background se aate hi lock
  const STEPS = [30e3, 60e3, 300e3, 900e3, 3600e3];
  const root = document.documentElement, enc = new TextEncoder();
  let buf = '', mode = 'unlock', first = '', after = null, hiddenAt = 0, need = 4, cd = 0;
  let busy = false, locked = false, waitShown = false, proof = '', renew = false, nonce = '';

  /* ---------- helpers ---------- */
  const get = () => store.get(K.lock, null);
  const put = (p) => { const L = get(); if (L) store.set(K.lock, Object.assign({}, L, p)); };
  const nat = (fn, ...a) => { try { return B && B[fn] ? B[fn](...a) : undefined; } catch (_) { return undefined; } };
  const hex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');
  const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
  const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
  const eq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
  const nativeRec = (r) => JSON.stringify({ iter: r.iter, len: r.len, salt: r.salt, hash: r.hash, rsalt: r.rsalt, rhash: r.rhash });
  const checking = () => mode === 'unlock' || mode === 'verify' || mode === 'recover';
  const clock = () => { const L = get(), n = Date.now(); return L && L.seen > n ? L.seen : n; }; // clock peeche karne se faayda nahi
  const waitLeft = () => { const L = get(); return L && L.until ? Math.max(0, L.until - clock()) : 0; };
  const resetFails = () => put({ fails: 0, until: 0, seen: clock() });

  async function kdf(secret, saltHex, iter) { // crypto.subtle na ho to throw => lock fail-closed
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
    return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(saltHex), iterations: iter }, key, 256)));
  }
  async function legacy(pin, salt) { // SIRF purane record verify karne ke liye
    try { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(salt + ':' + pin)))); }
    catch (_) { let h = 5381; (salt + pin).split('').forEach((c) => { h = ((h << 5) + h + c.charCodeAt(0)) | 0; }); return 'x' + h; }
  }
  async function makeRec(pin, old, renewCode) {
    const keep = !renewCode && old && old.v === 3 && old.rhash, it = keep ? old.iter : ITER;
    const salt = hex(rnd(16)), rsalt = keep ? old.rsalt : hex(rnd(16));
    const code = keep ? '' : Array.from(crypto.getRandomValues(new Uint32Array(REC_LEN)), (n) => n % 10).join('');
    return {
      code,
      rec: { v: 3, iter: it, len: pin.length, salt, hash: await kdf(pin, salt, it), rsalt, rhash: keep ? old.rhash : await kdf(code, rsalt, it), bio: !!(old && old.bio), fails: 0, until: 0, seen: Date.now() }
    };
  }
  async function check(secret, L) { return L.v === 3 ? eq(await kdf(secret, L.salt, L.iter), L.hash) : eq(await legacy(secret, L.salt), L.hash); }

  /* ---------- UI ---------- */
  const css = document.createElement('style');
  css.textContent = 'html.ca-locked body>*:not(#lock){visibility:hidden!important}#lock{z-index:2147483647!important}' +
    '#lock.wait .keys{opacity:.35;pointer-events:none}#lock.rec .keys,#lock.rec .dots{display:none}' +
    '#lock .lk-code{font:700 26px/1.5 monospace;letter-spacing:.1em;text-align:center;margin:18px 0;user-select:all}';
  document.head.appendChild(css);
  if (get()) root.classList.add('ca-locked'); // cold start pe app ka content flash na ho

  const el = document.createElement('div'); el.id = 'lock'; el.className = 'hidden';
  el.innerHTML = '<button id="lk-x" class="icon-btn lk-x hidden" type="button" aria-label="Close">✕</button><svg class="lock-logo"><use href="#logo"/></svg><h2 id="lk-title"></h2><p id="lk-sub" class="muted"></p><div class="lk-code hidden" id="lk-code"></div><div class="dots" id="dots"></div><div class="keys" id="keys"></div><button id="lk-ok" class="btn hidden" type="button"></button><button id="lk-forgot" class="link" type="button"></button>';
  document.body.appendChild(el);
  $('keys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((k) => '<button type="button" data-k="' + k + '">' + (k === 'del' ? '⌫' : k === 'bio' ? '👆' : k) + '</button>').join('');

  function lockUI(on) { root.classList.toggle('ca-locked', !!on); }
  function paint() { lenUI(); document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('f', i < buf.length)); }
  function renderDots() { $('dots').innerHTML = '<i></i>'.repeat(need); paint(); }
  function err(msg) { $('lk-sub').textContent = t(msg); el.classList.add('shake'); CA.haptic(); setTimeout(() => el.classList.remove('shake'), 400); buf = ''; paint(); }
  function secure() { nat('setSecure', !!get()); }

  function countdown() {
    clearInterval(cd);
    const tick = () => {
      const w = checking() ? waitLeft() : 0;
      el.classList.toggle('wait', w > 0);
      if (w > 0) { waitShown = true; $('lk-sub').textContent = t('Too many attempts. Try again in') + ' ' + Math.ceil(w / 1000) + 's'; }
      else { clearInterval(cd); if (waitShown) { waitShown = false; $('lk-sub').textContent = ''; } }
    };
    tick(); if (waitLeft() > 0) cd = setInterval(tick, 1000);
  }
  function fail(msg) {
    const L = get() || {}, n = (L.fails || 0) + 1, pen = n < 5 ? 0 : STEPS[Math.min(n - 5, STEPS.length - 1)], c = clock();
    put({ fails: n, until: pen ? c + pen : 0, seen: c });
    err(msg || 'Wrong PIN'); countdown();
  }

  /* 4 / 6 digit chooser (visible only while creating a new PIN) */
  const lenBar = document.createElement('div'); lenBar.id = 'lk-len'; lenBar.className = 'seg lenseg hidden';
  lenBar.innerHTML = '<button type="button" data-n="4"></button><button type="button" data-n="6"></button>';
  $('dots').parentNode.insertBefore(lenBar, $('dots'));
  function lenUI() {
    const on = mode === 'set1' && !buf && !first;
    lenBar.classList.toggle('hidden', !on);
    if (on) [...lenBar.children].forEach((b) => { b.classList.toggle('on', +b.dataset.n === PIN_LEN); b.textContent = t(b.dataset.n + ' digits'); });
  }
  lenBar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || mode !== 'set1' || first || buf) return;
    PIN_LEN = +b.dataset.n; try { localStorage.setItem('chronoage_pinlen', PIN_LEN); } catch (_) {}
    need = PIN_LEN; renderDots(); CA.haptic();
  });

  function show(m, title, cb) {
    const L = get();
    mode = m; after = cb || null; buf = ''; first = ''; busy = false;
    need = m === 'recover' ? REC_LEN : (m === 'set1' || m === 'set2') ? PIN_LEN : (L && L.len) || 4;
    if (m === 'unlock') { locked = true; lockUI(true); }
    el.classList.remove('rec'); $('lk-code').classList.add('hidden'); $('lk-ok').classList.add('hidden');
    renderDots();
    $('lk-title').textContent = t(title); $('lk-sub').textContent = '';
    $('lk-x').classList.toggle('hidden', m === 'unlock');
    const bioOn = m === 'unlock' && L && L.bio && B && B.biometricAuth;
    document.querySelector('[data-k=bio]').style.visibility = bioOn ? 'visible' : 'hidden';
    $('lk-forgot').classList.toggle('hidden', m !== 'unlock'); $('lk-forgot').textContent = t('Forgot PIN?');
    el.classList.remove('hidden');
    countdown();
    if (bioOn) setTimeout(bio, 250);
  }
  function showRecovery(code, cb) {
    mode = 'rec'; after = cb || null; buf = ''; need = 0; renderDots();
    el.classList.add('rec'); el.classList.remove('hidden'); $('lk-x').classList.add('hidden'); $('lk-forgot').classList.add('hidden');
    $('lk-title').textContent = t('Save your recovery code');
    $('lk-sub').textContent = t('Write it down and keep it safe. It is shown only once and is the only way to reset a forgotten PIN.');
    $('lk-code').textContent = code.replace(/(\d{4})(?=\d)/g, '$1 '); $('lk-code').classList.remove('hidden');
    $('lk-ok').textContent = t('I saved it'); $('lk-ok').classList.remove('hidden');
  }
  function hide() {
    locked = false; lockUI(false); clearInterval(cd);
    el.classList.add('hidden'); el.classList.remove('rec', 'wait');
    $('lk-code').textContent = ''; $('lk-code').classList.add('hidden'); $('lk-ok').classList.add('hidden');
    buf = ''; first = '';
  }

  /* ---------- biometric (native result ko verify karke hi maano) ---------- */
  function bio() {
    if (!(B && B.biometricAuth) || !locked || mode !== 'unlock') return;
    try { if (B.biometricVerify) { nonce = hex(rnd(16)); B.biometricAuth(nonce); } else B.biometricAuth(); } catch (_) {}
  }
  function onBio(ok, sig) {
    if (!ok || !locked || mode !== 'unlock') return;
    if (B && B.biometricVerify) {
      let v = false; try { v = !!B.biometricVerify(nonce, String(sig || '')); } catch (_) {}
      nonce = ''; if (!v) return;
    }
    resetFails(); const cb = after; hide(); if (cb) cb();
  }
  try { Object.defineProperty(window, '__onBio', { value: onBio, writable: false, configurable: false }); } catch (_) { window.__onBio = onBio; }

  /* ---------- settings rows ---------- */
  function guardRow() {
    if (!(B && B.guardStatus)) return;
    let r = $('guard-row');
    if (!r) {
      r = document.createElement('div'); r.id = 'guard-row'; r.className = 'guard-row hidden';
      r.innerHTML = '<span id="guard-txt"></span><button id="guard-btn" class="link" type="button"></button>';
      const a = $('lk-change'); a.parentNode.insertBefore(r, a.nextSibling);
      $('guard-btn').addEventListener('click', () => nat('openGuardSetup'));
    }
    let s = {}; try { s = JSON.parse(B.guardStatus()); } catch (_) {}
    const full = !!(s.admin && s.a11y);
    r.classList.toggle('hidden', !get());
    $('guard-txt').textContent = t('Data Guard') + ': ' + t(full ? 'Active' : 'Setup needed');
    $('guard-btn').textContent = t('Enable'); $('guard-btn').classList.toggle('hidden', full);
  }
  function sync() {
    const L = get(), bioOK = !!(B && B.biometricAvailable && B.biometricAvailable());
    $('s-lock').checked = !!L; $('bio-row').classList.toggle('hidden', !L || !bioOK);
    $('lk-change').classList.toggle('hidden', !L); $('s-bio').checked = !!(L && L.bio);
    guardRow();
  }

  /* ---------- main flow ---------- */
  async function submit() {
    if (busy) return; busy = true;
    try {
      const L = get(), pin = buf;
      if (mode === 'set1') { first = pin; buf = ''; mode = 'set2'; paint(); $('lk-title').textContent = t('Confirm PIN'); return; }
      if (mode === 'set2') {
        if (pin !== first) { mode = 'set1'; first = ''; $('lk-title').textContent = t('Create a PIN'); return err('PINs do not match'); }
        const m = await makeRec(pin, L, renew);
        if (nat('setGuard', nativeRec(m.rec), proof) === false) { mode = 'set1'; first = ''; $('lk-title').textContent = t('Create a PIN'); return err('Could not save'); }
        store.set(K.lock, m.rec); proof = ''; renew = false;
        const done = () => { sync(); secure(); CA.toast(t('App lock is on')); if (B && B.openGuardSetup) setTimeout(() => CA.toast(t('Turn on Data Guard in Settings to block uninstall and clear data')), 1800); };
        if (m.code) showRecovery(m.code, done); else { hide(); done(); }
        return;
      }
      if (!L) return hide();
      if (mode === 'recover') {
        if (!L.rhash || !eq(await kdf(pin, L.rsalt, L.iter), L.rhash)) return fail('Wrong code');
        resetFails(); proof = pin; renew = true; return show('set1', 'Create a PIN'); // locked abhi true hai
      }
      if (!(await check(pin, L))) return fail('Wrong PIN');
      resetFails();
      const cb = after;
      if (L.v !== 3 && mode === 'unlock') { // purana record: PBKDF2 me badlo + recovery code do
        const m = await makeRec(pin, L, true);
        nat('setGuard', nativeRec(m.rec), '');
        store.set(K.lock, m.rec); hide();
        return showRecovery(m.code, () => { sync(); secure(); if (cb) cb(pin); });
      }
      hide(); if (cb) cb(pin);
    } catch (_) {
      if (mode === 'set1' || mode === 'set2') mode = 'set1';
      err('Secure storage unavailable');
    } finally { busy = false; }
  }

  $('keys').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || busy) return;
    if (checking() && waitLeft() > 0) return;
    const k = b.dataset.k; CA.haptic();
    if (k === 'bio') return bio();
    if (k === 'del') buf = buf.slice(0, -1); else if (/^\d$/.test(k) && buf.length < need) buf += k;
    paint(); if (buf.length === need && need > 0) setTimeout(submit, 120);
  });
  $('lk-x').addEventListener('click', () => {
    proof = ''; renew = false;
    if (locked) return show('unlock', 'Enter PIN'); // recovery se wapas -> lock screen (app khulna nahi chahiye)
    hide(); sync();
  });
  $('lk-ok').addEventListener('click', () => { const cb = after; hide(); if (cb) cb(); });
  $('lk-forgot').addEventListener('click', () => {
    const L = get();
    if (!L || !L.rhash) { $('lk-sub').textContent = t('No recovery code yet. Unlock with your PIN once to create one.'); return; }
    show('recover', 'Enter recovery code');
  });

  $('s-lock').addEventListener('change', () => {
    if ($('s-lock').checked) show('set1', 'Create a PIN');
    else show('verify', 'Enter PIN to turn off', (pin) => {
      if (nat('setGuard', '', pin) === false) { CA.toast(t('Wrong PIN')); return sync(); }
      store.set(K.lock, null); proof = ''; sync(); secure(); CA.toast(t('App lock is off'));
    });
  });
  $('s-bio').addEventListener('change', () => put({ bio: $('s-bio').checked }));
  $('lk-change').addEventListener('click', () => show('verify', 'Enter your current PIN', (pin) => { proof = pin; show('set1', 'Create a PIN'); }));

  /* ---------- background / tamper ---------- */
  document.addEventListener('visibilitychange', () => {
    if (!get()) return;
    const open = !el.classList.contains('hidden'); // lock ya koi lock-flow already khula hai
    if (document.hidden) { hiddenAt = Date.now(); if (!open) lockUI(true); return; } // recents me content na dikhe
    sync();
    if (open) return;
    if (hiddenAt && Date.now() - hiddenAt > GRACE_MS) show('unlock', 'Enter PIN'); else lockUI(false);
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted && get() && !locked) show('unlock', 'Enter PIN'); });
  new MutationObserver(() => { // lock chalu hai to overlay hataane/chhupane ki koshish wapas ulti kar do
    if (!locked) return;
    if (!el.isConnected) document.body.appendChild(el);
    if (el.classList.contains('hidden')) el.classList.remove('hidden');
    if (el.hasAttribute('style')) el.removeAttribute('style');
    if (!root.classList.contains('ca-locked')) root.classList.add('ca-locked');
  }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });

  sync(); secure(); if (get()) show('unlock', 'Enter PIN');
})();
