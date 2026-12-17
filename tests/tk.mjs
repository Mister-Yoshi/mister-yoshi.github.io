// Worker-test voor HS-kaartjes: alleen Aztec, eenmalige link naar Mijn HS, wisselende code (HSTK1) en intrekken.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/tk.mjs
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim" }, ctx = { waitUntil() {} };
const call = async (qs, body) => (await W.fetch(new Request("https://x/?" + qs, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }), env, ctx)).json();
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const token = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "geheim" }), env, ctx)).json()).token;
const b64 = (u) => Buffer.from(u).toString("base64url");
const mac = async (sec, msg) => { const k = await crypto.subtle.importKey("raw", Buffer.from(sec, "base64url"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return Buffer.from(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg))).slice(0, 12)).toString("base64url"); };

const d = new Date().toISOString().slice(0, 10);
const az = await call("tuic=1", { token, t: { n: "Test", f: "Assen", t: "Groningen", d, c: 2, lg: "nl" } });
ok(az.ok && az.b, "Aztec-kaartje maken (UIC 918.9)");
ok((await call("tsign=1", { token, p: "abcdefghijklmnop" })).error === "qr", "QR-kaartje ondertekenen wordt geweigerd");
const id = "HS-2026-123456", o = b64(JSON.stringify({ v: 1, k: "az", t: { id, n: "Test", f: "Assen", t: "Groningen", d, c: 2 }, b: az.b }));
ok((await call("tkl=1", { token: "fout", o })).error === "token", "link maken alleen met Diensten-toegang");
ok((await call("tkl=1", { token, o: b64(JSON.stringify({ v: 1, k: "qr", t: { id }, q: "x" })) })).error === "tk", "geen link voor een QR-kaartje");
const l = await call("tkl=1", { token, o });
ok(l.ok && /^[A-Za-z0-9_-]{24}$/.test(l.c), "eenmalige link gemaakt");
const c1 = await call("tkclaim=1", { c: l.c });
ok(c1.ok && c1.sec && c1.o === o, "eerste telefoon krijgt het kaartje en een sleutel");
ok((await call("tkclaim=1", { c: l.c })).error === "al", "tweede telefoon: al op een andere telefoon");
ok((await call("tkclaim=1", { c: "x".repeat(24) })).error === "weg", "onbekende link werkt niet");
const st = Math.floor(Date.now() / 30000), code = (s) => "HSTK1." + id + "." + s;
let r = await call("hstk=" + encodeURIComponent(code(st) + "." + (await mac(c1.sec, code(st))) + "." + az.b));
ok(r.ok && !r.rev, "verse wisselende code is geldig");
r = await call("hstk=" + encodeURIComponent(code(st - 10) + "." + (await mac(c1.sec, code(st - 10)))));
ok(!r.ok && r.error === "oud" && r.leeftijd >= 280, "code van 5 minuten oud: verlopen (screenshot)");
r = await call("hstk=" + encodeURIComponent(code(st) + ".AAAAAAAAAAAAAAAA"));
ok(!r.ok && r.error === "mac", "verkeerde mac: vervalst of andere telefoon");
r = await call("tkrev=" + id);
ok(r.ok && !r.rev[id] && r.cl[id] === 1, "kaartje staat in een Mijn HS (vaste code = kopie)");
ok((await call("tkrev=1", { token: "fout", id })).error === "token", "intrekken alleen met Diensten-toegang");
ok((await call("tkrev=1", { token, id })).rev > 0, "kaartje intrekken");
r = await call("hstk=" + encodeURIComponent(code(st) + "." + (await mac(c1.sec, code(st)))));
ok(r.ok && r.rev > 0, "wisselende code van een ingetrokken kaartje: ingetrokken");
ok((await call("tkrev=1", { token, id, on: false })).rev === 0, "weer geldig maken");
ok(!(await call("tkrev=" + id)).rev[id], "niet meer ingetrokken");

console.log("\n" + (n - fails) + " van " + n + " kaartjestests geslaagd");
process.exit(fails ? 1 : 0);
