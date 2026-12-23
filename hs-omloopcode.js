/* HS-Diensten – Omloopcode (alleen beheerder). Was hs_omloop_generator_v5.html.
   Maakt een VERZONNEN omloopcode (HS-RO-12345 / HS-SO-12345) met een plaatje voor sociale media.
   Dit hoort NIET bij HS-net: de code zegt niets over echte treinstellen of ritten (die staan in HS Net, tab Materieel).
   Geschiedenis (laatste 8) alleen op dit apparaat (localStorage hs_ocode). Geen Worker, geen opslag elders.
   Nodig op de pagina: $, T, TX, esc, PERM, HS.logo. */
(function () {
  "use strict";
  var MODE = "RO", LEN = 5, PLAT = "IG", DARK = true, CODE = "", AT = null, HIST = [];
  var PL = { none: ["Geen platform", "Aucune plateforme", "#888780", 1080, 1080, "1:1"], IG: ["Instagram", "Instagram", "#E1306C", 1080, 1080, "1:1"], TT: ["TikTok", "TikTok", "#69C9D0", 1080, 1920, "9:16"],
    TU: ["Tumblr", "Tumblr", "#35465C", 1080, 1080, "1:1"], RD: ["Reddit", "Reddit", "#FF4500", 1080, 810, "4:3"] };
  function adm() { return !!(window.PERM && PERM.adm); }
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function loc() { return de() ? "de-DE" : TX("nl-NL", "fr-BE"); }
  function pn(k) { return TX(PL[k][0], PL[k][1]); }
  function lsGet() { try { var h = JSON.parse(localStorage.getItem("hs_ocode") || "[]"); return Array.isArray(h) ? h.slice(0, 8) : []; } catch (e) { return []; } }
  function lsPut() { try { localStorage.setItem("hs_ocode", JSON.stringify(HIST)); } catch (e) {} }
  function toast(t) { var e = $("octs"); if (!e) return; e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2200); }

  /* ---------- plaatje ---------- */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function logo(c, x, y, h) { var s = h / 30, P = [["#ff4136", [[10, 2], [22, 2], [14, 28], [2, 28]]], ["#4d7cff", [[24, 2], [36, 2], [28, 28], [16, 28]]], ["#a5a8ab", [[38, 2], [46, 2], [38, 28], [30, 28]]]];
    P.forEach(function (p) { c.beginPath(); p[1].forEach(function (q, i) { c[i ? "lineTo" : "moveTo"](x + q[0] * s, y + q[1] * s); }); c.closePath(); c.fillStyle = p[0]; c.fill(); }); }
  function draw(cv, k) {
    var P = PL[k], W = P[3], H = P[4], RO = MODE === "RO", TT = H === 1920, RD = H === 810, c = cv.getContext("2d"), MF = "'IBM Plex Mono', ui-monospace, monospace";
    cv.width = W; cv.height = H;
    var bg = DARK ? "#080C14" : "#F0F2F7", bg2 = DARK ? "#0E1420" : "#FFFFFF", b2 = DARK ? "#263346" : "#B0BAD0", yel = "#FFC917", red = DARK ? "#E74C3C" : "#C0392B",
      st = DARK ? "#8A95AD" : "#6B7897", st2 = DARK ? "#C4C8D4" : "#3A4560", cc = RO ? (DARK ? yel : "#0D1526") : red;
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = DARK ? "rgba(30,42,64,0.7)" : "rgba(200,210,225,0.5)"; c.lineWidth = 1; var g = TT ? 60 : 54, i;
    for (i = 0; i <= W; i += g) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
    for (i = 0; i <= H; i += g) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
    var v = c.createRadialGradient(W / 2, H / 2, H * .2, W / 2, H / 2, H * .8); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, DARK ? "rgba(8,12,20,0.6)" : "rgba(220,225,235,0.4)"); c.fillStyle = v; c.fillRect(0, 0, W, H);
    var M = TT ? 64 : RD ? 50 : 56, f = TT ? 1.15 : RD ? .88 : 1, iX = M + 36, LW = W - M * 2 - 56;
    c.save(); c.shadowColor = DARK ? "rgba(0,0,0,0.6)" : "rgba(100,120,160,0.25)"; c.shadowBlur = 60; c.shadowOffsetY = 10; rr(c, M, M, W - M * 2, H - M * 2, 36); c.fillStyle = bg2; c.fill(); c.restore();
    rr(c, M, M, W - M * 2, H - M * 2, 36); c.strokeStyle = RO ? b2 : "rgba(192,57,43,0.5)"; c.lineWidth = 2; c.stroke();
    rr(c, M, M + 36, 6, H - M * 2 - 72, 3); c.fillStyle = RO ? yel : red; c.fill();
    var top = M + (TT ? 90 : RD ? 64 : 76), fs = function (w, s) { return w + " " + Math.round(s * f) + "px " + MF; };
    c.textAlign = "left"; c.fillStyle = st; c.font = fs(500, 22); c.fillText(L3("HOGGYNESISCHE SPOORWEGEN", "CHEMIN DE FER HOGGYNESIÉNS", "HOGGYNESISCHE EISENBAHNEN"), iX, top);
    c.fillStyle = P[2]; c.font = fs(600, 18); c.fillText(pn(k).toUpperCase(), iX, top + Math.round(34 * f));
    c.fillStyle = b2; c.fillRect(iX, top + Math.round(50 * f), LW, 2);
    var lh = Math.round((RO ? 40 : 44) * f); logo(c, W - M - lh * 1.6 - 20, M + 24, lh);
    var mid = TT ? H * .42 : RD ? H * .46 : H * .44;
    if (!RO) { var ah = Math.round(58 * f), ay = mid - Math.round(200 * f); rr(c, iX, ay, LW, ah, 10); c.fillStyle = DARK ? "rgba(192,57,43,0.18)" : "rgba(192,57,43,0.09)"; c.fill(); c.strokeStyle = "rgba(231,76,60,0.5)"; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = red; c.font = fs(700, 24); c.fillText("⚠  " + L3("STORINGSOMLOOP", "ROULEMENT PERTURBÉ", "STÖRUNGSUMLAUF"), iX + 18, ay + Math.round(38 * f)); }
    else { c.textAlign = "center"; c.fillStyle = st; c.font = fs(500, 22); c.fillText(L3("REGULIERE OMLOOP", "ROULEMENT RÉGULIER", "REGULÄRER UMLAUF"), W / 2, mid - Math.round(160 * f)); }
    c.textAlign = "center"; c.fillStyle = cc; c.font = fs(700, TT ? 90 : RD ? 72 : 82);
    c.save(); c.shadowColor = DARK ? (RO ? "rgba(255,201,23,0.25)" : "rgba(231,76,60,0.25)") : "rgba(0,0,0,0)"; c.shadowBlur = 30; c.fillText(CODE || ("HS-" + MODE + "-——"), W / 2, mid); c.restore();
    c.fillStyle = b2; c.fillRect(iX, mid + Math.round(36 * f), LW, 2);
    c.fillStyle = st2; c.font = fs(500, 22); c.fillText(AT ? new Date(AT).toLocaleDateString(loc(), { day: "2-digit", month: "2-digit", year: "numeric" }) : "—", W / 2, mid + Math.round(78 * f));
    var fy = H - M - Math.round(86 * f); c.fillStyle = b2; c.fillRect(iX, fy - Math.round(24 * f), LW, 2);
    c.textAlign = "left"; c.fillStyle = P[2]; c.font = fs(600, 22); c.fillText(pn(k), iX, fy + Math.round(10 * f));
    c.textAlign = "right"; c.fillStyle = st; c.font = fs(500, 18); c.fillText(P[5] + " — " + W + "×" + H, W - M - 14, fy + Math.round(10 * f));
    c.textAlign = "center"; c.fillStyle = yel; c.font = fs(500, 22); c.fillText(L3("Hoggynesische Spoorwegen", "Chemin de Fer Hoggynesiéns", "Hoggynesische Eisenbahnen"), W / 2, fy + Math.round(50 * f));
  }
  function preview() { var cv = $("occv"); if (!cv) return; draw(cv, PLAT); var w = Math.min(300, (innerWidth || 360) - 64); cv.style.width = w + "px"; cv.style.height = Math.round(w * PL[PLAT][4] / PL[PLAT][3]) + "px"; }
  function fname(k) { return (CODE || "HS-omloopcode").replace(/[^A-Za-z0-9-]/g, "_") + "_" + k + ".png"; }
  function save(k) { var cv = document.createElement("canvas"); draw(cv, k); var a = document.createElement("a"); a.download = fname(k); a.href = cv.toDataURL("image/png"); document.body.appendChild(a); a.click(); a.remove(); }

  /* ---------- acties ---------- */
  function gen() {
    var mn = Math.pow(10, LEN - 1), mx = Math.pow(10, LEN) - 1;
    CODE = "HS-" + MODE + "-" + (Math.floor(Math.random() * (mx - mn + 1)) + mn); AT = Date.now();
    HIST.unshift({ c: CODE, m: MODE, t: AT }); HIST = HIST.slice(0, 8); lsPut(); win();
  }
  function cpTxt(t) { if (!t) return; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(TX("Code gekopieerd", "Code copié")); }, function () { toast(TX("Kopiëren lukt hier niet", "Copie impossible ici")); }); }
  function cpImg() { var cv = document.createElement("canvas"); draw(cv, PLAT);
    cv.toBlob(function (b) { try { navigator.clipboard.write([new ClipboardItem({ "image/png": b })]).then(function () { toast(TX("Plaatje gekopieerd", "Image copiée")); }, function () { toast(TX("Kopiëren lukt hier niet: gebruik Download", "Copie impossible : utilise Télécharger")); }); } catch (e) { toast(TX("Kopiëren lukt hier niet: gebruik Download", "Copie impossible : utilise Télécharger")); } }, "image/png"); }
  function all() { if (!CODE) { toast(TX("Maak eerst een code", "Génère d’abord un code")); return; } Object.keys(PL).forEach(function (k, i) { setTimeout(function () { save(k); }, i * 300); }); setTimeout(function () { toast(TX("Alle formaten opgeslagen", "Tous les formats enregistrés")); }, Object.keys(PL).length * 300 + 100); }

  /* ---------- venster ---------- */
  function shell() {
    if ($("ocd")) return;
    var st = document.createElement("style");
    st.textContent = "#ocd{width:min(980px,96vw)!important}#ocd .ocbd{overflow:auto;min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr)}" +
      "#ocd .nh{display:inline-flex;align-items:center;gap:5px;font:800 11.5px Outfit,sans-serif;letter-spacing:.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px;background:rgba(185,128,255,.14);border:1px solid rgba(185,128,255,.5);color:#d9c2ff;white-space:nowrap;flex:none}" +
      "#ocd .ocban{display:flex;gap:10px;align-items:flex-start;padding:11px 20px;background:rgba(185,128,255,.08);border-bottom:1px solid rgba(185,128,255,.25);font-size:13.5px;line-height:1.45}#ocd .ocban b{color:#e3d2ff}" +
      "#ocd .ocg{display:grid;grid-template-columns:minmax(0,1fr) 340px}#ocd .ocl{padding:18px 20px;border-right:1px solid var(--ln);display:flex;flex-direction:column;gap:16px;min-width:0}#ocd .ocr{padding:18px;display:flex;flex-direction:column;gap:12px;align-items:center}" +
      "#ocd h4{margin:0 0 7px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--dm)}#ocd .seg{display:flex;gap:6px;flex-wrap:wrap;justify-content:inherit}" +
      "#ocd .seg button{padding:8px 13px;font-size:14px;font-weight:600}#ocd .seg button[aria-pressed=true]{background:rgba(77,124,255,.16);border-color:rgba(77,124,255,.6)}#ocd .seg button.so[aria-pressed=true]{background:rgba(255,65,54,.16);border-color:rgba(255,65,54,.6)}" +
      "#ocd .occ{background:#071022;border:1px solid var(--ln);border-radius:16px;padding:22px 14px;text-align:center}#ocd .occ b{display:block;font:700 clamp(26px,6vw,40px) 'IBM Plex Mono',monospace;letter-spacing:.03em;overflow-wrap:anywhere}#ocd .occ b.so{color:#ff8a82}#ocd .occ b.ro{color:#ffc917}#ocd .occ small{color:var(--dm);display:block;margin-top:6px}" +
      "#ocd .ocb{display:flex;gap:8px;flex-wrap:wrap}#ocd .ocgo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800;min-height:46px;padding:0 22px}" +
      "#ocd .och{display:grid;gap:4px}#ocd .och button{display:flex;justify-content:space-between;gap:10px;text-align:left;background:rgba(255,255,255,.03);border-color:transparent;font-size:14px}#ocd .och .m{font-family:'IBM Plex Mono',monospace;font-weight:600}#ocd .och .m.so{color:#ff8a82}#ocd .och small{color:var(--dm)}" +
      "#ocd canvas{border-radius:12px;border:1px solid var(--ln);max-width:100%;background:#080c14}#ocd .ocpl button{font-size:12.5px;padding:6px 11px;border-radius:999px}#ocd .octs{min-height:18px;color:#1fd38a;font-size:13px;font-weight:600}" +
      "@media(max-width:560px){#ocd .abh .nh{display:none}}@media(max-width:760px){#ocd .ocg{grid-template-columns:1fr}#ocd .ocl{border-right:0;border-bottom:1px solid var(--ln)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "ocd"; d.className = "abx"; d.setAttribute("aria-labelledby", "ocdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="ocdt">' + T("Omloopcode", "Code de roulement") + '</h2><p>' + T("Code en plaatje voor sociale media", "Code et image pour les réseaux sociaux") + '</p></div>' +
      '<span class="nh">✦ ' + T("Niet van HS-net", "Hors réseau CFH") + '</span><button type="button" class="abclose" id="ocdx" aria-label="Sluiten / Fermer">✕</button></header>' +
      '<div class="ocbd"><div class="ocban" role="note"><span aria-hidden="true">ℹ️</span><span><b>' + T("Verzonnen code, alleen voor de lol.", "Code inventé, juste pour le plaisir.") + '</b> ' +
      T("Deze codes komen niet uit HS-net en zeggen niets over echte treinstellen of ritten. De echte omlopen staan in HS Net (tab Materieel).", "Ces codes ne viennent pas du réseau CFH et ne disent rien des vraies rames ni des trajets. Les vrais roulements sont dans Réseau CFH (onglet Matériel).") + '</span></div>' +
      '<div class="ocg"><div class="ocl" id="ocl"></div><div class="ocr" id="ocr"></div></div></div>';
    document.body.appendChild(d);
    $("ocdx").onclick = function () { d.close(); };
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.m) { MODE = x.m; if (CODE) gen(); else win(); }
      else if (x.n) { LEN = +x.n; if (CODE) gen(); else win(); }
      else if (x.p) { PLAT = x.p; win(); }
      else if (x.th) { DARK = x.th === "d"; win(); }
      else if (x.oc === "gen") gen();
      else if (x.oc === "cp") cpTxt(CODE);
      else if (x.oc === "dl") { if (CODE) save(PLAT); else toast(TX("Maak eerst een code", "Génère d’abord un code")); }
      else if (x.oc === "ci") { if (CODE) cpImg(); else toast(TX("Maak eerst een code", "Génère d’abord un code")); }
      else if (x.oc === "all") all();
      else if (x.oc === "clr") { HIST = []; lsPut(); win(); }
      else if (x.h != null) { var h = HIST[+x.h]; if (h) { CODE = h.c; MODE = h.m; AT = h.t; LEN = String(h.c).split("-").pop().length; win(); } }
    });
  }
  function seg(list, cur, key, cls) { return '<div class="seg ' + (cls || "") + '">' + list.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (String(o[0]) === String(cur)) + '"' + (o[2] ? ' class="' + o[2] + '"' : '') + '>' + o[1] + '</button>'; }).join("") + '</div>'; }
  function when(t) { return new Date(t).toLocaleString(loc(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); }
  function win() {
    var A = $("ocl"), B = $("ocr"); if (!A) return;
    A.innerHTML = '<div><h4>' + T("Soort", "Type") + '</h4>' + seg([["RO", "🚆 " + T("Reguliere omloop", "Roulement régulier")], ["SO", "⚠️ " + T("Storingsomloop", "Roulement perturbé"), "so"]], MODE, "m") + '</div>' +
      '<div><h4>' + T("Cijfers", "Chiffres") + '</h4>' + seg([[4, "4"], [5, "5"], [6, "6"], [8, "8"]], LEN, "n") + '</div>' +
      '<div class="occ" aria-live="polite"><b class="' + (MODE === "SO" ? "so" : "ro") + '">' + esc(CODE || "HS-" + MODE + "-——") + '</b><small>' + esc(AT ? new Date(AT).toLocaleString(loc(), { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : TX("Nog geen code gemaakt", "Pas encore de code")) + '</small></div>' +
      '<div class="ocb"><button type="button" class="ocgo" data-oc="gen">' + T("Genereer", "Générer") + '</button><button type="button" data-oc="cp"' + (CODE ? "" : " disabled") + '>' + T("Kopieer code", "Copier le code") + '</button></div>' +
      '<div><h4>' + T("Recent (op dit apparaat)", "Récents (sur cet appareil)") + '</h4>' + (HIST.length ? '<div class="och">' + HIST.map(function (h, i) { return '<button type="button" data-h="' + i + '"><span class="m' + (h.m === "SO" ? " so" : "") + '">' + esc(h.c) + '</span><small>' + esc(when(h.t)) + '</small></button>'; }).join("") + '</div><div class="ocb" style="margin-top:8px"><button type="button" data-oc="clr">' + T("Wis geschiedenis", "Effacer l’historique") + '</button></div>' : '<p class="abnote">' + T("Nog geen codes.", "Pas encore de codes.") + '</p>') + '</div>';
    B.innerHTML = seg(Object.keys(PL).map(function (k) { return [k, esc(pn(k))]; }), PLAT, "p", "ocpl") + '<canvas id="occv" width="1080" height="1080" role="img" aria-label="' + esc(TX("Voorbeeld van het plaatje", "Aperçu de l’image")) + '"></canvas>' +
      seg([["d", T("Donker", "Sombre")], ["l", T("Licht", "Clair")]], DARK ? "d" : "l", "th") +
      '<div class="ocb" style="justify-content:center"><button type="button" data-oc="dl">' + T("Download PNG", "Télécharger PNG") + '</button><button type="button" data-oc="ci">' + T("Kopieer plaatje", "Copier l’image") + '</button><button type="button" data-oc="all">' + T("Alle formaten", "Tous les formats") + '</button></div><div class="octs" id="octs" role="status"></div>';
    preview();
    if (document.fonts && document.fonts.load) document.fonts.load("700 40px 'IBM Plex Mono'").then(preview, function () {});
  }
  function open() { if (!adm()) return; shell(); HIST = lsGet(); var d = $("ocd"); if (!d.open) d.showModal(); win(); }
  window.HSOmloopCode = { open: open, _draw: draw, _state: function () { return { MODE: MODE, LEN: LEN, CODE: CODE }; } };
})();
