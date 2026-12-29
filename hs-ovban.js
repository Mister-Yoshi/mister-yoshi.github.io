/* HS-Diensten – OV-verbod (alleen beheerder).
   Verbod op naam met een facultatief nummer (eigen nummer of het volgende OVB-nummer), reden, toelichting voor de reiziger en einddatum.
   Zolang het loopt: kopen op die naam geweigerd (automaat, HS-tegoed, abonnement maken) en kaartjes/abonnementen op die naam ongeldig (Mijn HS, HS Ticketing).
   Claims van reizigers: toekennen (verbod eraf), afwijzen met antwoord of verkorten. Worker ?hsovb (HsKern ovban). Nodig op de pagina: $, TX, esc, PERM, HS.logo, TRAIN_API, TOK. */
(function () {
  "use strict";
  var S = { list: [], next: "", tab: "nu", ed: null, busy: 0, sure: "", ans: null };
  var WHY = ["Zwartrijden", "Agressie tegen personeel", "Vandalisme", "Overlast", "Fraude met kaartjes", "Anders"];
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function tok() { return typeof TOK !== "undefined" ? TOK : ""; }
  function post(b) { return fetch(TRAIN_API + "?hsovb=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok() }, b)) }).then(function (r) { return r.json(); }); }
  function key(n) { return String(n || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function ymd(t) { var d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fd(t) { return new Date(t).toLocaleDateString(de() ? "de-DE" : TX("nl-NL", "fr-BE"), { day: "numeric", month: "short", year: "numeric" }); }
  function act(x) { return !x.lift && x.until > Date.now(); }
  function toast(t, bad) { var e = $("ovts"); if (!e) return; e.textContent = t; e.style.color = bad ? "#ff8a80" : "#1fd38a"; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 3200); }
  function errTx(e) { return { dubbel: L3("Op deze naam loopt al een verbod.", "Une interdiction est déjà en cours pour ce nom.", "Auf diesen Namen läuft schon ein Verbot."), nrbezet: L3("Dit nummer is al in gebruik.", "Ce numéro est déjà utilisé.", "Diese Nummer ist schon vergeben."), naam: L3("Vul een naam in.", "Indique un nom.", "Gib einen Namen ein."), tot: L3("Kies een einddatum in de toekomst.", "Choisis une date de fin future.", "Wähle ein Enddatum in der Zukunft."), nr: L3("Nummer: alleen letters, cijfers en streepjes.", "Numéro : lettres, chiffres et tirets.", "Nummer: nur Buchstaben, Ziffern und Striche."), rol: L3("Alleen de beheerder.", "Réservé à l’administrateur.", "Nur für die Verwaltung.") }[e] || L3("Dat lukte niet.", "Échec.", "Das hat nicht geklappt."); }
  function load() { return post({ op: "list" }).then(function (j) { if (j.ok) { S.list = j.list || []; S.next = j.next || ""; } draw(); }, function () { toast(L3("Geen verbinding met de Worker.", "Pas de connexion au Worker.", "Keine Verbindung zum Worker."), 1); }); }
  function shell() {
    if ($("ovd")) return;
    var st = document.createElement("style");
    st.textContent = "#ovd .ovbd{overflow:auto;min-height:0;padding:16px 20px;display:flex;flex-direction:column;gap:12px}#ovd .tabs{display:flex;gap:6px;flex-wrap:wrap}#ovd .tabs button[aria-pressed=true]{background:#ff4136;border-color:#ff4136;color:#fff;font-weight:800}" +
      "#ovd .ovr{display:grid;grid-template-columns:minmax(150px,1fr) minmax(0,1.6fr) auto auto;gap:12px;align-items:center;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.03)}#ovd .ovr small{display:block;color:var(--dm);font-size:12.5px}" +
      "#ovd .pl{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:800;white-space:nowrap}#ovd .red{background:rgba(255,65,54,.16);color:#ff6b62}#ovd .yel{background:rgba(255,201,23,.16);color:#ffc917}#ovd .grn{background:rgba(31,211,138,.16);color:#1fd38a}#ovd .gry{background:rgba(255,255,255,.07);color:var(--dm)}" +
      "#ovd .frm{border-top:1px solid var(--ln);padding-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px}#ovd .frm .w{grid-column:1/3}#ovd label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:700;color:var(--dm);letter-spacing:.04em}" +
      "#ovd input,#ovd select,#ovd textarea{width:100%;max-width:none;font:inherit;font-size:15px;color:var(--ink);background:#071022;border:1px solid var(--ln);border-radius:10px;padding:10px 12px}#ovd textarea{min-height:70px;resize:vertical}" +
      "#ovd .warn[hidden]{display:none}#ovd .warn{background:rgba(255,201,23,.08);border:1px solid rgba(255,201,23,.35);border-radius:12px;padding:10px 12px;font-size:13.5px;color:#f3e2a6;line-height:1.45}#ovd .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}" +
      "#ovd .go{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800}#ovd .ok{background:#1fd38a!important;border-color:#1fd38a!important;color:#04231a!important;font-weight:800}#ovd .ovts{min-height:18px;font-size:13px;font-weight:600}" +
      "#ovd .cl{border:1px solid rgba(255,201,23,.4);background:rgba(255,201,23,.05);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}#ovd .cl q{color:#cdd7ea;font-style:italic;line-height:1.45}#ovd .mono{font-family:'IBM Plex Mono',ui-monospace,monospace}" +
      "#ovd .nrb{color:#4d7cff;font-size:12.5px;font-weight:700;background:none!important;border:0!important;padding:0!important;align-self:flex-end}#ovd .em{color:var(--dm);padding:12px 0}" +
      "@media(max-width:760px){#ovd .ovr{grid-template-columns:1fr auto}#ovd .frm{grid-template-columns:1fr}#ovd .frm .w{grid-column:auto}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "ovd"; d.className = "abx"; d.setAttribute("aria-labelledby", "ovdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="ovdt">⛔ ' + esc(L3("OV-verbod", "Interdiction de voyager", "Fahrverbot")) + '</h2><p>' + esc(L3("Op naam: kopen geblokkeerd, kaartjes en abonnementen ongeldig", "Par nom : achat bloqué, billets et abonnements non valables", "Auf Namen: Kauf gesperrt, Fahrkarten und Abos ungültig")) + '</p></div><button type="button" class="abclose" id="ovdx" aria-label="Sluiten / Fermer">✕</button></header><div class="ovbd" id="ovm"></div>';
    document.body.appendChild(d);
    $("ovdx").onclick = function () { d.close(); };
    d.addEventListener("click", click);
  }
  function rowH(x) {
    var a = act(x), cl = x.claim, st = cl && cl.st === "open" ? '<span class="pl yel">' + esc(L3("claim open", "réclamation", "Einspruch offen")) + '</span>' : a ? '<span class="pl red">' + esc(L3("tot ", "jusqu’au ", "bis ") + fd(x.until)) + '</span>' : '<span class="pl gry">' + esc(x.lift ? L3("opgeheven", "levée", "aufgehoben") : L3("afgelopen", "terminée", "abgelaufen")) + '</span>';
    return '<div class="ovr"><span><b>' + esc(x.nm) + '</b><small class="mono">' + esc(x.nr || L3("geen nummer", "sans numéro", "ohne Nummer")) + '</small></span><span><b>' + esc(x.why || "—") + '</b>' + (x.x ? '<small>' + esc(x.x) + '</small>' : '') + '</span>' + st +
      '<span class="row">' + (a ? '<button type="button" data-ed="' + esc(x.id) + '">' + esc(L3("Aanpassen", "Modifier", "Ändern")) + '</button><button type="button" data-lift="' + esc(x.id) + '"' + (S.sure === "l" + x.id ? ' class="arm"' : '') + '>' + esc(S.sure === "l" + x.id ? L3("Zeker? Tik nog eens", "Sûr ? Encore", "Sicher? Nochmal") : L3("Opheffen", "Lever", "Aufheben")) + '</button>'
        : '<button type="button" data-ed="' + esc(x.id) + '">' + esc(L3("Opnieuw instellen", "Rétablir", "Erneut setzen")) + '</button>') + '</span></div>';
  }
  function claimH(x) {
    var c = x.claim, A = S.ans && S.ans.id === x.id ? S.ans : null;
    return '<div class="cl"><div><b>' + esc(x.nm) + '</b> <span class="mono" style="color:var(--dm)">' + esc(x.nr || "") + '</span> · ' + esc(x.why || "") + ' · ' + esc(L3("ingediend ", "envoyée le ", "eingereicht ") + fd(c.t)) + ' · ' + esc(L3("verbod tot ", "jusqu’au ", "bis ") + fd(x.until)) + '</div><q>' + esc(c.txt) + '</q>' + (c.ct ? '<div style="font-size:13px;color:var(--dm)">' + esc(L3("Contact: ", "Contact : ", "Kontakt: ")) + esc(c.ct) + '</div>' : '') +
      (A ? '<label>' + esc(L3("Antwoord aan de reiziger (mag leeg)", "Réponse au voyageur (facultatif)", "Antwort an die Reisenden (optional)")) + '<textarea id="ovan" maxlength="300">' + esc(A.ans || "") + '</textarea></label>' + (A.st === "kort" ? '<label>' + esc(L3("Nieuwe einddatum", "Nouvelle date de fin", "Neues Enddatum")) + '<input type="date" id="ovau" value="' + esc(A.u || "") + '" min="' + ymd(Date.now() + 864e5) + '" max="' + ymd(x.until - 864e5) + '"></label>' : '') +
        '<div class="row"><button type="button" class="' + (A.st === "ok" ? "ok" : "go") + '" data-ansgo="' + esc(x.id) + '">' + esc(A.st === "ok" ? L3("Toekennen: verbod eraf, kaartjes weer geldig", "Accepter : interdiction levée", "Stattgeben: Verbot aufheben") : A.st === "nee" ? L3("Afwijzen", "Refuser", "Ablehnen") : L3("Verkorten", "Raccourcir", "Verkürzen")) + '</button><button type="button" data-ansx="1">' + esc(L3("Annuleren", "Annuler", "Abbrechen")) + '</button></div>'
        : '<div class="row"><button type="button" class="ok" data-ans="ok:' + esc(x.id) + '">' + esc(L3("Toekennen · verbod eraf", "Accepter · levée", "Stattgeben")) + '</button><button type="button" data-ans="nee:' + esc(x.id) + '">' + esc(L3("Afwijzen met antwoord", "Refuser avec réponse", "Ablehnen mit Antwort")) + '</button><button type="button" data-ans="kort:' + esc(x.id) + '">' + esc(L3("Verkorten…", "Raccourcir…", "Verkürzen…")) + '</button></div>') + '</div>';
  }
  function formH() {
    var e = S.ed, k = key(e.nm), dup = k && S.list.some(function (x) { return x.k === k && act(x) && x.id !== e.id; });
    var dur = [[7, L3("1 week", "1 semaine", "1 Woche")], [30, L3("1 maand", "1 mois", "1 Monat")], [90, L3("3 maanden", "3 mois", "3 Monate")], [365, L3("1 jaar", "1 an", "1 Jahr")]];
    return '<div class="frm"><h3 class="w" style="margin:0;font-size:16px">' + esc(e.id ? L3("Verbod aanpassen", "Modifier l’interdiction", "Verbot ändern") : L3("＋ Nieuw verbod", "＋ Nouvelle interdiction", "＋ Neues Verbot")) + '</h3>' +
      '<label>' + esc(L3("NAAM (VERPLICHT)", "NOM (OBLIGATOIRE)", "NAME (PFLICHT)")) + '<input id="ovnm" maxlength="60" autocomplete="off" value="' + esc(e.nm) + '" placeholder="' + esc(L3("Voornaam en achternaam", "Prénom et nom", "Vor- und Nachname")) + '"></label>' +
      '<label>' + esc(L3("NUMMER (FACULTATIEF)", "NUMÉRO (FACULTATIF)", "NUMMER (OPTIONAL)")) + '<input id="ovnr" maxlength="20" class="mono" value="' + esc(e.nr) + '" placeholder="' + esc(S.next) + '"><button type="button" class="nrb" data-nrgo="1">↻ ' + esc(L3("HS geeft een nummer", "Numéro CFH", "HE vergibt eine Nummer")) + '</button></label>' +
      '<div class="warn w" id="ovdup"' + (dup ? '' : ' hidden') + '>⚠ ' + esc(L3("Op deze naam loopt al een verbod.", "Une interdiction est déjà en cours pour ce nom.", "Auf diesen Namen läuft schon ein Verbot.")) + '</div>' +
      '<label>' + esc(L3("REDEN", "MOTIF", "GRUND")) + '<select id="ovwhy">' + WHY.map(function (w) { return '<option' + (e.why === w ? " selected" : "") + '>' + esc(w) + '</option>'; }).join("") + '</select></label>' +
      '<label>' + esc(L3("TOT EN MET", "JUSQU’AU", "BIS")) + '<input type="date" id="ovtot" min="' + ymd(Date.now() + 864e5) + '" value="' + esc(e.tot) + '"><span class="row">' + dur.map(function (x) { return '<button type="button" data-dur="' + x[0] + '" style="padding:5px 10px;font-size:12.5px">' + esc(x[1]) + '</button>'; }).join("") + '</span></label>' +
      '<label class="w">' + esc(L3("TOELICHTING VOOR DE REIZIGER (MAG LEEG)", "EXPLICATION POUR LE VOYAGEUR (FACULTATIF)", "ERKLÄRUNG FÜR DIE REISENDEN (OPTIONAL)")) + '<textarea id="ovx" maxlength="300">' + esc(e.x) + '</textarea></label>' +
      '<div class="warn w">' + esc(L3("De naam telt zonder hoofdletters, accenten en dubbele spaties: “jan  de vries” = “Jan de Vries”. Zolang het verbod loopt, kan op deze naam niets gekocht worden en zijn kaartjes en abonnementen op deze naam ongeldig, ook al gekochte.", "Le nom compte sans majuscules, accents ni doubles espaces. Tant que l’interdiction court, rien ne peut être acheté à ce nom et les billets et abonnements à ce nom ne sont pas valables, même déjà achetés.", "Der Name zählt ohne Großbuchstaben, Akzente und doppelte Leerzeichen. Solange das Verbot läuft, kann auf diesen Namen nichts gekauft werden und Fahrkarten und Abos auf diesen Namen sind ungültig, auch bereits gekaufte.")) + '</div>' +
      '<div class="row w"><button type="button" class="go" data-save="1"' + (S.busy || dup ? " disabled" : "") + '>' + esc(e.id ? L3("Opslaan", "Enregistrer", "Speichern") : L3("Verbod instellen", "Mettre l’interdiction", "Verbot setzen")) + '</button><button type="button" data-edx="1">' + esc(L3("Annuleren", "Annuler", "Abbrechen")) + '</button></div></div>';
  }
  function draw() {
    var M = $("ovm"); if (!M) return;
    var nu = S.list.filter(act), cl = S.list.filter(function (x) { return x.claim && x.claim.st === "open"; }), old = S.list.filter(function (x) { return !act(x); });
    var h = '<div class="tabs">' + [["nu", L3("Verboden", "Interdictions", "Verbote") + " · " + nu.length], ["cl", L3("Claims", "Réclamations", "Einsprüche") + " · " + cl.length], ["oud", L3("Geschiedenis", "Historique", "Verlauf")]].map(function (t) { return '<button type="button" data-tab="' + t[0] + '" aria-pressed="' + (S.tab === t[0]) + '">' + esc(t[1]) + '</button>'; }).join("") + '<span style="flex:1"></span>' + (S.ed ? '' : '<button type="button" class="go" data-new="1">＋ ' + esc(L3("Nieuw verbod", "Nouvelle interdiction", "Neues Verbot")) + '</button>') + '</div><div class="ovts" id="ovts" role="status"></div>';
    if (S.ed) h += formH();
    else if (S.tab === "nu") h += nu.length ? nu.map(rowH).join("") : '<p class="em">' + esc(L3("Geen lopende verboden.", "Aucune interdiction en cours.", "Keine laufenden Verbote.")) + '</p>';
    else if (S.tab === "cl") h += cl.length ? cl.map(claimH).join("") : '<p class="em">' + esc(L3("Geen open claims.", "Aucune réclamation ouverte.", "Keine offenen Einsprüche.")) + '</p>';
    else h += old.length ? old.map(rowH).join("") : '<p class="em">' + esc(L3("Nog niets.", "Rien pour l’instant.", "Noch nichts.")) + '</p>';
    M.innerHTML = h;
    var nm = $("ovnm"); if (nm) nm.oninput = function () { S.ed.nm = nm.value; var k = key(nm.value), dup = k && S.list.some(function (x) { return x.k === k && act(x) && x.id !== S.ed.id; }), b = M.querySelector("[data-save]"); if (b) b.disabled = !!dup || !!S.busy; var w = $("ovdup"); if (w) w.hidden = !dup; };
  }
  function keep() { var e = S.ed; if (!e) return; ["nm", "nr", "x"].forEach(function (k) { var el = $("ov" + k); if (el) e[k] = el.value; }); var w = $("ovwhy"); if (w) e.why = w.value; var t = $("ovtot"); if (t) e.tot = t.value; }
  function click(ev) {
    var b = ev.target.closest("button"); if (!b) return; var d = b.dataset;
    if (d.tab) { S.tab = d.tab; S.ed = null; S.ans = null; draw(); load(); return; }
    if (d["new"]) { S.ed = { id: "", nm: "", nr: "", why: WHY[0], x: "", tot: ymd(Date.now() + 30 * 864e5) }; draw(); var f = $("ovnm"); if (f) f.focus(); return; }
    if (d.ed) { var x = S.list.filter(function (y) { return y.id === d.ed; })[0]; if (!x) return; S.ed = { id: x.id, nm: x.nm, nr: x.nr || "", why: x.why || WHY[0], x: x.x || "", tot: ymd(act(x) ? x.until : Date.now() + 30 * 864e5) }; draw(); return; }
    if (d.edx) { S.ed = null; draw(); return; }
    if (d.dur) { keep(); S.ed.tot = ymd(Date.now() + +d.dur * 864e5); draw(); return; }
    if (d.nrgo) { keep(); post({ op: "nr" }).then(function (j) { if (j.ok) { S.next = j.nr; S.ed.nr = j.nr; draw(); } }); return; }
    if (d.save) { keep(); var e = S.ed, until = new Date(e.tot + "T23:59:59").getTime(); S.busy = 1; draw();
      post({ op: "save", id: e.id || undefined, nm: e.nm, nr: e.nr.trim(), why: e.why, x: e.x, until: until }).then(function (j) { S.busy = 0;
        if (j.ok) { S.list = j.list || S.list; S.ed = null; S.tab = "nu"; load(); draw(); toast(L3("Verbod ingesteld voor " + e.nm + ".", "Interdiction mise pour " + e.nm + ".", "Verbot gesetzt für " + e.nm + ".")); } else { draw(); toast(errTx(j.error), 1); } }, function () { S.busy = 0; draw(); toast(errTx(""), 1); }); return; }
    if (d.lift) { if (S.sure !== "l" + d.lift) { S.sure = "l" + d.lift; draw(); setTimeout(function () { if (S.sure === "l" + d.lift) { S.sure = ""; draw(); } }, 4000); return; } S.sure = "";
      post({ op: "lift", id: d.lift }).then(function (j) { if (j.ok) { S.list = j.list; draw(); toast(L3("Verbod opgeheven.", "Interdiction levée.", "Verbot aufgehoben.")); } else toast(errTx(j.error), 1); }); return; }
    if (d.ans) { var p = d.ans.split(":"); var x2 = S.list.filter(function (y) { return y.id === p[1]; })[0]; S.ans = { st: p[0], id: p[1], ans: "", u: x2 ? ymd(Math.max(Date.now() + 864e5, x2.until - 7 * 864e5)) : "" }; draw(); return; }
    if (d.ansx) { S.ans = null; draw(); return; }
    if (d.ansgo) { var A = S.ans; if (!A) return; A.ans = ($("ovan") || {}).value || ""; var u = $("ovau") ? new Date($("ovau").value + "T23:59:59").getTime() : undefined;
      post({ op: "ans", id: A.id, st: A.st, ans: A.ans, until: u }).then(function (j) { if (j.ok) { S.list = j.list; S.ans = null; draw(); toast(A.st === "ok" ? L3("Claim toegekend: verbod eraf.", "Réclamation acceptée.", "Einspruch stattgegeben.") : A.st === "nee" ? L3("Claim afgewezen.", "Réclamation refusée.", "Einspruch abgelehnt.") : L3("Verbod verkort.", "Interdiction raccourcie.", "Verbot verkürzt.")); } else toast(errTx(j.error), 1); }); return; }
  }
  function open() { if (!adm()) return; shell(); var d = $("ovd"); if (!d.open) d.showModal(); S.ed = null; S.ans = null; S.sure = ""; draw(); load(); }
  window.HSOvBan = { open: open, _s: S };
})();
