// HS 3D-export (hs_3dexport.html, hs-3dexport.js): Nimbus TGV als .glb voor Godot. Geen WebGL nodig, draait ook op GitHub.
// node tests/export3d.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
/* glb lezen: kop "glTF", eerste stuk = JSON */
const glb = (buf) => { const magic = buf.toString("ascii", 0, 4), len = buf.readUInt32LE(12), type = buf.toString("ascii", 16, 20); return { magic, total: buf.readUInt32LE(8), json: type === "JSON" ? JSON.parse(buf.toString("utf8", 20, 20 + len)) : null }; };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const o = {}; if (process.env.CHROME) o.executablePath = process.env.CHROME;
  const browser = await chromium.launch(o);
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, acceptDownloads: true }); const OUT = [];
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (!/fonts\.g/.test(u)) OUT.push(u); r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto(base + "hs_3dexport.html"); await p.waitForFunction(() => !document.getElementById("go").disabled, null, { timeout: 60000 });
  const rows = await p.$$eval("#tb tr", (t) => t.map((r) => [...r.cells].map((c) => c.innerText.trim())));
  ok(rows.length === 8 && rows[0][2] === "0.00" && rows[0][1] === "1e klas" && rows[7][1] === "2e klas", "tabel: 8 rijtuigen, rijtuig 1 op x = 0 (1e klas), rijtuig 8 2e klas");
  ok(Math.abs(+rows[7][2] + +rows[7][3] - 202) < 0.6, "laatste rijtuig eindigt op 202 m (" + (+rows[7][2] + +rows[7][3]).toFixed(1) + ")");
  const get = async () => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 180000 }), p.click("#go")]); const f = await d.path(); return { name: d.suggestedFilename(), buf: fs.readFileSync(f) }; };
  /* hele stel met interieur en animaties */
  let d = await get(); if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, d.buf); let g = glb(d.buf), names = (g.json.nodes || []).map((x) => x.name);
  ok(d.name === "nimbus-tgv.glb" && g.magic === "glTF" && g.total === d.buf.length, "hele stel: nimbus-tgv.glb, geldig glb (" + (d.buf.length / 1048576).toFixed(1) + " MB)");
  ok([1, 2, 3, 4, 5, 6, 7, 8].every((i) => names.includes("Rijtuig_" + i) && names.includes("Rijtuig_" + i + "_Interieur")), "alle 8 rijtuigen met een interieur");
  ok(names.includes("Rijtuig_1_Cabine") && names.includes("Rijtuig_8_Cabine") && !names.includes("Rijtuig_4_Cabine"), "cabine in rijtuig 1 en 8, niet in de middenrijtuigen");
  ok(names.includes("Rijtuig_1_Cabine_Hendel") && names.includes("Rijtuig_1_Cabine_DMI_Beeld") && names.includes("Rijtuig_1_Cabine_Noodrem"), "cabine: hendel, DMI-scherm en noodrem hebben een naam");
  ok(["Menu_1_NL", "Menu_2_FR", "Menu_3_NL", "Menu_4_FR"].every((x) => names.includes("Rijtuig_3_Interieur_Bistro_" + x)) && names.includes("Rijtuig_5_Interieur_Stilte_1"), "bistro in rijtuig 3 met menuschermen om en om NL en FR, stiltebord in rijtuig 5");
  ok(names.filter((x) => /^Rijtuig_\d_Deur_\d[LR]$/.test(x)).length === 28 && names.includes("Stroomafnemer_1") && names.includes("Stroomafnemer_2_Sleepstuk"), "28 reizigersdeuren en 2 stroomafnemers met naam");
  ok(names.filter((x) => /^Draaistel_\d+$/.test(x)).length === 9, "9 draaistellen (Jacobs, tussen de rijtuigen)");
  const an = (g.json.animations || []).map((a) => a.name);
  ok(an.includes("Deuren_open") && an.includes("Stroomafnemer_op"), "animaties Deuren_open en Stroomafnemer_op");
  const dch = g.json.animations.find((a) => a.name === "Deuren_open").channels; ok(dch.length === 56 && dch.every((c) => c.target.path === "translation"), "Deuren_open beweegt alle 28 reizigersdeuren (56 bladen)");
  ok(["Rijtuig_1_Boegdeur_L", "Rijtuig_1_Boegdeur_R", "Rijtuig_8_Boegdeur_L", "Rijtuig_1_Koppeling", "Rijtuig_8_Koppeling", "Rijtuig_1_Nis", "Rijtuig_1_Cabine_Koppelknop"].every((x) => names.includes(x)), "Scharfenbergkoppeling in beide neuzen: boegdeuren, koppeling, nis, koppelknop in de cabine");
  const st = names.filter((x) => /_Stoel_\d+[A-D]$/.test(x)); ok(st.length === 508 && st.filter((x) => /^Rijtuig_4_/.test(x)).length === 84, "508 stoelen, elk met een eigen naam (rijtuig 4: 84)");
  ok(["Rijtuig_1_Personeelsdeur_L", "Rijtuig_1_Personeelsdeur_R", "Rijtuig_8_Personeelsdeur_L"].every((x) => names.includes(x)) && !names.includes("Rijtuig_4_Personeelsdeur_L"), "personeelsdeuren alleen in de kopwagens, in de zijkant");
  const kc = g.json.animations.find((a) => a.name === "Koppeling_uit"); ok(kc && kc.channels.filter((c) => c.target.path === "rotation").length === 4 && kc.channels.filter((c) => c.target.path === "translation").length === 6, "animatie Koppeling_uit: 4 boegdeuren draaien en schuiven de neus in, 2 koppelingen schuiven uit");
  ok(/1,02/.test(await p.innerText("main")), "pagina noemt de afstand tussen twee gekoppelde stellen (1,02 m)");
  const root = g.json.nodes[g.json.scenes[0].nodes[0]]; ok(root.name === "Nimbus_TGV" && root.rotation && Math.abs(root.rotation[0] + Math.SQRT1_2) < 1e-4, "wortel Nimbus_TGV: Z omhoog → Y omhoog (−90° om X)");
  const mats = (g.json.materials || []).map((m) => m.name);
  ok(mats.includes("HS_Scherm_OBIS") && mats.includes("HS_Scherm_OBIS_FR") && mats.includes("HS_Stof") && mats.includes("HS_Hoes") && mats.includes("HS_Cabinebekleding") && (g.json.images || []).length > 5, "materialen met naam (stof, hoes, cabine) en ingebakken textures");
  const tris = await p.evaluate(() => window.HS3DExport.last); ok(tris.meshes < 1400, "samengevoegd: " + tris.meshes + " meshes, " + tris.driehoeken.toLocaleString("nl-NL") + " driehoeken");
  ok(/Klaar/.test(await p.innerText("#res")) && /nimbus-tgv\.glb/.test(await p.innerText("#res")), "melding Klaar met de bestandsnaam");
  /* één rijtuig: 3 (bistro), zonder stroomafnemer */
  await p.selectOption("#nr", "3"); d = await get(); g = glb(d.buf); names = g.json.nodes.map((x) => x.name);
  ok(d.name === "nimbus-tgv-rijtuig-3.glb" && names.includes("Rijtuig_3") && !names.includes("Rijtuig_4") && !names.includes("Draaistel_1"), "rijtuig 3 los: alleen rijtuig 3");
  ok((g.json.animations || []).map((a) => a.name).join() === "Deuren_open", "rijtuig 3: alleen Deuren_open (geen stroomafnemer)");
  const r3 = g.json.nodes.find((x) => x.name === "Rijtuig_3"); ok(!r3.translation || Math.abs(r3.translation[0]) < 1e-6, "rijtuig 3 begint op x = 0");
  await p.selectOption("#nr", "8"); d = await get(); g = glb(d.buf); const r8 = g.json.nodes.find((x) => x.name === "Rijtuig_8");
  ok(r8 && Math.abs(r8.translation[0] - 26.5) < 0.01 && g.json.nodes.some((x) => x.name === "Rijtuig_8_Cabine"), "rijtuig 8 los: gedraaid, loopt van 0 tot 26,5 m, met cabine");
  ok((g.json.animations || []).map((a) => a.name).sort().join() === "Deuren_open,Koppeling_uit,Personeelsdeur_open", "rijtuig 8: Deuren_open, Koppeling_uit en Personeelsdeur_open");
  /* draaistel en zonder interieur */
  await p.check('input[name=wat][value=draaistel]'); d = await get(); g = glb(d.buf);
  ok(d.name === "nimbus-tgv-draaistel.glb" && g.json.nodes.some((x) => x.name === "Draaistel_1") && !(g.json.animations || []).length, "los draaistel, zonder animaties");
  await p.check('input[name=wat][value=stel]'); await p.uncheck("#bin"); await p.uncheck("#ani"); d = await get(); g = glb(d.buf); names = g.json.nodes.map((x) => x.name);
  ok(d.name === "nimbus-tgv-buiten.glb" && !names.some((x) => /Interieur|Cabine/.test(x)) && !(g.json.animations || []).length, "zonder interieur en animaties: alleen de buitenkant");
  /* talen */
  await p.evaluate(() => document.getElementById("bfr").click()); ok(/Nimbus TGV pour Godot/.test(await p.innerText("main")) && !/Nimbus TGV voor Godot/.test(await p.innerText("main")), "Frans: alleen Franse tekst");
  ok(!OUT.some((u) => /three|jsdelivr|unpkg/.test(u)), "three.js en de exporter komen uit de eigen repo");
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs[0] : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
