/** ChronoAge app lock — 4-digit PIN (+ optional fingerprint on Android 11+) */
(function () {
  const CA = window.CA, K = CA.K, store = CA.store, t = CA.t, B = CA.B, $ = (id) => document.getElementById(id);
  K.lock = 'chronoage_lock_v2';
  const get = () => store.get(K.lock, null);
  let buf = '', mode = 'unlock', first = '', after = null, hiddenAt = 0, forgot = false;

  async function sha(pin, salt) {
    try {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
      return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (_) { let h = 5381; (salt + pin).split('').forEach((c) => { h = ((h << 5) + h + c.charCodeAt(0)) | 0; }); return 'x' + h; }
  }
  const el = document.createElement('div'); el.id = 'lock'; el.className = 'hidden';
  el.innerHTML = '<button id="lk-x" class="icon-btn lk-x hidden" type="button" aria-label="Close">✕</button><svg class="lock-logo"><use href="#logo"/></svg><h2 id="lk-title"></h2><p id="lk-sub" class="muted"></p><div class="dots" id="dots"><i></i><i></i><i></i><i></i></div><div class="keys" id="keys"></div><button id="lk-forgot" class="link" type="button"></button>';
  document.body.appendChild(el);
  $('keys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((k) => '<button type="button" data-k="' + k + '">' + (k === 'del' ? '⌫' : k === 'bio' ? '👆' : k) + '</button>').join('');

  const dots = () => document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('f', i < buf.length));
  function show(m, title, cb) {
    mode = m; after = cb || null; buf = ''; first = ''; forgot = false; dots();
    $('lk-title').textContent = t(title); $('lk-sub').textContent = '';
    $('lk-x').classList.toggle('hidden', m === 'unlock');
    const L = get(), bioOn = m === 'unlock' && L && L.bio && B && B.biometricAuth;
    document.querySelector('[data-k=bio]').style.visibility = bioOn ? 'visible' : 'hidden';
    $('lk-forgot').classList.toggle('hidden', m !== 'unlock'); $('lk-forgot').textContent = t('Forgot PIN?');
    el.classList.remove('hidden');
    if (bioOn) setTimeout(() => { try { B.biometricAuth(); } catch (_) {} }, 250);
  }
  function hide() { el.classList.add('hidden'); buf = ''; }
  function err(msg) { $('lk-sub').textContent = t(msg); el.classList.add('shake'); CA.haptic(); setTimeout(() => el.classList.remove('shake'), 400); buf = ''; dots(); }
  function secure() { if (B && B.setSecure) { try { B.setSecure(!!get()); } catch (_) {} } }
  function sync() {
    const L = get(), bioOK = !!(B && B.biometricAvailable && B.biometricAvailable());
    $('s-lock').checked = !!L; $('bio-row').classList.toggle('hidden', !L || !bioOK);
    $('lk-change').classList.toggle('hidden', !L); $('s-bio').checked = !!(L && L.bio);
  }
  async function submit() {
    const L = get();
    if (mode === 'set1') { first = buf; buf = ''; dots(); mode = 'set2'; $('lk-title').textContent = t('Confirm PIN'); return; }
    if (mode === 'set2') {
      if (buf !== first) { mode = 'set1'; $('lk-title').textContent = t('Create a 4-digit PIN'); return err('PINs do not match'); }
      const salt = Math.random().toString(36).slice(2);
      store.set(K.lock, { salt, hash: await sha(buf, salt), bio: !!(L && L.bio) });
      hide(); sync(); secure(); CA.toast(t('App lock is on')); return;
    }
    if (!L) return hide();
    if ((await sha(buf, L.salt)) !== L.hash) return err('Wrong PIN');
    hide(); if (after) after();
  }
  $('keys').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; CA.haptic();
    if (k === 'bio') { if (B && B.biometricAuth) B.biometricAuth(); return; }
    if (k === 'del') buf = buf.slice(0, -1); else if (buf.length < 4) buf += k;
    dots(); if (buf.length === 4) setTimeout(submit, 120);
  });
  $('lk-x').addEventListener('click', () => { hide(); sync(); });
  $('lk-forgot').addEventListener('click', () => {
    if (!forgot) { forgot = true; $('lk-forgot').textContent = t('Erase all data & unlock — tap again'); return; }
    Object.values(K).forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
    if (B) { try { B.setReminders('{}'); B.setSecure(false); } catch (_) {} }
    location.reload();
  });
  window.__onBio = (ok) => { if (ok && mode === 'unlock') hide(); };

  $('s-lock').addEventListener('change', () => {
    if ($('s-lock').checked) show('set1', 'Create a 4-digit PIN');
    else show('verify', 'Enter PIN to turn off', () => { store.set(K.lock, null); sync(); secure(); CA.toast(t('App lock is off')); });
  });
  $('s-bio').addEventListener('change', () => { const L = get(); if (L) { L.bio = $('s-bio').checked; store.set(K.lock, L); } });
  $('lk-change').addEventListener('click', () => show('verify', 'Enter your current PIN', () => show('set1', 'Create a 4-digit PIN')));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (get() && hiddenAt && Date.now() - hiddenAt > 15000 && el.classList.contains('hidden')) show('unlock', 'Enter PIN');
  });
  sync(); secure(); if (get()) show('unlock', 'Enter PIN');
})();
