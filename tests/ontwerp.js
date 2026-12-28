// Treinontwerp (HS-Diensten, alleen beheerder): lagen op het zijaanzicht, opslaan/verwijderen via ?hsontwerp, PNG/SVG.
// Nep-Worker; er gaat niets naar buiten. Lokaal: npm i playwright && npx playwright install chromium && node tests/ontwerp.js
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
  let LIST = [], POSTS = [], ROLE = "adm";
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true });
    await ctx.addInitScript((r) => { try { localStorage.removeItem("hs_ontwerp"); sessionStorage.setItem("hs_tok", "test-token"); if (r !== "adm") sessionStorage.setItem("hs_perm", JSON.stringify({ adm: false, fn: "co", pid: "HS-102", can: ["dienst", "tkchk", "uvbw", "mld", "stview"] })); } catch (e) {} }, ROLE);
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true, list: [], items: [] };
        if (/hsontwerp/.test(u)) { if (r.request().method() === "POST") { const x = JSON.parse(r.request().postData() || "{}"); POSTS.push(x);
            if (x.op === "save") { const d = Object.assign({}, x.d, { id: x.d.id || "o" + (POSTS.length + 1000), t: Date.now() }); LIST = [d].concat(LIST.filter((y) => y.id !== d.id)); b = { ok: true, d, list: LIST }; }
            else if (x.op === "del") { LIST = LIST.filter((y) => y.id !== x.id); b = { ok: true, list: LIST }; } }
          else b = { ok: true, list: LIST }; }
        else if (/check=/.test(u)) b = ROLE === "adm" ? { ok: true } : { ok: true, pid: "HS-102", fn: "co", nm: "Test" };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); p.on("dialog", (d) => d.accept()); return p; };
  for (const vp of [{ width: 1400, height: 900 }, { width: 400, height: 850 }]) {
    const tag = vp.width < 600 ? "telefoon" : "computer"; LIST = []; POSTS = [];
    const p = await mk(vp); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    ok(await p.locator('.t2[data-act="to"], .tl[data-act="to"]').count() > 0 && await p.locator('#sdn [data-act="to"]').count() === 1, tag + ": tegel én eigen tab Treinontwerp voor de beheerder");
    await p.evaluate(() => HSOntwerp.open()); await p.waitForTimeout(500);
    ok(await p.isVisible("#tod"), tag + ": venster open");
    ok(await p.evaluate(() => { const c = getComputedStyle(document.getElementById("tod"), "::backdrop"); return !c.backdropFilter || c.backdropFilter === "none"; }), tag + ": achtergrond zonder backdrop-filter (anders tekent Chrome de pagina erachter soms leeg)");
    ok(await p.locator("#tolys .toly").count() === 6 && /Bak/.test(await p.textContent("#tolys .toly:last-child")) && await p.locator("#tolys .toly:last-child [data-del]").count() === 0, tag + ": standaard 6 lagen, bak onderaan en vast");
    let s = await p.innerHTML("#topv");
    ok(/#e9ecf2/.test(s) && /#c8102e/.test(s) && /#1f4e8c/.test(s) && /#141b2c/.test(s), tag + ": standaard HS-kleurstelling in het voorbeeld");
    /* streep toevoegen en aanpassen */
    await p.click('#tod [data-add="band"]'); await p.waitForTimeout(150);
    ok(await p.locator("#tolys .toly").count() === 7 && await p.locator("#tolys .toly.on").first().textContent().then((t) => /Band/.test(t)), tag + ": streep toegevoegd bovenaan en gekozen");
    s = await p.innerHTML("#topv"); ok(/#ffc917/.test(s) && /#ff4136/.test(s), tag + ": nieuwe streep in het voorbeeld");
    await p.click('#toprop [data-seg="vl"][data-v="golf"]'); await p.waitForTimeout(150);
    ok(/ C/.test((await p.innerHTML("#topv")).split("#ffc917")[0].slice(-400)), tag + ": golf getekend met bochten");
    await p.click('#toprop [data-ci="1"]'); await p.click('#toprop [data-col="cs"][data-v="#1fd38a"]'); await p.waitForTimeout(150);
    ok(/#1fd38a/.test(await p.innerHTML("#topv")) && /#1fd38a/.test(await p.innerHTML("#tolys")) === false, tag + ": tweede streepkleur gewijzigd");
    await p.locator('#toprop [data-rng="h"]').fill("40"); await p.waitForTimeout(100);
    ok((await p.textContent("#toprop")).includes("Dikte 40"), tag + ": schuifje dikte");
    /* tekst */
    await p.click('#tod [data-add="tekst"]'); await p.locator('#toprop [data-txt]').fill("Rutledge <Express>"); await p.waitForTimeout(100);
    s = await p.innerHTML("#topv"); ok(/>Rutledge Express<\/text>/.test(s) && /font-style="italic"/.test(s), tag + ": tekst op de trein, zonder < en >");
    /* zichtbaarheid, volgorde, weg, ongedaan */
    await p.click('#tolys [data-eye="0"]'); await p.waitForTimeout(100); ok(!/Rutledge Express<\/text>/.test(await p.innerHTML("#topv")), tag + ": laag verbergen");
    await p.click('#tolys [data-eye="0"]'); await p.click('#tolys [data-dn="0"]'); await p.waitForTimeout(100);
    ok(/Band/.test(await p.textContent("#tolys .toly:nth-child(1)")) && /Tekst/.test(await p.textContent("#tolys .toly:nth-child(2)")), tag + ": laag naar achteren");
    const cnt = await p.locator("#tolys .toly").count(); await p.click('#tolys [data-del="1"]'); await p.waitForTimeout(100);
    ok(await p.locator("#tolys .toly").count() === cnt - 1, tag + ": laag weg");
    await p.click("#toundo"); await p.waitForTimeout(100); ok(await p.locator("#tolys .toly").count() === cnt, tag + ": ongedaan maken");
    /* treinsoort */
    await p.selectOption("#toty", "nimbus"); await p.waitForTimeout(150);
    ok(/C950 160/.test(await p.innerHTML("#topv")), tag + ": andere treinsoort (Nimbus, neus van een hogesnelheidstrein)");
    ok(await p.locator("#toalt .toalt").count() === 3, tag + ": zelfde ontwerp op drie andere soorten");
    /* opslaan, laden, verwijderen */
    await p.fill("#tonm", "Rutledge Express"); await p.click("#tosave"); await p.waitForTimeout(300);
    const sv = POSTS.filter((x) => x.op === "save").pop();
    ok(sv && sv.token === "test-token" && sv.d.nm === "Rutledge Express" && sv.d.ty === "nimbus" && sv.d.L.length === cnt && sv.d.L[sv.d.L.length - 1].k === "bak", tag + ": opgeslagen met naam, soort en lagen");
    ok(/Opgeslagen/.test(await p.textContent("#tostat")) && /Rutledge Express · Nimbus TGV/.test(await p.textContent("#tosel")), tag + ": in de lijst met ontwerpen");
    await p.click("#tonew"); await p.waitForTimeout(100); ok(await p.locator("#tolys .toly").count() === 6, tag + ": nieuw ontwerp = standaard");
    await p.selectOption("#tosel", sv.d.id || LIST[0].id); await p.waitForTimeout(100); ok(await p.inputValue("#tonm") === "Rutledge Express", tag + ": ontwerp weer openen");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#tod [data-dl="svg"]')]);
    const svgTxt = fs.readFileSync(await dl.path(), "utf8");
    ok(dl.suggestedFilename() === "treinontwerp-rutledge-express-nimbus.svg" && /@font-face\{font-family:"HSOntwerp"/.test(svgTxt) && /^<svg /.test(svgTxt), tag + ": SVG met ingebedde letter (" + dl.suggestedFilename() + ")");
    const [dp] = await Promise.all([p.waitForEvent("download"), p.click('#tod [data-dl="png"]')]);
    const png = fs.readFileSync(await dp.path()); ok(dp.suggestedFilename().endsWith(".png") && png.readUInt32BE(16) === 2400 && png.readUInt32BE(20) === 680, tag + ": PNG 2400 × 680");
    await p.click("#todel"); await p.waitForTimeout(300); ok(POSTS.some((x) => x.op === "del") && !LIST.length, tag + ": verwijderen");
    const ow = await p.evaluate(() => { const d = document.getElementById("tod"); return d.scrollWidth - d.clientWidth; });
    ok(ow <= 2, tag + ": past in de breedte");
    ok(!p.errs.length, tag + ": geen fouten " + p.errs.join(" | "));
    if (process.env.SHOT) await p.screenshot({ path: "/tmp/ontwerp-" + tag + ".png" });
    await p.context().close();
  }
  /* personeel: niet tonen */
  ROLE = "co"; const q = await mk({ width: 1400, height: 900 }); await q.goto(base + "hs_diensten.html"); await q.waitForTimeout(1500);
  ok(!(await q.locator('[data-act="to"]').evaluateAll((L) => L.some((e) => e.offsetParent !== null))), "conducteur: geen Treinontwerp");
  await q.evaluate(() => HSOntwerp.open()); ok(!(await q.locator("#tod").count()), "conducteur: venster gaat niet open");
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
