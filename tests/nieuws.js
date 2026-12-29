// HS Nieuws: pagina hs_nieuws.html (berichten uit de Worker + werkzaamheden/reisinformatie uit HS Net, één taal) en
// de tegel Nieuwsberichten in HS-Diensten (alleen beheerder: schrijven, publiceren, plaatje). Nep-Worker.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/nieuws.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = JSON.parse(JSON.stringify(NETJ.net || NETJ));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const now = Date.now();
NET.plan = [{ id: "pinfo", type: "info", from: now - 864e5, until: now + 5 * 864e5, nl: "Reisinformatie – Feestdagen\n\nHet kan drukker zijn in de trein.", fr: "Infos voyageurs – Fêtes\n\nLes trains peuvent être plus fréquentés.", de: "Reiseinformation – Feiertage\n\nDie Züge können voller sein." },
  { id: "poud", type: "info", from: now - 60 * 864e5, until: now - 40 * 864e5, nl: "Oud bericht" }];
let LIST = [{ id: "h1", s: "pers", d: "2026-12-16", top: 1, nl: { k: "Noord en Zuid sluiten aan", x: "Sinds 16 december rijdt de HS in zes gewesten.\n\nDuits wordt de derde taal." }, fr: { k: "Le Nord et le Sud rejoignent la CFH", x: "Depuis le 16 décembre." } },
  { id: "n2", s: "nieuw", d: "2026-12-25", nl: { k: "Kaartjesautomaten op de stations", x: "Op alle grote stations." } }];
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const mk = async (opt) => { opt = opt || {};
    const ctx = await browser.newContext({ viewport: opt.vp || { width: 1200, height: 900 }, acceptDownloads: true });
    await ctx.addInitScript((o) => { try { if (o.lang) localStorage.setItem("hsstart4", JSON.stringify(o.lang)); localStorage.removeItem("hs_nieuws_c"); if (o.adm != null) { sessionStorage.setItem("hs_tok", "test-token"); if (!o.adm) sessionStorage.setItem("hs_perm", JSON.stringify({ adm: false, fn: "co", pid: "HS-102", can: ["dienst"] })); } } catch (e) {} }, opt);
    const posts = [];
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true, list: [], items: [] };
        if (/hsnieuws/.test(u)) { if (opt.down) return r.fulfill({ status: 502, body: "x", headers: { "access-control-allow-origin": "*" } });
          if (r.request().method() === "POST") { const j = JSON.parse(r.request().postData()); posts.push(j); if (j.op === "save") { const d = Object.assign({ id: j.d.id || "nieuw1" }, j.d); LIST = [d].concat(LIST.filter((x) => x.id !== d.id)); b = { ok: true, d, list: LIST }; } else if (j.op === "del") { LIST = LIST.filter((x) => x.id !== j.id); b = { ok: true, list: LIST }; } }
          else b = { ok: true, list: LIST }; }
        else if (/hsnet/.test(u)) b = { ok: true, net: NET };
        else if (/check=/.test(u)) b = opt.adm ? { ok: true } : { ok: true, pid: "HS-102", fn: "co", nm: "Test" };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.posts = posts; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  /* 1. pagina in het Nederlands */
  let p = await mk(); await p.goto(base + "hs_nieuws.html"); await p.waitForTimeout(2500);
  ok(/Noord en Zuid sluiten aan/.test(await p.textContent(".hero")), "uitgelicht bericht bovenaan");
  const items = await p.$$eval(".it h3", (a) => a.map((x) => x.textContent));
  ok(items.includes("Kaartjesautomaten op de stations") && items.includes("Reisinformatie – Feestdagen"), "berichten + reisinformatie uit HS Net (" + items.join(" | ") + ")");
  ok(!items.some((t) => /Oud bericht/.test(t)), "oude berichten uit HS Net niet meer");
  ok(/uit HS Net/.test(await p.textContent("main")), "bron uit HS Net vermeld");
  await p.click('.fl [data-f="info"]'); await p.waitForTimeout(150);
  ok((await p.$$eval(".it h3", (a) => a.map((x) => x.textContent))).join() === "Reisinformatie – Feestdagen", "filter Reisinformatie");
  await p.click('.fl [data-f=""]'); await p.click(".hero"); await p.waitForTimeout(200);
  ok(/#h1$/.test(p.url()) && (await p.$$eval(".art .tx p", (a) => a.length)) === 2, "bericht openen: eigen link, alinea's");
  await p.click("[data-back]"); await p.waitForTimeout(150); ok(await p.locator(".hero").count() === 1, "terug naar alle nieuws");
  ok(!p.errs.length, "NL: geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 2. Frans en Duits: één taal, terugvallen met melding */
  p = await mk({ lang: { nl: false, fr: true } }); await p.goto(base + "hs_nieuws.html"); await p.waitForTimeout(2500);
  ok(/Le Nord et le Sud/.test(await p.textContent(".hero")) && /Actualités CFH/.test(await p.textContent("h1")), "Frans: Franse tekst en titel");
  ok(!/Noord en Zuid/.test(await p.textContent("main")), "Frans: geen Nederlandse kop als er een Franse is");
  await p.goto(base + "hs_nieuws.html#n2"); await p.waitForTimeout(1500);
  ok(/Disponible uniquement en néerlandais/.test(await p.textContent(".art")), "Frans: melding als het bericht alleen in het Nederlands is");
  await p.context().close();
  p = await mk({ lang: { nl: true, fr: false, de: true } }); await p.goto(base + "hs_nieuws.html"); await p.waitForTimeout(2500);
  ok(/HE Aktuell/.test(await p.textContent("h1")) && /Reiseinformation – Feiertage/.test(await p.textContent("main")), "Duits: titel en Duitse reisinformatie");
  ok(!p.errs.length, "DE: geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 3. Worker niet bereikbaar: HS Net-berichten blijven, geen verzonnen nieuws */
  p = await mk({ down: 1 }); await p.goto(base + "hs_nieuws.html"); await p.waitForTimeout(2500);
  ok(/Feestdagen/.test(await p.textContent("main")) && !/Noord en Zuid/.test(await p.textContent("main")), "Worker weg: alleen wat uit HS Net komt");
  await p.context().close();
  /* 4. HS-Diensten: beheerder schrijft en publiceert */
  p = await mk({ adm: true, vp: { width: 1400, height: 900 } }); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
  ok(await p.locator('[data-act="nw"]').count() > 0, "beheerder: tegel Nieuwsberichten");
  await p.evaluate(() => HSNieuwsEd.open()); await p.waitForTimeout(800);
  ok((await p.$$eval("#nwl .li", (a) => a.length)) === 2, "bestaande berichten in de lijst");
  await p.click('#nwl [data-nwid=""]'); await p.waitForTimeout(150);
  await p.click('#nwd [data-s="net"]'); await p.fill("#nwk", "Dienstregeling 2027"); await p.fill("#nwx", "Wat er verandert.\n\nMeer treinen."); await p.waitForTimeout(150);
  ok(JSON.parse(await p.evaluate(() => localStorage.getItem("hs_nieuws_c"))).nl.k === "Dienstregeling 2027", "concept op dit apparaat");
  await p.click('#nwd [data-tab="fr"]'); await p.fill("#nwk", "Horaire 2027"); await p.waitForTimeout(100);
  const [d1] = await Promise.all([p.waitForEvent("download"), p.click('#nwd [data-nw="png"]')]);
  const b1 = fs.readFileSync(await d1.path()); ok(b1.readUInt32BE(16) === 1080 && b1.readUInt32BE(20) === 1080, "plaatje 1:1 (1080×1080)");
  const [d2] = await Promise.all([p.waitForEvent("download"), p.click('#nwd [data-nw="pngs"]')]);
  const b2 = fs.readFileSync(await d2.path()); ok(b2.readUInt32BE(20) === 1920, "verhaal 9:16 (1080×1920)");
  await p.click('#nwd [data-nw="pub"]'); await p.waitForTimeout(400);
  const ps = p.posts.filter((x) => x.op === "save")[0]; ok(ps && ps.token === "test-token" && ps.d.s === "net" && ps.d.nl.k === "Dienstregeling 2027" && ps.d.fr.k === "Horaire 2027" && !ps.d.de, "publiceren: soort, NL en FR, lege taal niet mee");
  ok(!(await p.evaluate(() => localStorage.getItem("hs_nieuws_c"))), "na publiceren: concept weg");
  ok((await p.$$eval("#nwl .li", (a) => a.length)) === 3, "nieuw bericht in de lijst");
  await p.click('#nwd [data-nw="del"]'); await p.waitForTimeout(100); ok(!p.posts.some((x) => x.op === "del"), "verwijderen vraagt eerst bevestiging");
  await p.click('#nwd [data-nw="del"]'); await p.waitForTimeout(300); ok(p.posts.some((x) => x.op === "del"), "tweede keer: verwijderd");
  if (process.env.SHOT) { await p.click('#nwl .li >> nth=0'); await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/nieuws-ed.png" }); }
  ok(!p.errs.length, "Diensten: geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 5. conducteur: geen tegel om te schrijven, wel de pagina */
  p = await mk({ adm: false, vp: { width: 400, height: 850 } }); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
  ok(await p.locator('[data-act="nw"]:visible').count() === 0, "conducteur: geen tegel Nieuwsberichten");
  await p.evaluate(() => HSNieuwsEd.open()); await p.waitForTimeout(200); ok(!(await p.isVisible("#nwd").catch(() => false)), "conducteur: venster gaat niet open");
  await p.context().close();
  if (process.env.SHOT) { p = await mk({ vp: { width: 430, height: 932 } }); await p.goto(base + "hs_nieuws.html"); await p.waitForTimeout(2500); await p.screenshot({ path: "/tmp/nieuws.png", fullPage: true }); await p.context().close(); }
  await browser.close(); srv.close();
  console.log((n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
