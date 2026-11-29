# ChronoAge — Age Calculator (Open Source Android App)

A fast, privacy-first, 100% offline **Age Calculator** Android application featuring a modern glassmorphism UI, animated **ChronoAge** launch screen, live precision clock, next birthday countdown, age comparison, planetary age, and life milestones.

## What's new in 2.1
- Brand-new Aurora UI with floating bottom navigation, gradient buttons, progress ring and 5 accent colours
- New logo + adaptive / themed / legacy launcher icons
- New **Tools** tab (Date Add/Subtract, Event Countdown) and **Settings** tab (theme, accent, haptics, intro, life expectancy)
- Native share sheet, haptics, status-bar theme sync and smart Back button
- Bug fixes: negative-day edge cases (e.g. 31 Jan to 1 Mar), DST off-by-one in total days, XSS-safe profile names, missing icon on Android 7

- **Smart reminders** (new): daily / weekly / monthly age updates, birthday alerts (yours + saved people) and event countdowns — see `Notifications.kt`

## Highlights
- **Clean Glassmorphic UI**: Adaptive Dark & Light frosted glass themes with smooth transitions.
- **100% Safe & Offline**: No internet permission, no tracking, no ads — the only permission is optional notifications.
- **Exact Age & Live Clock**: Instant Years, Months, Days breakdown with a live ticking clock.
- **Next Birthday & Year Progress**: Visual progress bar and countdown to your next birthday (handles leap years).
- **Age Compare**: Compare the exact gap between any two dates.
- **Cosmic & Milestones**: Western & Chinese zodiac, birthstone, planetary age across the solar system, and 10,000-day / 1-billion-second milestones.
- **Saved Profiles**: Save frequently checked birthdays locally on your device.

## Project Structure
```text
age-calculator/
├── .github/workflows/build-apk.yml   # Auto-builds APK on GitHub Actions
├── app/
│   ├── build.gradle.kts
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── assets/
│       │   ├── index.html            # Main UI markup
│       │   ├── css/styles.css        # Glassmorphism design system
│       │   └── js/
│       │       ├── calculator.js     # Pure date & age calculation engine
│       │       └── app.js            # UI state, themes & profiles controller
│       ├── java/com/opensource/agecalculator/
│       │   ├── Notifications.kt      # Reminder scheduler, messages & boot receiver
│       │   └── MainActivity.kt       # Secure offline WebViewAssetLoader host
│       └── res/                      # App icons, strings & Material theme
├── build.gradle.kts
├── settings.gradle.kts
├── gradle.properties
└── LICENSE                           # MIT Open Source License
```

## Build APK Automatically on GitHub (No PC Required)
1. Create a new public repository on GitHub (e.g., `age-calculator`).
2. Upload all files from this folder to your repository (keeping the folder structure intact).
3. Open the **Actions** tab in your GitHub repository.
4. The **Build Android APK** workflow runs automatically on every push to `main` (or you can trigger it manually via **Run workflow**).
5. Once finished, click the completed workflow run and download **`Age-Calculator-APK`** from the **Artifacts** section.

## Build Locally in Android Studio
1. Open the project folder in **Android Studio** (Ladybug or newer).
2. Let Gradle sync automatically (JDK 17).
3. Select **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

## License
Released under the [MIT License](LICENSE). Contributions are welcome!
