// HS Social, onderwerp Uitval (hs-uitvalkaart.js): zelfde treinen als HS.net.uitval, reden automatisch of zelf gekozen, geen trein kwijt over
// meer plaatjes, aantal per lijn bij een staking, geen uitval, en NL/FR/DE. Ook: elke reden van hs-storing.js heeft hier een tekst.
// Lokaal: node tests/social-uitval.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ, H = 36e5;
const dag = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); }, ymd = (t) => { const d = new Date(t); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
const ids = NET.ln.filter((l) => !l.bus && !l.of).map((l) => l.id);
NET.nb = []; NET.cal = []; NET.plan = [
  { id: "pA", type: "storing", w: "ln", r: "bovenl", ln: ["L0", "L1"], from: dag(1) + 8 * H, until: dag(1) + 12 * H, nl: "x", fr: "x" },
  { id: "pB", type: "werkzaamheden", w: "tr", dis: [{ a: "s171", b: "s275" }], ln: ["L11"], from: dag(2) + 8 * H, until: dag(2) + 12 * H, nl: "x", fr: "x" },
  { id: "pC", type: "staking", w: "ln", r: "mach", ln: ids, from: dag(3), until: dag(4), nl: "x", fr: "x" }];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) fails++; console.log((c ? "✓ " : "✗ ") + m); };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.addInitScript(() => { sessionStorage.setItem("hs_tok", "t"); });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); return /workers\.dev/.test(u) ? r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : { ok: true, status: { type: "operationeel" } }) }) : r.fulfill({ status: 200, body: "" }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/Failed to load/.test(m.text()) && errs.push(m.text()));
  await p.goto(base + "hs_social.html?c=ut"); await p.waitForFunction(() => window.READY && LOGO.complete); await p.waitForTimeout(300);
  ok(await p.$eval('[data-c="ut"]', (b) => b.classList.contains("on")), "?c=ut opent het onderwerp Uitval");
  const kies = async (d) => { await p.selectOption("#o_d", ymd(d)); await p.waitForTimeout(150); }, cap = () => p.inputValue("#cap");
  const sleutels = await p.evaluate(async () => { const s = await (await fetch("hs-storing.js")).text(), a = s.indexOf("var RSN ="), b = s.indexOf("};", a), R = new Function(s.slice(a, b + 2) + "return RSN")(), k = await (await fetch("hs-uitvalkaart.js")).text(), c = k.indexOf("var R ="), e = k.indexOf("};", c), Q = new Function(k.slice(c, e + 2) + "return R")(), g = k.indexOf("var Z ="), h = k.indexOf("};", g), Y = new Function(k.slice(g, h + 2) + "return Z")();
    const mis = []; Object.keys(R).forEach((t) => R[t].forEach((r) => { const q = (Q[t] || []).find((x) => x[0] === r[0]); if (!q || !q[1] || !q[2] || !q[3]) mis.push(t + "." + r[0]); const y = (Y[t] || {})[r[0]]; if (!y || y.length !== 3) mis.push("zin " + t + "." + r[0]); })); return mis; });
  ok(!sleutels.length, "elke reden uit Storingsbeheer heeft een tekst in NL, FR en DE " + sleutels.join(", "));
  await kies(dag(1));
  const q = await p.evaluate((t) => { const A = HS.net.uitval(new Date(t), null).filter((x) => !x.np && x.k === "uit"); return A.map((x) => x.line.wing ? x.nr.slice(0, -1) : x.nr); }, dag(1)), uniq = [...new Set(q)];
  ok(uniq.length > 4, "testnet: " + q.length + " treinen uitgevallen");
  for (const f of ["sq", "pt", "st", "wd"]) { await p.click('[data-f="' + f + '"]'); await p.waitForTimeout(120);
    const r = await p.evaluate(() => { W = cv.width; window.H = cv.height; K = Math.min(W, window.H) / 1080; const P = HSUitvalKaart._plan(); return { m: P.m, n: P.P.length, nr: [].concat(...P.P.map((a) => [].concat(...a.map((k) => [].concat(...k.R.map((x) => x.map((y) => y.nr))))))), hoog: P.P.every((a) => a.reduce((s, k) => s + k.h, 0) <= P.B.h) }; });
    ok(r.m === "nr" && r.nr.length === q.length && uniq.every((x) => r.nr.includes(x)) && r.hoog, f + ": alle treinnummers staan erop (" + r.n + " plaatje" + (r.n > 1 ? "s" : "") + "), niets buiten beeld"); }
  ok(/rijden \d+ treinen niet door een storing aan de bovenleiding\./.test(await cap()), "bijschrift: reden uit de storing");
  const c1 = await cap(); ok(uniq.every((x) => c1.includes(x)) && c1.includes(q.length + " treinen niet"), "bijschrift: alle treinnummers en het aantal: " + c1);
  await p.selectOption("#o_rd", "storing.koper"); ok(/niet door koperdiefstal\./.test(await cap()), "reden zelf kiezen uit de lijst");
  await p.selectOption("#o_rd", "geen"); ok(!/Reden|door /.test(await cap()), "geen reden noemen");
  await p.selectOption("#o_rd", "eigen"); await p.fill("#o_tx", "Hert op het spoor"); ok(/Reden: Hert op het spoor/.test(await cap()), "eigen reden");
  await p.selectOption("#o_rd", "auto"); await p.click('[data-t="fr"]'); ok(/supprimés en raison d’une panne de caténaire\./.test(await cap()) && /TGV|IC|S /.test(await cap()) && /#CFH/.test(await cap()), "Frans");
  await p.click('[data-t="de"]'); ok(/^Am .*fallen \d+ Züge wegen einer Oberleitungsstörung aus\./.test(await cap()), "Duits"); await p.click('[data-t="nl"]');
  await p.selectOption("#o_rd", "storing.koper"); await kies(dag(2)); ok((await p.inputValue("#o_rd")) === "auto" && (await p.inputValue("#o_w")) === "al" && /niet het hele traject\./.test(await cap()), "andere dag: reden weer automatisch; treinen die een deel rijden komen er vanzelf bij");
  await kies(dag(3)); const s = await p.evaluate(() => HSUitvalKaart._plan().m); ok(s === "aant" && /door een staking van machinisten/.test(await cap()) && /lijnen/.test(await cap()), "staking op het hele net: aantal per lijn");
  await kies(dag(5)); ok(!(await p.$("#o_rd")) && /geen uitval gepland/.test(await cap()), "dag zonder uitval: geen verzonnen treinen");
  ok(!errs.length, "geen JavaScript-fouten " + errs.join(" | ").slice(0, 300));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
