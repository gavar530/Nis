package com.opensource.agecalculator

import android.accessibilityservice.AccessibilityService
import android.app.Activity
import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.SystemClock
import android.provider.Settings
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/** Device Admin: active hone par Settings me "Uninstall" disable ho jata hai. */
class AdminReceiver : DeviceAdminReceiver() {
    override fun onDisableRequested(context: Context, intent: Intent): CharSequence =
        context.getString(R.string.guard_admin_warn)
}

/** PIN record (JS ke saath same PBKDF2 params), lockout, aur setup helpers. */
object Guard {
    private fun sp(c: Context) = c.getSharedPreferences("ca_guard", Context.MODE_PRIVATE)
    private var untilElapsed = 0L

    fun rec(c: Context): JSONObject? =
        sp(c).getString("rec", null)?.let { runCatching { JSONObject(it) }.getOrNull() }

    fun enabled(c: Context) = rec(c) != null

    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
    private fun unhex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
    private fun same(a: String, b: String) = MessageDigest.isEqual(a.toByteArray(), b.toByteArray())
    private fun kdf(secret: String, salt: String, iter: Int): String =
        hex(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
            .generateSecret(PBEKeySpec(secret.toCharArray(), unhex(salt), iter, 256)).encoded)

    /** Lockout bacha hua time (ms). elapsedRealtime + wall clock dono dekhta hai. */
    fun waitMs(c: Context): Long {
        val e = untilElapsed - SystemClock.elapsedRealtime()
        val w = sp(c).getLong("untilWall", 0) - System.currentTimeMillis()
        return maxOf(e, w, 0L)
    }

    /** PIN ya 12-digit recovery code verify karo. Galat par fails++ aur lockout. */
    @Synchronized
    fun check(c: Context, secret: String): Boolean {
        if (waitMs(c) > 0) return false
        val r = rec(c) ?: return true
        val it = r.getInt("iter")
        val ok = when (secret.length) {
            r.getInt("len") -> same(kdf(secret, r.getString("salt"), it), r.getString("hash"))
            12 -> r.has("rhash") && same(kdf(secret, r.getString("rsalt"), it), r.getString("rhash"))
            else -> false
        }
        val s = sp(c)
        if (ok) { s.edit().putInt("fails", 0).putLong("untilWall", 0).apply(); untilElapsed = 0; return true }
        val n = s.getInt("fails", 0) + 1
        val pen = if (n < 5) 0L else longArrayOf(30_000, 60_000, 300_000, 900_000, 3_600_000)[minOf(n - 5, 4)]
        untilElapsed = SystemClock.elapsedRealtime() + pen
        s.edit().putInt("fails", n).putLong("untilWall", System.currentTimeMillis() + pen).apply()
        return false
    }

    /** json="" => guard band (device admin bhi hatao). Pehle se on ho to proof (PIN/recovery code) zaroori. */
    @Synchronized
    fun set(c: Context, json: String, proof: String): Boolean {
        if (enabled(c) && !check(c, proof)) return false
        val e = sp(c).edit()
        if (json.isEmpty()) {
            e.remove("rec")
            val dpm = c.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
            runCatching { dpm.removeActiveAdmin(ComponentName(c, AdminReceiver::class.java)) }
        } else {
            val ok = runCatching {
                val j = JSONObject(json)
                j.getInt("iter"); j.getInt("len"); j.getString("salt"); j.getString("hash")
            }.isSuccess
            if (!ok) return false
            e.putString("rec", json)
        }
        e.apply(); return true
    }

    private fun a11yOn(c: Context): Boolean {
        val s = Settings.Secure.getString(c.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
        val cn = ComponentName(c, GuardService::class.java)
        return s.contains(cn.flattenToString(), true) || s.contains(cn.flattenToShortString(), true)
    }

    fun status(c: Context): String {
        val dpm = c.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val admin = dpm.isAdminActive(ComponentName(c, AdminReceiver::class.java))
        return """{"on":${enabled(c)},"admin":$admin,"a11y":${a11yOn(c)}}"""
    }

    /** Ek call = agla pending step (pehle Device Admin, phir Accessibility). */
    fun openSetup(a: Activity) {
        val dpm = a.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val cn = ComponentName(a, AdminReceiver::class.java)
        if (!dpm.isAdminActive(cn)) {
            a.startActivity(Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, cn)
                .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, a.getString(R.string.guard_admin_expl)))
        } else if (!a11yOn(a)) {
            a.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }
    }
}

/**
 * Settings / installer me jaise hi app ka naam dikhe (App info, Storage -> Clear data,
 * Uninstall dialog, Device-admin / Accessibility page), poori screen par PIN overlay aa jata hai.
 */
class GuardService : AccessibilityService() {
    private var view: View? = null
    private var okUntil = 0L
    private var last = 0L
    private val wm by lazy { getSystemService(WINDOW_SERVICE) as WindowManager }
    private val label by lazy { applicationInfo.loadLabel(packageManager).toString() }

    // OEM ke hisaab se list badhao (Samsung/Xiaomi/Oppo/Vivo pe test karo)
    private val watch = listOf(
        "settings", "packageinstaller", "permissioncontroller",
        "securitycenter", "lool", "systemmanager", "safecenter"
    )

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun launcher(): String? = packageManager.resolveActivity(
        Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY
    )?.activityInfo?.packageName

    override fun onAccessibilityEvent(e: AccessibilityEvent) {
        val pkg = e.packageName?.toString() ?: return
        if (pkg == packageName) return                        // apna overlay / apna app
        if (view != null && pkg == launcher()) { hide(); return } // Home dabaya => overlay hatao
        if (watch.none { pkg.contains(it) }) return           // systemui (notification shade) pe overlay NAHI hatta
        if (e.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED &&
            e.eventType != AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED) return
        val now = SystemClock.elapsedRealtime()
        if (view != null || now < okUntil || now - last < 300) return
        last = now
        if (!Guard.enabled(this)) return
        if (rootInActiveWindow?.findAccessibilityNodeInfosByText(label)?.isNotEmpty() == true) show()
    }

    override fun onInterrupt() {}
    override fun onDestroy() { hide(); super.onDestroy() }

    private fun hide() { view?.let { runCatching { wm.removeView(it) } }; view = null }
    private fun goHome() { hide(); performGlobalAction(GLOBAL_ACTION_HOME) }

    private fun tv(s: String, size: Float, color: Int) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color); gravity = Gravity.CENTER; setPadding(0, dp(8), 0, dp(8))
    }

    private fun show() {
        val rec = Guard.rec(this) ?: return
        val len = rec.getInt("len")
        var buf = ""
        val title = tv(getString(R.string.guard_locked, label), 22f, Color.WHITE)
        val sub = tv(getString(R.string.guard_enter), 14f, 0xFFB0B8C0.toInt())
        val dots = tv("", 30f, Color.WHITE)
        fun refresh() { dots.text = (0 until len).joinToString("  ") { if (it < buf.length) "●" else "○" } }
        fun press(k: String) {
            val w = Guard.waitMs(this)
            if (w > 0) { sub.text = getString(R.string.guard_wait, w / 1000 + 1); return }
            if (k == "⌫") buf = buf.dropLast(1) else if (buf.length < len) buf += k
            refresh()
            if (buf.length == len) {
                if (Guard.check(this, buf)) {
                    okUntil = SystemClock.elapsedRealtime() + 60_000
                    hide()
                } else {
                    buf = ""; refresh()
                    val w2 = Guard.waitMs(this)
                    sub.text = if (w2 > 0) getString(R.string.guard_wait, w2 / 1000 + 1) else getString(R.string.guard_wrong)
                }
            }
        }

        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER }
        col.addView(title); col.addView(sub); col.addView(dots)
        listOf("123", "456", "789", " 0⌫").forEach { row ->
            val r = LinearLayout(this).apply { gravity = Gravity.CENTER }
            row.forEach { ch ->
                r.addView(Button(this).apply {
                    text = ch.toString(); textSize = 22f
                    if (ch == ' ') visibility = View.INVISIBLE else setOnClickListener { press(ch.toString()) }
                }, LinearLayout.LayoutParams(dp(78), dp(62)).apply { setMargins(dp(6), dp(5), dp(6), dp(5)) })
            }
            col.addView(r)
        }
        col.addView(Button(this).apply { text = getString(R.string.guard_cancel); setOnClickListener { goHome() } })

        val root = object : FrameLayout(this) {
            override fun dispatchKeyEvent(e: KeyEvent): Boolean {
                if (e.keyCode == KeyEvent.KEYCODE_BACK) { if (e.action == KeyEvent.ACTION_UP) goHome(); return true }
                return super.dispatchKeyEvent(e)
            }
        }.apply {
            setBackgroundColor(0xFF0F1318.toInt()); isFocusableInTouchMode = true
            addView(col, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        }
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_SECURE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.OPAQUE
        )
        refresh(); wm.addView(root, lp); root.requestFocus(); view = root
    }
}
