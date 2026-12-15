/* HS-Diensten – Abonnementen: uitgeven, aanpassen, koppellink maken, intrekken.
   Gegevens staan alleen in de Worker (KV). Per houder alleen een naam of bijnaam: geen geboortedatum, foto of e-mail.
   Nodig op de pagina: hs.js (T, esc), hs-abo.js (HSABO), $, L, TOK, unl en TRAIN_API. */
(function () {
  "use strict";
  var A = window.HSABO, LIST = [], CUR = null, LINK = "", ARM = {}, Q = "";
  var SITE = "https://mister-yoshi.github.io/hs_abonnement.html#k=";
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : nl; }
  function both(a, b) { return L.nl && L.fr ? a + " / " + b : L.nl ? a : b; }
  function p2(n) { return String(n).padStart(2, "0"); }
  function ymd(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
  function addM(v, m) { var d = new Date((v || ymd(new Date())) + "T12:00:00"); d.setMonth(d.getMonth() + m); d.setDate(d.getDate() - 1); return ymd(d); }
  function api(o) {
    o.token = TOK;
    return fetch(TRAIN_API + "?hsab=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }); });
  }
  function errTx(j) {
    var e = j && j.error;
    return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.") : e === "pid" ? W("Personeel ID: alleen letters, cijfers en -, max. 12 tekens.", "ID du personnel : lettres, chiffres et - seulement, 12 caractères max.") : e === "piddub" ? W("Dit Personeel ID hoort al bij een ander abonnement.", "Cet ID du personnel appartient déjà à un autre abonnement.") : e === "naam" ? W("Vul een naam in.", "Indique un nom.") : e === "prod" ? W("Kies minstens één abonnement.", "Choisis au moins un abonnement.")
      : e === "periode" ? W("De periode klopt niet: ‘tot’ moet na ‘van’ liggen.", "La période est incorrecte : la fin doit suivre le début.") : e === "nokv" ? W("De Worker mist de KV-koppeling HS_KV.", "Il manque la liaison KV HS_KV au Worker.")
      : e === "weg" ? W("Dit abonnement bestaat niet meer.", "Cet abonnement n’existe plus.") : W("Er ging iets mis. Is de Worker bijgewerkt?", "Une erreur s’est produite. Le Worker est-il à jour ?");
  }

  function shell() {
    if ($("ab")) return;
    var d = document.createElement("dialog");
    d.id = "ab"; d.className = "abx"; d.setAttribute("aria-labelledby", "abtt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="abtt">' + T("Abonnementen", "Abonnements") + '</h2><p>' + T("Persoonlijk, met een code die elke 30 seconden wisselt.", "Personnels, avec un code qui change toutes les 30 secondes.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div>' +
      '<button type="button" class="abclose" id="abx" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="abm"><aside class="abl"><div class="abtools"><input id="abq" type="search" placeholder="' + esc(both("Zoek naam of nummer", "Chercher un nom ou numéro")) + '" aria-label="Zoeken / Chercher"><button type="button" class="abnew" id="abnew">＋ ' + T("Nieuw", "Nouveau") + '</button></div><div id="abls" class="abls"></div></aside>' +
      '<section class="abe" id="abe"></section></div>';
    document.body.appendChild(d);
    $("abx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); }; });
    $("abnew").onclick = function () { CUR = { naam: "", prod: [], kl: 2, van: ymd(new Date()), tot: addM(ymd(new Date()), 12) }; LINK = ""; ARM = {}; list(); edit(); var n = $("abn"); if (n) n.focus(); };
    $("abq").oninput = function () { Q = this.value.trim().toLowerCase(); list(); };
  }
  function open() {
    if (!unl || !A) return;
    shell(); var d = $("ab"); relang(); if (!d.open) d.showModal();
    $("abls").innerHTML = '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>'; $("abe").innerHTML = "";
    api({ op: "list" }).then(function (j) {
      if (!j.ok) { $("abls").innerHTML = '<p class="abnote bad">' + esc(errTx(j)) + '</p>'; return; }
      LIST = j.list || []; if (CUR && CUR.nr) CUR = LIST.filter(function (x) { return x.nr === CUR.nr; })[0] || null;
      list(); edit();
    }).catch(function () { $("abls").innerHTML = '<p class="abnote bad">' + T("Geen verbinding met de Worker.", "Pas de connexion au Worker.") + '</p>'; });
  }
  function state(p) {
    var g = A.geldig(p, Date.now());
    if (p.in) return ["in", W("Ingetrokken", "Retiré")];
    if (!g.ok) return ["af", g.w === "nog" ? W("Nog niet geldig", "Pas encore valable") : W("Verlopen", "Expiré")];
    if (!p.gekoppeld) return ["wacht", W("Wacht op koppelen", "En attente de liaison")];
    return ["ok", W("Actief", "Actif")];
  }
  function chips(p, fr) { return A.ORDER.filter(function (k) { return (p.prod || []).indexOf(k) >= 0; }).map(function (k) { var x = A.PROD[k]; return '<span class="abchip" style="background:' + x.c + '">' + esc(fr ? x.fr : x.nl) + '</span>'; }).join(""); }
  function list() {
    var E = $("abls"), fr = F(), L0 = LIST.filter(function (p) { return !Q || p.naam.toLowerCase().indexOf(Q) >= 0 || p.nr.toLowerCase().indexOf(Q) >= 0 || (p.pid || "").toLowerCase().indexOf(Q) >= 0; });
    if (!LIST.length) { E.innerHTML = '<div class="abempty"><b>' + T("Nog geen abonnementen", "Pas encore d’abonnements") + '</b><p>' + T("Maak er een met ＋ Nieuw. De houder krijgt een koppellink voor de telefoon.", "Créez-en un avec ＋ Nouveau. Le titulaire reçoit un lien pour son téléphone.") + '</p></div>'; return; }
    E.innerHTML = L0.map(function (p) {
      var s = state(p), on = CUR && CUR.nr === p.nr;
      return '<button type="button" class="abrow' + (on ? " on" : "") + '" data-nr="' + esc(p.nr) + '" aria-pressed="' + on + '"><span class="abr1"><b>' + esc(p.naam) + '</b><span class="abst ' + s[0] + '">' + esc(s[1]) + '</span></span><span class="abr2">' + chips(p, fr) + '</span><span class="abr3 mono">' + esc(p.nr) + (p.pid ? ' · ID ' + esc(p.pid) : '') + ' · ' + esc(A.fdate(p.tot, fr)) + '</span></button>';
    }).join("") || '<p class="abnote">' + T("Niets gevonden.", "Aucun résultat.") + '</p>';
    E.querySelectorAll("[data-nr]").forEach(function (b) { b.onclick = function () { CUR = LIST.filter(function (x) { return x.nr === b.dataset.nr; })[0]; LINK = ""; ARM = {}; list(); edit(); }; });
  }
  function edit(msg, bad) {
    var E = $("abe"), fr = F(); if (!E) return;
    if (!CUR) { E.innerHTML = '<div class="abempty big"><b>' + T("Kies links een abonnement", "Choisissez un abonnement à gauche") + '</b><p>' + T("Of maak een nieuw abonnement aan.", "Ou créez-en un nouveau.") + '</p></div>'; return; }
    var p = CUR, nw = !p.nr, s = nw ? null : state(p);
    var h = '<div class="abeh"><h3>' + (nw ? T("Nieuw abonnement", "Nouvel abonnement") : esc(p.naam)) + '</h3>' + (nw ? "" : '<span class="mono abnr">' + esc(p.nr) + '</span><span class="abst ' + s[0] + '">' + esc(s[1]) + '</span>') + '</div>';
    h += '<label class="abf"><span>' + T("Naam op de pas", "Nom sur la carte") + '</span><input id="abn" maxlength="40" autocomplete="off" value="' + esc(p.naam) + '" placeholder="' + esc(W("Bijvoorbeeld Sam J.", "Par exemple Sam J.")) + '"><small>' + T("Alleen een naam of bijnaam. Geen geboortedatum, foto of e-mail.", "Seulement un nom ou surnom. Pas de date de naissance, de photo ni d’e-mail.") + '</small></label>';
    h += '<div class="abf"><span>' + T("Abonnementen", "Abonnements") + '</span><div class="abprod">' + A.ORDER.map(function (k) {
      var x = A.PROD[k], on = p.prod.indexOf(k) >= 0;
      return '<label class="abp' + (on ? " on" : "") + '" style="--c:' + x.c + '"><input type="checkbox" value="' + k + '"' + (on ? " checked" : "") + '><b>' + esc(fr ? x.fr : x.nl) + '</b><small>' + esc(fr ? x.sfr : x.snl) + '</small></label>';
    }).join("") + '</div><small id="abpw"></small></div>';
    h += '<label class="abf" id="abpidw"' + (p.prod.indexOf("pers") >= 0 ? "" : " hidden") + '><span>' + T("Personeel ID", "ID du personnel") + '</span><input id="abpid" class="mono" maxlength="12" autocomplete="off" autocapitalize="characters" value="' + esc(p.pid || "") + '" placeholder="' + esc(W("Bijvoorbeeld 40217", "Par exemple 40217")) + '"><small>' + T("Te kiezen in HS In dienst. Letters, cijfers en -.", "Sélectionnable dans CFH En service. Lettres, chiffres et -.") + '</small></label>';
    h += '<div class="abrow2"><div class="abf"><span>' + T("Klasse", "Classe") + '</span><div class="sbseg" id="abkl" role="radiogroup"><button type="button" role="radio" data-v="1" aria-checked="' + (p.kl === 1) + '">' + T("1e klas", "1re classe") + '</button><button type="button" role="radio" data-v="2" aria-checked="' + (p.kl !== 1) + '">' + T("2e klas", "2e classe") + '</button></div></div>' +
      '<div class="abf"><span>' + T("Geldig", "Valable") + '</span><div class="abdates"><input type="date" id="abv" value="' + esc(p.van) + '" aria-label="' + both("Van", "Du") + '"><span>–</span><input type="date" id="abt" value="' + esc(p.tot) + '" aria-label="' + both("Tot en met", "Au") + '"></div>' +
      '<div class="abq">' + [[1, "1 maand", "1 mois"], [3, "3 maanden", "3 mois"], [12, "1 jaar", "1 an"]].map(function (x) { return '<button type="button" data-m="' + x[0] + '">' + T(x[1], x[2]) + '</button>'; }).join("") + '</div></div></div>';
    if (LINK) h += '<div class="ablink"><b>' + T("Koppellink voor de houder", "Lien de liaison pour le titulaire") + '</b><p>' + T("Werkt één keer, 7 dagen lang. Stuur hem alleen naar de houder zelf.", "Fonctionne une fois, pendant 7 jours. Envoyez-le uniquement au titulaire.") + '</p><input readonly id="abli" value="' + esc(LINK) + '" aria-label="Koppellink"><button type="button" class="abme" id="abme">＋ ' + T("Voeg toe aan Mijn HS", "Ajouter à Mon CFH") + '</button><small class="abmen">' + T("Voor je eigen abonnement: het komt op dít toestel en de link is daarna gebruikt.", "Pour votre propre abonnement : il sera lié à cet appareil et le lien sera utilisé.") + '</small>' +
      '<div class="abla"><button type="button" id="abcp">' + T("Kopiëren", "Copier") + '</button>' + (navigator.share ? '<button type="button" id="absh">' + T("Delen", "Partager") + '</button>' : '') + '</div></div>';
    else if (!nw && !p.gekoppeld && !p.in) h += '<p class="abnote">' + T("Nog niet gekoppeld. Maak een koppellink en stuur die naar de houder.", "Pas encore lié. Créez un lien et envoyez-le au titulaire.") + '</p>';
    h += '<p class="abmsg' + (bad ? " bad" : "") + '" id="abm" role="status">' + (msg ? esc(msg) : "") + '</p>';
    h += '<div class="abacts"><div class="abside">' + (nw ? "" :
      '<button type="button" id="abk">' + (p.gekoppeld ? T("Nieuwe koppellink", "Nouveau lien") : T("Koppellink maken", "Créer un lien")) + '</button>' +
      '<button type="button" id="abi">' + (p.in ? T("Weer geldig maken", "Réactiver") : T("Intrekken", "Retirer")) + '</button>' +
      '<button type="button" id="abd" class="danger">' + T("Verwijderen", "Supprimer") + '</button>') + '</div>' +
      '<button type="button" class="abok" id="abok">' + (nw ? T("Aanmaken", "Créer") : T("Opslaan", "Enregistrer")) + '</button></div>';
    E.innerHTML = h;
    wire();
  }
  function read() {
    return { nr: CUR.nr || "", naam: $("abn").value.trim(), prod: [].map.call(document.querySelectorAll("#abe .abprod input:checked"), function (c) { return c.value; }), kl: CUR.kl === 1 ? 1 : 2, van: $("abv").value, tot: $("abt").value, pid: $("abpid") ? $("abpid").value.trim().toUpperCase() : "" };
  }
  function keep() { if (!$("abn")) return; var r = read(); CUR.naam = r.naam; CUR.pid = r.pid; CUR.prod = r.prod; CUR.van = r.van; CUR.tot = r.tot; }
  function warn() {
    var P = CUR.prod, top = P.indexOf("pers") >= 0 || P.indexOf("vrij") >= 0, w = "";
    if (top && P.some(function (k) { return k !== "pers" && k !== "vrij"; })) w = W("Met Personeel of HS 100% reist de houder altijd vrij; de andere zijn dan niet nodig.", "Avec Personnel ou CFH 100 %, le titulaire voyage toujours librement ; les autres sont inutiles.");
    else if ((P.indexOf("dalvrij") >= 0 && P.indexOf("dal40") >= 0) || (P.indexOf("wkvrij") >= 0 && P.indexOf("wk40") >= 0)) w = W("Vrij reizen gaat al voor op 40% korting in dezelfde uren.", "Le voyage libre l’emporte déjà sur 40 % aux mêmes heures.");
    $("abpw").textContent = w;
  }
  function arm(b, k, nl, fr) {
    if (ARM[k] && Date.now() - ARM[k] < 5000) { ARM[k] = 0; return true; }
    ARM[k] = Date.now(); var o = b.innerHTML; b.classList.add("arm"); b.innerHTML = T(nl, fr);
    setTimeout(function () { if (b.isConnected) { b.classList.remove("arm"); b.innerHTML = o; } ARM[k] = 0; }, 5000); return false;
  }
  function busy(on) { document.querySelectorAll("#abe button").forEach(function (b) { b.disabled = on; }); }
  function done(j, msg) {
    busy(false);
    if (!j.ok) { keep(); edit(errTx(j), 1); return; }
    if (j.pass) { var i = LIST.findIndex(function (x) { return x.nr === j.pass.nr; }); if (i >= 0) LIST[i] = j.pass; else LIST.push(j.pass); CUR = j.pass; }
    LINK = j.k ? SITE + j.k : LINK; LIST.sort(function (a, b) { return a.nr.localeCompare(b.nr); }); list(); edit(msg);
  }
  function wire() {
    var E = $("abe");
    $("abn").oninput = function () { CUR.naam = this.value; };
    E.querySelectorAll(".abprod input").forEach(function (c) { c.onchange = function () { c.parentNode.classList.toggle("on", c.checked); CUR.prod = read().prod; $("abpidw").hidden = CUR.prod.indexOf("pers") < 0; warn(); }; });
    E.querySelectorAll("#abkl [data-v]").forEach(function (b) { b.onclick = function () { CUR.kl = +b.dataset.v; E.querySelectorAll("#abkl [data-v]").forEach(function (x) { x.setAttribute("aria-checked", x === b); }); }; });
    E.querySelectorAll("[data-m]").forEach(function (b) { b.onclick = function () { var v = $("abv").value || ymd(new Date()); $("abt").value = addM(v, +b.dataset.m); CUR.tot = $("abt").value; }; });
    $("abv").onchange = function () { CUR.van = this.value; }; $("abt").onchange = function () { CUR.tot = this.value; };
    warn();
    $("abok").onclick = function () {
      var r = read(), m = $("abm");
      if (!r.naam) { m.className = "abmsg bad"; m.textContent = W("Vul een naam in.", "Indique un nom."); $("abn").focus(); return; }
      if (!r.prod.length) { m.className = "abmsg bad"; m.textContent = W("Kies minstens één abonnement.", "Choisis au moins un abonnement."); return; }
      if (!r.van || !r.tot || r.tot < r.van) { m.className = "abmsg bad"; m.textContent = W("De periode klopt niet: ‘tot’ moet na ‘van’ liggen.", "La période est incorrecte."); return; }
      if (r.pid && r.prod.indexOf("pers") >= 0 && !/^[A-Z0-9-]{1,12}$/.test(r.pid)) { m.className = "abmsg bad"; m.textContent = W("Personeel ID: alleen letters, cijfers en -, max. 12 tekens.", "ID du personnel : lettres, chiffres et - seulement, 12 caractères max."); $("abpid").focus(); return; }
      var nw = !CUR.nr; busy(true); m.className = "abmsg"; m.textContent = W("Opslaan…", "Enregistrement…");
      r.op = "save"; api(r).then(function (j) { done(j, nw ? W("Aangemaakt. Stuur de koppellink naar de houder.", "Créé. Envoyez le lien au titulaire.") : W("Opgeslagen. De pas van de houder past zich vanzelf aan.", "Enregistré. La carte du titulaire se met à jour.")); }).catch(function () { busy(false); m.className = "abmsg bad"; m.textContent = W("Geen verbinding met de Worker.", "Pas de connexion au Worker."); });
    };
    if (!CUR.nr) return;
    $("abk").onclick = function () {
      if (CUR.gekoppeld && !arm(this, "k", "Tik nogmaals: de oude telefoon stopt", "Touchez encore : l’ancien téléphone s’arrête")) return;
      keep(); busy(true); api({ op: "link", nr: CUR.nr }).then(function (j) { done(j, W("Nieuwe koppellink gemaakt.", "Nouveau lien créé.")); }).catch(function () { busy(false); });
    };
    $("abi").onclick = function () {
      keep(); busy(true); var to = !CUR.in;
      api({ op: "intrek", nr: CUR.nr, in: to }).then(function (j) { done(j, to ? W("Ingetrokken: de code wordt bij controle afgekeurd.", "Retiré : le code sera refusé au contrôle.") : W("Weer geldig.", "De nouveau valable.")); }).catch(function () { busy(false); });
    };
    $("abd").onclick = function () {
      if (!arm(this, "d", "Tik nogmaals om te verwijderen", "Touchez encore pour supprimer")) return;
      busy(true); var nr = CUR.nr;
      api({ op: "del", nr: nr }).then(function (j) { busy(false); if (!j.ok) return edit(errTx(j), 1); LIST = LIST.filter(function (x) { return x.nr !== nr; }); CUR = null; LINK = ""; list(); edit(); }).catch(function () { busy(false); });
    };
    if ($("abme")) $("abme").onclick = function () { var k = LINK.split("#k=")[1]; if (k) location.href = "hs_abonnement.html#k=" + k; };
    if ($("abcp")) $("abcp").onclick = function () { var i = $("abli"), b = this; i.select(); (navigator.clipboard ? navigator.clipboard.writeText(LINK) : Promise.reject()).catch(function () { try { document.execCommand("copy"); } catch (e) {} }).then(function () { b.innerHTML = T("Gekopieerd", "Copié"); }); };
    if ($("absh")) $("absh").onclick = function () { navigator.share({ title: W("Je HS-abonnement", "Votre abonnement CFH"), text: W("Open deze link op je telefoon om je HS-abonnement te koppelen.", "Ouvrez ce lien sur votre téléphone pour lier votre abonnement CFH."), url: LINK }).catch(function () {}); };
  }
  function relang() {
    var d = $("ab"); if (!d) return;
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.setAttribute("aria-pressed", !!L[b.dataset.l]); });
    if (d.open) { keep(); list(); edit(); }
  }
  window.HSAbo = { open: open, relang: relang };
})();
