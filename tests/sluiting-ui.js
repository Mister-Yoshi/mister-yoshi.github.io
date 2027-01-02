// Stationssluiting: Storingsbeheer in HS-Diensten (soort kiezen, station, pendelbus, meteen of vooruit plannen) en de borden
// (melding "Station gesloten" met de pendelbus op het gesloten station, ook op het dotmatrixbord) en de reisplanner.
// Nep-Worker met het testnet; er gaat niets naar buiten.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/sluiting-ui.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  /* vaste klok: woensdag 12:00 Amsterdam, dan rijden er treinen in het testnet */
  const NOON = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7)); return new Date(d.toISOString().slice(0, 10) + "T12:00:00+01:00"); })();
  const T0 = NOON.getTime();
  let STAT = { type: "operationeel", nl: "", fr: "" }; const POSTS = [];
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 1400, height: 900 }, timezoneId: "Europe/Amsterdam" }); await ctx.clock.setFixedTime(NOON);
    await ctx.addInitScript(() => { try { sessionStorage.setItem("hs_tok", "test-token"); } catch (e) {} });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) {
        let b = { ok: true, list: [], items: [] };
        if (/hsnet/.test(u)) b = { ok: true, net: NET };
        else if (/hsstatus/.test(u)) { if (r.request().method() === "POST") { const x = JSON.parse(r.request().postData() || "{}"); if (x.op === "lijst") b = { ok: true, act: [], plan: [], log: [], oud: [], nb: null }; else { POSTS.push(x); b = { ok: true, status: x, item: x }; } } else b = { ok: true, status: STAT }; }
        else if (/check=/.test(u)) b = { ok: true };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };

  /* 1. Storingsbeheer */
  for (const vp of [{ width: 1400, height: 900 }, { width: 400, height: 850 }]) {
    const tag = vp.width < 600 ? "telefoon" : "computer";
    let p = await mk(vp); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    await p.evaluate(() => HSStoring.open()); await p.waitForTimeout(1500);
    const tb = p.locator('#sbt [data-k="stationssluiting"]'); ok(await tb.count() === 1, tag + ": soort Stationssluiting staat erbij");
    await tb.click(); await p.click("#sbnx"); await p.waitForTimeout(300);
    const inp = p.locator("#sbw [data-ai]").first(); await inp.fill("Herentals"); await inp.press("Enter"); await p.waitForTimeout(500);
    ok(/Station Herentals is gesloten/.test(await p.inputValue("#sbmn")), tag + ": tekst schrijft zichzelf"); await p.click("#sbnx"); await p.waitForTimeout(300);
    const pb = await p.evaluate(() => { const s = document.querySelector("#sbw select[data-pb]"); return s ? { k: s.dataset.pb, v: s.value, t: s.options[0].textContent } : null; });
    ok(pb && pb.k === "s24" && /dichtstbij/.test(pb.t), tag + ": pendelbus met het dichtstbijzijnde open station voorgesteld (" + (pb && pb.t) + ")");
    const txt = await p.inputValue("#sbmn");
    ok(/pendelbus tussen Herentals en /.test(txt), tag + ": pendelbus in de tekst");
    const nR = await p.locator("#sbr option").count(); ok(nR >= 20, tag + ": veel redenen om uit te kiezen (" + (nR - 1) + ")");
    await p.selectOption("#sbr", "sneeuw"); await p.waitForTimeout(200);
    ok(/door sneeuw en ijzel/.test(await p.inputValue("#sbmn")) && /en raison de la neige et le verglas/.test(await p.inputValue("#sbmf")) && /wegen Schnee und Glätte/.test(await p.inputValue("#sbmd")), tag + ": reden in NL, FR en DE");
    await p.selectOption("#sbr", "bom"); await p.waitForTimeout(200);
    ok(/en raison d’une alerte à la bombe/.test(await p.inputValue("#sbmf")), tag + ": Franse reden met d’une");
    const sbi = await p.textContent("#sbi"); ok(/pendelbussen/.test(sbi), tag + ": voorbeeld telt pendelbussen");
    const wide = await p.evaluate(() => document.querySelector("#sb").scrollWidth <= innerWidth + 1); ok(wide, tag + ": venster past in de breedte");
    await p.click("#sbnx"); await p.click("#sbok"); await p.waitForTimeout(500);
    let x = POSTS[POSTS.length - 1];
    ok(x && x.type === "stationssluiting" && x.mode === "ds" && x.ats[0] === "s24" && x.pb && x.pb.s24 === pb.v && !x.from, tag + ": meteen dicht opgeslagen met pendelstation");
    /* vooruit plannen */
    await p.evaluate(() => HSStoring.open()); await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector("#sb").close()); await p.evaluate(() => HSStoring.open()); await p.waitForTimeout(1200);
    await p.click('#sbt [data-k="stationssluiting"]'); await p.click("#sbnx"); await p.waitForTimeout(200);
    await p.locator("#sbw [data-ai]").first().fill("Herentals"); await p.locator("#sbw [data-ai]").first().press("Enter"); await p.waitForTimeout(300);
    await p.click("#sbnx"); await p.uncheck("#sbpbon"); await p.waitForTimeout(300); ok(/geen bussen/.test(await p.inputValue("#sbmn")), tag + ": zonder pendelbus in de tekst");
    await p.click("#sbnx"); await p.click("#sbpl"); await p.waitForTimeout(300);
    ok(await p.locator("#sbfrom").count() === 1, tag + ": vooruit plannen toont de begintijd");
    await p.click("#sbok"); await p.waitForTimeout(300);
    ok(/weer opengaat/.test(await p.textContent("#sbe")), tag + ": zonder eindtijd geweigerd");
    const loc = (t) => { const d = new Date(t), z = (v) => String(v).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "T" + z(d.getHours()) + ":" + z(d.getMinutes()); };
    await p.fill("#sbu", loc(T0 + 2 * 864e5)); await p.dispatchEvent("#sbu", "change");
    await p.click("#sbok"); await p.waitForTimeout(500);
    x = POSTS[POSTS.length - 1];
    ok(x && x.from > T0 && x.until > x.from && x.nopb === 1, tag + ": vooruit gepland opgeslagen, zonder pendelbus");
    ok(!p.errs.length, tag + ": geen fouten " + p.errs.join(" | "));
    await p.context().close();
  }

  /* 2. borden en reisplanner */
  STAT = { type: "stationssluiting", at: "s24", ats: ["s24"], mode: "ds", t: T0 - 6e4, until: T0 + 4 * 36e5, nl: "Station Herentals is gesloten.", fr: "La gare de Herentals est fermée.", pb: { s24: "s25" } };
  let p = await mk(); await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&l=nl"); await p.waitForTimeout(2500);
  let s = await p.evaluate(() => { const e = document.querySelector(".slc"); return e ? e.textContent : ""; });
  ok(/Station gesloten tot/.test(s) && /Pendelbus naar Turnhout/.test(s), "vertrekbord: melding met pendelbus (" + s.slice(0, 80) + ")");
  const bus = await p.evaluate(() => document.querySelectorAll("#rows .row").length); ok(bus > 0, "vertrekbord: pendelbussen staan eronder");
  await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&l=fr"); await p.waitForTimeout(2500);
  s = await p.evaluate(() => (document.querySelector(".slc") || {}).textContent || "");
  ok(/Gare fermée/.test(s) && /Navette vers Turnhout/.test(s) && !/gesloten/.test(s), "Frans bord: alleen Frans");
  await p.goto(base + "hs_reisinformatie.html?hs=s24&n=Herentals&m=dm&l=nl"); await p.waitForTimeout(2500);
  s = await p.evaluate(() => { const m = HSDot.model(); return m && m.msg ? m.msg.t + "|" + m.msg.red : ""; });
  ok(/Station gesloten/.test(s) && /\|true$/.test(s), "dotmatrixbord: melding in de band");
  await p.goto(base + "hs_reisinformatie.html?hs=s25&n=Turnhout&l=nl"); await p.waitForTimeout(2500);
  ok(await p.locator(".slc").count() === 0, "ander station: geen sluitingsmelding");
  s = await p.evaluate(() => (document.getElementById("hsbar") || {}).textContent || ""); ok(/Herentals gesloten/.test(s), "ander station: balk noemt de sluiting (" + s.slice(0, 70) + ")");
  ok(!p.errs.length, "borden: geen fouten " + p.errs.join(" | "));
  await p.goto(base + "hs_reisplanner.html?van=s24&naar=s2"); await p.waitForTimeout(2500);
  s = await p.evaluate(() => (document.querySelector(".slnote") || {}).textContent || "");
  ok(/Herentals is gesloten/.test(s) && /pendelbus naar Turnhout/.test(s), "reisplanner: melding bij een gesloten vertrekstation");
  ok(!p.errs.length, "reisplanner: geen fouten " + p.errs.join(" | "));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
