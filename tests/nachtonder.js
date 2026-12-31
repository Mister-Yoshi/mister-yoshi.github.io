// Nachtonderbreking op de reizigersschermen en het formulier in HS Net (Planning). Nep-Worker met het testnet.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), SHOTS = process.env.SHOTS || "", NJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NJ.net || NJ;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  if (/hs_net\.html$/.test(p)) { r.writeHead(200, { "content-type": "text/html" }); return r.end(fs.readFileSync(p, "utf8").replace(/\nload\(\);\n\}\)\(\);/, "\nwindow.__t=function(c){return eval(c)};load();\n})();")); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
NET.nb = [{ id: "o", n: "Oud en nieuw", on: 1, rp: "", d: "2026-12-31", d2: "2027-01-01", h0: "20:00", h1: "06:00", wd: [], ln: [] }];
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/", b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), errs = [], POST = [];
  const mk = async (t, vast) => { const c = await b.newContext({ viewport: { width: 1600, height: 900 }, timezoneId: "Europe/Amsterdam" }); if (vast) await c.clock.setFixedTime(new Date(t)); else await c.clock.install({ time: new Date(t) }); await c.addInitScript(() => sessionStorage.setItem("hs_tok", "t"));
    await c.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (!/workers\.dev/.test(u)) return r.fulfill({ status: 200, body: "" }); let o = { ok: true };
      if (/hsnet/.test(u)) { if (r.request().method() === "POST") { POST.push(JSON.parse(r.request().postData())); o = { ok: true, rev: "r" + POST.length, t: 1 }; } else o = { ok: true, net: NET }; } else if (/hsstatus/.test(u)) o = { ok: true, status: { type: "operationeel", nl: "", fr: "" } };
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) }); });
    const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
  const shot = async (p, f) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "nb-" + f + ".png") }); };
  let p = await mk("2026-12-31T21:00:00+01:00", 1);
  for (const [m, l, re] of [["ov", "nl", /Nachtonderbreking[\s\S]*tot 06:00/], ["pq&t=1", "nl", /Nachtonderbreking[\s\S]*tot 06:00/], ["pq&t=1", "fr", /Interruption de nuit[\s\S]*6h00/], ["wk", "nl", /Nachtonderbreking/], ["ov", "de", /Nachtunterbrechung[\s\S]*06:00 Uhr/]]) {
    await p.goto(base + "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m=" + m + "&l=" + l); await p.waitForTimeout(1500); const t = await p.evaluate(() => [...document.querySelectorAll("#stage *")].filter((e) => e.children.length === 0 && e.offsetParent).map((e) => e.textContent).join(" ") + " " + document.body.innerText);
    ok(re.test(t) && !/Rijdt niet|Supprimé|Fällt aus/.test(t), "bord " + m + " " + l + ": nachtonderbreking, geen uitval"); await shot(p, m.slice(0, 2) + l); }
  for (const [m, f] of [["dm", () => HSDot.model().none], ["hb", () => (window.HSHal.model ? HSHal.model().none : [...document.querySelectorAll("#hb .hb-c")].map((e) => e.textContent).join(""))]]) { await p.goto(base + "hs_reisinformatie.html?hs=s2&n=R&m=" + m + "&l=nl"); await p.waitForTimeout(1500); const t = await p.evaluate(f); ok(/nachtonderbreking/i.test(t), "bord " + m + ": " + String(t).trim().slice(0, 40)); await shot(p, m); }
  p = await mk("2026-12-31T19:00:00+01:00", 1); await p.goto(base + "hs_reisinformatie.html?hs=s2&n=R&m=ov&l=nl"); await p.waitForTimeout(1500); ok(await p.evaluate(() => document.querySelectorAll("#rows .row").length > 0 && !document.querySelector("#rows .cx")), "19:00: gewoon treinen, geen uitval");
  /* HS Net: inplannen */
  p = await mk("2026-12-30T12:00:00+01:00"); await p.goto(base + "hs_net.html"); await p.waitForFunction(() => window.__t && window.__t("NET.ln.length"), null, { timeout: 20000 }); await p.evaluate(() => { __t("tab")("pl"); __t("renderPl")(); });
  ok(/20:00[\s\S]*Oud en nieuw[\s\S]*GEPLAND/.test(await p.innerText("#nbf")), "lijst toont oud en nieuw als gepland");
  await p.click("#nbn"); await p.click('[data-nbr="w"]'); await p.click('[data-nbw="1"]'); await p.fill("#nbh0", "00:30"); await p.fill("#nbh1", "04:45"); await p.fill("#nbnm", "Spoorwerk"); await p.locator("#nbf").scrollIntoViewIfNeeded(); await shot(p, "net"); await p.click("#nbok");
  const x = await p.evaluate(() => __t("NET").nb[1]); ok(x && x.rp === "w" && x.wd.join() === "0,2,3,4,5,6" && x.h0 === "00:30" && x.h1 === "04:45" && x.n === "Spoorwerk", "elke week inplannen, zonder maandag");
  await p.click('[data-nbe="o"]'); ok(await p.inputValue("#nba") === "2026-12-31T20:00" && await p.inputValue("#nbz") === "2027-01-01T06:00", "wijzigen zet de tijden terug"); await p.fill("#nbz", "2027-01-01T05:00"); await p.click("#nbok"); ok(await p.evaluate(() => __t("NET").nb.find((y) => y.id === "o").h1 === "05:00"), "eindtijd gewijzigd");
  await p.click('[data-nbt="o"]'); ok(/UIT/.test(await p.innerText("#nbf")), "uitzetten"); await p.evaluate(() => __t("save()") && 0); await p.waitForTimeout(500); if (!POST.length) { await p.evaluate(() => __t("save()") && 0); await p.waitForTimeout(500); }
  ok(POST.length && POST[0].net.nb.length === 2 && POST[0].net.nb.some((y) => y.on === 0), "gaat mee bij het opslaan"); await p.click('[data-nbd="o"]'); ok(await p.evaluate(() => __t("NET").nb.length === 1), "verwijderen");
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs.join(" | ") : "")); await b.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
