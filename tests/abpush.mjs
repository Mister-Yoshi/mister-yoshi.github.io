// Worker-test: pushmeldingen voor abonnementhouders (aanmelden, intrekken, aanpassen, kaartje klaar).
// De pushdienst is nagebootst: de test vangt de verzoeken op en ontsleutelt ze zoals een telefoon dat doet (RFC 8291).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/abpush.mjs
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim" }, ctx = { waitUntil() {} };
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
let r = await call("hsab=1", { token, op: "save", naam: "Noor V.", prod: ["dal40"], kl: 2, van: "2026-01-01", tot: "2099-12-31" });
const nr = r.pass.nr, kp = await call("hsabk=1", { k: r.k }), st = () => Math.floor(Date.now() / 30000);
const P = async (x) => call("hsabp=1", { nr, s: st(), m: await mac(kp.sec, nr, st()), sub, lang: "nl", ...x });

ok((await call("hsabp=1", { nr, s: st(), m: "AAAAAAAAAAAAAAAA", sub })).error === "ontkoppeld", "aanmelden zonder geldig toestelbewijs geweigerd");
ok((await P({ sub: { endpoint: "https://evil.example/x", keys: sub.keys } })).error === "endpoint", "onbekende pushdienst geweigerd");
ok((await P()).ok, "telefoon meldt zich aan voor pushmeldingen");
ok((await call("hsabs=1", { nr, s: st(), m: await mac(kp.sec, nr, st()) })).push.includes(EP), "verversen bevestigt dat meldingen aan staan");
const lst = (await call("hsab=1", { token, op: "list" })).list;
ok(!JSON.stringify(lst).includes("fcm.googleapis"), "beheerlijst toont geen pushgegevens");

SENT = []; await call("hsab=1", { token, op: "intrek", nr, in: true });
ok(SENT.length === 1 && SENT[0].msg.title === "HS · Abonnement ingetrokken" && SENT[0].msg.body.includes(nr), "intrekken: melding 'Abonnement ingetrokken'");
ok(/^vapid t=.+, k=/.test(SENT[0].h.Authorization) && SENT[0].h["Content-Encoding"] === "aes128gcm", "melding ondertekend (VAPID) en versleuteld");
SENT = []; await call("hsab=1", { token, op: "intrek", nr, in: true });
ok(SENT.length === 0, "nogmaals intrekken zonder verandering: geen tweede melding");
SENT = []; await call("hsab=1", { token, op: "intrek", nr, in: false });
ok(SENT.length === 1 && SENT[0].msg.title === "HS · Abonnement weer geldig", "weer geldig: melding");
SENT = []; await call("hsab=1", { token, op: "save", nr, naam: "Noor V.", prod: ["dal40", "vrij"], kl: 1, van: "2026-01-01", tot: "2099-12-31" });
ok(SENT.length === 1 && SENT[0].msg.title === "HS · Abonnement aangepast", "aanpassen: melding");
SENT = []; const t = b64(Buffer.from(JSON.stringify({ v: 1, k: "az", t: { id: "HS-0009", f: "Assen", t: "Groningen" }, b: "AAAA" })));
r = await call("hsab=1", { token, op: "tk", nr, t });
ok(r.push === 1 && SENT[0].msg.title === "HS · Kaartje klaar" && SENT[0].msg.body.includes("Assen → Groningen") && SENT[0].msg.url.endsWith("#tab=tk"), "kaartje klaar: melding met traject, tik opent Kaartjes");
await P({ lang: "fr" }); SENT = []; await call("hsab=1", { token, op: "tk", nr, t });
ok(SENT.length === 1 && SENT[0].msg.title === "CFH · Billet prêt", "Franse telefoon krijgt de Franse melding (geen dubbele aanmelding)");
STATUS = 410; SENT = []; await call("hsab=1", { token, op: "tk", nr, t }); STATUS = 201;
ok(!JSON.parse(M.get("hsab:" + nr)).push.length, "verlopen aanmelding (410) wordt opgeruimd");
await P(); ok((await P({ uit: true })).n === 0, "meldingen uitzetten");
SENT = []; await call("hsab=1", { token, op: "intrek", nr, in: true });
ok(SENT.length === 0, "uitgezet: geen meldingen meer");
await P(); await call("hsab=1", { token, op: "link", nr });
ok(!JSON.parse(M.get("hsab:" + nr)).push, "nieuwe koppellink: oude telefoon krijgt geen meldingen meer");

console.log("\n" + (n - fails) + " van " + n + " pushtests geslaagd");
process.exit(fails ? 1 : 0);
