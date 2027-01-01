// Collega's koppelen in de browser met de echte Worker-code: voorstel in de Planning (A), code in HS In dienst (B), ploeg inplannen (C), Mijn planning.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/kop-ui.js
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
  const bundle = path.join(os.tmpdir(), "hs-worker-kop.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  const TPH = fs.readFileSync(path.join(__dirname, "fixtures", "treinposities-rittenvan.html"), "utf8");
  const realFetch = globalThis.fetch; globalThis.fetch = async (u, o) => { throw new TypeError("geen internet in de test: " + String(u).slice(0, 60)); };
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
  const ST0 = (net.net || net).st[0];
  await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1, sp: ST0.n } }); // standplaats = eerste station van het testnet
  const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token;
  const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;

  await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Sara Vos", fn: "co", tr: 1 } });
  await kern({ op: "mset", k: "hspers", key: "HS-104", val: { nm: "Tom Kees", fn: "co", tr: 1 } });
  await kern({ op: "mset", k: "hspers", key: "HS-105", val: { nm: "Noor Haak", fn: "co", tr: 1 } });
  await kern({ op: "mset", k: "hspers", key: "HS-109", val: { nm: "Ali Vraag", fn: "co", tr: 1 } });
  const P103 = (await kern({ op: "sesNew", via: "pin", pid: "HS-103", role: "pers" })).token, P104 = (await kern({ op: "sesNew", via: "pin", pid: "HS-104", role: "pers" })).token;
  const api = async (tok, b) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, b)) }), env, wctx)).json();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }), /* altijd de Amsterdamse dag, ook op GitHub (UTC) rond middernacht */ now = Date.now(), min = 6e4;
  const rit = (nr, a, b, t0, t1) => ({ k: "rit", nr, a: a.toLowerCase(), an: a, anf: a, b: b.toLowerCase(), bn: b, bnf: b, t0, t1, sp: "1" });
  const DI = [rit("2310", "Adlersteen", "Rutledge", now + 60 * min, now + 120 * min), rit("2312", "Rutledge", "Adlersteen", now + 140 * min, now + 200 * min)];
  for (const p of ["HS-102", "HS-103"]) await api(ADM, { op: "save", d: today, pid: p, rev: 0, items: DI });
  await api(ADM, { op: "save", d: today, pid: "HS-104", rev: 0, items: [rit("2510", "Turnhout", "Diest", now + 30 * min, now + 90 * min)] });
  await kern({ op: "mset", k: "rsstand", key: today + "|HS-102", pk: today, val: { t: now, k: "rit", st: "Adlersteen", tr: "2310", off: "" } });
  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); };
  const errs = [];
  const page = async (tok, role, vp, ls) => { const c = await browser.newContext({ viewport: vp || { width: 1300, height: 900 }, timezoneId: "Europe/Amsterdam" });
    await c.addInitScript((a) => { try { sessionStorage.setItem("hs_tok", a[0]); sessionStorage.setItem("hs_role", a[1]); if (a[2]) localStorage.setItem("hsdienst", a[2]); } catch (e) {} }, [tok, role, ls || ""]);
    await c.route(/^(?!http:\/\/127\.0\.0\.1)/, route); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };

  // A. planning: voorstel bij dezelfde ritten, koppelen, ontkoppelen
  const A = await page(ADM, "adm"); await A.goto(base + "hs_diensten.html"); await A.waitForTimeout(1200);
  await A.evaluate(() => HSPlanning.open()); await A.waitForSelector("#pld .pc");
  ok(await A.locator('#pld .pkp.sg [data-kop="HS-102"][data-met="HS-103"]').count() === 1, "planning: voorstel om Sara V. te koppelen (zelfde ritten)");
  ok(await A.locator('#pld [data-kop="HS-102"][data-met="HS-104"]').count() === 0, "geen voorstel voor wie andere ritten rijdt");
  await A.click('#pld [data-kop="HS-102"][data-met="HS-103"]'); await A.waitForTimeout(400);
  ok(/Gekoppeld/.test(await A.textContent("#pld .abmsg")) && /2 ritten samen/.test(await A.textContent("#pld .plc")), "gekoppeld: 2 ritten samen");
  await A.click('#pld [data-kpick="HS-102"]'); await A.selectOption("#pkpsel", "HS-104"); await A.click('#pld .pkpick [data-kop="HS-102"]'); await A.waitForTimeout(400);
  ok(/geen gezamenlijke rit/.test(await A.textContent("#pld .plc")), "collega erbij gekozen (geen gezamenlijke rit)");
  await A.locator('#pld [data-ontkop="HS-104"]').first().click(); await A.waitForTimeout(400);
  ok(/ontkoppeld/.test(await A.textContent("#pld .abmsg")), "ontkoppeld");
  if (process.env.SHOT) await A.screenshot({ path: "/tmp/kop-planning.png" });

  // B. HS In dienst: code tonen (Tom) en invoeren (Sara)
  const ls = (nr, nm) => JSON.stringify({ S: { on: true, t: Date.now() - 36e5, nr, nm, fn: 1, s0: "Adlersteen", log: [] }, lang: "nl", rev: 1 });
  const T4 = await page(P104, "pers", { width: 390, height: 844 }, ls("HS-104", "Tom Kees")); await T4.goto(base + "hs_in_dienst.html"); await T4.waitForSelector("#rs [data-rk=kc]", { timeout: 8000 });
  await T4.click("#rs [data-rk=kc]"); await T4.waitForSelector(".rskc"); const code = (await T4.textContent(".rskc")).replace(/\D/g, "");
  ok(/^\d{4}$/.test(code), "HS In dienst: code tonen (" + code + ")");
  const S3 = await page(P103, "pers", { width: 390, height: 844 }, ls("HS-103", "Sara Vos")); await S3.goto(base + "hs_in_dienst.html"); await S3.waitForSelector("#rs .rskop");
  ok(/Jules M\./.test(await S3.textContent("#rs .rskop")) && /2 ritten samen/.test(await S3.textContent("#rs .rskop")), "HS In dienst: samen met Jules M., 2 ritten samen");
  await S3.click("#rs [data-rk=kj]"); await S3.fill("#rskji", "0000"); await S3.click("[data-kj]"); await S3.waitForTimeout(300);
  ok(/klopt niet/.test(await S3.textContent("#rske")), "foute code: melding");
  await S3.fill("#rskji", code); await S3.click("[data-kj]"); await S3.waitForTimeout(800);
  ok(/Tom K\./.test(await S3.textContent("#rs .rskop")), "code ingevoerd: ook gekoppeld met Tom K.");
  if (process.env.SHOT) await S3.screenshot({ path: "/tmp/kop-indienst.png", fullPage: true });

  // Mijn planning: samen met en wie in de trein zit
  await S3.goto(base + "hs_diensten.html"); await S3.waitForTimeout(1200); await S3.evaluate(() => HSMijnPlanning.open()); await S3.waitForSelector("#mpd .mpkop");
  ok(/Jules M\./.test(await S3.textContent("#mpd .mpkop")) && /Tom K\./.test(await S3.textContent("#mpd .mpkop")), "Mijn planning: samen met Jules M. en Tom K.");
  ok(/👥 Jules M\./.test(await S3.textContent("#mpd ol")), "Mijn planning: bij de rit staat wie er ook in zit");

  // C. ploegen: maken en inplannen
  await A.click('#pld [data-ploegen]'); await A.waitForSelector('#pld [data-plgnew]'); await A.click('#pld [data-plgnew]');
  await A.fill("#plgnm", "Ploeg Noord"); for (const p of ["HS-102", "HS-103", "HS-104"]) await A.check('#pld [data-plgm="' + p + '"]');
  await A.click('#pld [data-plgsave]'); await A.waitForTimeout(500);
  ok(/Ploeg Noord/.test(await A.textContent("#pld .plc")), "ploeg gemaakt");
  await A.locator("#pld [data-plgp]").first().click(); await A.waitForSelector("#plgtpl");
  await A.uncheck("#pld [data-plgd] >> nth=0"); await A.check("#pld [data-plgd] >> nth=1");
  await A.click("#pld [data-plgplan]"); await A.waitForTimeout(600);
  ok(/3 diensten gepland en gekoppeld/.test(await A.textContent("#pld .abmsg")), "hele ploeg ingepland voor morgen (" + (await A.textContent("#pld .abmsg")).slice(0, 60) + ")");
  // C2. aanhaken: Jules is al in dienst, Noor haakt aan vanaf zijn tweede rit
  const ph = (await api(ADM, { op: "plgsave", nm: "Ploeg Haak", leden: ["HS-102", "HS-105"] })).id;
  await A.click('#pld [data-plgback]'); await A.waitForTimeout(300); await A.click('#pld [data-ploegen]'); await A.waitForSelector('#pld [data-plgp="' + ph + '"]');
  await A.click('#pld [data-plgp="' + ph + '"]'); await A.waitForSelector("#plhb", { timeout: 8000 });
  ok(/Jules M\. · al in dienst/.test(await A.textContent("#plhb")) && (await A.locator("#plhv option").count()) === 2 && (await A.locator('#pld [data-plhm="HS-105"]').count()) === 1, "aanhaken: Jules M. is al in dienst, 2 ritten om in te stappen, Noor kan aanhaken");
  if (process.env.SHOT) { await A.locator(".plgh").scrollIntoViewIfNeeded(); await A.screenshot({ path: "/tmp/kop-haak0.png" }); }
  await A.selectOption("#plhv", "1"); await A.click("#pld [data-plhaak]"); await A.waitForTimeout(700);
  ok(/1 aangehaakt bij Jules M\. en gekoppeld/.test(await A.textContent("#pld .abmsg")), "aangehaakt (" + (await A.textContent("#pld .abmsg")).slice(0, 60) + ")");
  const lh = await api(ADM, { op: "list", d: today }), vh = lh.list.find((v) => v.pid === "HS-105");
  ok(vh && vh.items.length === 1 && vh.items[0].nr === "2312" && vh.beg.an === "Rutledge" && lh.kop.some((g) => g.p.includes("HS-102") && g.p.includes("HS-105")), "Noor rijdt vanaf 2312 mee, aanmelden in Rutledge, gekoppeld met Jules");
  if (process.env.SHOT) await A.screenshot({ path: "/tmp/kop-haak.png" });
  // D. zelf aanhaken: Ali (geen dienst) koppelt met de code van Jules en vraagt de bijsturing; de beheerder keurt goed
  const P109 = (await kern({ op: "sesNew", via: "pin", pid: "HS-109", role: "pers" })).token;
  const lsAli = JSON.stringify({ S: { on: false, nr: "HS-109", nm: "Ali Vraag", fn: 1, log: [] }, lang: "nl", rev: 1 });
  const AL = await page(P109, "pers", { width: 390, height: 844 }, lsAli); await AL.goto(base + "hs_in_dienst.html"); await AL.waitForSelector("#rs .rshk", { timeout: 8000 });
  ok(/Aanhaken bij een collega/.test(await AL.textContent("#rs .rshk")) && (await AL.locator("#rs .rshk [data-rk=kh]").count()) === 0, "zonder dienst: blok Aanhaken met Code invoeren");
  const jc = (await api(P102, { op: "kcode" })).code;
  await AL.click("#rs .rshk [data-rk=kj]"); await AL.fill("#rskji", jc); await AL.click("[data-kj]"); await AL.waitForSelector("[data-khs]", { timeout: 8000 });
  ok((await AL.locator("[data-hkv='HS-102'] option").count()) === 2 && /2310/.test(await AL.textContent("[data-hkv='HS-102']")) && /2312/.test(await AL.textContent("[data-hkv='HS-102']")), "na de code: kies bij welke rit van Jules je instapt (2310 of 2312)");
  if (process.env.SHOT) await AL.screenshot({ path: "/tmp/haak-vraag.png" });
  await AL.selectOption("[data-hkv='HS-102']", "1"); await AL.click("[data-khs='HS-102']"); await AL.waitForTimeout(900);
  ok(/Aanvraag verstuurd: aanhaken bij Jules M\. vanaf 2312/.test(await AL.textContent("#rs")), "HS In dienst: aanvraag verstuurd, wacht op de bijsturing");
  if (process.env.SHOT) await AL.screenshot({ path: "/tmp/haak-wacht.png", fullPage: true });
  await A.reload(); await A.waitForTimeout(1200); await A.evaluate(() => HSPlanning.open()); await A.waitForSelector("#pld .plhq", { timeout: 8000 });
  ok(/Ali V|Ali Vraag/.test(await A.textContent("#pld .plhq")) && /Wil aanhaken bij Jules M\. vanaf 2312/.test(await A.textContent("#pld .plhq")), "Planning: aanvraag in Wacht op jou");
  if (process.env.SHOT) await A.screenshot({ path: "/tmp/haak-planning.png" });
  await A.click("#pld [data-hok='HS-109']"); await A.waitForTimeout(800);
  ok(/haakt aan bij Jules M\./.test(await A.textContent("#pld .abmsg")) && (await A.locator("#pld .plhq").count()) === 0, "goedgekeurd, uit de postbak");
  await AL.reload(); await AL.waitForSelector("#rs .rskop", { timeout: 8000 });
  ok(/2312/.test(await AL.textContent("#rs")) && /Jules M\./.test(await AL.textContent("#rs .rskop")) && (await AL.locator("#rs .rshk").count()) === 0, "HS In dienst: Ali heeft nu de dienst vanaf 2312, samen met Jules");
  // E. HS-Diensten → Bijsturing: koppelen aan een collega aanvragen, goedkeuren in de Planning
  await kern({ op: "mset", k: "hspers", key: "HS-110", val: { nm: "Mia Koppel", fn: "co", tr: 1 } }); const P110 = (await kern({ op: "sesNew", via: "pin", pid: "HS-110", role: "pers" })).token;
  const B = await page(P110, "pers", { width: 390, height: 844 }); await B.goto(base + "hs_diensten.html"); await B.waitForTimeout(1500);
  ok(await B.locator('[data-act="bs"]').count() >= 1, "tegel Bijsturing voor personeel"); await B.evaluate(() => document.querySelector('[data-act="bs"]').click()); await B.waitForSelector("#bsd .bsc", { timeout: 8000 });
  ok(/Je hebt op deze dag geen dienst/.test(await B.textContent("#bsd")) && /Jules M\./.test(await B.textContent("#bsd")), "venster: geen eigen dienst, collega's met dienst");
  await B.click('#bsd [data-met="HS-102"]'); await B.selectOption("#bsv", "1"); await B.fill("#bsx", "Ik loop mee"); if (process.env.SHOT) await B.screenshot({ path: "/tmp/bs-vraag.png" }); await B.click("#bsd [data-go]"); await B.waitForSelector("#bsd .bsok", { timeout: 8000 });
  ok(/Wacht op de bijsturing/.test(await B.textContent("#bsd .bsq")) && /Jules M\./.test(await B.textContent("#bsd .bsq")) && (await B.locator("#bsd [data-go]").count()) === 0, "aanvraag verstuurd en in Mijn aanvragen"); if (process.env.SHOT) await B.screenshot({ path: "/tmp/bs-wacht.png" });
  ok(await B.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "telefoon: past in de breedte");
  await A.reload(); await A.waitForTimeout(2000); ok(/wil gekoppeld worden aan Jules M\./.test(await A.textContent("#wq")), "overzicht: staat in Wacht op jou"); await A.evaluate(() => HSPlanning.open()); await A.waitForSelector("#pld .plkv", { timeout: 8000 });
  ok(/Wil gekoppeld worden aan Jules M\. · vandaag · heeft geen dienst, haakt aan vanaf 2312/.test(await A.textContent("#pld .plkv")) && /Ik loop mee/.test(await A.textContent("#pld .plkv")), "Planning: aanvraag met rit en bericht"); if (process.env.SHOT) await A.screenshot({ path: "/tmp/bs-planning.png" });
  await A.click("#pld [data-kvok]"); await A.waitForTimeout(900); ok(/Mia Koppel is gekoppeld aan Jules M\. en heeft nu ook een dienst/.test(await A.textContent("#pld .abmsg")) && (await A.locator("#pld .plkv").count()) === 0, "goedgekeurd");
  await B.evaluate(() => HSBijsturing.open()); await B.waitForSelector("#bsd .bst.ok", { timeout: 8000 }); ok(/Goedgekeurd/.test(await B.textContent("#bsd .bsq")) && /Jouw dienst/.test(await B.textContent("#bsd .bsi")), "aanvrager ziet: goedgekeurd, en heeft nu zelf dienst");
  ok(!errs.length, "geen fouten " + errs.join(" | "));
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
