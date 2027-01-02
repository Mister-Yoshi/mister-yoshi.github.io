/* HS-Diensten – Planning en bijsturing (alleen beheerder). Ontwerp B: per collega een kaart met zijn dienst.
   Diensten samenstellen uit echte ritten van het HS-net (hs-net.js, wordt hier zelf geladen), plus pauzes en reserve.
   Vandaag een bestaande dienst aanpassen = bijsturen: wat al gereden is blijft staan, de collega zegt Akkoord of Niet akkoord in HS In dienst.
   Aanvragen van collega's en niet-akkoorden staan in de postbak bovenaan. Opslag: Worker ?hsrooster (HsKern).
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. Gebruikt de vormgeving van de andere vensters (ab*). */
(function () {
  "use strict";
  var HAAK = [], KV = [], KOP = [], KPICK = "", PLG = null, PLGE = null, PLGP = null, PLH = { bron: "", van: -1 };
  var DAY = "", LIST = null, INBOX = [], NOW = 0, PERS = null, VIEW = "ov", ED = null, ADD = null, MSG = "", BAD = false, ARM = 0, OPENLOG = {}, NETP = null, POLL = 0;
  var FN = { mc: ["Machinist", "Conducteur de train"], co: ["Conducteur", "Chef de train"], st: ["Stationsmedewerker", "Employé de gare"], vl: ["Verkeersleiding", "Régulation"], bv: ["Beveiliging (DSB)", "Sûreté (SSF)"], kt: ["Kantoor", "Bureau"], ov: ["Overig", "Autre"] };
  var WHY = { pauze: ["vraagt een (langere) pauze", "demande une pause (plus longue)"], rit: ["haalt de volgende rit niet", "ne peut pas assurer le prochain train"], uitval: ["voertuig valt uit of rijdt niet verder", "véhicule supprimé ou limité"], mat: ["probleem met het materieel", "problème de matériel"], stop: ["moet eerder stoppen", "doit arrêter plus tôt"], tijd: ["al over de diensttijd", "dépasse déjà son temps de service"], bevoegd: ["niet bevoegd voor dit materieel of deze lijn", "pas habilité pour ce matériel ou cette ligne"], anders: ["anders", "autre"] };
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
      : e === "ends" ? W("Aanmelden moet voor de eerste rit liggen en uit dienst na de laatste.", "La prise de service doit précéder le premier train et la fin suivre le dernier.")
      : e === "overlap" ? W("Twee onderdelen vallen over elkaar heen.", "Deux éléments se chevauchent.")
      : e === "conflict" ? W("Er staan al diensten op die dagen.", "Des services sont déjà prévus ces jours-là.") : e === "lang" ? W("Maximaal 31 dagen tegelijk.", "31 jours maximum à la fois.") : e === "reeks" ? W("Kies een collega, een soort en een geldige periode.", "Choisis un collègue, un type et une période valide.") : e === "loopt" ? W("Die dienst is al begonnen.", "Ce service a déjà commencé.") : e === "vrij" ? W("Een vrije dag hoeft niet geaccepteerd te worden.", "Un jour de repos n’a pas besoin d’être accepté.") : e === "ik" ? W("Zet eerst ‘Dit ben ik’ bij je eigen nummer in HS-personeel.", "Coche d’abord « C’est moi » pour ton matricule dans le personnel.") : e === "al" ? W("Deze dienst is al geaccepteerd.", "Ce service est déjà accepté.") : e === "items" ? W("Een onderdeel van de dienst is niet compleet (station of tijd ontbreekt). Haal het weg en kies het opnieuw.", "Un élément du service est incomplet (gare ou heure manquante). Supprime-le et choisis-le à nouveau.")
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
      var s = document.createElement("script"); s.src = "hs-net.js?v=20270102a"; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    }).then(function () { return HS.net.load(); });
    NETP.catch(function () { NETP = null; });
    return NETP;
  }
  function tnr(e) { return String(e.nr || (e.line && e.line.nr) || "").slice(0, 12); } // geen treinnummer in HS-net: dan het lijnnummer
  function stName(id, f) { var s = HS.net.st(id); return s ? (f ? s.nf || s.n : s.n) : id; }
  function stFind(q) { q = String(q || "").trim().toLowerCase(); if (!q) return null; var S = (HS.net.get() || {}).st || []; return S.filter(function (s) { return (s.n || "").toLowerCase() === q || (s.nf || "").toLowerCase() === q; })[0] || null; }
  /* NS-stations en NS-treinen: los van HS-net, alleen echte NS-gegevens via de Worker (?stations, ?station=&dateTime=, ?journey=&dateTime=) */
  var NSST = null, NSP = null;
  function nsStations() {
    if (NSP) return NSP;
    NSP = fetch(TRAIN_API + "?stations=1").then(function (r) { return r.json(); }).then(function (j) { NSST = ((j && j.stations) || []).filter(function (x) { return x && x.c && x.n; }); draw(); return NSST; })
      .catch(function () { NSP = null; NSST = NSST || []; draw(); return NSST; });
    return NSP;
  }
  function nsFind(q) { q = String(q || "").trim().toLowerCase(); if (!q || !NSST) return null; return NSST.filter(function (x) { return x.n.toLowerCase() === q || x.c.toLowerCase() === q; })[0] || NSST.filter(function (x) { return (x.s || "").toLowerCase().split("|").indexOf(q) >= 0; })[0] || null; }
  function isNs(id) { return /^NS:/.test(id || ""); }
  function nsIso(t) { var d = new Date(t), o = -d.getTimezoneOffset(), p = function (n) { return String(Math.abs(n)).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()) + ":00" + (o < 0 ? "-" : "+") + p(Math.floor(Math.abs(o) / 60)) + ":" + p(Math.abs(o) % 60); }
  function nsT(v) { return v ? Date.parse(String(v).replace(/([+-]\d\d)(\d\d)$/, "$1:$2")) : NaN; }
  function isRit(i) { return i.k === "rit" || i.k === "ps" || i.k === "ns"; } // ps = passagieren: meerijden als reiziger; ns = echte trein (treinposities), apart van HS
  function nsTag(i) { return i && isNs(i.a) ? '<span class="plns">NS</span>' : ''; } // pauze of reserve op een NS-station
  function opTag(i) { return HS.opNaam(i.op) || (i.bt ? W(BTMC[i.bt][0], BTMC[i.bt][1]) : W("echte trein", "train réel")); } // de echte vervoerder: NS, Arriva, Keolis, Qbuzz, DB …
  function opH(op, nt) { var o = HS.opNaam(op); return o ? '<span class="plns' + (/^NS/.test(o) ? '' : ' an') + '" title="' + esc(op) + '">' + esc(o) + '</span>' : (nt || ""); }
  function endSt(i) { return isRit(i) ? { id: i.b, n: i.bn, nf: i.bnf } : { id: i.a, n: i.an, nf: i.anf }; }
  function bName(x) { return x ? (F() ? x.anf || x.an : x.an) : ""; }
  function sameSt(a, b) { return !!a && !!b && (a.id && b.id ? a.id === b.id : String(a.n || "").toLowerCase() === String(b.n || "").toLowerCase()); }
  function iName(i, end) { var x = end ? endSt(i) : { n: i.an, nf: i.anf }; return F() ? x.nf || x.n : x.n; }

  /* ---------- venster ---------- */
  function shell() {
    if ($("pld")) return;
    var st = document.createElement("style");
    st.textContent = "#pld .pk{margin-top:8px;border-top:1px dashed var(--ln);padding-top:8px;display:flex;flex-direction:column;gap:6px}#pld .pkh{font-size:12.5px;color:var(--dm);font-weight:700}" +
      "#pld .pkp{display:flex;align-items:center;gap:8px;background:rgba(77,124,255,.12);border:1px solid rgba(77,124,255,.38);border-radius:10px;padding:6px 8px;font-size:13.5px}#pld .pkp>span:nth-child(2){flex:1;min-width:0}#pld .pkp small{display:block;color:var(--dm);font-size:12px}" +
      "#pld .pkp.sg{background:rgba(255,176,32,.08);border-color:rgba(255,176,32,.4)}#pld .pkav{width:26px;height:26px;border-radius:50%;background:#4d7cff;color:#fff;display:grid;place-items:center;font-weight:800;font-size:11px;flex:none}#pld .pkp.sg .pkav{background:#ffb020;color:#331}" +
      "#pld .pkx{min-height:32px;padding:0 10px}#pld .pkadd{align-self:flex-start}#pld .pkpick{display:flex;gap:6px;flex-wrap:wrap}#pld .pkpick select{flex:1;min-width:150px}" +
      "#pld .plgl,#pld .plgd{display:flex;flex-wrap:wrap;gap:6px}#pld .plgc{display:flex;align-items:center;gap:6px;background:#0b1530;border:1px solid var(--ln);border-radius:10px;padding:6px 10px;font-size:13.5px;cursor:pointer}#pld .plgc small{display:block;color:var(--dm);font-size:11.5px}" +
      "#pld .plgc input{position:static!important;opacity:1!important;pointer-events:auto!important;width:16px;height:16px;margin:0}#pld .plgp{display:flex;flex-direction:column;gap:10px;margin-top:10px;border-top:1px dashed var(--ln);padding-top:10px}#pld .plgh{border-top-color:rgba(77,130,224,.5)}#pld .plghh{font-size:14px;color:#cfe0ff}" +
      "#pld .plm{overflow:auto;padding:18px 22px 26px;display:flex;flex-direction:column;gap:16px;min-height:0}" +
      "#pld .pldb{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#pld .pldb h3{margin:0;font-size:19px;font-weight:800;flex:1;min-width:12ch}#pld .pldb button{min-height:42px}" +
      "#pld .plin{display:flex;flex-direction:column;gap:8px}#pld .plin h4,#pld .plsec h4{margin:0;font-size:13px;color:var(--dm);font-weight:700}" +
      "#pld .plq{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;border-radius:14px;padding:11px 13px;background:#0b1530;border:1px solid var(--ln)}" +
      "#pld .plq .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-weight:900;transform:skewX(-14deg)}#pld .plq .ic span{transform:skewX(14deg)}" +
      "#pld .plq.r .ic{background:#ff4136;color:#fff}#pld .plq.y .ic{background:#ffb020;color:#1d1203}#pld .plq.g .ic{background:#1fd38a;color:#04261a}#pld .plq.b .ic{background:#2b4a85;color:#fff}#pld .plq b{display:block;font-size:14.5px}#pld .plq small{display:block;color:var(--dm);font-size:12.5px}" +
      "#pld .plq .qa{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}" +
      "#pld .plc{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}" +
      "#pld .pc{background:#0b1530;border:1px solid var(--ln);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px}#pld .pc.y{border-color:rgba(255,201,23,.55)}#pld .pc.r{border-color:rgba(255,65,54,.6)}" +
      "#pld .pc h5{margin:0;font-size:16px;font-weight:800}#pld .pc h5 small{font:600 12.5px 'IBM Plex Mono',ui-monospace,monospace;color:var(--dm);margin-left:6px}#pld .pc .ps{font-size:12.5px;color:var(--dm)}" +
      "#pld .pst{font-size:13px;border-radius:10px;padding:7px 10px}#pld .pst.y{background:rgba(255,201,23,.12);color:#ffd84d}#pld .pst.r{background:rgba(255,65,54,.14);color:#ff8a80}#pld .pst.g{background:rgba(31,211,138,.12);color:#5fe5ad}#pld .pst.b{background:rgba(77,124,255,.12);color:#a9bfff}" +
      "#pld ol.pli{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}#pld ol.pli li{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:13.5px;padding:6px 9px;border-radius:10px;background:rgba(255,255,255,.035)}" +
      "#pld .plbtl{display:inline-block;min-width:34px;text-align:center;padding:1px 7px;border-radius:6px;font-weight:800;font-size:.92em;margin-right:4px}#pld ol.pli li.be{background:rgba(31,211,138,.08);box-shadow:inset 3px 0 #1fd38a;font-weight:600}#pld ol.pli li.ps{background:rgba(155,107,255,.1);box-shadow:inset 3px 0 #9b6bff}#pld ol.pli li.nsr{background:rgba(255,201,23,.08);box-shadow:inset 3px 0 #ffc917}#pld .pc.pv.v{border-color:rgba(62,214,200,.5);background:linear-gradient(160deg,rgba(62,214,200,.12),var(--p,#0d1733) 70%)}#pld .pc.pv.l{border-color:rgba(185,128,255,.5);background:linear-gradient(160deg,rgba(185,128,255,.12),var(--p,#0d1733) 70%)}#pld .pvc{justify-self:start;font-weight:800;font-size:12px;border-radius:999px;padding:3px 10px;background:rgba(62,214,200,.2);color:#9ff2ea}#pld .pc.pv.l .pvc{background:rgba(185,128,255,.22);color:#e3d2ff}#pld .plvt .vrij[aria-pressed=true]{background:#3ed6c8;border-color:#3ed6c8;color:#062824}#pld .plvt .verlof[aria-pressed=true]{background:#b980ff;border-color:#b980ff;color:#1c0b38}#pld .plvbig{border-radius:16px;padding:14px;display:grid;gap:4px;border:1px solid rgba(62,214,200,.45);background:linear-gradient(160deg,rgba(62,214,200,.16),transparent 70%)}#pld .plvbig.l{border-color:rgba(185,128,255,.45);background:linear-gradient(160deg,rgba(185,128,255,.16),transparent 70%)}#pld .plvbig small{color:var(--dm)}#pld .pltpbm{display:inline-flex;align-items:center;gap:6px;background:#ffc917;color:#1a1400;font-weight:800;border-radius:12px;padding:10px 14px;text-decoration:none;cursor:grab}#pld .pltpd{border:1px solid rgba(255,201,23,.5);background:rgba(255,201,23,.08);border-radius:14px;padding:10px 12px;display:grid;gap:6px}#pld .pltpd small{color:var(--dm)}#pld .plns{display:inline-block;margin-left:6px;background:#ffc917;color:#1a1400;font:800 11px Outfit,sans-serif;border-radius:6px;padding:1px 6px;vertical-align:1px}#pld .pltg{display:inline-block;margin-left:6px;font-size:11px;font-weight:800;border-radius:6px;padding:1px 7px;background:rgba(155,107,255,.22);color:#cdb6ff}" +
      "#pld .plend{display:grid;grid-template-columns:auto minmax(0,1fr) 120px auto;gap:10px;align-items:end}#pld .plend .ico{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#16305f}#pld .plend input{width:100%;max-width:none}#pld .plend .std{font-size:12px;color:#5fe5ad;font-weight:700;padding-bottom:10px;white-space:nowrap}" +
      "#pld .plchk{border-radius:12px;padding:10px 12px;font-size:14px;background:rgba(255,176,32,.1);border:1px solid rgba(255,176,32,.45)}#pld .plchk.ok{background:rgba(31,211,138,.1);border-color:rgba(31,211,138,.45)}#pld .plchk.bad{background:rgba(255,65,54,.1);border-color:rgba(255,65,54,.5)}#pld .plchk b{display:block}#pld .plchk .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#pld .plchk .sug{border-color:rgba(155,107,255,.6);background:rgba(155,107,255,.14);font-weight:700}" +
      "#pld .pltab button[data-k=ps][aria-pressed=true]{background:rgba(155,107,255,.3);border-color:#9b6bff}" +
      "#pld .plnet{display:flex;gap:4px;background:#0c1630;border:1px solid var(--ln);border-radius:14px;padding:4px}#pld .plnet button{flex:1;border:0;border-radius:10px;min-height:38px;font-weight:800;background:transparent;color:#9fb0cf;display:flex;gap:7px;align-items:center;justify-content:center}" +
      "#pld .plnet button[data-net=hs][aria-pressed=true]{background:#4d7cff;color:#fff}#pld .plnet button[data-net=ns][aria-pressed=true]{background:#ffc917;color:#060b18}#pld .plnet button[data-net=ns][aria-pressed=true] img{filter:brightness(0)}" +
      "#pld .plnet.sm{display:inline-flex;padding:2px;border-radius:9px;vertical-align:middle;margin-left:6px}#pld .plnet.sm button{min-height:24px;padding:0 9px;font-size:11.5px;border-radius:7px}" +
      "#pld #pltx{width:100%;box-sizing:border-box;background:#040814;color:#cdd7ea;border:1px solid var(--ln,#1d2c52);border-radius:12px;padding:10px 12px;font:500 13px/1.7 'IBM Plex Mono',ui-monospace,monospace;resize:vertical;margin:6px 0}#pld .pltxs{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;font-weight:700;font-size:13px}#pld .pltxs span{padding:3px 10px;border-radius:99px;background:rgba(255,255,255,.06)}#pld .pltxs .ok,#pld .pltxr.ok .ic{background:rgba(31,211,138,.16);color:#1fd38a}#pld .pltxs .wa,#pld .pltxr.kies .ic{background:rgba(255,201,23,.16);color:#ffc917}#pld .pltxs .no,#pld .pltxr.no .ic{background:rgba(255,65,54,.16);color:#ff6b62}" +
      "#pld .pltxl{display:flex;flex-direction:column;gap:3px}#pld .pltxr{display:grid;grid-template-columns:22px 92px auto minmax(0,1fr) minmax(0,1.1fr) 26px;gap:8px;align-items:center;padding:5px 8px;border-radius:10px;font-size:13px}#pld .pltxr:nth-child(odd){background:rgba(255,255,255,.025)}#pld .pltxr .ic{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;background:rgba(255,255,255,.06)}#pld .pltxr .tm{font:600 12px 'IBM Plex Mono',ui-monospace,monospace}#pld .pltxr .rt,#pld .pltxr .lb{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pld .pltxr .lb{color:var(--dm,#93a3c2);font-size:12px}#pld .pltxr.ok .lb{color:#1fd38a}#pld .pltxr.kies{outline:1px solid rgba(255,201,23,.5)}#pld .pltxr.kies .lb{color:#ffc917}#pld .pltxr.no{outline:1px solid rgba(255,65,54,.4)}#pld .pltxr.no .lb{color:#ff6b62;white-space:normal}#pld .pltxr button{background:none;border:0;color:var(--dm,#93a3c2);cursor:pointer;font-size:13px}#pld .pltxk{margin:0 0 4px 30px}" +
      "#pld li.plw{display:block!important}#pld .plns.an{background:#dbe6ff;color:#0b1a3d}#pld .plnsl{background:#ffc917;color:#060b18;border-radius:5px;padding:0 6px;font-weight:800}" +
      "#pld ol.pli li.dn{opacity:.5}#pld ol.pli li.nw{box-shadow:inset 3px 0 #ffc917}#pld ol.pli li.pz{color:#ffcf70}#pld ol.pli li.rs{color:#cfd9ef;font-style:italic}#pld ol.pli .tm u{display:block;text-decoration:none;color:#8fa1c6;margin-top:2px}#pld ol.pli .tm{font:600 12.5px 'IBM Plex Mono',ui-monospace,monospace;color:#cfd9ef}" +
      "#pld .plib{display:flex;gap:5px}#pld ol.pli li.edt{outline:2px solid #4d7cff}#pld ol.pli li.pled{display:flex;flex-direction:column;gap:10px;align-items:stretch;padding:12px;background:#0c1838;border:1px solid #2c4581}#pld .pled .abf{flex:1 1 130px;min-width:0}#pld .pled select,#pld .pled input{width:100%;max-width:none;box-sizing:border-box}#pld .pled .abnote{margin:0}#pld .pled select{min-height:42px;border-radius:11px;padding:8px 12px;background:#040814;color:#eef3fc;border:1px solid var(--ln);font:600 15px Outfit,system-ui,sans-serif;color-scheme:dark}#pld .pled .pa{display:flex;gap:8px;flex-wrap:wrap}#pld .plrep{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-radius:12px;padding:10px 12px;background:rgba(77,124,255,.14);border:1px solid #4d7cff;font-size:14px}" +
      "#pld ol.pli .x{width:34px;height:34px;padding:0;border-radius:9px;font-size:13px}#pld .pc .pa{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto}#pld .pc .pa button{font-size:13.5px}" +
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
      "@media(max-width:700px){#pld .plm{padding:14px}#pld .plend{grid-template-columns:auto minmax(0,1fr)}#pld .plend>:nth-child(n+3){grid-column:2}#pld .plend .std{padding:0}#pld .plend .std:empty{display:none}#pld .plend .ico{align-self:start;margin-top:26px}#pld .plq{grid-template-columns:auto minmax(0,1fr)}#pld .plq .qa{grid-column:1/-1;justify-content:flex-start}#pld .plw{padding-left:0}}";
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
    $("plm").addEventListener("input", function (e) { if (e.target.id === "pltx") TX.s = e.target.value; itmInput(e.target.id, e.target.value); if (e.target.id === "plx" && ED) ED.x = e.target.value; if (e.target.id === "plbh" && ADD) { ADD.bstop = null; ADD.bdeps = null; ADD.bpick = null; btmFind(e.target.value); } });
  }
  function open() {
    if (!unl) return;
    shell(); var d = $("pld"); if (!d.open) d.showModal();
    if (!DAY) DAY = today(); VIEW = "ov"; ED = null; MSG = "";
    load(); pers(); net().catch(function () {});
    clearInterval(POLL); POLL = setInterval(function () { if (!document.hidden && VIEW === "ov") load(); }, 30000);
  }
  function load() {
    if (!LIST) draw(); var dag = DAY;
    return api({ op: "list", d: dag }).then(function (j) {
      if (dag !== DAY) return; // intussen een andere dag gekozen: dit antwoord hoort daar niet bij
      if (!j.ok) { MSG = errTx(j); BAD = true; LIST = LIST || []; draw(); return; }
      LIST = j.list || []; INBOX = j.inbox || []; HAAK = j.haak || []; KV = j.kv || []; KOP = j.kop || []; NOW = j.now || Date.now(); if (window.HSRijdt) HSRijdt.set(j.live, j.vr); if (VIEW === "ov" || (VIEW === "ed" && ED && !ED.had)) draw();
      if (window.dzRooster) dzRooster(INBOX.concat(HAAK.concat(KV).map(function (q) { return { pid: q.pid, d: q.d, nm: q.nm, req: { st: "open", t: q.t }, haakq: q.bnm || q.mnm }; })).concat(window.HSRijdt ? HSRijdt.dz(j.vr) : []));
    }).catch(function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion avec le Worker."); BAD = true; LIST = LIST || []; draw(); });
  }
  function pers() {
    if (PERS) return;
    fetch(TRAIN_API + "?hspers=1", { method: "POST", body: JSON.stringify({ op: "list", token: TOK }) }).then(function (r) { return r.json(); })
      .then(function (j) { PERS = (j && j.list) || []; draw(); }).catch(function () { PERS = []; });
  }
  function msgH() { return MSG ? '<p class="abmsg' + (BAD ? " bad" : "") + '" role="status">' + esc(MSG) + '</p>' : ''; }
  function draw() { var E = $("plm"); if (!E) return; E.innerHTML = VIEW === "ed" && ED ? editor() : VIEW === "vr" ? vrForm() : VIEW === "plg" ? ploegen() : overview(); }
  /* B: vrij of verlof voor een reeks dagen */
  var VR = null;
  function vrForm() {
    var P = (PERS || []).slice().sort(function (a, b) { return (b.tr ? 1 : 0) - (a.tr ? 1 : 0) || a.pid.localeCompare(b.pid); }), n = 0;
    if (VR.d0 && VR.d1 && VR.d1 >= VR.d0) n = Math.round((Date.parse(VR.d1 + "T12:00:00Z") - Date.parse(VR.d0 + "T12:00:00Z")) / 864e5) + 1;
    var h = '<div class="pldb"><button type="button" data-back="1">‹ ' + esc(W("Overzicht", "Aperçu")) + '</button><h3>' + esc(W("Vrij of verlof plannen", "Planifier repos ou congé")) + '</h3></div>';
    h += '<section class="plsec"><h4>' + esc(W("Collega", "Collègue")) + '</h4>' + (PERS === null ? '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>' : '<div class="plpers">' + P.map(function (p) { return '<button type="button" data-vpid="' + esc(p.pid) + '" aria-pressed="' + (VR.pid === p.pid) + '">' + esc(p.nm) + '<small>' + esc(p.pid + " · " + fnTx(p.fn)) + '</small></button>'; }).join("") + '</div>') + '</section>';
    h += '<section class="plsec"><h4>' + esc(W("Soort", "Type")) + '</h4><div class="pltab plvt" role="group">' + ["vrij", "verlof"].map(function (k) { return '<button type="button" class="' + k + '" data-vk="' + k + '" aria-pressed="' + (VR.k === k) + '">' + esc(vrTx(k)) + '</button>'; }).join("") + '</div>' +
      '<div class="plrow"><label class="abf" style="flex:0 1 190px"><span>' + esc(W("Van", "Du")) + '</span><input id="plv0" type="date" min="' + today() + '" value="' + esc(VR.d0) + '"></label><label class="abf" style="flex:0 1 190px"><span>' + esc(W("Tot en met", "Au (inclus)")) + '</span><input id="plv1" type="date" min="' + today() + '" value="' + esc(VR.d1) + '"></label></div>' +
      '<label class="abf"><span>' + esc(W("Notitie (optioneel, zichtbaar voor de collega)", "Note (facultatif, visible pour le collègue)")) + '</span><input id="plvx" maxlength="80" value="' + esc(VR.x) + '"></label></section>';
    if (VR.conf && VR.conf.length) h += '<div class="plchk"><b>' + esc(W("Er staan al diensten op: ", "Services déjà prévus le : ") + VR.conf.map(dayTx).join(", ")) + '</b>' + esc(W("Vervangen door " + vrTx(VR.k).toLowerCase() + "?", "Remplacer par " + vrTx(VR.k).toLowerCase() + " ?")) + '<div class="row"><button type="button" class="sug" data-vgo="2">' + esc(W("Ja, vervangen", "Oui, remplacer")) + '</button></div></div>';
    h += msgH() + '<div class="abacts"><div class="abside"></div><button type="button" data-back="1">' + esc(W("Annuleren", "Annuler")) + '</button><button type="button" class="abok" data-vgo="1"' + (VR.pid && n > 0 && n <= 31 ? '' : ' disabled') + '>' + esc(n > 1 ? W(n + " dagen " + vrTx(VR.k).toLowerCase() + " plannen", "Planifier " + n + " jours de " + vrTx(VR.k).toLowerCase()) : W(vrTx(VR.k) + " plannen", "Planifier " + vrTx(VR.k).toLowerCase())) + '</button></div>';
    return h;
  }
  function vrGo(vervang) {
    VR.x = ($("plvx") || {}).value || ""; var b = $("pld").querySelector('[data-vgo="1"]'); if (b) b.disabled = true;
    api({ op: "vrijreeks", pid: VR.pid, d0: VR.d0, d1: VR.d1, vrij: VR.k, x: VR.x, vervang: !!vervang }).then(function (j) {
      if (j.ok) { var nm = ((PERS || []).filter(function (p) { return p.pid === VR.pid; })[0] || {}).nm || VR.pid; MSG = W(nm + ": " + j.n + (j.n === 1 ? " dag " : " dagen ") + vrTx(VR.k).toLowerCase() + " gepland.", nm + " : " + j.n + " jour(s) de " + vrTx(VR.k).toLowerCase() + " planifié(s)."); BAD = false; DAY = VR.d0; VR = null; VIEW = "ov"; load(); return; }
      if (j.error === "conflict") { VR.conf = j.days || []; MSG = ""; draw(); return; }
      MSG = errTx(j); BAD = true; draw();
    }).catch(function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion avec le Worker."); BAD = true; draw(); });
  }

  /* ---------- overzicht ---------- */
  function state(v) { // wat er speelt bij deze dienst
    var p = v.pend, q = v.req, now = Date.now();
    if (q && q.st === "open") return ["r", W("Vraagt bijsturing: ", "Demande une régulation : ") + whyTx(q.why) + (q.x ? " · “" + q.x + "”" : "") + " · " + W("terugval ", "repli ") + hm(q.fb) + (now > q.fb ? W(" (voorbij)", " (passé)") : "")];
    if (p && p.st === "nok") return ["r", W("Niet akkoord: ", "Pas d’accord : ") + whyTx(p.why) + (p.x ? " · “" + p.x + "”" : "") + W(" · oude dienst geldt", " · l’ancien service reste valable")];
    if (p && p.st === "open") { var late = now - p.t > 15 * 6e4 || firstChg(v) - now < 5 * 6e4; return ["y", (late ? W("Nog niet gezien", "Pas encore vu") : W("Bijgestuurd, wacht op akkoord", "Régulé, en attente d’accord")) + W(" · sinds ", " · depuis ") + hm(p.t)]; }
    if (p && p.st === "ok" && now - p.at < 60 * 6e4) return ["g", W("Akkoord om ", "Accord à ") + hm(p.at)];
    if (q && q.st === "done" && now - q.rsp < 60 * 6e4) return ["g", q.keep ? W("Aanvraag beantwoord: geen wijziging", "Demande traitée : pas de changement") : W("Aanvraag beantwoord met bijsturing", "Demande traitée par une régulation")];
    if (v.bev) return ["g", W("Geaccepteerd door de collega", "Accepté par le collègue") + " · " + (new Date(v.bev.t).toDateString() === new Date().toDateString() ? "" : new Date(v.bev.t).toLocaleDateString(F() ? "fr-BE" : "nl-NL", { day: "numeric", month: "short" }) + " ") + hm(v.bev.t)];
    if (v.items && v.items.length) return ["b", W("Nog niet geaccepteerd", "Pas encore accepté")];
    return null;
  }
  function firstChg(v) { var p = v.pend; if (!p || !p.items) return Infinity; var o = JSON.stringify; for (var i = 0; i < p.items.length; i++) if (!v.items[i] || o(v.items[i]) !== o(p.items[i])) return p.items[i].t0; return Infinity; }
  function rows(items, other, lock, beg, end) {
    var now = Date.now(), o = JSON.stringify, oth = (other || []).map(o);
    var be = function (x, nl, fr) { return x ? '<li class="be' + (x.t < now && DAY === today() ? " dn" : "") + '"><span class="tm">' + hm(x.t) + '</span><span>' + esc(W(nl, fr)) + ' · ' + esc(bName(x)) + nsTag(x) + '</span><span></span></li>' : ""; };
    return '<ol class="pli">' + be(beg, "Aanmelden", "Prise de service") + items.map(function (i, k) {
      var cls = (i.t1 < now && DAY === today() ? "dn " : "") + (other && oth.indexOf(o(i)) < 0 ? "nw " : "") + (i.k === "pz" ? "pz" : i.k === "res" ? "rs" : i.k === "ps" ? "ps" : i.k === "ns" ? "nsr" : "");
      var tx = isRit(i) ? (i.bt ? '<b>' + esc(W(BTMC[i.bt][0], BTMC[i.bt][1])) + '</b> ' + btmChip(i.nr, i.col) : '<b>' + esc((i.c ? i.c + " " : "") + i.nr) + '</b>') + (i.k === "ps" || i.pg ? '<span class="pltg">' + esc(W("meerijden", "voyage")) + '</span>' : '') + (i.k === "ns" ? opH(i.op, '<span class="plns">' + esc(opTag(i)) + '</span>') : '') + ' ' + esc(iName(i)) + ' → ' + esc(iName(i, true)) + (i.sp ? ' · ' + (i.bt ? W("perron ", "quai ") : W("spoor ", "voie ")) + esc(i.sp) : '') + (i.k === "ns" && i.mat ? ' · ' + esc(i.mat) : '') + (window.HSRijdt && DAY === today() ? HSRijdt.chip(i, items[k + 1]) : '')
        : i.k === "pz" ? W("Pauze", "Pause") + (i.an ? ' · ' + esc(iName(i)) + nsTag(i) : '') + ' · ' + Math.round((i.t1 - i.t0) / 6e4) + ' min'
        : W("Reserve", "Réserve") + ' · ' + esc(iName(i)) + nsTag(i) + ' · ' + W("tot ", "jusqu’à ") + hm(i.t1);
      var del = lock === "ed" ? (ED && ED.bij && i.t0 <= now ? '<span aria-label="vast">🔒</span>' : '<span class="plib"><button type="button" class="x" data-itm="' + k + '" aria-expanded="' + !!(EDI && EDI.i === i) + '" aria-label="' + esc(W("Aanpassen", "Modifier") + ": " + hm(i.t0) + " " + (isRit(i) ? i.nr || "" : "")) + '" title="' + esc(W("Aanpassen", "Modifier")) + '">✎</button><button type="button" class="x" data-del="' + k + '" aria-label="' + esc(W("Weghalen", "Retirer")) + '">✕</button></span>') : '';
      return '<li class="' + cls.trim() + (lock === "ed" && EDI && EDI.i === i ? " edt" : "") + '"><span class="tm">' + hm(i.t0) + (isRit(i) ? '<u title="' + esc(W("Uitstappen", "Descente")) + '">' + hm(i.t1) + '</u>' : '') + '</span><span>' + tx + '</span>' + del + '</li>' + (lock === "ed" && EDI && EDI.i === i ? '<li class="pled">' + itmH() + '</li>' : '') + (lock === "ed" ? warn(items, k) : '');
    }).join("") + be(end, "Uit dienst", "Fin de service") + '</ol>';
  }
  function vrTx(k) { return k === "verlof" ? W("Verlof", "Congé") : W("Vrij", "Repos"); }
  function card(v) {
    if (v.vrij) return '<div class="pc pv ' + (v.vrij === "verlof" ? "l" : "v") + '"><h5>' + esc(v.nm) + '<small>' + esc(v.pid) + '</small></h5><span class="pvc">' + esc(vrTx(v.vrij)) + '</span>' +
      (v.van && v.tot && v.van !== v.tot ? '<div class="ps">' + esc(dayTx(v.van) + " – " + dayTx(v.tot)) + '</div>' : '') + (v.vx ? '<div class="ps">“' + esc(v.vx) + '”</div>' : '') +
      (ADM() ? '<div class="pa">' + (DAY >= today() ? '<button type="button" data-ed="' + esc(v.pid) + '">' + esc(W("Toch een dienst", "Plutôt un service")) + '</button><button type="button" data-vdel="' + esc(v.pid) + '">' + esc(W("Weghalen", "Retirer")) + '</button>' : '') + '</div>' : '') + '</div>';
    var s = state(v), p = v.pend, q = v.req, po = p && p.st === "open" && p.items, show = po ? p.items : v.items, B = po && "beg" in p ? p.beg : v.beg, E = po && "end" in p ? p.end : v.end;
    var h = '<div class="pc ' + (s ? s[0] : "") + '"><h5>' + esc(v.nm) + '<small>' + esc(v.pid) + '</small></h5><div class="ps">' + esc(fnTx(v.fn)) + ' · ' + hm(B ? B.t : v.items[0].t0) + '–' + hm(E ? E.t : v.items[v.items.length - 1].t1) + '</div>' +
      (s ? '<div class="pst ' + s[0] + '">' + esc(s[1]) + '</div>' : '') + rows(show, po ? v.items : null, null, B, E) +
      '<div class="pa">' + (ADM() || DAY === today() ? '<button type="button" data-ed="' + esc(v.pid) + '">' + esc(DAY === today() ? W("Bijsturen", "Réguler") : W("Bewerken", "Modifier")) + '</button>' : '') +
      (q && q.st === "open" ? '<button type="button" data-keep="' + esc(v.pid) + '">' + esc(W("Geen wijziging", "Pas de changement")) + '</button>' : '') +
      (isMe(v.pid) && po && v.d === today() ? '<button type="button" class="abnew" data-ackme="' + esc(v.pid) + '">' + esc(W("Akkoord voor mezelf", "D’accord pour moi")) + '</button>' : '') +
      (isMe(v.pid) && !v.bev && !po && v.d >= today() ? '<button type="button" class="abnew" data-bev="' + esc(v.pid) + '">' + esc(W("Voor mezelf accepteren", "Accepter pour moi")) + '</button>' : '') +
      '<button type="button" data-log="' + esc(v.pid) + '" aria-expanded="' + !!OPENLOG[v.pid] + '">' + esc(W("Logboek", "Journal")) + '</button></div>' + kopBlock(v);
    if (OPENLOG[v.pid]) h += '<div class="plg">' + (v.log || []).slice(0, 12).map(function (l) { return '<div><span>' + hm(l.t) + '</span>' + esc(logTx(l)) + '</div>'; }).join("") + '</div>';
    return h + '</div>';
  }
  /* ---------- collega's koppelen (A): gekoppeld met, voorstel bij dezelfde ritten, collega erbij ---------- */
  function canKop() { return ADM() || (window.PERM && (PERM.can || []).indexOf("plbij") >= 0 && DAY === today()); }
  function grp(pid) { return KOP.filter(function (g) { return g.p.indexOf(pid) >= 0; })[0] || null; }
  function pv(pid) { return (LIST || []).filter(function (x) { return x.pid === pid && x.d === DAY; })[0] || null; }
  function kort(nm) { var w = String(nm || "").trim().split(/\s+/).filter(Boolean); return w.length > 1 ? w[0] + " " + w[w.length - 1].charAt(0).toUpperCase() + "." : w[0] || ""; }
  function rides(v) { var p = v.pend && v.pend.st === "open" && v.pend.items ? v.pend.items : v.items || []; return p.filter(isRit).map(function (i) { return (i.nr || "") + "@" + Math.round(i.t0 / 6e4); }); }
  function shared(a, b) { var B = rides(b); return rides(a).filter(function (x) { return B.indexOf(x) >= 0 && !/^@/.test(x); }); }
  var SRC = { plan: ["planning", "planning"], code: ["met code", "par code"], ploeg: ["ploeg", "équipe"], vraag: ["op aanvraag", "sur demande"] };
  function kopBlock(v) {
    if (v.vrij || DAY < today()) return "";
    var g = grp(v.pid), ck = canKop(), h = "";
    if (g) h += g.p.filter(function (x) { return x !== v.pid; }).map(function (x) { var o = pv(x), sh = o ? shared(v, o).length : 0;
      return '<div class="pkp"><span class="pkav">' + esc(kort(o ? o.nm : x).split(" ").map(function (w) { return w.charAt(0); }).join("").slice(0, 2)) + '</span><span><b>' + esc(kort(o ? o.nm : x)) + '</b> · ' + esc(o ? fnTx(o.fn) : x) +
        '<small>' + esc((sh ? W(sh + " " + (sh === 1 ? "rit" : "ritten") + " samen", sh + " trajet" + (sh === 1 ? "" : "s") + " ensemble") : W("geen gezamenlijke rit", "aucun trajet commun")) + " · " + W(SRC[g.src][0], SRC[g.src][1])) + '</small></span>' +
        (ck ? '<button type="button" class="pkx" data-ontkop="' + esc(x) + '" aria-label="' + esc(W("Ontkoppel ", "Dissocier ") + kort(o ? o.nm : x)) + '">✕</button>' : '') + '</div>'; }).join("");
    if (ck) {
      var sug = (LIST || []).filter(function (o) { return o.pid !== v.pid && !o.vrij && (!g || g.p.indexOf(o.pid) < 0) && shared(v, o).length; });
      h += sug.map(function (o) { var r = shared(v, o)[0].split("@")[0]; return '<div class="pkp sg"><span class="pkav">＋</span><span><b>' + esc(kort(o.nm)) + '</b> · ' + esc(fnTx(o.fn)) + '<small>' + esc(W("Voorstel: rijdt " + r + " mee", "Suggestion : fait aussi le " + r)) + '</small></span><button type="button" data-kop="' + esc(v.pid) + '" data-met="' + esc(o.pid) + '">' + esc(W("Koppelen", "Associer")) + '</button></div>'; }).join("");
      var oth = (LIST || []).filter(function (o) { return o.pid !== v.pid && !o.vrij && (!g || g.p.indexOf(o.pid) < 0); });
      if (KPICK === v.pid) h += '<div class="pkpick"><select id="pkpsel" aria-label="' + esc(W("Collega", "Collègue")) + '">' + oth.map(function (o) { return '<option value="' + esc(o.pid) + '">' + esc(kort(o.nm) + " · " + fnTx(o.fn)) + '</option>'; }).join("") + '</select><button type="button" class="abnew" data-kop="' + esc(v.pid) + '" data-met="">' + esc(W("Koppel", "Associer")) + '</button><button type="button" data-kpick="">✕</button></div>';
      else if (oth.length) h += '<button type="button" class="pkadd" data-kpick="' + esc(v.pid) + '">＋ ' + esc(W("Collega koppelen", "Associer un collègue")) + '</button>';
    }
    return h ? '<div class="pk"><div class="pkh">👥 ' + esc(g ? W("Gekoppeld met", "Associé à") : W("Samen rijden", "Rouler ensemble")) + '</div>' + h + '</div>' : "";
  }
  /* ---------- ploegen (C, alleen beheerder): maken, aanpassen, hele ploeg inplannen met de ritten van een voorbeelddienst ---------- */
  function plgLoad() { return api({ op: "plg" }).then(function (j) { PLG = j.ok ? j.ploegen || {} : {}; if (VIEW === "plg") draw(); }); }
  function pnm(pid) { var p = (PERS || []).filter(function (x) { return x.pid === pid; })[0]; return p ? kort(p.nm) : pid; }
  /* aanhaken: iemand van de ploeg heeft die dag al dienst (of is al in dienst); de anderen krijgen vanaf een rit dezelfde ritten en hetzelfde einde */
  function haakH(id, p) {
    if (DAY < today() || !LIST) return "";
    var dv = function (m) { return LIST.filter(function (v) { return v.pid === m; })[0] || null; };
    var met = p.leden.filter(function (m) { var v = dv(m); return v && !v.vrij && (v.items || []).length; }), zonder = p.leden.filter(function (m) { return !dv(m); });
    if (!met.length || !zonder.length) return "";
    var bron = met.indexOf(PLH.bron) >= 0 ? PLH.bron : met[0], v = dv(bron), live = DAY === today(), now = Date.now();
    var R = v.items.map(function (i, k) { return { i: i, k: k }; }).filter(function (o) { return isRit(o.i) && (!live || o.i.t0 >= now - 2 * 6e4); });
    var van = R.some(function (o) { return o.k === PLH.van; }) ? PLH.van : R.length ? R[0].k : -1;
    var st = function (m) { var w = dv(m); return live && w.stand && w.stand.k && w.stand.k !== "uit" ? W("al in dienst", "déjà en service") : W("dienst", "service") + " " + hm(w.beg ? w.beg.t : w.items[0].t0) + "–" + hm(w.end ? w.end.t : w.items[w.items.length - 1].t1); };
    return '<div class="plgp plgh"><b class="plghh">🔗 ' + esc(W("Aanhaken bij een collega die al dienst heeft", "Rejoindre un collègue déjà en service")) + '</b>' +
      '<label class="abf"><span>' + esc(W("Collega met dienst", "Collègue en service")) + '</span><select id="plhb">' + met.map(function (m) { return '<option value="' + esc(m) + '"' + (m === bron ? " selected" : "") + '>' + esc(pnm(m) + " · " + st(m)) + '</option>'; }).join("") + '</select></label>' +
      (R.length ? '<label class="abf"><span>' + esc(W("Instappen vanaf", "Monter à partir de")) + '</span><select id="plhv">' + R.map(function (o) { var i = o.i; return '<option value="' + o.k + '"' + (o.k === van ? " selected" : "") + '>' + esc(hm(i.t0) + " · " + (i.c && i.k === "ns" ? i.c + " " : "") + i.nr + " · " + (F() ? i.anf || i.an : i.an) + " → " + (F() ? i.bnf || i.bn : i.bn)) + '</option>'; }).join("") + '</select></label>'
        : '<p class="abnote bad">' + esc(W("Geen rit meer om bij aan te haken.", "Plus aucun train à rejoindre.")) + '</p>') +
      '<div class="abf"><span>' + esc(W("Wie haakt aan", "Qui rejoint")) + '</span><div class="plgd">' + zonder.map(function (m) { return '<label class="plgc"><input type="checkbox" data-plhm="' + esc(m) + '" checked><span>' + esc(pnm(m)) + '</span></label>'; }).join("") + '</div></div>' +
      (R.length ? '<button type="button" class="abnew" data-plhaak="' + esc(id) + '" data-bron="' + esc(bron) + '">' + esc(W("Laten aanhaken bij " + pnm(bron), "Faire rejoindre " + pnm(bron))) + '</button>' : '') +
      '<p class="abnote">' + esc(W("Ze krijgen vanaf die rit dezelfde ritten en hetzelfde einde, melden zich 15 minuten ervoor aan op het opstapstation en worden aan elkaar gekoppeld.", "Ils reçoivent les mêmes trajets et la même fin à partir de ce train, prennent leur service 15 minutes avant à la gare de départ et sont associés.")) + '</p></div>';
  }
  function ploegen() {
    var h = '<div class="pldb"><button type="button" data-plgback="1">‹ ' + esc(W("Planning", "Planning")) + '</button><h3>👥 ' + esc(W("Ploegen", "Équipes")) + '</h3><button type="button" class="abnew" data-plgnew="1">+ ' + esc(W("Nieuwe ploeg", "Nouvelle équipe")) + '</button></div>' + msgH();
    if (PLG === null) return h + '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    if (PLGE) { var D = (PERS || []).filter(function (p) { return ["mc", "co", "st", "vl", "bv"].indexOf(p.fn) >= 0; });
      return h + '<div class="pc"><label class="abf"><span>' + esc(W("Naam van de ploeg", "Nom de l’équipe")) + '</span><input id="plgnm" maxlength="40" value="' + esc(PLGE.nm) + '"></label><div class="plgl">' +
        D.map(function (p) { return '<label class="plgc"><input type="checkbox" data-plgm="' + esc(p.pid) + '"' + (PLGE.leden.indexOf(p.pid) >= 0 ? " checked" : "") + '><span>' + esc(kort(p.nm)) + '<small>' + esc(p.pid + " · " + fnTx(p.fn)) + '</small></span></label>'; }).join("") +
        '</div><div class="pa"><button type="button" class="abnew" data-plgsave="1">' + esc(W("Opslaan", "Enregistrer")) + '</button><button type="button" data-plgcancel="1">' + esc(W("Annuleren", "Annuler")) + '</button>' + (PLGE.id ? '<button type="button" data-plgdel="' + esc(PLGE.id) + '">' + esc(W("Verwijderen", "Supprimer")) + '</button>' : '') + '</div></div>'; }
    var ids = Object.keys(PLG);
    if (!ids.length) h += '<p class="abnote">' + esc(W("Nog geen ploegen. Een ploeg is een vaste groep collega's die je samen inplant; ze worden op die dagen aan elkaar gekoppeld.", "Pas encore d’équipe. Une équipe est un groupe fixe de collègues planifiés ensemble ; ils sont associés ces jours-là.")) + '</p>';
    var tpl = (LIST || []).filter(function (v) { return !v.vrij && (v.items || []).length; });
    h += '<div class="plc">' + ids.map(function (id) { var p = PLG[id], open = PLGP === id;
      var x = '<div class="pc"><h5>' + esc(p.nm) + '<small>' + p.leden.length + " " + esc(W("leden", "membres")) + '</small></h5><div class="ps">' + p.leden.map(function (m) { return esc(pnm(m)); }).join(" · ") + '</div><div class="pa"><button type="button" data-plgedit="' + esc(id) + '">' + esc(W("Aanpassen", "Modifier")) + '</button><button type="button" class="' + (open ? "" : "abnew") + '" data-plgp="' + esc(open ? "" : id) + '">' + esc(open ? W("Sluiten", "Fermer") : W("Ploeg inplannen", "Planifier l’équipe")) + '</button></div>';
      if (open) { var dd = []; for (var k = 0; k < 7; k++) dd.push(addDay(DAY >= today() ? DAY : today(), k));
        x += '<div class="plgp"><div class="abf"><span>' + esc(W("Ritten van deze dienst (" + dayTx(DAY) + ")", "Trajets de ce service (" + dayTx(DAY) + ")")) + '</span>' + (tpl.length ? '<select id="plgtpl">' + tpl.map(function (v) { return '<option value="' + esc(v.pid) + '">' + esc(v.nm + " · " + hm(v.items[0].t0) + "–" + hm(v.items[v.items.length - 1].t1) + " · " + v.items.filter(isRit).map(function (i) { return i.nr; }).join(", ")) + '</option>'; }).join("") + '</select>' : '<small>' + esc(W("Plan eerst op deze dag één dienst als voorbeeld; de ploeg krijgt dezelfde ritten.", "Planifie d’abord un service ce jour-là comme modèle ; l’équipe reçoit les mêmes trajets.")) + '</small>') + '</div>' +
          '<div class="abf"><span>' + esc(W("Dagen", "Jours")) + '</span><div class="plgd">' + dd.map(function (d, i) { return '<label class="plgc"><input type="checkbox" data-plgd="' + d + '"' + (i === 0 ? " checked" : "") + '><span>' + esc(dayTx(d)) + '</span></label>'; }).join("") + '</div></div>' +
          (tpl.length ? '<button type="button" class="abnew" data-plgplan="' + esc(id) + '">' + esc(W("Hele ploeg inplannen", "Planifier toute l’équipe")) + '</button>' : '') + '<p class="abnote">' + esc(W("Wie op een dag al een dienst of vrij heeft, wordt overgeslagen. De ploeg wordt die dagen aan elkaar gekoppeld.", "Ceux qui ont déjà un service ou un repos ce jour-là sont ignorés. L’équipe est associée ces jours-là.")) + '</p></div>' + haakH(id, p); }
      return x + '</div>'; }).join("") + '</div>';
    return h;
  }
  function haakClick(ds, b) {
    if (ds.kvok || ds.kvnee) { var kk = (ds.kvok || ds.kvnee).split("|"), kq = KV.filter(function (q) { return q.d === kk[0] && q.pid === kk[1]; })[0] || { nm: kk[1], mnm: "" }; b.disabled = true;
      api({ op: "kvok", d: kk[0], pid: kk[1], ok: !!ds.kvok }).then(function (j) { BAD = !j.ok;
        MSG = j.ok ? (j.st === "ok" ? W(kq.nm + " is gekoppeld aan " + kq.mnm + (j.kind === "haak" ? " en heeft nu ook een dienst" : "") + ".", kq.nm + " est associé à " + kq.mnm + (j.kind === "haak" ? " et a maintenant aussi un service" : "") + ".") : W("Aanvraag afgewezen.", "Demande refusée."))
          : j.error === "voorbij" ? W("Die rit is al vertrokken of de dienst van de collega is veranderd. Plan het zelf of wijs af.", "Ce train est parti ou le service du collègue a changé. Planifie-le toi-même ou refuse.") : j.error === "heb" ? W("Die collega heeft intussen vrij of verlof.", "Ce collègue a entre-temps un repos ou un congé.") : j.error === "al" ? W("Deze aanvraag is al afgehandeld.", "Cette demande a déjà été traitée.") : errTx(j);
        LIST = null; load(); draw(); }); return true; }
    if (ds.hok || ds.hnee) { var hpid = ds.hok || ds.hnee, hq = HAAK.filter(function (q) { return q.pid === hpid; })[0]; b.disabled = true;
      api({ op: "haakok", pid: hpid, ok: !!ds.hok }).then(function (j) { BAD = !j.ok;
        MSG = j.ok ? (j.st === "ok" ? W((hq ? hq.nm : hpid) + " haakt aan bij " + (hq ? hq.bnm : "") + " en is gekoppeld. De dienst staat in HS In dienst.", (hq ? hq.nm : hpid) + " rejoint " + (hq ? hq.bnm : "") + " et est associé. Le service est dans CFH En service.") : W("Aanvraag afgewezen.", "Demande refusée."))
          : j.error === "voorbij" ? W("Die rit is al vertrokken of de dienst van de collega is veranderd. Plan het zelf of wijs af.", "Ce train est parti ou le service du collègue a changé. Planifie-le toi-même ou refuse.") : j.error === "heb" ? W("Die collega heeft intussen al een dienst.", "Ce collègue a déjà un service entre-temps.") : j.error === "al" ? W("Deze aanvraag is al afgehandeld.", "Cette demande a déjà été traitée.") : errTx(j);
        LIST = null; load(); draw(); }); return true; }
    return false;
  }
  function plgClick(ds, b) {
    if (ds.plgback) { VIEW = "ov"; PLGE = null; MSG = ""; draw(); return true; }
    if (ds.plgnew) { PLGE = { id: "", nm: "", leden: [] }; draw(); return true; }
    if (ds.plgedit) { var p = PLG[ds.plgedit]; PLGE = { id: ds.plgedit, nm: p.nm, leden: p.leden.slice() }; draw(); return true; }
    if (ds.plgcancel) { PLGE = null; draw(); return true; }
    if (ds.plgp !== undefined) { PLGP = ds.plgp || null; draw(); return true; }
    if (ds.plgsave) { PLGE.nm = ($("plgnm") || {}).value || ""; PLGE.leden = [].map.call($("plm").querySelectorAll("[data-plgm]:checked"), function (x) { return x.dataset.plgm; }); b.disabled = true;
      api({ op: "plgsave", id: PLGE.id || undefined, nm: PLGE.nm, leden: PLGE.leden }).then(function (j) { BAD = !j.ok; MSG = j.ok ? W("Ploeg opgeslagen.", "Équipe enregistrée.") : j.error === "leden" ? W("Kies minstens twee collega's.", "Choisis au moins deux collègues.") : j.error === "naam" ? W("Geef de ploeg een naam.", "Donne un nom à l’équipe.") : errTx(j); if (j.ok) PLGE = null; plgLoad(); draw(); }); return true; }
    if (ds.plgdel) { if (!confirm(W("Ploeg verwijderen? Geplande diensten blijven staan.", "Supprimer l’équipe ? Les services planifiés restent."))) return true;
      api({ op: "plgdel", id: ds.plgdel }).then(function (j) { BAD = !j.ok; MSG = j.ok ? W("Ploeg verwijderd.", "Équipe supprimée.") : errTx(j); PLGE = null; plgLoad(); }); return true; }
    if (ds.plhaak) { var hv = +(($("plhv") || {}).value), hp = [].map.call($("plm").querySelectorAll("[data-plhm]:checked"), function (x) { return x.dataset.plhm; });
      if (!hp.length || !(hv >= 0)) { MSG = W("Kies een rit en minstens één collega.", "Choisis un train et au moins un collègue."); BAD = true; draw(); return true; } b.disabled = true;
      api({ op: "plghaak", id: ds.plhaak, d: DAY, bron: ds.bron, van: hv, pids: hp }).then(function (j) { BAD = !j.ok;
        MSG = j.ok ? W(j.gepland.length + " aangehaakt bij " + pnm(ds.bron) + " en gekoppeld" + (j.bezet.length ? "; " + j.bezet.length + " overgeslagen (al een dienst of vrij)" : "") + ".", j.gepland.length + " ont rejoint " + pnm(ds.bron) + " et sont associés" + (j.bezet.length ? " ; " + j.bezet.length + " ignorés (déjà un service ou repos)" : "") + ".")
          : j.error === "voorbij" ? W("Die rit is al vertrokken. Kies een latere.", "Ce train est déjà parti. Choisis-en un plus tard.") : j.error === "geendienst" ? W("Die collega heeft geen dienst meer op deze dag.", "Ce collègue n’a plus de service ce jour-là.") : errTx(j);
        if (j.ok) { PLGP = null; PLH = { bron: "", van: -1 }; LIST = null; load(); } draw(); }); return true; }
    if (ds.plgplan) { var v = pv(($("plgtpl") || {}).value), days = [].map.call($("plm").querySelectorAll("[data-plgd]:checked"), function (x) { return x.dataset.plgd; });
      if (!v || !days.length) { MSG = W("Kies een voorbeelddienst en minstens één dag.", "Choisis un service modèle et au moins un jour."); BAD = true; draw(); return true; } b.disabled = true;
      api({ op: "plgplan", id: ds.plgplan, d: DAY, days: days, items: v.items, beg: v.beg, end: v.end }).then(function (j) { BAD = !j.ok;
        MSG = j.ok ? W(j.gepland.length + " diensten gepland en gekoppeld" + (j.bezet.length ? "; " + j.bezet.length + " overgeslagen (al een dienst of vrij)" : "") + ".", j.gepland.length + " services planifiés et associés" + (j.bezet.length ? " ; " + j.bezet.length + " ignorés (déjà un service ou repos)" : "") + ".") : errTx(j);
        if (j.ok) { PLGP = null; LIST = null; load(); } draw(); }); return true; }
    return false;
  }
  function logTx(l) { var M = { plan: ["gepland", "planifié"], wijz: ["aangepast", "modifié"], bij: ["bijgestuurd", "régulé"], ok: ["akkoord", "d’accord"], bev: ["planning geaccepteerd", "planning accepté"], vrij: ["vrij / verlof gepland", "repos / congé planifié"], nok: ["niet akkoord", "pas d’accord"], req: ["bijsturing gevraagd", "régulation demandée"], keep: ["geen wijziging", "pas de changement"], uit: ["uit dienst", "fin de service"] }, m = M[l.a]; return (m ? W(m[0], m[1]) : l.a) + (l.x && l.a !== "ok" ? " · " + l.x : ""); }
  function overview() {
    var t = today(), h = '<div class="pldb"><button type="button" data-day="-1" aria-label="' + esc(W("Vorige dag", "Jour précédent")) + '">‹</button><h3>' + esc(dayTx(DAY)) + '</h3>' +
      (DAY !== t ? '<button type="button" data-day="0">' + esc(W("Vandaag", "Aujourd’hui")) + '</button>' : '') + '<button type="button" data-day="1" aria-label="' + esc(W("Volgende dag", "Jour suivant")) + '">›</button>' +
      (DAY >= t && ADM() ? '<button type="button" class="abnew" data-new="1">+ ' + esc(W("Dienst plannen", "Planifier un service")) + '</button><button type="button" data-vr="1">🌿 ' + esc(W("Vrij / verlof plannen", "Planifier repos / congé")) + '</button>' : '') + (ADM() ? '<button type="button" data-ploegen="1">👥 ' + esc(W("Ploegen", "Équipes")) + '</button>' : '') + '</div>' + msgH() +
      (TPD && ADM() ? '<div class="pltpd"><b>' + esc(W("Reisdag klaar: " + TPD.list.length + " echte treinen van " + dayTx(TPD.d), "Journée prête : " + TPD.list.length + " vrais trains du " + dayTx(TPD.d))) + '</b><small>' + esc(tpPast() ? W("Die dag is voorbij. Kies op welke dag dezelfde ritten als dienst komen.", "Ce jour est passé. Choisis le jour où les mêmes trajets deviennent un service.") : W("Kies een collega en maak er een dienst van.", "Choisis un collègue et crées-en un service.")) + '</small><div class="plrow">' + tpPick() + '<button type="button" class="abnew" data-new="1" data-tpd="1">' + esc(W("Dienst maken", "Créer le service")) + '</button><button type="button" data-tpx="1">' + esc(W("Weggooien", "Abandonner")) + '</button></div></div>' : '');
    var IN = INBOX.map(function (v) { var s = state(v); if (!s || s[0] === "g" || s[0] === "b") return ""; var q = v.req && v.req.st === "open";
      return '<div class="plq ' + (s[0] === "y" ? "y" : "r") + '"><span class="ic"><span>' + (q ? "!" : s[0] === "y" ? "?" : "×") + '</span></span><span><b>' + esc(v.nm) + ' · ' + esc(v.pid) + '</b><small>' + esc(s[1]) + (q && v.req.wh && v.req.wh.st ? ' · ' + esc(W("nu: ", "maintenant : ") + v.req.wh.st + (v.req.wh.tr ? " · " + v.req.wh.tr : "")) : '') + '</small></span>' +
        '<span class="qa"><button type="button" class="' + (q ? "abnew" : "") + '" data-ed="' + esc(v.pid) + '" data-d="' + esc(v.d) + '">' + esc(W("Bijsturen", "Réguler")) + '</button>' + (q ? '<button type="button" data-keep="' + esc(v.pid) + '" data-d="' + esc(v.d) + '">' + esc(W("Geen wijziging", "Pas de changement")) + '</button>' : '') + '</span></div>'; }).join("");
    IN += HAAK.map(function (q) { var nr = ((q.c && String(q.nr).indexOf(q.c) !== 0 ? q.c + " " : "") + q.nr).trim();
      return '<div class="plq y plhq"><span class="ic"><span>🔗</span></span><span><b>' + esc(q.nm) + ' · ' + esc(q.pid) + '</b><small>' + esc(W("Wil aanhaken bij " + q.bnm + " vanaf " + nr + " om " + hm(q.t0) + " in " + q.an + " (gekoppeld met een code, heeft vandaag geen dienst)", "Veut rejoindre " + q.bnm + " à partir du " + nr + " à " + hm(q.t0) + " à " + (q.anf || q.an) + " (associé par code, pas de service aujourd’hui)")) + '</small></span>' +
        '<span class="qa"><button type="button" class="abnew" data-hok="' + esc(q.pid) + '">' + esc(W("Goedkeuren", "Accepter")) + '</button><button type="button" data-hnee="' + esc(q.pid) + '">' + esc(W("Afwijzen", "Refuser")) + '</button></span></div>'; }).join("");
    IN += KV.map(function (q) { var nr = ((q.c && String(q.nr).indexOf(q.c) !== 0 ? q.c + " " : "") + (q.nr || "")).trim(), k = esc(q.d + "|" + q.pid), vd = q.d === today() ? W("vandaag", "aujourd’hui") : dayTx(q.d);
      return '<div class="plq y plkv"><span class="ic"><span>👥</span></span><span><b>' + esc(q.nm) + ' · ' + esc(q.pid) + '</b><small>' + esc(W("Wil gekoppeld worden aan " + q.mnm, "Veut être associé à " + q.mnm) + " · " + vd + (q.kind === "haak" ? W(" · heeft geen dienst, haakt aan vanaf " + nr + " om " + hm(q.t0) + " in " + q.an, " · pas de service, rejoint à partir du " + nr + " à " + hm(q.t0) + " à " + (q.anf || q.an)) : W(" · heeft al dienst", " · a déjà un service"))) + (q.x ? '<br>“' + esc(q.x) + '”' : '') + '</small></span>' +
        '<span class="qa"><button type="button" class="abnew" data-kvok="' + k + '">' + esc(W("Goedkeuren", "Accepter")) + '</button><button type="button" data-kvnee="' + k + '">' + esc(W("Afwijzen", "Refuser")) + '</button></span></div>'; }).join("");
    IN += (window.HSRijdt ? HSRijdt.vr() : []).map(function (q) { var p = HSRijdt.post(q);
      return '<div class="plq ' + p.c + ' plrv notr"><span class="ic"><span>' + (p.c === "g" ? "✓" : p.c === "y" ? "?" : "!") + '</span></span><span><b>' + esc(q.nm) + ' · ' + esc(q.pid) + '</b><small>' + esc(p.t) + '</small></span>' +
        '<span class="qa"><button type="button" class="' + (p.c === "y" ? "" : "abnew") + '" data-rv="' + esc(q.id) + '">' + esc(p.a) + '</button>' + (p.b ? '<button type="button" data-rvb="' + esc(q.id) + '">' + esc(p.b) + '</button>' : '') + '</span></div>'; }).join("");
    if (IN) h += '<section class="plin" aria-label="' + esc(W("Postbak", "À traiter")) + '"><h4>' + esc(KV.some(function (q) { return q.d !== today(); }) ? W("Wacht op jou", "En attente") : W("Wacht op jou (vandaag)", "En attente (aujourd’hui)")) + '</h4>' + IN + '</section>';
    if (LIST === null) return h + '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    var L = LIST.slice().sort(function (a, b) { return (a.vrij ? 1 : 0) - (b.vrij ? 1 : 0) || ((a.items[0] || {}).t0 || 0) - ((b.items[0] || {}).t0 || 0); });
    h += '<div class="plc">' + L.map(card).join("") + (DAY >= t && ADM() ? '<button type="button" class="pce" data-new="1"><span><b>+ ' + esc(W("Dienst plannen", "Planifier un service")) + '</b>' + esc(L.length ? W("voor een andere collega", "pour un autre collègue") : W("Nog niemand ingepland op deze dag.", "Personne n’est encore planifié ce jour-là.")) + '</span></button>' : '') + '</div>';
    if (L.length && noMe()) h += '<p class="abnote">' + esc(W("Staat je eigen dienst ertussen? Zet ‘Dit ben ik’ bij je nummer in HS-personeel, dan kun je hem hier accepteren.", "Ton propre service est dans la liste ? Coche « C’est moi » pour ton matricule dans le personnel pour pouvoir l’accepter ici.")) + '</p>';
    if (!L.length && DAY < t) h += '<p class="abnote">' + esc(W("Geen diensten op deze dag.", "Aucun service ce jour-là.")) + '</p>';
    return h;
  }

  /* ---------- dienst samenstellen / bijsturen ---------- */
  function edit(pid, d) {
    if (d && d !== DAY) { DAY = d; LIST = null; load(); } // andere dag: de lijst van die dag ophalen (wie al ingepland is)
    var v = pid && (LIST || []).concat(INBOX).filter(function (x) { return x.pid === pid && x.d === DAY; })[0];
    var base = v ? (v.pend && v.pend.st === "open" && v.pend.items ? v.pend.items : v.items) : [];
    var po = v && v.pend && v.pend.st === "open" && v.pend.items, B = v ? (po && "beg" in v.pend ? v.pend.beg : v.beg) : null, E = v ? (po && "end" in v.pend ? v.pend.end : v.end) : null;
    ED = { pid: v ? v.pid : "", nm: v ? v.nm : "", rev: v ? v.rev : 0, items: JSON.parse(JSON.stringify(base)), bij: !!(v && DAY === today() && !v.vrij), had: !!v, x: "", vrij: "", vx: v && v.vrij ? v.vx || "" : "",
      beg: B ? Object.assign({}, B) : null, end: E ? Object.assign({}, E) : null, bAuto: !B, eAuto: !E, sp: v ? spOf(v.pid) : "" };
    if (v && !B && !E) ends();
    ADD = { k: "rit", net: "hs", st: "", tm: "", deps: null, pick: null, dur: 30, t1: "" }; addDefaults();
    EDI = null; opFix(); VIEW = "ed"; MSG = ""; BAD = false; draw(); net().then(function () { if (VIEW === "ed") { if (ED.beg && !ED.beg.a) { var b = stObj(ED.beg.an); if (b) ED.beg = Object.assign(b, { t: ED.beg.t }); } if (ED.end && !ED.end.a) { var e = stObj(ED.end.an); if (e) ED.end = Object.assign(e, { t: ED.end.t }); } addDefaults(); draw(); } }).catch(function () { MSG = W("HS-net kon niet laden.", "Le réseau CFH n’a pas pu être chargé."); BAD = true; draw(); });
  }
  /* ritten die eerder via "Uit tekst" altijd NS kregen: regionale soort (ST, S, RS, RE, RB) of nummer vanaf 20000 is geen NS. Dan de vervoerder bij NS navragen. */
  function opFix() {
    var E = ED; if (E.bij) return;
    E.items.filter(function (i) { return i.k === "ns" && !i.bt && HS.opNaam(i.op) === "NS" && (/^(ST|S|RS|RE|RB)\s*\d*$/i.test(i.c || "") && !/^S\d/i.test(i.c || "") || +i.nr >= 20000); }).forEach(function (i) {
      fetch(TRAIN_API + "?journey=" + encodeURIComponent(String(i.nr).replace(/\D/g, "")) + "&dateTime=" + encodeURIComponent(nsIso(i.t0))).then(function (q) { return q.json(); }).then(function (j) {
        var o = HS.opNaam(j && j.op); if (!o || o === "NS" || ED !== E || E.items.indexOf(i) < 0) return; i.op = o; if (EDI && EDI.i === i) EDI.d.op = o; if (!MSG) { MSG = W("Vervoerder verbeterd. Sla op om het te bewaren.", "Transporteur corrigé. Enregistre pour le conserver."); BAD = false; } if (!EDI) draw(); }).catch(function () {}); });
  }
  function last() { return ED.items[ED.items.length - 1] || null; }
  function isMe(pid) { // je eigen kaart: ingelogd met je personeelsnummer, of met de hoofdcode en "Dit ben ik" in HS-personeel
    if (window.PERM && PERM.pid) return PERM.pid === pid;
    return !!((PERS || []).filter(function (p) { return p.pid === pid; })[0] || {}).ik; }
  function noMe() { return ADM() && !(window.PERM && PERM.pid) && PERS && !PERS.some(function (p) { return p.ik; }); } // hoofdcode, maar nog geen "Dit ben ik"
  function spOf(pid) { return ((PERS || []).filter(function (p) { return p.pid === pid; })[0] || {}).sp || ""; }
  function stObj(name, net) {
    if (net === "ns") { var n = nsFind(name); return n ? { a: "NS:" + n.c, an: n.n, anf: n.n } : name ? { a: "", an: name, anf: name } : null; } // NS-station: alleen uit de NS-lijst
    var s = window.HS && HS.net && HS.net.get() ? stFind(name) : null; return s ? { a: s.id, an: s.n, anf: s.nf || s.n } : name ? { a: "", an: name, anf: name } : null; }
  /* begin en eind automatisch: standplaats (of het eerste/laatste station), 15 min voor de eerste en 10 min na de laatste rit; met de hand aangepast = blijft staan */
  function ends() {
    var f = ED.items[0], l = last(); if (!f) return;
    /* alleen bus, tram of metro (en pauzes): aanmelden op de eerste halte, uit dienst op de laatste, niet op de standplaats */
    var R = ED.items.filter(isRit), onlyB = R.length > 0 && R.every(function (i) { return i.bt; }) && ED.items.every(function (i) { return i.bt || i.k === "pz"; });
    if (onlyB && ED.bAuto) ED.beg = { a: R[0].a || "", an: R[0].an, anf: R[0].anf || R[0].an, t: f.t0 - 15 * 6e4 };
    if (onlyB && ED.eAuto) { var lr = R[R.length - 1]; ED.end = { a: lr.b || "", an: lr.bn, anf: lr.bnf || lr.bn, t: l.t1 + 10 * 6e4 }; }
    if (onlyB) { if (!ED.bAuto && ED.beg && ED.beg.t > f.t0) ED.beg.t = f.t0; if (!ED.eAuto && ED.end && ED.end.t < l.t1) ED.end.t = l.t1; return; }
    if (ED.bAuto) { var b = ED.sp ? stObj(ED.sp) : { a: f.a, an: f.an, anf: f.anf }; if (b) ED.beg = Object.assign(b, { t: f.t0 - 15 * 6e4 }); }
    else if (ED.beg && ED.beg.t > f.t0) ED.beg.t = f.t0;
    if (ED.eAuto) { var e = ED.sp ? stObj(ED.sp) : (function (x) { return { a: x.id, an: x.n, anf: x.nf }; })(endSt(l)); if (e) ED.end = Object.assign(e, { t: l.t1 + 10 * 6e4 }); }
    else if (ED.end && ED.end.t < l.t1) ED.end.t = l.t1;
  }
  /* een trein om te passagieren van→naar, vertrek na "na"; voor = uiterlijk aankomen (optioneel) */
  function ride(from, to, na, voor) {
    if (!from || !to || isNs(from) || isNs(to) || !(window.HS && HS.net && HS.net.get())) return null; // passagiers-voorstel alleen binnen HS-net
    var D = HS.net.departures(from, new Date(na), 40) || [], best = null;
    D.forEach(function (e) { if (best || e.pass || e.np || e.x || !e.trip || !e.trip.stops) return; var S = e.trip.stops;
      for (var k = e.j + 1; k < S.length; k++) if (S[k].s === to && !S[k].ps) { var arr = HS.net.ms(e.trip, S[k].arr); if (!voor || arr <= voor) best = { e: e, k: k, arr: arr }; return; } });
    return best;
  }
  function psItem(r) { var e = r.e, tr = e.trip, a = tr.stops[e.j].s, b = tr.stops[r.k].s;
    return { k: "ps", nr: tnr(e), c: HS.net.catTx(e.line.cat, false) || "", a: a, an: stName(a, false), anf: stName(a, true), b: b, bn: stName(b, false), bnf: stName(b, true), t0: e.pt, t1: r.arr, sp: String(e.tr || "") }; }
  var SUG = {};
  function checks() {
    var f = ED.items[0], l = last(), h = ""; SUG = {}; if (!f) return "";
    if (ED.beg && ED.beg.t > f.t0) h += '<div class="plchk bad"><b>' + esc(W("Aanmelden ligt na de eerste rit.", "La prise de service est après le premier train.")) + '</b></div>';
    if (ED.end && ED.end.t < l.t1) h += '<div class="plchk bad"><b>' + esc(W("Uit dienst ligt voor het einde van de laatste rit.", "La fin de service précède la fin du dernier train.")) + '</b></div>';
    if (ED.beg && ED.beg.a && f.a && ED.beg.a !== f.a) {
      var r1 = ride(ED.beg.a, f.a, ED.beg.t, f.t0 - 3 * 6e4); if (r1) SUG.b = psItem(r1);
      h += '<div class="plchk"><b>' + esc(W("Aanmelden in " + bName(ED.beg) + ", eerste rit vanaf " + iName(f) + ".", "Prise de service à " + bName(ED.beg) + ", premier train depuis " + iName(f) + ".")) + '</b>' + esc(W("Hoe komt " + (ED.pid || "de collega") + " daar?", "Comment " + (ED.pid || "le collègue") + " s’y rend-il ?")) +
        '<div class="row">' + (SUG.b ? '<button type="button" class="sug" data-sug="b">' + esc(W("Passagieren met ", "Voyager avec ") + SUG.b.nr + " " + hm(SUG.b.t0) + " → " + iName(SUG.b, true) + W(" (aan ", " (arr. ") + hm(SUG.b.t1) + ")") + '</button>' : '') + '<button type="button" data-fixb="1">' + esc(W("Aanmelden in ", "Prise de service à ") + iName(f)) + '</button></div></div>';
    }
    var le = endSt(l);
    if (ED.end && ED.end.a && le.id && ED.end.a !== le.id) {
      var r2 = ride(le.id, ED.end.a, l.t1 + 2 * 6e4, null); if (r2) SUG.e = psItem(r2);
      h += '<div class="plchk"><b>' + esc(W("Laatste rit eindigt in " + iName(l, true) + ", uit dienst in " + bName(ED.end) + ".", "Le dernier train arrive à " + iName(l, true) + ", fin de service à " + bName(ED.end) + ".")) + '</b>' + esc(W("Hoe komt " + (ED.pid || "de collega") + " daar? Passagieren met een trein:", "Comment " + (ED.pid || "le collègue") + " s’y rend-il ? Voyager avec un train :")) +
        '<div class="row">' + (SUG.e ? '<button type="button" class="sug" data-sug="e">' + esc(W("Passagieren met ", "Voyager avec ") + SUG.e.nr + " " + hm(SUG.e.t0) + " → " + iName(SUG.e, true) + W(" (aan ", " (arr. ") + hm(SUG.e.t1) + ")") + '</button>' : '') + '<button type="button" data-fixe="1">' + esc(W("Uit dienst in ", "Fin de service à ") + iName(l, true)) + '</button></div></div>';
    } else if (ED.end && ED.beg && f) h += '<div class="plchk ok">✓ ' + esc(W("Sluit aan: aanmelden in " + bName(ED.beg) + ", uit dienst in " + bName(ED.end) + ".", "Cohérent : prise de service à " + bName(ED.beg) + ", fin à " + bName(ED.end) + ".")) + '</div>';
    return h;
  }
  function endRow(k, x) {
    var nl = k === "b" ? "Aanmelden in" : "Uit dienst in", fr = k === "b" ? "Prise de service à" : "Fin de service à", isSp = ED.sp && x && bName(x).toLowerCase() === String(ED.sp).toLowerCase();
    var nn = ED[k + "Net"] || (x && isNs(x.a) ? "ns" : "hs");
    return '<div class="plend"><span class="ico" aria-hidden="true">' + (k === "b" ? "▶" : "■") + '</span><label class="abf"><span>' + esc(W(nl, fr)) + ' <span class="plnet sm" role="group">' + netBtns("data-enet=\"" + k + "\"", nn) + '</span></span><input id="pl' + k + 's" list="' + (nn === "ns" ? "plnsl" : "plstl") + '" autocomplete="off" value="' + esc(bName(x)) + '"></label><label class="abf"><span>' + esc(W("Om", "À")) + '</span><input id="pl' + k + 't" type="time" value="' + (x ? hhmm(x.t) : "") + '"></label><span class="std">' + (isSp ? esc(W("= standplaats", "= résidence")) : "") + '</span></div>';
  }
  function netBtns(attr, cur) { return [["hs", W("HS", "CFH")], ["ns", "NS"]].map(function (x) { return '<button type="button" ' + attr + ' data-net="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + esc(x[1]) + '</button>'; }).join(""); }
  function nsList() { return NSST ? '<datalist id="plnsl">' + NSST.map(function (x) { return '<option value="' + esc(x.n) + '">'; }).join("") + '</datalist>' : ''; }
  function hhmm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function at(tm) { return new Date(DAY + "T" + (tm || "00:00")).getTime(); }
  function addDefaults() { var l = last(); if (EDI && EDI.rep) { var q = EDI.i; ADD.st = F() ? q.anf || q.an : q.an; ADD.tm = hhmm(q.t0); ADD.net = isNs(q.a) || (q.k === "ns" && !q.bt) ? "ns" : "hs"; if (ADD.net === "ns") nsStations(); } else if (l) { var e = endSt(l); ADD.st = F() ? e.nf || e.n : e.n; ADD.tm = hhmm(l.t1); if (e.id) ADD.net = isNs(e.id) ? "ns" : "hs"; if (ADD.net === "ns") nsStations(); } else { ADD.tm = ADD.tm || (DAY === today() ? hhmm(Date.now() + 10 * 6e4) : "06:00"); } ADD.deps = null; ADD.pick = null; if (ADD.st && (ADD.net === "ns" ? NSST : window.HS && HS.net && HS.net.get())) deps(); }
  function deps() {
    if (ADD.net === "ns") return nsDeps();
    var s = stFind(ADD.st); if (!s) { ADD.deps = []; return; }
    var D = HS.net.departures(s.id, new Date(at(ADD.tm)), 14) || [];
    ADD.deps = D.filter(function (e) { return !e.pass && !e.np && e.trip && e.trip.stops; }).slice(0, 12);
  }
  /* NS-vertrekken op de gekozen dag en tijd (echte NS-gegevens; zonder data: geen lijst) */
  function nsDeps() {
    var s = nsFind(ADD.st); if (!s) { ADD.deps = []; return; }
    var t = at(ADD.tm), key = s.c + "|" + t; ADD.nsk = key; ADD.deps = null; ADD.nsErr = false;
    fetch(TRAIN_API + "?station=" + encodeURIComponent(s.c) + "&n=20&stock=0&dateTime=" + encodeURIComponent(nsIso(t))).then(function (r) { return r.json(); }).then(function (j) {
      if (ADD.nsk !== key) return; var D = j && j.payload && j.payload.departures;
      if (!Array.isArray(D)) { ADD.deps = []; ADD.nsErr = true; draw(); return; }
      ADD.deps = D.map(function (d) { var p = d.product || {}; return { ns: 1, st: s, pt: nsT(d.plannedDateTime), nr: String(p.number || ""), ln: p.lineNumber || p.categoryCode || "", op: p.operatorName || "", dest: d.direction || "", tr: d.plannedTrack || "", x: !!d.cancelled }; })
        .filter(function (e) { return e.pt && e.nr; }).slice(0, 14); draw();
    }).catch(function () { if (ADD.nsk !== key) return; ADD.deps = []; ADD.nsErr = true; draw(); });
  }
  /* tussenhaltes van een NS-trein (waar uitstappen), met echte aankomsttijden */
  function nsPick(e) {
    ADD.pick = { ns: 1, e: e, stops: null }; draw(); var pk = ADD.pick;
    fetch(TRAIN_API + "?journey=" + encodeURIComponent(e.nr) + "&dateTime=" + encodeURIComponent(nsIso(e.pt))).then(function (r) { return r.json(); }).then(function (j) {
      if (ADD.pick !== pk) return; var S = (j && j.stops) || [], i0 = -1;
      S.forEach(function (x, i) { if (i0 < 0 && (x.uic && x.uic === e.st.u || x.n.toLowerCase() === e.st.n.toLowerCase())) i0 = i; });
      pk.stops = i0 < 0 ? [] : S.slice(i0 + 1).filter(function (x) { return x.pa && !x.x; }).map(function (x) { var n = NSST && NSST.filter(function (z) { return z.u && z.u === x.uic; })[0];
        return { n: x.n, c: n ? n.c : "", arr: nsT(x.pa), tr: x.ptr || "" }; });
      draw();
    }).catch(function () { if (ADD.pick !== pk) return; pk.stops = []; draw(); });
  }
  /* ---------- bus, tram, metro en veer: echte OV-dienstregeling (Transitous via de Worker), altijd passagieren ---------- */
  var BTMM = { BUS: "bus", COACH: "bus", TRAM: "tram", SUBWAY: "metro", METRO: "metro", FERRY: "veer" }, BTMC = { bus: ["Bus", "Bus"], tram: ["Tram", "Tram"], metro: ["Metro", "Métro"], veer: ["Veer", "Bateau"] };
  function btmCol(c) { return /^[0-9a-f]{6}$/i.test(String(c || "").replace("#", "")) ? "#" + String(c).replace("#", "") : "#1f4e8c"; }
  function btmChip(line, col) { var c = btmCol(col), r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16), light = (r * 299 + g * 587 + b * 114) / 1000 > 160;
    return '<b class="plbtl" style="background:' + c + ';color:' + (light ? "#0b1020" : "#fff") + '">' + esc(line) + '</b>'; }
  function btmFind(q) { q = String(q || "").trim(); ADD.bq = q; if (q.length < 2) { ADD.bhs = null; keepDraw(); return; } var key = q; clearTimeout(btmFind.t);
    btmFind.t = setTimeout(function () { fetch(TRAIN_API + "?bushalte=" + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (j) { if (ADD.bq !== key) return; ADD.bhs = (j && j.stops) || []; ADD.bErr = !(j && j.stops); keepDraw(); })
      .catch(function () { if (ADD.bq !== key) return; ADD.bhs = []; ADD.bErr = true; keepDraw(); }); }, 300); }
  /* alleen de lijst onder het zoekveld verversen: het veld zelf blijft staan (focus en toetsenbord blijven) */
  function keepDraw() { var r = $("plbr"); if (r && $("plbh")) r.innerHTML = btmRes(); else draw(); }
  function btmDeps() { var s = ADD.bstop; if (!s) return; var t = at(ADD.tm), key = s.id + "|" + t; ADD.bk = key; ADD.bdeps = null; ADD.bpick = null; ADD.bErr = false; draw();
    fetch(TRAIN_API + "?btmdep=" + encodeURIComponent(s.id) + "&time=" + encodeURIComponent(new Date(t).toISOString())).then(function (r) { return r.json(); }).then(function (j) {
      if (ADD.bk !== key) return; if (!j || !Array.isArray(j.deps)) { ADD.bdeps = []; ADD.bErr = true; draw(); return; }
      ADD.bdeps = j.deps.map(function (d) { return { pt: Date.parse(d.pt), line: d.line, dir: d.dir, op: d.op, col: d.col, t: d.t, tr: d.tr, sn: d.sn || s.n, sid: d.sid || "", x: d.x, bt: BTMM[String(d.mode || "BUS").toUpperCase()] || "bus" }; })
        .filter(function (e) { return e.pt >= t - 6e4 && e.line; }).sort(function (a, b) { return a.pt - b.pt; }).slice(0, 16); draw();
    }).catch(function () { if (ADD.bk !== key) return; ADD.bdeps = []; ADD.bErr = true; draw(); }); }
  function btmPick(e) { ADD.bpick = { e: e, stops: null }; draw(); var pk = ADD.bpick;
    fetch(TRAIN_API + "?bustrip=" + encodeURIComponent(e.t)).then(function (r) { return r.json(); }).then(function (j) {
      if (ADD.bpick !== pk) return; var S = (j && j.stops) || [], i0 = -1;
      S.forEach(function (x, i) { var pd = Date.parse(x.pd || x.pt || ""); if (i0 < 0 && (pd === e.pt || x.n === e.sn)) i0 = i; });
      pk.stops = i0 < 0 ? [] : S.slice(i0 + 1).map(function (x) { return { n: x.n, id: x.id || "", arr: Date.parse(x.pa || x.pt || ""), tr: x.ptr || x.tr || "", x: x.x }; }).filter(function (x) { return x.arr > 0 && !x.x; }); draw();
    }).catch(function () { if (ADD.bpick !== pk) return; pk.stops = []; draw(); }); }
  function addBtm(k) { var p = ADD.bpick, e = p.e, x = p.stops[k]; if (!x) return; var bt = e.bt || "bus";
    put({ k: "ns", pg: 1, bt: bt, nr: String(e.line).slice(0, 12), c: BTMC[bt][0], op: e.op, dir: e.dir, col: btmCol(e.col), a: "", an: e.sn, anf: e.sn, b: "", bn: x.n, bnf: x.n, t0: e.pt, t1: x.arr, sp: e.tr, sp2: x.tr, sid: e.sid || "", sid2: x.id || "" });
    ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ends(); ADD.bpick = null; ADD.bdeps = null; ADD.bstop = null; ADD.bq = x.n; ADD.tm = hhmm(x.arr); MSG = ""; draw(); btmFind(x.n); }
  function btmH() {
    var h = '<p class="abmsg">' + esc(W("Echte dienstregeling van bus, tram, metro en veer. Je reist altijd mee als passagier.", "Horaires réels des bus, trams, métros et bateaux. Tu voyages toujours comme passager.")) + '</p>' +
      '<div class="plrow"><label class="abf"><span>' + esc(W("Halte", "Arrêt")) + '</span><input id="plbh" autocomplete="off" placeholder="' + esc(W("bijv. Assen, Busstation", "p. ex. Assen, Busstation")) + '" value="' + esc(ADD.bq || "") + '"></label><label class="abf" style="flex:0 1 130px"><span>' + esc(W("Vanaf", "À partir de")) + '</span><input id="pltm" type="time" value="' + esc(ADD.tm) + '"></label></div>';
    return h + '<div id="plbr">' + btmRes() + '</div>';
  }
  function btmRes() {
    var h = "";
    if (ADD.bhs && !ADD.bstop) h += ADD.bhs.length ? '<div class="pldp">' + ADD.bhs.map(function (x, i) { return '<button type="button" data-bhs="' + i + '"><span class="tm">📍</span><span><b>' + esc(x.n) + '</b>' + (x.a ? ' · ' + esc(x.a) : '') + '</span><span></span></button>'; }).join("") + '</div>'
      : '<p class="abnote' + (ADD.bErr ? ' bad' : '') + '">' + esc(ADD.bErr ? W("Geen live data: haltes zoeken lukt nu niet.", "Pas de données en direct : recherche d’arrêts impossible.") : W("Geen halte gevonden.", "Aucun arrêt trouvé.")) + '</p>';
    if (!ADD.bstop) return h;
    h += '<p class="abmsg">📍 <b>' + esc(ADD.bstop.n) + '</b> <button type="button" data-bunst="1">' + esc(W("Andere halte", "Autre arrêt")) + '</button></p>';
    var P = ADD.bpick;
    if (P) return h + '<p class="abmsg">' + esc(W("Uitstappen in:", "Descendre à :")) + ' ' + btmChip(P.e.line, P.e.col) + ' ' + esc(P.e.dir) + ' · ' + hm(P.e.pt) + '</p>' + (P.stops === null ? '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>' : P.stops.length ? '<div class="plch">' + P.stops.map(function (x, i) { return '<button type="button" data-boff="' + i + '">' + esc(x.n) + ' · ' + hm(x.arr) + '</button>'; }).join("") + '<button type="button" data-bunpick="1">' + esc(W("Ander vertrek", "Autre départ")) + '</button></div>' : '<p class="abnote bad">' + esc(W("Geen live data over de haltes van deze rit.", "Pas de données sur les arrêts de ce trajet.")) + ' <button type="button" data-bunpick="1">' + esc(W("Ander vertrek", "Autre départ")) + '</button></p>');
    if (ADD.bdeps === null) return h + '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    var L = {}; ADD.bdeps.forEach(function (e) { L[e.line] = e.col; }); var LN = Object.keys(L);
    if (LN.length > 1) h += '<div class="plnet" role="group">' + ['<button type="button" data-bln="" aria-pressed="' + !ADD.bln + '">' + esc(W("Alle lijnen", "Toutes les lignes")) + '</button>'].concat(LN.slice(0, 10).map(function (l) { return '<button type="button" data-bln="' + esc(l) + '" aria-pressed="' + (ADD.bln === l) + '">' + esc(l) + '</button>'; })).join("") + '</div>';
    var D = ADD.bdeps.filter(function (e) { return !ADD.bln || e.line === ADD.bln; });
    return h + (D.length ? '<div class="pldp">' + D.map(function (e) { var i = ADD.bdeps.indexOf(e); return '<button type="button" data-bdep="' + i + '"' + (e.x ? ' class="x"' : '') + '><span class="tm">' + hm(e.pt) + '</span><span>' + btmChip(e.line, e.col) + ' ' + esc(e.dir) + '<small style="display:block;color:var(--dm)">' + esc((e.op ? e.op + " · " : "") + W(BTMC[e.bt][0], BTMC[e.bt][1]).toLowerCase()) + (e.x ? ' · ' + esc(W("rijdt niet", "supprimé")) : '') + '</small></span>' + (e.tr ? '<span class="sp">' + esc(e.tr) + '</span>' : '<span></span>') + '</button>'; }).join("") + '</div>'
      : '<p class="abnote' + (ADD.bErr ? ' bad' : '') + '">' + esc(ADD.bErr ? W("Geen live data: de dienstregeling kon niet geladen worden.", "Pas de données en direct : horaires indisponibles.") : W("Geen vertrekken gevonden rond deze tijd.", "Aucun départ trouvé vers cette heure.")) + '</p>');
  }
  /* ---------- ritten uit tekst: één rit per regel ("S61 Assen - Meppel | 09:52 - 10:21", "BUS 99 (Perron B) Sneek Busstation - Harlingen Havenplein | 12:46 - 13:39").
     Elke regel wordt opgezocht in de echte dienstregeling: treinen bij NS (?station + ?journey), bus/tram/metro/veer via Transitous (?bushalte, ?btmdep, ?bustrip),
     stations die alleen in HS Net bestaan in HS Net. Niets verzonnen: niet gevonden = rood, meerdere = kiezen. ---------- */
  var TX = { s: "", rows: null, pg: 1, busy: 0 }, TXMODE = { BUS: "bus", TRAM: "tram", METRO: "metro", VEER: "veer", BOOT: "veer", FERRY: "veer", PONT: "veer" };
  function txNorm(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.,'’()\/]/g, " ").replace(/\s+/g, " ").trim(); }
  /* zelfde halte/station: precies dezelfde naam, alleen woorden als "station" of "bahnhof" tellen niet mee. Geen voorvoegsel:
     "Delfzijl" is niet "Delfzijl West", "Groningen" niet "Groningen Europapark". */
  function txKey(x) { return txNorm(x).replace(/\b(station|stn|bahnhof|bhf|bf|hbf|hauptbahnhof|gare|centraal|busstation)\b/g, function (w) { return w === "busstation" ? "bus" : ""; }).replace(/\s+/g, " ").trim(); }
  function txEq(a, b) { var x = txKey(a), y = txKey(b); return !!x && x === y; }
  function txLoose(a, b) { a = txNorm(a); b = txNorm(b); return !!a && !!b && (a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0); }
  function txParse(line) {
    var L = String(line || "").replace(/\s+/g, " ").trim(); if (!L) return null;
    var m = L.match(/(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})\s*$/); if (!m) return { raw: L, bad: W("Geen tijden gevonden (vertrek - aankomst).", "Pas d’horaires trouvés (départ - arrivée).") };
    var t0 = at(String(m[1]).padStart(2, "0") + ":" + m[2]), t1 = at(String(m[3]).padStart(2, "0") + ":" + m[4]); if (t1 < t0) t1 += 864e5; // na middernacht
    var rest = L.slice(0, m.index).replace(/[|\s]+$/, "").trim(), w = rest.split(" "), mode = "", code = "", note = "";
    if (TXMODE[(w[0] || "").toUpperCase()]) { mode = TXMODE[w.shift().toUpperCase()]; if (w.length && !/^\(/.test(w[0])) code = w.shift(); }
    else if (/^[A-Za-z]{0,4}\d{1,4}[a-z]?$/.test(w[0] || "") || /^(IC|ICE|ICD|SPR|ST|S|RS|RE|SNG|TGV|HST|EC|EN|NJ)$/i.test(w[0] || "")) code = w.shift();
    rest = w.join(" "); var n = rest.match(/^\(([^)]*)\)\s*/); if (n) { note = n[1]; rest = rest.slice(n[0].length); }
    var p = rest.split(/\s+(?:-|–|→|->|naar)\s+/); if (p.length < 2) return { raw: L, bad: W("Van en naar niet gevonden (gebruik “van - naar”).", "Départ et arrivée introuvables (utilise « de - à »).") };
    var tr = (note.match(/(?:perron|spoor|platform|quai|voie)\s*([0-9A-Za-z]{1,3})/i) || [])[1] || "";
    return { raw: L, mode: mode, code: code, note: note, tr: tr, a: p[0].trim(), b: p.slice(1).join(" - ").trim(), t0: t0, t1: t1 };
  }
  function txJ(u) { return fetch(TRAIN_API + u).then(function (r) { return r.json(); }); }
  /* trein bij NS: vertrekken rond de tijd, dan per kandidaat de rit ophalen en kijken of hij bij "naar" aankomt */
  function txNs(R) {
    var A = nsFind(R.a), B = nsFind(R.b);
    if (!A || !B) { var hA = stFind(R.a), hB = stFind(R.b); if (hA && hB) return Promise.resolve(txHs(R, hA, hB)); R.st = "no"; R.why = W((A ? R.b : R.a) + " staat niet in de NS-stationslijst.", (A ? R.b : R.a) + " n’est pas dans la liste des gares NS."); return Promise.resolve(); }
    return txNsPlan(R, A, B).then(function (hit) { if (hit) return; return txNsDep(R, A, B); });
  }
  /* NS-reisplanner (?from&to&dateTime): één vraag per regel, werkt ook dagen vooruit. Alleen een rechtstreekse trein die rond jouw tijden vertrekt en aankomt. */
  function txNsPlan(R, A, B) {
    return txJ("?from=" + encodeURIComponent(A.c) + "&to=" + encodeURIComponent(B.c) + "&dateTime=" + encodeURIComponent(nsIso(R.t0 - 2 * 6e4))).then(function (j) {
      var seen = {}, O = [];
      ((j && j.trips) || []).forEach(function (t) { (t.legs || []).filter(function (l) { return !l.walk && l.p; }).forEach(function (l) {
        var t0 = nsT(l.o && l.o.pt), t1 = nsT(l.d && l.d.pt); if (!(Math.abs(t0 - R.t0) <= 2 * 6e4 && Math.abs(t1 - R.t1) <= 5 * 6e4)) return;
        if (!txEq(l.o.n, A.n) || !txEq(l.d.n, B.n)) return; var k = l.p.nr + "|" + t0; if (seen[k]) return; seen[k] = 1;
        var op = l.p.op || (/^\s*(stoptrein|sneltrein|sprinter|intercity( direct)?)\s*$/i.test(l.p.n || "") ? "" : l.p.n || ""); /* vervoerder uit de NS-reisplanner, bv. "Blauwnet Arriva Stoptrein" */
        O.push({ lab: (((String(l.p.n || "").match(/(stoptrein|sneltrein|sprinter|intercity( direct)?)\s*$/i) || [])[0] || l.p.n || l.p.c) + " " + l.p.nr).trim() + (HS.opNaam(op) ? " · " + HS.opNaam(op) : "") + (l.o.ptr ? " · " + W("spoor ", "voie ") + l.o.ptr : ""), it: { k: "ns", nr: String(l.p.nr || ""), c: R.code || l.p.c || l.p.n || "", op: HS.opNaam(op), a: "NS:" + A.c, an: A.n, anf: A.n, b: "NS:" + B.c, bn: B.n, bnf: B.n, t0: t0, t1: t1, sp: l.o.ptr || "", sp2: l.d.ptr || "" }, x: l.x }); }); });
      if (!O.length) { R.nsPlanWhy = j && j.trips ? "planner: geen rechtstreekse trein" : "planner: geen data"; return false; }
      R.opts = O; R.ch = 0; R.st = O.length > 1 ? "kies" : "ok"; return true;
    }).catch(function () { R.nsPlanWhy = "planner: geen verbinding"; return false; });
  }
  /* terugval binnen NS: vertrekken op het station rond de tijd, dan per trein de rit (?station + ?journey) */
  function txNsDep(R, A, B) {
    return txJ("?station=" + encodeURIComponent(A.c) + "&n=30&stock=0&dateTime=" + encodeURIComponent(nsIso(R.t0 - 3 * 6e4))).then(function (j) {
      var D = j && j.payload && j.payload.departures; if (!Array.isArray(D)) { R.st = "no"; R.why = W("Geen live data van NS.", "Pas de données NS en direct."); return; }
      var C = D.map(function (d) { var p = d.product || {}; return { ns: 1, st: A, pt: nsT(d.plannedDateTime), nr: String(p.number || ""), ln: p.lineNumber || p.categoryCode || "", cat: p.shortCategoryName || p.categoryCode || "", op: p.operatorName || "", dest: d.direction || "", tr: d.plannedTrack || "", x: !!d.cancelled }; })
        .filter(function (e) { return e.nr && Math.abs(e.pt - R.t0) <= 2 * 6e4; });
      var cd = txNorm(R.code).replace(/\s/g, ""); if (cd) C.sort(function (p, q) { var a = txNorm(p.ln).replace(/\s/g, "") === cd || txNorm(p.cat).replace(/\s/g, "") === cd ? 0 : 1, b = txNorm(q.ln).replace(/\s/g, "") === cd || txNorm(q.cat).replace(/\s/g, "") === cd ? 0 : 1; return a - b || Math.abs(p.pt - R.t0) - Math.abs(q.pt - R.t0); });
      C = C.slice(0, 4); if (!C.length) { R.st = "no"; R.why = W("Geen trein rond " + hhmm(R.t0) + " in " + A.n + ".", "Aucun train vers " + hhmm(R.t0) + " à " + A.n + "."); return; }
      return Promise.all(C.map(function (e) { return txJ("?journey=" + encodeURIComponent(e.nr) + "&dateTime=" + encodeURIComponent(nsIso(e.pt))).then(function (jj) {
        var S = (jj && jj.stops) || [], i0 = -1, hit = null; S.forEach(function (x, i) { if (i0 < 0 && (x.uic && x.uic === A.u || txEq(x.n, A.n))) i0 = i; });
        if (i0 >= 0) for (var i = i0 + 1; i < S.length && !hit; i++) { var x = S[i]; if (x.pa && (x.uic && x.uic === B.u || txEq(x.n, B.n))) hit = { n: x.n, c: B.c, arr: nsT(x.pa), tr: x.ptr || "", x: x.x }; }
        return hit ? { e: e, x: hit } : null; }).catch(function () { return null; }); })).then(function (H) {
        H = H.filter(Boolean).filter(function (h) { return Math.abs(h.x.arr - R.t1) <= 5 * 6e4; });
        if (!H.length) { R.st = "no"; R.why = W("Geen trein " + A.n + " → " + B.n + " rond " + hhmm(R.t0) + ".", "Aucun train " + A.n + " → " + B.n + " vers " + hhmm(R.t0) + "."); return; }
        R.opts = H.map(function (h) { var e = h.e, x = h.x; return { lab: (e.ln || e.cat) + " " + e.nr + (HS.opNaam(e.op) ? " · " + HS.opNaam(e.op) : "") + (e.tr ? " · " + W("spoor ", "voie ") + e.tr : ""), it: { k: "ns", nr: e.nr, c: e.ln || e.cat, op: e.op, a: "NS:" + A.c, an: A.n, anf: A.n, b: "NS:" + B.c, bn: B.n, bnf: B.n, t0: e.pt, t1: x.arr, sp: e.tr, sp2: x.tr }, x: e.x || x.x }; });
        R.ch = 0; R.st = R.opts.length > 1 && !(cd && R.opts.filter(function (o) { return txNorm(o.it.c).replace(/\s/g, "") === cd; }).length === 1) ? "kies" : "ok";
        if (R.st === "ok" && cd) R.ch = Math.max(0, R.opts.map(function (o) { return txNorm(o.it.c).replace(/\s/g, "") === cd; }).indexOf(true));
      }); });
  }
  function txHs(R, A, B) { var rr = ride(A.id, B.id, R.t0 - 2 * 6e4); if (!rr || Math.abs(rr.e.pt - R.t0) > 2 * 6e4) { R.st = "no"; R.why = W("Geen HS-rit rond " + hhmm(R.t0) + ".", "Aucun train CFH vers " + hhmm(R.t0) + "."); return; }
    var it = psItem(rr); R.opts = [{ lab: (it.c + " " + it.nr).trim() + (it.sp ? " · " + W("spoor ", "voie ") + it.sp : ""), it: it, hs: 1 }]; R.ch = 0; R.st = "ok"; }
  /* bus/tram/metro/veer: halte zoeken, vertrekken van die lijn rond de tijd, dan de rit en de halte "naar" */
  /* NS eerst; vindt NS de trein niet (station niet bij NS, geen trein, geen data), dan Transitous (ook Duitse treinen) */
  function txTrain(R) {
    return txNs(R).then(function () { if (R.st !== "no" || (R.opts && R.opts[0] && R.opts[0].hs)) return; var why = R.why;
      return txBtm(R, 1).then(function () { if (R.st === "no") R.why = why + " " + W("Ook niet bij Transitous.", "Pas non plus chez Transitous."); else R.nsWhy = why; }); });
  }
  function txBtm(R, rail) {
    return txJ("?bushalte=" + encodeURIComponent(R.a)).then(function (j) {
      var A0 = (j && j.stops) || [], H = A0.filter(function (x) { return txEq(x.n, R.a); }).slice(0, 3); if (!H.length) H = A0.filter(function (x) { return txLoose(x.n, R.a); }).slice(0, 2);
      if (!H.length) { R.st = "no"; R.why = W("Halte “" + R.a + "” niet gevonden.", "Arrêt « " + R.a + " » introuvable."); return; }
      return Promise.all(H.map(function (h) { return txJ("?btmdep=" + encodeURIComponent(h.id) + "&time=" + encodeURIComponent(new Date(R.t0 - 3 * 6e4).toISOString()) + (rail ? "&rail=1" : "")).then(function (jd) {
        return ((jd && jd.deps) || []).map(function (d) { return { pt: Date.parse(d.pt), line: d.line, nr: d.nr || "", dir: d.dir, op: d.op, col: d.col, t: d.t, tr: d.tr, sn: d.sn || h.n, sid: d.sid || "", x: d.x, bt: rail ? "" : BTMM[String(d.mode || "BUS").toUpperCase()] || "bus" }; }); }).catch(function () { return []; }); })).then(function (DD) {
        var seen = {}, C = [].concat.apply([], DD).filter(function (e) { var k = e.t + "|" + e.pt; if (seen[k]) return false; seen[k] = 1; return Math.abs(e.pt - R.t0) <= 2 * 6e4 && (rail || !R.code || txNorm(e.line) === txNorm(R.code)); });
        if (rail && R.code) C.sort(function (p, q) { return (txNorm(p.line) === txNorm(R.code) ? 0 : 1) - (txNorm(q.line) === txNorm(R.code) ? 0 : 1); }); C = C.slice(0, 4);
        if (!C.length) { R.st = "no"; R.why = W((R.code ? "Lijn " + R.code + " niet" : "Niets") + " gevonden rond " + hhmm(R.t0) + " in " + H[0].n + ".", (R.code ? "Ligne " + R.code + " introuvable" : "Rien trouvé") + " vers " + hhmm(R.t0) + " à " + H[0].n + "."); return; }
        return Promise.all(C.map(function (e) { return txJ("?bustrip=" + encodeURIComponent(e.t)).then(function (jt) {
          var S = (jt && jt.stops) || [], i0 = -1, hit = null; S.forEach(function (x, i) { var pd = Date.parse(x.pd || x.pt || ""); if (i0 < 0 && (pd === e.pt || x.n === e.sn)) i0 = i; });
          if (i0 >= 0) for (var i = i0 + 1; i < S.length && !hit; i++) { var x = S[i]; if (!x.x && txEq(x.n, R.b)) hit = { n: x.n, id: x.id || "", arr: Date.parse(x.pa || x.pt || ""), tr: x.ptr || x.tr || "" }; }
          return hit && hit.arr > 0 ? { e: e, x: hit } : null; }).catch(function () { return null; }); })).then(function (HH) {
          HH = HH.filter(Boolean).filter(function (h) { return Math.abs(h.x.arr - R.t1) <= 6 * 6e4; });
          if (R.tr && HH.length > 1) { var pt = HH.filter(function (h) { return String(h.e.tr || "").toUpperCase() === R.tr.toUpperCase(); }); if (pt.length) HH = pt; }
          if (!HH.length) { R.st = "no"; R.why = W("Geen rit naar “" + R.b + "” rond " + hhmm(R.t0) + ".", "Aucun trajet vers « " + R.b + " » vers " + hhmm(R.t0) + "."); return; }
          if (rail) { R.opts = HH.map(function (h) { var e = h.e, x = h.x, ln = e.line || R.code || ""; return { tr: 1, lab: (ln + " " + (e.nr || "")).trim() + (e.op ? " · " + e.op : "") + (e.tr ? " · " + W("spoor ", "voie ") + e.tr : "") + " · Transitous",
              it: { k: "ns", nr: String(e.nr || ln).slice(0, 12), c: ln, op: e.op, dir: e.dir, src: "tr", a: "", an: e.sn, anf: e.sn, b: "", bn: x.n, bnf: x.n, t0: e.pt, t1: x.arr, sp: e.tr, sp2: x.tr }, x: e.x }; });
            if (R.code && R.opts.length > 1) { var cc = R.opts.filter(function (o) { return txNorm(o.it.c) === txNorm(R.code); }); if (cc.length === 1) R.opts = cc; }
            R.ch = 0; R.st = R.opts.length > 1 ? "kies" : "ok"; delete R.why; return; }
          R.opts = HH.map(function (h) { var e = h.e, x = h.x, bt = e.bt || R.mode || "bus"; return { lab: W(BTMC[bt][0], BTMC[bt][1]) + " " + e.line + (e.op ? " · " + e.op : "") + ((e.tr || R.tr) ? " · " + W("perron ", "quai ") + (e.tr || R.tr) : ""), col: btmCol(e.col),
            it: { k: "ns", pg: 1, bt: bt, nr: String(e.line).slice(0, 12), c: BTMC[bt][0], op: e.op, dir: e.dir, col: btmCol(e.col), a: "", an: e.sn, anf: e.sn, b: "", bn: x.n, bnf: x.n, t0: e.pt, t1: x.arr, sp: e.tr || R.tr, sp2: x.tr, sid: e.sid || "", sid2: x.id || "" }, x: e.x }; });
          R.ch = 0; R.st = R.opts.length > 1 ? "kies" : "ok";
        }); }); }).catch(function () { R.st = "no"; R.why = W("Geen live data: de dienstregeling kon niet geladen worden.", "Pas de données en direct : horaires indisponibles."); });
  }
  function txRun() {
    var el = $("pltx"); if (el) TX.s = el.value; var lines = TX.s.split(/\r?\n/).map(txParse).filter(Boolean);
    TX.rows = lines.map(function (R) { if (R.bad) { R.st = "no"; R.why = R.bad; } else R.st = "zoek"; return R; }); TX.busy = 1; draw();
    var todo = TX.rows.filter(function (R) { return R.st === "zoek"; }), i = 0;
    function next() { if (i >= todo.length) return Promise.resolve(); var R = todo[i++]; return (R.mode ? txBtm(R) : txTrain(R)).catch(function () { R.st = "no"; R.why = W("Geen live data.", "Pas de données en direct."); }).then(function () { if (R.st === "zoek") R.st = "no"; keepTx(); }).then(next); }
    return nsStations().then(function () { return Promise.all([next(), next(), next()]); }).then(function () { TX.busy = 0; draw(); });
  }
  function keepTx() { var e = $("pltxr"); if (e) e.innerHTML = txRes(); else draw(); }
  function txRes() {
    if (!TX.rows) return "";
    var n = { ok: 0, kies: 0, no: 0, zoek: 0 }; TX.rows.forEach(function (R) { n[R.st] = (n[R.st] || 0) + 1; });
    var h = '<div class="pltxs"><span class="ok">✓ ' + n.ok + ' ' + esc(W("gevonden", "trouvés")) + '</span>' + (n.kies ? '<span class="wa">? ' + n.kies + ' ' + esc(W("kiezen", "à choisir")) + '</span>' : '') + (n.no ? '<span class="no">✕ ' + n.no + ' ' + esc(W("niet gevonden", "introuvables")) + '</span>' : '') + (n.zoek ? '<span>' + n.zoek + ' ' + esc(W("zoeken…", "recherche…")) + '</span>' : '') + '</div>';
    h += '<div class="pltxl">' + TX.rows.map(function (R, i) { var o = R.opts && R.opts[R.ch], it = o && o.it, bus = !!R.mode || (it && it.bt);
      var cc = R.code || (it && it.c) || "", chip = it && it.bt ? btmChip(it.nr, it.col) : R.mode && cc ? btmChip(cc, "") : cc ? '<b class="plnsl">' + esc(cc) + '</b>' : '';
      var h2 = '<div class="pltxr ' + R.st + '" data-txi="' + i + '"><span class="ic">' + (R.st === "ok" ? "✓" : R.st === "kies" ? "?" : R.st === "no" ? "✕" : "…") + '</span><span class="tm">' + (R.t0 ? hhmm(it ? it.t0 : R.t0) + "–" + hhmm(it ? it.t1 : R.t1) : "") + '</span><span>' + chip + '</span><span class="rt">' + esc(it ? (it.an + " → " + it.bn) : R.a ? R.a + " → " + R.b : R.raw) + '</span><span class="lb">' + esc(R.st === "no" ? R.why || "" : R.st === "zoek" ? W("zoeken…", "recherche…") : o ? o.lab + (o.x ? " · " + W("rijdt niet", "supprimé") : "") + (R.nsWhy ? " (NS: " + R.nsWhy + ")" : "") : "") + '</span>' + (R.st !== "zoek" && R.st !== "no" ? '<button type="button" data-txx="' + i + '" aria-label="' + esc(W("Overslaan", "Ignorer")) + '">✕</button>' : '<span></span>') + '</div>';
      if (R.st === "kies") h2 += '<div class="plch pltxk">' + R.opts.map(function (q, k) { return '<button type="button" data-txc="' + i + ':' + k + '" aria-pressed="' + (k === R.ch) + '">' + hm(q.it.t0) + " " + esc(q.lab) + '</button>'; }).join("") + '</div>';
      return h2; }).join("") + '</div>';
    var go = TX.rows.filter(function (R) { return R.st === "ok" || R.st === "kies"; }).length;
    if (!TX.busy && go) h += '<div class="plrow" style="margin-top:8px"><button type="button" class="abnew" data-txadd="1">' + esc(W(go + (go === 1 ? " rit" : " ritten") + " toevoegen", "Ajouter " + go + (go === 1 ? " trajet" : " trajets"))) + '</button>' + (n.kies ? '<span class="abnote" style="margin:0">' + esc(W("Bij de gele regels geldt de gekozen rit.", "Pour les lignes jaunes, le trajet choisi compte.")) + '</span>' : '') + '</div>';
    return h;
  }
  function txH() {
    return '<p class="abmsg">' + esc(W("Plak of typ je ritten, één per regel: lijn van - naar | vertrek - aankomst. Treinen zoek ik bij NS, bus/tram/metro (begin met BUS, TRAM of METRO) in de echte OV-dienstregeling.", "Colle ou tape tes trajets, un par ligne : ligne de - à | départ - arrivée. Les trains sont cherchés chez NS, bus/tram/métro (commence par BUS, TRAM ou METRO) dans les horaires réels.")) + '</p>' +
      '<textarea id="pltx" rows="8" spellcheck="false" placeholder="S61 Assen - Meppel | 09:52 - 10:21&#10;BUS 99 (Perron B) Sneek Busstation - Harlingen Havenplein | 12:46 - 13:39">' + esc(TX.s) + '</textarea>' +
      '<div class="plrow"><div class="pltab" role="group">' + [[1, W("Passagieren", "Voyager")], [0, W("Rit (dienst)", "Train (service)")]].map(function (x) { return '<button type="button" data-txpg="' + x[0] + '" aria-pressed="' + (TX.pg === x[0]) + '">' + esc(x[1]) + '</button>'; }).join("") + '</div><button type="button" class="abnew" data-txgo="1"' + (TX.busy ? " disabled" : "") + '>' + esc(TX.busy ? W("Zoeken…", "Recherche…") : W("Opzoeken", "Rechercher")) + '</button></div>' +
      '<div id="pltxr">' + txRes() + '</div>';
  }
  function txAdd() {
    var n = 0; TX.rows.forEach(function (R) { if (R.st !== "ok" && R.st !== "kies") return; var it = Object.assign({}, R.opts[R.ch].it); if (!it.bt && !R.opts[R.ch].hs) { if (TX.pg) it.pg = 1; else delete it.pg; } if (R.opts[R.ch].hs && !TX.pg) it.k = "rit"; put(it); n++; });
    ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ends(); TX.rows = null; MSG = W(n + (n === 1 ? " rit" : " ritten") + " toegevoegd. Vergeet niet op te slaan.", n + (n === 1 ? " trajet ajouté" : " trajets ajoutés") + ". N’oublie pas d’enregistrer."); BAD = false; draw();
  }
  function txClick(ds) {
    if (ds.txgo) { txRun(); return true; }
    if ("txpg" in ds) { TX.pg = +ds.txpg; draw(); return true; }
    if (ds.txc) { var p = ds.txc.split(":"), R = TX.rows[+p[0]]; if (R) { R.ch = +p[1]; } keepTx(); return true; }
    if (ds.txx) { var R2 = TX.rows[+ds.txx]; if (R2) { R2.st = "no"; R2.why = W("Overgeslagen.", "Ignoré."); } keepTx(); return true; }
    if (ds.txadd) { txAdd(); return true; }
    return false;
  }
  function addNs(k) {
    var p = ADD.pick, e = p.e, x = p.stops[k]; if (!x) return;
    var nw = { k: "ns", pg: ADD.k === "ps" ? 1 : 0, nr: e.nr, c: e.ln, op: e.op, a: "NS:" + e.st.c, an: e.st.n, anf: e.st.n, b: x.c ? "NS:" + x.c : "", bn: x.n, bnf: x.n, t0: e.pt, t1: x.arr, sp: e.tr, sp2: x.tr };
    if (!nw.pg) delete nw.pg; put(nw);
    ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ends(); var kk = ADD.k; addDefaults(); ADD.k = kk; MSG = ""; draw();
  }
  /* ---------- een onderdeel aanpassen (✎): instappen/uitstappen uit de echte haltes, tijden en spoor met de hand, of een andere rit kiezen die hem vervangt ----------
     EDI = { i: het onderdeel in ED.items, d: concept, S: haltes | null (laden) | [] (geen), rep: 1 = de volgende keuze bij Toevoegen vervangt hem } */
  var EDI = null;
  function put(it) { if (EDI && EDI.rep) { var k = ED.items.indexOf(EDI.i); if (k >= 0) ED.items.splice(k, 1); EDI = null; } ED.items.push(it); }
  function itmTx(i) { return hm(i.t0) + "–" + hm(i.t1) + " " + (isRit(i) ? ((i.c && String(i.nr).indexOf(i.c) !== 0 ? i.c + " " : "") + (i.nr || "") + " " + iName(i) + " → " + iName(i, true)) : (i.k === "pz" ? W("Pauze", "Pause") : W("Reserve", "Réserve")) + (i.an ? " " + iName(i) : "")); }
  function near(tm, ref) { var t = at(tm); return ref >= at("00:00") + 864e5 && tm < "12:00" ? t + 864e5 : t; } // een rit na middernacht blijft op de volgende dag
  function itmOpen(k) {
    var i = ED.items[k]; if (!i) return; if (EDI && EDI.i === i) { EDI = null; draw(); return; }
    EDI = { i: i, d: JSON.parse(JSON.stringify(i)), S: isRit(i) && !i.bt ? null : [], rep: 0 }; MSG = ""; itmStops(); draw(); var b = $("pld").querySelector("li.pled"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "nearest" });
  }
  function itmStops() {
    var X = EDI, i = X.i; if (X.S) return;
    if (i.k !== "ns") { X.S = [];
      if (!(window.HS && HS.net && HS.net.get())) { X.S = null; net().then(function () { if (EDI === X) { X.S = null; itmHs(X); draw(); } }).catch(function () { X.S = []; draw(); }); return; }
      itmHs(X); return; }
    var nr = String(i.nr || "").replace(/\D/g, ""); if (!nr) { X.S = []; return; }
    Promise.all([fetch(TRAIN_API + "?journey=" + encodeURIComponent(nr) + "&dateTime=" + encodeURIComponent(nsIso(i.t0))).then(function (q) { return q.json(); }), nsStations()]).then(function (RR) { var j = RR[0];
      if (EDI !== X) return; var S = ((j && j.stops) || []).filter(function (x) { return !x.x && (x.pa || x.pd); }).map(function (x) { var n = NSST && NSST.filter(function (z) { return z.u && z.u === x.uic; })[0]; return { id: n ? "NS:" + n.c : "", n: x.n, nf: x.n, arr: nsT(x.pa), dep: nsT(x.pd), tr: x.ptr || "" }; });
      X.S = S.some(function (x) { return itmAt(x, i.a, i.an); }) ? S : []; /* andere trein met hetzelfde nummer: niet gebruiken */ draw();
    }).catch(function () { if (EDI === X) { X.S = []; draw(); } });
  }
  function itmHs(X) {
    var i = X.i, e = (HS.net.departures(i.a, new Date(i.t0 - 6e4), 30) || []).filter(function (e) { return e.trip && e.trip.stops && e.pt === i.t0 && tnr(e) === String(i.nr); }).sort(function (p, q) { var h = function (e) { return e.trip.stops.slice(e.j + 1).some(function (x) { return x.s === i.b && !x.ps; }) ? 0 : 1; }; return h(p) - h(q); })[0];
    X.S = e ? e.trip.stops.filter(function (x) { return !x.ps && !x.cx; }).map(function (x) { return { id: x.s, n: stName(x.s, false), nf: stName(x.s, true), arr: x.arr != null ? HS.net.ms(e.trip, x.arr) : NaN, dep: x.dep != null ? HS.net.ms(e.trip, x.dep) : NaN, tr: x.s === i.a ? String(e.tr || "") : null }; }) : [];
  }
  function itmAt(x, id, n) { return id && x.id ? x.id === id : txEq(x.n, n); }
  function itmIx() { var S = EDI.S || [], d = EDI.d, a = -1, b = -1; S.forEach(function (x, k) { if (a < 0 && itmAt(x, d.a, d.an)) a = k; }); S.forEach(function (x, k) { if (b < 0 && k > a && itmAt(x, d.b, d.bn)) b = k; }); return [a, b]; }
  function itmH() {
    var d = EDI.d, i = EDI.i, rit = isRit(i), h = "", inp = function (id, lb, v, x) { return '<label class="abf"><span>' + esc(lb) + '</span><input id="' + id + '" value="' + esc(v == null ? "" : v) + '" ' + (x || 'type="text" autocomplete="off"') + '></label>'; };
    if (rit) {
      if (!i.bt) h += '<div class="pltab" role="group" aria-label="' + esc(W("Soort", "Type")) + '">' + [[0, W("Rit (dienst)", "Train (service)")], [1, W("Passagieren", "Voyager")]].map(function (x) { return '<button type="button" data-ipg="' + x[0] + '" aria-pressed="' + ((d.k === "ps" || !!d.pg) === !!x[0]) + '">' + esc(x[1]) + '</button>'; }).join("") + '</div>';
      if (EDI.S === null) h += '<p class="abnote">' + esc(W("Haltes laden…", "Chargement des arrêts…")) + '</p>';
      else if (EDI.S.length) { var ix = itmIx(), opt = function (x, k, t, sel) { return '<option value="' + k + '"' + (sel ? " selected" : "") + '>' + esc((F() ? x.nf : x.n) + " · " + hm(t)) + '</option>'; };
        h += '<div class="plrow"><label class="abf"><span>' + esc(W("Instappen in", "Monter à")) + '</span><select id="plia">' + (ix[0] < 0 ? '<option value="">' + esc(iName(d)) + '</option>' : '') + EDI.S.map(function (x, k) { return x.dep > 0 && k < EDI.S.length - 1 ? opt(x, k, x.dep, k === ix[0]) : ""; }).join("") + '</select></label>' +
          '<label class="abf"><span>' + esc(W("Uitstappen in", "Descendre à")) + '</span><select id="plib">' + (ix[1] < 0 ? '<option value="">' + esc(iName(d, true)) + '</option>' : '') + EDI.S.map(function (x, k) { return x.arr > 0 && k > ix[0] ? opt(x, k, x.arr, k === ix[1]) : ""; }).join("") + '</select></label></div>'; }
      else if (!i.bt) h += '<p class="abnote">' + esc(W("De haltes van deze trein zijn niet gevonden. Pas de tijden zelf aan of kies een andere rit.", "Arrêts de ce train introuvables. Modifie les heures toi-même ou choisis un autre train.")) + '</p>';
      h += '<div class="plrow">' + inp("pli0", W("Vertrek", "Départ"), hhmm(d.t0), 'type="time"') + inp("pli1", W("Aankomst", "Arrivée"), hhmm(d.t1), 'type="time"') + inp("plis", i.bt ? W("Perron", "Quai") : W("Spoor", "Voie"), d.sp, 'type="text" maxlength="8" autocomplete="off"') + (d.k === "ns" && !i.bt && i.mat ? inp("plim", W("Materieel", "Matériel"), d.mat, 'type="text" maxlength="30" autocomplete="off"') : "") + '</div>';
    } else h += '<div class="plrow">' + inp("plin", i.k === "pz" ? W("Plaats (mag leeg)", "Lieu (facultatif)") : W("Station", "Gare"), iName(d), 'list="' + (isNs(d.a) ? "plnsl" : "plstl") + '" autocomplete="off"') + inp("pli0", W("Van", "De"), hhmm(d.t0), 'type="time"') + inp("pli1", W("Tot", "À"), hhmm(d.t1), 'type="time"') + '</div>';
    return h + (EDI.err ? '<p class="abnote bad" role="alert">' + esc(EDI.err) + '</p>' : '') + '<div class="pa"><button type="button" class="abnew" data-idone="1">✓ ' + esc(W("Klaar", "Terminé")) + '</button>' + (rit ? '<button type="button" data-irep="1">⇄ ' + esc(W("Andere rit kiezen", "Choisir un autre train")) + '</button>' : '') + '<button type="button" data-ix="1">' + esc(W("Annuleren", "Annuler")) + '</button></div>';
  }
  function itmInput(id, v) { if (!EDI || !ED) return false; var d = EDI.d;
    if (id === "pli0" || id === "pli1") { if (v) { var k = id === "pli0" ? "t0" : "t1"; d[k] = near(v, EDI.i[k]); if (d.t1 < d.t0 && d.t0 - d.t1 > 12 * 36e5) d.t1 += 864e5; else if (d.t1 - d.t0 >= 864e5) d.t1 -= 864e5; } }
    else if (id === "plis") d.sp = v.trim(); else if (id === "plim") d.mat = v.trim(); else if (id === "plin") EDI.plek = v.trim(); else return false; return true; }
  function itmChange(id, v) {
    if (!EDI || !ED) return false; if (itmInput(id, v)) return true; var d = EDI.d, x = EDI.S && v !== "" ? EDI.S[+v] : null; if (id !== "plia" && id !== "plib") return false; if (!x) return true;
    if (id === "plia") { d.a = x.id; d.an = x.n; d.anf = x.nf; d.t0 = x.dep; d.sp = x.tr !== null ? x.tr : itmSp(x); var ix = itmIx(); if (ix[1] < 0) { var y = EDI.S.slice(+v + 1).filter(function (z) { return z.arr > 0; })[0]; if (y) { d.b = y.id; d.bn = y.n; d.bnf = y.nf; d.t1 = y.arr; } } }
    else { d.b = x.id; d.bn = x.n; d.bnf = x.nf; d.t1 = x.arr; if (d.k === "ns" && x.tr) d.sp2 = x.tr; }
    draw(); return true;
  }
  function itmSp(x) { var e = (HS.net.departures(x.id, new Date(x.dep - 6e4), 30) || []).filter(function (e) { return e.pt === x.dep && tnr(e) === String(EDI.i.nr); })[0]; return e ? String(e.tr || "") : ""; } // spoor op het nieuwe instapstation
  function itmDone(stil) {
    var X = EDI, d = X.d, now = Date.now(); X.err = "";
    if (X.plek != null && X.plek !== iName(d)) { var s = X.plek ? (isNs(d.a) ? nsFind(X.plek) : stFind(X.plek)) : null; if (s) { var ns = isNs(d.a); d.a = ns ? "NS:" + s.c : s.id; d.an = s.n; d.anf = ns ? s.n : s.nf || s.n; } else if (d.k === "pz") { d.a = ""; d.an = d.anf = X.plek.slice(0, 60); } else X.err = W("Kies een station uit de lijst.", "Choisis une gare dans la liste."); }
    if (!X.err && !(d.t1 > d.t0)) X.err = isRit(d) ? W("De aankomst moet na het vertrek liggen.", "L’arrivée doit suivre le départ.") : W("De eindtijd moet na de begintijd liggen.", "L’heure de fin doit suivre l’heure de début.");
    if (!X.err && ED.bij && d.t0 <= now) X.err = W("Die vertrektijd is al voorbij.", "Cette heure de départ est déjà passée.");
    if (X.err) { draw(); return false; }
    var k = ED.items.indexOf(X.i), zelfde = JSON.stringify(X.i) === JSON.stringify(d); if (k >= 0) ED.items[k] = d; EDI = null; if (zelfde) { if (!stil) draw(); return true; }
    ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ends(); if (!stil) { var kk = ADD.k; if (kk === "rit" || kk === "ps") { addDefaults(); ADD.k = kk; } MSG = W("Aangepast. Vergeet niet op te slaan.", "Modifié. N’oublie pas d’enregistrer."); BAD = false; draw(); } return true;
  }
  function itmClick(ds) {
    if (ds.itm) { itmOpen(+ds.itm); return true; } if (!EDI) return false;
    if (ds.ix || ds.irepx) { EDI = null; if (ds.irepx) { var k0 = ADD.k; addDefaults(); ADD.k = k0; } draw(); return true; }
    if (ds.ipg) { var d = EDI.d, p = ds.ipg === "1"; if (d.k === "ns") { if (p) d.pg = 1; else delete d.pg; } else d.k = p ? "ps" : "rit"; draw(); return true; }
    if (ds.idone) { itmDone(); return true; }
    if (ds.irep) { var i = EDI.i; EDI.rep = 1; MSG = ""; ADD.k = i.bt ? "btm" : i.k === "ps" || i.pg ? "ps" : "rit"; ADD.pick = null;
      if (i.bt) { ADD.bstop = null; ADD.bdeps = null; ADD.bpick = null; ADD.tm = hhmm(i.t0); draw(); var q = $("plbh"); if (q) q.value = i.an; btmFind(i.an); } else { var kk = ADD.k; addDefaults(); ADD.k = kk; draw(); if (ADD.net === "ns" && !NSST) nsStations().then(function () { if (EDI && EDI.rep) { addDefaults(); ADD.k = kk; draw(); } }); }
      var b = $("pladd"); if (b && b.scrollIntoView) b.scrollIntoView({ block: "start" }); return true; }
    return false;
  }
  function warn(items, k) {
    if (!k) return ""; var p = items[k - 1], c = items[k], pe = endSt(p).id, gap = Math.round((c.t0 - p.t1) / 6e4);
    if (c.t0 < p.t1) return '<li class="plw bad">⚠ ' + esc(W("Valt over het vorige onderdeel heen.", "Chevauche l’élément précédent.")) + '</li>';
    if (pe && c.a && pe !== c.a) return '<li class="plw">⚠ ' + esc(W("Sluit niet aan: ", "Ne se suit pas : ") + iName(p, true) + " ≠ " + iName(c)) + '</li>';
    if (isRit(p) && isRit(c) && gap < 3) return '<li class="plw">⚠ ' + esc(W("Krappe overstap: ", "Correspondance courte : ") + gap + " min") + '</li>';
    if (gap > 60 && isRit(c) && isRit(p)) return '<li class="plw">ℹ ' + esc(W(gap + " min zonder pauze of reserve.", gap + " min sans pause ni réserve.")) + (ED && items === ED.items ? ' <button type="button" class="sug" data-gap="' + k + '" data-gk="pz">' + esc(W("Pauze", "Pause")) + '</button> <button type="button" class="sug" data-gap="' + k + '" data-gk="res">' + esc(W("Reserve", "Réserve")) + '</button>' : '') + '</li>';
    return "";
  }
  function editor() {
    if (EDI && ED.items.indexOf(EDI.i) < 0) EDI = null;
    var v = (LIST || []).filter(function (x) { return x.pid === ED.pid; })[0];
    var h = '<div class="pldb"><button type="button" data-back="1">‹ ' + esc(W("Overzicht", "Aperçu")) + '</button><h3>' + esc(ED.had ? (ED.bij ? W("Bijsturen", "Réguler") : W("Dienst bewerken", "Modifier le service")) : W("Dienst plannen", "Planifier un service")) + ' · ' + esc(dayTx(DAY)) + '</h3></div>';
    if (ED.bij) h += '<p class="abmsg">' + esc(W("Wat al gereden is (🔒) blijft staan. De collega krijgt de wijziging in HS In dienst en zegt Akkoord of Niet akkoord; tot dan geldt de oude dienst.", "Ce qui a déjà roulé (🔒) reste. Le collègue reçoit la modification dans CFH En service et répond D’accord ou Pas d’accord ; d’ici là, l’ancien service reste valable.")) + '</p>';
    // collega
    if (!ED.had) {
      var P = (PERS || []).slice().sort(function (a, b) { return (b.tr ? 1 : 0) - (a.tr ? 1 : 0) || a.pid.localeCompare(b.pid); }), taken = (LIST || []).map(function (x) { return x.pid; });
      h += '<section class="plsec"><h4>' + esc(W("Collega", "Collègue")) + '</h4>' + (PERS === null ? '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>' : P.length ? '<div class="plpers">' + P.map(function (p) {
        var busy = taken.indexOf(p.pid) >= 0; return '<button type="button" data-pid="' + esc(p.pid) + '" aria-pressed="' + (ED.pid === p.pid) + '"' + (busy ? ' disabled title="' + esc(W("Heeft al een dienst op deze dag", "A déjà un service ce jour-là")) + '"' : '') + '>' + esc(p.nm) + '<small>' + esc(p.pid + " · " + fnTx(p.fn)) + (busy ? " · " + esc(W("al ingepland", "déjà planifié")) : "") + '</small></button>'; }).join("") + '</div>' : '<p class="abnote">' + esc(W("Nog niemand in het register. Voeg collega’s toe bij HS-personeel.", "Personne dans le registre. Ajoute des collègues dans Personnel CFH.")) + '</p>') + '</section>';
    } else h += '<section class="plsec"><h4>' + esc(W("Collega", "Collègue")) + '</h4><b>' + esc(ED.nm) + ' · ' + esc(ED.pid) + '</b></section>';
    // soort: dienst, vrij of verlof (A)
    if (ADM() && !ED.bij) h += '<section class="plsec"><div class="pltab plvt" role="group" aria-label="' + esc(W("Soort", "Type")) + '">' + [["", W("Dienst", "Service")], ["vrij", vrTx("vrij")], ["verlof", vrTx("verlof")]].map(function (x) { return '<button type="button" class="' + x[0] + '" data-ek="' + x[0] + '" aria-pressed="' + (ED.vrij === x[0]) + '">' + esc(x[1]) + '</button>'; }).join("") + '</div></section>';
    if (ED.vrij) {
      h += '<div class="plvbig ' + (ED.vrij === "verlof" ? "l" : "v") + '"><b>' + esc((ED.nm || W("De collega", "Le collègue")) + W(ED.vrij === "verlof" ? " heeft verlof op " : " is vrij op ", ED.vrij === "verlof" ? " est en congé le " : " est en repos le ") + dayTx(DAY)) + '</b><small>' + esc(W("Geen ritten. Staat zo in Mijn planning en HS In dienst; hoeft niet geaccepteerd te worden.", "Pas de trains. Visible dans Mon planning et CFH En service ; pas besoin d’accepter.")) + '</small></div>' +
        '<label class="abf"><span>' + esc(W("Notitie (optioneel, zichtbaar voor de collega)", "Note (facultatif, visible pour le collègue)")) + '</span><input id="plvx1" maxlength="80" value="' + esc(ED.vx) + '"></label>';
      return h + msgH() + '<div class="abacts"><div class="abside"></div><button type="button" data-back="1">' + esc(W("Annuleren", "Annuler")) + '</button><button type="button" class="abok" data-save="1"' + (ED.pid ? '' : ' disabled') + '>' + esc(W(vrTx(ED.vrij) + " plannen", "Planifier " + vrTx(ED.vrij).toLowerCase())) + '</button></div>';
    }
    // onderdelen
    var net1 = window.HS && HS.net && HS.net.get(), S1 = net1 ? (net1.st || []) : [];
    h += '<section class="plsec"><h4>' + esc(W("Dienst", "Service")) + (ED.items.length ? ' · ' + hm(ED.beg ? ED.beg.t : ED.items[0].t0) + '–' + hm(ED.end ? ED.end.t : last().t1) : '') + '</h4>' +
      '<datalist id="plstl">' + S1.map(function (s) { return '<option value="' + esc(F() ? s.nf || s.n : s.n) + '">'; }).join("") + '</datalist>' + nsList() +
      (ED.items.length ? endRow("b", ED.beg) + rows(ED.items, v && ED.bij ? v.items : null, "ed", ED.beg, ED.end) + checks() + endRow("e", ED.end) : '<p class="abnote">' + esc(W("Nog leeg. Voeg hieronder ritten, pauzes of reserve toe. Aanmelden en uit dienst komen dan vanzelf op de standplaats.", "Encore vide. Ajoute ci-dessous des trains, des pauses ou de la réserve. La prise et la fin de service se mettent sur la résidence.")) + '</p>') + '</section>';
    // toevoegen
    var net0 = window.HS && HS.net && HS.net.get(), S = net0 ? (net0.st || []) : [];
    h += '<section class="plsec" id="pladd"><h4>' + esc(EDI && EDI.rep ? W("Andere rit kiezen", "Choisir un autre train") : W("Toevoegen", "Ajouter")) + '</h4>' + (EDI && EDI.rep ? '<div class="plrep"><span>⇄ ' + esc(W("Vervangt: ", "Remplace : ")) + '<b>' + esc(itmTx(EDI.i)) + '</b></span><button type="button" data-irepx="1">' + esc(W("Toch niet", "Annuler")) + '</button></div>' : '') + '<div class="pltab" role="group">' + [["rit", W("Rit", "Train")], ["ps", W("Passagieren", "Voyager")], ["btm", W("Bus/tram/metro", "Bus/tram/métro")], ["tx", W("✎ Uit tekst", "✎ Depuis un texte")], ["pz", W("Pauze", "Pause")], ["res", W("Reserve", "Réserve")]].concat(ADM() ? [["tp", W("Reisdag inlezen", "Importer une journée")]] : []).map(function (x) { return '<button type="button" data-k="' + x[0] + '" aria-pressed="' + (ADD.k === x[0]) + '">' + esc(x[1]) + '</button>'; }).join("") + '</div>' +
      (ADD.k === "ps" ? '<p class="abmsg">' + esc(W("Meerijden als reiziger om op je plek te komen. Telt niet als dienstrit.", "Voyager comme passager pour rejoindre ton poste. Ne compte pas comme train de service.")) + '</p>' : '') + (ED.items.length ? '' : '<datalist id="plstl">' + S.map(function (s) { return '<option value="' + esc(F() ? s.nf || s.n : s.n) + '">'; }).join("") + '</datalist>') +
      (ADD.k !== "tp" && ADD.k !== "btm" && ADD.k !== "tx" ? '<div class="plnet" role="group" aria-label="' + esc(W("Stations", "Gares")) + '">' + netBtns("", ADD.net).replace('>' + esc(W("HS", "CFH")) + '<', '>' + esc(W("HS-stations", "Gares CFH")) + '<').replace('>NS<', '><img src="images/ns-logo-wit.png" alt="" height="12"> ' + esc(W("NS-stations", "Gares NS")) + '<') + '</div>' : '');
    if (ADD.k === "tp") {
      if (TPD) h += '<div class="pltpd"><b>' + esc(W(TPD.list.length + " echte treinen van " + dayTx(TPD.d), TPD.list.length + " vrais trains du " + dayTx(TPD.d))) + '</b><small>' + esc(TPD.list.slice(0, 4).map(function (x) { return x.t0 + " " + x.an + " → " + x.bn; }).join(" · ") + (TPD.list.length > 4 ? " …" : "")) + '</small>' +
        '<div class="plrow">' + (tpPast() && !ED.had ? tpPick() : '') + '<button type="button" class="abnew" data-tp="1">' + esc(W("Dienst maken", "Créer le service")) + '</button><button type="button" data-tpx="1">' + esc(W("Weggooien", "Abandonner")) + '</button></div></div>';
      else h += '<p class="abmsg">' + esc(W("Zo zet je een reisdag van treinposities.nl in de planning: sleep de knop hieronder één keer naar je bladwijzerbalk. Open daarna je deellink (“ritten van” een dag) en klik op de bladwijzer. HS-Diensten opent met de echte treinen van die dag.", "Pour planifier une journée de treinposities.nl : glisse une fois le bouton ci-dessous dans ta barre de favoris. Ouvre ensuite ton lien (« ritten van » d’une journée) et clique sur le favori. CFH Services s’ouvre avec les vrais trains de ce jour.")) + '</p>' +
        '<div class="plrow"><a class="pltpbm" href="' + esc(BM) + '" draggable="true">📥 ' + esc(W("HS reisdag", "CFH journée")) + '</a><button type="button" data-tpc="1">' + esc(W("Code kopiëren", "Copier le code")) + '</button></div>' +
        '<p class="abnote" style="margin:0">' + esc(W("De ritten worden in je eigen browser gelezen; er gaat niets naar een server en de deelcode wordt niet gebruikt. Op een telefoon: kopieer de code en maak er zelf een bladwijzer van.", "Les trajets sont lus dans ton propre navigateur ; rien ne part vers un serveur et le code de partage n’est pas utilisé. Sur téléphone : copie le code et crée toi-même un favori.")) + '</p>';
    } else if (ADD.k === "btm") h += btmH();
    else if (ADD.k === "tx") h += txH();
    else if (ADD.net === "ns" && !NSST) h += '<p class="abnote">' + esc(W("NS-stations laden…", "Chargement des gares NS…")) + '</p>';
    else if (ADD.net === "ns" && !NSST.length) h += '<p class="abnote bad">' + esc(W("Geen live data: de NS-stations konden niet geladen worden.", "Pas de données en direct : impossible de charger les gares NS.")) + '</p>';
    else if (ADD.net === "ns" && (ADD.k === "rit" || ADD.k === "ps")) {
      h += '<div class="plrow"><label class="abf"><span>' + esc(W("Vanaf NS-station", "Depuis la gare NS")) + '</span><input id="plst" list="plnsl" autocomplete="off" value="' + esc(ADD.st) + '"></label><label class="abf" style="flex:0 1 130px"><span>' + esc(W("Vanaf", "À partir de")) + '</span><input id="pltm" type="time" value="' + esc(ADD.tm) + '"></label></div>';
      var P0 = ADD.pick;
      if (P0 && P0.ns) h += '<p class="abmsg">' + esc(W("Uitstappen in:", "Descendre à :")) + ' <b>' + esc(P0.e.ln + " " + P0.e.nr) + '</b> ' + opH(P0.e.op) + ' · ' + hm(P0.e.pt) + '</p>' + (P0.stops === null ? '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>' : P0.stops.length ? '<div class="plch">' + P0.stops.map(function (x, i) { return '<button type="button" data-off="' + i + '">' + esc(x.n) + ' · ' + hm(x.arr) + '</button>'; }).join("") + '<button type="button" data-unpick="1">' + esc(W("Andere trein", "Autre train")) + '</button></div>' : '<p class="abnote bad">' + esc(W("Geen live data over de haltes van deze trein.", "Pas de données sur les arrêts de ce train.")) + ' <button type="button" data-unpick="1">' + esc(W("Andere trein", "Autre train")) + '</button></p>');
      else if (ADD.st && !nsFind(ADD.st)) h += '<p class="abnote bad">' + esc(W("NS-station niet gevonden. Kies het uit de lijst.", "Gare NS introuvable. Choisis-la dans la liste.")) + '</p>';
      else if (ADD.st && ADD.deps === null) h += '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
      else if (ADD.deps) h += ADD.deps.length ? '<div class="pldp">' + ADD.deps.map(function (e, i) { return '<button type="button" data-dep="' + i + '"' + (e.x ? ' class="x"' : '') + '><span class="tm">' + hm(e.pt) + '</span><span><b class="plnsl">' + esc(e.ln) + '</b> ' + esc(e.nr) + ' ' + opH(e.op) + ' → ' + esc(e.dest) + (e.x ? ' · ' + esc(W("rijdt niet", "supprimé")) : '') + '</span>' + (e.tr ? '<span class="sp">' + esc(e.tr) + '</span>' : '<span></span>') + '</button>'; }).join("") + '</div>' : '<p class="abnote">' + esc(ADD.nsErr ? W("Geen live data van NS.", "Pas de données NS en direct.") : W("Geen vertrekken gevonden rond deze tijd.", "Aucun départ trouvé vers cette heure.")) + '</p>';
    } else if (ADD.net !== "ns" && !net0) h += '<p class="abnote">' + T("HS-net laden…", "Chargement du réseau…") + '</p>';
    else if (ADD.k === "rit" || ADD.k === "ps") {
      h += '<div class="plrow"><label class="abf"><span>' + esc(W("Vanaf station", "Depuis la gare")) + '</span><input id="plst" list="plstl" autocomplete="off" value="' + esc(ADD.st) + '"></label><label class="abf" style="flex:0 1 130px"><span>' + esc(W("Vanaf", "À partir de")) + '</span><input id="pltm" type="time" value="' + esc(ADD.tm) + '"></label></div>';
      if (ADD.pick) {
        var e = ADD.pick, tr = e.trip, nx = tr.stops.slice(e.j + 1).filter(function (x) { return !x.ps; });
        h += '<p class="abmsg">' + esc(W("Uitstappen in:", "Descendre à :")) + ' <b>' + esc(HS.net.labT(e.line, e.nr, F())) + (e.line.cat === "HS" ? "" : ' ' + esc(e.nr)) + '</b> · ' + hm(e.pt) + '</p><div class="plch">' + nx.map(function (x, i) { return '<button type="button" data-off="' + i + '">' + esc(stName(x.s, F())) + ' · ' + hm(HS.net.ms(tr, x.arr)) + '</button>'; }).join("") + '<button type="button" data-unpick="1">' + esc(W("Andere rit", "Autre train")) + '</button></div>';
      } else if (ADD.st && !stFind(ADD.st)) h += '<p class="abnote bad">' + esc(W("Station niet gevonden. Kies het uit de lijst.", "Gare introuvable. Choisis-la dans la liste.")) + '</p>';
      else if (ADD.deps) h += ADD.deps.length ? '<div class="pldp">' + ADD.deps.map(function (e, i) { return '<button type="button" data-dep="' + i + '"' + (e.x ? ' class="x"' : '') + '><span class="tm">' + hm(e.pt) + '</span><span><b>' + esc(HS.net.labT(e.line, HS.net.intNr(e.trip, e.j), F()) + (e.line.cat === "HS" ? "" : " " + HS.net.intNr(e.trip, e.j))) + '</b> → ' + esc(stName(e.dest, F())) + (e.x ? ' · ' + esc(W("rijdt niet", "supprimé")) : '') + '</span>' + (e.tr ? '<span class="sp">' + esc(e.tr) + '</span>' : '<span></span>') + '</button>'; }).join("") + '</div>' : '<p class="abnote">' + esc(W("Geen vertrekken gevonden rond deze tijd.", "Aucun départ trouvé vers cette heure.")) + '</p>';
    } else {
      var l = last(), dflt = l ? iName(l, true) : "";
      h += '<div class="plrow"><label class="abf"><span>' + esc(ADD.k === "pz" ? W("Plaats (mag leeg)", "Lieu (facultatif)") : ADD.net === "ns" ? W("NS-station", "Gare NS") : W("Station", "Gare")) + '</span><input id="plst" list="' + (ADD.net === "ns" ? "plnsl" : "plstl") + '" autocomplete="off" value="' + esc(ADD.st == null ? dflt : ADD.st) + '" placeholder="' + esc(ADD.k === "pz" ? W("geen station of halte nodig", "pas besoin de gare ni d’arrêt") : "") + '"></label><label class="abf" style="flex:0 1 130px"><span>' + esc(W("Van", "De")) + '</span><input id="pltm" type="time" value="' + esc(ADD.tm) + '"></label>' +
        (ADD.k === "pz" ? '<label class="abf" style="flex:0 1 110px"><span>' + esc(W("Minuten", "Minutes")) + '</span><input id="pldur" type="number" min="5" max="480" inputmode="numeric" value="' + esc(ADD.dur) + '"></label>' : '<label class="abf" style="flex:0 1 130px"><span>' + esc(W("Tot", "À")) + '</span><input id="plt1" type="time" value="' + esc(ADD.t1) + '"></label>') +
        '<button type="button" class="abnew" data-addx="1">+ ' + esc(ADD.k === "pz" ? W("Pauze", "Pause") : W("Reserve", "Réserve")) + '</button></div>';
    }
    h += '</section>';
    if (ED.bij) h += '<label class="abf"><span>' + esc(W("Toelichting voor de collega (optioneel)", "Explication pour le collègue (facultatif)")) + '</span><input id="plx" maxlength="140" value="' + esc(ED.x) + '" placeholder="' + esc(W("bijv. 3008 rijdt niet door de storing", "p. ex. le 3008 est supprimé à cause de la perturbation")) + '"></label>';
    h += msgH() + '<div class="abacts"><div class="abside">' + (ED.had && DAY > today() && ADM() ? '<button type="button" class="psb del" data-rm="1">' + esc(W("Dienst verwijderen", "Supprimer le service")) + '</button>' : '') + '</div><button type="button" data-back="1">' + esc(W("Annuleren", "Annuler")) + '</button><button type="button" class="abme" data-save="1"' + (!ED.pid || !ED.items.length ? ' disabled' : '') + '>' + esc(ED.bij ? W("Bijsturen en versturen", "Réguler et envoyer") : W("Opslaan", "Enregistrer")) + '</button></div>';
    return h;
  }
  /* reisdag van treinposities.nl via de bladwijzerknop: de knop leest de ritten in je eigen browser op de "ritten van"-pagina en opent
     HS-Diensten met #reisdag=<base64url JSON> (het hekje gaat niet naar een server). treinposities weigert de Worker (403), dus geen ophalen. */
  var BM = window.HSReisdag ? HSReisdag.bm("open") : "";
  var TPD = null; // reisdag die klaarstaat {d, list}
  function tpTake(j) {
    if (!j || !/^\d{4}-\d\d-\d\d$/.test(j.d || "") || !Array.isArray(j.list)) return null;
    var tx = function (x, n) { return String(x == null ? "" : x).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n); }, hm5 = /^\d\d:\d\d$/;
    var L = j.list.slice(0, 40).map(function (x) { return x && hm5.test(x.t0) && hm5.test(x.t1) ? { nr: tx(x.nr, 12), c: tx(x.c, 10), op: tx(x.op, 30), an: tx(x.an, 60), t0: x.t0, sp: tx(x.sp, 8), bn: tx(x.bn, 60), t1: x.t1, sp2: tx(x.sp2, 8), mat: tx(x.mat, 30) } : null; }).filter(function (x) { return x && x.an && x.bn; });
    return L.length ? { d: j.d, list: L } : null;
  }
  (function () { // binnenkomen met #reisdag=…: bewaren voor deze sessie en het hekje weghalen
    var m = /^#reisdag=([A-Za-z0-9_-]+)$/.exec(location.hash || ""); if (!m) { try { TPD = tpTake(JSON.parse(sessionStorage.getItem("hs_tp") || "null")); } catch (e) {} return; }
    try { var b = m[1].replace(/-/g, "+").replace(/_/g, "/"); TPD = tpTake(JSON.parse(decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4)))))); if (TPD) sessionStorage.setItem("hs_tp", JSON.stringify(TPD)); } catch (e) { TPD = null; }
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    if (TPD) { var n = 0, iv = setInterval(function () { n++; if (window.unl && typeof can === "function" && can("plview") && ADM()) { clearInterval(iv); DAY = TPD.d; open(); } else if (n > 600) clearInterval(iv); }, 500); }
  })();
  function tpPast() { return TPD && TPD.d < today(); }
  function tpDay() { var e = $("pltpdd"), v = e && e.value; return tpPast() ? (/^\d{4}-\d\d-\d\d$/.test(v || "") && v >= today() ? v : today()) : TPD.d; }
  function tpPick() { return tpPast() ? '<label class="abf" style="flex:0 1 190px"><span>' + esc(W("Voorbij: zelfde ritten op", "Passé : mêmes trajets le")) + '</span><input id="pltpdd" type="date" min="' + today() + '" value="' + esc(TPD.pick || today()) + '"></label>' : ''; }
  function tpDone() { TPD = null; try { sessionStorage.removeItem("hs_tp"); } catch (e) {} }
  function tpLoad() {
    if (!TPD) return; var j = { d: tpDay(), list: TPD.list };
    if (j.d !== DAY) { if (ED.had) { MSG = W("Deze reisdag is van " + dayTx(j.d) + ". Open de planning van die dag.", "Cette journée date du " + dayTx(j.d) + ". Ouvre la planification de ce jour."); BAD = true; draw(); return; } DAY = j.d; ED.bij = false; }
    tpApply(j); tpDone();
  }
  /* echte treinen (k "ns") als dienst, aanmelden 15 min voor de eerste, uit dienst 10 min na de laatste */
  function tpApply(j) {
      var at = function (hmS) { return new Date(j.d + "T" + hmS + ":00").getTime(); }, prev = 0;
    var add = j.list.map(function (x) { var t0 = at(x.t0), t1 = at(x.t1); if (t0 < prev) { t0 += 864e5; t1 += 864e5; } if (t1 < t0) t1 += 864e5; prev = t0;
      return { k: "ns", nr: x.nr, c: x.c, op: x.op, an: x.an, anf: x.an, bn: x.bn, bnf: x.bn, t0: t0, t1: t1, sp: x.sp, sp2: x.sp2, mat: x.mat }; });
    ED.items = ED.items.filter(function (i) { return i.k !== "ns"; }).concat(add); ED.items.sort(function (p, q) { return p.t0 - q.t0; });
    var f = add[0], l = add[add.length - 1]; ED.bAuto = ED.eAuto = false;
    ED.beg = { a: "", an: f.an, anf: f.an, t: Math.min(f.t0 - 15 * 6e4, ED.items[0].t0) }; ED.end = { a: "", an: l.bn, anf: l.bn, t: Math.max(l.t1 + 10 * 6e4, last().t1) };
    ADD.k = "rit"; ADD.tp = ""; MSG = W(add.length + " echte treinen ingelezen van " + dayTx(j.d) + ". Kijk de gaten na en sla op.", add.length + " vrais trains importés du " + dayTx(j.d) + ". Vérifie les trous puis enregistre."); BAD = false; draw();
  }
  function addRit(e, k) {
    var tr = e.trip, nx = tr.stops.slice(e.j + 1).filter(function (x) { return !x.ps; }), x = nx[k]; if (!x) return;
    var a = tr.stops[e.j].s;
    put({ k: ADD.k === "ps" ? "ps" : "rit", nr: tnr(e), c: HS.net.catTx(e.line.cat, false) || "", a: a, an: stName(a, false), anf: stName(a, true), b: x.s, bn: stName(x.s, false), bnf: stName(x.s, true), t0: e.pt, t1: HS.net.ms(tr, x.arr), sp: String(e.tr || "") });
    ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ends(); var kk = ADD.k; addDefaults(); ADD.k = kk; MSG = ""; draw();
  }
  function addX() {
    var q = String(($("plst") || {}).value || "").trim(), ns = ADD.net === "ns", s = ns ? nsFind(q) : stFind(q), t0 = at(($("pltm") || {}).value), t1 = ADD.k === "pz" ? t0 + Math.max(5, Math.min(480, +($("pldur") || {}).value || 30)) * 6e4 : at(($("plt1") || {}).value);
    if (!s && ADD.k !== "pz") { MSG = W("Kies een station uit de lijst.", "Choisis une gare dans la liste."); BAD = true; draw(); return; } // pauze mag zonder station, of met een eigen plaats (bijv. een bushalte)
    if (!(t1 > t0)) { MSG = W("De eindtijd moet na de begintijd liggen.", "L’heure de fin doit suivre l’heure de début."); BAD = true; draw(); return; }
    put(!s ? { k: "pz", a: "", an: q.slice(0, 60), anf: q.slice(0, 60), t0: t0, t1: t1 } : ns ? { k: ADD.k, a: "NS:" + s.c, an: s.n, anf: s.n, t0: t0, t1: t1 } : { k: ADD.k, a: s.id, an: s.n, anf: s.nf || s.n, t0: t0, t1: t1 }); ED.items.sort(function (p, q) { return p.t0 - q.t0; }); ends(); ADD.k = "rit"; addDefaults(); MSG = ""; draw();
  }
  function save() {
    if (EDI && !EDI.rep && !itmDone(1)) return; EDI = null; // een open aanpassing telt gewoon mee
    var b = $("pld").querySelector("[data-save]"); if (b) b.disabled = true;
    if (ED.vrij) ED.vx = ($("plvx1") || {}).value || "";
    api(ED.vrij ? { op: "save", d: DAY, pid: ED.pid, rev: ED.rev, vrij: ED.vrij, x: ED.vx } : { op: "save", d: DAY, pid: ED.pid, rev: ED.rev, items: ED.items, beg: ED.beg, end: ED.end, x: ED.x }).then(function (j) {
      if (j.ok) { MSG = ED.vrij ? W(ED.nm + ": " + vrTx(ED.vrij).toLowerCase() + " op " + dayTx(DAY) + ".", ED.nm + " : " + vrTx(ED.vrij).toLowerCase() + " le " + dayTx(DAY) + ".") : j.bij ? W("Bijgestuurd. " + ED.nm + " krijgt de wijziging in HS In dienst.", "Régulé. " + ED.nm + " reçoit la modification dans CFH En service.") : W("Dienst opgeslagen.", "Service enregistré."); BAD = false; VIEW = "ov"; ED = null; load(); return; }
      MSG = errTx(j); BAD = true; if (j.error === "rev" && j.cur) { ED.rev = j.cur.rev; } draw();
    }).catch(function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion avec le Worker."); BAD = true; draw(); });
  }
  /* rit rijdt niet (hs-rijdtniet.js): zelf kiezen in het venster, of de keuze van de collega goed vinden / aanpassen */
  function rvClick(id, aanp, b) {
    var q = HSRijdt.vr().filter(function (x) { return x.id === id; })[0]; if (!q) return;
    if (q.st === "gekozen") { b.disabled = true; api({ op: "rvgezien", id: id }).then(function () { load(); }).catch(function () { b.disabled = false; }); if (aanp) edit(q.pid, q.d); return; }
    HSRijdt.open(q, { bij: 1, kies: function (v, n) { return api({ op: "rvkies", bij: 1, id: v.id, n: n, qn: v.n }); }, na: function () { load(); }, zelf: function () { edit(q.pid, q.d); } });
  }
  function click(e) {
    var b = e.target.closest("button"); if (!b) return; var ds = b.dataset;
    if (ds.day) { DAY = ds.day === "0" ? today() : addDay(DAY, +ds.day); LIST = null; MSG = ""; draw(); load(); return; }
    if (ds.new) { if (ADM()) { if (TPD && ds.tpd) TPD.pick = tpDay(); edit("", TPD && ds.tpd ? TPD.pick : DAY >= today() ? DAY : today()); if (TPD && ds.tpd) { ADD.k = "tp"; draw(); } } return; }
    if (ds.ed) { edit(ds.ed, ds.d); return; }
    if (ds.rv || ds.rvb) { rvClick(ds.rv || ds.rvb, !!ds.rvb, b); return; }
    if (ds.log) { OPENLOG[ds.log] = !OPENLOG[ds.log]; draw(); return; }
    if ((ds.hok || ds.hnee || ds.kvok || ds.kvnee) && haakClick(ds, b)) return;
    if (VIEW === "plg" && plgClick(ds, b)) return;
    if (ds.ploegen) { VIEW = "plg"; MSG = ""; PLGE = null; PLGP = null; pers(); plgLoad(); draw(); return; }
    if (ds.kpick !== undefined) { KPICK = ds.kpick; draw(); return; }
    if (ds.kop) { var met = ds.met || ($("pkpsel") || {}).value; if (!met) return; b.disabled = true;
      api({ op: "kop", d: DAY, pids: [ds.kop, met] }).then(function (j) { BAD = !j.ok; MSG = j.ok ? W("Gekoppeld. Ze zien elkaar in Mijn planning en HS In dienst.", "Associés. Ils se voient dans Mon planning et CFH En service.") : j.error === "geendienst" ? W("Beide collega's hebben op deze dag een dienst nodig.", "Les deux collègues doivent avoir un service ce jour-là.") : errTx(j); if (j.ok) { KOP = j.kop; KPICK = ""; } draw(); }); return; }
    if (ds.ontkop) { var vv = (LIST || []).filter(function (x) { return x.pid === ds.ontkop; })[0]; b.disabled = true;
      api({ op: "ontkop", d: DAY, pid: ds.ontkop }).then(function (j) { BAD = !j.ok; MSG = j.ok ? W((vv ? kort(vv.nm) : ds.ontkop) + " is ontkoppeld.", (vv ? kort(vv.nm) : ds.ontkop) + " est dissocié.") : errTx(j); if (j.ok) KOP = j.kop; draw(); }); return; }
    if (ds.ackme) { var wa = (LIST || []).filter(function (x) { return x.pid === ds.ackme && x.d === DAY; })[0]; if (!wa) return; b.disabled = true;
      api({ op: "ack", ok: true, d: wa.d, pid: wa.pid }).then(function (j) { MSG = j.ok ? W("Je hebt akkoord gegeven op je eigen bijsturing.", "Tu as accepté ta propre régulation.") : errTx(j); BAD = !j.ok; load(); }); return; }
    if (ds.bev) { var w = (LIST || []).filter(function (x) { return x.pid === ds.bev && x.d === DAY; })[0]; if (!w) return; b.disabled = true;
      api({ op: "bev", d: w.d, pid: w.pid }).then(function (j) { MSG = j.ok ? W("Je eigen dienst is geaccepteerd.", "Ton service est accepté.") : errTx(j); BAD = !j.ok; load(); }); return; }
    if (ds.keep) { var v = (LIST || []).concat(INBOX).filter(function (x) { return x.pid === ds.keep && x.d === (ds.d || DAY); })[0]; if (!v) return; b.disabled = true;
      api({ op: "keep", d: v.d, pid: v.pid, rev: v.rev }).then(function (j) { MSG = j.ok ? W("Beantwoord: " + v.nm + " volgt de oorspronkelijke dienst.", "Répondu : " + v.nm + " suit son service d’origine.") : errTx(j); BAD = !j.ok; load(); }); return; }
    if (ds.back) { VIEW = "ov"; ED = null; MSG = ""; draw(); load(); return; }
    if (ds.vr) { VR = { pid: "", k: "verlof", d0: DAY >= today() ? DAY : today(), d1: DAY >= today() ? DAY : today(), x: "", conf: null }; VIEW = "vr"; MSG = ""; draw(); return; }
    if (ds.vpid) { VR.pid = ds.vpid; VR.conf = null; draw(); return; }
    if (ds.vk) { VR.k = ds.vk; draw(); return; }
    if (ds.vgo) { VR.d0 = ($("plv0") || {}).value || VR.d0; VR.d1 = ($("plv1") || {}).value || VR.d1; vrGo(ds.vgo === "2"); return; }
    if (ds.vdel) { var vd = (LIST || []).filter(function (x) { return x.pid === ds.vdel && x.d === DAY; })[0]; if (!vd) return; b.disabled = true;
      api({ op: "del", d: vd.d, pid: vd.pid, rev: vd.rev }).then(function (j) { MSG = j.ok ? W("Weggehaald.", "Retiré.") : errTx(j); BAD = !j.ok; load(); }); return; }
    if (ds.tpx) { tpDone(); draw(); return; }
    if (!ED) return;
    if (ds.pid) { ED.pid = ds.pid; ED.nm = ((PERS || []).filter(function (p) { return p.pid === ds.pid; })[0] || {}).nm || ds.pid; ED.sp = spOf(ds.pid); ED.bAuto = ED.eAuto = true; ends(); draw(); return; }
    if (ds.gap) { var gi = +ds.gap, gp = ED.items[gi - 1], gc = ED.items[gi]; if (!gp || !gc) return; var ge = endSt(gp);
      ED.items.push({ k: ds.gk === "res" ? "res" : "pz", a: ge.id || "", an: ge.n, anf: ge.nf || ge.n, t0: gp.t1, t1: gc.t0 }); ED.items.sort(function (p, q) { return p.t0 - q.t0; }); MSG = ""; draw(); return; }
    if (ds.tp) { tpLoad(); return; }
    if (ds.tpc) { try { navigator.clipboard.writeText(BM); MSG = W("Code gekopieerd. Maak er een bladwijzer van met deze code als adres.", "Code copié. Crée un favori avec ce code comme adresse."); BAD = false; } catch (e) {} draw(); return; }
    if (itmClick(ds)) return;
    if (ds.del) { if (EDI && ED.items[+ds.del] === EDI.i) EDI = null; ED.items.splice(+ds.del, 1); ends(); addDefaults(); draw(); return; }
    if (ds.sug) { var it = SUG[ds.sug]; if (!it) return; ED.items.push(it); ED.items.sort(function (p, q) { return p.t0 - q.t0; }); if (ds.sug === "e" && ED.end && ED.end.t < it.t1 + 5 * 6e4) ED.end.t = it.t1 + 10 * 6e4; ends(); draw(); return; }
    if (ds.fixb) { var f0 = ED.items[0]; ED.beg = { a: f0.a, an: f0.an, anf: f0.anf, t: ED.beg ? Math.min(ED.beg.t, f0.t0) : f0.t0 - 15 * 6e4 }; ED.bAuto = false; draw(); return; }
    if (ds.fixe) { var l0 = endSt(last()); ED.end = { a: l0.id, an: l0.n, anf: l0.nf, t: ED.end ? Math.max(ED.end.t, last().t1) : last().t1 + 10 * 6e4 }; ED.eAuto = false; draw(); return; }
    if (ds.enet) { ED[ds.enet + "Net"] = ds.net; if (ds.net === "ns") nsStations(); draw(); return; }
    if (ds.net && !ds.enet) { if (ADD.net !== ds.net) { ADD.net = ds.net; ADD.st = ""; ADD.deps = null; ADD.pick = null; if (ds.net === "ns") nsStations(); } draw(); return; }
    if (txClick(ds)) return;
    if (ds.k === "btm") { ADD.k = "btm"; var lb = last(); if (lb && !ADD.bstop) { ADD.tm = hhmm(EDI && EDI.rep ? EDI.i.t0 : lb.t1); } else if (!ADD.tm) ADD.tm = DAY === today() ? hhmm(Date.now() + 10 * 6e4) : "06:00"; draw(); var fb = $("plbh"); if (fb && !ADD.bstop) fb.focus(); return; }
    if (ds.k) { ADD.k = ds.k; if (ds.k !== "rit" && ds.k !== "ps") { var l = last(); ADD.st = ds.k === "pz" ? "" : l ? iName(l, true) : ADD.st; if (l && endSt(l).id) ADD.net = isNs(endSt(l).id) ? "ns" : "hs"; ADD.tm = l ? hhmm(l.t1) : ADD.tm; ADD.t1 = l ? hhmm(l.t1 + 2 * 36e5) : ""; if (EDI && EDI.rep) { ADD.tm = hhmm(EDI.i.t0); ADD.t1 = hhmm(EDI.i.t1); ADD.dur = Math.round((EDI.i.t1 - EDI.i.t0) / 6e4); } } else addDefaults(); draw(); return; }
    if (ds.dep) { var dp = ADD.deps[+ds.dep]; if (dp && dp.ns) { nsPick(dp); return; } ADD.pick = dp; draw(); return; }
    if (ds.unpick) { ADD.pick = null; draw(); return; }
    if (ds.bhs) { var bs = ADD.bhs && ADD.bhs[+ds.bhs]; if (bs) { ADD.bstop = { id: bs.id, n: bs.n }; ADD.bq = bs.n; ADD.bln = ""; btmDeps(); } return; }
    if (ds.bunst) { ADD.bstop = null; ADD.bdeps = null; ADD.bpick = null; ADD.bhs = null; draw(); var f0 = $("plbh"); if (f0) f0.focus(); return; }
    if ("bln" in ds) { ADD.bln = ds.bln; draw(); return; }
    if (ds.bdep) { var bd = ADD.bdeps && ADD.bdeps[+ds.bdep]; if (bd) btmPick(bd); return; }
    if (ds.bunpick) { ADD.bpick = null; draw(); return; }
    if (ds.boff) { addBtm(+ds.boff); return; }
    if (ds.off) { if (ADD.pick && ADD.pick.ns) addNs(+ds.off); else addRit(ADD.pick, +ds.off); return; }
    if (ds.addx) { addX(); return; }
    if (ds.save) { save(); return; }
    if ("ek" in ds) { ED.vrij = ds.ek; MSG = ""; draw(); return; }
    if (ds.rm) { if (Date.now() - ARM > 4000) { ARM = Date.now(); b.textContent = W("Zeker? Tik nogmaals", "Sûr ? Appuie encore"); return; } ARM = 0;
      api({ op: "del", d: DAY, pid: ED.pid, rev: ED.rev }).then(function (j) { MSG = j.ok ? W("Dienst verwijderd.", "Service supprimé.") : errTx(j); BAD = !j.ok; if (j.ok) { VIEW = "ov"; ED = null; } load(); draw(); }); return; }
  }
  function change(e) {
    if (e.target.id === "plhb") { PLH = { bron: e.target.value, van: -1 }; draw(); return; }
    if (e.target.id === "plhv") { PLH.van = +e.target.value; return; }
    if (!ED || !ADD) return; var id = e.target.id;
    if (itmChange(id, e.target.value)) return;
    if (/^pl[be][st]$/.test(id)) { var k = id[2], key = k === "b" ? "beg" : "end", cur = ED[key] || {}; if (id[3] === "s") { var o = stObj(e.target.value, ED[k + "Net"] || (cur.a && isNs(cur.a) ? "ns" : "hs")); if (o) ED[key] = Object.assign(o, { t: cur.t || (k === "b" ? ED.items[0].t0 - 15 * 6e4 : last().t1 + 10 * 6e4) }); }
      else if (e.target.value) ED[key] = Object.assign({}, cur, { t: at(e.target.value) }); ED[k === "b" ? "bAuto" : "eAuto"] = false; draw(); return; }
    if (ADD.k === "btm") { if (id === "pltm") { ADD.tm = e.target.value; if (ADD.bstop && ADD.bstop.id) btmDeps(); } return; }
    if (id === "plst") ADD.st = e.target.value; else if (id === "pltm") ADD.tm = e.target.value; else if (id === "pldur") ADD.dur = e.target.value; else if (id === "plt1") ADD.t1 = e.target.value; else return;
    if ((ADD.k === "rit" || ADD.k === "ps") && (id === "plst" || id === "pltm")) { ADD.pick = null; if (ADD.net === "ns" ? NSST : window.HS && HS.net && HS.net.get()) deps(); draw(); var f = $(id); if (f && id === "pltm") f.focus(); }
  }
  window.HSPlanning = { open: open, edit: function (pid, d) { open(); edit(pid, d); }, load: load, bm: BM };
})();
