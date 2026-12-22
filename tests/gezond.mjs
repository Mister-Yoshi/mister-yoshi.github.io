// Worker-test: Systeemstatus (?hsgezond): KV-acties tellen, drempels 25/50/75/100% met één Discord-bericht, KV-fouten, bronnen, minuutklok.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/gezond.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
let LISTS = 0, LISTFAIL = false;
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => { if (!prefix.startsWith("kern:")) { LISTS++; if (LISTFAIL) throw new Error("KV list limit (429)"); } return { keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }; } };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const DM = [];
const realFetch = globalThis.fetch;
let NSST = 200;
globalThis.fetch = async (u, o) => { if (String(u).includes("ns.nl")) return new Response(JSON.stringify({ payload: [] }), { status: NSST }); u = String(u); if (u.startsWith("https://discord.com/")) { const bd = o && o.body ? JSON.parse(o.body) : null; if (bd && bd.embeds) DM.push(bd); return new Response(JSON.stringify({ id: "x" }), { status: 200 }); } return realFetch(u, o); };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_OWNER_ID: "1" }, ctx = { waitUntil() {} };
const kern = async (b) => (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, body) => { const r = await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body)) }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "HS-Personeel", fn: "co", tr: 1 } });
const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;
const gz = async (tok, b) => (await W.fetch(new Request("https://x/?hsgezond=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, b || {})) }), env, ctx)).json();
let r = await gz(ADM, { full: true });
ok(r.ok && r.kern && r.lim.l === 1000 && r.lim.w === 1000 && r.lim.r === 100000 && typeof r.use.r === "number", "beheerder ziet de status met daglimieten");
ok((await gz(P102)).error === "rol", "personeel ziet de status niet");
// schrijven: 260 keer de HS-status zetten = ruim 25% van 1.000
DM.length = 0;
for (let i = 0; i < 130; i++) { for (const ty of ["informatie", "operationeel"]) await W.fetch(new Request("https://x/?hsstatus=1", { method: "POST", body: JSON.stringify({ token: ADM, type: ty, nl: "Proef " + i, fr: "Essai " + i }) }), env, ctx); }
r = await gz(ADM);
const w25 = DM.filter((x) => /Schrijven/.test(x.embeds[0].title)); if (process.env.DBG) console.log(DM.length, JSON.stringify(DM.map((x) => x.embeds && x.embeds[0].title)).slice(0, 400));
ok(r.use.w >= 260, "schrijfacties geteld (" + r.use.w + ")");
ok(w25.length === 1 && /^(25|50)% van de daglimiet: Schrijven/.test(w25[0].embeds[0].title), "Discord: één bericht bij de gehaalde drempel (" + (w25[0] && w25[0].embeds[0].title) + ")");
await gz(ADM); ok(DM.filter((x) => /Schrijven/.test(x.embeds[0].title)).length === 1, "geen tweede bericht voor dezelfde drempel");
// KV-fout: lijst geweigerd (zoals de 429 van vandaag)
LISTFAIL = true; const se = console.error; console.error = () => {};
await W.fetch(new Request("https://x/?hsmld=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list" }) }), env, ctx);
console.error = se; LISTFAIL = false;
r = await gz(ADM);
ok(r.err.some((e) => e.op === "list" && e.k === "hsmld" && /429/.test(e.m)), "KV-fout bewaard (lijst hsmld, 429)");
// bron: NS geeft een fout
NSST = 500; await W.fetch(new Request("https://x/?disruptions=1"), env, ctx); NSST = 200;
r = await gz(ADM); ok(r.src.ns && r.src.ns.ok === false, "bron NS: laatste resultaat fout");
await W.fetch(new Request("https://x/?disruptions=1"), env, ctx); r = await gz(ADM); ok(r.src.ns && r.src.ns.ok === true, "bron NS: weer goed");
// minuutklok
await W.scheduled({ cron: "* * * * *", scheduledTime: Date.now() }, env, { waitUntil: (p) => p });
await new Promise((ok) => setTimeout(ok, 50)); r = await gz(ADM);
ok(r.tick > Date.now() - 6e4, "minuutklok liep net");
ok(!M.has("gz"), "status gaat niet als reservekopie naar KV");

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
