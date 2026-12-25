// Worker-test: planning en bijsturing (?hsrooster). Plannen, bijsturen met akkoord / niet akkoord, aanvragen met terugval,
// alleen je eigen dienst zien, alleen de beheerder plant, wat gereden is blijft staan, en geen verloren wijzigingen bij botsingen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/rooster.mjs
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

// register en logins
await kern({ op: "mset", k: "hspers", key: "HS-102", val: { nm: "Jules Martin", fn: "mc", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-103", val: { nm: "Sara Vos", fn: "co", tr: 1 } });
await kern({ op: "mset", k: "hspers", key: "HS-104", val: { nm: "Jamison", fn: "co", tr: 1, sp: "Adlersteen Centraal" } });
const ADM = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "482915" }), env, ctx)).json()).token;
const P102 = (await kern({ op: "sesNew", via: "pin", pid: "HS-102", role: "pers" })).token;
const P103 = (await kern({ op: "sesNew", via: "pin", pid: "HS-103", role: "pers" })).token;

const today = new Date(Date.now() + 36e5).toISOString().slice(0, 10), tomorrow = new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
const now = Date.now(), min = 6e4;
const rit = (nr, a, b, t0, t1, sp) => ({ k: "rit", nr, a: a.toLowerCase(), an: a, anf: a, b: b.toLowerCase(), bn: b, bnf: b, t0, t1, sp: sp || "1" });
// vandaag: 3006 is al gereden, dan pauze, dan 3008 en 3018
const D0 = [rit("3006", "Diest", "Turnhout", now - 90 * min, now - 30 * min, "4"), { k: "pz", a: "turnhout", an: "Turnhout", anf: "Turnhout", t0: now - 30 * min, t1: now + 20 * min }, rit("3008", "Turnhout", "Diest", now + 20 * min, now + 80 * min, "2"), rit("3018", "Diest", "Herentals", now + 95 * min, now + 150 * min)];

// 1. rechten
let r = await call(P102, { op: "save", d: today, pid: "HS-102", rev: 0, items: D0 });
ok(r._s === 403 && r.error === "rol", "personeel kan niet plannen");
r = await call(ADM, { op: "save", d: today, pid: "HS-999", rev: 0, items: D0 });
ok(r.error === "pers", "alleen collega's uit het register");
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: 0, items: [D0[0], Object.assign({}, D0[2], { t0: now - 40 * min })] });
ok(r.error === "overlap", "ritten die over elkaar heen vallen worden geweigerd");

// 2. plannen (vandaag nog niets → direct de dienst, geen akkoord nodig)
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: 0, items: D0 });
ok(r.ok && !r.bij && r.dienst.rev === 1 && r.dienst.items.length === 4 && !r.dienst.pend, "dienst gepland: geldt meteen, versie 1");
ok(r.dienst.nm === "Jules Martin" && r.dienst.fn === "mc", "naam en functie komen uit het register");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-103", rev: 0, items: [rit("5004", "Adlersbrunn", "Gendtricht", now + 864e5, now + 864e5 + 60 * min)] });
ok(r.ok, "dienst voor morgen gepland");

// 3. alleen je eigen dienst
r = await call(P102, { op: "mine" });
ok(r.ok && r.pid === "HS-102" && r.list.length === 1 && r.list[0].d === today, "HS-102 ziet alleen zijn eigen dienst");
r = await call(P103, { op: "mine", pid: "HS-102" });
ok(r.pid === "HS-103" && r.list.length === 1 && r.list[0].d === tomorrow, "HS-103 kan niet bij de dienst van HS-102 (ziet alleen zijn eigen dienst van morgen)");
r = await call(P103, { op: "list", d: today });
ok(r._s === 403, "personeel kan de planning niet inzien");
r = await call(ADM, { op: "mine", pid: "HS-102" });
ok(r.list.length === 1, "beheerder kan HS In dienst gebruiken als een collega (met personeelsnummer)");

// 4. bijsturen: wat gereden is blijft staan, nieuw deel wacht op akkoord
const D1 = [rit("9999", "X", "Y", now - 90 * min, now - 30 * min), D0[1], rit("3011", "Turnhout", "Herentals", now + 20 * min, now + 78 * min, "2"), rit("3018", "Herentals", "Diest", now + 95 * min, now + 150 * min)];
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: 0, items: D1 });
ok(r._s === 409 && r.error === "rev" && r.cur && r.cur.rev === 1, "verouderde versie: botsing gemeld, niets overschreven");
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: 1, items: D1, x: "3008 rijdt niet" });
ok(r.ok && r.bij && r.dienst.pend && r.dienst.pend.st === "open", "bijsturen vandaag: wijziging wacht op akkoord");
ok(r.dienst.items[2].nr === "3008", "tot het akkoord geldt de oude dienst");
ok(r.dienst.pend.items[0].nr === "3006" && r.dienst.pend.items[2].nr === "3011", "al gereden rit 3006 blijft staan (de 9999 van de editor telt niet)");
r = await call(P102, { op: "mine" });
ok(r.list[0].pend && r.list[0].pend.st === "open", "HS-102 ziet de wijziging");

// 5. niet akkoord
DM.length = 0;
r = await call(P102, { op: "ack", ok: false, why: "rit", x: "te krap" });
ok(r.ok && r.dienst.pend.st === "nok" && r.dienst.items[2].nr === "3008", "niet akkoord: oude dienst blijft gelden");
ok(DM.length === 1 && /Niet akkoord/.test(DM[0].embeds[0].title), "beheerder krijgt een Discord-bericht");
r = await call(P102, { op: "ack", ok: true });
ok(r._s === 409 && r.error === "al", "na niet akkoord kan je niet alsnog akkoord geven op dezelfde wijziging");
r = await call(ADM, { op: "list", d: today });
ok(r.inbox.length === 1 && r.inbox[0].pid === "HS-102", "niet akkoord staat in de postbak van de planning");

// 6. opnieuw bijsturen → akkoord
const rv = r.list.find((x) => x.pid === "HS-102").rev;
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: rv, items: D1.slice(0, 2).concat([rit("3013", "Turnhout", "Herentals", now + 35 * min, now + 90 * min, "3")]) });
ok(r.ok && r.dienst.pend.st === "open", "opnieuw bijgestuurd");
r = await call(P103, { op: "ack", ok: true });
ok(!r.ok, "een andere collega kan niet akkoord geven voor HS-102");
r = await call(P102, { op: "ack", ok: true });
ok(r.ok && r.dienst.pend.st === "ok" && r.dienst.items.map((i) => i.nr || i.k).join() === "3006,pz,3013", "akkoord: de nieuwe dienst geldt");
r = await call(ADM, { op: "list", d: today });
ok(r.inbox.length === 0, "postbak weer leeg");

// 7. bijsturing vragen + terugval
DM.length = 0;
r = await call(P102, { op: "req", why: "rit", x: "vertraging +12", wh: { st: "Turnhout", tr: "3006", nx: "3013 om 08:39" } });
const fb = r.dienst && r.dienst.req.fb, nx = now + 35 * min;
ok(r.ok && r.dienst.req.st === "open", "aanvraag staat open");
ok(Math.abs(fb - Math.min(Date.now() + 15 * min, nx - 5 * min)) < 5000, "terugval: 15 min, of 5 min voor de volgende rit als dat eerder is");
ok(DM.length === 1 && /Bijsturing gevraagd/.test(DM[0].embeds[0].title) && /Turnhout/.test(DM[0].embeds[0].description), "beheerder krijgt de aanvraag met plaats en trein in Discord");
r = await call(ADM, { op: "list", d: today });
const v7 = r.inbox.find((x) => x.pid === "HS-102");
ok(v7 && v7.req.st === "open", "aanvraag staat in de postbak");
r = await call(ADM, { op: "keep", d: today, pid: "HS-102", rev: v7.rev });
ok(r.ok && r.dienst.req.st === "done" && r.dienst.req.keep === 1, "beheerder: geen wijziging, oorspronkelijke dienst");
r = await call(P102, { op: "req", why: "mat" });
r = await call(ADM, { op: "save", d: today, pid: "HS-102", rev: r.dienst.rev, items: D1 });
ok(r.ok && r.dienst.req.st === "done", "bijsturen beantwoordt de open aanvraag");

// 8. gelijktijdig: akkoord en een nieuwe aanvraag tegelijk → geen verloren wijzigingen
const R8 = await Promise.all([call(P102, { op: "ack", ok: true }), call(P102, { op: "req", why: "stop" })]);
r = await call(P102, { op: "mine" });
ok(R8.every((x) => x.ok) && r.list[0].pend.st === "ok" && r.list[0].req.st === "open", "akkoord en aanvraag tegelijk: allebei bewaard");
ok(r.list[0].log.length >= 8 && r.list[0].log.some((l) => l.a === "nok") && r.list[0].log.some((l) => l.a === "keep"), "alles staat in het logboek van de dienst");

// 9. verwijderen
r = await call(ADM, { op: "del", d: today, pid: "HS-102", rev: r.list[0].rev });
ok(r.error === "loopt", "een lopende dienst kan niet weg");
r = await call(ADM, { op: "list", d: tomorrow });
r = await call(ADM, { op: "del", d: tomorrow, pid: "HS-103", rev: r.list[0].rev });
ok(r.ok, "dienst van morgen verwijderd");
r = await call(ADM, { op: "save", d: "2020-01-01", pid: "HS-102", rev: 0, items: D0 });
ok(r.error === "voorbij", "geen diensten in het verleden plannen");

// 10. begin, eind en passagieren
const T2 = Date.parse(tomorrow + "T06:00:00+01:00"), ps = (nr, a, b, t0, t1) => Object.assign(rit(nr, a, b, t0, t1), { k: "ps" });
const beg = { a: "diest", an: "Diest", anf: "Diest", t: T2 + 30 * min }, end = { a: "diest", an: "Diest", anf: "Diest", t: T2 + 300 * min };
const DD = [rit("3006", "Diest", "Turnhout", T2 + 42 * min, T2 + 90 * min), rit("3017", "Turnhout", "Lier", T2 + 200 * min, T2 + 250 * min), ps("3022", "Lier", "Diest", T2 + 252 * min, T2 + 284 * min)];
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-102", rev: 0, items: DD, beg, end });
ok(r.ok && r.dienst.beg.an === "Diest" && r.dienst.end.t === end.t && r.dienst.items[2].k === "ps", "dienst met aanmelden, uit dienst en een meerijdrit (passagieren) opgeslagen");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-102", rev: 1, items: DD, beg: Object.assign({}, beg, { t: T2 + 60 * min }), end });
ok(r.error === "ends", "aanmelden na de eerste rit wordt geweigerd");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-102", rev: 1, items: DD, beg, end: Object.assign({}, end, { t: T2 + 270 * min }) });
ok(r.error === "ends", "uit dienst voor het einde van de laatste rit wordt geweigerd");
r = await call(P102, { op: "mine" });
ok(r.list.find((x) => x.d === tomorrow).end.an === "Diest", "collega ziet zijn uit-dienst-station");
// bijsturen: alleen het eindstation verandert → wacht op akkoord
const T0 = Date.now(), b2 = { a: "diest", an: "Diest", anf: "Diest", t: T0 - 60 * min }, I2 = [rit("3011", "Diest", "Lier", T0 - 50 * min, T0 + 20 * min)];
await call(ADM, { op: "save", d: today, pid: "HS-103", rev: 0, items: I2, beg: b2, end: { a: "lier", an: "Lier", anf: "Lier", t: T0 + 30 * min } });
let v10 = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103");
r = await call(ADM, { op: "save", d: today, pid: "HS-103", rev: v10.rev, items: I2, beg: Object.assign({}, b2, { an: "Elders", t: T0 - 70 * min }), end: { a: "turnhout", an: "Turnhout", anf: "Turnhout", t: T0 + 40 * min } });
ok(r.ok && r.bij && r.dienst.pend.end.an === "Turnhout" && r.dienst.end.an === "Lier", "ander eindstation = bijsturing: wacht op akkoord, oude eindstation geldt nog");
ok(r.dienst.pend.beg.an === "Diest", "al aangemeld: het begin ligt vast (Elders wordt genegeerd)");
r = await call(P103, { op: "ack", ok: true });
ok(r.ok && r.dienst.end.an === "Turnhout" && r.dienst.beg.an === "Diest", "akkoord: nieuw eindstation geldt");
// uit dienst op een ander station
r = await call(P103, { op: "uit", st: "Lier" });
ok(r.ok && r.dienst.uit.elders && r.dienst.log[0].a === "uit" && /gepland: Turnhout/.test(r.dienst.log[0].x), "uit dienst in Lier in plaats van Turnhout: in het logboek");
r = await call(P103, { op: "uit", st: "Turnhout" });
ok(r.ok && !r.dienst.uit.elders, "uit dienst op het geplande station: geen afwijking");

// 11. lijnen zonder eerste treinnummer: de rit wordt toch opgeslagen
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-104", rev: 0, items: [Object.assign(rit("", "Adlersteen Centraal", "Rutledge Centraal", T2 + 60 * min, T2 + 120 * min), { nr: "" })] });
ok(r.ok && r.dienst.items[0].nr === "", "rit zonder treinnummer opgeslagen (lijn zonder eerste treinnummer in HS-net)");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-104", rev: 1, items: [Object.assign(rit("1", "Adlersteen Centraal", "", T2 + 60 * min, T2 + 120 * min), { bn: "" })] });
ok(r.error === "items", "rit zonder eindstation blijft geweigerd");

// 12. planning accepteren (Mijn planning) en een bericht voor de beheerder
DM.length = 0;
r = await call(P102, { op: "bev", d: tomorrow });
ok(r.ok && r.dienst.bev && r.dienst.log[0].a === "bev", "collega accepteert zijn planning van morgen (in het logboek)");
ok(DM.some((x) => x.embeds[0].title === "Planning geaccepteerd: Jules Martin" && x.embeds[0].color === 0x1fd38a && /Aanmelden in Diest, uit dienst in Diest/.test(x.embeds[0].description)), "Discord: 'Planning geaccepteerd' met dag, tijden en begin/eind");
ok((await call(P102, { op: "bev", d: tomorrow })).error === "al", "twee keer accepteren kan niet");
ok((await call(P103, { op: "bev", d: tomorrow, pid: "HS-102" })).error === "geen", "alleen je eigen planning (een ander nummer telt niet)");
ok((await call(P102, { op: "bev", d: "2020-01-01" })).error === "dag", "geen dagen in het verleden");
let v12 = (await call(ADM, { op: "list", d: tomorrow })).list.find((x) => x.pid === "HS-102");
r = await call(ADM, { op: "save", d: tomorrow, pid: "HS-102", rev: v12.rev, items: DD.slice(0, 2), beg, end: Object.assign({}, end, { t: T2 + 260 * min }) });
ok(r.ok && !r.dienst.bev, "planning aangepast: opnieuw accepteren nodig");
DM.length = 0; v12 = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103");
r = await call(ADM, { op: "save", d: today, pid: "HS-103", rev: v12.rev, items: I2, beg: b2, end: { a: "lier", an: "Lier", anf: "Lier", t: T0 + 45 * min } });
ok(r.ok && r.bij && (await call(P103, { op: "bev" })).error === "pend", "bijsturing open: accepteren gaat via Akkoord op de bijsturing");
r = await call(P103, { op: "ack", ok: true });
ok(r.ok && r.dienst.bev && DM.some((x) => x.embeds[0].title === "Bijsturing geaccepteerd: Sara Vos"), "akkoord op een bijsturing: geaccepteerd en een Discord-bericht");

// 13. stand uit HS In dienst voor "Wie is waar"
v12 = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103");
r = await call(P103, { op: "stand", k: "rit", tr: "3011", st: "Diest" });
let L13 = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103");
ok(r.ok && L13.stand && L13.stand.k === "rit" && L13.stand.tr === "3011" && L13.rev === v12.rev, "stand opgeslagen en in de lijst, rev van de dienst blijft gelijk (geen botsing met bijsturen)");
ok((await call(ADM, { op: "stand", pid: "HS-104", k: "in", st: "Lier" })).error === "geen", "geen dienst vandaag: geen stand");
ok((await call(P103, { op: "stand", k: "xx" })).error === "k", "alleen in, rit of pz");
ok(!(await call(ADM, { op: "list", d: tomorrow })).list.some((x) => x.stand), "stand alleen bij vandaag");
r = await (await W.fetch(new Request("https://x/?hsrooster=1", { method: "POST", body: JSON.stringify({ op: "stand", k: "in", st: "x" }) }), env, ctx)).json();
ok(!r.ok, "zonder inlog geen stand");

// 14. de beheerder accepteert met de hoofdcode zijn eigen dienst ("Dit ben ik" in HS-personeel)
const PS = async (b) => (await (await W.fetch(new Request("https://x/?hspers=1", { method: "POST", body: JSON.stringify(Object.assign({ token: ADM }, b)) }), env, ctx)).json());
await call(ADM, { op: "save", d: tomorrow, pid: "HS-103", rev: 0, items: [rit("5004", "Adlersbrunn", "Gendtricht", T2 + 400 * min, T2 + 460 * min)] }).catch(() => {});
let l14 = (await call(ADM, { op: "list", d: tomorrow })).list.find((x) => x.pid === "HS-103");
if (l14 && l14.bev) { await call(ADM, { op: "save", d: tomorrow, pid: "HS-103", rev: l14.rev, items: [rit("5005", "Adlersbrunn", "Gendtricht", T2 + 400 * min, T2 + 460 * min)] }); }
ok((await call(ADM, { op: "bev", d: tomorrow, pid: "HS-103" })).error === "ik", "hoofdcode: niet accepteren voor een ander");
r = await PS({ op: "save", old: "HS-103", pid: "HS-103", nm: "Sara Vos", fn: "co", tr: true, ik: true });
ok(r.ok && r.list.find((x) => x.pid === "HS-103").ik && !r.list.find((x) => x.pid === "HS-102").ik, "HS-personeel: 'Dit ben ik' bij één nummer");
r = await PS({ op: "save", old: "HS-102", pid: "HS-102", nm: "Jules Martin", fn: "mc", tr: true, ik: true });
ok(r.list.find((x) => x.pid === "HS-102").ik && !r.list.find((x) => x.pid === "HS-103").ik, "een ander nummer kiezen haalt het vorige weg");
await PS({ op: "save", old: "HS-103", pid: "HS-103", nm: "Sara Vos", fn: "co", tr: true, ik: true });
r = await call(ADM, { op: "bev", d: tomorrow, pid: "HS-103" });
ok(r.ok && r.dienst.bev, "hoofdcode: eigen dienst (Dit ben ik) accepteren lukt");
// eigen dienst vandaag bijsturen met de hoofdcode: akkoord geven op je eigen bijsturing
{ let l = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103");
  if (!l) { await call(ADM, { op: "save", d: today, pid: "HS-103", rev: 0, items: [rit("5020", "Adlersbrunn", "Gendtricht", now + 30 * min, now + 70 * min)] }); l = (await call(ADM, { op: "list", d: today })).list.find((x) => x.pid === "HS-103"); }
  r = await call(ADM, { op: "save", d: today, pid: "HS-103", rev: l.rev, items: [rit("5021", "Adlersbrunn", "Gendtricht", now + 80 * min, now + 120 * min)] });
  ok(r.ok && r.dienst.pend && r.dienst.pend.st === "open", "hoofdcode: eigen dienst bijgestuurd, wacht op akkoord");
  ok((await call(ADM, { op: "ack", ok: true, d: today, pid: "HS-102" })).error === "ik", "hoofdcode: geen akkoord voor een ander");
  r = await call(ADM, { op: "ack", ok: true, d: today, pid: "HS-103" });
  ok(r.ok && r.dienst.pend.st === "ok" && r.dienst.items.some((x) => x.nr === "5021"), "hoofdcode: akkoord op je eigen bijsturing lukt"); }

// 15. vrij en verlof
const dP = (k) => new Date(Date.parse(today + "T12:00:00Z") + k * 864e5).toISOString().slice(0, 10);
r = await call(ADM, { op: "save", d: dP(4), pid: "HS-102", rev: 0, vrij: "vrij", x: "Kerstavond" });
ok(r.ok && r.dienst.vrij === "vrij" && r.dienst.vx === "Kerstavond" && !r.dienst.items.length && r.dienst.log[0].a === "vrij", "vrije dag gepland (geen ritten, met notitie, in het logboek)");
ok((await call(P102, { op: "bev", d: dP(4) })).error === "vrij", "vrije dag hoeft niet geaccepteerd te worden");
ok((await call(P102, { op: "save", d: dP(5), pid: "HS-102", rev: 0, vrij: "vrij" })).error === "rol", "collega kan geen vrij plannen");
let v15 = (await call(ADM, { op: "list", d: dP(4) })).list.find((x) => x.pid === "HS-102");
r = await call(ADM, { op: "save", d: dP(4), pid: "HS-102", rev: v15.rev, items: [rit("3006", "Diest", "Turnhout", Date.parse(dP(4) + "T08:00:00+01:00"), Date.parse(dP(4) + "T09:00:00+01:00"))] });
ok(r.ok && !r.dienst.vrij && r.dienst.items.length === 1, "toch een dienst: vrij is weg");
await call(ADM, { op: "save", d: dP(8), pid: "HS-103", rev: 0, items: [rit("3007", "Lier", "Diest", Date.parse(dP(8) + "T08:00:00+01:00"), Date.parse(dP(8) + "T09:00:00+01:00"))] });
r = await call(ADM, { op: "vrijreeks", pid: "HS-103", d0: dP(7), d1: dP(11), vrij: "verlof", x: "op vakantie" });
ok(r.error === "conflict" && r.days.length === 1 && r.days[0] === dP(8), "reeks over een bestaande dienst: eerst vragen (conflict met die dag)");
r = await call(ADM, { op: "vrijreeks", pid: "HS-103", d0: dP(7), d1: dP(11), vrij: "verlof", x: "op vakantie", vervang: true });
const L15 = (await call(P103, { op: "mine", n: 7 })).list;
ok(r.ok && r.n === 5 && L15.filter((x) => x.vrij === "verlof").length === 0, "5 dagen verlof gepland");
const all15 = []; for (let k = 7; k <= 11; k++) all15.push((await call(ADM, { op: "list", d: dP(k) })).list.find((x) => x.pid === "HS-103"));
ok(all15.every((x) => x && x.vrij === "verlof" && x.vx === "op vakantie" && x.van === dP(7) && x.tot === dP(11) && !x.items.length), "alle 5 dagen verlof, ook de dag met de dienst (vervangen)");
ok((await call(ADM, { op: "vrijreeks", pid: "HS-103", d0: dP(1), d1: dP(40), vrij: "vrij" })).error === "lang", "maximaal 31 dagen");
ok((await call(ADM, { op: "vrijreeks", pid: "HS-103", d0: "2020-01-01", d1: "2020-01-02", vrij: "vrij" })).error === "voorbij", "niet in het verleden");
ok((await call(P103, { op: "vrijreeks", pid: "HS-103", d0: dP(1), d1: dP(2), vrij: "vrij" })).error === "rol", "collega kan geen reeks plannen");

// Collega's: planning van anderen zien (alleen lezen, alleen voor dienstfuncties)
await kern({ op: "mset", k: "hspers", key: "HS-105", val: { nm: "Kees Kantoor", fn: "kt", tr: 0 } });
const P105 = (await kern({ op: "sesNew", via: "pin", pid: "HS-105", role: "pers" })).token;
await call(ADM, { op: "save", d: dP(3), pid: "HS-103", rev: 0, items: [rit("3010", "Diest", "Turnhout", Date.parse(dP(3) + "T08:00:00"), Date.parse(dP(3) + "T09:00:00"))], beg: { a: "diest", an: "Diest", t: Date.parse(dP(3) + "T07:40:00") } });
const vr = await call(ADM, { op: "vrijreeks", pid: "HS-104", d0: dP(6), d1: dP(6), vrij: "verlof", vx: "Bruiloft zus" });
let tm = await call(P102, { op: "team" });
ok(tm.ok && !tm.ppl.find((x) => x.pid === "HS-102") && !tm.ppl.find((x) => x.pid === "HS-105") && tm.ppl.find((x) => x.pid === "HS-103").nm === "Sara V.", "Collega's: anderen met een dienstfunctie, ingekorte naam, zonder jezelf en zonder kantoor");
const t3 = tm.days[dP(3)]["HS-103"];
ok(t3 && t3.items.length === 1 && t3.items[0].nr === "3010" && t3.beg.an === "Diest" && !("bev" in t3) && !("log" in t3) && !("req" in t3) && !("pend" in t3), "Collega's: hele dienst, zonder akkoord, logboek, aanvragen of open bijsturing");
const tm3 = await call(P103, { op: "team" });
ok(vr.ok && !tm3.days[dP(6)]["HS-104"] && !JSON.stringify(tm3).includes("Bruiloft") && !JSON.stringify(tm3).includes("verlof"), "Collega's: verlof is gewoon geen dienst, zonder reden");
ok((await call(P105, { op: "team" }))._s === 403, "Collega's: kantoor/overig mag het niet zien");

globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
if (fails) process.exit(1);
