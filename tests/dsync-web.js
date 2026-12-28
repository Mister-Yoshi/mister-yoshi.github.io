// HS In dienst (telefoon) en een gekoppeld horloge gelijk, met de echte Worker-code in het geheugen (?hsdsync). Het horloge wordt nagebootst met Worker-verzoeken.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/dsync-web.js
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  const bundle = path.join(os.tmpdir(), "hs-worker-dsync.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  globalThis.fetch = async (u) => { throw new TypeError("geen internet in de test: " + String(u).slice(0, 60)); };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const ST0 = (net.net || net).st[0];
  await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "HS-Personeel", fn: "co", tr: 1, sp: ST0.n } });
  const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;
  const ds = async (b) => (await W.fetch(new Request("https://x/?hsdsync=1", { method: "POST", body: JSON.stringify(b) }), env, wctx)).json();
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); };
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } });
  await ctx.addInitScript((t) => { try { if (!sessionStorage.getItem("hs_tok")) sessionStorage.setItem("hs_tok", t); } catch (e) {} }, P102);
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const A = await ctx.newPage(), errs = []; A.on("pageerror", (e) => errs.push(e.message));
  await A.goto(base + "hs_in_dienst.html"); await A.waitForTimeout(1200);
  ok(await A.locator("#wbt").count() === 1 && !(await A.locator("#wbt.on").count()), "knop ⌚ in de kop, nog geen horloge");
  await A.click("#wbt"); await A.waitForSelector("#wsh.open");
  ok(/Nog geen horloge gekoppeld/.test(await A.textContent("#wsb")), "uitleg zonder horloge");
  await A.click("#wsb [data-wgo]"); await A.waitForSelector("#wsb .wcode");
  const code = (await A.getAttribute("#wsb .wcode", "aria-label"));
  ok(/^\d{6}$/.test(code) && /nog 4:5\d geldig/.test(await A.textContent("#wsb")), "code van 6 cijfers met aftellen (" + code + ")");
  /* venster dicht vóór het horloge de code invoert: de telefoon blijft wachten */
  await A.click("#wsh [data-wx]"); await A.waitForTimeout(200);
  const kw = await ds({ op: "koppel", code, nm: "Galaxy Watch4" }); const WT = kw.token;
  ok(kw.ok && kw.pid === "HS-102", "horloge gekoppeld met de code (venster op de telefoon al dicht)");
  await A.waitForSelector("#wbt.on", { timeout: 8000 });
  await A.click("#wbt"); await A.waitForSelector("#wsb .wli", { timeout: 8000 });
  ok(/Galaxy Watch4/.test(await A.textContent("#wsb")) && await A.locator("#wbt.on").count() === 1, "telefoon ziet het horloge vanzelf (en een groen stipje)");
  await A.click("#wsh [data-wx]"); await A.waitForTimeout(200);
  /* in dienst op de telefoon */
  const t0 = Date.now() - 36e5;
  await A.evaluate((t0) => { S = { on: true, t: t0, nr: "HS-102", nm: "HS-Personeel", fn: 1, s0: "Rutledge Centraal", log: [], p: 0, pt: 0 }; save(); render(); }, t0);
  await A.waitForTimeout(2500);
  let w = await ds({ token: WT, op: "get" });
  ok(w.S && w.S.on && w.S.t === t0 && w.S.s0 === "Rutledge Centraal", "horloge ziet de dienst van de telefoon");
  ok(await A.isVisible("#wsl") && /gelijk met je horloge/.test(await A.textContent("#wsl")), "label ‘gelijk met je horloge’ onder de klok");
  /* horloge: +1 overstap en pauze */
  const tw = Date.now() - 6e4;
  w = await ds({ token: WT, op: "put", S: Object.assign({}, w.S, { log: w.S.log.concat([{ t: tw, i: "w1", m: tw }]) }) });
  await A.evaluate(() => HSDsync.push()); await A.waitForTimeout(800);
  ok(await A.evaluate(() => S.log.length) === 1 && /⌚/.test(await A.textContent("#lg")), "overstap van het horloge staat op de telefoon (met ⌚)");
  /* telefoon: +1 */
  await A.click("#pl"); await A.waitForTimeout(2500);
  w = await ds({ token: WT, op: "get" });
  ok(w.S.log.length === 2 && w.S.log.some((e) => e.i === "w1"), "+1 op de telefoon komt bij het horloge, niets kwijt");
  /* telefoon: − haalt de laatste weg, ook bij het horloge */
  await A.click("#mn"); await A.waitForTimeout(2500);
  w = await ds({ token: WT, op: "get" });
  ok(w.S.log.length === 1 && w.S.log[0].i === "w1" && w.S.del.length === 1, "− op de telefoon: weg, ook bij het horloge");
  /* horloge: uit dienst */
  const te = Date.now();
  w = await ds({ token: WT, op: "put", S: Object.assign({}, w.S, { on: false, x: t0, e: te, c: Object.assign({}, w.S.c, { on: te, x: te, e: te }) }) });
  await A.evaluate(() => HSDsync.push()); await A.waitForTimeout(900);
  const st = await A.evaluate(() => ({ on: S.on, last: LAST && LAST.end }));
  ok(!st.on && st.last === te, "uit dienst op het horloge: telefoon is ook uit dienst");
  ok(await A.evaluate((t0) => HIST.filter((h) => h.t === t0).length, t0) === 1, "dienst staat één keer in de geschiedenis van de telefoon");
  await A.evaluate(() => HSDsync.push()); await A.waitForTimeout(700);
  ok(await A.evaluate((t0) => HIST.filter((h) => h.t === t0).length, t0) === 1, "nog eens gelijkzetten: niet dubbel");
  /* hele dienst alleen op het horloge */
  const t2 = Date.now() + 1000, t3 = t2 + 60e3;
  await ds({ token: WT, op: "put", S: { on: true, t: t2, s0: "Assen", nr: "HS-102", log: [{ t: t2 + 1000, i: "w9", m: t2 + 1000 }], c: { on: t2, t: t2 } } });
  await ds({ token: WT, op: "put", S: { on: false, t: 0, x: t2, e: t3, s0: "Assen", nr: "HS-102", log: [{ t: t2 + 1000, i: "w9", m: t2 + 1000 }], c: { on: t3, x: t3, e: t3, t: t2 } } });
  await A.evaluate(() => HSDsync.push()); await A.waitForTimeout(900);
  ok(await A.evaluate((t2) => HIST.some((h) => h.t === t2 && h.log.length === 1), t2), "dienst alleen op het horloge: ook in de geschiedenis van de telefoon");
  /* ontkoppelen */
  await A.click("#wbt"); await A.waitForSelector("#wsb .wli");
  await A.click("#wsb [data-woff]"); ok(/nogmaals/.test(await A.textContent("#wsb [data-woff]")), "ontkoppelen vraagt een tweede tik");
  await A.click("#wsb [data-woff]"); await A.waitForTimeout(500);
  ok(/Nog geen horloge gekoppeld/.test(await A.textContent("#wsb")) && !(await A.locator("#wbt.on").count()), "ontkoppeld");
  ok((await ds({ token: WT, op: "get" })).error === "token", "horloge-login werkt niet meer");
  /* Frans */
  await A.click("#wsh [data-wx]"); await A.click("#bf"); await A.click("#wbt"); await A.waitForTimeout(300);
  ok(/Aucune montre associée/.test(await A.textContent("#wsb")), "Frans: ‘Aucune montre associée’");
  if (process.env.SHOTS) await A.screenshot({ path: "/tmp/dsync-web.png" });
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
