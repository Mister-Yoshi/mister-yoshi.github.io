/* Vast testnet voor tests/run.js (staat los van het echte HS-net).
   A – B – C – D gewoon spoor, A – D HSL, C – E aftakking. */
"use strict";
function makeNet(extra) {
  const n = {
    st: [
      { id: "A", n: "A", x: 0, y: 0 }, { id: "B", n: "B", x: 40, y: 0 }, { id: "C", n: "C", x: 80, y: 0 },
      { id: "D", n: "D", x: 120, y: 0 }, { id: "E", n: "E", x: 80, y: 40 }
    ],
    sp: [
      { id: "1", a: "A", b: "B", t: "gew", v: 160 }, { id: "2", a: "B", b: "C", t: "gew", v: 160 }, { id: "3", a: "C", b: "D", t: "gew", v: 160 },
      { id: "4", a: "A", b: "D", t: "hsl", v: 300 }, { id: "5", a: "C", b: "E", t: "gew", v: 160 }
    ],
    ln: [
      { id: "SPR", cat: "SPR", nr: "4", mt: "slt", stops: [{ s: "A" }, { s: "B" }, { s: "C" }, { s: "D" }], tt: { wk: { a: "00:00", z: "23:30", f: 30, nr: "4000" }, we: { a: "00:00", z: "23:30", f: 30, nr: "4000" } } },
      { id: "IC", cat: "IC", nr: "1", mt: "icng", stops: [{ s: "A" }, { s: "D" }], tt: { wk: { a: "00:00", z: "23:30", f: 30, nr: "100" }, we: { a: "00:00", z: "23:30", f: 30, nr: "100" } } },
      { id: "ST", cat: "ST", nr: "7", mt: "gtw28", stops: [{ s: "A" }, { s: "C" }, { s: "E" }], tt: { wk: { a: "00:00", z: "23:30", f: 60, nr: "700" }, we: { a: "00:00", z: "23:30", f: 60, nr: "700" } } }
    ],
    poi: [], plan: [], cal: [], sx: [], cfg: { scale: 1 }
  };
  if (extra) extra(n);
  return n;
}
module.exports = { makeNet };
