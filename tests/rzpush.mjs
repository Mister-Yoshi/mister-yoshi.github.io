// Worker-test: meldingen aan de reiziger als HS-Personeel iets doet (tegoed, compensatie, UvB, melding, kaartje intrekken).
// De pushdienst is nagebootst: de test vangt de verzoeken op en ontsleutelt ze zoals een telefoon dat doet (RFC 8291).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/rzpush.mjs
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const { HsTegoed } = await import(process.env.WORKER || "/tmp/worker.mjs");
const store = () => { const D = new Map(); return { get: async (k) => { if (Array.isArray(k)) { const r = new Map(); k.forEach((x) => D.has(x) && r.set(x, structuredClone(D.get(x)))); return r; } return D.has(k) ? structuredClone(D.get(k)) : undefined; }, put: async (k, v) => { if (typeof k === "object") { for (const x in k) D.set(x, structuredClone(k[x])); } else D.set(k, structuredClone(v)); } }; };
const DOS = {}, TEGOED = { idFromName: (n) => n, get: (id) => { if (!DOS[id]) { const o = new HsTegoed({ storage: store() }, {}); let q = Promise.resolve(); DOS[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return DOS[id]; } };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim", TEGOED }, ctx = { waitUntil() {} };
const call = async (qs, body) => (await W.fetch(new Request("https://x/?" + qs, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }), env, ctx)).json();
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const b64 = (u) => Buffer.from(u).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ub = (s) => new Uint8Array(Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64"));
const mac = async (sec, nr, st) => { const k = await crypto.subtle.importKey("raw", ub(sec), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("HSAB1." + nr + "." + st))).slice(0, 12)); };

// nagebootste telefoon met pushsleutels
const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const uaPub = new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
const EP = "https://fcm.googleapis.com/fcm/send/test-telefoon";
const sub = { endpoint: EP, keys: { p256dh: b64(uaPub), auth: b64(auth) } };
const hkdf = async (salt, ikm, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), len * 8));
async function ontsleutel(body) {
  const b = new Uint8Array(body), salt = b.slice(0, 16), as = b.slice(21, 86), ct = b.slice(86), te = new TextEncoder();
  const asK = await crypto.subtle.importKey("raw", as, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asK }, ua.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, new Uint8Array([...te.encode("WebPush: info\0"), ...uaPub, ...as]), 32);
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
  return JSON.parse(new TextDecoder().decode(pt.slice(0, pt.lastIndexOf(2))));
}
let SENT = [], STATUS = 201;
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { if (String(u).startsWith("https://fcm.googleapis.com/")) { SENT.push({ u: String(u), h: o.headers, msg: await ontsleutel(o.body) }); return new Response("", { status: STATUS }); } return realFetch(u, o); };

const token = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "geheim" }), env, ctx)).json()).token;
let r;
const rkmac = async (sec, msg) => { const k = await crypto.subtle.importKey("raw", ub(sec), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg))).slice(0, 12)); };
const last = () => SENT[SENT.length - 1] && SENT[SENT.length - 1].msg;

// 1. tegoed: aanmelden via de ondertekende rekening, opwaarderen geeft een melding
const acc = await call("rk=1", { op: "new", nm: "Noor" });
const sg = async (op, id, extra) => { const ts = Date.now(); return call("rk=1", Object.assign({ op, nr: acc.nr, id, ts, sig: await rkmac(acc.sec, "HSRK1." + acc.nr + "." + op + "." + id + "." + ts) }, extra || {})); };
ok((await call("rk=1", { op: "push", nr: acc.nr, id: "", ts: Date.now(), sig: "AAAAAAAAAAAAAAAA", sub })).error === "sig", "tegoed: aanmelden zonder handtekening geweigerd");
ok((await sg("push", "", { sub, lang: "nl" })).ok, "tegoed: pushmeldingen aangemeld");
ok(!JSON.stringify(await sg("get", "")).includes("endpoint"), "tegoed: pushadres komt nooit terug naar buiten");
SENT = []; await call("rk=1", { token, op: "add", nr: acc.nr, amt: 2000, why: "Contant", id: "o1" });
ok(SENT.length === 1 && last().title === "HS · Tegoed opgewaardeerd" && /€ 20,00/.test(last().body) && last().url.includes("tab=tk"), "opwaarderen → melding ‘Tegoed opgewaardeerd: € 20,00’");
SENT = []; await call("rk=1", { token, op: "add", nr: acc.nr, amt: 2000, why: "Contant", id: "o1" });
ok(SENT.length === 0, "dezelfde opwaardering nog eens (dubbel tikken): geen tweede melding");

// 2. compensatie toegekend en afgewezen (aanvragen rechtstreeks in de lijst, kaartjes kopen test tegoed.mjs al)
M.set("rkcomp", JSON.stringify([{ cid: "CP-aaa", nr: acc.nr, tid: "HS-2026-000001", f: "Assen", t: "Groningen", d: "2026-12-17", amt: 1400, st: "open" }, { cid: "CP-bbb", nr: acc.nr, tid: "HS-2026-000002", f: "Assen", t: "Groningen", d: "2026-12-17", amt: 1400, st: "open" }]));
SENT = []; await call("rk=1", { token, op: "compok", cid: "CP-aaa", amt: 700 });
ok(SENT.length === 1 && last().title === "HS · Compensatie toegekend" && /€ 7,00/.test(last().body), "compensatie toegekend → melding met het bedrag");
SENT = []; await call("rk=1", { token, op: "compno", cid: "CP-bbb", why: "Minder dan 30 minuten vertraging" });
ok(SENT.length === 1 && last().title === "HS · Compensatie afgewezen" && /30 minuten/.test(last().body), "compensatie afgewezen → melding met de reden");

// 3. taal: Frans en Duits
await sg("push", "", { sub, lang: "de" }); SENT = []; await call("rk=1", { token, op: "add", nr: acc.nr, amt: 500, why: "x", id: "o2" });
ok(last() && last().title === "HE · Guthaben aufgeladen", "Duitse melding als de taal op Deutsch staat");
await sg("push", "", { sub, lang: "fr" }); SENT = []; await call("rk=1", { token, op: "add", nr: acc.nr, amt: 500, why: "x", id: "o3" });
ok(last() && last().title === "CFH · Crédit rechargé", "Franse melding als de taal op Français staat");
await sg("push", "", { sub, lang: "nl" });

// 4. UvB, melding en Mijn HS-kaartje: aanmelden met het eigen geheim
M.set("hsuvb:HS-UVB-0001", JSON.stringify({ nr: "HS-UVB-0001", t: Date.now(), sec: "uvgeheim-123456", st: "open", naam: "Noor", msg: [] }));
M.set("hsmld:HS-MLD-0001", JSON.stringify({ nr: "HS-MLD-0001", t: Date.now(), sec: "mldgeheim-123456", st: "open", cat: "x", waar: "tr", x: "test", msg: [] }));
M.set("tks:HS-2026-123456", JSON.stringify({ sec: "tkgeheim-123456", cl: Date.now() }));
r = await call("hsdevp=1", { sub, lang: "nl", items: [{ k: "uv", nr: "HS-UVB-0001", sec: "fout" }, { k: "uv", nr: "HS-UVB-0001", sec: "uvgeheim-123456" }, { k: "mld", nr: "HS-MLD-0001", sec: "mldgeheim-123456" }, { k: "tk", id: "HS-2026-123456", sec: "tkgeheim-123456" }] });
ok(r.ok && r.items.map((x) => x.ok).join() === "false,true,true,true", "UvB, melding en kaartje aangemeld; fout geheim geweigerd");
SENT = []; await call("hsuvb=1", { token, op: "msg", nr: "HS-UVB-0001", x: "We hebben je betaling ontvangen, dank je." });
ok(SENT.length === 1 && last().title === "HS · Bericht van HS-Personeel" && /HS-UVB-0001: We hebben/.test(last().body) && last().url.includes("tab=uv"), "UvB: bericht van HS-Personeel → melding");
SENT = []; await call("hsuvb=1", { token, op: "st", nr: "HS-UVB-0001", st: "betaald" });
ok(SENT.length === 1 && /betaald/.test(last().body), "UvB: status naar betaald → melding");
SENT = []; await call("hsmld=1", { token, op: "pak", nr: "HS-MLD-0001", pid: "AB12" });
ok(SENT.length === 1 && last().title === "HS · Je melding is opgepakt" && last().url === "hs_melden.html", "melding opgepakt → melding");
SENT = []; await call("hsmld=1", { token, op: "msg", nr: "HS-MLD-0001", pid: "AB12", x: "De conducteur komt eraan." });
ok(SENT.length === 1 && /conducteur/.test(last().body), "melding: bericht van HS-Personeel → melding");
SENT = []; await call("hsmld=1", { token, op: "st", nr: "HS-MLD-0001", pid: "AB12", st: "opgelost" });
ok(SENT.length === 1 && last().title === "HS · Je melding is afgehandeld", "melding afgehandeld → melding");
ok(!JSON.stringify(await call("hsmlds=1", { list: [{ nr: "HS-MLD-0001", sec: "mldgeheim-123456" }] })).includes("endpoint"), "melding: pushadres komt nooit terug naar buiten");
SENT = []; await call("tkrev=1", { token, id: "HS-2026-123456" });
ok(SENT.length === 1 && last().title === "HS · Kaartje ingetrokken", "kaartje ingetrokken door HS-Personeel → melding");
SENT = []; await call("tkrev=1", { token, id: "HS-2026-123456", on: false });
ok(SENT.length === 1 && last().title === "HS · Kaartje weer geldig", "kaartje teruggezet → melding");

// 5. afmelden en verlopen adres
await call("hsdevp=1", { sub, uit: true, items: [{ k: "mld", nr: "HS-MLD-0001", sec: "mldgeheim-123456" }] });
SENT = []; await call("hsmld=1", { token, op: "msg", nr: "HS-MLD-0001", pid: "AB12", x: "nog iets" });
ok(SENT.length === 0, "afgemeld: geen melding meer");
STATUS = 410; SENT = []; await call("rk=1", { token, op: "add", nr: acc.nr, amt: 100, why: "x", id: "o4" }); STATUS = 201;
ok(!JSON.parse(M.get("rk:" + acc.nr)).push, "verlopen pushadres (410) wordt opgeruimd");

console.log("\n" + (n - fails) + " van " + n + " reizigersmeldingtests geslaagd");
process.exit(fails ? 1 : 0);
