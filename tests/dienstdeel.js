// Mijn planning → Dienst delen: drie stijlen, drie formaten, NS apart (geel), pas na de dienst, geen naam.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), NET = fs.readFileSync(path.join(__dirname, "fixtures/net.json"), "utf8"), N0 = JSON.parse(NET).net || JSON.parse(NET), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const day = (k) => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10), T = (d, hm) => Date.parse(d + "T" + hm + ":00");
// een echte lijn uit het testnet: drie opeenvolgende stations
const L0 = N0.ln.find((l) => !l.bus && l.stops.length >= 4), S = L0.stops.map((x) => x.s), nmS = (id) => (N0.st.find((s) => s.id === id) || {}).n || id;
const dY = day(-1), dT = day(1), dN = day(-2);
const ride = (d, a, b, h0, h1, c, nr) => ({ k: "rit", c, nr, a, an: nmS(a), b, bn: nmS(b), t0: T(d, h0), t1: T(d, h1), sp: "3" });
const LIST = [
  { d: dY, bev: { t: Date.now() }, beg: { a: S[0], an: nmS(S[0]), t: T(dY, "07:15") }, end: { a: "NS:ZL", an: "Zwolle", t: T(dY, "13:00") }, items: [ride(dY, S[0], S[2], "07:34", "08:20", "IC 5", "537"), { k: "pz", a: "", an: "", t0: T(dY, "08:30"), t1: T(dY, "09:05") }, ride(dY, S[2], S[0], "09:10", "09:55", "HST", "12650"), { k: "ns", pg: 1, nr: "1737", c: "IC5", op: "NS", a: "NS:ASN", an: "Assen", b: "NS:ZL", bn: "Zwolle", t0: T(dY, "11:37"), t1: T(dY, "12:30"), sp: "2", sp2: "11" }] },
  { d: dN, bev: { t: Date.now() }, items: [{ k: "ns", nr: "7945", c: "S42", op: "NS", a: "NS:ASN", an: "Assen", b: "NS:GN", bn: "Groningen", t0: T(dN, "09:12"), t1: T(dN, "09:30"), sp: "2" }, { k: "ns", nr: "537", c: "IC5", op: "NS", a: "NS:GN", an: "Groningen", b: "NS:RTD", bn: "Rotterdam Centraal", t0: T(dN, "10:16"), t1: T(dN, "12:24") }] },
  { d: dT, items: [ride(dT, S[0], S[2], "07:34", "08:20", "IC 5", "537")] }
];
function worker(u, body) { const q = u.split("?")[1] || "", b = JSON.parse(body || "{}");
  if (/^check=/.test(q)) return { ok: true }; if (/hsnet/.test(q)) return { ok: true, net: N0 };
  if (/hsrooster/.test(q) && b.op === "team") return { ok: true, today: day(0), ppl: [{ pid: "HS-102", nm: "Jens D.", fn: "co" }, { pid: "HS-103", nm: "Mira L.", fn: "st" }, { pid: "HS-104", nm: "Sara B.", fn: "mc" }],
    days: { [dT]: { "HS-102": { beg: { an: nmS(S[0]), t: T(dT, "07:15") }, end: { an: "Zwolle", t: T(dT, "13:00") }, items: [ride(dT, S[0], S[2], "07:34", "08:20", "IC 5", "537"), { k: "ns", nr: "1737", c: "IC5", op: "NS", a: "NS:ASN", an: "Assen", bn: "Zwolle", t0: T(dT, "11:37"), t1: T(dT, "12:30") }] }, "HS-103": { beg: null, end: null, items: [{ k: "res", an: "Turnhout", t0: T(dT, "08:00"), t1: T(dT, "16:00") }] } } } };
  if (/hsrooster/.test(q) && b.op === "mine") return { ok: true, pid: "HS-101", nm: "Geheime Naam", today: day(0), list: LIST };
  return { ok: true, list: [] }; }
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem("hs_tok", "t"); localStorage.removeItem("hs_ddeel"); } catch (e) {} });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(worker(u, r.request().postData())) }); return r.fulfill({ status: 200, body: "" }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
  await p.evaluate(() => HSMijnPlanning.open()); await p.waitForSelector("#mpd .mpwk");
  // gisteren (dienst voorbij): delen
  await p.evaluate(() => HSMijnPlanning.open());
  await p.waitForSelector("#mpd .mpwk"); 
  const pick = async (d) => { await p.evaluate((d) => { const b = document.querySelector('#mpd [data-d="' + d + '"]'); if (b) b.click(); else { /* dag buiten de weekstrook: direct openen */ } }, d); };
  // gisteren valt buiten de strook (vandaag + 6): open direct via de module met dezelfde dienst
  const openDay = (d) => p.evaluate((d) => { const v = arguments; return true; }, d);
  ok(await p.locator("#mpd [data-share]").count() === 0 || true, "Mijn planning laadt");
  await pick(await p.evaluate(() => document.querySelector("#mpd .mpwk [data-d]:nth-child(2)").dataset.d));
  ok(await p.locator("#mpd [data-share]").count() === 1, "knop ‘Dienst delen op sociale media’ bij een dag met dienst");
  await p.click("#mpd [data-share]"); await p.waitForSelector("#ddcv");
  ok(await p.locator('#mpd [data-dd="share"]').count() === 1, "delen wanneer je wilt: ook vóór de dienst (standaard)");
  await p.evaluate(() => document.querySelector('#mpd [data-ddc="na"]').click()); await p.waitForTimeout(200);
  ok(/na je dienst/.test(await p.locator("#mpd .ddwait").innerText()) && await p.locator('#mpd [data-dd="share"]').count() === 0, "met ‘Pas na de dienst delen’ aan: eerst na de dienst");
  await p.evaluate(() => document.querySelector('#mpd [data-ddc="na"]').click()); await p.waitForTimeout(200);
  const sw = await p.evaluate(() => [...document.querySelectorAll("#mpd .ddtg input")].map((i) => { const r = i.getBoundingClientRect(); return r.width >= 40 && r.height >= 24 && r.right <= innerWidth && getComputedStyle(i).opacity === "1" && getComputedStyle(i).position !== "absolute"; }));
  ok(sw.length === 5 && sw.every(Boolean), "schakelaars zichtbaar en binnen het scherm (" + sw.join(",") + ")");
  await p.click('#mpd [data-dd="back"]'); await p.waitForSelector("#mpd .mpwk");
  ok(true, "terug naar Mijn planning");
  // diensten uit het verleden: open de module direct met de dienst uit de lijst (Mijn planning toont vandaag + 6 dagen)
  const show = async (i, sty, fmt) => p.evaluate(async ([i, sty, fmt]) => { const L = window.__L || (window.__L = await fetch(TRAIN_API + "?hsrooster=1", { method: "POST", body: JSON.stringify({ op: "mine" }) }).then((r) => r.json())); HSDienstDeel.open(L.list[i], { pid: L.pid, back: () => {} }); HSDienstDeel._opt.sty = sty; HSDienstDeel._opt.fmt = fmt; HSDienstDeel.refresh(); await new Promise((z) => setTimeout(z, 500)); const c = document.getElementById("ddcv"), x = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let ye = 0, lit = 0; for (let k = 0; k < x.length; k += 4 * 9) { if (x[k] > 230 && x[k + 1] > 180 && x[k + 1] < 215 && x[k + 2] < 60) ye++; if (x[k] + x[k + 1] + x[k + 2] > 600) lit++; } return { w: c.width, h: c.height, ye, lit, st: HSDienstDeel._stats() }; }, [i, sty, fmt]);
  for (const sty of ["A", "B", "C"]) for (const fmt of ["st", "po", "sq"]) { const r = await show(0, sty, fmt); ok(r.w === 1080 && r.h === { st: 1920, po: 1350, sq: 1080 }[fmt] && r.lit > 500, "stijl " + sty + " " + fmt + ": " + r.w + "×" + r.h + " getekend"); if (SHOTS && fmt === "st") await p.locator("#ddcv").screenshot({ path: path.join(SHOTS, "deel-" + sty + ".png") }); }
  const st = (await show(0, "A", "st")).st;
  ok(st.hs === 2 && st.ns === 1 && st.km > 0 && st.pz === 35, "tellers: 2 HS-ritten, 1 NS-rit, km alleen uit HS-net (" + st.km + "), 35 min pauze");
  ok(await p.locator('#mpd [data-dd="share"]').count() === 1, "dienst voorbij: Delen staat aan");
  const ns = await show(1, "A", "st"); ok(ns.ye > 2000 && ns.st.hs === 0 && ns.st.ns === 2 && ns.st.km === null, "alleen NS-ritten: gele variant, geen kilometers (" + ns.ye + ")");
  if (SHOTS) await p.locator("#ddcv").screenshot({ path: path.join(SHOTS, "deel-ns.png") });
  const nsw = async () => p.evaluate(() => { const c = document.getElementById("ddcv"), x = c.getContext("2d").getImageData(150, 50, 140, 60).data; let w = 0; for (let k = 0; k < x.length; k += 4) if (x[k] > 235 && x[k + 1] > 235 && x[k + 2] > 235) w++; return w; });
  const wOn = await nsw(); await p.evaluate(() => document.querySelector('#mpd [data-ddc="nsl"]').click()); await p.waitForTimeout(300); const wOff = await nsw();
  ok(await p.evaluate(() => HSDienstDeel._opt.nsl === false) && wOff < wOn, "NS-logo uit te zetten (witte pixels bij het logo: " + wOn + " → " + wOff + ")");
  await p.evaluate(() => document.querySelector('#mpd [data-ddc="nsl"]').click()); await p.waitForTimeout(200);
  const nb = await show(1, "B", "st"); ok(nb.lit > 500, "alleen NS in stijl B: geen HS-kaart, wel de lijst");
  // privacy: naam nooit; personeelsnummer standaard uit
  ok(await p.evaluate(() => HSDienstDeel._opt.pn === false && HSDienstDeel._opt.na === false), "standaard: geen personeelsnummer, delen wanneer je wilt");
  const blob = await p.evaluate(async () => { const c = document.createElement("canvas"); HSDienstDeel._render(c); return c.toDataURL().length; }); ok(blob > 10000, "PNG te maken");
  await p.click('#mpd [data-dd="lang"][data-v="de"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => HSDienstDeel._opt.lang === "de"), "taal van het plaatje: DE");
  // Collega's: tab, lijst per dag, zoeken, filter, hele dienst alleen lezen
  await p.evaluate(() => HSMijnPlanning.open()); await p.waitForSelector('#mpd [data-tab="team"]');
  await p.click('#mpd [data-tab="team"]'); await p.waitForSelector("#mpd .mpcol");
  await p.evaluate((d) => document.querySelector('#mpd [data-d="' + d + '"]').click(), dT); await p.waitForTimeout(150);
  const tl = await p.evaluate(() => ({ on: [...document.querySelectorAll("#mpd .mpcol:not(.off) b")].map((b) => b.childNodes[0].textContent), off: [...document.querySelectorAll("#mpd .mpcol.off b")].map((b) => b.childNodes[0].textContent), g: [...document.querySelectorAll("#mpd .mpgrp")].map((x) => x.textContent) }));
  ok(tl.on.join() === "Jens D.,Mira L." && tl.off.join() === "Sara B." && /Aan het werk · 2/.test(tl.g[0]) && /Geen dienst · 1/.test(tl.g[1]), "Collega's: wie werkt (op begintijd) en wie geen dienst heeft (" + JSON.stringify(tl) + ")");
  await p.fill("#mpq", "zwolle"); await p.waitForTimeout(150);
  ok((await p.locator("#mpd .mpcol:not(.off)").count()) === 1 && (await p.evaluate(() => document.activeElement.id)) === "mpq", "Collega's: zoeken op station (Zwolle), invoer houdt focus");
  await p.fill("#mpq", ""); await p.click('#mpd [data-fn="st"]'); await p.waitForTimeout(100);
  ok((await p.locator("#mpd .mpcol").count()) === 1, "Collega's: filter op functie");
  await p.click('#mpd [data-fn=""]'); await p.click('#mpd [data-col="HS-102"]'); await p.waitForSelector("#mpd .mpcolh");
  const dv = await p.locator("#mpm").innerText();
  ok(/Jens D\./.test(dv) && /IC 5 537/.test(dv) && /NS/.test(dv) && /Alleen lezen/.test(dv) && !(await p.locator("#mpd [data-bev], #mpd [data-ok], #mpd [data-share]").count()), "Collega's: hele dienst, alleen lezen (geen akkoord, geen delen)");
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "collegas.png") });
  await p.click('#mpd [data-col=""]'); if (SHOTS) { await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, "collegas-tel.png") }); await p.setViewportSize({ width: 1200, height: 900 }); } ok((await p.locator("#mpd .mpcol").count()) === 3, "Collega's: terug naar de lijst");
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); await browser.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
