// HS Reisinformatie op tv: kiesscherm hs_tv.html (bediening met pijltjes en OK, zoals de afstandsbediening) en de tv-stand van de borden (&tv=1).
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const NJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NJ.net || NJ;
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  /* zoals de Chromecast: 1920×1080 beeld, 960×540 CSS-pixels */
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  let AUTO = false;
  await ctx.exposeFunction("__setAuto", (v) => { AUTO = v; });
  await ctx.addInitScript(() => { window.HSTV = { setAuto: (v) => { localStorage.setItem("__auto", v ? "1" : ""); window.__setAuto(v); }, getAuto: () => !!localStorage.getItem("__auto"), version: () => "test" }; });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(), J = (x) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(x) });
    if (/fonts\.(googleapis|gstatic)/.test(u)) return r.fulfill({ status: 200, contentType: "text/css", body: "" });
    if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    if (/stations=1/.test(u)) return J({ stations: [{ c: "ASN", n: "Assen", l: "NL" }, { c: "ASD", n: "Amsterdam Centraal", l: "NL" }, { c: "ZL", n: "Zwolle", l: "NL" }, { c: "ANTW", n: "Antwerpen-Centraal", l: "B" }].concat(Array.from({ length: 24 }, (_, i) => ({ c: "B" + i, n: "Beekdorp " + String(i + 1).padStart(2, "0"), l: "NL" }))) });
    if (/hsnet=/.test(u)) return J({ ok: true, net: NET }); if (/hsstatus/.test(u)) return J({ ok: true, status: { type: "operationeel", nl: "", fr: "" } }); return J({ ok: true }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "hs_tv.html?app=1&v=borden"); await p.waitForSelector("[data-st]");
  const S = () => p.evaluate(() => HSTv.state()), foc = () => p.evaluate(() => { const f = document.querySelector(".f"); return f ? (f.dataset.st ? "st:" + f.dataset.st : f.dataset.ab ? "ab:" + f.dataset.ab : f.dataset.m ? "m:" + f.dataset.m : f.dataset.l ? "l:" + f.dataset.l : f.dataset.t ? "t:" + f.dataset.t : f.hasAttribute("data-au") ? "au" : f.hasAttribute("data-go") ? "go" : "?") : ""; });
  const k = async (key, times = 1) => { for (let i = 0; i < times; i++) { await p.keyboard.press(key); await p.waitForTimeout(40); } };
  ok((await p.$$("[data-ab]")).length >= 5, "beginletters van de stations");
  ok(/^ab:/.test(await foc()), "zonder keuze: focus op de letters");
  await k("ArrowRight"); const L2 = (await foc()).slice(3); await k("Enter");
  const names = await p.$$eval("[data-st]", (E) => E.map((e) => e.firstChild.textContent));
  ok(names.length >= 1 && names.every((x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().startsWith(L2)), "letter " + L2 + " kiezen: alleen stations met " + L2 + " (" + names.length + ")");
  ok(/^st:/.test(await foc()), "na de letter: focus op het eerste station");
  await k("ArrowUp"); ok(await foc() === "ab:" + L2, "▲ boven de lijst: terug naar de letters");
  await k("Enter"); if (names.length > 1) await k("ArrowDown"); const st2 = (await foc()).slice(3); await k("Enter");
  let C = await S(); ok(C.hs === st2 && C.n, "station kiezen met ▼ en OK (" + C.n + ")");
  ok(/^m:/.test(await foc()), "na het station: focus naar het soort bord");
  await k("ArrowRight"); await k("Enter"); C = await S();
  ok(C.m === "pq" && C.t === "1" && await p.locator("#trk.on [data-t]").count() >= 1, "perronbord gekozen, met sporen (spoor 1)");
  await k("ArrowDown", 3); let f = await foc(); ok(/^t:|^l:|au|go/.test(f), "▼ naar sporen/opties (" + f + ")");
  await p.click('[data-l="fr"]'); C = await S(); ok(C.l === "fr" && /Gare/.test(await p.textContent("#ls")) && /Démarrer/.test(await p.textContent("[data-go]")), "taal FR: het kiesscherm in het Frans");
  await p.click("[data-au]"); C = await S(); ok(C.auto === true && AUTO === true, "automatisch starten: doorgegeven aan de app");
  await k("ArrowLeft", 8); { const fq = await foc(); ok(/^st:/.test(fq) && fq.slice(3) === C.hs, "◀ terug naar het gekozen station (" + fq + " / " + C.hs + ")"); }
  /* starten */
  await p.click('[data-m="ov"]'); await p.click("[data-go]"); await p.waitForURL(/hs_reisinformatie\.html/); await p.waitForTimeout(2500);
  const u = new URL(p.url()); ok(u.searchParams.get("tv") === "1" && u.searchParams.get("hs") === C.hs && u.searchParams.get("m") === "ov" && u.searchParams.get("l") === "fr", "Start opent het bord met tv=1, station, bord en taal");
  ok(await p.evaluate(() => getComputedStyle(document.getElementById("tools")).display) === "none", "tv-stand: geen knoppen");
  ok(await p.locator("#tvh").count() === 1 && /menu/.test(await p.textContent("#tvh")), "melding ‘OK menu · ◀ ▶’");
  await k("ArrowRight"); await p.waitForURL(/m=pq/); ok(/m=pq/.test(p.url()) && /t=1/.test(p.url()), "▶ = volgend soort bord (perron, spoor 1)");
  await p.waitForTimeout(1200); await k("Enter"); await p.waitForURL(/hs_tv\.html/); ok(/menu=1/.test(p.url()), "OK = terug naar het menu");
  await p.waitForSelector("#vh [data-vk]"); C = await S(); ok(C.hs && C.m === "pq" && C.l === "fr" && C.auto, "keuze onthouden (Reprendre in het menu)");
  await p.click('[data-v2="b"]'); await p.waitForSelector("[data-st]"); ok(await foc() === "go", "menu → Écrans: kiesscherm met de focus op Start");
  /* opstarten met de tv: meteen het laatste bord */
  await p.goto(base + "hs_tv.html?app=1&boot=1"); await p.waitForURL(/hs_reisinformatie\.html/); ok(/tv=1/.test(p.url()) && /m=pq/.test(p.url()), "boot=1 met automatisch starten: meteen het laatste bord");
  /* lange lijst: bladzijden met ▲ en ▼ */
  { await p.goto(base + "hs_tv.html?app=1&v=borden"); await p.waitForSelector("[data-k]"); await p.click('[data-k="ns"]'); await p.waitForSelector('[data-ab="B"]');
    await p.click('[data-ab="B"]'); await p.waitForTimeout(100);
    const s1 = await p.evaluate(() => ({ n: document.querySelectorAll("[data-st]").length, np: +document.getElementById("st").dataset.np, dn: !!document.querySelector('[data-pg="1"]'), up: !!document.querySelector('[data-pg="-1"]'), fit: (() => { const b = document.querySelector(".sts").getBoundingClientRect(), l = document.querySelector("#st").lastElementChild.getBoundingClientRect(); return l.bottom <= b.bottom + 1; })() }));
    ok(s1.np >= 2 && s1.n >= 4 && s1.n < 24 && s1.dn && !s1.up && s1.fit, "lange lijst (B, 24 stations): " + s1.n + " per bladzijde, " + s1.np + " bladzijden, ▼ onderaan, alles in beeld");
    for (let i = 0; i < s1.n; i++) await k("ArrowDown");
    ok(await p.evaluate(() => document.querySelector(".f") && document.querySelector(".f").dataset.pg === "1"), "▼ onder het laatste station: de knop Meer stations");
    await k("Enter"); await p.waitForTimeout(100);
    const s2 = await p.evaluate(() => ({ f: document.querySelector(".f").dataset.st, first: document.querySelector("[data-st]").dataset.st, up: !!document.querySelector('[data-pg="-1"]') }));
    ok(s2.f === s2.first && s2.up, "OK: volgende bladzijde, markering op het eerste station, ▲ bovenaan");
    const fd = () => p.evaluate(() => JSON.stringify(document.querySelector(".f").dataset));
    for (let g = 0; g < 40 && await p.evaluate(() => !!document.querySelector('[data-pg="1"]')); g++) { await k("ArrowDown"); if (/"pg":"1"/.test(await fd())) await k("Enter"); }
    ok(await p.evaluate(() => [...document.querySelectorAll("[data-st]")].some((e) => /BUSSUM|Bussum|B23/.test(e.dataset.st + e.textContent))), "laatste bladzijde: het laatste station is te kiezen");
    for (let i = 0; i < 15 && !(await p.evaluate(() => document.querySelector(".f").dataset.pg === "-1")); i++) await k("ArrowUp");
    ok(await p.evaluate(() => document.querySelector(".f").dataset.pg === "-1"), "▲ boven het eerste station: de knop Vorige stations");
    await k("ArrowUp"); ok(await p.evaluate(() => document.querySelector(".f").dataset.ab === "B"), "▲ daarboven: de letter");
    await k("ArrowDown"); ok(await p.evaluate(() => document.querySelector(".f").dataset.pg === "-1"), "▼ van de letter: bovenaan de lijst");
    await p.evaluate(() => { const b = document.querySelector('[data-pg="-1"]'); if (b) { document.querySelectorAll(".f").forEach((o) => o.classList.remove("f")); b.classList.add("f"); } }); await k("Enter"); await p.waitForTimeout(100);
    ok(await p.evaluate(() => document.querySelector(".f") && !!document.querySelector(".f").dataset.st), "▲ OK: vorige bladzijde, markering op een station"); }
  /* NS-stations: echte NS-borden */
  await p.goto(base + "hs_tv.html?app=1&v=borden"); await p.waitForSelector("[data-k]");
  await p.click('[data-k="ns"]'); await p.waitForSelector('[data-ab="A"]');
  ok(await p.locator('[data-ab="Z"]').count() === 1 && await p.locator("[data-k='ns'][aria-pressed='true']").count() === 1, "NS gekozen: letters van de NS-stations");
  await p.click('[data-ab="A"]'); const ns = await p.$$eval("[data-st]", (E) => E.map((e) => e.dataset.st));
  ok(JSON.stringify(ns) === '["ASD","ASN"]', "letter A: Amsterdam Centraal en Assen (geen buitenlandse stations)");
  ok(await p.locator('[data-l="w"]').count() === 0, "NS: geen ‘gewest’ als taal");
  await p.click('[data-st="ASN"]'); await p.click('[data-m="pq"]'); await p.click("[data-tp]");
  C = await S(); ok(C.k === "ns" && C.ns === "ASN" && C.nsn === "Assen" && C.t === "2", "NS: Assen, perronbord, spoor 2 met + ");
  await p.click('[data-l="nl"]'); await p.click("[data-go]"); await p.waitForURL(/hs_reisinformatie\.html/);
  const u2 = new URL(p.url()); ok(u2.searchParams.get("s") === "ASN" && u2.searchParams.get("n") === "Assen" && u2.searchParams.get("m") === "pq" && u2.searchParams.get("t") === "2" && u2.searchParams.get("tv") === "1" && !u2.searchParams.get("hs"), "Start: echt NS-bord (s=ASN, spoor 2, tv=1)");
  await p.goto(base + "hs_tv.html?app=1&v=borden"); await p.waitForSelector("[data-st]"); C = await S();
  ok(C.k === "ns" && await p.locator('[data-st="ASN"][aria-pressed="true"]').count() === 1, "terug in het kiesscherm: NS en Assen staan nog gekozen");
  await p.click('[data-k="hs"]'); await p.waitForSelector("[data-st]"); C = await S(); ok(C.k === "hs" && C.hs, "terug naar HS: het HS-station staat er nog");
  if (process.env.SHOTS) { await p.click('[data-k="ns"]'); await p.waitForTimeout(500); await p.screenshot({ path: "/tmp/tv-ns.png" }); }
  if (process.env.SHOTS) { await p.goto(base + "hs_tv.html?app=1&v=borden"); await p.waitForTimeout(800); await p.screenshot({ path: "/tmp/tv-kies.png" }); }
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
