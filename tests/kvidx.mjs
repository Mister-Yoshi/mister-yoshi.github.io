// Worker-test: KV-lijsten via het register in HsKern (kvidx) i.p.v. KV.list (gratis plan: 1.000 lijst-opvragingen per dag).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/kvidx.mjs
import fs from "node:fs";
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
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://discord.com/")) { const bd = o && o.body ? JSON.parse(o.body) : null; if (bd && bd.embeds) DM.push(bd); return new Response(JSON.stringify({ id: "x" }), { status: 200 }); } return realFetch(u, o); };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_OWNER_ID: "1" }, ctx = { waitUntil() {} };
const kern = async (b) => (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, body) => { const r = await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body)) }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
// bestaande meldingen staan al in KV (van vóór het register)
M.set("hsmld:HS-MLD-0101", JSON.stringify({ nr: "HS-MLD-0101", t: Date.now() - 6e4, cat: "vies", waar: { t: "st", st: "Assen" }, x: "Oude melding", st: "open", msg: [] }));
M.set("hsmld:HS-MLD-0102", JSON.stringify({ nr: "HS-MLD-0102", t: Date.now() - 5e4, cat: "vies", waar: { t: "st", st: "Lier" }, x: "Nog een oude", st: "open", msg: [] }));
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const mld = async (b, qs) => (await W.fetch(new Request("https://x/?" + (qs || "hsmld=1"), { method: "POST", body: JSON.stringify(Object.assign({ token: ADM }, b)), headers: { "CF-Connecting-IP": "7.7.7.7" } }), env, ctx)).json();
LISTFAIL = true;
const se = console.error; console.error = () => {}; let r = await mld({ op: "list" }).catch((e) => ({ ok: false })); console.error = se;
ok(!r.ok, "limiet op en nog geen register: lijst lukt niet (net als nu)");
LISTFAIL = false; LISTS = 0;
r = await mld({ op: "list" });
ok(r.ok && r.list.length === 2 && LISTS === 1, "eerste keer: register één keer opgebouwd met KV.list (2 oude meldingen)");
for (let i = 0; i < 30; i++) await mld({ op: "list" });
ok(LISTS === 1, "30 keer de lijst opvragen: geen enkele KV.list meer");
const nw = await mld({ cat: "overlast", x: "Harde muziek in de trein", waar: { t: "st", st: "Assen" } }, "hsmldn=1"); if (process.env.DBG) console.log("NW", JSON.stringify(nw).slice(0, 300));
r = await mld({ op: "list" });
if (process.env.DBG) console.log(nw.nr, r.list.map((m) => m.nr), JSON.stringify((await kern({ op: "get", k: "kvidx" })).v), [...M.keys()].filter((k) => k.startsWith("hsmld")));
ok(nw.ok && r.list.length === 3 && r.list.some((m) => m.nr === nw.mld.nr) && LISTS === 1, "nieuwe melding staat meteen in de lijst (register bijgewerkt bij opslaan)");
await mld({ op: "del", nr: "HS-MLD-0101" });
r = await mld({ op: "list" });
ok(r.list.length === 2 && !r.list.some((m) => m.nr === "HS-MLD-0101") && LISTS === 1, "weggehaalde melding is uit de lijst");
// UvB: zelfde, eigen voorvoegsel
r = await (await W.fetch(new Request("https://x/?hsuvb=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list" }) }), env, ctx)).json();
await (await W.fetch(new Request("https://x/?hsuvb=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list" }) }), env, ctx)).json();
ok(r.ok && LISTS === 2, "UvB-lijst: één keer opgebouwd, daarna uit het register");
// het register kopieert niet naar KV (schrijflimiet)
ok(!M.has("kvidx") && !M.has("rsstand"), "register en stand niet als reservekopie naar KV");
// broncode: elke KV.list gebruikt een voorvoegsel uit het register (of de kern-terugval)
const SRC = fs.readFileSync(new URL("../worker/ns-worker.js", import.meta.url), "utf8"), PX = [...SRC.matchAll(/KV\.list\(\{ prefix: "([^"]+)"/g)].map((m) => m[1]);
ok(PX.length > 0 && PX.every((p) => ["hsmld:", "hsuvb:", "hsab:", "pk:", "kern:"].includes(p)), "alle KV.list-voorvoegsels lopen via het register: " + [...new Set(PX)].join(", "));

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
