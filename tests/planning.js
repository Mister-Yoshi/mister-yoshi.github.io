// Rooktest Planning en bijsturing, van begin tot eind in de browser met de echte Worker-code (in het geheugen, niets gaat naar buiten):
// beheerder plant in HS-Diensten een dienst uit HS-net-ritten → collega ziet hem in HS In dienst → beheerder stuurt bij →
// collega geeft akkoord → collega vraagt bijsturing → beheerder ziet de aanvraag en antwoordt "Geen wijziging".
// Lokaal: npm i playwright && npx playwright install chromium && node tests/planning.js
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { chromium } = require("playwright");
/* Vaste testtijd in elke browser: vandaag 13:00 Amsterdam, en de klok loopt vanaf daar gewoon door (ook voor de Worker-code in Node).
   Zonder dit valt de geplande dienst ’s avonds laat al in het verleden en kan er niet meer bijgestuurd worden. */
const T0 = Date.parse(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }) + "T12:00:00Z"), SHIFT = T0 - Date.now(), RealDate = Date;
const testNow = () => RealDate.now() + SHIFT;
/* ook de Worker-code in Node op dezelfde vaste tijd, anders lopen de tijden van de Worker (bv. wanneer de collega akkoord gaf) en de browser uit elkaar */
global.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(testNow()); } static now() { return testNow(); } };
/* Playwright onthoudt bij het zetten van de browserklok ook de Node-tijd: dat moet de echte zijn, anders loopt de browser toch op de echte tijd
   en faalt deze test elke dag na ongeveer 13:10 (de melding "Akkoord gegeven" is dan al ouder dan 10 minuten) */
const klok = async (c) => { const nep = global.Date; global.Date = RealDate; try { await c.clock.install({ time: new RealDate(testNow()) }); } finally { global.Date = nep; } };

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
  const bundle = path.join(os.tmpdir(), "hs-worker-planning.mjs");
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

  await new Promise((res) => srv.listen(0, res));
  const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => {
    const u = r.request().url();
    if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() });
  };
  const errs = [], shot = async (pg, f) => { if (process.env.SHOTS) await pg.screenshot({ path: path.join(process.env.SHOTS, f) }); };

  // ---------- 1. beheerder plant (HS-Diensten, computer) ----------
  const cA = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cA);
  await cA.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); } catch (e) {} }, ADM);
  await cA.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const A = await cA.newPage(); A.on("pageerror", (e) => errs.push("diensten: " + e.message));
  await A.goto(base + "hs_diensten.html"); await A.waitForTimeout(1500);
  ok(await A.locator('.t2[data-act="pl"], .tl[data-act="pl"], [data-act="pl"]').count() > 0, "HS-Diensten heeft een tegel Planning");
  await A.evaluate(() => HSPlanning.open()); await A.waitForSelector("#pld[open]");
  await A.click('#pld [data-new]'); await A.waitForSelector('#pld [data-pid="HS-102"]');
  await A.click('#pld [data-pid="HS-102"]');
  await A.waitForSelector("#plst", { timeout: 8000 });
  const first = (net.net || net).st[0];
  if (await A.locator("#pltm").count()) { await A.fill("#pltm", "14:00"); await A.dispatchEvent("#pltm", "change"); } /* vaste tijd na "nu" (13:00), ook ’s avonds */
  await A.fill("#plst", first.n); await A.dispatchEvent("#plst", "change");
  await A.waitForSelector("#pld [data-dep]", { timeout: 8000 });
  ok(await A.locator("#pld [data-dep]").count() > 0, "vertrekken uit het HS-net om een rit te kiezen (" + first.n + ")");
  await A.click('#pld [data-dep="0"]'); await A.waitForSelector("#pld [data-off]");
  await A.click('#pld [data-off="0"]');
  const items = () => A.locator("#pld ol.pli li:not(.be):not(.plw)").count();
  ok(await items() === 1, "rit staat in de dienst");
  ok(await A.locator("#pld ol.pli li.be").count() === 2 && (await A.inputValue("#plbs")) === ST0.n && (await A.inputValue("#ples")) === ST0.n, "aanmelden en uit dienst staan vanzelf op de standplaats (" + ST0.n + ")");
  const chk = await A.locator("#pld .plchk").first().innerText();
  ok(/Laatste rit eindigt in/.test(chk), "waarschuwing: laatste rit eindigt elders dan uit dienst");
  if (await A.locator('#pld [data-sug="e"]').count()) { await A.click('#pld [data-sug="e"]'); ok(await A.locator("#pld ol.pli li.ps").count() === 1 && /Sluit aan/.test(await A.locator("#pld .plchk").first().innerText()), "voorstel overgenomen: meerijdrit terug naar de standplaats, en het sluit aan"); }
  else { await A.click("#pld [data-fixe]"); ok(/Sluit aan/.test(await A.locator("#pld .plchk").first().innerText()), "geen trein terug: uit dienst op het laatste station gezet"); }
  const n0 = await items(); await A.click('#pld [data-k="pz"]'); await A.click("#pld [data-addx]");
  ok(await items() === n0 + 1, "pauze erachter, op het eindstation van het laatste onderdeel");
  ok(await A.locator('#pld [data-k="ps"]').count() === 1, "tabblad Passagieren bij Toevoegen");
  // ---------- een rit aanpassen zonder hem te verwijderen (✎) ----------
  const rij = () => A.locator("#pld ol.pli li:not(.be):not(.plw):not(.pled)"), t0 = await rij().first().innerText();
  await A.click('#pld [data-itm="0"]'); await A.waitForSelector("#pld .pled #plib", { timeout: 8000 });
  await shot(A, "a-aanpassen.png");
  ok(await A.locator("#pld .pled #plib option").count() >= 1 && (await A.inputValue("#pli0")) === t0.slice(0, 5), "✎ opent de rit met de echte haltes en zijn eigen tijden");
  const uit = await A.$$eval("#plib option", (o) => o.map((x) => [x.value, x.textContent]));
  if (uit.length > 1) { await A.selectOption("#plib", uit[uit.length - 1][0]); ok(uit[uit.length - 1][1].endsWith(await A.inputValue("#pli1")), "verder meerijden: aankomsttijd volgt uit de dienstregeling (" + uit[uit.length - 1][1] + ")"); await A.selectOption("#plib", uit[0][0]); }
  await A.fill("#plis", "9b"); await A.fill("#pli1", "13:30"); await A.click("#pld [data-idone]");
  ok(/na het vertrek/.test(await A.locator("#pld .pled").innerText()), "aankomst voor vertrek wordt geweigerd");
  await A.click("#pld [data-ix]"); ok((await rij().first().innerText()) === t0, "Annuleren laat de rit zoals hij was");
  await A.click('#pld [data-itm="0"]'); await A.waitForSelector("#pld .pled #plis"); await A.fill("#plis", "9b"); await A.click("#pld [data-idone]");
  ok(/spoor 9b/.test(await rij().first().innerText()) && await items() === n0 + 1, "spoor aangepast, niets dubbel");
  await A.click('#pld [data-itm="0"]'); await A.click("#pld [data-irep]"); await A.waitForSelector("#pld .plrep"); await A.waitForSelector("#pld [data-dep]");
  ok((await A.inputValue("#plst")) === first.n && (await A.inputValue("#pltm")) === t0.slice(0, 5), "Andere rit kiezen: begint op hetzelfde station en dezelfde tijd");
  await A.click('#pld [data-dep="0"]'); await A.click('#pld [data-off="0"]');
  ok(await items() === n0 + 1 && !(await A.locator("#pld .plrep").count()) && !/9b/.test(await rij().first().innerText()), "de gekozen rit vervangt de oude");
  const pz = (await items()) - 1; await A.click('#pld [data-itm="' + pz + '"]'); const e1 = await A.inputValue("#pli1"), e2 = e1.slice(0, 3) + "59"; await A.fill("#pli1", e2); await A.click("#pld [data-idone]");
  ok((await A.locator("#pld ol.pli li.pz").innerText()).includes(" min") && await A.evaluate((x) => !document.querySelector(".pled"), 0), "pauze aangepast (tot " + e2 + ")");
  await A.click("#pld [data-save]"); await A.waitForSelector("#pld .pc", { timeout: 8000 });
  ok(/Jules Martin/.test(await A.locator("#pld .pc").first().innerText()), "kaart van de collega in het overzicht (variant B)");

  // ---------- 2. collega ziet zijn dienst (HS In dienst, telefoon) ----------
  const cB = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 400, height: 860 }, isMobile: true, hasTouch: true });
  await klok(cB);
  await cB.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); localStorage.setItem("hsdienst", JSON.stringify({ S: { on: true, t: Date.now() - 36e5, nr: "HS-102", nm: "Jules Martin", fn: 0, s0: "Diest", log: [] }, lang: "nl", rev: 1 })); } catch (e) {} }, P102);
  await cB.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const B = await cB.newPage(); B.on("pageerror", (e) => errs.push("in dienst: " + e.message));
  B.on("console", (m) => { if (process.env.DBG) console.log("B:", m.text()); });
  await B.goto(base + "hs_in_dienst.html");
  if (process.env.DBG) { await B.waitForTimeout(2500); console.log(await B.evaluate(() => JSON.stringify({ r: !!window.HSRooster, rs: document.getElementById("rs") && document.getElementById("rs").className, rsn: !!document.getElementById("rsn"), err: window.__e }))); console.log(errs); }
  await B.waitForSelector("#rs:not(.hid)", { timeout: 8000 });
  ok(/Jouw dienst/.test(await B.locator("#rs").innerText()), "HS In dienst: Jouw dienst staat er");
  ok(/Meldingen over je dienst/.test(await B.locator('#rs [data-rk="push"]').innerText()), "knop: Meldingen over je dienst");
  ok(await B.locator("#rs .rsl li").count() >= 3, "rit, pauze en einde dienst als spoor");
  const rsT = await B.locator("#rs").innerText();
  ok(/Aanmelden/.test(rsT) && /Uit dienst/.test(rsT), "HS In dienst: Aanmelden en Uit dienst in jouw dienst");
  ok(await B.locator("#rs .rsacc").count() === 1, "HS In dienst: knop Akkoord, ik accepteer deze planning");
  await B.click("#rs .rsacc"); await B.waitForSelector("#rs .rsacd", { timeout: 5000 }); ok(/Geaccepteerd/.test(await B.locator("#rs .rsacd").innerText()), "na Akkoord: Geaccepteerd");
  await B.evaluate(() => endDienst()); await B.waitForSelector("#rsh.open [data-ue]", { timeout: 5000 });
  ok(/Je dienst eindigt in/.test(await B.locator("#rsh").innerText()), "uit dienst op een ander station: eerst de vraag 'Je dienst eindigt in …'");
  await B.click('#rsh [data-ue="go"]'); ok(await B.evaluate(() => S.on === true), "'Eerst naar …' houdt je in dienst");

  // ---------- 3. beheerder stuurt bij ----------
  await A.evaluate(() => HSPlanning.load()); await A.waitForTimeout(800); // collega heeft net geaccepteerd: verse stand
  ok(/Geaccepteerd door de collega/.test(await A.locator("#pld").innerText()), "Planning: de collega heeft geaccepteerd (vanuit HS In dienst)");
  await A.click('#pld [data-ed="HS-102"]'); await A.waitForSelector("#pld [data-save]");
  ok(/Bijsturen en versturen/.test(await A.locator("#pld [data-save]").innerText()), "vandaag aanpassen = bijsturen (met akkoord)");
  await A.click('#pld [data-k="pz"]'); await A.fill("#pldur", "20"); await A.click("#pld [data-addx]");
  ok(await A.locator("#pld ol.pli li.pz").count() >= 2, "extra pauze toegevoegd bij het bijsturen");
  await A.fill("#plx", "extra reserve"); await A.click("#pld [data-save]"); await A.waitForSelector("#pld .pc.y", { timeout: 8000 });
  ok(/wacht op akkoord|Nog niet gezien/.test(await A.locator("#pld .pc").first().innerText()), "kaart toont: wacht op akkoord"); await shot(A, "a-overzicht.png");

  // ---------- 4. collega: gewijzigd → akkoord ----------
  await B.evaluate(() => HSRooster.load()); await B.waitForSelector("#rsn .ntc.y", { timeout: 8000 });
  const nt = await B.locator("#rsn").innerText();
  await shot(B, "b-gewijzigd.png");
  ok(/Je dienst is gewijzigd/.test(nt) && /extra reserve/.test(nt), "HS In dienst: gele melding met toelichting");
  await B.click('#rsn [data-rk="ok"]'); await B.waitForSelector("#rsn .ntc.g", { timeout: 8000 });
  ok(/Akkoord gegeven/.test(await B.locator("#rsn").innerText()), "akkoord gegeven");

  // ---------- 5. collega vraagt bijsturing ----------
  await B.click('#rs [data-rk="ask"]'); await B.waitForSelector("#rsh.open [data-rw]");
  await shot(B, "b-vragen.png");
  ok(/Gaat automatisch mee/.test(await B.locator("#rsh").innerText()), "blad: reden kiezen, plaats en volgende rit gaan mee");
  await B.click('#rsh [data-rw="rit"]'); await B.waitForSelector("#rsh .rsr", { timeout: 8000 });
  ok(/tot de terugval om/.test(await B.locator("#rsh").innerText()), "aanvraag verstuurd met aftellen tot de terugval");
  await B.click("#rsh [data-rx]");
  ok(/Aanvraag open/.test(await B.locator("#rsn").innerText()), "melding: aanvraag open");

  // ---------- 6. beheerder ziet de aanvraag en antwoordt ----------
  await A.evaluate(() => HSPlanning.load()); await A.waitForSelector("#pld .plq", { timeout: 8000 });
  await shot(A, "a-postbak.png");
  ok(/Vraagt bijsturing/.test(await A.locator("#pld .plin").innerText()), "postbak: aanvraag van de collega");
  await A.click("#pld .plq [data-keep]"); await A.waitForFunction(() => !document.querySelector("#pld .plq.r"), null, { timeout: 8000 });
  ok(true, "beantwoord met Geen wijziging");
  await B.evaluate(() => HSRooster.load()); await B.waitForSelector("#rsn .ntc.g", { timeout: 8000 });
  ok(/Geen wijziging/.test(await B.locator("#rsn").innerText()), "collega ziet: geen wijziging, oorspronkelijke dienst");

  // ---------- talen: FR "tu", DE via hs-de.js ----------
  await B.click("#bf"); await B.waitForTimeout(1200); await B.waitForSelector("#rs:not(.hid)", { timeout: 8000 });
  ok(/Ton service/.test(await B.locator("#rs").innerText()) && /Demander une régulation/.test(await B.locator("#rs").innerText()), "Frans: Ton service, Demander une régulation");
  await B.click("#bd"); await B.waitForTimeout(1500); await B.waitForSelector("#rs:not(.hid)", { timeout: 8000 });
  const de = await B.locator("#rs").innerText();
  if (process.env.DBG) console.log(JSON.stringify(de.slice(0, 300)));
  ok(/Dein Dienst/.test(de) && /Disposition anfragen/.test(de), "Duits: Dein Dienst, Disposition anfragen");
  await B.click("#bn"); await B.waitForTimeout(1200);

  // ---------- 7. personeel ziet geen planning ----------
  const cC = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cC);
  await cC.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "pers"); } catch (e) {} }, P102);
  await cC.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const C = await cC.newPage(); await C.goto(base + "hs_diensten.html"); await C.waitForTimeout(1500);
  ok(await C.evaluate(() => [...document.querySelectorAll('[data-act="pl"]')].every((e) => !e.offsetParent)), "personeel ziet de tegel Planning niet");

  // ---------- Duits in het planningsvenster ----------
  const cD = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cD);
  await cD.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); localStorage.setItem("hsstart4", JSON.stringify({ nl: true, fr: false, de: true })); } catch (e) {} }, ADM);
  await cD.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const D = await cD.newPage(); D.on("pageerror", (e) => errs.push("diensten DE: " + e.message));
  await D.goto(base + "hs_diensten.html"); await D.waitForTimeout(1500); await D.evaluate(() => HSPlanning.open()); await D.waitForSelector("#pld .pc", { timeout: 8000 });
  const dt = await D.locator("#pld").innerText();
  ok(/Planung/.test(dt) && /Dienst planen/.test(dt) && /Heute/.test(dt) && /Disponieren/.test(dt) && !/Bijsturen|Vandaag/.test(dt), "Duits in het planningsvenster (Planung, Heute, Disponieren)");

  // ---------- reisdag van treinposities.nl via de bladwijzerknop (echte treinen) ----------
  const d3 = new Date(Date.now() + 3 * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
  const cT = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cT);
  await cT.route("https://treinposities.nl/**", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: TPH }));
  const TP = await cT.newPage(); await TP.goto("https://treinposities.nl/rittenvan/HSPersoneel/" + d3 + "/?sharecode=abc123");
  const bm = await A.evaluate(() => HSPlanning.bm);
  ok(/^javascript:/.test(bm) && bm.length < 4000, "bladwijzerknop: javascript-bladwijzer (" + bm.length + " tekens)");
  const opened = await TP.evaluate((code) => { let u = ""; window.open = (x) => { u = x; }; (0, eval)(code.slice("javascript:".length)); return u; }, bm);
  ok(/^https:\/\/mister-yoshi\.github\.io\/hs_diensten\.html#reisdag=[A-Za-z0-9_-]+$/.test(opened) && !opened.includes("abc123"), "knop opent HS-Diensten met de ritten in het hekje, zonder deelcode");
  const cE = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cE);
  await cE.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); } catch (e) {} }, ADM);
  await cE.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const E = await cE.newPage(); E.on("pageerror", (e) => errs.push("reisdag: " + e.message));
  await E.goto(base + "hs_diensten.html" + opened.slice(opened.indexOf("#")));
  await E.waitForSelector('#pld[open] .pltpd [data-tpd]', { timeout: 10000 });
  ok(/Reisdag klaar: 4 echte treinen/.test(await E.locator("#pld .pltpd").innerText()) && !/reisdag=/.test(await E.evaluate(() => location.href)), "HS-Diensten: planning gaat open met de reisdag, hekje is weg");
  await E.click('#pld [data-tpd]'); await E.click('#pld [data-pid="HS-102"]'); await E.click("#pld [data-tp]");
  await E.waitForSelector("#pld ol.pli li.nsr", { timeout: 8000 });
  const et = await E.locator("#pld").innerText();
  ok(await E.locator("#pld ol.pli li.nsr").count() === 4 && /4 echte treinen ingelezen/.test(et), "dienst gemaakt: 4 echte treinen");
  ok(/IC17 1726/.test(et) && /NS/.test(await E.locator("#pld .plns").first().innerText()) && /ICNG 3221/.test(et) && /RE4 26416/.test(et) && /Mönchengladbach Hbf/.test(et), "echte treinen met lijn, nummer, vervoerder, materieel en umlaut");
  ok((await E.inputValue("#plbs")) === "Assen" && (await E.inputValue("#ples")) === "Breda", "aanmelden bij de eerste trein (Assen), uit dienst bij de laatste (Breda)");
  ok(await E.locator('#pld [data-gap][data-gk="pz"]').count() >= 1, "gat zonder trein: knop om er een pauze van te maken");
  await E.locator('#pld [data-gap][data-gk="pz"]').first().click(); ok(await E.locator("#pld ol.pli li.pz").count() === 1, "gat is nu een pauze");
  await E.click("#pld [data-save]"); await E.waitForTimeout(1200);
  const sv = (await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list", d: d3 }) }), env, wctx)).json()).list.find((x) => x.pid === "HS-102");
  ok(sv && sv.items.filter((i) => i.k === "ns").length === 4 && sv.end.an === "Breda", "opgeslagen: 4 echte treinen, uit dienst in Breda");
  ok(await E.evaluate(() => !sessionStorage.getItem("hs_tp")), "reisdag na gebruik opgeruimd");

  // ---------- vrij en verlof ----------
  const dK = (k) => new Date(Date.now() + k * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" }); /* Amsterdamse dag, ook op GitHub (UTC) */
  await E.evaluate(() => HSPlanning.open()); await E.waitForSelector("#pld [data-vr]", { timeout: 8000 });
  if (await E.locator('#pld [data-day="0"]').count()) { await E.click('#pld [data-day="0"]'); await E.waitForTimeout(400); }
  for (let i = 0; i < 5; i++) await E.click('#pld [data-day="1"]');
  // A: losse dag in de editor
  await E.click("#pld [data-new]"); await E.click('#pld [data-pid="HS-102"]'); await E.click('#pld [data-ek="vrij"]');
  ok(/is vrij op/.test(await E.locator("#pld .plvbig").innerText()) && await E.locator('#pld [data-k="rit"]').count() === 0, "A: Vrij gekozen, geen ritten toevoegen");
  await E.fill("#plvx1", "Kerstavond"); await E.click("#pld [data-save]"); await E.waitForSelector("#pld .pc.pv.v", { timeout: 6000 });
  ok(/Vrij/.test(await E.locator("#pld .pc.pv.v").innerText()) && /Kerstavond/.test(await E.locator("#pld .pc.pv.v").innerText()), "A: kaart 'Vrij' met notitie in het overzicht");
  // B: reeks over een dag met een dienst (de reisdag van hierboven)
  await E.click("#pld [data-vr]"); await E.click('#pld [data-vpid="HS-102"]'); await E.click('#pld [data-vk="verlof"]');
  await E.fill("#plv0", dK(2)); await E.fill("#plv1", dK(4)); await E.click('#pld [data-vgo="1"]');
  await E.waitForSelector('#pld [data-vgo="2"]', { timeout: 6000 });
  ok(/Er staan al diensten op/.test(await E.locator("#pld").innerText()), "B: reeks over een bestaande dienst vraagt eerst om te vervangen");
  await E.click('#pld [data-vgo="2"]'); await E.waitForSelector("#pld .pc.pv.l", { timeout: 6000 });
  ok(/3 dagen verlof gepland/.test(await E.locator("#pld").innerText()), "B: 3 dagen verlof gepland");
  const v3 = (await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list", d: dK(3) }) }), env, wctx)).json()).list.find((x) => x.pid === "HS-102");
  ok(v3 && v3.vrij === "verlof" && !v3.items.length, "B: de dag met de reisdag is nu verlof");
  // bij de collega: Mijn planning
  const cF = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cF);
  await cF.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "pers"); } catch (e) {} }, P102);
  await cF.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const F = await cF.newPage(); F.on("pageerror", (e) => errs.push("mijn planning vrij: " + e.message));
  await F.goto(base + "hs_diensten.html"); await F.waitForTimeout(1200); await F.evaluate(() => HSMijnPlanning.open()); await F.waitForSelector("#mpd .mpwk button", { timeout: 6000 });
  ok(await F.locator('#mpd [data-d="' + dK(5) + '"] i.vr').count() === 1 && await F.locator('#mpd [data-d="' + dK(3) + '"] i.vl').count() === 1, "Mijn planning: turquoise stip (vrij) en paarse stip (verlof)");
  await F.click('#mpd [data-d="' + dK(5) + '"]'); const mv = await F.locator("#mpm").innerText();
  ok(/Vrij/.test(mv) && /Kerstavond/.test(mv) && !/Akkoord, ik accepteer/.test(mv), "Mijn planning: vrije dag met notitie, zonder Akkoord-knop");

  // ---------- 7. NS-stations in de planning: los van HS-net, met (nep-)NS-gegevens via de Worker-routes ----------
  const dN = dK(12), iso = (hm) => { const d = new Date(dN + "T12:00:00Z"), o = Math.round((Date.parse(d.toLocaleString("sv-SE", { timeZone: "Europe/Amsterdam" }).replace(" ", "T") + "Z") - d) / 6e4), /* Amsterdamse offset, ook op GitHub (UTC) */ z = (n) => String(Math.abs(n)).padStart(2, "0"); return dN + "T" + hm + ":00" + (o < 0 ? "-" : "+") + z(Math.floor(Math.abs(o) / 60)) + z(Math.abs(o) % 60); };
  const NSQ = [];
  const routeNS = async (r) => { const u = r.request().url();
    if (/workers\.dev/.test(u) && /[?&](stations=1|station=|journey=)/.test(u) && !/hsrooster|hspers/.test(u)) { NSQ.push(u);
      const body = /stations=1/.test(u) ? { stations: [{ c: "ASN", n: "Assen", l: "NL", u: "8400050" }, { c: "ZL", n: "Zwolle", l: "NL", u: "8400747" }, { c: "GN", n: "Groningen", l: "NL", u: "8400263" }] }
        : /journey=/.test(u) ? { stops: [{ n: "Groningen", uic: "8400263", pd: iso("07:20") }, { n: "Assen", uic: "8400050", pa: iso("07:36"), pd: iso("07:37"), ptr: "2" }, { n: "Zwolle", uic: "8400747", pa: iso("08:30"), ptr: "11" }], ln: "IC5" }
        : { payload: { departures: [{ plannedDateTime: iso("07:37"), direction: "Rotterdam Centraal", plannedTrack: "2", product: { number: "537", lineNumber: "IC5", categoryCode: "IC", operatorName: "NS" } }] } };
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) }); }
    return route(r); };
  const cG = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await klok(cG);
  await cG.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); } catch (e) {} }, ADM);
  await cG.route(/^(?!http:\/\/127\.0\.0\.1)/, routeNS);
  const G = await cG.newPage(); G.on("pageerror", (e) => errs.push("planning NS: " + e.message));
  await G.goto(base + "hs_diensten.html"); await G.waitForTimeout(1200);
  await G.evaluate((d) => HSPlanning.edit("", d), dN); await G.waitForSelector('#pld [data-pid="HS-102"]'); await G.click('#pld [data-pid="HS-102"]');
  await G.waitForSelector('#pld .plnet [data-net="ns"]');
  ok(await G.locator('#pld .plnet [data-net="hs"][aria-pressed="true"]').count() >= 1, "NS: schakelaar HS-stations / NS-stations, standaard HS");
  await G.click('#pld .plnet:not(.sm) [data-net="ns"]'); await G.waitForSelector('#plst[list="plnsl"]');
  ok(await G.locator("#plnsl").count() === 1 && await G.locator("#plnsl option").count() === 3 && await G.locator('#plnsl option[value="' + first.n + '"]').count() === 0, "NS: de stationslijst bevat alleen NS-stations");
  await G.fill("#plst", "Assen"); await G.fill("#pltm", "07:30"); await G.dispatchEvent("#plst", "change"); await G.waitForSelector("#pld [data-dep]", { timeout: 6000 });
  ok(/IC5/.test(await G.locator("#pld .pldp").innerText()) && NSQ.some((u) => /station=ASN/.test(u) && /dateTime=/.test(u)), "NS: echte NS-vertrekken op de gekozen dag en tijd (met lijnnummer van NS)");
  await G.click('#pld [data-dep="0"]'); await G.waitForSelector("#pld [data-off]");
  ok(/Zwolle · 08:30/.test(await G.locator("#pld .plch").innerText()), "NS: uitstappen met de echte aankomsttijd");
  await G.click('#pld [data-off="0"]');
  ok(/IC5 537/.test(await G.locator("#pld ol.pli").innerText()) && await G.locator("#pld ol.pli li.nsr").count() === 1, "NS: NS-trein als dienstrit in de dienst");
  await G.click('#pld [data-itm="0"]'); await G.waitForSelector("#pld .pled #plia", { timeout: 6000 }); await G.selectOption("#plia", "0");
  ok((await G.inputValue("#pli0")) === "07:20" && (await G.$$eval("#plib option", (o) => o.length)) === 2, "NS: rit aanpassen, eerder instappen (Groningen 07:20) uit de echte haltes");
  await G.setViewportSize({ width: 390, height: 800 }); await shot(G, "aanpassen-telefoon.png"); ok(await G.evaluate(() => { const e = document.querySelector("#pld .pled"); return e.scrollWidth <= e.clientWidth + 1; }), "aanpassen past op een telefoon"); await G.setViewportSize({ width: 1300, height: 900 });
  await G.click("#pld [data-ix]");
  // meerijden met een NS-trein
  await G.click('#pld [data-k="ps"]'); await G.click('#pld .plnet:not(.sm) [data-net="ns"]'); await G.fill("#plst", "Assen"); await G.fill("#pltm", "07:30"); await G.dispatchEvent("#plst", "change"); await G.waitForSelector("#pld [data-dep]");
  // pauze zonder station
  await G.click('#pld [data-k="pz"]'); await G.fill("#plst", ""); await G.fill("#pltm", "09:00"); await G.click("#pld [data-addx]");
  ok(/Pauze · 30 min/.test(await G.locator("#pld ol.pli").innerText()), "pauze zonder station");
  // uit dienst op een NS-station
  await G.click('#pld .plnet.sm [data-enet="e"][data-net="ns"]'); await G.fill("#ples", "Zwolle"); await G.dispatchEvent("#ples", "change"); await G.waitForTimeout(200);
  await shot(G, "planning-ns.png");
  await G.click("#pld [data-save]"); await G.waitForSelector("#pld .pc", { timeout: 8000 });
  const vN = (await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list", d: dN }) }), env, wctx)).json()).list.find((x) => x.pid === "HS-102");
  const nsI = vN && vN.items.find((i) => i.k === "ns"), pzI = vN && vN.items.find((i) => i.k === "pz");
  ok(nsI && nsI.a === "NS:ASN" && nsI.b === "NS:ZL" && nsI.c === "IC5" && nsI.nr === "537" && nsI.sp === "2" && nsI.sp2 === "11", "opgeslagen: NS-rit met NS-codes, lijnnummer en sporen (" + JSON.stringify(nsI || {}).slice(0, 120) + ")");
  ok(pzI && pzI.an === "" && vN.end && vN.end.a === "NS:ZL" && vN.end.an === "Zwolle", "opgeslagen: pauze zonder station en uit dienst op NS-station Zwolle");
  ok(!JSON.stringify(M.get("hsnet-v1")).includes("Zwolle"), "HS-net is niet aangeraakt");
  // meerijden met NS: de Worker bewaart pg
  const sv7 = await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "save", d: dK(13), pid: "HS-102", rev: 0, items: [{ k: "ns", pg: 1, nr: "537", c: "IC5", op: "NS", a: "NS:ASN", an: "Assen", b: "NS:ZL", bn: "Zwolle", t0: Date.parse(dK(13) + "T10:00:00"), t1: Date.parse(dK(13) + "T11:00:00") }] }) }), env, wctx)).json();
  const v7 = (await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "list", d: dK(13) }) }), env, wctx)).json()).list.find((x) => x.pid === "HS-102");
  ok(sv7.ok && v7 && v7.items[0].pg === 1, "Worker: meerijden met een NS-trein (pg) blijft bewaard");

  // ---------- eigen dienst bijsturen ("Dit ben ik"): knop Akkoord voor mezelf ----------
  await kern({ op: "mset", k: "hspers", key: "HS-104", val: { nm: "Eva Ik", fn: "co", tr: 1, ik: 1 } });
  const WK = async (b) => (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: ADM }, b)) }), env, wctx)).json();
  const tdy = (await WK({ op: "list" })).today, nw = Date.now(), mn = 6e4;
  let s8 = await WK({ op: "save", d: tdy, pid: "HS-104", rev: 0, items: [{ k: "pz", t0: nw + 60 * mn, t1: nw + 90 * mn, an: "" }] });
  s8 = await WK({ op: "save", d: tdy, pid: "HS-104", rev: s8.dienst.rev, items: [{ k: "pz", t0: nw + 100 * mn, t1: nw + 130 * mn, an: "" }] });
  ok(s8.ok && s8.dienst.pend && s8.dienst.pend.st === "open", "eigen dienst bijgestuurd (" + JSON.stringify(s8).slice(0, 80) + ")");
  await G.reload(); await G.waitForTimeout(1500); await G.evaluate(() => HSPlanning.open()); await G.waitForSelector('#pld [data-ackme="HS-104"]', { timeout: 8000 }).catch(() => {});
  ok(await G.locator('#pld [data-ackme="HS-104"]').count() === 1, "planning: knop Akkoord voor mezelf bij je eigen bijsturing");
  if (await G.locator('#pld [data-ackme="HS-104"]').count()) { await G.click('#pld [data-ackme="HS-104"]'); await G.waitForTimeout(800); }
  const v8 = (await WK({ op: "list", d: tdy })).list.find((x) => x.pid === "HS-104");
  ok(v8 && v8.pend && v8.pend.st === "ok", "akkoord gegeven op je eigen bijsturing");
  ok(await G.locator('#pld [data-ackme="HS-104"]').count() === 0, "knop is weg na akkoord");

  ok(!errs.length, "geen fouten op de pagina's" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); globalThis.fetch = realFetch;
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
