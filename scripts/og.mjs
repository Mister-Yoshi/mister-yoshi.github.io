// Previews voor gedeelde links (Discord, WhatsApp, Telegram, Slack…): Open Graph-tags in elke pagina
// en per pagina een afbeelding van 1200×630 in images/og/.
//
// Gebruik (in de map van de repo):  node scripts/og.mjs
//   - tekent images/og/<pagina>.jpg met Playwright (Chromium) en het HS-logo uit images/hs-logo.png
//   - zet of vervangt in elke pagina het blok tussen <!-- og:start --> en <!-- og:end -->
// Pagina toevoegen of tekst aanpassen: alleen de lijst PAGES hieronder wijzigen en het script opnieuw draaien.
import fs from "fs";
import path from "path";

const SITE = "https://mister-yoshi.github.io/";
const V = "20261215"; // ophogen als de afbeeldingen veranderen (Discord bewaart previews lang)
const PAGES = [
  ["index.html", "Hoggynesische Spoorwegen", "Chemin de Fer Hoggynesiéns", "Vertrektijden, reisplanner, storingen en kaartjes van HS.", "Départs, itinéraires, perturbations et billets de CFH.", "Start"],
  ["hs_reisplanner.html", "HS Reisplanner", "Planificateur CFH", "Plan je reis over het HS-net, met overstappen en vertrektijden.", "Planifiez votre trajet sur le réseau CFH, avec correspondances et horaires.", "Reizen"],
  ["hs_reisinformatie.html", "HS Reisinformatie", "Information voyageurs CFH", "Vertrekborden en perronborden van alle HS-stations.", "Tableaux des départs et écrans de quai de toutes les gares CFH.", "Reizen"],
  ["hs_abonnement.html", "Mijn HS", "Mon CFH", "Je abonnement, kaartjes en UvB’s op je telefoon. Open deze link op je telefoon.", "Votre abonnement, vos billets et reports sur votre téléphone. Ouvrez ce lien sur votre téléphone.", "Reizen"],
  ["hs_automaat.html", "HS Kaartjesautomaat", "Distributeur de billets CFH", "Kies je bestemming en kaartsoort, betaal met HS-tegoed of als simulatie. Je kaartje komt in Mijn HS.", "Choisissez votre destination et votre billet, payez avec le crédit CFH ou en simulation. Le billet arrive dans Mon CFH.", "Reizen"],
  ["hs_melden.html", "Melden", "Signaler", "Overlast of een probleem in de trein of op het station melden. HS-personeel pakt het op.", "Signalez une nuisance ou un problème à bord ou en gare. Le personnel CFH s’en occupe.", "Reizen"],
  ["kaartje.html", "HS-kaartje", "Billet CFH", "Je treinkaartje van HS. Open de link om het te tonen.", "Votre billet de train CFH. Ouvrez le lien pour l’afficher.", "Reizen"],
  ["hs_lijnkaart.html", "HS Lijnkaart", "Carte des lignes CFH", "Alle lijnen van het HS-net op één kaart.", "Toutes les lignes du réseau CFH sur une carte.", "Net"],
  ["hs_spoorboekje.html", "HS Spoorboekje", "Indicateur CFH", "Het spoorboekje van de HS, met stationsregister.", "L’indicateur horaire de CFH, avec index des gares.", "Net"],
  ["hs_vertrekstaat.html", "HS Vertrekstaat", "Affiche des départs CFH", "De gele vertrekstaat per station, om te printen.", "L’affiche jaune des départs par gare, à imprimer.", "Net"],
  ["hs_materieel.html", "HS Materieel", "Matériel CFH", "De treinen van de HS: van sprinter tot TGV.", "Les trains de CFH : du train omnibus au TGV.", "Net"],
  ["hs_treinstats.html", "Treinstatistieken", "Statistiques de trains", "Hoeveel en waarmee er gereisd is.", "Combien de voyages et avec quels trains.", "Net"],
  ["hs_net.html", "HS Net", "Réseau CFH", "De editor van het HS-net: stations, spoor, lijnen en dienstregeling.", "L’éditeur du réseau CFH : gares, voies, lignes et horaires.", "Personeel"],
  ["hs_diensten.html", "HS-Diensten", "Services CFH", "De werkplek van HS-personeel. Alleen met toegang.", "L’espace du personnel CFH. Accès réservé.", "Personeel"],
  ["hs_in_dienst.html", "HS In dienst", "CFH En service", "In en uit dienst melden en overstappen bijhouden.", "Prise et fin de service, avec suivi des changements de train.", "Personeel"],
  ["hs_dienstkaart.html", "HS-dienstkaart", "Fiche de service CFH", "Een gedeelde dienstkaart van HS-personeel. De link werkt 1 dag.", "Une fiche de service partagée par le personnel CFH. Le lien fonctionne 1 jour.", "Personeel"],
  ["hs_qr_ticketing_styled.html", "HS Ticketing", "Billetterie CFH", "Kaartjes maken en controleren.", "Créer et contrôler des billets.", "Personeel"],
  ["hs_aztec.html", "HS Ticketing", "Billetterie CFH", "Aztec-kaartjes maken en lezen.", "Créer et lire des billets Aztec.", "Personeel"],
  ["hs_obis.html", "HS OBIS", "OBIS CFH", "Reizigersinformatie aan boord: volgende halte, overstappen en meer.", "Information voyageurs à bord : prochain arrêt, correspondances et plus.", "Schermen"],
  ["hs_obis_bus.html", "HS OBIS bus", "OBIS bus CFH", "Het scherm in de vervangende bus, of een echte buslijn.", "L’écran du bus de remplacement, ou une vraie ligne de bus.", "Schermen"],
  ["HS_DMI.html", "HS DMI", "DMI CFH", "Het cabinescherm van de machinist: ETCS en HTC.", "L’écran de cabine du conducteur : ETCS et HTC.", "Schermen"],
  ["hs_insta.html", "HS Insta-generator", "Générateur Insta CFH", "Posts en verhalen in HS-stijl: storingen, werkzaamheden en nieuwe stations of sporen.", "Publications et stories au style CFH : perturbations, travaux et nouvelles gares ou voies.", "Personeel"],
  ["hs_omloop_generator_v5.html", "HS Omloopcode", "Code de roulement CFH", "Verzonnen omloopcode met plaatje voor sociale media, niet van HS-net. Nu in HS-Diensten.", "Code de roulement inventé avec image pour les réseaux sociaux, hors réseau CFH. Désormais dans Services CFH.", "Personeel"],
  ["HS_MentaleBijstand.html", "HS Bijstand", "Soutien CFH", "Steun voor HS-personeel na een ingrijpend voorval.", "Soutien au personnel CFH après un événement marquant.", "Personeel"],
];
const LABEL = { Start: ["", ""], Reizen: ["Reizen", "Voyager"], Net: ["Het net", "Le réseau"], Personeel: ["Personeel", "Personnel"], Schermen: ["Schermen", "Écrans"] };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const logo = "data:image/png;base64," + fs.readFileSync(path.join(root, "images/hs-logo.png")).toString("base64");
fs.mkdirSync(path.join(root, "images/og"), { recursive: true });

function card([, nl, fr, dnl, , grp]) {
  const lb = LABEL[grp] || ["", ""];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;background:#060b18;font-family:"Inter Display","Inter",sans-serif;color:#eef3fc;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(900px 520px at 85% 30%,rgba(77,124,255,.22),transparent 60%),radial-gradient(700px 500px at 10% 110%,rgba(255,65,54,.16),transparent 60%)}
.bl{position:absolute;top:-60px;height:760px;width:170px;transform:skewX(-18deg)}
.b1{right:330px;background:#ff4136;opacity:.9}.b2{right:150px;background:#4d7cff;opacity:.9}.b3{right:-30px;background:#a5a8ab;opacity:.9}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#060b18 0 48%,rgba(6,11,24,.86) 62%,rgba(6,11,24,.25) 100%)}
.in{position:absolute;left:84px;top:78px;right:420px;bottom:70px;display:flex;flex-direction:column}
.lg{height:84px;width:auto;align-self:flex-start;background:#fff;border-radius:14px;padding:12px 18px}
.grp{margin-top:36px;font-size:24px;font-weight:600;color:#9fb0cf;letter-spacing:.01em}
h1{margin-top:${lb[0] ? 8 : 46}px;font-size:${nl.length > 20 ? 66 : 80}px;font-weight:800;line-height:1.02;letter-spacing:-.02em}
h2{margin-top:10px;font-size:34px;font-weight:600;color:#a9b7d2}
p{margin-top:26px;font-size:29px;line-height:1.35;color:#d6def0;max-width:660px}
.url{position:absolute;left:84px;bottom:46px;font-size:22px;color:#7f90b2;font-weight:500}
.st{position:absolute;left:0;right:0;bottom:0;height:12px;display:flex}.st i{flex:1}
</style></head><body><div class="bg"></div><i class="bl b1"></i><i class="bl b2"></i><i class="bl b3"></i><div class="fade"></div>
<div class="in"><img class="lg" src="${logo}">${lb[0] ? `<div class="grp">${esc(lb[0])} · ${esc(lb[1])}</div>` : ""}<h1>${esc(nl)}</h1>${fr !== nl ? `<h2>${esc(fr)}</h2>` : ""}<p>${esc(dnl)}</p></div>
<div class="url">mister-yoshi.github.io</div><div class="st"><i style="background:#ff4136"></i><i style="background:#4d7cff"></i><i style="background:#a5a8ab"></i></div></body></html>`;
}

function tags([file, nl, fr, dnl, dfr]) {
  const name = file.replace(/\.html$/, "");
  const url = SITE + (file === "index.html" ? "" : file), img = SITE + "images/og/" + name + ".jpg?v=" + V;
  const title = nl === fr ? nl : nl + " · " + fr, desc = dnl + " / " + dfr;
  return [
    "<!-- og:start (gemaakt door scripts/og.mjs, niet met de hand aanpassen) -->",
    `<meta name="description" content="${esc(dnl)}">`,
    `<meta property="og:site_name" content="Hoggynesische Spoorwegen · CFH">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${img}">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(title)}">`,
    `<meta property="og:locale" content="nl_NL"><meta property="og:locale:alternate" content="fr_FR">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    "<!-- og:end -->",
  ].join("\n");
}

const PWM = await import(process.env.PW || "playwright"), chromium = PWM.chromium || PWM.default.chromium;
const br = await chromium.launch();
const pg = await br.newPage({ viewport: { width: 1200, height: 630 } });
for (const P of PAGES) {
  const file = path.join(root, P[0]);
  if (!fs.existsSync(file)) { console.log("overgeslagen (bestaat niet): " + P[0]); continue; }
  await pg.setContent(card(P)); await pg.waitForTimeout(80);
  await pg.screenshot({ path: path.join(root, "images/og", P[0].replace(/\.html$/, "") + ".jpg"), type: "jpeg", quality: 86 });
  let h = fs.readFileSync(file, "utf8");
  const blk = tags(P);
  if (/<!-- og:start[\s\S]*?<!-- og:end -->/.test(h)) h = h.replace(/<!-- og:start[\s\S]*?<!-- og:end -->/, blk);
  else {
    h = h.replace(/\n?<meta name="description"[^>]*>/, ""); // komt in het blok (theme-color blijft: die kleurt ook de adresbalk)
    h = h.replace(/(<title>[^<]*<\/title>)/, "$1\n" + blk);
  }
  fs.writeFileSync(file, h);
  console.log("✓ " + P[0]);
}
await br.close();
