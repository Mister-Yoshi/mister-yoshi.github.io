/* HS Materieel – Nimbus TGV: interieur en cabine (ES-module, three.js uit lib/three). Ontwerp gekozen op 31-12-2026: cabine A (machinist in het midden),
   interieur naar de foto images/nimbus-tgv-2.jpg (blauwe stof met stipjes, grijze hoofdsteun met logo, lichtstrepen, gele lijnen op de vloer).
   addBinnen(model) zet in elk rijtuig van buildNimbus() een groep "Interieur" en in de kopwagens een "Cabine". Zelfde assen als het model:
   x = lengte (neus van het rijtuig op x = 0), y = breedte, z = hoogte, vloer op z = 1,25 m. De ramen liggen op dezelfde plek als de geschilderde ramen buiten.
   Stoelen en andere herhaalde onderdelen worden per rijtuig samengevoegd tot één mesh per materiaal (weinig tekenopdrachten, ook in Godot).
   De buitenkant van de bak tekent alleen de buitenzijde, dus van binnen kijk je erdoorheen naar buiten; binnenwanden staan steeds binnen de bak. */
import * as THREE from "./lib/three/three.module.min.js";

export const FZ = 1.25;                 /* vloerhoogte boven de spoorstaaf */
const WIN = 1.38, TOP = 3.67;          /* halve binnenbreedte, hoogte plafond in het midden */
const CAB0 = 7.3, CABW = 10.35;        /* cabine: begin van de lessenaar en achterwand (vanaf de neus) */

/* ---------- textuurtjes (één keer gemaakt, overal gedeeld) ---------- */
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const cvTex = (w, h, draw, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; };
const logo = (x, s, ox, oy) => { x.save(); x.translate(ox, oy); x.scale(s, s); [["M10 2h12L14 28H2z", "#ff4136"], ["M24 2h12l-8 26H16z", "#4d7cff"], ["M38 2h8l-8 26h-8z", "#a5a8ab"]].forEach(([d, f]) => { x.fillStyle = f; x.fill(new Path2D(d)); }); x.restore(); };
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const M = (n, c, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0.05 }, o || {})); m.name = n; return m; };
  const fabric = cvTex(256, 256, (x, w, h) => { x.fillStyle = "#17213d"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.18)"; x.fillRect(rnd() * w, rnd() * h, 1.4, 1.4); }
    for (let i = 0; i < 160; i++) { x.fillStyle = rnd() < 0.6 ? "rgba(140,160,210,.55)" : "rgba(255,201,23,.35)"; x.fillRect(rnd() * w, rnd() * h, 2, 2); } }, 1);
  const carpet = cvTex(256, 256, (x, w, h) => { x.fillStyle = "#33363d"; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 40 + rnd() * 30 | 0; x.fillStyle = `rgba(${v},${v + 2},${v + 8},.6)`; x.fillRect(rnd() * w, rnd() * h, 1, 1); } }, 1);
  const lt = cvTex(256, 128, (x, cw, ch) => { logo(x, 1.7, cw / 2 - 41, ch / 2 - 26); });
  MAT = {
    seat: M("HS_Stof", 0xffffff, { map: fabric, roughness: 0.95 }),
    cover: M("HS_Hoes", 0xc9ccd2, { roughness: 0.92 }),
    logo: M("HS_Logo", 0xffffff, { map: lt, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }),
    wall: M("HS_Wand", 0xdcdfe4, { roughness: 0.55 }),
    ceil: M("HS_Plafond", 0xeceef1, { roughness: 0.6, side: THREE.DoubleSide }),
    floor: M("HS_Tapijt", 0xffffff, { map: carpet, roughness: 1 }),
    dark: M("HS_Donker", 0x1f2430, { roughness: 0.5 }),
    alu: M("HS_Alu", 0xb9bec6, { metalness: 0.85, roughness: 0.28 }),
    rubber: M("HS_Rubber", 0x15171c, { roughness: 0.8 }),
    tray: M("HS_Tafel", 0xc8ccd2, { roughness: 0.4 }),
    glass: M("HS_Glas", 0xaac2e0, { roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false }),
    rack: M("HS_Rek", 0xd8e2ee, { roughness: 0.15, transparent: true, opacity: 0.35, depthWrite: false }),
    led: M("HS_Led", 0xffffff, { emissive: 0xfff3df, emissiveIntensity: 2.2 }),
    yel: M("HS_Geel", 0xffc917, { roughness: 0.5 }),
    desk: M("HS_Lessenaar", 0x1c2029, { roughness: 0.55 }),
    cab: M("HS_Cabinewand", 0x3b414c, { roughness: 0.85 }),
    wood: M("HS_Bistro", 0x7a5536, { roughness: 0.55 })
  };
  return MAT;
}

/* ---------- vormen ---------- */
const rrShape = (w, h, rad, cx = 0, cy = 0) => { const s = new THREE.Shape(), x = cx - w / 2, y = cy - h / 2; rad = Math.max(0.0005, Math.min(rad, w / 2, h / 2));
  s.moveTo(x + rad, y); s.lineTo(x + w - rad, y); s.quadraticCurveTo(x + w, y, x + w, y + rad); s.lineTo(x + w, y + h - rad); s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  s.lineTo(x + rad, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rad); s.lineTo(x, y + rad); s.quadraticCurveTo(x, y, x + rad, y); return s; };
const rrPath = (w, h, rad, cx, cy) => { const s = rrShape(w, h, rad, cx, cy), p = new THREE.Path(); p.curves = s.curves; return p; };
const XZ = new THREE.Matrix4().makeRotationX(Math.PI / 2), YZ = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);
/* vorm in het (x,z)-vlak, dikte langs y (gecentreerd) */
const extXZ = (shape, depth, bevel, cs = 6, bs = 2) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: bs, curveSegments: cs }); g.applyMatrix4(XZ); g.translate(0, depth / 2, 0); return g; };
/* vorm in het (y,z)-vlak, dikte langs x */
const extYZ = (shape, depth, bevel, cs = 5, bs = 1) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: bs, curveSegments: cs }); g.applyMatrix4(YZ); return g; };
const rboxG = (w, d, h, rad, cs = 3) => extXZ(rrShape(w, h, rad), Math.max(0.001, d - 1.2 * rad), rad * 0.6, cs, 1);
/* strook langs x uit een profiel [[y,z],...] */
function sweepG(prof, x0, L) {
  const pos = [], uv = [], idx = [], n = prof.length; let acc = 0; const t = [0];
  for (let i = 1; i < n; i++) { acc += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); t.push(acc); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { pos.push(x0 + k * L, prof[i][0], prof[i][1]); uv.push(k * L, t[i]); }
  for (let i = 0; i < n - 1; i++) { const a = i, b = i + 1, c = n + i, d = n + i + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const boxG = (w, d, h, x, y, z) => new THREE.BoxGeometry(w, d, h).translate(x, y, z);
const planeG = (w, h, pos, nrm) => { const g = new THREE.PlaneGeometry(w, h), o = new THREE.Object3D(); o.up.set(0, 0, 1); o.position.copy(pos); o.lookAt(pos.clone().add(nrm)); o.updateMatrix(); return g.applyMatrix4(o.matrix); };

/* ---------- verzamelaar: alles per materiaal samenvoegen tot één mesh ---------- */
function collector() {
  const L = {};
  return {
    add(k, g, m) { if (m) g = g.clone().applyMatrix4(m); g = g.index ? g.toNonIndexed() : g; (L[k] = L[k] || []).push(g); },
    build(name, grp) {
      const Mt = mats();
      Object.keys(L).forEach((k) => {
        const gs = L[k]; let n = 0; gs.forEach((g) => (n += g.attributes.position.count));
        const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
        gs.forEach((g) => { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3);
          if (!g.attributes.normal) g.computeVertexNormals(); N.set(g.attributes.normal.array, o * 3);
          if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += c; g.dispose(); });
        /* gelijke punten (plek, normaal, uv) delen: veel kleiner bestand */
        const map = new Map(), idx = new Uint32Array(n), P2 = [], N2 = [], U2 = []; let m = 0;
        for (let i = 0; i < n; i++) { const kk = Math.round(P[i * 3] * 2000) + "," + Math.round(P[i * 3 + 1] * 2000) + "," + Math.round(P[i * 3 + 2] * 2000) + "," + Math.round(N[i * 3] * 50) + "," + Math.round(N[i * 3 + 1] * 50) + "," + Math.round(N[i * 3 + 2] * 50) + "," + Math.round(U[i * 2] * 500) + "," + Math.round(U[i * 2 + 1] * 500);
          let j = map.get(kk); if (j === undefined) { j = m++; map.set(kk, j); P2.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); N2.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); U2.push(U[i * 2], U[i * 2 + 1]); } idx[i] = j; }
        const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(P2, 3)); bg.setAttribute("normal", new THREE.Float32BufferAttribute(N2, 3)); bg.setAttribute("uv", new THREE.Float32BufferAttribute(U2, 2)); bg.setIndex(new THREE.BufferAttribute(m > 65535 ? idx : new Uint16Array(idx), 1));
        const me = new THREE.Mesh(bg, Mt[k]); me.name = name + "_" + Mt[k].name.replace("HS_", ""); grp.add(me);
      });
    }
  };
}

/* ---------- stoel (passagier kijkt naar +x), onderdelen per breedte gecachet ---------- */
const SEATS = {};
function seatParts(w, cab) {
  const key = w + (cab ? "c" : ""); if (SEATS[key]) return SEATS[key];
  const out = [];
  const s = new THREE.Shape();
  s.moveTo(0.02, 0.4); s.lineTo(0.44, 0.42); s.quadraticCurveTo(0.53, 0.44, 0.5, 0.52); s.quadraticCurveTo(0.47, 0.56, 0.38, 0.56);
  s.lineTo(0.06, 0.55); s.quadraticCurveTo(-0.02, 0.56, -0.04, 0.64); s.lineTo(-0.15, 1.18); s.quadraticCurveTo(-0.17, 1.3, -0.26, 1.3);
  s.quadraticCurveTo(-0.33, 1.29, -0.32, 1.2); s.lineTo(-0.2, 0.55); s.quadraticCurveTo(-0.15, 0.4, 0.02, 0.4);
  out.push(["seat", extXZ(s, w - 0.06, 0.03, 5, 2)]);
  const hc = new THREE.Shape(); hc.moveTo(-0.145, 1.1); hc.lineTo(-0.16, 1.2); hc.quadraticCurveTo(-0.18, 1.33, -0.27, 1.33); hc.quadraticCurveTo(-0.36, 1.32, -0.35, 1.21); hc.lineTo(-0.33, 1.1); hc.lineTo(-0.145, 1.1);
  out.push([cab ? "seat" : "cover", extXZ(hc, w - 0.02, 0.012, 4, 1)]);
  if (!cab) out.push(["logo", planeG(0.22, 0.11, new THREE.Vector3(-0.372, 0, 1.2), new THREE.Vector3(-0.99, 0, -0.17).normalize())]);
  [-1, 1].forEach((sd) => { out.push(["dark", rboxG(0.42, 0.055, 0.06, 0.025).translate(0.18, sd * (w / 2 + 0.01), 0.72)]); out.push(["dark", boxG(0.05, 0.05, 0.18, 0, sd * (w / 2 + 0.01), 0.63)]); });
  out.push(["alu", boxG(0.12, 0.08, 0.4, 0.15, 0, 0.2)]);
  return (SEATS[key] = out);
}
const placeSeat = (col, w, x, y, rot, cab, sc) => { const m = new THREE.Matrix4().makeRotationZ(rot); if (sc) m.premultiply(new THREE.Matrix4().makeScale(sc, 1, sc)); m.setPosition(x, y, FZ + (cab ? 0.25 : 0)); seatParts(w, cab).forEach(([k, g]) => col.add(k, g, m)); };

/* ---------- schermen (plaatjes; in Godot kun je er een echt scherm op zetten) ---------- */
const scrMat = (n, tex) => { const m = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.25 }); m.name = n; return m; };
function screen(grp, name, tex, w, h, pos, nrm, frame) {
  const g = new THREE.Group(); g.name = name; g.up.set(0, 0, 1); g.position.copy(pos); g.lookAt(pos.clone().add(nrm)); grp.add(g);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), scrMat(name, tex)); s.name = name + "_Beeld"; s.position.z = 0.017; g.add(s);
  if (frame !== false) { const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), mats().rubber); f.name = name + "_Kast"; g.add(f); }
  return g;
}
const TX = {};
const obisTex = (nr, kl) => TX["o" + nr] || (TX["o" + nr] = cvTex(800, 200, (x, w, h) => { x.fillStyle = "#0b1224"; x.fillRect(0, 0, w, h); logo(x, 2.4, 26, 60);
  x.fillStyle = "#eef3fc"; x.font = "700 62px Outfit, sans-serif"; x.fillText("Nimbus TGV", 160, 100); x.fillStyle = "#ffc917"; x.font = "600 38px Outfit, sans-serif"; x.fillText("Rijtuig " + nr + " · " + kl, 160, 158); }));
const klasTex = (k) => TX["k" + k] || (TX["k" + k] = cvTex(256, 256, (x) => { x.fillStyle = k === 1 ? "#ffc917" : "#eef3fc"; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill();
  x.fillStyle = "#0b1020"; x.font = "800 170px Outfit, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(k), 128, 140); }));
const bordTex = (t, col) => TX["b" + t] || (TX["b" + t] = cvTex(512, 128, (x, w, h) => { x.fillStyle = "#1b2540"; x.fillRect(0, 0, w, h); x.fillStyle = col; x.font = "700 64px Outfit, sans-serif"; x.textBaseline = "middle"; x.fillText(t, 36, 68); }));
const dmiTex = () => TX.dmi || (TX.dmi = cvTex(640, 480, (x, w, h) => {
  x.fillStyle = "#031122"; x.fillRect(0, 0, w, h);
  const cx = 250, cy = 230, R = 170; x.strokeStyle = "#c3c3c3"; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, R, 0.75 * Math.PI, 2.25 * Math.PI); x.stroke();
  x.fillStyle = "#c3c3c3"; x.font = "600 18px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  for (let v = 0; v <= 400; v += 50) { const a = 0.75 * Math.PI + (v / 400) * 1.5 * Math.PI; x.beginPath(); x.moveTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); x.lineTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); x.stroke(); x.fillText(v, cx + Math.cos(a) * (R - 42), cy + Math.sin(a) * (R - 42)); }
  const a0 = 0.75 * Math.PI; x.strokeStyle = "#ffffff"; x.lineWidth = 7; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a0) * (R - 30), cy + Math.sin(a0) * (R - 30)); x.stroke();
  x.fillStyle = "#c3c3c3"; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.fill(); x.fillStyle = "#031122"; x.font = "700 28px sans-serif"; x.fillText("0", cx, cy + 2);
  x.fillStyle = "#08193a"; x.fillRect(450, 20, 170, 440); x.fillStyle = "#c3c3c3"; x.font = "600 16px sans-serif"; x.fillText("HCTS", 535, 50); x.fillText("PLANNING", 535, 90);
  for (let i = 0; i < 6; i++) { x.fillStyle = "#1c3366"; x.fillRect(470, 120 + i * 50, 130, 34); }
}));
const tcmsTex = () => TX.tcms || (TX.tcms = cvTex(640, 400, (x) => {
  x.fillStyle = "#0b1224"; x.fillRect(0, 0, 640, 400); logo(x, 1.2, 20, 18); x.fillStyle = "#eef3fc"; x.font = "700 26px sans-serif"; x.fillText("Nimbus TGV · 8 rijtuigen", 90, 44);
  for (let i = 0; i < 8; i++) { x.fillStyle = "#1fd38a"; x.fillRect(24 + i * 74, 110, 66, 46); x.fillStyle = "#0b1224"; x.font = "700 22px sans-serif"; x.fillText(i + 1, 50 + i * 74, 142); }
  x.fillStyle = "#93a3c2"; x.font = "500 20px sans-serif"; ["Deuren", "Stroomafnemer", "Rem", "Klimaat"].forEach((t, i) => x.fillText(t, 24, 210 + i * 40));
}));
const radioTex = () => TX.gsmr || (TX.gsmr = cvTex(320, 240, (x) => { x.fillStyle = "#0b1224"; x.fillRect(0, 0, 320, 240); x.fillStyle = "#1fd38a"; x.font = "700 30px sans-serif"; x.fillText("GSM-R", 20, 52); x.fillStyle = "#1c3366"; x.fillRect(20, 176, 130, 44); x.fillRect(170, 176, 130, 44); }));
const menuTex = () => TX.menu || (TX.menu = cvTex(512, 320, (x) => { x.fillStyle = "#0b1224"; x.fillRect(0, 0, 512, 320); logo(x, 1.6, 24, 24); x.fillStyle = "#ffc917"; x.font = "700 46px Outfit, sans-serif"; x.fillText("Bistro", 110, 62);
  x.fillStyle = "#eef3fc"; x.font = "500 30px Outfit, sans-serif"; ["Koffie", "Thee", "Broodjes", "Soep van de dag"].forEach((t, i) => x.fillText(t, 30, 130 + i * 46)); }));

/* ---------- wanden, ramen, plafond voor een stuk rijtuig ---------- */
function shell(col, grp, xa, xb) {
  col.add("floor", boxG(xb - xa, WIN * 2, 0.05, (xa + xb) / 2, 0, FZ - 0.02));
  [-1, 1].forEach((s) => {
    col.add("wall", sweepG([[s * (WIN - 0.02), 3.0], [s * (WIN - 0.06), 3.12], [s * (WIN - 0.2), 3.45]], xa, xb - xa));
    col.add("led", boxG(xb - xa, 0.07, 0.015, (xa + xb) / 2, s * 0.6, TOP - 0.06));
  });
  const ceil = []; for (let i = 0; i <= 24; i++) { const a = -1 + i / 12; ceil.push([a * (WIN - 0.2), 3.45 + (TOP - 3.45) * Math.pow(Math.cos(a * Math.PI / 2), 0.45)]); }
  col.add("ceil", sweepG(ceil, xa, xb - xa));
}
/* zijwand met ramen op de plek van de ramen buiten (raam van ws tot ws + win, steek pitch) */
function windows(col, xa, xb, phase, pitch, win) {
  const fill = (a, b) => { if (b - a < 0.005) return; [-1, 1].forEach((s) => col.add("wall", boxG(b - a, 0.05, 1.1, (a + b) / 2, s * (WIN - 0.03), 2.45))); };
  [-1, 1].forEach((s) => {
    col.add("wall", sweepG([[s * WIN, FZ], [s * WIN, FZ + 0.12], [s * (WIN - 0.06), FZ + 0.18], [s * (WIN - 0.04), 1.84], [s * (WIN - 0.02), 1.9]], xa, xb - xa));
    col.add("dark", boxG(xb - xa, 0.04, 0.08, (xa + xb) / 2, s * (WIN - 0.04), FZ + 0.12));
    col.add("rack", boxG(xb - xa, 0.46, 0.012, (xa + xb) / 2, s * (WIN - 0.3), 3.27));
    col.add("alu", boxG(xb - xa, 0.03, 0.03, (xa + xb) / 2, s * (WIN - 0.53), 3.27));
  });
  const m0 = (pitch - win) / 2; let k = Math.ceil((xa + m0 - phase) / pitch - 1e-6), cur = xa;
  for (; ; k++) {
    const ws = phase + k * pitch, p0 = ws - m0, p1 = p0 + pitch; if (p0 < xa - 1e-6) continue; if (p1 > xb + 1e-6) break;
    fill(cur, p0); cur = p1;
    const sh = rrShape(pitch, 1.1, 0.0005, pitch / 2, 0.55); sh.holes.push(rrPath(win, 0.85, 0.14, pitch / 2, 0.55));
    [-1, 1].forEach((s) => { col.add("wall", extXZ(sh, 0.05, 0.012, 5, 1).translate(p0, s * (WIN - 0.03), 1.9));
      col.add("glass", planeG(win, 0.85, new THREE.Vector3(ws + win / 2, s * (WIN + 0.015), 2.45), new THREE.Vector3(0, -s, 0)));
      col.add("alu", boxG(0.03, 0.46, 0.03, p0 + 0.1, s * (WIN - 0.3), 3.25)); });
  }
  fill(cur, xb);
}
/* gesloten zijwand (balkon) met een gat voor de buitendeur */
function plainWall(col, xa, xb, doors) {
  const cuts = [xa]; (doors || []).forEach((d) => { if (d[1] > xa && d[0] < xb) cuts.push(Math.max(xa, d[0]), Math.min(xb, d[1])); }); cuts.push(xb);
  for (let i = 0; i < cuts.length; i += 2) { const a = cuts[i], b = cuts[i + 1]; if (b - a < 0.01) continue;
    [-1, 1].forEach((s) => col.add("wall", boxG(b - a, 0.05, 3.0 - FZ, (a + b) / 2, s * (WIN - 0.02), (FZ + 3.0) / 2))); }
}
/* tussenwand met glazen schuifdeur; nx = kant waar de reizigers zitten */
function endWall(col, grp, x, nx, aisle, kl, name) {
  const ew = rrShape(WIN * 2, 2.18, 0.0005, 0, 1.09); ew.holes.push(rrPath(0.92, 2.02, 0.06, aisle, 1.03));
  col.add("wall", extYZ(ew, 0.06, 0.01).translate(x - 0.03, 0, FZ));
  col.add("glass", planeG(0.88, 1.98, new THREE.Vector3(x, aisle, FZ + 1.03), new THREE.Vector3(nx, 0, 0)));
  if (kl) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshStandardMaterial({ map: klasTex(kl), transparent: true, alphaTest: 0.5 })); p.material.name = "HS_Klasse" + kl;
    p.name = name + "_Klasse"; p.up.set(0, 0, 1); p.position.set(x + nx * 0.04, aisle + (aisle > 0 ? -0.72 : 0.72), FZ + 1.86); p.lookAt(p.position.clone().add(new THREE.Vector3(nx, 0, 0))); grp.add(p); }
}

/* ---------- reizigersruimte ---------- */
function saloon(col, grp, nm, o) {
  const { xa, xb, k, phase, pitch, nr, kind } = o, first = k === 1, win = pitch - 0.42;
  const ais = first ? 0.27 : 0, sw = first ? 0.62 : 0.48;
  windows(col, xa, xb, phase, pitch, win);
  [-1, 1].forEach((s) => col.add("yel", boxG(xb - xa, 0.025, 0.004, (xa + xb) / 2, ais + s * 0.31, FZ + 0.006)));
  if (kind === "bistro") return bistro(col, grp, nm, xa, xb);
  const cols = first ? [-WIN + 0.43, -WIN + 1.05, WIN - 0.43] : [-WIN + 0.33, -WIN + 0.82, WIN - 0.33, WIN - 0.82];
  const rows = []; for (let j = Math.ceil((xa + 0.5 - phase) / pitch); ; j++) { const xs = phase + j * pitch + win * 0.55; if (xs > xb - 0.6) break; if (xs > xa + 0.5) rows.push(xs); }
  const half = Math.ceil(rows.length / 2);
  rows.forEach((x, i) => { const fw = i < half; cols.forEach((y) => placeSeat(col, sw, fw ? x : x + 0.2, y, fw ? 0 : Math.PI, false)); });
  if (rows.length > 1) { const mid = (rows[half - 1] + rows[half] + 0.2) / 2;
    const tbl = (y, wd) => { col.add("tray", rboxG(0.62, wd, 0.035, 0.03).translate(mid, y, FZ + 0.74)); col.add("alu", rboxG(0.06, 0.06, 0.7, 0.02).translate(mid, y + Math.sign(y) * (wd / 2 - 0.1), FZ + 0.38)); };
    if (first) { tbl(-WIN + 0.74, 1.15); tbl(WIN - 0.43, 0.6); } else { tbl(-WIN + 0.57, 0.95); tbl(WIN - 0.57, 0.95); } }
  /* OBIS-schermen aan het plafond, naar beide kanten */
  [xa + 1.6, xb - 1.6].forEach((x, i) => { [1, -1].forEach((d, j) => screen(grp, nm + "_OBIS_" + (i + 1) + (j ? "B" : "A"), obisTex(nr, first ? "1e klas" : "2e klas"), 1.1, 0.275, new THREE.Vector3(x, ais, TOP - 0.3), new THREE.Vector3(d, 0, 0), !j));
    col.add("alu", boxG(0.02, 0.02, 0.2, x, ais - 0.4, TOP - 0.1)); col.add("alu", boxG(0.02, 0.02, 0.2, x, ais + 0.4, TOP - 0.1)); });
  if (o.stilte) [[xa + 0.07, 1], [xb - 0.07, -1]].forEach(([x, d], i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshStandardMaterial({ map: bordTex("Stiltecoupé", "#cfe0ff") })); p.material.name = "HS_Stiltebord";
    p.name = nm + "_Stilte_" + (i + 1); p.up.set(0, 0, 1); p.position.set(x, 0, FZ + 2.35); p.lookAt(p.position.clone().add(new THREE.Vector3(d, 0, 0))); grp.add(p); });
}
function bistro(col, grp, nm, xa, xb) {
  /* toonbank langs de rechterkant, zes statafels in twee rijen, menu op een scherm */
  const cx0 = xb - 5.2, cx1 = xb - 1.0;
  col.add("wood", rboxG(cx1 - cx0, 0.6, 1.05, 0.04).translate((cx0 + cx1) / 2, WIN - 0.34, FZ + 0.53));
  col.add("tray", rboxG(cx1 - cx0 + 0.06, 0.72, 0.04, 0.02).translate((cx0 + cx1) / 2, WIN - 0.38, FZ + 1.08));
  col.add("dark", boxG(cx1 - cx0, 0.4, 0.9, (cx0 + cx1) / 2, WIN - 0.22, FZ + 2.05));
  screen(grp, nm + "_Menu", menuTex(), 0.8, 0.5, new THREE.Vector3((cx0 + cx1) / 2, WIN - 0.43, FZ + 2.0), new THREE.Vector3(0, -1, 0));
  for (let i = 0; i < 3; i++) [-WIN + 0.5, -0.2].forEach((y) => { const x = xa + 1.4 + i * ((cx0 - xa - 2.2) / 2);
    col.add("alu", new THREE.CylinderGeometry(0.035, 0.035, 1.05, 14).rotateX(Math.PI / 2).translate(x, y, FZ + 0.53));
    col.add("tray", new THREE.CylinderGeometry(0.32, 0.32, 0.035, 28).rotateX(Math.PI / 2).translate(x, y, FZ + 1.06));
    col.add("alu", new THREE.CylinderGeometry(0.22, 0.24, 0.02, 24).rotateX(Math.PI / 2).translate(x, y, FZ + 0.01)); });
}

/* ---------- cabine (ontwerp A: machinist in het midden, kijkt naar de neus, -x) ---------- */
function cabine(grp, prof, NOSE) {
  const M = mats(), cg = new THREE.Group(); cg.name = grp.name.replace("_Interieur", "") + "_Cabine"; grp.add(cg);
  const col = collector(), X = (lx) => CAB0 + lx;          /* x van de mockup (lessenaar op 0..1) naar het rijtuig */
  const FC = FZ + 0.2, eye = new THREE.Vector3(X(1.66), 0, FC + 1.6);   /* cabinevloer 20 cm hoger dan het balkon, zodat je over de neus heen kijkt */
  /* bekleding: de neus van binnen, vooraan dicht met een schot (anders zie je de koppeling); de voorruit is open en valt binnen de zwarte kap buiten */
  const xa = 4.15, xb = CABW + 0.05, N = 120, R = 96, pos = [], uv = [], idx = [];
  const ring = (w, zb, zt, j) => { const a = (j / R) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), ns = s > 0 ? 3.2 : 6, nc = 5.5, mid = (zb + zt) / 2, hh = (zt - zb) / 2;
    return [w * Math.sign(c) * Math.pow(Math.abs(c), 2 / nc), mid + hh * Math.sign(s) * Math.pow(Math.abs(s), 2 / ns)]; };
  /* punten op gelijke afstand langs de omtrek (zoals de buitenkant), anders trapt de rand van de ruit op de zijkant */
  const arc = (w, zb, zt, K) => { const d = []; for (let j = 0; j <= 720; j++) d.push(ring(w, zb, zt, (j / 720) * R)); const cum = [0];
    for (let j = 1; j < d.length; j++) cum.push(cum[j - 1] + Math.hypot(d[j][0] - d[j - 1][0], d[j][1] - d[j - 1][1]));
    const T = cum[cum.length - 1], out = []; let m = 0; for (let k = 0; k <= K; k++) { const t = (k / K) * T; while (m < cum.length - 2 && cum[m + 1] < t) m++; const f = (t - cum[m]) / (cum[m + 1] - cum[m] || 1); out.push([d[m][0] + (d[m + 1][0] - d[m][0]) * f, d[m][1] + (d[m + 1][1] - d[m][1]) * f]); } return out; };
  for (let i = 0; i <= N; i++) { const x = xa + (i / N) * (xb - xa), p = prof(x), rr = arc(p.w - 0.05, p.zb + 0.05, p.zt - 0.06, R);
    for (let j = 0; j <= R; j++) { const q = rr[j]; pos.push(x, q[0], q[1]); uv.push(i / N, j / R); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + 1, c = a + R + 1, d = c + 1; idx.push(a, c, b, b, c, d); }   /* omgekeerde draairichting: de zichtbare kant wijst naar binnen */
  const c0 = pos.length / 3, pa = prof(xa); pos.push(xa, 0, (pa.zb + pa.zt) / 2); uv.push(0, 0.001);
  for (let j = 0; j < R; j++) idx.push(c0, j, j + 1);          /* schot vooraan, zichtbaar vanuit de cabine */
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); lg.setIndex(idx); lg.computeVertexNormals();
  /* voorruit: één vloeiende vorm zonder hoeken, bepaald vanaf de ogen van de machinist (u = opzij, v = omhoog, per meter vooruit); zakt aan de zijkanten iets, met een rubberen rand */
  const U = 1.15, V = 0.27, ruit = (x, y, z) => { const d = eye.x - x; if (d < 0.3) return -1; const u = y / d / U, v = ((z - eye.z) / d - 0.17 + 0.1 * u * u) / V; return 1 - Math.pow(Math.pow(Math.abs(u), 2.5) + Math.pow(Math.abs(v), 2.5), 1 / 2.5); };
  const lt = cvTex(2048, 2048, (x, w, h) => { const im = x.createImageData(w, h), D = im.data;
    for (let i = 0; i < w; i++) { const xx = xa + ((i + 0.5) / w) * (xb - xa), p = prof(xx), ra = arc(p.w - 0.05, p.zb + 0.05, p.zt - 0.06, h);
      for (let j = 0; j < h; j++) { const q = ra[j], o = ((h - 1 - j) * w + i) * 4, r = ruit(xx, q[0], q[1]), v = 14 + 42 * Math.max(0, Math.min(1, (-0.085 - r) / 0.01));
        D[o] = v; D[o + 1] = v + 4; D[o + 2] = v + 12; D[o + 3] = Math.max(0, Math.min(1, 0.5 - r / 0.03)) * 255; } }
    x.putImageData(im, 0, 0); });
  const lm = new THREE.MeshStandardMaterial({ map: lt, alphaTest: 0.5, roughness: 0.85 }); lm.name = "HS_Cabinebekleding";
  const lining = new THREE.Mesh(lg, lm); lining.name = cg.name + "_Bekleding"; cg.add(lining);
  /* vloer, achterwand met deur, plafondlamp */
  col.add("floor", boxG(CABW - CAB0 + 0.1, 2.5, 0.05, (CAB0 + CABW) / 2, 0, FC - 0.02));
  const bw = rrShape(2.64, 1.95, 0.0005, 0, 0.975); bw.holes.push(rrPath(0.7, 1.85, 0.05, 0.45, 0.94)); col.add("cab", extYZ(bw, 0.06, 0.01).translate(CABW, 0, FC));
  col.add("led", boxG(0.8, 0.5, 0.02, X(2.1), 0, 3.55));
  col.add("cab", boxG(0.06, 2.64, 0.22, CABW + 0.03, 0, FC - 0.11));          /* opstapje */
  /* donker dek tussen lessenaar en voorruit */
  const dz = FC + 0.97, dpos = [], didx = [], DN = 24;
  for (let i = 0; i <= DN; i++) { const x = xa + (i / DN) * (X(0.3) - xa), p = prof(x), zb = p.zb + 0.05, zt = p.zt - 0.06, z = Math.min(dz, zt - 0.03), s1 = Math.pow(Math.max(0, (z - (zb + zt) / 2) / ((zt - zb) / 2)), 1.6), y = (p.w - 0.05) * Math.pow(1 - s1 * s1, 1 / 5.5);
    dpos.push(x, -y, z, x, y, z); if (i) { const k = i * 2; didx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dpos, 3)); dg.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(dpos.length / 3 * 2), 2)); dg.setIndex(didx); dg.computeVertexNormals(); col.add("rubber", dg);
  /* lessenaar: zijprofiel over de hele breedte, schuin bovenvlak, zachte rand aan de machinistkant */
  const dp = new THREE.Shape(); dp.moveTo(1.02, 0); dp.lineTo(1.02, 0.62); dp.quadraticCurveTo(1.04, 0.84, 0.92, 0.86); dp.lineTo(0.78, 0.88); dp.lineTo(0.3, 0.98); dp.lineTo(0.12, 1.0); dp.lineTo(0.08, 0); dp.lineTo(1.02, 0);
  col.add("desk", extXZ(dp, 2.3, 0.03, 8, 2).translate(CAB0, 0, FC));
  col.add("rubber", boxG(0.02, 0.8, 0.55, X(1.06), 0, FC + 0.3));
  /* schermen, licht naar de machinist gekanteld */
  const n = new THREE.Vector3(1, 0, 0.9).normalize();
  screen(cg, cg.name + "_DMI", dmiTex(), 0.36, 0.27, new THREE.Vector3(X(0.52), -0.2, FC + 1.12), n);
  screen(cg, cg.name + "_Treinscherm", tcmsTex(), 0.36, 0.225, new THREE.Vector3(X(0.52), 0.2, FC + 1.1), n);
  screen(cg, cg.name + "_GSMR", radioTex(), 0.24, 0.18, new THREE.Vector3(X(0.62), 0.78, FC + 1.06), n);
  /* rijremhendel (beweegbaar in Godot: node *_Hendel draait om y), knoppen, noodrem */
  const lv = new THREE.Group(); lv.name = cg.name + "_Hendel"; lv.position.set(X(0.8), 0.5, FC + 0.9); lv.rotation.y = 0.35; cg.add(lv);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.17, 14).rotateX(Math.PI / 2).translate(0, 0, 0.085), M.alu); st.name = lv.name + "_Stang"; lv.add(st);
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 20, 14).translate(0, 0, 0.18), M.rubber); kn.name = lv.name + "_Knop"; lv.add(kn);
  col.add("rubber", rboxG(0.22, 0.07, 0.012, 0.01).applyMatrix4(new THREE.Matrix4().makeRotationY(0.35)).translate(X(0.82), 0.5, FC + 0.905));
  const kb = (c, e) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: e || 0, roughness: 0.35 }); m.name = "HS_Knop_" + c.toString(16); return m; };
  [[0xffc917, 0x3a2b00], [0x1fd38a, 0x0a5a38], [0x1fd38a, 0x0a5a38], [0x4d7cff, 0x1a2c66], [0xffffff, 0x333333]].forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.016, 20).rotateX(Math.PI / 2), kb(c[0], c[1])); b.name = cg.name + "_Knop_" + (i + 1); b.position.set(X(0.83), -0.33 + i * 0.065, FC + 0.918); cg.add(b);
    col.add("alu", new THREE.TorusGeometry(0.021, 0.004, 8, 24).translate(X(0.83), -0.33 + i * 0.065, FC + 0.912)); });
  const eb = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.04, 28).rotateX(Math.PI / 2), kb(0xd2283a)); eb.name = cg.name + "_Noodrem"; eb.position.set(X(0.86), -0.5, FC + 0.93); cg.add(eb);
  col.add("yel", new THREE.CylinderGeometry(0.055, 0.055, 0.01, 28).rotateX(Math.PI / 2).translate(X(0.86), -0.5, FC + 0.91));
  /* koppelknop (Scharfenbergkoppeling: boegdeuren open, koppeling uit); in Godot: node *_Koppelknop */
  const kk = new THREE.Mesh(rboxG(0.07, 0.07, 0.03, 0.012), kb(0x4d7cff, 0x1a2c66)); kk.name = cg.name + "_Koppelknop"; kk.position.set(X(0.86), 0.24, FC + 0.9); cg.add(kk);
  const kl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.035), new THREE.MeshStandardMaterial({ map: TX.kop || (TX.kop = cvTex(512, 112, (x) => { x.fillStyle = "#eef3fc"; x.font = "700 70px Outfit, sans-serif"; x.textBaseline = "middle"; x.fillText("KOPPELEN", 12, 60); })), transparent: true, alphaTest: 0.4 }));
  kl.material.name = "HS_Koppeltekst"; kl.name = cg.name + "_Koppeltekst"; kl.up.set(0, 0, 1); kl.position.set(X(0.9), 0.24, FC + 0.885); kl.lookAt(kl.position.clone().add(new THREE.Vector3(0.25, 0, 1))); cg.add(kl);
  /* machiniststoel */
  placeSeat(col, 0.56, X(1.62), 0, Math.PI, true, 1.05);
  col.build(cg.name, cg);
  cg.userData.eye = eye;
  return cg;
}

/* ---------- alles bij elkaar ---------- */
export function addBinnen(model, o) {
  o = o || {}; const ud = model.userData; if (ud.binnen) return ud.binnen;
  const { NOSE, LE, LM } = ud.dim, comp = ud.comp, prof = ud.endProf, out = [];
  ud.cars.forEach((car, i) => {
    const ci = comp[i], end = i === 0 || i === comp.length - 1, L = end ? LE : LM, nr = i + 1;
    const grp = new THREE.Group(); grp.name = "Rijtuig_" + nr + "_Interieur"; car.add(grp);
    const col = collector(), doors = [[end ? NOSE + 0.7 : 1.0, end ? NOSE + 1.9 : 2.1], [L - 2.1, L - 1.0]];
    const xa = end ? NOSE + 2.4 : 2.4, xb = L - 2.4, x0 = end ? NOSE + 2.4 : 2.6, ais = ci.k === 1 ? 0.27 : 0;
    /* balkons met de buitendeuren; bij een kopwagen tot aan de cabine */
    shell(col, grp, end ? CABW : 0, L);
    plainWall(col, end ? CABW : 0, xa, doors); plainWall(col, xb, L, doors);
    if (ci.b) { const xs = L * 0.42;
      saloon(col, grp, grp.name, { xa, xb: xs, k: 1, phase: x0, pitch: 2.25, nr });
      endWall(col, grp, xs, -1, 0, 0, grp.name + "_W");
      saloon(col, grp, grp.name + "_Bistro", { xa: xs, xb, k: 1, phase: x0, pitch: 2.6, nr, kind: "bistro" }); }
    else saloon(col, grp, grp.name, { xa, xb, k: ci.k, phase: x0, pitch: ci.k === 1 ? 2.25 : 1.9, nr, stilte: !!ci.s });
    endWall(col, grp, xa, 1, ais, ci.k, grp.name + "_W1"); endWall(col, grp, xb, -1, ais, ci.k, grp.name + "_W2");
    col.build(grp.name, grp);
    if (end) cabine(grp, prof, NOSE);
    out.push(grp);
  });
  ud.binnen = out; return out;
}
