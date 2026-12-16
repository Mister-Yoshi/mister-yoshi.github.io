/* HS / CFH – gedeelde hulpjes voor alle HS-pagina's (laden vóór het eigen script van de pagina). */
(function (w) {
  // Tweetalige tekst: T("Vertrek", "Départs") -> beide talen, CSS toont de gekozen taal
  function T(nl, fr) { return '<span class="nl">' + nl + '</span><span class="fr">' + fr + "</span>"; }
  // HTML-veilig maken
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }
  // localStorage als JSON: ls(k) lezen, ls(k, v) schrijven, ls(k, null) wissen
  function ls(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(k));
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  // Gedeelde taalkeuze van alle HS-pagina's: altijd precies één taal (keuzelijst Nederlands / Français / Deutsch).
  // Duits wordt opgeslagen als {nl:true, fr:false, de:true}: de pagina bouwt Nederlands op en hs-de.js vertaalt dat naar het Duits.
  function lang() { var l = ls("hsstart4") || {}; if (l.de) return { nl: true, fr: false, de: true }; if (l.fr && !l.nl) return { nl: false, fr: true }; return { nl: true, fr: false }; }
  (function () { var l = ls("hsstart4"), n = lang(); if (!l || !!l.nl !== n.nl || !!l.fr !== n.fr) ls("hsstart4", n); })(); /* oude keuze NL + FR samen wordt Nederlands */
  var DE = !!lang().de;
  function langCode() { return DE ? "de" : lang().fr ? "fr" : "nl"; }
  function setLang(c) { ls("hsstart4", c === "de" ? { nl: true, fr: false, de: true } : c === "fr" ? { nl: false, fr: true } : { nl: true, fr: false }); location.reload(); }
  if (DE && !document.documentElement.hasAttribute("data-hsnotr")) { try { document.write('<script src="hs-de.js?v=20261216j"><\/script>'); } catch (e) {} }
  /* ---- Duits: tekst en attributen vertalen, ook alles wat later verschijnt ---- */
  function deOne(v) {
    var D = w.HSDE; if (!D || v == null) return v; var k = String(v).trim(); if (!k) return v;
    if (Object.prototype.hasOwnProperty.call(D.x, k)) return String(v).replace(k, D.x[k]);
    for (var i = 0; i < D.p.length; i++) { if (D.p[i][0].test(k)) return String(v).replace(k, k.replace(D.p[i][0], D.p[i][1])); }
    if (k.indexOf(" / ") > 0) { var a0 = k.split(" / ")[0].trim(); if (Object.prototype.hasOwnProperty.call(D.x, a0)) return String(v).replace(k, D.x[a0]); } /* "NL / FR"-labels: alleen het Duits */
    var o = String(v); D.w.forEach(function (r) { if (o.indexOf(r[0]) >= 0) o = o.split(r[0]).join(r[1]); });
    if (D.ph && /[a-z]/.test(o) && o.length <= 40) D.ph.forEach(function (r) { o = o.replace(r[0], r[1]); }); return o;
  }
  function deNode(n) {
    if (!n) return;
    if (n.nodeType === 3) { var p = n.parentNode; if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; if (p && p.closest && p.closest(".notr,[contenteditable]")) return; var v = deOne(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.nodeName)) return;
    ["placeholder", "title", "aria-label"].forEach(function (a) { var v = n.getAttribute(a); if (v) { var t = deOne(v); if (t !== v) n.setAttribute(a, t); } });
    if (n.nodeName === "INPUT" && /^(button|submit)$/.test(n.type) && n.value) { var t = deOne(n.value); if (t !== n.value) n.value = t; }
    if (n.nodeName === "TEXTAREA") return; for (var c = n.firstChild; c; c = c.nextSibling) deNode(c);
  }
  function deStart() {
    if (!DE || !w.HSDE || !document.body || document.documentElement.hasAttribute("data-hsnotr")) return; /* borden: eigen taal per bord, niet vertalen */ document.documentElement.lang = "de"; deNode(document.body); document.title = deOne(document.title);
    try { new MutationObserver(function (R) { R.forEach(function (r) { if (r.type === "characterData") deNode(r.target); else if (r.type === "attributes") deNode(r.target); else for (var i = 0; i < r.addedNodes.length; i++) deNode(r.addedNodes[i]); }); })
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] }); } catch (e) {}
  }
  /* ---- keuzelijst: vervangt de NL/FR-knoppen op elke pagina ---- */
  function langSelect() {
    var seen = [], C = [];
    document.querySelectorAll(".lng, #bnl, #lnl, #bnl2").forEach(function (e) { var g = e.classList && e.classList.contains("lng") ? e : (e.closest(".lng") || e.parentNode); if (g && seen.indexOf(g) < 0) { seen.push(g); C.push(g); } });
    C.forEach(function (g) {
      if (g.dataset.hsl) return; g.dataset.hsl = 1; var sl = document.createElement("select"); sl.className = "hslsel"; sl.setAttribute("aria-label", "Taal / Langue / Sprache");
      [["nl", "Nederlands"], ["fr", "Français"], ["de", "Deutsch"]].forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; sl.appendChild(op); });
      sl.value = langCode(); sl.onchange = function () { setLang(sl.value); }; g.style.display = "none"; g.parentNode.insertBefore(sl, g.nextSibling);
    });
    if (!document.getElementById("hslcss")) { var st = document.createElement("style"); st.id = "hslcss"; st.textContent = ".hslsel option{background:#13203a;color:#f2f5fb;font-weight:600}.hslsel option:checked{background:#2b4a85;color:#fff}.hslsel{color-scheme:dark;width:auto!important;max-width:150px;flex:0 0 auto!important;min-width:0;font:inherit;font-size:13px;font-weight:600;color:inherit;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:6px 28px 6px 12px;cursor:pointer;appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 15px) 55%,calc(100% - 10px) 55%;background-size:5px 5px;background-repeat:no-repeat}.hslsel option{color:#0d1733}"; document.head.appendChild(st); }
  }
  /* vrije tekst van het personeel (alleen NL/FR) in het Duits: een vaste Duitse zin per soort melding */
  function deFree(t, nl, force, de) { if (!DE && !force) return nl; if (de) return de; return ({ storing: "Störung im HE-Netz. Prüfen Sie Ihre Reise im HE-Reiseplaner.", werkzaamheden: "Bauarbeiten im HE-Netz. Prüfen Sie Ihre Reise im HE-Reiseplaner.", staking: "Streik bei der HE: Es fahren weniger oder keine Züge.", nacht: "Nachtunterbrechung: In dieser Nacht fahren keine Züge.", informatie: "Information der HE zu Ihrer Reise. Prüfen Sie Ihre Reise im HE-Reiseplaner.", operationeel: "In Betrieb — keine aktuellen Störungen im Netz" })[t] || "Information der HE."; }
  function ready() { langSelect(); deStart(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else setTimeout(ready, 0);
  // Het HS-logo: drie schuine blokken in rood, blauw en grijs
  function logo(h) {
    return '<svg viewBox="0 0 48 30" height="' + (h || 30) + '" aria-hidden="true"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg>';
  }
  w.HS = { T: T, esc: esc, ls: ls, lang: lang, logo: logo, langCode: langCode, setLang: setLang, de: deOne, deNode: deNode, deFree: deFree, isDE: function () { return DE; } };
  if (!w.T) w.T = T;
  if (!w.esc) w.esc = esc;
  if (!w.ls) w.ls = ls;
})(window);
