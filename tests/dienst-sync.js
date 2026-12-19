// Rooktest: HS In dienst en het Dienst-scherm van de app (homepage) delen de dienst zonder elkaar te overschrijven.
// Twee tabbladen tegelijk open; overstappen en pauze aan beide kanten; alles moet aan beide kanten zichtbaar blijven.
// Draaien: npm i playwright && npx playwright install chromium && node tests/dienst-sync.js
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r);
});
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("hs_tok", "T".repeat(43)); localStorage.setItem("hs_app_kant", "pers"); } catch (e) {} });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => {
    const u = r.request().url();
    if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: /check=/.test(u) ? '{"ok":true,"exp":9e12}' : '{"ok":true}' });
    return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
  });
  const errs = [];
  const D = await ctx.newPage(); D.on("pageerror", (e) => errs.push("dienst: " + e.message));
  await D.goto(base + "hs_in_dienst.html"); await D.waitForTimeout(800);
  // in dienst melden in HS In dienst
  await D.fill("#nr", "12345"); await D.fill("#nm", "Test"); await D.fill("#s0", "Assen");
  await D.evaluate(() => document.getElementById("bin").click()); // schuifhendel: toetsenbord/hulpmiddel mag gewoon drukken await D.waitForTimeout(4200); // overgangsanimatie
  const st = () => D.evaluate(() => JSON.parse(localStorage.getItem("hsdienst")));
  ok((await st()).S.on, "in dienst gemeld in HS In dienst");

  const A = await ctx.newPage(); A.on("pageerror", (e) => { if (!/departures|reading 'filter'/.test(e.message)) errs.push("app: " + e.message); }); // vertrektijden: de nep-Worker geeft hier geen lijst terug
  await A.goto(base + "index.html#pers"); await A.waitForTimeout(1500);
  ok(/sinds/i.test(await A.evaluate(() => document.body.innerText)), "de app ziet de dienst");

  // overstap in de app, terwijl HS In dienst openstaat
  await A.click("#apov"); await A.fill("#apov1", "IC 2314"); await A.click("#apovs"); await A.waitForTimeout(500);
  ok((await st()).S.log.some((e) => e.s === "IC 2314"), "overstap uit de app staat in de opslag");
  await D.waitForTimeout(500);
  ok(/IC 2314/.test(await D.evaluate(() => document.body.innerText)), "HS In dienst toont de overstap uit de app meteen");

  // nu een overstap in HS In dienst (die had een oude stand in het geheugen): de app-overstap mag niet verdwijnen
  await D.bringToFront(); await D.evaluate(() => { window.ovOpen(); const d = document.querySelector("details.man"); if (d) d.open = true; }); await D.waitForTimeout(500); await D.fill("#s1", "SPR 5012"); await D.click("#bov"); await D.waitForTimeout(400);
  let L = (await st()).S.log.map((e) => e.s);
  ok(L.includes("IC 2314") && L.includes("SPR 5012"), "overstap in HS In dienst overschrijft die uit de app niet (" + L.filter(Boolean).join(", ") + ")");

  // pauze in de app, dan nog een overstap in HS In dienst
  await A.bringToFront(); await A.waitForTimeout(300); await A.click("#appz"); await A.waitForTimeout(300);
  ok(!!(await st()).S.p, "pauze gestart in de app");
  await D.bringToFront(); await D.waitForTimeout(300);
  ok(/pauze|pause/i.test(await D.evaluate(() => document.body.innerText)), "HS In dienst ziet de pauze uit de app");
  await D.evaluate(() => document.getElementById("bpz").click()); // op de telefoon zit deze knop in de onderbalk await D.waitForTimeout(300); // pauze beëindigen in HS In dienst
  const s2 = await st();
  ok(!s2.S.p && s2.S.log.some((e) => e.pz), "pauze beëindigd in HS In dienst, en netjes in het logboek");
  await A.bringToFront(); await A.waitForTimeout(500);
  const at = await A.evaluate(() => document.body.innerText);
  ok(/SPR 5012/.test(at) && !/Pauze beëindigen/.test(at), "de app toont de overstap en het einde van de pauze uit HS In dienst");
  ok(s2.rev >= 4, "elke opslag krijgt een nieuw versienummer (rev " + s2.rev + ")");

  // uit dienst in HS In dienst → app ziet het
  await D.bringToFront(); await D.evaluate(() => { document.getElementById("bout").click(); document.getElementById("bout").click(); }); await D.waitForTimeout(4200);
  ok(!(await st()).S.on, "uit dienst gemeld in HS In dienst");
  await A.bringToFront(); await A.waitForTimeout(500);
  ok(/niet in dienst/i.test(await A.evaluate(() => document.body.innerText)), "de app ziet dat de dienst voorbij is");
  ok(!errs.length, "geen JavaScript-fouten" + (errs.length ? " (" + errs.join(" | ").slice(0, 300) + ")" : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " dienstsync-tests geslaagd");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
