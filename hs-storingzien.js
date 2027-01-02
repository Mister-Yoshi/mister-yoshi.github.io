/* HS-Diensten – Storingen bekijken (alleen lezen). Voor personeel dat storingen niet zet maar wel moet weten wat er speelt
   (conducteur, machinist, stationsmedewerker): soort, bericht, sinds/tot, getroffen trajecten, stations en lijnen.
   Leest ?hsstatus (openbaar) en de namen uit het HS-net (hs-net.js, wordt hier zelf geladen). Ververst elke 30 seconden.
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L en TRAIN_API. Vormgeving van de andere vensters (ab*). */
(function () {
  "use strict";
  var ST = { operationeel: ["#1fd38a", "✓", "HS rijdt normaal", "La CFH circule normalement"], storing: ["#ff4136", "⚠", "Storing", "Perturbation"], werkzaamheden: ["#f5941f", "🚧", "Werkzaamheden", "Travaux"],
    staking: ["#b980ff", "✊", "Staking", "Grève"], stationssluiting: ["#ff8a3d", "🔒", "Stationssluiting", "Fermeture de gare"], nacht: ["#5b7cff", "🌙", "Nachtonderbreking", "Interruption de nuit"], informatie: ["#4d7cff", "ℹ", "Informatie", "Information"] };
  var CUR = null, NETP = null, PT = 0;
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : (window.HS && HS.isDE && HS.isDE() ? HS.de(nl) : nl); }
  function de() { return window.HS && HS.isDE && HS.isDE(); }
  function when(t) { var d = new Date(t), loc = F() ? "fr-BE" : de() ? "de-DE" : "nl-NL", td = d.toDateString() === new Date().toDateString(); return (td ? "" : d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" }) + " ") + d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }); }
  function net() { if (NETP) return NETP; NETP = new Promise(function (ok, bad) { if (window.HS && HS.net) return ok(); var s = document.createElement("script"); s.src = "hs-net.js?v=20270102a"; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }).then(function () { return HS.net.load(); }); NETP.catch(function () { NETP = null; }); return NETP; }
  function nm(id) { var s = window.HS && HS.net && HS.net.get() && HS.net.st(id); return s ? (F() ? s.nf || s.n : s.n) : id; }
  function shell() {
    if ($("szd")) return;
    var st = document.createElement("style");
    st.textContent = "#szd .szm{overflow:auto;padding:20px 24px 26px;display:flex;flex-direction:column;gap:14px}#szd .szb{display:flex;align-items:center;gap:14px;padding:16px;border-radius:16px;border:1px solid var(--c);background:color-mix(in srgb,var(--c) 14%,#0a1226)}" +
      "#szd .szb .i{width:44px;height:44px;flex:none;border-radius:12px;display:grid;place-items:center;background:var(--c);color:#04102a;font-size:20px;font-weight:900}#szd .szb b{display:block;font-size:19px}#szd .szb small{color:var(--dm)}" +
      "#szd .szt{font-size:15.5px;line-height:1.5;white-space:pre-line}#szd h4{margin:0;font-size:13px;color:var(--dm)}#szd ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}" +
      "#szd li{border-radius:999px;padding:5px 11px;background:rgba(255,255,255,.06);border:1px solid var(--ln);font-size:13.5px}#szd .szn{font-size:13px;color:var(--dm)}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "szd"; d.className = "abx"; d.setAttribute("aria-labelledby", "sztt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="sztt">' + T("Storingen", "Perturbations") + '</h2><p>' + T("Wat er nu speelt op het HS-net.", "Ce qui se passe maintenant sur le réseau CFH.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div><button type="button" class="abclose" id="szdx" aria-label="Sluiten / Fermer">✕</button></header><div class="szm" id="szm" aria-live="polite"></div>';
    document.body.appendChild(d);
    $("szdx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); draw(); }; });
    d.addEventListener("close", function () { clearInterval(PT); });
  }
  function load() {
    return fetch(TRAIN_API + "?hsstatus=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { CUR = j && j.status ? j.status : null; draw(); })
      .catch(function () { CUR = null; $("szm").innerHTML = '<p class="abnote bad">' + esc(W("Geen live data.", "Pas de données en direct.")) + '</p>' + RO(); });
  }
  var RO = function () { return '<p class="szn">' + esc(W("Alleen bekijken. Storingen zetten doen de beheerder en de verkeersleiding.", "Consultation seulement. Le gestionnaire et la régulation saisissent les perturbations.")) + '</p>'; };
  function draw() {
    var E = $("szm"); if (!E) return; if (!CUR) { E.innerHTML = '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>' + RO(); return; }
    /* alle meldingen: eerst wat nu speelt, daarna wat gepland staat */
    var Q = HS.mld(CUR), AL = Q.nu.concat(Q.plan), h = ""; if (!Q.nu.length) AL.unshift({ type: "operationeel" });
    AL.forEach(function (s) {
      var k = s.rec ? "operationeel" : ST[s.type] ? s.type : "informatie", c = s.ond ? ["#5b7cff", "⛔", "Treindienst onderbroken", "Service interrompu"] : ST[k], msg = F() ? s.fr || s.nl : de() ? s.de || s.nl : s.nl;
      var sub = []; if (+s.from > Date.now() && k !== "nacht") sub.push(W("gepland vanaf ", "prévu dès ") + when(s.from)); else if (s.rec && s.norm) sub.push(W("weer normaal rond ", "retour à la normale vers ") + when(s.norm)); else if (s.t && k !== "operationeel") sub.push(W("sinds ", "depuis ") + when(s.from || s.t)); if (s.until && !s.rec) sub.push(W("tot ", "jusqu’à ") + when(s.until));
      h += '<div class="szb" style="--c:' + c[0] + '"><span class="i">' + c[1] + '</span><span><b>' + esc(s.rec ? W("Bijna weer normaal", "Bientôt la normale") : W(c[2], c[3])) + '</b>' + (sub.length ? '<small>' + esc(sub.join(" · ")) + '</small>' : '') + '</span></div>';
      if (msg) h += '<div class="szt">' + esc(msg) + '</div>';
      var seg = (s.dis || []).map(function (x) { return nm(x.a) + " – " + nm(x.b); }), sts = (s.ats || (s.at ? [s.at] : [])).map(nm), ln = (s.ln || []).map(function (id) { var l = window.HS && HS.net && HS.net.get() && HS.net.line(id); return l ? HS.net.lab(l, F()) : id; });
      if (seg.length) h += '<h4>' + esc(W("Trajecten", "Tronçons")) + '</h4><ul>' + seg.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>';
      if (sts.length) h += '<h4>' + esc(W("Stations", "Gares")) + '</h4><ul>' + sts.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>';
      if (ln.length) h += '<h4>' + esc(W("Lijnen", "Lignes")) + '</h4><ul>' + ln.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>';
      if (k === "operationeel" && !s.rec && !msg && AL.length < 2) h += '<p class="szn">' + esc(W("Geen storingen of werkzaamheden op het HS-net.", "Aucune perturbation ni travaux sur le réseau CFH.")) + '</p>';
    });
    h += '<button type="button" class="abnew" data-uit="1">❌ ' + esc(W("Welke treinen vallen uit?", "Quels trains sont supprimés ?")) + '</button>';
    E.innerHTML = h + RO(); var ub = E.querySelector("[data-uit]"); if (ub) ub.onclick = function () { $("szd").close(); setTimeout(function () { HSUitval.open(); }, 80); };
  }
  function open() {
    if (!unl) return; shell(); var d = $("szd"); if (!d.open) d.showModal(); CUR = null; draw();
    load(); net().then(draw).catch(function () {}); clearInterval(PT); PT = setInterval(function () { if (d.open && !document.hidden) load(); }, 30000);
  }
  window.HSStoringZien = { open: open };
})();
