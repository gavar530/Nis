/** ChronoAge extras — People (relations + birthdays + wishes), Share Card image, confetti */
(function () {
  const CA = window.CA, E = CA.E, t = CA.t, B = CA.B, K = CA.K, store = CA.store;
  const $ = (id) => document.getElementById(id);
  const iso = (d) => E.formatISODate(d);
  const today = () => E.parseLocalDate(iso(new Date()));
  const dstr = (d, o) => d.toLocaleDateString(CA.loc(), o || { day: 'numeric', month: 'short' });
  const REL = [['mom', '👩', 'Mom'], ['dad', '👨', 'Dad'], ['brother', '👦', 'Brother'], ['sister', '👧', 'Sister'], ['spouse', '💑', 'Spouse'], ['child', '🧒', 'Child'], ['friend', '🧑‍🤝‍🧑', 'Friend'], ['grand', '👴', 'Grandparent'], ['other', '⭐', 'Other']];
  const rinfo = (r) => REL.find((x) => x[0] === r) || REL[8];
  const WISH = {
    en: { mom: 'Happy Birthday, {n}! 💐 Thank you for your endless love and blessings. You are my biggest strength.', dad: 'Happy Birthday, {n}! 🙏 You are my hero and my guide. Wishing you health, happiness and endless smiles.', brother: 'Happy Birthday, {n}! 🥳 Thanks for being my partner in crime. Have an awesome year ahead!', sister: 'Happy Birthday, {n}! 🎀 Life is brighter with you around. Stay happy and keep shining!', spouse: 'Happy Birthday, {n}! ❤️ Every day with you is a gift. Here\'s to many more years together.', child: 'Happy Birthday, {n}! 🎈 You make every day special. Dream big — I am always proud of you!', friend: 'Happy Birthday, {n}! 🎉 Here\'s to more crazy memories and endless laughs together!', grand: 'Happy Birthday, {n}! 🙏 Your blessings are my greatest treasure. Wishing you good health and happiness.', other: 'Happy Birthday, {n}! 🎂 Wishing you a wonderful year full of joy and success.' },
    hi: { mom: 'जन्मदिन मुबारक हो, {n}! 💐 आपके बेइंतहा प्यार और आशीर्वाद के लिए शुक्रिया। आप ही मेरी सबसे बड़ी ताक़त हैं।', dad: 'जन्मदिन की हार्दिक शुभकामनाएँ, {n}! 🙏 आप मेरे हीरो और मार्गदर्शक हैं। आप हमेशा स्वस्थ और ख़ुश रहें।', brother: 'जन्मदिन मुबारक हो, {n}! 🥳 हर मुश्किल में साथ देने के लिए शुक्रिया। आने वाला साल शानदार रहे!', sister: 'जन्मदिन मुबारक हो, {n}! 🎀 तुम्हारे होने से ज़िंदगी और रंगीन है। यूँ ही मुस्कुराती रहो!', spouse: 'जन्मदिन मुबारक हो, {n}! ❤️ तुम्हारे साथ हर दिन ख़ास है। हम यूँ ही साथ-साथ ख़ुश रहें।', child: 'जन्मदिन मुबारक हो, {n}! 🎈 तुम हर दिन को ख़ास बना देते हो। बड़े सपने देखो, मुझे तुम पर गर्व है!', friend: 'जन्मदिन मुबारक हो, {n}! 🎉 ढेर सारी यादें और ठहाके यूँ ही चलते रहें!', grand: 'जन्मदिन की हार्दिक शुभकामनाएँ, {n}! 🙏 आपका आशीर्वाद मेरी सबसे बड़ी दौलत है। आप स्वस्थ और ख़ुश रहें।', other: 'जन्मदिन मुबारक हो, {n}! 🎂 आपका आने वाला साल ख़ुशियों और कामयाबी से भरा हो।' }
  };
  let rel = 'friend', editing = -1, list = [], partied = false;

  /* ---------- People ---------- */
  function setRel(r) {
    rel = r;
    $('pp-rel').innerHTML = REL.map(([k, e, l]) => '<button type="button" class="rc' + (k === r ? ' on' : '') + '" data-r="' + k + '">' + e + ' ' + t(l) + '</button>').join('');
  }
  function people() {
    const n = today();
    $('pp-tools').classList.toggle('hidden', CA.profs().length < 4);
    list = CA.profs().map((p, i) => { const d = E.parseLocalDate(p.dob); return d && { p, i, d, nb: E.getNextBirthday(d, n) }; }).filter(Boolean).filter(match).sort(cmp);
    $('pp-empty').classList.toggle('hidden', !!CA.profs().length);
    const td = list.filter((x) => x.nb.daysLeft === 0);
    $('pp-today').classList.toggle('hidden', !td.length);
    $('pp-today').textContent = t('🎉 Today: {0}', td.map((x) => x.p.name).join(', '));
    $('pp-list').innerHTML = list.map((x, k) => '<div class="card pcard"><div class="prow"><div class="av">' + rinfo(x.p.rel)[1] + '</div><div class="pinfo"><b>' + CA.esc(x.p.name) + '</b><span class="muted sm">' + t(rinfo(x.p.rel)[2]) + ' • ' + dstr(x.d) + ' • ' + t('turns {0}', x.nb.nextBday.getFullYear() - x.d.getFullYear()) + '</span>' + (x.p.note ? '<span class="note">📝 ' + CA.esc(x.p.note) + '</span>' : '') + '</div><div class="pdays"><b>' + (x.nb.daysLeft === 0 ? '🎉' : x.nb.daysLeft) + '</b><span>' + (x.nb.daysLeft === 0 ? '' : t(x.nb.daysLeft === 1 ? 'day' : 'days')) + '</span></div></div><div class="pact">' +
      [['wish', '🎁', 'Wish'], ['cal', '📅', 'Calendar'], ['edit', '✏️', 'Edit'], ['del', '🗑️', 'Delete']].map(([a, e, l]) => '<button type="button" data-a="' + a + '" data-k="' + k + '" aria-label="' + t(l) + '">' + e + '</button>').join('') + '</div></div>').join('');
  }
  function reset() {
    editing = -1; $('pp-name').value = ''; $('pp-dob').value = ''; $('pp-note').value = ''; setRel('friend');
    $('pp-title').textContent = t('➕ Add Birthday'); $('pp-cancel').classList.add('hidden');
  }
  $('pp-rel').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { CA.haptic(); setRel(b.dataset.r); } });
  $('pp-cancel').addEventListener('click', reset);
  $('pp-save').addEventListener('click', () => {
    const name = $('pp-name').value.trim(), dob = $('pp-dob').value;
    if (!name) return CA.toast(t('Enter a name first'));
    if (!E.parseLocalDate(dob)) return CA.toast(t('Choose a valid date of birth'));
    const l = CA.profs(), rec = { name, dob, rel, note: $('pp-note').value.trim() };
    if (editing >= 0 && l[editing]) l[editing] = rec; else l.unshift(rec);
    store.set(K.prof, l.slice(0, 30)); reset(); CA.renderProfiles(); CA.toast(t('Person saved')); CA.haptic();
  });
  $('pp-list').addEventListener('click', (e) => {
    const b = e.target.closest('button'), x = b && list[b.dataset.k]; if (!x) return;
    CA.haptic();
    const a = b.dataset.a;
    if (a === 'wish') { const w = WISH[CA.lang()] || WISH.en; CA.share((w[x.p.rel] || w.other).replace(/\{n\}/g, x.p.name)); }
    if (a === 'cal') { if (B && B.addToCalendar) { try { B.addToCalendar(x.p.name + ' 🎂', iso(x.nb.nextBday)); } catch (_) {} } else CA.toast(t('Calendar works in the Android app')); }
    if (a === 'edit') {
      editing = x.i; $('pp-name').value = x.p.name; $('pp-dob').value = x.p.dob; $('pp-note').value = x.p.note || ''; setRel(x.p.rel || 'other');
      $('pp-title').textContent = t('✏️ Edit person'); $('pp-cancel').classList.remove('hidden'); window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (a === 'del') { const l = CA.profs(); l.splice(x.i, 1); store.set(K.prof, l); CA.renderProfiles(); CA.toast(t('Person deleted')); }
  });

  /* ---------- Confetti ---------- */
  function confetti() {
    const c = document.createElement('canvas'); c.id = 'confetti'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext('2d'), cols = ['#22d3ee', '#8b5cf6', '#f472b6', '#facc15', '#34d399'];
    const ps = Array.from({ length: 130 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5, r: 4 + Math.random() * 6, vy: 2 + Math.random() * 4, vx: -1.5 + Math.random() * 3, c: cols[(Math.random() * 5) | 0], a: Math.random() * 6 }));
    let f = 0;
    (function loop() {
      x.clearRect(0, 0, c.width, c.height);
      ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.a += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); });
      if (++f < 240) requestAnimationFrame(loop); else c.remove();
    })();
  }
  function party(l) { if (!partied && ((l && l.nb === 0) || list.some((x) => x.nb.daysLeft === 0))) { partied = true; confetti(); } }

  /* ---------- Share Card (PNG) ---------- */
  let cs = 0, sheet;
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function drawCard(name) {
    const l = CA.last(), d = E.parseLocalDate(CA.dob()); if (!l || !d) return null;
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const P = [['#4f46e5', '#c026d3', '#22d3ee'], ['#f97316', '#ec4899', '#8b5cf6'], ['#0ea5e9', '#10b981', '#facc15'], ['#0f172a', '#312e81', '#7c3aed']][cs];
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, P[0]); g.addColorStop(0.55, P[1]); g.addColorStop(1, P[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.1)'; [[140, 190, 300], [960, 1180, 380], [930, 120, 180]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
    rr(x, 70, 250, 940, 900, 64); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3; x.stroke();
    x.save(); x.translate(70, 70); x.scale(110 / 64, 110 / 64);
    rr(x, 0, 0, 64, 64, 18); x.fillStyle = 'rgba(255,255,255,.24)'; x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; x.stroke(new Path2D('M49.85,27.5A19,19 0 1,1 35.3,15.29'));
    x.save(); x.translate(32, 35); x.scale(1.3, 1.3); x.translate(-32, -35); x.fillStyle = '#FFD166'; x.fill(new Path2D('M32,24.5c3.2,3.6 6.2,6.6 6.2,10.6a6.2,6.2 0 0,1 -12.4,0c0,-2.2 1,-4 2.6,-5.4 .3,1.6 1.1,2.4 2,2.7 .1,-2.9 .7,-5.6 1.6,-7.9z')); x.restore();
    x.fillStyle = '#fff'; x.fill(new Path2D('M32.1,15.29a3.2,3.2 0 1,0 6.4,0a3.2,3.2 0 1,0 -6.4,0z')); x.fillStyle = '#FEF9C3'; x.fill(new Path2D('M47,9.5l1.4,4.1 4.1,1.4 -4.1,1.4 -1.4,4.1 -1.4,-4.1 -4.1,-1.4 4.1,-1.4z'));
    x.restore();
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = '800 56px system-ui,sans-serif'; x.fillText('ChronoAge', 205, 150);
    x.textAlign = 'center';
    if (name) { x.font = '700 64px system-ui,sans-serif'; x.fillText(name, W / 2, 360); }
    x.font = '800 380px system-ui,sans-serif'; x.fillText(l.diff.years, W / 2, 700);
    x.font = '600 60px system-ui,sans-serif'; x.fillText(t('years'), W / 2, 790);
    x.font = '700 58px system-ui,sans-serif'; x.fillText(l.diff.months + t('m') + '   ' + l.diff.days + t('d'), W / 2, 880);
    x.font = '500 42px system-ui,sans-serif'; x.fillStyle = 'rgba(255,255,255,.88)';
    x.fillText(t('Born on') + ' ' + dstr(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 955);
    x.font = '700 50px system-ui,sans-serif'; x.fillStyle = '#fff'; x.fillText('🎂 ' + t('Next birthday in {0} days', l.nb), W / 2, 1040);
    x.font = '600 46px system-ui,sans-serif'; x.fillText('✨ ' + t(l.zod), W / 2, 1110);
    x.font = '500 38px system-ui,sans-serif'; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(t('Made with ChronoAge'), W / 2, 1270);
    return c;
  }
  const redraw = () => { const c = drawCard($('cardname').value.trim()); if (c) $('cardimg').src = c.toDataURL('image/png'); };
  function openCard() {
    if (!CA.last()) return CA.toast(t('Choose your date of birth first'));
    if (!sheet) {
      sheet = document.createElement('div'); sheet.className = 'sheet hidden';
      sheet.innerHTML = '<div class="sheet-bg"></div><div class="sheet-box card-box"><div class="grab"></div><img id="cardimg" alt="" /><input id="cardname" type="text" maxlength="20" /><div class="btn-row"><button class="btn btn-ghost btn-sm" id="cardstyle" type="button"></button><button class="btn btn-sm" id="cardshare" type="button"></button><button class="btn btn-ghost btn-sm" id="cardclose" type="button"></button></div></div>';
      document.body.appendChild(sheet);
      const close = () => sheet.classList.add('hidden');
      sheet.querySelector('.sheet-bg').onclick = close; $('cardclose').onclick = close;
      $('cardstyle').onclick = () => { cs = (cs + 1) % 4; CA.haptic(); redraw(); };
      $('cardname').addEventListener('input', redraw);
      $('cardshare').onclick = () => {
        CA.haptic(); const c = drawCard($('cardname').value.trim()); if (!c) return;
        if (B && B.shareImage) { try { B.shareImage(c.toDataURL('image/png').split(',')[1], t('Made with ChronoAge')); } catch (_) {} return; }
        c.toBlob((b) => { const f = new File([b], 'chronoage.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(() => {}); else CA.toast(t('Image sharing works in the Android app')); });
      };
    }
    $('cardname').placeholder = t('Name on card (optional)'); $('cardstyle').textContent = '🎨 ' + t('Style'); $('cardshare').textContent = t('Share image'); $('cardclose').textContent = t('Close');
    sheet.classList.remove('hidden'); redraw();
  }
  $('cardbtn').addEventListener('click', () => { CA.haptic(); openCard(); });

  /* ---------- wiring ---------- */
  let sortMode = 'next';
  const match = (x) => { const q = ($('pp-q').value || '').trim().toLowerCase(); return !q || (x.p.name + ' ' + (x.p.note || '') + ' ' + t(rinfo(x.p.rel)[2])).toLowerCase().includes(q); };
  const cmp = (a, b) => (sortMode === 'name' ? a.p.name.localeCompare(b.p.name) : sortMode === 'age' ? a.d - b.d : a.nb.daysLeft - b.nb.daysLeft);
  $('pp-q').addEventListener('input', people);
  $('pp-sort').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sortMode = b.dataset.s; document.querySelectorAll('#pp-sort button').forEach((y) => y.classList.toggle('on', y === b)); CA.haptic(); people();
  });
  const a0 = CA.after, r0 = CA.relang;
  CA.after = (l) => { if (a0) a0(l); people(); party(l); };
  CA.relang = () => { if (r0) r0(); setRel(rel); people(); $('pp-title').textContent = editing >= 0 ? t('✏️ Edit person') : t('➕ Add Birthday'); };
  $('pp-dob').max = iso(new Date()); setRel('friend'); people();
})();
