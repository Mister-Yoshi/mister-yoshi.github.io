package nl.hs.chipkaart

import android.nfc.Tag
import android.nfc.tech.IsoDep
import android.nfc.tech.MifareClassic
import android.nfc.tech.MifareUltralight
import android.nfc.tech.NfcA
import org.json.JSONArray
import org.json.JSONObject

/** Eén uitlezing van een kaart. pages: 4 bytes per pagina als hex, null = niet leesbaar (beveiligd). */
data class Scan(
    val t: Long,
    val uid: String,
    val kind: String,
    val pages: List<String?>,
    val counters: List<Int>,
    val sig: String?,
    val version: String?,
    val tech: List<String>,
    val atqa: String,
    val sak: Int,
    val size: Int = 0,
) {
    fun toJson(): JSONObject = JSONObject().apply {
        put("t", t); put("uid", uid); put("kind", kind)
        put("pages", JSONArray().apply { pages.forEach { put(it ?: JSONObject.NULL) } })
        put("counters", JSONArray(counters)); put("sig", sig ?: JSONObject.NULL); put("version", version ?: JSONObject.NULL)
        put("tech", JSONArray(tech)); put("atqa", atqa); put("sak", sak); put("size", size)
    }

    companion object {
        fun fromJson(o: JSONObject): Scan {
            val p = o.optJSONArray("pages") ?: JSONArray()
            val c = o.optJSONArray("counters") ?: JSONArray()
            val te = o.optJSONArray("tech") ?: JSONArray()
            return Scan(
                t = o.optLong("t"), uid = o.optString("uid"), kind = o.optString("kind"),
                pages = (0 until p.length()).map { if (p.isNull(it)) null else p.optString(it) },
                counters = (0 until c.length()).map { c.optInt(it) },
                sig = if (o.isNull("sig")) null else o.optString("sig", "").ifEmpty { null },
                version = if (o.isNull("version")) null else o.optString("version", "").ifEmpty { null },
                tech = (0 until te.length()).map { te.optString(it) },
                atqa = o.optString("atqa"), sak = o.optInt("sak"), size = o.optInt("size"),
            )
        }
    }
}

fun ByteArray.hex(): String = joinToString("") { "%02X".format(it.toInt() and 0xFF) }
fun String.unhex(): ByteArray = ByteArray(length / 2) { substring(it * 2, it * 2 + 2).toInt(16).toByte() }

object Reader {

    fun read(tag: Tag): Scan {
        val uid = tag.id?.hex() ?: ""
        val tech = tag.techList.map { it.substringAfterLast('.') }
        var atqa = ""
        var sak = 0
        NfcA.get(tag)?.let { atqa = it.atqa.hex(); sak = it.sak.toInt() }
        val now = System.currentTimeMillis()

        MifareUltralight.get(tag)?.let { return readUl(tag, it, uid, tech, atqa, sak, now) }
        MifareClassic.get(tag)?.let {
            return Scan(now, uid, if (it.size >= 4096) "CLASSIC4K" else "CLASSIC1K", emptyList(), emptyList(), null, null, tech, atqa, sak, it.size)
        }
        if (IsoDep.get(tag) != null) return Scan(now, uid, "EMV", emptyList(), emptyList(), null, null, tech, atqa, sak)
        return Scan(now, uid, "OTHER", emptyList(), emptyList(), null, null, tech, atqa, sak)
    }

    /** Na een NAK gaat een Ultralight in rust; opnieuw verbinden maakt hem weer wakker. */
    private fun reconnect(mu: MifareUltralight) {
        try { mu.close() } catch (_: Exception) {}
        try { mu.connect(); mu.timeout = 600 } catch (_: Exception) {}
    }

    private fun tx(mu: MifareUltralight, vararg cmd: Int): ByteArray? = try {
        val r = mu.transceive(ByteArray(cmd.size) { cmd[it].toByte() })
        if (r == null || r.size <= 1) { reconnect(mu); null } else r
    } catch (_: Exception) { reconnect(mu); null }

    private fun readUl(tag: Tag, mu: MifareUltralight, uid: String, tech: List<String>, atqa: String, sak: Int, now: Long): Scan {
        mu.connect()
        mu.timeout = 600
        try {
            // 1) Soort chip: GET_VERSION werkt op Ultralight EV1 en NTAG, niet op de oude Ultralight / Ultralight C
            val ver = tx(mu, 0x60)?.takeIf { it.size >= 8 }
            var kind = "UL"
            var max = 16
            if (ver != null) {
                val type = ver[2].toInt() and 0xFF
                val storage = ver[6].toInt() and 0xFF
                if (type == 0x03) {
                    when (storage) {
                        0x0B -> { kind = "UL11"; max = 20 }
                        0x0E -> { kind = "UL21"; max = 41 }
                        else -> { kind = "ULEV1"; max = 20 }
                    }
                } else if (type == 0x04) {
                    kind = "NTAG"
                    max = when (storage) { 0x0F -> 45; 0x11 -> 135; 0x13 -> 231; else -> 45 }
                } else { kind = "ULX"; max = 16 }
            } else if (mu.type == MifareUltralight.TYPE_ULTRALIGHT_C) {
                kind = "ULC"; max = 44 // pagina 44-47 = sleutel, nooit leesbaar
            }

            // 2) Alle pagina's lezen (READ geeft 4 pagina's tegelijk)
            val pages = MutableList<String?>(max) { null }
            var p = 0
            var fails = 0
            while (p < max) {
                val r = try { mu.readPages(p) } catch (_: Exception) { null }
                if (r != null && r.size >= 16) {
                    for (i in 0 until 4) if (p + i < max) pages[p + i] = r.copyOfRange(i * 4, i * 4 + 4).hex()
                    p += 4; fails = 0
                } else {
                    reconnect(mu)
                    // per pagina proberen, tot het beveiligde deel begint
                    val single = tx(mu, 0x30, p)
                    if (single != null && single.size >= 4) { pages[p] = single.copyOfRange(0, 4).hex(); fails = 0 }
                    else if (++fails >= 2) break
                    p += 1
                }
            }

            // 3) Tellers en handtekening
            val counters = mutableListOf<Int>()
            var sig: String? = null
            if (kind == "UL11" || kind == "UL21" || kind == "ULEV1") {
                for (i in 0..2) tx(mu, 0x39, i)?.takeIf { it.size >= 3 }?.let {
                    counters.add((it[0].toInt() and 0xFF) or ((it[1].toInt() and 0xFF) shl 8) or ((it[2].toInt() and 0xFF) shl 16))
                }
            } else if (kind == "NTAG") {
                tx(mu, 0x39, 2)?.takeIf { it.size >= 3 }?.let {
                    counters.add((it[0].toInt() and 0xFF) or ((it[1].toInt() and 0xFF) shl 8) or ((it[2].toInt() and 0xFF) shl 16))
                }
            } else if (kind == "ULC") {
                pages.getOrNull(41)?.unhex()?.let { counters.add((it[0].toInt() and 0xFF) or ((it[1].toInt() and 0xFF) shl 8)) }
            }
            if (ver != null) sig = tx(mu, 0x3C, 0x00)?.takeIf { it.size >= 32 }?.copyOfRange(0, 32)?.hex()

            return Scan(now, uid, kind, pages, counters, sig, ver?.hex(), tech, atqa, sak, max * 4)
        } finally {
            try { mu.close() } catch (_: Exception) {}
        }
    }
}
