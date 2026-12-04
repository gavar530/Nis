package com.opensource.agecalculator

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.TimeZone

/**
 * ChronoAge reminders (all text comes from string resources, so it follows the phone language):
 * daily / weekly (with a birthday digest) / monthly updates, birthdays and events with custom lead
 * times (on the day, 1 day, 3 days, 1 week …) and Snooze buttons. Works offline via AlarmManager.
 */
private data class Job(val id: Int, val kind: String, val name: String, val date: String, val at: Long)

object Notifier {
    internal const val PREFS = "chronoage_notify"
    private const val CH_UPDATES = "updates"
    private const val CH_BDAY = "birthdays"
    private const val CH_EVENTS = "events"
    private const val ACTION = "com.opensource.agecalculator.REMINDER"
    private const val DAY = 86_400_000L
    private const val MAX_PEOPLE = 30

    // ---------- public API ----------
    fun createChannels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_UPDATES, ctx.getString(R.string.ch_updates), NotificationManager.IMPORTANCE_DEFAULT))
        nm.createNotificationChannel(NotificationChannel(CH_BDAY, ctx.getString(R.string.ch_birthdays), NotificationManager.IMPORTANCE_HIGH))
        nm.createNotificationChannel(NotificationChannel(CH_EVENTS, ctx.getString(R.string.ch_events), NotificationManager.IMPORTANCE_HIGH))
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
        val ids = HashSet<String>()
        for (j in buildJobs(config(ctx))) {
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
        val (title, text, channel) = compose(ctx, kind, name, date)
        val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val content = open?.let { PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
        val nid = (kind + name + date).hashCode()
        val b = NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_notify)
            .setColor(0xFF9333EA.toInt())
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(content)
            .setAutoCancel(true)
            .setPriority(if (channel == CH_UPDATES) NotificationCompat.PRIORITY_DEFAULT else NotificationCompat.PRIORITY_HIGH)
        if (kind != "test") {
            b.addAction(0, ctx.getString(R.string.snooze_1h), snoozePi(ctx, kind, name, date, 60, nid))
            b.addAction(0, ctx.getString(R.string.snooze_day), snoozePi(ctx, kind, name, date, 1440, nid))
        }
        try { NotificationManagerCompat.from(ctx).notify(nid, b.build()) } catch (e: SecurityException) { }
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
    private fun config(ctx: Context): JSONObject = try {
        JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("config", "{}") ?: "{}")
    } catch (e: Exception) { JSONObject() }

    private fun pending(ctx: Context, id: Int, kind: String, name: String, date: String, create: Boolean): PendingIntent? {
        val i = Intent(ctx, ReminderReceiver::class.java).setAction(ACTION)
            .setData(Uri.parse("chronoage://reminder/$id"))
            .putExtra("kind", kind).putExtra("name", name).putExtra("date", date)
        val flags = (if (create) PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_NO_CREATE) or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(ctx, id, i, flags)
    }

    private fun leadsOf(cfg: JSONObject): List<Int> {
        val a = cfg.optJSONArray("lead") ?: return listOf(0, 1)
        val l = (0 until a.length()).map { a.optInt(it, 0).coerceIn(0, 30) }.distinct().sorted().take(5)
        return if (l.isEmpty()) listOf(0) else l
    }

    private fun buildJobs(cfg: JSONObject): List<Job> {
        val out = ArrayList<Job>()
        val tp = cfg.optString("time", "09:00").split(":")
        val h = tp.getOrNull(0)?.toIntOrNull() ?: 9
        val m = tp.getOrNull(1)?.toIntOrNull() ?: 0
        val dob = cfg.optString("dob", "")
        val now = System.currentTimeMillis()
        val leads = leadsOf(cfg)

        if (cfg.optBoolean("daily")) out.add(Job(1, "daily", "", dob, nextDaily(h, m)))
        if (cfg.optBoolean("weekly")) out.add(Job(2, "weekly", "", dob, nextWeekly(cfg.optInt("wday", 2), h, m)))
        if (cfg.optBoolean("monthly")) out.add(Job(3, "monthly", "", dob, nextMonthly(cfg.optInt("mday", 1), h, m)))

        if (cfg.optBoolean("bday")) {
            val people = ArrayList<Pair<String, String>>()
            if (parse(dob) != null) people.add("" to dob)
            val arr = cfg.optJSONArray("profiles")
            if (arr != null) for (i in 0 until minOf(arr.length(), MAX_PEOPLE)) {
                val p = arr.optJSONObject(i) ?: continue
                people.add(p.optString("name") to p.optString("dob"))
            }
            people.forEachIndexed { i, (name, d) ->
                val c = parse(d) ?: return@forEachIndexed
                leads.forEachIndexed { k, lead ->
                    out.add(Job(100 + i * 10 + k, if (lead == 0) "bday" else "bday:$lead", name, d, nextBday(c, h, m, lead)))
                }
            }
        }

        val evs = cfg.optJSONArray("events")
        if (evs != null) for (i in 0 until minOf(evs.length(), MAX_PEOPLE)) {
            val ev = evs.optJSONObject(i) ?: continue
            val ec = parse(ev.optString("date")) ?: continue
            val name = ev.optString("name", "Event")
            leads.forEachIndexed { k, lead ->
                at(ec, h, m, lead).takeIf { it > now }?.let { out.add(Job(500 + i * 10 + k, if (lead == 0) "event" else "event:$lead", name, "", it)) }
            }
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

    // ---------- date helpers (Calendar only) ----------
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
    /** "Maa in 3 d, Rahul today" for birthdays in the next 7 days, or null if none. */
    private fun digest(ctx: Context, now: Calendar): Triple<String, String, String>? {
        val cfg = config(ctx)
        val items = ArrayList<Pair<String, Int>>()
        parse(cfg.optString("dob"))?.let { d -> val x = nextBdayDays(d, now); if (x in 0..7) items.add(ctx.getString(R.string.notif_you) to x) }
        cfg.optJSONArray("profiles")?.let { a ->
            for (i in 0 until minOf(a.length(), MAX_PEOPLE)) {
                val p = a.optJSONObject(i) ?: continue
                val d = parse(p.optString("dob")) ?: continue
                val x = nextBdayDays(d, now)
                if (x in 0..7) items.add(p.optString("name") to x)
            }
        }
        if (items.isEmpty()) return null
        items.sortBy { it.second }
        val body = items.joinToString(", ") { (nm, x) ->
            if (x == 0) ctx.getString(R.string.notif_digest_today, nm) else ctx.getString(R.string.notif_digest_item, nm, x)
        }
        return Triple(ctx.getString(R.string.notif_digest_title), body, CH_BDAY)
    }

    private fun compose(ctx: Context, kind: String, name: String, date: String): Triple<String, String, String> {
        val now = GregorianCalendar()
        val dob = parse(date)
        val base = kind.substringBefore(':')
        val n = kind.substringAfter(':', "0").toIntOrNull() ?: 0
        val generic = Triple(ctx.getString(R.string.notif_generic_title), ctx.getString(R.string.notif_generic), CH_UPDATES)
        return when (base) {
            "daily" -> {
                val b = dob ?: return generic
                val (y, mo, d) = ageOf(b, now)
                val days = daysBetween(b, now)
                val text = when (now.get(Calendar.DAY_OF_YEAR) % 4) {
                    0 -> ctx.getString(R.string.notif_daily_0, y, mo, d)
                    1 -> ctx.getString(R.string.notif_daily_1, "%,d".format(days))
                    2 -> ctx.getString(R.string.notif_daily_2, days * 1440L * 72 / 1_000_000)
                    else -> ctx.getString(R.string.notif_daily_3, nextBdayDays(b, now))
                }
                Triple(ctx.getString(R.string.notif_daily_title), text, CH_UPDATES)
            }
            "weekly" -> {
                digest(ctx, now)?.let { return it }
                val b = dob ?: return generic
                Triple(ctx.getString(R.string.notif_weekly_title), ctx.getString(R.string.notif_weekly, daysBetween(b, now) / 7, nextBdayDays(b, now)), CH_UPDATES)
            }
            "monthly" -> {
                val b = dob ?: return generic
                val (y, mo, _) = ageOf(b, now)
                Triple(ctx.getString(R.string.notif_monthly_title), ctx.getString(R.string.notif_monthly, y * 12 + mo), CH_UPDATES)
            }
            "bday" -> {
                val b = dob ?: return Triple(ctx.getString(R.string.notif_bday_title_me), "", CH_BDAY)
                val target = (now.clone() as Calendar).apply { add(Calendar.DAY_OF_MONTH, n) }
                val y = target.get(Calendar.YEAR) - b.get(Calendar.YEAR)
                when {
                    n == 0 && name.isEmpty() -> Triple(ctx.getString(R.string.notif_bday_title_me), ctx.getString(R.string.notif_bday_me, y), CH_BDAY)
                    n == 0 -> Triple(ctx.getString(R.string.notif_bday_title, name), ctx.getString(R.string.notif_bday, name, y), CH_BDAY)
                    name.isEmpty() -> Triple(ctx.getString(R.string.notif_bday_soon_title_me, n), ctx.getString(R.string.notif_bday_soon_me, n), CH_BDAY)
                    else -> Triple(ctx.getString(R.string.notif_bday_soon_title, n, name), ctx.getString(R.string.notif_bday_soon, name, n), CH_BDAY)
                }
            }
            "event" -> Triple("⏳ $name", if (n == 0) ctx.getString(R.string.notif_event_today) else ctx.getString(R.string.notif_event_soon, n), CH_EVENTS)
            else -> Triple(ctx.getString(R.string.notif_test_title), ctx.getString(R.string.notif_test), CH_UPDATES)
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
