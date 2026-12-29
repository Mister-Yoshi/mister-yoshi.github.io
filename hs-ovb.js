/* OV-verbod voor reizigers: controleren op naam (Worker ?hsovb), rood blok "je kunt nu niet kopen" of "ongeldig", en een claim indienen.
   Gebruikt in de kaartjesautomaat, Mijn HS en HS Ticketing. Eén taal tegelijk (nl/fr/de). Beheer staat in HS-Diensten (hs-ovban.js). */
(function () {
  "use strict";
  var API = "https://hs-trein.mitchell-middelbosch.workers.dev/", C = {};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function W(l, nl, fr, de) { return l === "fr" ? fr : l === "de" ? de : nl; }
  function key(n) { return String(n || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  /* actief verbod op deze naam, of null (ook bij geen verbinding: dan beslist de Worker bij het kopen) */
  function check(n) {
    var k = key(n); if (!k || k === "reiziger" || k === "voyageur" || k === "reisende r") return Promise.resolve(null);
    var c = C[k]; if (c && Date.now() - c.t < 6e4) return c.p;
    var p = fetch(API + "?hsovb=1&n=" + encodeURIComponent(n), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { return (j && j.ban) || null; }).catch(function () { delete C[k]; return null; });
    C[k] = { t: Date.now(), p: p }; return p;
  }
  function dt(t, l) { return new Date(t).toLocaleDateString(W(l, "nl-NL", "fr-BE", "de-DE"), { day: "2-digit", month: "2-digit", year: "numeric" }); }
  var css = false;
  function style() {
    if (css) return; css = true; var s = document.createElement("style");
    s.textContent = ".hsovb{border-radius:18px;background:linear-gradient(160deg,#3a1018,#160a12);border:1px solid rgba(255,65,54,.45);padding:18px;color:#f5e6e7;text-align:left;margin:10px 0;font-family:inherit}" +
      ".hsovb .oi{width:44px;height:44px;border-radius:50%;background:#ff4136;color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;margin-bottom:10px}" +
      ".hsovb h3{font-size:1.25rem;line-height:1.2;margin:0 0 6px;color:#fff}.hsovb p{margin:0 0 8px;color:#e5c9cc;font-size:.95rem;line-height:1.45}" +
      ".hsovb .kv{display:flex;justify-content:space-between;gap:10px;font-size:.92rem;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)}.hsovb .kv b{font-family:'IBM Plex Mono',ui-monospace,monospace}" +
      ".hsovb button{display:block;width:100%;margin-top:10px;background:#ff4136;color:#fff;border:0;border-radius:12px;padding:12px;font:800 1rem inherit;cursor:pointer}.hsovb button.gh{background:rgba(255,255,255,.08)}" +
      ".hsovb textarea,.hsovb input{width:100%;box-sizing:border-box;background:#0b0710;border:1px solid rgba(255,255,255,.15);border-radius:10px;color:#fff;padding:10px;font:inherit;margin-top:6px}.hsovb textarea{min-height:90px}" +
      ".hsovb .st{display:inline-block;padding:3px 10px;border-radius:99px;font-size:.8rem;font-weight:800;background:rgba(255,201,23,.16);color:#ffc917}.hsovb .st.nee{background:rgba(255,65,54,.18);color:#ff8a80}" +
      ".hsovb-x{position:relative}.hsovb-x>*:not(.hsovb-s){opacity:.35}.hsovb-s{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) rotate(-12deg);border:4px solid #ff4136;color:#ff4136;font-weight:900;font-size:1.5rem;padding:4px 14px;border-radius:10px;background:rgba(6,11,24,.88);text-align:center;line-height:1.1;z-index:2;pointer-events:none}.hsovb-s small{display:block;font-size:.75rem}";
    document.head.appendChild(s);
  }
  /* het rode blok. kind: "koop" (kopen geweigerd) of "tk" (kaartje/abonnement ongeldig) */
  function box(b, n, l, kind) {
    style(); if (!b) return "";
    var cl = b.claim, h = '<div class="hsovb notr" data-ovbn="' + esc(n) + '" data-ovbl="' + esc(l || "nl") + '"><div class="oi">!</div><h3>' + esc(kind === "tk" ? W(l, "Ongeldig door een OV-verbod", "Non valable : interdiction de voyager", "Ungültig: Fahrverbot") : W(l, "Je kunt nu geen kaartje kopen", "Tu ne peux pas acheter de billet", "Du kannst gerade keine Fahrkarte kaufen")) + '</h3>' +
      '<p>' + esc(kind === "tk" ? W(l, "Op deze naam staat een OV-verbod. Kaartjes en abonnementen op deze naam gelden niet zolang het verbod loopt.", "Une interdiction de voyager vise ce nom. Les billets et abonnements à ce nom ne sont pas valables pendant l’interdiction.", "Auf diesen Namen besteht ein Fahrverbot. Fahrkarten und Abos auf diesen Namen gelten nicht, solange es läuft.") : W(l, "Op deze naam staat een OV-verbod.", "Une interdiction de voyager vise ce nom.", "Auf diesen Namen besteht ein Fahrverbot.")) + '</p>' +
      (b.x ? '<p>' + esc(b.x) + '</p>' : '') + '<p style="font-size:.85rem;color:#d4b1b5">' + esc(W(l, "Dit verbod is opgelegd op grond van de HS-reglementering.", "Cette interdiction est prononcée en vertu de la réglementation CFH.", "Dieses Verbot beruht auf den Vorschriften der HE.")) + '</p>' +
      (b.why ? '<div class="kv"><span>' + esc(W(l, "Reden", "Motif", "Grund")) + '</span><span>' + esc(b.why) + '</span></div>' : '') +
      '<div class="kv"><span>' + esc(W(l, "Tot en met", "Jusqu’au", "Bis")) + '</span><b>' + dt(b.until, l) + '</b></div>' +
      '<div class="kv"><span>' + esc(W(l, "Op naam van", "Au nom de", "Auf den Namen")) + '</span><span>' + esc(n) + '</span></div>' +
      (b.nr ? '<div class="kv"><span>' + esc(W(l, "Verbodsnummer", "Numéro", "Nummer")) + '</span><b>' + esc(b.nr) + '</b></div>' : '');
    if (cl && cl.st === "open") h += '<p style="margin-top:10px"><span class="st">' + esc(W(l, "Claim in behandeling", "Réclamation en cours", "Einspruch in Bearbeitung")) + '</span></p>';
    else h += (cl && cl.st === "nee" ? '<p style="margin-top:10px"><span class="st nee">' + esc(W(l, "Claim afgewezen", "Réclamation refusée", "Einspruch abgelehnt")) + '</span>' + (cl.ans ? " " + esc(cl.ans) : "") + '</p>' : cl && cl.st === "kort" ? '<p style="margin-top:10px"><span class="st">' + esc(W(l, "Verbod verkort", "Interdiction raccourcie", "Verbot verkürzt")) + '</span>' + (cl.ans ? " " + esc(cl.ans) : "") + '</p>' : '') +
      '<p style="margin-top:10px">' + esc(W(l, "Klopt dit niet? Dien een claim in" + (b.nr ? " en noem je verbodsnummer" : "") + ". We kijken er binnen 3 werkdagen naar.", "Ce n’est pas juste ? Introduis une réclamation. Nous l’examinons sous 3 jours ouvrables.", "Stimmt das nicht? Reiche einen Einspruch ein. Wir prüfen ihn innerhalb von 3 Werktagen.")) + '</p><button type="button" data-ovbc="1">' + esc(W(l, "Claim indienen", "Introduire une réclamation", "Einspruch einreichen")) + '</button>';
    return h + '</div>';
  }
  /* stempel ONGELDIG over een kaartje: wrap het kaartje-element */
  function stamp(el, l) { style(); if (!el || el.classList.contains("hsovb-x")) return; el.classList.add("hsovb-x"); var s = document.createElement("div"); s.className = "hsovb-s"; s.innerHTML = esc(W(l, "ONGELDIG", "NON VALABLE", "UNGÜLTIG")) + "<small>" + esc(W(l, "OV-verbod", "interdiction", "Fahrverbot")) + "</small>"; el.appendChild(s); }
  document.addEventListener("click", function (e) {
    var bx = e.target.closest && e.target.closest(".hsovb"); if (!bx) return; var l = bx.dataset.ovbl, n = bx.dataset.ovbn;
    if (e.target.closest("[data-ovbc]")) { e.preventDefault(); bx.innerHTML = '<h3>' + esc(W(l, "Claim indienen", "Introduire une réclamation", "Einspruch einreichen")) + '</h3><p>' + esc(W(l, "Waarom klopt het verbod niet? Vertel kort wat er gebeurd is. HS beoordeelt je claim volgens de HS-reglementering.", "Pourquoi l’interdiction n’est-elle pas juste ? Explique brièvement. La CFH examine ta réclamation selon la réglementation CFH.", "Warum stimmt das Verbot nicht? Erkläre kurz, was passiert ist. Die HE prüft deinen Einspruch nach ihren Vorschriften.")) + '</p>' +
        '<textarea maxlength="600" data-ovbt aria-label="' + esc(W(l, "Toelichting", "Explication", "Erklärung")) + '"></textarea><input maxlength="80" data-ovbk placeholder="' + esc(W(l, "Contact (mag leeg): e-mail of telefoon", "Contact (facultatif) : e-mail ou téléphone", "Kontakt (optional): E-Mail oder Telefon")) + '"><p class="er" style="color:#ff8a80;margin-top:6px"></p><button type="button" data-ovbs="1">' + esc(W(l, "Versturen", "Envoyer", "Senden")) + '</button>'; var t = bx.querySelector("[data-ovbt]"); if (t) t.focus(); return; }
    if (e.target.closest("[data-ovbs]")) { e.preventDefault(); var txt = (bx.querySelector("[data-ovbt]") || {}).value || "", ct = (bx.querySelector("[data-ovbk]") || {}).value || "", er = bx.querySelector(".er"), bt = e.target.closest("button");
      if (txt.trim().length < 5) { if (er) er.textContent = W(l, "Schrijf een korte toelichting.", "Écris une courte explication.", "Schreibe eine kurze Erklärung."); return; }
      bt.disabled = true; fetch(API + "?hsovb=1", { method: "POST", body: JSON.stringify({ op: "claim", n: n, txt: txt, ct: ct }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.ok) { delete C[key(n)]; bx.outerHTML = box(j.ban, n, l, "koop").replace(/<button type="button" data-ovbc="1">[\s\S]*?<\/button>/, ""); return; }
        bt.disabled = false; if (er) er.textContent = j.error === "open" ? W(l, "Er loopt al een claim.", "Une réclamation est déjà en cours.", "Es läuft bereits ein Einspruch.") : j.error === "veel" ? W(l, "Te veel claims vandaag vanaf deze verbinding.", "Trop de réclamations aujourd’hui.", "Zu viele Einsprüche heute.") : W(l, "Versturen lukte niet.", "Envoi impossible.", "Senden fehlgeschlagen.");
      }).catch(function () { bt.disabled = false; if (er) er.textContent = W(l, "Geen verbinding met HS.", "Pas de connexion avec la CFH.", "Keine Verbindung zu HE."); }); }
  });
  window.HSOvb = { check: check, box: box, stamp: stamp, key: key };
})();
