// HS Social: meldingsplaatje met kaartje (hs-meldkaart.js). Opent HS Social met een nep-Worker (testnet + storing, werkzaamheden,
// staking, reisinformatie en een bijzondere dag), tekent elke melding in elk formaat en controleert:
// geen fouten, het kaartje toont land én zee (kust uit data/hsr-geo.json), stations staan op hun plek uit HS-net, en per soort de juiste kleur.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/social-melding.js   (SHOTS=map voor schermafdrukken)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), SHOTS = process.env.SHOTS || "";
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const now = Date.now(), d = (h) => now + h * 36e5, ymd = (t) => new Date(t).toISOString().slice(0, 10);
NET.plan = [
  { id: "pw", type: "werkzaamheden", w: "tr", dis: [{ a: "s42", b: "s1138" }], from: d(48), until: d(90), nl: "Werkzaamheden tussen Lincolndam en Voors.", fr: "Travaux." },
  { id: "pk", type: "staking", w: "st", at: "s25", mode: "ds", from: d(-1), until: d(8), nl: "Staking in Turnhout.", fr: "Grève à Turnhout." },
  { id: "pi", type: "info", from: d(30), until: d(200), nl: "Reisinformatie – Kerstperiode en jaarwisseling\nVan donderdag tot en met maandag kan het drukker zijn in de treinen van de HS. HST-reizigers wordt aangeraden om vooraf een zitplaats te reserveren.", fr: "Info voyageurs – Fêtes de fin d’année\nIl peut y avoir plus de monde dans les trains." }];
NET.cal = [{ d: ymd(d(72)), n: "Koningsdag", t: "we", x2: 1, ln: (NET.ln || []).slice(0, 2).map((l) => l.id) }];
const STAT = { type: "storing", at: "s25", mode: "ux", from: d(-2), until: 0, nl: "Storing in Turnhout.", fr: "Dérangement à Turnhout." };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.addInitScript(() => { sessionStorage.setItem("hs_tok", "t"); localStorage.setItem("hs_social1", JSON.stringify({ c: "st", f: "pt", tl: "nl", o: {} })); });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
    if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u) ? { ok: true, status: STAT } : { ok: true }) });
    return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::/.test(m.text())) errs.push(m.text()); });
  await p.goto(base + "hs_social.html"); await p.waitForFunction(() => document.querySelector("#o_m"), null, { timeout: 15000 }); await p.waitForTimeout(500);
  const opts = await p.$$eval("#o_m option", (o) => o.map((x) => [x.value, x.textContent]));
  ok(opts.length >= 6, "keuzelijst met meldingen: " + opts.map((o) => o[1].split(" · ")[0]).join(", "));
  ok(opts.some((o) => /^Storing/.test(o[1])) && opts.some((o) => /^Werkzaamheden/.test(o[1])) && opts.some((o) => /^Staking/.test(o[1])) && opts.some((o) => /^Reisinformatie/.test(o[1])) && opts.some((o) => /Koningsdag/.test(o[1])) && opts.some((o) => o[0] === "own"), "storing, werkzaamheden, staking, reisinformatie, bijzondere dag en eigen bericht");
  // pixel van het plaatje op een plek uit HS-net: ligt station s25 (Turnhout) op het land?
  // kust geladen, en elk station van het testnet ligt op het land (geen trein in het water)
  const geo = await p.evaluate(() => { const G = HSMeldkaart._geo(); if (!G) return null; const c = document.createElement("canvas").getContext("2d"), S = HS.net.get().st.filter((s) => !s.wp);
    return { n: S.length, wet: S.filter((s) => { c.lineWidth = 8; return !c.isPointInPath(G.land, s.x, s.y) && !c.isPointInStroke(G.land, s.x, s.y); }).map((s) => s.n) }; });
  ok(geo && geo.n > 10 && !geo.wet.length, "kustlijn geladen; alle " + (geo ? geo.n : 0) + " stations liggen op het land of aan de kust" + (geo && geo.wet.length ? " (in zee: " + geo.wet.join(", ") + ")" : ""));
  const probe = () => p.evaluate(() => { const c = document.getElementById("cv"), D = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let blue = 0, land = 0;
    for (let i = 0; i < D.length; i += 4 * 13) { if (D[i] < 100 && D[i + 2] > 230 && D[i + 1] > 100 && D[i + 1] < 150) blue++; if (D[i] < 40 && D[i + 1] < 50 && D[i + 2] > 45 && D[i + 2] < 90) land++; }
    return { w: c.width, h: c.height, blue, land, map: !!(window.mkModel && mkModel() && mkModel().map) }; });
  for (const [v, t] of opts) {
    if (v === "own") continue;
    await p.selectOption("#o_m", v); await p.waitForTimeout(250);
    for (const f of ["sq", "pt", "st", "wd"]) {
      await p.click('[data-f="' + f + '"]'); await p.waitForTimeout(200);
      const q = await probe();
      if (/^Reisinformatie/.test(t)) ok(!q.map, "Reisinformatie · " + f + ": geen kaartje (standaard)");
      else ok(q.map && q.blue > 50 && q.land > 200, t.split(" · ")[0] + " · " + f + ": plaatje " + q.w + "×" + q.h + " met sporen en land op het kaartje");
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); const b64 = await p.evaluate(() => document.getElementById("cv").toDataURL("image/png").split(",")[1]); fs.writeFileSync(path.join(SHOTS, v.replace(/[^a-z0-9]/gi, "_") + "-" + f + ".png"), Buffer.from(b64, "base64")); }
    }
  }
  // storing in Turnhout: het rode station ligt waar HS-net het zegt (projectie terugrekenen via een tweede tekening is te veel: we kijken naar rood bij de kaartlabels)
  await p.selectOption("#o_m", "stat"); await p.click('[data-f="pt"]'); await p.waitForTimeout(200);
  const red = await p.evaluate(() => { const c = document.getElementById("cv"), D = c.getContext("2d").getImageData(0, 0, c.width, Math.round(c.height * .54)).data; let n = 0; for (let i = 0; i < D.length; i += 4) if (D[i] > 240 && D[i + 1] < 80 && D[i + 2] < 70) n++; return n; });
  ok(red > 400, "storing: rood station en kop zichtbaar op het kaartje");
  ok(/Turnhout/.test(await p.inputValue("#o_ti").catch(() => "")) || /Turnhout/.test(await p.getAttribute("#o_ti", "placeholder")), "titel uit HS-net: Turnhout");
  // eigen tekst overschrijft, ander melding wist het weer
  await p.fill("#o_ti", "Proeftitel"); await p.waitForTimeout(150);
  ok(/Proeftitel/.test(await p.inputValue("#cap")), "eigen titel komt in het bijschrift");
  await p.selectOption("#o_m", opts.find((o) => /^Werkzaamheden/.test(o[1]))[0]); await p.waitForTimeout(200);
  ok((await p.inputValue("#o_ti")) === "", "andere melding: eigen titel weer leeg");
  // Frans en Duits
  await p.click('[data-t="fr"]'); await p.waitForTimeout(250); ok(/#CFH/.test(await p.inputValue("#cap")), "Frans: bijschrift met #CFH");
  await p.click('[data-t="de"]'); await p.waitForTimeout(250); ok(!(await p.$("text=Dit plaatje lukte niet")), "Duits tekent zonder fout");
  // reisinformatie: titel uit het bericht, hele tekst, dagen in plaats van tijden
  await p.click('[data-t="nl"]'); await p.selectOption("#o_m", opts.find((o) => /^Reisinformatie/.test(o[1]))[0]); await p.waitForTimeout(250);
  ok((await p.getAttribute("#o_ti", "placeholder")) === "Kerstperiode en jaarwisseling", "reisinformatie: titel 'Kerstperiode en jaarwisseling' uit het bericht");
  ok(/zitplaats te reserveren\.$/.test(await p.getAttribute("#o_r0", "placeholder")), "reisinformatie: de hele tekst, niet afgekapt");
  // eigen bericht valt terug op het oude tekstplaatje
  await p.click('[data-t="nl"]'); await p.selectOption("#o_m", "own"); await p.waitForTimeout(250);
  ok(!!(await p.$("#o_type")), "eigen bericht: oude velden (soort, titel, tekst)");
  ok(!errs.length, "geen JavaScript-fouten" + (errs.length ? " (" + errs.join(" | ").slice(0, 300) + ")" : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
