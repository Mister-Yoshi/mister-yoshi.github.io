/* HS Halbord (ontwerp C): groot vertrekbord in Belgische stijl voor HS Reisinformatie (m=hb). Twee panelen met elk 8 treinen,
   een vakje per letter: tijd met de vertraging eronder (+0H05), bestemming met de via eronder, trein en een groot spoorvak.
   Het bericht van het informatiebord staat op de laatste plek van het rechterpaneel (rood = storing) en wisselt om de 8 s van pagina.
   Getekend op één canvas van 1600×900. Uitvoering sk: "" = Led (5×7-punten uit hs-tekstbord.js), "s" = Klapbord (na de eerste
   stand met treinen klappen alleen de veranderde vakjes om; niet bij prefers-reduced-motion).
   Gebruik: HSHal.mount(el); HSHal.set({ sk, lang, name, rows: [{tm, dest, via: [namen], k, tr, ch, x, dl}], msg: {t, red} | null, none, logo: "hs"|"ns" })
   HSHal.model() geeft wat er op het bord staat (voor de tests). */
(function () {
  "use strict";
  var ROWS = 8, ML = 3, MC = 44, DC = 22, VC = 34, KC = 4, ROT = 8000, Wd = 1600, Hg = 900;
  var AM = "#ffbe1a", RD = "#ff4a34", WH = "#f6f3ea", AB = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:+";
  var el = null, cv = null, x = null, S = 1, st = { lang: "nl", rows: [], msg: null, none: "", logo: "hs", name: "" };
  var cache = {}, cur = {}, prev = {}, t0 = 0, raf = 0, busy = false, seen = false, pg = 0, pgT = 0, tmr = 0, sig = "";
  function T(nl, fr, de) { return st.lang === "fr" ? fr : st.lang === "de" ? de : nl; }
  function norm(t) {
    return String(t || "").replace(/ß/g, "SS").replace(/[Ææ]/g, "AE").replace(/[Œœ]/g, "OE").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘´`]/g, "'").replace(/[“”„«»]/g, "\"").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/→/g, ">").replace(/·/g, "-").replace(/\s+/g, " ").trim().toUpperCase();
  }
  function wrap(t, cols) {
    var out = [], c = "";
    norm(t).split(" ").forEach(function (w) {
      while (w.length > cols) { if (c) { out.push(c); c = ""; } out.push(w.slice(0, cols)); w = w.slice(cols); }
      if (!w) return;
      if (!c) c = w; else if (c.length + 1 + w.length <= cols) c += " " + w; else { out.push(c); c = w; }
    });
    if (c) out.push(c);
    return out;
  }
  function dest(s) { s = norm(s); if (s.length > DC) s = s.replace(" AAN DEN ", " A/D ").replace(" HOLLANDS SPOOR", " HS").replace(/ CENTRAAL$/, " C."); return s.slice(0, DC).trim(); }
  /* via: alleen hele namen, zo veel als er passen */
  function viaTx(L) { var s = ""; (L || []).some(function (n) { var t = s ? s + ", " + norm(n) : "VIA " + norm(n); if (t.length > VC) return true; s = t; return false; }); return s; }
  function dlTx(m) { return m > 0 ? "+" + Math.floor(m / 60) + "H" + (m % 60 < 10 ? "0" : "") + (m % 60) : ""; }
  function klap() { return st.sk === "s"; }

  /* één vakje als plaatje (bewaard per teken, maat en kleur) */
  function cell(ch, w, h, col, bg) {
    var k = [ch, w.toFixed(1), h, col, bg].join("|"); if (cache[k]) return cache[k];
    var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * S)); c.height = Math.max(1, Math.round(h * S)); var g = c.getContext("2d"); g.scale(c.width / w, c.height / h);
    if (!klap()) {
      g.fillStyle = { t: "#1c0f0a", s: "#0a2413", l: "#260a09", k: "#1d160a", m: "#15120c" }[bg]; g.fillRect(0, 0, w, h);
      var F = (window.HSTekst && HSTekst.F) || {}, L = F[ch] || F[" "] || [], p = w / 6, q = Math.min(p * 1.3, (h - 3) / 7.2), oy = (h - 6 * q) / 2;
      for (var r = 0; r < 7; r++) for (var i = 0; i < 5; i++) {
        var on = (L[r] || "")[i] === "1"; g.beginPath(); g.ellipse(p + i * p, oy + r * q, p * .43, q * .43, 0, 0, 7);
        g.shadowBlur = on ? p * 1.2 * S : 0; g.shadowColor = col; g.fillStyle = on ? col : "rgba(255,255,255,.045)"; g.fill();
      }
    } else {
      var a = bg === "s" ? ["#1a5a30", "#11431f", "#0d3719", "#124823"] : ["#3b3b3e", "#2a2a2d", "#1f1f22", "#2b2b2e"], f = g.createLinearGradient(0, 0, 0, h);
      f.addColorStop(0, a[0]); f.addColorStop(.49, a[1]); f.addColorStop(.5, a[2]); f.addColorStop(1, a[3]); g.fillStyle = f; rr(g, .5, .5, w - 1, h - 1, Math.min(3, w * .12)); g.fill();
      if (ch !== " ") {
        g.font = "600 " + (h * .86) + "px 'Barlow Condensed','Arial Narrow',Outfit,sans-serif";
        var z = Math.min(1, (w - 2.5) / g.measureText("M").width * 1.16), tw = g.measureText(ch).width * z; if (tw > w - 3) z *= (w - 3) / tw;
        g.save(); g.translate(w / 2, h / 2 + h * .03); g.scale(z, 1); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(ch, 0, 0); g.restore();
      }
      g.fillStyle = "rgba(0,0,0,.85)"; g.fillRect(0, h / 2 - .7, w, 1.4); g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(.5, h / 2 + .7, w - 1, .7);
      g.fillStyle = "#000"; g.fillRect(0, h * .44, 1.3, h * .12); g.fillRect(w - 1.3, h * .44, 1.3, h * .12);
    }
    return (cache[k] = c);
  }
  function rr(g, a, b, w, h, r) { g.beginPath(); g.moveTo(a + r, b); g.arcTo(a + w, b, a + w, b + h, r); g.arcTo(a + w, b + h, a, b + h, r); g.arcTo(a, b + h, a, b, r); g.arcTo(a, b, a + w, b, r); g.closePath(); }
  /* een rij van n vakjes met tekst s; id = plek op het bord */
  function put(id, s, n, px, py, w, h, col, bg, mid) {
    s = norm(s).slice(0, n); if (mid) while (s.length < Math.ceil((n + s.replace(/^ +/, "").length) / 2)) s = " " + s; while (s.length < n) s += " ";
    var old = prev[id] ? prev[id].s : s, e = Date.now() - t0;
    for (var i = 0; i < n; i++) {
      var ch = s[i];
      if (old[i] !== ch && e < 260 + ((i * 37) % 11) * 55) { busy = true; ch = e < 65 ? old[i] : AB[(Math.max(0, AB.indexOf(ch)) + Math.floor(e / 65) * 7 + i * 5) % AB.length]; }
      x.drawImage(cell(ch, w - 1.6, h, col, bg), px + i * w, py, w - 1.6, h);
    }
    cur[id] = { s: s, red: col === RD };
  }
  function text(s, a, b, size, w, al, c, mx) { x.font = w + " " + size + "px Outfit,system-ui,sans-serif"; if (mx) { var m = x.measureText(s).width; if (m > mx) x.font = w + " " + (size * mx / m) + "px Outfit,system-ui,sans-serif"; } x.textAlign = al; x.textBaseline = "middle"; x.fillStyle = c; x.fillText(s, a, b); }
  function logo(a, b) {
    if (st.logo === "ns") { x.fillStyle = "#ffc917"; rr(x, a, b + 4, 72, 42, 7); x.fill(); text("NS", a + 36, b + 26, 28, 800, "center", "#003082"); return; }
    x.save(); x.translate(a, b); x.scale(1.6, 1.6);
    [[10, 22, 14, 2, "#ff4136"], [24, 36, 28, 16, "#4d7cff"], [38, 46, 38, 30, "#a5a8ab"]].forEach(function (k) { x.beginPath(); x.moveTo(k[0], 2); x.lineTo(k[1], 2); x.lineTo(k[2], 28); x.lineTo(k[3], 28); x.closePath(); x.fillStyle = k[4]; x.fill(); });
    x.restore();
  }
  function clock(a, b, r) {
    var d = new Date(), h = d.getHours(), m = d.getMinutes(); x.fillStyle = "#f4f4f2"; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.strokeStyle = "#14161b";
    function ln(q, f, t, w) { x.lineWidth = w; x.beginPath(); x.moveTo(a + Math.sin(q) * r * f, b - Math.cos(q) * r * f); x.lineTo(a + Math.sin(q) * r * t, b - Math.cos(q) * r * t); x.stroke(); }
    for (var i = 0; i < 60; i++) ln(i * Math.PI / 30, .92, i % 5 ? .86 : .72, r * (i % 5 ? .025 : .07));
    ln((h + m / 60) / 6 * Math.PI, -.14, .55, r * .1); ln(m / 30 * Math.PI, -.14, .84, r * .075);
  }
  function pages() { var m = st.msg, L = m && m.t ? wrap(m.t, MC) : [], o = []; for (var i = 0; i < L.length; i += ML) o.push(L.slice(i, i + ML)); return o; }
  function paint() {
    var led = !klap(), B = led ? AM : WH, TC = led ? AM : "#ffd34a", V = led ? "#f0dfb4" : "#cfd0d4", P = pages(), R = st.rows || [], rh = 47, vh = 31;
    if (pg >= P.length) pg = 0; cur = {}; busy = false;
    x.setTransform(cv.width / Wd, 0, 0, cv.height / Hg, 0, 0);
    var g = x.createLinearGradient(0, 0, 0, Hg); g.addColorStop(0, "#2a2d35"); g.addColorStop(1, "#15171b"); x.fillStyle = g; x.fillRect(0, 0, Wd, Hg);
    for (var p = 0; p < 2; p++) {
      var X = 8 + p * 796, c0 = X + 20, c1 = c0 + 107, c2 = c1 + DC * 20 + 11, c3 = c2 + KC * 17 + 11, sw = (X + 768 - c3) / 3;
      x.fillStyle = led ? "#b9bcc2" : "#3a3a3d"; rr(x, X, 8, 788, 884, 8); x.fill(); x.fillStyle = led ? "#050506" : "#101011"; x.fillRect(X + 7, 15, 774, 870);
      logo(X + 22, 30); text(T("Vertrek", "Départ", "Abfahrt"), X + 110, 56, 50, 800, "left", "#f2f3f6");
      if (p) clock(X + 732, 58, 38); else text(st.name || "", X + 766, 57, 28, 600, "right", "#c9ccd4", 430);
      var hd = heads(); text(hd[0], c0, 115, 16, 600, "left", "#a9adb8"); text(hd[1], c1, 115, 16, 600, "left", "#a9adb8"); text(hd[2], c2, 115, 16, 600, "left", "#a9adb8"); text(hd[3], c3 + 1.5 * sw, 115, 16, 600, "center", "#a9adb8");
      for (var r = 0; r < ROWS; r++) {
        var y = 130 + r * 94, q = p * ROWS + r, d = R[q];
        if (P.length && q === ROWS * 2 - 1) { for (var j = 0; j < ML; j++) put("m" + j, P[pg][j] || "", MC, c0, y + j * 28.5, 748 / MC, 27, st.msg.red ? RD : B, "m"); continue; }
        var no = !d && !q && !R.length && st.none ? wrap(st.none, DC) : null, e = d || { tm: "", dest: "", k: "", tr: "", dl: 0 }, red = e.x ? RD : 0;
        put(q + "t", e.tm, 5, c0, y, 19, rh, red || TC, "t"); put(q + "l", e.x ? "" : dlTx(e.dl || 0), 5, c0, y + rh + 3, 19, vh, RD, "l");
        put(q + "d", no ? no[0] : dest(e.dest), DC, c1, y, 20, rh, red || B, "t");
        put(q + "v", no ? no.slice(1).join(" ") : e.x ? T("Rijdt niet", "Supprimé", "Ausfall") : viaTx(e.via), VC, c1, y + rh + 3, DC * 20 / VC, vh, red || V, "t");
        put(q + "k", String(e.k || ""), KC, c2, y, 17, rh, red || B, "k"); put(q + "z", "", KC, c2, y + rh + 3, 17, vh, B, "k");
        put(q + "s", e.x ? "X" : e.tr, 3, c3, y, sw, rh + 3 + vh, red || (e.ch ? RD : B), e.x ? "l" : "s", true);
      }
    }
  }
  function heads() { return T(["Uur", "Bestemming", "Trein", "Spoor"], ["Heure", "Destination", "Train", "Voie"], ["Zeit", "Ziel", "Zug", "Gleis"]); }
  function step() { raf = 0; if (!el) return; paint(); if (busy) raf = requestAnimationFrame(step); else prev = cur; }
  /* alleen tekenen als er iets veranderd is (stand, minuut, pagina of maat) */
  function render(force) {
    if (!el) return;
    var r = el.getBoundingClientRect(), s = Math.round(Math.max(.75, Math.min(2.5, (r.width || Wd) / Wd * (window.devicePixelRatio || 1))) * 20) / 20, n = pages().length, now = new Date();
    if (s !== S || cv.width !== Math.round(Wd * s)) { S = s; cache = {}; cv.width = Math.round(Wd * s); cv.height = Math.round(Hg * s); force = true; }
    var k = JSON.stringify([st, pg, now.getHours(), now.getMinutes()]); if (k === sig && !force) return; sig = k;
    el.dataset.pages = String(n); el.dataset.sk = klap() ? "s" : "";
    var mv = klap() && seen && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); t0 = mv ? Date.now() : 0; if (st.rows && st.rows.length) seen = klap();
    if (raf) { cancelAnimationFrame(raf); raf = 0; } step();
    cv.setAttribute("aria-label", T("Vertrek", "Départ", "Abfahrt") + " " + (st.name || "") + ": " + ((st.rows || []).slice(0, 5).map(function (d) { return d.tm + " " + d.dest + (d.x ? " " + T("rijdt niet", "supprimé", "fällt aus") : ", " + T("spoor", "voie", "Gleis") + " " + d.tr + (d.dl ? ", " + dlTx(d.dl) : "")); }).join("; ") || st.none || "") + (st.msg && st.msg.t ? ". " + st.msg.t : ""));
  }
  function tick() { var n = pages().length; if (n > 1 && Date.now() - pgT >= ROT) { pg = (pg + 1) % n; pgT = Date.now(); } render(); }
  window.HSHal = {
    mount: function (e) {
      el = e; e.innerHTML = ""; cv = document.createElement("canvas"); cv.setAttribute("role", "img"); cv.style.cssText = "display:block;width:100%;height:100%"; e.appendChild(cv); x = cv.getContext("2d");
      pgT = Date.now(); if (!tmr) { tmr = setInterval(tick, 1000); window.addEventListener("resize", function () { render(); }); }
      if (document.fonts && document.fonts.load) Promise.all(["600 40px 'Barlow Condensed'", "800 40px Outfit", "600 20px Outfit"].map(function (f) { return document.fonts.load(f); })).then(function () { cache = {}; render(true); }).catch(function () {});
    },
    set: function (o) {
      var old = st.msg && st.msg.t, sk = st.sk; st = Object.assign({}, st, o || {});
      if (st.sk !== sk) { cache = {}; prev = {}; seen = false; }
      if ((st.msg && st.msg.t) !== old) { pg = 0; pgT = Date.now(); }
      render();
    },
    /* wat er op het bord staat: rijen met de tekst per vak (spaties eraf) en welke vakken rood zijn */
    model: function () {
      var o = [], f = function (q, k) { return ((cur[q + k] || {}).s || "").trim(); }, h = function (q, k) { return !!(cur[q + k] || {}).red; };
      for (var q = 0; q < ROWS * 2; q++) if (cur[q + "t"]) o.push({ tm: f(q, "t"), dl: f(q, "l"), dest: f(q, "d"), via: f(q, "v"), k: f(q, "k"), tr: f(q, "s"), red: { tm: h(q, "t"), dest: h(q, "d"), tr: h(q, "s") } });
      return { title: T("Vertrek", "Départ", "Abfahrt"), heads: heads(), name: st.name, rows: o, msg: cur.m0 ? [0, 1, 2].map(function (j) { return f("m", j); }) : null, msgRed: h("m", 0), pages: pages().length, none: st.none, sk: klap() ? "s" : "", moving: busy };
    },
    _dl: dlTx, _via: viaTx
  };
})();
