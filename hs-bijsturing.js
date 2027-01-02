/* HS-Diensten – Bijsturing: personeel vraagt de bijsturing om aan een collega gekoppeld te worden (vandaag of de komende 6 dagen).
   Zelf al dienst op die dag: alleen koppelen. Geen dienst: aanhaken vanaf een rit van de collega (zelfde ritten, zelfde einde).
   Goedkeuren of afwijzen gebeurt in de Planning (?hsrooster op kv / kvweg / kvok, HsKern "rskv"). Nodig op de pagina: hs.js, $, L, TOK, unl, TRAIN_API, PERM. */
(function () {
  "use strict";
  var DT = null, ERR = "", MSG = "", BAD = false, SEL = "", MET = "", VAN = -1, Q = "", X = "", BUSY = false;
  var FNL = { mc: ["Machinist", "Conducteur"], co: ["Conducteur", "Accompagnateur"], st: ["Station", "Gare"], vl: ["Verkeersleiding", "Régulation"], bv: ["Beveiliging (DSB)", "Sûreté (SSF)"] }, FNC = { mc: "#4d7cff", co: "#ff4136", st: "#1fd38a", vl: "#9b6bff", bv: "#c2590a" };
  function F() { return !!(L.fr && !L.nl); }
  function de() { return window.HS && HS.isDE && HS.isDE(); }
  function W(nl, fr) { return F() ? fr : de() ? HS.de(nl) : nl; }
  function loc() { return F() ? "fr-BE" : de() ? "de-DE" : "nl-NL"; }
  function api(o) { o.token = TOK; return fetch(TRAIN_API + "?hsrooster=1", { method: "POST", body: JSON.stringify(o), cache: "no-store" }).then(function (r) { return r.json(); }); }
  function hm(t) { return new Date(t).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }); }
  function dOf(s) { return new Date(s + "T12:00:00"); }
  function dayTx(d) { return d === DT.today ? W("Vandaag", "Aujourd’hui") : dOf(d).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }); }
  function fn(k) { var x = FNL[k] || ["", ""]; return W(x[0], x[1]); }
  function nr(r) { return ((r.c && String(r.nr).indexOf(r.c) !== 0 ? r.c + " " : "") + (r.nr || "")).trim(); }
  function ini(n) { return String(n).split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase(); }

  function shell() {
    if ($("bsd")) return;
    var st = document.createElement("style");
    st.textContent = "#bsd{width:min(560px,96vw)!important}#bsd .bsm{overflow:auto;padding:16px 20px 24px;display:flex;flex-direction:column;gap:12px;min-height:0}#bsd h3{margin:6px 0 0;font-size:16px}#bsd .bsn{margin:0;color:var(--dm);font-size:13.5px}" +
      "#bsd .bswk{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}#bsd .bswk button{padding:6px 0 7px;display:grid;place-items:center;line-height:1.15;border-radius:12px;background:#0f1a34}#bsd .bswk small{font-size:10.5px;color:var(--dm);font-weight:700}#bsd .bswk b{font-size:17px;font-weight:900}#bsd .bswk button[aria-pressed=true]{background:#4d7cff;border-color:#4d7cff}#bsd .bswk button[aria-pressed=true] small{color:#dfe6ff}" +
      "#bsd .bsl{display:grid;gap:8px}#bsd .bsc{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:10px;align-items:center;text-align:left;background:#0f1a34;border:1px solid var(--ln);border-radius:14px;padding:10px 12px;width:100%}#bsd .bsc[aria-pressed=true]{border-color:#ffc917;box-shadow:inset 0 0 0 1px #ffc917}#bsd .bsc:disabled{opacity:.55}" +
      "#bsd .av{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff}#bsd .bsc b,#bsd .bsq b{font-size:15px;display:block}#bsd .bsc small{line-height:1.35}#bsd .bsc small,#bsd .bsq small{display:block;color:var(--dm);font-size:12.5px}#bsd .tm{font:600 13px 'IBM Plex Mono',monospace;color:#ffc917;text-align:right}" +
      "#bsd input,#bsd select,#bsd textarea{width:100%;max-width:none;font-size:16px}#bsd select,#bsd textarea{font:inherit;font-size:16px;color:var(--ink);background:#071022;border:1px solid var(--ln);border-radius:10px;padding:10px 12px}#bsd textarea{min-height:64px;resize:vertical}#bsd label{display:grid;gap:5px;font-weight:700;font-size:13.5px}" +
      "#bsd .bsgo{min-height:50px;border-radius:12px;font-weight:800;background:#ff4136;border-color:#ff4136;color:#fff}#bsd .bsgo:disabled{opacity:.5}#bsd .bsi{margin:0;border-radius:12px;background:rgba(77,124,255,.12);border:1px solid rgba(77,124,255,.35);padding:10px 12px;font-size:13.5px}" +
      "#bsd .bsq{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 10px;align-items:center;background:#0f1a34;border:1px solid var(--ln);border-radius:14px;padding:10px 12px}#bsd .bst{display:inline-block;font-weight:800;font-size:11.5px;border-radius:7px;padding:2px 8px;margin-bottom:4px;background:rgba(255,176,32,.18);color:#ffd27a}#bsd .bst.ok{background:rgba(31,211,138,.16);color:#7ff0bf}#bsd .bst.nee{background:rgba(255,65,54,.16);color:#ff9d96}" +
      "#bsd .bsr{display:flex;align-items:center;min-height:46px;border-radius:12px;border:1px solid var(--ln);background:rgba(255,255,255,.05);color:var(--ink);padding:9px 14px;font-weight:700;text-decoration:none}#bsd .bsok{margin:0;border-radius:12px;background:rgba(31,211,138,.12);border:1px solid rgba(31,211,138,.4);color:#7ff0bf;padding:10px 12px;font-weight:700;font-size:14px}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "bsd"; d.className = "abx"; d.setAttribute("aria-labelledby", "bstt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="bstt">' + T("Bijsturing", "Régulation") + '</h2><p>' + T("Vraag om gekoppeld te worden aan een collega.", "Demande à être associé à un collègue.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div><button type="button" class="abclose" id="bsdx" aria-label="Sluiten / Fermer">✕</button></header><div class="bsm" id="bsm"></div>';
    document.body.appendChild(d);
    $("bsdx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); draw(); }; });
    d.addEventListener("click", click);
    d.addEventListener("input", function (e) { if (e.target.id === "bsx") X = e.target.value; if (e.target.id === "bszk") { Q = e.target.value; $("bsl").innerHTML = lijst(dag()); } });
    d.addEventListener("change", function (e) { if (e.target.id === "bsv") VAN = +e.target.value; });
  }
  function dag() { return DT.dagen.filter(function (x) { return x.d === SEL; })[0] || DT.dagen[0]; }
  function lijst(D) {
    var q = Q.trim().toLowerCase(), C = D.col.filter(function (c) { return !q || (c.nm + " " + c.pid + " " + c.an + " " + c.bn).toLowerCase().indexOf(q) >= 0; });
    if (!C.length) return '<p class="bsn">' + esc(D.col.length ? W("Niemand gevonden.", "Personne trouvé.") : W("Op deze dag heeft nog geen collega dienst.", "Aucun collègue n’a encore de service ce jour-là.")) + '</p>';
    return C.map(function (c) { var uit = c.kop && D.eigen ? W("Jullie zijn al gekoppeld", "Vous êtes déjà associés") : !D.eigen && !c.ritten.length ? W("Geen rit meer om bij aan te haken", "Plus aucun train à rejoindre") : "";
      return '<button type="button" class="bsc" data-met="' + esc(c.pid) + '" aria-pressed="' + (MET === c.pid) + '"' + (uit ? " disabled" : "") + '><span class="av" style="background:' + (FNC[c.fn] || "#4d7cff") + '">' + esc(ini(c.nm)) + '</span><span><b>' + esc(c.nm) + '</b><small>' + esc(fn(c.fn) + " · " + (uit || (c.bn && c.bn !== c.an ? c.an + " → " + c.bn : c.an))) + '</small></span><span class="tm">' + hm(c.t0) + "<br>" + hm(c.t1) + '</span></button>'; }).join("");
  }
  function vraagH(q) {
    var S = { open: ["", W("Wacht op de bijsturing", "En attente de la régulation")], ok: ["ok", W("Goedgekeurd", "Accepté")], nee: ["nee", W("Afgewezen", "Refusé")] }[q.st] || ["", ""];
    return '<div class="bsq"><div><span class="bst ' + S[0] + '">' + esc(S[1]) + '</span><b>' + esc(q.mnm) + ' · ' + esc(dayTx(q.d)) + '</b><small>' + esc(q.kind === "haak" ? W("Aanhaken vanaf", "Rejoindre à partir du") + " " + nr(q) + " · " + hm(q.t0) + " · " + (F() ? q.anf || q.an : q.an) : W("Koppelen, je houdt je eigen dienst", "Association, tu gardes ton propre service")) + '</small></div>' +
      (q.st === "open" ? '<button type="button" data-weg="' + esc(q.d) + '">' + esc(W("Intrekken", "Annuler")) + '</button>' : '') + '</div>';
  }
  function draw() {
    var M = $("bsm"); if (!M) return;
    if (!DT) { M.innerHTML = '<p class="abnote' + (ERR ? " bad" : "") + '">' + esc(ERR || W("Laden…", "Chargement…")) + '</p>'; return; }
    var D = dag(), c = D.col.filter(function (x) { return x.pid === MET; })[0], op = DT.vragen.filter(function (q) { return q.d === D.d && q.st === "open"; })[0], h = MSG ? '<p class="' + (BAD ? "abnote bad" : "bsok") + '" role="status">' + esc(MSG) + '</p>' : "";
    if (DT.vragen.length) h += '<h3>' + esc(W("Mijn aanvragen", "Mes demandes")) + '</h3>' + DT.vragen.map(vraagH).join("");
    h += '<h3>' + esc(W("Koppelen aan een collega", "Être associé à un collègue")) + '</h3><div class="bswk" role="group" aria-label="' + esc(W("Dag kiezen", "Choisir le jour")) + '">' + DT.dagen.map(function (x) { var o = dOf(x.d); return '<button type="button" data-d="' + x.d + '" aria-pressed="' + (x.d === D.d) + '"><small>' + esc(o.toLocaleDateString(loc(), { weekday: "short" }).replace(".", "")) + '</small><b>' + o.getDate() + '</b></button>'; }).join("") + '</div>';
    if (D.vrij) h += '<p class="bsi">' + esc(W("Je hebt op deze dag vrij of verlof. Koppelen kan dan niet.", "Tu as un repos ou un congé ce jour-là. L’association n’est pas possible.")) + '</p>';
    else if (op) h += '<p class="bsi">' + esc(W("Voor deze dag loopt al een aanvraag. Trek die eerst in als je iemand anders wilt.", "Une demande est déjà en cours pour ce jour. Annule-la d’abord pour choisir quelqu’un d’autre.")) + '</p>';
    else {
      h += '<p class="bsi">' + (D.eigen ? '<b>' + esc(W("Jouw dienst", "Ton service")) + ' ' + hm(D.eigen.t0) + '–' + hm(D.eigen.t1) + '.</b> ' + esc(W("Je houdt je eigen dienst en wordt gekoppeld.", "Tu gardes ton propre service et tu es associé.")) : '<b>' + esc(W("Je hebt op deze dag geen dienst.", "Tu n’as pas de service ce jour-là.")) + '</b> ' + esc(W("Na goedkeuring krijg je vanaf de gekozen rit dezelfde ritten als je collega.", "Après accord, tu reçois les mêmes trajets que ton collègue à partir du train choisi."))) + '</p>';
      if (D.col.length > 5) h += '<input id="bszk" type="search" autocomplete="off" value="' + esc(Q) + '" placeholder="' + esc(W("Zoek collega of station…", "Chercher un collègue ou une gare…")) + '" aria-label="' + esc(W("Zoek collega of station", "Chercher un collègue ou une gare")) + '">';
      h += '<div class="bsl" id="bsl">' + lijst(D) + '</div>';
      if (c) {
        if (!D.eigen) h += '<label for="bsv">' + esc(W("Instappen vanaf", "Monter à partir de")) + '<select id="bsv">' + c.ritten.map(function (r) { return '<option value="' + r.van + '"' + (r.van === VAN ? " selected" : "") + '>' + esc(hm(r.t0) + " · " + nr(r) + " · " + (F() ? r.anf : r.an) + " → " + (F() ? r.bnf : r.bn)) + '</option>'; }).join("") + '</select></label>';
        h += '<label for="bsx">' + esc(W("Bericht voor de bijsturing (mag leeg)", "Message pour la régulation (facultatif)")) + '<textarea id="bsx" maxlength="140">' + esc(X) + '</textarea></label>' +
          '<button type="button" class="bsgo" data-go="1"' + (BUSY ? " disabled" : "") + '>' + esc(W("Koppelen aanvragen", "Demander l’association")) + '</button>';
      }
    }
    if (DT.dagen[0].eigen) h += '<h3>' + esc(W("Iets mis met je dienst?", "Un problème avec ton service ?")) + '</h3><a class="bsr" href="hs_in_dienst.html#dienst">' + esc(W("Vraag bijsturing in HS In dienst", "Demande une régulation dans CFH En service")) + ' →</a>';
    M.innerHTML = h;
  }
  function errTx(e) { return { vrij: W("Je hebt op deze dag vrij of verlof. Koppelen kan dan niet.", "Tu as un repos ou un congé ce jour-là. L’association n’est pas possible."), geendienst: W("De dienst van deze collega is veranderd. Kies opnieuw.", "Le service de ce collègue a changé. Choisis à nouveau."), van: W("Die rit is al vertrokken. Kies een andere.", "Ce train est déjà parti. Choisis-en un autre."), alkop: W("Jullie zijn al gekoppeld", "Vous êtes déjà associés"), al: W("Deze aanvraag is al afgehandeld.", "Cette demande a déjà été traitée."), veel: W("Te veel aanvragen. Probeer het later opnieuw.", "Trop de demandes. Réessaie plus tard.") }[e] || W("Dat lukte niet. Probeer het opnieuw.", "Cela n’a pas fonctionné. Réessaie."); }
  function doe(o, goed) {
    BUSY = true; draw();
    api(o).then(function (j) { BUSY = false; BAD = !(j && j.ok); MSG = BAD ? errTx(j && j.error) : goed; if (!BAD) { MET = ""; X = ""; } return load(); })
      .catch(function () { BUSY = false; BAD = true; MSG = W("Geen verbinding. Probeer het opnieuw.", "Pas de connexion. Réessaie."); draw(); }).then(function () { var m = $("bsm"); if (m) m.scrollTop = 0; });
  }
  function click(e) {
    var b = e.target.closest("button"); if (!b || b.disabled || BUSY) return; var s = b.dataset;
    if (s.d) { SEL = s.d; MET = ""; Q = ""; MSG = ""; draw(); return; }
    if (s.met) { MET = MET === s.met ? "" : s.met; MSG = ""; var c = dag().col.filter(function (x) { return x.pid === MET; })[0]; VAN = c && c.ritten.length ? c.ritten[0].van : -1; draw(); var g = $("bsm").querySelector(".bsgo"); if (g && g.scrollIntoView) g.scrollIntoView({ block: "nearest" }); return; }
    if (s.weg) { doe({ op: "kvweg", d: s.weg }, W("Aanvraag ingetrokken.", "Demande annulée.")); return; }
    if (s.go) doe({ op: "kv", d: dag().d, met: MET, van: VAN, x: X }, W("Aanvraag verstuurd. Je krijgt bericht als de bijsturing beslist.", "Demande envoyée. Tu seras averti quand la régulation décide."));
  }
  function load() {
    return api({ op: "kv" }).then(function (j) { if (!j || !j.ok) throw new Error(j && j.error); DT = j; ERR = ""; if (!j.dagen.some(function (x) { return x.d === SEL; })) SEL = j.today; draw(); })
      .catch(function (e) { DT = null; ERR = e && e.message === "rol" ? W("Dit is alleen voor collega's met een dienstfunctie en een personeelsnummer.", "Réservé aux collègues avec une fonction de service et un matricule.") : W("Geen live data.", "Pas de données en direct."); draw(); });
  }
  function open(d) { if (!unl) return; shell(); var g = $("bsd"); DT = null; ERR = MSG = Q = X = MET = ""; BAD = BUSY = false; SEL = typeof d === "string" ? d : ""; if (!g.open) g.showModal(); draw(); load(); }
  window.HSBijsturing = { open: open, load: load };
})();
