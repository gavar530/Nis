package com.opensource.agecalculator

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.GregorianCalendar

/** Home-screen widget: days to next birthday + exact age. Uses the DOB saved by the app. */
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
            val dob = Notifier.parse(cfg.optString("dob", ""))
            if (dob == null) {
                v.setTextViewText(R.id.w_title, ctx.getString(R.string.widget_set))
                v.setTextViewText(R.id.w_big, "🎂")
                v.setTextViewText(R.id.w_sub, ctx.getString(R.string.app_name))
            } else {
                val now = GregorianCalendar()
                val (y, m, d) = Notifier.ageOf(dob, now)
                val left = Notifier.nextBdayDays(dob, now)
                v.setTextViewText(R.id.w_title, ctx.getString(R.string.widget_next))
                v.setTextViewText(R.id.w_big, if (left == 0) "🎉" else left.toString())
                v.setTextViewText(R.id.w_sub, ctx.getString(R.string.widget_sub, y, m, d))
            }
            ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let {
                v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            }
            return v
        }
    }
}
