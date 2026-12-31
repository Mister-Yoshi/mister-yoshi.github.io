/* Beelden voor de schermen in de Nimbus TGV (hs-nimbus-binnen.js): de echte hs_obis.html met een rit van de Nimbus-lijn uit HS Net, één keer NL en één keer FR.
   node scripts/nimbus-obis.mjs <hsnet.json> [08:00]     hsnet.json = back-up van HS Net (branch hs-backups, laatste/hsnet.json); CHROME=… voor een eigen Chrome */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const J = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), NET = J.net || J, UUR = process.argv[3] || "08:00";
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), c = await b.newContext({ viewport: { width: 1400, height: 1300 }, deviceScaleFactor: 1024 / 944, locale: "nl-NL", timezoneId: "Europe/Amsterdam" });
await c.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); r.fulfill(/fonts\.g/.test(u) ? { status: 200, contentType: "text/css", body: "" } : { status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : { ok: true }) }); });
const [h, m] = UUR.split(":").map(Number), F = new Date(2026, 11, 31, h, m - 2).getTime();
await c.addInitScript((s) => { const D = Date, t0 = D.now(), F = D.parse(s); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(F + D.now() - t0); } static now() { return F + D.now() - t0; } }; }, "2026-12-31T" + String(new Date(F).getHours()).padStart(2, "0") + ":" + String(new Date(F).getMinutes()).padStart(2, "0") + ":05+01:00");
const p = await c.newPage(); await p.goto("http://127.0.0.1:" + srv.address().port + "/hs_obis.html"); await p.waitForFunction(() => document.querySelectorAll("#hsln option").length > 5, null, { timeout: 30000 });
let rit = null; const lijnen = await p.$$eval("#hsln option", (o) => o.map((x) => x.value).filter((v) => { const l = v && HS.net.line(v); return l && l.mt === "nimbus" && l.cat === "HS"; }));
for (const l of lijnen) { await p.selectOption("#hsln", l); await p.waitForTimeout(300); rit = await p.$$eval("#hstr option", (o, u) => (o.find((x) => x.textContent.startsWith(u + " Rutledge Centraal")) || {}).value, UUR); if (rit) break; }
if (!rit) throw new Error("geen Nimbus-rit vanaf Rutledge Centraal om " + UUR);
await p.selectOption("#hstr", rit); await p.click("#hsgo"); await p.addStyleTag({ content: "#screen{border-radius:0!important;border:0!important}" });
for (const [t, n] of [["nl", "nimbus-obis.png"], ["fr", "nimbus-obis-fr.png"]]) { await p.setChecked("#l" + t, true); await p.setChecked("#l" + (t === "nl" ? "fr" : "nl"), false); await p.waitForTimeout(900); await p.locator("#screen").screenshot({ path: path.join(ROOT, "images", n) }); console.log("✓ images/" + n + ": " + (await p.innerText("#screen")).replace(/\s+/g, " ").slice(0, 170)); }
await b.close(); srv.close();
