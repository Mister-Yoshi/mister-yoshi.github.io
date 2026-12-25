// Worker-test: HS Kaartjesautomaat (?hsauto, simulatie): echte kaartjes met eenmalige link, retour, reizigers, grenzen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/automaat.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, ctx = { waitUntil() {} };
const realFetch = globalThis.fetch; globalThis.fetch = async () => new Response("{}", { status: 200 }); // Discord en push: stil
const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, q, body) => { const r = await W.fetch(new Request("https://x/?" + q, { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body || {})), headers: { "cf-connecting-ip": "9.9.9." + Math.floor(Math.random() * 250) } }), env, ctx); let j = {}; try { j = await r.json(); } catch (e) {} return Object.assign(j, { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
M.set("hsnet-v1", JSON.stringify({ v: 1, st: [{ id: "a", n: "Assen", x: 0, y: 0 }, { id: "b", n: "Groningen", nf: "Groningue", x: 100, y: 0 }], sp: [{ a: "a", b: "b", km: 100 }], ln: [], cfg: { ppk: 0.1, k1: 1.5, max: 33.2 } }));
const td = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
const A = (b, ip) => W.fetch(new Request("https://x/?hsauto=1", { method: "POST", body: JSON.stringify(b), headers: { "CF-Connecting-IP": ip || "1.2.3.4" } }), env, ctx).then((r) => r.json());
const PR = async (c) => (await (await W.fetch(new Request("https://x/?rk=1", { method: "POST", body: JSON.stringify({ op: "price", f: "Assen", t: "Groningen", c }) }), env, ctx)).json()).amt;
const p2 = await PR(2), p1 = await PR(1);
let r = await A({ f: "Assen", t: "Groningen", d: td, c: 2, p: ["volw"], n: "Treinfan" });
ok(r.ok && r.tk.length === 1 && p2 > 0 && r.amt === p2 && r.tk[0].t.f === "Assen" && r.tk[0].t.t === "Groningen" && r.tk[0].t.pr === (p2 / 100).toFixed(2), "enkele reis 2e klas: zelfde prijs als HS-tegoed (" + p2 + " ct)");
const cl = await (await W.fetch(new Request("https://x/?tkclaim=1", { method: "POST", body: JSON.stringify({ c: r.tk[0].c }) }), env, ctx)).json();
ok(cl.ok && cl.sec && cl.o, "kaartje ophalen in Mijn HS met de eenmalige link");
const o = JSON.parse(Buffer.from(cl.o, "base64url").toString()); ok(o.k === "az" && o.b && o.t.n === "Treinfan" && o.t.cat === "volw", "echt UIC-kaartje met naam en categorie");
ok((await (await W.fetch(new Request("https://x/?tkclaim=1", { method: "POST", body: JSON.stringify({ c: r.tk[0].c }) }), env, ctx)).json()).error === "al", "link werkt maar één keer");
r = await A({ f: "Assen", t: "Groningue", d: td, c: 1, ret: 1, p: ["volw", "kind"] });
ok(r.ok && r.tk.length === 4 && r.amt === 4 * p1, "retour 1e klas, 2 reizigers: 4 kaartjes, 4 × de prijs");
ok(r.tk[1].t.f === "Groningen" && r.tk[1].t.t === "Assen" && r.tk[2].t.cat === "kind" && r.tk[0].t.n === "Reiziger", "terugreis andersom, categorie kind, naam standaard 'Reiziger'");
ok((await A({ f: "Assen", t: "Assen", d: td, p: ["volw"] })).error === "route", "zelfde station: geweigerd");
ok((await A({ f: "Assen", t: "Groningen", d: "2001-01-01", p: ["volw"] })).error === "date", "datum in het verleden: geweigerd");
ok((await A({ f: "Assen", t: "Groningen", d: td, p: ["volw", "volw", "volw", "volw", "volw"] })).error === "reizigers", "meer dan 4 reizigers: geweigerd");
ok((await A({ f: "Assen", t: "Groningen", d: td, p: ["hond"] })).error === "reizigers", "onbekende categorie: geweigerd");
let last; for (let i = 0; i < 12; i++) last = await A({ f: "Assen", t: "Groningen", d: td, p: ["volw"] }, "9.9.9.9");
ok(last.ok && (await A({ f: "Assen", t: "Groningen", d: td, p: ["volw"] }, "9.9.9.9")).error === "veel", "maximaal 12 aankopen per adres per dag");
ok(((await kern({ op: "get", k: "autolog" })).v || []).length >= 14, "aankopen staan in het logboek van de automaat");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
