package nl.hs.chipkaart

import android.content.Context
import org.json.JSONArray

/** Uitlezingen blijven alleen op de telefoon (laatste 200). */
class Store(ctx: Context) {
    private val sp = ctx.getSharedPreferences("hschip", Context.MODE_PRIVATE)

    fun all(): List<Scan> = try {
        val a = JSONArray(sp.getString("scans", "[]"))
        (0 until a.length()).map { Scan.fromJson(a.getJSONObject(it)) }
    } catch (_: Exception) { emptyList() }

    private fun save(l: List<Scan>) {
        val a = JSONArray(); l.take(200).forEach { a.put(it.toJson()) }
        sp.edit().putString("scans", a.toString()).apply()
    }

    fun add(s: Scan): List<Scan> { val l = listOf(s) + all(); save(l); return l }
    fun remove(t: Long): List<Scan> { val l = all().filter { it.t != t }; save(l); return l }
    fun clear(): List<Scan> { save(emptyList()); return emptyList() }

    var fr: Boolean
        get() = sp.getBoolean("fr", false)
        set(v) { sp.edit().putBoolean("fr", v).apply() }
}
