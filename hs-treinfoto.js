/* HS Treinfoto: maakt een foto van een HS-trein uit het 3D-model (HS Social, Materieel, ontwerp B "Onderweg").
   De trein staat op dubbelspoor in de avondzon. maakFoto(key, { w, h, hoek, deur }) → Promise<{ cv, bak, mot, stoel }>.
   hoek: "voor" (schuin van voren) | "zij" (van opzij) | "neus" (recht van voren). Eén renderer en één trein tegelijk in het geheugen.
   Alle zelfde modules en versies als HS Materieel; x langs de trein (neus op 0), y dwars, z omhoog. */
import { THREE } from "./hs-nimbus-vorm.js?v=20261231j";
import { RoomEnvironment } from "./lib/three/RoomEnvironment.js";
const V = { trein: "20270101e", nimbus: "20261231j" };
let R = null, SC = null, zon = null, T = null, TK = "", rij = Promise.resolve();
/* vaste willekeur: het landschap is op elke foto hetzelfde */
const gooi = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function korrel(kleur, n, teken) { const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"), r = gooi(11); x.fillStyle = kleur; x.fillRect(0, 0, 512, 512); for (let i = 0; i < n; i++) teken(x, r); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function begin() {
  if (R) return; const c = document.createElement("canvas"), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); /* geen WebGL: gooit een fout, HS Social valt terug op de tekening */
  c.addEventListener("webglcontextlost", () => { R = SC = T = null; TK = ""; });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(1);
  const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.62; sc.fog = new THREE.Fog(0xd99a78, 60, 620);
  zon = new THREE.DirectionalLight(0xffecd8, 3.1); zon.position.set(-34, -40, 13); zon.target.position.set(20, 0, 0); zon.castShadow = true; Object.assign(zon.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 200 }); const sm = Math.min(4096, r.capabilities.maxTextureSize); zon.shadow.mapSize.set(sm, sm); zon.shadow.bias = -0.0006; sc.add(zon, zon.target);
  const koel = new THREE.DirectionalLight(0xbccbff, 1.4); koel.position.set(-30, 25, 14); sc.add(koel, new THREE.HemisphereLight(0x9db4e8, 0x2a2018, 0.45));
  const std = (o) => new THREE.MeshStandardMaterial(o), rail = std({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.3 }), mast = std({ color: 0x7c838c, metalness: 0.6, roughness: 0.5 });
  const bak = (a, b, h, m, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(a, b, h), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; sc.add(q); };
  const X0 = -250, X1 = 460, l = X1 - X0, mx = (X0 + X1) / 2, M = new THREE.Matrix4();
  [0, 4.3].forEach((dy) => { [-0.7535, 0.7535].forEach((y) => bak(l, 0.07, 0.16, rail, mx, y + dy, -0.08)); const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 2.5, 0.18), std({ color: 0x6b6762, roughness: 0.95 }), Math.floor(l / 0.62)); for (let i = 0; i < im.count; i++) { M.setPosition(X0 + i * 0.62, dy, -0.24); im.setMatrixAt(i, M); } im.receiveShadow = true; im.frustumCulled = false; sc.add(im); });
  const steen = korrel("#5b5650", 9000, (x, r) => { const v = 60 + r() * 90; x.fillStyle = `rgb(${v + 8},${v + 3},${v - 4})`; x.fillRect(r() * 512, r() * 512, 3 + r() * 5, 3 + r() * 4); }); steen.repeat.set(l / 3, 4);
  const gras = korrel("#39472b", 14000, (x, r) => { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,.10)" : "rgba(255,240,170,.08)"; x.fillRect(r() * 512, r() * 512, 2, 3 + r() * 5); }); gras.repeat.set(260, 260);
  const vlak = (a, b, t, x, y, z) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(a, b), std({ map: t, roughness: 1 })); q.position.set(x, y, z); q.receiveShadow = true; sc.add(q); }; vlak(l, 11, steen, mx, 2.15, -0.3); vlak(2600, 2600, gras, 0, 0, -0.55);
  const r1 = gooi(7), heuvel = std({ color: 2832973, roughness: 1 });
  for (let i = 0; i < 46; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), heuvel); h.scale.set(70 + r1() * 120, 40 + r1() * 50, 8 + r1() * 24); h.position.set(-300 + r1() * 1000, 190 + r1() * 330, -4); sc.add(h); }
  /* bomen: getekende loofbomen (stam, takken en duizenden blaadjes, licht van links) die altijd naar de camera kijken */
  const boom = [3, 17, 29, 41].map((z) => { const r2 = gooi(z), c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"), lob = []; x.strokeStyle = "#1a1512"; x.lineCap = "round"; x.lineWidth = 17; x.beginPath(); x.moveTo(256, 512); x.lineTo(256, 300); x.stroke();
    for (let i = 0; i < 15; i++) { const h = r2(), a = r2() * 6.28, br = 130 * Math.sin(Math.PI * (0.16 + 0.72 * h)); lob.push([256 + Math.cos(a) * br, 385 - h * 290, 52 + r2() * 34]); } x.lineWidth = 6; lob.forEach((l) => { x.beginPath(); x.moveTo(256, 410); x.quadraticCurveTo(256, l[1] + 50, l[0], l[1]); x.stroke(); });
    lob.sort((p, q) => q[1] - p[1]).forEach((l) => { for (let i = 0; i < 900; i++) { const a = r2() * 6.28, d = Math.sqrt(r2()) * l[2] * (0.9 + 0.22 * r2()), dx = Math.cos(a) * d, dy = Math.sin(a) * d * 0.86, li = Math.max(0, Math.min(1, 0.42 - dx / l[2] * 0.34 - dy / l[2] * 0.4 + (r2() - 0.5) * 0.3 - (l[1] - 200) / 900)); x.fillStyle = `rgb(${Math.round(22 + li * 74)},${Math.round(31 + li * 62)},${Math.round(25 + li * 26)})`; x.beginPath(); x.ellipse(l[0] + dx, l[1] + dy, 2 + r2() * 3, 1.4 + r2() * 2, r2() * 3, 0, 7); x.fill(); } });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, alphaTest: 0.35, fog: true }); });
  for (let i = 0; i < 240; i++) { const b = new THREE.Sprite(boom[i % 4]), q = 7 + r1() * 6; b.center.set(0.5, 0.01); b.scale.set(q * (r1() < 0.5 ? -1 : 1), q, 1); b.position.set(-160 + r1() * 520, 26 + r1() * 120, -0.6); sc.add(b); }
  for (let x = -110; x < X1 - 40; x += 48) { bak(0.28, 0.28, 7.6, mast, x, 7.6, 3.4); bak(0.12, 8.2, 0.12, mast, x, 3.6, 6.5); }
  [0, 4.3].forEach((y) => { bak(l, 0.03, 0.03, mast, mx, y, 5.35); bak(l, 0.03, 0.03, mast, mx, y, 6.35); });
  R = r; SC = sc;
}
function weg(o) { o.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); o.removeFromParent(); }
async function trein(key) {
  if (TK === key && T) return T; if (T) { weg(T.t); T = null; TK = ""; }
  let t, deur, stoel = 0, bak, mot = 0, hoog;
  if (key === "nimbus") { const N = await import("./hs-nimbus3d.js?v=" + V.nimbus); t = N.buildNimbus(); N.setPan(t, 1); deur = N.setDoors; N.COMP.forEach((c) => { stoel += c.n; }); bak = N.COMP.length; hoog = 4; }
  else { const [B, I] = await Promise.all([import("./hs-treinen3d.js?v=" + V.trein), import("./hs-treinen-binnen.js?v=" + V.trein)]); if (!B.SPEC[key]) throw new Error("trein"); try { await I.laadBeelden(); } catch (e) { /* schermen blijven leeg */ }
    t = B.bouwTrein(key); B.zetPan(t, 1); deur = B.zetDeuren; const C = t.userData.cars; C.forEach((c) => { const o = c.userData.oms || {}; stoel += (o.n1 || 0) + (o.n2 || 0); if (c.userData.mot || c.userData.mod) mot++; }); bak = C.length - mot; hoog = B.SPEC[key].zt; }
  SC.add(t); TK = key; return (T = { t, deur, stoel, bak, mot, hoog });
}
/* stand van de camera: plek, richting (alleen vlak: rechte lijnen blijven recht), beeldhoek over de breedte; hor = hoogte van de horizon in beeld */
const HOEK = { voor: { p: [-11, -9, 1.5], t: [7, 0], b: 37, bw: 50 }, zij: { p: [0, -17, 1.6], t: [7.6, 0], b: 56, bw: 66 }, neus: { p: [-13, -3.1, 1.5], t: [2, 0.1], b: 28, bw: 42 } };
function lucht(w, h, hor) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, Math.min(h, hor * h * 1.07)); [[0, "#1b2f68"], [0.39, "#47589a"], [0.71, "#b9838c"], [0.89, "#eeb083"], [1, "#d99a78"]].forEach((s) => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, w, h); return [c, x]; }
async function foto(key, o) {
  begin(); const A = await trein(key); A.deur(A.t, o.deur ? 1 : 0);
  const k = HOEK[o.hoek] || HOEK.voor, a = o.w / o.h, breed = a > 1.3, hor = breed ? 0.66 : a < 0.7 ? 0.585 : a < 0.9 ? 0.6 : 0.605, bh = (breed ? k.bw : k.b) * Math.PI / 180, cam = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(bh / 2) / a) * 180 / Math.PI, a, 0.05, 1500);
  cam.up.set(0, 0, 1); cam.position.set(...k.p); cam.lookAt(k.t[0], k.t[1], k.p[2]); cam.setViewOffset(o.w, o.h, breed ? -0.13 * o.w : 0, (0.5 - hor) * o.h, o.w, o.h);
  R.setSize(o.w, o.h, false); R.render(SC, cam); const [c, x] = lucht(o.w, o.h, hor); x.drawImage(R.domElement, 0, 0); if (!R) throw new Error("webgl");
  return { cv: c, bak: A.bak, mot: A.mot, stoel: A.stoel };
}
/* foto's gaan één voor één; een fout houdt de volgende niet tegen */
export function maakFoto(key, o) { const p = rij.then(() => foto(key, o)); rij = p.catch(() => {}); return p; }
