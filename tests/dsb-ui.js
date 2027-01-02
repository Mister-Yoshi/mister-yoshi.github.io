// Schermtest DSB-HS (hs-dsb.js) met de echte Worker-code: melden in twee tikken (HS-Diensten en HS In dienst), meldkamer, meelezen, doorsturen, drie talen, telefoon.
// Lokaal: node tests/dsb-ui.js
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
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
  const bundle = path.join(os.tmpdir(), "hs-worker-dsb.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  const realFetch = globalThis.fetch; globalThis.fetch = async (u) => { throw new TypeError("geen internet in de test"); };
  globalThis.caches = globalThis.caches || { default: { match: async () => undefined, put: async () => {} } };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NETO = net.net || net, M0 = new Date(); M0.setHours(24, 0, 0, 0); NETO.plan = [{ id: "pU", type: "werkzaamheden", w: "ln", ln: ["L0"], from: M0.getTime() + 8 * 36e5, until: M0.getTime() + 12 * 36e5 }]; /* morgen valt serie L0 uit */ M.set("hsnet-v1", JSON.stringify(NETO));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const FN = { co: "HS-201", mc: "HS-202", st: "HS-203", vl: "HS-204", kt: "HS-205", bv: "HS-206" };
  for (const f in FN) await kern({ op: "mset", k: "hspers", key: FN[f], val: { nm: "HS-Personeel " + f, fn: f, tr: 1 } });
  const TOK = { adm: (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token };
  for (const f in FN) TOK[f] = (await kern({ op: "sesNew", via: "pin", pid: FN[f], role: "pers" })).token;

  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => {
    const u = r.request().url();
    if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() });
  };
  const errs = [];
  const page = async (f, url, vp) => {
    const c = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: vp || { width: 1300, height: 900 } });
    await c.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); } catch (e) {} }, TOK[f]);
    await c.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
    const p = await c.newPage(); p.on("pageerror", (e) => errs.push(f + ": " + e.message));
    await p.goto(base + url); await p.waitForTimeout(1800); return p;
  };

  const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "dsb-" + n + ".png") }); };
  const S0 = NETO.st, NW = Date.now(), dT = (await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: TOK.co, op: "mine" }) }), env, wctx)).json()).today;
  // een echte rit uit HS Net die nu onderweg is, in de dienst van de conducteur
  const q = await page("adm", "hs_diensten.html"); const rit = await q.evaluate(async () => { const s = document.createElement("script"); s.src = "hs-net.js"; await new Promise((r) => { s.onload = r; document.head.appendChild(s); }); await HS.net.load(); const N = HS.net.get().st, now = Date.now(); for (const st of N) for (const d of HS.net.departures(st.id, new Date(now - 30 * 6e4), 40)) { if (d.bus || d.x || d.t > now) continue; const S = d.trip.stops, l = S[S.length - 1], t1 = d.trip.day + l.arr * 6e4; if (t1 < now + 3 * 6e4) continue; const nx = S.slice(d.j).find((x) => d.trip.day + x.arr * 6e4 > now - 6e4), nm = (i) => N.find((x) => x.id === i).n; return { k: "rit", c: "IC", nr: d.nr, a: st.id, an: st.n, anf: st.nf || st.n, b: l.s, bn: nm(l.s), bnf: nm(l.s), t0: d.t, t1, nx: nm(nx.s) }; } return null; });
  const it = rit || { k: "rit", c: "IC", nr: "4003", a: "x", an: "Lier", bn: "Diest", t0: NW - 10 * 6e4, t1: NW + 40 * 6e4 };
  await kern({ op: "mset", k: "hsrooster", key: dT + "|HS-201", val: { d: dT, pid: "HS-201", nm: "HS-Personeel co", fn: "co", items: [it], bev: { t: NW }, log: [] } });
  // conducteur op de telefoon: twee tikken
  const c = await page("co", "hs_diensten.html", { width: 390, height: 844 }); ok(await c.locator('#g-diensten [data-act="ds"]').count() === 1 && await c.locator('#g-diensten [data-act="dk"]').count() === 0, "conducteur: DSB-HS melden, geen meldkamer");
  await c.click("#tb-md"); await c.click('#g-diensten [data-act="ds"]'); await c.waitForSelector("#dsbd[open] .ds-dct"); ok(await c.locator("#dsbd .ds-dct").count() === 8 && new RegExp("IC " + it.nr).test(await c.locator("#dsbd .ds-dwa").innerText()), "trein van nu staat er al, acht soorten");
  if (rit) { await c.waitForFunction(() => /Volgende halte/.test(document.querySelector("#dsbd .ds-dwa").innerText), null, { timeout: 8000 }).catch(() => {}); ok((await c.locator("#dsbd .ds-dwa").innerText()).includes("Volgende halte " + rit.nx), "volgende halte uit HS Net (" + rit.nx + ")"); } else console.log("· nu rijdt er geen trein in het testnet: volgende halte overgeslagen");
  ok(/Bel 112/.test(await c.locator("#dsbd").innerText()), "bij echt gevaar 112"); await c.click('#dsbd [data-w="1"]'); await c.click('#dsbd [data-w="1"]'); await shot(c, "1"); await c.click('#dsbd [data-c="ag"]'); await shot(c, "2"); await c.click('#dsbd [data-u="r"]'); await c.waitForSelector("#dsbd .ds-dsn"); await shot(c, "3");
  ok(/Verstuurd/.test(await c.locator("#dsbd .ds-dsn").innerText()) && /rijtuig 2/.test(await c.locator("#dsbd").innerText()), "twee tikken en hij is verstuurd, met rijtuig 2");
  // DSB-collega
  const d = await page("bv", "hs_diensten.html"); ok((await d.locator("#sdn .nv span").allInnerTexts())[1] === "Beveiliging", "DSB: eigen werkplek Beveiliging"); await d.waitForFunction(() => /DSB-HS/.test(document.getElementById("wq").innerText)); ok(/Agressie of bedreiging/.test(await d.locator("#wq").innerText()), "melding staat in Wacht op jou"); await shot(d, "4");
  await d.click("#tb-bv"); await d.waitForSelector("#zds .pr"); await shot(d, "5"); await d.click("#zds .pr"); await d.waitForSelector("#dsbk[open] .ds-dkk"); await shot(d, "6"); ok(/HS-201/.test(await d.locator("#dsbk").innerText()) && /kom nu/.test(await d.locator("#dsbk .ds-dla").first().innerText()), "meldkamer: wie, waar en hoe dringend");
  await d.click('#dsbk [data-s="weg"]'); await d.waitForSelector('#dsbk [data-s="er"]'); await d.fill("#dskx", "Houd de deur dicht"); await d.click("#dsbk [data-kb]"); await d.waitForFunction(() => /Houd de deur dicht/.test(document.querySelector("#dsbk .ds-dtl").innerText)); ok(await d.inputValue("#dskx") === "", "bericht verstuurd, veld leeg");
  // de melder ziet het; wat hij typt blijft staan bij het verversen
  await c.fill("#dsbx", "Staat in rijtuig"); await c.waitForFunction(() => /DSB is onderweg/.test(document.querySelector("#dsbd .ds-dsn").innerText), null, { timeout: 20000 }); ok(await c.inputValue("#dsbx") === "Staat in rijtuig" && /Houd de deur dicht/.test(await c.locator("#dsbd .ds-dtl").innerText()) && await c.locator("#dsbd [data-i]").count() === 0, "melder ziet onderweg en het bericht, getypte tekst blijft staan, intrekken kan niet meer"); await c.click("#dsbd [data-b]"); await c.waitForFunction(() => /Staat in rijtuig/.test(document.querySelector("#dsbd .ds-dtl").innerText)); ok(true, "melder stuurt een bericht"); await shot(c, "7");
  await c.goBack(); await c.waitForTimeout(400); ok(await c.evaluate(() => !document.getElementById("dsbd").open && /hs_diensten/.test(location.pathname)), "Terug sluit het venster");
  // nieuwe melding op een station, daarna intrekken
  await c.click('#g-diensten [data-act="ds"]'); await c.waitForSelector("#dsbd .ds-dsn"); await c.click("#dsbd [data-n]"); await c.waitForSelector("#dsbd .ds-dct"); await c.click("#dsbd [data-wz]"); await c.click('#dsbd [data-wt="st"]'); await c.click("#dsbd [data-wo]"); ok(/waar je bent/.test(await c.locator("#dsbd .ds-der").innerText()), "zonder plek kan niet"); await c.fill("#dsst", "Diest"); await c.fill("#dssp", "2"); await c.click("#dsbd [data-wo]"); await c.click('#dsbd [data-c="va"]'); ok(/Straks/.test(await c.locator("#dsbd").innerText()), "op een station geen ‘volgende halte’"); await c.click('#dsbd [data-u="g"]'); await c.waitForSelector("#dsbd [data-i]"); await c.click("#dsbd [data-i]"); ok(/Zeker weten/.test(await c.locator("#dsbd [data-i]").innerText()), "intrekken vraagt eerst"); await c.click("#dsbd [data-i]"); await c.waitForSelector("#dsbd .ds-dct"); ok(true, "ingetrokken");
  ok(await c.evaluate(() => document.documentElement.scrollWidth <= 390 && document.querySelector("#dsbd .ds-dsc").scrollWidth <= document.querySelector("#dsbd .ds-dsc").clientWidth + 1), "telefoon: alles past");
  // geen verbinding: melding, keuze blijft staan
  await c.click('#dsbd [data-c="di"]'); await c.route(/hsdsb/, (r) => r.abort()); await c.click('#dsbd [data-u="g"]'); await c.waitForSelector("#dsbd .ds-der"); ok(/geen verbinding/.test(await c.locator("#dsbd .ds-der").innerText()) && await c.locator('#dsbd [data-u="g"]:not(:disabled)').count() === 1, "geen verbinding: duidelijke melding en opnieuw proberen");
  // verkeersleiding leest mee
  const v = await page("vl", "hs_diensten.html"); ok(!/DSB-HS/.test(await v.locator("#wq").innerText()), "verkeersleiding: niet in Wacht op jou"); await v.click("#tb-bv"); await v.click('#zds [data-act="dk"]'); await v.waitForSelector("#dsbk .ds-dkk"); ok(await v.locator("#dsbk [data-s]").count() === 0 && /leest mee/.test(await v.locator("#dsbk").innerText()) && /wacht op de DSB/.test(await v.locator("#dsbk").innerText()), "verkeersleiding: meelezen en een bericht sturen, geen stand zetten"); await v.click('#dsbk [data-sn="0"]'); await v.waitForFunction(() => /Verkeersleiding/.test(document.querySelector("#dsbk .ds-dtl").innerText)); ok(true, "bericht van de verkeersleiding in de tijdlijn");
  // afhandelen
  await d.click('#dsbk [data-s="er"]'); await d.waitForSelector('#dsbk [data-s="ok"].b'); await d.click('#dsbk [data-s="ok"]'); await d.waitForFunction(() => /Niets te doen/.test(document.querySelector("#dsbk .ds-dml").innerText)); ok(true, "afgehandeld: uit de lijst Te doen"); await d.click('#dsbk [data-fl="all"]'); ok(await d.locator("#dsbk .ds-dq").count() === 1, "onder Alles nog te vinden");
  // reizigersmelding doorsturen (beheerder)
  await W.fetch(new Request("https://x/?hsmldn=1", { method: "POST", body: JSON.stringify({ cat: "agressie", waar: { t: "tr", tr: "IC 1820", wg: "5" }, x: "Iemand bedreigt reizigers" }) }), env, wctx);
  const a = await page("adm", "hs_diensten.html"); ok((await a.locator("#sdn .nv span").allInnerTexts()).includes("Beveiliging"), "beheerder: werkplek Beveiliging"); await a.evaluate(() => HSMeld.open("HS-MLD-0001")); await a.waitForSelector("#mddsb"); await a.click("#mddsb"); await a.waitForSelector("#dsbd .ds-dur"); await a.click('#dsbd [data-u="r"]'); await a.waitForSelector("#dsbd .ds-dsn"); await a.click("#dsbd [data-dx]"); ok(/DSB-\d{4}/.test(await a.locator("#mde").innerText()) && await a.locator("#mddsb").count() === 0, "reizigersmelding doorgestuurd, nummer staat erbij"); await a.keyboard.press("Escape"); await a.evaluate(() => HSMeldkamer.open()); await a.waitForSelector("#dsbk .ds-dkk"); ok(/HS-MLD-0001/.test(await a.locator("#dsbk").innerText()) && await a.locator('#dsbk [data-s="weg"]').count() === 0, "beheerder zonder personeelsnummer stuurt een collega"); await a.click("#dsbk [data-kc]"); await a.click("#dsbk [data-ks]"); await a.waitForSelector('#dsbk [data-s="er"]'); ok(/onderweg/.test(await a.locator("#dsbk .ds-dtl").innerText()), "collega gestuurd");
  // telefoon: meldkamer als lijst en detail
  const e = await page("bv", "hs_diensten.html#meldkamer", { width: 390, height: 844 }); await e.waitForSelector("#dsbk[open] .ds-dq"); ok(!(await e.isVisible("#dsbk .ds-dmd")), "telefoon: eerst de lijst"); await shot(e, "8"); await e.click("#dsbk .ds-dq"); ok(await e.isVisible("#dsbk .ds-dkk") && !(await e.isVisible("#dsbk .ds-dml")), "telefoon: dan de melding"); await shot(e, "9"); await e.click("#dsbk [data-tr]"); ok(await e.isVisible("#dsbk .ds-dml"), "en terug");
  // kantoor niets, HS In dienst wel, talen
  const k = await page("kt", "hs_diensten.html#dsb"); ok(await k.evaluate(() => !document.getElementById("dsbd")) && await k.locator('[data-act="ds"]').count() === 0, "kantoor: geen DSB");
  for (const [l, r1, r2] of [["fr", /Signaler à la SSF-CFH/, /Service de Sûreté Ferroviaire[\s\S]*Que se passe-t-il/], ["de", /Dem BSD-HE melden/, /Bahnsicherheitsdienst[\s\S]*Was ist los/]]) {
    const h = await page("st", "hs_in_dienst.html", { width: 390, height: 844 }); await h.evaluate(([l, t]) => { localStorage.setItem("hsstart4", JSON.stringify(l === "de" ? { nl: true, fr: false, de: true } : { nl: false, fr: true })); localStorage.setItem("hsdienst", JSON.stringify({ S: { on: true, t, nr: "HS-203", nm: "x", fn: 2, s0: "Diest", log: [] }, lang: l, last: null, rev: 1 })); }, [l, NW - 20 * 6e4]); await h.reload(); await h.waitForTimeout(1500);
    ok(r1.test(await h.locator("#dsbb").getAttribute("aria-label")), l + ": knop in HS In dienst"); await h.click("#dsbb"); await h.waitForSelector("#dsbd .ds-dh"); if (await h.locator("#dstr").count()) { await h.fill("#dstr", "IC 1"); await h.click("#dsbd [data-wo]"); } ok(r2.test(await h.locator("#dsbd").innerText()), l + ": dienst en vragen vertaald"); await shot(h, l); }
  // actieve dienst zonder planning: trein waarin je bent ingestapt, NS-trein met volgende halte, pauze, en de link uit de app
  const dienst = async (S, hash) => { const h = await page("st", "hs_in_dienst.html", { width: 390, height: 844 }); await h.route(/journey=/, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ stops: [["Zwolle", -10], ["Meppel", 6], ["Assen", 30]].map(([n, m]) => ({ n, pd: new Date(Date.now() + m * 6e4).toISOString() })) }) }));
    await h.evaluate(([S, t]) => { localStorage.setItem("hsstart4", JSON.stringify({ nl: true, fr: false })); localStorage.setItem("hsdienst", JSON.stringify({ S: Object.assign({ on: true, t, nr: "HS-203", nm: "x", fn: 2, s0: "Zwolle", log: [] }, S), lang: "nl", last: null, rev: 2 })); }, [S, NW - 20 * 6e4]); await h.goto("about:blank"); await h.goto(base + "hs_in_dienst.html" + (hash || "")); await h.waitForTimeout(1200); return h; };
  let h = await dienst({ tr: "IC 727 → Groningen" }); ok(await h.evaluate(() => { const r = document.getElementById("dsbb").getBoundingClientRect(); return r.bottom <= innerHeight && r.top > innerHeight - 110 && r.width >= 56; }), "in dienst: DSB-knop altijd in beeld onderin"); await shot(h, "dienst"); await h.click("#dsbb"); await h.waitForSelector("#dsbd .dct, #dsbd .ds-dct"); await h.waitForFunction(() => /Meppel/.test(document.querySelector("#dsbd .ds-dwa").innerText)); ok(/IC 727 naar Groningen/.test(await h.locator("#dsbd .ds-dwa").innerText()), "zonder planning: de trein waarin je bent ingestapt, met volgende halte"); await shot(h, "dienst2"); await h.click('#dsbd [data-c="ag"]'); await h.click('#dsbd [data-u="y"]'); await h.waitForSelector("#dsbd .ds-dsn"); ok(/IC 727/.test(await h.locator("#dsbd").innerText()), "verstuurd vanuit de actieve dienst"); await h.click("#dsbd [data-i]"); await h.click("#dsbd [data-i]"); await h.waitForSelector("#dsbd .ds-dct");
  h = await dienst({ s0: "Emmen", tr: "IC 727 → Groningen" }); await h.click("#dsbb"); await h.waitForSelector("#dsbd .ds-dct"); await h.waitForTimeout(500); ok(!/Volgende halte/.test(await h.locator("#dsbd .ds-dwa").innerText()), "instapstation past niet bij die NS-trein: geen volgende halte gokken");
  h = await dienst({ log: [{ t: NW - 5 * 6e4, s: "Bus 300 → Groningen", at: "Assen" }] }, "#dsb"); await h.waitForSelector("#dsbd[open] .ds-dct"); ok(/Bus 300 naar Groningen/.test(await h.locator("#dsbd .ds-dwa").innerText()), "na een overstap het nieuwe voertuig, en de link #dsb opent meteen");
  h = await dienst({ tr: "IC 727 → Groningen", troff: "Assen", p: NW - 6e4 }); await h.click("#dsbb"); await h.waitForSelector("#dsbd .ds-dct"); ok(/^Assen/.test(await h.locator("#dsbd .ds-dwa").innerText()), "in pauze: het station waar je uitstapte");
  await browser.close(); srv.close(); ok(!errs.length, "geen fouten in de pagina's " + errs.join(" | ")); console.log("\n" + (n - fails) + " van " + n + " geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
