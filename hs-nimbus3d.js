/* HS Materieel – Nimbus TGV in 3D, versie 2 (ES-module, three.js uit lib/three).
   Het hele stel van 8 rijtuigen (202 m) in code gebouwd naar images/nimbus-tgv.jpg. Vormen, kleuren en onderdelen: hs-nimbus-vorm.js; interieur en cabine: hs-nimbus-binnen.js.
   buildNimbus() = buitenkant; setPan, setDoors, setPers (personeelsdeuren) en setKop (boegdeuren + Scharfenbergkoppeling) zetten de stand 0..1.
   Assen: x = lengte (neus van rijtuig 1 op x = 0), y = breedte, z = hoogte. mount(el, {T, fr}) zet de viewer in el.
   Kopwagens: keuze B van de beheerder (31-12-2026): personeelsdeur in de zijkant, dichte wand, daarachter reizigers. Het aantal stoelen in 3D is precies n in COMP. */
import * as THREE from "./lib/three/three.module.min.js";
import { OrbitControls } from "./lib/three/OrbitControls.js";
import { RoomEnvironment } from "./lib/three/RoomEnvironment.js";
import { D, prof, zCap, LL, BOGE, PD, SPEC, ramen, WZ, EYE, DICHT, paintEnd, paintMid, bakhuid, loft, plaat, rechthoek, samen, bogie, koppeling, neusNis, omloop, blad, lijstBuiten, lijstBinnen, strook, ruitRand, buis, kopwand, balg, SPEL, DIK, mat, tex, mk, box, plane, soft, rub, alu, steel, iron, blk, yel, logo } from "./hs-nimbus-vorm.js?v=20261231j";

export const COMP = [
  { k: 1, n: 36, nl: "1e klas, achter de dichte wand van de cabine.", fr: "1re classe, derrière la cloison fermée de la cabine." },
  { k: 1, n: 60, nl: "1e klas met ruime stoelen in een 2+1-opstelling.", fr: "1re classe, sièges spacieux en 2+1." },
  { k: 1, b: 1, n: 24, nl: "1e klas en de bistro met raambar en zitbank.", fr: "1re classe et le bistro avec bar panoramique et banquette." },
  { k: 2, n: 84, nl: "2e klas.", fr: "2e classe." },
  { k: 2, s: 1, n: 84, nl: "2e klas met een stiltecoupé.", fr: "2e classe avec une voiture silence." },
  { k: 2, n: 84, nl: "2e klas.", fr: "2e classe." },
  { k: 2, n: 84, nl: "2e klas.", fr: "2e classe." },
  { k: 2, n: 52, nl: "2e klas, achter de dichte wand van de cabine.", fr: "2e classe, derrière la cloison fermée de la cabine." }];
export const DIM = { W: 1.45, ZB: 0.32, H: 4.0, LE: D.LE, LM: D.LM, NOSE: D.NOSE, GAP: D.GAP };
/* Scharfenbergkoppeling Type 10 achter twee boegdeuren (de neuspunt tot x = DX): kop ingetrokken op IN, uitgeschoven op UIT; HZ = hoogte boven de spoorstaaf; AF = afstand tussen de neuzen van twee gekoppelde stellen.
   Boegdeuren zoals bij een echte TGV: de helften gaan HOEK uit elkaar en schuiven dan SCHUIF naar achteren, de neus in. */
export const KOP = { DX: D.CAP, IN: 0.36, UIT: -0.5, HZ: 1.03, AF: 1.02, HOEK: 0.28, SCHUIF: 1.6 };

/* ---------------- model ---------------- */
const V3 = THREE.Vector3, P = Math.PI, GC = {};
const eens = (k, f) => GC[k] || (GC[k] = f());
/* rijen langs de kopwagen: dicht bij elkaar in de neus, met precies een rij op de naad van de boegdeuren */
const sEnd = (t) => t < 0.55 ? (9.6 / 26.5) * Math.pow(t / 0.55, 1.75) : 9.6 / 26.5 + (1 - 9.6 / 26.5) * (t - 0.55) / 0.45, uCap = 0.55 * Math.pow(D.CAP / 9.6, 1 / 1.75);
export function buildNimbus(o) {
  o = o || {}; const comp = o.comp || COMP, N = comp.length, { LE, LM, GAP } = D, g = new THREE.Group(), doors = [], pans = [], cars = [], kops = [], pers = [], huiden = new Set(); g.name = "Nimbus_TGV";
  const M = 96, rijen = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), id = (t) => t;
  const huidE = eens("hE", () => Object.assign(bakhuid(LE, prof, sEnd, paintEnd, 3072, 1024), { name: "HS_Bak_Kop" })), huidM = (k) => eens("h" + k, () => Object.assign(bakhuid(LM, () => prof(20), id, paintMid(SPEC[k]), 2048, 640), { name: "HS_Bak_" + k }));
  const glas = eens("glas", () => { const m = new THREE.MeshStandardMaterial({ color: 0x0c1420, transparent: true, opacity: 0.24, roughness: 0.04, envMapIntensity: 1.4, depthWrite: false }); m.name = "HS_Ruit"; return m; });
  const led = eens("led", () => mat(0xffffff, { emissive: 0xdceeff, emissiveIntensity: 3 }, "Koplamp")), kapIn = eens("kapin", () => mat(0x343942, { roughness: 0.8 }, "Boegdeur_binnen")), donker = eens("dk", () => mat(0x1a1d23, { roughness: 0.8, side: THREE.DoubleSide }, "Nis"));
  /* deurbladen: buiten- en binnenkant elk een eigen textuur, het raam is echt open (alpha) met een rand en glas erin */
  const RD = [0.075, 1.62, 2.98], RP = [0.2, 1.98, 2.96], DZ = [1.2, 3.26], PZ = [1.2, 3.24];   /* [marge naast het raam, onder, boven] */
  const bladM = (k, b, z, rm, tek) => eens(k, () => { const h = z[1] - z[0], px = 620, TW = Math.round(b * px), TH = Math.round(h * px); const m = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.25, alphaTest: 0.5, map: tex(TW, TH, (x) => { const Y = (v) => (z[1] - v) * px; tek(x, TW, TH, Y, px); x.save(); x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000"; x.beginPath(); const X = rm[0] * px, w = TW - 2 * X, y = Y(rm[2]), hh = Y(rm[1]) - y, r = 0.06 * px; x.moveTo(X + r, y); x.arcTo(X + w, y, X + w, y + hh, r); x.arcTo(X + w, y + hh, X, y + hh, r); x.arcTo(X, y + hh, X, y, r); x.arcTo(X, y, X + w, y, r); x.fill(); x.restore(); }) }); m.name = "HS_" + k; return m; });
  const zwart = (x, TW, Y, px, rm) => { x.fillStyle = "#0b0e14"; const X = (rm[0] - 0.03) * px, y = Y(rm[2] + 0.03); x.beginPath(); x.roundRect ? x.roundRect(X, y, TW - 2 * X, Y(rm[1] - 0.03) - y, 0.085 * px) : x.rect(X, y, TW - 2 * X, Y(rm[1] - 0.03) - y); x.fill(); };
  const deurB = bladM("Deur", 0.5 - SPEL, DZ, RD, (x, w, h, Y, px) => { x.fillStyle = "#c0c5cf"; x.fillRect(0, 0, w, h); x.fillStyle = "#142142"; x.fillRect(0, Y(1.42), w, h); zwart(x, w, Y, px, RD); x.fillStyle = "#ffc917"; x.fillRect(w * 0.3, Y(1.53), w * 0.4, 9); });
  const deurI = bladM("Deur_binnen", 0.5 - SPEL, DZ, RD, (x, w, h, Y, px) => { x.fillStyle = "#d5d7da"; x.fillRect(0, 0, w, h); x.fillStyle = "#5c6370"; x.fillRect(0, Y(1.5), w, h); zwart(x, w, Y, px, RD); x.fillStyle = "#ffc917"; x.fillRect(0, Y(1.52), w, 12); });
  const persB = bladM("Personeelsdeur", PD[1] - PD[0] - 2 * SPEL, PZ, RP, (x, w, h, Y, px) => { x.fillStyle = "#c3c8d2"; x.fillRect(0, 0, w, h); x.fillStyle = "#142142"; x.fillRect(0, Y(1.42), w, h); zwart(x, w, Y, px, RP); x.fillStyle = "#3a4150"; x.font = "600 42px Outfit, sans-serif"; x.textAlign = "center"; x.fillText("PERSONEEL", w / 2, Y(1.82)); x.fillText("PERSONNEL", w / 2, Y(1.74)); });
  const persI = bladM("Personeelsdeur_binnen", PD[1] - PD[0] - 2 * SPEL, PZ, RP, (x, w, h, Y, px) => { x.fillStyle = "#aab0ba"; x.fillRect(0, 0, w, h); x.fillStyle = "#4b5260"; x.fillRect(0, Y(1.5), w, h); zwart(x, w, Y, px, RP); });
  const rubD = eens("rubD", () => mat(0x1c1f25, { roughness: 0.7, side: THREE.DoubleSide }, "Deurrubber")), lijI = eens("lijI", () => mat(0x9aa1ad, { roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }, "Deurlijst")), dGlas = eens("dGlas", () => { const m = new THREE.MeshStandardMaterial({ color: 0x18222f, transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }); m.name = "HS_Deurglas"; return m; }), chr = eens("chr", () => mat(0xd9dce1, { metalness: 0.95, roughness: 0.16 }, "Chroom"));
  /* één blad: groep met oorsprong o, naam nm */
  const maakBlad = (key, x0, x1, z, sd, recht, o, rm, mb, mi, nm, par) => { const q = eens(key, () => blad(x0, x1, z[0], z[1], sd, recht, o, [x0 + rm[0], x1 - rm[0], rm[1], rm[2]])), b = new THREE.Group(); b.name = nm; b.position.set(...o); [["Buiten", q.buiten, mb], ["Binnen", q.binnen, mi], ["Rand", q.rand, rubD], ["Raamrand", q.raam, rubD], ["Glas", q.glas, dGlas]].forEach(([n, ge, m]) => { const e = mk(ge, m, 0, 0, 0, b); e.name = nm + "_" + n; if (n === "Glas") e.castShadow = false; }); par.add(b); return b; };
  const plaatje = (txt, bg, fg) => eens("p" + txt + bg, () => { const m = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -3, map: tex(128, 128, (x) => { x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(3, 3, 122, 122, 20) : x.rect(3, 3, 122, 122); x.fill(); x.fillStyle = fg; x.font = "700 84px Outfit, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 64, 70); }) }); m.name = "HS_Nummer_" + txt; return m; });
  const tekst = (t, w, c, px = 150) => eens("t" + t, () => { const m = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -3, map: tex(1024, 215, (x) => { x.fillStyle = c; x.font = "500 " + px + "px Outfit, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 512, 112); }) }); m.name = "HS_Tekst"; return m; });

  /* neus van een kopwagen: boegdeuren (twee helften van de neuspunt), schot, koppeling */
  function neus(car) { const K = { doors: [], cp: null }, us = rijen(0, uCap, 34), w = prof(D.CAP).w - 0.04;
    [-1, 1].forEach((sd) => { const pv = new THREE.Group(); pv.name = car.name + "_Boegdeur_" + (sd > 0 ? "L" : "R"); pv.position.set(D.CAP, sd * w, 0); car.add(pv); const ge = eens("kap" + sd, () => loft(LE, prof, sEnd, us, M, { half: sd, eind: [0] })); mk(ge, huidE, -D.CAP, -sd * w, 0, pv).name = pv.name + "_Paneel"; mk(eens("kapb" + sd, () => { const q = ge.clone(), I = q.index.array, n = q.attributes.normal; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; return q; }), kapIn, -D.CAP, -sd * w, 0, pv).name = pv.name + "_Binnen"; K.doors.push({ g: pv, sd }); });
    const nis = new THREE.Group(); nis.name = car.name + "_Nis"; car.add(nis); nis.add(neusNis(donker)); samen(nis, nis.name);
    const cp = koppeling(); cp.name = car.name + "_Koppeling"; samen(cp, cp.name); cp.position.set(KOP.IN, 0, KOP.HZ); car.add(cp); K.cp = cp; return K; }
  /* dubbele deur in de bak: twee bladen die eerst naar buiten komen en dan elk hun eigen kant op schuiven; lijst en drempel zitten vast aan de bak */
  const deur = (car, G, c, sd, recht, nm) => { const h = 0.5, y0 = sd * 1.45, k = sd + "_" + c.toFixed(2), g2 = new THREE.Group(); g2.name = nm; car.add(g2); mk(eens("lb" + k, () => lijstBuiten(c - h, c + h, DZ[0], DZ[1], sd, recht)), rubD, 0, 0, 0, G); mk(eens("li" + k, () => lijstBinnen(c - h, c + h, DZ[0], DZ[1], sd, recht)), lijI, 0, 0, 0, G);
    box(0.97, 0.1, 0.05, alu, c, sd * 1.355, 1.231, G); box(0.97, 0.025, 0.004, yel, c, sd * 1.385, 1.258, G);
    [-1, 1].forEach((dir) => { const a = dir < 0 ? c - h + SPEL : c + 0.003, b = dir < 0 ? c - 0.003 : c + h - SPEL, o = [(a + b) / 2, y0, 2.23], m = maakBlad("bl" + k + dir, a, b, [DZ[0] + SPEL, DZ[1] - SPEL], sd, recht, o, RD, deurB, deurI, nm + (dir < 0 ? "_A" : "_B"), g2); doors.push({ m, x0: o[0], y0, sd, dir, t: 0 }); }); };

  let off = 0, nb = 0;
  const bog = (x) => { const b = new THREE.Group(); b.name = "Draaistel_" + (++nb); eens("bogie", () => samen(bogie(), "D")).children.forEach((c) => { const m = new THREE.Mesh(c.geometry, c.material); m.name = b.name + c.name.slice(1); m.castShadow = true; b.add(m); }); b.position.x = x; g.add(b); };
  for (let k = 0; k < N; k++) {
    const end = k === 0 || k === N - 1, L = end ? LE : LM, flip = k === N - 1 && k > 0, ci = comp[k], car = new THREE.Group(), sk = end ? "kop" : ci.b ? "bis" : ci.k === 1 ? "k1" : "k2", hd = end ? huidE : huidM(sk); car.name = "Rijtuig_" + (k + 1); huiden.add(hd); hd.alphaTest = DICHT;
    const bak = mk(eens("bak" + (end ? 1 : 0), () => end ? loft(LE, prof, sEnd, [...rijen(uCap, 0.55, 76), ...rijen(0.55, 1, 10).slice(1)], M) : loft(LM, () => prof(20), id, rijen(0, 1, 10), M)), hd, 0, 0, 0, car); bak.name = car.name + "_Bak";
    const G = new THREE.Group(); G.name = car.name + "_Details"; car.add(G);
    (end ? [[L, 1]] : [[0, -1], [L, 1]]).forEach(([x, n]) => mk(eens("kw" + x, () => kopwand(x, n, 0.86, 1.27, 3.27)), eens("kwM", () => mat(0x20242c, { roughness: 0.6, side: THREE.DoubleSide }, "Kopwand")), 0, 0, 0, G));
    [-1, 1].forEach((sd) => { /* glas over de raamband */
      SPEC[sk].forEach(([a, , b]) => mk(eens("gl" + sd + a + "_" + b, () => plaat(rechthoek(a - 0.1, b, WZ[0], WZ[1]), end ? 6 : 1, 6, sd, 0.008, undefined, !end)), glas, 0, 0, 0, G).castShadow = false);
      ramen(SPEC[sk]).forEach(([cx, w]) => mk(eens("rr" + sd + cx.toFixed(2) + w.toFixed(2) + (end ? "e" : ""), () => strook(omloop(cx - w / 2, cx + w / 2, WZ[0] + 0.03, WZ[1] - 0.03, 0.13, 5), [[0.022, 0.004], [0.018, 0.013], [-0.012, 0.013], [-0.014, -0.06]], sd, !end)), rubD, 0, 0, 0, G));
      const ds = end ? [[L - 1.55, -1, 2]] : [[1.55, 1, 1], [L - 1.55, -1, 2]];
      ds.forEach(([c, dir, nr]) => { deur(car, G, c, sd, !end, car.name + "_Deur_" + nr + (sd > 0 ? "L" : "R"));
        plane(0.3, 0.3, plaatje(String(ci.k), ci.k === 1 ? "#ffc917" : "#eef3fc", "#0b1020"), new V3(c - dir * 1.27, sd * 1.452, 3.1), new V3(0, sd, 0), G); plane(0.3, 0.3, plaatje(String(k + 1), "#1b2540", "#ffffff"), new V3(c - dir * 1.27, sd * 1.455, 1.72), new V3(0, sd, 0), G); });
      if (ci.k === 1) SPEC[sk].filter((q) => !(ci.b && q[1] === 2.6)).forEach(([a, , b]) => mk(plaat(rechthoek(a - 0.1, b, 3.03, 3.1), end ? 4 : 1, 1, sd, 0.004, undefined, !end), eens("gl1", () => mat(0xffc917, { roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }, "Streep_1e")), 0, 0, 0, G));
      if (ci.b) plane(1.9, 0.4, tekst("Bistro", 1.9, "#1b2540", 170), new V3(16, sd * 1.455, 3.24), new V3(0, sd, 0), G); if (ci.s) [["Stiltecoupé", 1.05], ["Voiture silence", -1.05]].forEach(([t, d]) => plane(1.9, 0.4, tekst(t, 1.9, "#1b2540", 138), new V3(12 + sd * d, sd * 1.455, 3.24), new V3(0, sd, 0), G));
      if (end) { plane(2.1, 0.44, tekst("Nimbus TGV", 2.1, "#ffffff"), new V3(13.6, sd * 1.456, 1.62), new V3(0, sd, 0), G);
        mk(eens("led" + sd, () => plaat((s, t) => { const a = LL[0], b = LL[1], c = LL[2], d = LL[3], x = (1 - s) * ((1 - t) * a[0] + t * d[0]) + s * ((1 - t) * b[0] + t * c[0]), z = (1 - s) * ((1 - t) * a[1] + t * d[1]) + s * ((1 - t) * b[1] + t * c[1]); return [x, z]; }, 14, 4, sd, 0.008)), led, 0, 0, 0, G);
        /* personeelsdeur: scharniert op de binnenrand, zodat hij vrij naar binnen draait */
        const pn = car.name + "_Personeelsdeur_" + (sd > 0 ? "L" : "R"), o = [PD[1] - SPEL, sd * (1.456 - DIK), 2.22], pv = maakBlad("pd" + sd, PD[0] + SPEL, PD[1] - SPEL, [PZ[0] + SPEL, PZ[1] - SPEL], sd, true, o, RP, persB, persI, pn, car); pers.push({ g: pv, sd });
        mk(eens("plb" + sd, () => lijstBuiten(PD[0], PD[1], PZ[0], PZ[1], sd, true)), rubD, 0, 0, 0, G); mk(eens("pli" + sd, () => lijstBinnen(PD[0], PD[1], PZ[0], PZ[1], sd, true)), lijI, 0, 0, 0, G); box(0.9, 0.1, 0.05, alu, (PD[0] + PD[1]) / 2, sd * 1.355, 1.231, G);
        [1, -1].forEach((n) => { const y = n > 0 ? 0.045 : -0.035 - DIK + 0.02, r2 = mk(new THREE.CylinderGeometry(0.011, 0.011, 0.26, 10).rotateX(P / 2), chr, PD[0] + 0.1 - o[0], sd * (DIK + (n > 0 ? 0.04 : -DIK - 0.04)), 1.9 - o[2], pv); r2.name = pn + "_Greep_" + (n > 0 ? "buiten" : "binnen"); [-0.1, 0.1].forEach((q, i) => { box(0.016, 0.045, 0.016, chr, PD[0] + 0.1 - o[0], sd * (DIK + (n > 0 ? 0.02 : -DIK - 0.02)), 1.9 + q - o[2], pv).name = r2.name + "_Voet" + (i + 1); }); });
        const gr = mk(new THREE.CylinderGeometry(0.016, 0.016, 1.1, 10).rotateX(P / 2), chr, PD[0] - 0.1, sd * 1.49, 1.95, G); [0.55, -0.55].forEach((q) => box(0.02, 0.06, 0.02, gr.material, PD[0] - 0.1, sd * 1.465, 1.95 + q, G));
        const a = []; for (let i = 0; i <= 12; i++) { const x = 2.35 + i * 0.115, y = sd * (0.12 + i * 0.04), q = prof(x); a.push(new V3(x, y, q.zt + 0.012 - Math.pow(Math.abs(y) / q.w, 3) * 0.35)); } mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(a), 18, 0.013, 6), rub, 0, 0, 0, G); } });
    if (end) { mk(eens("ruit", () => { const src = loft(LE, prof, sEnd, rijen(uCap, 0.55, 110), M), q = src.attributes.position, nn = src.attributes.normal, I = src.index.array, k2 = []; const ok = (i) => { const x = q.getX(i), z = q.getZ(i); return x > 1.98 && x < 7.2 && z > zCap(x) + 0.03; }; for (let i = 0; i < I.length; i += 3) if (ok(I[i]) && ok(I[i + 1]) && ok(I[i + 2])) k2.push(I[i], I[i + 1], I[i + 2]); for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) + nn.getX(i) * 0.006, q.getY(i) + nn.getY(i) * 0.006, q.getZ(i) + nn.getZ(i) * 0.006); src.setIndex(k2); return src; }), glas, 0, 0, 0, G).castShadow = false; mk(eens("rrand", () => buis(ruitRand(-0.002), 0.012, true, 160)), rubD, 0, 0, 0, G); box(4.3, 2.4, 0.04, blk, BOGE, 0, 1.1, G); kops.push(neus(car)); }
    /* balgen aan de kant van het volgende rijtuig */
    if (k === 1 || k === N - 2) { const pg = new THREE.Group(); pg.name = "Stroomafnemer_" + (pans.length + 1); const n = pg.name, arm = (l, r1, r2) => new THREE.CylinderGeometry(r2, r1, l, 12).rotateZ(-P / 2).translate(l / 2, 0, 0), part = (nm, ...ms) => { const q = new THREE.Group(); q.name = n + "_" + nm; ms.forEach(([ge, m, x, y, z]) => mk(ge, m, x || 0, y || 0, z || 0, q)); samen(q, q.name + "_Deel"); pg.add(q); return q; }, is = eens("iso", () => mat(0x7a2f22, { roughness: 0.35 }, "Isolator"));
      const vt = []; [-0.62, 0.62].forEach((x) => [-0.48, 0.48].forEach((y) => { vt.push([new THREE.CylinderGeometry(0.035, 0.035, 0.26, 12).rotateX(P / 2), is, x, y, 0.13]); [0.05, 0.11, 0.17, 0.23].forEach((z) => vt.push([new THREE.CylinderGeometry(0.07, 0.07, 0.018, 16).rotateX(P / 2), is, x, y, z])); })); vt.push([new THREE.BoxGeometry(1.5, 0.08, 0.06), steel, 0, 0.48, 0.29], [new THREE.BoxGeometry(1.5, 0.08, 0.06), steel, 0, -0.48, 0.29], [new THREE.BoxGeometry(0.08, 1.04, 0.06), steel, -0.6, 0, 0.29], [new THREE.BoxGeometry(0.08, 1.04, 0.06), steel, 0.6, 0, 0.29], [new THREE.CylinderGeometry(0.06, 0.06, 0.6, 14).rotateZ(P / 2), rub, -0.1, 0.22, 0.34]); part("Voet", ...vt);
      const a1 = part("Onderarm", [arm(1.5, 0.055, 0.04), steel], [new THREE.CylinderGeometry(0.05, 0.05, 0.34, 12), steel]), a2 = part("Bovenarm", [arm(1.4, 0.034, 0.026), steel, 0, 0.09, 0], [arm(1.4, 0.034, 0.026), steel, 0, -0.09, 0], [new THREE.CylinderGeometry(0.045, 0.045, 0.3, 12), steel]);
      const kool = eens("kool", () => mat(0x24262a, { roughness: 0.6 }, "Sleepstuk")), head = part("Sleepstuk", [new THREE.BoxGeometry(0.05, 1.15, 0.045), kool, -0.17], [new THREE.BoxGeometry(0.05, 1.15, 0.045), kool, 0.17], [new THREE.BoxGeometry(0.4, 0.03, 0.03), steel, 0, 0.4, -0.02], [new THREE.BoxGeometry(0.4, 0.03, 0.03), steel, 0, -0.4, -0.02], [new THREE.CylinderGeometry(0.02, 0.02, 0.3, 10), steel, 0, 0, -0.03]);
      const hr = []; [-0.17, 0.17].forEach((x) => [-1, 1].forEach((s) => hr.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(x, s * 0.56, -0.05), new V3(x, s * 0.74, -0.07), new V3(x, s * 0.88, -0.15), new V3(x, s * 0.95, -0.27)]), 10, 0.013, 6), steel]))); const horns = part("Hoorns", ...hr);
      pg.position.set(L * 0.62, 0, 3.96); car.add(pg); pans.push({ g: pg, a1, a2, head, horns, t: 0, px: -0.6, pz: 0.32 }); }
    samen(G, G.name);
    if (flip) { car.rotation.z = P; car.position.x = off + L; } else car.position.x = off; car.userData = { nr: k + 1, ci, x0: off, L }; g.add(car); cars.push(car);
    if (k === 0) bog(off + BOGE); if (k < N - 1) { bog(off + L + GAP / 2); const bl = balg(GAP); bl.name = "Balg_" + (k + 1); bl.position.x = off + L; samen(bl, bl.name); g.add(bl); }
    if (k === N - 1 && k > 0) bog(off + L - BOGE); off += L + GAP;
  }
  g.userData = { length: off - GAP, doors, pans, cars, kops, pers, huiden, comp, dim: DIM, endProf: prof }; setPan(g, 0); setDoors(g, 0); setKop(g, 0); setPers(g, 0); return g;
}
/* stand van de stroomafnemers: 0 = neer, 1 = tegen de rijdraad */
export function setPan(g, a) { g.userData.pans.forEach((p) => { p.t = a; const t1 = 0.06 + 0.39 * a, t2 = 0.05 + 0.45 * a, l1 = 1.5, l2 = 1.4; p.a1.position.set(p.px, 0, p.pz); p.a1.rotation.set(0, -t1, 0); const kx = p.px + l1 * Math.cos(t1), kz = p.pz + l1 * Math.sin(t1); p.a2.position.set(kx, 0, kz); p.a2.rotation.set(0, -(P - t2), 0); const hx = kx - l2 * Math.cos(t2), hz = kz + l2 * Math.sin(t2); p.head.position.set(hx, 0, hz); p.horns.position.set(hx, 0, hz + 0.05); }); }
/* koppeling: 0 = boegdeuren dicht en koppeling ingetrokken, 1 = deuren in de neus geschoven en koppeling uit (eerst de deuren uit elkaar, dan naar binnen, dan de koppeling) */
export function setKop(g, a) { const cl = (v) => Math.max(0, Math.min(1, v)), r = cl(a / 0.18), s = cl((a - 0.14) / 0.46), c = cl((a - 0.56) / 0.44); (g.userData.kops || []).forEach((k) => { k.t = a; k.doors.forEach((x) => { x.g.rotation.z = -x.sd * KOP.HOEK * r; x.g.position.x = KOP.DX + KOP.SCHUIF * s; x.g.position.z = 0.05 * cl((s - 0.35) / 0.3); }); k.cp.position.x = KOP.IN + (KOP.UIT - KOP.IN) * c; }); }
/* personeelsdeuren van de cabine: draaien naar binnen */
export function setPers(g, a) { g.userData.pers.forEach((d) => { d.g.rotation.z = d.sd * 1.45 * a; }); }
/* reizigersdeuren: 0 = dicht, 1 = open (eerst 9 cm naar buiten, dan elk blad opzij langs de bak) */
export function setDoors(g, a) { g.userData.doors.forEach((d) => { d.t = a; const out = Math.min(1, a / 0.3), side = Math.max(0, (a - 0.25) / 0.75); d.m.position.x = d.x0 + d.dir * 0.5 * side; d.m.position.y = d.y0 + d.sd * 0.09 * out; }); }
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
  key(0xffffff, 3.0, -20, -34, 26); key(0xbccbff, 1.8, 30, 25, 14); sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x101830, 0.9));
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
      try { const B2 = await import("./hs-nimbus-binnen.js?v=20261231j"); await B2.laadSchermen(); B2.addBinnen(t); BIN = B2; } catch (e) { S.busy = false; BIN = null; ui(); return; } S.busy = false; }
    S.inside = kind; S.sel = n; S.spin = false; fly = null; G.rotation.z = 0; G.updateMatrixWorld(true);
    const car = t.userData.cars[n - 1], end = n === 1 || n === COMP.length;
    let eye, look;
    if (kind === "cab") { eye = EYE.clone().add(new THREE.Vector3(0.3, 0, 0.02)); look = new THREE.Vector3(-1, 0, -0.2); }
    else { const xa = end ? 10.9 : 2.4, ais = COMP[n - 1].k === 1 ? 0.3 : 0; eye = new THREE.Vector3(xa + 0.2, ais, 1.25 + 1.62); look = new THREE.Vector3(1, -ais * 0.02, -0.07); }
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
  el.n3d = { S, model: t, go, enter, vlieg: (van, naar) => { fly = null; ctl.minDistance = 3; cam.position.copy(van); ctl.target.copy(naar); ctl.update(); }, kijk: (van, naar) => { cam.position.copy(van); ctl.target.copy(van).addScaledVector(naar.clone().sub(van).normalize(), 0.3); ctl.update(); }, state: () => ({ kop: S.kop, kopX: t.userData.kops[0].cp.position.x, inside: S.inside, busy: S.busy, pan: S.pan, door: S.door, sel: S.sel, spin: S.spin, ready: S.ready, frames: S.frames, panZ: t.userData.pans[0].head.position.z, doorX: t.userData.doors[0].m.position.x - t.userData.doors[0].x0 }) };
  return el.n3d;
}
