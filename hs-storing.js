/* HS-Diensten – Storingsbeheer (vroeger het storingsvenster op de startpagina).
   Zet de HS-status in de Worker (KV): borden, reisplanner, lijnkaart, DMI en de startpagina volgen vanzelf.
   Nodig op de pagina: hs.js (T, esc), $, L, TX, TOK, unl en TRAIN_API. HS Net (hs-net.js) wordt pas geladen als het venster opent. */
(function () {
  "use strict";
  var NETV = "hs-net.js?v=20270101b";
  var ST = {
    operationeel: { c: "#1fd38a", i: "✓", l: "Operationeel", lf: "Opérationnel" },
    storing: { c: "#ff4136", i: "⚠", l: "Storing", lf: "Perturbation" },
    werkzaamheden: { c: "#f5941f", i: "🚧", l: "Werkzaamheden", lf: "Travaux" },
    staking: { c: "#b980ff", i: "✊", l: "Staking", lf: "Grève" },
    informatie: { c: "#4d7cff", i: "ℹ", l: "Informatie", lf: "Information" },
    nacht: { c: "#5b7cff", i: "🌙", l: "Nachtonderbreking", lf: "Interruption de nuit" },
    stationssluiting: { c: "#ff8a3d", i: "🔒", l: "Stationssluiting", lf: "Fermeture de gare" }
  };
  var TYPES = ["operationeel", "storing", "werkzaamheden", "staking", "stationssluiting", "informatie"];
  /* redenen per soort, met NL- en FR-tekst; de melding wordt hieruit in beide talen samengesteld */
  var RSN = {
    storing: [["sein", "een seinstoring", "une panne de signalisation"], ["wissel", "een wisselstoring", "une panne d’aiguillage"], ["bovenl", "een storing aan de bovenleiding", "une panne de caténaire"], ["trein", "een defecte trein", "un train en panne"], ["aanr", "een aanrijding", "une collision"], ["pers", "een persoon op het spoor", "une personne sur la voie"], ["koper", "koperdiefstal", "un vol de câbles"], ["weer", "de weersomstandigheden", "les conditions météorologiques"], ["brand", "een brand bij het spoor", "un incendie près de la voie"], ["pol", "politie-inzet", "une intervention de police"], ["brug", "een defecte brug", "un pont en panne"], ["stroom", "een stroomstoring", "une panne de courant"]],
    werkzaamheden: [["spoor", "werkzaamheden aan het spoor", "des travaux sur la voie"], ["bovenl", "werkzaamheden aan de bovenleiding", "des travaux sur la caténaire"], ["wissel", "vernieuwing van wissels", "le renouvellement d’aiguillages"], ["station", "werkzaamheden aan het station", "des travaux en gare"], ["brug", "werkzaamheden aan een brug", "des travaux sur un pont"], ["hsl", "onderhoud aan de hogesnelheidslijn", "l’entretien de la ligne à grande vitesse"], ["sein", "vernieuwing van de seinen (HCTS)", "le renouvellement de la signalisation (HCTS)"]],
    stationssluiting: [["werk", "werkzaamheden aan het station", "des travaux en gare"], ["brand", "een brandmelding", "une alarme incendie"], ["stroom", "een stroomstoring in het station", "une panne de courant en gare"], ["drukte", "grote drukte bij een evenement", "une forte affluence lors d’un événement"], ["pol", "een politie-inzet", "une intervention de police"], ["weer", "het weer", "les conditions météo"],
      ["bom", "een bommelding", "une alerte à la bombe"], ["pakket", "een verdacht pakket", "un colis suspect"], ["gas", "een gaslek", "une fuite de gaz"], ["rook", "rookontwikkeling in het station", "un dégagement de fumée en gare"],
      ["water", "wateroverlast", "une inondation"], ["sneeuw", "sneeuw en ijzel", "la neige et le verglas"], ["storm", "stormschade", "des dégâts dus à la tempête"], ["gebouw", "schade aan het stationsgebouw", "des dégâts au bâtiment de la gare"],
      ["perron", "werkzaamheden aan de perrons", "des travaux sur les quais"], ["evac", "een ontruiming", "une évacuation"], ["ongeval", "onderzoek na een ongeval", "une enquête après un accident"],
      ["demo", "een demonstratie", "une manifestation"], ["bezoek", "een officieel bezoek", "une visite officielle"], ["staking", "een staking van het stationspersoneel", "une grève du personnel de gare"],
      ["poort", "een storing aan de toegangspoortjes", "une panne des portiques d’accès"], ["calam", "een calamiteit in de omgeving", "un incident grave à proximité"]],
    staking: [["pers", "een staking van het treinpersoneel", "une grève du personnel de bord"], ["mach", "een staking van machinisten", "une grève des conducteurs"], ["alg", "een algemene staking", "une grève générale"], ["onderh", "een staking bij het onderhoud", "une grève du personnel d’entretien"]]
  };
  var cur = { type: "operationeel", nl: "", fr: "" }; /* status zoals hij nu in de Worker staat */
  var BV = null, KAN = false; /* versie van de geladen melding; zonder geladen stand nooit publiceren */
  var sel = "operationeel", DHS = { dis: [], ln: [], hsl: [] }, NETOK = false, PT = 0, ARM = {};

  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : nl; }
  function both(a, b) { return L.nl && L.fr ? a + " / " + b : L.nl ? a : b; }
  function p2(n) { return String(n).padStart(2, "0"); }
  function hm(t) { var d = new Date(t); return p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  function loc(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + "T" + p2(d.getHours()) + ":" + p2(d.getMinutes()); }
  /* uur, met de dag erbij als het niet vandaag is */
  function dm(t) { var d = new Date(t); return (d.toDateString() === new Date().toDateString() ? "" : d.toLocaleDateString(F() ? "fr-BE" : "nl-NL", { weekday: "short", day: "numeric", month: "short" }) + " ") + hm(t); }
  function N() { return window.HS && HS.net; }

  /* ---------- venster ---------- */
  function shell() {
    if ($("sb")) return;
    var d = document.createElement("dialog");
    d.id = "sb"; d.className = "sbx"; d.setAttribute("aria-labelledby", "sbtt");
    d.innerHTML =
      '<header class="sbh"><div class="sblg">' + HS.logo(26) + '</div><div class="sbhd"><h2 id="sbtt">' + T("Storingsbeheer", "Gestion des perturbations") + '</h2>' +
      '<p>' + T("Borden, reisplanner, lijnkaart en DMI volgen vanzelf.", "Écrans, planificateur, carte et DMI suivent automatiquement.") + '</p></div>' +
      '<div class="sbnow" id="sbnow"></div><div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div><button type="button" class="sbclose" id="sbx0" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="sbm"><div class="sbf" id="sbf">' +
      '<section class="sbs"><h3><b>1</b>' + T("Wat is er aan de hand?", "Que se passe-t-il ?") + '</h3><div class="sbt" id="sbt" role="radiogroup"></div></section>' +
      '<div id="sbw"></div></div>' +
      '<aside class="sbp"><h3 class="sbph">' + T("Zo zien reizigers het", "Ce que voient les voyageurs") + '</h3>' +
      '<div class="sbb" id="sbb"><div class="sbbh"><i id="sbbi"></i><span id="sbbl"></span><button type="button" class="sbre" id="sbre" title="' + both("Tekst opnieuw maken", "Refaire le texte") + '">↻ ' + T("Opnieuw maken", "Refaire") + '</button></div>' +
      '<label class="sbtx"><span>NL</span><textarea id="sbmn" rows="4" placeholder="Bericht in het Nederlands"></textarea></label>' +
      '<label class="sbtx sbfrx"><span>FR</span><textarea id="sbmf" rows="4" placeholder="Message en français"></textarea></label><label class="sbtx sbdex"><span>DE</span><textarea id="sbmd" rows="4" placeholder="Nachricht auf Deutsch (Süd-Hoggynesien, Meine HE)"></textarea></label></div>' +
      '<p class="sbhint" id="sbhint"></p><div class="sbi" id="sbi"></div></aside></div>' +
      '<footer class="sbft"><div class="sbq" id="sbq"></div><p class="sbe" id="sbe" role="status"></p>' +
      '<div class="sbgo"><button type="button" class="sbg" id="sbx">' + T("Annuleren", "Annuler") + '</button><button type="button" class="sbpub" id="sbok"></button></div></footer>';
    document.body.appendChild(d);
    $("sbx").onclick = $("sbx0").onclick = function () { d.close(); };
    d.addEventListener("close", function () { clearInterval(PT); ARM = {}; });
    $("sbt").onclick = function (e) { var b = e.target.closest("button[data-k]"); if (!b) return; keep(); if (sel !== b.dataset.k) DHS.man = false; sel = b.dataset.k; types(); draw(); gen(); };
    $("sbt").onkeydown = function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return; e.preventDefault();
      var i = TYPES.indexOf(sel) + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1); i = (i + TYPES.length) % TYPES.length;
      keep(); sel = TYPES[i]; DHS.man = false; types(); draw(); gen(); var b = $("sbt").querySelector('[data-k="' + sel + '"]'); if (b) b.focus();
    };
    ["sbmn", "sbmf", "sbmd"].forEach(function (k) { $(k).addEventListener("input", function () { DHS.man = true; grow(); }); });
    $("sbre").onclick = function () { keep(); gen(true); };
    $("sbok").onclick = publish;
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); }; });
  }

  function types() {
    $("sbt").innerHTML = TYPES.map(function (k) {
      var s = ST[k], on = k === sel;
      return '<button type="button" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-k="' + k + '" style="--c:' + s.c + '"><span class="sbti">' + s.i + '</span><span class="sbtn">' + T(s.l, s.lf) + '</span></button>';
    }).join("");
    var s = ST[sel], b = $("sbb");
    b.style.setProperty("--c", s.c); $("sbbi").textContent = s.i; $("sbbl").innerHTML = T(s.l, s.lf);
    $("sbok").innerHTML = sel === "operationeel" ? T("Meteen alles normaal", "Retour immédiat à la normale") : T("Publiceren", "Publier");
    var auto = sel !== "operationeel" && sel !== "informatie";
    $("sbre").hidden = !auto;
    $("sbhint").innerHTML = auto ? T("De tekst schrijft zichzelf terwijl je kiest. Pas je hem aan, dan blijft jouw tekst staan tot je op ↻ tikt.", "Le texte s’écrit pendant vos choix. Si vous le modifiez, il est conservé jusqu’à ↻.")
      : sel === "informatie" ? T("Schrijf het bericht zelf, in beide talen.", "Rédigez le message vous-même, dans les deux langues.")
      : T("Leeg laten = de standaardtekst ‘geen actuele storingen’.", "Laisser vide = texte standard « aucune perturbation ».");
  }

  /* de status die nu live staat, met de snelle knoppen */
  function now() {
    var s = cur.ond ? { c: "#5b7cff", i: "⛔", l: "Treindienst onderbroken", lf: "Service interrompu" } : ST[cur.type] || ST.operationeel, op = cur.type === "operationeel", later = !op && cur.type !== "nacht" && +cur.from > Date.now(), u = cur.until && cur.until > Date.now() ? cur.until : 0;
    $("sbnow").style.setProperty("--c", s.c);
    $("sbnow").innerHTML = '<span class="sbdot"></span><span><small>' + (KAN ? later ? T("Gepland vanaf ", "Prévu dès ") + dm(cur.from) : T("Nu live", "En ligne") : T("Stand onbekend", "État inconnu")) + '</small><b>' + (cur.rec ? T("Herstel", "Reprise") + " · " : "") + T(s.l, s.lf) + '</b>' + (cur.rec && cur.norm ? '<small>' + T("normaal rond ", "normal vers ") + hm(cur.norm) + '</small>' : u ? '<small>' + T("tot ", "jusqu’à ") + dm(u) + '</small>' : '') + '</span>';
    var q = "";
    if (!op && cur.auto) q += '<span class="sbsub">' + T("Deze onderbreking komt uit HS Net (Planning) en stop je daar.", "Cette interruption vient du réseau CFH (Planification) et s’arrête là-bas.") + '</span>';
    else if (!op) q += (cur.rec || cur.type === "nacht" || cur.type === "informatie" || cur.type === "stationssluiting" ? "" : '<button type="button" id="sbrs" title="' + both("De Worker bouwt de storing af: vertraging neemt af", "Le Worker résorbe la perturbation") + '">✓ ' + T("Opgelost", "Résolu") + '</button>') +
      '<button type="button" id="sbr0">' + (cur.type === "stationssluiting" ? later ? T("Sluiting annuleren", "Annuler la fermeture") : T("Station weer open", "Rouvrir la gare") : T("Meteen normaal", "Retour immédiat")) + '</button>';
    q += '<button type="button" id="sbnb">🌙 ' + T("Nachtonderbreking", "Interruption de nuit") + '</button>';
    $("sbq").innerHTML = q;
    if ($("sbrs")) $("sbrs").onclick = function () { save({ type: "operationeel", nl: "", fr: "" }, W("Opgelost: de storing wordt afgebouwd.", "Résolu : la perturbation se résorbe.")); };
    if ($("sbr0")) $("sbr0").onclick = function () { if (!arm(this, "r0")) return; save({ type: "operationeel", nl: "", fr: "", now: 1 }, W("Alles staat meteen weer op normaal.", "Tout est revenu à la normale.")); };
    $("sbnb").onclick = function () { if (!arm(this, "nb")) return; try { night(); } catch (x) { msg(W("Nachtonderbreking mislukt: ", "Échec de l’interruption de nuit : ") + esc(x.message || x), 1); } };
  }
  /* tweemaal tikken voor acties die meteen live gaan (geen confirm(): die werkt niet overal) */
  function arm(b, k) {
    if (ARM[k] && Date.now() - ARM[k] < 5000) { ARM[k] = 0; return true; }
    ARM[k] = Date.now(); var o = b.innerHTML; b.classList.add("arm"); b.innerHTML = T("Tik nogmaals", "Touchez encore");
    setTimeout(function () { if (b.isConnected) { b.classList.remove("arm"); b.innerHTML = o; } ARM[k] = 0; }, 5000); return false;
  }
  function msg(h, bad) { var e = $("sbe"); e.className = "sbe" + (bad ? " bad" : ""); e.innerHTML = h || ""; }

  /* ---------- openen ---------- */
  function open() {
    if (!unl) return;
    shell(); msg("");
    var d = $("sb"); relang(); if (!d.open) d.showModal();
    $("sbw").innerHTML = '<p class="sbnote">' + T("Status en HS Net laden…", "Chargement du statut et du réseau…") + '</p>';
    fetch(TRAIN_API + "?hsstatus=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok || !j.status) throw 0; cur = j.status; BV = j.bv != null ? j.bv : null; KAN = true; })
      .catch(function () { KAN = false; cur = { type: "operationeel", nl: "", fr: "" }; msg(W("De huidige stand kon niet worden geladen. Publiceren kan pas als dat lukt.", "L’état actuel n’a pas pu être chargé. Publication impossible pour l’instant.") + ' <button type="button" class="sbq1" id="sbher">' + W("Opnieuw laden", "Recharger") + '</button>', 1); $("sbher").onclick = open; }).then(function () {
        busy(false); $("sbok").disabled = !KAN; fill(); now(); types();
        return net().then(function () { NETOK = true; }).catch(function () { NETOK = false; });
      }).then(function () { eigenTx(); draw(); if (!DHS.man) gen(); grow(); clearInterval(PT); PT = setInterval(function () { if (d.open && !document.hidden) prev(); }, 10000); });
  }
  function net() {
    return new Promise(function (ok, bad) {
      if (N()) return ok();
      var s = document.createElement("script"); s.src = NETV; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
    }).then(function () { return HS.net.load(true); });
  }
  /* formulier vullen vanuit de huidige status (een nachtonderbreking bewerk je niet; dan begin je met operationeel) */
  function fill() {
    var c = cur; if (c.rec) c = { type: "operationeel", nl: "", fr: "" }; /* tijdens het herstel begin je met een schoon formulier */
    sel = ST[c.type] && c.type !== "nacht" ? c.type : "operationeel";
    var u = c.until && c.until > Date.now() ? new Date(c.until) : null;
    DHS = { w: "", hsl: (c.hsl || []).slice(), dis: (c.dis || []).map(function (d) { return { a: d.a, b: d.b }; }), ln: (c.ln || []).slice(), r: c.r || "", mo: c.mode || "", dl: c.dl || 0, vr: !!c.vr, ats: (Array.isArray(c.ats) && c.ats.length ? c.ats : c.at ? [c.at] : []).slice(), u: u ? loc(u) : "", man: !!(c.nl || c.fr || c.de) && c.type !== "nacht",
      pl: !!(c.from && c.from > Date.now()), f: c.from && c.from > Date.now() ? loc(new Date(c.from)) : "", pbs: Object.assign({}, c.pb || {}), pbon: !c.nopb };
    $("sbmn").value = c.type === "nacht" ? "" : c.nl || ""; $("sbmf").value = c.type === "nacht" ? "" : c.fr || ""; $("sbmd").value = c.type === "nacht" ? "" : c.de || "";
  }

  /* is de live tekst gewoon de automatische tekst? Dan schrijft hij zichzelf weer mee, ook bij een nieuwe eindtijd */
  function eigenTx() {
    if (!DHS.man) return; if (!DHS.w) DHS.w = DHS.ats.length ? "st" : DHS.hsl.length ? "hsl" : DHS.dis.length ? "tr" : DHS.ln.length ? "ln" : "tr";
    var x = null; try { x = text(); } catch (e) {} var n = function (v) { return String(v || "").replace(/\s+/g, " ").trim().slice(0, 590); };
    if (x && n(x.nl) === n(cur.nl) && n(x.fr) === n(cur.fr)) DHS.man = false;
  }

  /* ---------- formulier ---------- */
  function stLabel(id) { var s = N() && N().st(id); return s ? N().name(s, F()) + (s.c ? " · " + s.c : "") : ""; }
  function stFind(v) {
    v = String(v || "").trim().toLowerCase(); if (!v) return "";
    var S = N().get().st, nm = function (s) { return [s.n, s.nf].filter(Boolean).map(function (x) { return x.toLowerCase(); }); };
    var m = S.filter(function (s) { return stLabel(s.id).toLowerCase() === v || (s.c && s.c.toLowerCase() === v) || nm(s).indexOf(v) >= 0; });
    if (m.length) return m[0].id;
    var code = v.match(/·\s*([a-z0-9]+)$/); if (code) { m = S.filter(function (s) { return s.c && s.c.toLowerCase() === code[1]; }); if (m.length) return m[0].id; }
    m = S.filter(function (s) { return nm(s).some(function (x) { return x.indexOf(v) === 0; }); });
    return m.length === 1 ? m[0].id : "";
  }
  function stIn(val, attrs) {
    return '<input class="sbin" list="sbdl" autocomplete="off" spellcheck="false" value="' + esc(stLabel(val)) + '" placeholder="' + esc(W("Station of code…", "Gare ou code…")) + '" ' + attrs + '>';
  }
  function step(n, nl, fr, body, wide) { return '<section class="sbs' + (wide ? " wide" : "") + '"><h3><b>' + n + '</b>' + T(nl, fr) + '</h3>' + body + '</section>'; }
  function note(h) { return '<p class="sbnote">' + h + '</p>'; }
  function seg(id, opts, val) {
    return '<div class="sbseg" id="' + id + '" role="radiogroup">' + opts.map(function (o) { return '<button type="button" role="radio" data-v="' + o[0] + '" aria-checked="' + (val === o[0]) + '">' + (o[2] ? '<i>' + o[2] + '</i>' : '') + o[1] + '</button>'; }).join("") + '</div>';
  }

  function draw() {
    var E = $("sbw"), fr = F(), n = 2, h = "";
    if (sel === "operationeel") {
      E.innerHTML = step(2, "Alles normaal", "Tout est normal", note(T("Alle HS-treinen rijden volgens de dienstregeling. Publiceren haalt de huidige melding meteen weg. Voor een rustige afbouw gebruik je liever <b>Opgelost</b> onderaan.", "Tous les trains CFH circulent selon l’horaire. Publier retire aussitôt le message actuel. Pour un retour progressif, utilisez plutôt <b>Résolu</b> en bas.")));
      prev(); return;
    }
    if (sel === "informatie") {
      E.innerHTML = step(2, "Tot wanneer tonen?", "Afficher jusqu’à quand ?", dur(), true) +
        note(T("Alleen een bericht voor reizigers, bijvoorbeeld drukte door een evenement of een aangepaste dienst op feestdagen. Treinen rijden gewoon.", "Seulement un message aux voyageurs, p. ex. affluence ou service adapté. Les trains circulent normalement."));
      durWire(); prev(); return;
    }
    if (!NETOK || !N().get().st.length) {
      E.innerHTML = step(2, "Bericht", "Message", note(T("HS Net is niet bereikbaar. Je kunt alleen de tekst opslaan; treinen rijden dan in de systemen gewoon door.", "Réseau CFH indisponible : seul le texte peut être enregistré.")));
      prev(); return;
    }
    var NN = N(), S = NN.get().st.slice().sort(function (a, b) { return NN.name(a, fr).localeCompare(NN.name(b, fr)); });
    if (sel === "stationssluiting") { drawSl(NN, S, fr); return; }
    if (!DHS.w) DHS.w = DHS.ats.length ? "st" : (DHS.hsl || []).length ? "hsl" : DHS.dis.length ? "tr" : DHS.ln.length ? "ln" : "tr";
    /* 2. waar */
    var w = seg("sbwh", [["tr", W("Tussen stations", "Entre des gares"), "↔"], ["st", W("Op station(s)", "En gare(s)"), "◉"], ["ln", W("Treinseries", "Lignes"), "≡"], ["hsl", W("HSL", "LGV"), "⚡"]], DHS.w);
    if (DHS.w === "tr") {
      if (!DHS.dis.length && sel !== "staking") DHS.dis.push({ a: "", b: "" });
      w += '<div class="sbpairs">' + DHS.dis.map(function (d, i) {
        return '<div class="sbpair">' + stIn(d.a, 'data-i="' + i + '" data-k="a" aria-label="' + both("Van station", "De la gare") + '"') +
          '<button type="button" class="sbsw" data-sw="' + i + '" title="' + both("Omdraaien", "Inverser") + '">⇄</button>' +
          stIn(d.b, 'data-i="' + i + '" data-k="b" aria-label="' + both("Tot station", "À la gare") + '"') +
          '<button type="button" class="sbrm" data-rm="' + i + '" aria-label="' + both("Weg", "Supprimer") + '">✕</button></div>';
      }).join("") + '</div><button type="button" class="sbadd" id="sbadd">＋ ' + (DHS.dis.length ? T("Nog een stuk", "Un autre tronçon") : T("Stuk kiezen", "Choisir un tronçon")) + '</button>';
      if (!DHS.dis.length && sel === "staking") w += note(T("Geen stuk = alle (gekozen) treinseries staken.", "Aucun tronçon = toutes les lignes (choisies) sont en grève."));
    } else if (DHS.w === "st") {
      if (!DHS.ats.length) DHS.ats.push("");
      w += '<div class="sbpairs">' + DHS.ats.map(function (id, i) {
        return '<div class="sbpair one">' + stIn(id, 'data-ai="' + i + '" aria-label="' + both("Station " + (i + 1), "Gare " + (i + 1)) + '"') +
          (DHS.ats.length > 1 ? '<button type="button" class="sbrm" data-ar="' + i + '" aria-label="' + both("Weg", "Supprimer") + '">✕</button>' : '') + '</div>';
      }).join("") + '</div><button type="button" class="sbadd" id="sbadda">＋ ' + T("Nog een station", "Une autre gare") + '</button>';
    } else if (DHS.w === "hsl") {
      var HG = NN.hslGroups();
      w += HG.length ? '<div class="sbchips">' + HG.map(function (g) {
        var on = (DHS.hsl || []).indexOf(g.n) >= 0;
        return '<label class="sbchip hsl' + (on ? " on" : "") + '"><input type="checkbox" data-hs="' + esc(g.n) + '"' + (on ? " checked" : "") + '><b>' + esc(NN.hslName(g.n, fr)) + '</b><small>' + esc((fr ? "LGV " : "HSL ") + g.n) + '</small></label>';
      }).join("") + '</div>' : note(T("Er is nog geen HSL in het net.", "Il n’y a pas encore de LGV dans le réseau."));
    }
    h += step(n++, "Waar?", "Où ?", w, true);
    /* 3. gevolg en reden */
    var RR = RSN[sel] || []; if (DHS.r && !RR.some(function (x) { return x[0] === DHS.r; })) DHS.r = "";
    var g = "";
    if (RR.length) g += '<label class="sbfl"><span>' + T("Reden", "Raison") + '</span><select id="sbr"><option value="">' + W("— geen reden noemen —", "— sans raison —") + '</option>' + RR.map(function (x) { return '<option value="' + x[0] + '"' + (DHS.r === x[0] ? " selected" : "") + '>' + esc(fr ? x[2] : x[1]) + '</option>'; }).join("") + '</select></label>';
    var MO = DHS.w === "st" ? [["", W("Omleiden of inkorten", "Déviés ou limités")], ["ux", W("Treinuitval", "Trains supprimés")], ["ds", W("Doorrijden zonder stop", "Passage sans arrêt")]].concat(sel === "staking" ? [] : [["vt", W("Vertraging", "Retard")]])
      : sel === "staking" ? null : [["", W("Uitval, vervangende bussen", "Suppression, bus")], ["vt", W("Vertraging", "Retard")]];
    if (MO) {
      if (!MO.some(function (x) { return x[0] === DHS.mo; })) DHS.mo = "";
      g += '<div class="sbfl wide"><span>' + T("Gevolg voor de treinen", "Conséquence pour les trains") + '</span>' + seg("sbmo", MO, DHS.mo) + '</div>';
      if (DHS.mo === "vt") g += '<div class="sbfl wide sbdl"><span>' + T("Hoeveel vertraging?", "Combien de retard ?") + '</span><div class="sbrow"><input id="sbdlm" type="number" min="1" max="180" inputmode="numeric" value="' + (DHS.dl || 10) + '"><span>min</span>' +
        [5, 10, 15, 30].map(function (m) { return '<button type="button" class="sbq1' + (+DHS.dl === m ? " on" : "") + '" data-dl="' + m + '">' + m + '</button>'; }).join("") +
        '<label class="sbck"><input type="checkbox" id="sbvr"' + (DHS.vr ? " checked" : "") + '> ' + T("wisselend (tot 1,5×)", "variable (jusqu’à 1,5×)") + '</label></div></div>';
    } else DHS.mo = "";
    var ex = consequence();
    if (ex) g += note(ex);
    if (g) h += step(n++, "Gevolg", "Conséquence", g, true);
    /* 4. treinseries */
    var LN = NN.get().ln;
    h += step(n++, DHS.w === "ln" ? "Welke treinseries?" : "Alleen bepaalde treinseries?", DHS.w === "ln" ? "Quelles lignes ?" : "Seulement certaines lignes ?",
      (DHS.w === "ln" ? "" : note(T("Niets gekozen = alle treinseries op dit stuk.", "Rien de choisi = toutes les lignes sur ce tronçon."))) +
      '<div class="sbchips lns' + (DHS.ln.length ? " any" : "") + '" id="sbln">' + LN.map(function (l) {
        var on = DHS.ln.indexOf(l.id) >= 0;
        return '<label class="sbchip' + (on ? " on" : "") + '"><input type="checkbox" value="' + esc(l.id) + '"' + (on ? " checked" : "") + '><span class="hlb" style="background:' + esc(l.col || "#4d7cff") + '">' + esc(({ SPR: "S" }[l.cat] || NN.catTx(l.cat, fr)) + (l.nr || "")) + '</span></label>';
      }).join("") + '</div>' + (DHS.ln.length ? '<button type="button" class="sbclr" id="sbln0">' + T("Keuze wissen", "Effacer") + '</button>' : ''), true);
    /* 5. duur */
    h += step(n++, "Tot wanneer?", "Jusqu’à quand ?", dur(), true);
    E.innerHTML = h + '<datalist id="sbdl">' + S.map(function (s) { return '<option value="' + esc(stLabel(s.id)) + '"></option>'; }).join("") + '</datalist>';
    wire(); durWire(); prev();
  }
  /* ---------- stationssluiting: hele station dicht, meteen of vooruit gepland, pendelbus naar het dichtstbijzijnde open HS-station ---------- */
  function slCand(NN, id) {
    var X = NN.st(id); if (!X) return []; var on = {}, shut = {}; atsOk().forEach(function (a) { shut[a] = 1; });
    NN.get().ln.forEach(function (l) { if (!l.bus) (l.stops || []).forEach(function (x) { on[x.s] = 1; }); });
    return Object.keys(on).filter(function (k) { var Y = NN.st(k); return Y && !Y.wp && !shut[k]; })
      .map(function (k) { var Y = NN.st(k); return { id: k, d: Math.hypot(X.x - Y.x, X.y - Y.y) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 6);
  }
  function drawSl(NN, S, fr) {
    var E = $("sbw"), n = 2, h = "", A = atsOk(); DHS.w = "st"; DHS.mo = "ds"; DHS.dis = []; DHS.hsl = []; DHS.ln = []; DHS.pbs = DHS.pbs || {}; if (DHS.pbon == null) DHS.pbon = true;
    if (!DHS.ats.length) DHS.ats.push("");
    h += step(n++, "Welk station gaat dicht?", "Quelle gare ferme ?", '<div class="sbpairs">' + DHS.ats.map(function (id, i) {
      return '<div class="sbpair one">' + stIn(id, 'data-ai="' + i + '" aria-label="' + both("Station " + (i + 1), "Gare " + (i + 1)) + '"') +
        (DHS.ats.length > 1 ? '<button type="button" class="sbrm" data-ar="' + i + '" aria-label="' + both("Weg", "Supprimer") + '">✕</button>' : '') + '</div>';
    }).join("") + '</div><button type="button" class="sbadd" id="sbadda">＋ ' + T("Nog een station", "Une autre gare") + '</button>' +
      note(T("Het hele station is dicht. Treinen rijden op de gewone tijden door zonder te stoppen; er vallen geen treinen uit.", "Toute la gare est fermée. Les trains passent aux heures habituelles sans s’arrêter ; aucun train n’est supprimé.")), true);
    var pl = DHS.pl ? "pl" : "nu";
    h += step(n++, "Wanneer?", "Quand ?", seg("sbpl", [["nu", W("Meteen", "Immédiatement"), "⚡"], ["pl", W("Vooruit plannen", "Planifier"), "📅"]], pl) +
      (DHS.pl ? '<div class="sbfl wide"><span>' + T("Dicht vanaf", "Fermée à partir de") + '</span><div class="sbrow"><input type="datetime-local" id="sbfrom" value="' + esc(DHS.f || "") + '" aria-label="' + both("Begintijd", "Heure de début") + '"></div></div>' +
        '<div class="sbfl wide"><span>' + T("Weer open op", "Réouverture") + '</span>' + dur() + '</div>' : dur()), true);
    var RR = RSN.stationssluiting; if (DHS.r && !RR.some(function (x) { return x[0] === DHS.r; })) DHS.r = "";
    h += step(n++, "Reden", "Raison", '<label class="sbfl"><span>' + T("Reden", "Raison") + '</span><select id="sbr"><option value="">' + W("— geen reden noemen —", "— sans raison —") + '</option>' + RR.map(function (x) { return '<option value="' + x[0] + '"' + (DHS.r === x[0] ? " selected" : "") + '>' + esc(fr ? x[2] : x[1]) + '</option>'; }).join("") + '</select></label>', true);
    var pb = '<label class="sbck sbpbon"><input type="checkbox" id="sbpbon"' + (DHS.pbon ? " checked" : "") + '> ' + T("Pendelbus inzetten", "Mettre en place une navette") + '</label>';
    if (DHS.pbon) {
      pb += A.length ? A.map(function (id) {
        var C = slCand(NN, id); if (!C.length) return note(T("Geen open HS-station gevonden voor ", "Aucune gare CFH ouverte trouvée pour ") + esc(NN.name(NN.st(id), fr)) + ".");
        var cur0 = DHS.pbs[id] && C.some(function (c) { return c.id === DHS.pbs[id]; }) ? DHS.pbs[id] : C[0].id; DHS.pbs[id] = cur0;
        return '<label class="sbfl wide sbpb"><span>' + esc(NN.name(NN.st(id), fr)) + ' ⇄</span><select data-pb="' + esc(id) + '">' + C.map(function (c, k) {
          return '<option value="' + esc(c.id) + '"' + (c.id === cur0 ? " selected" : "") + '>' + esc(NN.name(NN.st(c.id), fr)) + (k ? "" : W(" (dichtstbij)", " (la plus proche)")) + '</option>'; }).join("") + '</select></label>';
      }).join("") + note(T("De pendelbus rijdt net zo vaak als de treinen: bij elke trein die normaal in het gesloten station stopt, rijdt een bus die op die trein aansluit.", "La navette circule aussi souvent que les trains : pour chaque train qui s’arrêterait normalement dans la gare fermée, un bus assure la correspondance."))
        : note(T("Kies eerst een station.", "Choisissez d’abord une gare."));
    } else pb += note(T("Geen pendelbus: reizigers moeten zelf naar een ander station.", "Pas de navette : les voyageurs se rendent eux-mêmes dans une autre gare."));
    h += step(n++, "Pendelbus", "Navette", pb, true);
    E.innerHTML = h + '<datalist id="sbdl">' + S.map(function (s) { return '<option value="' + esc(stLabel(s.id)) + '"></option>'; }).join("") + '</datalist>';
    wire(); durWire();
    E.querySelectorAll("#sbpl [data-v]").forEach(function (b) { b.onclick = function () { keep(); DHS.pl = b.dataset.v === "pl"; if (DHS.pl && !DHS.f) { var d = new Date(Date.now() + 864e5); d.setHours(6, 0, 0, 0); DHS.f = loc(d); } draw(); gen(); }; });
    if ($("sbfrom")) $("sbfrom").onchange = function () { DHS.f = this.value; gen(); };
    $("sbpbon").onchange = function () { keep(); DHS.pbon = this.checked; draw(); gen(); };
    E.querySelectorAll("[data-pb]").forEach(function (x) { x.onchange = function () { DHS.pbs[x.dataset.pb] = x.value; gen(); }; });
    prev();
  }
  /* uitleg bij het gekozen gevolg (kort, één taal per span) */
  function consequence() {
    var sk = sel === "staking";
    if (DHS.w === "st" && atsOk().length) {
      if (DHS.mo === "ds") return T("Treinen rijden op de gewone tijden door zonder hier te stoppen." + (sk ? "" : " Er rijden bussen van en naar het station."), "Les trains passent aux heures habituelles sans s’arrêter ici." + (sk ? "" : " Des bus desservent la gare."));
      if (DHS.mo === "ux") return T("Geen treinen door dit station: treinen keren op de halte ervoor en erna." + (sk ? "" : " Alleen dat stuk rijdt een bus."), "Aucun train ne traverse cette gare : demi-tour aux arrêts voisins." + (sk ? "" : " Seul ce tronçon est desservi par bus."));
      if (DHS.mo === "vt") return T("Treinen die hier stoppen of langskomen, rijden vanaf dit station later. Geen uitval.", "Les trains qui s’arrêtent ou passent ici circulent en retard. Aucune suppression.");
      return T("Treinen rijden om als dat kan, anders keren ze op de halte ervoor en begint er een trein bij de volgende halte." + (sk ? " Geen bussen." : " Er rijden bussen."), "Les trains sont déviés si possible, sinon ils font demi-tour à l’arrêt précédent et un train repart du suivant." + (sk ? " Pas de bus." : " Des bus circulent."));
    }
    if (DHS.w === "hsl") return T("Alleen de HSL-sporen gaan dicht. Treinen rijden om over het gewone spoor (hoogstens 30 min extra), anders nemen bussen het over.", "Seules les voies LGV ferment. Les trains sont déviés par la ligne classique (30 min de plus au maximum), sinon des bus prennent le relais.");
    if (sk) return T("Bij een staking rijden er geen vervangende bussen.", "En cas de grève, pas de bus de remplacement.");
    return "";
  }
  function dur() {
    var q = [[30, "over 30 min", "dans 30 min"], [60, "over 1 uur", "dans 1 h"], [120, "over 2 uur", "dans 2 h"], [240, "over 4 uur", "dans 4 h"]];
    return '<div class="sbrow sbdur"><input type="datetime-local" id="sbu" value="' + esc(DHS.u || "") + '" aria-label="' + both("Eindtijd", "Heure de fin") + '">' +
      q.map(function (x) { return '<button type="button" class="sbq1" data-du="' + x[0] + '">' + T(x[1], x[2]) + '</button>'; }).join("") +
      '<button type="button" class="sbq1' + (DHS.u ? "" : " on") + '" id="sbu0">' + T("Onbekend", "Inconnu") + '</button></div>' +
      '<p class="sbsub" id="sbus">' + durTx() + '</p>';
  }
  function durTx() {
    if (!DHS.u) return sel === "informatie" ? T("Blijft staan tot je hem weghaalt.", "Reste affiché jusqu’à ce que vous le retiriez.") : T("Geen eindtijd: blijft staan tot je op Opgelost tikt.", "Sans fin : reste actif jusqu’à « Résolu ».");
    var u = new Date(DHS.u), td = u.toDateString() === new Date().toDateString(), mins = Math.round((u - Date.now()) / 6e4);
    if (!(mins > 0)) return '<span class="bad">' + T("Deze tijd ligt in het verleden.", "Cette heure est passée.") + '</span>';
    var dd = td ? T("vandaag ", "aujourd’hui ") : T(u.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }) + " ", u.toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" }) + " ");
    var rest = mins < 90 ? mins + " min" : Math.round(mins / 6) / 10 + T(" uur", " h");
    return T("Daarna is alles vanzelf weer normaal: ", "Ensuite, tout redevient normal : ") + dd + hm(u) + " (" + T("over ", "dans ") + rest + ")";
  }
  function durWire() {
    var u = $("sbu"); if (!u) return;
    var set = function (v) { DHS.u = v; u.value = v; $("sbus").innerHTML = durTx(); $("sbu0").classList.toggle("on", !v); gen(); };
    u.onchange = function () { set(this.value); };
    $("sbu0").onclick = function () { set(""); };
    document.querySelectorAll("#sbw [data-du]").forEach(function (b) {
      b.onclick = function () { var d = new Date(Math.ceil((Date.now() + b.dataset.du * 6e4) / 3e5) * 3e5); set(loc(d)); };
    });
  }
  function wire() {
    var E = $("sbw");
    E.querySelectorAll("#sbwh [data-v]").forEach(function (b) {
      b.onclick = function () {
        keep(); var w = b.dataset.v; if (w === DHS.w) return; DHS.w = w;
        if (w !== "st") { DHS.ats = []; if (DHS.mo === "ds" || DHS.mo === "ux") DHS.mo = ""; }
        if (w !== "tr") DHS.dis = []; if (w !== "hsl") DHS.hsl = [];
        if (w === "tr" && !DHS.dis.length) DHS.dis.push({ a: "", b: "" });
        draw(); gen(); var f = E.querySelector(".sbin"); if (f && !f.value) f.focus();
      };
    });
    var mo = $("sbmo"); if (mo) mo.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { keep(); DHS.mo = b.dataset.v; if (DHS.mo === "vt" && !DHS.dl) DHS.dl = 10; draw(); gen(); }; });
    E.querySelectorAll(".sbin").forEach(function (x) {
      var pick = function () {
        var id = stFind(x.value); x.classList.toggle("bad", !!x.value.trim() && !id);
        if (id) x.value = stLabel(id);
        if (x.dataset.ai != null) { var k = +x.dataset.ai; if (id !== DHS.ats[k]) { var had = atsOk().length; DHS.ats[k] = id; if (!had !== !atsOk().length || sel === "stationssluiting") { keep(); draw(); } gen(); } return; }
        var d = DHS.dis[+x.dataset.i]; if (d && d[x.dataset.k] !== id) { d[x.dataset.k] = id; gen(); }
      };
      x.onchange = pick; x.onblur = pick;
      x.oninput = function () { if (stFind(x.value) && x.value === stLabel(stFind(x.value))) pick(); };
      x.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); pick(); } };
    });
    E.querySelectorAll("[data-sw]").forEach(function (b) { b.onclick = function () { keep(); var d = DHS.dis[+b.dataset.sw], t = d.a; d.a = d.b; d.b = t; draw(); gen(); }; });
    E.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { keep(); DHS.dis.splice(+b.dataset.rm, 1); draw(); gen(); }; });
    E.querySelectorAll("[data-ar]").forEach(function (b) { b.onclick = function () { keep(); DHS.ats.splice(+b.dataset.ar, 1); draw(); gen(); }; });
    if ($("sbadda")) $("sbadda").onclick = function () { keep(); DHS.ats.push(""); draw(); var ins = E.querySelectorAll("[data-ai]"); if (ins.length) ins[ins.length - 1].focus(); };
    if ($("sbadd")) $("sbadd").onclick = function () { keep(); var l = DHS.dis[DHS.dis.length - 1]; DHS.dis.push({ a: l && l.b ? l.b : "", b: "" }); draw(); var ins = E.querySelectorAll(".sbpair:last-child .sbin"); var f = ins[ins[0] && ins[0].value ? 1 : 0]; if (f) f.focus(); };
    E.querySelectorAll("[data-hs]").forEach(function (c) {
      c.onchange = function () { c.parentNode.classList.toggle("on", c.checked); var a = DHS.hsl || (DHS.hsl = []), i = a.indexOf(c.dataset.hs); if (c.checked && i < 0) a.push(c.dataset.hs); if (!c.checked && i >= 0) a.splice(i, 1); gen(); };
    });
    E.querySelectorAll("#sbln input").forEach(function (c) {
      c.onchange = function () { c.parentNode.classList.toggle("on", c.checked); DHS.ln = [].map.call(E.querySelectorAll("#sbln input:checked"), function (x) { return x.value; }); $("sbln").classList.toggle("any", DHS.ln.length > 0); var z = $("sbln0"); if (!!z !== DHS.ln.length > 0) { keep(); draw(); } gen(); };
    });
    if ($("sbln0")) $("sbln0").onclick = function () { keep(); DHS.ln = []; draw(); gen(); };
    if ($("sbr")) $("sbr").onchange = function () { DHS.r = this.value; gen(); };
    if ($("sbdlm")) $("sbdlm").onchange = function () { DHS.dl = Math.max(1, Math.min(180, +this.value || 10)); E.querySelectorAll("[data-dl]").forEach(function (b) { b.classList.toggle("on", +b.dataset.dl === DHS.dl); }); gen(); };
    E.querySelectorAll("[data-dl]").forEach(function (b) { b.onclick = function () { DHS.dl = +b.dataset.dl; $("sbdlm").value = DHS.dl; E.querySelectorAll("[data-dl]").forEach(function (x) { x.classList.toggle("on", x === b); }); gen(); }; });
    if ($("sbvr")) $("sbvr").onchange = function () { DHS.vr = this.checked; gen(); };
  }
  /* gekozen stations (uniek, alleen gevonden) */
  function atsOk() { var o = []; (DHS.ats || []).forEach(function (id) { if (id && o.indexOf(id) < 0) o.push(id); }); return o; }
  function lst(a, fr) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + (fr ? " et " : " en ") + a[a.length - 1]; }
  function keep() { var u = $("sbu"); if (u) DHS.u = u.value; }

  /* ---------- lezen en controleren ---------- */
  function read() {
    keep();
    if (sel === "operationeel") return { dis: [], ln: [], until: 0 };
    var until = DHS.u ? new Date(DHS.u).getTime() : 0;
    if (DHS.u && !(until > Date.now())) return { err: W("De eindtijd ligt in het verleden.", "L’heure de fin est passée.") };
    if (until > Date.now() + 90 * 864e5) return { err: W("De eindtijd mag hoogstens 90 dagen vooruit liggen.", "L’heure de fin est limitée à 90 jours.") };
    if (sel === "informatie") return { dis: [], ln: [], until: until };
    if (!NETOK) return { dis: [], ln: [], until: until };
    var bad = document.querySelector("#sbw .sbin.bad");
    if (bad) return { err: W("Een station is niet gevonden. Kies er een uit de lijst.", "Une gare est introuvable. Choisissez-en une dans la liste.") };
    if (DHS.w === "st" && !atsOk().length) return { err: W("Kies een station.", "Choisissez une gare.") };
    if (sel === "stationssluiting") {
      var from = DHS.pl && DHS.f ? new Date(DHS.f).getTime() : 0;
      if (DHS.pl && !(from > Date.now())) return { err: W("Kies een begintijd in de toekomst.", "Choisissez une heure de début future.") };
      if (DHS.pl && !until) return { err: W("Kies wanneer het station weer opengaat.", "Indiquez la réouverture de la gare.") };
      if (from && until <= from) return { err: W("Het station moet na de sluiting weer opengaan.", "La réouverture doit suivre la fermeture.") };
      var P = {}; if (DHS.pbon) atsOk().forEach(function (id) { if (DHS.pbs && DHS.pbs[id]) P[id] = DHS.pbs[id]; });
      return { dis: [], hsl: [], ln: [], until: until, from: from, pb: P, nopb: DHS.pbon ? 0 : 1 };
    }
    if (DHS.w === "ln" && !DHS.ln.length && sel !== "staking") return { err: W("Kies minstens één treinserie.", "Choisissez au moins une ligne.") };
    if (DHS.w === "hsl" && !(DHS.hsl || []).length) return { err: W("Kies een HSL.", "Choisissez une LGV.") };
    if (DHS.w === "tr" && DHS.dis.some(function (d) { return !!d.a !== !!d.b; })) return { err: W("Vul bij elk stuk beide stations in.", "Indiquez les deux gares pour chaque tronçon.") };
    var dis = DHS.w === "tr" ? DHS.dis.filter(function (d) { return d.a && d.b; }) : [];
    if (dis.some(function (d) { return d.a === d.b; })) return { err: W("Een stuk heeft twee verschillende stations nodig.", "Un tronçon nécessite deux gares différentes.") };
    return { dis: dis, hsl: DHS.w === "hsl" ? DHS.hsl || [] : [], ln: DHS.ln, until: until };
  }
  function mode() { if (sel === "stationssluiting") return "ds"; return sel === "operationeel" || sel === "informatie" ? "" : DHS.mo === "vt" && sel === "staking" ? "" : DHS.mo === "vt" ? "vt" : DHS.w === "st" && atsOk().length && (DHS.mo === "ds" || DHS.mo === "ux") ? DHS.mo : ""; }

  /* ---------- automatische tekst (NL en FR) ---------- */
  function text() {
    var t = sel; if (t === "operationeel" || t === "informatie" || !NETOK) return null; var NN = N(), r = (RSN[t] || []).filter(function (x) { return x[0] === DHS.r; })[0];
    var nmS = function (id, fr) { var s = NN.st(id); return s ? NN.name(s, fr) : "?"; };
    var tr = function (fr) { if (DHS.w === "hsl" && (DHS.hsl || []).length) return (fr ? "sur " : "op ") + DHS.hsl.map(function (n) { return NN.hslName(n, fr); }).join(fr ? " et " : " en "); return DHS.dis.filter(function (d) { return d.a && d.b && d.a !== d.b; }).map(function (d) { return (fr ? "entre " : "tussen ") + nmS(d.a, fr) + (fr ? " et " : " en ") + nmS(d.b, fr); }).join(fr ? " et " : " en "); };
    var lns = function (fr) { return DHS.ln.map(function (id) { var l = NN.line(id); return l ? NN.lab(l, fr) : ""; }).filter(Boolean).join(", "); };
    var u = DHS.u ? new Date(DHS.u) : null, ut = function (fr) {
      if (!u) return fr ? " Durée inconnue." : " Duur onbekend."; var dd = u.toDateString() === new Date().toDateString(), h = p2(u.getHours()) + (fr ? "h" : ":") + p2(u.getMinutes());
      return fr ? " Prévu jusqu’à " + (dd ? "" : u.toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long" }) + " ") + h + "." : " Verwacht tot " + (dd ? "" : u.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }) + " ") + h + ".";
    };
    if (t === "stationssluiting") return slText(NN, r, nmS);
    var mk = function (fr) {
      var T0 = tr(fr), L0 = lns(fr), why = "";
      if (r) { if (fr) { var x = r[2]; why = " en raison " + (/^le /.test(x) ? "du " + x.slice(3) : /^l’/.test(x) ? "de " + x : /^les /.test(x) ? "des " + x.slice(4) : /^des /.test(x) ? "de " + x.slice(4) : /^(un|une) /.test(x) ? "d’" + x : "de " + x); } else why = " door " + r[1]; }
      if (DHS.w === "st" && atsOk().length) {
        var S0 = lst(atsOk().map(function (id) { return nmS(id, fr); }), fr), H0 = t === "storing" ? (fr ? "Perturbation à " : "Storing in ") : t === "werkzaamheden" ? (fr ? "Travaux à " : "Werkzaamheden in ") : (fr ? "Grève à " : "Staking in "), B0 = t === "staking" ? (fr ? " Pas de bus de remplacement." : " Er rijden geen vervangende bussen.") : (fr ? " Des bus de remplacement desservent " + S0 + "." : " Er rijden vervangende bussen van en naar " + S0 + ".");
        if (DHS.mo === "vt" && t !== "staking") { var m1 = +DHS.dl || 10, mm1 = DHS.vr ? (fr ? "jusqu’à environ " + Math.round(m1 * 1.5) + " minutes" : "tot ongeveer " + Math.round(m1 * 1.5) + " minuten") : (fr ? "d’environ " + m1 + " minutes" : "van ongeveer " + m1 + " minuten");
          return fr ? H0 + S0 + why + ". Les trains qui s’arrêtent ou passent à " + S0 + " ont un retard " + mm1 + ". Les correspondances peuvent être manquées." + ut(true) : H0 + S0 + why + ". Treinen die in " + S0 + " stoppen of er langskomen, hebben een vertraging " + mm1 + ". Aansluitingen kunnen worden gemist." + ut(false); }
        if (DHS.mo === "ux") return fr ? H0 + S0 + why + ". Les trains qui s’arrêtent ou passent à " + S0 + " sont supprimés." + (t === "staking" ? " Pas de bus de remplacement." : " Des bus de remplacement circulent.") + ut(true) : H0 + S0 + why + ". Treinen die in " + S0 + " stoppen of er langskomen, vallen uit." + (t === "staking" ? " Er rijden geen vervangende bussen." : " Er rijden vervangende bussen.") + ut(false);
        if (DHS.mo === "ds") return fr ? H0 + S0 + why + ". Les trains passent sans s’arrêter à " + S0 + "." + B0 + ut(true) : H0 + S0 + why + ". Treinen rijden door zonder te stoppen in " + S0 + "." + B0 + ut(false);
        return fr ? H0 + S0 + why + ". Les trains ne s’arrêtent pas à " + S0 + " : ils sont déviés ou ne vont pas plus loin que l’arrêt précédent, et certains trains partent de l’arrêt suivant." + B0 + ut(true) : H0 + S0 + why + ". Treinen stoppen niet in " + S0 + ": ze rijden om of rijden niet verder dan de halte ervoor, en sommige treinen beginnen bij de volgende halte." + B0 + ut(false);
      }
      if (DHS.w === "hsl" && (DHS.hsl || []).length && t !== "staking" && DHS.mo !== "vt") {
        var hn = DHS.hsl.map(function (n) { return NN.hslName(n, fr); }).join(fr ? " et " : " en "), hd = t === "storing" ? (fr ? "Perturbation" : "Storing") : (fr ? "Travaux" : "Werkzaamheden");
        return fr ? hd + " : " + hn + " fermée" + why + ". Les trains sont déviés par la ligne classique et ont du retard ; là où ce n’est pas possible, des bus de remplacement circulent." + ut(true) : hd + ": " + hn + " is dicht" + why + ". Treinen rijden om over het gewone spoor en hebben vertraging; waar dat niet kan, rijden vervangende bussen." + ut(false);
      }
      if (t === "staking") return fr ? (L0 ? "Grève : " + L0 + " ne circule" + (DHS.ln.length > 1 ? "nt" : "") + " pas" : "Grève : peu ou pas de trains CFH") + (T0 ? " " + T0 : "") + why + "." + ut(true) + " Pas de bus de remplacement." : (L0 ? "Staking: " + L0 + (DHS.ln.length > 1 ? " rijden niet" : " rijdt niet") : "Staking: weinig of geen HS-treinen") + (T0 ? " " + T0 : "") + why + "." + ut(false) + " Er rijden geen vervangende bussen.";
      var head = t === "storing" ? (fr ? "Perturbation" : "Storing") : (fr ? "Travaux" : "Werkzaamheden");
      if (DHS.mo === "vt") { var m = +DHS.dl || 10, mm = DHS.vr ? (fr ? "jusqu’à environ " + Math.round(m * 1.5) + " minutes" : "tot ongeveer " + Math.round(m * 1.5) + " minuten") : (fr ? "d’environ " + m + " minutes" : "van ongeveer " + m + " minuten");
        return head + (fr ? " : retards " + mm + (L0 ? " pour " + L0 : "") + (T0 ? " " + T0 : "") + why + ". Les correspondances peuvent être manquées." : ": vertraging " + mm + (L0 ? " voor " + L0 : "") + (T0 ? " " + T0 : "") + why + ". Aansluitingen kunnen worden gemist.") + ut(fr); }
      if (!T0) return head + (fr ? " : retards possibles" + (L0 ? " sur " + L0 : "") + why + "." : ": mogelijk vertraging" + (L0 ? " op " + L0 : "") + why + ".") + ut(fr);
      return head + (fr ? " : pas de trains" + (L0 ? " " + L0 : "") + " " + T0 + why + ". Des bus de remplacement circulent." : ": geen treinen" + (L0 ? " (" + L0 + ")" : "") + " " + T0 + why + ". Er rijden vervangende bussen.") + ut(fr);
    };
    /* Duits (Hoch-Hoggynesisch): zelfde gevallen als hierboven */
    var RDE = { sein: "wegen einer Signalstörung", wissel: t === "werkzaamheden" ? "wegen Erneuerung von Weichen" : "wegen einer Weichenstörung", bovenl: t === "werkzaamheden" ? "wegen Arbeiten an der Oberleitung" : "wegen einer Oberleitungsstörung", trein: "wegen eines defekten Zuges", aanr: "wegen eines Unfalls", pers: t === "staking" ? "wegen eines Streiks des Zugpersonals" : "wegen einer Person im Gleis", koper: "wegen Kupferdiebstahls", weer: "wegen der Wetterbedingungen", brand: "wegen eines Brandes am Gleis", pol: "wegen eines Polizeieinsatzes", brug: t === "werkzaamheden" ? "wegen Arbeiten an einer Brücke" : "wegen einer defekten Brücke", stroom: "wegen eines Stromausfalls", spoor: "wegen Arbeiten am Gleis", station: "wegen Arbeiten am Bahnhof", hsl: "wegen Wartung der Schnellfahrstrecke", mach: "wegen eines Streiks der Lokführer", alg: "wegen eines Generalstreiks", onderh: "wegen eines Streiks beim Instandhaltungspersonal" };
    if (t === "werkzaamheden" && DHS.r === "sein") RDE.sein = "wegen Erneuerung der Signale (HCTS)";
    var mkDe = function () {
      var nmD = function (id) { return nmS(id, false); }, lstD = function (a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " und " + a[a.length - 1]; };
      var T0 = DHS.w === "hsl" && (DHS.hsl || []).length ? "auf " + DHS.hsl.map(function (n) { return NN.hslName(n, false); }).join(" und ") : DHS.dis.filter(function (d) { return d.a && d.b && d.a !== d.b; }).map(function (d) { return "zwischen " + nmD(d.a) + " und " + nmD(d.b); }).join(" und ");
      var L0 = DHS.ln.map(function (id) { var l = NN.line(id); return l ? NN.lab(l, true) : ""; }).filter(Boolean).join(", "), why = r && RDE[DHS.r] ? " " + RDE[DHS.r] : "";
      var utD = function () { if (!u) return " Dauer unbekannt."; var dd = u.toDateString() === new Date().toDateString(); return " Voraussichtlich bis " + (dd ? "" : u.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) + " ") + p2(u.getHours()) + ":" + p2(u.getMinutes()) + "."; };
      var noBus = " Es fahren keine Ersatzbusse.", head = t === "storing" ? "Störung" : "Bauarbeiten";
      var mmD = function () { var m = +DHS.dl || 10; return DHS.vr ? "bis etwa " + Math.round(m * 1.5) + " Minuten" : "von etwa " + m + " Minuten"; };
      if (DHS.w === "st" && atsOk().length) {
        var S0 = lstD(atsOk().map(nmD)), H0 = t === "storing" ? "Störung in " : t === "werkzaamheden" ? "Bauarbeiten in " : "Streik in ", B0 = t === "staking" ? noBus : " Ersatzbusse fahren von und nach " + S0 + ".";
        if (DHS.mo === "vt" && t !== "staking") return H0 + S0 + why + ". Züge, die in " + S0 + " halten oder durchfahren, haben eine Verspätung " + mmD() + ". Anschlüsse können verpasst werden." + utD();
        if (DHS.mo === "ux") return H0 + S0 + why + ". Züge, die in " + S0 + " halten oder durchfahren, fallen aus." + (t === "staking" ? noBus : " Es fahren Ersatzbusse.") + utD();
        if (DHS.mo === "ds") return H0 + S0 + why + ". Die Züge fahren ohne Halt durch " + S0 + "." + B0 + utD();
        return H0 + S0 + why + ". Die Züge halten nicht in " + S0 + ": Sie werden umgeleitet oder enden am Halt davor, und manche Züge beginnen am nächsten Halt." + B0 + utD();
      }
      if (DHS.w === "hsl" && (DHS.hsl || []).length && t !== "staking" && DHS.mo !== "vt") return head + ": " + DHS.hsl.map(function (n) { return NN.hslName(n, false); }).join(" und ") + " ist gesperrt" + why + ". Die Züge werden über die normale Strecke umgeleitet und haben Verspätung; wo das nicht geht, fahren Ersatzbusse." + utD();
      if (t === "staking") return (L0 ? "Streik: " + L0 + (DHS.ln.length > 1 ? " fahren" : " fährt") + " nicht" : "Streik: wenige oder keine HE-Züge") + (T0 ? " " + T0 : "") + why + "." + utD() + noBus;
      if (DHS.mo === "vt") return head + ": Verspätungen " + mmD() + (L0 ? " für " + L0 : "") + (T0 ? " " + T0 : "") + why + ". Anschlüsse können verpasst werden." + utD();
      if (!T0) return head + ": mögliche Verspätungen" + (L0 ? " auf " + L0 : "") + why + "." + utD();
      return head + ": keine Züge" + (L0 ? " (" + L0 + ")" : "") + " " + T0 + why + ". Es fahren Ersatzbusse." + utD();
    };
    return { nl: mk(false), fr: mk(true), de: mkDe() };
  }
  function slText(NN, r, nmS) {
    var A = atsOk(); if (!A.length) return null;
    var f = DHS.pl && DHS.f ? new Date(DHS.f) : null, u = DHS.u ? new Date(DHS.u) : null, td = new Date().toDateString();
    var when = function (d, lg) { var loc0 = lg === "fr" ? "fr-BE" : lg === "de" ? "de-DE" : "nl-NL", h = p2(d.getHours()) + (lg === "fr" ? "h" : ":") + p2(d.getMinutes());
      return (d.toDateString() === td ? "" : d.toLocaleDateString(loc0, { weekday: "long", day: "numeric", month: "long" }) + " ") + h; };
    var lstL = function (a, j) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + j + a[a.length - 1]; };
    var why = function (lg) { if (!r) return ""; if (lg === "nl") return " door " + r[1]; if (lg === "fr") { var x = r[2]; return " en raison " + (/^les /.test(x) ? "des " + x.slice(4) : /^le /.test(x) ? "du " + x.slice(3) : /^(un|une) /.test(x) ? "d’" + x : /^des /.test(x) ? "de " + x.slice(4) : "de " + x); }
      return " " + ({ werk: "wegen Bauarbeiten am Bahnhof", brand: "wegen eines Feueralarms", stroom: "wegen eines Stromausfalls im Bahnhof", drukte: "wegen großen Andrangs bei einer Veranstaltung", pol: "wegen eines Polizeieinsatzes", weer: "wegen der Wetterbedingungen",
        bom: "wegen einer Bombendrohung", pakket: "wegen eines verdächtigen Gepäckstücks", gas: "wegen eines Gaslecks", rook: "wegen Rauchentwicklung im Bahnhof", water: "wegen Hochwassers", sneeuw: "wegen Schnee und Glätte",
        storm: "wegen Sturmschäden", gebouw: "wegen Schäden am Bahnhofsgebäude", perron: "wegen Bauarbeiten an den Bahnsteigen", evac: "wegen einer Räumung", ongeval: "wegen Ermittlungen nach einem Unfall",
        demo: "wegen einer Demonstration", bezoek: "wegen eines offiziellen Besuchs", staking: "wegen eines Streiks des Bahnhofspersonals", poort: "wegen einer Störung der Zugangssperren", calam: "wegen eines schweren Vorfalls in der Nähe" }[DHS.r] || ""); };
    var mk = function (lg) {
      var J = lg === "fr" ? " et " : lg === "de" ? " und " : " en ", S0 = lstL(A.map(function (id) { return nmS(id, lg === "fr"); }), J), out = "";
      var pb = DHS.pbon ? A.map(function (id) { var p = DHS.pbs && DHS.pbs[id]; return p ? [nmS(id, lg === "fr"), nmS(p, lg === "fr")] : null; }).filter(Boolean) : [];
      if (lg === "nl") {
        out = (f ? "Van " + when(f, lg) + (u ? " tot " + when(u, lg) : "") + " is " : "") + (f ? "station " + S0 + " gesloten" : "Station " + S0 + " is gesloten") + why(lg) + ". Treinen rijden door zonder te stoppen.";
        out += pb.length ? " Er rijdt een pendelbus " + pb.map(function (x) { return "tussen " + x[0] + " en " + x[1]; }).join(" en ") + ", aansluitend op elke trein." : " Er rijden geen bussen; reis via een ander station.";
        if (!f) out += u ? " Verwacht weer open om " + when(u, lg) + "." : " Duur onbekend.";
      } else if (lg === "fr") {
        out = (f ? "Du " + when(f, lg) + (u ? " au " + when(u, lg) : "") + ", la gare de " + S0 + " est fermée" : "La gare de " + S0 + " est fermée") + why(lg) + ". Les trains passent sans s’arrêter.";
        out += pb.length ? " Une navette circule " + pb.map(function (x) { return "entre " + x[0] + " et " + x[1]; }).join(" et ") + ", en correspondance avec chaque train." : " Pas de bus ; passez par une autre gare.";
        if (!f) out += u ? " Réouverture prévue à " + when(u, lg) + "." : " Durée inconnue.";
      } else {
        out = (f ? "Von " + when(f, lg) + (u ? " bis " + when(u, lg) : "") + " ist der Bahnhof " + S0 + " geschlossen" : "Der Bahnhof " + S0 + " ist geschlossen") + why(lg) + ". Die Züge fahren ohne Halt durch.";
        out += pb.length ? " Ein Pendelbus fährt " + pb.map(function (x) { return "zwischen " + x[0] + " und " + x[1]; }).join(" und ") + ", mit Anschluss an jeden Zug." : " Es fahren keine Busse; reisen Sie über einen anderen Bahnhof.";
        if (!f) out += u ? " Voraussichtlich wieder offen um " + when(u, lg) + "." : " Dauer unbekannt.";
      }
      return out;
    };
    return { nl: mk("nl"), fr: mk("fr"), de: mk("de") };
  }
  function gen(force) { setTimeout(prev, 0); if (DHS.man && !force) return; var x = text(); if (!x) { if (sel === "operationeel" || sel === "informatie") { $("sbmn").value = ""; $("sbmf").value = ""; $("sbmd").value = ""; grow(); } return; } $("sbmn").value = x.nl; $("sbmf").value = x.fr; $("sbmd").value = x.de || ""; DHS.man = false; grow(); }
  function grow() { ["sbmn", "sbmf", "sbmd"].forEach(function (k) { var t = $(k); if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 320) + "px"; }); }

  /* ---------- gevolgen: hoeveel ritten de komende 3 uur anders lopen ---------- */
  function prev() {
    var E = $("sbi"); if (!E) return; var fr = F();
    if (sel === "operationeel" || sel === "informatie" || !NETOK || !N().disPreview) { E.className = "sbi"; E.innerHTML = ""; return; }
    var x = read(); if (x.err) { E.className = "sbi warn"; E.innerHTML = "<b>⚠ " + esc(x.err) + "</b>"; return; }
    var r = N().disPreview({ type: sel, dis: x.dis, hsl: x.hsl || [], ln: x.ln, until: x.until, from: x.from || 0, pb: x.pb, nopb: x.nopb || 0, at: atsOk()[0] || "", ats: atsOk(), mode: mode(), dl: +DHS.dl || 10, vr: DHS.vr ? 1 : 0 }, x.from ? { from: x.from, to: x.from + 3 * 36e5 } : null);
    if (r.err) { E.className = "sbi warn"; E.innerHTML = "<b>⚠ " + W("Voorbeeld mislukt: ", "Aperçu impossible : ") + esc(r.err) + "</b>"; return; }
    if (!r.ritten) { E.className = "sbi warn"; E.innerHTML = "<b>" + W("Nog geen ritten geraakt", "Aucun trajet touché") + "</b><p>" + W("Kies een stuk, een station of treinseries. Of er rijden de komende 3 uur geen treinen.", "Choisissez un tronçon, une gare ou des lignes. Ou aucun train ne circule dans les 3 prochaines heures.") + "</p>"; return; }
    var P = r.per || { uit: r.uit, kort: r.kort, om: r.om, vt: r.vt };
    var c = function (n, t, k) { return n ? '<span class="' + k + '"><b>' + n + "</b>" + t + "</span>" : ""; };
    E.className = "sbi ok";
    E.innerHTML = '<div class="sbih"><b>' + r.ritten + '</b><span>' + (x.from ? W(" ritten anders in de eerste 3 uur", " trajets modifiés dans les 3 premières heures") : W(" ritten anders de komende 3 uur", " trajets modifiés dans les 3 prochaines heures")) + '<small>' + r.ln + W(r.ln > 1 ? " lijnen" : " lijn", r.ln > 1 ? " lignes" : " ligne") + '</small></span></div>' +
      '<div class="sbic">' + c(P.uit, W("rijden niet", "supprimés"), "u") + c(P.kort, W("ingekort", "limités"), "k") + c(P.om, W("omgeleid", "déviés"), "o") + c(P.vt, W("vertraagd", "en retard"), "v") + c(r.bus, sel === "stationssluiting" ? W("pendelbussen", "navettes") : W("busritten", "trajets en bus"), "b") + '</div>' + list(r, fr);
  }
  function list(r, fr) {
    if (!r.list || !r.list.length) return ""; var NN = N();
    return '<details class="sbrl"' + (window.SBRO ? " open" : "") + ' ontoggle="window.SBRO=this.open"><summary>' + W("Toon de ritten", "Voir les trajets") + '</summary><div>' + r.list.map(function (x) {
      var l = x.line; return '<div class="sbr"><span class="t">' + hm(x.t) + '</span><span class="hlb" style="background:' + esc(l.col || "#4d7cff") + '">' + esc(({ SPR: "S" }[l.cat] || NN.catTx(l.cat, fr)) + (x.nr || l.nr || "")) + '</span><span class="rt">' + esc(NN.name(NN.st(x.from), fr) + " → " + NN.name(NN.st(x.to), fr)) + '</span><span class="e">' + esc(fr ? x.fr : x.nl) + '</span></div>';
    }).join("") + (r.ritten > r.list.length ? '<div class="sbmore">+ ' + (r.ritten - r.list.length) + W(" meer", " autres") + '</div>' : '') + '</div></details>';
  }

  /* ---------- opslaan ---------- */
  function publish() {
    var x = read(); if (x.err) { msg("⚠ " + esc(x.err), 1); return; }
    var nl = $("sbmn").value.trim(), fr = $("sbmf").value.trim(), de = $("sbmd").value.trim();
    var lang0 = [["sbmn", nl, "NL"], ["sbmf", fr, "FR"], ["sbmd", de, "DE"]].filter(function (a) { return a[1].length > 600; })[0];
    if (lang0) { msg("⚠ " + W("De tekst (" + lang0[2] + ") is te lang: " + lang0[1].length + " van 600 tekens.", "Le texte (" + lang0[2] + ") est trop long : " + lang0[1].length + " sur 600 caractères."), 1); $(lang0[0]).focus(); return; }
    if (sel === "informatie" && !nl && !fr) { msg("⚠ " + W("Schrijf eerst een bericht.", "Rédigez d’abord un message."), 1); $("sbmn").focus(); return; }
    var A = sel !== "operationeel" && sel !== "informatie" && DHS.w === "st" ? atsOk() : [], at = A[0] || "", mo = mode();
    save({ at: at, ats: A, type: sel, nl: nl, fr: fr, de: de, dis: x.dis, hsl: x.hsl || [], ln: x.ln, until: x.until, r: DHS.r || "", mode: at || mo === "vt" ? mo : "", dl: mo === "vt" ? (+DHS.dl || 10) : 0, vr: mo === "vt" && DHS.vr ? 1 : 0, from: x.from || 0, pb: x.pb || null, nopb: x.nopb || 0, now: sel === "operationeel" ? 1 : 0 },
      sel === "operationeel" ? W("Gepubliceerd: alles rijdt normaal.", "Publié : tout circule normalement.") : W("Gepubliceerd. Borden en reisplanner volgen binnen een minuut.", "Publié. Écrans et planificateur suivent dans la minute."));
  }
  function busy(on) { document.querySelectorAll("#sb .sbft button").forEach(function (b) { b.disabled = on || (b.id === "sbok" && !KAN); }); }
  function save(c, done, force) {
    if (!KAN) { msg(W("De huidige stand is nog niet geladen.", "L’état actuel n’est pas encore chargé."), 1); return; }
    msg(W("Opslaan voor iedereen…", "Enregistrement pour tous…")); busy(true);
    fetch(TRAIN_API + "?hsstatus=1", { method: "POST", body: JSON.stringify({ token: TOK, bv: BV == null ? undefined : BV, force: force ? 1 : undefined, at: c.at || "", ats: c.ats || [], now: c.now ? 1 : 0, type: c.type, nl: c.nl, fr: c.fr, de: c.de || "", dis: c.dis || [], hsl: c.hsl || [], ln: c.ln || [], until: c.until || 0, from: c.from || 0, r: c.r || "", mode: c.mode || "", dl: c.dl || 0, vr: c.vr || 0, pb: c.pb || null, nopb: c.nopb || 0 }) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); }).then(function (x) {
        busy(false);
        if (x.j && x.j.ok) { cur = x.j.status || c; if (x.j.bv != null) BV = x.j.bv; try { HS.ls("hs_status3", cur); } catch (e) {} msg(""); $("sb").close(); toast(done); if (window.dzStatus) dzStatus(cur); return; }
        if (x.j && x.j.error === "anders") { var s0 = ST[x.j.status && x.j.status.type] || ST.operationeel;
          msg("<b>" + W("Een collega heeft de melding intussen gewijzigd", "Un collègue a modifié l’avis entre-temps") + "</b> (" + W(s0.l, s0.lf) + (x.j.bv ? ", " + hm(x.j.bv) : "") + '). <button type="button" class="sbq1" id="sbnwl">' + W("Die versie laden", "Charger cette version") + '</button> <button type="button" class="sbq1" id="sbtoch">' + W("Toch mijn versie publiceren", "Publier quand même la mienne") + '</button>', 1);
          $("sbnwl").onclick = open; $("sbtoch").onclick = function () { save(c, done, 1); }; return; }
        msg(x.s === 401 ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.") : x.j && x.j.error === "nokv" ? W("De Worker mist de KV-koppeling HS_KV.", "Il manque la liaison KV HS_KV au Worker.") : W("Opslaan mislukt. Is de Worker bijgewerkt?", "Échec de l’enregistrement. Le Worker est-il à jour ?"), 1);
      }).catch(function () { busy(false); msg(W("Geen verbinding met de Worker.", "Pas de connexion au Worker."), 1); });
  }
  function toast(t) {
    var e = document.createElement("div"); e.className = "sbtoast"; e.setAttribute("role", "status"); e.textContent = t; document.body.appendChild(e);
    setTimeout(function () { e.classList.add("out"); }, 3200); setTimeout(function () { e.remove(); }, 3800);
  }

  /* Nachtonderbreking: uit de lijntijden van HS Net (einde laatste rit tot eerste rit erna). Geen uitval of bussen;
     op het eindtijdstip (eerste trein) zet de Worker de status vanzelf terug op operationeel. */
  function night() {
    if (!NETOK || !N().netNight) { msg(W("HS Net is nog niet geladen.", "Le réseau CFH n’est pas encore chargé."), 1); return; }
    var g = N().netNight(Date.now()), nt = false;
    if (!g || g.to - g.from < 60 * 6e4) { var g2 = N().netNight(Date.now(), true); if (g2 && (!g || g2.to - g2.from > g.to - g.from)) { g = g2; nt = true; } }
    if (!g) { var z = new Date(); z.setHours(5, 0, 0, 0); if (z.getTime() <= Date.now() + 30 * 6e4) z.setDate(z.getDate() + 1); g = { from: Date.now(), to: z.getTime() }; }
    var hf = function (t) { var d = new Date(t); return d.getHours() + "h" + p2(d.getMinutes()); }, later = g.from > Date.now() + 6e4;
    var nl = later ? "Nachtonderbreking van " + hm(g.from) + " tot " + hm(g.to) + ": na de laatste trein rijden er geen treinen meer. De eerste trein rijdt weer rond " + hm(g.to) + "." : "Nachtonderbreking: er rijden nu geen treinen. De eerste trein rijdt weer rond " + hm(g.to) + ".",
      fr = later ? "Interruption de nuit de " + hf(g.from) + " à " + hf(g.to) + " : plus de trains après le dernier. Premier train vers " + hf(g.to) + "." : "Interruption de nuit : aucun train ne circule actuellement. Premier train vers " + hf(g.to) + ".";
    if (nt) { nl += " De nachttreinen rijden vannacht niet."; fr += " Les trains de nuit ne circulent pas cette nuit."; }
    save({ type: "nacht", nl: nl, fr: fr, until: g.to, from: g.from }, W("Nachtonderbreking staat erin tot ", "Interruption de nuit jusqu’à ") + hm(g.to) + ".");
  }

  /* taalwissel: venster opnieuw tekenen zonder ingevulde gegevens te verliezen */
  function relang() { var d = $("sb"); if (!d) return; d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.setAttribute("aria-pressed", !!L[b.dataset.l]); }); if (!d.open) return; keep(); now(); types(); draw(); }

  window.HSStoring = { open: open, relang: relang };
})();
