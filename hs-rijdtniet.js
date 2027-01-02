/* HS – rijdt de rit? Labels, kaart en keuzevenster (Was / Wordt) voor echte ritten in de planning.
   De Worker kijkt elke paar minuten bij NS (trein) en Transitous (bus, tram, metro, veer) en stelt bij uitval één vraag per rit (HsKern "rsvr").
   Gebruikt in HS In dienst (de collega kiest, hs-rooster.js) en in de Planning (de bijsturing, hs-planning.js).
   HSRijdt.set(live, vr) na elke keer laden; .stand(i) = stand van een rit; .chip(i) = label; .kaart(q) = kaart voor de collega; .open(q, cfg) = het venster.
   Alles staat in drie talen in dit bestand en krijgt de klasse notr: de vertaallaag blijft eraf. Geen gegevens = "nog niet bekend", nooit gegokt. */
(function () {
  "use strict";
  var X = {
    nl: { ok: "op tijd", x: "rijdt niet", nd: "nog niet bekend", kr: "overstap krap", sp: "spoor", pr: "perron", titel: "{r} van {t} rijdt niet", naar: "naar {b}", volg: "volgens {s}", kies: "Kies wat je doet", nog: "Nog {n} min, daarna beslist de bijsturing mee.", ook: "De bijsturing heeft de vraag ook gekregen.",
      wat: "Wat doe je?", watb: "Wat doe je met de dienst van {n}?", later: "Volgende {v} nemen", lt: { trein: "trein", bus: "bus", tram: "tram", metro: "metro", veer: "veer" }, route: "Andere route", reserve: "Reserve in {s}", weg: "Rit laten vervallen",
      om: "{r} om {t}", dan: "daarna {x}", wacht: "Wachten tot {t} op een nieuwe opdracht", rest: "De rest van je dienst blijft staan", restb: "De rest van de dienst blijft staan", ml: "{n} min later klaar", me: "{n} min eerder klaar", ze: "zelfde eindtijd", sn: "sluit niet aan",
      was: "Was", wordt: "Wordt", zo: "Zo doen", zob: "Zo bijsturen", zelf: "Zelf aanpassen", sluit: "Sluiten", bezig: "Bezig…", gek: "Gekozen: {k}", aang: "Je dienst is aangepast. De bijsturing ziet het.", anders: "Toch iets anders", res: "Reserve", pz: "Pauze", tot: "tot {t}", leeg: "Geen ritten meer",
      klaarb: "Bijgestuurd: {k}. {n} krijgt een melding en bevestigt in HS In dienst.", klaarz: "Bijgestuurd: {k}.",
      e: { al: "Deze vraag is al afgehandeld.", oud: "De keuzes zijn net vernieuwd. Kijk nog even en kies opnieuw.", voorbij: "Die rit is al vertrokken. Kies iets anders.", pend: "Er loopt al een bijsturing voor deze dienst.", anders: "De dienst is intussen aangepast. De keuzes worden vernieuwd.", weg: "Deze rit staat niet meer in de dienst.", rol: "Dat mag je niet.", x: "Niet gelukt. Probeer het opnieuw." },
      qw: "wacht op keuze van de collega, nog {n} min", qe: "de collega heeft nog niet gekozen", koos: "{n} koos: {k}", zk: "Zelf kiezen", ki: "Kiezen", prima: "Prima", aanp: "Aanpassen" },
    fr: { ok: "à l’heure", x: "supprimé", nd: "pas encore connu", kr: "correspondance courte", sp: "voie", pr: "quai", titel: "{r} de {t} est supprimé", naar: "vers {b}", volg: "selon {s}", kies: "Choisis ce que tu fais", nog: "Encore {n} min, ensuite la régulation décide avec toi.", ook: "La régulation a aussi reçu la question.",
      wat: "Que fais-tu ?", watb: "Que faire du service de {n} ?", later: "Prendre le {v} suivant", lt: { trein: "train", bus: "bus", tram: "tram", metro: "métro", veer: "bateau" }, route: "Autre itinéraire", reserve: "Réserve à {s}", weg: "Annuler le trajet",
      om: "{r} à {t}", dan: "puis {x}", wacht: "Attendre une nouvelle mission jusqu’à {t}", rest: "Le reste de ton service ne change pas", restb: "Le reste du service ne change pas", ml: "fini {n} min plus tard", me: "fini {n} min plus tôt", ze: "même heure de fin", sn: "ne se suit pas",
      was: "Avant", wordt: "Après", zo: "Faire ainsi", zob: "Réguler ainsi", zelf: "Modifier moi-même", sluit: "Fermer", bezig: "En cours…", gek: "Choisi : {k}", aang: "Ton service est modifié. La régulation le voit.", anders: "Finalement autre chose", res: "Réserve", pz: "Pause", tot: "jusqu’à {t}", leeg: "Plus aucun trajet",
      klaarb: "Régulé : {k}. {n} reçoit une notification et confirme dans CFH En service.", klaarz: "Régulé : {k}.",
      e: { al: "Cette question est déjà réglée.", oud: "Les choix viennent d’être actualisés. Regarde et choisis à nouveau.", voorbij: "Ce trajet est déjà parti. Choisis autre chose.", pend: "Une régulation est déjà en cours pour ce service.", anders: "Le service a changé entre-temps. Les choix sont actualisés.", weg: "Ce trajet n’est plus dans le service.", rol: "Tu n’y es pas autorisé.", x: "Échec. Réessaie." },
      qw: "en attente du choix du collègue, encore {n} min", qe: "le collègue n’a pas encore choisi", koos: "{n} a choisi : {k}", zk: "Choisir moi-même", ki: "Choisir", prima: "Parfait", aanp: "Modifier" },
    de: { ok: "pünktlich", x: "fällt aus", nd: "noch nicht bekannt", kr: "Umstieg knapp", sp: "Gleis", pr: "Steig", titel: "{r} um {t} fällt aus", naar: "nach {b}", volg: "laut {s}", kies: "Wähle, was du machst", nog: "Noch {n} Min., danach entscheidet die Disposition mit.", ook: "Die Disposition hat die Frage auch bekommen.",
      wat: "Was machst du?", watb: "Was passiert mit dem Dienst von {n}?", later: "Nächste Fahrt nehmen ({v})", lt: { trein: "Zug", bus: "Bus", tram: "Tram", metro: "U-Bahn", veer: "Fähre" }, route: "Andere Route", reserve: "Reserve in {s}", weg: "Fahrt entfallen lassen",
      om: "{r} um {t}", dan: "danach {x}", wacht: "Bis {t} auf einen neuen Auftrag warten", rest: "Der Rest deines Dienstes bleibt", restb: "Der Rest des Dienstes bleibt", ml: "{n} Min. später fertig", me: "{n} Min. früher fertig", ze: "gleiche Endzeit", sn: "passt nicht",
      was: "Vorher", wordt: "Nachher", zo: "So machen", zob: "So disponieren", zelf: "Selbst anpassen", sluit: "Schließen", bezig: "Moment…", gek: "Gewählt: {k}", aang: "Dein Dienst ist angepasst. Die Disposition sieht es.", anders: "Doch etwas anderes", res: "Reserve", pz: "Pause", tot: "bis {t}", leeg: "Keine Fahrten mehr",
      klaarb: "Disponiert: {k}. {n} bekommt eine Meldung und bestätigt in HE Im Dienst.", klaarz: "Disponiert: {k}.",
      e: { al: "Diese Frage ist schon erledigt.", oud: "Die Möglichkeiten sind gerade neu. Schau noch einmal und wähle erneut.", voorbij: "Diese Fahrt ist schon weg. Wähle etwas anderes.", pend: "Für diesen Dienst läuft schon eine Disposition.", anders: "Der Dienst wurde inzwischen geändert. Die Möglichkeiten werden erneuert.", weg: "Diese Fahrt steht nicht mehr im Dienst.", rol: "Das darfst du nicht.", x: "Hat nicht geklappt. Versuch es noch einmal." },
      qw: "wartet auf die Wahl des Kollegen, noch {n} Min.", qe: "der Kollege hat noch nicht gewählt", koos: "{n} hat gewählt: {k}", zk: "Selbst wählen", ki: "Wählen", prima: "Passt", aanp: "Anpassen" } };
  var LIVE = {}, VR = [], D = null, O = null;
  function lc() { return window.HS && HS.langCode ? HS.langCode() : "nl"; }
  function L() { return X[lc()] || X.nl; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function f(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function hm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function key(i) { return [i.bt || "ns", i.nr || "", i.t0, i.an || "", i.bn || ""].join("|"); } // zelfde sleutel als rvKey in de Worker
  function naam(i, end) { var fr = lc() === "fr"; return end ? (fr ? i.bnf || i.bn : i.bn) || "" : (fr ? i.anf || i.an : i.an) || ""; }
  function isR(i) { return i.k === "ns" || i.k === "rit" || i.k === "ps"; }
  function rit(i) { var l = L(); if (i.bt) { var b = l.lt[i.bt] || l.lt.bus; return b.charAt(0).toUpperCase() + b.slice(1) + " " + i.nr; } var c = i.c === "HST" && lc() !== "nl" ? "TGV" : i.c || ""; return ((c && String(i.nr).indexOf(c) !== 0 ? c + " " : "") + (i.nr || "")).trim(); }
  function kort(n) { var w = String(n || "").trim().split(/\s+/); return w.length > 1 ? w[0] + " " + w[w.length - 1].charAt(0).toUpperCase() + "." : w[0]; }
  function set(live, vr) { LIVE = live || {}; VR = vr || []; if (O && !O.klaar) { var q = VR.filter(function (x) { return x.id === O.q.id; })[0];
    if (!q || q.st !== "open") { O.err = L().e.al; O.dicht = 1; venster(); } else if (q.n !== O.q.n) { var s = (O.q.opties[O.i] || {}).s, k = q.opties.map(function (o) { return o.s; }).indexOf(s); O.q = q; O.i = k < 0 ? 0 : k; venster(); } } }
  function stand(i) { return i && i.k === "ns" ? LIVE[key(i)] || null : null; }
  function lab(c, t) { return '<span class="rvl' + (c ? " rv-" + c : "") + ' notr">' + esc(t) + '</span>'; }
  /* label in de planning; volg = het volgende onderdeel: haal je dat nog met deze vertraging? */
  function chip(i, volg) {
    if (!i || i.k !== "ns" || i.t1 < Date.now()) return ""; var s = stand(i), l = L(); if (!s || s.k === "nd") return lab("q", l.nd);
    if (s.k === "x") return lab("x", l.x);
    return (s.k === "dl" ? lab("y", "+" + s.d) : lab("", l.ok)) + (s.sp ? lab("w", (i.bt ? l.pr : l.sp) + " " + s.sp) : "") + (s.k === "dl" && volg && isR(volg) && volg.t0 - i.t1 >= 0 && volg.t0 - (i.t1 + s.d * 6e4) < 2 * 6e4 ? lab("y", l.kr) : "");
  }
  function open1(i) { return VR.filter(function (q) { return q.st === "open" && key(q.i) === key(i); })[0] || null; }
  function bron(q) { return q.i.bt ? "Transitous" : "NS"; }
  function min(t) { return Math.max(1, Math.ceil((t - Date.now()) / 6e4)); }
  function ktx(q, o) { var l = L(); return o.s === "later" ? f(l.later, { v: l.lt[q.i.bt || "trein"] }) : o.s === "reserve" ? f(l.reserve, { s: naam(q.i) }) : l[o.s]; }
  function klein(s) { return lc() === "de" ? s : s.charAt(0).toLowerCase() + s.slice(1); }
  function sub(q, o, bij) { var l = L(); if (o.s === "reserve") return f(l.wacht, { t: hm(o.it[0].t1) }); if (o.s === "weg") return bij ? l.restb : l.rest;
    var nw = o.it.filter(function (i) { return isR(i) && q.na.indexOf(key(i)) < 0; }), t = nw.slice(0, 3).map(function (i) { return f(l.om, { r: rit(i), t: hm(i.t0) }); }); return t.length > 1 ? t[0] + ", " + f(l.dan, { x: t.slice(1).join(", ") }) : t[0] || ""; }
  function gevolg(o) { var l = L(); return !o.ok ? lab("y", l.sn) : o.d > 0 ? lab("y", f(l.ml, { n: o.d })) : o.d < 0 ? lab("", f(l.me, { n: -o.d })) : lab("", l.ze); }
  /* kaart bovenaan HS In dienst */
  function kaart(q) {
    var l = L();
    if (q.st === "gekozen") { if (q.wie !== "col") return ""; return '<div class="rvk g notr" role="status"><b>✓ ' + esc(f(l.gek, { k: klein(ktx(q, q.opties[q.keus])) })) + '</b><small>' + esc(l.aang) + '</small><button type="button" data-rk="ask">' + esc(l.anders) + '</button></div>'; }
    return '<div class="rvk notr" role="alert"><b>⛔ ' + esc(f(l.titel, { r: rit(q.i), t: hm(q.i.t0) })) + '</b><small>' + esc(f(l.naar, { b: naam(q.i, true) }) + ", " + f(l.volg, { s: bron(q) })) + '</small><button type="button" class="r" data-rk="rv" data-rv="' + esc(q.id) + '">' + esc(l.kies) + '</button><small>' + esc(q.esc ? l.ook : f(l.nog, { n: min(q.tot) })) + '</small></div>';
  }
  /* regel in de postbak van de Planning: [kleur, tekst, knoppen] */
  function post(q) {
    var l = L(), t = f(l.titel, { r: rit(q.i), t: hm(q.i.t0) });
    return q.st === "gekozen" ? { c: "g", t: t + " · " + f(l.koos, { n: kort(q.nm), k: klein(ktx(q, q.opties[q.keus])) }) + (sub(q, q.opties[q.keus], 1) ? " (" + sub(q, q.opties[q.keus], 1) + ")" : ""), a: l.prima, b: l.aanp }
      : { c: q.esc ? "r" : "y", t: t + " · " + (q.esc ? l.qe : f(l.qw, { n: min(q.tot) })), a: q.esc ? l.ki : l.zk };
  }
  /* voor "Wacht op jou" op het overzicht van HS-Diensten: alleen wat echt bij de bijsturing ligt */
  function dz(vr) { return (vr || []).filter(function (q) { return q.st === "open" && q.esc; }).map(function (q) { return { pid: q.pid, d: q.d, nm: q.nm, req: { st: "open", t: q.esc }, rvq: f(L().titel, { r: rit(q.i), t: hm(q.i.t0) }) }; }); }

  /* ---------- venster met Was en Wordt ---------- */
  function rij(i, c, sn) {
    var l = L(), s = stand(i), op = i.k === "ns" ? (window.HS && HS.opNaam && HS.opNaam(i.op)) || i.op || "" : "";
    var t = isR(i) ? "<b>" + esc(rit(i)) + "</b>" + (op ? ' <i>' + esc(op) + '</i>' : '') + '<small>' + esc(naam(i) + " → " + naam(i, true)) + '</small>' : "<b>" + esc(i.k === "pz" ? l.pz : l.res) + "</b><small>" + esc((naam(i) ? naam(i) + ", " : "") + f(l.tot, { t: hm(i.t1) })) + "</small>";
    return '<li class="' + c + '"><span class="tm">' + hm(i.t0) + '</span><span>' + t + '</span>' + (sn ? lab("y", l.sn) : c === "x" ? lab("x", l.x) : s && s.k !== "nd" && s.k !== "x" ? lab(s.k === "dl" ? "y" : "", s.k === "dl" ? "+" + s.d : l.ok) : "<span></span>") + '</li>';
  }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
  /* zelfde plek? trein en bus hebben andere haltenamen ("Groningen" en "Groningen, Hoofdstation"): dan telt alleen de plaatsnaam */
  function plek(a, b, mix) { if (norm(a) === norm(b)) return true; var p = function (s) { return norm(String(s).split(/[\s,]/)[0]); }; return !!mix && p(a) === p(b); }
  function lijst(I, k0, nw, v) { /* v = waar je staat vóór het eerste onderdeel */ return '<ol>' + I.map(function (i, k) { var p = v, c = k === k0 && !nw ? "x" : nw && nw.indexOf(key(i)) >= 0 ? "n" : ""; v = i;
    var sn = nw && p && (p.t1 > i.t0 || (norm(p.bn || p.an) && norm(i.an) && !plek(p.bn || p.an, i.an, !!p.bt !== !!i.bt))); return rij(i, c, sn); }).join("") + (I.length ? "" : '<li class="lg">' + esc(L().leeg) + '</li>') + '</ol>'; }
  function venster() {
    if (!O || !D) return; var l = L(), q = O.q, o = q.opties[O.i], W = q.was || [], k = W.map(key).indexOf(key(q.i)), voor = k > 0 ? W.slice(k - 1, k) : [], na = k >= 0 ? W.slice(k) : [q.i];
    var oud = W.map(key), nw = o.it.filter(function (i) { return oud.indexOf(key(i)) < 0; }).map(key), F0 = document.activeElement && D.contains(document.activeElement) ? document.activeElement.getAttribute("data-rvf") : null;
    D.innerHTML = '<div class="rvb"><div class="rva"><b>' + esc(f(l.titel, { r: rit(q.i), t: hm(q.i.t0) })) + '</b><span>' + esc(f(l.naar, { b: naam(q.i, true) }) + ", " + f(l.volg, { s: bron(q) })) + '</span></div>' +
      (O.klaar ? '<div class="rvo" role="status">' + esc(O.klaar) + '</div><div class="rvt"><button type="button" class="r" data-rvx="1" data-rvf="x">' + esc(l.sluit) + '</button></div>' :
      '<h3>' + esc(O.cfg.bij ? f(l.watb, { n: kort(q.nm) }) : l.wat) + '</h3><div class="rvs" role="radiogroup" aria-label="' + esc(l.kies) + '">' + q.opties.map(function (p, n) { return '<button type="button" role="radio" aria-checked="' + (n === O.i) + '" data-rvn="' + n + '" data-rvf="n' + n + '"><span>' + esc(ktx(q, p)) + '<small>' + esc(sub(q, p, O.cfg.bij)) + '</small></span>' + gevolg(p) + '</button>'; }).join("") + '</div>' +
      '<div class="rvg"><section><h4>' + esc(l.was) + '</h4>' + lijst(voor.concat(na), voor.length, null) + '</section><section><h4>' + esc(l.wordt) + '</h4>' + lijst(voor.concat(o.it), -1, nw, voor.length ? null : { an: q.i.an, bt: q.i.bt, t1: 0 }) + '</section></div>' +
      (O.err ? '<p class="rve" role="alert">' + esc(O.err) + '</p>' : '') + '<div class="rvt">' + (O.dicht ? '' : '<button type="button" class="r" data-rvgo="1" data-rvf="go"' + (O.bezig ? ' disabled' : '') + '>' + esc(O.bezig ? l.bezig : O.cfg.bij ? l.zob : l.zo) + '</button>') + (O.cfg.zelf && !O.dicht ? '<button type="button" data-rvz="1" data-rvf="z">' + esc(l.zelf) + '</button>' : '') + '<button type="button" data-rvx="1" data-rvf="x">' + esc(l.sluit) + '</button></div>') + '</div>';
    if (F0) { var e = D.querySelector('[data-rvf="' + F0 + '"]') || D.querySelector("[data-rvf]"); if (e) e.focus(); }
  }
  function dicht() { if (D && D.open) D.close(); }
  /* cfg: { bij: 1 voor de bijsturing, kies(q, n) → Promise met het antwoord van de Worker, zelf() opent de bewerker, na() na een keuze } */
  function open(q, cfg) {
    if (!q || !q.opties || !q.opties.length) return;
    if (!D) { D = document.createElement("dialog"); D.id = "rvd"; D.className = "notr"; document.body.appendChild(D); D.addEventListener("close", function () { O = null; });
      D.addEventListener("click", function (e) { if (e.target === D) return dicht(); var b = e.target.closest("button"); if (!b || !O) return; var s = b.dataset;
        if (s.rvx) return dicht(); if (s.rvz) { var z = O.cfg.zelf; dicht(); return z(); } if (O.bezig) return;
        if (s.rvn) { O.i = +s.rvn; O.err = ""; return venster(); }
        if (s.rvgo) { var o = O, l = L(); o.bezig = 1; o.err = ""; venster(); Promise.resolve(o.cfg.kies(o.q, o.i)).catch(function () { return { ok: false }; }).then(function (j) { o.bezig = 0; if (O !== o) { if (o.cfg.na) o.cfg.na(j); return; }
          if (j && j.ok) { var k = klein(ktx(o.q, o.q.opties[o.i])); o.klaar = !o.cfg.bij ? f(l.gek, { k: k }) + ". " + l.aang : j.zelf ? f(l.klaarz, { k: k }) : f(l.klaarb, { k: k, n: kort(o.q.nm) }); } else { o.err = (j && l.e[j.error]) || l.e.x; if (j && j.error === "al") o.dicht = 1; }
          venster(); if (o.cfg.na) o.cfg.na(j); }); } });
      D.addEventListener("keydown", function (e) { if (!O || !/^Arrow(Up|Down)$/.test(e.key) || !e.target.closest("[data-rvn]")) return; e.preventDefault(); var n = O.q.opties.length; O.i = (O.i + (e.key === "ArrowDown" ? 1 : n - 1)) % n; venster(); var b = D.querySelector('[data-rvn="' + O.i + '"]'); if (b) b.focus(); }); }
    O = { q: q, cfg: cfg || {}, i: 0 }; venster(); D.setAttribute("aria-label", L().kies); if (!D.open) D.showModal();
  }
  var st = document.createElement("style");
  st.textContent = ".rvl{display:inline-block;font:700 12px/1.5 Outfit,system-ui,sans-serif;border-radius:999px;padding:1px 9px;white-space:nowrap;background:#123d31;color:#7ff0bf;margin-left:5px;vertical-align:1px}.rvl.rv-y{background:#43330c;color:#ffd27a}.rvl.rv-x{background:#ff4136;color:#fff}.rvl.rv-q{background:#22304f;color:#b3c0da}.rvl.rv-w{background:#fff;color:#060b18}" +
    "#rvd{width:min(860px,calc(100vw - 20px));max-height:calc(100dvh - 20px);padding:0;border:1px solid #2b3d6c;border-radius:20px;background:#0c1630;color:#eef3fc;font:400 15px/1.45 Outfit,system-ui,sans-serif;color-scheme:dark;overflow:auto}#rvd::backdrop{background:rgba(4,8,20,.72)}#rvd *{box-sizing:border-box;min-width:0}.rvb{padding:16px}" +
    ".rva{background:#ff4136;color:#fff;border-radius:12px;padding:10px 14px}.rva b{display:block;font-size:17px}#rvd h3{margin:14px 0 0;font-size:17px;font-weight:700;color:#eef3fc}#rvd h4{margin:0 0 2px;font-size:14px;font-weight:700;color:#9fb0cf}" +
    "#rvd button,.rvk button{font:600 15px Outfit,system-ui,sans-serif;min-height:46px;padding:8px 15px;border-radius:12px;border:1px solid #2b3d6c;background:#111f42;color:#eef3fc;cursor:pointer}#rvd button:hover{background:#182a57}#rvd button:focus-visible,.rvk button:focus-visible{outline:3px solid #ffc917;outline-offset:2px}#rvd button.r,.rvk button.r{background:#ff4136;border-color:#ff4136;color:#fff}#rvd button:disabled{opacity:.5;cursor:default}" +
    ".rvs{display:grid;gap:8px;margin-top:8px}.rvs button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;text-align:left}.rvs small{display:block;font-weight:400;font-size:13.5px;color:#9fb0cf}.rvs .rvl{margin:0}#rvd .rvs button[aria-checked=true]{border-color:#ffc917;box-shadow:inset 0 0 0 1px #ffc917}" +
    ".rvg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:16px}@media(max-width:620px){.rvg{grid-template-columns:minmax(0,1fr)}}#rvd ol{list-style:none;margin:0;padding:0}#rvd li{display:grid;grid-template-columns:50px minmax(0,1fr) auto;gap:8px;align-items:center;background:#111f42;border-radius:12px;padding:8px 11px;margin-top:7px}#rvd li.x{background:#3a1420;box-shadow:inset 0 0 0 1.5px #ff4136}#rvd li.x b{text-decoration:line-through;text-decoration-color:#ff8a80}#rvd li.n{box-shadow:inset 0 0 0 1.5px #1fd38a}#rvd li.lg{display:block;color:#9fb0cf}" +
    "#rvd .tm{font:600 14px 'IBM Plex Mono',ui-monospace,monospace;color:#ffc917}#rvd li small{display:block;color:#9fb0cf;font-size:13px}#rvd li i{font-style:normal;font-size:12px;font-weight:700;color:#b3c0da}#rvd li .rvl{margin:0}.rvt{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;position:sticky;bottom:0;background:#0c1630;padding:8px 0 2px}.rvo{margin-top:12px;border-radius:12px;padding:12px 14px;background:#0e3328;color:#7ff0bf;font-weight:600}#rvd .rve{margin:12px 0 0;color:#ff9c95;font-weight:600}" +
    ".rvk{border-radius:18px;padding:14px;margin:0 0 12px;background:#3a1420;border:1px solid #ff4136;color:#fff;display:grid;gap:4px}.rvk b{font-size:17px}.rvk small{font-size:13.5px;color:#ffd0d6}.rvk button{margin:8px 0 4px;width:100%}.rvk.g{background:#0e3328;border-color:#1fd38a}.rvk.g small{color:#a9f0d2}";
  document.head.appendChild(st);
  window.HSRijdt = { naam: rit, set: set, stand: stand, chip: chip, kaart: kaart, post: post, dz: dz, open: open, dicht: dicht, key: key, vraag: open1, vr: function () { return VR; } };
})();
