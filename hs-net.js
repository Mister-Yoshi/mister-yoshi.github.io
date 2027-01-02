/* HS-net: de rekenmotor voor het netwerk van de Hoggynesische Spoorwegen.
   Puur HS-data uit de Worker (?hsnet). Wordt gebruikt door HS Net, de stationsborden (HS-modus),
   de HS-reisplanner en later OBIS en ticketing. Raakt nooit live NS-data.
   Laden na hs.js. */
(function (w) {
  "use strict";
  var API = "https://hs-trein.mitchell-middelbosch.workers.dev/";
  var NET = { st: [], sp: [], ln: [], cfg: {} }, IDX = {};

  /* caches: routes en ritten worden vaak opnieuw gevraagd (borden, planner); leeg bij elke wijziging van het net of de storing */
  var RUNC = {}, RC = {}, TC = {}, BC = {}, AC = {}, DX = {}, CC = {}, UC = {};
  function flush() { RUNC = {}; RC = {}; TC = {}; BC = {}; WC = {}; AC = {}; DX = {}; CC = {}; UC = {}; }
  function use(net) { flush(); NET = net || { st: [], sp: [], ln: [], cfg: {} }; NET.cfg = NET.cfg || {}; NET.poi = NET.poi || []; NET.wp = NET.wp || []; NET.plan = NET.plan || []; NET.cal = NET.cal || []; NET.nb = NET.nb || []; NET.sn = NET.sn || []; NET.sx = NET.sx || []; NET.td = NET.td || []; NET.snet = NET.snet || []; NET.fl = NET.fl || []; nxPrep(); IDX = {}; NET.st.forEach(function (s) { IDX[s.id] = s; }); nxIdx(); sxBuildLines(); vlBuild(); disCalc(); return NET; }

  /* ---------- HS-storing uit Beheer (?hsstatus): uitval per traject en vervangende bussen ----------
     status = {type, nl, fr, t, until (ms, 0 = onbekend), dis:[{a,b}], ln:[lijn-ids]}
     storing en werkzaamheden: ritten op de gekozen trajecten vallen uit, bussen nemen het over.
     staking: alle ritten (of alleen de gekozen lijnen / trajecten) vallen uit, zonder bussen. */
  var STAT = null, DIS = null, DSEG = {}, LX = {}, LXA = {};
  var BUS = { id: "BUS", cat: "BUS", nr: "", col: "#ffc917", name: "Bus", bus: 1, stops: [] };
  function setDis(s) { STAT = s || null; disCalc(); return DIS; }
  /* Er kunnen meerdere storingen tegelijk gelden: de live status uit Beheer en geplande werkzaamheden uit HS Net (NET.plan).
     Elke storing krijgt een eigen context {D, DSEG, LX}; de ritten worden per context aangepast (elk in zijn eigen tijdvenster).
     DIS/DSEG/LX wijzen naar de context die nu wordt toegepast, of anders naar de hoofdstoring (live status, of een geplande die nu loopt). */
  var CTX = [], PRIM = null, INCTX = false, NEXTB = 0;
  /* andere meldingen uit Storingsbeheer (status.meer: live en vooruit gepland) in de vorm van een planning, zodat elk scherm ze meeneemt; raw = de melding zelf */
  function meer() {
    var now = Date.now(); return ((STAT && STAT.meer) || []).filter(function (m) { return m && m.type && m.type !== "operationeel" && !(m.until && now > m.until && !m.rec) && !(m.rec && now > m.norm); }).map(function (m) {
      return Object.assign({}, m, { id: "m:" + m.id, type: m.type === "informatie" ? "info" : m.type, w: m.at ? "st" : (m.hsl || []).length ? "hsl" : (m.dis || []).length ? "tr" : "ln", from: +m.from || +m.t || now, until: (m.rec ? +m.norm : +m.until) || now + 90 * 864e5, raw: m }); });
  }
  function planStat(p) {
    if (p.raw) return Object.assign({}, p.raw, { type: p.type, plan: p.id, from: p.from, mld: 1 });
    return { type: p.type || "werkzaamheden", nl: p.nl || "", fr: p.fr || "", de: p.de || "", t: +p.from || 0, from: +p.from || 0, until: +p.until || 0, plan: p.id || 1,
      dis: p.w === "tr" ? (p.dis || []) : [], hsl: p.w === "hsl" ? (p.hsl || []) : [], ln: p.ln || [], at: p.w === "st" ? (p.at || "") : "", ats: p.w === "st" && Array.isArray(p.ats) ? p.ats : [], mode: p.mode || "", dl: +p.dl || 0, vr: p.vr ? 1 : 0, r: p.r || "" };
  }
  function mkCtx(s) {
    var c = { D: s, DSEG: {}, LX: {}, LXA: {} }, DSEG = c.DSEG;
    /* elk gekozen traject telt voor alle treinen die tussen die twee stations rijden: de route wordt per treintype in het net
       bepaald (sprinters/MR80 rijden om de HSL heen, langzame treinen kunnen een ander pad nemen), en alle paden samen zijn getroffen */
    var TY = [null]; (NET.ln || []).concat(NET.nx ? NET.nx.ln : []).forEach(function (l) { var T = tyOf(l); if (T && TY.indexOf(T) < 0) TY.push(T); });
    if (s.hsl && s.hsl.length) hslGroups().forEach(function (g) { if (s.hsl.indexOf(g.n) < 0) return; g.segs.forEach(function (id) { var sg = NET.sp.filter(function (x) { return x.id === id; })[0]; if (sg) DSEG[segKey(sg.a, sg.b)] = 1; }); });
    (s.dis || []).forEach(function (d) {
      if (!st(d.a) || !st(d.b)) { DSEG[segKey(d.a, d.b)] = 1; return; }
      TY.forEach(function (T) { useType(T); var r = route(d.a, d.b); useType(null); var p = r ? r.path : [d.a, d.b];
        for (var i = 1; i < p.length; i++) DSEG[segKey(p[i - 1], p[i])] = 1; });
    });
    return c;
  }
  /* stations van een storing "op station(s)": ats (lijst) of het oude losse at */
  function ats(D) { if (!D) return []; var A = Array.isArray(D.ats) ? D.ats.filter(function (x) { return x && st(x); }) : []; if (!A.length && D.at) A = [D.at]; return A; }
  function ctxUse(c) { c = c || PRIM; if (c) { DIS = c.D; DSEG = c.DSEG; LX = c.LX; LXA = c.LXA; } else { DIS = null; DSEG = {}; LX = {}; LXA = {}; } }
  function disCalc() {
    DIS = null; DSEG = {}; LX = {}; LXA = {}; TC = {}; BC = {}; RUNC = {}; AC = {}; DX = {}; CC = {}; UC = {}; CTX = []; PRIM = null; NEXTB = 0; var s = STAT, now = Date.now();
    if (s && s.type && s.type !== "operationeel" && s.type !== "informatie" && !((s.until && now > s.until && !s.rec) || (s.rec && now > s.norm))) {
      /* meerdere stations (ats): elk station een eigen context met hetzelfde soort, gevolg en tijdvenster; de eerste is de hoofdstoring */
      var AT = ats(s); if (AT.length > 1) AT.forEach(function (id, k) { var c = mkCtx(Object.assign({}, s, { at: id })); if (!k) PRIM = c; CTX.push(c); }); else { PRIM = mkCtx(s); CTX.push(PRIM); } }
    (NET.plan || []).concat(meer()).forEach(function (p) {
      if (!p || p.type === "info" || !(+p.until > now - 2 * 864e5) || !(+p.from < +p.until)) return; var c = mkCtx(planStat(p)); CTX.push(c); /* informatie: alleen een bericht, geen gevolgen voor treinen */
      if (!PRIM && +p.from <= now && now < +p.until) PRIM = c;
      [+p.from, +p.until].forEach(function (b) { if (b > now && (!NEXTB || b < NEXTB)) NEXTB = b; });
    });
    nbList(NET).forEach(function (x) { var c = mkCtx({ type: "nacht", nb: x.id, plan: "nb:" + x.id, nl: "", fr: "", ln: x.ln || [], dis: [], hsl: [], inw: nbTest(x) }); CTX.push(c); });
    ctxUse(PRIM);
  }
  function disOn() {
    if (INCTX) return DIS;
    var now = Date.now(), P = PRIM && PRIM.D;
    if ((P && ((P.until && now > P.until) || (P.rec && now > P.norm))) || (NEXTB && now > NEXTB)) disCalc();
    return DIS;
  }
  /* valt het stuk tussen halte a en b van lijn l uit? (zonder tijd) */
  function legHit(l, a, b) {
    var D = INCTX ? DIS : disOn(); if (!D) return false; var k = (l._nx ? "x:" : "") + l.id + "|" + a + "|" + b; if (LX[k] != null) return LX[k];
    var lines = D.ln && D.ln.length ? D.ln : null, hasT = (D.dis && D.dis.length) || (D.hsl && D.hsl.length), res = false;
    if (D.type === "nacht") return (LX[k] = !lines || lines.indexOf(l.id) >= 0 || (!!l.of && lines.indexOf(l.of.id) >= 0)); /* nachtonderbreking: in het venster (from tot until) rijdt niets, ook geen nachttreinen */
    if (!lines || lines.indexOf(l.id) >= 0) {
      if (!hasT) res = D.type === "staking" || !!lines; /* geen traject: staking treft alles, de andere soorten alleen de gekozen treinseries */
      else { useType(tyOf(l)); var r = route(a, b); useType(null); var p = r ? r.path : [a, b]; for (var i = 1; i < p.length; i++) if (DSEG[segKey(p[i - 1], p[i])]) { res = true; break; } }
    }
    return (LX[k] = res);
  }
  function inWin(t) { var D = DIS; if (D && D.inw) return D.inw(t); return !!D && t >= (D.from || D.t || 0) - 6e4 && (D.rec ? t < D.norm : (!D.until || t < D.until)); }
  /* afbouwfase na een storing: wat gebeurt er met een rit die op tijd t (ms) het getroffen stuk op zou gaan?
     uitval-storingen: tot 40% van de afbouwtijd blijft hij geannuleerd, daarna vertraging die afloopt van 10 min naar 0.
     vertraging-storingen: de vertraging loopt lineair af naar 0 bij "norm". Geeft {cx} of {dl} of null. */
  function recState(t) { var D = DIS; if (!D || !D.rec || t < D.end) return null; var R = D.norm - D.end, f = (t - D.end) / R; if (f >= 1) return { dl: 0 };
    if (D.mode === "vt") return { dl: Math.round((+D.dl || 10) * (1 - f)) };
    if (f < 0.4) return { cx: 1 }; return { dl: Math.round(10 * (1 - (f - 0.4) / 0.6)) }; }
  /* spoorpunten (NET.wp): knooppunten van het spoor zonder station; wel in de index voor routes en tekenen, niet in de stationslijst */
  function reindex() { IDX = {}; NET.st.forEach(function (s) { IDX[s.id] = s; }); (NET.wp || []).forEach(function (w) { w.wp = 1; IDX[w.id] = w; }); nxIdx(); }
  /* laden, 60 s bewaard in de sessie zodat niet elke pagina opnieuw vraagt */
  function loadDis() { return fetch(API + "?hsstatus=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { setDis(j && j.status); return STAT; }).catch(function () { return STAT; }); }
  function load(force) { var d = loadDis(); return loadNet(force).then(function (n) { return d.then(function () { disCalc(); return n; }); }); }
  function loadNet(force) {
    if (!force) { try { var c = JSON.parse(sessionStorage.getItem("hsnet_c") || "null"); if (c && Date.now() - c.t < 6e4) return Promise.resolve(use(c.net)); } catch (e) {} }
    return fetch(API + "?hsnet=1", { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      if (!j.ok) throw 0; var n = j.net || {}; n = { st: n.st || [], sp: n.sp || [], ln: n.ln || [], poi: n.poi || [], wp: n.wp || [], plan: n.plan || [], cal: n.cal || [], nb: n.nb || [], sn: n.sn || [], sx: n.sx || [], td: n.td || [], snet: n.snet || [], fl: n.fl || [], nx: n.nx || null, cfg: n.cfg || {}, rev: n.rev || "" };
      try { fixNet(n); } catch (e) {}
      try { sessionStorage.setItem("hsnet_c", JSON.stringify({ t: Date.now(), net: n })); } catch (e) {}
      return use(n);
    });
  }
  function st(id) { var s = IDX[id]; if (!s) { reindex(); s = IDX[id]; } return s || null; }
  function line(id, d) { var A = lineSet(d); for (var a = 0; a < A.length; a++) if (A[a].id === id) return A[a]; for (var i = 0; i < NET.ln.length; i++) if (NET.ln[i].id === id) return NET.ln[i]; for (var k = 0; k < SXL.length; k++) if (SXL[k].id === id) return SXL[k]; for (var w = 0; w < WL.length; w++) if (WL[w].id === id) return WL[w]; return null; }
  function name(s, fr) { return s ? (fr ? (s.nf || s.n) : s.n) : "?"; }
  /* hogesnelheidstreinen (categorie HS) heten HST in het Nederlands en TGV in het Frans; opgeslagen blijft "HS" */
  function catTx(c, fr) { return c === "HS" ? (fr ? "TGV" : "HST") : (c || ""); } /* "S" = S-trein (regionaal net, eigen logo) */
  /* regionale dochter: merknaam voor een regionale lijn (l.reg) op een station in een gewest dat het merk rijdt.
     NL-gewest: alleen de NL-naam, Franse gewest: alleen de FR-naam, Rutledge: taal van het bord. Anders null (= HS). */
  /* gewesten: naam NL/FR (+ eigen naam) en de taal op de borden. l: "nl" | "fr" | "de" | null (= taal van het bord).
     Adlersteen: geen vaste taal meer, elk bord kiest zelf (NL, FR of DE). Instelbaar via NET.cfg.gwc[naam].l in HS-net → Instellingen. */
  var GWDEF = { "Nederlands-Vlaamse": { nl: "Nederlands-Vlaams gewest", fr: "Région néerlandophone-flamande", l: null },
    "Française": { nl: "Frans gewest", fr: "Région française", l: null }, "Rutledge": { nl: "Rutledge", fr: "Rutledge", l: null },
    "Adlersteen": { nl: "Adlersteen Hoofdstad Gewest", fr: "Région de la capitale d’Adlersteen", l: null },
    "Süd-Hoggynesien": { nl: "Zuid-Hoggynesië", fr: "Hoggynésie du Sud", own: "Süd-Hoggynesien", l: "de" },
    "Hoggynésie du Nord": { nl: "Noord-Hoggynesië", fr: "Hoggynésie du Nord", l: "fr" } };
  function gwInfo(k) { var d = GWDEF[k] || { nl: k, fr: k, l: null }, c = NET && NET.cfg && NET.cfg.gwc && NET.cfg.gwc[k] || {}, o = Object.assign({}, d);
    if (!d.lock && c.l !== undefined) o.l = /^(nl|fr|de)$/.test(c.l) ? c.l : null; if (c.nl) o.nl = c.nl; if (c.fr) o.fr = c.fr; o.k = k; return o; }
  /* sneeuw op de borden (NET.sn): hoeveel sneeuw (1 een beetje, 2 flink, 3 storm) op dit station en dit soort bord ("big" of "dm") op dit moment, of 0. Alleen beeld. */
  function snowAt(stId, when, kind) { var t = when ? +when : Date.now(), s = st(stId), q = 0;
    (NET && NET.sn || []).forEach(function (x) { var a = new Date(x.a).getTime(), z = new Date(x.z).getTime(); if (!(a <= t && t < z)) return;
      if (x.b && x.b !== "both" && kind && x.b !== kind) return;
      if (x.w === "gw" && !(s && s.gw && (x.ids || []).indexOf(s.gw) >= 0)) return; if (x.w === "st" && (x.ids || []).indexOf(stId) < 0) return;
      q = Math.max(q, +x.q || 2); }); return q; }
  function gwLang(stId) { var s = st(stId); return s && s.gw ? gwInfo(s.gw).l : null; }
  function brand(l, stId, fr) { var R = NET && NET.cfg && NET.cfg.rm; if (!R || !l || !l.reg || l.bus || !R.n) return null;
    var s = st(stId), gw = s && s.gw; if (!gw || !R.g || R.g[gw] !== "rm") return null;
    var gl = gwInfo(gw).l, n = gw === "Française" || gl === "fr" ? (R.nf || R.n) : gw === "Nederlands-Vlaamse" || gl === "nl" || gl === "de" ? R.n : (fr ? (R.nf || R.n) : R.n);
    return { n: n, col: R.col || "#2bb39a", gw: gw }; }
  function lab(l, fr) { return l.bus ? "Bus" : catTx(l.cat, fr) + (l.nr ? " " + l.nr : ""); }
  function scale() { return +NET.cfg.scale || 3; }
  function km(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) * scale(); }
  function segKey(a, b) { return a < b ? a + "|" + b : b + "|" + a; }
  /* ---------- lijnen als doorlopende bundels over het spoor ----------
     chains: [{id, ids:[stations], tags:[per spoorstuk]}], tag "miss" = geen spoor (recht, zonder baan).
     Elke lijn krijgt per spoorstuk een vaste baan; de kant hangt aan de kaartrichting, zodat lijnen niet van kant wisselen.
     Uit: [{id, tag, xy:[[x,y],…]}] met nette hoeken (snijpunt van de verschoven stukken). */
  /* Lijnen die over hetzelfde spoor rijden naast elkaar (rond het spoor gecentreerd). Elke lijn houdt door een station heen dezelfde
     plek in de bundel (zoals op een metrokaart): de volgorde wordt vanaf het drukste stuk spoor doorgegeven naar de aansluitende stukken,
     en de zijkant volgt een vaste richting per stuk (laag → hoog id), zodat lijnen bij een station niet van kant wisselen of kruisen. */
  function bundle(chains, gap, cap) { /* cap (optioneel): maximale breedte van een bundel, dan liggen de lijnen dichter op elkaar (één "kabel") */
    var use = {}, out = [], SGE = {}, NB = {}, RK = {};
    chains.forEach(function (c, ci) { RK[c.id] = ci; for (var j = 1; j < c.ids.length; j++) { if (c.tags[j - 1] === "miss") continue; var a0 = c.ids[j - 1], b0 = c.ids[j], k0 = segKey(a0, b0);
      if (!SGE[k0]) { SGE[k0] = a0 < b0 ? { a: a0, b: b0 } : { a: b0, b: a0 }; (NB[a0] = NB[a0] || []).push(k0); (NB[b0] = NB[b0] || []).push(k0); } } });
    chains.forEach(function (c) { for (var j = 1; j < c.ids.length; j++) { if (c.tags[j - 1] === "miss") continue; var k = segKey(c.ids[j - 1], c.ids[j]); (use[k] = use[k] || []); if (use[k].indexOf(c.id) < 0) use[k].push(c.id); } });
    var ORD = {}, byRk = function (x, y) { return RK[x] - RK[y]; };
    var LX = function (k, X) { var o = ORD[k].slice(); return SGE[k].a === X ? o : o.reverse(); }; /* volgorde van links naar rechts, gezien vanaf X het stuk op */
    Object.keys(use).sort(function (x, y) { return use[y].length - use[x].length || (x < y ? -1 : 1); }).forEach(function (k0) {
      if (ORD[k0]) return; ORD[k0] = use[k0].slice().sort(byRk); var Q = [k0];
      while (Q.length) { var k = Q.shift(); [SGE[k].a, SGE[k].b].forEach(function (X) { (NB[X] || []).forEach(function (k2) {
        if (ORD[k2] || !use[k2]) return; var L2 = use[k2], ref = LX(k, X).reverse().filter(function (id) { return L2.indexOf(id) >= 0; });
        var rest = L2.filter(function (id) { return ref.indexOf(id) < 0; }).sort(byRk), want = ref.concat(rest);
        ORD[k2] = SGE[k2].a === X ? want : want.reverse(); Q.push(k2); }); }); }
    });
    chains.forEach(function (c) {
      var subs = [], cur = null;
      for (var j = 1; j < c.ids.length; j++) {
        var a = c.ids[j - 1], b = c.ids[j], t = c.tags[j - 1], A = st(a), B = st(b); if (!A || !B) { cur = null; continue; }
        if (t === "miss") { out.push({ id: c.id, tag: t, xy: [[A.x, A.y], [B.x, B.y]] }); cur = null; continue; }
        if (!cur || (cur.ids.length >= 2 && cur.ids[cur.ids.length - 2] === b)) { cur = { ids: [a], tags: [] }; subs.push(cur); }
        cur.ids.push(b); cur.tags.push(t);
      }
      subs.forEach(function (s) {
        var S = [];
        for (var i = 1; i < s.ids.length; i++) {
          var A = st(s.ids[i - 1]), B = st(s.ids[i]), kk = segKey(A.id, B.id), arr = ORD[kk] || use[kk] || [c.id], n = arr.length, g = cap != null && n > 1 ? Math.min(gap, cap / (n - 1)) : gap, o = (arr.indexOf(c.id) - (n - 1) / 2) * g,
            dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, sg = SGE[kk] && SGE[kk].a !== A.id ? -1 : 1, nx = -dy / L * o * sg, ny = dx / L * o * sg;
          S.push({ p: [A.x + nx, A.y + ny], q: [B.x + nx, B.y + ny], d: [dx, dy] });
        }
        var V = [[S[0].p]];
        for (i = 1; i < S.length; i++) {
          var u = S[i - 1], v = S[i], den = u.d[0] * v.d[1] - u.d[1] * v.d[0], X = null;
          if (Math.abs(den) > 1e-9) { var t2 = ((v.p[0] - u.p[0]) * v.d[1] - (v.p[1] - u.p[1]) * v.d[0]) / den; X = [u.p[0] + u.d[0] * t2, u.p[1] + u.d[1] * t2]; }
          var M = st(s.ids[i]); V.push(X && Math.hypot(X[0] - M.x, X[1] - M.y) <= gap * 4 + 1e-6 ? [X] : [u.q, v.p]);
        }
        V.push([S[S.length - 1].q]);
        var i0 = 0;
        for (i = 1; i <= S.length; i++) {
          if (i < S.length && s.tags[i] === s.tags[i0]) continue;
          var xy = [V[i0][V[i0].length - 1]];
          for (var m = i0 + 1; m < i; m++) xy = xy.concat(V[m]);
          xy.push(V[i][0]); out.push({ id: c.id, tag: s.tags[i0], xy: xy }); i0 = i;
        }
      });
    });
    return out;
  }
  /* treintypes (zelfde als in de HS DMI): max. snelheid, netspanningen en beveiliging die het type aankan */
  var TYPES = {
    icng: { n: "ICNG 5", v: 200, e: ["25", "3"], p: ["hcts", "htc"], rt: 5, mk: "Alstom (Coradia Stream)", real: "NS ICNG, 5-bak" },
    icng8: { n: "ICNG 8", v: 200, e: ["25", "3"], p: ["hcts", "htc"], rt: 8, mk: "Alstom (Coradia Stream)", real: "NS ICNG, 8-bak" },
    tgvr: { n: "TGV Réseau", v: 320, e: ["25", "3"], p: ["hcts", "htc"], rt: 8 }, /* rt = aantal rijtuigen (tussen de twee motorwagens) */
    tgvd: { n: "TGV Duplex", v: 320, e: ["25", "3"], p: ["hcts", "htc"], rt: 8 },
    /* eigen HS-ontwerp (fictief): hogesnelheidstrein voor lange afstanden; haalt 450 km/u alleen op HSL die daarvoor is ingesteld */
    nimbus: { n: "Nimbus TGV", v: 450, e: ["25", "3"], p: ["hcts", "htc"], mk: "HS (eigen ontwerp)", real: "fictief, geen echte trein", fict: 1, rt: 8, maxU: 2 }, /* 8 rijtuigen per stel, hoogstens 2 stellen gekoppeld (16 rijtuigen) */
    icmm: { n: "ICMm", v: 140, e: ["3"], p: ["htc"] },
    /* echte treinen met hun echte specificaties (bronnen: Stadler, Siemens, CAF, NMBS, Railway Gazette), omgebouwd ("retrofit")
       naar het HS-systeem: elektrisch materieel kan op 25 kV AC en 3 kV DC rijden. Sprinters (SLT, SNG, FLIRT) hebben alleen HTC en
       mogen niet op de HSL (nohsl); de MR08 heeft HCTS en mag op de HSL, met zijn eigen 160 km/u.
       "0" = niet-geëlektrificeerd spoor: alleen diesel- en bimodale treinen (GTW, WINK) kunnen daar rijden; GTW en WINK hebben alleen HTC (geen HCTS) en mogen niet op de HSL (nohsl). */
    mr08: { n: "MR08 (Desiro ML)", v: 160, e: ["25", "3"], p: ["hcts", "htc"], mk: "Siemens", real: "NMBS AM08, 3-delig, origineel 3 kV DC (08501–08595 ook 25 kV AC)", hs: 1 },
    mr80: { n: "MR80 (Break)", v: 160, e: ["3"], p: ["hcts", "htc"], nohsl: 1, kw: 1420, mk: "BN / ACEC", real: "NMBS AM80, 3-delig, 3 kV DC, echt ETCS (HCTS in HS)", hs: 1 },
    slt: { n: "SLT (Sprinter Lighttrain)", v: 160, e: ["25", "3"], p: ["htc"], nohsl: 1, mk: "Bombardier / Siemens", seats: "232 (4-delig) / 344 (6-delig)", real: "NS 2400/2600, origineel 1,5 kV DC", hs: 1 },
    sng: { n: "SNG (Sprinter Nieuwe Generatie)", v: 160, e: ["25", "3"], p: ["htc"], nohsl: 1, mk: "CAF (Civity)", real: "NS 2300/2700, 3- en 4-delig, origineel 1,5 kV DC", hs: 1 },
    flirt: { n: "FLIRT 3 (NS)", v: 160, e: ["25", "3"], p: ["htc"], nohsl: 1, mk: "Stadler", real: "NS 2200/2500, 3- en 4-delig, origineel 1,5 kV DC", hs: 1 },
    gtw26: { n: "GTW 2/6", v: 140, e: ["0", "25", "3"], p: ["htc"], nohsl: 1, kw: 600, mk: "Stadler", seats: "115", dsl: 1, real: "Arriva, 2-delig, diesel-elektrisch", hs: 1 },
    gtw28: { n: "GTW 2/8", v: 140, e: ["0", "25", "3"], p: ["htc"], nohsl: 1, kw: 600, mk: "Stadler", seats: "178", dsl: 1, real: "Arriva, 3-delig, diesel-elektrisch", hs: 1 },
    wink: { n: "WINK", v: 140, e: ["0", "25", "3"], p: ["htc"], nohsl: 1, kw: 1000, mk: "Stadler", seats: "135 + 16 klapstoelen", dsl: 2, real: "Arriva, 2-delig, HVO-diesel + batterij + pantograaf", hs: 1 },
    /* push-pull: locomotief + rijtuigen met stuurstand (rijtuigsoort en aantal kies je per lijn, zie RTG). De trein rijdt altijd de snelheid
       van de loc; spanning en beveiliging zijn die van de loc. Alle locs omgebouwd naar het HS-systeem: 25 kV AC + 3 kV DC, HCTS + HTC. */
    vectron: { n: "Vectron", v: 200, e: ["25", "3"], p: ["hcts", "htc"], loc: 1, maxU: 1, kw: 6400, mk: "Siemens", real: "Vectron MS, 6,4 MW, 160/200 km/u (230 km/u als optie)", hs: 1 },
    traxx: { n: "TRAXX (186)", v: 160, e: ["25", "3"], p: ["hcts", "htc"], loc: 1, maxU: 1, kw: 5600, mk: "Bombardier (nu Alstom)", real: "NS 186 / NMBS 28, TRAXX F140 MS, 5,6 MW, 160 km/u op de HSL", hs: 1 },
    hle18: { n: "HLE 18", v: 200, e: ["25", "3"], p: ["hcts", "htc"], loc: 1, maxU: 1, kw: 6000, mk: "Siemens (EuroSprinter ES60U3)", real: "NMBS HLE 18, 25 kV AC + 3 kV DC, 6 MW", hs: 1 }
  };
  /* rijtuigen voor push-pull, altijd met stuurstandrijtuig aan het eind; v = echte maximumsnelheid (alleen ter info: de trein volgt de loc) */
  var RTG = {
    icrm: { n: "ICRm", v: 160, dd: 0, st: "ICRm-stuurstand (Bfmhs)", mk: "Talbot / NS", real: "NS ICR(m), enkeldeks, Benelux-trein, 160 km/u", def: 7 },
    ddar: { n: "DD-AR / DDZ", v: 160, dd: 1, st: "stuurstand Bvk", mk: "Talbot (later Bombardier)", real: "NS dubbeldeks, oorspronkelijk DD-AR met loc 1700 en stuurstand", def: 4 },
    m6: { n: "M6", v: 160, dd: 1, st: "stuurstand Bx", mk: "Bombardier / Alstom", real: "NMBS M6 dubbeldeks, 160 km/u", def: 6 },
    m7: { n: "M7", v: 200, dd: 1, st: "stuurstand Bx", mk: "Alstom (Bombardier)", real: "NMBS M7 dubbeldeks, 200 km/u, koppelbaar met M6", def: 6 },
    viaggio: { n: "Viaggio Comfort", v: 230, dd: 0, st: "stuurwagen (Railjet)", mk: "Siemens", real: "Siemens Viaggio Comfort (Railjet), 230 km/u met stuurwagen", def: 7 }
  };
  /* materieel van een lijn of extra rit: één soort (mt, mtn stuks) of twee gekoppelde soorten (mt + mt2), bijv. ICNG 8 + ICNG 5.
     Gekoppeld rijdt de trein met de laagste snelheid en alleen waar beide soorten mogen (spanning, beveiliging, HSL). */
  var TYC = {};
  function tyOf(o) {
    var A = o && TYPES[o.mt]; if (!A) return null;
    if (A.loc) { var Rr = RTG[o.rtt] || RTG.icrm, nr = Math.max(2, Math.min(14, +o.rtn || Rr.def)), kl = "loc|" + o.mt + "|" + (RTG[o.rtt] ? o.rtt : "icrm") + "|" + nr; if (TYC[kl]) return TYC[kl];
      var C = {}; for (var q in A) C[q] = A[q];
      C.n = A.n + " + " + nr + "× " + Rr.n; C.rt = nr; C.pp = 1; C.rtt = RTG[o.rtt] ? o.rtt : "icrm"; C.mk = A.mk + " + " + Rr.mk;
      C.real = A.real + " · " + nr + " rijtuigen " + Rr.real + ", met " + Rr.st; return (TYC[kl] = C); } var B = o.mt2 && TYPES[o.mt2]; if (!B || B === A) return A; var k = o.mt + "+" + o.mt2; if (TYC[k]) return TYC[k];
    if (B.loc) B = tyOf({ mt: o.mt2 }); /* een loc koppelen gaat niet (maxU 1), maar voor de zekerheid */
    var both = function (x, y) { return (x || []).filter(function (v) { return (y || []).indexOf(v) >= 0; }); };
    return (TYC[k] = { n: A.n + " + " + B.n, v: Math.min(A.v, B.v), e: both(A.e, B.e), p: both(A.p, B.p), nohsl: A.nohsl || B.nohsl ? 1 : 0, dsl: A.dsl && B.dsl ? Math.min(A.dsl, B.dsl) : 0, combo: [o.mt, o.mt2] });
  }
  var VCAP = 0; /* tijdelijke snelheidsgrens van het treintype bij het rekenen */
  var NOH = 0;  /* tijdelijk: treintype mag niet op de HSL (sprinters, MR80), dan rijdt de route over gewoon spoor als dat kan */
  function useType(T) { VCAP = T ? T.v : 0; NOH = T && T.nohsl ? 1 : 0; }
  function segMin(sg) { var a = st(sg.a), b = st(sg.b); if (!a || !b) return 0; var v = sg.v || (sg.t === "hsl" ? 300 : 160); if (VCAP) v = Math.min(v, VCAP); return km(a, b) / (v * 0.82) * 60; }
  /* snelste route over het spoor (Dijkstra) */
  function route(a, b) {
    var ck = a + "|" + b + "|" + VCAP + "|" + NOH; if (RC[ck] !== undefined) return RC[ck];
    var r = routeRaw(a, b);
    if (!r && NOH) { NOH = 0; r = routeRaw(a, b); NOH = 1; } /* geen weg zonder HSL: dan toch over de HSL (de editor waarschuwt) */
    return (RC[ck] = r);
  }
  function routeRaw(a, b) {
    var D = {}, P = {}, Q = [a], seen = {}; D[a] = 0;
    while (Q.length) {
      Q.sort(function (x, y) { return D[x] - D[y]; }); var u = Q.shift(); if (seen[u]) continue; seen[u] = 1; if (u === b) break;
      NET.sp.forEach(function (sg) { if (NOH && sg.t === "hsl") return; var v = sg.a === u ? sg.b : sg.b === u ? sg.a : null; if (!v || seen[v]) return; var d = D[u] + segMin(sg); if (D[v] == null || d < D[v]) { D[v] = d; P[v] = u; Q.push(v); } });
    }
    if (D[b] == null) return null; var path = [b]; while (path[0] !== a) path.unshift(P[path[0]]);
    var dist = 0; for (var i = 1; i < path.length; i++) dist += km(st(path[i - 1]), st(path[i]));
    return { min: D[b], path: path, km: dist };
  }
  /* snelste route die station ex mijdt (omleiden bij een storing op één station) */
  /* ---------- HSL/LGV-lijnen: HSL-spoorstukken in genummerde groepen (HSL 1, 2, 3 …) ----------
     Een spoorstuk met een eigen nummer (sg.hn) hoort bij die HSL; stukken zonder nummer worden per aaneengesloten deel
     automatisch genummerd (na het hoogste eigen nummer, van west naar oost). */
  function hslGroups() {
    var G = {}, named = 0, rest = [];
    NET.sp.forEach(function (sg) { if (sg.t !== "hsl") return; if (sg.hn) { (G[sg.hn] || (G[sg.hn] = [])).push(sg); var v = parseInt(sg.hn, 10); if (!isNaN(v)) named = Math.max(named, v); } else rest.push(sg); });
    var seen = {}, comps = [];
    rest.forEach(function (sg) { if (seen[sg.id]) return; var C = [], Q = [sg]; seen[sg.id] = 1;
      while (Q.length) { var g = Q.pop(); C.push(g); rest.forEach(function (h) { if (!seen[h.id] && (h.a === g.a || h.a === g.b || h.b === g.a || h.b === g.b)) { seen[h.id] = 1; Q.push(h); } }); }
      comps.push(C); });
    var xOf = function (C) { return Math.min.apply(0, C.map(function (g) { var A = st(g.a), B = st(g.b); return Math.min(A ? A.x : 0, B ? B.x : 0); })); };
    comps.sort(function (a, b) { return xOf(a) - xOf(b); }).forEach(function (C) { var n = String(++named); while (G[n]) n = String(++named); G[n] = C; C.auto = 1; });
    return Object.keys(G).sort(function (a, b) { return (parseInt(a, 10) || 1e9) - (parseInt(b, 10) || 1e9) || (a < b ? -1 : 1); }).map(function (n) {
      var S = {}; G[n].forEach(function (g) { S[g.a] = 1; S[g.b] = 1; }); return { n: n, auto: !!G[n].auto, segs: G[n].map(function (g) { return g.id; }), st: Object.keys(S) }; });
  }
  /* naam van een HSL: HSL-nummer -> {a, b} (twee HS-stations) of {nl, fr} (eigen naam) uit NET.cfg.hsl; anders rekent HS Net zelf de
     twee uiterste HS-stations uit. Een eind op een spoorpunt telt als het dichtstbijzijnde HS-station langs het andere spoor. */
  function hslEnds(g) {
    var inG = {}, deg = {}, adj = {}; g.segs.forEach(function (id) { inG[id] = 1; });
    NET.sp.forEach(function (s) { var A = st(s.a), B = st(s.b); if (!A || !B) return;
      if (inG[s.id]) { deg[s.a] = (deg[s.a] || 0) + 1; deg[s.b] = (deg[s.b] || 0) + 1; return; }
      var d = km(A, B); (adj[s.a] || (adj[s.a] = [])).push([s.b, d]); (adj[s.b] || (adj[s.b] = [])).push([s.a, d]); });
    var near = function (id) { /* dichtstbijzijnde station, niet over deze HSL zelf */
      var D = {}, done = {}, Q = [id]; D[id] = 0;
      while (Q.length) { Q.sort(function (x, y) { return D[x] - D[y]; }); var u = Q.shift(); if (done[u]) continue; done[u] = 1; var s = st(u); if (s && !s.wp) return s;
        (adj[u] || []).forEach(function (e) { var v = D[u] + e[1]; if (D[e[0]] == null || v < D[e[0]]) { D[e[0]] = v; Q.push(e[0]); } }); }
      return null; };
    var C = []; Object.keys(deg).forEach(function (id) { var s = st(id); if (!s) return; if (!s.wp) C.push([s, s]); else if (deg[id] === 1) { var q = near(id); if (q) C.push([q, s]); } });
    var best = null, bd = -1; C.forEach(function (x, i) { C.slice(i + 1).forEach(function (y) { if (x[0].id === y[0].id) return; var d = Math.hypot(x[1].x - y[1].x, x[1].y - y[1].y); if (d > bd) { bd = d; best = [x[0], y[0]]; } }); });
    if (!best) return null;
    return (+best[1].sp || 0) > (+best[0].sp || 0) ? [best[1].id, best[0].id] : [best[0].id, best[1].id]; /* het grootste station eerst */
  }
  var HNC = { k: "", v: {} };
  /* alle HSL-namen: {nummer: {nl, fr, a, b, own}}; bewaard tot het spoor, de stations of de namen veranderen */
  function hslNames() {
    var cf = (NET.cfg && NET.cfg.hsl) || {}, k = NET.sp.map(function (s) { return s.id + s.a + s.b + (s.t === "hsl" ? "h" + (s.hn || "") : ""); }).join() + NET.st.map(function (s) { return s.id + s.n + s.nf + s.sp + s.x + s.y; }).join() + JSON.stringify(cf);
    if (HNC.k === k) return HNC.v;
    var V = {}, seen = {}, G = hslGroups(), sh = function (id, fr) { return name(st(id), fr).replace(/ (Centraal|Centrale|Central|Hbf|Hauptbahnhof)$/i, ""); };
    G.forEach(function (g) {
      var c = cf[g.n] || {}, e = c.a && c.b && st(c.a) && st(c.b) ? [c.a, c.b] : hslEnds(g), o = { a: e ? e[0] : "", b: e ? e[1] : "", own: c.nl || c.fr ? 2 : c.a && c.b ? 1 : 0 };
      ["nl", "fr"].forEach(function (l) { o[l] = c[l] || c[l === "nl" ? "fr" : "nl"] || (e ? sh(e[0], l === "fr") + " – " + sh(e[1], l === "fr") : ""); });
      V[g.n] = o; if (o.nl) (seen[o.nl] || (seen[o.nl] = [])).push(g.n);
    });
    Object.keys(seen).forEach(function (q) { if (seen[q].length > 1) seen[q].forEach(function (n) { V[n].nl = n + " " + V[n].nl; V[n].fr = n + " " + V[n].fr; }); }); /* twee keer dezelfde naam: nummer ervoor */
    HNC = { k: k, v: V }; return V;
  }
  function hslName(n, fr) { var o = hslNames()[n]; return (fr ? "LGV " : "HSL ") + ((o && o[fr ? "fr" : "nl"]) || n); }
  /* kortste route zonder de gesloten spoorstukken (DSEG) van de storing die nu wordt toegepast */
  function routeAvoidSegs(a, b) {
    var D = {}, P = {}, Q = [a], seen = {}; D[a] = 0;
    while (Q.length) {
      Q.sort(function (x, y) { return D[x] - D[y]; }); var u = Q.shift(); if (seen[u]) continue; seen[u] = 1; if (u === b) break;
      NET.sp.forEach(function (sg) { if (NOH && sg.t === "hsl") return; if (DSEG[segKey(sg.a, sg.b)]) return; var v = sg.a === u ? sg.b : sg.b === u ? sg.a : null; if (!v || seen[v]) return; var d = D[u] + segMin(sg); if (D[v] == null || d < D[v]) { D[v] = d; P[v] = u; Q.push(v); } });
    }
    if (D[b] == null) return null; var path = [b]; while (path[0] !== a) path.unshift(P[path[0]]); return { min: D[b], path: path };
  }
  function routeAvoid(a, b, ex) {
    var D = {}, P = {}, Q = [a], seen = {}; D[a] = 0; seen[ex] = 1;
    while (Q.length) {
      Q.sort(function (x, y) { return D[x] - D[y]; }); var u = Q.shift(); if (seen[u]) continue; seen[u] = 1; if (u === b) break;
      NET.sp.forEach(function (sg) { if (NOH && sg.t === "hsl") return; var v = sg.a === u ? sg.b : sg.b === u ? sg.a : null; if (!v || seen[v]) return; var d = D[u] + segMin(sg); if (D[v] == null || d < D[v]) { D[v] = d; P[v] = u; Q.push(v); } });
    }
    if (D[b] == null) return null; var path = [b]; while (path[0] !== a) path.unshift(P[path[0]]); return { min: D[b], path: path };
  }
  function autoMin(a, b) { var A = st(a), B = st(b); if (!A || !B || A.ext || B.ext) return null; var r = route(a, b); var m = r ? r.min : km(A, B) * 1.25 / 110 * 60; return Math.max(2, Math.round(m + 1.5)); }
  function legMin(l, i) { var x = l.stops[i]; if (i === 0) return 0; if (x.rt != null && x.rt !== "") return +x.rt; useType(tyOf(l)); var a = autoMin(l.stops[i - 1].s, x.s); useType(null); return a == null ? 10 : a; }
  function dwell(l, i) { var x = l.stops[i], d = x.dw != null && x.dw !== "" ? Math.max(0, +x.dw) : 1; if (!l.wing) wingsOf(l).forEach(function (v) { if (v.at === x.s) d = Math.max(d, +v.kt || +(l.vl && l.vl.kt) || 4); }); /* afkoppelen/koppelen kost tijd */ return d; }
  /* alle takken van een lijn: l.vl (eerste tak) en l.vlx (tweede, derde en vierde tak) */
  function wingsOf(l) { return [l.vl].concat(l.vlx || []).filter(function (v) { return v && v.at && v.stops && v.stops.length; }).slice(0, 4); }
  function legKm(l, i) { var a = st(l.stops[i - 1].s), b = st(l.stops[i].s); if (!a || !b) return 0; useType(tyOf(l)); var r = route(a.id, b.id); useType(null); return r ? r.km : km(a, b) * 1.2; }

  function mins(s) { var x = /^(\d{1,2}):(\d{2})$/.exec(s || ""); return x ? +x[1] * 60 + +x[2] : null; }
  function dayStart(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  /* een kalenderdag verder of terug (een dag duurt niet altijd 24 uur: zomer- en wintertijd) */
  function addDay(d, n) { var x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate() + n); }
  /* bijzondere dagen (NET.cal): per datum een andere dienst. t: "wk" werkdagdienst, "we" weekenddienst, "x" geen treinen;
     x2: extra treinen (dubbele frequentie) voor de gekozen lijnen (leeg = alle);
     h0/h1 ("HH:MM", optioneel): de bijzondere dienst geldt alleen voor ritten die tussen h0 en h1 vertrekken, daarbuiten rijdt de gewone dienst;
     d2 (optioneel): laatste datum; dan loopt het door van d om h0 tot d2 om h1 (de dagen ertussen helemaal) */
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function calAt(date) { var k = ymd(date); return (NET.cal || []).filter(function (c) { return c && (c.d === k || (c.d2 && c.d2 > c.d && k > c.d && k <= c.d2)); })[0] || null; }
  function calLine(c, l) { return !!c && (!c.ln || !c.ln.length || c.ln.indexOf(l.id) >= 0); }
  function calWin(c, date) { if (!c) return null; var a = mins(c.h0), b = mins(c.h1);
    if (c.d2 && c.d2 > c.d) { var k = ymd(date), f = k === c.d, l = k === c.d2; a = f && a != null ? a : 0; b = l && b != null ? b : 1440 * 2; return a <= 0 && b >= 1440 * 2 ? null : [a, b]; }
    if (a == null && b == null) return null; if (a == null) a = 0; if (b == null) b = 1440; if (b <= a) b += 1440; return [a, b]; }
  /* ---------- Nachtonderbreking (NET.nb): van … tot … rijdt er niets, ook geen trein die al onderweg is (die stopt op de eerstvolgende halte) ----------
     {id, n, on, rp: "" (één keer) | "w" (elke week), d, d2, wd: [0-6] (dag waarop hij begint), h0, h1, ln: [] = alles}. Eindtijd niet na begintijd = de volgende ochtend.
     Een bijzondere dag "Geen treinen" met een tijdvak en zonder gekozen lijnen telt ook als nachtonderbreking. */
  function dayAt(k, m, n) { return new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10) + (n || 0), 0, m).getTime(); }
  function nbList(net) {
    var L = (net && net.nb || []).filter(function (x) { return x && x.id && x.on !== 0 && mins(x.h0) != null && mins(x.h1) != null && (x.rp === "w" ? (x.wd || []).length : x.d); });
    return L.concat((net && net.cal || []).filter(function (c) { return c && c.t === "x" && c.d && (c.h0 || c.h1) && !(c.ln && c.ln.length); }).map(function (c) { var z = mins(c.h1) == null, m = c.d2 && c.d2 > c.d;
      return { id: "cal" + c.d, cal: 1, n: c.n || "", k: "o", r: /jaar.?wissel|oud.*nieuw|nieuwjaar/i.test(c.n || "") ? "nj" : c.n ? "eig" : "", rt: c.n || "", rp: "", d: c.d, d2: m ? c.d2 : "", h0: c.h0 || "00:00", h1: z ? "24:00" : c.h1, ln: [] }; }));
  }
  /* soort: "n" nachtonderbreking (gewone nacht) of "o" treindienst onderbroken (met een reden); niet gekozen: elke week = nacht, één keer = onderbroken */
  function nbKind(x) { return x.k === "n" || x.k === "o" ? x.k : x.rp === "w" ? "n" : "o"; }
  var NBR = { nj: ["Vanwege de jaarwisseling", "En raison du Nouvel An", "Wegen des Jahreswechsels"], fd: ["Vanwege de feestdag", "En raison du jour férié", "Wegen des Feiertags"],
    ev: ["Vanwege een evenement", "En raison d’un événement", "Wegen einer Veranstaltung"], st: ["Vanwege de storm", "En raison de la tempête", "Wegen des Sturms"] };
  /* reden als zin zonder punt; een eigen reden is er in het NL en eventueel FR, nooit een andere taal op het bord */
  function nbWhy(w, l) { var i = l === "fr" ? 1 : l === "de" ? 2 : 0, t = NBR[w.r] ? NBR[w.r][i] : w.r === "eig" ? (i === 0 ? w.rt : i === 1 ? w.rf : "") || "" : ""; t = t.trim().replace(/[.\s]+$/, ""); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ""; }
  /* groot op het bord, en de officiële naam (statusbalk) */
  function nbHd(w, l) { return w && w.k === "o" ? (l === "fr" ? "Aucun train" : l === "de" ? "Kein Zugverkehr" : "Geen treinverkeer") : nbNm(w, l); }
  function nbNm(w, l) { return w && w.k === "o" ? (l === "fr" ? "Service interrompu" : l === "de" ? "Zugverkehr unterbrochen" : "Treindienst onderbroken") : l === "fr" ? "Interruption de nuit" : l === "de" ? "Nachtunterbrechung" : "Nachtonderbreking"; }
  function nbIc(w) { return w && w.k === "o" ? (w.r === "nj" ? "🎆" : "⛔") : "🌙"; }
  function nbMin(h) { return h === "24:00" ? 1440 : mins(h); }
  /* de vensters [van, tot] (ms) van één regel die tussen t0 en t1 vallen */
  function nbWins(x, t0, t1) {
    var a = nbMin(x.h0), b = nbMin(x.h1), R = [];
    if (x.rp !== "w") { var f = dayAt(x.d, a), e = x.d2 && x.d2 > x.d ? dayAt(x.d2, b) : dayAt(x.d, b, b <= a ? 1 : 0); return e > t0 && f < t1 ? [[f, e]] : []; }
    for (var D = addDay(dayStart(new Date(t0)), -1); D.getTime() < t1; D = addDay(D, 1)) { var k = ymd(D); if ((x.wd || []).indexOf(D.getDay()) < 0 || (x.d && k < x.d) || (x.d2 && k > x.d2)) continue;
      var f2 = dayAt(k, a), e2 = dayAt(k, b, b <= a ? 1 : 0); if (e2 > t0 && f2 < t1) R.push([f2, e2]); }
    return R;
  }
  /* snelle toets per uurvak, want elke rit vraagt dit per halte */
  function nbTest(x) { var C = {}; return function (t) { var h = Math.floor(t / 36e5), W = C[h] || (C[h] = nbWins(x, h * 36e5, (h + 1) * 36e5)); for (var i = 0; i < W.length; i++) if (t >= W[i][0] && t < W[i][1]) return true; return false; }; }
  /* de nachtonderbreking van het hele net die nu loopt of als eerste komt (binnen een week): {from, to, n} of null. Vensters die op elkaar aansluiten zijn er één.
     stat (optioneel): de live status "nacht" telt mee. */
  function nbNext(net, now, stat) {
    var W = []; nbList(net).forEach(function (x) { if (x.ln && x.ln.length) return; nbWins(x, now - 2 * 864e5, now + 7 * 864e5).forEach(function (w) { W.push(nbKind(x) === "o" ? { from: w[0], to: w[1], n: x.n || "", k: "o", r: x.r || "", rt: x.rt || "", rf: x.rf || "" } : { from: w[0], to: w[1], n: x.n || "" }); }); });
    if (stat && stat.type === "nacht" && !stat.nb) { var f = +stat.from || +stat.t || now; W.push({ from: f, to: +stat.until || Math.max(f, now) + 12 * 36e5, n: "" }); }
    W.sort(function (p, q) { return p.from - q.from; }); var M = [];
    W.forEach(function (w) { var L = M[M.length - 1]; if (L && w.from <= L.to) { L.to = Math.max(L.to, w.to); L.n = L.n || w.n; if (w.k && !L.k) ["k", "r", "rt", "rf"].forEach(function (f) { L[f] = w[f]; }); } else M.push(w); });
    for (var i = 0; i < M.length; i++) if (M[i].to > now) return M[i]; return null;
  }
  /* loopt er nu een nachtonderbreking van het hele net? */
  function nbNow(now, net, stat) { now = now ? +now : Date.now(); var w = nbNext(net || NET, now, net ? stat : STAT); return w && w.from <= now ? w : null; }
  /* tekst bij een nachtonderbreking; off = verschil in ms met de kloktijd (Worker) */
  function nbTx(w, l, now) {
    now = now || Date.now(); var e = new Date(w.to), far = w.to - now > 864e5, hh = l === "fr" ? e.getHours() + "h" + String(e.getMinutes()).padStart(2, "0") : String(e.getHours()).padStart(2, "0") + ":" + String(e.getMinutes()).padStart(2, "0");
    var dt = far ? e.toLocaleDateString(l === "fr" ? "fr-BE" : l === "de" ? "de-DE" : "nl-NL", { weekday: "short", day: "numeric", month: "short" }) + " " : "";
    if (w.k === "o") { var y = nbWhy(w, l); y = y ? y + ". " : ""; return y + (l === "fr" ? "Les premiers trains circulent à partir de " + dt + hh + "." : l === "de" ? "Die ersten Züge fahren wieder ab " + dt + hh + " Uhr." : "De eerste treinen rijden weer vanaf " + dt + hh + "."); }
    return l === "fr" ? "Aucun train ne circule jusqu’à " + dt + hh + "." : l === "de" ? "Bis " + dt + hh + " Uhr fahren keine Züge." : "Er rijden geen treinen tot " + dt + hh + ".";
  }
  function pattern(l, date, plain) {
    var tt = l.tt || {}, c = plain ? null : calAt(date), we = date.getDay() === 0 || date.getDay() === 6;
    if (c && c.t && calLine(c, l)) { if (c.t === "x") return null; if (c.t === "we") return tt.we || tt.wk || null; if (c.t === "wk") return tt.wk || null; }
    return we && tt.we ? tt.we : tt.wk || null;
  }
  /* stopt rit k op halte i? hp: "" altijd, "e" ritten 0,2,4…, "o" ritten 1,3,5…, "n" nooit (doorrijden). Begin- en eindhalte altijd. */
  function stops(l, i, k) { var n = l.stops.length; if (i === 0 || i === n - 1) return true; var h = l.stops[i].hp || ""; return !h || (h === "e" ? k % 2 === 0 : h === "o" ? k % 2 === 1 : false); }
  /* aankomst/vertrek per halte (minuten na vertrek van de eerste halte), per richting; overgeslagen haltes: rijtijd telt door, geen stoptijd */
  function offsets(l, dir, k) {
    var n = l.stops.length, all = []; for (var i = 0; i < n; i++) all.push(dir === 1 ? i : n - 1 - i);
    var idx = [all[0]], arr = [0], dep = [0], run = 0;
    for (var j = 1; j < n; j++) {
      run += dir === 1 ? legMin(l, all[j]) : legMin(l, all[j - 1]);
      if (k != null && !stops(l, all[j], k)) continue;
      var a = dep[dep.length - 1] + run; run = 0; idx.push(all[j]); arr.push(a); dep.push(a + (j < n - 1 ? dwell(l, all[j]) : 0));
    }
    return { idx: idx, arr: arr, dep: dep };
  }
  /* trein over een getroffen stuk (zoals bij NS): hij rijdt niet verder dan de halte vóór het stuk, de ritten erin vallen uit
     (daar rijden bussen) en vanaf de halte na het stuk wordt een trein ingelegd. hit(j) = valt het stuk van halte j naar j+1 uit? */
  /* gesloten spoorstuk tussen twee haltes: de stations langs het spoor ertussen (waar de trein normaal doorrijdt) worden doorrij-haltes,
     zodat de trein keert op het station het dichtst bij het dichte stuk en de bus alleen dat stuk rijdt */
  function fineStops(tr, l) {
    var S = tr.stops, out = [], ch = false;
    for (var j = 0; j < S.length; j++) {
      var x = S[j]; out.push(x); if (j === S.length - 1) break; var y = S[j + 1];
      if (!legHit(l, x.s, y.s) || !inWin(ms(tr, x.dep))) continue;
      useType(tyOf(l)); var r = route(x.s, y.s); useType(null); if (!r || r.path.length < 3) continue;
      var P = r.path.map(st), L0 = [0]; for (var k = 1; k < P.length; k++) L0.push(L0[k - 1] + (P[k] && P[k - 1] ? km(P[k - 1], P[k]) : 0)); var tot = L0[L0.length - 1] || 1;
      for (k = 1; k < P.length - 1; k++) { if (P[k] && P[k].wp) continue; var t = x.dep + (y.arr - x.dep) * L0[k] / tot; out.push({ s: r.path[k], i: -1, arr: t, dep: t, tr: "", ps: 1, fine: 1 }); ch = true; }
    }
    if (!ch) return tr; var c = {}; for (var q in tr) c[q] = tr[q]; c.stops = out; return c;
  }
  function cutTrip(tr, hit) {
    var S = tr.stops, n = S.length, j0 = -1;
    for (var j = 0; j < n - 1; j++) if (hit(j)) { j0 = j; break; }
    if (j0 < 0) return [tr];
    var j1 = j0; while (j1 + 1 < n - 1 && hit(j1 + 1)) j1++;
    var A = j0, B = j1 + 1, mk = function (a, b) { return { line: tr.line, dir: tr.dir, day: tr.day, t0: tr.t0, nr: tr.nr, stops: S.slice(a, b + 1).map(function (x) { var y = {}; for (var k in x) y[k] = x[k]; return y; }) }; };
    var out = [], ph = mk(A, B); ph.cx = 1; ph.stops.forEach(function (x, k) { if (k < ph.stops.length - 1) x.cx = 1; });
    ph.dest0 = S[n - 1].s; /* uitgevallen deel toont de oorspronkelijke bestemming */
    if (A > 0) { var p1 = mk(0, A); p1.cut = { dest: S[n - 1].s }; p1.stops[p1.stops.length - 1].ps = 0; out.push(p1); }
    out.push(ph);
    if (B < n - 1) { var p2 = mk(B, n - 1); p2.ins = { from: S[0].s }; p2.stops[0].ps = 0; out = out.concat(cutTrip(p2, function (k) { return hit(k + B); })); }
    return out;
  }
  /* alle ritten van een lijn op een dag; tijden in minuten na middernacht van die dag (kan > 1440) */
  /* ---------- extra ritten (HS Net → Planning): handmatig ingelegde treinen, niet op de lijnkaart ----------
     sx = {id, cat, nr, name, col, mt, mat, d0, d1, t, stops:[{s, p (1 = rijdt door), tr}]}. Elke extra rit wordt een eigen
     (verborgen) lijn, zodat borden, reisplanner, storingen en bussen er gewoon mee werken. */
  var SXL = [];
  function sxBuildLines() {
    SXL = (NET.sx || []).filter(function (x) { return x && x.stops && x.stops.length > 1; }).map(function (x) {
      return { id: "sx-" + x.id, sx: x, cat: x.cat || "IC", nr: x.nr || "", name: x.name || "", col: x.col || "#ffc917", mt: x.mt || "", mt2: x.mt2 || "", mat: x.mat || "",
        stops: x.stops.map(function (y) { return { s: y.s, tr: y.tr || "", tb: y.tr || "", ps: y.p ? 1 : 0 }; }) };
    });
  }
  /* ---------- afkoppelen / koppelen (vleugeltrein) ----------
     l.vl = {at: station waar de trein splitst, stops: [{s, tr, tb, rt}] (de tak na het splitsen),
     kt: minuten voor splitsen/koppelen (standaard 4)}. Tot het splitsstation rijden beide delen samen (materieel mt + mt2); daar gaat
     het eerste deel (mt) verder over de lijn en het tweede deel (mt2) over de tak. Terug komen ze daar weer samen (koppelen).
     De tak wordt een eigen (afgeleide) lijn met id l.id + "~v", zodat borden, reisplanner, storingen en kaart ermee werken.
     l.vlx = [{at, stops, dn, mt, mtn}, ...]: meer takken (tweede t/m vierde) met id l.id + "~v2", "~v3", "~v4"; elk met een eigen
     splitsstation en materieel. Op hetzelfde station vertrekt elk volgend deel een minuut later.
     Treinnummer: een tak is dezelfde trein en houdt het nummer van de hoofdtrein (tr.nr), ook na het splitsen. Alleen intern (HS Net, Planning)
     krijgt het losse deel een letter erbij: 1910B, 1910C, 1910D (tr.nri); zolang de delen gekoppeld zijn is dat gewoon 1910. Zie intNr(). */
  var WL = [], WLX = [];
  function vlBuild() { WL = vlOf(NET.ln); WLX = NET.nx ? vlOf(NET.nx.ln) : []; WLX.forEach(function (w) { try { Object.defineProperty(w, "_nx", { value: 1, enumerable: false, configurable: true }); } catch (e) {} }); }
  function vlOf(LN) {
    var WL = []; LN.forEach(function (l) { [l.vl].concat(l.vlx || []).slice(0, 4).forEach(function (v, vk) { if (!v || !v.at || !v.stops || !v.stops.length) return; var X = -1;
      for (var i = 1; i < l.stops.length - 1; i++) if (l.stops[i].s === v.at) { X = i; break; } if (X < 0) return;
      var m2 = vk ? (v.mt || l.mt2 || l.mt) : (l.mt2 || l.mt), n2 = vk ? (+v.mtn || 1) : (l.mt2 ? (+l.mtn2 || 1) : 1), T2 = TYPES[m2] || TYPES[l.mt];
      WL.push({ id: l.id + (vk ? "~v" + (vk + 1) : "~v"), of: l, wing: 1, vk: vk, vd: v, vx: X, cat: l.cat, nr: l.nr, col: l.col, name: l.name || "", tt: l.tt, kt: l.kt, mt: m2, mtn: n2, mat: T2 ? ((n2 > 1 ? n2 + "× " : "") + T2.n) : (l.mat || ""),
        stops: l.stops.slice(0, X + 1).map(function (x) { return { s: x.s, tr: x.tr || "", tb: x.tb || "", hp: x.hp, dw: x.dw }; }).concat(v.stops.filter(function (y) { return y && y.s; }).map(function (y) { return { s: y.s, tr: y.tr || "", tb: y.tb || y.tr || "", rt: y.rt }; })) });
    }); });
    return WL;
  }
  function wingTripsRaw(W, date) {
    var l = W.of, X = W.vx, n = W.stops.length, vk = W.vk || 0, v = W.vd || l.vl || {}, off = vk + 1, out = [], d0 = dayStart(date).getTime();
    baseTrips(l, date).forEach(function (tr) {
      var jx = -1; for (var q = 0; q < tr.stops.length; q++) if (tr.stops[q].i === X) { jx = q; break; } if (jx < 0) return;
      var cp = function (x) { var y = {}; for (var k in x) y[k] = x[k]; return y; }, S = [], nr = tr.nr || "";
      if (tr.dir === 1) {
        if (jx === tr.stops.length - 1) return;
        S = tr.stops.slice(0, jx + 1).map(cp); var t = S[jx].dep + off; S[jx].dep = t; /* tweede deel vertrekt 1 min na het eerste, derde 2 min, … */
        for (var k = X + 1; k < n; k++) { var a = t + legMin(W, k); t = a + (k < n - 1 ? 1 : 0); S.push({ s: W.stops[k].s, i: k, arr: a, dep: t, tr: W.stops[k].tr || "" }); }
      } else {
        if (jx === 0) return;
        var a0 = tr.stops[jx].arr - off, B = [], t2 = a0; /* tweede deel komt 1 min eerder aan en wordt gekoppeld (derde 2 min, …) */
        for (var k2 = X + 1; k2 < n; k2++) { var dep = t2 - legMin(W, k2); var arr = k2 < n - 1 ? dep - 1 : dep; B.unshift({ s: W.stops[k2].s, i: k2, arr: arr, dep: dep, tr: W.stops[k2].tb || W.stops[k2].tr || "" }); t2 = arr; }
        var cx = cp(tr.stops[jx]); cx.arr = a0; S = B.concat([cx]).concat(tr.stops.slice(jx + 1).map(cp));
      }
      out.push({ line: W, dir: tr.dir, day: tr.day, nr: nr, t0: S[0].dep, stops: S, wingOf: tr.nr, nri: nr ? nr + "BCDE".charAt(vk) : "" });
    });
    disOn(); if (!CTX.length) return out;
    INCTX = true;
    try { CTX.forEach(function (c) { ctxUse(c); out = applyDis(out, W, d0); }); } finally { INCTX = false; ctxUse(null); }
    return out;
  }
  /* intern nummer van een rit bij halte j: het losse deel van een tak heeft een letter (1910B), gekoppeld is het de hoofdtrein (1910) */
  function intNr(tr, j) { if (!tr) return ""; var l = tr.line, x = tr.stops && tr.stops[j]; if (!tr.nri || !l || !l.wing) return tr.nr || ""; return x && x.i != null && (tr.dir === -1 ? x.i <= l.vx : x.i < l.vx) ? tr.nr : tr.nri; }
  /* de losse delen (takken) van een hoofdrit: [{tr: rit van de tak, at: station waar hij splitst of koppelt}] */
  function wingParts(tr) { if (!tr || !tr.line || tr.line.wing || tr.line.bus) return []; var out = []; lineSet(new Date(tr.day)).forEach(function (w) { if (!w.wing || w.of !== tr.line) return;
    trips(w, new Date(tr.day)).forEach(function (t) { if (t.dir === tr.dir && !t.bus && !t.cx && t.wingOf === tr.nr && (tr.dir === -1 || t.t0 === tr.t0)) out.push({ tr: t, at: w.vd.at }); }); }); return out; }
  /* ---------- Concept-dienstregeling: NET.nx = {d: "JJJJ-MM-DD", n: naam, nf: naam FR, ln: [lijnen]} ----------
     Vanaf datum d rijden de lijnen uit nx.ln in plaats van NET.ln (zelfde id's, zodat plannen, sporen en treindienst blijven werken).
     Vóór die datum verandert er niets. Extra ritten (sx) gelden in beide. */
  /* Sporen en stations in het concept: als verschil t.o.v. het huidige net (nx.dsp / nx.dst = {add: [objecten], del: [ids]}),
     zodat wijzigingen in het huidige net (bijv. een stationsnaam) niet verloren gaan. Vanaf de ingangsdatum "liggen" ze er. */
  function nxApply(base, df) { if (!df || (!df.add && !df.del)) return base; var del = {}, add = df.add || []; (df.del || []).forEach(function (id) { del[id] = 1; }); add.forEach(function (o) { if (o && o.id) del[o.id] = 1; });
    return (base || []).filter(function (o) { return !del[o.id]; }).concat(add.filter(function (o) { return o && o.id; })); }
  function nxDiff(base, conc) { var B = {}, C = {}, add = [], del = []; (base || []).forEach(function (o) { B[o.id] = JSON.stringify(o); }); (conc || []).forEach(function (o) { C[o.id] = 1; if (B[o.id] !== JSON.stringify(o)) add.push(o); });
    (base || []).forEach(function (o) { if (!C[o.id]) del.push(o.id); }); return add.length || del.length ? { add: add, del: del } : null; }
  function nxPrep() { var X = NET.nx; if (!X || !Array.isArray(X.ln) || !/^\d{4}-\d{2}-\d{2}$/.test(X.d || "")) { NET.nx = null; return; }
    if (ymd(new Date(Date.now())) >= X.d) { if (X.dsp) NET.sp = nxApply(NET.sp, X.dsp); if (X.dst) NET.st = nxApply(NET.st, X.dst); } // vanaf de ingangsdatum liggen de nieuwe sporen er
    X.ln.forEach(function (l) { try { Object.defineProperty(l, "_nx", { value: 1, enumerable: false, configurable: true }); } catch (e) {} }); }
  /* stations die alleen in het concept bestaan (nog niet in dienst): wel op te zoeken op id, maar niet in NET.st */
  function nxNew() { var X = NET && NET.nx; if (!X || !X.dst || !X.dst.add || ymd(new Date(Date.now())) >= X.d) return []; var have = {}; NET.st.forEach(function (s) { have[s.id] = 1; }); return X.dst.add.filter(function (s) { return s && s.id && !s.wp && !have[s.id]; }); }
  function nxIdx() { nxNew().forEach(function (s) { if (!IDX[s.id]) IDX[s.id] = s; }); }
  /* {kind:"new"|"gone", d, s}: station komt pas met het concept in dienst, of gaat er dan uit */
  function nxSt(id) { var X = NET && NET.nx; if (!X || !X.d || ymd(new Date(Date.now())) >= X.d) return null; var n = nxNew().filter(function (s) { return s.id === id; })[0]; if (n) return { kind: "new", d: X.d, s: n };
    if (X.dst && (X.dst.del || []).indexOf(id) >= 0 && IDX[id]) return { kind: "gone", d: X.d, s: IDX[id] }; return null; }
  /* iets uitrekenen (reisadvies) voor een datum vanaf de nieuwe dienstregeling, met de stations en sporen van het concept */
  function withNx(when, fn) { var X = NET && NET.nx; if (!X || !X.d || ymd(new Date(Date.now())) >= X.d || !nxOn(when)) return fn(); var S = NET, N2 = {}; for (var k in S) N2[k] = S[k];
    N2.st = nxApply(S.st, X.dst); N2.sp = nxApply(S.sp, X.dsp); N2.ln = X.ln; N2.nx = null; use(N2); try { return fn(); } finally { use(S); } }
  function nxOn(d) { var X = NET && NET.nx; return !!(X && X.ln && ymd(d ? new Date(d) : new Date()) >= X.d); }
  function lineSet(d) { return nxOn(d) ? NET.nx.ln.concat(WLX) : NET.ln.concat(WL); }
  function lines(d) { return lineSet(d).concat(SXL); }
  /* tijden van een extra rit: vertrek op de eerste halte, dan per stuk de rijtijd van het gekozen materieel; 1 min halteren, doorrijden 0 */
  function sxTimes(x) {
    var t = mins(x.t); if (t == null) return null; var T = tyOf(x), out = [], n = x.stops.length;
    for (var i = 0; i < n; i++) { var y = x.stops[i], arr = t;
      if (i > 0) { useType(T); var m = autoMin(x.stops[i - 1].s, y.s); useType(null); arr = out[i - 1].dep + (m == null ? 5 : m); }
      var ps = i > 0 && i < n - 1 && y.p; out.push({ s: y.s, arr: arr, dep: arr + (i > 0 && i < n - 1 && !ps ? 1 : 0), ps: ps ? 1 : 0 }); }
    return out;
  }
  function sxOn(x, date) { var k = ymd(date); return !!x.d0 && k >= x.d0 && k <= (x.d1 || x.d0); }
  /* testrit onderweg geannuleerd (x.ab = {d: datum, t: tijdstip, w: weggehaald}): de trein rijdt nog tot het eerstvolgende station
     (ook een station waar hij volgens plan doorrijdt; of blijft staan als hij daar al staat of nog niet vertrokken is) en blijft daar
     op het spoor staan ("Niet instappen") tot hij in HS Net wordt weggehaald (x.ab.w), en anders hoogstens 5 min (AB_STAND),
     zodat hij het overige verkeer niet in de weg staat.
     Geeft {j: index van dat station, s, tr, arr (ms), until (ms), d0} of null. */
  var AB_STAND = 5, END_PRE = 15, PRE_WIN = 30;
  function sxAbort(x) {
    var ab = x && x.ab; if (!ab || !ab.d || !(+ab.t > 0)) return null; var date = new Date(ab.d + "T12:00:00"); if (isNaN(date) || !sxOn(x, date)) return null;
    var tm = sxTimes(x); if (!tm) return null; var d0 = dayStart(date).getTime(), tr = { day: d0, t0: tm[0].dep }, n = tm.length, J = n - 1;
    for (var j = 0; j < n; j++) { if (j === n - 1 || ms(tr, tm[j].dep) >= +ab.t) { J = j; break; } }
    var arr = J === 0 ? +ab.t : ms(tr, tm[J].arr);
    return { j: J, s: tm[J].s, tr: x.stops[J].tr || "", arr: arr, until: +ab.w > 0 ? Math.min(Math.max(arr, +ab.w), Math.max(arr, +ab.t) + AB_STAND * 6e4) : Math.max(arr, +ab.t) + AB_STAND * 6e4, gone: +ab.w > 0 ? 1 : 0, d0: d0, last: J === n - 1 && ms(tr, tm[n - 1].arr) <= +ab.t };
  }
  function sxTripsRaw(l, date) {
    var x = l.sx; if (!sxOn(x, date)) return []; var tm = sxTimes(x); if (!tm) return []; var d0 = dayStart(date).getTime(), npf = function (L) { return x.np ? L.filter(function (t) { return !t.bus; }) : L; }; /* testrit: geen vervangende bussen */
    var out = [{ line: l, dir: 1, day: d0, t0: tm[0].dep, nr: x.nr || "", sx: 1, stops: tm.map(function (y, i) { return { s: y.s, i: i, arr: y.arr, dep: y.dep, tr: x.stops[i].tr || "", ps: y.ps }; }) }];
    var AB = sxAbort(x); if (AB && AB.d0 === d0 && !AB.last) {
      if (x.np) { if (AB.j === 0) return []; out[0].stops = out[0].stops.slice(0, AB.j + 1); out[0].stops[AB.j].ps = 0; out[0].ab = 1; }
      /* gewone extra rit: stopt op het eerstvolgende station (reizigers uitstappen), de haltes erna blijven staan als "vervalt" */
      else { out[0].ab = 1; out[0].abAt = AB.s; out[0].stops.forEach(function (y, i) { if (i > AB.j || AB.j === 0) y.cx = 1; }); if (AB.j > 0) { out[0].stops[AB.j].ps = 0; out[0].stops[AB.j].abEnd = 1; } }
    }
    disOn(); if (!CTX.length) return out;
    INCTX = true;
    try { CTX.forEach(function (c) { ctxUse(c); out = applyDis(out, l, d0); }); } finally { INCTX = false; ctxUse(null); }
    return npf(out);
  }
  function trips(l, date) {
    disOn(); var ck = (l._nx ? "x:" : "") + l.id + "|" + dayStart(date).getTime(); if (TC[ck]) return TC[ck];
    return (TC[ck] = l.sx ? sxTripsRaw(l, date) : l.wing ? wingTripsRaw(l, date) : tripsRaw(l, date));
  }
  /* treintypes die niet op de HSL mogen: als de HSL tussen twee haltes onvermijdbaar is, wordt de lijn daar geknipt.
     Geeft de stukken terug als [eerste, laatste] index in l.stops (alleen stukken met minstens 2 haltes), of null = hele lijn.
     Het eerste stuk rijdt tot de halte vóór de HSL, de stukken erna rijden als losse pendel. */
  function hslParts(l) {
    var T = tyOf(l); if (!T || !T.nohsl) return null;
    var cuts = [];
    for (var i = 1; i < l.stops.length; i++) {
      useType(T); var r = route(l.stops[i - 1].s, l.stops[i].s); useType(null); if (!r) continue;
      for (var j = 1; j < r.path.length; j++) { var g = NET.sp.find(function (x) { return segKey(x.a, x.b) === segKey(r.path[j - 1], r.path[j]); }); if (g && g.t === "hsl") { cuts.push(i); break; } }
    }
    if (!cuts.length) return null;
    var parts = [], a = 0; cuts.concat([l.stops.length]).forEach(function (c) { if (c - 1 > a) parts.push([a, c - 1]); a = c; });
    return parts;
  }
  function hslCut(l) { var P = hslParts(l); return P ? (P.length && P[0][0] === 0 ? P[0][1] : 0) : null; }
  function tripsRaw(l, date) {
    var out = baseTrips(l, date), d0 = dayStart(date).getTime();
    disOn(); if (!CTX.length) return out;
    INCTX = true;
    try { CTX.forEach(function (c) { ctxUse(c); out = applyDis(out, l, d0); }); } finally { INCTX = false; ctxUse(null); }
    return out;
  }
  /* vertrekmomenten van een lijn op een dag (minuten vanaf middernacht, beginstation heenrichting):
     elke f min van a t/m z; optioneel avonddienst vanaf 'at' elke 'af' min, en een eigen laatste trein per richting
     (zh = heen, zt = terug, vergeleken met de vertrektijd aan het begin van die richting). Zonder at/af/zh/zt: zoals altijd. */
  function ttSlots(p, x2) {
    var f = Math.max(5, +p.f || 60), a = mins(p.a), z = mins(p.z), out = { t: [], sh: 0, zh: Infinity, zt: Infinity }; if (a == null || z == null) return out; if (z < a) z += 1440;
    if (x2) f = Math.max(5, Math.round(f / 2));
    var wrap = function (v) { return v == null ? null : (v < a ? v + 1440 : v); }, at = wrap(mins(p.at)), af = +p.af > 0 ? Math.max(5, +p.af) : 0; if (x2 && af) af = Math.max(5, Math.round(af / 2));
    var ra = mins(p.ra); out.sh = ra == null ? 0 : ra - a;
    var zh = wrap(mins(p.zh)), zt = wrap(mins(p.zt)); if (zt != null && out.sh && zt < a + out.sh) zt += 1440;
    out.zh = zh == null ? z : zh; out.zt = zt == null ? z + out.sh : zt;
    var end = Math.max(z, out.zh, out.zt - out.sh);
    for (var t = a, k = 0; t <= end && k < 300; k++) { out.t.push(t); t += at != null && af && t >= at ? af : f; }
    return out;
  }
  /* bijzondere dag met tijdvak: binnen het tijdvak de bijzondere dienst, daarbuiten de gewone */
  function baseTrips(l, date) {
    var CA = calAt(date), W = CA && calLine(CA, l) ? calWin(CA, date) : null;
    if (!W) return baseTrips1(l, date, false);
    var inW = function (tr) { var t = tr.stops[0].dep; return t >= W[0] && t < W[1]; };
    return baseTrips1(l, date, true).filter(function (tr) { return !inW(tr); }).concat(baseTrips1(l, date, false).filter(inW)).sort(function (x, y) { return x.stops[0].dep - y.stops[0].dep; });
  }
  /* treinnummers: "zelf" = eerste nummer uit de dienstregeling, "auto" = zoals NS (lijnnummer + 2 × uur, heen even en terug oneven, 2e trein in een uur +100), "geen" = zonder nummers.
     Geen keuze opgeslagen: zelf als er een eerste nummer is, anders automatisch. */
  function nrMode(p) { var m = p && p.nm; if (m === "auto" || m === "geen" || m === "zelf") return m; return p && p.nr !== undefined && p.nr !== "" && !isNaN(parseInt(p.nr, 10)) ? "zelf" : "auto"; }
  /* treinserie zoals NS: lijnnummer 5 = serie 500–599 (onder 1000 × 100; oude lijnnummers vanaf 1000 tellen zoals ze zijn) */
  function serBase(l) { var n = parseInt(l && l.nr, 10); if (!l || l.bus || isNaN(n) || n < 1) return null; return n < 1000 ? n * 100 : n; }
  /* binnen de serie: 2 × uur, terug oneven; 2e trein in hetzelfde uur +50, 3e en 4e in de serie erna, enz. */
  function autoNrFor(base, dir, t, i) { i = i || 0; return base + 100 * Math.floor(i / 2) + 50 * (i % 2) + 2 * (Math.floor(t / 60) % 24) + (dir === -1 ? 1 : 0); }
  /* hoeveel series een lijn nodig heeft (drukste uur, werkdag of weekend, avond, extra treinen op bijzondere dagen) */
  function serNeed(l) { if (!l || l.bus || !l.tt) return 0; var per = 1, x2 = (NET.cal || []).some(function (c) { return c && c.x2 && calLine(c, l); });
    ["wk", "we"].forEach(function (k) { var p = l.tt[k]; if (!p) return; var f = Math.max(5, Math.min(+p.f || 60, +p.af || 999)); if (x2) f = Math.max(5, Math.round(f / 2)); per = Math.max(per, Math.ceil(60 / f)); });
    return Math.ceil(per / 2); }
  /* label van een rit: HST met het treinnummer (HST 12634), de rest met de serie (IC 5) */
  function labT(l, nr, fr) { return l && !l.bus && l.cat === "HS" && nr ? catTx(l.cat, fr) + " " + nr : lab(l, fr); }
  function autoNr(l, out) {
    var base = serBase(l); if (base == null) { out.forEach(function (tr) { tr.nr = ""; }); return; }
    var C = {}; out.slice().sort(function (a, b) { return a.stops[0].dep - b.stops[0].dep; }).forEach(function (tr) {
      var t = tr.stops[0].dep, key = tr.dir + "|" + (Math.floor(t / 60) % 24), i = C[key] || 0; C[key] = i + 1; tr.nr = String(autoNrFor(base, tr.dir, t, i)); });
  }
  /* nummerreeks van een lijn (voor de waarschuwing bij overlap in HS Net): [laagste, hoogste] of null */
  function nrRange(l, p) { var m = nrMode(p); if (m === "geen" || l.bus) return null; var f = Math.max(5, +p.f || 60), SL = ttSlots(p), n = SL.t.length;
    if (m === "zelf") { var a = parseInt(p.nr, 10); return isNaN(a) ? null : [a, a + 2 * Math.max(0, n - 1) + 1]; }
    var b = serBase(l); if (b == null) return null; var per = Math.ceil(60 / Math.min(f, +p.af || f)); return [b, b + 100 * Math.ceil(per / 2) - 1]; }
  function baseTrips1(l, date, plain) {
    var p = pattern(l, date, plain); if (!p || l.stops.length < 2) return [];
    var f = Math.max(5, +p.f || 60), a = mins(p.a), z = mins(p.z); if (a == null || z == null) return []; if (z < a) z += 1440;
    var CA = plain ? null : calAt(date); if (CA && CA.x2 && calLine(CA, l)) f = Math.max(5, Math.round(f / 2)); /* bijzondere dag: extra treinen */
    var hasHp = l.stops.some(function (x) { return x.hp; }), O = {};
    var off = function (dir, k) { if (!hasHp) return offsets(l, dir); var key = dir + ":" + (l.stops.some(function (x) { return x.hp === "n"; }) && !l.stops.some(function (x) { return x.hp === "e" || x.hp === "o"; }) ? 0 : k % 2); return O[key] || (O[key] = offsets(l, dir, k)); };
    var o1 = offsets(l, 1), o2 = p.both !== false ? offsets(l, -1) : null, nm = nrMode(p), nr0 = nm === "zelf" ? parseInt(p.nr, 10) : NaN, out = [], k = 0, d0 = dayStart(date).getTime();
    var SL = ttSlots(p, CA && CA.x2 && calLine(CA, l)), sh = SL.sh;
    SL.t.forEach(function (t, k) {
      [[1, o1], [-1, o2]].forEach(function (x) {
        if (!x[1]) return; var dir = x[0], o = hasHp ? off(dir, k) : x[1]; if (dir === 1 ? t > SL.zh : t + sh > SL.zt) return; /* laatste trein per richting */
        out.push({ line: l, dir: dir, day: d0, nr: isNaN(nr0) ? "" : String(nr0 + 2 * k + (dir === -1 ? 1 : 0)),
          stops: o.idx.map(function (si, j) { var s = l.stops[si], t0 = t + (dir === -1 ? sh : 0); return { s: s.s, i: si, arr: t0 + o.arr[j], dep: t0 + o.dep[j], tr: dir === 1 ? (s.tr || "") : (s.tb || s.tr || "") }; }) });
      });
    });
    out.forEach(function (tr) { tr.t0 = tr.stops[0].dep; });
    if (nm === "auto") autoNr(l, out);
    var HP = hslParts(l);
    if (HP) {
      var o2 = []; out.forEach(function (tr) {
        HP.forEach(function (pp, k) { var S = tr.stops.filter(function (x) { return x.i >= pp[0] && x.i <= pp[1]; }); if (S.length < 2) return;
          var c = {}; for (var q in tr) c[q] = tr[q]; c.stops = S; c.hslx = 1; if (pp[0] > 0) c.pendel = 1; o2.push(c); });
      });
      out = o2;
    }
    return out;
  }
  /* één storing (de context die nu actief is) toepassen op de ritten van lijn l; elke rit onthoudt welke storing hem raakte (dk) */
  function applyDis(out, l, d0) {
    /* stukken die door een eerdere storing al uitvallen, laat een volgende storing met rust */
    var gone = out.filter(function (tr) { return tr.cx; });
    out = applyDis1(out.filter(function (tr) { return !tr.cx; }), l, d0).concat(gone); var DD = DIS;
    out.forEach(function (tr) { if ((tr.cx || tr.bx || tr.bseg || tr.cut || tr.ins || tr.om || tr.dl) && !tr.dk) tr.dk = DD; });
    return out;
  }
  function applyDis1(out, l, d0) {
    var DD = DIS;
    if (DD && DD.at && st(DD.at)) {
      /* storing op één station: treinen rijden om (zonder te stoppen) als dat kan, anders eindigen ze eerder en wordt er een trein ingelegd vanaf de volgende halte */
      var res = [];
      out.forEach(function (tr) {
        if (DD.ln && DD.ln.length && DD.ln.indexOf(l.id) < 0) { res.push(tr); return; } /* alleen de gekozen treinseries */
        var S = tr.stops, n = S.length, js = -1, A = -1, B = -1;
        for (var j = 0; j < n; j++) if (S[j].s === DD.at) { js = j; break; }
        if (js >= 0) { A = js - 1; B = js + 1; }
        else { for (var q = 0; q < n - 1; q++) { useType(tyOf(tr.line)); var r = route(S[q].s, S[q + 1].s); useType(null); if (r && r.path.indexOf(DD.at) > 0 && r.path.indexOf(DD.at) < r.path.length - 1) { A = q; B = q + 1; break; } } }
        if (A < 0 && B < 0) { res.push(tr); return; }
        /* tijdvenster: het moment waarop de trein bij het gestoorde station is (niet bij de halte ervoor), zodat ook een trein die al onderweg was
           niet meer door het station rijdt; rijdt hij er alleen langs, dan halverwege tussen de haltes ervoor en erna */
        var tt = ms(tr, js >= 0 ? (js === 0 ? S[js].dep : S[js].arr) : (A >= 0 && B < n ? (S[A].dep + S[B].arr) / 2 : A >= 0 ? S[A].dep : S[B].arr)); if (!inWin(tt)) { res.push(tr); return; }
        /* gevolg bij één station: vertraging (vt) of doorrijden zonder te stoppen (ds); anders omleiden / inkorten (standaard) */
        if (DD.mode === "vt" && +DD.dl > 0) {
          var s0 = js >= 0 ? js : A, hh = Math.abs(Math.sin((+tr.nr || (S[Math.max(0, s0)].dep + s0)) * 12.9898) * 43758.5453) % 1, mv = Math.max(1, Math.round(+DD.dl * (DD.vr ? 0.5 + hh : 1)));
          if (s0 < 0) s0 = 0; tr.dl = mv; for (var k5 = s0; k5 < n; k5++) { var y5 = S[k5]; y5.pa = y5.arr; y5.pd = y5.dep; if (k5 > s0) y5.arr += mv; y5.dep += mv; y5.dl = mv; } S[s0].dl0 = 1;
          res.push(tr); return; }
        /* stationssluiting: het hele station is dicht. Treinen rijden door zonder te stoppen (begint of eindigt de rit daar, dan begint of eindigt hij
           een halte eerder); per trein die er zou stoppen rijdt een pendelbus tussen het gesloten station en het dichtstbijzijnde open HS-station */
        if (DD.type === "stationssluiting") {
          if (js < 0) { res.push(tr); return; }
          var keep = S.slice(0, js).concat(S.slice(js + 1)), xs = S[js];
          var sl = { line: tr.line, dir: tr.dir, day: tr.day, t0: tr.t0, nr: tr.nr, stops: keep, om: { at: DD.at, d: 0, ds: 1, sl: 1 } };
          var P = pbFor(DD, DD.at); if (P && !DD.nopb) sl.pb = { at: DD.at, p: P, t: js === 0 ? xs.dep : xs.arr, pi: S.map(function (x) { return x.s; }).indexOf(P) - js, S: S };
          if (keep.length < 2) { sl.stops = S; sl.cx = 1; S.forEach(function (x) { x.cx = 1; }); }
          res.push(sl); return; }
        if (DD.mode === "ds" && js > 0 && js < n - 1) {
          var tS0 = S[js].arr, ds = { line: tr.line, dir: tr.dir, day: tr.day, t0: tr.t0, nr: tr.nr, stops: S.slice(0, js).concat(S.slice(js + 1)), om: { at: DD.at, d: 0, ds: 1 } };
          if (DD.type !== "staking") { ds.bseg = [S[A], DD.at, S[B]]; ds.bt = tS0; }
          res.push(ds); return; }
        if (DD.mode === "ds" && js < 0) { res.push(tr); return; }
        if (DD.mode === "ux") { res = res.concat(cutTrip(tr, A < 0 ? function (j) { return j < B; } : B >= n ? function (j) { return j >= A; } : function (j) { return j >= A && j < B; })); return; } /* geen treinen door het station: keren op de haltes ervoor en erna, alleen dat stuk per bus */ /* treinuitval: de hele rit valt uit (bussen nemen het over, behalve bij een staking) */ /* rijdt er alleen langs: geen gevolg */
        var mode = "full";
        /* afbouw bij een storing op één station: treinen blijven ingekort / omgeleid (met bussen) tot het herstel klaar is (norm) */
        if (mode !== "full") {
          /* afbouw: de trein rijdt weer, maar de bussen blijven tot het herstel klaar is */
          if (DD.rec && js >= 0) { tr.bseg = [A >= 0 ? S[A] : null, DD.at, B < n ? S[B] : null].filter(Boolean); tr.bt = js === 0 ? S[js].dep : S[js].arr; }
          res.push(tr); return; }
        var cp = function (from, to) { return { line: tr.line, dir: tr.dir, day: tr.day, t0: tr.t0, nr: tr.nr, stops: S.slice(from, to) }; };
        var tS = js >= 0 ? (js === 0 ? S[js].dep : S[js].arr) : null;
        /* station aan het begin of eind van de rit: dat stuk valt uit en blijft zichtbaar als uitgevallen (de bus rijdt via de cx-reeks) */
        if (A < 0) { res = res.concat(cutTrip(tr, function (j) { return j < B; })); return; }
        if (B >= n) { res = res.concat(cutTrip(tr, function (j) { return j >= A; })); return; }
        useType(tyOf(tr.line)); var rv = routeAvoid(S[A].s, S[B].s, DD.at); useType(null);
        var normal = S[B].arr - S[A].dep, det = rv ? Math.max(2, Math.round(rv.min + 1.5)) : null;
        if (rv && det - normal <= 30) {
          var d = Math.max(0, det - normal), nt = cp(0, A + 1).stops.concat(S.slice(B));
          nt.forEach(function (y, k) { if (k > A) { y.pa = y.arr; y.pd = y.dep; y.arr += d; y.dep += d; if (d) y.dl = d; } });
          var omt = { line: tr.line, dir: tr.dir, day: tr.day, t0: tr.t0, nr: tr.nr, stops: nt, om: { at: DD.at, d: d }, dl: d || undefined };
          if (js >= 0) { omt.bseg = [S[A], DD.at, S[B]]; omt.bt = tS; } /* station wordt overgeslagen: bus in plaats van de trein */
          res.push(omt); return;
        }
        /* geen omweg: niet verder dan de halte ervoor, het stuk langs het station valt uit (zichtbaar, met bussen), ingelegde trein vanaf de halte erna */
        res = res.concat(cutTrip(tr, function (j) { return j >= A && j < B; }));
      });
      return res;
    }
    if (DD && DD.rec) {
      /* afbouw: ritten van vóór het einde blijven zoals ze waren (geannuleerd / vertraagd), daarna eerst nog uitval, dan afnemende vertraging */
      var res2 = [];
      out.forEach(function (tr) {
        var st0 = function (j) { var x = tr.stops[j], t = ms(tr, x.dep); if (!legHit(l, x.s, tr.stops[j + 1].s) || !inWin(t)) return null; return t < DD.end ? (DD.mode === "vt" ? { dl: +DD.dl || 10 } : { cx: 1 }) : recState(t); };
        var f0 = null; for (var q = 0; q < tr.stops.length - 1; q++) { f0 = st0(q); if (f0) break; }
        if (f0 && f0.cx) { res2 = res2.concat(cutTrip(tr, function (j) { var r = st0(j); return !!(r && r.cx); })); return; }
        res2.push(tr);
        for (var j = 0; j < tr.stops.length - 1; j++) { var x = tr.stops[j], t = ms(tr, x.dep); if (!legHit(l, x.s, tr.stops[j + 1].s) || !inWin(t)) continue;
          var r0 = t < DD.end ? (DD.mode === "vt" ? { dl: +DD.dl || 10 } : { cx: 1 }) : recState(t);
          if (!r0) continue;
          if (r0.cx) break;
          if (DD.mode !== "vt" && DD.type !== "staking") { for (var k4 = j; k4 < tr.stops.length - 1; k4++) { var z4 = tr.stops[k4]; if (legHit(l, z4.s, tr.stops[k4 + 1].s)) { z4.bx = 1; tr.bx = 1; } } } /* bussen blijven tot het herstel klaar is */
          if (r0.dl > 0) { var m = r0.dl; tr.dl = m; for (var k2 = j; k2 < tr.stops.length; k2++) { var y = tr.stops[k2]; y.pa = y.arr; y.pd = y.dep; if (k2 > j) y.arr += m; y.dep += m; y.dl = m; } }
          break; }
      });
      out = res2;
    } else if (DD && DD.mode === "vt" && +DD.dl > 0) {
      /* vertraging: vanaf het eerste getroffen stuk rijdt de trein X min later (per trein wat wisselend als 'var' aan staat); geen uitval */
      out.forEach(function (tr) {
        for (var j = 0; j < tr.stops.length - 1; j++) { var x = tr.stops[j]; if (legHit(l, x.s, tr.stops[j + 1].s) && inWin(ms(tr, x.dep))) {
          var h = Math.abs(Math.sin((+tr.nr || (x.dep + j)) * 12.9898) * 43758.5453) % 1, m = Math.max(1, Math.round(+DD.dl * (DD.vr ? 0.5 + h : 1)));
          tr.dl = m; for (var k = j; k < tr.stops.length; k++) { var y = tr.stops[k]; y.pa = y.arr; y.pd = y.dep; if (k > j) y.arr += m; y.dep += m; y.dl = m; } x.dl0 = 1; break; } }
      });
    } else if (DD) { var res3 = []; out.forEach(function (tr) {
        var dt = detour(tr, l, DD); if (dt) { res3.push(dt); return; } var tx = (DD.dis && DD.dis.length) || (DD.hsl && DD.hsl.length) ? fineStops(tr, l) : tr;
        res3 = res3.concat(cutTrip(tx, function (j) { var x = tx.stops[j]; return legHit(l, x.s, tx.stops[j + 1].s) && inWin(ms(tx, x.dep)); })); }); out = res3; }
    return out;
  }
  /* omleiden om gesloten spoorstukken: één aaneengesloten getroffen stuk, rijdt om als er een route is met hoogstens 30 min extra.
     Haltes op het gesloten stuk worden overgeslagen; daarna rijdt de trein met de extra rijtijd als vertraging. */
  function detour(tr, l, DD) {
    if (DD.type === "staking" || DD.type === "nacht" || DD.mode) return null;
    if (!((DD.dis && DD.dis.length) || (DD.hsl && DD.hsl.length))) return null; /* alleen bij gesloten spoorstukken; hele treinseries rijden niet om */
    var S = tr.stops, n = S.length, j0 = -1, j1 = -1;
    for (var j = 0; j < n - 1; j++) { var hit = legHit(l, S[j].s, S[j + 1].s) && inWin(ms(tr, S[j].dep)); if (hit) { if (j0 < 0) j0 = j; j1 = j; } else if (j0 >= 0) break; }
    if (j0 < 0) return null;
    for (var q = j1 + 1; q < n - 1; q++) if (legHit(l, S[q].s, S[q + 1].s) && inWin(ms(tr, S[q].dep))) return null; /* meer dan één getroffen stuk: niet omleiden */
    var a = S[j0].s, b = S[j1 + 1].s; useType(tyOf(l)); var rv = routeAvoidSegs(a, b); useType(null); if (!rv) return null;
    var normal = S[j1 + 1].arr - S[j0].dep, det = Math.max(2, Math.round(rv.min + 1.5)), d = Math.max(0, det - normal); if (det - normal > 30) return null;
    var sk = S.slice(j0 + 1, j1 + 1).map(function (x) { return x.s; });
    var nt = S.slice(0, j0 + 1).concat(S.slice(j1 + 1)).map(function (x) { var y = {}; for (var k in x) y[k] = x[k]; return y; });
    nt[j0].vp = rv.path; /* het stuk na deze halte volgt de omweg */
    nt.forEach(function (y, k) { if (k > j0) { y.pa = y.arr; y.pd = y.dep; y.arr += d; y.dep += d; if (d) y.dl = d; } });
    return { line: tr.line, dir: tr.dir, day: tr.day, t0: tr.t0, nr: tr.nr, stops: nt, om: { seg: 1, d: d, sk: sk, via: rv.path }, dl: d || undefined };
  }
  /* rijtijd van een vervangende bus: afstand over de weg (± 1,25 × hemelsbreed) met ± 70 km/u, minstens 3 min */
  /* pendelstation bij een stationssluiting: de keuze uit Beheer (pb: {gesloten id: pendel id}), anders het dichtstbijzijnde open station waar HS-treinen stoppen */
  function pbFor(D, at) {
    var X = st(at); if (!X) return null; var shut = {}; ats(D).concat(D.at ? [D.at] : []).forEach(function (id) { shut[id] = 1; });
    var c = D.pb && D.pb[at]; if (c && st(c) && !shut[c] && c !== at) return c;
    var on = {}; (NET.ln || []).forEach(function (l) { if (l.bus) return; (l.stops || []).forEach(function (x) { on[x.s] = 1; }); });
    var best = null, bd = 1e9; Object.keys(on).forEach(function (id) { if (shut[id]) return; var Y = st(id); if (!Y || Y.wp) return; var d = km(X, Y); if (d < bd) { bd = d; best = id; } });
    return best;
  }
  /* is station id dicht (stationssluiting) op tijd t? Geeft {D, at, pb, from, until} of null */
  function closed(id, t) {
    disOn(); t = t || Date.now(); var hit = null;
    CTX.forEach(function (c) { var D = c.D; if (hit || !D || D.type !== "stationssluiting" || ats(D).indexOf(id) < 0) return;
      var f = +D.from || +D.t || 0; if (t < f - 6e4 || (D.until && t >= D.until)) return;
      hit = { D: D, at: id, pb: D.nopb ? null : pbFor(D, id), from: f, until: +D.until || 0 }; });
    return hit;
  }
  function busMin(a, b) { var A0 = st(a), B0 = st(b); return Math.max(3, Math.round((A0 && B0 ? km(A0, B0) : 10) * 1.25 / 70 * 60)); }
  /* alle treinritten die (na storingen) rijden op deze dag: per station de tijden waarop er een trein stopt, en de verbindingen (gesorteerd) */
  function runIndex(date) {
    var d0 = dayStart(date).getTime(), ck = d0 + "|" + (DIS ? 1 : 0); if (RUNC[ck]) return RUNC[ck]; var SV = {}, C = [];
    [-1, 0].forEach(function (dd) { lines(addDay(date, dd)).forEach(function (l) { if (l.sx && l.sx.np) return; trips(l, addDay(date, dd)).forEach(function (tr) {
      if (tr.bus || tr.cx) return; var P = tr.stops.filter(function (x) { return !x.ps; }), prev = null;
      tr.stops.forEach(function (x) { if (x.ps) return; var tm = ms(tr, x.dep); (SV[x.s] = SV[x.s] || []).push(tm); });
      for (var i = 0; i < tr.stops.length; i++) { var x = tr.stops[i]; if (x.ps) continue; if (prev && !prev.x.cx) C.push({ a: prev.x.s, b: x.s, d: ms(tr, prev.x.dep), r: ms(tr, x.arr), tr: tr }); prev = { x: x }; if (x.cx) prev = null; }
    }); }); });
    C.sort(function (p, q) { return p.d - q.d; }); return (RUNC[ck] = { sv: SV, c: C });
  }
  /* heeft een uitgevallen rit(stuk) een vervangende bus nodig? (false = reizigers kunnen met andere treinen) */
  function busNeed(tr) { if (!tr || !tr.stops) return false; var S = tr.stops, RUN = runIndex(new Date(tr.day)), j = 0, hit = function (z) { return z.cx || z.bx; };
    while (j < S.length - 1) { if (!hit(S[j])) { j++; continue; } var j0 = j; while (j < S.length - 1 && hit(S[j])) j++; if (busSpan(S, j0, j, tr, RUN)) return true; } return false; }
  function served(RUN, s, t) { var L = RUN.sv[s]; if (!L) return false; for (var i = 0; i < L.length; i++) if (L[i] >= t - 60 * 6e4 && L[i] <= t + 120 * 6e4) return true; return false; }
  /* vroegste aankomst met de treinen die rijden (overstap 3 min), vertrek vanaf t0 */
  function trainArr(RUN, a, b, t0) {
    if (a === b) return t0; var E = {}; E[a] = t0; var lim = t0 + 6 * 36e5, boardT = {};
    for (var i = 0; i < RUN.c.length; i++) { var c = RUN.c[i]; if (c.d < t0) continue; if (c.d > lim) break; var ea = E[c.a];
      var on = boardT[c.tr.day + "|" + (c.tr.line && c.tr.line.id) + "|" + c.tr.t0 + "|" + c.tr.nr] ; if (ea == null && !on) continue; if (!on && c.d < ea + (c.a === a ? 0 : 3 * 6e4)) continue;
      boardT[c.tr.day + "|" + (c.tr.line && c.tr.line.id) + "|" + c.tr.t0 + "|" + c.tr.nr] = 1; if (E[c.b] == null || c.r < E[c.b]) E[c.b] = c.r; }
    return E[b] == null ? null : E[b];
  }
  /* welk deel van een uitgevallen stuk (S[j0]..S[j1]) een bus nodig heeft: [van, tot] of null */
  function busSpan(S, j0, j1, tr, RUN) {
    var T = function (k) { return ms(tr, k === j0 ? S[k].dep : S[k].arr); }, busT = function (a, b) { var t = 0; for (var k = a + 1; k <= b; k++) t += busMin(S[k - 1].s, S[k].s) + 1; return t * 6e4; };
    var ok = function (a, b) { if (a >= b) return true; var ta = trainArr(RUN, S[a].s, S[b].s, T(a)); return ta != null && ta <= T(a) + busT(a, b) + 10 * 6e4; };
    /* "slecht" station: geen andere trein, of per trein niet (op tijd) bereikbaar vanaf het begin van het stuk */
    var bad = []; for (var k = j0; k <= j1; k++) bad[k] = !served(RUN, S[k].s, T(k)) || !ok(j0, k);
    var U = []; for (k = j0; k <= j1; k++) if (bad[k]) U.push(k);
    if (!U.length) return ok(j0, j1) ? null : [j0, j1];
    var a = U[0], b = U[U.length - 1]; while (a > j0 && bad[a]) a--; while (b < j1 && bad[b]) b++;
    return ok(j0, a) && ok(b, j1) ? [a, b] : [j0, j1];
  }
  /* vervangende bussen: per uitgevallen trein een bus over hetzelfde stuk, rijtijd × 1,6, 1 min halteren */
  function busTrips(date) {
    var D = disOn(), ck = dayStart(date).getTime(); if (BC[ck]) return BC[ck];
    return (BC[ck] = busTripsRaw(date));
  }
  function busTripsRaw(date) {
    disOn(); if (!CTX.length) return []; var out = [], seen = {}, RUN = runIndex(date); var noBus = function (K) { return !K || K.type === "staking" || K.type === "nacht" || K.mode === "vt"; }; /* in de afbouw rijden bussen alleen nog voor de geannuleerde ritten */
    lines(date).forEach(function (l) {
      trips(l, date).forEach(function (tr) {
        var K = tr.dk || DIS; if (noBus(K)) return;
        if (tr.pb) {
          /* pendelbus bij een stationssluiting, op de tijd van deze trein: komt de trein eerst langs het pendelstation, dan vertrekt de bus daar
             na aankomst van de trein naar het gesloten station; komt hij daarna, dan brengt de bus reizigers op tijd naar die trein; anders vertrekt hij op de treintijd */
          var pb = tr.pb, S0 = pb.S, ip = S0.map(function (x) { return x.s; }).indexOf(pb.p), ix = S0.map(function (x) { return x.s; }).indexOf(pb.at), dv = busMin(pb.at, pb.p), b0, b1, a0;
          if (ip >= 0 && ip < ix) { b0 = pb.p; b1 = pb.at; a0 = S0[ip].arr + 3; }
          else if (ip > ix) { b0 = pb.at; b1 = pb.p; a0 = S0[ip].dep - 4 - dv; }
          else { b0 = pb.at; b1 = pb.p; a0 = pb.t; }
          var bk = tr.day + ":" + a0 + ":" + b0 + ">" + b1;
          if (!seen[bk]) { seen[bk] = 1; out.push({ line: BUS, dir: tr.dir, day: tr.day, t0: a0, nr: "", bus: 1, pbus: 1, of: tr, stops: [{ s: b0, i: -1, arr: a0, dep: a0, tr: "" }, { s: b1, i: -1, arr: a0 + dv, dep: a0 + dv, tr: "" }] }); }
          return;
        }
        if (tr.bseg) {
          /* storing op één station: bus van de laatste halte vóór het station, langs het station, naar de eerste halte erna */
          /* bus in plaats van de trein: hij is op het gestoorde station op de tijd van de trein (vertrek 1 min later) */
          var g = tr.bseg, ids = g.map(function (x) { return typeof x === "object" ? x.s : x; }), drv = busMin;
          var si = ids.indexOf(tr.bseg_at || (K && K.at)), T = [], bs = [];
          if (tr.bt != null && si >= 0) { T[si] = tr.bt; for (var k1 = si - 1; k1 >= 0; k1--) T[k1] = T[k1 + 1] - drv(ids[k1], ids[k1 + 1]) - 1; for (var k2 = si + 1; k2 < ids.length; k2++) T[k2] = T[k2 - 1] + 1 + drv(ids[k2 - 1], ids[k2]); }
          else { var f0 = typeof g[0] === "object" ? g[0].dep : (typeof g[1] === "object" ? g[1].arr - 20 : 0); T[0] = f0; for (var k3 = 1; k3 < ids.length; k3++) T[k3] = T[k3 - 1] + (k3 > 1 ? 1 : 0) + drv(ids[k3 - 1], ids[k3]); }
          ids.forEach(function (id, k) { bs.push({ s: id, i: -1, arr: T[k], dep: T[k] + (k > 0 && k < ids.length - 1 ? 1 : 0), tr: "" }); });
          var key = tr.day + ":" + bs[0].dep + ":" + bs.map(function (x) { return x.s; }).join(">");
          if (bs.length > 1 && !seen[key]) { seen[key] = 1; out.push({ line: BUS, dir: tr.dir, day: tr.day, t0: tr.t0, nr: "", bus: 1, of: tr, stops: bs }); }
          return;
        }
        if (!tr.cx && !tr.bx) return; var S = tr.stops, j = 0, hit = function (z) { return z.cx || z.bx; };
        while (j < S.length - 1) {
          if (!hit(S[j])) { j++; continue; } var j0 = j; while (j < S.length - 1 && hit(S[j])) j++;
          /* alleen een bus als het moet: stations zonder andere trein krijgen een bus naar het dichtstbijzijnde station met treinen;
             verder alleen een bus als er geen trein (eventueel met overstap) is die er ongeveer even snel komt */
          var sub = busSpan(S, j0, j, tr, RUN);
          if (!sub) continue;
          var bs = [], t = S[sub[0]].dep;
          for (var k = sub[0]; k <= sub[1]; k++) {
            if (k > sub[0]) t += busMin(S[k - 1].s, S[k].s);
            var dep = k < sub[1] ? t + (k > sub[0] ? 1 : 0) : t; bs.push({ s: S[k].s, i: -1, arr: t, dep: dep, tr: "" }); t = dep;
          }
          var key = tr.day + ":" + bs[0].dep + ":" + bs.map(function (x) { return x.s; }).join(">");
          if (!seen[key]) { seen[key] = 1; out.push({ line: BUS, dir: tr.dir, day: tr.day, t0: tr.t0, nr: "", bus: 1, of: tr, stops: bs }); }
        }
      });
    });
    return out;
  }
  /* alle ritten van een dag (lijnen, extra ritten en bussen), bewaard tot het net of de storing verandert */
  function allTrips(day) {
    disOn(); var k = dayStart(day).getTime(); if (AC[k]) return AC[k];
    var o = []; lines(day).forEach(function (l) { o = o.concat(trips(l, day)); }); return (AC[k] = o.concat(busTrips(day)));
  }
  /* eerste plek in een op tijd (t of dep) gesorteerde lijst met tijd >= v */
  function lowB(L, v, key) { key = key || "t"; var a = 0, b = L.length; while (a < b) { var m = (a + b) >> 1; if (L[m][key] < v) a = m + 1; else b = m; } return a; }
  /* index per station: welke ritten vertrekken (of rijden door) op die dag, met de tijd */
  function dayIdx(day) {
    var k = dayStart(day).getTime(); if (DX[k]) return DX[k]; var I = {};
    allTrips(day).forEach(function (tr) { for (var j = 0; j < tr.stops.length - 1; j++) { var x = tr.stops[j]; (I[x.s] || (I[x.s] = [])).push({ tr: tr, j: j, t: ms(tr, x.dep) }); } });
    for (var s0 in I) I[s0].sort(function (a, b) { return a.t - b.t; });
    return (DX[k] = I);
  }
  /* Tijden van een rit als echte tijdstempel (ms), ook op de nachten van zomer- en wintertijd.
     Het vertrek van de rit (t0, minuten na middernacht) is een kloktijd uit de dienstregeling; de minuten daarna zijn echte rijtijd.
     Zonder klokwissel in de buurt is het gewoon dag + minuten (snel); met een klokwissel rekent de kalender het uit.
     02:30 op de nacht van de zomertijd bestaat niet en wordt 03:30; op de nacht van de wintertijd geldt de eerste 02:30. */
  var WC = {};
  function wall(day, m) {
    var f = WC[day]; if (f == null) { var o0 = new Date(day).getTimezoneOffset(), o1 = new Date(day + 3 * 864e5).getTimezoneOffset(); f = WC[day] = o0 === o1 ? 1 : 0; }
    if (f) return day + m * 6e4;
    var D = new Date(day); return new Date(D.getFullYear(), D.getMonth(), D.getDate(), 0, m).getTime();
  }
  function ms(trip, m) { var t0 = trip.t0 != null ? trip.t0 : m; return wall(trip.day, t0) + (m - t0) * 6e4; }
  /* vertrekken van een station vanaf een tijdstip (ook ritten van gisteren die na middernacht rijden) */
  /* ---------- Treindienst: tijdelijke spoorwijzigingen (NET.td) bovenop HS Net. Leeg = geen effect. ----------
     {k:"r", s: station, ln: lijn-id (extra rit: "sx-…"), nr: treinnummer ("" = alle ritten van die lijn), d: datum, to: nieuw spoor}
     {k:"x", s, tr, from, until}: spoor buiten dienst; de verplaatste ritten staan als losse "r"-regels met g = id van de "x". */
  function tdLid(l) { return l ? (l.of ? l.of.id : l.id) : ""; }
  function tdFind(stId, l, nr, day) {
    var T = NET && NET.td; if (!T || !T.length) return null; var lid = tdLid(l), d = ymd(new Date(day)), hit = null;
    T.forEach(function (r) { if (r.k !== "r" || r.s !== stId || r.ln !== lid || !r.to) return; if (r.d && r.d !== d) return; if (r.nr && String(r.nr) !== String(nr || "")) return; if (!hit || (r.nr && !hit.nr)) hit = r; });
    return hit;
  }
  function tdApply(e, stId) { if (!e || e.bus || !e.trip) return e; var r = tdFind(stId, e.line, e.nr, e.trip.day); if (r && String(r.to) !== String(e.tr || "")) { e.tr0 = e.tr || ""; e.tr = r.to; e.sw = r.id; } return e; }
  function departures(stId, from, n, opt) {
    var withPass = !!(opt && opt.pass);
    from = from || new Date(); var out = [], d0 = dayStart(from), lo = from.getTime() - 3e4;
    [-1, 0, 1].forEach(function (dd) {
      var L = dayIdx(addDay(d0, dd))[stId] || [], got = 0, q0 = lowB(L, lo);
      for (var q = q0; q < L.length && got < (n || 20); q++) {
        var e = L[q], tr = e.tr, j = e.j, x = tr.stops[j], t = e.t, np = !!(tr.line && tr.line.sx && tr.line.sx.np); if (x.abEnd) continue; if (x.ps && (x.cx || x.fine)) continue; if (x.cx && !(opt && opt.nacht) && ((tr.dk || (tr.of && tr.of.dk)) || {}).type === "nacht") continue; /* nachtonderbreking: niet "rijdt niet", de trein staat er gewoon niet */ if ((x.ps || np) && !withPass) continue; got++;
  out.push({ pass: x.ps ? 1 : 0, np: np && !x.ps ? 1 : 0, npr: np ? (tr.line.sx.npr || "") : "", nprf: np ? (tr.line.sx.nprf || "") : "", why: tr.dk || (tr.of && tr.of.dk) || null, t: t, trip: tr, j: j, line: tr.line, nr: tr.nr, tr: x.tr, x: !!x.cx, bus: !!tr.bus, dl: x.dl || 0, om: tr.om || null, cut: tr.cut || null, ins: tr.ins || null, pt: x.pd != null ? ms(tr, x.pd) : t, dest: tr.dest0 || tr.stops[tr.stops.length - 1].s, via: tr.stops.slice(j + 1, -1).map(function (y) { return y.s; }) });
      }
    });
    if (withPass) SXL.forEach(function (l) { var x = l.sx; var A = sxAbort(x); if (!A || A.last || A.s !== stId || A.until < lo || from.getTime() < A.arr - END_PRE * 6e4) return; if (!x.np && A.j === 0) return;
      var tm0 = sxTimes(x), px = x.np ? 0 : 1;
      out.push({ pass: 0, np: 1, px: px, dest0: px && tm0 ? tm0[tm0.length - 1].s : "", ab: 1, end: 1, stand: A.until, npr: x.npr || "", nprf: x.nprf || "", why: null, t: A.arr, trip: { line: l, day: A.d0, t0: 0, nr: x.nr || "", stops: [] }, j: 0, line: l, nr: x.nr || "", tr: A.tr, x: false, bus: false, dl: 0, om: null, cut: null, ins: null, pt: A.arr, dest: A.s, via: [] }); });
    /* testrit op zijn eindstation: vanaf END_PRE min voor aankomst "komt aan", daarna AB_STAND min "rangeren" (Niet instappen), dan leeg weg */
    if (withPass) SXL.forEach(function (l) { var x = l.sx; if (!x.np) return; [-1, 0].forEach(function (dd) {
      var P = trips(l, addDay(from, dd)); if (!P.length || P.some(function (t) { return t.ab; })) return; var tr = null; P.forEach(function (t) { if (!t.bus && !t.cx) tr = t; }); if (!tr) return;
      var S = tr.stops, e = S[S.length - 1]; if (e.s !== stId) return; var arr = ms(tr, e.arr), until = arr + AB_STAND * 6e4; if (until < lo || from.getTime() < arr - END_PRE * 6e4) return;
      out.push({ pass: 0, np: 1, end: 1, stand: until, npr: x.npr || "", nprf: x.nprf || "", why: null, t: arr, trip: tr, j: S.length - 1, line: l, nr: tr.nr || x.nr || "", tr: e.tr || "", x: false, bus: false, dl: e.dl || 0, om: null, cut: null, ins: null, pt: arr, dest: e.s, via: [] }); }); });
    out.forEach(function (e) { if (!e.end) tdApply(e, stId); });
    out.sort(function (a, b) { return a.t - b.t; }); return out.slice(0, n || 20);
  }
  /* ---------- Materieel (licht): vlootlijst NET.fl = [{nr, mt, dp}] en per dag automatisch berekende omlopen ----------
     Elke rit (ook elke tak van een vleugellijn en elke extra rit) krijgt de treinstellen van zijn soort (mt, mtn stuks; gekoppeld ook mt2).
     Volgorde van vertrek: eerst een stel dat al op het beginstation staat en lang genoeg gekeerd heeft (keertijd van de lijn), anders een
     stel dat vandaag nog niet gereden heeft (liefst met dat station als depot). Elke dag begint opnieuw vanuit de depots.
     Geen stel van die soort meer vrij: de rit krijgt geen nummers (borden tonen dan alleen het type). */
  function fleetOn() { return !!(NET && NET.fl && NET.fl.length); }
  function needOf(l) {
    var r = [], add = function (m, n) { if (!m || !TYPES[m]) return; for (var i = 0; i < Math.max(1, Math.min(4, +n || 1)); i++) r.push(m); };
    if (!l || l.bus) return r; add(l.mt, l.mtn); if (!l.wing && !l.sx && !(l.vl && l.vl.at) && l.mt2) add(l.mt2, l.mtn2); return r;
  }
  function ukey(tr) { return (tr.line ? tr.line.id : "") + "|" + (tr.nr || "") + "|" + tr.day + "|" + (tr.stops && tr.stops.length ? tr.stops[0].dep : 0); }
  function units(date) {
    if (!fleetOn()) return null; disOn(); var d0 = dayStart(date).getTime(); if (UC[d0]) return UC[d0];
    var REP = {}, F = NET.fl.filter(function (f) { return f && f.nr && TYPES[f.mt]; }).map(function (f) { return { f: f, at: "", free: 0, used: 0, om: [] }; }), T = [], A = {};
    allTrips(new Date(d0)).forEach(function (tr) {
      if (tr.bus || tr.cx || tr.day !== d0 || !tr.stops || tr.stops.length < 2 || !tr.line) return; var S = tr.stops, a = -1, z = -1;
      for (var i = 0; i < S.length; i++) if (!S[i].cx) { if (a < 0) a = i; z = i; } if (a < 0 || z <= a) return;
      var need = needOf(tr.line); if (!need.length) return; var ln = tr.line.of || tr.line;
      T.push({ tr: tr, need: need, a: S[a].s, z: S[z].s, t0: ms(tr, S[a].dep), t1: ms(tr, S[z].arr), kt: Math.max(2, +ln.kt || 10) * 6e4 });
    });
    T.sort(function (x, y) { return x.t0 - y.t0 || x.t1 - y.t1; });
    var FT = {}; F.forEach(function (u) { (FT[u.f.mt] = FT[u.f.mt] || []).push(u); });
    T.forEach(function (o) {
      var got = [];
      o.need.forEach(function (m) {
        var best = null, bs = 1e18;
        (FT[m] || []).forEach(function (u) { if (got.indexOf(u) >= 0 || !u.used || u.at !== o.a || u.free + o.kt > o.t0) return; if (u.free < bs) { bs = u.free; best = u; } });
        /* geen stel op het beginstation: een stel dat elders klaarstaat rijdt leeg naar het beginstation (rijtijd ruw geschat, plus 15 min marge) */
        if (!best) (FT[m] || []).forEach(function (u) { if (got.indexOf(u) >= 0 || !u.used || u.at === o.a) return; var rk = u.at + ">" + o.a, rm = REP[rk];
          if (rm == null) { var A0 = st(u.at), B0 = st(o.a); rm = REP[rk] = A0 && B0 ? (km(A0, B0) * 1.3 / 90 * 60 + 15) * 6e4 : 1e15; }
          var ready = u.free + o.kt + rm; if (ready <= o.t0 && rm < bs) { bs = rm; best = u; } });
        if (!best) bs = 1e18;
        if (!best) (FT[m] || []).forEach(function (u) { if (got.indexOf(u) >= 0 || u.used) return; var sc = u.f.dp === o.a ? 0 : !u.f.dp ? 1 : 2; if (sc < bs) { bs = sc; best = u; } });
        if (best) got.push(best);
      });
      got.forEach(function (u) { u.used = 1; u.at = o.z; u.free = o.t1; u.om.push(o.tr); });
      if (got.length) A[ukey(o.tr)] = got.map(function (u) { return u.f; });
    });
    var OM = {}; F.forEach(function (u) { OM[u.f.nr] = u.om; });
    return (UC[d0] = { by: A, om: OM });
  }
  /* treinstellen van een rit (lijst {nr, mt, dp}) of null */
  function stock(tr) { if (!tr || !fleetOn()) return null; var U = units(new Date(tr.day)); return U ? (U.by[ukey(tr)] || null) : null; }
  /* omloop van één stel op een dag: de ritten op volgorde; next(tr, nr) = de rit die dat stel hierna rijdt */
  function omloop(nr, date) { var U = units(date || new Date()); return U ? (U.om[nr] || []) : []; }
  function stockNext(tr, nr) { var O = omloop(nr, new Date(tr.day)), k = ukey(tr), i = -1; for (var q = 0; q < O.length; q++) if (ukey(O[q]) === k) { i = q; break; } return i >= 0 && i < O.length - 1 ? O[i + 1] : null; }
  /* dienstvensters van een station, precies volgens de lijntijden in HS Net: per lijn en per dienstdag loopt het venster van de
     eerste tot de laatste vertrektijd op dit station. Vensters die elkaar raken of overlappen worden samengevoegd. */
  function svcWin(stId, now) {
    var d0 = dayStart(new Date(now)), W = [];
    [-1, 0, 1].forEach(function (dd) {
      var G = {};
      (dayIdx(addDay(d0, dd))[stId] || []).forEach(function (e) {
        var tr = e.tr, x = tr.stops[e.j]; if (tr.bus || x.ps || (tr.line && tr.line.sx)) return; var k = (tr.line && tr.line.id) || "?", t = e.t; /* extra ritten bepalen het dienstvenster niet */
        if (!G[k]) G[k] = [t, t]; else { G[k][0] = Math.min(G[k][0], t); G[k][1] = Math.max(G[k][1], t); }
      });
      for (var k in G) W.push(G[k]);
    });
    W.sort(function (a, b) { return a[0] - b[0]; }); var M = [];
    W.forEach(function (w) { var L = M[M.length - 1]; if (L && w[0] <= L[1] + 6e4) L[1] = Math.max(L[1], w[1]); else M.push([w[0], w[1]]); });
    return M;
  }
  /* ---------- uitleg per rit: wat er gebeurt (gevolg) en waarom (oorzaak) ---------- */
  function hmT(t, fr) { var d = new Date(t), p = function (n) { return String(n).padStart(2, "0"); }; return fr ? d.getHours() + "h" + p(d.getMinutes()) : p(d.getHours()) + ":" + p(d.getMinutes()); }
  function nmId(id, fr) { var x = st(id); return x ? name(x, fr) : "?"; }
  /* gevolg van één rit(stuk) of vertrek: {x, cut, ins, om, dl, bus} */
  function fxText(d, fr) {
    if (d.bus) return fr ? "Bus de remplacement" : "Vervangende bus";
    if (d.x || d.cx) return fr ? "Supprimé" : "Rijdt niet";
    var p = [];
    if (d.cut) p.push((fr ? "Pas au-delà de " : "Niet verder dan ") + nmId(d.dest || (d.stops && d.stops[d.stops.length - 1].s), fr));
    if (d.ins) p.push(fr ? "Train supplémentaire" : "Ingelegde trein");
    if (d.om && d.om.seg) { p.push(fr ? "Dévié" + (d.om.d ? " (+" + d.om.d + " min)" : "") : "Rijdt om" + (d.om.d ? " (+" + d.om.d + " min)" : "")); if (d.om.sk && d.om.sk.length) p.push((fr ? "sans arrêt à " : "stopt niet in ") + d.om.sk.map(function (x) { return nmId(x, fr); }).join(", ")); }
    else if (d.om) p.push(d.om.ds || !d.om.d ? (fr ? "Sans arrêt à " : "Stopt niet in ") + nmId(d.om.at, fr) : (fr ? "Dévié (+" + d.om.d + " min)" : "Rijdt om (+" + d.om.d + " min)"));
    if (d.dl && !d.om) p.push("+" + d.dl + " min");
    return p.join(" · ");
  }
  /* oorzaak: welke storing, waar en wanneer */
  function whyText(D, fr) {
    if (!D) return "";
    var ty = D.plan && D.type !== "nacht" ? (fr ? "travaux planifiés" : "geplande werkzaamheden") : D.type === "staking" ? (fr ? "grève" : "staking") : D.type === "werkzaamheden" ? (fr ? "travaux" : "werkzaamheden") : D.type === "nacht" ? (fr ? "interruption de nuit" : "nachtonderbreking") : (fr ? "perturbation" : "storing");
    var wh = (D.hsl || []).length ? (fr ? " sur " : " op ") + D.hsl.map(function (n) { return hslName(n, fr); }).join(", ") : D.at ? (fr ? " à " : " in ") + nmId(D.at, fr) : (D.dis || []).length ? (D.dis || []).map(function (x) { return (fr ? " entre " : " tussen ") + nmId(x.a, fr) + (fr ? " et " : " en ") + nmId(x.b, fr); }).join(fr ? " et" : " en") : (D.ln || []).length ? (fr ? " sur " : " op ") + (D.ln.length > 2 ? D.ln.length + (fr ? " lignes" : " treinseries") : D.ln.map(function (id) { var l = line(id); return l ? lab(l, fr) : ""; }).filter(Boolean).join(", ")) : "";
    var tm = (D.from || D.t) ? " (" + hmT(D.from || D.t, fr) + (D.until ? "–" + hmT(D.until, fr) : "") + ")" : "";
    return (fr ? "En raison de " : "Door ") + ty + wh + tm;
  }
  /* voorbeeld van een storing vóór het opslaan: wat gebeurt er de komende 3 uur? (zet de echte status daarna terug) */
  function disPreview(stat, win) {
    var old = STAT, oldP = NET.plan, now = Date.now(), r = { ritten: 0, uit: 0, kort: 0, om: 0, vt: 0, bus: 0, ln: {} }, L = [];
    var w0 = win && win.from ? +win.from : now, w1 = win && win.to ? Math.min(+win.to, w0 + 864e5) : w0 + 3 * 36e5;
    try {
      NET.plan = []; setDis(stat ? Object.assign({ t: now - 6e4 }, stat) : null);
      for (var D0 = addDay(dayStart(new Date(w0)), -1); D0.getTime() <= w1; D0 = addDay(D0, 1)) {
        lines(D0).forEach(function (l) { var seen = {}; trips(l, D0).forEach(function (tr) {
          var t0 = ms(tr, tr.stops[0].dep), t1 = ms(tr, tr.stops[tr.stops.length - 1].arr); if (t1 < w0 || t0 > w1) return;
          var k = tr.nr + "|" + tr.dir + "|" + tr.day, hit = tr.cx || tr.cut || tr.ins || tr.om || tr.dl;
          if (!hit) return; if (!seen[k]) { seen[k] = { l: l, nr: tr.nr, t: t0, from: tr.stops[0].s, to: tr.dest0 || tr.stops[tr.stops.length - 1].s, P: [] }; r.ritten++; r.ln[l.id] = 1; L.push(seen[k]); } seen[k].P.push(tr); if (t0 < seen[k].t) { seen[k].t = t0; seen[k].from = tr.stops[0].s; }
          if (tr.cx) r.uit++; else if (tr.cut) r.kort++; else if (tr.om) r.om++; else if (tr.dl) r.vt++; }); });
        r.bus += busTrips(D0).filter(function (b) { var t = ms(b, b.stops[0].dep); return t >= w0 - 36e5 && t <= w1; }).length; }
    } catch (e) { r.err = String(e && e.message || e); }
    /* telling per rit (uit/kort/om/vt tellen hierboven deelritten); elke rit valt in precies één groep */
    r.per = { uit: 0, kort: 0, om: 0, vt: 0 };
    L.forEach(function (e) { var P = e.P; if (P.every(function (p) { return p.cx; })) r.per.uit++; else if (P.some(function (p) { return p.cx || p.cut || p.ins; })) r.per.kort++; else if (P.some(function (p) { return p.om; })) r.per.om++; else r.per.vt++; });
    /* per rit één regel met alle gevolgen samen */
    r.list = L.sort(function (a, b) { return a.t - b.t; }).slice(0, 60).map(function (e) {
      var nl = [], fr = [], add = function (a, b) { if (nl.indexOf(a) < 0) { nl.push(a); fr.push(b); } }, allX = e.P.every(function (p) { return p.cx; });
      e.P.forEach(function (p) {
        if (allX) return; if (p.cx) add("deels uitgevallen", "partiellement supprimé");
        if (p.cut) add("niet verder dan " + nmId(p.stops[p.stops.length - 1].s, false), "pas au-delà de " + nmId(p.stops[p.stops.length - 1].s, true));
        if (p.ins) add("ingelegd vanaf " + nmId(p.stops[0].s, false), "repart de " + nmId(p.stops[0].s, true));
        if (p.om) add(fxText({ om: p.om }, false).toLowerCase(), fxText({ om: p.om }, true).toLowerCase());
        if (p.dl && !p.om) add("+" + p.dl + " min", "+" + p.dl + " min");
      });
      if (allX) { nl = ["rijdt niet"]; fr = ["supprimé"]; }
      return { t: e.t, line: e.l, nr: e.nr, from: e.from, to: e.to, nl: nl.join(", "), fr: fr.join(", ") };
    });
    NET.plan = oldP; setDis(old); r.ln = Object.keys(r.ln).length; return r;
  }
  /* Welke treinen vallen uit op een dag? Eén regel per trein (ritten die die kalenderdag vertrekken), uit de live storing (stat = ?hsstatus, mag null zijn),
     de planning (NET.plan), nachtonderbrekingen en geannuleerde extra ritten.
     k = "uit" (hele rit) of "deel"; cx = de stukken die vervallen [{a, b, dep, arr}] (ms); D = oorzaken; nr = treinnummer (tak: 1910B); van/naar/t/arr = volgens plan. */
  function uitval(day, stat) {
    var old = STAT, out = [], lo = dayStart(new Date(day)), a0 = lo.getTime(), a1 = addDay(lo, 1).getTime();
    setDis(stat && stat.auto ? (stat.meer ? { type: "operationeel", meer: stat.meer } : null) : stat || null);
    try {
      [addDay(lo, -1), lo].forEach(function (D0) { lines(D0).forEach(function (l) {
        if (l.bus) return; var G = {}, O = [], AB = l.sx ? sxAbort(l.sx) : null;
        if (AB && AB.d0 === dayStart(D0).getTime() && !AB.last) { /* in HS Net geannuleerde extra rit */
          var tm = sxTimes(l.sx), z = tm.length - 1, q = { day: AB.d0 }, t = ms(q, tm[0].dep); if (t < a0 || t >= a1) return;
          out.push({ line: l, nr: String(l.sx.nr || ""), k: AB.j === 0 ? "uit" : "deel", t: t, arr: ms(q, tm[z].arr), from: tm[0].s, to: tm[z].s, np: l.sx.np ? 1 : 0, ab: 1, D: [], cx: [{ a: AB.s, b: tm[z].s, dep: ms(q, tm[AB.j].dep), arr: ms(q, tm[z].arr) }] }); return;
        }
        trips(l, D0).forEach(function (tr) { if (tr.bus || !tr.stops || tr.stops.length < 2) return; var k = tr.nr + "|" + tr.dir + "|" + tr.t0 + (tr.hslx ? "|" + tr.stops[0].i : ""); if (!G[k]) O.push(G[k] = []); G[k].push(tr); });
        O.forEach(function (P) { var X = P.filter(function (p) { return p.cx; }); if (!X.length) return;
          var pd = function (p, x) { return ms(p, x.pd != null ? x.pd : x.dep); }, pa = function (p, x) { return ms(p, x.pa != null ? x.pa : x.arr); }, s0 = null, s1 = null;
          P.forEach(function (p) { var f = p.stops[0], e = p.stops[p.stops.length - 1]; if (!s0 || pd(p, f) < s0.t) s0 = { t: pd(p, f), s: f.s }; if (!s1 || pa(p, e) > s1.t) s1 = { t: pa(p, e), s: e.s }; });
          if (s0.t < a0 || s0.t >= a1) return; var D = [], nr = P[0].nr || "";
          X.forEach(function (p) { if (p.dk && D.indexOf(p.dk) < 0) D.push(p.dk); });
          var C = X.map(function (p) { var e = p.stops[p.stops.length - 1]; return { a: p.stops[0].s, b: e.s, dep: pd(p, p.stops[0]), arr: pa(p, e) }; }).sort(function (x, y) { return x.dep - y.dep; }), M = [];
          C.forEach(function (c) { var w = M[M.length - 1]; if (w && w.b === c.a) { w.b = c.b; w.arr = c.arr; } else M.push(c); });
          out.push({ line: l, nr: nr && l.wing ? nr + "BCDE".charAt(l.vk || 0) : nr, k: X.length === P.length ? "uit" : "deel", t: s0.t, arr: s1.t, from: s0.s, to: s1.s, np: l.sx && l.sx.np ? 1 : 0, D: D, cx: M });
        });
      }); });
    } finally { setDis(old); }
    return out.sort(function (x, y) { return x.t - y.t || String(x.nr).localeCompare(String(y.nr)); });
  }
  /* geplande werkzaamheden: die nu lopen, en die binnen 'dagen' beginnen */
  function plans() { return (NET.plan || []).concat(meer()).sort(function (a, b) { return a.from - b.from; }); }
  function planNow(t) { t = t || Date.now(); return plans().filter(function (p) { return p.from <= t && t < p.until; }); }
  function planNext(t, days) { t = t || Date.now(); var hi = t + (days || 7) * 864e5; return plans().filter(function (p) { return p.from > t && p.from <= hi; }); }
  /* nachtonderbreking van het hele net, volgens de lijntijden: van het einde van de laatste rit tot het begin van de eerste rit erna.
     Rijdt er nu nog een trein, dan begint de onderbreking als de laatste rit klaar is. Geeft {from, to} (ms) of null als er geen gat is. */
  function netNight(now, skipNT) {
    now = now ? +now : Date.now(); var d0 = dayStart(new Date(now)), W = [];
    [-1, 0, 1].forEach(function (dd) { var day = addDay(d0, dd);
      /* per lijn en dienstdag één venster (eerste vertrek tot laatste aankomst), zodat de tijd tussen twee ritten geen "gat" is */
      var G = {}; allTrips(day).forEach(function (tr) { if (tr.bus || tr.stops.length < 2 || (skipNT && tr.line && tr.line.cat === "NT")) return; var k = (tr.line && tr.line.id) || "?", a = ms(tr, tr.stops[0].dep), b = ms(tr, tr.stops[tr.stops.length - 1].arr);
        if (!G[k]) G[k] = [a, b]; else { G[k][0] = Math.min(G[k][0], a); G[k][1] = Math.max(G[k][1], b); } });
      for (var k in G) W.push(G[k]); });
    if (!W.length) return null;
    W.sort(function (a, b) { return a[0] - b[0]; }); var M = [];
    W.forEach(function (w) { var L = M[M.length - 1]; if (L && w[0] <= L[1] + 6e4) L[1] = Math.max(L[1], w[1]); else M.push([w[0], w[1]]); });
    for (var i = 0; i < M.length; i++) {
      if (now < M[i][0]) return { from: now, to: M[i][0] };
      if (now <= M[i][1]) return M[i + 1] ? { from: M[i][1], to: M[i + 1][0] } : null;
    }
    return null;
  }
  /* nachtonderbreking: buiten de dienstvensters van het station (volgens de lijntijden) tonen borden niets; binnen een venster
     alleen de vertrekken tot het einde van dat venster. Rijdt er een nachtlijn, dan loopt het venster door en blijven de tijden staan. */
  function nightTrim(list, now, stId) {
    now = now ? +now : Date.now(); var R = nightTrim0(list, now, stId), w = stId ? nbNext(NET, now, STAT) : null; if (!w) return R;
    /* nachtonderbreking: tot een half uur voor het einde geen treinen van erna; is het bord leeg, dan "Nachtonderbreking" (nb = {from, to, n}) */
    var L = now >= w.to - PRE_WIN * 6e4 ? R.list : R.list.filter(function (x) { return x.t < w.to; });
    if (L.length) return { list: L, night: false };
    if (now >= w.from - 6e4 || ((R.list.length || R.night) && w.from - now <= 3 * 36e5)) return { list: [], night: true, nb: w };
    return { list: L, night: R.night || R.list.length > 0 };
  }
  function nightTrim0(list, now, stId) {
    now = now ? +now : Date.now(); if (!stId) return { list: list, night: false };
    var cur = null, SW = svcWin(stId, now); if (!SW.length) return { list: list, night: false }; /* station zonder gewone treinen: geen 'einde dienstregeling', gewoon geen trein */
    SW.forEach(function (w) { if (w[0] - PRE_WIN * 6e4 <= now && now <= w[1] + 6e4) cur = w; }); /* een half uur voor de eerste trein van een venster (bijv. nachttrein) staat hij al op het bord */
    var own = function (x) { return x.np || (x.line && x.line.sx); }; /* extra ritten en testritten zijn met de hand ingelegd: die staan er altijd, ook buiten de gewone dienst */
    if (!cur) { var keep = list.filter(own); return { list: keep, night: !keep.length }; }
    var out = list.filter(function (x) { return own(x) || x.t <= cur[1] + 6e4; });
    return { list: out, night: !out.length };
  }
  /* reisplanner: earliest-arrival via de Connection Scan Algorithm, met overstaptijd */
  function connDay(day) {
    var k = dayStart(day).getTime(); if (CC[k]) return CC[k]; var C = [];
    allTrips(day).forEach(function (tr, ti) {
      if (tr.line.sx && tr.line.sx.np) return; /* testrit / niet voor reizigers: niet in de reisplanner */
      var id = tr.line.id + "/" + tr.day + "/" + tr.dir + "/" + tr.nr + "/" + ti;
      for (var j = 0; j < tr.stops.length - 1; j++) {
        var a = tr.stops[j], b = tr.stops[j + 1]; if (a.cx) continue;
        C.push({ f: a.s, to: b.s, dep: ms(tr, a.dep), arr: ms(tr, b.arr), trip: tr, tid: id, j: j, fps: a.ps ? 1 : 0, tps: b.ps ? 1 : 0 });
      }
    });
    return (CC[k] = C);
  }
  function connections(from, hours) {
    var d0 = dayStart(from), k = "w" + d0.getTime(), lo = from.getTime() - 6e4, hi = from.getTime() + (hours || 14) * 36e5;
    var C = CC[k]; if (!C) { C = []; [-1, 0, 1].forEach(function (dd) { C = C.concat(connDay(addDay(d0, dd))); }); C.sort(function (x, y) { return x.dep - y.dep || x.arr - y.arr; }); CC[k] = C; }
    var a = lowB(C, lo, "dep"), b = lowB(C, hi + 1, "dep"); return C.slice(a, b);
  }
  function scan(C, A, B, t0, mt) {
    var S = {}, T = {}, J = {}, ride = {}; S[A] = t0;
    for (var i = lowB(C, t0, "dep"); i < C.length; i++) {
      var c = C[i];
      if (S[B] != null && c.dep >= S[B]) break;
      var onTrip = !!T[c.tid];
      var can = onTrip || (!c.fps && S[c.f] != null && (c.f === A ? S[c.f] <= c.dep : S[c.f] + mt * 6e4 <= c.dep));
      if (!can) continue; if (!onTrip) T[c.tid] = c;
      if (!c.tps && (S[c.to] == null || c.arr < S[c.to])) { S[c.to] = c.arr; J[c.to] = { enter: T[c.tid], exit: c }; }
    }
    if (S[B] == null) return null;
    var legs = [], cur = B, guard = 0;
    while (cur !== A && guard++ < 50) { var jj = J[cur]; if (!jj) return null; legs.unshift(jj); cur = jj.enter.f; }
    return legs.map(function (x) {
      var tr = x.enter.trip, a = x.enter.j, b = x.exit.j + 1;
      return { line: tr.line, trip: tr, nr: tr.nr, from: x.enter.f, to: x.exit.to, dep: x.enter.dep, arr: x.exit.arr, tr: tr.stops[a].tr, trTo: tr.stops[b].tr,
        stops: tr.stops.slice(a, b + 1).map(function (s) { var o = { s: s.s, arr: ms(tr, s.arr), dep: ms(tr, s.dep) }; if (s.vp) o.vp = s.vp; return o; }) };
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
  function tripKm(leg) { var d = 0; for (var i = 1; i < leg.stops.length; i++) { var a = st(leg.stops[i - 1].s), b = st(leg.stops[i].s); if (a && b) { useType(tyOf(leg.line)); var r = route(a.id, b.id); useType(null); d += r ? r.km : km(a, b) * 1.2; } } return d; }


  /* ---------- Net nalopen op bouwfouten (Worker bij het opslaan, HS Net, nachtcontrole) ----------
     Verbetert ter plekke wat maar één ding kan betekenen (getal of tijd als tekst) en meldt wat de motor niet aankan.
     Onbekende velden blijven staan. Geeft {fix: [tekst], err: [{g, id, nl, fr}]}. Verwijzingen naar iets dat weg is horen bij "Net controleren". */
  function fixNet(n) {
    var R = { fix: [], err: [] }, ID = /^[A-Za-z0-9_-]{1,40}$/, obj = function (o) { return !!o && typeof o === "object" && !Array.isArray(o); };
    var bad = function (g, id, nl, fr) { R.err.push({ g: g, id: typeof id === "string" ? id : "", nl: nl, fr: fr }); };
    var NM = { f: ["frequentie", "fréquence"], af: ["frequentie van de avonddienst", "fréquence du soir"], rt: ["rijtijd", "temps de parcours"], dw: ["stoptijd", "temps d’arrêt"], kt: ["keertijd", "temps de retournement"], mtn: ["aantal treinstellen", "nombre de rames"], mtn2: ["aantal treinstellen (tweede soort)", "nombre de rames (deuxième type)"], rtn: ["aantal rijtuigen", "nombre de voitures"], dn: ["nummer van de tak", "numéro de la branche"], v: ["snelheid", "vitesse"], sp: ["aantal sporen", "nombre de voies"], x: ["plek op de kaart", "position sur la carte"], y: ["plek op de kaart", "position sur la carte"], cap: ["capaciteit", "capacité"] };
    var num = function (o, k, lo, hi, C, req) { var v = o[k]; if (v === undefined || v === null || v === "") { if (req) bad(C.g, C.id, C.nl + ": " + (NM[k] || [k])[0] + " ontbreekt.", C.fr + " : " + (NM[k] || [k, k])[1] + " manque."); return; }
      if (typeof v === "string" && /^\s*-?\d+([.,]\d+)?\s*$/.test(v)) { o[k] = +v.trim().replace(",", "."); R.fix.push(C.nl + ": " + k + " “" + v + "” → " + o[k]); v = o[k]; }
      if (typeof v !== "number" || !isFinite(v) || v < lo || v > hi) bad(C.g, C.id, C.nl + ": " + (NM[k] || [k])[0] + " klopt niet (" + String(v).slice(0, 20) + ").", C.fr + " : " + (NM[k] || [k, k])[1] + " incorrect (" + String(v).slice(0, 20) + ")."); };
    var tijd = function (o, k, C, req) { var v = o[k]; if (v === undefined || v === null || v === "") { if (req) bad(C.g, C.id, C.nl + ": " + (k === "a" ? "eerste" : "laatste") + " trein ontbreekt.", C.fr + " : " + (k === "a" ? "premier" : "dernier") + " train manque."); return; }
      if (typeof v === "string" && /^\d:[0-5]\d$/.test(v)) { o[k] = "0" + v; R.fix.push(C.nl + ": tijd " + v + " → " + o[k]); return; }
      if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) bad(C.g, C.id, C.nl + ": tijd klopt niet (" + String(v).slice(0, 20) + ").", C.fr + " : heure incorrecte (" + String(v).slice(0, 20) + ")."); };
    var lijst = function (A, g, w, wf, fn) { var S = {}; A.forEach(function (o, i) { if (!obj(o) || typeof o.id !== "string" || !ID.test(o.id)) { bad(g, "", w + " " + (i + 1) + " heeft geen geldig id.", wf + " " + (i + 1) + " sans identifiant valide."); return; }
      if (S[o.id]) { bad(g, o.id, w + " " + (o.n || o.nr || o.id) + " staat er dubbel in.", wf + " " + (o.n || o.nr || o.id) + " en double."); return; } S[o.id] = 1; fn(o); }); };
    var sta = function (A) { lijst(A, "st", "Station", "Gare", function (s) { var C = { g: "st", id: s.id, nl: "Station " + (s.n || s.id), fr: "Gare " + (s.nf || s.n || s.id) }; if (!s.wp && !(typeof s.n === "string" && s.n.trim())) bad("st", s.id, "Station " + s.id + " heeft geen naam.", "Gare " + s.id + " sans nom.");
      num(s, "x", -1e5, 1e5, C, true); num(s, "y", -1e5, 1e5, C, true); num(s, "sp", 0, 99, C); num(s, "cap", 0, 9999, C); }); };
    var spo = function (A) { lijst(A, "sp", "Spoorstuk", "Tronçon", function (g) { var C = { g: "sp", id: g.id, nl: "Spoorstuk " + g.id, fr: "Tronçon " + g.id }; if (typeof g.a !== "string" || typeof g.b !== "string" || !g.a || !g.b || g.a === g.b) bad("sp", g.id, C.nl + " heeft geen twee verschillende eindpunten.", C.fr + " sans deux extrémités distinctes."); num(g, "v", 10, 600, C); }); };
    var halt = function (l, S, C) { if (!Array.isArray(S)) { bad("ln", l.id, C.nl + ": haltes ontbreken.", C.fr + " : arrêts manquants."); return; }
      S.forEach(function (x, i) { if (!obj(x) || typeof x.s !== "string" || !x.s) { bad("ln", l.id, C.nl + ": halte " + (i + 1) + " is leeg.", C.fr + " : arrêt " + (i + 1) + " vide."); return; } num(x, "rt", 0, 1440, C); num(x, "dw", 0, 1440, C); }); };
    var lij = function (A, tag) { lijst(A, "ln", "Lijn", "Ligne", function (l) { var w = ((l.cat || "") + " " + (l.nr || "")).trim() || l.id, C = { g: "ln", id: l.id, nl: w + tag, fr: w + tag }; halt(l, l.stops, C); num(l, "mtn", 0, 20, C); num(l, "mtn2", 0, 20, C); num(l, "kt", 0, 1440, C); num(l, "rtn", 0, 40, C);
      if (l.vlx != null && !Array.isArray(l.vlx)) bad("ln", l.id, C.nl + ": takken kloppen niet.", C.fr + " : branches incorrectes.");
      [l.vl].concat(Array.isArray(l.vlx) ? l.vlx : []).forEach(function (v) { if (v == null) return; if (!obj(v)) { bad("ln", l.id, C.nl + ": tak klopt niet.", C.fr + " : branche incorrecte."); return; } if (v.stops != null) halt(l, v.stops, C); num(v, "dn", 0, 1e5, C); num(v, "kt", 0, 1440, C); num(v, "mtn", 0, 20, C); });
      if (l.tt == null) return; if (!obj(l.tt)) { bad("ln", l.id, C.nl + ": dienstregeling klopt niet.", C.fr + " : horaire incorrect."); return; }
      ["wk", "we"].forEach(function (d) { var p = l.tt[d]; if (p == null) return; var D = { g: "ln", id: l.id, nl: C.nl + (d === "wk" ? " (werkdag)" : " (weekend)"), fr: C.fr + (d === "wk" ? " (semaine)" : " (week-end)") }; if (!obj(p)) { bad("ln", l.id, D.nl + ": dienstregeling klopt niet.", D.fr + " : horaire incorrect."); return; }
        num(p, "f", 1, 1440, D); num(p, "af", 1, 1440, D); tijd(p, "a", D, true); tijd(p, "z", D, true); ["at", "ra", "zh", "zt"].forEach(function (k) { tijd(p, k, D); }); }); }); };
    if (!obj(n) || !Array.isArray(n.st) || !Array.isArray(n.sp) || !Array.isArray(n.ln)) { bad("", "", "Dit is geen HS-net.", "Ce n’est pas un réseau CFH."); return R; }
    sta(n.st); spo(n.sp); lij(n.ln, "");
    if (n.nx && Array.isArray(n.nx.ln)) { lij(n.nx.ln, " (concept)"); if (n.nx.dst && Array.isArray(n.nx.dst.add)) sta(n.nx.dst.add); if (n.nx.dsp && Array.isArray(n.nx.dsp.add)) spo(n.nx.dsp.add); }
    return R;
  }

  w.HS = w.HS || {};
  w.HS.net = { fix: fixNet, intNr: intNr, wingParts: wingParts, API: API, ats: ats, load: load, use: use, get: function () { return NET; }, st: st, line: line, name: name, lab: lab, catTx: catTx, nrMode: nrMode, autoNrFor: autoNrFor, nrRange: nrRange, serBase: serBase, serNeed: serNeed, labT: labT, km: km, segKey: segKey, bundle: bundle, busNeed: busNeed, tdFind: tdFind, tdLid: tdLid, segMin: segMin,
    brand: brand, gwInfo: gwInfo, gwLang: gwLang, snowAt: snowAt, GWDEF: GWDEF, ms: ms, nxApply: nxApply, nxNew: nxNew, nxSt: nxSt, withNx: withNx, nxDiff: nxDiff, sxTimes: sxTimes, ttSlots: ttSlots, sxAbort: sxAbort, lines: lines, calAt: calAt, ymd: ymd, hslGroups: hslGroups, hslNames: hslNames, hslName: hslName, fxText: fxText, whyText: whyText, disPreview: disPreview, uitval: uitval, plans: plans, planNow: planNow, planNext: planNext, planStat: planStat, nightTrim: nightTrim, nbNow: nbNow, nbNext: nbNext, nbWins: nbWins, nbList: nbList, nbTx: nbTx, nbHd: nbHd, nbNm: nbNm, nbIc: nbIc, nbWhy: nbWhy, nbKind: nbKind, NBR: NBR, netNight: netNight, hslCut: hslCut, hslParts: hslParts, route: route, routeFor: function (l, a, b) { useType(tyOf(l)); var r = route(a, b); useType(null); return r; }, useType: useType, autoMin: autoMin, legMin: legMin, legKm: legKm, dwell: dwell, mins: mins, pattern: pattern, offsets: offsets, stopsAt: stops, TYPES: TYPES, RTG: RTG, tyOf: tyOf, trips: trips, nxOn: nxOn, fleetOn: fleetOn, stock: stock, omloop: omloop, stockNext: stockNext, needOf: needOf, departures: departures, plan: plan, tripKm: tripKm,
    /* locaties (POI's) */ POI: { air: "✈", port: "⚓", std: "🏟", hos: "🏥", uni: "🎓", fun: "🎡", gov: "🏛", x: "📍" },
    poiAt: function (id) { var s = st(id), o = (NET.poi || []).filter(function (q) { return q.s === id; }); if (s && s.pt) o.unshift({ id: "st:" + s.id, t: s.pt, n: s.n, nf: s.nf, s: s.id, self: 1 }); return o; },
    poiName: function (q, fr) { return (fr ? (q.nf || q.n) : (q.n || q.nf)) || ""; },
    loadDis: loadDis, setDis: setDis, dis: disOn, closed: closed, pbFor: pbFor, legHit: legHit, busTrips: busTrips, BUS: BUS, disSegs: function () { disOn(); return DSEG; },
    /* alle storingen die nu lopen (elk één keer, ook met meer stations): [{D, met(fn)}]; binnen met() rekenen dis(), legHit() en disSegs() met die ene */
    actief: function () { disOn(); var now = Date.now(), seen = {}, out = []; CTX.forEach(function (c) { var D = c.D, k = D.plan || "live"; if (seen[k] || D.nb || (+D.from || 0) > now + 6e4 || (D.until && !D.rec && now > D.until)) return; seen[k] = 1;
      out.push({ D: D, segs: c.DSEG, met: function (fn) { var was = INCTX; INCTX = true; ctxUse(c); try { return fn(D); } finally { INCTX = was; ctxUse(null); } } }); }); return out; },
    stat: function () { return STAT; },
    segsVan: function (s) { return mkCtx(s).DSEG; } };
})(window);
