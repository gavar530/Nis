package com.opensource.agecalculator

import android.Manifest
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
