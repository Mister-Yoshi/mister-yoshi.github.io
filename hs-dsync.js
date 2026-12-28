/* HS In dienst – gekoppeld horloge (Wear OS) en gelijk lopen via de Worker (?hsdsync).
   - Knop ⌚ in de kop: horloge koppelen (code van 6 cijfers, 5 minuten, één keer), gekoppelde horloges zien en ontkoppelen.
   - Is er een horloge gekoppeld, dan stuurt de telefoon zijn stand na elke wijziging naar de Worker en haalt hij de samengevoegde stand op:
     bij openen, bij terugkomen op de pagina en elke minuut tijdens de dienst. De Worker voegt samen (dsMerge): niets dubbel, niets kwijt.
   - Uit dienst gemeld op het horloge: de dienst komt hier in de geschiedenis, zoals bij uit dienst op de telefoon.
   Laden na het script van hs_in_dienst.html: gebruikt daar S, LAST, HIST, lang, $, esc, API, psTok, loadD, render, save, shOpen, shClose, toast, buzz. */
(function () {
  "use strict";
  var X = {
    nl: { btn: "Horloge", ttl: "Horloge", none: "Nog geen horloge gekoppeld.", why: "Met een gekoppeld horloge lopen aanmelden, overstappen, pauzes en uit dienst gelijk met deze telefoon. Je koppelt maar één keer.",
      go: "⌚ Horloge koppelen", more: "Nog een horloge koppelen", how: "Open HS In dienst op je horloge, kies Koppelen en voer deze code in:", left: "nog {t} geldig · één keer te gebruiken",
      wait: "Wacht op je horloge…", cancel: "Annuleren", okk: "Horloge gekoppeld", list: "Gekoppelde horloges", since: "sinds {d} · laatst gezien {l}", off: "Ontkoppelen", sure: "Tik nogmaals om te ontkoppelen",
      gone: "Horloge ontkoppeld", exp: "Code verlopen. Maak een nieuwe.", login: "Log eerst in bij HS-Diensten (personeelsnummer en pincode of passkey).", net: "Geen verbinding met HS.",
      sync: "⌚ gelijk met je horloge · {t}", syncw: "⌚ nog niet gelijk met je horloge", fromw: "horloge", ended: "Uit dienst gemeld op je horloge", where: "Ook te zien en in te trekken in HS-Diensten → Ingelogd." },
    fr: { btn: "Montre", ttl: "Montre", none: "Aucune montre associée.", why: "Avec une montre associée, prise de service, changements, pauses et fin de service sont synchronisés avec ce téléphone. Une seule association suffit.",
      go: "⌚ Associer une montre", more: "Associer une autre montre", how: "Ouvre CFH En service sur ta montre, choisis Associer et saisis ce code :", left: "encore {t} · utilisable une fois",
      wait: "En attente de ta montre…", cancel: "Annuler", okk: "Montre associée", list: "Montres associées", since: "depuis le {d} · vue {l}", off: "Dissocier", sure: "Touche encore pour dissocier",
      gone: "Montre dissociée", exp: "Code expiré. Crée-en un nouveau.", login: "Connecte-toi d’abord aux Services CFH (matricule et code PIN ou clé d’accès).", net: "Pas de connexion avec la CFH.",
      sync: "⌚ synchronisé avec ta montre · {t}", syncw: "⌚ pas encore synchronisé avec ta montre", fromw: "montre", ended: "Fin de service signalée sur ta montre", where: "Aussi visible et révocable dans Services CFH → Connexions." } };
  if (window.HSDE && HSDE.x) Object.assign(HSDE.x, { "Horloge": "Uhr", "Nog geen horloge gekoppeld.": "Noch keine Uhr gekoppelt.",
    "Met een gekoppeld horloge lopen aanmelden, overstappen, pauzes en uit dienst gelijk met deze telefoon. Je koppelt maar één keer.": "Mit einer gekoppelten Uhr laufen Dienstbeginn, Umstiege, Pausen und Dienstende gleich mit diesem Handy. Du koppelst nur einmal.",
    "⌚ Horloge koppelen": "⌚ Uhr koppeln", "Nog een horloge koppelen": "Noch eine Uhr koppeln", "Open HS In dienst op je horloge, kies Koppelen en voer deze code in:": "Öffne HE Im Dienst auf deiner Uhr, wähle Koppeln und gib diesen Code ein:",
    "Wacht op je horloge…": "Warte auf deine Uhr…", "Annuleren": "Abbrechen", "Horloge gekoppeld": "Uhr gekoppelt", "Gekoppelde horloges": "Gekoppelte Uhren", "Ontkoppelen": "Entkoppeln",
    "Tik nogmaals om te ontkoppelen": "Tippe noch einmal zum Entkoppeln", "Horloge ontkoppeld": "Uhr entkoppelt", "Code verlopen. Maak een nieuwe.": "Code abgelaufen. Erstelle einen neuen.",
    "Log eerst in bij HS-Diensten (personeelsnummer en pincode of passkey).": "Melde dich zuerst bei HE-Dienste an (Personalnummer und PIN oder Passkey).", "Geen verbinding met HS.": "Keine Verbindung zu HE.",
    "⌚ nog niet gelijk met je horloge": "⌚ noch nicht gleich mit deiner Uhr", "horloge": "Uhr", "Uit dienst gemeld op je horloge": "Dienstende auf deiner Uhr gemeldet",
    "Ook te zien en in te trekken in HS-Diensten → Ingelogd.": "Auch zu sehen und zu widerrufen in HE-Dienste → Angemeldet." });
  if (window.HSDE && HSDE.p) HSDE.p.unshift([/^nog (\d+:\d\d) geldig · één keer te gebruiken$/, "noch $1 gültig · nur einmal nutzbar"], [/^⌚ gelijk met je horloge · (.+)$/, "⌚ gleich mit deiner Uhr · $1"], [/^sinds (.+) · laatst gezien (.+)$/, "seit $1 · zuletzt gesehen $2"]);
  function L() { return X[lang === "fr" ? "fr" : "nl"]; }
  function f(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function hhmm(ms) { var d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function dmy(ms) { var d = new Date(ms); return d.getDate() + "-" + (d.getMonth() + 1); }
  var PIDK = "hs_dsync_pid", NW = 0, LAST_OK = 0, BUSY = false, PEND = false, TM = 0, POLL = 0, CODE = null, CT = 0, WN0 = 0, ARM = "";
  function pid() { var p = String((S && S.nr) || ($("nr") && $("nr").value) || "").trim().toUpperCase(); try { if (p) localStorage.setItem(PIDK, p); else p = localStorage.getItem(PIDK) || ""; } catch (e) {} return p; }
  function api(o) { var k = psTok(); if (!k) return Promise.reject(new Error("tok")); o.token = k; o.pid = o.pid || pid();
    return fetch(API + "?hsdsync=1", { method: "POST", body: JSON.stringify(o), cache: "no-store" }).then(function (r) { return r.json(); }); }

  /* ---------- gelijk lopen ---------- */
  var KEEP = ["on", "t", "nr", "nm", "fn", "s0", "log", "p", "pt", "tr", "troff", "x", "e", "c", "del", "nx"];
  function pick(o) { var r = {}; KEEP.forEach(function (k) { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; }
  function same(a, b) { var A = pick(a), B = pick(b); if (!A.on && !B.on) return (+A.x || 0) === (+B.x || 0) || !(+B.x); return JSON.stringify(A.log || []) === JSON.stringify(B.log || []) && ["on", "t", "p", "tr", "troff", "s0", "nr", "nm", "fn", "x", "e"].every(function (k) { return JSON.stringify(A[k] == null ? null : A[k]) === JSON.stringify(B[k] == null ? null : B[k]); }); }
  function adopt(M) {
    if (!M || same(S, M)) return false;
    var was = S, ended = was.on && !M.on && +M.x === +was.t && +was.t > 0;
    if (ended) { var end = +M.e || Date.now(), log = (M.log || []).slice();
      LAST = { nm: was.nm, nr: was.nr, fn: was.fn, s0: was.s0, tr: was.tr || "", troff: was.troff || "", t: was.t, end: end, log: log, pt: log.reduce(function (s, e) { return s + (e.pz || 0); }, 0) };
      if (!HIST.some(function (h) { return h.t === was.t; })) HIST.push(LAST); }
    /* hele dienst alleen op het horloge (begin en eind hier nooit gezien): ook in de geschiedenis */
    else if (!was.on && !M.on && +M.x > 0 && +M.e > 0 && (M.log || []).length && !HIST.some(function (h) { return h.t === +M.x; })) {
      var lg = (M.log || []).slice(); LAST = { nm: M.nm || ($("nm") && $("nm").value) || "", nr: M.nr || pid(), fn: M.fn || 0, s0: M.s0 || "", tr: M.tr || "", troff: M.troff || "", t: +M.x, end: +M.e, log: lg, pt: lg.reduce(function (s, e) { return s + (e.pz || 0); }, 0) };
      HIST.push(LAST); ended = true; }
    /* eigen velden van deze pagina (bv. automatisch overstappen) blijven; de gedeelde velden komen van de Worker */
    var nS = Object.assign({}, M.on && +M.t === +was.t ? was : {}, M);
    if (!nS.on) { nS.log = []; nS.p = 0; nS.pt = 0; nS.t = 0; nS.nr = ""; nS.nm = ""; nS.fn = 0; nS.s0 = ""; nS.tr = ""; nS.troff = ""; }
    if (window.HSDienst) { HSDienst.write({ S: nS, lang: lang, last: LAST, rev: HSDienst.rev() }, true); HSDienst.mine(); }
    try { localStorage.setItem("hsdienst_hist", JSON.stringify(HIST.slice(-200))); } catch (e) {}
    loadD(false); render(); if (ended) toast(L().ended); return true;
  }
  function push() {
    if (!NW || !psTok()) return; if (BUSY) { PEND = true; return; } BUSY = true;
    var cur = window.HSDienst ? HSDienst.read().S : S;
    api({ op: "put", S: pick(cur) }).then(function (j) { BUSY = false; if (j && j.ok) { NW = +j.nw || 0; LAST_OK = Date.now(); if (j.S && typeof j.S === "object") adopt(j.S); } lab(); if (PEND) { PEND = false; push(); } plan(); },
      function () { BUSY = false; lab(); plan(); });
  }
  function soon() { clearTimeout(TM); TM = setTimeout(push, 1200); }
  function plan() { clearTimeout(POLL); if (!NW) return; POLL = setTimeout(function () { if (!document.hidden) push(); else plan(); }, S && S.on ? 60e3 : 5 * 60e3); }
  function check() { if (!psTok()) { NW = 0; lab(); return; }
    api({ op: "horloges" }).then(function (j) { NW = j && j.ok && Array.isArray(j.list) ? j.list.length : 0; if (NW) push(); lab(); }, function () {}); }
  /* label onder de dienstklok */
  function lab() { var e = $("wsl"); if (!e) { var c = $("card"); if (!c) return; e = document.createElement("div"); e.id = "wsl"; e.className = "wsl"; c.appendChild(e); }
    var x = L(); e.classList.toggle("hid", !NW || !S.on); e.classList.toggle("ok", !!LAST_OK && Date.now() - LAST_OK < 150e3);
    e.textContent = LAST_OK && Date.now() - LAST_OK < 150e3 ? f(x.sync, { t: hhmm(LAST_OK) }) : x.syncw; }

  /* ---------- koppelen ---------- */
  function sheet() {
    if ($("wsh")) return;
    var st = document.createElement("style");
    st.textContent = ".wbt{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:var(--card);border:1px solid var(--ln);color:var(--ink);font-size:18px;cursor:pointer;flex:none;position:relative}" +
      ".wbt i{position:absolute;right:5px;top:5px;width:8px;height:8px;border-radius:50%;background:#3ee0a1;display:none}.wbt.on i{display:block}" +
      ".wcode{display:flex;gap:7px;justify-content:center;margin:14px 0 6px}.wcode span{width:40px;height:54px;border-radius:12px;background:#071022;border:1px solid #2a3a66;display:grid;place-items:center;font:700 28px var(--mono)}.wcode i{width:8px}" +
      ".wli{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--ln)}.wli div{flex:1;min-width:0}.wli b{display:block}.wli small{color:var(--mu);font-size:12px}" +
      ".wsl{margin-top:10px;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;padding:4px 11px;border-radius:999px;color:#ffb020;background:rgba(255,176,32,.12)}.wsl.ok{color:#3ee0a1;background:rgba(62,224,161,.12)}" +
      ".lgw{font-size:11.5px;color:var(--mu);margin-left:6px}";
    document.head.appendChild(st);
    var d = document.createElement("div"); d.className = "sh"; d.id = "wsh";
    d.innerHTML = '<div class="bd" data-wx></div><div class="pn" role="dialog" aria-modal="true" aria-labelledby="wsht"><div class="grab"></div><div class="shh"><h3 id="wsht"></h3><button type="button" class="shx" data-wx>✕</button></div><div id="wsb"></div></div>';
    document.body.appendChild(d);
    d.addEventListener("click", function (e) { var b = e.target.closest("[data-wx],[data-wgo],[data-woff],[data-wcn]"); if (!b) return;
      if (b.hasAttribute("data-wx")) { shClose("wsh"); return; }
      if (b.hasAttribute("data-wcn")) { stopCode(); draw(); return; }
      if (b.hasAttribute("data-wgo")) { mkCode(); return; }
      var id = b.getAttribute("data-woff"); if (ARM !== id) { ARM = id; b.textContent = L().sure; b.classList.add("red"); return; }
      ARM = ""; api({ op: "ontkoppel", id: id }).then(function (j) { if (j && j.ok && Array.isArray(j.list)) { NW = j.list.length; WL = j.list; toast(L().gone); lab(); plan(); } draw(); }, function () { toast(L().net); }); });
  }
  var WL = [];
  function draw() {
    var x = L(), b = $("wsb"); $("wsht").textContent = "⌚ " + x.ttl;
    if (!psTok()) { b.innerHTML = '<p class="mu">' + esc(x.login) + "</p>"; return; }
    if (CODE) { var ms = Math.max(0, CODE.exp - Date.now()), mm = Math.floor(ms / 6e4) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
      b.innerHTML = '<p class="mu" style="margin:-4px 0 0">' + esc(x.how) + '</p><div class="wcode notr" aria-label="' + esc(CODE.code) + '">' + CODE.code.split("").map(function (c, i) { return (i === 3 ? "<i></i>" : "") + "<span>" + c + "</span>"; }).join("") + "</div>" +
        '<p class="mu" style="text-align:center;margin:0" id="wleft">' + esc(f(x.left, { t: mm })) + '</p><p class="mu" style="text-align:center;margin:12px 0">' + esc(x.wait) + '</p><button type="button" class="pbtn w" data-wcn>' + esc(x.cancel) + "</button>"; return; }
    var h = "";
    if (WL.length) { h += '<p class="mu" style="margin:0 0 4px">' + esc(x.list) + "</p>" + WL.map(function (w) { return '<div class="wli"><span style="font-size:22px">⌚</span><div><b>' + esc(w.nm || "Horloge") + "</b><small>" + esc(f(x.since, { d: dmy(w.t0), l: hhmm(w.last) })) + '</small></div><button type="button" class="pbtn" data-woff="' + esc(w.id) + '">' + esc(x.off) + "</button></div>"; }).join("") +
      '<p class="mu" style="font-size:12.5px;margin:10px 0">' + esc(x.where) + '</p><button type="button" class="pbtn w" data-wgo>' + esc(x.more) + "</button>"; }
    else h += '<p class="mu" style="margin:0 0 6px"><b style="color:var(--ink)">' + esc(x.none) + "</b></p><p class=\"mu\" style=\"margin:0 0 14px\">" + esc(x.why) + '</p><button type="button" class="pbtn blue w" data-wgo>' + esc(x.go) + "</button>";
    b.innerHTML = h;
  }
  function stopCode() { CODE = null; clearInterval(CT); CT = 0; }
  function mkCode() {
    api({ op: "kcode" }).then(function (j) { if (!j || !j.ok) { toast(L().net); return; } CODE = j; WN0 = WL.length; draw(); clearInterval(CT);
      var k = 0; CT = setInterval(function () { if (!CODE) return; if (Date.now() > CODE.exp) { stopCode(); draw(); toast(L().exp); return; }
        var e = $("wleft"); if (e) { var ms = CODE.exp - Date.now(); e.textContent = f(L().left, { t: Math.floor(ms / 6e4) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0") }); }
        if (++k % 3) return; api({ op: "horloges" }).then(function (r) { if (r && r.ok && Array.isArray(r.list) && r.list.length > WN0) { WL = r.list; NW = r.list.length; stopCode(); if ($("wsh") && $("wsh").classList.contains("open")) draw(); toast(L().okk); try { buzz([20, 40, 20]); } catch (e) {} lab(); push(); } }, function () {}); }, 1000);
    }, function () { toast(L().net); });
  }
  function open() { sheet(); draw(); shOpen("wsh"); if (psTok()) api({ op: "horloges" }).then(function (j) { if (j && j.ok && Array.isArray(j.list)) { WL = j.list; NW = j.list.length; draw(); lab(); } }, function () {}); }
  /* knop in de kop, naast de taalkeuze */
  function btn() { var hd = document.querySelector("header"), lg = hd && hd.querySelector(".lg"); if (!hd || $("wbt")) return;
    var b = document.createElement("button"); b.type = "button"; b.id = "wbt"; b.className = "wbt"; b.innerHTML = '⌚<i></i>'; b.setAttribute("aria-label", L().btn); b.title = L().btn;
    b.onclick = open; hd.insertBefore(b, lg || null); }
  function upd() { var b = $("wbt"); if (b) { b.classList.toggle("on", NW > 0); b.setAttribute("aria-label", L().btn); b.title = L().btn; } lab(); }
  var lab0 = lab; lab = function () { lab0(); var b = $("wbt"); if (b) b.classList.toggle("on", NW > 0); };
  btn(); sheet();
  /* na elke eigen opslag (ook op de app-pagina) en bij terugkomen */
  if (window.HSDienst) HSDienst.onChange(function () { soon(); });
  var save0 = window.save; if (typeof save0 === "function") window.save = function () { var r = save0.apply(this, arguments); soon(); return r; };
  document.addEventListener("visibilitychange", function () { if (document.hidden) return; if (NW) push(); else check(); });
  addEventListener("focus", function () { if (!NW) check(); });
  check(); setInterval(function () { lab(); upd(); }, 30e3);
  window.HSDsync = { open: open, push: push, check: check, _adopt: adopt, _nw: function () { return NW; } };
})();
