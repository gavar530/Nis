/** ChronoAge date picker — glass bottom-sheet with snapping wheels (replaces native date inputs) */
(function () {
  const H = 44, I = () => window.I18N;
  const tr = (k) => I().t(k), loc = () => (I().lang === 'hi' ? 'hi-IN' : 'en-US');
  const pad = (n) => String(n).padStart(2, '0');
  const parse = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const iso = (o) => o.y + '-' + pad(o.m + 1) + '-' + pad(o.d);
  const key = (o) => o.y * 10000 + o.m * 100 + o.d;
  const now = new Date(), TODAY = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  let box, inp, st, yrs, timer = {};
  const q = (id) => box.querySelector('#' + id);

  function paint(el) {
    const v = parse(el.value), b = el._b;
    b.querySelector('.t').textContent = v ? new Date(v.y, v.m, v.d).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : tr('Select date');
    b.classList.toggle('empty', !v);
  }
  const days = () => Array.from({ length: dim(st.y, st.m) }, (_, i) => i + 1);
  function fill(id, items, idx) {
    const w = q(id);
    w.innerHTML = items.map((s, i) => '<div class="wi' + (i === idx ? ' on' : '') + '">' + s + '</div>').join('');
    w.scrollTop = idx * H;
  }
  const prev = () => { q('dp-prev').textContent = new Date(st.y, st.m, st.d).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  function render() {
    const mo = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(loc(), { month: 'short' }));
    fill('wd', days(), st.d - 1); fill('wm', mo, st.m); fill('wy', yrs, yrs.indexOf(st.y)); prev();
  }
  const mark = (w, i) => [...w.children].forEach((c, j) => c.classList.toggle('on', j === i));
  function settle(id, k) {
    const w = q(id), i = Math.max(0, Math.min(w.children.length - 1, Math.round(w.scrollTop / H)));
    const val = k === 'y' ? yrs[i] : k === 'm' ? i : i + 1;
    if (val === st[k]) return mark(w, i);
    st[k] = val; if (window.CA && CA.haptic) CA.haptic();
    if (k !== 'd') { const mx = dim(st.y, st.m); if (st.d > mx) st.d = mx; fill('wd', days(), st.d - 1); }
    mark(w, i); prev();
  }
  function close() { box.classList.add('hidden'); }
  function ok() {
    let o = { y: st.y, m: st.m, d: Math.min(st.d, dim(st.y, st.m)) };
    const mn = parse(inp.getAttribute('min')), mx = parse(inp.getAttribute('max'));
    if (mn && key(o) < key(mn)) o = mn; if (mx && key(o) > key(mx)) o = mx;
    inp.value = iso(o); inp.dispatchEvent(new Event('input', { bubbles: true })); close();
  }
  function build() {
    box = document.createElement('div'); box.id = 'dp'; box.className = 'sheet hidden';
    box.innerHTML = '<div class="sheet-bg"></div><div class="sheet-box"><div class="grab"></div><div class="sheet-title" id="dp-title"></div><div class="wheel-head"><span id="h1"></span><span id="h2"></span><span id="h3"></span></div><div class="wheels"><div class="band"></div><div class="wheel" id="wd"></div><div class="wheel" id="wm"></div><div class="wheel" id="wy"></div></div><div class="dp-prev" id="dp-prev"></div><div class="btn-row"><button class="btn btn-ghost" id="dp-cancel" type="button"></button><button class="btn btn-ghost" id="dp-today" type="button"></button><button class="btn" id="dp-ok" type="button"></button></div></div>';
    document.body.appendChild(box);
    box.querySelector('.sheet-bg').onclick = close; q('dp-cancel').onclick = close; q('dp-ok').onclick = ok;
    q('dp-today').onclick = () => {
      const mx = parse(inp.getAttribute('max')); st = Object.assign({}, mx && key(mx) < key(TODAY) ? mx : TODAY);
      if (!yrs.includes(st.y)) st.y = yrs[yrs.length - 1]; render();
    };
    [['wd', 'd'], ['wm', 'm'], ['wy', 'y']].forEach(([id, k]) => q(id).addEventListener('scroll', () => { clearTimeout(timer[id]); timer[id] = setTimeout(() => settle(id, k), 110); }));
  }
  function open(el) {
    if (!box) build();
    inp = el;
    const mn = parse(el.getAttribute('min')), mx = parse(el.getAttribute('max'));
    const y0 = mn ? mn.y : 1900, y1 = mx ? mx.y : TODAY.y + 100;
    yrs = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
    st = Object.assign({}, parse(el.value) || parse(el.dataset.def) || (mx && key(mx) < key(TODAY) ? mx : TODAY));
    if (!yrs.includes(st.y)) st.y = yrs[yrs.length - 1];
    const lab = el.closest('label'), sp = lab && lab.querySelector('span');
    q('dp-title').textContent = ((sp && sp.firstChild && sp.firstChild.nodeValue) || '').trim();
    q('h1').textContent = tr('Day'); q('h2').textContent = tr('Month'); q('h3').textContent = tr('Year');
    q('dp-cancel').textContent = tr('Cancel'); q('dp-today').textContent = tr('Today'); q('dp-ok').textContent = tr('Done');
    box.classList.remove('hidden'); render();
  }
  function enhance(el) {
    if (el._b) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dpbtn';
    b.innerHTML = '<svg class="ic"><use href="#i-cal"/></svg><span class="t"></span>';
    el.parentNode.insertBefore(b, el); el.style.display = 'none'; el._b = b;
    Object.defineProperty(el, 'value', { configurable: true, get() { return desc.get.call(el); }, set(v) { desc.set.call(el, v); paint(el); } });
    b.addEventListener('click', () => open(el)); paint(el);
  }
  document.querySelectorAll('input[type=date]').forEach(enhance);
  document.addEventListener('langchange', () => document.querySelectorAll('input[type=date]').forEach(paint));
  window.DP = { enhance };
})();
