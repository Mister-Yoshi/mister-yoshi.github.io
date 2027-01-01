/* HS Tekstbord: berichtenbord met grote blokletters (amber op zwart, smalle HS-kop met logo en driekleur), voor HS Reisinformatie (m=tb).
   Eigen 5×7-blokletter (getekend als vakjes), hoofdletters zonder accenten zoals op de echte borden.
   Gebruik: HSTekst.mount(el); HSTekst.set({ msgs: [{h, p}], lang: "nl"|"fr"|"de", n: "Stationsnaam" });
   Lange berichten worden over pagina's verdeeld; het bord wisselt om de 8 seconden van pagina, zonder animatie. */
(function () {
  "use strict";
  var G = {
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"], C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"], E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"], F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"], H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"], I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    J: ["00111", "00001", "00001", "00001", "00001", "10001", "01110"], K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"], L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"], N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"], O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"], Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"], R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"], T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"], U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"], W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"], X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"], Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10011", "10101", "10101", "10101", "11001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"], "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"], "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"], "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"], ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"], ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"], ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"], "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"], "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"], "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
    "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"], "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"], ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"], ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"], "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
    "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"], "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"], "\"": ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
  };
  var ON = "#ffb000", STRIP = "#1a1208", ROT = 8000;
  function norm(t) {
    return String(t || "").replace(/ß/g, "ss").replace(/[Ææ]/g, "AE").replace(/[Œœ]/g, "OE").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘´`]/g, "'").replace(/[“”„«»]/g, "\"").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/→/g, ">").replace(/·/g, "-").replace(/€/g, "EUR").replace(/\s+/g, " ").trim().toUpperCase();
  }
  /* tekst in regels van ten hoogste cols tekens, op woordgrens; te lange woorden worden afgebroken */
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
  var EL = null, M = { msgs: [], lang: "nl", n: "" }, PAGES = [], PI = 0, T = null, RO = null, SIG = "", DIM = "";
  function geo() {
    /* ongeveer 20 tekens per regel (zoals de echte borden), zoveel regels als in de hoogte passen (3 tot 8) */
    var w = EL.clientWidth || 800, h = EL.clientHeight || 450, hd = Math.max(26, Math.round(h * 0.11)), aw = w * 0.94, ah = (h - hd) * 0.9;
    var cols = w < 600 ? 14 : 20, c = aw / (cols * 6), rows = Math.max(3, Math.min(8, Math.floor(ah / (c * 9))));
    if (rows === 3 && ah / (c * 9) < 3) { c = ah / 27; cols = Math.max(12, Math.min(30, Math.floor(aw / (c * 6)))); }
    return { w: w, h: h, hd: hd, rows: rows, cols: cols, c: c };
  }
  function pages(g) {
    var P = [];
    (M.msgs.length ? M.msgs : [{ h: M.lang === "fr" ? "Bon voyage" : M.lang === "de" ? "Gute Reise" : "Goede reis", p: "" }]).forEach(function (m) {
      var h0 = m.h ? m.h.replace(/[.:]?\s*$/, "") : "", L0 = wrap((h0 ? h0 + (m.p ? (/\d$/.test(h0) ? ". " : ": ") : "") : "") + (m.p || ""), g.cols);
      for (var i = 0; i < L0.length && i < Math.max(12, g.rows * 3); i += g.rows) P.push(L0.slice(i, i + g.rows));
    });
    return P;
  }
  function svg(g, lines) {
    var c = g.c, gap = Math.max(1, c * 0.12), cw = 6 * c, W = g.w, H = g.h, bw = g.cols * cw, x0 = (W - bw) / 2, y0 = g.hd + (H - g.hd - g.rows * 9 * c) / 2, s = "";
    for (var r = 0; r < g.rows; r++) s += '<rect x="' + x0.toFixed(1) + '" y="' + (y0 + r * 9 * c + c * 0.55).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (7.9 * c).toFixed(1) + '" fill="' + STRIP + '"/>';
    var d = "";
    lines.forEach(function (L, r) {
      L.split("").forEach(function (ch, i) {
        var gl = G[ch] || G["?"];
        for (var y = 0; y < 7; y++) for (var x = 0; x < 5; x++) if (gl[y].charAt(x) === "1") {
          var X = x0 + (i * 6 + x + 0.5) * c + gap / 2, Y = y0 + (r * 9 + y + 1) * c + gap / 2, k = c - gap;
          d += "M" + X.toFixed(1) + " " + Y.toFixed(1) + "h" + k.toFixed(1) + "v" + k.toFixed(1) + "h-" + k.toFixed(1) + "z";
        }
      });
    });
    return '<svg class="tbs" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' + s + '<path d="' + d + '" fill="' + ON + '"/></svg>';
  }
  function head(g) {
    var lab = M.lang === "fr" ? "CFH · Information" : M.lang === "de" ? "HE · Information" : "HS · Informatie", now = new Date(), t = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    return '<div class="tbh" style="height:' + g.hd + 'px;font-size:' + Math.round(g.hd * 0.42) + 'px"><svg viewBox="0 0 48 30" style="height:' + Math.round(g.hd * 0.5) + 'px" aria-hidden="true"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg>' +
      '<b>' + esc(lab) + '</b><i><span style="background:#ff4136"></span><span style="background:#4d7cff"></span><span style="background:#a5a8ab"></span></i><em>' + esc(M.n || "") + '</em><time class="tbc">' + t + "</time></div>";
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function render() {
    if (!EL) return; var g = geo(); PAGES = pages(g); if (PI >= PAGES.length) PI = 0;
    var pg = PAGES[PI] || [], txt = pg.join(" ");
    EL.innerHTML = head(g) + '<div class="tbb" role="status" aria-live="polite"><span class="tbsr">' + esc(txt) + "</span>" + svg(g, pg) + "</div>" + (PAGES.length > 1 ? '<div class="tbp" aria-hidden="true">' + (PI + 1) + "/" + PAGES.length + "</div>" : "");
    EL.dataset.page = PI; EL.dataset.pages = PAGES.length; EL.dataset.txt = txt;
  }
  function css() {
    if (document.getElementById("tbcss")) return; var s = document.createElement("style"); s.id = "tbcss";
    s.textContent = ".tbw{position:absolute;inset:0;background:#0b0b0c;color:#ffb000;overflow:hidden;font-family:Outfit,system-ui,sans-serif}" +
      ".tbh{display:flex;align-items:center;gap:.6em;padding:0 3%;font-weight:800;background:#14171d;box-sizing:border-box}.tbh b{white-space:nowrap}.tbh i{flex:1;display:flex;height:.18em;min-width:2em}.tbh i span{flex:1}" +
      ".tbh em{font-style:normal;color:#e8e2d4;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%}.tbh time{font-family:'IBM Plex Mono',monospace;color:#ffb000}" +
      ".tbb{position:absolute;left:0;right:0;bottom:0;top:0}.tbs{position:absolute;left:0;top:0;width:100%;height:100%;filter:drop-shadow(0 0 2px rgba(255,176,0,.45))}" +
      ".tbsr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.tbp{position:absolute;right:2%;bottom:1.5%;font:600 12px 'IBM Plex Mono',monospace;color:#6b5a3a}";
    document.head.appendChild(s);
  }
  function tick() { if (document.hidden || !EL) return; if (PAGES.length > 1) { PI = (PI + 1) % PAGES.length; render(); } else { var c = EL.querySelector(".tbc"); if (c) { var d = new Date(); c.textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); } } }
  window.HSTekst = {
    mount: function (el) {
      css(); EL = document.createElement("div"); EL.className = "tbw"; el.innerHTML = ""; el.appendChild(EL);
      if (window.ResizeObserver) { RO = new ResizeObserver(function () { var d = EL.clientWidth + "x" + EL.clientHeight; if (d !== DIM) { DIM = d; render(); } }); RO.observe(EL); }
      if (!T) T = setInterval(tick, ROT); render();
    },
    set: function (m) {
      m = m || {}; var nm = { msgs: (m.msgs || []).filter(function (x) { return x && (x.h || x.p); }).slice(0, 8), lang: /^(nl|fr|de)$/.test(m.lang) ? m.lang : "nl", n: m.n || "" };
      var sg = JSON.stringify(nm); if (sg === SIG) return; SIG = sg; M = nm; PI = 0; render();
    },
    F: G, /* 5×7-letters, ook voor het halbord */
    _wrap: wrap, _norm: norm, _pages: function () { return PAGES; }, _next: function () { PI = (PI + 1) % (PAGES.length || 1); render(); }
  };
})();
