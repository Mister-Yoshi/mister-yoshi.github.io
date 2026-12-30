// Bus, tram en metro in de Planning en HS In dienst, met de echte Worker-code in het geheugen.
// Transitous (haltes, vertrekken, haltes van een rit) wordt nagebootst; er gaat niets naar buiten.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/btm.js
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  const bundle = path.join(os.tmpdir(), "hs-worker-btm.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  /* Transitous nagebootst: twee haltes, vertrekken vanaf de gevraagde tijd, één rit met drie haltes */
  let BASE = 0; const iso = (t) => new Date(t).toISOString(), J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
  const SEEN = [];
  globalThis.fetch = async (u) => { u = String(u); SEEN.push(u);
    if (/transitous\.org\/api\/v1\/geocode/.test(u)) return J([{ id: "stA", name: "Assen, Busstation", areas: [{ name: "Assen", default: true }] }, { id: "stB", name: "Assen, Busstation Marsdijk", areas: [{ name: "Assen", default: true }] }]);
    if (/transitous\.org\/api\/v5\/stoptimes/.test(u)) { const p = new URL(u).searchParams; BASE = Date.parse(p.get("time")) || Date.now();
      const st = (m, line, dir, trip, col, mode) => ({ tripId: trip, mode: mode || "BUS", routeShortName: line, headsign: dir, agencyName: "Qbuzz", routeColor: col, place: { name: "Assen, Busstation", stopId: "stA", scheduledDeparture: iso(BASE + m * 6e4), scheduledTrack: "D" } });
      return J({ stopTimes: [st(5, "300", "Groningen Hoofdstation", "trip300", "e30613"), st(12, "1", "Assen Kloosterveen", "trip1", "1f4e8c"), st(15, "IC", "Zwolle", "tripRail", "ffc917", "RAIL"), st(20, "300", "Groningen Hoofdstation", "trip300b", "e30613")] }); }
    if (/transitous\.org\/api\/v5\/trip/.test(u)) { const d = BASE + 5 * 6e4;
      return J({ legs: [{ mode: "BUS", routeShortName: "300", headsign: "Groningen Hoofdstation", agencyName: "Qbuzz", from: { name: "Assen, Busstation", scheduledDeparture: iso(d) }, intermediateStops: [{ name: "Zuidlaren, Brink", scheduledArrival: iso(d + 19 * 6e4), scheduledDeparture: iso(d + 19 * 6e4) }], to: { name: "Groningen, Hoofdstation", scheduledArrival: iso(d + 36 * 6e4) } }] }); }
    throw new TypeError("geen internet in de test: " + u.slice(0, 60)); };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const ST0 = (net.net || net).st[0];
  await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1, sp: ST0.n } });
  const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token;
  const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); };
  const errs = [];
  /* Worker los */
  let r = await (await W.fetch(new Request("https://x/?btmdep=stA&time=2026-12-29T13:00:00.000Z"), env, wctx)).json();
  ok(Array.isArray(r.deps) && r.deps.length === 3 && !r.deps.some((d) => d.line === "IC") && r.deps[0].line === "300" && r.deps[0].col === "e30613" && r.deps[0].tr === "D" && r.deps[0].mode === "BUS", "Worker ?btmdep: bus/tram/metro-vertrekken, zonder treinen");
  ok(SEEN.some((u) => /stoptimes/.test(u) && /time=2026-12-29T13%3A00%3A00\.000Z/.test(u) && /mode=BUS%2CTRAM%2CSUBWAY%2CFERRY/.test(u)), "Worker vraagt Transitous op de gekozen tijd, met bus, tram, metro en veer");
  r = await (await W.fetch(new Request("https://x/?btmdep=stA&rail=1&time=2026-12-29T13:00:00.000Z"), env, wctx)).json();
  ok(Array.isArray(r.deps) && r.deps.length === 1 && r.deps[0].line === "IC" && SEEN.some((u) => /stoptimes/.test(u) && /mode=RAIL/.test(u)), "Worker ?btmdep&rail=1: alleen treinen (terugval als NS een trein niet kent)");

  /* 1. beheerder plant een busrit */
  /* vaste tijd overdag (vandaag 13:00 Amsterdam), anders ligt de bus ’s avonds laat al in het verleden en is er geen volgende rit */
  const NOW = Date.parse(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }) + "T12:00:00Z");
  const cA = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await cA.clock.install({ time: new Date(NOW) });
  await cA.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); } catch (e) {} }, ADM);
  await cA.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const A = await cA.newPage(); A.on("pageerror", (e) => errs.push("diensten: " + e.message));
  await A.goto(base + "hs_diensten.html"); await A.waitForTimeout(1500);
  await A.evaluate(() => HSPlanning.open()); await A.waitForSelector("#pld[open]");
  await A.click("#pld [data-new]"); await A.waitForSelector('#pld [data-pid="HS-102"]'); await A.click('#pld [data-pid="HS-102"]');
  await A.waitForSelector('#pld [data-k="btm"]', { timeout: 8000 });
  ok(/Bus\/tram\/metro/.test(await A.locator('#pld [data-k="btm"]').innerText()), "Planning: tabblad Bus/tram/metro bij Toevoegen");
  await A.click('#pld [data-k="btm"]'); await A.waitForSelector("#plbh");
  ok(/altijd mee als passagier/.test(await A.locator("#pld").innerText()) && !(await A.locator("#pld .plnet [data-net]").count()), "uitleg: altijd passagier; geen keuze HS/NS-stations");
  const tm = "14:00";
  await A.fill("#pltm", tm); await A.dispatchEvent("#pltm", "change");
  await A.evaluate(() => { document.getElementById("plbh").__keep = 1; }); await A.focus("#plbh");
  await A.keyboard.type("assen bus", { delay: 60 }); await A.waitForSelector('#pld [data-bhs="0"]', { timeout: 8000 });
  ok(await A.evaluate(() => { const f = document.getElementById("plbh"); return f.__keep === 1 && document.activeElement === f && f.value === "assen bus"; }), "typen in het haltezoekveld: veld blijft staan en houdt de focus (toetsenbord blijft open)");
  ok(await A.locator("#pld [data-bhs]").count() === 2 && /Assen, Busstation/.test(await A.locator('#pld [data-bhs="0"]').innerText()), "halte zoeken: twee haltes gevonden");
  await A.click('#pld [data-bhs="0"]'); await A.waitForSelector("#pld [data-bdep]", { timeout: 8000 });
  ok(await A.locator("#pld [data-bdep]").count() === 3, "vertrekken van de halte (drie, de trein niet)");
  ok(await A.locator("#pld [data-bln]").count() === 3, "filter per lijn: Alle lijnen, 300 en 1");
  await A.click('#pld [data-bln="300"]'); ok(await A.locator("#pld [data-bdep]").count() === 2, "filter lijn 300");
  const dtx = await A.locator("#pld [data-bdep]").first().innerText();
  ok(/300/.test(dtx) && /Groningen Hoofdstation/.test(dtx) && /Qbuzz · bus/.test(dtx) && /D/.test(dtx), "vertrek met lijn, richting, vervoerder en perron");
  await A.locator("#pld [data-bdep]").first().click(); await A.waitForSelector("#pld [data-boff]", { timeout: 8000 });
  ok(await A.locator("#pld [data-boff]").count() === 2 && /Zuidlaren, Brink/.test(await A.locator('#pld [data-boff="0"]').innerText()), "uitstappen: de volgende haltes van de rit");
  await A.click('#pld [data-boff="1"]'); await A.waitForTimeout(300);
  const row = await A.locator("#pld ol.pli li:not(.be):not(.plw)").first().innerText();
  ok(/Bus/.test(row) && /300/.test(row) && /meerijden/.test(row) && /Qbuzz/.test(row) && /Assen, Busstation → Groningen, Hoofdstation/.test(row) && /perron D/.test(row), "in de dienst: Bus 300, meerijden, Qbuzz, perron D");
  ok(await A.locator("#pld .plbtl").first().evaluate((e) => getComputedStyle(e).backgroundColor) === "rgb(227, 6, 19)", "lijnnummer in de lijnkleur");
  ok(await A.inputValue("#plbh") === "Groningen, Hoofdstation", "volgende rit begint bij de uitstaphalte");
  ok(await A.inputValue("#plbs") === "Assen, Busstation" && await A.inputValue("#ples") === "Groningen, Hoofdstation", "alleen bus: aanmelden op de eerste halte, uit dienst op de laatste (niet de standplaats)");
  /* pauze zonder station of halte, en een pauze op een bushalte (eigen tekst) */
  const cnt0 = await A.locator("#pld ol.pli li.pz").count();
  await A.click('#pld [data-k="pz"]'); ok(await A.inputValue("#plst") === "" && /Plaats \(mag leeg\)/.test(await A.locator("#pld").innerText()), "pauze: plaats leeg, niet verplicht");
  ok(await A.getAttribute("#pldur", "max") === "480", "pauze tot 8 uur (480 minuten)");
  await A.fill("#pldur", "300"); await A.click("#pld [data-addx]"); await A.waitForTimeout(200);
  ok(await A.locator("#pld ol.pli li.pz").count() === cnt0 + 1 && !/Kies een station/.test(await A.locator("#pld").innerText()), "pauze zonder station toegevoegd");
  await A.click('#pld [data-k="pz"]'); await A.fill("#plst", "Groningen, Hoofdstation"); await A.fill("#pldur", "10"); await A.click("#pld [data-addx]"); await A.waitForTimeout(200);
  ok(await A.locator("#pld ol.pli li.pz").count() === cnt0 + 2 && /Pauze · Groningen, Hoofdstation/.test(await A.locator("#pld ol.pli").innerText()), "pauze op een bushalte (geen HS- of NS-station)");
  await A.click("#pld [data-save]"); await A.waitForSelector("#pld .pc", { timeout: 8000 });
  const ros = await kern({ op: "get", k: "hsrooster" }); const day = Object.values(ros.v || {}).find((x) => x && x.pid === "HS-102" && x.items && x.items.length) || null;
  const it = day && day.items.find((i) => i.bt);
  ok(it && it.k === "ns" && it.bt === "bus" && it.pg === 1 && it.nr === "300" && it.c === "Bus" && it.col === "#e30613" && it.op === "Qbuzz" && it.an === "Assen, Busstation" && it.bn === "Groningen, Hoofdstation" && it.t1 - it.t0 === 36 * 6e4, "Worker bewaart de busrit (bus, passagieren, lijnkleur, 36 min)");
  ok(day.items.filter((i) => i.k === "pz").length === 2 && day.items.some((i) => i.k === "pz" && !i.an && i.t1 - i.t0 === 300 * 6e4) && day.items.some((i) => i.k === "pz" && i.an === "Groningen, Hoofdstation" && !i.a), "Worker bewaart beide pauzes");

  /* 2. HS In dienst */
  const cB = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 400, height: 860 }, isMobile: true, hasTouch: true });
  await cB.clock.install({ time: new Date(NOW) });
  await cB.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); localStorage.setItem("hsdienst", JSON.stringify({ S: { on: true, t: Date.now() - 36e5, nr: "HS-102", nm: "Jules Martin", fn: 0, s0: "Diest", log: [] }, lang: "nl", rev: 1 })); } catch (e) {} }, P102);
  await cB.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const B = await cB.newPage(); B.on("pageerror", (e) => errs.push("in dienst: " + e.message));
  await B.goto(base + "hs_in_dienst.html"); await B.waitForSelector("#rs:not(.hid)", { timeout: 8000 });
  const rs = await B.locator("#rs").innerText();
  ok(/Aanmelden\s*\n?\s*Assen, Busstation/.test(rs) && /Uit dienst\s*\n?\s*Groningen, Hoofdstation/.test(rs), "HS In dienst: aanmelden op de eerste halte, uit dienst op de laatste");
  ok(/Bus 300/.test(rs) && /Assen, Busstation → Groningen, Hoofdstation/.test(rs) && /perron D/.test(rs) && /Qbuzz/.test(rs), "HS In dienst: Bus 300 met halte, perron en vervoerder");
  const nb = await B.locator("#rsb").innerText().catch(() => "");
  ok(/Bus 300 Groningen, Hoofdstation/.test(nb) && /meerijden/.test(nb), "HS In dienst: volgende rit = Bus 300, meerijden");
  /* bijsturing vragen voor een pauze */
  await B.click('#rs [data-rk="ask"]'); await B.waitForSelector('#rsh.open [data-rw="pauze"]');
  ok(/Ik heb pauze nodig/.test(await B.locator('#rsh [data-rw="pauze"]').innerText()), "Bijsturing vragen: reden ‘Ik heb pauze nodig’");
  await B.click('#rsh [data-rw="pauze"]'); await B.waitForSelector("#rsh .rsr", { timeout: 8000 });
  const ros2 = await kern({ op: "get", k: "hsrooster" }), d2 = Object.values(ros2.v || {}).find((x) => x && x.pid === "HS-102" && x.req);
  ok(d2 && d2.req.why === "pauze" && d2.req.st === "open", "Worker bewaart de aanvraag met reden pauze");
  await A.evaluate(() => HSPlanning.load()); await A.waitForSelector("#pld .plq", { timeout: 8000 });
  ok(/vraagt een \(langere\) pauze/.test(await A.locator("#pld").innerText()), "Planning: postbak toont ‘vraagt een (langere) pauze’");
  if (process.env.SHOTS) { await A.screenshot({ path: path.join(process.env.SHOTS, "btm-planning.png") }); await B.screenshot({ path: path.join(process.env.SHOTS, "btm-indienst.png"), fullPage: true }); }
  ok(!errs.length, "geen fouten " + errs.join(" | "));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
