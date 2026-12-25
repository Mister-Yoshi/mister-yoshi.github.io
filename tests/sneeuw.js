// Sneeuw op de borden (HS Reisinformatie), ingepland in HS Net (NET.sn). Nep-Worker met het testnet.
// Controleert: HS.net.snowAt (tijd, gewest, station, soort bord), groot bord (sneeuw om de tekst heen), dotmatrix (achter de kast + LED-vlokjes),
// sn=0 nooit, sn=1 altijd, buiten de periode geen sneeuw, en in HS Net een periode inplannen.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/sneeuw.js
process.env.TZ = "Europe/Amsterdam"; /* zelfde tijdzone als de pagina */
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET0 = NETJ.net || NETJ;
const lt = (d) => { const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); };
/* vaste klok: woensdag 12:00 Amsterdam, zodat er altijd treinen rijden (om 03:00 rijdt er in het testnet weinig) */
const NOW = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7)); return Date.parse(d.toISOString().slice(0, 10) + "T12:00:00+01:00"); })(), A = lt(new Date(NOW - 36e5)), Z = lt(new Date(NOW + 36e5));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), errs = [];
  const page = async (sn, url) => { const NET = JSON.parse(JSON.stringify(NET0)); NET.sn = sn; const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, timezoneId: "Europe/Amsterdam" }); await ctx.clock.setFixedTime(new Date(NOW));
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u) ? { ok: true, status: null } : { ok: true }) });
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(base + url); await p.waitForTimeout(6500); return { p, ctx }; };
  const st = (p) => p.evaluate(() => ({ on: !!document.querySelector("canvas.hs-sneeuw"), z: (document.querySelector("canvas.hs-sneeuw") || { style: {} }).style.zIndex, rects: window.HSSneeuw ? HSSneeuw._rects() : 0, dm: window.HSDot && HSDot.model() ? HSDot.model().snow : null }));
  // 1. rekenmotor
  let { p, ctx } = await page([{ id: "a", a: A, z: Z, w: "all", ids: [], q: 2, b: "both" }, { id: "b", a: A, z: Z, w: "st", ids: ["s25"], q: 3, b: "dm" }], "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=ov&l=nl");
  const E = await p.evaluate(() => { const N = HS.net, gw = N.st("s25").gw, t = Date.now(); return { all: N.snowAt("s2", t, "big"), st: N.snowAt("s25", t, "dm"), stBig: N.snowAt("s25", t, "big"), later: N.snowAt("s2", t + 3 * 36e5, "big"), gw: gw }; });
  ok(E.all === 2 && E.later === 0, "snowAt: binnen de periode flink (2), daarna geen sneeuw");
  ok(E.st === 3 && E.stBig === 2, "snowAt: storm op één station alleen voor het dotmatrixbord");
  // 2. groot bord: om de tekst heen
  let s = await st(p); ok(s.on && s.z === "40" && s.rects > 20, "groot bord: sneeuw over het bord, " + s.rects + " tekststukken vrijgehouden");
  await ctx.close();
  // 3. dotmatrix: achter de kast en LED-vlokjes
  ({ p, ctx } = await page([{ id: "a", a: A, z: Z, w: "all", ids: [], q: 2, b: "both" }], "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=dm&l=nl"));
  s = await st(p); ok(s.on && s.z === "0" && s.dm === 2, "dotmatrix: sneeuw achter de kast, vlokjes in het bord");
  const led = await p.evaluate(() => { const c = document.querySelector("#dm canvas"), X = c.getContext("2d"), D = X.getImageData(Math.round(c.width * .55), Math.round(c.height * .83), Math.round(c.width * .44), Math.round(c.height * .16)).data; let w = 0; for (let i = 0; i < D.length; i += 4) if (D[i] > 235 && D[i + 1] > 235 && D[i + 2] > 240) w++; return w; });
  ok(led > 30, "dotmatrix: witte lampjes als sneeuwvlokjes in de onderste balk (" + led + ")");
  await ctx.close();
  // 4. sn=0 nooit, sn=1 altijd, alleen een ander station
  ({ p, ctx } = await page([{ id: "a", a: A, z: Z, w: "all", ids: [], q: 2, b: "both" }], "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=ov&l=nl&sn=0")); ok(!(await st(p)).on, "sn=0: nooit sneeuw"); await ctx.close();
  ({ p, ctx } = await page([], "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=ov&l=nl&sn=1")); ok((await st(p)).on, "sn=1: altijd sneeuw"); await ctx.close();
  ({ p, ctx } = await page([{ id: "a", a: A, z: Z, w: "st", ids: ["s25"], q: 2, b: "both" }], "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=ov&l=nl")); ok(!(await st(p)).on, "ingepland voor een ander station: hier geen sneeuw"); await ctx.close();
  // 5. HS Net: sneeuw inplannen
  ({ p, ctx } = await page([], "hs_net.html"));
  await p.$eval('[data-t="pl"]', (b) => b.click()); await p.waitForTimeout(400);
  const vis = await p.$eval("#snn", (b) => !!(b.offsetWidth || b.offsetHeight)).catch(() => false); if (!vis) console.log("  (tab Planning niet zichtbaar; knoppen via de pagina)");
  const has = await p.$("#snn"); ok(!!has, "HS Net: knop ❄ Sneeuw inplannen");
  const tap = (sel) => p.$eval(sel, (b) => b.click());
  if (has) { await tap("#snn"); await tap('[data-snw="st"]'); await tap('[data-sni="s25"]'); await tap('[data-snq="3"]'); await tap('[data-snb="dm"]'); await tap("#snok"); await p.waitForTimeout(300);
    ok(await p.$$eval("#snf .calr", (r) => r.length === 1 && /Sneeuwstorm/.test(r[0].textContent) && /NU AAN/.test(r[0].textContent)), "HS Net: periode ingepland en staat NU AAN"); }
  ok(!errs.length, "geen fouten op de pagina's" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})();
