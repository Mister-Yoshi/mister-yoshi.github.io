// Worker-test: Treinontwerp (?hsontwerp): iedereen leest, alleen de beheerder slaat op of verwijdert, alles opgeschoond.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/ontwerp.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix || "")).map((name) => ({ name })), list_complete: true }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async () => new Map(D), setAlarm: async () => {}, getAlarm: async () => null }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, ctx = { waitUntil() {} };
globalThis.fetch = async () => new Response("{}", { status: 200 });
const call = async (tok, body) => { const r = await W.fetch(new Request("https://x/?hsontwerp=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body || {})), headers: { "cf-connecting-ip": "1.2.3.4" } }), env, ctx); const j = await r.json(); j._s = r.status; return j; };
const get = async () => (await W.fetch(new Request("https://x/?hsontwerp=1"), env, ctx)).json();
let fails = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
let r = await get(); ok(r.ok && Array.isArray(r.list) && !r.list.length, "leeg begin");
r = await call("", { op: "save", d: { nm: "X", L: [{ k: "bak", c: "#ffffff" }] } }); ok(r._s === 401, "zonder inlog: geweigerd");
const d = { id: "kerst01", nm: "  Kerst<script>trein ", ty: "icng", L: [{ k: "bak", c: "#B3121F" }, { k: "band", cs: ["#ffffff", "#0f6b3a", "nee", "#ffc917", "#000000"], y: 150, h: 3, vl: "golf", w: "raar" }, { k: "tekst", t: "Kerst \"trein\" <b>", c: "#fff", s: 999, x: -5, y: 50, it: 1 }, { k: "logo", at: "neus", st: "wit" }, { k: "hack", c: "#000000" }, { k: "tekst", t: "   " }] };
r = await call(ADM, { op: "save", d });
ok(r.ok && r.d.id === "kerst01" && r.d.nm === "Kerstscripttrein" && r.d.ty === "icng", "opgeslagen, naam opgeschoond");
const L = r.d.L; ok(L.length === 4 && L[0].c === "#b3121f", "alleen bekende lagen, kleur in kleine letters");
ok(L[1].cs.length === 4 && L[1].cs[2] === "#ff4136" && L[1].y === 100 && L[1].h === 4 && L[1].vl === "golf" && L[1].w === "heel", "band: hoogstens 4 kleuren, grenzen en keuzes bewaakt");
ok(L[2].t === "Kerst trein b" && L[2].c === "#ffffff" && L[2].s === 70 && L[2].x === 0 && L[2].it === 1, "tekst: zonder <, > en aanhalingstekens; foute kleur = wit");
r = await call(ADM, { op: "save", d: { nm: "Zonder lagen", L: [] } }); ok(r._s === 400 && r.error === "ontwerp", "zonder lagen: geweigerd");
r = await get(); ok(r.list.length === 1 && r.list[0].nm === "Kerstscripttrein" && r.list[0].t > 0, "iedereen leest de ontwerpen");
r = await call(ADM, { op: "save", d: Object.assign({}, d, { nm: "Kersttrein 2" }) }); ok(r.ok && r.list.length === 1 && r.list[0].nm === "Kersttrein 2", "zelfde id = bijwerken");
for (let i = 0; i < 39; i++) await call(ADM, { op: "save", d: { nm: "O" + i, L: [{ k: "bak", c: "#ffffff" }] } });
r = await call(ADM, { op: "save", d: { nm: "te veel", L: [{ k: "bak", c: "#ffffff" }] } }); ok(r._s === 409 && r.error === "vol", "hoogstens 40 ontwerpen");
r = await call(ADM, { op: "del", id: "kerst01" }); ok(r.ok && r.list.length === 39 && !r.list.some((x) => x.id === "kerst01"), "verwijderen");
r = await call(ADM, { op: "del", id: "kerst01" }); ok(r._s === 404, "al weg: 404");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
