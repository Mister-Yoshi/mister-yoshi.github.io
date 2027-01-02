/* HS TV: gedeeld door het tv-kiesscherm (hs_tv.html) en de borden in tv-stand (hs_reisinformatie.html&tv=1).
   - Instellingen in localStorage "hs_tv": het laatste bord (k, hs, n, ns, nsn, m, l, t, hk), kanalen (ch: hoogstens 9 borden),
     rondrit (rot: {on, min}) en de indeling (lay: zijbalk, klok, nieuws, storingen, volgende trein, band, nachtstand).
   - Berichten voor zijbalk, band en Reizigersinfo: HS-status (?hsstatus), werkzaamheden/informatie uit HS Net (NET.plan), HS Nieuws (?hsnieuws),
     bij een NS-station de NS-storingen (?disruptions). Nooit verzonnen: geen bron = niets tonen.
   - Toetsen: cijfers 1–9 = kanaal, CH+/CH− (ChannelUp/Down, of via de app HSTVkey) = volgend/vorig kanaal. */
(function () {
  "use strict";
  var API = "https://hs-trein.mitchell-middelbosch.workers.dev/";
  var LAY0 = { v: 2, zb: 1, klok: 1, nws: 1, sto: 0, nx: "", band: 1, bw: "s", leeg: "h", kant: "r", nacht: 1 }; /* zijbalk en band: alleen op het Winkelscherm (m=wk) */
  function get() { var C = {}; try { C = JSON.parse(localStorage.getItem("hs_tv") || "{}") || {}; } catch (e) {} if (!Array.isArray(C.ch)) C.ch = []; var L0 = C.lay || {}; C.lay = Object.assign({}, LAY0, L0); if (L0.v !== 2) { C.lay.zb = 1; C.lay.band = 1; } /* oude standaard: zijbalk/band uit; sinds het Winkelscherm aan */ C.rot = Object.assign({ on: 0, min: 2 }, C.rot || {}); return C; }
  function put(C) { try { localStorage.setItem("hs_tv", JSON.stringify(C)); } catch (e) {} }
  var KEYS = ["k", "hs", "n", "ns", "nsn", "m", "l", "t", "hk"];
  function pickBoard(C) { var o = {}; KEYS.forEach(function (k) { if (C[k] != null && C[k] !== "") o[k] = C[k]; }); return o; }
  function boardUrl(b, chi) {
    var q = b.k === "ns" ? new URLSearchParams({ s: b.ns || "", n: b.nsn || "", m: b.m || "ov", l: !b.l || b.l === "w" ? "nl" : b.l, tv: "1" }) : new URLSearchParams({ hs: b.hs || "", n: b.n || "", m: b.m || "ov", l: b.l || "w", tv: "1" });
    if (b.m === "pq" && b.t) q.set("t", b.t); if (b.m === "hb" && b.hk === "s") q.set("hk", "s"); if (chi != null) q.set("ch", String(chi + 1));
    return "hs_reisinformatie.html?" + q.toString();
  }
  /* kanaal openen: ook het "laatste bord" wordt dat kanaal */
  function openCh(i) { var C = get(); var b = C.ch[i]; if (!b) return false; Object.assign(C, b); put(C); location.href = boardUrl(b, i); return true; }
  function curCh() { var m = /[?&]ch=(\d)/.exec(location.search); return m ? +m[1] - 1 : -1; }
  function stepCh(d) { var C = get(), n = C.ch.length; if (!n) return false; var i = curCh(); i = i < 0 ? (d > 0 ? 0 : n - 1) : (i + d + n) % n; return openCh(i); }
  /* cijfertoetsen en CH+/CH−; geeft true als de toets is afgehandeld */
  function key(e) {
    var k = e.key, c = e.keyCode;
    if (c === 166 || k === "ChannelUp" || k === "PageUp") return stepCh(1);
    if (c === 167 || k === "ChannelDown" || k === "PageDown") return stepCh(-1);
    var d = /^[1-9]$/.test(k) ? +k : c >= 8 && c <= 16 ? c - 7 : c >= 49 && c <= 57 ? c - 48 : 0; /* Android KEYCODE_1..9 = 8..16 */
    if (d) return openCh(d - 1);
    return false;
  }
  /* ---------- berichten ---------- */
  function L3(l, nl, fr, de) { return l === "fr" ? fr : l === "de" ? de : nl; }
  function txt(o, l) { return String((o && (o[l] || o.nl || o.fr || o.de)) || "").trim(); }
  function kop(t) { var a = String(t).split(/\n\s*\n/); if (a.length > 1 && a[0].length <= 90 && !/\n/.test(a[0])) return { k: a[0], x: a.slice(1).join("\n\n") }; var m = String(t).match(/^(.{20,110}?[.!?])(\s|$)/); return { k: m ? m[1] : String(t).slice(0, 90) + (t.length > 90 ? "…" : ""), x: t }; }
  var J = {}; function fj(q, ttl) { var c = J[q]; if (c && Date.now() - c.t < (ttl || 6e4)) return c.p; var p = fetch(API + "?" + q, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("st"); return r.json(); }); J[q] = { t: Date.now(), p: p }; p.catch(function () { delete J[q]; }); return p; }
  /* alles in één lijst: {s: storing|werk|info|ns|nieuws, k: kop, x: tekst, a: van (ms), z: tot (ms), d: datum} */
  function items(l, opt) {
    opt = opt || {}; var now = Date.now(), out = [], P = [];
    P.push(fj("hsstatus=1").then(function (j) { var Q = HS.mld ? HS.mld(j && j.status) : { nu: j && j.status ? [j.status] : [], plan: [] }; Q.nu.concat(Q.plan).forEach(function (s) { if (!s.type || s.type === "operationeel" || s.type === "nacht") return; var t = txt(s, l); if (!t) return; var h = kop(t), pl = Q.plan.indexOf(s) >= 0;
      out.push({ s: s.type === "werkzaamheden" ? "werk" : s.type === "informatie" ? "info" : "storing", k: h.k, x: h.x, a: pl ? +s.from : +s.from || +s.t || now, z: +s.until || 0, nu: pl ? 0 : 1 }); }); }).catch(function () {}));
    if (window.HS && HS.net && HS.net.load) P.push(HS.net.load().then(function (n) { ((n && n.plan) || []).forEach(function (p) { if (!p || !(+p.until > now)) return; if (+p.from > now + (opt.days || 14) * 864e5) return; var t = txt(p, l); if (!t) return; var h = kop(t);
      out.push({ s: p.type === "info" ? "info" : "werk", k: h.k, x: h.x, a: +p.from, z: +p.until, nu: +p.from <= now ? 1 : 0 }); }); }).catch(function () {}));
    if (opt.nws !== false) P.push(fj("hsnieuws=1", 3e5).then(function (j) { ((j && j.list) || []).forEach(function (x) { var v = x[l] && x[l].k ? x[l] : x.nl && x.nl.k ? x.nl : x.fr && x.fr.k ? x.fr : x.de; if (!v || !v.k) return;
      out.push({ s: "nieuws", sr: x.s, k: v.k, x: v.x || "", d: x.d, a: Date.parse(x.d + "T12:00:00") || 0, top: x.top ? 1 : 0 }); }); }).catch(function () {}));
    if (opt.ns) P.push(fj("disruptions=1", 18e4).then(function (j) { ((j && j.disruptions) || []).forEach(function (d) { if (d.active === false) return; if (opt.nsSt && !(d.st || []).some(function (s) { return String(s).toUpperCase() === opt.nsSt; })) return;
      out.push({ s: "ns", k: String(d.title || "").slice(0, 120), x: String(d.text || d.situation || d.expectedDuration || "").slice(0, 600), a: Date.parse(d.start || "") || now, nu: 1 }); }); }).catch(function () {}));
    return Promise.all(P).then(function () { return out; });
  }
  var SRT = { storing: ["Storing", "Perturbation", "Störung", "#ff4136"], werk: ["Werkzaamheden", "Travaux", "Bauarbeiten", "#ffc917"], info: ["Info", "Info", "Info", "#5b7cff"], ns: ["NS", "NS", "NS", "#ffc917"], nieuws: ["HS Nieuws", "Actualités CFH", "HE Aktuell", "#b980ff"] };
  function lab(s, l) { var x = SRT[s] || SRT.info; return L3(l, x[0], x[1], x[2]); }
  function col(s) { return (SRT[s] || SRT.info)[3]; }
  function hhmm(d) { return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  window.HSTVApp = { API: API, LAY0: LAY0, get: get, put: put, pickBoard: pickBoard, boardUrl: boardUrl, openCh: openCh, stepCh: stepCh, curCh: curCh, key: key, items: items, lab: lab, col: col, L3: L3, hhmm: hhmm, esc: esc, kop: kop };
})();
