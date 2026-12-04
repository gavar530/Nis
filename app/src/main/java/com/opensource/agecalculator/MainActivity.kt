package com.opensource.agecalculator

import android.Manifest
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.CancellationSignal
import android.util.Base64
import android.view.WindowManager
import androidx.core.content.FileProvider
import java.io.File
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import android.provider.CalendarContract
import java.util.GregorianCalendar
import java.util.TimeZone
import android.annotation.SuppressLint
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationManagerCompat
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    private fun js(code: String) { if (::webView.isInitialized) webView.evaluateJavascript(code, null) }

    private fun notifOn() = NotificationManagerCompat.from(this).areNotificationsEnabled()

    private val notifPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        js("window.__onNotifPerm && window.__onNotifPerm($ok)")
    }

    /** Small, safe bridge — only loads local bundled assets, never remote pages. */
    inner class Bridge {
        @JavascriptInterface
        fun setTheme(light: Boolean) = runOnUiThread { applyBars(light) }

        @JavascriptInterface
        fun share(text: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, text)
            }
            startActivity(Intent.createChooser(send, getString(R.string.app_name)))
        }

        @JavascriptInterface
        fun haptic() = runOnUiThread {
            webView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        }

        @JavascriptInterface
        fun setReminders(json: String) = Notifier.saveConfig(this@MainActivity, json)

        @JavascriptInterface
        fun notifEnabled(): Boolean = notifOn()

        @JavascriptInterface
        fun requestNotifPermission() = runOnUiThread {
            when {
                notifOn() -> js("window.__onNotifPerm && window.__onNotifPerm(true)")
                Build.VERSION.SDK_INT >= 33 -> notifPerm.launch(Manifest.permission.POST_NOTIFICATIONS)
                else -> openNotifSettings()
            }
        }

        @JavascriptInterface
        fun openNotifSettings() = runOnUiThread {
            val i = if (Build.VERSION.SDK_INT >= 26) {
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
            }
            startActivity(i)
        }

        private fun shareDir() = File(cacheDir, "shared").apply { mkdirs() }
        private fun uriFor(f: File) = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", f)
        private fun chooser(i: Intent) = startActivity(Intent.createChooser(i, getString(R.string.app_name)))

        /** Shares the generated PNG card (base64) through the Android share sheet. */
        @JavascriptInterface
        fun shareImage(b64: String, text: String) = runOnUiThread {
            try {
                val f = File(shareDir(), "chronoage_card.png")
                f.writeBytes(Base64.decode(b64, Base64.DEFAULT))
                chooser(
                    Intent(Intent.ACTION_SEND).setType("image/png")
                        .putExtra(Intent.EXTRA_STREAM, uriFor(f)).putExtra(Intent.EXTRA_TEXT, text)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                )
            } catch (e: Exception) { /* nothing to share */ }
        }

        /** Shares the installed APK file together with the app link. */
        @JavascriptInterface
        fun shareApp(text: String) = runOnUiThread {
            val body = text + "\n\n" + getString(R.string.app_link)
            try {
                val f = File(shareDir(), "ChronoAge.apk")
                File(applicationInfo.sourceDir).copyTo(f, overwrite = true)
                chooser(
                    Intent(Intent.ACTION_SEND).setType("application/vnd.android.package-archive")
                        .putExtra(Intent.EXTRA_STREAM, uriFor(f)).putExtra(Intent.EXTRA_TEXT, body)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                )
            } catch (e: Exception) {
                chooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, body))
            }
        }

        /** Shares any generated file (.ics calendar, .csv, backup .json) through the share sheet. */
        @JavascriptInterface
        fun shareFile(name: String, mime: String, b64: String) = runOnUiThread {
            try {
                val f = File(shareDir(), name.replace(Regex("[^A-Za-z0-9._-]"), "_"))
                f.writeBytes(Base64.decode(b64, Base64.DEFAULT))
                chooser(
                    Intent(Intent.ACTION_SEND).setType(mime)
                        .putExtra(Intent.EXTRA_STREAM, uriFor(f))
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                )
            } catch (e: Exception) { /* nothing to share */ }
        }

        @JavascriptInterface
        fun setSecure(on: Boolean) = runOnUiThread {
            if (on) window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }

        @JavascriptInterface
        fun biometricAvailable(): Boolean = Build.VERSION.SDK_INT >= 30 &&
            getSystemService(BiometricManager::class.java)?.canAuthenticate(
                BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.BIOMETRIC_WEAK
            ) == BiometricManager.BIOMETRIC_SUCCESS

        private var lastNonce = ""
        private val bioKey = ByteArray(32).also { SecureRandom().nextBytes(it) }
        private fun sign(n: String): String = Mac.getInstance("HmacSHA256").run {
            init(SecretKeySpec(bioKey, "HmacSHA256"))
            doFinal("$n:ok".toByteArray()).joinToString("") { "%02x".format(it) }
        }

        /** Confirms the fingerprint result came from the native prompt (a script cannot fake it). */
        @JavascriptInterface
        fun biometricVerify(nonce: String, sig: String): Boolean {
            val ok = lastNonce.isNotEmpty() && nonce == lastNonce &&
                MessageDigest.isEqual(sig.toByteArray(), sign(nonce).toByteArray())
            lastNonce = ""
            return ok
        }

        @JavascriptInterface
        fun biometricAuth(nonce: String) = runOnUiThread {
            lastNonce = nonce
            if (Build.VERSION.SDK_INT < 28) { js("window.__onBio && window.__onBio(false)"); return@runOnUiThread }
            val prompt = BiometricPrompt.Builder(this@MainActivity)
                .setTitle(getString(R.string.app_name))
                .setNegativeButton(getString(R.string.use_pin), mainExecutor) { _, _ -> js("window.__onBio && window.__onBio(false)") }
                .build()
            prompt.authenticate(CancellationSignal(), mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) { js("window.__onBio && window.__onBio(true,'${sign(nonce)}')") }
                override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) { js("window.__onBio && window.__onBio(false)") }
            })
        }

        // ----- Data Guard (uninstall / clear-data protection, see DataGuard.kt) -----
        @JavascriptInterface
        fun setGuard(json: String, proof: String): Boolean = Guard.set(this@MainActivity, json, proof)

        @JavascriptInterface
        fun guardStatus(): String = Guard.status(this@MainActivity)

        @JavascriptInterface
        fun openGuardSetup() = runOnUiThread { Guard.openSetup(this@MainActivity) }

        @JavascriptInterface
        fun addToCalendar(title: String, iso: String) = runOnUiThread {
            try {
                val p = iso.split("-")
                val day = GregorianCalendar(TimeZone.getTimeZone("UTC")).apply { clear(); set(p[0].toInt(), p[1].toInt() - 1, p[2].toInt()) }
                startActivity(
                    Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
                        .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, day.timeInMillis)
                        .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, day.timeInMillis)
                        .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, true)
                        .putExtra(CalendarContract.Events.TITLE, title)
                        .putExtra(CalendarContract.Events.RRULE, "FREQ=YEARLY")
                )
            } catch (e: Exception) { /* no calendar app or bad date */ }
        }

        @JavascriptInterface
        fun testNotification() = Notifier.show(this@MainActivity, "test", "", "")

        @JavascriptInterface
        fun version(): String = try {
            packageManager.getPackageInfo(packageName, 0).versionName ?: "2.0.0"
        } catch (_: Exception) {
            "2.0.0"
        }
    }

    private fun applyBars(light: Boolean) {
        val bg = Color.parseColor(if (light) "#EEF1FF" else "#070A14")
        window.statusBarColor = bg
        window.navigationBarColor = bg
        if (::webView.isInitialized) webView.setBackgroundColor(bg)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = light
            isAppearanceLightNavigationBars = light
        }
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        applyBars(false)
        Notifier.createChannels(this)
        WebView.setWebContentsDebuggingEnabled(false)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#070A14"))
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                cacheMode = WebSettings.LOAD_DEFAULT
                builtInZoomControls = false
                displayZoomControls = false
            }
            addJavascriptInterface(Bridge(), "AndroidBridge")
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

                // Keep the app fully offline: never navigate away from bundled assets.
                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean = request.url.host != "appassets.androidplatform.net"
            }
        }
        setContentView(webView)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // Let the web UI go back to the Home tab first; exit only from Home.
                webView.evaluateJavascript("(window.__onBack ? window.__onBack() : false)") { handled ->
                    if (handled != "true") finish()
                }
            }
        })

        if (savedInstanceState == null) {
            webView.loadUrl("https://appassets.androidplatform.net/assets/index.html")
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onRestoreInstanceState(savedInstanceState: Bundle) {
        super.onRestoreInstanceState(savedInstanceState)
        webView.restoreState(savedInstanceState)
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
