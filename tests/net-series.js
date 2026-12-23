// HS Net: knop "Treinseries hernummeren". Nep-Worker met het testnet; controleert dat elke lijn een serie in de reeks van zijn soort krijgt
// (IC/ICD 5–39, S/ST/SPR 41–86, NT 100–125, HST 126–200), zonder overlap, willekeurig en op volgorde, en dat Toepassen de lijnen omzet.
// Lokaal: npm i playwright && npx playwright install chromium && node tests/net-series.js
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."); const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
NET.ln[3].tt.wk.f = 15; /* één lijn elk kwartier: twee series */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
let n = 0, fails = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const RG = { IC: [5, 39], ICD: [5, 39], S: [41, 86], ST: [41, 86], SPR: [41, 86], NT: [100, 125], HST: [126, 200] };
(async () => {
  await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : { ok: true }) }); return r.fulfill({ status: 200, body: "" }); });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (x) => errs.push(x.message)); await p.goto(base + "hs_net.html"); await p.waitForTimeout(2500);
  await p.click('[data-t="ln"]'); await p.waitForTimeout(300); await p.click("#lser"); await p.waitForTimeout(300);
  ok(await p.isVisible("#serd"), "venster Treinseries hernummeren opent");
  const rows = () => p.$$eval("#serd tr", (a) => a.slice(1).map((r) => { const c = r.querySelectorAll("td"); return { nw: c[3].innerText.trim(), nrs: c[4].innerText.trim() }; }));
  const check = (R, m) => { const used = [];
    ok(R.length === NET.ln.filter((l) => !l.bus && l.cat !== "HSI").length, m + ": alle treinlijnen in de tabel");
    ok(R.every((r) => { const [c, v] = r.nw.split(" "), g = RG[c], s = +v; return g && s >= g[0] && s <= g[1]; }), m + ": elke serie in de reeks van zijn soort");
    R.forEach((r) => { const q = /(\d+)–(\d+)/.exec(r.nrs); for (let s = +q[1] / 100; s <= Math.floor(+q[2] / 100); s++) used.push(s); });
    ok(new Set(used).size === used.length, m + ": geen twee lijnen in dezelfde serie");
    ok(R.some((r) => /\(2 series\)/.test(r.nrs)), m + ": lijn die elk kwartier rijdt krijgt twee series"); };
  check(await rows(), "op volgorde");
  await p.click('[data-sm="rnd"]'); const r1 = await rows(); check(r1, "willekeurig");
  await p.click('[data-sm="rnd"]'); const r2 = await rows(); ok(JSON.stringify(r1) !== JSON.stringify(r2), "willekeurig: nieuwe klik, nieuwe verdeling");
  await p.click("#sergo"); await p.waitForTimeout(400);
  ok(!(await p.isVisible("#serd")), "Toepassen sluit het venster");
  ok(/nieuwe treinserie/.test(await p.evaluate(() => document.querySelector("#s-ln .note").innerText)), "melding na toepassen");
  ok(await p.evaluate(() => [...document.querySelectorAll("#s-ln li[data-id]")].every((li) => !/\b\d{4,5}\b/.test(li.innerText.split("\n")[0]))), "lijnenlijst toont de nieuwe series (IC 5 in plaats van IC 1000)");
  ok(!errs.length, "geen fouten op de pagina" + (errs.length ? ": " + errs.join(" | ") : ""));
  await b.close(); srv.close(); console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
})();
