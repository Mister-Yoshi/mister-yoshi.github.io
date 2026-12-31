/* HS Materieel – Nimbus TGV in 3D (ES-module, three.js uit lib/three).
   Het hele stel van 8 rijtuigen (202 m), helemaal in code gebouwd naar de foto's (images/nimbus-tgv*.jpg): lange lage neus met zwarte kap
   en ledstrip, zilver met donkerblauwe onderrand, schuin rood en blauw blok achter de cabine, logo met drie blokjes; per rijtuig losse ramen,
   deuren, rijtuignummer en klasse, 1e klas met gele lijn, bistro en stiltecoupé. Stroomafnemers en deuren bewegen (knoppen).
   Assen: x = lengte (neus van rijtuig 1 op x = 0), y = breedte, z = hoogte.
   HSNimbus3D.mount(el, {T, lang}) zet de viewer in el. Indeling: COMP hieronder (voorstel, akkoord van de beheerder op 30-12-2026). */
import * as THREE from "./lib/three/three.module.min.js";
import { OrbitControls } from "./lib/three/OrbitControls.js";
import { RoomEnvironment } from "./lib/three/RoomEnvironment.js";

export const COMP = [
  { k: 1, n: 40, nl: "1e klas, direct achter de cabine.", fr: "1re classe, juste derrière la cabine." },
  { k: 1, n: 56, nl: "1e klas met ruime stoelen in een 2+1-opstelling.", fr: "1re classe, sièges spacieux en 2+1." },
  { k: 1, b: 1, n: 24, nl: "1e klas en de bistro met zes statafels.", fr: "1re classe et le bistro avec six mange-debout." },
  { k: 2, n: 76, nl: "2e klas.", fr: "2e classe." },
  { k: 2, s: 1, n: 76, nl: "2e klas met een stiltecoupé.", fr: "2e classe avec une voiture silence." },
  { k: 2, n: 76, nl: "2e klas.", fr: "2e classe." },
  { k: 2, n: 76, nl: "2e klas.", fr: "2e classe." },
  { k: 2, n: 84, nl: "2e klas, direct achter de cabine.", fr: "2e classe, juste derrière la cabine." }];
export const DIM = { W: 1.45, ZB: 0.62, H: 4.0, LE: 26.5, LM: 23.8, NOSE: 11.5, GAP: 0.9 };
/* Scharfenbergkoppeling Type 10 achter twee boegdeuren in de neus (ontwerp A, 31-12-2026): deurvlak x 0..DX, z ZL..ZH; koppelkop ingetrokken op IN, uitgeschoven op UIT;
   AF = afstand tussen de neuzen van twee gekoppelde stellen. Hoogte van de koppeling: HZ boven de spoorstaaf. */
export const KOP = { DX: 1.45, ZL: 0.74, ZH: 1.34, IN: 0.55, UIT: -0.38, HZ: 1.03, AF: 0.79 };

/* ---------------- model ---------------- */
export function buildNimbus(o) {
  o = o || {};
  const comp = o.comp || COMP, CARS = comp.length, { W, ZB, H, LE, LM, NOSE, GAP } = DIM;
  const C = { gold: [0.98, 0.72, 0.05], si: [0.80, 0.82, 0.86], si2: [0.90, 0.91, 0.93], roof: [0.70, 0.72, 0.76], navy: [0.08, 0.11, 0.20], glass: [0.05, 0.07, 0.11], cap: [0.03, 0.04, 0.07], red: [0.78, 0.06, 0.18], blue: [0.13, 0.22, 0.52], hole: [0.02, 0.025, 0.04] };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const dark = new THREE.MeshStandardMaterial({ color: 0x15181e, metalness: 0.3, roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x6c727c, metalness: 0.85, roughness: 0.35 });
  const g = new THREE.Group(), doors = [], pans = [], cars = [], kops = []; g.name = "Nimbus_TGV";
  /* neus van een kopwagen: twee boegdeuren (scharnier achter aan de zijkant), donkere nis en de Scharfenbergkoppeling Type 10 */
  const ringPt = (w, zb, zt, a) => { const c = Math.cos(a), s = Math.sin(a), ns = s > 0 ? 3.2 : 6, nc = 5.5, mid = (zb + zt) / 2, hh = (zt - zb) / 2; return [w * Math.sign(c) * Math.pow(Math.abs(c), 2 / nc), mid + hh * Math.sign(s) * Math.pow(Math.abs(s), 2 / ns)]; };
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.7, side: THREE.DoubleSide }); black.name = "HS_Nis";
  function patch(sd, k, mat, ci, L) {
    const N = 24, K = 30, pos = [], col = [], idx = [], X1 = KOP.DX + (k < 1 ? 0.1 : 0);
    for (let i = 0; i <= N; i++) { const x = (i / N) * X1, p = endProf(x);
      for (let q = 0; q <= K; q++) { const a = -Math.PI / 2 + (q / K) * Math.PI; let [y, z] = ringPt(p.w * k + (k === 1 ? 0.006 : 0), p.zb, p.zt, sd > 0 ? a : Math.PI - a);
        const zc = (p.zb + p.zt) / 2; z = zc + (z - zc) * (k === 1 ? 1 : 0.92); z = Math.min(KOP.ZH, Math.max(KOP.ZL, z)); pos.push(x, y, z);
        const c = body(x, y, z, p, L, true, ci, true); col.push(c[0], c[1], c[2]); } }
    for (let i = 0; i < N; i++) for (let q = 0; q < K; q++) { const a = i * (K + 1) + q, b = a + 1, c = a + K + 1, d = c + 1; sd > 0 ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
    const ci0 = pos.length / 3, p0 = endProf(0); pos.push(-0.004, 0, (p0.zb + p0.zt) / 2); const c0 = body(0, 0, (p0.zb + p0.zt) / 2, p0, L, true, ci, true); col.push(c0[0], c0[1], c0[2]);
    for (let q = 0; q < K; q++) sd > 0 ? idx.push(ci0, q + 1, q) : idx.push(ci0, q, q + 1);
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    return new THREE.Mesh(gg, mat);
  }
  const doorSkin = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.36, side: THREE.DoubleSide }); doorSkin.name = "HS_Boegdeur";
  function neus(car, ci, L) {
    const K = { doors: [], cp: null };
    const nis = new THREE.Group(); nis.name = car.name + "_Nis"; car.add(nis);
    [-1, 1].forEach((sd) => { const m = patch(sd, 0.86, black, ci, L); m.name = nis.name + "_" + (sd > 0 ? "L" : "R"); nis.add(m); });
    const pe = endProf(KOP.DX + 0.1), bk = new THREE.Mesh(new THREE.BoxGeometry(0.02, pe.w * 1.8, KOP.ZH - KOP.ZL), black); bk.position.set(KOP.DX + 0.1, 0, (KOP.ZL + KOP.ZH) / 2); bk.name = nis.name + "_Achter"; nis.add(bk);
    [-1, 1].forEach((sd) => { const piv = new THREE.Group(), p0 = endProf(KOP.DX); piv.name = car.name + "_Boegdeur_" + (sd > 0 ? "L" : "R"); piv.position.set(KOP.DX, sd * p0.w * 0.86, 0); car.add(piv);
      const d = patch(sd, 1, doorSkin, ci, L); d.name = piv.name + "_Paneel"; d.position.set(-KOP.DX, -sd * p0.w * 0.86, 0); piv.add(d); K.doors.push({ g: piv, sd }); });
    /* koppeling: trekstang, kop met kegel en trechter, luchtaansluitingen, elektrische koppeling eronder */
    const cm = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.2 }, o || {}));
    const kst = cm(0x8a9099, { metalness: 0.85, roughness: 0.32 }), kdk = cm(0x17191e, { roughness: 0.7 }), kbl = cm(0x0b0c0f, { roughness: 0.6 });
    kst.name = "HS_Koppelstaal"; kdk.name = "HS_Koppeldonker"; kbl.name = "HS_Koppelzwart";
    const cp = new THREE.Group(); cp.name = car.name + "_Koppeling"; cp.position.set(KOP.IN, 0, KOP.HZ); car.add(cp);
    const mk = (geo, mat, x, y, z, nm) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.name = cp.name + "_" + nm; cp.add(m); return m; };
    mk(new THREE.CylinderGeometry(0.07, 0.08, 1.5, 20).rotateZ(Math.PI / 2), kst, 0.95, 0, 0, "Trekstang");
    mk(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 20).rotateZ(Math.PI / 2), kdk, 1.6, 0, 0, "Veerbuffer");
    mk(new THREE.BoxGeometry(0.26, 0.34, 0.3), kst, 0.13, 0, 0, "Kop");
    mk(new THREE.BoxGeometry(0.03, 0.36, 0.32), kst, 0, 0, 0, "Stootvlak");
    mk(new THREE.ConeGeometry(0.07, 0.14, 24).rotateZ(Math.PI / 2), kst, -0.08, -0.085, 0.02, "Kegel");
    mk(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24).rotateZ(Math.PI / 2), kbl, -0.016, 0.085, 0.02, "Trechter");
    const rd = cm(0xc81e2e); rd.name = "HS_Luchtleiding"; [[-0.12, 0.1], [-0.12, -0.1]].forEach(([y, z], i) => mk(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 16).rotateZ(Math.PI / 2), rd, -0.016, y, z, "Lucht_" + (i + 1)));
    mk(new THREE.BoxGeometry(0.24, 0.3, 0.12), kdk, 0.1, 0, -0.23, "Elektrisch");
    const cu = cm(0xb87333, { metalness: 0.9, roughness: 0.3 }); cu.name = "HS_Contacten"; mk(new THREE.BoxGeometry(0.02, 0.24, 0.07), cu, -0.02, 0, -0.23, "Contacten");
    const ye = cm(0xffc917, { roughness: 0.45 }); ye.name = "HS_Geel"; mk(new THREE.BoxGeometry(0.012, 0.36, 0.03), ye, -0.005, 0, 0.165, "Markering");
    K.cp = cp; return K;
  }
  /* doorsnede: superellips, plat aan de zijkant, ronder op het dak; punten op gelijke afstand langs de omtrek */
  function ring(w, zb, zt, M) {
    const pts = [], mid = (zb + zt) / 2, hh = (zt - zb) / 2;
    for (let i = 0; i < M; i++) { const a = (i / M) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), ns = s > 0 ? 3.2 : 6, nc = 5.5;
      pts.push([w * Math.sign(c) * Math.pow(Math.abs(c), 2 / nc), mid + hh * Math.sign(s) * Math.pow(Math.abs(s), 2 / ns)]); }
    return pts;
  }
  function ringArc(w, zb, zt, K) {
    const d = ring(w, zb, zt, 720); d.push(d[0]); const cum = [0];
    for (let i = 1; i < d.length; i++) cum.push(cum[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    const T = cum[cum.length - 1], out = []; let j = 0;
    for (let k = 0; k < K; k++) { const s = (k / K) * T; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([d[j][0] + (d[j + 1][0] - d[j][0]) * f, d[j][1] + (d[j + 1][1] - d[j][1]) * f]); }
    return out;
  }
  /* een wagen als loft van doorsneden met een geschilderde textuur (scherpe randen); gelijke wagens delen hun textuur */
  const TEX = {};
  function loft(L, prof, colr, N, M, key) {
    const pos = [], uv = [], idx = [], R = M + 1;
    for (let i = 0; i <= N; i++) { const x = (i / N) * L, p = prof(x), r = ringArc(p.w, p.zb, p.zt, M);
      for (let j = 0; j <= M; j++) { const q = r[j % M]; pos.push(x, q[0], q[1]); uv.push(x / L, j / M); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * R + j, b = a + 1, c = a + R, d = c + 1; idx.push(a, b, c, b, d, c); }
    const cap = (i, flip) => { const x = (i / N) * L, p = prof(x), ci = pos.length / 3; pos.push(x, 0, (p.zb + p.zt) / 2); uv.push(x / L, 0.5);
      for (let j = 0; j < M; j++) { const a = i * R + j, b = a + 1; flip ? idx.push(ci, b, a) : idx.push(ci, a, b); } };
    cap(0, false); cap(N, true);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    if (!TEX[key]) {
      const TW = 2048, TH = 512, cv = document.createElement("canvas"); cv.width = TW; cv.height = TH; const cx = cv.getContext("2d"), im = cx.createImageData(TW, TH), D = im.data, gm = (v) => Math.pow(v, 1 / 2.2) * 255;
      for (let i = 0; i < TW; i++) { const x = ((i + 0.5) / TW) * L, p = prof(x), r = ringArc(p.w, p.zb, p.zt, TH);
        for (let j = 0; j < TH; j++) { const c = colr(x, r[j][0], r[j][1], p), o = ((TH - 1 - j) * TW + i) * 4; if (!c) { D[o + 3] = 0; continue; } D[o] = gm(c[0]); D[o + 1] = gm(c[1]); D[o + 2] = gm(c[2]); D[o + 3] = 255; } }
      cx.putImageData(im, 0, 0); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      TEX[key] = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.15, roughness: 0.36, envMapIntensity: 0.9, alphaTest: key[0] === "e" ? 0.5 : 0 });   /* kopwagen: gat voor de boegdeuren */
    }
    return new THREE.Mesh(geo, TEX[key]);
  }
  const ease = (t) => 1 - Math.pow(1 - t, 2.4);
  const endProf = (x) => { const t = Math.min(x / NOSE, 1);
    return { w: W * (0.16 + 0.84 * Math.sqrt(ease(t))), zb: ZB + (1 - t) * 0.22, zt: ZB + 0.55 + (H - ZB - 0.55) * Math.pow(Math.sin(t * Math.PI / 2), 1.15), t }; };
  const midProf = () => ({ w: W, zb: ZB, zt: H, t: 1 });
  /* deuren: twee per kant, vlak achter de kop of vlak bij de uiteinden */
  const doorX = (L, end) => [end ? [NOSE + 0.7, NOSE + 1.9] : [1.0, 2.1], [L - 2.1, L - 1.0]];
  const DZ = [1.25, 3.2];
  const body = (x, y, z, p, L, end, ci, dicht) => {
    const ay = Math.abs(y), side = ay > p.w * 0.82;
    if (end && !dicht && x < KOP.DX + 0.025 && z > KOP.ZL - 0.025 && z < KOP.ZH + 0.025) return x < KOP.DX && z > KOP.ZL && z < KOP.ZH ? null : C.hole;   /* boegdeuren: gat met naad */
    if (z < (end && x < NOSE ? 1.0 + 0.25 * p.t : 1.25)) return C.navy;                                            /* donkerblauwe onderrand */
    if (end && x < NOSE + 0.2) {                                                                                    /* neus: zilver met zwarte kap */
      const zc = p.zb + (p.zt - p.zb) * (0.66 - 0.1 * p.t);
      if (x > 4.2 && x < NOSE - 0.6 && z > zc) return C.cap;
      if (x > 4.2 && x < NOSE - 0.6 && z > zc - 0.12) return C.navy;
      return mix(C.si, C.si2, Math.min(1, (z - 1.0) / 2.5));
    }
    if (z > p.zt - 0.22) return C.roof;
    if (side && z < DZ[1] + 0.02 && doorX(L, end).some((d) => x > d[0] && x < d[1])) return C.hole;               /* deuropening (paneel ligt erop) */
    const u = end ? x - 0.42 * (z - ZB) : -99;
    if (end && u > NOSE + 3.4 && u < NOSE + 5.6 && z < p.zt - 0.35) return C.red;                                    /* schuin rood blok */
    if (end && u >= NOSE + 5.6 && x < L - 0.3 && z < 3.35) { const q = (x - NOSE - 2.4) % 2.25; return side && z > 2.0 && z < 2.85 && q < 1.83 && x < L - 2.6 ? C.glass : C.blue; }
    const x0 = end ? NOSE + 2.4 : 2.6, bis = ci.b && x > L * 0.42;
    if (side && x > x0 && x < L - 2.6) {
      const pitch = bis ? 2.6 : ci.k === 1 ? 2.25 : 1.9, win = bis ? 2.25 : pitch - 0.42, q = (x - x0) % pitch;
      if (z > 2.0 && z < 2.85 && q < win) return C.glass;                                                            /* losse ramen */
      if (ci.k === 1 && z > 3.0 && z < 3.1) return C.gold;                                                           /* 1e klas: gele lijn */
    }
    return mix(C.si, C.si2, Math.min(1, (z - 1.2) / 2.5));
  };
  function decal(w, h, draw) { const c = document.createElement("canvas"); c.width = 512; c.height = Math.max(8, Math.round(512 * h / w)); draw(c.getContext("2d"), c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness: 0.2, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -4 })); }
  const logoDraw = (x, cw, ch) => { const s = ch / 30; x.save(); x.scale(s, s); [["M10 2h12L14 28H2z", "#ff4136"], ["M24 2h12l-8 26H16z", "#4d7cff"], ["M38 2h8l-8 26h-8z", "#a5a8ab"]].forEach(([d, f]) => { x.fillStyle = f; x.fill(new Path2D(d)); }); x.restore(); };
  const rr = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const doorMat = (() => { const m = decal(1.1, 1.95, (x, cw, ch) => { x.fillStyle = "#d6d9de"; x.fillRect(0, 0, cw, ch); x.fillStyle = "#0e131c"; rr(x, cw * 0.18, ch * 0.2, cw * 0.64, ch * 0.36, 26); x.fill();
    x.fillStyle = "#1b2540"; x.fillRect(0, ch * 0.9, cw, ch * 0.1); x.strokeStyle = "#9aa1ab"; x.lineWidth = 6; x.strokeRect(3, 3, cw - 6, ch - 6); }).material; m.transparent = false; m.polygonOffset = false; return m; })();
  let off = 0, nb = 0;
  for (let k = 0; k < CARS; k++) {
    const end = k === 0 || k === CARS - 1, L = end ? LE : LM, flip = k === CARS - 1 && k > 0, ci = comp[k];
    const key = (end ? "e" : "m") + ci.k + (ci.b ? "b" : "") + (ci.s ? "s" : "");
    const car = new THREE.Group(); car.name = "Rijtuig_" + (k + 1); car.add(end ? loft(L, endProf, (x, y, z, p) => body(x, y, z, p, L, true, ci), 160, 96, key) : loft(L, midProf, (x, y, z, p) => body(x, y, z, p, L, false, ci), 60, 96, key));
    const place = (d, x, sd, z, prof) => { const p = (prof || midProf)(x); d.position.set(x, sd * (p.w + 0.015), z); d.up.set(0, 0, 1); d.lookAt(x, sd * 10, z); car.add(d); return d; };
    car.children[0].name = car.name + "_Bak";
    const pf = end ? endProf : midProf;
    if (end) {
      const lm = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0x8cc8ff, emissiveIntensity: 2.2 });
      [-1, 1].forEach((sd) => { const pts = []; for (let i = 0; i <= 9; i++) { const x = 1.6 + i * 0.22, p = endProf(x), z = p.zb + (p.zt - p.zb) * (0.42 + i * 0.008); pts.push(new THREE.Vector3(x, sd * (p.w + 0.01), z)); }
        car.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.045, 6), lm));
        place(decal(1.9, 0.8, logoDraw), NOSE - 2.6, sd, 2.55, endProf);
        place(decal(2.6, 0.5, (x, cw, ch) => { x.fillStyle = "#fff"; x.font = "500 " + ch * 0.62 + "px Outfit, sans-serif"; x.textBaseline = "middle"; x.fillText("Nimbus TGV", cw * 0.04, ch * 0.55); }), NOSE + 5.6, sd, 1.62, endProf); });
    }
    /* rijtuignummer en klasse boven de deuren, bistro- en stiltebord */
    const plate = (txt, bg, fg) => decal(0.55, 0.55, (x, cw, ch) => { x.fillStyle = bg; rr(x, 4, 4, cw - 8, ch - 8, 60); x.fill(); x.fillStyle = fg; x.font = "700 " + ch * 0.6 + "px Outfit, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, cw / 2, ch * 0.54); });
    const sign = (txt, w, col) => decal(w, 0.46, (x, cw, ch) => { x.fillStyle = "#1b2540"; rr(x, 0, 0, cw, ch, 18); x.fill(); x.fillStyle = col; x.font = "700 " + ch * 0.56 + "px Outfit, sans-serif"; x.textBaseline = "middle"; x.fillText(txt, cw * 0.07, ch * 0.55); });
    [-1, 1].forEach((sd) => {
      doorX(L, end).forEach((d, di) => { const c = (d[0] + d[1]) / 2, inward = di === 0 ? 1 : -1;
        place(plate(ci.k === 1 ? "1" : "2", ci.k === 1 ? "#ffc917" : "#eef3fc", "#0b1020"), c + inward * 0.95, sd, 3.5, pf);
        place(plate(String(k + 1), "#1b2540", "#ffffff"), c + inward * 1.55, sd, 3.5, pf);
        /* deurpaneel: schuift eerst iets naar buiten en dan opzij (naar het midden van het rijtuig) */
        const dp = new THREE.Mesh(new THREE.BoxGeometry(d[1] - d[0] + 0.04, 0.05, DZ[1] - DZ[0] + 0.04), [steel, steel, doorMat, doorMat, steel, steel]);
        const y0 = sd * (pf(c).w + 0.01); dp.position.set(c, y0, (DZ[0] + DZ[1]) / 2); dp.name = car.name + "_Deur_" + (di + 1) + (sd > 0 ? "L" : "R"); car.add(dp);
        doors.push({ m: dp, x0: c, y0, sd, dir: inward, t: 0 }); });
      if (ci.b) place(sign("☕ Bistro", 2.4, "#ffc917"), L * 0.68, sd, 3.45, pf);
      if (ci.s) place(sign("🤫 Stiltecoupé", 2.8, "#cfe0ff"), L * 0.5, sd, 3.45, pf);
    });
    if (k === 1 || k === CARS - 2) { /* stroomafnemers (twee per stel), beweegbaar */
      const pg = new THREE.Group(), base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.18), dark); base.position.z = 0.09; pg.add(base);
      [-0.5, 0.5].forEach((yy) => { const iso = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), dark); iso.rotation.x = Math.PI / 2; iso.position.set(-0.6, yy, 0.3); pg.add(iso); });
      const arm = (l, t) => { const gg = new THREE.BoxGeometry(l, t, t); gg.translate(l / 2, 0, 0); return new THREE.Mesh(gg, steel); };
      const a1 = arm(1.5, 0.08), a2 = arm(1.4, 0.06), head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.07), steel), horns = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.04), steel);
      pg.add(a1, a2, head, horns); pg.position.set(L * 0.62, 0, H - 0.04); car.add(pg);
      pg.name = "Stroomafnemer_" + (pans.length + 1); base.name = pg.name + "_Voet"; a1.name = pg.name + "_Onderarm"; a2.name = pg.name + "_Bovenarm"; head.name = pg.name + "_Sleepstuk"; horns.name = pg.name + "_Hoorns";
      pans.push({ g: pg, a1, a2, head, horns, t: 0, px: -0.6, pz: 0.32 });
    }
    if (end) kops.push(neus(car, ci, L));
    if (flip) { car.rotation.z = Math.PI; car.position.x = off + L; } else car.position.x = off;
    car.userData = { nr: k + 1, ci, x0: off, L };
    g.add(car); cars.push(car);
    /* draaistellen (Jacobs, tussen de wagens) en wielen */
    const bog = (x) => { const b = new THREE.Group(), fr = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.2, 0.45), dark); fr.position.z = 0.62; b.add(fr);
      [-1.25, 1.25].forEach((dx) => [-0.75, 0.75].forEach((dy) => { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 28), steel); wh.position.set(dx, dy, 0.46); b.add(wh); }));
      b.position.x = x; b.name = "Draaistel_" + (++nb); g.add(b); };
    if (k === 0) bog(off + NOSE - 1.0);
    if (k < CARS - 1) { bog(off + L + GAP / 2); const gw = new THREE.Mesh(new THREE.BoxGeometry(GAP + 0.2, 2.5, 2.9), dark); gw.position.set(off + L + GAP / 2, 0, 2.35); gw.name = "Balg_" + (k + 1); g.add(gw); }
    if (k === CARS - 1 && k > 0) bog(off + L - NOSE + 1.0);
    off += L + GAP;
  }
  g.userData = { length: off - GAP, doors, pans, cars, kops, comp, dim: DIM, endProf };
  setPan(g, 0); setDoors(g, 0); setKop(g, 0);
  return g;
}
/* stand van de stroomafnemers: 0 = neer, 1 = tegen de rijdraad */
export function setPan(g, a) {
  g.userData.pans.forEach((p) => { p.t = a;
    const t1 = 0.06 + (0.45 - 0.06) * a, t2 = 0.05 + (0.5 - 0.05) * a, l1 = 1.5, l2 = 1.4;
    p.a1.position.set(p.px, 0, p.pz); p.a1.rotation.set(0, -t1, 0);
    const kx = p.px + l1 * Math.cos(t1), kz = p.pz + l1 * Math.sin(t1);
    p.a2.position.set(kx, 0, kz); p.a2.rotation.set(0, -(Math.PI - t2), 0);
    const hx = kx - l2 * Math.cos(t2), hz = kz + l2 * Math.sin(t2); p.head.position.set(hx, 0, hz); p.horns.position.set(hx, 0, hz + 0.05); });
}
/* koppeling: 0 = boegdeuren dicht en koppeling ingetrokken, 1 = deuren open en koppeling uitgeschoven (eerst de deuren, dan de koppeling) */
export function setKop(g, a) {
  const cl = (v) => Math.max(0, Math.min(1, v)), d = cl(a / 0.55), c = cl((a - 0.45) / 0.55);
  (g.userData.kops || []).forEach((k) => { k.t = a; k.doors.forEach((x) => { x.g.rotation.z = -x.sd * 1.45 * d; }); k.cp.position.x = KOP.IN + (KOP.UIT - KOP.IN) * c; });
}
/* stand van de deuren: 0 = dicht, 1 = open */
export function setDoors(g, a) {
  g.userData.doors.forEach((d) => { d.t = a; const out = Math.min(1, a / 0.3), side = Math.max(0, (a - 0.3) / 0.7);
    d.m.position.x = d.x0 + d.dir * 1.12 * side; d.m.position.y = d.y0 + d.sd * 0.11 * out; });
}
export function buildTrack(len, x0) {
  const t = new THREE.Group(), rail = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.3 }), sl = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.9 }), bal = new THREE.MeshStandardMaterial({ color: 0x5b5752, roughness: 1 });
  [-0.7175, 0.7175].forEach((y) => { const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.16), rail); r.position.set(x0 + len / 2, y, 0.08); t.add(r); });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 2.6, 0.16), sl, Math.floor(len / 0.6)), m = new THREE.Matrix4();
  for (let i = 0; i < im.count; i++) { m.makeTranslation(x0 + i * 0.6, 0, -0.06); im.setMatrixAt(i, m); } t.add(im);
  const b = new THREE.Mesh(new THREE.BoxGeometry(len, 4.4, 0.3), bal); b.position.set(x0 + len / 2, 0, -0.28); t.add(b);
  return t;
}

/* ---------------- viewer (ontwerp A: studio met draaiplateau) ---------------- */
export function mount(el, opt) {
  opt = opt || {}; const T = opt.T || ((nl) => nl), fr = () => !!(opt.fr && opt.fr()), RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.classList.add("n3d"); el.innerHTML = '<div class="n3dc"></div><div class="n3dld" role="status">' + T("3D-model wordt gebouwd…", "Construction du modèle 3D…") + "</div>";
  const box = el.firstChild, ld = el.lastChild;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opt.keep });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  box.appendChild(r.domElement); r.domElement.setAttribute("aria-label", "Nimbus TGV in 3D"); r.domElement.setAttribute("role", "img");
  const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 1200); cam.up.set(0, 0, 1);
  const S = { kop: 0, kopT: 0, pan: 0, panT: 0, door: 0, doorT: 0, spin: !RM, sel: 0, ready: false, frames: 0, inside: "", busy: false };
  const G = new THREE.Group(); sc.add(G);
  const t = buildNimbus(), L = t.userData.length; t.position.x = -L / 2; G.add(t); G.add(buildTrack(L + 12, -L / 2 - 6));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(L / 2 + 10, L / 2 + 10, 0.5, 160), new THREE.MeshStandardMaterial({ color: 0x0e1a38, metalness: 0.6, roughness: 0.35 })); disc.rotation.x = Math.PI / 2; disc.position.z = -0.7; G.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(L / 2 + 10, 0.2, 8, 240), new THREE.MeshStandardMaterial({ color: 0x4d7cff, emissive: 0x4d7cff, emissiveIntensity: 1.5 })); ring.position.z = -0.45; G.add(ring);
  const key = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); sc.add(l); };
  key(0xffffff, 2.2, -20, -30, 34); key(0x9fb8ff, 1.0, 30, 25, 12); sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x101830, 0.9));
  const ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.49; ctl.minDistance = 8; ctl.maxDistance = 320; ctl.target.set(-20, 6, -4);
  cam.position.set(-150, -78, 30); ctl.update();
  ctl.addEventListener("start", () => { S.spin = false; ui(); fly = null; });
  /* knoppen en rijtuigstrook */
  const bar = document.createElement("div"); bar.className = "n3db"; el.appendChild(bar);
  const strip = document.createElement("div"); strip.className = "n3ds"; el.appendChild(strip);
  const info = document.createElement("div"); info.className = "n3di"; info.hidden = true; info.setAttribute("aria-live", "polite"); el.appendChild(info);
  const lb = document.createElement("div"); lb.className = "n3dlb"; lb.hidden = true; el.appendChild(lb);
  function ui() {
    const dr = ["door", S.doorT > 0.5, T("Deuren", "Portes") + (S.doorT > 0.5 ? " · " + T("dicht", "fermer") : " · " + T("open", "ouvrir"))], fsb = ["fs", false, "⛶ " + T("Volledig scherm", "Plein écran")];
    bar.innerHTML = (S.busy ? [["", false, T("Interieur wordt gebouwd…", "Construction de l’intérieur…")]] : S.inside ? [["out", false, "← " + T("Buiten", "Extérieur")], ["in", S.inside === "in", T("Interieur", "Intérieur")], ["cab", S.inside === "cab", T("Cabine", "Cabine")], dr, ["foto", false, T("Foto", "Photo")], fsb]
      : [["spin", S.spin, "⟲ " + T("Draaien", "Rotation")], ["pan", S.panT > 0.5, T("Stroomafnemers", "Pantographes") + (S.panT > 0.5 ? " ▼" : " ▲")], dr, ["kop", S.kopT > 0.5, T("Koppeling", "Attelage")], ["in", false, T("Binnenkijken", "Voir l’intérieur")], ["cab", false, T("Cabine", "Cabine")], fsb])
      .map((b) => '<button type="button" data-a="' + b[0] + '"' + (b[0] ? "" : " disabled") + ' aria-pressed="' + (/^(fs|foto|out|)$/.test(b[0]) ? "false" : !!b[1]) + '"' + (b[1] ? ' class="on"' : "") + ">" + b[2] + "</button>").join("");
    strip.innerHTML = COMP.map((c, i) => '<button type="button" data-car="' + (i + 1) + '" aria-pressed="' + (S.sel === i + 1) + '" class="' + (c.k === 1 ? "k1" : "k2") + (S.sel === i + 1 ? " on" : "") + (i === 0 ? " e0" : i === COMP.length - 1 ? " e1" : "") + '"><b>' + (i + 1) + "</b><span>" +
      (c.k === 1 ? T("1e", "1re") : T("2e", "2e")) + (c.b ? " · bistro" : c.s ? " · " + T("stilte", "silence") : "") + "</span></button>").join("");
    if (S.sel && !S.inside) { const c = COMP[S.sel - 1];
      info.hidden = false; info.innerHTML = '<div class="n3dk">' + T("RIJTUIG ", "VOITURE ") + S.sel + '</div><div class="n3dh">' + (c.k === 1 ? T("1e klas", "1re classe") : T("2e klas", "2e classe")) + (c.b ? " · bistro" : c.s ? " · " + T("stiltecoupé", "voiture silence") : "") + "</div><p>" +
        T(c.n + " zitplaatsen.", c.n + " places assises.") + " " + T(c.nl, c.fr) + '</p><div class="n3dn"><button type="button" data-car="' + (S.sel > 1 ? S.sel - 1 : 0) + '"' + (S.sel > 1 ? "" : " disabled") + ">← " + (S.sel - 1 || "") + '</button><button type="button" data-car="0">' + T("Hele stel", "Rame entière") + '</button><button type="button" data-car="' + (S.sel < 8 ? S.sel + 1 : 0) + '"' + (S.sel < 8 ? "" : " disabled") + ">" + (S.sel < 8 ? S.sel + 1 : "") + " →</button></div>"; }
    else info.hidden = true;
  }
  /* camera vliegt naar een rijtuig (zijaanzicht) of terug naar het hele stel */
  let fly = null;
  function go(n) {
    if (S.inside && n) return enter("in", n);
    if (S.inside) leave();
    S.sel = n; S.spin = false; ui();
    let tp, tt;
    if (!n) { G.rotation.z = 0; tt = new THREE.Vector3(-20, 6, -4); tp = new THREE.Vector3(-150, -78, 30); }
    else { const c = t.userData.cars[n - 1], xc = -L / 2 + c.userData.x0 + c.userData.L / 2, ca = Math.cos(G.rotation.z), sa = Math.sin(G.rotation.z);
      const w = (x, y, z) => new THREE.Vector3(x * ca - y * sa, x * sa + y * ca, z); tt = w(xc, 0, 2.2); tp = w(xc - 9, -30, 7.5); }
    if (RM) { cam.position.copy(tp); ctl.target.copy(tt); ctl.update(); return; }
    fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: tp, t1: tt, s: performance.now() };
  }
  el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || !el.contains(b)) return;
    if (b.dataset.car != null) return go(+b.dataset.car);
    const a = b.dataset.a;
    if (a === "spin") { S.spin = !S.spin; if (S.spin) { S.sel = 0; } ui(); }
    else if (a === "pan") { S.panT = S.panT > 0.5 ? 0 : 1; ui(); }
    else if (a === "door") { S.doorT = S.doorT > 0.5 ? 0 : 1; ui(); }
    else if (a === "kop") { S.kopT = S.kopT > 0.5 ? 0 : 1; if (S.kopT) neusZicht(); ui(); }
    else if (a === "fs") { const f = document.fullscreenElement; f ? document.exitFullscreen() : el.requestFullscreen && el.requestFullscreen().catch(() => {}); }
    else if (a === "in") enter("in", S.inside === "in" ? S.sel : S.sel || 4);
    else if (a === "cab") enter("cab", 1);
    else if (a === "out") go(0);
    else if (a === "foto") { lb.hidden = false; lb.innerHTML = '<figure><img src="images/nimbus-tgv-2.jpg" alt=""><figcaption>' + T("Impressie van het interieur (2e klas)", "Impression de l’intérieur (2e classe)") + '</figcaption></figure><button type="button" class="n3dx" aria-label="' + (fr() ? "Fermer" : "Sluiten") + '">✕</button>'; lb.querySelector("button").focus(); }
    else if (b.classList.contains("n3dx")) { lb.hidden = true; }
  });
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target.closest(".n3dx")) lb.hidden = true; });
  el.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) { lb.hidden = true; e.stopPropagation(); } });
  /* camera naar de neus van rijtuig 1 (voor de koppeling) */
  function neusZicht() {
    S.sel = 0; S.spin = false; G.updateMatrixWorld(true); const c = t.userData.cars[0], tt = c.localToWorld(new THREE.Vector3(0.4, 0, 1.1)), tp = c.localToWorld(new THREE.Vector3(-7.5, -6.5, 2.6));
    if (RM) { cam.position.copy(tp); ctl.target.copy(tt); ctl.update(); return; } fly = { p0: cam.position.clone(), t0: ctl.target.clone(), p1: tp, t1: tt, s: performance.now() };
  }
  /* naar binnen: interieur (rijtuig n) of cabine; het interieur wordt pas gebouwd als je het voor het eerst opent */
  const lamp = new THREE.PointLight(0xfff4e0, 0, 14, 1.4); sc.add(lamp);
  let BIN = null;
  async function enter(kind, n) {
    if (S.busy) return;
    if (!BIN) { S.busy = true; ui(); await new Promise((r2) => setTimeout(r2, 30));
      try { BIN = await import("./hs-nimbus-binnen.js?v=20261231d"); BIN.addBinnen(t); } catch (e) { S.busy = false; BIN = null; ui(); return; } S.busy = false; }
    S.inside = kind; S.sel = n; S.spin = false; fly = null; G.rotation.z = 0; G.updateMatrixWorld(true);
    const car = t.userData.cars[n - 1], { NOSE } = DIM, end = n === 1 || n === COMP.length;
    let eye, look;
    if (kind === "cab") { eye = t.getObjectByName("Rijtuig_1_Cabine").userData.eye.clone(); look = new THREE.Vector3(-1, 0, -0.12); }
    else { const xa = end ? NOSE + 2.4 : 2.4, ais = COMP[n - 1].k === 1 ? 0.27 : 0; eye = new THREE.Vector3(xa + 0.25, ais, 1.25 + 1.58); look = new THREE.Vector3(1, 0, -0.18); }
    const w = car.localToWorld(eye.clone()), d = car.localToWorld(eye.clone().add(look)).sub(w).normalize();
    cam.fov = 70; cam.near = 0.03; cam.updateProjectionMatrix(); cam.position.copy(w); ctl.target.copy(w).addScaledVector(d, 0.3);
    Object.assign(ctl, { minDistance: 0.3, maxDistance: 0.3, enablePan: false, enableZoom: false, minPolarAngle: Math.PI * 0.18, maxPolarAngle: Math.PI * 0.82, rotateSpeed: -0.35 });
    ctl.update(); lamp.intensity = 7; ui();
  }
  function leave() {
    S.inside = ""; lamp.intensity = 0; cam.fov = 32; cam.near = 0.1; cam.updateProjectionMatrix();
    Object.assign(ctl, { minDistance: 8, maxDistance: 320, enablePan: true, enableZoom: true, minPolarAngle: 0, maxPolarAngle: Math.PI * 0.49, rotateSpeed: 1 });
  }
  /* tikken op een rijtuig in beeld */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let down = null;
  r.domElement.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  r.domElement.addEventListener("pointerup", (e) => { if (S.inside || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const b = r.domElement.getBoundingClientRect();
    pt.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(pt, cam);
    const h = ray.intersectObjects(t.userData.cars, true)[0]; if (!h) return; let o = h.object; while (o && !(o.userData && o.userData.nr)) o = o.parent; if (o) go(o.userData.nr); });
  /* grootte en tekenen; alleen tekenen als hij in beeld is */
  let vis = true, raf = 0;
  const size = () => { const w = box.clientWidth || 800, h = box.clientHeight || 480; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(box); size();
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { vis = es[0].isIntersecting; if (vis && !raf) loop(); }).observe(el);
  let last = performance.now();
  function loop() {
    raf = 0; if (!vis) return; const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
    const k = RM ? 1 : dt / 1.6;
    if (S.pan !== S.panT) { S.pan = S.panT > S.pan ? Math.min(S.panT, S.pan + k) : Math.max(S.panT, S.pan - k); setPan(t, smooth(S.pan)); }
    if (S.kop !== S.kopT) { S.kop = S.kopT > S.kop ? Math.min(S.kopT, S.kop + k * 0.6) : Math.max(S.kopT, S.kop - k * 0.6); setKop(t, smooth(S.kop)); }
    if (S.door !== S.doorT) { S.door = S.doorT > S.door ? Math.min(S.doorT, S.door + k * 1.3) : Math.max(S.doorT, S.door - k * 1.3); setDoors(t, smooth(S.door)); }
    if (S.spin) G.rotation.z += dt * 0.12;
    if (fly) { const f = Math.min(1, (now - fly.s) / 1100), e = smooth(f); cam.position.lerpVectors(fly.p0, fly.p1, e); ctl.target.lerpVectors(fly.t0, fly.t1, e); if (f >= 1) fly = null; }
    if (S.inside) lamp.position.copy(cam.position); ctl.update(); r.render(sc, cam); S.frames++;
    if (!S.ready) { S.ready = true; ld.remove(); el.dispatchEvent(new CustomEvent("n3dready")); }
    raf = requestAnimationFrame(loop);
  }
  const smooth = (x) => x * x * (3 - 2 * x);
  ui(); loop();
  el.n3d = { S, model: t, go, enter, state: () => ({ kop: S.kop, kopX: t.userData.kops[0].cp.position.x, inside: S.inside, busy: S.busy, pan: S.pan, door: S.door, sel: S.sel, spin: S.spin, ready: S.ready, frames: S.frames, panZ: t.userData.pans[0].head.position.z, doorX: t.userData.doors[0].m.position.x - t.userData.doors[0].x0 }) };
  return el.n3d;
}
