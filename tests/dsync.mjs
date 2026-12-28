// Worker-test: HS In dienst op telefoon en horloge gelijk (?hsdsync): koppelcode, horloge-login (alleen dienst), samenvoegen, ontkoppelen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/dsync.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
globalThis.fetch = async () => new Response("{}", { status: 200 });
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }) }, ctx = { waitUntil() {} };
const kern = async (b) => (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
let fails = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
let IP = "1.2.3.4";
const ds = async (b) => { const r = await W.fetch(new Request("https://x/?hsdsync=1", { method: "POST", body: JSON.stringify(b), headers: { "CF-Connecting-IP": IP } }), env, ctx); return Object.assign(await r.json(), { st: r.status }); };
await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "HS-Personeel", fn: "co", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Collega", fn: "mc", tr: 1 } });
const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;
const P103 = (await kern({ op: "sesNew", via: "pin", pid: "HS-103", role: "pers" })).token;

/* koppelen */
let r = await ds({ op: "kcode" }); ok(r.st === 401, "zonder login geen code");
r = await ds({ token: P102, op: "kcode" }); ok(r.ok && /^\d{6}$/.test(r.code) && r.exp > Date.now(), "telefoon krijgt een code van 6 cijfers");
const code = r.code;
r = await ds({ op: "koppel", code: "000000" }); ok(r.st === 403 && r.error === "code", "verkeerde code: geweigerd");
r = await ds({ op: "koppel", code, nm: "Galaxy Watch4" }); ok(r.ok && r.token && r.pid === "HS-102" && r.nm === "HS-Personeel", "horloge gekoppeld aan HS-102");
const WT = r.token;
ok((await ds({ op: "koppel", code })).st === 403, "code werkt maar één keer");
r = await ds({ token: P102, op: "horloges" }); ok(r.list.length === 1 && r.list[0].nm === "Galaxy Watch4", "telefoon ziet het gekoppelde horloge");
const ses = (await kern({ op: "sesList" })).list.find((x) => x.via === "horloge"); ok(ses && ses.dur === "w" && ses.exp - Date.now() > 80 * 864e5, "horloge-login 90 dagen");
/* rechten van het horloge: alleen de eigen dienst */
ok((await ds({ token: WT, op: "kcode" })).st === 403, "horloge kan zelf geen koppelcode maken");
const hs = await (await W.fetch(new Request("https://x/?hssess=1", { method: "POST", body: JSON.stringify({ token: WT, op: "list" }) }), env, ctx)).json();
ok(hs.error === "rol", "horloge kan geen logins beheren");
const uvb = await W.fetch(new Request("https://x/?hsuvb=1", { method: "POST", body: JSON.stringify({ token: WT, op: "list" }) }), env, ctx);
ok(uvb.status === 403 || (await uvb.clone().json()).error === "rol", "horloge kan geen UvB's (conducteursrecht) gebruiken");
/* proberen raden: slot na 5 foute codes */
IP = "9.9.9.9"; let last; for (let i = 0; i < 6; i++) last = await ds({ op: "koppel", code: "11111" + i });
ok(last.st === 429 && last.error === "slot", "na 5 foute codes: even op slot");
IP = "1.2.3.4";

/* gelijk lopen */
const t0 = Date.now() - 3 * 36e5;
r = await ds({ token: P102, op: "put", S: { on: true, t: t0, nr: "HS-102", nm: "HS-Personeel", fn: 1, s0: "Rutledge Centraal", log: [{ t: t0 + 1e6, s: "IC 2314", i: "a1", m: t0 + 1e6 }], p: 0, pt: 0, c: { on: t0, t: t0, s0: t0 } } });
ok(r.ok && r.S.on && r.S.log.length === 1 && r.rev === 1 && r.nw === 1, "telefoon zet de dienst in de Worker");
r = await ds({ token: WT, op: "get" }); ok(r.S.t === t0 && r.S.s0 === "Rutledge Centraal" && r.me === "w", "horloge haalt dezelfde dienst op");
// horloge +1 en pauze; telefoon tegelijk +1 (zonder het horloge te kennen)
const tw = Date.now() - 6e5;
r = await ds({ token: WT, op: "put", S: Object.assign({}, r.S, { log: r.S.log.concat([{ t: tw, i: "w1", m: tw }]), p: tw + 1000, c: Object.assign({}, r.S.c, { p: tw + 1000 }) }) });
ok(r.S.log.length === 2 && r.S.log[1].w === "w" && r.S.p === tw + 1000, "horloge: +1 overstap en pauze erbij");
const tp = Date.now() - 5e5;
r = await ds({ token: P102, op: "put", S: { on: true, t: t0, nr: "HS-102", nm: "HS-Personeel", fn: 1, s0: "Rutledge Centraal", log: [{ t: t0 + 1e6, s: "IC 2314", i: "a1", m: t0 + 1e6 }, { t: tp, s: "SPR 6512", i: "p2", m: tp }], p: 0, c: { on: t0, t: t0, s0: t0 } } });
ok(r.S.log.length === 3 && r.S.p === tw + 1000, "telefoon zonder de horloge-stand: niets kwijt (3 overstappen, pauze blijft)");
// telefoon haalt de overstap van het horloge weg (−)
r = await ds({ token: P102, op: "put", S: Object.assign({}, r.S, { log: r.S.log.filter((e) => e.i !== "w1"), del: ["w1"] }) });
ok(r.S.log.length === 2 && !r.S.log.some((e) => e.i === "w1"), "weggehaalde overstap");
r = await ds({ token: WT, op: "put", S: Object.assign({}, r.S, { log: r.S.log.concat([{ t: tw, i: "w1", m: tw }]), del: [] }) });
ok(!r.S.log.some((e) => e.i === "w1"), "…komt niet terug als het horloge de oude stand stuurt");
// pauze stoppen op de telefoon (jongere c.p wint)
const te = Date.now() - 1e5;
r = await ds({ token: P102, op: "put", S: Object.assign({}, r.S, { p: 0, log: r.S.log.concat([{ t: tw + 1000, pz: te - tw - 1000, i: "pz1", m: te }]), c: Object.assign({}, r.S.c, { p: te }) }) });
ok(r.S.p === 0 && r.S.pt === te - tw - 1000, "pauze gestopt, pauzetijd = som van de pauzes");
// uit dienst op het horloge
const tu = Date.now();
r = await ds({ token: WT, op: "put", S: Object.assign({}, r.S, { on: false, x: t0, e: tu, c: Object.assign({}, r.S.c, { on: tu, x: tu, e: tu }) }) });
ok(!r.S.on && r.S.x === t0 && r.S.e === tu && r.S.log.length === 3, "uit dienst op het horloge: zelfde dienst, met alle overstappen");
r = await ds({ token: P102, op: "put", S: Object.assign({}, r.S, { on: true, x: 0, e: 0, c: Object.assign({}, r.S.c, { on: t0 }) }) });
ok(!r.S.on, "oude ‘in dienst’ van de telefoon maakt het niet ongedaan");
// nieuwe dienst wint van de afgelopen
const t1 = Date.now() + 1000;
r = await ds({ token: WT, op: "put", S: { on: true, t: t1, s0: "Assen", log: [], c: { on: t1, t: t1 } } });
ok(r.S.on && r.S.t === t1 && r.S.log.length === 0 && r.S.s0 === "Assen", "nieuwe dienst op het horloge vervangt de afgelopen");
/* volgende rit (alleen de telefoon schrijft hem) gaat mee naar het horloge */
const tn = Date.now();
r = await ds({ token: P102, op: "put", S: Object.assign({}, r.S, { nx: { t: tn + 6e5, l: "HST 5004", to: "Turnhout", k: "x", bus: "14:20", evil: "<b>" }, c: Object.assign({}, r.S.c, { nx: tn }) }) });
let rw = await ds({ token: WT, op: "get" }); ok(rw.S.nx && rw.S.nx.k === "x" && rw.S.nx.l === "HST 5004" && !("evil" in rw.S.nx), "volgende rit (rijdt niet) staat bij het horloge, opgeschoond");
rw = await ds({ token: WT, op: "put", S: Object.assign({}, rw.S, { log: rw.S.log.concat([{ t: tn, i: "w7", m: tn }]) }) });
ok(rw.S.nx && rw.S.nx.k === "x" && rw.S.log.some((e) => e.i === "w7"), "horloge-actie laat de volgende rit staan");
/* gescheiden per personeelsnummer */
r = await ds({ token: P103, op: "get" }); ok(r.S === null && r.nw === 0, "collega ziet niets van HS-102");
ok((await ds({ token: P102, op: "put", S: "x" })).st === 400, "onzin wordt geweigerd");
/* horloge ontkoppelt zichzelf */
const c2 = (await ds({ token: P102, op: "kcode" })).code, W2 = (await ds({ op: "koppel", code: c2, nm: "Tweede" })).token;
ok((await ds({ token: P102, op: "los" })).st === 403, "telefoon kan ‘los’ niet gebruiken");
r = await ds({ token: W2, op: "los" }); ok(r.ok && (await ds({ token: W2, op: "get" })).st === 401 && (await ds({ token: P102, op: "horloges" })).list.length === 1, "horloge ontkoppelt zichzelf");
/* ontkoppelen */
r = await ds({ token: P102, op: "ontkoppel", id: ses.id }); ok(r.ok && r.list.length === 0, "telefoon ontkoppelt het horloge");
ok((await ds({ token: WT, op: "get" })).st === 401, "horloge-login werkt daarna niet meer");
ok((await kern({ op: "get", k: "dsync" })).v["HS-102"].rev >= 5, "stand bewaard in HsKern (niet KV)");
ok(![...M.keys()].some((k) => /dsync/.test(k)), "geen KV-schrijfacties voor de sync");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
