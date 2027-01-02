/* HS-Diensten – vangnet voor de vensters (popups): Abonnementen, Meldingen, UvB, Beheer, Tegoed, Personeel en Planning.
   1. Terug (Android-terugknop, terugvegen, Alt+←) sluit het open venster in plaats van HS-Diensten te verlaten.
      Elk venster krijgt een eigen stap in de geschiedenis (#abonnementen, #meldingen, #uvb, #beheer, #tegoed, #personeel).
   2. Gaat er iets mis in een venster (een fout, of het blijft leeg), dan verschijnt bovenin een balk met
      "Opnieuw proberen" en "Sluiten" in plaats van een leeg scherm.
   Laden na hs.js en de vensterbestanden; gebruikt T() uit hs.js en de globale `unl` van de pagina. */
(function () {
  "use strict";
  var MAP = { ab: ["abonnementen", "HSAbo"], md: ["meldingen", "HSMeld"], uv: ["uvb", "HSUvb"], sb: ["beheer", "HSStoring"], rkd: ["tegoed", "HSTegoed"], psd: ["personeel", "HSPersoneel"], pld: ["planning", "HSPlanning"], std: ["status", "HSStatus"], szd: ["storingen", "HSStoringZien"], utd: ["uitval", "HSUitval"], mpd: ["mijnplanning", "HSMijnPlanning"], bsd: ["bijsturing", "HSBijsturing"], dsbd: ["dsb", "HSDsb"], dsbk: ["meldkamer", "HSMeldkamer"], ocd: ["omloopcode", "HSOmloopCode"], bdd: ["stationsbord", "HSBord"], skd: ["treinstickers", "HSSticker"] };
  var POP = false, SKIP = 0, ORDER = [];
  function mod(id) { return window[MAP[id][1]]; }
  function isOn() { try { return !!unl; } catch (e) { return true; } }
  function top() { for (var i = ORDER.length - 1; i >= 0; i--) { var d = document.getElementById(ORDER[i]); if (d && d.open) return d; } return null; }

  /* ---------- 1. terug sluit het venster ---------- */
  var show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    var r = show.apply(this, arguments), id = this.id;
    if (MAP[id]) {
      ORDER = ORDER.filter(function (x) { return x !== id; }); ORDER.push(id);
      if (!(history.state && history.state.hsdlg === id)) { try { history.pushState({ hsdlg: id }, "", "#" + MAP[id][0]); } catch (e) {} }
      check(this);
    }
    return r;
  };
  document.addEventListener("close", function (e) {
    var d = e.target, id = d && d.id; if (!MAP[id]) return;
    hideErr(d); ORDER = ORDER.filter(function (x) { return x !== id; });
    if (!POP && history.state && history.state.hsdlg === id) { SKIP++; history.back(); } /* stap van dit venster weer opruimen */
  }, true);
  addEventListener("popstate", function (e) {
    if (SKIP) { SKIP--; return; }
    var s = e.state || {};
    Object.keys(MAP).forEach(function (id) {
      var d = document.getElementById(id);
      if (d && d.open && s.hsdlg !== id) { POP = true; try { d.close(); } finally { POP = false; } }
    });
    if (s.hsdlg && MAP[s.hsdlg] && isOn()) { var d = document.getElementById(s.hsdlg); if (!(d && d.open)) safeOpen(s.hsdlg); } /* vooruit: venster weer open */
  });

  /* ---------- 2. vangnet ---------- */
  function msg(e) { return String((e && (e.message || e.reason && e.reason.message || e.reason)) || e || "").slice(0, 160); }
  function hideErr(d) { var b = d && d.querySelector(".hsdlgerr"); if (b) b.remove(); }
  function showErr(id, err) {
    var d = document.getElementById(id);
    if (!d || !d.open) { /* venster kwam niet eens open: melding op de pagina */
      var p = document.getElementById("hsdlgpg");
      if (!p) { p = document.createElement("div"); p.id = "hsdlgpg"; p.className = "hsdlgerr pg"; document.body.appendChild(p); }
      p.innerHTML = '<span><b>' + T("Dit venster kon niet openen.", "Cette fenêtre n’a pas pu s’ouvrir.") + '</b><small>' + esc(msg(err)) + '</small></span><div class="b"><button type="button" data-r>' + T("Opnieuw proberen", "Réessayer") + '</button><button type="button" data-x aria-label="Sluiten / Fermer">✕</button></div>';
      p.querySelector("[data-r]").onclick = function () { p.remove(); safeOpen(id); };
      p.querySelector("[data-x]").onclick = function () { p.remove(); };
      return;
    }
    if (d.querySelector(".hsdlgerr")) return;
    var b = document.createElement("div"); b.className = "hsdlgerr"; b.setAttribute("role", "alert");
    b.innerHTML = '<span><b>' + T("Er ging iets mis in dit venster.", "Un problème est survenu dans cette fenêtre.") + '</b><small>' + esc(msg(err)) + '</small></span><div class="b"><button type="button" data-r>' + T("Opnieuw proberen", "Réessayer") + '</button><button type="button" data-x>' + T("Sluiten", "Fermer") + '</button></div>';
    b.querySelector("[data-r]").onclick = function () { POP = true; try { d.close(); } finally { POP = false; } hideErr(d); safeOpen(id); };
    b.querySelector("[data-x]").onclick = function () { d.close(); };
    d.insertBefore(b, d.firstChild);
  }
  function safeOpen(id, a) { try { mod(id).open.apply(null, a || []); } catch (e) { console.error(e); showErr(id, e); } }
  /* venster leeg na het openen? (onder de kop geen tekst en geen knoppen) */
  function check(d) {
    setTimeout(function () {
      if (!d.open) return;
      var h = d.querySelector("header"), all = (d.innerText || "").replace(/\s+/g, "").length, hd = h ? (h.innerText || "").replace(/\s+/g, "").length : 0;
      var n = d.querySelectorAll("button,input,select,textarea,a").length - (h ? h.querySelectorAll("button,input,select,textarea,a").length : 0);
      if (all - hd < 8 && n < 1) showErr(d.id, T("Het venster bleef leeg.", "La fenêtre est restée vide."));
    }, 2500);
  }
  Object.keys(MAP).forEach(function (id) {
    var M = mod(id); if (!M) return;
    ["open", "relang"].forEach(function (k) {
      var f = M[k]; if (typeof f !== "function") return;
      M[k] = function () { try { return f.apply(this, arguments); } catch (e) { console.error(e); showErr(id, e); } };
    });
  });
  function onErr(e) {
    var d = top(); if (!d) return;
    var f = e && e.filename; if (f && f.indexOf(location.origin) !== 0) return; /* fouten van extensies negeren */
    showErr(d.id, e.error || e.reason || e.message || e);
  }
  addEventListener("error", onErr);
  addEventListener("unhandledrejection", onErr);

  var st = document.createElement("style");
  st.textContent = ".hsdlgerr{position:absolute;top:0;left:0;right:0;z-index:20;box-shadow:0 8px 24px rgba(0,0,0,.45);display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;background:#5a1620;border-bottom:1px solid #ff4136;color:#fff;font:500 14px Outfit,system-ui,sans-serif}" +
    ".hsdlgerr span{flex:1;min-width:180px;display:flex;flex-direction:column;gap:2px}.hsdlgerr small{color:#ffc9c4;font-size:12px;word-break:break-word}" +
    ".hsdlgerr .b{display:flex;gap:8px}.hsdlgerr button{font:700 13px Outfit,system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.35);border-radius:10px;padding:8px 14px;cursor:pointer}" +
    ".hsdlgerr.pg{position:fixed;top:auto;bottom:calc(16px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));border:1px solid #ff4136;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.5);z-index:9999}";
  document.head.appendChild(st);

  window.HSPopup = { open: safeOpen, ids: MAP };
})();
