/* HS-app op de telefoon (scherm tot 760 px): eigen kop met schakelaar Reizen / Personeel, onderbalk met vijf knoppen,
   paneel "Meer" en de Start-schermen van beide kanten. Op de computer verandert er niets (alles hangt aan @media in start.css).
   Personeel: zelfde toegang als HS-Diensten (code of passkey); de dienst komt uit HS In dienst (localStorage "hsdienst"). */
(function () {
  "use strict";
  var MQ = matchMedia("(max-width:760px)"), KANT = "klant", ARM = 0, PT = 0;
  try { KANT = localStorage.getItem("hs_app_kant") === "pers" ? "pers" : "klant"; } catch (e) {}
  var F = function () { return !!(L.fr && !L.nl); };
  var W = function (nl, fr) { return F() ? fr : nl; };
  var p2 = function (n) { return String(n).padStart(2, "0"); };
  var hhmm = function (t) { var d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()); };
  var dur = function (ms) { var m = Math.max(0, Math.round(ms / 6e4)); return Math.floor(m / 60) + ":" + p2(m % 60); };
  var ico = {
    home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    plan: '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M8.2 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.8"/>',
    vertrek: '<rect x="5" y="3.5" width="14" height="13" rx="3"/><path d="M5 11h14M9 16.5 7 20M15 16.5l2 3.5"/>',
    mijn: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.8 16c.6-1.4 1.6-2 2.7-2s2.1.6 2.7 2M14 10h4M14 13.5h3"/>',
    meer: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
    dienst: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="4" rx="1.5"/><rect x="13" y="10" width="7" height="10" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/>',
    storing: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".7"/>',
    scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16"/>',
    net: '<circle cx="6" cy="7" r="2"/><circle cx="18" cy="7" r="2"/><circle cx="12" cy="17" r="2"/><path d="M8 7h8M7 9l4 6.3M17 9l-4 6.3"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    pass: '<path d="M12 11v3M7.5 9a5 5 0 0 1 9 3c0 2-.4 4-1.2 5.6M6 13c0 1.6.3 3 .9 4.3M9.5 12a2.5 2.5 0 0 1 5 0c0 2.2-.5 4.2-1.4 6"/>',
    tk: '<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/>',
    abo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 10h6M7 14h4"/><circle cx="16.5" cy="12" r="1.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', pauze: '<path d="M9 6v12M15 6v12"/>', go: '<path d="M8 5l8 7-8 7"/>'
  };
  var LAB = { storing: ["Storing", "Perturbation"], werkzaamheden: ["Werkzaamheden", "Travaux"], staking: ["Staking", "Grève"], stationssluiting: ["Stationssluiting", "Fermeture de gare"], informatie: ["Informatie", "Information"], nacht: ["Nachtonderbreking", "Interruption de nuit"] };
  var lab = function (t) { var x = LAB[t] || ["Storing", "Perturbation"]; return F() ? x[1] : x[0]; };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ico[k] + "</svg>"; };
  var NAV = {
    klant: [["home", "home", "Start", "Accueil"], ["plan", "plan", "Plannen", "Itinéraire"], ["vertrek", "vertrek", "Vertrek", "Départs"], ["@hs_abonnement.html", "mijn", "Mijn HS", "Mon CFH"], ["meer", "meer", "Meer", "Plus"]],
    pers: [["pers", "dienst", "Dienst", "Service"], ["@hs_diensten.html?na=beheer", "storing", "Storing", "Perturb."], ["@hs_qr_ticketing_styled.html#controle", "scan", "Scan", "Scanner"], ["@hs_net.html", "net", "HS Net", "Réseau"], ["meer", "meer", "Meer", "Plus"]]
  };
  var MEER = {
    klant: [["@hs_nieuws.html", "🗞️", "Nieuws", "Actualités"], ["storingen", "⚠️", "Storingen", "Perturbations"], ["grens", "🌐", "Grens", "Frontière"], ["lijnkaart", "🗺️", "Lijnkaart", "Carte"], ["live", "📡", "Live", "En direct"], ["materieel", "🚄", "Materieel", "Matériel"], ["kaartjes", "🎫", "Kaartjes", "Billets"], ["@hs_abonnement.html", "🪪", "Mijn HS", "Mon CFH"], ["instellingen", "⚙️", "Instellingen", "Réglages"], ["#taal", "🌍", "Taal: NL · FR · DE", "Langue : NL · FR · DE"]],
    pers: [["@hs_diensten.html?na=abonnementen", "🪪", "Abonnementen", "Abonnements"], ["@hs_qr_ticketing_styled.html", "🎫", "Kaartje maken", "Créer un billet"], ["@hs_in_dienst.html", "🕘", "HS In dienst", "CFH En service"], ["@hs_reisinformatie.html", "🚉", "Reisinformatie", "Infos voyageurs"], ["@hs_vertrekstaat.html", "🪧", "Vertrekstaat", "Affiche"], ["@hs_spoorboekje.html", "📖", "Spoorboekje", "Indicateur"], ["@hs_lijnkaart.html", "🗺️", "Lijnkaart", "Carte"], ["@hs_diensten.html", "🧰", "Alle diensten", "Tous les services"], ["#uit", "🔒", "Uitloggen", "Déconnexion"]]
  };

  /* ---------- opbouw ---------- */
  var main = document.querySelector(".main");
  var hd = document.createElement("div"); hd.id = "aph"; hd.className = "aph";
  hd.innerHTML = '<i class="aps a"></i><i class="aps b"></i><i class="aps c"></i><div class="aprow"><span class="aplg"><img src="images/hs-logo.png" alt="HS"></span><b class="aptt" id="aptt"></b>' +
    '<button type="button" class="apdot" id="apdot"></button><span class="aplng notr" role="group" aria-label="Taal / Langue / Sprache"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button><button type="button" data-l="de">DE</button></span></div>' +
    '<div class="apsw" role="tablist" aria-label="Reizen of personeel"><button type="button" role="tab" data-k="klant"></button><button type="button" role="tab" data-k="pers"></button><i class="apknob"></i></div>' +
    '<div class="aphi" id="aphi"></div>';
  main.insertBefore(hd, main.firstChild);
  var nav = document.createElement("nav"); nav.id = "apn"; nav.className = "apn"; nav.setAttribute("aria-label", "HS-app");
  document.body.appendChild(nav);
  var sh = document.createElement("div"); sh.id = "apm"; sh.className = "apm"; sh.hidden = true;
  sh.innerHTML = '<div class="apmb" id="apmb"></div><div class="apms" role="dialog" aria-modal="true" aria-labelledby="apmt"><i class="apgrip"></i><b id="apmt"></b><div class="apmg" id="apmg"></div></div>';
  document.body.appendChild(sh);
  var pers = document.createElement("section"); pers.className = "panel"; pers.id = "p-pers";
  var home = $("p-home"); home.parentNode.insertBefore(pers, home.nextSibling);
  /* klant-Start: kaart met je abonnement uit Mijn HS (alleen op de telefoon zichtbaar) */
  var ab = document.createElement("a"); ab.id = "apab"; ab.className = "card apab"; ab.href = "hs_abonnement.html"; ab.hidden = true;
  var bento = home.querySelector(".bento"); bento.insertBefore(ab, bento.children[1] || null);

  /* ---------- tekenen ---------- */
  function draw() {
    var on = MQ.matches; document.body.classList.toggle("appm", on); document.body.classList.toggle("appp", on && KANT === "pers");
    if (!on) return;
    var fr = F(), cur = (location.hash || "#home").slice(1);
    /* alleen het merk: de schakelaar eronder zegt al Reizen of Personeel (met drie taalknoppen is de kop anders te vol) */
    $("aptt").textContent = HS.isDE && HS.isDE() ? "HE" : W("HS", "CFH");
    hd.querySelectorAll(".aplng [data-l]").forEach(function (b) { b.setAttribute("aria-pressed", (HS.langCode ? HS.langCode() : L.fr && !L.nl ? "fr" : "nl") === b.dataset.l); });
    hd.querySelectorAll(".apsw [data-k]").forEach(function (b) { b.textContent = b.dataset.k === "pers" ? W("Personeel", "Personnel") : W("Reizen", "Voyager"); b.setAttribute("aria-selected", b.dataset.k === KANT); });
    hd.querySelector(".apsw").classList.toggle("r", KANT === "pers");
    var st = ST[cfg.type] || ST.operationeel, act = cfg.type !== "operationeel";
    var dot = $("apdot"); dot.style.setProperty("--c", st.c); dot.classList.toggle("on", act);
    dot.innerHTML = '<i></i><span>' + esc(act ? (cfg.ond ? W("Treindienst onderbroken", "Service interrompu") : lab(cfg.type)) : W("Alles rijdt", "Tout circule")) + "</span>";
    $("aphi").innerHTML = KANT === "pers" ? persHi() : esc(groet());
    nav.innerHTML = NAV[KANT].map(function (x) {
      var on2 = x[0] === cur || (x[0] === "pers" && cur === "pers") || (x[0] === "meer" && !sh.hidden);
      return '<button type="button" data-ap="' + x[0] + '"' + (on2 ? ' aria-current="page"' : "") + ">" + svg(x[1]) + (x[0] === "pers" ? '<span class="notr">' + esc(fr ? x[3] : HS.isDE && HS.isDE() ? "Dienst" : x[2]) : "<span>" + esc(fr ? x[3] : x[2])) + "</span></button>";
    }).join("");
    if (KANT === "klant") abDraw(); else persDraw();
  }
  function groet() { var h = new Date().getHours(); return h < 6 ? W("Goedenacht.", "Bonne nuit.") : h < 12 ? W("Goedemorgen.", "Bonjour.") : h < 18 ? W("Goedemiddag.", "Bon après-midi.") : W("Goedenavond.", "Bonsoir."); }

  /* Mijn abonnement-kaart op klant-Start */
  function abDraw() {
    var A = null; try { A = JSON.parse(localStorage.getItem("hs_abo2") || "null"); } catch (e) {}
    var a = A && A[0], sel = ""; try { sel = JSON.parse(localStorage.getItem("hs_mijn_sel") || '""'); } catch (e) {}
    if (A && A.length) a = A.filter(function (x) { return x.nr === sel; })[0] || A[0];
    if (!a || !a.pass) { ab.hidden = true; return; }
    var p = a.pass, z = window.HSABO ? HSABO.geldig(p, Date.now()) : null, u = z ? HSABO.uitleg(z, p.kl) : ["", ""];
    ab.hidden = false; ab.className = "card apab " + (a.los || (z && !z.ok) ? "bad" : z ? z.w : "");
    ab.innerHTML = svg("mijn") + '<span><b>' + esc(W("Mijn abonnement", "Mon abonnement")) + '</b><small>' + esc(a.los ? W("Niet meer gekoppeld", "Plus lié") : F() ? u[1] : u[0]) + "</small></span>" + svg("go");
  }

  /* ---------- personeel ---------- */
  function tokOk() { var t = ""; try { t = sessionStorage.getItem("hs_tok") || ""; if (!t) { var k = JSON.parse(localStorage.getItem("hs_tok_keep") || "null"); if (k && k.u > Date.now()) t = k.t; } } catch (e) {} return t; }
  var UNL = null; /* null = nog niet gecontroleerd */
  function check() {
    var t = tokOk(); if (!t) { UNL = false; return Promise.resolve(); }
    return fetch(TRAIN_API + "?check=1", { method: "POST", body: JSON.stringify({ token: t }), cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { UNL = !!j.ok; if (!UNL) { try { sessionStorage.removeItem("hs_tok"); localStorage.removeItem("hs_tok_keep"); } catch (e) {} } }).catch(function () { UNL = !!t; });
  }
  /* dienst: gedeelde opslag met HS In dienst (hs-dienst.js); altijd vers lezen, opslaan met versienummer */
  function dienst() { if (window.HSDienst) return HSDienst.read(); try { var x = JSON.parse(localStorage.getItem("hsdienst") || "null"); return x || { S: { on: false, log: [] } }; } catch (e) { return { S: { on: false, log: [] } }; } }
  function dienstSave(x) { if (window.HSDienst) { HSDienst.write(x); HSDienst.mine(); return; } try { localStorage.setItem("hsdienst", JSON.stringify(x)); } catch (e) {} }
  function persHi() {
    if (UNL === false) return esc(W("Log in om de personeelskant te openen.", "Connectez-vous pour ouvrir l’espace personnel."));
    var S = dienst().S; if (!S.on) return esc(W("Niet in dienst", "Pas en service"));
    var n = S.log.filter(function (e) { return !e.pz; }).length, pt = (S.pt || 0) + (S.p ? Date.now() - S.p : 0);
    return esc(W("In dienst sinds ", "En service depuis ") + hhmm(S.t)) + '<small>' + esc(n + " " + W(n === 1 ? "overstap" : "overstappen", n === 1 ? "changement" : "changements") + " · " + W("pauze ", "pause ") + dur(pt)) + (S.p ? ' · <em>' + esc(W("nu in pauze", "en pause")) + "</em>" : "") + "</small>";
  }
  function persDraw() {
    if ((location.hash || "").slice(1) !== "pers") return;
    var fr = F();
    if (UNL === null) { pers.innerHTML = '<p class="apnote">' + esc(W("Toegang controleren…", "Vérification de l’accès…")) + "</p>"; return; }
    if (!UNL) {
      pers.innerHTML = '<div class="aplock"><i class="aplk">' + svg("lock") + '</i><h2>' + esc(W("HS-Personeel", "Personnel CFH")) + '</h2><p>' + esc(W("Alleen voor medewerkers van de HS. Log in met je personeelsnummer en pincode, of met je passkey.", "Réservé au personnel CFH. Connecte-toi avec ton matricule et ton code PIN, ou avec ta clé d’accès.")) + '</p>' +
        '<div id="aplf" class="aplf"><input id="apln" autocomplete="username" autocapitalize="characters" spellcheck="false" maxlength="12" aria-label="' + esc(W("Personeelsnummer", "Matricule")) + '" placeholder="' + esc(W("Personeelsnummer", "Matricule")) + '"><input id="aplc" type="password" inputmode="numeric" autocomplete="current-password" aria-label="' + esc(W("Pincode", "Code PIN")) + '" placeholder="' + esc(W("Pincode", "Code PIN")) + '"><button type="button" class="apbig" id="aplb">' + esc(W("Ontgrendelen", "Déverrouiller")) + '</button>' +
        '<label class="apck"><input type="checkbox" id="aplr" checked> ' + esc(W("30 dagen onthouden op dit toestel", "Mémoriser 30 jours sur cet appareil")) + '</label><p class="aperr" id="aple" role="alert"></p></div>' +
        '<a class="appk" href="hs_diensten.html?na=app">' + svg("pass") + esc(W("Passkey gebruiken", "Utiliser une passkey")) + "</a></div>";
      try { $("apln").value = localStorage.getItem("hs_dz_pid") || ""; } catch (e0) {}
      $("apln").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); $("aplc").focus(); } };
      $("aplc").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); $("aplb").click(); } };
      $("aplb").onclick = function () {
        var c = $("aplc").value.trim(), n = $("apln").value.trim().toUpperCase(), er = $("aple"); if (!c) { er.textContent = W(n ? "Vul je pincode in." : "Vul je personeelsnummer en pincode in.", n ? "Indique ton code PIN." : "Indique ton matricule et ton code PIN."); return; }
        /* zonder personeelsnummer = hoofdcode (beheer) */
        var bd = n ? { pid: n, pin: c, dur: $("aplr").checked ? "m" : "d" } : { code: c, dur: $("aplr").checked ? "m" : "d" };
        er.textContent = W("Controleren…", "Vérification…");
        fetch(TRAIN_API + "?unlock=1", { method: "POST", body: JSON.stringify(bd) }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); }).then(function (x) {
          if (x.j && x.j.ok && x.j.token) { try { sessionStorage.setItem("hs_tok", x.j.token); sessionStorage.setItem("hs_role", x.j.role || "adm"); if (n) localStorage.setItem("hs_dz_pid", n); if ($("aplr").checked) localStorage.setItem("hs_tok_keep", JSON.stringify({ t: x.j.token, u: x.j.exp || Date.now() + 30 * 864e5 })); } catch (e2) {} UNL = true; draw(); return; }
          er.textContent = x.j && x.j.error === "wait" ? W("Te vaak een verkeerde pincode. Probeer het over 15 minuten opnieuw.", "Trop de codes erronés. Réessaie dans 15 minutes.") : x.j && x.j.error === "pid" ? W("Dit personeelsnummer klopt niet.", "Ce matricule n’est pas valable.") : n && x.s === 401 ? W("Personeelsnummer of pincode klopt niet.", "Matricule ou code PIN incorrect.") + (x.j.left ? " " + W("Nog " + x.j.left + " pogingen.", "Encore " + x.j.left + " essais.") : "") : x.j && x.j.error === "slot" ? W("Inloggen met de code staat even op slot. Probeer het later opnieuw.", "La connexion par code est bloquée. Réessayez plus tard.") : x.s === 429 ? W("Te veel pogingen. Wacht even en probeer opnieuw.", "Trop de tentatives. Patientez puis réessayez.") : W("Deze code klopt niet.", "Code incorrect."); $("aplc").value = ""; $("aplc").focus();
        }).catch(function () { er.textContent = W("Geen verbinding.", "Pas de connexion."); });
      };
      return;
    }
    var D = dienst(), S = D.S, st = ST[cfg.type] || ST.operationeel, act = cfg.type !== "operationeel";
    var h = "";
    if (S.on) {
      var n = S.log.filter(function (e) { return !e.pz; }).length, pt = (S.pt || 0) + (S.p ? Date.now() - S.p : 0);
      h += '<div class="card apd"><div class="apdr"><div><small>' + esc(W("Werktijd", "Temps de travail")) + '</small><b>' + dur(Date.now() - S.t - pt) + '</b></div><div><small>' + esc(W("Overstappen", "Changements")) + '</small><b>' + n + '</b></div><div><small>' + esc(W("Pauze", "Pause")) + '</small><b>' + dur(pt) + "</b></div></div>" +
        '<p class="apsub">' + esc(W("Ingestapt in ", "Montée à ") + (S.s0 || "?") + W(" om ", " à ") + hhmm(S.t)) + "</p>" +
        '<div class="apact"><button type="button" class="apbig" id="apov">' + svg("plus") + esc(W("Overstap invoeren", "Saisir un changement")) + '</button><button type="button" class="apsec' + (S.p ? " on" : "") + '" id="appz">' + svg("pauze") + esc(S.p ? W("Pauze beëindigen", "Terminer la pause") : W("Pauze", "Pause")) + "</button></div>" +
        '<div class="apovf" id="apovf" hidden><label>' + esc(W("Overgestapt op (optioneel)", "Nouveau train (facultatif)")) + '<input id="apov1" maxlength="60" placeholder="IC 2314"></label><label>' + esc(W("Uitgestapt in (optioneel)", "Descendu à (facultatif)")) + '<input id="apov2" maxlength="60" placeholder="' + esc(W("Station", "Gare")) + '"></label>' +
        '<div class="apact"><button type="button" class="apbig" id="apovs">' + esc(W("Opslaan", "Enregistrer")) + '</button><button type="button" class="apsec" id="apovx">' + esc(W("Annuleren", "Annuler")) + "</button></div></div>";
      var L3 = S.log.filter(function (e) { return !e.pz; }).slice(-3).reverse();
      if (L3.length) h += '<ul class="aplog">' + L3.map(function (e) { return "<li><b>" + hhmm(e.t) + "</b><span>" + esc(e.s || W("Overstap", "Changement")) + (e.off ? " · " + esc(W("uit in ", "descendu à ") + e.off) : "") + "</span></li>"; }).join("") + "</ul>";
      h += '<a class="aplink" href="hs_in_dienst.html#dsb">' + esc(W("Melden bij de DSB-HS", "Signaler à la SSF-CFH")) + svg("go") + "</a>";
      h += '<a class="aplink" href="hs_in_dienst.html">' + esc(W("Open HS In dienst", "Ouvrir CFH En service")) + svg("go") + "</a></div>";
    } else h += '<div class="card apd off"><b>' + esc(W("Je bent niet in dienst", "Vous n’êtes pas en service")) + '</b><p class="apsub">' + esc(W("Meld je aan in HS In dienst; daarna staat je dienst hier.", "Prenez votre service dans CFH En service ; il apparaîtra ici.")) + '</p><a class="apbig" href="hs_in_dienst.html">' + esc(W("In dienst melden", "Prendre son service")) + "</a></div>";
    h += '<a class="card apst' + (act ? " on" : "") + '" style="--c:' + st.c + '" href="hs_diensten.html?na=beheer"><i></i><span><b>' + esc(act ? (cfg.ond ? W("Treindienst onderbroken", "Service interrompu") : lab(cfg.type)) + (HS.mld(cfg).nu.length > 1 ? W(" en nog ", " et ") + (HS.mld(cfg).nu.length - 1) + W("", " autre(s)") : "") + W(" · live", " · en cours") : W("Geen storing", "Aucune perturbation")) + "</b><small>" + esc(act ? ((fr ? cfg.fr || cfg.nl : cfg.nl) || "") : W("Tik om een melding te maken", "Touchez pour créer un avis")) + "</small></span>" + svg("go") + "</a>";
    h += '<div class="apgrid">' + [["hs_diensten.html?na=beheer", "storing", "Storingen", "Perturbations", "#ff8a80"], ["hs_qr_ticketing_styled.html#controle", "scan", "Controleren", "Contrôler", "#ffc917"], ["hs_diensten.html?na=abonnementen", "abo", "Abonnementen", "Abonnements", "#a9c0ff"], ["hs_qr_ticketing_styled.html", "tk", "Kaartje maken", "Créer un billet", "#5fe5ad"]]
      .map(function (x) { return '<a class="aptile" href="' + x[0] + '" style="--c:' + x[4] + '">' + svg(x[1]) + "<span>" + esc(fr ? x[3] : x[2]) + "</span></a>"; }).join("") + "</div>";
    pers.innerHTML = h;
    if ($("apov")) {
      $("apov").onclick = function () { $("apovf").hidden = false; this.hidden = true; $("apov1").focus(); };
      $("apovx").onclick = function () { draw(); };
      ["apov1", "apov2"].forEach(function (k) { $(k).onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); $("apovs").click(); } }; });
      $("apovs").onclick = function () {
        var x = dienst(); if (!x.S.on) return draw();
        var o = { t: Date.now(), s: $("apov1").value.trim() }, off = $("apov2").value.trim(); if (off) o.off = off;
        x.S.log.push(o); dienstSave(x); draw(); if (window.toastSt) try { toastSt(W("Overstap opgeslagen", "Changement enregistré")); } catch (e2) {}
      };
      $("appz").onclick = function () { var x = dienst(), S2 = x.S; if (!S2.on) return; if (S2.p) { var d = Date.now() - S2.p; S2.pt = (S2.pt || 0) + d; S2.log.push({ t: S2.p, pz: d }); S2.p = 0; } else S2.p = Date.now(); dienstSave(x); draw(); };
    }
  }

  /* ---------- Meer-paneel ---------- */
  function meer(open) {
    sh.hidden = !open; document.body.classList.toggle("apmo", open);
    if (!open) return draw();
    var fr = F(); $("apmt").textContent = W("Meer", "Plus");
    $("apmg").innerHTML = MEER[KANT].map(function (x) { return '<button type="button" data-ap="' + x[0] + '"><i>' + x[1] + "</i><span>" + esc(fr ? x[3] : x[2]) + "</span></button>"; }).join("");
    draw(); var f = $("apmg").querySelector("button"); if (f) f.focus();
  }
  $("apmb").onclick = function () { meer(false); };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sh.hidden) meer(false); });

  /* ---------- navigeren ---------- */
  function goApp(k) {
    if (k === "meer") return meer(sh.hidden);
    meer(false);
    if (k.charAt(0) === "@") { location.href = k.slice(1); return; }
    if (k === "#taal") { var c0 = HS.langCode ? HS.langCode() : "nl"; if (HS.setLang) HS.setLang(c0 === "nl" ? "fr" : c0 === "fr" ? "de" : "nl"); return; } /* volgende taal: NL → FR → DE */
    if (k === "#uit") { try { sessionStorage.removeItem("hs_tok"); localStorage.removeItem("hs_tok_keep"); } catch (e) {} UNL = false; go("pers"); return; }
    go(k);
  }
  nav.addEventListener("click", function (e) { var b = e.target.closest("[data-ap]"); if (b) goApp(b.dataset.ap); });
  $("apmg").addEventListener("click", function (e) { var b = e.target.closest("[data-ap]"); if (b) goApp(b.dataset.ap); });
  hd.querySelector(".apsw").addEventListener("click", function (e) {
    var b = e.target.closest("[data-k]"); if (!b || b.dataset.k === KANT) return;
    KANT = b.dataset.k; try { localStorage.setItem("hs_app_kant", KANT); } catch (x) {}
    go(KANT === "pers" ? "pers" : "home");
  });
  /* altijd één taal; Duits loopt via de vertaallaag van hs.js (herlaadt de pagina) */
  hd.querySelectorAll(".aplng [data-l]").forEach(function (b) { b.onclick = function () { var c = b.dataset.l, cur = HS.langCode ? HS.langCode() : "nl"; if (c === cur) return; if (HS.setLang) HS.setLang(c); else tog(c); }; });
  $("apdot").onclick = function () { if (KANT === "pers") location.href = "hs_diensten.html?na=beheer"; else go("storingen"); };

  /* go() en de taal aanvullen: na elke wissel de app opnieuw tekenen */
  var go0 = window.go;
  window.go = go = function (id) {
    if (MQ.matches && id === "pers") {
      document.querySelectorAll(".panel").forEach(function (p) { p.classList.toggle("on", p.id === "p-pers"); });
      try { history.replaceState(null, "", "#pers"); } catch (e) {}
      scrollTo(0, 0); if (UNL === null) check().then(draw); draw(); return;
    }
    if (id === "pers") id = "home";
    go0(id);
    /* klant-tab gekozen terwijl Personeel aan stond (via Meer of een link): kant volgt mee */
    if (MQ.matches && KANT === "pers") { KANT = "klant"; try { localStorage.setItem("hs_app_kant", KANT); } catch (e) {} }
    draw();
  };
  var apply0 = window.apply;
  if (apply0) window.apply = apply = function () { apply0.apply(this, arguments); draw(); };
  /* scherm breder dan telefoon: de personeelspagina bestaat daar niet, dus naar Start (geen lege pagina);
     weer smal met Personeel gekozen: terug naar de personeelspagina */
  var onMQ = function () {
    if (!MQ.matches) { if (location.hash === "#pers" || pers.classList.contains("on")) go0("home"); }
    else if (KANT === "pers" && (location.hash === "" || location.hash === "#home")) { go("pers"); return; }
    draw();
  };
  MQ.addEventListener ? MQ.addEventListener("change", onMQ) : MQ.addListener(onMQ);
  window.addEventListener("storage", function (e) { if (e.key === "hs_abo2") draw(); });
  if (window.HSDienst) HSDienst.onChange(function () { draw(); }); else window.addEventListener("storage", function (e) { if (e.key === "hsdienst") draw(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) draw(); });
  clearInterval(PT); PT = setInterval(function () { if (!document.hidden && MQ.matches) { if (KANT === "pers") { $("aphi").innerHTML = persHi(); if (!$("apovf") || $("apovf").hidden) persDraw(); } } }, 30000);

  /* start: op de telefoon met Personeel als laatste keuze meteen naar de dienst */
  check().then(function () { if (MQ.matches && KANT === "pers" && (location.hash === "" || location.hash === "#home" || location.hash === "#pers")) go("pers"); else draw(); });
  if (MQ.matches && location.hash === "#pers") go("pers");
  else if (!MQ.matches && location.hash === "#pers") go0("home"); /* link of bladwijzer naar #pers op een groot scherm */
  draw();
  window.HSApp = { draw: draw };
})();
