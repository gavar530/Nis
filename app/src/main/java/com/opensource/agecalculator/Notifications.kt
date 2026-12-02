package com.opensource.agecalculator

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.TimeZone

/**
 * ChronoAge reminders: daily / weekly / monthly age updates, birthdays (yours + saved people)
 * and event countdowns. Works offline using AlarmManager; re-armed after reboot.
 */
private data class Job(val id: Int, val kind: String, val name: String, val date: String, val at: Long)

object Notifier {
    internal const val PREFS = "chronoage_notify"
    private const val CH_UPDATES = "updates"
    private const val CH_BDAY = "birthdays"
    private const val CH_EVENTS = "events"
    private const val ACTION = "com.opensource.agecalculator.REMINDER"
    private const val DAY = 86_400_000L

    // ---------- public API ----------
    fun createChannels(ctx: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_UPDATES, "Age updates", NotificationManager.IMPORTANCE_DEFAULT).apply { description = "Daily, weekly and monthly age updates" })
        nm.createNotificationChannel(NotificationChannel(CH_BDAY, "Birthdays", NotificationManager.IMPORTANCE_HIGH).apply { description = "Birthday reminders" })
        nm.createNotificationChannel(NotificationChannel(CH_EVENTS, "Events", NotificationManager.IMPORTANCE_HIGH).apply { description = "Event countdown reminders" })
    }

    /** Called from the web UI with the reminder settings (JSON). */
    fun saveConfig(ctx: Context, json: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("config", json).apply()
        scheduleAll(ctx)
    }

    /** Cancels old alarms and books the next occurrence of every enabled reminder. */
    fun scheduleAll(ctx: Context) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        sp.getStringSet("ids", emptySet())?.forEach { s ->
            val id = s.toIntOrNull() ?: return@forEach
            pending(ctx, id, "", "", "", false)?.let { am.cancel(it); it.cancel() }
        }
        val cfg = try { JSONObject(sp.getString("config", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
        val ids = HashSet<String>()
        for (j in buildJobs(cfg)) {
            val pi = pending(ctx, j.id, j.kind, j.name, j.date, true) ?: continue
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, j.at, pi)
                ids.add(j.id.toString())
            } catch (e: Exception) { /* alarm limit reached or restricted — skip */ }
        }
        sp.edit().putStringSet("ids", ids).apply()
        AgeWidget.refresh(ctx)
    }

    fun show(ctx: Context, kind: String, name: String, date: String) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return
        createChannels(ctx)
        val (title, text, channel) = compose(kind, name, date)
        val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val content = open?.let { PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
        val nid = (kind + name + date).hashCode()
        val n = NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setColor(0xFF8B5CF6.toInt())
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(content)
            .setAutoCancel(true)
            .also {
                if (kind != "test") {
                    it.addAction(0, ctx.getString(R.string.snooze_1h), snoozePi(ctx, kind, name, date, 60, nid))
                    it.addAction(0, ctx.getString(R.string.snooze_day), snoozePi(ctx, kind, name, date, 1440, nid))
                }
            }
            .setPriority(if (channel == CH_UPDATES) NotificationCompat.PRIORITY_DEFAULT else NotificationCompat.PRIORITY_HIGH)
            .build()
        try { NotificationManagerCompat.from(ctx).notify(nid, n) } catch (e: SecurityException) { }
    }

    // ---------- snooze ----------
    private fun snoozePi(ctx: Context, kind: String, name: String, date: String, mins: Int, nid: Int): PendingIntent {
        val code = (kind + name + date + mins).hashCode()
        val i = Intent(ctx, SnoozeReceiver::class.java).setAction("com.opensource.agecalculator.SNOOZE")
            .setData(Uri.parse("chronoage://snooze-action/$code"))
            .putExtra("kind", kind).putExtra("name", name).putExtra("date", date).putExtra("mins", mins).putExtra("nid", nid)
        return PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /** Re-shows the same reminder after [mins] minutes. */
    fun snooze(ctx: Context, kind: String, name: String, date: String, mins: Int) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val code = (kind + name + date + "snz").hashCode()
        val i = Intent(ctx, ReminderReceiver::class.java).setAction(ACTION)
            .setData(Uri.parse("chronoage://snooze/$code"))
            .putExtra("kind", kind).putExtra("name", name).putExtra("date", date)
        val pi = PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        try { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + mins * 60_000L, pi) } catch (e: Exception) { }
    }

    // ---------- scheduling ----------
    private fun pending(ctx: Context, id: Int, kind: String, name: String, date: String, create: Boolean): PendingIntent? {
        val i = Intent(ctx, ReminderReceiver::class.java).setAction(ACTION)
            .setData(Uri.parse("chronoage://reminder/$id"))
            .putExtra("kind", kind).putExtra("name", name).putExtra("date", date)
        val flags = (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE) or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(ctx, id, i, flags)
    }

    private fun buildJobs(cfg: JSONObject): List<Job> {
        val out = ArrayList<Job>()
        val tp = cfg.optString("time", "09:00").split(":")
        val h = tp.getOrNull(0)?.toIntOrNull() ?: 9
        val m = tp.getOrNull(1)?.toIntOrNull() ?: 0
        val dob = cfg.optString("dob", "")
        val now = System.currentTimeMillis()

        if (cfg.optBoolean("daily")) out.add(Job(1, "daily", "", dob, nextDaily(h, m)))
        if (cfg.optBoolean("weekly")) out.add(Job(2, "weekly", "", dob, nextWeekly(cfg.optInt("wday", 2), h, m)))
        if (cfg.optBoolean("monthly")) out.add(Job(3, "monthly", "", dob, nextMonthly(cfg.optInt("mday", 1), h, m)))

        if (cfg.optBoolean("bday")) {
            val people = ArrayList<Pair<String, String>>()
            if (parse(dob) != null) people.add("" to dob)
            val arr = cfg.optJSONArray("profiles")
            if (arr != null) for (i in 0 until minOf(arr.length(), 30)) {
                val p = arr.optJSONObject(i) ?: continue
                people.add(p.optString("name") to p.optString("dob"))
            }
            people.forEachIndexed { i, (name, d) ->
                val c = parse(d) ?: return@forEachIndexed
                out.add(Job(100 + i * 2, "bday", name, d, nextBday(c, h, m, 0)))
                out.add(Job(101 + i * 2, "bday1", name, d, nextBday(c, h, m, 1)))
            }
        }

        val ev = cfg.optJSONObject("event")
        val ec = ev?.let { parse(it.optString("date")) }
        if (ev != null && ec != null) {
            val name = ev.optString("name", "Event")
            at(ec, h, m, 0).takeIf { it > now }?.let { out.add(Job(10, "event", name, "", it)) }
            at(ec, h, m, 1).takeIf { it > now }?.let { out.add(Job(11, "event1", name, "", it)) }
        }
        return out
    }

    private fun at(day: Calendar, h: Int, m: Int, daysBefore: Int): Long {
        val c = day.clone() as Calendar
        c.add(Calendar.DAY_OF_MONTH, -daysBefore)
        c.set(Calendar.HOUR_OF_DAY, h); c.set(Calendar.MINUTE, m)
        c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0)
        return c.timeInMillis
    }

    private fun nextDaily(h: Int, m: Int): Long {
        val c = GregorianCalendar()
        val t = at(c, h, m, 0)
        return if (t > System.currentTimeMillis()) t else at(c, h, m, -1)
    }

    private fun nextWeekly(dow: Int, h: Int, m: Int): Long {
        val now = System.currentTimeMillis()
        val c = GregorianCalendar()
        for (i in 0..7) {
            if (c.get(Calendar.DAY_OF_WEEK) == dow) { val t = at(c, h, m, 0); if (t > now) return t }
            c.add(Calendar.DAY_OF_MONTH, 1)
        }
        return now + 7 * DAY
    }

    private fun nextMonthly(day: Int, h: Int, m: Int): Long {
        val now = System.currentTimeMillis()
        val base = GregorianCalendar()
        for (i in 0..2) {
            val c = GregorianCalendar(base.get(Calendar.YEAR), base.get(Calendar.MONTH) + i, day.coerceIn(1, 28))
            val t = at(c, h, m, 0)
            if (t > now) return t
        }
        return now + 30 * DAY
    }

    private fun nextBday(dob: Calendar, h: Int, m: Int, before: Int): Long {
        val y = GregorianCalendar().get(Calendar.YEAR)
        val now = System.currentTimeMillis()
        for (k in 0..2) { val t = at(birthdayIn(dob, y + k), h, m, before); if (t > now) return t }
        return now + DAY
    }

    // ---------- date helpers (Calendar only: works on API 24+) ----------
    internal fun parse(iso: String): Calendar? {
        val p = iso.split("-")
        if (p.size != 3) return null
        val y = p[0].toIntOrNull() ?: return null
        val mo = p[1].toIntOrNull() ?: return null
        val d = p[2].toIntOrNull() ?: return null
        return GregorianCalendar(y, mo - 1, d)
    }

    private fun birthdayIn(dob: Calendar, y: Int): Calendar {
        var d = dob.get(Calendar.DAY_OF_MONTH)
        val mo = dob.get(Calendar.MONTH)
        if (mo == Calendar.FEBRUARY && d == 29 && !GregorianCalendar().isLeapYear(y)) d = 28
        return GregorianCalendar(y, mo, d)
    }

    private fun utcDay(c: Calendar): Long {
        val u = GregorianCalendar(TimeZone.getTimeZone("UTC"))
        u.clear(); u.set(c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH))
        return u.timeInMillis / DAY
    }

    private fun daysBetween(a: Calendar, b: Calendar): Int = (utcDay(b) - utcDay(a)).toInt()

    internal fun ageOf(dob: Calendar, now: Calendar): Triple<Int, Int, Int> {
        var months = (now.get(Calendar.YEAR) - dob.get(Calendar.YEAR)) * 12 + now.get(Calendar.MONTH) - dob.get(Calendar.MONTH)
        if (now.get(Calendar.DAY_OF_MONTH) < dob.get(Calendar.DAY_OF_MONTH)) months--
        months = maxOf(0, months)
        val anchor = dob.clone() as Calendar
        anchor.add(Calendar.MONTH, months)
        return Triple(months / 12, months % 12, daysBetween(anchor, now))
    }

    internal fun nextBdayDays(dob: Calendar, now: Calendar): Int {
        var b = birthdayIn(dob, now.get(Calendar.YEAR))
        if (daysBetween(now, b) < 0) b = birthdayIn(dob, now.get(Calendar.YEAR) + 1)
        return daysBetween(now, b)
    }

    // ---------- messages ----------
    private fun compose(kind: String, name: String, date: String): Triple<String, String, String> {
        val now = GregorianCalendar()
        val dob = parse(date)
        val generic = Triple("🎂 ChronoAge", "Apni birth date save kijiye — phir yahan aapki age updates milengi.", CH_UPDATES)
        return when (kind) {
            "daily" -> {
                val b = dob ?: return generic
                val (y, mo, d) = ageOf(b, now)
                val days = daysBetween(b, now)
                val text = when (now.get(Calendar.DAY_OF_YEAR) % 4) {
                    0 -> "Aap $y saal $mo mahine $d din ke ho chuke ho — kya baat hai! 🎉"
                    1 -> "Ab tak ${"%,d".format(days)} din jee chuke ho. Har din kimti hai ✨"
                    2 -> "Aapka dil ab tak lagbhag ${days * 1440L * 72 / 1_000_000} million baar dhadak chuka hai ❤️"
                    else -> "Agle birthday mein sirf ${nextBdayDays(b, now)} din baaki! 🎂"
                }
                Triple("🌅 Aaj ka Age Update", text, CH_UPDATES)
            }
            "weekly" -> {
                val b = dob ?: return generic
                Triple("📅 Weekly Check-in", "Ek aur hafta guzra! Aap ${daysBetween(b, now) / 7} hafton ke ho chuke ho. Birthday mein ${nextBdayDays(b, now)} din baaki.", CH_UPDATES)
            }
            "monthly" -> {
                val b = dob ?: return generic
                val (y, mo, _) = ageOf(b, now)
                Triple("🗓️ Monthly Update", "Naya mahina mubarak! Aap ab ${y * 12 + mo} mahine ke ho chuke ho.", CH_UPDATES)
            }
            "bday" -> {
                val b = dob ?: return Triple("🎉 Birthday", "Aaj kisi ka birthday hai!", CH_BDAY)
                val y = now.get(Calendar.YEAR) - b.get(Calendar.YEAR)
                if (name.isEmpty()) Triple("🎉 Happy Birthday!", "Aaj aapka birthday hai — $y saal ke ho gaye! 🎂", CH_BDAY)
                else Triple("🎉 $name ka Birthday", "Aaj $name ka birthday hai ($y saal). Wish karna mat bhoolna! 🎈", CH_BDAY)
            }
            "bday1" ->
                if (name.isEmpty()) Triple("🎈 Kal aapka Birthday hai!", "Bas ek din baaki — tayyar ho jaiye! 🎂", CH_BDAY)
                else Triple("🎈 Kal $name ka Birthday", "Kal $name ka birthday hai. Gift ya wish plan kar lijiye!", CH_BDAY)
            "event" -> Triple("⏳ $name", "Aaj hi hai! All the best 🎯", CH_EVENTS)
            "event1" -> Triple("⏳ Kal: $name", "Sirf ek din baaki — taiyari kar lijiye!", CH_EVENTS)
            else -> Triple("🔔 Notifications chalu hain", "Badhai ho! ChronoAge ab aapko time par yaad dilata rahega.", CH_UPDATES)
        }
    }
}

/** Fires when an alarm goes off: shows the notification, then books the next one. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val kind = intent.getStringExtra("kind") ?: return
        Notifier.show(context, kind, intent.getStringExtra("name") ?: "", intent.getStringExtra("date") ?: "")
        Notifier.scheduleAll(context)
    }
}

/** Re-arms alarms after reboot, app update, or time / timezone change. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Notifier.scheduleAll(context)
    }
}

/** Handles the "Snooze" buttons on a notification. */
class SnoozeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        NotificationManagerCompat.from(context).cancel(intent.getIntExtra("nid", 0))
        Notifier.snooze(
            context,
            intent.getStringExtra("kind") ?: return,
            intent.getStringExtra("name") ?: "",
            intent.getStringExtra("date") ?: "",
            intent.getIntExtra("mins", 60)
        )
    }
}
