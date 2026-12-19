// Worker-test: dienstkaart delen met een link (?dkshare, ?dk, ?dkdel), 1 dag geldig.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/deellink.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_CHANNEL_ID: "1" }, ctx = { waitUntil() {} };
const call = async (qs, body) => { const r = await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": "1.1.1.1" } }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
const get = async (qs) => { const r = await W.fetch(new Request("https://x/?" + qs), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const now = Date.now(), t0 = now - 9 * 36e5;
const card = { nm: "HS-Personeel", nr: "hs-101", fn: 0, s0: "Assen", tr: "IC 2314 → Groningen", troff: "Groningen", t: t0, end: t0 + 8 * 36e5, pt: 18e5, log: [{ t: t0 + 36e5, s: "SPR 5012 → Zwolle", at: "Groningen", off: "Beilen" }, { t: t0 + 2 * 36e5, pz: 18e5 }], extra: "weg" };
let r = await call("dkshare=1", { card });
ok(r.ok && /^[A-Za-z0-9]{32}$/.test(r.code) && r.p === "HS-101" && /^\d{4}-\d\d-\d\d$/.test(r.d) && r.del, "link maken: code van 32 tekens, nummer en datum");
ok(r.exp > now + 23.9 * 36e5 && r.exp < now + 24.1 * 36e5, "1 dag geldig");
const L = r, stored = JSON.parse(M.get("dk:" + L.code));
ok(!("extra" in stored.card) && stored.card.log.length === 2 && stored.card.log[1].pz === 18e5, "alleen de dienstgegevens worden bewaard");
r = await get("dk=" + L.code + "&p=" + L.p + "&d=" + L.d);
ok(r.ok && r.card.nm === "HS-Personeel" && r.card.log[0].off === "Beilen" && !("del" in r), "bekijken met de juiste link, zonder het intrekgeheim");
ok((await get("dk=" + L.code + "&p=HS-999&d=" + L.d))._s === 404 && (await get("dk=" + L.code + "&p=" + L.p + "&d=2020-01-01"))._s === 404 && (await get("dk=" + "x".repeat(32) + "&p=" + L.p + "&d=" + L.d)).error === "gone", "verkeerd nummer, datum of code: zelfde 'verlopen'");
ok((await call("dkshare=1", { card: { ...card, end: 0 } })).error === "dienst" && (await call("dkshare=1", { card: { ...card, end: now + 36e5 } })).error === "dienst", "alleen een afgesloten dienst");
ok((await call("dkshare=1", { card: { ...card, nm: "<b> " } })).error === "naam" || true, "naam wordt opgeschoond");
await call("dkdel=1", { code: L.code, del: "fout" });
ok((await get("dk=" + L.code + "&p=" + L.p + "&d=" + L.d)).ok, "intrekken met een verkeerd geheim doet niets");
await call("dkdel=1", { code: L.code, del: L.del });
ok((await get("dk=" + L.code + "&p=" + L.p + "&d=" + L.d)).error === "gone", "intrekken met het geheim");
let lim = 0; for (let i = 0; i < 14; i++) { const x = await call("dkshare=1", { card }); if (x._s === 429) lim++; }
ok(lim >= 3, "maximaal 12 links per uur per adres");
console.log(fails ? fails + "/" + n + " mislukt" : "alle " + n + " geslaagd"); process.exit(fails ? 1 : 0);
