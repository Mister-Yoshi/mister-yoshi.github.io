// Rit rijdt niet, in de browser met de echte Worker-code: labels en vraag in de Planning, kaart en keuzevenster (Was/Wordt) in HS In dienst. NS en Transitous zijn nagebootst.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/rijdtniet-ui.js
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r);
});
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  const real = Date.now, off = Date.parse(new Date(real()).toISOString().slice(0, 10) + "T11:00:00Z") - real(); Date.now = () => real() + off; // vaste klok: rond het middaguur
  // de echte Worker, met KV en HsKern in het geheugen
  const bundle = path.join(os.tmpdir(), "hs-worker-rv.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", NS_KEY: "test", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  let X = {}; const iso = (t) => new Date(t).toISOString(), J = (o) => new Response(JSON.stringify(o), { status: 200 }), ST = { ZL: "Zwolle", ASN: "Assen", GN: "Groningen" }, T0 = Math.floor(Date.now() / 6e4) * 6e4, mn = 6e4;
  const TR = { 527: ["ZL", "ASN", T0 + 60 * mn, T0 + 105 * mn], 531: ["ZL", "ASN", T0 + 90 * mn, T0 + 135 * mn], 540: ["ASN", "GN", T0 + 112 * mn, T0 + 130 * mn], 542: ["ASN", "GN", T0 + 142 * mn, T0 + 160 * mn] };
  globalThis.fetch = async (u) => { const q = new URL(String(u)).searchParams;
    if (/\/v2\/journey/.test(u)) { const nr = q.get("train"), t = TR[nr]; if (!t) return J({ payload: { stops: [] } }); return J({ payload: { stops: [{ stop: { name: ST[t[0]] }, departures: [{ plannedTime: iso(t[2]), actualTime: iso(t[2]), plannedTrack: "5", actualTrack: "5", cancelled: !!X[nr] }] }, { stop: { name: ST[t[1]] }, arrivals: [{ plannedTime: iso(t[3]), cancelled: !!X[nr] }] }] } }); }
    if (/\/v3\/trips/.test(u)) { const a = q.get("fromStation"), b = q.get("toStation"), t = Date.parse(q.get("dateTime")); return J({ trips: Object.keys(TR).filter((n) => TR[n][0] === a && TR[n][1] === b && TR[n][2] >= t).map((n) => ({ status: X[n] ? "CANCELLED" : "NORMAL", legs: [{ travelType: "PUBLIC_TRANSIT", cancelled: !!X[n], origin: { name: ST[a], stationCode: a, plannedDateTime: iso(TR[n][2]), plannedTrack: "5" }, destination: { name: ST[b], stationCode: b, plannedDateTime: iso(TR[n][3]) }, product: { categoryCode: "IC", number: n, operatorName: "NS" } }] })) }); }
    if (/geocode/.test(u)) return J([{ id: "nl:gn", name: "Groningen, Hoofdstation" }]);
    if (/stoptimes/.test(u)) return J({ stopTimes: [{ place: { name: "Groningen, Hoofdstation", scheduledDeparture: iso(T0 + 180 * mn), departure: iso(T0 + 184 * mn), stopId: "nl:gn" }, mode: "BUS", realTime: true, routeShortName: "300", headsign: "Emmen", agencyName: "Qbuzz", tripId: "r1" }] });
    throw new TypeError("geen internet in de test: " + String(u).slice(0, 60)); };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const ST0 = (net.net || net).st[0];
  await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1, sp: ST0.n } }); // standplaats = eerste station van het testnet
  const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token;
  const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;

  await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Sara Vos", fn: "co", tr: 1 } });
  const P103 = (await kern({ op: "sesNew", via: "pin", pid: "HS-103", role: "pers" })).token;
  const api = async (tok, b) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, b)) }), env, wctx)).json();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }), /* altijd de Amsterdamse dag, ook op GitHub (UTC) rond middernacht */ now = Date.now(), min = 6e4;
  const trein = (nr, x) => { const [a, b, p, q] = TR[nr]; return Object.assign({ k: "ns", nr: String(nr), c: "IC", op: "NS", a: "NS:" + a, an: ST[a], anf: ST[a], b: "NS:" + b, bn: ST[b], bnf: ST[b], t0: p, t1: q, sp: "5" }, x); };
  const bus = { k: "ns", pg: 1, bt: "bus", nr: "300", c: "Bus", op: "Qbuzz", dir: "Emmen", an: "Groningen, Hoofdstation", anf: "Groningen, Hoofdstation", bn: "Emmen, Station", bnf: "Emmen, Station", t0: T0 + 180 * mn, t1: T0 + 240 * mn, sp: "" };
  for (const p of ["HS-102", "HS-103"]) await api(ADM, { op: "save", d: today, pid: p, rev: 0, items: [trein(527), trein(540), bus] });
  const tick = async () => { const P = []; await W.scheduled({ cron: "* * * * *", scheduledTime: Date.now() }, env, { waitUntil(p) { P.push(p); } }); while (P.length) await Promise.all(P.splice(0)); };
  await tick();
  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); };
  const errs = [];
  const page = async (tok, role, vp, ls, tl) => { const c = await browser.newContext({ viewport: vp || { width: 1300, height: 900 }, timezoneId: "Europe/Amsterdam" });
    await c.addInitScript((off) => { const D0 = Date, n0 = D0.now.bind(D0); window.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(n0() + off); } static now() { return n0() + off; } }; }, off); /* clock.install telt de verschoven klok van deze test er dubbel bij op */ await c.addInitScript((a) => { try { sessionStorage.setItem("hs_tok", a[0]); sessionStorage.setItem("hs_role", a[1]); if (a[2]) localStorage.setItem("hsdienst", a[2]); if (a[3] === "de") localStorage.setItem("hsstart4", JSON.stringify({ nl: 0, fr: 0, de: 1 })); } catch (e) {} }, [tok, role, ls || "", tl || ""]);
    await c.route(/^(?!http:\/\/127\.0\.0\.1)/, route); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };

  const shot = (p, n) => process.env.SHOT ? p.screenshot({ path: "/tmp/rv-" + n + ".png" }) : null;
  const ls = (nr, nm) => JSON.stringify({ S: { on: true, t: Date.now() - 36e5, nr, nm, fn: 1, s0: "Zwolle", log: [] }, lang: "nl", rev: 1 });

  // 1. alles rijdt: labels in de Planning
  const A = await page(ADM, "adm"); await A.goto(base + "hs_diensten.html"); await A.waitForTimeout(1200); await A.evaluate(() => HSPlanning.open()); await A.waitForSelector("#pld .pc .rvl");
  let c = await A.textContent("#pld .pc"); ok(/op tijd/.test(c) && /\+4/.test(c) && await A.locator("#pld .plrv").count() === 0, "planning: trein op tijd (NS), bus +4 (Transitous), geen vraag");

  // 2. trein geschrapt: kaart en venster bij de collega
  const P = await page(P102, "pers", { width: 390, height: 844 }, ls("HS-102", "Jules Martin")); X[527] = 1; await kern({ op: "mset", k: "rslive", key: today, val: null }); await tick();
  await P.goto(base + "hs_in_dienst.html#keuze"); await P.waitForSelector("#rvd[open]", { timeout: 9000 });
  let v = await P.innerText("#rvd"); ok(/IC 527 van \d\d:\d\d rijdt niet/.test(v) && /volgens NS/.test(v) && /Wat doe je\?/.test(v) && /Was/.test(v) && /Wordt/.test(v), "tik op de melding: het venster met Was en Wordt opent meteen");
  ok(await P.locator("#rvd .rvs button").count() >= 3 && /Volgende trein nemen/.test(v) && /IC 531 om/.test(v) && /daarna IC 542/.test(v) && /zelfde eindtijd/.test(v), "keuzes met gevolg: IC 531, daarna IC 542, zelfde eindtijd");
  ok(await P.locator("#rvd li.x").count() === 1 && await P.locator("#rvd li.n").count() === 2, "Was: de geschrapte rit rood, Wordt: twee nieuwe ritten groen");
  await shot(P, "venster"); ok(await P.evaluate(() => document.querySelector("#rvd").scrollWidth <= document.querySelector("#rvd").clientWidth), "past op een telefoon van 390 breed");
  ok(await P.locator("#rvd .rvg section:nth-child(2) .rv-y", { hasText: "sluit niet aan" }).count() === 0, "trein naar Groningen en bus vanaf Groningen, Hoofdstation sluiten aan");
  await P.locator("#rvd .rvs button", { hasText: "Rit laten vervallen" }).click(); ok(/sluit niet aan/.test(await P.innerText("#rvd .rvg section:nth-child(2)")), "laten vervallen: in Wordt staat waar het niet aansluit");
  await P.locator("#rvd .rvs button", { hasText: "Reserve" }).click(); ok(/Reserve/.test(await P.innerText("#rvd .rvg section:nth-child(2)")) && await P.evaluate(() => document.activeElement.getAttribute("aria-checked") === "true"), "andere keuze: Wordt past zich aan, focus blijft");
  await P.click("#rvd [data-rvx]"); await P.waitForSelector("#rsn .rvk"); const k = await P.innerText("#rsn .rvk"); ok(/rijdt niet/.test(k) && /Kies wat je doet/.test(k) && await P.locator("#rs .rsal").count() === 0, "sluiten: de kaart blijft staan, zonder dubbele rode balk");
  await shot(P, "kaart"); ok(/300[\s\S]*\+4/.test(await P.innerText("#rs .rsl")), "HS In dienst: bus nu ook met live stand");

  // 3. de bijsturing ziet de vraag (Sara heeft geen meldingen: meteen kiezen)
  await A.evaluate(() => { HSPlanning.open(); }); await A.waitForSelector("#pld .plrv"); let q = await A.locator("#pld .plrv").allInnerTexts();
  ok(q.length === 2 && q.every((x) => /rijdt niet/.test(x)) && await A.locator("#pld .pc .rvl.rv-x").count() === 2, "planning: vraag in ‘Wacht op jou’ en rood label bij de rit"); await shot(A, "planning");
  await P.click("#rsn .rvk [data-rv]"); await P.click("#rvd [data-rvgo]"); await P.waitForSelector("#rvd .rvo"); ok(/Gekozen: volgende trein nemen/.test(await P.innerText("#rvd")), "collega kiest: volgende trein");
  await P.click("#rvd [data-rvx]"); await P.waitForSelector("#rsn .rvk.g"); ok(/531/.test(await P.innerText("#rs .rsl")) && !/527/.test(await P.innerText("#rs .rsl")), "de dienst is meteen aangepast"); await shot(P, "gekozen");
  await A.evaluate(() => { HSPlanning.open(); }); await A.waitForSelector("#pld .plrv.g"); ok(/Jules M\. koos: volgende trein nemen/.test(await A.innerText("#pld .plrv.g")), "planning: ‘Jules M. koos …’ met Prima en Aanpassen");
  await A.click("#pld .plrv.g [data-rv]"); await A.waitForFunction(() => !document.querySelector("#pld .plrv.g")); ok(true, "Prima: weg uit de lijst");
  await A.click("#pld .plrv [data-rv]"); await A.waitForSelector("#rvd[open]"); ok(/dienst van Sara V\.\?/.test(await A.innerText("#rvd")) && /Zo bijsturen/.test(await A.innerText("#rvd")) && /Zelf aanpassen/.test(await A.innerText("#rvd")), "bijsturing: zelfde venster met Zo bijsturen en Zelf aanpassen"); await shot(A, "bij");
  await A.click("#rvd [data-rvgo]"); await A.waitForSelector("#rvd .rvo"); ok(/Sara V\. krijgt een melding/.test(await A.innerText("#rvd")), "bijgestuurd"); await A.click("#rvd [data-rvx]"); await A.waitForTimeout(500);
  ok(/wacht op akkoord/.test(await A.innerText("#pld .plc")), "de gewone weg daarna: Sara bevestigt");
  await A.click('#pld [data-ed="HS-102"]'); await A.waitForTimeout(300); ok(await A.locator("#pld .pli").count() > 0, "de bewerker werkt nog");

  // 4. Duits
  X[531] = 1; await kern({ op: "mset", k: "rslive", key: today, val: null }); await tick(); const G = await page(P102, "pers", { width: 390, height: 844 }, ls("HS-102", "Jules Martin"), "de"); await G.goto(base + "hs_in_dienst.html#keuze"); await G.waitForSelector("#rvd[open]", { timeout: 9000 }); v = await G.innerText("#rvd");
  ok(/IC 531 um .* fällt aus/.test(v) && /Was machst du\?/.test(v) && !/rijdt|Wordt/.test(v), "Duits: één taal in het venster");

  ok(!errs.length, "geen fouten " + errs.join(" | "));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
