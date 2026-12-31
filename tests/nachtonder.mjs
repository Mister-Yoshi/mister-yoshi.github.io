// Nachtonderbreking uit HS Net in de Worker: opslaan en opschonen, en ?hsstatus gaat vanzelf op "nacht" (Worker in UTC, tijden in Amsterdam).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/nachtonder.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
process.env.TZ = "UTC";
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default, { makeNet } = require("./net.js");
let gelezen = 0; const M = new Map(), KV = { get: async (k) => { if (k === "hsnet-v1") gelezen++; return M.has(k) ? M.get(k) : null; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async () => ({ keys: [], list_complete: true }) };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } }; globalThis.fetch = async () => new Response("{}", { status: 200 });
const env = { HS_KV: KV, DIENSTEN_CODE: "hoofd" }, ctx = { waitUntil() {} }; let fails = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const real = Date.now; let NU = 0; Date.now = () => NU || real(); const zet = (s) => { NU = Date.parse(s); };
const post = async (q, b) => (await W.fetch(new Request("https://x/?" + q, { method: "POST", body: JSON.stringify(b) }), env, ctx)).json(), stat = async () => (await (await W.fetch(new Request("https://x/?hsstatus=1"), env, ctx)).json()).status;
zet("2026-12-30T12:00:00+01:00"); let tok = ""; const inlog = async () => { tok = (await post("unlock=1", { code: "hoofd", dur: "d" })).token; }; await inlog(); let base = "";
const bewaar = async (f) => { const r = await post("hsnet=1", { token: tok, base, net: makeNet(f) }); if (r.ok) base = r.rev; return r; }, nu = () => JSON.parse(M.get("hsnet-v1"));
let r = await bewaar((q) => { q.nb = [{ id: "a", n: "Oud en nieuw", on: 1, k: "o", r: "nj", rp: "", d: "2026-12-31", d2: "2027-01-01", h0: "20:00", h1: "06:00", ln: [], x: 1 }, { id: "b", rp: "w", wd: [6, 9], h0: "01:00", h1: "04:00" }, { id: "c", d: "2026-01-01", h0: "01:00", h1: "04:00" }, { id: "d", d: "2026-12-31", h0: "25:00", h1: "04:00" }]; });
const nb = nu().nb; ok(r.ok && nb.map((x) => x.id).join() === "a,b" && nb[1].wd.join() === "6" && nb[0].x === undefined && nb[0].d2 === "2027-01-01", "opgeslagen, foute en oude regels weg");
ok((await stat()).type === "operationeel", "vandaag nog operationeel");
zet("2026-12-31T19:58:00+01:00"); ok((await stat()).type === "operationeel", "19:58 nog operationeel");
zet("2026-12-31T20:00:30+01:00"); let s = await stat(); ok(s.type === "nacht" && s.auto === 1 && s.from === Date.parse("2026-12-31T20:00:00+01:00") && s.until === Date.parse("2027-01-01T06:00:00+01:00"), "20:00 Amsterdam: status nachtonderbreking met de goede tijden");
ok(s.ond === 1 && s.nl === "Geen treinverkeer. Vanwege de jaarwisseling. De eerste treinen rijden weer vanaf 06:00." && /^Aucun train\. En raison du Nouvel An.*6h00/.test(s.fr) && /^Kein Zugverkehr\..*ab 06:00 Uhr/.test(s.de), "tekst NL, FR en DE: " + s.nl);
await inlog(); await post("hsstatus=1", { token: tok, type: "nacht", nl: "Nacht", fr: "Nuit", until: Date.parse("2027-01-01T05:00:00+01:00") }); s = await stat(); ok(s.ond === 1 && s.until === Date.parse("2027-01-01T06:00:00+01:00"), "gaat voor een met de hand gezette nachtonderbreking tot 05:00"); await post("hsstatus=1", { token: tok, type: "operationeel", now: 1 });
const g0 = gelezen; await stat(); await stat(); zet("2026-12-31T20:05:00+01:00"); await stat(); ok(gelezen === g0, "het hele net wordt niet elke keer gelezen");
await inlog(); await post("hsstatus=1", { token: tok, type: "storing", nl: "Sein stuk", fr: "Signal" }); ok((await stat()).type === "storing", "een echte storing gaat voor"); await post("hsstatus=1", { token: tok, type: "operationeel", now: 1 }); ok((await stat()).type === "nacht", "daarna weer nachtonderbreking");
zet("2027-01-01T06:00:30+01:00"); ok((await stat()).type === "operationeel", "06:00 weer operationeel");
zet("2027-01-02T02:00:00+01:00"); s = await stat(); ok(s.type === "nacht" && !s.ond && /^Nachtonderbreking\. Er rijden geen treinen tot 04:00\.$/.test(s.nl), "elke week: zaterdag 02:00, gewone nacht"); zet("2027-07-03T03:30:00+02:00"); s = await stat(); ok(s.type === "nacht" && s.until === Date.parse("2027-07-03T04:00:00+02:00"), "ook goed in de zomertijd");
await inlog(); r = await bewaar((q) => { q.cal = [{ d: "2027-07-05", t: "x", h0: "10:00", h1: "12:00", n: "Stilte", ln: [] }]; q.nb = []; }); zet("2027-07-05T11:00:00+02:00"); ok((await stat()).type === "nacht", "bijzondere dag 'geen treinen' met tijdvak");
M.delete("hsnb"); zet("2027-07-05T11:03:00+02:00"); ok((await stat()).type === "nacht" && M.has("hsnb"), "oud net zonder losse lijst: één keer uit het net gehaald");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
