/* HS-Diensten – Tegoed: rekeningen van reizigers opzoeken, opwaarderen, en aanvragen voor compensatie afhandelen.
   Het saldo staat op de Worker in een Durable Object (één per rekening); deze pagina stuurt alleen verzoeken met de Diensten-toegang.
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. Gebruikt de vormgeving van Abonnementen (klassen ab*). */
(function () {
  "use strict";
  var COMPS = [], REC = [], CUR = null, ACC = null, PICK = null, NME = false, Q = "", ARM = {}, BUSY = false, MSG = "", BAD = false, AMT = 2000;
  var WHY = { vt: ["Vertraging", "Retard"], ux: ["Trein viel uit", "Train supprimé"], st: ["Staking", "Grève"], an: ["Anders", "Autre"] };
  var KW = { tk: ["Kaartje", "Billet"], op: ["Opgewaardeerd", "Rechargé"], comp: ["Compensatie", "Compensation"], annul: ["Geannuleerd", "Annulé"], terug: ["Teruggezet", "Remboursé"] };
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : (window.HS && HS.isDE && HS.isDE() ? HS.de(nl) : nl); }
  function eur(c) { return "€ " + (c / 100).toFixed(2).replace(".", ","); }
  function when(t) { var d = new Date(t); return d.toLocaleDateString(F() ? "fr-BE" : "nl-NL", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString(F() ? "fr-BE" : "nl-NL", { hour: "2-digit", minute: "2-digit" }); }
  function api(o) {
    o.token = TOK;
    return fetch(TRAIN_API + "?rk=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json(); });
  }
  function errTx(j) {
    var e = j && j.error;
    return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.")
      : e === "onbekend" ? W("Deze rekening bestaat niet.", "Ce compte n’existe pas.")
      : e === "max" ? W("Dan komt het saldo boven € 150.", "Le solde dépasserait 150 €.")
      : e === "amt" ? W("Kies een bedrag tussen € 0,01 en € 150.", "Choisis un montant entre 0,01 € et 150 €.")
      : e === "why" ? W("Vul een reden in.", "Indique un motif.")
      : e === "al" ? W("Deze aanvraag is al afgehandeld.", "Cette demande est déjà traitée.")
      : e === "geennaam" ? W("Geen rekening met die naam gevonden.", "Aucun compte à ce nom.")
      : e === "kort" ? W("Typ minstens twee letters van de naam.", "Tape au moins deux lettres du nom.")
      : e === "nodo" ? W("Het tegoed staat nog niet aan in Cloudflare (koppeling TEGOED ontbreekt).", "Le crédit n’est pas encore actif dans Cloudflare (liaison TEGOED manquante).")
      : W("Er ging iets mis. Is de Worker bijgewerkt?", "Une erreur s’est produite. Le Worker est-il à jour ?");
  }
  function cents(v) { var x = String(v || "").trim().replace(",", "."); return /^\d{1,3}(\.\d{1,2})?$/.test(x) ? Math.round(+x * 100) : -1; }
  function arm(b, k, nl, fr) { if (ARM[k] && Date.now() - ARM[k] < 4000) { ARM[k] = 0; return true; } ARM[k] = Date.now(); var t = b.textContent; b.textContent = W(nl, fr); setTimeout(function () { if (b.isConnected) b.textContent = t; }, 4000); return false; }

  function shell() {
    if ($("rkd")) return;
    var st = document.createElement("style");
    st.textContent = "#rkd .rkch{display:flex;gap:6px;flex-wrap:wrap;align-items:center}#rkd .rkb2{font:inherit;font-size:13.5px;font-weight:600;color:#cfe0ff;background:rgba(77,124,255,.12);border:1px solid rgba(77,124,255,.4);border-radius:10px;padding:8px 12px;cursor:pointer}#rkd .rkb2.on{background:#2b4a85;color:#fff;border-color:#4d7cff}#rkd .rkb2:hover{border-color:#8fb0ff}#rkd .abf .abok{align-self:flex-start;margin-top:6px}#rkd .abf{margin-bottom:14px}";
    document.head.appendChild(st);
    var d = document.createElement("dialog");
    d.id = "rkd"; d.className = "abx"; d.setAttribute("aria-labelledby", "rktt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="rktt">' + T("Tegoed", "Crédit") + '</h2><p>' + T("Rekeningen van reizigers: opwaarderen en compensatie afhandelen.", "Comptes des voyageurs : recharger et traiter les compensations.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div>' +
      '<button type="button" class="abclose" id="rkdx" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="abm"><aside class="abl"><div class="abtools"><input id="rkq" type="search" placeholder="' + esc(W("Nummer of naam", "Numéro ou nom")) + '" aria-label="' + esc(W("Rekeningnummer of naam", "Numéro de compte ou nom")) + '"><button type="button" class="abnew" id="rkgo">' + T("Zoek", "Chercher") + '</button></div><div class="abls" id="rkls"></div></aside>' +
      '<section class="abe" id="rke"></section></div>';
    document.body.appendChild(d);
    $("rkdx").onclick = function () { d.close(); };
    $("rkgo").onclick = function () { find($("rkq").value); };
    $("rkq").onkeydown = function (e) { if (e.key === "Enter") find(this.value); };
  }
  function open(nr) {
    if (!unl) return;
    shell(); var d = $("rkd"); relang(); if (!d.open) d.showModal();
    $("rkls").innerHTML = '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    load(); if (nr) find(nr); else if (!ACC && !CUR) edit();
  }
  function load() {
    return Promise.all([api({ op: "comps" }), api({ op: "recent" })]).then(function (r) {
      if (!r[0].ok) { $("rkls").innerHTML = '<p class="abnote bad">' + esc(errTx(r[0])) + '</p>'; return; }
      COMPS = r[0].list || []; REC = (r[1] && r[1].list) || []; list();
    }).catch(function () { $("rkls").innerHTML = '<p class="abnote bad">' + T("Geen verbinding met de Worker.", "Pas de connexion au Worker.") + '</p>'; });
  }
  function find(v) {
    var q = String(v || "").trim(); PICK = null; NME = false;
    if (!q) { ACC = null; CUR = null; MSG = W("Typ een rekeningnummer of een naam, bijvoorbeeld HS-RK-0042.", "Tape un numéro de compte ou un nom, par exemple HS-RK-0042."); BAD = true; edit(); return; }
    MSG = ""; api({ op: "find", nr: q }).then(function (j) {
      if (!j.ok && j.error === "meer") { ACC = null; CUR = null; PICK = j.list || []; edit(); return; }
      if (!j.ok) { ACC = null; MSG = errTx(j); BAD = true; edit(); return; }
      $("rkq").value = j.nr; ACC = j; CUR = null; edit(); list();
    }).catch(function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion au Worker."); BAD = true; edit(); });
  }
  function list() {
    var E = $("rkls"); if (!E) return;
    var open_ = COMPS.filter(function (c) { return c.st === "open"; }), done = COMPS.filter(function (c) { return c.st !== "open"; }).slice(0, 10);
    var row = function (c) {
      var on = CUR && CUR.cid === c.cid, s = c.st === "open" ? ["Aanvraag", "Demande", "in"] : c.st === "ok" ? ["Toegekend", "Accordée", "ok"] : ["Afgewezen", "Refusée", "af"];
      return '<button type="button" class="abrow' + (on ? " on" : "") + '" data-cid="' + esc(c.cid) + '" aria-pressed="' + on + '"><span class="abr1"><b>' + esc(c.f + " → " + c.t) + '</b><span class="abst ' + s[2] + '">' + esc(F() ? s[1] : s[0]) + '</span></span><span class="abr2">' + (c.nm ? '<b>' + esc(c.nm) + '</b> · ' : '') + '<span class="mono">' + esc(c.nr) + '</span> · ' + esc((WHY[c.why] || WHY.an)[F() ? 1 : 0]) + ' · ' + eur(c.amt) + '</span></button>';
    };
    var h = '<p class="abnote" style="margin:6px 0">' + T("Compensatie aangevraagd", "Compensations demandées") + ' (' + open_.length + ')</p>' + (open_.length ? open_.map(row).join("") : '<p class="abnote">' + T("Geen open aanvragen.", "Aucune demande en attente.") + '</p>');
    if (done.length) h += '<p class="abnote" style="margin:12px 0 6px">' + T("Afgehandeld", "Traitées") + '</p>' + done.map(row).join("");
    if (REC.length) h += '<p class="abnote" style="margin:12px 0 6px">' + T("Laatste bewegingen", "Derniers mouvements") + '</p>' + REC.slice(0, 12).map(function (x) {
      var k = KW[x.k] || [x.k, x.k];
      return '<button type="button" class="abrow" data-nr="' + esc(x.nr) + '"><span class="abr1"><b>' + (x.nm ? esc(x.nm) + ' <span class="mono" style="font-weight:500;opacity:.7">' + esc(x.nr) + '</span>' : '<span class="mono">' + esc(x.nr) + '</span>') + '</b><span style="color:' + (x.a < 0 ? "#ff8a80" : "#7fe0a8") + ';font-weight:700">' + (x.a < 0 ? "−" : "+") + eur(Math.abs(x.a)) + '</span></span><span class="abr2">' + esc(W(k[0], k[1])) + ' · ' + esc(when(x.t)) + '</span></button>';
    }).join("");
    E.innerHTML = h;
    E.querySelectorAll("[data-cid]").forEach(function (b) { b.onclick = function () { CUR = COMPS.filter(function (c) { return c.cid === b.dataset.cid; })[0]; ACC = null; MSG = ""; list(); edit(); }; });
    E.querySelectorAll("[data-nr]").forEach(function (b) { b.onclick = function () { find(b.dataset.nr); }; });
  }
  function edit() {
    var E = $("rke"); if (!E) return;
    var note = MSG ? '<p class="abnote' + (BAD ? " bad" : "") + '" role="status">' + esc(MSG) + '</p>' : "";
    if (CUR) return comp(E, note);
    if (!ACC && PICK) { E.innerHTML = note + '<div class="abeh"><h3>' + T("Meerdere rekeningen gevonden", "Plusieurs comptes trouvés") + '</h3></div><div class="abls" style="padding:0">' + PICK.map(function (x) { return '<button type="button" class="abrow" data-pk="' + esc(x.nr) + '"><span class="abr1"><b>' + esc(x.nm) + '</b></span><span class="abr2 mono">' + esc(x.nr) + '</span></button>'; }).join("") + '</div>';
      E.querySelectorAll("[data-pk]").forEach(function (b) { b.onclick = function () { find(b.dataset.pk); }; }); return; }
    if (!ACC) { E.innerHTML = note + '<div class="abempty"><b>' + T("Zoek een rekening", "Cherche un compte") + '</b><p>' + T("Typ het rekeningnummer of de (bij)naam uit Mijn HS van de reiziger, of kies links een aanvraag.", "Tape le numéro de compte ou le (sur)nom affiché dans Mon CFH du voyageur, ou choisis une demande à gauche.") + '</p></div>'; return; }
    var a = ACC, h = '<div class="abeh"><h3>' + (a.nm ? esc(a.nm) + ' <span class="mono" style="font-size:.7em;font-weight:500;opacity:.75">' + esc(a.nr) + '</span>' : '<span class="mono">' + esc(a.nr) + '</span>') + '</h3><span class="abst ok">' + eur(a.bal) + '</span></div>' + note;
    h += NME ? '<div class="abf"><label class="abf"><span>' + T("Naam of bijnaam", "Nom ou surnom") + '</span><input id="rknm" maxlength="30" value="' + esc(a.nm || "") + '"></label><div class="rkch"><button type="button" class="abok" id="rknms">' + T("Opslaan", "Enregistrer") + '</button><button type="button" class="rkb2" id="rknmx">' + T("Annuleren", "Annuler") + '</button></div></div>'
      : '<p class="abnote" style="margin:-4px 0 12px">' + (a.nm ? "" : T("Nog geen naam. ", "Pas encore de nom. ")) + '<button type="button" class="rkb2" id="rknme" style="padding:4px 10px">' + (a.nm ? T("Naam wijzigen", "Modifier le nom") : T("Naam geven", "Ajouter un nom")) + '</button></p>';
    h += '<div class="abf"><p class="abnote" style="margin:0 0 6px">' + T("Opwaarderen", "Recharger") + '</p><div class="rkch">' + [1000, 2000, 5000].map(function (c) { return '<button type="button" class="rkb2' + (AMT === c ? " on" : "") + '" data-amt="' + c + '">+ ' + eur(c) + '</button>'; }).join("") +
      '<input id="rkam" inputmode="decimal" style="width:90px" aria-label="' + esc(W("Ander bedrag", "Autre montant")) + '" placeholder="' + esc(W("ander", "autre")) + '" value="' + ([1000, 2000, 5000].indexOf(AMT) < 0 ? esc((AMT / 100).toFixed(2).replace(".", ",")) : "") + '"></div>' +
      '<label class="abf" style="margin-top:8px"><span>' + T("Reden", "Motif") + '</span><input id="rkwy" maxlength="80" placeholder="' + esc(W("Contant betaald aan de balie", "Payé en espèces au guichet")) + '"></label>' +
      '<p class="abnote">' + T("Na opwaarderen: ", "Après recharge : ") + '<b id="rkna">' + eur(a.bal + AMT) + '</b> · ' + T("maximaal € 150", "maximum 150 €") + '</p>' +
      '<button type="button" class="abok" id="rkadd"' + (BUSY ? " disabled" : "") + '>' + T("Opwaarderen", "Recharger") + '</button></div>';
    var L0 = a.log || [];
    h += '<div class="uvth"><b>' + T("Afschrift", "Relevé") + '</b>' + (L0.length ? L0.slice(0, 30).map(function (x) {
      var k = KW[x.k] || [x.k, x.k];
      return '<div class="uvm hs" style="max-width:100%;display:flex;justify-content:space-between;gap:10px"><span>' + esc(W(k[0], k[1])) + (x.x ? ' · ' + esc(x.x) : '') + '<br><small>' + esc(when(x.t)) + '</small></span><b style="color:' + (x.a < 0 ? "#ff8a80" : "#7fe0a8") + '">' + (x.a < 0 ? "−" : "+") + eur(Math.abs(x.a)) + '</b></div>';
    }).join("") : '<p class="abnote">' + T("Nog geen bewegingen.", "Aucun mouvement.") + '</p>') + '</div>';
    E.innerHTML = h;
    E.querySelectorAll("[data-amt]").forEach(function (b) { b.onclick = function () { AMT = +b.dataset.amt; MSG = ""; edit(); }; });
    if ($("rknme")) $("rknme").onclick = function () { NME = true; MSG = ""; edit(); var i = $("rknm"); if (i) { i.focus(); i.select(); } };
    if ($("rknmx")) $("rknmx").onclick = function () { NME = false; edit(); };
    if ($("rknms")) $("rknms").onclick = function () { var b = this; b.disabled = true; api({ op: "naam", nr: ACC.nr, nm: $("rknm").value.trim() }).then(function (j) {
      if (!j.ok) { MSG = errTx(j); BAD = true; b.disabled = false; edit(); return; } ACC.nm = j.nm; NME = false; MSG = W("Naam opgeslagen.", "Nom enregistré."); BAD = false; edit(); load(); }).catch(function () { b.disabled = false; }); };
    $("rkam").oninput = function () { var c = cents(this.value); if (c > 0) { AMT = c; $("rkna").textContent = eur(ACC.bal + c); E.querySelectorAll("[data-amt]").forEach(function (x) { x.classList.remove("on"); }); } };
    $("rkadd").onclick = function () {
      var why = $("rkwy").value.trim(), b = this; if (!why) { MSG = W("Vul een reden in.", "Indique un motif."); BAD = true; edit(); return; }
      if (AMT <= 0 || AMT > 15000) { MSG = W("Kies een bedrag tussen € 0,01 en € 150.", "Choisis un montant entre 0,01 € et 150 €."); BAD = true; edit(); return; }
      BUSY = true; b.disabled = true; var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      api({ op: "add", nr: ACC.nr, amt: AMT, why: why, id: id }).then(function (j) {
        BUSY = false; if (!j.ok) { MSG = errTx(j); BAD = true; edit(); return; }
        MSG = W("Opgewaardeerd: ", "Rechargé : ") + eur(AMT) + W(". Nieuw saldo ", ". Nouveau solde ") + eur(j.bal) + "."; BAD = false; find(ACC.nr); load();
      }).catch(function () { BUSY = false; MSG = W("Geen verbinding met de Worker. Probeer het opnieuw; dubbel opwaarderen kan niet.", "Pas de connexion au Worker. Réessaie ; une double recharge est impossible."); BAD = true; edit(); });
    };
  }
  function comp(E, note) {
    var c = CUR, open_ = c.st === "open", half = Math.round(c.amt / 2);
    var h = '<div class="abeh"><h3>' + esc(c.f + " → " + c.t) + '</h3><span class="mono abnr">' + esc(c.cid) + '</span></div>' + note +
      '<dl class="uvdl"><div><dt>' + T("Rekening", "Compte") + '</dt><dd><button type="button" class="rkb2 mono" data-acc="' + esc(c.nr) + '">' + (c.nm ? esc(c.nm) + ' · ' : '') + esc(c.nr) + '</button></dd></div>' +
      '<div><dt>' + T("Kaartje", "Billet") + '</dt><dd class="mono">' + esc(c.tid) + '<small>' + esc(c.d) + ' · ' + eur(c.amt) + '</small></dd></div>' +
      '<div><dt>' + T("Reden", "Motif") + '</dt><dd>' + esc((WHY[c.why] || WHY.an)[F() ? 1 : 0]) + (c.txt ? '<small>' + esc(c.txt) + '</small>' : '') + '</dd></div>' +
      '<div><dt>' + T("Aangevraagd", "Demandée") + '</dt><dd>' + esc(when(c.t0)) + '</dd></div>' +
      (c.st === "ok" ? '<div><dt>' + T("Toegekend", "Accordée") + '</dt><dd><b>' + eur(c.amt2 || 0) + '</b><small>' + esc(when(c.t2)) + '</small></dd></div>' : '') +
      (c.st === "nee" ? '<div><dt>' + T("Afgewezen", "Refusée") + '</dt><dd>' + esc(c.why2 || "") + '<small>' + esc(when(c.t2)) + '</small></dd></div>' : '') + '</dl>';
    if (open_) h += '<div class="abf"><label class="abf"><span>' + T("Bedrag terug op het tegoed", "Montant remboursé sur le crédit") + '</span><input id="rkca" inputmode="decimal" value="' + esc((half / 100).toFixed(2).replace(".", ",")) + '"></label>' +
      '<p class="abnote">' + T("Voorstel: 50% van de prijs. Maximaal de prijs van het kaartje.", "Proposition : 50 % du prix. Au maximum le prix du billet.") + '</p>' +
      '<div class="uvbt"><button type="button" class="abok" id="rkok">' + T("Toekennen", "Accorder") + '</button></div>' +
      '<label class="abf" style="margin-top:12px"><span>' + T("Reden van afwijzen", "Motif du refus") + '</span><input id="rknw" maxlength="120" placeholder="' + esc(W("Vertraging minder dan 30 minuten", "Retard de moins de 30 minutes")) + '"></label>' +
      '<button type="button" class="rkb2" id="rkno">' + T("Afwijzen", "Refuser") + '</button></div>';
    E.innerHTML = h;
    E.querySelectorAll("[data-acc]").forEach(function (b) { b.onclick = function () { find(b.dataset.acc); }; });
    if (!open_) return;
    $("rkok").onclick = function () {
      var a = cents($("rkca").value), b = this; if (a <= 0 || a > c.amt) { MSG = W("Kies een bedrag tot de prijs van het kaartje (", "Choisis un montant jusqu’au prix du billet (") + eur(c.amt) + ").", BAD = true; edit(); return; }
      if (!arm(b, "ok" + c.cid, "Tik nogmaals: " + eur(a) + " toekennen", "Touche encore pour accorder " + eur(a))) return;
      b.disabled = true; api({ op: "compok", cid: c.cid, amt: a }).then(function (j) {
        if (!j.ok) { MSG = errTx(j); BAD = true; b.disabled = false; edit(); return; }
        MSG = W("Toegekend: ", "Accordée : ") + eur(a) + W(" staat op het tegoed van ", " crédité sur ") + c.nr + "."; BAD = false; CUR = j.c; load().then(edit);
      }).catch(function () { b.disabled = false; });
    };
    $("rkno").onclick = function () {
      var why = $("rknw").value.trim(), b = this; if (!why) { MSG = W("Vul een reden van afwijzen in; de reiziger ziet die.", "Indique le motif du refus ; le voyageur le verra."); BAD = true; edit(); return; }
      if (!arm(b, "no" + c.cid, "Tik nogmaals om af te wijzen", "Touche encore pour refuser")) return;
      b.disabled = true; api({ op: "compno", cid: c.cid, why: why }).then(function (j) {
        if (!j.ok) { MSG = errTx(j); BAD = true; b.disabled = false; edit(); return; }
        MSG = W("Afgewezen.", "Refusée."); BAD = false; CUR = j.c; load().then(edit);
      }).catch(function () { b.disabled = false; });
    };
  }
  function relang() {
    var d = $("rkd"); if (!d) return;
    if (d.open) { list(); edit(); }
  }
  window.HSTegoed = { open: open, relang: relang };
})();
