// Worker-test: DSB-HS, Dienst Spoorwegbeveiliging (?hsdsb): melden, rechten, afhandelen, meelezen, doorsturen, meldingen, opruimen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/dsb.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const DM = [], KAN = [], PUSH = [];
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://push.test/")) { PUSH.push(u.slice(18)); return new Response("", { status: 201 }); }
  if (u.startsWith("https://discord.com/")) { const bd = o && o.body ? JSON.parse(o.body) : null; if (bd && bd.embeds) (/channels\/dm/.test(u) ? DM : KAN).push(bd); return new Response(JSON.stringify({ id: "dm" }), { status: 200 }); } throw new TypeError("geen internet in de test"); };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_OWNER_ID: "1" }, ctx = { waitUntil() {} };
const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const post = async (q, body) => { const r = await W.fetch(new Request("https://x/?" + q + "=1", { method: "POST", body: JSON.stringify(body) }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
const call = (tok, b) => post("hsdsb", { token: tok, ...b }), rust = () => new Promise((r) => setTimeout(r, 60));
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const P = { "HS-102": ["Jules Martin", "mc"], "HS-103": ["Sara Vos", "co"], "HS-104": ["Tom Kees", "co"], "HS-105": ["Vera Lin", "vl"], "HS-106": ["Kim Kantoor", "kt"] };
for (const p in P) await kern({ op: "mset", k: "hspers", key: p, val: { nm: P[p][0], fn: P[p][1], tr: 1 } });
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token; await rust(); DM.length = 0;
const T = {}, login = async (p) => { T[p] = (await kern({ op: "sesNew", via: "pin", pid: p, role: "pers" })).token; }; for (const p in P) await login(p);
const now = Date.now(), min = 6e4, w = { t: "tr", tr: "IC 2310", wg: 3, naar: "Rutledge", nx: "Lier", nxt: now + 9 * min };

let r = await call("nep", { op: "mine" }); ok(r._s === 401, "zonder login geweigerd");
r = await call(T["HS-106"], { op: "new", c: "ag", u: "r", w }); ok(r._s === 403, "kantoor kan niet melden");
r = await call(T["HS-103"], { op: "new", c: "bestaat", u: "r", w }); ok(r.error === "cat", "onbekende soort geweigerd");
r = await call(T["HS-103"], { op: "new", c: "ag", u: "g", w: { t: "tr" } }); ok(r.error === "waar", "zonder plek geweigerd");
r = await call(T["HS-103"], { op: "new", c: "va", u: "g", w: { t: "st", st: "Diest", sp: "2" }, x: "Graffiti" }); await rust();
ok(r.ok && r.m.nr === "DSB-0001" && r.m.s === "open" && r.m.nm === "Sara V." && r.m.mij === 1, "conducteur meldt: DSB-0001, open"); ok(DM.length === 1, "nog geen DSB-collega: dan krijgt de beheerder elke melding op Discord");
// DSB-collega in dienst nemen via het register
r = await post("hspers", { token: ADM, op: "save", pid: "HS-110", nm: "Noor Haak", fn: "bv", tr: true }); ok(r.ok && r.list.find((x) => x.pid === "HS-110").fn === "bv", "functie Beveiliging (DSB) in HS-personeel"); await login("HS-110");
const sub = (p, l) => kern({ op: "mset", k: "rspush", key: p, val: [{ endpoint: "https://push.test/" + p, lang: l, p256dh: KEY.p, auth: KEY.a }] });
const KP = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), b64 = (u) => Buffer.from(u).toString("base64url"), KEY = { p: b64(await crypto.subtle.exportKey("raw", KP.publicKey)), a: b64(crypto.getRandomValues(new Uint8Array(16))) };
await sub("HS-110", "nl"); await sub("HS-103", "fr"); await sub("HS-105", "de"); DM.length = 0;
r = await call(T["HS-103"], { op: "new", c: "ka", u: "y", w }); await rust(); const A = r.m.nr; ok(DM.length === 0 && PUSH.join() === "HS-110", "volgende halte: alleen de DSB krijgt een melding, geen Discord (" + PUSH.join() + ")");
PUSH.length = 0; r = await call(T["HS-103"], { op: "new", c: "ag", u: "r", w, x: "  Schreeuwt \u0007 tegen reizigers " }); await rust(); const B = r.m.nr;
ok(DM.length === 1 && /kom nu/.test(DM[0].content) && /HS-Diensten/.test(JSON.stringify(DM[0])), "kom nu: ook een privébericht op Discord"); ok(KAN.length === 0, "nooit in het Discord-kanaal"); ok(r.m.x === "Schreeuwt   tegen reizigers" && r.m.w.nx === "Lier", "tekst opgeschoond, volgende halte mee");
await kern({ op: "mset", k: "rsstand", key: new Date(now + 36e5).toISOString().slice(0, 10) + "|HS-105", val: { t: now, k: "st", st: "Lier" } });
// rechten
r = await call(T["HS-104"], { op: "mine" }); ok(r.ok && r.list.length === 0, "een andere conducteur ziet mijn meldingen niet"); r = await call(T["HS-104"], { op: "list" }); ok(r._s === 403, "en kan de lijst niet opvragen"); r = await call(T["HS-104"], { op: "msg", nr: B, x: "hoi" }); ok(r._s === 403, "en geen bericht sturen");
r = await call(T["HS-103"], { op: "st", nr: B, s: "ok" }); ok(r._s === 403, "de melder kan hem niet zelf afhandelen");
r = await call(T["HS-105"], { op: "list" }); ok(r.ok && r.mag === 0 && r.list.length === 3 && r.team[0].nm === "Noor H.", "verkeersleiding leest alles mee"); r = await call(T["HS-105"], { op: "st", nr: B, s: "weg" }); ok(r._s === 403, "maar handelt niet af");
PUSH.length = 0; r = await call(T["HS-105"], { op: "msg", nr: B, x: "De trein wacht op de DSB." }); await rust(); ok(r.ok && r.m.l.slice(-1)[0].w === "v" && PUSH.sort().join() === "HS-103,HS-110", "bericht van de verkeersleiding gaat naar melder en DSB");
// afhandelen
PUSH.length = 0; r = await call(T["HS-110"], { op: "st", nr: B, s: "weg", was: "open" }); await rust(); ok(r.ok && r.m.s === "weg" && r.m.wn === "Noor H." && PUSH.join() === "HS-103", "DSB gaat erheen, melder krijgt bericht");
r = await call(ADM, { op: "st", nr: B, s: "gez", was: "open" }); ok(r._s === 409 && r.m.s === "weg", "tweede collega die te laat is krijgt de stand van nu"); r = await call(T["HS-103"], { op: "weg", nr: B }); ok(r._s === 409, "intrekken kan niet meer als de DSB onderweg is");
r = await call(T["HS-103"], { op: "msg", nr: B, x: "Staat in rijtuig 4", als: "m" }); ok(r.ok && r.m.l.slice(-1)[0].w === "m", "melder stuurt een bericht"); r = await call(T["HS-103"], { op: "mine" }); ok(r.list.length === 3 && !r.rit, "eigen meldingen terug te zien");
await call(T["HS-110"], { op: "st", nr: B, s: "er" }); r = await call(T["HS-110"], { op: "st", nr: B, s: "ok" }); ok(r.ok && r.m.e && r.m.l.map((x) => x.a).join() === "new,msg,weg,msg,er,ok", "ter plaatse en afgehandeld, tijdlijn klopt"); r = await call(T["HS-103"], { op: "msg", nr: B, x: "nog iets" }); ok(r._s === 409, "na afhandelen geen berichten meer");
r = await call(ADM, { op: "st", nr: A, s: "weg", wie: "HS-103" }); ok(r.error === "pers", "alleen een DSB-collega sturen"); r = await call(ADM, { op: "st", nr: A, s: "weg", wie: "HS-110" }); ok(r.ok && r.m.wie === "HS-110", "beheerder stuurt een DSB-collega");
r = await call(T["HS-103"], { op: "weg", nr: "DSB-0001" }); ok(r.ok && (await call(ADM, { op: "list" })).list.length === 2, "niet opgepakte melding intrekken");
// planning: trein en plek komen uit de dienst
const td = (await post("hsrooster", { token: ADM, op: "list" })).d || new Date(now + 36e5).toISOString().slice(0, 10);
await kern({ op: "mset", k: "hsrooster", key: td + "|HS-102", val: { d: td, pid: "HS-102", items: [{ k: "rit", nr: "2310", c: "IC", an: "Adlersteen", bn: "Rutledge", t0: now - 10 * min, t1: now + 30 * min }] } });
r = await call(T["HS-102"], { op: "mine" }); ok(r.rit && r.rit.nr === "2310", "trein van nu uit de planning");
// doorsturen vanuit een reizigersmelding
const mld = async (x) => (await post("hsmldn", { cat: "agressie", waar: { t: "tr", tr: "IC 2310", wg: "5" }, x })).mld.nr, m1 = await mld("Iemand bedreigt reizigers");
r = await call(T["HS-104"], { op: "new", c: "ag", u: "r", mld: m1 }); ok(r._s === 403, "melding uit andermans trein doorsturen mag niet"); r = await call(T["HS-104"], { op: "new", c: "ag", u: "r", mld: m1, hint: { tr: ["2310"] } }); ok(r.ok && r.m.mld === m1 && r.m.w.wg === "5" && /bedreigt/.test(r.m.x), "melding uit je eigen trein wel, met plek en tekst"); const d1 = r.m.nr;
r = await call(ADM, { op: "new", c: "ag", u: "r", mld: m1 }); ok(r.al === 1 && r.m.nr === d1, "niet twee keer doorsturen"); r = await post("hsmld", { token: ADM, op: "list" }); ok(r.list[0].dsb === d1, "personeel ziet het DSB-nummer bij de melding"); const rz = JSON.parse(M.get("hsmld:" + m1)); r = await post("hsmlds", { list: [{ nr: m1, sec: rz.sec }] }); ok(r.list[0].mld && !("dsb" in r.list[0].mld), "de reiziger ziet niets van de DSB");
// limiet, wissen, opruimen, nooit naar KV
let laatste; for (let i = 0; i < 12; i++) laatste = await call(T["HS-102"], { op: "new", c: "an", u: "g", w }); ok(laatste._s === 429, "hoogstens tien per uur"); r = await call(T["HS-110"], { op: "del", nr: A }); ok(r._s === 403, "wissen kan alleen de beheerder"); r = await call(ADM, { op: "del", nr: A }); ok(r.ok, "beheerder wist");
await kern({ op: "mset", k: "dsb", key: "DSB-0900", val: { nr: "DSB-0900", t: now - 40 * 864e5, e: now - 31 * 864e5, c: "an", u: "g", w, s: "ok", l: [] } }); await call(ADM, { op: "list" }); ok(!(await kern({ op: "get", k: "dsb" })).v["DSB-0900"], "afgehandeld en ouder dan 30 dagen: weg"); await kern({ op: "backup", nu: true, dag: "x" }); ok(!M.has("dsb"), "meldingen gaan nooit naar KV");
console.log("\n" + (n - fails) + " van " + n + " geslaagd"); process.exit(fails ? 1 : 0);
