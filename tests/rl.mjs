// Worker-test: rate limits via HsKern (rlTake). Pogingen die tegelijk binnenkomen moeten allemaal meetellen:
// vroeger las elke poging de teller uit KV vóór de vorige had teruggeschreven, waardoor de grens niets voorstelde.
// De nep-KV wacht bij elk lezen en schrijven even (zoals echte KV), zodat dat oude probleem zichtbaar zou worden.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/rl.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map(), nap = () => new Promise((r) => setTimeout(r, Math.random() * 4));
const KV = { get: async (k, t) => { await nap(); if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; },
  put: async (k, v) => { await nap(); M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return {
  get: async (k) => { await 0; if (Array.isArray(k)) { const r = new Map(); k.forEach((x) => D.has(x) && r.set(x, structuredClone(D.get(x)))); return r; } return D.has(k) ? structuredClone(D.get(k)) : undefined; },
  put: async (k, v) => { await 0; if (typeof k === "object") { for (const x in k) D.set(x, structuredClone(k[x])); } else D.set(k, structuredClone(v)); },
  delete: async (k) => { await 0; return D.delete(k); }, list: async ({ prefix }) => { await 0; return new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])); } }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", TEGOED: ns(mod.HsTegoed, {}), KERN: ns(mod.HsKern, { HS_KV: KV }) }, ctx = { waitUntil() {} };
const call = async (qs, body, ip) => { const r = await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "cf-connecting-ip": ip || "1.2.3.4" } }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const tel = (R, f) => R.filter(f).length;

// 1. pincode: twintig foute pogingen tegelijk op één account → hooguit vijf worden echt gecontroleerd
let R = await Promise.all(Array.from({ length: 20 }, (_, i) => call("unlock=1", { pid: "HS-999", pin: "000000" }, "10.0.0.1")));
// de vijfde foute pincode zegt zelf al "wacht 15 minuten" (zoals altijd): 4 × 401 + 16 × 429
ok(tel(R, (r) => r._s === 401) === 4 && tel(R, (r) => r._s === 429 && r.error === "wait") === 16, "pincode: 20 tegelijk → 5 gecontroleerd, de rest moet wachten (" + (tel(R, (r) => r._s === 401) + 1) + " gecontroleerd)");
ok(R.filter((r) => r._s === 429).every((r) => r.wait > 800 && r.wait <= 900), "pincode: wachttijd is (bijna) 15 minuten");
const R9 = await Promise.all(Array.from({ length: 45 }, (_, i) => call("unlock=1", { pid: "HS-997", pin: "000000" }, "10.9.0." + i)));
ok(tel(R9, (r) => r._s === 401) === 30 && R9.filter((r) => r._s === 429).every((r) => r.soort === "account"), "pincode: 45 tegelijk vanaf 45 adressen → 30 gecontroleerd");
R = await Promise.all(Array.from({ length: 3 }, () => call("unlock=1", { pid: "HS-998", pin: "000000" })));
ok(R.every((r) => r._s === 401) && R.map((r) => r.left).sort().join() === "2,3,4", "ander account telt apart, 'nog x pogingen' klopt");

// 2. hoofdcode: twintig foute codes tegelijk vanaf één adres → vijf gecontroleerd
R = await Promise.all(Array.from({ length: 20 }, () => call("unlock=1", "111111", "7.7.7.7")));
ok(tel(R, (r) => r._s === 401) === 5 && tel(R, (r) => r.error === "wait") === 15, "hoofdcode: 20 tegelijk vanaf één adres → 5 gecontroleerd (" + tel(R, (r) => r._s === 401) + ")");
ok(R.filter((r) => r._s === 401).map((r) => r.left).sort().join() === "0,1,2,3,4", "hoofdcode: 'nog x pogingen' telt netjes af (geen crash)");
let r = await call("unlock=1", "482915", "8.8.8.8");
ok(r.ok && r.role === "adm", "goede hoofdcode vanaf een ander adres werkt gewoon");
r = await call("unlock=1", "482915", "7.7.7.7");
ok(r.error === "wait", "het geblokkeerde adres wacht, ook met de goede code");

// 3. meldingen: tien tegelijk vanaf één adres → vijf aangenomen
const mld = { cat: "overlast", x: "Te harde muziek in de trein", waar: { t: "st", st: "Assen" } };
const cats = await call("hsmldn=1", { ...mld, cat: "?" }, "9.9.9.9");
R = await Promise.all(Array.from({ length: 10 }, () => call("hsmldn=1", mld, "6.6.6.6")));
ok(cats.error === "cat" && tel(R, (x) => x.ok) === 5 && tel(R, (x) => x.error === "veel") === 5, "meldingen: 10 tegelijk vanaf één adres → 5 aangenomen, 5 geweigerd");
r = await call("hsmldn=1", { ...mld, x: "kort" }, "5.5.5.5");
ok(r.error === "x", "een melding die niet door de controle komt, kost geen poging");

// 4. dienstkaart delen: vijftien tegelijk → twaalf links
const now = Date.now(), card = { nm: "HS-Personeel", nr: "HS-1", t: now - 8 * 36e5, end: now - 6e4, log: [] };
R = await Promise.all(Array.from({ length: 15 }, () => call("dkshare=1", { card }, "4.4.4.4")));
ok(tel(R, (x) => x.ok) === 12 && tel(R, (x) => x.error === "veel") === 3, "dienstkaart: 15 tegelijk → 12 links, 3 geweigerd (" + tel(R, (x) => x.ok) + ")");

// 5. tegoedrekeningen: acht tegelijk → vijf rekeningen
R = await Promise.all(Array.from({ length: 8 }, (_, i) => call("rk=1", { op: "new", nm: "Reiziger " + i }, "3.3.3.3")));
ok(tel(R, (x) => x.ok) === 5 && tel(R, (x) => x.error === "veel") === 3, "tegoed: 8 nieuwe rekeningen tegelijk → 5 aangemaakt (" + tel(R, (x) => x.ok) + ")");

// 6. geen rate-limit-sleutels meer in KV (geen schrijfacties verspild) en geen IP-adressen bewaard
const rlKV = [...M.keys()].filter((k) => /^(lkfail|pinfail|dkrl|mldip|rkip):/.test(k));
ok(rlKV.length === 0, "KV krijgt geen tellers meer (" + rlKV.length + " sleutels)");
ok(![...M.keys()].some((k) => /\d+\.\d+\.\d+\.\d+/.test(k)), "geen IP-adressen in KV");

// 7. zonder HsKern-binding (lokaal) werkt dezelfde logica op KV
const env2 = { HS_KV: KV, DIENSTEN_CODE: "482915" };
const r2 = await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: JSON.stringify({ pid: "HS-997", pin: "000000" }), headers: { "cf-connecting-ip": "2.2.2.2" } }), env2, ctx)).json();
ok(r2.ok === false && r2.left === 4, "zonder HsKern-binding: valt terug op KV en telt gewoon");

console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
if (fails) process.exit(1);
