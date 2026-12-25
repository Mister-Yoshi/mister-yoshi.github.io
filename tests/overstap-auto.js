// HS In dienst: overstappen volgens planning (automatisch, met Ongedaan), pauze volgens planning, nooit dubbel, schakelaar uit.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const NOW = Date.now(), M = 6e4, d0 = (() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })();
const rit = (nr, c, a, b, t0, t1, sp) => ({ k: "rit", nr, c, an: a, anf: a, bn: b, bnf: b, t0, t1, sp });
// begintrein 537 (bij in dienst melden), dan 538 (moet automatisch), pauze (voorbij), 4123 (nog niet), NS-rit (nog niet)
const ITEMS = [rit("537", "IC 5", "Rutledge Centraal", "Adlersbrunn", NOW - 90 * M, NOW - 50 * M, "3"), rit("538", "IC 5", "Adlersbrunn", "Rutledge Centraal", NOW - 40 * M, NOW - 15 * M, "2"),
  { k: "pz", an: "", t0: NOW - 14 * M, t1: NOW - 2 * M }, rit("4123", "SPR 41", "Rutledge Centraal", "Kamelenep", NOW + 30 * M, NOW + 70 * M, "4")];
const MINE = { ok: true, pid: "HS-101", now: NOW, today: d0, nm: "HS-Personeel", list: [{ d: d0, pid: "HS-101", items: ITEMS, bev: { t: NOW } }] };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const mk = async (S, extra) => {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } });
    await ctx.addInitScript(([S]) => { try { sessionStorage.setItem("hs_tok", "T".repeat(43)); localStorage.setItem("hsdienst", JSON.stringify({ S, lang: "nl", rev: 1 })); } catch (e) {} }, [S]);
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(), b = JSON.parse(r.request().postData() || "{}");
      if (/workers\.dev/.test(u) && /hsrooster/.test(u) && b.op === "mine") return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(extra || MINE) });
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: true }) }); });
    const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); await p.goto(base + "hs_in_dienst.html"); await p.waitForTimeout(1800); return { p, ctx, errs };
  };
  const st = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("hsdienst")).S);
  const S0 = { on: true, t: NOW - 95 * M, nr: "HS-101", nm: "HS-Personeel", fn: 1, s0: "Rutledge Centraal", tr: "IC 5 537 → Adlersbrunn", log: [] };
  // 1. automatisch
  let { p, ctx, errs } = await mk(S0);
  let S = await st(p);
  const ov = S.log.filter((e) => !e.pz);
  ok(ov.length === 1 && /IC 5 538 → Rutledge Centraal/.test(ov[0].s) && ov[0].at === "Adlersbrunn" && ov[0].t === NOW - 40 * M && ov[0].pr, "overstap op 538 automatisch, met geplande tijd en stations (" + JSON.stringify(ov[0] || {}).slice(0, 100) + ")");
  ok(!S.log.some((e) => /537/.test(e.s || "")), "begintrein 537 telt niet als overstap");
  ok(!S.log.some((e) => /4123/.test(e.s || "")), "rit in de toekomst (4123) nog niet");
  const pz = S.log.filter((e) => e.pz);
  ok(pz.length === 1 && pz[0].pz === 12 * M && S.pt === 12 * M && !S.p, "pauze uit de planning (voorbij) staat erin: 12 min");
  ok(await p.locator("#rsat").count() === 1 && /volgens planning/i.test(await p.locator("#rsat").innerText()), "melding ‘volgens planning’ met Ongedaan");
  ok(await p.locator("#lg .apl").count() >= 1, "logboek: label ‘volgens planning’");
  ok(await p.locator("#rsauc").count() === 1 && await p.locator("#rsauc").isChecked(), "schakelaar ‘Overstappen volgens planning’ staat aan");
  await p.evaluate(() => HSRooster.autoTick()); S = await st(p);
  ok(S.log.filter((e) => !e.pz).length === 1 && S.log.filter((e) => e.pz).length === 1, "nooit dubbel bij opnieuw kijken");
  // ongedaan maken
  const key = (S.log.find((e) => e.pz) || {}).pr;
  await p.click("#rsat button"); await p.waitForTimeout(300); S = await st(p);
  await p.evaluate(() => HSRooster.autoTick()); const S2 = await st(p);
  ok(S2.log.filter((e) => e.pz).length + S2.log.filter((e) => !e.pz).length === 1 && (S2.apx || []).length >= 1, "Ongedaan: weg en komt niet terug");
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "overstap-auto.png"), fullPage: true });
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close();
  // 2. al zelf gelogd: niet dubbel
  ({ p, ctx, errs } = await mk(Object.assign({}, S0, { log: [{ t: NOW - 38 * M, s: "IC 538 → Rutledge Centraal", at: "Adlersbrunn" }] })));
  S = await st(p); ok(S.log.filter((e) => !e.pz).length === 1 && !S.log.some((e) => e.pr && !e.pz), "zelf al overgestapt: geen tweede overstap"); await ctx.close();
  // 3. schakelaar uit
  ({ p, ctx, errs } = await mk(Object.assign({}, S0, { aoff: true })));
  S = await st(p); ok(S.log.length === 0, "schakelaar uit: niets automatisch");
  await p.click("#rsauc"); await p.waitForTimeout(300); S = await st(p);
  ok(!S.aoff && S.log.filter((e) => !e.pz).length === 1, "schakelaar weer aan: inhalen"); await ctx.close();
  // 4. niet in dienst: niets
  ({ p, ctx, errs } = await mk(Object.assign({}, S0, { on: false })));
  S = await st(p); ok(S.log.length === 0, "niet in dienst: niets"); await ctx.close();
  // 5. lopende pauze: start vanzelf
  const MP = JSON.parse(JSON.stringify(MINE)); MP.list[0].items = [{ k: "pz", an: "", t0: NOW - 5 * M, t1: NOW + 20 * M }];
  ({ p, ctx, errs } = await mk(Object.assign({}, S0, { tr: "" }), MP));
  S = await st(p); ok(S.p === NOW - 5 * M && S.pak, "pauze volgens planning start vanzelf (loopt nog)"); await ctx.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); await browser.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
