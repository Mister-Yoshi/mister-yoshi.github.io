/* HS-Diensten – Mijn planning: dienst delen op sociale media.
   Drie stijlen: A Dienstverloop (tijdlijn), B Kaartje (route op de echte HS-netkaart), C Dienstkaartje.
   Formaten: story 1080×1920, post 1080×1350, vierkant 1080×1080. Taal van het plaatje: NL, FR of DE (één taal).
   Alles komt uit de eigen planning (zoals de Worker die gaf); HS en NS blijven gescheiden:
   NS-ritten (k "ns") krijgen geel en het NS-logo, staan nooit op de HS-kaart, en tellen niet mee voor kilometers (die komen alleen uit HS-net).
   Privacy: nooit een naam; personeelsnummer standaard uit; "pas na de dienst delen" standaard aan.
   Keuzes op dit apparaat (localStorage hs_ddeel). Nodig op de pagina: $, esc, L, HS (logo, lang), TRAIN_API. */
(function () {
  "use strict";
  var O = { sty: "A", fmt: "st", pn: false, tm: true, nr: true, na: false, nsl: true, lang: "", v: 2 }, V = null, X = null, BACK = null, NETP = null, NSIMG = null, BUSY = false;
  try { var s0 = JSON.parse(localStorage.getItem("hs_ddeel") || "{}"); if (s0 && typeof s0 === "object") { if (s0.v !== 2) delete s0.na; /* vroeger stond "pas na de dienst" standaard aan; nu standaard uit */ Object.keys(O).forEach(function (k) { if (k !== "v" && typeof s0[k] === typeof O[k]) O[k] = s0[k]; }); } } catch (e) {}
  function keep() { try { localStorage.setItem("hs_ddeel", JSON.stringify(O)); } catch (e) {} }
  function uiF() { return !!(L.fr && !L.nl); }
  function uiDE() { return !!(window.HS && HS.isDE && HS.isDE()); }
  function W(nl, fr) { return uiF() ? fr : uiDE() ? HS.de(nl) : nl; }
  function PL() { return O.lang || (uiF() ? "fr" : uiDE() ? "de" : "nl"); } // taal van het plaatje
  function P3(nl, fr, de) { var l = PL(); return l === "fr" ? fr : l === "de" ? de : nl; }
  var FONT = "Outfit, system-ui, sans-serif", MONO = "'IBM Plex Mono', ui-monospace, monospace";

  /* ---------- gegevens uit de dienst ---------- */
  function isNsI(i) { return i && i.k === "ns"; }
  /* echte NS-trein (met NS-logo); bt = bus, tram, metro of veer: eigen lijnkleur, geen NS-logo */
  function isNsT(i) { return isNsI(i) && !i.bt; }
  var BTL = { bus: ["Bus", "Bus", "Bus"], tram: ["Tram", "Tram", "Tram"], metro: ["Metro", "Métro", "U-Bahn"], veer: ["Veer", "Bateau", "Fähre"] };
  function isRide(i) { return i && (i.k === "rit" || i.k === "ps" || i.k === "ns"); }
  function nmA(i) { return PL() === "fr" ? i.anf || i.an || "" : i.an || ""; }
  function nmB(i) { return PL() === "fr" ? i.bnf || i.bn || "" : i.bn || ""; }
  function catT(c) { return c === "HST" && PL() !== "nl" ? "TGV" : c || ""; }
  function items(v) { var p = v && v.pend && v.pend.st === "open" && v.pend.items ? v.pend : null; return { I: p ? p.items : v.items || [], B: p && "beg" in p ? p.beg : v.beg, E: p && "end" in p ? p.end : v.end }; }
  function span(v) { var x = items(v), I = x.I; if (!I.length) return null; return [x.B ? x.B.t : I[0].t0, x.E ? x.E.t : I[I.length - 1].t1]; }
  function done(v) { var s = span(v); return !!s && Date.now() >= s[1]; }
  function net() { return window.HS && HS.net && HS.net.get && HS.net.get(); }
  function loadNet() {
    if (NETP) return NETP;
    NETP = new Promise(function (res, rej) { if (window.HS && HS.net) return res(); var s = document.createElement("script"); s.src = "hs-net.js?v=20261231c"; s.onload = res; s.onerror = rej; document.head.appendChild(s); })
      .then(function () { return HS.net.load(); });
    NETP.catch(function () { NETP = null; }); return NETP;
  }
  /* het stuk van een HS-lijn tussen a en b (stations in volgorde), voor kaart en kilometers */
  function path(i) {
    var N = net(); if (!N || isNsI(i) || !i.a || !i.b) return null;
    var best = null;
    (N.ln || []).forEach(function (l) { if (l.bus || best) return; var S = (l.stops || []).map(function (x) { return x.s; }), ia = S.indexOf(i.a), ib = S.indexOf(i.b);
      if (ia >= 0 && ib >= 0 && ia !== ib) { var seg = ia < ib ? S.slice(ia, ib + 1) : S.slice(ib, ia + 1).reverse(); best = { l: l, st: seg.map(function (id) { return HS.net.st(id); }).filter(Boolean) }; } });
    return best;
  }
  function stats(v) {
    var I = items(v).I, hs = I.filter(function (i) { return i.k === "rit" || i.k === "ps"; }), ns = I.filter(isNsI), km = 0, kmOk = !!net() && hs.length > 0, pz = 0;
    hs.forEach(function (i) { var p = path(i); if (!p) { kmOk = false; return; } for (var k = 1; k < p.st.length; k++) km += HS.net.km(p.st[k - 1], p.st[k]); });
    I.forEach(function (i) { if (i.k === "pz") pz += Math.round((i.t1 - i.t0) / 6e4); });
    var sp = span(v); return { hs: hs.length, ns: ns.length, km: kmOk ? Math.round(km) : null, pz: pz, dur: sp ? sp[1] - sp[0] : 0 };
  }
  function dur(ms) { var m = Math.round(ms / 6e4); return Math.floor(m / 60) + (PL() === "fr" ? "h" : "u") + String(m % 60).padStart(2, "0"); }
  function hm(t) { return new Date(t).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }); }
  function lcl() { return PL() === "fr" ? "fr-BE" : PL() === "de" ? "de-DE" : "nl-NL"; }
  function col(i) { if (i && i.bt) { var c = /^#[0-9a-f]{6}$/i.test(i.col || "") ? i.col : "#4d7cff", r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16); return [c, (r * 299 + g * 587 + b * 114) / 1000 > 160 ? "#060b18" : "#fff"]; } if (isNsI(i)) return ["#ffc917", "#060b18"]; if (i.k === "ps") return ["#9b6bff", "#fff"]; var c = String(i.c || "").toUpperCase();
    return c === "HST" || c === "TGV" ? ["#1fd38a", "#060b18"] : /^(IC|ICD)/.test(c) ? ["#ff4136", "#fff"] : /^NT/.test(c) ? ["#8f7bff", "#fff"] : ["#4d7cff", "#fff"]; }
  function lab(i) { if (i.bt) return (P3.apply(null, BTL[i.bt] || BTL.bus) + " " + (i.nr || "")).trim(); var c = catT(i.c), n = O.nr ? String(i.nr || "") : ""; if (isNsI(i)) return (c + (n ? " " + n : "")).trim() || "NS"; return c === "HST" || c === "TGV" ? (c + (n ? " " + n : "")) : (c + (n && !/\d/.test(c) ? " " + n : "")).trim() || n; }

  /* ---------- tekenen ---------- */
  var C, G, Wd, Ht, K;
  function font(w, px, mono) { G.font = w + " " + Math.round(px * K) + "px " + (mono ? MONO : FONT); }
  function txt(t, x, y, px, c, w, al, mono) { font(w || 600, px, mono); G.fillStyle = c; G.textAlign = al || "left"; G.fillText(t, x, y); G.textAlign = "left"; return G.measureText(t).width; }
  function shrink(t, max, w, px, minF) { var p = px; font(w, p); while (G.measureText(t).width > max && p > px * (minF || .72)) { p -= 1; font(w, p); } return fit(t, max); } /* eerst kleiner, pas daarna inkorten */
  function fit(t, max) { if (G.measureText(t).width <= max) return t; while (t.length > 1 && G.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; }
  function rr(x, y, w, h, r) { G.beginPath(); G.moveTo(x + r, y); G.arcTo(x + w, y, x + w, y + h, r); G.arcTo(x + w, y + h, x, y + h, r); G.arcTo(x, y + h, x, y, r); G.arcTo(x, y, x + w, y, r); G.closePath(); }
  function para(x, y, w, h) { var s = h * .25; G.beginPath(); G.moveTo(x + s, y); G.lineTo(x + w, y); G.lineTo(x + w - s, y + h); G.lineTo(x, y + h); G.closePath(); }
  function logo(x, y, h) { var s = h / 30; G.save(); G.translate(x, y); G.scale(s, s); [["M10 2h12L14 28H2z", "#ff4136"], ["M24 2h12l-8 26H16z", "#4d7cff"], ["M38 2h8l-8 26h-8z", "#a5a8ab"]].forEach(function (p) { G.fillStyle = p[1]; G.fill(new Path2D(p[0])); }); G.restore(); }
  function nsLogo(x, y, h, dark) { if (!O.nsl || !NSIMG || !NSIMG.complete || !NSIMG.naturalWidth) return 0; var w = h * NSIMG.naturalWidth / NSIMG.naturalHeight; G.save(); if (dark) G.filter = "brightness(0)"; G.drawImage(NSIMG, x, y, w, h); G.restore(); return w; }
  function chip(t, x, y, h, c) { font(800, h / K * .62); var w = G.measureText(t).width + h * .7; rr(x, y, w, h, h * .22); G.fillStyle = c[0]; G.fill(); G.fillStyle = c[1]; G.textBaseline = "middle"; G.fillText(t, x + h * .35, y + h / 2 + 1); G.textBaseline = "alphabetic"; return w; }
  function stripe(nsOnly) { var h = 12 * K; if (nsOnly) { G.fillStyle = "#ffc917"; G.fillRect(0, Ht - h, Wd, h); return; } G.fillStyle = "#ff4136"; G.fillRect(0, Ht - h, Wd * .4, h); G.fillStyle = "#4d7cff"; G.fillRect(Wd * .4, Ht - h, Wd * .4, h); G.fillStyle = "#a5a8ab"; G.fillRect(Wd * .8, Ht - h, Wd * .2, h); }
  function bg(nsOnly) { var g = G.createRadialGradient(Wd / 2, 0, 0, Wd / 2, 0, Ht * .9); g.addColorStop(0, nsOnly ? "#3a3410" : "#1d3c8f"); g.addColorStop(.55, "#0b1736"); g.addColorStop(1, "#060b18"); G.fillStyle = g; G.fillRect(0, 0, Wd, Ht); }
  function head(v, nsOnly, y) {
    var m = 64 * K; logo(m, 56 * K, 40 * K); var x = m + 74 * K; txt("HS", x, 88 * K, 30, "#fff", 800);
    if (nsOnly && O.nsl) { txt("×", x + 52 * K, 88 * K, 26, "#93a3c2", 600); nsLogo(x + 82 * K, 62 * K, 30 * K); }
    var pill = nsOnly ? P3("Mijn NS-ritten", "Mes trajets NS", "Meine NS-Fahrten") : P3("Mijn dienst", "Mon service", "Mein Dienst");
    font(900, 26); var pw = G.measureText(pill).width + 40 * K; para(m, y, pw, 48 * K); G.fillStyle = nsOnly ? "#ffc917" : "#ff4136"; G.fill(); G.fillStyle = nsOnly ? "#060b18" : "#fff"; G.textBaseline = "middle"; G.fillText(pill, m + 20 * K, y + 25 * K); G.textBaseline = "alphabetic";
    var d = new Date(V.d + "T12:00:00").toLocaleDateString(lcl(), { weekday: "long", day: "numeric", month: "long" }); d = d.charAt(0).toUpperCase() + d.slice(1);
    font(900, Ht > Wd * 1.4 ? 76 : 64); G.fillStyle = "#fff"; G.fillText(fit(d, Wd - 2 * m), m, y + 48 * K + 82 * K);
    var sp = span(v), yy = y + 48 * K + 82 * K;
    if (sp && O.tm) { txt(hm(sp[0]) + " – " + hm(sp[1]), m, yy + 58 * K, 40, nsOnly ? "#ffc917" : "#ffc917", 600, "left", 1); yy += 58 * K; }
    return yy + 40 * K;
  }
  function foot(nsOnly) { var m = 64 * K; txt("#HS" + (O.pn && X.pid ? " · " + X.pid : ""), m, Ht - 44 * K, 24, "#93a3c2", 600); stripe(nsOnly); }
  function tiles(y, list) { var m = 64 * K, gap = 20 * K, w = (Wd - 2 * m - gap * (list.length - 1)) / list.length, h = 130 * K;
    list.forEach(function (t, i) { var x = m + i * (w + gap); rr(x, y, w, h, 22 * K); G.fillStyle = "#0c1630"; G.fill(); G.strokeStyle = "#1d2c52"; G.lineWidth = 2 * K; G.stroke(); txt(t[0], x + 24 * K, y + 66 * K, 50, "#fff", 800); txt(t[1], x + 24 * K, y + 104 * K, 22, "#93a3c2", 600); }); return y + h; }
  function statTiles(s, mode) {
    var L1 = [[String(s.hs), P3("HS-ritten", "trajets CFH", "HE-Fahrten")]];
    if (mode === "B") { if (s.km != null) L1.push([String(s.km), P3("km HS", "km CFH", "km HE")]); if (s.ns) L1.push([String(s.ns), P3("NS-ritten", "trajets NS", "NS-Fahrten")]); }
    else { if (s.ns) L1.push([String(s.ns), P3("NS-ritten", "trajets NS", "NS-Fahrten")]); else if (s.km != null) L1.push([String(s.km), P3("km HS", "km CFH", "km HE")]); if (O.tm && s.dur) L1.push([dur(s.dur), P3("dienst", "service", "Dienst")]); }
    if (!s.hs && s.ns) L1[0] = [String(s.ns), P3("NS-ritten", "trajets NS", "NS-Fahrten")], L1 = L1.filter(function (t, i) { return i === 0 || !/NS/.test(t[1]); });
    return L1.slice(0, 3);
  }
  /* A: tijdlijn */
  function drawA(v, nsOnly) {
    var x = items(v), m = 64 * K, y = head(v, nsOnly, 150 * K) + 10 * K, rows = [], tall = Ht > Wd * 1.4;
    if (x.B) rows.push({ t: x.B.t, w: P3("Aanmelden", "Prise de service", "Dienstbeginn") + " · " + (PL() === "fr" ? x.B.anf || x.B.an : x.B.an), c: "#1fd38a" });
    x.I.forEach(function (i) {
      if (isRide(i)) rows.push({ t: i.t0, t1: i.t1, i: i, w: nmA(i) + " → " + nmB(i), s: [isNsI(i) ? (i.op && !/^NS/.test(i.op) ? i.op : "NS") : "", i.k === "ps" || i.pg ? P3("meerijden", "en voyageur", "Mitfahrt") : "", i.sp ? (i.bt ? P3("perron ", "quai ", "Steig ") : P3("spoor ", "voie ", "Gleis ")) + i.sp : ""].filter(Boolean).join(" · "), c: i.bt ? col(i)[0] : isNsI(i) ? "#ffc917" : i.k === "ps" ? "#9b6bff" : "#4d7cff" });
      else rows.push({ t: i.t0, w: (i.k === "pz" ? P3("Pauze", "Pause", "Pause") : P3("Reserve", "Réserve", "Reserve")) + (nmA(i) ? " · " + nmA(i) : "") + (i.k === "pz" ? " · " + Math.round((i.t1 - i.t0) / 6e4) + " min" : ""), c: "#ffc917", pz: 1 });
    });
    if (x.E) rows.push({ t: x.E.t, w: P3("Uit dienst", "Fin de service", "Dienstende") + " · " + (PL() === "fr" ? x.E.anf || x.E.an : x.E.an), c: "#1fd38a" });
    var bottom = Ht - (tall ? 330 : 250) * K, avail = bottom - y, rh = Math.min((tall ? 158 : 112) * K, avail / Math.max(1, rows.length)), sc = rh / ((tall ? 112 : 92) * K), more = 0;
    if (rh < 60 * K) { var fitN = Math.max(2, Math.floor(avail / (60 * K)) - 1); more = rows.length - fitN; rows = rows.slice(0, fitN); rh = 60 * K; sc = .6; }
    G.fillStyle = "#24366b"; G.fillRect(m + 8 * K, y + 10 * K, 5 * K, rows.length * rh - 20 * K);
    rows.forEach(function (r, k) {
      var yy = y + k * rh; G.fillStyle = r.c; if (r.i && isNsI(r.i)) G.fillRect(m, yy + 4 * K, 20 * K, 20 * K); else { G.beginPath(); G.arc(m + 10.5 * K, yy + 14 * K, 10 * K, 0, 7); G.fill(); }
      var tx = m + 44 * K;
      if (O.tm) txt(hm(r.t) + (r.t1 ? " → " + hm(r.t1) : ""), tx, yy + 22 * K, 24 * Math.max(.8, sc), "#9fb0cf", 600, "left", 1);
      var ly = yy + (O.tm ? 58 : 32) * K * Math.max(.75, sc), lx = tx;
      if (r.i) { var cw = chip(lab(r.i), lx, ly - 30 * K * sc, 38 * K * sc, col(r.i)); lx += cw + 12 * K; }
      var tt = shrink(r.w, Wd - m - lx - (r.i && isNsT(r.i) && O.nsl ? 90 * K : 10 * K), 700, 32 * Math.max(.75, sc)); G.fillStyle = "#fff"; G.fillText(tt, lx, ly);
      if (r.i && isNsT(r.i)) nsLogo(lx + G.measureText(tt).width + 14 * K, ly - 22 * K, 22 * K);
      if (r.s && sc > .7) txt(r.s, tx, ly + 32 * K, 22, "#93a3c2", 500);
    });
    if (more > 0) txt("+" + more + " " + P3("meer", "de plus", "weitere"), m + 44 * K, y + rows.length * rh + 20 * K, 24, "#93a3c2", 600);
    tiles(Ht - (tall ? 300 : 220) * K, statTiles(stats(v), "A"));
    foot(nsOnly);
  }
  /* B: kaartje op het HS-net; NS eronder als lijst */
  function drawB(v, nsOnly) {
    var x = items(v), m = 64 * K, y = head(v, nsOnly, 150 * K), N = net(), hs = x.I.filter(function (i) { return i.k === "rit" || i.k === "ps"; }), ns = x.I.filter(isNsI), tall = Ht > Wd * 1.4;
    var P = hs.map(function (i) { return { i: i, p: path(i) }; }).filter(function (q) { return q.p; }), mapB = Ht - (tall ? 600 : 470) * K - Math.min(ns.length, 3) * 70 * K;
    if (N && P.length && mapB - y > 200 * K) {
      var pts = []; P.forEach(function (q) { q.p.st.forEach(function (s) { pts.push(s); }); });
      var x0 = Math.min.apply(null, pts.map(function (s) { return s.x; })), x1 = Math.max.apply(null, pts.map(function (s) { return s.x; })), y0 = Math.min.apply(null, pts.map(function (s) { return s.y; })), y1 = Math.max.apply(null, pts.map(function (s) { return s.y; }));
      var bw = Math.max(40, x1 - x0), bh = Math.max(40, y1 - y0), aw = Wd - 2 * m - 80 * K, ah = mapB - y - 110 * K, sc = Math.min(aw / bw, ah / bh), ox = m + 40 * K + (aw - bw * sc) / 2 - x0 * sc, oy = y + 70 * K + (ah - bh * sc) / 2 - y0 * sc; /* ruimte voor de stationsnamen boven de stippen */
      var px = function (s) { return [ox + s.x * sc, oy + s.y * sc]; };
      G.save(); G.beginPath(); G.rect(m, y, Wd - 2 * m, mapB - y); G.clip();
      (N.ln || []).forEach(function (l) { if (l.bus) return; G.beginPath(); (l.stops || []).forEach(function (q, k) { var s = HS.net.st(q.s); if (!s) return; var p = px(s); if (k) G.lineTo(p[0], p[1]); else G.moveTo(p[0], p[1]); }); G.strokeStyle = "#1d2c52"; G.lineWidth = 5 * K; G.stroke(); });
      P.forEach(function (q) { G.beginPath(); q.p.st.forEach(function (s, k) { var p = px(s); if (k) G.lineTo(p[0], p[1]); else G.moveTo(p[0], p[1]); }); G.strokeStyle = col(q.i)[0]; G.lineWidth = 12 * K; G.lineCap = "round"; G.lineJoin = "round"; if (q.i.k === "ps") G.setLineDash([3 * K, 18 * K]); G.stroke(); G.setLineDash([]); });
      var seen = {}; P.forEach(function (q, k) { [q.p.st[0], q.p.st[q.p.st.length - 1]].forEach(function (s, e) { if (seen[s.id]) return; seen[s.id] = 1; var p = px(s), first = k === 0 && e === 0, last = k === P.length - 1 && e === 1;
        G.beginPath(); G.arc(p[0], p[1], (first || last ? 16 : 11) * K, 0, 7); G.fillStyle = "#fff"; G.fill(); if (first || last) { G.beginPath(); G.arc(p[0], p[1], 8 * K, 0, 7); G.fillStyle = first ? "#1fd38a" : "#ff4136"; G.fill(); }
        var nmS = PL() === "fr" ? s.nf || s.n : s.n; font(first || last ? 800 : 700, first || last ? 30 : 26); var tw = G.measureText(nmS).width, lx = p[0] + 24 * K; if (lx + tw > Wd - m) lx = p[0] - 24 * K - tw; G.fillStyle = first || last ? "#fff" : "#cfd9ef"; G.fillText(nmS, lx, p[1] - 14 * K); }); });
      G.restore(); y = mapB + 10 * K;
    } else if (!P.length && hs.length === 0) { y += 20 * K; }
    var cx = m; hs.forEach(function (i) { if (cx > Wd - m - 200 * K) return; cx += chip(lab(i), cx, y, 50 * K, col(i)) + 14 * K; }); if (hs.length) y += 70 * K;
    ns.slice(0, nsOnly ? 6 : 3).forEach(function (i) { rr(m, y, Wd - 2 * m, 58 * K, 14 * K); G.fillStyle = "#0c1630"; G.fill(); G.fillStyle = i.bt ? col(i)[0] : "#ffc917"; G.fillRect(m, y, 8 * K, 58 * K);
      var lx = m + 24 * K; if (!i.bt) lx += nsLogo(lx, y + 18 * K, 22 * K) + 14 * K; lx += chip(lab(i), lx, y + 10 * K, 38 * K, col(i)) + 14 * K;
      var t2 = shrink(nmA(i) + " → " + nmB(i) + (O.tm ? " · " + hm(i.t0) + "–" + hm(i.t1) : ""), Wd - m - lx - 10 * K, 600, 26, .7); G.fillStyle = "#eef3fc"; G.fillText(t2, lx, y + 38 * K); y += 72 * K; });
    tiles(Ht - (tall ? 300 : 220) * K, statTiles(stats(v), "B"));
    foot(nsOnly);
  }
  /* C: dienstkaartje */
  function drawC(v, nsOnly) {
    var x = items(v), m = 64 * K, s = stats(v), g = G.createLinearGradient(0, 0, 0, Ht); g.addColorStop(0, nsOnly ? "#2a260c" : "#0b1736"); g.addColorStop(1, "#060b18"); G.fillStyle = g; G.fillRect(0, 0, Wd, Ht);
    logo(m, 56 * K, 40 * K); txt("HS", m + 74 * K, 88 * K, 30, "#fff", 800); if (nsOnly && O.nsl) { txt("×", m + 126 * K, 88 * K, 26, "#93a3c2", 600); nsLogo(m + 156 * K, 62 * K, 30 * K); }
    var tall = Ht > Wd * 1.4, cy = tall ? 300 * K : 170 * K, ch = Math.min(Ht - cy - (tall ? 520 : 200) * K, 760 * K), cw = Wd - 2 * m;
    G.save(); G.shadowColor = "rgba(0,0,0,.45)"; G.shadowBlur = 50 * K; G.shadowOffsetY = 20 * K; rr(m, cy, cw, ch, 40 * K); G.fillStyle = "#f4f6fa"; G.fill(); G.restore();
    var ink = "#0b1736", dim = "#4d5b7c", p = 50 * K, d = new Date(V.d + "T12:00:00");
    txt(nsOnly ? "NS" : P3("DIENST", "SERVICE", "DIENST"), m + p, cy + 70 * K, 28, ink, 800); txt(d.toLocaleDateString(lcl(), { weekday: "short", day: "2-digit", month: "2-digit" }), m + cw - p, cy + 70 * K, 28, dim, 600, "right", 1);
    var sp = span(v), I = x.I, firstR = I.filter(isRide)[0], lastR = I.filter(isRide).slice(-1)[0];
    var bN = x.B ? (PL() === "fr" ? x.B.anf || x.B.an : x.B.an) : firstR ? nmA(firstR) : "", eN = x.E ? (PL() === "fr" ? x.E.anf || x.E.an : x.E.an) : lastR ? nmB(lastR) : "";
    var y2 = cy + 150 * K;
    txt(x.B || !nsOnly ? P3("Aanmelden", "Prise de service", "Dienstbeginn") : P3("Vertrek", "Départ", "Abfahrt"), m + p, y2, 24, dim, 600);
    txt(x.E || !nsOnly ? P3("Uit dienst", "Fin de service", "Dienstende") : P3("Aankomst", "Arrivée", "Ankunft"), m + cw - p, y2, 24, dim, 600, "right");
    if (sp && O.tm) { txt(hm(sp[0]), m + p, y2 + 80 * K, 72, ink, 600, "left", 1); txt(hm(sp[1]), m + cw - p, y2 + 80 * K, 72, ink, 600, "right", 1); }
    var ny = y2 + (O.tm ? 130 : 60) * K; var bT = shrink(bN, cw / 2 - p - 40 * K, 800, 36, .65); G.fillStyle = ink; G.fillText(bT, m + p, ny); var eT = shrink(eN, cw / 2 - p - 40 * K, 800, 36, .65); G.textAlign = "right"; G.fillText(eT, m + cw - p, ny); G.textAlign = "left";
    txt("→", m + cw / 2, y2 + 70 * K, 60, "#4d7cff", 700, "center");
    var dy = ny + 50 * K; G.setLineDash([12 * K, 10 * K]); G.strokeStyle = "#c9d2e4"; G.lineWidth = 4 * K; G.beginPath(); G.moveTo(m, dy); G.lineTo(m + cw, dy); G.stroke(); G.setLineDash([]);
    var cx = m + p, ccy = dy + 40 * K; I.filter(isRide).forEach(function (i) { var t = (isNsI(i) ? "NS " : "") + lab(i); font(800, 26); var w = G.measureText(t).width + 30 * K; if (cx + w > m + cw - p) { cx = m + p; ccy += 64 * K; } if (ccy > cy + ch - 200 * K) return; cx += chip(t, cx, ccy, 48 * K, col(i)) + 12 * K; });
    var sy = Math.min(cy + ch - 110 * K, ccy + 130 * K);
    var parts = [s.hs ? s.hs + " " + P3("HS", "CFH", "HE") : "", s.ns ? s.ns + " NS" : ""].filter(Boolean).join(" · ") + " " + P3("ritten", "trajets", "Fahrten");
    txt(parts, m + p, sy, 32, ink, 800); if (s.km != null) txt(s.km + " km", m + cw / 2, sy, 32, ink, 800, "center"); if (s.pz) txt(s.pz + " min " + P3("pauze", "pause", "Pause"), m + cw - p, sy, 28, dim, 700, "right");
    G.save(); rr(m, cy, cw, ch, 40 * K); G.clip(); var sh = 18 * K; if (nsOnly) { G.fillStyle = "#ffc917"; G.fillRect(m, cy + ch - sh, cw, sh); } else { G.fillStyle = "#ff4136"; G.fillRect(m, cy + ch - sh, cw * .4, sh); G.fillStyle = "#4d7cff"; G.fillRect(m + cw * .4, cy + ch - sh, cw * .4, sh); G.fillStyle = "#a5a8ab"; G.fillRect(m + cw * .8, cy + ch - sh, cw * .2, sh); } G.restore();
    if (tall) { font(900, 60); G.fillStyle = "#fff"; G.fillText(nsOnly ? P3("Onderweg met de trein", "En route en train", "Unterwegs mit dem Zug") : P3("Vandaag op het spoor", "Aujourd’hui sur les rails", "Heute auf der Schiene"), m, cy + ch + 140 * K); }
    foot(nsOnly);
  }
  function render(cv) {
    C = cv; Wd = 1080; Ht = O.fmt === "st" ? 1920 : O.fmt === "po" ? 1350 : 1080; C.width = Wd; C.height = Ht; G = C.getContext("2d"); K = 1;
    var I = items(V).I, nsOnly = I.some(isNsT) && !I.some(function (i) { return i.k === "rit" || i.k === "ps"; });
    if (O.sty !== "C") bg(nsOnly);
    (O.sty === "B" ? drawB : O.sty === "C" ? drawC : drawA)(V, nsOnly);
  }

  /* ---------- venster (in Mijn planning) ---------- */
  function seg(key, list, cur) { return '<div class="ddseg" role="group">' + list.map(function (o) { return '<button type="button" data-dd="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '">' + esc(o[1]) + '</button>'; }).join("") + '</div>'; }
  function tog(key, t) { return '<label class="ddtg"><span>' + esc(t) + '</span><input type="checkbox" data-ddc="' + key + '"' + (O[key] ? " checked" : "") + '></label>'; }
  function css() {
    if ($("ddcss")) return; var s = document.createElement("style"); s.id = "ddcss";
    s.textContent = "#mpd .dd{display:grid;gap:12px}#mpd .ddtop{display:flex;align-items:center;gap:10px}#mpd .ddtop b{font-size:18px;font-weight:900}#mpd .ddseg{display:flex;gap:4px;flex-wrap:wrap}#mpd .ddseg button{flex:1;padding:8px 8px;font-weight:700;font-size:13.5px}" +
      "#mpd .ddseg button[aria-pressed=true]{background:rgba(77,124,255,.22);border-color:#4d7cff}#mpd .ddtg{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid var(--ln);font-size:14px}#mpd .ddtg input[type=checkbox]{opacity:1;pointer-events:auto;-webkit-appearance:none;appearance:none;flex:none;width:48px;height:28px;padding:0;margin:0;border-radius:99px;background:#2a3555;border:1px solid var(--ln);position:relative;cursor:pointer;display:block}" +
      "#mpd .ddtg input[type=checkbox]::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .15s}#mpd .ddtg input[type=checkbox]:checked{background:#1fd38a;border-color:#1fd38a}#mpd .ddtg input[type=checkbox]:checked::after{transform:translateX(20px)}" +
      "@media(prefers-reduced-motion:reduce){#mpd .ddtg input[type=checkbox]::after{transition:none}}#mpd .ddtg span{min-width:0}" +
      "#mpd .ddpv{width:100%;max-width:330px;margin:0 auto;display:block;border-radius:16px;box-shadow:0 16px 36px rgba(0,0,0,.5);background:#060b18}#mpd .ddh{font-size:12.5px;color:var(--dm);margin:0}#mpd .ddgo{background:#ff4136!important;border-color:#ff4136!important;color:#fff;font-weight:800;min-height:46px}" +
      "#mpd .ddbt{display:grid;gap:8px}#mpd .ddbt button{min-height:46px;font-weight:800;width:100%}#mpd .ddwait{border:1px solid rgba(255,201,23,.45);background:rgba(255,201,23,.08);border-radius:12px;padding:10px 12px;font-size:13.5px}#mpd .ddl{font-size:12.5px;color:var(--dm);font-weight:700;margin:0 0 4px}";
    document.head.appendChild(s);
  }
  function view() {
    var M = $("mpm"); if (!M || !V) return; css();
    var ok = !O.na || done(V), h = '<div class="dd"><div class="ddtop"><button type="button" data-dd="back">← ' + esc(W("Terug", "Retour")) + '</button><b>' + esc(W("Dienst delen", "Partager le service")) + '</b></div>' +
      '<canvas class="ddpv" id="ddcv" role="img" aria-label="' + esc(W("Voorbeeld van het deelplaatje", "Aperçu de l’image")) + '"></canvas>' +
      '<div><p class="ddl">' + esc(W("Stijl", "Style")) + '</p>' + seg("sty", [["A", "A · " + W("Dienstverloop", "Déroulé")], ["B", "B · " + W("Kaartje", "Carte")], ["C", "C · " + W("Dienstkaartje", "Fiche")]], O.sty) + '</div>' +
      '<div><p class="ddl">' + esc(W("Formaat", "Format")) + '</p>' + seg("fmt", [["st", "Story 9:16"], ["po", "Post 4:5"], ["sq", W("Vierkant", "Carré")]], O.fmt) + '</div>' +
      '<div><p class="ddl">' + esc(W("Taal op het plaatje", "Langue de l’image")) + '</p>' + seg("lang", [["nl", "NL"], ["fr", "FR"], ["de", "DE"]], PL()) + '</div>' +
      '<div>' + tog("pn", W("Personeelsnummer tonen", "Afficher le numéro de personnel")) + tog("tm", W("Exacte tijden", "Heures exactes")) + tog("nr", W("Treinnummers", "Numéros de train")) + tog("na", W("Pas na de dienst delen", "Partager seulement après le service")) + tog("nsl", W("NS-logo tonen", "Afficher le logo NS")) + '</div>' +
      (ok ? '<div class="ddbt"><button type="button" class="ddgo" data-dd="share"' + (BUSY ? " disabled" : "") + '>' + esc(W("Delen…", "Partager…")) + '</button><button type="button" data-dd="png">⬇ ' + esc(W("Downloaden als PNG", "Télécharger en PNG")) + '</button></div>'
        : '<div class="ddwait">' + esc(W("Je kunt delen na je dienst (vanaf ", "Tu pourras partager après ton service (à partir de ") + hm(span(V)[1]) + ")." + W(" Zo weet niemand vooraf waar je bent.", " Ainsi personne ne sait à l’avance où tu es.")) + '</div>') +
      '<p class="ddh">' + esc(W("Nooit je naam. NS-ritten staan geel en apart; kilometers komen alleen uit HS-net.", "Jamais ton nom. Les trajets NS sont en jaune et à part ; les kilomètres viennent seulement du réseau CFH.")) + '</p></div>';
    M.innerHTML = h; draw();
  }
  function draw() { var cv = $("ddcv"); if (cv) render(cv); }
  function blob() { var cv = document.createElement("canvas"); render(cv); return new Promise(function (res) { cv.toBlob(res, "image/png"); }); }
  function fname() { return "hs-dienst-" + V.d + "-" + O.sty.toLowerCase() + ".png"; }
  function onClick(e) {
    var b = e.target.closest("[data-dd]"); if (!b || !V) return; var k = b.dataset.dd;
    if (k === "back") { var f = BACK; V = null; if (f) f(); return; }
    if (k === "sty" || k === "fmt" || k === "lang") { O[k] = b.dataset.v; keep(); view(); return; }
    if (k === "png" || k === "share") {
      if (O.na && !done(V)) return;
      BUSY = true; blob().then(function (bl) { BUSY = false; var file = new File([bl], fname(), { type: "image/png" });
        if (k === "share" && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: P3("Mijn dienst", "Mon service", "Mein Dienst") }).catch(function () {});
        var a = document.createElement("a"), u = URL.createObjectURL(bl); a.href = u; a.download = fname(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      }, function () { BUSY = false; });
    }
  }
  function onChange(e) { var c = e.target.closest("[data-ddc]"); if (!c || !V) return; O[c.dataset.ddc] = !!c.checked; keep(); view(); }
  var bound = false;
  function open(v, ctx) {
    V = v; X = ctx || {}; BACK = X.back || null;
    if (!NSIMG) { NSIMG = new Image(); NSIMG.onload = draw; NSIMG.src = "images/ns-logo-wit.png"; }
    var d = $("mpd"); if (d && !bound) { bound = true; d.addEventListener("click", onClick); d.addEventListener("change", onChange); }
    view();
    loadNet().then(function () { if (V) draw(); }, function () {});
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (V) draw(); });
  }
  window.HSDienstDeel = { open: open, active: function () { return !!V; }, refresh: view, close: function () { V = null; }, _render: render, _opt: O, _stats: function () { return V ? stats(V) : null; } };
})();
