// Treinstatistieken (hs_treinstats.html): CSV van treinposities.nl inlezen, stijlen Dashboard en Vertrekbord, km zoals de CSV of aangevuld.
// Voorbeeld-CSV in tests/fixtures (verzonnen ritten). Nep-Worker; er gaat niets naar buiten.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/treinstats.js   (SHOT=1 bewaart plaatjes in /tmp)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), CSV = path.join(__dirname, "fixtures", "treinposities-voorbeeld.csv");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
/* verwachte km uit de CSV zelf (alleen gereden ritten in 2026) */
const ALL = fs.readFileSync(CSV, "utf8").split(/\r?\n/), HD = ALL[0].split(";"), KI = HD.indexOf("Afstand"), TI = HD.indexOf("Treinsoort");
const rows = ALL.slice(1).map((l) => l.split(";")).filter((c) => c[0] && c[0] < "2027");
const kmCsv = rows.reduce((a, c) => a + (+c[KI] || 0), 0), zero = rows.filter((c) => !(+c[KI] > 0)).length, nbus = rows.filter((c) => /bus|ipv trein/i.test(c[1] + " " + c[TI])).length;
const STN = [["Assen", 52.993, 6.564], ["Groningen", 53.211, 6.565], ["Zwolle", 52.505, 6.091], ["Kampen", 52.558, 5.911], ["Amsterdam Centraal", 52.379, 4.9], ["Utrecht Centraal", 52.089, 5.11], ["Leeuwarden", 53.196, 5.792], ["Beilen", 52.857, 6.512], ["Arnhem Centraal", 51.985, 5.899], ["Rotterdam Centraal", 51.925, 4.469], ["Venlo", 51.364, 6.172],
  ["Köln Hbf", 50.943, 6.959, "D"], ["Frankfurt (Main) Hbf", 50.107, 8.663, "D"], ["Berlin Ostbahnhof", 52.51, 13.435, "D"], ["München Hbf", 48.14, 11.558, "D"], ["Düsseldorf Hbf", 51.22, 6.794, "D"], ["Hamm (Westf) Hbf", 51.678, 7.808, "D"], ["Brussel-Zuid", 50.836, 4.336, "B"], ["Antwerpen-Centraal", 51.217, 4.421, "B"], ["Paris Nord", 48.881, 2.355, "F"], ["London St Pancras", 51.532, -0.126, "GB"], ["Wien Hbf", 48.185, 16.376, "A"], ["Basel SBB", 47.547, 7.589, "CH"]].map((s) => ({ n: s[0], la: s[1], lo: s[2], l: s[3] || "NL", s: "" }));
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
  /* alle tekst op het canvas bijhouden, met de plek, om te controleren wat erop staat en of het past */
  await ctx.addInitScript(() => { window.__T = []; const o = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { const w = this.measureText(t).width, al = this.textAlign; const x0 = al === "right" ? x - w : al === "center" ? x - w / 2 : x; const m = this.getTransform(), P = (px, py) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f], A = P(x0, y), B = P(x0 + w, y); window.__T.push({ t: String(t), x0: Math.min(A[0], B[0]), x1: Math.max(A[0], B[0]), y: Math.max(A[1], B[1]), W: this.canvas.width, H: this.canvas.height }); return o.apply(this, arguments); };
    try { localStorage.removeItem("hs_tstats"); } catch (e) {} });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
    if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, stations: STN }) });
    /* letter: standaard de echte Outfit uit fonts/bord (zoals bezoekers hem zien); FALLBACK=1 doet een brede reserveletter na (zoals zonder Outfit) */
    if (/fonts\.googleapis/.test(u)) return r.fulfill({ status: 200, contentType: "text/css", body: process.env.FALLBACK ? '@font-face{font-family:Outfit;src:local("' + (process.env.FALLBACK === "mono" ? "DejaVu Sans Mono" : "DejaVu Sans") + '")}' : '@font-face{font-family:Outfit;font-weight:400 600;src:url(' + base + 'fonts/bord/outfit-500.woff2)}@font-face{font-family:Outfit;font-weight:700 900;src:url(' + base + 'fonts/bord/outfit-700.woff2)}' });
    return r.fulfill({ status: 200, contentType: "text/css", body: "" }); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "hs_treinstats.html"); await p.waitForTimeout(500);
  await p.setInputFiles("#file", CSV); await p.waitForTimeout(1200);
  const T = async () => { const t = await p.evaluate(() => window.__T.slice()); await p.evaluate(() => { window.__T = []; }); return t; };
  const redraw = async (fn) => { await p.evaluate(() => { window.__T = []; }); await fn(); await p.waitForTimeout(250); return T(); };
  const has = (t, re) => t.some((x) => re.test(x.t));
  const outside = (t) => t.filter((x) => x.t.trim() && (x.x0 < -1 || x.x1 > x.W + 1 || x.y > x.H + 1 || x.y < 0)).map((x) => x.t);
  ok(/275 ritten ingelezen/.test(await p.textContent("#finfo")) && /1 geplande rit/.test(await p.textContent("#finfo")), "CSV ingelezen, geplande rit overgeslagen");
  ok(await p.isChecked('[name=km][value="csv"]'), "km: standaard zoals treinposities.nl");
  ok(new RegExp(zero + " rit\\(ten\\) zonder km tellen als 0").test(await p.textContent("#kmn")), "km: melding hoeveel ritten zonder km (" + zero + ")");
  /* dashboard, jaar 2026, post */
  let t = await redraw(() => p.click('#per [data-v="2026"]'));
  const kmTxt = Math.round(kmCsv).toLocaleString("nl-NL");
  ok(has(t, /^Mijn treinjaar 2026$/) && has(t, /^TREINSTATISTIEKEN$/), "dashboard: kop met jaar");
  ok(t.some((x) => x.t === kmTxt), "dashboard: km precies uit de CSV (" + kmTxt + ")");
  ok(has(t, /^reisdagen$/) && has(t, /^stations$/), "dashboard: reisdagen en stations");
  ok(has(t, /Elke reisdag van het jaar/) && has(t, /^jan$/) && has(t, /^dec$/), "dashboard: kalender met maanden");
  ok(has(t, /Wanneer je vertrekt/) && has(t, /^spits \d+% van je ritten$/) && has(t, /^drukste dag: $/), "dashboard: vertrektijden en weekdagen");
  ok(has(t, /^Aankomst$/) && has(t, /^op tijd $/) && has(t, /^16\+ min $/), "dashboard: aankomst in vier delen");
  ok(has(t, /^Langste rit$/) && has(t, /^Vroegste vertrek$/) && has(t, /^Meeste vertraging$/) && has(t, /^Vaakst gezien$/), "dashboard: records");
  ok(!outside(t).length, "dashboard post: alle tekst binnen het plaatje " + outside(t).join(" | "));
  ok(has(t, /^Vaakst in hetzelfde stel$/) && has(t, /^[A-Za-z]\S* \d{3,5}$/) && has(t, /^\d+× · \d+ verschillende stellen$/), "dashboard: vaakst in hetzelfde stel (kolom reisvoertuig)");
  const nrit = (tt) => +((tt[tt.findIndex((x) => x.t === "ritten") - 1] || {}).t || "0").replace(/\./g, "");
  const n1 = nrit(t); t = await redraw(() => p.uncheck("#bus")); const n2 = nrit(t);
  ok(nbus >= 1 && n1 - n2 === nbus, "bussen uit: ook ‘Stopbus ipv trein’ telt als bus (" + n1 + " → " + n2 + ", " + nbus + " bussen)");
  t = await redraw(() => p.check("#bus"));
  ok(await p.isHidden("#fit"), "dashboard post: alles past");
  /* km aangevuld */
  t = await redraw(() => p.check('[name=km][value="fill"]'));
  const tot = t.find((x) => /^≈?[\d.]+$/.test(x.t) && +x.t.replace(/[≈.]/g, "") > kmCsv);
  ok(!!tot, "km aangevuld: meer km dan in de CSV (" + (tot && tot.t) + ")");
  ok(has(t, /km aangevuld/) && /overgenomen van hetzelfde traject/.test(await p.textContent("#kmn")), "km aangevuld: vermeld op het plaatje en in de melding");
  await p.check('[name=km][value="csv"]');
  /* formaten */
  t = await redraw(() => p.click('#fmt [data-v="story"]'));
  ok(!outside(t).length && await p.isHidden("#fit"), "dashboard story: past, alle tekst binnen");
  ok(has(t, /^Top trajecten$/), "dashboard story: top trajecten in de ruimte die over is");
  t = await redraw(() => p.click('#fmt [data-v="sq"]'));
  ok(!outside(t).length, "dashboard vierkant: alle tekst binnen " + outside(t).join(" | "));
  ok(t.filter((x) => /^(Langste rit|Vroegste vertrek|Laatste aankomst|Meeste vertraging|Vaakst gezien|Gecontroleerd)$/.test(x.t)).length === 3, "dashboard vierkant: drie records in plaats van zes");
  await p.click('#fmt [data-v="post"]');
  /* vertrekbord */
  t = await redraw(() => p.click('#sty [data-v="bord"]'));
  ok(has(t, /^Keer$/) && has(t, /^Traject$/) && has(t, /^Plek$/), "vertrekbord: kolommen zoals het HS-bord");
  ok(["1", "2", "3", "4", "5"].every((d) => t.some((x) => x.t === d)), "vertrekbord: vijf trajecten met plek 1–5");
  ok(has(t, /^\d+×$/) && has(t, /^IC$/) && has(t, / km per rit · /), "vertrekbord: aantal, treinsoort-label en km per rit");
  ok(has(t, /^Op tijd$/) && has(t, /^Reisdagen$/) && has(t, /^Vroegste vertrek$/), "vertrekbord: op tijd, reisdagen en records");
  ok(has(t, /^Materieel · \d+ treinstellen waarin je zat · vaakst \S+ \d+ \(\d+×\)$/) && has(t, /^Langste rit$/) && has(t, /Amsterdam Centraal → Wien Hbf · 1\.150 km/), "vertrekbord: materieel en gele balk met langste rit");
  ok(t.some((x) => x.t === kmTxt) && has(t, /^km dit jaar$/), "vertrekbord: km dit jaar in de kop");
  ok(!outside(t).length && await p.isHidden("#fit"), "vertrekbord post: past " + outside(t).join(" | "));
  if (process.env.SHOT) fs.writeFileSync("/tmp/ts-bord-post.png", Buffer.from((await p.evaluate(() => document.getElementById("cv").toDataURL())).split(",")[1], "base64"));
  for (const fm of ["story", "sq"]) { t = await redraw(() => p.click('#fmt [data-v="' + fm + '"]')); ok(!outside(t).length && t.filter((x) => /^[1-5]$/.test(x.t)).length >= 3, "vertrekbord " + fm + ": past, minstens 3 trajecten");
    if (process.env.SHOT) fs.writeFileSync("/tmp/ts-bord-" + fm + ".png", Buffer.from((await p.evaluate(() => document.getElementById("cv").toDataURL())).split(",")[1], "base64")); }
  await p.click('#fmt [data-v="post"]');
  /* blok uitzetten */
  t = await redraw(() => p.uncheck('#blk [data-b="long"]'));
  ok(!has(t, /^Langste rit$/), "vertrekbord: gele balk uit te zetten");
  await p.check('#blk [data-b="long"]');
  /* Frans */
  t = await redraw(() => p.click('#il [data-v="fr"]'));
  ok(has(t, /^Mon année en train 2026$/) && has(t, /^Fois$/) && has(t, /km par trajet/) && !has(t, /Keer|Reisdagen/), "vertrekbord FR: alles in het Frans");
  t = await redraw(() => p.click('#sty [data-v="dash"]'));
  ok(has(t, /^STATISTIQUES DE TRAINS$/) && has(t, /Quand vous partez/) && has(t, /^Arrivée$/) && !has(t, /Wanneer|Aankomst/), "dashboard FR: alles in het Frans");
  ok(!outside(t).length, "dashboard FR: alle tekst binnen");
  if (process.env.SHOT) fs.writeFileSync("/tmp/ts-dash-fr.png", Buffer.from((await p.evaluate(() => document.getElementById("cv").toDataURL())).split(",")[1], "base64"));
  await p.click('#il [data-v="nl"]');
  /* internationaal */
  t = await redraw(() => p.click('#sty [data-v="int"]'));
  ok(await p.isVisible("#ivar") && /van je 275 ritten gaan naar of uit het buitenland/.test(await p.textContent("#styn")), "internationaal: keuze Paspoort/Bord en aantal ritten over de grens");
  ok(has(t, /^PASPOORT · INTERNATIONAAL$/) && has(t, /^over de grens$/) && has(t, /^landen$/) && has(t, /^grensritten$/), "paspoort: kop en getallen");
  ok(["DUITSLAND", "BELGIË", "FRANKRIJK", "ZWITSERLAND", "OOSTENRIJK"].every((x) => has(t, new RegExp("^" + x + "$"))) && has(t, /^VERENIGD$/) && !has(t, /^NEDERLAND$/), "paspoort: een stempel per land, Nederland niet");
  ok(t.filter((x) => x.t === "HS · INTERNATIONAL").length === 6, "paspoort: zes stempels HS · INTERNATIONAL");
  ok(has(t, /^Verst van huis$/) && has(t, /^Wien Hbf$/) && has(t, / km hemelsbreed van Assen$/), "paspoort: verst van huis gemeten vanaf het vaakste vertrekstation");
  ok(!outside(t).length && await p.isHidden("#fit"), "paspoort post: past " + outside(t).join(" | "));
  for (const fm of ["story", "sq"]) { t = await redraw(() => p.click('#fmt [data-v="' + fm + '"]')); ok(!outside(t).length && t.filter((x) => x.t === "HS · INTERNATIONAL").length === 6, "paspoort " + fm + ": past, alle stempels"); }
  await p.click('#fmt [data-v="post"]');
  t = await redraw(() => p.click('#ivar [data-v="bord"]'));
  ok(has(t, /^International 2026$/) && has(t, /^Naar$/) && has(t, /^km internationaal$/), "International-bord: kop en kolommen");
  ok(has(t, /^Brussel-Zuid$/) && has(t, /^van Amsterdam Centraal · 210 km · ICNG$/) && has(t, /^ECD$/) && has(t, /^NS Int\.$/), "International-bord: bestemming, route, treinsoort en vervoerder");
  ok(has(t, /^6 landen · \d+ keer de grens over$/) && has(t, /^Oostenrijk$/) && has(t, /^Verenigd Koninkrijk$/), "International-bord: landen met naam");
  ok(has(t, /^Wien Hbf · 874 km hemelsbreed$/), "International-bord: gele balk verst van huis");
  ok(!outside(t).length && await p.isHidden("#fit"), "International-bord post: past " + outside(t).join(" | "));
  for (const fm of ["story", "sq"]) { t = await redraw(() => p.click('#fmt [data-v="' + fm + '"]')); ok(!outside(t).length && t.filter((x) => /^[1-5]$/.test(x.t)).length >= 3, "International-bord " + fm + ": past, minstens 3 bestemmingen"); }
  await p.click('#fmt [data-v="post"]');
  t = await redraw(() => p.click('#il [data-v="fr"]'));
  ok(has(t, /^Allemagne$/) && has(t, /^Vers$/) && has(t, /km à vol d’oiseau$/) && !has(t, /Duitsland|Naar|hemelsbreed/), "International-bord FR");
  t = await redraw(() => p.click('#ivar [data-v="pas"]'));
  ok(has(t, /^PASSEPORT · INTERNATIONAL$/) && has(t, /^CFH · INTERNATIONAL$/) && has(t, /^ALLEMAGNE$/) && !has(t, /HS · INTERNATIONAL|DUITSLAND/), "paspoort FR: CFH-stempels, Franse landnamen");
  await p.click('#il [data-v="nl"]');
  const [dli] = await Promise.all([p.waitForEvent("download"), p.click("#dl")]);
  ok(/^treinstatistieken-internationaal-2026-post\.png$/.test(dli.suggestedFilename()), "bestandsnaam internationaal (" + dli.suggestedFilename() + ")");
  await p.click('#sty [data-v="dash"]');
  /* maand en alles */
  t = await redraw(async () => { await p.click('#per [data-v="m"]'); await p.selectOption("#msel", "2026-03"); });
  ok(has(t, /^Mijn treinmaand maart 2026$/) && has(t, /Elke reisdag van de maand/) && !outside(t).length, "maand: kop en kalender van de maand");
  if (process.env.SHOT) fs.writeFileSync("/tmp/ts-dash-maand.png", Buffer.from((await p.evaluate(() => document.getElementById("cv").toDataURL())).split(",")[1], "base64"));
  /* onthouden */
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem("hs_tstats")));
  ok(st && st.st === "dash" && st.km === "csv" && st.on && st.on.long === 1, "keuzes onthouden (stijl, km, blokken), ritten niet");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#dl")]);
  ok(/^treinstatistieken-.*-post\.png$/.test(dl.suggestedFilename()), "opslaan als PNG (" + dl.suggestedFilename() + ")");
  ok(!errs.length, "geen fouten " + errs.join(" | "));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
