/**
 * Age Calculator — Core Date & Astronomical Calculation Engine
 * Pure functions with zero DOM dependencies.
 */

window.AgeCalcEngine = (function () {
  function formatISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseLocalDate(isoStr) {
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return null;
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  }

  function calcCalendarDiff(startDate, endDate) {
    let years = endDate.getFullYear() - startDate.getFullYear();
    let months = endDate.getMonth() - startDate.getMonth();
    let days = endDate.getDate() - startDate.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonthDays = new Date(endDate.getFullYear(), endDate.getMonth(), 0).getDate();
      days += prevMonthDays;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return { years, months, days };
  }

  function getWesternZodiac(month, day) {
    const signs = [
      { name: 'Capricorn', end: [1, 19] },
      { name: 'Aquarius', end: [2, 18] },
      { name: 'Pisces', end: [3, 20] },
      { name: 'Aries', end: [4, 19] },
      { name: 'Taurus', end: [5, 20] },
      { name: 'Gemini', end: [6, 20] },
      { name: 'Cancer', end: [7, 22] },
      { name: 'Leo', end: [8, 22] },
      { name: 'Virgo', end: [9, 22] },
      { name: 'Libra', end: [10, 22] },
      { name: 'Scorpio', end: [11, 21] },
      { name: 'Sagittarius', end: [12, 21] },
      { name: 'Capricorn', end: [12, 31] }
    ];
    for (const s of signs) {
      if (month < s.end[0] || (month === s.end[0] && day <= s.end[1])) return s.name;
    }
    return 'Capricorn';
  }

  function getChineseZodiac(year) {
    const animals = ['Monkey', 'Rooster', 'Dog', 'Pig', 'Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat'];
    return animals[((year % 12) + 12) % 12];
  }

  function getBirthstone(month) {
    const stones = ['Garnet', 'Amethyst', 'Aquamarine', 'Diamond', 'Emerald', 'Pearl', 'Ruby', 'Peridot', 'Sapphire', 'Opal', 'Topaz', 'Turquoise'];
    return stones[month - 1] || '—';
  }

  function getNextBirthday(dob, refDate) {
    const refMid = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const m = dob.getMonth();
    const d = dob.getDate();

    function makeBday(yr) {
      if (m === 1 && d === 29 && !isLeapYear(yr)) {
        return new Date(yr, 1, 28);
      }
      return new Date(yr, m, d);
    }

    let nextBday = makeBday(refMid.getFullYear());
    if (nextBday < refMid) {
      nextBday = makeBday(refMid.getFullYear() + 1);
    }
    let prevBday = makeBday(nextBday.getFullYear() - 1);
    if (prevBday > refMid) {
      prevBday = makeBday(refMid.getFullYear() - 1);
    }

    const msPerDay = 86400000;
    const daysLeft = Math.round((nextBday - refMid) / msPerDay);
    const totalCycleDays = Math.max(1, Math.round((nextBday - prevBday) / msPerDay));
    const elapsedDays = Math.max(0, Math.round((refMid - prevBday) / msPerDay));
    const progressPct = daysLeft === 0 ? 100 : Math.min(100, Math.round((elapsedDays / totalCycleDays) * 100));

    return { nextBday, daysLeft, progressPct };
  }

  function getPlanetaryAges(totalDays) {
    const earthYears = totalDays / 365.2425;
    const planets = [
      { name: 'Mercury', period: 0.2408467, symbol: '☿' },
      { name: 'Venus', period: 0.61519726, symbol: '♀' },
      { name: 'Mars', period: 1.8808158, symbol: '♂' },
      { name: 'Jupiter', period: 11.862615, symbol: '♃' },
      { name: 'Saturn', period: 29.447498, symbol: '♄' },
      { name: 'Uranus', period: 84.016846, symbol: '♅' }
    ];
    return planets.map((p) => ({
      name: p.name,
      symbol: p.symbol,
      age: (earthYears / p.period).toFixed(2)
    }));
  }

  function getMilestones(dob, totalDays) {
    const targets = [
      { label: '10,000 Days Alive', days: 10000 },
      { label: '15,000 Days Alive', days: 15000 },
      { label: '20,000 Days Alive', days: 20000 },
      { label: '1 Billion Seconds (~31.7 yrs)', days: Math.round(1e9 / 86400) }
    ];
    return targets.map((t) => ({
      label: t.label,
      date: new Date(dob.getFullYear(), dob.getMonth(), dob.getDate() + t.days),
      achieved: totalDays >= t.days
    }));
  }

  return {
    formatISODate,
    parseLocalDate,
    calcCalendarDiff,
    getWesternZodiac,
    getChineseZodiac,
    getBirthstone,
    getNextBirthday,
    getPlanetaryAges,
    getMilestones
  };
})();
