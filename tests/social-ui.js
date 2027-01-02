// HS Social: app-opbouw. Nep-Worker met het testnet. Controleert: onderwerpen in groepen (met teller en "nieuw"), formaten-strip (4 voorbeelden, klikbaar),
// stappen Inhoud/Teksten/Delen (keuzes en teksten gescheiden), hashtags aan/uit, ongedaan maken en opnieuw, Alle formaten (4 downloads),
// Recent (na downloaden, terugzetten) en op de telefoon de drie tabbladen.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/social-ui.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."); const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const route = (ctx) => ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
  if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u) ? { ok: true, status: { type: "storing", at: "s25", mode: "ux", from: Date.now() - 36e5, nl: "Storing in Turnhout.", fr: "Dérangement." } } : { ok: true }) });
  return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
const init = () => { sessionStorage.setItem("hs_tok", "t"); if (!localStorage.getItem("hs_social1")) localStorage.setItem("hs_social1", JSON.stringify({ c: "stn", f: "pt", tl: "nl", o: { mat: { b: "tek" } } })); }; /* Materieel als tekening: de 3D-foto heeft een eigen test */
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), errs = [];
  // computer
  let ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); await ctx.addInitScript(init); await route(ctx);
  let p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(base + "hs_social.html"); await p.waitForFunction(() => document.querySelectorAll("#strip canvas").length === 4, null, { timeout: 15000 });
  const heads = await p.$$eval("#cats h3", (h) => h.map((x) => x.textContent)); ok(heads.join(",") === "Actueel,Het net,Mensen", "onderwerpen in groepen: " + heads.join(", "));
  ok(await p.$eval('[data-c="st"] .bd', (b) => b.textContent === "1").catch(() => false), "teller bij Storingen (1 actuele storing)");
  ok(await p.$$eval("#strip [data-sf]", (b) => b.length === 4 && b.some((x) => x.classList.contains("on"))), "formaten-strip met 4 voorbeelden, het gekozen formaat gemarkeerd");
  await p.click('#strip [data-sf="st"]'); await p.waitForTimeout(300); ok(await p.$eval("#cv", (c) => c.width === 1080 && c.height === 1920), "klik in de strip kiest Story 9:16");
  ok(await p.$("#opts select") !== null && await p.$("#opts textarea,#opts input:not([type=file]):not([type=checkbox])") === null && await p.$("#opts2 input,#opts2 textarea") !== null, "stap 1 keuzes, stap 2 teksten");
  // hashtags
  await p.click('#tags [data-tag="#trein"]'); ok(/#trein/.test(await p.$eval("#cap", (c) => c.value)), "hashtag #trein toegevoegd"); await p.click('#tags [data-tag="#trein"]'); ok(!/#trein/.test(await p.$eval("#cap", (c) => c.value)), "en weer weg");
  // ongedaan maken
  await p.click('[data-c="lin"]'); await p.waitForTimeout(700); await p.click('[data-c="mat"]'); await p.waitForTimeout(700);
  await p.click("#undo"); await p.waitForTimeout(300); ok(await p.$eval('[data-c="lin"]', (b) => b.classList.contains("on")), "ongedaan maken: terug naar Lijn op de kaart");
  await p.click("#redo"); await p.waitForTimeout(300); ok(await p.$eval('[data-c="mat"]', (b) => b.classList.contains("on")), "opnieuw: weer Materieel");
  // alle formaten
  const dls = []; p.on("download", (d) => dls.push(d.suggestedFilename())); await p.click("#dla"); await p.waitForTimeout(3000);
  ok(dls.length === 4 && dls.some((x) => /-sq-/.test(x)) && dls.some((x) => /-wd-/.test(x)), "Alle formaten: 4 PNG's (" + dls.join(", ") + ")");
  // recent
  await p.click('[data-c="cij"]'); await p.waitForTimeout(500); await p.click("#recb"); await p.waitForTimeout(200);
  ok(await p.$$eval("#rec [data-ri]", (b) => b.length >= 1), "Recent toont het gedownloade plaatje"); await p.click('#rec [data-ri="0"]'); await p.waitForTimeout(400);
  ok(await p.$eval('[data-c="mat"]', (b) => b.classList.contains("on")) && await p.$eval("#rec", (r) => r.hidden), "Recent zet het plaatje terug");
  await ctx.close();
  // telefoon
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await ctx.addInitScript(init); await route(ctx);
  p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(base + "hs_social.html"); await p.waitForFunction(() => window.READY, null, { timeout: 15000 }); await p.waitForTimeout(400);
  const vis = (sel) => p.$eval(sel, (e) => !!(e.offsetWidth || e.offsetHeight));
  ok(await vis("#mtab") && await vis("#cv") && !(await vis("#cats")), "telefoon: tabbladen onderaan, Bewerken toont het plaatje");
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "telefoon: niets steekt buiten beeld");
  const tab = async (m) => { await p.evaluate(() => scrollTo(0, 0)); const sel = '#mtab [data-m="' + m + '"]', top = await p.$eval(sel, (b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !e || b.contains(e) ? "" : (e.id || e.tagName) + " @" + Math.round(r.y) + "/" + innerHeight; });
    if (top) console.log("  (tabbalk bedekt door " + top + ")"); await p.$eval(sel, (b) => b.click()); await p.waitForTimeout(200); };
  console.log("  tabbalk: " + await p.evaluate(() => { const b = document.querySelector('#mtab [data-m="cat"]'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), cs = getComputedStyle(document.getElementById("mtab"));
    return "y " + Math.round(r.y) + "/" + innerHeight + ", vv " + Math.round(visualViewport.height) + "×" + Math.round(visualViewport.width) + " scale " + visualViewport.scale + ", bovenop: " + (e ? (b.contains(e) ? "tabbalk" : e.id || e.tagName) : "-") + ", " + cs.position + " z" + cs.zIndex + ", " + navigator.userAgent.match(/Chrome\/[\d.]+/); }));
  await tab("cat"); ok(await vis("#cats") && !(await vis("#cv")), "Onderwerp: tegels, geen plaatje");
  await p.click('[data-c="gr"]'); await p.waitForTimeout(400); ok(await vis("#cv") && await p.$eval('#mtab [data-m="edit"]', (b) => b.getAttribute("aria-pressed") === "true"), "onderwerp kiezen gaat naar Bewerken");
  await tab("share"); ok(await vis("#s3") && !(await vis("#s1")), "Delen: bijschrift en knoppen");
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})();
