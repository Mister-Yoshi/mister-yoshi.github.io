// HS Ticketing: kaartjes die alleen een link zijn (bv. Zwitsers, ticketcontrol.ch?ID=…) en gewone links.
// De scanner leest ze, opent niets zelf en bewaart niets. Lokaal: node tests/scanlink.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("hs_tok", "test-token"); } catch (e) {} });
  const OUT = []; await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { OUT.push(r.request().url()); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); let pops = 0; ctx.on("page", () => pops++);
  await p.goto(base + "hs_qr_ticketing_styled.html"); await p.waitForTimeout(800);
  const scan = async (t) => { OUT.length = 0; await p.evaluate((t) => handle(t), t); await p.waitForTimeout(300); return { t: await p.textContent("#sres"), h: await p.innerHTML("#sres") }; };

  let r = await scan("https://www.ticketcontrol.ch?ID=123456789012345");
  ok(/Online controleren/.test(r.t) && /Zwitsers OV-kaartje/.test(r.t) && /Zwitserland/.test(r.t), "ticketcontrol.ch: herkend als Zwitsers kaartje, oordeel Online controleren");
  ok(/123456789012345/.test(r.t) && /ticketcontrol\.ch/.test(r.t), "controlenummer en site zichtbaar");
  ok(await p.locator('#sres .res.warn').count() === 1 && await p.locator('#sres .res.ok, #sres .res.bad').count() === 0, "geen verzonnen groen of rood");
  const a = p.locator("#sres a.lkbtn"); ok(await a.count() === 1 && await a.getAttribute("href") === "https://www.ticketcontrol.ch/?ID=123456789012345" && /noopener/.test(await a.getAttribute("rel")) && await a.getAttribute("target") === "_blank", "knop naar ticketcontrol.ch (nieuw tabblad, noopener)");
  ok(pops === 0 && !OUT.some((u) => /ticketcontrol/.test(u)), "scanner opent of vraagt zelf niets bij ticketcontrol.ch");
  r = await scan("https://ticketcontrol.ch/?id=987"); ok(/987/.test(r.t) && /Zwitsers/.test(r.t), "ook zonder www en met kleine id");

  r = await scan("https://example.com/winactie?x=1");
  ok(/Link, geen kaartje/.test(r.t) && /example\.com/.test(r.t) && await p.locator("#sres a.lkbtn").count() === 1, "gewone https-link: Link, geen kaartje, met site en knop");
  r = await scan("http://example.org/a"); ok(/Link, geen kaartje/.test(r.t) && await p.locator("#sres a.lkbtn").count() === 0, "http-link: geen knop");
  r = await scan('https://x.test/"><img src=x onerror=alert(1)>'); ok(!/<img/.test(r.h), "rare tekens worden niet als HTML gezien");
  r = await scan("javascript:alert(1)"); ok(!/Link, geen kaartje/.test(r.t) && await p.locator("#sres a.lkbtn").count() === 0, "javascript: is geen link");
  r = await scan("Gewone tekst"); ok(/Geen kaartje|Pas un billet|Kan|Onleesbaar|Illisible/.test(r.t) && !/Link, geen kaartje/.test(r.t), "gewone tekst blijft geen kaartje");

  await p.click("#tb-scan").catch(() => {}); await p.evaluate(() => handle("https://www.ticketcontrol.ch?ID=260000000000001")); await p.waitForTimeout(300); await p.locator("#sres").screenshot({ path: "/tmp/scanlink.png" });
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs[0] : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
