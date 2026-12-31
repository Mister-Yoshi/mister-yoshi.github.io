/* HS-Diensten – Jaaroverzicht (alleen beheerder).
   Eén poster "HS in <jaar>" (ontwerp B: tegels zoals HS-Diensten) met alleen HS-cijfers, niets persoonlijks.
   Storingen, werkzaamheden en stakingen telt de Worker (?hsjaar, vanaf het moment van inbouwen; de beheerder kan eerdere aanvullen).
   De rittencijfers worden in de browser berekend met de rekenmotor (hs-net.js, wordt hier zelf geladen): elke dag van het jaar
   met de dienstregeling uit HS Net (dus doorgerekend, niet gemeten). Nieuwsberichten komen uit ?hsnieuws.
   Formaat 4:5 (1080×1350) of 9:16 (1080×1920), één taal (NL/FR/DE), PNG uit een canvas. Alleen het aanvullen gaat naar de Worker.
   Nodig op de pagina: $, TX, esc, HS, TRAIN_API. */
(function () {
  "use strict";
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function tok() { return typeof TOK !== "undefined" ? TOK : ""; }
  var FMT = { p: [1080, 1350], s: [1080, 1920] };
  var S = { y: null, f: "p", l: null }, CACHE = {}, NETP = null, RUN = 0;
  try { var o = JSON.parse(localStorage.getItem("hs_jaar") || "null"); if (o) { if (FMT[o.f]) S.f = o.f; if (/^(nl|fr|de)$/.test(o.l)) S.l = o.l; } } catch (e) { /* geen opslag */ }
  function keep() { try { localStorage.setItem("hs_jaar", JSON.stringify({ f: S.f, l: S.l })); } catch (e) { /* vol of privé */ } }
  function lang() { return S.l || (de() ? "de" : TX("nl", "fr")); }
  function years() { var d = new Date(), y = d.getFullYear(); return d.getMonth() === 0 ? [y - 1, y] : [y, y - 1]; }

  /* ---------- teksten op de poster (één taal) ---------- */
  var TT = {
    nl: { h: "HS in", sub: "Een jaar Hoggynesische Spoorwegen in cijfers", tr: "treinritten gereden", hst: "hogesnelheidsritten", hl: "HST", tkm: "treinkilometers", st: "stations · {n} lijnen",
      km: "km spoor, {h} km HSL", fl: "voertuigen in {n} typen", top: "drukste station", nw: "nieuwsberichten", sto: "storingen", stu: "{u} uur hinder", stk: "{n} stakingen", stk1: "1 staking", wk: "werkzaamheden", sl: "{n} stationssluitingen", sl1: "1 stationssluiting", src: "Uit HS Net · dienstregeling {y}", mo: "JFMAMJJASOND", mln: "mln", mld: "mld" },
    fr: { h: "La CFH en", sub: "Une année de Chemin de Fer Hoggynesiéns en chiffres", tr: "trajets en train", hst: "trajets à grande vitesse", hl: "TGV", tkm: "trains-kilomètres", st: "gares · {n} lignes",
      km: "km de voies, dont {h} km de LGV", fl: "véhicules de {n} types", top: "gare la plus fréquentée", nw: "actualités", sto: "perturbations", stu: "{u} heures de gêne", stk: "{n} grèves", stk1: "1 grève", wk: "travaux", sl: "{n} fermetures de gare", sl1: "1 fermeture de gare", src: "Données CFH · horaire {y}", mo: "JFMAMJJASOND", mln: "M", mld: "Md" },
    de: { h: "HE", sub: "Ein Jahr Hoggynesische Eisenbahnen in Zahlen", tr: "Zugfahrten", hst: "Hochgeschwindigkeitsfahrten", hl: "TGV", tkm: "Zugkilometer", st: "Bahnhöfe · {n} Linien",
      km: "km Strecke, davon {h} km SFS", fl: "Fahrzeuge in {n} Baureihen", top: "meistfrequentierter Bahnhof", nw: "Nachrichten", sto: "Störungen", stu: "{u} Stunden Einschränkungen", stk: "{n} Streiks", stk1: "1 Streik", wk: "Bauarbeiten", sl: "{n} Bahnhofsschließungen", sl1: "1 Bahnhofsschließung", src: "Aus HS Net · Fahrplan {y}", mo: "JFMAMJJASOND", mln: "Mio.", mld: "Mrd." } };
  var LOC = { nl: "nl-NL", fr: "fr-BE", de: "de-DE" };
  function nf(v, l) { return Math.round(v).toLocaleString(LOC[l]); }
  function big(v, l) { var T = TT[l], d = function (x) { return x.toLocaleString(LOC[l], { maximumFractionDigits: 2, minimumFractionDigits: 2 }); };
    return v >= 1e9 ? d(v / 1e9) + " " + T.mld : v >= 1e7 ? d(v / 1e6) + " " + T.mln : nf(v, l); }
  function rp(t, o) { return t.replace(/\{(\w)\}/g, function (m, k) { return o[k]; }); }

  /* ---------- rekenen ---------- */
  function netReady() {
    if (NETP) return NETP;
    NETP = new Promise(function (res, rej) {
      var go = function () { HS.net.load().then(res, rej); };
      if (window.HS && HS.net && HS.net.trips) return go();
      var s = document.createElement("script"); s.src = "hs-net.js?v=20261231b"; s.onload = go; s.onerror = rej; document.head.appendChild(s);
    }).catch(function (e) { NETP = null; throw e; });
    return NETP;
  }
  function nieuws(y) {
    if (typeof TRAIN_API === "undefined") return Promise.resolve(null);
    return fetch(TRAIN_API + "?hsnieuws=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) return null; return (j.list || []).filter(function (x) { return x && String(x.d || "").slice(0, 4) === String(y); }).length; }, function () { return null; });
  }
  function jaar(y) {
    if (typeof TRAIN_API === "undefined") return Promise.resolve(null);
    return fetch(TRAIN_API + "?hsjaar=" + y, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { return j && j.ok ? j : null; }, function () { return null; });
  }
  /* telt het hele jaar door, in stukjes zodat de pagina blijft reageren; prog(fractie) */
  function compute(y, prog) {
    if (CACHE[y]) return Promise.resolve(CACHE[y]);
    var my = ++RUN;
    return netReady().then(function () {
      var N = HS.net.get(), pt = function (id) { return HS.net.st(id) || (N.wp || []).filter(function (w) { return w.id === id; })[0]; };
      var km = 0, hsl = 0; (N.sp || []).forEach(function (s) { var a = pt(s.a), b = pt(s.b); if (!a || !b) return; var d = HS.net.km(a, b); km += d; if (s.t === "hsl") hsl += d; });
      var R = { y: y, tr: 0, hst: 0, tkm: 0, mo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], dep: {}, max: 0, st: (N.st || []).length, ln: (N.ln || []).length, km: km, hsl: hsl,
        fl: (N.fl || []).length, typ: Object.keys((N.fl || []).reduce(function (a, f) { if (f.mt) a[f.mt] = 1; return a; }, {})).length, nw: null };
      var LK = {}, pk = function (l, a, b) { var k = l.id + "|" + a + "|" + b; if (LK[k] == null) { var A = HS.net.st(a), B = HS.net.st(b), r = null;
        try { HS.net.useType(HS.net.tyOf(l)); r = HS.net.route(a, b); } catch (e) { r = null; } finally { HS.net.useType(null); }
        LK[k] = r ? r.km : A && B ? HS.net.km(A, B) * 1.2 : 0; } return LK[k]; };
      var d = new Date(y, 0, 1), end = new Date(y + 1, 0, 1), total = (end - d) / 864e5, done = 0;
      return new Promise(function (res, rej) {
        function step() {
          if (my !== RUN) return rej(new Error("stop"));
          try {
            for (var i = 0; i < 6 && d < end; i++) {
              var c = 0, m = d.getMonth();
              (N.ln || []).forEach(function (l) { var T; try { T = HS.net.trips(l, d); } catch (e) { return; }
                T.forEach(function (t) { c++; if (l.cat === "HS") R.hst++; var s = t.stops || [];
                  for (var j = 0; j < s.length; j++) { R.dep[s[j].s] = (R.dep[s[j].s] || 0) + 1; if (j) R.tkm += pk(l, s[j - 1].s, s[j].s); } }); });
              R.tr += c; R.mo[m] += c; if (c > R.max) R.max = c; d.setDate(d.getDate() + 1); done++;
            }
          } catch (e) { return rej(e); }
          if (prog) prog(done / total);
          if (d < end) setTimeout(step, 0); else res();
        }
        step();
      }).then(function () {
        var top = Object.keys(R.dep).sort(function (a, b) { return R.dep[b] - R.dep[a]; })[0]; R.top = top ? HS.net.st(top) : null; R.topN = top ? R.dep[top] : 0; delete R.dep;
        return Promise.all([nieuws(y), jaar(y)]).then(function (a) { R.nw = a[0]; R.sj = a[1]; CACHE[y] = R; return R; });
      });
    });
  }

  /* ---------- tekenen (canvas, letters van de pagina: Outfit en IBM Plex Mono) ---------- */
  var LOGO = [["M10 2h12L14 28H2z", "#ff4136"], ["M24 2h12l-8 26H16z", "#4d7cff"], ["M38 2h8l-8 26h-8z", "#a5a8ab"]];
  function rr(x, X, y, w, h, r) { x.beginPath(); x.moveTo(X + r, y); x.arcTo(X + w, y, X + w, y + h, r); x.arcTo(X + w, y + h, X, y + h, r); x.arcTo(X, y + h, X, y, r); x.arcTo(X, y, X + w, y, r); x.closePath(); }
  function font(x, w, px) { x.font = w + " " + px + "px Outfit, system-ui, sans-serif"; }
  function fitTx(x, t, w, px, max) { font(x, w, px); while (x.measureText(t).width > max && px > 10) { px *= 0.95; font(x, w, px); } return px; }
  function draw(R, W, H, l) {
    var c = document.createElement("canvas"); c.width = W; c.height = H; var x = c.getContext("2d"), T = TT[l], k = W / 520, tall = H / W > 1.5;
    x.fillStyle = "#060b18"; x.fillRect(0, 0, W, H);
    /* kop: logo, titel met het jaar in rood, ondertitel */
    var hy = (tall ? 60 : 26) * k, lw = 58 * k;
    x.save(); x.translate(30 * k, hy + 6 * k); x.scale(lw / 48, lw / 48); LOGO.forEach(function (p) { x.fillStyle = p[1]; x.fill(new Path2D(p[0])); }); x.restore();
    var tx = 30 * k + lw + 14 * k, tp = (tall ? 46 : 40) * k; font(x, 900, tp); x.fillStyle = "#eef3fc"; x.textBaseline = "alphabetic";
    var h1 = T.h + " "; if ("letterSpacing" in x) x.letterSpacing = (-1 * k) + "px"; x.fillText(h1, tx, hy + tp * 0.82); var yw = x.measureText(h1).width; x.fillStyle = "#ff4136"; x.fillText(String(R.y), tx + yw, hy + tp * 0.82); if ("letterSpacing" in x) x.letterSpacing = "0px";
    fitTx(x, T.sub, 500, 13 * k, W - tx - 24 * k); x.fillStyle = "#9fb0cf"; x.fillText(T.sub, tx, hy + tp * 0.82 + 20 * k);
    var sy = hy + tp + (tall ? 44 : 30) * k; ["#ff4136", "#4d7cff", "#a5a8ab"].forEach(function (col, i) { x.fillStyle = col; x.fillRect(i * W / 3, sy, W / 3 + 1, 5 * k); });
    /* tegels: één brede (ritten + maanden), dan 2 × 3 */
    var gx = 22 * k, gy = sy + 5 * k + 18 * k, gap = 10 * k, foot = 34 * k, cw = (W - 2 * gx - gap) / 2, avail = H - gy - foot - 8 * k;
    var rows = 4, hW = avail * (tall ? 0.24 : 0.29), hT = (avail - hW - rows * gap) / rows;
    function tile(X, Y, w, h) { rr(x, X, Y, w, h, 16 * k); x.fillStyle = "#0c1630"; x.fill(); x.strokeStyle = "rgba(160,182,235,.15)"; x.lineWidth = 1.2 * k; x.stroke(); }
    function num(X, Y, w, v, col, px) { px = fitTx(x, v, 900, px || 34 * k, w - 32 * k); x.fillStyle = col; if ("letterSpacing" in x) x.letterSpacing = (-1 * k) + "px"; x.fillText(v, X + 16 * k, Y); if ("letterSpacing" in x) x.letterSpacing = "0px"; return px; }
    function lab(X, Y, w, t) { fitTx(x, t, 600, 13 * k, w - 32 * k); x.fillStyle = "#9fb0cf"; x.fillText(t, X + 16 * k, Y); }
    function chip(X, Y, w, t, col) { font(x, 800, 11 * k); var tw = x.measureText(t).width + 18 * k, cx = X + w - 12 * k - tw, cy = Y + 12 * k, ch = 18 * k;
      x.save(); x.beginPath(); x.moveTo(cx + 3 * k, cy); x.lineTo(cx + tw + 6 * k, cy); x.lineTo(cx + tw - 3 * k, cy + ch); x.lineTo(cx - 6 * k, cy + ch); x.closePath(); x.fillStyle = col; x.fill(); x.fillStyle = "#fff"; x.fillText(t, cx + 7 * k, cy + ch * 0.72); x.restore(); }
    var Y = gy, Wd = W - 2 * gx, pxN = (tall ? 38 : 34) * k;
    tile(gx, Y, Wd, hW); var p0 = num(gx, Y + 16 * k + pxN * 0.85, Wd, nf(R.tr, l), "#ff4136", pxN); lab(gx, Y + 16 * k + p0 * 0.85 + 22 * k, Wd, T.tr);
    var bt = Y + 16 * k + p0 * 0.85 + 36 * k, bb = Y + hW - 16 * k, bw = (Wd - 32 * k - 11 * 4 * k) / 12, mx = Math.max.apply(null, R.mo) || 1;
    R.mo.forEach(function (v, i) { var bh = Math.max(2 * k, (bb - bt - 14 * k) * v / mx), bx = gx + 16 * k + i * (bw + 4 * k); x.fillStyle = "#4d7cff"; x.fillRect(bx, bb - 14 * k - bh, bw, bh);
      font(x, 600, 10 * k); x.fillStyle = "#5c6b8c"; x.textAlign = "center"; x.fillText(T.mo[i], bx + bw / 2, bb); x.textAlign = "left"; });
    Y += hW + gap;
    var cells = [
      [nf(R.hst, l), T.hst, "#4d7cff", T.hl, "#4d7cff"],
      [big(R.tkm, l), T.tkm, "#eef3fc"],
      [nf(R.st, l), rp(T.st, { n: nf(R.ln, l) }), "#eef3fc"],
      [nf(R.km, l), rp(T.km, { h: nf(R.hsl, l) }), "#eef3fc"],
      [nf(R.fl, l), rp(T.fl, { n: nf(R.typ, l) }), "#ffc917"],
      R.top ? [(l === "fr" ? R.top.nf || R.top.n : R.top.n) || "?", T.top, "#eef3fc", "№ 1", "#ff4136", 1] : [R.nw == null ? "–" : nf(R.nw, l), T.nw, "#eef3fc"]];
    /* storingen en werkzaamheden (Worker-telling); zonder telling een streepje */
    var J = R.sj, sn = J ? J.n : null, sx = function (a) { return a.filter(Boolean).join(" · "); };
    cells.push([sn ? nf(sn.storing, l) : "–", sx([T.sto, J && J.u ? rp(T.stu, { u: nf(J.u, l) }) : ""]), "#ff4136", "!", "#ff4136"]);
    cells.push([sn ? nf(sn.werkzaamheden, l) : "–", sx([T.wk, sn && sn.staking ? (sn.staking === 1 ? T.stk1 : rp(T.stk, { n: nf(sn.staking, l) })) : "", sn && sn.stationssluiting ? (sn.stationssluiting === 1 ? T.sl1 : rp(T.sl, { n: nf(sn.stationssluiting, l) })) : ""]), "#ffc917", "⚒", "#b8860b"]);
    cells.forEach(function (cl, i) { var X = gx + (i % 2) * (cw + gap), Yt = Y + Math.floor(i / 2) * (hT + gap); tile(X, Yt, cw, hT);
      var px = cl[5] ? 22 * k : pxN, ny = Yt + hT / 2 + px * 0.25 - 6 * k, ww = cl[5] ? cw - 40 * k : cw;
      if (cl[3]) chip(X, Yt, cw, cl[3], cl[4]);
      var p = num(X, ny, ww, cl[0], cl[2], px); lab(X, ny + 20 * k, cw, cl[1]); });
    /* voet: bron en (als bekend) het aantal nieuwsberichten */
    font(x, 500, 11 * k); x.fillStyle = "#7f8fb0"; var fy = H - foot / 2 + 2 * k;
    x.fillText(rp(T.src, { y: R.y }) + (R.top && R.nw ? " · " + nf(R.nw, l) + " " + T.nw : ""), 24 * k, fy);
    x.textAlign = "right"; x.fillText("hs.hg", W - 24 * k, fy); x.textAlign = "left";
    return c;
  }

  /* ---------- venster ---------- */
  function toast(t, bad) { var e = $("joyts"); if (!e) return; e.textContent = t; e.style.color = bad ? "#ff8a80" : "#1fd38a"; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); }
  function shell() {
    if ($("joyd")) return;
    var st = document.createElement("style");
    st.textContent = "#joyd .joybd{overflow:auto;min-height:0}#joyd .joyg{display:grid;grid-template-columns:320px minmax(0,1fr);min-height:100%}" +
      "#joyd .joyl{padding:14px 18px;display:flex;flex-direction:column;gap:6px;border-right:1px solid var(--ln)}#joyd h4{margin:10px 0 4px;font-size:12px;color:var(--dm);font-weight:700;text-transform:uppercase;letter-spacing:.06em}" +
      "#joyd .joych{display:flex;flex-wrap:wrap;gap:6px}#joyd .joych button{border-radius:999px;padding:7px 12px;font-size:13.5px;font-weight:600}#joyd .joych button[aria-pressed=true]{background:#1f4e8c;border-color:#4d7cff;color:#fff}" +
      "#joyd .joym{padding:18px;display:flex;flex-direction:column;align-items:center;gap:12px;background:radial-gradient(120% 90% at 50% 0%,#132550,transparent 70%);min-width:0}" +
      "#joyd canvas{height:min(64vh,620px);width:auto;max-width:100%;border-radius:14px;box-shadow:0 18px 40px rgba(0,0,0,.45);background:#060b18;display:block}" +
      "#joyd .joygo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800;padding:13px 22px;font-size:15px;border-radius:13px}#joyd .joygo:disabled{opacity:.5}" +
      "#joyd .joyts{min-height:18px;font-size:13px;font-weight:600}#joyd .joynote{font-size:12.5px;color:var(--dm);line-height:1.45;margin-top:6px}" +
      "#joyd .joyx{display:grid;grid-template-columns:1fr 1fr;gap:6px}#joyd .joyx label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--dm);font-weight:600}#joyd .joyx input{padding:7px 9px;border-radius:9px;width:100%}#joyd #joxgo{margin-top:6px;border-radius:10px;padding:8px 12px;font-weight:700}" +
      "#joyd .joyp{width:min(100%,360px);height:6px;border-radius:3px;background:#1d2c52;overflow:hidden}#joyd .joyp i{display:block;height:100%;width:0;background:#ffc917}" +
      "@media(max-width:900px){#joyd .joyg{grid-template-columns:1fr}#joyd .joyl{border-right:0;border-top:1px solid var(--ln);order:2}#joyd canvas{height:min(56vh,520px)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "joyd"; d.className = "abx"; d.setAttribute("aria-labelledby", "joydt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="joydt">' + esc(L3("Jaaroverzicht", "Bilan annuel", "Jahresrückblick")) + "</h2><p>" +
      esc(L3("Het jaar van HS in cijfers, als plaatje voor sociale media", "L’année de la CFH en chiffres, en image pour les réseaux sociaux", "Das Jahr der HE in Zahlen, als Bild für soziale Medien")) + "</p></div>" +
      '<button type="button" class="abclose" id="joydx" aria-label="Sluiten / Fermer">✕</button></header><div class="joybd"><div class="joyg">' +
      '<div class="joyl"><h4>' + esc(L3("Jaar", "Année", "Jahr")) + '</h4><div class="joych" id="joyy"></div>' +
      "<h4>" + esc(L3("Formaat", "Format", "Format")) + '</h4><div class="joych" id="joyf"></div>' +
      "<h4>" + esc(L3("Taal op het plaatje", "Langue de l’image", "Sprache des Bildes")) + '</h4><div class="joych" id="joyl"></div>' +
      "<h4>" + esc(L3("Storingen aanvullen", "Compléter les perturbations", "Störungen ergänzen")) + '</h4><p class="joynote" id="joxs" style="margin:0"></p><div class="joyx">' +
        [["storing", L3("Storingen", "Perturbations", "Störungen")], ["werkzaamheden", L3("Werkzaamheden", "Travaux", "Bauarbeiten")], ["staking", L3("Stakingen", "Grèves", "Streiks")], ["stationssluiting", L3("Stationssluitingen", "Fermetures", "Schließungen")], ["u", L3("Uren hinder", "Heures de gêne", "Stunden")]]
          .map(function (o) { return '<label>' + esc(o[1]) + '<input type="number" min="0" max="99999" inputmode="numeric" data-x="' + o[0] + '"></label>'; }).join("") +
        '</div><button type="button" id="joxgo">' + esc(L3("Aanvulling opslaan", "Enregistrer", "Ergänzung speichern")) + "</button>" +
      '<p class="joynote">' + esc(L3("Alleen HS-cijfers, niets persoonlijks. De ritten zijn doorgerekend met de dienstregeling uit HS Net voor elke dag van het jaar, niet gemeten. Storingen en werkzaamheden telt de Worker sinds 30 december 2026; wat daarvoor gebeurde, vul je hierboven aan.",
        "Uniquement des chiffres CFH, rien de personnel. Les trajets sont calculés jour par jour avec l’horaire de HS Net, pas mesurés. Le Worker compte les perturbations et travaux depuis le 30 décembre 2026 ; complète ci-dessus ce qui s’est passé avant.",
        "Nur HE-Zahlen, nichts Persönliches. Die Fahrten sind für jeden Tag mit dem Fahrplan aus HS Net berechnet, nicht gemessen. Störungen und Bauarbeiten zählt der Worker seit dem 30. Dezember 2026; was davor war, ergänzt du oben.")) + "</p></div>" +
      '<div class="joym"><canvas id="joypv"></canvas><div class="joyp" id="joyp" hidden><i></i></div><button type="button" class="joygo" id="joydl">' + esc(L3("Opslaan als PNG", "Enregistrer en PNG", "Als PNG speichern")) + '</button><div class="joyts" id="joyts" role="status"></div></div>' +
      "</div></div>";
    document.body.appendChild(d);
    $("joydx").onclick = function () { d.close(); };
    $("joydl").onclick = save; $("joxgo").onclick = extra;
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.y) S.y = +x.y; else if (x.f) S.f = x.f; else if (x.l) S.l = x.l; else return;
      keep(); chips(); show();
    });
  }
  function chips() {
    var ch = function (list, on, key) { return list.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + on(o[0]) + '">' + esc(o[1]) + "</button>"; }).join(""); };
    $("joyy").innerHTML = ch(years().slice().sort().map(function (y) { return [y, String(y)]; }), function (v) { return +v === S.y; }, "y");
    $("joyf").innerHTML = ch([["p", L3("4:5 bericht", "4:5 publication", "4:5 Beitrag")], ["s", L3("9:16 verhaal", "9:16 story", "9:16 Story")]], function (v) { return v === S.f; }, "f");
    $("joyl").innerHTML = ch([["nl", "NL"], ["fr", "FR"], ["de", "DE"]], function (v) { return v === lang(); }, "l");
  }
  var CUR = null;
  function show() {
    var bar = $("joyp"), dl = $("joydl"), y = S.y; CUR = null; dl.disabled = true;
    if (!CACHE[y]) { bar.hidden = false; bar.firstChild.style.width = "0"; toast(L3("Het jaar wordt doorgerekend…", "Calcul de l’année…", "Das Jahr wird berechnet…")); }
    compute(y, function (f) { bar.firstChild.style.width = Math.round(f * 100) + "%"; }).then(function (R) {
      if (y !== S.y) return; bar.hidden = true; CUR = R; xfill(R); dl.disabled = false; $("joyts").textContent = "";
      var F = FMT[S.f], fp = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 40px Outfit'), document.fonts.load('600 13px Outfit')]).catch(function () {}) : Promise.resolve();
      return fp.then(function () { var c = draw(R, F[0], F[1], lang()), pv = $("joypv"); pv.width = c.width; pv.height = c.height; pv.getContext("2d").drawImage(c, 0, 0); });
    }).catch(function (e) { if (e && e.message === "stop") return; bar.hidden = true; toast(L3("HS Net laden lukt niet", "Impossible de charger HS Net", "HS Net konnte nicht geladen werden"), 1); });
  }
  function save() {
    if (!CUR) return; var F = FMT[S.f], c = draw(CUR, F[0], F[1], lang());
    c.toBlob(function (bl) { if (!bl) return toast(L3("Opslaan lukt niet", "Échec de l’enregistrement", "Speichern fehlgeschlagen"), 1);
      var a = document.createElement("a"), u = URL.createObjectURL(bl); a.href = u; a.download = "hs-jaaroverzicht-" + CUR.y + "-" + lang() + "-" + F.join("x") + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      toast(L3("PNG gedownload", "PNG téléchargé", "PNG heruntergeladen")); }, "image/png");
  }
  /* aanvulling: wat de Worker zelf niet heeft geteld (vóór het inbouwen) */
  function xfill(R) {
    var J = R.sj, m = J && J.m, a = J && J.sinds, ys = Date.UTC(R.y, 0, 1);
    [].forEach.call(document.querySelectorAll("#joyd [data-x]"), function (e) { var k = e.dataset.x; e.value = m ? (k === "u" ? m.u : (m.n[k] || 0)) || "" : ""; });
    $("joxs").textContent = !J ? L3("Telling niet geladen.", "Comptage non chargé.", "Zählung nicht geladen.") : a && a > ys
      ? L3("De Worker telt sinds ", "Le Worker compte depuis le ", "Der Worker zählt seit ") + new Date(a).toLocaleDateString(LOC[de() ? "de" : TX("nl", "fr")], { day: "numeric", month: "long", year: "numeric" }) + L3(". Vul aan wat er daarvoor was.", ". Complète ce qui précède.", ". Ergänze, was davor war.")
      : !a ? L3("Nog niets geteld in dit jaar. Vul aan wat je weet.", "Rien de compté cette année. Complète ce que tu sais.", "In diesem Jahr noch nichts gezählt. Ergänze, was du weißt.") : L3("Het hele jaar is geteld.", "Toute l’année est comptée.", "Das ganze Jahr ist gezählt.");
  }
  function extra() {
    if (!CUR) return; var b = $("joxgo"), body = { token: tok(), op: "extra", y: CUR.y, n: {}, u: 0 };
    [].forEach.call(document.querySelectorAll("#joyd [data-x]"), function (e) { var v = Math.max(0, Math.round(+e.value || 0)); if (e.dataset.x === "u") body.u = v; else body.n[e.dataset.x] = v; });
    b.disabled = true;
    fetch(TRAIN_API + "?hsjaar=1", { method: "POST", body: JSON.stringify(body) }).then(function (r) { return r.json(); }).then(function (j) {
      b.disabled = false; if (!j || !j.ok) throw new Error(j && j.error);
      var y = CUR.y; return jaar(y).then(function (J) { if (CACHE[y]) CACHE[y].sj = J; show(); setTimeout(function () { toast(L3("Aanvulling opgeslagen", "Enregistré", "Gespeichert")); }, 50); });
    }).catch(function () { b.disabled = false; toast(L3("Opslaan lukt niet", "Échec de l’enregistrement", "Speichern fehlgeschlagen"), 1); });
  }
  function open() { shell(); if (S.y == null) S.y = years()[0]; var d = $("joyd"); if (!d.open) d.showModal(); chips(); show(); }
  window.HSJaar = { open: open, _compute: compute, _draw: draw, _state: function () { return S; } };
})();
