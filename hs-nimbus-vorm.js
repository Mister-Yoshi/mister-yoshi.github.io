/* Nimbus TGV versie 2 – vormen, kleuren en onderdelen (ES-module, three.js uit lib/three). Gebruikt door hs-nimbus3d.js (buitenkant, viewer) en hs-nimbus-binnen.js.
   Neus, zwarte kap, koplampen en strepen naar images/nimbus-tgv.jpg. Assen: x = lengte (neus op 0), y = breedte, z = hoogte boven de spoorstaaf, in meters. */
import * as THREE from "./lib/three/three.module.min.js";
export { THREE };
const V3 = THREE.Vector3, P = Math.PI;
/* ---------- hulpjes ---------- */
export const curve = (pts) => { const n = pts.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h * m[i + 1]; }; };
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const mat = (c, o, n) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.05 }, o || {})); if (n) m.name = "HS_" + n; return m; };
export const tex = (w, h, f, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); } return t; };
let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
export const mk = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
export const box = (a, b, c, m, x, y, z, p) => mk(new THREE.BoxGeometry(a, b, c), m, x, y, z, p);
/* zachte vorm (superellipsoïde): kussens, handvatten, knoppen */
export const soft = (a, b, c, e = 0.35, n = 8) => { const g = new THREE.SphereGeometry(1, n * 2, n), q = g.attributes.position, s = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), r = Math.hypot(x, z) || 1e-6; const cx = s(x / r), cz = s(z / r), cr = s(r); q.setXYZ(i, cx * cr * a / 2, cz * cr * b / 2, s(y) * c / 2); }
  g.computeVertexNormals(); return g; };
const rr = (w, h, r, cx = 0, cy = 0, K = THREE.Shape) => { const s = new K(), x = cx - w / 2, y = cy - h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const logo = (x, s, a, b) => { x.save(); x.translate(a, b); x.scale(s, s); [["M10 2h12L14 28H2z", "#ff4136"], ["M24 2h12l-8 26H16z", "#4d7cff"], ["M38 2h8l-8 26h-8z", "#a5a8ab"]].forEach(([d, f]) => { x.fillStyle = f; x.fill(new Path2D(d)); }); x.restore(); };
export const plane = (w, h, m, pos, nrm, p, up) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), g = new THREE.Object3D(); g.up.copy(up || new V3(0, 0, 1)); g.position.copy(pos); g.lookAt(pos.clone().add(nrm)); o.position.copy(pos); o.quaternion.copy(g.quaternion); p.add(o); return o; };
const inPoly = (x, y, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
const inRR = (x, y, cx, cy, w, h, r) => { const a = Math.abs(x - cx) - w / 2 + r, b = Math.abs(y - cy) - h / 2 + r; return a < r && b < r && (a < 0 || b < 0 || a * a + b * b < r * r); };

/* ---------- maten ---------- */
export const D = { LE: 26.5, LM: 23.8, GAP: 0.9, NOSE: 9, CAP: 1.25, FL: 1.25 };
const fT = curve([[0, 1.0], [0.02, 1.17], [0.12, 1.42], [0.45, 1.72], [1.2, 2.07], [2.2, 2.42], [3.4, 2.86], [4.8, 3.33], [6.2, 3.7], [7.6, 3.92], [9, 4]]);
const fW = curve([[0, 0.03], [0.02, 0.27], [0.1, 0.58], [0.4, 0.9], [1.2, 1.18], [2.2, 1.33], [3.6, 1.42], [5.5, 1.45], [9, 1.45]]);
const fB = curve([[0, 0.95], [0.02, 0.75], [0.12, 0.56], [0.5, 0.42], [1.4, 0.34], [9, 0.32]]);
export const prof = (x) => ({ w: fW(x), zt: fT(x), zb: fB(x) });
export const EYE = new V3(5.9, 0, 2.95);
export const ruit = (x, y, z) => { const d = EYE.x - x; if (d < 0.35) return -1; const u = y / d / 1.25, v = ((z - EYE.z) / d - 0.1 + 0.08 * u * u) / 0.25; return 1 - Math.pow(Math.pow(Math.abs(u), 2.5) + Math.pow(Math.abs(v), 2.5), 0.4); };
const pt = (p, a, k = 0) => { const c = Math.cos(a), s = Math.sin(a), ns = s > 0 ? 3 : 7, mid = (p.zb + p.zt) / 2 - 0.05, hh = s > 0 ? p.zt - mid : mid - p.zb; return [(p.w - k) * Math.sign(c) * Math.pow(Math.abs(c), 2 / 5.5), mid + (hh - k) * Math.sign(s) * Math.pow(Math.abs(s), 2 / ns)]; };
const arc = (p, K, k = 0) => { const d = []; for (let i = 0; i <= 720; i++) d.push(pt(p, (i / 720) * 2 * P - P / 2, k)); const c = [0]; for (let i = 1; i < d.length; i++) c.push(c[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
  const T = c[720], o = []; let m = 0; for (let q = 0; q <= K; q++) { const t = (q / K) * T; while (m < 719 && c[m + 1] < t) m++; const f = (t - c[m]) / (c[m + 1] - c[m] || 1); o.push([d[m][0] + (d[m + 1][0] - d[m][0]) * f, d[m][1] + (d[m + 1][1] - d[m][1]) * f]); } return o; };

/* textuur van de bak: paint(x, y, z) geeft [kleur, ruwheid, 0, metaal], "glas" (raam of deuropening: half doorzichtig opgeslagen, gaat pas open als het interieur er is) of null (altijd open) */
export const DICHT = 0.18, OPEN = 0.62;
export function bakhuid(L, pf, sx, paint, TW, TH, x0 = 0, k = 0) {
  const c = document.createElement("canvas"), e = document.createElement("canvas"); c.width = e.width = TW; c.height = e.height = TH; const q = c.getContext("2d"), p2 = e.getContext("2d"), A = q.createImageData(TW, TH), B = p2.createImageData(TW, TH), I = A.data, J = B.data; let last = null, r = null;
  for (let i = 0; i < TW; i++) { const x = x0 + sx((i + 0.5) / TW) * (L - x0), p = pf(x), sl = p.w + "|" + p.zt + "|" + p.zb; if (sl !== last) { r = arc(p, TH, k); last = sl; }
    for (let j = 0; j < TH; j++) { const v = paint(x, r[j][0], r[j][1]), o = ((TH - 1 - j) * TW + i) * 4; if (!v) continue;
      if (v === "glas") { I[o] = 9; I[o + 1] = 11; I[o + 2] = 16; I[o + 3] = 92; J[o + 1] = 20; J[o + 3] = 255; continue; }
      I[o] = v[0][0]; I[o + 1] = v[0][1]; I[o + 2] = v[0][2]; I[o + 3] = v[4] == null ? 255 : v[4] * 255; J[o + 1] = v[1] * 255; J[o + 2] = (v[3] || 0) * 255; J[o + 3] = 255; } }
  q.putImageData(A, 0, 0); p2.putImageData(B, 0, 0);
  const z = document.createElement("canvas"); z.width = TW; z.height = TH; const y = z.getContext("2d"); y.filter = "blur(0.7px)"; y.drawImage(c, 0, 0);          /* zachte randen tegen kartels */
  const h = document.createElement("canvas"); h.width = TW / 2; h.height = TH / 2; h.getContext("2d").drawImage(e, 0, 0, TW / 2, TH / 2);
  const T = (v, s) => { const t = new THREE.CanvasTexture(v); if (s) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, mr = T(h);
  return new THREE.MeshStandardMaterial({ map: T(z, 1), roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, alphaTest: DICHT });
}
/* loft langs x; u = rijen (0..1) via sx; half: alleen y > 0 of y < 0; inw: zichtbaar van binnen */
export function loft(L, pf, sx, us, M, o = {}) {
  const x0 = o.x0 || 0, k = o.k || 0, pos = [], uv = [], idx = [], R = M + 1, N = us.length - 1;
  us.forEach((u) => { const x = x0 + sx(u) * (L - x0), r = arc(pf(x), M, k); for (let j = 0; j <= M; j++) { pos.push(x, r[j][0], r[j][1]); uv.push(u, j / M); } });
  const j0 = o.half < 0 ? M / 2 : 0, j1 = o.half > 0 ? M / 2 : M;
  for (let i = 0; i < N; i++) for (let j = j0; j < j1; j++) { const a = i * R + j, b = a + 1, c = a + R, d = c + 1; o.inw ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  (o.eind || []).forEach((i) => { const u = us[i ? N : 0], x = x0 + sx(u) * (L - x0), p = pf(x), ci = pos.length / 3; pos.push(x, 0, (p.zb + p.zt) / 2); uv.push(u, 0.02); for (let j = j0; j < j1; j++) { const a = (i ? N : 0) * R + j; (i > 0) !== !!o.inw ? idx.push(ci, a + 1, a) : idx.push(ci, a, a + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (!o.half) { const nn = g.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * R, b = a + M, v = new V3(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize(); nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}
export const yAt = (x, z) => { const p = prof(x), mid = (p.zb + p.zt) / 2 - 0.05, up = z > mid, hh = up ? p.zt - mid : mid - p.zb, s = Math.pow(Math.min(1, Math.abs(z - mid) / hh), (up ? 3 : 7) / 2); return p.w * Math.pow(Math.sqrt(Math.max(0, 1 - s * s)), 2 / 5.5); };
/* gebogen plaat op de zijkant tussen f(s,t) = [x, z]; oorsprong o */
export function plaat(f, nx, nz, sd, off, o = [0, 0, 0], recht = false) {   /* recht: middenrijtuig, overal de volle doorsnede */
  const pos = [], uv = [], idx = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const [x, z] = f(i / nx, j / nz); pos.push(x - o[0], sd * (yAt(recht ? 20 : x, z) + off) - o[1], z - o[2]); uv.push(sd > 0 ? 1 - i / nx : i / nx, j / nz); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; sd > 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
export const rechthoek = (x0, x1, z0, z1) => (s, t) => [x0 + s * (x1 - x0), z0 + t * (z1 - z0)];
/* naamloze meshes in een groep samenvoegen tot één mesh per materiaal; meshes met een naam blijven los */
export function samen(g, naam) { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), bij = new Map(), weg = [];
  g.traverse((o) => { if (!o.isMesh || o.name || Array.isArray(o.material)) return; const l = bij.get(o.material) || []; const m = inv.clone().multiply(o.matrixWorld); if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { const q = new THREE.Matrix4(); o.getMatrixAt(i, q); l.push([o.geometry, m.clone().multiply(q)]); } else l.push([o.geometry, m]); bij.set(o.material, l); weg.push(o); });
  weg.forEach((o) => o.removeFromParent()); let k = 0;
  bij.forEach((l, mt) => { let nv = 0, ni = 0; l.forEach(([q]) => { nv += q.attributes.position.count; ni += q.index ? q.index.count : q.attributes.position.count; }); const Po = new Float32Array(nv * 3), No = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0; const w = new V3(), n3 = new THREE.Matrix3();
    l.forEach(([q, m]) => { const p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; n3.getNormalMatrix(m); for (let a = 0; a < p.count; a++) { w.fromBufferAttribute(p, a).applyMatrix4(m).toArray(Po, (v + a) * 3); w.fromBufferAttribute(n, a).applyMatrix3(n3).normalize().toArray(No, (v + a) * 3); if (u) { U[(v + a) * 2] = u.getX(a); U[(v + a) * 2 + 1] = u.getY(a); } }
      if (q.index) for (let a = 0; a < q.index.count; a++) I[i++] = v + q.index.getX(a); else for (let a = 0; a < p.count; a++) I[i++] = v + a; v += p.count; });
    const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(Po, 3)); b.setAttribute("normal", new THREE.BufferAttribute(No, 3)); b.setAttribute("uv", new THREE.BufferAttribute(U, 2)); b.setIndex(new THREE.BufferAttribute(I, 1)); const o = new THREE.Mesh(b, mt); o.name = naam + "_" + (mt.name ? mt.name.replace("HS_", "") : "Deel" + (++k)); g.add(o); });
  g.traverse((o) => { if (o.isMesh && !o.name) o.name = naam; }); return g; }
const C = { si: hex(0xc3c8d2), navy: hex(0x142142), blk: hex(0x090b10), blk2: hex(0x14171d), red: hex(0xb0122a), blue: hex(0x1d4384), gr: hex(0x8d929b), seam: hex(0x1b1e25), yel: hex(0xffc917) };
const S = (c, r = 0.27, m = 0.35, e) => [c, r, e || 0, m];
const zNav = curve([[0, 0.93], [1.3, 0.96], [4, 1.22], [9, 1.42]]), zBlk = curve([[0, 0.93], [1.6, 0.92], [4, 0.88], [9, 0.86]]); export const zCap = curve([[1.9, 2.3], [2.7, 2.36], [4.1, 2.62], [5.6, 3], [7, 3.33], [8.6, 3.55], [9.5, 3.6]]);
export const LH = [[1.42, 1.3], [1.8, 1.28], [3.3, 1.66], [4.05, 2.16], [3.65, 2.13], [2.3, 1.76]], LL = [[1.75, 1.36], [2.95, 1.67], [3.35, 1.9], [2.2, 1.61]];
export const BOGE = 7.0, PD = [8.88, 9.82]; const inP = (x, z) => x > PD[0] && x < PD[1] && z > 1.2 && z < 3.24;
/* ramen: stukken [begin eerste raam, steek, einde]; zelfde plek buiten en binnen */
export const SPEC = { kop: [[11.7, 1.9, 23.6]], k1: [[2.72, 2.25, 21.25]], k2: [[2.72, 1.9, 21.25]], bis: [[2.72, 2.25, 10.0], [10.72, 2.6, 21.25]] };
/* 0 = wand, 1 = zwarte band, 2 = glas */
export const raam = (sp, x, z) => { if (z < WZ[0] - 0.05 || z > WZ[1] + 0.05) return 0; for (const [ph, p, e] of sp) { if (x < ph - 0.15 || x > e + 0.1) continue; const k = Math.floor((x - ph) / p), q = x - ph - k * p, w = p - 0.34; if (k >= 0 && ph + k * p + w < e + 0.01 && inRR(q, z, w / 2, (WZ[0] + WZ[1]) / 2, w, WZ[1] - WZ[0] - 0.06, 0.13)) return 2; return 1; } return 0; };
export const ramen = (sp) => sp.flatMap(([ph, p, e]) => { const o = []; for (let x = ph; x + p - 0.34 < e + 0.01; x += p) o.push([x + (p - 0.34) / 2, p - 0.34]); return o; });
export const WZ = [2.0, 2.9];
const roof = (x, z) => { if (z > 3.93) return S(C.blk2, 0.7, 0.1); const q = ((x % 4.2) + 4.2) % 4.2; if (q > 0.5 && q < 3.7 && z > 3.68 && z < 3.88) return S(((z * 62) | 0) % 2 ? C.blk : hex(0x2a2e36), 0.6, 0.3); return S(C.blk2, 0.4, 0.2); };
/* kopwagen (keuze B, 31-12-2026): personeelsdeur in de zijkant, dichte wand, daarachter reizigers */
export const paintEnd = (x, y, z) => { const a = Math.abs(y);
  if (Math.abs(x - D.CAP) < 0.011 && z > 0.4) return S(C.seam, 0.8, 0); if (x < D.CAP && a < 0.007) return S(C.seam, 0.8, 0);
  if (Math.abs(x - BOGE) < 1.95 && z < 0.98 - 0.12 * Math.pow(Math.abs(x - BOGE) / 1.95, 4)) return null; if (x > D.LE - 1.5 && z < 0.98) return null;
  if (x > 1.9 && z > zCap(x)) { if (x < EYE.x && ruit(x, y, z) > 0) return "glas"; if (x > 9.6) return roof(x, z); return S(C.blk, 0.08, 0.1); }
  if (a > 0.5 && inPoly(x, z, LH)) return S(C.blk, 0.06, 0.2);
  if (x > 0.62 && x < 0.86 && a < 0.33 && z > 1.6) { const q = y + 0.33, i = Math.floor(q / 0.22); if (q % 0.22 < 0.19) return S([C.gr, C.blue, C.red][i] || C.gr, 0.3, 0.2); }
  if (z > 3.6) return roof(x, z);
  if (z < zBlk(x)) return S(C.blk2, 0.45, 0.1);
  const u = x + 0.45 * (z - 1.3);
  /* personeelsdeur: alleen van buitenaf, aan de zijkant */
  if (inP(x, z)) { const e = Math.min(x - PD[0], PD[1] - x, z - 1.2, 3.24 - z); return e < 0.014 ? S(C.seam, 0.8, 0) : "glas"; }
  const sx = y > 0 ? 13.95 - x - 0.32 * (z - 2.2) : x - 0.32 * (z - 2.2); if (z > 1.95 && z < 2.42 && sx > 6.2 && sx < 7.75) { const i = Math.floor((sx - 6.2) / 0.53); if ((sx - 6.2) % 0.53 < 0.44) return S([C.red, C.blue, C.gr][i], 0.28, 0.3); }
  const lv = u > 10.6 && u < 12.3 ? C.red : u >= 12.3 && u < 22.6 ? C.blue : null;
  const w = raam(SPEC.kop, x, z); if (w) return w === 2 ? "glas" : S(C.blk, 0.1, 0.1);
  const d = deur(x, z, D.LE - 1.55); if (d) return d;
  if (lv && z > 0.95) return S(lv, 0.25, 0.25);
  if (z < zNav(x)) return S(C.navy, 0.25, 0.25);
  if (x > 9.9 && Math.abs(((x - 9.9) % 5.2) - 2.6) < 0.005) return S(hex(0x7d828c), 0.6, 0.2);
  return S(C.si); };
const deur = (x, z, c) => { const e = Math.min(x - c + 0.5, c + 0.5 - x, z - 1.2, 3.26 - z); return e < 0 ? null : e < 0.014 ? S(C.seam, 0.8, 0) : "glas"; };
export const paintMid = (sp) => (x, y, z) => { const L = D.LM; if ((x < 1.5 || x > L - 1.5) && z < 0.98) return null; if (z > 3.6) return roof(x + 1, z); if (z < 0.86) return S(C.blk2, 0.45, 0.1);
  const d = deur(x, z, 1.55) || deur(x, z, L - 1.55); if (d) return d; const w = raam(sp, x, z); if (w) return w === 2 ? "glas" : S(C.blk, 0.1, 0.1);
  if (z < 1.42) return S(C.navy, 0.25, 0.25); return S(C.si); };

/* ---------- draaistel ---------- */
const steel = mat(0x8b9098, { metalness: 0.9, roughness: 0.3 }, "Staal"), iron = mat(0x33373e, { metalness: 0.6, roughness: 0.55 }, "Gietijzer"), blk = mat(0x0b0c0f, { roughness: 0.8 }, "Zwart"), rub = mat(0x17181b, { roughness: 0.75 }, "Rubber"), yel = mat(0xffc917, { roughness: 0.45 }, "Geel"), alu = mat(0xb9bec6, { metalness: 0.9, roughness: 0.25 }, "Alu");
export function bogie() { const g = new THREE.Group();
  [-1, 1].forEach((s) => { const sh = new THREE.Shape(); sh.moveTo(-1.75, 0.62); sh.lineTo(-1.2, 0.72); sh.lineTo(-0.6, 0.5); sh.lineTo(0.6, 0.5); sh.lineTo(1.2, 0.72); sh.lineTo(1.75, 0.62); sh.lineTo(1.75, 0.76); sh.lineTo(1.1, 0.88); sh.lineTo(-1.1, 0.88); sh.lineTo(-1.75, 0.76);
    const e = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); e.rotateX(P / 2); mk(e, iron, 0, s * 1.05 + 0.07, 0, g);
    [-1.3, 1.3].forEach((x) => { mk(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 24), steel, x, s * 1.08, 0.46, g); mk(soft(0.42, 0.18, 0.34, 0.5), iron, x, s * 1.03, 0.47, g); for (let i = 0; i < 6; i++) mk(new THREE.TorusGeometry(0.085, 0.018, 5, 12), iron, x, s * 1.05, 0.68 + i * 0.03, g); });
    for (let i = 0; i < 5; i++) mk(new THREE.TorusGeometry(0.24, 0.035, 6, 18), rub, 0, s * 0.95, 0.9 + i * 0.05, g); const dm = mk(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 14), alu, 0.45, s * 1.15, 0.74, g); dm.rotation.z = P / 2 - 0.35; });
  [-1.3, 1.3].forEach((x) => { mk(new THREE.CylinderGeometry(0.085, 0.085, 2.1, 20), steel, x, 0, 0.46, g); [-1, 1].forEach((s) => { const w = new THREE.LatheGeometry([[0.09, -0.09], [0.2, -0.06], [0.36, -0.03], [0.46, -0.065], [0.46, 0.05], [0.49, 0.055], [0.49, 0.08], [0.38, 0.05], [0.2, 0.05], [0.09, 0.09]].map((q) => new THREE.Vector2(q[0], q[1])), 32); const o = mk(w, steel, x, s * 0.76, 0.46, g); if (s > 0) o.rotation.x = P; mk(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 40), alu, x, s * 0.42, 0.46, g); }); mk(soft(0.7, 0.55, 0.5, 0.5), iron, x * 0.62, 0, 0.52, g); });
  box(0.5, 1.9, 0.2, iron, 0, 0, 0.68, g); return g; }

/* ---------- Scharfenbergkoppeling Type 10 ---------- */
export function koppeling() { const g = new THREE.Group(), cast = mat(0x5d636c, { metalness: 0.75, roughness: 0.42 }), mach = mat(0xaab0b8, { metalness: 0.95, roughness: 0.18 }), org = mat(0xd4541c, { roughness: 0.5 });
  const yz = (sh, d, bv) => { const e = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 3, curveSegments: 32 }); e.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); return e; };
  /* kopstuk met plaat: gat voor de trechter */
  const f = rr(0.42, 0.36, 0.05); f.holes.push(new THREE.Path().absarc(0.1, 0.01, 0.092, 0, 2 * P, true)); mk(yz(f, 0.035, 0.008), mach, 0, 0, 0, g);
  const bd = rr(0.36, 0.31, 0.06); bd.holes.push(new THREE.Path().absarc(0.1, 0.01, 0.1, 0, 2 * P, true)); mk(yz(bd, 0.3, 0.015), cast, 0.045, 0, 0, g);
  const cup = new THREE.LatheGeometry([[0.092, 0], [0.085, 0.06], [0.05, 0.2], [0, 0.21]].map((q) => new THREE.Vector2(q[0], q[1])), 40); cup.rotateZ(-P / 2); mk(cup, mat(0x25282d, { metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }), 0, 0.1, 0.01, g);
  const kg = new THREE.LatheGeometry([[0, -0.19], [0.022, -0.185], [0.05, -0.13], [0.082, -0.03], [0.088, 0]].map((q) => new THREE.Vector2(q[0], q[1])), 40); kg.rotateZ(-P / 2); mk(kg, mach, 0, -0.1, 0.01, g);
  /* koppelring (haak) in de trechter en gleuf in de kegel */
  const hk = mk(new THREE.TorusGeometry(0.055, 0.013, 12, 30, P * 1.4), steel, 0.02, 0.1, 0.01, g); hk.rotation.x = P / 2; box(0.1, 0.02, 0.028, blk, -0.1, -0.1, 0.01, g);
  /* geleidehoorn */
  const hn = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0.12, -0.19, -0.1), new V3(-0.04, -0.24, -0.13), new V3(-0.16, -0.27, -0.15), new V3(-0.24, -0.25, -0.15)]), 24, 0.022, 12); mk(hn, cast, 0, 0, 0, g); mk(new THREE.SphereGeometry(0.022, 14, 10), cast, -0.24, -0.25, -0.15, g);
  /* lucht: hoofdleiding, remleiding (rood) en hoofdreservoir (geel) met rubberen ring */
  [[0.0, -0.135, 0.03, 0xc81e2e], [0.0, 0.14, 0.024, 0xffc917], [0.165, -0.12, 0.018, 0xc81e2e]].forEach(([y, z, r, c]) => { const q = mk(new THREE.TorusGeometry(r, r * 0.35, 12, 28), rub, -0.012, y, z, g); q.rotation.y = P / 2; const w = mk(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.012, 24), mat(c, { roughness: 0.5 }), -0.01, y, z, g); w.rotation.z = P / 2; const h = mk(new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.016, 20), blk, -0.012, y, z, g); h.rotation.z = P / 2; });
  /* elektrische koppeling onder de kop: kast, opengeklapte klep, contactblok met pennen */
  mk(yz(rr(0.4, 0.15, 0.025), 0.28, 0.008), iron, 0.03, 0, -0.3, g); mk(yz(rr(0.35, 0.105, 0.015), 0.02, 0.003), mat(0x1a4f3a, { roughness: 0.6 }), 0.0, 0, -0.3, g);
  const pin = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.022, 6), mat(0xd9a441, { metalness: 0.95, roughness: 0.2 }), 14 * 4), M4 = new THREE.Matrix4(); for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) { M4.makeRotationZ(P / 2).setPosition(-0.012, -0.15 + i * 0.023, -0.336 + j * 0.024); pin.setMatrixAt(i * 4 + j, M4); } g.add(pin);
  const kl = mk(yz(rr(0.4, 0.15, 0.025), 0.012, 0.004), cast, -0.04, 0, -0.425, g); kl.rotation.y = -1.35; kl.position.set(0.0, 0, -0.39);
  /* trekstang, balg, ondersteuning, slangen */
  const st = mk(new THREE.CylinderGeometry(0.075, 0.09, 2.05, 28), cast, 1.375, 0, 0, g); /* trekstang tot diep in de houder achter in de neus */ st.rotation.z = P / 2; [0.42, 0.62].forEach((x) => { const q = mk(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 32), mach, x, 0, 0, g); q.rotation.z = P / 2; for (let i = 0; i < 6; i++) { const b = mk(new THREE.CylinderGeometry(0.014, 0.014, 0.075, 6), steel, x, Math.cos(i * P / 3) * 0.105, Math.sin(i * P / 3) * 0.105, g); b.rotation.z = P / 2; } });
  for (let i = 0; i < 9; i++) { const q = mk(new THREE.TorusGeometry(0.115, 0.026, 12, 32), rub, 1.02 + i * 0.045, 0, 0, g); q.rotation.y = P / 2; }
  [[-0.12, 0.13, rub], [0.12, 0.13, rub], [0.0, -0.16, org], [-0.08, -0.2, rub], [0.08, -0.2, rub]].forEach(([y, z, m]) => mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(0.3, y, z), new V3(0.55, y * 1.5, z - 0.1), new V3(0.95, y * 1.7, z - 0.13), new V3(1.45, y * 1.4, z), new V3(2.3, y * 1.2, z * 0.8)]), 40, 0.018, 10), m, 0, 0, 0, g));
  mk(yz(rr(0.05, 0.05, 0.01), 0.2, 0.002), org, 0.1, 0.23, 0.05, g); /* handontkoppeling */
  return g; }
/* ruimte in de neus waar de boegdeuren in schuiven: gladde binnenwand, plat plafond onder het cabinedek, dichte achterwand op NIS.X */
export const NIS = { X: 3.0, Z: 2.2 };
export function neusNis(m) { const g = new THREE.Group(), N = 12, M = 72, pos = [], idx = [], R = M + 1; for (let i = 0; i <= N; i++) { const x = D.CAP + 0.002 + (NIS.X - D.CAP) * i / N; arc(prof(x), M, 0.014).forEach((q) => pos.push(x, q[0], Math.min(NIS.Z, q[1]))); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * R + j; idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); } const c = pos.length / 3; pos.push(NIS.X, 0, 1.2); for (let j = 0; j < M; j++) idx.push(c, N * R + j + 1, N * R + j);
  const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); const f = b.toNonIndexed(); f.computeVertexNormals(); mk(f, m, 0, 0, 0, g);
  /* houder van de koppeling: vast aan de achterwand, de trekstang schuift erin */
  const W = 1.5, L = NIS.X - W; const q = (r, l, mt, x, y = 0, z = 1.03) => mk(new THREE.CylinderGeometry(r, r, l, 28).rotateZ(P / 2), mt, x + l / 2, y, z, g); q(0.17, L, iron, W); q(0.215, 0.07, steel, W - 0.02); q(0.215, 0.05, steel, W + 0.55); for (let i = 0; i < 8; i++) q(0.016, 0.03, alu, W - 0.045, Math.cos(i * P / 4) * 0.19, 1.03 + Math.sin(i * P / 4) * 0.19);
  box(0.12, 0.66, 0.6, iron, NIS.X - 0.07, 0, 1.03, g); [-1, 1].forEach((s) => { const h = new THREE.Shape(); h.moveTo(W + 0.5, 0.95); h.lineTo(NIS.X, 0.78); h.lineTo(NIS.X, 1.28); h.lineTo(W + 0.5, 1.11); const e = new THREE.ExtrudeGeometry(h, { depth: 0.03, bevelEnabled: false }); e.rotateX(P / 2); mk(e, iron, 0, s * 0.18 + 0.015, 0, g); });
  /* geleiderails van de boegdeuren */
  [-1, 1].forEach((s) => { box(NIS.X - 2, 0.05, 0.04, alu, (NIS.X + 2) / 2, s * 0.62, NIS.Z - 0.025, g); }); return g; }

export { steel, iron, blk, rub, yel, alu, rr, logo, inRR, C, S, hex };
