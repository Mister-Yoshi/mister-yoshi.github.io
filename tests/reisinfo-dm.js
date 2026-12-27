// HS Reisinformatie: dotmatrixbord (m=dm, hs-dotmatrix.js). Nep-Worker met het testnet; controleert dat het bord lampjes toont
// (vertrekken uit HS-net), dat de halte-maat kleiner is, dat een storing in de meldingsband rood komt, en dat de keuze alleen bij HS-stations kan.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/reisinfo-dm.js   (SHOTS=map voor schermafdrukken)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), SHOTS = process.env.SHOTS || "";
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const STAT = { type: "storing", at: "s25", mode: "ux", from: Date.now() - 36e5, until: 0, nl: "Storing in Turnhout.", fr: "Dérangement à Turnhout." };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  /* vaste klok voor de HS-borden: woensdag 12:00 in Amsterdam, zodat er altijd treinen rijden (om 03:00 rijdt er in het testnet niets) */
  const NOON = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7)); return new Date(d.toISOString().slice(0, 10) + "T12:00:00+01:00"); })();
  const mk = async (stat) => { const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, timezoneId: "Europe/Amsterdam" }); await ctx.clock.setFixedTime(NOON);
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u) ? { ok: true, status: stat } : /stations/.test(u) ? { ok: true, stations: [{ n: "Assen", c: "ASN", l: "NL" }] } : { ok: true }) });
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  const lit = (p, y0, y1) => p.evaluate(([a, b]) => { const c = document.querySelector("#dm canvas"); if (!c) return { amber: 0, red: 0, white: 0 }; const X = c.getContext("2d"), h = c.height, D = X.getImageData(0, Math.round(h * a), c.width, Math.round(h * (b - a))).data; let am = 0, rd = 0, wh = 0;
    for (let i = 0; i < D.length; i += 4) { if (D[i] === 255 && D[i + 1] === 189 && D[i + 2] === 31) am++; if (D[i] === 255 && D[i + 1] === 74 && D[i + 2] === 61) rd++; if (D[i] === 244 && D[i + 1] === 247 && D[i + 2] === 255) wh++; } return { amber: am, red: rd, white: wh, w: c.width, h }; }, [y0, y1]);
  let p = await mk(STAT);
  await p.goto(base + "hs_reisinformatie.html?hs=s4&n=Pullos&m=dm&l=nl"); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !document.getElementById("dm").classList.contains("hid") && !!document.querySelector("#dm canvas")), "m=dm toont het dotmatrixbord");
  let q = await lit(p, .2, .85); ok(q.amber > 600, "vertrektijden branden in amber (" + q.amber + " pixels)"); ok(q.white > 600, "bestemmingen branden wit (" + q.white + " pixels)");
  q = await lit(p, .86, 1); ok(q.red > 200, "storing staat rood in de meldingsband");
  ok(await p.evaluate(() => document.querySelector(".dm-br").textContent === "Hoggynesische Spoorwegen"), "naam van HS op de kast");
  ok(await p.evaluate(() => document.getElementById("hsbar") ? document.getElementById("hsbar").classList.contains("hid") || !document.body.classList.contains("sbar") : true), "geen gewone storingsbalk over het dotmatrixbord");
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, "dm-groot.png") }); }
  const big = q.h;
  ok(await p.evaluate(() => { const m = HSDot.model(); return m && m.rows.some((r) => /^\d+$/.test(r.nr)); }), "treinnummer gaat mee naar het bord");
  const chip = () => p.evaluate(() => { const c = document.querySelector("#dm canvas"), X = c.getContext("2d"), D = X.getImageData(0, Math.round(c.height * .2), Math.round(c.width * .13), Math.round(c.height * .6)).data; let wh = 0; for (let i = 0; i < D.length; i += 4) if (D[i] === 244 && D[i + 1] === 247 && D[i + 2] === 255) wh++; return wh; });
  const w0 = await chip(); let w1 = 0; for (let t = 0; t < 24 && w1 <= 60; t++) { await p.waitForTimeout(500); w1 = await chip(); } /* wachten tot het kadertje wisselt; de CI is soms traag */
  const vis = await p.evaluate(() => { const m = HSDot.model(); return m ? m.rows.slice(0, 4).filter((r) => r.nr && !r.x).length : 0; });
  if (!vis) ok(w0 < 50, "kadertje: nu geen trein met nummer in beeld, alleen de soort (wissel niet te testen op dit moment)");
  else ok(w0 < 50 && w1 > 60, "kadertje wisselt: eerst de soort, dan het treinnummer in wit (" + w0 + " → " + w1 + ")");
  await p.goto(base + "hs_reisinformatie.html?hs=s4&n=Pullos&m=dm&dz=2&l=de"); await p.waitForTimeout(2500);
  q = await lit(p, 0, 1); ok(q.h && q.h < big, "halte (dz=2) is kleiner dan het perronbord");
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "dm-halte-de.png") });
  await p.goto(base + "hs_reisinformatie.html?hs=s4&n=Pullos&m=dm&l=de"); await p.waitForTimeout(2500);
  const dm = await p.evaluate(() => HSDot.model());
  console.log("  DE-melding: " + (dm.msg && dm.msg.t));
  ok(dm.head === "Abfahrt" && dm.brand === "Hoggynesische Eisenbahnen" && (await p.evaluate(() => document.querySelector(".dm-br").textContent)) === "Hoggynesische Eisenbahnen", "Duits: kop 'Abfahrt' en 'Hoggynesische Eisenbahnen' op de kast");
  ok(dm.msg && dm.msg.t && !/\b(Treinen|treinen|rijden|keert|keren|Vervangende|bussen|tussen|Storing)\b/.test(dm.msg.t), "Duits: meldingsband zonder Nederlandse woorden");
  ok(dm.rows.every((r) => !/^(HST)$/.test(r.k)), "Duits: TGV in plaats van HST");
  ok(!p.errs.length, "geen JavaScript-fouten" + (p.errs.length ? " (" + p.errs.join(" | ").slice(0, 300) + ")" : ""));
  // keuzescherm: bij HS- en NS-stations, niet bij een eigen station
  p = await mk(null); await p.goto(base + "hs_reisinformatie.html?pick=1"); await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.querySelector('#fk [data-v="ns"]'); b && b.click(); });
  ok(await p.evaluate(() => !document.getElementById("fmdm").disabled), "NS-station: dotmatrixbord te kiezen");
  await p.evaluate(() => { const b = document.querySelector('#fk [data-v="own"]'); b && b.click(); });
  ok(await p.evaluate(() => !document.querySelector('#fk [data-v="own"]') || document.getElementById("fmdm").disabled), "eigen station: dotmatrixbord niet te kiezen");
  await p.evaluate(() => { document.querySelector('#fk [data-v="hs"]').click(); });
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => !document.getElementById("fmdm").disabled), "HS-station: dotmatrixbord te kiezen");
  await p.click("#fmdm"); ok(await p.evaluate(() => !document.getElementById("fdzw").classList.contains("hid")), "maatkeuze (perron/halte) verschijnt");
  const linkUrl = async () => { await p.evaluate(() => { window.__u = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: (v) => { window.__u = v; return Promise.resolve(); } }, configurable: true }); window.prompt = (m, v) => { window.__u = v; }; });
    await p.click("#flink"); await p.waitForTimeout(200); return new URL(await p.evaluate(() => window.__u), "http://x/").searchParams; };
  await p.evaluate(() => { document.getElementById("fh").value = "s4"; }); await p.click('#fdz [data-v="2"]');
  let lq = await linkUrl(); ok(lq.get("hs") === "s4" && lq.get("m") === "dm" && lq.get("dz") === "2", "HS-station: 2 regels (halte) gaat mee naar het bord");
  await p.evaluate(() => document.querySelector('#fk [data-v="ns"]').click()); await p.fill("#fs", "Assen"); await p.evaluate(() => document.querySelector('#fm [data-v="dm"]').click()); await p.click('#fdz [data-v="2"]');
  lq = await linkUrl(); ok(lq.get("s") === "ASN" && lq.get("m") === "dm" && lq.get("dz") === "2", "NS-station: 2 regels (halte) gaat ook mee naar het bord (" + lq.toString() + ")");
  ok(await p.evaluate(() => !document.getElementById("ftx") && !document.getElementById("ftxf") && ![...document.querySelectorAll("#setup textarea")].length), "geen veld meer om zelf tekst in te voeren");
  await p.evaluate(() => { document.querySelector('#fk [data-v="hs"]').click(); });
  // startscherm: één taal tegelijk, live voorbeeld, lijst met HS-stations
  await p.click('#ul [data-u="de"]'); ok(await p.evaluate(() => document.querySelector('[data-t="s2"]').textContent === "Art der Anzeige" && !/Soort|Type/.test(document.querySelector("#setup").innerText.slice(0, 400))), "startscherm in het Duits, zonder NL of FR erdoor");
  await p.click('#ul [data-u="nl"]');
  ok(await p.evaluate(() => document.querySelectorAll("#fhl [data-h]").length > 10), "HS-stations als lijst");
  await p.fill("#fhq", "Pullos"); await p.click('#fhl [data-h="s4"]'); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => { const f = document.querySelector("#pvb iframe"); return !!f && /pv=1/.test(f.src) && /hs=s4/.test(f.src) && /m=dm/.test(f.src); }), "live voorbeeld van het gekozen bord");
  ok(!p.errs.length, "keuzescherm zonder fouten" + (p.errs.length ? " (" + p.errs.join(" | ").slice(0, 300) + ")" : ""));
  // NS-station: echte NS-vertrektijden (hier nep-Worker), NS-logo en naam op de kast, geen HS-meldingen
  { const t0 = Date.now(), iso = (m) => new Date(t0 + m * 6e4).toISOString().replace(/\.\d+Z$/, "+0000");
    const NSD = { payload: { departures: [
      { direction: "Groningen", plannedDateTime: iso(9), actualDateTime: iso(9), plannedTrack: "2", product: { categoryCode: "IC", number: "537", lineNumber: "IC5", shortCategoryName: "NS Intercity" }, routeStations: [{ mediumName: "Haren" }], cancelled: false },
      { direction: "Zwolle", plannedDateTime: iso(15), actualDateTime: iso(18), plannedTrack: "1", product: { categoryCode: "IC", number: "538", shortCategoryName: "NS Intercity" }, routeStations: [{ mediumName: "Beilen" }, { mediumName: "Hoogeveen" }], cancelled: false } ] } };
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u) ? { ok: true, status: STAT } : /stations/.test(u) ? { ok: true, stations: [{ n: "Assen", c: "ASN", l: "NL" }] } : /disruptions/.test(u) ? [] : NSD) });
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const q2 = await ctx.newPage(), e2 = []; q2.on("pageerror", (e) => e2.push(e.message)); await q2.goto(base + "hs_reisinformatie.html?s=ASN&n=Assen&m=dm&l=nl"); await q2.waitForTimeout(3000);
    const M = await q2.evaluate(() => { const m = HSDot.model(); return { st: m.st, logo: m.logo, brand: m.brand, n: m.rows.length, k: m.rows.map((r) => r.k + "/" + r.nr).join(","), msg: m.msg && m.msg.t, red: m.msg && m.msg.red,
      img: !document.querySelector("#dm img.dm-ns").hidden, svg: getComputedStyle(document.querySelector("#dm svg.dm-lg")).display, br: document.querySelector(".dm-br").textContent }; });
    ok(M.st === "Assen" && M.n === 2 && M.k === "IC5/537,IC/538", "NS-station: lijnnummer uit de NS-gegevens (zonder lijnnummer alleen de soort) op het dotmatrixbord (" + M.k + ")");
    ok(M.logo === "ns" && M.img && M.svg === "none" && M.br === "Nederlandse Spoorwegen", "NS-station: NS-logo en 'Nederlandse Spoorwegen' op de kast");
    ok(!M.red && /december|januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november/.test(M.msg || ""), "NS-station: alleen de datum onderaan, geen HS-storing");
    ok(!e2.length, "NS-dotmatrixbord zonder fouten" + (e2.length ? ": " + e2.join(" | ") : ""));
    if (SHOTS) await q2.screenshot({ path: path.join(SHOTS, "dm-ns.png") });
    // robuust: rare gegevens, null, verborgen bord en verouderde NS-data
    const RB = await q2.evaluate(async () => { const lit = () => { const c = document.querySelector("#dm canvas"), x = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < x.length; i += 4 * 7) if (x[i] > 150) n++; return n; };
      const r = {};
      try { HSDot.set(null); HSDot.set({ rows: [null, 5, { dest: null, min: NaN, dl: "x", tr: 7, nr: 12345678 }, { dest: "A".repeat(500), min: -4 }], msg: { t: null }, snow: 99, size: 4 }); r.junk = true; } catch (e) { r.junk = String(e); }
      const m = HSDot.model(); r.rows = m.rows.length; r.dest = m.rows[0].dest; r.min = m.rows[0].min; r.snow = m.snow; r.lit = lit();
      const d = document.getElementById("dm"); d.style.display = "none"; HSDot.set({ st: "X", rows: [] }); d.style.display = ""; await new Promise((z) => setTimeout(z, 400)); r.after = lit();
      const dn = Date.now; Date.now = () => dn() + 6 * 6e4; await new Promise((z) => setTimeout(z, 5600)); Date.now = dn; r.old = HSDot.model().rows.length + "|" + HSDot.model().none; return r; });
    ok(RB.junk === true && RB.rows === 2 && RB.dest === "—" && RB.min === 0 && RB.snow === 3 && RB.lit > 50, "robuust: rare gegevens geven geen fout en het bord tekent (" + JSON.stringify(RB).slice(0, 160) + ")");
    ok(RB.after > 20, "robuust: bord tekent weer na verborgen zijn");
    ok(RB.old === "0|Geen live data", "NS-station: na 5 minuten zonder update geen oude tijden maar 'Geen live data' (" + RB.old + ")");
    ok(!e2.length, "robuust zonder paginafouten" + (e2.length ? ": " + e2.join(" | ") : ""));
    await ctx.close(); }
  // eigen stations bestaan niet meer: geen knop, oude link geeft het keuzescherm met uitleg
  p = await mk(null); await p.goto(base + "hs_reisinformatie.html?own=o123&m=ov&l=nl"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => !document.querySelector('#fk [data-v="own"]') && !document.getElementById("oww") && !document.getElementById("ed") && !document.getElementById("setup").classList.contains("hid")), "eigen station: geen knop en editor meer, oude link opent het keuzescherm");
  ok(/Eigen stations bestaan niet meer/.test(await p.textContent("#fown")) && !p.errs.length, "eigen station: uitleg bij een oude link, zonder fouten" + (p.errs.length ? " (" + p.errs.join(" | ") + ")" : ""));
  // eigen tekst in de link wordt genegeerd (informatiebord en tekstbord)
  p = await mk(null); await p.goto(base + "hs_reisinformatie.html?hs=s4&n=Pullos&m=in&tx=Zelf%20getypt%20bericht&txf=Message%20tap%C3%A9&l=nl"); await p.waitForTimeout(2500);
  ok(!/Zelf getypt bericht|Message tapé/.test(await p.evaluate(() => document.body.innerText)), "informatiebord: tekst uit de link (tx/txf) komt er niet op");
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
