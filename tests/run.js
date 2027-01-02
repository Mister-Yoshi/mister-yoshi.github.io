/* Testset voor de HS-rekenmotor (hs-net.js).
   Draaien: node tests/run.js   (ook automatisch bij elke push, zie .github/workflows/tests.yml)
   Elke test zet een vaste klok en een vast testnet, zodat de uitkomst altijd hetzelfde is. */
"use strict";
process.env.TZ = "Europe/Amsterdam"; // HS rijdt op Nederlandse/Belgische tijd (ook zomer- en wintertijd)

const path = require("path");
const realNow = Date.now.bind(Date);
let NOW = realNow();
Date.now = () => NOW;
global.window = global;
global.HS = {};
require(path.join(__dirname, "..", "hs-net.js"));
const N = global.HS.net;
const { makeNet } = require("./net.js");

/* ---------- kleine testomgeving ---------- */
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || "ongelijk") + ": kreeg " + JSON.stringify(a) + ", verwacht " + JSON.stringify(b)); }
function ok(v, msg) { if (!v) throw new Error(msg || "niet waar"); }
/* lokale tijd als ms: at(2026, 12, 9, 10, 0) = woensdag 9 december 2026 10:00 */
function at(y, mo, d, h, mi) { return new Date(y, mo - 1, d, h || 0, mi || 0).getTime(); }
function hm(t) { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
/* zet klok, net en status voor een test */
function setup(opts) {
  opts = opts || {};
  NOW = opts.now || at(2026, 12, 9, 10, 0);
  const net = makeNet(opts.extra);
  N.use(net);
  N.setDis(opts.dis ? Object.assign({ t: NOW - 6e5 }, opts.dis) : null);
  return net;
}
function deps(st, n, o) { return N.departures(st, new Date(NOW), n || 20, o); }
function count(list, f) { return list.filter(f).length; }

/* ---------- basis ---------- */
test("treinseries: IC 5 = 500–599, 3e trein in het uur in de serie erna, HST-label met treinnummer", () => {
  setup({ extra: (n) => { const l = n.ln.find((x) => x.id === "SPR"); l.nr = "41"; l.tt.wk = { a: "00:00", z: "23:30", f: 15, nm: "auto" }; l.tt.we = null; } });
  const l = N.line("SPR"), T = N.trips(l, new Date(NOW)).filter((tr) => tr.dir === 1 && Math.floor(tr.stops[0].dep / 60) === 10).sort((a, b) => a.t0 - b.t0);
  eq(T.map((tr) => tr.nr), ["4120", "4170", "4220", "4270"], "SPR 41 om 10 uur, elk kwartier");
  eq(N.serNeed(l), 2, "elk kwartier: 2 series nodig");
  eq(N.labT({ cat: "HS", nr: "126" }, "12634", false), "HST 12634", "HST toont het treinnummer");
  eq(N.labT({ cat: "HS", nr: "126" }, "12634", true), "TGV 12634", "in FR/DE TGV");
  eq(N.labT({ cat: "IC", nr: "5" }, "520", false), "IC 5", "IC toont de serie");
});

test("treinnummers: automatisch zoals NS (lijn + 2 × uur, terug oneven, 2e trein in het uur +50), geen en zelf", () => {
  setup({ extra: (n) => { const l = n.ln.find((x) => x.id === "SPR"); l.nr = "4000"; l.tt.wk.nm = "auto"; l.tt.we.nm = "auto"; } });
  const T = N.trips(N.line("SPR"), new Date(NOW)), h = (tr) => Math.floor(tr.stops[0].dep / 60), mm = (tr) => tr.stops[0].dep % 60;
  const a10 = T.filter((tr) => tr.dir === 1 && h(tr) === 10).sort((x, y) => x.t0 - y.t0);
  eq(a10.map((tr) => tr.nr), ["4020", "4070"], "heen om 10 uur: 4020 en 4070");
  ok(T.filter((tr) => tr.dir === -1).every((tr) => +tr.nr % 2 === 1), "terug altijd oneven");
  ok(new Set(T.map((tr) => tr.nr)).size === T.length, "geen dubbele nummers op een dag");
  setup({ extra: (n) => { const l = n.ln.find((x) => x.id === "SPR"); l.nr = "4000"; l.tt.wk.nm = "geen"; l.tt.we.nm = "geen"; } });
  ok(N.trips(N.line("SPR"), new Date(NOW)).every((tr) => tr.nr === ""), "geen nummers");
  setup({ extra: (n) => { const l = n.ln.find((x) => x.id === "SPR"); l.nr = "4000"; delete l.tt.wk.nr; delete l.tt.we.nr; } });
  ok(N.trips(N.line("SPR"), new Date(NOW)).some((tr) => tr.nr === "4020"), "zonder eerste nummer: automatisch");
  setup();
  eq(N.trips(N.line("SPR"), new Date(NOW)).filter((tr) => tr.dir === 1)[0].nr, "4000", "eigen eerste nummer blijft gelden");
  eq(N.nrRange(N.line("SPR"), { nm: "auto", f: 30, a: "06:00", z: "23:00" }), [400, 499], "lijnnummer 4 = serie 400–499");
  eq(N.nrRange({ nr: "4000", stops: [] }, { nm: "auto", f: 30, a: "06:00", z: "23:00" }), [4000, 4099], "2 treinen per uur passen in één serie");
  eq(N.nrRange({ nr: "5", stops: [] }, { nm: "auto", f: 15, a: "06:00", z: "23:00" }), [500, 699], "elk kwartier: twee series");
});

test("regionaal merk: alleen regionale lijnen, per gewest, naam in de taal van het gewest (nooit gemixt)", () => {
  const net = setup();
  const l = net.ln.find((x) => x.id === "SPR"), st = net.st;
  st[0].gw = "Nederlands-Vlaamse"; st[1].gw = "Française"; st[2].gw = "Rutledge";
  net.cfg.rm = { n: "Lint", nf: "Fil", col: "#7a5cd6", g: { "Nederlands-Vlaamse": "rm", "Française": "rm", "Rutledge": "rm" } };
  eq(N.brand(l, st[0].id, false), null, "lijn niet regionaal: HS");
  l.reg = 1;
  eq(N.brand(l, st[0].id, true).n, "Lint", "NL-gewest: altijd de NL-naam, ook op een Frans bord");
  eq(N.brand(l, st[1].id, false).n, "Fil", "Franse gewest: altijd de FR-naam, ook op een NL bord");
  eq([N.brand(l, st[2].id, false).n, N.brand(l, st[2].id, true).n], ["Lint", "Fil"], "Rutledge: taal van het bord");
  net.cfg.rm.g["Française"] = "hs"; eq(N.brand(l, st[1].id, false), null, "gewest rijdt zelf (HS): geen merk");
  delete st[0].gw; eq(N.brand(l, st[0].id, false), null, "station zonder gewest: HS");
  net.cfg.rm.n = ""; eq(N.brand(l, st[2].id, false), null, "geen merknaam: HS");
});
test("avond en einde dienst: avondinterval en eigen laatste trein per richting; leeg = zoals altijd", () => {
  eq(N.ttSlots({ f: 15, a: "06:00", z: "08:00" }).t.length, 9, "zonder avond: elke 15 min");
  const S = N.ttSlots({ f: 15, a: "18:00", z: "00:30", at: "20:00", af: 30, zh: "00:30", zt: "23:30" });
  eq(S.t.slice(0, 9).map((m) => m - 18 * 60), [0, 15, 30, 45, 60, 75, 90, 105, 120], "tot 20:00 elke 15 min");
  eq(S.t.slice(8, 11).map((m) => m - 20 * 60), [0, 30, 60], "vanaf 20:00 elke 30 min");
  eq([S.zh, S.zt], [24 * 60 + 30, 23 * 60 + 30], "laatste treinen per richting (na middernacht = volgende dag)");
  setup({ extra: (n) => { const l = n.ln.find((x) => x.id === "SPR"); l.tt.wk = Object.assign({}, l.tt.wk, { f: 15, a: "18:00", z: "00:30", at: "20:00", af: 30, zh: "00:30", zt: "23:30", both: true }); delete l.tt.wk.ra; } });
  const l = N.lines().find((x) => x.id === "SPR"), T = N.trips(l, new Date(NOW)), d0 = at(2026, 12, 9, 0, 0);
  const H = T.filter((t) => t.dir === 1).map((t) => t.t0), R = T.filter((t) => t.dir === -1).map((t) => t.t0);
  ok(Math.max.apply(0, H) === 24 * 60 + 30, "heen tot 00:30");
  ok(Math.max.apply(0, R) <= 23 * 60 + 30 && Math.max.apply(0, R) >= 23 * 60, "terug stopt om 23:30");
  ok(H.length > R.length, "na 23:30 alleen nog heen");
  const nrs = T.map((t) => t.nr); eq(new Set(nrs).size, nrs.length, "treinnummers uniek");
});

test("materieel: ICNG 5/8 en gekoppelde soorten (laagste snelheid, alleen waar beide mogen)", () => {
  setup();
  eq([N.TYPES.icng.n, N.TYPES.icng.rt, N.TYPES.icng8.n, N.TYPES.icng8.rt, N.TYPES.tgvd.rt, N.TYPES.tgvr.rt], ["ICNG 5", 5, "ICNG 8", 8, 8, 8]);
  const c = N.tyOf({ mt: "icng8", mt2: "icng" }); eq([c.n, c.v], ["ICNG 8 + ICNG 5", 200]);
  const d = N.tyOf({ mt: "tgvd", mt2: "slt" }); eq([d.v, d.nohsl, d.p], [160, 1, ["htc"]], "TGV + sprinter: 160, niet op HSL, alleen HTC");
  eq(N.tyOf({ mt: "icng" }), N.TYPES.icng);
});

test("afkoppelen/koppelen: tak vanaf het splitsstation, samen rijden op het gemeenschappelijke deel", () => {
  setup({ extra: (n) => { const l = n.ln.find((x) => x.id === "SPR"); l.mt = "icng8"; l.mt2 = "icng"; l.vl = { at: "C", stops: [{ s: "E", tr: "9" }], kt: 4 }; } });
  const W = N.lines().find((x) => x.wing); ok(W && W.id === "SPR~v" && W.of.id === "SPR", "tak-lijn bestaat");
  eq(W.stops.map((x) => x.s), ["A", "B", "C", "E"]);
  const day = new Date(NOW), M = N.trips(W.of, day), V = N.trips(W, day);
  const m1 = M.find((t) => t.dir === 1), v1 = V.find((t) => t.dir === 1 && t.wingOf === m1.nr);
  ok(v1, "heen: tak-rit bij elke hoofdrit");
  eq(v1.stops.map((x) => x.s), ["A", "B", "C", "E"]);
  eq([v1.stops[0].dep, v1.stops[1].dep], [m1.stops[0].dep, m1.stops[1].dep], "zelfde tijden tot C");
  ok(m1.stops[2].dep - m1.stops[2].arr >= 4, "splitsen kost 4 min in C");
  eq(v1.stops[2].dep, m1.stops[2].dep + 1, "tak vertrekt 1 min na het hoofddeel");
  eq(v1.nr, m1.nr, "tak rijdt onder het nummer van de hoofdtrein");
  eq(v1.stops.map((x, j) => N.intNr(v1, j)), [m1.nr, m1.nr, m1.nr + "B", m1.nr + "B"], "intern: gekoppeld het hoofdnummer, los met een B");
  eq(m1.stops.map((x, j) => N.intNr(m1, j)), m1.stops.map(() => m1.nr), "hoofdtrein houdt overal zijn nummer");
  eq(N.wingParts(m1).map((p) => [p.tr.nr, p.at, p.tr.stops[p.tr.stops.length - 1].s]), [[m1.nr, "C", "E"]], "delen van de hoofdtrein");
  const m2 = M.find((t) => t.dir === -1), v2 = V.find((t) => t.dir === -1 && t.wingOf === m2.nr);
  eq(v2.stops.map((x) => x.s), ["E", "C", "B", "A"], "terug: van E naar C, daar koppelen");
  eq([v2.nr].concat(v2.stops.map((x, j) => N.intNr(v2, j))), [m2.nr, m2.nr + "B", m2.nr, m2.nr, m2.nr], "terug: vanaf het koppelen weer het hoofdnummer"); eq(N.wingParts(m2).length, 1, "terug: één deel erbij");
  const jc = m2.stops.findIndex((x) => x.s === "C");
  ok(v2.stops[1].arr < m2.stops[jc].arr && v2.stops[1].dep === m2.stops[jc].dep, "komt eerder aan in C, vertrekt samen");
  const pl = N.plan("B", "E", new Date(NOW), { max: 4 }); ok(pl.some((j) => j.legs.length === 1 && j.legs[0].line.wing), "reisplanner: B naar E zonder overstap met de tak");
});

test("meer takken: tweede tak op hetzelfde splitsstation, zelfde nummer, een minuut later", () => {
  setup({ extra: (n) => { n.st.push({ id: "F", n: "F", x: 80, y: -40 }); n.sp.push({ id: "6", a: "C", b: "F", t: "gew", v: 160 });
    const l = n.ln.find((x) => x.id === "SPR"); l.mt = "icng8"; l.mt2 = "icng"; l.vl = { at: "C", stops: [{ s: "E" }] }; l.vlx = [{ at: "C", stops: [{ s: "F" }], mt: "slt" }]; } });
  const W1 = N.line("SPR~v"), W2 = N.line("SPR~v2"); ok(W1 && W2, "twee tak-lijnen");
  eq(W2.stops.map((x) => x.s), ["A", "B", "C", "F"]); eq(W2.mt, "slt", "eigen materieel");
  const day = new Date(NOW), m1 = N.trips(W2.of, day).find((t) => t.dir === 1), v1 = N.trips(W1, day).find((t) => t.dir === 1 && t.wingOf === m1.nr), v2 = N.trips(W2, day).find((t) => t.dir === 1 && t.wingOf === m1.nr);
  eq([v2.nr, v2.nri, v1.nri], [m1.nr, m1.nr + "C", m1.nr + "B"], "tweede tak: zelfde nummer, intern C");
  eq([v1.stops[2].dep - m1.stops[2].dep, v2.stops[2].dep - m1.stops[2].dep], [1, 2], "vertrekken na elkaar in C");
  const m2 = N.trips(W2.of, day).find((t) => t.dir === -1), w2 = N.trips(W2, day).find((t) => t.dir === -1 && t.wingOf === m2.nr);
  eq(w2.stops.map((x) => x.s), ["F", "C", "B", "A"], "terug: koppelen in C");
});

test("Nimbus TGV: 450 km/u alleen waar de HSL het toelaat", () => {
  setup();
  const net = makeNet(); const l = net.ln.find(x => x.stops.length > 1);
  net.sp.forEach(g => { g.t = "hsl"; delete g.v; }); N.use(net);
  const tt = m => { l.mt = m; l.stops.forEach(x => { delete x.rt; }); N.use(net); let s = 0; for (let i = 1; i < l.stops.length; i++) s += N.legMin(l, i); return s; };
  eq(tt("nimbus"), tt("tgvd"), "op HSL van 300 km/u even snel als een TGV");
  net.sp.forEach(g => { g.v = 450; });
  ok(tt("nimbus") < tt("tgvd") * 0.8, "op HSL van 450 km/u duidelijk sneller");
  eq(N.TYPES.nimbus.v, 450);
});

test("dienstregeling: SPR rijdt elk half uur, IC elk half uur", () => {
  setup();
  const d = deps("A", 6);
  eq(d.map((x) => hm(x.t)), ["10:00", "10:00", "10:00", "10:30", "10:30", "11:00"], "vertrektijden in A");
  eq(N.trips(N.line("SPR"), new Date(NOW)).length, 96, "aantal SPR-ritten op een dag (48 × 2 richtingen)");
});

test("vertrekken: tijden liggen op het station in de goede volgorde", () => {
  setup();
  const d = deps("C", 10);
  for (let i = 1; i < d.length; i++) ok(d[i].t >= d[i - 1].t, "gesorteerd");
  ok(d.every((x) => x.t >= NOW - 3e4), "geen vertrekken uit het verleden");
});

/* ---------- HSL-regels ---------- */
test("HSL: sprinter (SLT) rijdt om de HSL heen, IC (ICNG) neemt de HSL", () => {
  setup();
  eq(N.routeFor(N.line("SPR"), "A", "D").path, ["A", "B", "C", "D"], "SLT");
  eq(N.routeFor(N.line("IC"), "A", "D").path, ["A", "D"], "ICNG");
});

test("HSL: onvermijdbare HSL geeft pendel na de HSL", () => {
  setup({ extra: (n) => { n.ln.push({ id: "PX", cat: "SPR", nr: "9", mt: "slt", stops: [{ s: "D" }, { s: "A" }, { s: "B" }], tt: { wk: { a: "06:00", z: "08:00", f: 60 } } }); n.sp = n.sp.filter((s) => s.id !== "3"); } });
  eq(N.hslParts(N.line("PX")), [[1, 2]], "alleen A–B rijdt (pendel), D–A niet");
});

/* ---------- storingen ---------- */
test("storing traject B–C: SPR en ST vallen uit op dat stuk, IC niet, er rijden bussen", () => {
  setup({ dis: { type: "storing", dis: [{ a: "B", b: "C" }] } });
  const d = deps("A", 12);
  ok(count(d, (x) => x.line.id === "SPR" && x.cut) > 0, "SPR ingekort");
  ok(count(d, (x) => x.line.id === "IC" && (x.x || x.cut)) === 0, "IC niet geraakt");
  ok(N.busTrips(new Date(NOW)).length > 0, "bussen");
});

test("storing met alleen een treinserie (geen traject) raakt die hele lijn", () => {
  setup({ dis: { type: "storing", ln: ["ST"] } });
  const d = deps("A", 20);
  ok(count(d, (x) => x.line.id === "ST" && x.x) > 0, "ST valt uit");
  ok(count(d, (x) => x.line.id !== "ST" && (x.x || x.cut)) === 0, "andere lijnen niet");
});

test("storing op één station met treinserie: alleen die serie", () => {
  setup({ dis: { type: "storing", at: "C", ln: ["ST"] } });
  const d = deps("A", 20);
  ok(count(d, (x) => x.line.id === "ST" && (x.x || x.cut)) > 0, "ST geraakt");
  ok(count(d, (x) => x.line.id === "SPR" && (x.x || x.cut || x.om)) === 0, "SPR niet");
});

test("storing op meerdere stations (ats): elk station telt mee, at blijft het eerste", () => {
  setup({ dis: { type: "storing", at: "C", ats: ["C", "E"] } });
  const net = N.get(); ok(N.ats(N.dis()).join() === "C,E", "ats: " + N.ats(N.dis()).join());
  const r2 = N.disPreview({ type: "storing", at: "C", ats: ["C", "E"], dis: [], ln: [] }).ritten;
  const rc = N.disPreview({ type: "storing", at: "C", dis: [], ln: [] }).ritten;
  const re = N.disPreview({ type: "storing", at: "E", ats: ["E"], dis: [], ln: [] }).ritten;
  ok(r2 >= rc && r2 >= re && r2 > 0, "samen minstens zoveel ritten als elk apart (C " + rc + ", E " + re + ", samen " + r2 + ")");
  ok(r2 > rc || re === 0, "E voegt ritten toe (C " + rc + ", samen " + r2 + ")");
});

test("storing op beginstation: uitgevallen rit blijft zichtbaar als 'rijdt niet'", () => {
  setup({ dis: { type: "storing", at: "A" } });
  const d = deps("A", 6);
  ok(d.some((x) => !x.bus && x.x), "uitgevallen ritten staan op het bord");
});

test("station: treinuitval, doorrijden zonder stop en vertraging", () => {
  setup({ dis: { type: "storing", at: "C", mode: "ux" } });
  ok(deps("A", 12).some((x) => x.line.id === "SPR" && x.cut && x.dest === "B"), "treinuitval: SPR keert in B (halte vóór C)");
  ok(deps("B", 12).some((x) => x.line.id === "SPR" && x.x), "stuk B–C–D valt uit");
  setup({ dis: { type: "storing", at: "C", mode: "ds" } });
  const ds = deps("A", 12).filter((x) => x.line.id === "SPR" && !x.bus && x.dest === "D");
  ok(ds.length && ds.every((x) => x.trip.stops.every((s) => s.s !== "C")), "SPR stopt niet in C");
  setup({ dis: { type: "storing", at: "C", mode: "vt", dl: 10 } });
  ok(deps("C", 12).some((x) => x.dl === 10), "10 min vertraging vanaf C");
});

test("stationssluiting: treinen rijden door, pendelbus per trein naar het dichtstbijzijnde open station", () => {
  setup({ dis: { type: "stationssluiting", at: "C", ats: ["C"], mode: "ds" } });
  const sp = deps("A", 12).filter((x) => x.line.id === "SPR" && !x.bus && x.dest === "D");
  ok(sp.length && sp.every((x) => x.trip.stops.every((s) => s.s !== "C")), "SPR stopt niet in C");
  ok(sp.every((x) => !x.x), "geen uitval");
  eq(N.pbFor(N.dis(), "C"), "B", "dichtstbijzijnde open station (B, D en E even ver: de eerste)");
  const day = new Date(NOW), B = N.busTrips(day).filter((b) => b.pbus);
  ok(B.length > 0, "pendelbussen");
  ok(B.every((b) => b.stops.length === 2 && b.stops.map((x) => x.s).sort().join() === "B,C"), "pendelbus alleen tussen C en B");
  /* net zo vaak als de treinen: één bus per trein die in C zou stoppen (SPR beide richtingen elk half uur + ST elk uur beide richtingen) */
  const t0 = NOW, t1 = NOW + 2 * 36e5, inW = (b) => { const t = N.ms(b, b.stops[0].dep); return t >= t0 && t < t1; };
  const nb = B.filter(inW).length; ok(nb >= 10 && nb <= 14, "ongeveer 12 bussen in 2 uur, kreeg " + nb);
  /* trein komt eerst langs B (A→D): bus B→C vertrekt 3 min na aankomst van de trein in B */
  const tr = N.trips(N.line("SPR"), day).find((x) => x.dir === 1 && x.pb);
  const bus = B.find((b) => b.of === tr); const ib = tr.pb.S.find((x) => x.s === "B");
  eq([bus.stops[0].s, bus.stops[0].dep], ["B", ib.arr + 3], "bus B→C sluit aan op de trein");
  const cl = N.closed("C", NOW); ok(cl && cl.pb === "B", "closed() geeft het pendelstation");
  eq(N.closed("B", NOW), null, "B is open");
  setup({ dis: { type: "stationssluiting", at: "C", ats: ["C"], mode: "ds", pb: { C: "E" } } });
  ok(N.busTrips(new Date(NOW)).filter((b) => b.pbus).every((b) => b.stops.some((x) => x.s === "E")), "gekozen pendelstation E");
  setup({ dis: { type: "stationssluiting", at: "C", ats: ["C"], mode: "ds", nopb: 1 } });
  eq(N.busTrips(new Date(NOW)).filter((b) => b.pbus).length, 0, "zonder pendelbus");
  setup({ dis: { type: "stationssluiting", at: "C", ats: ["C"], mode: "ds", from: NOW + 36e5, until: NOW + 3 * 36e5 } });
  ok(deps("A", 2).some((x) => x.line.id === "SPR" && x.trip.stops.some((s) => s.s === "C")), "vooruit gepland: nu stopt SPR nog in C");
  eq(N.closed("C", NOW), null, "nog niet dicht");
  ok(N.closed("C", NOW + 2 * 36e5), "over 2 uur dicht");
  setup({ dis: { type: "stationssluiting", at: "A", ats: ["A"], mode: "ds" } });
  ok(deps("B", 12).some((x) => x.line.id === "SPR" && !x.bus && x.trip.stops[0].s === "B"), "eindstation dicht: rit begint een halte later");
});

test("staking: lijn valt uit, geen bussen", () => {
  setup({ dis: { type: "staking", ln: ["IC"] } });
  ok(deps("A", 12).some((x) => x.line.id === "IC" && x.x), "IC valt uit");
  eq(N.busTrips(new Date(NOW)).length, 0, "geen bussen bij een staking");
});

test("voorbeeld in het storingsvenster telt ritten en verandert de echte status niet", () => {
  setup();
  const r = N.disPreview({ type: "storing", dis: [{ a: "B", b: "C" }] });
  ok(r.ritten > 0 && r.bus > 0, "ritten en bussen geteld");
  eq(N.dis(), null, "status na het voorbeeld");
});


test("vervangende bus alleen waar het moet: treinserie valt uit, andere trein rijdt hetzelfde stuk", () => {
  setup({ dis: { type: "storing", ln: ["ST"] } }); /* ST A–C–E valt uit; SPR rijdt A–B–C, alleen C–E heeft geen trein */
  const hr = (b) => new Date(N.ms(b, b.stops[0].dep)).getHours(), B = N.busTrips(new Date(NOW)).filter((b) => b.of && b.of.line.id === "ST" && hr(b) >= 8 && hr(b) < 20); /* overdag rijdt de SPR elk half uur */
  ok(B.length > 0, "er rijden bussen voor de ST");
  ok(B.every((b) => b.stops[0].s === "C" || b.stops[0].s === "E"), "bus alleen C ↔ E, niet A–C (daar rijdt de SPR): " + B.slice(0, 3).map((b) => b.stops.map((x) => x.s).join(">")).join(", "));
});

test("station dicht met treinuitval: trein keert op de halte ervoor, bus alleen het stuk eromheen", () => {
  setup({ dis: { type: "werkzaamheden", at: "C", mode: "ux" } });
  const B = N.busTrips(new Date(NOW)).filter((b) => b.of && b.of.line.id === "SPR");
  ok(B.length > 0, "bus voor de SPR");
  ok(B.every((b) => b.stops.length <= 3 && b.stops.some((x) => x.s === "C")), "bus rijdt alleen B–C–D: " + B.slice(0, 2).map((b) => b.stops.map((x) => x.s).join(">")).join(", "));
});

test("spoorstuk dicht waar de trein doorrijdt: keren op het station ernaast, bus alleen het dichte stuk", () => {
  setup({ dis: { type: "storing", dis: [{ a: "B", b: "C" }] } });
  const st = N.trips(N.line("ST"), new Date(NOW)).filter((t) => t.cut);
  ok(st.length && st.every((t) => t.stops[t.stops.length - 1].s === (t.stops[0].s === "A" ? "B" : "C")), "ST (rijdt normaal door B) keert nu in B: " + st.slice(0, 3).map((t) => t.stops.map((x) => x.s).join(">")).join(", "));
  const B = N.busTrips(new Date(NOW)).filter((b) => b.of && b.of.line.id === "ST");
  ok(B.every((b) => b.stops.length === 2), "bus alleen B ↔ C");
});

/* ---------- nacht ---------- */
test("nachtonderbreking: netNight volgt de lijntijden", () => {
  setup({ now: at(2026, 12, 9, 22, 0), extra: (n) => n.ln.forEach((l) => { l.tt.wk.a = "06:00"; l.tt.wk.z = "23:00"; l.tt.we = null; }) });
  const g = N.netNight(NOW);
  ok(g && g.from > NOW && hm(g.to) === "06:00", "van na de laatste rit tot 06:00, kreeg " + (g && hm(g.from) + "–" + hm(g.to)));
});

test("borden: buiten de dienstvensters geen tijden (nightTrim)", () => {
  setup({ now: at(2026, 12, 10, 2, 0), extra: (n) => n.ln.forEach((l) => { l.tt.wk.a = "06:00"; l.tt.wk.z = "23:00"; l.tt.we = null; }) });
  const r = N.nightTrim(deps("A", 20), NOW, "A");
  ok(r.night && r.list.length === 0, "nacht, geen tijden");
});

/* ---------- nachtonderbreking uit HS Net (NET.nb) ---------- */
const NBO = { id: "o", n: "Oud en nieuw", on: 1, rp: "", k: "o", r: "nj", d: "2026-12-31", d2: "2027-01-01", h0: "20:00", h1: "06:00", ln: [] };
const nbBord = (y, mo, d, h, m, st) => { NOW = at(y, mo, d, h, m); return N.nightTrim(N.departures(st || "A", new Date(NOW), 40, { pass: 1 }), NOW, st || "A"); };
test("nachtonderbreking één keer: geen treinen, bord zegt nachtonderbreking en niet 'rijdt niet'", () => {
  setup({ extra: (n) => { n.nb = [NBO]; } });
  const v = nbBord(2026, 12, 31, 19, 20), T = at(2026, 12, 31, 20, 0), Z = at(2027, 1, 1, 6, 0);
  ok(!v.night && v.list.length && v.list.every((x) => x.t < T && !x.x), "19:20: alleen treinen vóór 20:00, geen uitval op het bord");
  for (const [d, h] of [[31, 20], [31, 23], [32, 2], [32, 5]]) for (const s of ["A", "B", "C", "E"]) { const r = nbBord(2026, 12, d, h, 5, s); ok(r.night && !r.list.length && r.nb && r.nb.from === T && r.nb.to === Z && r.nb.n === "Oud en nieuw", s + " " + h + ":05 nachtonderbreking"); }
  const n = nbBord(2027, 1, 1, 5, 35); ok(!n.night && n.list.length && n.list.every((x) => x.t >= Z), "half uur voor het einde staan de eerste treinen er");
  NOW = at(2026, 12, 31, 21, 0); ok(N.nbNow().to === Z, "nbNow"); const w = N.nbNow(); eq([N.nbHd(w, "nl"), N.nbNm(w, "nl"), N.nbTx(w, "nl"), N.nbTx(w, "fr"), N.nbTx(w, "de")], ["Geen treinverkeer", "Treindienst onderbroken", "Vanwege de jaarwisseling. De eerste treinen rijden weer vanaf 06:00.", "En raison du Nouvel An. Les premiers trains circulent à partir de 6h00.", "Wegen des Jahreswechsels. Die ersten Züge fahren wieder ab 06:00 Uhr."], "tekst");
  eq([N.nbHd({}, "nl"), N.nbTx({ to: at(2027, 1, 1, 5, 0) }, "nl")], ["Nachtonderbreking", "Er rijden geen treinen tot 05:00."], "gewone nacht");
  eq([N.nbWhy({ k: "o", r: "eig", rt: "vanwege een concert." }, "nl"), N.nbWhy({ k: "o", r: "eig", rt: "vanwege een concert." }, "fr")], ["Vanwege een concert", ""], "eigen reden, geen Nederlands op een Frans bord");
  ok(N.plan("A", "E", new Date(NOW), {}).every((j) => j.legs.every((l) => l.dep >= Z)), "reisplanner: pas weer na 06:00");
  NOW = at(2027, 1, 1, 7, 0); ok(!N.nbNow(), "voorbij");
});
test("nachtonderbreking: trein onderweg stopt op de eerstvolgende halte, geen vervangende bus", () => {
  setup({ extra: (n) => { n.nb = [NBO]; } });
  const T = at(2026, 12, 31, 20, 0), Z = at(2027, 1, 1, 6, 0);
  [31, 32].forEach((d) => { const D = new Date(at(2026, 12, d)); N.lines(D).forEach((l) => N.trips(l, D).forEach((tr) => { if (tr.cx) return; tr.stops.slice(0, -1).forEach((x) => { const t = N.ms(tr, x.dep); ok(t < T || t >= Z, l.id + " vertrekt om " + hm(t)); }); })); ok(!N.busTrips(D).length, "geen bussen"); });
});
test("nachtonderbreking elke week, per lijn, uitgezet en samen met een bijzondere dag", () => {
  const W = { id: "w", on: 1, rp: "w", wd: [1, 2, 3, 4, 5, 6, 0], h0: "01:00", h1: "05:00", ln: [] };
  setup({ extra: (n) => { n.nb = [W]; } }); ok(nbBord(2026, 12, 10, 2, 0).nb && nbBord(2027, 3, 3, 4, 0).nb && !nbBord(2027, 3, 3, 12, 0).night, "elke nacht");
  setup({ extra: (n) => { n.nb = [Object.assign({}, W, { wd: [6], h0: "23:00", h1: "04:00" })]; } }); ok(nbBord(2026, 12, 13, 3, 0).nb && !nbBord(2026, 12, 14, 3, 0).night, "zaterdagnacht loopt door in zondag, maandag niet");
  setup({ extra: (n) => { n.nb = [Object.assign({}, W, { on: 0 })]; } }); ok(!nbBord(2026, 12, 10, 2, 0).night, "uitgezet");
  setup({ extra: (n) => { n.nb = [Object.assign({}, W, { ln: ["IC"] })]; } }); const r = nbBord(2026, 12, 10, 2, 0); ok(!r.night && r.list.length && !r.list.some((x) => x.line.id === "IC" && x.t < at(2026, 12, 10, 5, 0)), "alleen de IC weg, zonder 'rijdt niet'"); ok(!N.nbNow(), "geldt niet voor het hele net");
  setup({ extra: (n) => { n.cal = [{ d: "2026-12-31", d2: "2027-01-01", t: "x", h0: "20:00", h1: "06:00", n: "Jaarswisseling", ln: [] }]; } }); ok(nbBord(2026, 12, 31, 22, 0, "E").nb.r === "nj", "bijzondere dag 'geen treinen' met tijdvak telt mee");
  setup({ dis: { type: "nacht", from: at(2026, 12, 10, 0, 0), until: at(2026, 12, 10, 5, 0) } }); ok(nbBord(2026, 12, 10, 2, 0).nb.to === at(2026, 12, 10, 5, 0), "live status nacht: ook geen 'rijdt niet'");
});

/* ---------- planning ---------- */
test("geplande werkzaamheden gelden alleen in hun venster", () => {
  const from = at(2026, 12, 10, 8, 0), until = at(2026, 12, 10, 18, 0);
  setup({ extra: (n) => { n.plan = [{ id: "p1", type: "werkzaamheden", from, until, w: "tr", dis: [{ a: "B", b: "C" }], ln: [] }]; } });
  ok(!deps("B", 12).some((x) => x.x), "vandaag niets");
  ok(N.departures("B", new Date(at(2026, 12, 10, 10, 0)), 12).some((x) => x.x), "morgen 10:00 uitval");
  ok(!N.departures("B", new Date(at(2026, 12, 10, 19, 0)), 12).some((x) => x.x), "morgen 19:00 weer normaal");
  eq(N.planNext(NOW, 2).length, 1, "aankondiging");
});

test("bijzondere dagen: weekenddienst, extra treinen en geen treinen", () => {
  setup({ extra: (n) => {
    n.ln[0].tt.we = { a: "08:00", z: "20:00", f: 60, nr: "4000" };
    n.cal = [{ d: "2026-12-25", t: "we" }, { d: "2026-12-31", t: "wk", x2: 1, ln: ["SPR"] }, { d: "2026-12-26", t: "x" }];
  } });
  const c = (id, d) => N.trips(N.line(id), new Date(d)).length;
  eq(c("SPR", at(2026, 12, 24)), 96, "gewone donderdag");
  eq(c("SPR", at(2026, 12, 25)), 26, "Kerstmis met weekenddienst");
  eq(c("SPR", at(2026, 12, 31)), 190, "oudjaar met dubbele frequentie");
  eq(c("IC", at(2026, 12, 31)), 96, "IC niet verdubbeld");
  eq(c("SPR", at(2026, 12, 26)) + c("IC", at(2026, 12, 26)), 0, "geen treinen");
});

test("bijzondere dag met tijdvak: alleen binnen het tijdvak de bijzondere dienst", () => {
  setup({ extra: (n) => {
    n.cal = [{ d: "2026-12-26", t: "x", h0: "10:00", h1: "18:00" }, { d: "2026-12-31", t: "wk", x2: 1, ln: ["SPR"], h0: "20:00", h1: "02:00" }];
  } });
  const T = (id, d) => N.trips(N.line(id), new Date(d)), dep = (tr) => tr.stops[0].dep;
  const a = T("SPR", at(2026, 12, 26));
  ok(a.length > 0 && a.length < 96, "zaterdag 26: buiten 10–18 uur rijden er treinen, kreeg " + a.length);
  ok(!a.some((tr) => !tr.cx && dep(tr) >= 600 && dep(tr) < 1080), "geen ritten die tussen 10:00 en 18:00 vertrekken");
  ok(a.some((tr) => dep(tr) < 600) && a.some((tr) => dep(tr) >= 1080), "ritten voor 10:00 en na 18:00");
  const b = T("SPR", at(2026, 12, 31)), n = (lo, hi) => b.filter((tr) => dep(tr) >= lo && dep(tr) < hi).length;
  ok(n(1200, 1260) > n(600, 660), "oudjaar: na 20:00 meer treinen per uur dan overdag (" + n(1200, 1260) + " tegen " + n(600, 660) + ")");
});

test("bijzondere dagen over twee dagen: van zaterdag 20:00 tot zondag 06:00 geen treinen", () => {
  setup({ extra: (n) => { n.cal = [{ d: "2026-12-26", d2: "2026-12-27", t: "x", h0: "20:00", h1: "06:00" }]; } });
  const T = (d) => N.trips(N.line("SPR"), new Date(d)), dep = (tr) => tr.stops[0].dep;
  const za = T(at(2026, 12, 26)), zo = T(at(2026, 12, 27)), ma = T(at(2026, 12, 28));
  ok(za.some((tr) => dep(tr) < 1200) && !za.some((tr) => !tr.cx && dep(tr) >= 1200), "zaterdag: tot 20:00 treinen, daarna niet");
  ok(!zo.some((tr) => dep(tr) < 360) && zo.some((tr) => dep(tr) >= 360), "zondag: tot 06:00 geen treinen, daarna wel");
  eq(ma.length, T(at(2026, 12, 29)).length, "maandag gewoon");
});

/* ---------- extra ritten ---------- */
test("extra rit: tijden, doorrijden, reisplanner en storing", () => {
  setup({ extra: (n) => { n.sx = [{ id: "x1", cat: "IC", nr: "9901", mt: "icng", d0: "2026-12-09", t: "10:20", stops: [{ s: "A" }, { s: "B", p: 1 }, { s: "C" }, { s: "D" }] }]; } });
  const tm = N.sxTimes(N.get().sx[0]);
  eq(tm.map((x) => x.ps), [0, 1, 0, 0], "B is doorrijden");
  ok(tm[1].dep === tm[1].arr, "geen halteertijd bij doorrijden");
  ok(!deps("B", 30).some((x) => x.line.sx), "geen vertrek in B");
  ok(deps("B", 30, { pass: 1 }).some((x) => x.line.sx && x.pass), "wel als doorrijdend met pass");
  const J = N.plan("A", "B", new Date(NOW + 15 * 6e4), { max: 3 });
  ok(!J.some((j) => j.legs.some((g) => g.line.sx)), "niet uitstappen in B");
  N.setDis({ type: "storing", dis: [{ a: "C", b: "D" }], t: NOW - 6e4 });
  ok(deps("A", 20).some((x) => x.line.sx && x.cut), "extra rit ingekort door storing");
});

test("testrit (niet voor reizigers): alleen op het perronbord, niet in de reisplanner, geen bussen", () => {
  setup({ extra: (n) => { n.sx = [{ id: "x2", cat: "IC", nr: "9902", mt: "icng", d0: "2026-12-09", t: "10:20", np: 1, npr: "Proefrit", stops: [{ s: "A", tr: "3" }, { s: "B", p: 1 }, { s: "C" }, { s: "D" }] }]; } });
  ok(!deps("A", 30).some((x) => x.line.sx), "niet op het vertrekbord");
  const d = deps("A", 30, { pass: 1 }).filter((x) => x.line.sx)[0];
  ok(d && d.np === 1 && d.npr === "Proefrit" && d.tr === "3", "wel met pass, als niet-voor-reizigers met reden en spoor");
  ok(deps("B", 30, { pass: 1 }).some((x) => x.line.sx && x.pass && !x.np), "doorrijden blijft doorrijden");
  const J = N.plan("A", "D", new Date(NOW + 15 * 6e4), { max: 5 });
  ok(!J.some((j) => j.legs.some((g) => g.line.sx)), "niet in de reisplanner");
  N.setDis({ type: "storing", dis: [{ a: "C", b: "D" }], t: NOW - 6e4 });
  ok(!N.lines().filter((l) => l.sx).some((l) => N.trips(l, new Date(NOW)).some((t) => t.bus)), "geen vervangende bussen");
});

test("testrit onderweg geannuleerd: stopt op het volgende station (ook doorrijdstation), staat daar tot hij wordt weggehaald of 5 min", () => {
  const mk = (ab) => setup({ extra: (n) => { n.sx = [{ id: "x3", cat: "IC", nr: "9903", mt: "icng", d0: "2026-12-09", t: "10:00", np: 1, npr: "Proefrit", ab: ab, stops: [{ s: "A", tr: "1" }, { s: "B", p: 1, tr: "6" }, { s: "C", tr: "4" }, { s: "D", tr: "2" }] }]; } });
  mk(undefined); const tm = N.sxTimes(N.get().sx[0]), day = at(2026, 12, 9, 0, 0);
  const tA = day + tm[0].dep * 6e4, tB = day + tm[1].arr * 6e4, tC = day + tm[2].arr * 6e4;
  /* geannuleerd tussen A en B (B is volgens plan doorrijden): stopt nu in B */
  mk({ d: "2026-12-09", t: tA + 6e4 }); NOW = tA + 2 * 6e4;
  const A = N.sxAbort(N.get().sx[0]);
  eq([A.s, A.tr, A.arr], ["B", "6", tB], "volgende station, ook al rijdt hij daar volgens plan door");
  const T = N.trips(N.lines().find((x) => x.sx), new Date(NOW))[0];
  eq(T.stops.map((x) => [x.s, x.ps]), [["A", 0], ["B", 0]], "rit eindigt in B en stopt daar");
  NOW = tB - 2 * 6e4; eq(deps("B", 10, { pass: 1 }).filter((x) => x.line.sx).length, 1, "één regel in B (geen dubbele)");
  NOW = tB + 4 * 6e4;
  const d = deps("B", 10, { pass: 1 }).find((x) => x.line.sx);
  ok(d && d.np && d.ab && d.tr === "6" && d.stand === tB + 5 * 6e4, "staat op spoor 6 met Niet instappen, hoogstens 5 min");
  NOW = tB + 5 * 6e4 + 31e3; ok(!deps("B", 10, { pass: 1 }).some((x) => x.line.sx), "na 5 min vanzelf weg");
  ok(!deps("C", 30, { pass: 1 }).some((x) => x.line.sx), "niet meer in C");
  /* weggehaald */
  mk({ d: "2026-12-09", t: tA + 6e4, w: tB + 2 * 6e4 }); NOW = tB + 2 * 6e4 + 31e3;
  ok(!deps("B", 10, { pass: 1 }).some((x) => x.line.sx), "weggehaald: weg van het bord");
  /* geannuleerd terwijl hij in C staat: blijft in C */
  mk({ d: "2026-12-09", t: tC + 30e3 }); ok(N.sxAbort(N.get().sx[0]).s === "C", "staat al in C");
  /* geannuleerd voor vertrek: blijft in A staan */
  mk({ d: "2026-12-09", t: tA - 5 * 6e4 }); NOW = tA - 4 * 6e4;
  eq(N.trips(N.lines().find((x) => x.sx), new Date(NOW)).length, 0, "rijdt niet");
  ok(deps("A", 10, { pass: 1 }).some((x) => x.line.sx && x.ab && x.tr === "1"), "staat in A op spoor 1");
});

test("testrit op eindstation: 15 min voor aankomst tot 5 min erna (komt aan / rangeren)", () => {
  setup({ extra: (n) => { n.sx = [{ id: "x4", cat: "HS", nr: "90", mt: "nimbus", d0: "2026-12-09", t: "10:00", np: 1, npr: "Proef", stops: [{ s: "A", tr: "1" }, { s: "C", tr: "4" }, { s: "D", tr: "7" }] }]; } });
  const tm = N.sxTimes(N.get().sx[0]), tD = at(2026, 12, 9, 0, 0) + tm[2].arr * 6e4, f = (m) => { NOW = tD + m * 6e4; return deps("D", 10, { pass: 1 }).filter((x) => x.line.sx); };
  eq(f(-20).length, 0, "te vroeg");
  const a = f(-10)[0]; ok(a && a.end && a.np && a.tr === "7" && a.t === tD && a.stand === tD + 5 * 6e4, "komt aan op spoor 7");
  ok(f(4).length === 1, "staat er nog"); eq(f(6).length, 0, "na 5 min weg");
  NOW = tD - 10 * 6e4; ok(!deps("D", 10).some((x) => x.line.sx), "niet op het vertrekbord");
});

test("extra rit buiten de gewone dienst staat op het bord (geen 'einde dienstregeling')", () => {
  setup({ now: at(2026, 12, 10, 1, 0), extra: (n) => { n.sx = [{ id: "x5", cat: "HS", nr: "89", mt: "icng8", d0: "2026-12-10", t: "01:05", stops: [{ s: "A", tr: "3" }, { s: "D", tr: "1" }] }]; } });
  const r = N.nightTrim(N.departures("A", new Date(NOW), 40, { pass: 1 }), NOW, "A");
  ok(!r.night && r.list.some((x) => x.line.sx && x.tr === "3"), "extra rit 01:05 op spoor 3 zichtbaar om 01:00");
});

test("nachttrein staat een half uur van tevoren op het bord", () => {
  setup({ extra: (n) => { n.ln.forEach((l) => { ["wk", "we"].forEach((k) => { if (l.tt && l.tt[k]) Object.assign(l.tt[k], { a: "06:00", z: "21:00" }); }); }); const l = n.ln.find((x) => x.id === "SPR"); l.tt.wk = Object.assign({}, l.tt.wk, { a: "02:00", z: "02:00", f: 60 }); l.tt.we = l.tt.wk; delete l.tt.wk.ra; } });
  const d = at(2026, 12, 10, 0, 0), f = (h, m) => { const t = d + (h * 60 + m) * 6e4; return N.nightTrim(N.departures("A", new Date(t), 40, { pass: 1 }), t, "A"); };
  const sprAt = (r) => r.list.some((x) => x.line.id === "SPR" && x.t === d + 120 * 6e4);
  ok(!sprAt(f(1, 20)), "40 min ervoor nog niet");
  ok(sprAt(f(1, 35)), "25 min ervoor wel");
});

/* ---------- zomer- en wintertijd ---------- */
test("zomertijd (28 maart 2027): ritten na 03:00 staan op hun echte kloktijd", () => {
  setup({ now: at(2027, 3, 28, 0, 0), extra: (n) => { n.ln = [{ id: "NT", cat: "NT", nr: "9", mt: "icng", stops: [{ s: "A" }, { s: "D" }], tt: { wk: { a: "00:00", z: "06:00", f: 60, nr: "900", both: false }, we: { a: "00:00", z: "06:00", f: 60, nr: "900", both: false } } }]; } });
  const d = N.departures("A", new Date(at(2027, 3, 28, 0, 0)), 7);
  eq(d.map((x) => hm(x.t)), ["00:00", "01:00", "03:00", "03:00", "04:00", "05:00", "06:00"], "kloktijden (02:00 bestaat niet en wordt 03:00)");
});

test("wintertijd (31 oktober 2027): ritten na 03:00 staan op hun echte kloktijd", () => {
  setup({ now: at(2027, 10, 31, 0, 0), extra: (n) => { n.ln = [{ id: "NT", cat: "NT", nr: "9", mt: "icng", stops: [{ s: "A" }, { s: "D" }], tt: { wk: { a: "00:00", z: "06:00", f: 60, nr: "900", both: false }, we: { a: "00:00", z: "06:00", f: 60, nr: "900", both: false } } }]; } });
  const d = N.departures("A", new Date(at(2027, 10, 31, 0, 0)), 7);
  eq(d.map((x) => hm(x.t)), ["00:00", "01:00", "02:00", "03:00", "04:00", "05:00", "06:00"], "kloktijden");
});

test("zomertijd: een nachttrein over middernacht komt op de goede kloktijd aan", () => {
  setup({ now: at(2027, 3, 27, 23, 0), extra: (n) => { n.ln = [{ id: "NT", cat: "NT", nr: "9", mt: "icng", stops: [{ s: "A" }, { s: "D", rt: 300 }], tt: { wk: { a: "23:30", z: "23:30", f: 60, nr: "900", both: false }, we: { a: "23:30", z: "23:30", f: 60, nr: "900", both: false } } }]; } });
  const tr = N.trips(N.line("NT"), new Date(at(2027, 3, 27)))[0];
  eq(hm(N.ms(tr, tr.stops[1].arr)), "05:30", "23:30 + 5 uur rijden = 05:30 op de klok (de klok springt die nacht vooruit)");
});

test("wintertijd: geen dubbele ritten op de dag van 25 uur", () => {
  setup({ now: at(2027, 10, 31, 12, 0) });
  const d = deps("A", 30), k = d.map((x) => x.line.id + x.nr + x.t);
  eq(k.length, new Set(k).size, "elke rit één keer");
  eq(N.trips(N.line("SPR"), new Date(at(2027, 10, 31))).length, 96, "SPR-ritten op 31 oktober");
});

test("voorbeeld en planning tellen op de dag van de zomertijd geen dagen dubbel", () => {
  setup({ now: at(2027, 3, 28, 9, 0) });
  const r = N.disPreview({ type: "storing", dis: [{ a: "B", b: "C" }] });
  ok(r.ritten > 0 && r.ritten < 40, "redelijk aantal ritten in 3 uur, kreeg " + r.ritten);
});

/* ---------- HSL/LGV ---------- */
test("HSL-groepen: automatisch genummerd, eigen nummer gaat voor", () => {
  setup();
  eq(N.hslGroups().map((g) => [g.n, g.segs]), [["1", ["4"]]], "één HSL (A–D) wordt HSL 1");
  setup({ extra: (n) => { n.sp.find((s) => s.id === "4").hn = "7"; } });
  eq(N.hslGroups().map((g) => g.n), ["7"], "eigen nummer");
});

test("HSL-namen: twee HS-stations, zelf gekozen stations, eigen naam, spoorpunt telt als het dichtste station, dubbel krijgt het nummer", () => {
  setup(); eq([N.hslName("1", false), N.hslName("1", true).slice(0, 4), N.hslNames()["1"].own], ["HSL " + N.name(N.st(N.hslNames()["1"].a)) + " – " + N.name(N.st(N.hslNames()["1"].b)), "LGV ", 0], "automatisch");
  eq([N.hslNames()["1"].a, N.hslNames()["1"].b].sort(), ["A", "D"], "uiterste stations A en D"); eq(N.hslName("9", false), "HSL 9", "onbekend nummer: nummer");
  setup({ extra: (n) => { n.cfg.hsl = { 1: { a: "B", b: "C" } }; } }); eq([N.hslNames()["1"].a, N.hslNames()["1"].b, N.hslNames()["1"].own], ["B", "C", 1], "zelf gekozen stations");
  setup({ extra: (n) => { n.cfg.hsl = { 1: { nl: "Kustlijn" } }; } }); eq([N.hslName("1", false), N.hslName("1", true)], ["HSL Kustlijn", "LGV Kustlijn"], "eigen naam");
  setup({ extra: (n) => { const A = n.st.find((s) => s.id === "A"), g = n.sp.find((s) => s.id === "4"); n.wp = [{ id: "w1", x: A.x + 1, y: A.y }]; if (g.a === "A") g.a = "w1"; else g.b = "w1"; n.sp.push({ id: "wx", a: "A", b: "w1", t: "n", v: 160 }); } });
  eq([N.hslNames()["1"].a, N.hslNames()["1"].b].sort(), ["A", "D"], "begint op een spoorpunt bij A");
  setup({ extra: (n) => { n.sp.find((s) => s.id === "4").hn = "1"; n.sp.push({ id: "dub", a: "A", b: "D", t: "hsl", hn: "2" }); } }); ok(/^HSL 1 .+ – /.test(N.hslName("1", false)) && /^HSL 2 .+ – /.test(N.hslName("2", false)), "zelfde naam twee keer: nummer ervoor");
});

test("HSL afsluiten: alleen de HSL dicht, IC rijdt om over het gewone spoor, sprinter merkt niets", () => {
  setup({ dis: { type: "werkzaamheden", hsl: ["1"] } });
  const d = deps("A", 12), ic = d.filter((x) => x.line.id === "IC" && !x.bus);
  ok(ic.length && ic.every((x) => x.om && x.om.seg && !x.x), "IC rijdt om, kreeg " + ic.map((x) => N.fxText(x, false) || "normaal").join(" / "));
  eq(ic[0].om.via, ["A", "B", "C", "D"], "omweg via het gewone spoor");
  ok(!d.some((x) => x.line.id === "SPR" && (x.x || x.cut || x.om || x.dl)), "SPR niet geraakt");
  ok(/op HSL [^ ]+ – [^ ]+/.test(N.whyText(ic[0].why, false)), "oorzaak noemt de HSL met zijn stations: " + N.whyText(ic[0].why, false));
});

test("HSL afsluiten tijdens een staking-achtige situatie zonder omweg: inkorten met bus", () => {
  setup({ dis: { type: "werkzaamheden", hsl: ["1"] }, extra: (n) => { n.sp = n.sp.filter((s) => s.id !== "2"); n.ln = n.ln.filter((l) => l.id === "IC"); } }); /* gewoon spoor B–C weg: geen omweg, en geen andere trein */
  ok(deps("A", 12).some((x) => x.line.id === "IC" && x.x), "IC valt uit");
  ok(N.busTrips(new Date(NOW)).some((b) => b.of && b.of.line.id === "IC"), "bus voor de IC");
});

/* ---------- real-time ---------- */
test("real-time: het bord schuift mee met de klok (ook na het bewaren van ritten)", () => {
  setup();
  const a = deps("A", 3).map((x) => hm(x.t));
  NOW += 31 * 6e4; // half uur later, zelfde opgeslagen ritten
  const b = deps("A", 3).map((x) => hm(x.t));
  eq(a[0], "10:00", "om 10:00");
  ok(b.every((t) => t >= "10:31"), "alleen toekomstige vertrekken, kreeg " + b.join(","));
});

test("real-time: een nieuwe of beëindigde storing staat meteen op het bord (zonder het net opnieuw te laden)", () => {
  setup();
  deps("A", 12); N.plan("A", "C", new Date(NOW), { max: 1 }); // caches vullen
  N.setDis({ type: "storing", dis: [{ a: "B", b: "C" }], t: NOW - 6e4 });
  ok(deps("A", 12).some((x) => x.line.id === "SPR" && x.cut), "storing direct zichtbaar");
  ok(N.plan("A", "C", new Date(NOW + 6e4), { max: 2 }).some((j) => j.legs.some((g) => g.line.bus || g.line.id === "ST" || g.line.id === "IC")), "planner rekent met de storing");
  N.setDis({ type: "operationeel" });
  ok(!deps("A", 12).some((x) => x.cut || x.x), "na opgelost direct weer normaal");
});

test("real-time: een storing met eindtijd verdwijnt vanzelf als de tijd verstrijkt", () => {
  setup({ dis: { type: "storing", dis: [{ a: "B", b: "C" }], until: at(2026, 12, 9, 10, 30) } });
  ok(deps("A", 12).some((x) => x.cut), "voor 10:30 storing");
  NOW = at(2026, 12, 9, 10, 31);
  ok(!deps("A", 12).some((x) => x.cut || x.x), "na 10:30 vanzelf normaal");
});

test("real-time: geplande werkzaamheden gaan vanzelf in en uit terwijl de pagina openstaat", () => {
  const from = at(2026, 12, 9, 10, 15), until = at(2026, 12, 9, 10, 45);
  setup({ extra: (n) => { n.plan = [{ id: "p1", type: "werkzaamheden", from, until, w: "tr", dis: [{ a: "B", b: "C" }], ln: [] }]; } });
  eq(N.dis(), null, "10:00 nog niets actief");
  NOW = at(2026, 12, 9, 10, 20); ok(N.dis() && N.dis().plan, "10:20 werkzaamheden actief");
  NOW = at(2026, 12, 9, 10, 50); eq(N.dis(), null, "10:50 weer normaal");
});

test("storing op één station: een trein die al onderweg is, rijdt ook niet meer door dat station", () => {
  /* storing in C ingesteld om 10:05; de SPR die om 10:00 uit A vertrok komt pas daarna in C */
  setup({ now: at(2026, 12, 9, 10, 5), dis: { type: "werkzaamheden", at: "C" } });
  N.setDis({ type: "werkzaamheden", at: "C", t: NOW });
  const inC = N.departures("C", new Date(NOW), 20, {}).filter((x) => !x.bus && x.line.id === "SPR");
  ok(inC.every((x) => x.x), "geen gewone SPR-vertrekken meer in C, kreeg " + inC.map((x) => hm(x.t) + (x.x ? "✗" : "")).join(","));
});

test("materieel licht: zonder vloot geen nummers, met vloot elke rit een stel en kloppende omlopen", () => {
  const net = setup();
  const tr0 = N.trips(N.line("IC"), new Date(NOW)).filter((t) => !t.bus)[20];
  eq(N.stock(tr0), null, "zonder vloot");
  net.fl = []; for (let i = 1; i <= 30; i++) net.fl.push({ nr: String(4000 + i), mt: "icng" });
  N.use(net);
  const T = N.trips(N.line("IC"), new Date(NOW)).filter((t) => !t.bus && !t.cx);
  const miss = T.filter((t) => !(N.stock(t) || []).length);
  ok(!miss.length, miss.length + " IC-ritten zonder stel");
  ok(N.trips(N.line("SPR"), new Date(NOW)).every((t) => N.stock(t) === null), "SPR (slt) heeft geen vloot, dus geen nummers");
  /* elke omloop: volgende rit begint waar de vorige eindigde, na de keertijd */
  net.fl.forEach((f) => { const O = N.omloop(f.nr, new Date(NOW)); for (let i = 1; i < O.length; i++) { const a = O[i - 1], b = O[i];
    eq(b.stops[0].s, a.stops[a.stops.length - 1].s, "stel " + f.nr + " springt");
    ok(N.ms(b, b.stops[0].dep) - N.ms(a, a.stops[a.stops.length - 1].arr) >= 10 * 6e4, "stel " + f.nr + " keert te kort"); } });
  const used = net.fl.filter((f) => N.omloop(f.nr, new Date(NOW)).length).length;
  ok(used < 30 && used >= 2, "stellen worden hergebruikt (" + used + " gebruikt)");
  const x = T[10], s = N.stock(x)[0], nx = N.stockNext(x, s.nr);
  ok(nx && nx.stops[0].s === x.stops[x.stops.length - 1].s, "volgende rit van het stel begint op het eindstation");
  net.fl = [{ nr: "4001", mt: "icng" }]; N.use(net);
  const T1 = N.trips(N.line("IC"), new Date(NOW)).filter((t) => !t.bus && !t.cx);
  ok(T1.filter((t) => N.stock(t)).length < T1.length, "met één stel krijgen niet alle ritten een nummer");
});

test("concept-dienstregeling: vanaf de ingangsdatum rijden de lijnen uit het concept, daarvoor de huidige", () => {
  const net = setup({ now: at(2026, 12, 11, 10, 0) });
  const nx = JSON.parse(JSON.stringify(net.ln)); const ic = nx.find((l) => l.id === "IC"); ic.tt.wk.f = 60; ic.tt.we.f = 60;
  net.nx = { d: "2026-12-14", n: "Dienstregeling 2027", ln: nx }; N.use(net);
  const icCount = (d) => N.trips(N.line("IC", d), d).filter((t) => !t.bus).length;
  const before = icCount(new Date(at(2026, 12, 13, 12))), after = icCount(new Date(at(2026, 12, 14, 12)));
  ok(after > 0 && after < before, "na de ingangsdatum minder IC-ritten (voor " + before + ", na " + after + ")");
  ok(!N.nxOn(new Date(at(2026, 12, 13, 23, 59))) && N.nxOn(new Date(at(2026, 12, 14, 0, 0))), "nxOn wisselt om middernacht");
  const depsOn = (t) => N.departures("A", new Date(t), 40).filter((x) => x.line.id === "IC" && !x.bus && x.t < t + 2 * 36e5).length;
  ok(depsOn(at(2026, 12, 14, 10)) < depsOn(at(2026, 12, 13, 10)), "vertrekbord volgt het concept vanaf de ingangsdatum");
  eq(N.line("IC", new Date(at(2026, 12, 11, 10))).tt.wk.f, 30, "vóór de ingangsdatum is het nog de huidige dienstregeling");
});

test("informatie: alleen een bericht, de treinen rijden gewoon", () => {
  setup();
  const base = deps("A", 30).map((x) => x.line.id + x.t + (x.cx ? "x" : "")).join();
  setup({ dis: { type: "informatie", nl: "Drukte door een evenement", ln: [], dis: [] } });
  const met = deps("A", 30).map((x) => x.line.id + x.t + (x.cx ? "x" : "")).join();
  eq(met, base, "vertrekken gelijk met en zonder informatiebericht");
  ok(!N.dis() || !N.dis().length, "informatie telt niet als storing");
});

test("concept-sporen: een nieuw spoor in het concept ligt er pas vanaf de ingangsdatum", () => {
  const net = setup({ now: at(2026, 12, 11, 10, 0) });
  const sp0 = net.sp.length, extra = { id: "sNIEUW", a: net.st[0].id, b: net.st[net.st.length - 1].id, t: "n" };
  const weg = net.sp[0].id;
  net.nx = { d: "2026-12-14", n: "DR 2027", ln: JSON.parse(JSON.stringify(net.ln)), dsp: { add: [extra], del: [weg] }, dst: { add: [{ id: "STN", n: "Nieuw Station", x: 1, y: 1 }], del: [] } };
  N.use(net);
  ok(net.sp.length === sp0 && !net.sp.some((g) => g.id === "sNIEUW"), "voor de ingangsdatum ligt het nieuwe spoor er nog niet");
  ok(!net.st.some((s) => s.id === "STN"), "nieuw station staat nog niet in de stationslijst");
  ok(N.st("STN") && N.nxSt("STN") && N.nxSt("STN").kind === "new" && N.nxSt("STN").d === "2026-12-14", "nieuw station is wel op te zoeken als 'komt in dienst op 14 dec'");
  ok(!N.nxSt(net.st[0].id), "gewoon station is geen conceptstation");
  const gone = net.st[1].id; net.nx.dst.del = [gone]; N.use(net);
  ok(N.nxSt(gone) && N.nxSt(gone).kind === "gone", "station dat in het concept verdwijnt: 'gaat uit dienst'");
  const inside = N.withNx(new Date(2026, 11, 15, 9, 0), () => N.get().st.map((s) => s.id));
  ok(inside.includes("STN") && !inside.includes(gone), "reisadvies na de ingangsdatum rekent met de stations van het concept");
  ok(N.get() === net && !net.st.some((s) => s.id === "STN") && net.st.some((s) => s.id === gone), "daarna is alles weer zoals vandaag");
  ok(N.withNx(new Date(2026, 11, 12, 9, 0), () => N.get()) === net, "voor de ingangsdatum verandert er niets");
  net.nx.dst.del = []; N.use(net);
  const d = N.nxDiff(net.sp, N.nxApply(net.sp, net.nx.dsp));
  ok(d && d.add.length === 1 && d.del.length === 1, "verschil heen en terug klopt");
  ok(JSON.stringify(N.nxApply(N.nxApply(net.sp, net.nx.dsp), net.nx.dsp)) === JSON.stringify(N.nxApply(net.sp, net.nx.dsp)), "twee keer toepassen geeft hetzelfde");
  const net2 = setup({ now: at(2026, 12, 14, 8, 0) });
  net2.nx = { d: "2026-12-14", n: "DR 2027", ln: JSON.parse(JSON.stringify(net2.ln)), dsp: { add: [extra], del: [weg] }, dst: { add: [{ id: "STN", n: "Nieuw Station", x: 1, y: 1 }], del: [] } };
  N.use(net2);
  ok(net2.sp.some((g) => g.id === "sNIEUW") && !net2.sp.some((g) => g.id === weg), "op de ingangsdatum ligt het nieuwe spoor er en is het oude weg");
  ok(N.st("STN") && N.st("STN").n === "Nieuw Station", "nieuw station bestaat vanaf de ingangsdatum");
});

test("combinatietest: alle soorten × plekken × gevolgen × filters × eindtijden volgen de regels", () => {
  const r = require("./matrix.js")(N, { at, hm, makeNet, setNow: (t) => { NOW = t; } });
  if (r.fails.length) throw new Error(r.fails.length + " fout(en) in " + r.n + " combinaties:\n      " + r.fails.slice(0, 25).join("\n      "));
  console.log("    (" + r.n + " combinaties gecontroleerd)");
});

test("push-pull: loc + rijtuigen, snelheid van de loc, spanning en beveiliging van de loc", () => {
  const a = N.tyOf({ mt: "vectron", rtt: "m7", rtn: 6 });
  eq([a.n, a.v, a.rt, a.e, a.p, !!a.nohsl], ["Vectron + 6× M7", 200, 6, ["25", "3"], ["hcts", "htc"], false]);
  eq(N.tyOf({ mt: "traxx", rtt: "viaggio", rtn: 7 }).v, 160, "TRAXX + Viaggio (230) rijdt 160: de loc bepaalt");
  eq(N.tyOf({ mt: "hle18", rtt: "ddar", rtn: 4 }).v, 200, "HLE 18 + DD-AR (160) rijdt 200: altijd loc-snelheid");
  const d = N.tyOf({ mt: "vectron" }); eq([d.n, d.rt], ["Vectron + 7× ICRm", 7], "zonder keuze: ICRm, standaardaantal");
  eq(N.tyOf({ mt: "vectron", rtt: "m6", rtn: 99 }).rt, 14, "hoogstens 14 rijtuigen");
  eq(N.tyOf({ mt: "vectron", rtt: "m7", rtn: 6 }), a, "zelfde samenstelling = zelfde object (cache)");
  eq(Object.keys(N.RTG).sort(), ["ddar", "icrm", "m6", "m7", "viaggio"]);
});

test("meer meldingen tegelijk (status.meer): elk met eigen gevolg en eigen tijd, ook vooruit gepland en bij een bericht als hoofdmelding", () => {
  const H = 36e5, cx = (id) => N.trips(N.line(id), new Date(NOW)).filter((t) => t.cx || t.cut).length, dl = (id) => N.trips(N.line(id), new Date(NOW)).filter((t) => t.dl && !t.cx).length;
  setup(); const nu = NOW, een = { type: "storing", id: "m1", dis: [{ a: "C", b: "E" }], until: nu + 3 * H }, twee = { type: "werkzaamheden", id: "m2", ln: ["SPR"], dis: [{ a: "A", b: "B" }], mode: "vt", dl: 12, t: nu - H, until: nu + 3 * H };
  setup({ dis: een }); ok(cx("ST") > 0 && dl("SPR") === 0, "alleen de eerste");
  setup({ dis: Object.assign({ meer: [twee] }, een) }); ok(cx("ST") > 0 && dl("SPR") > 0, "allebei tegelijk"); eq(N.actief().length, 2, "twee lopende"); eq(N.actief()[1].met((D) => [D.dl, N.dis().dl, N.legHit(N.line("SPR"), "A", "B")]), [12, 12, true], "binnen met() geldt die ene"); eq(N.dis().type, "storing", "de eerste blijft de hoofdmelding");
  ok(Object.keys(N.actief()[0].segs).join() !== Object.keys(N.actief()[1].segs).join(), "elk eigen sporen");
  setup({ dis: { type: "informatie", nl: "Druk", meer: [een] } }); ok(cx("ST") > 0, "bericht voorop, storing telt toch");
  setup({ dis: { type: "operationeel", meer: [Object.assign({}, een, { from: nu + 2 * H, until: nu + 6 * H })] } }); const T = N.trips(N.line("ST"), new Date(NOW)), d0 = at(2026, 12, 9), d = (t) => d0 + t.stops[0].dep * 6e4; ok(T.some((t) => t.cx || t.cut) && T.filter((t) => t.cx || t.cut).every((t) => d(t) > nu + H && d(t) < nu + 6 * H), "gepland: pas vanaf het begin"); eq([N.dis() && N.dis().id, N.planNext(NOW, 2).length, N.actief().length], [null, 1, 0], "nog niet live, wel bij de planning");
  setup({ dis: { type: "operationeel", meer: [Object.assign({}, een, { rec: 1, t: nu - H, end: nu - 6e4, norm: nu + H, until: 0 })] } }); ok(N.trips(N.line("ST"), new Date(NOW)).some((t) => t.dl || t.cx || t.cut), "afbouw van een tweede melding werkt");
  const P = N.disPreview({ type: "storing", dis: [{ a: "C", b: "E" }] }); ok(P.ritten > 0 && !P.err, "voorbeeld staat los van de rest");
});

/* ---------- draaien ---------- */
let fail = 0;
for (const t of tests) {
  try { t.fn(); console.log("✓ " + t.name); }
  catch (e) { fail++; console.log("✗ " + t.name + "\n    " + (e && e.message || e)); }
}
console.log("\n" + (tests.length - fail) + " van " + tests.length + " tests geslaagd");
process.exit(fail ? 1 : 0);
