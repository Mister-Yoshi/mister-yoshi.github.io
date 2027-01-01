/* HS Halbord: groot vertrekbord in Belgische stijl (twee panelen "VERTREK", een vakje per letter, gekleurde kolommen),
   voor HS Reisinformatie (m=hb). Kolommen: uur, bestemming, trein, spoor, vertraging (+0H05). Onderaan het rechterpaneel
   de berichten van het informatiebord (rood = storing). Lange berichten wisselen om de 8 seconden van pagina, zonder animatie.
   Gebruik: HSHal.mount(el); HSHal.set({ lang, rows: [{tm, dest, k, tr, ch, x, dl}], msg: {t, red} | null, none: "Geen live data", logo: "hs"|"ns" }) */
(function () {
  "use strict";
  var COLS = [[5, 0], [1, 0], [25, 0], [1, 1], [5, 1], [1, 2], [3, 2], [1, 3], [5, 3]], W = 0, K = [], ROWS = 14, ML = 3, ROT = 8000;
  COLS.forEach(function (c) { W += c[0]; for (var i = 0; i < c[0]; i++) K.push(c[1]); });
  var START = [], s = 0; COLS.forEach(function (c) { START.push(s); s += c[0]; });
  var LOGO = '<svg viewBox="0 0 48 30" aria-hidden="true"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg>';
  var NSL = '<svg viewBox="0 0 64 26" aria-hidden="true"><rect width="64" height="26" rx="4" fill="#ffc917"/><text x="32" y="19" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="17" fill="#003082">NS</text></svg>';
  var CSS = ".hb-wall{display:flex;gap:12px;align-items:center;justify-content:center;width:100%;height:100%;padding:30px 8px;background:radial-gradient(120% 90% at 50% 0%,#2d3038,#16181d)}" +
    ".hb-pn{background:#c9cbcf;padding:8px;border-radius:4px;box-shadow:0 20px 50px rgba(0,0,0,.6)}.hb-sc{background:#060607;padding:10px 14px 8px}" +
    ".hb-hd{position:relative;height:62px;display:flex;align-items:center;justify-content:center}.hb-hd h2{margin:0;color:#d8d9dc;font:800 44px Outfit,system-ui,sans-serif;letter-spacing:.02em}" +
    ".hb-hd svg{position:absolute;left:2px;top:15px;height:32px}.hb-ch{display:flex;gap:2px;margin:2px 0 4px;color:#9a9ca2;font:700 11px Outfit,system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap}" +
    ".hb-ch span{display:block;overflow:visible}.hb-r{display:flex;gap:2px;margin:3px 0}" +
    ".hb-c{width:13px;height:37px;display:flex;align-items:center;justify-content:center;font:700 21px 'IBM Plex Mono','DejaVu Sans Mono',ui-monospace,monospace;color:#ffd01c;text-shadow:0 0 6px rgba(255,180,0,.5);border-radius:1px}" +
    ".hb-c.k0{background:#341510}.hb-c.k1{background:#2a1f12}.hb-c.k2{background:#123018}.hb-c.k3{background:#4a1010}.hb-c.r{color:#ff4b2b;text-shadow:0 0 6px rgba(255,58,32,.55)}" +
    /* klapbord (Solari, sk:"s"): zwarte klapvakjes met naad, witte letters, tijd geel, spoor op groen; een vakje dat verandert klapt één keer om */
    ".hb-sol{background:radial-gradient(120% 90% at 50% 0%,#2b2b2e,#141416)}.hb-sol .hb-pn{background:#2a2a2a;box-shadow:inset 0 0 0 3px #444,0 20px 50px rgba(0,0,0,.6)}.hb-sol .hb-sc{background:#121212}.hb-sol .hb-hd h2{color:#f1f1f1}.hb-sol .hb-ch{color:#bbb}" +
    ".hb-sol .hb-c{background:linear-gradient(#262626 0 49%,#000 49% 51%,#1d1d1d 51%)!important;color:#f4f4f4;text-shadow:none;font:700 22px 'Arial Narrow','DejaVu Sans Condensed',Outfit,sans-serif;border-radius:2px;box-shadow:0 1px 0 #000}" +
    ".hb-sol .hb-c.k2{background:linear-gradient(#103a1c 0 49%,#000 49% 51%,#0c2f16 51%)!important}.hb-sol .hb-c.t{color:#ffd23c}.hb-sol .hb-c.r{color:#ff5a4a;text-shadow:none}" +
    ".hb-sol .hb-c.fl{animation:hbfl .22s ease-in-out}@keyframes hbfl{0%{transform:scaleY(1)}50%{transform:scaleY(.08)}100%{transform:scaleY(1)}}@media (prefers-reduced-motion:reduce){.hb-sol .hb-c.fl{animation:none}}" +
    ".hb-ft{display:flex;justify-content:flex-end;height:16px;margin-top:6px}.hb-ft svg{height:14px}";
  var FLIP = false, el = null, P = [], st = { lang: "nl", rows: [], msg: null, none: "", logo: "hs" }, pg = 0, pgT = 0, tmr = 0;
  function norm(t) {
    return String(t || "").replace(/ß/g, "SS").replace(/[Ææ]/g, "AE").replace(/[Œœ]/g, "OE").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘´`]/g, "'").replace(/[“”„«»]/g, "\"").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/→/g, ">").replace(/·/g, "-").replace(/\s+/g, " ").trim().toUpperCase();
  }
  function wrap(t, cols) {
    var out = [], cur = "";
    norm(t).split(" ").forEach(function (w) {
      while (w.length > cols) { if (cur) { out.push(cur); cur = ""; } out.push(w.slice(0, cols)); w = w.slice(cols); }
      if (!w) return;
      if (!cur) cur = w; else if (cur.length + 1 + w.length <= cols) cur += " " + w; else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    return out;
  }
  function T(nl, fr, de) { return st.lang === "fr" ? fr : st.lang === "de" ? de : nl; }
  /* één paneel opbouwen: kop, kolomkoppen en ROWS+? regels vakjes */
  function panel() {
    var pn = document.createElement("div"); pn.className = "hb-pn";
    var sc = document.createElement("div"); sc.className = "hb-sc"; pn.appendChild(sc);
    var hd = document.createElement("div"); hd.className = "hb-hd"; hd.innerHTML = "<span class=\"hb-lg\"></span><h2></h2>"; sc.appendChild(hd);
    var ch = document.createElement("div"); ch.className = "hb-ch";
    COLS.forEach(function (c) { var s = document.createElement("span"); s.style.width = (c[0] * 15 - 2) + "px"; ch.appendChild(s); }); sc.appendChild(ch);
    var cells = [];
    for (var r = 0; r < ROWS; r++) {
      var row = document.createElement("div"); row.className = "hb-r"; var rc = [];
      for (var j = 0; j < W; j++) { var c = document.createElement("div"); c.className = "hb-c k" + K[j] + (j < 5 ? " t" : ""); row.appendChild(c); rc.push(c); }
      sc.appendChild(row); cells.push(rc);
    }
    var ft = document.createElement("div"); ft.className = "hb-ft"; ft.innerHTML = LOGO; sc.appendChild(ft);
    return { el: pn, hd: hd, ch: ch, cells: cells };
  }
  /* een regel als tekst (W tekens) met per teken rood of niet */
  function put(p, r, txt, red, msg) {
    var rc = p.cells[r];
    for (var j = 0; j < W; j++) {
      var ch = txt[j] || " ", rd = typeof red === "function" ? red(j) : !!red;
      var nv = ch === " " ? "" : ch;
      if (rc[j].textContent !== nv) { rc[j].textContent = nv; if (FLIP) { rc[j].classList.remove("fl"); void rc[j].offsetWidth; rc[j].classList.add("fl"); } }
      rc[j].classList.toggle("r", rd && ch !== " ");
      rc[j].classList.toggle("t", j < 5 && !msg); /* geel alleen voor de tijd, niet voor berichten */
    }
  }
  function fitTo(s, n, right) { s = norm(s); if (s.length > n) s = s.replace(" AAN DEN ", " A/D ").replace(" HOLLANDS SPOOR", " HS"); if (s.length > n) s = s.slice(0, n); while (s.length < n) s = right ? " " + s : s + " "; return s; }
  function dlTx(m) { return m > 0 ? "+" + Math.floor(m / 60) + "H" + (m % 60 < 10 ? "0" : "") + (m % 60) : ""; }
  function kTx(k) { return norm(k).slice(0, 5); }
  function line(d) {
    return fitTo(d.tm, 5) + " " + fitTo(d.dest, 25) + " " + fitTo(kTx(d.k), 5) + " " + (d.x ? "   " : fitTo(d.tr, 3, true)) + " " + (d.x ? "  X  " : fitTo(dlTx(d.dl || 0), 5));
  }
  function redOf(d) {
    return function (j) {
      if (d.x) return j < START[3] || j >= START[8];          /* rit valt uit: tijd, bestemming en kruis rood */
      if (j >= START[8]) return true;                           /* vertraging altijd rood */
      if (d.ch && j >= START[6] && j < START[7]) return true;   /* spoorwijziging: spoornummer rood */
      return false;
    };
  }
  function msgPages() {
    var m = st.msg; if (!m || !m.t) return [];
    var L = wrap(m.t, W), out = [];
    for (var i = 0; i < L.length; i += ML) out.push(L.slice(i, i + ML));
    return out;
  }
  function render() {
    if (!el) return;
    var w = el.firstChild; if (w) w.classList.toggle("hb-sol", st.sk === "s"); if (st.sk !== "s") FLIP = false;
    var lab = T(["UUR", "", "BESTEMMING", "", "TREIN", "", "SPOOR", "", "VERTRAGING"], ["HEURE", "", "DESTINATION", "", "TRAIN", "", "VOIE", "", "RETARD"], ["ZEIT", "", "ZIEL", "", "ZUG", "", "GLEIS", "", "VERSPÄTUNG"]);
    P.forEach(function (p) {
      var h = T("VERTREK", "DÉPART", "ABFAHRT");
      if (p.hd.lastChild.textContent !== h) p.hd.lastChild.textContent = h;
      var lg = st.logo === "ns" ? NSL : LOGO; if (p.hd.firstChild.dataset.l !== st.logo) { p.hd.firstChild.innerHTML = lg; p.hd.firstChild.dataset.l = st.logo; }
      Array.prototype.forEach.call(p.ch.children, function (s, i) { s.textContent = lab[i]; });
    });
    var pages = msgPages(); if (pg >= pages.length) pg = 0;
    var mp = pages[pg] || [], mrows = mp.length ? ML + 1 : 0;   /* berichtregels plus één lege regel erboven */
    var R = (st.rows || []).slice(0, ROWS * 2 - mrows), i;
    for (i = 0; i < ROWS * 2; i++) {
      var p = P[i < ROWS ? 0 : 1], r = i % ROWS;
      if (i >= ROWS * 2 - mrows) continue;
      var d = R[i];
      if (!d) { put(p, r, i === 0 && st.none ? fitTo("", 6) + fitTo(st.none, W - 6) : "", false, !!st.none); continue; }
      put(p, r, line(d), redOf(d));
    }
    if (mrows) {
      put(P[1], ROWS - mrows, "", false, true);
      for (i = 0; i < ML; i++) put(P[1], ROWS - ML + i, fitTo(mp[i] || "", W), !!st.msg.red, true);
    }
    el.dataset.pages = String(pages.length);
    FLIP = st.sk === "s" && (FLIP || !!(st.rows && st.rows.length)); /* na de eerste stand met treinen: veranderde vakjes klappen om (alleen klapbord) */
  }
  function tick() {
    var n = msgPages().length;
    if (n > 1 && Date.now() - pgT >= ROT) { pg = (pg + 1) % n; pgT = Date.now(); render(); }
  }
  window.HSHal = {
    mount: function (e) {
      el = e; if (!document.getElementById("hb-css")) { var s = document.createElement("style"); s.id = "hb-css"; s.textContent = CSS; document.head.appendChild(s); }
      e.innerHTML = ""; var w = document.createElement("div"); w.className = "hb-wall"; e.appendChild(w);
      P = [panel(), panel()]; P.forEach(function (p) { w.appendChild(p.el); });
      pgT = Date.now(); if (!tmr) tmr = setInterval(tick, 1000); render();
    },
    set: function (o) {
      var old = st.msg && st.msg.t; st = Object.assign({}, st, o || {});
      if ((st.msg && st.msg.t) !== old) { pg = 0; pgT = Date.now(); }
      render();
    },
    _line: line, _wrap: wrap, _dl: dlTx
  };
})();
