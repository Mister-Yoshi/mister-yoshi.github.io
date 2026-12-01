/* HS-net: de rekenmotor voor het netwerk van de Hoggynesische Spoorwegen.
   Puur HS-data uit de Worker (?hsnet). Wordt gebruikt door HS Net, de stationsborden (HS-modus),
   de HS-reisplanner en later OBIS en ticketing. Raakt nooit live NS-data.
   Laden na hs.js. */
(function (w) {
  "use strict";
  var API = "https://hs-trein.mitchell-middelbosch.workers.dev/";
  var NET = { st: [], sp: [], ln: [], cfg: {} }, IDX = {};

  function use(net) { NET = net || { st: [], sp: [], ln: [], cfg: {} }; NET.cfg = NET.cfg || {}; IDX = {}; NET.st.forEach(function (s) { IDX[s.id] = s; }); return NET; }
  function reindex() { IDX = {}; NET.st.forEach(function (s) { IDX[s.id] = s; }); }
  /* laden, 60 s bewaard in de sessie zodat niet elke pagina opnieuw vraagt */
  function load(force) {
    if (!force) { try { var c = JSON.parse(sessionStorage.getItem("hsnet_c") || "null"); if (c && Date.now() - c.t < 6e4) return Promise.resolve(use(c.net)); } catch (e) {} }
    return fetch(API + "?hsnet=1", { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      if (!j.ok) throw 0; var n = j.net || {}; n = { st: n.st || [], sp: n.sp || [], ln: n.ln || [], cfg: n.cfg || {}, rev: n.rev || "" };
      try { sessionStorage.setItem("hsnet_c", JSON.stringify({ t: Date.now(), net: n })); } catch (e) {}
      return use(n);
    });
  }
  function st(id) { var s = IDX[id]; if (!s) { reindex(); s = IDX[id]; } return s || null; }
  function line(id) { for (var i = 0; i < NET.ln.length; i++) if (NET.ln[i].id === id) return NET.ln[i]; return null; }
  function name(s, fr) { return s ? (fr ? (s.nf || s.n) : s.n) : "?"; }
  function lab(l) { return (l.cat || "") + (l.nr ? " " + l.nr : ""); }
  function scale() { return +NET.cfg.scale || 3; }
  function km(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) * scale(); }
  function segKey(a, b) { return a < b ? a + "|" + b : b + "|" + a; }
  function segMin(sg) { var a = st(sg.a), b = st(sg.b); if (!a || !b) return 0; var v = sg.v || (sg.t === "hsl" ? 300 : 160); return km(a, b) / (v * 0.82) * 60; }
  /* snelste route over het spoor (Dijkstra) */
  function route(a, b) {
    var D = {}, P = {}, Q = [a], seen = {}; D[a] = 0;
    while (Q.length) {
      Q.sort(function (x, y) { return D[x] - D[y]; }); var u = Q.shift(); if (seen[u]) continue; seen[u] = 1; if (u === b) break;
      NET.sp.forEach(function (sg) { var v = sg.a === u ? sg.b : sg.b === u ? sg.a : null; if (!v || seen[v]) return; var d = D[u] + segMin(sg); if (D[v] == null || d < D[v]) { D[v] = d; P[v] = u; Q.push(v); } });
    }
    if (D[b] == null) return null; var path = [b]; while (path[0] !== a) path.unshift(P[path[0]]);
    var dist = 0; for (var i = 1; i < path.length; i++) dist += km(st(path[i - 1]), st(path[i]));
    return { min: D[b], path: path, km: dist };
  }
  function autoMin(a, b) { var A = st(a), B = st(b); if (!A || !B || A.ext || B.ext) return null; var r = route(a, b); var m = r ? r.min : km(A, B) * 1.25 / 110 * 60; return Math.max(2, Math.round(m + 1.5)); }
  function legMin(l, i) { var x = l.stops[i]; if (i === 0) return 0; if (x.rt != null && x.rt !== "") return +x.rt; var a = autoMin(l.stops[i - 1].s, x.s); return a == null ? 10 : a; }
  function dwell(l, i) { var x = l.stops[i]; return x.dw != null && x.dw !== "" ? Math.max(0, +x.dw) : 1; }
  function legKm(l, i) { var a = st(l.stops[i - 1].s), b = st(l.stops[i].s); if (!a || !b) return 0; var r = route(a.id, b.id); return r ? r.km : km(a, b) * 1.2; }

  function mins(s) { var x = /^(\d{1,2}):(\d{2})$/.exec(s || ""); return x ? +x[1] * 60 + +x[2] : null; }
  function dayStart(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function pattern(l, date) { var we = date.getDay() === 0 || date.getDay() === 6; return we && l.tt && l.tt.we ? l.tt.we : (l.tt && l.tt.wk) || null; }
  /* aankomst/vertrek per halte (minuten na vertrek van de eerste halte), per richting */
  function offsets(l, dir) {
    var n = l.stops.length, idx = []; for (var i = 0; i < n; i++) idx.push(dir === 1 ? i : n - 1 - i);
    var arr = [0], dep = [0];
    for (var j = 1; j < n; j++) {
      var run = dir === 1 ? legMin(l, idx[j]) : legMin(l, idx[j - 1]);
      arr.push(dep[j - 1] + run); dep.push(arr[j] + (j < n - 1 ? dwell(l, idx[j]) : 0));
    }
    return { idx: idx, arr: arr, dep: dep };
  }
  /* alle ritten van een lijn op een dag; tijden in minuten na middernacht van die dag (kan > 1440) */
  function trips(l, date) {
    var p = pattern(l, date); if (!p || l.stops.length < 2) return [];
    var f = Math.max(5, +p.f || 60), a = mins(p.a), z = mins(p.z); if (a == null || z == null) return []; if (z < a) z += 1440;
    var o1 = offsets(l, 1), o2 = p.both !== false ? offsets(l, -1) : null, nr0 = parseInt(p.nr, 10), out = [], k = 0, d0 = dayStart(date).getTime();
    for (var t = a; t <= z && k < 300; t += f, k++) {
      [[1, o1], [-1, o2]].forEach(function (x) {
        if (!x[1]) return; var o = x[1], dir = x[0];
        out.push({ line: l, dir: dir, day: d0, nr: isNaN(nr0) ? "" : String(nr0 + 2 * k + (dir === -1 ? 1 : 0)),
          stops: o.idx.map(function (si, j) { var s = l.stops[si]; return { s: s.s, i: si, arr: t + o.arr[j], dep: t + o.dep[j], tr: dir === 1 ? (s.tr || "") : (s.tb || s.tr || "") }; }) });
      });
    }
    return out;
  }
  function ms(trip, m) { return trip.day + m * 6e4; }
  /* vertrekken van een station vanaf een tijdstip (ook ritten van gisteren die na middernacht rijden) */
  function departures(stId, from, n) {
    from = from || new Date(); var out = [], d0 = dayStart(from);
    [-1, 0, 1].forEach(function (dd) {
      var day = new Date(d0.getTime() + dd * 864e5);
      NET.ln.forEach(function (l) {
        trips(l, day).forEach(function (tr) {
          for (var j = 0; j < tr.stops.length - 1; j++) {
            var x = tr.stops[j]; if (x.s !== stId) continue; var t = ms(tr, x.dep); if (t < from.getTime() - 3e4) continue;
            out.push({ t: t, trip: tr, j: j, line: tr.line, nr: tr.nr, tr: x.tr, dest: tr.stops[tr.stops.length - 1].s, via: tr.stops.slice(j + 1, -1).map(function (y) { return y.s; }) });
          }
        });
      });
    });
    out.sort(function (a, b) { return a.t - b.t; }); return out.slice(0, n || 20);
  }
  /* reisplanner: earliest-arrival via de Connection Scan Algorithm, met overstaptijd */
  function connections(from, hours) {
    var C = [], d0 = dayStart(from), lo = from.getTime() - 6e4, hi = from.getTime() + (hours || 14) * 36e5;
    [-1, 0, 1].forEach(function (dd) {
      var day = new Date(d0.getTime() + dd * 864e5);
      NET.ln.forEach(function (l) {
        trips(l, day).forEach(function (tr, ti) {
          var id = l.id + "/" + tr.day + "/" + tr.dir + "/" + tr.nr + "/" + ti;
          for (var j = 0; j < tr.stops.length - 1; j++) {
            var a = tr.stops[j], b = tr.stops[j + 1], dep = ms(tr, a.dep), arr = ms(tr, b.arr);
            if (dep < lo || dep > hi) continue; C.push({ f: a.s, to: b.s, dep: dep, arr: arr, trip: tr, tid: id, j: j });
          }
        });
      });
    });
    return C.sort(function (x, y) { return x.dep - y.dep || x.arr - y.arr; });
  }
  function scan(C, A, B, t0, mt) {
    var S = {}, T = {}, J = {}, ride = {}; S[A] = t0;
    for (var i = 0; i < C.length; i++) {
      var c = C[i]; if (c.dep < t0) continue;
      if (S[B] != null && c.dep >= S[B]) break;
      var onTrip = !!T[c.tid];
      var can = onTrip || (S[c.f] != null && (c.f === A ? S[c.f] <= c.dep : S[c.f] + mt * 6e4 <= c.dep));
      if (!can) continue; if (!onTrip) T[c.tid] = c;
      if (S[c.to] == null || c.arr < S[c.to]) { S[c.to] = c.arr; J[c.to] = { enter: T[c.tid], exit: c }; }
    }
    if (S[B] == null) return null;
    var legs = [], cur = B, guard = 0;
    while (cur !== A && guard++ < 50) { var jj = J[cur]; if (!jj) return null; legs.unshift(jj); cur = jj.enter.f; }
    return legs.map(function (x) {
      var tr = x.enter.trip, a = x.enter.j, b = x.exit.j + 1;
      return { line: tr.line, trip: tr, nr: tr.nr, from: x.enter.f, to: x.exit.to, dep: x.enter.dep, arr: x.exit.arr, tr: tr.stops[a].tr, trTo: tr.stops[b].tr,
        stops: tr.stops.slice(a, b + 1).map(function (s) { return { s: s.s, arr: ms(tr, s.arr), dep: ms(tr, s.dep) }; }) };
    });
  }
  function plan(A, B, when, opt) {
    opt = opt || {}; var mt = opt.mt != null ? opt.mt : 4, max = opt.max || 5, res = [], seen = {};
    if (!A || !B || A === B) return [];
    var start = opt.arrive ? new Date(when.getTime() - 6 * 36e5) : when, C = connections(start, opt.arrive ? 9 : 16), t = start.getTime(), guard = 0;
    while (guard++ < 60) {
      var legs = scan(C, A, B, t, mt); if (!legs) break;
      var j = { dep: legs[0].dep, arr: legs[legs.length - 1].arr, legs: legs, ch: legs.length - 1 };
      var key = j.dep + ">" + j.arr; if (!seen[key]) { seen[key] = 1; res.push(j); }
      t = j.dep + 6e4; if (!opt.arrive && res.length >= max) break;
    }
    /* alleen adviezen die niet slechter zijn dan een later vertrekkend advies */
    res = res.filter(function (a) { return !res.some(function (b) { return b !== a && b.dep >= a.dep && b.arr <= a.arr && (b.dep > a.dep || b.arr < a.arr); }); });
    if (opt.arrive) { res = res.filter(function (a) { return a.arr <= when.getTime(); }); res = res.slice(-max); }
    return res.slice(0, max);
  }
  function tripKm(leg) { var d = 0; for (var i = 1; i < leg.stops.length; i++) { var a = st(leg.stops[i - 1].s), b = st(leg.stops[i].s); if (a && b) { var r = route(a.id, b.id); d += r ? r.km : km(a, b) * 1.2; } } return d; }

  w.HS = w.HS || {};
  w.HS.net = { API: API, load: load, use: use, get: function () { return NET; }, st: st, line: line, name: name, lab: lab, km: km, segKey: segKey, segMin: segMin,
    route: route, autoMin: autoMin, legMin: legMin, legKm: legKm, dwell: dwell, mins: mins, pattern: pattern, offsets: offsets, trips: trips, departures: departures, plan: plan, tripKm: tripKm };
})(window);
