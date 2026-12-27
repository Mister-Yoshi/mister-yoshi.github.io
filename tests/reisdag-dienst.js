// HS In dienst: reisdag van treinposities.nl inladen via het plakveld (code van de bladwijzer HSRD1.…).
// Nagebouwde "ritten van"-pagina (tests/fixtures), er gaat niets naar buiten. Lokaal: node tests/reisdag-dienst.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), TPH = fs.readFileSync(path.join(__dirname, "fixtures/treinposities-rittenvan.html"), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 420, height: 880 } });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
    if (/^https:\/\/treinposities\.nl\//.test(u)) return r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: TPH });
    if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true,"list":[],"stations":[]}' });
    return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
  const P = await ctx.newPage(), errs = []; P.on("pageerror", (e) => errs.push(e.message));
  await P.goto(base + "hs_in_dienst.html"); await P.waitForTimeout(1200);
  ok(await P.isVisible("#rdb") && /treinposities/.test(await P.textContent("#rdb")), "knop Reisdag inladen staat er als je niet in dienst bent");
  const bm = await P.evaluate(() => HSReisdag.bm("copy"));
  ok(/^javascript:/.test(bm) && bm.length < 4000 && bm.indexOf("hs_diensten.html") < 0, "bladwijzer kopieert een code in plaats van HS-Diensten te openen (" + bm.length + " tekens)");
  // bladwijzer op de nagebouwde ritten-van-pagina
  const TP = await ctx.newPage(); await TP.goto("https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/?sharecode=abc123");
  const code = await TP.evaluate((c) => new Promise((res) => { window.alert = () => {}; window.prompt = (m, v) => res("prompt:" + v);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: (v) => { setTimeout(() => res(v), 0); return Promise.resolve(); } }, configurable: true }); (0, eval)(c.slice("javascript:".length)); }), bm);
  ok(/^HSRD1\.[A-Za-z0-9_-]+$/.test(code) && !code.includes("abc123"), "bladwijzer kopieert HSRD1-code zonder deelcode");
  const code2 = await TP.evaluate((c) => new Promise((res) => { window.alert = () => {}; window.prompt = (m, v) => res(v);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("x")) }, configurable: true }); (0, eval)(c.slice("javascript:".length)); }), bm);
  ok(code2 === code, "kopiëren lukt niet: bladwijzer toont de code om zelf te kopiëren");
  // plakken in In dienst
  await P.click("#rdb"); await P.waitForSelector("#rdsh.open");
  await P.fill("#rdin", "https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/?sharecode=abc123"); await P.click("#rdr");
  ok(/de link zelf/.test(await P.textContent("#rdo")), "treinposities-link plakken: uitleg dat het via de bladwijzer moet");
  await P.fill("#rdin", "HSRD1.rommel"); await P.click("#rdr"); ok(/klopt niet/.test(await P.textContent("#rdo")), "foute code: melding");
  await P.fill("#rdin", "Hier is mijn code: " + code + " "); await P.click("#rdr");
  const o = await P.textContent("#rdo");
  ok(/4 treinen op zondag 20 december/.test(o) && /IC17 1726/.test(o) && /Assen → Zwolle/.test(o) && /ICE 310/.test(o) && /Breda/.test(o), "voorbeeld: 4 echte treinen met lijn, stations en tijden");
  await P.fill("#rdnm", ""); await P.click("#rdadd"); ok(await P.isVisible("#rdsh.open"), "zonder naam: niets opgeslagen");
  await P.fill("#rdnm", "HS-Personeel"); await P.click("#rdadd"); await P.waitForTimeout(800);
  const H = await P.evaluate(() => JSON.parse(localStorage.getItem("hsdienst_hist") || "[]"));
  const E = H.find((h) => h.tp);
  ok(E && E.nm === "HS-Personeel" && E.s0 === "Assen" && E.tr === "IC17 1726" && E.troff === "Zwolle" && E.log.length === 3 && E.log[2].off === "Breda" && E.log[1].s === "ICE 310", "dienst in de geschiedenis: begin met de eerste trein, 3 overstappen");
  ok(E && new Date(E.t).getHours() === 8 && new Date(E.t).getMinutes() === 5 && new Date(E.end).getHours() === 18 && new Date(E.end).getMinutes() === 18, "begin 08:05, einde 18:18");
  ok(await P.isVisible("#dsh.open"), "delen gaat meteen open (dienstkaart)");
  await P.click("#dsh [data-x]"); await P.waitForTimeout(300);
  ok(/20 dec/.test(await P.textContent("#gsw")) && /3 overstappen/.test(await P.textContent("#gsw")), "staat in de dienstgeschiedenis");
  // nog eens inladen: vervangt, niet dubbel
  await P.click("#rdb"); await P.fill("#rdin", code); await P.click("#rdr"); ok(/Vervangt/.test(await P.textContent("#rdo")), "zelfde dag nog eens: melding vervangen");
  await P.click("#rdadd"); await P.waitForTimeout(500);
  ok((await P.evaluate(() => JSON.parse(localStorage.getItem("hsdienst_hist") || "[]").filter((h) => h.tp).length)) === 1, "niet dubbel in de geschiedenis");
  // Frans
  await P.click("#dsh [data-x]"); await P.click("#bf"); await P.waitForTimeout(400);
  ok(/Importer une journée/.test(await P.textContent("#rdb")), "Frans: knop vertaald");
  ok(!errs.length, "geen fouten " + errs.join(" | "));
  if (process.env.SHOT) { await P.click("#bn"); await P.click("#rdb"); await P.fill("#rdin", code); await P.click("#rdr"); await P.waitForTimeout(300); await P.screenshot({ path: "/tmp/reisdag.png", fullPage: false }); }
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})();
