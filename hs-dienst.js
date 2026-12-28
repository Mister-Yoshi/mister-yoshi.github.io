/* HS-Dienst: gedeelde opslag van de dienst ("in dienst", overstappen, pauze) voor HS In dienst en het Dienst-scherm van de app.
   Beide pagina's lezen en schrijven localStorage "hsdienst" = { S, lang, last, rev }. Elke opslag verhoogt rev.
   - HSDienst.read()           → de laatste stand (altijd vers uit de opslag)
   - HSDienst.write(o)         → opslaan met rev + 1; geeft de nieuwe rev
   - HSDienst.update(fn)       → lezen, fn(o) laten aanpassen, opslaan (voor korte acties)
   - HSDienst.onChange(cb)     → cb(o) als een ander tabblad of venster de dienst wijzigde, of als je terugkomt op de pagina
   Zo overschrijft de ene kant nooit wat de andere net heeft opgeslagen. */
(function () {
  "use strict";
  var K = "hsdienst", EMPTY = function () { return { S: { on: false, t: 0, nr: "", nm: "", fn: 0, s0: "", log: [] }, lang: "nl", last: null, rev: 0 }; };
  function read() {
    try { var o = JSON.parse(localStorage.getItem(K) || "null"); if (!o || typeof o !== "object") return EMPTY();
      if (!o.S || typeof o.S !== "object") o.S = EMPTY().S; if (!Array.isArray(o.S.log)) o.S.log = []; o.rev = +o.rev || 0; return o; } catch (e) { return EMPTY(); }
  }
  /* voor het gelijk lopen met een gekoppeld horloge (hs-dsync.js, Worker ?hsdsync): per veld de tijd van de laatste wijziging (S.c),
     per logregel een id (i) en wijzigtijd (m), weggehaalde regels in S.del, en bij uit dienst x = begin en e = eind van de afgelopen dienst */
  var F = ["on", "t", "nr", "nm", "fn", "s0", "p", "tr", "troff", "x", "e", "nx"];
  function rid() { var a = "", c = "abcdefghijkmnpqrstuvwxyz23456789"; for (var i = 0; i < 8; i++) a += c[Math.floor(Math.random() * c.length)]; return a; }
  function js(v) { return JSON.stringify(v === undefined ? null : v); }
  function stamp(S, P) {
    if (!S || typeof S !== "object") return; var now = Date.now(); P = P || {};
    if (!S.c || typeof S.c !== "object") S.c = {}; if (!Array.isArray(S.del)) S.del = []; if (!Array.isArray(S.log)) S.log = [];
    var newD = S.on && +S.t !== +P.t, ended = !S.on && P.on && +P.t > 0;
    if (newD) { S.c = {}; S.del = []; S.x = 0; S.e = 0; F.forEach(function (f) { S.c[f] = now; }); }
    else {
      if (ended) { S.x = +P.t; S.e = now; }
      F.forEach(function (f) { if (js(S[f]) !== js(P[f])) S.c[f] = now; });
    }
    var old = {}; (Array.isArray(P.log) ? P.log : []).forEach(function (e) { if (e && e.i) old[e.i] = e; });
    var seen = {};
    S.log.forEach(function (e) { if (!e || typeof e !== "object") return; if (!e.i || seen[e.i]) e.i = rid(); seen[e.i] = 1; var o = old[e.i];
      if (!o) { if (!e.m) e.m = now; } else { var a = Object.assign({}, e), b = Object.assign({}, o); delete a.m; delete b.m; if (js(a) !== js(b)) e.m = now; } });
    if (!newD && !ended && S.on) Object.keys(old).forEach(function (i) { if (!seen[i] && S.del.indexOf(i) < 0) S.del.push(i); });
    if (S.del.length > 300) S.del = S.del.slice(-300);
  }
  /* raw: stand komt al samengevoegd van de Worker, niet opnieuw als eigen wijziging stempelen */
  function write(o, raw) { var cur = read(); if (!raw && o && o.S) stamp(o.S, cur.S); o.rev = Math.max(+o.rev || 0, cur.rev) + 1; try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} return o.rev; }
  function update(fn) { var o = read(); var r = fn(o); if (r === false) return o; write(o); return o; }
  function rev() { return read().rev; }
  var CB = [], seen = rev();
  function fire(force) { var r = rev(); if (!force && r === seen) return; seen = r; var o = read(); CB.forEach(function (cb) { try { cb(o); } catch (e) {} }); }
  function onChange(cb) {
    if (!CB.length) {
      addEventListener("storage", function (e) { if (e.key === K || e.key === null) fire(); });
      addEventListener("pageshow", function (e) { fire(e.persisted); });
      addEventListener("focus", function () { fire(); });
      document.addEventListener("visibilitychange", function () { if (!document.hidden) fire(); });
    }
    CB.push(cb);
  }
  /* na eigen opslag: niet als 'wijziging van buiten' zien */
  function mine() { seen = rev(); }
  window.HSDienst = { read: read, write: write, update: update, onChange: onChange, rev: rev, mine: mine, KEY: K, stamp: stamp, F: F };
})();
