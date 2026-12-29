// Grensborden (HS-Diensten, alleen beheerder): klassiek emaille, boven doorgestreept merk, onder het merk dat begint, PNG/SVG.
// Nep-Worker; er gaat niets naar buiten. Lokaal: npm i playwright && npx playwright install chromium && node tests/grensbord.js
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
  const mk = async (vp, role) => {
    const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true });
    await ctx.addInitScript((r) => { try { localStorage.removeItem("hs_grens"); sessionStorage.setItem("hs_tok", "test-token"); if (r !== "adm") sessionStorage.setItem("hs_perm", JSON.stringify({ adm: false, fn: "co", pid: "HS-102", can: ["dienst", "tkchk", "uvbw", "mld", "stview"] })); } catch (e) {} }, role);
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true, list: [], items: [] }; if (/check=/.test(u)) b = role === "adm" ? { ok: true } : { ok: true, pid: "HS-102", fn: "co", nm: "Test" };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  /* beheerder */
  let p = await mk({ width: 1400, height: 900 }, "adm"); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
  ok(await p.locator('[data-act="gb"]').count() > 0, "beheerder: tegel Grensborden zichtbaar");
  await p.evaluate(() => HSGrens.open()); await p.waitForTimeout(900);
  ok(await p.isVisible("#grd"), "venster open");
  let st = await p.evaluate(() => HSGrens._state()); ok(st.a === "hs" && st.b === "SHB", "standaard: HS houdt op, SHB begint");
  let s = await p.evaluate(() => HSGrens._svg(true).s);
  ok((s.match(/<path d="M[^"]*Z" fill="#f2efe6"/g) || []).length === 2, "twee ruiten, crème emaille");
  ok((s.match(/<line /g) || []).length === 2, "één doorstreping (alleen het bovenste bord)");
  ok(/>SHB</.test(s) && /<rect [^>]*rx=/.test(s), "SHB in een ovaal");
  ok(/HSGrens;src:url\(data:font\/woff2;base64,/.test(s), "SVG bevat de letter zelf");
  ok(!/#ff4136|#4d7cff/.test(s), "klassiek: alleen zwart op crème, geen kleur");
  await p.selectOption("#grb", "CFN"); await p.waitForTimeout(200);
  s = await p.evaluate(() => HSGrens._svg(true).s); ok(/>CFN</.test(s) && /<circle [^>]*fill="none"/.test(s), "CFN in een cirkel");
  ok(await p.evaluate(() => [...document.querySelectorAll("#grb option")].every((o) => !/^(CFH|HE)$/.test(o.value))), "CFH en HE geen eigen merk (zijn de HS)");
  await p.selectOption("#grb", "HS"); await p.waitForTimeout(150); await p.click('#grd [data-hl="HE"]'); await p.waitForTimeout(150);
  s = await p.evaluate(() => HSGrens._svg(true).s); ok(/>HE</.test(s), "HS-letters in het Duits: HE");
  await p.selectOption("#grb", "CFN"); await p.waitForTimeout(150);
  await p.click('[data-gr="wis"]'); await p.waitForTimeout(200); st = await p.evaluate(() => HSGrens._state());
  ok(st.a === "CFN" && st.b === "hs", "omdraaien: andere kant van de grens");
  await p.selectOption("#gra", "eigen"); await p.waitForTimeout(150); await p.fill("#grea", "snh"); await p.waitForTimeout(200);
  s = await p.evaluate(() => HSGrens._svg(true).s); ok(/>SNH</.test(s), "eigen tekst, in hoofdletters");
  await p.click('#grd [data-gn="a"]'); await p.waitForTimeout(150); s = await p.evaluate(() => HSGrens._svg(true).s);
  ok((s.match(/fill="#f2efe6"/g) || []).length === 1 && (s.match(/<line /g) || []).length === 2, "alleen het bovenste bord");
  await p.click('#grd [data-gp="0"]'); await p.waitForTimeout(150); s = await p.evaluate(() => HSGrens._svg(true).s);
  ok(!/fill="#2f3a30"/.test(s), "zonder paal");
  await p.click('#grd [data-gn="2"]'); await p.click('#grd [data-gp="1"]'); await p.waitForTimeout(300);
  const [dlp] = await Promise.all([p.waitForEvent("download"), p.click('[data-gr="png"]')]);
  ok(/^grensbord-snh-hs\.png$/.test(dlp.suggestedFilename()), "PNG downloaden (" + dlp.suggestedFilename() + ")");
  const fp = await dlp.path(), buf = fs.readFileSync(fp); ok(buf.readUInt32BE(16) >= 1200, "PNG groot (" + buf.readUInt32BE(16) + " px breed)");
  if (process.env.SHOT) { await p.selectOption("#gra", "hs"); await p.selectOption("#grb", "SHB"); await p.waitForTimeout(400); await p.screenshot({ path: "/tmp/grensbord.png" }); }
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem("hs_grens")).paal === "1"), "keuze onthouden op dit apparaat");
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* conducteur ziet het niet */
  p = await mk({ width: 400, height: 850 }, "co"); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
  ok(await p.locator('[data-act="gb"]:visible').count() === 0, "conducteur: geen tegel Grensborden");
  await p.evaluate(() => HSGrens.open()); await p.waitForTimeout(300); ok(!(await p.isVisible("#grd").catch(() => false)), "conducteur: venster gaat niet open");
  ok(!p.errs.length, "conducteur: geen fouten " + p.errs.join(" | ")); await p.context().close();
  await browser.close(); srv.close();
  console.log((n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
