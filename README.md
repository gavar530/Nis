<p align="center">
  <img src="docs/logo.png" width="128" alt="ChronoAge logo" />
</p>

<h1 align="center">ChronoAge</h1>
<p align="center"><b>Age Calculator • उम्र कैलकुलेटर</b><br/>
Free • Offline • No ads • English + हिन्दी<br/>
<code>v3.1.0</code> • MIT License</p>

---

## 📱 Screenshots

| Age | Age (हिन्दी) | People | Date picker | Share card |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="170"/> | <img src="docs/screenshots/home-hi.png" width="170"/> | <img src="docs/screenshots/people.png" width="170"/> | <img src="docs/screenshots/picker.png" width="170"/> | <img src="docs/screenshots/card.png" width="170"/> |

| Tools | Cosmic | Cosmic (हिन्दी) | Settings | App lock |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/tools.png" width="170"/> | <img src="docs/screenshots/cosmic.png" width="170"/> | <img src="docs/screenshots/cosmic-hi.png" width="170"/> | <img src="docs/screenshots/settings.png" width="170"/> | <img src="docs/screenshots/lock.png" width="170"/> |

## ✨ Features

**Age & birthdays**
- Exact age (years / months / days / weeks / hours / minutes), live "seconds lived" counter and a **live countdown** (d h min s) to your next birthday
- **Quick presets** for "Age as of": Today, Next 1 Jan, Next birthday, +1 year
- **Modern wheel date picker** everywhere instead of the old system calendar
- **People tab:** many people with name + relation + birthday, sorted by who is next, relation-aware wishes (English / हिन्दी), add-to-calendar
- **Share Card:** PNG age card (4 styles, optional name) via the Android share sheet
- Badges, confetti on birthdays, up to 30 saved people

**Tools** — compare dates, date add/subtract, event countdown, Days Together, Working Days, Eligibility Checker, Retirement & Due date, Hijri / Saka / Vikram Samvat converter, Birthday Wish generator

**Cosmic** — zodiac, Chinese zodiac, birthstone, generation, age on other planets, milestones, life progress, fun facts

**Pro-style extras (all free, v3.1)**
- **Unlimited countdowns** (not just one event), each with its own reminders
- **Export** birthdays + events to any calendar (`.ics`, yearly repeat + 1-day alarm), a **CSV** spreadsheet, or a **backup file**
- **Life in Weeks** grid and **Biorhythm** chart (fun feature, not science)
- **People:** notes / gift ideas, search and sort (Next / A–Z / Age)
- **Reminders:** choose lead times (on the day, 1 day, 3 days, 1 week), weekly **birthday digest**, notifications follow the phone language (English / हिन्दी)
- **Widget** shows the nearest birthday — yours or a family member's
- **Accurate Chinese zodiac** (uses the lunar year, so January / February births are right)

**Look & feel (v3)** — new logo, living aurora background, glass cards with edge light, staggered entrance animations, count-up numbers, ripple buttons, sliding nav indicator, Dark / Light / **AMOLED** themes, 5 accent colours, optional animations switch

**Reminders** — daily / weekly / monthly updates, birthday and event alerts with **Snooze** buttons, re-armed after reboot

**Home-screen widget** — days to next birthday + exact age

**Privacy & security**
- **App Lock:** choose a **4 or 6 digit PIN** (PBKDF2-SHA256), one-time **recovery code**, progressive lockout after wrong tries, optional fingerprint (Android 11+, verified natively), hidden in recent apps
- **Data Guard (optional):** device admin + accessibility overlay that asks for the PIN before uninstall / clear-data from Settings — see [ANDROID_SETUP.md](ANDROID_SETUP.md)

**Sharing & backup** — Share app = **APK + link**; Backup / Restore (the lock is never included in a backup)

## 🆕 What's new in 3.1
- **4 / 6 digit PIN** choice in App Lock
- Unlimited countdowns, calendar / CSV / backup export, Life in Weeks, Biorhythm
- People notes + search + sort; reminders with custom lead times and a weekly birthday digest
- Notifications and widget fully localized and family-aware; accurate Chinese zodiac
- App-like feel (no accidental text selection, better focus rings), CI now syntax-checks JS and attaches the APK to GitHub releases

## What was new in 3.0
- Brand-new **logo** (time ring + flame + spark) for the launcher, Android 12 splash, notifications, widget and share card
- Fully animated UI: aurora background, glass 2.0, stagger, count-up, ripples, nav indicator, AMOLED theme
- Upgraded basics: live birthday countdown, age-as-of presets, nicer people cards
- Stronger lock: PBKDF2, recovery code, lockout, native-verified fingerprint, tamper protection
- Data Guard integrated (minSdk is now **26**), native overlay is localized (English / हिन्दी)

## 🗂️ Project structure

| File | Purpose |
|---|---|
| `assets/index.html` | All screens + logo sprite |
| `assets/css/styles.css`, `polish.css` | Design system and v3 animations / glass |
| `assets/js/calculator.js` | Calculation engine |
| `assets/js/app.js` | Main controller, settings, notifications UI |
| `assets/js/features.js` | Badges, calculators, wishes, backup |
| `assets/js/extras.js` | People tab, share card, confetti |
| `assets/js/picker.js` | Wheel date picker |
| `assets/js/applock.js` | PIN / recovery / lockout / fingerprint lock |
| `assets/js/fx.js` | Count-up, ripple, nav indicator, presets, live countdown |
| `assets/js/pro.js` | Countdowns list, export, life weeks, biorhythm, reminder lead times |
| `assets/js/i18n.js` | English ⇄ हिन्दी |
| `MainActivity.kt` | WebView host + native bridge |
| `Notifications.kt`, `AgeWidget.kt` | Reminders (with snooze) and widget |
| `DataGuard.kt` | Uninstall / clear-data protection (device admin + overlay) |
| `res/` | Logo, icons, widget, strings (`values`, `values-hi`), splash (`values-v31`) |

## 🔗 Set your app link
Open `res/values/strings.xml` and replace the `app_link` value with your real link. It is shared together with the APK.

## 🔧 Build
Open in **Android Studio** and run, or push to GitHub — `.github/workflows/build-apk.yml` builds a debug APK.

## 🔒 Privacy
No internet permission, no tracking, no ads. Permissions: notifications, boot completed (re-arm reminders), biometric (fingerprint). Data Guard needs two optional system switches that you turn on yourself.

## 🇮🇳 हिन्दी में
ChronoAge एक मुफ़्त, ऑफ़लाइन उम्र कैलकुलेटर है — सटीक उम्र, जन्मदिन की लाइव उल्टी गिनती, परिवार के जन्मदिन, नोटिफ़िकेशन, विजेट, ऐप लॉक और कई उपयोगी टूल्स के साथ। भाषा बदलने के लिए ऊपर का **हि / EN** बटन दबाएँ।

## 📄 License
MIT
