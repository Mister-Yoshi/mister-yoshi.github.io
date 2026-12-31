/* HS 3D-rit – de wereld rond de Nimbus TGV (ES-module, three.js uit lib/three, geen CDN).
   De rit zelf rekent de echte HS DMI uit (HS_DMI.html?hs3d=1 in een iframe): snelheid, positie, cabinesein, bewaking.
   Deze module tekent alleen wat er langs de lijn staat, op de plek die de DMI doorgeeft:
   - stations met het aantal sporen uit HS Net (st.sp), eilandperrons tussen 1|2, 3|4 … (voorstel), kopstation of doorgaand
   - wisselstraten: de trein vertrekt van het spoor uit de lijn (stops[].tr / tb) en komt via de wissels op het doorgaande spoor,
     en bij aankomst weer via de wissels op zijn spoor; over afbuigende wissels geldt de stationssnelheid (st.wv: 80, of 100), op een HSL 160
   - doorgaand dubbelspoor ertussen (links rijden: wij op y = 0, de andere richting op y = -4.5)
   - bovenleiding per spoorstuk uit HS Net (sp.e): 3 kV DC = zwaardere portalen en twee rijdraden, 25 kV AC = één rijdraad, "0" = geen draad
   - HTC-lichtseinen links van het spoor (hs-seinen3d.js), met het cijfer van het cabinesein in de onderste bak; ETCS-stopborden bij HCTS; snelheidsborden, bakens en kilometerpalen
   - de grens met het volgende spoorstuk als het systeem wisselt (sp.p): CAB- of HTC-bord met het oude systeem wit doorgestreept (ontwerp B),
     Eurobalise-groep BG 1 500 m ervoor (aankondiging) en BG 2 bij het bord (wissel)
   - een levend perronbord (hs_reisinformatie.html?m=pq) via CSS3D op het perron van de trein
   Assen: x = afstand langs de route in meters (0 = stopplaats vertrekstation), y = links, z = omhoog.
   mount(el, {route, a, b, T}) -> {set({pos, pan, doors, dep, cam}), state()};  a/b = {id, name, n (sporen), sp (spoor van de trein), kop} */
import * as THREE from "./lib/three/three.module.min.js";
import { CSS3DRenderer, CSS3DObject } from "./lib/three/CSS3DRenderer.js";
import { maakSein, maakEtcsBord, maakBord, bordPlan, BEELD } from "./hs-seinen3d.js?v=20261231a";
import { buildNimbus, setPan, setDoors } from "./hs-nimbus3d.js?v=20261231j";

/* cabinesein HTC, zoals in de DMI (CAB) */
export const CAB = [{ v: 40, c: "y", t: "" }, { v: 60, c: "y", t: "6" }, { v: 80, c: "y", t: "8" }, { v: 130, c: "y", t: "13" }, { v: 140, c: "g", t: "14" }, { v: 160, c: "g", t: "" }, { v: 200, c: "g", t: "20" }];
export const cabFor = (s) => { let k = 0; CAB.forEach((c, i) => { if (c.v <= s && c.v >= CAB[k].v) k = i; }); return CAB[k]; };
/* waar seinen staan: vertreksein, blokseinen om de ~1,6 km, inrijsein vóór het eindstation */
export function signalPlan(L) {
  const S = [{ x: 50, k: "dep" }], n = Math.max(0, Math.floor((L - 800) / 1600));
  for (let i = 1; i <= n; i++) S.push({ x: Math.round(50 + i * (L - 400) / (n + 1)), k: "blok" });
  if (L > 900) S.push({ x: Math.round(L - 320), k: "in" });
  return S.map((s) => Object.assign(s, { n: "A" + String(Math.round(s.x / 100)).padStart(3, "0") }));
}
/* emplacement: y van elk spoor (1..n), eilandperrons tussen 1|2, 3|4 …, het midden op het midden van het doorgaande dubbelspoor */
export const MAIN = [0, -4.5];
export function yard(n) { n = Math.max(1, n | 0); const y = [0]; for (let i = 1; i < n; i++) y.push(y[i - 1] - (i % 2 ? 12.6 : 4.6)); const c = (y[0] + y[n - 1]) / 2; return y.map((v) => v - c - 2.25); }
/* wisselstraat: lengte om van het doorgaande spoor naar een spoor op dy meter opzij te komen */
export const throatLen = (dy) => Math.min(600, Math.max(200, Math.abs(dy) * 9));
/* de plekken van beide wisselstraten op de route; ook nodig voor de snelheden die de pagina aan de DMI doorgeeft */
export function layout(L, a, b) {
  const ya = yard(a.n)[Math.min(a.n, Math.max(1, a.sp)) - 1], yb = yard(b.n)[Math.min(b.n, Math.max(1, b.sp)) - 1];
  const A = { x0: 40, y: ya, len: throatLen(ya) }, B = { y: yb, len: throatLen(yb) };
  A.x1 = A.x0 + A.len; B.x1 = L - 300; B.x0 = B.x1 - B.len;
  A.sw = Math.abs(ya) > 0.3; B.sw = Math.abs(yb) > 0.3; return { A, B };
}
const ss = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function mount(el, o) {
  const R = o.route, segs = R.segs, L = R.stops[R.stops.length - 1].pos, tx = o.T || ((nl) => nl), RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const A0 = Object.assign({ n: 2, sp: 1, kop: false }, o.a), B0 = Object.assign({ n: 2, sp: 1, kop: false }, o.b), LY = layout(L, A0, B0), TA = LY.A, TB = LY.B;
  const YA = yard(A0.n), YB = yard(B0.n);
  /* het spoor van de trein: y als functie van x */
  const latY = (x) => (x <= TA.x0 ? TA.y : x < TA.x1 ? TA.y * (1 - ss((x - TA.x0) / TA.len)) : x <= TB.x0 ? 0 : x < TB.x1 ? TB.y * ss((x - TB.x0) / TB.len) : TB.y);
  const segAt = (x) => segs.find((g) => x >= g.a && x < g.b) || (x < 0 ? segs[0] : (R.next && x >= L ? Object.assign({ a: L, b: L + 1e9 }, R.next) : segs[segs.length - 1]));
  el.classList.add("r3d");
  const css = new CSS3DRenderer(); css.domElement.className = "r3dcss"; el.appendChild(css.domElement);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!o.keep });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  r.domElement.className = "r3dgl"; r.domElement.setAttribute("role", "img"); r.domElement.setAttribute("aria-label", tx("Uitzicht uit de cabine van de Nimbus TGV", "Vue depuis la cabine du TGV Nimbus"));
  el.appendChild(r.domElement);
  const sc = new THREE.Scene(), FOG = 0x2b3d6b; sc.background = new THREE.Color(FOG); sc.fog = new THREE.Fog(FOG, 350, 1800);
  const cam = new THREE.PerspectiveCamera(58, 1, 0.2, 5000); cam.up.set(0, 0, 1);
  sc.add(new THREE.HemisphereLight(0xc8d6ff, 0x2a2a22, 1.5));
  const sun = new THREE.DirectionalLight(0xffd9b0, 2.0); sun.position.set(-300, 200, 160); sc.add(sun);
  const M = (c, x) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, x || {}));
  const mastM = M(0x8a9099, { metalness: 0.7, roughness: 0.4 }), wireM = new THREE.MeshBasicMaterial({ color: 0x1b1d22 });
  const X0 = A0.kop ? -300 : -900, X1 = L + 900, ST0 = A0.kop ? -262 : X0, ST1 = B0.kop ? L + 40 : X1;

  /* lucht: verloop op een cilinder die met de camera meeschuift */
  const sky = (() => { const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#0e1a3c"); g.addColorStop(0.55, "#3a5394"); g.addColorStop(0.82, "#e39a6a"); g.addColorStop(1, "#f2c38a"); c.fillStyle = g; c.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2200, 2200, 2600, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false }));
    m.rotation.x = Math.PI / 2; m.position.z = 1100; sc.add(m); return m; })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 6000, 6000), M(0x4a5a3c)); ground.position.set((X0 + X1) / 2, 0, -0.5); sc.add(ground);

  /* ---- sporen: stukjes langs een lijn y(x), samen in drie InstancedMeshes (rails, dwarsliggers, ballast) ---- */
  const TR = { rail: [], sl: [], bal: [] }, mm = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  const put = (arr, x, y, z, yaw, sx) => { q.setFromAxisAngle(up, yaw); mm.compose(new THREE.Vector3(x, y, z), q, sx ? new THREE.Vector3(sx, 1, 1) : one); arr.push(mm.clone()); };
  const yawOf = (fy, x) => Math.atan2(fy(x + 0.5) - fy(x - 0.5), 1);
  function track(fy, xa, xb) { if (xb <= xa) return; const n = Math.max(1, Math.ceil((xb - xa) / 4)), d = (xb - xa) / n;
    for (let i = 0; i < n; i++) { const x = xa + (i + 0.5) * d, y = fy(x), yaw = yawOf(fy, x), c = Math.cos(yaw), s = Math.sin(yaw), len = d / Math.max(0.2, c);
      [-0.7175, 0.7175].forEach((o2) => put(TR.rail, x - s * o2, y + c * o2, 0.08, yaw, len / 4));
      if (i % 2 === 0) put(TR.bal, x + d / 2, fy(x + d / 2), -0.28, yaw, Math.min(2 * d, xb - x + d / 2) / 8 / Math.max(0.2, c)); }
    for (let x = xa; x < xb; x += 0.6) put(TR.sl, x, fy(x), -0.06, yawOf(fy, x)); }
  const yards = [];   /* [x0, x1, ymin, ymax]: waar het emplacement breder is dan het dubbelspoor (portalen, seinen) */
  track(latY, ST0, ST1);                         /* ons spoor, van het vertrekspoor tot voorbij het eindstation */
  track(() => MAIN[1], TA.x1, TB.x0);            /* de andere richting op het doorgaande dubbelspoor */
  /* emplacement: rechte perronsporen en per spoor een wissel naar het dichtstbijzijnde doorgaande spoor */
  function station(Y, sp, kop, x0, x1, side) {   /* side: -1 = vertrek (wisselstraat rechts van het perron), +1 = aankomst (links ervan) */
    Y.forEach((y, i) => { if (i + 1 === sp) return; const m = Math.abs(y - MAIN[0]) <= Math.abs(y - MAIN[1]) ? MAIN[0] : MAIN[1], tl = throatLen(y - m);
      if (side < 0) { track(() => y, kop ? -262 : X0, x1); track((x) => y + (m - y) * ss((x - x1) / tl), x1, x1 + tl); }
      else { track((x) => m + (y - m) * ss((x - (x0 - tl)) / tl), x0 - tl, x0); track(() => y, x0, kop ? L + 40 : X1); } });
    const ys = Y.concat(MAIN); yards.push([side < 0 ? (kop ? -270 : X0) : x0 - 620, side < 0 ? x1 + 620 : (kop ? L + 50 : X1), Math.min(...ys), Math.max(...ys)]); }
  station(YA, A0.sp, A0.kop, -250, 70, -1);
  station(YB, B0.sp, B0.kop, L - 280, L + 20, +1);
  { const rm = M(0x9aa0a8, { metalness: 0.9, roughness: 0.3 }), sm = M(0x4a4744, { roughness: 0.9 }), bm = M(0x5b5752, { roughness: 1 });
    [[TR.rail, new THREE.BoxGeometry(4.02, 0.07, 0.16), rm], [TR.sl, new THREE.BoxGeometry(0.26, 2.6, 0.16), sm], [TR.bal, new THREE.BoxGeometry(8, 4.4, 0.3), bm]].forEach(([a, g, m]) => {
      const im = new THREE.InstancedMesh(g, m, Math.max(1, a.length)); a.forEach((x, i) => im.setMatrixAt(i, x)); im.count = a.length; sc.add(im); }); }
  /* stootjukken aan het eind van de sporen van een kopstation */
  const stoot = (Y, x) => Y.forEach((y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 1.1), M(0xd23a2e)); b.position.set(x, y, 0.6); sc.add(b); });
  if (A0.kop) stoot(YA, -262); if (B0.kop) stoot(YB, L + 40);

  /* tekstvlak op canvas */
  function plate(w, h, draw, px) { px = px || 512; const cv = document.createElement("canvas"); cv.width = px; cv.height = Math.round(px * h / w); draw(cv.getContext("2d"), cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.userData.cv = cv; return m; }
  const along = (m, x, y, z) => { m.rotation.x = Math.PI / 2; m.position.set(x, y, z); sc.add(m); return m; };              /* evenwijdig aan het spoor */
  const facing = (m, x, y, z) => { m.rotation.set(Math.PI / 2, -Math.PI / 2, 0); m.position.set(x, y, z); sc.add(m); return m; }; /* naar de aankomende trein */
  const logo = (c, x, y, s) => [["#ff4136", [10, 2, 22, 2, 14, 28, 2, 28]], ["#4d7cff", [24, 2, 36, 2, 28, 28, 16, 28]], ["#a5a8ab", [38, 2, 46, 2, 38, 28, 30, 28]]]
    .forEach(([f, p]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i += 2) c[i ? "lineTo" : "moveTo"](x + p[i] * s, y + p[i + 1] * s); c.fill(); });

  /* trein: neus op x = pos, rijdt naar +x; als star stel tussen neus en staart op het spoor */
  const train = buildNimbus(), TL = train.userData.length; train.rotation.z = Math.PI; const hold = new THREE.Group(); hold.add(train); sc.add(hold);
  setPan(train, 1); const hw = new THREE.Vector3(); train.userData.pans[0].head.getWorldPosition(hw); const WIRE = Math.round((hw.z + 0.05) * 100) / 100; setPan(train, 0);

  /* bovenleiding: portaal om de 60 m over alle sporen die er liggen; soort per spoorstuk */
  { const pos = [], wires = [];
    for (let x = X0; x <= X1; x += 60) { const e = segAt(x).e; if (e !== "3" && e !== "25") continue; let lo = Math.min(MAIN[1], latY(x)), hi = Math.max(MAIN[0], latY(x));
      yards.forEach(([a, b, y0, y1]) => { if (x >= a && x <= b) { lo = Math.min(lo, y0); hi = Math.max(hi, y1); } }); pos.push([x, e, lo, hi]); }
    const I = (g, n) => { const im = new THREE.InstancedMesh(g, mastM, Math.max(1, n)); im.count = n; sc.add(im); return im; };
    const masts = I(new THREE.BoxGeometry(0.4, 0.4, 8.3), pos.length * 2), beams = I(new THREE.BoxGeometry(0.35, 1, 0.5), pos.length);
    pos.forEach(([x, e, lo, hi], i) => { const w = hi - lo + 7.3; mm.makeTranslation(x, hi + 3.6, 4.1); masts.setMatrixAt(i * 2, mm); mm.makeTranslation(x, lo - 3.7, 4.1); masts.setMatrixAt(i * 2 + 1, mm);
      mm.compose(new THREE.Vector3(x, (hi + 3.6 + lo - 3.7) / 2, 8.0), new THREE.Quaternion(), new THREE.Vector3(e === "3" ? 1.3 : 1, w, e === "3" ? 1.4 : 1)); beams.setMatrixAt(i, mm); });
    /* rijdraden boven elk spoor; 3 kV twee draden naast elkaar */
    const wireLine = (fy, xa, xb) => { for (let x = xa; x < xb; x += 20) { const e = segAt(x).e; if (e !== "3" && e !== "25") continue; const x2 = Math.min(xb, x + 20), y = fy((x + x2) / 2), yaw = Math.atan2(fy(x2) - fy(x), x2 - x), len = (x2 - x) / Math.cos(yaw);
      (e === "3" ? [-0.05, 0.05] : [0]).forEach((dy) => wires.push([(x + x2) / 2, y + dy, WIRE, yaw, len])); wires.push([(x + x2) / 2, y, WIRE + 1.25, yaw, len]); } };
    wireLine(latY, ST0, ST1); wireLine(() => MAIN[1], TA.x1, TB.x0);
    YA.forEach((y, i) => { if (i + 1 !== A0.sp) wireLine(() => y, ST0, 70); }); YB.forEach((y, i) => { if (i + 1 !== B0.sp) wireLine(() => y, L - 280, ST1); });
    const wi = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.028, 0.028), wireM, Math.max(1, wires.length)); wires.forEach(([x, y, z, yaw, len], i) => { q.setFromAxisAngle(up, yaw); mm.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(len, 1, 1)); wi.setMatrixAt(i, mm); }); wi.count = wires.length; sc.add(wi); }

  /* stations: eilandperrons, kap, naamborden en een levend perronbord bij het spoor van de trein */
  const boards = [];
  const naam = (k, m, x, y, z) => { along(m, x, y, z); m.material.side = THREE.FrontSide; if (!k) m.rotation.set(Math.PI / 2, Math.PI, 0); }; /* elk naambord leesbaar vanaf zijn eigen spoor */
  function platforms(Y, x0, x1, st) {
    const Lp = x1 - x0, c = (x0 + x1) / 2, isl = [];
    for (let i = 0; i < Y.length; i += 2) { const top = Y[i] - 1.8, bot = i + 1 < Y.length ? Y[i + 1] + 1.8 : Y[i] - 9; isl.push([bot, top]); }
    isl.forEach(([lo, hi]) => { const pl = new THREE.Mesh(new THREE.BoxGeometry(Lp, hi - lo, 1.1), M(0x6d6a66)); pl.position.set(c, (lo + hi) / 2, 0.1); sc.add(pl);
      [lo + 0.2, hi - 0.2].forEach((ye) => { const e = new THREE.Mesh(new THREE.BoxGeometry(Lp, 0.4, 0.02), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.3 })); e.position.set(c, ye, 0.66); sc.add(e); });
      for (let x = x0 + 30; x < x1; x += 120) [hi - 0.25, lo + 0.25].forEach((ye, k2) => naam(k2, plate(6, 1.1, (g, cw, ch) => { g.fillStyle = "#0c1630"; g.fillRect(0, 0, cw, ch);
        ["#ff4136", "#4d7cff", "#a5a8ab"].forEach((f, k) => { g.fillStyle = f; g.fillRect(k * cw / 3, ch - 6, cw / 3, 6); });
        logo(g, 14, 20, 1.6); g.fillStyle = "#fff"; g.font = "700 48px Outfit, system-ui, sans-serif"; g.textBaseline = "middle"; g.fillText(st.name, 100, ch / 2 - 2, cw - 116); }, 768), x, ye, 3.6));
      for (let x = x0 + Lp * 0.15; x < x0 + Lp * 0.85; x += 20) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 6.6), mastM); p.position.set(x, (lo + hi) / 2, 3.9); sc.add(p); } });
    const ymin = Math.min(...isl.map((z) => z[0])), ymax = Math.max(...isl.map((z) => z[1])), roof = new THREE.Mesh(new THREE.BoxGeometry(Lp * 0.7, ymax - ymin + 4, 0.35), M(0x1c2a52, { metalness: 0.4 })); roof.position.set(c, (ymin + ymax) / 2, 7.2); sc.add(roof);
    /* levend perronbord: dwars boven het perron naast het spoor van de trein, met het scherm naar de aankomende trein; achter een "gat" in het WebGL-beeld */
    const k = Math.min(Y.length, Math.max(1, st.sp)) - 1, ii = Math.floor(k / 2), by = (isl[ii][0] + isl[ii][1]) / 2, BW = 3.2, BH = 1.8, bx = st.bx, bz = 3.7;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, BW + 0.16, BH + 0.16), M(0x15181e, { metalness: 0.5 })); frame.position.set(bx + 0.07, by, bz); sc.add(frame);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide })); facing(hole, bx, by, bz);
    [-1, 1].forEach((s) => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 7.2 - bz - BH / 2), mastM); h.position.set(bx + 0.07, by + s * BW * 0.4, (7.2 + bz + BH / 2) / 2); sc.add(h); });
    boards.push({ st, x: bx, hole, obj: null, side: Y[k] > by ? "rechts" : "links" });
  }
  platforms(YA, -250, 70, Object.assign({ bx: 25 }, A0)); platforms(YB, L - 280, L + 20, Object.assign({ bx: L + 8 }, B0)); /* perronbord net voor de stopplaats: zichtbaar uit de cabine */
  function boardsUpdate(camX) {
    boards.forEach((b) => { const near = Math.abs(b.x - camX) < 900;
      if (near && !b.obj) { const d = document.createElement("div"); d.className = "r3dpb"; const f = document.createElement("iframe");
        f.src = "hs_reisinformatie.html?hs=" + encodeURIComponent(b.st.id) + "&m=pq&tv=1"; f.title = tx("Perronbord ", "Écran de quai ") + b.st.name; f.loading = "eager"; f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); d.appendChild(f);
        const ob = new CSS3DObject(d); ob.scale.setScalar(3.2 / 1280); ob.rotation.copy(b.hole.rotation); ob.position.copy(b.hole.position); sc.add(ob); b.obj = ob; }
      else if (!near && b.obj && Math.abs(b.x - camX) > 1500) { sc.remove(b.obj); b.obj.element.remove(); b.obj = null; } });
  }

  /* stopbord en km-paaltjes */
  facing(plate(0.8, 0.8, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#060b18"; g.font = "900 200px Outfit, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("8", w / 2, h / 2 + 10); }, 256), L + 1, latY(L) + 2.3, 2.6);
/* kilometer- en hectometerpaaltjes: zie de borden bij de seinen */

  /* grens: systeem wisselt na het eindstation (bijv. Rutledge Airport -> HSL naar Adlersbrunn) */
  const last = segs[segs.length - 1], BORDER = !B0.kop && R.next && R.next.p && R.next.p !== last.p ? L + 150 : null, bal = [];
  function brd(t, strike) { return plate(1.2, 1.2, (g, w, h) => { g.fillStyle = "#0a0a0a"; g.fillRect(0, 0, w, h); const qq = w * 0.05; g.strokeStyle = "#fff"; g.lineWidth = w * 0.045; g.strokeRect(qq, qq, w - 2 * qq, h - 2 * qq);
    g.fillStyle = "#fff"; g.font = "700 " + Math.round(w * 0.36) + "px Arimo, Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, w / 2, h / 2, w * 0.68);
    if (strike) { g.lineCap = "square"; g.beginPath(); g.moveTo(w * 0.14, h * 0.86); g.lineTo(w * 0.86, h * 0.14); g.strokeStyle = "#0a0a0a"; g.lineWidth = w * 0.16; g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = w * 0.1; g.stroke(); } }, 256); }
  if (BORDER) { const nw = R.next.p === "hcts" ? "CAB" : "HTC", od = last.p === "hcts" ? "CAB" : "HTC", by = latY(BORDER) + 2.3;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 10), mastM); m.rotation.x = Math.PI / 2; m.position.set(BORDER + 0.1, by, 2.3); sc.add(m);
    facing(brd(nw, 0), BORDER, by, 4.0); facing(brd(od, 1), BORDER, by, 2.7);
    const bm = M(0xffc917, { roughness: 0.6 }); [[BORDER - 500, "BG 1"], [BORDER, "BG 2"]].forEach(([x, n]) => { [0, 3].forEach((d) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.12), bm); b.position.set(x + d, latY(x + d), 0.1); b.rotation.z = yawOf(latY, x + d); sc.add(b); bal.push({ x: x + d, n }); }); }); }

  /* HTC-lichtseinen (vorm naar een echt Belgisch lichtsein); op spoor met HCTS staat op die plek een ETCS-stopbord. In een emplacement staan ze tussen de sporen */
  const inYard = (x) => yards.some(([a, b]) => x >= a && x <= b), zetLangs = (g, x, d) => { g.position.set(x, latY(x) + (inYard(x) ? 2.3 : d), 0); g.rotation.z = yawOf(latY, x); sc.add(g); return g; };
  const SIG = signalPlan(L).map((s) => { s.hcts = segAt(s.x + 1).p === "hcts"; s.g = zetLangs(s.hcts ? maakEtcsBord({ n: s.n.replace("A", "H ") }) : maakSein({ n: s.n, smal: inYard(s.x) }), s.x, 3.0); s.a = ""; s.t = null; return s; });
  function aspect(s, a, t) { if (s.a === a && s.t === t) return; s.a = a; s.t = t; if (!s.hcts) s.g.zet(a === "r" ? BEELD.stop : a === "g" ? (t ? { l: ["g"], c: t } : BEELD["140"]) : t ? { l: ["y"], c: t } : BEELD["40"]); }
  if (BORDER) for (let x = BORDER + 250, k = 1; x < X1; x += 500, k++) zetLangs(maakEtcsBord({ n: "H " + String(k).padStart(3, "0") }), x, 3.0);
  /* borden langs de baan: snelheidsborden bij elke wijziging, bakens 250, 150 en 50 m voor een sein (een streep per 50 m), kilometer- en hectometerpalen */
  const sx = SIG.map((s) => s.x), BRD = bordPlan(segs, sx, L, o.vmax || 450).map((u) => ({ x: u.x, s: u.s, t: u.t, plaat: u.plaat || "" }));
  SIG.forEach((s, i) => { if (s.k === "dep" || s.hcts) return; [5, 3, 1].forEach((n) => { const x = s.x - n * 50; if (x > (i ? sx[i - 1] : 0) + 30 && !BRD.some((u) => u.s !== "baken" && Math.abs(u.x - x) < 12)) BRD.push({ x, s: "baken", t: n, plaat: "" }); }); });
  BRD.forEach((u) => zetLangs(maakBord(u.s, { t: u.t, plaat: u.plaat }), u.x, 2.6)); for (let h = 1; h * 100 < L; h++) { const x = h * 100, km = h % 10 === 0; if (sx.concat(BRD.map((u) => u.x)).some((q) => Math.abs(q - x) < 3)) continue; const t = km ? h / 10 : h % 10; zetLangs(maakBord(km ? "km" : "hm", { t }), x, 2.2); BRD.push({ x, s: km ? "km" : "hm", t, plaat: "" }); }
  /* beeld per sein: rood als de trein in het blok staat of het vertrek nog niet vrij is, anders wat het cabinesein na het sein wordt */
  function signals(pos, dep) { const tail = pos - TL, cap = o.vmax || 450;
    SIG.forEach((s, i) => { const nx = SIG[i + 1], occ = pos > s.x + 4 && tail < (nx ? nx.x : L + 200);
      if (occ || (s.k === "dep" && !dep && pos < s.x)) return aspect(s, "r", null);
      if (s.hcts) return aspect(s, "etcs", null); const c = cabFor(Math.min(segAt(s.x + 1).v, cap)); aspect(s, c.c, c.t || null); }); }

  /* camera: cabine (over de lange neus) of buiten (schuin achter de trein) */
  const S = { pos: 0, pan: 0, pt: 0, door: 1, dt: 1, dep: false, cam: "cab", ready: false, frames: 0, h: 0 }, tgt = new THREE.Vector3();
  function place() { const x = S.pos, yn = latY(x), yt = latY(x - TL), h = Math.atan2(yn - yt, TL); hold.position.set(x, yn, 0); hold.rotation.z = h; S.h = h;
    hold.visible = S.cam !== "cab"; /* uit de cabine: oogplek van de machinist, de eigen trein niet tekenen (anders kijk je tegen de binnenkant van de neus) */
    if (S.cam === "cab") { cam.fov = 58; cam.position.set(x - 5.9 * Math.cos(h), yn - 5.9 * Math.sin(h), 3.05); tgt.set(x + 120, latY(x + 120), 1.9); }
    else { cam.fov = 45; cam.position.set(x - 70, yn + 26, 16); tgt.set(x + 30, latY(x + 30) - 2, 3); }
    cam.updateProjectionMatrix(); cam.lookAt(tgt); sky.position.x = cam.position.x; sky.position.y = cam.position.y; }
  function fit() { const b = el.getBoundingClientRect(), w = Math.max(1, b.width), h = Math.max(1, b.height); r.setSize(w, h, false); r.domElement.style.width = w + "px"; r.domElement.style.height = h + "px"; css.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  let raf = 0;
  function loop(now) {
    if (Math.abs(S.pt - S.pan) > 1e-3) { S.pan = S.pt; setPan(train, S.pan); }
    if (S.door !== S.dt) { const st = RM ? 1 : Math.min(2, (now - (S.dl || now)) / 1000) * 0.8 || 0.04; /* op de klok: 1,25 s voor open of dicht, ook bij weinig beelden per seconde */ S.door = S.door < S.dt ? Math.min(S.dt, S.door + st) : Math.max(S.dt, S.door - st); setDoors(train, S.door); }
    S.dl = now; signals(S.pos, S.dep); place(); boardsUpdate(cam.position.x);
    r.render(sc, cam); css.render(sc, cam); S.frames++; raf = requestAnimationFrame(loop); }
  setDoors(train, 1); S.ready = true; raf = requestAnimationFrame(loop);
  return {
    set(p) { if (p.pos != null && isFinite(p.pos)) S.pos = p.pos; if (p.pan != null) S.pt = Math.max(0, Math.min(1, p.pan)); if (p.doors != null) S.dt = p.doors ? 1 : 0; if (p.dep != null) S.dep = !!p.dep; if (p.cam) S.cam = p.cam; },
    state: () => ({ eigen: hold.visible, ready: S.ready, frames: S.frames, pos: S.pos, cam: S.cam, door: S.door, pan: S.pan, L, TL, wire: WIRE, border: BORDER, balises: bal.slice(), y: latY(S.pos), heading: S.h,
      yard: { a: { n: A0.n, sp: A0.sp, kop: !!A0.kop, y: TA.y, x0: TA.x0, x1: TA.x1 }, b: { n: B0.n, sp: B0.sp, kop: !!B0.kop, y: TB.y, x0: TB.x0, x1: TB.x1 } },
      tracks: TR.rail.length, signals: SIG.map((s) => ({ x: s.x, n: s.n, k: s.k, a: s.a, t: s.t, beeld: s.g.beeld || null })), borden: BRD.map((u) => ({ ...u })), boards: boards.map((b) => ({ id: b.st.id, live: !!b.obj, side: b.side, src: b.obj ? b.obj.element.firstChild.src : "" })) }),
    stop() { cancelAnimationFrame(raf); ro.disconnect(); }
  };
}
