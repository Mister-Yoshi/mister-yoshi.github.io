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
  /* taal van de meldingen (push op de telefoon): altijd één taal, los van de taal van de site te kiezen */
  function nfLang() { var v = ls("hs_nflang"); return v === "nl" || v === "fr" || v === "de" ? v : langCode(); }
  function nfSeg(cb) {
    if (!document.getElementById("hsnfcss")) { var st = document.createElement("style"); st.id = "hsnfcss"; st.textContent = ".hsnfs{display:inline-flex;gap:3px;padding:3px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);flex-wrap:wrap}.hsnfs button{font:inherit;font-size:13px;font-weight:600;color:#c9d3e6!important;background:transparent!important;border:0!important;border-radius:9px!important;padding:6px 11px!important;margin:0!important;cursor:pointer;box-shadow:none!important}.hsnfs button:hover{color:#fff!important;background:rgba(255,255,255,.08)!important}.hsnfs button[aria-checked=true]{color:#fff!important;background:#2b4a85!important}.hsnfs button:focus-visible{outline:2px solid #8fb0ff;outline-offset:1px}"; document.head.appendChild(st); }
    var w = document.createElement("div"); w.className = "hsnfs notr"; w.setAttribute("role", "radiogroup"); w.setAttribute("aria-label", "Taal van de meldingen / Langue des notifications / Sprache der Benachrichtigungen");
    function draw() { var c = nfLang(); [].forEach.call(w.children, function (b) { b.setAttribute("aria-checked", b.dataset.k === c); }); }
    [["nl", "Nederlands"], ["fr", "Français"], ["de", "Deutsch"]].forEach(function (o) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.k = o[0]; b.textContent = o[1];
      b.onclick = function (e) { if (e) e.stopPropagation(); if (nfLang() === o[0] && ls("hs_nflang")) return; ls("hs_nflang", o[0]); draw(); if (cb) cb(o[0]); }; w.appendChild(b); });
    draw(); return w;
  }
  function setLang(c) { ls("hsstart4", c === "de" ? { nl: true, fr: false, de: true } : c === "fr" ? { nl: false, fr: true } : { nl: true, fr: false }); location.reload(); }
  if (DE && !document.documentElement.hasAttribute("data-hsnotr")) { try { document.write('<script src="hs-de.js?v=20270102h"><\/script>'); } catch (e) {} }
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
    /* tabtitel: pagina's die hem later zelf zetten */
    try { var tt = document.querySelector("title"); if (tt) new MutationObserver(function () { var v = deOne(document.title); if (v !== document.title) document.title = v; }).observe(tt, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  }
  /* ---- keuzelijst: vervangt de NL/FR-knoppen op elke pagina ---- */
  function langSelect() {
    var seen = [], C = [];
    document.querySelectorAll(".lng, #bnl, #lnl, #bnl2, .sblng").forEach(function (e) { if (e.tagName === "INPUT") return; /* OBIS: #lnl is daar het selectievak van de schermtaal */ var g = e.classList && (e.classList.contains("lng") || e.classList.contains("sblng")) ? e : (e.closest(".lng") || e.parentNode); if (g && seen.indexOf(g) < 0) { seen.push(g); C.push(g); } });
    C.forEach(function (g) {
      if (g.dataset.hsl) return; g.dataset.hsl = 1; var O = [["nl", "Nederlands"], ["fr", "Français"], ["de", "Deutsch"]], cur = langCode();
      /* eigen menu i.p.v. <select>: het native lijstje (en de selectiekleur) is in Chrome op Windows niet te stijlen */
      var w = document.createElement("div"); w.className = "hslw"; var bt = document.createElement("button"); bt.type = "button"; bt.className = "hslsel"; bt.setAttribute("aria-haspopup", "listbox"); bt.setAttribute("aria-expanded", "false"); bt.setAttribute("aria-label", "Taal / Langue / Sprache");
      bt.textContent = (O.filter(function (o) { return o[0] === cur; })[0] || O[0])[1]; var m = document.createElement("div"); m.className = "hslm"; m.setAttribute("role", "listbox"); m.hidden = true;
      O.forEach(function (o) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "option"); b.dataset.v = o[0]; b.textContent = o[1]; if (o[0] === cur) { b.className = "on"; b.setAttribute("aria-selected", "true"); } b.onclick = function () { shut(); if (o[0] !== cur) setLang(o[0]); }; m.appendChild(b); });
      function shut() { m.hidden = true; bt.setAttribute("aria-expanded", "false"); }
      function open() { m.hidden = false; bt.setAttribute("aria-expanded", "true"); var r = bt.getBoundingClientRect(); m.style.minWidth = r.width + "px"; (m.querySelector(".on") || m.firstChild).focus(); }
      bt.onclick = function (e) { e.stopPropagation(); m.hidden ? open() : shut(); };
      bt.onkeydown = function (e) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(); } };
      m.onkeydown = function (e) { var a = [].slice.call(m.children), k = a.indexOf(document.activeElement); if (e.key === "ArrowDown") { e.preventDefault(); a[(k + 1) % a.length].focus(); } else if (e.key === "ArrowUp") { e.preventDefault(); a[(k + a.length - 1) % a.length].focus(); } else if (e.key === "Escape" || e.key === "Tab") { shut(); bt.focus(); } };
      document.addEventListener("click", function (e) { if (!w.contains(e.target)) shut(); });
      w.appendChild(bt); w.appendChild(m); g.style.display = "none"; g.parentNode.insertBefore(w, g.nextSibling);
    });
    if (!document.getElementById("hslcss")) { var st = document.createElement("style"); st.id = "hslcss"; st.textContent = ".hslw{position:relative;flex:0 0 auto!important;display:inline-block}.hslw .hslsel{width:auto!important;margin:0!important;font:inherit;font-size:13px;font-weight:600;color:inherit;background-color:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.18)!important;border-radius:999px!important;padding:6px 28px 6px 12px!important;cursor:pointer;white-space:nowrap;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%)!important;background-position:calc(100% - 15px) 55%,calc(100% - 10px) 55%!important;background-size:5px 5px!important;background-repeat:no-repeat!important}.hslsel:hover,.hslsel[aria-expanded=true]{border-color:rgba(255,255,255,.4)}.hslm{position:absolute;right:0;top:calc(100% + 6px);z-index:9999;background:#13203a;border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:5px;box-shadow:0 12px 30px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:2px}.hslm[hidden]{display:none}.hslw .hslm button{font:inherit;font-size:13.5px;font-weight:600;text-align:left;color:#e8edf7!important;background:transparent!important;border:0!important;border-radius:8px!important;padding:8px 12px!important;margin:0!important;box-shadow:none!important;cursor:pointer;white-space:nowrap}.hslw .hslm button:hover,.hslw .hslm button:focus-visible{background:#2b4a85!important;color:#fff!important;outline:none}.hslw .hslm button.on{color:#fff!important;background:rgba(255,65,54,.22)!important}.hslw .hslm button.on:hover{background:#2b4a85!important}.hslm button.on::after{content:\" ✓\";color:#ff6b61}"; document.head.appendChild(st); }
  }
  /* vrije tekst van het personeel (alleen NL/FR) in het Duits: een vaste Duitse zin per soort melding */
  function deFree(t, nl, force, de) { if (!DE && !force) return nl; if (de) return de; return ({ storing: "Störung im HE-Netz. Prüfen Sie Ihre Reise im HE-Reiseplaner.", werkzaamheden: "Bauarbeiten im HE-Netz. Prüfen Sie Ihre Reise im HE-Reiseplaner.", staking: "Streik bei der HE: Es fahren weniger oder keine Züge.", nacht: "Nachtunterbrechung: In dieser Nacht fahren keine Züge.", stationssluiting: "Bahnhof vorübergehend geschlossen. Die Züge fahren ohne Halt durch. Prüfen Sie Ihre Reise im HE-Reiseplaner.", informatie: "Information der HE zu Ihrer Reise. Prüfen Sie Ihre Reise im HE-Reiseplaner.", operationeel: "In Betrieb — keine aktuellen Störungen im Netz" })[t] || "Information der HE."; }
  function ready() { langSelect(); deStart();
    /* vensters die later verschijnen (Meldingen, UvB, Abonnementen, Storingsbeheer) hebben nog oude NL/FR-knoppen: ook die vervangen */
    try { var lq = 0; new MutationObserver(function () { if (lq) return; lq = 1; setTimeout(function () { lq = 0; if (document.querySelector(".sblng:not([data-hsl])")) langSelect(); optFlat(); }, 0); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    optFlat(); }
  /* Een keuzelijst (<option>) kan geen opmaak tonen: <span class="nl">…</span><span class="fr">…</span> werd dan "2e klas2e classe".
     Zulke opties krijgen gewoon de tekst in de taal van de site. */
  function optFlat() { try { [].forEach.call(document.querySelectorAll("option"), function (o) { if (!o.firstElementChild) return; var n = o.querySelector(".nl"), f = o.querySelector(".fr"); if (!n && !f) return;
    var l = {}; try { l = HS.lang(); } catch (e) {} o.textContent = ((l.fr && !l.nl ? f || n : n || f) || o).textContent; }); } catch (e) {} }
  /* Inloggen bij de Worker (elke HS-pagina): stuur het kenmerk van dit apparaat mee en bewaar wat de Worker teruggeeft. Het geeft geen toegang:
     de Worker herkent er alleen een apparaat aan waarop je eerder inlogde (melding bij een nieuw apparaat, eigen teller voor foute pogingen). */
  (function () { var of = w.fetch; if (!of) return; w.fetch = function (u, o) {
    var login = false; try { if (o && typeof o.body === "string" && /workers\.dev\/\?(unlock|pk=auth|hsauth)\b/.test(String(u))) { var b = JSON.parse(o.body); if (b && typeof b === "object" && (!/hsauth/.test(String(u)) || b.op === "redeem")) { login = true; var d = localStorage.getItem("hs_dev"); if (d && !b.dev) { b.dev = d; o = Object.assign({}, o, { body: JSON.stringify(b) }); } } } } catch (e) {}
    var p = of.call(this, u, o); if (login) p.then(function (r) { r.clone().json().then(function (j) { if (j && j.ok && j.dev) localStorage.setItem("hs_dev", j.dev); }).catch(function () {}); }).catch(function () {}); return p; }; })();
  /* laatste activiteit op een HS-pagina in deze browser: HS-Diensten vergrendelt op een gedeelde pc na 30 minuten zonder gebruik */
  (function () { var t0 = 0; function act() { var n = Date.now(); if (n - t0 < 15e3) return; t0 = n; try { localStorage.setItem("hs_act", n); } catch (e) {} } ["pointerdown", "keydown", "wheel"].forEach(function (k) { document.addEventListener(k, act, { passive: true, capture: true }); }); })();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else setTimeout(ready, 0);
  // Het HS-logo: drie schuine blokken in rood, blauw en grijs
  function logo(h) {
    return '<svg viewBox="0 0 48 30" height="' + (h || 30) + '" aria-hidden="true"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></svg>';
  }
  /* de echte vervoerder van een trein, uit de naam die NS, Transitous of treinposities geeft. NS plakt het merk van de provincie ervoor:
     "Blauwnet A" of "Blauwnet Arriva Stoptrein" = Arriva, "RRReis K" = Keolis, "R-net Qb" = Qbuzz. Onbekend = de naam zelf; leeg blijft leeg. */
  function opNaam(x) {
    var s = String(x || "").replace(/\s+/g, " ").trim().replace(/\s*\b(stoptrein|sneltrein|sprinter|intercity direct|intercity|nachttrein)$/i, "").trim(), m = s.match(/^(?:Blauwnet|RRReis|R-net)\s+(.+)$/i); if (m) s = m[1];
    return /^(a|arr|arriva)\b/i.test(s) ? "Arriva" : /^(k|keolis|syntus)\b/i.test(s) ? "Keolis" : /^(q|qb|qbuzz)\b/i.test(s) ? "Qbuzz" : /^(ns int|ice$|ecd?$|eurocity)/i.test(s) ? "NS International" : /^(ns\b|nederlandse spoorwegen)/i.test(s) ? "NS"
      : /^(eurostar|eur$|thalys)/i.test(s) ? "Eurostar" : /^(db\b|deutsche bahn)/i.test(s) ? "DB" : /^(nmbs|sncb)/i.test(s) ? "NMBS" : /^vias\b/i.test(s) ? "VIAS" : /^eurobahn/i.test(s) ? "Eurobahn" : /^(bea$|bentheimer)/i.test(s) ? "Bentheimer Eisenbahn" : s.slice(0, 26);
  }
  /* alle HS-meldingen uit ?hsstatus: de belangrijkste plus status.meer. Geeft {nu: [...], plan: [...]}; wat voorbij is valt weg */
  function mld(st, now) {
    now = now || Date.now(); var A = st ? [st].concat(st.meer || []) : [];
    A = A.filter(function (m) { return m && m.type && m.type !== "operationeel" && !(m.until && now > m.until && !m.rec) && !(m.rec && m.norm && now > m.norm); });
    var P = function (m) { return +m.from > now + 6e4 && m.type !== "nacht"; }; return { nu: A.filter(function (m) { return !P(m); }), plan: A.filter(P).sort(function (a, b) { return a.from - b.from; }) };
  }
  function mldTx(m) { return lang().fr ? m.fr || m.nl || "" : deFree(m.type, m.nl || m.fr || "", false, m.de); } /* tekst van een melding in de taal van de pagina */
  w.HS = { mld: mld, mldTx: mldTx, T: T, esc: esc, ls: ls, lang: lang, logo: logo, langCode: langCode, setLang: setLang, nfLang: nfLang, nfSeg: nfSeg, de: deOne, deNode: deNode, deFree: deFree, isDE: function () { return DE; }, opNaam: opNaam };
  if (!w.T) w.T = T;
  if (!w.esc) w.esc = esc;
  if (!w.ls) w.ls = ls;
})(window);
