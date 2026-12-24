// HS Social: categorie Promotie (ontwerp B, kaart met beeld). Nep-Worker met het testnet (met treinseries en een concept-dienstregeling).
// Tekent elke soort (nieuwe functie, HS-net, actie) in post 4:5 en story 9:16, in NL/FR/DE, en controleert: geen fouten, er staat iets op het plaatje,
// de HS-net-keuzes komen uit HS Net, de actie gebruikt alleen wat is ingevuld, en de eigen foto wordt niet bewaard.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/social-promo.js   (SHOTS=map voor schermafdrukken)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), SHOTS = process.env.SHOTS || "";
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
let ic = 2; NET.ln.forEach((l) => { if (!l.bus) l.nr = String(ic += 3); });
const nx = JSON.parse(JSON.stringify(NET)); delete nx.nx; nx.ln[0].tt.wk.f = 15; nx.d = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10); NET.nx = nx;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.addInitScript(() => { sessionStorage.setItem("hs_tok", "t"); if (!localStorage.getItem("hs_social1")) localStorage.setItem("hs_social1", JSON.stringify({ c: "pr", f: "pt", tl: "nl", o: {} })); });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
    if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u) ? { ok: true, status: { type: "operationeel" } } : { ok: true }) });
    return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::/.test(m.text())) errs.push(m.text()); });
  await p.goto(base + "hs_social.html"); await p.waitForFunction(() => document.querySelector("#o_s"), null, { timeout: 15000 }); await p.waitForTimeout(400);
  ok(await p.$eval('[data-c="pr"]', (b) => b.classList.contains("on")), "categorie Promotie staat in de lijst");
  const ink = () => p.evaluate(() => { const c = document.getElementById("cv"), D = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let w = 0, r = 0;
    for (let i = 0; i < D.length; i += 4 * 17) { if (D[i] > 230 && D[i + 1] > 230 && D[i + 2] > 230) w++; if (D[i] > 230 && D[i + 1] < 90 && D[i + 2] < 80) r++; } return { w, r, cw: c.width, ch: c.height }; });
  const pick = async (k, v) => { await p.selectOption("#o_" + k, v); await p.waitForTimeout(250); };
  const shot = async (nm) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await (await p.$("#cv")).screenshot({ path: path.join(SHOTS, nm + ".png") }); } };
  // 1. nieuwe functie
  const feats = await p.$$eval("#o_f option", (o) => o.map((x) => x.value));
  ok(feats.includes("dm") && feats.includes("nr") && feats.includes("own"), "recente functies in de keuzelijst: " + feats.join(", "));
  for (const f of ["dm", "nr", "mk"]) { await pick("f", f); const q = await ink(); ok(q.w > 300, "functie " + f + ": plaatje getekend (" + q.cw + "×" + q.ch + ")"); await shot("functie-" + f); }
  ok(/Kleine stations|nummer|waar/.test(await p.$eval("#cap", (c) => c.value)), "bijschrift met de titel van de functie");
  // 2. HS-net
  await pick("s", "net"); const nets = await p.$$eval("#o_n option", (o) => o.map((x) => x.textContent));
  ok(nets.some((t) => /Nieuwe dienstregeling/.test(t)), "HS-net: nieuwe dienstregeling uit de concept-dienstregeling");
  ok(nets.some((t) => /rijdt vaker/.test(t)), "HS-net: lijn die vaker rijdt (uit HS Net)");
  ok(nets.some((t) => /eigen nummer/.test(t)), "HS-net: treinseries");
  const nv = await p.$$eval("#o_n option", (o) => o.map((x) => x.value));
  for (const v of nv.slice(0, 3)) { await pick("n", v); ok((await ink()).w > 200, "HS-net " + v + ": plaatje getekend"); await shot("net-" + v); }
  // 2b. nieuwe dienstregeling: folder met het echte HS-net rond een station
  await pick("s", "ndr");
  ok(await p.$eval("#o_dd", (i) => i.value) === NET.nx.d, "dienstregeling: datum uit de concept-dienstregeling (" + NET.nx.d + ")");
  const sts = await p.$$eval("#o_ds option", (o) => o.map((x) => x.textContent)), sel0 = await p.$eval("#o_ds", (s) => s.selectedOptions[0].textContent);
  ok(sts.length > 3 && /Adlersteen C/.test(sel0), "dienstregeling: station in het kaartje, standaard " + sel0);
  const yel = () => p.evaluate(() => { const c = document.getElementById("cv"), D = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let y = 0, wm = 0; for (let i = 0; i < D.length; i += 4 * 13) { if (D[i] > 230 && D[i + 1] > 180 && D[i + 1] < 215 && D[i + 2] < 60) y++; } return y; });
  for (const k of ["jr", "hj"]) { await pick("dk", k); for (const f of ["pt", "st", "wd"]) { await p.click('[data-f="' + f + '"]'); await p.waitForTimeout(250); const q = await ink(); ok(q.w > 300 && q.r > 30, "dienstregeling " + k + " " + f + ": folder, label en kaartje getekend"); await shot("dienstregeling-" + k + "-" + f); } }
  await pick("dk", "jr"); await p.click('[data-f="pt"]'); await p.waitForTimeout(250); ok((await yel()) > 40, "dienstregeling jaarlijks: jaartal in HS-geel");
  ok(/Nieuwe dienstregeling 20\d\d/.test(await p.$eval("#cap", (c) => c.value)), "dienstregeling: bijschrift met het jaar");
  await pick("wv", "aan"); ok((await ink()).w > 300, "dienstregeling: met 'Wat verandert er?' uit HS Net"); await shot("dienstregeling-wv");
  await pick("ds", (await p.$$eval("#o_ds option", (o) => o.map((x) => x.value)))[3]); ok((await ink()).w > 300, "dienstregeling: ander station in het kaartje");
  for (const tl of ["fr", "de"]) { await p.click('#tl [data-t="' + tl + '"]'); await p.waitForTimeout(250); ok((await ink()).w > 300, "dienstregeling " + tl + ": getekend"); await shot("dienstregeling-" + tl); }
  const capDe = await p.evaluate(() => TPL.pr.cap()); ok(/Neuer Fahrplan|fährt die HE/.test(capDe), "dienstregeling DE: Duitse tekst (" + capDe.slice(0, 40) + ")");
  await p.click('#tl [data-t="nl"]'); await p.waitForTimeout(200);
  // 3. actie: alleen wat is ingevuld
  await pick("s", "ac"); await pick("th", "kerst");
  await p.fill("#o_ti", "Thuis met Kerst"); await p.fill("#o_bd", "Gratis"); await p.fill("#o_bt", "Eerste en tweede Kerstdag"); await p.fill("#o_pe", "24–26 december"); await p.fill("#o_tx", "Testtekst voor de actie."); await p.waitForTimeout(250);
  let q = await ink(); ok(q.r > 50, "actie: rode knop en Kerst-kaart getekend"); await shot("actie-kerst-post");
  ok(/Thuis met Kerst: Testtekst voor de actie\. \(24–26 december\)/.test(await p.$eval("#cap", (c) => c.value)), "actie: bijschrift uit wat is ingevuld");
  await p.click('[data-f="st"]'); await p.waitForTimeout(250); q = await ink(); ok(q.cw === 1080 && q.ch === 1920 && q.w > 300, "story 9:16 getekend"); await shot("actie-kerst-story");
  await pick("kn", "geen"); await pick("th", "zomer"); await shot("actie-zomer-story");
  // talen
  for (const tl of ["fr", "de"]) { await p.click('#tl [data-t="' + tl + '"]'); await p.waitForTimeout(250); await pick("s", "fn"); ok((await ink()).w > 200, "taal " + tl + ": plaatje getekend"); await shot("functie-" + tl); }
  const capFr = await p.evaluate(() => { S.tl = "fr"; return TPL.pr.cap(); }); ok(/#CFH/.test(capFr) && /Petites gares|numéro|Voyez/.test(capFr), "FR: Franse tekst en #CFH");
  // eigen foto wordt niet bewaard
  ok(!/blob:|data:image/.test(await p.evaluate(() => localStorage.getItem("hs_social1") || "")), "eigen foto en beeld staan niet in de opslag");
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})();
