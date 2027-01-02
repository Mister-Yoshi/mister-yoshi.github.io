// OV-verbod in de browser: beheerder stelt een verbod in (HS-Diensten), de automaat weigert, Mijn HS toont kaartjes als ongeldig, claim indienen en toekennen.
// Met de echte Worker-code in het geheugen; er gaat niets naar buiten. Lokaal: node tests/ovban.js
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

(async () => {
  const bundle = path.join(os.tmpdir(), "hs-worker-ovban.mjs");
  fs.writeFileSync(bundle, ["worker/hs-shim.js", "hs-net.js", "hs-abo.js", "worker/ns-worker.js"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n"));
  const mod = await import("file://" + bundle), W = mod.default;
  const M = new Map(), KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
  const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
  const ns = (Cls, e) => { const O = {}; return { idFromName: (x) => x, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
  const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), TEGOED: ns(mod.HsTegoed, {}) }, wctx = { waitUntil() {} };
  /* Transitous nagebootst: twee haltes, vertrekken vanaf de gevraagde tijd, één rit met drie haltes */
  let BASE = 0; const iso = (t) => new Date(t).toISOString(), J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });


  globalThis.fetch = async () => new Response("{}", { status: 200 }); // Discord en push: stil
  const net = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")); M.set("hsnet-v1", JSON.stringify(net.net || net));
  const NET = net.net || net, A0 = NET.st[0], B0 = NET.st[1];
  const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, wctx)).json()).token;
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const route = async (r) => { const u = r.request().url(); if (/fonts\.(googleapis|gstatic)/.test(u)) return r.fulfill({ status: 200, contentType: "text/css", body: "" }); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "text/plain", body: "" });
    const q = r.request(), res = await W.fetch(new Request("https://x/" + u.slice(u.indexOf("?")), { method: q.method(), body: q.method() === "POST" ? q.postData() : undefined, headers: { "CF-Connecting-IP": "8.8.8.8" } }), env, wctx);
    return r.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: await res.text() }); };
  const errs = [];
  /* 1. reiziger koopt (simulatie, telefoon) een kaartje op naam Jan de Vries: komt in Mijn HS */
  const cP = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 390, height: 844 } }); await cP.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const P = await cP.newPage(); P.on("pageerror", (e) => errs.push("tel: " + e.message));
  const buy = async (nm) => { await P.goto(base + "hs_automaat.html?van=" + encodeURIComponent(A0.n) + "&naar=" + encodeURIComponent(B0.n)); await P.waitForSelector(".pax"); await P.click('[data-k="to3"]'); await P.click('[data-pay="sim"]'); await P.fill("#nm", nm); await P.click('[data-k="pay"]'); await P.waitForSelector(".tk, .hsovb", { timeout: 10000 }); };
  await buy("Jan de Vries");
  ok(await P.locator(".tk").count() > 0 && (await P.evaluate(() => JSON.parse(localStorage.getItem("hs_mijn_tk") || "[]").length)) === 1, "voor het verbod: kaartje gekocht en in Mijn HS");
  /* 2. beheerder stelt het verbod in */
  const cA = await browser.newContext({ timezoneId: "Europe/Amsterdam", viewport: { width: 1300, height: 900 } });
  await cA.addInitScript((t) => { try { sessionStorage.setItem("hs_tok", t); sessionStorage.setItem("hs_role", "adm"); } catch (e) {} }, ADM);
  await cA.route(/^(?!http:\/\/127\.0\.0\.1)/, route);
  const D = await cA.newPage(); D.on("pageerror", (e) => errs.push("diensten: " + e.message));
  await D.goto(base + "hs_diensten.html"); await D.waitForTimeout(1500);
  ok(await D.locator('[data-act="ov"]').count() > 0, "HS-Diensten: tegel OV-verbod voor de beheerder");
  await D.click("#tb-rz"); await D.click('[data-act="ov"] >> nth=0'); await D.waitForSelector("#ovd[open] [data-new]");
  await D.click("#ovd [data-new]"); await D.fill("#ovnm", "jan  DE vries"); await D.click("#ovd [data-nrgo]"); await D.waitForFunction(() => document.getElementById("ovnr") && document.getElementById("ovnr").value === "OVB-0001");
  ok(true, "HS geeft een nummer: OVB-0001");
  await D.fill("#ovx", "Drie keer zonder kaartje."); await D.click('#ovd [data-dur="30"]'); await D.click("#ovd [data-save]"); await D.waitForSelector("#ovd .ovr");
  ok(/jan {1,2}DE vries/i.test(await D.textContent("#ovd .ovr")) && /OVB-0001/.test(await D.textContent("#ovd .ovr")) && /Zwartrijden/.test(await D.textContent("#ovd .ovr")), "verbod staat in de lijst met nummer en reden");
  await D.click("#ovd [data-new]"); await D.fill("#ovnm", "Jan de Vries"); await D.waitForTimeout(100);
  ok(await D.locator("#ovd [data-save]").isDisabled() && /loopt al een verbod/.test(await D.textContent("#ovd")), "zelfde naam nog eens: waarschuwing, opslaan kan niet");
  await D.click("#ovd [data-edx]");
  if (process.env.SHOTS) await D.screenshot({ path: "/tmp/ovban-diensten.png" });
  /* 3. Mijn HS: het al gekochte kaartje is nu ongeldig */
  await P.goto(base + "hs_abonnement.html#tab=tk"); await P.waitForFunction(() => /OV-verbod/.test(document.body.innerText), null, { timeout: 8000 });
  ok(/Ongeldig · OV-verbod/.test(await P.textContent("#main")), "Mijn HS: kaartje op die naam is ongeldig");
  await P.click("#main .tk [data-id]"); await P.waitForSelector("#main .hsovb");
  ok(await P.locator("#main .hsovb-s").count() === 1 && /OVB-0001/.test(await P.textContent("#main .hsovb")), "geopend: stempel ONGELDIG en het rode blok met verbodsnummer");
  if (process.env.SHOTS) await P.screenshot({ path: "/tmp/ovban-mijnhs.png" });
  /* 4. automaat weigert, claim indienen */
  await buy("Jan de Vriës");
  ok(await P.locator(".hsovb").count() === 1 && /Je kunt nu geen kaartje kopen/.test(await P.textContent(".hsovb")) && /Drie keer zonder kaartje/.test(await P.textContent(".hsovb")), "automaat: kopen geweigerd, met reden en toelichting");
  ok((await P.evaluate(() => JSON.parse(localStorage.getItem("hs_mijn_tk") || "[]").length)) === 1, "er is geen kaartje bijgekomen");
  if (process.env.SHOTS) await P.screenshot({ path: "/tmp/ovban-automaat.png" });
  await P.click(".hsovb [data-ovbc]"); await P.fill(".hsovb [data-ovbt]", "Ik was het niet, ik zat in Assen."); await P.fill(".hsovb [data-ovbk]", "jan@example.org"); await P.click(".hsovb [data-ovbs]");
  await P.waitForFunction(() => /Claim in behandeling/.test(document.querySelector(".hsovb").innerText));
  ok(true, "claim verstuurd: in behandeling");
  /* 5. beheerder kent de claim toe */
  await D.click('#ovd [data-tab="cl"]'); await D.waitForSelector("#ovd .cl");
  ok(/Ik was het niet/.test(await D.textContent("#ovd .cl")) && /jan@example.org/.test(await D.textContent("#ovd .cl")), "beheer ziet de claim met contact");
  await D.click('#ovd [data-ans^="ok:"]'); await D.fill("#ovan", "Klopt, sorry!"); await D.click("#ovd [data-ansgo]"); await D.waitForFunction(() => /Geen open claims/.test(document.getElementById("ovm").innerText));
  ok(true, "claim toegekend");
  /* 6. weer geldig */
  await P.goto(base + "hs_abonnement.html#tab=tk"); await P.waitForTimeout(1500);
  ok(!/OV-verbod/.test(await P.textContent("#main")), "Mijn HS: kaartje weer geldig");
  await buy("Jan de Vries"); ok(await P.locator(".hsovb").count() === 0 && await P.locator(".tk").count() > 0, "automaat: kopen gaat weer");
  /* 7. abonnement maken op een geblokkeerde naam: Worker weigert */
  await D.click('#ovd [data-tab="nu"]'); await D.click("#ovd [data-new]"); await D.fill("#ovnm", "Piet Pech"); await D.click("#ovd [data-save]"); await D.waitForSelector("#ovd .ovr");
  const ab = await (await W.fetch(new Request("https://x/?hsab=1", { method: "POST", body: JSON.stringify({ token: ADM, op: "save", naam: "piet pech", prod: ["vrij"], van: "2027-01-01", tot: "2027-12-31" }) }), env, wctx)).json();
  ok(ab.error === "ovb", "abonnement op een naam met verbod: geweigerd");
  ok(!errs.length, "geen fouten" + (errs.length ? ": " + errs.join(" | ") : ""));
  await browser.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
