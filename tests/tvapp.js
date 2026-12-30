// HS TV: menu met kanalen, Indeling, Reizigersinfo, HS Nieuws op tv, en op het bord in tv-stand de zijbalk, band, nachtstand en kanaaltoetsen.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const NJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NJ.net || NJ;
/* vaste testtijd: vandaag 13:00 Amsterdam; de browserklok staat hierop, dus ook de werkzaamheden in het net gaan hiervan uit */
const now = Date.parse(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }) + "T12:00:00Z"); NET.plan = [{ id: "w1", type: "werk", from: now - 36e5, until: now + 864e5, nl: "Werkzaamheden Rutledge – Turnhout\n\nEr rijden bussen tussen Rutledge en Turnhout.", fr: "Travaux Rutledge – Turnhout\n\nDes bus remplacent les trains." },
  { id: "w2", type: "info", from: now + 3 * 864e5, until: now + 4 * 864e5, nl: "Extra treinen naar het Lentefeest\n\nOp zaterdag rijden er extra treinen." }];
const NWS = { ok: true, list: [{ id: "n1", s: "pers", d: "2026-12-28", top: 1, nl: { k: "Nieuwe HST-treinen rijden vanaf maart", x: "De nieuwe treinen komen in maart.\n\nZe rijden eerst tussen Rutledge en Adlersbrunn." } }, { id: "n2", s: "nieuw", d: "2026-12-20", nl: { k: "Nieuwe app voor reizigers", x: "Alles in één app." } }] };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 960, height: 540 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  /* vaste tijd overdag (Amsterdam, 13:00), anders zijn er na middernacht geen vertrekken op het Winkelscherm; de klok loopt daarna gewoon door */
  await ctx.clock.install({ time: new Date(now) });
  await ctx.addInitScript(() => { window.HSTV = { setAuto: () => {}, getAuto: () => false, version: () => "test" }; });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(), J = (x) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(x) });
    if (/fonts\.(googleapis|gstatic)/.test(u)) return r.fulfill({ status: 200, contentType: "text/css", body: "" });
    if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    if (/hsnet=/.test(u)) return J({ ok: true, net: NET }); if (/hsstatus/.test(u)) return J({ ok: true, status: { type: "operationeel", nl: "", fr: "" } });
    if (/hsnieuws/.test(u)) return J(NWS); if (/disruptions/.test(u)) return J({ disruptions: [{ title: "Assen – Zwolle: geen treinen", active: true, st: ["ASN", "ZL"] }] }); return J({ ok: true }); });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const k = async (key, times = 1) => { for (let i = 0; i < times; i++) { await p.keyboard.press(key); await p.waitForTimeout(40); } };
  const F = () => p.evaluate(() => { const f = document.querySelector(".f"); return f ? JSON.stringify(f.dataset) : ""; });
  /* begin: een gekozen bord, nog geen kanalen */
  await p.goto(base + "hs_tv.html"); await p.evaluate(() => localStorage.setItem("hs_tv", JSON.stringify({ k: "hs", hs: "s2", n: "Rutledge Centraal", m: "ov", l: "nl" })));
  await p.goto(base + "hs_tv.html?app=1&menu=1"); await p.waitForSelector("#vh [data-v2]");
  ok(await p.evaluate(() => HSTv.view()) === "h" && await p.isVisible("[data-vk]"), "menu is het beginscherm, met Verder kijken");
  ok(/Rutledge Centraal/.test(await p.textContent("[data-vk]")), "Verder kijken: het laatste bord (Rutledge Centraal)");
  ok(await p.locator('[data-v2]').count() === 4 && await p.locator('[data-v2="w"]').count() === 1, "Meer: Borden, Winkelscherm, Reizigersinfo, HS Nieuws");
  await p.waitForFunction(() => /rijdt normaal|bericht/.test(document.getElementById("hbar").textContent));
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/tv-menu0.png" });
  ok(/1 bericht op het net/.test(await p.textContent("#hbar")), "statusbalk: 1 bericht op het net (werkzaamheden van nu)");
  /* kanaal toevoegen met de afstandsbediening */
  await p.evaluate(() => { document.querySelectorAll(".f").forEach((e) => e.classList.remove("f")); document.querySelector("[data-chadd]").classList.add("f"); }); await k("Enter");
  let C = await p.evaluate(() => JSON.parse(localStorage.getItem("hs_tv")));
  ok(C.ch.length === 1 && C.ch[0].hs === "s2" && C.ch[0].m === "ov" && !C.ch[0].ch, "＋ Kanaal: het laatste bord wordt kanaal 1");
  await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("hs_tv")); c.ch.push({ k: "hs", hs: "s2", n: "Rutledge Centraal", m: "wk", l: "nl" }); localStorage.setItem("hs_tv", JSON.stringify(c)); }); await p.reload(); await p.waitForSelector("[data-chi]");
  ok(await p.locator("[data-chi]").count() === 2 && /Winkelscherm/.test(await p.textContent('[data-chi="1"]')), "twee kanalen in Jouw kanalen (2 = Winkelscherm)");
  /* tegen inbranden: schermbeveiliging in het menu na 10 minuten zonder toets */
  await p.evaluate(() => HSTv && window.HSTvSS()); await p.waitForSelector("#ss", { timeout: 25000 });
  ok(/\d\d:\d\d/.test(await p.textContent("#ss")), "menu: schermbeveiliging met klok na 10 min zonder toets");
  const vw0 = await p.evaluate(() => HSTv.view()); await k("ArrowRight");
  ok(await p.locator("#ss").count() === 0 && await p.evaluate(() => HSTv.view()) === vw0, "eerste toets haalt de schermbeveiliging weg (en doet verder niets)");
  /* Indeling */
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/tv-menu.png" });
  /* Winkelscherm: eigen scherm, eigen station (los van het laatste reizigersbord) */
  await p.click('[data-v2="w"]'); await p.waitForSelector("#vw [data-wkx]");
  ok(await p.locator('[data-wkx="go"]').count() === 0 && /Nog geen station/.test(await p.textContent("#vw")), "Winkelscherm zonder station: eerst een station kiezen");
  await p.click('[data-wkx="st"]'); await p.waitForSelector("[data-st]");
  ok(await p.locator("#bd").isHidden() && await p.locator("[data-au]").count() === 0 && /Winkelscherm/.test(await p.textContent("#tt")), "station kiezen: zonder soorten bord en zonder automatisch starten");
  await p.click('[data-ab]:not([aria-pressed="true"])'); const wst = await p.$eval("[data-st]", (e) => e.dataset.st); await p.click('[data-st="' + wst + '"]'); await p.click("[data-go]");
  await p.waitForSelector("#vw [data-wkx]"); C = await p.evaluate(() => JSON.parse(localStorage.getItem("hs_tv")));
  ok(C.wk && C.wk.hs === wst && C.hs === "s2" && C.m === "ov", "Bewaren: station van het Winkelscherm apart (" + wst + "), het reizigersbord blijft Rutledge");
  ok(await p.locator('[data-wkx="go"]').count() === 1 && await p.locator('[data-wkx="ch"]').count() === 1, "Winkelscherm: Start en Als kanaal"); if (process.env.SHOTS) await p.screenshot({ path: "/tmp/tv-winkelmenu.png" });
  await p.click('[data-wkx="lay"]'); await p.waitForSelector("[data-lz]");
  ok(await p.evaluate(() => HSTv.view()) === "l" && /Winkelscherm · wat wil je zien/.test(await p.textContent("#vl h1")), "Indeling van het Winkelscherm: wat wil je zien?");
  ok(await p.locator('[data-lz="zb"][aria-pressed="true"]').count() === 1 && await p.locator('[data-lz="band"][aria-pressed="true"]').count() === 1, "standaard: zijbalk en band aan (voor het Winkelscherm)");
  ok(/Voor het Winkelscherm/.test(await p.textContent("#vl")), "uitleg: indeling voor het Winkelscherm");
  await p.click('[data-lz="sto"]'); await p.click('[data-lv="bw=b"]'); await p.click('[data-lv="leeg=n"]');
  await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("hs_tv")); c.ch.push({ k: "hs", hs: "s25", n: "Turnhout", m: "pq", t: "1", l: "nl" }); localStorage.setItem("hs_tv", JSON.stringify(c)); HSTv.show("l"); });
  await p.click('[data-lv="nx=s25"]');
  C = await p.evaluate(() => JSON.parse(localStorage.getItem("hs_tv")));
  ok(C.lay.zb === 1 && C.lay.sto === 1 && C.lay.band === 1 && C.lay.bw === "b" && C.lay.leeg === "n" && C.lay.nx === "s25", "schakelaars en keuzes bewaard (zijbalk, storingen, band, allebei, volgende trein vanaf Turnhout)");
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/tv-indeling.png" });
  ok(await p.locator("#pvw .z").count() === 1 && await p.locator("#pvw .k").count() === 1, "voorbeeldje toont zijbalk en band");
  await k("Escape"); ok(await p.evaluate(() => HSTv.view()) === "w", "Terug uit Indeling: naar het Winkelscherm");
  await p.click('[data-wkx="go"]'); await p.waitForURL(/m=wk/); ok(new URL(p.url()).searchParams.get("hs") === wst, "Start: het Winkelscherm met het eigen station");
  await k("ArrowRight"); await p.waitForTimeout(500); ok(/m=wk/.test(p.url()), "◀ ▶ op het Winkelscherm: geen ander reizigersbord");
  await p.goto(base + "hs_tv.html?app=1&menu=1"); await p.waitForSelector("#vh [data-v2]"); ok(await p.evaluate(() => HSTv.view()) === "h", "terug in het menu");
  /* Reizigersinfo */
  await p.click('[data-v2="i"]'); await p.waitForSelector("#vi .it");
  ok(/Werkzaamheden Rutledge/.test(await p.textContent("#vi")), "Reizigersinfo Nu: de werkzaamheden uit HS Net");
  ok(await p.evaluate(() => document.querySelector(".f") && document.querySelector(".f").dataset.itb === "nu"), "focus op de tab Nu");
  await k("ArrowDown"); await k("Enter"); await p.waitForSelector("#vi .dlg");
  ok(/bussen tussen Rutledge/.test(await p.textContent("#vi .dlg")), "OK: bericht lezen");
  if (process.env.SHOTS) { await k("Enter"); await p.screenshot({ path: "/tmp/tv-info.png" }); await k("Enter"); await p.screenshot({ path: "/tmp/tv-info2.png" }); }
  await k("Enter"); ok(await p.locator("#vi .dlg").count() === 0, "OK/Terug: bericht weer dicht");
  await p.click('[data-itb="kom"]'); ok(/Lentefeest/.test(await p.textContent("#vi")), "tab Komende dagen");
  await p.click('[data-itb="ns"]'); await p.waitForTimeout(100); ok(/Assen – Zwolle/.test(await p.textContent("#vi")), "tab NS: echte NS-storingen (apart)");
  await k("Escape"); await k("Escape"); ok(await p.evaluate(() => HSTv.view()) === "h", "Terug: menu");
  /* HS Nieuws */
  await p.click('[data-v2="n"]'); await p.waitForSelector("#vn .art");
  ok(/Nieuwe HST-treinen/.test(await p.textContent("#vn h2")), "HS Nieuws: uitgelicht bericht groot");
  if (process.env.SHOTS) await p.screenshot({ path: "/tmp/tv-nieuws.png" });
  await k("ArrowRight"); ok(/Nieuwe app/.test(await p.textContent("#vn h2")), "▶ volgend bericht");
  await k("ArrowLeft"); ok(/Nieuwe HST/.test(await p.textContent("#vn h2")), "◀ vorig bericht");
  await k("Escape");
  /* kanaal 2 met de cijfertoets */
  await k("2"); await p.waitForURL(/hs_reisinformatie\.html/);
  let u = new URL(p.url()); ok(u.searchParams.get("hs") === "s2" && u.searchParams.get("m") === "wk" && u.searchParams.get("ch") === "2" && u.searchParams.get("tv") === "1", "toets 2: kanaal 2 (Winkelscherm Rutledge)");
  await p.waitForSelector("#wk .wr"); ok(await p.locator("#wk .wr").count() >= 3, "Winkelscherm: lijst met vertrekken");
  await p.waitForSelector("#tvz"); await p.waitForFunction(() => document.getElementById("tvb") && !document.getElementById("tvb").hidden);
  const L = await p.evaluate(() => { const z = document.getElementById("tvz").getBoundingClientRect(), b = document.getElementById("tvb").getBoundingClientRect(), s = document.getElementById("stage").getBoundingClientRect(); return { zl: z.left, zw: z.width, bt: b.top, sr: s.right, sb: s.bottom, vw: innerWidth, vh: innerHeight, txt: document.getElementById("tvz").textContent, band: document.getElementById("tvb").textContent }; });
  if (process.env.SHOTS) { await p.waitForTimeout(1500); await p.screenshot({ path: "/tmp/tv-winkel.png" }); }
  const o1 = await p.evaluate(() => window.HSTvOrb && HSTvOrb()); ok(Array.isArray(o1) && Math.abs(o1[0]) <= 10 && Math.abs(o1[1]) <= 10 && /translate/.test(await p.evaluate(() => document.body.style.transform)), "tegen inbranden: beeld in een vaste ronde verschoven (" + o1 + ")");
  ok(L.zl > L.vw / 2 && L.zw > 150, "zijbalk rechts (" + Math.round(L.zw) + " px)");
  ok(L.sr <= L.zl + 1 && L.sb <= L.bt + 1, "het bord past naast de zijbalk en boven de band");
  ok(/\d\d:\d\d/.test(L.txt) && /Werkzaamheden Rutledge/.test(L.txt), "zijbalk: klok en storingen");
  await p.waitForSelector("#tvz .nx"); ok(/Vanaf Turnhout/.test(await p.textContent("#tvz")), "zijbalk: volgende treinen vanaf Turnhout");
  ok(/LET OP|NIEUWS/.test(L.band), "band onderaan: " + L.band.slice(0, 50));
  await k("PageDown"); await p.waitForURL(/ch=1/); u = new URL(p.url());
  ok(u.searchParams.get("hs") === "s2" && u.searchParams.get("m") === "ov", "CH− : van kanaal 2 naar kanaal 1 (Rutledge, vertrekbord)");
  await p.waitForTimeout(1500); ok(await p.locator("#tvz").count() === 0 && await p.locator("#tvb").count() === 0 && await p.evaluate(() => !window.HSFitBox), "gewoon reizigersbord: geen zijbalk en geen band");
  await k("2"); await p.waitForURL(/ch=2/); await p.waitForSelector("#tvz");
  /* links, geen band als er niets is */
  await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("hs_tv")); c.lay.kant = "l"; c.lay.bw = "n"; c.lay.leeg = "h"; c.lay.nws = 0; localStorage.setItem("hs_tv", JSON.stringify(c)); });
  NWS.list = []; await p.reload(); await p.waitForSelector("#tvz"); await p.waitForTimeout(600);
  const L2 = await p.evaluate(() => ({ zl: document.getElementById("tvz").getBoundingClientRect().left, sl: document.getElementById("stage").getBoundingClientRect().left, zr: document.getElementById("tvz").getBoundingClientRect().right, bh: document.getElementById("tvb").hidden }));
  ok(Math.abs(L2.zl) <= 10 && L2.sl >= L2.zr - 1, "zijbalk links, bord ernaast");
  ok(L2.bh === true, "band met alleen nieuws en geen nieuws: verborgen");
  /* oude opgeslagen indeling (van vóór het Winkelscherm, zijbalk/band uit): op het Winkelscherm toch aan */
  await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("hs_tv")); c.lay = { zb: 0, band: 0, klok: 1, nws: 1 }; localStorage.setItem("hs_tv", JSON.stringify(c)); });
  await p.reload(); await p.waitForSelector("#tvz", { timeout: 8000 }).catch(() => {}); ok(await p.locator("#tvz").count() === 1, "oude indeling zonder versie: zijbalk op het Winkelscherm toch aan");
  ok(await p.locator("#wk .wc small, #wk .whero small").count() >= 1, "treinnummers bij de soort trein");
  /* nachtstand */
  await p.evaluate(() => { const c = JSON.parse(localStorage.getItem("hs_tv")); c.lay = { zb: 0, band: 0, nacht: 1 }; localStorage.setItem("hs_tv", JSON.stringify(c)); });
  const night = await browser.newContext({ viewport: { width: 960, height: 540 } }); await night.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: /hsnet=/.test(r.request().url()) ? JSON.stringify({ ok: true, net: NET }) : "{}" }));
  const d = new Date(); d.setHours(2, 30, 0, 0); await night.clock.setFixedTime(d);
  const q = await night.newPage(); q.on("pageerror", (e) => errs.push("nacht: " + e.message));
  await q.goto(base + "hs_tv.html"); await q.evaluate(() => localStorage.setItem("hs_tv", JSON.stringify({ lay: { nacht: 1 } })));
  await q.goto(base + "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=ov&l=nl&tv=1"); await q.waitForTimeout(1500);
  const nt = await q.evaluate(() => { const e = document.getElementById("tvn"); return e ? e.textContent : ""; });
  ok(/\d\d:\d\d/.test(nt) && /Rutledge Centraal/.test(nt), "nachtstand om 02:30: zachte klok en station (" + nt.replace(/\s+/g, " ").slice(0, 80) + ")");
  ok(/Eerste trein \d\d:\d\d|Geen treinen/.test(nt), "nachtstand: eerste trein uit HS Net");
  if (process.env.SHOTS) await q.screenshot({ path: "/tmp/tv-nacht.png" });
  await night.close();
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
