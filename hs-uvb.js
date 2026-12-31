/* HS-Diensten – UvB (Uitstel van Betaling): schrijven, berichten van reizigers lezen en afhandelen.
   Reiziger: naam en eerste letter van de achternaam, of zijn HS-abonnement. Geen adres, geboortedatum of e-mail.
   Bedrag = ritprijs + toeslag (50 euro, 70 euro bij een tweede UvB binnen een jaar; dat bepaalt de Worker).
   Nodig op de pagina: hs.js (T, esc, HS.logo), hs-net.js (HS.net), hs-qr.js (HSQR), $, L, TOK, unl en TRAIN_API.
   Gebruikt de vormgeving van Abonnementen (klassen ab*). */
(function () {
  "use strict";
  var LIST = [], CUR = null, NEW = null, K = "", ARM = {}, Q = "", ABL = null, HSOK = false, PRE = null;
  var SITE = "https://mister-yoshi.github.io/hs_abonnement.html#u=";
  var RED = { geen: ["Geen geldig vervoerbewijs", "Pas de titre de transport valable"], kl: ["Reist in de verkeerde klasse", "Voyage dans la mauvaise classe"],
    dal: ["Abonnement geldt nu niet (dal of weekend)", "Abonnement non valable maintenant (heures creuses ou week-end)"], "in": ["Abonnement ingetrokken of verlopen", "Abonnement retiré ou expiré"], anders: ["Anders", "Autre"] };
  var STX = { open: ["Open", "Ouvert", "wacht"], gemeld: ["Reactie", "Réponse", "in"], betaald: ["Betaald", "Payé", "ok"], kwijt: ["Kwijtgescholden", "Annulé", "af"] };
  var ATX = { betaald: ["Reiziger: ik heb betaald", "Voyageur : j’ai payé"], bezwaar: ["Reiziger: bezwaar", "Voyageur : contestation"], vraag: ["Reiziger: vraag", "Voyageur : question"] };
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : nl; }
  function both(a, b) { return L.nl && L.fr ? a + " / " + b : L.nl ? a : b; }
  function eur(c) { return "€ " + (c / 100).toFixed(2).replace(".", ","); }
  function when(t) { var d = new Date(t); return d.toLocaleDateString(F() ? "fr-BE" : "nl-NL", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString(F() ? "fr-BE" : "nl-NL", { hour: "2-digit", minute: "2-digit" }); }
  function fdate(v) { return v ? new Date(v + "T12:00:00").toLocaleDateString(F() ? "fr-BE" : "nl-NL", { day: "numeric", month: "long" }) : ""; }
  function api(o, w) {
    o.token = TOK;
    return fetch(TRAIN_API + "?" + (w || "hsuvb") + "=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }); });
  }
  function errTx(j) {
    var e = j && j.error;
    return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.") : e === "naam" ? W("Vul de naam van de reiziger in.", "Indique le nom du voyageur.")
      : e === "red" ? W("Kies een reden (bij ‘Anders’ met toelichting).", "Choisis un motif (avec précision pour « Autre »).") : e === "rit" ? W("Vul van en naar in.", "Indique le départ et l’arrivée.")
      : e === "pid" ? W("Vul je Personeel ID in.", "Indique ton ID du personnel.") : e === "rp" ? W("De ritprijs klopt niet.", "Le prix du trajet est incorrect.")
      : e === "ab" ? W("Dat abonnement bestaat niet meer.", "Cet abonnement n’existe plus.") : e === "weg" ? W("Deze UvB bestaat niet meer.", "Ce report n’existe plus.")
      : W("Er ging iets mis. Is de Worker bijgewerkt?", "Une erreur s’est produite. Le Worker est-il à jour ?");
  }
  function me() { try { var d = JSON.parse(localStorage.getItem("hsdienst") || "null"); return d && d.S && d.S.nr ? { pid: String(d.S.nr).toUpperCase(), nm: d.S.nm || "", tr: d.S.on && d.S.log && d.S.log.length ? (d.S.log[d.S.log.length - 1].s || "").split(" → ")[0] : "", at: d.S.s0 || "" } : null; } catch (e) { return null; } }
  function arm(b, k, nl, fr) { if (ARM[k] && Date.now() - ARM[k] < 4000) { ARM[k] = 0; return true; } ARM[k] = Date.now(); var t = b.textContent; b.textContent = W(nl, fr); setTimeout(function () { if (b.isConnected) b.textContent = t; }, 4000); return false; }

  function shell() {
    if ($("uv")) return;
    var d = document.createElement("dialog");
    d.id = "uv"; d.className = "abx uvx"; d.setAttribute("aria-labelledby", "uvtt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="uvtt">' + T("UvB’s", "Reports de paiement") + '</h2><p>' + T("Uitstel van Betaling: ritprijs plus toeslag, binnen 14 dagen.", "Report de paiement : prix du trajet plus supplément, sous 14 jours.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div>' +
      '<button type="button" class="abclose" id="uvx" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="abm"><aside class="abl"><div class="abtools"><input id="uvq" type="search" placeholder="' + esc(both("Zoek naam of nummer", "Chercher un nom ou numéro")) + '" aria-label="Zoeken / Chercher"><button type="button" class="abnew" id="uvnew">＋ ' + T("UvB", "Report") + '</button></div><div class="abls" id="uvls"></div></aside>' +
      '<section class="abe" id="uve"></section></div>';
    document.body.appendChild(d);
    $("uvx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); }; });
    $("uvnew").onclick = function () { startNew({}); };
    $("uvq").oninput = function () { Q = this.value.trim().toLowerCase(); list(); };
  }
  function netReady() { if (window.HS && HS.net) return Promise.resolve(); return new Promise(function (ok, bad) { var x = document.querySelector('script[src^="hs-net.js"]'); if (x) { x.addEventListener("load", ok); x.addEventListener("error", bad); return; } var s = document.createElement("script"); s.src = "hs-net.js?v=20261231a"; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }
  function startNew(p) {
    var m = me() || {};
    NEW = { wie: p.ab ? "ab" : "naam", naam: "", ab: p.ab || "", van: p.van || m.at || "", naar: p.naar || "", tr: p.tr || m.tr || "", kl: p.kl === 1 ? 1 : 2, red: p.red || "geen", rx: "", rp: "", rpa: "", pid: m.pid || "", pnm: m.nm || "", ts: 5000, herh: false };
    CUR = null; K = ""; ARM = {}; list(); edit(); herh();
  }
  function open(pre) {
    if (!unl) return;
    shell(); var d = $("uv"); relang(); if (!d.open) d.showModal();
    var nb = $("uvnew"); if (nb) nb.hidden = !(!window.PERM || PERM.adm || (PERM.can || []).indexOf("uvbw") >= 0); // alleen bekijken (uvbz): geen ＋ UvB
    netReady().then(function () { if (!HS.net || HSOK) return; return HS.net.load().then(function () { HSOK = true; var o = []; HS.net.get().st.forEach(function (s) { o.push(s.n); if (s.nf && s.nf !== s.n) o.push(s.nf); }); var dl = $("uvstl"); if (!dl) { dl = document.createElement("datalist"); dl.id = "uvstl"; document.body.appendChild(dl); } dl.innerHTML = o.map(function (x) { return '<option value="' + esc(x) + '">'; }).join(""); if (NEW) price(); }); }).catch(function () {});
    if (!ABL) api({ op: "list" }, "hsab").then(function (j) { if (j.ok) { ABL = j.list || []; if (NEW) edit(); } }).catch(function () {});
    $("uvls").innerHTML = '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    if (pre) startNew(pre); else if (!NEW) $("uve").innerHTML = "";
    load();
  }
  function load() {
    return api({ op: "list" }).then(function (j) {
      if (!j.ok) { $("uvls").innerHTML = '<p class="abnote bad">' + esc(errTx(j)) + '</p>'; return; }
      LIST = j.list || []; if (CUR) CUR = LIST.filter(function (x) { return x.nr === CUR.nr; })[0] || null;
      list(); if (!NEW) edit();
    }).catch(function () { $("uvls").innerHTML = '<p class="abnote bad">' + T("Geen verbinding met de Worker.", "Pas de connexion au Worker.") + '</p>'; });
  }
  function list() {
    var E = $("uvls"), fr = F(); if (!E) return;
    if (!LIST.length) { E.innerHTML = '<div class="abempty"><b>' + T("Nog geen UvB’s", "Pas encore de reports") + '</b><p>' + T("Schrijf er een met ＋ UvB, of vanuit Scan bij een afgekeurd kaartje.", "Créez-en un avec ＋ Report, ou depuis Scan quand un billet est refusé.") + '</p></div>'; return; }
    var L0 = LIST.filter(function (p) { return !Q || p.naam.toLowerCase().indexOf(Q) >= 0 || p.nr.toLowerCase().indexOf(Q) >= 0 || (p.ab || "").toLowerCase().indexOf(Q) >= 0; });
    L0.sort(function (a, b) { return (a.st === "gemeld" ? 0 : a.st === "open" ? 1 : 2) - (b.st === "gemeld" ? 0 : b.st === "open" ? 1 : 2) || b.t - a.t; });
    E.innerHTML = L0.map(function (p) {
      var s = STX[p.st] || STX.open, on = CUR && CUR.nr === p.nr;
      return '<button type="button" class="abrow' + (on ? " on" : "") + '" data-nr="' + esc(p.nr) + '" aria-pressed="' + on + '"><span class="abr1"><b>' + esc(p.naam) + '</b><span class="abst ' + s[2] + '">' + esc(fr ? s[1] : s[0]) + '</span></span><span class="abr2 uvr2">' + esc(p.rit.van + " → " + p.rit.naar) + ' · <b>' + eur(p.rp + p.ts) + '</b></span><span class="abr3 mono">' + esc(p.nr) + ' · ' + esc(when(p.t)) + '</span></button>';
    }).join("") || '<p class="abnote">' + T("Niets gevonden.", "Aucun résultat.") + '</p>';
    E.querySelectorAll("[data-nr]").forEach(function (b) { b.onclick = function () { CUR = LIST.filter(function (x) { return x.nr === b.dataset.nr; })[0]; NEW = null; K = ""; ARM = {}; list(); edit(); }; });
  }
  /* ritprijs zoals in HS Kaartjes: afstand over het spoor × prijs per km, 1e klas × k1 */
  function find(v) { if (!HSOK) return null; v = String(v || "").trim().toLowerCase(); return v ? HS.net.get().st.filter(function (s) { return s.n.toLowerCase() === v || (s.nf || "").toLowerCase() === v; })[0] || null : null; }
  function price() {
    if (!NEW) return; var a = find(NEW.van), b = find(NEW.naar), E = $("uvpx");
    if (!a || !b || a.id === b.id) { if (E) E.textContent = HSOK ? W("Kies twee HS-stations: de ritprijs volgt uit HS Net.", "Choisis deux gares CFH : le prix vient du réseau.") : ""; return; }
    var r = HS.net.route(a.id, b.id), km = r ? r.km : HS.net.km(a, b) * 1.2, c = HS.net.get().cfg || {}, ppk = +c.ppk || 0.2, k1 = +c.k1 || 1.5, mx = c.max != null && isFinite(+c.max) ? +c.max : 33.2, vol = mx > 0 ? Math.min(km * ppk, mx) : km * ppk, p = Math.round(vol * (NEW.kl === 1 ? k1 : 1) * 100) / 100;
    var auto = p.toFixed(2).replace(".", ","); if (!NEW.rp || NEW.rp === NEW.rpa) { NEW.rp = auto; NEW.rpa = auto; if ($("uvrp")) $("uvrp").value = auto; }
    if (E) E.textContent = Math.round(km) + " km · " + W("berekend ", "calculé ") + "€ " + auto + (r ? "" : W(" (hemelsbreed)", " (à vol d’oiseau)"));
    tot();
  }
  function cents(v) { var x = String(v || "").trim().replace(",", "."); return /^\d{1,4}(\.\d{1,2})?$/.test(x) ? Math.round(+x * 100) : -1; }
  function tot() { var E = $("uvtot"); if (!E || !NEW) return; var rp = cents(NEW.rp); E.innerHTML = T("Toeslag", "Supplément") + ' <b>' + eur(NEW.ts) + '</b>' + (NEW.herh ? ' <span class="uvh">' + T("tweede UvB binnen een jaar", "deuxième report en un an") + '</span>' : '') + ' · ' + T("Totaal", "Total") + ' <b>' + (rp >= 0 ? eur(rp + NEW.ts) : "–") + '</b>'; }
  var HT = 0;
  function herh() { if (!NEW) return; clearTimeout(HT); HT = setTimeout(function () { if (!NEW) return; var o = { op: "herh" }; if (NEW.wie === "ab" && NEW.ab) o.ab = NEW.ab; else o.naam = NEW.naam; if (!o.ab && !o.naam) { NEW.ts = 5000; NEW.herh = false; tot(); return; } api(o).then(function (j) { if (j.ok && NEW) { NEW.ts = j.ts; NEW.herh = j.herh; tot(); } }).catch(function () {}); }, 300); }

  function edit(msg, bad) {
    var E = $("uve"); if (!E) return;
    if (NEW) return form(E, msg, bad);
    if (!CUR) { E.innerHTML = '<div class="abempty"><b>' + T("Kies een UvB", "Choisis un report") + '</b><p>' + T("Reacties van reizigers staan bovenaan.", "Les réponses des voyageurs sont en haut.") + '</p></div>'; return; }
    var p = CUR, s = STX[p.st] || STX.open, fr = F(), done = p.st === "betaald" || p.st === "kwijt";
    var h = '<div class="abeh"><h3>' + esc(p.naam) + '</h3><span class="mono abnr">' + esc(p.nr) + '</span><span class="abst ' + s[2] + '">' + esc(fr ? s[1] : s[0]) + '</span></div>';
    h += '<dl class="uvdl"><div><dt>' + T("Bedrag", "Montant") + '</dt><dd><b>' + eur(p.rp + p.ts) + '</b><small>' + T("rit ", "trajet ") + eur(p.rp) + ' + ' + T("toeslag ", "supplément ") + eur(p.ts) + (p.herh ? " · " + T("herhaling", "récidive") : "") + '</small></dd></div>' +
      '<div><dt>' + T("Betalen vóór", "À payer avant le") + '</dt><dd>' + esc(fdate(p.tot)) + '</dd></div>' +
      '<div><dt>' + T("Rit", "Trajet") + '</dt><dd>' + esc(p.rit.van + " → " + p.rit.naar) + '<small>' + esc([p.rit.tr, (p.rit.kl === 1 ? W("1e klas", "1re classe") : W("2e klas", "2e classe"))].filter(Boolean).join(" · ")) + '</small></dd></div>' +
      '<div><dt>' + T("Reden", "Motif") + '</dt><dd>' + esc((RED[p.red] || RED.anders)[fr ? 1 : 0]) + (p.rx ? '<small>' + esc(p.rx) + '</small>' : '') + '</dd></div>' +
      '<div><dt>' + T("Reiziger", "Voyageur") + '</dt><dd>' + esc(p.naam) + (p.ab ? '<small class="mono">' + esc(p.ab) + '</small>' : '') + '</dd></div>' +
      '<div><dt>' + T("Geschreven door", "Établi par") + '</dt><dd class="mono">' + esc((p.by && p.by.pid) || p.pid || "") + '<small>' + esc(when(p.t)) + '</small></dd></div></dl>';
    h += '<div class="uvth"><b>' + T("Berichten", "Messages") + '</b>' + ((p.msg || []).length ? p.msg.map(function (m) {
      var t = m.w === "r" ? (ATX[m.a] || ATX.vraag)[fr ? 1 : 0] : m.a ? (fr ? "Personnel : " : "Personeel: ") + (STX[m.a] || STX.open)[fr ? 1 : 0].toLowerCase() : (fr ? "Personnel" : "Personeel") + (m.pid ? " " + m.pid : "");
      return '<div class="uvm ' + (m.w === "r" ? "r" : "p") + '"><span>' + esc(t) + ' · ' + esc(when(m.t)) + '</span>' + (m.x ? '<p>' + esc(m.x) + '</p>' : '') + '</div>';
    }).join("") : '<p class="abnote">' + T("Nog geen berichten. De reiziger kan reageren in Mijn HS.", "Pas encore de messages. Le voyageur peut répondre dans Mon CFH.") + '</p>') + '</div>';
    h += '<label class="abf"><span>' + T("Antwoord of toelichting", "Réponse ou précision") + '</span><textarea id="uvtx" rows="2" maxlength="500" placeholder="' + esc(W("Komt bij de berichten van de reiziger", "Apparaît dans les messages du voyageur")) + '"></textarea></label>';
    if (p.ro) { h = h.replace(/<label class="abf"><span>[^<]*<\/span><textarea id="uvtx"[\s\S]*$/, ""); h += '<p class="abmsg">' + T("Alleen bekijken: deze UvB is van een collega. Afhandelen doet de beheerder.", "Lecture seule : ce report est d’un collègue. L’administrateur le traite.") + '</p>'; E.innerHTML = h; return; }
    if (K) h += codeBox();
    else if (!p.gekoppeld) h += '<p class="abnote">' + (p.ab ? T("Staat vanzelf in Mijn HS van de abonnementhouder.", "Apparaît automatiquement dans Mon CFH du titulaire.") : T("De reiziger heeft de UvB nog niet in Mijn HS gezet. Maak een nieuwe code als hij die kwijt is.", "Le voyageur n’a pas encore ajouté ce report dans Mon CFH. Créez un nouveau code s’il l’a perdu.")) + '</p>';
    h += '<p class="abmsg' + (bad ? " bad" : "") + '" id="uvm" role="status">' + (msg ? esc(msg) : "") + '</p>';
    h += '<div class="abacts"><div class="abside"><button type="button" id="uvk">' + T("Nieuwe code", "Nouveau code") + '</button><button type="button" id="uvd" class="danger">' + T("Verwijderen", "Supprimer") + '</button></div><div class="uvbt">' +
      (done ? '<button type="button" id="uvo">' + T("Heropenen", "Rouvrir") + '</button>' : '<button type="button" id="uvkw">' + T("Kwijtschelden", "Annuler") + '</button><button type="button" class="abok" id="uvb">' + T("Betaald", "Payé") + '</button>') +
      '<button type="button" id="uvs">' + T("Antwoord sturen", "Envoyer") + '</button></div></div>';
    E.innerHTML = h; wire(); qr();
  }
  function codeBox() { var link = SITE + K; return '<div class="ablink uvcode"><div class="uvqr"><canvas id="uvqc" width="180" height="180" aria-label="QR"></canvas></div><div><b>' + T("Code voor de reiziger", "Code pour le voyageur") + '</b><p>' + T("Laat de reiziger deze QR scannen, of stuur de link. Werkt één keer, 30 dagen. Daarna staat de UvB in Mijn HS.", "Faites scanner ce QR au voyageur, ou envoyez le lien. Fonctionne une fois, 30 jours. Le report apparaît ensuite dans Mon CFH.") + '</p><input readonly id="uvli" value="' + esc(link) + '"><div class="abla"><button type="button" id="uvcp">' + T("Kopiëren", "Copier") + '</button>' + (navigator.share ? '<button type="button" id="uvsh">' + T("Delen", "Partager") + '</button>' : '') + '</div></div></div>'; }
  function qr() { var c = $("uvqc"); if (!c || !window.HSQR || !K) return; try { var q = new HSQR.Model(-1, HSQR.Level.M); q.addData(SITE + K); q.make(); var n = q.getModuleCount(), x = c.getContext("2d"), s = Math.floor(c.width / (n + 8)), o = Math.floor((c.width - s * n) / 2); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#0b1430"; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(o + j * s, o + i * s, s, s); } catch (e) {} }
  function form(E, msg, bad) {
    var p = NEW, fr = F(), ab = ABL || [];
    var h = '<div class="abeh"><h3>' + T("Nieuwe UvB", "Nouveau report") + '</h3></div>';
    h += '<div class="abf"><span>' + T("Reiziger", "Voyageur") + '</span><div class="sbseg" id="uvwie" role="radiogroup"><button type="button" role="radio" data-v="naam" aria-checked="' + (p.wie === "naam") + '">' + T("Naam", "Nom") + '</button><button type="button" role="radio" data-v="ab" aria-checked="' + (p.wie === "ab") + '">' + T("HS-abonnement", "Abonnement CFH") + '</button></div></div>';
    h += p.wie === "ab" ? '<label class="abf"><span>' + T("Abonnement van de reiziger", "Abonnement du voyageur") + '</span><select id="uvab"><option value="">' + esc(W(ABL ? "Kies…" : "Laden…", ABL ? "Choisir…" : "Chargement…")) + '</option>' + ab.map(function (a) { return '<option value="' + esc(a.nr) + '"' + (a.nr === p.ab ? " selected" : "") + '>' + esc(a.naam + " · " + a.nr + (a.in ? W(" (ingetrokken)", " (retiré)") : "")) + '</option>'; }).join("") + '</select><small>' + T("De UvB verschijnt vanzelf in Mijn HS van de houder.", "Le report apparaît automatiquement dans Mon CFH du titulaire.") + '</small></label>'
      : '<label class="abf"><span>' + T("Naam", "Nom") + '</span><input id="uvn" maxlength="40" autocomplete="off" value="' + esc(p.naam) + '" placeholder="' + esc(W("Bijvoorbeeld Kim B.", "Par exemple Kim B.")) + '"><small>' + T("Voornaam en de eerste letter van de achternaam. Geen adres of geboortedatum.", "Prénom et initiale du nom. Pas d’adresse ni de date de naissance.") + '</small></label>';
    h += '<div class="abrow2"><label class="abf"><span>' + T("Van", "De") + '</span><input id="uvva" list="uvstl" autocomplete="off" value="' + esc(p.van) + '"></label><label class="abf"><span>' + T("Naar", "À") + '</span><input id="uvna" list="uvstl" autocomplete="off" value="' + esc(p.naar) + '"></label></div>';
    h += '<div class="abrow2"><label class="abf"><span>' + T("Trein", "Train") + '</span><input id="uvtr" maxlength="20" autocomplete="off" value="' + esc(p.tr) + '" placeholder="IC 2000"></label><div class="abf"><span>' + T("Klasse", "Classe") + '</span><div class="sbseg" id="uvkl" role="radiogroup"><button type="button" role="radio" data-v="1" aria-checked="' + (p.kl === 1) + '">' + T("1e klas", "1re classe") + '</button><button type="button" role="radio" data-v="2" aria-checked="' + (p.kl !== 1) + '">' + T("2e klas", "2e classe") + '</button></div></div></div>';
    h += '<label class="abf"><span>' + T("Reden", "Motif") + '</span><select id="uvrd">' + Object.keys(RED).map(function (k) { return '<option value="' + k + '"' + (p.red === k ? " selected" : "") + '>' + esc(RED[k][fr ? 1 : 0]) + '</option>'; }).join("") + '</select></label>';
    h += '<label class="abf" id="uvrxw"' + (p.red === "anders" ? "" : " hidden") + '><span>' + T("Toelichting", "Précision") + '</span><input id="uvrx" maxlength="140" value="' + esc(p.rx) + '"></label>';
    h += '<div class="abrow2"><label class="abf"><span>' + T("Ritprijs (€)", "Prix du trajet (€)") + '</span><input id="uvrp" inputmode="decimal" value="' + esc(p.rp) + '" placeholder="0,00"><small id="uvpx"></small></label>' +
      '<label class="abf"><span>' + T("Jouw Personeel ID", "Ton ID du personnel") + '</span><input id="uvpid" class="mono" maxlength="12" autocapitalize="characters" value="' + esc(p.pid) + '"><small>' + (me() ? T("Uit HS In dienst.", "Depuis CFH En service.") : T("Niet in dienst gemeld: vul het zelf in.", "Pas en service : saisis-le toi-même.")) + '</small></label></div>';
    h += '<p class="uvtot" id="uvtot"></p><p class="abmsg' + (bad ? " bad" : "") + '" id="uvm" role="status">' + (msg ? esc(msg) : "") + '</p>';
    h += '<div class="abacts"><div class="abside"><button type="button" id="uvc">' + T("Annuleren", "Annuler") + '</button></div><button type="button" class="abok" id="uvok">' + T("UvB schrijven", "Établir le report") + '</button></div>';
    E.innerHTML = h;
    var seg = function (id, f) { E.querySelectorAll("#" + id + " [data-v]").forEach(function (b) { b.onclick = function () { E.querySelectorAll("#" + id + " [data-v]").forEach(function (x) { x.setAttribute("aria-checked", x === b); }); f(b.dataset.v); }; }); };
    seg("uvwie", function (v) { keepNew(); NEW.wie = v; form(E); herh(); });
    seg("uvkl", function (v) { NEW.kl = +v; price(); });
    if ($("uvn")) $("uvn").oninput = function () { NEW.naam = this.value; herh(); };
    if ($("uvab")) $("uvab").onchange = function () { NEW.ab = this.value; herh(); };
    ["uvva", "uvna"].forEach(function (i) { $(i).oninput = function () { NEW[i === "uvva" ? "van" : "naar"] = this.value; price(); }; });
    $("uvtr").oninput = function () { NEW.tr = this.value; };
    $("uvrd").onchange = function () { NEW.red = this.value; $("uvrxw").hidden = this.value !== "anders"; };
    $("uvrx").oninput = function () { NEW.rx = this.value; };
    $("uvrp").oninput = function () { NEW.rp = this.value; tot(); };
    $("uvpid").oninput = function () { NEW.pid = this.value; };
    $("uvc").onclick = function () { NEW = null; edit(); };
    $("uvok").onclick = submit;
    price(); tot();
  }
  function keepNew() { if (!NEW) return; if ($("uvn")) NEW.naam = $("uvn").value; if ($("uvab")) NEW.ab = $("uvab").value; }
  function submit() {
    var p = NEW, m = $("uvm"), rp = cents(p.rp), b = $("uvok");
    var bad = function (t, f) { m.className = "abmsg bad"; m.textContent = t; if (f && $(f)) $(f).focus(); };
    if (p.wie === "ab" ? !p.ab : !p.naam.trim()) return bad(p.wie === "ab" ? W("Kies het abonnement van de reiziger.", "Choisis l’abonnement du voyageur.") : W("Vul de naam van de reiziger in.", "Indique le nom du voyageur."), p.wie === "ab" ? "uvab" : "uvn");
    if (!p.van.trim() || !p.naar.trim()) return bad(W("Vul van en naar in.", "Indique le départ et l’arrivée."), p.van.trim() ? "uvna" : "uvva");
    if (p.red === "anders" && !p.rx.trim()) return bad(W("Geef bij ‘Anders’ een toelichting.", "Précise le motif « Autre »."), "uvrx");
    if (rp < 0) return bad(W("Vul de ritprijs in, bijvoorbeeld 12,40.", "Indique le prix du trajet, par exemple 12,40."), "uvrp");
    if (!p.pid.trim()) return bad(W("Vul je Personeel ID in.", "Indique ton ID du personnel."), "uvpid");
    b.disabled = true; m.className = "abmsg"; m.textContent = W("Schrijven…", "Enregistrement…");
    var mm = me() || {};
    api({ op: "save", naam: p.wie === "naam" ? p.naam.trim() : "", ab: p.wie === "ab" ? p.ab : "", van: p.van.trim(), naar: p.naar.trim(), tr: p.tr.trim(), kl: p.kl, red: p.red, rx: p.red === "anders" ? p.rx.trim() : "", rp: rp, pid: p.pid.trim(), pnm: mm.pid === p.pid.trim().toUpperCase() ? mm.nm : "" }).then(function (j) {
      b.disabled = false; if (!j.ok) return bad(errTx(j));
      clearTimeout(HT); NEW = null; K = j.k || ""; LIST = [j.uvb].concat(LIST); CUR = j.uvb; list(); edit(W("UvB geschreven: ", "Report établi : ") + eur(j.uvb.rp + j.uvb.ts) + (j.uvb.herh ? W(" (tweede UvB, toeslag 70 euro).", " (deuxième report, supplément 70 euros).") : "."));
    }).catch(function () { b.disabled = false; bad(W("Geen verbinding met de Worker.", "Pas de connexion au Worker.")); });
  }
  function wire() {
    var p = CUR, busy = function (on) { document.querySelectorAll("#uve button").forEach(function (b) { b.disabled = on; }); };
    var done = function (j, t) { busy(false); if (!j.ok) return edit(errTx(j), 1); CUR = j.uvb; LIST = LIST.map(function (x) { return x.nr === CUR.nr ? CUR : x; }); if (j.k) K = j.k; list(); edit(t); };
    var tx = function () { return ($("uvtx") && $("uvtx").value.trim()) || ""; }, pid = (me() || {}).pid || "";
    var st = function (s, t) { busy(true); api({ op: "st", nr: p.nr, st: s, x: tx(), pid: pid }).then(function (j) { done(j, t); }).catch(function () { busy(false); }); };
    if ($("uvb")) $("uvb").onclick = function () { st("betaald", W("Op betaald gezet.", "Marqué comme payé.")); };
    if ($("uvkw")) $("uvkw").onclick = function () { if (!arm(this, "kw", "Tik nogmaals om kwijt te schelden", "Touchez encore pour annuler")) return; st("kwijt", W("Kwijtgescholden.", "Annulé.")); };
    if ($("uvo")) $("uvo").onclick = function () { st("open", W("Weer open.", "Rouvert.")); };
    $("uvs").onclick = function () { var x = tx(); if (!x) { var m = $("uvm"); m.className = "abmsg bad"; m.textContent = W("Typ eerst een antwoord.", "Écris d’abord une réponse."); $("uvtx").focus(); return; } busy(true); api({ op: "msg", nr: p.nr, x: x, pid: pid }).then(function (j) { done(j, W("Antwoord verstuurd. De reiziger ziet het in Mijn HS.", "Réponse envoyée. Le voyageur la voit dans Mon CFH.")); }).catch(function () { busy(false); }); };
    $("uvk").onclick = function () { if (p.gekoppeld && !arm(this, "k", "Tik nogmaals: de oude code stopt", "Touchez encore : l’ancien code s’arrête")) return; busy(true); api({ op: "link", nr: p.nr }).then(function (j) { done(j, W("Nieuwe code gemaakt.", "Nouveau code créé.")); }).catch(function () { busy(false); }); };
    $("uvd").onclick = function () { if (!arm(this, "d", "Tik nogmaals om te verwijderen", "Touchez encore pour supprimer")) return; busy(true); var nr = p.nr; api({ op: "del", nr: nr }).then(function (j) { busy(false); if (!j.ok) return edit(errTx(j), 1); LIST = LIST.filter(function (x) { return x.nr !== nr; }); CUR = null; K = ""; list(); edit(); }).catch(function () { busy(false); }); };
    if ($("uvcp")) $("uvcp").onclick = function () { var i = $("uvli"), b = this; i.select(); (navigator.clipboard ? navigator.clipboard.writeText(i.value) : Promise.reject()).catch(function () { try { document.execCommand("copy"); } catch (e) {} }).then(function () { b.textContent = W("Gekopieerd", "Copié"); }); };
    if ($("uvsh")) $("uvsh").onclick = function () { navigator.share({ title: W("Je UvB van HS", "Votre report de paiement CFH"), text: W("Open deze link om je UvB in Mijn HS te zetten en af te handelen.", "Ouvrez ce lien pour ajouter votre report dans Mon CFH et le régler."), url: $("uvli").value }).catch(function () {}); };
  }
  function relang() {
    var d = $("uv"); if (!d) return;
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.setAttribute("aria-pressed", !!L[b.dataset.l]); });
    if (d.open) { keepNew(); list(); edit(); }
  }
  window.HSUvb = { open: open, relang: relang };
})();
