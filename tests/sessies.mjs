// Worker-test: sessies van HS-Personeel (willekeurig bewijs met vervaltijd, intrekbaar) en het slot na te veel foute codes.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/sessies.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k, t) => { if (!M.has(k)) return null; const v = M.get(k); return t === "json" || (t && t.type === "json") ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_CHANNEL_ID: "1" }, ctx = { waitUntil() {} };
let DC = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { if (String(u).startsWith("https://discord.com/")) { DC.push(JSON.parse(o.body)); return new Response("{}", { status: 200 }); } return realFetch(u, o); };
const T0 = Date.now(); let dt = 0; const RealNow = Date.now; Date.now = () => RealNow() + dt;
const call = async (qs, body, ip, ua) => { const r = await W.fetch(new Request("https://x/?" + qs, { method: body === undefined ? "GET" : "POST", body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body), headers: { "cf-connecting-ip": ip || "1.1.1.1", "user-agent": ua || "Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/131.0 Safari/537.36" } }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const chk = async (t) => (await call("check=1", { token: t })).ok;
const staff = async (t) => (await call("hssess=1", { token: t, op: "list" }));

// 1. inloggen geeft elke keer een ander, willekeurig bewijs
const a = await call("unlock=1", { code: "482915", dur: "d" });
const b = await call("unlock=1", { code: "482915", dur: "m" }, "2.2.2.2", "Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36");
const c = await call("unlock=1", "482915", "3.3.3.3");
ok(a.ok && b.ok && c.ok && new Set([a.token, b.token, c.token]).size === 3 && a.token.length >= 40, "drie logins, drie verschillende willekeurige sessies (ook oude manier: alleen de code)");
ok(Math.abs(a.exp - Date.now() - 12 * 36e5) < 5000 && Math.abs(b.exp - Date.now() - 30 * 864e5) < 5000, "‘Deze dienst’ verloopt na 12 uur, ‘30 dagen’ na 30 dagen");
const old = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hs-diensten:482915")))].map((x) => x.toString(16).padStart(2, "0")).join("");
ok(!(await chk(old)) && (await call("hsab=1", { token: old, op: "list" })).error === "token", "het oude vaste bewijs (hash van de code) werkt niet meer");
ok(await chk(a.token) && (await call("check=" + a.token)).ok, "sessie controleren (POST, en GET voor oude pagina’s)");
ok(![...M.values()].concat(JSON.stringify([...M.keys()])).some((v) => String(v).includes(a.token)), "het sessiebewijs zelf wordt nergens bewaard (alleen een hash)");

// 2. ingelogde apparaten
let L = await staff(a.token);
ok(L.ok && L.list.length === 3 && L.list.some((s) => s.ua === "Chrome op Android" && s.dur === "m") && L.list.some((s) => s.id === L.me), "lijst met apparaten: browser, systeem, duur en ‘dit apparaat’");
ok(!JSON.stringify(L).includes(b.token), "de lijst geeft geen bewijzen terug");
const idB = L.list.find((s) => s.ua === "Chrome op Android").id;
await call("hssess=1", { token: a.token, op: "del", id: idB });
ok(!(await chk(b.token)) && (await chk(a.token)), "één apparaat stopzetten werkt meteen; de rest blijft ingelogd");
ok((await call("tkrev=1", { token: b.token, id: "HS-2026-000001" })).error === "token", "met een stopgezette sessie kan niets meer");

// 3. verlopen
dt = 13 * 36e5;
ok(!(await chk(a.token)) && !(await chk(c.token)), "na 12 uur is een dienstsessie verlopen");
const m2 = await call("unlock=1", { code: "482915", dur: "m" }); dt = 29 * 864e5;
ok(await chk(m2.token), "een 30-dagensessie werkt na 29 dagen nog");
dt = 31 * 864e5; ok(!(await chk(m2.token)), "en na 31 dagen niet meer");
dt = 32 * 864e5;

// 4. overal uitloggen
const s1 = await call("unlock=1", { code: "482915" }), s2 = await call("unlock=1", { code: "482915" }, "4.4.4.4");
const r = await call("hssess=1", { token: s1.token, op: "all" });
ok(r.ok && !(await chk(s1.token)) && !(await chk(s2.token)), "overal uitloggen: alle sessies weg, ook die van jezelf");

// 5. slot voor iedereen
DC = [];
const wrong = await Promise.all(Array.from({ length: 26 }, (_, i) => call("unlock=1", { code: "000000" }, "10.0." + (i % 9) + ".1")));
const lock = await call("unlock=1", { code: "482915" }, "9.9.9.9");
ok(lock.error === "slot" && lock.wait > 800 && lock.wait <= 900, "na 25 foute codes vanaf 9 adressen: inloggen met de code 15 minuten op slot, ook met de goede code");
ok(DC.length === 1 && /Veel foute inlogpogingen/.test(DC[0].embeds[0].title) && /9 verschillende/.test(JSON.stringify(DC[0])) && !/10\.0\./.test(JSON.stringify(DC[0])), "één waarschuwing in Discord, zonder adressen");
dt += 16 * 6e4;
ok((await call("unlock=1", { code: "482915" }, "9.9.9.9")).ok, "na het slot kan inloggen weer");
ok((await call("unlock=1", { code: "1234567" }, "8.8.8.8")).ok === false, "een code met een andere lengte wordt gewoon geweigerd");

Date.now = RealNow;
console.log("\n" + (n - fails) + " van " + n + " sessietests geslaagd");
process.exit(fails ? 1 : 0);
