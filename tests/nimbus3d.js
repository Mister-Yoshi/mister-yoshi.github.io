// HS Materieel: Nimbus TGV in 3D (hs-nimbus3d.js, three.js uit lib/three). Draait echt in de browser (WebGL via SwiftShader).
// Lokaal: node tests/nimbus3d.js   (SHOTS=1 bewaart schermafbeeldingen in /tmp)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const NET = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8"));
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const o = { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }; if (process.env.CHROME) o.executablePath = process.env.CHROME;
  const browser = await chromium.launch(o);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const OUT = [];
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (!/fonts\.g/.test(u)) OUT.push(u); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET.net || NET } : { ok: true }) }); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto(base + "hs_materieel.html?n3dtest=1#icng"); await p.waitForTimeout(600);
  ok(await p.locator("#n3d, #n3dp").count() === 0, "andere treinen: geen 3D");
  await p.goto(base + "hs_materieel.html?n3dtest=1#nimbus"); await p.waitForSelector("#n3d");
  ok(await p.evaluate(() => !window.HSNimbus3D), "3D laadt pas als het in beeld komt");
  await p.locator("#n3d").scrollIntoViewIfNeeded();
  await p.waitForFunction(() => window.HSNimbus3D && window.HSNimbus3D.state().ready && window.HSNimbus3D.state().frames > 3, null, { timeout: 90000 });
  const st = () => p.evaluate(() => window.HSNimbus3D.state());
  const m = await p.evaluate(() => { const g = window.HSNimbus3D.model.userData; return { L: g.length, cars: g.cars.length, doors: g.doors.length, pans: g.pans.length }; });
  ok(m.cars === 8 && Math.abs(m.L - 202) < 0.6, "het hele stel: 8 rijtuigen, " + m.L.toFixed(1) + " m (HS Materieel: 202 m)");
  ok(m.doors === 32 && m.pans === 2, "32 deuren (2 per kant per rijtuig) en 2 stroomafnemers");
  const px = await p.evaluate(() => { const c = document.querySelector("#n3d canvas"), g = c.getContext("webgl2") || c.getContext("webgl"), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(4 * 40 * 40);
    let lit = 0; for (const [fx, fy] of [[0.25, 0.4], [0.5, 0.5], [0.7, 0.6]]) { g.readPixels(Math.floor(w * fx), Math.floor(h * fy), 40, 40, g.RGBA, g.UNSIGNED_BYTE, b); for (let i = 0; i < b.length; i += 4) if (b[i + 3] > 0 && b[i] + b[i + 1] + b[i + 2] > 200) lit++; } return lit; });
  ok(px > 50, "er staat iets getekend op het scherm (" + px + " lichte pixels)");
  ok((await st()).spin === !(await p.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)), "draait vanzelf (behalve bij minder beweging)");
  const z0 = (await st()).panZ; await p.click('#n3d [data-a="pan"]'); await p.waitForFunction(() => window.HSNimbus3D.state().pan === 1, null, { timeout: 30000 });
  const z1 = (await st()).panZ; ok(z1 - z0 > 1.0, "stroomafnemers gaan omhoog (kop " + z0.toFixed(2) + " → " + z1.toFixed(2) + " m boven het dak)");
  ok(await p.getAttribute('#n3d [data-a="pan"]', "aria-pressed") === "true", "knop Stroomafnemers staat aan");
  await p.click('#n3d [data-a="pan"]'); await p.waitForFunction(() => window.HSNimbus3D.state().pan === 0, null, { timeout: 30000 }); ok(Math.abs((await st()).panZ - z0) < 0.01, "en weer neer");
  await p.click('#n3d [data-a="door"]'); await p.waitForFunction(() => window.HSNimbus3D.state().door === 1, null, { timeout: 30000 });
  ok(Math.abs((await st()).doorX) > 1.0, "deuren schuiven open (" + (await st()).doorX.toFixed(2) + " m)");
  if (process.env.SHOTS) await p.locator("#n3d").screenshot({ path: "/tmp/n3d-open.png" });
  await p.click('#n3d [data-a="door"]'); await p.waitForFunction(() => window.HSNimbus3D.state().door === 0, null, { timeout: 30000 }); ok(Math.abs((await st()).doorX) < 0.01, "en weer dicht");
  await p.click('#n3d .n3ds [data-car="3"]'); await p.waitForTimeout(1500);
  const it = await p.innerText("#n3d .n3di"); ok(/RIJTUIG 3/.test(it) && /1e klas · bistro/.test(it) && /24 zitplaatsen/.test(it), "rijtuig 3 kiezen: kaartje 1e klas · bistro, 24 zitplaatsen");
  ok((await st()).sel === 3 && !(await st()).spin, "camera naar rijtuig 3, draaien stopt");
  if (process.env.SHOTS) await p.locator("#n3d").screenshot({ path: "/tmp/n3d-car3.png" });
  await p.click('#n3d .n3di [data-car="4"]'); await p.waitForTimeout(300); ok(/RIJTUIG 4/.test(await p.innerText("#n3d .n3di")), "→ volgende rijtuig");
  await p.click('#n3d .n3di [data-car="0"]'); await p.waitForTimeout(300); ok((await st()).sel === 0 && await p.isHidden("#n3d .n3di"), "Hele stel: kaartje weg");
  await p.click('#n3d [data-a="in"]'); ok(await p.isVisible("#n3d .n3dlb img"), "Binnenkijken: foto van het interieur");
  await p.keyboard.press("Escape"); ok(await p.isHidden("#n3d .n3dlb"), "Esc sluit de foto");
  await p.evaluate(() => document.getElementById("bfr").click()); await p.waitForTimeout(300); ok(/Pantographes/.test(await p.innerText('#n3d [data-a="pan"]')) && await p.locator("#n3d canvas").count() === 1 && (await st()).ready, "Frans: knoppen in het Frans, viewer blijft staan");
  ok(!OUT.some((u) => /three|jsdelivr|unpkg/.test(u)), "three.js komt uit de eigen repo (lib/three), niet van een CDN");
  if (process.env.SHOTS) { await p.evaluate(() => document.getElementById("bnl").click()); await p.locator("#n3d").screenshot({ path: "/tmp/n3d-stel.png" }); }
  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await mob.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }));
  const q = await mob.newPage(); q.on("pageerror", (e) => errs.push("tel: " + e.message)); await q.goto(base + "hs_materieel.html?n3dtest=1#nimbus"); await q.locator("#n3d").scrollIntoViewIfNeeded();
  await q.waitForFunction(() => window.HSNimbus3D && window.HSNimbus3D.state().ready, null, { timeout: 90000 });
  const bb = await q.locator("#n3d").boundingBox(), bar = await q.locator("#n3d .n3db").boundingBox(); ok(bb.width <= 390 && bar.x >= bb.x - 1 && bar.x + bar.width <= bb.x + bb.width + 1, "telefoon: viewer en knoppen passen in het scherm");
  if (process.env.SHOTS) await q.locator("#n3d").screenshot({ path: "/tmp/n3d-tel.png" });
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs[0] : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
