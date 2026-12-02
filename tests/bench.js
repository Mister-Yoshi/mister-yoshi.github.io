/* Snelheidsmeting van de rekenmotor met een groot gegenereerd net (40 stations, 20 lijnen).
   Draaien: node tests/bench.js  (alleen ter info, hoort niet bij de testset) */
"use strict";
process.env.TZ = "Europe/Amsterdam";
global.window = global; global.HS = {};
require(require("path").join(__dirname, "..", "hs-net.js"));
const N = global.HS.net;
const st = [], sp = [], ln = [];
for (let i = 0; i < 40; i++) st.push({ id: "S" + i, n: "Station " + i, x: (i % 8) * 60, y: Math.floor(i / 8) * 60 });
for (let i = 0; i < 40; i++) { if (i % 8 < 7) sp.push({ id: "h" + i, a: "S" + i, b: "S" + (i + 1), t: "gew", v: 160 }); if (i < 32) sp.push({ id: "v" + i, a: "S" + i, b: "S" + (i + 8), t: i % 3 ? "gew" : "hsl", v: 200 }); }
const mts = ["icng", "slt", "sng", "flirt", "tgvd"];
for (let k = 0; k < 20; k++) { const a = (k * 7) % 40, stops = []; let c = a; for (let j = 0; j < 6; j++) { stops.push({ s: "S" + c }); c = (c % 8 < 7 && j % 2 === 0) ? c + 1 : (c < 32 ? c + 8 : c - 1); if (stops.some((x) => x.s === "S" + c)) break; }
  ln.push({ id: "L" + k, cat: k % 3 ? "IC" : "SPR", nr: String(k), mt: mts[k % 5], stops, tt: { wk: { a: "05:00", z: "23:59", f: k % 2 ? 15 : 30, nr: String(1000 + k * 100) } } }); }
N.use({ st, sp, ln, poi: [], plan: [], cal: [], sx: [], cfg: { scale: 1 } });
N.setDis({ type: "storing", dis: [{ a: "S9", b: "S10" }], t: Date.now() - 6e4 });
const t = (name, f, rep) => { const a = process.hrtime.bigint(); let r; for (let i = 0; i < (rep || 1); i++) r = f(); const ms = Number(process.hrtime.bigint() - a) / 1e6; console.log(name.padEnd(46), ms.toFixed(1).padStart(8) + " ms"); return r; };
t("eerste keer: vertrekken van 1 station", () => N.departures("S9", new Date(), 20));
t("vertrekken van alle 40 stations (×5)", () => { for (let i = 0; i < 40; i++) N.departures("S" + i, new Date(), 20); }, 5);
t("reisplanner: 10 reizen", () => { for (let i = 0; i < 10; i++) N.plan("S" + i, "S" + (39 - i), new Date(), { max: 3 }); });
t("borden-vensters (nightTrim) 40 stations", () => { for (let i = 0; i < 40; i++) N.nightTrim(N.departures("S" + i, new Date(), 20), Date.now(), "S" + i); });
