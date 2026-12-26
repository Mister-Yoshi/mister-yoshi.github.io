// Tekstbord (HS Reisinformatie, m=tb): berichten in blokletters, amber met HS-kop; pagina's wisselen; "Goede reis" zonder berichten; één taal.
// Nep-Worker met het testnet. Lokaal: npm i playwright && npx playwright install chromium && node tests/tekstbord.js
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
  let STAT = { type: "operationeel", nl: "", fr: "" };
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 1280, height: 720 }, timezoneId: "Europe/Amsterdam" }); await ctx.clock.install({ time: NOON });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true }; if (/hsnet/.test(u)) b = { ok: true, net: NET }; else if (/hsstatus/.test(u)) b = { ok: true, status: STAT };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  const txt = (p) => p.evaluate(() => { const e = document.querySelector("#tb .tbw"); return e ? e.dataset.txt + "|" + e.dataset.pages : ""; });
  /* 1. geen berichten: Goede reis */
  let p = await mk(); await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=nl"); await p.waitForSelector("#tb .tbs"); await p.waitForTimeout(1500);
  await p.evaluate(() => HSTekst.set({ msgs: [], lang: "nl", n: "Herentals" }));
  ok(/^GOEDE REIS\|1$/.test(await txt(p)), "zonder berichten: GOEDE REIS (" + (await txt(p)) + ")");
  ok(/HS · Informatie/.test(await p.textContent("#tb .tbh")) && /Herentals/.test(await p.textContent("#tb .tbh")), "HS-kop met stationsnaam");
  ok(await p.locator("#ov").isHidden() && await p.locator("#tb").isVisible(), "alleen het tekstbord in beeld");
  const amber = await p.evaluate(() => document.querySelector("#tb .tbs path").getAttribute("fill")); ok(amber === "#ffb000", "blokletters in amber");
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 2. stationssluiting: bericht in blokletters, over pagina's, zonder accenten */
  STAT = { type: "stationssluiting", at: "s24", ats: ["s24"], mode: "ds", t: T0 - 6e4, until: T0 + 4 * 36e5, nl: "Station Herentals is gesloten wegens werkzaamheden aan het station. Treinen rijden door zonder te stoppen.", fr: "La gare de Herentals est fermée pour travaux.", pb: { s24: "s25" } };
  p = await mk(); await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=nl"); await p.waitForSelector("#tb .tbs"); await p.waitForTimeout(2000);
  let t1 = await txt(p); const np = +t1.split("|")[1];
  ok(/^STATION GESLOTEN/.test(t1) && /PENDELBUS NAAR TURNHOUT/.test((await p.evaluate(() => HSTekst._pages().flat().join(" ")))) && np >= 2, "sluiting: bericht over " + np + " pagina's (" + t1.slice(0, 60) + ")");
  const cols = await p.evaluate(() => Math.max.apply(null, HSTekst._pages().flat().map((l) => l.length)));
  const rows = await p.evaluate(() => Math.max.apply(null, HSTekst._pages().map((pg) => pg.length)));
  ok(cols >= 16 && cols <= 20 && rows >= 4 && rows <= 8, "regels passen (max " + cols + " tekens, " + rows + " regels)");
  await p.clock.runFor(8100); await p.waitForTimeout(100);
  const t2 = await txt(p); ok(t2 !== t1 && /\|/.test(t2), "na 8 seconden de volgende pagina");
  ok(!/[a-zé]/.test(t1.split("|")[0]), "hoofdletters zonder accenten");
  await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=fr"); await p.waitForSelector("#tb .tbs"); await p.waitForTimeout(2000);
  const tf = await txt(p); ok(/^GARE FERMEE/.test(tf) && !/GESLOTEN/.test(tf) && /CFH · Information/.test(await p.textContent("#tb .tbh")), "Frans: alleen Frans (" + tf.slice(0, 40) + ")");
  await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=de"); await p.waitForSelector("#tb .tbs"); await p.waitForTimeout(2000);
  ok(/HE · Information/.test(await p.textContent("#tb .tbh")), "Duits: HE-kop");
  if (process.env.SHOT) { await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=nl"); await p.waitForTimeout(2000); await p.screenshot({ path: "/tmp/tekstbord.png" }); }
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 3. telefoon staand: past */
  p = await mk({ width: 390, height: 844 }); await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=nl"); await p.waitForSelector("#tb .tbs"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "telefoon: past in de breedte");
  await p.context().close();
  /* 4. keuzemenu: Tekstbord alleen voor HS-stations */
  p = await mk(); await p.goto(base + "hs_reisinformatie.html"); await p.waitForTimeout(1500);
  ok(await p.locator("#fmtb").count() === 1, "keuze Tekstbord in het menu");
  await p.click('#fk [data-v="ns"]').catch(() => {}); await p.waitForTimeout(200);
  ok(await p.locator("#fmtb").isDisabled(), "bij NS-stations niet te kiezen");
  ok(!p.errs.length, "menu: geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 5. woordafbreking */
  p = await mk(); await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=tb&l=nl"); await p.waitForSelector("#tb .tbs");
  ok(JSON.stringify(await p.evaluate(() => HSTekst._wrap("Één café — naar Adlersteen Centraal", 12))) === JSON.stringify(["EEN CAFE -", "NAAR", "ADLERSTEEN", "CENTRAAL"]), "woordafbreking en accenten weg");
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
