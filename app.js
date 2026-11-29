/**
 * Age Calculator — UI Controller
 */

(function () {
  const engine = window.AgeCalcEngine;
  const STORAGE_KEY_PROFILES = 'age_calculator_profiles_v1';
  const STORAGE_KEY_THEME = 'age_calculator_theme_v1';

  const splashEl = document.getElementById('splash-screen');
  const skipSplashBtn = document.getElementById('skip-splash-btn');
  const replaySplashBtn = document.getElementById('replay-splash-btn');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  const sunIcon = document.getElementById('theme-icon-sun');
  const moonIcon = document.getElementById('theme-icon-moon');
  const copySummaryBtn = document.getElementById('copy-summary-btn');

  const dobInput = document.getElementById('dob-input');
  const targetInput = document.getElementById('target-input');
  const resetTodayBtn = document.getElementById('reset-today-btn');
  const errorBanner = document.getElementById('error-banner');
  const errorText = document.getElementById('error-text');

  const profileNameInput = document.getElementById('profile-name-input');
  const saveProfileBtn = document.getElementById('save-profile-btn');
  const savedProfilesList = document.getElementById('saved-profiles-list');

  const cmpDate1 = document.getElementById('cmp-date-1');
  const cmpDate2 = document.getElementById('cmp-date-2');

  let splashTimer = null;
  let liveInterval = null;
  let lastComputed = null;

  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2200);
  }

  function hideSplash() {
    splashEl.classList.add('splash-hidden');
    if (splashTimer) clearTimeout(splashTimer);
  }

  function startSplash() {
    if (splashTimer) clearTimeout(splashTimer);
    splashEl.classList.remove('splash-hidden');
    splashTimer = setTimeout(hideSplash, 2200);
  }

  skipSplashBtn.addEventListener('click', hideSplash);
  replaySplashBtn.addEventListener('click', startSplash);

  function applyTheme(isLight) {
    document.body.classList.toggle('light-mode', isLight);
    sunIcon.classList.toggle('hidden', isLight);
    moonIcon.classList.toggle('hidden', !isLight);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, isLight ? 'light' : 'dark');
    } catch (_) {}
  }

  themeToggleBtn.addEventListener('click', () => {
    applyTheme(!document.body.classList.contains('light-mode'));
  });

  try {
    if (localStorage.getItem(STORAGE_KEY_THEME) === 'light') {
      applyTheme(true);
    }
  } catch (_) {}

  // Tabs
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabSections = {
    calculator: document.getElementById('tab-calculator'),
    compare: document.getElementById('tab-compare'),
    insights: document.getElementById('tab-insights')
  };

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      tabButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      Object.keys(tabSections).forEach((key) => {
        tabSections[key].classList.toggle('hidden', key !== target);
      });
    });
  });

  function renderPlanetsAndMilestones(dob, totalDays) {
    const planets = engine.getPlanetaryAges(totalDays);
    document.getElementById('planets-grid').innerHTML = planets.map((p) => `
      <div class="glass-pill planet-card">
        <div class="planet-top">
          <span>${p.name}</span>
          <span>${p.symbol}</span>
        </div>
        <div class="planet-val">${p.age}</div>
        <div class="mini-label">${p.name} years</div>
      </div>
    `).join('');

    const milestones = engine.getMilestones(dob, totalDays);
    document.getElementById('milestones-list').innerHTML = milestones.map((ms) => {
      const dateStr = ms.date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
      return `
        <div class="glass-pill milestone-row">
          <div>
            <div class="milestone-title">${ms.label}</div>
            <div class="mini-label">${dateStr}</div>
          </div>
          <span class="milestone-badge ${ms.achieved ? 'badge-done' : 'badge-upcoming'}">
            ${ms.achieved ? 'Completed' : 'Upcoming'}
          </span>
        </div>
      `;
    }).join('');
  }

  function computeAll() {
    const dob = engine.parseLocalDate(dobInput.value);
    const target = engine.parseLocalDate(targetInput.value);

    if (!dob || !target) {
      errorText.textContent = 'Please select both Date of Birth and Target Date.';
      errorBanner.classList.remove('hidden');
      return;
    }
    if (dob > target) {
      errorText.textContent = 'Date of Birth cannot be later than the Target Date.';
      errorBanner.classList.remove('hidden');
      return;
    }
    errorBanner.classList.add('hidden');

    const diff = engine.calcCalendarDiff(dob, target);
    document.getElementById('age-years').textContent = diff.years;
    document.getElementById('age-months').textContent = diff.months;
    document.getElementById('age-days').textContent = diff.days;

    const bornWeekday = dob.toLocaleDateString('en-US', { weekday: 'long' });
    const bornFormatted = dob.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    document.getElementById('born-day-label').textContent = `Born on ${bornWeekday}, ${bornFormatted}`;

    const zodiac = engine.getWesternZodiac(dob.getMonth() + 1, dob.getDate());
    const chinese = engine.getChineseZodiac(dob.getFullYear());
    const stone = engine.getBirthstone(dob.getMonth() + 1);

    document.getElementById('zodiac-text').textContent = zodiac;
    document.getElementById('insight-zodiac').textContent = zodiac;
    document.getElementById('insight-chinese').textContent = chinese;
    document.getElementById('insight-stone').textContent = stone;
    document.getElementById('insight-weekday').textContent = bornWeekday;

    const totalDays = Math.floor((target - dob) / 86400000);
    const totalWeeks = Math.floor(totalDays / 7);
    const totalMonths = diff.years * 12 + diff.months;
    const totalHours = totalDays * 24;

    document.getElementById('total-months').textContent = totalMonths.toLocaleString();
    document.getElementById('total-weeks').textContent = totalWeeks.toLocaleString();
    document.getElementById('total-days').textContent = totalDays.toLocaleString();
    document.getElementById('total-hours').textContent = totalHours.toLocaleString();

    const bdayInfo = engine.getNextBirthday(dob, target);
    document.getElementById('next-bday-days').textContent = bdayInfo.daysLeft;
    const nextBdayStr = bdayInfo.nextBday.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    document.getElementById('next-bday-date').textContent = bdayInfo.daysLeft === 0 ? 'Happy Birthday Today!' : nextBdayStr;
    document.getElementById('year-progress-pct').textContent = `${bdayInfo.progressPct}%`;
    document.getElementById('year-progress-bar').style.width = `${bdayInfo.progressPct}%`;

    renderPlanetsAndMilestones(dob, totalDays);

    lastComputed = { diff, bornWeekday, zodiac, totalDays, nextBdayDays: bdayInfo.daysLeft };
  }

  function updateLiveClock() {
    const now = new Date();
    document.getElementById('live-hours').textContent = String(now.getHours()).padStart(2, '0');
    document.getElementById('live-minutes').textContent = String(now.getMinutes()).padStart(2, '0');
    document.getElementById('live-seconds').textContent = String(now.getSeconds()).padStart(2, '0');
  }

  function computeCompare() {
    const d1 = engine.parseLocalDate(cmpDate1.value);
    const d2 = engine.parseLocalDate(cmpDate2.value);
    const mainEl = document.getElementById('cmp-result-main');
    const subEl = document.getElementById('cmp-result-sub');
    if (!d1 || !d2) {
      mainEl.textContent = 'Select valid dates';
      subEl.textContent = 'Choose both dates to calculate the exact gap';
      return;
    }
    const earlier = d1 <= d2 ? d1 : d2;
    const later = d1 <= d2 ? d2 : d1;
    const diff = engine.calcCalendarDiff(earlier, later);
    const daysTotal = Math.round((later - earlier) / 86400000);
    mainEl.textContent = `${diff.years} Years, ${diff.months} Months, ${diff.days} Days`;
    subEl.textContent = `Total difference: ${daysTotal.toLocaleString()} days (${Math.floor(daysTotal / 7).toLocaleString()} weeks)`;
  }

  function loadProfiles() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROFILES);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveProfiles(list) {
    try {
      localStorage.setItem(STORAGE_KEY_PROFILES, JSON.stringify(list));
    } catch (_) {}
  }

  function renderProfiles() {
    const profiles = loadProfiles();
    if (profiles.length === 0) {
      savedProfilesList.innerHTML = '<span class="muted-text">No saved birthdays yet</span>';
      return;
    }
    savedProfilesList.innerHTML = profiles.map((p, idx) => `
      <div class="glass-pill profile-chip">
        <button type="button" data-load-idx="${idx}">${p.name}</button>
        <button type="button" data-del-idx="${idx}" class="del-chip" aria-label="Remove">&times;</button>
      </div>
    `).join('');

    savedProfilesList.querySelectorAll('[data-load-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = loadProfiles()[Number(btn.getAttribute('data-load-idx'))];
        if (item) {
          dobInput.value = item.dob;
          computeAll();
          showToast(`Loaded ${item.name}`);
        }
      });
    });

    savedProfilesList.querySelectorAll('[data-del-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = loadProfiles();
        list.splice(Number(btn.getAttribute('data-del-idx')), 1);
        saveProfiles(list);
        renderProfiles();
      });
    });
  }

  saveProfileBtn.addEventListener('click', () => {
    const name = profileNameInput.value.trim();
    const dobVal = dobInput.value;
    if (!name) return showToast('Enter a label first');
    if (!engine.parseLocalDate(dobVal)) return showToast('Select a valid birth date');
    const list = loadProfiles().filter((p) => p.name.toLowerCase() !== name.toLowerCase());
    list.unshift({ name, dob: dobVal });
    saveProfiles(list.slice(0, 6));
    profileNameInput.value = '';
    renderProfiles();
    showToast(`Saved ${name}`);
  });

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Age summary copied!');
    } catch (_) {
      showToast('Could not copy');
    }
    document.body.removeChild(ta);
  }

  copySummaryBtn.addEventListener('click', () => {
    if (!lastComputed) return showToast('Calculate an age first');
    const { diff, bornWeekday, zodiac, totalDays, nextBdayDays } = lastComputed;
    const text = `Age Calculator (ChronoAge)\nAge: ${diff.years} Years, ${diff.months} Months, ${diff.days} Days\nBorn on: ${bornWeekday} | Zodiac: ${zodiac}\nTotal Days Lived: ${totalDays.toLocaleString()}\nNext Birthday in: ${nextBdayDays} days`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('Age summary copied!')).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  });

  resetTodayBtn.addEventListener('click', () => {
    targetInput.value = engine.formatISODate(new Date());
    computeAll();
  });

  dobInput.addEventListener('input', computeAll);
  targetInput.addEventListener('input', computeAll);
  cmpDate1.addEventListener('input', computeCompare);
  cmpDate2.addEventListener('input', computeCompare);

  // Initialize defaults
  const today = new Date();
  dobInput.value = '2000-01-01';
  targetInput.value = engine.formatISODate(today);
  cmpDate1.value = '1998-05-15';
  cmpDate2.value = '2002-10-20';

  computeAll();
  computeCompare();
  renderProfiles();
  updateLiveClock();
  if (liveInterval) clearInterval(liveInterval);
  liveInterval = setInterval(updateLiveClock, 1000);
  startSplash();
})();
