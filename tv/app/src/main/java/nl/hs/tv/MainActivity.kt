package nl.hs.tv

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * HS Reisinformatie op tv. Toont het kiesscherm (hs_tv.html) en de borden van de site in volledig scherm.
 * De bediening met de afstandsbediening gebeurt in de pagina zelf (pijltjes, OK); terug = vorige pagina, op het kiesscherm = app dicht.
 * Het scherm blijft aan (geen screensaver). Zonder verbinding: na 30 s opnieuw proberen.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private val ui = Handler(Looper.getMainLooper())
    private var failed = false

    companion object {
        const val SITE = "https://mister-yoshi.github.io/"
        const val HOST = "mister-yoshi.github.io"
        fun prefs(c: Context) = c.getSharedPreferences("hstv", Context.MODE_PRIVATE)
    }

    /** brug voor hs_tv.html: automatisch starten bij het aanzetten van de tv */
    inner class Bridge {
        @JavascriptInterface fun setAuto(on: Boolean) { prefs(this@MainActivity).edit().putBoolean("auto", on).apply() }
        @JavascriptInterface fun getAuto(): Boolean = prefs(this@MainActivity).getBoolean("auto", false)
        @JavascriptInterface fun version(): String = "1.1"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#060b18"))
        web.isFocusable = true
        web.isFocusableInTouchMode = true
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
        }
        web.addJavascriptInterface(Bridge(), "HSTV")
        web.webViewClient = object : WebViewClient() {
            /* alleen de eigen site; andere links niet openen */
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean = req.url.host != HOST

            override fun onReceivedError(view: WebView, req: WebResourceRequest, err: WebResourceError) {
                if (!req.isForMainFrame) return
                failed = true
                val again = req.url.toString()
                view.loadDataWithBaseURL(SITE, offline(), "text/html", "utf-8", null)
                ui.postDelayed({ failed = false; view.loadUrl(again) }, 30_000L)
            }
        }
        setContentView(web)
        immersive()
        web.requestFocus()
        web.loadUrl(start(intent?.getBooleanExtra("boot", false) == true))
    }

    private fun start(boot: Boolean) = SITE + "hs_tv.html?app=1" + if (boot) "&boot=1" else ""

    private fun offline() = """<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#060b18;color:#eef3fc;font:600 3vw system-ui,sans-serif;text-align:center">
        <div><svg viewBox="0 0 48 30" style="height:8vw"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg>
        <p>Geen verbinding · Pas de connexion</p><p style="color:#93a3c2;font-size:2vw">Opnieuw over 30 s · Nouvel essai dans 30 s</p></div></body>"""

    @Suppress("DEPRECATION")
    private fun immersive() {
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE)
    }

    override fun onNewIntent(intent: android.content.Intent?) {
        super.onNewIntent(intent)
        if (intent?.getBooleanExtra("boot", false) == true) web.loadUrl(start(true))
    }

    override fun onResume() { super.onResume(); immersive(); web.onResume() }
    override fun onPause() { web.onPause(); super.onPause() }

    /* CH+/CH− gaan naar de pagina (volgend/vorig kanaal); de WebView geeft ze anders niet altijd door */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val k = event.keyCode
        if (!failed && (k == KeyEvent.KEYCODE_CHANNEL_UP || k == KeyEvent.KEYCODE_CHANNEL_DOWN)) {
            if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0)
                web.evaluateJavascript("window.HSTVApp&&HSTVApp.stepCh(" + (if (k == KeyEvent.KEYCODE_CHANNEL_UP) "1" else "-1") + ")", null)
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    /* terug: op een bord → menu; in het menu eerst de pagina (deelscherm → menu), op het hoofdmenu: app dicht */
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            val u = Uri.parse(web.url ?: "")
            if (failed) return super.onKeyDown(keyCode, event)
            if (u.path?.endsWith("hs_tv.html") != true) { web.loadUrl(SITE + "hs_tv.html?menu=1"); return true }
            web.evaluateJavascript("(window.HSTVback&&HSTVback())?1:0") { r -> if (r != "1") finish() }
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() { ui.removeCallbacksAndMessages(null); web.destroy(); super.onDestroy() }
}
