// Jaaroverzicht (HS-Diensten, alleen beheerder): poster B "HS in <jaar>" met alleen HS-cijfers uit HS Net, 4:5 en 9:16, NL/FR/DE, PNG.
// Nep-Worker met het net uit tests/fixtures/net.json; er gaat niets naar buiten. Lokaal: node tests/jaaroverzicht.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
let EXTRA = null, JN = { storing: 3, werkzaamheden: 1, staking: 0, stationssluiting: 0 };
const Y = new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear();
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const mk = async (role) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
    await ctx.addInitScript((r) => { try { localStorage.removeItem("hs_jaar"); sessionStorage.setItem("hs_tok", "test-token"); if (r !== "adm") sessionStorage.setItem("hs_perm", JSON.stringify({ adm: false, fn: "co", pid: "HS-102", can: ["dienst", "tkchk", "uvbw", "mld", "stview"] })); } catch (e) {} }, role);
    let posts = 0;
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true, list: [], items: [] }; if (r.request().method() === "POST") posts++;
        if (/hsnet=/.test(u)) b = { ok: true, net: NET };
        else if (/hsjaar=/.test(u)) { if (r.request().method() === "POST") { const j = JSON.parse(r.request().postData()); EXTRA = j; JN = { storing: 3 + j.n.storing, werkzaamheden: 1 + j.n.werkzaamheden, staking: j.n.staking, stationssluiting: 0 }; }
          b = { ok: true, y: Y, n: JN, u: 12 + (EXTRA ? EXTRA.u : 0), m: EXTRA ? { n: EXTRA.n, u: EXTRA.u } : null, sinds: Date.parse(Y + "-12-30T10:00:00Z") }; }
        else if (/hsnieuws=/.test(u)) b = { ok: true, list: [{ id: "a1", d: Y + "-03-01", nl: { k: "x", x: "" } }, { id: "a2", d: Y + "-06-01", nl: { k: "y", x: "" } }, { id: "a3", d: (Y - 1) + "-06-01", nl: { k: "z", x: "" } }] };
        else if (/check=/.test(u)) b = role === "adm" ? { ok: true } : { ok: true, pid: "HS-102", fn: "co", nm: "Test" };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.posts = () => posts; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };

  const co = await mk("co"); await co.goto(base + "hs_diensten.html"); await co.waitForTimeout(1500);
  ok(await co.locator('[data-act="jy"]').count() === 0, "conducteur: geen tegel Jaaroverzicht");

  const p = await mk("adm"); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
  ok(await p.locator('[data-act="jy"]').count() > 0, "beheerder: tegel Jaaroverzicht");
  const p0 = p.posts(); await p.click("#tb-com"); await p.locator('[data-act="jy"]').first().click(); await p.waitForTimeout(300);
  ok(await p.isVisible("#joyd"), "venster open via de tegel");
  await p.waitForFunction(() => !document.getElementById("joydl").disabled, null, { timeout: 60000 });
  const R = await p.evaluate((y) => HSJaar._compute(y), Y);
  ok(R.y === Y && R.tr > 1000, "jaar doorgerekend: " + R.tr + " ritten");
  ok(R.mo.length === 12 && R.mo.reduce((a, b) => a + b, 0) === R.tr && R.max > 0, "ritten per maand tellen op tot het jaartotaal");
  ok(R.st === NET.st.length && R.ln === NET.ln.length && R.fl === (NET.fl || []).length, "stations, lijnen en voertuigen uit HS Net");
  ok(R.km > 0 && R.hsl >= 0 && R.hsl <= R.km && R.tkm > 0, "km spoor, HSL en treinkilometers");
  ok(R.top && R.top.n && R.topN > 0, "drukste station: " + (R.top && R.top.n));
  ok(R.nw === 2, "nieuwsberichten van dat jaar geteld (2)");
  ok(R.sj && R.sj.n.storing === 3 && R.sj.u === 12, "storingen uit de Worker-telling");
  ok(/De Worker telt sinds 30 december/.test(await p.textContent("#joxs")), "melding: geteld sinds 30 december");
  await p.fill('#joyd [data-x="storing"]', "40"); await p.fill('#joyd [data-x="werkzaamheden"]', "12"); await p.fill('#joyd [data-x="staking"]', "2"); await p.fill('#joyd [data-x="u"]', "300");
  const px = p.posts(); await p.click("#joxgo"); await p.waitForTimeout(800);
  ok(p.posts() === px + 1 && EXTRA && EXTRA.op === "extra" && EXTRA.y === Y && EXTRA.n.storing === 40 && EXTRA.u === 300 && EXTRA.token === "test-token", "aanvulling naar de Worker (met token)");
  ok((await p.evaluate((y) => HSJaar._compute(y), Y)).sj.n.storing === 43, "na aanvullen nieuwe telling op het plaatje");
  ok(await p.inputValue('#joyd [data-x="storing"]') === "40", "aanvulling staat weer in het formulier");
  ok(!("dep" in R) && !JSON.stringify(R).match(/HS-\d{3}|pid|nm":"Test/), "niets persoonlijks in de cijfers");
  let pv = await p.evaluate(() => { const c = document.getElementById("joypv"); return [c.width, c.height]; });
  ok(pv[0] === 1080 && pv[1] === 1350, "voorbeeld 4:5 (1080×1350)");
  await p.click('#joyf [data-f="s"]'); await p.waitForTimeout(500);
  pv = await p.evaluate(() => { const c = document.getElementById("joypv"); return [c.width, c.height]; });
  ok(pv[0] === 1080 && pv[1] === 1920, "9:16 (1080×1920)");
  await p.click('#joyl [data-l="fr"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => HSJaar._state().l) === "fr", "taal FR gekozen");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#joydl")]); const buf = fs.readFileSync(await dl.path());
  ok(dl.suggestedFilename() === "hs-jaaroverzicht-" + Y + "-fr-1080x1920.png" && buf.readUInt32BE(16) === 1080 && buf.readUInt32BE(20) === 1920, "PNG gedownload: " + dl.suggestedFilename());
  ok(p.posts() === p0 + 1, "verder niets naar de Worker gestuurd");
  ok(JSON.parse(await p.evaluate(() => localStorage.getItem("hs_jaar"))).f === "s", "keuze bewaard");
  await p.screenshot({ path: "/tmp/jaaroverzicht.png" });
  ok(!p.errs.length && !co.errs.length, "geen fouten op de pagina" + (p.errs.length ? ": " + p.errs[0] : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
