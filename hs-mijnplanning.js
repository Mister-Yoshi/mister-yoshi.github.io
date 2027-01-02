/* HS-Diensten – Mijn planning (variant B: weekstrook). Voor iedereen met een dienstfunctie: je eigen diensten van vandaag
   en de komende 6 dagen. Per dag Akkoord om de planning te accepteren (?hsrooster op "bev"; de beheerder krijgt een Discord-bericht).
   Vandaag: akkoord geven op een bijsturing ("ack"); niet akkoord of bijsturing vragen gaat via HS In dienst.
   Stippen: groen geaccepteerd, blauw nog accepteren, oranje bijsturing wacht op akkoord. Nodig op de pagina: hs.js (T, esc, HS.logo), $, L, TOK, unl en TRAIN_API. */
(function () {
  "use strict";
  var RS = null, SEL = "", BUSY = false, ERR = "", TAB = "mine", TM = null, TMERR = "", COL = "", Q = "", FN = ""; // TAB "team" = Collega's (alleen lezen)
  var FNL = { mc: ["Machinist", "Conducteur"], co: ["Conducteur", "Accompagnateur"], st: ["Station", "Gare"], vl: ["Verkeersleiding", "Régulation"], bv: ["Beveiliging (DSB)", "Sûreté (SSF)"] }, FNC = { mc: "#4d7cff", co: "#ff4136", st: "#1fd38a", vl: "#9b6bff", bv: "#c2590a" };
  function F() { return !!(L.fr && !L.nl); }
  function de() { return window.HS && HS.isDE && HS.isDE(); }
  function W(nl, fr) { return F() ? fr : de() ? HS.de(nl) : nl; }
  function loc() { return F() ? "fr-BE" : de() ? "de-DE" : "nl-NL"; }
  function api(o) { o.token = TOK; return fetch(TRAIN_API + "?hsrooster=1", { method: "POST", body: JSON.stringify(o), cache: "no-store" }).then(function (r) { return r.json(); }); }
  function hm(t) { return new Date(t).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }); }
  function dOf(s) { return new Date(s + "T12:00:00"); }
  function plus(s, n) { var d = new Date(Date.parse(s + "T12:00:00Z") + n * 864e5); return d.toISOString().slice(0, 10); }
  function nm(i, b) { return b ? (F() ? i.bnf || i.bn : i.bn) : (F() ? i.anf || i.an : i.an); }
  function cat(c) { return c === "HST" ? (F() || de() ? "TGV" : "HST") : c || ""; }
  function pend(v) { return v && v.pend && v.pend.st === "open" && v.pend.items ? v.pend : null; }
  function byDay(d) { return RS ? (RS.list || []).find(function (v) { return v.d === d; }) || null : null; }
  function stat(v) { if (!v) return ""; if (v.vrij) return v.vrij === "verlof" ? "vl" : "vr"; if (pend(v)) return "y"; return v.bev ? "on" : "n"; }

  function shell() {
    if ($("mpd")) return;
    var st = document.createElement("style");
    st.textContent = "#mpd{width:min(560px,96vw)!important}#mpd .mpm{overflow:auto;padding:16px 20px 24px;display:flex;flex-direction:column;gap:12px;min-height:0}" +
      "#mpd .mpwho{color:var(--dm);font-size:13.5px}#mpd .mpwk{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}" +
      "#mpd .mpwk button{padding:6px 0 7px;display:grid;place-items:center;gap:1px;line-height:1.1;border-radius:12px;background:#0f1a34}#mpd .mpwk small{font-size:10.5px;color:var(--dm);text-transform:uppercase;font-weight:700}" +
      "#mpd .mpwk b{font-size:17px;font-weight:900}#mpd .mpwk i{width:6px;height:6px;border-radius:50%;margin-top:2px}#mpd .mpwk i.on{background:#1fd38a}#mpd .mpwk i.y{background:#ffb020}#mpd .mpwk i.n{background:#4d7cff}#mpd .mpwk i.vr{background:#3ed6c8}#mpd .mpwk i.vl{background:#b980ff}" +
      "#mpd .mpvrij{border-radius:16px;padding:16px;display:grid;gap:4px;border:1px solid rgba(62,214,200,.45);background:linear-gradient(160deg,rgba(62,214,200,.16),transparent 70%);color:var(--dm)}#mpd .mpvrij b{color:var(--ink);font-size:18px}#mpd .mpvrij.l{border-color:rgba(185,128,255,.45);background:linear-gradient(160deg,rgba(185,128,255,.16),transparent 70%)}" +
      "" +
      "#mpd .mpwk button[aria-pressed=true]{background:#4d7cff;border-color:#4d7cff}#mpd .mpwk button[aria-pressed=true] small{color:#dfe6ff}#mpd .mpwk button.td:not([aria-pressed=true]){border-color:#ff4136}" +
      "#mpd .mplg{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--dm)}#mpd .mplg span{display:flex;align-items:center;gap:5px}#mpd .mplg i{width:7px;height:7px;border-radius:50%}" +
      "#mpd .mph{display:flex;align-items:baseline;justify-content:space-between;gap:10px}#mpd .mph b{font-size:18px;font-weight:900}#mpd .mph span{color:var(--dm);font:600 13px 'IBM Plex Mono',monospace}" +
      "#mpd ol{list-style:none;margin:0;padding:0 0 0 16px;border-left:2px solid #22305a;display:grid;gap:8px}" +
      "#mpd ol li{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;background:#0f1a34;border:1px solid var(--ln);border-radius:12px;padding:8px 10px}" +
      "#mpd ol li::before{content:'';position:absolute;left:-23px;top:13px;width:10px;height:10px;border-radius:50%;background:#0a1226;border:2px solid #4d7cff}" +
      "#mpd ol li.be{border-color:rgba(31,211,138,.45)}#mpd ol li.be::before{background:#1fd38a;border-color:#1fd38a}#mpd ol li.pz::before,#mpd ol li.res::before{border-color:#a5a8ab}" +
      "#mpd ol li.ps{border-color:rgba(155,107,255,.5);background:linear-gradient(160deg,rgba(155,107,255,.14),#0f1a34 70%)}#mpd ol li.ps::before{border-color:#9b6bff}" +
      "#mpd ol li.ns{border-color:rgba(255,201,23,.5);background:linear-gradient(160deg,rgba(255,201,23,.1),#0f1a34 70%)}#mpd ol li.ns::before{border-color:#ffc917}#mpd ol li.ns .pt{background:#ffc917;color:#1a1400}" +
      "#mpd ol li.dn{opacity:.55}#mpd ol li b{font-size:14.5px}#mpd ol li .tm{grid-row:span 2}#mpd ol .tm u{display:block;text-decoration:none;color:#8fa1c6;margin-top:3px}#mpd ol li small{grid-column:1;color:var(--dm);font-size:12.5px}#mpd ol .tm{font:700 14px 'IBM Plex Mono',monospace;color:#ffc917}" +
      "#mpd .pt{display:inline-block;margin-left:6px;background:rgba(155,107,255,.25);color:#d9c9ff;font:800 11px Outfit,sans-serif;border-radius:6px;padding:1px 6px;vertical-align:1px}" +
      "#mpd .mpn{border:1px solid rgba(255,176,32,.45);background:rgba(255,176,32,.08);border-radius:14px;padding:10px 12px;font-size:13.5px}#mpd .mpn b{display:block;color:#ffd27a}" +
      "#mpd .mpa{display:flex;gap:8px;flex-wrap:wrap}#mpd .mpa>*{flex:1 1 160px;min-height:46px;border-radius:12px;font-weight:800;display:grid;place-items:center;text-align:center;text-decoration:none}" +
      "#mpd .mpa .r{background:#ff4136;border-color:#ff4136;color:#fff}#mpd .mpa a{border:1px solid var(--ln);background:rgba(255,255,255,.05);color:var(--ink);padding:9px 14px}" +
      "#mpd .mpgo{display:flex;gap:8px;align-items:center;border-radius:12px;background:rgba(77,124,255,.12);border:1px solid rgba(77,124,255,.35);padding:10px 12px;font-size:13.5px;font-weight:700;color:var(--ink);text-decoration:none}" +
      "#mpd .mptab{display:flex;gap:4px;background:#0c1630;border:1px solid var(--ln);border-radius:14px;padding:4px}#mpd .mptab button{flex:1;border:0;border-radius:10px;min-height:40px;font-weight:800;background:transparent;color:#9fb0cf}#mpd .mptab button[aria-selected=true]{background:#4d7cff;color:#fff}" +
      "#mpd #mpq{width:100%;max-width:none}#mpd .mpflt{display:flex;gap:6px;flex-wrap:wrap}#mpd .mpflt button{border-radius:99px;padding:5px 11px;font-size:12.5px;font-weight:700}#mpd .mpflt button[aria-pressed=true]{background:rgba(77,124,255,.22);border-color:#4d7cff}" +
      "#mpd .mpgrp{margin:4px 0 0;font-size:12px;color:var(--dm);font-weight:800;letter-spacing:.06em;text-transform:uppercase}" +
      "#mpd .mpcol{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:10px;align-items:center;text-align:left;background:#0f1a34;border:1px solid var(--ln);border-radius:14px;padding:10px 12px;width:100%}#mpd .mpcol.off{opacity:.6}" +
      "#mpd .mpcol .av{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff}#mpd .mpcol b{font-size:15px;display:block;overflow:hidden;text-overflow:ellipsis}#mpd .mpcol small{display:block;color:var(--dm);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      "#mpd .mpcol .tm{font:600 13px 'IBM Plex Mono',monospace;color:#ffc917;text-align:right}#mpd .mpcol.off .tm{color:var(--dm)}#mpd .mpfn{display:inline-block;font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,.08);color:#cfd9ef;margin-left:6px;vertical-align:1px}" +
      "#mpd .mpcolh{display:flex;align-items:center;gap:10px}#mpd .mpcolh b{font-size:17px}#mpd .mpcolh small{display:block;color:var(--dm);font-size:12.5px}" +
      "#mpd .mpsh{min-height:44px;border-radius:12px;font-weight:800;background:rgba(255,65,54,.12);border-color:rgba(255,65,54,.45)}" +
      "#mpd .mpkop{border:1px solid rgba(77,124,255,.4);background:rgba(77,124,255,.1);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}#mpd .mpkm{display:flex;align-items:center;gap:8px}#mpd .mpkm small{display:block;color:var(--dm);font-size:12px}#mpd .mpka{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:11px;flex:none}#mpd .mpks{color:var(--dm);font-size:11.5px}" +
      "#mpd .mpok{margin:0;border-radius:12px;background:rgba(31,211,138,.12);border:1px solid rgba(31,211,138,.4);color:#7ff0bf;padding:10px 12px;font-weight:700;font-size:14px}#mpd .mpro{color:var(--dm);font-size:12.5px;margin:0}#mpd .mpfree{border:1px dashed var(--ln);border-radius:16px;padding:22px 14px;text-align:center;color:var(--dm)}#mpd .mpfree b{display:block;color:var(--ink);font-size:16px;margin-bottom:2px}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "mpd"; d.className = "abx"; d.setAttribute("aria-labelledby", "mptt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="mptt">' + T("Mijn planning", "Mon planning") + '</h2><p>' + T("Je diensten van vandaag en de komende dagen.", "Tes services d’aujourd’hui et des prochains jours.") + '</p></div>' +
      '<div class="sblng" role="group" aria-label="Taal / Langue"><button type="button" data-l="nl">NL</button><button type="button" data-l="fr">FR</button></div><button type="button" class="abclose" id="mpdx" aria-label="Sluiten / Fermer">✕</button></header><div class="mpm" id="mpm" aria-live="polite"></div>';
    document.body.appendChild(d);
    $("mpdx").onclick = function () { d.close(); };
    d.querySelectorAll(".sblng [data-l]").forEach(function (b) { b.onclick = function () { if (window.tog) tog(b.dataset.l); draw(); }; });
    d.addEventListener("click", click);
    d.addEventListener("input", function (e) { if (e.target.id === "mpq") { Q = e.target.value; team.focus = true; draw(); } });
  }

  function row(i, cls, ti, tag, sub, t, done) {
    return '<li class="' + cls + (done ? " dn" : "") + '"><b>' + esc(ti) + (tag ? '<span class="pt">' + esc(tag) + '</span>' : '') + '</b><span class="tm">' + hm(t) + (i && cls !== "pz" && cls !== "res" ? '<u title="' + esc(W("Uitstappen", "Descente")) + '">' + hm(i.t1) + '</u>' : '') + '</span><small>' + esc(sub) + '</small></li>';
  }
  function list(v) {
    var P = pend(v), I = P ? P.items : v.items || [], B = P && "beg" in P ? P.beg : v.beg, E = P && "end" in P ? P.end : v.end, now = Date.now(), h = "<ol>";
    if (B) h += row(null, "be", W("Aanmelden", "Prise de service"), "", F() ? B.anf || B.an : B.an, B.t, B.t < now);
    I.forEach(function (i) {
      if (i.k === "rit" || i.k === "ps" || i.k === "ns") h += row(i, i.k, (cat(i.c) + " " + i.nr).trim() + kw(v, i), i.k === "ps" || i.pg ? W("meerijden", "en voyageur") : i.k === "ns" ? (HS.opNaam(i.op) || "NS") : "", nm(i) + " → " + nm(i, true) + (i.sp ? " · " + W("spoor", "voie") + " " + i.sp : ""), i.t0, i.t1 < now);
      else h += row(i, i.k, i.k === "pz" ? W("Pauze", "Pause") : W("Reserve", "Réserve"), /^NS:/.test(i.a || "") ? "NS" : "", (nm(i) ? nm(i) + " · " : "") + (i.k === "pz" ? Math.round((i.t1 - i.t0) / 6e4) + " min" : W("tot", "jusqu’à") + " " + hm(i.t1)), i.t0, i.t1 < now);
    });
    var L1 = I[I.length - 1];
    if (E) h += row(null, "be", W("Uit dienst", "Fin de service"), "", F() ? E.anf || E.an : E.an, E.t, E.t < now);
    else if (L1) h += row(null, "be", W("Einde dienst", "Fin de service"), "", nm(L1, L1.k === "rit" || L1.k === "ps" || L1.k === "ns"), L1.t1, L1.t1 < now);
    return h + "</ol>";
  }
  /* gekoppelde collega's (planning, code of ploeg): wie zit er in dezelfde trein, en een kaart "Samen met" */
  function kop(d) { return (RS && RS.kop && RS.kop[d]) || null; }
  function kw(v, i) { var K = kop(v.d); if (!K) return ""; var n = K.met.filter(function (m) { return m.items.some(function (x) { return x.nr && x.nr === i.nr && Math.abs(x.t0 - i.t0) < 6e4; }); }).map(function (m) { return m.nm; });
    return n.length ? "  👥 " + n.join(", ") : ""; }
  function fnL(k) { var x = FNL[k]; return x ? (F() ? x[1] : W(x[0], x[0])) : ""; }
  function kopCard(v) { var K = kop(v.d); if (!K || !K.met.length) return "";
    var SRCT = { plan: W("gekoppeld door de planning", "associé par la régulation"), code: W("gekoppeld met een code", "associé par code"), ploeg: W("zelfde ploeg", "même équipe"), vraag: W("gekoppeld door de bijsturing, op aanvraag", "associé par la régulation, sur demande") };
    return '<div class="mpkop"><b>👥 ' + esc(W("Samen met", "Avec")) + '</b>' + K.met.map(function (m) { var sh = (v.items || []).filter(function (i) { return m.items.some(function (x) { return x.nr && x.nr === i.nr && Math.abs(x.t0 - i.t0) < 6e4; }); }).length;
      return '<div class="mpkm"><span class="mpka" style="background:' + (FNC[m.fn] || "#4d7cff") + '">' + esc(m.nm.split(" ").map(function (w) { return w.charAt(0); }).join("").slice(0, 2)) + '</span><span><b>' + esc(m.nm) + '</b> · ' + esc(fnL(m.fn)) +
        '<small>' + esc((sh ? W(sh + " " + (sh === 1 ? "rit" : "ritten") + " samen", sh + " trajet" + (sh === 1 ? "" : "s") + " ensemble") : W("geen gezamenlijke rit", "aucun trajet commun")) + (m.st ? " · " + (m.st.k === "uit" ? W("uit dienst", "hors service") : W("in dienst", "en service")) : "")) + '</small></span></div>'; }).join("") +
      '<small class="mpks">' + esc(SRCT[K.src] || "") + '</small></div>'; }
  function span(v) { if (v.vrij) return "";
    return span2(v); }
  function span2(v) { var P = pend(v), I = P ? P.items : v.items || [], B = P && "beg" in P ? P.beg : v.beg, E = P && "end" in P ? P.end : v.end; if (!I.length) return ""; return hm(B ? B.t : I[0].t0) + "–" + hm(E ? E.t : I[I.length - 1].t1); }

  function strip(days) { var h = '<div class="mpwk" role="group" aria-label="' + esc(W("Dag kiezen", "Choisir le jour")) + '">';
    days.forEach(function (d) { var x = dOf(d); h += '<button type="button" data-d="' + d + '" aria-pressed="' + (d === SEL) + '"' + (d === RS.today ? ' class="td"' : '') + '><small>' + esc(x.toLocaleDateString(loc(), { weekday: "short" }).replace(".", "")) + '</small><b>' + x.getDate() + '</b><i></i></button>'; });
    return h + '</div>'; }
  function team(days) {
    if (!TM) return '<p class="abnote' + (TMERR ? " bad" : "") + '">' + esc(TMERR || W("Collega's laden…", "Chargement des collègues…")) + '</p>';
    var D = TM.days[SEL] || {}, P = TM.ppl || [], who = P.filter(function (x) { return x.pid === COL; })[0];
    if (who && D[COL]) { var v = D[COL], sp = span2(v), dl = dOf(SEL).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
      return '<div class="mpcolh"><button type="button" data-col="">← ' + esc(W("Collega's", "Collègues")) + '</button><div><b>' + esc(who.nm) + '</b><span class="mpfn">' + esc(F() ? FNL[who.fn][1] : W(FNL[who.fn][0], FNL[who.fn][0])) + '</span><small>' + esc(dl + (sp ? " · " + sp : "")) + '</small></div></div>' + list(v) +
        '<p class="mpro">👀 ' + esc(W("Alleen lezen. Ruilen of bijsturing vragen gaat via de planning.", "Lecture seule. Pour un échange ou une régulation, passe par la régulation.")) + '</p>'; }
    COL = "";
    var q = Q.trim().toLowerCase(), first = function (v) { return v.beg ? v.beg.t : v.items[0].t0; }, last = function (v) { return v.end ? v.end.t : v.items[v.items.length - 1].t1; };
    var stN = function (x) { return x ? (F() ? x.anf || x.an : x.an) : ""; }, from = function (v) { return v.beg ? stN(v.beg) : nm(v.items[0]); }, to = function (v) { var L1 = v.items[v.items.length - 1]; return v.end ? stN(v.end) : nm(L1, L1.k === "rit" || L1.k === "ps" || L1.k === "ns"); };
    var match = function (x) { if (FN && x.fn !== FN) return false; if (!q) return true; var v = D[x.pid], t = x.nm.toLowerCase() + " " + x.pid.toLowerCase(); if (v) { t += " " + from(v).toLowerCase() + " " + to(v).toLowerCase(); v.items.forEach(function (i) { t += " " + String(i.an || "").toLowerCase() + " " + String(i.bn || "").toLowerCase(); }); } return t.indexOf(q) >= 0; };
    var L = P.filter(match), on = L.filter(function (x) { return D[x.pid]; }).sort(function (a, b) { return first(D[a.pid]) - first(D[b.pid]); }), off = L.filter(function (x) { return !D[x.pid]; }).sort(function (a, b) { return a.nm.localeCompare(b.nm); });
    var ini = function (n) { return n.split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase(); };
    var card = function (x) { var v = D[x.pid], fl = FNL[x.fn] || ["", ""];
      return '<button type="button" class="mpcol' + (v ? "" : " off") + '"' + (v ? ' data-col="' + esc(x.pid) + '"' : ' disabled') + '><span class="av" style="background:' + (v ? FNC[x.fn] || "#4d7cff" : "#2a3555") + '">' + esc(ini(x.nm)) + '</span><span><b>' + esc(x.nm) + '<span class="mpfn">' + esc(F() ? fl[1] : W(fl[0], fl[0])) + '</span></b><small>' + esc(v ? (from(v) === to(v) || !to(v) ? from(v) : from(v) + " → " + to(v)) : W("Geen dienst", "Pas de service")) + '</small></span><span class="tm">' + (v ? hm(first(v)) + "<br>" + hm(last(v)) : "—") + '</span></button>'; };
    var h = strip(days) + '<input id="mpq" type="search" autocomplete="off" placeholder="' + esc(W("Zoek collega of station…", "Chercher un collègue ou une gare…")) + '" value="' + esc(Q) + '" aria-label="' + esc(W("Zoek collega of station", "Chercher un collègue ou une gare")) + '">' +
      '<div class="mpflt" role="group">' + [["", W("Iedereen", "Tous")]].concat(Object.keys(FNL).map(function (k) { return [k, F() ? FNL[k][1] : W(FNL[k][0], FNL[k][0])]; })).map(function (o) { return '<button type="button" data-fn="' + o[0] + '" aria-pressed="' + (FN === o[0]) + '">' + esc(o[1]) + '</button>'; }).join("") + '</div>';
    h += '<p class="mpgrp">' + esc(W("Aan het werk", "Au travail")) + ' · ' + on.length + '</p>' + (on.length ? on.map(card).join("") : '<p class="mpro">' + esc(W("Niemand gevonden.", "Personne trouvé.")) + '</p>');
    if (off.length) h += '<p class="mpgrp">' + esc(W("Geen dienst", "Pas de service")) + ' · ' + off.length + '</p>' + off.map(card).join("");
    return h;
  }
  function loadTeam() { TMERR = ""; return api({ op: "team" }).then(function (j) { if (!j || !j.ok) throw new Error(j && j.error); TM = j; draw(); }).catch(function (e) { TM = null; TMERR = e && e.message === "rol" ? W("Je functie heeft geen toegang tot de planning van collega's.", "Ta fonction n’a pas accès au planning des collègues.") : W("Geen live data.", "Pas de données en direct."); draw(); }); }
  function draw() {
    var M = $("mpm"); if (!M) return;
    if (window.HSDienstDeel && HSDienstDeel.active()) { HSDienstDeel.refresh(); return; } // deelscherm open
    if (!RS) { M.innerHTML = '<p class="abnote' + (ERR ? " bad" : "") + '">' + esc(ERR || T("Laden…", "Chargement…")) + '</p>'; return; }
    if (!RS.pid) { M.innerHTML = '<div class="mpfree"><b>' + esc(W("Geen personeelsnummer", "Pas de numéro de personnel")) + '</b>' + esc(W("Log in met je personeelsnummer om je planning te zien.", "Connecte-toi avec ton numéro de personnel pour voir ton planning.")) + '</div>'; return; }
    var days = []; for (var k = 0; k < 7; k++) days.push(plus(RS.today, k));
    if (days.indexOf(SEL) < 0) SEL = days[0];
    var tabs = '<div class="mptab" role="tablist"><button type="button" role="tab" data-tab="mine" aria-selected="' + (TAB === "mine") + '">' + esc(W("Mijn diensten", "Mes services")) + '</button><button type="button" role="tab" data-tab="team" aria-selected="' + (TAB === "team") + '">' + esc(W("Collega's", "Collègues")) + '</button></div>';
    if (TAB === "team") { M.innerHTML = tabs + team(days); var qi = $("mpq"); if (qi && team.focus) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); team.focus = false; } return; }
    var v = byDay(SEL), dd = dOf(SEL), h = tabs + '<p class="mpwho">' + esc((RS.nm ? RS.nm + " · " : "") + RS.pid) + '</p><div class="mpwk" role="group" aria-label="' + esc(W("Dag kiezen", "Choisir le jour")) + '">';
    days.forEach(function (d) { var x = dOf(d), s = stat(byDay(d)); h += '<button type="button" data-d="' + d + '" aria-pressed="' + (d === SEL) + '"' + (d === RS.today ? ' class="td"' : '') + '><small>' + esc(x.toLocaleDateString(loc(), { weekday: "short" }).replace(".", "")) + '</small><b>' + x.getDate() + '</b><i class="' + s + '"></i></button>'; });
    h += '</div><div class="mplg"><span><i style="background:#1fd38a"></i>' + esc(W("geaccepteerd", "accepté")) + '</span><span><i style="background:#ffb020"></i>' + esc(W("bijsturing wacht op akkoord", "régulation en attente d’accord")) + '</span><span><i style="background:#4d7cff"></i>' + esc(W("nog accepteren", "à accepter")) + '</span><span><i style="background:#3ed6c8"></i>' + esc(W("vrij", "repos")) + '</span><span><i style="background:#b980ff"></i>' + esc(W("verlof", "congé")) + '</span></div>';
    var lab = SEL === RS.today ? W("Vandaag", "Aujourd’hui") : SEL === plus(RS.today, 1) ? W("Morgen", "Demain") : dd.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
    h += '<div class="mph"><b>' + esc(lab) + '</b><span>' + esc(v ? span(v) : "") + '</span></div>';
    if (v && v.vrij) h += '<div class="mpvrij ' + (v.vrij === "verlof" ? "l" : "") + '"><b>' + esc(v.vrij === "verlof" ? W("Verlof", "Congé") : W("Vrij", "Repos")) + ' 🌿</b>' + esc(v.vx ? "“" + v.vx + "”" : W("Geen dienst op deze dag.", "Pas de service ce jour-là.")) + '</div>';
    else if (!v) h += '<div class="mpfree"><b>' + esc(W("Geen dienst", "Pas de service")) + '</b>' + esc(W("Er staat nog niets gepland voor deze dag.", "Rien n’est encore prévu pour ce jour.")) + '</div>';
    else {
      var P = pend(v);
      if (P) h += '<div class="mpn"><b>' + esc(W("Je dienst is bijgestuurd", "Ton service a été régulé")) + '</b>' + esc(P.x || W("Bekijk de nieuwe dienst en geef akkoord.", "Regarde le nouveau service et donne ton accord.")) + '</div>';
      else if (v.req && v.req.st === "open") h += '<div class="mpn"><b>' + esc(W("Je aanvraag voor bijsturing is open", "Ta demande de régulation est ouverte")) + '</b>' + esc(W("De planning kijkt ernaar. Je ziet het antwoord in HS In dienst.", "La régulation s’en occupe. Tu verras la réponse dans CFH En service.")) + '</div>';
      h += kopCard(v) + list(v);
      if (ERR) h += '<p class="abnote bad">' + esc(ERR) + '</p>';
      var td = SEL === RS.today, okb = P ? '<button type="button" class="r" data-ok="1"' + (BUSY ? " disabled" : "") + '>' + esc(W("Akkoord", "D’accord")) + '</button>'
        : !v.bev ? '<button type="button" class="r" data-bev="1"' + (BUSY ? " disabled" : "") + '>' + esc(W("Akkoord, ik accepteer deze planning", "D’accord, j’accepte ce planning")) + '</button>' : '';
      if (v.bev && !P) h += '<p class="mpok">✓ ' + esc(W("Geaccepteerd", "Accepté")) + ' · ' + esc(new Date(v.bev.t).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" }) + " " + hm(v.bev.t)) + '</p>';
      if (okb || td) h += '<div class="mpa">' + okb + (td ? '<a href="hs_in_dienst.html#dienst">' + esc(P ? W("Niet akkoord of bijsturing vragen", "Pas d’accord ou demander une régulation") : W("Bijsturing vragen", "Demander une régulation")) + '</a>' : '') + '</div>';
      if (window.HSBijsturing) h += '<button type="button" data-bs="1">👥 ' + esc(W("Koppelen aan een collega vragen", "Demander à être associé à un collègue")) + '</button>';
      if (window.HSDienstDeel && (v.items || []).length) h += '<button type="button" class="mpsh" data-share="1">📤 ' + esc(W("Dienst delen op sociale media", "Partager le service sur les réseaux")) + '</button>';
      if (td) h += '<a class="mpgo" href="hs_in_dienst.html">🕒 ' + esc(W("Naar HS In dienst om je aan te melden", "Vers CFH En service pour prendre ton service")) + ' →</a>';
      else h += '<p class="mpro">' + esc(W("Klopt er iets niet? Vraag het bij de planning.", "Un souci ? Demande à la régulation.")) + '</p>';
    }
    M.innerHTML = h;
  }
  function click(e) {
    if (e.target.closest("[data-bs]")) { var bd = SEL; $("mpd").close(); HSBijsturing.open(bd); return; }
    if (e.target.closest("[data-share]")) { var sv = byDay(SEL); if (sv && window.HSDienstDeel) HSDienstDeel.open(sv, { pid: RS.pid, back: draw }); return; }
    if (window.HSDienstDeel && HSDienstDeel.active()) return; // klikken in het deelscherm regelt hs-dienstdeel.js
    var tb = e.target.closest("[data-tab]"); if (tb) { TAB = tb.dataset.tab; COL = ""; if (TAB === "team" && !TM) loadTeam(); draw(); return; }
    var cl = e.target.closest("[data-col]"); if (cl) { COL = cl.dataset.col; draw(); var mm = $("mpm"); if (mm) mm.scrollTop = 0; return; }
    var fb = e.target.closest("[data-fn]"); if (fb) { FN = fb.dataset.fn; draw(); return; }
    var b = e.target.closest("[data-d]"); if (b) { SEL = b.dataset.d; ERR = ""; COL = ""; draw(); var n = $("mpm").querySelector('[data-d="' + SEL + '"]'); if (n) n.focus(); return; }
    var ok = e.target.closest("[data-ok]"), bev = e.target.closest("[data-bev]");
    if ((ok || bev) && !BUSY) {
      BUSY = true; ERR = ""; draw();
      api(ok ? { op: "ack", ok: true } : { op: "bev", d: SEL }).then(function (j) { BUSY = false; if (j && j.ok) RS.list = RS.list.map(function (v) { return v.d === j.dienst.d ? j.dienst : v; }); else ERR = W("Dat lukte niet. Probeer het opnieuw.", "Cela n’a pas fonctionné. Réessaie."); draw(); })
        .catch(function () { BUSY = false; ERR = W("Geen verbinding. Probeer het opnieuw.", "Pas de connexion. Réessaie."); draw(); });
    }
  }
  function load() {
    return api({ op: "mine", n: 7 }).then(function (j) { if (!j || !j.ok) throw new Error(j && j.error); RS = j; ERR = ""; draw(); })
      .catch(function () { RS = null; ERR = W("Geen live data.", "Pas de données en direct."); draw(); });
  }
  function open() { if (!unl) return; shell(); var d = $("mpd"); if (!d.open) d.showModal(); if (window.HSDienstDeel && HSDienstDeel.active()) HSDienstDeel.close(); RS = null; ERR = ""; SEL = ""; TAB = "mine"; TM = null; COL = ""; Q = ""; FN = ""; draw(); load(); }
  window.HSMijnPlanning = { open: open, load: load };
})();
