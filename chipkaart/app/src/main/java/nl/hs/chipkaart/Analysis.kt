package nl.hs.chipkaart

/** Eén regel uitleg in twee talen. ok: true = goed, false = afwijkend, null = neutraal */
data class Fact(val nl: String, val fr: String, val value: String, val ok: Boolean? = null)

object Analysis {

    fun kindName(k: String): Pair<String, String> = when (k) {
        "UL" -> "MIFARE Ultralight" to "MIFARE Ultralight"
        "ULC" -> "MIFARE Ultralight C" to "MIFARE Ultralight C"
        "UL11", "UL21", "ULEV1" -> "MIFARE Ultralight EV1" to "MIFARE Ultralight EV1"
        "ULX" -> "MIFARE Ultralight (onbekende variant)" to "MIFARE Ultralight (variante inconnue)"
        "NTAG" -> "NTAG21x-sticker" to "Étiquette NTAG21x"
        "CLASSIC1K" -> "MIFARE Classic 1K" to "MIFARE Classic 1K"
        "CLASSIC4K" -> "MIFARE Classic 4K" to "MIFARE Classic 4K"
        "EMV" -> "Bankpas, OV-pas of telefoon" to "Carte bancaire, OV-pas ou téléphone"
        else -> "Onbekende kaart" to "Carte inconnue"
    }

    /** Wat is dit voor kaart, in gewone taal */
    fun verdict(k: String): Pair<String, String> = when (k) {
        "UL", "ULC", "UL11", "UL21", "ULEV1", "ULX" ->
            "Waarschijnlijk een wegwerp-chipkaart of papieren kaartje met chip. De inhoud is leesbaar, maar de indeling is niet openbaar: hieronder staan de ruwe gegevens." to
                "Probablement une carte à puce jetable ou un billet papier à puce. Le contenu est lisible, mais sa structure n’est pas publique : voici les données brutes."
        "NTAG" -> "Dit is een gewone NFC-sticker of -tag, geen OV-kaart." to "C’est une étiquette NFC ordinaire, pas un titre de transport."
        "CLASSIC1K", "CLASSIC4K" ->
            "Waarschijnlijk een gewone (herbruikbare) OV-chipkaart. Die is versleuteld: alleen het chipnummer is te lezen." to
                "Probablement une OV-chipkaart ordinaire (réutilisable). Elle est chiffrée : seul le numéro de puce est lisible."
        "EMV" -> "Een bankpas, OV-pas of betalende telefoon. Die geeft geen reisgegevens prijs." to
            "Une carte bancaire, une OV-pas ou un téléphone. Aucune donnée de voyage n’est accessible."
        else -> "Deze kaart herkent de app niet." to "L’application ne reconnaît pas cette carte."
    }

    private fun b(h: String?, i: Int): Int? = h?.takeIf { it.length >= (i + 1) * 2 }?.substring(i * 2, i * 2 + 2)?.toInt(16)

    fun facts(s: Scan): List<Fact> {
        val f = mutableListOf<Fact>()
        val kn = kindName(s.kind)
        f += Fact("Chip", "Puce", kn.first)
        f += Fact("Chipnummer (UID)", "Numéro de puce (UID)", s.uid.chunked(2).joinToString(" "))
        if (s.uid.length >= 2) {
            val m = s.uid.substring(0, 2)
            f += Fact("Fabrikant", "Fabricant", if (m == "04") "NXP" else "0x$m")
        }
        f += Fact("ATQA / SAK", "ATQA / SAK", s.atqa + " / " + "%02X".format(s.sak))
        if (s.pages.isEmpty()) return f

        val p0 = s.pages.getOrNull(0); val p1 = s.pages.getOrNull(1); val p2 = s.pages.getOrNull(2); val p3 = s.pages.getOrNull(3)
        // Controlebytes van het chipnummer
        val u = s.uid
        if (u.length == 14 && p0 != null && p2 != null) {
            val ub = u.unhex().map { it.toInt() and 0xFF }
            val bcc0 = 0x88 xor ub[0] xor ub[1] xor ub[2]
            val bcc1 = ub[3] xor ub[4] xor ub[5] xor ub[6]
            val ok = bcc0 == b(p0, 3) && bcc1 == b(p2, 0)
            f += Fact("Controle chipnummer", "Contrôle du numéro", if (ok) "OK" else "afwijkend / incorrect", ok)
        }
        // Vergrendelde pagina's (statische lock bits, pagina 2 byte 2-3)
        val l0 = b(p2, 2); val l1 = b(p2, 3)
        if (l0 != null && l1 != null) {
            val locked = mutableListOf<Int>()
            for (bit in 3..7) if (l0 and (1 shl bit) != 0) locked += bit
            for (bit in 0..7) if (l1 and (1 shl bit) != 0) locked += 8 + bit
            f += Fact("Vergrendelde pagina’s", "Pages verrouillées",
                if (locked.isEmpty()) "geen / aucune" else locked.joinToString(", "))
        }
        // OTP (pagina 3): bits die eenmaal gezet nooit meer terug kunnen
        if (p3 != null) {
            val bits = p3.unhex().joinToString("") { (it.toInt() and 0xFF).toString(2).padStart(8, '0') }
            f += Fact("OTP-bits (pagina 3)", "Bits OTP (page 3)", "${bits.count { it == '1' }}/32 · " + bits.chunked(8).joinToString(" "))
        }
        // Gebruikte en beveiligde pagina's
        val data = s.pages.drop(4)
        val used = data.count { it != null && it != "00000000" }
        val prot = s.pages.count { it == null }
        f += Fact("Gevulde datapagina’s", "Pages de données remplies", "$used / ${data.size}")
        if (prot > 0) f += Fact("Beveiligde pagina’s (niet leesbaar)", "Pages protégées (illisibles)", "$prot", false)

        when (s.kind) {
            "ULC" -> {
                b(s.pages.getOrNull(42), 0)?.let { a ->
                    f += Fact("Wachtwoord vanaf pagina (AUTH0)", "Mot de passe dès la page (AUTH0)", if (a >= 0x30) "uit / désactivé" else "$a")
                }
                b(s.pages.getOrNull(43), 0)?.let { a ->
                    f += Fact("Beveiliging (AUTH1)", "Protection (AUTH1)", if (a and 1 == 1) "alleen schrijven / écriture seule" else "lezen en schrijven / lecture et écriture")
                }
            }
            "UL11", "UL21" -> {
                val c0 = if (s.kind == "UL11") 0x10 else 0x25
                b(s.pages.getOrNull(c0), 3)?.let { a -> f += Fact("Wachtwoord vanaf pagina (AUTH0)", "Mot de passe dès la page (AUTH0)", if (a >= 0xFF) "uit / désactivé" else "$a") }
            }
        }
        if (s.counters.isNotEmpty()) f += Fact("Teller(s)", "Compteur(s)", s.counters.joinToString(" · "))
        s.sig?.let { f += Fact("NXP-handtekening", "Signature NXP", it.take(16) + "…") }
        return f
    }

    /** Pagina's die anders zijn dan bij de vorige uitlezing van dezelfde kaart */
    fun diff(a: Scan, prev: Scan?): Set<Int> {
        if (prev == null || prev.uid != a.uid) return emptySet()
        return a.pages.indices.filter { a.pages[it] != prev.pages.getOrNull(it) }.toSet()
    }

    fun asText(s: Scan, fr: Boolean): String {
        val sb = StringBuilder()
        sb.append(if (fr) "CFH Lecteur de carte à puce\n" else "HS Chipkaart-lezer\n")
        sb.append(java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.ROOT).format(java.util.Date(s.t))).append("\n")
        facts(s).forEach { sb.append(if (fr) it.fr else it.nl).append(": ").append(it.value).append("\n") }
        if (s.pages.isNotEmpty()) {
            sb.append("\n")
            s.pages.forEachIndexed { i, h -> sb.append("%02d  ".format(i)).append(h?.chunked(2)?.joinToString(" ") ?: "-- -- -- --").append("\n") }
        }
        s.version?.let { sb.append("\nGET_VERSION: ").append(it) }
        s.sig?.let { sb.append("\nREAD_SIG: ").append(it) }
        return sb.toString()
    }
}
