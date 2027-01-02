// HS In dienst: hoe staan de ritten van je dienst ervoor (labels + rode balk). HS uit HS Net met storing, NS live per treinnummer (nagebootst), bus zonder live data.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
/* een echte HS-rit uit het testnet: eerste vertrek uit Turnhout (s25) over ≥ 10 min */
global.window = global; global.sessionStorage = { getItem() { return null; }, setItem() {} };
require(path.join(ROOT, "hs-net.js")); const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); const NET = NETJ.net || NETJ; HS.net.use(NET);
const NOW = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d.getTime(); })() /* vaste klok: vandaag 12:00, anders vallen latere ritten 's avonds na middernacht */, M = 6e4, d0 = (() => { const d = new Date(NOW); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })();
const dep = HS.net.departures("s25", new Date(NOW + 10 * M), 10).find((e) => !e.bus && e.nr && new Date(e.t).toDateString() === new Date(NOW).toDateString());
if (!dep) { console.log("geen vertrek vandaag meer in het testnet: overgeslagen"); process.exit(0); }
const nxt = dep.trip.stops[dep.j + 1] || dep.trip.stops[dep.trip.stops.length - 1], bnm = (NET.st.find((s) => s.id === nxt.s) || {}).n || "Herentals";
const ITEMS = [
  { k: "rit", nr: String(dep.nr), c: "IC", a: "s25", an: "Turnhout", anf: "Turnhout", b: nxt.s, bn: bnm, bnf: bnm, t0: dep.t, t1: dep.t + 20 * M, sp: dep.tr || "" },
  { k: "ns", nr: "527", c: "IC", op: "NS", a: "NS:ZL", an: "Zwolle", anf: "Zwolle", b: "NS:GN", bn: "Groningen", bnf: "Groningen", t0: dep.t + 60 * M, t1: dep.t + 120 * M, sp: "5" },
  { k: "ns", pg: 1, bt: "bus", nr: "300", c: "Bus", op: "Qbuzz", an: "Groningen Station", anf: "Groningen Station", bn: "Assen", bnf: "Assen", t0: dep.t + 130 * M, t1: dep.t + 170 * M, sp: "" }];
const MINE = { ok: true, pid: "HS-102", now: NOW, today: d0, nm: "HS-Personeel", list: [{ d: d0, pid: "HS-102", items: ITEMS, bev: { t: NOW } }] };
let STAT = { type: "storing", at: "s25", mode: "ux", from: NOW - 36e5, until: 0, nl: "Storing in Turnhout.", fr: "Dérangement à Turnhout." };
const iso = (t) => new Date(t).toISOString();
const JOURNEY = { stops: [{ n: "Zwolle", pd: iso(ITEMS[1].t0), ad: iso(ITEMS[1].t0 + 7 * M), ptr: "5", atr: "3b", x: false }, { n: "Groningen", pa: iso(ITEMS[1].t1), aa: iso(ITEMS[1].t1 + 7 * M), x: false }], nr: "527" };
let JQ = 0;
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 400, height: 900 } }); await ctx.clock.install({ time: NOW });
  const S0 = { on: true, t: NOW - 30 * M, nr: "HS-102", nm: "HS-Personeel", fn: 1, s0: "Turnhout", log: [] };
  await ctx.addInitScript((S) => { try { sessionStorage.setItem("hs_tok", "T".repeat(43)); if (!localStorage.getItem("hsdienst")) localStorage.setItem("hsdienst", JSON.stringify({ S, lang: "nl", rev: 1 })); } catch (e) {} }, S0);
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(), b = JSON.parse(r.request().postData() || "{}"), J = (x) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(x) });
    if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    if (/hsrooster/.test(u) && b.op === "mine") return J(MINE);
    if (/hsnet=/.test(u)) return J({ ok: true, net: NET });
    if (/hsstatus/.test(u)) return J({ ok: true, status: STAT });
    if (/journey=527/.test(u)) { JQ++; return J(JOURNEY); }
    if (/disruptions/.test(u)) return J({ disruptions: [{ id: "d1", title: "Seinstoring Zwolle", active: true, st: ["ZL"] }] });
    return J({ ok: true }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(base + "hs_in_dienst.html"); await p.waitForTimeout(2500);
  const rows = async () => p.$$eval("#rs .rsl li", (L) => L.map((l) => l.innerText.replace(/\s+/g, " ")));
  let R = await rows(); const hsRow = R.find((t) => t.includes(String(dep.nr)) && t.includes("Turnhout")), nsRow = R.find((t) => /527/.test(t)), busRow = R.find((t) => /300/.test(t));
  ok(hsRow && /rijdt niet/.test(hsRow) && /HS Net · storing/.test(hsRow), "HS-rit: ‘rijdt niet’, bron HS Net · storing (" + (hsRow || "").slice(0, 90) + ")");
  ok(nsRow && /\+7/.test(nsRow) && /spoor 3b/.test(nsRow) && /NS live · Seinstoring Zwolle/.test(nsRow), "NS-rit: +7, spoor 3b, NS live · Seinstoring Zwolle");
  const tijd = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  ok(hsRow.includes(tijd(ITEMS[0].t1)) && nsRow.includes("+7 " + tijd(ITEMS[1].t1)) && busRow.includes(tijd(ITEMS[2].t1)), "uitstaptijd bij elke rit, NS 7 min later aangegeven");
  ok((await p.textContent("#rsb")).includes("uitstappen " + tijd(ITEMS[0].t1)), "volgende rit met de uitstaptijd");
  ok(busRow && /geen live data/.test(busRow), "bus: ‘geen live data’ (nooit verzonnen)");
  ok(await p.locator("#rs .rsal").count() === 1 && /Je volgende trein rijdt niet/.test(await p.textContent("#rs .rsal")), "rode balk: ‘Je volgende trein rijdt niet’");
  ok(/Vervangende bus \d\d:\d\d/.test(await p.textContent("#rs .rsal")), "met de vervangende bus");
  ok(await p.locator("#rs .rsal [data-rk='ask']").count() === 1, "knop Bijsturing vragen in de balk");
  await p.click("#rs .rsal [data-rk='ask']"); await p.waitForSelector("#rsh.open [data-rw='uitval']");
  ok(/Mijn voertuig valt uit/.test(await p.textContent("#rsh")), "opent Bijsturing vragen (met ‘Mijn voertuig valt uit’)");
  await p.click("#rsh [data-rx]").catch(() => p.keyboard.press("Escape")); await p.waitForTimeout(200);
  const nx = await p.evaluate(() => JSON.parse(localStorage.getItem("hsdienst")).S.nx);
  ok(nx && nx.k === "x" && nx.t === ITEMS[0].t0 && /Herentals|\w/.test(nx.to), "volgende rit voor het horloge in de stand (S.nx, k=x)");
  const jq = JQ; await p.evaluate(() => render()); await p.waitForTimeout(300); ok(JQ === jq, "NS niet bij elke tekenbeurt opnieuw gevraagd");
  /* storing voorbij */
  STAT = { type: "operationeel", nl: "", fr: "" };
  await p.evaluate(() => { HS.net.loadDis().then(() => HS.net.load(true)).then(() => render()); }); await p.waitForTimeout(1200);
  R = await rows(); const hs2 = R.find((t) => t.includes(String(dep.nr)) && t.includes("Turnhout"));
  ok(hs2 && /op tijd/.test(hs2) && await p.locator("#rs .rsal").count() === 0, "storing voorbij: ‘op tijd’ en geen rode balk");
  /* Frans */
  await p.click("#bf"); await p.waitForTimeout(400); R = await rows();
  ok(R.some((t) => /pas de données en direct/.test(t)) && R.some((t) => /voie 3b/.test(t)), "Frans: ‘pas de données en direct’, ‘voie 3b’");
  /* in de trein: waar en hoe laat uitstappen */
  await p.click("#bn"); await p.waitForTimeout(1500); await p.evaluate((i) => { S.p = 0; }, ITEMS[1]); await ctx.clock.setFixedTime(ITEMS[1].t0 + 10 * M); await p.evaluate(() => render()); await p.waitForTimeout(500);
  const bd = (await p.innerText("#rsb")).replace(/\s+/g, " "); ok(/^Uitstappen/i.test(bd) && bd.includes("+7 " + tijd(ITEMS[1].t1)) && /Groningen/.test(bd) && /Bus 300/.test(bd), "in de trein: " + bd.slice(0, 120));
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/ritstatus.png", fullPage: true });
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
