/* HS Reisinformatie – dotmatrixbord voor kleinere HS-stations (m=dm).
   Grafietkast met het HS-logo op de kast; in het scherm alleen lampjes (amber, warm wit, rood). Geen schuine vormen in het scherm.
   Alles wordt eerst op een klein canvas getekend (1 pixel = 1 lampje) en daarna lampje voor lampje in de kleur die erop staat.
   Twee maten: groot (4 vertrekken, aftelbalk, meldingsband) en halte (2 vertrekken, alleen minuten).
   Gebruik: HSDot.mount(el) en daarna HSDot.set(model) zo vaak als nodig; de module tekent zelf (wisselen bestemming/via, lopende melding).
   model = { size:"4"|"2", lang:"nl"|"fr"|"de", st, brand, clock, head, rows:[{k,nr,dest,via,tm,tr,ch,x,min,dl}] (nr: treinnummer, wisselt in het kadertje met de soort), msg:{t,red}|null, none, logo: "ns" (NS-logo op de kast), snow: 0-3 (sneeuwvlokjes in de onderste balk) } */
(function (w) {
  "use strict";
  var F = "Outfit, system-ui, sans-serif", AM = "#ffbd1f", WH = "#f4f7ff", RD = "#ff4a3d", YL = "#ffe14d", BL = "#5b8cff", BH = "#8fb0ff"; /* kleuren B: bestemming wit, tijden amber, vertraging geel, soort HS-blauw, vervallen rood */
  var PAL = [[255, 189, 31], [244, 247, 255], [255, 74, 61], [255, 225, 77], [91, 140, 255], [143, 176, 255]];
  var TX = { nl: { x: "vervalt", nu: "nu", via: "via" }, fr: { x: "supprimé", nu: "départ", via: "via" }, de: { x: "entfällt", nu: "jetzt", via: "über" } };
  var EL = null, CV = null, G = null, M = null, B = { off: 0, ph: 0, vo: 0, t: 0, need: 0, sn: 64 }, PREV = null, C = 0, R = 0, P = 0, CW = 360, RH = 132, S = 1, TICK = null, PH = null, MSGW = 0, ERRN = 0, RO = null, SIG = "", WANT = 0;
  var NC = {}; function near(r, g, b) { var key = r << 16 | g << 8 | b; if (NC[key]) return NC[key]; var bi = 0, bd = 1e9; PAL.forEach(function (p, i) { var d = (p[0] - r) * (p[0] - r) + (p[1] - g) * (p[1] - g) + (p[2] - b) * (p[2] - b); if (d < bd) { bd = d; bi = i; } }); return (NC[key] = PAL[bi]); }
  function txt(t, x, y, px, col, al, wt) { G.font = (wt || 600) + " " + px + "px " + F; G.fillStyle = col; G.textAlign = al || "left"; G.fillText(t, x, y); G.textAlign = "left"; return G.measureText(t).width; }
  function fitT(t, x, y, px, col, wt, max) { var p = px; do { G.font = wt + " " + p + "px " + F; if (G.measureText(t).width <= max) break; p--; } while (p > 12); txt(t, x, y, p, col, "left", wt); }
  function fitT2(t, x, y, px, col, wt, max) { var p = px; do { G.font = wt + " " + p + "px " + F; if (G.measureText(t).width <= max) break; p--; } while (p > 10); txt(t, x, y, p, col, "right", wt); } /* rechts uitgelijnd en passend */
  function dots(y) { /* stippellijn per lampje (niet geschaald), anders vallen er stippen weg */ G.save(); G.setTransform(1, 0, 0, 1, 0, 0); G.fillStyle = AM; var yy = Math.round(y * S); for (var x = 1; x < C; x += 3) G.fillRect(x, yy, 1, 1); G.restore(); }
  function head() {
    var w2 = txt(M.st || "", 2, 16, 17, WH, "left", 700); if (M.head) txt(M.head, 2 + w2 + 8, 16, 13, AM, "left", 500);
    txt(M.clock || "", CW - 2, 16, 17, WH, "right", 700);
  }
  /* uitgespaarde letters (lampjes uit) in een gevuld vlak */
  function hole(t, x, y, px, wt) { G.save(); G.globalCompositeOperation = "destination-out"; txt(t, x, y, px, "#000", "center", wt); G.restore(); }
  function row(y, d, big) { /* stijl A: soort en spoor als gevuld vlak met uitgespaarde letters */
    var T = TX[M.lang] || TX.nl, red = !!d.x, via = B.ph % 2 && d.via, col = red ? RD : WH, shn = B.ph % 2 && d.nr; /* kadertje: soort/lijn, tijdens de tussenstops het treinnummer (wit vlak) */
    var ct = shn ? String(d.nr) : (d.k || ""); G.fillStyle = red ? RD : shn ? WH : BL; G.fillRect(1, y + 1, 47, 18); hole(ct, 24.5, y + 15, ct.length > 4 ? 11 : 13, 800);
    var dw = big ? 134 : 132; /* ruimte tot de vertrektijd / het spoor, met een lampje of 6 marge */ G.save(); G.beginPath(); G.rect(54, y - 1, dw + 2, 23); G.clip(); /* ruimte voor staartjes (g, j, p) */
    if (via) { /* via: alle tussenstops; past het niet, dan schuift de tekst rustig naar links en blijft aan het eind staan */
      var vt = T.via + " " + d.via; G.font = "600 15px " + F; var tw = G.measureText(vt).width, over = Math.max(0, tw - dw);
      if (over > 0) B.need = Math.max(B.need, over); txt(vt, 55 - Math.min(over, Math.max(0, B.vo - 40) * .8), y + 16, 15, col, "left", 600);
    } else fitT(d.dest, 55, y + 16, 17, col, 700, dw);
    G.restore();
    var tx = big ? 254 : 198;
    if (big) txt(d.tm || "", 248, y + 16, 15, red ? RD : AM, "right", 600);
    if (d.tr) { var trs = String(d.tr); G.fillStyle = red ? RD : d.ch ? WH : AM; G.fillRect(tx, y + 1, 21, 18); hole(trs, tx + 10.5, y + 15, trs.length > 2 ? 10 : 13, 800); } /* spoorwijziging: wit vlak */
    if (red) { txt(T.x, CW - 2, y + 16, big ? 15 : 13, RD, "right", 700); return; }
    if (d.min < 1) { fitT2(T.nu, CW - 2, y + 16, 15, WH, 800, big ? 72 : 76); return; } /* vertrekt nu: geen aftelbalk, het woord krijgt die ruimte (FR "départ" is breed) */
    if (big) {
      if (d.dl > 0) txt("+" + d.dl, 300, y + 16, 15, YL, "center", 700);
      else { var n = Math.max(0, Math.min(6, Math.ceil(d.min / 2.5))); for (var i = 0; i < 6; i++) { G.fillStyle = AM; if (i < n) G.fillRect(282 + i * 7, y + 7, 5, 6); else G.fillRect(282 + i * 7 + 2, y + 9, 1, 2); } }
    }
    txt(d.min + "'", CW - 2, y + 16, d.min < 100 ? 15 : 13, AM, "right", 700); /* altijd minuten (ook na een uur): de vertrektijd staat er al */
  }
  /* model opschonen: ontbrekende of rare waarden mogen het bord nooit laten vastlopen */
  function str(v, n) { v = v == null ? "" : String(v).replace(/\s+/g, " ").trim(); return n && v.length > n ? v.slice(0, n) : v; }
  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  function clean(m) {
    m = m && typeof m === "object" ? m : {}; var o = {};
    o.size = m.size === "2" || m.size === 2 ? "2" : "4"; o.lang = TX[m.lang] ? m.lang : "nl";
    o.st = str(m.st, 40); o.brand = str(m.brand, 60); o.clock = str(m.clock, 8); o.head = str(m.head, 20); o.none = str(m.none, 60); o.logo = m.logo === "ns" ? "ns" : "";
    o.snow = Math.max(0, Math.min(3, Math.round(num(m.snow))));
    o.msg = m.msg && str(m.msg.t) ? { t: str(m.msg.t, 600), red: !!m.msg.red } : null;
    o.rows = (Array.isArray(m.rows) ? m.rows : []).filter(function (d) { return d && typeof d === "object"; }).map(function (d) {
      return { k: str(d.k, 6), nr: str(d.nr, 6), dest: str(d.dest, 60) || "—", via: str(d.via, 300), tm: str(d.tm, 6), tr: str(d.tr, 4), ch: !!d.ch, x: !!d.x, min: Math.max(0, Math.min(999, Math.floor(num(d.min)))), dl: Math.max(0, Math.min(999, Math.round(num(d.dl)))) };
    });
    return o;
  }
  function band(y) {
    var m = M.msg; MSGW = 0;
    if (m && m.t) { G.save(); G.beginPath(); G.rect(0, y, CW, 22); G.clip(); G.font = "600 15px " + F; MSGW = G.measureText(m.t).width;
      if (MSGW <= CW - 4) txt(m.t, 2, y + 15, 15, m.red ? RD : AM, "left", 600);
      else { var x = CW - (B.off % (MSGW + CW)); txt(m.t, x, y + 15, 15, m.red ? RD : AM, "left", 600); }
      G.restore(); }
    if (M.snow && M.size !== "2" && MSGW <= CW - 4) snowLED(y, MSGW ? MSGW + 14 : 4);
  }
  /* sneeuwvlokjes van witte lampjes in het lege deel van de onderste balk (ingepland in HS Net) */
  var FLK = [[".X.X.", "..X..", "XXXXX", "..X..", ".X.X."], ["X...X", ".X.X.", "..X..", ".X.X.", "X...X"], ["..X..", ".XXX.", "XX.XX", ".XXX.", "..X.."]];
  function snowLED(y, x0) {
    var x1 = CW - 4; if (x1 - x0 < 16) return; var L0 = Math.round(x0 * S), L1 = Math.round(x1 * S), T0 = Math.round(y * S), T1 = Math.round((y + 22) * S), hh = T1 - T0, n = Math.min(12, 2 + M.snow * 2 + Math.floor((L1 - L0) / 90));
    G.save(); G.setTransform(1, 0, 0, 1, 0, 0); G.fillStyle = WH;
    for (var i = 0; i < n; i++) { var fx = L0 + 3 + Math.floor(((i * .618 + .13) % 1) * (L1 - L0 - 8)), sp = 1 + (i % 3) * .5, fy = T0 - 6 + Math.floor((B.sn / 8 * sp + i * 11) % (hh + 8)), P = FLK[i % 3];
      for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) if (P[r][c] === "X") { var yy = fy + r; if (yy >= T0 && yy < T1) G.fillRect(fx + c, yy, 1, 1); } }
    G.restore();
  }
  function paint() {
    G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, C, R); G.setTransform(S, 0, 0, S, 0, 0); B.need = 0; head(); dots(22);
    var big = M.size !== "2", n = big ? 4 : 2, rows = (M.rows || []).slice(0, n);
    if (!rows.length) txt(M.none || "", CW / 2, 48, 15, AM, "center", 600);
    rows.forEach(function (d, i) { row(26 + i * 22, d, big); });
    if (big) { dots(113); band(114); }
  }
  function render(full) {
    if (!CV || !M || !G || !C || !R) return;
    try { render0(full); ERRN = 0; } catch (e) { if (++ERRN === 1 && w.console) console.warn("HSDot", e); PREV = null; }
  }
  function render0(full) {
    paint(); var d = G.getImageData(0, 0, C, R).data, X = CV.getContext("2d"), p = P, r = p * .43;
    if (full || !PREV) { X.fillStyle = "#070908"; X.fillRect(0, 0, CV.width, CV.height); PREV = new Int32Array(C * R).fill(-1); }
    for (var y = 0; y < R; y++) for (var x = 0; x < C; x++) {
      var i = (y * C + x) * 4, on = d[i + 3] > 100, k = on ? (d[i] << 16 | d[i + 1] << 8 | d[i + 2]) : 0, j = y * C + x; if (PREV[j] === k) continue; PREV[j] = k;
      var cx = x * p + p / 2, cy = y * p + p / 2; X.fillStyle = "#070908"; X.fillRect(x * p, y * p, p, p);
      if (on) { var q = near(d[i], d[i + 1], d[i + 2]); X.fillStyle = "rgba(" + q + ",.22)"; X.beginPath(); X.arc(cx, cy, p * .5, 0, 7); X.fill(); X.fillStyle = "rgb(" + q + ")"; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.fill(); }
      else { X.fillStyle = "rgba(200,210,255,.035)"; X.beginPath(); X.arc(cx, cy, r * .8, 0, 7); X.fill(); }
    }
  }
  function size() {
    if (!CV) return; var big = M && M.size !== "2"; CW = big ? 360 : 300; RH = big ? 136 : 72;
    CV.style.width = ""; var rc = CV.getBoundingClientRect(); if (!rc.width) { WANT = 1; return; } /* verborgen: later meten (ResizeObserver) */ WANT = 0; var dpr = Math.min(3, w.devicePixelRatio || 1), W = Math.max(300, rc.width * dpr), kk = CV.clientWidth ? rc.width / CV.clientWidth : 1; /* het bord staat in een geschaalde #stage */
    /* lampje van ongeveer 2,6 beeldpunten: fijn genoeg om goed te lezen; minstens 1,3 keer zoveel lampjes als het ontwerp */
    var pp = Math.max(2, Math.round(2.6 * dpr)); if (W / pp < CW * 1.3) pp = Math.max(2, Math.floor(W / (CW * 1.3)));
    C = Math.floor(W / pp); S = C / CW; R = Math.round(RH * S);
    var g = document.createElement("canvas"); g.width = C; g.height = R; G = g.getContext("2d", { willReadFrequently: true });
    P = pp; CV.width = P * C; CV.height = P * R; CV.style.width = (P * C / dpr / (kk || 1)) + "px"; /* hele pixels per lampje: geen restjes bij het opnieuw tekenen */ PREV = null; render(true);
  }
  function mount(el) {
    EL = el; el.innerHTML = '<div class="dm-case"><div class="dm-scr"><canvas></canvas></div><svg class="dm-lg" viewBox="0 0 48 30" aria-hidden="true"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg><img class="dm-lg dm-ns" src="images/ns-logo-wit.png" alt="" hidden><span class="dm-br"></span></div>';
    CV = el.querySelector("canvas");
    var im = el.querySelector("img.dm-ns"); if (im) im.onerror = function () { im.remove(); EL && EL.classList.add("dm-nolg"); }; /* logo kwijt: alleen de naam */
    var RM = w.matchMedia && w.matchMedia("(prefers-reduced-motion: reduce)").matches;
    clearInterval(PH); clearInterval(TICK);
    TICK = setInterval(function () {
      if (!M || document.hidden) return; /* tab op de achtergrond: niets doen */ var ch = false; B.t++;
      if (B.ph % 2 === 0) { if (B.t >= 100) { B.ph++; B.t = 0; B.vo = 0; ch = true; } }
      else { B.vo++; var end = RM ? 100 : Math.max(100, 40 + B.need / .8 + 35); /* kort stil aan het eind, dan weer de bestemming */ if (B.t >= end) { B.ph++; B.t = 0; B.vo = 0; ch = true; } else if (!RM && B.need > 0 && B.vo > 40 && (B.vo - 40) * .8 <= B.need + 1) ch = true; }
      if (!RM && M.size !== "2" && M.msg && MSGW > CW - 4) { B.off++; ch = true; }
      if (!RM && M.snow && M.size !== "2") { B.sn = (B.sn || 0) + 1; if (B.sn % 8 === 0) ch = true; }
      if (ch) render();
    }, 40);
    /* één keer luisteren, ook als mount() opnieuw wordt aangeroepen */
    if (!w.__hsdotL) { w.__hsdotL = 1;
      var rs = 0; w.addEventListener("resize", function () { clearTimeout(rs); rs = setTimeout(size, 80); });
      document.addEventListener("visibilitychange", function () { if (!document.hidden && M) { PREV = null; render(true); } });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { PREV = null; if (M) size(); }); /* Outfit later geladen: opnieuw tekenen */
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { if (M) render(true); }); }
    if (RO) RO.disconnect(); if (w.ResizeObserver) { var lw = 0; RO = new ResizeObserver(function (e) { var cw = Math.round(e[0].contentRect.width); if (cw && (cw !== lw || WANT)) { lw = cw; size(); } }); RO.observe(el); }
  }
  function set(m) {
    m = clean(m); var sig = JSON.stringify(m); if (sig === SIG && G) return; /* niets veranderd: niets doen */ SIG = sig;
    var resize = !M || M.size !== m.size || !G || WANT; M = m; if (EL) EL.className = "dm-wrap dm-" + (m.size === "2" ? "s" : "l");
    var br = EL && EL.querySelector(".dm-br"); if (br) br.textContent = m.brand || "";
    /* NS-station: het NS-logo (wit) in plaats van het HS-logo */
    if (EL) { var ns = m.logo === "ns", sv = EL.querySelector("svg.dm-lg"), im = EL.querySelector("img.dm-ns"); if (sv) sv.style.display = ns ? "none" : ""; if (im) im.hidden = !ns; EL.classList.toggle("dm-nsb", ns); }
    if (resize) size(); else render();
  }
  w.HSDot = { mount: mount, set: set, size: size, model: function () { return M; }, clean: clean, _paint: function () { return G; } };
})(window);
