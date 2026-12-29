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
  var S = { kind: "cam", lg: ["nl", "fr", "de", "en"], fmt: "a", al: "nl", afmt: "a", nik: 0, nis: 0, nlg: "nl", nfmt: "a" }, ORG = null, OERR = "", BUSY = false;
  try { var o = JSON.parse(localStorage.getItem("hs_sticker") || "{}"); if (o && Array.isArray(o.lg)) S.lg = o.lg.filter(function (x) { return /^(nl|fr|de|en)$/.test(x); }); if (o && FMT[o.fmt]) S.fmt = o.fmt;
    if (o && /^(cam|afv|hr|ks|kt|sr)$/.test(o.kind)) S.kind = o.kind; if (o && o.nik >= 0 && o.nik < 4) S.nik = o.nik | 0; if (o && o.nis >= 0 && o.nis < 6) S.nis = o.nis | 0; if (o && /^(nl|fr)$/.test(o.nlg)) S.nlg = o.nlg; if (o && FMTA[o.nfmt]) S.nfmt = o.nfmt; if (o && /^(nl|fr|de|en)$/.test(o.al)) S.al = o.al; if (o && FMTA[o.afmt]) S.afmt = o.afmt; } catch (e) {}
  if (!S.lg.length) S.lg = ["nl", "fr", "de", "en"];
  function keep() { try { localStorage.setItem("hs_sticker", JSON.stringify(S)); } catch (e) {} }
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function tok() { return typeof TOK !== "undefined" ? TOK : ""; }
  function toast(t) { var e = $("skts"); if (!e) return; e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); }
  var DEF = { nm: "HS N.V.", nmf: "CFH S.A.", nmd: "HE AG", str: "Republieksplein 10", pc: "", pl: "Adlersteen", mail: "privacy@hs.hg", web: "hs.hg/privacy", wd: "2019-05-14", tel: "+999 12 345 67 89", site: "hs.hg", sitef: "cfh.hg",
    toe: "Ministerie van Transport der HSR", toef: "Ministère des Transports de la RSH", toed: "Ministerium für Verkehr der HSR", toee: "Ministry of Transport of the HSR" };
  var OKEYS = Object.keys(DEF);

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
  var BRAND = { nl: "Hoggynesische Spoorwegen", fr: "Chemin de Fer Hoggynesiéns", de: "Hoggynesische Eisenbahnen", en: "HS – CFH" };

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
  function svg(embed) { return S.kind === "kt" || S.kind === "sr" ? svgNm(embed) : S.kind === "afv" ? svgAfv(embed) : S.kind === "hr" ? svgHr(embed) : S.kind === "ks" ? svgKs(embed) : S.kind === "ovb" ? svgOvb(embed) : svgCam(embed); }
  function fontCss(embed) { return embed && FB.r ? '<style>@font-face{font-family:"HSSticker";font-weight:500;src:url(data:font/woff2;base64,' + FB.r + ') format("woff2")}@font-face{font-family:"HSSticker";font-weight:700;src:url(data:font/woff2;base64,' + FB.b + ') format("woff2")}</style>' : ""; }

  /* ---------- sticker afval: turquoise vlak met witte binnenrand, eigen getekend blikje linksonder (loopt van de sticker af),
     slogan groot in wit, kleine regel in donkerblauw, rechts een donkere merkbalk met driekleur, HS-logo en de naam. Eén taal. ---------- */
  var AFV = {
    nl: { t: ["Mik raak:", "afval hoort", "in de bak."], s: ["Samen houden we", "de trein schoon."] },
    fr: { t: ["Visez juste\u00a0:", "vos déchets", "à la poubelle."], s: ["Ensemble, gardons", "le train propre."] },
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
    /* zoals de reeksen (versie A): transparant logo onderaan, precies in het midden van het zichtbare deel van de balk; naam in hoofdletters erboven */
    var ls = 2.3 * k, cx = (bx + W - ins) / 2, ly = H - ins - 40 * k - 30 * ls; g += '<g transform="translate(' + (cx - 24 * ls).toFixed(1) + ' ' + ly.toFixed(1) + ') scale(' + ls.toFixed(4) + ')">' + LOGO3 + '</g>';
    var bn = (BRAND[S.al] || BRAND.nl).toUpperCase(), bp = Math.min(21 * k, fit([bn], 700, 21 * k, ly - 34 * k - ins - 36 * k));
    g += '<text transform="translate(' + (cx + bp * .38).toFixed(1) + ' ' + (ly - 34 * k).toFixed(1) + ') rotate(-90)" font-weight="700" font-size="' + bp.toFixed(1) + '" fill="#c9d3ea" letter-spacing="' + (2 * k).toFixed(2) + '">' + xe(bn) + "</text>";
    /* tekst: zo groot mogelijk in het vak tussen blikje en balk */
    var tx = 505 * k, tw2 = bx - 3 * st - tx - 50 * k, tp = fit(X.t, 700, 118 * k, tw2), sp = Math.min(fit(X.s, 500, 50 * k, tw2), tp * .46);
    var tl = tp * 1.08, sl = sp * 1.25, hTot = tl * (X.t.length - 1) + tp * .74 + 36 * k + sl * (X.s.length - 1) + sp * .74, y0 = (H - hTot) / 2 + tp * .74;
    X.t.forEach(function (t, i) { g += '<text x="' + tx + '" y="' + (y0 + i * tl).toFixed(1) + '" font-weight="700" font-size="' + tp.toFixed(1) + '" fill="#fff" letter-spacing="' + (-1.2 * k) + '">' + xe(t) + "</text>"; });
    var ys = y0 + (X.t.length - 1) * tl + 36 * k + sp * .74 + tp * .1;
    X.s.forEach(function (t, i) { g += '<text x="' + tx + '" y="' + (ys + i * sl).toFixed(1) + '" font-weight="500" font-size="' + sp.toFixed(1) + '" fill="#0c1630">' + xe(t) + "</text>"; });
    return { w: W, h: H, mm: F, s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + F[0] + 'cm" height="' + F[1] + 'cm" viewBox="0 0 ' + W + " " + H + '" font-family="HSSticker, Outfit, sans-serif">' + fontCss(embed) + g + "</svg>" };
  }

  /* ---------- huisregels (smalle strook naast de deur, NL groot met FR eronder) en klantenservice (A4 liggend, NL/FR/DE/EN); stijl C:
     witte plaat met donkere kop, schuine pictogrammen, driekleur. Eigen HS-teksten en -pictogrammen. ---------- */
  var LOGO3 = '<path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/>';
  var PIC = {
    tk: function (c) { return '<rect x="14" y="24" width="72" height="50" rx="7" fill="none" stroke="' + c + '" stroke-width="6"/><rect x="14" y="36" width="72" height="9" fill="' + c + '"/><rect x="24" y="54" width="26" height="6" rx="3" fill="' + c + '"/><g transform="translate(56 52) scale(.5)">' + LOGO3.replace(/fill="[^"]+"/g, 'fill="' + c + '"') + "</g>"; },
    dr: function (c) { return '<rect x="16" y="14" width="68" height="74" rx="4" fill="none" stroke="' + c + '" stroke-width="5"/><line x1="50" y1="14" x2="50" y2="88" stroke="' + c + '" stroke-width="5"/><path d="M22 52h18m-7-7 7 7-7 7M78 52H60m7-7-7 7 7 7" stroke="' + c + '" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="72" cy="26" r="7" fill="' + c + '"/><path d="M60 22h8" stroke="' + c + '" stroke-width="4"/>'; },
    bg: function (c) { return '<rect x="18" y="32" width="64" height="48" rx="7" fill="' + c + '"/><path d="M38 32v-9h24v9" fill="none" stroke="' + c + '" stroke-width="6"/><path d="M33 36v40M67 36v40" stroke="#0c1630" stroke-opacity=".35" stroke-width="4"/>'; },
    af: function (c) { return '<path d="M30 40h40l-5 46H35z" fill="' + c + '"/><rect x="26" y="32" width="48" height="7" rx="3" fill="' + c + '"/><path d="M58 10l10 12-12 4z" fill="' + c + '"/><path d="M44 52v26M56 52v26" stroke="#0c1630" stroke-opacity=".3" stroke-width="4"/>'; },
    st: function (c) { return '<circle cx="40" cy="20" r="9" fill="' + c + '"/><path d="M34 34h12l4 26h22l6 26h-9l-5-18H42q-8 0-9-8z" fill="' + c + '"/><path d="M26 40v32h22" fill="none" stroke="' + c + '" stroke-width="6" stroke-linecap="round"/>'; },
    sl: function (c) { return '<path d="M18 40h14l18-16v52L32 60H18z" fill="' + c + '"/><path d="M62 38l20 24M82 38 62 62" stroke="' + c + '" stroke-width="7" stroke-linecap="round"/>'; },
    fi: function (c) { return '<circle cx="26" cy="64" r="15" fill="none" stroke="' + c + '" stroke-width="6"/><circle cx="74" cy="64" r="15" fill="none" stroke="' + c + '" stroke-width="6"/><path d="M26 64l16-26h26l6 26M42 38l14 26 12-26M38 30h12M64 32l8-6" fill="none" stroke="' + c + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'; },
    rk: function () { return '<circle cx="50" cy="50" r="38" fill="#fff" stroke="#e3262b" stroke-width="8"/><rect x="22" y="47" width="46" height="10" fill="#333"/><rect x="68" y="47" width="10" height="10" fill="#e8a33a"/><path d="M76 40q-6-8 0-16" stroke="#888" stroke-width="3" fill="none"/><path d="M24 24l52 52" stroke="#e3262b" stroke-width="8"/>'; } };
  var HR = {
    nl: { t1: "Welkom", t2: "aan boord", s: "Met deze huisregels maken we er samen een fijne reis van.", ob: ["Wie de regels overtreedt, kan een OV-verbod krijgen", "Op grond van de HS-reglementering. Zolang het verbod loopt, gelden kaartjes en abonnementen op je naam niet."], cam: "Camera’s waken over je veiligheid.", camw: "Alles over je privacy: {web}",
      r: [["tk", "Reis met een geldig kaartje", "Een HS-kaartje, abonnement of je kaartje in Mijn HS. Zonder kaartje betaal je een toeslag."], ["dr", "Na het fluitsignaal stap je niet meer in", "Zo raakt niemand bekneld en vertrekt de trein op tijd."],
        ["bg", "Bagage in het rek of onder je stoel", "Gangpaden, deuren en blussers blijven vrij."], ["af", "Afval in de bak, voeten van de bank", "Zo blijft de trein schoon voor iedereen."],
        ["st", "Geef je plek aan wie hem nodig heeft", "Ouderen, zwangeren en reizigers met een beperking gaan voor."], ["sl", "Stil in de stiltecoupé", "En ook elders: geen geluid uit je speaker, niet luid bellen."],
        ["fi", "Je fiets op de fietsplek", "Met een fietskaartje en als er plek is. Opgevouwen vouwfietsen mogen gratis mee."], ["rk", "Trein en station zijn rookvrij", "Ook vapen en e-sigaretten."]] },
    fr: { t1: "Bienvenue à bord", s: "Grâce à ce règlement, voyageons ensemble dans de bonnes conditions.", ob: "Qui enfreint le règlement peut recevoir une interdiction de voyager, en vertu de la réglementation CFH. Pendant l’interdiction, les billets et abonnements à son nom ne sont pas valables.", cam: "Des caméras veillent à votre sécurité.", camw: "Votre vie privée : {web}",
      r: ["Voyagez avec un titre valable : billet CFH, abonnement ou billet dans Mon CFH. Sans titre, vous payez un supplément.", "Pas de montée après le coup de sifflet : personne ne reste coincé et le train part à l’heure.",
        "Bagages dans les porte-bagages ou sous votre siège : couloirs, portes et extincteurs restent libres.", "Déchets à la poubelle, pieds hors des sièges.",
        "Cédez votre place aux personnes âgées, aux femmes enceintes et aux voyageurs handicapés.", "Silence dans la voiture silence ; ailleurs, ni haut-parleur ni appels bruyants.",
        "Vélos à l’emplacement vélo, avec un billet vélo et s’il y a de la place. Vélos pliants pliés gratuits.", "Trains et gares sont non-fumeurs, cigarettes électroniques comprises."] } };
  var KS = {
    nl: ["Klantenservice", "Tips of vragen? Kijk op {site}, stuur een bericht via Mijn HS of bel {tel}.", "Rechten en plichten", "De huisregels van HS hangen bij de deuren en staan op de schermen. Ze horen bij de Algemene Vervoervoorwaarden van HS (AVV-HS), die gelden voor je reis met {nm}. Vind je dat HS zich niet aan de regels houdt? Dan kun je een klacht indienen bij de toezichthouder: {toe}."],
    fr: ["Service clientèle", "Des idées ou des questions ? Rendez-vous sur {sitef}, écrivez-nous via Mon CFH ou appelez le {tel}.", "Droits et obligations", "Le règlement de CFH est affiché près des portes et sur les écrans. Il complète les Conditions générales de transport de CFH (CGT-CFH), applicables à votre voyage avec {nmf}. Si vous estimez que CFH ne respecte pas les règles, vous pouvez porter plainte auprès de l’autorité de contrôle : {toef}."],
    de: ["Kundendienst", "Ideen oder Fragen? Besuchen Sie {site}, schreiben Sie uns über Meine HE oder rufen Sie an: {tel}.", "Rechte und Pflichten", "Die Hausordnung der HE hängt an den Türen und steht auf den Bildschirmen. Sie ergänzt die Allgemeinen Beförderungsbedingungen der HE (ABB-HE) für Ihre Reise mit {nmd}. Hält sich die HE Ihrer Meinung nach nicht an die Regeln, können Sie sich bei der Aufsichtsbehörde beschweren: {toed}."],
    en: ["Customer service", "Ideas or questions? Visit {site}, message us in My HS – CFH or call {tel}.", "Rights and obligations", "The HS – CFH house rules are posted by the doors and shown on the screens. They supplement the HS – CFH General Conditions of Carriage that apply to your journey with {nm}. If you feel HS – CFH has not kept to the rules, you can complain to the supervisory authority: {toee}."] };
  function wrapT(t, w, px, wd) { var o = [], l = ""; String(t).split(/[ \t\n]+/).forEach(function (x) { var n = l ? l + " " + x : x; if (l && tw(n, w, px) > wd) { o.push(l); l = x; } else l = n; }); if (l) o.push(l); return o; }
  function orgF(t, o) { return String(t).replace(/\{(\w+)\}/g, function (m, k) { var v = o[k] || DEF[k] || ""; return k === "tel" ? v.replace(/ /g, "\u00a0") : /^nm[fd]?$/.test(k) ? v.replace(/ (?=\S+$)/, "\u00a0") : v; }).replace(/\.\./g, "."); }
  function tri(x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w / 3 + '" height="' + h + '" fill="#ff4136"/><rect x="' + (x + w / 3) + '" y="' + y + '" width="' + w / 3 + '" height="' + h + '" fill="#4d7cff"/><rect x="' + (x + 2 * w / 3) + '" y="' + y + '" width="' + w / 3 + '" height="' + h + '" fill="#a5a8ab"/>'; }
  function txt(x, y, s, w, px, fill) { return '<text x="' + x + '" y="' + y.toFixed(1) + '" font-weight="' + w + '" font-size="' + px + '" fill="' + fill + '">' + xe(s) + "</text>"; }
  var INK = "#0c1630", SUB = "#3b4766";
  function svgHr(embed) {
    var o = Object.assign({}, DEF, ORG || {}), N = HR.nl, F = HR.fr, W = 400, g = "", y, tx = 128, twd = W - tx - 22;
    g += '<rect width="' + W + '" height="200" fill="' + INK + '"/><g transform="translate(300 24) scale(1.5)">' + LOGO3 + "</g>" + txt(28, 98, N.t1, 700, 46, "#fff") + txt(28, 148, N.t2, 700, 46, "#fff") + tri(0, 200, W, 8);
    y = 238; wrapT(N.s, 500, 18, W - 56).forEach(function (l) { g += txt(28, y, l, 500, 18, INK); y += 22; }); y += 14;
    g += txt(28, y, F.t1, 700, 21, INK); y += 21; wrapT(F.s, 500, 14.5, W - 56).forEach(function (l) { g += txt(28, y, l, 500, 14.5, SUB); y += 18; }); y += 26;
    N.r.forEach(function (r, i) { var rk = r[0] === "rk";
      g += '<g transform="translate(28 ' + y + ') skewX(-8)"><rect width="84" height="84" fill="' + (rk ? "#fff" : INK) + '"' + (rk ? ' stroke="#d6d9df" stroke-width="1.5"' : "") + "/></g>";
      g += '<g transform="translate(30 ' + (y + 2) + ') scale(.8)">' + PIC[r[0]]("#fff") + "</g>";
      var ty = y + 19; wrapT(r[1], 700, 19, twd).forEach(function (l) { g += txt(tx, ty, l, 700, 19, INK); ty += 22; });
      wrapT(r[2], 500, 14.5, twd).forEach(function (l) { g += txt(tx, ty, l, 500, 14.5, INK); ty += 18; }); ty += 3;
      wrapT(F.r[i], 500, 11.5, twd).forEach(function (l) { g += txt(tx, ty, l, 500, 11.5, SUB); ty += 14; });
      y = Math.max(y + 102, ty + 20); });
    /* OV-verbod (HS-reglementering) */
    g += '<g transform="translate(28 ' + y + ') skewX(-8)"><rect width="84" height="60" fill="#ff4136"/></g><circle cx="70" cy="' + (y + 30) + '" r="19" fill="none" stroke="#fff" stroke-width="5"/><path d="M57 ' + (y + 30) + 'h26" stroke="#fff" stroke-width="6" stroke-linecap="round"/>';
    var oy = y + 17; wrapT(N.ob[0], 700, 16, twd).forEach(function (l) { g += txt(tx, oy, l, 700, 16, INK); oy += 19; }); wrapT(N.ob[1], 500, 12.5, twd).forEach(function (l) { g += txt(tx, oy, l, 500, 12.5, INK); oy += 15; }); oy += 2;
    wrapT(F.ob, 500, 10.5, twd).forEach(function (l) { g += txt(tx, oy, l, 500, 10.5, SUB); oy += 13; }); y = Math.max(y + 76, oy + 18);
    g += '<rect x="28" y="' + y + '" width="' + (W - 56) + '" height="3" fill="#ff4136"/>'; y += 22;
    g += '<g transform="translate(24 ' + (y - 6) + ') scale(.32)">' + cam() + "</g>";
    var cy = y + 13; g += txt(104, cy, N.cam, 700, 14.5, INK); cy += 18; g += txt(104, cy, orgF(N.camw, o), 500, 13, INK); cy += 17;
    wrapT(F.cam + " " + orgF(F.camw, o), 500, 11, W - 104 - 22).forEach(function (l) { g += txt(104, cy, l, 500, 11, SUB); cy += 13; });
    y = Math.max(y + 78, cy + 16); g += tri(0, y, W, 10); var H = y + 10, K = 2.5, Wu = W * K, Hu = Math.round(H * K);
    return { w: Wu, h: Hu, mm: [10, Math.round(Hu) / 100], s: '<svg xmlns="http://www.w3.org/2000/svg" width="10cm" height="' + (Hu / 100).toFixed(2) + 'cm" viewBox="0 0 ' + Wu + " " + Hu + '" font-family="HSSticker, Outfit, sans-serif">' + fontCss(embed) + '<g transform="scale(' + K + ')"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + g + "</g></svg>" };
  }
  function svgKs(embed) {
    var o = Object.assign({}, DEF, ORG || {}), W = 900, g = "", y, Q = function (L, i) { return orgF(KS[L][i], o); };
    g += '<rect width="' + W + '" height="150" fill="' + INK + '"/><g transform="translate(40 34) skewX(-8)"><rect width="84" height="84" fill="#4d7cff"/></g>' +
      '<circle cx="80" cy="54" r="8" fill="#fff"/><path d="M71 68h16v36h7v8H70v-8h7V76h-6z" fill="#fff"/>' + txt(150, 70, KS.nl[0], 700, 34, "#fff");
    var hy = 100; wrapT(Q("nl", 1), 500, 19, 600).forEach(function (l) { g += txt(150, hy, l, 500, 19, "#c9d3ea"); hy += 24; });
    g += '<g transform="translate(790 30) scale(1.6)">' + LOGO3 + "</g>" + tri(0, 150, W, 8); y = 196;
    ["fr", "de", "en"].forEach(function (L) { g += txt(150, y, KS[L][0], 700, 16, INK); y += 20; wrapT(Q(L, 1), 500, 14, 680).forEach(function (l) { g += txt(150, y, l, 500, 14, SUB); y += 18; }); y += 8; });
    y += 18; var col = function (L, x, yy) { g += txt(x, yy, KS[L][2], 700, 17, INK); yy += 22; wrapT(Q(L, 3), 500, 14.5, 390).forEach(function (l) { g += txt(x, yy, l, 500, 14.5, INK); yy += 19; }); return yy; };
    var y1 = Math.max(col("nl", 40, y), col("fr", 470, y)) + 24, y2 = Math.max(col("de", 40, y1), col("en", 470, y1)) + 26;
    g += txt(40, y2, [o.nm, o.str, ((o.pc ? o.pc + " " : "") + o.pl).trim(), "Hoggynesië"].filter(Boolean).join(" · "), 500, 12, SUB);
    var H = y2 + 30; g += tri(0, H - 12, W, 12);
    var K = 3.3, Wu = W * K, Hu = Math.round(H * K);
    return { w: Wu, h: Hu, mm: [Wu / 100, Hu / 100], s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + (Wu / 100).toFixed(1) + 'cm" height="' + (Hu / 100).toFixed(2) + 'cm" viewBox="0 0 ' + Wu + " " + Hu + '" font-family="HSSticker, Outfit, sans-serif">' + fontCss(embed) + '<g transform="scale(' + K + ')"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + g + "</g></svg>" };
  }

  /* ---------- reeksen in NMBS-stijl: "Kaartje oké? Dan mag je mee." (kt, 4) en "Samen reizen" (sr, 6). Opbouw als de afvalsticker: gekleurd vlak met
     witte binnenrand, grote eigen tekening (met schaduw) die van de rand afloopt, schuin reekslabel, slogan met rijm, uitleg, rechts de donkere balk
     met driekleur, de naam en onderaan het transparante HS-logo precies in het midden. Eén taal per sticker (NL of FR). ---------- */
  var NM = {
    kt: { tag: ["Geldig kaartje", "Billet valable"], ac: "#1fd38a", r: [
      ["kaart", "#ff7a5c", ["Kaartje oké?", "Dan mag je mee."], "Zonder kaartje geen ritje.", ["Billet validé,", "voyage assuré."], "Pas de billet, pas de trajet."],
      ["kassa", "#f2a33a", ["Koop vooraf,", "dan is het af."], "In de trein betaal je een toeslag.", ["Acheté avant,", "voyage content."], "À bord, un supplément s’applique."],
      ["tel", "#e8566b", ["Een code die danst,", "geen foto die kans."], "De code in Mijn HS wisselt: een schermafdruk telt niet.", ["Le code qui danse,", "pas de photo, pas de chance."], "Le code de Mon CFH change : une capture ne compte pas."],
      ["fiets", "#ff8f6b", ["Fiets mee?", "Kaartje erbij,", "iedereen blij."], "Zonder fietskaartje blijft je fiets op het perron.", ["Vélo à bord ?", "Billet vélo d’abord."], "Sans billet vélo, il reste sur le quai."]] },
    sr: { tag: ["Samen reizen", "Voyager ensemble"], ac: "#ffc917", r: [
      ["deur", "#2fb3a4", ["Eerst eruit,", "dan erin."], "Zo is iedereen sneller binnen.", ["On descend d’abord,", "on monte ensuite."], "Tout le monde monte plus vite."],
      ["rug", "#4fa3e0", ["Rugzak af,", "ruimte zat."], "In een volle trein heeft dan iedereen wat meer plek.", ["Sac au pied,", "place gagnée."], "Dans un train bondé, chacun a plus de place."],
      ["stoel", "#7b7fe8", ["Je tas zit niet,", "jij wel."], "Een stoel is voor reizigers, niet voor bagage.", ["Votre sac ne s’assoit pas,", "vous si."], "Un siège, c’est pour les voyageurs."],
      ["oor", "#3cb38a", ["Oortjes in,", "rust erin."], "Muziek en filmpjes zijn voor jou alleen.", ["Écouteurs mis,", "voisins ravis."], "Musique et vidéos, c’est pour vous seul."],
      ["deur", "#4a8fd8", ["Deur vrij,", "iedereen blij."], "Niet tegenhouden en niet ervoor blijven staan.", ["Portes libres,", "train à l’heure."], "Ne les retenez pas, ne restez pas devant."],
      ["groet", "#2a9d9a", ["Een groet kost niks", "en doet goed."], "Onze conducteur groet graag terug.", ["Un bonjour, ça ne coûte rien", "et ça fait du bien."], "Notre contrôleur vous le rend volontiers."]] } };
  /* tekeningen in 2 tinten (d donker, l licht, a accent), eigen HS-werk */
  var ILL = {
    kaart: function (d, l, a) { return '<rect width="300" height="190" rx="22" fill="' + l + '"/><rect y="40" width="300" height="34" fill="' + d + '"/><rect x="28" y="110" width="110" height="18" rx="9" fill="' + d + '" opacity=".5"/><rect x="28" y="140" width="70" height="14" rx="7" fill="' + d + '" opacity=".35"/><g transform="translate(196 106) scale(1.9)">' + LOGO3 + '</g><circle cx="282" cy="186" r="62" fill="' + a + '"/><path d="M252 186l22 22 38-42" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'; },
    kassa: function (d, l, a) { return '<rect x="20" width="230" height="330" rx="20" fill="' + l + '"/><rect x="50" y="34" width="170" height="110" rx="8" fill="' + d + '"/><g transform="translate(91 66) scale(1.85)">' + LOGO3 + '</g><rect x="60" y="172" width="150" height="16" rx="8" fill="' + d + '" opacity=".45"/><rect x="88" y="214" width="94" height="70" rx="6" fill="' + d + '"/><g transform="rotate(-6 135 285)"><rect x="104" y="250" width="62" height="70" rx="4" fill="#fff"/><rect x="114" y="268" width="42" height="8" fill="' + a + '"/></g>'; },
    tel: function (d, l, a) { return '<rect width="190" height="360" rx="30" fill="' + d + '"/><rect x="14" y="30" width="162" height="290" rx="12" fill="' + l + '"/><rect x="40" y="70" width="110" height="110" fill="' + d + '"/><rect x="52" y="82" width="30" height="30" fill="' + l + '"/><rect x="108" y="82" width="30" height="30" fill="' + l + '"/><rect x="52" y="138" width="30" height="30" fill="' + l + '"/><rect x="100" y="132" width="14" height="14" fill="' + l + '"/><rect x="122" y="150" width="20" height="20" fill="' + l + '"/><path d="M40 210h110M40 236h80" stroke="' + d + '" stroke-width="12" stroke-linecap="round" opacity=".5"/><path d="M220 120a70 70 0 0 1 0 110M250 96a104 104 0 0 1 0 158" stroke="' + a + '" stroke-width="14" fill="none" stroke-linecap="round"/>'; },
    fiets: function (d, l, a) { return '<circle cx="70" cy="200" r="66" fill="none" stroke="' + d + '" stroke-width="20"/><circle cx="290" cy="200" r="66" fill="none" stroke="' + d + '" stroke-width="20"/><path d="M70 200l70-110h110l40 110M140 90l60 110 50-110M120 60h50M240 74l30-26" fill="none" stroke="' + l + '" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/><rect x="250" width="120" height="76" rx="10" fill="' + a + '"/><g transform="translate(286 22) scale(1.1)">' + LOGO3.replace(/fill="[^"]+"/g, 'fill="#fff"') + "</g>"; },
    deur: function (d, l, a) { return '<rect x="40" width="240" height="380" rx="14" fill="' + d + '"/><rect x="58" y="18" width="98" height="344" fill="' + l + '"/><rect x="164" y="18" width="98" height="344" fill="' + l + '"/><path d="M50 150h-80m28-28-28 28 28 28" stroke="' + a + '" stroke-width="20" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M320 250h-80m28-28-28 28 28 28" stroke="#fff" stroke-width="20" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-6" cy="90" r="26" fill="' + a + '"/><text x="-6" y="100" text-anchor="middle" font-size="30" font-weight="700" fill="#fff">1</text><circle cx="326" cy="196" r="26" fill="#fff"/><text x="326" y="206" text-anchor="middle" font-size="30" font-weight="700" fill="' + d + '">2</text>'; },
    rug: function (d, l, a) { return '<rect x="40" y="40" width="210" height="280" rx="60" fill="' + l + '"/><rect x="70" y="160" width="150" height="120" rx="26" fill="' + d + '" opacity=".55"/><path d="M100 40q45-60 90 0" stroke="' + d + '" stroke-width="18" fill="none"/><rect x="88" y="196" width="114" height="14" rx="7" fill="' + a + '"/><path d="M40 120h-40M250 120h40" stroke="' + d + '" stroke-width="16" stroke-linecap="round"/>'; },
    stoel: function (d, l, a) { return '<path d="M30 0h70v220H30zM30 200h230v60H30zM40 260h30v110H40zM220 260h30v110h-30z" fill="' + d + '"/><rect x="110" y="110" width="140" height="92" rx="18" fill="' + l + '"/><path d="M140 110q40-50 80 0" stroke="' + l + '" stroke-width="14" fill="none"/><circle cx="270" cy="70" r="48" fill="' + a + '"/><path d="M248 48l44 44M292 48l-44 44" stroke="#fff" stroke-width="14" stroke-linecap="round"/>'; },
    oor: function (d, l, a) { return '<path d="M40 210a140 140 0 0 1 280 0" stroke="' + d + '" stroke-width="30" fill="none"/><rect x="10" y="190" width="80" height="140" rx="30" fill="' + l + '"/><rect x="270" y="190" width="80" height="140" rx="30" fill="' + l + '"/><path d="M140 250q20-30 40 0t40 0" stroke="' + a + '" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="180" cy="120" r="34" fill="' + a + '"/><path d="M168 120l10 10 18-20" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'; },
    groet: function (d, l, a) { return '<path d="M120 380V180q0-40 40-40h40q40 0 40 40v200z" fill="' + d + '"/><circle cx="180" cy="90" r="46" fill="' + l + '"/><path d="M240 200l80-110" stroke="' + d + '" stroke-width="40" stroke-linecap="round"/><circle cx="326" cy="80" r="30" fill="' + l + '"/><path d="M350 30q22-8 30 12M362 60q20 0 22 18" stroke="' + a + '" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M40 120l12-26 12 26 28 3-21 18 6 28-25-14-25 14 6-28-21-18z" fill="' + a + '"/>'; } };
  var ILLP = { kaart: [-10, 370, -16, 1.35], kassa: [40, 250, -8, 1.3], tel: [90, 250, -12, 1.3], fiets: [-40, 350, -8, 1.35], deur: [50, 230, -6, 1.25], rug: [40, 250, -8, 1.4], stoel: [40, 260, -4, 1.3], oor: [10, 260, -6, 1.3], groet: [30, 250, -4, 1.3] };
  function shd(p) { return '<g transform="translate(14 16)" opacity=".22">' + p.replace(/fill="(?!none)[^"]+"/g, 'fill="#0c1630"').replace(/stroke="[^"]+"/g, 'stroke="#0c1630"') + "</g>" + p; }
  function nmItem() { var R = NM[S.kind] || NM.kt, i = Math.max(0, Math.min(R.r.length - 1, S.kind === "sr" ? S.nis : S.nik)); return { R: R, it: R.r[i], i: i }; }
  function svgNm(embed) {
    var F = FMTA[S.nfmt] || FMTA.a, W = F[0] * 100, H = F[1] * 100, k = W / 1400, X = nmItem(), it = X.it, fr = S.nlg === "fr", g = "";
    var Wd = 1400, Hd = 700, bw = 170, bx = Wd - bw, st = 8, ill = it[0], kl = it[1], TL = fr ? it[4] : it[2], sub = fr ? it[5] : it[3], tag = X.R.tag[fr ? 1 : 0];
    g += '<defs><linearGradient id="nmg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient><clipPath id="nmc"><rect width="' + Wd + '" height="' + Hd + '" rx="48"/></clipPath></defs>';
    g += '<g clip-path="url(#nmc)"><rect width="' + Wd + '" height="' + Hd + '" fill="' + kl + '"/><rect width="' + Wd + '" height="' + Hd + '" fill="url(#nmg)"/>';
    g += '<path d="M560 0H980L800 ' + Hd + 'H380Z" fill="#fff" opacity=".07"/><circle cx="220" cy="470" r="300" fill="#fff" opacity=".13"/><circle cx="220" cy="470" r="200" fill="#fff" opacity=".1"/>';
    g += '<rect x="' + bx + '" width="' + bw + '" height="' + Hd + '" fill="' + INK + '"/><rect x="' + (bx - 3 * st) + '" width="' + st + '" height="' + Hd + '" fill="#ff4136"/><rect x="' + (bx - 2 * st) + '" width="' + st + '" height="' + Hd + '" fill="#4d7cff"/><rect x="' + (bx - st) + '" width="' + st + '" height="' + Hd + '" fill="#a5a8ab"/>';
    var P = ILLP[ill]; g += '<g transform="translate(' + P[0] + " " + P[1] + ") rotate(" + P[2] + ") scale(" + P[3] + ')">' + shd(ILL[ill](INK, "#ffffff", X.R.ac)) + "</g></g>";
    g += '<rect x="22" y="22" width="' + (Wd - 44) + '" height="' + (Hd - 44) + '" rx="34" fill="none" stroke="#fff" stroke-width="6"/>';
    /* merkbalk: transparant logo onderaan, precies in het midden van het zichtbare deel van de balk, de naam erboven */
    var cx = (bx + Wd - 22) / 2, nm = (fr ? BRAND.fr : BRAND.nl).toUpperCase(), lg = 2.3, ly = Hd - 22 - 40 - 30 * lg, np = Math.min(21, fit([nm], 700, 21, ly - 34 - 60));
    g += '<g transform="translate(' + (cx - 24 * lg) + " " + ly + ") scale(" + lg + ')">' + LOGO3 + "</g>";
    g += '<text transform="translate(' + (cx + np * .38) + " " + (ly - 34) + ') rotate(-90)" font-size="' + np.toFixed(1) + '" font-weight="700" fill="#c9d3ea" letter-spacing="2">' + xe(nm) + "</text>";
    /* tekst */
    var tx = 590, mw = bx - 3 * st - tx - 50, big = fit(TL, 700, 104, mw), SL = wrapT(sub, 500, 40, mw), tagH = 64;
    var hT = tagH + 34 + TL.length * big * 1.02 + 28 + SL.length * 50, y = (Hd - hT) / 2, tgw = tw(tag, 700, 33) + 60;
    g += '<g transform="translate(' + tx + " " + y.toFixed(1) + ') skewX(-14)"><rect width="' + tgw.toFixed(1) + '" height="' + tagH + '" fill="' + INK + '"/></g>' + txt(tx + 30, y + 44, tag, 700, 33, "#fff"); y += tagH + 34 + big * .8;
    TL.forEach(function (l) { g += '<text x="' + tx + '" y="' + y.toFixed(1) + '" font-size="' + big.toFixed(1) + '" font-weight="700" fill="#fff" letter-spacing="-1.5">' + xe(l) + "</text>"; y += big * 1.02; });
    y += 28 - big * .25 + 40; SL.forEach(function (l) { g += txt(tx, y, l, 500, 40, INK); y += 50; });
    return { w: W, h: H, mm: F, s: '<svg xmlns="http://www.w3.org/2000/svg" width="' + F[0] + 'cm" height="' + F[1] + 'cm" viewBox="0 0 ' + W + " " + H + '" font-family="HSSticker, Outfit, sans-serif">' + fontCss(embed) + '<g transform="scale(' + k + ')">' + g + "</g></svg>" };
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
    var cw = W - 2 * pad, A = [L[0] === "fr" ? (o.nmf || DEF.nmf) : L[0] === "de" ? (o.nmd || DEF.nmd) : o.nm, o.str, (o.pc ? o.pc + " " : "") + o.pl + ", " + LAND[L[0]]].concat(o.mail ? [o.mail] : [], o.web ? [o.web] : []), V = L.map(function (x) { return VAL[x]; });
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
  /* ---------- losse sticker OV-verbod: zelfde plaat als camerabewaking, groot verbodsbord over een kaartje, tekst per taal ---------- */
  var OVBT = {
    nl: ["OV-verbod", "Wie de huisregels overtreedt, kan een OV-verbod krijgen. Kaartjes en abonnementen op die naam gelden dan niet.", "Op grond van de HS-reglementering"],
    fr: ["Interdiction de voyager", "Qui enfreint le règlement peut recevoir une interdiction de voyager. Les billets et abonnements à son nom ne sont alors pas valables.", "En vertu de la réglementation CFH"],
    de: ["Fahrverbot", "Wer gegen die Hausordnung verstößt, kann ein Fahrverbot erhalten. Fahrkarten und Abos auf diesen Namen gelten dann nicht.", "Nach den Vorschriften der HE"],
    en: ["Travel ban", "Anyone who breaks the house rules can be banned from travelling. Tickets and passes in that name are then not valid.", "Under the HS – CFH regulations"] };
  function svgOvb(embed) {
    var F = FMT[S.fmt], W = F[0] * 100, H = F[1] * 100, k = W / 1000, L = S.lg.length ? S.lg : ["nl"], r = 60 * k, pad = 70 * k, hh = 150 * k, sh = 18 * k, cw = W - 2 * pad, g = "";
    g += '<clipPath id="skc"><rect width="' + W + '" height="' + H + '" rx="' + r + '"/></clipPath><g clip-path="url(#skc)">';
    g += '<rect width="' + W + '" height="' + H + '" fill="#fff"/><rect width="' + W + '" height="' + hh + '" fill="' + INK + '"/>' + tri(0, hh, W + 1, sh);
    var lh = 64 * k, ls = lh / 30; g += '<g transform="translate(' + pad + " " + (hh / 2 - lh / 2) + ") scale(" + ls + ')">' + LOGO3 + "</g>";
    var bx = pad + 48 * ls + 26 * k, br = BRAND[L[0]], bp = fit([br], 700, 50 * k, W - bx - pad);
    g += txt(bx, hh / 2 + bp * .36, br, 700, bp, "#fff");
    /* tekst onderaan, per taal: kop vet, uitleg, grondslag klein */
    var n = L.length, tp = (n > 2 ? 40 : 50) * k, bp2 = (n > 2 ? 24 : 30) * k, gp = (n > 2 ? 19 : 23) * k, blocks = L.map(function (x) { var T = OVBT[x]; return { t: T[0], b: wrapT(T[1], 500, bp2, cw), gr: T[2], x: x }; });
    var adv = function (b) { return tp * .35 + bp2 * 1.1 + b.b.length * bp2 * 1.3 + gp * 1.5 + 26 * k + tp * .8; }, tH = blocks.reduce(function (a, b) { return a + adv(b); }, 0) - 26 * k - tp * .8 - gp * 1.35, y = H - pad * .8 - tH;
    var top = hh + sh + 40 * k, bot = y - tp - 46 * k, cs = Math.min(bot - top, cw * .7);
    var cx = W / 2, cy = top + (bot - top) / 2, R = cs / 2;
    g += '<g transform="translate(' + (cx - R * .62) + " " + (cy - R * .62) + ") scale(" + (R * 1.24 / 100) + ')">' + PIC.tk(INK) + "</g>";
    g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R - R * .08) + '" fill="none" stroke="#e3262b" stroke-width="' + (R * .16) + '"/><path d="M' + (cx - R * .65) + " " + (cy - R * .65) + "L" + (cx + R * .65) + " " + (cy + R * .65) + '" stroke="#e3262b" stroke-width="' + (R * .16) + '"/>';
    blocks.forEach(function (b, i) { var mt = i === 0 ? INK : "#1a1a1a";
      g += txt(pad, y, b.t, 700, tp, i === 0 ? "#e3262b" : mt); y += tp * .35 + bp2 * 1.1;
      b.b.forEach(function (l) { g += txt(pad, y, l, 500, bp2, "#1a1a1a"); y += bp2 * 1.3; });
      g += txt(pad, y + gp * .15, b.gr, 700, gp, SUB); y += gp * 1.5 + 26 * k + tp * .8; });
    g += '</g><rect x="' + 1.5 * k + '" y="' + 1.5 * k + '" width="' + (W - 3 * k) + '" height="' + (H - 3 * k) + '" rx="' + (r - 1.5 * k) + '" fill="none" stroke="#c7ccd6" stroke-width="' + 3 * k + '"/>';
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
  function fname(ext) { if (S.kind === "kt" || S.kind === "sr") return "hs-sticker-" + (S.kind === "kt" ? "kaartje" : "samen-reizen") + "-" + (nmItem().i + 1) + "-" + S.nlg + "-" + (FMTA[S.nfmt] || FMTA.a).join("x") + "cm." + ext; if (S.kind === "hr") return "hs-sticker-huisregels-nl-fr-10cm." + ext; if (S.kind === "ks") return "hs-sticker-klantenservice-a4." + ext; if (S.kind === "ovb") return "hs-sticker-ov-verbod-" + S.lg.join("-") + "-" + FMT[S.fmt].join("x") + "cm." + ext; return S.kind === "afv" ? "hs-sticker-afval-" + S.al + "-" + FMTA[S.afmt].join("x") + "cm." + ext : "hs-sticker-camerabewaking-" + FMT[S.fmt].join("x") + "cm." + ext; }
  function dl(b, n) { var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- bedrijfsgegevens (Worker) ---------- */
  function loadOrg() {
    return fetch(TRAIN_API + "?hsorg=1", { cache: "no-store" }).then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error(); ORG = j.org; OERR = ""; DRAFT = null; }, function () { OERR = L3("Bedrijfsgegevens niet geladen; de standaard wordt getoond.", "Coordonnées non chargées ; valeurs par défaut affichées.", "Firmendaten nicht geladen; Standardwerte werden gezeigt."); });
  }
  function saveOrg() {
    var v = Object.assign({}, DEF, ORG || {}, DRAFT || {}); delete v.t; delete v.by; OKEYS.forEach(function (k) { var e = $("sko_" + k); if (e) v[k] = e.value; });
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
      "#skd .pv{width:min(380px,100%);height:auto;display:block;filter:drop-shadow(0 18px 30px rgba(0,0,0,.5))}#skd .pv[data-kind=afv],#skd .pv[data-kind=kt],#skd .pv[data-kind=sr]{width:min(600px,100%)}#skd .pv[data-kind=hr]{width:min(300px,100%)}#skd .pv[data-kind=ks]{width:min(680px,100%)}#skd .bdb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}" +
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
      else if (x.ni != null) { if (S.kind === "sr") S.nis = +x.ni; else S.nik = +x.ni; }
      else if (x.nlg) S.nlg = x.nlg;
      else if (x.nfmt) S.nfmt = x.nfmt;
      else if (x.sk === "save") { saveOrg(); return; }
      else if (x.sk === "png") { png().then(function (bl) { dl(bl, fname("png")); toast(L3("PNG gedownload", "PNG téléchargé", "PNG heruntergeladen")); }, function () { toast(L3("Lukt niet", "Impossible", "Geht nicht")); }); return; }
      else if (x.sk === "svg") { dl(new Blob([svg(true).s], { type: "image/svg+xml" }), fname("svg")); toast(L3("SVG gedownload", "SVG téléchargé", "SVG heruntergeladen")); return; }
      else if (x.sk === "cp") { png().then(function (bl) { return navigator.clipboard.write([new ClipboardItem({ "image/png": bl })]); }).then(function () { toast(L3("Gekopieerd", "Copié", "Kopiert")); }, function () { toast(L3("Kopiëren lukt hier niet; gebruik PNG", "Copie impossible ici ; utilise PNG", "Kopieren geht hier nicht; nimm PNG")); }); return; }
      else return;
      keep(); win();
    });
    /* tijdens het typen meteen het voorbeeld bijwerken (opslaan pas met de knop) */
    d.addEventListener("input", function (e) { if (!/^sko_/.test(e.target.id || "")) return; var v = Object.assign({}, DEF, ORG || {}, DRAFT || {}); OKEYS.forEach(function (k) { var el = $("sko_" + k); if (el) v[k] = el.value; });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.wd)) v.wd = (ORG || DEF).wd; DRAFT = v; preview(); });
  }
  var DRAFT = null;
  function seg(list, on, key) { return '<div class="seg">' + list.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + on(o[0]) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function win() {
    var A = $("skl"), B = $("skr"); if (!A) return; var o = Object.assign({}, ORG || DEF, DRAFT || {});
    var fld = function (k, nl, fr, dd, w, ty) { return '<label' + (w ? ' class="w"' : "") + '>' + esc(L3(nl, fr, dd)) + '<input id="sko_' + k + '" type="' + (ty || "text") + '" maxlength="' + (/^nm[fd]?$/.test(k) || k === "str" ? 60 : 80) + '" value="' + esc(o[k] || "") + '"' + (BUSY ? " disabled" : "") + "></label>"; };
    var KD = '<div><h4>' + esc(L3("Soort sticker", "Type d’autocollant", "Art des Aufklebers")) + "</h4>" + seg([["cam", L3("Camerabewaking", "Caméra", "Kamera")], ["afv", L3("Afval", "Déchets", "Abfall")], ["hr", L3("Huisregels", "Règlement", "Hausordnung")], ["ks", L3("Klantenservice", "Service clientèle", "Kundendienst")], ["ovb", L3("OV-verbod", "Interdiction", "Fahrverbot")], ["kt", L3("Kaartje oké?", "Billet en règle", "Fahrkarte ok?")], ["sr", L3("Samen reizen", "Voyager ensemble", "Gemeinsam reisen")]], function (x) { return S.kind === x; }, "kind") + "</div>";
    var orgB = function (fs) { return '<div><h4>' + esc(L3("Bedrijfsgegevens (gelden voor alles)", "Coordonnées (valent partout)", "Firmendaten (gelten überall)")) + '</h4><div class="orgf">' + fs + "</div>" +
      '<button type="button" class="orgs" data-sk="save"' + (BUSY ? " disabled" : "") + ">" + esc(BUSY ? L3("Bezig…", "En cours…", "Läuft…") : L3("Opslaan voor alles", "Enregistrer partout", "Für alles speichern")) + "</button>" +
      '<p class="orgn' + (OERR ? " bad" : "") + '">' + esc(OERR || (o.t ? L3("Laatst opgeslagen: ", "Dernier enregistrement : ", "Zuletzt gespeichert: ") + new Date(o.t).toLocaleString(de() ? "de-DE" : TX("nl-NL", "fr-BE"), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : L3("Nog niet aangepast: dit is de standaard.", "Pas encore modifié : valeurs par défaut.", "Noch nicht geändert: Standardwerte."))) + "</p></div>"; };
    if (S.kind === "kt" || S.kind === "sr") { var NR = NM[S.kind], cur = S.kind === "sr" ? S.nis : S.nik;
      A.innerHTML = KD + '<div><h4>' + esc(L3("Sticker", "Autocollant", "Aufkleber")) + "</h4>" + seg(NR.r.map(function (r, i) { return [String(i), (S.nlg === "fr" ? r[4] : r[2]).join(" ")]; }), function (x) { return +x === cur; }, "ni") + "</div>" +
        '<div><h4>' + esc(L3("Taal (één per sticker)", "Langue (une par autocollant)", "Sprache (eine pro Aufkleber)")) + "</h4>" + seg([["nl", "NL"], ["fr", "FR"]], function (x) { return S.nlg === x; }, "nlg") + "</div>" +
        '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + "</h4>" + seg([["a", "14 × 7 cm"], ["b", "10 × 5 cm"]], function (x) { return S.nfmt === x; }, "nfmt") + "</div>" +
        '<p class="orgn">' + esc(L3("Stijl zoals de NMBS-stickers, met eigen HS-tekeningen en -rijmpjes.", "Style des autocollants SNCB, avec dessins et rimes propres à CFH.", "Im Stil der SNCB-Aufkleber, mit eigenen HE-Zeichnungen und Reimen.")) + "</p>";
    } else if (S.kind === "hr") {
      A.innerHTML = KD + '<p class="orgn">' + esc(L3("Smalle strook van 10 cm breed voor naast de deur. Nederlands groot, Frans eronder. Eigen HS-teksten en pictogrammen.", "Bande de 10 cm de large à coller près de la porte. Néerlandais en grand, français en dessous.", "Schmaler Streifen, 10 cm breit, neben der Tür. Niederländisch groß, Französisch darunter.")) + "</p>" +
        orgB(fld("web", "Website privacy", "Site web vie privée", "Website Datenschutz", 1));
    } else if (S.kind === "ks") {
      A.innerHTML = KD + '<p class="orgn">' + esc(L3("Plaat van A4 breed (29,7 cm) in NL, FR, DE en EN.", "Plaque de la largeur d’un A4 (29,7 cm) en NL, FR, DE et EN.", "Schild in A4-Breite (29,7 cm) auf NL, FR, DE und EN.")) + "</p>" +
        orgB(fld("nm", "Bedrijf (NL, EN)", "Société (NL, EN)", "Firma (NL, EN)") + fld("nmf", "Bedrijf in het Frans", "Société en français", "Firma auf Französisch") + fld("nmd", "Bedrijf in het Duits", "Société en allemand", "Firma auf Deutsch") + fld("str", "Straat en nummer", "Rue et numéro", "Straße und Nummer", 1) + fld("pc", "Postcode", "Code postal", "PLZ") + fld("pl", "Plaats", "Localité", "Ort") +
          fld("tel", "Telefoon klantenservice", "Téléphone service clientèle", "Telefon Kundendienst", 1) + fld("site", "Website (NL, DE, EN)", "Site web (NL, DE, EN)", "Website (NL, DE, EN)") + fld("sitef", "Website (FR)", "Site web (FR)", "Website (FR)") +
          fld("toe", "Toezichthouder (NL)", "Autorité de contrôle (NL)", "Aufsichtsbehörde (NL)", 1) + fld("toef", "Toezichthouder (FR)", "Autorité de contrôle (FR)", "Aufsichtsbehörde (FR)", 1) + fld("toed", "Toezichthouder (DE)", "Autorité de contrôle (DE)", "Aufsichtsbehörde (DE)", 1) + fld("toee", "Toezichthouder (EN)", "Autorité de contrôle (EN)", "Aufsichtsbehörde (EN)", 1));
    } else if (S.kind === "ovb") {
      A.innerHTML = KD + '<div><h4>' + esc(L3("Talen op de sticker", "Langues sur l’autocollant", "Sprachen auf dem Aufkleber")) + "</h4>" + seg([["nl", "NL"], ["fr", "FR"], ["de", "DE"], ["en", "EN"]], function (x) { return S.lg.indexOf(x) >= 0; }, "lg") + "</div>" +
        '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + "</h4>" + seg([["a", "10 × 14 cm"], ["b", "7 × 10 cm"]], function (x) { return S.fmt === x; }, "fmt") + "</div>" +
        '<p class="orgn">' + esc(L3("Losse sticker: wie de regels overtreedt, kan een OV-verbod krijgen (HS-reglementering). Voor bij de deur of de automaat.", "Autocollant séparé : interdiction de voyager en cas d’infraction (réglementation CFH). Près de la porte ou du distributeur.", "Einzelner Aufkleber: Fahrverbot bei Verstößen (Vorschriften der HE). Neben die Tür oder den Automaten.")) + "</p>";
    } else if (S.kind === "afv") {
      A.innerHTML = KD + '<div><h4>' + esc(L3("Taal (één per sticker)", "Langue (une par autocollant)", "Sprache (eine pro Aufkleber)")) + "</h4>" + seg([["nl", "NL"], ["fr", "FR"], ["de", "DE"], ["en", "EN"]], function (x) { return S.al === x; }, "al") + "</div>" +
        '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + "</h4>" + seg([["a", "14 × 7 cm"], ["b", "10 × 5 cm"]], function (x) { return S.afmt === x; }, "afmt") + "</div>" +
        '<p class="orgn">' + esc(L3("Eigen HS-tekening en -tekst. Hang hem bij de afvalbak.", "Dessin et texte propres à CFH. À coller près de la poubelle.", "Eigene HE-Zeichnung und -Text. Neben den Abfalleimer kleben.")) + "</p>";
    } else
    A.innerHTML = KD + '<div><h4>' + esc(L3("Talen op de sticker", "Langues sur l’autocollant", "Sprachen auf dem Aufkleber")) + "</h4>" + seg([["nl", "NL"], ["fr", "FR"], ["de", "DE"], ["en", "EN"]], function (x) { return S.lg.indexOf(x) >= 0; }, "lg") + "</div>" +
      '<div><h4>' + esc(L3("Formaat", "Format", "Format")) + "</h4>" + seg([["a", "10 × 14 cm"], ["b", "7 × 10 cm"]], function (x) { return S.fmt === x; }, "fmt") + "</div>" +
      '<div><h4>' + esc(L3("Bedrijfsgegevens (gelden voor alles)", "Coordonnées (valent partout)", "Firmendaten (gelten überall)")) + '</h4><div class="orgf">' +
      fld("nm", "Bedrijf (NL, EN)", "Société (NL, EN)", "Firma (NL, EN)") + fld("nmf", "Bedrijf in het Frans", "Société en français", "Firma auf Französisch") + fld("nmd", "Bedrijf in het Duits", "Société en allemand", "Firma auf Deutsch") + fld("str", "Straat en nummer", "Rue et numéro", "Straße und Nummer", 1) + fld("pc", "Postcode", "Code postal", "PLZ") + fld("pl", "Plaats", "Localité", "Ort") +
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
      if (PU) URL.revokeObjectURL(PU); PU = URL.createObjectURL(new Blob([v.s], { type: "image/svg+xml" })); im.src = PU; im.alt = S.kind === "kt" || S.kind === "sr" ? (S.nlg === "fr" ? nmItem().it[4] : nmItem().it[2]).join(" ") : S.kind === "ovb" ? L3("Sticker OV-verbod", "Autocollant interdiction de voyager", "Aufkleber Fahrverbot") : S.kind === "hr" ? L3("Sticker huisregels", "Autocollant règlement", "Aufkleber Hausordnung") : S.kind === "ks" ? L3("Sticker klantenservice", "Autocollant service clientèle", "Aufkleber Kundendienst") : S.kind === "afv" ? L3("Sticker afval", "Autocollant déchets", "Aufkleber Abfall") : L3("Sticker camerabewaking", "Autocollant surveillance par caméra", "Aufkleber Kameraüberwachung"); im.dataset.kind = S.kind; im.dataset.lg = S.lg.join(","); im.dataset.fmt = S.fmt; };
    if (FB.r) go(); else (fonts() || Promise.reject()).then(go, go);
  }
  function open() {
    if (!adm()) return; shell(); var d = $("skd"); if (!d.open) d.showModal(); win();
    loadOrg().then(function () { if ($("skd") && $("skd").open) win(); });
  }
  window.HSSticker = { open: open, _svg: svg, _png: png, _state: function () { return S; }, _org: function () { return ORG; }, _fonts: fonts };
})();
