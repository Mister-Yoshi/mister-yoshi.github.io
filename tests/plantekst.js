// Planning: ritten uit tekst. Treinen (NS: ?stations, ?station, ?journey) en bus (?bushalte, ?btmdep, ?bustrip) worden nagebootst; de planning zelf loopt via de echte Worker in het geheugen.
// Lokaal: node tests/plantekst.js
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  const bundle = path.join(os.tmpdir(), "hs-worker-plantekst.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  /* Transitous nagebootst: twee haltes, vertrekken vanaf de gevraagde tijd, één rit met drie haltes */
  let BASE = 0; const iso = (t) => new Date(t).toISOString(), J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });

  globalThis.fetch = async (u) => { throw new TypeError("geen internet in de test: " + String(u).slice(0, 60)); };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const ST0 = (net.net || net).st[0];
  await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1, sp: ST0.n } });
  const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token;
  /* morgen, lokale tijd */
  const d0 = new Date(); d0.setDate(d0.getDate() + 1); const Y = d0.getFullYear(), Mo = d0.getMonth(), Dd = d0.getDate();
  const DAY = Y + "-" + String(Mo + 1).padStart(2, "0") + "-" + String(Dd).padStart(2, "0"), T = (h, m) => new Date(Y, Mo, Dd, h, m).toISOString();
  const STN = [{ c: "ASN", n: "Assen", u: "8400050" }, { c: "MP", n: "Meppel", u: "8400433" }, { c: "ZL", n: "Zwolle", u: "8400747" }, { c: "GN", n: "Groningen", u: "8400263" }];
  const DEP = { ASN: [{ plannedDateTime: T(9, 52), direction: "Zwolle", plannedTrack: "3", product: { number: "8812", lineNumber: "S61", categoryCode: "SPR", shortCategoryName: "Sprinter", operatorName: "NS" } },
                      { plannedDateTime: T(9, 52), direction: "Zwolle", plannedTrack: "1", product: { number: "512", categoryCode: "IC", shortCategoryName: "IC", operatorName: "NS" } }],
                GN: [{ plannedDateTime: T(23, 18), direction: "Zwolle", plannedTrack: "7", product: { number: "768", categoryCode: "IC", shortCategoryName: "IC", operatorName: "NS" } },
                     { plannedDateTime: T(23, 19), direction: "Assen", plannedTrack: "5", product: { number: "9968", categoryCode: "SPR", shortCategoryName: "Sprinter", operatorName: "NS" } }] };
  const JRN = { "8812": [{ n: "Assen", uic: "8400050", pd: T(9, 52) }, { n: "Hoogeveen", uic: "x", pa: T(10, 10) }, { n: "Meppel", uic: "8400433", pa: T(10, 21), ptr: "2" }],
                "512": [{ n: "Assen", uic: "8400050", pd: T(9, 52) }, { n: "Zwolle", uic: "8400747", pa: T(10, 30) }],
                "768": [{ n: "Groningen", uic: "8400263", pd: T(23, 18) }, { n: "Assen", uic: "8400050", pa: T(23, 35) }],
                "9968": [{ n: "Groningen", uic: "8400263", pd: T(23, 19) }, { n: "Haren", uic: "y", pa: T(23, 25) }, { n: "Assen", uic: "8400050", pa: T(23, 36) }] };
  const SEEN = [];
  const fake = (u) => { const q = new URL(u).searchParams; SEEN.push(u.slice(u.indexOf("?")));
    if (q.has("stations")) return { stations: STN };
    if (q.has("from") && q.has("to")) return { trips: q.get("from") === "ASN" && q.get("to") === "MP" ? [
      { legs: [{ o: { n: "Assen", pt: T(9, 52), ptr: "3" }, d: { n: "Meppel", pt: T(10, 21), ptr: "2" }, p: { c: "SPR", n: "Sprinter", nr: "8812" } }] },
      { legs: [{ o: { n: "Assen", pt: T(9, 52), ptr: "3" }, d: { n: "Meppel", pt: T(10, 21), ptr: "2" }, p: { c: "SPR", n: "Sprinter", nr: "8812" } }, { walk: true, o: { n: "Meppel" }, d: { n: "Meppel" } }] },
      { legs: [{ o: { n: "Assen", pt: T(10, 22), ptr: "3" }, d: { n: "Meppel", pt: T(10, 51), ptr: "2" }, p: { c: "SPR", n: "Sprinter", nr: "8816" } }] }] : q.get("from") === "ZL" ? [{ legs: [{ o: { n: "Zwolle", pt: T(13, 52), ptr: "16" }, d: { n: "Assen", pt: T(14, 50), ptr: "2" }, p: { c: "ST", n: "Blauwnet Arriva Stoptrein", nr: "36141" } }] }] : [] };
    if (q.has("station")) return { payload: { departures: DEP[q.get("station")] || [] } };
    if (q.has("journey")) return { op: q.get("journey") === "35743" ? "Blauwnet K" : "NS", stops: JRN[q.get("journey")] || [] };
    if (q.has("bushalte")) return /groningen/i.test(q.get("bushalte")) ? { stops: [{ id: "stG", n: "Groningen", a: "Groningen" }] } : { stops: [{ id: "stS", n: "Sneek, Busstation", a: "Sneek" }] };
    if (q.has("btmdep") && q.get("rail") === "1") return { deps: q.get("btmdep") === "stG" ? [{ pt: T(17, 32), line: "RE6", nr: "81234", dir: "Leer (Ostfriesl)", op: "Arriva", t: "tripRE6", tr: "3b", sn: "Groningen", mode: "REGIONAL_RAIL" }, { pt: T(20, 48), line: "RS6", nr: "37588", dir: "Delfzijl", op: "Arriva", t: "tripRS6", tr: "4b", sn: "Groningen", mode: "REGIONAL_RAIL" }, { pt: T(20, 49), line: "RS6", nr: "37590", dir: "Delfzijl West", op: "Arriva", t: "tripRS6w", tr: "4a", sn: "Groningen", mode: "REGIONAL_RAIL" }] : [] };
    if (q.has("btmdep")) return { deps: [{ pt: T(12, 46), line: "99", dir: "Harlingen", op: "Arriva", col: "7b2d8e", t: "trip99", tr: "B", sn: "Sneek, Busstation", mode: "BUS" }, { pt: T(12, 46), line: "98", dir: "Leeuwarden", op: "Arriva", col: "7b2d8e", t: "trip98", tr: "C", sn: "Sneek, Busstation", mode: "BUS" }] };
    if (q.has("bustrip") && q.get("bustrip") === "tripRS6") return { stops: [{ n: "Groningen", pd: T(20, 48) }, { n: "Appingedam", pa: T(21, 15) }, { n: "Delfzijl West", pa: T(21, 23) }, { n: "Delfzijl", pa: T(21, 26), ptr: "1" }] };
    if (q.has("bustrip") && q.get("bustrip") === "tripRS6w") return { stops: [{ n: "Groningen", pd: T(20, 49) }, { n: "Appingedam", pa: T(21, 16) }, { n: "Delfzijl West", pa: T(21, 24) }] };
    if (q.has("bustrip") && q.get("bustrip") === "tripRE6") return { stops: [{ n: "Groningen", pd: T(17, 32) }, { n: "Bad Nieuweschans", pa: T(18, 5) }, { n: "Weener", pa: T(18, 22), ptr: "1" }] };
    if (q.has("bustrip")) return { stops: q.get("bustrip") === "trip99" ? [{ n: "Sneek, Busstation", pd: T(12, 46) }, { n: "Franeker, Station", pa: T(13, 20) }, { n: "Harlingen, Havenplein", pa: T(13, 39) }] : [] };
    return null; };
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const f = fake(u); if (f) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(f) });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); };
  const errs = [];
  const cA = await browser.newContext({ viewport: { width: 1300, height: 950 } });
  await cA.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); } catch (e) {} }, ADM);
  await cA.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const A = await cA.newPage(); A.on("pageerror", (e) => errs.push(e.message));
  await A.goto(base + "hs_diensten.html"); await A.waitForTimeout(1500);
  await A.evaluate((d) => HSPlanning.edit("", d), DAY); await A.waitForSelector('#pld [data-pid="HS-102"]', { timeout: 8000 }); await A.click('#pld [data-pid="HS-102"]'); await A.waitForSelector('#pld [data-k="tx"]', { timeout: 8000 });
  ok(/Uit tekst/.test(await A.locator('#pld [data-k="tx"]').innerText()), "Planning: tabblad ✎ Uit tekst bij Toevoegen");
  await A.click('#pld [data-k="tx"]'); await A.waitForSelector("#pltx");
  ok(!(await A.locator("#pld .plnet [data-net]").count()), "geen keuze HS/NS-stations: dat volgt uit de tekst");
  await A.fill("#pltx", ["S61 Assen - Meppel | 09:52 - 10:21", "BUS 99 (Perron B) Sneek Busstation - Harlingen Havenplein | 12:46 - 13:39", "RE6 Groningen - Weener | 17:32 - 18:22", "Groningen - Assen 23:18 - 23:35", "zomaar wat tekst", "RS6 Groningen - Delfzijl | 20:48 - 21:26"].join("\n"));
  await A.click("#pld [data-txgo]"); await A.waitForSelector("#pld [data-txadd]", { timeout: 10000 });
  if (process.env.SHOTS) await A.locator("#pld .plsec").last().screenshot({ path: "/tmp/plantekst.png" });
  const rows = await A.$$eval("#pld .pltxr", (L) => L.map((e) => ({ c: e.className, t: e.innerText.replace(/\s+/g, " ") })));
  ok(rows.length === 6, "zes regels gelezen");
  ok(/ok/.test(rows[5].c) && /20:48–21:26/.test(rows[5].t) && /Groningen → Delfzijl\b/.test(rows[5].t) && !/Delfzijl West/.test(rows[5].t) && /RS6 37588/.test(rows[5].t), "Groningen → Delfzijl: tot Delfzijl, niet Delfzijl West (en de trein die alleen tot Delfzijl West gaat valt af)");
  ok(/\(NS: .*Delfzijl/.test(rows[5].t), "bij een Transitous-rit staat waarom NS hem niet vond");
  ok(/ok/.test(rows[0].c) && /S61/.test(rows[0].t) && /Sprinter 8812/.test(rows[0].t) && /spoor 3/.test(rows[0].t) && /09:52–10:21/.test(rows[0].t), "S61 Assen → Meppel gevonden via de NS-reisplanner: Sprinter 8812, spoor 3 (dubbel en latere trein vallen af)");
  ok(/ok/.test(rows[1].c) && /Bus 99/.test(rows[1].t) && /perron B/.test(rows[1].t) && /Harlingen, Havenplein/.test(rows[1].t), "bus 99 gevonden, lijn 98 valt af, perron B");
  ok(/ok/.test(rows[2].c) && /RE6 81234/.test(rows[2].t) && /Transitous/.test(rows[2].t) && /Groningen → Weener/.test(rows[2].t), "Weener: niet bij NS → gevonden via Transitous (RE6 81234)");
  ok(!SEEN.some((s) => /bushalte=Assen/.test(s)) && !SEEN.some((s) => /rail=1/.test(s) && /stS/.test(s)), "door NS gevonden ritten gaan niet naar Transitous");
  ok(/kies/.test(rows[3].c) && (await A.locator('#pld [data-txc^="3:"]').count()) === 2, "Groningen → Assen zonder lijn: twee treinen passen → kiezen");
  ok(/no/.test(rows[4].c) && /Geen tijden/.test(rows[4].t), "regel zonder tijden → rood");
  ok(/✓ 4 gevonden/.test(await A.locator("#pld .pltxs").innerText()) && /1 kiezen/.test(await A.locator("#pld .pltxs").innerText()), "telling bovenaan");
  await A.click('#pld [data-txc="3:1"]'); ok(/9968/.test(await A.locator("#pld .pltxr").nth(3).innerText()), "andere trein gekozen (9968)");
  ok(/5 ritten toevoegen/.test(await A.locator("#pld [data-txadd]").innerText()), "knop: 5 ritten toevoegen");
  await A.click("#pld [data-txadd]"); await A.waitForTimeout(300);
  const L = await A.locator("#pld ol.pli").innerText();
  ok(/Meppel/.test(L) && /Harlingen, Havenplein/.test(L) && /9968/.test(L) && /Weener/.test(L), "ritten staan in de dienst (ook Weener)");
  ok(/toegevoegd/.test(await A.locator("#pld").innerText()), "melding: toegevoegd, nog opslaan");
  ok(SEEN.some((s) => /from=ASN&to=MP/.test(s)) && !SEEN.some((s) => /station=ASN/.test(s)) && SEEN.some((s) => /station=GN/.test(s)) && SEEN.some((s) => /btmdep=stS/.test(s)) && SEEN.some((s) => /bustrip=trip99/.test(s)), "bronnen: NS-reisplanner eerst, NS-vertrekken alleen als de planner niets vindt, busvertrekken, busrit");
  await A.click("#pld [data-save]"); await A.waitForTimeout(1500);
  const lst = await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ op: "list", d: DAY, token: ADM }) }), env, wctx)).json();
  const v = (lst.list || []).filter((x) => x.pid === "HS-102")[0], it = (v && v.items) || [];
  ok(it.length === 5 && it.some((x) => x.nr === "37588" && x.bn === "Delfzijl") && it.every((x) => x.k === "ns" && x.pg === 1) && it.some((x) => x.bt === "bus" && x.sp === "B") && it.some((x) => x.nr === "8812" && x.sp === "3" && x.sp2 === "2") && it.some((x) => x.nr === "81234" && !x.bt && x.bn === "Weener"), "opgeslagen: 5 ritten als passagieren, bus met perron B, trein met sporen, Transitous-trein naar Weener");
  // de echte vervoerder: niet elke Nederlandse trein is van NS
  const nm = await A.evaluate(() => ["NS", "Blauwnet A", "Blauwnet K", "RRReis Keolis Sprinter", "RRReis A", "R-net Qb", "R-net NS Sprinter", "Arriva Stoptrein", "Deutsche Bahn Sneltrein", "DB", "Eurobahn Stoptrein", "EUROSTAR", "ICE", "NS Int", "VIAS", "Sprinter", "GoVolta", ""].map(HS.opNaam).join("|"));
  ok(nm === "NS|Arriva|Keolis|Keolis|Arriva|Qbuzz|NS|Arriva|DB|DB|Eurobahn|Eurostar|NS International|NS International|VIAS||GoVolta|", "namen van NS worden de echte vervoerder: " + nm);
  const zet = async (x) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: ADM, d: DAY, pid: "HS-102" }, x)) }), env, wctx)).json();
  await zet({ op: "save", rev: v.rev, items: [{ k: "ns", nr: "35743", c: "ST", op: "NS", a: "NS:ZL", an: "Zwolle", b: "NS:GN", bn: "Groningen", t0: Date.parse(T(8, 0)), t1: Date.parse(T(9, 0)) }] });
  await A.evaluate(() => HSPlanning.load()); await A.waitForTimeout(600); await A.evaluate((d) => HSPlanning.edit("HS-102", d), DAY);
  await A.waitForFunction(() => /Keolis/.test((document.querySelector("#pld ol.pli") || {}).innerText || ""), null, { timeout: 6000 }).catch(() => {});
  ok(/35743\s*Keolis/.test(await A.locator("#pld ol.pli").innerText()), "oude rit die ten onrechte NS kreeg: vervoerder verbeterd bij het openen");
  await A.click('#pld [data-k="tx"]'); await A.fill("#pltx", "Zwolle - Assen | 13:52 - 14:50"); await A.click("#pld [data-txgo]"); await A.waitForSelector("#pld [data-txadd]", { timeout: 8000 });
  ok(/Stoptrein 36141 · Arriva/.test(await A.locator("#pld .pltxr").first().innerText()), "Uit tekst: Arriva in plaats van NS"); await A.click("#pld [data-txadd]"); await A.waitForTimeout(200);
  const ar = A.locator("#pld ol.pli li.nsr", { hasText: "36141" }); ok((await ar.locator(".plns").innerText()) === "Arriva", "in de dienst staat Arriva");
  if (process.env.SHOTS) await A.locator("#pld .plsec").nth(2).screenshot({ path: "/tmp/vervoerder.png" });
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
