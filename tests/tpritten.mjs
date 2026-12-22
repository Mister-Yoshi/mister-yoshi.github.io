// Worker-test: reisdag van treinposities.nl inlezen (?tpritten). Alleen "ritten van"-links, pagina lezen (ook buitenlandse ritten
// zonder ritinfo), deelcode gaat alleen naar treinposities, rate limit, en een rit "ns" in de planning.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/tpritten.mjs
import fs from "node:fs";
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
const HTML = fs.readFileSync(new URL("./fixtures/treinposities-rittenvan.html", import.meta.url), "utf8");
let ASK = [], STATUS = 200;
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://treinposities.nl/")) { ASK.push({ u, ua: o && o.headers && o.headers["user-agent"] }); return new Response(STATUS === 200 ? HTML : "nee", { status: STATUS }); } return realFetch(u, o); };
const tp = async (url, ip) => (await W.fetch(new Request("https://x/?tpritten=1", { method: "POST", body: JSON.stringify({ url }), headers: { "cf-connecting-ip": ip || "1.2.3.4" } }), env, ctx)).json();

let r = await tp("https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/?sharecode=abc123XYZ");
ok(r.ok && r.d === "2026-12-20" && r.list.length === 4, "4 ritten van zo 20 december ingelezen");
ok(ASK[0].u === "https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/?sharecode=abc123XYZ", "alleen treinposities.nl gevraagd, met de deelcode");
const [a, b, c, d] = r.list;
ok(a.nr === "1726" && a.c === "IC17" && a.op === "NS Intercity" && a.an === "Assen" && a.t0 === "08:05" && a.sp === "1" && a.bn === "Zwolle" && a.t1 === "08:44" && a.sp2 === "3" && a.mat === "ICNG 3221" && a.km === 77, "NS-rit: nummer, lijn, vervoerder, stations, geplande tijden (niet de vertraging), perrons, materieel");
ok(b.nr === "26416" && b.c === "RE4" && b.op === "National Express" && b.an === "Mönchengladbach Hbf" && b.bn === "Herzogenrath" && b.t0 === "13:04" && b.sp === "5", "buitenlandse rit zonder ritinfo: RE4 26416, umlaut goed");
ok(c.nr === "310" && c.c === "ICE" && c.mat === "ICE 3neo 8021" && c.bn === "Antwerpen Centraal", "ICE 310 met materieel");
ok(d.sp === "" && d.sp2 === "5" && d.an === "Antwerpen-Centraal", "leeg vertrekspoor blijft leeg");
ok(!JSON.stringify(r).includes("abc123XYZ"), "deelcode komt niet terug in het antwoord");
ok((await tp("https://evil.example/rittenvan/x/2026-12-20/")).error === "link", "andere sites: geweigerd");
ok((await tp("https://treinposities.nl/ritinfo/20261220/1726")).error === "link", "andere pagina van treinposities: geweigerd");
ok((await tp("https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/?sharecode=a&x=1")).error === "link", "extra parameters: geweigerd");
STATUS = 403; r = await tp("https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/");
ok(!r.ok && r.error === "bron" && r.st === 403, "treinposities weigert: nette fout (bron, 403)"); STATUS = 200;
let lim = 0; for (let i = 0; i < 22; i++) { const x = await tp("https://treinposities.nl/rittenvan/HSPersoneel/2026-12-20/", "9.9.9.9"); if (x.error === "veel") lim++; }
ok(lim === 2, "rate limit: 20 per uur per adres");

// een echte trein in de planning
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "HS-Personeel", fn: "co", tr: 1 } });
const T = Date.parse("2026-12-28T08:05:00+01:00"), it = { k: "ns", nr: "1726", c: "IC17", op: "NS Intercity", an: "Assen", bn: "Zwolle", t0: T, t1: T + 39 * 6e4, sp: "1", sp2: "3", mat: "ICNG 3221" };
r = await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "save", d: "2026-12-28", pid: "HS-102", rev: 0, items: [it], beg: { a: "", an: "Assen", anf: "Assen", t: T - 15 * 6e4 }, end: { a: "", an: "Zwolle", anf: "Zwolle", t: T + 49 * 6e4 } }) }), env, ctx)).json();
ok(r.ok && r.dienst.items[0].k === "ns" && r.dienst.items[0].op === "NS Intercity" && r.dienst.items[0].mat === "ICNG 3221" && r.dienst.items[0].sp2 === "3", "dienst met een echte trein (k: ns) opgeslagen");

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
