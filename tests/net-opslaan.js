// HS Net: opslaan met een nep-Worker: frequentie gaat als getal weg, een weigering van de Worker is leesbaar, een plots gekrompen net vraagt bevestiging,
// en Laden uit JSON zet ook spoorpunten, planning en materieel terug.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."); const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  if (/hs_net\.html$/.test(p)) { r.writeHead(200, { "content-type": "text/html" }); return r.end(fs.readFileSync(p, "utf8").replace(/\nload\(\);\n\}\)\(\);/, "\nwindow.__t=function(c){return eval(c)};load();\n})();")); } /* binnenkant van de pagina bereikbaar voor deze test */
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/"; let ANT = null; const POST = [];
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } }); await ctx.addInitScript(() => sessionStorage.setItem("hs_tok", "t"));
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const q = r.request(), u = q.url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, body: "" }); let st = 200, o = { ok: true };
    if (/[?&]hsnet/.test(u)) { if (q.method() === "POST") { const B = JSON.parse(q.postData()); POST.push(B); if (ANT) { st = ANT.st; o = ANT.o; } else o = { ok: true, rev: "r" + POST.length, t: 1 }; } else o = { ok: true, net: NET }; }
    return r.fulfill({ status: st, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (x) => errs.push(x.message)); await p.goto(base + "hs_net.html"); await p.waitForFunction(() => window.__t && window.__t("NET.ln.length"), null, { timeout: 20000 }); await p.waitForTimeout(500);
  const id = await p.evaluate(() => __t(`(()=>{ const l = NET.ln.find((x) => x.tt && x.tt.wk); SEL.ln = l.id; tab("ln"); renderLn(); return l.id; })()`));
  await p.selectOption('[data-k="wk.f"]', "20"); ok(await p.evaluate((i) => __t("NET").ln.find((l) => l.id === i).tt.wk.f === 20, id), "frequentie kiezen geeft een getal, geen tekst");
  const bewaar = async () => { const k = POST.length; for (let i = 0; i < 2 && POST.length === k; i++) { await p.evaluate(() => __t("save()") && 0); await p.waitForTimeout(500); } return POST[POST.length - 1]; }, stand = () => p.evaluate(() => document.getElementById("st").innerText);
  ANT = { st: 422, o: { ok: false, error: "fout", n: 2, fouten: [{ g: "ln", id, nl: "IC 5: rijtijd klopt niet (x).", fr: "x" }] } }; await bewaar(); ok(/IC 5: rijtijd klopt niet \(x\)\. \(\+1\)/.test(await stand()) && await p.evaluate(() => __t("DIRTY")), "geweigerd: reden op het scherm, je wijziging blijft staan (" + await stand() + ")");
  ANT = { st: 422, o: { ok: false, error: "krimp", st: [199, 5], ln: [49, 49] } }; await bewaar(); ok(/199 → 5/.test(await stand()) && !POST[POST.length - 1].krimp, "gekrompen net: eerst vragen");
  ANT = null; await p.evaluate(() => __t("save()") && 0); await p.waitForTimeout(500); ok(POST[POST.length - 1].krimp === 1 && !(await p.evaluate(() => __t("DIRTY"))), "tweede keer Opslaan bevestigt het"); ok(POST[POST.length - 1].net.ln.find((l) => l.id === id).tt.wk.f === 20, "opgeslagen met het getal");
  const R = await p.evaluate(() => { const NET = __t("NET"), n = JSON.parse(JSON.stringify(NET)); n.wp = [{ id: "wtest", x: 1, y: 2 }]; n.fl = [{ nr: "9999", mt: "icng" }]; n.cal = [{ d: "2030-01-01", t: "x", n: "t", ln: [] }]; delete n.snet; const s0 = (NET.snet || []).length; __t("tab")("set"); __t("bkUse")({ gemaakt: "x", net: n }, "ok"); return [NET.wp[0] && NET.wp[0].id, NET.fl.length, NET.cal[0].d, (NET.snet || []).length === s0]; });
  ok(R[0] === "wtest" && R[1] === 1 && R[2] === "2030-01-01" && R[3], "Laden uit JSON: spoorpunten, materieel en bijzondere dagen komen mee, wat niet in het bestand staat blijft");
  ok(await p.evaluate(() => { const l = __t("NET").ln[0], o = l.tt.wk.a; l.tt.wk.a = "xx"; const r = __t("netCheck")().some((x) => x.lv === "err" && /tijd klopt niet \(xx\)/.test(x.t)); l.tt.wk.a = o; return r; }), "Net controleren toont bouwfouten al vóór het opslaan");
  // namen van de HSL's
  const H0 = await p.evaluate(() => { const g = HS.net.hslGroups()[0]; __t("NET").plan = [{ id: "p1", type: "werkzaamheden", w: "hsl", hsl: [g.n], dis: [], nl: "Werkzaamheden: HSL " + g.n + " is dicht.", fr: "Travaux : LGV " + g.n + " fermée.", de: "Bauarbeiten: HSL " + g.n + " ist gesperrt.", from: Date.now(), until: Date.now() + 9e6 }]; __t("SEL.ln=null"); __t("tab")("sp"); __t("renderSp")(); return { n: g.n, t: document.querySelector(".hsr b").innerText, all: [...document.querySelectorAll(".hsr b")].map((x) => x.innerText) }; });
  ok(/^HSL \D.* – /.test(H0.t) && !H0.all.some((x) => /spoorpunt/.test(x)), "HSL heeft vanzelf een naam met HS-stations (" + H0.all.join(" | ") + ")");
  await p.click(`[data-hne="${H0.n}"]`); const ids = await p.$$eval("#hnb option", (L) => L.map((o) => [o.value, o.textContent])); await p.selectOption("#hna", ids[2][0]); await p.selectOption("#hnb", ids[3][0]);
  if (process.env.SHOT) await (await p.$(".hsr")).evaluateHandle((e) => e.closest(".form")).then((e) => e.asElement().screenshot({ path: "/tmp/hsl.png" }));
  await p.click("#hnok"); const H1 = await p.evaluate((n) => ({ t: HS.net.hslName(n, false), pl: __t("NET").plan[0], hn: __t("NET").sp.filter((x) => x.t === "hsl").every((x) => x.hn) }), H0.n);
  ok(H1.t.includes(" – ") && H1.t !== H0.t && H1.hn, "twee stations gekozen: nieuwe naam, nummers vastgezet (" + H1.t + ")");
  ok(H1.pl.nl === "Werkzaamheden: " + H1.t + " is dicht." && /LGV .+ – .+ fermée/.test(H1.pl.fr) && H1.pl.de.includes(H1.t), "geplande werkzaamheden krijgen de naam mee");
  await p.click(`[data-hne="${H0.n}"]`); await p.fill("#hnn", "Kustlijn"); await p.click("#hnok"); ok(await p.evaluate((n) => HS.net.hslName(n, true) === "LGV Kustlijn" && /HSL Kustlijn is dicht/.test(__t("NET").plan[0].nl), H0.n), "eigen naam, ook in de planning");
  const B9 = await bewaar(); ok(B9.net.cfg.hsl[H0.n].nl === "Kustlijn", "naam gaat mee met Opslaan");
  await p.evaluate(() => { __t("tab")("sp"); __t("renderSp")(); }); await p.click(`[data-hne="${H0.n}"]`); await p.click("#hnau"); ok(await p.evaluate((n) => HS.net.hslName(n, false), H0.n) === H0.t, "Automatisch zet de eigen berekening terug");
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs.join(" | ") : "")); await b.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
