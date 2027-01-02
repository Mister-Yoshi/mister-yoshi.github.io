// Worker-test: eigen logins van HS-personeel (pincode, uitnodiging, rollen, logboek).
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/logins.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_CHANNEL_ID: "1" }, ctx = { waitUntil() {} };
const call = async (qs, body) => { const r = await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": "1.1.1.1" } }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const IP1 = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hs-ses:1.1.1.1"))).toString("hex").slice(0, 16);
// "15 minuten later": de teller van foute pincodes staat in HsKern, daar wissen
const unlockPin = (pid) => env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify({ op: "rlDel", k: "pinfail:" + pid + ":" + IP1 }) });
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const call2 = async (qs, body) => { const r = await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": "1.1.1.1" } }), env, { waitUntil(p) { WU.push(p); } }); return Object.assign(await r.json(), { _s: r.status }); };
const WU = []; const flush = async () => { await Promise.all(WU.splice(0)); };
const A = (await call2("unlock=1", { code: "482915", dur: "d" }));
ok(A.ok && A.role === "adm" && A.pid === "", "hoofdcode = beheerder");
const ta = A.token;
await call2("hspers=1", { token: ta, op: "save", pid: "HS-102", nm: "Testpersoon", fn: "co", tr: true });
await call2("hspers=1", { token: ta, op: "save", pid: "HS-101", nm: "HS-Personeel", fn: "mc", tr: true });
let r = await call2("hspers=1", { token: ta, op: "list" });
ok(r.list.find((x) => x.pid === "HS-102").auth.st === "geen", "nieuw: geen login");
r = await call2("hsauth=1", { token: ta, op: "inv", pid: "HS-102" });
ok(r.ok && /^[A-Za-z0-9]{24}$/.test(r.code) && r.exp > Date.now() + 47 * 36e5 && r.auth.st === "uitgenodigd", "uitnodiging: code van 24 tekens, 48 uur");
const inv = r.code;
ok((await call2("hsauth=1", { op: "redeem", code: inv, pin: "12a456" })).error === "pin", "pincode moet 6 cijfers zijn");
r = await call2("hsauth=1", { op: "redeem", code: inv, pin: "246813", dur: "d" });
ok(r.ok && r.role === "pers" && r.pid === "HS-102" && r.nm === "Testpersoon" && r.token, "uitnodiging gebruiken: pincode gekozen en ingelogd als personeel");
const tp = r.token;
ok((await call2("hsauth=1", { op: "redeem", code: inv, pin: "246813" })).error === "inv", "uitnodiging werkt maar één keer");
r = await call2("check=1", { token: tp });
ok(r.ok && r.role === "pers" && r.pid === "HS-102" && r.nm === "Testpersoon", "check geeft rol, nummer en naam");
const ap = M.get("kern:hsauth") || ""; ok(!ap.includes("246813"), "pincode staat nergens leesbaar");
r = await call2("unlock=1", { pid: "hs-102", pin: "246813", dur: "m" });
ok(r.ok && r.role === "pers" && r.dur === "m", "inloggen met nummer (kleine letters mag) + pincode");
r = await call2("unlock=1", { pid: "HS-102", pin: "000000" });
ok(!r.ok && r.left === 4, "foute pincode: nog 4 pogingen");
for (let i = 0; i < 3; i++) await call2("unlock=1", { pid: "HS-102", pin: "000000" });
r = await call2("unlock=1", { pid: "HS-102", pin: "000000" });
ok(r.error === "wait" && r._s === 429, "5 fout: account wacht 15 minuten");
r = await call2("unlock=1", { pid: "HS-102", pin: "246813" });
ok(r.error === "wait", "ook met de goede pincode, zolang het slot loopt");
await unlockPin("HS-102");
// rollen
ok((await call2("hspers=1", { token: tp, op: "list" })).ok, "personeel mag de lijst lezen (HS In dienst)");
r = await call2("hspers=1", { token: tp, op: "list" }); ok(!("auth" in r.list[0]), "maar ziet geen loginstatus");
ok((await call2("hspers=1", { token: tp, op: "save", pid: "HS-9", nm: "x" }))._s === 403, "personeel mag het register niet wijzigen");
ok((await call2("hsauth=1", { token: tp, op: "inv", pid: "HS-101" }))._s === 403, "personeel mag niemand uitnodigen");
ok((await call2("hssess=1", { token: tp, op: "all" }))._s === 403, "personeel mag niet iedereen uitloggen");
r = await call2("hssess=1", { token: tp, op: "list" });
ok(r.ok && r.list.length >= 1 && r.list.every((x) => x.pid === "HS-102"), "personeel ziet alleen eigen sessies");
const adSid = (await call2("hssess=1", { token: ta, op: "list" })).list.find((x) => x.role === "adm").id;
ok((await call2("hssess=1", { token: tp, op: "del", id: adSid }))._s === 403, "en kan andermans sessie niet stoppen");
ok((await call2("hsnet=1", { token: tp, net: { st: [], sp: [], ln: [] } }))._s === 403, "het net bewerken: alleen beheerder");
// eigen pincode wijzigen
ok((await call2("hsauth=1", { token: tp, op: "mypin", old: "111111", pin: "135790" })).error === "oud", "eigen pincode wijzigen vraagt de oude");
ok((await call2("hsauth=1", { token: tp, op: "mypin", old: "246813", pin: "135790" })).ok, "eigen pincode gewijzigd");
ok((await call2("unlock=1", { pid: "HS-102", pin: "135790" })).ok, "nieuwe pincode werkt");
// beheerder zet een pincode, zet uit en aan
ok((await call2("hsauth=1", { token: ta, op: "setpin", pid: "HS-102", pin: "118233" })).auth.st === "actief", "beheerder zet een pincode");
ok((await call2("unlock=1", { pid: "HS-102", pin: "118233" })).ok && !(await call2("unlock=1", { pid: "HS-102", pin: "135790" })).ok, "alleen de nieuwe pincode werkt");
await unlockPin("HS-102");
r = await call2("hsauth=1", { token: ta, op: "off", pid: "HS-102" });
ok(r.auth.st === "uit" && !(await call2("check=1", { token: tp })).ok, "uitzetten: sessies weg");
ok(!(await call2("unlock=1", { pid: "HS-102", pin: "118233" })).ok, "en inloggen lukt niet meer");
await unlockPin("HS-102");
await call2("hsauth=1", { token: ta, op: "on", pid: "HS-102" });
ok((await call2("unlock=1", { pid: "HS-102", pin: "118233" })).ok, "weer aangezet: inloggen lukt");
// tweede beheerder via eigen account
await call2("hsauth=1", { token: ta, op: "setpin", pid: "HS-101", pin: "999000" });
await call2("hsauth=1", { token: ta, op: "adm", pid: "HS-101", adm: true });
r = await call2("unlock=1", { pid: "HS-101", pin: "999000" });
ok(r.ok && r.role === "adm", "eigen account met beheerrechten");
ok((await call2("hsnet=1", { token: r.token, net: { st: [], sp: [], ln: [] } }))._s === 403, "HS-net: ook een andere beheerder mag het net niet bewerken");
{ const r2 = await call2("hsauth=1", { token: r.token, op: "off", pid: "HS-101" }); const r3 = await call2("hsauth=1", { token: r.token, op: "adm", pid: "HS-101", adm: false });
  ok(!r2.ok && r2.error === "self" && !r3.ok && r3.error === "self", "eigen login of beheerrechten niet zelf uitzetten"); }
// logboek
const tp2 = (await call2("unlock=1", { pid: "HS-102", pin: "118233" })).token;
r = await call2("hsab=1", { token: tp2, op: "save", naam: "Logtest", prod: ["vrij"], van: "2026-12-01", tot: "2027-12-01" });
ok(r._s === 403 && r.error === "rol", "conducteur mag geen abonnement uitgeven");
await call2("hsuvb=1", { token: tp2, op: "save", naam: "Logtest", red: "geen", rp: 500, van: "Diest", naar: "Turnhout" }); // UvB schrijven mag een conducteur wel
await flush();
r = await call2("hsauth=1", { token: ta, op: "log" });
ok(r.ok && r.list.some((e) => e.pid === "HS-102" && e.a === "auth.login") && r.names["HS-102"] === "Testpersoon", "logboek: wie logde in");
ok(r.list.some((e) => e.pid === "HS-102" && /^hsuvb\./.test(e.a)), "logboek: wie iets wijzigde (UvB geschreven)");
ok(!r.list.some((e) => /\.list$/.test(e.a)), "lezen komt niet in het logboek");
ok((await call2("hsauth=1", { token: tp2, op: "log" }))._s === 403, "logboek alleen voor de beheerder");
// verwijderen uit register: login weg
await call2("hspers=1", { token: ta, op: "del", pid: "HS-102" });
ok(!(await call2("check=1", { token: tp2 })).ok && !(await call2("unlock=1", { pid: "HS-102", pin: "118233" })).ok, "uit register verwijderd: login en sessies weg");
// ---- robuust inloggen: per apparaat tellen, bekend apparaat, pincode vergeten, nieuwe pincode = andere apparaten eruit ----
{
  const DM = [], PUSH = [], of = globalThis.fetch; globalThis.fetch = async (u, o) => { u = String(u); if (/discord\.com/.test(u)) { if (/@me\/channels/.test(u)) return new Response('{"id":"dm"}'); DM.push(JSON.parse(o.body)); return new Response("{}"); } if (/fcm\.googleapis/.test(u)) { PUSH.push(u); return new Response("", { status: 201 }); } return new Response("{}"); };
  env.DISCORD_OWNER_ID = "42"; const K = (b) => env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) }).then((x) => x.json());
  const van = async (ip, qs, body, ua) => { const P = [], x = await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": ip, "user-agent": ua || "Chrome/1 Windows" } }), env, { waitUntil(p) { P.push(p); } }); const j = Object.assign(await x.json(), { _s: x.status }); await Promise.all(P); return j; };
  await K({ op: "mset", k: "hspers", key: "HS-300", val: { nm: "Jules Martin", fn: "co", tr: 1 } }); const adm = (await van("2.2.2.2", "unlock=1", { code: "482915" })).token;
  ok(DM.length === 1 && /hoofdcode/.test(DM[0].embeds[0].title), "inloggen met de hoofdcode: bericht in Discord");
  ok((await van("2.2.2.2", "hsauth=1", { token: adm, op: "setpin", pid: "HS-300", pin: "123456" })).error === "zwak" && (await van("2.2.2.2", "hsauth=1", { token: adm, op: "setpin", pid: "HS-300", pin: "121212" })).error === "zwak", "makkelijke pincodes weigert ook de server");
  await van("2.2.2.2", "hsauth=1", { token: adm, op: "setpin", pid: "HS-300", pin: "740163" });
  const a = await van("3.3.3.3", "unlock=1", { pid: "HS-300", pin: "740163" }); ok(a.ok && /^[\w-]{43}$/.test(a.dev) && !a.nieuw, "eerste apparaat: krijgt een kenmerk, geen melding");
  ok(!JSON.stringify((await K({ op: "get", k: "hsdev" })).v).includes(a.dev), "het kenmerk zelf wordt niet bewaard, alleen de hash");
  for (let i = 0; i < 6; i++) var w = await van("6.6.6.6", "unlock=1", { pid: "HS-300", pin: "000001" }); ok(w.error === "wait" && w.soort === "apparaat", "iemand anders gokt: zijn adres moet wachten");
  ok((await van("3.3.3.3", "unlock=1", { pid: "HS-300", pin: "740163", dev: a.dev })).ok, "maar jij kunt gewoon inloggen");
  await K({ op: "rlDel", k: "pinacc:HS-300" }); for (let i = 0; i < 30; i++) await K({ op: "rlTake", k: "pinacc:HS-300", max: 30, ttl: 36e5, w: 36e5 });
  const u = await van("7.7.7.7", "unlock=1", { pid: "HS-300", pin: "740163" }); ok(u.error === "wait" && u.soort === "account", "na 30 pogingen in een uur: onbekende apparaten wachten, ook met de goede code");
  ok((await van("8.8.8.8", "unlock=1", { pid: "HS-300", pin: "740163", dev: a.dev })).ok, "een bekend apparaat logt dan nog steeds in, ook vanaf een ander adres"); await K({ op: "rlDel", k: "pinacc:HS-300" });
  await Promise.all(Array.from({ length: 20 }, (_, i) => van("9.1.1.1", "unlock=1", { pid: "HS-4" + String(i).padStart(2, "0"), pin: "740163" }))); const sp = await van("9.1.1.1", "unlock=1", { pid: "HS-300", pin: "740163" }); ok(sp.error === "wait" && sp.soort === "adres", "één pincode bij 20 nummers proberen: dat adres moet wachten");
  await K({ op: "set", k: "x" }).catch(() => {}); const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), b64 = (x) => Buffer.from(x).toString("base64url");
  await K({ op: "mset", k: "rspush", key: "HS-300", val: [{ endpoint: "https://fcm.googleapis.com/fcm/send/a", p256dh: b64(await crypto.subtle.exportKey("raw", kp.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16))), lang: "nl" }] });
  const b = await van("4.4.4.4", "unlock=1", { pid: "HS-300", pin: "740163", dur: "m" }, "Firefox/1 Linux"); ok(b.ok && b.nieuw && PUSH.length === 1, "nieuw apparaat: HS-melding naar de collega");
  const b2 = await van("4.4.4.4", "unlock=1", { pid: "HS-300", pin: "740163", dev: b.dev }); ok(b2.ok && !b2.nieuw && PUSH.length === 1, "daarna bekend: geen melding meer");
  const c = await van("3.3.3.3", "hsauth=1", { token: a.token, op: "mypin", old: "740163", pin: "385172" }); ok(c.ok && c.n >= 2 && (await van("3.3.3.3", "check=1", { token: a.token })).ok && !(await van("4.4.4.4", "check=1", { token: b.token })).ok, "pincode gewijzigd: dit apparaat blijft, de andere zijn uitgelogd");
  for (let i = 0; i < 5; i++) await van("3.3.3.3", "hsauth=1", { token: a.token, op: "mypin", old: "000002", pin: "385173" }); ok((await van("3.3.3.3", "hsauth=1", { token: a.token, op: "mypin", old: "385172", pin: "385173" })).error === "wait", "je oude pincode raden in een open sessie: na 5 keer wachten");
  DM.length = 0; const v1 = await van("5.5.5.5", "hsauth=1", { op: "vergeten", pid: "hs-300" }), v2 = await van("5.5.5.5", "hsauth=1", { op: "vergeten", pid: "HS-999" }); ok(v1.ok && JSON.stringify(v1) === JSON.stringify(v2) && DM.length === 1 && /Pincode vergeten: Jules/.test(DM[0].embeds[0].title), "pincode vergeten: bericht voor de beheerder, zelfde antwoord voor een nummer dat niet bestaat");
  await van("5.5.5.6", "hsauth=1", { op: "vergeten", pid: "HS-300" }); ok(DM.length === 1 && (await van("2.2.2.2", "hspers=1", { token: adm, op: "list" })).list.find((x) => x.pid === "HS-300").auth.vg > 0, "één bericht per 12 uur, en zichtbaar bij HS-personeel");
  await Promise.all(Array.from({ length: 26 }, (_, i) => van("10.0." + i + ".1", "unlock=1", { code: "000000" }))); ok((await van("11.1.1.1", "unlock=1", { code: "482915" })).error === "slot" && (await van("3.3.3.3", "unlock=1", { pid: "HS-300", pin: "385172" })).ok, "hoofdcode op slot: collega’s loggen gewoon in");
  globalThis.fetch = of;
}
console.log(fails ? fails + "/" + n + " mislukt" : "alle " + n + " geslaagd"); process.exit(fails ? 1 : 0);
