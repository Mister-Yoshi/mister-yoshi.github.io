// Achtergronden (HS-Diensten, iedereen met een login): stijl A "Perron", formaten, treinen (ook eigen ontwerpen), kleur, tekst, PNG.
// Nep-Worker; er gaat niets naar buiten. Lokaal: npm i playwright && npx playwright install chromium && node tests/achtergrond.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const LIST = [{ id: "o1", nm: "Rutledge Express", ty: "icng", L: [{ k: "bak", v: 1, c: "#1fd38a" }] }];
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const mk = async (vp, role) => {
    const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true });
    await ctx.addInitScript((r) => { try { localStorage.removeItem("hs_achtergrond"); sessionStorage.setItem("hs_tok", "test-token"); if (r !== "adm") sessionStorage.setItem("hs_perm", JSON.stringify({ adm: false, fn: "co", pid: "HS-102", can: ["dienst", "tkchk", "uvbw", "mld", "stview"] })); } catch (e) {} }, role);
    let posts = 0;
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true, list: [], items: [] };
        if (/hsontwerp/.test(u)) { if (r.request().method() === "POST") posts++; b = { ok: true, list: LIST }; }
        else if (/check=/.test(u)) b = role === "adm" ? { ok: true } : { ok: true, pid: "HS-102", fn: "co", nm: "Test" };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.posts = () => posts; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  for (const [vp, role] of [[{ width: 1400, height: 900 }, "adm"], [{ width: 400, height: 850 }, "co"]]) {
    const tag = (vp.width < 600 ? "telefoon" : "computer") + " (" + (role === "adm" ? "beheerder" : "conducteur") + ")";
    const p = await mk(vp, role); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    ok(await p.locator('[data-act="ag"]').count() > 0, tag + ": tegel Achtergronden zichtbaar");
    await p.evaluate(() => HSAchtergrond.open()); await p.waitForTimeout(1200);
    ok(await p.isVisible("#agd"), tag + ": venster open");
    const pv = await p.evaluate(() => { const c = document.getElementById("agpv"); return { w: c.width, h: c.height }; });
    ok(pv.h > pv.w && pv.w > 300, tag + ": voorbeeld staand (telefoon)");
    ok(await p.locator('#agt [data-tr="nimbus"][aria-pressed="true"]').count() === 1, tag + ": standaard Nimbus TGV gekozen");
    ok(await p.locator('#agdz [data-tr="d:o1"]').count() === 1, tag + ": eigen ontwerp uit Treinontwerp in de lijst");
    /* SVG van de achtergrond: logo, streep, trein zonder lucht/perron, eigen kleur */
    let s = await p.evaluate(() => HSAchtergrond._build(1080, 2400));
    ok(/#ff4136/.test(s) && /#4d7cff/.test(s) && /#a5a8ab/.test(s), tag + ": logo en driekleurige streep");
    ok(!/fill="url\(#ag0s\)"/.test(s) && !/fill="#0e1630"/.test(s), tag + ": trein zonder lucht en perron (kaal)");
    await p.click('#agt [data-tr="sng"]'); await p.click('#agdz [data-tr="d:o1"]'); await p.waitForTimeout(400);
    ok(JSON.stringify(await p.evaluate(() => HSAchtergrond._state().tr)) === '["nimbus","sng","d:o1"]', tag + ": drie treinen gekozen, op volgorde");
    s = await p.evaluate(() => HSAchtergrond._build(1080, 2400));
    ok((s.match(/viewBox="-2410 20 3610 340"/g) || []).length === 3 && /#1fd38a/.test(s), tag + ": drie treinen getekend, met de eigen kleur");
    await p.click('#agt [data-tr="icng"]'); await p.waitForTimeout(300);
    ok(JSON.stringify(await p.evaluate(() => HSAchtergrond._state().tr)) === '["sng","d:o1","icng"]', tag + ": vierde trein schuift de eerste eruit (max 3)");
    await p.click('#agt [data-tr="sng"]'); await p.click('#agdz [data-tr="d:o1"]'); await p.click('#agt [data-tr="icng"]'); await p.waitForTimeout(300);
    ok(JSON.stringify(await p.evaluate(() => HSAchtergrond._state().tr)) === '["icng"]', tag + ": laatste trein blijft altijd staan");
    /* treinen blijven binnen het beeld en onder het logo */
    const geo = await p.evaluate(() => { const r = []; for (const [w, h] of [[1080, 2400], [1920, 1080], [3840, 2160]]) for (const k of [["nimbus"], ["nimbus", "sng", "tgvd"]]) { HSAchtergrond._state().tr = k;
      const s = HSAchtergrond._build(w, h), ys = [...s.matchAll(/<svg x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)" viewBox="-2410 20 3610 340"/g)].map((m) => ({ x: +m[1], y: +m[2], hh: +m[4] })), lg = /<svg x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" viewBox="0 0 48 30"/.exec(s);
      r.push({ w, h, n: k.length, ok: ys.length === k.length && ys.every((t) => t.x <= 0 && t.y + t.hh * (322 - 20) / 340 <= h && t.y + t.hh * (70 - 20) / 340 > +lg[1] + +lg[2]) }); } HSAchtergrond._state().tr = ["icng"]; return r; });
    ok(geo.every((g) => g.ok), tag + ": treinen rijden links het beeld uit, binnen beeld en onder het logo (telefoon, pc, 4K; 1 en 3 treinen)");
    /* kleur en tekst */
    await p.click('#agk [data-k="licht"]'); await p.waitForTimeout(200);
    ok(/#d7dde9/.test(await p.evaluate(() => HSAchtergrond._build(1080, 2400))), tag + ": kleur Licht");
    await p.click('#agx [data-tx="fr"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => HSAchtergrond._state().tx) === "fr", tag + ": tekst CFH gekozen");
    /* Dit scherm: echte pixels van het apparaat (schermpunten × devicePixelRatio) */
    const scr = await p.evaluate(() => [Math.round(screen.width * devicePixelRatio), Math.round(screen.height * devicePixelRatio)]);
    ok(new RegExp("Dit scherm " + scr[0] + "×" + scr[1]).test(await p.textContent('#agf [data-f="scr"]')), tag + ": formaat ‘Dit scherm’ " + scr.join("×"));
    await p.click('#agf [data-f="scr"]'); await p.waitForTimeout(500);
    ok(new RegExp(scr[0] + " × " + scr[1]).test(await p.textContent("#agsz")), tag + ": Dit scherm gekozen");
    await p.click('#agf [data-f="mac"]'); await p.waitForTimeout(400);
    ok(/2560 × 1664/.test(await p.textContent("#agsz")), tag + ": formaat Mac 2560×1664");
    /* pc-formaat: liggend voorbeeld */
    await p.click('#agf [data-f="fhd"]'); await p.waitForTimeout(800);
    const pv2 = await p.evaluate(() => { const c = document.getElementById("agpv"); return { w: c.width, h: c.height }; });
    ok(pv2.w > pv2.h && Math.abs(pv2.w / pv2.h - 16 / 9) < 0.01, tag + ": pc-voorbeeld liggend 16:9");
    ok(/1920 × 1080/.test(await p.textContent("#agsz")), tag + ": formaat staat erbij");
    /* voorbeeld is echt getekend (niet leeg) */
    const px = await p.evaluate(() => { const c = document.getElementById("agpv"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let u = new Set(); for (let i = 0; i < d.length; i += 4 * 97) u.add(d[i] + "," + d[i + 1] + "," + d[i + 2]); return u.size; });
    ok(px > 50, tag + ": voorbeeld getekend (" + px + " kleuren)");
    /* PNG downloaden in het echte formaat */
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }), p.click("#agdl")]);
    const f = await dl.path(), buf = fs.readFileSync(f);
    ok(dl.suggestedFilename() === "hs-achtergrond-fhd-1920x1080.png" && buf.readUInt32BE(16) === 1920 && buf.readUInt32BE(20) === 1080, tag + ": PNG 1920×1080 gedownload");
    /* keuze bewaard op dit apparaat, niets naar de Worker */
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem("hs_achtergrond")));
    ok(st.f === "fhd" && st.k === "licht" && st.tx === "fr", tag + ": keuze bewaard op dit apparaat");
    ok(p.posts() === 0, tag + ": niets opgeslagen op de Worker");
    if (process.env.SHOTS) { await p.click('#agf [data-f="tel"]'); await p.click('#agk [data-k="nacht"]'); await p.click('#agx [data-tx="nl"]'); await p.waitForTimeout(900); await p.screenshot({ path: "/tmp/ag-" + vp.width + ".png" }); }
    ok(!p.errs.length, tag + ": geen fouten" + (p.errs.length ? ": " + p.errs.join(" | ") : ""));
    await p.context().close();
  }
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
