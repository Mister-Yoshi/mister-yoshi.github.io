/* HS TV: extra's op een bord in tv-stand (hs_reisinformatie.html&tv=1), volgens de Indeling uit hs_tv.html (localStorage hs_tv.lay):
   - zijbalk (links of rechts): klok en datum, HS Nieuws, storingen, volgende treinen vanaf een tweede HS-station;
   - band onderaan: "LET OP" met storingen/werkzaamheden en/of HS Nieuws; teksten wisselen om de 8 s (schuiven niet); leeg = verbergen of "HS rijdt normaal";
   - nachtstand (alleen HS-stations): als de volgende trein nog meer dan een uur weg is en het nacht is, een zachte klok met de eerste trein;
   - rondrit: op een kanaal na N minuten naar het volgende kanaal.
   Het bord zelf krijgt het overgebleven vak via window.HSFitBox. Geen bron = niets tonen (nooit verzonnen). */
(function () {
  "use strict";
  var P = new URLSearchParams(location.search); if (P.get("tv") !== "1" || !window.HSTVApp) return;
  var A = window.HSTVApp, C = A.get(), L = C.lay, hs = P.get("hs") || "", ns = (P.get("s") || "").toUpperCase();
  function pickLang() { return /^(nl|fr|de)$/.test(P.get("l")) ? P.get("l") : (function () { try { var g = HS.net.gwLang && HS.net.gwLang(hs); if (g && /^(nl|fr|de)$/.test(g.l || g)) return g.l || g; } catch (e) {} try { return HS.langCode() || "nl"; } catch (e) { return "nl"; } })(); }
  var lang = pickLang();
  var W = function (nl, fr, de) { return lang === "fr" ? fr : lang === "de" ? de : nl; }, esc = A.esc;
  var css = document.createElement("style");
  css.textContent = "#tvz{position:fixed;top:0;bottom:0;width:22vw;background:transparent;color:#eef3fc;font-family:Outfit,system-ui,sans-serif;padding:3.6vh 1.6vw 1.6vh;z-index:50;display:flex;flex-direction:column;gap:1.8vh;overflow:hidden;border:0!important}#tvz>div{background:rgba(10,20,48,.85);border:.12vw solid #1d2c52;border-radius:1.3vw;padding:2vh 1.3vw}" +
    "#tvz .ck{font:800 5.2vw/1 'IBM Plex Mono',monospace;letter-spacing:-.04em}#tvz .dt{color:#93a3c2;font-size:1.25vw;font-weight:600;margin-top:.6vh}" +
    "#tvz h3{font-size:.95vw;letter-spacing:.14em;text-transform:uppercase;color:#93a3c2;font-weight:800;margin:0 0 .8vh}#tvz .bx{padding:1vh 0;border-top:.08vw solid #1d2c52}#tvz h3+.bx{border-top:0;padding-top:0}#tvz .bx.s{border-left:.3vw solid #4d7cff;padding-left:.8vw;border-top:0;margin-bottom:.6vh}" +
    "#tvz .bx b{display:block;font-size:1.2vw;line-height:1.25;font-weight:700}#tvz .bx small{display:block;color:#9fb0cf;font-size:.95vw;margin-top:.3vh}#tvz .nx{display:flex;gap:.7vw;align-items:baseline;font-size:1.15vw;margin-bottom:.6vh}" +
    "#tvz .nx i{font:700 1.15vw 'IBM Plex Mono',monospace;font-style:normal;color:#ffc917}#tvz .nx span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}#tvz .nx em{font-style:normal;color:#9fb0cf;font-size:.9vw}#tvz .nx.x span{color:#ff4136;text-decoration:line-through}" +
    "#tvb{position:fixed;left:1.2vw;right:1.2vw;bottom:1.8vh;height:6.6vh;border-radius:1vw;background:#ffc917;color:#060b18;z-index:51;display:flex;align-items:center;gap:1.4vw;padding:0 1.6vw;font-family:Outfit,system-ui,sans-serif;font-weight:800;font-size:2vw;overflow:hidden}" +
    "#tvb .lo{background:#060b18;color:#ffc917;padding:.4vh 1vw;border-radius:.5vw;font-size:1.25vw;letter-spacing:.1em;flex:none}#tvb .tx{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .35s}#tvb .nr{font:700 1.2vw 'IBM Plex Mono',monospace;flex:none;opacity:.7}" +
    "#tvb.ok{background:#0c1630;color:#eef3fc}#tvb.ok .lo{background:#1fd38a;color:#060b18}#tvb.nws .lo{background:#b980ff;color:#060b18}" +
    "#tvn{position:fixed;inset:0;z-index:60;background:#020409;color:#5b6a8c;font-family:Outfit,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;transition:transform 2s}#tvn .ck{font:700 9vw/1 'IBM Plex Mono',monospace;color:#3b4867}#tvn p{font-size:1.8vw;font-weight:600}#tvn b{color:#8090b0}" +
    "@media (prefers-reduced-motion:reduce){#tvb .tx{transition:none}}";
  document.head.appendChild(css);
  var Z = null, B = null, N = null;
  var WK = P.get("m") === "wk"; /* zijbalk en band alleen op het Winkelscherm, niet op de gewone reizigersborden */
  if (WK && L.zb && (L.klok || L.nws || L.sto || L.nx)) { Z = document.createElement("aside"); Z.id = "tvz"; Z.className = "notr"; Z.style[L.kant === "l" ? "left" : "right"] = "0"; Z.style[L.kant === "l" ? "borderRightWidth" : "borderLeftWidth"] = ".15vw"; document.body.appendChild(Z); }
  if (WK && L.band) { B = document.createElement("div"); B.id = "tvb"; B.className = "notr"; B.hidden = true; B.innerHTML = '<span class="lo"></span><span class="tx"></span><span class="nr"></span>'; document.body.appendChild(B); }
  function box() {
    var w = innerWidth, h = innerHeight, zw = Z ? Z.offsetWidth : 0, bh = B && !B.hidden ? Math.max(0, innerHeight - B.getBoundingClientRect().top) + 8 : 0;
    if (Z) Z.style.bottom = bh + "px";
    var hi = document.getElementById("tvh"); if (hi) hi.style.bottom = "calc(2vw + " + bh + "px)"; if (hi && Z && L.kant !== "l") hi.style.right = "calc(2vw + " + zw + "px)";
    try { if (zw || bh) document.body.style.background = getComputedStyle(document.getElementById("stage")).backgroundColor; } catch (e) {}
    window.HSFitBox = zw || bh ? { x: L.kant === "l" ? zw : 0, y: 0, w: w - zw, h: h - bh } : null; if (window.HSFit) try { window.HSFit(); } catch (e) {}
  }
  addEventListener("resize", box);
  /* ---------- gegevens ---------- */
  var IT = [], NOW = function () { return Date.now(); };
  function fmtD(d) { var t = d.toLocaleDateString(W("nl-NL", "fr-BE", "de-DE"), { weekday: "long", day: "numeric", month: "long" }); return t.charAt(0).toUpperCase() + t.slice(1); }
  function stName(id) { try { var s = HS.net.st(id); return s ? (lang === "fr" ? s.nf || s.n : s.n) : id; } catch (e) { return id; } }
  function lab(l) { try { var t = HS.net.lab(l, lang === "fr"); return lang === "de" ? t.replace(/\bHST\b/, "TGV") : t; } catch (e) { return ""; } }
  function deps(id, n) { try { return HS.net.departures(id, new Date(NOW() - 6e4), n || 3).filter(function (x) { return !x.pass && !x.end; }); } catch (e) { return []; } }
  function sto() { return IT.filter(function (x) { return x.nu && (x.s === "storing" || x.s === "werk" || x.s === "info" || x.s === "ns"); }); }
  function nws() { return IT.filter(function (x) { return x.s === "nieuws"; }).sort(function (a, b) { return (b.top || 0) - (a.top || 0) || b.a - a.a; }); }
  function drawZ() {
    if (!Z) return; var d = new Date(), h = "";
    if (L.klok) h += '<div><div class="ck">' + A.hhmm(d) + '</div><div class="dt">' + esc(fmtD(d)) + "</div></div>";
    if (L.sto) { var S = sto(); h += "<div><h3>" + esc(W("Storingen", "Perturbations", "Störungen")) + "</h3>" + (S.length ? S.slice(0, 2).map(function (x) { return '<div class="bx s" style="border-left-color:' + A.col(x.s) + '"><b>' + esc(x.k) + "</b><small>" + esc(A.lab(x.s, lang)) + "</small></div>"; }).join("") : '<div class="bx s" style="border-left-color:#1fd38a"><b>' + esc(W("HS rijdt normaal", "La CFH circule normalement", "HE fährt normal")) + "</b></div>") + "</div>"; }
    if (L.nws) { var Nn = nws(); if (Nn.length) h += "<div><h3>" + esc(W("HS Nieuws", "Actualités CFH", "HE Aktuell")) + "</h3>" + Nn.slice(0, 2).map(function (x) { return '<div class="bx"><b>' + esc(x.k) + "</b><small>" + esc(new Date(x.a).toLocaleDateString(W("nl-NL", "fr-BE", "de-DE"), { day: "numeric", month: "long" })) + "</small></div>"; }).join("") + "</div>"; }
    if (L.nx && L.nx !== hs) { var D = deps(L.nx, 3); h += "<div><h3>" + esc(W("Vanaf ", "Depuis ", "Ab ") + stName(L.nx)) + "</h3>" + (D.length ? D.map(function (x) { return '<div class="nx' + (x.x ? " x" : "") + '"><i>' + A.hhmm(new Date(x.t)) + "</i><span>" + esc(stName(x.dest)) + "</span><em>" + esc(lab(x.line)) + (x.dl ? " +" + x.dl : "") + "</em></div>"; }).join("") : '<div class="nx"><span>' + esc(W("Geen treinen meer vandaag", "Plus de trains aujourd’hui", "Heute keine Züge mehr")) + "</span></div>") + "</div>"; }
    Z.innerHTML = h;
  }
  var BI = 0;
  function bandList() { var o = []; if (L.bw !== "n") o = o.concat(sto().map(function (x) { return { s: x.s, k: x.k }; })); if (L.bw !== "s") o = o.concat(nws().slice(0, 4).map(function (x) { return { s: "nieuws", k: x.k }; })); return o; }
  function drawB() {
    if (!B) return; var o = bandList(), was = B.hidden;
    if (!o.length) { if (L.leeg === "n") { B.hidden = false; B.className = "ok"; B.children[0].textContent = "✓"; B.children[1].textContent = W("HS rijdt normaal", "La CFH circule normalement", "HE fährt normal"); B.children[2].textContent = ""; } else B.hidden = true; }
    else { BI = BI % o.length; var x = o[BI]; B.hidden = false; B.className = x.s === "nieuws" ? "nws" : "";
      B.children[0].textContent = x.s === "nieuws" ? W("NIEUWS", "ACTU", "AKTUELL") : W("LET OP", "ATTENTION", "ACHTUNG"); B.children[1].textContent = x.k; B.children[2].textContent = o.length > 1 ? BI + 1 + "/" + o.length : ""; }
    if (was !== B.hidden) box();
  }
  function rot() { if (!B || B.hidden) return; var o = bandList(); if (o.length < 2) return; var t = B.children[1]; t.style.opacity = 0; setTimeout(function () { BI = (BI + 1) % o.length; drawB(); t.style.opacity = 1; }, 350); }
  function load() {
    var want = (Z && (L.sto || L.nws)) || B || L.nacht; if (!want) return Promise.resolve();
    return A.items(lang, { ns: !!ns, nsSt: ns || null, nws: !!(L.nws || (B && L.bw !== "s")), days: 1 }).then(function (x) { IT = x; drawZ(); drawB(); });
  }
  /* ---------- nachtstand ---------- */
  function night() {
    if (!L.nacht || !hs) return; var d = new Date(), hr = d.getHours(), nb = null; try { nb = HS.net.nbNow(); } catch (e) {} if (!nb && hr >= 6 && hr < 22) { if (N) { N.remove(); N = null; } return; }
    var D = deps(hs, 6), nx = D.filter(function (x) { return !x.x; })[0];
    if (!nx && !D.length) { try { if (!HS.net.st(hs)) return; } catch (e) { return; } }
    var far = !nx || nx.t - Date.now() > 60 * 6e4;
    if (!far) { if (N) { N.remove(); N = null; } return; }
    if (!N) { N = document.createElement("div"); N.id = "tvn"; N.className = "notr"; document.body.appendChild(N); }
    N.innerHTML = '<div class="ck">' + A.hhmm(d) + "</div><p>" + esc(stName(hs)) + "</p>" + (nb ? "<p><b>🌙 " + esc(W("Nachtonderbreking", "Interruption de nuit", "Nachtunterbrechung")) + "</b></p>" : "") + (nx ? "<p>" + esc(W("Eerste trein", "Premier train", "Erster Zug")) + " <b>" + A.hhmm(new Date(nx.t)) + "</b> · " + esc(lab(nx.line)) + " " + esc(W("naar", "vers", "nach")) + " <b>" + esc(stName(nx.dest)) + "</b></p>" : "<p>" + esc(W("Geen treinen", "Pas de trains", "Keine Züge")) + "</p>");
    N.style.transform = "translate(" + (Math.round(Math.random() * 40) - 20) + "px," + (Math.round(Math.random() * 40) - 20) + "px)";
  }
  /* ---------- rondrit ---------- */
  if (C.rot.on && C.ch.length > 1 && A.curCh() >= 0) setTimeout(function () { A.stepCh(1); }, Math.max(1, +C.rot.min || 2) * 6e4);
  /* ---------- start ---------- */
  function go() { lang = pickLang(); box(); drawZ(); load().then(night, night); }
  (window.HS && HS.net && HS.net.load ? HS.net.load().catch(function () {}) : Promise.resolve()).then(go);
  setInterval(function () { drawZ(); night(); }, 3e4);
  setInterval(function () { load().catch(function () {}); }, 3 * 6e4);
  setInterval(rot, 8e3);
  window.HSTvExtra = { box: box, items: function () { return IT; }, night: night, lay: L };
})();
