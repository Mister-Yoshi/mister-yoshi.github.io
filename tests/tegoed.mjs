// Worker-test voor HS-tegoed: rekening, opwaarderen, kopen (ook twee keer tegelijk), annuleren, compensatie aanvragen en toekennen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/tegoed.mjs
// De Durable Object wordt nagebootst: één verzoek tegelijk per rekening, net als bij Cloudflare.
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default, HsTegoed = mod.HsTegoed;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const DOS = {};
const mkStore = () => { const D = new Map(); return { get: async (ks) => { await 0; if (Array.isArray(ks)) { const r = new Map(); ks.forEach((k) => D.has(k) && r.set(k, structuredClone(D.get(k)))); return r; } return structuredClone(D.get(ks)); }, put: async (o) => { await 0; for (const k in o) D.set(k, structuredClone(o[k])); } }; };
const TEGOED = { idFromName: (n) => n, get: (id) => { if (!DOS[id]) { const obj = new HsTegoed({ storage: mkStore() }, {}); let q = Promise.resolve(); DOS[id] = { fetch: (u, o) => (q = q.then(() => obj.fetch(new Request(u, o)))) }; } return DOS[id]; } };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim", TEGOED }, ctx = { waitUntil() {} };
const call = async (body) => (await W.fetch(new Request("https://x/?rk=1", { method: "POST", body: JSON.stringify(body) }), env, ctx)).json();
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const token = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "geheim" }), env, ctx)).json()).token;
const mac = async (sec, msg) => { const k = await crypto.subtle.importKey("raw", Buffer.from(sec, "base64url"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return Buffer.from(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg))).slice(0, 12)).toString("base64url"); };
// klein net: A —(100 km)— B
M.set("hsnet-v1", JSON.stringify({ v: 1, st: [{ id: "a", n: "Assen", x: 0, y: 0 }, { id: "b", n: "Groningen", x: 100, y: 0 }], sp: [{ a: "a", b: "b", km: 100 }], ln: [], cfg: { ppk: 0.1, k1: 1.5, max: 33.2 } }));

let R = await call({ op: "new" });
ok(R.ok && /^HS-RK-\d{4}$/.test(R.nr) && R.sec, "rekening aanmaken");
const { nr, sec } = R;
const sg = async (op, id, extra) => { const ts = Date.now(); return call(Object.assign({ op, nr, id, ts, sig: await mac(sec, "HSRK1." + nr + "." + op + "." + id + "." + ts) }, extra || {})); };
ok((await sg("get", "")).bal === 0, "nieuw saldo is € 0");
ok((await call({ op: "get", nr, id: "", ts: Date.now(), sig: "AAAAAAAAAAAAAAAA" })).error === "sig", "zonder geldige handtekening geen toegang");
ok((await call({ token: "fout", op: "add", nr, amt: 1000, why: "x" })).error === "token", "opwaarderen alleen voor HS-Personeel");
ok((await call({ token, op: "add", nr, amt: 20000, why: "test" })).error === "amt", "meer dan € 150 in één keer kan niet");
ok((await call({ token, op: "add", nr, amt: 1000, why: "" })).error === "why", "reden verplicht");
R = await call({ token, op: "add", nr, amt: 1500, why: "Contant", id: "x1" });
ok(R.ok && R.bal === 1500, "€ 15 opwaarderen");
ok((await call({ token, op: "add", nr, amt: 1500, why: "Contant", id: "x1" })).bal === 1500, "zelfde opwaardering twee keer telt één keer");
R = await call({ op: "price", f: "Assen", t: "Groningen", c: 2 });
ok(R.ok && R.amt > 0, "prijs berekend: € " + (R.amt / 100).toFixed(2));
const amt = R.amt, d = new Date(Date.now() + 36e5).toISOString().slice(0, 10), top = Math.round(amt * 1.5) - 1500;
// twee aankopen tegelijk, saldo genoeg voor één (1,5 × de prijs)
if (top > 0) await call({ token, op: "add", nr, amt: top, why: "aanvullen" });
const B0 = 1500 + Math.max(top, 0);
const t = { n: "Test", f: "Assen", t: "Groningen", d, c: 2 };
const [b1, b2] = await Promise.all([sg("buy", "aankoop-0001", { t, amt }), sg("buy", "aankoop-0002", { t, amt })]);
const okN = [b1, b2].filter((x) => x.ok).length;
ok(okN === 1 && [b1, b2].some((x) => x.error === "saldo"), "twee aankopen tegelijk: niet meer uitgeven dan het saldo");
const buy = b1.ok ? b1 : b2, bid = b1.ok ? "aankoop-0001" : "aankoop-0002";
ok(buy.o && buy.sec && buy.bal === B0 - amt, "kaartje gekocht en saldo afgeschreven");
ok(JSON.stringify(await sg("buy", bid, { t, amt })) === JSON.stringify(buy), "zelfde aankoop nogmaals (dubbel tikken): zelfde kaartje, niet dubbel betaald");
ok((await sg("buy", "aankoop-0003", { t, amt: amt + 1 })).error === "prijs", "andere prijs dan berekend: geweigerd");
const tk = JSON.parse(Buffer.from(buy.o, "base64url").toString()), tid = tk.t.id;
ok(tk.k === "az" && tk.b && /^HS-\d{4}-\d{6}$/.test(tid), "ondertekend Aztec-kaartje");
const st = Math.floor(Date.now() / 30000), code = "HSTK1." + tid + "." + st;
ok((await (await W.fetch(new Request("https://x/?hstk=" + encodeURIComponent(code + "." + (await mac(buy.sec, code)))), env, ctx)).json()).ok, "wisselende code van het gekochte kaartje is geldig");
R = await sg("comp", "", { tid, why: "vt", txt: "45 minuten vertraging" });
ok(R.ok && R.cid, "compensatie aanvragen");
ok((await sg("comp", "", { tid, why: "vt" })).error === "al", "maar één aanvraag per kaartje");
const L = (await call({ token, op: "comps" })).list;
ok(L.length === 1 && L[0].st === "open" && L[0].nr === nr, "aanvraag staat in de wachtrij voor HS-Personeel");
ok((await call({ token, op: "compok", cid: R.cid, amt: amt * 10 })).error === "amt", "compensatie niet meer dan de prijs");
R = await call({ token, op: "compok", cid: R.cid, amt: Math.round(amt / 2) });
ok(R.ok && R.c.st === "ok" && R.bal === B0 - amt + Math.round(amt / 2), "compensatie toegekend: 50% terug op het tegoed");
ok((await call({ token, op: "compok", cid: R.c.cid, amt: 10 })).error === "al", "niet twee keer toekennen");
ok((await sg("cancel", "", { tid })).error === "comp", "na compensatie niet meer annuleren (anders dubbel geld terug)");
const B1 = B0 - amt + Math.round(amt / 2), b3 = await sg("buy", "aankoop-0004", { t, amt });
ok(b3.ok && b3.bal === B1 - amt, "tweede kaartje gekocht");
const tid2 = JSON.parse(Buffer.from(b3.o, "base64url").toString()).t.id;
R = await sg("cancel", "", { tid: tid2 });
ok(R.ok && R.bal === B1, "annuleren: prijs terug");
ok((await (await W.fetch(new Request("https://x/?tkrev=" + tid2), env, ctx)).json()).rev[tid2] > 0, "geannuleerd kaartje is ingetrokken");
ok((await sg("cancel", "", { tid: tid2 })).error === "al", "niet twee keer annuleren");
R = await sg("get", "");
ok(R.log.map((x) => x.k).join(",") === "annul,tk,comp,tk,op,op", "afschrift: opwaarderen, kaartjes, compensatie, annulering");
ok((await call({ token, op: "find", nr })).bal === R.bal, "HS-Personeel vindt de rekening en het saldo");

console.log("\n" + (n - fails) + " van " + n + " tegoedtests geslaagd");
process.exit(fails ? 1 : 0);
