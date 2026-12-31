/* Nachtcontrole van het echte HS-net: rekent het hele net door met de rekenmotor en meldt wat niet klopt.
   Gebruik: TZ=Europe/Amsterdam node scripts/net-nacht.js <hsnet.json> [controle.json]
   - hsnet.json    : back-upbestand ({gemaakt, net, status}) of het net zelf
   - controle.json : uitslag van de vorige keer; wordt bijgewerkt als de uitslag verandert (dan volgt een melding via HS Systeem)
   Afsluitcode 1 bij fouten. Draait in hs-backup.yml (elke dag) en tests.yml (bij een wijziging van de motor). */
"use strict";
process.env.TZ = "Europe/Amsterdam";
const fs = require("fs"), path = require("path");
global.window = global; global.HS = global.HS || {};
require(path.join(__dirname, "..", "hs-net.js"));
const N = global.HS.net, kopie = (o) => JSON.parse(JSON.stringify(o)), pad = (n) => String(n).padStart(2, "0");
const uur = (m) => pad(Math.floor((((m % 1440) + 1440) % 1440) / 60)) + ":" + pad(((m % 60) + 60) % 60);

/* fouten = [{k: vaste sleutel, t: tekst}], let = waarschuwingen, tel = cijfers */
function controle(bron, nu) {
  const fouten = [], letop = [], gezien = {}, tel = { ritten: 0, dagen: 0, borden: 0, adviezen: 0 };
  const zet = (L, k, t) => { if (!gezien[k]) { gezien[k] = 1; L.push({ k, t }); } }, fout = (k, t) => zet(fouten, k, t), let2 = (k, t) => zet(letop, k, t);
  const net = kopie(bron), F = N.fix(net); F.err.forEach((e) => fout("bouw|" + e.nl, e.nl));
  tel.hersteld = F.fix.length; tel.stations = (net.st || []).length; tel.lijnen = (net.ln || []).length;
  if (!tel.stations || !tel.lijnen) { fout("leeg", "Het net is leeg (" + tel.stations + " stations, " + tel.lijnen + " lijnen)."); return { fouten, letop, tel }; }
  const X = net.nx && Array.isArray(net.nx.ln) ? net.nx : null;
  const versies = [["", Object.assign(kopie(net), { nx: null }), nu]];
  if (X) versies.push([" (concept)", Object.assign(kopie(net), { ln: kopie(X.ln), st: N.nxApply(kopie(net.st), X.dst), sp: N.nxApply(kopie(net.sp), X.dsp), nx: null }), Math.max(nu, new Date(X.d + "T00:00:00").getTime())]);
  for (const [tag, V, van] of versies) {
    /* 1. het kale net: zonder storingen en bijzondere dagen moet elke lijn rijden */
    N.setDis(null); N.use(Object.assign(kopie(V), { plan: [], cal: [], nb: [], td: [] }));
    const nm = (id) => { const s = N.st(id); return s ? s.n || id : "“" + id + "”"; }, P = new Set(N.get().st.concat(N.get().wp).map((s) => s.id));
    N.get().sp.forEach((g) => { if (!P.has(g.a) || !P.has(g.b)) fout("spoor|" + tag + g.id, "Los spoorstuk" + tag + " bij " + nm(P.has(g.a) ? g.a : g.b) + ": eindpunt bestaat niet."); });
    const D0 = new Date(van), dagen = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(D0.getFullYear(), D0.getMonth(), D0.getDate() + i));
    const heel = new Set();
    N.lines().filter((l) => !l.sx).forEach((l) => {
      const w = ((l.cat || "") + " " + (l.nr || "")).trim() + (l.wing ? " (tak)" : "") + tag, k = tag + l.id;
      if (!l.stops || l.stops.length < 2) return fout("halte|" + k, w + ": minder dan 2 haltes.");
      const weg = l.stops.filter((x) => !P.has(x.s)); if (weg.length) return fout("halte|" + k, w + ": halte bestaat niet (" + weg.map((x) => x.s).join(", ") + ").");
      const T = N.tyOf(l); if (l.mt && !T) fout("mat|" + k, w + ": materieel “" + l.mt + "” bestaat niet.");
      let spoor = true; for (let i = 1; i < l.stops.length; i++) { const a = N.st(l.stops[i - 1].s), b = N.st(l.stops[i].s); if (a.ext || b.ext || a.id === b.id) continue; if (!N.routeFor(l, a.id, b.id)) { spoor = false; fout("route|" + k + a.id + b.id, w + ": geen spoor tussen " + nm(a.id) + " en " + nm(b.id) + "."); } }
      if (!l.tt || (!l.tt.wk && !l.tt.we)) return let2("tt|" + k, w + ": geen dienstregeling.");
      let n = 0;
      try { for (const d of dagen) for (const tr of N.trips(l, d)) { n++; const S = tr.stops; if (S.length < 2) { fout("kort|" + k, w + ": rit " + tr.nr + " heeft maar één halte."); continue; }
        for (let i = 0; i < S.length; i++) { if (![S[i].arr, S[i].dep].every(Number.isFinite) || S[i].dep < S[i].arr || (i && S[i].arr <= S[i - 1].dep)) { fout("tijd|" + k, w + ": tijden lopen niet op bij " + nm(S[i].s) + " (rit " + (tr.nr || "?") + ")."); break; }
          if (i && T && T.v && !N.st(S[i].s).ext && !N.st(S[i - 1].s).ext) { const r = N.routeFor(l, S[i - 1].s, S[i].s), v = r ? r.km / ((S[i].arr - S[i - 1].dep) / 60) : 0; if (v > T.v * 1.02) let2("snel|" + k + S[i].s, w + ": " + nm(S[i - 1].s) + " – " + nm(S[i].s) + " kan niet zo snel (" + Math.round(v) + " km/h, " + T.n + " haalt " + T.v + ")."); } } } }
      catch (e) { fout("motor|" + k, w + ": de rekenmotor loopt vast (" + e.message + ")."); return; }
      tel.ritten += n; if (!n) fout("rijdt|" + k, w + ": rijdt de hele week niet."); else if (spoor) heel.add(l);
    });
    /* 2. dubbele treinnummers op één dag (de delen van een gesplitste trein delen hun nummer, dat hoort zo) */
    const nr = {}, W0 = (l) => l.of || l; N.lines().forEach((l) => { if (!l.sx && l.stops && l.stops.length > 1) try { N.trips(l, dagen[0]).forEach((tr) => { if (tr.nr) (nr[tr.nr] = nr[tr.nr] || new Set()).add(((W0(l).cat || "") + " " + (W0(l).nr || "")).trim()); }); } catch (e) { /* al gemeld */ } });
    const dub = {}; Object.values(nr).forEach((s) => { const q = [...s].sort(); q.forEach((x, i) => q.slice(i + 1).forEach((y) => { const k = x + " en " + y; dub[k] = (dub[k] || 0) + 1; })); });
    Object.keys(dub).forEach((q) => let2("nr|" + tag + q, "Zelfde treinnummers" + tag + ": " + q + " (" + dub[q] + "× per dag)."));
    /* 3. planner: van begin naar eind van elke lijn moet een reis te vinden zijn (midden in de dienst van die lijn) */
    heel.forEach((l) => { if (l.wing) return; const a = l.stops[0].s, b = l.stops[l.stops.length - 1].s; if (a === b) return; const w = ((l.cat || "") + " " + (l.nr || "")).trim() + tag;
      try { const T = dagen.map((d) => N.trips(l, d).filter((t) => t.dir === 1)).find((q) => q.length); if (!T) return; const tr = T[Math.floor(T.length / 2)], E = tr.stops[tr.stops.length - 1].s; if (E === tr.stops[0].s) return; tel.adviezen++; if (!N.plan(tr.stops[0].s, E, new Date(N.ms(tr, tr.stops[0].dep) - 6e4)).length) fout("plan|" + tag + l.id, w + ": de planner vindt geen reis van " + nm(tr.stops[0].s) + " naar " + nm(E) + "."); }
      catch (e) { fout("plan|" + tag + l.id, w + ": de planner loopt vast (" + e.message + ")."); } });
    /* 4. het net zoals het nu geldt: storingen, werkzaamheden, bijzondere dagen en extra ritten erbij; ritten en borden mogen niet vastlopen */
    N.use(kopie(V));
    dagen.forEach((d) => { tel.dagen++; N.lines(d).forEach((l) => { try { N.trips(l, d).forEach((tr) => { tr.stops.forEach((x) => { if (!Number.isFinite(x.arr) || !Number.isFinite(x.dep)) throw new Error("rit zonder tijd om " + uur(tr.t0 || 0)); }); }); } catch (e) { fout("nu|" + tag + l.id, ((l.cat || "") + " " + (l.nr || "")).trim() + tag + ": loopt vast op " + N.ymd(d) + " (" + e.message + ")."); } }); });
    N.get().st.filter((s) => !s.wp).forEach((s) => { try { const L = N.departures(s.id, new Date(van), 20); tel.borden++; for (let i = 1; i < L.length; i++) if (L[i].t < L[i - 1].t) throw new Error("volgorde"); } catch (e) { fout("bord|" + tag + s.id, "Vertrekbord " + s.n + tag + " loopt vast (" + e.message + ")."); } });
    /* 5. verwijzingen in planning en bijzondere dagen */
    const LN = new Set(N.lines().map((l) => l.id)); if (X) X.ln.forEach((l) => LN.add(l.id)); if (X) net.ln.forEach((l) => LN.add(l.id));
    if (!tag) { (net.plan || []).forEach((p) => { if (p.until < nu) return; const q = [p.at].concat(...(p.dis || []).map((d) => [d.a, d.b])).filter((id) => id && !N.st(id)); if (q.length || (p.ln || []).some((id) => !LN.has(id))) let2("ref|" + p.id, "Planning van " + N.ymd(new Date(p.from)) + ": verwijst naar een verwijderd station of een verwijderde lijn."); });
      (net.cal || []).forEach((c) => { if ((c.d2 || c.d) >= N.ymd(new Date(nu)) && (c.ln || []).some((id) => !LN.has(id))) let2("cal|" + c.d, "Bijzondere dag " + c.d + ": verwijst naar een verwijderde lijn."); }); }
  }
  return { fouten, letop, tel };
}
module.exports = { controle };

if (require.main === module) {
  const [bestand, uitslag] = process.argv.slice(2); let bron, R; const t0 = Date.now();
  try { bron = JSON.parse(fs.readFileSync(bestand, "utf8")); R = controle(bron.net || bron, Date.now()); }
  catch (e) { R = { fouten: [{ k: "zelf", t: "De controle zelf is mislukt: " + e.message }], letop: [], tel: {} }; }
  console.log("Net doorgerekend in " + ((Date.now() - t0) / 1000).toFixed(1) + " s:", JSON.stringify(R.tel));
  R.fouten.forEach((x) => console.log("⛔ " + x.t)); R.letop.forEach((x) => console.log("⚠️ " + x.t)); if (!R.fouten.length) console.log("✓ geen fouten");
  if (uitslag) { let oud = { fouten: [] }; try { oud = JSON.parse(fs.readFileSync(uitslag, "utf8")); } catch (e) { /* eerste keer */ }
    const sl = (L) => (L || []).map((x) => x.k).sort().join("\n"), anders = sl(oud.fouten) !== sl(R.fouten);
    if (anders || !fs.existsSync(uitslag)) fs.writeFileSync(uitslag, JSON.stringify({ sinds: N.ymd(new Date()), fouten: R.fouten }, null, 1) + "\n");
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "melden=" + (anders ? 1 : 0) + "\nok=" + (R.fouten.length ? "false" : "true") + "\nfouten=" + JSON.stringify(R.fouten.slice(0, 10).map((x) => x.t.slice(0, 200))) + "\naantal=" + R.fouten.length + "\n"); }
  process.exit(R.fouten.length ? 1 : 0);
}
