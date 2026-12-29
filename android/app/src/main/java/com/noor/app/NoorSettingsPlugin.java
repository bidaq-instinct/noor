package com.noor.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Opens the phone screens this app cannot change by itself.
 *
 * Whether an app may post a notification is the phone's switch, not the app's.
 * The app asks once; after that the request either shows a dialog or comes back
 * refused at once - a final "no", or a MIUI/HyperOS notification switch for this
 * app that is off while the Android permission itself is granted. In both cases
 * the app cannot ask again and nothing it does in its own settings can turn the
 * notifications on: only the system screen can. Without this bridge the switch
 * had nowhere to send the person, which is the whole reason it looked dead.
 */
@CapacitorPlugin(name = "NoorSettings")
public class NoorSettingsPlugin extends Plugin {

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        String pkg = getContext().getPackageName();
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            // Android 7 has no per-app notification screen; the app's own page is the closest
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + pkg));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            JSObject result = new JSObject();
            result.put("ok", true);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("could not open the notification settings", e);
        }
    }
}
