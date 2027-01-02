/* HS-Diensten – HS-personeel: eigen register met personeelsnummer, naam, functie en of iemand op de trein werkt.
   Los van abonnementen. HS In dienst toont alleen wie 'op de trein' heeft aanstaan.
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. Gebruikt de vormgeving van Abonnementen (klassen ab*). */
(function () {
  "use strict";
  var LIST = null, CUR = null, NEW = false, Q = "", MSG = "", BAD = false, ARM = 0;
  var FN = { mc: ["Machinist", "Conducteur de train"], co: ["Conducteur", "Chef de train"], st: ["Stationsmedewerker", "Employé de gare"], vl: ["Verkeersleiding", "Régulation"], bv: ["Beveiliging (DSB)", "Sûreté (SSF)"], kt: ["Kantoor", "Bureau"], ov: ["Overig", "Autre"] };
  var ORD = ["mc", "co", "st", "vl", "bv", "kt", "ov"];
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : (window.HS && HS.isDE && HS.isDE() ? HS.de(nl) : nl); }
  /* stationsnamen voor de standplaats (uit het HS-net, als dat al geladen is; anders gewoon vrij invullen) */
  function stOpts() { var N = window.HS && HS.net && HS.net.get && HS.net.get(); if (!N) { if (window.HS && !HS.net && !document.getElementById("psnetjs")) { var s = document.createElement("script"); s.id = "psnetjs"; s.src = "hs-net.js?v=20270102a"; s.onload = function () { HS.net.load().then(function () { var d = $("pssl"); if (d) d.innerHTML = stOpts(); }).catch(function () {}); }; document.head.appendChild(s); } return ""; }
    return (N.st || []).map(function (s) { return '<option value="' + esc(F() ? s.nf || s.n : s.n) + '">'; }).join(""); }
  function fnTx(k) { var f = FN[k] || FN.ov; return W(f[0], f[1]); }
  var ST = { actief: ["Login actief", "Connexion active", "#7ff0c3"], uitgenodigd: ["Uitgenodigd", "Invité", "#ffcf70"], uit: ["Login uit", "Connexion désactivée", "#ff8a80"], geen: ["Geen login", "Pas de connexion", "#9fb0cf"] };
  function stTag(a) { var x = ST[a.st] || ST.geen; return '<span style="color:' + x[2] + ';font-weight:700">' + esc(W(x[0], x[1])) + (a.adm ? ' · ' + esc(W("beheerder", "gestionnaire")) : '') + '</span>'; }
  function aapi(o) { o.token = TOK; return fetch(TRAIN_API + "?hsauth=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json(); }); }
  var INV = null;
  function isAdm() { try { return sessionStorage.getItem("hs_role") !== "pers"; } catch (e) { return true; } }
  function api(o) { o.token = TOK; return fetch(TRAIN_API + "?hspers=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json(); }); }
  function errTx(j) {
    var e = j && j.error;
    return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.")
      : e === "piddub" ? W("Dit personeelsnummer bestaat al.", "Ce matricule existe déjà.")
      : e === "pid" ? W("Personeelsnummer: alleen letters, cijfers en streepjes (max. 12).", "Matricule : lettres, chiffres et tirets seulement (12 max.).")
      : e === "naam" ? W("Vul een naam in.", "Indique un nom.")
      : e === "rol" ? W("Alleen de beheerder mag dit.", "Seul le gestionnaire peut faire cela.")
      : e === "self" ? W("Je kunt je eigen login of beheerrechten niet uitzetten.", "Tu ne peux pas désactiver ta propre connexion ni tes droits.")
      : W("Er ging iets mis. Is de Worker bijgewerkt?", "Une erreur s’est produite. Le Worker est-il à jour ?");
  }
  function shell() {
    if ($("psd")) return;
    var st = document.createElement("style");
    st.textContent = "#psd .pstr{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;color:#7ff0c3;background:rgba(62,224,161,.12);border-radius:999px;padding:2px 8px;margin-left:6px}" +
      "#psd .psfn{display:flex;gap:6px;flex-wrap:wrap}#psd .psfn button,#psd .psb{font:inherit;font-size:13.5px;font-weight:600;color:#cfe0ff;background:rgba(77,124,255,.12);border:1px solid rgba(77,124,255,.4);border-radius:10px;padding:8px 12px;cursor:pointer}" +
      "#psd .psfn button[aria-pressed=true]{background:#2b4a85;color:#fff;border-color:#4d7cff}#psd .psb.del{color:#ffb4ad;background:rgba(255,65,54,.1);border-color:rgba(255,65,54,.45)}" +
      "#psd .pssw{display:flex;align-items:center;gap:12px;cursor:pointer;padding:10px 0}#psd .pssw input{position:absolute;opacity:0;pointer-events:none}#psd .pssw i{flex:none;width:46px;height:28px;border-radius:99px;background:#26324f;position:relative;transition:background .2s}" +
      "#psd .pssw i::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s}#psd .pssw input:checked+i{background:#3ee0a1}#psd .pssw input:checked+i::after{transform:translateX(18px)}" +
      "#psd .pslg{border-top:1px solid rgba(255,255,255,.1);padding-top:14px}#psd .psinv{border:1px dashed #2c4581;border-radius:14px;padding:12px;background:#050b1c;display:flex;flex-direction:column;gap:8px;margin-bottom:10px}#psd .psinv code{overflow-wrap:anywhere;font-size:12.5px}" +
      "#psd .pspinw{display:flex;gap:8px;align-items:center;margin-bottom:8px}#psd .pspinw[hidden]{display:none}#psd .pspinw input{width:150px;letter-spacing:.3em}" +
      "#psd .pslog{display:flex;flex-direction:column;gap:6px;margin-top:10px}#psd .pslog>div{display:grid;grid-template-columns:118px minmax(0,1fr);gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.04);font-size:13.5px}#psd .pslog .mono{color:#cfd9ef}" +
      "#psd .pssw input:focus-visible+i{outline:2px solid #8fb0ff;outline-offset:2px}#psd .pssw small{display:block;opacity:.7}#psd .psact{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#psd .abf{margin-bottom:12px}" +
      "#psd .psflt{display:flex;flex-wrap:wrap;gap:6px;padding:0 0 8px}#psd .psflt button{white-space:nowrap}#psd .psflt button{font:inherit;font-size:12.5px;font-weight:600;color:#cfe0ff;background:transparent;border:1px solid rgba(77,124,255,.35);border-radius:99px;padding:4px 10px;cursor:pointer}#psd .psflt button[aria-pressed=true]{background:#2b4a85;border-color:#4d7cff;color:#fff}";
    document.head.appendChild(st);
    var d = document.createElement("dialog");
    d.id = "psd"; d.className = "abx"; d.setAttribute("aria-labelledby", "pstt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="pstt">' + T("HS-personeel", "Personnel CFH") + '</h2><p>' + T("Wie bij HS werkt, en wie daarvan op de trein werkt.", "Qui travaille à la CFH, et qui travaille à bord des trains.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div>' +
      '<button type="button" class="abclose" id="psdx" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="abm"><aside class="abl"><div class="abtools"><input id="psq" type="search" aria-label="' + esc(W("Zoek op nummer of naam", "Chercher par matricule ou nom")) + '" placeholder="' + esc(W("Nummer of naam", "Matricule ou nom")) + '"><button type="button" class="abnew" id="psnew">+ ' + T("Nieuw", "Nouveau") + '</button></div><div class="abls" id="psls"></div></aside>' +
      '<section class="abe" id="pse"></section></div>';
    document.body.appendChild(d);
    $("psdx").onclick = function () { d.close(); };
    $("psnew").onclick = function () { CUR = null; NEW = true; MSG = ""; edit(); list(); setTimeout(function () { var i = $("pspid"); if (i) i.focus(); }, 30); };
    $("psq").oninput = function () { Q = this.value.trim().toLowerCase(); list(); };
  }
  var FLT = "";
  function open() {
    if (!unl) return;
    shell(); var d = $("psd"); relang(); if (!d.open) d.showModal();
    if (!LIST) $("psls").innerHTML = '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    load(); edit();
  }
  function load() {
    return api({ op: "list" }).then(function (j) {
      if (!j.ok) { $("psls").innerHTML = '<p class="abnote bad">' + esc(errTx(j)) + '</p>'; return; }
      LIST = j.list || []; list(); edit();
    }).catch(function () { $("psls").innerHTML = '<p class="abnote bad">' + T("Geen verbinding met de Worker.", "Pas de connexion au Worker.") + '</p>'; });
  }
  function list() {
    var E = $("psls"); if (!E || !LIST) return;
    var nt = LIST.filter(function (p) { return p.tr; }).length;
    var R = LIST.filter(function (p) { return (!FLT || (FLT === "tr") === p.tr) && (!Q || p.pid.toLowerCase().indexOf(Q) >= 0 || p.nm.toLowerCase().indexOf(Q) >= 0); });
    var h = '<div class="psflt" role="group"><button type="button" data-f="" aria-pressed="' + (FLT === "") + '">' + T("Alle", "Tous") + ' (' + LIST.length + ')</button><button type="button" data-f="tr" aria-pressed="' + (FLT === "tr") + '">' + T("Op de trein", "À bord") + ' (' + nt + ')</button><button type="button" data-f="x" aria-pressed="' + (FLT === "x") + '">' + T("Overig", "Autres") + ' (' + (LIST.length - nt) + ')</button>' + (isAdm() ? '<button type="button" id="pslog" style="margin-left:auto">' + T("Logboek", "Journal") + '</button>' : '') + '</div>';
    h += R.map(function (p) {
      return '<button type="button" class="abrow' + (CUR && CUR.pid === p.pid ? " on" : "") + '" data-pid="' + esc(p.pid) + '"><span class="abr1"><b>' + esc(p.nm) + '</b>' + (p.tr ? '<span class="pstr">🚆 ' + T("trein", "train") + '</span>' : "") + '</span><span class="abr2"><span class="mono">' + esc(p.pid) + '</span> · ' + esc(fnTx(p.fn)) + (p.auth ? ' · ' + stTag(p.auth) : '') + '</span></button>';
    }).join("") || '<p class="abnote">' + (LIST.length ? T("Niets gevonden.", "Rien trouvé.") : T("Nog niemand in het register.", "Personne dans le registre pour l’instant.")) + '</p>';
    E.innerHTML = h;
    E.querySelectorAll("[data-f]").forEach(function (b) { b.onclick = function () { FLT = b.dataset.f; list(); }; });
    var lg = $("pslog"); if (lg) lg.onclick = function () { CUR = null; NEW = false; MSG = ""; list(); logView(); };
    E.querySelectorAll("[data-pid]").forEach(function (b) { b.onclick = function () { CUR = LIST.filter(function (p) { return p.pid === b.dataset.pid; })[0] || null; NEW = false; MSG = ""; ARM = 0; edit(); list(); }; });
  }
  function edit() {
    var E = $("pse"); if (!E) return;
    var note = MSG ? '<p class="abnote' + (BAD ? " bad" : "") + '" role="status">' + esc(MSG) + '</p>' : "";
    if (!CUR && !NEW) {
      E.innerHTML = note + '<div class="abempty"><b>' + T("Kies iemand of voeg iemand toe", "Choisis quelqu’un ou ajoutes-en un") + '</b><p>' + T("Alleen wie ‘Werkt op de trein’ aan heeft, staat in de lijst van HS In dienst.", "Seules les personnes avec « Travaille à bord » apparaissent dans la liste de CFH En service.") + '</p>' +
        (LIST && !LIST.length ? '<p style="margin-top:12px"><button type="button" class="psb" id="psimp">' + T("Personeelsnummers overnemen uit abonnementen", "Reprendre les matricules des abonnements") + '</button></p>' : "") + '</div>';
      var im = $("psimp"); if (im) im.onclick = function () { im.disabled = true; api({ op: "import" }).then(function (j) { if (!j.ok) { MSG = errTx(j); BAD = true; } else { LIST = j.list; MSG = W(j.n + " overgenomen. Kies bij elk de juiste functie.", j.n + " repris. Choisis la bonne fonction pour chacun."); BAD = false; } list(); edit(); }); };
      return;
    }
    var p = CUR || { pid: "", nm: "", fn: "mc", tr: true };
    E.innerHTML = '<div class="abeh"><h3>' + (NEW ? T("Nieuwe medewerker", "Nouvel agent") : esc(p.nm) + ' <span class="mono" style="font-size:.7em;font-weight:500;opacity:.75">' + esc(p.pid) + '</span>') + '</h3></div>' + note +
      '<div class="abf"><label class="abf"><span>' + T("Personeelsnummer", "Matricule") + '</span><input id="pspid" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(p.pid) + '"></label>' +
      '<label class="abf"><span>' + T("Naam", "Nom") + '</span><input id="psnm" maxlength="40" autocomplete="off" value="' + esc(p.nm) + '"></label>' +
      '<label class="abf"><span>' + T("Standplaats", "Résidence") + '</span><input id="pssp" maxlength="60" autocomplete="off" list="pssl" value="' + esc(p.sp || "") + '"><small>' + T("Standaard begin- en eindstation in de planning.", "Gare de début et de fin par défaut dans la planification.") + '</small></label><datalist id="pssl">' + stOpts() + '</datalist>' +
      '<div class="abf"><span class="abnote" style="margin:0 0 6px;padding:0;display:block">' + T("Functie", "Fonction") + '</span><div class="psfn" id="psfn" role="group">' + ORD.map(function (k) { return '<button type="button" data-fn="' + k + '" aria-pressed="' + (p.fn === k) + '">' + esc(fnTx(k)) + '</button>'; }).join("") + '</div></div>' +
      '<label class="pssw"><input type="checkbox" id="pstr"' + (p.tr ? " checked" : "") + '><i></i><span><b>' + T("Werkt op de trein", "Travaille à bord") + '</b><small>' + T("Staat dan in de lijst van HS In dienst", "Apparaît alors dans CFH En service") + '</small></span></label>' +
      '<label class="pssw"><input type="checkbox" id="psik"' + (p.ik ? " checked" : "") + '><i></i><span><b>' + T("Dit ben ik", "C’est moi") + '</b><small>' + T("Je eigen nummer: met de hoofdcode kun je dan je eigen dienst accepteren in Planning.", "Ton propre matricule : avec le code principal, tu peux alors accepter ton service dans la planification.") + '</small></span></label>' +
      (!NEW && p.auth ? loginBox(p) : '') +
      '<div class="psact"><button type="button" class="abok" id="pssv">' + (NEW ? T("Toevoegen", "Ajouter") : T("Opslaan", "Enregistrer")) + '</button>' + (NEW ? "" : '<button type="button" class="psb del" id="psdel">' + T("Verwijderen", "Supprimer") + '</button>') + '</div></div>';
    wireLogin(p);
    var fn = p.fn;
    $("psfn").onclick = function (e) { var b = e.target.closest("[data-fn]"); if (!b) return; fn = b.dataset.fn; this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      if (NEW) $("pstr").checked = fn === "mc" || fn === "co"; };
    $("pssv").onclick = function () {
      var b = this; b.disabled = true;
      api({ op: "save", old: NEW ? "" : p.pid, pid: $("pspid").value, nm: $("psnm").value, fn: fn, tr: $("pstr").checked, sp: $("pssp").value, ik: $("psik").checked }).then(function (j) {
        b.disabled = false; if (!j.ok) { MSG = errTx(j); BAD = true; edit(); return; }
        var pid = $("pspid").value.trim().toUpperCase(); LIST = j.list; CUR = LIST.filter(function (x) { return x.pid === pid; })[0] || null; NEW = false;
        MSG = W("Opgeslagen.", "Enregistré."); BAD = false; list(); edit();
      }).catch(function () { b.disabled = false; MSG = W("Geen verbinding met de Worker.", "Pas de connexion au Worker."); BAD = true; edit(); });
    };
    var dl = $("psdel"); if (dl) dl.onclick = function () {
      if (!(ARM && Date.now() - ARM < 4000)) { ARM = Date.now(); dl.textContent = W("Tik nogmaals om te verwijderen", "Touche encore pour supprimer"); setTimeout(function () { if (dl.isConnected) dl.textContent = W("Verwijderen", "Supprimer"); }, 4000); return; }
      ARM = 0; dl.disabled = true; api({ op: "del", pid: p.pid }).then(function (j) { if (!j.ok) { MSG = errTx(j); BAD = true; edit(); return; } LIST = j.list; CUR = null; MSG = W("Verwijderd.", "Supprimé."); BAD = false; list(); edit(); });
    };
  }
  /* login per medewerker (alleen beheerder ziet p.auth) */
  function dtx(t, kort) { var o = kort ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }; return new Date(t).toLocaleString(window.HS && HS.isDE && HS.isDE() ? "de-DE" : F() ? "fr-BE" : "nl-NL", o); }
  function loginBox(p) {
    var a = p.auth;
    var h = '<div class="abf pslg"><b style="font-size:16px">' + T("Login", "Connexion") + '</b><p class="abnote" style="margin:6px 0 10px;padding:0">' + stTag(a) +
      (a.st === "uitgenodigd" && a.inv ? ' · <span>' + esc(W("uitnodiging geldig tot", "invitation valable jusqu’au")) + '</span> <span class="notr">' + esc(dtx(a.inv)) + '</span>' : '') +
      (a.last ? ' · <span>' + esc(W("laatst ingelogd", "dernière connexion")) + '</span> <span class="notr">' + esc(dtx(a.last)) + '</span>' : '') + '</p>';
    if (INV && INV.pid === p.pid) h += '<div class="psinv"><b>' + T("Uitnodiging gemaakt", "Invitation créée") + '</b><code class="mono notr" id="psinvu">' + esc(INV.url) + '</code><span class="abnote" style="margin:0;padding:0">' +
      T("Werkt één keer, tot", "Fonctionne une fois, jusqu’au") + ' <span class="notr">' + esc(dtx(INV.exp)) + '</span>' + '. ' + T("Stuur hem zelf naar de collega.", "Envoie-la toi-même au collègue.") + '</span><div class="psact" style="margin:0"><button type="button" class="psb" id="psinvc">' +
      T("Kopiëren", "Copier") + '</button><button type="button" class="psb" id="psinvs">' + T("Delen…", "Partager…") + '</button></div></div>';
    if (a.vg) h += '<p style="margin:0 0 10px;padding:9px 12px;border-radius:10px;background:rgba(255,201,23,.12);border:1px solid rgba(255,201,23,.5)">' + T("Vraagt een nieuwe pincode. Controleer bij de collega zelf of dit klopt en maak dan een nieuwe uitnodiging.", "Demande un nouveau code PIN. Vérifie auprès du collègue lui-même, puis crée une nouvelle invitation.") + '</p>';
    h += '<div class="psact" style="margin:0 0 8px"><button type="button" class="psb" id="psinv">' + (a.st === "geen" ? T("Uitnodigen", "Inviter") : T("Nieuwe uitnodiging", "Nouvelle invitation")) + '</button>' +
      '<button type="button" class="psb" id="pspin">' + T("Pincode instellen", "Définir le code PIN") + '</button>' +
      (a.st === "uit" ? '<button type="button" class="psb" id="pson">' + T("Login aanzetten", "Réactiver la connexion") + '</button>' : a.st !== "geen" ? '<button type="button" class="psb del" id="psoff">' + T("Login uitzetten", "Désactiver la connexion") + '</button>' : '') + '</div>' +
      '<div id="pspinw" class="pspinw" hidden><input id="pspinv" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••" aria-label="' + esc(W("Nieuwe pincode, 6 cijfers", "Nouveau code PIN, 6 chiffres")) + '"><button type="button" class="abok" id="pspinok">' + T("Pincode opslaan", "Enregistrer le code") + '</button></div>' +
      '<label class="pssw"><input type="checkbox" id="psadm"' + (a.adm ? " checked" : "") + '><i></i><span><b>' + T("Beheerder", "Gestionnaire") + '</b><small>' + T("Mag het register, logins en het logboek beheren", "Peut gérer le registre, les connexions et le journal") + '</small></span></label>' +
      '<p class="abnote" style="margin:0;padding:0">' + T("Uitzetten stopt meteen al zijn sessies. Pincode vergeten? Stel een nieuwe in of stuur een nieuwe uitnodiging.", "Désactiver arrête aussitôt toutes ses sessions. Code oublié ? Définis-en un nouveau ou envoie une nouvelle invitation.") + '</p></div>';
    return h;
  }
  function authDone(p, j, msg) {
    if (!j || !j.ok) { MSG = j && j.error === "zwak" ? W("Deze pincode is te makkelijk te raden. Kies een andere.", "Ce code est trop facile à deviner. Choisis-en un autre.") : j && j.error === "pin" ? W("Een pincode heeft precies 6 cijfers.", "Un code PIN a exactement 6 chiffres.") : errTx(j || {}); BAD = true; edit(); return; }
    p.auth = j.auth; (LIST || []).forEach(function (x) { if (x.pid === p.pid) x.auth = j.auth; }); CUR = p; MSG = msg; BAD = false; list(); edit();
  }
  function wireLogin(p) {
    if (!p.auth || NEW) return;
    var g = function (id) { return document.getElementById(id); }, off = function () { MSG = W("Geen verbinding met de Worker.", "Pas de connexion au Worker."); BAD = true; edit(); };
    g("psinv").onclick = function () { this.disabled = true; aapi({ op: "inv", pid: p.pid }).then(function (j) {
      if (j.ok) INV = { pid: p.pid, exp: j.exp, url: location.origin + location.pathname.replace(/[^/]*$/, "") + "hs_diensten.html#welkom=" + j.code };
      authDone(p, j, W("Uitnodiging gemaakt. Een oudere link werkt niet meer.", "Invitation créée. L’ancien lien ne fonctionne plus.")); }).catch(off); };
    if (g("psinvc")) g("psinvc").onclick = function () { var b = this; try { navigator.clipboard.writeText(INV.url).then(function () { b.textContent = W("Gekopieerd", "Copié"); }); } catch (e) { } };
    if (g("psinvs")) g("psinvs").onclick = function () { if (navigator.share) navigator.share({ url: INV.url, title: "HS-Diensten" }).catch(function () { }); else g("psinvc").click(); };
    g("pspin").onclick = function () { var w = g("pspinw"); w.hidden = !w.hidden; if (!w.hidden) g("pspinv").focus(); };
    g("pspinv").onkeydown = function (e) { if (e.key === "Enter") g("pspinok").click(); };
    g("pspinok").onclick = function () { var v = g("pspinv").value.trim(); if (!/^\d{6}$/.test(v)) { authDone(p, { ok: false, error: "pin" }); return; }
      this.disabled = true; aapi({ op: "setpin", pid: p.pid, pin: v }).then(function (j) { authDone(p, j, W("Pincode ingesteld. Geef hem zelf door aan de collega.", "Code PIN défini. Transmets-le toi-même au collègue.")); }).catch(off); };
    var o = g("psoff"); if (o) o.onclick = function () {
      if (!o.dataset.arm) { o.dataset.arm = 1; o.textContent = W("Tik nogmaals om uit te zetten", "Touche encore pour désactiver"); return; }
      o.disabled = true; aapi({ op: "off", pid: p.pid }).then(function (j) { authDone(p, j, W("Login uitgezet. Al zijn sessies zijn gestopt.", "Connexion désactivée. Toutes ses sessions sont arrêtées.")); }).catch(off); };
    if (g("pson")) g("pson").onclick = function () { this.disabled = true; aapi({ op: "on", pid: p.pid }).then(function (j) { authDone(p, j, W("Login weer aangezet.", "Connexion réactivée.")); }).catch(off); };
    g("psadm").onchange = function () { aapi({ op: "adm", pid: p.pid, adm: this.checked }).then(function (j) {
      authDone(p, j, W("Opgeslagen. Zijn sessies zijn gestopt; bij de volgende login gelden de nieuwe rechten.", "Enregistré. Ses sessions sont arrêtées ; les nouveaux droits valent dès la prochaine connexion.")); }).catch(off); };
  }
  /* logboek: wie deed wat (alleen beheerder) */
  var LOGT = { "auth.login": ["logde in", "s’est connecté"], "auth.redeem": ["koos een pincode via de uitnodiging", "a choisi son code PIN via l’invitation"],
    "hsab.save": ["bewaarde een abonnement", "a enregistré un abonnement"], "hsab.del": ["verwijderde een abonnement", "a supprimé un abonnement"], "hsab.intrek": ["trok een abonnement in", "a retiré un abonnement"], "hsab.link": ["maakte een koppellink", "a créé un lien"],
    "hsuvb": ["wijzigde een UvB", "a modifié un report"], "hsuvb.add": ["maakte een UvB", "a créé un report"], "hsuvb.del": ["verwijderde een UvB", "a supprimé un report"],
    "hsdsb.new": ["meldde iets bij de DSB-HS", "a signalé à la SSF-CFH"], "hsdsb.st": ["handelde een DSB-melding af", "a traité un signalement SSF"], "hsdsb.msg": ["schreef bij een DSB-melding", "a écrit dans un signalement SSF"], "hsdsb.weg": ["trok een DSB-melding in", "a retiré un signalement SSF"], "hsdsb.del": ["verwijderde een DSB-melding", "a supprimé un signalement SSF"],
    "hsmld": ["werkte aan een melding", "a traité un signalement"], "hsmld.msg": ["reageerde op een melding", "a répondu à un signalement"], "hsmld.del": ["verwijderde een melding", "a supprimé un signalement"],
    "rk": ["wijzigde een rekening", "a modifié un compte"], "rk.compok": ["keurde compensatie goed", "a accepté une compensation"], "rk.compno": ["wees compensatie af", "a refusé une compensation"],
    "hspers": ["wijzigde het personeelsregister", "a modifié le registre"], "hspers.del": ["haalde iemand uit het register", "a retiré quelqu’un du registre"], "hspers.import": ["nam nummers over uit abonnementen", "a repris des matricules"],
    "hsauth": ["wijzigde een login", "a modifié une connexion"], "hsauth.inv": ["maakte een uitnodiging", "a créé une invitation"], "hsauth.setpin": ["stelde een pincode in", "a défini un code PIN"], "hsauth.off": ["zette een login uit", "a désactivé une connexion"], "hsauth.on": ["zette een login aan", "a réactivé une connexion"], "hsauth.adm": ["wijzigde beheerrechten", "a modifié des droits"], "hsauth.mypin": ["wijzigde zijn pincode", "a changé son code PIN"],
    "hsnet": ["bewaarde het HS-net", "a enregistré le réseau"], "hsstatus": ["wijzigde de statusbalk", "a modifié la barre d’état"], "tkrev": ["trok een kaartje in", "a révoqué un billet"], "ovupd": ["startte de update van de haltegegevens", "a lancé la mise à jour des arrêts"], "hsdclang": ["wijzigde de taal van Discord-berichten", "a changé la langue Discord"] };
  function logTx(a) { var t = LOGT[a] || LOGT[String(a).split(".")[0]]; return t ? W(t[0], t[1]) : String(a); }
  function logView() {
    var E = $("pse"); if (!E) return;
    var hd = '<div class="abeh"><h3>' + T("Logboek", "Journal") + '</h3></div>';
    E.innerHTML = hd + '<p class="abnote">' + T("Laden…", "Chargement…") + '</p>';
    aapi({ op: "log" }).then(function (j) {
      if (!j.ok) { E.innerHTML = hd + '<p class="abnote bad">' + esc(errTx(j)) + '</p>'; return; }
      var nm = j.names || {};
      E.innerHTML = hd + '<p class="abnote" style="padding:0">' + T("Wie deed wat, nieuwste eerst. Alleen jij als beheerder ziet dit.", "Qui a fait quoi, le plus récent d’abord. Visible seulement par le gestionnaire.") + '</p>' +
        (j.list.length ? '<div class="pslog">' + j.list.map(function (e) {
          var who = e.pid ? (nm[e.pid] || e.pid) : W("Beheer (hoofdcode)", "Gestion (code principal)");
          return '<div><span class="mono">' + esc(dtx(e.t, 1)) + '</span><span><b class="notr">' + esc(who) + '</b> <span>' + esc(logTx(e.a)) + '</span>' +
            (e.via === "passkey" ? ' <span>' + esc(W("met passkey", "avec une clé d’accès")) + '</span>' : e.via === "pin" ? ' <span>' + esc(W("met pincode", "avec le code PIN")) + '</span>' : '') +
            (e.id ? ' <span class="mono notr" style="opacity:.6">' + esc(e.id) + '</span>' : '') + '</span></div>';
        }).join("") + '</div>' : '<p class="abnote">' + T("Nog niets gebeurd.", "Rien pour l’instant.") + '</p>');
    }).catch(function () { E.innerHTML = hd + '<p class="abnote bad">' + T("Geen verbinding met de Worker.", "Pas de connexion au Worker.") + '</p>'; });
  }
  function relang() { var d = $("psd"); if (!d) return; var q = $("psq"); if (q) q.placeholder = W("Nummer of naam", "Matricule ou nom"); if (d.open) { list(); edit(); } }
  window.HSPersoneel = { open: open, relang: relang };
})();
