/* HS Materieel: beschrijvingen per treinsoort (NL/FR), gebruikt door hs_materieel.html en het tabblad Materieel op de startpagina.
   De technische basis (snelheid, spanning, beveiliging, HSL, rijtuigen) staat in hs-net.js (HS.net.TYPES); hier alleen wat erbij hoort voor reizigers.
   Sleutels zijn dezelfde als in HS.net.TYPES. Velden: g = groep, s = korte omschrijving [nl, fr], d = tekst [nl, fr], img = foto (alleen eigen beelden),
   x = extra specificaties [[label nl, label fr, waarde nl, waarde fr?], ...], c = kleur van de kaart. */
(function (w) {
  "use strict";
  /* eenarmige stroomafnemer: voetstuk met isolatoren op het dak, onderarm naar de knik, bovenarm terug, sleepstuk tegen de rijdraad (y 86) */
  function panto(px, top) {
    var yb = top - 10, hy = 88, kx = px + 56, ky = hy + (yb - hy) * 0.5, hx = px - 6, s = "";
    s += '<rect x="' + (px - 30) + '" y="' + (top - 6) + '" width="7" height="6" rx="1.5" fill="#a7896a"/><rect x="' + (px + 22) + '" y="' + (top - 6) + '" width="7" height="6" rx="1.5" fill="#a7896a"/>';
    s += '<rect x="' + (px - 36) + '" y="' + (yb - 1) + '" width="72" height="5" rx="2" fill="#6b7385"/>';
    s += '<path d="M' + (px - 22) + ' ' + yb + ' L' + kx + ' ' + ky.toFixed(1) + '" stroke="#8f98ad" stroke-width="6" stroke-linecap="round"/>';
    s += '<path d="M' + (px - 8) + ' ' + yb + ' L' + ((px - 22 + kx) / 2).toFixed(1) + ' ' + ((yb + ky) / 2).toFixed(1) + '" stroke="#6b7385" stroke-width="2.5" stroke-linecap="round"/>';
    s += '<path d="M' + kx + ' ' + ky.toFixed(1) + ' L' + hx + ' ' + (hy + 7) + '" stroke="#b3bacb" stroke-width="4" stroke-linecap="round"/><circle cx="' + kx + '" cy="' + ky.toFixed(1) + '" r="4" fill="#6b7385"/>';
    s += '<path d="M' + (hx - 8) + ' ' + (hy + 7) + ' L' + (hx - 14) + ' ' + (hy + 2) + ' M' + (hx + 8) + ' ' + (hy + 7) + ' L' + (hx + 14) + ' ' + (hy + 2) + '" stroke="#9aa3b8" stroke-width="2.5" stroke-linecap="round"/>';
    s += '<path d="M' + (hx - 36) + ' ' + (hy + 9) + ' q-9 -1 -12 -8 M' + (hx + 36) + ' ' + (hy + 9) + ' q9 -1 12 -8" stroke="#c7cedc" stroke-width="3" fill="none" stroke-linecap="round"/>';
    s += '<rect x="' + (hx - 36) + '" y="' + hy + '" width="72" height="4" rx="2" fill="#e3e7ef"/><rect x="' + (hx - 32) + '" y="' + (hy + 6) + '" width="64" height="3" rx="1.5" fill="#c7cedc"/>';
    return s;
  }
  var G = {
    hst: ["Hogesnelheid", "Grande vitesse"],
    ic: ["Intercity", "Intercités"],
    reg: ["Regio en Sprinter", "Régional et Sprinter"],
    dsl: ["Niet-geëlektrificeerd spoor", "Voies non électrifiées"]
  };
  var M = {
    nimbus: {
      g: "hst", c: "#c8102e", img: "images/nimbus-tgv.jpg", gal: ["images/nimbus-tgv-1.jpg", "images/nimbus-tgv-2.jpg", "images/nimbus-tgv-3.jpg"],
      s: ["De toekomst op het Hoggynesische spoor", "L’avenir sur le rail hoggynésien"],
      d: ["De Nimbus TGV is het eigen hogesnelheidsontwerp van de HS: een stille, gestroomlijnde trein voor de lange afstand. Op HSL-trajecten die ervoor zijn ingericht rijdt hij tot 450 km/u, daarbuiten past hij zich aan het spoor aan. Twee stellen kunnen samen rijden als één trein van zestien rijtuigen.",
          "Le Nimbus TGV est la rame à grande vitesse conçue par le CFH : un train silencieux et aérodynamique pour les longues distances. Sur les LGV équipées pour cela, il roule jusqu’à 450 km/h ; ailleurs, il s’adapte à la voie. Deux rames peuvent circuler ensemble en un seul train de seize voitures."],
      x: [["Lengte per stel", "Longueur par rame", "202 m"], ["Zitplaatsen", "Places assises", "508 (120 in 1e klas, 388 in 2e klas)", "508 (120 en 1re classe, 388 en 2e classe)"],
          ["Vermogen", "Puissance", "12 MW, verdeeld over de hele trein", "12 MW, répartis sur toute la rame"], ["Massa", "Masse", "ca. 410 t", "env. 410 t"],
          ["Aan boord", "À bord", "Wifi, stopcontact bij elke stoel, stiltecoupé, bistro", "Wi-Fi, prise à chaque siège, voiture silence, bistro"], ["In dienst sinds", "En service depuis", "2026"]],
      own: 1
    },
    tgvr: { g: "hst", c: "#8e1f33", s: ["Klassieke hogesnelheidstrein", "Le TGV classique"],
      d: ["Hogesnelheidstrein met een motorwagen aan beide kanten en acht rijtuigen ertussen. Bij de HS rijdt hij op het HSL-net en tussen de grote steden.",
          "Rame à grande vitesse avec une motrice à chaque extrémité et huit voitures entre elles. Au CFH, elle circule sur les LGV et entre les grandes villes."],
      x: [["Opbouw", "Composition", "2 motorwagens + 8 rijtuigen", "2 motrices + 8 voitures"], ["Lengte", "Longueur", "ca. 200 m", "env. 200 m"]] },
    tgvd: { g: "hst", c: "#8e1f33", s: ["Dubbeldeks hogesnelheidstrein", "TGV à deux niveaux"],
      d: ["De dubbeldeksversie van de TGV: dezelfde snelheid, maar met veel meer zitplaatsen. Ideaal voor drukke verbindingen.",
          "La version à deux niveaux du TGV : même vitesse, mais beaucoup plus de places. Idéal pour les liaisons chargées."],
      x: [["Opbouw", "Composition", "2 motorwagens + 8 dubbeldeksrijtuigen", "2 motrices + 8 voitures à deux niveaux"], ["Lengte", "Longueur", "ca. 200 m", "env. 200 m"]] },
    icng: { g: "ic", c: "#1f4e8c", s: ["Intercity Nieuwe Generatie, 5 rijtuigen", "Intercités nouvelle génération, 5 voitures"],
      d: ["Snelle, stille intercity met lage instap. Rijdt zowel op de HSL als op het gewone net, op 25 kV en 3 kV.",
          "Intercités rapide et silencieux à plancher bas. Circule sur LGV comme sur le réseau classique, en 25 kV et en 3 kV."] },
    icng8: { g: "ic", c: "#1f4e8c", s: ["Intercity Nieuwe Generatie, 8 rijtuigen", "Intercités nouvelle génération, 8 voitures"],
      d: ["De lange versie van de ICNG, voor de drukste intercitylijnen. Kan gekoppeld worden met een ICNG 5.",
          "La version longue de l’ICNG, pour les lignes intercités les plus chargées. Peut être couplée à un ICNG 5."] },
    icmm: { g: "ic", c: "#1f4e8c", s: ["Intercity Materieel (Koploper)", "Matériel intercités (Koploper)"],
      d: ["De vertrouwde Koploper. Bij de HS rijdt hij alleen op 3 kV en met HTC, en dus niet op de HSL.",
          "Le fidèle Koploper. Au CFH, il ne circule qu’en 3 kV et avec la HTC, donc pas sur LGV."] },
    mr08: { g: "reg", c: "#4d7cff", s: ["Driedelige regiotrein", "Automotrice régionale à trois caisses"],
      d: ["Moderne regiotrein, omgebouwd voor beide spanningen en HCTS. Mag als enige regiotrein ook op de HSL, met zijn eigen 160 km/u.",
          "Automotrice régionale moderne, adaptée aux deux tensions et au HCTS. Seule rame régionale admise sur LGV, à sa propre vitesse de 160 km/h."] },
    mr80: { g: "reg", c: "#4d7cff", s: ["De Break: driedelige regiotrein", "Le Break : automotrice à trois caisses"],
      d: ["Robuuste regiotrein voor het 3 kV-net. Niet op de HSL.", "Automotrice régionale robuste pour le réseau 3 kV. Pas sur LGV."] },
    slt: { g: "reg", c: "#4d7cff", s: ["Sprinter Lighttrain", "Sprinter Lighttrain"],
      d: ["Snel optrekkende stoptrein voor korte afstanden tussen dicht bij elkaar liggende stations.", "Train omnibus à forte accélération pour les gares rapprochées."] },
    sng: { g: "reg", c: "#4d7cff", s: ["Sprinter Nieuwe Generatie", "Sprinter nouvelle génération"],
      d: ["Stille stoptrein met lage vloer over de hele lengte en toegankelijke toiletten.", "Train omnibus silencieux à plancher bas intégral, avec toilettes accessibles."] },
    flirt: { g: "reg", c: "#4d7cff", s: ["Sprinter met lage vloer", "Sprinter à plancher bas"],
      d: ["Vlotte stoptrein, ook ingezet als versterking op drukke regiolijnen.", "Train omnibus agile, aussi utilisé en renfort sur les lignes régionales chargées."] },
    gtw26: { g: "dsl", c: "#8b8d8f", s: ["Tweedelige diesel-elektrische trein", "Automotrice diesel-électrique à deux caisses"],
      d: ["Voor de lijnen zonder bovenleiding. Mag ook onder de draad rijden, maar trekt dan op diesel.", "Pour les lignes sans caténaire. Peut aussi circuler sous caténaire, mais toujours au diesel."] },
    gtw28: { g: "dsl", c: "#8b8d8f", s: ["Driedelige diesel-elektrische trein", "Automotrice diesel-électrique à trois caisses"],
      d: ["De langere GTW, voor drukkere lijnen zonder bovenleiding.", "Le GTW long, pour les lignes non électrifiées plus chargées."] },
    wink: { g: "dsl", c: "#8b8d8f", s: ["Bimodaal: diesel, batterij en pantograaf", "Bimode : diesel, batterie et pantographe"],
      d: ["Rijdt onder de draad elektrisch, laadt dan zijn batterij en rijdt daarbuiten op batterij en HVO-diesel.", "Électrique sous caténaire, il recharge alors sa batterie et roule ailleurs sur batterie et diesel HVO."] }
  };

  /* getekende zijaanzichten in HS-kleuren (geen foto's): vorm per soort. f = vorm, n = aantal bakken in beeld, dd = dubbeldeks,
     pan = pantograaf, mid = korte aandrijfmodule (GTW), st = streepkleur vooraan */
  var SH = { tgvr: { f: "hst", pan: 1 }, tgvd: { f: "hst", dd: 1, pan: 1 }, icng: { f: "ic", pan: 1 }, icng8: { f: "ic", pan: 1 }, icmm: { f: "kop", pan: 1 },
    mr08: { f: "spr", pan: 1 }, mr80: { f: "box", pan: 1 }, slt: { f: "spr", pan: 1 }, sng: { f: "spr", pan: 1 }, flirt: { f: "spr", pan: 1 },
    gtw26: { f: "spr", mid: 1 }, gtw28: { f: "spr", mid: 1 }, wink: { f: "spr", mid: 1, pan: 1 }, nimbus: { f: "hst", pan: 1 } };
  function svg(k, thumb) {
    var o = SH[k] || { f: "ic" }, m = M[k] || {}, id = "t" + k, dd = !!o.dd, top = dd ? 118 : 160, bot = 292, H = bot - top;
    var noseL = { hst: 250, ic: 120, kop: 95, spr: 46, box: 22 }[o.f] || 80, front = 1080, x0 = front - noseL; /* x0 = begin van de neus */
    /* TGV en andere hogesnelheid: motorwagen voorop (geen reizigers: cabine, dienstdeur, roosters, stroomafnemer), lager dan dubbeldeks rijtuigen */
    var pc = o.f === "hst", pc0 = front - 480, pT = pc && dd ? 142 : top, pH = bot - pT;
    var red = m.g === "hst" ? "#c8102e" : "#c8102e", blue = "#1f4e8c", grey = "#8b8d8f";
    var nose;
    if (o.f === "hst") nose = "M" + x0 + " " + pT + " C" + (x0 + 120) + " " + pT + " " + (front - 20) + " " + (pT + pH * 0.45) + " " + front + " " + (bot - 26) + " L" + (front - 6) + " " + bot + " L" + x0 + " " + bot + " Z";
    else if (o.f === "ic") nose = "M" + x0 + " " + top + " C" + (x0 + 70) + " " + top + " " + (front - 4) + " " + (top + 26) + " " + front + " " + (top + H * 0.55) + " L" + front + " " + bot + " L" + x0 + " " + bot + " Z";
    else if (o.f === "kop") nose = "M" + x0 + " " + (top + 4) + " C" + (x0 + 40) + " " + (top - 8) + " " + (front - 10) + " " + (top + 40) + " " + front + " " + (top + H * 0.62) + " L" + (front - 2) + " " + bot + " L" + x0 + " " + bot + " Z";
    else nose = "M" + x0 + " " + top + " Q" + (front - 6) + " " + top + " " + front + " " + (top + 30) + " L" + front + " " + bot + " L" + x0 + " " + bot + " Z";
    var h = '<svg viewBox="' + (thumb ? "560 " + (top - 70) + " 600 " + (H + 120) : "0 20 1200 340") + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + (k) + '" preserveAspectRatio="xMidYMid slice"><defs>' +
      '<linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a55"/><stop offset=".65" stop-color="#2d3f74"/><stop offset="1" stop-color="#151f3d"/></linearGradient>' +
      '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f3f7"/><stop offset=".55" stop-color="#cfd4dd"/><stop offset="1" stop-color="#8f97a5"/></linearGradient>' +
      '<clipPath id="' + id + 'c">' + (pc ? '<rect x="-10" y="' + top + '" width="' + (pc0 - 4) + '" height="' + H + '"/><rect x="' + (pc0 + 4) + '" y="' + pT + '" width="' + (x0 - pc0 - 3) + '" height="' + pH + '"/>' : '<rect x="-10" y="' + top + '" width="' + (x0 + 10) + '" height="' + H + '"/>') + '<path d="' + nose + '"/></clipPath></defs>' +
      '<rect width="1200" height="380" fill="url(#' + id + 's)"/>';
    /* bovenleiding en masten */
    if (o.pan) for (var p = 60; p < 1200; p += 260) h += '<rect x="' + p + '" y="40" width="7" height="262" fill="#3a4a78"/><rect x="' + (p - 30) + '" y="58" width="70" height="5" fill="#3a4a78"/>';
    if (o.pan) h += '<path d="M0 72 H1200" stroke="#5a6aa0" stroke-width="2"/><path d="M0 86 H1200" stroke="#46568a" stroke-width="1.5"/>';
    /* perron en spoor */
    h += '<rect y="300" width="1200" height="80" fill="#0e1630"/><rect y="304" width="1200" height="6" fill="#4b5576"/><rect y="318" width="1200" height="4" fill="#6b7596"/>';
    /* bak(ken): de trein loopt links het beeld uit; gelede bakken om de 300 px */
    var cars = '';
    if (o.pan) cars += pc ? panto(pc0 + 110, pT) : panto(x0 - 150, top);
    cars += '<g clip-path="url(#' + id + 'c)"><rect x="-10" y="' + top + '" width="' + (front + 20) + '" height="' + H + '" fill="url(#' + id + 'b)"/>';
    /* onderkant donker, streep rood/blauw/grijs schuin vooraan */
    cars += '<rect x="-10" y="' + (bot - 26) + '" width="' + (front + 20) + '" height="26" fill="#1e2436"/>';
    var sx = x0 - (o.f === "hst" ? 360 : 300);
    cars += '<path d="M' + (sx - 260) + ' ' + bot + ' L' + (sx - 200) + ' ' + top + ' L' + (sx + 10) + ' ' + top + ' L' + (sx - 50) + ' ' + bot + ' Z" fill="' + blue + '"/>' +
      '<path d="M' + (sx - 50) + ' ' + bot + ' L' + (sx + 10) + ' ' + top + ' L' + (sx + 90) + ' ' + top + ' L' + (sx + 30) + ' ' + bot + ' Z" fill="' + red + '"/>' +
      '<path d="M' + (sx - 520) + ' ' + bot + ' L' + (sx - 460) + ' ' + top + ' L' + (sx - 200) + ' ' + top + ' L' + (sx - 260) + ' ' + bot + ' Z" fill="' + blue + '" opacity=".85"/>';
    /* ramen (één of twee rijen) */
    var rows = dd ? [top + 26, top + 92] : [top + 30], wh = dd ? 40 : 46;
    var wEnd = pc ? pc0 - 70 : x0 - 40;
    rows.forEach(function (ry) { for (var wx = -20; wx < wEnd; wx += 74) cars += '<rect x="' + wx + '" y="' + ry + '" width="62" height="' + wh + '" rx="6" fill="#141b2c" opacity=".92"/><rect x="' + (wx + 4) + '" y="' + (ry + 4) + '" width="54" height="' + (wh * 0.35) + '" rx="4" fill="#3a4766" opacity=".5"/>'; });
    /* deuren en bakovergangen */
    for (var dx = pc ? pc0 : x0 - 300; dx > -300; dx -= 300) { if (!(pc && dx === pc0)) cars += '<rect x="' + (dx - 3) + '" y="' + top + '" width="6" height="' + H + '" fill="#0d1222" opacity=".8"/>';
      cars += '<rect x="' + (dx - 120) + '" y="' + (top + 14) + '" width="44" height="' + (H - 44) + '" rx="4" fill="#b8bfcc" stroke="#7c8597" stroke-width="2"/>'; }
    if (o.mid) { var mx = x0 - 640; cars += '<rect x="' + mx + '" y="' + (top + 6) + '" width="80" height="' + (H - 32) + '" fill="#9aa1ae"/><path d="M' + (mx + 12) + ' ' + (top + 22) + ' h56 M' + (mx + 12) + ' ' + (top + 36) + ' h56 M' + (mx + 12) + ' ' + (top + 50) + ' h56" stroke="#5e6677" stroke-width="4"/>'; }
    /* motorwagen: dienstdeur achter de cabine en ventilatieroosters */
    if (pc) { cars += '<rect x="' + (x0 - 62) + '" y="' + (pT + 16) + '" width="34" height="' + (pH - 44) + '" rx="4" fill="none" stroke="#7c8597" stroke-width="2"/><rect x="' + (x0 - 56) + '" y="' + (pT + 24) + '" width="22" height="24" rx="3" fill="#141b2c"/>';
      for (var gx = pc0 + 34; gx < x0 - 92; gx += 10) cars += '<rect x="' + gx + '" y="' + (pT + 20) + '" width="5" height="44" rx="1.5" fill="#5e6677" opacity=".75"/>'; }
    /* cabineraam en neus */
    if (o.f === "hst") cars += '<path d="M' + (x0 + 30) + ' ' + (pT + 4) + ' C' + (x0 + 130) + ' ' + (pT + 4) + ' ' + (front - 60) + ' ' + (pT + 30) + ' ' + (front - 40) + ' ' + (pT + 52) + ' L' + (x0 + 40) + ' ' + (pT + 44) + ' Z" fill="#141b2c"/>';
    else cars += '<path d="M' + (x0 + 10) + ' ' + (top + 26) + ' L' + (front - 8) + ' ' + (top + 26 + (o.f === "spr" || o.f === "box" ? 0 : 18)) + ' L' + (front - 4) + ' ' + (top + 76) + ' L' + (x0 + 10) + ' ' + (top + 76) + ' Z" fill="#141b2c"/>';
    /* logo: bij hogesnelheid op de neus, anders in de witte strook onder de ramen (nooit over een raam) */
    var hl = o.f === "hst", lx = hl ? x0 + 34 : x0 - 150, ly = hl ? bot - 50 : bot - 31, lh = hl ? 26 : 17, lw = hl ? 22 : 15, ls = hl ? 14 : 9, lg = hl ? 30 : 21;
    [red, blue, grey].forEach(function (c, i) { cars += '<path d="M' + (lx + i * lg) + ' ' + ly + ' l' + ls + ' -' + lh + ' h' + lw + ' l-' + ls + ' ' + lh + ' z" fill="' + c + '"/>'; });
    cars += '</g>';
    /* koplamp, draaistellen */
    cars += '<ellipse cx="' + (front - (o.f === "hst" ? 40 : 14)) + '" cy="' + (bot - 34) + '" rx="' + (o.f === "hst" ? 26 : 10) + '" ry="5" fill="#cfe3ff"/>';
    var BX = []; if (pc) { BX = [x0 + 60, pc0 + 110]; for (var jx = pc0 - 40; jx > -200; jx -= 300) BX.push(jx); } else for (var bx0 = front - noseL * 0.5 - 60; bx0 > -200; bx0 -= 300) BX.push(bx0);
    BX.forEach(function (bx) { cars += '<rect x="' + (bx - 70) + '" y="' + (bot - 4) + '" width="140" height="14" rx="4" fill="#0b0f1a"/><circle cx="' + (bx - 42) + '" cy="' + (bot + 8) + '" r="11" fill="#2a3042"/><circle cx="' + (bx + 42) + '" cy="' + (bot + 8) + '" r="11" fill="#2a3042"/>'; });
    h += cars + '</svg>';
    return h;
  }
  w.HSMAT = { G: G, M: M, svg: svg, order: ["nimbus", "tgvr", "tgvd", "icng", "icng8", "icmm", "mr08", "mr80", "slt", "sng", "flirt", "gtw26", "gtw28", "wink"] };
})(window);
