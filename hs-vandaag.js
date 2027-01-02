/* HS-Diensten – Vandaag en Wie is waar (beheerder en verkeersleiding, recht "plview").
   Vandaag: tellers voor de diensten van vandaag (in dienst, vraagt bijsturing, te laat, nog niet geaccepteerd voor vandaag en morgen).
   Wie is waar: iedereen met een dienst vandaag, met de stand uit HS In dienst (aangemeld, in de trein, pauze, uit dienst).
   De stand komt alleen van de collega zelf (HS In dienst, ingelogd), nooit van een telefoonlocatie. Geen stand = "Geen live data".
   Leest ?hsrooster op "list" (vandaag, met stand, en morgen). Nodig op de pagina: $, TX, esc, hm, ago, api, can, L. */
(function () {
  "use strict";
  var TD = null, TM = null, VRIJ = [], INB = [], FLT = "", LOADED = false, ERR = false;
  var LATE = 5 * 6e4;
  function begT(v) { return v.beg ? v.beg.t : v.items && v.items[0] ? v.items[0].t0 : 0; }
  function endT(v) { var I = v.items || []; return v.end ? v.end.t : I.length ? I[I.length - 1].t1 : 0; }
  function nmS(x, b) { return b ? (TX(x.bn, x.bnf || x.bn)) : TX(x.an, x.anf || x.an); }
  function trTx(i) { var c = i.c === "HST" ? TX("HST", "TGV") : i.c || ""; return (c + " " + (i.nr || "")).trim(); }
  function open(v) { var q = v.req && v.req.st === "open"; return q; }
  function nextItem(v, now) { return (v.items || []).find(function (i) { return i.t0 > now && i.k !== "pz"; }) || null; }
  function stat(v, now) { // [groep, chip-klasse, chip, titel, onder]
    var B = begT(v), E = endT(v), s = v.stand, I = v.items || [], nx = nextItem(v, now);
    if (v.uit) return ["klaar", "pz", TX("klaar", "terminé"), TX("Uit dienst in ", "Fin de service à ") + (v.uit.st || "?") + TX(" om ", " à ") + hm(v.uit.t),
      v.end ? (v.uit.elders ? TX("gepland: ", "prévu : ") + TX(v.end.an, v.end.anf || v.end.an) : TX("zoals gepland", "comme prévu")) : ""];
    if (s && now - s.t < 18 * 36e5) {
      var nxt = nx ? TX("daarna ", "ensuite ") + trTx(nx) + TX(" om ", " à ") + hm(nx.t0) : "";
      if (s.k === "rit") { var it = I.find(function (i) { return (i.k === "rit" || i.k === "ps" || i.k === "ns") && i.nr && i.nr === s.tr; });
        return ["in", "rit", TX("in de trein", "dans le train"), it ? trTx(it) + " " + nmS(it) + " → " + nmS(it, true) : (s.tr || "?") + (s.st ? TX(" · ingestapt in ", " · monté à ") + s.st : ""),
          (it ? TX("aankomst ", "arrivée ") + hm(it.t1) : "") + TX(" · stand van ", " · mis à jour ") + hm(s.t)]; }
      if (s.k === "pz") return ["in", "pz", TX("pauze", "pause"), s.st || TX("Pauze", "Pause"), (nxt || "") + TX(" · stand van ", " · mis à jour ") + hm(s.t)];
      return ["in", "st2", TX("aangemeld", "en service"), s.st || TX("Aangemeld", "En service"), (nxt || "") + TX(" · stand van ", " · mis à jour ") + hm(s.t)];
    }
    var bn = v.beg ? TX(v.beg.an, v.beg.anf || v.beg.an) : I[0] ? nmS(I[0]) : "", first = I.find(function (i) { return i.k === "rit" || i.k === "ps" || i.k === "ns"; });
    var pl = TX("Aanmelden ", "Prise de service ") + (bn ? bn + " " : "") + hm(B) + (first ? " · " + trTx(first) + TX(" om ", " à ") + hm(first.t0) : "");
    if (now < B) return ["nog", "nog", TX("straks", "plus tard"), TX("Nog niet begonnen", "Pas encore commencé"), pl];
    if (now >= E) return ["klaar", "pz", TX("geen live data", "pas de données"), TX("Geen live data", "Pas de données en direct"), TX("Gepland tot ", "Prévu jusqu’à ") + hm(E)];
    if (now - B >= LATE) return ["nog", "lt2", TX("te laat ", "en retard ") + Math.round((now - B) / 6e4) + " min", TX("Nog niet aangemeld", "Pas encore en service"), pl];
    return ["nog", "nog", TX("begint nu", "commence"), TX("Nog niet aangemeld", "Pas encore en service"), pl];
  }
  function rank(st, v) { return open(v) ? 1 : st[1] === "lt2" ? 0 : st[0] === "in" ? 2 : st[0] === "nog" ? 3 : 4; }
  function lateList(now) { return (TD || []).filter(function (v) { return stat(v, now)[1] === "lt2"; }); }
  function notAcc() { return [].concat(TD || [], TM || []).filter(function (v) { return v.items && v.items.length && !v.bev && !(v.pend && v.pend.st === "open"); }); }

  function kpis(now) {
    var all = TD || [], inD = all.filter(function (v) { return stat(v, now)[0] === "in"; }).length, rq = INB.filter(open).length, lt = lateList(now).length, na = notAcc().length;
    var k = function (cls, n, b, sm, act) { return '<button type="button" class="k vk ' + cls + '" data-vk="' + act + '"><span class="n">' + n + '</span><span><b>' + esc(b) + '</b><small>' + esc(sm) + '</small></span><span class="go">›</span></button>'; };
    return k(inD ? "g" : "", inD, TX("in dienst", "en service"), TX("van ", "sur ") + all.length + TX(" gepland", " prévus"), "in") +
      k(rq ? "r" : "", rq, rq === 1 ? TX("vraagt bijsturing", "demande une régulation") : TX("vragen bijsturing", "demandent une régulation"), rq ? TX("in de postbak", "dans la boîte") : TX("geen aanvragen", "aucune demande"), "pl") +
      k(lt ? "r" : "", lt, TX("te laat", "en retard"), lt ? TX("nog niet aangemeld", "pas encore en service") : TX("iedereen op tijd", "tout le monde à l’heure"), "nog") +
      k(na ? "b" : "", na, TX("nog niet geaccepteerd", "pas encore acceptés"), TX("vandaag en morgen", "aujourd’hui et demain"), "pl");
  }
  function list(now) {
    var all = (TD || []).map(function (v) { return [v, stat(v, now)]; }).sort(function (a, b) { return rank(a[1], a[0]) - rank(b[1], b[0]) || begT(a[0]) - begT(b[0]); });
    var n = { in: 0, nog: 0, klaar: 0 }; all.forEach(function (x) { n[x[1][0]]++; });
    var ch = function (k, t, c) { return '<button type="button" data-vf="' + k + '" aria-pressed="' + (FLT === k) + '"><span>' + esc(t) + '</span> ' + c + '</button>'; };
    var h = '<div class="wiwh"><h3>' + esc(TX("Wie is waar", "Qui est où")) + '</h3><div class="wiwf" role="group" aria-label="' + esc(TX("Filter", "Filtre")) + '">' +
      ch("", TX("Alle", "Tous"), all.length) + ch("in", TX("In dienst", "En service"), n.in) + ch("nog", TX("Nog niet", "Pas encore"), n.nog) + ch("klaar", TX("Klaar", "Terminé"), n.klaar) + '</div></div>';
    var L2 = all.filter(function (x) { return !FLT || x[1][0] === FLT; });
    if (!all.length) h += '<p class="pcm">' + esc(TX("Vandaag staat er niemand gepland.", "Personne n’est prévu aujourd’hui.")) + '</p>';
    else if (!L2.length) h += '<p class="pcm">' + esc(TX("Niemand in deze groep.", "Personne dans ce groupe.")) + '</p>';
    h += L2.map(function (x) { var v = x[0], s = x[1], q = open(v);
      return '<div class="wr' + (s[1] === "lt2" ? " warn" : "") + '"><span class="av" aria-hidden="true">' + esc(String(v.nm || "?").charAt(0).toUpperCase()) + '</span><span class="wn"><b>' + esc(v.nm || v.pid) + '</b><small>' + esc(v.pid) + '</small></span>' +
        '<span class="ww"><b>' + esc(s[3]) + '</b><small>' + esc(s[4]) + '</small></span><span class="wst ' + (q ? "nog" : s[1]) + '">' + esc(q ? TX("wacht op jou", "attend ta réponse") : s[2]) + '</span></div>';
    }).join("");
    if (VRIJ.length) h += '<p class="pcm wiwv">🌿 <span>' + esc(TX("Vrij of verlof vandaag", "En repos ou congé aujourd’hui")) + '</span>: ' + esc(VRIJ.map(function (v) { return (v.nm || v.pid) + " (" + (v.vrij === "verlof" ? TX("verlof", "congé") : TX("vrij", "repos")) + ")"; }).join(", ")) + '</p>';
    return h + '<p class="pcm wiwn">' + esc(TX("Waar iemand is komt uit HS In dienst (aangemeld, overstap, pauze, uit dienst), niet van een telefoonlocatie.", "La position vient de CFH En service (prise de service, correspondance, pause, fin), jamais du téléphone.")) + '</p>';
  }
  /* kort lijstje voor de tab Vandaag: wie nu aandacht vraagt of rijdt, hoogstens vijf */
  function kort() {
    var K = $("wiek"); if (!K) return; if (!can("plview")) { K.hidden = true; return; } K.hidden = false; var now = Date.now();
    var h = '<div class="bk"><h2>' + esc(TX("Wie is waar", "Qui est où")) + '</h2><button type="button" class="blk" data-t="td">' + esc(TX("Alles bekijken", "Tout voir")) + '</button></div>';
    if (!LOADED) h += '<p class="pcm">' + esc(ERR ? TX("Geen live data.", "Pas de données en direct.") : TX("Laden…", "Chargement…")) + '</p>';
    else { var A = (TD || []).map(function (v) { return [v, stat(v, now)]; }).sort(function (a, b) { return rank(a[1], a[0]) - rank(b[1], b[0]) || begT(a[0]) - begT(b[0]); });
      h += A.length ? A.slice(0, 5).map(function (x) { var v = x[0], s = x[1], q = open(v); return '<div class="pr"><b>' + esc(v.nm || v.pid) + '</b><small>' + esc(s[3]) + '</small><span class="wst ' + (q ? "nog" : s[1]) + '">' + esc(q ? TX("wacht op jou", "attend ta réponse") : s[2]) + '</span></div>'; }).join("") : '<p class="pcm">' + esc(TX("Vandaag staat er niemand gepland.", "Personne n’est prévu aujourd’hui.")) + '</p>'; }
    if (K._h !== h) { K.innerHTML = h; K._h = h; }
  }
  function draw() {
    kort(); var E = $("vdg"); if (!E || !can("plview")) return; var now = Date.now();
    if (!LOADED) { $("vdk").innerHTML = '<p class="pcm">' + esc(ERR ? TX("Geen live data.", "Pas de données en direct.") : TX("Laden…", "Chargement…")) + '</p>'; $("wiw").innerHTML = ""; return; }
    $("vdk").innerHTML = kpis(now); $("wiw").innerHTML = list(now);
  }
  /* extra punten voor "Wacht op jou": wie te laat is, en hoeveel diensten nog niet geaccepteerd zijn */
  function wait() {
    if (!LOADED || !can("plview")) return [];
    var now = Date.now(), R = lateList(now).map(function (v) { var s = stat(v, now);
      return '<button type="button" class="q" data-act="pl"><span class="tgl r">' + esc(TX("TE LAAT", "EN RETARD")) + '</span><span class="qt"><b>' + esc((v.nm || "") + " · " + v.pid) + '</b><small>' + esc(s[4]) + '</small></span><span class="qa">' + esc(TX("Dienst bekijken", "Voir le service")) + ' →</span></button>'; });
    var na = notAcc(); if (na.length) R.push('<button type="button" class="q" data-act="pl"><span class="tgl b">' + esc(TX("PLANNING", "PLANNING")) + '</span><span class="qt"><b>' + esc(na.length === 1 ? TX("1 dienst nog niet geaccepteerd", "1 service pas encore accepté") : na.length + TX(" diensten nog niet geaccepteerd", " services pas encore acceptés")) + '</b><small>' + esc(na.slice(0, 4).map(function (v) { return v.pid + " " + (v.d === (TD && TD[0] ? TD[0].d : "") ? TX("vandaag", "aujourd’hui") : TX("morgen", "demain")); }).join(" · ")) + '</small></span><span class="qa">' + esc(TX("Planning", "Planning")) + ' →</span></button>');
    return R;
  }
  function load() {
    if (!can("plview")) { draw(); return Promise.resolve(); }
    return Promise.all([api("hsrooster", { op: "list" }), api("hsrooster", { op: "list", d: tomorrow() })]).then(function (r) {
      if (!r[0] || !r[0].ok) throw new Error("list");
      var L0 = r[0].list || []; TD = L0.filter(function (v) { return !v.vrij; }); VRIJ = L0.filter(function (v) { return v.vrij; }); INB = r[0].inbox || []; TM = (r[1] && r[1].ok ? r[1].list || [] : []).filter(function (v) { return !v.vrij; }); LOADED = true; ERR = false; draw();
      if (window.dzRooster) dzRooster(INB.concat((r[0].haak || []).concat(r[0].kv || []).map(function (q) { return { pid: q.pid, d: q.d, nm: q.nm, req: { st: "open", t: q.t }, haakq: q.bnm || q.mnm }; })).concat(window.HSRijdt ? HSRijdt.dz(r[0].vr) : []));
    }).catch(function () { ERR = true; draw(); });
  }
  function tomorrow() { var d = new Date(Date.now() + 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  document.addEventListener("click", function (e) {
    var f = e.target.closest("#vdg [data-vf]"); if (f) { FLT = f.dataset.vf; draw(); var b = document.querySelector('#vdg [data-vf="' + FLT + '"]'); if (b) b.focus(); return; }
    var k = e.target.closest("#vdg [data-vk]"); if (!k) return;
    if (k.dataset.vk === "pl") { if (window.HSPlanning) HSPlanning.open(); return; }
    FLT = k.dataset.vk; draw(); var w = $("wiw"); if (w && w.scrollIntoView) w.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  window.HSVandaag = { load: load, draw: draw, wait: wait };
})();
