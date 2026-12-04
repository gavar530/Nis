/** ChronoAge FX — count-up numbers, ripple, nav indicator, parallax, date presets, live birthday countdown */
(function () {
  const CA = window.CA, E = CA.E, t = CA.t, $ = (id) => document.getElementById(id);
  const fxOn = () => document.documentElement.dataset.fx !== 'off';
  const iso = (d) => E.formatISODate(d);

  /* Count-up for big numbers */
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  ['y', 'm', 'd', 'h', 'tm', 'tw', 'td', 'th', 'tmin', 'bdays'].forEach((id) => {
    const el = $(id); if (!el) return;
    let cur = 0, raf = 0;
    const cfg = { childList: true, characterData: true, subtree: true };
    const go = () => {
      const to = parseInt(el.textContent.replace(/[^0-9-]/g, ''), 10);
      if (isNaN(to)) { cur = 0; return; }
      if (to === cur) return;
      if (!fxOn()) { cur = to; return; }
      const from = cur, big = Math.abs(to) >= 1000, t0 = performance.now(), fin = el.textContent;
      cancelAnimationFrame(raf);
      (function step(now) {
        const p = Math.min(1, (now - t0) / 800), v = Math.round(from + (to - from) * ease(p));
        mo.disconnect(); el.textContent = p >= 1 ? fin : (big ? v.toLocaleString('en-US') : String(v)); mo.observe(el, cfg);
        cur = v; if (p < 1) raf = requestAnimationFrame(step);
      })(t0);
    };
    const mo = new MutationObserver(go);
    mo.observe(el, cfg);
    go(); // animate the first render too
  });

  /* Ripple */
  document.addEventListener('pointerdown', (e) => {
    if (!fxOn()) return;
    const h = e.target.closest('.btn,.icon-btn,.keys button,.rc,.seg button,.pact button,.bnav button,.dpbtn,.mini'); if (!h) return;
    const r = h.getBoundingClientRect(), s = Math.max(r.width, r.height) * 1.6, d = document.createElement('span');
    d.className = 'ripple'; d.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
    h.appendChild(d); setTimeout(() => d.remove(), 700);
  }, { passive: true });

  /* Sliding nav indicator + parallax orbs */
  const nav = $('bnav');
  const setI = () => nav.style.setProperty('--i', Math.max(0, [...nav.children].findIndex((b) => b.classList.contains('on'))));
  new MutationObserver(setI).observe(nav, { attributes: true, subtree: true, attributeFilter: ['class'] }); setI();
  window.addEventListener('scroll', () => document.documentElement.style.setProperty('--sy', window.scrollY), { passive: true });

  /* Quick "Age as of" presets */
  const bar = document.createElement('div'); bar.className = 'pre';
  bar.innerHTML = [['today', 'Today'], ['jan', 'Next 1 Jan'], ['bday', 'Next birthday'], ['plus', '+1 year']].map(([k, l]) => '<button type="button" class="rc" data-p="' + k + '">' + l + '</button>').join('');
  $('err').parentNode.insertBefore(bar, $('err'));
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; CA.haptic();
    const n = E.parseLocalDate(iso(new Date())), d = E.parseLocalDate(CA.dob()), cur = E.parseLocalDate($('target').value) || n;
    let v = n;
    if (b.dataset.p === 'jan') v = new Date(n.getFullYear() + 1, 0, 1);
    else if (b.dataset.p === 'bday') { if (!d) return CA.toast(t('Choose your date of birth first')); v = E.getNextBirthday(d, n).nextBday; }
    else if (b.dataset.p === 'plus') v = E.addToDate(cur, 1, 'years');
    $('target').value = iso(v); $('target').dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* Live countdown to the next birthday */
  const bd = document.createElement('p'); bd.id = 'bdlive'; bd.className = 'bdlive hidden';
  $('bdate').parentNode.insertBefore(bd, $('bdate').nextSibling);
  function live() {
    const l = CA.last(), n = new Date();
    if (!l || !l.nb || $('target').value !== iso(n)) return bd.classList.add('hidden');
    const s = l.nb * 86400 - (n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds());
    bd.textContent = Math.floor(s / 86400) + t('d') + ' ' + Math.floor((s % 86400) / 3600) + t('h') + ' ' + Math.floor((s % 3600) / 60) + t('min') + ' ' + (s % 60) + t('s');
    bd.classList.remove('hidden');
  }
  setInterval(live, 1000); live();
  if (window.I18N.lang === 'hi') window.I18N.apply();
})();
