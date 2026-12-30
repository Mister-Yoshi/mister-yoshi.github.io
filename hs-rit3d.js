/* HS 3D-rit – de wereld rond de Nimbus TGV (ES-module, three.js uit lib/three, geen CDN).
   De rit zelf rekent de echte HS DMI uit (HS_DMI.html?hs3d=1 in een iframe): snelheid, positie, cabinesein, bewaking.
   Deze module tekent alleen wat er langs de lijn staat, op de plek die de DMI doorgeeft:
   - spoor (dubbelspoor, links rijden: wij op y = 0, de andere richting op y = -4.5)
   - bovenleiding per spoorstuk uit HS Net (sp.e): 3 kV DC = zwaardere portalen en twee rijdraden, 25 kV AC = één rijdraad, "0" = geen draad
   - HTC-lichtseinen links van het spoor (voorlopige vorm), met het cijfer van het cabinesein op het bovenpaneel
   - de grens met het volgende spoorstuk als het systeem wisselt (sp.p): CAB- of HTC-bord met het oude systeem wit doorgestreept (ontwerp B),
     Eurobalise-groep BG 1 500 m ervoor (aankondiging) en BG 2 bij het bord (wissel)
   - de twee stations met perron, kap, naambord en een levend perronbord (hs_reisinformatie.html?m=pq) via CSS3D
   Assen: x = afstand langs de route in meters (0 = stopplaats vertrekstation), y = links, z = omhoog.
   mount(el, {route, a, b, T}) -> {set({pos, pan, doors, dep, cam}), state()} */
import * as THREE from "./lib/three/three.module.min.js";
import { CSS3DRenderer, CSS3DObject } from "./lib/three/CSS3DRenderer.js";
import { buildNimbus, buildTrack, setPan, setDoors } from "./hs-nimbus3d.js?v=20261230c";

/* cabinesein HTC, zoals in de DMI (CAB) */
export const CAB = [{ v: 40, c: "y", t: "" }, { v: 60, c: "y", t: "6" }, { v: 80, c: "y", t: "8" }, { v: 130, c: "y", t: "13" }, { v: 140, c: "g", t: "" }];
export const cabFor = (s) => { let k = 0; CAB.forEach((c, i) => { if (c.v <= s && c.v >= CAB[k].v) k = i; }); return CAB[k]; };
/* waar seinen staan: vertreksein, blokseinen om de ~1,6 km, inrijsein vóór het eindstation */
export function signalPlan(L) {
  const S = [{ x: 50, k: "dep" }], n = Math.max(0, Math.floor((L - 800) / 1600));
  for (let i = 1; i <= n; i++) S.push({ x: Math.round(50 + i * (L - 400) / (n + 1)), k: "blok" });
  if (L > 900) S.push({ x: Math.round(L - 320), k: "in" });
  return S.map((s) => Object.assign(s, { n: "A" + String(Math.round(s.x / 100)).padStart(3, "0") }));
}

export function mount(el, o) {
  const R = o.route, segs = R.segs, L = R.stops[R.stops.length - 1].pos, tx = o.T || ((nl) => nl), RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  const X0 = -600, X1 = L + 900;

  /* lucht: verloop op een cilinder die met de camera meeschuift */
  const sky = (() => { const cv = document.createElement("canvas"); cv.width = 2; cv.height = 256; const c = cv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#0e1a3c"); g.addColorStop(0.55, "#3a5394"); g.addColorStop(0.82, "#e39a6a"); g.addColorStop(1, "#f2c38a"); c.fillStyle = g; c.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2200, 2200, 2600, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false }));
    m.rotation.x = Math.PI / 2; m.position.z = 1100; sc.add(m); return m; })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 6000, 6000), M(0x4a5a3c)); ground.position.set((X0 + X1) / 2, 0, -0.5); sc.add(ground);
  [0, -4.5].forEach((y) => { const t = buildTrack(X1 - X0, X0); t.position.y = y; sc.add(t); });

  /* tekstvlak op canvas */
  function plate(w, h, draw, px) { px = px || 512; const cv = document.createElement("canvas"); cv.width = px; cv.height = Math.round(px * h / w); draw(cv.getContext("2d"), cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.userData.cv = cv; return m; }
  const along = (m, x, y, z) => { m.rotation.x = Math.PI / 2; m.position.set(x, y, z); sc.add(m); return m; };              /* evenwijdig aan het spoor */
  const facing = (m, x, y, z) => { m.rotation.set(Math.PI / 2, -Math.PI / 2, 0); m.position.set(x, y, z); sc.add(m); return m; }; /* naar de aankomende trein */
  const logo = (c, x, y, s) => [["#ff4136", [10, 2, 22, 2, 14, 28, 2, 28]], ["#4d7cff", [24, 2, 36, 2, 28, 28, 16, 28]], ["#a5a8ab", [38, 2, 46, 2, 38, 28, 30, 28]]]
    .forEach(([f, p]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i += 2) c[i ? "lineTo" : "moveTo"](x + p[i] * s, y + p[i + 1] * s); c.fill(); });

  /* trein: neus op x = pos, rijdt naar +x */
  const train = buildNimbus(), TL = train.userData.length; train.rotation.z = Math.PI; const hold = new THREE.Group(); hold.add(train); sc.add(hold);
  setPan(train, 1); const hw = new THREE.Vector3(); train.userData.pans[0].head.getWorldPosition(hw); const WIRE = Math.round((hw.z + 0.05) * 100) / 100; setPan(train, 0);

  /* bovenleiding: portaal om de 60 m; soort per spoorstuk */
  { const xs = []; for (let x = X0; x <= X1; x += 60) { const e = segAt(x).e; if (e === "3" || e === "25") xs.push([x, e]); }
    const mast = new THREE.BoxGeometry(0.35, 0.35, 8.2), mast3 = new THREE.BoxGeometry(0.5, 0.5, 8.4), beam = new THREE.BoxGeometry(0.3, 13.2, 0.4), beam3 = new THREE.BoxGeometry(0.45, 13.2, 0.7), arm = new THREE.BoxGeometry(0.12, 1.2, 0.12);
    const n3 = xs.filter((q) => q[1] === "3").length, n25 = xs.length - n3, m = new THREE.Matrix4();
    const I = (g, n) => { const im = new THREE.InstancedMesh(g, mastM, Math.max(1, n)); im.count = n; sc.add(im); return im; };
    const A = { "3": [I(mast3, n3 * 2), I(beam3, n3)], "25": [I(mast, n25 * 2), I(beam, n25)] }, arms = I(arm, xs.length * 2), k = { "3": 0, "25": 0 };
    xs.forEach(([x, e], i) => { const j = k[e]++, [ms, bm] = A[e];
      m.makeTranslation(x, 3.6, 4.1); ms.setMatrixAt(j * 2, m); m.makeTranslation(x, -8.2, 4.1); ms.setMatrixAt(j * 2 + 1, m); m.makeTranslation(x, -2.3, 8.0); bm.setMatrixAt(j, m);
      m.makeTranslation(x, 0, WIRE + 1.2); arms.setMatrixAt(i * 2, m); m.makeTranslation(x, -4.5, WIRE + 1.2); arms.setMatrixAt(i * 2 + 1, m); });
    /* draden per stuk met dezelfde spanning; 3 kV heeft twee rijdraden naast elkaar */
    let s0 = null; const run = (a, b, e) => { if (!e || e === "0" || b <= a) return; [0, -4.5].forEach((y) => { (e === "3" ? [-0.05, 0.05] : [0]).forEach((dy) => { const w = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.028, 0.028), wireM); w.position.set((a + b) / 2, y + dy, WIRE); sc.add(w); });
      const ca = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.025, 0.025), wireM); ca.position.set((a + b) / 2, y, WIRE + 1.25); sc.add(ca); }); };
    let a = X0; for (let x = X0; x <= X1; x += 10) { const e = segAt(x).e; if (s0 === null) s0 = e; if (e !== s0) { run(a, x, s0); a = x; s0 = e; } } run(a, X1, s0);
  }

  /* stations: perron links, kap, naamborden en een levend perronbord */
  const boards = [];
  function station(x0, x1, st) {
    const Lp = x1 - x0, c = (x0 + x1) / 2;
    const pl = new THREE.Mesh(new THREE.BoxGeometry(Lp, 6, 1.1), M(0x6d6a66)); pl.position.set(c, 5.2, 0.1); sc.add(pl);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(Lp, 0.4, 0.02), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.3 })); edge.position.set(c, 2.4, 0.66); sc.add(edge);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(Lp * 0.7, 7, 0.35), M(0x1c2a52, { metalness: 0.4 })); roof.position.set(c, 5.4, 6.4); sc.add(roof);
    for (let x = x0 + Lp * 0.15; x < x0 + Lp * 0.85; x += 20) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 5.8), mastM); p.position.set(x, 7, 3.5); sc.add(p); }
    for (let x = x0 + 30; x < x1; x += 90) along(plate(6, 1.1, (g, w, h) => { g.fillStyle = "#0c1630"; g.fillRect(0, 0, w, h);
      ["#ff4136", "#4d7cff", "#a5a8ab"].forEach((f, i) => { g.fillStyle = f; g.fillRect(i * w / 3, h - 6, w / 3, 6); });
      logo(g, 14, 20, 1.6); g.fillStyle = "#fff"; g.font = "700 48px Outfit, system-ui, sans-serif"; g.textBaseline = "middle"; g.fillText(st.name, 100, h / 2 - 2, w - 116); }, 768), x, 3.3, 3.6);
    /* levend perronbord: het echte bord in een iframe, achter een "gat" in het WebGL-beeld zodat dingen ervoor het bord nog afdekken */
        /* dwars boven het perron, met het scherm naar de aankomende trein */
    const BW = 3.2, BH = 1.8, bx = st.bx, by = 5.0, bz = 3.7, frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, BW + 0.16, BH + 0.16), M(0x15181e, { metalness: 0.5 })); frame.position.set(bx + 0.07, by, bz); sc.add(frame);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide })); facing(hole, bx, by, bz);
    [-1, 1].forEach((k) => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 6.4 - bz - BH / 2), mastM); h.position.set(bx + 0.07, by + k * BW * 0.4, (6.4 + bz + BH / 2) / 2); sc.add(h); });
    boards.push({ st, x: bx, hole, obj: null });
  }
  station(-250, 70, Object.assign({ bx: 25 }, o.a)); station(L - 280, L + 20, Object.assign({ bx: L + 8 }, o.b)); /* perronbord net voor de stopplaats: zichtbaar uit de cabine */
  function boardsUpdate(camX) {
    boards.forEach((b) => { const near = Math.abs(b.x - camX) < 900;
      if (near && !b.obj) { const d = document.createElement("div"); d.className = "r3dpb"; const f = document.createElement("iframe");
        f.src = "hs_reisinformatie.html?hs=" + encodeURIComponent(b.st.id) + "&m=pq&tv=1"; f.title = tx("Perronbord ", "Écran de quai ") + b.st.name; f.loading = "eager"; f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); d.appendChild(f);
        const ob = new CSS3DObject(d); ob.scale.setScalar(3.2 / 1280); ob.rotation.copy(b.hole.rotation); ob.position.copy(b.hole.position); sc.add(ob); b.obj = ob; }
      else if (!near && b.obj && Math.abs(b.x - camX) > 1500) { sc.remove(b.obj); b.obj.element.remove(); b.obj = null; } });
  }

  /* stopbord en km-paaltjes */
  facing(plate(0.8, 0.8, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#060b18"; g.font = "900 200px Outfit, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("8", w / 2, h / 2 + 10); }, 256), L + 1, 2.6, 2.6);
  for (let k = 1; k * 1000 < L; k++) along(plate(0.5, 0.7, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#000"; g.font = "700 120px 'IBM Plex Mono', monospace"; g.textAlign = "center"; g.fillText(String(k), w / 2, h * 0.7); }, 200), k * 1000, 2.8, 1.2);

  /* grens: systeem wisselt na het eindstation (bijv. Rutledge Airport -> HSL naar Adlersbrunn) */
  const last = segs[segs.length - 1], BORDER = R.next && R.next.p && R.next.p !== last.p ? L + 150 : null, bal = [];
  function brd(t, strike) { return plate(1.2, 1.2, (g, w, h) => { g.fillStyle = "#0a0a0a"; g.fillRect(0, 0, w, h); const q = w * 0.05; g.strokeStyle = "#fff"; g.lineWidth = w * 0.045; g.strokeRect(q, q, w - 2 * q, h - 2 * q);
    g.fillStyle = "#fff"; g.font = "700 " + Math.round(w * 0.36) + "px Arimo, Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, w / 2, h / 2, w * 0.68);
    if (strike) { g.lineCap = "square"; g.beginPath(); g.moveTo(w * 0.14, h * 0.86); g.lineTo(w * 0.86, h * 0.14); g.strokeStyle = "#0a0a0a"; g.lineWidth = w * 0.16; g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = w * 0.1; g.stroke(); } }, 256); }
  if (BORDER) { const nw = R.next.p === "hcts" ? "CAB" : "HTC", od = last.p === "hcts" ? "CAB" : "HTC";
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 10), mastM); m.rotation.x = Math.PI / 2; m.position.set(BORDER + 0.1, 3.0, 2.3); sc.add(m);
    facing(brd(nw, 0), BORDER, 3.0, 4.0); facing(brd(od, 1), BORDER, 3.0, 2.7);
    const bm = M(0xffc917, { roughness: 0.6 }); [[BORDER - 500, "BG 1"], [BORDER, "BG 2"]].forEach(([x, n]) => { [0, 3].forEach((d) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.12), bm); b.position.set(x + d, 0, 0.1); sc.add(b); bal.push({ x: x + d, n }); }); }); }

  /* HTC-lichtseinen (voorlopige vorm): paneel met groen, geel, rood en een bovenpaneel met het cijfer van het cabinesein */
  const lampG = new THREE.SphereGeometry(0.16, 16, 12), COL = { g: 0x1fd38a, y: 0xffc917, r: 0xff3030, off: 0x141414 };
  const SIG = signalPlan(L).map((s) => { const g = new THREE.Group(), mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.6, 10), mastM); mast.rotation.x = Math.PI / 2; mast.position.z = 2.8; g.add(mast);
    const pn = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.86, 1.75), M(0x0a0a0a)); pn.position.set(0, 0, 5.2); g.add(pn);
    s.L = ["g", "y", "r"].map((k, i) => { const l = new THREE.Mesh(lampG, new THREE.MeshBasicMaterial({ color: COL.off })); l.position.set(-0.14, 0, 5.75 - i * 0.55); g.add(l); return l; });
    s.top = plate(0.7, 0.5, () => {}, 256); s.top.rotation.set(Math.PI / 2, -Math.PI / 2, 0); s.top.position.set(-0.12, 0, 6.45); g.add(s.top);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.58), M(0x0a0a0a)); tb.position.set(0, 0, 6.45); g.add(tb);
    const np = plate(0.6, 0.3, (c, w, h) => { c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.fillStyle = "#000"; c.font = "700 64px 'IBM Plex Mono', monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s.n, w / 2, h / 2); }, 256);
    np.rotation.set(Math.PI / 2, -Math.PI / 2, 0); np.position.set(-0.13, 0, 3.7); g.add(np); g.position.set(s.x, 3.0, 0); sc.add(g); s.a = ""; s.t = null; return s; });
  function aspect(s, a, t) { if (s.a === a && s.t === t) return; s.a = a; s.t = t; s.L.forEach((l, i) => l.material.color.setHex(["g", "y", "r"][i] === a ? COL[a] : COL.off));
    const cv = s.top.userData.cv, c = cv.getContext("2d"); c.fillStyle = "#0a0a0a"; c.fillRect(0, 0, cv.width, cv.height);
    if (t) { c.fillStyle = "#f4f4f4"; c.shadowColor = "#fff"; c.shadowBlur = 12; c.font = "700 " + (t.length > 1 ? 120 : 150) + "px 'IBM Plex Mono', monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, cv.width / 2, cv.height / 2 + 6); c.shadowBlur = 0; }
    s.top.material.map.needsUpdate = true; }
  /* beeld per sein: rood als de trein in het blok staat of het vertrek nog niet vrij is, anders wat het cabinesein na het sein wordt */
  function signals(pos, dep) { const tail = pos - TL, cap = o.vmax || 450;
    SIG.forEach((s, i) => { const nx = SIG[i + 1], occ = pos > s.x + 4 && tail < (nx ? nx.x : L + 200);
      if (occ || (s.k === "dep" && !dep && pos < s.x)) return aspect(s, "r", null);
      const c = cabFor(Math.min(segAt(s.x + 1).v, cap)); aspect(s, c.c, c.t || null); }); }

  /* camera: cabine (over de lange neus) of buiten (schuin achter de trein) */
  const S = { pos: 0, pan: 0, pt: 0, door: 1, dt: 1, dep: false, cam: "cab", ready: false, frames: 0 }, tgt = new THREE.Vector3();
  function placeCam() { const x = S.pos;
    if (S.cam === "cab") { cam.fov = 58; cam.position.set(x - 9.5, 0, 4.05); tgt.set(x + 120, 0, 2.2); }
    else { cam.fov = 45; cam.position.set(x - 70, 26, 16); tgt.set(x + 30, -2, 3); }
    cam.updateProjectionMatrix(); cam.lookAt(tgt); sky.position.x = cam.position.x; sky.position.y = cam.position.y; }
  function fit() { const b = el.getBoundingClientRect(), w = Math.max(1, b.width), h = Math.max(1, b.height); r.setSize(w, h, false); r.domElement.style.width = w + "px"; r.domElement.style.height = h + "px"; css.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  let last0 = performance.now(), raf = 0;
  function loop(now) { const dt = Math.min(0.05, (now - last0) / 1000); last0 = now;
    hold.position.x = S.pos;
    if (Math.abs(S.pt - S.pan) > 1e-3) { S.pan = S.pt; setPan(train, S.pan); }
    if (S.door !== S.dt) { const st = RM ? 1 : Math.min(0.5, (now - (S.dl || now)) / 1000) * 0.8 || 0.04; S.door = S.door < S.dt ? Math.min(S.dt, S.door + st) : Math.max(S.dt, S.door - st); setDoors(train, S.door); }
    S.dl = now; signals(S.pos, S.dep); placeCam(); boardsUpdate(cam.position.x);
    r.render(sc, cam); css.render(sc, cam); S.frames++; raf = requestAnimationFrame(loop); }
  setDoors(train, 1); S.ready = true; raf = requestAnimationFrame(loop);
  return {
    set(p) { if (p.pos != null && isFinite(p.pos)) S.pos = p.pos; if (p.pan != null) S.pt = Math.max(0, Math.min(1, p.pan)); if (p.doors != null) S.dt = p.doors ? 1 : 0; if (p.dep != null) S.dep = !!p.dep; if (p.cam) S.cam = p.cam; },
    state: () => ({ ready: S.ready, frames: S.frames, pos: S.pos, cam: S.cam, door: S.door, pan: S.pan, L, TL, wire: WIRE, border: BORDER, balises: bal.slice(),
      signals: SIG.map((s) => ({ x: s.x, n: s.n, k: s.k, a: s.a, t: s.t })), boards: boards.map((b) => ({ id: b.st.id, live: !!b.obj, src: b.obj ? b.obj.element.firstChild.src : "" })) }),
    stop() { cancelAnimationFrame(raf); ro.disconnect(); }
  };
}
