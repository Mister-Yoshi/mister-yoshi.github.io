/* HS-Diensten – Achtergronden (voor iedereen met een login).
   Achtergrond voor telefoon of pc in stijl A "Perron": groot HS-logo met de driekleurige streep, één tot drie treinen
   op de rails onderaan, en desgewenst de bedrijfsnaam. Treinen komen uit Treinontwerp (HSOntwerp._svg, kale trein zonder
   lucht en perron): de standaardkleurstelling per treinsoort, of een opgeslagen eigen ontwerp (?hsontwerp, GET voor iedereen).
   Alles wordt in de browser getekend (SVG → canvas → PNG), er wordt niets opgeslagen op de Worker.
   Laatste keuze per apparaat in localStorage hs_achtergrond. Nodig op de pagina: $, TX, esc, HS, TRAIN_API, HSOntwerp. */
(function () {
  "use strict";
  function de() { return !!(window.HS && HS.langCode && HS.langCode() === "de"); }
  function L3(nl, fr, d) { return de() ? d : TX(nl, fr); }
  function lc() { return de() ? "de" : TX("nl", "fr"); }
  var FMT = [
    { k: "tel", w: 1080, h: 2400, n: ["Telefoon", "Téléphone", "Telefon"] },
    { k: "iph", w: 1179, h: 2556, n: ["iPhone", "iPhone", "iPhone"] },
    { k: "mac", w: 2560, h: 1664, n: ["Mac 2560×1664", "Mac 2560×1664", "Mac 2560×1664"] },
    { k: "fhd", w: 1920, h: 1080, n: ["PC 1920×1080", "PC 1920×1080", "PC 1920×1080"] },
    { k: "qhd", w: 2560, h: 1440, n: ["PC 2560×1440", "PC 2560×1440", "PC 2560×1440"] },
    { k: "uhd", w: 3840, h: 2160, n: ["4K 3840×2160", "4K 3840×2160", "4K 3840×2160"] }];
  /* "Dit scherm": het echte aantal pixels van dit apparaat (bv. een MacBook met Retina: schermpunten × devicePixelRatio) */
  (function () { try { var r = window.devicePixelRatio || 1, w = Math.round(screen.width * r), h = Math.round(screen.height * r);
    if (w >= 320 && h >= 320 && w <= 8192 && h <= 8192 && !FMT.some(function (x) { return x.w === w && x.h === h; })) FMT.unshift({ k: "scr", w: w, h: h, n: ["Dit scherm " + w + "×" + h, "Cet écran " + w + "×" + h, "Dieser Bildschirm " + w + "×" + h] }); } catch (e) { /* geen schermgegevens */ } })();
  /* kleur: achtergrond (midden, rand), streepkleur rails, tekstkleur */
  var KLR = {
    nacht: { n: ["Nacht", "Nuit", "Nacht"], a: "#14234a", b: "#060b18", r: "#3a4766", t: "#93a3c2", w: "#5a6aa0" },
    rood: { n: ["HS-rood", "Rouge CFH", "HE-Rot"], a: "#e0342a", b: "#4a0906", r: "#7a1d18", t: "#ffd6d2", w: "#b0463f" },
    blauw: { n: ["HS-blauw", "Bleu CFH", "HE-Blau"], a: "#3566e8", b: "#0a1640", r: "#22356e", t: "#d6e1ff", w: "#5d7fd8" },
    licht: { n: ["Licht", "Clair", "Hell"], a: "#ffffff", b: "#d7dde9", r: "#9aa3b8", t: "#5c6780", w: "#a9b1c4" } };
  var NAAM = { nl: "HOGGYNESISCHE SPOORWEGEN", fr: "CHEMIN DE FER HOGGYNESIÉNS", de: "HOGGYNESISCHE EISENBAHNEN" };
  var MAXT = 3;
  var S = { f: "tel", k: "nacht", tx: null, tr: ["nimbus"], list: [] };
  try { var o = JSON.parse(localStorage.getItem("hs_achtergrond") || "null"); if (o && typeof o === "object") {
    if (FMT.some(function (x) { return x.k === o.f; })) S.f = o.f; if (KLR[o.k]) S.k = o.k; if (o.tx === "" || NAAM[o.tx]) S.tx = o.tx;
    if (Array.isArray(o.tr) && o.tr.length) S.tr = o.tr.filter(function (x) { return typeof x === "string"; }).slice(0, MAXT); } } catch (e) { /* geen opslag */ }
  function keep() { try { localStorage.setItem("hs_achtergrond", JSON.stringify({ f: S.f, k: S.k, tx: S.tx, tr: S.tr })); } catch (e) { /* vol of privé */ } }
  function fmt() { return FMT.filter(function (x) { return x.k === S.f; })[0] || FMT[0]; }
  function txt() { return S.tx == null ? lc() : S.tx; }
  function toast(t, bad) { var e = $("agts"); if (!e) return; e.textContent = t; e.style.color = bad ? "#ff8a80" : "#1fd38a"; clearTimeout(toast.t); toast.t = setTimeout(function () { e.textContent = ""; }, 2600); }

  /* trein-sleutel: "t:<soort>" of "d:<ontwerp-id>"; oude/kale sleutels gelden als soort */
  function design(key) {
    var O = window.HSOntwerp; if (!O) return null; var ty = key.replace(/^t:/, "");
    if (/^d:/.test(key)) { var d = S.list.filter(function (x) { return x.id === key.slice(2); })[0]; return d ? { d: d, ty: d.ty } : null; }
    if (O.ORDER.indexOf(ty) < 0) return null; var s = O._std(); s.ty = ty; return { d: s, ty: ty };
  }
  function trName(key) { var O = window.HSOntwerp; if (/^d:/.test(key)) { var d = S.list.filter(function (x) { return x.id === key.slice(2); })[0]; return d ? d.nm : "?"; } return (O && O.TYN[key.replace(/^t:/, "")]) || key; }
  var LOGO = '<path d="M10 2h12L14 28H2z" fill="#ff4136"/><path d="M24 2h12l-8 26H16z" fill="#4d7cff"/><path d="M38 2h8l-8 26h-8z" fill="#a5a8ab"/>';
  function n(v) { return Math.round(v * 10) / 10; }

  /* de achtergrond als SVG-tekst (W×H), zonder de bedrijfsnaam (die tekent het canvas met de letter van de pagina) */
  function build(W, H) {
    var K = KLR[S.k], P = H > W, h = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '">' +
      '<defs><radialGradient id="agbg" cx="50%" cy="' + (P ? 30 : 28) + '%" r="' + (P ? 85 : 75) + '%"><stop offset="0" stop-color="' + K.a + '"/><stop offset="1" stop-color="' + K.b + '"/></radialGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#agbg)"/>';
    /* logo met de driekleurige streep: bij de telefoon onder de klok (boven ~22% vrij) */
    var lw = P ? W * 0.5 : Math.min(W * 0.2, H * 0.34), lh = lw * 30 / 48, lcY = P ? H * 0.33 : H * 0.25, lx = (W - lw) / 2, ly = lcY - lh / 2;
    h += '<svg x="' + n(lx) + '" y="' + n(ly) + '" width="' + n(lw) + '" height="' + n(lh) + '" viewBox="0 0 48 30">' + LOGO + "</svg>";
    var sw = lw * 1.02, sh = Math.max(3, W * (P ? 0.006 : 0.0035)), sy = ly + lh + lh * 0.22, sx = (W - sw) / 2;
    ["#ff4136", "#4d7cff", "#a5a8ab"].forEach(function (c, i) { h += '<rect x="' + n(sx + i * sw / 3) + '" y="' + n(sy) + '" width="' + n(sw / 3 + 0.5) + '" height="' + n(sh) + '" fill="' + c + '"/>'; });
    /* treinen: de eerste gekozen trein staat vooraan (onderste spoor), de rest erachter */
    var T = S.tr.map(design).filter(Boolean), nT = T.length;
    if (nT) {
      var base = P ? H * 0.865 : H * 0.9, top = sy + sh + (P ? H * 0.06 : H * 0.07);
      /* in viewBox-eenheden: van het sleepstuk (y 70) tot de rail (y 304) is 234, sporen 250 uit elkaar */
      var s = Math.min((P ? W * 1.45 : W * 0.95) * (nT === 1 ? 1 : nT === 2 ? 0.82 : 0.7) / 1200, (base - top) / (234 + (nT - 1) * 250));
      var gap = 250 * s, nose = P ? W * 0.93 : W * 0.8;
      for (var j = nT - 1; j >= 0; j--) {
        var rail = base - j * gap, by = rail - (304 - 20) * s, bx = nose - j * W * (P ? 0.05 : 0.04) - 1080 * s, t = T[j], pan = !!window.HSOntwerp._shape(t.ty).pan;
        if (pan) h += '<rect y="' + n(rail - (304 - 72) * s) + '" width="' + W + '" height="' + n(Math.max(1, 2 * s)) + '" fill="' + K.w + '" opacity=".55"/><rect y="' + n(rail - (304 - 86) * s) + '" width="' + W + '" height="' + n(Math.max(1, 1.5 * s)) + '" fill="' + K.w + '" opacity=".75"/>';
        h += '<rect y="' + n(rail) + '" width="' + W + '" height="' + n(6 * s) + '" fill="' + K.r + '"/><rect y="' + n(rail + 14 * s) + '" width="' + W + '" height="' + n(4 * s) + '" fill="' + K.r + '" opacity=".7"/>';
        var v = window.HSOntwerp._svg(t.d, t.ty, true, "ag" + j, true);
        /* lange trein (kaal: tot x -2410), zodat hij altijd links het beeld uit rijdt */
        bx -= 2410 * s; if (bx > 0) bx = 0;
        h += v.replace(/^<svg [^>]*>/, '<svg x="' + n(bx) + '" y="' + n(by) + '" width="' + n(3610 * s) + '" height="' + n(340 * s) + '" viewBox="-2410 20 3610 340" overflow="visible">');
      }
    }
    return h + "</svg>";
  }
  /* tekenen op een canvas van W×H; de bedrijfsnaam met IBM Plex Mono (van de pagina) */
  function render(W, H) {
    var fp = window.HSOntwerp && HSOntwerp._font ? HSOntwerp._font().catch(function () {}) : Promise.resolve();
    return Promise.all([fp, document.fonts && document.fonts.load ? document.fonts.load('600 20px "IBM Plex Mono"').catch(function () {}) : null]).then(function () {
      return new Promise(function (res, rej) {
        var im = new Image(), u = URL.createObjectURL(new Blob([build(W, H)], { type: "image/svg+xml" }));
        im.onload = function () { var c = document.createElement("canvas"); c.width = W; c.height = H; var x = c.getContext("2d"); x.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(u);
          var tx = txt(); if (tx) { var P = H > W, fs = P ? W * 0.026 : H * 0.024; x.font = "600 " + fs + 'px "IBM Plex Mono", ui-monospace, monospace'; x.fillStyle = KLR[S.k].t; x.textAlign = "center"; x.textBaseline = "middle";
            var t = NAAM[tx]; if ("letterSpacing" in x) { x.letterSpacing = (fs * 0.22) + "px"; } else t = t.split("").join("\u200a");
            var mw = W * 0.86; while (x.measureText(t).width > mw && fs > 6) { fs *= 0.94; x.font = "600 " + fs + 'px "IBM Plex Mono", ui-monospace, monospace'; if ("letterSpacing" in x) x.letterSpacing = (fs * 0.22) + "px"; }
            x.fillText(t, W / 2, P ? H * 0.94 : H * 0.955); }
          res(c); };
        im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("svg")); };
        im.src = u;
      });
    });
  }
  function shell() {
    if ($("agd")) return;
    var st = document.createElement("style");
    st.textContent = "#agd .agbd{overflow:auto;min-height:0}#agd .agg{display:grid;grid-template-columns:360px minmax(0,1fr);min-height:100%}" +
      "#agd .agl{padding:14px 18px;display:flex;flex-direction:column;gap:6px;border-right:1px solid var(--ln)}#agd h4{margin:10px 0 4px;font-size:12px;color:var(--dm);font-weight:700;text-transform:uppercase;letter-spacing:.06em}" +
      "#agd .agch{display:flex;flex-wrap:wrap;gap:6px}#agd .agch button{border-radius:999px;padding:7px 12px;font-size:13.5px;font-weight:600}#agd .agch button[aria-pressed=true]{background:#1f4e8c;border-color:#4d7cff;color:#fff}" +
      "#agd .agch.tr button[aria-pressed=true]{background:#ffc917;border-color:#ffc917;color:#060b18}#agd .agch button b{font:600 11px 'IBM Plex Mono',monospace;margin-left:6px;opacity:.75}" +
      "#agd .agm{padding:18px;display:flex;flex-direction:column;align-items:center;gap:12px;background:radial-gradient(120% 90% at 50% 0%,#132550,transparent 70%);min-width:0}" +
      "#agd .agpv{max-width:100%;border-radius:14px;box-shadow:0 18px 40px rgba(0,0,0,.45);background:#060b18;display:block}#agd .agpv.p{height:min(62vh,560px);width:auto;border-radius:26px;border:6px solid #26324f}#agd .agpv.l{width:min(100%,720px);height:auto;border:5px solid #26324f}" +
      "#agd .agsz{font:600 12px 'IBM Plex Mono',monospace;color:var(--dm)}#agd .aggo{background:#ff4136!important;border-color:#ff4136!important;color:#fff!important;font-weight:800;padding:13px 22px;font-size:15px;border-radius:13px}" +
      "#agd .agts{min-height:18px;font-size:13px;font-weight:600}#agd .agnote{font-size:12.5px;color:var(--dm);line-height:1.45;margin-top:6px}" +
      "@media(max-width:900px){#agd .agg{grid-template-columns:1fr}#agd .agl{border-right:0;border-top:1px solid var(--ln);order:2}#agd .agpv.p{height:min(56vh,480px)}}";
    document.head.appendChild(st);
    var d = document.createElement("dialog"); d.id = "agd"; d.className = "abx"; d.setAttribute("aria-labelledby", "agdt");
    d.innerHTML = '<header class="abh"><div class="sblg">' + HS.logo(24) + '</div><div class="abhd"><h2 id="agdt">' + esc(L3("Achtergronden", "Fonds d’écran", "Hintergründe")) + '</h2><p>' +
      esc(L3("Voor je telefoon of pc, met het logo en jouw treinen", "Pour ton téléphone ou ton PC, avec le logo et tes trains", "Für dein Handy oder deinen PC, mit dem Logo und deinen Zügen")) + '</p></div>' +
      '<button type="button" class="abclose" id="agdx" aria-label="Sluiten / Fermer">✕</button></header><div class="agbd"><div class="agg">' +
      '<div class="agl"><h4>' + esc(L3("Formaat", "Format", "Format")) + '</h4><div class="agch" id="agf"></div>' +
      '<h4>' + esc(L3("Treinen (1 tot 3, eerste vooraan)", "Trains (1 à 3, le premier devant)", "Züge (1 bis 3, der erste vorne)")) + '</h4><div class="agch tr" id="agt"></div><div class="agch tr" id="agdz"></div>' +
      '<h4>' + esc(L3("Kleur", "Couleur", "Farbe")) + '</h4><div class="agch" id="agk"></div>' +
      '<h4>' + esc(L3("Tekst onderaan", "Texte en bas", "Text unten")) + '</h4><div class="agch" id="agx"></div>' +
      '<p class="agnote">' + esc(L3("Bij de telefoon blijft het bovenste deel vrij voor de klok. Eigen ontwerpen uit Treinontwerp staan er ook bij.", "Sur le téléphone, le haut reste libre pour l’horloge. Les designs de Design des trains sont aussi proposés.", "Beim Handy bleibt oben Platz für die Uhr. Eigene Designs aus dem Zugdesign stehen auch zur Wahl.")) + '</p></div>' +
      '<div class="agm"><canvas id="agpv" class="agpv"></canvas><span class="agsz" id="agsz"></span><button type="button" class="aggo" id="agdl">' + esc(L3("Opslaan als PNG", "Enregistrer en PNG", "Als PNG speichern")) + '</button><div class="agts" id="agts" role="status"></div></div>' +
      "</div></div>";
    document.body.appendChild(d);
    $("agdx").onclick = function () { d.close(); };
    $("agdl").onclick = save;
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || !d.contains(b)) return; var x = b.dataset;
      if (x.f) { S.f = x.f; } else if (x.k) { S.k = x.k; } else if (x.tx != null) { S.tx = x.tx; }
      else if (x.tr) { var i = S.tr.indexOf(x.tr); if (i >= 0) { if (S.tr.length > 1) S.tr.splice(i, 1); } else { if (S.tr.length >= MAXT) S.tr.shift(); S.tr.push(x.tr); } }
      else return;
      keep(); draw();
    });
  }
  function chips() {
    var O = window.HSOntwerp, ln = de() ? 2 : TX(0, 1);
    $("agf").innerHTML = FMT.map(function (x) { return '<button type="button" data-f="' + x.k + '" aria-pressed="' + (S.f === x.k) + '">' + esc(x.n[ln]) + "</button>"; }).join("");
    function trb(key, nm) { var i = S.tr.indexOf(key); return '<button type="button" data-tr="' + esc(key) + '" aria-pressed="' + (i >= 0) + '">' + esc(nm) + (i >= 0 && S.tr.length > 1 ? "<b>" + (i + 1) + "</b>" : "") + "</button>"; }
    $("agt").innerHTML = (O ? O.ORDER : []).map(function (ty) { return trb(ty, O.TYN[ty] || ty); }).join("");
    $("agdz").innerHTML = S.list.map(function (x) { return trb("d:" + x.id, "✏️ " + (x.nm || "?")); }).join("");
    $("agk").innerHTML = Object.keys(KLR).map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="' + (S.k === k) + '">' + esc(KLR[k].n[ln]) + "</button>"; }).join("");
    var cur = txt();
    $("agx").innerHTML = [["", L3("Geen", "Aucun", "Keiner")], ["nl", "HS"], ["fr", "CFH"], ["de", "HE"]].map(function (x) { return '<button type="button" data-tx="' + x[0] + '" aria-pressed="' + (cur === x[0]) + '">' + esc(x[1]) + "</button>"; }).join("");
  }
  var seq = 0;
  function draw() {
    chips(); var F = fmt(), P = F.h > F.w, c = $("agpv"); c.className = "agpv " + (P ? "p" : "l");
    $("agsz").textContent = F.w + " × " + F.h + " px";
    var sc = (P ? 1120 : 1440) / Math.max(F.w, F.h), my = ++seq;
    render(Math.round(F.w * sc), Math.round(F.h * sc)).then(function (cv) { if (my !== seq) return; c.width = cv.width; c.height = cv.height; c.getContext("2d").drawImage(cv, 0, 0); },
      function () { toast(L3("Tekenen lukt niet", "Échec du dessin", "Zeichnen fehlgeschlagen"), 1); });
  }
  function save() {
    var F = fmt(), b = $("agdl"); b.disabled = true;
    render(F.w, F.h).then(function (cv) { return new Promise(function (res) { cv.toBlob(res, "image/png"); }); }).then(function (bl) {
      b.disabled = false; if (!bl) throw new Error("png");
      var a = document.createElement("a"), u = URL.createObjectURL(bl); a.href = u; a.download = "hs-achtergrond-" + F.k + "-" + F.w + "x" + F.h + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      toast(L3("PNG gedownload", "PNG téléchargé", "PNG heruntergeladen"));
    }).catch(function () { b.disabled = false; toast(L3("Opslaan lukt niet", "Échec de l’enregistrement", "Speichern fehlgeschlagen"), 1); });
  }
  function load() {
    if (typeof TRAIN_API === "undefined") return;
    fetch(TRAIN_API + "?hsontwerp=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok) return; S.list = (j.list || []).filter(function (x) { return x && x.id && Array.isArray(x.L); });
      S.tr = S.tr.filter(function (k) { return !/^d:/.test(k) || S.list.some(function (x) { return "d:" + x.id === k; }); }); if (!S.tr.length) S.tr = ["nimbus"]; draw();
    }, function () { /* zonder verbinding alleen de standaardtreinen */ });
  }
  function open() { shell(); var d = $("agd"); if (!d.open) d.showModal(); draw(); load(); }
  window.HSAchtergrond = { open: open, _build: build, _render: render, _state: function () { return S; } };
})();
