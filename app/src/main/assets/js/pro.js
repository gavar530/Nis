/** ChronoAge Pro-style extras (all free): unlimited countdowns, calendar / CSV / backup export, life in weeks, biorhythm, reminder lead times */
(function () {
  const CA = window.CA, E = CA.E, t = CA.t, B = CA.B, K = CA.K, store = CA.store;
  const $ = (id) => document.getElementById(id);
  const iso = (d) => E.formatISODate(d);
  const today = () => E.parseLocalDate(iso(new Date()));
  const dstr = (d, o) => d.toLocaleDateString(CA.loc(), o || { day: 'numeric', month: 'short', year: 'numeric' });
  const num = (n) => Number(n).toLocaleString('en-US');
  K.evs = 'chronoage_events_v3';

  /* ---------- Unlimited countdowns ---------- */
  function evs() {
    let l = store.get(K.evs, null);
    if (!Array.isArray(l)) { const old = store.get(K.ev, null); l = old && old.date ? [old] : []; if (l.length) store.set(K.evs, l); }
    return l;
  }
  function renderEvents() {
    const n = today(), key = (x) => (x.df >= 0 ? x.df : 1e6 - x.df);
    const l = evs().map((e, i) => ({ e, i, d: E.parseLocalDate(e.date) })).filter((x) => x.d).map((x) => Object.assign(x, { df: E.utcDays(n, x.d) })).sort((a, b) => key(a) - key(b));
    $('evempty').classList.toggle('hidden', l.length > 0);
    $('evlist').innerHTML = l.map((x) => '<div><span>' + CA.esc(x.e.name || t('Event')) + ' <small class="muted">• ' + dstr(x.d) + '</small></span><b>' +
      (x.df === 0 ? t('It is today! 🎉') : x.df > 0 ? num(x.df) + ' ' + t('days left') : num(-x.df) + ' ' + t('days ago')) +
      '<button class="mini" type="button" data-i="' + x.i + '" aria-label="' + t('Delete') + '">🗑️</button></b></div>').join('');
  }
  $('evsave').addEventListener('click', () => {
    if (!E.parseLocalDate($('evdate').value)) return CA.toast(t('Choose an event date'));
    const l = evs(); l.push({ name: $('evname').value.trim() || t('Event'), date: $('evdate').value });
    store.set(K.evs, l.slice(-30)); $('evname').value = ''; $('evdate').value = ''; renderEvents(); CA.toast(t('Event saved')); CA.haptic();
  });
  $('evlist').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const l = evs(); l.splice(+b.dataset.i, 1); store.set(K.evs, l); renderEvents(); CA.haptic();
  });
  CA.renderEvents = renderEvents;

  /* ---------- Export: calendar (.ics), CSV, backup file ---------- */
  const b64 = (s) => btoa(unescape(encodeURIComponent(s)));
  const ie = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const ymd = (d) => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  function people() {
    const n = today();
    const l = CA.profs().map((p) => { const d = E.parseLocalDate(p.dob); return d && Object.assign({}, p, { d, nb: E.getNextBirthday(d, n) }); }).filter(Boolean);
    const own = E.parseLocalDate(CA.dob());
    if (own) l.unshift({ name: t('You'), d: own, dob: CA.dob(), nb: E.getNextBirthday(own, n), rel: '', note: '' });
    return l;
  }
  function ics() {
    const P = people(), V = evs().map((e) => ({ e, d: E.parseLocalDate(e.date) })).filter((x) => x.d);
    if (!P.length && !V.length) return null;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ChronoAge//EN', 'CALSCALE:GREGORIAN'];
    P.forEach((p, i) => L.push('BEGIN:VEVENT', 'UID:bday-' + i + '-' + ymd(p.d) + '@chronoage', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(p.nb.nextBday), 'RRULE:FREQ=YEARLY',
      'SUMMARY:' + ie('🎂 ' + p.name), 'DESCRIPTION:' + ie(p.note || ''), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + ie(p.name), 'END:VALARM', 'END:VEVENT'));
    V.forEach((x, i) => L.push('BEGIN:VEVENT', 'UID:event-' + i + '-' + ymd(x.d) + '@chronoage', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(x.d),
      'SUMMARY:' + ie('⏳ ' + x.e.name), 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + ie(x.e.name), 'END:VALARM', 'END:VEVENT'));
    L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
  }
  function csv() {
    const n = today(), q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
    const rows = [['Type', 'Name', 'Relation', 'Date', 'Age / Days left', 'Next birthday', 'Note']];
    people().forEach((p) => rows.push(['Birthday', p.name, p.rel || '', p.dob, E.calcCalendarDiff(p.d, n).years, iso(p.nb.nextBday) + ' (' + p.nb.daysLeft + 'd)', p.note || '']));
    evs().forEach((e) => { const d = E.parseLocalDate(e.date); if (d) rows.push(['Event', e.name, '', e.date, E.utcDays(n, d), '', '']); });
    return rows.length > 1 ? '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n') : null;
  }
  function backup() {
    const data = {};
    Object.values(K).filter((k) => k !== K.lock).forEach((k) => { const v = store.get(k, null); if (v !== null) data[k] = v; });
    return JSON.stringify({ app: 'chronoage', v: 3, saved: new Date().toISOString(), data }, null, 1);
  }
  function out(name, mime, text) {
    if (!text) return CA.toast(t('Nothing to export yet'));
    CA.haptic();
    if (B && B.shareFile) { try { B.shareFile(name, mime, b64(text)); } catch (_) {} } else CA.toast(t('Export works in the Android app'));
  }
  $('ex-ics').addEventListener('click', () => out('ChronoAge-birthdays.ics', 'text/calendar', ics()));
  $('ex-csv').addEventListener('click', () => out('ChronoAge-data.csv', 'text/csv', csv()));
  $('ex-bk').addEventListener('click', () => out('ChronoAge-backup.json', 'application/json', backup()));

  /* ---------- Life in weeks + Biorhythm ---------- */
  function lifeWeeks(l) {
    const cv = $('lw'), cols = 52, size = 5, gap = 2, total = CA.settings().life * 52, rows = Math.ceil(total / cols);
    const W = cols * (size + gap), H = rows * (size + gap), dpr = window.devicePixelRatio || 1, lived = Math.min(total, Math.floor(l.days / 7));
    cv.width = W * dpr; cv.height = H * dpr; cv.style.aspectRatio = W + ' / ' + H;
    const x = cv.getContext('2d'), cs = getComputedStyle(document.documentElement);
    const a1 = cs.getPropertyValue('--a1').trim() || '#8b5cf6', a2 = cs.getPropertyValue('--a2').trim() || '#22d3ee';
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    for (let i = 0; i < total; i++) {
      x.fillStyle = i < lived ? (Math.floor(i / 520) % 2 ? a2 : a1) : i === lived ? '#fde68a' : 'rgba(148,163,184,.28)';
      x.fillRect((i % cols) * (size + gap), Math.floor(i / cols) * (size + gap), size, size);
    }
    $('lwt').textContent = t('{0} of {1} weeks lived ({2}%)', num(lived), num(total), Math.min(100, Math.round((lived / total) * 100)));
  }
  function bio(l) {
    const W = 300, H = 120, mid = 60, A = 48, span = 15, X = (i) => ((i + span) / (span * 2)) * W;
    const cyc = [['Physical', 'physical', '#34d399'], ['Emotional', 'emotional', '#f472b6'], ['Intellectual', 'intellectual', '#60a5fa']];
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '"><line x1="0" y1="' + mid + '" x2="' + W + '" y2="' + mid + '" stroke="currentColor" opacity=".2"/><line x1="' + X(0) + '" y1="0" x2="' + X(0) + '" y2="' + H + '" stroke="currentColor" opacity=".35" stroke-dasharray="3 3"/>';
    cyc.forEach(([, k, c]) => {
      let d = '';
      for (let i = -span; i <= span; i += 0.5) d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + (mid - E.getBiorhythm(l.days + i)[k] * A).toFixed(1);
      svg += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/>';
    });
    $('bio').innerHTML = svg + '</svg>';
    const now = E.getBiorhythm(l.days);
    $('biol').innerHTML = cyc.map(([n, k, c]) => '<span><i style="background:' + c + '"></i>' + t(n) + ' ' + Math.round(now[k] * 100) + '%</span>').join('');
  }
  const draw = () => { const l = CA.last(); if (l) { lifeWeeks(l); bio(l); } };

  /* ---------- Reminder lead times ---------- */
  function leadUI() {
    const s = CA.settings().n.lead || [0, 1];
    document.querySelectorAll('#n-lead button').forEach((b) => b.classList.toggle('on', s.includes(+b.dataset.d)));
  }
  $('n-lead').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const S = CA.settings(), d = +b.dataset.d; let l = (S.n.lead || [0, 1]).slice();
    l = l.includes(d) ? l.filter((x) => x !== d) : l.concat(d);
    if (!l.length) l = [0];
    S.n.lead = l.sort((p, q) => p - q); CA.saveSettings(); leadUI(); CA.haptic();
  });

  /* ---------- wiring ---------- */
  const a0 = CA.after, r0 = CA.relang;
  CA.after = (l) => { if (a0) a0(l); renderEvents(); if (l) { lifeWeeks(l); bio(l); } };
  CA.relang = () => { if (r0) r0(); renderEvents(); draw(); leadUI(); };
  $('bnav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.tab === 'insights') setTimeout(draw, 80); });
  renderEvents(); leadUI(); draw();
})();
