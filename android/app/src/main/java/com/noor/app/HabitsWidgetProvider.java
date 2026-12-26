package com.noor.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The home-screen habit widget: today's golden day, the streak and the first few
 * habits with their marks.
 *
 * Everything it draws is computed by the web layer from the habit log and handed
 * over as JSON by NoorWidgetPlugin, exactly like the prayer widget. The widget
 * never reads the network and never writes app data: it is a mirror, and a tap
 * opens the app on the habits screen where the marks are actually made.
 */
public class HabitsWidgetProvider extends AppWidgetProvider {

    public static final String PREFS = "noor_widget";
    public static final String KEY_HABITS = "habits";
    public static final String KEY_HABITS_AT = "habitsAt";

    /** How many habit rows the layout has. */
    static final int ROWS = 5;

    private static final int[] ROW_NAME_IDS = {
        R.id.habit_row_1_name,
        R.id.habit_row_2_name,
        R.id.habit_row_3_name,
        R.id.habit_row_4_name,
        R.id.habit_row_5_name,
    };

    private static final int[] ROW_MARK_IDS = {
        R.id.habit_row_1_mark,
        R.id.habit_row_2_mark,
        R.id.habit_row_3_mark,
        R.id.habit_row_4_mark,
        R.id.habit_row_5_mark,
    };

    private static final int[] ROW_IDS = {
        R.id.habit_row_1,
        R.id.habit_row_2,
        R.id.habit_row_3,
        R.id.habit_row_4,
        R.id.habit_row_5,
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        renderAll(context);
    }

    @Override
    public void onEnabled(Context context) {
        renderAll(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_DATE_CHANGED.equals(action)) {
            renderAll(context);
        }
    }

    /** Redraws every widget instance from the last payload the app handed over. */
    public static void renderAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, HabitsWidgetProvider.class));
        if (ids.length == 0) return;
        String raw = context
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_HABITS, null);
        for (int id : ids) {
            manager.updateAppWidget(id, buildViews(context, raw));
        }
    }

    private static RemoteViews buildViews(Context context, String raw) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.noor_habits_widget);
        JSONObject payload = null;
        if (raw != null) {
            try {
                payload = new JSONObject(raw);
            } catch (Exception ignored) {
                payload = null;
            }
        }
        if (payload == null) {
            views.setTextViewText(R.id.habits_title, "اليوم الذهبي");
            views.setTextViewText(R.id.habits_progress, "افتح نور لتحديث عاداتك");
            views.setTextViewText(R.id.habits_streak, "");
            for (int i = 0; i < ROWS; i++) {
                views.setViewVisibility(ROW_IDS[i], View.GONE);
            }
        } else {
            boolean golden = payload.optBoolean("golden", false);
            int done = payload.optInt("done", 0);
            int total = payload.optInt("total", 1);
            int streak = payload.optInt("streak", 0);
            views.setTextViewText(R.id.habits_title, golden ? "✨ يوم ذهبي" : "اليوم الذهبي");
            views.setTextViewText(R.id.habits_progress, digits(done) + " من " + digits(total));
            views.setTextViewText(R.id.habits_streak, streak > 0 ? "سلسلة " + digits(streak) + " يوم" : "");
            JSONArray items = payload.optJSONArray("items");
            for (int i = 0; i < ROWS; i++) {
                JSONObject item = items != null ? items.optJSONObject(i) : null;
                if (item == null) {
                    views.setViewVisibility(ROW_IDS[i], View.GONE);
                    continue;
                }
                views.setViewVisibility(ROW_IDS[i], View.VISIBLE);
                views.setTextViewText(ROW_NAME_IDS[i], item.optString("n", ""));
                views.setTextViewText(ROW_MARK_IDS[i], item.optBoolean("d", false) ? "✓" : "○");
                views.setTextColor(ROW_MARK_IDS[i], item.optBoolean("d", false) ? 0xFFE9C46A : 0xFF6B7B78);
            }
        }
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pending = PendingIntent.getActivity(context, 0, launch, flags);
            views.setOnClickPendingIntent(R.id.habits_root, pending);
        }
        return views;
    }

    private static final String[] ARABIC_DIGITS = { "٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩" };

    /** Arabic-Indic digits, the way the app prints numbers everywhere else. */
    private static String digits(int value) {
        StringBuilder out = new StringBuilder();
        for (char c : String.valueOf(value).toCharArray()) {
            if (c >= '0' && c <= '9') out.append(ARABIC_DIGITS[c - '0']);
            else out.append(c);
        }
        return out.toString();
    }
}
