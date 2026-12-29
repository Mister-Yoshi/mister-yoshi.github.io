// Treinstickers (HS-Diensten, alleen beheerder): sticker camerabewaking in HS-stijl, meertalig, PNG/SVG, bedrijfsgegevens opslaan via ?hsorg.
// Nep-Worker; er gaat niets naar buiten. Lokaal: npm i playwright && npx playwright install chromium && node tests/sticker.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let ORG = { nm: "HS N.V.", str: "Republieksplein 10", pc: "", pl: "Adlersteen", mail: "privacy@hs.hg", web: "hs.hg/privacy", wd: "2019-05-14" }, POSTS = [], ROLE = "adm";
  const mk = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp, acceptDownloads: true });
    await ctx.addInitScript((r) => { try { sessionStorage.setItem("hs_tok", "test-token"); if (r !== "adm") sessionStorage.setItem("hs_perm", JSON.stringify({ adm: false, fn: "co", pid: "HS-102", can: ["dienst", "tkchk", "uvbw", "mld", "stview"] })); } catch (e) {} }, ROLE);
    await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url();
      if (/workers\.dev/.test(u)) { let b = { ok: true, list: [], items: [] };
        if (/hsorg/.test(u)) { if (r.request().method() === "POST") { const x = JSON.parse(r.request().postData() || "{}"); POSTS.push(x); ORG = Object.assign({}, ORG, x.org, { t: Date.now() }); } b = { ok: true, org: ORG }; }
        else if (/check=/.test(u)) b = ROLE === "adm" ? { ok: true } : { ok: true, pid: "HS-102", fn: "co", nm: "Test" };
        return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) }); }
      return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); });
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); return p; };
  for (const vp of [{ width: 1400, height: 900 }, { width: 400, height: 850 }]) {
    const tag = vp.width < 600 ? "telefoon" : "computer";
    const p = await mk(vp); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    ok(await p.locator('[data-act="sk"]').count() > 0, tag + ": tegel Treinstickers voor de beheerder");
    await p.evaluate(() => HSSticker.open()); await p.waitForSelector("#skpv[src]", { timeout: 8000 }); await p.waitForTimeout(600);
    let s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/Camerabewaking – Camerawet van 14 mei 2019/.test(s) && /Surveillance par caméra – Loi du 14 mai 2019/.test(s) && /Gesetz vom 14\. Mai 2019/.test(s) && /Law of 14 May 2019/.test(s), tag + ": vier talen op één sticker");
    ok(/Republieksplein 10/.test(s) && /Adlersteen, Hoggynesië/.test(s) && /Geldig in Hoggynesië/.test(s) && /Valid in Hoggynesia/.test(s), tag + ": adres en geldigheid");
    ok(/#e3262b/.test(s) && /#dcd9d4/.test(s) && /#0c1630/.test(s), tag + ": HS-stijl met het camerapictogram");
    ok(!/NS groep|Utrecht|ns\.nl/.test(s), tag + ": niets van NS");
    await p.click('#skd [data-lg="en"]'); await p.waitForTimeout(300);
    s = await p.evaluate(() => HSSticker._svg(false).s); ok(!/Law of/.test(s) && /Gesetz vom/.test(s), tag + ": taal uitzetten");
    /* past alles: geen tekst buiten de sticker (meten in de pagina) */
    const fit = await p.evaluate(() => { const v = HSSticker._svg(true), d = new DOMParser().parseFromString(v.s, "image/svg+xml").documentElement; document.body.appendChild(d); d.style.cssText = "position:fixed;left:0;top:0;width:" + v.w + "px;height:" + v.h + "px";
      const vb = d.getBoundingClientRect(), bad = [...d.querySelectorAll("text")].filter((t) => { const r = t.getBoundingClientRect(); return r.left < vb.left - .5 || r.right > vb.right + .5 || r.bottom > vb.bottom + .5; }).map((t) => t.textContent); d.remove(); return bad; });
    ok(!fit.length, tag + ": alle tekst past op de sticker " + fit.join(" | "));
    await p.click('#skd [data-fmt="b"]'); await p.waitForTimeout(300);
    ok(/width="7cm" height="10cm"/.test(await p.evaluate(() => HSSticker._svg(false).s)), tag + ": formaat 7 × 10 cm");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#skd [data-sk="png"]')]);
    const buf = fs.readFileSync(await dl.path()); ok(dl.suggestedFilename() === "hs-sticker-camerabewaking-7x10cm.png" && buf.readUInt32BE(16) === 827 && buf.readUInt32BE(20) === 1181, tag + ": PNG op 300 dpi (" + buf.readUInt32BE(16) + "×" + buf.readUInt32BE(20) + ")");
    const [d2] = await Promise.all([p.waitForEvent("download"), p.click('#skd [data-sk="svg"]')]);
    ok(/@font-face/.test(fs.readFileSync(await d2.path(), "utf8")), tag + ": SVG met de letter erin");
    /* adres aanpassen en opslaan voor alles */
    await p.fill("#sko_str", "Republieksplein 12"); await p.waitForTimeout(300);
    ok((await p.evaluate(() => HSSticker._org().str)) === "Republieksplein 10", tag + ": typen verandert de opgeslagen gegevens nog niet");
    await p.click('#skd [data-sk="save"]'); await p.waitForTimeout(500);
    ok(POSTS.length && POSTS[POSTS.length - 1].org.str === "Republieksplein 12" && POSTS[POSTS.length - 1].token === "test-token", tag + ": opgeslagen via de Worker");
    ok(/Republieksplein 12/.test(await p.evaluate(() => HSSticker._svg(false).s)) && /opgeslagen|Opgeslagen/.test(await p.textContent("#skd")), tag + ": sticker gebruikt de opgeslagen gegevens");
    const wide = await p.evaluate(() => document.querySelector("#skd").scrollWidth <= innerWidth + 1); ok(wide, tag + ": venster past in de breedte");
    if (process.env.SHOT) await p.screenshot({ path: "/tmp/sticker-" + tag + ".png" });
    ok(!p.errs.length, tag + ": geen fouten " + p.errs.join(" | "));
    await p.context().close();
    ORG.str = "Republieksplein 10";
  }
  /* sticker afval: liggend, één taal, eigen tekening */
  { const p = await mk({ width: 1400, height: 900 }); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    await p.evaluate(() => HSSticker.open()); await p.waitForSelector("#skpv[src]", { timeout: 8000 });
    await p.click('#skd [data-kind="afv"]'); await p.waitForTimeout(400);
    let s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/width="14cm" height="7cm"/.test(s) && /Mik raak:/.test(s) && /in de bak\./.test(s) && /Hoggynesische Spoorwegen/i.test(s), "afval: liggend 14 × 7 cm, Nederlands");
    ok(!/Visez juste|Gut gezielt|Aim well|Camerawet/.test(s), "afval: één taal per sticker");
    ok((() => { const all = [...s.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)"><path d="M10 2h12L14 28H2z"/g)], m = all[all.length - 1]; if (!m) return false; const cx = +m[1] + 24 * +m[3], W = 1400, k = 1, ins = 24, bx = W - 190; return Math.abs(cx - (bx + W - ins) / 2) < 2 && +m[2] > 500; })(), "afval: logo onderaan, precies in het midden van de balk (zoals de reeksen)");
    ok(/HOGGYNESISCHE SPOORWEGEN/.test(s) && !/<rect[^>]*fill="#fff"[^>]*rx="22"/.test(s), "afval: naam in hoofdletters, logo transparant");
    ok(/#2fb3a4/.test(s) && /#0c1630/.test(s) && /skcg/.test(s), "afval: turquoise vlak, merkbalk en het blikje");
    ok(!/NMBS|SNCB|viseras/.test(s), "afval: niets van NMBS");
    ok((await p.getAttribute("#skpv", "data-kind")) === "afv", "afval: voorbeeld toont de afvalsticker");
    for (const lg of ["fr", "de", "en"]) { await p.click('#skd [data-al="' + lg + '"]'); await p.waitForTimeout(250);
      const fitA = await p.evaluate(() => { const v = HSSticker._svg(true), d = new DOMParser().parseFromString(v.s, "image/svg+xml").documentElement; document.body.appendChild(d); d.style.cssText = "position:fixed;left:0;top:0;width:" + v.w + "px;height:" + v.h + "px";
        const vb = d.getBoundingClientRect(), bar = vb.left + v.w * (1 - 217 / 1400), bad = [...d.querySelectorAll("text")].filter((t) => { if (t.getAttribute("transform")) return false; const r = t.getBoundingClientRect(); return r.right > bar || r.bottom > vb.bottom; }).map((t) => t.textContent); d.remove(); return { bad, s: v.s }; });
      ok(!fitA.bad.length && { fr: /Visez juste\u00a0:.*vos déchets/, de: /Gut gezielt/, en: /Aim well/ }[lg].test(fitA.s), "afval " + lg + ": juiste tekst en past naast de balk " + fitA.bad.join(" | ")); }
    ok(/Chemin de Fer|Eisenbahnen|Spoorwegen|HS – CFH/i.test(await p.evaluate(() => HSSticker._svg(false).s)), "afval: merknaam in de balk");
    await p.click('#skd [data-afmt="b"]'); await p.waitForTimeout(300);
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click('#skd [data-sk="png"]')]);
    const buf = fs.readFileSync(await dl.path()); ok(dl.suggestedFilename() === "hs-sticker-afval-en-10x5cm.png" && buf.readUInt32BE(16) === 1181 && buf.readUInt32BE(20) === 591, "afval: PNG 10 × 5 cm op 300 dpi (" + buf.readUInt32BE(16) + "×" + buf.readUInt32BE(20) + ")");
    await p.click('#skd [data-kind="cam"]'); await p.waitForTimeout(300);
    ok(/Camerawet/.test(await p.evaluate(() => HSSticker._svg(false).s)), "afval: terug naar camerabewaking werkt");
    ok(!p.errs.length, "afval: geen fouten " + p.errs.join(" | "));
    /* namen per taal: EN = HS – CFH, FR = CFH S.A., DE = HE AG */
    const plainS = (x) => x.replace(/<style[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    await p.click('#skd [data-kind="afv"]'); await p.waitForTimeout(300); await p.click('#skd [data-al="en"]'); await p.waitForTimeout(300);
    s = await p.evaluate(() => HSSticker._svg(false).s); ok(/HS – CFH/.test(plainS(s)) && !/HOGGYNESISCHE SPOORWEGEN/.test(plainS(s)), "afval EN: naam HS – CFH");
    await p.click('#skd [data-kind="cam"]'); await p.waitForTimeout(300);
    for (const l of ["nl", "de", "en"]) { await p.click('#skd [data-lg="' + l + '"]'); await p.waitForTimeout(150); }
    s = plainS(await p.evaluate(() => HSSticker._svg(false).s)); ok(/CFH S\.A\./.test(s) && !/HS N\.V\./.test(s), "camera FR: bedrijf CFH S.A.");
    await p.click('#skd [data-lg="de"]'); await p.click('#skd [data-lg="fr"]'); await p.waitForTimeout(300);
    s = plainS(await p.evaluate(() => HSSticker._svg(false).s)); ok(/HE AG/.test(s) && !/CFH S\.A\./.test(s), "camera DE: bedrijf HE AG");
    await p.click('#skd [data-lg="en"]'); await p.click('#skd [data-lg="de"]'); await p.waitForTimeout(300);
    s = plainS(await p.evaluate(() => HSSticker._svg(false).s)); ok(/HS – CFH/.test(s) && /HS N\.V\./.test(s), "camera EN: kop HS – CFH, bedrijf HS N.V.");
    ok(await p.locator("#sko_nmf").count() === 1 && await p.locator("#sko_nmd").count() === 1, "bedrijfsgegevens: velden voor de Franse en Duitse naam");
    await p.click('#skd [data-kind="ks"]'); await p.waitForTimeout(300);
    s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/CFH\u00a0S\.A\./.test(s) && /HE\u00a0AG/.test(s) && /HS\u00a0N\.V\./.test(s) && /votre voyage avec CFH.S\.A\./.test(plainS(s)) && /Reise mit HE.AG/.test(plainS(s)) && /journey with HS.N\.V\./.test(plainS(s)) && /My HS – CFH/.test(s) && /The HS – CFH house rules/.test(s), "klantenservice: CFH S.A., HE AG, HS N.V. en HS – CFH, namen breken niet");
    await p.context().close(); }
  /* huisregels (NL + FR) en klantenservice (NL/FR/DE/EN), stijl C */
  { const p = await mk({ width: 1400, height: 900 }); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    await p.evaluate(() => HSSticker.open()); await p.waitForSelector("#skpv[src]", { timeout: 8000 });
    await p.click('#skd [data-kind="ovb"]'); await p.waitForTimeout(400);
    { const o = await p.evaluate(() => HSSticker._svg(false).s);
      ok(/OV-verbod/.test(o) && /HS-reglementering/.test(o) && /Interdiction de voyager/.test(o) && /#e3262b/.test(o), "OV-verbod-sticker: verbodsbord, grondslag, talen");
      ok((await p.getAttribute("#skpv", "data-kind")) === "ovb", "OV-verbod-sticker: voorbeeld"); }
    await p.click('#skd [data-kind="hr"]'); await p.waitForTimeout(400);
    let s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/width="10cm"/.test(s) && /Welkom/.test(s) && /Bienvenue à bord/.test(s) && /Reis met een geldig kaartje/.test(s) && /Trains et gares sont non-fumeurs/.test(s), "huisregels: 10 cm breed, Nederlands groot, Frans eronder");
    ok(!/Welcome|Willkommen|Hausordnung/.test(s), "huisregels: alleen NL en FR");
    ok(/hs\.hg\/privacy/.test(s) && /Camera’s waken/.test(s), "huisregels: camera’s en privacy-website uit de bedrijfsgegevens");
    ok(!/NS|ns\.nl/.test(s.replace(/HSSticker|font-family|NS:/g, "")), "huisregels: niets van NS");
    ok((await p.getAttribute("#skpv", "data-kind")) === "hr", "huisregels: voorbeeld");
    let [dl] = await Promise.all([p.waitForEvent("download"), p.click('#skd [data-sk="png"]')]); let buf = fs.readFileSync(await dl.path());
    ok(dl.suggestedFilename() === "hs-sticker-huisregels-nl-fr-10cm.png" && buf.readUInt32BE(16) === 1181 && buf.readUInt32BE(20) > 4000, "huisregels: PNG 10 cm breed op 300 dpi (" + buf.readUInt32BE(16) + "×" + buf.readUInt32BE(20) + ")");
    await p.click('#skd [data-kind="ks"]'); await p.waitForTimeout(400);
    s = (await p.evaluate(() => HSSticker._svg(false).s)).replace(/<[^>]+>/g, " ").replace(/[ \t\n]+/g, " ");
    ok(/Klantenservice/.test(s) && /Service clientèle/.test(s) && /Kundendienst/.test(s) && /Customer service/.test(s) && /Rechten en plichten/.test(s), "klantenservice: vier talen");
    ok(/Ministerie van Transport der HSR/.test(s) && /Ministère des Transports de la RSH/.test(s) && /Ministerium für Verkehr der HSR/.test(s) && /Ministry of Transport of the HSR/.test(s), "klantenservice: toezichthouder is het Ministerie van Transport der HSR");
    ok(/\+999\u00a012\u00a0345\u00a067\u00a089/.test(s) && /cfh\.hg/.test(s) && !/N\.V\.\./.test(s), "klantenservice: telefoon niet afgebroken, cfh.hg in het Frans, geen dubbele punt");
    ok(/vous/.test(s) && /Ihre Reise/.test(s), "klantenservice: reizigers met vous en Sie");
    await p.fill("#sko_toe", "Ministerie van Spoor der HSR"); await p.waitForTimeout(300);
    const pvs = await p.evaluate(() => fetch(document.getElementById("skpv").src).then((r) => r.text()));
    ok(/Ministerie van Spoor der HSR/.test(pvs.replace(/<[^>]+>/g, " ").replace(/[ \t\n]+/g, " ")), "klantenservice: toezichthouder aanpassen werkt meteen in het voorbeeld");
    [dl] = await Promise.all([p.waitForEvent("download"), p.click('#skd [data-sk="png"]')]); buf = fs.readFileSync(await dl.path());
    ok(dl.suggestedFilename() === "hs-sticker-klantenservice-a4.png" && buf.readUInt32BE(16) === 3508, "klantenservice: PNG A4 breed op 300 dpi (" + buf.readUInt32BE(16) + "×" + buf.readUInt32BE(20) + ")");
    ok(!p.errs.length, "huisregels/klantenservice: geen fouten " + p.errs.join(" | "));
    await p.context().close(); }
  /* reeksen in NMBS-stijl: Kaartje oké? (4) en Samen reizen (6), NL of FR, transparant logo onderaan in de balk */
  { const p = await mk({ width: 1400, height: 900 }); await p.goto(base + "hs_diensten.html"); await p.waitForTimeout(1500);
    await p.evaluate(() => HSSticker.open()); await p.waitForSelector("#skpv[src]", { timeout: 8000 });
    const plain = (x) => x.replace(/<[^>]+>/g, " ").replace(/[ \t\n]+/g, " ");
    await p.click('#skd [data-kind="kt"]'); await p.waitForTimeout(300);
    ok((await p.locator("#skd [data-ni]").count()) === 4, "kaartje: 4 stickers om uit te kiezen");
    let s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/width="14cm" height="7cm"/.test(s) && /Kaartje oké\?/.test(plain(s)) && /Dan mag je mee\./.test(plain(s)) && /Geldig kaartje/.test(plain(s)) && /HOGGYNESISCHE SPOORWEGEN/.test(s), "kaartje 1: slogan, label en naam in de balk");
    ok(!/<rect[^>]*fill="#fff"[^>]*\/><g transform="translate\([\d.]+ 5/.test(s) && /M10 2h12L14 28H2z/.test(s), "logo staat er, zonder wit vlak eronder");
    ok(!/NMBS|SNCB|viseras/.test(s), "kaartje: niets van de NMBS");
    await p.click('#skd [data-ni="2"]'); await p.waitForTimeout(200); s = plain(await p.evaluate(() => HSSticker._svg(false).s));
    ok(/Een code die danst,/.test(s) && /schermafdruk telt niet/.test(s), "kaartje 3: code die danst");
    await p.click('#skd [data-nlg="fr"]'); await p.waitForTimeout(200); s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/Le code qui danse,/.test(plain(s)) && /Billet valable/.test(plain(s)) && /CHEMIN DE FER HOGGYNESIÉNS/.test(s) && !/Een code die danst|Geldig kaartje/.test(plain(s)), "kaartje 3 in het Frans, alleen Frans");
    let [dl] = await Promise.all([p.waitForEvent("download"), p.click('#skd [data-sk="png"]')]); let buf = fs.readFileSync(await dl.path());
    ok(dl.suggestedFilename() === "hs-sticker-kaartje-3-fr-14x7cm.png" && buf.readUInt32BE(16) === 1654 && buf.readUInt32BE(20) === 827, "kaartje: PNG 14 × 7 cm op 300 dpi (" + dl.suggestedFilename() + ")");
    await p.click('#skd [data-kind="sr"]'); await p.waitForTimeout(300);
    ok((await p.locator("#skd [data-ni]").count()) === 6, "samen reizen: 6 stickers om uit te kiezen");
    await p.click('#skd [data-ni="5"]'); await p.click('#skd [data-nlg="nl"]'); await p.click('#skd [data-nfmt="b"]'); await p.waitForTimeout(200);
    s = await p.evaluate(() => HSSticker._svg(false).s);
    ok(/width="10cm" height="5cm"/.test(s) && /Een groet kost niks/.test(plain(s)) && /Samen reizen/.test(plain(s)), "samen reizen 6: groet, 10 × 5 cm");
    const fitR = await p.evaluate(() => { const out = []; ["kt", "sr"].forEach((k) => { document.querySelector('#skd [data-kind="' + k + '"]').click(); ["nl", "fr"].forEach((l) => { document.querySelector('#skd [data-nlg="' + l + '"]').click();
      document.querySelectorAll("#skd [data-ni]").forEach((b) => { b.click(); const v = HSSticker._svg(true), d = new DOMParser().parseFromString(v.s, "image/svg+xml").documentElement; document.body.appendChild(d); d.style.cssText = "position:fixed;left:0;top:0;width:1400px;height:" + (1400 * v.h / v.w) + "px";
        const r = d.getBoundingClientRect(); [...d.querySelectorAll("text")].forEach((t) => { if (/^\d$/.test(t.textContent)) return; const q = t.getBoundingClientRect(), rot = /rotate/.test(t.getAttribute("transform") || "");
          if (rot ? (q.top < r.top + 24 || q.bottom > r.bottom - 24) : (q.right > r.left + 1206 || q.bottom > r.bottom - 22 || q.top < r.top + 22)) out.push(k + "/" + l + ": " + t.textContent); }); d.remove(); }); }); }); return out; });
    ok(!fitR.length, "alle 20 stickers: tekst past (" + fitR.join(" | ") + ")");
    ok(!p.errs.length, "reeksen: geen fouten " + p.errs.join(" | "));
    await p.context().close(); }
  ROLE = "pers"; const q = await mk({ width: 1200, height: 800 }); await q.goto(base + "hs_diensten.html"); await q.waitForTimeout(1500);
  ok(await q.locator('[data-act="sk"]').count() === 0, "personeel ziet de tegel niet");
  await q.evaluate(() => HSSticker.open()); ok(!(await q.locator("#skd[open]").count()), "personeel kan het venster niet openen");
  await browser.close(); srv.close();
  console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
