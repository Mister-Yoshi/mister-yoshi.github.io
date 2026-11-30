package nl.hs.chipkaart

import android.content.Intent
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.IntentCompat
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val BG = Color(0xFF060B18)
private val CARD = Color(0xFF0E1426)
private val LINE = Color(0x22FFFFFF)
private val INK = Color(0xFFEEF3FC)
private val DIM = Color(0xFF9AAEC8)
private val RED = Color(0xFFFF4136)
private val BLUE = Color(0xFF4D7CFF)
private val GREY = Color(0xFFA5A8AB)
private val YEL = Color(0xFFFFC917)
private val GRN = Color(0xFF1FD38A)

class MainActivity : ComponentActivity() {
    private lateinit var store: Store
    private var nfc: NfcAdapter? = null

    private var scans by mutableStateOf(listOf<Scan>())
    private var current by mutableStateOf<Scan?>(null)
    private var fr by mutableStateOf(false)
    private var busy by mutableStateOf(false)
    private var err by mutableStateOf<Pair<String, String>?>(null)
    private var nfcOn by mutableStateOf(true)

    private fun t(nl: String, frs: String) = if (fr) frs else nl

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        store = Store(this)
        scans = store.all()
        fr = store.fr
        nfc = NfcAdapter.getDefaultAdapter(this)
        handleIntent(intent)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(background = BG, surface = CARD, primary = BLUE, onSurface = INK, onBackground = INK)) {
                Box(Modifier.fillMaxSize().background(BG).safeDrawingPadding()) {
                    val c = current
                    if (c != null) {
                        BackHandler { current = null }
                        Detail(c)
                    } else Home()
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(i: Intent?) {
        if (i?.action != NfcAdapter.ACTION_TECH_DISCOVERED && i?.action != NfcAdapter.ACTION_TAG_DISCOVERED) return
        val tag = IntentCompat.getParcelableExtra(i, NfcAdapter.EXTRA_TAG, Tag::class.java) ?: return
        onTag(tag)
    }

    override fun onResume() {
        super.onResume()
        nfcOn = nfc?.isEnabled == true
        nfc?.let {
            if (it.isEnabled) {
                val flags = NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK
                it.enableReaderMode(this, { tag -> onTag(tag) }, flags, Bundle().apply { putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 250) })
            }
        }
    }

    override fun onPause() {
        super.onPause()
        try { nfc?.disableReaderMode(this) } catch (_: Exception) {}
    }

    private fun onTag(tag: Tag) {
        Thread {
            runOnUiThread { busy = true; err = null }
            try {
                val s = Reader.read(tag)
                buzz()
                runOnUiThread { scans = store.add(s); current = s; busy = false }
            } catch (e: Exception) {
                runOnUiThread {
                    busy = false
                    err = "Kaart te snel weggehaald of niet leesbaar. Houd hem stil tegen de telefoon." to
                        "Carte retirée trop vite ou illisible. Maintiens-la immobile contre le téléphone."
                }
            }
        }.start()
    }

    @Suppress("DEPRECATION")
    private fun buzz() {
        try { (getSystemService(VIBRATOR_SERVICE) as? Vibrator)?.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE)) } catch (_: Exception) {}
    }

    private fun share(s: Scan) {
        val i = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, Analysis.asText(s, fr)) }
        startActivity(Intent.createChooser(i, t("Delen", "Partager")))
    }

    private fun time(ms: Long) = SimpleDateFormat("d MMM HH:mm:ss", if (fr) Locale.FRENCH else Locale("nl")).format(Date(ms))

    // ---------- onderdelen ----------

    @Composable
    private fun Logo(h: Int = 22) {
        Canvas(Modifier.size(width = (h * 48 / 30).dp, height = h.dp)) {
            val k = size.height / 30f
            fun para(x0: Float, w: Float, c: Color) {
                val p = Path().apply {
                    moveTo((x0 + 8) * k, 2 * k); lineTo((x0 + 8 + w) * k, 2 * k); lineTo((x0 + w) * k, 28 * k); lineTo(x0 * k, 28 * k); close()
                }
                drawPath(p, c)
            }
            para(2f, 12f, RED); para(16f, 12f, BLUE); para(30f, 8f, GREY)
        }
    }

    @Composable
    private fun Header() {
        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Logo(26)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(t("HS Chipkaart", "CFH Carte à puce"), color = INK, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                Text(t("Kaartcontrole", "Contrôle des cartes"), color = DIM, fontSize = 13.sp)
            }
            Row(Modifier.clip(RoundedCornerShape(10.dp)).border(1.dp, LINE, RoundedCornerShape(10.dp))) {
                listOf(false to "NL", true to "FR").forEach { (v, l) ->
                    Text(l, Modifier.background(if (fr == v) INK else Color.Transparent).clickable { fr = v; store.fr = v }.padding(horizontal = 12.dp, vertical = 7.dp),
                        color = if (fr == v) BG else DIM, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
            }
        }
        Row(Modifier.fillMaxWidth().height(3.dp)) {
            Box(Modifier.weight(1f).height(3.dp).background(RED)); Box(Modifier.weight(1f).height(3.dp).background(BLUE)); Box(Modifier.weight(1f).height(3.dp).background(GREY))
        }
    }

    @Composable
    private fun CardBox(mod: Modifier = Modifier, content: @Composable () -> Unit) {
        Box(mod.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(CARD).border(1.dp, LINE, RoundedCornerShape(18.dp)).padding(16.dp)) { content() }
    }

    @Composable
    private fun Btn(label: String, color: Color = BLUE, mod: Modifier = Modifier, onClick: () -> Unit) {
        Text(label, mod.clip(RoundedCornerShape(12.dp)).background(color).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 11.dp),
            color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }

    // ---------- startscherm ----------

    @Composable
    private fun Home() {
        var clearArm by remember { mutableStateOf(false) }
        LaunchedEffect(clearArm) { if (clearArm) { delay(4000); clearArm = false } }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
            item { Header() }
            item {
                Column(Modifier.padding(16.dp)) {
                    CardBox {
                        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(Modifier.size(96.dp).clip(CircleShape).background(if (busy) YEL.copy(alpha = .18f) else BLUE.copy(alpha = .16f))
                                .border(2.dp, if (busy) YEL else BLUE, CircleShape), contentAlignment = Alignment.Center) {
                                Canvas(Modifier.size(46.dp)) {
                                    val w = size.width; val c = if (busy) YEL else BLUE
                                    drawRoundRect(c, topLeft = Offset(w * .12f, w * .22f), size = androidx.compose.ui.geometry.Size(w * .76f, w * .56f),
                                        cornerRadius = androidx.compose.ui.geometry.CornerRadius(w * .08f), style = androidx.compose.ui.graphics.drawscope.Stroke(w * .07f))
                                    drawRect(c, topLeft = Offset(w * .22f, w * .36f), size = androidx.compose.ui.geometry.Size(w * .2f, w * .16f))
                                }
                            }
                            Spacer(Modifier.height(14.dp))
                            val n = nfc
                            when {
                                n == null -> Text(t("Deze telefoon heeft geen NFC.", "Ce téléphone n’a pas de NFC."), color = RED, fontWeight = FontWeight.SemiBold)
                                !nfcOn -> {
                                    Text(t("NFC staat uit.", "Le NFC est désactivé."), color = YEL, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
                                    Spacer(Modifier.height(10.dp))
                                    Btn(t("NFC aanzetten", "Activer le NFC")) { startActivity(Intent(Settings.ACTION_NFC_SETTINGS)) }
                                }
                                busy -> Text(t("Kaart lezen… niet bewegen", "Lecture… ne bouge pas"), color = YEL, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
                                else -> {
                                    Text(t("Houd een kaart tegen de achterkant", "Tiens une carte contre l’arrière"), color = INK, fontWeight = FontWeight.SemiBold, fontSize = 17.sp)
                                    Text(t("van je telefoon, bij de NFC-plek", "du téléphone, près de la zone NFC"), color = DIM, fontSize = 14.sp)
                                }
                            }
                            err?.let { Spacer(Modifier.height(10.dp)); Text(t(it.first, it.second), color = RED, fontSize = 13.sp) }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(t(
                        "Leest wegwerp-chipkaarten en papieren kaartjes met chip (MIFARE Ultralight). Gewone OV-chipkaarten zijn versleuteld: daarvan zie je alleen het chipnummer. Alles blijft op deze telefoon.",
                        "Lit les cartes à puce jetables et les billets papier à puce (MIFARE Ultralight). Les OV-chipkaarten ordinaires sont chiffrées : seul le numéro de puce est visible. Tout reste sur ce téléphone."),
                        color = DIM, fontSize = 13.sp, lineHeight = 18.sp)
                }
            }
            if (scans.isNotEmpty()) {
                item {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(t("Eerdere uitlezingen", "Lectures précédentes"), color = INK, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.weight(1f))
                        Text(if (clearArm) t("Tik nogmaals", "Touche encore") else t("Wis alles", "Tout effacer"),
                            Modifier.clip(RoundedCornerShape(8.dp)).clickable { if (clearArm) { scans = store.clear(); clearArm = false } else clearArm = true }.padding(8.dp),
                            color = if (clearArm) RED else DIM, fontSize = 13.sp)
                    }
                }
                items(scans, key = { it.t }) { s ->
                    Row(Modifier.padding(horizontal = 16.dp, vertical = 4.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(CARD)
                        .border(1.dp, LINE, RoundedCornerShape(14.dp)).clickable { current = s }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(10.dp).clip(CircleShape).background(kindColor(s.kind)))
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            val k = Analysis.kindName(s.kind)
                            Text(t(k.first, k.second), color = INK, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                            Text(s.uid.chunked(2).joinToString(" "), color = DIM, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                        }
                        Text(time(s.t), color = DIM, fontSize = 12.sp)
                    }
                }
            }
        }
    }

    private fun kindColor(k: String) = when (k) {
        "UL", "ULC", "UL11", "UL21", "ULEV1", "ULX" -> GRN
        "CLASSIC1K", "CLASSIC4K" -> BLUE
        "EMV" -> YEL
        else -> GREY
    }

    // ---------- detail ----------

    @Composable
    private fun Detail(s: Scan) {
        val prev = scans.firstOrNull { it.uid == s.uid && it.t < s.t }
        val changed = Analysis.diff(s, prev)
        var delArm by remember(s.t) { mutableStateOf(false) }
        LaunchedEffect(delArm) { if (delArm) { delay(4000); delArm = false } }
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 28.dp)) {
            item { Header() }
            item {
                Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("‹ " + t("Terug", "Retour"), Modifier.clip(RoundedCornerShape(10.dp)).clickable { current = null }.padding(10.dp), color = BLUE, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.weight(1f))
                    Text(time(s.t), color = DIM, fontSize = 13.sp, modifier = Modifier.padding(end = 6.dp))
                }
            }
            item {
                Column(Modifier.padding(horizontal = 16.dp)) {
                    val k = Analysis.kindName(s.kind); val v = Analysis.verdict(s.kind)
                    Text(t(k.first, k.second), color = INK, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text(t(v.first, v.second), color = DIM, fontSize = 14.sp, lineHeight = 19.sp)
                    Spacer(Modifier.height(12.dp))
                    if (prev != null) {
                        val msg = if (changed.isEmpty()) t("Gelijk aan de vorige uitlezing van deze kaart (${time(prev.t)}).", "Identique à la lecture précédente de cette carte (${time(prev.t)}).")
                        else t("${changed.size} pagina’s anders dan de vorige uitlezing (${time(prev.t)}), geel gemarkeerd.", "${changed.size} pages différentes de la lecture précédente (${time(prev.t)}), surlignées en jaune.")
                        Text(msg, Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if (changed.isEmpty()) GRN.copy(alpha = .12f) else YEL.copy(alpha = .14f)).padding(12.dp),
                            color = if (changed.isEmpty()) GRN else YEL, fontSize = 13.sp)
                        Spacer(Modifier.height(12.dp))
                    }
                    CardBox {
                        Column(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            Analysis.facts(s).forEach { f ->
                                Row {
                                    Text(t(f.nl, f.fr), color = DIM, fontSize = 13.sp, modifier = Modifier.weight(.45f))
                                    Text(f.value, color = when (f.ok) { true -> GRN; false -> YEL; else -> INK }, fontSize = 13.sp,
                                        fontFamily = FontFamily.Monospace, modifier = Modifier.weight(.55f))
                                }
                            }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Btn(t("Delen", "Partager")) { share(s) }
                        Btn(if (delArm) t("Tik nogmaals", "Touche encore") else t("Verwijderen", "Supprimer"), if (delArm) RED else Color(0xFF2A3350)) {
                            if (delArm) { scans = store.remove(s.t); current = null } else delArm = true
                        }
                    }
                    if (s.pages.isNotEmpty()) {
                        Spacer(Modifier.height(18.dp))
                        Text(t("Geheugen (pagina’s van 4 bytes)", "Mémoire (pages de 4 octets)"), color = INK, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Spacer(Modifier.height(6.dp))
                    }
                }
            }
            items(s.pages.indices.toList()) { i ->
                val h = s.pages[i]
                val hl = i in changed
                Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth().background(if (hl) YEL.copy(alpha = .16f) else if (i % 2 == 0) Color(0x0AFFFFFF) else Color.Transparent)
                    .padding(horizontal = 10.dp, vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("%02d".format(i), color = DIM, fontFamily = FontFamily.Monospace, fontSize = 13.sp, modifier = Modifier.width(34.dp))
                    Text(h?.chunked(2)?.joinToString(" ") ?: t("beveiligd", "protégée"), color = if (h == null) GREY else if (hl) YEL else INK,
                        fontFamily = FontFamily.Monospace, fontSize = 14.sp, modifier = Modifier.weight(1f))
                    Text(h?.unhex()?.map { val c = it.toInt() and 0xFF; if (c in 32..126) c.toChar() else '·' }?.joinToString("") ?: "", color = DIM, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                    Spacer(Modifier.width(8.dp))
                    Text(pageRole(s.kind, i), color = DIM.copy(alpha = .7f), fontSize = 11.sp, modifier = Modifier.width(64.dp))
                }
            }
        }
    }

    private fun pageRole(k: String, i: Int): String = when {
        i <= 1 -> "UID"
        i == 2 -> t("UID/slot", "UID/verrou")
        i == 3 -> "OTP"
        k == "ULC" && i in 40..41 -> if (i == 40) t("slot", "verrou") else t("teller", "compteur")
        k == "ULC" && i == 42 -> "AUTH0"
        k == "ULC" && i == 43 -> "AUTH1"
        k == "UL11" && i >= 16 -> "CFG"
        k == "UL21" && i >= 36 -> if (i == 36) t("slot", "verrou") else "CFG"
        else -> ""
    }
}
