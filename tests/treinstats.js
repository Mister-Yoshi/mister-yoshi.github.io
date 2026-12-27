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
const rows = fs.readFileSync(CSV, "utf8").split(/\r?\n/).slice(1).map((l) => l.split(";")).filter((c) => c[0] && c[0] < "2027");
const kmCsv = rows.reduce((a, c) => a + (+c[12] || 0), 0), zero = rows.filter((c) => !(+c[12] > 0)).length;
const STN = [["Assen", 52.993, 6.564], ["Groningen", 53.211, 6.565], ["Zwolle", 52.505, 6.091], ["Kampen", 52.558, 5.911], ["Amsterdam Centraal", 52.379, 4.9], ["Utrecht Centraal", 52.089, 5.11], ["Leeuwarden", 53.196, 5.792], ["Beilen", 52.857, 6.512], ["Köln Hbf", 50.943, 6.959], ["Brussel-Zuid", 50.836, 4.336]].map((s) => ({ n: s[0], la: s[1], lo: s[2] }));
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
  /* alle tekst op het canvas bijhouden, met de plek, om te controleren wat erop staat en of het past */
  await ctx.addInitScript(() => { window.__T = []; const o = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) { const w = this.measureText(t).width, al = this.textAlign; const x0 = al === "right" ? x - w : al === "center" ? x - w / 2 : x; window.__T.push({ t: String(t), x0, x1: x0 + w, y, W: this.canvas.width, H: this.canvas.height }); return o.apply(this, arguments); };
    try { localStorage.removeItem("hs_tstats"); } catch (e) {} });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
    if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true, stations: STN }) });
    return r.fulfill({ status: 200, contentType: "text/css", body: "" }); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "hs_treinstats.html"); await p.waitForTimeout(500);
  await p.setInputFiles("#file", CSV); await p.waitForTimeout(1200);
  const T = async () => { const t = await p.evaluate(() => window.__T.slice()); await p.evaluate(() => { window.__T = []; }); return t; };
  const redraw = async (fn) => { await p.evaluate(() => { window.__T = []; }); await fn(); await p.waitForTimeout(250); return T(); };
  const has = (t, re) => t.some((x) => re.test(x.t));
  const outside = (t) => t.filter((x) => x.t.trim() && (x.x0 < -1 || x.x1 > x.W + 1 || x.y > x.H + 1 || x.y < 0)).map((x) => x.t);
  ok(/246 ritten ingelezen/.test(await p.textContent("#finfo")) && /1 geplande rit/.test(await p.textContent("#finfo")), "CSV ingelezen, geplande rit overgeslagen");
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
  ok(has(t, /^Langste rit$/) && has(t, /^Vroegste vertrek$/) && has(t, /^Meeste vertraging$/) && has(t, /^Gecontroleerd$/), "dashboard: records");
  ok(!outside(t).length, "dashboard post: alle tekst binnen het plaatje " + outside(t).join(" | "));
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
  ok(has(t, /^Materieel · \d+ verschillende treinstellen$/) && has(t, /^Langste rit$/) && has(t, /Utrecht Centraal → Köln Hbf/), "vertrekbord: materieel en gele balk met langste rit");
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
