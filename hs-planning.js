/* HS-Diensten – Planning en bijsturing (alleen beheerder). Ontwerp B: per collega een kaart met zijn dienst.
   Diensten samenstellen uit echte ritten van het HS-net (hs-net.js, wordt hier zelf geladen), plus pauzes en reserve.
   Vandaag een bestaande dienst aanpassen = bijsturen: wat al gereden is blijft staan, de collega zegt Akkoord of Niet akkoord in HS In dienst.
   Aanvragen van collega's en niet-akkoorden staan in de postbak bovenaan. Opslag: Worker ?hsrooster (HsKern).
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. Gebruikt de vormgeving van de andere vensters (ab*). */
(function () {
  "use strict";
  var DAY = "", LIST = null, INBOX = [], NOW = 0, PERS = null, VIEW = "ov", ED = null, ADD = null, MSG = "", BAD = false, ARM = 0, OPENLOG = {}, NETP = null, POLL = 0;
  var FN = { mc: ["Machinist", "Conducteur de train"], co: ["Conducteur", "Chef de train"], st: ["Stationsmedewerker", "Employé de gare"], vl: ["Verkeersleiding", "Régulation"], kt: ["Kantoor", "Bureau"], ov: ["Overig", "Autre"] };
  var WHY = { rit: ["haalt de volgende rit niet", "ne peut pas assurer le prochain train"], uitval: ["trein valt uit of rijdt niet verder", "train supprimé ou limité"], mat: ["probleem met het materieel", "problème de matériel"], stop: ["moet eerder stoppen", "doit arrêter plus tôt"], tijd: ["al over de diensttijd", "dépasse déjà son temps de service"], bevoegd: ["niet bevoegd voor dit materieel of deze lijn", "pas habilité pour ce matériel ou cette ligne"], anders: ["anders", "autre"] };
  function F() { return !!(L.fr && !L.nl); }
  function ADM() { return !window.PERM || PERM.adm; } // verkeersleiding: bekijken en bijsturen, niet plannen of verwijderen
  function W(nl, fr) { return F() ? fr : (window.HS && HS.isDE && HS.isDE() ? HS.de(nl) : nl); }
  function fnTx(k) { var f = FN[k] || FN.ov; return W(f[0], f[1]); }
  function whyTx(k) { var w = WHY[k] || WHY.anders; return W(w[0], w[1]); }
  function loc() { return F() ? "fr-BE" : window.HS && HS.isDE && HS.isDE() ? "de-DE" : "nl-NL"; }
  function hm(t) { return new Date(t).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" }); }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function today() { return ymd(new Date()); }
  function addDay(s, n) { var d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); }
  function dayTx(s) { var t = today(), w = s === t ? W("Vandaag", "Aujourd’hui") : s === addDay(t, 1) ? W("Morgen", "Demain") : s === addDay(t, -1) ? W("Gisteren", "Hier") : ""; var d = new Date(s + "T12:00:00").toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }); return (w ? w + " · " : "") + d; }
  function api(o) { o.token = TOK; return fetch(TRAIN_API + "?hsrooster=1", { method: "POST", body: JSON.stringify(o), cache: "no-store" }).then(function (r) { return r.json(); }); }
  function errTx(j) {
    var e = j && j.error;
    return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.")
      : e === "rol" ? W("Alleen de beheerder plant en stuurt bij.", "Seul le gestionnaire planifie et régule.")
      : e === "rev" ? W("Deze dienst is net ergens anders aangepast. Hij is opnieuw geladen; kijk hem na en sla opnieuw op.", "Ce service vient d’être modifié ailleurs. Il a été rechargé ; vérifie-le et enregistre à nouveau.")
      : e === "overlap" ? W("Twee onderdelen vallen over elkaar heen.", "Deux éléments se chevauchent.")
      : e === "items" ? W("Voeg minstens één rit, pauze of reserve toe.", "Ajoute au moins un train, une pause ou une réserve.")
      : e === "zelfde" ? W("Er is niets veranderd aan het stuk vanaf nu.", "Rien n’a changé à partir de maintenant.")
      : e === "loopt" ? W("Deze dienst loopt al en kan niet weg. Stuur hem bij.", "Ce service a commencé et ne peut pas être supprimé. Régule-le.")
      : e === "voorbij" ? W("Deze dag is voorbij.", "Ce jour est passé.")
      : e === "pers" ? W("Deze collega staat niet (meer) in het register.", "Ce collègue n’est (plus) dans le registre.")
      : e === "al" ? W("Dit is al afgehandeld.", "C’est déjà traité.")
      : W("Er ging iets mis. Is de Worker bijgewerkt?", "Une erreur s’est produite. Le Worker est-il à jour ?");
  }

  /* ---------- HS-net (ritten kiezen) ---------- */
  function net() {
    if (NETP) return NETP;
    NETP = new Promise(function (res, rej) {
      if (window.HS && HS.net) return res();
      var s = document.createElement("script"); s.src = "hs-net.js?v=20261217j"; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    }).then(function () { return HS.net.load(); });
    NETP.catch(function () { NETP = null; });
    return NETP;
  }
  function stName(id, f) { var s = HS.net.st(id); return s ? (f ? s.nf || s.n : s.n) : id; }
  function stFind(q) { q = String(q || "").trim().toLowerCase(); if (!q) return null; var S = (HS.net.get() || {}).st || []; return S.filter(function (s) { return (s.n || "").toLowerCase() === q || (s.nf || "").toLowerCase() === q; })[0] || null; }
  function endSt(i) { return i.k === "rit" ? { id: i.b, n: i.bn, nf: i.bnf } : { id: i.a, n: i.an, nf: i.anf }; }
  function iName(i, end) { var x = end ? endSt(i) : { n: i.an, nf: i.anf }; return F() ? x.nf || x.n : x.n; }

  /* ---------- venster ---------- */
  function shell() {
    if ($("pld")) return;
    var st = document.createElement("style");
    st.textContent = "#pld .plm{overflow:auto;padding:18px 22px 26px;display:flex;flex-direction:column;gap:16px;min-height:0}" +
      "#pld .pldb{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#pld .pldb h3{margin:0;font-size:19px;font-weight:800;flex:1;min-width:12ch}#pld .pldb button{min-height:42px}" +
      "#pld .plin{display:flex;flex-direction:column;gap:8px}#pld .plin h4,#pld .plsec h4{margin:0;font-size:13px;color:var(--dm);font-weight:700}" +
      "#pld .plq{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;border-radius:14px;padding:11px 13px;background:#0b1530;border:1px solid var(--ln)}" +
      "#pld .plq .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-weight:900;transform:skewX(-14deg)}#pld .plq .ic span{transform:skewX(14deg)}" +
      "#pld .plq.r .ic{background:#ff4136;color:#fff}#pld .plq.y .ic{background:#ffb020;color:#1d1203}#pld .plq.b .ic{background:#2b4a85;color:#fff}#pld .plq b{display:block;font-size:14.5px}#pld .plq small{display:block;color:var(--dm);font-size:12.5px}" +
      "#pld .plq .qa{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}" +
      "#pld .plc{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}" +
      "#pld .pc{background:#0b1530;border:1px solid var(--ln);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px}#pld .pc.y{border-color:rgba(255,201,23,.55)}#pld .pc.r{border-color:rgba(255,65,54,.6)}" +
      "#pld .pc h5{margin:0;font-size:16px;font-weight:800}#pld .pc h5 small{font:600 12.5px 'IBM Plex Mono',ui-monospace,monospace;color:var(--dm);margin-left:6px}#pld .pc .ps{font-size:12.5px;color:var(--dm)}" +
      "#pld .pst{font-size:13px;border-radius:10px;padding:7px 10px}#pld .pst.y{background:rgba(255,201,23,.12);color:#ffd84d}#pld .pst.r{background:rgba(255,65,54,.14);color:#ff8a80}#pld .pst.g{background:rgba(31,211,138,.12);color:#5fe5ad}" +
      "#pld ol.pli{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}#pld ol.pli li{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:13.5px;padding:6px 9px;border-radius:10px;background:rgba(255,255,255,.035)}" +
      "#pld ol.pli li.dn{opacity:.5}#pld ol.pli li.nw{box-shadow:inset 3px 0 #ffc917}#pld ol.pli li.pz{color:#ffcf70}#pld ol.pli li.rs{color:#cfd9ef;font-style:italic}#pld ol.pli .tm{font:600 12.5px 'IBM Plex Mono',ui-monospace,monospace;color:#cfd9ef}" +
      "#pld ol.pli .x{width:30px;height:30px;padding:0;border-radius:9px;font-size:13px}#pld .pc .pa{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}#pld .pc .pa button{font-size:13.5px}" +
      "#pld .plg{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--dm);border-top:1px solid var(--ln);padding-top:8px}#pld .plg span{font-family:'IBM Plex Mono',ui-monospace,monospace;color:#cfd9ef;margin-right:6px}" +
      "#pld .pce{border:1px dashed #2c4581;border-radius:18px;padding:14px;display:grid;place-items:center;text-align:center;color:var(--dm);min-height:120px;background:transparent;font:inherit;cursor:pointer}#pld .pce b{display:block;color:#cfe0ff;font-size:15px}" +
      "#pld .plsec{display:flex;flex-direction:column;gap:10px;border:1px solid var(--ln);border-radius:16px;padding:14px;background:#081022}" +
      "#pld .pltab{display:flex;gap:6px;flex-wrap:wrap}#pld .pltab button[aria-pressed=true]{background:#2b4a85;border-color:#4d7cff;color:#fff}" +
      "#pld .plrow{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}#pld .plrow .abf{flex:1 1 160px}#pld .plrow input{width:100%;max-width:none}" +
      "#pld .pldp{display:flex;flex-direction:column;gap:5px;max-height:320px;overflow:auto}#pld .pldp button{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:10px;align-items:center;text-align:left;padding:9px 11px;border-radius:11px}" +
      "#pld .pldp button .tm{font:600 14px 'IBM Plex Mono',ui-monospace,monospace;color:#ffc917}#pld .pldp button .sp{background:#ffc917;color:#0b1630;border-radius:6px;padding:0 7px;font:700 12.5px 'IBM Plex Mono',ui-monospace,monospace}#pld .pldp button.x{opacity:.5;text-decoration:line-through}" +
      "#pld .plch{display:flex;gap:6px;flex-wrap:wrap}#pld .plch button{font-size:13px;border-radius:999px;padding:6px 12px}#pld .plch button[aria-pressed=true]{background:#1f4e8c;border-color:#4d7cff;color:#fff}" +
      "#pld .plw{font-size:12.5px;color:#ffcf70;padding:0 0 0 56px}#pld .plw.bad{color:#ff8a80;font-weight:600}" +
      "#pld .plpers{display:flex;gap:6px;flex-wrap:wrap}#pld .plpers button{border-radius:12px;padding:8px 12px;font-size:13.5px;text-align:left}#pld .plpers button small{display:block;color:var(--dm);font-size:11.5px}#pld .plpers button[aria-pressed=true]{background:#1f4e8c;border-color:#4d7cff}" +
      "@media(max-width:700px){#pld .plm{padding:14px}#pld .plq{grid-template-columns:auto minmax(0,1fr)}#pld .plq .qa{grid-column:1/-1;justify-content:flex-start}#pld .plw{padding-left:0}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog");
    d.id = "pld"; d.className = "abx"; d.setAttribute("aria-labelledby", "pltt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="pltt">' + T("Planning", "Planification") + '</h2><p>' + T("Diensten plannen en bijsturen. Collega’s zien hun dienst in HS In dienst.", "Planifier et réguler les services. Les collègues voient leur service dans CFH En service.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div>' +
      '<button type="button" class="abclose" id="pldx" aria-label="Sluiten / Fermer">✕</button></header><div class="plm" id="plm"></div>';
    document.body.appendChild(d);
    $("pldx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); draw(); }; });
    d.addEventListener("close", function () { clearInterval(POLL); POLL = 0; });
    $("plm").addEventListener("click", click);
    $("plm").addEventListener("change", change);
    $("plm").addEventListener("input", function (e) { if (e.target.id === "plx" && ED) ED.x = e.target.value; });
  }
  function open() {
    if (!unl) return;
    shell(); var d = $("pld"); if (!d.open) d.showModal();
    if (!DAY) DAY = today(); VIEW = "ov"; ED = null; MSG = "";
    load(); pers(); net().catch(function () {});
    clearInterval(POLL); POLL = setInterval(function () { if (!document.hidden && VIEW === "ov") load(); }, 30000);
  }
  function load() {
    if (!LIST) draw();
    return api({ op: "list", d: DAY }).then(function (j) {
      if (!j.ok) { MSG = errTx(j); BAD = true; LIST = LIST || []; draw(); return; }
      LIST = j.list || []; INBOX = j.inbox || []; NOW = j.now || Date.now(); if (VIEW === "ov") draw();
      if (window.dzRooster) dzRooster(INBOX);
    }).catch(function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion avec le Worker."); BAD = true; LIST = LIST || []; draw(); });
  }
  function pers() {
    if (PERS) return;
    fetch(TRAIN_API + "?hspers=1", { method: "POST", body: JSON.stringify({ op: "list", token: TOK }) }).then(function (r) { return r.json(); })
      .then(function (j) { PERS = (j && j.list) || []; if (VIEW === "ed") draw(); }).catch(function () { PERS = []; });
  }
  function msgH() { return MSG ? '<p class="abmsg' + (BAD ? " bad" : "") + '" role="status">' + esc(MSG) + '</p>' : ''; }
  function draw() { var E = $("plm"); if (!E) return; E.innerHTML = VIEW === "ed" && ED ? editor() : overview(); }

  /* ---------- overzicht ---------- */
  function state(v) { // wat er speelt bij deze dienst
    var p = v.pend, q = v.req, now = Date.now();
    if (q && q.st === "open") return ["r", W("Vraagt bijsturing: ", "Demande une régulation : ") + whyTx(q.why) + (q.x ? " · “" + q.x + "”" : "") + " · " + W("terugval ", "repli ") + hm(q.fb) + (now > q.fb ? W(" (voorbij)", " (passé)") : "")];
    if (p && p.st === "nok") return ["r", W("Niet akkoord: ", "Pas d’accord : ") + whyTx(p.why) + (p.x ? " · “" + p.x + "”" : "") + W(" · oude dienst geldt", " · l’ancien service reste valable")];
    if (p && p.st === "open") { var late = now - p.t > 15 * 6e4 || firstChg(v) - now < 5 * 6e4; return ["y", (late ? W("Nog niet gezien", "Pas encore vu") : W("Bijgestuurd, wacht op akkoord", "Régulé, en attente d’accord")) + W(" · sinds ", " · depuis ") + hm(p.t)]; }
    if (p && p.st === "ok" && now - p.at < 60 * 6e4) return ["g", W("Akkoord om ", "Accord à ") + hm(p.at)];
    if (q && q.st === "done" && now - q.rsp < 60 * 6e4) return ["g", q.keep ? W("Aanvraag beantwoord: geen wijziging", "Demande traitée : pas de changement") : W("Aanvraag beantwoord met bijsturing", "Demande traitée par une régulation")];
    return null;
  }
  function firstChg(v) { var p = v.pend; if (!p || !p.items) return Infinity; var o = JSON.stringify; for (var i = 0; i < p.items.length; i++) if (!v.items[i] || o(v.items[i]) !== o(p.items[i])) return p.items[i].t0; return Infinity; }
  function rows(items, other, lock) {
    var now = Date.now(), o = JSON.stringify, oth = (other || []).map(o);
    return '<ol class="pli">' + items.map(function (i, k) {
      var cls = (i.t1 < now && DAY === today() ? "dn " : "") + (other && oth.indexOf(o(i)) < 0 ? "nw " : "") + (i.k === "pz" ? "pz" : i.k === "res" ? "rs" : "");
      var tx = i.k === "rit" ? '<b>' + esc((i.c ? i.c + " " : "") + i.nr) + '</b> ' + esc(iName(i)) + ' → ' + esc(iName(i, true)) + (i.sp ? ' · ' + W("spoor ", "voie ") + esc(i.sp) : '')
        : i.k === "pz" ? W("Pauze", "Pause") + ' · ' + esc(iName(i)) + ' · ' + Math.round((i.t1 - i.t0) / 6e4) + ' min'
        : W("Reserve", "Réserve") + ' · ' + esc(iName(i)) + ' · ' + W("tot ", "jusqu’à ") + hm(i.t1);
      var del = lock === "ed" ? (ED && ED.bij && i.t0 <= now ? '<span aria-label="vast">🔒</span>' : '<button type="button" class="x" data-del="' + k + '" aria-label="' + esc(W("Weghalen", "Retirer")) + '">✕</button>') : '';
      return '<li class="' + cls.trim() + '"><span class="tm">' + hm(i.t0) + '</span><span>' + tx + '</span>' + del + '</li>' + (lock === "ed" ? warn(items, k) : '');
    }).join("") + '</ol>';
  }
  function card(v) {
    var s = state(v), p = v.pend, q = v.req, show = p && p.st === "open" && p.items ? p.items : v.items;
    var h = '<div class="pc ' + (s ? s[0] : "") + '"><h5>' + esc(v.nm) + '<small>' + esc(v.pid) + '</small></h5><div class="ps">' + esc(fnTx(v.fn)) + ' · ' + hm(v.items[0].t0) + '–' + hm(v.items[v.items.length - 1].t1) + '</div>' +
      (s ? '<div class="pst ' + s[0] + '">' + esc(s[1]) + '</div>' : '') + rows(show, p && p.st === "open" ? v.items : null) +
      '<div class="pa">' + (ADM() || DAY === today() ? '<button type="button" data-ed="' + esc(v.pid) + '">' + esc(DAY === today() ? W("Bijsturen", "Réguler") : W("Bewerken", "Modifier")) + '</button>' : '') +
      (q && q.st === "open" ? '<button type="button" data-keep="' + esc(v.pid) + '">' + esc(W("Geen wijziging", "Pas de changement")) + '</button>' : '') +
      '<button type="button" data-log="' + esc(v.pid) + '" aria-expanded="' + !!OPENLOG[v.pid] + '">' + esc(W("Logboek", "Journal")) + '</button></div>';
    if (OPENLOG[v.pid]) h += '<div class="plg">' + (v.log || []).slice(0, 12).map(function (l) { return '<div><span>' + hm(l.t) + '</span>' + esc(logTx(l)) + '</div>'; }).join("") + '</div>';
    return h + '</div>';
  }
  function logTx(l) { var M = { plan: ["gepland", "planifié"], wijz: ["aangepast", "modifié"], bij: ["bijgestuurd", "régulé"], ok: ["akkoord", "d’accord"], nok: ["niet akkoord", "pas d’accord"], req: ["bijsturing gevraagd", "régulation demandée"], keep: ["geen wijziging", "pas de changement"] }, m = M[l.a]; return (m ? W(m[0], m[1]) : l.a) + (l.x && l.a !== "ok" ? " · " + l.x : ""); }
  function overview() {
    var t = today(), h = '<div class="pldb"><button type="button" data-day="-1" aria-label="' + esc(W("Vorige dag", "Jour précédent")) + '">‹</button><h3>' + esc(dayTx(DAY)) + '</h3>' +
      (DAY !== t ? '<button type="button" data-day="0">' + esc(W("Vandaag", "Aujourd’hui")) + '</button>' : '') + '<button type="button" data-day="1" aria-label="' + esc(W("Volgende dag", "Jour suivant")) + '">›</button>' +
      (DAY >= t && ADM() ? '<button type="button" class="abnew" data-new="1">+ ' + esc(W("Dienst plannen", "Planifier un service")) + '</button>' : '') + '</div>' + msgH();
    var IN = INBOX.map(function (v) { var s = state(v); if (!s || s[0] === "g") return ""; var q = v.req && v.req.st === "open";
      return '<div class="plq ' + (s[0] === "y" ? "y" : "r") + '"><span class="ic"><span>' + (q ? "!" : s[0] === "y" ? "?" : "×") + '</span></span><span><b>' + esc(v.nm) + ' · ' + esc(v.pid) + '</b><small>' + esc(s[1]) + (q && v.req.wh && v.req.wh.st ? ' · ' + esc(W("nu: ", "maintenant : ") + v.req.wh.st + (v.req.wh.tr ? " · " + v.req.wh.tr : "")) : '') + '</small></span>' +
        '<span class="qa"><button type="button" class="' + (q ? "abnew" : "") + '" data-ed="' + esc(v.pid) + '" data-d="' + esc(v.d) + '">' + esc(W("Bijsturen", "Réguler")) + '</button>' + (q ? '<button type="button" data-keep="' + esc(v.pid) + '" data-d="' + esc(v.d) + '">' + esc(W("Geen wijziging", "Pas de changement")) + '</button>' : '') + '</span></div>'; }).join("");
    if (IN) h += '<section class="plin" aria-label="' + esc(W("Postbak", "À traiter")) + '"><h4>' + esc(W("Wacht op jou (vandaag)", "En attente (aujourd’hui)")) + '</h4>' + IN + '</section>';
    if (LIST === null) return h + '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    var L = LIST.slice().sort(function (a, b) { return (a.items[0] || {}).t0 - (b.items[0] || {}).t0; });
    h += '<div class="plc">' + L.map(card).join("") + (DAY >= t && ADM() ? '<button type="button" class="pce" data-new="1"><span><b>+ ' + esc(W("Dienst plannen", "Planifier un service")) + '</b>' + esc(L.length ? W("voor een andere collega", "pour un autre collègue") : W("Nog niemand ingepland op deze dag.", "Personne n’est encore planifié ce jour-là.")) + '</span></button>' : '') + '</div>';
    if (!L.length && DAY < t) h += '<p class="abnote">' + esc(W("Geen diensten op deze dag.", "Aucun service ce jour-là.")) + '</p>';
    return h;
  }

  /* ---------- dienst samenstellen / bijsturen ---------- */
  function edit(pid, d) {
    if (d && d !== DAY) DAY = d;
    var v = pid && (LIST || []).concat(INBOX).filter(function (x) { return x.pid === pid && x.d === DAY; })[0];
    var base = v ? (v.pend && v.pend.st === "open" && v.pend.items ? v.pend.items : v.items) : [];
    ED = { pid: v ? v.pid : "", nm: v ? v.nm : "", rev: v ? v.rev : 0, items: JSON.parse(JSON.stringify(base)), bij: !!(v && DAY === today()), had: !!v, x: "" };
    ADD = { k: "rit", st: "", tm: "", deps: null, pick: null, dur: 30, t1: "" }; addDefaults();
    VIEW = "ed"; MSG = ""; BAD = false; draw(); net().then(function () { if (VIEW === "ed") { addDefaults(); draw(); } }).catch(function () { MSG = W("HS-net kon niet laden.", "Le réseau CFH n’a pas pu être chargé."); BAD = true; draw(); });
  }
  function last() { return ED.items[ED.items.length - 1] || null; }
  function hhmm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function at(tm) { return new Date(DAY + "T" + (tm || "00:00")).getTime(); }
  function addDefaults() { var l = last(); if (l) { var e = endSt(l); ADD.st = F() ? e.nf || e.n : e.n; ADD.tm = hhmm(l.t1); } else { ADD.tm = ADD.tm || (DAY === today() ? hhmm(Date.now() + 10 * 6e4) : "06:00"); } ADD.deps = null; ADD.pick = null; if (ADD.st && window.HS && HS.net && HS.net.get()) deps(); }
  function deps() {
    var s = stFind(ADD.st); if (!s) { ADD.deps = []; return; }
    var D = HS.net.departures(s.id, new Date(at(ADD.tm)), 14) || [];
    ADD.deps = D.filter(function (e) { return !e.pass && !e.np && e.trip && e.trip.stops; }).slice(0, 12);
  }
  function warn(items, k) {
    if (!k) return ""; var p = items[k - 1], c = items[k], pe = endSt(p).id, gap = Math.round((c.t0 - p.t1) / 6e4);
    if (c.t0 < p.t1) return '<li class="plw bad">⚠ ' + esc(W("Valt over het vorige onderdeel heen.", "Chevauche l’élément précédent.")) + '</li>';
    if (pe && c.a && pe !== c.a) return '<li class="plw">⚠ ' + esc(W("Sluit niet aan: ", "Ne se suit pas : ") + iName(p, true) + " ≠ " + iName(c)) + '</li>';
    if (p.k === "rit" && c.k === "rit" && gap < 3) return '<li class="plw">⚠ ' + esc(W("Krappe overstap: ", "Correspondance courte : ") + gap + " min") + '</li>';
    if (gap > 60 && c.k === "rit" && p.k === "rit") return '<li class="plw">ℹ ' + esc(W(gap + " min zonder pauze of reserve.", gap + " min sans pause ni réserve.")) + '</li>';
    return "";
  }
  function editor() {
    var v = (LIST || []).filter(function (x) { return x.pid === ED.pid; })[0];
    var h = '<div class="pldb"><button type="button" data-back="1">‹ ' + esc(W("Overzicht", "Aperçu")) + '</button><h3>' + esc(ED.had ? (ED.bij ? W("Bijsturen", "Réguler") : W("Dienst bewerken", "Modifier le service")) : W("Dienst plannen", "Planifier un service")) + ' · ' + esc(dayTx(DAY)) + '</h3></div>';
    if (ED.bij) h += '<p class="abmsg">' + esc(W("Wat al gereden is (🔒) blijft staan. De collega krijgt de wijziging in HS In dienst en zegt Akkoord of Niet akkoord; tot dan geldt de oude dienst.", "Ce qui a déjà roulé (🔒) reste. Le collègue reçoit la modification dans CFH En service et répond D’accord ou Pas d’accord ; d’ici là, l’ancien service reste valable.")) + '</p>';
    // collega
    if (!ED.had) {
      var P = (PERS || []).slice().sort(function (a, b) { return (b.tr ? 1 : 0) - (a.tr ? 1 : 0) || a.pid.localeCompare(b.pid); }), taken = (LIST || []).map(function (x) { return x.pid; });
      h += '<section class="plsec"><h4>' + esc(W("Collega", "Collègue")) + '</h4>' + (PERS === null ? '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>' : P.length ? '<div class="plpers">' + P.map(function (p) {
        var busy = taken.indexOf(p.pid) >= 0; return '<button type="button" data-pid="' + esc(p.pid) + '" aria-pressed="' + (ED.pid === p.pid) + '"' + (busy ? ' disabled title="' + esc(W("Heeft al een dienst op deze dag", "A déjà un service ce jour-là")) + '"' : '') + '>' + esc(p.nm) + '<small>' + esc(p.pid + " · " + fnTx(p.fn)) + (busy ? " · " + esc(W("al ingepland", "déjà planifié")) : "") + '</small></button>'; }).join("") + '</div>' : '<p class="abnote">' + esc(W("Nog niemand in het register. Voeg collega’s toe bij HS-personeel.", "Personne dans le registre. Ajoute des collègues dans Personnel CFH.")) + '</p>') + '</section>';
    } else h += '<section class="plsec"><h4>' + esc(W("Collega", "Collègue")) + '</h4><b>' + esc(ED.nm) + ' · ' + esc(ED.pid) + '</b></section>';
    // onderdelen
    h += '<section class="plsec"><h4>' + esc(W("Dienst", "Service")) + (ED.items.length ? ' · ' + hm(ED.items[0].t0) + '–' + hm(last().t1) : '') + '</h4>' + (ED.items.length ? rows(ED.items, v && ED.bij ? v.items : null, "ed") : '<p class="abnote">' + esc(W("Nog leeg. Voeg hieronder ritten, pauzes of reserve toe.", "Encore vide. Ajoute ci-dessous des trains, des pauses ou de la réserve.")) + '</p>') + '</section>';
    // toevoegen
    var net0 = window.HS && HS.net && HS.net.get(), S = net0 ? (net0.st || []) : [];
    h += '<section class="plsec"><h4>' + esc(W("Toevoegen", "Ajouter")) + '</h4><div class="pltab" role="group">' + [["rit", W("Rit", "Train")], ["pz", W("Pauze", "Pause")], ["res", W("Reserve", "Réserve")]].map(function (x) { return '<button type="button" data-k="' + x[0] + '" aria-pressed="' + (ADD.k === x[0]) + '">' + esc(x[1]) + '</button>'; }).join("") + '</div>' +
      '<datalist id="plstl">' + S.map(function (s) { return '<option value="' + esc(F() ? s.nf || s.n : s.n) + '">'; }).join("") + '</datalist>';
    if (!net0) h += '<p class="abnote">' + T("HS-net laden…", "Chargement du réseau…") + '</p>';
    else if (ADD.k === "rit") {
      h += '<div class="plrow"><label class="abf"><span>' + esc(W("Vanaf station", "Depuis la gare")) + '</span><input id="plst" list="plstl" autocomplete="off" value="' + esc(ADD.st) + '"></label><label class="abf" style="flex:0 1 130px"><span>' + esc(W("Vanaf", "À partir de")) + '</span><input id="pltm" type="time" value="' + esc(ADD.tm) + '"></label></div>';
      if (ADD.pick) {
        var e = ADD.pick, tr = e.trip, nx = tr.stops.slice(e.j + 1).filter(function (x) { return !x.ps; });
        h += '<p class="abmsg">' + esc(W("Uitstappen in:", "Descendre à :")) + ' <b>' + esc(HS.net.lab(e.line, F())) + ' ' + esc(e.nr) + '</b> · ' + hm(e.pt) + '</p><div class="plch">' + nx.map(function (x, i) { return '<button type="button" data-off="' + i + '">' + esc(stName(x.s, F())) + ' · ' + hm(HS.net.ms(tr, x.arr)) + '</button>'; }).join("") + '<button type="button" data-unpick="1">' + esc(W("Andere rit", "Autre train")) + '</button></div>';
      } else if (ADD.st && !stFind(ADD.st)) h += '<p class="abnote bad">' + esc(W("Station niet gevonden. Kies het uit de lijst.", "Gare introuvable. Choisis-la dans la liste.")) + '</p>';
      else if (ADD.deps) h += ADD.deps.length ? '<div class="pldp">' + ADD.deps.map(function (e, i) { return '<button type="button" data-dep="' + i + '"' + (e.x ? ' class="x"' : '') + '><span class="tm">' + hm(e.pt) + '</span><span><b>' + esc(HS.net.lab(e.line, F()) + " " + e.nr) + '</b> → ' + esc(stName(e.dest, F())) + (e.x ? ' · ' + esc(W("rijdt niet", "supprimé")) : '') + '</span>' + (e.tr ? '<span class="sp">' + esc(e.tr) + '</span>' : '<span></span>') + '</button>'; }).join("") + '</div>' : '<p class="abnote">' + esc(W("Geen vertrekken gevonden rond deze tijd.", "Aucun départ trouvé vers cette heure.")) + '</p>';
    } else {
      var l = last(), dflt = l ? iName(l, true) : "";
      h += '<div class="plrow"><label class="abf"><span>' + esc(W("Station", "Gare")) + '</span><input id="plst" list="plstl" autocomplete="off" value="' + esc(ADD.st || dflt) + '"></label><label class="abf" style="flex:0 1 130px"><span>' + esc(W("Van", "De")) + '</span><input id="pltm" type="time" value="' + esc(ADD.tm) + '"></label>' +
        (ADD.k === "pz" ? '<label class="abf" style="flex:0 1 110px"><span>' + esc(W("Minuten", "Minutes")) + '</span><input id="pldur" type="number" min="5" max="180" inputmode="numeric" value="' + esc(ADD.dur) + '"></label>' : '<label class="abf" style="flex:0 1 130px"><span>' + esc(W("Tot", "À")) + '</span><input id="plt1" type="time" value="' + esc(ADD.t1) + '"></label>') +
        '<button type="button" class="abnew" data-addx="1">+ ' + esc(ADD.k === "pz" ? W("Pauze", "Pause") : W("Reserve", "Réserve")) + '</button></div>';
    }
    h += '</section>';
    if (ED.bij) h += '<label class="abf"><span>' + esc(W("Toelichting voor de collega (optioneel)", "Explication pour le collègue (facultatif)")) + '</span><input id="plx" maxlength="140" value="' + esc(ED.x) + '" placeholder="' + esc(W("bijv. 3008 rijdt niet door de storing", "p. ex. le 3008 est supprimé à cause de la perturbation")) + '"></label>';
    h += msgH() + '<div class="abacts"><div class="abside">' + (ED.had && DAY > today() && ADM() ? '<button type="button" class="psb del" data-rm="1">' + esc(W("Dienst verwijderen", "Supprimer le service")) + '</button>' : '') + '</div><button type="button" data-back="1">' + esc(W("Annuleren", "Annuler")) + '</button><button type="button" class="abme" data-save="1"' + (!ED.pid || !ED.items.length ? ' disabled' : '') + '>' + esc(ED.bij ? W("Bijsturen en versturen", "Réguler et envoyer") : W("Opslaan", "Enregistrer")) + '</button></div>';
    return h;
  }
  function addRit(e, k) {
    var tr = e.trip, nx = tr.stops.slice(e.j + 1).filter(function (x) { return !x.ps; }), x = nx[k]; if (!x) return;
    var a = tr.stops[e.j].s;
    ED.items.push({ k: "rit", nr: String(e.nr || ""), c: HS.net.catTx(e.line.cat, false) || "", a: a, an: stName(a, false), anf: stName(a, true), b: x.s, bn: stName(x.s, false), bnf: stName(x.s, true), t0: e.pt, t1: HS.net.ms(tr, x.arr), sp: String(e.tr || "") });
    ED.items.sort(function (p, q) { return p.t0 - q.t0; }); addDefaults(); MSG = ""; draw();
  }
  function addX() {
    var s = stFind(($("plst") || {}).value), t0 = at(($("pltm") || {}).value), t1 = ADD.k === "pz" ? t0 + Math.max(5, Math.min(180, +($("pldur") || {}).value || 30)) * 6e4 : at(($("plt1") || {}).value);
    if (!s) { MSG = W("Kies een station uit de lijst.", "Choisis une gare dans la liste."); BAD = true; draw(); return; }
    if (!(t1 > t0)) { MSG = W("De eindtijd moet na de begintijd liggen.", "L’heure de fin doit suivre l’heure de début."); BAD = true; draw(); return; }
    ED.items.push({ k: ADD.k, a: s.id, an: s.n, anf: s.nf || s.n, t0: t0, t1: t1 }); ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ADD.k = "rit"; addDefaults(); MSG = ""; draw();
  }
  function save() {
    var b = $("pld").querySelector("[data-save]"); if (b) b.disabled = true;
    api({ op: "save", d: DAY, pid: ED.pid, rev: ED.rev, items: ED.items, x: ED.x }).then(function (j) {
      if (j.ok) { MSG = j.bij ? W("Bijgestuurd. " + ED.nm + " krijgt de wijziging in HS In dienst.", "Régulé. " + ED.nm + " reçoit la modification dans CFH En service.") : W("Dienst opgeslagen.", "Service enregistré."); BAD = false; VIEW = "ov"; ED = null; load(); return; }
      MSG = errTx(j); BAD = true; if (j.error === "rev" && j.cur) { ED.rev = j.cur.rev; } draw();
    }).catch(function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion avec le Worker."); BAD = true; draw(); });
  }
  function click(e) {
    var b = e.target.closest("button"); if (!b) return; var ds = b.dataset;
    if (ds.day) { DAY = ds.day === "0" ? today() : addDay(DAY, +ds.day); LIST = null; MSG = ""; draw(); load(); return; }
    if (ds.new) { if (ADM()) edit("", DAY >= today() ? DAY : today()); return; }
    if (ds.ed) { edit(ds.ed, ds.d); return; }
    if (ds.log) { OPENLOG[ds.log] = !OPENLOG[ds.log]; draw(); return; }
    if (ds.keep) { var v = (LIST || []).concat(INBOX).filter(function (x) { return x.pid === ds.keep && x.d === (ds.d || DAY); })[0]; if (!v) return; b.disabled = true;
      api({ op: "keep", d: v.d, pid: v.pid, rev: v.rev }).then(function (j) { MSG = j.ok ? W("Beantwoord: " + v.nm + " volgt de oorspronkelijke dienst.", "Répondu : " + v.nm + " suit son service d’origine.") : errTx(j); BAD = !j.ok; load(); }); return; }
    if (ds.back) { VIEW = "ov"; ED = null; MSG = ""; draw(); load(); return; }
    if (!ED) return;
    if (ds.pid) { ED.pid = ds.pid; ED.nm = ((PERS || []).filter(function (p) { return p.pid === ds.pid; })[0] || {}).nm || ds.pid; draw(); return; }
    if (ds.del) { ED.items.splice(+ds.del, 1); addDefaults(); draw(); return; }
    if (ds.k) { ADD.k = ds.k; if (ds.k !== "rit") { var l = last(); ADD.st = l ? iName(l, true) : ADD.st; ADD.tm = l ? hhmm(l.t1) : ADD.tm; ADD.t1 = l ? hhmm(l.t1 + 2 * 36e5) : ""; } else addDefaults(); draw(); return; }
    if (ds.dep) { ADD.pick = ADD.deps[+ds.dep]; draw(); return; }
    if (ds.unpick) { ADD.pick = null; draw(); return; }
    if (ds.off) { addRit(ADD.pick, +ds.off); return; }
    if (ds.addx) { addX(); return; }
    if (ds.save) { save(); return; }
    if (ds.rm) { if (Date.now() - ARM > 4000) { ARM = Date.now(); b.textContent = W("Zeker? Tik nogmaals", "Sûr ? Appuie encore"); return; } ARM = 0;
      api({ op: "del", d: DAY, pid: ED.pid, rev: ED.rev }).then(function (j) { MSG = j.ok ? W("Dienst verwijderd.", "Service supprimé.") : errTx(j); BAD = !j.ok; if (j.ok) { VIEW = "ov"; ED = null; } load(); draw(); }); return; }
  }
  function change(e) {
    if (!ED || !ADD) return; var id = e.target.id;
    if (id === "plst") ADD.st = e.target.value; else if (id === "pltm") ADD.tm = e.target.value; else if (id === "pldur") ADD.dur = e.target.value; else if (id === "plt1") ADD.t1 = e.target.value; else return;
    if (ADD.k === "rit" && (id === "plst" || id === "pltm")) { ADD.pick = null; if (window.HS && HS.net && HS.net.get()) deps(); draw(); var f = $(id); if (f && id === "pltm") f.focus(); }
  }
  window.HSPlanning = { open: open, edit: function (pid, d) { open(); edit(pid, d); }, load: load };
})();
