/* HS-Diensten – Treinontwerp (alleen beheerder).
   Eigen kleurstellingen voor HS-treinen, opgebouwd uit lagen op het getekende zijaanzicht van HS Materieel (zelfde vormen).
   Lagen (boven = voor): bak (altijd onderaan), dak, onderkant, ramen, deuren, band (recht/schuin/golf, hele trein/kop/midden),
   vlak, tekst en logo. Ontwerpen staan in de Worker (?hsontwerp, HsKern "hsontwerp", alleen de beheerder slaat op);
   het ontwerp waaraan je werkt ook op dit apparaat (localStorage hs_ontwerp). Downloaden als PNG of SVG (letter ingebed).
   Nodig op de pagina: $, TX, esc, PERM, HS.logo, TRAIN_API, TOK. */
(function () {
  "use strict";
  /* eenarmige stroomafnemer: voetstuk met isolatoren op het dak, onderarm naar de knik, bovenarm terug, sleepstuk tegen de rijdraad (y 86) */
  function panto(px, top) {
    var yb = top - 10, hy = 88, kx = px + 56, ky = hy + (yb - hy) * 0.5, hx = px - 6, s = "";
    s += '<rect x="' + (px - 30) + '" y="' + (top - 6) + '" width="7" height="6" rx="1.5" fill="#a7896a"/><rect x="' + (px + 22) + '" y="' + (top - 6) + '" width="7" height="6" rx="1.5" fill="#a7896a"/>';
    s += '<rect x="' + (px - 36) + '" y="' + (yb - 1) + '" width="72" height="5" rx="2" fill="#6b7385"/>';
    s += '<path d="M' + (px - 22) + ' ' + yb + ' L' + kx + ' ' + ky.toFixed(1) + '" stroke="#8f98ad" stroke-width="6" stroke-linecap="round"/>';
    s += '<path d="M' + (px - 8) + ' ' + yb + ' L' + ((px - 22 + kx) / 2).toFixed(1) + ' ' + ((yb + ky) / 2).toFixed(1) + '" stroke="#6b7385" stroke-width="2.5" stroke-linecap="round"/>';
    s += '<path d="M' + kx + ' ' + ky.toFixed(1) + ' L' + hx + ' ' + (hy + 7) + '" stroke="#b3bacb" stroke-width="4" stroke-linecap="round"/><circle cx="' + kx + '" cy="' + ky.toFixed(1) + '" r="4" fill="#6b7385"/>';
    s += '<path d="M' + (hx - 8) + ' ' + (hy + 7) + ' L' + (hx - 14) + ' ' + (hy + 2) + ' M' + (hx + 8) + ' ' + (hy + 7) + ' L' + (hx + 14) + ' ' + (hy + 2) + '" stroke="#9aa3b8" stroke-width="2.5" stroke-linecap="round"/>';
    s += '<path d="M' + (hx - 36) + ' ' + (hy + 9) + ' q-9 -1 -12 -8 M' + (hx + 36) + ' ' + (hy + 9) + ' q9 -1 12 -8" stroke="#c7cedc" stroke-width="3" fill="none" stroke-linecap="round"/>';
    s += '<rect x="' + (hx - 36) + '" y="' + hy + '" width="72" height="4" rx="2" fill="#e3e7ef"/><rect x="' + (hx - 32) + '" y="' + (hy + 6) + '" width="64" height="3" rx="1.5" fill="#c7cedc"/>';
    return s;
  }
  /* vormen zoals in hs-materieel.js: f = neus, dd = dubbeldeks, pan = pantograaf, mid = aandrijfmodule (GTW) */
  var SH = { icng: { f: "ic", pan: 1 }, icng8: { f: "ic", pan: 1 }, nimbus: { f: "hst", pan: 1 }, tgvr: { f: "hst", pan: 1 }, tgvd: { f: "hst", dd: 1, pan: 1 }, icmm: { f: "kop", pan: 1 },
    mr08: { f: "spr", pan: 1 }, mr80: { f: "box", pan: 1 }, slt: { f: "spr", pan: 1 }, sng: { f: "spr", pan: 1 }, flirt: { f: "spr", pan: 1 },
    gtw26: { f: "spr", mid: 1 }, gtw28: { f: "spr", mid: 1 }, wink: { f: "spr", mid: 1, pan: 1 } };
  var ORDER = ["icng", "icng8", "nimbus", "tgvr", "tgvd", "icmm", "mr08", "mr80", "slt", "sng", "flirt", "gtw26", "gtw28", "wink"];
  var TYN = { icng: "ICNG 5", icng8: "ICNG 8", nimbus: "Nimbus TGV", tgvr: "TGV Réseau", tgvd: "TGV Duplex", icmm: "ICMm", mr08: "MR08", mr80: "MR80", slt: "SLT", sng: "SNG", flirt: "FLIRT", gtw26: "GTW 2/6", gtw28: "GTW 2/8", wink: "WINK" };
  var PAL = ["#ff4136", "#4d7cff", "#a5a8ab", "#ffc917", "#1fd38a", "#b980ff", "#ffffff", "#e9ecf2", "#16202f", "#0b0f1a", "#c8102e", "#1f4e8c", "#b3121f", "#0f6b3a"];
  var KIND = { bak: ["Bak", "Caisse", "Wagenkasten"], dak: ["Dak", "Toit", "Dach"], onder: ["Onderkant", "Bas de caisse", "Unterseite"], ramen: ["Ramen", "Fenêtres", "Fenster"], deur: ["Deuren", "Portes", "Türen"],
    band: ["Band", "Bande", "Band"], vlak: ["Vlak", "Aplat", "Fläche"], tekst: ["Tekst", "Texte", "Text"], logo: ["Logo", "Logo", "Logo"] };
  var S = { d: null, sel: 0, ci: 0, list: [], hist: [], dirty: false, busy: false }, FB = "", FL = null;
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function kn(k) { var a = KIND[k] || [k, k, k]; return L3(a[0], a[1], a[2]); }
  function tok() { return typeof TOK !== "undefined" ? TOK : ""; }
  function tyName(k) { var T = window.HS && HS.net && HS.net.TYPES; return (T && T[k] && T[k].n) || TYN[k] || k; }
  function toast(t, bad) { var e = $("tots"); if (!e) return; e.textContent = t; e.style.color = bad ? "#ff8a80" : "#1fd38a"; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); }
  function std() { return { id: "", nm: L3("Standaard HS", "Standard CFH", "Standard HE"), ty: "icng", L: [{ k: "logo", v: 1, at: "onder", st: "drie" }, { k: "ramen", v: 1, c: "#141b2c" }, { k: "deur", v: 1, c: "#b8bfcc" },
    { k: "band", v: 1, cs: ["#c8102e", "#1f4e8c", "#1f4e8c"], y: 50, h: 100, vl: "schuin", w: "kop" }, { k: "onder", v: 1, c: "#1e2436", h: 26 }, { k: "bak", v: 1, c: "#e9ecf2" }] }; }
  function NEW(k) { return { band: { k: "band", v: 1, cs: ["#ffc917", "#ff4136", "#4d7cff"], y: 72, h: 18, vl: "recht", w: "heel" }, vlak: { k: "vlak", v: 1, c: "#4d7cff", x0: 62, x1: 82, y0: 0, y1: 100, sk: 30 },
    tekst: { k: "tekst", v: 1, t: L3("Naam", "Nom", "Name"), c: "#ffffff", s: 30, x: 30, y: 62, it: 1 }, dak: { k: "dak", v: 1, c: "#1e2436", h: 22 }, onder: { k: "onder", v: 1, c: "#1e2436", h: 26 },
    ramen: { k: "ramen", v: 1, c: "#141b2c" }, deur: { k: "deur", v: 1, c: "#b8bfcc" }, logo: { k: "logo", v: 1, at: "onder", st: "drie" } }[k]; }
  function keep() { try { localStorage.setItem("hs_ontwerp", JSON.stringify({ d: S.d, dirty: S.dirty })); } catch (e) {} }
  (function () { try { var o = JSON.parse(localStorage.getItem("hs_ontwerp") || "null"); if (o && o.d && Array.isArray(o.d.L) && o.d.L.length) { S.d = o.d; S.dirty = !!o.dirty; } } catch (e) {} })();

  /* ---------- tekenen ---------- */
  function shapeOf(ty) {
    var o = SH[ty] || SH.icng, dd = !!o.dd, top = dd ? 118 : 160, bot = 292, H = bot - top, noseL = { hst: 250, ic: 120, kop: 95, spr: 46, box: 22 }[o.f] || 80, front = 1080, x0 = front - noseL, nose;
    /* hogesnelheid: motorwagen voorop zonder reizigers (pc0 = begin), lager dan dubbeldeks rijtuigen (pT) */
    var pc = o.f === "hst", pc0 = front - 480, pT = pc && dd ? 142 : top, pH = bot - pT;
    if (o.f === "hst") nose = "M" + x0 + " " + pT + " C" + (x0 + 120) + " " + pT + " " + (front - 20) + " " + (pT + pH * 0.45) + " " + front + " " + (bot - 26) + " L" + (front - 6) + " " + bot + " L" + x0 + " " + bot + " Z";
    else if (o.f === "ic") nose = "M" + x0 + " " + top + " C" + (x0 + 70) + " " + top + " " + (front - 4) + " " + (top + 26) + " " + front + " " + (top + H * 0.55) + " L" + front + " " + bot + " L" + x0 + " " + bot + " Z";
    else if (o.f === "kop") nose = "M" + x0 + " " + (top + 4) + " C" + (x0 + 40) + " " + (top - 8) + " " + (front - 10) + " " + (top + 40) + " " + front + " " + (top + H * 0.62) + " L" + (front - 2) + " " + bot + " L" + x0 + " " + bot + " Z";
    else nose = "M" + x0 + " " + top + " Q" + (front - 6) + " " + top + " " + front + " " + (top + 30) + " L" + front + " " + bot + " L" + x0 + " " + bot + " Z";
    return { o: o, dd: dd, top: top, bot: bot, H: H, noseL: noseL, front: front, x0: x0, nose: nose, pc: pc, pc0: pc0, pT: pT, pH: pH };
  }
  var LX = -10; /* linkerkant van de trein; bij Achtergronden langer (meer rijtuigen) */
  function xr(g, w) { var k = g.x0 - 560; return w === "kop" ? [k, g.front + 20] : w === "midden" ? [LX, k] : [LX, g.front + 20]; }
  function layer(x, g) {
    var t = g.top, b = g.bot, H = g.H, h = "", R, y0, y1, i;
    switch (x.k) {
      case "bak": return '<rect x="' + LX + '" y="' + t + '" width="' + (g.front + 20 - LX - 10) + '" height="' + H + '" fill="' + x.c + '"/>';
      case "dak": return '<rect x="' + LX + '" y="' + t + '" width="' + (g.front + 20 - LX - 10) + '" height="' + x.h + '" fill="' + x.c + '"/>' + (g.pT !== t ? '<rect x="' + g.pc0 + '" y="' + g.pT + '" width="' + (g.front - g.pc0 + 20) + '" height="' + x.h + '" fill="' + x.c + '"/>' : "");
      case "onder": return '<rect x="' + LX + '" y="' + (b - x.h) + '" width="' + (g.front + 20 - LX - 10) + '" height="' + x.h + '" fill="' + x.c + '"/>';
      case "ramen":
        var wE = g.pc ? g.pc0 - 70 : g.x0 - 40; (g.dd ? [t + 26, t + 92] : [t + 30]).forEach(function (ry) { for (var wx = -20 - 74 * Math.ceil((-10 - LX) / 74); wx < wE; wx += 74) h += '<rect x="' + wx + '" y="' + ry + '" width="62" height="' + (g.dd ? 40 : 46) + '" rx="6" fill="' + x.c + '"/>'; });
        if (g.o.f === "hst") { var q = g.pT; h += '<path d="M' + (g.x0 + 30) + ' ' + (q + 4) + ' C' + (g.x0 + 130) + ' ' + (q + 4) + ' ' + (g.front - 60) + ' ' + (q + 30) + ' ' + (g.front - 40) + ' ' + (q + 52) + ' L' + (g.x0 + 40) + ' ' + (q + 44) + ' Z" fill="' + x.c + '"/><rect x="' + (g.x0 - 56) + '" y="' + (q + 24) + '" width="22" height="24" rx="3" fill="' + x.c + '"/>'; }
        else h += '<path d="M' + (g.x0 + 10) + ' ' + (t + 26) + ' L' + (g.front - 8) + ' ' + (t + 26 + (g.o.f === "spr" || g.o.f === "box" ? 0 : 18)) + ' L' + (g.front - 4) + ' ' + (t + 76) + ' L' + (g.x0 + 10) + ' ' + (t + 76) + ' Z" fill="' + x.c + '"/>';
        return h;
      case "deur":
        for (var dx = g.pc ? g.pc0 : g.x0 - 300; dx > LX - 290; dx -= 300) h += (g.pc && dx === g.pc0 ? "" : '<rect x="' + (dx - 3) + '" y="' + t + '" width="6" height="' + H + '" fill="#0d1222" opacity=".7"/>') + '<rect x="' + (dx - 120) + '" y="' + (t + 14) + '" width="44" height="' + (H - 44) + '" rx="4" fill="' + x.c + '" stroke="#0d1222" stroke-opacity=".4" stroke-width="2"/>';
        if (g.pc) h += '<rect x="' + (g.x0 - 62) + '" y="' + (g.pT + 16) + '" width="34" height="' + (g.pH - 44) + '" rx="4" fill="' + x.c + '" fill-opacity=".35" stroke="#0d1222" stroke-opacity=".45" stroke-width="2"/>';
        return h;
      case "band":
        R = xr(g, x.w); var cs = x.cs && x.cs.length ? x.cs : ["#ff4136"], n = cs.length, th = H * x.h / 100, yc = t + H * x.y / 100; y0 = Math.max(t, yc - th / 2); y1 = Math.min(b, yc + th / 2); var st = (y1 - y0) / n;
        if (x.vl === "recht") cs.forEach(function (c, j) { h += '<rect x="' + R[0] + '" y="' + (y0 + j * st).toFixed(1) + '" width="' + (R[1] - R[0]) + '" height="' + (st + .5).toFixed(1) + '" fill="' + c + '"/>'; });
        else if (x.vl === "golf") cs.forEach(function (c, j) { var a = y0 + j * st, e = a + st + .5, A = 34, L = R[1] - R[0], q = L / 4;
          h += '<path d="M' + R[0] + ' ' + a + ' C' + (R[0] + q) + ' ' + (a - A) + ' ' + (R[0] + q * 1.6) + ' ' + (a + A) + ' ' + (R[0] + L / 2) + ' ' + a + ' S' + (R[0] + q * 3.4) + ' ' + (a - A) + ' ' + R[1] + ' ' + a +
            ' L' + R[1] + ' ' + e + ' C' + (R[1] - q * .6) + ' ' + (e - A) + ' ' + (R[0] + q * 2.4) + ' ' + (e + A) + ' ' + (R[0] + L / 2) + ' ' + e + ' S' + (R[0] + q * .6) + ' ' + (e - A) + ' ' + R[0] + ' ' + e + ' Z" fill="' + c + '"/>'; });
        else { /* schuin: blokken van rechts naar links, zoals de standaard HS-streep vooraan; op de hele trein per bak herhaald */
          var W = [80, 210, 260, 120], sk = (y1 - y0) * 60 / H, ends = x.w === "kop" ? [g.x0 - (g.o.f === "hst" ? 360 : 300) + 90] : [];
          if (!ends.length) for (var e2 = g.x0 - 210; e2 > R[0]; e2 -= 600) ends.push(e2);
          ends.forEach(function (e3) { var r = e3; cs.forEach(function (c, j) { var w = W[j] || 120; h += '<path d="M' + (r - w - sk) + ' ' + y1 + ' L' + (r - w) + ' ' + y0 + ' L' + r + ' ' + y0 + ' L' + (r - sk) + ' ' + y1 + ' Z" fill="' + c + '"' + (j === 2 ? ' opacity=".85"' : '') + '/>'; r -= w; }); });
        }
        return h;
      case "vlak":
        var a1 = g.front * Math.min(x.x0, x.x1) / 100, a2 = g.front * Math.max(x.x0, x.x1) / 100; y0 = t + H * Math.min(x.y0, x.y1) / 100; y1 = t + H * Math.max(x.y0, x.y1) / 100; var s2 = x.sk * (y1 - y0) / H;
        return '<path d="M' + (a1 - s2 / 2) + ' ' + y1 + ' L' + (a1 + s2 / 2) + ' ' + y0 + ' L' + (a2 + s2 / 2) + ' ' + y0 + ' L' + (a2 - s2 / 2) + ' ' + y1 + ' Z" fill="' + x.c + '"/>';
      case "tekst":
        return '<text x="' + (g.front * x.x / 100).toFixed(1) + '" y="' + (t + H * x.y / 100).toFixed(1) + '" font-family="HSOntwerp, Outfit, system-ui, sans-serif" font-weight="800" font-size="' + x.s + '"' + (x.it ? ' font-style="italic"' : '') + ' fill="' + x.c + '">' + esc(x.t) + '</text>';
      case "logo":
        var hl = x.at === "neus", lx = hl ? g.x0 + 34 : g.x0 - 150, ly = hl ? b - 50 : b - 31, lh = hl ? 26 : 17, lw = hl ? 22 : 15, ls = hl ? 14 : 9, lg = hl ? 30 : 21;
        var C = x.st === "wit" ? ["#ffffff", "#ffffff", "#ffffff"] : x.st === "zwart" ? ["#0b0f1a", "#0b0f1a", "#0b0f1a"] : ["#c8102e", "#1f4e8c", "#8b8d8f"];
        for (i = 0; i < 3; i++) h += '<path d="M' + (lx + i * lg) + ' ' + ly + ' l' + ls + ' -' + lh + ' h' + lw + ' l-' + ls + ' ' + lh + ' z" fill="' + C[i] + '"/>';
        return h;
    }
    return "";
  }
  /* het hele zijaanzicht; embed = letter ingebed (voor de download) */
  function svg(d, ty, embed, idp, bare) { /* bare: alleen de trein (geen lucht, bovenleiding of perron), voor Achtergronden */
    LX = bare ? -2410 : -10; try { return svg0(d, ty, embed, idp, bare); } finally { LX = -10; }
  }
  function svg0(d, ty, embed, idp, bare) {
    var g = shapeOf(ty || d.ty), id = "to" + (idp || "m"), o = g.o, t = g.top, b = g.bot, h;
    h = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 20 1200 340" width="2400" height="680" role="img" aria-label="' + esc(d.nm) + '"><defs>' +
      (embed && FB ? '<style>@font-face{font-family:"HSOntwerp";font-weight:800;src:url(data:font/woff2;base64,' + FB + ') format("woff2")}</style>' : "") +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a55"/><stop offset=".65" stop-color="#2d3f74"/><stop offset="1" stop-color="#151f3d"/></linearGradient>' +
      '<linearGradient id="' + id + 'h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>' +
      '<clipPath id="' + id + 'c">' + (g.pc ? '<rect x="' + LX + '" y="' + t + '" width="' + (g.pc0 - 4 - LX - 10) + '" height="' + g.H + '"/><rect x="' + (g.pc0 + 4) + '" y="' + g.pT + '" width="' + (g.x0 - g.pc0 - 3) + '" height="' + g.pH + '"/>' : '<rect x="' + LX + '" y="' + t + '" width="' + (g.x0 - LX) + '" height="' + g.H + '"/>') + '<path d="' + g.nose + '"/></clipPath></defs>' +
      (bare ? "" : '<rect y="20" width="1200" height="340" fill="url(#' + id + 's)"/>');
    if (o.pan && !bare) { for (var p = 60; p < 1200; p += 260) h += '<rect x="' + p + '" y="40" width="7" height="262" fill="#3a4a78"/><rect x="' + (p - 30) + '" y="58" width="70" height="5" fill="#3a4a78"/>';
      h += '<path d="M0 72 H1200" stroke="#5a6aa0" stroke-width="2"/><path d="M0 86 H1200" stroke="#46568a" stroke-width="1.5"/>'; }
    if (!bare) h += '<rect y="300" width="1200" height="80" fill="#0e1630"/><rect y="304" width="1200" height="6" fill="#4b5576"/><rect y="318" width="1200" height="4" fill="#6b7596"/>';
    if (o.pan) h += g.pc ? panto(g.pc0 + 110, g.pT) : panto(g.x0 - 150, t);
    h += '<g clip-path="url(#' + id + 'c)">';
    var L = d.L.slice().reverse(); L.forEach(function (x) { if (x.v !== 0) h += layer(x, g); });
    if (g.pc) for (var gx = g.pc0 + 34; gx < g.x0 - 92; gx += 10) h += '<rect x="' + gx + '" y="' + (g.pT + 20) + '" width="5" height="44" rx="1.5" fill="#0d1222" opacity=".35"/>';
    if (o.mid) { var mx = g.x0 - 640; h += '<rect x="' + mx + '" y="' + (t + 6) + '" width="80" height="' + (g.H - 32) + '" fill="#9aa1ae"/><path d="M' + (mx + 12) + ' ' + (t + 22) + ' h56 M' + (mx + 12) + ' ' + (t + 36) + ' h56" stroke="#6b7385" stroke-width="3"/>'; }
    h += '<rect x="' + LX + '" y="' + t + '" width="' + (g.front + 20 - LX - 10) + '" height="' + g.H + '" fill="url(#' + id + 'h)"/></g>';
    h += '<ellipse cx="' + (g.front - (o.f === "hst" ? 40 : 14)) + '" cy="' + (b - 34) + '" rx="' + (o.f === "hst" ? 26 : 10) + '" ry="5" fill="#cfe3ff"/>';
    var BX = []; if (g.pc) { BX = [g.x0 + 60, g.pc0 + 110]; for (var jx = g.pc0 - 40; jx > LX - 190; jx -= 300) BX.push(jx); } else for (var b0 = g.front - g.noseL * 0.5 - 60; b0 > LX - 190; b0 -= 300) BX.push(b0);
    BX.forEach(function (bx) { h += '<rect x="' + (bx - 70) + '" y="' + (b - 4) + '" width="140" height="14" rx="4" fill="#0b0f1a"/><circle cx="' + (bx - 42) + '" cy="' + (b + 8) + '" r="11" fill="#2a3042"/><circle cx="' + (bx + 42) + '" cy="' + (b + 8) + '" r="11" fill="#2a3042"/>'; });
    return h + "</svg>";
  }
  function font() { if (FB) return Promise.resolve(); if (FL) return FL;
    FL = fetch("fonts/bord/outfit-700.woff2").then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (buf) { var u = new Uint8Array(buf), s = ""; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); FB = btoa(s); });
    FL.catch(function () { FL = null; }); return FL; }
  function png() { var v = svg(S.d, S.d.ty, true); return new Promise(function (res, rej) { var im = new Image(), u = URL.createObjectURL(new Blob([v], { type: "image/svg+xml" }));
    im.onload = function () { var c = document.createElement("canvas"); c.width = 2400; c.height = 680; c.getContext("2d").drawImage(im, 0, 0, 2400, 680); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(); }, "image/png"); };
    im.onerror = function () { URL.revokeObjectURL(u); rej(); }; im.src = u; }); }
  function fname(ext) { return "treinontwerp-" + (S.d.nm || "ontwerp").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + S.d.ty + "." + ext; }
  function dl(b, n) { var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- bewerken ---------- */
  function snap() { S.hist.push(JSON.stringify(S.d)); if (S.hist.length > 60) S.hist.shift(); }
  function ch(fn, noSnap) { if (!noSnap) snap(); fn(S.d); S.dirty = true; keep(); }
  function cur() { return S.d.L[S.sel] || S.d.L[0]; }
  function sumOf(x) {
    switch (x.k) {
      case "band": return x.cs.length + " " + L3("strepen", "bandes", "Streifen") + " · " + ({ recht: L3("recht", "droit", "gerade"), schuin: L3("schuin", "oblique", "schräg"), golf: L3("golf", "vague", "Welle") })[x.vl] + " · " + ({ heel: L3("hele trein", "tout le train", "ganzer Zug"), kop: L3("kop", "avant", "Kopf"), midden: L3("midden", "milieu", "Mitte") })[x.w];
      case "tekst": return x.t + (x.it ? " · " + L3("cursief", "italique", "kursiv") : "");
      case "logo": return (x.at === "neus" ? L3("op de neus", "sur le nez", "auf der Nase") : L3("onder de ramen", "sous les fenêtres", "unter den Fenstern")) + " · " + ({ drie: L3("driekleur", "tricolore", "dreifarbig"), wit: L3("wit", "blanc", "weiß"), zwart: L3("zwart", "noir", "schwarz") })[x.st];
      default: return x.c || "";
    }
  }
  function sw(c, attr, on) { return '<button type="button" class="tosw' + (on ? " on" : "") + '" style="background:' + c + '" ' + attr + ' aria-label="' + c + '"></button>'; }
  function colRow(c, key) { return '<div class="topal">' + PAL.map(function (p) { return sw(p, 'data-col="' + key + '" data-v="' + p + '"', p === c); }).join("") + '<label class="topk"><input type="color" value="' + c + '" data-colin="' + key + '"><span>' + esc(c) + '</span></label></div>'; }
  function rng(lab, key, v, a, b) { return '<label class="torg"><span>' + esc(lab) + ' <b>' + v + '</b></span><input type="range" min="' + a + '" max="' + b + '" value="' + v + '" data-rng="' + key + '"></label>'; }
  function seg(key, opts, v) { return '<div class="toseg">' + opts.map(function (o) { return '<button type="button" data-seg="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (o[0] === v) + '">' + esc(o[1]) + '</button>'; }).join("") + '</div>'; }
  function props() {
    var x = cur(), h = '<h4>' + esc(L3("Laag: ", "Couche : ", "Ebene: ") + kn(x.k)) + '</h4>';
    if (x.k === "band") {
      h += '<div class="tolab">' + esc(L3("Strepen", "Bandes", "Streifen")) + '</div><div class="tostr">' + x.cs.map(function (c, i) { return '<button type="button" class="tosw big' + (i === S.ci ? " on" : "") + '" style="background:' + c + '" data-ci="' + i + '" aria-label="' + c + '"></button>'; }).join("") +
        (x.cs.length < 4 ? '<button type="button" class="toadd" data-cadd="1">+</button>' : '') + (x.cs.length > 1 ? '<button type="button" class="toadd" data-cdel="1" title="' + esc(L3("Streep weg", "Retirer la bande", "Streifen entfernen")) + '">−</button>' : '') + '</div>' + colRow(x.cs[S.ci] || x.cs[0], "cs");
      h += '<div class="tolab">' + esc(L3("Verloop", "Tracé", "Verlauf")) + '</div>' + seg("vl", [["recht", L3("Recht", "Droit", "Gerade")], ["schuin", L3("Schuin", "Oblique", "Schräg")], ["golf", L3("Golf", "Vague", "Welle")]], x.vl);
      h += '<div class="tolab">' + esc(L3("Waar", "Où", "Wo")) + '</div>' + seg("w", [["heel", L3("Hele trein", "Tout le train", "Ganzer Zug")], ["kop", L3("Alleen kop", "Avant seul", "Nur Kopf")], ["midden", L3("Midden", "Milieu", "Mitte")]], x.w);
      h += rng(L3("Hoogte op de trein", "Position", "Position"), "y", x.y, 0, 100) + rng(L3("Dikte", "Épaisseur", "Dicke"), "h", x.h, 4, 80);
    } else if (x.k === "vlak") {
      h += colRow(x.c, "c") + rng(L3("Begin (links)", "Début (gauche)", "Anfang (links)"), "x0", x.x0, 0, 100) + rng(L3("Eind (rechts)", "Fin (droite)", "Ende (rechts)"), "x1", x.x1, 0, 100) + rng(L3("Boven", "Haut", "Oben"), "y0", x.y0, 0, 100) + rng(L3("Onder", "Bas", "Unten"), "y1", x.y1, 0, 100) + rng(L3("Schuinte", "Inclinaison", "Schräge"), "sk", x.sk, -60, 60);
    } else if (x.k === "tekst") {
      h += '<label class="torg"><span>' + esc(L3("Tekst", "Texte", "Text")) + '</span><input type="text" maxlength="30" value="' + esc(x.t) + '" data-txt="1"></label>' + colRow(x.c, "c") + rng(L3("Grootte", "Taille", "Größe"), "s", x.s, 12, 70) + rng(L3("Links–rechts", "Gauche–droite", "Links–rechts"), "x", x.x, 0, 100) + rng(L3("Boven–onder", "Haut–bas", "Oben–unten"), "y", x.y, 0, 100) +
        seg("it", [[0, L3("Recht", "Droit", "Normal")], [1, L3("Cursief", "Italique", "Kursiv")]], x.it);
    } else if (x.k === "logo") {
      h += '<div class="tolab">' + esc(L3("Plek", "Place", "Platz")) + '</div>' + seg("at", [["onder", L3("Onder de ramen", "Sous les fenêtres", "Unter den Fenstern")], ["neus", L3("Op de neus", "Sur le nez", "Auf der Nase")]], x.at) +
        '<div class="tolab">' + esc(L3("Kleur", "Couleur", "Farbe")) + '</div>' + seg("st", [["drie", L3("Driekleur", "Tricolore", "Dreifarbig")], ["wit", L3("Wit", "Blanc", "Weiß")], ["zwart", L3("Zwart", "Noir", "Schwarz")]], x.st);
    } else {
      h += colRow(x.c, "c"); if (x.k === "dak" || x.k === "onder") h += rng(L3("Hoogte", "Hauteur", "Höhe"), "h", x.h, 4, 60);
    }
    return h;
  }
  function layers() {
    var n = S.d.L.length;
    return S.d.L.map(function (x, i) { var bak = x.k === "bak", col = x.k === "band" ? x.cs[0] : x.k === "logo" ? "#4d7cff" : x.c;
      return '<div class="toly' + (i === S.sel ? " on" : "") + (x.v === 0 ? " off" : "") + '"><button type="button" class="tolyb" data-sel="' + i + '"><i style="background:' + col + '"></i><span><b>' + esc(kn(x.k)) + '</b><small>' + esc(sumOf(x)) + '</small></span></button>' +
        (bak ? '<span class="tolk" title="' + esc(L3("Altijd onderaan", "Toujours en bas", "Immer unten")) + '">🔒</span>' : '<button type="button" data-eye="' + i + '" aria-label="' + esc(L3("Tonen/verbergen", "Afficher/masquer", "Ein/aus")) + '">' + (x.v === 0 ? "◌" : "👁") + '</button><button type="button" data-up="' + i + '"' + (i === 0 ? " disabled" : "") + ' aria-label="' + esc(L3("Naar voren", "Vers l’avant", "Nach vorn")) + '">↑</button><button type="button" data-dn="' + i + '"' + (i >= n - 2 ? " disabled" : "") + ' aria-label="' + esc(L3("Naar achteren", "Vers l’arrière", "Nach hinten")) + '">↓</button><button type="button" data-del="' + i + '" aria-label="' + esc(L3("Weg", "Supprimer", "Entfernen")) + '">✕</button>') + '</div>';
    }).join("");
  }
  function missing() { return ["dak", "onder", "ramen", "deur", "logo"].filter(function (k) { return !S.d.L.some(function (x) { return x.k === k; }); }); }
  function others() { var o = ["icng", "sng", "nimbus", "gtw28", "tgvd"].filter(function (k) { return k !== S.d.ty; }); return o.slice(0, 3); }
  function draw() {
    if (!$("tod")) return; if (S.sel >= S.d.L.length) S.sel = 0;
    $("tolys").innerHTML = layers();
    $("toprop").innerHTML = props();
    $("topv").innerHTML = svg(S.d, S.d.ty, false, "m");
    $("toalt").innerHTML = others().map(function (k) { return '<button type="button" class="toalt" data-ty="' + k + '"><span>' + svg(S.d, k, false, "a" + k) + '</span><small>' + esc(L3("Zelfde ontwerp op ", "Même design sur ", "Gleiches Design auf ") + tyName(k)) + '</small></button>'; }).join("");
    $("toty").innerHTML = ORDER.map(function (k) { return '<option value="' + k + '"' + (k === S.d.ty ? " selected" : "") + '>' + esc(tyName(k)) + '</option>'; }).join("");
    if (document.activeElement !== $("tonm") || S.nmSet) $("tonm").value = S.d.nm; S.nmSet = false;
    $("toundo").disabled = !S.hist.length;
    $("tomore").innerHTML = '<option value="">' + esc(L3("+ Meer…", "+ Plus…", "+ Mehr…")) + '</option>' + missing().map(function (k) { return '<option value="' + k + '">' + esc(kn(k)) + '</option>'; }).join("");
    $("tomore").hidden = !missing().length;
    $("tosel").innerHTML = '<option value="">' + esc(S.d.id ? L3("Nieuw ontwerp…", "Nouveau design…", "Neues Design…") : (S.dirty ? "• " : "") + S.d.nm + " (" + L3("niet opgeslagen", "non enregistré", "nicht gespeichert") + ")") + '</option>' +
      S.list.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === S.d.id ? " selected" : "") + '>' + esc((x.id === S.d.id && S.dirty ? "• " : "") + x.nm + " · " + tyName(x.ty)) + '</option>'; }).join("");
    $("todel").disabled = !S.d.id;
    $("tostat").textContent = S.dirty ? L3("Niet opgeslagen wijzigingen", "Modifications non enregistrées", "Ungespeicherte Änderungen") : S.d.id ? L3("Opgeslagen", "Enregistré", "Gespeichert") : "";
  }
  function load() { return fetch(TRAIN_API + "?hsontwerp=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) S.list = j.list || []; draw(); }, function () { toast(L3("Ontwerpen niet geladen (geen verbinding)", "Designs non chargés (pas de connexion)", "Designs nicht geladen (keine Verbindung)"), 1); }); }
  function post(body) { return fetch(TRAIN_API + "?hsontwerp=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok() }, body)) }).then(function (r) { return r.json(); }); }
  function save() {
    if (S.busy) return; var nm = ($("tonm").value || "").trim(); if (!nm) { toast(L3("Geef het ontwerp een naam", "Donnez un nom au design", "Gib dem Design einen Namen"), 1); $("tonm").focus(); return; }
    S.d.nm = nm; S.busy = true;
    post({ op: "save", d: S.d }).then(function (j) { S.busy = false;
      if (!j || !j.ok) { toast(j && j.error === "vol" ? L3("Al 40 ontwerpen: verwijder er eerst één", "Déjà 40 designs : supprimez-en un", "Schon 40 Designs: erst eins löschen") : j && j.error === "rol" ? L3("Alleen de beheerder slaat op", "Seul l’administrateur enregistre", "Nur die Verwaltung speichert") : L3("Opslaan lukt niet", "Échec de l’enregistrement", "Speichern fehlgeschlagen"), 1); return; }
      S.nmSet = true; S.d = j.d; S.list = j.list || S.list; S.dirty = false; keep(); draw(); toast(L3("Opgeslagen", "Enregistré", "Gespeichert"));
    }, function () { S.busy = false; toast(L3("Geen verbinding", "Pas de connexion", "Keine Verbindung"), 1); });
  }
  function shell() {
    if ($("tod")) return;
    var st = document.createElement("style");
    st.textContent = "#tod .tobd{overflow:auto;min-height:0}#tod .tog{display:grid;grid-template-columns:270px minmax(0,1fr) 290px;min-height:100%}#tod .tol,#tod .tor{padding:14px 16px;display:flex;flex-direction:column;gap:8px}#tod .tol{border-right:1px solid var(--ln)}#tod .tor{border-left:1px solid var(--ln)}" +
      "#tod .tom{padding:16px 18px;display:flex;flex-direction:column;gap:12px;background:radial-gradient(120% 90% at 50% 0%,#132550,transparent 70%);min-width:0}#tod h4{margin:4px 0 2px;font-size:13px;color:var(--dm);font-weight:700}" +
      "#tod select{font:inherit;font-size:14px;color:var(--ink);background:#071022;border:1px solid var(--ln);border-radius:10px;padding:9px 10px}#tod select,#tod input[type=text]{width:100%;max-width:none;box-sizing:border-box}#tod .torow{display:flex;gap:6px;flex-wrap:wrap}#tod .torow button{flex:1;padding:7px 9px;font-size:13px;font-weight:700}" +
      "#tod .toly{display:flex;align-items:center;gap:2px;border:1px solid var(--ln);border-radius:12px;padding:3px}#tod .toly.on{border-color:#4d7cff;background:rgba(77,124,255,.13)}#tod .toly.off .tolyb{opacity:.45}" +
      "#tod .toly>button{background:none;border:0;padding:6px 5px;min-width:0;font-size:13px;color:var(--dm);box-shadow:none}#tod .toly>button:disabled{opacity:.25}#tod .tolyb{flex:1;display:flex;align-items:center;gap:9px;text-align:left;color:inherit!important}" +
      "#tod .tolyb i{width:22px;height:22px;border-radius:6px;flex:0 0 22px;border:1px solid rgba(255,255,255,.25)}#tod .tolyb span{display:flex;flex-direction:column;min-width:0}#tod .tolyb b{font-size:14px;color:#eef3fc}#tod .tolyb small{font-size:11.5px;color:var(--dm);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px}#tod .tolk{padding:0 8px;font-size:13px}" +
      "#tod .topv{border-radius:14px;overflow:hidden;box-shadow:0 18px 40px rgba(0,0,0,.45)}#tod .topv svg,#tod .toalt svg{display:block;width:100%;height:auto}#tod .tobar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#tod .tobar .sp{flex:1}" +
      "#tod .toalts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#tod .toalt{display:flex;flex-direction:column;gap:5px;padding:6px;text-align:left;font-weight:600}#tod .toalt span{border-radius:9px;overflow:hidden}#tod .toalt small{font-size:12px;color:var(--dm)}" +
      "#tod .topal{display:flex;flex-wrap:wrap;gap:5px;align-items:center}#tod .tosw{width:28px;height:28px;padding:0;border-radius:8px;border:1px solid rgba(255,255,255,.22);min-width:0}#tod .tosw.big{width:34px;height:34px}#tod .tosw.on{outline:2px solid #fff;outline-offset:1px;box-shadow:0 0 0 4px #4d7cff}" +
      "#tod .topk{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dm);font-family:'IBM Plex Mono',monospace}#tod .topk input{width:32px;height:30px;padding:0;border:0;background:none}#tod .tostr{display:flex;gap:6px;align-items:center}#tod .toadd{width:34px;height:34px;padding:0;font-size:18px}" +
      "#tod .tolab{font-size:12.5px;color:var(--dm);font-weight:600;margin-top:6px}#tod .toseg{display:flex;gap:4px;flex-wrap:wrap}#tod .toseg button{flex:1;padding:7px 8px;font-size:13px;font-weight:700}#tod .toseg button[aria-pressed=true]{background:rgba(77,124,255,.2);border-color:#4d7cff}" +
      "#tod .torg{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--dm);font-weight:600;margin-top:4px}#tod .torg b{color:#eef3fc}#tod .torg input[type=range]{width:100%;accent-color:#4d7cff}" +
      "#tod .togo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800}#tod .tots{min-height:18px;font-size:13px;font-weight:600}#tod .tostat{font-size:12px;color:var(--dm)}" +
      "@media(max-width:1000px){#tod .tog{grid-template-columns:1fr}#tod .tol{border-right:0;border-bottom:1px solid var(--ln);order:2}#tod .tom{order:1}#tod .tor{border-left:0;border-top:1px solid var(--ln);order:3}#tod .tolyb small{max-width:none}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "tod"; d.className = "abx"; d.setAttribute("aria-labelledby", "todt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="todt">' + esc(L3("Treinontwerp", "Design des trains", "Zugdesign")) + '</h2><p>' + esc(L3("Eigen kleurstellingen in lagen", "Vos propres livrées, en couches", "Eigene Lackierungen in Ebenen")) + '</p></div>' +
      '<button type="button" class="abclose" id="todx" aria-label="Sluiten / Fermer">✕</button></header><div class="tobd"><div class="tog">' +
      '<div class="tol"><h4>' + esc(L3("Ontwerp", "Design", "Design")) + '</h4><select id="tosel"></select><div class="torow"><button type="button" id="tonew">' + esc(L3("Nieuw", "Nouveau", "Neu")) + '</button><button type="button" id="tocopy">' + esc(L3("Kopie", "Copie", "Kopie")) + '</button><button type="button" id="todel">' + esc(L3("Verwijderen", "Supprimer", "Löschen")) + '</button></div>' +
      '<input type="text" id="tonm" maxlength="40" placeholder="' + esc(L3("Naam van het ontwerp", "Nom du design", "Name des Designs")) + '">' +
      '<h4>' + esc(L3("Lagen (boven = voor)", "Couches (haut = devant)", "Ebenen (oben = vorne)")) + '</h4><div id="tolys" style="display:flex;flex-direction:column;gap:5px"></div>' +
      '<div class="torow"><button type="button" data-add="band">+ ' + esc(L3("Streep", "Bande", "Streifen")) + '</button><button type="button" data-add="vlak">+ ' + esc(L3("Vlak", "Aplat", "Fläche")) + '</button><button type="button" data-add="tekst">+ ' + esc(L3("Tekst", "Texte", "Text")) + '</button></div><select id="tomore"></select></div>' +
      '<div class="tom"><select id="toty" aria-label="' + esc(L3("Treinsoort", "Type de train", "Zugtyp")) + '"></select><div class="topv" id="topv"></div>' +
      '<div class="tobar"><button type="button" id="toundo">↶ ' + esc(L3("Ongedaan", "Annuler", "Rückgängig")) + '</button><span class="tostat" id="tostat"></span><span class="sp"></span><button type="button" data-dl="png">PNG</button><button type="button" data-dl="svg">SVG</button><button type="button" class="togo" id="tosave">' + esc(L3("Opslaan", "Enregistrer", "Speichern")) + '</button></div>' +
      '<div class="tots" id="tots" role="status"></div><div class="toalts" id="toalt"></div></div>' +
      '<div class="tor" id="toprop"></div></div></div>';
    document.body.appendChild(d);
    $("todx").onclick = function () { d.close(); };
    $("tosave").onclick = save;
    $("toundo").onclick = function () { if (!S.hist.length) return; S.nmSet = true; S.d = JSON.parse(S.hist.pop()); S.dirty = true; keep(); draw(); };
    $("tonm").oninput = function () { var v = this.value; ch(function (x) { x.nm = v; }, true); $("tostat").textContent = L3("Niet opgeslagen wijzigingen", "Modifications non enregistrées", "Ungespeicherte Änderungen"); };
    $("toty").onchange = function () { var v = this.value; ch(function (x) { x.ty = v; }); draw(); };
    $("tomore").onchange = function () { var k = this.value; if (!k) return; ch(function (x) { x.L.splice(x.L.length - 1, 0, NEW(k)); }); S.sel = S.d.L.length - 2; draw(); };
    $("tosel").onchange = function () { var id = this.value; if (S.dirty && !confirm(L3("Niet opgeslagen wijzigingen weggooien?", "Abandonner les modifications non enregistrées ?", "Ungespeicherte Änderungen verwerfen?"))) { draw(); return; }
      S.nmSet = true; S.d = id ? JSON.parse(JSON.stringify(S.list.filter(function (x) { return x.id === id; })[0] || std())) : std(); S.hist = []; S.sel = 0; S.dirty = false; keep(); draw(); };
    $("tonew").onclick = function () { if (S.dirty && !confirm(L3("Niet opgeslagen wijzigingen weggooien?", "Abandonner les modifications non enregistrées ?", "Ungespeicherte Änderungen verwerfen?"))) return; S.nmSet = true; S.d = std(); S.d.nm = L3("Nieuw ontwerp", "Nouveau design", "Neues Design"); S.hist = []; S.sel = 0; S.dirty = true; keep(); draw(); $("tonm").select(); };
    $("tocopy").onclick = function () { snap(); S.nmSet = true; S.d = JSON.parse(JSON.stringify(S.d)); S.d.id = ""; S.d.nm = (S.d.nm + " " + L3("(kopie)", "(copie)", "(Kopie)")).slice(0, 40); S.dirty = true; keep(); draw(); };
    $("todel").onclick = function () { if (!S.d.id || !confirm(L3("Ontwerp “" + S.d.nm + "” verwijderen?", "Supprimer le design « " + S.d.nm + " » ?", "Design „" + S.d.nm + "“ löschen?"))) return;
      post({ op: "del", id: S.d.id }).then(function (j) { if (!j || !j.ok) { toast(L3("Verwijderen lukt niet", "Échec de la suppression", "Löschen fehlgeschlagen"), 1); return; } S.nmSet = true; S.list = j.list || []; S.d = std(); S.hist = []; S.sel = 0; S.dirty = false; keep(); draw(); toast(L3("Verwijderd", "Supprimé", "Gelöscht")); }, function () { toast(L3("Geen verbinding", "Pas de connexion", "Keine Verbindung"), 1); }); };
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset, i;
      if (x.sel != null) { S.sel = +x.sel; S.ci = 0; draw(); return; }
      if (x.eye != null) { i = +x.eye; ch(function (o) { o.L[i].v = o.L[i].v === 0 ? 1 : 0; }); draw(); return; }
      if (x.up != null) { i = +x.up; if (i < 1) return; ch(function (o) { var t = o.L[i - 1]; o.L[i - 1] = o.L[i]; o.L[i] = t; }); S.sel = i - 1; draw(); return; }
      if (x.dn != null) { i = +x.dn; if (i >= S.d.L.length - 2) return; ch(function (o) { var t = o.L[i + 1]; o.L[i + 1] = o.L[i]; o.L[i] = t; }); S.sel = i + 1; draw(); return; }
      if (x.del != null) { i = +x.del; if (S.d.L[i].k === "bak") return; ch(function (o) { o.L.splice(i, 1); }); S.sel = Math.max(0, Math.min(S.sel, S.d.L.length - 1)); draw(); return; }
      if (x.add) { ch(function (o) { o.L.unshift(NEW(x.add)); }); S.sel = 0; S.ci = 0; draw(); return; }
      if (x.ty) { ch(function (o) { o.ty = x.ty; }); draw(); return; }
      if (x.ci != null) { S.ci = +x.ci; draw(); return; }
      if (x.cadd) { ch(function () { var l = cur(); if (l.cs.length < 4) l.cs.push(PAL[(l.cs.length * 3) % PAL.length]); S.ci = l.cs.length - 1; }); draw(); return; }
      if (x.cdel) { ch(function () { var l = cur(); if (l.cs.length > 1) { l.cs.splice(S.ci, 1); S.ci = Math.max(0, S.ci - 1); } }); draw(); return; }
      if (x.col) { var v = x.v; ch(function () { var l = cur(); if (x.col === "cs") l.cs[S.ci] = v; else l.c = v; }); draw(); return; }
      if (x.seg) { var sv = x.seg === "it" ? +x.v : x.v; ch(function () { cur()[x.seg] = sv; }); draw(); return; }
      if (x.dl) { var nm = ($("tonm").value || "").trim(); if (nm) S.d.nm = nm;
        if (x.dl === "svg") font().then(go, go); else font().then(function () { return png(); }, function () { return png(); }).then(function (bl) { dl(bl, fname("png")); toast(L3("PNG gedownload", "PNG téléchargé", "PNG heruntergeladen")); }, function () { toast(L3("Lukt niet", "Impossible", "Nicht möglich"), 1); });
        function go() { dl(new Blob([svg(S.d, S.d.ty, true)], { type: "image/svg+xml" }), fname("svg")); toast(L3("SVG gedownload", "SVG téléchargé", "SVG heruntergeladen")); }
      }
    });
    /* schuifjes en kleurkiezer: één stap terug per sleepbeweging */
    var dragSnap = false;
    d.addEventListener("pointerdown", function (e) { if (e.target.matches && e.target.matches("input[type=range],input[type=color],input[data-txt]")) { snap(); dragSnap = true; } });
    d.addEventListener("input", function (e) { var t = e.target, x = t.dataset;
      if (x.rng) { var v = +t.value; ch(function () { cur()[x.rng] = v; }, dragSnap); t.previousElementSibling && (t.previousElementSibling.querySelector("b").textContent = v); $("topv").innerHTML = svg(S.d, S.d.ty, false, "m"); $("tolys").innerHTML = layers(); }
      else if (x.colin) { var c = t.value.toLowerCase(); ch(function () { var l = cur(); if (x.colin === "cs") l.cs[S.ci] = c; else l.c = c; }, dragSnap); t.nextElementSibling.textContent = c; $("topv").innerHTML = svg(S.d, S.d.ty, false, "m"); $("tolys").innerHTML = layers(); }
      else if (x.txt) { var s = t.value.replace(/[<>&"]/g, ""); ch(function () { cur().t = s; }, true); $("topv").innerHTML = svg(S.d, S.d.ty, false, "m"); $("tolys").innerHTML = layers(); }
    });
    d.addEventListener("change", function (e) { if (!e.target.matches) return; if (e.target.matches("input[data-txt]")) { dragSnap = false; return; } if (e.target.matches("input[type=range],input[type=color]")) { dragSnap = false; $("toprop").innerHTML = props(); } });
  }
  function open() { if (!adm()) return; if (!S.d) S.d = std(); shell(); var d = $("tod"); if (!d.open) d.showModal(); draw(); load(); }
  window.HSOntwerp = { open: open, _svg: svg, _state: function () { return S; }, _std: std, _font: font, _shape: function (ty) { return SH[ty] || {}; }, ORDER: ORDER, TYN: TYN };
})();
