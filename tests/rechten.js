// Rooktest rechten per functie in de browser, met de echte Worker-code (in het geheugen, niets gaat naar buiten).
// Per functie inloggen in HS-Diensten en controleren welke tegels, menu-items en knoppen er zijn; de ticketingpagina
// laat personeel alleen controleren; taalwissel laat beheertegels niet terugkomen.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/rechten.js
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r);
});
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  const bundle = path.join(os.tmpdir(), "hs-worker-rechten.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  const realFetch = globalThis.fetch; globalThis.fetch = async (u) => { throw new TypeError("geen internet in de test"); };
  globalThis.caches = globalThis.caches || { default: { match: async () => undefined, put: async () => {} } };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NETO = net.net || net, M0 = new Date(); M0.setHours(24, 0, 0, 0); NETO.plan = [{ id: "pU", type: "werkzaamheden", w: "ln", ln: ["L0"], from: M0.getTime() + 8 * 36e5, until: M0.getTime() + 12 * 36e5 }]; /* morgen valt serie L0 uit */ M.set("hsnet-v1", JSON.stringify(NETO));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const FN = { co: "HS-201", mc: "HS-202", st: "HS-203", vl: "HS-204", kt: "HS-205" };
  for (const f in FN) await kern({ op: "mset", k: "hspers", key: FN[f], val: { nm: "HS-Personeel " + f, fn: f, tr: 1 } });
  const TOK = { adm: (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token };
  for (const f in FN) TOK[f] = (await kern({ op: "sesNew", via: "pin", pid: FN[f], role: "pers" })).token;

  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => {
    const u = r.request().url();
    if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() });
  };
  const errs = [];
  const page = async (f, url, vp) => {
    const c = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: vp || { width: 1300, height: 900 } });
    await c.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); } catch (e) {} }, TOK[f]);
    await c.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
    const p = await c.newPage(); p.on("pageerror", (e) => errs.push(f + ": " + e.message));
    await p.goto(base + url); await p.waitForTimeout(1800); return p;
  };
  const seen = (p) => p.evaluate(() => {
    const vis = (e) => !!(e.offsetParent || e.getClientRects().length);
    const t = (sel) => [...document.querySelectorAll(sel)].filter(vis).map((e) => e.innerText.replace(/\s+/g, " ").trim());
    return { tiles: [...document.querySelectorAll("#g-diensten .t2 b")].map((e) => e.textContent.trim()), nav: t("#sdn .nv span"), vast: t("#vst .t2 b"), acts: [...document.querySelectorAll("#dash [data-act]")].map((e) => e.dataset.act), body: document.body.className, empty: (document.getElementById("geen") || {}).textContent || "" };
  });
  const has = (L, re) => L.some((x) => re.test(x));

  // beheerder: alles
  let p = await page("adm", "hs_diensten.html"), s = await seen(p);
  ok(has(s.tiles, /HS Abonnementen/) && has(s.tiles, /HS-personeel/) && has(s.tiles, /^Planning/) && has(s.tiles, /HS Storingen/) && has(s.tiles, /^Uitval/) && !has(s.tiles, /^Storingen$/), "beheerder: alle tegels, en HS Storingen (niet de alleen-bekijken-variant)");
  ok(s.nav.join("|") === "Vandaag|Reizigers|Treindienst|Beveiliging|Net|Borden en schermen|Communicatie|Beheer", "beheerder: acht werkplekken (" + s.nav.join(", ") + ")");
  ok(has(s.vast, /^Planning/) && has(s.vast, /HS Ticketing/) && s.vast.length === 8, "beheerder: acht vastgezette hulpmiddelen");
  ok(await p.evaluate(() => { const g = (k) => [...document.querySelectorAll('[data-p="' + k + '"] .t2 b')].map((e) => e.textContent); return g("rz").includes("OV-verbod") && g("bh").includes("HS-personeel") && g("bh").includes("Systeemstatus") && g("bh").includes("Instellingen") && !g("bh").includes("OV-verbod"); }), "OV-verbod bij Reizigers, HS-personeel bij Beheer");
  ok(await p.evaluate(() => { const I = {}; document.querySelectorAll("#g-diensten .t2").forEach((e) => { const k = e.querySelector("svg").innerHTML; (I[k] = I[k] || []).push(e.querySelector("b").textContent); }); return Object.values(I).filter((x) => x.length > 1).map(String).join(" / ") || "ok"; }) === "ok", "elk hulpmiddel een eigen pictogram");
  for (const k of ["rz", "td", "bv", "net", "sta", "com", "bh", "nu"]) { await p.click("#tb-" + k); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "adm-" + k + ".png") }); }
  ok(await p.evaluate(() => { const r = document.getElementById("lkx").getBoundingClientRect(); return r.top >= 0 && r.bottom < 120 && r.width > 40; }), "Vergrendel staat bovenaan in beeld");
  await p.focus("#tb-nu"); await p.keyboard.press("ArrowRight"); ok(await p.evaluate(() => document.activeElement.id === "tb-rz" && TAB === "rz" && document.getElementById("p-nu").hidden), "werkplekken met de pijltjestoetsen"); await p.keyboard.press("Home");
  // vastzetten: losmaken, toevoegen, bewaard na herladen, standaard terug
  await p.click('#vst [data-ve="1"]'); await p.click('#vst [data-vz="pl"]'); await p.click('#vst [data-vz="ov"]'); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "adm-vast.png"), fullPage: true }); await p.click('#vst [data-ve="0"]'); await p.reload(); await p.waitForTimeout(1500); s = await seen(p);
  ok(!has(s.vast, /^Planning/) && has(s.vast, /OV-verbod/) && s.vast.length === 8, "Aanpassen: Planning eraf en OV-verbod erbij, blijft na herladen");
  await p.click('#vst [data-ve="1"]'); await p.click('#vst [data-ve="std"]'); await p.click('#vst [data-ve="0"]'); ok(has((await seen(p)).vast, /^Planning/), "Standaard zet de eerste keuze terug");
  // instellingen: hoofdcode heeft geen eigen pincode
  await p.click("#tb-bh"); await p.click('#g-diensten [data-v="set"]'); await p.waitForTimeout(400); ok(await p.isVisible("#sesc") && !(await p.isVisible("#mypc")), "Instellingen met de hoofdcode: geen blok Mijn pincode wijzigen"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "adm-set.png"), fullPage: true });
  p = await page("adm", "hs_diensten.html", { width: 380, height: 800 }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 380 && document.documentElement.scrollHeight < 2600), "beheerder op de telefoon: niets buiten beeld en hoogstens ruim drie schermen (" + await p.evaluate(() => document.documentElement.scrollHeight) + " px)");
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "tel-adm.png"), fullPage: true }); await p.click('#mb [data-t="al"]'); ok(await p.locator("#g-diensten .pn:not([hidden])").count() === 7, "telefoon: Alles toont alle werkplekken onder elkaar"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "tel-al.png") });
  for (const k of ["rz", "sta", "bh"]) { await p.click("#tb-" + k); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 380), "telefoon: werkplek " + k + " past"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "tel-" + k + ".png") }); }

  // conducteur
  p = await page("co", "hs_diensten.html"); s = await seen(p); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "conducteur.png") });
  ok(s.body.includes("pers"), "conducteur: pagina staat in personeelsstand");
  ok(has(s.tiles, /Kaartje scannen/) && has(s.tiles, /UvB schrijven/) && has(s.tiles, /Meldingen in mijn trein/) && has(s.tiles, /^Storingen/) && has(s.tiles, /HS In dienst/) && has(s.tiles, /UvB’s bekijken/), "conducteur: kaartje scannen, UvB schrijven, UvB's bekijken, meldingen in mijn trein, storingen, HS In dienst (" + s.tiles.join(", ") + ")");
  ok(!has(s.tiles, /Abonnementen|Tegoed|HS-personeel|Planning|HS Net|Social|Insta|Treinstat|OBIS|DMI|Reisinformatie|Lijnkaart|Spoorboekje|Vertrekstaat|Gemini|GitHub|HS Storingen/), "conducteur: geen beheertegels");
  ok(has(s.vast, /Kaartje scannen/) && has(s.vast, /UvB schrijven/) && s.vast.length === 4, "conducteur: Kaartje scannen en UvB schrijven vastgezet (" + s.vast.join(", ") + ")");
  ok(!s.acts.some((a) => ["ab", "ps", "rk", "sb", "pl", "uv", "oc"].includes(a)), "conducteur: geen knop naar abonnementen, personeel, tegoed, storingsbeheer, planning, UvB-beoordeling of Omloopcode (" + [...new Set(s.acts)].join(",") + ")");
  ok(s.nav.join("|") === "Vandaag|Mijn dienst|Reizigers|Treindienst|Overig" && has(s.tiles, /^Achtergronden/), "conducteur: eigen werkplekken, zonder beheer (" + s.nav.join(", ") + ")");
  ok(await p.isVisible("#mijn1") && !(await p.isVisible("#wiek")), "conducteur: Mijn dienst op Vandaag, geen Wie is waar");
  await p.click('#g-diensten [data-v="set"]', { trial: false, force: true, timeout: 500 }).catch(() => {}); await p.evaluate(() => dzView("set")); await p.waitForTimeout(300); ok(await p.isVisible("#mypc") && await p.evaluate(() => { const k = document.getElementById("mypc").getBoundingClientRect(); return ["myo", "myn"].every((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.left >= k.left && r.right <= k.right && r.width > 100; }); }), "Mijn pincode wijzigen: beide velden binnen de kaart"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "co-set.png") }); await p.click("#tb-td");
  await p.click('#g-diensten [data-act="sz"] >> nth=0'); await p.waitForSelector("#szd[open]");
  await p.waitForFunction(() => /Alleen bekijken/.test(document.getElementById("szd").innerText), null, { timeout: 15000 }).catch(() => {});
  ok(/Alleen bekijken/.test(await p.locator("#szd").innerText()), "conducteur: storingen openen alleen-lezen");
  await p.keyboard.press("Escape");
  // Uitval: welke treinen vallen uit (treinsoort + treinnummer), alleen lezen
  ok(has(s.tiles, /^Uitval/), "conducteur: tegel Uitval"); await p.click('#g-diensten [data-act="ut"] >> nth=0'); await p.waitForSelector("#utd[open] .uvd", { timeout: 15000 });
  ok(/Vandaag/.test(await p.innerText("#utd")) && /Er vallen deze dag geen treinen uit/.test(await p.innerText("#utd .uvl")), "Uitval: vandaag niets"); await p.click('#utd [data-ud="1"]');
  let ur = await p.$$eval("#utd .uvr", (l) => l.map((e) => e.innerText.replace(/\s+/g, " ").trim())); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "uitval-co.png") });
  ok(ur.length > 0 && ur.every((x) => /^\d\d:\d\d IC \d+ (Rijdt niet|Deels) .+ICNG/.test(x)), "Uitval: morgen " + ur.length + " treinen met soort, nummer en materieel (" + ur[0] + ")");
  await p.evaluate(() => { tog("fr"); tog("nl"); HSUitval.open(); }); await p.waitForTimeout(600); await p.click('#utd [data-ud="1"]'); ok(/Supprimé/.test(await p.innerText("#utd .uvroot")) && !/Rijdt niet|Morgen|treinen/.test(await p.innerText("#utd .uvroot")), "Uitval in het Frans"); await p.evaluate(() => { tog("nl"); tog("fr"); }); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok(!(await p.evaluate(() => document.getElementById("utd").open)), "Uitval sluit met Escape");
  await p.evaluate(() => HSStoringZien.open()); await p.waitForSelector("#szd [data-uit]"); await p.click("#szd [data-uit]"); await p.waitForSelector("#utd[open] .uvd"); ok(!(await p.evaluate(() => document.getElementById("szd").open)), "vanuit Storingen naar Uitval"); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  // Mijn planning: eigen diensten, ook over een paar dagen
  const rsCall = async (t, b) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: t }, b)) }), env, wctx)).json();
  const d3 = (await rsCall(TOK.co, { op: "mine" })).today, D3 = new Date(Date.parse(d3 + "T12:00:00Z") + 3 * 864e5).toISOString().slice(0, 10), T3 = Date.parse(D3 + "T08:00:00");
  const rr = await rsCall(TOK.adm, { op: "save", d: D3, pid: "HS-201", rev: 0, items: [{ k: "rit", nr: "", c: "S", a: "s1", an: "Adlersteen Centraal", anf: "Adlersteen Centraal", b: "s2", bn: "Rutledge Centraal", bnf: "Rutledge Centraal", t0: T3, t1: T3 + 36e5, sp: "3" }],
    beg: { a: "s1", an: "Adlersteen Centraal", anf: "Adlersteen Centraal", t: T3 - 9e5 }, end: { a: "s2", an: "Rutledge Centraal", anf: "Rutledge Centraal", t: T3 + 42e5 } });
  await rsCall(TOK.adm, { op: "save", d: D3, pid: "HS-202", rev: 0, items: [{ k: "pz", a: "s1", an: "Lier", t0: T3, t1: T3 + 18e5 }] });
  ok(rr.ok && (await rsCall(TOK.co, { op: "mine", n: 7 })).list.length === 1 && (await rsCall(TOK.co, { op: "mine" })).list.length === 0, "Worker: mine geeft tot 7 dagen als je erom vraagt, standaard vandaag en morgen, alleen je eigen dienst");
  p = await page("co", "hs_diensten.html"); s = await seen(p);
  ok(has(s.tiles, /Mijn planning/), "conducteur: tegel Mijn planning");
  await p.click("#tb-md"); await p.click('#g-diensten [data-act="mp"] >> nth=0'); await p.waitForSelector("#mpd[open] .mpwk button", { timeout: 6000 });
  ok(await p.locator("#mpd .mpwk button").count() === 7 && /Geen dienst/.test(await p.locator("#mpm").innerText()), "Mijn planning: weekstrook van 7 dagen, vandaag geen dienst");
  ok(await p.locator('#mpd [data-d="' + D3 + '"] i.n').count() === 1, "dag met een dienst die nog geaccepteerd moet worden heeft een blauwe stip");
  await p.click('#mpd [data-d="' + D3 + '"]'); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "mijnplanning.png") }); const mt = await p.locator("#mpm").innerText();
  ok(/Aanmelden/.test(mt) && /Rutledge Centraal/.test(mt) && /Uit dienst/.test(mt) && /Akkoord, ik accepteer/.test(mt) && !/Lier/.test(mt), "andere dag: aanmelden, rit, uit dienst en Akkoord, niet de dienst van een collega");
  await p.click("#mpd [data-bev]"); await p.waitForSelector("#mpd .mpok", { timeout: 5000 });
  ok(await p.locator('#mpd [data-d="' + D3 + '"] i.on').count() === 1 && await p.locator("#mpd [data-bev]").count() === 0, "Akkoord: geaccepteerd, stip wordt groen");
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "mijnplanning-ok.png") });
  ok((await rsCall(TOK.adm, { op: "list", d: D3 })).list.find((x) => x.pid === "HS-201").log[0].a === "bev", "beheerder ziet 'planning geaccepteerd' in het logboek");
  await p.keyboard.press("Escape");
  await p.evaluate(() => tog("fr")); await p.waitForTimeout(500); s = await seen(p);
  ok(s.body.includes("pers") && !has(s.tiles, /Abonnements|Personnel CFH|Planification/), "taalwissel: beheertegels komen niet terug (personeelsstand blijft)");
  await p.evaluate(() => tog("nl")); await p.waitForTimeout(300);
  const q = await p.evaluate(() => { const i = document.getElementById("q"); i.value = "abon"; i.dispatchEvent(new Event("input")); return document.getElementById("qr").innerText; });
  ok(!/Abonnementen/.test(q), "conducteur: zoeken vindt geen beheertools");

  // ticketing: conducteur alleen controleren, machinist niets
  p = await page("co", "hs_qr_ticketing_styled.html"); await p.waitForTimeout(800);
  ok(await p.evaluate(() => document.getElementById("tb-make").hidden && !document.getElementById("p-scan").hidden), "ticketing: conducteur ziet alleen Controleren");
  // snelkoppelingen in de HS-app: Controleren eerst, Mijn planning opent via #mijnplanning
  const sc = await p.evaluate(async () => (await (await fetch("manifest.json")).json()).shortcuts.map((x) => x.short_name + "|" + x.url));
  ok(/^Controleren\|hs_qr_ticketing_styled\.html\?app=1#controle$/.test(sc[0]) && sc.some((x) => /^Mijn planning\|hs_diensten\.html#mijnplanning$/.test(x)) && sc.some((x) => /^In dienst\|/.test(x)), "HS-app: snelkoppelingen Controleren, In dienst en Mijn planning");
  // HS Controle als app: eigen manifest, en na 5 minuten weg opnieuw inloggen
  const mf = await p.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]'); const j = await (await fetch(l.href)).json(); const ic = await Promise.all(j.icons.map((i) => fetch(i.src).then((r) => r.ok))); return { href: l.getAttribute("href"), j, ic }; });
  ok(mf.href === "manifest-controle.json" && mf.j.name === "HS Controle" && mf.j.id === "hs-controle" && /hs_qr_ticketing_styled\.html\?app=1#controle/.test(mf.j.start_url) && mf.ic.every(Boolean) && mf.j.icons.some((i) => i.purpose === "maskable"), "HS Controle: eigen manifest, start bij controleren, iconen bestaan");
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); window.HID = Date.now() - 2 * 6e4; Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
  ok(await p.evaluate(() => document.getElementById("lk").hidden && !!sessionStorage.getItem("hs_tok")), "2 minuten weg: blijft ingelogd");
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); window.HID = Date.now() - 6 * 6e4; Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
  ok(await p.evaluate(() => !document.getElementById("lk").hidden && !sessionStorage.getItem("hs_tok") && /opnieuw in/.test(document.getElementById("lke").textContent)), "6 minuten weg: opnieuw inloggen");
  p = await page("mc", "hs_qr_ticketing_styled.html"); await p.waitForTimeout(800);
  ok(/hoort niet bij jouw functie/.test(await p.evaluate(() => (document.getElementById("tnoperm") || {}).textContent || "")), "ticketing: machinist krijgt 'hoort niet bij jouw functie'");
  p = await page("adm", "hs_qr_ticketing_styled.html"); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.getElementById("tb-make").hidden), "ticketing: beheerder kan kaartjes maken");

  // machinist, stationsmedewerker, verkeersleiding, kantoor
  p = await page("mc", "hs_diensten.html"); s = await seen(p);
  ok(has(s.tiles, /HS DMI/) && has(s.tiles, /HS In dienst/) && has(s.tiles, /^Storingen/) && s.tiles.filter((x) => !/HS Bijstand|Achtergronden|HS Nieuws|Instellingen/.test(x)).length === 7 && has(s.tiles, /DSB-HS melden/) && has(s.tiles, /^Bijsturing/) && has(s.tiles, /^Uitval/) && has(s.tiles, /Mijn planning/) && has(s.tiles, /Achtergronden/), "machinist: DMI, HS In dienst, Mijn planning, Bijsturing, storingen en Achtergronden (" + s.tiles.join(", ") + ")");
  p = await page("st", "hs_diensten.html"); s = await seen(p);
  ok(has(s.tiles, /HS Reisinformatie/) && has(s.tiles, /Kaartje scannen/) && has(s.tiles, /Meldingen op mijn station/) && !has(s.tiles, /UvB|DMI/), "stationsmedewerker: borden, kaartje scannen, meldingen op mijn station (" + s.tiles.join(", ") + ")");
  p = await page("vl", "hs_diensten.html"); s = await seen(p);
  ok(has(s.tiles, /^Uitval/) && has(s.tiles, /HS Storingen/) && has(s.tiles, /^Planning/) && has(s.tiles, /Lijnkaart live/) && !has(s.tiles, /^Storingen$|Abonnementen|UvB schrijven/) && has(s.tiles, /UvB’s bekijken/), "verkeersleiding: storingen zetten, planning, lijnkaart live en UvB's bekijken (" + s.tiles.join(", ") + ")");
  await p.evaluate(() => HSPlanning.open()); await p.waitForSelector("#pld[open]"); await p.waitForTimeout(600);
  ok(await p.locator("#pld [data-new]").count() === 0, "verkeersleiding: in de planning geen knop Dienst plannen");
  p = await page("kt", "hs_diensten.html"); s = await seen(p);
  ok(/geen tools/.test(s.empty) && !s.tiles.filter((x) => !/HS Bijstand|Achtergronden|HS Nieuws|Instellingen/.test(x)).length, "kantoor: lege staat 'geen tools'");

  p = await page("kt", "hs_diensten.html#uitval"); ok(!(await p.evaluate(() => !!document.querySelector("#utd[open]"))), "kantoor: #uitval opent niets"); p = await page("mc", "hs_diensten.html#uitval", { width: 380, height: 800 }); await p.waitForSelector("#utd[open] .uvd"); await p.click('#utd [data-ud="1"]'); ok(await p.evaluate(() => { const e = document.querySelector("#utd .uvsc"); return e.scrollWidth <= e.clientWidth + 1 && document.querySelectorAll("#utd .uvr").length > 0; }), "machinist: #uitval opent het venster, past op een telefoon"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "uitval-mc.png") });

  // hoofdcode + "Dit ben ik": knop Voor mezelf accepteren in Planning
  await W.fetch(new Request("https://x/?hspers=1", { method: "POST", body: JSON.stringify({ token: TOK.adm, op: "save", old: "HS-202", pid: "HS-202", nm: "HS-Personeel mc", fn: "mc", tr: true, ik: true }) }), env, wctx);
  p = await page("adm", "hs_diensten.html"); await p.evaluate((d) => { HSPlanning.open(); }, D3); await p.waitForSelector("#pld[open]");
  for (let i = 0; i < 3; i++) await p.click('#pld [data-day="1"]');
  await p.waitForSelector('#pld [data-bev="HS-202"]', { timeout: 6000 });
  ok(await p.locator('#pld [data-bev="HS-201"]').count() === 0, "Voor mezelf accepteren alleen bij je eigen kaart");
  await p.click('#pld [data-bev="HS-202"]'); await p.waitForTimeout(1200);
  ok(/Je eigen dienst is geaccepteerd/.test(await p.locator("#pld").innerText()) && /Geaccepteerd door de collega/.test(await p.locator("#pld").innerText()), "hoofdcode: eigen dienst geaccepteerd vanuit Planning");
  await p.keyboard.press("Escape");

  // Vandaag en Wie is waar (beheerder en verkeersleiding)
  const NW = Date.now(), dT = (await rsCall(TOK.co, { op: "mine" })).today, Rt = (nr, a, b, t0, t1) => ({ k: "rit", nr, c: "IC", a: "s1", an: a, anf: a, b: "s2", bn: b, bnf: b, t0, t1, sp: "2" });
  await rsCall(TOK.adm, { op: "save", d: dT, pid: "HS-201", rev: 0, items: [Rt("4003", "Rutledge Centraal", "Damen", NW - 30 * 6e4, NW + 30 * 6e4)], beg: { a: "s1", an: "Rutledge Centraal", anf: "Rutledge Centraal", t: NW - 45 * 6e4 } });
  await rsCall(TOK.adm, { op: "save", d: dT, pid: "HS-202", rev: 0, items: [Rt("4011", "Lier", "Turnhout", NW + 15 * 6e4, NW + 60 * 6e4)], beg: { a: "s3", an: "Lier", anf: "Lier", t: NW - 17 * 6e4 } });
  ok((await rsCall(TOK.co, { op: "stand", k: "rit", tr: "4003", st: "Rutledge Centraal" })).ok, "conducteur geeft zijn stand door (in IC 4003)");
  p = await page("adm", "hs_diensten.html"); await p.waitForSelector("#wiek:not([hidden]) .pr", { timeout: 8000 }); ok(/in de trein/.test(await p.locator("#wiek").innerText()), "Vandaag: kort lijstje Wie is waar"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "adm-druk.png") }); const wn = await p.locator("#wq .q").count(); ok(+(await p.locator("#tb-nu .cn").innerText()) === wn && !/Niets te doen/.test(await p.locator("#wq").innerText()), "teller op de tab = aantal in Wacht op jou (" + wn + ")"); await p.click('#wiek [data-t="td"]'); await p.waitForSelector("#vdg:not([hidden]) .wr", { timeout: 8000 });
  const vk = await p.locator("#vdk").innerText(), wi = await p.locator("#wiw").innerText();
  ok(/1\s*in dienst/.test(vk) && /van 2 gepland/.test(vk) && /1\s*te laat/.test(vk), "Vandaag: 1 in dienst van 2, 1 te laat");
  ok(/in de trein/.test(wi) && /IC 4003 Rutledge Centraal → Damen/.test(wi) && /te laat 17 min/.test(wi) && /Nog niet aangemeld/.test(wi), "Wie is waar: HS-201 in de trein, HS-202 te laat");
  ok(/TE LAAT/.test(await p.locator("#wq").innerText()), "Wacht op jou: wie te laat is");
  await p.click('#vdg [data-vf="nog"]'); ok(await p.locator("#wiw .wr").count() === 1 && /HS-202/.test(await p.locator("#wiw").innerText()), "filter Nog niet: alleen HS-202");
  if (process.env.SHOTS) { await p.click('#vdg [data-vf=""]'); await p.locator("#vdg").screenshot({ path: path.join(process.env.SHOTS, "vandaag.png") }); }
  // Frans en Duits: één taal, alles past, geen Nederlandse resten in de kop, tabs en vaste koppen
  for (const [l, tb] of [["fr", "Aujourd’hui|Voyageurs|Circulation|Sûreté|Réseau|Panneaux et écrans|Communication|Gestion"], ["de", "Heute|Reisende|Zugbetrieb|Sicherheit|Netz|Anzeigen und Bildschirme|Kommunikation|Verwaltung"]]) {
    p = await page("adm", "hs_diensten.html"); await Promise.all([p.waitForNavigation({ timeout: 3000 }).catch(() => {}), p.evaluate((x) => HS.setLang(x), l)]); await p.waitForTimeout(2200); s = await seen(p);
    ok(s.nav.join("|") === tb && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), l + ": werkplekken vertaald en passend (" + s.nav.join(", ") + ")");
    const tx = await p.evaluate(() => [...document.querySelectorAll("#dash .bk h2, #dash .blk, #dash .bbt, #dash .qa, #dash .wst")].filter((e) => e.offsetParent).map((e) => e.innerText.trim()).join(" | ")); ok(!/Wacht|Vastgezet|Aanpassen|bekijken|Storing|Vergrendel|straks|Het net/i.test(tx), l + ": geen Nederlandse resten (" + tx.slice(0, 260) + ")");
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "taal-" + l + ".png") }); }
  p = await page("vl", "hs_diensten.html"); await p.click("#tb-td"); await p.waitForSelector("#vdg:not([hidden]) .wr", { timeout: 8000 }); ok(true, "verkeersleiding ziet Vandaag en Wie is waar");
  p = await page("co", "hs_diensten.html"); await p.waitForTimeout(1500); ok(await p.locator("#vdg").isHidden(), "conducteur ziet Vandaag en Wie is waar niet"); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "co-nu.png") });
  ok(/MIJN DIENST/.test(await p.locator("#wq").innerText()) && await p.locator("#tb-nu .cn").count() === 1, "conducteur: dienst die op akkoord wacht staat in Wacht op jou, met teller op de tab");
  await p.waitForFunction(() => /In dienst · stand van/.test(document.getElementById("mijn1").innerText), null, { timeout: 6000 }).catch(() => {});
  ok(/In dienst · stand van/.test(await p.locator("#mijn1").innerText()) && /laatst bij Rutledge Centraal/.test(await p.locator("#mijn1").innerText()), "overzicht: in dienst volgens de Worker (HS In dienst op een ander toestel)");
  await p.evaluate((t) => localStorage.setItem("hsdienst", JSON.stringify({ S: { on: true, t, nr: "HS-201", nm: "x", fn: 0, s0: "Diest", log: [] }, lang: "nl", last: null, rev: 1 })), NW - 20 * 6e4);
  await p.reload(); await p.waitForTimeout(1500);
  ok(/In dienst sinds/.test(await p.locator("#mijn1").innerText()) && /ingestapt in Diest/.test(await p.locator("#mijn1").innerText()), "overzicht: in dienst volgens HS In dienst op dit toestel (S.on)");
  ok((await rsCall(TOK.co, { op: "list", d: dT })).error === "rol", "Worker: conducteur kan de lijst niet opvragen");

  // eigen dienst accepteren in Planning: meteen zichtbaar (register laadt later dan de lijst), ook als beheerder met eigen personeelsnummer
  p = await page("adm", "hs_diensten.html"); await p.waitForTimeout(800); await p.evaluate(() => HSPlanning.open());
  ok(await p.waitForSelector('#pld [data-bev="HS-202"]', { timeout: 6000 }).then(() => true, () => false), "hoofdcode + Dit ben ik: knop Voor mezelf accepteren meteen bij openen (vandaag)");
  TOK.admpid = (await kern({ op: "sesNew", via: "pin", pid: "HS-201", role: "adm" })).token;
  p = await page("admpid", "hs_diensten.html"); await p.waitForTimeout(800); await p.evaluate(() => HSPlanning.open());
  ok(await p.waitForSelector('#pld [data-bev="HS-201"]', { timeout: 6000 }).then(() => true, () => false) && await p.locator('#pld [data-bev="HS-202"]').count() === 0, "beheerder ingelogd met eigen nummer (HS-201): knop bij zijn eigen kaart, niet bij die van HS-202");
  await p.click('#pld [data-bev="HS-201"]'); await p.waitForTimeout(1000);
  ok(/Je eigen dienst is geaccepteerd/.test(await p.locator("#pld").innerText()), "beheerder met eigen nummer: eigen dienst geaccepteerd");

  p = await page("co", "hs_diensten.html#mijnplanning");
  ok(await p.waitForSelector("#mpd[open]", { timeout: 6000 }).then(() => true, () => false), "snelkoppeling Mijn planning opent het venster meteen");

  // Worker-status (alleen beheerder): balk op het overzicht en venster Systeemstatus
  await W.scheduled({ cron: "* * * * *", scheduledTime: Date.now() }, env, { waitUntil: (x) => x }); await new Promise((r) => setTimeout(r, 100));
  p = await page("adm", "hs_diensten.html"); await p.click("#tb-bh"); await p.waitForSelector("#wkb:not([hidden]) .wkb", { timeout: 8000 });
  const wb = await p.locator("#wkb").innerText();
  ok(/Worker: alles werkt|Bron hapert/.test(wb) && /Details/.test(wb), "beheerder: balk met de Worker-status, zonder internet 'Bron hapert' (" + wb.replace(/\s+/g, " ").slice(0, 80) + ")");
  await p.click('#wkb [data-act="std"]'); await p.waitForSelector("#std[open] .mt", { timeout: 6000 });
  await p.waitForFunction(() => /HsKern/.test(document.getElementById("std").innerText), null, { timeout: 6000 }).catch(() => {});
  const sw = await p.locator("#std").innerText();
  ok(/Daglimieten/i.test(sw) && /Lijsten/.test(sw) && /HsKern/.test(sw) && /Minuutklok/.test(sw) && /HS-net/.test(sw) && /Fouten/i.test(sw), "Details: venster Systeemstatus met daglimieten, onderdelen en fouten");
  if (process.env.SHOTS) await p.locator("#std").screenshot({ path: path.join(process.env.SHOTS, "status.png") });
  await p.keyboard.press("Escape");
  p = await page("co", "hs_diensten.html"); await p.waitForTimeout(1500); ok(await p.locator("#wkb").isHidden(), "conducteur ziet de Worker-status niet");

  ok(!errs.length, "geen fouten op de pagina's" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
  await browser.close(); srv.close(); globalThis.fetch = realFetch;
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
