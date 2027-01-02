// Meldingen van reizigers in de Worker: node tests/mld.mjs (na het bundelen naar /tmp/worker.mjs, zoals tests/abo.mjs)
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default;
const M = new Map(), DC = [];
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim", DISCORD_BOT_TOKEN: "x", DISCORD_CHANNEL_ID: "111", DISCORD_OWNER_ID: "999" }, ctx = { waitUntil() {} };
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://discord.com/")) { DC.push({ u, b: o && o.body ? JSON.parse(o.body) : null }); return new Response(JSON.stringify(u.endsWith("/users/@me/channels") ? { id: "dm42" } : { id: "m1" }), { status: 200 }); } return realFetch(u, o); };
const call = async (qs, body, ip) => (await W.fetch(new Request("https://x/?" + qs, { method: "POST", body: JSON.stringify(body || {}), headers: { "CF-Connecting-IP": ip || "1.2.3.4" } }), env, ctx)).json();
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const token = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "geheim" }), env, ctx)).json()).token;

ok((await call("hsmldn=1", { cat: "onzin", x: "Hallo daar", waar: { t: "st", st: "Assen" } })).error === "cat", "onbekende soort geweigerd");
ok((await call("hsmldn=1", { cat: "overlast", x: "kort", waar: { t: "st", st: "Assen" } })).error === "x", "te korte omschrijving geweigerd");
ok((await call("hsmldn=1", { cat: "overlast", x: "Harde muziek in de trein", waar: { t: "tr", tr: "" } })).error === "waar", "trein zonder nummer geweigerd");
let r = await call("hsmldn=1", { cat: "agressie", x: "Iemand scheldt reizigers uit in rijtuig 3", waar: { t: "tr", tr: "IC 2014", wg: "3", st: "Gendtricht" } });
ok(r.ok && r.sec && r.mld.nr === "HS-MLD-0001" && r.mld.st === "open", "melding aangemaakt met sleutel voor de melder");
const nr = r.mld.nr, sec = r.sec;
const chan = DC.filter((d) => d.u.includes("/channels/111/")), dmOpen = DC.filter((d) => d.u.endsWith("/users/@me/channels")), dm = DC.filter((d) => d.u.includes("/channels/dm42/") && !/hoofdcode/.test(JSON.stringify(d.b))); // los van het bericht over de login met de hoofdcode
ok(chan.length === 1 && chan[0].b.embeds[0].title.includes("HS-MLD-0001"), "bericht in het Discord-systeemkanaal");
ok(dmOpen.length === 1 && dmOpen[0].b.recipient_id === "999" && dm.length === 1 && dm[0].b.content.startsWith("🚨"), "privébericht aan de eigenaar (met 🚨 bij agressie)");
ok(!JSON.stringify(DC).includes("1.2.3.4"), "geen IP-adres naar Discord");
const em = dm[0].b.embeds[0], ef = (n) => (em.fields.find((f) => f.name.includes(n)) || {}).value || "";
ok(/^(Goedemorgen|Goedemiddag|Goedenavond|Goedenacht)! 👋$/.test(em.title) && ef("Zo pak je hem op").includes("Oppakken") && ef("Waar") === "Trein IC 2014 (rijtuig 3), bij Gendtricht" && ef("Eerst") && em.timestamp, "privébericht als embed: begroeting, melding, eerst waarschuwen, hoe je hem oppakt");
ok(dm[0].b.components[0].components[0].url === "https://mister-yoshi.github.io/hs_diensten.html?na=meldingen&nr=HS-MLD-0001" && em.url === dm[0].b.components[0].components[0].url && dm[0].b.content.length < 60, "privébericht: knop en titel naar de melding, korte regel voor de pushmelding");
if (process.env.TOON) console.log(JSON.stringify(dm[0].b, null, 1));
for (let i = 0; i < 4; i++) await call("hsmldn=1", { cat: "vies", x: "Toilet is kapot en vies", waar: { t: "st", st: "Assen" } }, "5.5.5.5");
ok((await call("hsmldn=1", { cat: "vies", x: "Toilet is kapot en vies", waar: { t: "st", st: "Assen" } }, "5.5.5.5")).ok, "vijfde melding binnen een uur mag nog");
ok((await call("hsmldn=1", { cat: "vies", x: "Toilet is kapot en vies", waar: { t: "st", st: "Assen" } }, "5.5.5.5")).error === "veel", "zesde binnen een uur geweigerd (spam)");
ok(DC.filter((d) => d.u.endsWith("/users/@me/channels")).length === 1, "privékanaal wordt onthouden (één keer openen)");
// personeel
ok((await call("hsmld=1", { token: "fout", op: "list" })).error === "token", "personeel: zonder toegang geweigerd");
r = await call("hsmld=1", { token, op: "list" }); ok(r.ok && r.list.length === 6 && !("sec" in r.list[0]), "lijst zonder sleutels");
ok((await call("hsmld=1", { token, op: "pak", nr })).error === "pid", "oppakken vraagt een Personeel ID");
r = await call("hsmld=1", { token, op: "pak", nr, pid: "40217", x: "Conducteur is onderweg" });
ok(r.ok && r.mld.st === "opgepakt" && r.mld.pid === "40217", "opgepakt door 40217");
r = await call("hsmlds=1", { list: [{ nr, sec }, { nr: "HS-MLD-0002", sec: "fout" }] });
ok(r.ok && r.list[0].mld.st === "opgepakt" && r.list[0].mld.msg.length === 1 && r.list[1].weg, "melder ziet de status; vreemde sleutel geeft niets");
r = await call("hsmld=1", { token, op: "st", nr, st: "opgelost", pid: "40217", x: "Persoon is bij Gendtricht uit de trein gezet." });
ok(r.ok && r.mld.st === "opgelost", "opgelost");
r = await call("hsmldm=1", { nr, sec, x: "Hij is weer ingestapt!" });
ok(r.ok && r.mld.st === "opgepakt", "reactie van de melder opent de melding weer");
const dm2 = DC.filter((d) => d.u.includes("/channels/dm42/")).pop().b.embeds[0];
ok(dm2.description.includes("heeft gereageerd") && JSON.stringify(dm2.fields).includes("opgepakt door **40217**") && !JSON.stringify(dm2.fields).includes("Eerst"), "privébericht bij een reactie: wie hem heeft opgepakt");
ok((await call("hsmldm=1", { nr, sec: "fout", x: "hoi" })).error === "weg", "reageren zonder sleutel geweigerd");
ok((await call("hsmld=1", { token, op: "del", nr })).ok && (await call("hsmlds=1", { list: [{ nr, sec }] })).list[0].weg, "verwijderen");
globalThis.fetch = realFetch;
console.log("\n" + (n - fails) + " van " + n + " meldingstests geslaagd");
process.exit(fails ? 1 : 0);
