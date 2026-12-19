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
  function write(o) { var cur = read(); o.rev = Math.max(+o.rev || 0, cur.rev) + 1; try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} return o.rev; }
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
  window.HSDienst = { read: read, write: write, update: update, onChange: onChange, rev: rev, mine: mine, KEY: K };
})();
