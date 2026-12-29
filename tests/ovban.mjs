// Worker-test: OV-verbod (?hsovb): verbod op naam, kopen geblokkeerd (automaat, HS-tegoed, abonnement), abonnement ongeldig, claims.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/ovban.mjs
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
M.set("hsnet-v1", JSON.stringify({ v: 1, st: [{ id: "a", n: "Assen", x: 0, y: 0 }, { id: "b", n: "Groningen", x: 100, y: 0 }], sp: [{ a: "a", b: "b", km: 100 }], ln: [], cfg: { ppk: 0.1 } }));
const td = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
const OV = async (tok, body, ip) => { const r = await W.fetch(new Request("https://x/?hsovb=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body)), headers: { "CF-Connecting-IP": ip || "5.5.5.5" } }), env, ctx); const j = await r.json(); j._s = r.status; return j; };
const CHK = async (nm) => (await W.fetch(new Request("https://x/?hsovb=1&n=" + encodeURIComponent(nm)), env, ctx)).json();
const A = (b, ip) => W.fetch(new Request("https://x/?hsauto=1", { method: "POST", body: JSON.stringify(b), headers: { "CF-Connecting-IP": ip || "1.2.3.4" } }), env, ctx).then((r) => r.json());
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const U = Date.now() + 30 * 864e5;
let r = await OV("", { op: "save", nm: "Jan de Vries", until: U }); ok(r._s === 401, "zonder inlog: geen verbod instellen");
await kern({ op: "mset", k: "hspers", key: "HS-7", val: { nm: "Cor", fn: "co", tr: 1 } });
const P7 = (await kern({ op: "sesNew", via: "pin", pid: "HS-7", role: "pers" })).token;
r = await OV(P7, { op: "list" }); ok(r._s === 403, "conducteur: geen toegang tot OV-verbod");
r = await OV(ADM, { op: "list" }); ok(r.ok && r.list.length === 0 && r.next === "OVB-0001", "leeg, volgend nummer OVB-0001");
r = await OV(ADM, { op: "save", nm: "  Jan  de VRIES ", nr: "OVB-0001", why: "Zwartrijden", x: "Drie keer zonder kaartje.", until: U });
ok(r.ok && r.d.k === "jan de vries" && r.d.nr === "OVB-0001", "verbod op naam opgeslagen (naam genormaliseerd)");
ok((await OV(ADM, { op: "save", nm: "jan de vries", until: U }))._s === 409, "zelfde naam twee keer: geweigerd");
ok((await OV(ADM, { op: "save", nm: "Piet", nr: "OVB-0001", until: U })).error === "nrbezet", "nummer al in gebruik: geweigerd");
ok((await OV(ADM, { op: "save", nm: "Piet", until: Date.now() - 1 })).error === "tot", "einddatum in het verleden: geweigerd");
r = await OV(ADM, { op: "save", nm: "Pieter Bakker", why: "Agressie", until: U }); ok(r.ok && r.d.nr === "", "verbod zonder nummer mag");
ok((await OV(ADM, { op: "nr" })).nr === "OVB-0002", "volgend vrij nummer: OVB-0002");
r = await CHK("Jan de Vriés"); ok(r.ok && r.ban && r.ban.nr === "OVB-0001" && r.ban.why === "Zwartrijden", "controle op naam, ook met accent");
ok(!(await CHK("Jan de Vries Jr")).ban && !(await CHK("J. de Vries")).ban, "andere naam: geen verbod");
r = await A({ f: "Assen", t: "Groningen", d: td, c: 2, p: ["volw"], n: "jan de vries" });
ok(!r.ok && r.error === "ovb" && r.ovb.nr === "OVB-0001", "automaat (simulatie): kopen op die naam geblokkeerd");
ok((await A({ f: "Assen", t: "Groningen", d: td, c: 2, p: ["volw"], n: "Anna" })).ok, "andere naam: kopen gaat gewoon");
/* HS-tegoed: rekening maken en kopen op de geblokkeerde naam */
const rk = await (await W.fetch(new Request("https://x/?rk=1", { method: "POST", body: JSON.stringify({ op: "new", nm: "Jan" }), headers: { "CF-Connecting-IP": "7.7.7.7" } }), env, ctx)).json();
const ts = Date.now(), id = "buy12345678";
const sig = Buffer.from(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", Buffer.from(rk.sec.replace(/-/g, "+").replace(/_/g, "/"), "base64"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), new TextEncoder().encode("HSRK1." + rk.nr + ".buy." + id + "." + ts))).subarray(0, 12).toString("base64url");
r = await (await W.fetch(new Request("https://x/?rk=1", { method: "POST", body: JSON.stringify({ nr: rk.nr, op: "buy", id, ts, sig, t: { n: "Jan de Vries", f: "Assen", t: "Groningen", d: td, c: 2 } }) }), env, ctx)).json();
ok(r.error === "ovb", "HS-tegoed: kopen op die naam geblokkeerd (" + r.error + ")");
/* abonnement */
r = await (await W.fetch(new Request("https://x/?hsab=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "save", naam: "JAN DE VRIES", prod: ["vrij"], van: td, tot: td }) }), env, ctx)).json();
ok(r.error === "ovb" && r.ovb.nr === "OVB-0001", "abonnement op die naam maken: geblokkeerd (" + r.error + ")");
/* claim */
r = await OV("", { op: "claim", n: "Jan de Vries", txt: "Ik was het niet, ik zat in Assen.", ct: "jan@example.org" }); ok(r.ok && r.ban.claim.st === "open", "reiziger dient een claim in");
ok((await OV("", { op: "claim", n: "Jan de Vries", txt: "Nog een keer" })).error === "open", "één open claim tegelijk");
ok((await OV("", { op: "claim", n: "Onbekend", txt: "hallo daar" }))._s === 404, "claim zonder verbod: 404");
r = await OV(ADM, { op: "list" }); const jan = r.list[0]; ok(jan.nm === "Jan  de VRIES".trim() || jan.nr === "OVB-0001", "open claim staat bovenaan");
ok(jan.claim && jan.claim.ct === "jan@example.org", "beheer ziet de claim met contact");
ok((await OV(ADM, { op: "ans", id: jan.id, st: "kort", until: U + 864e5 })).error === "tot", "verkorten moet korter zijn");
r = await OV(ADM, { op: "ans", id: jan.id, st: "ok", ans: "Klopt, sorry!" }); ok(r.ok && !(await CHK("Jan de Vries")).ban, "claim toegekend: verbod eraf");
ok((await A({ f: "Assen", t: "Groningen", d: td, c: 2, p: ["volw"], n: "Jan de Vries" })).ok, "na toekennen: kopen gaat weer");
const pb = r.list.filter((x) => x.nm === "Pieter Bakker")[0];
r = await OV(ADM, { op: "lift", id: pb.id }); ok(r.ok && !(await CHK("pieter bakker")).ban, "verbod opheffen");
r = await OV(ADM, { op: "save", id: pb.id, nm: "Pieter Bakker", until: U }); ok(r.ok && (await CHK("pieter bakker")).ban, "opgeheven verbod opnieuw instellen");
const au = ((await kern({ op: "get", k: "audit" })).v || []).map((x) => x.a); ok(["ovban.save", "ovban.claim", "ovban.ans", "ovban.lift"].every((a) => au.includes(a)), "alles in het logboek");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
process.exit(fails ? 1 : 0);
