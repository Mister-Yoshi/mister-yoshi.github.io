/* HS / CFH – Uitval: welke treinen vallen precies uit? Per dag elke trein met treinsoort, treinnummer, route, materieel en oorzaak.
   Eén lijst voor twee plekken: HS Net (tabblad Uitval) en HS-Diensten (venster Uitval, voor personeel dat storingen mag bekijken; alleen lezen).
   Rekent met HS.net.uitval(dag, live storing) uit hs-net.js. Laden na hs.js; hs-net.js mag later komen (HS-Diensten laadt hem bij het openen).
   HSUitval.mount(el, {before(), dirty(), hint(tekst), count(n)}) → {S, show(), keep(), calc(), load(force), plan(p, tekst), rows()}
   HSUitval.open() = het venster in HS-Diensten (#uitval). */
(function (w) {
  "use strict";
  var doc = document, API = "https://hs-trein.mitchell-middelbosch.workers.dev/";
  function fr() { var l = w.HS.lang(); return !!(l.fr && !l.nl); }
  function X(nl, f) { return fr() ? f : nl; } /* Duits doet hs-de.js */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function p2(n) { return String(n).padStart(2, "0"); }
  function N() { return w.HS.net; }
  function day(t) { var d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function add(t, n) { var d = new Date(t); d.setDate(d.getDate() + n); return day(d.getTime()); }
  function hm(t) { var d = new Date(t); return p2(d.getHours()) + (fr() ? "h" : ":") + p2(d.getMinutes()); }
  function loc() { return fr() ? "fr-BE" : "nl-NL"; }
  function st(id) { var s = N().st(id); return s ? N().name(s, fr()) : "?"; }
  function cat(l) { var c = N().catTx(l.cat, fr()); return c === "SPR" ? "S" : c || X("Trein", "Train"); }
  function badge(l, nr) { var s = l.cat === "S"; return '<span class="uvlb' + (s ? " s" : "") + '" style="background:' + esc(l.col || (s ? "#00a3a6" : "#4d7cff")) + '">' + (s ? "<i>S</i>" : esc(cat(l)) + " ") + esc(nr || l.nr || "") + "</span>"; }
  function mat(l) { var t = (N().TYPES || {})[l.mt]; return t ? t.n : l.mat || ""; }
  /* oorzaak: sleutel (voor het filter) en tekst */
  function key(x) { return x.ab ? "ab" : x.D.length ? (x.D[0].plan ? String(x.D[0].plan) : "live") : ""; }
  function why(x) {
    var F = fr(), D = x.D[0]; if (x.ab) return X("Deze rit is geannuleerd", "Ce trajet est annulé"); if (!D) return "";
    if (D.nb) { var b = N().nbList(N().get()).filter(function (y) { return y.id === D.nb; })[0]; return b ? N().nbWhy(b, F ? "fr" : "nl") || N().nbNm({ k: N().nbKind(b) }, F ? "fr" : "nl") : X("Nachtonderbreking", "Interruption de nuit"); }
    return (D.plan && !(D.mld && !(+D.from > Date.now() + 6e4)) ? "" : X("Live: ", "En direct : ")) + N().whyText(D, F).replace(/ \([^()]*\)$/, "");
  }
  function part(c) { return X("Vervalt tussen ", "Supprimé entre ") + st(c.a) + " (" + hm(c.dep) + ")" + X(" en ", " et ") + st(c.b); }
  function what(x) { return x.k === "uit" ? X("Rijdt niet", "Supprimé") : x.cx.map(part).join(" · "); }
  function css() {
    if (doc.getElementById("uvcss")) return; var s = doc.createElement("style"); s.id = "uvcss";
    s.textContent = ".uvw{--ul:var(--line,var(--ln,rgba(160,182,235,.18)));--ud:var(--dim,var(--dm,#9fb0cf));color:var(--ink,#eef3fc);font-size:15px;line-height:1.4}.uvw p{margin:8px 0;font-size:13px;color:var(--ud)!important}" +
      ".uvw button{font:inherit;font-weight:700;font-size:14px;color:var(--ink,#eef3fc);background:rgba(255,255,255,.06);border:1px solid var(--ul);border-radius:12px;padding:8px 13px;min-height:40px;cursor:pointer;white-space:nowrap}.uvw button[aria-pressed=true]{background:linear-gradient(135deg,#ff4136,#ff6a3d)!important;border-color:transparent!important;color:#fff!important}.uvw button:disabled{opacity:.35;cursor:default}.uvw button:focus-visible,.uvw input:focus-visible,.uvw select:focus-visible{outline:2px solid #4d7cff;outline-offset:2px}" +
      ".uvw .uvd{display:flex;align-items:center;gap:8px;margin:10px 0;flex-wrap:wrap}.uvw .uvd b{flex:1;text-align:center;font-size:16px;line-height:1.2}.uvw .uvd b small{display:block;font-size:12.5px;color:var(--ud);font-weight:600}.uvw .uvd button{min-width:44px;min-height:44px;font-size:18px}" +
      ".uvw input,.uvw select{font:inherit;font-size:16px;color:var(--ink,#eef3fc);background:#0b1430;border:1px solid var(--ul);border-radius:10px;padding:8px 10px;min-width:0;max-width:100%;width:auto;box-sizing:border-box;color-scheme:dark}.uvw select{width:100%;margin-top:6px}" +
      ".uvw .uvf{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.uvw .uvz{display:flex;align-items:center;gap:8px;margin:8px 0;flex-wrap:wrap}.uvw .uvz input{flex:1 1 180px}.uvw .uvz span{font-size:13px;color:var(--ud);white-space:nowrap}" +
      ".uvw .uvr{display:grid;grid-template-columns:auto auto 1fr;gap:4px 10px;align-items:center;padding:9px 0;border-top:1px solid var(--ul)}.uvr .t{font-variant-numeric:tabular-nums;font-weight:700}.uvr .w{justify-self:end;font-size:12.5px;font-weight:800;color:#ff8a80}.uvr .w.deel{color:#ffc966}" +
      ".uvr .r{grid-column:1/-1;font-size:14px;overflow-wrap:anywhere}.uvr .r small{display:block;font-size:12.5px;color:var(--ud)}.uvr .r small.v{color:#ffc966}.uvr.past{opacity:.6}.uvw .uvm{width:100%;min-height:44px;margin:6px 0}" +
      ".uvlb{justify-self:start;display:inline-block;font-weight:800;font-size:14px;padding:4px 12px 3px 10px;color:#fff;clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%);white-space:nowrap}.uvlb.s{display:inline-flex;align-items:center;gap:.28em;clip-path:none;border-radius:999px;padding:2px 9px 2px 3px}.uvlb.s i{font-style:normal;display:inline-grid;place-items:center;width:1.35em;height:1.35em;border-radius:50%;background:#fff;color:#0b1430;font-weight:900;line-height:1}";
    doc.head.appendChild(s);
  }
  function mount(el, o) {
    o = o || {}; css(); el.classList.add("uvw");
    var S = { d: 0, R: null, k: "", c: "", p: "", pt: "", q: "", st: null, ok: 0, at: 0, old: 0, m: 200, er: "" }, q = function (s) { return el.querySelector(s); };
    function calc() { if (o.before) o.before(); S.er = ""; try { S.R = N().uitval(S.d, S.st); } catch (e) { S.R = []; S.er = String(e && e.message || e); } }
    function list() { var z = S.q.trim().toLowerCase().replace(/\s+/g, " "); return (S.R || []).filter(function (x) { return (!S.k || x.k === S.k) && (!S.c || cat(x.line) === S.c) && (!S.p || key(x) === S.p) && (!z || (cat(x.line) + " " + x.nr + " " + st(x.from) + " " + st(x.to) + " " + mat(x.line)).toLowerCase().indexOf(z) >= 0); }); }
    function row(x, now) {
      var sub = [x.nr ? "" : X("geen treinnummer", "sans numéro"), x.line.wing && x.nr ? X("deel van trein ", "partie du train ") + x.nr.slice(0, -1) : "", mat(x.line), x.np ? X("niet voor reizigers", "sans voyageurs") : "", why(x)].filter(Boolean);
      return '<div class="uvr' + (x.arr < now ? " past" : "") + '"><span class="t">' + hm(x.t) + "</span>" + badge(x.line, x.nr) + '<span class="w ' + x.k + '">' + esc(x.k === "uit" ? X("Rijdt niet", "Supprimé") : X("Deels", "En partie")) + '</span><span class="r">' + esc(st(x.from) + " → " + st(x.to)) +
        (x.k === "deel" ? x.cx.map(function (c) { return '<small class="v">' + esc(part(c)) + "</small>"; }).join("") : "") + "<small>" + sub.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join(" · ") + "</small></span></div>";
    }
    function rows() {
      var E = q(".uvl"); if (!E) return; var A = list(), now = Date.now(); q(".uvn").textContent = A.length + (A.length === 1 ? X(" trein", " train") : X(" treinen", " trains")); q("[data-cp]").disabled = !A.length;
      /* vandaag: treinen die al aangekomen zouden zijn ingeklapt; lange lijsten per 200 */
      var old = S.old ? 0 : A.filter(function (x) { return x.arr < now; }).length, B = old && old < A.length ? A.filter(function (x) { return x.arr >= now; }) : A; if (B === A) old = 0; var rest = B.length - S.m;
      E.innerHTML = A.length ? (old ? '<button type="button" class="uvm" data-uo="1">' + esc(fr() ? "Voir " + old + (old === 1 ? " train précédent" : " trains précédents") : old + (old === 1 ? " eerdere trein tonen" : " eerdere treinen tonen")) + "</button>" : "") + B.slice(0, S.m).map(function (x) { return row(x, now); }).join("") +
        (rest > 0 ? '<button type="button" class="uvm" data-um="1">' + esc(X("Nog " + rest + " tonen", "Voir les " + rest + " autres")) + "</button>" : "") :
        "<p>" + esc(S.er ? "⚠ " + S.er : S.R && S.R.length ? X("Geen treinen met dit filter.", "Aucun train avec ce filtre.") : X("Er vallen deze dag geen treinen uit.", "Aucun train supprimé ce jour-là.")) + "</p>";
    }
    function chip(k, v, t, n) { return '<button type="button" data-uk="' + k + '" data-uv="' + esc(v) + '" aria-pressed="' + (S[k] === v) + '"><span>' + esc(t) + "</span>" + (n == null ? "" : " <b>" + n + "</b>") + "</button>"; }
    function show(keepR) {
      var td = day(); if (!S.d) S.d = td; if (!N() || !N().get()) { el.innerHTML = "<p>" + esc(X("Laden…", "Chargement…")) + "</p>"; return; } if (keepR !== 1 || !S.R) calc();
      var R = S.R, C = {}, Y = {}; R.forEach(function (x) { var c = cat(x.line), k = key(x); C[c] = (C[c] || 0) + 1; if (!Y[k]) Y[k] = { t: why(x), n: 0 }; Y[k].n++; });
      if (S.c && !C[S.c]) S.c = ""; if (S.p && !Y[S.p]) Y[S.p] = { t: S.pt || X("Gekozen planning", "Planification choisie"), n: 0 };
      var u = R.filter(function (x) { return x.k === "uit"; }).length, d = new Date(S.d), dt = S.d === td ? X("Vandaag", "Aujourd’hui") : S.d === add(td, 1) ? X("Morgen", "Demain") : S.d === add(td, -1) ? X("Gisteren", "Hier") : "", ck = Object.keys(C).sort(), yk = Object.keys(Y);
      if (S.d === td && o.count) o.count(R.length); var lg = esc(d.toLocaleDateString(loc(), { weekday: dt ? "short" : "long", day: "numeric", month: "long" })), zt = esc(X("Zoek treinnummer of station", "Chercher un numéro ou une gare"));
      el.innerHTML = '<div class="uvd"><button type="button" data-ud="-1" aria-label="' + esc(X("Dag eerder", "Jour précédent")) + '"' + (S.d <= add(td, -1) ? " disabled" : "") + ">‹</button><b>" + (dt ? esc(dt) + "<small>" + lg + "</small>" : "<span>" + lg + "</span>") + '</b><button type="button" data-ud="1" aria-label="' + esc(X("Dag later", "Jour suivant")) + '">›</button><input type="date" min="' + N().ymd(new Date(add(td, -1))) + '" value="' + N().ymd(d) + '" aria-label="' + esc(X("Datum", "Date")) + '"></div>' +
        '<div class="uvf">' + chip("k", "", X("Alles", "Tout"), R.length) + chip("k", "uit", X("Rijdt niet", "Supprimés"), u) + chip("k", "deel", X("Deels", "En partie"), R.length - u) + "</div>" +
        (ck.length > 1 ? '<div class="uvf">' + chip("c", "", X("Alle treinsoorten", "Tous les types")) + ck.map(function (c) { return chip("c", c, c, C[c]); }).join("") + "</div>" : "") +
        (yk.length > 1 || S.p ? '<select aria-label="' + esc(X("Oorzaak", "Cause")) + '"><option value="">' + esc(X("Alle oorzaken", "Toutes les causes")) + "</option>" + yk.map(function (k) { return '<option value="' + esc(k) + '"' + (S.p === k ? " selected" : "") + ">" + esc((Y[k].t || "?") + " (" + Y[k].n + ")") + "</option>"; }).join("") + "</select>" : "") +
        '<div class="uvz"><input type="search" value="' + esc(S.q) + '" placeholder="' + zt + '" aria-label="' + zt + '"><span class="uvn" aria-live="polite"></span><button type="button" data-cp="1">📋 <span>' + esc(X("Kopiëren", "Copier")) + '</span></button></div><div class="uvl"></div>' +
        (S.ok === -1 ? "<p>⚠ <span>" + esc(X("De live storing kon niet worden opgehaald. Je ziet nu alleen wat gepland staat.", "La perturbation en direct n’a pas pu être chargée. Seul ce qui est planifié est affiché.")) + "</span></p>" : "") +
        (S.d < td ? "<p>" + esc(X("Bij gisteren staat een live storing die al is opgelost er niet meer bij.", "Pour hier, une perturbation en direct déjà résolue n’est plus affichée.")) + "</p>" : "") +
        (o.dirty && o.dirty() ? "<p>" + esc(X("Je hebt wijzigingen die nog niet zijn opgeslagen. Ze tellen hier al mee.", "Vos modifications non enregistrées sont déjà prises en compte ici.")) + "</p>" : "");
      rows(); load();
    }
    /* opnieuw rekenen en tekenen, met behoud van cursor en plek in de lijst */
    function keep() { var a = doc.activeElement, i = a && a.type === "search" && el.contains(a), s = i ? a.selectionStart : 0, sc = el.closest(".uvsc"), y = sc ? sc.scrollTop : 0; show(); if (i && q("[type=search]")) { q("[type=search]").focus(); try { q("[type=search]").setSelectionRange(s, s); } catch (e) {} } if (sc) sc.scrollTop = y; }
    /* live storing ophalen (hooguit elke 30 s); alleen opnieuw tekenen als hij veranderd is */
    function load(f) {
      if (!f && Date.now() - S.at < 3e4) return Promise.resolve(); S.at = Date.now();
      var z = function (s, ok) { var ch = JSON.stringify(s) !== JSON.stringify(S.st) || ok !== S.ok; S.st = s; S.ok = ok; if (ch && el.offsetParent) keep(); };
      return fetch(API + "?hsstatus=1", { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { z(j && j.status || null, 1); }).catch(function () { z(S.st, -1); });
    }
    /* andere dag: een oorzaak die die dag niets doet uit het filter halen */
    function other() { S.old = 0; S.m = 200; calc(); if (S.p && !S.R.some(function (x) { return key(x) === S.p; })) S.p = ""; show(1); }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !el.contains(b)) return; var s = b.dataset;
      if (s.uo) { S.old = 1; rows(); } else if (s.um) { S.m += 200; rows(); } else if (s.ud) { S.d = add(S.d, +s.ud); other(); } else if (s.uk) { S[s.uk] = s.uv; show(1); }
      else if (s.cp) { var t = X("Uitval ", "Trains supprimés ") + new Date(S.d).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }) + "\n" + list().map(function (x) { return cat(x.line) + " " + (x.nr || x.line.nr || "") + " | " + hm(x.t) + " " + st(x.from) + " - " + st(x.to) + " | " + what(x); }).join("\n");
        var say = function (m) { if (o.hint) o.hint(m); q(".uvn").textContent = m; }; (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { say(X("Lijst gekopieerd.", "Liste copiée.")); }).catch(function () { say(X("Kopiëren lukt niet in deze browser.", "Copie impossible dans ce navigateur.")); }); }
    });
    el.addEventListener("change", function (e) { var t = e.target; if (t.type === "date" && t.value) { S.d = Math.max(add(day(), -1), day(new Date(t.value + "T12:00").getTime())); other(); } else if (t.nodeName === "SELECT") { S.p = t.value; show(1); } });
    el.addEventListener("input", function (e) { if (e.target.type === "search") { S.q = e.target.value; rows(); } });
    setInterval(function () { if (el.offsetParent && !doc.hidden) load(); }, 6e4);
    return { S: S, show: show, keep: keep, calc: calc, load: load, rows: rows, today: day,
      plan: function (p, tx) { S.d = Math.max(day(), day(p.from)); S.p = String(p.id); S.pt = X("Door geplande werkzaamheden ", "En raison de travaux planifiés ") + tx; S.k = S.c = S.q = ""; S.old = 0; S.m = 200; } };
  }

  /* ---------- venster in HS-Diensten ---------- */
  var U = null, NP = null;
  function net() { if (NP) return NP; NP = new Promise(function (ok, bad) { if (N()) return ok(); var s = doc.createElement("script"); s.src = "hs-net.js?v=20270102a"; s.onload = ok; s.onerror = bad; doc.head.appendChild(s); }); NP.catch(function () { NP = null; }); return NP; }
  function shell() {
    var d = doc.createElement("dialog"); d.id = "utd"; d.className = "abx"; d.setAttribute("aria-labelledby", "uttt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + w.HS.logo(24) + '</div><div class="abhd"><h2 id="uttt">' + w.T("Uitval", "Trains supprimés") + "</h2><p>" + w.T("Welke treinen rijden niet of maar een deel van de rit?", "Quels trains sont supprimés, entièrement ou en partie ?") + '</p></div><button type="button" class="abclose" aria-label="Sluiten / Fermer">✕</button></header><div class="uvsc" style="overflow:auto;padding:6px 22px 26px"><div class="uvroot"></div></div>';
    doc.body.appendChild(d); d.querySelector(".abclose").onclick = function () { d.close(); };
    U = mount(d.querySelector(".uvroot"), {}); return d;
  }
  function open() {
    var d = doc.getElementById("utd") || shell(); if (!d.open) d.showModal(); U.S.d = 0; U.S.old = 0; U.S.k = U.S.c = U.S.p = U.S.q = ""; U.show();
    net().then(function () { return N().load(); }).then(function () { U.load(1); if (d.open) U.keep(); }).catch(function () { if (d.open && !(N() && N().get())) d.querySelector(".uvroot").innerHTML = "<p>⚠ <span>" + esc(X("Het HS-net kon niet worden geladen. Controleer je verbinding en probeer het opnieuw.", "Le réseau CFH n’a pas pu être chargé. Vérifie ta connexion et réessaie.")) + "</span></p>"; });
  }
  w.HSUitval = { mount: mount, open: open, badge: badge };
})(window);
