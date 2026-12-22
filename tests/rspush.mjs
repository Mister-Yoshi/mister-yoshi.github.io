// Worker-test: pushmeldingen over je dienst (planning). Aanmelden per personeelsnummer, een melding bij elke wijziging
// (gepland, aangepast, bijgestuurd, verwijderd, antwoord op aanvraag), en de minuutklok: herinnering als een bijsturing
// niet bevestigd is en een melding als de terugval verloopt, elk maar één keer. De pushdienst is nagebootst; de test
// ontsleutelt de berichten zoals een telefoon dat doet (RFC 8291).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/rspush.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k), list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }) };
const ctx = { P: [], waitUntil(p) { this.P.push(p); } }, flush = async () => { while (ctx.P.length) await Promise.all(ctx.P.splice(0)); };
const kern = async (b) => (await env.KERN.get("kern").fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, body) => { const r = await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body)) }), env, ctx); const j = await r.json(); await flush(); return j; };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

// nagebootste telefoons met pushsleutels
const b64 = (u) => Buffer.from(u).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const hkdf = async (salt, ikm, info, len) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), len * 8));
const PH = {};
async function phone(name) {
  const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), pub = new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const ep = "https://fcm.googleapis.com/fcm/send/" + name; PH[ep] = { ua, pub, auth };
  return { endpoint: ep, keys: { p256dh: b64(pub), auth: b64(auth) } };
}
async function ontsleutel(ep, body) {
  const { ua, pub, auth } = PH[ep], b = new Uint8Array(body), salt = b.slice(0, 16), as = b.slice(21, 86), ct = b.slice(86), te = new TextEncoder();
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", as, { name: "ECDH", namedCurve: "P-256" }, false, []) }, ua.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, new Uint8Array([...te.encode("WebPush: info\0"), ...pub, ...as]), 32);
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]), ct));
  return JSON.parse(new TextDecoder().decode(pt.slice(0, pt.lastIndexOf(2))));
}
let SENT = [], STATUS = 201;
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://fcm.googleapis.com/")) { SENT.push({ ep: u, msg: await ontsleutel(u, o.body) }); return new Response("", { status: STATUS }); } if (u.startsWith("https://discord.com/")) return new Response("{}", { status: 200 }); return realFetch(u, o); };
const last = (ep) => { const L = SENT.filter((x) => !ep || x.ep === ep); return L.length ? L[L.length - 1].msg : null; };

await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Sara Vos", fn: "co", tr: 1 } });
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token, P103 = (await kern({ op: "sesNew", via: "pin", pid: "HS-103", role: "pers" })).token;
const today = new Date(Date.now() + 36e5).toISOString().slice(0, 10), tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
const now = Date.now(), min = 6e4, hm = (t) => new Date(t).toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" });
const rit = (nr, a, b, t0, t1) => ({ k: "rit", nr, a: a.toLowerCase(), an: a, anf: a + " (fr)", b: b.toLowerCase(), bn: b, bnf: b + " (fr)", t0, t1, sp: "2" });
const D0 = [rit("3006", "Diest", "Turnhout", now - 60 * min, now - 10 * min), rit("3008", "Turnhout", "Diest", now + 40 * min, now + 90 * min)];

// 1. aanmelden
const s1 = await phone("jules-telefoon"), s3 = await phone("sara-telefoon");
let r = await call(P102, { op: "psub", sub: s1, lang: "nl", test: true });
ok(r.ok && r.on && last(s1.endpoint) && /Meldingen over je dienst staan aan/.test(last(s1.endpoint).title), "aanmelden: testmelding komt aan");
r = await call(P102, { op: "pstat", endpoint: s1.endpoint });
ok(r.on === true, "status: meldingen staan aan voor dit toestel");
await call(P103, { op: "psub", sub: s3, lang: "fr" });
ok(((await kern({ op: "get", k: "rspush" })).v["HS-103"] || []).length === 1, "Sara heeft een eigen abonnement");

// 2. gepland
SENT = [];
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: 0, items: D0 });
let m = last(s1.endpoint);
ok(m && m.title === "HS · Nieuwe dienst" && m.body === "Vandaag: " + hm(D0[0].t0) + "–" + hm(D0[1].t1) + ", begint in Diest", "gepland: Nieuwe dienst, vandaag, tijden en beginstation");
ok(m.tag === "hs-dienst-" + today && m.url === "hs_in_dienst.html#dienst", "één melding per dienst (tag) en tik opent HS In dienst bij #dienst");
ok(!SENT.some((x) => x.ep === s3.endpoint), "Sara krijgt geen melding over de dienst van Jules");

// 3. bijgestuurd
SENT = [];
const D1 = [D0[0], rit("3011", "Turnhout", "Herentals", now + 40 * min, now + 95 * min)];
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: 1, items: D1 });
m = last(s1.endpoint);
ok(m && m.title === "HS · Je dienst is gewijzigd" && m.body === "Om " + hm(D1[1].t0) + " rij je 3011 naar Herentals. Tik om akkoord te geven.", "bijgestuurd: wat er verandert en tik om akkoord te geven");

// 4. minuutklok: herinnering na 10 minuten, maar één keer
SENT = [];
const tick = async (t) => { const real = Date.now; Date.now = () => t; try { await W.scheduled({ cron: "* * * * *", scheduledTime: t }, env, ctx); await flush(); } finally { Date.now = real; } };
await tick(now + 2 * min);
ok(!SENT.length, "na 2 minuten nog geen herinnering");
await tick(now + 11 * min);
m = last(s1.endpoint);
ok(m && m.title === "HS · Bijsturing nog niet bevestigd" && /3011/.test(m.body), "na 10 minuten: herinnering");
SENT = []; await tick(now + 12 * min);
ok(!SENT.length, "de herinnering komt maar één keer");
const r0 = (await call(P102, { op: "mine" })).list[0].rev;
ok(r0 === 2, "de minuutklok verandert de dienst zelf niet (geen botsing in een open editor)");

// 5. akkoord, dan aanvraag → terugval
await call(P102, { op: "ack", ok: true });
SENT = [];
r = await call(P102, { op: "req", why: "rit" });
ok(!SENT.length, "een eigen aanvraag geeft jezelf geen melding");
const fb = r.dienst.req.fb;
await tick(fb - min);
ok(!SENT.length, "vóór de terugval niets");
await tick(fb + 1000);
m = last(s1.endpoint);
ok(m && m.title === "HS · Geen reactie van de bijsturing" && m.body === "Volg je oorspronkelijke dienst: 3011 om " + hm(D1[1].t0) + ".", "terugval verlopen: volg je oorspronkelijke dienst, met de volgende rit");
SENT = []; await tick(fb + 2 * min);
ok(!SENT.length, "de terugval-melding komt maar één keer");

// 6. antwoord "geen wijziging"
SENT = [];
let v = (await call(ADM, { op: "list", d: today })).list[0];
await call(P102, { op: "req", why: "mat" }); v = (await call(ADM, { op: "list", d: today })).list[0];
SENT = [];
r = await call(ADM, { op: "keep", d: today, pid: "HS-102", rev: v.rev });
m = last(s1.endpoint);
ok(r.ok && m && m.title === "HS · Antwoord van de bijsturing" && /Geen wijziging/.test(m.body), "antwoord op aanvraag: geen wijziging");

// 7. morgen: gepland, aangepast, verwijderd — in het Frans voor Sara
SENT = [];
const T1 = Date.parse(tomorrow + "T06:30:00+01:00");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-103", rev: 0, items: [rit("5004", "Adlersbrunn", "Gendtricht", T1, T1 + 60 * min)] });
m = last(s3.endpoint);
ok(m && m.title === "CFH · Nouveau service" && m.body === "Demain : 06:30–07:30, début à Adlersbrunn (fr)", "Frans: Nouveau service, demain, Franse stationsnaam");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-103", rev: 1, items: [rit("5004", "Adlersbrunn", "Gendtricht", T1 + 30 * min, T1 + 90 * min)] });
m = last(s3.endpoint);
ok(m && m.title === "CFH · Service modifié" && /désormais 07:00–08:00/.test(m.body), "aangepast (geen akkoord nodig): Service modifié");
r = await call(ADM, { op: "del", d: tomorrow, pid: "HS-103", rev: 2 });
m = last(s3.endpoint);
ok(r.ok && m && m.title === "CFH · Service annulé" && /demain/.test(m.body), "verwijderd: Service annulé");

// 8. Duits
await call(P103, { op: "psub", sub: s3, lang: "de" });
SENT = [];
await call(ADM, { op: "save", d: tomorrow, pid: "HS-103", rev: 0, items: [rit("5004", "Adlersbrunn", "Gendtricht", T1, T1 + 60 * min)] });
m = last(s3.endpoint);
ok(m && m.title === "HE · Neuer Dienst" && /^Morgen: 06:30–07:30, Beginn in Adlersbrunn$/.test(m.body), "Duits: Neuer Dienst (taal per toestel bijgewerkt)");

// 9. verdwenen abonnement wordt opgeruimd; uitzetten werkt
STATUS = 410; await call(ADM, { op: "del", d: tomorrow, pid: "HS-103", rev: 1 }); STATUS = 201;
ok(!((await kern({ op: "get", k: "rspush" })).v["HS-103"]), "verlopen abonnement (410) wordt opgeruimd");
r = await call(P102, { op: "psub", endpoint: s1.endpoint, sub: s1, uit: true });
SENT = []; v = (await call(ADM, { op: "list", d: today })).list[0];
await call(ADM, { op: "save", d: today, pid: "HS-102", rev: v.rev, items: [D0[0], rit("3013", "Turnhout", "Herentals", now + 50 * min, now + 99 * min)] });
ok(r.ok && !r.on && !SENT.length, "meldingen uit: geen seintjes meer");

// 10. ongeldig abonnement
r = await call(P102, { op: "psub", sub: { endpoint: "https://evil.example/x", keys: s1.keys } });
ok(r.error === "endpoint", "alleen echte pushdiensten");

// 10b. bijsturen met een ander eindstation: de melding zegt het erbij
const s4 = await phone("sara-2"); await call(P103, { op: "psub", sub: s4, lang: "nl" });
const I4 = [rit("3017", "Turnhout", "Lier", now - 20 * min, now + 30 * min)];
await call(ADM, { op: "save", d: today, pid: "HS-103", rev: 0, items: I4, end: { a: "lier", an: "Lier", anf: "Lier", t: now + 40 * min } });
SENT = []; v = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103");
await call(ADM, { op: "save", d: today, pid: "HS-103", rev: v.rev, items: I4, end: { a: "diest", an: "Diest", anf: "Diest", t: now + 90 * min } });
m = last(s4.endpoint);
ok(m && m.title === "HS · Je dienst is gewijzigd" && m.body === "Je dienst eindigt nu in Diest om " + hm(now + 90 * min) + ". Tik om akkoord te geven.", "ander eindstation: 'Je dienst eindigt nu in Diest om …'");

// 10c. vrij en verlof: een melding met de dag of de periode
const dq = (k) => new Date(Date.parse(today + "T12:00:00Z") + k * 864e5).toISOString().slice(0, 10);
SENT = []; await call(ADM, { op: "save", d: dq(3), pid: "HS-103", rev: 0, vrij: "vrij", x: "fijne dag" });
m = last(s4.endpoint); ok(m && m.title === "HS · Je bent vrij" && /je bent vrij “fijne dag”/.test(m.body), "vrije dag: 'HS · Je bent vrij' met de dag en de notitie");
SENT = []; await call(ADM, { op: "vrijreeks", pid: "HS-103", d0: dq(5), d1: dq(9), vrij: "verlof" });
m = last(s4.endpoint); ok(m && m.title === "HS · Je hebt verlof" && /^Je hebt verlof van \S+ \d+ \S+ tot en met \S+ \d+ \S+\.$/.test(m.body), "verlof-reeks: 'Je hebt verlof van … tot en met …' (" + (m && m.body) + ")");

// 11. zonder cron (zoals wissel-proef) draait alleen de nachtelijke wissel, niet de minuutklok
SENT = []; await W.scheduled({}, env, ctx); await flush();
ok(!SENT.length, "scheduled() zonder minuutklok stuurt geen dienstmeldingen");

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
if (fails) process.exit(1);
