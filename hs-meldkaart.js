/* HS / CFH – meldingsplaatje voor HS Social (ontwerp B): kaartje als achtergrond van de kop, daaronder tijd en regels.
   Voor storingen, werkzaamheden, stakingen en aankomende reisinformatie (berichten van de soort Informatie en bijzondere dagen).
   Het kaartje komt helemaal uit HS-net (stations en sporen op hun echte plek) met de kust, de landsgrens en de gewesten
   uit data/hsr-geo.json, zodat er nooit een trein door het water lijkt te rijden. Gevolgen en teksten uit hs-impact.js.
   Laden na hs.js, hs-net.js en hs-impact.js. Gebruik: HSMeldkaart.load(), .list(STAT), .model(item, taal), .draw(ctx, W, H, model). */
(function (w) {
  "use strict";
  var N = w.HS.net, I = w.HS.impact, GEO = null, GP = null;
  var TC = { storing: ["#ff4136", "#ff6b62", "#ff8a82"], werkzaamheden: ["#ffc917", "#ffc917", "#ffd95a"], staking: ["#b980ff", "#b980ff", "#d4b3ff"], stationssluiting: ["#ff8a3d", "#ff8a3d", "#ffb27f"],
    nacht: ["#5b7cff", "#7fa2ff", "#9fb6ff"], informatie: ["#4d7cff", "#7fa2ff", "#9fb6ff"], info: ["#4d7cff", "#7fa2ff", "#9fb6ff"] };
  var ICP = { "🚆": ["M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM4 11h16M9 21l-2-4M15 21l2-4M8.5 14h.01M15.5 14h.01", "#ff8a82"],
    "🚌": ["M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2zM4 11h16M7 20v-3M17 20v-3M8 14h.01M16 14h.01", "#ffc917"],
    "💡": ["M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z", "#3ee0a1"],
    "🧭": ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM15.5 8.5l-2 5-5 2 2-5z", "#7fa2ff"] };
  var RI = { "🚆": "rgba(255,65,54,.2)", "🚌": "rgba(255,201,23,.18)", "💡": "rgba(31,211,138,.18)", "🧭": "rgba(77,124,255,.2)" };

  function T3(l, nl, fr) { return l === "fr" ? fr : l === "de" && w.HS.de && w.HSDE ? w.HS.de(nl) : nl; }
  function load() {
    if (GEO) return Promise.resolve(GEO);
    return fetch("data/hsr-geo.json").then(function (r) { return r.json(); }).then(function (g) {
      GEO = g; try { GP = { land: new Path2D(g.land), hsr: new Path2D(g.hsr), prov: (g.prov || []).map(function (p) { return new Path2D(p.d); }) }; } catch (e) { GP = null; }
      return g; }).catch(function () { return null; });
  }

  /* ---------- welke meldingen zijn er ---------- */
  function calAZ(c) { var hm = function (x) { return x ? (+x.slice(0, 2) * 60 + +x.slice(3)) * 6e4 : 0; }, d0 = new Date(c.d + "T00:00").getTime(), d1 = new Date((c.d2 || c.d) + "T00:00").getTime(),
    a = d0 + hm(c.h0), z = c.h1 ? d1 + hm(c.h1) + (!c.d2 && c.h0 && c.h1 <= c.h0 ? 864e5 : 0) : d1 + 864e5; return [a, z]; }
  function calSvc(c, l) { var v = c.t === "x" ? T3(l, "Geen treinen", "Pas de trains") : c.t === "we" ? T3(l, "Weekenddienst", "Horaire du week-end") : T3(l, "Doordeweekse dienst", "Horaire de semaine");
    if (c.x2 && c.t !== "x") v += T3(l, ", met extra treinen", ", avec trains supplémentaires"); return v; }
  function list(STAT, now) {
    now = now || Date.now(); var out = [], H = 28 * 864e5;
    (I.items(STAT, now) || []).forEach(function (it) { if (it.k === "plan" && it.p && it.p.type === "info") return; out.push(it); });
    N.plans().filter(function (p) { return p.type === "info" && +p.until > now && +p.from < now + H; }).forEach(function (p) {
      out.push({ k: "info", id: "i:" + p.id, a: +p.from, z: +p.until, tx: { nl: p.nl || p.fr || "", fr: p.fr || p.nl || "" } }); });
    ((N.get() || {}).cal || []).forEach(function (c, i) { if (!c || !c.d) return; var q = calAZ(c); if (q[1] <= now || q[0] > now + H) return; out.push({ k: "cal", id: "c:" + i + ":" + c.d, a: q[0], z: q[1], c: c }); });
    return out;
  }
  function from(it) { return it.k === "info" || it.k === "cal" ? it.a : +(it.D.from || it.D.t) || Date.now(); }
  function until(it) { return it.k === "info" || it.k === "cal" ? it.z : +it.D.until || 0; }
  function kind(it) { return it.k === "info" || it.k === "cal" ? "info" : I.TY[it.D.type] ? it.D.type : "storing"; }
  function per(a, b, l) { var s = I.dayTx(a, l) + " " + I.hmTx(a, l); if (b) s += " – " + (new Date(a).toDateString() === new Date(b).toDateString() ? "" : I.dayTx(b, l) + " ") + I.hmTx(b, l); return s; }
  function label(it, l, now) {
    now = now || Date.now(); var k = kind(it), t = I.TY[k] || I.TY.info, nw = from(it) <= now;
    var nm = it.k === "cal" ? (it.c.n || T3(l, "Bijzondere dag", "Jour particulier")) : it.k === "info" ? T3(l, "Reisinformatie", "Info voyageurs") : (l === "fr" ? t.fr : t.nl) + " · " + I.where(it.D, l === "fr" ? "fr" : "nl");
    return nm + " · " + (nw ? T3(l, "nu", "en cours") : per(from(it), 0, l));
  }

  /* ---------- teksten en kaart voor één melding ---------- */
  function infoTexts(it, l) {
    var o = I.blank(l === "de" ? "de" : l); o.chip = I.TY.info[l] || I.TY.info.nl;
    var plan = T3(l, "Bekijk je reisadvies in de HS-reisplanner.", "Consultez votre itinéraire dans le planificateur CFH.");
    if (it.k === "info") {
      var t = String(it.tx[l === "fr" ? "fr" : "nl"] || "").trim(); if (l === "de" && w.HS.deFree) t = it.tx.de || t;
      t = t.replace(/^(reisinformatie|info(rmation)? voyageurs|reiseinformation|informatie)\s*[–:-]\s*/i, "");
      var hd = "", rest = t, nl1 = t.indexOf("\n");
      if (nl1 > 0 && nl1 <= 90) { hd = t.slice(0, nl1).trim(); rest = t.slice(nl1 + 1).trim(); }
      else { var m = t.match(/^(.{8,70}?[.!?:])(\s|$)/); if (m) { hd = m[1].replace(/[.:]$/, ""); rest = t.slice(m[0].length).trim(); } else if (t.length <= 60) { hd = t; rest = ""; } }
      hd = hd.replace(/^(reisinformatie|info(rmation)? voyageurs|reiseinformation|informatie)\s*[–:-]\s*/i, "").replace(/[.:]$/, "");
      o.title = hd || T3(l, "Reisinformatie", "Info voyageurs"); o.sub = "";
      o.r = [{ on: rest ? 1 : 0, i: "💡", h: T3(l, "Wat verandert er?", "Ce qui change"), t: rest }, { on: 1, i: "🧭", h: T3(l, "Je reis", "Votre trajet"), t: plan }];
    } else {
      var c = it.c, ls = (c.ln || []).map(function (id) { var x = N.line(id); return x ? N.lab(x, l !== "nl") : ""; }).filter(Boolean);
      o.title = c.n || T3(l, "Bijzondere dag", "Jour particulier"); o.sub = calSvc(c, l);
      var adv = c.t === "x" ? T3(l, "Er rijden geen HS-treinen. Plan je reis van tevoren.", "Aucun train CFH ne circule. Prévoyez votre trajet à l’avance.")
        : c.t === "we" ? T3(l, "De treinen rijden volgens de weekenddienstregeling: minder treinen dan normaal.", "Les trains circulent selon l’horaire du week-end : moins de trains que d’habitude.")
        : T3(l, "De treinen rijden volgens de doordeweekse dienstregeling.", "Les trains circulent selon l’horaire de semaine.");
      if (c.x2 && c.t !== "x") adv += " " + T3(l, "Er rijden extra treinen.", "Des trains supplémentaires circulent.");
      o.r = [{ on: 1, i: "🚆", h: T3(l, "Welke treinen", "Quels trains"), t: ls.length ? I.andJ(ls, l) + "." : T3(l, "Alle lijnen van het HS-net.", "Toutes les lignes du réseau CFH.") },
        { on: 1, i: "💡", h: T3(l, "Advies", "Conseil"), t: adv }, { on: 1, i: "🧭", h: T3(l, "Je reis", "Votre trajet"), t: plan }];
    }
    return o;
  }
  function lineSegs(ids) { /* sporen van de gekozen lijnen, voor het uitlichten */
    var H = {}, F = {};
    ids.forEach(function (id) { var ln = N.line(id); if (!ln || ln.bus) return; var S2 = (ln.stops || []).map(function (x) { return x.s; });
      for (var i = 1; i < S2.length; i++) { var p = null; try { p = N.routeFor(ln, S2[i - 1], S2[i]); } catch (e) {} p = (p && p.path) || [S2[i - 1], S2[i]];
        for (var j = 1; j < p.length; j++) H[N.segKey(p[j - 1], p[j])] = 1; }
      S2.forEach(function (s) { if (N.st(s) && !N.st(s).wp) F[s] = 1; }); });
    return { hi: H, F: Object.keys(F) };
  }
  function model(it, l) {
    var k = kind(it), A = null, o, mp = null;
    if (it.k === "info" || it.k === "cal") {
      o = infoTexts(it, l);
      var ls = it.k === "cal" ? (it.c.ln || []) : []; if (ls.length) { var L = lineSegs(ls); var EN = []; ls.forEach(function (id) { var ln = N.line(id); if (!ln || ln.bus || !(ln.stops || []).length) return; [ln.stops[0].s, ln.stops[ln.stops.length - 1].s].forEach(function (x) { if (EN.indexOf(x) < 0 && N.st(x)) EN.push(x); }); }); mp = { hi: L.hi, F: L.F, show: EN.slice(0, 4) }; }
    } else {
      try { A = I.analyze(it); } catch (e) { A = null; }
      o = I.texts(A, l === "de" ? "de" : l);
      if (A) { var F = I.focus(A); if (F.length) mp = { A: A, F: F, show: F }; }
    }
    return { id: it.id, type: k, chip: o.chip, title: o.title, sub: o.sub, foot: o.foot, rows: (o.r || []).filter(function (r) { return r.on && (r.h || r.t); }), from: from(it), until: until(it), map: mp, l: l };
  }

  /* ---------- tekenen ---------- */
  var X, W, H, K;
  function font(wt, px, mono) { X.font = wt + " " + Math.round(px * K) + "px " + (mono ? "'IBM Plex Mono',ui-monospace,monospace" : "Outfit,system-ui,sans-serif"); }
  function rr(x, y, w2, h, r) { X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w2, y, x + w2, y + h, r); X.arcTo(x + w2, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w2, y, r); X.closePath(); }
  function wrap(t, maxW, maxL) { var a = String(t || "").split(/\s+/).filter(Boolean), out = [], cur = ""; a.forEach(function (x) { var n = cur ? cur + " " + x : x; if (X.measureText(n).width > maxW && cur) { out.push(cur); cur = x; } else cur = n; }); if (cur) out.push(cur);
    String(t || "").split("\n").length > 1 && (out = [].concat.apply([], String(t).split("\n").map(function (p) { return wrap(p, maxW); })));
    if (maxL && out.length > maxL) { out = out.slice(0, maxL); var s = out[maxL - 1]; while (s.length > 1 && X.measureText(s + "…").width > maxW) s = s.slice(0, -1); out[maxL - 1] = s.replace(/[\s,.;:]+$/, "") + "…"; } return out; }
  function logo(x, y, h) { var s = h / 30; [["#ff4136", [[10, 2], [22, 2], [14, 28], [2, 28]]], ["#4d7cff", [[24, 2], [36, 2], [28, 28], [16, 28]]], ["#a5a8ab", [[38, 2], [46, 2], [38, 28], [30, 28]]]].forEach(function (p) {
    X.beginPath(); p[1].forEach(function (q, i) { X[i ? "lineTo" : "moveTo"](x + q[0] * s, y + q[1] * s); }); X.closePath(); X.fillStyle = p[0]; X.fill(); }); }
  function blocks(tall) { var bw = 70 * K, bh = 190 * K * (tall ? 1.4 : 1), gx = 16 * K, x0 = W - 30 * K - 3 * bw - 2 * gx + bh * Math.tan(20 * Math.PI / 180) * .5;
    ["#ff4136", "#4d7cff", "#a5a8ab"].forEach(function (c, i) { X.fillStyle = c; var x = x0 + i * (bw + gx), k = bh * Math.tan(20 * Math.PI / 180); X.beginPath(); X.moveTo(x + k, -10 * K); X.lineTo(x + k + bw, -10 * K); X.lineTo(x + bw, bh); X.lineTo(x, bh); X.closePath(); X.fill(); });
    return x0 - 20 * K; }

  /* kaart: R = rechthoek op het plaatje, G = gebied (in R) waar de melding moet komen, top = labels niet hoger dan dit */
  function drawMap(M, R, G, top, lgd, left) {
    var NET = N.get(), mp = M.map || {}, A = mp.A, f = M.l === "fr";
    var F = (mp.F && mp.F.length ? mp.F : NET.st.filter(function (s) { return !s.wp; }).map(function (s) { return s.id; })).map(N.st).filter(Boolean);
    var xs = F.map(function (s) { return s.x; }), ys = F.map(function (s) { return s.y; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var whole = !mp.F, pw = Math.max(x1 - x0, 28), ph = Math.max(y1 - y0, 28), cx0 = (x0 + x1) / 2, cy0 = (y0 + y1) / 2; pw *= whole ? 1.08 : 1.3; ph *= whole ? 1.08 : 1.3;
    var gw = G.w, gh = G.h, k = Math.min(gw / pw, gh / ph); k = Math.min(k, (whole ? 18 : 34) * K);
    var ox = G.x + gw / 2 - cx0 * k, oy = G.y + gh / 2 - cy0 * k, P = function (s) { return [ox + s.x * k, oy + s.y * k]; };
    X.save(); X.beginPath(); X.rect(R.x, R.y, R.w, R.h); X.clip();
    X.fillStyle = "#08142e"; X.fillRect(R.x, R.y, R.w, R.h);
    if (GP) {
      X.save(); X.translate(ox, oy); X.scale(k, k); X.lineJoin = "round";
      [16, 10, 5].forEach(function (lw, i) { X.strokeStyle = "rgba(26,74,140," + (.22 + i * .17) + ")"; X.lineWidth = lw * K / k; X.stroke(GP.land); });
      X.fillStyle = "#141c34"; X.fill(GP.land); X.fillStyle = "#18264f"; X.fill(GP.hsr);
      X.save(); X.clip(GP.land); X.setTransform(1, 0, 0, 1, 0, 0); X.strokeStyle = "rgba(29,42,80,.55)"; X.lineWidth = 1.4 * K; X.beginPath();
      for (var d = -R.h; d < R.w; d += 9 * K) { X.moveTo(R.x + d, R.y + R.h); X.lineTo(R.x + d + R.h, R.y); } X.stroke(); X.restore();
      X.setLineDash([1 * K / k, 3.2 * K / k]); X.lineCap = "round"; X.strokeStyle = "#33457a"; X.lineWidth = 1.3 * K / k; GP.prov.forEach(function (p) { X.stroke(p); });
      X.setLineDash([5 * K / k, 3 * K / k]); X.strokeStyle = "rgba(90,111,168,.85)"; X.lineWidth = 1.8 * K / k; X.stroke(GP.hsr); X.setLineDash([]);
      X.restore();
    }
    X.lineCap = "round"; var SEGS = [];
    var seg = function (a, b, col, lw, dash, wt) { var A1 = N.st(a), B1 = N.st(b); if (!A1 || !B1) return; var p = P(A1), q = P(B1); SEGS.push([p[0], p[1], q[0], q[1], wt || 4]);
      X.strokeStyle = col; X.lineWidth = lw; X.setLineDash(dash || []); X.beginPath(); X.moveTo(p[0], p[1]); X.lineTo(q[0], q[1]); X.stroke(); X.setLineDash([]); };
    var dim = "#2a3d72";
    NET.sp.forEach(function (g) { var kk = N.segKey(g.a, g.b);
      if (A) { if (A.run[kk]) seg(g.a, g.b, "#4d7cff", 11 * K, null, 25); else if (A.cl && A.cl[kk]) seg(g.a, g.b, "#ff4136", 9 * K, [10 * K, 8 * K], 25); else seg(g.a, g.b, dim, 8 * K); }
      else if (mp.hi) { if (mp.hi[kk]) { seg(g.a, g.b, "rgba(127,162,255,.35)", 26 * K); seg(g.a, g.b, "#4d7cff", 11 * K, null, 25); } else seg(g.a, g.b, dim, 8 * K); }
      else seg(g.a, g.b, whole ? "#3d5fb8" : "#4d7cff", (whole ? 5 : 9) * K); });
    if (A) {
      var bus = []; A.bus.forEach(function (r) { for (var i = 1; i < r.length; i++) { var a = N.st(r[i - 1]), b = N.st(r[i]), p = A.path(null, r[i - 1], r[i]), len = 0; for (var j = 1; j < p.length; j++) len += N.km(N.st(p[j - 1]), N.st(p[j]));
        if (p.length > 1 && len <= N.km(a, b) * 1.6) for (var j2 = 1; j2 < p.length; j2++) bus.push([p[j2 - 1], p[j2]]); else bus.push([r[i - 1], r[i]]); } });
      bus.forEach(function (s) { seg(s[0], s[1], "#ffc917", 8 * K, [16 * K, 11 * K], 40); });
      (A.D.dis || []).forEach(function (x) { var p = A.path(null, x.a, x.b); for (var j = 1; j < p.length; j++) { var a = P(N.st(p[j - 1])), b = P(N.st(p[j])), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        X.fillStyle = "#ff4136"; X.beginPath(); X.arc(m[0], m[1], 16 * K, 0, 7); X.fill(); X.strokeStyle = "#fff"; X.lineWidth = 4.5 * K; X.beginPath(); X.moveTo(m[0] - 7 * K, m[1] - 7 * K); X.lineTo(m[0] + 7 * K, m[1] + 7 * K); X.moveTo(m[0] + 7 * K, m[1] - 7 * K); X.lineTo(m[0] - 7 * K, m[1] + 7 * K); X.stroke(); } });
    }
    var ATS = A ? N.ats(A.D) : [], isX = function (id) { return A && ATS.indexOf(id) >= 0 && A.D.mode !== "vt"; }, show = (mp.show || []).filter(function (id) { return N.st(id); }), inV = function (p) { return p[0] > R.x - 20 && p[0] < R.x + R.w + 20 && p[1] > R.y - 20 && p[1] < R.y + R.h + 20; };
    NET.st.forEach(function (s) { if (s.wp || show.indexOf(s.id) >= 0 || isX(s.id)) return; var p = P(s); if (!inV(p)) return; X.fillStyle = whole ? "rgba(238,243,252,.55)" : "rgba(238,243,252,.8)"; X.strokeStyle = "#0b1430"; X.lineWidth = 3 * K; X.beginPath(); X.arc(p[0], p[1], (whole ? 3.5 : 6) * K, 0, 7); X.fill(); X.stroke(); });
    /* het rode teken altijd bovenop; een station vlak ernaast wordt een klein bolletje, zodat het teken heel blijft */
    var XP = show.filter(isX).map(function (id) { return P(N.st(id)); }), nearX = function (p) { return XP.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 40 * K; }); };
    show.slice().sort(function (a, b) { return (isX(a) ? 1 : 0) - (isX(b) ? 1 : 0); }).forEach(function (id) { var p = P(N.st(id)); if (isX(id)) { X.fillStyle = "#ff4136"; X.beginPath(); X.arc(p[0], p[1], 22 * K, 0, 7); X.fill(); X.strokeStyle = "#fff"; X.lineWidth = 6 * K; X.beginPath(); X.moveTo(p[0] - 9 * K, p[1] - 9 * K); X.lineTo(p[0] + 9 * K, p[1] + 9 * K); X.moveTo(p[0] + 9 * K, p[1] - 9 * K); X.lineTo(p[0] - 9 * K, p[1] + 9 * K); X.stroke(); }
      else { var sm = nearX(p); X.fillStyle = "#fff"; X.strokeStyle = "#060b18"; X.lineWidth = (sm ? 3 : 6) * K; X.beginPath(); X.arc(p[0], p[1], (sm ? 7 : 13) * K, 0, 7); X.fill(); X.stroke(); } });
    /* namen: op de plek die het minst botst met andere namen, stations, sporen, de kop en de legenda */
    var FS = 27 * K; font(700, 27); var boxes = [], MK = show.map(function (id) { var p = P(N.st(id)); return [p[0], p[1], (isX(id) ? 26 : 17) * K]; });
    var segHit = function (r) { var n = 0; SEGS.forEach(function (q) { var dx = q[2] - q[0], dy = q[3] - q[1], L = Math.hypot(dx, dy), stp = Math.max(1, Math.ceil(L / (5 * K))); for (var u = 0; u <= stp; u++) { var x = q[0] + dx * u / stp, y = q[1] + dy * u / stp; if (x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]) { n += q[4]; break; } } }); return n; };
    show.slice().sort(function (a, b) { return (isX(a) ? -1 : 0) - (isX(b) ? -1 : 0); }).forEach(function (id) {
      var s = N.st(id), p = P(s), red = isX(id), t = N.name(s, f), tw = X.measureText(t).width, px = 12 * K, bw = tw + 2 * px, bh = FS + 16 * K, g = (red ? 32 : 24) * K, d = g * .72;
      var C0 = [[g, -bh / 2], [-g - bw, -bh / 2], [-bw / 2, -g - bh], [-bw / 2, g], [d, -d - bh], [-d - bw, -d - bh], [d, d], [-d - bw, d]], C = [], best = null, bs = 1e9;
      [1, 1.9, 2.8].forEach(function (f, fi) { C0.forEach(function (c) { var ex = c[0] === -bw / 2 ? c[0] : c[0] >= 0 ? c[0] * f : (c[0] + bw) * f - bw, ey = c[1] === -bh / 2 ? c[1] : c[1] >= 0 ? c[1] * f : (c[1] + bh) * f - bh; C.push([ex, ey, fi]); }); });
      C.forEach(function (c, ci) { var r = [p[0] + c[0], p[1] + c[1], bw, bh], pen = (ci % 8) * .3 + c[2] * 60;
        if (r[0] < R.x + 10 * K || r[0] + bw > R.x + R.w - 10 * K || r[1] + bh > R.y + R.h - 10 * K) pen += 1000;
        if (r[1] < top) pen += 700;
        if (left && r[0] < left) pen += 700;
        if (lgd && r[0] < lgd[0] + lgd[2] && r[0] + bw > lgd[0] && r[1] + bh > lgd[1] && r[1] < lgd[1] + lgd[3]) pen += 400;
        boxes.forEach(function (B) { if (r[0] < B[0] + B[2] && r[0] + bw > B[0] && r[1] < B[1] + B[3] && r[1] + bh > B[1]) pen += 500; });
        MK.forEach(function (m) { var cxp = Math.max(r[0], Math.min(m[0], r[0] + bw)), cyp = Math.max(r[1], Math.min(m[1], r[1] + bh)); if (Math.hypot(cxp - m[0], cyp - m[1]) < m[2] + 4 * K) pen += 300; });
        pen += segHit(r); if (pen < bs) { bs = pen; best = r; } });
      if (!red && bs >= 450) return; /* past nergens zonder over een andere naam of buiten beeld: liever geen naam dan een rommelig kaartje */
      if (c2lead(best, p, bw, bh, g)) { X.strokeStyle = "rgba(160,182,235,.55)"; X.lineWidth = 2.5 * K; X.beginPath(); X.moveTo(p[0], p[1]); var q = c2lead(best, p, bw, bh, g); X.lineTo(q[0], q[1]); X.stroke(); }
      boxes.push([best[0] - 6 * K, best[1] - 6 * K, best[2] + 12 * K, best[3] + 12 * K]);
      X.fillStyle = red ? "rgba(42,13,20,.94)" : "rgba(11,20,48,.92)"; rr(best[0], best[1], bw, bh, bh / 2); X.fill(); X.strokeStyle = red ? "rgba(255,65,54,.8)" : "rgba(160,182,235,.35)"; X.lineWidth = 2 * K; X.stroke();
      X.textAlign = "left"; X.textBaseline = "middle"; X.fillStyle = red ? "#ff8a80" : "#eef3fc"; X.fillText(t, best[0] + px, best[1] + bh / 2 + 1 * K); X.textBaseline = "alphabetic"; });
    X.restore();
  }
  /* verder weg gezette naam: een dun lijntje naar het station */
  function c2lead(r, p, bw, bh, g) { var cx = Math.max(r[0], Math.min(p[0], r[0] + bw)), cy = Math.max(r[1], Math.min(p[1], r[1] + bh)); return Math.hypot(cx - p[0], cy - p[1]) > g * 1.35 ? [cx, cy] : null; }
  function legendItems(M) {
    var l = M.l, mp = M.map || {}, A = mp.A, out = [["line", T3(l, "Trein rijdt", "Train")]];
    if (A) { if (A.bus.length) out.push(["bus", T3(l, "Bus", "Bus")]);
      if (N.ats(A.D).length && A.D.mode !== "vt") out.push(["x", A.D.mode === "ds" || A.D.type === "staking" && A.D.mode !== "ux" ? T3(l, "Treinen stoppen niet", "Pas d’arrêt") : T3(l, "Geen treinen", "Pas de trains")]);
      else if (A.cl && Object.keys(A.cl).length) out.push(["cl", T3(l, "Spoor dicht", "Voie fermée")]); }
    return out;
  }
  function legend(M, x, y, measure) {
    var L = legendItems(M); font(600, 22); var wT = L.reduce(function (a, g) { return a + X.measureText(g[1]).width + (g[0] === "x" ? 30 : g[0] === "land" ? 36 : 50) * K + 26 * K; }, 14 * K), h = 46 * K;
    if (measure) return [x, y - h, wT, h];
    X.fillStyle = "rgba(6,11,28,.82)"; rr(x, y - h, wT, h, 12 * K); X.fill(); var lx = x + 16 * K, ly = y - h / 2;
    L.forEach(function (g) {
      if (g[0] === "line" || g[0] === "cl") { X.strokeStyle = g[0] === "cl" ? "#ff4136" : "#4d7cff"; X.lineWidth = 8 * K; X.lineCap = "round"; X.setLineDash(g[0] === "cl" ? [8 * K, 7 * K] : []); X.beginPath(); X.moveTo(lx + 4 * K, ly); X.lineTo(lx + 36 * K, ly); X.stroke(); X.setLineDash([]); lx += 50 * K; }
      else if (g[0] === "bus") { X.strokeStyle = "#ffc917"; X.lineWidth = 7 * K; X.setLineDash([10 * K, 6 * K]); X.beginPath(); X.moveTo(lx, ly); X.lineTo(lx + 38 * K, ly); X.stroke(); X.setLineDash([]); lx += 50 * K; }
      else if (g[0] === "x") { X.fillStyle = "#ff4136"; X.beginPath(); X.arc(lx + 9 * K, ly, 9 * K, 0, 7); X.fill(); lx += 30 * K; }
      else { X.fillStyle = "#141c34"; rr(lx, ly - 10 * K, 26 * K, 20 * K, 5 * K); X.fill(); X.strokeStyle = "#1a4a8c"; X.lineWidth = 2 * K; X.stroke(); lx += 36 * K; }
      X.fillStyle = "#c9d3ea"; X.textBaseline = "middle"; X.fillText(g[1], lx, ly + 1 * K); X.textBaseline = "alphabetic"; lx += X.measureText(g[1]).width + 26 * K; });
  }
  function titleFit(t, maxW, px, maxL) { if (maxL > 2) { var two = titleFit(t, maxW, px, 2); if (two.px >= px * .72) return two; } var p = px, a; do { font(900, p); a = wrap(t, maxW); if (a.length <= maxL && a.every(function (s) { return X.measureText(s).width <= maxW; })) break; p -= 4; } while (p > 54); font(900, p); return { px: p, lines: wrap(t, maxW, maxL) }; }
  function dateBox(x, y, sm, big, col, h) { font(600, 22); var w1 = X.measureText(sm).width; font(700, 46, 1); var w2 = Math.max(w1, X.measureText(big).width) + 40 * K;
    X.fillStyle = col + "1f"; rr(x, y, w2, h, 16 * K); X.fill(); X.strokeStyle = col + "73"; X.lineWidth = 2 * K; X.stroke();
    font(600, 22); X.fillStyle = col; X.fillText(sm, x + 20 * K, y + 32 * K); font(700, 46, 1); X.fillStyle = "#eef3fc"; X.fillText(big, x + 20 * K, y + h - 16 * K); return w2; }

  function draw(ctx, w2, h2, M, opt) {
    opt = opt || {}; X = ctx; W = w2; H = h2; K = Math.min(W, H) / 1080;
    var l = M.l, tall = H > W * 1.4, noMap = !M.map, wide = W > H * 1.4 && !noMap, C = TC[M.type] || TC.info, PX = 70 * K;
    X.fillStyle = "#060b1a"; X.fillRect(0, 0, W, H);
    if (noMap) { var bg = X.createRadialGradient(W * .85, 0, 0, W * .85, 0, Math.max(W, H) * 1.05); bg.addColorStop(0, "#132248"); bg.addColorStop(.45, "#0a1230"); bg.addColorStop(1, "#060b1a"); X.fillStyle = bg; X.fillRect(0, 0, W, H); }
    /* kop opmeten: kicker, titel, ondertitel */
    var textW = wide ? W * .42 - PX : W - 2 * PX, tP = titleFit(String(M.title || "").replace(/ ([–-]) /g, "\u00a0$1 "), wide ? textW : noMap ? Math.min(textW - 200 * K, W * .78 - PX) : textW - 280 * K, tall ? 128 : wide ? 96 : noMap ? 104 : 112, noMap ? 3 : 2), tTop = (wide ? 120 : tall ? 150 : 110) * K;
    var subL = []; font(700, tall ? 40 : 34); if (M.sub) subL = wrap(M.sub, textW - (wide ? 0 : 60 * K), 2);
    var SUB0 = tP.px * .27 * K + (tall ? 40 : 34) * .92 * K + 8 * K, yT = tTop + 46 * K + tP.px * .82 * K, textBottom = yT + (tP.lines.length - 1) * tP.px * 1.02 * K + (subL.length ? 18 * K + SUB0 - (tall ? 50 : 44) * K + subL.length * (tall ? 50 : 44) * K : 0);
    /* kaart */
    if (!noMap) {
    var heroH = wide ? H : Math.round(H * (tall ? .52 : H > W * 1.1 ? .54 : .52)), R = wide ? { x: W * .36, y: 0, w: W * .64, h: H } : { x: 0, y: 0, w: W, h: heroH };
    var lgY = wide ? H - 40 * K : heroH - 22 * K, lgX = wide ? R.x + 40 * K : PX, LG = legend(M, lgX, lgY, true);
    var G = wide ? { x: R.x + R.w * .3, y: 90 * K, w: R.w * .64, h: H - 90 * K - 110 * K } : { x: PX, y: Math.max(heroH * (tall ? .38 : .42), textBottom + 40 * K), w: W - 2 * PX, h: 0 };
    if (!wide) G.h = Math.max(120 * K, lgY - LG[3] - 24 * K - G.y);
    drawMap(M, R, G, wide ? 0 : textBottom + 10 * K, LG, wide ? R.x + R.w * .26 : 0);
    /* overgang van kaart naar tekst */
    var gr;
    if (wide) { gr = X.createLinearGradient(R.x, 0, R.x + R.w * .45, 0); gr.addColorStop(0, "rgba(6,11,26,1)"); gr.addColorStop(.55, "rgba(6,11,26,.55)"); gr.addColorStop(1, "rgba(6,11,26,0)"); X.fillStyle = gr; X.fillRect(R.x, 0, R.w * .45, H); }
    else { var tb = Math.min(heroH * .7, textBottom + 30 * K); gr = X.createLinearGradient(0, 0, 0, heroH); gr.addColorStop(0, "rgba(6,11,26,.96)"); gr.addColorStop(Math.min(.9, tb / heroH * .7), "rgba(6,11,26,.72)"); gr.addColorStop(Math.min(.95, tb / heroH + .06), "rgba(6,11,26,0)"); gr.addColorStop(.86, "rgba(6,11,26,0)"); gr.addColorStop(1, "rgba(6,11,26,.92)"); X.fillStyle = gr; X.fillRect(0, 0, W, heroH); }
    legend(M, lgX, lgY);
    }
    blocks(tall);
    /* kicker, titel, ondertitel */
    var ky = tTop; X.fillStyle = C[1]; X.beginPath(); X.moveTo(PX + 8 * K, ky - 12 * K); X.lineTo(PX + 40 * K, ky - 12 * K); X.lineTo(PX + 32 * K, ky + 2 * K); X.lineTo(PX, ky + 2 * K); X.closePath(); X.fill();
    font(800, 24); X.save(); try { X.letterSpacing = (3 * K) + "px"; } catch (e) {} X.fillText(String(M.chip || "").toUpperCase(), PX + 54 * K, ky + 2 * K); X.restore();
    font(900, tP.px); X.fillStyle = "#eef3fc"; tP.lines.forEach(function (s, i) { X.fillText(s, PX, yT + i * tP.px * 1.02 * K); });
    var sy = yT + (tP.lines.length - 1) * tP.px * 1.02 * K; font(700, tall ? 40 : 34); X.fillStyle = C[2]; subL.forEach(function (s, i) { sy += i ? (tall ? 50 : 44) * K : SUB0; X.fillText(s, PX, sy); }); /* eerste regel onder de staarten van de titel (g, j, p) */
    /* tijd */
    var sY = textBottom + tP.px * .26 * K + 16 * K;
    if (noMap) { X.fillStyle = "#ff4136"; X.fillRect(PX, sY, 40 * K, 5 * K); X.fillStyle = "#4d7cff"; X.fillRect(PX + 40 * K, sY, 40 * K, 5 * K); X.fillStyle = "#a5a8ab"; X.fillRect(PX + 80 * K, sY, 40 * K, 5 * K); }
    var y = noMap ? sY + 40 * K : wide ? Math.max(textBottom + 40 * K, 330 * K) : heroH + 8 * K, bh = 96 * K, x = PX;
    /* een periode van een dag of langer als dagen (geen 00:00 of 02:00); de laatste dag eindigt pas als het na 06:00 is */
    var dayStart = function (t) { var q = new Date(t); q.setHours(0, 0, 0, 0); return q.getTime(); };
    var lastDay = M.until ? (new Date(M.until).getHours() < 6 ? dayStart(M.until - 864e5) : dayStart(M.until)) : 0;
    if (M.from && M.until && M.until - M.from >= 20 * 36e5) {
      var last = lastDay; x += dateBox(x, y, last > dayStart(M.from) ? T3(l, "van", "du") : T3(l, "hele dag", "toute la journée"), I.dayTx(M.from, l), C[1], bh) + 22 * K;
      if (last > dayStart(M.from)) { font(700, 40); X.fillStyle = "#9fb3ff"; X.fillText("→", x, y + bh / 2 + 14 * K); x += 66 * K; dateBox(x, y, T3(l, "tot en met", "au"), I.dayTx(last, l), C[1], bh); } }
    else if (M.from) { x += dateBox(x, y, I.dayTx(M.from, l), I.hmTx(M.from, l), C[1], bh) + 22 * K; font(700, 40); X.fillStyle = "#9fb3ff"; X.fillText("→", x, y + bh / 2 + 14 * K); x += 66 * K;
      if (M.until) dateBox(x, y, I.dayTx(M.until, l), I.hmTx(M.until, l), C[1], bh); else if (M.type !== "info") { font(700, tall ? 38 : 34); X.fillStyle = "#eef3fc"; X.fillText(T3(l, "tot nader bericht", "jusqu’à nouvel ordre"), x, y + bh / 2 + 12 * K); } }
    y += bh + (tall ? 44 : 30) * K;
    /* voet */
    var fy = H - (tall ? 110 : 64) * K, footTop = fy - 54 * K;
    X.fillStyle = "rgba(160,182,235,.16)"; X.fillRect(PX, footTop, (wide ? W * .36 - 10 * K - PX : W - 2 * PX), 2 * K);
    logo(PX, fy - 24 * K, 34 * K); font(700, 26); X.fillStyle = "#eef3fc"; X.fillText(M.foot || "", PX + 74 * K, fy - 6 * K);
    font(500, 20); X.fillStyle = "#9fb0d6"; X.fillText(T3(l, "Hoggynesische Spoorwegen", "Chemin de Fer Hoggynesiéns"), PX + 74 * K, fy + 22 * K);
    font(700, 22, 1); X.fillStyle = "#ffc917"; X.textAlign = "right"; X.fillText(l === "fr" ? "#CFH" : "#HS", (wide ? W * .36 - 10 * K : W - PX), fy + 6 * K); X.textAlign = "left";
    /* regels: zo groot als past */
    var rows = (opt.rows || M.rows).filter(function (r) { return r.on !== 0 && (r.h || r.t); }), colW = (wide ? W * .36 + 40 * K : W - PX) - PX, avail = footTop - 24 * K - y;
    var fitRows = function (s) { var ic = 54 * s * K, hs = 29 * s, ps = 24 * s, gap = 18 * s * K, L = []; rows.forEach(function (r) { font(500, ps); var pl = wrap(r.t, colW - ic - 22 * K, 10); L.push({ r: r, pl: pl, h: Math.max(ic, (r.h ? hs * 1.2 * K : 0) + pl.length * ps * 1.32 * K) }); });
      return { L: L, ic: ic, hs: hs, ps: ps, gap: gap, H: L.reduce(function (a, b) { return a + b.h; }, 0) + Math.max(0, L.length - 1) * gap }; };
    var best = fitRows(1); for (var s = noMap ? (W > H * 1.4 ? 1.2 : tall ? 2 : 1.7) : tall ? 1.45 : 1.15; s >= .7; s -= .05) { var t = fitRows(s); if (t.H <= avail) { best = t; break; } best = t; }
    while (best.L.length > 1 && best.H > avail) { rows = rows.slice(0, -1); best = fitRows(.85); }
    best.L.forEach(function (o) { var r = o.r; X.fillStyle = RI[r.i] || "rgba(77,124,255,.2)"; rr(PX, y, best.ic, best.ic, 14 * K); X.fill(); var ip = ICP[r.i] || ICP["💡"]; X.save(); X.translate(PX + best.ic * .2, y + best.ic * .2); X.scale(best.ic * .6 / 24, best.ic * .6 / 24); X.strokeStyle = ip[1]; X.lineWidth = 2.1; X.lineCap = "round"; X.lineJoin = "round"; try { X.stroke(new Path2D(ip[0])); } catch (e) {} X.restore();
      var yy = y, tx = PX + best.ic + 20 * K; if (r.h) { font(800, best.hs); X.fillStyle = "#eef3fc"; yy += best.hs * .95 * K; X.fillText(r.h, tx, yy); } font(500, best.ps); X.fillStyle = "#c9d3ea"; o.pl.forEach(function (s2) { yy += best.ps * 1.32 * K; X.fillText(s2, tx, yy); }); y += o.h + best.gap; });
  }
  w.HSMeldkaart = { load: load, list: list, model: model, draw: draw, label: label, kind: kind, TC: TC, _geo: function () { return GP; } };
})(window);
