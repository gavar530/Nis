<p align="center">
  <img src="docs/logo.png" width="120" alt="ChronoAge logo" />
</p>

<h1 align="center">ChronoAge</h1>
<p align="center"><b>Age Calculator • उम्र कैलकुलेटर</b><br/>
Free • Offline • No ads • English + हिन्दी<br/>
<code>v2.1.0</code> • MIT License</p>

---

## 📱 Screenshots

| Age (English) | Age (हिन्दी) | Tools | Cosmic | Settings |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="170"/> | <img src="docs/screenshots/home-hi.png" width="170"/> | <img src="docs/screenshots/tools.png" width="170"/> | <img src="docs/screenshots/cosmic.png" width="170"/> | <img src="docs/screenshots/settings.png" width="170"/> |

## ✨ Features

**Age & birthdays**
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

**Home-screen widget** — days to your next birthday + exact age.

**Backup & memory** — everything is saved on your device automatically; *Share / Copy backup* and *Restore* let you move to a new phone.

**Settings** — language (English / हिन्दी), theme (Auto / Dark / Light), 5 accent colours, haptics, launch splash, life expectancy, notification times.

## 🆕 What's new in 2.1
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
| `MainActivity.kt` | WebView host + native bridge (share, haptics, calendar, notifications) |
| `Notifications.kt` | Reminder scheduler, messages, boot receiver |
| `AgeWidget.kt` | Home-screen widget |
| `res/` | Logo / icons, widget layout, strings (`values`, `values-hi`) |

## 🔧 Build
1. Open the folder in **Android Studio** and press *Run*, **or**
2. Push to GitHub — `.github/workflows/build-apk.yml` builds a debug APK as a workflow artifact.

## 🔒 Privacy
No internet permission, no tracking, no ads. The only permissions are optional **notifications** and *receive boot completed* (to re-arm reminders). All data stays on your device.

## 🇮🇳 हिन्दी में
ChronoAge एक मुफ़्त, ऑफ़लाइन उम्र कैलकुलेटर है — सटीक उम्र, जन्मदिन की उल्टी गिनती, परिवार के जन्मदिन, नोटिफ़िकेशन, होम-स्क्रीन विजेट, बैकअप और कई उपयोगी टूल्स के साथ। सेटिंग्स या ऊपर के **हि / EN** बटन से भाषा बदलें।

## 📄 License
MIT — free to use, modify and share.
