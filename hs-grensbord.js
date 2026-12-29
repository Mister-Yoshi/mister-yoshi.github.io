/* HS-Diensten – Grensborden (alleen beheerder).
   Ruitvormige grensborden zoals vroeger langs het spoor: bovenaan het doorgestreepte merk ("hier houdt het op"),
   daaronder het merk dat begint. Stijl klassiek emaille (zwart op crème), schoon. Vooral voor de oude grensovergangen
   van vóór de hereniging: HS – Südhoggynesische Bundesbahnen en HS – Chemins de fer nationaux du Nord-Hoggynesiën.
   PNG (transparant, groot) of SVG (met de letter erin). Keuzes op dit apparaat (localStorage hs_grens). Geen Worker.
   Nodig op de pagina: $, TX, esc, PERM, HS.logo. */
(function () {
  "use strict";
  /* merken: [code, NL-naam, FR-naam, DE-naam, vorm] — vorm: logo | tekst | ovaal | cirkel */
  var MERK = [
    ["hs", "HS-logo", "Logo CFH", "HE-Logo", "logo"],
    ["HS", "HS · CFH · HE (letters)", "HS · CFH · HE (lettres)", "HS · CFH · HE (Buchstaben)", "tekst"],
    ["SHB", "SHB · Südhoggynesische Bundesbahnen", "SHB · Südhoggynesische Bundesbahnen", "SHB · Südhoggynesische Bundesbahnen", "ovaal"],
    ["CFN", "CFN · Chemins de fer nationaux du Nord-Hoggynesiën", "CFN · Chemins de fer nationaux du Nord-Hoggynesiën", "CFN · Chemins de fer nationaux du Nord-Hoggynesiën", "cirkel"],
    ["HSInfra", "HSInfra", "CFH Infra", "HE Infra", "tekst"],
    ["eigen", "Eigen tekst…", "Texte libre…", "Eigener Text…", "tekst"]
  ];
  var S = { a: "hs", b: "SHB", ea: "", eb: "", n: "2", paal: "1", hl: "HS" }, FB = null, FL = null;
  try { var o = JSON.parse(localStorage.getItem("hs_grens") || "{}"); if (o && typeof o === "object") Object.keys(S).forEach(function (k) { if (typeof o[k] === "string") S[k] = o[k]; }); } catch (e) {}
  ["a", "b"].forEach(function (k) { if (S[k] === "CFH" || S[k] === "HE") { S.hl = S[k]; S[k] = "HS"; } }); if (["HS", "CFH", "HE"].indexOf(S.hl) < 0) S.hl = "HS";
  function keep() { try { localStorage.setItem("hs_grens", JSON.stringify(S)); } catch (e) {} }
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function mk(c) { for (var i = 0; i < MERK.length; i++) if (MERK[i][0] === c) return MERK[i]; return MERK[0]; }
  function mName(m) { return de() ? m[3] : TX(m[1], m[2]); }
  function xe(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function toast(t) { var e = $("grts"); if (!e) return; e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2400); }
  function font() {
    if (FL) return FL;
    FL = fetch("fonts/bord/outfit-700.woff2").then(function (r) { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }).then(function (buf) {
      var b = new Uint8Array(buf), s = ""; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
      FB = btoa(s); try { var ff = new FontFace("HSGrens", buf, { weight: "700" }); document.fonts.add(ff); return ff.load(); } catch (e) {}
    });
    FL.catch(function () { FL = null; }); return FL;
  }

  /* ---------- tekenen ---------- */
  var INK = "#141414", BG = "#f2efe6";
  function txt(cx, cy, t, px, ls) { return '<text x="' + cx + '" y="' + (cy + px * .36) + '" text-anchor="middle" font-family="HSGrens,Outfit,sans-serif" font-weight="700" font-size="' + px + '"' + (ls ? ' letter-spacing="' + ls + '"' : "") + ' fill="' + INK + '">' + xe(t) + "</text>"; }
  function fit(t, max, base) { var n = Math.max(1, String(t).length); return Math.min(base, max / (n * .62)); }
  function mark(code, eig, cx, cy, R) {
    var m = mk(code), f = m[4];
    if (code === "eigen") { var t = String(eig || "").trim().slice(0, 14) || "?"; return txt(cx, cy, t.toUpperCase(), fit(t, R * 1.05, R * .34)); }
    if (f === "logo") { var sc = R * .0105, w = 48 * sc, h = 30 * sc; return '<g transform="translate(' + (cx - w / 2) + "," + (cy - h / 2) + ") scale(" + sc + ')" fill="' + INK + '"><path d="M10 2h12L14 28H2z"/><path d="M24 2h12l-8 26H16z"/><path d="M38 2h8l-8 26h-8z"/></g><rect x="' + (cx - R * .5) + '" y="' + (cy - R * .27) + '" width="' + R + '" height="' + R * .54 + '" rx="' + R * .27 + '" fill="none" stroke="' + INK + '" stroke-width="' + R * .05 + '"/>'; }
    if (code === "HS") return txt(cx, cy, S.hl, R * .4); /* CFH en HE zijn de HS in het Frans en Duits: één merk, de taal kies je */
    var lab = code === "HSInfra" ? (de() ? "HE Infra" : TX("HSInfra", "CFH Infra")) : code;
    if (f === "ovaal") return '<rect x="' + (cx - R * .5) + '" y="' + (cy - R * .24) + '" width="' + R + '" height="' + R * .48 + '" rx="' + R * .24 + '" fill="none" stroke="' + INK + '" stroke-width="' + R * .055 + '"/>' + txt(cx, cy, lab, R * .3, R * .01);
    if (f === "cirkel") return '<circle cx="' + cx + '" cy="' + cy + '" r="' + R * .36 + '" fill="none" stroke="' + INK + '" stroke-width="' + R * .055 + '"/>' + txt(cx, cy, lab, R * .25);
    return txt(cx, cy, lab, fit(lab, R * 1.05, R * .4));
  }
  function ruit(cx, cy, R, code, eig, cross) {
    var p = function (k) { return "M" + cx + " " + (cy - R * k) + " L" + (cx + R * k) + " " + cy + " L" + cx + " " + (cy + R * k) + " L" + (cx - R * k) + " " + cy + " Z"; };
    var s = '<path d="' + p(1) + '" fill="' + BG + '" stroke="' + INK + '" stroke-width="' + R * .05 + '" stroke-linejoin="round"/><path d="' + p(.86) + '" fill="none" stroke="' + INK + '" stroke-width="' + R * .018 + '" stroke-linejoin="round"/>';
    [[0, -.62], [.62, 0], [0, .62], [-.62, 0]].forEach(function (d) { s += '<circle cx="' + (cx + d[0] * R) + '" cy="' + (cy + d[1] * R) + '" r="' + R * .042 + '" fill="#4a4a4a"/>'; });
    s += mark(code, eig, cx, cy, R);
    if (cross) { var ln = '<line x1="' + (cx - R * .44) + '" y1="' + (cy + R * .44) + '" x2="' + (cx + R * .44) + '" y2="' + (cy - R * .44) + '" stroke-linecap="round" '; s += ln + 'stroke="' + BG + '" stroke-width="' + R * .16 + '"/>' + ln + 'stroke="' + INK + '" stroke-width="' + R * .075 + '"/>'; }
    return s;
  }
  function svg(embed) {
    var R = 200, G = R * 2 + 24, n = S.n, two = n === "2", W = R * 2 + 40, top = 20, paal = S.paal === "1";
    var H = (two ? G + R * 2 : R * 2) + top * 2 + (paal ? R * 1.1 : 0), cx = W / 2, s = "";
    if (paal) s += '<rect x="' + (cx - R * .07) + '" y="' + (top + R * .3) + '" width="' + R * .14 + '" height="' + (H - top - R * .3) + '" fill="#2f3a30"/>';
    if (two) { s += ruit(cx, top + R, R, S.a, S.ea, true) + ruit(cx, top + R + G, R, S.b, S.eb, false); }
    else if (n === "a") s += ruit(cx, top + R, R, S.a, S.ea, true);
    else s += ruit(cx, top + R, R, S.b, S.eb, false);
    var fd = embed && FB ? '<style>@font-face{font-family:HSGrens;src:url(data:font/woff2;base64,' + FB + ') format("woff2");font-weight:700}</style>' : "";
    return { s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '">' + fd + s + "</svg>", w: W, h: H };
  }
  function png() {
    var v = svg(true), K = 3;
    return new Promise(function (res, rej) {
      var im = new Image(), u = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" }));
      im.onload = function () { var c = document.createElement("canvas"); c.width = v.w * K; c.height = v.h * K; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(); }, "image/png"); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(); }; im.src = u;
    });
  }
  function slug(c, e) { return (c === "eigen" ? (e || "eigen") : c).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bord"; }
  function fname(ext) { return "grensbord-" + (S.n === "b" ? "" : slug(S.a, S.ea)) + (S.n === "2" ? "-" : "") + (S.n === "a" ? "" : slug(S.b, S.eb)) + "." + ext; }
  function dl(b, nm) { var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = nm; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- venster ---------- */
  function shell() {
    if ($("grd")) return;
    var st = document.createElement("style");
    st.textContent = "#grd .grbd{overflow:auto;min-height:0}#grd .grg{display:grid;grid-template-columns:330px minmax(0,1fr)}#grd .grl{padding:18px 20px;border-right:1px solid var(--ln);display:flex;flex-direction:column;gap:14px}" +
      "#grd .grr{padding:22px;display:flex;flex-direction:column;gap:16px;align-items:center;background:radial-gradient(120% 90% at 50% 0%,#132550,transparent 70%)}#grd h4{margin:0 0 6px;font-size:13px;color:var(--dm);font-weight:700}" +
      "#grd select,#grd input{width:100%;max-width:none}#grd select{font:inherit;color:var(--ink);background:#071022;border:1px solid var(--ln);border-radius:10px;padding:10px 12px}#grd .seg{display:flex;gap:4px;flex-wrap:wrap}#grd .seg button{flex:1;padding:8px 10px;font-size:14px;font-weight:700}#grd .seg button[aria-pressed=true]{background:rgba(77,124,255,.2);border-color:#4d7cff}" +
      "#grd .pv{max-height:62vh;max-width:100%;display:block;filter:drop-shadow(0 18px 30px rgba(0,0,0,.5))}#grd .grb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}" +
      "#grd .grgo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800}#grd .grts{min-height:18px;color:#1fd38a;font-size:13px;font-weight:600}#grd .grn{font-size:12.5px;color:var(--dm)}" +
      "@media(max-width:760px){#grd .grg{grid-template-columns:1fr}#grd .grl{border-right:0;border-bottom:1px solid var(--ln)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "grd"; d.className = "abx"; d.setAttribute("aria-labelledby", "grdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="grdt">' + esc(L3("Grensborden", "Panneaux de frontière", "Grenzschilder")) + '</h2><p>' + esc(L3("Bord langs het spoor waar een spoorwegbedrijf ophoudt en een ander begint", "Panneau le long de la voie, là où une compagnie s’arrête et une autre commence", "Schild an der Strecke, wo eine Bahn endet und eine andere beginnt")) + '</p></div>' +
      '<button type="button" class="abclose" id="grdx" aria-label="Sluiten / Fermer">✕</button></header><div class="grbd"><div class="grg"><div class="grl" id="grl"></div><div class="grr" id="grr"></div></div></div>';
    document.body.appendChild(d);
    $("grdx").onclick = function () { d.close(); };
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.hl) S.hl = x.hl; else if (x.gn) S.n = x.gn; else if (x.gp) S.paal = x.gp;
      else if (x.gr === "wis") { var t = S.a, te = S.ea; S.a = S.b; S.ea = S.eb; S.b = t; S.eb = te; }
      else if (x.gr === "png") { png().then(function (bl) { dl(bl, fname("png")); toast(TX("PNG gedownload", "PNG téléchargé")); }, function () { toast(TX("Lukt niet", "Impossible")); }); return; }
      else if (x.gr === "svg") { dl(new Blob([svg(true).s], { type: "image/svg+xml" }), fname("svg")); toast(TX("SVG gedownload", "SVG téléchargé")); return; }
      else if (x.gr === "cp") { png().then(function (bl) { return navigator.clipboard.write([new ClipboardItem({ "image/png": bl })]); }).then(function () { toast(TX("Gekopieerd", "Copié")); }, function () { toast(TX("Kopiëren lukt hier niet; gebruik PNG", "Copie impossible ici ; utilise PNG")); }); return; }
      else return;
      keep(); win();
    });
    d.addEventListener("change", function (e) { var id = e.target.id; if (id === "gra" || id === "grb") { S[id === "gra" ? "a" : "b"] = e.target.value; keep(); win(); } });
    d.addEventListener("input", function (e) { var id = e.target.id; if (id === "grea" || id === "greb") { S[id === "grea" ? "ea" : "eb"] = e.target.value; keep(); preview(); } });
  }
  function seg(list, cur, key) { return '<div class="seg">' + list.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function pick(id, cur, eid, ev, lab) {
    return '<div><h4><label for="' + id + '">' + esc(lab) + '</label></h4><select id="' + id + '">' + MERK.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === cur ? " selected" : "") + ">" + esc(mName(m)) + "</option>"; }).join("") + "</select>" +
      (cur === "eigen" ? '<input id="' + eid + '" maxlength="14" style="margin-top:6px" value="' + esc(ev) + '" placeholder="' + esc(L3("Bijv. SNH", "Ex. SNH", "z. B. SNH")) + '">' : "") + "</div>";
  }
  function win() {
    var A = $("grl"), B = $("grr"); if (!A) return;
    A.innerHTML = pick("gra", S.a, "grea", S.ea, L3("Houdt op (doorgestreept, boven)", "S’arrête (barré, en haut)", "Endet (durchgestrichen, oben)")) +
      pick("grb", S.b, "greb", S.eb, L3("Begint (onder)", "Commence (en bas)", "Beginnt (unten)")) +
      (S.a === "HS" || S.b === "HS" ? '<div><h4>' + esc(L3("HS in de taal van het gewest", "La CFH dans la langue de la région", "HE in der Sprache der Region")) + "</h4>" + seg([["HS", "HS"], ["CFH", "CFH"], ["HE", "HE"]], S.hl, "hl") + "</div>" : "") +
      '<div class="seg"><button type="button" data-gr="wis">⇅ ' + esc(L3("Omdraaien (andere kant van de grens)", "Inverser (l’autre côté)", "Umdrehen (andere Seite)")) + "</button></div>" +
      '<div><h4>' + esc(L3("Borden", "Panneaux", "Schilder")) + "</h4>" + seg([["2", L3("Allebei", "Les deux", "Beide")], ["a", L3("Alleen boven", "Haut seul", "Nur oben")], ["b", L3("Alleen onder", "Bas seul", "Nur unten")]], S.n, "gn") + "</div>" +
      '<div><h4>' + esc(L3("Paal", "Poteau", "Mast")) + "</h4>" + seg([["1", L3("Met paal", "Avec poteau", "Mit Mast")], ["0", L3("Zonder", "Sans", "Ohne")]], S.paal, "gp") + "</div>" +
      '<p class="grn">' + esc(L3("Klassiek emaille: zwart op crème. Bovenaan het merk dat ophoudt, doorgestreept; daaronder het merk dat begint. De PNG is transparant.", "Émail classique : noir sur crème. En haut la compagnie qui s’arrête, barrée ; en dessous celle qui commence. Le PNG est transparent.", "Klassisches Emaille: schwarz auf Creme. Oben die endende Bahn, durchgestrichen; darunter die beginnende. Das PNG ist transparent.")) + "</p>";
    B.innerHTML = '<img class="pv" id="grpv" alt="">' +
      '<div class="grb"><button type="button" class="grgo" data-gr="png">⬇ ' + esc(L3("PNG downloaden", "Télécharger PNG", "PNG herunterladen")) + '</button><button type="button" data-gr="svg">⬇ SVG</button><button type="button" data-gr="cp">' + esc(L3("Kopiëren", "Copier", "Kopieren")) + '</button></div><div class="grts" id="grts" role="status"></div>';
    preview();
  }
  var PU = "";
  function preview() {
    var im = $("grpv"); if (!im) return;
    var go = function () { var v = svg(true); if (PU) URL.revokeObjectURL(PU); PU = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" })); im.src = PU; im.alt = L3("Grensbord", "Panneau de frontière", "Grenzschild"); im.dataset.a = S.a; im.dataset.b = S.b; };
    if (FB) go(); else (font() || Promise.reject()).then(go, go);
  }
  function open() { if (!adm()) return; shell(); var d = $("grd"); if (!d.open) d.showModal(); win(); }
  window.HSGrens = { open: open, _svg: svg, _png: png, _state: function () { return S; } };
})();
