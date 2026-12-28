// Halbord (HS Reisinformatie, m=hb): twee panelen VERTREK, vakje per letter, kolommen uur/bestemming/trein/spoor/vertraging,
// berichten onderaan rechts; één taal; HS- en NS-stations, niet voor eigen stations. Nep-Worker met het testnet.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/halbord.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const NOON = (() => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((3 - d.getUTCDay() + 7) % 7 || 7)); return new Date(d.toISOString().slice(0, 10) + "T12:00:00+01:00"); })(), T0 = NOON.getTime();
  let STAT = { type: "operationeel", nl: "", fr: "" };
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp || { width: 1600, height: 900 }, timezoneId: "Europe/Amsterdam" }); await ctx.clock.install({ time: NOON });
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true }; if (/hsnet/.test(u)) b = { ok: true, net: NET }; else if (/hsstatus/.test(u)) b = { ok: true, status: STAT };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  const rowTxt = (p, pi, r) => p.evaluate(([pi, r]) => Array.from(document.querySelectorAll("#hb .hb-pn")[pi].querySelectorAll(".hb-r")[r].children).map((c) => c.textContent || " ").join(""), [pi, r]);
  const U = "hs_reisinformatie.html?hs=s24&n=Herentals&m=hb&l=";
  /* 1. HS-station: twee panelen met vertrekken */
  let p = await mk(); await p.goto(base + U + "nl"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(2000);
  ok(await p.locator("#hb .hb-pn").count() === 2 && /^VERTREK$/.test(await p.textContent("#hb .hb-hd h2")), "twee panelen met VERTREK");
  ok(await p.locator("#ov").isHidden() && await p.locator("#hb").isVisible(), "alleen het halbord in beeld");
  const heads = await p.evaluate(() => Array.from(document.querySelectorAll("#hb .hb-ch")[0].children).map((s) => s.textContent).filter(Boolean).join(","));
  ok(heads === "UUR,BESTEMMING,TREIN,SPOOR,VERTRAGING", "kolomkoppen NL (" + heads + ")");
  const r0 = await rowTxt(p, 0, 0); ok(/^\d\d:\d\d [A-Z]/.test(r0) && r0.length === 47, "eerste regel: tijd en bestemming in vakjes (" + r0.trim() + ")");
  ok(!/[a-zé]/.test(r0), "hoofdletters zonder accenten");
  const cnt = await p.evaluate(() => document.querySelectorAll("#hb .hb-c").length); ok(cnt === 2 * 14 * 47, "vaste vakjes (" + cnt + ")");
  const kl = await p.evaluate(() => { const c = document.querySelectorAll("#hb .hb-r")[0].children; return [c[0].className, c[33].className, c[39].className, c[44].className].join("|"); });
  ok(/k0/.test(kl.split("|")[0]) && /k1/.test(kl.split("|")[1]) && /k2/.test(kl.split("|")[2]) && /k3/.test(kl.split("|")[3]), "gekleurde kolommen (" + kl + ")");
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 2. regels: vertraging, HST, uitval, spoorwijziging */
  p = await mk(); await p.goto(base + U + "nl"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(1000);
  const L = await p.evaluate(() => [HSHal._line({ tm: "18:13", dest: "Rutledge Centraal", k: "HST", tr: "4", dl: 20 }), HSHal._line({ tm: "18:18", dest: "Tourcillesse", k: "IC", tr: "22A", dl: 0 }), HSHal._line({ tm: "18:20", dest: "Stein", k: "L", tr: "3", x: true }), HSHal._dl(65)]);
  ok(/^18:13 RUTLEDGE CENTRAAL +HST +4 \+0H20$/.test(L[0]) && L[0].length === 47 && !/\u2261/.test(L[0]), "HST (zonder streepjes) en vertraging +0H20 (" + L[0] + ")");
  ok(/ IC +22A +$/.test(L[1]) && L[1].slice(38, 41) === "22A", "spoor met letter, geen vertraging (" + L[1] + ")");
  ok(L[2].slice(42) === "  X  " && L[2].slice(38, 41) === "   ", "uitval: kruis in de vertragingskolom (" + L[2] + ")");
  ok(L[3] === "+1H05", "vertraging boven het uur (+1H05)");
  await p.evaluate(() => HSHal.set({ rows: [{ tm: "18:20", dest: "Stein", k: "L", tr: "3", x: true }, { tm: "18:22", dest: "Assen", k: "IC", tr: "9", ch: true }], msg: null, none: "" }));
  const red = await p.evaluate(() => { const R = document.querySelectorAll("#hb .hb-pn")[0].querySelectorAll(".hb-r"); return [R[0].children[0].classList.contains("r"), R[0].children[44].classList.contains("r"), R[1].children[0].classList.contains("r"), R[1].children[40].classList.contains("r")]; });
  ok(red.join() === "true,true,false,true", "rood: uitval (tijd + kruis) en gewijzigd spoor (" + red + ")");
  /* 3. bericht onderaan rechts, rood bij storing, pagina's */
  const longT = "Werkzaamheden tussen Stein en Fonnes: zaterdag 9 en zondag 10 januari rijden er geen treinen. Er rijden pendelbussen. Reken op een langere reistijd en plan je reis in de HS Reisplanner. Excuses voor het ongemak.";
  await p.evaluate((t) => HSHal.set({ rows: [], msg: { t: t, red: true }, none: "Geen vertrekken" }), longT);
  const m1 = await rowTxt(p, 1, 11), pages = +(await p.evaluate(() => document.querySelector("#hb").dataset.pages));
  ok(/^WERKZAAMHEDEN TUSSEN STEIN EN/.test(m1) && pages >= 2, "bericht begint op het eerste vakje, " + pages + " pagina's (" + m1.trim() + ")");
  ok(await p.evaluate(() => document.querySelectorAll("#hb .hb-pn")[1].querySelectorAll(".hb-r")[11].children[0].classList.contains("r")), "storing in het rood");
  ok(/GEEN VERTREKKEN/.test(await rowTxt(p, 0, 0)), "geen vertrekken: tekst op de eerste regel");
  await p.clock.runFor(8200); await p.waitForTimeout(100);
  ok((await rowTxt(p, 1, 11)) !== m1, "na 8 seconden de volgende pagina");
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 4. sluiting van het station komt als bericht */
  STAT = { type: "stationssluiting", at: "s24", ats: ["s24"], mode: "ds", t: T0 - 6e4, until: T0 + 4 * 36e5, nl: "Station Herentals is gesloten wegens werkzaamheden.", fr: "La gare de Herentals est fermée pour travaux.", pb: { s24: "s25" } };
  p = await mk(); await p.goto(base + U + "nl"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(2500);
  const ms = (await rowTxt(p, 1, 11)) + (await rowTxt(p, 1, 12)); ok(/GESLOTEN/.test(ms), "stationssluiting onderaan (" + ms.trim().slice(0, 60) + ")");
  STAT = { type: "operationeel", nl: "", fr: "" };
  /* 5. Frans en Duits: één taal */
  await p.goto(base + U + "fr"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(2000);
  const hf = await p.evaluate(() => document.querySelector("#hb .hb-hd h2").textContent + "|" + Array.from(document.querySelectorAll("#hb .hb-ch")[0].children).map((s) => s.textContent).filter(Boolean).join(","));
  ok(hf === "DÉPART|HEURE,DESTINATION,TRAIN,VOIE,RETARD", "Frans (" + hf + ")");
  const fr0 = await rowTxt(p, 0, 0); ok(/^\d\d:\d\d /.test(fr0) || /PAS|AUCUN/.test(fr0), "Franse tijd ook met dubbele punt (" + fr0.trim() + ")");
  await p.goto(base + U + "de"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(2000);
  ok(/^ABFAHRT$/.test(await p.textContent("#hb .hb-hd h2")), "Duits: ABFAHRT");
  if (process.env.SHOT) { await p.goto(base + U + "nl"); await p.waitForTimeout(2500); await p.screenshot({ path: "/tmp/halbord.png" }); await p.goto(base + U + "nl&hk=s"); await p.waitForTimeout(2500); await p.screenshot({ path: "/tmp/halbord-klap.png" }); }
  ok(!p.errs.length, "geen fouten " + p.errs.join(" | ")); await p.context().close();
  /* 5b. klapbord (hk=s): andere uitvoering, veranderde vakjes klappen om */
  p = await mk(); await p.goto(base + U + "nl&hk=s"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(2000);
  ok(await p.evaluate(() => document.querySelector("#hb .hb-wall").classList.contains("hb-sol")), "klapbord: eigen uitvoering");
  ok(await p.evaluate(() => getComputedStyle(document.querySelector("#hb .hb-c.t")).color === "rgb(255, 210, 60)" && getComputedStyle(document.querySelectorAll("#hb .hb-r")[0].children[10]).color === "rgb(244, 244, 244)"), "klapbord: tijd geel, bestemming wit");
  ok(await p.evaluate(() => !document.querySelector("#hb .hb-c.fl")), "klapbord: bij het openen klapt niets");
  await p.evaluate(() => HSHal.set({ rows: [{ tm: "18:13", dest: "Stein", k: "IC", tr: "4", dl: 0 }], msg: null, none: "" }));
  ok(await p.evaluate(() => document.querySelectorAll("#hb .hb-c.fl").length > 0), "klapbord: een nieuwe stand klapt om");
  await p.evaluate(() => HSHal.set({ rows: [], msg: { t: "Werkzaamheden tussen Stein en Fonnes", red: false }, none: "" }));
  ok(await p.evaluate(() => { const c = document.querySelectorAll("#hb .hb-pn")[1].querySelectorAll(".hb-r")[11].children; return [0, 1, 2, 3, 4, 8].every((j) => getComputedStyle(c[j]).color === "rgb(244, 244, 244)"); }), "klapbord: bericht helemaal wit, ook de eerste letters");
  ok(!p.errs.length, "klapbord: geen fouten " + p.errs.join(" | ")); await p.context().close();
  p = await mk(); await p.goto(base + U + "nl"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(1500);
  await p.evaluate(() => HSHal.set({ rows: [{ tm: "18:13", dest: "Stein", k: "IC", tr: "4", dl: 0 }], msg: null, none: "" }));
  ok(await p.evaluate(() => !document.querySelector("#hb .hb-wall").classList.contains("hb-sol") && !document.querySelector("#hb .hb-c.fl")), "led: geen klapbord en geen beweging"); await p.context().close();
  /* 6. telefoon: past */
  p = await mk({ width: 390, height: 844 }); await p.goto(base + U + "nl"); await p.waitForSelector("#hb .hb-pn"); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "telefoon: past in de breedte"); await p.context().close();
  /* 7. keuzemenu */
  p = await mk(); await p.goto(base + "hs_reisinformatie.html"); await p.waitForTimeout(1500);
  ok(await p.locator("#fmhb").count() === 1, "keuze Halbord in het menu");
  await p.click("#fmhb"); await p.waitForTimeout(100); ok(await p.locator("#fhkw").isVisible() && await p.locator('#fhk [data-v="s"]').isVisible(), "menu: keuze Led of Klapbord bij het halbord");
  await p.click('#fm [data-v="ov"]'); await p.waitForTimeout(100); ok(await p.locator("#fhkw").isHidden(), "menu: keuze alleen bij het halbord");
  await p.click('#fk [data-v="ns"]').catch(() => {}); await p.waitForTimeout(200);
  ok(!(await p.locator("#fmhb").isDisabled()), "ook voor NS-stations");
  await p.click('#fk [data-v="own"]').catch(() => {}); await p.waitForTimeout(200);
  ok(await p.locator("#fmhb").isDisabled() || !(await p.locator('#fk [data-v="own"]').count()), "niet voor eigen stations");
  ok(!p.errs.length, "menu: geen fouten " + p.errs.join(" | ")); await p.context().close();
  await browser.close(); srv.close();
  console.log((n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
