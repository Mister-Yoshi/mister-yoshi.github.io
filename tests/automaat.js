// HS Kaartjesautomaat (hs_automaat.html): schermautomaat op de pc, tik-automaat op de telefoon.
// Nep-Worker met het testnet; er gaat niets naar buiten. Lokaal: npm i playwright && npx playwright install chromium && node tests/automaat.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const NOON = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7)); return new Date(d.toISOString().slice(0, 10) + "T12:00:00+01:00"); })();
  let AUTO = [], RKB = [], CLAIM = [], nr = 0;
  const tk = (t) => ({ id: "HS-2026-" + String(++nr).padStart(6, "0"), n: t.n || "Reiziger", f: t.f, t: t.t, d: t.d, c: t.c, cat: t.cat || "volw", pr: "7.40", tr: "", ab: "" });
  const mk = async (vp, init) => {
    const ctx = await browser.newContext({ viewport: vp, timezoneId: "Europe/Amsterdam" }); await ctx.clock.setFixedTime(NOON);
    if (init) await ctx.addInitScript(init);
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(), body = r.request().postData() ? JSON.parse(r.request().postData()) : {};
      if (/workers\.dev/.test(u)) { let b = { ok: true };
        if (/hsnet/.test(u)) b = { ok: true, net: NET };
        else if (/hsstatus/.test(u)) b = { ok: true, status: { type: "operationeel" } };
        else if (/hsauto/.test(u)) { AUTO.push(body); const L = []; body.p.forEach((cat) => [[body.f, body.t]].concat(body.ret ? [[body.t, body.f]] : []).forEach((l) => L.push({ c: "c" + (++nr) + "x".repeat(20), t: tk({ n: body.n, f: l[0], t: l[1], d: body.d, c: body.c, cat }) }))); b = { ok: true, tk: L, amt: 740 * L.length }; }
        else if (/tkclaim/.test(u)) { CLAIM.push(body.c); b = { ok: true, sec: "s3cr3t", o: b64u({ v: 1, k: "az", b: "AAAA", t: tk({ f: "Adlersteen Centraal", t: "Herentals", d: "2026-01-01", c: 2 }) }) }; }
        else if (/\?rk=/.test(u)) { if (body.op === "get") b = { ok: true, bal: 5000 }; else if (body.op === "buy") { RKB.push(body); b = { ok: true, bal: 5000 - 740 * RKB.length, sec: "rk", o: b64u({ v: 1, k: "az", b: "AAAA", t: tk(body.t) }) }; } }
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };

  /* 1. pc: schermautomaat, simulatie, QR per kaartje */
  let p = await mk({ width: 1366, height: 820 }); await p.goto(base + "hs_automaat.html?st=s24"); await p.waitForSelector("[data-st]");
  ok(await p.evaluate(() => document.body.classList.contains("kiosk")), "pc: schermautomaat (B)");
  ok(/Herentals/.test(await p.textContent(".from")), "pc: vertrek = station van de automaat (?st=)");
  ok(await p.locator(".kb button").count() > 20, "pc: toetsenbord op het scherm");
  if (process.env.SHOT) await p.screenshot({ path: "/tmp/automaat-pc1.png" });
  for (const c of ["T", "U", "R"]) await p.click('[data-kb="' + c + '"]');
  ok((await p.inputValue("#q")) === "Tur" && /Turnhout/.test(await p.textContent(".grid")), "pc: typen met het schermtoetsenbord zoekt");
  await p.click(".grid [data-st]"); await p.waitForTimeout(200);
  ok(/Herentals → Turnhout/.test(await p.textContent(".sum")), "stap 2: reis Herentals → Turnhout");
  const pr1 = await p.evaluate(() => document.querySelector(".tot b").textContent);
  await p.click('[data-ret="1"]'); await p.click('[data-px="kind"][data-d="1"]');
  const pr2 = await p.evaluate(() => document.querySelector(".tot b").textContent);
  const num = (s) => parseFloat(s.replace(/[^\d,]/g, "").replace(",", "."));
  ok(num(pr2) === Math.round(num(pr1) * 4 * 100) / 100, "retour en 2 reizigers: 4 × de prijs (" + pr1 + " → " + pr2 + ")");
  for (let i = 0; i < 5; i++) await p.click('[data-px="volw"][data-d="1"]').catch(() => {});
  ok(await p.evaluate(() => [...document.querySelectorAll(".pax b")].reduce((a, b) => a + +b.textContent, 0)) === 4, "maximaal 4 reizigers");
  for (let i = 0; i < 2; i++) await p.click('[data-px="volw"][data-d="-1"]');
  if (process.env.SHOT) await p.screenshot({ path: "/tmp/automaat-pc2.png" });
  await p.click('[data-k="to3"]'); await p.waitForTimeout(200);
  if (process.env.SHOT) await p.screenshot({ path: "/tmp/automaat-pc3.png" });
  ok(await p.locator('[data-pay="rk"]').isDisabled(), "stap 3: zonder tegoed op dit apparaat alleen simulatie");
  await p.fill("#nm", "HS-Personeel"); await p.click('[data-k="pay"]'); await p.waitForSelector(".tk");
  const a = AUTO[AUTO.length - 1]; ok(a && a.f === "Herentals" && a.t === "Turnhout" && a.ret === 1 && a.p.join() === "volw,kind" && a.n === "HS-Personeel", "simulatie naar de Worker: route, retour, reizigers, naam");
  ok(await p.locator(".tk").count() === 4 && await p.locator("canvas[data-qr]").count() === 4, "stap 4: 4 kaartjes, elk met een QR naar Mijn HS");
  ok(/hs_abonnement\.html#c=c\d+x+$/.test(await p.evaluate(() => document.querySelector("canvas[data-qr]").dataset.url)), "QR = eenmalige link naar Mijn HS");
  ok(CLAIM.length === 0, "pc haalt de kaartjes niet zelf op (dat doet de telefoon)");
  ok(/Simulatie: er is niets betaald/.test(await p.textContent("#scr")), "vermeldt dat het een simulatie is");
  if (process.env.SHOT) { await p.waitForTimeout(800); await p.screenshot({ path: "/tmp/automaat-pc.png" }); }
  await p.click('[data-k="new"]'); ok(await p.locator("[data-st]").count() > 0, "nieuw kaartje: terug naar stap 1");
  /* taal */
  await p.click('[data-lg="fr"]'); ok(/Où allez-vous/.test(await p.textContent("h1")) && !/Waar wil je/.test(await p.textContent("#scr")), "Frans: alleen Frans op het scherm");
  await p.click('[data-lg="de"]'); ok(/Wohin möchten Sie/.test(await p.textContent("h1")), "Duits");
  ok(!p.errs.length, "pc: geen fouten " + p.errs.join(" | "));
  await p.context().close();

  /* 2. telefoon: tik-automaat, tegoed op dit apparaat, kaartjes meteen in Mijn HS */
  p = await mk({ width: 390, height: 844 }, () => { localStorage.setItem("hs_mijn_rk", JSON.stringify({ nr: "HS-RK-0001", sec: "c2VjcmV0c2VjcmV0c2VjcmV0" })); localStorage.setItem("hs_mijn_tk", JSON.stringify([])); });
  await p.goto(base + "hs_automaat.html?van=Herentals&naar=Turnhout"); await p.waitForSelector(".pax");
  ok(await p.evaluate(() => document.body.classList.contains("phone")), "telefoon: tik-automaat (C)");
  ok(await p.locator(".kb").count() === 0 || !(await p.locator(".kb").isVisible()), "telefoon: geen schermtoetsenbord");
  ok(/Herentals → Turnhout/.test(await p.textContent(".sum")), "van/naar uit de link (reisplanner)");
  await p.click('[data-c="1"]'); await p.click('[data-k="to3"]'); await p.waitForSelector('[data-pay="rk"]:not([disabled])');
  await p.waitForFunction(() => /Saldo € 50,00/.test(document.querySelector('[data-pay="rk"]').textContent));
  ok(true, "telefoon: saldo van het HS-tegoed op dit apparaat");
  await p.click('[data-k="pay"]'); await p.waitForSelector(".tk");
  ok(RKB.length === 1 && RKB[0].op === "buy" && RKB[0].t.c === 1 && RKB[0].t.cat === "volw" && RKB[0].sig && RKB[0].amt > 0, "betalen met tegoed: ondertekende aankoop (1e klas)");
  const mine = await p.evaluate(() => JSON.parse(localStorage.getItem("hs_mijn_tk")));
  ok(mine.length === 1 && mine[0].rk === 1 && mine[0].sec === "rk", "kaartje staat in Mijn HS op dit apparaat");
  ok(/Nieuw saldo: € 42,60/.test(await p.textContent(".ok")) && await p.locator('a[href="hs_abonnement.html#tab=tk"]').count() === 1, "nieuw saldo en knop naar Mijn HS");
  if (process.env.SHOT) { await p.waitForTimeout(800); await p.screenshot({ path: "/tmp/automaat-tel.png" }); }
  /* simulatie op de telefoon: meteen ophalen */
  await p.click('[data-k="new"]'); await p.fill("#q", "turn"); await p.waitForTimeout(150); await p.click(".grid [data-st]"); await p.click('[data-k="to3"]'); await p.click('[data-pay="sim"]'); await p.click('[data-k="pay"]'); await p.waitForSelector(".tk");
  ok(CLAIM.length === 1 && (await p.evaluate(() => JSON.parse(localStorage.getItem("hs_mijn_tk")).length)) === 2, "simulatie op de telefoon: kaartje meteen in Mijn HS");
  const wide = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); ok(wide, "telefoon: geen horizontaal scrollen");
  ok(!p.errs.length, "telefoon: geen fouten " + p.errs.join(" | "));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
