// Worker-test: echte treinen (k "ns", reisdag van treinposities.nl via de bladwijzerknop) in de planning.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/tpritten.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const realFetch = globalThis.fetch;
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_OWNER_ID: "1" }, ctx = { waitUntil() {} };
const kern = async (b) => (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, body) => { const r = await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body)) }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "HS-Personeel", fn: "co", tr: 1 } });
/* morgen (Amsterdam): de Worker weigert dagen in het verleden */
const DAG = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
const save = async (items, rev) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "save", d: DAG, pid: "HS-102", rev: rev || 0, items, beg: { a: "", an: "Assen", anf: "Assen", t: T - 15 * 6e4 }, end: { a: "", an: "Zwolle", anf: "Zwolle", t: T + 49 * 6e4 } }) }), env, ctx)).json();
const T = Date.parse(DAG + "T08:05:00+01:00"), it = { k: "ns", nr: "1726", c: "IC17", op: "NS Intercity", an: "Assen", bn: "Zwolle", t0: T, t1: T + 39 * 6e4, sp: "1", sp2: "3", mat: "ICNG 3221", x: "<b>weg</b>" };
let r = await save([Object.assign({}, it, { bn: "" })]);
ok(r.error === "items", "echte trein zonder eindstation: geweigerd");
r = await save([it]);
const d0 = r.dienst && r.dienst.items[0];
ok(r.ok && d0.k === "ns" && d0.op === "NS Intercity" && d0.mat === "ICNG 3221" && d0.sp2 === "3" && d0.c === "IC17" && !("x" in d0), "dienst met een echte trein (k: ns) opgeslagen, onbekende velden weg");

console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
