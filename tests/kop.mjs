// Worker-test: collega's koppelen (?hsrooster ops kop/ontkop/kcode/kjoin/plg*): planning (A), code (B), ploegen (C), rechten, Mijn planning.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/kop.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); },
  list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const store = () => { const D = new Map(); return { get: async (k) => (D.has(k) ? structuredClone(D.get(k)) : undefined), put: async (k, v) => { D.set(k, structuredClone(v)); }, delete: async (k) => D.delete(k),
  list: async ({ prefix }) => new Map([...D].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])) }; };
const ns = (Cls, e) => { const O = {}; return { idFromName: (n) => n, get: (id) => { if (!O[id]) { const o = new Cls({ storage: store() }, e); let q = Promise.resolve(); O[id] = { fetch: (u, x) => (q = q.then(() => o.fetch(new Request(u, x)))) }; } return O[id]; } }; };
const DM = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://discord.com/")) { const bd = o && o.body ? JSON.parse(o.body) : null; if (bd && bd.embeds) DM.push(bd); return new Response(JSON.stringify({ id: "x" }), { status: 200 }); } return realFetch(u, o); };
const env = { HS_KV: KV, DIENSTEN_CODE: "482915", KERN: ns(mod.HsKern, { HS_KV: KV }), DISCORD_BOT_TOKEN: "x", DISCORD_OWNER_ID: "1" }, ctx = { waitUntil() {} };
const kern = async (b) => (await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) })).json();
const call = async (tok, body) => { const r = await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify(Object.assign({ token: tok }, body)) }), env, ctx); return Object.assign(await r.json(), { _s: r.status }); };
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Sara Vos", fn: "co", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-104", val: { nm: "Tom Kees", fn: "co", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-105", val: { nm: "Vera Leiding", fn: "vl", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-106", val: { nm: "Kim Kantoor", fn: "kt", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-107", val: { nm: "Noor Haak", fn: "co", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-108", val: { nm: "Ali Vraag", fn: "co", tr: 1 } });
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const T = {}; for (const p of ["HS-102", "HS-103", "HS-104", "HS-105", "HS-106", "HS-107", "HS-108"]) T[p] = (await kern({ op: "sesNew", via: "pin", pid: p, role: "pers" })).token;
const today = new Date(Date.now() + 36e5).toISOString().slice(0, 10), tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10), d2 = new Date(Date.parse(today + "T12:00:00Z") + 2 * 864e5).toISOString().slice(0, 10);
const now = Date.now(), min = 6e4;
const rit = (nr, a, b, t0, t1) => ({ k: "rit", nr, a: a.toLowerCase(), an: a, anf: a, b: b.toLowerCase(), bn: b, bnf: b, t0, t1, sp: "1" });
const DI = [rit("2310", "Adlersteen", "Rutledge", now + 60 * min, now + 120 * min), rit("2312", "Rutledge", "Adlersteen", now + 140 * min, now + 200 * min)];
for (const p of ["HS-102", "HS-103", "HS-104"]) ok((await call(ADM, { op: "save", d: today, pid: p, rev: 0, items: DI })).ok, "dienst vandaag voor " + p);

// A. koppelen in de planning
let r = await call(T["HS-103"], { op: "kop", d: today, pids: ["HS-102", "HS-103"] }); ok(r._s === 403, "conducteur kan niet koppelen in de planning");
r = await call(ADM, { op: "kop", d: today, pids: ["HS-102", "HS-999"] }); ok(r.error === "pers", "alleen collega's uit het register");
r = await call(ADM, { op: "kop", d: tomorrow, pids: ["HS-102", "HS-103"] }); ok(r.error === "geendienst", "alleen collega's met een dienst die dag");
r = await call(ADM, { op: "kop", d: today, pids: ["HS-102", "HS-103"] }); ok(r.ok && r.kop.length === 1 && r.kop[0].p.join() === "HS-102,HS-103" && r.kop[0].src === "plan", "beheerder koppelt machinist en conducteur");
r = await call(T["HS-105"], { op: "kop", d: today, pids: ["HS-103", "HS-104"] }); ok(r.ok && r.kop.length === 1 && r.kop[0].p.length === 3, "verkeersleiding koppelt vandaag erbij: groepen samengevoegd");
r = await call(ADM, { op: "list", d: today }); ok(r.kop && r.kop[0].p.length === 3, "planning (list) geeft de koppelingen mee");
r = await call(T["HS-102"], { op: "mine" });
const k0 = r.kop && r.kop[today]; ok(k0 && k0.met.length === 2 && k0.met.some((x) => x.pid === "HS-103" && x.nm === "Sara V." && x.fn === "co" && x.items[0].nr === "2310"), "Mijn planning: samen met Sara V. (conducteur) en haar ritten");
r = await call(T["HS-103"], { op: "ontkop", d: today, pid: "HS-104" }); ok(r._s === 403, "een ander ontkoppelen mag niet");
r = await call(T["HS-104"], { op: "ontkop", d: today, pid: "HS-104" }); ok(r.ok && r.kop[0].p.length === 2, "jezelf ontkoppelen mag");

// B. zelf koppelen met een code
r = await call(T["HS-106"], { op: "kcode" }); ok(r._s === 403, "kantoor heeft geen dienst: geen code");
const c1 = await call(T["HS-104"], { op: "kcode" }); ok(c1.ok && /^\d{4}$/.test(c1.code) && c1.exp > now, "code van 4 cijfers, 5 minuten geldig");
r = await call(T["HS-104"], { op: "kjoin", code: c1.code }); ok(r.error === "zelf", "eigen code werkt niet");
r = await call(T["HS-103"], { op: "kjoin", code: "0000" }); ok(r.error === "code", "foute code");
r = await call(T["HS-103"], { op: "kjoin", code: c1.code }); ok(r.ok && r.met.pid === "HS-104" && r.met.nm === "Tom K.", "code ingevoerd: gekoppeld met Tom K.");
r = await call(T["HS-102"], { op: "kjoin", code: c1.code }); ok(r.error === "code", "code werkt maar één keer");
r = await call(ADM, { op: "list", d: today }); ok(r.kop.length === 1 && r.kop[0].p.length === 3, "via de code in dezelfde groep");

// C. ploegen
r = await call(T["HS-105"], { op: "plgsave", nm: "Ploeg Noord", leden: ["HS-102", "HS-103"] }); ok(r._s === 403, "ploegen alleen voor de beheerder");
r = await call(ADM, { op: "plgsave", nm: "Ploeg Noord", leden: ["HS-102", "HS-103", "HS-104", "HS-999"] }); ok(r.ok && r.ploeg.leden.length === 3, "ploeg gemaakt (onbekend nummer weg)");
const pid0 = r.id; r = await call(ADM, { op: "plg" }); ok(r.ploegen[pid0].nm === "Ploeg Noord", "ploegen lijst");
await call(ADM, { op: "save", d: d2, pid: "HS-104", rev: 0, items: [rit("9000", "A", "B", now + 2 * 864e5 + 60 * min, now + 2 * 864e5 + 90 * min)] });
const PI = [rit("2410", "Adlersteen", "Turnhout", now + 864e5 + 60 * min, now + 864e5 + 120 * min)];
r = await call(ADM, { op: "plgplan", id: pid0, d: tomorrow, days: [tomorrow, d2], items: PI });
ok(r.ok && r.gepland.length === 5 && r.bezet.length === 1 && r.bezet[0] === d2 + "|HS-104", "ploeg ingepland op 2 dagen; bestaande dienst blijft staan");
r = await call(ADM, { op: "list", d: d2 }); const v2 = r.list.find((x) => x.pid === "HS-102");
ok(v2 && v2.items[0].nr === "2410" && Math.abs(v2.items[0].t0 - (PI[0].t0 + 864e5)) < 1000 && v2.ploeg === pid0, "zelfde ritten, verschoven naar de tweede dag");
ok(r.kop.length === 1 && r.kop[0].p.join() === "HS-102,HS-103" && r.kop[0].src === "ploeg", "ploeg op die dag gekoppeld (zonder wie al een dienst had)");
// C2. aanhaken: een lid heeft al dienst, de ander haakt aan vanaf een rit
const ph = (await call(ADM, { op: "plgsave", nm: "Ploeg Haak", leden: ["HS-102", "HS-107"] })).id;
r = await call(T["HS-105"], { op: "plghaak", id: ph, d: today, bron: "HS-102", van: 1 }); ok(r._s === 403, "aanhaken alleen voor de beheerder");
r = await call(ADM, { op: "plghaak", id: ph, d: today, bron: "HS-107", van: 0 }); ok(r.error === "geendienst", "aanhaken bij iemand zonder dienst kan niet");
r = await call(ADM, { op: "plghaak", id: ph, d: today, bron: "HS-102", van: 9 }); ok(r.error === "van", "rit die niet bestaat");
r = await call(ADM, { op: "plghaak", id: ph, d: today, bron: "HS-102", van: 1 });
ok(r.ok && r.gepland.join() === today + "|HS-107" && !r.bezet.length, "HS-107 haakt aan bij HS-102 vanaf de tweede rit");
r = await call(ADM, { op: "list", d: today }); const vh = r.list.find((x) => x.pid === "HS-107");
ok(vh && vh.items.length === 1 && vh.items[0].nr === "2312" && vh.beg && vh.beg.an === "Rutledge" && vh.beg.t === DI[1].t0 - 15 * min && vh.haak.pid === "HS-102" && vh.ploeg === ph, "zelfde ritten vanaf 2312, aanmelden in Rutledge 15 min ervoor");
ok(r.kop.some((g) => g.p.includes("HS-102") && g.p.includes("HS-107")), "aangehaakt = gekoppeld met de collega");
r = await call(T["HS-107"], { op: "mine" }); ok(r.list.some((v) => v.d === today && v.haak && v.items[0].nr === "2312") && r.kop[today] && r.kop[today].met.some((m) => m.pid === "HS-102"), "HS In dienst ziet de dienst en met wie");
r = await call(ADM, { op: "plghaak", id: ph, d: today, bron: "HS-102", van: 0 }); ok(r.ok && !r.gepland.length && r.bezet.join() === today + "|HS-107", "nog eens: wie al dienst heeft blijft staan");
{ const c2 = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-102"); await kern({ op: "mset", k: "hsrooster", key: today + "|HS-102", val: Object.assign({}, c2, { items: [rit("2300", "Assen", "Zwolle", now - 30 * min, now - 5 * min), DI[1]] }) }); }
const del7 = await call(ADM, { op: "del", d: today, pid: "HS-107", rev: (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-107").rev }); ok(del7.ok, "aangehaakte dienst weer verwijderd");
r = await call(ADM, { op: "plghaak", id: ph, d: today, bron: "HS-102", van: 0 }); ok(r.error === "voorbij", "aanhaken bij een rit die al weg is kan niet");
await call(ADM, { op: "plgdel", id: ph });
// D. zelf aanhaken: aanvraag bij de bijsturing
r = await call(T["HS-108"], { op: "haak" }); ok(r.ok && !r.opties.length && !r.vraag, "zonder koppeling: niemand om bij aan te haken");
r = await call(T["HS-108"], { op: "haak", bron: "HS-102", van: 1 }); ok(r.error === "bron", "aanhaken bij iemand waar je niet aan gekoppeld bent kan niet");
let kc = (await call(T["HS-102"], { op: "kcode" })).code; r = await call(T["HS-108"], { op: "kjoin", code: kc }); ok(r.ok, "Ali koppelt met de code van Jules (zelf geen dienst)");
r = await call(T["HS-108"], { op: "haak" }); const oj = r.opties && r.opties.find((o) => o.pid === "HS-102");
ok(oj && oj.ritten.length === 1 && oj.ritten[0].van === 1 && oj.ritten[0].nr === "2312", "opties: alleen de rit die nog niet weg is (2312)");
r = await call(T["HS-108"], { op: "haak", bron: "HS-102", van: 0 }); ok(r.error === "van", "vertrokken rit kiezen kan niet");
r = await call(T["HS-108"], { op: "haak", bron: "HS-102", van: 1 }); ok(r.ok && r.vraag.st === "open" && r.vraag.nr === "2312" && r.vraag.an === "Rutledge", "aanvraag verstuurd");
r = await call(ADM, { op: "list", d: today }); ok(r.haak.some((q) => q.pid === "HS-108" && q.bron === "HS-102"), "aanvraag staat bij de bijsturing");
ok(!r.list.some((v) => v.pid === "HS-108"), "nog geen dienst zolang de aanvraag open is");
r = await call(T["HS-108"], { op: "mine" }); ok(r.haak && r.haak.st === "open", "HS In dienst ziet de open aanvraag");
r = await call(T["HS-106"], { op: "haakok", pid: "HS-108", ok: true }); ok(r._s === 403, "kantoor mag niet goedkeuren");
r = await call(T["HS-108"], { op: "haakok", pid: "HS-108", ok: true }); ok(r._s === 403, "zelf goedkeuren kan niet");
r = await call(T["HS-105"], { op: "haakok", pid: "HS-108", ok: true }); ok(r.ok && r.st === "ok" && r.dienst.items.length === 1 && r.dienst.items[0].nr === "2312" && r.dienst.beg.an === "Rutledge" && r.dienst.haak.pid === "HS-102", "verkeersleiding keurt goed: dienst vanaf 2312");
r = await call(T["HS-105"], { op: "haakok", pid: "HS-108", ok: true }); ok(r.error === "al", "twee keer goedkeuren kan niet");
r = await call(T["HS-108"], { op: "mine" }); ok(r.haak.st === "ok" && r.list.some((v) => v.d === today && v.items[0].nr === "2312") && r.kop[today].met.some((m) => m.pid === "HS-102"), "Ali heeft de dienst en rijdt samen met Jules");
r = await call(T["HS-108"], { op: "haak", bron: "HS-102", van: 1 }); ok(r.error === "heb", "met een dienst kun je niet meer aanhaken (dan bijsturing vragen)");
// intrekken en afwijzen
kc = (await call(T["HS-102"], { op: "kcode" })).code; await call(T["HS-107"], { op: "kjoin", code: kc });
r = await call(T["HS-107"], { op: "haak", bron: "HS-102", van: 1 }); ok(r.ok, "Noor vraagt ook aan");
r = await call(T["HS-107"], { op: "haakweg" }); ok(r.ok && !(await call(ADM, { op: "list", d: today })).haak.some((q) => q.pid === "HS-107"), "aanvraag ingetrokken");
await call(T["HS-107"], { op: "haak", bron: "HS-102", van: 1 });
r = await call(ADM, { op: "haakok", pid: "HS-107", ok: false }); ok(r.ok && r.st === "nee", "beheerder wijst af");
r = await call(T["HS-107"], { op: "mine" }); ok(r.haak.st === "nee" && !r.list.some((v) => v.d === today && (v.items || []).length), "Noor ziet: afgewezen, geen dienst");
r = await call(T["HS-107"], { op: "haakweg" }); ok(r.error === "al", "afgehandeld: niet meer in te trekken");
r = await call(ADM, { op: "plgdel", id: pid0 }); ok(r.ok && !(await call(ADM, { op: "plg" })).ploegen[pid0], "ploeg verwijderd");
// E. dienst Bijsturing: koppelen aan een collega aanvragen (kv / kvweg / kvok)
{ await kern({ op: "mset", k: "hspers", key: "HS-110", val: { nm: "Mia Koppel", fn: "co", tr: 1 } }); await kern({ op: "mset", k: "hspers", key: "HS-111", val: { nm: "Bas Bron", fn: "mc", tr: 1 } }); await kern({ op: "mset", k: "hspers", key: "HS-112", val: { nm: "Eva Eigen", fn: "co", tr: 1 } });
  for (const p of ["HS-110", "HS-111", "HS-112"]) T[p] = (await kern({ op: "sesNew", via: "pin", pid: p, role: "pers" })).token;
  const t2 = Date.parse(d2 + "T09:00:00Z"), R2 = [rit("3310", "Diest", "Sneek", t2, t2 + 60 * min), rit("3312", "Sneek", "Diest", t2 + 80 * min, t2 + 140 * min)];
  await call(ADM, { op: "save", d: d2, pid: "HS-111", rev: 0, items: R2 }); await call(ADM, { op: "save", d: d2, pid: "HS-112", rev: 0, items: [rit("9910", "Diest", "Sneek", t2 + 30 * min, t2 + 90 * min)] });
  await call(ADM, { op: "save", d: today, pid: "HS-111", rev: 0, items: [rit("3510", "Diest", "Sneek", now + 40 * min, now + 100 * min)] });
  r = await call(T["HS-110"], { op: "kv" }); let dg = r.dagen.find((x) => x.d === d2), bas = dg && dg.col.find((c) => c.pid === "HS-111");
  ok(r.ok && r.dagen.length === 7 && !dg.eigen && bas && bas.ritten.length === 2 && bas.nm === "Bas B." && !dg.col.some((c) => c.pid === "HS-110"), "Bijsturing: collega's met dienst per dag, met hun ritten");
  ok((await call(T["HS-106"], { op: "kv" }))._s === 403, "kantoor kan niet aanvragen"); ok((await call(T["HS-110"], { op: "kv", d: d2, met: "HS-111", van: 7 })).error === "van" && (await call(T["HS-110"], { op: "kv", d: d2, met: "HS-108" })).error === "geendienst", "rit of dienst die er niet is: geweigerd");
  const dm0 = DM.length; r = await call(T["HS-110"], { op: "kv", d: d2, met: "HS-111", van: 1, x: "Ik <b>leer</b> mee" }); ok(r.ok && r.vraag.kind === "haak" && r.vraag.nr === "3312" && DM.length > dm0, "zonder dienst: aanvraag om aan te haken, bijsturing krijgt bericht");
  ok((await call(T["HS-110"], { op: "kv" })).vragen.length === 1, "eigen aanvraag terug te zien"); ok((await call(ADM, { op: "list", d: today })).kv.some((q) => q.pid === "HS-110" && q.d === d2), "aanvraag voor later staat bij de planning");
  ok(!(await call(T["HS-105"], { op: "list", d: today })).kv.length && (await call(T["HS-105"], { op: "kvok", d: d2, pid: "HS-110", ok: true }))._s === 403, "verkeersleiding: alleen vandaag"); ok((await call(T["HS-110"], { op: "kvok", d: d2, pid: "HS-110", ok: true }))._s === 403, "zelf goedkeuren kan niet");
  r = await call(ADM, { op: "kvok", d: d2, pid: "HS-110", ok: true }); let Ld = await call(ADM, { op: "list", d: d2 }), vm = Ld.list.find((v) => v.pid === "HS-110");
  ok(r.ok && r.kind === "haak" && vm && vm.items.length === 1 && vm.items[0].nr === "3312" && vm.beg.t === t2 + 65 * min && Ld.kop.some((g) => g.src === "vraag" && g.p.includes("HS-110") && g.p.includes("HS-111")), "goedgekeurd: dienst vanaf 3312 en gekoppeld");
  ok((await call(ADM, { op: "kvok", d: d2, pid: "HS-110", ok: true })).error === "al", "twee keer goedkeuren kan niet");
  r = await call(T["HS-112"], { op: "kv", d: d2, met: "HS-111" }); ok(r.ok && r.vraag.kind === "kop", "met eigen dienst: alleen koppelen"); r = await call(ADM, { op: "kvok", d: d2, pid: "HS-112", ok: true }); Ld = await call(ADM, { op: "list", d: d2 });
  ok(r.ok && r.kind === "kop" && Ld.list.find((v) => v.pid === "HS-112").items[0].nr === "9910" && Ld.kop.some((g) => g.p.length === 3), "eigen dienst blijft, groep van drie"); ok((await call(T["HS-112"], { op: "kv", d: d2, met: "HS-111" })).error === "alkop", "al gekoppeld: niet nog eens");
  await call(T["HS-110"], { op: "kv", d: today, met: "HS-111", van: 0 }); r = await call(T["HS-105"], { op: "kvok", d: today, pid: "HS-110", ok: false }); ok(r.ok && r.st === "nee" && (await call(T["HS-110"], { op: "kv" })).vragen.some((q) => q.d === today && q.st === "nee"), "verkeersleiding wijst af (vandaag), aanvrager ziet het");
  await call(T["HS-110"], { op: "kv", d: today, met: "HS-111", van: 0 }); r = await call(T["HS-110"], { op: "kvweg", d: today }); ok(r.ok && !(await call(ADM, { op: "list", d: today })).kv.length, "opnieuw aangevraagd en ingetrokken"); }

console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
