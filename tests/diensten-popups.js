// Rooktest van HS-Diensten: elk venster (Abonnementen, Meldingen, UvB, Beheer, Tegoed, HS-personeel) openen en weer sluiten
// met ✕, Esc en Terug, op computer en telefoon. Er mag nooit een leeg scherm overblijven en Terug mag
// HS-Diensten niet verlaten. Ook: een fout in een venster geeft de foutbalk, en #tegoed opent het venster direct.
// Draait in GitHub Actions (zie .github/workflows/start.yml). Lokaal: npm i playwright && npx playwright install chromium && node tests/diensten-popups.js
// Geen enkel verzoek gaat naar buiten: de Worker wordt nagebootst met lege lijsten.

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const NET = fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r);
});

// nep-Worker: genoeg om elk venster te tekenen
function worker(u, body) {
  const q = u.split("?")[1] || "";
  if (/^check=/.test(q)) return { ok: true };
  if (/hsnet/.test(q)) return { ok: true, net: JSON.parse(NET).net || JSON.parse(NET) };
  if (/hsstatus/.test(q)) return { ok: true, status: { k: "ok" } };
  if (/hspers=1/.test(q)) return { ok: true, list: [{ pid: "HS-101", nm: "HS-Personeel", fn: "mc", tr: true }, { pid: "HS-9", nm: "Kantoor", fn: "kt", tr: false }] };
  if (/rk=1/.test(q)) { const b = JSON.parse(body || "{}"); return b.op === "find" ? { ok: false, error: "onbekend" } : { ok: true, list: [] }; }
  return { ok: true, list: [], items: [], ab: [] };
}

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const IDS = { ab: "HSAbo", md: "HSMeld", uv: "HSUvb", sb: "HSStoring", rkd: "HSTegoed", psd: "HSPersoneel", pld: "HSPlanning", ocd: "HSOmloopCode", bdd: "HSBord" };
  for (const vp of [{ n: "computer", width: 1400, height: 900 }, { n: "telefoon", width: 400, height: 850, mob: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: !!vp.mob, isMobile: !!vp.mob });
    await ctx.addInitScript(() => { try { sessionStorage.setItem("hs_tok", "test-token"); } catch (e) {} });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => {
      const u = r.request().url();
      if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(worker(u, r.request().postData())) });
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    });
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", (e) => { if (/hs_diensten/.test(p.url())) errs.push(e.message); }); // fouten van index.html (vorige pagina, nepdata) tellen niet
    await p.goto(base + "index.html"); // een vorige pagina, zodat "Terug" ergens heen kan
    await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1800);
    const state = () => p.evaluate(() => {
      const dash = document.getElementById("dash");
      return { path: location.pathname, dash: !!dash && !dash.hidden && dash.getBoundingClientRect().height > 200, open: [...document.querySelectorAll("dialog[open]")].map((d) => d.id), hash: location.hash };
    });
    let s = await state();
    ok(s.dash && !s.open.length, vp.n + ": dashboard zichtbaar na inloggen");
    for (const id of Object.keys(IDS)) {
      for (const how of ["✕", "Esc", "Terug"]) {
        await p.evaluate((m) => window[m].open(), IDS[id]); await p.waitForTimeout(500);
        s = await state();
        const opened = s.open.includes(id) && s.hash.length > 1;
        if (how === "✕") await p.evaluate((id) => { const d = document.getElementById(id); const b = d.querySelector(".abclose,[aria-label*='Sluiten']"); b ? b.click() : d.close(); }, id);
        if (how === "Esc") await p.keyboard.press("Escape");
        if (how === "Terug") await p.goBack();
        await p.waitForTimeout(500);
        s = await state();
        ok(opened && s.path.endsWith("hs_diensten.html") && s.dash && !s.open.length && !s.hash,
          vp.n + ": " + id + " openen en sluiten met " + how + " → terug op het dashboard" + (opened ? "" : " (venster ging niet open)") + (s.path.endsWith("hs_diensten.html") ? "" : " (pagina verlaten: " + s.path + ")"));
        if (!s.path.endsWith("hs_diensten.html")) { await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500); }
      }
    }
    // Terug na sluiten met ✕: nu pas HS-Diensten verlaten (geen dode stappen in de geschiedenis)
    await p.goBack(); await p.waitForTimeout(800);
    ok(!(await p.evaluate(() => location.pathname)).endsWith("hs_diensten.html"), vp.n + ": geen lege stappen in de geschiedenis achtergebleven");
    // Vooruit opent het venster niet opnieuw ongevraagd, en een directe link #tegoed opent Tegoed
    await p.goto(base + "hs_diensten.html#tegoed"); await p.waitForTimeout(1800);
    s = await state(); ok(s.open.includes("rkd"), vp.n + ": link #tegoed opent het venster Tegoed");
    await p.goBack(); await p.waitForTimeout(500); s = await state();
    ok(s.dash && !s.open.length && s.path.endsWith("hs_diensten.html"), vp.n + ": Terug sluit dat venster en blijft in HS-Diensten");
    // vangnet: een fout bij het tekenen geeft de foutbalk, Opnieuw proberen herstelt
    await p.evaluate(() => HSTegoed.open()); await p.waitForTimeout(400);
    await p.evaluate(() => setTimeout(() => { throw new Error("testfout in venster"); }, 0)); await p.waitForTimeout(400);
    let bar = await p.$("#rkd .hsdlgerr");
    ok(!!bar, vp.n + ": fout in een open venster geeft de balk ‘Er ging iets mis’");
    if (bar) { await p.click("#rkd .hsdlgerr [data-r]"); await p.waitForTimeout(600); }
    s = await state(); ok(s.open.includes("rkd") && !(await p.$("#rkd .hsdlgerr")), vp.n + ": Opnieuw proberen opent het venster schoon");
    await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    s = await state(); ok(s.dash && !s.open.length, vp.n + ": daarna weer netjes dicht");
    // Omloopcode: tegel met label "Niet van HS-net", code maken, plaatje getekend, geschiedenis op dit apparaat
    await p.evaluate(() => dzView("com")); ok(await p.evaluate(() => { const t = [...document.querySelectorAll('[data-act="oc"]')].find((e) => e.offsetParent); return !!t && /Niet van HS-net/i.test(t.textContent); }), vp.n + ": tegel Omloopcode met label Niet van HS-net");
    await p.evaluate(() => HSOmloopCode.open()); await p.waitForTimeout(300);
    ok(await p.evaluate(() => /Niet van HS-net/i.test(document.querySelector("#ocd .abh").textContent) && /niet uit HS-net/i.test(document.querySelector("#ocd .ocban").textContent)), vp.n + ": venster Omloopcode zegt dat het niet bij HS-net hoort");
    await p.click('#ocd [data-m="SO"]'); await p.click('#ocd [data-n="6"]'); await p.click('#ocd [data-oc="gen"]'); await p.waitForTimeout(200);
    const oc = await p.evaluate(() => { const c = document.getElementById("occv"), d = c.getContext("2d").getImageData(540, 300, 1, 1).data; return { code: document.querySelector("#ocd .occ b").textContent, w: c.width, h: c.height, px: d[0] + d[1] + d[2], hist: JSON.parse(localStorage.getItem("hs_ocode") || "[]").length }; });
    ok(/^HS-SO-\d{6}$/.test(oc.code) && oc.w === 1080 && oc.px > 0 && oc.hist >= 1, vp.n + ": Omloopcode maakt " + oc.code + " met plaatje en geschiedenis");
    await p.click('#ocd [data-p="TT"]'); await p.waitForTimeout(100);
    ok(await p.evaluate(() => document.getElementById("occv").height === 1920), vp.n + ": TikTok-formaat 1080×1920");
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    // Stationsbord: naam uit HS-net of zelf getypt, vier stijlen, letter naar keuze, PNG/SVG met de letter erin
    await p.evaluate(() => dzView("sta")); ok(await p.evaluate(() => { const t = [...document.querySelectorAll('[data-act="bd"]')].find((e) => e.offsetParent); return !!t && !/Niet van HS-net/i.test(t.textContent); }), vp.n + ": tegel Stationsbord (beheerder), zonder label Niet van HS-net");
    await p.evaluate(() => HSBord.open()); await p.waitForSelector("#bdd #bdst");
    await p.fill("#bdst", "Schaarbeek"); await p.waitForFunction(() => { const i = document.getElementById("bdpv"); return i && i.complete && i.naturalWidth === 1920 && /Schaarbeek/.test(i.alt); }, null, { timeout: 8000 });
    const bd = await p.evaluate(async () => { const r = {}; for (const st of ["A", "B", "C", "D"]) { document.querySelector('#bdd [data-sty="' + st + '"]').click(); await new Promise((z) => setTimeout(z, 150)); r[st] = HSBord._svg(true).s; }
      document.querySelector('#bdd [data-font="os"]').click(); await new Promise((z) => setTimeout(z, 900)); r.os = HSBord._svg(true).s;
      const b = await HSBord._png(); r.png = b.size; r.type = b.type; return r; });
    ok(["A", "B", "C", "D"].every((k) => /<text[^>]*>Schaarbeek<\/text>/.test(bd[k])) && /#022356/.test(bd.A) && /#ff4136/.test(bd.B) && /#f4f6fa/.test(bd.C) && /#ffc917/.test(bd.D), vp.n + ": vier stijlen (A blauw, B HS, C wit, D geel)");
    ok(/@font-face\{font-family:"HSBord-os"[^}]*base64/.test(bd.os), vp.n + ": SVG bevat de gekozen letter (Open Sans) zelf");
    ok(bd.type === "image/png" && bd.png > 5000, vp.n + ": PNG gemaakt (" + bd.png + " bytes)");
    const lg = await p.evaluate(async () => { const i = document.getElementById("bdst"); i.value = "Sint-Pieters-Woluwe-Aarschotsesteenweg Centraal"; i.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((z) => setTimeout(z, 200)); return HSBord._svg(true).s; });
    const fitH = await p.evaluate(async () => { const r = []; for (const f of ["outfit", "ss3", "os", "istok"]) { document.querySelector('#bdd [data-font="' + f + '"]').click(); await new Promise((z) => setTimeout(z, 700));
      const i = document.getElementById("bdst"); i.value = "Rutledge Centraal"; i.dispatchEvent(new Event("input", { bubbles: true }));
      const sv = HSBord._svg(true).s, px = +sv.match(/font-size="([\d.]+)"/)[1], y = +sv.match(/<text[^>]* y="([\d.]+)"/)[1], c = document.createElement("canvas").getContext("2d"); c.font = (f === "outfit" || f === "istok" ? 700 : 600) + " " + px + "px 'HSBord-" + f + "'"; const m = c.measureText("Rutledge Centraal");
      r.push(y - m.actualBoundingBoxAscent > 211 * .09 && y + m.actualBoundingBoxDescent < 211 * .91); } return r; });
    ok(fitH.every(Boolean), vp.n + ": letters (ook de staart van de g) blijven binnen de rand, bij elke letter (" + fitH.join(",") + ")");
    ok(/scale\(0\.\d+ 1\)/.test(lg) && /Aarschotsesteenweg Centraal<\/text>/.test(lg), vp.n + ": lange naam wordt smaller gezet, niet afgekapt");
    await p.click('#bdd [data-lang="both"]'); await p.waitForTimeout(300);
    const two = await p.evaluate(async () => { const s = ((HS.net.get() || {}).st || []).find((x) => x.nf && x.nf !== x.n), i = document.getElementById("bdst"); if (!s) return "geen"; i.value = s.n; i.dispatchEvent(new Event("input", { bubbles: true })); return (HSBord._svg(true).s.match(/<text/g) || []).length; });
    ok(two === 2 || two === "geen", vp.n + ": NL + FR: twee regels uit HS-net (" + two + ")");
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const real = errs.filter((e) => !/testfout/.test(e));
    ok(!real.length, vp.n + ": geen JavaScript-fouten" + (real.length ? " (" + real.join(" | ").slice(0, 300) + ")" : ""));
    await ctx.close();
  }
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " venstertests geslaagd");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
