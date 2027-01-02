// Inlogscherm van HS-Diensten (ontwerp C) in de browser met de echte Worker-code: stappen, foute pincode, wachten, geen verbinding, pincode vergeten,
// nummer onthouden, vergrendelen op een gedeelde pc, drie talen. Lokaal: npm i playwright && npx playwright install chromium && node tests/login-ui.js
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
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
  // de echte Worker, met KV en HsKern in het geheugen
  const bundle = path.join(os.tmpdir(), "hs-worker-login.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  globalThis.fetch = async (u) => { throw new TypeError("geen internet in de test"); };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "co", tr: 1 } }); await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Sara Vos", fn: "mc", tr: 1 } });
  const post = async (q, b) => (await W.fetch(new Request("https://x/?" + q, { method: "POST", body: JSON.stringify(b) }), env, wctx)).json();
  const ADM = (await post("unlock=1", { code: "482915" })).token; for (const p of ["HS-102", "HS-103"]) await post("hsauth=1", { token: ADM, op: "setpin", pid: p, pin: "740163" });
  const now = Date.now(), N0 = JSON.parse(M.get("hsnet-v1")); N0.plan = [{ id: "a", type: "werkzaamheden", from: now - 36e5, until: now + 864e5, nl: "Geen treinen tussen Diest en Turnhout.\nMeer tekst", fr: "Aucun train entre Diest et Turnhout." }]; M.set("hsnet-v1", JSON.stringify(N0));
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/", browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const NSD = [{ id: "1", type: "DISRUPTION", title: "Zwolle - Meppel", sit: "Er rijden minder treinen.", impact: 2, st: ["ZL"] }, { id: "2", type: "DISRUPTION", title: "Breda - Tilburg", sit: "", impact: 4, st: ["BD"] }, { id: "3", type: "DISRUPTION", title: "Assen - Groningen", sit: "Er rijden geen treinen door een seinstoring.", impact: 1, st: ["ASN"] },
    { id: "4", type: "CALAMITY", title: "Landelijke <b>melding</b>", sit: "", impact: 5, st: [] }, { id: "5", type: "MAINTENANCE", title: "Weesp", st: [] }]; let NSUIT = false;
  let UIT = false, IP = "1.1.1.1"; const errs = [];
  const mk = async (o) => { const c = await browser.newContext(Object.assign({ viewport: { width: 1300, height: 820 }, timezoneId: "Europe/Amsterdam" }, o || {}));
    await c.route(/^(?!http:\/\/127\.0\.0\.1)/, async (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); if (UIT) return r.abort();
      if (/disruptions=1/.test(u)) return r.fulfill({ status: NSUIT ? 502 : 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(NSUIT ? { ok: false, error: "bron" } : { disruptions: NSD }) });
      const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), headers: { "cf-connecting-ip": IP }, body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
      return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); });
    const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
  const shot = (p, n) => (process.env.SHOT ? p.screenshot({ path: "/tmp/li-" + n + ".png" }) : null), st = (p) => p.getAttribute("#lk", "data-st"), lke = (p) => p.innerText("#lke"), past = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const ga = async (p, x) => { await p.goto(base + "hs_diensten.html" + (x || "")); await p.waitForSelector("#lkh", { state: "visible" }); await p.waitForTimeout(600); };

  // 1. gedeelde pc
  const A = await mk(); await ga(A); await shot(A, "num"); const L = await A.innerText(".dzw");
  ok(await st(A) === "num" && /Treindienst operationeel/.test(L) && /Nu werkzaamheden/.test(L) && /tussen Diest en Turnhout\./.test(L) && !/Meer tekst/.test(L), "links: stand van het net en werkzaamheden");
  { const q = await A.$$eval("#dzns > div > ul li", (l) => l.map((x) => x.firstChild.textContent)); ok(/4 storingen bij NS/.test(L) && q.join("|") === "Landelijke <b>melding</b>|Assen - Groningen|Breda - Tilburg" && /Nog 1 bekijken/.test(L) && /En 1 keer werkzaamheden/.test(L), "NS-storingen in een eigen blok: landelijk, Assen, grootste hinder");
    await A.click("#dzns summary"); await A.evaluate(() => dzLinks()); await A.waitForTimeout(300); ok(/Zwolle - Meppel/.test(await A.innerText("#dzns details[open]")), "de rest uitklappen blijft open bij verversen"); NSUIT = true; await A.evaluate(() => dzLinks()); await A.waitForTimeout(300); ok(/NS-storingen nu niet bekend/.test(await A.innerText("#dzns")), "NS geeft niets: ‘niet bekend’, nooit ‘geen storingen’"); NSUIT = false; }
  await A.press("#lkn", "Enter"); ok(/Vul je personeelsnummer in/.test(await lke(A)), "leeg nummer: melding");
  await A.fill("#lkn", "hs-102"); await A.press("#lkn", "Enter"); ok(await st(A) === "pin" && await A.innerText("#lkwn") === "HS-102" && await A.evaluate(() => document.activeElement.id === "lkc"), "nummer → pincode, cursor staat klaar");
  ok(await A.getAttribute("#lkdur", "aria-checked") === "false" && /op slot na 30 minuten/.test(await A.innerText("#lkdt")), "eigen apparaat staat uit, met uitleg"); await shot(A, "pin");
  await A.keyboard.type("111111"); await A.waitForFunction(() => /klopt niet/.test(document.querySelector("#lke").innerText)); ok(/Nog 4 pogingen/.test(await lke(A)), "zesde cijfer: vanzelf gecontroleerd; fout = nog 4 pogingen"); await shot(A, "fout");
  for (let i = 0; i < 4; i++) { await A.keyboard.type("111111"); await A.waitForTimeout(1600); }
  let t = await lke(A); ok(/Te veel foute pincodes/.test(t) && /Dit apparaat/.test(t) && /1[45]:\d\d/.test(t) && !(await A.isVisible(".lkc1")), "vijf keer fout: aftellen, geen invoer"); await shot(A, "slot");
  IP = "2.2.2.2"; await A.click("#lkan"); ok(await st(A) === "num" && await A.inputValue("#lkn") === "", "ander nummer"); await A.fill("#lkn", "HS-102"); await A.click("#lkb");
  // 2. geen verbinding
  UIT = true; await A.keyboard.type("740163"); await A.waitForSelector("#lknr"); t = await lke(A); ok(/even niet bereikbaar/.test(t) && /\d s/.test(t) && /HS In dienst openen/.test(t), "geen verbinding: uitleg, aftellen en knoppen"); await shot(A, "net");
  UIT = false; await A.click("#lknr"); await A.waitForSelector("#dash:not([hidden])", { timeout: 6000 }); ok(true, "opnieuw proberen: ingelogd zonder de pincode nog eens te typen"); await A.waitForTimeout(900);
  ok(await A.evaluate(() => localStorage.getItem("hs_dz_pid") === null && /^[\w-]{43}$/.test(localStorage.getItem("hs_dev"))), "gedeelde pc: nummer niet bewaard, apparaat wel bekend");
  // 3. vergrendelen
  await A.evaluate(() => { document.querySelector("#q").value = "half getypt"; window.HSIDLE = 1; }); await A.waitForTimeout(50); const tok = await A.evaluate(() => TOK); await A.evaluate(() => idleCheck()); await A.waitForSelector("#sesx[open]");
  ok(/vergrendeld/.test(await A.innerText("#sesx")) && !(await post("check=1", { token: tok })).ok, "30 minuten niets: op slot, en de sessie is bij de Worker ook echt gestopt"); await shot(A, "lock");
  await A.evaluate(() => { window.HSIDLE = 0; }); await A.fill("#sxc", "740163"); await A.press("#sxc", "Enter"); await A.waitForFunction(() => !document.querySelector("#sesx").open); ok(await A.inputValue("#q") === "half getypt", "zelfde collega: gaat verder, wat er stond blijft staan");
  await A.evaluate(() => { window.HSIDLE = 1; }); await A.waitForTimeout(50); await A.evaluate(() => idleCheck()); await Promise.all([A.waitForEvent("load"), A.click("#sxo")]); await A.waitForTimeout(800); ok(await st(A) === "num" && await A.isVisible("#lk"), "iemand anders inloggen: schoon inlogscherm");
  await A.fill("#lkn", "HS-103"); await A.click("#lkb"); await A.keyboard.type("740163"); await A.waitForSelector("#dash:not([hidden])", { timeout: 6000 }); await A.evaluate(() => localStorage.setItem("hs_act", Date.now() - 31 * 6e4)); await ga(A); ok(/30 minuten niets/.test(await lke(A)), "pagina heropenen na 31 minuten: eerst inloggen");
  { const B = await mk(); await B.addInitScript((t) => { if (!sessionStorage.getItem("x")) { sessionStorage.setItem("x", 1); sessionStorage.setItem("hs_tok", t); } }, (await post("unlock=1", { pid: "HS-103", pin: "740163" })).token); await B.goto(base + "hs_diensten.html"); await B.waitForSelector("#dash:not([hidden])"); await B.evaluate(() => idleCheck()); ok(!(await B.$("#sesx[open]")), "al ingelogd van vóór deze versie: wordt niet zomaar vergrendeld"); }
  // 4. hoofdcode en pincode vergeten
  await A.click("#lkm"); ok(await st(A) === "master" && await A.isVisible("#lkc"), "hoofdcode: eigen stap"); await A.click("#lkm"); await A.click("#lkvg"); ok(await st(A) === "verg" && await A.isVisible("#lkn"), "pincode vergeten: vraagt het nummer");
  await A.fill("#lkn", "HS-102"); await shot(A, "verg"); ok(await A.isVisible("#lkm"), "met een weg terug naar inloggen"); await A.click("#lkb"); await A.waitForFunction(() => /Aanvraag verstuurd/.test(document.querySelector("#lke").innerText)); ok((await post("hspers=1", { token: ADM, op: "list" })).list.find((x) => x.pid === "HS-102").auth.vg > 0, "aanvraag komt bij de beheerder");

  // 5. telefoon: eigen toetsen, eigen apparaat, nummer onthouden
  const P = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await ga(P); await shot(P, "tel-num"); ok(await past(P) && await P.isVisible("#dzns"), "telefoon: past in de breedte, NS-storingen in beeld");
  await P.fill("#lkn", "HS-103"); await P.tap("#lkb"); await P.waitForTimeout(200); await shot(P, "tel-pin"); ok(await P.isVisible("#lkpad") && await P.evaluate(() => document.querySelector("#lkdur").getBoundingClientRect().bottom <= innerHeight), "telefoon: cijfertoetsen en alles zonder scrollen in beeld");
  await P.tap("#lkdur"); for (const c of "740163") await P.tap('#lkpad [data-n="' + c + '"]'); await P.waitForSelector("#dash:not([hidden])", { timeout: 6000 }); ok(await P.evaluate(() => localStorage.getItem("hs_dz_pid") === "HS-103" && !!localStorage.getItem("hs_tok_keep")), "eigen apparaat: 30 dagen en nummer bewaard");
  await P.evaluate(() => { window.HSIDLE = 1; idleCheck(); }); ok(!(await P.$("#sesx[open]")), "eigen apparaat: vergrendelt niet");
  UIT = true; await P.reload(); await P.waitForSelector("#lknr"); ok(await P.evaluate(() => !!localStorage.getItem("hs_tok_keep")), "al ingelogd maar geen verbinding: je sessie blijft bewaard"); UIT = false; await P.tap("#lknr"); await P.waitForSelector("#dash:not([hidden])", { timeout: 6000 }); ok(true, "verbinding terug: meteen door naar je diensten");
  await P.evaluate(() => document.querySelector("#lkx").click()); await P.waitForTimeout(300); ok(await st(P) === "pin" && /Welkom terug/.test(await P.innerText("#lkh")), "uitloggen: ‘Welkom terug’ met je nummer");

  // 6. talen
  for (const [l, v, re, nee] of [["fr", { nl: false, fr: true }, /Connexion[\s\S]*Pour le personnel de la CFH/, /Meld|Treindienst|nummer|storingen bij|werkzaam|bekijken/], ["de", { nl: true, fr: false, de: true }, /Anmelden[\s\S]*Für Mitarbeitende der HE/, /Meld je|Treindienst|\bnummer\b|Pincode|werkzaam|storingen bij|bekijken/]]) {
    const c = await mk(); await c.addInitScript((x) => localStorage.setItem("hsstart4", JSON.stringify(x)), v); await ga(c); const a = await c.innerText("#dz"); await c.fill("#lkn", "HS-102"); await c.click("#lkb"); await c.waitForTimeout(150); const b = await c.innerText("#dz"); await shot(c, l); ok(re.test(a) && !nee.test(a) && !nee.test(b), l + ": één taal (" + ((a + b).match(nee) || ["goed"])[0] + ")"); }
  ok(!errs.length, "geen fouten " + errs.join(" | "));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
