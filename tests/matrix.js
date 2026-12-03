/* Combinatietest voor storingen: loopt alle combinaties af van soort × plek × gevolg × treinseriefilter × eindtijd
   en controleert per combinatie vaste regels. Wordt aangeroepen vanuit tests/run.js.
   Regels:
   R1  zolang de storing loopt, rijdt geen trein (die niet uitvalt) over een gesloten traject
   R2  zolang de storing loopt, stopt geen trein in een gesloten station (bij 'doorrijden' mag hij er wel langs)
   R3  lijnen buiten het treinseriefilter blijven ongemoeid
   R4  bij uitval rijdt er een vervangende bus (niet bij een staking of vertraging)
   R5  geen dubbele vertrekken op een station (dezelfde rit met dezelfde route twee keer)
   R6  na de eindtijd rijden ritten weer normaal
   R7  bij vertraging valt er niets uit */
"use strict";
module.exports = function (N, ctx) {
  const { at, hm, makeNet, setNow } = ctx;
  const T0 = at(2026, 12, 9, 10, 5), END = at(2026, 12, 9, 11, 30), DAY = new Date(at(2026, 12, 9));
  const types = ["storing", "werkzaamheden", "staking"];
  const places = [
    { w: "tr", dis: [{ a: "B", b: "C" }] }, { w: "tr", dis: [{ a: "C", b: "E" }] }, { w: "tr", dis: [{ a: "A", b: "D" }] },
    { w: "st", at: "C" }, { w: "st", at: "A" }, { w: "st", at: "D" }, { w: "st", at: "B" }, { w: "ln", ln: ["SPR"] }, { w: "hsl", hsl: ["1"] }
  ];
  const filters = [[], ["ST"], ["SPR", "IC"]];
  const ends = [0, END];
  const fails = [];
  let n = 0;
  const legT = (tr, j) => N.ms(tr, tr.stops[j].dep);
  for (const type of types) for (const P of places) for (const ln0 of filters) for (const until of ends) {
    const modes = P.w === "st" ? (type === "staking" ? ["", "ux", "ds"] : ["", "ux", "ds", "vt"]) : (type === "staking" ? [""] : ["", "vt"]);
    for (const mode of modes) {
      if (P.w === "ln" && ln0.length) continue; /* bij 'hele treinseries' is de keuze zelf het filter */
      const ln = P.w === "ln" ? P.ln : ln0;
      setNow(T0);
      N.use(makeNet());
      const st = { type, t: T0, dis: P.dis || [], hsl: P.hsl || [], at: P.at || "", ln, mode, dl: mode === "vt" ? 10 : 0, until };
      N.setDis(st);
      n++;
      const name = [type, P.w + ":" + (P.at || (P.dis || []).map((d) => d.a + d.b).join(",") || (P.hsl ? "HSL" + P.hsl : P.ln.join(","))), "filter=" + (ln0.join("+") || "-"), "gevolg=" + (mode || "std"), until ? "tot 11:30" : "onbekend"].join(" | ");
      const inWin = (t) => t >= T0 - 6e4 && (!until || t < until);
      const fail = (r, msg) => { if (fails.length < 40) fails.push(r + " " + name + " → " + msg); };
      const lines = N.lines();
      const affected = (l) => !ln.length || ln.indexOf(l.id) >= 0;
      const segClosed = (l, a, b, vp) => { /* ligt het stuk a–b van lijn l op een gesloten traject? (vp = omweg) */
        if (P.w !== "tr" && P.w !== "hsl") return false;
        const r = vp ? { path: vp } : N.routeFor(l, a, b), p = r ? r.path : [a, b], S = N.disSegs();
        for (let i = 1; i < p.length; i++) if (S[N.segKey(p[i - 1], p[i])]) return true; return false;
      };
      const buses = N.busTrips(DAY);
      for (const l of lines) {
        const T = N.trips(l, DAY);
        for (const tr of T) {
          const S = tr.stops;
          /* R3 */
          if (!affected(l) && (tr.cx || tr.cut || tr.ins || tr.om || tr.dl)) { fail("R3", l.id + " " + tr.nr + " is aangepast maar valt buiten het filter"); continue; }
          if (!affected(l)) continue;
          /* R7 */
          if (mode === "vt" && tr.cx) fail("R7", l.id + " " + tr.nr + " valt uit bij vertraging");
          if (tr.cx) {
            /* R4 */
            if (type !== "staking" && mode !== "vt") {
              const t = legT(tr, 0); if (inWin(t) && N.busNeed(tr) && !buses.some((b) => b.of === tr || (b.of && b.of.nr === tr.nr && b.of.line === tr.line && Math.abs(N.ms(b, b.stops[0].dep) - t) < 90 * 6e4))) fail("R4", l.id + " " + tr.nr + " valt uit om " + hm(t) + " zonder bus");
            }
            continue;
          }
          if (mode === "vt") continue;
          for (let j = 0; j < S.length - 1; j++) {
            const t = legT(tr, j);
            /* R1 */
            if ((P.w === "tr" || P.w === "hsl") && inWin(t) && segClosed(l, S[j].s, S[j + 1].s, S[j].vp)) fail("R1", l.id + " " + tr.nr + " rijdt om " + hm(t) + " over het gesloten traject " + S[j].s + "–" + S[j + 1].s);
          }
          if (P.w === "st" && mode !== "ds") {
            /* R2 */
            S.forEach((x, k) => { if (x.s !== P.at || x.cx) return; const t = N.ms(tr, k === 0 ? x.dep : x.arr); if (inWin(t)) fail("R2", l.id + " " + tr.nr + " stopt om " + hm(t) + " in het gesloten station " + P.at); });
          }
          if (P.w === "st" && mode === "ds") {
            S.forEach((x, k) => { if (x.s !== P.at || k === 0 || k === S.length - 1 || x.cx) return; const t = N.ms(tr, x.arr); if (inWin(t)) fail("R2", l.id + " " + tr.nr + " stopt om " + hm(t) + " in " + P.at + " terwijl treinen er moeten doorrijden"); });
          }
          /* R6 */
          if (until && legT(tr, 0) > until + 3 * 36e5 && (tr.cut || tr.om || tr.ins || tr.dl)) fail("R6", l.id + " " + tr.nr + " is om " + hm(legT(tr, 0)) + " nog aangepast, ruim na de eindtijd");
        }
      }
      /* R5 */
      for (const s of ["A", "B", "C", "D", "E"]) {
        const d = N.departures(s, new Date(T0), 40), k = d.map((x) => (x.bus ? "bus" : x.line.id) + "|" + x.nr + "|" + x.t + "|" + x.trip.stops.map((y) => y.s).join(">"));
        if (k.length !== new Set(k).size) fail("R5", "dubbele vertrekken in " + s);
      }
    }
  }
  /* live storing en geplande werkzaamheden tegelijk: beide moeten hun regels houden */
  const PW = [{ w: "st", at: "D" }, { w: "tr", dis: [{ a: "C", b: "E" }] }, { w: "st", at: "B" }, { w: "ln", ln: ["IC"] }];
  const LV = [{ dis: [{ a: "B", b: "C" }] }, { at: "C" }, { at: "A", mode: "ux" }, { ln: ["ST"] }];
  for (const pw of PW) for (const lv of LV) {
    setNow(T0); const pf = at(2026, 12, 9, 10, 30), pu = at(2026, 12, 9, 11, 0);
    N.use(makeNet((x) => { x.plan = [{ id: "p", type: "werkzaamheden", from: pf, until: pu, w: pw.w, dis: pw.dis || [], at: pw.at || "", ln: pw.ln || [] }]; }));
    N.setDis(Object.assign({ type: "storing", t: T0, dis: [], at: "", ln: [], mode: "" }, lv));
    n++;
    const name = "live " + JSON.stringify(lv) + " + gepland " + JSON.stringify(pw);
    const fail = (r, msg) => { if (fails.length < 40) fails.push(r + " " + name + " → " + msg); };
    for (const l of N.lines()) for (const tr of N.trips(l, DAY)) {
      if (tr.cx) continue; const S = tr.stops;
      S.forEach((x, k) => { const t = N.ms(tr, k === 0 ? x.dep : x.arr);
        if (lv.at && !lv.mode && x.s === lv.at && t >= T0) fail("R2", l.id + " " + tr.nr + " stopt om " + hm(t) + " in " + lv.at + " (live)");
        if (pw.w === "st" && x.s === pw.at && t >= pf && t < pu) fail("R2", l.id + " " + tr.nr + " stopt om " + hm(t) + " in " + pw.at + " (gepland)");
      });
      if (pw.w === "ln" && pw.ln.indexOf(l.id) >= 0 && N.ms(tr, S[0].dep) >= pf && N.ms(tr, S[0].dep) < pu) fail("R1", l.id + " " + tr.nr + " rijdt om " + hm(N.ms(tr, S[0].dep)) + " terwijl de hele serie gepland stilligt");
    }
    for (const s of ["A", "B", "C", "D", "E"]) { const d = N.departures(s, new Date(T0), 40), k = d.map((x) => (x.bus ? "bus" : x.line.id) + "|" + x.nr + "|" + x.t + "|" + x.trip.stops.map((y) => y.s).join(">")); if (k.length !== new Set(k).size) fail("R5", "dubbele vertrekken in " + s); }
  }
  return { n, fails };
};
