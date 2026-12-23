const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."); const NETJ = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "net.json"), "utf8")), NET = NETJ.net || NETJ;
let ic=5,spr=41,hs=126;NET.ln.forEach(l=>{if(l.bus)return;l.nr=String(l.cat==="HS"?hs+=3:l.cat==="SPR"?spr+=3:ic+=3);["wk","we"].forEach(k=>{if(l.tt[k]){l.tt[k].nm="auto"}})});
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": p.endsWith(".html") ? "text/html" : p.endsWith(".js")?"text/javascript":p.endsWith(".css")?"text/css":"" }); fs.createReadStream(p).pipe(r); });
(async () => { await new Promise((res) => srv.listen(0, res)); const base = "http://127.0.0.1:" + srv.address().port + "/";
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/^(?!http:\/\/127\.0\.0\.1)/, (r) => { const u = r.request().url(); if (/workers\.dev/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(/hsnet/.test(u) ? { ok: true, net: NET } : /hsstatus/.test(u)?{ok:true,status:null}:{ ok: true }) }); return r.fulfill({ status: 200, body: "" }); });
  const p = await ctx.newPage(); const e=[]; p.on("pageerror", x => e.push(x.message));
  for (const m of ["ov","pq"]) { await p.goto(base + "hs_reisinformatie.html?hs=s2&n=Rutledge%20Centraal&m="+m+"&l=nl"); await p.waitForTimeout(3000); await p.screenshot({ path: "/home/claude/out8/"+m+".png" }); }
  console.log(e); await b.close(); srv.close(); })();
