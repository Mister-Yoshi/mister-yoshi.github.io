// Worker-test voor HsKern: tellers en gedeelde lijsten mogen bij gelijktijdige verzoeken geen dubbele nummers
// of verloren wijzigingen meer geven. De nep-KV wacht bij elk lezen en schrijven even (zoals echte KV), zodat
// het oude probleem zichtbaar wordt; de Durable Objects worden nagebootst met één verzoek tegelijk.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/kern.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map(), nap = () => new Promise((r) => setTimeout(r, Math.random() * 4));
const KV = { get: async (k, t) => { await nap(); if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; },
  put: async (k, v) => { await nap(); M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return {
  get: async (k) => { await 0; if (Array.isArray(k)) { const r = new Map(); k.forEach((x) => D.has(x) && r.set(x, structuredClone(D.get(x)))); return r; } return D.has(k) ? structuredClone(D.get(k)) : undefined; },
  put: async (k, v) => { await 0; if (typeof k === "object") { for (const x in k) D.set(x, structuredClone(k[x])); } else D.set(k, structuredClone(v)); },
  delete: async (k) => { await 0; return D.delete(k); }, list: async ({ prefix }) => { await 0; return new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])); } }; };
const ns = (Cls, env) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, env); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const envKV = { HS_KV: KV, DIENSTEN_CODE: "geheim" };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim", TEGOED: ns(mod.HsTegoed, {}), KERN: ns(mod.HsKern, { HS_KV: KV }) };
const ctx = { waitUntil() {} };
const req = (e, q, body, ip) => W.fetch(new Request("https://x/?" + q, body === undefined ? {} : { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": ip || "1.2.3.4" } }), e, ctx).then((r) => r.json());
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const token = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "geheim" }), env, ctx)).json()).token;
const uniq = (a) => new Set(a).size === a.length;

// 1. het oude probleem, zonder HsKern (zelfde code, maar direct op KV)
M.set("rk-seq", "0");
let R = await Promise.all(Array.from({ length: 12 }, (_, i) => req(envKV, "rk=1", { op: "new", nm: "oud" + i }, "10.0.0." + i)));
ok(!uniq(R.map((r) => r.nr)), "zonder HsKern: twaalf rekeningen tegelijk geven dubbele nummers (het oude probleem, " + new Set(R.map((r) => r.nr)).size + " verschillende)");

// 2. met HsKern: overname uit KV en unieke nummers
M.clear(); M.set("rk-seq", "41"); M.set("hsnet-v1", JSON.stringify({ v: 1, st: [{ id: "a", n: "Assen", x: 0, y: 0 }, { id: "b", n: "Groningen", x: 100, y: 0 }], sp: [{ a: "a", b: "b", km: 100 }], ln: [], cfg: { ppk: 0.1, k1: 1.5, max: 33.2 } }));
R = await Promise.all(Array.from({ length: 20 }, (_, i) => req(env, "rk=1", { op: "new", nm: "Reiziger " + i }, "10.1.0." + i)));
const nrs = R.map((r) => r.nr);
ok(R.every((r) => r.ok) && uniq(nrs), "met HsKern: twintig rekeningen tegelijk, twintig verschillende nummers");
ok(nrs.slice().sort()[0] === "HS-RK-0042" && nrs.slice().sort()[19] === "HS-RK-0061", "teller gaat verder waar KV was (41 → 42 … 61)");
const bk = () => env.KERN.get(env.KERN.idFromName("kern")).fetch(new Request("https://kern/", { method: "POST", body: JSON.stringify({ op: "backup", nu: true }) }));
ok(M.get("rk-seq") !== "61", "teller gaat niet meteen als kopie naar KV (dat gebeurt 's nachts)");
await bk();
ok(M.get("rk-seq") === "61", "na de nachtelijke reservekopie staat de teller in KV");
const names = (await req(env, "rk=1", { token, op: "find", nr: "reiziger" })).list || [];
ok(Object.keys(JSON.parse(M.get("rkidx"))).length === 20 && names.length === 20, "alle twintig namen bewaard (geen verloren wijzigingen in de namenlijst)");

// 3. tien intrekkingen tegelijk
const ids = Array.from({ length: 10 }, (_, i) => "HS-2026-10000" + i);
await Promise.all(ids.map((id) => req(env, "tkrev=1", { token, id })));
R = await req(env, "tkrev=" + ids.join(","));
ok(Object.keys(R.rev).length === 10, "tien kaartjes tegelijk ingetrokken: alle tien staan in de lijst");
await req(env, "tkrev=1", { token, id: ids[0], on: false });
ok(!(await req(env, "tkrev=" + ids[0])).rev[ids[0]], "terugzetten werkt");

// 4. tien pushaanmeldingen tegelijk, dan twee afmeldingen tegelijk
const key = (n) => Buffer.from(new Uint8Array(n).fill(4)).toString("base64url");
const eps = Array.from({ length: 10 }, (_, i) => "https://fcm.googleapis.com/fcm/send/test" + i);
R = await Promise.all(eps.map((ep) => req(env, "push=sub", { sub: { endpoint: ep, keys: { p256dh: Buffer.from([4, ...new Uint8Array(64).fill(1)]).toString("base64url"), auth: key(16) } }, lang: "nl" })));
await bk(); ok(R.every((r) => r.ok) && JSON.parse(M.get("push-subs")).length === 10, "tien pushaanmeldingen tegelijk: alle tien bewaard");
await Promise.all([req(env, "push=unsub", { endpoint: eps[0] }), req(env, "push=unsub", { endpoint: eps[1] })]);
await bk(); ok(JSON.parse(M.get("push-subs")).length === 8, "twee afmeldingen tegelijk: precies die twee weg");

// 5. compensatie: tien aanvragen tegelijk, en toekennen en afwijzen tegelijk
const mac = async (sec, msg) => { const k = await crypto.subtle.importKey("raw", Buffer.from(sec, "base64url"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return Buffer.from(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg))).slice(0, 12)).toString("base64url"); };
const a = await req(env, "rk=1", { op: "new", nm: "Comp" }, "10.2.0.1");
const sg = async (op, id, extra) => { const ts = Date.now(); return req(env, "rk=1", Object.assign({ op, nr: a.nr, id, ts, sig: await mac(a.sec, "HSRK1." + a.nr + "." + op + "." + id + "." + ts) }, extra || {})); };
const pr = await req(env, "rk=1", { op: "price", f: "Assen", t: "Groningen", c: 2 }), d = new Date(Date.now() + 36e5).toISOString().slice(0, 10);
const tids = [];
for (let i = 0; i < 10; i++) { if (i % 4 === 0) await req(env, "rk=1", { token, op: "add", nr: a.nr, amt: 12000, why: "aanvullen", id: "t" + i }); const b = await sg("buy", "koop-000000" + i, { t: { n: "T", f: "Assen", t: "Groningen", d, c: 2 }, amt: pr.amt }); if (!b.o) { console.log("koop", JSON.stringify(b), JSON.stringify(pr)); process.exit(1); } tids.push(JSON.parse(Buffer.from(b.o, "base64url").toString()).t.id); }
R = await Promise.all(tids.map((tid) => sg("comp", "", { tid, why: "vt" })));
const L = (await req(env, "rk=1", { token, op: "comps" })).list;
ok(R.every((r) => r.ok) && L.length === 10, "tien compensatieaanvragen tegelijk: alle tien in de wachtrij");
const bal0 = (await sg("get", "")).bal, cid = L[0].cid;
const [x1, x2] = await Promise.all([req(env, "rk=1", { token, op: "compok", cid, amt: 100 }), req(env, "rk=1", { token, op: "compno", cid, why: "test" })]);
const bal1 = (await sg("get", "")).bal, st = (await req(env, "rk=1", { token, op: "comps" })).list.find((c) => c.cid === cid).st;
ok([x1, x2].filter((r) => r.ok).length === 1, "toekennen en afwijzen tegelijk: precies één lukt");
ok((st === "ok" && bal1 === bal0 + 100) || (st === "nee" && bal1 === bal0), "geld alleen bij toekennen (status " + st + ", saldo " + (bal1 - bal0) + " cent erbij)");
ok((await sg("comp", "", { tid: tids[0], why: "vt" })).error === "al", "tweede aanvraag voor hetzelfde kaartje: geweigerd");
ok((await sg("cancel", "", { tid: tids[1] })).error === "comp", "kaartje met compensatieaanvraag niet meer annuleren");

// 6. teller van meldingen gaat verder vanaf KV
M.set("hsmld-seq", "7");
const s6 = await (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify({ op: "seq", k: "hsmld-seq" }) })).json();
ok(s6.v === 8, "meldingenteller neemt de stand uit KV over (7 → 8)");
ok((await (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify({ op: "seq", k: "niet-bestaand" }) })).json()).error === "k", "onbekende sleutel wordt geweigerd");

console.log("\n" + (n - fails) + " van " + n + " HsKern-tests geslaagd");
process.exit(fails ? 1 : 0);
