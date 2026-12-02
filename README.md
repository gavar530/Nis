<p align="center">
  <img src="docs/logo.png" width="120" alt="ChronoAge logo" />
</p>

<h1 align="center">ChronoAge</h1>
<p align="center"><b>Age Calculator • उम्र कैलकुलेटर</b><br/>
Free • Offline • No ads • English + हिन्दी<br/>
<code>v2.2.0</code> • MIT License</p>

---

## 📱 Screenshots

| Age (English) | Age (हिन्दी) | People | Date picker | Share card |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="170"/> | <img src="docs/screenshots/home-hi.png" width="170"/> | <img src="docs/screenshots/people.png" width="170"/> | <img src="docs/screenshots/picker.png" width="170"/> | <img src="docs/screenshots/card.png" width="170"/> |

| Tools | Cosmic | Cosmic (हिन्दी) | Settings | App lock |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/tools.png" width="170"/> | <img src="docs/screenshots/cosmic.png" width="170"/> | <img src="docs/screenshots/cosmic-hi.png" width="170"/> | <img src="docs/screenshots/settings.png" width="170"/> | <img src="docs/screenshots/lock.png" width="170"/> |

## ✨ Features

**Age & birthdays**
- **Modern wheel date picker** (bottom sheet) used everywhere instead of the old system calendar
- **People tab:** add many people with *name + relation (Mom, Dad, Brother, Sister, Spouse, Child, Friend, Grandparent…) + birthday*, sorted by who is next
- **Relation-aware birthday wishes** in English / हिन्दी, shareable in one tap
- **Share Card:** beautiful PNG age card (4 styles, optional name) shared through the Android share sheet
- Confetti 🎉 when it's a birthday
- Exact age in years, months, days, weeks, hours, minutes + a live "seconds lived" counter
- Next-birthday countdown with progress ring
- **Family Birthdays** list sorted by who is next, with one-tap *Add to phone calendar* (repeats yearly)
- Save people (name + date of birth) for quick access
- **Badges** for life milestones (1,000 / 10,000 / 20,000 days and more)
- Share or copy your age summary

**Tools**
- Compare two dates (exact difference)
- Date Add / Subtract (days, weeks, months, years)
- Event Countdown
- **Days Together** counter with next anniversary
- **Working Days** calculator (Mon–Fri or Mon–Sat)
- **Eligibility Checker** (age on a cut-off date vs min / max age)
- **Retirement date** and pregnancy **Due date**
- **Hijri, Saka and Vikram Samvat** date converter
- **Birthday Wish** generator (English / हिन्दी)

**Cosmic**
- Western & Chinese zodiac, birthstone, weekday, generation
- Age on other planets, milestones, life progress and fun facts

**Smart reminders (notifications)**
- Daily, weekly and monthly age updates
- Birthday alerts for you and saved people (1 day before + on the day)
- Event reminders; re-armed automatically after reboot
- **Snooze** buttons on every notification (1 hour / tomorrow)

**Privacy & security**
- **App Lock:** 4-digit PIN (salted SHA-256) + optional **fingerprint** (Android 11+), re-locks after the app is in the background; screen is hidden in the recent-apps view while lock is on

**Sharing**
- **Share app** sends the **APK file + your app link** together

**Home-screen widget** — days to your next birthday + exact age.

**Backup & memory** — everything is saved on your device automatically; *Share / Copy backup* and *Restore* let you move to a new phone.

**Settings** — language (English / हिन्दी), theme (Auto / Dark / Light), 5 accent colours, haptics, launch splash, life expectancy, notification times.

## 🆕 What's new in 2.2
- New wheel-style **date picker** replacing the native date inputs everywhere
- **People tab** with relations + relation-aware wishes (compare tool moved into Tools)
- **Share Card** image, **PIN / fingerprint lock**, **notification snooze**
- **Share app = APK + link**
- Confetti on birthdays, up to 30 saved people, bug fixes

## What was new in 2.1
- Full **Hindi (हिन्दी) + English** support with one-tap switch
- New tools: Days Together, Working Days, Eligibility, Retirement & Due date, Hijri/Saka/Vikram Samvat, Birthday Wish
- Family Birthdays list, Badges, calendar integration
- Home-screen widget
- Backup & Restore
- Short, normal app-style splash (≈0.7 s) instead of the long intro
- Fix: translation function was shadowed inside the age renderer
- Earlier in 2.0: new Aurora UI, new logo, notifications, bug fixes (negative days, DST off-by-one)

## 🗂️ Project structure

| File | Purpose |
|---|---|
| `assets/index.html` | All screens (Age, Compare, Tools, Cosmic, Settings) |
| `assets/css/styles.css` | Design system: themes, accents, buttons, navigation |
| `assets/js/calculator.js` | Calculation engine (age, zodiac, planets, dates) |
| `assets/js/app.js` | Main UI controller, settings, notifications UI |
| `assets/js/features.js` | Family list, badges, extra calculators, wishes, backup |
| `assets/js/i18n.js` | English ⇄ हिन्दी translations |
| `assets/js/picker.js` | Wheel date picker bottom sheet |
| `assets/js/lock.js` | PIN / fingerprint app lock |
| `assets/js/extras.js` | People tab, relation wishes, share card, confetti |
| `MainActivity.kt` | WebView host + native bridge (share, haptics, calendar, notifications) |
| `Notifications.kt` | Reminder scheduler, messages, boot receiver |
| `AgeWidget.kt` | Home-screen widget |
| `res/xml/file_paths.xml` | FileProvider paths for sharing the card image and APK |
| `res/` | Logo / icons, widget layout, strings (`values`, `values-hi`) |

## 🔗 Set your app link
Open `res/values/strings.xml` and replace the `app_link` value with your real link (GitHub releases / Play Store). It is shared together with the APK.

## 🔧 Build
1. Open the folder in **Android Studio** and press *Run*, **or**
2. Push to GitHub — `.github/workflows/build-apk.yml` builds a debug APK as a workflow artifact.

## 🔒 Privacy
No internet permission, no tracking, no ads. The only permissions are optional **notifications**, *receive boot completed* (to re-arm reminders) and *biometric* (for fingerprint unlock). All data stays on your device.

## 🇮🇳 हिन्दी में
ChronoAge एक मुफ़्त, ऑफ़लाइन उम्र कैलकुलेटर है — सटीक उम्र, जन्मदिन की उल्टी गिनती, परिवार के जन्मदिन, नोटिफ़िकेशन, होम-स्क्रीन विजेट, बैकअप और कई उपयोगी टूल्स के साथ। सेटिंग्स या ऊपर के **हि / EN** बटन से भाषा बदलें।

## 📄 License
MIT — free to use, modify and share.
