/* HS-Diensten – Treinstickers (alleen beheerder).
   Soorten: "Afval" (liggend, één taal, eigen getekend blikje) en "Camerabewaking".
   Maakt de sticker "Camerabewaking" voor in de trein als PNG of SVG, in HS-stijl (donkere kop met logo en driekleur, wit vlak,
   het officiële camerapictogram: rode lijn met zwarte rand en grijze vulling). Meertalig op één sticker: NL, FR, DE en/of EN.
   Bedrijfsgegevens (naam, adres, contact, datum van de camerawet) komen uit de Worker (?hsorg) en gelden voor alles:
   de beheerder past ze hier aan en slaat ze op. Keuzes van dit apparaat (talen, formaat) in localStorage hs_sticker.
   Nodig op de pagina: $, T, TX, esc, PERM, HS.logo, TRAIN_API, TOK. */
(function () {
  "use strict";
  var FONTS = { r: ["fonts/bord/outfit-500.woff2", 500], b: ["fonts/bord/outfit-700.woff2", 700] }, FB = {}, FL = null;
  var FMT = { a: [10, 14], b: [7, 10] }, FMTA = { a: [14, 7], b: [10, 5] };
  /* kind: cam = camerabewaking (meertalig, staand), afv = afval (één taal, liggend) */
  var S = { kind: "cam", lg: ["nl", "fr", "de", "en"], fmt: "a", al: "nl", afmt: "a" }, ORG = null, OERR = "", BUSY = false;
  try { var o = JSON.parse(localStorage.getItem("hs_sticker") || "{}"); if (o && Array.isArray(o.lg)) S.lg = o.lg.filter(function (x) { return /^(nl|fr|de|en)$/.test(x); }); if (o && FMT[o.fmt]) S.fmt = o.fmt;
    if (o && /^(cam|afv)$/.test(o.kind)) S.kind = o.kind; if (o && /^(nl|fr|de|en)$/.test(o.al)) S.al = o.al; if (o && FMTA[o.afmt]) S.afmt = o.afmt; } catch (e) {}
  if (!S.lg.length) S.lg = ["nl", "fr", "de", "en"];
  function keep() { try { localStorage.setItem("hs_sticker", JSON.stringify(S)); } catch (e) {} }
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function tok() { return typeof TOK !== "undefined" ? TOK : ""; }
  function toast(t) { var e = $("skts"); if (!e) return; e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); }
  var DEF = { nm: "HS N.V.", str: "Republieksplein 10", pc: "", pl: "Adlersteen", mail: "privacy@hs.hg", web: "hs.hg/privacy", wd: "2019-05-14" };

  /* ---------- letters (Outfit, open licentie), ook als base64 in de SVG ---------- */
  function fonts() {
    if (FL) return FL;
    FL = Promise.all(Object.keys(FONTS).map(function (k) {
      return fetch(FONTS[k][0]).then(function (r) { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }).then(function (buf) {
        var b = new Uint8Array(buf), s = "", i; for (i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        FB[k] = btoa(s); var ff = new FontFace("HSSticker", buf, { weight: String(FONTS[k][1]) }); document.fonts.add(ff); return ff.load();
      });
    }));
    FL.catch(function () { FL = null; });
    return FL;
  }

  /* ---------- teksten per taal ---------- */
  var MND = { nl: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
    fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] };
  function dTx(iso, lg) { var p = String(iso || DEF.wd).split("-"), y = +p[0], m = (+p[1] || 1) - 1, d = +p[2] || 1;
    return lg === "de" ? d + ". " + MND.de[m] + " " + y : lg === "en" ? d + " " + MND.en[m] + " " + y : (lg === "fr" && d === 1 ? "1er" : d) + " " + MND[lg][m] + " " + y; }
  function law(lg, o) { var d = dTx(o.wd, lg);
    return { nl: "Camerabewaking – Camerawet van " + d, fr: "Surveillance par caméra – Loi du " + d, de: "Kameraüberwachung – Gesetz vom " + d, en: "Camera surveillance – Law of " + d }[lg]; }
  var VAL = { nl: "Geldig in Hoggynesië", fr: "Valable en Hoggynésie", de: "Gültig in Hoggynesien", en: "Valid in Hoggynesia" };
  var LAND = { nl: "Hoggynesië", fr: "Hoggynésie", de: "Hoggynesien", en: "Hoggynesia" };
  var BRAND = { nl: "Hoggynesische Spoorwegen", fr: "Chemin de Fer Hoggynesiéns", de: "Hoggynesische Eisenbahnen", en: "Hoggynesische Spoorwegen" };

  /* ---------- het camerapictogram (rode lijn met zwarte rand, grijze vulling), viewBox 0 0 240 240 ---------- */
  function cam() {
    var G = "#dcd9d4", R = "#e3262b", K = "#111", s = "";
    function part(d) { return '<path d="' + d + '" fill="none" stroke="' + K + '" stroke-width="8.5" stroke-linejoin="round" stroke-linecap="round"/><path d="' + d + '" fill="' + G + '" stroke="' + R + '" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>'; }
    function ring(cx, cy, r, f) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + K + '" stroke-width="8.5"/><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + (f || G) + '" stroke="' + R + '" stroke-width="4.5"/>'; }
    s += part("M122 196 L152 182 Q166 175 164 160 L160 122 L144 124 L147 158 Q148 166 140 170 L114 183 Z");
    s += ring(103, 196, 21) + ring(103, 196, 9, "#fff");
    s += '<g transform="rotate(-22 120 90)">' + part("M74 104 H196 Q204 104 204 112 V118 Q204 126 196 126 H84 Q74 126 74 116 Z") +
      part("M66 46 H182 V58 H200 V104 H66 Z") + part("M66 48 L86 52 V100 L66 104 Z") + ring(60, 76, 30) + ring(54, 76, 25) + ring(50, 76, 17) + "</g>";
    return s;
  }

  /* ---------- tekenen: één SVG (voorbeeld, PNG en SVG). Eenheden: 1 = 0,1 mm ---------- */
  var MC = document.createElement("canvas").getContext("2d");
  function tw(t, w, px) { MC.font = w + " " + px + "px HSSticker, Outfit, sans-serif"; return MC.measureText(t).width; }
  function xe(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  /* grootste lettergrootte (tot max) waarbij elke regel in de breedte past */
  function fit(lines, w, max, wd) { var px = max; lines.forEach(function (t) { var m = tw(t, w, 100); if (m > 0) px = Math.min(px, 100 * wd / m); }); return px; }
  function svg(embed) { return S.kind === "afv" ? svgAfv(embed) : svgCam(embed); }
  function fontCss(embed) { return embed && FB.r ? '<style>@font-face{font-family:"HSSticker";font-weight:500;src:url(data:font/woff2;base64,' + FB.r + ') format("woff2")}@font-face{font-family:"HSSticker";font-weight:700;src:url(data:font/woff2;base64,' + FB.b + ') format("woff2")}</style>' : ""; }

  /* ---------- sticker afval: turquoise vlak met witte binnenrand, eigen getekend blikje linksonder (loopt van de sticker af),
     slogan groot in wit, kleine regel in donkerblauw, rechts een donkere merkbalk met driekleur, HS-logo en de naam. Eén taal. ---------- */
  var AFV = {
    nl: { t: ["Mik raak:", "afval hoort", "in de bak."], s: ["Samen houden we", "de trein schoon."] },
    fr: { t: ["Vise juste\u00a0:", "tes déchets", "à la poubelle."], s: ["Ensemble, gardons", "le train propre."] },
    de: { t: ["Gut gezielt:", "Müll gehört", "in den Eimer."], s: ["Gemeinsam halten wir", "den Zug sauber."] },
    en: { t: ["Aim well:", "rubbish goes", "in the bin."], s: ["Together we keep", "the train clean."] } };
  /* het blikje, rechtop getekend in 0..230 × 0..340 (bovenkant = open deksel), in het midden ingedeukt */
  function can() {
    var s = '<defs><linearGradient id="skcg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#a81c15"/><stop offset=".35" stop-color="#ff4136"/><stop offset=".62" stop-color="#ff7b71"/><stop offset=".8" stop-color="#ff4136"/><stop offset="1" stop-color="#b8211a"/></linearGradient>' +
      '<linearGradient id="skcl" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#cfd3d6"/><stop offset=".55" stop-color="#ffffff"/><stop offset="1" stop-color="#c4c8cc"/></linearGradient></defs>';
    /* onderste helft (iets scheef) */
    s += '<g transform="rotate(9 115 205)"><path d="M28 196 L202 196 L202 312 Q202 330 115 332 Q28 330 28 312 Z" fill="url(#skcg)"/>' +
      '<path d="M28 300 Q115 318 202 300" fill="none" stroke="#8f1812" stroke-width="5" opacity=".55"/></g>';
    /* bovenste helft */
    s += '<path d="M24 46 L206 46 L206 170 L24 170 Z" fill="url(#skcg)"/>';
    /* deuk: gekreukte band met plooien */
    s += '<path d="M24 166 L206 166 L214 182 L196 194 L206 206 L30 208 L16 196 L34 186 Z" fill="#8f1812"/>' +
      '<path d="M34 186 L70 176 L104 190 L142 174 L178 188 L196 194 L178 200 L140 186 L104 200 L68 186 Z" fill="#ff7b71" opacity=".9"/>' +
      '<path d="M70 176 L80 168 M142 174 L150 166 M104 200 L110 208" stroke="#5e0f0b" stroke-width="4" stroke-linecap="round"/>';
    /* etiket met de drie HS-blokjes */
    s += '<rect x="24" y="84" width="182" height="58" fill="url(#skcl)"/><g transform="translate(78 92) scale(1.45)"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></g>';
    /* glans en deksel */
    s += '<rect x="150" y="52" width="12" height="108" rx="6" fill="#fff" opacity=".35"/>';
    s += '<ellipse cx="115" cy="46" rx="91" ry="24" fill="#b9bec2"/><ellipse cx="115" cy="44" rx="76" ry="17" fill="#7d8388"/><ellipse cx="115" cy="47" rx="66" ry="12" fill="#9aa0a5"/>' +
      '<path d="M96 34 Q115 22 134 34 L128 44 Q115 38 102 44 Z" fill="#dfe2e4"/><ellipse cx="110" cy="52" rx="14" ry="5" fill="#2b2f33"/>';
    return s;
  }
  function svgAfv(embed) {
    var F = FMTA[S.afmt], W = F[0] * 100, H = F[1] * 100, k = W / 1400, X = AFV[S.al] || AFV.nl, g = "";
    var r = 48 * k, bw = 190 * k, bx = W - bw, ins = 24 * k, sw = 5 * k;
    g += '<clipPath id="skc"><rect width="' + W + '" height="' + H + '" rx="' + r + '"/></clipPath><g clip-path="url(#skc)">';
    g += '<rect width="' + W + '" height="' + H + '" fill="#2fb3a4"/>';
    /* zacht schuin vlak achter de tekst (het HS-motief) */
    g += '<path d="M' + (520 * k) + ' 0 H' + (1010 * k) + ' L' + (830 * k) + ' ' + H + ' H' + (340 * k) + ' Z" fill="#ffffff" opacity=".07"/>';
    /* merkbalk met driekleur aan de linkerkant */
    var st = 9 * k; g += '<rect x="' + bx + '" width="' + bw + '" height="' + H + '" fill="#0c1630"/>' +
      '<rect x="' + (bx - 3 * st) + '" width="' + st + '" height="' + H + '" fill="#ff4136"/><rect x="' + (bx - 2 * st) + '" width="' + st + '" height="' + H + '" fill="#4d7cff"/><rect x="' + (bx - st) + '" width="' + st + '" height="' + H + '" fill="#a5a8ab"/>';
    /* blikje linksonder, loopt van de rand af */
    var cs = H / 700 * 1.62; g += '<g transform="translate(' + (-14 * k) + ' ' + (335 * k) + ') rotate(-24) scale(' + cs.toFixed(4) + ')">' + can() + "</g>";
    /* worp-boogje boven het blikje */
    g += '<path d="M' + (205 * k) + ' ' + (250 * k) + ' Q' + (260 * k) + ' ' + (95 * k) + ' ' + (395 * k) + ' ' + (120 * k) + '" fill="none" stroke="#fff" stroke-width="' + (7 * k) + '" stroke-linecap="round" stroke-dasharray="' + (2 * k) + ' ' + (20 * k) + '" opacity=".9"/>' +
      '<path d="M' + (382 * k) + ' ' + (78 * k) + ' L' + (412 * k) + ' ' + (101 * k) + ' L' + (378 * k) + ' ' + (120 * k) + '" fill="none" stroke="#fff" stroke-width="' + (7 * k) + '" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>';
    g += "</g>";
    /* witte binnenrand over de hele sticker */
    g += '<rect x="' + ins + '" y="' + ins + '" width="' + (W - 2 * ins) + '" height="' + (H - 2 * ins) + '" rx="' + (r - ins * .6) + '" fill="none" stroke="#fff" stroke-width="' + sw + '"/>';
    /* logo en merknaam in de balk */
    var ls = (bw - 70 * k) / 48, cx = bx + bw / 2; g += '<g transform="translate(' + (cx - 24 * ls) + ' ' + (H - ins - 40 * k - 30 * ls) + ') scale(' + ls.toFixed(4) + ')"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></g>';
    var bn = BRAND[S.al] || BRAND.nl, bl = H - 2 * ins - 120 * k - 30 * ls, bp = fit([bn], 700, 30 * k, bl);
    g += '<text transform="translate(' + (cx + bp * .36) + ' ' + (H - ins - 80 * k - 30 * ls) + ') rotate(-90)" font-weight="700" font-size="' + bp.toFixed(1) + '" fill="#c9d3ea" letter-spacing="' + (1.5 * k) + '">' + xe(bn) + "</text>";
    /* tekst: zo groot mogelijk in het vak tussen blikje en balk */
    var tx = 505 * k, tw2 = bx - 3 * st - tx - 50 * k, tp = fit(X.t, 700, 118 * k, tw2), sp = Math.min(fit(X.s, 500, 50 * k, tw2), tp * .46);
    var tl = tp * 1.08, sl = sp * 1.25, hTot = tl * (X.t.length - 1) + tp * .74 + 36 * k + sl * (X.s.length - 1) + sp * .74, y0 = (H - hTot) / 2 + tp * .74;
    X.t.forEach(function (t, i) { g += '<text x="' + tx + '" y="' + (y0 + i * tl).toFixed(1) + '" font-weight="700" font-size="' + tp.toFixed(1) + '" fill="#fff" letter-spacing="' + (-1.2 * k) + '">' + xe(t) + "</text>"; });
    var ys = y0 + (X.t.length - 1) * tl + 36 * k + sp * .74 + tp * .1;
    X.s.forEach(function (t, i) { g += '<text x="' + tx + '" y="' + (ys + i * sl).toFixed(1) + '" font-weight="500" font-size="' + sp.toFixed(1) + '" fill="#0c1630">' + xe(t) + "</text>"; });
    return { w: W, h: H, mm: F, s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + F[0] + 'cm" height="' + F[1] + 'cm" viewBox="0 0 ' + W + " " + H + '" font-family="HSSticker, Outfit, sans-serif">' + fontCss(embed) + g + "</svg>" };
  }

  function svgCam(embed) {
    var o = ORG || DEF, F = FMT[S.fmt], W = F[0] * 100, H = F[1] * 100, k = W / 1000, L = S.lg.length ? S.lg : ["nl"];
    var r = 60 * k, pad = 70 * k, hh = 150 * k, sh = 18 * k, g = "";
    g += '<clipPath id="skc"><rect width="' + W + '" height="' + H + '" rx="' + r + '"/></clipPath><g clip-path="url(#skc)">';
    g += '<rect width="' + W + '" height="' + H + '" fill="#fff"/><rect width="' + W + '" height="' + hh + '" fill="#0c1630"/>';
    g += '<rect y="' + hh + '" width="' + W / 3 + '" height="' + sh + '" fill="#ff4136"/><rect x="' + W / 3 + '" y="' + hh + '" width="' + W / 3 + '" height="' + sh + '" fill="#4d7cff"/><rect x="' + 2 * W / 3 + '" y="' + hh + '" width="' + (W / 3 + 1) + '" height="' + sh + '" fill="#a5a8ab"/>';
    var lh = 64 * k, ls = lh / 30; g += '<g transform="translate(' + pad + ' ' + (hh / 2 - lh / 2) + ') scale(' + ls + ')"><path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/></g>';
    var bx = pad + 48 * ls + 26 * k, br = BRAND[L[0]], bp = fit([br], 700, 50 * k, W - bx - pad);
    g += '<text x="' + bx + '" y="' + (hh / 2 + bp * .36) + '" font-weight="700" font-size="' + bp.toFixed(1) + '" fill="#fff">' + xe(br) + '</text>';
    g += '</g><rect x="' + 1.5 * k + '" y="' + 1.5 * k + '" width="' + (W - 3 * k) + '" height="' + (H - 3 * k) + '" rx="' + (r - 1.5 * k) + '" fill="none" stroke="#c7ccd6" stroke-width="' + 3 * k + '"/>';
    /* onderaan: adres links, "Geldig in" rechts; daarboven de wetregels; daartussen zo groot mogelijk het pictogram */
    var cw = W - 2 * pad, A = [o.nm, o.str, (o.pc ? o.pc + " " : "") + o.pl + ", " + LAND[L[0]]].concat(o.mail ? [o.mail] : [], o.web ? [o.web] : []), V = L.map(function (x) { return VAL[x]; });
    var fp = Math.min(fit(A, 500, 27 * k, cw * .54), fit(V, 700, 27 * k, cw * .42)), fl = fp * 1.36, nf = Math.max(A.length, V.length);
    var yF = H - pad * .85 - (nf - 1) * fl;
    A.forEach(function (t, i) { g += '<text x="' + pad + '" y="' + (yF + i * fl).toFixed(1) + '" font-weight="500" font-size="' + fp.toFixed(1) + '" fill="#1a1a1a">' + xe(t) + '</text>'; });
    V.forEach(function (t, i) { g += '<text x="' + (W - pad) + '" y="' + (yF + i * fl).toFixed(1) + '" text-anchor="end" font-weight="700" font-size="' + fp.toFixed(1) + '" fill="#1a1a1a">' + xe(t) + '</text>'; });
    var Lw = L.map(function (x) { return law(x, o); }), lp = fit(Lw, 500, 34 * k, cw), ll = lp * 1.42, yL = yF - fp * 1.9 - (Lw.length - 1) * ll;
    Lw.forEach(function (t, i) { g += '<text x="' + pad + '" y="' + (yL + i * ll).toFixed(1) + '" font-weight="500" font-size="' + lp.toFixed(1) + '" fill="#1a1a1a">' + xe(t) + '</text>'; });
    var top = hh + sh + 40 * k, bot = yL - lp - 40 * k, cs = Math.min(bot - top, cw * .82);
    g += '<g transform="translate(' + ((W - cs) / 2).toFixed(1) + ' ' + (top + (bot - top - cs) / 2).toFixed(1) + ') scale(' + (cs / 240).toFixed(4) + ')">' + cam() + '</g>';
    return { w: W, h: H, mm: F, s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + F[0] + 'cm" height="' + F[1] + 'cm" viewBox="0 0 ' + W + " " + H + '" font-family="HSSticker, Outfit, sans-serif">' + fontCss(embed) + g + "</svg>" };
  }
  /* PNG op 300 dpi */
  function png() {
    var v = svg(true), px = Math.round(v.mm[0] / 2.54 * 300), py = Math.round(v.mm[1] / 2.54 * 300);
    return new Promise(function (res, rej) {
      var im = new Image(), u = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" }));
      im.onload = function () { var c = document.createElement("canvas"); c.width = px; c.height = py; c.getContext("2d").drawImage(im, 0, 0, px, py); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(); }, "image/png"); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(); }; im.src = u;
    });
  }
  function fname(ext) { return S.kind === "afv" ? "hs-sticker-afval-" + S.al + "-" + FMTA[S.afmt].join("x") + "cm." + ext : "hs-sticker-camerabewaking-" + FMT[S.fmt].join("x") + "cm." + ext; }
  function dl(b, n) { var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- bedrijfsgegevens (Worker) ---------- */
  function loadOrg() {
    return fetch(TRAIN_API + "?hsorg=1", { cache: "no-store" }).then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error(); ORG = j.org; OERR = ""; DRAFT = null; }, function () { OERR = L3("Bedrijfsgegevens niet geladen; de standaard wordt getoond.", "Coordonnées non chargées ; valeurs par défaut affichées.", "Firmendaten nicht geladen; Standardwerte werden gezeigt."); });
  }
  function saveOrg() {
    var v = {}; ["nm", "str", "pc", "pl", "mail", "web", "wd"].forEach(function (k) { var e = $("sko_" + k); v[k] = e ? e.value : ""; });
    if (!v.nm.trim() || !v.str.trim() || !v.pl.trim()) { toast(L3("Naam, straat en plaats zijn nodig.", "Nom, rue et localité sont requis.", "Name, Straße und Ort sind nötig.")); return; }
    BUSY = true; win();
    fetch(TRAIN_API + "?hsorg=1", { method: "POST", body: JSON.stringify({ token: tok(), org: v }) }).then(function (r) { return r.json(); }).then(function (j) {
      BUSY = false; if (j && j.ok) { ORG = j.org; DRAFT = null; win(); toast(L3("Opgeslagen: geldt nu voor alles", "Enregistré : vaut maintenant partout", "Gespeichert: gilt jetzt überall")); }
      else { win(); toast(j && j.error === "rol" ? L3("Alleen de beheerder kan dit opslaan.", "Seul l’administrateur peut enregistrer.", "Nur die Verwaltung kann speichern.") : L3("Opslaan lukte niet.", "Échec de l’enregistrement.", "Speichern fehlgeschlagen.")); }
    }, function () { BUSY = false; win(); toast(L3("Opslaan lukte niet.", "Échec de l’enregistrement.", "Speichern fehlgeschlagen.")); });
  }

  /* ---------- venster ---------- */
  function shell() {
    if ($("skd")) return;
    var st = document.createElement("style");
    st.textContent = "#skd .bdbd{overflow:auto;min-height:0}#skd .bdg{display:grid;grid-template-columns:360px minmax(0,1fr)}#skd .bdl{padding:18px 20px;border-right:1px solid var(--ln);display:flex;flex-direction:column;gap:14px}" +
      "#skd .bdr{padding:22px;display:flex;flex-direction:column;gap:16px;align-items:center;background:radial-gradient(120% 90% at 50% 0%,#3c4148,#1d2028 75%)}#skd h4{margin:0 0 6px;font-size:13px;color:var(--dm);font-weight:700}" +
      "#skd .seg{display:flex;gap:4px;flex-wrap:wrap}#skd .seg button{flex:1;padding:8px 10px;font-size:14px;font-weight:700}#skd .seg button[aria-pressed=true]{background:rgba(77,124,255,.2);border-color:#4d7cff}" +
      "#skd .orgf{display:grid;grid-template-columns:1fr 1fr;gap:8px}#skd .orgf label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--dm)}#skd .orgf label.w{grid-column:1/-1}#skd .orgf input{width:100%;max-width:none;box-sizing:border-box}" +
      "#skd button.orgs{background:#1f4e8c!important;border-color:#4d7cff!important;font-weight:800;width:100%;margin-top:4px}#skd .orgn{font-size:12.5px;color:var(--dm)}#skd .orgn.bad{color:#ff8a80}" +
      "#skd .pv{width:min(380px,100%);height:auto;display:block;filter:drop-shadow(0 18px 30px rgba(0,0,0,.5))}#skd .pv[data-kind=afv]{width:min(600px,100%)}#skd .bdb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}" +
      "#skd .bdgo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800}#skd .bdts{min-height:18px;color:#1fd38a;font-size:13px;font-weight:600}" +
      "@media(max-width:760px){#skd .bdg{grid-template-columns:1fr}#skd .bdl{border-right:0;border-bottom:1px solid var(--ln)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "skd"; d.className = "abx"; d.setAttribute("aria-labelledby", "skdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="skdt">' + esc(L3("Treinstickers", "Autocollants de train", "Zugaufkleber")) + '</h2><p>' + esc(L3("Stickers voor in de trein", "Autocollants pour le train", "Aufkleber für den Zug")) + '</p></div>' +
      '<button type="button" class="abclose" id="skdx" aria-label="Sluiten / Fermer">✕</button></header><div class="bdbd"><div class="bdg"><div class="bdl" id="skl"></div><div class="bdr" id="skr"></div></div></div>';
    document.body.appendChild(d);
    $("skdx").onclick = function () { d.close(); };
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.lg) { var i = S.lg.indexOf(x.lg); if (i >= 0) { if (S.lg.length > 1) S.lg.splice(i, 1); } else S.lg = ["nl", "fr", "de", "en"].filter(function (y) { return y === x.lg || S.lg.indexOf(y) >= 0; }); }
      else if (x.fmt) S.fmt = x.fmt;
      else if (x.kind) S.kind = x.kind;
      else if (x.al) S.al = x.al;
      else if (x.afmt) S.afmt = x.afmt;
      else if (x.sk === "save") { saveOrg(); return; }
      else if (x.sk === "png") { png().then(function (bl) { dl(bl, fname("png")); toast(L3("PNG gedownload", "PNG téléchargé", "PNG heruntergeladen")); }, function () { toast(L3("Lukt niet", "Impossible", "Geht nicht")); }); return; }
      else if (x.sk === "svg") { dl(new Blob([svg(true).s], { type: "image/svg+xml" }), fname("svg")); toast(L3("SVG gedownload", "SVG téléchargé", "SVG heruntergeladen")); return; }
      else if (x.sk === "cp") { png().then(function (bl) { return navigator.clipboard.write([new ClipboardItem({ "image/png": bl })]); }).then(function () { toast(L3("Gekopieerd", "Copié", "Kopiert")); }, function () { toast(L3("Kopiëren lukt hier niet; gebruik PNG", "Copie impossible ici ; utilise PNG", "Kopieren geht hier nicht; nimm PNG")); }); return; }
      else return;
      keep(); win();
    });
    /* tijdens het typen meteen het voorbeeld bijwerken (opslaan pas met de knop) */
    d.addEventListener("input", function (e) { if (!/^sko_/.test(e.target.id || "")) return; var v = {}; ["nm", "str", "pc", "pl", "mail", "web", "wd"].forEach(function (k) { var el = $("sko_" + k); v[k] = el ? el.value : ""; });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.wd)) v.wd = (ORG || DEF).wd; DRAFT = v; preview(); });
  }
  var DRAFT = null;
  function seg(list, on, key) { return '<div class="seg">' + list.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + on(o[0]) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function win() {
    var A = $("skl"), B = $("skr"); if (!A) return; var o = Object.assign({}, ORG || DEF, DRAFT || {});
    var fld = function (k, nl, fr, dd, w, ty) { return '<label' + (w ? ' class="w"' : "") + '>' + esc(L3(nl, fr, dd)) + '<input id="sko_' + k + '" type="' + (ty || "text") + '" maxlength="' + (k === "nm" || k === "str" ? 60 : 80) + '" value="' + esc(o[k] || "") + '"' + (BUSY ? " disabled" : "") + "></label>"; };
    var KD = '<div><h4>' + esc(L3("Soort sticker", "Type d’autocollant", "Art des Aufklebers")) + "</h4>" + seg([["cam", L3("Camerabewaking", "Caméra", "Kamera")], ["afv", L3("Afval", "Déchets", "Abfall")]], function (x) { return S.kind === x; }, "kind") + "</div>";
    if (S.kind === "afv") {
      A.innerHTML = KD + '<div><h4>' + esc(L3("Taal (één per sticker)", "Langue (une par autocollant)", "Sprache (eine pro Aufkleber)")) + "</h4>" + seg([["nl", "NL"], ["fr", "FR"], ["de", "DE"], ["en", "EN"]], function (x) { return S.al === x; }, "al") + "</div>" +
        '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + "</h4>" + seg([["a", "14 × 7 cm"], ["b", "10 × 5 cm"]], function (x) { return S.afmt === x; }, "afmt") + "</div>" +
        '<p class="orgn">' + esc(L3("Eigen HS-tekening en -tekst. Hang hem bij de afvalbak.", "Dessin et texte propres à CFH. À coller près de la poubelle.", "Eigene HE-Zeichnung und -Text. Neben den Abfalleimer kleben.")) + "</p>";
    } else
    A.innerHTML = KD + '<div><h4>' + esc(L3("Talen op de sticker", "Langues sur l’autocollant", "Sprachen auf dem Aufkleber")) + "</h4>" + seg([["nl", "NL"], ["fr", "FR"], ["de", "DE"], ["en", "EN"]], function (x) { return S.lg.indexOf(x) >= 0; }, "lg") + "</div>" +
      '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + "</h4>" + seg([["a", "10 × 14 cm"], ["b", "7 × 10 cm"]], function (x) { return S.fmt === x; }, "fmt") + "</div>" +
      '<div><h4>' + esc(L3("Bedrijfsgegevens (gelden voor alles)", "Coordonnées (valent partout)", "Firmendaten (gelten überall)")) + '</h4><div class="orgf">' +
      fld("nm", "Bedrijf", "Société", "Firma", 1) + fld("str", "Straat en nummer", "Rue et numéro", "Straße und Nummer", 1) + fld("pc", "Postcode", "Code postal", "PLZ") + fld("pl", "Plaats", "Localité", "Ort") +
      fld("mail", "E-mail", "E-mail", "E-Mail", 1) + fld("web", "Website", "Site web", "Website", 1) + fld("wd", "Datum camerawet", "Date de la loi", "Datum des Gesetzes", 1, "date") + "</div>" +
      '<button type="button" class="orgs" data-sk="save"' + (BUSY ? " disabled" : "") + ">" + esc(BUSY ? L3("Bezig…", "En cours…", "Läuft…") : L3("Opslaan voor alles", "Enregistrer partout", "Für alles speichern")) + "</button>" +
      '<p class="orgn' + (OERR ? " bad" : "") + '">' + esc(OERR || (o.t ? L3("Laatst opgeslagen: ", "Dernier enregistrement : ", "Zuletzt gespeichert: ") + new Date(o.t).toLocaleString(de() ? "de-DE" : TX("nl-NL", "fr-BE"), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : L3("Nog niet aangepast: dit is de standaard.", "Pas encore modifié : valeurs par défaut.", "Noch nicht geändert: Standardwerte."))) + "</p></div>";
    B.innerHTML = '<img class="pv" id="skpv" alt="">' +
      '<div class="bdb"><button type="button" class="bdgo" data-sk="png">⬇ ' + esc(L3("PNG downloaden", "Télécharger PNG", "PNG herunterladen")) + '</button><button type="button" data-sk="svg">⬇ SVG</button><button type="button" data-sk="cp">' + esc(L3("Kopiëren", "Copier", "Kopieren")) + '</button></div><div class="bdts" id="skts" role="status"></div>';
    preview();
  }
  var PU = "";
  function preview() {
    var im = $("skpv"); if (!im) return;
    var go = function () { var keepO = ORG; if (DRAFT) ORG = Object.assign({}, ORG || DEF, DRAFT); var v = svg(true); ORG = keepO;
      if (PU) URL.revokeObjectURL(PU); PU = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" })); im.src = PU; im.alt = S.kind === "afv" ? L3("Sticker afval", "Autocollant déchets", "Aufkleber Abfall") : L3("Sticker camerabewaking", "Autocollant surveillance par caméra", "Aufkleber Kameraüberwachung"); im.dataset.kind = S.kind; im.dataset.lg = S.lg.join(","); im.dataset.fmt = S.fmt; };
    if (FB.r) go(); else (fonts() || Promise.reject()).then(go, go);
  }
  function open() {
    if (!adm()) return; shell(); var d = $("skd"); if (!d.open) d.showModal(); win();
    loadOrg().then(function () { if ($("skd") && $("skd").open) win(); });
  }
  window.HSSticker = { open: open, _svg: svg, _png: png, _state: function () { return S; }, _org: function () { return ORG; }, _fonts: fonts };
})();
