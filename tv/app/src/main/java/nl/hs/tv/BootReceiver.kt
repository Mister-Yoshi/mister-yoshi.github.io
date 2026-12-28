package nl.hs.tv

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Tv aangezet: met "Automatisch starten" aan opent het laatste bord.
 * Android TV laat een app alleen vanuit de achtergrond starten met de toestemming "Over andere apps tekenen";
 * die geef je één keer met adb: adb shell appops set nl.hs.tv SYSTEM_ALERT_WINDOW allow
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        if (!MainActivity.prefs(ctx).getBoolean("auto", false)) return
        try {
            ctx.startActivity(Intent(ctx, MainActivity::class.java).putExtra("boot", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Exception) {
        }
    }
}
