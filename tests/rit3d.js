// HS 3D-rit (hs_rit3d.html + hs-rit3d.js, de echte HS DMI in een iframe). Draait echt in de browser (WebGL via SwiftShader).
// Lokaal: node tests/rit3d.js   (SHOTS=1 bewaart schermafbeeldingen in /tmp)
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const NET = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8"));
const N = NET.net || NET, st = (nm) => N.st.find((s) => s.n === nm), A = st("Rutledge Centraal"), B = st("Rutledge Airport");
const KM = Math.hypot(A.x - B.x, A.y - B.y) * (+N.cfg.scale || 3) * 1000;
/* zoals in het echte HS Net: Rutledge Centraal 16 sporen (kopstation), Rutledge Airport 22; de HST vertrekt van spoor 8 en komt aan op spoor 10 */
A.sp = 16; B.sp = 22; { const l = N.ln.find((x) => x.id === "L1"); l.stops.find((q) => q.s === A.id).tr = "8"; l.stops.find((q) => q.s === B.id).tr = "10"; }
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const o = { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] }; if (process.env.CHROME) o.executablePath = process.env.CHROME;
  const browser = await chromium.launch(o);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const OUT = [];
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (!/fonts\.g/.test(u)) OUT.push(u); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: N } : { ok: true }) }); });
  const p = await ctx.newPage(); const errs = [];
  if (+process.env.SLOW > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: +process.env.SLOW }); console.log("(processor " + process.env.SLOW + "× trager, zoals op GitHub)"); } p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|AudioContext/.test(m.text())) errs.push(m.text()); });
  await p.goto(base + "hs_rit3d.html?r3dtest=1");
  await p.waitForFunction(() => { const s = window.HSRit3D && window.HSRit3D.state(); return s && s.phase === "board" && s.world && s.world.ready && s.world.frames > 3; }, null, { timeout: 120000 });
  const S = () => p.evaluate(() => window.HSRit3D.state());
  let s = await S();
  ok(s.line === "L1", "HS Net: lijn L1 (HST) rijdt rechtstreeks Rutledge Centraal → Rutledge Airport");
  ok(Math.abs(s.world.L - KM) < 1, "routelengte uit HS Net: " + s.world.L.toFixed(0) + " m (km() × schaal = " + KM.toFixed(0) + " m)");
  ok(s.route.segs.every((g) => g.p === "htc" && g.e === "3") && s.route.segs.some((g) => g.v === 160), "spoorstuk: gewoon spoor, 3 kV DC, HTC, 160 km/h");
  const Y = s.world.yard; ok(Y.a.n === 16 && Y.a.sp === 8 && Y.a.kop && Y.b.n === 22 && Y.b.sp === 10 && !Y.b.kop, "sporen uit HS Net: Centraal 16 (kopstation), vertrek spoor 8; Airport 22, aankomst spoor 10");
  ok(Math.abs(s.world.y - Y.a.y) < 0.01 && Math.abs(Y.a.y) < 0.3 && Math.abs(Y.b.y) > 3, "spoor 8 ligt in het verlengde van het doorgaande spoor (rechtdoor); spoor 10 in Airport ligt " + Y.b.y.toFixed(1) + " m opzij (via de wissels)");
  ok(s.route.segs[0].v === 160 && s.route.segs[s.route.segs.length - 1].v === 80, "rechtdoor 160 km/h, over de afbuigende wissels naar spoor 10 80 km/h");
  const lay = await p.evaluate(async () => { const m = await import("./hs-rit3d.js?v=20261231a"); const T = m.layout(1342, { n: 16, sp: 3 }, { n: 22, sp: 10 }); return { sw: T.A.sw, y: T.A.y, len: T.A.len }; });
  ok(lay.sw && Math.abs(lay.y) > 20 && lay.len >= 200, "vertrek van spoor 3 zou wel over de wissels gaan (" + lay.y.toFixed(1) + " m opzij, wisselstraat " + lay.len.toFixed(0) + " m)");
  ok(s.world.tracks > 2000, "emplacementen met alle sporen getekend (" + s.world.tracks + " railstukken)");
  ok(s.route.next && s.route.next.p === "hcts" && s.route.next.e === "25", "daarna (HSL naar Adlersbrunn): 25 kV AC en HCTS");
  ok(s.dmi && s.dmi.lvl === "HTC" && s.dmi.cab.v === 140 && s.dmi.cab.c === "g", "de echte DMI rijdt onder HTC, cabinesein 140 (groen)");
  ok(await p.frameLocator("#dmi").locator("body.hs3d #c").count() === 1, "DMI in het iframe toont alleen het cabinescherm");
  ok(Math.abs(s.world.TL - 202) < 0.6, "trein: het Nimbus-stel van 202 m");
  const sg = s.world.signals; ok(sg.length >= 2 && sg[0].k === "dep" && sg[0].a === "r", "vertreksein " + sg[0].n + " staat op rood zolang er wordt ingestapt");
  const inr = sg.find((x) => x.k === "in"); ok(inr && inr.a === "y" && inr.t === "8", "inrijsein " + (inr && inr.n) + " geel met 8: over de wissels naar spoor 10");
  ok(sg[0].beeld.l.join() === "r" && inr.beeld.l.join() === "y" && inr.beeld.c === "8", "seinen: rood brandt bij vertrek, inrijsein geel met cijfer 8 in de onderste bak");
  { const B = s.world.borden, van = (k) => B.filter((u) => u.s === k), b8 = van("b")[0], a8 = van("a").find((u) => !u.plaat); ok(b8 && b8.t === 8 && a8 && a8.t === 8 && a8.x < b8.x && Math.abs(b8.x - s.route.segs[s.route.segs.length - 1].a) < 80, "snelheidsborden: aankondiging 8 (geel) op " + (a8 && a8.x) + " m, oorsprong 8 op " + (b8 && b8.x) + " m, waar de 80 km/h begint");
    ok(van("baken").length >= 3 && van("baken").every((u) => sg.some((q) => Math.abs(q.x - u.x - u.t * 50) < 1)), "bakens: zoveel strepen als keer 50 m voor het sein (" + van("baken").map((u) => u.t).join() + ")"); ok(van("km").every((u) => u.x === u.t * 1000) && van("hm").length >= 5, "kilometer- en hectometerpalen (" + van("km").length + " en " + van("hm").length + ")"); }
  { const pl = await p.evaluate(async () => { const m = await import("./hs-seinen3d.js?v=20261231a"); const h = "htc"; return m.bordPlan([{ a: 0, b: 3000, v: 140, p: h }, { a: 3000, b: 4000, v: 40, p: h }, { a: 4000, b: 5000, v: 80, p: h }, { a: 5000, b: 9000, v: 140, p: h }, { a: 9000, b: 12000, v: 300, p: "hcts" }], [2990], 12000).map((u) => u.s + u.t + (u.plaat || "")); }); ok(pl.join(" ") === "a4 a4BIS b4 bc8 c14", "bordplan 140 → 40 → 80 → 140: " + pl.join(" ") + ", niets op HCTS-spoor"); }
  ok(s.world.border === s.world.L + 150, "grens HTC → HCTS 150 m voorbij het stopbord van Rutledge Airport");
  const bg = s.world.balises; ok(bg.length === 4 && bg.filter((b) => b.n === "BG 1").every((b) => Math.abs(b.x - (s.world.border - 500)) <= 3) && bg.filter((b) => b.n === "BG 2").every((b) => Math.abs(b.x - s.world.border) <= 3), "Eurobalises: BG 1 500 m vóór de grens, BG 2 bij het CAB-bord, telkens twee");
  ok(s.world.wire > 4.8 && s.world.wire < 6.5, "rijdraad op de hoogte van de opgezette stroomafnemer (" + s.world.wire + " m)");
  await p.waitForFunction(() => window.HSRit3D.state().world.boards[0].live, null, { timeout: 20000 });
  s = await S(); ok(/hs_reisinformatie\.html\?hs=s2&m=pq&tv=1/.test(s.world.boards[0].src), "levend perronbord in Rutledge Centraal: hs_reisinformatie.html?hs=s2&m=pq");
  ok(!s.world.boards[1].live, "het bord van Rutledge Airport laadt pas als je in de buurt komt");
  const fr = p.frameLocator(".r3dpb iframe").first(); await fr.locator("body").waitFor({ timeout: 20000 }); ok(await fr.locator("body").count() === 1, "het perronbord draait echt (eigen pagina in het iframe)");
  const px = await p.evaluate(() => { const c = document.querySelector(".r3dgl"), g = c.getContext("webgl2") || c.getContext("webgl"), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(4 * 40 * 40);
    let lit = 0; for (const [fx, fy] of [[0.3, 0.7], [0.5, 0.5], [0.7, 0.3]]) { g.readPixels(Math.floor(w * fx), Math.floor(h * fy), 40, 40, g.RGBA, g.UNSIGNED_BYTE, b); for (let i = 0; i < b.length; i += 4) if (b[i + 3] > 0 && b[i] + b[i + 1] + b[i + 2] > 120) lit++; } return lit; });
  ok(px > 50, "er staat iets getekend (" + px + " lichte pixels)");
  ok(s.world.eigen === false, "cabinezicht: de eigen trein staat niet voor het beeld");
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/r3d-start.png" });
  /* hendel op vol gas vóór Vertrek: de trein blijft staan */
  await p.locator("#lv").fill("100"); await p.waitForTimeout(800); s = await S(); ok(s.dmi.v < 0.5 && s.world.door === 1, "vóór Vertrek: deuren open, trein rijdt niet weg");
  await p.frameLocator("#dmi").locator("#mu").selectOption("1").catch(() => {});
  await p.evaluate(() => { const d = document.getElementById("dmi").contentDocument.getElementById("mu"); d.value = "1"; });
  await p.click("#go"); await p.waitForFunction(() => window.HSRit3D.state().phase === "run", null, { timeout: 10000 });
  /* niet op een vaste tijd: wachten tot de wereld het getekend heeft (op GitHub tekent SwiftShader maar een paar beelden per seconde) */
  await p.waitForFunction(() => { const w = window.HSRit3D.state().world; return w.door < 0.05 && w.signals[0].a !== "r"; }, null, { timeout: 120000 }).catch(() => {});
  s = await S(); ok(s.world.door < 0.05 && s.world.signals[0].a === "g", "Vertrek: deuren dicht, vertreksein op groen");
  await p.waitForFunction(() => { const s = window.HSRit3D.state(); return s.dmi.pos > 70; }, null, { timeout: 60000 });
  s = await S(); ok(s.dmi.v > 5 && s.world.pos > 70 && Math.abs(s.world.pos - s.dmi.pos) < 30, "trein rijdt op de plek die de DMI doorgeeft (" + s.dmi.v.toFixed(0) + " km/h)");

  ok(s.world.signals[0].a === "r", "vertreksein achter de trein weer rood (blok bezet)");
  ok(s.dmi.pp >= 0.99 && s.world.pan > 0.99, "stroomafnemer omhoog (3 kV)");
  if (process.env.SHOTS) { await p.click("#cm"); await p.waitForTimeout(500); await p.screenshot({ path: "/tmp/r3d-buiten.png" }); await p.click("#cm"); }
  /* zelf rijden tot het stopbord: remmen zodra de remweg het verlangt (volle rem van de Nimbus, echte tijd) */
  const L = s.world.L;
  const B = await p.evaluate(() => document.getElementById("dmi").contentWindow.eval("TRAINS.nimbus.b"));
  ok(B >= 1.2, "Nimbus remt stevig: volle bedrijfsrem " + B + " m/s²");
  /* de bestuurder kijkt vooruit: hoeveel meter de DMI per beeld verder rekent (bij weinig beelden per seconde meer) komt bij de remweg */
  await p.evaluate(([L, B]) => { const l = document.getElementById("lv"); let last = null, adv = 0; window.__drv = setInterval(() => { const s = window.HSRit3D.state(); if (!s.dmi) return;
    if (last && s.dmi !== last) adv = Math.max(adv * 0.9, s.dmi.pos - last.pos); last = s.dmi; const d = L - s.dmi.pos, u = s.dmi.v / 3.6, need = (u * u) / (2 * B) + 2 + 1.5 * adv;
    const v = s.phase !== "run" ? 0 : d <= need ? -100 : Math.max(0, Math.min(100, Math.round((65 - s.dmi.v) / 3) * 10));   /* geleidelijk gas tot ±65 km/h */ if (+l.value !== v) { l.value = v; l.dispatchEvent(new Event("input")); } if (s.dmi.eb && s.dmi.v < 0.5) { window.__eb = (window.__eb || 0) + 1; document.getElementById("ack").click(); } }, 10); }, [L, B]);
  let maxH = 0; const tH = Date.now(); while (Date.now() - tH < 900000) { const q = await S(); maxH = Math.max(maxH, Math.abs(q.world.heading)); if (/end|over/.test(q.phase)) break; await p.waitForTimeout(150); }
  await p.evaluate(() => clearInterval(window.__drv));
  const nEB = await p.evaluate(() => window.__eb || 0); ok(nEB === 0, "netjes gereden: geen noodrem onderweg" + (nEB ? " (" + nEB + "×)" : ""));
  ok(maxH > 0.005, "in de wisselstraat naar spoor 10 staat de trein schuin (tot " + (maxH * 180 / Math.PI).toFixed(1) + "°)");
  s = await S(); if (process.env.DBG) console.log("DBG", JSON.stringify(s.dmi), s.phase, await p.evaluate(() => window.__eb || 0)); const dd = s.dmi.pos - L; ok(s.phase === "end", "aangekomen in Rutledge Airport (" + (dd >= 0 ? "+" : "") + dd.toFixed(1) + " m van het stopbord)");
  ok(s.world.boards[1].live, "perronbord van Rutledge Airport is geladen");
  if (Math.abs(dd) <= 20) { await p.waitForFunction(() => window.HSRit3D.state().world.door > 0.9, null, { timeout: 120000 }).catch(() => {}); ok((await S()).world.door > 0.9, "goed gestopt: deuren gaan open"); }
  ok(/Rutledge Airport, spoor 10/.test(await p.innerText("#msg")), "melding met het station, het spoor en de afstand tot het stopbord");
  ok(Math.abs((await S()).world.y - Y.b.y) < 0.01, "de trein staat op spoor 10");
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/r3d-eind.png" });
  ok(!(await p.isDisabled("#rs")), "Opnieuw kan na de rit");
  await p.click("#rs"); await p.waitForFunction(() => window.HSRit3D.state().phase === "board", null, { timeout: 15000 }); s = await S();
  ok(Math.abs(s.dmi.pos) < 1 && s.world.signals[0].a === "r" && /spoor 8/.test(await p.innerText("#msg")), "Opnieuw: terug in Rutledge Centraal op spoor 8, vertreksein rood");
  ok(!OUT.some((u) => /three|jsdelivr|unpkg/.test(u)), "three.js komt uit de eigen repo (lib/three)");
  /* Frans */
  await p.evaluate(() => localStorage.setItem("hsstart4", JSON.stringify({ nl: false, fr: true }))); await p.reload();
  await p.waitForFunction(() => { const s = window.HSRit3D && window.HSRit3D.state(); return s && s.phase === "board"; }, null, { timeout: 120000 });
  ok(/Départ/.test(await p.innerText("#go")) && /Embarquement/.test(await p.innerText("#msg")), "Frans: knoppen en meldingen in het Frans");
  /* telefoon */
  const mob = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }); await mob.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: N } : { ok: true }) }); });
  const q = await mob.newPage(); q.on("pageerror", (e) => errs.push("tel: " + e.message)); await q.goto(base + "hs_rit3d.html?r3dtest=1");
  await q.waitForFunction(() => { const s = window.HSRit3D && window.HSRit3D.state(); return s && s.phase === "board"; }, null, { timeout: 120000 });
  const lev = await q.locator("#lev").boundingBox(), dm = await q.locator("#dmiw").boundingBox();
  ok(lev.x + lev.width < dm.x && dm.x + dm.width <= 845 && lev.y >= 60 && dm.y >= 60, "telefoon (liggend): hendel en DMI passen naast elkaar in beeld");
  if (process.env.SHOTS) await q.screenshot({ path: "/tmp/r3d-tel.png" });
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs[0] : ""));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
