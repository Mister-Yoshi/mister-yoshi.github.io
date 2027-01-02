// Rooktest van de startpagina (index.html) in een echte browser, met nepdata.
// Draait in GitHub Actions bij elke push van index.html (zie .github/workflows/start.yml).
// Lokaal: npm i playwright && npx playwright install chromium && node tests/start-smoke.js
// (of CHROME=/pad/naar/chrome node tests/start-smoke.js)
//
// Geen enkel verzoek gaat naar buiten: Worker, weer, OVapi-bestanden enz. worden hier nagebootst.

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const FIX = path.join(__dirname, "fixtures");
const NET = JSON.parse(fs.readFileSync(path.join(FIX, "net.json"), "utf8"));
const OV3C = fs.readFileSync(path.join(FIX, "ovbtm-3c.json"), "utf8");
const OVIX = fs.readFileSync(path.join(FIX, "ovbtm-haltes.json"), "utf8");

// ---------- nepdata ----------
const now = Date.now();
const iso = (m) => new Date(now + m * 6e4).toISOString();
// OVapi geeft Nederlandse tijd zonder tijdzone; de testcomputer van GitHub draait op UTC
const loc = (m) => new Date(now + m * 6e4).toLocaleString("sv-SE", { timeZone: "Europe/Amsterdam" }).replace(" ", "T").slice(0, 16) + ":00";
const DEP = { payload: { departures: [
  { direction: "Groningen", plannedDateTime: iso(6), actualDateTime: iso(6), plannedTrack: "2", product: { categoryCode: "IC", number: "750" }, messages: [] },
  { direction: "Den Haag Centraal", plannedDateTime: iso(13), actualDateTime: iso(16), plannedTrack: "1", product: { categoryCode: "IC", number: "752" }, messages: [] },
  { direction: "Zwolle", plannedDateTime: iso(21), actualDateTime: iso(21), plannedTrack: "1", actualTrack: "3", product: { categoryCode: "SPR", number: "8152" }, messages: [] },
], meta: { numberOfDisruptions: 0 } } };
const STN = { stations: [{ c: "ASN", n: "Assen", l: "NL", s: "", u: "1", la: 52.99, lo: 6.56 }, { c: "GN", n: "Groningen", l: "NL", s: "", u: "2", la: 53.21, lo: 6.56 }] };
const TRIPS = { trips: [{ pd: 34, ad: 34, tf: 0, st: "NORMAL", legs: [{ o: { n: "Assen", pt: iso(9), at: iso(9), ptr: "2" }, d: { n: "Groningen", pt: iso(43) }, p: { c: "IC", nr: "750" }, x: false, walk: false, m: "" }] }] };
const P = (jn, l, d, ta, ea, s) => ({ jn, l, lpn: "g" + l, dir: 1, d, ta, ea, td: ta, ed: ea, s, n: 1, op: "QBUZZ" });
const OVS = {
  "15002851": { n: "Assen, Busstation Marsdijk (Perron A)", la: 53.0177, lo: 6.57244, p: [P(97, "309", "Groningen", loc(-2), loc(1), "DRIVING"), P(99, "309", "Groningen", loc(19), loc(19), "PLANNED")] },
  "15002853": { n: "Assen, Busstation Marsdijk (Perron C)", la: 53.0176, lo: 6.5726, p: [P(55, "5", "Assen Station", loc(2), loc(2), "DRIVING")] },
  "15001310": { n: "Assen, Noorderstaete", la: 53.012, lo: 6.569, p: [P(97, "309", "Groningen", loc(-5), loc(-2), "PASSED")] },
  "12063010": { n: "Assen, Peelerpark", la: 53.03, lo: 6.58, p: [P(97, "309", "Groningen", loc(9), loc(12), "DRIVING")] },
};
const t0 = Math.floor(now / 36e5) * 3600;
const WX = { hourly: { time: Array.from({ length: 48 }, (_, i) => t0 + i * 3600), temperature_2m: Array(48).fill(6.2), apparent_temperature: Array(48).fill(3.1), precipitation: Array(48).fill(0.4), weathercode: Array(48).fill(53), windspeed_10m: Array(48).fill(22) } };

let HSSTAT = { type: "operationeel" };
const ABP = { nr: "HS-AB-0001", naam: "Test P.", prod: ["pers", "vrij"], kl: 1, van: "2026-01-01", tot: "2099-12-31", in: false, gekoppeld: true };
function worker(u) {
  const q = new URL(u).searchParams;
  if (q.has("hsnet")) return { ok: true, net: NET };
  if (q.has("hsstatus")) return { ok: true, status: HSSTAT, act: [], plan: [], log: [], oud: [] };
  if (q.has("hsabs")) return { ok: true, pass: ABP };
  if (q.has("ovupd")) return { ok: true, run: { s: "completed", c: "success", t: iso(-300), ev: "schedule" }, meta: { v: "2026-12-09", t: iso(-300), n: 3796, k: 64 }, last: 0, next: 0, left: 4, token: true };
  if (q.has("ov")) { const cs = q.get("ov").split(","); const st = {}; cs.forEach((c) => { if (OVS[c]) st[c] = OVS[c]; }); return { ok: true, st }; }
  if (q.has("stations")) return STN;
  if (q.has("from")) return TRIPS;
  if (q.has("bushalte")) return { stops: [] };
  if (q.has("bus")) return { deps: [] };
  if (q.has("disruptions")) return { disruptions: [] };
  if (q.has("border")) return { t: Date.now(), stations: [{ n: "Venlo", c: "VL", dep: [{ t: iso(20), at: iso(20), to: "Hamm (Westf.)", l: "D", tr: "1a", cat: "S", nr: "20075", ln: "RE13", cl: "Sneltrein", op: "DB" }], arr: [] }] };
  return DEP;
}

// ---------- kleine testrunner ----------
const results = [];
async function check(name, fn) {
  try { await fn(); results.push([true, name]); console.log("✓", name); }
  catch (e) { const m = String(e && e.message || e).split("\n")[0]; results.push([false, name, m]); console.log("✗", name, "—", m); if (process.env.GITHUB_ACTIONS) console.log("::error title=" + name.replace(/[:,]/g, " ") + "::" + m.replace(/[\r\n%]/g, " ")); }
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };

// ---------- statische server ----------
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const BASE = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : { args: ["--no-sandbox"] });

  async function page(opts = {}) {
    // service workers uit: anders lopen verzoeken buiten de nepdata om
    const ctx = await browser.newContext({ viewport: opts.vp || { width: 1400, height: 1100 }, serviceWorkers: "block", locale: "nl-NL", timezoneId: "Europe/Amsterdam" });
    await ctx.grantPermissions(["notifications"], { origin: BASE });
    const pg = await ctx.newPage();
    pg.setDefaultTimeout(8000);
    const errs = [];
    pg.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 200)));
    await pg.route("**/*", (r) => {
      const u = r.request().url();
      const js = (o) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o), headers: { "access-control-allow-origin": "*" } });
      if (u.includes("workers.dev") && u.includes("unlock=1")) { const pd = r.request().postData() || ""; let ok1 = pd === "1234", pj = {}; try { pj = JSON.parse(pd); ok1 = ok1 || pj.code === "1234"; } catch (e) {}
        if (pj.pid) { const okp = pj.pid === "HS-7" && pj.pin === "246810"; return r.fulfill({ status: okp ? 200 : 401, contentType: "application/json", body: JSON.stringify(okp ? { ok: true, token: "P", role: "pers", pid: "HS-7", nm: "Test Persoon" } : { ok: false, left: 3 }), headers: { "access-control-allow-origin": "*" } }); }
        return r.fulfill({ status: ok1 ? 200 : 401, contentType: "application/json", body: JSON.stringify(ok1 ? { ok: true, token: "T", role: "adm", pid: "" } : { ok: false, left: 3 }), headers: { "access-control-allow-origin": "*" } }); }
      if (u.includes("workers.dev") && u.includes("check=")) { let t = new URL(u).searchParams.get("check"); try { t = JSON.parse(r.request().postData() || "{}").token || t; } catch (e) {} return js(t === "P" ? { ok: true, role: "pers", pid: "HS-7", nm: "Test Persoon" } : { ok: t === "T", role: "adm", pid: "" }); }
      if (u.includes("workers.dev")) return js(worker(u));
      if (u.includes("open-meteo")) return js(WX);
      if (u.includes("nominatim")) return js({ address: { city: "Assen" } });
      if (u.includes("/data/ovbtm/3c.json")) return r.fulfill({ status: 200, contentType: "application/json", body: OV3C });
      if (u.includes("/data/ovbtm/haltes.json")) return r.fulfill({ status: 200, contentType: "application/json", body: OVIX });
      if (u.includes("/data/ovbtm/")) return r.fulfill({ status: 404, body: "" });
      if (u.startsWith(BASE)) return r.continue();
      return r.abort();
    });
    await pg.addInitScript((s) => { if (!sessionStorage.t) { sessionStorage.t = 1; localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); } }, opts.ls || {});
    await pg.goto(BASE + "/" + (opts.page || "index.html") + (opts.hash || "#home"));
    await pg.waitForTimeout(opts.wait || 2500);
    return { pg, errs, ctx };
  }

  // 1. Start
  {
    const { pg, errs, ctx } = await page({ ls: { hs_mtr: JSON.stringify([{ a: "ASN", an: "Assen", b: "GN", bn: "Groningen" }]) } });
    await check("Start laadt zonder JavaScript-fouten", async () => ok(!errs.length, errs.join(" | ")));
    await check("Grensstations: Venlo met de RE13 bij Regionaal", async () => { await pg.evaluate(() => { location.hash = "#grens"; go("grens"); }); await pg.waitForSelector("#bdl .bdg.reg .bds"); const t = await pg.$eval("#bdl .bdg.reg", (e) => e.textContent);
      ok(/Venlo/.test(t) && /RE13 Sneltrein 20075/.test(t) && /Hamm/.test(t), t.slice(0, 200)); if (process.env.SHOT) await (await pg.$("#p-grens")).screenshot({ path: process.env.SHOT }); await pg.evaluate(() => go("home")); });
    await check("Start: vertrek uit Assen toont 3 treinen", async () => ok((await pg.$$("#sdep .sdr")).length === 3, "aantal rijen: " + (await pg.$$("#sdep .sdr")).length));
    await check("Start: HS-net vandaag en volgende HS-trein gevuld", async () => {
      const a = await pg.textContent("#shs"), b = await pg.textContent("#shn");
      ok(/ritten|trajets/.test(a), "HS-net vandaag: " + a.slice(0, 60)); ok(!/Laden|niet geladen/.test(b), "volgende HS-trein: " + b.slice(0, 60));
    });
    await check("Start: Mijn trajecten met weer bij aankomst", async () => {
      await pg.waitForSelector(".mtw .wxb", { timeout: 4000 });
      ok(/Groningen/.test(await pg.textContent(".mtw")), "geen weer voor Groningen");
    });
    await check("Start: treintje telt af", async () => ok(/vertrekt over|vertrekt nu/.test(await pg.textContent(".rail .rlb")), await pg.textContent(".rail .rlb")));
    await check("Taalwissel naar FR zonder fouten en kaarten in het Frans", async () => {
      await Promise.all([pg.waitForNavigation(), pg.locator(".hslsel:visible").first().click().then(()=>pg.locator('.hslm:visible button[data-v="fr"]').click())]); /* keuzelijst: altijd één taal, laadt de pagina opnieuw */
      await pg.waitForSelector("#mtr .mtw", { timeout: 6000 }).catch(() => {}); await pg.waitForTimeout(1500);
      const t = await pg.textContent("#mtr");
      ok(!errs.length, errs.join(" | ")); ok(/Circule normalement|dans \d+ min/.test(t), "Mijn trajecten niet in het Frans: " + t.slice(0, 80));
    });
    await check("Taalwissel naar Deutsch: startpagina in het Duits", async () => {
      await Promise.all([pg.waitForNavigation(), pg.locator(".hslsel:visible").first().click().then(()=>pg.locator('.hslm:visible button[data-v="de"]').click())]); await pg.waitForTimeout(2500);
      const t = await pg.textContent("body"); ok(await pg.evaluate(() => document.documentElement.lang) === "de", "lang niet de");
      ok(/Abfahrt/.test(t) && /Fahrkarten/.test(t) && !/Alle vertrektijden/.test(t), "startpagina niet in het Duits");
      ok(!errs.length, errs.join(" | "));
    });
    await ctx.close();
  }

  // 2. Alle tabbladen openen
  {
    const { pg, errs, ctx } = await page();
    const tabs = await pg.evaluate(() => TABS.map((t) => t[0]).filter((t) => t !== "diensten")); // Diensten is een eigen pagina (hs_diensten.html)
    await check("Alle " + tabs.length + " tabbladen openen zonder fouten", async () => {
      const bad = [];
      for (const t of tabs) { await pg.evaluate((id) => go(id), t); await pg.waitForTimeout(350); const on = await pg.evaluate((id) => { const e = document.getElementById("p-" + id); return !!e && e.classList.contains("on"); }, t); if (!on) bad.push(t); }
      ok(!bad.length, "niet geopend: " + bad.join(", ")); ok(!errs.length, errs.join(" | "));
    });
    await check("Kaartjes: wisselen tussen Nationaal en Internationaal (ook via #intl)", async () => {
      await pg.evaluate(() => go("kaartjes")); await pg.click('#ktab button[data-k="nat"]');
      ok(await pg.isVisible("#g-kaartjes"), "Nationaal niet zichtbaar"); ok(!(await pg.isVisible("#g-intl")), "Internationaal staat ook open");
      ok(/DB/.test(await pg.textContent("#g-kaartjes")) && /SNCF/.test(await pg.textContent("#g-kaartjes")), "DB of SNCF ontbreekt bij Nationaal");
      await pg.click('#ktab button[data-k="intl"]'); ok(await pg.isVisible("#g-intl"), "Internationaal niet zichtbaar"); ok(/Eurostar/.test(await pg.textContent("#g-intl")), "Eurostar ontbreekt");
      await pg.evaluate(() => { go("home"); go("intl"); });
      ok(await pg.evaluate(() => document.getElementById("p-kaartjes").classList.contains("on") && !document.getElementById("g-intl").hidden), "#intl opent niet Kaartjes → Internationaal");
      ok(!(await pg.$('#nv button[data-t="intl"]')), "knop Internationaal staat nog in de zijbalk");
    });
    await ctx.close();
  }

  // 3. Vertrek: trein en bus (OVapi)
  {
    const { pg, errs, ctx } = await page({ hash: "#vertrek", ls: { hs_bus: JSON.stringify([{ id: "x", n: "Busstation Marsdijk", a: "Assen" }, { id: "y", n: "Assen, Noorderstaete", a: "Assen" }]) } });
    await check("Vertrek: treinbord toont Groningen", async () => ok(/Groningen/.test(await pg.textContent("#bd")), "geen Groningen op het bord"));
    await check("Vertrek: busborden via OVapi (beide haltes omgezet)", async () => {
      await pg.evaluate(() => { const b = document.querySelector("#vt-bus"); if (b) b.click(); });
      await pg.waitForTimeout(2000);
      const a = await pg.textContent("#bb0"), b = await pg.textContent("#bb1");
      ok(/OVapi/.test(a), "Marsdijk niet via OVapi"); ok(/OVapi/.test(b), "Noorderstaete niet via OVapi"); ok(/309/.test(a), "lijn 309 ontbreekt bij Marsdijk");
    });
    await check("Vertrek: ritdetails van een OVapi-rit", async () => {
      await pg.locator("#bb0 tr.rw", { hasText: "309" }).first().click(); await pg.waitForTimeout(1200);
      ok(/Peelerpark/.test(await pg.textContent("#jd")), "Peelerpark niet in de haltelijst");
      await pg.keyboard.press("Escape");
    });
    await check("Vertrek: geen JavaScript-fouten", async () => ok(!errs.length, errs.join(" | ")));
    await ctx.close();
  }

  // 4. Busrit via OVapi
  {
    const { pg, errs, ctx } = await page({ ls: { hs_bus: JSON.stringify([{ ov: "15002851,15002853", n: "Busstation Marsdijk", a: "Assen", la: 53.0177, lo: 6.57244 }]) } });
    await check("Busrit: halte → bus → uitstaphalte, live via OVapi", async () => {
      await pg.click("#brgo"); await pg.waitForTimeout(300);
      await pg.click("[data-bq='0']"); await pg.waitForTimeout(1200);
      await pg.locator("[data-bd]", { hasText: "309" }).first().click(); await pg.waitForTimeout(1500);
      await pg.click("[data-bs] >> nth=0"); await pg.waitForTimeout(1200);
      const t = await pg.textContent("#brd");
      ok(/Live via OVapi/.test(t), "niet via OVapi: " + t.slice(0, 120)); ok(/Peelerpark/.test(t), "uitstaphalte ontbreekt");
      ok(!/NaN/.test(t), "NaN op het scherm");
    });
    await check("Busrit: geen JavaScript-fouten", async () => ok(!errs.length, errs.join(" | ")));
    await ctx.close();
  }

  // 5. Instellingen
  {
    const { pg, errs, ctx } = await page({ hash: "#instellingen" });
    await check("Instellingen: schakelaar wordt bewaard", async () => {
      await pg.click("label.setr:has([data-set='ub'])"); await pg.waitForTimeout(400);
      ok(JSON.parse(await pg.evaluate(() => localStorage.getItem("hs_set"))).ub === 1, "ub niet aan");
    });
    await check("Instellingen: treintje uitzetten verbergt het", async () => {
      await pg.click("label.setr:has([data-set='rail'])"); await pg.waitForTimeout(300);
      ok(await pg.evaluate(() => getComputedStyle(document.querySelector(".rail")).display === "none"), "treintje nog zichtbaar");
      ok(!errs.length, errs.join(" | "));
    });
    await ctx.close();
  }

  // 5b. HS-Diensten (eigen pagina): inloggen, tegels, en de knop Diensten op de startpagina
  {
    const { pg, errs, ctx } = await page({ page: "hs_diensten.html", hash: "" });
    await check("Diensten: inlogscherm zichtbaar, dashboard verborgen", async () => ok(await pg.isVisible("#lk") && !(await pg.isVisible("#dash")), "inlogscherm niet zichtbaar"));
    await check("Diensten: verkeerde pincode geeft een melding", async () => {
      await pg.fill("#lkn", "HS-7"); await pg.press("#lkn", "Enter"); await pg.fill("#lkc", "111111"); await pg.waitForTimeout(900);
      ok(/Nummer of pincode klopt niet/.test(await pg.textContent("#lke")), "geen foutmelding: " + (await pg.textContent("#lke")));
    });
    await check("Diensten: foute code geeft een melding", async () => {
      await pg.click("#lkm"); await pg.focus("#lkc"); await pg.keyboard.type("99"); await pg.keyboard.press("Enter"); await pg.waitForTimeout(800);
      ok(/Onjuiste code/.test(await pg.textContent("#lke")), "geen foutmelding: " + (await pg.textContent("#lke")));
    });
    await check("Diensten: goede code → animatie → tegels", async () => {
      await pg.focus("#lkc"); await pg.keyboard.type("1234"); await pg.keyboard.press("Enter"); await pg.waitForTimeout(2600);
      ok(await pg.isVisible("#dash"), "dashboard niet zichtbaar"); ok((await pg.$$("#g-diensten .t2, #g-diensten .tile")).length >= 10, "te weinig tegels");
      ok(!errs.length, errs.join(" | "));
    });
    await check("Diensten: tegel HS Storingen opent het storingsbeheer op deze pagina", async () => {
      await pg.click("#tb-td"); await pg.click('#g-diensten a[data-act="sb"]'); await pg.waitForTimeout(1500);
      ok(await pg.evaluate(() => document.getElementById("sb") && document.getElementById("sb").open), "storingsbeheer niet open");
      ok((await pg.$$("#sbt button")).length === 5, "aantal soorten (niets live, dus zonder Alles normaal): " + (await pg.$$("#sbt button")).length);
      ok(/hs_diensten\.html/.test(pg.url()), "pagina verlaten: " + pg.url());
    });
    await check("Storingsbeheer: storing tussen twee stations maakt de tekst en telt ritten", async () => {
      await pg.click("#sbt button[data-k=storing]"); await pg.click("#sbnx"); await pg.waitForTimeout(300);
      const ins = await pg.$$(".sbpair .sbin"); ok(ins.length === 2, "geen stationsvelden");
      const nm = await pg.evaluate(() => { const s = HS.net.get().st; return [s[0].n, s[1].n]; });
      await ins[0].fill(nm[0]); await ins[0].press("Enter"); await ins[1].fill(nm[1]); await ins[1].press("Enter"); await pg.waitForTimeout(400);
      const t = await pg.inputValue("#sbmn"); ok(t.indexOf(nm[0]) >= 0 && t.indexOf(nm[1]) >= 0, "tekst zonder stations: " + t);
      ok((await pg.inputValue("#sbmf")).length > 10, "geen Franse tekst");
    });
    await check("Storingsbeheer: Informatie toont alleen bericht en eindtijd, leeg bericht wordt geweigerd", async () => {
      await pg.click("#sbst [data-s=\"0\"]"); await pg.click("#sbt button[data-k=informatie]"); await pg.click("#sbnx"); await pg.waitForTimeout(300);
      const t = await pg.textContent("#sbw");
      ok(/Wat moeten reizigers weten/.test(t) && await pg.isDisabled("#sbst [data-s=\"1\"]"), "verkeerde inhoud: " + t.slice(0, 120));
      await pg.click("#sbnx"); await pg.click("#sbok"); await pg.waitForTimeout(200);
      ok(/Schrijf eerst/.test(await pg.textContent("#sbe")), "leeg bericht niet geweigerd");
      ok(!errs.length, errs.join(" | "));
    });
    await ctx.close();
    const h = await page();
    await check("Start: knop Diensten opent hs_diensten.html", async () => {
      await h.pg.click('#nv button[data-t="diensten"]'); await h.pg.waitForTimeout(1200);
      ok(/hs_diensten\.html/.test(h.pg.url()), "geen hs_diensten.html maar " + h.pg.url());
    });
    await h.ctx.close();
  }
  {
    const { pg, errs, ctx } = await page({ page: "hs_diensten.html", hash: "" });
    await check("Diensten: inloggen met personeelsnummer + pincode → personeel ziet geen beheer", async () => {
      await pg.fill("#lkn", "HS-7"); await pg.press("#lkn", "Enter"); await pg.fill("#lkc", "246810"); await pg.waitForTimeout(2600);
      ok(await pg.isVisible("#dash"), "dashboard niet zichtbaar");
      ok(await pg.evaluate(() => document.body.classList.contains("pers")), "body.pers ontbreekt");
      ok(!(await pg.isVisible('#g-diensten [data-act="ps"]')), "HS-personeel-tegel zichtbaar voor personeel");
      ok(!errs.length, errs.join(" | "));
    });
    await ctx.close();
  }

  // 5c. Storingen-tab met een actieve storing op twee stations
  {
    HSSTAT = { type: "storing", nl: "Storing in A en B", fr: "Perturbation à A et B", at: NET.st[0].id, ats: [NET.st[0].id, NET.st[1].id], dis: [], ln: [], hsl: [], t: Date.now() };
    const { pg, errs, ctx } = await page({ hash: "#storingen" });
    await check("Storingen-tab: actieve storing op meerdere stations zonder fouten", async () => {
      ok(await pg.isVisible("#p-storingen"), "tab niet zichtbaar"); ok(!errs.length, errs.join(" | "));
    });
    await ctx.close(); HSSTAT = { type: "operationeel" };
  }

  // 5d. Abonnementspagina: zonder koppeling een uitleg, met koppeling een wisselende Aztec-code
  {
    const { pg, errs, ctx } = await page({ page: "hs_abonnement.html", hash: "", vp: { width: 390, height: 844 } });
    await check("Mijn HS: zonder koppeling opent Reisinfo, tab Abonnement geeft uitleg", async () => {
      ok(await pg.isVisible(".tabs [data-t=ri][aria-selected=true]"), "niet op Reisinfo");
      await pg.click(".tabs [data-t=abo]"); ok(/Nog geen abonnement/.test(await pg.textContent("#main")), "geen uitleg"); ok(!errs.length, errs.join(" | ")); });
    await ctx.close();
    const sec = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const o = await page({ page: "hs_abonnement.html", hash: "", vp: { width: 390, height: 844 }, ls: { hs_abo1: JSON.stringify({ nr: ABP.nr, sec, pass: ABP, t: Date.now() }) } });
    await check("Mijn HS: oude opslag overgezet, pas met naam en een Aztec-code die bij de stap van 30 s hoort", async () => {
      ok((await o.pg.textContent(".pass")).includes("Test P."), "naam ontbreekt");
      const c = await o.pg.evaluate(() => document.getElementById("cv").dataset.code || "");
      ok(/^HSAB1\.HS-AB-0001\.\d+\.[A-Za-z0-9_-]{16}$/.test(c), "code: " + c);
      ok(Math.abs(+c.split(".")[2] - Math.floor(Date.now() / 30000)) <= 1, "verkeerde stap");
      ok(!o.errs.length, o.errs.join(" | "));
    });
    await o.ctx.close();
  }

  // 5e. HS-app op de telefoon: kop, onderbalk, Meer en de personeelskant met inlog
  {
    const { pg, errs, ctx } = await page({ vp: { width: 390, height: 844 }, ls: { hsdienst: JSON.stringify({ S: { on: true, t: Date.now() - 36e5, s0: "Assen", log: [], p: 0, pt: 0 }, lang: "nl" }) } });
    await check("App (390 px): eigen kop met Reizen/Personeel en vijf knoppen onderaan", async () => {
      ok(await pg.isVisible("#aph"), "geen app-kop"); ok(!(await pg.isVisible(".side")), "oude zijbalk nog zichtbaar");
      ok((await pg.$$(".apn button")).length === 5, "aantal knoppen onderaan");
      await pg.click(".apn [data-ap=meer]"); ok(await pg.isVisible("#apm .apmg button"), "Meer opent niet"); await pg.click("#apmb", { position: { x: 20, y: 20 } });
      ok(!errs.length, errs.join(" | "));
    });
    await check("App: Personeel vraagt om inloggen, daarna dienst en overstap invoeren", async () => {
      await pg.click(".apsw [data-k=pers]"); await pg.waitForTimeout(500);
      ok(await pg.isVisible("#aplc"), "geen inlogveld");
      await pg.fill("#aplc", "1234"); await pg.click("#aplb"); await pg.waitForTimeout(500);
      ok(await pg.isVisible("#apov"), "geen knop Overstap invoeren");
      await pg.click("#apov"); await pg.fill("#apov1", "IC 2314"); await pg.click("#apovs"); await pg.waitForTimeout(200);
      const n = await pg.evaluate(() => JSON.parse(localStorage.getItem("hsdienst")).S.log.length);
      ok(n === 1, "overstap niet opgeslagen (" + n + ")"); ok(!errs.length, errs.join(" | "));
    });
    await ctx.close();
  }
  {
    const { pg, ctx } = await page({});
    await check("Computer: geen app-kop, de gewone zijbalk blijft", async () => { ok(!(await pg.isVisible("#aph")) && (await pg.isVisible(".side")), "computerweergave veranderd"); });
    await ctx.close();
  }

  // 6. Mobiel: niets steekt buiten het scherm
  {
    const { pg, errs, ctx } = await page({ vp: { width: 390, height: 844 } });
    await check("Mobiel (390 px): Start past in de breedte", async () => {
      const w = await pg.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      ok(w[0] <= w[1] + 1, "pagina is " + w[0] + " px breed op een scherm van " + w[1]); ok(!errs.length, errs.join(" | "));
    });
    await ctx.close();
  }

  await browser.close(); server.close();
  const bad = results.filter((r) => !r[0]);
  console.log("\n" + (results.length - bad.length) + " van " + results.length + " controles geslaagd");
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
