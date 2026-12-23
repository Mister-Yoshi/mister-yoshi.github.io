// Worker-test: reservekopie van HsKern naar KV 's nachts (register en logins meteen) en tellers die nooit een bestaand nummer geven.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/backup.mjs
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
const rs = async (b) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: ADM }, b)) }), env, ctx)).json();
const d = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), T = Date.parse(d + "T08:00:00+01:00");
M.delete("hsrooster"); M.delete("audit");
const r = await rs({ op: "save", d, pid: "HS-102", rev: 0, items: [{ k: "rit", nr: "1", c: "IC", a: "s1", an: "Assen", anf: "Assen", b: "s2", bn: "Zwolle", bnf: "Zwolle", t0: T, t1: T + 36e5 }] });
ok(r.ok, "dienst opgeslagen (in HsKern)");
ok(!M.has("hsrooster"), "planning gaat niet meteen als reservekopie naar KV");
ok(M.has("hspers") && JSON.parse(M.get("hspers"))["HS-102"], "register (HS-personeel) gaat wel meteen naar KV");
await new Promise((r) => setTimeout(r, 100));
let b = await kern({ op: "backup", dag: "2026-12-23" });
ok(b.ok && b.bk.n >= 1 && b.bk.keys.includes("hsrooster") && JSON.parse(M.get("hsrooster"))[d + "|HS-102"], "nachtelijke reservekopie: planning nu in KV (" + b.bk.n + " onderdelen)");
b = await kern({ op: "backup", dag: "2026-12-23" }); ok(b.al, "maar één keer per nacht");
b = await kern({ op: "backup", dag: "2026-12-24" }); ok(b.bk.n === 0, "volgende nacht zonder wijzigingen: niets te kopiëren (" + b.bk.keys.join(",") + ")");
// minuutklok: vóór 03:00 Amsterdam niets, met nu wel
const W2 = await W.scheduled({ cron: "* * * * *", scheduledTime: Date.now() }, env, { waitUntil: (p) => p }); await new Promise((r) => setTimeout(r, 50));
const st = await (await W.fetch(new Request("https://x/?hsgezond=1", { method: "POST", body: JSON.stringify({ token: ADM }) }), env, ctx)).json();
ok(st.ok && st.bk && st.bk.t > 0, "Systeemstatus toont de laatste reservekopie");
// tellers: nooit een nummer dat al in KV staat
M.set("hsmld:HS-MLD-0001", JSON.stringify({ nr: "HS-MLD-0001", t: 1, cat: "vies", waar: { t: "st", st: "Assen" }, x: "al", st: "open", msg: [] }));
M.set("hsmld:HS-MLD-0002", JSON.stringify({ nr: "HS-MLD-0002", t: 1, cat: "vies", waar: { t: "st", st: "Assen" }, x: "al", st: "open", msg: [] }));
const nw = await (await W.fetch(new Request("https://x/?hsmldn=1", { method: "POST", body: JSON.stringify({ cat: "overlast", x: "Harde muziek in de trein", waar: { t: "st", st: "Assen" } }), headers: { "CF-Connecting-IP": "8.8.8.8" } }), env, ctx)).json();
ok(nw.ok && nw.mld.nr === "HS-MLD-0003" && JSON.parse(M.get("hsmld:HS-MLD-0001")).x === "al", "teller op 0 maar 0001 en 0002 bestaan al: nieuwe melding wordt 0003, oude blijft heel");

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
