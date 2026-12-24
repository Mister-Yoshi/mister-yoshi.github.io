/* HS Reisinformatie: vallende sneeuw op de borden (ingepland in HS Net, NET.sn). Alleen beeld: niets aan treinen of tijden.
   HSSneeuw.on({ q: 1|2|3, mode: "om" | "achter", root: element })
   - "om"     (grote borden, ontwerp C): over het bord, maar nooit over tekst: vlokken die op een woord vallen worden niet getekend.
   - "achter" (dotmatrix): achter de kast, het LED-scherm blijft vrij.
   HSSneeuw.off() haalt alles weg. Bij "minder beweging" staat de sneeuw stil. */
(function (w) {
  var CV = null, X = null, FL = [], RAF = 0, last = 0, OPT = null, RECTS = [], RT = 0, dpr = 1, W = 0, H = 0;
  var RM = w.matchMedia && w.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function mk(top) { var big = Math.random() < .28, s = big ? rnd(9, 18) : rnd(1.6, 3.6);
    return { x: rnd(0, W), y: top ? rnd(-H * .2, 0) : rnd(0, H), s: s, big: big, v: rnd(18, 42) * (big ? .8 : 1) * (OPT.q === 3 ? 2 : 1), ph: rnd(0, 6.3), sw: rnd(.4, 1.2), a: rnd(.55, 1), rot: rnd(0, 1) }; }
  function size() { if (!CV) return; dpr = Math.min(2, w.devicePixelRatio || 1); W = w.innerWidth; H = w.innerHeight; CV.width = Math.round(W * dpr); CV.height = Math.round(H * dpr); CV.style.width = W + "px"; CV.style.height = H + "px";
    var n = Math.round((OPT.q === 1 ? 70 : OPT.q === 3 ? 320 : 170) * Math.min(2, W * H / (1600 * 900))); while (FL.length < n) FL.push(mk(false)); FL.length = n; rects(); if (RM) frame(0); }
  /* waar tekst staat (of de LED-kast), met wat ruimte eromheen: daar komt geen vlok */
  function rects() { RECTS = []; if (!OPT || !OPT.root) return; var pad = OPT.mode === "achter" ? 4 : 7;
    if (OPT.mode === "achter") { Array.prototype.forEach.call(OPT.root.querySelectorAll(".dm-case"), function (e) { var r = e.getBoundingClientRect(); RECTS.push([r.left - pad, r.top - pad, r.right + pad, r.bottom + pad]); }); return; }
    var tw = document.createTreeWalker(OPT.root, NodeFilter.SHOW_TEXT, null), n, rg = document.createRange();
    while ((n = tw.nextNode())) { if (!n.nodeValue.trim()) continue; var p = n.parentElement; if (!p || p.closest("#tools,script,style")) continue; rg.selectNodeContents(n); Array.prototype.forEach.call(rg.getClientRects(), function (r) { if (r.width && r.height) RECTS.push([r.left - pad, r.top - pad, r.right + pad, r.bottom + pad]); }); }
    Array.prototype.forEach.call(OPT.root.querySelectorAll("img,svg,canvas,.lab,.sp,.trk"), function (e) { if (e === CV) return; var r = e.getBoundingClientRect(); if (r.width && r.height && r.width < W * .6) RECTS.push([r.left - pad, r.top - pad, r.right + pad, r.bottom + pad]); }); }
  function hit(x, y) { for (var i = 0; i < RECTS.length; i++) { var r = RECTS[i]; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return true; } return false; }
  function star(x, y, r, a) { X.strokeStyle = "rgba(255,255,255," + a + ")"; X.lineWidth = Math.max(1, r / 6); X.beginPath();
    for (var k = 0; k < 6; k++) { var t = k * Math.PI / 3, ex = x + r * Math.cos(t), ey = y + r * Math.sin(t); X.moveTo(x, y); X.lineTo(ex, ey); var mx = x + r * .55 * Math.cos(t), my = y + r * .55 * Math.sin(t);
      [-.7, .7].forEach(function (s) { X.moveTo(mx, my); X.lineTo(mx + r * .3 * Math.cos(t + s), my + r * .3 * Math.sin(t + s)); }); } X.stroke(); }
  function frame(ts) { RAF = 0; if (!CV) return; var dt = last ? Math.min(.1, (ts - last) / 1000) : 0; last = ts;
    X.setTransform(dpr, 0, 0, dpr, 0, 0); X.clearRect(0, 0, W, H); var wind = OPT.q === 3 ? 30 : 8;
    FL.forEach(function (f, i) { if (!RM) { f.y += f.v * dt; f.ph += dt * f.sw; f.x += (Math.sin(f.ph) * 14 + wind) * dt; if (f.y > H + 12 || f.x > W + 20) FL[i] = f = mk(true); if (f.x < -20) f.x = W + 10; }
      if (hit(f.x, f.y)) return;
      if (f.big) star(f.x, f.y, f.s, f.a * .9); else { X.fillStyle = "rgba(255,255,255," + f.a + ")"; X.beginPath(); X.arc(f.x, f.y, f.s, 0, 7); X.fill(); } });
    if (!RM) RAF = w.requestAnimationFrame(function (t) { /* ongeveer 30 beelden per seconde is genoeg */ if (t - last < 30) { RAF = w.requestAnimationFrame(frame); return; } frame(t); }); }
  function on(o) { var same = OPT && CV && OPT.q === o.q && OPT.mode === o.mode && OPT.root === o.root; OPT = o; if (same) return;
    if (!CV) { CV = document.createElement("canvas"); CV.className = "hs-sneeuw"; CV.setAttribute("aria-hidden", "true"); document.body.appendChild(CV); X = CV.getContext("2d"); w.addEventListener("resize", size); RT = setInterval(rects, 1500); }
    CV.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:" + (o.mode === "achter" ? "0" : "40");
    FL = []; size(); if (!RM && !RAF) { last = 0; RAF = w.requestAnimationFrame(frame); } }
  function off() { if (RAF) w.cancelAnimationFrame(RAF); RAF = 0; clearInterval(RT); RT = 0; if (CV) { w.removeEventListener("resize", size); CV.remove(); } CV = null; X = null; FL = []; OPT = null; }
  w.HSSneeuw = { on: on, off: off, active: function () { return !!CV; }, _rects: function () { return RECTS.length; } };
})(window);
