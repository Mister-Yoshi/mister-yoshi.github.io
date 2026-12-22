// Worker-test: register HS-personeel (?hspers), los van abonnementen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/personeel.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_CHANNEL_ID: "1" }, ctx = { waitUntil() {} };
const call = async (qs, body) => { const r = await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": "1.1.1.1" } }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const P = (b) => call("hspers=1", { token: tk, ...b });
ok((await call("hspers=1", { op: "list" })).error === "token", "zonder sessie geen lijst");
const tk = (await call("unlock=1", { code: "482915", dur: "d" })).token;
let r = await P({ op: "list" });
ok(r.ok && r.list.length === 0, "leeg register");
r = await P({ op: "save", pid: " hs-101 ", nm: "HS-Personeel", fn: "mc", tr: true });
ok(r.ok && r.list[0].pid === "HS-101" && r.list[0].fn === "mc" && r.list[0].tr === true, "toevoegen: nummer in hoofdletters, functie en trein");
r = await P({ op: "save", pid: "HS-9", nm: "Kantoor", fn: "kt", tr: false });
ok(r.list.map((x) => x.pid).join() === "HS-9,HS-101", "lijst gesorteerd op nummer (9 vóór 101)");
ok((await P({ op: "save", pid: "HS-9", nm: "Dubbel", fn: "co" }))._s === 409, "zelfde nummer twee keer kan niet");
ok((await P({ op: "save", pid: "a b", nm: "x" })).error === "pid" && (await P({ op: "save", pid: "HS-5", nm: " " })).error === "naam", "ongeldig nummer of lege naam geweigerd");
r = await P({ op: "save", old: "HS-9", pid: "HS-10", nm: "Kantoor", fn: "zzz", tr: false });
ok(r.list.length === 2 && !r.list.some((x) => x.pid === "HS-9") && r.list.find((x) => x.pid === "HS-10").fn === "ov", "nummer wijzigen hernoemt; onbekende functie wordt Overig");
r = await P({ op: "save", old: "HS-101", pid: "HS-101", nm: "HS-Personeel", fn: "mc", tr: true, sp: "  Diest  " });
ok(r.list.find((x) => x.pid === "HS-101").sp === "Diest", "standplaats opgeslagen (voor begin en eind in de planning)");
r = await P({ op: "del", pid: "HS-10" });
ok(r.list.length === 1, "verwijderen");
M.set("hsab:HS-AB-0001", JSON.stringify({ nr: "HS-AB-0001", naam: "Uit abo", pid: "HS-7", prod: ["pers"] }));
M.set("hsab:HS-AB-0002", JSON.stringify({ nr: "HS-AB-0002", naam: "Ingetrokken", pid: "HS-8", prod: ["pers"], in: true }));
M.set("hsab:HS-AB-0003", JSON.stringify({ nr: "HS-AB-0003", naam: "Dubbel", pid: "HS-101", prod: ["pers"] }));
r = await P({ op: "import" });
ok(r.n === 1 && r.list.find((x) => x.pid === "HS-7").tr === true && r.list.find((x) => x.pid === "HS-101").nm === "HS-Personeel", "overnemen uit abonnementen: alleen nieuwe, niet ingetrokken; bestaande blijven");
ok(JSON.parse(M.get("hsab:HS-AB-0001")).pid === "HS-7", "abonnementen zelf blijven ongewijzigd");
console.log(fails ? fails + "/" + n + " mislukt" : "alle " + n + " geslaagd"); process.exit(fails ? 1 : 0);
