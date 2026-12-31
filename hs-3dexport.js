/* HS 3D-export: de Nimbus TGV als glTF-binair (.glb) voor Godot en andere 3D-programma's (ES-module, three.js uit lib/three).
   Zelfde model als HS Materieel (hs-nimbus3d.js) met interieur en cabine (hs-nimbus-binnen.js); niets dubbel gebouwd.
   Afspraken in het bestand: meters, Y omhoog (glTF), lengte langs X, nulpunt op de spoorstaaf (bovenkant rails = 0).
   Animaties: "Deuren_open" (3 s, dicht → open) en "Stroomafnemer_op" (2 s, neer → op); achteruit afspelen = dicht/neer.
   maak({ wat: "stel" | "rijtuig" | "draaistel", nr, binnen, anim }) → { naam, data (ArrayBuffer), info } */
import * as THREE from "./lib/three/three.module.min.js";
import { GLTFExporter } from "./lib/three/GLTFExporter.js";
import { buildNimbus, setDoors, setPan, COMP, DIM } from "./hs-nimbus3d.js?v=20261231b";
import { addBinnen } from "./hs-nimbus-binnen.js?v=20261231b";

const ss = (x) => x * x * (3 - 2 * x);
/* animaties bemonsteren met setDoors/setPan (de functies van de viewer), alleen voor de onderdelen in `binnen` */
function clips(model, keep) {
  const ud = model.userData, out = [], N = 16;
  const doors = ud.doors.filter((d) => keep(d.m)), pans = ud.pans.filter((p) => keep(p.g));
  if (doors.length) {
    const T = [], V = doors.map(() => []);
    for (let i = 0; i <= N; i++) { const f = i / N; T.push(3 * f); setDoors(model, ss(f)); doors.forEach((d, j) => V[j].push(d.m.position.x, d.m.position.y, d.m.position.z)); }
    setDoors(model, 0); out.push(new THREE.AnimationClip("Deuren_open", 3, doors.map((d, j) => new THREE.VectorKeyframeTrack(d.m.name + ".position", T, V[j]))));
  }
  if (pans.length) {
    const T = [], tr = []; pans.forEach((p) => ["a1", "a2", "head", "horns"].forEach((k) => tr.push({ o: p[k], P: [], Q: [] })));
    for (let i = 0; i <= N; i++) { const f = i / N; T.push(2 * f); setPan(model, ss(f)); tr.forEach((t) => { t.P.push(...t.o.position.toArray()); t.Q.push(...t.o.quaternion.toArray()); }); }
    setPan(model, 0); out.push(new THREE.AnimationClip("Stroomafnemer_op", 2, tr.flatMap((t) => [new THREE.VectorKeyframeTrack(t.o.name + ".position", T, t.P), new THREE.QuaternionKeyframeTrack(t.o.name + ".quaternion", T, t.Q)])));
  }
  return out;
}
const inside = (root) => (o) => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };

/* positie van elk rijtuig in het hele stel (voor wie losse rijtuigen achter elkaar zet) */
export function indeling() {
  const m = buildNimbus(); return { lengte: m.userData.length, gap: DIM.GAP, rijtuigen: m.userData.cars.map((c, i) => ({ nr: i + 1, x: c.userData.x0, lengte: c.userData.L, klasse: COMP[i].k })) };
}

export async function maak(o) {
  o = Object.assign({ wat: "stel", nr: 1, binnen: true, anim: true }, o || {});
  const model = buildNimbus(); if (o.binnen && o.wat !== "draaistel") addBinnen(model);
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2;            /* Z omhoog (model) → Y omhoog (glTF) */
  let naam, keep = () => true, wat;
  if (o.wat === "rijtuig") {
    const car = model.userData.cars[o.nr - 1]; if (!car) throw new Error("rijtuig");
    const flip = car.rotation.z !== 0; car.position.set(flip ? car.userData.L : 0, 0, 0);    /* rijtuig van x = 0 tot zijn lengte, in de rijrichting van het stel */
    model.remove(car); root.add(car); root.name = car.name; keep = inside(car); naam = "nimbus-tgv-rijtuig-" + o.nr; wat = car.name;
  } else if (o.wat === "draaistel") {
    const b = model.getObjectByName("Draaistel_1"); model.remove(b); b.position.set(0, 0, 0); root.add(b); root.name = "Draaistel"; keep = () => false; naam = "nimbus-tgv-draaistel"; wat = "Draaistel";
  } else { root.add(model); root.name = "Nimbus_TGV"; naam = "nimbus-tgv"; wat = model.name; }
  root.updateMatrixWorld(true);
  const animations = o.anim ? clips(model, keep) : [];
  root.traverse((x) => { x.userData = {}; });                                   /* interne gegevens van de viewer niet meesturen (de exporter zet userData in "extras") */
  const data = await new GLTFExporter().parseAsync(root, { binary: true, animations, onlyVisible: true, maxTextureSize: 2048 });
  let meshes = 0, tris = 0; root.traverse((x) => { if (x.isMesh) { meshes++; const g = x.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return { naam: naam + (o.binnen || o.wat === "draaistel" ? "" : "-buiten") + ".glb", data, info: { wat, meshes, driehoeken: Math.round(tris), animaties: animations.map((a) => a.name), bytes: data.byteLength } };
}
