// Worker-test voor HS-abonnementen: aanmaken, koppelen (eenmalig), code controleren, oude code, intrekken, nieuwe link, verwijderen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/abo.mjs
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix }) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) };
const env = { HS_KV: KV, DIENSTEN_CODE: "geheim" }, ctx = { waitUntil() {} };
const call = async (qs, body) => (await W.fetch(new Request("https://x/?" + qs, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined }), env, ctx)).json();
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const token = (await (await W.fetch(new Request("https://x/?unlock=1", { method: "POST", body: "geheim" }), env, ctx)).json()).token;
const b64 = (u) => Buffer.from(u).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const mac = async (sec, nr, st) => { const k = await crypto.subtle.importKey("raw", Buffer.from(sec.replace(/-/g, "+").replace(/_/g, "/"), "base64"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("HSAB1." + nr + "." + st))).slice(0, 12)); };

ok((await call("hsab=1", { token: "fout", op: "list" })).error === "token", "beheer zonder geldige toegang geweigerd");
ok((await call("hsab=1", { token, op: "save", naam: "", prod: ["vrij"], van: "2026-01-01", tot: "2026-12-31" })).error === "naam", "naam verplicht");
ok((await call("hsab=1", { token, op: "save", naam: "X", prod: ["onzin"], van: "2026-01-01", tot: "2026-12-31" })).error === "prod", "onbekend product geweigerd");
let r = await call("hsab=1", { token, op: "save", naam: "Test P.", prod: ["pers", "vrij"], kl: 1, van: "2026-01-01", tot: "2099-12-31" });
ok(r.ok && /^HS-AB-0001$/.test(r.pass.nr) && r.k, "aanmaken geeft nummer en koppellink");
const nr = r.pass.nr;
// Personeel ID (alleen bij abonnement Personeel, uniek, zichtbaar in de lijst voor HS In dienst)
const rp = await call("hsab=1", { token, op: "save", nr, naam: "Test P.", prod: ["pers", "vrij"], kl: 1, van: "2026-01-01", tot: "2099-12-31", pid: "40217" });
ok(rp.ok && rp.pass.pid === "40217", "Personeel ID opgeslagen");
ok((await call("hsab=1", { token, op: "save", naam: "Ander", prod: ["pers"], van: "2026-01-01", tot: "2099-12-31", pid: "40217" })).error === "piddub", "dubbel Personeel ID geweigerd");
ok((await call("hsab=1", { token, op: "save", naam: "Ander", prod: ["pers"], van: "2026-01-01", tot: "2099-12-31", pid: "40 217<x>" })).error === "pid", "ongeldig Personeel ID geweigerd");
let r2 = await call("hsab=1", { token, op: "save", naam: "Klant", prod: ["vrij"], van: "2026-01-01", tot: "2099-12-31", pid: "999" });
ok(r2.ok && !r2.pass.pid, "geen Personeel ID zonder abonnement Personeel");
await call("hsab=1", { token, op: "del", nr: r2.pass.nr });
ok((await call("hsab=1", { token, op: "list" })).list.some((p) => p.pid === "40217"), "lijst geeft Personeel ID mee");
const kp = await call("hsabk=1", { k: r.k });
ok(kp.ok && kp.sec && kp.pass.gekoppeld, "koppelen geeft toestelsleutel");
ok((await call("hsabk=1", { k: r.k })).error === "verlopen", "koppellink werkt maar één keer");
const st = Math.floor(Date.now() / 30000), code = (s) => mac(kp.sec, nr, s).then((m) => "HSAB1." + nr + "." + s + "." + m);
r = await call("hsabc=" + encodeURIComponent(await code(st)));
ok(r.ok && r.nu.ok && r.nu.w === "vrij" && r.pass.naam === "Test P.", "verse code: geldig, vrij reizen");
ok(!JSON.stringify(r).includes(kp.sec), "controle geeft de sleutel niet terug");
ok((await call("hsabc=" + encodeURIComponent(await code(st - 6)))).error === "oud", "code van 3 minuten oud afgekeurd (screenshot)");
ok((await call("hsabc=" + encodeURIComponent("HSAB1." + nr + "." + st + ".AAAAAAAAAAAAAAAA"))).error === "mac", "nagemaakte code afgekeurd");
await call("hsab=1", { token, op: "intrek", nr, in: true });
ok((await call("hsabc=" + encodeURIComponent(await code(st)))).nu.w === "in", "ingetrokken abonnement afgekeurd");
await call("hsab=1", { token, op: "intrek", nr, in: false });
r = await call("hsab=1", { token, op: "link", nr });
ok(r.k && (await call("hsabs=1", { nr, s: st, m: await mac(kp.sec, nr, st) })).error === "ontkoppeld", "nieuwe koppellink ontkoppelt de oude telefoon");
ok((await call("hsab=1", { token, op: "tk", nr, t: "eyJ2IjoxLCJrIjoiYXoiLCJ0Ijp7ImlkIjoiSFMtMDAwMSJ9LCJiIjoiQUFBQSJ9" })).ok, "kaartje naar abonnementhouder sturen");
ok((await call("hsab=1", { token, op: "tk", nr, t: "eyJ2IjoxLCJrIjoicXIiLCJ0Ijp7ImlkIjoiSFMtMSJ9fQ" })).error === "tk", "QR-kaartje sturen wordt geweigerd (alleen Aztec)");
ok((await call("hsab=1", { op: "tk", nr, t: "eyJ2IjoxLCJrIjoiYXoiLCJ0Ijp7ImlkIjoiSFMtMDAwMSJ9LCJiIjoiQUFBQSJ9" })).ok !== true && (await call("hsab=1", { token, op: "tk", nr, t: "<script>" })).error === "tk", "kaartje sturen: alleen personeel, alleen geldige inhoud");
const lst = (await call("hsab=1", { token, op: "list" })).list;
ok(lst.length === 1 && !("sec" in lst[0]) && !("kc" in lst[0]), "lijst zonder sleutels");
ok((await call("hsab=1", { token, op: "del", nr })).ok && ![...M.keys()].some((k) => k.startsWith("hsab:") || k.startsWith("hsabk:") || k.startsWith("hsabtk:")), "verwijderen laat niets achter");
// daluren op feestdagen (NL, zonder Koningsdag) en op bijzondere dagen uit HS Net
const A = globalThis.HSABO, at = (s) => Date.parse(s);
ok(A.nu(at("2027-03-29T08:00:00+02:00")).dal && A.nu(at("2027-12-25T08:00:00+01:00")).dal && A.nu(at("2027-05-06T08:00:00+02:00")).dal, "Tweede Paasdag, Kerst en Hemelvaart om 08:00 zijn dal");
ok(!A.nu(at("2027-04-27T08:00:00+02:00")).dal, "Koningsdag om 08:00 is geen dal (koninklijke feestdag)");
ok(!A.nu(at("2027-03-30T08:00:00+02:00")).dal, "gewone dinsdag om 08:00 is spits");
M.set("hsnet-v1", JSON.stringify({ cal: [{ d: "2027-06-08", n: "Stadsfeest" }] }));
await call("hsabc=x"); // laadt de bijzondere dagen
ok(A.nu(at("2027-06-08T08:00:00+02:00")).dal && A.geldig({ prod: ["dal40"], kl: 2 }, at("2027-06-08T08:00:00+02:00")).w === "k40", "bijzondere dag uit HS Net is dal (40% geldt)");
ok(!A.nu(at("2027-06-08T08:00:00+02:00")).wk, "feestdag telt niet als weekend");
console.log("\n" + (n - fails) + " van " + n + " abonnementstests geslaagd");
process.exit(fails ? 1 : 0);
