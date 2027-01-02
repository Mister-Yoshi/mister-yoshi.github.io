// Worker-test: stationssluiting (hele station dicht, treinen rijden door, pendelbus; meteen of vooruit gepland).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/sluiting.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, ctx = { waitUntil() {} };
const realFetch = globalThis.fetch; globalThis.fetch = async () => new Response("{}", { status: 200 }); // Discord en push: stil
const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, q, body) => { const r = await W.fetch(new Request("https://x/?" + q, { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body || {})), headers: { "cf-connecting-ip": "9.9.9." + Math.floor(Math.random() * 250) } }), env, ctx); let j = {}; try { j = await r.json(); } catch (e) {} return Object.assign(j, { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const now = Date.now();

let r = await call(ADM, "hsstatus=1", { type: "stationssluiting", nl: "Station dicht", fr: "Gare fermée" });
ok(r._s === 400 && r.error === "station", "zonder station: geweigerd");
r = await call(ADM, "hsstatus=1", { type: "stationssluiting", nl: "Station dicht", fr: "Gare fermée", ats: ["ADL", "RUT"], mode: "vt", dl: 20, dis: [{ a: "A", b: "B" }], ln: ["IC"], pb: { ADL: "TRN", RUT: "RUT", "x y": "Z", BAD: "<b>" } });
ok(r.ok && r.status.type === "stationssluiting" && r.status.mode === "ds", "opgeslagen, gevolg altijd doorrijden zonder stop");
ok(JSON.stringify(r.status.ats) === '["ADL","RUT"]' && r.status.at === "ADL", "stations");
ok(!r.status.dis && !r.status.ln && !r.status.dl, "geen trajecten, lijnen of vertraging");
ok(JSON.stringify(r.status.pb) === '{"ADL":"TRN"}', "pendelstations opgeschoond (zelfde station en rommel weg)");
ok(!r.status.from, "meteen: geen begintijd");
r = await call(ADM, "hsstatus=1", { type: "stationssluiting", nl: "x", fr: "x", ats: ["ADL"], from: now + 864e5, until: now + 2 * 864e5, nopb: 1 });
ok(r.ok && r.item.from > now && r.item.until > r.item.from && r.item.nopb === 1 && r.status.meer.some((x) => x.id === r.id), "vooruit gepland, zonder pendelbus");
r = await call(ADM, "hsstatus=1", { type: "stationssluiting", nl: "x", fr: "x", ats: ["ADL"], from: now + 3 * 864e5, until: now + 2 * 864e5 });
ok(r._s === 400 && r.error === "einde", "begintijd na de eindtijd: geweigerd");
r = await call(ADM, "hsstatus=1", { type: "operationeel" });
ok(r.ok && r.status.type === "operationeel" && !r.status.rec, "opgelost: meteen weer open, geen afbouw");

console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
