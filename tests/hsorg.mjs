// Worker-test: bedrijfsgegevens (?hsorg): iedereen leest, alleen de beheerder slaat op, alles opgeschoond.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/hsorg.mjs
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
const get = async () => (await W.fetch(new Request("https://x/?hsorg=1"), env, ctx)).json();
let r = await get();
ok(r.ok && r.org.nm === "HS N.V." && r.org.str === "Republieksplein 10" && r.org.pl === "Adlersteen", "standaard: HS N.V., Republieksplein 10, Adlersteen");
r = await call("", "hsorg=1", { org: { nm: "X" } }); ok(r._s === 401, "zonder inlog: geweigerd");
r = await call(ADM, "hsorg=1", { org: { nm: "  HS   N.V. ", str: "Republieksplein 12<script>", pc: "1234", pl: "Adlersteen", mail: "info@hs.hg", web: "hs.hg", wd: "2020-02-30x", zz: "weg" } });
ok(r.ok && r.org.nm === "HS N.V." && r.org.str === "Republieksplein 12script" && r.org.pc === "1234" && !r.org.zz, "opgeslagen en opgeschoond");
ok(r.org.wd === "2019-05-14", "foute datum: oude datum blijft");
ok(r.org.nmf === "CFH S.A." && r.org.nmd === "HE AG", "standaard Franse en Duitse naam: CFH S.A. en HE AG");
r = await call(ADM, "hsorg=1", { org: { nm: "HS N.V.", nmf: " CFH  S.A. ", nmd: "HE AG<", str: "Republieksplein 12script", pl: "Adlersteen" } }); ok(r.ok && r.org.nmf === "CFH S.A." && r.org.nmd === "HE AG", "Franse en Duitse naam opgeslagen");
r = await get(); ok(r.org.str === "Republieksplein 12script" && r.org.t > 0, "iedereen leest de opgeslagen gegevens");
r = await call(ADM, "hsorg=1", { org: { nm: "", str: "a", pl: "b" } }); ok(r._s === 400 && r.error === "leeg", "naam, straat en plaats zijn nodig");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
