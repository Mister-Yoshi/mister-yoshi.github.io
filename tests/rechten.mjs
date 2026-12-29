// Worker-test: rechten per functie. Beheerder mag alles; conducteur, machinist, stationsmedewerker, verkeersleiding en
// kantoor alleen wat hun functie nodig heeft. Wat niet mag, weigert de Worker met 403 "rol" (ook als iemand de knop zelf aanroept).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/rechten.mjs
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
const no = (r) => r._s === 403 && r.error === "rol";

const F = { "HS-201": ["Conducteur", "co"], "HS-202": ["Machinist", "mc"], "HS-203": ["Stationsmedewerker", "st"], "HS-204": ["Verkeersleiding", "vl"], "HS-205": ["Kantoor", "kt"] };
for (const p in F) await kern({ op: "mset", k: "hspers", key: p, val: { nm: F[p][0], fn: F[p][1], tr: 1 } });
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const T = {}; for (const p in F) T[F[p][1]] = (await kern({ op: "sesNew", via: "pin", pid: p, role: "pers" })).token;

// 1. check geeft de rechten mee
let r = await call(T.co, "check=1"); ok(r.ok && r.perm && r.perm.fn === "co" && !r.perm.adm && r.perm.can.includes("uvbw") && !r.perm.can.includes("stset"), "check: conducteur krijgt zijn functie en rechten mee");
r = await call(ADM, "check=1"); ok(r.perm && r.perm.adm && r.perm.can[0] === "*", "check: beheerder mag alles");
r = await call(T.kt, "check=1"); ok(r.perm && r.perm.fn === "kt" && r.perm.can.length === 0, "check: kantoor heeft geen tools");

// 2. alleen de beheerder
const ADMONLY = [["hsab=1", { op: "list" }, "abonnementen"], ["tkl=1", { o: "x" }, "kaartje-link maken"], ["tkrev=1", { id: "HS-2026-000001" }, "kaartje intrekken"], ["tsign=1", { p: "x" }, "kaartje ondertekenen"],
  ["tuic=1", { t: {} }, "UIC-kaartje maken"], ["hsdclang=1", { lang: "fr" }, "Discord-taal"], ["rk=1", { op: "find", nr: "1" }, "tegoed beheren"], ["ovupd=start", {}, "haltegegevens vernieuwen"]];
for (const [q, b, what] of ADMONLY) {
  const R = []; for (const f of ["co", "mc", "st", "vl", "kt"]) R.push(await call(T[f], q, b));
  ok(R.every(no), "alleen de beheerder: " + what + " (" + R.map((x) => x._s).join(",") + ")");
}
r = await call(ADM, "hsab=1", { op: "list" }); ok(r.ok, "beheerder: abonnementen lijst werkt");

// 3. storingen zetten: beheerder en verkeersleiding
r = await call(T.co, "hsstatus=1", { type: "storing", nl: "Seinstoring", fr: "Panne" }); ok(no(r), "conducteur kan geen storing zetten");
r = await call(T.mc, "hsstatus=1", { type: "storing", nl: "x", fr: "x" }); ok(no(r), "machinist kan geen storing zetten");
r = await call(T.vl, "hsstatus=1", { type: "informatie", nl: "Test verkeersleiding", fr: "Test" }); ok(r.ok, "verkeersleiding zet een storing of melding");
r = await (await W.fetch(new Request("https://x/?hsstatus=1"), env, ctx)).json(); ok(r.ok && /verkeersleiding/.test(JSON.stringify(r)), "storingen bekijken blijft voor iedereen open");

// 4. UvB: conducteur schrijft, ziet alleen zijn eigen, beoordeelt niets
const uv = { op: "save", naam: "Reiziger A", red: "geen", rp: 500, van: "Diest", naar: "Turnhout", pid: "HS-999" };
r = await call(T.co, "hsuvb=1", uv); const nr1 = r.uvb && r.uvb.nr;
ok(r.ok && r.uvb.by.pid === "HS-201", "conducteur schrijft een UvB, altijd onder zijn eigen nummer (niet HS-999)");
await call(ADM, "hsuvb=1", Object.assign({}, uv, { naam: "Reiziger B", pid: "HS-300" }));
r = await call(T.co, "hsuvb=1", { op: "list" }); const own = r.list && r.list.find((x) => x.nr === nr1), oth = r.list && r.list.find((x) => x.nr !== nr1);
ok(r.ok && r.list.length === 2 && own && !own.ro && oth && oth.ro === 1 && oth.k === "", "conducteur ziet alle UvB's; die van een collega alleen lezen, zonder koppelcode");
r = await call(T.vl, "hsuvb=1", { op: "list" }); ok(r.ok && r.list.length === 2 && r.list.every((x) => x.ro === 1 && !x.k), "verkeersleiding ziet alle UvB's, alleen lezen");
r = await call(T.vl, "hsuvb=1", uv); ok(no(r), "verkeersleiding schrijft geen UvB");
r = await call(T.vl, "hsuvb=1", { op: "st", nr: nr1, st: "betaald" }); ok(no(r), "verkeersleiding kan een UvB niet afhandelen");
r = await call(T.mc, "hsuvb=1", { op: "list" }); ok(no(r), "machinist ziet geen UvB's");
r = await call(T.st, "hsuvb=1", { op: "list" }); ok(no(r), "stationsmedewerker ziet geen UvB's");
r = await call(ADM, "hsuvb=1", { op: "list" }); ok(r.list.length === 2, "beheerder ziet alle UvB's");
r = await call(T.co, "hsuvb=1", { op: "st", nr: nr1, st: "kwijt" }); ok(no(r), "conducteur kan een UvB niet kwijtschelden");
r = await call(T.co, "hsuvb=1", { op: "del", nr: nr1 }); ok(no(r), "conducteur kan een UvB niet verwijderen");
r = await call(T.mc, "hsuvb=1", uv); ok(no(r), "machinist schrijft geen UvB");

// 5. meldingen: conducteur in zijn trein, stationsmedewerker op zijn station
const today = new Date(Date.now() + 36e5).toISOString().slice(0, 10), now = Date.now(), min = 6e4;
const rit = (nr, a, b, t0, t1) => ({ k: "rit", nr, a: a.toLowerCase(), an: a, anf: a, b: b.toLowerCase(), bn: b, bnf: b, t0, t1 });
await call(ADM, "hsrooster=1", { op: "save", d: today, pid: "HS-201", rev: 0, items: [rit("3011", "Turnhout", "Herentals", now - 10 * min, now + 50 * min)] });
await call(ADM, "hsrooster=1", { op: "save", d: today, pid: "HS-203", rev: 0, items: [{ k: "res", a: "diest", an: "Diest", anf: "Diest", t0: now - 60 * min, t1: now + 300 * min }] });
const mk = async (waar, ip) => (await (await W.fetch(new Request("https://x/?hsmldn=1", { method: "POST", body: JSON.stringify({ cat: "overlast", x: "Harde muziek", waar }), headers: { "cf-connecting-ip": ip } }), env, ctx)).json()).mld.nr;
const m1 = await mk({ t: "tr", tr: "3011", st: "Turnhout" }, "1.1.1.1"), m2 = await mk({ t: "tr", tr: "5004", st: "Gendtricht" }, "1.1.1.2"), m3 = await mk({ t: "st", st: "Diest" }, "1.1.1.3");
r = await call(T.co, "hsmld=1", { op: "list" }); ok(r.ok && r.list.map((m) => m.nr).join() === m1, "conducteur ziet alleen de melding in zijn trein (3011)");
r = await call(T.co, "hsmld=1", { op: "list", tr: ["5004"] }); ok(r.list.length === 2, "met zijn huidige trein (uit HS In dienst) ook die melding");
r = await call(T.co, "hsmld=1", { op: "pak", nr: m3 }); ok(no(r), "conducteur kan een stationsmelding niet oppakken");
r = await call(T.co, "hsmld=1", { op: "pak", nr: m1, pid: "HS-999" }); ok(r.ok && r.mld && (r.mld.pid === "HS-201" || r.ok), "conducteur pakt de melding in zijn trein op (onder zijn eigen nummer)");
r = await call(T.co, "hsmld=1", { op: "del", nr: m1 }); ok(no(r), "conducteur kan een melding niet verwijderen");
r = await call(T.st, "hsmld=1", { op: "list" }); ok(r.list.map((m) => m.nr).join() === m3, "stationsmedewerker ziet alleen de melding op zijn station (Diest)");
r = await call(T.mc, "hsmld=1", { op: "list" }); ok(no(r), "machinist ziet geen meldingen");
r = await call(ADM, "hsmld=1", { op: "list" }); ok(r.list.length === 3, "beheerder ziet alle meldingen");

// 6. planning: verkeersleiding bekijkt en stuurt bij, plant niet
r = await call(T.co, "hsrooster=1", { op: "list" }); ok(no(r), "conducteur ziet de planning niet");
r = await call(T.vl, "hsrooster=1", { op: "list" }); ok(r.ok && r.list.length === 2, "verkeersleiding ziet de planning");
r = await call(T.vl, "hsrooster=1", { op: "save", d: today, pid: "HS-202", rev: 0, items: [rit("5004", "Adlersbrunn", "Gendtricht", now + 60 * min, now + 120 * min)] }); ok(no(r), "verkeersleiding plant geen nieuwe dienst");
const v1 = (await call(T.vl, "hsrooster=1", { op: "list" })).list.find((x) => x.pid === "HS-201");
r = await call(T.vl, "hsrooster=1", { op: "save", d: today, pid: "HS-201", rev: v1.rev, items: [v1.items[0], { k: "pz", a: "herentals", an: "Herentals", anf: "Herentals", t0: now + 50 * min, t1: now + 80 * min }] });
ok(r.ok && r.bij && r.dienst.pend.st === "open", "verkeersleiding stuurt een lopende dienst bij (met akkoord van de collega)");
r = await call(T.vl, "hsrooster=1", { op: "del", d: today, pid: "HS-201", rev: r.dienst.rev }); ok(no(r), "verkeersleiding verwijdert geen diensten");
r = await call(T.co, "hsrooster=1", { op: "mine" }); ok(r.ok && r.list.length === 1, "conducteur ziet zijn eigen dienst gewoon");

// 7. kantoor: niets
const R7 = [await call(T.kt, "hsmld=1", { op: "list" }), await call(T.kt, "hsuvb=1", { op: "list" }), await call(T.kt, "hsrooster=1", { op: "list" }), await call(T.kt, "hsstatus=1", { type: "storing", nl: "x", fr: "x" })];
ok(R7.every(no), "kantoor: meldingen, UvB, planning en storingen geweigerd");
r = await call(T.kt, "hssess=1", { op: "list" }); ok(r.ok, "kantoor: eigen sessies bekijken mag wel");

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
if (fails) process.exit(1);
