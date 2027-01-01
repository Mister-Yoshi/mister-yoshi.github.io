// HS-net veilig opslaan: getallen als tekst worden hersteld, bouwfouten en een plots gekrompen net geweigerd; en de nachtcontrole vindt fouten.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/netveilig.mjs
import { createRequire } from "module"; const require = createRequire(import.meta.url);
process.env.TZ = "Europe/Amsterdam";
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default, { makeNet } = require("./net.js");
const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async () => ({ keys: [], list_complete: true }) };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
globalThis.fetch = async () => new Response("{}", { status: 200 });
const env = { HS_KV: KV, DIENSTEN_CODE: "hoofd" }, ctx = { waitUntil() {} }; let fails = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const post = async (q, b) => { const r = await W.fetch(new Request("https://x/?" + q, { method: "POST", body: JSON.stringify(b) }), env, ctx); return Object.assign(await r.json(), { st_: r.status }); };
const tok = (await post("unlock=1", { code: "hoofd", dur: "d" })).token; ok(!!tok, "ingelogd als eigenaar");
let base = ""; const bewaar = async (net, x) => { const r = await post("hsnet=1", Object.assign({ token: tok, base, net }, x)); if (r.ok) base = r.rev; return r; }, nu = () => JSON.parse(M.get("hsnet-v1"));

let r = await bewaar(makeNet((q) => { q.ln[0].tt.wk.f = "30"; q.ln[0].tt.wk.a = "5:30"; q.ln[0].stops[1].rt = "12"; q.ln[0].eigen = { x: 1 }; q.sp[0].v = "160"; }));
const l0 = nu().ln[0]; ok(r.ok && r.fix === 4 && l0.tt.wk.f === 30 && l0.tt.wk.a === "05:30" && l0.stops[1].rt === 12 && nu().sp[0].v === 160, "getallen en tijden als tekst: hersteld (" + r.fix + ")");
ok(l0.eigen && l0.eigen.x === 1, "onbekende velden blijven bewaard");
const voor = M.get("hsnet-v1");
for (const [w, f] of [["frequentie is geen getal", (q) => { q.ln[0].tt.wk.f = "vaak"; }], ["tijd bestaat niet", (q) => { q.ln[1].tt.wk.z = "25:00"; }], ["eerste trein ontbreekt", (q) => { delete q.ln[1].tt.wk.a; }], ["station zonder plek", (q) => { q.st[2].x = null; }], ["station zonder naam", (q) => { q.st[2].n = " "; }],
  ["dubbel station", (q) => { q.st.push(Object.assign({}, q.st[0])); }], ["lijn zonder haltes", (q) => { delete q.ln[0].stops; }], ["spoorstuk naar zichzelf", (q) => { q.sp[0].b = q.sp[0].a; }], ["leeg station in de lijst", (q) => { q.st.push(null); }], ["fout in het concept", (q) => { q.nx = { d: "2099-01-01", n: "x", ln: [{ id: "Z", cat: "IC", nr: "9", stops: [{ s: "A" }, { s: "B" }], tt: { wk: { a: "06:00", z: "xx", f: 30 } } }] }; }]]) {
  r = await bewaar(makeNet(f)); ok(!r.ok && r.st_ === 422 && r.error === "fout" && r.fouten.length && r.fouten[0].nl && r.fouten[0].fr && M.get("hsnet-v1") === voor, "geweigerd: " + w + " (" + ((r.fouten || [])[0] || {}).nl + ")"); }

r = await bewaar(makeNet((q) => { q.cfg.hsl = { 1: { a: "A", b: "D", nl: "<b>Kust</b>", x: 1 }, 2: { a: "A", b: "A" }, "../": { nl: "x" } }; })); ok(r.ok && JSON.stringify(nu().cfg.hsl) === JSON.stringify({ 1: { a: "A", b: "D", nl: "bKust/b" } }), "HSL-namen bewaard, rommel eruit (" + JSON.stringify(nu().cfg.hsl) + ")");
const groot = () => makeNet((q) => { for (let i = 0; i < 30; i++) q.st.push({ id: "G" + i, n: "G" + i, x: i, y: 9 }); });
ok((await bewaar(groot())).ok, "groter net opgeslagen"); r = await bewaar(makeNet());
ok(r.st_ === 422 && r.error === "krimp" && r.st.join() === "35,5" && nu().st.length === 35, "ineens 35 → 5 stations: eerst bevestigen"); ok((await bewaar(makeNet(), { krimp: 1 })).ok && nu().st.length === 5, "bevestigd: wel opgeslagen");

const { controle } = require("../scripts/net-nacht.js"), T0 = new Date(2027, 0, 6, 12).getTime(), C = (f) => controle(makeNet(f), T0), heeft = (R, re) => R.fouten.some((x) => re.test(x.t));
r = C(); ok(!r.fouten.length && r.tel.ritten > 500, "nachtcontrole: gezond net zonder fouten (" + r.tel.ritten + " ritten)" + r.fouten.map((x) => x.t));
ok(heeft(C((q) => { q.ln[0].stops[1].s = "WEG"; }), /halte bestaat niet/), "vindt: verwijderde halte");
ok(heeft(C((q) => { q.sp = q.sp.filter((g) => g.id !== "5"); }), /geen spoor tussen C en E/), "vindt: ontbrekend spoor");
ok(heeft(C((q) => { q.ln[0].stops[1].rt = 0; }), /tijden lopen niet op/), "vindt: rijtijd nul");
ok(heeft(C((q) => { q.ln[1].mt = "stoomtrein"; }), /materieel/), "vindt: onbekend materieel");
ok(heeft(C((q) => { q.nx = { d: "2027-02-01", n: "DR", ln: [{ id: "N", cat: "IC", nr: "8", mt: "icng", stops: [{ s: "A" }, { s: "Q" }], tt: { wk: { a: "06:00", z: "22:00", f: 60 } } }] }; }), /\(concept\).*halte bestaat niet/), "vindt: fout in de concept-dienstregeling");
ok(C((q) => { q.ln[1].nr = "4"; q.ln[0].nr = "4"; q.ln.forEach((l) => { l.tt.wk.nm = "auto"; }); }).letop.some((x) => /Zelfde treinnummers/.test(x.t)), "waarschuwt: dubbele treinnummers");
ok(!C((q) => { q.cal = [{ d: "2027-01-06", d2: "2027-01-14", t: "x", n: "Dicht", ln: [] }]; }).fouten.length, "week zonder treinen door een bijzondere dag is geen fout");
ok(heeft(controle({ st: [], sp: [], ln: [] }, T0), /leeg/), "vindt: leeg net");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
