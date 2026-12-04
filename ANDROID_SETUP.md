# ChronoAge — Android setup for App Lock + Data Guard

Everything below is **already wired into the project**. Use this page to understand it, enable it and test it.

## 1. Where each file lives

| File | Location |
|---|---|
| `applock.js` (replaces the old `lock.js`) | `app/src/main/assets/js/` — delete `lock.js`; `index.html` already loads `applock.js` |
| `DataGuard.kt` | `app/src/main/java/com/opensource/agecalculator/` (package fixed) |
| `device_admin.xml`, `guard_service.xml` | `app/src/main/res/xml/` |
| `guard_*` strings | `res/values/strings.xml` and `res/values-hi/strings.xml` |
| Manifest entries | `AdminReceiver`, `GuardService`, `<queries>` (HOME intent), `allowBackup="false"` |
| `MainActivity.kt` bridge | `setGuard`, `guardStatus`, `openGuardSetup`, `biometricAuth(nonce)`, `biometricVerify` |
| `build.gradle.kts` | `minSdk = 26` (PBKDF2WithHmacSHA256 needs API 26) |

## 2. How it works
- **PIN** is **4 or 6 digits** (the user picks while creating it), hashed with PBKDF2-SHA256 (200k iterations) + salt. Old PINs still work and upgrade on the next unlock; the native overlay follows the same length.
- **Recovery code** (12 digits) is shown once. It is the only way to reset a forgotten PIN (there is no "erase data" back door).
- **Lockout** after 5 wrong tries: 30 s, then longer. It survives restarts.
- **Fingerprint** result is signed natively (HMAC + one-time nonce), so a script cannot fake it.
- **Data Guard** mirrors the lock record natively: `AdminReceiver` (device admin) blocks uninstall, `GuardService` (accessibility) shows a PIN overlay when the app name appears in Settings / the package installer.

## 3. Turn it on (user steps)
1. Settings → **App Lock** → enable → create PIN → **save the recovery code**.
2. Settings → **Data Guard → Enable** and switch on both system items it opens: *Device admin* and *Accessibility → ChronoAge Guard*.
3. Android 13+ sideloaded APKs: App info → ⋮ → **Allow restricted settings** first, otherwise Accessibility stays greyed out.

## 4. Limits (be honest with users)
- It cannot stop Force-stop, ADB, Safe Mode or a factory reset.
- Google Play normally **rejects** uninstall-protection through Accessibility. Fine for GitHub / APK sharing.
- The native overlay language follows the **system** language (English / हिन्दी); the in-app language switch only affects the web UI.

## 5. Emergency removal (PIN + recovery code lost)
Boot into **Safe Mode** (third-party accessibility services are off) → Settings → Security → Device admin apps → deactivate ChronoAge → uninstall.

## 6. Test checklist
- [ ] Set PIN → recovery screen appears → reopen app → lock shows
- [ ] 5 wrong PINs → countdown, correct PIN ignored until it ends
- [ ] "Forgot PIN?" → recovery code → set a new PIN
- [ ] Settings → Apps → ChronoAge → Uninstall shows the PIN overlay
- [ ] Hide the overlay via dev tools / script → it comes back
- [ ] Release build: `debuggable false`, minify on (JS bridge keep rule is in `proguard-rules.pro`)
