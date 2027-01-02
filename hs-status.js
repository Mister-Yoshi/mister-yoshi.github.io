/* HS-Diensten – Worker-status (alleen beheerder).
   A: balk op het overzicht (#wkb), groen / oranje (vanaf 75% van een daglimiet, een bron die hapert of een stille minuutklok) / rood (limiet op, KV-fout of Worker onbereikbaar).
   B: venster "Systeemstatus" (#std) via Details: daglimieten, onderdelen, bronnen en fouten van de laatste 24 uur.
   Leest ?hsgezond (beheerder). De Worker telt zijn KV-acties zelf (Cloudflare geeft dat niet live door): een schatting.
   Nodig op de pagina: $, TX, esc, hm, api, PERM, TRAIN_API, TOK, HS.logo. */
(function () {
  "use strict";
  var G = null, MS = 0, FAIL = false, BUSY = false;
  var LBL = { r: ["Lezen", "Lecture", "vooral HS-net en status", "surtout le réseau et le statut"], w: ["Schrijven", "Écriture", "planning, kaartjes, meldingen", "planification, billets, signalements"],
    l: ["Lijsten", "Listes", "via het register bijna nul", "presque zéro grâce au registre"], d: ["Verwijderen", "Suppression", "", ""] };
  var SRC = { ns: ["NS-API", "API NS"], ov: ["OV (OVapi, Transitous)", "Transports (OVapi, Transitous)"], discord: ["Discord-bot", "Bot Discord"], push: ["Pushmeldingen", "Notifications push"], github: ["GitHub", "GitHub"], extern: ["Overige bronnen", "Autres sources"] };
  function n(x) { return Number(x || 0).toLocaleString(TX("nl-NL", "fr-BE")); }
  function pct(k) { return G && G.lim[k] ? Math.min(100, Math.round(100 * (G.use[k] || 0) / G.lim[k])) : 0; }
  function resetTx() { return G ? hm(G.reset) : "01:00"; }
  function adm() { return !!(window.PERM && PERM.adm); }
  function recentErr() { return G ? (G.err || []).filter(function (e) { return G.now - e.t < 15 * 6e4; }) : []; }
  function state() { // [klasse, titel, onder]
    if (FAIL) return ["r", TX("Worker niet bereikbaar", "Worker injoignable"), TX("Geen live data. Probeer het zo opnieuw.", "Pas de données en direct. Réessaie dans un instant.")];
    if (!G) return ["n", TX("Worker: status laden…", "Worker : chargement du statut…"), ""];
    var op = ["l", "w", "d", "r"].filter(function (k) { return pct(k) >= 100; });
    if (op.length) { var k = op[0]; return ["r", TX("Daglimiet " + LBL[k][0].toLowerCase() + " op (Cloudflare KV)", "Limite du jour atteinte : " + LBL[k][1].toLowerCase() + " (Cloudflare KV)"), TX("Wat KV nodig heeft kan mislukken tot " + resetTx() + " · inloggen met pincode werkt wel", "Ce qui utilise KV peut échouer jusqu’à " + resetTx() + " · la connexion par code PIN fonctionne")]; }
    var e = recentErr(); if (e.length) return ["r", TX("Opslag gaf fouten", "Erreurs de stockage"), TX(e.length + "× in het laatste kwartier, laatste om " + hm(e[0].t) + " (" + e[0].op + " " + e[0].k + ")", e.length + "× ce dernier quart d’heure, dernière à " + hm(e[0].t) + " (" + e[0].op + " " + e[0].k + ")")];
    var hi = ["l", "w", "d", "r"].filter(function (k) { return pct(k) >= 75; });
    if (hi.length) { var h = hi[0]; return ["w", TX(LBL[h][0] + ": " + n(G.use[h]) + " van " + n(G.lim[h]) + " vandaag", LBL[h][1] + " : " + n(G.use[h]) + " sur " + n(G.lim[h]) + " aujourd’hui"), TX("Nog " + n(G.lim[h] - G.use[h]) + " over · nieuwe dag om " + resetTx(), "Encore " + n(G.lim[h] - G.use[h]) + " · nouveau jour à " + resetTx())]; }
    var bad = Object.keys(G.src || {}).filter(function (k) { var s = G.src[k]; return s && !s.ok && G.now - s.t < 10 * 6e4; });
    if (bad.length) return ["w", TX("Bron hapert: ", "Source en difficulté : ") + bad.map(function (k) { return TX((SRC[k] || [k])[0], (SRC[k] || [k, k])[1]); }).join(", "), TX("Laatste fout om ", "Dernière erreur à ") + hm(G.src[bad[0]].t) + (G.src[bad[0]].why ? " · " + G.src[bad[0]].why : "")];
    if (!G.tick || G.now - G.tick > 5 * 6e4) return ["w", TX("Minuutklok staat stil", "L’horloge ne tourne plus"), G.tick ? TX("Laatst om ", "Dernière fois à ") + hm(G.tick) : TX("Nog niet gezien sinds de laatste update", "Pas encore vue depuis la mise à jour")];
    var top = Math.max(pct("r"), pct("w"), pct("l"), pct("d"));
    return ["ok", TX("Worker: alles werkt", "Worker : tout fonctionne"), TX("Opslag " + top + "% van de daglimiet · minuutklok " + hm(G.tick) + " · bijgewerkt " + hm(G.now), "Stockage " + top + " % de la limite du jour · horloge " + hm(G.tick) + " · mis à jour " + hm(G.now))];
  }
  function bar() {
    var E = $("wkb"); if (!E) return; if (!adm()) { E.hidden = true; return; }
    var s = state(); E.hidden = false;
    E.innerHTML = '<div class="wkb ' + s[0] + '" role="status"><span class="dot" aria-hidden="true"></span><span><b>' + esc(s[1]) + '</b>' + (s[2] ? '<small>' + esc(s[2]) + '</small>' : '') + '</span><button type="button" data-act="std">' + esc(TX("Details", "Détails")) + '</button></div>';
  }
  function load(full) {
    if (!adm() || BUSY) return Promise.resolve(); BUSY = true; var t0 = Date.now();
    return api("hsgezond", { full: !!full }).then(function (j) { BUSY = false; MS = Date.now() - t0; if (!j || !j.ok) throw 0; G = j; FAIL = false; bar(); if (window.dzToday) dzToday(); if ($("std") && $("std").open) win(); })
      .catch(function () { BUSY = false; FAIL = true; bar(); if ($("std") && $("std").open) win(); });
  }
  /* ---------- B: venster ---------- */
  function shell() {
    if ($("std")) return;
    var st = document.createElement("style");
    st.textContent = "#std{width:min(760px,96vw)!important}#std .stbd{overflow:auto;padding:16px 20px 24px;display:grid;gap:16px;min-height:0}" +
      "#std h4{margin:0 0 8px;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--dm)}#std .mg{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}" +
      "#std .mt{display:grid;gap:4px;border:1px solid var(--ln);border-radius:12px;background:var(--p);padding:10px 12px}#std .mt .t{display:flex;justify-content:space-between;gap:10px;font-size:14px}#std .mt .t span{font:700 12.5px 'IBM Plex Mono',monospace}" +
      "#std .tr{height:8px;border-radius:999px;background:rgba(255,255,255,.07);overflow:hidden}#std .tr i{display:block;height:100%;border-radius:999px}#std .mt small,#std .nt{color:var(--dm);font-size:12px;margin:0}" +
      "#std .rows{display:grid;gap:8px}#std .rw{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:10px;align-items:center;border:1px solid var(--ln);border-radius:12px;background:var(--p);padding:9px 12px}" +
      "#std .rw i{width:10px;height:10px;border-radius:50%;justify-self:center}#std i.g{background:#1fd38a}#std i.y{background:#ffb020}#std i.r{background:#ff4136}#std i.n{background:#5c6c94}" +
      "#std .rw b{font-size:14px}#std .rw small{display:block;color:var(--dm);font-size:12.5px}#std .rw .v{font:700 12.5px 'IBM Plex Mono',monospace;color:var(--dm)}" +
      "#std .er{border:1px solid rgba(255,65,54,.45);background:rgba(255,65,54,.08);border-radius:12px;padding:9px 12px;font-size:13.5px}#std .er b{color:#ff8a80}#std .er span{display:block;color:var(--dm);font:600 12px 'IBM Plex Mono',monospace}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "std"; d.className = "abx"; d.setAttribute("aria-labelledby", "stdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="stdt">' + T("Systeemstatus", "État du système") + '</h2><p id="stds"></p></div>' +
      '<button type="button" class="ghost" id="stdr">↻ <span class="nl">Vernieuwen</span><span class="fr">Actualiser</span></button><button type="button" class="abclose" id="stdx" aria-label="Sluiten / Fermer">✕</button></header><div class="stbd" id="stm" aria-live="polite"></div>';
    document.body.appendChild(d);
    $("stdx").onclick = function () { d.close(); };
    $("stdr").onclick = function () { load(true); };
  }
  function row(cls, b, sm, v) { return '<div class="rw"><i class="' + cls + '"></i><span><b>' + esc(b) + '</b>' + (sm ? '<small>' + esc(sm) + '</small>' : '') + '</span><span class="v">' + esc(v) + '</span></div>'; }
  function win() {
    var M = $("stm"); if (!M) return;
    $("stds").textContent = "Worker hs-trein" + (G && G.ver ? " · " + TX("versie ", "version ") + G.ver : "") + (G ? " · " + new Date(G.now).toLocaleString(TX("nl-NL", "fr-BE"), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
    if (FAIL && !G) { M.innerHTML = '<p class="abnote bad">' + esc(TX("Geen live data: de Worker antwoordt niet.", "Pas de données en direct : le Worker ne répond pas.")) + '</p>'; return; }
    if (!G) { M.innerHTML = '<p class="abnote">' + esc(TX("Laden…", "Chargement…")) + '</p>'; return; }
    var h = '<section><h4>' + esc(TX("Daglimieten (gratis plan, nieuwe dag om " + resetTx() + ")", "Limites du jour (offre gratuite, nouveau jour à " + resetTx() + ")")) + '</h4><div class="mg">' + ["r", "w", "l", "d"].map(function (k) {
      var p = pct(k), c = p >= 100 ? "#ff4136" : p >= 75 ? "#ff8a1f" : p >= 50 ? "#ffb020" : "#1fd38a";
      return '<div class="mt"><div class="t">' + esc(TX(LBL[k][0], LBL[k][1])) + '<span>' + n(G.use[k]) + ' / ' + n(G.lim[k]) + '</span></div><div class="tr"><i style="width:' + Math.max(p, p ? 2 : 0) + '%;background:' + c + '"></i></div><small>' + esc(TX(LBL[k][2], LBL[k][3])) + '</small></div>'; }).join("") + '</div>' +
      '<p class="nt" style="margin-top:8px">' + esc(TX("Geteld door de Worker zelf (Cloudflare geeft dit niet live door). Bij 25, 50, 75 en 100% krijg je een bericht op Discord.", "Compté par le Worker lui-même (Cloudflare ne le transmet pas en direct). À 25, 50, 75 et 100 % tu reçois un message sur Discord.")) + '</p></section>';
    var nt = G.net;
    h += '<section><h4>' + esc(TX("Onderdelen", "Composants")) + '</h4><div class="rows">' +
      row(FAIL ? "r" : "g", "Worker", FAIL ? TX("antwoordt niet", "ne répond pas") : TX("antwoordt in " + MS + " ms", "répond en " + MS + " ms"), FAIL ? "offline" : "online") +
      row(G.kern ? "g" : "r", TX("HsKern (planning, sessies, register)", "HsKern (planification, sessions, registre)"), "Durable Object", G.kern ? "ok" : TX("fout", "erreur")) +
      (function (bk) { var oud = !bk || G.now - bk.t > 26 * 36e5;
        return row(!bk ? "n" : bk.fout || oud ? "y" : "g", TX("Reservekopie naar KV", "Copie de secours vers KV"), bk ? TX("laatst " + new Date(bk.t).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" }) + " om " + hm(bk.t) + " · " + bk.n + (bk.n === 1 ? " onderdeel" : " onderdelen") + (bk.fout ? " · " + bk.fout + " mislukt" : ""), "dernière " + new Date(bk.t).toLocaleDateString("fr-BE", { weekday: "short", day: "numeric", month: "short" }) + " à " + hm(bk.t) + " · " + bk.n + " élément(s)" + (bk.fout ? " · " + bk.fout + " échec(s)" : "")) : TX("elke nacht om 03:00; register en logins meteen", "chaque nuit à 03:00 ; registre et connexions immédiatement"), bk ? hm(bk.t) : "–"); })(G.bk) +
      row(G.tick && G.now - G.tick <= 5 * 6e4 ? "g" : "y", TX("Minuutklok", "Horloge (chaque minute)"), TX("herinneringen en terugval; wissel om 00:01", "rappels et repli ; changement d’horaire à 00:01"), G.tick ? hm(G.tick) : "–") +
      (nt ? row(nt.fout || nt.leeg ? "r" : "g", "HS-net", nt.leeg ? TX("geen HS-net opgeslagen", "aucun réseau enregistré") : nt.fout ? TX("kon niet gelezen worden", "illisible") : TX(nt.st + " stations · " + nt.ln + " lijnen", nt.st + " gares · " + nt.ln + " lignes") + (nt.nx ? TX(" · nieuwe dienstregeling " + nt.nx, " · nouvel horaire " + nt.nx) : ""), nt.fout ? TX("fout", "erreur") : nt.leeg ? "–" : "ok") : '') + '</div></section>';
    var ks = Object.keys(SRC).filter(function (k) { return G.src[k]; });
    h += '<section><h4>' + esc(TX("Bronnen", "Sources")) + '</h4><div class="rows">' + (ks.length ? ks.map(function (k) { var s = G.src[k];
      return row(s.ok ? "g" : "r", TX(SRC[k][0], SRC[k][1]), TX("laatste antwoord ", "dernière réponse ") + hm(s.t) + " · " + s.ms + " ms" + (s.why ? " · " + s.why : ""), s.ok ? "ok" : TX("fout", "erreur")); }).join("") : '<p class="nt">' + esc(TX("Nog geen verzoeken sinds de laatste update.", "Pas encore de requêtes depuis la mise à jour.")) + '</p>') + '</div></section>';
    var E = G.err || [];
    h += '<section><h4>' + esc(TX("Fouten (laatste 24 uur)", "Erreurs (dernières 24 h)")) + '</h4>' + (E.length ? '<div class="rows">' + E.slice(0, 12).map(function (e) {
      return '<div class="er"><b>' + hm(e.t) + ' · ' + esc(e.op + " " + e.k) + '</b> ' + esc(e.m) + (e.q ? '<span>' + esc(e.q) + '</span>' : '') + '</div>'; }).join("") + (E.length > 12 ? '<p class="nt">+ ' + (E.length - 12) + '</p>' : '') + '</div>' : '<p class="nt">✓ ' + esc(TX("Geen fouten.", "Aucune erreur.")) + '</p>') + '</section>';
    M.innerHTML = h;
  }
  function open() { if (!adm()) return; shell(); var d = $("std"); if (!d.open) d.showModal(); win(); load(true); }
  document.addEventListener("click", function (e) { var b = e.target.closest('#dash [data-act="std"]'); if (b) { e.preventDefault(); e.stopPropagation(); open(); } }, true);
  window.HSStatus = { warn: function () { var s = state(); return s[0] === "w" || s[0] === "r" ? s : null; }, open: open, load: load, bar: bar };
})();
