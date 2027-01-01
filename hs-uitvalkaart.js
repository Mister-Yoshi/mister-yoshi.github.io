/* HS Social – onderwerp Uitval: welke treinen vallen uit, per lijn en richting (ontwerp B), met de reden.
   Treinen uit HS.net.uitval(dag, live storing): zelfde lijst als in HS Net en HS-Diensten. Reden: die van de storing (r), of zelf gekozen.
   Past niet alles leesbaar op één plaatje, dan meer plaatjes (1/3) of het aantal per lijn. Er valt nooit stilletjes een trein weg.
   Gebruikt de tekenfuncties van hs_social.html (X, W, H, K, font, card …) op het moment van tekenen; die pagina zet TPL.ut = HSUitvalKaart. */
(function (w) {
  "use strict";
  /* redenen [sleutel, nl, fr, de] per soort; zelfde sleutels als RSN in hs-storing.js */
  var R = {
    storing: [["sein", "Seinstoring", "Panne de signalisation", "Signalstörung"], ["wissel", "Wisselstoring", "Panne d’aiguillage", "Weichenstörung"], ["bovenl", "Storing aan de bovenleiding", "Panne de caténaire", "Oberleitungsstörung"], ["trein", "Defecte trein", "Train en panne", "Defekter Zug"], ["aanr", "Aanrijding", "Collision", "Zusammenstoß"], ["pers", "Persoon op het spoor", "Personne sur la voie", "Person im Gleis"], ["koper", "Koperdiefstal", "Vol de câbles", "Kupferdiebstahl"], ["weer", "Weersomstandigheden", "Conditions météorologiques", "Wetterbedingungen"], ["brand", "Brand bij het spoor", "Incendie près de la voie", "Brand am Gleis"], ["pol", "Politie-inzet", "Intervention de police", "Polizeieinsatz"], ["brug", "Defecte brug", "Pont en panne", "Defekte Brücke"], ["stroom", "Stroomstoring", "Panne de courant", "Stromausfall"]],
    werkzaamheden: [["spoor", "Werkzaamheden aan het spoor", "Travaux sur la voie", "Gleisbauarbeiten"], ["bovenl", "Werkzaamheden aan de bovenleiding", "Travaux sur la caténaire", "Arbeiten an der Oberleitung"], ["wissel", "Vernieuwing van wissels", "Renouvellement d’aiguillages", "Erneuerung von Weichen"], ["station", "Werkzaamheden aan het station", "Travaux en gare", "Arbeiten am Bahnhof"], ["brug", "Werkzaamheden aan een brug", "Travaux sur un pont", "Arbeiten an einer Brücke"], ["hsl", "Onderhoud aan de hogesnelheidslijn", "Entretien de la ligne à grande vitesse", "Wartung der Schnellfahrstrecke"], ["sein", "Vernieuwing van de seinen (HCTS)", "Renouvellement de la signalisation (HCTS)", "Erneuerung der Signale (HCTS)"]],
    staking: [["pers", "Staking van het treinpersoneel", "Grève du personnel de bord", "Streik des Zugpersonals"], ["mach", "Staking van machinisten", "Grève des conducteurs", "Streik der Lokführer"], ["alg", "Algemene staking", "Grève générale", "Generalstreik"], ["onderh", "Staking bij het onderhoud", "Grève du personnel d’entretien", "Streik bei der Instandhaltung"]],
    stationssluiting: [["werk", "Werkzaamheden aan het station", "Travaux en gare", "Arbeiten am Bahnhof"], ["brand", "Brandmelding op het station", "Alarme incendie en gare", "Brandalarm im Bahnhof"], ["stroom", "Stroomstoring op het station", "Panne de courant en gare", "Stromausfall im Bahnhof"], ["drukte", "Grote drukte bij een evenement", "Forte affluence lors d’un événement", "Großer Andrang bei einer Veranstaltung"], ["pol", "Politie-inzet", "Intervention de police", "Polizeieinsatz"], ["weer", "Het weer", "Conditions météo", "Wetterbedingungen"], ["bom", "Bommelding", "Alerte à la bombe", "Bombendrohung"], ["pakket", "Verdacht pakket", "Colis suspect", "Verdächtiges Paket"], ["gas", "Gaslek", "Fuite de gaz", "Gasleck"], ["rook", "Rookontwikkeling op het station", "Dégagement de fumée en gare", "Rauchentwicklung im Bahnhof"], ["water", "Wateroverlast", "Inondation", "Überschwemmung"], ["sneeuw", "Sneeuw en ijzel", "Neige et verglas", "Schnee und Eisglätte"], ["storm", "Stormschade", "Dégâts dus à la tempête", "Sturmschäden"], ["gebouw", "Schade aan het stationsgebouw", "Dégâts au bâtiment de la gare", "Schäden am Bahnhofsgebäude"], ["perron", "Werkzaamheden aan de perrons", "Travaux sur les quais", "Arbeiten an den Bahnsteigen"], ["evac", "Ontruiming", "Évacuation", "Evakuierung"], ["ongeval", "Onderzoek na een ongeval", "Enquête après un accident", "Ermittlungen nach einem Unfall"], ["demo", "Demonstratie", "Manifestation", "Demonstration"], ["bezoek", "Officieel bezoek", "Visite officielle", "Offizieller Besuch"], ["staking", "Staking van het stationspersoneel", "Grève du personnel de gare", "Streik des Bahnhofspersonals"], ["poort", "Storing aan de toegangspoortjes", "Panne des portiques d’accès", "Störung der Zugangssperren"], ["calam", "Calamiteit in de omgeving", "Incident grave à proximité", "Schwerer Vorfall in der Nähe"]],
    overig: [["ptek", "Te weinig personeel", "Manque de personnel", "Personalmangel"], ["mtek", "Te weinig treinen", "Manque de trains", "Fahrzeugmangel"], ["eerder", "Een eerdere verstoring", "Perturbation antérieure", "Vorherige Störung"]]
  };
  var RG = { storing: ["Storing", "Perturbation", "Störung"], werkzaamheden: ["Geplande werkzaamheden", "Travaux planifiés", "Geplante Bauarbeiten"], staking: ["Staking", "Grève", "Streik"], stationssluiting: ["Stationssluiting", "Fermeture de gare", "Bahnhofsschließung"], overig: ["Overig", "Autre", "Sonstiges"] };
  var NB = { nj: ["Jaarwisseling", "Nouvel An", "Jahreswechsel"], fd: ["Feestdag", "Jour férié", "Feiertag"], ev: ["Evenement", "Événement", "Veranstaltung"], st: ["Storm", "Tempête", "Sturm"] };
  var SC = { storing: "#ff5a4e", werkzaamheden: "#ffc917", staking: "#b980ff", stationssluiting: "#ff8a3d", nacht: "#5b7cff" }, C = {};
  function N() { return HS.net; }
  function ix(l) { return l === "fr" ? 1 : l === "de" ? 2 : 0; }
  function lg() { return S.tl === "both" ? "nl" : S.tl; }
  function ui() { return HS.isDE && HS.isDE() ? "de" : L.fr && !L.nl ? "fr" : "nl"; }
  function t3(a, l) { return a[ix(l || lg())]; }
  function loc(l) { return l === "fr" ? "fr-BE" : l === "de" ? "de-DE" : "nl-NL"; }
  function d0(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d; }
  function hm(t, l) { var d = new Date(t), m = ("0" + d.getMinutes()).slice(-2); return (l === "fr" ? d.getHours() + "h" : ("0" + d.getHours()).slice(-2) + ":") + m; }
  function dayTx(d, l, kort) { var s = d.toLocaleDateString(loc(l), kort ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); }
  function stn(id, l) { var s = N().st(id); return s ? N().name(s, l === "fr") : "?"; }
  function cat(l, x) { var c = N().catTx(l.cat, x !== "nl"); return c === "SPR" ? "S" : c; }
  function main(l) { return l.of || l; }
  function nrOf(x) { return x.nr && x.line.wing ? x.nr.slice(0, -1) : x.nr || ""; } /* reizigers kennen alleen het nummer van de hele trein */
  function key(x) { var D = x.D[0]; return x.ab ? "ab" : D ? (D.plan ? String(D.plan) : "live") : ""; }

  /* ---------- keuzes ---------- */
  function dagK() { var v = O("d", ""), nu = N().ymd(new Date()); return /^\d{4}-\d\d-\d\d$/.test(v) && v >= nu ? v : nu; }
  function dag() { return new Date(dagK() + "T00:00:00"); }
  function all() { var k = dagK() + "|" + JSON.stringify(HST || 0); if (C.k !== k || Date.now() - C.t > 6e4) { C = { k: k, t: Date.now(), L: [] }; C.L = N().uitval(dag(), HST && HST.type ? HST : null).filter(function (x) { return !x.np; }); } return C.L; }
  function causes() { var K = {}, A = []; all().forEach(function (x) { var k = key(x); if (!K[k]) A.push(K[k] = { k: k, x: x, n: 0 }); K[k].n++; }); return A.sort(function (a, b) { return b.n - a.n; }); }
  function cause() { var A = causes(), v = O("p", ""); return v === "*" || A.some(function (c) { return c.k === v; }) ? v : A[0] ? A[0].k : "*"; }
  function vandaag() { return dagK() === N().ymd(new Date()); }
  function pool() { var p = cause(), nu = Date.now(), t = vandaag() && O("nu", "kom") === "kom"; return all().filter(function (x) { return (p === "*" || key(x) === p) && (!t || x.arr >= nu); }); }
  function kind() { var v = O("w", ""), A = pool(); return v === "uit" || v === "al" ? v : A.some(function (x) { return x.k === "uit"; }) ? "uit" : "al"; }
  function items() { var k = kind(), c = O("ct", ""); return pool().filter(function (x) { return (k === "al" || x.k === "uit") && (!c || x.line.cat === c); }); }
  function count(A) { var K = {}; A.forEach(function (x) { var n = nrOf(x); K[main(x.line).id + "|" + (n || x.t + x.from + x.to)] = 1; }); return Object.keys(K).length; }

  /* ---------- reden ---------- */
  function rDef(ty, r) { return (R[ty] || []).filter(function (x) { return x[0] === r; })[0]; }
  function nbOf(D) { return N().nbList(N().get()).filter(function (y) { return y.id === D.nb; })[0]; }
  function autoOne(x, l) {
    if (x.ab) return t3(["Deze rit is geannuleerd", "Ce trajet est annulé", "Diese Fahrt ist gestrichen"], l); var D = x.D[0]; if (!D) return "";
    if (D.nb) { var b = nbOf(D); return b && NB[b.r] ? t3(NB[b.r], l) : b ? N().nbWhy(b, l) || N().nbNm({ k: N().nbKind(b) }, l) : ""; }
    var d = rDef(D.type, D.r); return d ? d[ix(l) + 1] : RG[D.type] ? t3(D.type === "werkzaamheden" && !D.plan ? ["Werkzaamheden", "Travaux", "Bauarbeiten"] : RG[D.type], l) : "";
  }
  function auto(l) { var p = cause(), A = causes().filter(function (c) { return p === "*" || c.k === p; }), o = []; A.forEach(function (c) { var s = autoOne(c.x, l); if (s && o.indexOf(s) < 0) o.push(s); }); return o.length > 3 ? t3(["Meerdere oorzaken", "Plusieurs causes", "Mehrere Ursachen"], l) : o.join(" · "); }
  function reason(l) { var v = O("rd", "auto"); if (v === "auto") return auto(l); if (v === "geen") return ""; if (v === "eigen") return (l === "fr" ? O("txf", "") : O("tx", "")).trim(); var a = v.split("."), d = rDef(a[0], a[1]); return d ? d[ix(l) + 1] : auto(l); }
  /* waar en wanneer, uit de storing of de planning */
  function where(l) { return waar(l).filter(Boolean).join(" · "); }
  function waar(l) {
    var p = cause(), c = causes().filter(function (y) { return y.k === p; })[0], D = c && c.x.D[0]; if (p === "*" || !D || c.x.ab) return [];
    var fr = l === "fr", en = t3([" en ", " et ", " und "], l), nm = function (i) { return stn(i, l); }, ln = (D.ln || []).map(function (i) { var y = N().line(i); return y ? N().lab(y, l !== "nl") : ""; }).filter(Boolean), a = "", A = N().ats(D);
    if (A.length) a = (A.length > 2 ? A.slice(0, 2) : A).map(nm).join(en) + (A.length > 2 ? " …" : ""); else if ((D.hsl || []).length) a = D.hsl.map(function (n) { return N().hslName(n, fr); }).join(", "); else if ((D.dis || []).length) { var dd = []; D.dis.forEach(function (x) { if (!dd.some(function (y) { return y[0] === x.a && y[1] === x.b || y[0] === x.b && y[1] === x.a; })) dd.push([x.a, x.b]); }); a = dd.slice(0, 2).map(function (x) { return nm(x[0]) + " – " + nm(x[1]); }).join(", ") + (dd.length > 2 ? " …" : ""); } else if (ln.length) a = ln.length > 5 ? t3([ln.length + " treinseries", ln.length + " lignes", ln.length + " Linien"], l) : ln.length > 1 ? ln.slice(0, -1).join(", ") + en + ln[ln.length - 1] : ln[0];
    var f = D.nb ? 0 : +D.from || +D.t || 0, u = D.nb ? 0 : +D.until || 0, z = dag().getTime(), e = z + 864e5, tx = "", in1 = f >= z && f < e, in2 = u > z && u <= e;
    if ((f <= z || !f) && u >= e - 6e4) tx = t3(["de hele dag", "toute la journée", "den ganzen Tag"], l); else if (in1 && in2) tx = hm(f, l) + " – " + hm(u, l); else if (in1 && u) tx = t3(["vanaf ", "dès ", "ab "], l) + hm(f, l); else if (in2) tx = t3(["tot ", "jusqu’à ", "bis "], l) + hm(u, l); else if (D && !D.nb && !D.plan && !u) tx = t3(["tot nader bericht", "jusqu’à nouvel ordre", "bis auf Weiteres"], l);
    return [a, tx];
  }

  /* ---------- groepen ---------- */
  function groups(A) {
    var G = {}, O2 = []; A.forEach(function (x) { var m = main(x.line), sg = x.k === "deel" ? x.cx.map(function (c) { return c.a + ">" + c.b; }).join("|") : "", k = [m.id, x.from, x.to, sg].join("~"); if (!G[k]) O2.push(G[k] = { l: m, a: x.from, b: x.to, cx: x.k === "deel" ? x.cx : null, R: [] }); if (!G[k].R.some(function (y) { return y.nr === nrOf(x) && y.t === x.t; })) G[k].R.push({ nr: nrOf(x), t: x.t }); });
    return O2.sort(function (p, q) { return (p.cx ? 1 : 0) - (q.cx ? 1 : 0) || catOrd(p.l.cat) - catOrd(q.l.cat) || (+p.l.nr || 0) - (+q.l.nr || 0) || p.R[0].t - q.R[0].t; });
  }
  function perLijn(A) { var G = {}, O2 = []; A.forEach(function (x) { var m = main(x.line); if (!G[m.id]) O2.push(G[m.id] = { l: m, A: [] }); G[m.id].A.push(x); }); return O2.map(function (g) { return { l: g.l, n: count(g.A), deel: g.A.every(function (x) { return x.k === "deel"; }) }; }).sort(function (p, q) { return catOrd(p.l.cat) - catOrd(q.l.cat) || (+p.l.nr || 0) - (+q.l.nr || 0); }); }

  /* ---------- tekenen ---------- */
  function badge(l, x, y, h, px) {
    var s = l.cat === "S", c = l.col || (s ? "#00a3a6" : "#4d7cff"), t = (s ? "" : cat(l, lg()) + " ") + (l.nr || ""); font("800", px, 1); var tw = X.measureText(t).width, bw = tw + (s ? h * 1.02 + 18 * K : 34 * K); X.fillStyle = c;
    if (s) { rr(x, y, bw, h, h / 2); X.fill(); X.fillStyle = "#fff"; X.beginPath(); X.arc(x + h / 2, y + h / 2, h * .4, 0, 7); X.fill(); font("900", px * .86); X.fillStyle = "#0b1430"; X.textAlign = "center"; X.textBaseline = "middle"; X.fillText("S", x + h / 2, y + h / 2 + K); X.textAlign = "left"; font("800", px, 1); } else { para(x, y, bw, h, 10 * K); X.fill(); }
    X.fillStyle = lum(c) > .6 ? "#1a1400" : "#fff"; X.textBaseline = "middle"; X.fillText(t, x + (s ? h * 1.02 : 17 * K), y + h / 2 + K); X.textBaseline = "alphabetic"; return bw;
  }
  function titel(l) { var n = count(items()), k = kind(), A = items(), deel = A.length && A.every(function (x) { return x.k === "deel"; }), own = (l === "fr" ? O("tif", "") : O("ti", "")).trim(); if (own) return own;
    if (!n) return t3(["Geen uitval", "Aucune suppression", "Keine Ausfälle"], l); var nn = n.toLocaleString(loc(l));
    return deel ? t3([nn + (n > 1 ? " treinen rijden" : " trein rijdt") + " een deel", nn + (n > 1 ? " trains limités" : " train limité"), nn + (n > 1 ? " Züge fahren" : " Zug fährt") + " nur teilweise"], l) :
      k === "al" && A.some(function (x) { return x.k === "deel"; }) ? t3([nn + " treinen vallen uit of rijden een deel", nn + " trains supprimés ou limités", nn + " Züge fallen ganz oder teilweise aus"], l) : t3([nn + (n > 1 ? " treinen rijden niet" : " trein rijdt niet"), nn + (n > 1 ? " trains supprimés" : " train supprimé"), nn + (n > 1 ? " Züge fallen aus" : " Zug fällt aus")], l); }
  /* kop: titel, dag en het blok met de reden; geeft het vak voor de lijnen terug */
  function kop(teken) {
    var l = lg(), both = S.tl === "both", wide = W > H * 1.4, tall = H > W * 1.4, sq = !wide && H < W * 1.1, x = 70 * K, cw = wide ? 560 * K : W - 140 * K, tw = wide ? cw : W - 400 * K, lim = H - (tall ? 120 : 70) * K - 60 * K;
    var p = tall ? 96 : wide ? 72 : sq ? 74 : 88, a, t = titel(l); for (;;) { font("800", p); a = wrap(t, tw); if (p <= 40 || a.length <= (wide ? 3 : sq && p > 56 ? 1 : 2) && a.every(function (z) { return X.measureText(z).width <= tw; })) break; p -= 3; } a = wrap(t, tw, wide ? 4 : 3);
    var y = 130 * K + p * K, lh = p * 1.06 * K; if (teken) { kicker(t3(["Treinuitval", "Trains supprimés", "Zugausfall"]), x, 110 * K, "#ff5a4e"); font("800", p); X.fillStyle = "#fff"; a.forEach(function (s, i) { X.fillText(s, x, y + i * lh); }); } y += (a.length - 1) * lh;
    if (both) { y += 42 * K; if (teken) { font("600", 29); X.fillStyle = "#9fb0d6"; X.fillText(fit(titel("fr"), tw), x, y); } }
    y += 54 * K; if (teken) { font("700", 32); X.fillStyle = "#ffc917"; X.fillText(fit(both ? dayTx(dag(), l, 1) + " · " + dayTx(dag(), "fr", 1) : dayTx(dag(), l), wide ? cw : W - 140 * K), x, y); } y += 22 * K;
    var rs = reason(l), rf = both ? reason("fr") : "", wh = where(l); if (items().length === 0 && O("rd", "auto") === "auto") rs = rf = wh = "";
    if (rs) {
      font("800", 33); var ra = wrap(rs, cw - 60 * K, 2); font("600", 25); var fa = rf && rf !== rs ? wrap(rf, cw - 60 * K, 2) : []; font("500", 25); var wa = !wh ? [] : X.measureText(wh).width <= cw - 60 * K ? [wh] : waar(l).filter(Boolean).map(function (s) { return fit(s, cw - 60 * K); }), h = (48 + ra.length * 40 + fa.length * 33 + wa.length * 33 + 14) * K, c = causes().filter(function (q) { return q.k === cause(); })[0], ty = c && c.x.D[0] && c.x.D[0].type, v = O("rd", "auto").split(".")[0], col = SC[v] || SC[ty] || "#ff5a4e";
      if (teken) { rr(x, y, cw, h, 18 * K); X.fillStyle = "rgba(13,23,51,.92)"; X.fill(); X.save(); rr(x, y, cw, h, 18 * K); X.clip(); X.fillStyle = col; X.fillRect(x, y, 10 * K, h); X.restore(); font("800", 20); X.fillStyle = col; X.save(); X.letterSpacing = 2.4 * K + "px"; X.fillText(t3(["REDEN", "RAISON", "GRUND"]), x + 32 * K, y + 36 * K); X.restore();
        var ty2 = y + 72 * K; font("800", 33); X.fillStyle = "#fff"; ra.forEach(function (s, i) { X.fillText(s, x + 32 * K, ty2 + i * 40 * K); }); ty2 += ra.length * 40 * K - 6 * K; font("600", 25); X.fillStyle = "#9fb0d6"; fa.forEach(function (s, i) { X.fillText(s, x + 32 * K, ty2 + i * 33 * K); }); ty2 += fa.length * 33 * K; font("500", 25); X.fillStyle = "#c3d0ee"; wa.forEach(function (s, i) { X.fillText(s, x + 32 * K, ty2 + i * 33 * K); }); }
      y += h + 16 * K;
    } else if (wh) { y += 14 * K; if (teken) { font("500", 25); X.fillStyle = "#c3d0ee"; X.fillText(fit(wh, cw), x, y); } y += 20 * K; }
    return wide ? { x: 680 * K, y: 190 * K, w: W - 750 * K, h: lim - 190 * K } : { x: x, y: y, w: cw, h: lim - y };
  }
  /* alle groepen in kaarten leggen bij schaal z: kaart = {g, R: rijen met blokjes, h} */
  function leg(G, B, z) {
    return G.map(function (g) { var x = 24 * K, Q = [[]]; g.R.forEach(function (r) { var tt = hm(r.t, lg()); font("800", 27 * z, 1); var a = r.nr ? X.measureText(r.nr).width : 0; font("600", 20 * z); var pw = a + X.measureText(tt).width + (r.nr ? 38 : 28) * K * z; if (x + pw > B.w - 20 * K && Q[Q.length - 1].length) { Q.push([]); x = 24 * K; } Q[Q.length - 1].push({ nr: r.nr, tt: tt, x: x, w: pw, a: a }); x += pw + 9 * K; });
      var k = { g: g, R: Q, hd: (66 + (g.cx ? 32 : 0)) * K * z }; k.h = k.hd + Q.length * 60 * K * z + 6 * K; return k; });
  }
  function som(T) { return T.reduce(function (a, t) { return a + t.h; }, 0) + Math.max(0, T.length - 1) * 12 * K; }
  function plan() {
    var B = kop(false), A = items(), G = groups(A), v = O("vw", "auto"), z = H > W * 1.4 ? 1.3 : 1.12; if (!A.length) return { B: B, m: "leeg", P: [[]] }; if (v === "aant") return { B: B, m: "aant", P: [[]] };
    if (G.length <= 40) for (; z >= .74; z -= .04) { var T = leg(G, B, z); if (som(T) <= B.h) return { B: B, m: "nr", z: z, P: [T] }; }
    /* meer plaatjes: kaarten vullen, een te lange kaart gaat verder op het volgende plaatje */
    z = .86; var P = [[]], y = 0; leg(G, B, z).forEach(function (k) { var R0 = k.R; while (R0.length) { var vrij = B.h - y - (P[P.length - 1].length ? 12 * K : 0), n = Math.min(R0.length, Math.floor((vrij - k.hd - 6 * K) / (60 * K * z))); if (n < 1) { if (!P[P.length - 1].length) n = 1; else { P.push([]); y = 0; continue; } } var h = k.hd + n * 60 * K * z + 6 * K; y += h + (P[P.length - 1].length ? 12 * K : 0); P[P.length - 1].push({ g: k.g, R: R0.slice(0, n), hd: k.hd, h: h }); R0 = R0.slice(n); } });
    return v === "auto" && P.length > 6 ? { B: B, m: "aant", P: [[]] } : { B: B, m: "nr", z: z, P: P };
  }
  function pg(q) { return Math.min(Math.max(1, +O("pg", "1") || 1), q.P.length); }
  function draw() {
    var q = plan(), lim = base(t3(["Plan je reis in de HS-reisplanner", "Planifiez votre voyage avec le planificateur CFH", "Planen Sie Ihre Reise im HE-Reiseplaner"])), B = kop(true), l = lg();
    if (q.m === "leeg") { font("600", 34); X.fillStyle = "#c3d0ee"; lines(t3(["Volgens de planning rijden alle HS-treinen.", "Selon la planification, tous les trains CFH circulent.", "Nach Plan fahren alle HE-Züge."]), B.x, B.y + 50 * K, B.w, 46 * K, 3); return lim; }
    if (q.m === "aant") return aantal(B);
    var z = q.z, n = pg(q), y = B.y; if (q.P.length > 1) { font("800", 26, 1); var s = n + "/" + q.P.length, sw = X.measureText(s).width + 32 * K, sy = H - (H > W * 1.4 ? 120 : 70) * K - 24 * K; rr(W - 190 * K - sw, sy, sw, 46 * K, 23 * K); X.fillStyle = "#ffc917"; X.fill(); X.fillStyle = "#1a1400"; X.fillText(s, W - 174 * K - sw, sy + 32 * K); }
    q.P[n - 1].forEach(function (k) {
      var g = k.g, dl = !!g.cx; card(B.x, y, B.w, k.h, 18); var bw = badge(g.l, B.x + 22 * K, y + 13 * K, 42 * K * z, 26 * z), r1 = stn(g.a, l) + " → " + stn(g.b, l), mw = B.w - bw - 60 * K, fp = 28 * z; do { font("700", fp); fp--; } while (X.measureText(r1).width > mw && fp > 15); X.fillStyle = "#fff"; X.fillText(fit(r1, mw), B.x + bw + 38 * K, y + 13 * K + 31 * K * z);
      if (dl) { font("600", 21 * z); X.fillStyle = "#ffc966"; X.fillText(fit(t3(["Vervalt: ", "Supprimé : ", "Entfällt: "]) + g.cx.map(function (c) { return stn(c.a, l) + " – " + stn(c.b, l); }).join(", "), B.w - 48 * K), B.x + 24 * K, y + 13 * K + 42 * K * z + 27 * K * z); }
      k.R.forEach(function (R1, i) { var py = y + k.hd + i * 60 * K * z, ph = 50 * K * z; R1.forEach(function (c) { var x = B.x + c.x; rr(x, py, c.w, ph, 11 * K); X.fillStyle = dl ? "rgba(255,176,32,.15)" : "rgba(255,65,54,.18)"; X.fill(); X.strokeStyle = dl ? "rgba(255,190,70,.6)" : "rgba(255,90,78,.7)"; X.lineWidth = 2 * K; X.stroke(); X.textBaseline = "middle"; if (c.nr) { font("800", 27 * z, 1); X.fillStyle = dl ? "#ffe9c2" : "#ffe0dd"; X.fillText(c.nr, x + 14 * K * z, py + ph / 2 + K); } font("600", 20 * z); X.fillStyle = dl ? "#ffc966" : "#ffaaa2"; X.fillText(c.tt, x + 14 * K * z + (c.nr ? c.a + 10 * K * z : 0), py + ph / 2 + 2 * K); X.textBaseline = "alphabetic"; }); });
      y += k.h + 12 * K; });
  }
  /* heel veel uitval: per lijn het aantal treinen */
  function aantal(B) {
    var A = perLijn(items()), gp = 8 * K, best = null, cols, rows, cw, h, z;
    for (var c = 1; c <= 6; c++) { var r0 = Math.ceil(A.length / c), w0 = (B.w - (c - 1) * gp) / c, h0 = Math.min(76 * K, (B.h - (r0 - 1) * gp) / r0), z0 = Math.min(1, h0 / (56 * K), w0 / ((c < 3 ? 340 : 264) * K)); if (!best || z0 > best[4] + .001) best = [c, r0, w0, h0, z0]; }
    cols = best[0]; rows = best[1]; cw = best[2]; h = best[3]; z = best[4];
    A.forEach(function (g, i) { var x = B.x + Math.floor(i / rows) * (cw + gp), y = B.y + (i % rows) * (h + gp); card(x, y, cw, h, 14 * Math.min(1, z)); badge(g.l, x + 12 * K, y + (h - 42 * K * z) / 2, 42 * K * z, 26 * z); var t = g.n.toLocaleString(loc(lg())), u = cols < 3 ? " " + t3(g.n === 1 ? ["trein", "train", "Zug"] : ["treinen", "trains", "Züge"]) : "×"; X.textAlign = "right"; X.textBaseline = "middle"; font("800", 28 * z); X.fillStyle = g.deel ? "#ffc966" : "#ffaaa2"; X.fillText(t + u, x + cw - 16 * K, y + h / 2 + K); X.textAlign = "left"; X.textBaseline = "alphabetic"; });
  }

  /* ---------- formulier ---------- */
  function wis() { var o = S.o[S.c]; if (o) ["ti", "tif", "tid", "tx", "txf", "txd", "rd", "pg", "w", "ct"].forEach(function (k) { delete o[k]; }); }
  function dagen() { var A = [], nu = d0(Date.now()), P = (NET.plan || []).filter(function (p) { return p.type !== "info" && p.mode !== "vt" && p.mode !== "ds"; }), u = ui(), seen = {}; var add = function (d) { var k = N().ymd(d); if (seen[k] || d < nu) return; seen[k] = 1; var z = d0(d).getTime(), i = Math.round((z - nu.getTime()) / 864e5), m = N().nbList(NET).some(function (y) { return N().nbWins(y, z, z + 864e5).length && N().nbKind(y) === "o"; }) || P.some(function (p) { return p.from < z + 864e5 && p.until > z; }) || (i === 0 && HST && HST.type && !HST.auto && !/operationeel|informatie/.test(HST.type)); A.push([k, (m ? "❌ " : "") + (i === 0 ? TX("Vandaag · ", "Aujourd’hui · ") : i === 1 ? TX("Morgen · ", "Demain · ") : "") + dayTx(d, u, 1)]); };
    for (var i = 0; i < 14; i++) { var d = new Date(nu); d.setDate(d.getDate() + i); add(d); } P.forEach(function (p) { add(d0(p.from)); }); var c = dagK(); if (!seen[c]) add(dag()); return A.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }); }
  function opts() {
    var u = ui(), ks = dagK() + "|" + cause(); if (O("vast", "") !== ks) { if (O("vast", "")) wis(); setO("vast", ks); }
    var A = causes(), h = sel("d", TX("Dag", "Jour"), dagen(), dagK()), it, c = {}, n;
    if (!all().length) return h + '<small class="h">' + esc(TX("Er vallen deze dag geen treinen uit. Bij een dag met ❌ staat er iets in de planning.", "Aucun train supprimé ce jour-là. ❌ : un jour avec une planification.")) + "</small>";
    if (A.length > 1) h += sel("p", TX("Oorzaak", "Cause"), A.map(function (x) { return [x.k, (autoOne(x.x, u) || "?") + (function () { var D = x.x.D[0]; return D && !D.nb && (D.ln || []).length ? " · " + D.ln.slice(0, 3).map(function (i) { var y = N().line(i); return y ? N().lab(y, u === "fr") : ""; }).join(", ") : ""; })() + " (" + x.n + ")"]; }).concat([["*", TX("Alles samen", "Tout ensemble")]]), cause());
    h += sel("rd", TX("Reden van uitval", "Raison de la suppression"), [].concat.apply([["auto", TX("Automatisch: ", "Automatique : ") + (auto(u) || TX("geen reden bekend", "raison inconnue"))], ["geen", TX("Geen reden noemen", "Sans raison")], ["eigen", TX("Eigen tekst", "Texte libre")]], Object.keys(R).map(function (g) { return R[g].map(function (r) { return [g + "." + r[0], t3(RG[g], u) + ": " + r[ix(u) + 1]]; }); })), O("rd", "auto"));
    h += sel("w", TX("Welke treinen", "Quels trains"), [["uit", TX("Alleen treinen die helemaal niet rijden", "Seulement les trains entièrement supprimés")], ["al", TX("Ook treinen die een deel rijden", "Aussi les trains limités")]], kind());
    pool().forEach(function (x) { c[x.line.cat] = 1; }); c = Object.keys(c); if (c.length > 1) h += sel("ct", TX("Treinsoort", "Type de train"), [["", TX("Alle treinsoorten", "Tous les types")]].concat(c.map(function (k) { return [k, cat({ cat: k }, u)]; })), O("ct", ""));
    if (vandaag()) h += sel("nu", TX("Tijd", "Heure"), [["kom", TX("Alleen treinen die nog moeten komen", "Seulement les trains à venir")], ["al", TX("De hele dag", "Toute la journée")]], O("nu", "kom"));
    h += sel("vw", TX("Weergave", "Affichage"), [["auto", TX("Automatisch", "Automatique")], ["nr", TX("Alle treinnummers", "Tous les numéros")], ["aant", TX("Aantal per lijn", "Nombre par ligne")]], O("vw", "auto"));
    var sv = [W, H, K], f = FMT[S.f], q; W = f[0]; H = f[1]; K = Math.min(W, H) / 1080; q = plan(); W = sv[0]; H = sv[1]; K = sv[2]; n = q.P.length; if (n > 1) { it = []; for (var i = 1; i <= n; i++) it.push([String(i), i + TX(" van ", " sur ") + n]); h += sel("pg", TX("Plaatje", "Image"), it, String(pg(q))) + '<small class="h">' + esc(TX("Niet alle treinen passen op één plaatje. Sla ze één voor één op, samen zijn ze een carrousel. Een ander formaat kan een ander aantal plaatjes geven.", "Tous les trains ne tiennent pas sur une image. Enregistrez-les une par une pour un carrousel. Un autre format peut donner un autre nombre d’images.")) + "</small>"; }
    return h + (O("rd", "auto") === "eigen" ? inp("tx", TX("Reden (NL)", "Raison (NL)"), O("tx", ""), TX("bijv. Te weinig treinen", "p. ex. Te weinig treinen"), "nl") + inp("txf", TX("Reden (FR)", "Raison (FR)"), O("txf", ""), "p. ex. Manque de trains", "fr") : "") +
      inp("ti", TX("Titel (NL)", "Titre (NL)"), O("ti", ""), S.tl === "de" ? titel("de") : titel("nl"), "nl") + inp("tif", TX("Titel (FR)", "Titre (FR)"), O("tif", ""), titel("fr"), "fr");
  }
  function cap() {
    var l = lg(), A = items(), rs = reason(l), wh = where(l), P = perLijn(A), G = {}; if (!A.length) return t3(["Volgens de planning rijden alle HS-treinen.", "Selon la planification, tous les trains CFH circulent.", "Nach Plan fahren alle HE-Züge."]) + t3([" #HS", " #CFH", " #HE"]);
    A.forEach(function (x) { var k = main(x.line).id, n = nrOf(x); G[k] = G[k] || []; if (n && G[k].indexOf(n) < 0) G[k].push(n); }); var nrs = count(A) <= 40;
    return dayTx(dag(), l) + ": " + titel(l) + ". " + (rs ? t3(["Reden: ", "Raison : ", "Grund: "]) + rs + (wh ? " (" + wh + ")" : "") + ". " : "") + P.map(function (g) { var s = cat(g.l, l) + " " + g.l.nr; return s + (nrs && G[g.l.id].length ? ": " + G[g.l.id].join(", ") : " (" + g.n + ")"); }).join(nrs ? "; " : ", ") + ". " + t3(["Plan je reis in de HS-reisplanner. #HS #Hoggynesië", "Planifiez votre voyage avec le planificateur CFH. #CFH #Hoggynésie", "Planen Sie Ihre Reise im HE-Reiseplaner. #HE #Hoggynesien"]);
  }
  w.HSUitvalKaart = { opts: opts, cap: cap, draw: draw, eigenDe: 1, teller: function () { try { return count(N().uitval(new Date(), HST && HST.type ? HST : null).filter(function (x) { return !x.np && x.arr >= Date.now(); })); } catch (e) { return 0; } },
    sfx: function (fk) { var sv = [W, H, K], f = FMT[fk || S.f]; W = f[0]; H = f[1]; K = Math.min(W, H) / 1080; var q = plan(); W = sv[0]; H = sv[1]; K = sv[2]; return q.P.length > 1 ? "-" + pg(q) + "van" + q.P.length : ""; }, _plan: plan, _items: items, _count: count, _reden: reason };
})(window);
