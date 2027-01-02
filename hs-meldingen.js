/* HS-Diensten – Meldingen van reizigers (overlast en problemen): oppakken, antwoorden, oplossen.
   De melder heeft geen account: hij volgt zijn melding op hs_melden.html. Nieuwe meldingen komen ook in Discord (kanaal en privé).
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. Gebruikt de vormgeving van Abonnementen/UvB (ab*, uv*). */
(function () {
  "use strict";
  var LIST = [], CUR = null, Q = "", FLT = "act", ARM = {}, WANT = "";
  var CAT = { overlast: ["🔊", "Overlast", "Nuisances"], agressie: ["🚨", "Agressie of onveilig", "Agression ou danger"], vies: ["🧻", "Vies of kapot in de trein", "Sale ou en panne à bord"], station: ["🏚️", "Probleem op het station", "Problème en gare"], info: ["📢", "Reisinformatie klopt niet", "Info voyageurs erronée"], anders: ["💬", "Anders", "Autre"] };
  var STX = { open: ["Nieuw", "Nouveau", "in"], opgepakt: ["Opgepakt", "Pris en charge", "wacht"], opgelost: ["Opgelost", "Résolu", "ok"] };
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : nl; }
  function both(a, b) { return L.nl && L.fr ? a + " / " + b : L.nl ? a : b; }
  function when(t) { var d = new Date(t); return d.toLocaleDateString(F() ? "fr-BE" : "nl-NL", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString(F() ? "fr-BE" : "nl-NL", { hour: "2-digit", minute: "2-digit" }); }
  function api(o) { o.token = TOK; return fetch(TRAIN_API + "?hsmld=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json(); }); }
  function errTx(j) { var e = j && j.error; return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.") : e === "pid" ? W("Vul je Personeel ID in (of meld je in dienst).", "Indique ton ID du personnel (ou prends ton service).") : e === "weg" ? W("Deze melding bestaat niet meer.", "Ce signalement n’existe plus.") : W("Er ging iets mis. Is de Worker bijgewerkt?", "Une erreur s’est produite. Le Worker est-il à jour ?"); }
  function me() { try { var d = JSON.parse(localStorage.getItem("hsdienst") || "null"); return d && d.S && d.S.nr ? String(d.S.nr).toUpperCase() : ""; } catch (e) { return ""; } }
  function cat(k) { var c = CAT[k] || CAT.anders; return c[0] + " " + (F() ? c[2] : c[1]); }
  function waar(w) { return w.t === "tr" ? W("Trein ", "Train ") + w.tr + (w.wg ? W(", rijtuig ", ", voiture ") + w.wg : "") + (w.st ? W(", bij ", ", près de ") + w.st : "") : W("Station ", "Gare ") + w.st; }
  function arm(b, k, nl, fr) { if (ARM[k] && Date.now() - ARM[k] < 4000) { ARM[k] = 0; return true; } ARM[k] = Date.now(); var t = b.textContent; b.textContent = W(nl, fr); setTimeout(function () { if (b.isConnected) b.textContent = t; }, 4000); return false; }
  function shell() {
    if ($("md")) return;
    var d = document.createElement("dialog"); d.id = "md"; d.className = "abx uvx"; d.setAttribute("aria-labelledby", "mdtt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="mdtt">' + T("Meldingen", "Signalements") + '</h2><p>' + T("Overlast en problemen gemeld door reizigers.", "Nuisances et problèmes signalés par les voyageurs.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div>' +
      '<button type="button" class="abclose" id="mdx" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="abm"><aside class="abl"><div class="abtools"><input id="mdq" type="search" placeholder="' + esc(both("Zoek trein, station of nummer", "Chercher train, gare ou numéro")) + '" aria-label="Zoeken / Chercher"><button type="button" class="abnew" id="mdr" aria-label="' + esc(both("Vernieuwen", "Actualiser")) + '">↻</button></div>' +
      '<div class="sbseg mdf" id="mdf" role="radiogroup" style="padding:0 14px 10px"><button type="button" role="radio" data-v="act">' + T("Te doen", "À traiter") + '</button><button type="button" role="radio" data-v="all">' + T("Alles", "Tout") + '</button></div><div class="abls" id="mdls"></div></aside>' +
      '<section class="abe" id="mde"></section></div>';
    document.body.appendChild(d);
    $("mdx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); }; });
    $("mdq").oninput = function () { Q = this.value.trim().toLowerCase(); list(); };
    $("mdr").onclick = load;
    d.querySelectorAll("#mdf [data-v]").forEach(function (b) { b.onclick = function () { FLT = b.dataset.v; list(); }; });
  }
  function open(nr) { if (!unl) return; if (typeof nr === "string" && /^HS-MLD-\d{4,6}$/.test(nr)) WANT = nr; shell(); var d = $("md"); relang(); if (!d.open) d.showModal(); $("mdls").innerHTML = '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>'; load(); }
  function load() {
    return api(window.mldHint ? mldHint({ op: "list" }) : { op: "list" }).then(function (j) {
      if (!j.ok) { $("mdls").innerHTML = '<p class="abnote bad">' + esc(errTx(j)) + '</p>'; return; }
      LIST = j.list || []; if (WANT) { CUR = LIST.filter(function (x) { return x.nr === WANT; })[0] || null; if (CUR && CUR.st === "opgelost") FLT = "all"; WANT = ""; } else if (CUR) CUR = LIST.filter(function (x) { return x.nr === CUR.nr; })[0] || null; list(); edit();
    }).catch(function () { $("mdls").innerHTML = '<p class="abnote bad">' + T("Geen verbinding met de Worker.", "Pas de connexion au Worker.") + '</p>'; });
  }
  function list() {
    var E = $("mdls"), fr = F(); if (!E) return;
    document.querySelectorAll("#mdf [data-v]").forEach(function (b) { b.setAttribute("aria-checked", b.dataset.v === FLT); });
    var L0 = LIST.filter(function (m) { return (FLT === "all" || m.st !== "opgelost") && (!Q || (m.nr + " " + m.x + " " + (m.waar.tr || "") + " " + (m.waar.st || "")).toLowerCase().indexOf(Q) >= 0); });
    var rk = function (m) { return (m.st === "open" ? 0 : m.st === "opgepakt" ? 1 : 2) * 10 + (m.cat === "agressie" ? 0 : 1); };
    L0.sort(function (a, b) { return rk(a) - rk(b) || b.t - a.t; });
    E.innerHTML = L0.map(function (m) { var s = STX[m.st] || STX.open, on = CUR && CUR.nr === m.nr;
      return '<button type="button" class="abrow' + (on ? " on" : "") + '" data-nr="' + esc(m.nr) + '" aria-pressed="' + on + '"><span class="abr1"><b>' + esc(cat(m.cat)) + '</b><span class="abst ' + s[2] + '">' + esc(fr ? s[1] : s[0]) + '</span></span><span class="abr2 uvr2">' + esc(waar(m.waar)) + '</span><span class="abr3 mono">' + esc(m.nr) + ' · ' + esc(when(m.t)) + (m.pid ? ' · ' + esc(m.pid) : '') + '</span></button>';
    }).join("") || '<div class="abempty"><b>' + (FLT === "act" ? T("Niets te doen", "Rien à traiter") : T("Nog geen meldingen", "Pas encore de signalements")) + '</b><p>' + T("Nieuwe meldingen van reizigers (via de tegel Melden op de startpagina) verschijnen hier.", "Les nouveaux signalements des voyageurs (tuile Signaler de l’accueil) apparaissent ici.") + '</p></div>';
    E.querySelectorAll("[data-nr]").forEach(function (b) { b.onclick = function () { CUR = LIST.filter(function (x) { return x.nr === b.dataset.nr; })[0]; ARM = {}; list(); edit(); }; });
  }
  function edit(msg, bad) {
    var E = $("mde"); if (!E) return;
    if (!CUR) { E.innerHTML = '<div class="abempty"><b>' + T("Kies een melding", "Choisis un signalement") + '</b><p>' + T("Nieuwe meldingen en agressie staan bovenaan.", "Les nouveaux signalements et les agressions sont en haut.") + '</p></div>'; return; }
    var m = CUR, s = STX[m.st] || STX.open, fr = F(), pid = me();
    var h = '<div class="abeh"><h3>' + esc(cat(m.cat)) + '</h3><span class="mono abnr">' + esc(m.nr) + '</span><span class="abst ' + s[2] + '">' + esc(fr ? s[1] : s[0]) + '</span></div>';
    h += '<dl class="uvdl"><div><dt>' + T("Waar", "Où") + '</dt><dd>' + esc(waar(m.waar)) + '</dd></div><div><dt>' + T("Gemeld", "Signalé") + '</dt><dd>' + esc(when(m.t)) + '</dd></div><div><dt>' + T("Opgepakt door", "Pris en charge par") + '</dt><dd class="mono">' + esc(m.pid || "–") + '</dd></div></dl>';
    h += '<div class="mdx">' + esc(m.x) + '</div>';
    if (window.HSDsb) h += m.dsb ? '<p class="abnote" style="padding-left:0">' + T("Doorgestuurd naar de DSB-HS", "Transmis à la SSF-CFH") + ' · <span class="mono">' + esc(m.dsb) + '</span></p>' : m.st !== "opgelost" && m.cat !== "info" ? '<div><button type="button" id="mddsb">' + T("Doorsturen naar de DSB-HS", "Transmettre à la SSF-CFH") + '</button></div>' : "";
    h += '<div class="uvth"><b>' + T("Berichten", "Messages") + '</b>' + ((m.msg || []).length ? m.msg.map(function (x) {
      var t = x.w === "r" ? W("Melder", "Voyageur") : (fr ? "Personnel" : "Personeel") + (x.pid ? " " + x.pid : "") + (x.a ? " · " + (STX[x.a] ? STX[x.a][fr ? 1 : 0] : x.a).toLowerCase() : "");
      return '<div class="uvm ' + (x.w === "r" ? "r" : "p") + '"><span>' + esc(t) + ' · ' + esc(when(x.t)) + '</span>' + (x.x ? '<p>' + esc(x.x) + '</p>' : '') + '</div>';
    }).join("") : '<p class="abnote">' + T("Nog geen berichten. Wat je hier schrijft, ziet de melder op zijn toestel.", "Pas encore de messages. Ce que tu écris ici, le voyageur le voit sur son appareil.") + '</p>') + '</div>';
    h += '<label class="abf"><span>' + T("Bericht aan de melder", "Message au voyageur") + '</span><textarea id="mdtx" rows="2" maxlength="1000"></textarea></label>';
    if (!pid) h += '<label class="abf"><span>' + T("Jouw Personeel ID", "Ton ID du personnel") + '</span><input id="mdpid" class="mono" maxlength="12" autocapitalize="characters"><small>' + T("Niet in dienst gemeld: vul het zelf in.", "Pas en service : saisis-le toi-même.") + '</small></label>';
    h += '<p class="abmsg' + (bad ? " bad" : "") + '" id="mdm" role="status">' + (msg ? esc(msg) : "") + '</p>';
    h += '<div class="abacts"><div class="abside"><button type="button" id="mdd" class="danger">' + T("Verwijderen", "Supprimer") + '</button></div><div class="uvbt">' +
      (m.st === "opgelost" ? '<button type="button" id="mdo">' + T("Heropenen", "Rouvrir") + '</button>' : (m.st === "open" ? '<button type="button" class="abok" id="mdp">' + T("Oppakken", "Prendre en charge") + '</button>' : '') + '<button type="button"' + (m.st === "opgepakt" ? ' class="abok"' : '') + ' id="mdl">' + T("Opgelost", "Résolu") + '</button>') +
      '<button type="button" id="mds">' + T("Bericht sturen", "Envoyer") + '</button></div></div>';
    E.innerHTML = h; wire();
  }
  function wire() {
    var m = CUR, busy = function (on) { document.querySelectorAll("#mde button").forEach(function (b) { b.disabled = on; }); };
    var tx = function () { return ($("mdtx") && $("mdtx").value.trim()) || ""; }, pid = function () { return me() || ($("mdpid") && $("mdpid").value.trim().toUpperCase()) || ""; };
    var done = function (j, t) { busy(false); if (!j.ok) return edit(errTx(j), 1); CUR = j.mld; LIST = LIST.map(function (x) { return x.nr === CUR.nr ? CUR : x; }); list(); edit(t); };
    var go = function (o, t) { o.nr = m.nr; o.pid = pid(); o.x = tx(); busy(true); api(o).then(function (j) { done(j, t); }).catch(function () { busy(false); }); };
    if ($("mddsb")) $("mddsb").onclick = function () { HSDsb.door(m.nr, function (nr) { m.dsb = nr; if (CUR === m) edit(W("Doorgestuurd naar de DSB-HS.", "Transmis à la SSF-CFH.")); }); };
    if ($("mdp")) $("mdp").onclick = function () { if (!pid()) { edit(errTx({ error: "pid" }), 1); return; } go({ op: "pak" }, W("Opgepakt. De melder ziet dat iemand ermee bezig is.", "Pris en charge. Le voyageur voit que quelqu’un s’en occupe.")); };
    if ($("mdl")) $("mdl").onclick = function () { go({ op: "st", st: "opgelost" }, W("Opgelost.", "Résolu.")); };
    if ($("mdo")) $("mdo").onclick = function () { go({ op: "st", st: m.pid ? "opgepakt" : "open" }, W("Weer open.", "Rouvert.")); };
    $("mds").onclick = function () { if (!tx()) { var e = $("mdm"); e.className = "abmsg bad"; e.textContent = W("Typ eerst een bericht.", "Écris d’abord un message."); $("mdtx").focus(); return; } go({ op: "msg" }, W("Verstuurd. De melder ziet het op zijn toestel.", "Envoyé. Le voyageur le voit sur son appareil.")); };
    $("mdd").onclick = function () { if (!arm(this, "d", "Tik nogmaals om te verwijderen", "Touchez encore pour supprimer")) return; busy(true); var nr = m.nr; api({ op: "del", nr: nr }).then(function (j) { busy(false); if (!j.ok) return edit(errTx(j), 1); LIST = LIST.filter(function (x) { return x.nr !== nr; }); CUR = null; list(); edit(); }).catch(function () { busy(false); }); };
  }
  function relang() { var d = $("md"); if (!d) return; d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.setAttribute("aria-pressed", !!L[b.dataset.l]); }); if (d.open) { list(); edit(); } }
  window.HSMeld = { open: open, relang: relang };
})();
