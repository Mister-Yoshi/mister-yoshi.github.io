/* HS-Diensten – Storingsbeheer (vroeger het storingsvenster op de startpagina).
   Zet meldingen in de Worker (?hsstatus op lijst/zet/los/start): borden, reisplanner, lijnkaart, DMI en de startpagina volgen vanzelf.
   Ontwerp B, stap voor stap: Wat, Waar, Gevolg, Tot wanneer. Meer meldingen tegelijk, alles vooruit te plannen, verlengen met één tik,
   eerdere meldingen opnieuw gebruiken, met of zonder pushmelding, en een logboek. Rechts de kaart en de tekst die reizigers lezen.
   Nodig op de pagina: hs.js (T, esc), $, L, TX, TOK, unl en TRAIN_API. HS Net (hs-net.js) wordt pas geladen als het venster opent. */
(function () {
  "use strict";
  var NETV = "hs-net.js?v=20270102a";
  var ST = {
    operationeel: { c: "#1fd38a", i: "✓", l: "Operationeel", lf: "Opérationnel" },
    storing: { c: "#ff4136", i: "⚠", l: "Storing", lf: "Perturbation" },
    werkzaamheden: { c: "#f5941f", i: "🚧", l: "Werkzaamheden", lf: "Travaux" },
    staking: { c: "#b980ff", i: "✊", l: "Staking", lf: "Grève" },
    informatie: { c: "#4d7cff", i: "ℹ", l: "Informatie", lf: "Information" },
    nacht: { c: "#5b7cff", i: "🌙", l: "Nachtonderbreking", lf: "Interruption de nuit" },
    stationssluiting: { c: "#ff8a3d", i: "🔒", l: "Stationssluiting", lf: "Fermeture de gare" }
  };
  var TYPES = ["storing", "werkzaamheden", "staking", "stationssluiting", "informatie", "operationeel"];
  /* redenen per soort, met NL- en FR-tekst; de melding wordt hieruit in beide talen samengesteld */
  var RSN = {
    storing: [["sein", "een seinstoring", "une panne de signalisation"], ["wissel", "een wisselstoring", "une panne d’aiguillage"], ["bovenl", "een storing aan de bovenleiding", "une panne de caténaire"], ["trein", "een defecte trein", "un train en panne"], ["aanr", "een aanrijding", "une collision"], ["pers", "een persoon op het spoor", "une personne sur la voie"], ["koper", "koperdiefstal", "un vol de câbles"], ["weer", "de weersomstandigheden", "les conditions météorologiques"], ["brand", "een brand bij het spoor", "un incendie près de la voie"], ["pol", "politie-inzet", "une intervention de police"], ["brug", "een defecte brug", "un pont en panne"], ["stroom", "een stroomstoring", "une panne de courant"]],
    werkzaamheden: [["spoor", "werkzaamheden aan het spoor", "des travaux sur la voie"], ["bovenl", "werkzaamheden aan de bovenleiding", "des travaux sur la caténaire"], ["wissel", "vernieuwing van wissels", "le renouvellement d’aiguillages"], ["station", "werkzaamheden aan het station", "des travaux en gare"], ["brug", "werkzaamheden aan een brug", "des travaux sur un pont"], ["hsl", "onderhoud aan de hogesnelheidslijn", "l’entretien de la ligne à grande vitesse"], ["sein", "vernieuwing van de seinen (HCTS)", "le renouvellement de la signalisation (HCTS)"]],
    stationssluiting: [["werk", "werkzaamheden aan het station", "des travaux en gare"], ["brand", "een brandmelding", "une alarme incendie"], ["stroom", "een stroomstoring in het station", "une panne de courant en gare"], ["drukte", "grote drukte bij een evenement", "une forte affluence lors d’un événement"], ["pol", "een politie-inzet", "une intervention de police"], ["weer", "het weer", "les conditions météo"],
      ["bom", "een bommelding", "une alerte à la bombe"], ["pakket", "een verdacht pakket", "un colis suspect"], ["gas", "een gaslek", "une fuite de gaz"], ["rook", "rookontwikkeling in het station", "un dégagement de fumée en gare"],
      ["water", "wateroverlast", "une inondation"], ["sneeuw", "sneeuw en ijzel", "la neige et le verglas"], ["storm", "stormschade", "des dégâts dus à la tempête"], ["gebouw", "schade aan het stationsgebouw", "des dégâts au bâtiment de la gare"],
      ["perron", "werkzaamheden aan de perrons", "des travaux sur les quais"], ["evac", "een ontruiming", "une évacuation"], ["ongeval", "onderzoek na een ongeval", "une enquête après un accident"],
      ["demo", "een demonstratie", "une manifestation"], ["bezoek", "een officieel bezoek", "une visite officielle"], ["staking", "een staking van het stationspersoneel", "une grève du personnel de gare"],
      ["poort", "een storing aan de toegangspoortjes", "une panne des portiques d’accès"], ["calam", "een calamiteit in de omgeving", "un incident grave à proximité"]],
    staking: [["pers", "een staking van het treinpersoneel", "une grève du personnel de bord"], ["mach", "een staking van machinisten", "une grève des conducteurs"], ["alg", "een algemene staking", "une grève générale"], ["onderh", "een staking bij het onderhoud", "une grève du personnel d’entretien"]]
  };
  var LEEG = { type: "", nl: "", fr: "" };
  var STAP = [["Wat", "Quoi"], ["Waar", "Où"], ["Gevolg", "Effet"], ["Tot wanneer", "Jusqu’à quand"]];
  var LST = { act: [], plan: [], log: [], oud: [], nb: null }; /* wat er nu in de Worker staat */
  var ID = "", BV = null, cur = LEEG, KAN = false; /* melding die je wijzigt (leeg = nieuw) en haar versie; zonder geladen stand nooit publiceren */
  var VW = "wiz", S = 0, LG = "nl", DR = null; /* beeld (wiz/lst), stap, taal van het tekstvak, concept dat even opzij ligt */
  var sel = "", DHS = { dis: [], ln: [], hsl: [], ats: [] }, NETOK = false, PT = 0, TEL = 0, ARM = {}, SEG = {}, Z = null, SL = null;

  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : nl; }
  function both(a, b) { return L.nl && L.fr ? a + " / " + b : L.nl ? a : b; }
  function p2(n) { return String(n).padStart(2, "0"); }
  function hm(t) { var d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  function loc(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + "T" + p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  /* uur, met de dag erbij als het niet vandaag is */
  function dm(t) { var d = new Date(t); return (d.toDateString() === new Date().toDateString() ? "" : d.toLocaleDateString(F() ? "fr-BE" : "nl-NL", { weekday: "short", day: "numeric", month: "short" }) + " ") + hm(t); }
  function N() { return window.HS && HS.net; }
  function mtx(m) { return F() ? m.fr || m.nl || "" : window.HS && HS.isDE && HS.isDE() ? m.de || m.nl || "" : m.nl || m.fr || ""; } /* tekst van een melding in je eigen taal */
  function straks(m) { return !!m && +m.from > Date.now() + 6e4; } /* een minuut speling voor klokken die niet gelijk lopen */
  function bl(c) { return '<i class="sbbl" style="--c:' + c + '"></i>'; }

  /* ---------- venster ---------- */
  function shell() {
    if ($("sb")) return;
    var d = document.createElement("dialog");
    d.id = "sb"; d.className = "sbx"; d.setAttribute("aria-labelledby", "sbtt");
    d.innerHTML =
      '<header class="sbh"><div class="sblg">' + HS.logo(26) + '</div><h2 id="sbtt">' + T("Storingsbeheer", "Gestion des perturbations") + '</h2><span class="sbsp"></span>' +
      '<button type="button" class="sblb" id="sbnow" aria-pressed="false"></button>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div><button type="button" class="sbclose" id="sbx0" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="sbm"><div class="sbf" id="sbf"><div class="sbst" id="sbst" role="tablist"></div><div id="sbw"></div></div>' +
      '<aside class="sbp"><div id="sbk"></div><div class="sbpi" id="sbpi">' +
      '<div class="sbb" id="sbb"><div class="sbbh"><h3 class="sbph">' + T("Zo lezen reizigers het", "Ce que lisent les voyageurs") + '</h3><div class="sblt" id="sblt" role="group" aria-label="Taal van de tekst / Langue du texte"></div></div>' +
      '<textarea id="sbmn" rows="4" aria-label="Bericht in het Nederlands" placeholder="Bericht in het Nederlands"></textarea>' +
      '<textarea id="sbmf" rows="4" aria-label="Message en français" placeholder="Message en français"></textarea><textarea id="sbmd" rows="4" aria-label="Nachricht auf Deutsch" placeholder="Nachricht auf Deutsch"></textarea>' +
      '<div class="sbre0"><p class="sbhint" id="sbhint"></p><button type="button" class="sbre" id="sbre">' + T("Tekst opnieuw maken", "Refaire le texte") + '</button></div></div>' +
      '<div class="sbi" id="sbi" aria-live="polite"></div></div><div class="sblog" id="sblog"></div></aside></div>' +
      '<footer class="sbft"><button type="button" id="sbbk">' + T("Terug", "Retour") + '</button><p class="sbe" id="sbe" role="status"></p>' +
      '<div class="sbgo"><button type="button" id="sbnx">' + T("Verder", "Suivant") + '</button><button type="button" class="sbpub" id="sbok"></button></div></footer>';
    document.body.appendChild(d);
    $("sbx0").onclick = function () { d.close(); };
    d.addEventListener("close", function () { clearInterval(PT); ARM = {}; DR = null; });
    $("sbnow").onclick = function () { if (VW === "lst") { if (DR) terug(); else nieuw(); } else { if (sel) DR = snap(); naarLijst(); } };
    $("sbst").onclick = function (e) { var b = e.target.closest("button[data-s]"); if (b && !b.disabled) naar(+b.dataset.s, 1); };
    $("sbst").onkeydown = function (e) { var r = e.key === "ArrowRight", l = e.key === "ArrowLeft"; if (!r && !l) return; var P = stappen(), k = P.indexOf(S) + (r ? 1 : -1); if (P[k] == null) return; e.preventDefault(); naar(P[k], 1); var b = $("sbst").querySelector('[data-s="' + S + '"]'); if (b) b.focus(); };
    $("sbbk").onclick = function () { var P = stappen(), k = P.indexOf(S); msg(""); if (k > 0) { keep(); S = P[k - 1]; draw(); } };
    $("sbnx").onclick = function () { verder(); };
    $("sblt").onclick = function (e) { var b = e.target.closest("button[data-t]"); if (b) { LG = b.dataset.t; lang(); } };
    ["sbmn", "sbmf", "sbmd"].forEach(function (k) { $(k).addEventListener("input", function () { DHS.man = true; hint(); grow(); }); });
    $("sbre").onclick = function () { keep(); gen(true); hint(); };
    $("sbok").onclick = publish;
    $("sbk").onclick = tik; $("sbk").onpointerdown = sleep;
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); }; });
  }
  function lang() {
    $("sblt").innerHTML = [["nl", "NL"], ["fr", "FR"], ["de", "DE"]].map(function (x) { return '<button type="button" data-t="' + x[0] + '" aria-pressed="' + (LG === x[0]) + '">' + x[1] + '</button>'; }).join("");
    $("sbmn").hidden = LG !== "nl"; $("sbmf").hidden = LG !== "fr"; $("sbmd").hidden = LG !== "de"; grow();
  }
  function hint() {
    var auto = sel && sel !== "operationeel" && sel !== "informatie" && NETOK; $("sbre").hidden = !(auto && DHS.man);
    $("sbhint").innerHTML = !sel ? "" : auto ? DHS.man ? T("Je eigen tekst blijft staan. Kijk de tijden in de tekst na als je iets wijzigt.", "Votre texte est conservé. Vérifiez les heures si vous changez quelque chose.") : T("De tekst schrijft zichzelf. Je mag hem aanpassen.", "Le texte s’écrit tout seul. Vous pouvez le modifier.")
      : T("Schrijf het bericht zelf, in elke taal.", "Rédigez le message vous-même, dans chaque langue.");
  }
  /* de knop in de kop: wat staat er live en wat is gepland */
  function kop() {
    var a = LST.act.length + (LST.nb ? 1 : 0), g = LST.plan.length, b = $("sbnow"); b.setAttribute("aria-pressed", VW === "lst");
    b.innerHTML = !KAN ? T("Stand onbekend", "État inconnu") : VW === "lst" ? DR ? T("Terug naar je melding", "Retour à votre avis") : T("Nieuwe melding", "Nouvel avis")
      : a || g ? bl(a ? (ST[(LST.act[0] || LST.nb).type] || ST.storing).c : "#9fb0cf") + T([a ? a + " live" : "", g ? g + " gepland" : ""].filter(Boolean).join(", "), [a ? a + " en ligne" : "", g ? g + (g > 1 ? " prévus" : " prévu") : ""].filter(Boolean).join(", ")) : bl(ST.operationeel.c) + T("Alles rijdt normaal", "Tout est normal");
  }
  /* tweemaal tikken voor acties die meteen live gaan (geen confirm(): die werkt niet overal) */
  function arm(b, k) {
    if (ARM[k] && Date.now() - ARM[k] < 5000) { ARM[k] = 0; return true; }
    ARM[k] = Date.now(); var o = b.innerHTML; b.classList.add("arm"); b.innerHTML = T("Tik nogmaals", "Touchez encore");
    setTimeout(function () { if (b.isConnected) { b.classList.remove("arm"); b.innerHTML = o; } ARM[k] = 0; }, 5000); return false;
  }
  function msg(h, k) { var e = $("sbe"); e.className = "sbe" + (k === 2 ? " goed" : k ? " bad" : ""); e.innerHTML = h || ""; }

  /* ---------- openen ---------- */
  function api(b) { return fetch(TRAIN_API + "?hsstatus=1", { method: "POST", body: JSON.stringify(Object.assign({ token: TOK }, b)) }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j || {} }; }); }); }
  function laad() { return api({ op: "lijst" }).then(function (x) { if (!x.j.ok || !x.j.act) throw x; LST = { act: x.j.act, plan: x.j.plan || [], log: x.j.log || [], oud: x.j.oud || [], nb: x.j.nb || null }; KAN = true; }); }
  function open() {
    if (!unl) return;
    shell(); msg(""); DR = null; LG = F() ? "fr" : "nl"; fill(null); VW = "wiz"; S = 0; lang();
    var d = $("sb"); if (!d.open) d.showModal(); relang();
    $("sbw").innerHTML = '<p class="sbnote">' + T("Meldingen en HS Net laden…", "Chargement des avis et du réseau…") + '</p>'; $("sbst").innerHTML = ""; $("sbok").disabled = true;
    return laad().catch(function (x) { KAN = false; msg((x && x.s === 401 ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.") : W("De meldingen konden niet worden geladen. Publiceren kan pas als dat lukt.", "Les avis n’ont pas pu être chargés. Publication impossible pour l’instant.")) + ' <button type="button" class="sbq1" id="sbher">' + W("Opnieuw laden", "Recharger") + '</button>', 1); $("sbher").onclick = open; })
      .then(function () { VW = LST.act.length || LST.plan.length || LST.nb ? "lst" : "wiz"; return net().then(function () { NETOK = true; }).catch(function () { NETOK = false; }); })
      .then(function () { busy(false); draw(); clearInterval(PT); TEL = 0; PT = setInterval(function () { if (!d.open || document.hidden) return; if (VW === "wiz") prev(); else if (++TEL % 3 === 0) laad().then(function () { if (VW === "lst") draw(); }).catch(function () {}); }, 10000); });
  }
  function net() {
    return new Promise(function (ok, bad) {
      if (N()) return ok();
      var s = document.createElement("script"); s.src = NETV; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
    }).then(function () { return HS.net.load(true); });
  }
  /* formulier vullen: null = leeg, m = die melding wijzigen, kopie = eerdere melding als begin van een nieuwe */
  function fill(m, kopie) {
    ["sbu", "sbfrom"].forEach(function (k) { if ($(k)) $(k).remove(); }); /* tijdvelden van het vorige formulier tellen niet meer mee */
    var c = cur = m || LEEG, now = Date.now(), later = !kopie && straks(c); ID = m && !kopie ? m.id : ""; BV = ID ? +m.t || 0 : null; sel = ST[c.type] && c.type !== "nacht" ? c.type : ""; SEG = {};
    DHS = { w: "", hsl: (c.hsl || []).slice(), dis: (c.dis || []).map(function (d) { return { a: d.a, b: d.b }; }), ln: (c.ln || []).slice(), r: c.r || "", mo: c.mode || "", dl: c.dl || 0, vr: !!c.vr, ats: (Array.isArray(c.ats) && c.ats.length ? c.ats : c.at ? [c.at] : []).slice(),
      u: c.until ? loc(new Date(c.until)) : "", zelf: false, pl: later, f: later ? loc(new Date(c.from)) : "", pbs: Object.assign({}, c.pb || {}), pbon: !c.nopb, man: !!(c.nl || c.fr || c.de), push: !ID };
    if (m) DHS.w = DHS.ats.length ? "st" : DHS.hsl.length ? "hsl" : DHS.dis.length ? "tr" : DHS.ln.length ? "ln" : c.type === "staking" ? "al" : "tr"; DHS.lnop = DHS.ln.length > 0 && DHS.w !== "ln";
    $("sbmn").value = c.nl || ""; $("sbmf").value = c.fr || ""; $("sbmd").value = c.de || "";
    if (m) eigenTx();
    if (kopie) { DHS.u = ""; DHS.pl = false; DHS.f = ""; if (!DHS.man) gen(true); }
  }
  /* is de tekst gewoon de automatische tekst? Dan schrijft hij zichzelf weer mee, ook bij een nieuwe eindtijd */
  function eigenTx() {
    if (!DHS.man || sel === "informatie") return; if (cur.au) { DHS.man = false; return; }
    var x = null; try { x = text(); } catch (e) {} var n = function (v) { return String(v || "").replace(/\s+/g, " ").trim().slice(0, 590); };
    if (x && n(x.nl) === n(cur.nl) && n(x.fr) === n(cur.fr)) DHS.man = false;
  }
  function snap() { keep(); return { sel: sel, DHS: DHS, ID: ID, BV: BV, cur: cur, S: S, t: ["sbmn", "sbmf", "sbmd"].map(function (k) { return $(k).value; }) }; }
  function rest(o) { sel = o.sel; DHS = o.DHS; ID = o.ID; BV = o.BV; cur = o.cur; S = o.S; ["sbmn", "sbmf", "sbmd"].forEach(function (k, i) { $(k).value = o.t[i]; }); }
  function nieuw() { Z = null; DR = null; fill(null); VW = "wiz"; S = 0; msg(""); draw(); }
  function wijzig(m, stap) { Z = null; DR = null; fill(m); VW = "wiz"; S = stap == null ? stappen()[1] : stap; msg(""); draw(); }
  function terug() { Z = null; var o = DR; DR = null; rest(o); VW = "wiz"; msg(""); draw(); }
  function naarLijst() { Z = null; VW = "lst"; msg(""); draw(); }

  /* ---------- stappen ---------- */
  function stappen() { return !sel || sel === "operationeel" ? [0] : sel === "informatie" || !NETOK ? [0, 2, 3] : [0, 1, 2, 3]; }
  /* naar een andere stap; wat ervoor komt moet kloppen */
  function naar(s, tab) { keep(); var x = sel && sel !== "operationeel" ? read() : {}; if (x.err && x.s < s) { msg(esc(x.err), 1); if (S !== x.s) { S = x.s; draw(); } return; } msg(""); if (S !== s) Z = null; S = s; draw(); if (!tab) { var h = $("sbw").querySelector("h3"); if (h) { h.tabIndex = -1; h.focus(); } $("sbf").scrollTop = 0; } }
  function verder() { var P = stappen(), k = P.indexOf(S); if (!sel) { msg(W("Kies eerst wat er aan de hand is.", "Choisissez d’abord ce qui se passe."), 1); return; } if (P[k + 1] != null) naar(P[k + 1]); }

  /* ---------- formulier ---------- */
  function stLabel(id) { var s = N() && N().st(id); return s ? N().name(s, F()) + (s.c ? " · " + s.c : "") : ""; }
  function stFind(v) {
    v = String(v || "").trim().toLowerCase(); if (!v) return "";
    var S = N().get().st, nm = function (s) { return [s.n, s.nf].filter(Boolean).map(function (x) { return x.toLowerCase(); }); };
    var m = S.filter(function (s) { return stLabel(s.id).toLowerCase() === v || (s.c && s.c.toLowerCase() === v) || nm(s).indexOf(v) >= 0; });
    if (m.length) return m[0].id;
    var code = v.match(/·\s*([a-z0-9]+)$/); if (code) { m = S.filter(function (s) { return s.c && s.c.toLowerCase() === code[1]; }); if (m.length) return m[0].id; }
    m = S.filter(function (s) { return nm(s).some(function (x) { return x.indexOf(v) === 0; }); });
    return m.length === 1 ? m[0].id : "";
  }
  function stIn(val, attrs) {
    return '<input class="sbin" list="sbdl" autocomplete="off" spellcheck="false" value="' + esc(stLabel(val)) + '" placeholder="' + esc(W("Station of code…", "Gare ou code…")) + '" ' + attrs + '>';
  }
  function note(h) { return '<p class="sbnote">' + h + '</p>'; }
  function seg(id, opts, val) {
    return '<div class="sbseg" id="' + id + '" role="radiogroup">' + opts.map(function (o) { return '<button type="button" role="radio" data-v="' + o[0] + '" aria-checked="' + (val === o[0]) + '">' + o[1] + '</button>'; }).join("") + '</div>';
  }
  /* grote knoppen: [sleutel, tekst, uitleg] */
  function groot(id, opts, val) { return '<div class="sbkg" id="' + id + '" role="radiogroup">' + opts.map(function (o) { return '<button type="button" role="radio" data-v="' + o[0] + '" aria-checked="' + (val === o[0]) + '"><span>' + o[1] + (o[2] ? '<small>' + o[2] + '</small>' : '') + '</span></button>'; }).join("") + '</div>'; }
  function kies(id, fn) { var E = $(id); if (E) E.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { keep(); fn(b.dataset.v); draw(); gen(); var n = $(id) && $(id).querySelector('[data-v="' + b.dataset.v + '"]'); if (n) n.focus(); }; }); }

  function draw() {
    var E = $("sbw"), fr = F(), wz = VW === "wiz", P = stappen(); if (P.indexOf(S) < 0) S = 0;
    $("sb").classList.toggle("lst", !wz); $("sbpi").appendChild($("sbb")); $("sbpi").insertBefore($("sbb"), $("sbi")); kop(); lang(); hint(); kaart();
    $("sbst").hidden = !wz; $("sbpi").hidden = !wz; $("sblog").hidden = wz; $("sbbk").hidden = !wz; $("sbnx").hidden = !wz;
    $("sbst").innerHTML = STAP.map(function (x, i) { var info = sel === "informatie" && i === 2; return '<button type="button" role="tab" data-s="' + i + '" aria-selected="' + (i === S) + '" tabindex="' + (i === S ? 0 : -1) + '"' + (P.indexOf(i) < 0 ? " disabled" : "") + '>' + (info ? T("Bericht", "Message") : T(x[0], x[1])) + '</button>'; }).join("");
    if (!wz) { $("sbok").hidden = true; lijst(E); logboek(); return; }
    var laatst = S === P[P.length - 1] && P.length > 1; $("sbbk").style.visibility = S ? "" : "hidden"; $("sbnx").hidden = laatst || sel === "operationeel"; $("sbok").hidden = !(laatst || ID); $("sbok").disabled = !KAN; $("sbok").innerHTML = ID ? T("Wijziging opslaan", "Enregistrer la modification") : DHS.pl ? T("Inplannen", "Planifier") : T("Publiceren", "Publier");
    $("sbb").hidden = !sel || sel === "operationeel";
    if (S === 0) stap0(E); else if (S === 1) stap1(E, fr); else if (S === 2) stap2(E, fr); else stap3(E);
    prev();
  }
  /* 1. wat */
  function stap0(E) {
    var T1 = TYPES.filter(function (k) { return k !== "operationeel" || (!ID && LST.act.length); }), K = {}, O = ID ? [] : LST.oud.filter(function (m) { var k = m.type + titel(m); return ST[m.type] && (K[k] ? false : (K[k] = 1)); }).slice(0, 6);
    E.innerHTML = '<h3>' + T(ID ? "Melding wijzigen" : "Wat is er aan de hand?", ID ? "Modifier l’avis" : "Que se passe-t-il ?") + '</h3><div class="sbkg sbt" id="sbt" role="radiogroup">' + T1.map(function (k) {
      var x = ST[k], on = k === sel; return '<button type="button" role="radio" aria-checked="' + on + '" data-k="' + k + '" style="--c:' + x.c + '">' + bl(x.c) + '<span>' + (k === "operationeel" ? T("Alles normaal", "Tout est normal") : k === "stationssluiting" ? T("Station dicht", "Gare fermée") : T(x.l, x.lf)) + '</span></button>'; }).join("") + '</div>' +
      (sel === "operationeel" ? '<div class="sbvak"><p>' + T("Dit haalt alle meldingen weg die nu live staan (" + LST.act.length + "). Geplande meldingen blijven staan.", "Ceci retire tous les avis en ligne (" + LST.act.length + "). Les avis prévus restent.") + '</p><div class="sbrw"><button type="button" class="g" id="sbaf">' + T("Rustig afbouwen", "Reprise progressive") + '</button><button type="button" id="sbmt">' + T("Meteen normaal", "Normal tout de suite") + '</button></div></div>' : "") +
      (O.length && !sel ? '<div><p class="sblbl">' + T("Of begin met een eerdere melding", "Ou partir d’un avis précédent") + '</p><div class="sbrw">' + O.map(function (m) { return '<button type="button" class="sbq1" data-oud="' + esc(m.id) + '">' + bl(ST[m.type].c) + esc(titel(m)) + '</button>'; }).join("") + '</div></div>' : "") +
      (!ID && !sel ? '<div><p class="sblbl">' + T("Na de laatste trein", "Après le dernier train") + '</p><div class="sbrw"><button type="button" class="sbq1" id="sbnb">' + bl(ST.nacht.c) + T("Nachtonderbreking tot de eerste trein", "Interruption de nuit jusqu’au premier train") + '</button></div></div>' : "");
    E.querySelectorAll("#sbt [data-k]").forEach(function (b) { b.onclick = function () { soort(b.dataset.k); var n = $("sbt").querySelector('[data-k="' + sel + '"]'); if (n) n.focus(); }; });
    $("sbt").onkeydown = function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); var B = [].slice.call($("sbt").querySelectorAll("button")), k = B.indexOf(document.activeElement); B[(k + d + B.length) % B.length].focus(); };
    E.querySelectorAll("[data-oud]").forEach(function (b) { b.onclick = function () { var m = LST.oud.filter(function (x) { return x.id === b.dataset.oud; })[0]; if (!m) return; fill(m, 1); S = stappen()[1]; draw(); msg(W("Overgenomen. Kijk de plek en het einde nog na.", "Repris. Vérifiez encore le lieu et la fin.")); }; });
    if ($("sbaf")) $("sbaf").onclick = function () { allesNormaal(0); };
    if ($("sbmt")) $("sbmt").onclick = function () { if (arm(this, "r0")) allesNormaal(1); };
    if ($("sbnb")) $("sbnb").onclick = function () { if (!arm(this, "nb")) return; try { night(); } catch (x) { msg(W("Nachtonderbreking mislukt: ", "Échec de l’interruption de nuit : ") + esc(x.message || x), 1); } };
  }
  function soort(k) {
    if (k !== sel) { var was = sel; DHS.man = false; sel = k; DHS.r = ""; if (!was || was === "informatie" || was === "operationeel") DHS.w = ""; if (k === "stationssluiting") { DHS.w = "st"; DHS.dis = []; DHS.hsl = []; DHS.ln = []; } if (!DHS.w || (DHS.w === "al" && k !== "staking")) DHS.w = DHS.ats.length ? "st" : k === "staking" ? "al" : "tr"; } msg(""); draw(); gen();
  }
  /* 2. waar */
  function stap1(E, fr) {
    var NN = N(), Z = NN.get().st.slice().sort(function (a, b) { return NN.name(a, fr).localeCompare(NN.name(b, fr)); }), sl = sel === "stationssluiting", h = '<h3>' + (sl ? T("Welk station gaat dicht?", "Quelle gare ferme ?") : T("Waar speelt het?", "Où cela se passe-t-il ?")) + '</h3>';
    if (!sl) h += seg("sbwh", (sel === "staking" ? [["al", W("Hele net", "Tout le réseau")]] : []).concat([["tr", W("Tussen stations", "Entre des gares")], ["st", W("Op een station", "Dans une gare")], ["hsl", W("Hele HSL", "Toute une LGV")], ["ln", W("Treinseries", "Lignes")]]), DHS.w);
    if (DHS.w === "tr") {
      if (!DHS.dis.length) DHS.dis.push({ a: "", b: "" });
      h += '<div class="sbpairs">' + DHS.dis.map(function (d, i) {
        return '<div class="sbpair"><label><span class="sblbl">' + T("Van", "De") + '</span>' + stIn(d.a, 'data-i="' + i + '" data-k="a"') + '</label><button type="button" class="sbsw" data-sw="' + i + '" aria-label="' + both("Omdraaien", "Inverser") + '">⇄</button><label><span class="sblbl">' + T("Tot", "À") + '</span>' + stIn(d.b, 'data-i="' + i + '" data-k="b"') + '</label>' +
          (DHS.dis.length > 1 ? '<button type="button" class="sbrm" data-rm="' + i + '" aria-label="' + both("Stuk weghalen", "Retirer le tronçon") + '">✕</button>' : '') + '</div>'; }).join("") + '</div><div class="sbrw"><button type="button" class="sbq1" id="sbadd">' + T("Nog een stuk", "Un autre tronçon") + '</button></div>';
    } else if (DHS.w === "st") {
      if (!DHS.ats.length) DHS.ats.push("");
      h += '<div class="sbpairs">' + DHS.ats.map(function (id, i) { return '<div class="sbpair one"><label><span class="sblbl">' + (i ? T("En", "Et") : T("Station", "Gare")) + '</span>' + stIn(id, 'data-ai="' + i + '"') + '</label>' + (DHS.ats.length > 1 ? '<button type="button" class="sbrm" data-ar="' + i + '" aria-label="' + both("Station weghalen", "Retirer la gare") + '">✕</button>' : '') + '</div>'; }).join("") +
        '</div><div class="sbrw"><button type="button" class="sbq1" id="sbadda">' + T("Nog een station", "Une autre gare") + '</button></div>';
    } else if (DHS.w === "hsl") {
      var HG = NN.hslGroups(); h += HG.length ? '<div class="sbchips">' + HG.map(function (g) { var on = DHS.hsl.indexOf(g.n) >= 0; return '<label class="sbchip hsl' + (on ? " on" : "") + '"><input type="checkbox" data-hs="' + esc(g.n) + '"' + (on ? " checked" : "") + '><b>' + esc(NN.hslName(g.n, fr)) + '</b></label>'; }).join("") + '</div>' : note(T("Er is nog geen HSL in het net.", "Il n’y a pas encore de LGV dans le réseau."));
    } else if (DHS.w === "al") h += note(T("Alle HS-treinen staken.", "Tous les trains CFH sont en grève."));
    if (DHS.w === "tr" || DHS.w === "st") h += note(T("Of tik de stations aan op de kaart.", "Ou touchez les gares sur la carte."));
    if (sl) h += note(T("Het hele station is dicht. Treinen rijden op de gewone tijden door zonder te stoppen; er vallen geen treinen uit.", "Toute la gare est fermée. Les trains passent aux heures habituelles sans s’arrêter ; aucun train n’est supprimé."));
    else if (DHS.w !== "al") h += DHS.w === "ln" ? '<p class="sblbl">' + T("Welke treinseries?", "Quelles lignes ?") + '</p>' + series(NN, fr) : DHS.lnop || DHS.ln.length ? '<div><p class="sblbl">' + T("Alleen deze treinseries (niets gekozen = allemaal)", "Seulement ces lignes (aucun choix = toutes)") + '</p>' + series(NN, fr) + '</div>' : '<div class="sbrw"><button type="button" class="sbq1" id="sblno">' + T("Alleen bepaalde treinseries", "Seulement certaines lignes") + '</button></div>';
    E.innerHTML = h + '<datalist id="sbdl">' + Z.map(function (x) { return '<option value="' + esc(stLabel(x.id)) + '"></option>'; }).join("") + '</datalist>'; wire();
  }
  function series(NN, fr) {
    return '<div class="sbchips lns' + (DHS.ln.length ? " any" : "") + '" id="sbln">' + NN.get().ln.filter(function (l) { return !l.bus; }).map(function (l) { var on = DHS.ln.indexOf(l.id) >= 0;
      return '<label class="sbchip' + (on ? " on" : "") + '"><input type="checkbox" value="' + esc(l.id) + '"' + (on ? " checked" : "") + '><span class="hlb" style="background:' + esc(l.col || "#4d7cff") + '">' + esc(({ SPR: "S" }[l.cat] || NN.catTx(l.cat, fr)) + (l.nr || "")) + '</span></label>'; }).join("") + '</div>';
  }
  /* 3. gevolg en reden (bij een bericht: de tekst zelf) */
  function stap2(E, fr) {
    if (sel === "informatie" || !NETOK) {
      E.innerHTML = '<h3>' + T("Wat moeten reizigers weten?", "Que doivent savoir les voyageurs ?") + '</h3><div id="sbth"></div>' + note(sel === "informatie" ? T("Alleen een bericht, bijvoorbeeld drukte door een evenement. Treinen rijden gewoon.", "Seulement un message, p. ex. affluence lors d’un événement. Les trains circulent normalement.") : T("HS Net is niet bereikbaar. Je kunt alleen de tekst opslaan; treinen rijden dan in de systemen gewoon door.", "Réseau CFH indisponible : seul le texte peut être enregistré."));
      $("sbth").appendChild($("sbb")); grow(); return;
    }
    var NN = N(), sl = sel === "stationssluiting", RR = RSN[sel] || [], st = DHS.w === "st", h = '<h3>' + T("Wat merken reizigers?", "Que remarquent les voyageurs ?") + '</h3>'; if (DHS.r && !RR.some(function (x) { return x[0] === DHS.r; })) DHS.r = "";
    if (sl) h += pendel(NN, fr);
    else {
      var MO = st ? [["", W("Treinen rijden om of worden ingekort", "Trains déviés ou limités")], ["ux", W("Geen treinen door dit station", "Aucun train par cette gare")], ["ds", W("Doorrijden zonder stop", "Passage sans arrêt")]].concat(sel === "staking" ? [] : [["vt", W("Vertraging", "Retard")]])
        : sel === "staking" ? null : [["", DHS.w === "hsl" ? W("Treinen rijden om", "Trains déviés") : DHS.w === "ln" ? W("Deze treinen rijden niet", "Ces trains ne circulent pas") : W("Treinen vallen uit, bussen rijden", "Trains supprimés, bus en service")], ["vt", W("Vertraging", "Retard")]];
      if (MO) { if (!MO.some(function (x) { return x[0] === DHS.mo; })) DHS.mo = ""; h += groot("sbmo", MO, DHS.mo); } else DHS.mo = "";
      if (DHS.mo === "vt") h += '<div><p class="sblbl">' + T("Hoeveel vertraging?", "Combien de retard ?") + '</p><div class="sbrw">' + [5, 10, 15, 30].map(function (m) { return '<button type="button" class="sbq1' + (+DHS.dl === m ? " on" : "") + '" data-dl="' + m + '">' + m + ' min</button>'; }).join("") + '<input id="sbdlm" type="number" min="1" max="180" inputmode="numeric" aria-label="' + both("Minuten vertraging", "Minutes de retard") + '" value="' + (DHS.dl || 10) + '"><label class="sbck"><input type="checkbox" id="sbvr"' + (DHS.vr ? " checked" : "") + '> ' + T("Wisselend, tot anderhalf keer zo lang", "Variable, jusqu’à une fois et demie") + '</label></div></div>';
      var ex = consequence(); if (ex) h += note(ex);
    }
    h += '<label class="sbfl"><span class="sblbl">' + T("Reden", "Raison") + '</span><select id="sbr"><option value="">' + W("Geen reden noemen", "Sans raison") + '</option>' + RR.map(function (x) { return '<option value="' + x[0] + '"' + (DHS.r === x[0] ? " selected" : "") + '>' + esc(fr ? x[2] : x[1]) + '</option>'; }).join("") + '</select></label>';
    E.innerHTML = h;
    kies("sbmo", function (v) { DHS.mo = v; if (v === "vt" && !DHS.dl) DHS.dl = 10; });
    $("sbr").onchange = function () { DHS.r = this.value; gen(); };
    if ($("sbdlm")) $("sbdlm").onchange = function () { DHS.dl = Math.max(1, Math.min(180, +this.value || 10)); this.value = DHS.dl; E.querySelectorAll("[data-dl]").forEach(function (b) { b.classList.toggle("on", +b.dataset.dl === DHS.dl); }); gen(); };
    E.querySelectorAll("[data-dl]").forEach(function (b) { b.onclick = function () { $("sbdlm").value = b.dataset.dl; $("sbdlm").onchange(); }; });
    if ($("sbvr")) $("sbvr").onchange = function () { DHS.vr = this.checked; gen(); };
    if ($("sbpbon")) $("sbpbon").onchange = function () { DHS.pbon = this.checked; draw(); gen(); };
    E.querySelectorAll("[data-pb]").forEach(function (x) { x.onchange = function () { DHS.pbs[x.dataset.pb] = x.value; gen(); }; });
  }
  /* stationssluiting: pendelbus naar het dichtstbijzijnde open HS-station */
  function slCand(NN, id) {
    var X = NN.st(id); if (!X) return []; var on = {}, shut = {}; atsOk().forEach(function (a) { shut[a] = 1; });
    NN.get().ln.forEach(function (l) { if (!l.bus) (l.stops || []).forEach(function (x) { on[x.s] = 1; }); });
    return Object.keys(on).filter(function (k) { var Y = NN.st(k); return Y && !Y.wp && !shut[k]; })
      .map(function (k) { var Y = NN.st(k); return { id: k, d: Math.hypot(X.x - Y.x, X.y - Y.y) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 6);
  }
  function pendelZet(NN) { atsOk().forEach(function (id) { var C = slCand(NN, id); if (C.length && !C.some(function (c) { return c.id === DHS.pbs[id]; })) DHS.pbs[id] = C[0].id; }); }
  function pendel(NN, fr) {
    pendelZet(NN); var h = '<label class="sbck"><input type="checkbox" id="sbpbon"' + (DHS.pbon ? " checked" : "") + '> ' + T("Pendelbus laten rijden", "Mettre en place une navette") + '</label>';
    if (!DHS.pbon) return h + note(T("Geen pendelbus: reizigers moeten zelf naar een ander station.", "Pas de navette : les voyageurs se rendent eux-mêmes dans une autre gare."));
    return h + atsOk().map(function (id) { var C = slCand(NN, id), X = esc(NN.name(NN.st(id), fr)); if (!C.length) return note(T("Geen open HS-station gevonden voor ", "Aucune gare CFH ouverte trouvée pour ") + X + ".");
      return '<label class="sbfl sbpb"><span class="sblbl">' + T("Pendelbus tussen " + X + " en", "Navette entre " + X + " et") + '</span><select data-pb="' + esc(id) + '">' + C.map(function (c, k) { return '<option value="' + esc(c.id) + '"' + (c.id === DHS.pbs[id] ? " selected" : "") + '>' + esc(NN.name(NN.st(c.id), fr)) + (k ? "" : W(" (dichtstbij)", " (la plus proche)")) + '</option>'; }).join("") + '</select></label>'; }).join("") +
      note(T("De bus sluit aan op elke trein die hier normaal stopt.", "La navette assure la correspondance avec chaque train qui s’arrête normalement ici."));
  }
  /* uitleg bij het gekozen gevolg (kort, één taal per span) */
  function consequence() {
    var sk = sel === "staking";
    if (DHS.w === "st" && atsOk().length) {
      if (DHS.mo === "ds") return T("Treinen rijden op de gewone tijden door zonder hier te stoppen." + (sk ? "" : " Er rijden bussen van en naar het station."), "Les trains passent aux heures habituelles sans s’arrêter ici." + (sk ? "" : " Des bus desservent la gare."));
      if (DHS.mo === "ux") return T("Geen treinen door dit station: treinen keren op de halte ervoor en erna." + (sk ? "" : " Alleen dat stuk rijdt een bus."), "Aucun train ne traverse cette gare : demi-tour aux arrêts voisins." + (sk ? "" : " Seul ce tronçon est desservi par bus."));
      if (DHS.mo === "vt") return T("Treinen die hier stoppen of langskomen, rijden vanaf dit station later. Geen uitval.", "Les trains qui s’arrêtent ou passent ici circulent en retard. Aucune suppression.");
      return T("Treinen rijden om als dat kan, anders keren ze op de halte ervoor en begint er een trein bij de volgende halte." + (sk ? " Geen bussen." : " Er rijden bussen."), "Les trains sont déviés si possible, sinon ils font demi-tour à l’arrêt précédent et un train repart du suivant." + (sk ? " Pas de bus." : " Des bus circulent."));
    }
    if (DHS.w === "hsl") return T("Alleen de HSL-sporen gaan dicht. Treinen rijden om over het gewone spoor (hoogstens 30 min extra), anders nemen bussen het over.", "Seules les voies LGV ferment. Les trains sont déviés par la ligne classique (30 min de plus au maximum), sinon des bus prennent le relais.");
    if (sk) return T("Bij een staking rijden er geen vervangende bussen.", "En cas de grève, pas de bus de remplacement.");
    return "";
  }
  /* 4. tot wanneer */
  function rond(t) { return Math.ceil(t / 3e5) * 3e5; }
  function stap3(E) {
    var live = ID && !straks(cur), u = DHS.u ? new Date(DHS.u).getTime() : 0, h = '<h3>' + (DHS.pl ? T("Van wanneer tot wanneer?", "De quand à quand ?") : T("Tot wanneer?", "Jusqu’à quand ?")) + '</h3>';
    if (!DHS.pl) { var z = DHS.zelf || (u && ![30, 60, 120].some(function (m) { return loc(new Date(rond(Date.now() + m * 6e4))) === DHS.u; }));
      h += '<div class="sbkg" id="sbdu" role="radiogroup">' + [[30, W("30 minuten", "30 minutes")], [60, W("1 uur", "1 heure")], [120, W("2 uur", "2 heures")]].map(function (x) { var t = rond(Date.now() + x[0] * 6e4); return '<button type="button" role="radio" data-du="' + x[0] + '" aria-checked="' + (!z && loc(new Date(t)) === DHS.u) + '"><span>' + x[1] + '<small>' + W("tot ", "jusqu’à ") + hm(t) + '</small></span></button>'; }).join("") +
        '<button type="button" role="radio" id="sbzf" aria-checked="' + !!z + '"><span>' + T("Zelf een tijd kiezen", "Choisir une heure") + (z && u ? '<small>' + W("tot ", "jusqu’à ") + esc(dm(u)) + '</small>' : '') + '</span></button><button type="button" role="radio" id="sbu0" aria-checked="' + (!u && !z) + '"><span>' + T("Nog niet bekend", "Pas encore connu") + '</span></button>' +
        (live ? '' : '<button type="button" id="sbpl"><span>' + T("Later laten beginnen", "Commencer plus tard") + '</span></button>') + '</div>' + (z ? '<label class="sbfl"><span class="sblbl">' + T("Tot", "Jusqu’au") + '</span><input type="datetime-local" id="sbu" value="' + esc(DHS.u) + '"></label>' : ''); }
    else h += '<div class="sbtwee"><label class="sbfl"><span class="sblbl">' + T("Begint op", "Commence le") + '</span><input type="datetime-local" id="sbfrom" value="' + esc(DHS.f) + '"></label><label class="sbfl"><span class="sblbl">' + T("Klaar op", "Se termine le") + '</span><input type="datetime-local" id="sbu" value="' + esc(DHS.u) + '"></label></div><div class="sbrw">' + [[120, "2 uur", "2 heures"], [240, "4 uur", "4 heures"], [480, "8 uur", "8 heures"]].map(function (x) { return '<button type="button" class="sbq1" data-pd="' + x[0] + '">' + T("Duurt " + x[1], "Dure " + x[2]) + '</button>'; }).join("") + '<button type="button" class="sbq1" id="sbnu">' + T("Toch meteen", "Plutôt tout de suite") + '</button></div>';
    h += '<p class="sbnote" id="sbus">' + durTx() + '</p><label class="sbck"><input type="checkbox" id="sbps"' + (DHS.push ? " checked" : "") + '> ' + (DHS.pl ? T("Reizigers een pushmelding sturen als het begint", "Envoyer une notification aux voyageurs au début") : T("Reizigers een pushmelding sturen", "Envoyer une notification aux voyageurs")) + '</label>' +
      (ID ? note(T("Zonder pushmelding veranderen de borden en Discord wel gewoon mee.", "Sans notification, les écrans et Discord sont quand même mis à jour.")) : "");
    E.innerHTML = h;
    var zet = function (v, f) { DHS.u = v; draw(); gen(); var n = f && $("sb").querySelector(f); if (n) n.focus(); };
    E.querySelectorAll("[data-du]").forEach(function (b) { b.onclick = function () { DHS.zelf = false; zet(loc(new Date(rond(Date.now() + b.dataset.du * 6e4))), '[data-du="' + b.dataset.du + '"]'); }; });
    if ($("sbzf")) $("sbzf").onclick = function () { DHS.zelf = true; zet(DHS.u || loc(new Date(rond(Date.now() + 36e5))), "#sbu"); };
    if ($("sbu0")) $("sbu0").onclick = function () { DHS.zelf = false; zet("", "#sbu0"); };
    if ($("sbpl")) $("sbpl").onclick = function () { DHS.pl = true; var d = new Date(Date.now() + 864e5); d.setHours(6, 0, 0, 0); if (!DHS.f) DHS.f = loc(d); DHS.u = ""; zet("", "#sbfrom"); };
    if ($("sbnu")) $("sbnu").onclick = function () { DHS.pl = false; DHS.zelf = false; zet("", "#sbpl"); };
    if ($("sbfrom")) $("sbfrom").onchange = function () { DHS.f = this.value; $("sbus").innerHTML = durTx(); gen(); };
    if ($("sbu")) $("sbu").onchange = function () { DHS.u = this.value; $("sbus").innerHTML = durTx(); gen(); };
    E.querySelectorAll("[data-pd]").forEach(function (b) { b.onclick = function () { keep(); var f = new Date(DHS.f).getTime(); if (f) zet(loc(new Date(f + b.dataset.pd * 6e4)), '[data-pd="' + b.dataset.pd + '"]'); }; });
    $("sbps").onchange = function () { DHS.push = this.checked; };
  }
  function durTx() {
    if (DHS.pl) { var f = new Date(DHS.f).getTime(), e = new Date(DHS.u).getTime(); return !e ? T("Vul ook in wanneer het klaar is.", "Indiquez aussi la fin.") : f && e > f ? T("Begint en stopt vanzelf. Tot die tijd staat hij bij Gepland.", "Commence et s’arrête tout seul. D’ici là, il figure parmi les avis prévus.") : '<span class="bad">' + T("Het einde moet na het begin liggen.", "La fin doit suivre le début.") + '</span>'; }
    if (!DHS.u) return sel === "informatie" ? T("Blijft staan tot je het bericht weghaalt.", "Reste affiché jusqu’à ce que vous le retiriez.") : T("Blijft staan tot je op Opgelost tikt.", "Reste en ligne jusqu’à « Résolu ».");
    var mins = Math.round((new Date(DHS.u) - Date.now()) / 6e4); if (!(mins > 0)) return '<span class="bad">' + T("Deze tijd ligt in het verleden.", "Cette heure est passée.") + '</span>';
    var r = mins < 90 ? mins + " min" : String(Math.round(mins / 6) / 10).replace(".", ","); return T("Over " + (mins < 90 ? r : r + " uur") + " wordt alles vanzelf weer normaal.", "Retour automatique à la normale dans " + (mins < 90 ? r : r + " h") + ".");
  }
  function wire() {
    var E = $("sbw");
    kies("sbwh", function (w) { if (w === DHS.w) return; DHS.w = w; if (w !== "st") { DHS.ats = []; if (DHS.mo === "ds" || DHS.mo === "ux") DHS.mo = ""; } if (w !== "tr") DHS.dis = []; if (w !== "hsl") DHS.hsl = []; if (w === "al") DHS.ln = []; DHS.lnop = false; });
    E.querySelectorAll(".sbin").forEach(function (x) {
      var pick = function () {
        var id = stFind(x.value); x.classList.toggle("bad", !!x.value.trim() && !id); if (id) x.value = stLabel(id);
        if (x.dataset.ai != null) { var k = +x.dataset.ai; if (id !== DHS.ats[k]) { DHS.ats[k] = id; plek(); } return; }
        var d = DHS.dis[+x.dataset.i]; if (d && d[x.dataset.k] !== id) { d[x.dataset.k] = id; plek(); }
      };
      x.onchange = pick; x.onblur = pick;
      x.oninput = function () { if (stFind(x.value) && x.value === stLabel(stFind(x.value))) pick(); };
      x.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); pick(); } };
    });
    var her = function () { draw(); gen(); };
    E.querySelectorAll("[data-sw]").forEach(function (b) { b.onclick = function () { var d = DHS.dis[+b.dataset.sw], t = d.a; d.a = d.b; d.b = t; her(); }; });
    E.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { DHS.dis.splice(+b.dataset.rm, 1); her(); }; });
    E.querySelectorAll("[data-ar]").forEach(function (b) { b.onclick = function () { DHS.ats.splice(+b.dataset.ar, 1); her(); }; });
    if ($("sbadda")) $("sbadda").onclick = function () { DHS.ats.push(""); draw(); var I = E.querySelectorAll("[data-ai]"); if (I.length) I[I.length - 1].focus(); };
    if ($("sbadd")) $("sbadd").onclick = function () { var l = DHS.dis[DHS.dis.length - 1]; DHS.dis.push({ a: l && l.b ? l.b : "", b: "" }); draw(); var I = E.querySelectorAll(".sbpair:last-child .sbin"), f = I[I[0] && I[0].value ? 1 : 0]; if (f) f.focus(); };
    if ($("sblno")) $("sblno").onclick = function () { DHS.lnop = true; draw(); var f = E.querySelector("#sbln input"); if (f) f.focus(); };
    E.querySelectorAll("[data-hs]").forEach(function (c) { c.onchange = function () { c.parentNode.classList.toggle("on", c.checked); var a = DHS.hsl, i = a.indexOf(c.dataset.hs); if (c.checked && i < 0) a.push(c.dataset.hs); if (!c.checked && i >= 0) a.splice(i, 1); plek(); }; });
    E.querySelectorAll("#sbln input").forEach(function (c) { c.onchange = function () { c.parentNode.classList.toggle("on", c.checked); DHS.ln = [].map.call(E.querySelectorAll("#sbln input:checked"), function (x) { return x.value; }); $("sbln").classList.toggle("any", DHS.ln.length > 0); gen(); }; });
  }
  function plek() { if (sel === "stationssluiting") pendelZet(N()); gen(); kaart(); }
  /* gekozen stations (uniek, alleen gevonden) */
  function atsOk() { var o = []; (DHS.ats || []).forEach(function (id) { if (id && o.indexOf(id) < 0) o.push(id); }); return o; }
  function lst(a, fr) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + (fr ? " et " : " en ") + a[a.length - 1]; }
  function keep() { var u = $("sbu"), f = $("sbfrom"); if (u) DHS.u = u.value; if (f) DHS.f = f.value; }

  /* ---------- kaart: het net met de getroffen stukken; in stap Waar kun je stations aantikken ---------- */
  function stuk(m) { var k = JSON.stringify([m.type, m.dis, m.hsl]); if (!SEG[k]) { try { SEG[k] = N().segsVan({ type: m.type, dis: (m.dis || []).filter(function (d) { return d.a && d.b && d.a !== d.b; }), hsl: m.hsl || [] }); } catch (e) { SEG[k] = {}; } } return SEG[k]; }
  function kaart() {
    var E = $("sbk"); if (!NETOK || !N().get().st.length) { E.innerHTML = ""; return; } var NN = N(), net0 = NN.get(), fr = F(), A = net0.st.filter(function (s) { return !s.ext && !s.wp && isFinite(s.x) && isFinite(s.y); }), by = {}; if (!A.length) return; net0.st.forEach(function (s) { by[s.id] = s; });
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; A.forEach(function (s) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); });
    var b = Math.max(x1 - x0, 60), vw = b * 1.13, vh = Math.max(y1 - y0, b * .5) + b * .13, vx = (x0 + x1) / 2, vy = (y0 + y1) / 2;
    var M = LST.act.concat(LST.plan).filter(function (m) { return m.type !== "nacht" && m.type !== "informatie" && !(VW === "wiz" && m.id === ID); }).map(function (m) { return { m: m, c: m.rec ? "#9fb0cf" : ST[m.type].c, op: VW === "wiz" ? .4 : 1, pl: straks(m) }; });
    if (VW === "wiz" && sel && sel !== "operationeel" && sel !== "informatie") M.push({ m: { type: sel, dis: DHS.w === "tr" ? DHS.dis : [], hsl: DHS.w === "hsl" ? DHS.hsl : [], ats: DHS.w === "st" ? atsOk() : [] }, c: ST[sel].c, op: 1, nu: 1 });
    /* inzoomen: vanzelf op de getroffen plekken (niet terwijl je stations aantikt), of met de knoppen en slepen */
    var zf = 1, cx = vx, cy = vy, PT0 = []; if (Z) { zf = Z.f; cx = Z.x; cy = Z.y; } else if (!(VW === "wiz" && S < 2)) {
      var MM = M.some(function (q) { return q.nu; }) ? M.filter(function (q) { return q.nu; }) : M; MM.forEach(function (q) { var D = stuk(q.m), T0 = (q.m.ats || []).concat(q.m.at || []); net0.sp.forEach(function (sg) { if (D[NN.segKey(sg.a, sg.b)]) T0 = T0.concat(sg.a, sg.b); }); T0.forEach(function (id) { if (by[id]) PT0.push(by[id]); }); });
      if (PT0.length) { var X = PT0.map(function (s) { return s.x; }), Y = PT0.map(function (s) { return s.y; }), a0 = Math.min.apply(0, X), a1 = Math.max.apply(0, X), c0 = Math.min.apply(0, Y), c1 = Math.max.apply(0, Y); zf = Math.max(1, Math.min(4, .55 / Math.max((a1 - a0) / vw, (c1 - c0) / vh, .01))); cx = (a0 + a1) / 2; cy = (c0 + c1) / 2; } }
    var wd = vw / zf, hg = vh / zf, k = wd / 430; cx = Math.max(vx - vw / 2 + wd / 2, Math.min(vx + vw / 2 - wd / 2, cx)); cy = Math.max(vy - vh / 2 + hg / 2, Math.min(vy + vh / 2 - hg / 2, cy)); SL = { f: zf, x: cx, y: cy }; var l0 = cx - wd / 2, t0 = cy - hg / 2;
    var h = '<svg viewBox="' + [l0, t0, wd, hg].map(function (v) { return v.toFixed(1); }).join(" ") + '" role="img" aria-label="' + both("Kaart van het net met de getroffen plekken", "Carte du réseau avec les lieux touchés") + '"' + (VW === "wiz" && S === 1 && (DHS.w === "tr" || DHS.w === "st") ? ' class="tik"' : '') + '>', lijn = function (sg, w, c, o, d) { var a = by[sg.a], z = by[sg.b]; return a && z ? '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + z.x + '" y2="' + z.y + '" stroke="' + c + '" stroke-width="' + (w * k).toFixed(1) + '" opacity="' + o + '"' + (d ? ' stroke-dasharray="' + (5 * k).toFixed(1) + ' ' + (6 * k).toFixed(1) + '"' : '') + '/>' : ""; };
    net0.sp.forEach(function (sg) { h += lijn(sg, sg.t === "hsl" ? 2.6 : 1.6, sg.t === "hsl" ? "#5a70ad" : "#3a4d80", 1); });
    var NM = {}; M.forEach(function (q) { var D = stuk(q.m); net0.sp.forEach(function (sg) { if (D[NN.segKey(sg.a, sg.b)]) h += lijn(sg, q.nu ? 6 : 4.5, q.c, q.op, q.pl); }); });
    A.forEach(function (s) { h += '<circle cx="' + s.x + '" cy="' + s.y + '" r="' + (2.6 * k).toFixed(1) + '" fill="#8fa3d1"><title>' + esc(NN.name(s, fr)) + '</title></circle>'; });
    M.forEach(function (q) { (q.m.ats && q.m.ats.length ? q.m.ats : q.m.at ? [q.m.at] : []).forEach(function (id) { var s = by[id]; if (!s) return; NM[id] = 2; h += '<circle cx="' + s.x + '" cy="' + s.y + '" r="' + (7 * k).toFixed(1) + '" fill="' + (q.pl ? "none" : q.c) + '" stroke="' + q.c + '" stroke-width="' + (2.5 * k).toFixed(1) + '" opacity="' + q.op + '"/>'; }); (q.m.dis || []).forEach(function (d) { [d.a, d.b].forEach(function (id) { if (by[id]) { NM[id] = 2; h += '<circle cx="' + by[id].x + '" cy="' + by[id].y + '" r="' + (4 * k).toFixed(1) + '" fill="#fff" stroke="' + q.c + '" stroke-width="' + (2 * k).toFixed(1) + '" opacity="' + q.op + '"/>'; } }); }); });
    /* namen: eerst de gekozen stations, dan de grote, zolang ze niet over elkaar vallen */
    var B = []; A.filter(function (s) { return NM[s.id] || s.cap || zf > 1.9; }).sort(function (a, c) { return (NM[c.id] || 0) - (NM[a.id] || 0) || (+c.cap || 0) - (+a.cap || 0); }).forEach(function (s) { var t = NN.name(s, fr), w = t.length * 6.6 * k, hh = 14 * k, links = s.x + w + 8 * k > l0 + wd, bx = links ? s.x - w - 8 * k : s.x + 8 * k, by0 = s.y - hh / 2; if (s.x < l0 || s.x > l0 + wd || bx < l0 || B.some(function (q) { return bx < q[0] + q[2] && bx + w > q[0] && by0 < q[1] + hh && by0 + hh > q[1]; })) return; B.push([bx, by0, w]); h += '<text x="' + (links ? s.x - 8 * k : s.x + 8 * k).toFixed(1) + '" y="' + (s.y + 4.4 * k).toFixed(1) + '" text-anchor="' + (links ? "end" : "start") + '" font-size="' + (13 * k).toFixed(1) + '" stroke-width="' + (3.5 * k).toFixed(1) + '"' + (NM[s.id] ? ' class="nu"' : '') + '>' + esc(t) + '</text>'; });
    E.innerHTML = h + '</svg><div class="sbz"><button type="button" data-z="1.7" aria-label="' + both("Inzoomen", "Agrandir") + '"' + (zf >= 9 ? " disabled" : "") + '>+</button><button type="button" data-z=".59" aria-label="' + both("Uitzoomen", "Réduire") + '"' + (zf <= 1 ? " disabled" : "") + '>−</button></div>';
  }
  function sleep(e) { /* de kaart verschuiven als je bent ingezoomd */
    var v = $("sbk").querySelector("svg"); SLP = null; if (!v || !v.contains(e.target) || !SL || SL.f <= 1) return; var m = v.getScreenCTM(), b = { x: SL.x, y: SL.y, f: SL.f }, X = e.clientX, Y = e.clientY, mv = function (q) { var dx = q.clientX - X, dy = q.clientY - Y; if (!SLP && Math.hypot(dx, dy) < 7) return; SLP = 1; Z = { f: b.f, x: b.x - dx / m.a, y: b.y - dy / m.d }; kaart(); Z = SL; }, up = function () { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  }
  var SLP = null;
  function tik(e) {
    var zb = e.target.closest("[data-z]"); if (zb) { var f = Math.max(1, Math.min(9, SL.f * zb.dataset.z)); Z = f < 1.05 ? { f: 1, x: SL.x, y: SL.y } : { f: f, x: SL.x, y: SL.y }; kaart(); var nb = $("sbk").querySelector('[data-z="' + zb.dataset.z + '"]:not(:disabled)') || $("sbk").querySelector("[data-z]:not(:disabled)"); if (nb) nb.focus(); return; } if (SLP) { SLP = null; return; }
    var v = $("sbk").querySelector("svg.tik"); if (!v) return; var m = v.getScreenCTM(); if (!m) return; var q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), best = null, bd = 18 / m.a;
    N().get().st.forEach(function (s) { if (s.ext || s.wp) return; var d = Math.hypot(s.x - q.x, s.y - q.y); if (d < bd) { bd = d; best = s.id; } }); if (!best) return;
    if (DHS.w === "st") { var i = DHS.ats.indexOf(best); if (i >= 0) DHS.ats.splice(i, 1); else { var l = DHS.ats.indexOf(""); if (l >= 0) DHS.ats[l] = best; else DHS.ats.push(best); } }
    else { var d = DHS.dis.filter(function (x) { return !x.a || !x.b; })[0]; if (!d) { d = { a: "", b: "" }; DHS.dis.push(d); } if (!d.a) d.a = best; else if (d.a !== best) d.b = best; }
    msg(""); draw(); gen();
  }

  /* ---------- lezen en controleren (s = stap waar het misgaat) ---------- */
  function read() {
    keep(); var fout = function (s, a, b) { return { err: W(a, b), s: s }; }, now = Date.now(), out = { dis: [], hsl: [], ln: [], until: 0, from: 0 };
    if (!sel || sel === "operationeel") return out;
    if (sel !== "informatie" && NETOK) {
      if ($("sbw").querySelector(".sbin.bad")) return fout(1, "Een station is niet gevonden. Kies er een uit de lijst.", "Une gare est introuvable. Choisissez-en une dans la liste.");
      if (DHS.w === "st" && !atsOk().length) return fout(1, "Kies een station.", "Choisissez une gare.");
      if (DHS.w === "ln" && !DHS.ln.length) return fout(1, "Kies minstens één treinserie.", "Choisissez au moins une ligne.");
      if (DHS.w === "hsl" && !DHS.hsl.length) return fout(1, "Kies een HSL.", "Choisissez une LGV.");
      if (DHS.w === "tr") { if (DHS.dis.some(function (d) { return !!d.a !== !!d.b; })) return fout(1, "Vul bij elk stuk beide stations in.", "Indiquez les deux gares pour chaque tronçon."); out.dis = DHS.dis.filter(function (d) { return d.a && d.b; });
        if (!out.dis.length) return fout(1, "Kies tussen welke stations het speelt.", "Choisissez entre quelles gares cela se passe."); if (out.dis.some(function (d) { return d.a === d.b; })) return fout(1, "Een stuk heeft twee verschillende stations nodig.", "Un tronçon nécessite deux gares différentes."); }
      if (DHS.w === "hsl") out.hsl = DHS.hsl; if (sel !== "stationssluiting" && DHS.w !== "al") out.ln = DHS.ln;
      if (sel === "stationssluiting") { out.pb = {}; if (DHS.pbon) atsOk().forEach(function (id) { if (DHS.pbs[id]) out.pb[id] = DHS.pbs[id]; }); out.nopb = DHS.pbon ? 0 : 1; }
    }
    out.until = DHS.u ? new Date(DHS.u).getTime() || 0 : 0; var F0 = function (a, b) { return Object.assign(out, fout(3, a, b)); };
    if (DHS.pl) { out.from = DHS.f ? new Date(DHS.f).getTime() || 0 : 0; if (!(out.from > now)) return F0("Kies een begintijd in de toekomst.", "Choisissez une heure de début future."); if (!out.until) return F0(sel === "stationssluiting" ? "Kies wanneer het station weer opengaat." : "Kies ook wanneer het klaar is.", sel === "stationssluiting" ? "Indiquez la réouverture de la gare." : "Indiquez aussi la fin."); if (out.until <= out.from) return F0("Het einde moet na het begin liggen.", "La fin doit suivre le début."); }
    if (DHS.u && !(out.until > now)) return F0("De eindtijd ligt in het verleden.", "L’heure de fin est passée.");
    if (out.until > now + 90 * 864e5) return F0("De eindtijd mag hoogstens 90 dagen vooruit liggen.", "L’heure de fin est limitée à 90 jours.");
    return out;
  }
  function mode() { if (sel === "stationssluiting") return "ds"; return sel === "operationeel" || sel === "informatie" ? "" : DHS.mo === "vt" && sel === "staking" ? "" : DHS.mo === "vt" ? "vt" : DHS.w === "st" && atsOk().length && (DHS.mo === "ds" || DHS.mo === "ux") ? DHS.mo : ""; }

  /* kan elke trein op dit stuk omrijden? Dan zegt de tekst dat ook (en niet "geen treinen, er rijden bussen") */
  var OMC = { k: "", v: false };
  function alleenOm() {
    var D = DHS.dis.filter(function (d) { return d.a && d.b && d.a !== d.b; }); if (!D.length || !N().disPreview) return false; var k = JSON.stringify([sel, D, DHS.ln, DHS.pl ? DHS.f : Math.floor(Date.now() / 9e5)]); if (OMC.k === k) return OMC.v;
    var f = DHS.pl && DHS.f ? new Date(DHS.f).getTime() : 0, r = N().disPreview({ type: sel, dis: D, ln: DHS.ln, hsl: [], from: f || 0 }, f ? { from: f, to: f + 3 * 36e5 } : null), P = r.per || {}; OMC = { k: k, v: !r.err && P.om > 0 && !P.uit && !P.kort }; return OMC.v;
  }

  /* ---------- automatische tekst (NL en FR) ---------- */
  function text() {
    var t = sel; if (t === "operationeel" || t === "informatie" || !NETOK) return null; var NN = N(), r = (RSN[t] || []).filter(function (x) { return x[0] === DHS.r; })[0];
    var nmS = function (id, fr) { var s = NN.st(id); return s ? NN.name(s, fr) : "?"; };
    var tr = function (fr) { if (DHS.w === "hsl" && (DHS.hsl || []).length) return (fr ? "sur " : "op ") + DHS.hsl.map(function (n) { return NN.hslName(n, fr); }).join(fr ? " et " : " en "); return DHS.dis.filter(function (d) { return d.a && d.b && d.a !== d.b; }).map(function (d) { return (fr ? "entre " : "tussen ") + nmS(d.a, fr) + (fr ? " et " : " en ") + nmS(d.b, fr); }).join(fr ? " et " : " en "); };
    var lns = function (fr) { return DHS.ln.map(function (id) { var l = NN.line(id); return l ? NN.lab(l, fr) : ""; }).filter(Boolean).join(", "); };
    var u = DHS.u ? new Date(DHS.u) : null, vt0 = DHS.pl && DHS.f ? new Date(DHS.f) : null, td0 = new Date().toDateString(), wn = function (d, l) { return (d.toDateString() === td0 || (d === u && vt0 && d.toDateString() === vt0.toDateString()) ? "" : d.toLocaleDateString(l, { weekday: "long", day: "numeric", month: "long" }) + " ") + p2(d.getHours()) + (l === "fr-BE" ? "h" : ":") + p2(d.getMinutes()); }, ut = function (fr) {
      if (vt0) return fr ? " De " + wn(vt0, "fr-BE") + (u ? " à " + wn(u, "fr-BE") : "") + "." : " Van " + wn(vt0, "nl-NL") + (u ? " tot " + wn(u, "nl-NL") : "") + ".";
      if (!u) return fr ? " Durée inconnue." : " Duur onbekend."; var dd = u.toDateString() === new Date().toDateString(), h = p2(u.getHours()) + (fr ? "h" : ":") + p2(u.getMinutes());
      return fr ? " Prévu jusqu’à " + (dd ? "" : u.toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" }) + " ") + h + "." : " Verwacht tot " + (dd ? "" : u.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }) + " ") + h + ".";
    };
    if (t === "stationssluiting") return slText(NN, r, nmS);
    var OM = DHS.w === "tr" && DHS.mo !== "vt" && t !== "staking" && alleenOm();
    var mk = function (fr) {
      var T0 = tr(fr), L0 = lns(fr), why = "";
      if (r) { if (fr) { var x = r[2]; why = " en raison " + (/^le /.test(x) ? "du " + x.slice(3) : /^l’/.test(x) ? "de " + x : /^les /.test(x) ? "des " + x.slice(4) : /^des /.test(x) ? "de " + x.slice(4) : /^(un|une) /.test(x) ? "d’" + x : "de " + x); } else why = " door " + r[1]; }
      if (DHS.w === "st" && atsOk().length) {
        var S0 = lst(atsOk().map(function (id) { return nmS(id, fr); }), fr), H0 = t === "storing" ? (fr ? "Perturbation à " : "Storing in ") : t === "werkzaamheden" ? (fr ? "Travaux à " : "Werkzaamheden in ") : (fr ? "Grève à " : "Staking in "), B0 = t === "staking" ? (fr ? " Pas de bus de remplacement." : " Er rijden geen vervangende bussen.") : (fr ? " Des bus de remplacement desservent " + S0 + "." : " Er rijden vervangende bussen van en naar " + S0 + ".");
        if (DHS.mo === "vt" && t !== "staking") { var m1 = +DHS.dl || 10, mm1 = DHS.vr ? (fr ? "jusqu’à environ " + Math.round(m1 * 1.5) + " minutes" : "tot ongeveer " + Math.round(m1 * 1.5) + " minuten") : (fr ? "d’environ " + m1 + " minutes" : "van ongeveer " + m1 + " minuten");
          return fr ? H0 + S0 + why + ". Les trains qui s’arrêtent ou passent à " + S0 + " ont un retard " + mm1 + ". Les correspondances peuvent être manquées." + ut(true) : H0 + S0 + why + ". Treinen die in " + S0 + " stoppen of er langskomen, hebben een vertraging " + mm1 + ". Aansluitingen kunnen worden gemist." + ut(false); }
        if (DHS.mo === "ux") return fr ? H0 + S0 + why + ". Les trains qui s’arrêtent ou passent à " + S0 + " sont supprimés." + (t === "staking" ? " Pas de bus de remplacement." : " Des bus de remplacement circulent.") + ut(true) : H0 + S0 + why + ". Treinen die in " + S0 + " stoppen of er langskomen, vallen uit." + (t === "staking" ? " Er rijden geen vervangende bussen." : " Er rijden vervangende bussen.") + ut(false);
        if (DHS.mo === "ds") return fr ? H0 + S0 + why + ". Les trains passent sans s’arrêter à " + S0 + "." + B0 + ut(true) : H0 + S0 + why + ". Treinen rijden door zonder te stoppen in " + S0 + "." + B0 + ut(false);
        return fr ? H0 + S0 + why + ". Les trains ne s’arrêtent pas à " + S0 + " : ils sont déviés ou ne vont pas plus loin que l’arrêt précédent, et certains trains partent de l’arrêt suivant." + B0 + ut(true) : H0 + S0 + why + ". Treinen stoppen niet in " + S0 + ": ze rijden om of rijden niet verder dan de halte ervoor, en sommige treinen beginnen bij de volgende halte." + B0 + ut(false);
      }
      if (DHS.w === "hsl" && (DHS.hsl || []).length && t !== "staking" && DHS.mo !== "vt") {
        var hn = DHS.hsl.map(function (n) { return NN.hslName(n, fr); }).join(fr ? " et " : " en "), hd = t === "storing" ? (fr ? "Perturbation" : "Storing") : (fr ? "Travaux" : "Werkzaamheden");
        return fr ? hd + " : " + hn + " fermée" + why + ". Les trains sont déviés par la ligne classique et ont du retard ; là où ce n’est pas possible, des bus de remplacement circulent." + ut(true) : hd + ": " + hn + " is dicht" + why + ". Treinen rijden om over het gewone spoor en hebben vertraging; waar dat niet kan, rijden vervangende bussen." + ut(false);
      }
      if (t === "staking") return fr ? (L0 ? "Grève : " + L0 + " ne circule" + (DHS.ln.length > 1 ? "nt" : "") + " pas" : "Grève : peu ou pas de trains CFH") + (T0 ? " " + T0 : "") + why + "." + ut(true) + " Pas de bus de remplacement." : (L0 ? "Staking: " + L0 + (DHS.ln.length > 1 ? " rijden niet" : " rijdt niet") : "Staking: weinig of geen HS-treinen") + (T0 ? " " + T0 : "") + why + "." + ut(false) + " Er rijden geen vervangende bussen.";
      var head = t === "storing" ? (fr ? "Perturbation" : "Storing") : (fr ? "Travaux" : "Werkzaamheden");
      if (DHS.mo === "vt") { var m = +DHS.dl || 10, mm = DHS.vr ? (fr ? "jusqu’à environ " + Math.round(m * 1.5) + " minutes" : "tot ongeveer " + Math.round(m * 1.5) + " minuten") : (fr ? "d’environ " + m + " minutes" : "van ongeveer " + m + " minuten");
        return head + (fr ? " : retards " + mm + (L0 ? " pour " + L0 : "") + (T0 ? " " + T0 : "") + why + ". Les correspondances peuvent être manquées." : ": vertraging " + mm + (L0 ? " voor " + L0 : "") + (T0 ? " " + T0 : "") + why + ". Aansluitingen kunnen worden gemist.") + ut(fr); }
      if (!T0 && L0) { var nx = DHS.ln.length > 1; return head + (fr ? " : " + L0 + (nx ? " ne circulent pas" : " ne circule pas") : ": " + L0 + (nx ? " rijden niet" : " rijdt niet")) + why + "." + ut(fr); }
      if (!T0) return head + (fr ? " : retards possibles" + (L0 ? " sur " + L0 : "") + why + "." : ": mogelijk vertraging" + (L0 ? " op " + L0 : "") + why + ".") + ut(fr);
      if (OM) return head + (L0 ? " (" + L0 + ")" : "") + " " + T0 + why + (fr ? ". Les trains sont déviés et ont du retard." : ". Treinen rijden om en hebben vertraging.") + ut(fr);
      return head + (fr ? " : pas de trains" + (L0 ? " " + L0 : "") + " " + T0 + why + ". Des bus de remplacement circulent." : ": geen treinen" + (L0 ? " (" + L0 + ")" : "") + " " + T0 + why + ". Er rijden vervangende bussen.") + ut(fr);
    };
    /* Duits (Hoch-Hoggynesisch): zelfde gevallen als hierboven */
    var RDE = { sein: "wegen einer Signalstörung", wissel: t === "werkzaamheden" ? "wegen Erneuerung von Weichen" : "wegen einer Weichenstörung", bovenl: t === "werkzaamheden" ? "wegen Arbeiten an der Oberleitung" : "wegen einer Oberleitungsstörung", trein: "wegen eines defekten Zuges", aanr: "wegen eines Unfalls", pers: t === "staking" ? "wegen eines Streiks des Zugpersonals" : "wegen einer Person im Gleis", koper: "wegen Kupferdiebstahls", weer: "wegen der Wetterbedingungen", brand: "wegen eines Brandes am Gleis", pol: "wegen eines Polizeieinsatzes", brug: t === "werkzaamheden" ? "wegen Arbeiten an einer Brücke" : "wegen einer defekten Brücke", stroom: "wegen eines Stromausfalls", spoor: "wegen Arbeiten am Gleis", station: "wegen Arbeiten am Bahnhof", hsl: "wegen Wartung der Schnellfahrstrecke", mach: "wegen eines Streiks der Lokführer", alg: "wegen eines Generalstreiks", onderh: "wegen eines Streiks beim Instandhaltungspersonal" };
    if (t === "werkzaamheden" && DHS.r === "sein") RDE.sein = "wegen Erneuerung der Signale (HCTS)";
    var mkDe = function () {
      var nmD = function (id) { return nmS(id, false); }, lstD = function (a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " und " + a[a.length - 1]; };
      var T0 = DHS.w === "hsl" && (DHS.hsl || []).length ? "auf " + DHS.hsl.map(function (n) { return NN.hslName(n, false); }).join(" und ") : DHS.dis.filter(function (d) { return d.a && d.b && d.a !== d.b; }).map(function (d) { return "zwischen " + nmD(d.a) + " und " + nmD(d.b); }).join(" und ");
      var L0 = DHS.ln.map(function (id) { var l = NN.line(id); return l ? NN.lab(l, true) : ""; }).filter(Boolean).join(", "), why = r && RDE[DHS.r] ? " " + RDE[DHS.r] : "";
      var utD = function () { if (vt0) return " Von " + wn(vt0, "de-DE") + (u ? " bis " + wn(u, "de-DE") : "") + "."; if (!u) return " Dauer unbekannt."; var dd = u.toDateString() === new Date().toDateString(); return " Voraussichtlich bis " + (dd ? "" : u.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) + " ") + p2(u.getHours()) + ":" + p2(u.getMinutes()) + "."; };
      var noBus = " Es fahren keine Ersatzbusse.", head = t === "storing" ? "Störung" : "Bauarbeiten";
      var mmD = function () { var m = +DHS.dl || 10; return DHS.vr ? "bis etwa " + Math.round(m * 1.5) + " Minuten" : "von etwa " + m + " Minuten"; };
      if (DHS.w === "st" && atsOk().length) {
        var S0 = lstD(atsOk().map(nmD)), H0 = t === "storing" ? "Störung in " : t === "werkzaamheden" ? "Bauarbeiten in " : "Streik in ", B0 = t === "staking" ? noBus : " Ersatzbusse fahren von und nach " + S0 + ".";
        if (DHS.mo === "vt" && t !== "staking") return H0 + S0 + why + ". Züge, die in " + S0 + " halten oder durchfahren, haben eine Verspätung " + mmD() + ". Anschlüsse können verpasst werden." + utD();
        if (DHS.mo === "ux") return H0 + S0 + why + ". Züge, die in " + S0 + " halten oder durchfahren, fallen aus." + (t === "staking" ? noBus : " Es fahren Ersatzbusse.") + utD();
        if (DHS.mo === "ds") return H0 + S0 + why + ". Die Züge fahren ohne Halt durch " + S0 + "." + B0 + utD();
        return H0 + S0 + why + ". Die Züge halten nicht in " + S0 + ": Sie werden umgeleitet oder enden am Halt davor, und manche Züge beginnen am nächsten Halt." + B0 + utD();
      }
      if (DHS.w === "hsl" && (DHS.hsl || []).length && t !== "staking" && DHS.mo !== "vt") return head + ": " + DHS.hsl.map(function (n) { return NN.hslName(n, false); }).join(" und ") + " ist gesperrt" + why + ". Die Züge werden über die normale Strecke umgeleitet und haben Verspätung; wo das nicht geht, fahren Ersatzbusse." + utD();
      if (t === "staking") return (L0 ? "Streik: " + L0 + (DHS.ln.length > 1 ? " fahren" : " fährt") + " nicht" : "Streik: wenige oder keine HE-Züge") + (T0 ? " " + T0 : "") + why + "." + utD() + noBus;
      if (DHS.mo === "vt") return head + ": Verspätungen " + mmD() + (L0 ? " für " + L0 : "") + (T0 ? " " + T0 : "") + why + ". Anschlüsse können verpasst werden." + utD();
      if (!T0 && L0) return head + ": " + L0 + (DHS.ln.length > 1 ? " fahren" : " fährt") + " nicht" + why + "." + utD();
      if (!T0) return head + ": mögliche Verspätungen" + (L0 ? " auf " + L0 : "") + why + "." + utD();
      if (OM) return head + (L0 ? " (" + L0 + ")" : "") + " " + T0 + why + ". Die Züge werden umgeleitet und haben Verspätung." + utD();
      return head + ": keine Züge" + (L0 ? " (" + L0 + ")" : "") + " " + T0 + why + ". Es fahren Ersatzbusse." + utD();
    };
    return { nl: mk(false), fr: mk(true), de: mkDe() };
  }
  function slText(NN, r, nmS) {
    var A = atsOk(); if (!A.length) return null;
    var f = DHS.pl && DHS.f ? new Date(DHS.f) : null, u = DHS.u ? new Date(DHS.u) : null, td = new Date().toDateString();
    var when = function (d, lg) { var loc0 = lg === "fr" ? "fr-BE" : lg === "de" ? "de-DE" : "nl-NL", h = p2(d.getHours()) + (lg === "fr" ? "h" : ":") + p2(d.getMinutes());
      return (d.toDateString() === td ? "" : d.toLocaleDateString(loc0, { weekday: "long", day: "numeric", month: "long" }) + " ") + h; };
    var lstL = function (a, j) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + j + a[a.length - 1]; };
    var why = function (lg) { if (!r) return ""; if (lg === "nl") return " door " + r[1]; if (lg === "fr") { var x = r[2]; return " en raison " + (/^les /.test(x) ? "des " + x.slice(4) : /^le /.test(x) ? "du " + x.slice(3) : /^(un|une) /.test(x) ? "d’" + x : /^des /.test(x) ? "de " + x.slice(4) : "de " + x); }
      return " " + ({ werk: "wegen Bauarbeiten am Bahnhof", brand: "wegen eines Feueralarms", stroom: "wegen eines Stromausfalls im Bahnhof", drukte: "wegen großen Andrangs bei einer Veranstaltung", pol: "wegen eines Polizeieinsatzes", weer: "wegen der Wetterbedingungen",
        bom: "wegen einer Bombendrohung", pakket: "wegen eines verdächtigen Gepäckstücks", gas: "wegen eines Gaslecks", rook: "wegen Rauchentwicklung im Bahnhof", water: "wegen Hochwassers", sneeuw: "wegen Schnee und Glätte",
        storm: "wegen Sturmschäden", gebouw: "wegen Schäden am Bahnhofsgebäude", perron: "wegen Bauarbeiten an den Bahnsteigen", evac: "wegen einer Räumung", ongeval: "wegen Ermittlungen nach einem Unfall",
        demo: "wegen einer Demonstration", bezoek: "wegen eines offiziellen Besuchs", staking: "wegen eines Streiks des Bahnhofspersonals", poort: "wegen einer Störung der Zugangssperren", calam: "wegen eines schweren Vorfalls in der Nähe" }[DHS.r] || ""); };
    var mk = function (lg) {
      var J = lg === "fr" ? " et " : lg === "de" ? " und " : " en ", S0 = lstL(A.map(function (id) { return nmS(id, lg === "fr"); }), J), out = "";
      var pb = DHS.pbon ? A.map(function (id) { var p = DHS.pbs && DHS.pbs[id]; return p ? [nmS(id, lg === "fr"), nmS(p, lg === "fr")] : null; }).filter(Boolean) : [];
      if (lg === "nl") {
        out = (f ? "Van " + when(f, lg) + (u ? " tot " + when(u, lg) : "") + " is " : "") + (f ? "station " + S0 + " gesloten" : "Station " + S0 + " is gesloten") + why(lg) + ". Treinen rijden door zonder te stoppen.";
        out += pb.length ? " Er rijdt een pendelbus " + pb.map(function (x) { return "tussen " + x[0] + " en " + x[1]; }).join(" en ") + ", aansluitend op elke trein." : " Er rijden geen bussen; reis via een ander station.";
        if (!f) out += u ? " Verwacht weer open om " + when(u, lg) + "." : " Duur onbekend.";
      } else if (lg === "fr") {
        out = (f ? "Du " + when(f, lg) + (u ? " au " + when(u, lg) : "") + ", la gare de " + S0 + " est fermée" : "La gare de " + S0 + " est fermée") + why(lg) + ". Les trains passent sans s’arrêter.";
        out += pb.length ? " Une navette circule " + pb.map(function (x) { return "entre " + x[0] + " et " + x[1]; }).join(" et ") + ", en correspondance avec chaque train." : " Pas de bus ; passez par une autre gare.";
        if (!f) out += u ? " Réouverture prévue à " + when(u, lg) + "." : " Durée inconnue.";
      } else {
        out = (f ? "Von " + when(f, lg) + (u ? " bis " + when(u, lg) : "") + " ist der Bahnhof " + S0 + " geschlossen" : "Der Bahnhof " + S0 + " ist geschlossen") + why(lg) + ". Die Züge fahren ohne Halt durch.";
        out += pb.length ? " Ein Pendelbus fährt " + pb.map(function (x) { return "zwischen " + x[0] + " und " + x[1]; }).join(" und ") + ", mit Anschluss an jeden Zug." : " Es fahren keine Busse; reisen Sie über einen anderen Bahnhof.";
        if (!f) out += u ? " Voraussichtlich wieder offen um " + when(u, lg) + "." : " Dauer unbekannt.";
      }
      return out;
    };
    return { nl: mk("nl"), fr: mk("fr"), de: mk("de") };
  }
  function gen(force) { setTimeout(prev, 0); var f = $("sbe"); if (f.classList.contains("bad") && !f.querySelector("button")) msg(""); if (DHS.man && !force) return; var x = null; try { x = text(); } catch (e) {} if (!x) { $("sbmn").value = $("sbmf").value = $("sbmd").value = ""; hint(); grow(); return; } $("sbmn").value = x.nl; $("sbmf").value = x.fr; $("sbmd").value = x.de || ""; DHS.man = false; hint(); grow(); }
  function grow() { ["sbmn", "sbmf", "sbmd"].forEach(function (k) { var t = $(k); if (!t || t.hidden) return; t.style.height = "auto"; t.style.height = Math.min(Math.max(t.scrollHeight + 2, 90), 320) + "px"; }); }

  /* ---------- gevolgen: hoeveel ritten er de komende 3 uur (of de eerste 3 uur) anders lopen ---------- */
  function prev() {
    var E = $("sbi"); if (!E || VW !== "wiz") return; var fr = F();
    if (!sel || sel === "operationeel" || sel === "informatie" || !NETOK || !N().disPreview || S === 0) { E.className = "sbi"; E.innerHTML = ""; return; }
    var x = read(); if (x.err && x.s < 3) { E.className = "sbi"; E.innerHTML = '<p class="sbnote">' + T("Kies eerst de plek, dan zie je hier wat het doet.", "Choisissez d’abord le lieu pour voir l’effet.") + '</p>'; return; }
    var r = N().disPreview({ type: sel, dis: x.dis, hsl: x.hsl || [], ln: x.ln, until: x.err ? 0 : x.until, from: x.err ? 0 : x.from, pb: x.pb, nopb: x.nopb || 0, at: DHS.w === "st" ? atsOk()[0] || "" : "", ats: DHS.w === "st" ? atsOk() : [], mode: mode(), dl: +DHS.dl || 10, vr: DHS.vr ? 1 : 0 }, x.from && !x.err ? { from: x.from, to: x.from + 3 * 36e5 } : null);
    if (r.err) { E.className = "sbi warn"; E.innerHTML = "<p>" + W("Voorbeeld mislukt: ", "Aperçu impossible : ") + esc(r.err) + "</p>"; return; }
    if (!r.ritten) { E.className = "sbi warn"; E.innerHTML = "<p>" + (x.from && !x.err ? T("In de eerste 3 uur verandert er geen rit.", "Aucun trajet ne change dans les 3 premières heures.") : T("De komende 3 uur verandert er geen rit.", "Aucun trajet ne change dans les 3 prochaines heures.")) + "</p>"; return; }
    var P = r.per || r, c = function (n, t) { return n ? '<div><b>' + n + "</b><span>" + (n === 1 ? t.replace(/^rijden/, "rijdt").replace("supprimés", "supprimé").replace("limités", "limité").replace("déviés", "dévié").replace("pendelbussen", "pendelbus").replace("navettes", "navette").replace("busritten", "busrit").replace("trajets", "trajet") : t) + "</span></div>" : ""; };
    E.className = "sbi ok";
    E.innerHTML = '<p class="sblbl">' + (x.from && !x.err ? T("De eerste 3 uur", "Les 3 premières heures") : T("De komende 3 uur", "Les 3 prochaines heures")) + '</p><div class="sbcnt">' + c(P.uit, W("rijden niet", "supprimés")) + c(P.kort, W("ingekort", "limités")) + c(P.om, W("rijden om", "déviés")) + c(P.vt, sel === "stationssluiting" || mode() === "ds" ? W("rijden door", "sans arrêt") : W("vertraagd", "en retard")) + c(r.bus, sel === "stationssluiting" ? W("pendelbussen", "navettes") : W("busritten", "trajets en bus")) + '</div>' + list(r, fr);
  }
  function list(r, fr) {
    if (!r.list || !r.list.length) return ""; var NN = N();
    return '<details class="sbrl"' + (window.SBRO ? " open" : "") + ' ontoggle="window.SBRO=this.open"><summary>' + W("Toon de ritten", "Voir les trajets") + '</summary><div>' + r.list.map(function (x) {
      var l = x.line; return '<div class="sbr"><span class="t">' + hm(x.t) + '</span><span class="hlb" style="background:' + esc(l.col || "#4d7cff") + '">' + esc(({ SPR: "S" }[l.cat] || NN.catTx(l.cat, fr)) + (x.nr || l.nr || "")) + '</span><span class="rt">' + esc(NN.name(NN.st(x.from), fr) + " → " + NN.name(NN.st(x.to), fr)) + '</span><span class="e">' + esc(fr ? x.fr : x.nl) + '</span></div>';
    }).join("") + (r.ritten > r.list.length ? '<div class="sbmore">+ ' + (r.ritten - r.list.length) + W(" meer", " autres") + '</div>' : '') + '</div></details>';
  }


  /* ---------- lijst: wat staat er live, wat is gepland ---------- */
  function namen(ids) { var fr = F(); return ids.map(function (id) { var s = N().st(id); return s ? N().name(s, fr) : "?"; }); }
  function titel(m) {
    var s = ST[m.type] || ST.storing, def = W(s.l, s.lf); if (!NETOK || m.type === "nacht") return def; if (m.type === "informatie") { var t = mtx(m); return t.length > 60 ? t.slice(0, 58).replace(/\s+\S*$/, "") + "…" : t || def; }
    var A = m.ats && m.ats.length ? m.ats : m.at ? [m.at] : [], NN = N(), fr = F(); if (A.length) return lst(namen(A), fr); if ((m.hsl || []).length) return m.hsl.map(function (n) { return NN.hslName(n, fr); }).join(", "); if ((m.dis || []).length) return m.dis.map(function (d) { return namen([d.a, d.b]).join(" – "); }).join(", ");
    if ((m.ln || []).length) return m.ln.map(function (id) { var l = NN.line(id); return l ? NN.lab(l, fr) : ""; }).filter(Boolean).join(", "); return m.type === "staking" ? W("Hele net", "Tout le réseau") : def;
  }
  function wanneer(m) { var now = Date.now(); if (m.rec) return W("bouwt af, normaal rond ", "reprise, normal vers ") + hm(m.norm); if (straks(m)) return dm(m.from) + W(" tot ", " à ") + (m.until && new Date(m.until).toDateString() === new Date(m.from).toDateString() ? hm(m.until) : m.until ? dm(m.until) : "?"); if (!m.until) return W("einde nog niet bekend", "fin pas encore connue"); var r = Math.round((m.until - now) / 6e4); return W("tot ", "jusqu’à ") + dm(m.until) + (r < 120 ? W(", nog " + r + " min", ", encore " + r + " min") : ""); }
  function rij(m, pl) {
    var s = ST[m.type] || ST.storing, r = (RSN[m.type] || []).filter(function (x) { return x[0] === m.r; })[0], b = function (op, nl, fr, c) { return '<button type="button"' + (c ? ' class="' + c + '"' : '') + ' data-op="' + op + '" data-id="' + esc(m.id) + '">' + T(nl, fr) + '</button>'; }, K = "";
    if (pl) K = b("wijzig", "Wijzigen", "Modifier") + b("start", "Nu al starten", "Commencer maintenant") + b("weg", "Annuleren", "Annuler");
    else if (m.rec) K = b("nu", "Meteen normaal", "Normal tout de suite");
    else if (m.type === "nacht") K = b("nu", "Weghalen", "Retirer");
    else K = (m.until ? b("p30", "+ 30 min", "+ 30 min") + b("p60", "+ 1 uur", "+ 1 h") : b("tijd", "Eindtijd zetten", "Fixer la fin")) + (m.type === "informatie" ? b("nu", "Weghalen", "Retirer") : m.type === "stationssluiting" ? b("nu", "Weer open", "Rouvrir", "g") : b("los", "Opgelost", "Résolu", "g")) + b("wijzig", "Wijzigen", "Modifier") + (m.type === "informatie" || m.type === "stationssluiting" ? "" : b("nu", "Meteen normaal", "Normal tout de suite", "stil"));
    return '<article class="sbmi" data-m="' + esc(m.id) + '" style="--c:' + (m.rec ? "#9fb0cf" : s.c) + '">' + bl(m.rec ? "#9fb0cf" : s.c) + '<div><h4>' + esc(titel(m)) + '</h4><p class="sbmw">' + esc([W(s.l, s.lf), wanneer(m)].join(", ")) + '</p><p class="sbmt notr">' + esc(mtx(m)) + '</p><div class="sbrw">' + K + '</div></div></article>';
  }
  function lijst(E) {
    var h = "", now = Date.now(), H = NETOK ? N().plans().filter(function (p) { return !p.raw && p.type !== "info" && +p.until > now && +p.from < now + 7 * 864e5; }).slice(0, 5) : [];
    h += '<h3>' + T("Nu live", "En ligne") + '</h3>' + (LST.act.map(function (m) { return rij(m); }).join("") || (LST.nb ? "" : note(T("Er staat niets live. Alles rijdt volgens de dienstregeling.", "Rien en ligne. Tout circule selon l’horaire."))));
    if (LST.nb) h += '<article class="sbmi" style="--c:#5b7cff">' + bl("#5b7cff") + '<div><h4>' + (LST.nb.ond ? T("Treindienst onderbroken", "Service interrompu") : T("Nachtonderbreking", "Interruption de nuit")) + '</h4><p class="sbmt notr">' + esc(mtx(LST.nb)) + '</p><p class="sbmw">' + T("Komt uit HS Net (Planning) en stop je daar.", "Vient du réseau CFH (Planification) et s’arrête là-bas.") + '</p></div></article>';
    if (LST.plan.length) h += '<h3>' + T("Gepland", "Prévu") + '</h3>' + LST.plan.map(function (m) { return rij(m, 1); }).join("");
    if (H.length) h += '<h3>' + T("Uit HS Net, deze week", "Du réseau CFH, cette semaine") + '</h3><div class="sbhn">' + H.map(function (p) { return '<p>' + bl((ST[p.type] || ST.werkzaamheden).c) + '<span>' + esc(mtx(p) || W("Werkzaamheden", "Travaux")) + '<small>' + esc(dm(p.from) + W(" tot ", " à ") + dm(p.until)) + '</small></span></p>'; }).join("") + '</div>';
    E.innerHTML = '<div class="sbls">' + h + '</div>';
    E.querySelectorAll("[data-op]").forEach(function (b) { b.onclick = function () {
      var m = LST.act.concat(LST.plan).filter(function (x) { return x.id === b.dataset.id; })[0], o = b.dataset.op; if (!m) return;
      if (o === "wijzig") wijzig(m); else if (o === "tijd") wijzig(m, 3); else if (o === "p30" || o === "p60") verleng(m, o === "p30" ? 30 : 60);
      else if (o === "los") actie({ op: "los", id: m.id, bv: m.t }, W("Opgelost. De vertraging neemt nu af.", "Résolu. Les retards diminuent."));
      else if (!arm(b, o + m.id)) return; else if (o === "start") actie({ op: "start", id: m.id, bv: m.t }, W("De melding staat nu live.", "L’avis est en ligne.")); else actie({ op: "los", id: m.id, bv: m.t, now: 1 }, o === "weg" ? W("De geplande melding is geannuleerd.", "L’avis prévu est annulé.") : W("De melding is weg.", "L’avis est retiré.")); }; });
  }
  var LW = { nieuw: ["Gepubliceerd", "Publié"], plan: ["Ingepland", "Planifié"], wijzig: ["Gewijzigd", "Modifié"], los: ["Opgelost", "Résolu"], weg: ["Geannuleerd voor het begon", "Annulé avant le début"], start: ["Eerder gestart", "Commencé plus tôt"], begon: ["Begonnen zoals gepland", "Commencé comme prévu"], herstel: ["Eindtijd bereikt, bouwt af", "Fin atteinte, reprise"], voorbij: ["Afgelopen", "Terminé"] },
    LV = { einde: ["einde", "fin"], begin: ["begin", "début"], soort: ["soort", "type"], reden: ["reden", "raison"], plek: ["plek", "lieu"], gevolg: ["gevolg", "effet"], tekst: ["tekst", "texte"] };
  function logboek() {
    var vz = { begon: 1, herstel: 1, voorbij: 1 }, D = "";
    $("sblog").innerHTML = '<h3 class="sbph">' + T("Logboek", "Journal") + '</h3>' + (LST.log.slice(0, 30).map(function (x) {
      var w = LW[x.w] || ["", ""], d = new Date(x.t), dag = d.toDateString(), kopje = dag !== D ? '<p class="sbld">' + esc(dag === new Date().toDateString() ? W("Vandaag", "Aujourd’hui") : d.toLocaleDateString(F() ? "fr-BE" : "nl-NL", { weekday: "long", day: "numeric", month: "long" })) + '</p>' : ""; D = dag;
      var t = x.w === "los" && x.now ? W("Meteen weggehaald", "Retiré tout de suite") : W(w[0], w[1]); if (x.w === "wijzig" && (x.v || []).length) t += ": " + x.v.map(function (k) { return k === "einde" && x.z ? W("einde ", "fin ") + (x.z0 ? dm(x.z0) + W(" wordt ", " devient ") : "") + dm(x.z) : LV[k] ? W(LV[k][0], LV[k][1]) : k; }).join(", "); if (x.stil) t += W(", zonder push", ", sans notification");
      return kopje + '<div class="sbll"><time>' + hm(x.t) + '</time><div><b>' + esc(t) + '</b><span>' + esc((vz[x.w] ? W("Vanzelf", "Automatique") : x.nm || W("Beheerder", "Administrateur")) + (x.s ? ": " + x.s : "")) + '</span></div></div>'; }).join("") || note(T("Nog niets gebeurd.", "Rien pour l’instant.")));
  }

  /* ---------- opslaan ---------- */
  function body(x) {
    var A = sel !== "informatie" && DHS.w === "st" ? atsOk() : [], at = A[0] || "", mo = mode();
    return { at: at, ats: A, type: sel, nl: $("sbmn").value.trim(), fr: $("sbmf").value.trim(), de: $("sbmd").value.trim(), dis: x.dis, hsl: x.hsl || [], ln: x.ln, until: x.until, r: DHS.r || "", mode: at || mo === "vt" ? mo : "", dl: mo === "vt" ? +DHS.dl || 10 : 0, vr: mo === "vt" && DHS.vr ? 1 : 0, from: x.from || 0, pb: x.pb || null, nopb: x.nopb || 0, au: DHS.man || sel === "informatie" ? 0 : 1, push: DHS.push ? 1 : 0 };
  }
  function publish() {
    var x = read(); if (x.err) { S = x.s; draw(); msg(esc(x.err), 1); return; } var b = body(x);
    var lang0 = [["nl", b.nl], ["fr", b.fr], ["de", b.de]].filter(function (a) { return a[1].length > 600; })[0];
    if (lang0) { LG = lang0[0]; lang(); msg(W("De tekst (" + LG.toUpperCase() + ") is te lang: " + lang0[1].length + " van 600 tekens.", "Le texte (" + LG.toUpperCase() + ") est trop long : " + lang0[1].length + " sur 600 caractères."), 1); return; }
    if (!b.nl && !b.fr) { S = sel === "informatie" ? 2 : S; draw(); msg(W("Schrijf eerst een bericht.", "Rédigez d’abord un message."), 1); return; }
    save(b, ID ? W("Opgeslagen. Borden en reisplanner volgen binnen een minuut.", "Enregistré. Écrans et planificateur suivent dans la minute.") : x.from ? W("Ingepland. De melding begint vanzelf.", "Planifié. L’avis commencera tout seul.") : W("Gepubliceerd. Borden en reisplanner volgen binnen een minuut.", "Publié. Écrans et planificateur suivent dans la minute."));
  }
  function busy(on) { document.querySelectorAll("#sb .sbft button, #sb .sbls button").forEach(function (b) { b.disabled = on || (b.id === "sbok" && !KAN); }); }
  function klaar(j, done) { try { HS.ls("hs_status3", j.status); } catch (e) {} if (window.dzStatus) dzStatus(j.status); DR = null; fill(null); S = 0; VW = "lst"; return laad().catch(function () {}).then(function () { busy(false); draw(); msg(esc(done), 2); if (NETOK && N().loadDis) N().loadDis(); }); }
  function fout(x, her) {
    busy(false); var e = x.j.error;
    if (e === "anders") { var s0 = ST[x.j.status && x.j.status.type] || ST.operationeel;
      msg("<b>" + W("Een collega heeft deze melding intussen gewijzigd", "Un collègue a modifié cet avis entre-temps") + "</b> (" + W(s0.l, s0.lf) + (x.j.bv ? ", " + hm(x.j.bv) : "") + '). <button type="button" class="sbq1" id="sbnwl">' + W("Die versie bekijken", "Voir cette version") + '</button> <button type="button" class="sbq1" id="sbtoch">' + W("Toch mijn versie opslaan", "Garder la mienne") + '</button>', 1);
      $("sbnwl").onclick = open; $("sbtoch").onclick = function () { her({ force: 1 }); }; return; }
    if (e === "weg") { msg("<b>" + W("Deze melding is intussen weg.", "Cet avis a disparu entre-temps.") + '</b> <button type="button" class="sbq1" id="sbnwl">' + W("Naar de lijst", "Vers la liste") + '</button>' + (VW === "wiz" ? ' <button type="button" class="sbq1" id="sbtoch">' + W("Als nieuwe melding publiceren", "Publier comme nouvel avis") + '</button>' : ''), 1); $("sbnwl").onclick = open; if ($("sbtoch")) $("sbtoch").onclick = function () { ID = ""; BV = null; her({ id: undefined, bv: undefined }); }; return; }
    msg(x.s === 401 ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.") : x.s === 403 ? W("Je functie mag geen meldingen zetten.", "Ta fonction ne permet pas de publier des avis.") : e === "vol" ? W("Er staan al 12 meldingen. Haal er eerst een weg.", "Il y a déjà 12 avis. Retirez-en un d’abord.") : e === "einde" ? W("Het einde moet na het begin liggen.", "La fin doit suivre le début.") : W("Opslaan mislukt. Probeer het nog eens.", "Échec de l’enregistrement. Réessaie."), 1);
  }
  function stuur(b, done) { msg(W("Opslaan voor iedereen…", "Enregistrement pour tous…")); busy(true); return api(b).then(function (x) { if (x.j.ok) return klaar(x.j, done); fout(x, function (o) { stuur(Object.assign({}, b, o), done); }); }).catch(function () { busy(false); msg(W("Geen verbinding met de Worker.", "Pas de connexion au Worker."), 1); }); }
  function save(b, done) { if (!KAN) { msg(W("De meldingen zijn nog niet geladen.", "Les avis ne sont pas encore chargés."), 1); return; } stuur(Object.assign({ op: "zet", id: ID || undefined, bv: ID ? BV : undefined }, b), done); }
  function actie(b, done) { stuur(b, done); }
  function allesNormaal(nu) { stuur({ type: "operationeel", nl: "", fr: "", now: nu ? 1 : 0, bv: LST.act[0] ? +LST.act[0].t || 0 : 0 }, nu ? W("Alles staat meteen weer op normaal.", "Tout est revenu à la normale.") : W("Opgelost. De vertraging neemt nu af.", "Résolu. Les retards diminuent.")); }
  /* verlengen met één tik: de automatische tekst krijgt de nieuwe tijd; in een eigen tekst alleen de oude eindtijd. Zonder pushmelding. */
  function verleng(m, min) {
    var o = DR, u = m.until + min * 6e4, b; fill(m); DHS.u = loc(new Date(u)); DHS.push = false;
    if (!DHS.man && NETOK && sel !== "informatie") gen(true);
    else { var a = hm(m.until), z = hm(u), zelfde = new Date(u).toDateString() === new Date(m.until).toDateString(); if (zelfde) [["sbmn", ":"], ["sbmf", "h"], ["sbmd", ":"], ["sbmf", ":"]].forEach(function (x) { $(x[0]).value = $(x[0]).value.split(a.replace(":", x[1])).join(z.replace(":", x[1])); }); }
    b = Object.assign({}, m, body({ dis: m.dis || [], hsl: m.hsl || [], ln: m.ln || [], until: u, from: 0, pb: m.pb || null, nopb: m.nopb || 0 }), { op: "zet", id: m.id, bv: m.t, until: u, mode: m.mode || "", dl: m.dl || 0, vr: m.vr || 0 }); ["t", "beg", "psh"].forEach(function (k) { delete b[k]; });
    DR = o; stuur(b, W("Verlengd tot ", "Prolongé jusqu’à ") + dm(u) + W(", zonder pushmelding.", ", sans notification."));
  }
  /* Nachtonderbreking: uit de lijntijden van HS Net (einde laatste rit tot eerste rit erna). Geen uitval of bussen;
     op het eindtijdstip (eerste trein) zet de Worker de status vanzelf terug op operationeel. */
  function night() {
    if (!NETOK || !N().netNight) { msg(W("HS Net is nog niet geladen.", "Le réseau CFH n’est pas encore chargé."), 1); return; }
    var g = N().netNight(Date.now()), nt = false;
    if (!g || g.to - g.from < 60 * 6e4) { var g2 = N().netNight(Date.now(), true); if (g2 && (!g || g2.to - g2.from > g.to - g.from)) { g = g2; nt = true; } }
    if (!g) { var z = new Date(); z.setHours(5, 0, 0, 0); if (z.getTime() <= Date.now() + 30 * 6e4) z.setDate(z.getDate() + 1); g = { from: Date.now(), to: z.getTime() }; }
    var hf = function (t) { var d = new Date(t); return d.getHours() + "h" + p2(d.getMinutes()); }, later = g.from > Date.now() + 6e4;
    var nl = later ? "Nachtonderbreking van " + hm(g.from) + " tot " + hm(g.to) + ": na de laatste trein rijden er geen treinen meer. De eerste trein rijdt weer rond " + hm(g.to) + "." : "Nachtonderbreking: er rijden nu geen treinen. De eerste trein rijdt weer rond " + hm(g.to) + ".",
      fr = later ? "Interruption de nuit de " + hf(g.from) + " à " + hf(g.to) + " : plus de trains après le dernier. Premier train vers " + hf(g.to) + "." : "Interruption de nuit : aucun train ne circule actuellement. Premier train vers " + hf(g.to) + ".";
    if (nt) { nl += " De nachttreinen rijden vannacht niet."; fr += " Les trains de nuit ne circulent pas cette nuit."; }
    var al = LST.act.concat(LST.plan).filter(function (m) { return m.type === "nacht"; })[0];
    stuur({ op: "zet", id: al ? al.id : undefined, type: "nacht", nl: nl, fr: fr, until: g.to, from: g.from, push: 0 }, W("Nachtonderbreking staat erin tot ", "Interruption de nuit jusqu’à ") + hm(g.to) + ".");
  }

  /* taalwissel: venster opnieuw tekenen zonder ingevulde gegevens te verliezen */
  function relang() { var d = $("sb"); if (!d) return; d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.setAttribute("aria-pressed", !!L[b.dataset.l]); }); if (!d.open || !$("sbst").innerHTML) return; keep(); draw(); }

  window.HSStoring = { open: open, relang: relang };
})();
