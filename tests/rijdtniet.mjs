// Worker-test: rijdt de rit? De minuutklok kijkt echte ritten na (NS voor de trein, Transitous voor bus/tram/metro), stelt de collega een vraag
// (push + Discord), zet die na 10 minuten door naar de bijsturing en verwerkt de keuze. NS, Transitous, push en Discord zijn nagebootst.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/rijdtniet.mjs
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
const min = 6e4, real = Date.now; let T = Date.parse(new Date(real()).toISOString().slice(0, 10) + "T11:00:00Z"); const T0 = T; Date.now = () => T;
const iso = (t) => new Date(t).toISOString(), hm = (t) => new Date(t).toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" });
let SENT = [], DMS = [], X = {}, DL = {}, OFF = false, VRAAG = 0;
const ST = { ZL: "Zwolle", ASN: "Assen", GN: "Groningen", MP: "Meppel" };
// treinen: nr → [van, naar, vertrek, aankomst]
const TR = { 527: ["ZL", "ASN", T0 + 60 * min, T0 + 105 * min], 531: ["ZL", "ASN", T0 + 90 * min, T0 + 135 * min], 9031: ["ZL", "MP", T0 + 62 * min, T0 + 78 * min], 9033: ["MP", "ASN", T0 + 85 * min, T0 + 120 * min], 540: ["ASN", "GN", T0 + 112 * min, T0 + 130 * min], 542: ["ASN", "GN", T0 + 142 * min, T0 + 160 * min] };
const leg = (nr) => { const [a, b, p, q] = TR[nr]; return { travelType: "PUBLIC_TRANSIT", cancelled: !!X[nr], origin: { name: ST[a], stationCode: a, plannedDateTime: iso(p), plannedTrack: "5" }, destination: { name: ST[b], stationCode: b, plannedDateTime: iso(q), plannedTrack: "2" }, product: { categoryCode: "IC", number: String(nr), operatorName: "NS" } }; };
const BUS = [["r1", T0 + 180 * min], ["r2", T0 + 195 * min], ["r3", T0 + 210 * min]];
const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
globalThis.fetch = async (u, o) => { u = String(u); const q = new URL(u).searchParams;
  if (u.startsWith("https://fcm.googleapis.com/")) { SENT.push({ ep: u, msg: await ontsleutel(u, o.body) }); return new Response("", { status: 201 }); }
  if (u.startsWith("https://discord.com/")) { if (/users\/@me\/channels/.test(u)) return J({ id: "dm1" }); if (/messages/.test(u)) DMS.push(JSON.parse(o.body)); return J({ id: "m1" }); }
  VRAAG++; if (OFF) return new Response("", { status: 503 });
  if (/\/v2\/journey/.test(u)) { const nr = q.get("train"), t = TR[nr]; if (!t) return J({ payload: { stops: [] } }); const [a, b, p, r] = t, d = (DL[nr] || 0) * min;
    return J({ payload: { stops: [{ stop: { name: ST[a] }, status: "ORIGIN", departures: [{ plannedTime: iso(p), actualTime: iso(p + d), plannedTrack: "5", actualTrack: "5", cancelled: !!X[nr], product: { number: nr } }] }, { stop: { name: ST[b] }, status: "DESTINATION", arrivals: [{ plannedTime: iso(r), cancelled: !!X[nr] }] }] } }); }
  if (/\/v3\/trips/.test(u)) { const a = q.get("fromStation"), b = q.get("toStation"), t = Date.parse(q.get("dateTime")), N = Object.keys(TR), O = [];
    N.forEach((n) => { if (TR[n][0] === a && TR[n][2] >= t) { if (TR[n][1] === b) O.push([n]); N.forEach((m) => { if (TR[n][1] === TR[m][0] && TR[m][1] === b && TR[m][2] >= TR[n][3]) O.push([n, m]); }); } });
    return J({ trips: O.map((L) => ({ status: L.some((n) => X[n]) ? "CANCELLED" : "NORMAL", legs: L.map(leg) })) }); }
  if (/geocode/.test(u)) return J([{ id: "nl:gn", name: "Groningen, Hoofdstation" }]);
  if (/stoptimes/.test(u)) { const t = Date.parse(q.get("time")); return J({ stopTimes: BUS.filter((b) => b[1] >= t).map((b) => ({ place: { name: "Groningen, Hoofdstation", scheduledDeparture: iso(b[1]), departure: iso(b[1] + (DL[b[0]] || 0) * min), stopId: "nl:gn" }, mode: "BUS", realTime: true, cancelled: !!X[b[0]], routeShortName: "300", headsign: "Emmen", agencyName: "Qbuzz", tripId: b[0] })) }); }
  if (/v5\/trip\?/.test(u)) { const b = BUS.find((x) => x[0] === q.get("tripId")); return J({ legs: [{ mode: "BUS", from: { name: "Groningen, Hoofdstation", stopId: "nl:gn", scheduledDeparture: iso(b[1]) }, to: { name: "Emmen, Station", stopId: "nl:em", scheduledArrival: iso(b[1] + 60 * min) }, intermediateStops: [] }] }); }
  if (/v5\/plan/.test(u)) return J({ itineraries: [] });
  return J({}); };
const KP = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
Object.assign(env, { NS_KEY: "test", DISCORD_BOT_TOKEN: "t", DISCORD_OWNER_ID: "42", DISCORD_APP_ID: "123456789012345678", DISCORD_PUBLIC_KEY: Buffer.from(await crypto.subtle.exportKey("raw", KP.publicKey)).toString("hex") });
const knop = async (id, user) => { const body = JSON.stringify({ type: 3, token: "x", user: { id: user || "42" }, data: { custom_id: id }, message: { embeds: [{ title: "Rit rijdt niet", description: "x" }] } }), ts = "1", sig = Buffer.from(await crypto.subtle.sign("Ed25519", KP.privateKey, new TextEncoder().encode(ts + body))).toString("hex");
  const r = await W.fetch(new Request("https://x/discord", { method: "POST", headers: { "X-Signature-Ed25519": sig, "X-Signature-Timestamp": ts }, body }), env, ctx); const j = await r.json(); await flush(); return j; };
const tick = async (t) => { if (t) T = t; await W.scheduled({ cron: "* * * * *", scheduledTime: T }, env, ctx); await flush(); };

for (const [p, n2, fn] of [["HS-102", "Jules Martin", "co"], ["HS-103", "Sara Vos", "co"], ["HS-104", "Vera Lin", "vl"]]) await kern({ op: "mset", k: "hspers", key: p, val: { nm: n2, fn, tr: 1 } });
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const ses = async (p) => (await kern({ op: "sesNew", via: "pin", pid: p, role: "pers" })).token, P102 = await ses("HS-102"), P103 = await ses("HS-103"), P104 = await ses("HS-104");
const s1 = await phone("jules"); await call(P102, { op: "psub", sub: s1, lang: "nl" });
const d = new Date(T + 36e5).toISOString().slice(0, 10);
const nsR = (nr, x) => { const [a, b, p, q] = TR[nr]; return { k: "ns", nr: String(nr), c: "IC", op: "NS", a: "NS:" + a, an: ST[a], anf: ST[a], b: "NS:" + b, bn: ST[b], bnf: ST[b], t0: p, t1: q, sp: "5", ...x }; };
const bus = { k: "ns", pg: 1, bt: "bus", nr: "300", c: "Bus", op: "Qbuzz", dir: "Emmen", an: "Groningen, Hoofdstation", anf: "Groningen, Hoofdstation", bn: "Emmen, Station", bnf: "Emmen, Station", t0: T0 + 180 * min, t1: T0 + 240 * min, sp: "" };
const hsrit = { k: "rit", nr: "3006", a: "diest", an: "Diest", anf: "Diest", b: "turnhout", bn: "Turnhout", bnf: "Turnhout", t0: T0 + 250 * min, t1: T0 + 290 * min, sp: "2" };
const vr = async () => Object.values((await kern({ op: "get", k: "rsvr" })).v || {}), plan = async (pid, items) => { const c = ((await kern({ op: "get", k: "hsrooster" })).v || {})[d + "|" + pid]; return call(ADM, { op: "save", d, pid, rev: c ? c.rev : 0, items }); };

// 1. alles rijdt
await plan("HS-102", [nsR(527), nsR(540), bus, hsrit]); DL[527] = 3; SENT = []; DMS = [];
await tick();
let m = await call(P102, { op: "mine" }), LV = Object.entries(m.live || {});
ok(LV.some(([k, s]) => /527/.test(k) && s.k === "dl" && s.d === 3) && LV.some(([k, s]) => /^bus\|300/.test(k) && s.k === "ok"), "stand: trein +3 bij NS, bus op tijd bij Transitous");
ok(!LV.some(([k]) => /3006/.test(k)), "HS-ritten worden niet nagekeken");
ok(!(await vr()).length && !SENT.length && !DMS.length, "alles rijdt: geen vraag en geen ping");
const V0 = VRAAG; await tick(T + min); ok(VRAAG === V0, "een minuut later niet opnieuw vragen (spaart NS en Transitous)");

// 2. geen gegevens is geen uitval
OFF = true; await tick(T + 12 * min); OFF = false;
m = await call(P102, { op: "mine" }); ok(Object.values(m.live).some((s) => s.k === "nd") && !(await vr()).length, "bron stil: ‘nog niet bekend’, geen vraag");

// 3. trein geschrapt → vraag bij de collega
X[527] = 1; await tick(T + 12 * min); m = await call(P102, { op: "mine" }); let q = m.vr[0];
ok(q && q.st === "open" && q.i.nr === "527" && !q.esc, "trein geschrapt: vraag bij de collega");
ok(SENT.length === 1 && /rijdt niet/.test(SENT[0].msg.title) && SENT[0].msg.url === "hs_in_dienst.html#keuze", "één push op de telefoon, tik opent de keuze (" + (SENT[0] && SENT[0].msg.title) + ")");
ok(DMS.length === 1 && /Rit rijdt niet: Jules/.test(DMS[0].embeds[0].title) && DMS[0].components[0].components.length === q.opties.length + 1 && /Bron: NS/.test(DMS[0].embeds[0].footer.text), "Discord-bericht met knoppen en bron NS");
const O = (s) => q.opties.findIndex((o) => o.s === s), G = (s) => q.opties[O(s)];
ok(G("later") && G("later").it[0].nr === "531" && G("later").it[1].nr === "542" && G("later").d === 0 && G("later").ok, "volgende trein: 531, en de gemiste 540 schuift door naar 542");
ok(G("route") && G("route").it[0].nr === "9031" && G("route").it[1].nr === "9033", "andere route: via Meppel (9031 en 9033)");
ok(G("reserve") && G("reserve").it[0].k === "res" && G("reserve").it[0].an === "Zwolle", "reserve in Zwolle");
ok(G("weg") && !G("weg").ok, "laten vervallen: gemeld dat het niet aansluit");
ok(G("later").it.some((i) => i.nr === "3006"), "de HS-rit erna blijft staan");
await tick(T + min); ok(SENT.length === 1 && DMS.length === 1, "geen tweede ping voor dezelfde rit");

// 4. rechten
let r = await call(P103, { op: "rvkies", id: q.id, n: 0 }); ok(!r.ok && r.error === "rol", "een andere collega mag niet kiezen");
r = await call(P103, { op: "rvkies", id: q.id, n: 0, bij: 1 }); ok(!r.ok && r.error === "rol", "en ook niet als bijsturing");
r = await call(ADM, { op: "rvkies", id: q.id, n: 0 }); ok(!r.ok && r.error === "rol", "hoofdcode kiest niet namens de collega");

// 5. collega kiest
DMS = []; r = await call(P102, { op: "rvkies", id: q.id, n: O("later"), qn: q.n }); ok(r.ok && r.dienst.items[0].nr === "531" && !r.dienst.pend, "collega kiest: dienst meteen aangepast, geen extra akkoord");
ok(DMS.length === 1 && /Jules Martin koos/.test(DMS[0].embeds[0].title), "de bijsturing ziet de keuze in Discord");
r = await call(P102, { op: "rvkies", id: q.id, n: 0 }); ok(!r.ok && r.error === "al", "twee keer kiezen kan niet");
let l = await call(P104, { op: "list", d }); ok(l.vr.length === 1 && l.vr[0].st === "gekozen", "verkeersleiding ziet de keuze in de Planning");
r = await call(P104, { op: "rvgezien", id: q.id }); l = await call(P104, { op: "list", d }); ok(r.ok && !l.vr.length, "‘Prima’: uit de postbak");

// 6. rijdt toch weer
X[531] = 1; SENT = []; DMS = []; await tick(T + 12 * min); q = (await call(P102, { op: "mine" })).vr.find((x) => x.st === "open"); ok(q && q.i.nr === "531", "ook de nieuwe trein geschrapt: nieuwe vraag");
X[531] = 0; SENT = []; DMS = []; await tick(T + 3 * min); ok(SENT.length === 1 && /rijdt toch/.test(SENT[0].msg.title) && /rijdt toch/.test(DMS[0].embeds[0].title) && !(await call(P102, { op: "mine" })).vr.some((x) => x.st === "open"), "rijdt toch weer: vraag ingetrokken met een kort bericht");

// 7. bus geschrapt, geen keuze → bijsturing, keuze via Discord
T = T0 + 138 * min; X.r1 = 1; SENT = []; DMS = []; await tick(T); q = (await call(P102, { op: "mine" })).vr.find((x) => x.st === "open");
ok(q && q.i.bt === "bus" && G("later") && G("later").it[0].t0 === BUS[1][1] && /Transitous/.test(DMS[0].embeds[0].footer.text), "bus geschrapt (Transitous): volgende bus van lijn 300 om " + hm(BUS[1][1]));
for (let i = 0; i < 9; i++) await tick(T + min); ok(!(await vr()).find((x) => x.id === q.id).esc, "binnen 10 minuten: nog alleen bij de collega");
DMS = []; await tick(T + 2 * min); q = (await vr()).find((x) => x.id === q.id); ok(q.esc && /Nog geen keuze/.test(DMS[0].embeds[0].title), "na 10 minuten: door naar de bijsturing");
const K = DMS[0].components[0].components[0].custom_id; let k = await knop(K, "7"); ok(k.type === 4 && /eigenaar/.test(k.data.content), "Discord-knop: alleen de eigenaar");
SENT = []; k = await knop(K); ok(k.type === 7 && /Gekozen: Volgende nemen/.test(k.data.embeds[0].description) && !k.data.components.length, "Discord-knop kiest en het bericht past zich aan");
m = await call(P102, { op: "mine" }); const v = m.list.find((x) => x.d === d); ok(v.pend && v.pend.st === "open" && v.pend.items.some((i) => i.t0 === BUS[1][1]) && SENT.some((x) => /gewijzigd/.test(x.msg.title)), "keuze van de bijsturing: de collega bevestigt zoals altijd");
k = await knop(K); ok(k.type === 4 && /al afgehandeld/.test(k.data.content), "nog eens op de knop: al afgehandeld");

// 8. zonder meldingen meteen naar de bijsturing; twee collega's in dezelfde bus krijgen elk een vraag
DMS = []; await plan("HS-103", [{ ...bus }]); await tick(T + min); const q3 = (await vr()).find((x) => x.pid === "HS-103"); ok(q3 && q3.esc && q3.i.bt === "bus", "collega zonder meldingen: meteen ook bij de bijsturing");
r = await call(ADM, { op: "rvkies", id: q3.id, n: q3.opties.findIndex((o) => o.s === "reserve"), bij: 1 }); ok(r.ok && r.dienst.pend && r.dienst.pend.items[0].k === "res", "bijsturing kiest reserve in de Planning");
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
