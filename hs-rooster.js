/* HS In dienst – Jouw dienst uit de planning (HS-Diensten → Planning).
   Laat de dienst van vandaag zien (en anders die van morgen), met de volgende rit als mini-vertrekbord in de dienstkaart.
   Bijgestuurd: gele melding met oud → nieuw en Akkoord / Niet akkoord (met reden). Tot het akkoord geldt de oude dienst.
   Bijsturing vragen: reden kiezen; waar je bent en je volgende rit gaan mee. Geen reactie vóór de terugval (15 min, of
   5 min voor je volgende rit): je volgt je oorspronkelijke dienst. Werkt alleen met HS-Diensten-toegang op dit toestel.
   Laden na het script van hs_in_dienst.html: gebruikt daar S, ME, lang, T, $, esc, hm, API, psTok, curLeg, shOpen, shClose en render.
   Duits: de Nederlandse teksten worden door hs.js vertaald (woordenboek hieronder, "du"). */
(function () {
  "use strict";
  const X = {
    nl: { jd: "Jouw dienst", jdm: "Jouw dienst morgen", by: "door de bijsturing", nx: "Volgende rit volgens je dienst", sp: "spoor", pz: "Pauze", res: "Reserve", tot: "tot", end: "Einde dienst",
      au: "Overstappen volgens planning", aud: "Overgestapt volgens planning", aup: "Pauze volgens planning", aupe: "Pauze voorbij volgens planning", undo: "Ongedaan", aun: "Ongedaan gemaakt",
      chg: "Je dienst is gewijzigd", ok: "Akkoord", nok: "Niet akkoord", okd: "Akkoord gegeven", okds: "de bijsturing ziet het", nokd: "Niet akkoord", nokds: "Tot de bijsturing opnieuw stuurt, rij je je oude dienst.",
      ask: "Bijsturing vragen", asks: "Wat is er aan de hand?", auto: "Gaat automatisch mee", sent: "Aanvraag verstuurd", open: "Aanvraag open", wait: "wacht op de bijsturing", fbk: "Geen reactie: volg je oorspronkelijke dienst",
      fbt: "tot de terugval om {t}", fbx: "Komt er geen reactie, dan volg je je oorspronkelijke dienst.", keep: "Geen wijziging", keeps: "De bijsturing laat je dienst zoals hij is.", send: "Versturen", close: "Sluiten", why: "Waarom niet akkoord?",
      anders: "Wat is er? (kort)", err: "Niet gelukt. Probeer het opnieuw.", nokw: "Je oude dienst blijft gelden tot de bijsturing opnieuw stuurt.", begin: "begint om {t} in {s}", note: "Toelichting",
      vr: "Vandaag ben je vrij", vl: "Vandaag heb je verlof", mvr: "Morgen ben je vrij", mvl: "Morgen heb je verlof", nxd: "Je dienst morgen: {t} in {s}.", acc: "Akkoord, ik accepteer deze planning", accd: "Geaccepteerd", aan: "Aanmelden", uitd: "Uit dienst", meer: "meerijden", meers: "geen dienst in dit voertuig", uit: "Uitstappen", uitt: "uitstappen {t}", nxu: "Uit dienst volgens je dienst",
      ue: "Je dienst eindigt in {s}", ues: "Volgens je laatste overstap ben je in {h}. Je dienst eindigt om {t} in {s}.", ue1: "Eerst naar {s}", ue1s: "{nr} om {t}, spoor {sp}", ue1n: "de dienst gaat daar verder", ue2: "Toch hier uit dienst ({h})", ue2s: "de bijsturing ziet dat je in {h} stopte", ue3s: "bijvoorbeeld als je voertuig niet rijdt", endc: "Uit dienst: {a} → {b}",
      pu: "Meldingen over je dienst", puon: "aan", puoff: "uit", puy: "Meldingen staan aan", pun: "Meldingen staan uit", publ: "Meldingen zijn geblokkeerd. Sta ze toe in de instellingen van je browser.",
      kop: "Samen met", kopc: "Koppel een collega", kcs: "Code tonen", kji: "Code invoeren", kjn: "Koppelen", kont: "Ontkoppelen", kgeld: "Geldig 5 minuten, alleen voor vandaag. Laat je collega deze code invoeren in HS In dienst.", kfout: "Die code klopt niet of is verlopen.", kzelf: "Dat is je eigen code.", kveel: "Te vaak geprobeerd. Wacht even.", kok: "Gekoppeld met {n}", ind: "in dienst", uitd2: "uit dienst", kgeen: "geen gezamenlijke rit", ksam: "{n} ritten samen", ksam1: "1 rit samen", kcode: "Code van je collega", kontd: "Ontkoppeld",
      hk: "Aanhaken bij een collega", hks: "Nog geen dienst vandaag? Laat een collega met dienst een code tonen, koppel en vraag de bijsturing om aan te haken.", hka: "Aanhaken aanvragen", hkv: "Instappen vanaf", hksend: "Aanvraag sturen", hkgeen: "Je gekoppelde collega’s hebben vandaag geen rit meer om bij aan te haken.", hkkop: "Koppel eerst met de code van een collega die dienst heeft.",
      hkopen: "Aanvraag verstuurd: aanhaken bij {n} vanaf {nr} om {t} in {s}. De bijsturing beslist.", hkw: "Intrekken", hknee: "De bijsturing heeft je aanvraag om aan te haken afgewezen.", hkok: "Aanvraag verstuurd", hkweg: "Aanvraag ingetrokken", hkheb: "Je hebt al een dienst. Vraag de bijsturing om bij te sturen.", hkld: "Laden…",
      puno: "Deze browser kan geen meldingen ontvangen.", puios: "Op iPhone: zet HS In dienst eerst op je beginscherm en open het vanaf daar.", puerr: "Aanzetten lukte niet. Probeer het straks opnieuw.", none: "Nog geen dienst ingepland.",
      R: { rit: ["Ik haal mijn volgende rit niet", "vertraging of te krappe overstap"], pauze: ["Ik heb pauze nodig", "(langere) pauze of pauze verschuiven"], uitval: ["Mijn voertuig valt uit", "of rijdt niet verder"], mat: ["Probleem met het materieel", "defect, schade, niet rijklaar"], stop: ["Ik moet eerder stoppen", "onwel of iets thuis"], anders: ["Anders", "kort typen wat er is"] },
      N: { rit: ["Haal ik niet", "te weinig overstaptijd"], bevoegd: ["Niet bevoegd", "voor dit materieel of deze lijn"], tijd: ["Over mijn diensttijd", "de wijziging duurt te lang"], anders: ["Anders", "kort typen wat er is"] } },
    fr: { jd: "Ton service", jdm: "Ton service demain", by: "par la régulation", nx: "Prochain trajet selon ton service", sp: "voie", pz: "Pause", res: "Réserve", tot: "jusqu’à", end: "Fin de service",
      au: "Changements selon le planning", aud: "Changement selon le planning", aup: "Pause selon le planning", aupe: "Fin de pause selon le planning", undo: "Annuler", aun: "Annulé", chg: "Ton service a été modifié", ok: "D’accord", nok: "Pas d’accord", okd: "Accord donné", okds: "la régulation le voit", nokd: "Pas d’accord", nokds: "Tant que la régulation ne te renvoie rien, tu fais ton ancien service.",
      ask: "Demander une régulation", asks: "Que se passe-t-il ?", auto: "Envoyé automatiquement", sent: "Demande envoyée", open: "Demande ouverte", wait: "en attente de la régulation", fbk: "Pas de réponse : suis ton service d’origine",
      fbt: "avant le repli à {t}", fbx: "Sans réponse, tu suis ton service d’origine.", keep: "Pas de changement", keeps: "La régulation garde ton service tel quel.", send: "Envoyer", close: "Fermer", why: "Pourquoi pas d’accord ?",
      anders: "Que se passe-t-il ? (bref)", err: "Échec. Réessaie.", nokw: "Ton ancien service reste valable jusqu’à une nouvelle régulation.", begin: "commence à {t} à {s}", note: "Explication",
      vr: "Aujourd’hui, tu es en repos", vl: "Aujourd’hui, tu es en congé", mvr: "Demain, tu es en repos", mvl: "Demain, tu es en congé", nxd: "Ton service demain : {t} à {s}.", acc: "D’accord, j’accepte ce planning", accd: "Accepté", aan: "Prise de service", uitd: "Fin de service", meer: "en voyageur", meers: "pas de service dans ce véhicule", uit: "Descente", uitt: "descente {t}", nxu: "Fin de service prévue",
      ue: "Ton service se termine à {s}", ues: "D’après ta dernière correspondance, tu es à {h}. Ton service se termine à {t} à {s}.", ue1: "D’abord vers {s}", ue1s: "{nr} à {t}, voie {sp}", ue1n: "le service continue là-bas", ue2: "Terminer ici quand même ({h})", ue2s: "la régulation verra que tu t’es arrêté à {h}", ue3s: "par exemple si ton véhicule ne circule pas", endc: "Fin de service : {a} → {b}",
      pu: "Notifications de service", puon: "activées", puoff: "désactivées", puy: "Notifications activées", pun: "Notifications désactivées", publ: "Les notifications sont bloquées. Autorise-les dans les réglages du navigateur.",
      kop: "Avec", kopc: "Associer un collègue", kcs: "Afficher un code", kji: "Saisir un code", kjn: "Associer", kont: "Dissocier", kgeld: "Valable 5 minutes, seulement aujourd’hui. Fais saisir ce code par ton collègue dans CFH En service.", kfout: "Ce code est faux ou expiré.", kzelf: "C’est ton propre code.", kveel: "Trop d’essais. Patiente un peu.", kok: "Associé à {n}", ind: "en service", uitd2: "hors service", kgeen: "aucun trajet commun", ksam: "{n} trajets ensemble", ksam1: "1 trajet ensemble", kcode: "Code de ton collègue", kontd: "Dissocié",
      hk: "Rejoindre un collègue", hks: "Pas encore de service aujourd’hui ? Fais afficher un code par un collègue en service, associe-toi et demande à la régulation de le rejoindre.", hka: "Demander à rejoindre", hkv: "Monter à partir de", hksend: "Envoyer la demande", hkgeen: "Tes collègues associés n’ont plus de trajet à rejoindre aujourd’hui.", hkkop: "Associe-toi d’abord avec le code d’un collègue en service.",
      hkopen: "Demande envoyée : rejoindre {n} à partir du {nr} à {t} à {s}. La régulation décide.", hkw: "Annuler", hknee: "La régulation a refusé ta demande pour rejoindre un collègue.", hkok: "Demande envoyée", hkweg: "Demande annulée", hkheb: "Tu as déjà un service. Demande une régulation.", hkld: "Chargement…",
      puno: "Ce navigateur ne peut pas recevoir de notifications.", puios: "Sur iPhone : ajoute d’abord CFH En service à l’écran d’accueil et ouvre-le depuis là.", puerr: "Échec de l’activation. Réessaie plus tard.", none: "Aucun service planifié pour l’instant.",
      R: { rit: ["Je ne peux pas assurer mon prochain train", "retard ou correspondance trop courte"], pauze: ["J’ai besoin d’une pause", "pause (plus longue) ou décaler la pause"], uitval: ["Mon véhicule est supprimé", "ou ne va pas plus loin"], mat: ["Problème de matériel", "panne, dégât, pas prêt"], stop: ["Je dois arrêter plus tôt", "malaise ou souci à la maison"], anders: ["Autre", "écris brièvement ce qui se passe"] },
      N: { rit: ["Impossible", "correspondance trop courte"], bevoegd: ["Pas habilité", "pour ce matériel ou cette ligne"], tijd: ["Temps de service dépassé", "la modification est trop longue"], anders: ["Autre", "écris brièvement ce qui se passe"] } } };
  const IC = { rit: "⏱️", pauze: "☕", uitval: "⛔", mat: "🔧", stop: "🏠", anders: "✏️", bevoegd: "🪪", tijd: "🕐" };
  if (window.HSDE) Object.assign(HSDE.x, { "Jouw dienst": "Dein Dienst", "Jouw dienst morgen": "Dein Dienst morgen", "door de bijsturing": "von der Disposition", "Volgende rit volgens je dienst": "Nächste Fahrt laut deinem Dienst",
    "Pauze": "Pause", "Reserve": "Reserve", "Einde dienst": "Dienstende", "Je dienst is gewijzigd": "Dein Dienst wurde geändert", "Akkoord": "Einverstanden", "Niet akkoord": "Nicht einverstanden", "Akkoord gegeven": "Einverstanden gegeben",
    "de bijsturing ziet het": "die Disposition sieht es", "Tot de bijsturing opnieuw stuurt, rij je je oude dienst.": "Bis die Disposition neu disponiert, fährst du deinen alten Dienst.", "Bijsturing vragen": "Disposition anfragen",
    "Wat is er aan de hand?": "Was ist los?", "Gaat automatisch mee": "Wird automatisch mitgeschickt", "Aanvraag verstuurd": "Anfrage gesendet", "Aanvraag open": "Anfrage offen", "wacht op de bijsturing": "wartet auf die Disposition",
    "Geen reactie: volg je oorspronkelijke dienst": "Keine Antwort: Folge deinem ursprünglichen Dienst", "Komt er geen reactie, dan volg je je oorspronkelijke dienst.": "Kommt keine Antwort, folgst du deinem ursprünglichen Dienst.",
    "Geen wijziging": "Keine Änderung", "De bijsturing laat je dienst zoals hij is.": "Die Disposition lässt deinen Dienst, wie er ist.", "Versturen": "Senden", "Sluiten": "Schließen", "Waarom niet akkoord?": "Warum nicht einverstanden?",
    "Wat is er? (kort)": "Was ist los? (kurz)", "Niet gelukt. Probeer het opnieuw.": "Hat nicht geklappt. Versuch es noch einmal.", "Je oude dienst blijft gelden tot de bijsturing opnieuw stuurt.": "Dein alter Dienst gilt, bis die Disposition neu disponiert.",
    "Toelichting": "Erläuterung", "Ik heb pauze nodig": "Ich brauche eine Pause", "(langere) pauze of pauze verschuiven": "(längere) Pause oder Pause verschieben", "Overstappen volgens planning": "Umstiege laut Planung", "Overgestapt volgens planning": "Umgestiegen laut Planung", "Pauze volgens planning": "Pause laut Planung", "Pauze voorbij volgens planning": "Pause vorbei laut Planung", "Ongedaan": "Rückgängig", "Ongedaan gemaakt": "Rückgängig gemacht", "Ik haal mijn volgende rit niet": "Ich schaffe meine nächste Fahrt nicht", "vertraging of te krappe overstap": "Verspätung oder zu knapper Umstieg", "Mijn voertuig valt uit": "Mein Fahrzeug fällt aus",
    "of rijdt niet verder": "oder fährt nicht weiter", "Probleem met het materieel": "Problem mit dem Fahrzeug", "defect, schade, niet rijklaar": "defekt, Schaden, nicht fahrbereit", "Ik moet eerder stoppen": "Ich muss früher aufhören",
    "onwel of iets thuis": "unwohl oder etwas zu Hause", "Anders": "Anderes", "kort typen wat er is": "kurz schreiben, was los ist", "Haal ik niet": "Schaffe ich nicht", "te weinig overstaptijd": "zu wenig Umstiegszeit",
    "Niet bevoegd": "Nicht berechtigt", "voor dit materieel of deze lijn": "für dieses Fahrzeug oder diese Linie", "Over mijn diensttijd": "Über meiner Dienstzeit", "de wijziging duurt te lang": "die Änderung dauert zu lange",
    "Meldingen over je dienst": "Benachrichtigungen zu deinem Dienst", "aan": "an", "uit": "aus", "Meldingen staan aan": "Benachrichtigungen sind an", "Meldingen staan uit": "Benachrichtigungen sind aus",
    "Meldingen zijn geblokkeerd. Sta ze toe in de instellingen van je browser.": "Benachrichtigungen sind blockiert. Erlaube sie in den Einstellungen deines Browsers.", "Deze browser kan geen meldingen ontvangen.": "Dieser Browser kann keine Benachrichtigungen empfangen.",
    "Op iPhone: zet HS In dienst eerst op je beginscherm en open het vanaf daar.": "Auf dem iPhone: Leg HE Im Dienst zuerst auf deinen Home-Bildschirm und öffne es von dort.", "Aanzetten lukte niet. Probeer het straks opnieuw.": "Einschalten hat nicht geklappt. Versuch es gleich nochmal.",
    "Nog geen dienst ingepland.": "Noch kein Dienst eingeplant.", "Samen met": "Zusammen mit", "Koppel een collega": "Kollegen koppeln", "Code tonen": "Code zeigen", "Code invoeren": "Code eingeben", "Koppelen": "Koppeln", "Ontkoppelen": "Entkoppeln",
    "Geldig 5 minuten, alleen voor vandaag. Laat je collega deze code invoeren in HS In dienst.": "Gültig 5 Minuten, nur für heute. Lass deinen Kollegen diesen Code in HE Im Dienst eingeben.", "Die code klopt niet of is verlopen.": "Der Code stimmt nicht oder ist abgelaufen.",
    "Dat is je eigen code.": "Das ist dein eigener Code.", "Te vaak geprobeerd. Wacht even.": "Zu oft versucht. Warte kurz.", "in dienst": "im Dienst", "uit dienst": "außer Dienst", "geen gezamenlijke rit": "keine gemeinsame Fahrt", "1 rit samen": "1 Fahrt zusammen", "Code van je collega": "Code deines Kollegen", "Ontkoppeld": "Entkoppelt", "Aanmelden": "Dienstbeginn", "Uit dienst": "Dienstende", "Akkoord, ik accepteer deze planning": "Einverstanden, ich nehme diesen Dienstplan an", "Vandaag ben je vrij": "Heute hast du frei", "Vandaag heb je verlof": "Heute hast du Urlaub", "Morgen ben je vrij": "Morgen hast du frei", "Morgen heb je verlof": "Morgen hast du Urlaub", "Geaccepteerd": "Angenommen", "meerijden": "Mitfahrt", "geen dienst in dit voertuig": "kein Dienst in diesem Fahrzeug",
    "Uitstappen": "Ausstieg", "Uit dienst volgens je dienst": "Dienstende laut deinem Dienst", "Aanhaken bij een collega": "Bei einem Kollegen einsteigen", "Nog geen dienst vandaag? Laat een collega met dienst een code tonen, koppel en vraag de bijsturing om aan te haken.": "Heute noch kein Dienst? Lass dir von einem Kollegen im Dienst einen Code zeigen, koppel dich und bitte die Disposition, einsteigen zu dürfen.",
    "Aanhaken aanvragen": "Einsteigen anfragen", "Instappen vanaf": "Einsteigen ab", "Aanvraag sturen": "Anfrage senden", "Je gekoppelde collega’s hebben vandaag geen rit meer om bij aan te haken.": "Deine gekoppelten Kollegen haben heute keine Fahrt mehr zum Einsteigen.", "Koppel eerst met de code van een collega die dienst heeft.": "Koppel dich zuerst mit dem Code eines Kollegen im Dienst.",
    "Intrekken": "Zurückziehen", "De bijsturing heeft je aanvraag om aan te haken afgewezen.": "Die Disposition hat deine Anfrage zum Einsteigen abgelehnt.", "Aanvraag verstuurd": "Anfrage gesendet", "Aanvraag ingetrokken": "Anfrage zurückgezogen", "Je hebt al een dienst. Vraag de bijsturing om bij te sturen.": "Du hast schon einen Dienst. Bitte die Disposition um eine Änderung.", "Laden…": "Laden…", "de dienst gaat daar verder": "der Dienst geht dort weiter", "bijvoorbeeld als je voertuig niet rijdt": "zum Beispiel, wenn dein Fahrzeug nicht fährt" });
  if (window.HSDE && HSDE.p) HSDE.p.unshift([/^Je dienst morgen: (\d\d:\d\d) in (.+)\.$/, "Dein Dienst morgen: $1 in $2."], [/^Je dienst eindigt in (.+)$/, "Dein Dienst endet in $1"], [/^Eerst naar (.+)$/, "Erst nach $1"], [/^Toch hier uit dienst \((.+)\)$/, "Trotzdem hier Dienstende ($1)"], [/^de bijsturing ziet dat je in (.+) stopte$/, "die Disposition sieht, dass du in $1 aufgehört hast"],
    [/^Volgens je laatste overstap ben je in (.+)\. Je dienst eindigt om (\d\d:\d\d) in (.+)\.$/, "Laut deinem letzten Umstieg bist du in $1. Dein Dienst endet um $2 in $3."], [/^(.+) om (\d\d:\d\d), spoor (.+)$/, "$1 um $2, Gleis $3"], [/^Uit dienst: (.+) → (.+)$/, "Dienstende: $1 → $2"]);
  if (window.HSDE && HSDE.p) HSDE.p.unshift([/^Aanvraag verstuurd: aanhaken bij (.+) vanaf (.+) om (\d\d:\d\d) in (.+)\. De bijsturing beslist\.$/, "Anfrage gesendet: bei $1 ab $2 um $3 in $4 einsteigen. Die Disposition entscheidet."]);
  if (window.HSDE && HSDE.p) HSDE.p.unshift([/^Gekoppeld met (.+)$/, "Gekoppelt mit $1"], [/^(\d+) ritten samen$/, "$1 Fahrten zusammen"]);
  if (window.HSDE && HSDE.p) HSDE.p.unshift([/^tot de terugval om (\d\d:\d\d)$/, "bis zum Rückfall um $1"], [/^begint om (\d\d:\d\d) in (.+)$/, "beginnt um $1 in $2"], [/^spoor (.+)$/, "Gleis $1"], [/^uitstappen (\d\d:\d\d)$/, "Ausstieg $1"], [/^tot (\d\d:\d\d)$/, "bis $1"]);

  let KC = null, KJE = "", HKO = null;
  let RS = null, BUSY = false, SHM = "", WHYK = "", PU = null, PUSUB = null, PUMSG = "";
  const t = () => X[lang === "fr" ? "fr" : "nl"];
  const f = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k]);
  const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const today = () => ymd(new Date());
  const nm = (i, end) => { const fr = lang === "fr"; return end ? (fr ? i.bnf || i.bn : i.bn) || (fr ? i.anf || i.an : i.an) : (fr ? i.anf || i.an : i.an); };
  const pid = () => (S && S.nr ? String(S.nr).toUpperCase() : "") || (typeof ME !== "undefined" && ME && ME.pid) || "";
  function api(o) { const k = psTok(); if (!k) return Promise.reject(new Error("tok")); o.token = k; o.pid = o.pid || pid(); return fetch(API + "?hsrooster=1", { method: "POST", body: JSON.stringify(o), cache: "no-store" }).then((r) => r.json()); }
  function load() { if (!psTok()) { RS = null; draw(); return; } api({ op: "mine" }).then((j) => { RS = j && j.ok ? j : null; if (window.HSRijdt) HSRijdt.set(RS && RS.live, RS && RS.vr); draw(); rvOpen(); try { standSync(); } catch (e) {} }).catch(() => {}); }
  /* rit rijdt niet: de vraag uit de Worker (hs-rijdtniet.js). Een tik op de melding opent het venster meteen (#keuze). */
  let RVH = location.hash === "#keuze";
  function rvGo(id) { const q = HSRijdt.vr().find((x) => x.st === "open" && (!id || x.id === id)); if (!q) return false; HSRijdt.open(q, { kies: (v, n) => api({ op: "rvkies", id: v.id, n, qn: v.n }), na: () => load() }); return true; }
  function rvOpen() { if (!RVH || !window.HSRijdt || !RS) return; RVH = false; try { history.replaceState(null, "", "hs_in_dienst.html"); } catch (e) {} rvGo(""); }
  function rvKaart(v) { if (!window.HSRijdt || !v || v.d !== today()) return ""; const Q = HSRijdt.vr(), q = Q.find((x) => x.st === "open") || Q.filter((x) => x.st === "gekozen" && x.wie === "col").sort((a, b) => b.at - a.at)[0]; return q && !(q.st === "gekozen" && Date.now() - q.at > 10 * 6e4) ? HSRijdt.kaart(q) : ""; }
  function cur() { return RS ? (RS.list || []).find((v) => v.d === today()) || null : null; }
  function later() { return RS ? (RS.list || []).find((v) => v.d > today()) || null : null; }

  /* ---------- opbouw ---------- */
  function nodes() {
    if ($("rsn")) return;
    const st = document.createElement("style");
    st.textContent = ".ntc{border-radius:18px;padding:13px;display:grid;gap:10px}.ntc.y{background:linear-gradient(160deg,rgba(255,201,23,.17),var(--card) 70%);border:1px solid rgba(255,201,23,.55)}" +
      ".ntc.g{background:linear-gradient(160deg,rgba(62,224,161,.14),var(--card) 70%);border:1px solid rgba(62,224,161,.45)}.ntc.r{background:linear-gradient(160deg,rgba(232,33,63,.16),var(--card) 70%);border:1px solid rgba(232,33,63,.5)}" +
      ".ntc.b{background:linear-gradient(160deg,rgba(77,130,224,.18),var(--card) 70%);border:1px solid rgba(77,130,224,.5)}.ntc.a{background:linear-gradient(160deg,rgba(255,176,32,.16),var(--card) 70%);border:1px solid rgba(255,176,32,.5)}" +
      ".ntc .hd{display:flex;align-items:center;gap:10px}.ntc .hd .ic{flex:none;width:40px;height:40px;border-radius:13px;display:grid;place-items:center;background:#16305f;font-size:18px}" +
      ".ntc .hd b{display:block;font-size:15.5px}.ntc .hd small{display:block;color:var(--dm);font-size:12.5px}.ntc .swp{display:grid;gap:6px;font-size:14px}" +
      ".ntc .swp div{display:grid;grid-template-columns:46px minmax(0,1fr);gap:8px;padding:8px 10px;border-radius:12px;background:#050b1c;border:1px solid #1d2f5c}.ntc .swp .o{opacity:.55;text-decoration:line-through}.ntc .swp .tm{font:600 13px var(--mono);color:#ffc917}" +
      ".ntc .r2b{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pbtn.redb{color:#ff8a80;border-color:rgba(232,33,63,.5)}.ntc.anim{animation:pop .45s cubic-bezier(.2,1.3,.4,1)}" +
      ".rsl{position:relative;list-style:none;margin:0;padding:0 0 0 26px}.rsl::before{content:'';position:absolute;left:9px;top:8px;bottom:8px;width:3px;border-radius:3px;background:repeating-linear-gradient(#1e3263 0 8px,#2c4581 8px 12px)}" +
      ".rsl li{position:relative;padding:10px 12px;margin-bottom:8px;border-radius:16px;background:var(--card);border:1px solid var(--ln)}.rsl li::before{content:'';position:absolute;left:-22px;top:16px;width:13px;height:13px;border-radius:50%;background:var(--bg);border:3px solid var(--blue)}" +
      ".rsl li.dn{opacity:.5}.rsl li.dn::before{border-color:var(--ok)}.rsl li.p::before{border-color:var(--amb)}.rsl li.nx{border-color:#2c4f9a;background:linear-gradient(160deg,#12285a,var(--card) 70%)}.rsl li.nx::before{background:var(--blue)}" +
      ".rsl li.ch{border-color:rgba(255,201,23,.55)}.rsl li.ch::before{border-color:#ffc917;border-radius:3px;transform:rotate(45deg)}.rsl li.old{opacity:.45}.rsl li.old b{text-decoration:line-through}" +
      ".rsl li b{display:block;padding-right:52px}.rsl li small{color:var(--dm)}.rsl li .tm{position:absolute;top:10px;right:12px;font:600 13px var(--mono);color:#cfd9ef}.rsl li.ab small{display:block;padding-right:58px}.rsl li.ab{min-height:62px}.rsl .tm{text-align:right}.rsl .tm u{display:block;text-decoration:none;color:#8fa1c6;margin-top:3px}.rslt{font-style:normal;color:#ffb020}.rsl li.abl small{padding-right:92px}.rsl .nk{display:inline-block;margin-left:6px;background:#ffc917;color:#0b1630;font:800 11px Outfit,sans-serif;border-radius:6px;padding:1px 6px;vertical-align:1px}" +
      ".rsl li.be{border-color:rgba(62,224,161,.45)}.rsl li.be::before{border-color:#3ee0a1;background:#3ee0a1}.rsl li.ps{border-color:rgba(155,107,255,.5);background:linear-gradient(160deg,rgba(155,107,255,.14),var(--card) 70%)}.rsl li.ps::before{border-color:#9b6bff}" +
      ".rsl li.nsr{border-color:rgba(255,201,23,.5);background:linear-gradient(160deg,rgba(255,201,23,.1),var(--card) 70%)}.rsl li.nsr::before{border-color:#ffc917}.rsl .pt.nst{background:#ffc917;color:#1a1400}" +
      ".rsl .pt{display:inline-block;margin-left:6px;background:rgba(155,107,255,.25);color:#d9c9ff;font:800 11px Outfit,sans-serif;border-radius:6px;padding:1px 6px;vertical-align:1px}" +
      ".rsvrij{display:grid;gap:4px;padding:16px;border-radius:18px;border:1px solid rgba(62,224,200,.45);background:linear-gradient(160deg,rgba(62,214,200,.16),var(--card) 70%)}.rsvrij b{font-size:19px}.rsvrij small{color:var(--mu,#9fb0cf)}.rsvrij.l{border-color:rgba(185,128,255,.45);background:linear-gradient(160deg,rgba(185,128,255,.16),var(--card) 70%)}" +
      ".rsacc{margin-top:4px;background:#e8213f;border-color:#e8213f;color:#fff}.rsacd{margin:4px 0 0;padding:10px 14px;border-radius:14px;background:rgba(62,224,161,.12);border:1px solid rgba(62,224,161,.4);color:#7ff0bf;font-weight:700}" +
      ".board.rsb{grid-template-columns:auto minmax(0,1fr) auto}.board.rsb small{grid-column:1/-1;font:600 11px Outfit,sans-serif;color:#8fa6d6;margin-bottom:-4px}" +
      ".rsr{display:flex;align-items:center;gap:14px}.rsr svg{width:72px;height:72px;transform:rotate(-90deg);flex:none}.rsr circle{fill:none;stroke-width:8}.rsr .bg{stroke:#1e3263}.rsr .fg{stroke:var(--blue);stroke-linecap:round;stroke-dasharray:201;transition:stroke-dashoffset 1s linear}" +
      ".rshkp{margin:0;font-size:13px;line-height:1.4;color:var(--mu,#9fb0cf)}.rshkp.bad{color:#ff8a80}.rshko{display:flex;flex-direction:column;gap:8px;padding:4px 0 12px;border-bottom:1px dashed rgba(160,182,235,.2)}.rshko b{font-size:16px}.rshko select{font:600 15px inherit;padding:11px 12px;border-radius:12px;background:#0c1630;color:#eef3fc;border:1px solid rgba(160,182,235,.3)}" +
      ".rskop{margin-top:12px;border:1px solid rgba(77,130,224,.45);background:rgba(77,130,224,.1);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px}.rskh{font-size:14px}.rskm{display:flex;gap:10px;align-items:center}.rskm small{display:block;opacity:.75;font-size:12.5px}.rskm .ok{color:#3ee0a1;font-weight:700}" +
      ".rska{width:30px;height:30px;border-radius:50%;background:#4d82e0;color:#fff;display:grid;place-items:center;font-weight:800;font-size:12px;flex:none}.rskb{display:flex;gap:8px;flex-wrap:wrap}.rskb .pbtn{flex:1;min-width:120px}" +
      ".rskc{font:700 44px 'IBM Plex Mono',monospace;letter-spacing:.15em;text-align:center;color:#ffc917;padding:14px 0}.rskl{display:flex;flex-direction:column;gap:6px}.rskl input{font:700 30px 'IBM Plex Mono',monospace;letter-spacing:.3em;text-align:center;padding:10px;border-radius:12px}.rske{color:#ff8a80;min-height:18px;margin:6px 0}" +
      ".rsau{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.1);padding-top:8px;margin-top:2px;font:600 13.5px Outfit,sans-serif;color:#cfd9ef}" +
      ".rsau input{-webkit-appearance:none;appearance:none;flex:none;width:46px;height:27px;border-radius:99px;background:#2a3555;border:1px solid #33416a;position:relative;cursor:pointer;margin:0}.rsau input::after{content:'';position:absolute;top:3px;left:3px;width:19px;height:19px;border-radius:50%;background:#fff;transition:transform .15s}" +
      ".rsau input:checked{background:#3ee0a1;border-color:#3ee0a1}.rsau input:checked::after{transform:translateX(19px)}@media(prefers-reduced-motion:reduce){.rsau input::after{transition:none}}" +
      ".apl{display:inline-block;margin-left:7px;font:800 10.5px Outfit,sans-serif;background:rgba(62,224,161,.16);color:#7ff0bf;border:1px solid rgba(62,224,161,.45);border-radius:6px;padding:1px 6px;vertical-align:2px}" +
      "#rsat{position:fixed;left:12px;right:12px;top:12px;z-index:80;max-width:520px;margin:0 auto;display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:16px;background:#0f2a22;border:1px solid rgba(62,224,161,.55);box-shadow:0 18px 40px rgba(0,0,0,.6);font-family:Outfit,sans-serif}" +
      "#rsat b{display:block;font-size:15px}#rsat span{flex:1;font-size:13.5px;line-height:1.3}#rsat button{flex:none;font:700 13px Outfit,sans-serif;color:#eef3fc;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);border-radius:10px;padding:8px 11px;cursor:pointer}" +
      ".rsr b{font:600 30px var(--mono);display:block;line-height:1.1}.rsr small{color:#a9bbe2;font-size:12.5px}";
    document.head.appendChild(st);
    const main = document.querySelector("main"), n = document.createElement("div"); n.id = "rsn"; n.className = "hid"; n.setAttribute("aria-live", "polite"); main.insertBefore(n, main.firstChild);
    const s = document.createElement("section"); s.id = "rs"; s.className = "fld hid"; s.style.gap = "10px"; main.insertBefore(s, $("ov"));
    const b = document.createElement("div"); b.id = "rsb"; b.className = "board rsb hid"; $("cur").after(b);
    const sh = document.createElement("div"); sh.className = "sh"; sh.id = "rsh";
    sh.innerHTML = '<div class="bd" data-rx></div><div class="pn" role="dialog" aria-modal="true" aria-labelledby="rsht"><div class="grab"></div><div class="shh"><h3 id="rsht"></h3><button type="button" class="shx" data-rx>✕</button></div><div id="rshb" class="fld" style="gap:10px"></div></div>';
    document.body.appendChild(sh);
    sh.addEventListener("click", sheetClick);
    b.addEventListener("change", (e) => { if (e.target.id === "rsauc") { S.aoff = !e.target.checked; save(); if (!S.aoff) autoTick(); } });
    n.addEventListener("click", noteClick); s.addEventListener("click", noteClick);
  }
  function hasPend(v) { return v && v.pend && v.pend.st === "open" && v.pend.items; }
  const isRit = (i) => i.k === "rit" || i.k === "ps" || i.k === "ns"; // ps = passagieren (meerijden); ns = echte trein (treinposities)
  /* bt = bus, tram, metro of veer (echte OV, altijd passagieren) */
  const BTL = { bus: ["Bus", "Bus"], tram: ["Tram", "Tram"], metro: ["Metro", "Métro"], veer: ["Veer", "Bateau"] };
  const btL = (i) => (BTL[i.bt] || BTL.bus)[lang === "fr" ? 1 : 0];
  const opTag = (i) => HS.opNaam(i.op) || (i.bt ? btL(i) : "NS");
  const ritLab = (i) => i.bt ? btL(i) + " " + i.nr : i.nr;
  function begOf(v) { return hasPend(v) && "beg" in v.pend ? v.pend.beg : v.beg; }
  function endOf(v) { return hasPend(v) && "end" in v.pend ? v.pend.end : v.end; }
  const bn = (x) => (x ? (lang === "fr" ? x.anf || x.an : x.an) : "");
  function nextRit(items) { const now = Date.now(); return (items || []).find((i) => isRit(i) && i.t0 > now - 6e4) || null; }
  /* uitstaptijd: gepland, met +n als de trein daar later aankomt */
  const late = (i) => (window.HSRitStatus && HSRitStatus.late && HSRitStatus.late(i)) || 0;
  const uitT = (i) => (late(i) ? "<i class='rslt'>+" + late(i) + "</i> " : "") + hm(i.t1);
  /* de rit waarin je nu zit: de laatste overstap (of je begintrein) is een rit uit je dienst */
  function nuRit(items) {
    const L = S.on && !S.p && typeof curLeg === "function" ? curLeg() : null, now = Date.now(); if (!L || !L.s) return null;
    const e = L.i >= 0 ? S.log[L.i] : null, k = e ? e.pr : S.trk, cijf = (s) => String(s || "").split("→")[0].replace(/\D/g, "");
    return (items || []).find((i) => isRit(i) && i.t0 <= now + 15 * 6e4 && i.t1 + late(i) * 6e4 > now - 5 * 6e4 && (k ? k === i.k + "|" + (i.nr || "") + "|" + i.t0 : !!cijf(i.nr) && cijf(L.s).endsWith(cijf(i.nr)) && Math.abs(L.t - i.t0) < 30 * 6e4)) || null;
  }
  function li(i, cls, tag) {
    const x = t(), sub = isRit(i) ? esc(nm(i) + " → " + nm(i, true)) + (i.sp ? " · <span>" + esc((i.bt ? (lang === "fr" ? "quai" : "perron") : x.sp) + " " + i.sp) + "</span>" : "") + (i.k === "ps" || i.pg ? " · <span>" + esc(i.bt ? (lang === "fr" ? "en voyageur" : "als reiziger") : x.meers) + "</span>" : "") + (i.k === "ns" && i.mat ? " · " + esc(i.mat) : "") : i.k === "pz" ? esc((nm(i) ? nm(i) + " · " : "") + Math.round((i.t1 - i.t0) / 6e4) + " min") : esc(nm(i)) + " · <span>" + esc(x.tot + " " + hm(i.t1)) + "</span>";
    const ti = isRit(i) ? i.bt ? ritLab(i) : (i.c && i.c !== "HST" ? i.c + " " : i.c === "HST" ? (lang === "fr" ? "TGV " : "HST ") : "") + i.nr : i.k === "pz" ? x.pz : x.res;
    return "<li class='" + cls + (i.k === "ps" ? " ps" : i.bt ? " nsr btr" : i.k === "ns" ? " nsr" : "") + (isRit(i) ? " ab" + (cls.indexOf("old") < 0 && late(i) ? " abl" : "") : "") + "'><b>" + esc(ti) + (i.k === "ps" || i.pg ? "<span class='pt'>" + esc(x.meer) + "</span>" : "") + (i.k === "ns" ? "<span class='pt nst' title='" + esc(i.op || "") + "'>" + esc(opTag(i)) + "</span>" : "") + (tag ? "<span class='nk'>" + esc(tag) + "</span>" : "") + (window.HSRitStatus && cls.indexOf("old") < 0 ? HSRitStatus.lab(i) : "") + "</b><small>" + sub + (window.HSRitStatus && cls.indexOf("old") < 0 && HSRitStatus.why(i) ? "<span class='rsw'>" + esc(HSRitStatus.why(i)) + "</span>" : "") + "</small><span class='tm'>" + hm(i.t0) + (isRit(i) ? "<u title='" + esc(x.uit) + "'>" + (cls.indexOf("old") < 0 ? uitT(i) : hm(i.t1)) + "</u>" : "") + "</span></li>";
  }
  function list(v) {
    const now = Date.now(), J = JSON.stringify, chg = hasPend(v), cur = v.items, nw = chg ? v.pend.items : cur, oldS = cur.map(J), nwS = nw.map(J), nx = nextRit(cur);
    let out = []; const seen = new Set();
    nw.forEach((i) => { // oude onderdelen die verdwijnen staan doorgestreept vlak voor hun vervanger
      if (chg) cur.forEach((o, k) => { if (!seen.has(k) && nwS.indexOf(J(o)) < 0 && o.t0 <= i.t0) { seen.add(k); out.push(li(o, "old")); } });
      const isNew = chg && oldS.indexOf(J(i)) < 0, cls = (i.t1 < now ? "dn " : "") + (i.k === "pz" ? "p " : "") + (isNew ? "ch " : "") + (!chg && nx && J(nx) === J(i) ? "nx" : "");
      out.push(li(i, cls.trim(), isNew ? (lang === "fr" ? "nouveau" : "nieuw") : ""));
    });
    if (chg) cur.forEach((o, k) => { if (!seen.has(k) && nwS.indexOf(J(o)) < 0) out.push(li(o, "old")); });
    const e = (chg ? nw : cur)[(chg ? nw : cur).length - 1], B = begOf(v), E = endOf(v);
    if (B) out.unshift("<li class='be" + (B.t < now ? " dn" : "") + "'><b>" + esc(t().aan) + "</b><small>" + esc(bn(B)) + "</small><span class='tm'>" + hm(B.t) + "</span></li>");
    out.push(E ? "<li class='be" + (E.t < now ? " dn" : "") + (chg && v.end && v.end.an !== E.an ? " ch" : "") + "'><b>" + esc(t().uitd) + "</b><small>" + esc(bn(E)) + "</small><span class='tm'>" + hm(E.t) + "</span></li>"
      : "<li class='" + (e.t1 < now ? "dn" : "") + "'><b>" + esc(t().end) + "</b><small>" + esc(nm(e, true)) + "</small><span class='tm'>" + hm(e.t1) + "</span></li>");
    return "<ul class='rsl'>" + out.join("") + "</ul>";
  }
  function note(v) {
    const x = t(), now = Date.now(), p = v.pend, q = v.req;
    if (hasPend(v)) {
      const J = JSON.stringify, os = v.items.map(J), ns = p.items.map(J), gone = v.items.filter((i) => ns.indexOf(J(i)) < 0 && i.t1 > now), add = p.items.filter((i) => os.indexOf(J(i)) < 0);
      const row = (i, o) => "<div" + (o ? " class='o'" : "") + "><span class='tm'>" + hm(i.t0) + "</span><span>" + (o ? "" : "<b>") + esc(isRit(i) ? i.nr + " " + nm(i) + " → " + nm(i, true) + " " + hm(i.t1) : i.k === "pz" ? x.pz + (nm(i) ? " · " + nm(i) : "") : x.res + " · " + nm(i)) + (o ? "" : "</b>") + (!o && i.sp ? " · " + esc(x.sp + " " + i.sp) : "") + "</span></div>";
      const E0 = v.end, E1 = "end" in p ? p.end : v.end, endRow = E1 && (!E0 || E0.an !== E1.an || E0.t !== E1.t) ? "<div><span class='tm'>" + hm(E1.t) + "</span><span><b>" + esc(f(x.endc, { a: bn(E0) || "–", b: bn(E1) })) + "</b></span></div>" : "";
      return "<div class='ntc y anim'><div class='hd'><span class='ic'>🔁</span><div><b>" + esc(x.chg) + "</b><small><span>" + esc(x.by) + "</span> · " + hm(p.t) + "</small></div></div>" +
        (p.x ? "<div style='font-size:14px'><span>" + esc(x.note) + "</span>: " + esc(p.x) + "</div>" : "") + "<div class='swp'>" + gone.map((i) => row(i, 1)).join("") + add.map((i) => row(i, 0)).join("") + endRow + "</div>" +
        "<div class='r2b'><button type='button' class='pbtn blue' data-rk='ok'>" + esc(x.ok) + "</button><button type='button' class='pbtn redb' data-rk='nok'>" + esc(x.nok) + "</button></div></div>";
    }
    if (q && q.st === "open") {
      if (now > q.fb) return "<div class='ntc a'><div class='hd'><span class='ic'>↩️</span><div><b>" + esc(x.fbk) + "</b><small><span>" + esc((x.R[q.why] || x.R.anders)[0]) + "</span> · " + hm(q.t) + "</small></div></div></div>";
      return "<div class='ntc b'><div class='hd'><span class='ic'>📣</span><div><b><span>" + esc(x.open) + "</span>: <span>" + esc((x.R[q.why] || x.R.anders)[0]) + "</span></b><small><span>" + esc(x.wait) + "</span> · <span>" + esc(f(x.fbt, { t: hm(q.fb) })) + "</span></small></div></div></div>";
    }
    if (p && p.st === "nok") return "<div class='ntc r'><div class='hd'><span class='ic'>✕</span><div><b><span>" + esc(x.nokd) + "</span>: <span>" + esc((x.N[p.why] || x.N.anders)[0]) + "</span></b><small>" + esc(x.nokds) + "</small></div></div></div>";
    if (q && q.st === "done" && q.keep && now - q.rsp < 30 * 6e4) return "<div class='ntc g'><div class='hd'><span class='ic'>✓</span><div><b>" + esc(x.keep) + "</b><small>" + esc(x.keeps) + "</small></div></div></div>";
    if (p && p.st === "ok" && now - p.at < 10 * 6e4) return "<div class='ntc g'><div class='hd'><span class='ic'>✓</span><div><b>" + esc(x.okd) + "</b><small>" + hm(p.at) + " · <span>" + esc(x.okds) + "</span></small></div></div></div>";
    return "";
  }
  /* planning accepteren (zelfde als Mijn planning in HS-Diensten; de beheerder krijgt een Discord-bericht) */
  /* ---------- gekoppelde collega's (planning, code, ploeg) en zelf koppelen met een code ---------- */
  const FNK = { mc: ["Machinist", "Conducteur"], co: ["Conducteur", "Accompagnateur"], st: ["Station", "Gare"], vl: ["Verkeersleiding", "Régulation"], bv: ["Beveiliging (DSB)", "Sûreté (SSF)"] };
  function kopH(v) {
    if (!v || v.d !== today() || v.vrij) return "";
    const x = t(), K = RS && RS.kop && RS.kop[v.d], fr = lang === "fr";
    let h = "<div class='rskop'><b class='rskh'>👥 <span>" + esc(K && K.met.length ? x.kop : x.kopc) + "</span></b>";
    if (K) h += K.met.map((m) => { const sh = (v.items || []).filter((i) => m.items.some((y) => y.nr && y.nr === i.nr && Math.abs(y.t0 - i.t0) < 6e4)).length, fn = FNK[m.fn] ? FNK[m.fn][fr ? 1 : 0] : "";
      return "<div class='rskm'><span class='rska'>" + esc(m.nm.split(" ").map((w) => w.charAt(0)).join("").slice(0, 2)) + "</span><span><b>" + esc(m.nm) + "</b> · <span>" + esc(fn) + "</span><small><span>" + esc(sh === 1 ? x.ksam1 : sh ? f(x.ksam, { n: sh }) : x.kgeen) + "</span>" +
        (m.st ? " · <span class='" + (m.st.k === "uit" ? "" : "ok") + "'>" + esc(m.st.k === "uit" ? x.uitd2 : x.ind) + "</span>" : "") + "</small></span></div>"; }).join("");
    h += "<div class='rskb'><button type='button' class='pbtn' data-rk='kc'>🔢 <span>" + esc(x.kcs) + "</span></button><button type='button' class='pbtn' data-rk='kj'>⌨️ <span>" + esc(x.kji) + "</span></button>" +
      (K && K.met.length ? "<button type='button' class='pbtn' data-rk='ko'><span>" + esc(x.kont) + "</span></button>" : "") + "</div></div>";
    return h;
  }
  /* zelf aanhaken (geen dienst vandaag): koppelen met een code, dan een aanvraag bij de bijsturing */
  function haakH() {
    const x = t(), q = RS && RS.haak, K = RS && RS.kop && RS.kop[today()];
    if (q && q.d === today() && q.st === "open") return "<div class='rskop rshk'><b class='rskh'>⏳ <span>" + esc(x.hk) + "</span></b><p class='rshkp'>" + esc(f(x.hkopen, { n: q.bnm, nr: ((q.c && !String(q.nr).startsWith(q.c) ? q.c + " " : "") + q.nr).trim(), t: hm(q.t0), s: lang === "fr" ? q.anf || q.an : q.an })) + "</p><div class='rskb'><button type='button' class='pbtn' data-rk='hw'>" + esc(x.hkw) + "</button></div></div>";
    return "<div class='rskop rshk'><b class='rskh'>🔗 <span>" + esc(x.hk) + "</span></b>" + (q && q.d === today() && q.st === "nee" ? "<p class='rshkp bad'>" + esc(x.hknee) + "</p>" : "") + "<p class='rshkp'>" + esc(x.hks) + "</p>" +
      "<div class='rskb'><button type='button' class='pbtn' data-rk='kj'>⌨️ <span>" + esc(x.kji) + "</span></button>" + (K && K.met.length ? "<button type='button' class='pbtn blue' data-rk='kh'>🔗 <span>" + esc(x.hka) + "</span></button>" : "") + "</div></div>";
  }
  function haakLoad() { HKO = null; sheetDraw(); api({ op: "haak" }).then((j) => { if (SHM !== "kh") return; HKO = j && j.ok ? j : { opties: [], err: 1 }; if (j && j.error === "heb") { shClose("rsh"); SHM = ""; toast(t().hkheb); return; } sheetDraw(); }).catch(() => { HKO = { opties: [], err: 1 }; sheetDraw(); }); }
  function acc(v) {
    if (!v || hasPend(v)) return "";
    if (v.bev) return "<p class='rsacd'>✓ <span>" + esc(t().accd) + "</span> · " + hm(v.bev.t) + "</p>";
    return "<button type='button' class='pbtn w rsacc' data-rk='bev' data-d='" + esc(v.d) + "'><span aria-hidden='true'>✅</span> <span>" + esc(t().acc) + "</span></button>";
  }
  function bell() {
    const x = t(); if (!RS) return "";
    return "<button type='button' class='pbtn w' data-rk='push' aria-pressed='" + !!PU + "'><span aria-hidden='true'>" + (PU ? "🔔" : "🔕") + "</span> <span>" + esc(x.pu) + "</span>: <span>" + esc(PU ? x.puon : x.puoff) + "</span></button>" +
      (PUMSG ? "<div class='gi' role='status'>" + esc(PUMSG) + "</div>" : "");
  }
  function draw() {
    nodes(); const x = t(), v = cur(), m = later(), N = $("rsn"), R = $("rs"), B = $("rsb");
    const vbox = (w, dag) => { const nx = w === v && m && !m.vrij && m.items && m.items[0] ? f(x.nxd, { t: hm(m.beg ? m.beg.t : m.items[0].t0), s: m.beg ? bn(m.beg) : nm(m.items[0]) }) : "";
      return "<div class='rsvrij" + (w.vrij === "verlof" ? " l" : "") + "'><b><span>" + esc(dag ? (w.vrij === "verlof" ? x.vl : x.vr) : (w.vrij === "verlof" ? x.mvl : x.mvr)) + "</span> 🌿</b>" + (w.vx ? "<small>“" + esc(w.vx) + "”</small>" : "") + (nx ? "<small>" + esc(nx) + "</small>" : "") + "</div>"; };
    if ((v && v.vrij) || (!v && m && m.vrij && !S.on)) { N.classList.add("hid"); B.classList.add("hid"); const main = document.querySelector("main");
      R.innerHTML = vbox(v && v.vrij ? v : m, !!(v && v.vrij)) + bell(); R.classList.remove("hid"); main.insertBefore(R, S.on ? $("ov") : $("fm")); return; }
    if (!v) {
      N.classList.add("hid"); B.classList.add("hid");
      const main = document.querySelector("main");
      if (m && !S.on) { const i0 = m.items[0]; R.innerHTML = "<div class='lh'><h2>" + esc(x.jdm) + "</h2><small>" + hm(i0.t0) + " – " + hm(m.items[m.items.length - 1].t1) + "</small></div>" + list(m) + acc(m) + bell(); R.classList.remove("hid"); main.insertBefore(R, $("fm")); }
      else if (RS) { R.innerHTML = "<div class='lh'><h2>" + esc(x.jd) + "</h2><small>" + esc(x.none) + "</small></div>" + haakH() + bell(); R.classList.remove("hid"); main.insertBefore(R, S.on ? $("ov") : $("fm")); }
      else { R.innerHTML = ""; R.classList.add("hid"); }
      return;
    }
    const nh = rvKaart(v) + note(v); N.innerHTML = nh; N.classList.toggle("hid", !nh);
    const I = v.items, nx = nextRit(I), qo = v.req && v.req.st === "open";
    R.innerHTML = (window.HSRitStatus && !(nx && window.HSRijdt && HSRijdt.vraag(nx)) && !(qo && Date.now() <= v.req.fb) ? HSRitStatus.alert(nx) : "") + "<div class='lh'><h2>" + esc(x.jd) + "</h2><small>" + hm(v.beg ? v.beg.t : I[0].t0) + " – " + hm(v.end ? v.end.t : I[I.length - 1].t1) + " · <span>" + esc(x.by) + "</span></small></div>" + list(v) + acc(v) + kopH(v) +
      (qo && Date.now() <= v.req.fb ? "" : "<button type='button' class='pbtn w' data-rk='ask'><span aria-hidden='true'>🔁</span> <span>" + esc(x.ask) + "</span></button>") + bell();
    R.classList.remove("hid");
    // dienst nog niet begonnen: hij staat dan bovenaan, anders onder de dienstkaart
    const main = document.querySelector("main"); if (S.on) main.insertBefore(R, $("ov")); else main.insertBefore(R, $("fm"));
    const Ev = v.end;
    const sw = "<label class='rsau'><span>" + esc(x.au) + "</span><input type='checkbox' id='rsauc'" + (S.aoff ? "" : " checked") + "></label>";
    const nu = nuRit(I), nuH = nu ? "<small>" + esc(x.uit) + "</small><span class='t'>" + uitT(nu) + "</span><span class='d'>" + esc(nm(nu, true)) + "</span><span class='p'>" + esc(nu.sp2 || "") + "</span>" : "";
    if (nx && nx !== nu && S.on) { B.innerHTML = nuH + "<small><span>" + esc(x.nx) + "</span> · <span>" + esc(f(x.uitt, { t: hm(nx.t1) })) + "</span></small><span class='t'>" + hm(nx.t0) + "</span><span class='d'>" + esc(ritLab(nx) + " " + nm(nx, true) + (nx.k === "ps" || nx.pg ? " · " + x.meer : "")) + "</span><span class='p'>" + esc(nx.sp || "") + "</span>" + sw; B.classList.remove("hid"); }
    else if (Ev && S.on && Ev.t > Date.now() - 36e5) { B.innerHTML = nuH + "<small>" + esc(x.nxu) + "</small><span class='t'>" + hm(Ev.t) + "</span><span class='d'>" + esc(bn(Ev)) + "</span><span class='p'>■</span>"; B.classList.remove("hid"); }
    else if (nuH) { B.innerHTML = nuH; B.classList.remove("hid"); }
    else B.classList.add("hid");
    if (!S.on && I[0] && $("s0") && !$("s0").value && document.activeElement !== $("s0")) { const i0 = I.find((i) => i.k === "rit") || I[0]; $("s0").value = v.beg ? bn(v.beg) : nm(i0); }
    if (SHM === "sent") sheetDraw();
    if (window.HSRitStatus && S.on) { const b = HSRitStatus.brief(nx), o = JSON.stringify(S.nx || null), n = JSON.stringify(b); if (o !== n) { S.nx = b; try { save(); } catch (e) {} } }
  }

  /* ---------- acties ---------- */
  function noteClick(e) {
    const b = e.target.closest("[data-rk]"); if (!b || BUSY) return; const k = b.dataset.rk, v = cur();
    if (k === "push") { pushToggle(b); return; }
    if (k === "rv") { rvGo(b.dataset.rv); return; }
    if (k === "kc") { BUSY = true; b.disabled = true; api({ op: "kcode" }).then((j) => { BUSY = false; b.disabled = false; if (!j.ok) { toast(t().err); return; } KC = j; SHM = "kc"; sheetDraw(); shOpen("rsh"); }).catch(() => { BUSY = false; b.disabled = false; toast(t().err); }); return; }
    if (k === "kh") { SHM = "kh"; shOpen("rsh"); haakLoad(); return; }
    if (k === "hw") { BUSY = true; b.disabled = true; api({ op: "haakweg" }).then((j) => { BUSY = false; toast(j.ok ? t().hkweg : t().err); load(); }).catch(() => { BUSY = false; toast(t().err); draw(); }); return; }
    if (k === "kj") { SHM = "kj"; KJE = ""; sheetDraw(); shOpen("rsh"); setTimeout(() => { const i = $("rskji"); if (i) i.focus(); }, 60); return; }
    if (k === "ko") { BUSY = true; b.disabled = true; api({ op: "ontkop", d: today() }).then((j) => { BUSY = false; if (j.ok) { toast(t().kontd); load(); } else { toast(t().err); draw(); } }).catch(() => { BUSY = false; toast(t().err); draw(); }); return; }
    if (k === "bev") { BUSY = true; b.disabled = true; api({ op: "bev", d: b.dataset.d }).then((j) => { BUSY = false; if (j.ok) { RS.list = RS.list.map((d) => (d.d === j.dienst.d ? j.dienst : d)); if (typeof buzz === "function") buzz(30); draw(); } else { toast(t().err); load(); } }).catch(() => { BUSY = false; toast(t().err); draw(); }); return; }
    if (!v) return;
    if (k === "ok") { BUSY = true; b.disabled = true; api({ op: "ack", ok: true }).then((j) => { BUSY = false; if (j.ok) { RS.list = RS.list.map((d) => (d.d === j.dienst.d ? j.dienst : d)); if (typeof buzz === "function") buzz(30); draw(); } else { toast(t().err); load(); } }).catch(() => { BUSY = false; toast(t().err); draw(); }); }
    else if (k === "nok") { SHM = "nok"; WHYK = ""; sheetDraw(); shOpen("rsh"); }
    else if (k === "ask") { SHM = "ask"; WHYK = ""; sheetDraw(); shOpen("rsh"); }
  }
  function where(v) { const L = typeof curLeg === "function" ? curLeg() : null, nx = nextRit(v.items); return { st: (L && (L.off || L.at)) || S.troff || S.s0 || "", tr: (L && L.s) || S.tr || "", nx: nx ? ritLab(nx) + " " + hm(nx.t0) : "" }; }
  function sheetDraw() {
    const x = t(), v = cur(), H = $("rshb"); if (!H || (!v && !/^(kj|kc|kh)$/.test(SHM))) return;
    if (SHM === "kh") { $("rsht").textContent = x.hk;
      if (!HKO) { H.innerHTML = "<p class='mu'>" + esc(x.hkld) + "</p>"; return; }
      const O = HKO.opties || [], fr = lang === "fr";
      H.innerHTML = (O.length ? O.map((o) => "<div class='rshko'><b>" + esc(o.nm) + "</b><label class='rskl'><span>" + esc(x.hkv) + "</span><select data-hkv='" + esc(o.pid) + "'>" + o.ritten.map((r) => "<option value='" + r.van + "'>" + esc(hm(r.t0) + " · " + ((r.c && !String(r.nr).startsWith(r.c) ? r.c + " " : "") + r.nr).trim() + " · " + (fr ? r.anf || r.an : r.an) + " → " + (fr ? r.bnf || r.bn : r.bn)) + "</option>").join("") + "</select></label>" +
        "<button type='button' class='pbtn blue w' data-khs='" + esc(o.pid) + "'>" + esc(x.hksend) + "</button></div>").join("") : "<p class='mu'>" + esc(RS && RS.kop && RS.kop[today()] && RS.kop[today()].met.length ? x.hkgeen : x.hkkop) + "</p>") +
        "<p class='rske' id='rske' role='alert'></p><button type='button' class='pbtn w' data-rx>" + esc(x.close) + "</button>"; return; }
    const opt = (k, a) => "<button type='button' class='opt' data-rw='" + k + "'" + (WHYK === k ? " style='border-color:var(--ok)'" : "") + "><span class='ic' aria-hidden='true'>" + IC[k] + "</span><span><b>" + esc(a[0]) + "</b><small>" + esc(a[1]) + "</small></span></button>";
    if (SHM === "kc") { $("rsht").textContent = x.kcs; const left = KC ? Math.max(0, KC.exp - Date.now()) : 0;
      H.innerHTML = "<div class='rskc' aria-live='polite'>" + esc(KC && left ? KC.code.split("").join(" ") : "– – – –") + "</div><div class='lnkb'><span>" + esc(x.kgeld) + "</span></div><button type='button' class='pbtn w' data-rx>" + esc(x.close) + "</button>"; return; }
    if (SHM === "kj") { $("rsht").textContent = x.kji;
      H.innerHTML = "<label class='rskl'><span>" + esc(x.kcode) + "</span><input id='rskji' inputmode='numeric' pattern='[0-9]*' maxlength='4' autocomplete='one-time-code' value='" + esc(KJE) + "'></label>" + (KJE === "!" ? "" : "") +
        "<p class='rske' id='rske' role='alert'></p><button type='button' class='pbtn w' data-kj>" + esc(x.kjn) + "</button>"; return; }
    if (SHM === "sent") {
      const q = v.req; $("rsht").textContent = x.sent; if (!q) { H.innerHTML = ""; return; }
      const left = Math.max(0, q.fb - Date.now()), all = Math.max(1, q.fb - q.t), mm = Math.floor(left / 6e4), ss = Math.floor(left / 1000) % 60;
      H.innerHTML = "<div class='rsr'><svg viewBox='0 0 84 84' aria-hidden='true'><circle class='bg' cx='42' cy='42' r='32'/><circle class='fg' cx='42' cy='42' r='32' style='stroke-dashoffset:" + (201 * (1 - left / all)).toFixed(1) + "'/></svg><div><b>" + String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0") + "</b><small>" + esc(f(x.fbt, { t: hm(q.fb) })) + "</small></div></div>" +
        "<div class='lnkb'><span>" + esc((x.R[q.why] || x.R.anders)[0]) + "</span>" + (q.x ? " · " + esc(q.x) : "") + ". <span>" + esc(x.fbx) + "</span></div><button type='button' class='pbtn w' data-rx>" + esc(x.close) + "</button>";
      return;
    }
    const nok = SHM === "nok", Lst = nok ? x.N : x.R, w = where(v);
    $("rsht").textContent = nok ? x.why : x.ask;
    H.innerHTML = (nok ? "" : "<p class='mu' style='margin:-6px 0 0'>" + esc(x.asks) + "</p>") + Object.keys(Lst).map((k) => opt(k, Lst[k])).join("") +
      (WHYK === "anders" ? "<input id='rsx' maxlength='140' placeholder='" + esc(x.anders) + "'><button type='button' class='pbtn blue w' data-rs='1'>" + esc(x.send) + "</button>" : "") +
      (nok ? "<p class='mu' style='margin:0'>" + esc(x.nokw) + "</p>" : "<div class='lnkb'><span>" + esc(x.auto) + "</span>: " + esc([w.st, w.tr, w.nx].filter(Boolean).join(" · ") || "–") + "</div>");
    if (WHYK === "anders") setTimeout(() => { const i = $("rsx"); if (i) i.focus(); }, 30);
  }
  function send() {
    const v = cur(); if (!v || BUSY) return; BUSY = true; const xx = ($("rsx") || {}).value || "";
    const o = SHM === "nok" ? { op: "ack", ok: false, why: WHYK, x: xx } : { op: "req", why: WHYK, x: xx, wh: where(v) };
    api(o).then((j) => { BUSY = false; if (!j.ok) { toast(t().err); load(); shClose("rsh"); return; } RS.list = RS.list.map((d) => (d.d === j.dienst.d ? j.dienst : d));
      if (o.op === "req") { SHM = "sent"; sheetDraw(); } else shClose("rsh"); if (typeof buzz === "function") buzz(30); draw(); })
      .catch(() => { BUSY = false; toast(t().err); });
  }
  function sheetClick(e) {
    if (e.target.closest("[data-rx]")) { shClose("rsh"); SHM = ""; return; }
    const u = e.target.closest("[data-ue]");
    if (u) { const k = u.dataset.ue; if (k === "go") { shClose("rsh"); SHM = ""; if (typeof render === "function") render(); }
      else if (k === "here") { shClose("rsh"); SHM = ""; UEOK = true; endDienst(); }
      else { SHM = "ask"; WHYK = ""; sheetDraw(); } return; }
    if (e.target.closest("[data-kj]")) { const i = $("rskji"), c = i ? i.value.replace(/\D/g, "") : "", E = $("rske"); if (c.length !== 4) { if (E) E.textContent = t().kfout; return; }
      api({ op: "kjoin", code: c }).then((j) => { if (j.ok) { toast(f(t().kok, { n: j.met.nm })); if (typeof buzz === "function") buzz(30); load();
          if (!cur()) { SHM = "kh"; haakLoad(); } else { shClose("rsh"); SHM = ""; } return; }
        if (E) E.textContent = j.error === "zelf" ? t().kzelf : j.error === "veel" ? t().kveel : t().kfout; }).catch(() => { if (E) E.textContent = t().err; }); return; }
    const hs = e.target.closest("[data-khs]");
    if (hs) { const bron = hs.dataset.khs, sel = $("rshb").querySelector("[data-hkv='" + bron + "']"), E = $("rske"); hs.disabled = true;
      api({ op: "haak", bron, van: +(sel ? sel.value : -1) }).then((j) => { hs.disabled = false; if (j.ok) { shClose("rsh"); SHM = ""; toast(t().hkok); if (typeof buzz === "function") buzz(30); load(); return; }
        if (j.error === "heb") { shClose("rsh"); SHM = ""; toast(t().hkheb); load(); return; } if (E) E.textContent = t().err; haakLoad(); }).catch(() => { hs.disabled = false; if (E) E.textContent = t().err; }); return; }
    const b = e.target.closest("[data-rw],[data-rs]"); if (!b) return;
    if (b.dataset.rs) { send(); return; }
    WHYK = b.dataset.rw; if (WHYK === "anders") { sheetDraw(); return; } send();
  }

  /* ---------- meldingen over je dienst (Web Push via sw.js; hetzelfde abonnement als Mijn HS, de Worker koppelt het aan je personeelsnummer) ---------- */
  const PUOK = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
  const ulang = () => (window.HS && HS.langCode ? HS.langCode() : lang);
  function pushInit() {
    if (!PUOK() || !psTok()) return;
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.ready.then((g) => g.pushManager.getSubscription()).then((s) => { PUSUB = s; if (!s) { PU = false; draw(); return; }
      return api({ op: "pstat", endpoint: s.endpoint }).then((j) => { PU = !!(j && j.on); draw();
        let L = ""; try { L = localStorage.getItem("hs_rs_pl") || ""; } catch (e) {} if (PU && L !== ulang()) api({ op: "psub", sub: s.toJSON(), lang: ulang() }).then(() => { try { localStorage.setItem("hs_rs_pl", ulang()); } catch (e) {} }); }); }).catch(() => {});
  }
  function pushToggle(b) {
    const x = t(), ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!PUOK()) { PUMSG = ios ? x.puios : x.puno; draw(); return; }
    b.disabled = true; BUSY = true;
    const done = (on, msg) => { BUSY = false; PU = on; PUMSG = msg || ""; draw(); if (!msg) toast(on ? x.puy : x.pun); };
    if (PU) { api({ op: "psub", endpoint: PUSUB && PUSUB.endpoint, sub: PUSUB && PUSUB.toJSON(), uit: true }).then(() => done(false), () => done(true, x.puerr)); return; }
    Notification.requestPermission().then((p) => { if (p !== "granted") throw "denied";
      return navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then((g) => g.pushManager.getSubscription().then((s) => s || fetch(API + "?push=key").then((r) => r.json()).then((j) => {
        if (!j.ok) throw 0; let k = j.k.replace(/-/g, "+").replace(/_/g, "/"); k += "===".slice((k.length + 3) % 4); const raw = atob(k), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
        return g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u }); }))); })
      .then((s) => { PUSUB = s; return api({ op: "psub", sub: s.toJSON(), lang: ulang(), test: true }); })
      .then((j) => { if (!j || !j.ok) throw 0; try { localStorage.setItem("hs_rs_pl", ulang()); } catch (e) {} done(true); })
      .catch((e) => done(false, e === "denied" ? x.publ : x.puerr));
  }
  /* tik op een melding: HS In dienst opent op #dienst → naar de melding of je dienst scrollen */
  function toHash() { if (location.hash === "#keuze") { RVH = true; load(); return; } if (location.hash !== "#dienst") return; load(); setTimeout(() => { const n = $("rsn"), r = $("rs"), el = n && !n.classList.contains("hid") ? n : r && !r.classList.contains("hid") ? r : null; if (el) el.scrollIntoView({ block: "start", behavior: RM() ? "auto" : "smooth" }); }, 700); }
  addEventListener("hashchange", toHash);

  /* ---------- uit dienst: op het geplande eindstation? ---------- */
  function here() { const L = typeof curLeg === "function" ? curLeg() : null; return (L && (L.off || L.at)) || S.troff || S.s0 || ""; }
  let UEOK = false;
  function ueDraw(v) {
    const x = t(), E = v.end, h = here(), ps = (v.items || []).find((i) => i.k === "ps" && i.t0 > Date.now() - 6e4 && (i.b === E.a || i.bn === E.an));
    $("rsht").textContent = f(x.ue, { s: bn(E) });
    const o = (k, ic, b, sm) => "<button type='button' class='opt' data-ue='" + k + "'><span class='ic' aria-hidden='true'>" + ic + "</span><span><b>" + esc(b) + "</b><small>" + esc(sm) + "</small></span></button>";
    $("rshb").innerHTML = "<p class='mu' style='margin:-6px 0 0'>" + esc(f(x.ues, { h: h || "?", t: hm(E.t), s: bn(E) })) + "</p>" +
      o("go", "🚆", f(x.ue1, { s: bn(E) }), ps ? f(x.ue1s, { nr: ps.nr, t: hm(ps.t0), sp: ps.sp || "–" }) : x.ue1n) + o("here", "📍", f(x.ue2, { h: h || "?" }), f(x.ue2s, { h: h || "?" })) + o("ask", "🔁", x.ask, x.ue3s);
  }
  function uitLog() { const v = cur(); if (v && psTok()) api({ op: "uit", st: here() }).catch(() => {}); }
  if (typeof endDienst === "function") { const e0 = endDienst; endDienst = function () { // eslint-disable-line no-global-assign
    const v = cur(), E = v && v.end, h = here().trim().toLowerCase();
    if (!UEOK && E && h && h !== String(E.an || "").toLowerCase() && h !== String(E.anf || "").toLowerCase()) { cf = 0; SHM = "ue"; ueDraw(v); shOpen("rsh"); return; }
    UEOK = false; uitLog(); return e0.apply(this, arguments); }; }

  /* ---------- stand doorgeven voor "Wie is waar" (HS-Diensten): alleen als je dienst hebt en ingelogd bent, geen locatie ---------- */
  let SSIG = "", SBUSY = false;
  function standOf() {
    if (!S.on) return null;
    const L = typeof curLeg === "function" ? curLeg() : null;
    if (S.p) return { k: "pz", st: (L && (L.off || L.at)) || S.troff || S.s0 || "" };
    if (L && L.s && !L.off) return { k: "rit", tr: L.s, st: L.at || S.s0 || "" };
    if (L && L.s && L.off) return { k: "in", st: L.off };
    return { k: "in", st: S.s0 || "" };
  }
  function standSync() {
    const v = cur(), o = standOf(); if (!v || !o || !psTok() || SBUSY) return;
    const sig = JSON.stringify(o); if (sig === SSIG) return;
    SBUSY = true; api(Object.assign({ op: "stand" }, o)).then((j) => { if (j && j.ok) SSIG = sig; }).catch(() => {}).then(() => { SBUSY = false; });
  }

  /* ---------- aansluiten op de pagina ---------- */
  const r0 = render; render = function () { r0.apply(this, arguments); try { draw(); } catch (e) {} try { standSync(); } catch (e) {} }; // eslint-disable-line no-global-assign
  load(); pushInit(); toHash();
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  setInterval(() => { const v = cur(); if (v && (v.req || SHM === "sent")) { if (SHM === "sent") sheetDraw(); draw(); } }, 1000 * 15);
  addEventListener("focus", load); document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
  if (window.HSDienst) HSDienst.onChange(load);
  /* ---------- Overstappen volgens planning (variant A: helemaal automatisch, met Ongedaan) ----------
     In dienst en de schakelaar aan (S.aoff niet gezet): op de vertrektijd van elke volgende rit uit je dienst van vandaag komt de overstap
     in je logboek (geplande tijd, trein, opstap- en uitstapstation), ook als de app dicht was. Een pauze uit de planning start en stopt vanzelf.
     Nooit dubbel: een rit is "gedaan" als je hem zelf al logde (overstap binnen 10 minuten van de vertrektijd) of als het je begintrein is.
     Ongedaan gemaakt = komt niet terug (S.apx). Een bijsturing telt pas na je akkoord (tot dan staat de oude dienst in v.items). */
  const RIDE = (i) => i.k === "rit" || i.k === "ps" || i.k === "ns";
  const akey = (i) => i.k + "|" + (i.nr || "") + "|" + i.t0;
  const alab = (i) => { const c = i.c === "HST" && lang !== "nl" ? "TGV" : i.c || ""; return ((c + " " + (i.nr || "")).trim() + " → " + nm(i, true)).trim(); };
  function aToast(title, sub, key) {
    let n = $("rsat"); if (!n) { n = document.createElement("div"); n.id = "rsat"; n.setAttribute("role", "status"); document.body.appendChild(n); }
    n.innerHTML = "<span aria-hidden='true' style='flex:none;font-size:22px'>🔁</span><span><b>" + esc(title) + "</b>" + esc(sub) + "</span><button type='button'>" + esc(t().undo) + "</button>";
    n.querySelector("button").onclick = () => { aUndo(key); n.remove(); };
    clearTimeout(aToast.t); aToast.t = setTimeout(() => { if (n.parentNode) n.remove(); }, 12000);
  }
  function aUndo(key) {
    S.apx = (S.apx || []).concat(key);
    const i = S.log.findIndex((e) => e.pr === key); if (i >= 0) { const e = S.log[i]; if (e.pz) S.pt = Math.max(0, (S.pt || 0) - e.pz); S.log.splice(i, 1); }
    if (S.pak === key && S.p) { S.p = 0; S.pak = ""; }
    if (S.trk === key) { S.tr = ""; S.troff = ""; S.trk = ""; }
    save(); render(); toast(t().aun);
  }
  function autoTick() {
    try {
      if (!S || !S.on || S.aoff) return; const v = cur(); if (!v || v.vrij || !(v.items || []).length) return;
      const now = Date.now(), start = +S.t || 0, X0 = S.apx || [], I = v.items.slice().sort((a, b) => a.t0 - b.t0); let ch = false, last = null;
      const done = (k) => X0.indexOf(k) >= 0 || S.log.some((e) => e.pr === k);
      I.forEach((i) => {
        const k = akey(i);
        if (RIDE(i)) {
          if (i.t0 > now || i.t0 < start - 3 * 6e4 || done(k)) return;
          const own = S.log.some((e) => !e.pz && !e.pr && Math.abs(e.t - i.t0) <= 10 * 6e4); // zelf al gelogd
          const startTrain = !!S.tr && !S.trk && i.t0 <= start + 10 * 6e4; // je begintrein: vertrok rond het moment dat je je in dienst meldde
          if (own || startTrain) { S.apx = (S.apx || []).concat(k); ch = true; return; }
          if (!S.tr && !S.log.some((e) => !e.pz)) { S.tr = alab(i); S.troff = nm(i, true); S.trk = k; S.apx = (S.apx || []).concat(k); ch = true; last = [t().aud, alab(i) + " · " + hm(i.t0), k]; return; } // eerste trein = geen overstap
          S.log.push({ t: i.t0, s: alab(i), at: nm(i), off: nm(i, true), pr: k }); ch = true; last = [t().aud, alab(i) + " · " + hm(i.t0), k];
        } else if (i.k === "pz") {
          if (i.t0 > now || i.t0 < start - 3 * 6e4) return;
          if (i.t1 <= now) { // pauze helemaal voorbij
            if (S.pak === k && S.p) { const d = Math.max(0, i.t1 - S.p); S.pt = (S.pt || 0) + d; S.log.push({ t: S.p, pz: d, pr: k }); S.p = 0; S.pak = ""; ch = true; last = [t().aupe, hm(i.t1), k]; }
            else if (!done(k) && !S.p && !S.log.some((e) => e.pz && Math.abs(e.t - i.t0) <= 10 * 6e4)) { const d = i.t1 - i.t0; S.pt = (S.pt || 0) + d; S.log.push({ t: i.t0, pz: d, pr: k }); ch = true; last = [t().aup, hm(i.t0) + "–" + hm(i.t1), k]; }
          } else if (!S.p && !done(k) && S.pak !== k && !S.log.some((e) => e.pz && Math.abs(e.t - i.t0) <= 10 * 6e4)) { S.p = i.t0; S.pak = k; ch = true; last = [t().aup, hm(i.t0) + "–" + hm(i.t1), k]; }
        }
      });
      if (ch) { save(); render(); if (last) { aToast(last[0], last[1], last[2]); if (typeof buzz === "function") buzz(15); } }
    } catch (e) { if (window.console) console.warn("auto-overstap", e); }
  }
  setInterval(() => { if (!document.hidden) autoTick(); }, 20000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) autoTick(); });
  const draw0 = draw; draw = function () { draw0(); autoTick(); };
  window.HSRooster = { load, draw: () => draw(), autoTick };
})();
