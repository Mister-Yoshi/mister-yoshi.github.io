package nl.hs.indienst

import android.content.ComponentName
import android.content.Context
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import org.json.JSONArray
import org.json.JSONObject

/**
 * Eén logregel: een overstap (pause == 0) of een afgeronde pauze (pause = duur in ms).
 * id en m (wijzigtijd) zijn er voor het gelijk lopen met de telefoon; s/at/off komen van de telefoon (trein, station) en blijven bewaard.
 * w = "w" als de regel op het horloge is gemaakt.
 */
data class LogItem(
    val t: Long,
    val pause: Long = 0L,
    val id: String = "",
    val m: Long = 0L,
    val s: String = "",
    val at: String = "",
    val off: String = "",
    val w: String = "",
)

/** Volgende rit met zijn stand, gezet door de telefoon (HS Net of NS live): k = ok, dl (vertraging d min), x (rijdt niet), nd (geen live data). */
data class Next(val t: Long = 0L, val l: String = "", val to: String = "", val k: String = "", val d: Int = 0, val sp: String = "", val bus: String = "")

/** De dienst, zoals de webapp: S = {on, t, s0, log, p, pt, nr, nm, fn, tr, troff, x, e, c, del}. Log: nieuwste eerst. */
data class Dienst(
    val on: Boolean = false,
    val start: Long = 0L,
    val station: String = "",
    val transfers: Int = 0,
    val pauseStart: Long = 0L,
    val pausedTotal: Long = 0L,
    val log: List<LogItem> = emptyList(),
    val lastSummary: String = "",
    val nr: String = "",
    val nm: String = "",
    val fn: Int = 0,
    val tr: String = "",
    val troff: String = "",
    val x: Long = 0L,
    val e: Long = 0L,
    val c: Map<String, Long> = emptyMap(),
    val del: List<String> = emptyList(),
    val nx: Next? = null,
) {
    fun worked(now: Long): Long {
        if (!on) return 0L
        val p = pausedTotal + if (pauseStart > 0) now - pauseStart else 0L
        return (now - start - p).coerceAtLeast(0L)
    }
}

fun hm(ms: Long): String {
    val m = ms / 60000
    return "%d:%02d".format(m / 60, m % 60)
}

fun hms(ms: Long): String {
    val s = ms / 1000
    return "%d:%02d:%02d".format(s / 3600, (s / 60) % 60, s % 60)
}

private val FIELDS = listOf("on", "t", "nr", "nm", "fn", "s0", "p", "tr", "troff", "x", "e")

fun rid(): String {
    val a = "abcdefghijkmnpqrstuvwxyz23456789"
    return (1..8).map { a[(Math.random() * a.length).toInt()] }.joinToString("")
}

/** Van en naar het formaat van de webapp en de Worker (?hsdsync). */
object DienstJson {
    fun toJson(d: Dienst): JSONObject {
        val arr = JSONArray()
        d.log.sortedBy { it.t }.forEach { e ->
            val o = JSONObject().put("t", e.t).put("i", e.id).put("m", e.m)
            if (e.w.isNotEmpty()) o.put("w", e.w)
            if (e.pause > 0) o.put("pz", e.pause) else {
                if (e.s.isNotEmpty()) o.put("s", e.s)
                if (e.at.isNotEmpty()) o.put("at", e.at)
                if (e.off.isNotEmpty()) o.put("off", e.off)
            }
            arr.put(o)
        }
        val c = JSONObject(); d.c.forEach { (k, v) -> c.put(k, v) }
        val del = JSONArray(); d.del.takeLast(300).forEach { del.put(it) }
        return JSONObject()
            .put("on", d.on).put("t", d.start).put("s0", d.station).put("p", d.pauseStart).put("pt", d.pausedTotal)
            .put("nr", d.nr).put("nm", d.nm).put("fn", d.fn).put("tr", d.tr).put("troff", d.troff).put("x", d.x).put("e", d.e)
            .put("c", c).put("del", del).put("log", arr)
            .put("nx", d.nx?.let { JSONObject().put("t", it.t).put("l", it.l).put("to", it.to).put("k", it.k).put("d", it.d).put("sp", it.sp).put("bus", it.bus) } ?: JSONObject.NULL)
    }

    fun fromJson(o: JSONObject, lastSummary: String = ""): Dienst {
        val arr = o.optJSONArray("log") ?: JSONArray()
        val log = (0 until arr.length()).map {
            val e = arr.getJSONObject(it)
            val t = e.optLong("t")
            LogItem(
                t = t, pause = e.optLong("pz", 0L), id = e.optString("i").ifEmpty { "z" + t.toString(36) }, m = e.optLong("m", t),
                s = e.optString("s"), at = e.optString("at"), off = e.optString("off"), w = e.optString("w"),
            )
        }.sortedByDescending { it.t }
        val cj = o.optJSONObject("c"); val c = mutableMapOf<String, Long>()
        cj?.keys()?.forEach { k -> c[k] = cj.optLong(k) }
        val dj = o.optJSONArray("del"); val del = if (dj == null) emptyList() else (0 until dj.length()).map { dj.optString(it) }
        val on = o.optBoolean("on")
        return Dienst(
            on = on, start = o.optLong("t"), station = o.optString("s0"),
            transfers = log.count { it.pause == 0L }, pauseStart = if (on) o.optLong("p") else 0L,
            pausedTotal = log.sumOf { it.pause }, log = log, lastSummary = lastSummary,
            nr = o.optString("nr"), nm = o.optString("nm"), fn = o.optInt("fn"), tr = o.optString("tr"), troff = o.optString("troff"),
            x = o.optLong("x"), e = o.optLong("e"), c = c, del = del,
            nx = o.optJSONObject("nx")?.let { Next(it.optLong("t"), it.optString("l"), it.optString("to"), it.optString("k"), it.optInt("d"), it.optString("sp"), it.optString("bus")) },
        )
    }
}

class Store(private val ctx: Context) {
    private val prefs = ctx.getSharedPreferences("hsdienst", Context.MODE_PRIVATE)

    fun load(): Dienst {
        val raw = prefs.getString("s", null) ?: return Dienst()
        return try {
            val o = JSONObject(raw)
            if (o.has("c") || o.optJSONArray("log")?.let { it.length() > 0 && it.getJSONObject(0).has("i") } == true) {
                DienstJson.fromJson(o, o.optString("sum"))
            } else {
                /* oude opslag (vóór het koppelen): t, pz en n */
                val arr = o.optJSONArray("log") ?: JSONArray()
                val log = (0 until arr.length()).map {
                    val e = arr.getJSONObject(it); val t = e.getLong("t")
                    LogItem(t, e.optLong("pz", 0L), id = "z" + t.toString(36) + it, m = t, w = "w")
                }
                Dienst(
                    on = o.optBoolean("on"), start = o.optLong("t"), station = o.optString("s0"), transfers = o.optInt("n"),
                    pauseStart = o.optLong("p"), pausedTotal = o.optLong("pt"), log = log, lastSummary = o.optString("sum"),
                )
            }
        } catch (e: Exception) {
            Dienst()
        }
    }

    /** Opslaan. local = eigen actie op het horloge: telt als ‘wacht op de telefoon’ en start het gelijkzetten. */
    fun save(d: Dienst, local: Boolean = true) {
        val o = DienstJson.toJson(d.copy(log = d.log.take(300))).put("sum", d.lastSummary).put("n", d.transfers)
        prefs.edit().putString("s", o.toString()).apply()
        if (local && paired()) { prefs.edit().putInt("pend", pending() + 1).apply(); Sync.kick(ctx) }
        refreshSurfaces()
    }

    /* ---------- koppeling met de telefoon (HS In dienst) ---------- */
    fun token(): String = prefs.getString("tok", "") ?: ""
    fun pid(): String = prefs.getString("pid", "") ?: ""
    fun pname(): String = prefs.getString("pnm", "") ?: ""
    fun paired(): Boolean = token().isNotEmpty()
    fun pair(tok: String, pid: String, nm: String) {
        prefs.edit().putString("tok", tok).putString("pid", pid).putString("pnm", nm).putInt("pend", 0).putLong("ok", 0L).apply()
    }
    fun unpair() { prefs.edit().remove("tok").remove("pid").remove("pnm").putInt("pend", 0).putLong("ok", 0L).apply() }
    fun pending(): Int = prefs.getInt("pend", 0)
    fun lastOk(): Long = prefs.getLong("ok", 0L)
    fun buzzed(): String = prefs.getString("nxv", "") ?: ""
    fun setBuzzed(k: String) { prefs.edit().putString("nxv", k).apply() }
    fun synced(at: Long) { prefs.edit().putInt("pend", 0).putLong("ok", at).apply() }

    fun recentStations(): List<String> =
        (prefs.getString("recent", null) ?: "").split("\n").filter { it.isNotBlank() }

    fun remember(station: String) {
        val list = (listOf(station) + recentStations().filter { it != station }).take(5)
        prefs.edit().putString("recent", list.joinToString("\n")).apply()
    }

    private fun stamp(d: Dienst, vararg f: String, now: Long = System.currentTimeMillis()): Map<String, Long> =
        d.c.toMutableMap().apply { f.forEach { put(it, now) } }

    fun start(station: String, at: Long): Dienst {
        remember(station)
        val now = System.currentTimeMillis()
        val d = Dienst(
            on = true, start = at, station = station, nr = pid(), nm = pname(),
            c = FIELDS.associateWith { now },
        )
        save(d); return d
    }

    fun plus(): Dienst {
        val d = load()
        if (!d.on || d.pauseStart > 0) return d
        val now = System.currentTimeMillis()
        val n = d.copy(transfers = d.transfers + 1, log = listOf(LogItem(now, id = rid(), m = now, w = "w")) + d.log)
        save(n); return n
    }

    fun minus(): Dienst {
        val d = load()
        if (!d.on || d.transfers == 0) return d
        val i = d.log.indexOfFirst { it.pause == 0L }
        if (i < 0) return d
        val gone = d.log[i].id
        val n = d.copy(transfers = d.transfers - 1, log = d.log.filterIndexed { k, _ -> k != i }, del = (d.del + gone).takeLast(300))
        save(n); return n
    }

    fun togglePause(): Dienst {
        val d = load()
        if (!d.on) return d
        val now = System.currentTimeMillis()
        val n = if (d.pauseStart > 0) {
            val dur = (now - d.pauseStart).coerceAtLeast(1L)
            d.copy(pauseStart = 0L, pausedTotal = d.pausedTotal + dur, log = listOf(LogItem(d.pauseStart, dur, id = rid(), m = now, w = "w")) + d.log, c = stamp(d, "p", now = now))
        } else d.copy(pauseStart = now, c = stamp(d, "p", now = now))
        save(n); return n
    }

    /** Uit dienst: x/e houden de afgelopen dienst vast, zodat de telefoon weet welke dienst eindigde. */
    fun stop(summary: String): Dienst {
        val d = load(); val now = System.currentTimeMillis()
        val n = Dienst(lastSummary = summary, x = d.start, e = now, c = stamp(d, "on", "x", "e", "p", now = now), del = d.del, nr = d.nr, nm = d.nm)
        save(n); return n
    }

    fun refreshSurfaces() {
        try {
            TileService.getUpdater(ctx).requestUpdate(DienstTile::class.java)
        } catch (_: Exception) {
        }
        try {
            ComplicationDataSourceUpdateRequester.create(ctx, ComponentName(ctx, DienstComplication::class.java)).requestUpdateAll()
        } catch (_: Exception) {
        }
    }
}
