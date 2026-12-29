/* HS-Diensten – Nieuwsberichten (alleen beheerder).
   Schrijft berichten voor HS Nieuws (hs_nieuws.html): soort (persbericht, net, nieuw, info), datum, uitgelicht, per taal (NL/FR/DE) kop en tekst.
   Opslaan in de Worker (?hsnieuws, HsKern "hsnieuws", hoogstens 30). Werkzaamheden en reisinformatie uit HS Net komen vanzelf op de pagina.
   Een concept blijft op dit apparaat (localStorage hs_nieuws_c). Bij elk bericht een plaatje voor Instagram (1:1 of 9:16) als PNG.
   Nodig op de pagina: $, TX, esc, PERM, HS.logo, TRAIN_API, TOK. */
(function () {
  "use strict";
  var SRT = { pers: ["Persbericht", "Communiqué", "Pressemitteilung", "#ff4136"], net: ["Net", "Réseau", "Netz", "#4d7cff"], nieuw: ["Nieuw", "Nouveau", "Neu", "#b980ff"], info: ["Info", "Info", "Info", "#5b7cff"] };
  var LN = { nl: "NL", fr: "FR", de: "DE" };
  var S = { list: [], cur: null, tab: "nl", busy: 0, sure: "" };
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function tok() { return typeof TOK !== "undefined" ? TOK : ""; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function blank() { return { id: "", s: "pers", d: today(), top: 0, nl: { k: "", x: "" }, fr: { k: "", x: "" }, de: { k: "", x: "" } }; }
  function toast(t) { var e = $("nwts"); if (!e) return; e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); }
  function keepC() { try { if (S.cur && !S.cur.id) localStorage.setItem("hs_nieuws_c", JSON.stringify(S.cur)); } catch (e) {} }
  function loadC() { try { var o = JSON.parse(localStorage.getItem("hs_nieuws_c") || "null"); if (o && typeof o === "object") return Object.assign(blank(), o, { id: "" }); } catch (e) {} return null; }
  function load() { return fetch(TRAIN_API + "?hsnieuws=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok) S.list = j.list || []; draw(); }, function () { toast(L3("Berichten niet geladen", "Actualités non chargées", "Meldungen nicht geladen")); draw(); }); }
  function post(body) { return fetch(TRAIN_API + "?hsnieuws=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok() }, body)) }).then(function (r) { return r.json(); }); }
  function kop(x) { var o = x.nl && x.nl.k ? x.nl : x.fr && x.fr.k ? x.fr : x.de || {}; return o.k || ""; }

  /* ---------- plaatje voor Instagram ---------- */
  function wrap(c, t, w) { var W = String(t).split(/\s+/), L = [], cur = ""; W.forEach(function (x) { var n = cur ? cur + " " + x : x; if (c.measureText(n).width > w && cur) { L.push(cur); cur = x; } else cur = n; }); if (cur) L.push(cur); return L; }
  function png(fmt) {
    var x = S.cur, l = S.tab, v = x[l] && x[l].k ? x[l] : null; if (!v) return Promise.reject(new Error("leeg"));
    var W = 1080, H = fmt === "s" ? 1920 : 1080, c = document.createElement("canvas"); c.width = W; c.height = H; var g = c.getContext("2d");
    var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#14244f"); gr.addColorStop(1, "#060b18"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var F = function (w, px) { return w + " " + px + "px Outfit, system-ui, sans-serif"; };
    var y0 = fmt === "s" ? 300 : 110, P = 90;
    /* logo + naam */
    g.save(); g.translate(P, y0 - 50); g.scale(2.2, 2.2); [["#ff4136", "M10 2h12L14 28H2z"], ["#4d7cff", "M24 2h12l-8 26H16z"], ["#a5a8ab", "M38 2h8l-8 26h-8z"]].forEach(function (a) { g.fillStyle = a[0]; g.fill(new Path2D(a[1])); }); g.restore();
    g.fillStyle = "#eef3fc"; g.font = F(800, 46); g.fillText(l === "fr" ? "Actualités CFH" : l === "de" ? "HE Aktuell" : "HS Nieuws", P + 130, y0 + 4);
    /* soort */
    var sr = SRT[x.s] || SRT.pers, sl = (l === "fr" ? sr[1] : l === "de" ? sr[2] : sr[0]).toUpperCase(); g.font = F(800, 30); var sw = g.measureText(sl).width + 44, sy = y0 + 90;
    g.fillStyle = sr[3]; g.beginPath(); g.roundRect ? g.roundRect(P, sy, sw, 52, 26) : g.rect(P, sy, sw, 52); g.fill(); g.fillStyle = "#fff"; g.fillText(sl, P + 22, sy + 37);
    /* kop */
    var px = 84; g.font = F(900, px); var L = wrap(g, v.k, W - 2 * P); while (L.length > (fmt === "s" ? 6 : 4) && px > 48) { px -= 6; g.font = F(900, px); L = wrap(g, v.k, W - 2 * P); }
    var y = sy + 52 + 40 + px; g.fillStyle = "#ffffff"; L.forEach(function (t) { g.fillText(t, P, y); y += px * 1.1; });
    /* begin van de tekst (alleen 9:16) */
    if (fmt === "s" && v.x) { g.font = F(500, 40); g.fillStyle = "#cdd7ea"; var T = wrap(g, v.x.split(/\n\s*\n/)[0], W - 2 * P).slice(0, 7); y += 30; T.forEach(function (t, i) { g.fillText(i === 6 ? t.replace(/\s*\S*$/, " …") : t, P, y); y += 56; }); }
    /* datum en streep */
    var dt = new Date(x.d + "T12:00:00").toLocaleDateString(l === "fr" ? "fr-BE" : l === "de" ? "de-DE" : "nl-NL", { day: "numeric", month: "long", year: "numeric" });
    var by = H - (fmt === "s" ? 260 : 120); g.font = F(600, 32); g.fillStyle = "#93a3c2"; g.fillText(dt + "  ·  mister-yoshi.github.io", P, by + 60);
    [["#ff4136", 0, 220], ["#4d7cff", 232, 220], ["#a5a8ab", 464, 110]].forEach(function (a) { g.fillStyle = a[0]; g.beginPath(); g.moveTo(P + a[1] + 6, by); g.lineTo(P + a[1] + a[2] + 6, by); g.lineTo(P + a[1] + a[2], by + 12); g.lineTo(P + a[1], by + 12); g.closePath(); g.fill(); });
    return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(); }, "image/png"); });
  }
  function dl(b, n) { var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- venster ---------- */
  function shell() {
    if ($("nwd")) return;
    var st = document.createElement("style");
    st.textContent = "#nwd .nwbd{overflow:auto;min-height:0}#nwd .nwg{display:grid;grid-template-columns:300px minmax(0,1fr);min-height:100%}#nwd .nwl{padding:16px;border-right:1px solid var(--ln);display:flex;flex-direction:column;gap:8px}" +
      "#nwd .nwr{padding:18px 22px;display:flex;flex-direction:column;gap:14px}#nwd h4{margin:0 0 6px;font-size:13px;color:var(--dm);font-weight:700}#nwd .seg{display:flex;gap:4px;flex-wrap:wrap}#nwd .seg button{flex:1;padding:8px 10px;font-size:14px;font-weight:700}" +
      "#nwd .seg button[aria-pressed=true]{background:rgba(77,124,255,.2);border-color:#4d7cff}#nwd input,#nwd textarea{width:100%;max-width:none;font:inherit;color:var(--ink);background:#071022;border:1px solid var(--ln);border-radius:10px;padding:10px 12px}" +
      "#nwd textarea{min-height:190px;resize:vertical;line-height:1.45}#nwd .li{text-align:left;display:block;width:100%}#nwd .li[aria-current=true]{border-color:#4d7cff;background:#13224a}#nwd .li small{display:block;color:var(--dm);font-size:12px;margin-top:2px}" +
      "#nwd .ch{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.08em;padding:2px 8px;border-radius:999px;color:#fff;text-transform:uppercase;margin-bottom:3px}#nwd .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}" +
      "#nwd .go{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800}#nwd .del{color:#ff8a82!important}#nwd .nwts{min-height:18px;color:#1fd38a;font-size:13px;font-weight:600}#nwd .nwn{font-size:12.5px;color:var(--dm);line-height:1.4}" +
      "#nwd .auto{background:rgba(31,211,138,.08);border:1px solid rgba(31,211,138,.3);border-radius:12px;padding:10px 12px;font-size:13px;color:#bfeedd;line-height:1.4}#nwd .cnt{font-size:12px;color:var(--dm);text-align:right}" +
      "@media(max-width:760px){#nwd .nwg{grid-template-columns:1fr}#nwd .nwl{border-right:0;border-bottom:1px solid var(--ln)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "nwd"; d.className = "abx"; d.setAttribute("aria-labelledby", "nwdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="nwdt">' + esc(L3("Nieuwsberichten", "Actualités", "Meldungen")) + '</h2><p>' + esc(L3("Berichten voor HS Nieuws", "Actualités pour le site CFH", "Meldungen für HE Aktuell")) + '</p></div>' +
      '<a class="abclose" href="hs_nieuws.html" target="_blank" rel="noopener" style="width:auto;padding:0 12px;text-decoration:none;color:var(--ink);font-weight:700;font-size:14px;display:grid;place-items:center;margin-right:6px">' + esc(L3("Pagina", "Page", "Seite")) + ' ↗</a><button type="button" class="abclose" id="nwdx" aria-label="Sluiten / Fermer">✕</button></header><div class="nwbd"><div class="nwg"><div class="nwl" id="nwl"></div><div class="nwr" id="nwr"></div></div></div>';
    document.body.appendChild(d);
    $("nwdx").onclick = function () { d.close(); };
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.nwid != null) { S.sure = ""; S.tab = "nl"; if (x.nwid === "") S.cur = loadC() || blank(); else { var f = S.list.filter(function (y) { return y.id === x.nwid; })[0]; S.cur = f ? JSON.parse(JSON.stringify(Object.assign(blank(), f))) : blank(); } draw(); return; }
      if (!S.cur) return;
      if (x.s) { S.cur.s = x.s; keepC(); draw(); return; }
      if (x.tab) { S.tab = x.tab; draw(); return; }
      if (x.nw === "top") { S.cur.top = S.cur.top ? 0 : 1; keepC(); draw(); return; }
      if (x.nw === "pub") { save(); return; }
      if (x.nw === "del") { if (S.sure !== S.cur.id) { S.sure = S.cur.id; draw(); return; } remove(); return; }
      if (x.nw === "png" || x.nw === "pngs") { png(x.nw === "pngs" ? "s" : "p").then(function (bl) { dl(bl, "hs-nieuws-" + (S.cur.id || "concept") + "-" + S.tab + (x.nw === "pngs" ? "-verhaal" : "") + ".png"); toast(L3("Plaatje gedownload", "Image téléchargée", "Bild heruntergeladen")); }, function () { toast(L3("Eerst een kop in deze taal", "D’abord un titre dans cette langue", "Zuerst eine Überschrift in dieser Sprache")); }); return; }
      if (x.nw === "leeg") { try { localStorage.removeItem("hs_nieuws_c"); } catch (er) {} S.cur = blank(); draw(); return; }
    });
    d.addEventListener("input", function (e) {
      var t = e.target; if (!S.cur) return;
      if (t.id === "nwk") S.cur[S.tab].k = t.value; else if (t.id === "nwx") S.cur[S.tab].x = t.value; else if (t.id === "nwdd") S.cur.d = t.value; else return;
      keepC(); var c = $("nwcnt"); if (c) c.textContent = (S.cur[S.tab].x || "").length + " / 1000";
    });
  }
  function save() {
    if (S.busy) return; var c = S.cur;
    if (!["nl", "fr", "de"].some(function (l) { return c[l] && c[l].k.trim(); })) { toast(L3("Schrijf eerst een kop", "Écris d’abord un titre", "Schreib zuerst eine Überschrift")); return; }
    S.busy = 1; draw();
    var dd = { id: c.id || undefined, s: c.s, d: c.d, top: c.top }; ["nl", "fr", "de"].forEach(function (l) { if (c[l] && c[l].k.trim()) dd[l] = { k: c[l].k, x: c[l].x }; });
    post({ op: "save", d: dd }).then(function (j) {
      S.busy = 0;
      if (j && j.ok) { if (!c.id) try { localStorage.removeItem("hs_nieuws_c"); } catch (e) {} S.list = j.list || S.list; S.cur = JSON.parse(JSON.stringify(Object.assign(blank(), j.d))); toast(L3("Gepubliceerd op HS Nieuws", "Publié", "Veröffentlicht")); }
      else toast(j && j.error === "vol" ? L3("Vol: hoogstens 30 berichten. Verwijder eerst een oud bericht.", "Plein : 30 actualités au maximum.", "Voll: höchstens 30 Meldungen.") : j && j.error === "rol" ? L3("Alleen de beheerder", "Réservé au gestionnaire", "Nur der Verwalter") : L3("Opslaan lukt niet", "Échec de l’enregistrement", "Speichern fehlgeschlagen"));
      draw();
    }, function () { S.busy = 0; toast(L3("Geen verbinding", "Pas de connexion", "Keine Verbindung")); draw(); });
  }
  function remove() {
    var id = S.cur.id; S.busy = 1; draw();
    post({ op: "del", id: id }).then(function (j) { S.busy = 0; S.sure = ""; if (j && j.ok) { S.list = j.list || []; S.cur = null; toast(L3("Verwijderd", "Supprimé", "Gelöscht")); } else toast(L3("Verwijderen lukt niet", "Échec", "Löschen fehlgeschlagen")); draw(); }, function () { S.busy = 0; toast(L3("Geen verbinding", "Pas de connexion", "Keine Verbindung")); draw(); });
  }
  function lab(s) { var x = SRT[s] || SRT.pers; return L3(x[0], x[1], x[2]); }
  function draw() {
    var A = $("nwl"), B = $("nwr"); if (!A) return;
    var C = loadC();
    A.innerHTML = '<button type="button" class="go" data-nwid="">＋ ' + esc(L3("Nieuw bericht", "Nouvelle actualité", "Neue Meldung")) + (C && kop(C) ? " · " + esc(L3("concept", "brouillon", "Entwurf")) : "") + '</button>' +
      (S.list.length ? S.list.map(function (x) { return '<button type="button" class="li" data-nwid="' + esc(x.id) + '" aria-current="' + !!(S.cur && S.cur.id === x.id) + '"><span class="ch" style="background:' + (SRT[x.s] || SRT.pers)[3] + '">' + esc(lab(x.s)) + "</span>" + (x.top ? " ★" : "") + "<br>" + esc(kop(x)) + "<small>" + esc(x.d) + " · " + ["nl", "fr", "de"].filter(function (l) { return x[l] && x[l].k; }).map(function (l) { return LN[l]; }).join(" ") + "</small></button>"; }).join("")
        : '<p class="nwn">' + esc(L3("Nog geen berichten.", "Pas encore d’actualités.", "Noch keine Meldungen.")) + "</p>") +
      '<p class="nwn">' + S.list.length + " / 30</p>";
    if (!S.cur) { B.innerHTML = '<div class="auto">✓ ' + esc(L3("Werkzaamheden en reisinformatie uit HS Net komen vanzelf op HS Nieuws. Die hoef je niet over te typen.", "Les travaux et infos voyageurs du réseau apparaissent automatiquement.", "Bauarbeiten und Reiseinformationen aus dem Netz erscheinen automatisch.")) + '</div><p class="nwn">' + esc(L3("Kies links een bericht of maak een nieuw bericht.", "Choisis une actualité à gauche ou crée-en une.", "Wähle links eine Meldung oder erstelle eine neue.")) + '</p><div class="nwts" id="nwts" role="status"></div>'; return; }
    var c = S.cur, v = c[S.tab] || (c[S.tab] = { k: "", x: "" });
    B.innerHTML = '<div><h4>' + esc(L3("Soort", "Type", "Art")) + '</h4><div class="seg">' + Object.keys(SRT).map(function (k) { return '<button type="button" data-s="' + k + '" aria-pressed="' + (c.s === k) + '">' + esc(lab(k)) + "</button>"; }).join("") + "</div></div>" +
      '<div class="row"><div style="flex:1;min-width:160px"><h4><label for="nwdd">' + esc(L3("Datum", "Date", "Datum")) + '</label></h4><input type="date" id="nwdd" value="' + esc(c.d) + '"></div><div style="flex:1;min-width:160px"><h4>' + esc(L3("Bovenaan", "En tête", "Oben")) + '</h4><div class="seg"><button type="button" data-nw="top" aria-pressed="' + !!c.top + '">★ ' + esc(L3("Uitgelicht", "À la une", "Hervorgehoben")) + "</button></div></div></div>" +
      '<div><h4>' + esc(L3("Taal", "Langue", "Sprache")) + '</h4><div class="seg">' + ["nl", "fr", "de"].map(function (l) { var has = c[l] && c[l].k; return '<button type="button" data-tab="' + l + '" aria-pressed="' + (S.tab === l) + '">' + LN[l] + (has ? " ✓" : "") + "</button>"; }).join("") + "</div></div>" +
      '<div><h4><label for="nwk">' + esc(L3("Kop", "Titre", "Überschrift")) + '</label></h4><input id="nwk" maxlength="120" value="' + esc(v.k) + '"></div>' +
      '<div><h4><label for="nwx">' + esc(L3("Tekst", "Texte", "Text")) + '</label></h4><textarea id="nwx" maxlength="1000">' + esc(v.x) + '</textarea><div class="cnt" id="nwcnt">' + (v.x || "").length + ' / 1000</div></div>' +
      '<p class="nwn">' + esc(L3("Een taal zonder kop verschijnt niet. Lezers zien het bericht in hun eigen taal, of anders in een taal die er wel is.", "Une langue sans titre n’apparaît pas. Les lecteurs voient l’actualité dans leur langue, sinon dans une autre.", "Eine Sprache ohne Überschrift erscheint nicht. Leser sehen die Meldung in ihrer Sprache, sonst in einer anderen.")) + "</p>" +
      '<div class="row"><button type="button" class="go" data-nw="pub"' + (S.busy ? " disabled" : "") + ">" + esc(c.id ? L3("Opslaan", "Enregistrer", "Speichern") : L3("Publiceren", "Publier", "Veröffentlichen")) + "</button>" +
      '<button type="button" data-nw="png">⬇ ' + esc(L3("Plaatje 1:1", "Image 1:1", "Bild 1:1")) + '</button><button type="button" data-nw="pngs">⬇ ' + esc(L3("Verhaal 9:16", "Story 9:16", "Story 9:16")) + "</button>" +
      (c.id ? '<button type="button" class="del" data-nw="del"' + (S.busy ? " disabled" : "") + ">" + esc(S.sure === c.id ? L3("Echt verwijderen?", "Vraiment supprimer ?", "Wirklich löschen?") : L3("Verwijderen", "Supprimer", "Löschen")) + "</button>" : '<button type="button" data-nw="leeg">' + esc(L3("Concept wissen", "Effacer le brouillon", "Entwurf löschen")) + "</button>") +
      '</div><p class="nwn">' + esc(L3("Het plaatje gebruikt de taal die je hierboven kiest. Een nieuw bericht blijft als concept op dit apparaat tot je publiceert.", "L’image utilise la langue choisie. Un brouillon reste sur cet appareil jusqu’à la publication.", "Das Bild nutzt die gewählte Sprache. Ein Entwurf bleibt auf diesem Gerät, bis du veröffentlichst.")) + '</p><div class="nwts" id="nwts" role="status"></div>';
  }
  function open() { if (!adm()) return; shell(); var d = $("nwd"); if (!d.open) d.showModal(); S.cur = null; S.sure = ""; draw(); load(); }
  window.HSNieuwsEd = { open: open, _png: png, _state: function () { return S; } };
})();
