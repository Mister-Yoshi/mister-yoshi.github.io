/* HS Materieel: beschrijvingen per treinsoort (NL/FR), gebruikt door hs_materieel.html en het tabblad Materieel op de startpagina.
   De technische basis (snelheid, spanning, beveiliging, HSL, rijtuigen) staat in hs-net.js (HS.net.TYPES); hier alleen wat erbij hoort voor reizigers.
   Sleutels zijn dezelfde als in HS.net.TYPES. Velden: g = groep, s = korte omschrijving [nl, fr], d = tekst [nl, fr], img = foto (alleen eigen beelden),
   x = extra specificaties [[label nl, label fr, waarde nl, waarde fr?], ...], c = kleur van de kaart. */
(function (w) {
  "use strict";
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
  w.HSMAT = { G: G, M: M, order: ["nimbus", "tgvr", "tgvd", "icng", "icng8", "icmm", "mr08", "mr80", "slt", "sng", "flirt", "gtw26", "gtw28", "wink"] };
})(window);
