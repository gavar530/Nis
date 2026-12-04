package com.opensource.agecalculator

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.GregorianCalendar

/** Home-screen widget: days to the nearest birthday (yours or a saved person) + your exact age. */
class AgeWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, build(context)) }
    }

    companion object {
        fun refresh(ctx: Context) {
            val m = AppWidgetManager.getInstance(ctx)
            m.getAppWidgetIds(ComponentName(ctx, AgeWidget::class.java)).forEach { m.updateAppWidget(it, build(ctx)) }
        }

        private fun build(ctx: Context): RemoteViews {
            val v = RemoteViews(ctx.packageName, R.layout.widget_age)
            val cfg = try {
                JSONObject(ctx.getSharedPreferences(Notifier.PREFS, Context.MODE_PRIVATE).getString("config", "{}") ?: "{}")
            } catch (e: Exception) { JSONObject() }
            val now = GregorianCalendar()
            val own = Notifier.parse(cfg.optString("dob", ""))

            // (name or null for "you", days left)
            val all = ArrayList<Pair<String?, Int>>()
            own?.let { all.add(null to Notifier.nextBdayDays(it, now)) }
            cfg.optJSONArray("profiles")?.let { a ->
                for (i in 0 until minOf(a.length(), 30)) {
                    val p = a.optJSONObject(i) ?: continue
                    val d = Notifier.parse(p.optString("dob")) ?: continue
                    all.add(p.optString("name") to Notifier.nextBdayDays(d, now))
                }
            }
            val best = all.minByOrNull { it.second }
            if (best == null) {
                v.setTextViewText(R.id.w_title, ctx.getString(R.string.widget_set))
                v.setTextViewText(R.id.w_big, "🎂")
                v.setTextViewText(R.id.w_sub, ctx.getString(R.string.app_name))
            } else {
                v.setTextViewText(R.id.w_title, best.first?.let { ctx.getString(R.string.widget_whose, it) } ?: ctx.getString(R.string.widget_next))
                v.setTextViewText(R.id.w_big, if (best.second == 0) "🎉" else best.second.toString())
                val sub = if (best.first == null && own != null) {
                    val (y, m, d) = Notifier.ageOf(own, now)
                    ctx.getString(R.string.widget_sub, y, m, d)
                } else ctx.getString(R.string.widget_days)
                v.setTextViewText(R.id.w_sub, sub)
            }
            ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let {
                v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            }
            return v
        }
    }
}
