/* HS-Diensten – HS-personeel: eigen register met personeelsnummer, naam, functie en of iemand op de trein werkt.
   Los van abonnementen. HS In dienst toont alleen wie 'op de trein' heeft aanstaan.
   Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. Gebruikt de vormgeving van Abonnementen (klassen ab*). */
(function () {
  "use strict";
  var LIST = null, CUR = null, NEW = false, Q = "", MSG = "", BAD = false, ARM = 0;
  var FN = { mc: ["Machinist", "Conducteur de train"], co: ["Conducteur", "Chef de train"], st: ["Stationsmedewerker", "Employé de gare"], vl: ["Verkeersleiding", "Régulation"], kt: ["Kantoor", "Bureau"], ov: ["Overig", "Autre"] };
  var ORD = ["mc", "co", "st", "vl", "kt", "ov"];
  function F() { return !!(L.fr && !L.nl); }
  function W(nl, fr) { return F() ? fr : (window.HS && HS.isDE && HS.isDE() ? HS.de(nl) : nl); }
  function fnTx(k) { var f = FN[k] || FN.ov; return W(f[0], f[1]); }
  function api(o) { o.token = TOK; return fetch(TRAIN_API + "?hspers=1", { method: "POST", body: JSON.stringify(o) }).then(function (r) { return r.json(); }); }
  function errTx(j) {
    var e = j && j.error;
    return e === "token" ? W("Je toegang is verlopen. Log opnieuw in.", "Ton accès a expiré. Reconnecte-toi.")
      : e === "piddub" ? W("Dit personeelsnummer bestaat al.", "Ce matricule existe déjà.")
      : e === "pid" ? W("Personeelsnummer: alleen letters, cijfers en streepjes (max. 12).", "Matricule : lettres, chiffres et tirets seulement (12 max.).")
      : e === "naam" ? W("Vul een naam in.", "Indique un nom.")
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
      "#psd .pssw input:focus-visible+i{outline:2px solid #8fb0ff;outline-offset:2px}#psd .pssw small{display:block;opacity:.7}#psd .psact{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#psd .abf{margin-bottom:12px}" +
      "#psd .psflt{display:flex;gap:6px;padding:0 0 8px}#psd .psflt button{font:inherit;font-size:12.5px;font-weight:600;color:#cfe0ff;background:transparent;border:1px solid rgba(77,124,255,.35);border-radius:99px;padding:4px 10px;cursor:pointer}#psd .psflt button[aria-pressed=true]{background:#2b4a85;border-color:#4d7cff;color:#fff}";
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
    var h = '<div class="psflt" role="group"><button type="button" data-f="" aria-pressed="' + (FLT === "") + '">' + T("Alle", "Tous") + ' (' + LIST.length + ')</button><button type="button" data-f="tr" aria-pressed="' + (FLT === "tr") + '">' + T("Op de trein", "À bord") + ' (' + nt + ')</button><button type="button" data-f="x" aria-pressed="' + (FLT === "x") + '">' + T("Overig", "Autres") + ' (' + (LIST.length - nt) + ')</button></div>';
    h += R.map(function (p) {
      return '<button type="button" class="abrow' + (CUR && CUR.pid === p.pid ? " on" : "") + '" data-pid="' + esc(p.pid) + '"><span class="abr1"><b>' + esc(p.nm) + '</b>' + (p.tr ? '<span class="pstr">🚆 ' + T("trein", "train") + '</span>' : "") + '</span><span class="abr2"><span class="mono">' + esc(p.pid) + '</span> · ' + esc(fnTx(p.fn)) + '</span></button>';
    }).join("") || '<p class="abnote">' + (LIST.length ? T("Niets gevonden.", "Rien trouvé.") : T("Nog niemand in het register.", "Personne dans le registre pour l’instant.")) + '</p>';
    E.innerHTML = h;
    E.querySelectorAll("[data-f]").forEach(function (b) { b.onclick = function () { FLT = b.dataset.f; list(); }; });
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
      '<div class="abf"><span class="abnote" style="margin:0 0 6px;padding:0;display:block">' + T("Functie", "Fonction") + '</span><div class="psfn" id="psfn" role="group">' + ORD.map(function (k) { return '<button type="button" data-fn="' + k + '" aria-pressed="' + (p.fn === k) + '">' + esc(fnTx(k)) + '</button>'; }).join("") + '</div></div>' +
      '<label class="pssw"><input type="checkbox" id="pstr"' + (p.tr ? " checked" : "") + '><i></i><span><b>' + T("Werkt op de trein", "Travaille à bord") + '</b><small>' + T("Staat dan in de lijst van HS In dienst", "Apparaît alors dans CFH En service") + '</small></span></label>' +
      '<div class="psact"><button type="button" class="abok" id="pssv">' + (NEW ? T("Toevoegen", "Ajouter") : T("Opslaan", "Enregistrer")) + '</button>' + (NEW ? "" : '<button type="button" class="psb del" id="psdel">' + T("Verwijderen", "Supprimer") + '</button>') + '</div></div>';
    var fn = p.fn;
    $("psfn").onclick = function (e) { var b = e.target.closest("[data-fn]"); if (!b) return; fn = b.dataset.fn; this.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      if (NEW) $("pstr").checked = fn === "mc" || fn === "co"; };
    $("pssv").onclick = function () {
      var b = this; b.disabled = true;
      api({ op: "save", old: NEW ? "" : p.pid, pid: $("pspid").value, nm: $("psnm").value, fn: fn, tr: $("pstr").checked }).then(function (j) {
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
  function relang() { var d = $("psd"); if (!d) return; var q = $("psq"); if (q) q.placeholder = W("Nummer of naam", "Matricule ou nom"); if (d.open) { list(); edit(); } }
  window.HSPersoneel = { open: open, relang: relang };
})();
