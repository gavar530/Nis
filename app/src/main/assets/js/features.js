/** ChronoAge — extra features: family birthdays, badges, calculators, wishes, backup/restore */
(function () {
  const CA = window.CA, E = CA.E, t = CA.t, B = CA.B, K = CA.K, store = CA.store;
  const $ = (id) => document.getElementById(id);
  const num = (n) => Number(n).toLocaleString('en-US');
  const iso = (d) => E.formatISODate(d);
  const today = () => E.parseLocalDate(iso(new Date()));
  const val = (id) => E.parseLocalDate($(id).value);
  const dstr = (d, o) => d.toLocaleDateString(CA.loc(), o || { day: 'numeric', month: 'short', year: 'numeric' });
  const FULL = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' };
  const ymd = (f) => f.years + t('y') + ' ' + f.months + t('m') + ' ' + f.days + t('d');
  const set = (a, b, c) => { $(a).textContent = b; if (c !== undefined) $(a.replace(/res$/, 'sub')).textContent = c; };
  K.tog = 'chronoage_tog_v2';
  let fam = [];

  /* Family birthdays */
  function family() {
    const n = today();
    fam = CA.profs().map((p) => { const d = E.parseLocalDate(p.dob); return d && { p, d, nb: E.getNextBirthday(d, n) }; })
      .filter(Boolean).sort((a, b) => a.nb.daysLeft - b.nb.daysLeft);
    $('fam-card').classList.toggle('hidden', !fam.length);
    $('fam').innerHTML = fam.map((x, i) => '<div><span>' + CA.esc(x.p.name) + ' <small class="muted">• ' + t('turns {0}', x.nb.nextBday.getFullYear() - x.d.getFullYear()) +
      '</small></span><b>' + (x.nb.daysLeft === 0 ? '🎉' : x.nb.daysLeft + ' ' + t('days')) + '<button class="mini" type="button" data-i="' + i + '" aria-label="Calendar">📅</button></b></div>').join('');
  }
  $('fam').addEventListener('click', (e) => {
    const b = e.target.closest('button'), x = b && fam[b.dataset.i]; if (!x) return;
    CA.haptic();
    if (B && B.addToCalendar) { try { B.addToCalendar(x.p.name + ' 🎂', iso(x.nb.nextBday)); } catch (_) {} } else CA.toast(t('Calendar works in the Android app'));
  });

  /* Badges */
  function badges(last) {
    const days = last ? last.days : -1;
    $('badges').innerHTML = [[100, '🌱'], [1000, '⭐'], [5000, '🔥'], [10000, '🏆'], [15000, '💎'], [20000, '👑'], [25000, '🚀'], [30000, '🌟']]
      .map(([d, e]) => '<div class="' + (days >= d ? '' : 'lock') + '"><span>' + num(d) + ' ' + t('days') + '</span><b>' + (days >= d ? e : '🔒') + '</b></div>').join('');
  }

  /* Calculators */
  function together() {
    const d = val('tg'), n = today();
    if (!d) return set('tgres', '—', '');
    store.set(K.tog, $('tg').value);
    if (d > n) return set('tgres', t('Starts in {0} days', num(E.utcDays(n, d))), '');
    set('tgres', ymd(E.calcCalendarDiff(d, n)), num(E.utcDays(d, n)) + ' ' + t('days') + ' • ' + t('Next anniversary in {0} days', E.getNextBirthday(d, n).daysLeft));
  }
  function working() {
    let a = val('w1'), b = val('w2');
    if (!a || !b) return set('wres', '—', '');
    if (a > b) [a, b] = [b, a];
    const six = $('wk').value === '6', total = E.utcDays(a, b) + 1, x = new Date(a); let c = 0;
    for (let i = 0; i < total; i++) { const g = x.getDay(); if (g !== 0 && (six || g !== 6)) c++; x.setDate(x.getDate() + 1); }
    set('wres', num(c) + ' ' + t('working days'), num(total) + ' ' + t('days total') + ' • ' + num(total - c) + ' ' + t('days off'));
  }
  function elig() {
    const d = E.parseLocalDate(CA.dob()), c = val('el');
    if (!d || !c) return set('elres', '—', t('Choose your date of birth first'));
    if (d > c) return set('elres', '—', t('Cut-off is before date of birth'));
    const f = E.calcCalendarDiff(d, c), mn = +$('elmin').value || 0, mx = +$('elmax').value || 0;
    const ok = f.years >= mn && (f.years < mx || (f.years === mx && !f.months && !f.days));
    set('elres', t(ok ? '✅ Eligible' : '❌ Not eligible'), t('Age on {0}', dstr(c)) + ': ' + ymd(f));
  }
  function life() {
    const d = E.parseLocalDate(CA.dob()), n = today(), r = +$('ret').value || 60;
    if (!d) set('retres', '—', t('Choose your date of birth first'));
    else { const rd = E.addToDate(d, r, 'years'); set('retres', dstr(rd, FULL), rd <= n ? t('Already reached') : t('{0} left', ymd(E.calcCalendarDiff(n, rd)))); }
    const l = val('lmp');
    if (!l) return set('lmpres', '—', t('Enter last period date'));
    const due = E.addToDate(l, 280, 'days'), dd = E.utcDays(l, n);
    set('lmpres', dstr(due, FULL), (dd < 0 ? '' : t('{0} weeks {1} days now', Math.floor(dd / 7), dd % 7)) + (due >= n ? ' • ' + t('{0} days to go', E.utcDays(n, due)) : ''));
  }
  function conv() {
    const d = val('cv'); if (!d) return;
    const f = (ca) => { try { return new Intl.DateTimeFormat(CA.loc() + '-u-ca-' + ca, { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch (_) { return '—'; } };
    $('cvh').textContent = f('islamic-umalqura'); $('cvs').textContent = f('indian');
    let y = NaN;
    try { y = +new Intl.DateTimeFormat('en-u-ca-indian', { year: 'numeric' }).formatToParts(d).find((p) => p.type === 'year').value; } catch (_) {}
    $('cvv').textContent = isNaN(y) ? '—' : (y + 135) + ' VS';
  }

  /* Birthday wishes */
  const W = {
    en: ['Happy Birthday, {n}! 🎂 May this year bring you joy, health and everything you dream of.', 'Many happy returns of the day, {n}! 🎉 Stay blessed and keep smiling.', 'Wishing you a day full of love, laughter and cake, {n}! 🥳', 'Happy Birthday {n}! Another year older, another year better. ✨'],
    hi: ['जन्मदिन मुबारक हो, {n}! 🎂 यह साल आपके लिए खुशियाँ, अच्छी सेहत और सफलता लाए।', '{n}, आपको जन्मदिन की ढेर सारी शुभकामनाएँ! 🎉 यूँ ही मुस्कुराते रहिए।', '{n}, आपका दिन प्यार, हँसी और मिठास से भरा रहे! 🥳', 'जन्मदिन की हार्दिक बधाई, {n}! हर साल पहले से बेहतर। ✨']
  };
  let wi = -1;
  $('wgen').addEventListener('click', () => {
    CA.haptic();
    const a = W[CA.lang()] || W.en, n = $('wn').value.trim() || t('friend');
    let i; do { i = Math.floor(Math.random() * a.length); } while (i === wi && a.length > 1);
    wi = i; $('wish').textContent = a[i].replace(/\{n\}/g, n);
  });
  const wishText = () => ($('wish').textContent === '—' ? '' : $('wish').textContent);
  $('wshare').addEventListener('click', () => wishText() ? CA.share(wishText()) : CA.toast(t('Generate a wish first')));
  $('wcopy').addEventListener('click', () => wishText() ? CA.copy(wishText(), t('Copied!')) : CA.toast(t('Generate a wish first')));

  /* Backup & restore (works offline, no storage permission needed) */
  function snapshot() {
    const data = {};
    Object.values(K).forEach((k) => { const v = store.get(k, null); if (v !== null) data[k] = v; });
    return JSON.stringify({ app: 'chronoage', v: 2, saved: new Date().toISOString(), data });
  }
  $('bk-share').addEventListener('click', () => { CA.haptic(); CA.share(snapshot()); });
  $('bk-copy').addEventListener('click', () => { CA.haptic(); CA.copy(snapshot(), t('Backup copied!')); });
  $('bk-restore').addEventListener('click', () => {
    try {
      const o = JSON.parse($('bk').value);
      if (o.app !== 'chronoage' || !o.data) throw 0;
      Object.keys(o.data).forEach((k) => { if (Object.values(K).includes(k)) localStorage.setItem(k, JSON.stringify(o.data[k])); });
      CA.toast(t('Restored! Reloading…')); setTimeout(() => location.reload(), 700);
    } catch (_) { CA.toast(t('Invalid backup')); }
  });

  /* Wiring + defaults */
  [['tg', together], ['w1', working], ['w2', working], ['wk', working], ['el', elig], ['elmin', elig], ['elmax', elig], ['ret', life], ['lmp', life], ['cv', conv]]
    .forEach(([id, fn]) => $(id).addEventListener('input', fn));
  const td = today(), nextJan = new Date(td.getFullYear() + 1, 0, 1);
  $('w1').value = iso(td); $('w2').value = iso(E.addToDate(td, 30, 'days')); $('el').value = iso(nextJan); $('cv').value = iso(td);
  $('tg').value = store.get(K.tog, '') || '';
  CA.after = (last) => { family(); badges(last); elig(); life(); };
  CA.relang = () => { family(); badges(CA.last()); together(); working(); elig(); life(); conv(); $('wish').textContent = '—'; };
  CA.relang();
})();
