// HS DMI: snelheidsmeter tot 500 km/u, één schaal voor alle treinen; velden, snelknoppen en de cabinemodus op een telefoon.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/dmi.js   (SHOTS=/map bewaart beelden)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" }, SH = process.env.SHOTS;
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/", b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const open = async (vp, x) => { const c = await b.newContext(Object.assign({ viewport: vp }, x)); await c.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":false}' })); const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); await p.goto(base + "HS_DMI.html"); await p.waitForTimeout(500); return p; };
  const p = await open({ width: 1400, height: 900 });
  const A = await p.evaluate(() => [0, 100, 250, 400, 450, 500].map((s) => ang(s))); ok(A.map((a) => Math.round(a * 10) / 10).join() === "-144,-86.4,0,86.4,115.2,144", "schaal: 0 tot 500 in gelijke stappen, 250 bovenaan (" + A.map(Math.round) + ")");
  await p.evaluate(() => setTrain("nimbus")); ok(await p.evaluate(() => { setLim(450); setSpd(450); return lim === 450 && set === 450 && +$("ln").value === 450; }), "Nimbus: grens en snelheid op 450 in te stellen");
  /* beeldpunt op de buitenboog (straal 130) bij een snelheid: grijs tot de grens, daarna leeg */
  const boog = (s) => p.evaluate((s) => { const a = rad(ang(s)), d = x.getImageData(Math.round((CX + 130 * Math.cos(a)) * 2), Math.round((CY + 130 * Math.sin(a)) * 2), 1, 1).data; return [d[0], d[1], d[2]].join(); }, s);
  await p.evaluate(() => { lvl = "HCTS"; v = 450; vpS = 450; }); await p.waitForTimeout(120); ok(await boog(440) === "88,93,102" && await boog(462) !== "88,93,102", "grijze boog stopt bij 450, niet voorbij het einde"); if (SH) await p.locator("#c").screenshot({ path: SH + "/dmi-450.png" });
  await p.evaluate(() => { v = 458; }); await p.waitForTimeout(120); ok(/^234,145,0|^191,0,2/.test(await boog(454)), "te snel boven 450: gekleurde boog (" + await boog(454) + ")");
  await p.evaluate(() => { v = 450; setSpd(450); }); await p.evaluate(() => $("tdn").onclick()); ok(await p.evaluate(() => set) === 445, "knop −5 vanaf 450 geeft 445 (sprong eerst naar 400)");
  ok(await p.evaluate(() => { $("nl").value = 420; $("nd").value = 3000; $("ns").onclick(); return nl; }) === 420, "volgende grens boven 400 blijft staan");
  await p.evaluate(() => { v = 0; nl = null; setTrain("icng"); }); ok(await p.evaluate(() => lim <= 200 && set <= 200), "ICNG: grens en snelheid terug naar zijn maximum"); ok(!p.errs.length, "geen fouten op de pagina " + p.errs.join(" | "));
  for (const [w, h] of [[844, 390], [667, 375], [1180, 820]]) { const m = await open({ width: w, height: h }, { isMobile: true, hasTouch: true }); await m.evaluate(() => { setTrain("nimbus"); cabMode(true); swLvl("HCTS"); }); await m.waitForTimeout(500);
    const K = await m.$$eval("#res .ep", (B) => B.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, w: r.width, h: r.height, in: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0, past: e.scrollWidth <= e.clientWidth + 1, uit: e.disabled }; }));
    ok(K.length === 12 && K[11].t === "450" && K.every((k) => k.in && k.past && !k.uit && k.h >= 22), "cabinemodus " + w + "×" + h + ": 12 snelknoppen passen (" + Math.round(Math.min(...K.map((k) => k.w))) + "×" + Math.round(Math.min(...K.map((k) => k.h))) + " px)"); if (SH) await m.screenshot({ path: SH + "/dmi-" + w + ".png" });
    await m.evaluate(() => setTrain("tgvd")); await m.waitForTimeout(400); ok((await m.$$eval("#res .ep:disabled", (B) => B.map((e) => e.textContent))).join() === "350,400,450", "TGV Duplex: 350, 400 en 450 staan uit"); }
  await b.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
