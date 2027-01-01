// Halbord (HS Reisinformatie, m=hb): ontwerp C: twee panelen met elk 8 treinen, via eronder, vertraging onder de tijd, groot spoorvak,
// berichten onderaan rechts; één taal; HS- en NS-stations, niet voor eigen stations. Nep-Worker met het testnet.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/halbord.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const NOON = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7)); return new Date(d.toISOString().slice(0, 10) + "T12:00:00+01:00"); })(), T0 = NOON.getTime();
  let NSN = "", STAT = { type: "operationeel", nl: "", fr: "" };
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 1600, height: 900 }, timezoneId: "Europe/Amsterdam" }); await ctx.clock.install({ time: NOON });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true }; const q = new URL(u).searchParams; if (q.has("stations")) b = { stations: [{ c: "VDM", n: "Veendam", l: "NL" }] }; else if (q.get("station")) { NSN = q.get("n"); b = { payload: { departures: Array.from({ length: +NSN }, (_, i) => { const t = new Date(T0 + (i + 1) * 3e5).toISOString(), w = i % 2; return { direction: w ? "Emmen" : "Groningen", plannedDateTime: t, actualDateTime: t, plannedTrack: w ? "16" : "3", product: { number: String(500 + i), categoryCode: w ? "ST" : "IC", shortCategoryName: w ? "Blauwnet A Stoptrein" : "NS Intercity", operatorName: w ? "Blauwnet A" : "NS" }, routeStations: w ? [] : [{ mediumName: "Meppel" }, { mediumName: "Assen" }], messages: [] }; }) } }; } else if (/hsnet/.test(u)) b = { ok: true, net: NET }; else if (/hsstatus/.test(u)) b = { ok: true, status: STAT };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  const MO = (p) => p.evaluate(() => HSHal.model()), SET = (p, o) => p.evaluate((o) => { HSHal.set(o); return HSHal.model(); }, o);
  const U = "hs_reisinformatie.html?hs=s24&n=Herentals&m=hb&l=", open = async (p, q, w) => { await p.goto(base + U + q); await p.waitForSelector("#hb canvas"); await p.waitForTimeout(w || 2000); };
  const Z = { msg: null, none: "" };
  /* 1. HS-station: 16 plekken met via */
  let p = await mk(); await open(p, "nl"); let m = await MO(p);
  ok(await p.locator("#ov").isHidden() && await p.locator("#hb").isVisible(), "alleen het halbord in beeld");
  ok(m.title === "Vertrek" && m.heads.join() === "Uur,Bestemming,Trein,Spoor" && m.name === "Herentals", "kop, kolommen en stationsnaam (" + m.name + ")");
  ok(m.rows.length === 16 && /^\d\d:\d\d$/.test(m.rows[0].tm) && /^[A-Z]/.test(m.rows[0].dest) && m.rows.filter((r) => r.tm).length > 3, "twee keer 8 treinen (" + m.rows.filter((r) => r.tm).length + " gevuld, " + m.rows[0].tm + " " + m.rows[0].dest + ")");
  ok(m.rows.some((r) => /^VIA [A-Z]/.test(r.via)), "via onder de bestemming (" + (m.rows.find((r) => r.via) || {}).via + ")");
  ok(!/[a-zé]/.test(m.rows.map((r) => r.dest + r.via).join("")), "hoofdletters zonder accenten");
  ok(/Vertrek Herentals: \d\d:\d\d/.test(await p.getAttribute("#hb canvas", "aria-label")), "voorleestekst op het bord");
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | "));
  /* 2. regels: vertraging, HST, uitval, spoorwijziging, via past altijd */
  m = await SET(p, Object.assign({ rows: [{ tm: "18:13", dest: "Rutledge Centraal", via: ["Adlersteen Centraal", "Lincolndam", "Diest"], k: "HST", tr: "4", dl: 20 }, { tm: "18:18", dest: "Den Haag Hollands Spoor", k: "IC", tr: "22A", dl: 65 }, { tm: "18:20", dest: "Stein", via: ["Diest"], k: "SPR", tr: "3", dl: 5, x: true }, { tm: "18:22", dest: "Assen", k: "IC", tr: "9", ch: true }] }, Z));
  const [a, b, c, d] = m.rows;
  ok(a.dl === "+0H20" && a.k === "HST" && a.tr === "4" && !a.red.tr, "HST met vertraging +0H20 onder de tijd");
  ok(a.via === "VIA ADLERSTEEN CENTRAAL", "via: alleen hele namen (" + a.via + ")");
  ok(b.dl === "+1H05" && b.tr === "22A" && b.dest === "DEN HAAG HS" && b.via === "", "vertraging boven het uur, spoor met letter, lange naam korter");
  ok(c.tr === "X" && c.via === "RIJDT NIET" && !c.dl && c.red.tm && c.red.dest && c.red.tr, "uitval: rood, X op het spoorvak, rijdt niet");
  ok(d.red.tr && !d.red.tm, "gewijzigd spoor rood");
  /* 3. bericht onderaan rechts, rood bij storing, pagina's */
  const longT = "Werkzaamheden tussen Stein en Fonnes: zaterdag 9 en zondag 10 januari rijden er geen treinen. Er rijden pendelbussen. Reken op een langere reistijd en plan je reis in de HS Reisplanner. Excuses voor het ongemak.";
  const hou = (o) => p.evaluate(([o]) => { window.__o = o; const s = HSHal.set; if (!window.__s) window.__s = s; HSHal.set = function () {}; window.__s(o); return HSHal.model(); }, [o]); /* de pagina zelf zet de stand om de 5 s terug */
  m = await hou({ rows: [], msg: { t: longT, red: true }, none: "Geen vertrekken" });
  ok(m.rows.length === 15 && /^WERKZAAMHEDEN TUSSEN STEIN EN/.test(m.msg[0]) && m.pages === 2 && m.msgRed, "bericht op de laatste plek, rood, " + m.pages + " pagina's");
  ok(m.rows[0].dest === "GEEN VERTREKKEN", "geen vertrekken: tekst op de eerste regel");
  const m1 = m.msg.join(); await p.clock.runFor(9200); ok((await MO(p)).msg.join() !== m1, "na 8 seconden de volgende pagina");
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 4. sluiting van het station komt als bericht */
  STAT = { type: "stationssluiting", at: "s24", ats: ["s24"], mode: "ds", t: T0 - 6e4, until: T0 + 4 * 36e5, nl: "Station Herentals is gesloten wegens werkzaamheden.", fr: "La gare de Herentals est fermée pour travaux.", pb: { s24: "s25" } };
  p = await mk(); await open(p, "nl", 2500); m = await MO(p); ok(/GESLOTEN/.test((m.msg || []).join(" ")), "stationssluiting onderaan (" + (m.msg || []).join(" ").slice(0, 60) + ")");
  STAT = { type: "operationeel", nl: "", fr: "" };
  /* 5. Frans en Duits: één taal */
  await open(p, "fr"); m = await MO(p); ok(m.title === "Départ" && m.heads.join() === "Heure,Destination,Train,Voie" && /^\d\d:\d\d$/.test(m.rows[0].tm), "Frans, tijd met dubbele punt (" + m.rows[0].tm + ")");
  await open(p, "de"); m = await SET(p, Object.assign({ rows: [{ tm: "18:20", dest: "Stein", k: "TGV", tr: "3", x: true }] }, Z)); ok(m.title === "Abfahrt" && m.heads[3] === "Gleis" && m.rows[0].via === "AUSFALL", "Duits: Abfahrt, Gleis, Ausfall");
  if (process.env.SHOT) { await open(p, "nl", 2500); await p.screenshot({ path: "/tmp/halbord.png" }); await open(p, "nl&hk=s", 2500); await p.screenshot({ path: "/tmp/halbord-klap.png" }); }
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 5b. klapbord (hk=s): veranderde vakjes klappen om, daarna staat het stil */
  p = await mk(); await open(p, "nl&hk=s"); m = await MO(p); ok(m.sk === "s" && !m.moving, "klapbord: eigen uitvoering, bij het openen klapt niets");
  const NW = Object.assign({ rows: [{ tm: "18:13", dest: "Stein", k: "IC", tr: "4", dl: 0 }] }, Z);
  ok((await SET(p, NW)).moving, "klapbord: een nieuwe stand klapt om"); await p.evaluate(() => { HSHal.set = function () {}; }); await p.clock.runFor(1500); m = await MO(p); ok(!m.moving && m.rows[0].dest === "STEIN", "klapbord: daarna staat het stil");
  ok(!p.errs.length, "klapbord: geen fouten " + p.errs.join(" | ")); await p.context().close();
  p = await mk(); await open(p, "nl", 1500); m = await SET(p, NW); ok(m.sk === "" && !m.moving, "led: geen beweging"); await p.context().close();
  /* 5c. NS-station: treinsoort, genoeg treinen voor beide panelen, stationsnaam */
  NSN = ""; p = await mk(); await p.goto(base + "hs_reisinformatie.html?s=ZL&n=Zwolle&m=hb&l=nl"); await p.waitForSelector("#hb canvas"); await p.waitForTimeout(2000); m = await MO(p);
  ok(NSN === "30" && m.rows.filter((r) => r.tm).length === 16 && m.name === "Zwolle", "NS: 30 vertrekken opgehaald, beide panelen vol");
  ok(m.rows[0].k === "IC" && m.rows[1].k === "ST" && m.rows[0].via === "VIA MEPPEL, ASSEN", "NS: soort IC/ST in plaats van NS/BLAUW, met via (" + m.rows[0].k + ", " + m.rows[1].k + ", " + m.rows[0].via + ")");
  if (process.env.SHOT) await p.screenshot({ path: "/tmp/halbord-ns.png" });
  ok(!p.errs.length, "NS: geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 5d. alleen de stationscode in de link: toch de volledige naam, op elk bord */
  for (const [md, sel] of [["ov", "#stn"], ["hb", null], ["pq&t=5", "#pq"], ["in", "#in"]]) { p = await mk(); await p.goto(base + "hs_reisinformatie.html?s=VDM&m=" + md + "&l=nl"); await p.waitForTimeout(2200);
    const t = sel ? await p.innerText(sel) : (await MO(p)).name; ok(/Veendam/i.test(t) && !/VDM/.test(t) && /^Veendam/.test(await p.title()), "alleen code VDM: Veendam op bord " + md); await p.context().close(); }
  /* 6. telefoon: past */
  p = await mk({ width: 390, height: 844 }); await p.goto(base + U + "nl"); await p.waitForSelector("#hb canvas"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "telefoon: past in de breedte"); await p.context().close();
  /* 7. keuzemenu */
  p = await mk(); await p.goto(base + "hs_reisinformatie.html"); await p.waitForTimeout(1500);
  ok(await p.locator("#fmhb").count() === 1, "keuze Halbord in het menu");
  await p.click("#fmhb"); await p.waitForTimeout(100); ok(await p.locator("#fhkw").isVisible() && await p.locator('#fhk [data-v="s"]').isVisible(), "menu: keuze Led of Klapbord bij het halbord");
  await p.click('#fm [data-v="ov"]'); await p.waitForTimeout(100); ok(await p.locator("#fhkw").isHidden(), "menu: keuze alleen bij het halbord");
  await p.click('#fk [data-v="ns"]').catch(() => {}); await p.waitForTimeout(200);
  ok(!(await p.locator("#fmhb").isDisabled()), "ook voor NS-stations");
  await p.click('#fk [data-v="own"]').catch(() => {}); await p.waitForTimeout(200);
  ok(await p.locator("#fmhb").isDisabled() || !(await p.locator('#fk [data-v="own"]').count()), "niet voor eigen stations");
  ok(!p.errs.length, "menu: geen fouten " + p.errs.join(" | ")); await p.context().close();
  await browser.close(); srv.close();
  console.log((n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
