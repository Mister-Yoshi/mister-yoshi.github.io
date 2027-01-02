/* HS In dienst – hoe staan de ritten van jouw dienst ervoor? (labels in "Jouw dienst" en een rode balk als je volgende rit niet rijdt)
   Bronnen blijven gescheiden:
   - HS-ritten (k "rit"/"ps"): uit HS Net met de storing uit Beheer en geplande werkzaamheden (hs-net.js, pas geladen als je dienst HS-ritten heeft).
   - NS-ritten (k "ns" zonder bt): live per treinnummer via de Worker (?journey=nr&dateTime=…), met de NS-storing als uitleg (?disruptions).
   - Bus, tram, metro (bt): de stand die de Worker bij Transitous ophaalt (hs-rijdtniet.js, HSRijdt.stand). Geen stand = "geen live data". Nooit verzonnen live data.
   Alleen ritten van vandaag die nog niet voorbij zijn; NS elke 3 minuten, HS bij elke tekenbeurt.
   Gebruikt uit hs_in_dienst.html: API, lang, esc. hs-rooster.js roept HSRitStatus.lab(i), .why(i) en .alert(nx) aan. */
(function () {
  "use strict";
  var ST = {}, NSAT = {}, DIS = null, DISAT = 0, NETP = null, NETOK = false, NETFAIL = 0, BUSY = {}, ONCHG = null;
  var X = { nl: { ok: "op tijd", nd: "geen live data", x: "rijdt niet", sp: "spoor {s}", spb: "perron {s}", hs: "HS Net", hsd: "HS Net · {w}", ns: "NS live", nsd: "NS live · {w}",
      st: "storing", wk: "werkzaamheden", al: "Je volgende trein rijdt niet", alb: "Je volgende rit rijdt niet", bus: "🚌 Vervangende bus {t} vanaf {s}", busn: "🚌 Vervangende bus {t}" },
    fr: { ok: "à l’heure", nd: "pas de données en direct", x: "supprimé", sp: "voie {s}", spb: "quai {s}", hs: "Réseau CFH", hsd: "Réseau CFH · {w}", ns: "NS en direct", nsd: "NS en direct · {w}",
      st: "perturbation", wk: "travaux", al: "Ton prochain train est supprimé", alb: "Ton prochain trajet est supprimé", bus: "🚌 Bus de remplacement {t} depuis {s}", busn: "🚌 Bus de remplacement {t}" } };
  if (window.HSDE && HSDE.x) Object.assign(HSDE.x, { "op tijd": "pünktlich", "geen live data": "keine Live-Daten", "rijdt niet": "fällt aus", "storing": "Störung", "werkzaamheden": "Bauarbeiten",
    "Je volgende trein rijdt niet": "Dein nächster Zug fällt aus", "Je volgende rit rijdt niet": "Deine nächste Fahrt fällt aus", "HS Net": "HE-Netz", "NS live": "NS live" });
  if (window.HSDE && HSDE.p) HSDE.p.unshift([/^spoor (\S+)$/, "Gleis $1"], [/^HS Net · (.+)$/, "HE-Netz · $1"], [/^🚌 Vervangende bus (\d\d:\d\d) vanaf (.+)$/, "🚌 Ersatzbus $1 ab $2"], [/^🚌 Vervangende bus (\d\d:\d\d)$/, "🚌 Ersatzbus $1"]);
  function L() { return X[lang === "fr" ? "fr" : "nl"]; }
  function f(s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function hm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function key(i) { return [i.k, i.nr || "", i.t0, i.an || ""].join("|"); }
  function isRit(i) { return i && (i.k === "rit" || i.k === "ps" || i.k === "ns"); }
  function live(i) { var now = Date.now(); return isRit(i) && i.t1 > now - 5 * 6e4 && i.t0 < now + 14 * 36e5; } /* geen datumgrens: een dienst die over middernacht loopt, houdt zijn labels */
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
  function chg() { if (ONCHG) { clearTimeout(ONCHG); } ONCHG = setTimeout(function () { ONCHG = null; try { if (typeof render === "function") render(); } catch (e) {} }, 60); }

  /* ---------- HS: uit HS Net (met storing en werkzaamheden) ---------- */
  function net() {
    if (NETOK && window.HS && HS.net) return Promise.resolve(true);
    if (NETP) return NETP;
    if (Date.now() - NETFAIL < 2 * 6e4) return Promise.resolve(false);
    NETP = new Promise(function (res) {
      function go() { HS.net.load().then(function (n) { if (!n || !n.st || !n.st.length) { NETP = null; NETFAIL = Date.now(); res(false); return; } NETOK = true; res(true); chg(); }, function () { NETP = null; NETFAIL = Date.now(); res(false); }); }
      if (window.HS && HS.net) return go();
      var s = document.createElement("script"); s.src = "hs-net.js?v=20270102a"; s.onload = go; s.onerror = function () { NETP = null; res(false); }; document.head.appendChild(s);
    });
    return NETP;
  }
  var NETT = 0;
  function hs(i) {
    if (!NETOK || !(window.HS && HS.net)) { net(); return null; }
    if (Date.now() - NETT > 3 * 6e4) { NETT = Date.now(); HS.net.loadDis && HS.net.loadDis().then(function () { try { HS.net.load(); } catch (e) {} chg(); }); }
    var a = String(i.a || "");
    if (!a) { var N0 = HS.net.get() || {}, nn = norm(i.an), s0 = (N0.st || []).find(function (s) { return norm(s.n) === nn || norm(s.nf) === nn; }); a = s0 ? s0.id : ""; } /* oudere planning zonder station-id: op naam */
    if (!a || /^NS:/.test(a)) return { k: "nd", src: "hs" };
    var L0;
    try { L0 = HS.net.departures(a, new Date(i.t0 - 3 * 6e4), 40, { nacht: 1 }); } catch (e) { return { k: "nd", src: "hs" }; }
    /* delen van een gesplitste trein hebben hetzelfde nummer: kies het deel dat naar jouw eindstation gaat, daarna het dichtstbij in tijd */
    var naar = function (d) { return i.b && d.trip && d.trip.stops && d.trip.stops.some(function (s, k) { return k > d.j && s.s === i.b; }) ? 0 : 1; };
    var e = (L0 || []).filter(function (d) { return !d.bus && String(d.nr) === String(i.nr) && Math.abs(d.t - i.t0) < 3 * 6e4; }).sort(function (p, q) { return naar(p) - naar(q) || Math.abs(p.t - i.t0) - Math.abs(q.t - i.t0); })[0] || (L0 || []).find(function (d) { return !d.bus && Math.abs(d.t - i.t0) < 6e4; });
    if (!e) return { k: "nd", src: "hs" };
    var why = e.why ? (/werk/i.test(String(e.why.type || e.why)) ? L().wk : L().st) : "";
    if (e.x) {
      var near = function (d) { return d.bus && d.t >= i.t0 - 5 * 6e4 && d.t <= i.t0 + 90 * 6e4; };
      var b = (L0 || []).find(function (d) { return near(d) && d.line && e.line && d.line.id === e.line.id; }) || (L0 || []).find(near);
      return { k: "x", src: "hs", why: why || L().st, bus: b ? { t: b.t, s: lang === "fr" ? i.anf || i.an : i.an, sp: b.tr || "" } : null };
    }
    var dl = Math.round(+e.dl || 0);
    var sp = e.tr && i.sp && String(e.tr) !== String(i.sp) ? String(e.tr) : "";
    return { k: dl > 0 ? "dl" : "ok", d: dl, sp: sp, src: "hs", why: dl > 0 ? why : "" };
  }

  /* ---------- NS: live per treinnummer ---------- */
  function disLoad() {
    if (Date.now() - DISAT < 5 * 6e4) return; DISAT = Date.now();
    fetch(API + "?disruptions=1").then(function (r) { return r.json(); }).then(function (j) { DIS = j && Array.isArray(j.disruptions) ? j.disruptions : null; chg(); }, function () {});
  }
  function disFor(i) {
    if (!DIS) return ""; var c = [String(i.a || "").replace(/^NS:/, ""), String(i.b || "").replace(/^NS:/, "")].filter(Boolean).map(function (x) { return x.toUpperCase(); });
    var nA = norm(i.an), nB = norm(i.bn);
    var d = DIS.find(function (d) { return d.active !== false && ((d.st || []).some(function (s) { return c.indexOf(String(s).toUpperCase()) >= 0; }) || (nA && norm(d.title).indexOf(nA) >= 0) || (nB && norm(d.title).indexOf(nB) >= 0)); });
    return d ? String(d.title || "").slice(0, 60) : "";
  }
  function nsFetch(i) {
    var k = key(i); if (BUSY[k] || (NSAT[k] && Date.now() - NSAT[k] < 3 * 6e4)) return; BUSY[k] = 1; NSAT[k] = Date.now();
    var d = new Date(i.t0 - 6e4), off = -d.getTimezoneOffset(), z = (off >= 0 ? "+" : "-") + String(Math.floor(Math.abs(off) / 60)).padStart(2, "0") + ":" + String(Math.abs(off) % 60).padStart(2, "0");
    var dt = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + z;
    var nr = String(i.nr || "").replace(/\D/g, ""); if (!nr) { delete BUSY[k]; ST[k] = { k: "nd", src: "ns" }; return; }
    fetch(API + "?journey=" + nr + "&dateTime=" + encodeURIComponent(dt)).then(function (r) { return r.json(); }).then(function (j) {
      delete BUSY[k]; var S = j && Array.isArray(j.stops) ? j.stops : null;
      if (!S || !S.length) { ST[k] = { k: "nd", src: "ns" }; chg(); return; }
      var A = S.find(function (s) { return norm(s.n) === norm(i.an); }), B = S.find(function (s) { return norm(s.n) === norm(i.bn); });
      var allx = S.every(function (s) { return s.x; });
      if (!A && !allx) { ST[k] = { k: "nd", src: "ns" }; chg(); return; }
      var w = disFor(i);
      if (allx || (A && A.x) || (B && B.x)) { ST[k] = { k: "x", src: "ns", why: w }; chg(); return; }
      var dl = A.ad && A.pd ? Math.max(0, Math.round((Date.parse(A.ad) - Date.parse(A.pd)) / 6e4)) : 0;
      var sp = A.atr && A.ptr && A.atr !== A.ptr ? A.atr : (A.atr && i.sp && A.atr !== String(i.sp) ? A.atr : "");
      ST[k] = { k: dl > 0 ? "dl" : "ok", d: dl, sp: sp, src: "ns", why: dl > 0 || sp ? w : "", a: B && B.aa && B.pa ? Math.max(0, Math.round((Date.parse(B.aa) - Date.parse(B.pa)) / 6e4)) : 0 }; chg();
    }, function () { delete BUSY[k]; ST[k] = { k: "nd", src: "ns" }; chg(); });
  }

  /* ---------- voor hs-rooster.js ---------- */
  function get(i) {
    if (!live(i)) return null;
    if (i.bt) { var r = window.HSRijdt && HSRijdt.stand(i); return r && r.k !== "nd" ? { k: r.k, d: r.d || 0, sp: r.sp || "", src: "btm" } : { k: "nd", src: "btm" }; }
    if (i.k === "ns") { nsFetch(i); disLoad(); return ST[key(i)] || null; }
    return hs(i);
  }
  function chip(c, t) { return "<span class='rsx " + c + "'>" + esc(t) + "</span>"; }
  function lab(i) {
    var s = get(i), x = L(); if (!s) return "";
    var h = s.k === "x" ? chip("x", x.x) : s.k === "nd" ? chip("nd", x.nd) : s.k === "dl" ? chip("dl", "+" + s.d) : chip("ok", x.ok);
    if (s.sp && s.k !== "x") h += chip("sp", f(i.bt ? x.spb : x.sp, { s: s.sp }));
    return h;
  }
  function why(i) {
    var s = get(i), x = L(); if (!s || s.k === "ok" || s.k === "nd") return ""; if (s.src === "btm") return "Transitous live";
    if (s.src === "ns") { var w = s.why || disFor(i); return w ? f(x.nsd, { w: w }) : x.ns; } /* de NS-storing kan later binnenkomen dan de rit */
    return s.why ? f(x.hsd, { w: s.why }) : x.hs;
  }
  /* minuten later bij het uitstappen: NS live, HS de vertraging van de rit; 0 = op tijd of niet bekend */
  function late(i) { var s = get(i); return !s || s.k === "x" || s.k === "nd" ? 0 : s.src === "ns" ? s.a || 0 : s.d || 0; }
  function alert(nx) {
    var s = nx && get(nx), x = L(); if (!s || s.k !== "x") return "";
    var to = lang === "fr" ? nx.bnf || nx.bn : nx.bn, nm = nx.bt ? nx.nr : ((nx.c && nx.c !== "HST" ? nx.c + " " : nx.c === "HST" ? (lang === "fr" ? "TGV " : "HST ") : "") + (nx.nr || ""));
    var b = s.bus ? "<div class='rsab'>" + esc(f(s.bus.s ? x.bus : x.busn, { t: hm(s.bus.t), s: s.bus.s })) + (s.bus.sp ? " · " + esc((lang === "fr" ? "quai " : "perron ") + s.bus.sp) : "") + "</div>" : "";
    return "<div class='rsal' role='alert'><div class='rsah'><span aria-hidden='true'>⛔</span><b>" + esc(nx.k === "ns" && !nx.bt || nx.k !== "ns" ? x.al : x.alb) + "</b></div>" +
      "<div class='rsad'><span class='tm'>" + hm(nx.t0) + "</span> " + esc(nm + " → " + to) + (why(nx) ? " · " + esc(why(nx)) : "") + "</div>" + b +
      "<button type='button' class='pbtn red w' data-rk='ask'><span aria-hidden='true'>🔁</span> <span>" + esc(lang === "fr" ? "Demander une régulation" : "Bijsturing vragen") + "</span></button></div>";
  }
  /* korte stand van de volgende rit voor het horloge (S.nx via hs-dsync.js) */
  function brief(nx) {
    if (!nx) return null; var s = get(nx) || {}, nm = nx.bt ? (nx.c || "Bus") + " " + nx.nr : ((nx.c === "HST" ? (lang === "fr" ? "TGV" : "HST") : nx.c || "") + " " + (nx.nr || "")).trim();
    return { t: nx.t0, l: nm, to: (lang === "fr" ? nx.bnf || nx.bn : nx.bn) || "", k: s.k || "", d: s.d || 0, sp: s.sp || nx.sp || "", bus: s.bus ? hm(s.bus.t) : "" };
  }
  var st = document.createElement("style");
  st.textContent = ".rsx{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;margin-left:6px;vertical-align:1px;white-space:nowrap}" +
    ".rsx.ok{color:#3ee0a1;background:rgba(62,224,161,.12)}.rsx.dl{color:#ffb020;background:rgba(255,176,32,.14)}.rsx.x{color:#ff6b7d;background:rgba(232,33,63,.16)}.rsx.sp{color:#060b18;background:#fff}.rsx.nd{color:var(--mu,#9aa2ad);background:rgba(255,255,255,.07);font-weight:600}" +
    ".rsw{display:block;font-size:11px;color:#6b7690;margin-top:2px}.dn .rsx,.dn .rsw{display:none}" +
    ".rsal{margin:0 0 12px;border-radius:18px;padding:13px 14px;background:linear-gradient(135deg,#5a0f1b,#2a0a12);border:1px solid #e8213f}.rsah{display:flex;gap:8px;align-items:center;font-size:15px}" +
    ".rsad{font-size:13px;margin-top:5px;color:#ffd0d6}.rsad .tm{font-family:var(--mono,monospace);font-weight:700}.rsab{font-size:12.5px;margin-top:6px;color:#ffb3bd}.rsal .pbtn{margin-top:10px}";
  document.head.appendChild(st);
  setInterval(function () { if (!document.hidden) chg(); }, 60e3);
  window.HSRitStatus = { lab: lab, why: why, alert: alert, brief: brief, late: late, get: get, _st: ST };
})();
