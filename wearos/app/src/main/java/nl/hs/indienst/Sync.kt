package nl.hs.indienst

import android.content.Context
import android.os.Build
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Gelijk lopen met HS In dienst op de telefoon, via de Worker (?hsdsync).
 * Het horloge stuurt zijn stand; de Worker voegt samen met die van de telefoon en geeft de gezamenlijke stand terug.
 * Zonder verbinding blijven de acties op het horloge staan (pending) en gaan ze bij de volgende keer mee.
 */
object Sync {
    private const val API = "https://hs-trein.mitchell-middelbosch.workers.dev/?hsdsync=1"

    enum class Res { OK, NONET, UNPAIRED, SKIP }

    private fun post(body: JSONObject): Pair<Int, JSONObject?> {
        val c = URL(API).openConnection() as HttpURLConnection
        return try {
            c.requestMethod = "POST"; c.connectTimeout = 8000; c.readTimeout = 10000; c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            val txt = (if (code < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            code to (try { JSONObject(txt) } catch (_: Exception) { null })
        } finally { c.disconnect() }
    }

    /** Code van de telefoon inruilen voor een eigen login. Geeft null bij succes, anders "code", "slot" of "net". */
    fun pair(ctx: Context, code: String): String? = try {
        val (st, j) = post(JSONObject().put("op", "koppel").put("code", code).put("nm", Build.MODEL ?: "Horloge"))
        if (st == 200 && j != null && j.optBoolean("ok") && j.optString("token").isNotEmpty()) {
            val s = Store(ctx); s.pair(j.getString("token"), j.optString("pid"), j.optString("nm"))
            /* de telefoon zet zijn dienst pas klaar zodra hij de koppeling ziet (binnen een paar seconden): daarom nog twee keer kijken */
            val app = ctx.applicationContext
            Thread { run(app); Thread.sleep(5000); run(app); Thread.sleep(10000); run(app) }.start(); null
        } else if (st == 429) "slot" else "code"
    } catch (_: Exception) { "net" }

    /** Horloge zelf ontkoppelen (ook als de Worker niet bereikbaar is: dan alleen hier). */
    fun unpair(ctx: Context) {
        val s = Store(ctx); val tok = s.token(); s.unpair(); s.refreshSurfaces()
        if (tok.isNotEmpty()) Thread { try { post(JSONObject().put("op", "los").put("token", tok)) } catch (_: Exception) {} }.start()
    }

    private fun buzz(ctx: Context) {
        try {
            val v = if (android.os.Build.VERSION.SDK_INT >= 31) (ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as android.os.VibratorManager).defaultVibrator
            else @Suppress("DEPRECATION") (ctx.getSystemService(Context.VIBRATOR_SERVICE) as android.os.Vibrator)
            v.vibrate(android.os.VibrationEffect.createWaveform(longArrayOf(0, 220, 120, 220), -1))
        } catch (_: Exception) {}
    }

    fun kick(ctx: Context) { val app = ctx.applicationContext; Thread { run(app) }.start() }

    @Synchronized
    fun run(ctx: Context): Res {
        val s = Store(ctx)
        if (!s.paired()) return Res.SKIP
        val local = s.load(); val p0 = s.pending()
        return try {
            val (st, j) = post(JSONObject().put("op", "put").put("token", s.token()).put("S", DienstJson.toJson(local)))
            if (st == 401) { s.unpair(); s.refreshSurfaces(); return Res.UNPAIRED }
            val mj = j?.optJSONObject("S")
            if (st != 200 || j == null || !j.optBoolean("ok") || mj == null) return Res.NONET
            /* intussen op het horloge getikt? Dan niet overschrijven: meteen nog een keer */
            if (s.pending() != p0) { kick(ctx); return Res.OK }
            val cur = s.load()
            var merged = DienstJson.fromJson(mj, cur.lastSummary)
            val endedHere = cur.on && !merged.on && merged.x == cur.start && cur.start > 0
            val endedElsewhere = !cur.on && !merged.on && merged.x > 0 && merged.x != cur.x
            if (endedHere || endedElsewhere) {
                val worked = (merged.e - merged.x - merged.pausedTotal).coerceAtLeast(0L)
                merged = merged.copy(lastSummary = ctx.getString(R.string.summary, merged.transfers, hm(worked)))
            }
            /* uit dienst: het logboek van de afgelopen dienst hoeft hier niet te blijven */
            if (!merged.on) merged = merged.copy(log = emptyList(), transfers = 0, pausedTotal = 0L, pauseStart = 0L)
            s.save(merged, local = false); s.synced(System.currentTimeMillis())
            /* volgende rit rijdt niet: één keer trillen (per rit) */
            val nx = merged.nx
            if (merged.on && nx != null && nx.k == "x" && nx.t > System.currentTimeMillis() - 60_000L && s.buzzed() != "${nx.t}:${nx.l}") { s.setBuzzed("${nx.t}:${nx.l}"); buzz(ctx) }
            Res.OK
        } catch (_: Exception) { Res.NONET }
    }
}
