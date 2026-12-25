/* HS-Diensten – Stationsbord (alleen beheerder).
   Maakt een stationsnaambord (zoals op het perron) als PNG of SVG. Station uit HS-net of zelf getypt.
   Vier stijlen (A klassiek blauw, B HS-stijl, C wit, D perrongeel), letter naar keuze (alle vier met een open licentie, in fonts/bord/),
   lang (9:1) of kort (4:1), naam in NL, FR of beide. De SVG bevat de letter zelf, zodat hij overal hetzelfde blijft.
   Keuzes op dit apparaat (localStorage hs_bord). Geen Worker, niets wordt bewaard buiten dit apparaat.
   Nodig op de pagina: $, T, TX, esc, PERM, HS.logo. */
(function () {
  "use strict";
  var FONTS = {
    outfit: ["Outfit", "fonts/bord/outfit-700.woff2", 700],
    ss3: ["Source Sans 3", "fonts/bord/source-sans-3-600.woff2", 600],
    os: ["Open Sans", "fonts/bord/open-sans-600.woff2", 600],
    istok: ["Istok Web", "fonts/bord/istok-web-700.woff2", 700]
  };
  var STY = {
    A: ["Klassiek blauw", "Bleu classique", "Klassisch blau"],
    B: ["HS-stijl", "Style CFH", "HE-Stil"],
    C: ["Wit", "Blanc", "Weiß"],
    D: ["Perrongeel", "Jaune quai", "Bahnsteiggelb"]
  };
  var S = { st: "", lang: "nl", sty: "A", font: "ss3", fmt: "lang" }, FB = {}, FL = {}, NETP = null;
  try { var o = JSON.parse(localStorage.getItem("hs_bord") || "{}"); if (o && typeof o === "object") Object.keys(S).forEach(function (k) { if (typeof o[k] === "string") S[k] = o[k]; }); } catch (e) {}
  if (!FONTS[S.font]) S.font = "ss3"; if (!STY[S.sty]) S.sty = "A";
  function keep() { try { localStorage.setItem("hs_bord", JSON.stringify(S)); } catch (e) {} }
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function toast(t) { var e = $("bdts"); if (!e) return; e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2400); }

  /* ---------- letters: één keer laden, ook als base64 voor in de SVG ---------- */
  function fam(k) { return "HSBord-" + k; }
  function font(k) {
    if (FL[k]) return FL[k];
    var F = FONTS[k];
    FL[k] = fetch(F[1]).then(function (r) { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }).then(function (buf) {
      var b = new Uint8Array(buf), s = "", i; for (i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      FB[k] = btoa(s);
      var ff = new FontFace(fam(k), buf, { weight: String(F[2]) }); document.fonts.add(ff); return ff.load();
    });
    FL[k].catch(function () { FL[k] = null; });
    return FL[k];
  }

  /* ---------- HS-net (stationsnamen) ---------- */
  function net() {
    if (NETP) return NETP;
    NETP = new Promise(function (res, rej) {
      if (window.HS && HS.net) return res();
      var s = document.createElement("script"); s.src = "hs-net.js?v=20261224a"; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    }).then(function () { return HS.net.load(); });
    NETP.catch(function () { NETP = null; });
    return NETP;
  }
  function stations() { var n = window.HS && HS.net && HS.net.get && HS.net.get(); return n ? (n.st || []).filter(function (x) { return !x.wp && x.n; }) : []; }
  function stFind(q) { q = String(q || "").trim().toLowerCase(); if (!q) return null; return stations().filter(function (x) { return x.n.toLowerCase() === q || (x.nf || "").toLowerCase() === q; })[0] || null; }
  /* de namen op het bord: uit HS-net als het station bestaat, anders precies wat er getypt is */
  function names() {
    var t = String(S.st || "").replace(/\s+/g, " ").trim().slice(0, 60), s = stFind(t), nl = s ? s.n : t, fr = s ? s.nf || s.n : t;
    if (S.lang === "fr") return [fr];
    if (S.lang === "both") return nl.toLowerCase() === fr.toLowerCase() ? [nl] : [nl, fr];
    return [nl];
  }

  /* ---------- tekenen: één SVG, ook gebruikt voor het voorbeeld en de PNG ---------- */
  var MC = document.createElement("canvas").getContext("2d");
  function tw(t, k, px) { MC.font = FONTS[k][2] + " " + px + "px '" + fam(k) + "'"; return MC.measureText(t).width; }
  function xe(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  var LOGO = '<path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/>';
  function svg(embed) {
    var N = names(), two = N.length > 1, W = 1920, H0 = S.fmt === "kort" ? 480 : 211, H = two ? Math.round(H0 * 1.5) : H0, k = S.font, F = FONTS[k];
    var C = { A: ["#022356", "#ffffff", "#f2f4f7"], B: ["#0b1736", "#ffffff", "#24366b"], C: ["#f4f6fa", "#0b1736", "#0b1736"], D: ["#ffc917", "#060b18", "#060b18"] }[S.sty];
    var r = Math.round(H0 * .1), g = "";
    g += '<rect width="' + W + '" height="' + H + '" rx="' + r + '" fill="' + C[0] + '"/>';
    if (S.sty === "A") { var ins = H0 * .055, lw = H0 * .036; g += '<rect x="' + (ins + lw / 2) + '" y="' + (ins + lw / 2) + '" width="' + (W - 2 * ins - lw) + '" height="' + (H - 2 * ins - lw) + '" rx="' + (r * .55) + '" fill="none" stroke="' + C[2] + '" stroke-width="' + lw + '"/>'; }
    else if (S.sty === "B") { var bw = H0 * .03; g += '<rect x="' + bw / 2 + '" y="' + bw / 2 + '" width="' + (W - bw) + '" height="' + (H - bw) + '" rx="' + (r - bw / 2) + '" fill="none" stroke="' + C[2] + '" stroke-width="' + bw + '"/>';
      var sh = Math.max(8, H0 * .075); g += '<clipPath id="bc"><rect width="' + W + '" height="' + H + '" rx="' + r + '"/></clipPath><g clip-path="url(#bc)"><rect y="' + (H - sh) + '" width="' + W * .42 + '" height="' + sh + '" fill="#ff4136"/><rect x="' + W * .42 + '" y="' + (H - sh) + '" width="' + W * .42 + '" height="' + sh + '" fill="#4d7cff"/><rect x="' + W * .84 + '" y="' + (H - sh) + '" width="' + W * .16 + '" height="' + sh + '" fill="#a5a8ab"/></g>';
      var lh = Math.min(H0 * .42, 130), ls = lh / 30; g += '<g transform="translate(' + H0 * .3 + ' ' + ((H - (S.fmt === "kort" ? sh : sh)) / 2 - lh / 2) + ') scale(' + ls + ')">' + LOGO + '</g>'; }
    else { var cw = H0 * .045; g += '<rect x="' + cw / 2 + '" y="' + cw / 2 + '" width="' + (W - cw) + '" height="' + (H - cw) + '" rx="' + (r - cw / 2) + '" fill="none" stroke="' + C[2] + '" stroke-width="' + cw + '"/>'; }
    /* tekst: zo groot mogelijk; te lang = kleiner, en daarna smaller (nooit afgekapt) */
    var padL = S.sty === "B" ? H0 * .3 + Math.min(H0 * .42, 130) * 1.6 + H0 * .2 : H0 * .35, padR = S.sty === "B" ? H0 * .45 : H0 * .35, maxW = W - padL - padR, cx = padL + maxW / 2;
    if (S.sty !== "B") { padL = padR = H0 * .35; maxW = W - 2 * padL; cx = W / 2; }
    /* binnenvlak (binnen de rand of boven de streep); de echte hoogte van de letters (ook staarten zoals g en j) moet erin passen */
    var bT = S.sty === "A" ? H0 * (.055 + .036) : S.sty === "B" ? H0 * .03 : H0 * .045, bB = S.sty === "B" ? Math.max(8, H0 * .075) : bT;
    var top = bT + H0 * .085, bot = H - bB - H0 * .085, ih = bot - top;
    var big = S.fmt === "kort" ? .62 : .84, R2 = two ? [[top, top + ih * .6], [top + ih * .6, bot]] : [[top, bot]], SZ = two ? [H0 * big * .74, H0 * big * .5] : [H0 * big];
    function met(t, px) { MC.font = F[2] + " " + px + "px '" + fam(k) + "'"; var m = MC.measureText(t); return { w: m.width, a: m.actualBoundingBoxAscent || px * .72, d: m.actualBoundingBoxDescent || 0 }; }
    N.forEach(function (t, i) {
      var px = SZ[i], rh = R2[i][1] - R2[i][0], m = met(t, px), min = SZ[i] * .45;
      while (m.a + m.d > rh && px > min) { px -= 2; m = met(t, px); } /* eerst: past in de hoogte (ook staarten als g en j) */
      while (m.w > maxW && px > SZ[i] * .7) { px -= 2; m = met(t, px); } /* dan: kleiner tot 70% als hij te breed is, daarna smaller */
      var sx = m.w > maxW ? maxW / m.w : 1, y = (R2[i][0] + R2[i][1]) / 2 + (m.a - m.d) / 2; /* het echte lettervlak in het midden */
      g += '<text x="' + cx + '" y="' + y.toFixed(1) + '" text-anchor="middle" font-family="' + (embed ? fam(k) : F[0]) + ", '" + fam(k) + "', sans-serif" + '" font-weight="' + F[2] + '" font-size="' + px.toFixed(1) + '" fill="' + C[1] + '"' + (i ? ' opacity=".88"' : '') +
        (sx < 1 ? ' transform="translate(' + cx + ' 0) scale(' + sx.toFixed(4) + ' 1) translate(' + (-cx) + ' 0)"' : '') + '>' + xe(t) + '</text>';
    });
    var st = FB[k] ? '<style>@font-face{font-family:"' + fam(k) + '";font-weight:' + F[2] + ';src:url(data:font/woff2;base64,' + FB[k] + ') format("woff2")}</style>' : "";
    return { w: W, h: H, s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '">' + (embed ? st : "") + g + '</svg>' };
  }
  function png() {
    var v = svg(true);
    return new Promise(function (res, rej) {
      var im = new Image(), u = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" }));
      im.onload = function () { var c = document.createElement("canvas"); c.width = v.w; c.height = v.h; var x = c.getContext("2d"); x.drawImage(im, 0, 0); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(); }, "image/png"); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(); }; im.src = u;
    });
  }
  function fname(ext) { return "stationsbord-" + (names()[0] || "bord").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + S.sty.toLowerCase() + "." + ext; }
  function dl(b, n) { var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- venster ---------- */
  function shell() {
    if ($("bdd")) return;
    var st = document.createElement("style");
    st.textContent = "#bdd .bdbd{overflow:auto;min-height:0}#bdd .bdg{display:grid;grid-template-columns:330px minmax(0,1fr)}#bdd .bdl{padding:18px 20px;border-right:1px solid var(--ln);display:flex;flex-direction:column;gap:14px}" +
      "#bdd .bdr{padding:22px;display:flex;flex-direction:column;gap:16px;background:radial-gradient(120% 90% at 50% 0%,#132550,transparent 70%)}#bdd h4{margin:0 0 6px;font-size:13px;color:var(--dm);font-weight:700}" +
      "#bdd input{width:100%;max-width:none}#bdd .seg{display:flex;gap:4px;flex-wrap:wrap}#bdd .seg button{flex:1;padding:8px 10px;font-size:14px;font-weight:700}#bdd .seg button[aria-pressed=true]{background:rgba(77,124,255,.2);border-color:#4d7cff}" +
      "#bdd .sty{display:grid;grid-template-columns:1fr 1fr;gap:8px}#bdd .sty button{padding:8px;font-size:13px;font-weight:700;text-align:center}#bdd .sty button[aria-pressed=true]{border-color:#4d7cff;background:#13224a}" +
      "#bdd .sty i{display:block;height:20px;border-radius:5px;margin-bottom:6px}#bdd .fnt button{flex:1 1 45%}" +
      "#bdd .pv{border-radius:14px;max-width:100%;display:block;margin:0 auto;box-shadow:0 18px 40px rgba(0,0,0,.45)}#bdd .bdb{display:flex;gap:8px;flex-wrap:wrap}" +
      "#bdd .bdgo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800}#bdd .bdts{min-height:18px;color:#1fd38a;font-size:13px;font-weight:600}#bdd .bdn{font-size:12.5px;color:var(--dm)}" +
      "@media(max-width:760px){#bdd .bdg{grid-template-columns:1fr}#bdd .bdl{border-right:0;border-bottom:1px solid var(--ln)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "bdd"; d.className = "abx"; d.setAttribute("aria-labelledby", "bddt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="bddt">' + esc(L3("Stationsbord", "Panneau de gare", "Bahnhofsschild")) + '</h2><p>' + esc(L3("Naambord voor op het perron", "Panneau de nom pour le quai", "Namensschild für den Bahnsteig")) + '</p></div>' +
      '<button type="button" class="abclose" id="bddx" aria-label="Sluiten / Fermer">✕</button></header><div class="bdbd"><div class="bdg"><div class="bdl" id="bdl"></div><div class="bdr" id="bdr"></div></div></div>';
    document.body.appendChild(d);
    $("bddx").onclick = function () { d.close(); };
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.lang) S.lang = x.lang; else if (x.sty) S.sty = x.sty; else if (x.font) S.font = x.font; else if (x.fmt) S.fmt = x.fmt;
      else if (x.bd === "png") { png().then(function (bl) { dl(bl, fname("png")); toast(TX("PNG gedownload", "PNG téléchargé")); }, function () { toast(TX("Lukt niet", "Impossible")); }); return; }
      else if (x.bd === "svg") { dl(new Blob([svg(true).s], { type: "image/svg+xml" }), fname("svg")); toast(TX("SVG gedownload", "SVG téléchargé")); return; }
      else if (x.bd === "cp") { png().then(function (bl) { return navigator.clipboard.write([new ClipboardItem({ "image/png": bl })]); }).then(function () { toast(TX("Gekopieerd", "Copié")); }, function () { toast(TX("Kopiëren lukt hier niet; gebruik PNG", "Copie impossible ici ; utilise PNG")); }); return; }
      else return;
      keep(); win();
    });
    d.addEventListener("input", function (e) { if (e.target.id === "bdst") { S.st = e.target.value; keep(); preview(); } });
  }
  function seg(list, cur, key, cls) { return '<div class="seg ' + (cls || "") + '">' + list.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + esc(o[1]) + '</button>'; }).join("") + '</div>'; }
  function win() {
    var A = $("bdl"), B = $("bdr"); if (!A) return;
    var SW = { A: "background:#022356;box-shadow:inset 0 0 0 2px #022356,inset 0 0 0 4px #f2f4f7", B: "background:#0b1736;box-shadow:inset 0 -4px 0 #ff4136", C: "background:#f4f6fa;box-shadow:inset 0 0 0 2px #0b1736", D: "background:#ffc917;box-shadow:inset 0 0 0 2px #060b18" };
    A.innerHTML = '<div><h4><label for="bdst">' + esc(L3("Station", "Gare", "Bahnhof")) + '</label></h4><input id="bdst" list="bdstl" autocomplete="off" maxlength="60" value="' + esc(S.st) + '" placeholder="' + esc(L3("Kies of typ een naam", "Choisis ou tape un nom", "Wähle oder tippe einen Namen")) + '">' +
      '<datalist id="bdstl">' + stations().map(function (x) { return '<option value="' + esc(TX(x.n, x.nf || x.n)) + '">'; }).join("") + '</datalist></div>' +
      '<div><h4>' + esc(L3("Naam in", "Nom en", "Name auf")) + '</h4>' + seg([["nl", "NL"], ["fr", "FR"], ["both", "NL + FR"]], S.lang, "lang") + '</div>' +
      '<div><h4>' + esc(L3("Stijl", "Style", "Stil")) + '</h4><div class="sty">' + Object.keys(STY).map(function (k) { return '<button type="button" data-sty="' + k + '" aria-pressed="' + (S.sty === k) + '"><i style="' + SW[k] + '"></i>' + k + " · " + esc(L3(STY[k][0], STY[k][1], STY[k][2])) + '</button>'; }).join("") + '</div></div>' +
      '<div><h4>' + esc(L3("Letter", "Police", "Schrift")) + '</h4>' + seg(Object.keys(FONTS).map(function (k) { return [k, FONTS[k][0]]; }), S.font, "font", "fnt") + '</div>' +
      '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + '</h4>' + seg([["lang", L3("Lang (9:1)", "Long (9:1)", "Lang (9:1)")], ["kort", L3("Kort (4:1)", "Court (4:1)", "Kurz (4:1)")]], S.fmt, "fmt") + '</div>' +
      '<p class="bdn">' + esc(L3("Lange namen worden vanzelf kleiner en smaller gezet, nooit afgekapt. Alle letters hebben een open licentie.", "Les noms longs sont réduits automatiquement, jamais coupés. Toutes les polices sont sous licence libre.", "Lange Namen werden automatisch kleiner und schmaler gesetzt, nie abgeschnitten. Alle Schriften haben eine offene Lizenz.")) + '</p>';
    B.innerHTML = '<img class="pv" id="bdpv" alt="">' +
      '<div class="bdb"><button type="button" class="bdgo" data-bd="png">⬇ ' + esc(L3("PNG downloaden", "Télécharger PNG", "PNG herunterladen")) + '</button><button type="button" data-bd="svg">⬇ SVG</button><button type="button" data-bd="cp">' + esc(L3("Kopiëren", "Copier", "Kopieren")) + '</button></div><div class="bdts" id="bdts" role="status"></div>';
    preview();
  }
  var PU = "";
  function preview() {
    var im = $("bdpv"); if (!im) return; var k = S.font;
    var go = function () { var v = svg(true); if (PU) URL.revokeObjectURL(PU); PU = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" })); im.src = PU; im.alt = names().join(" / "); im.dataset.sty = S.sty; im.dataset.font = k; };
    if (FB[k]) go(); else (font(k) || Promise.reject()).then(go, go);
  }
  function open() {
    if (!adm()) return; shell(); var d = $("bdd"); if (!d.open) d.showModal(); win();
    net().then(function () { if ($("bdd") && $("bdd").open) { var v = $("bdst") && $("bdst").value; win(); if (v != null && $("bdst")) $("bdst").value = v; } }, function () {});
  }
  window.HSBord = { open: open, _svg: svg, _png: png, _state: function () { return S; }, _font: font };
})();
