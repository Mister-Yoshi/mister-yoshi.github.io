// Worker-test: uitslag van de rooktest (?cimeld): alleen met CI_MELD_CODE, persoonlijk Discord-bericht van HS Systeem, anders het kanaal.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/cimeld.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
const M = new Map();
const KV = { get: async (k) => (M.has(k) ? M.get(k) : null), put: async (k, v) => { M.set(k, v); }, delete: async (k) => { M.delete(k); }, list: async () => ({ keys: [], list_complete: true }) };
const SENT = []; let DMFAIL = false;
globalThis.fetch = async (u, o) => { u = String(u);
  if (u.startsWith("https://discord.com/")) { const b = o && o.body ? JSON.parse(o.body) : {}; SENT.push({ u, b });
    if (/users\/@me\/channels$/.test(u)) return DMFAIL ? new Response("{}", { status: 403 }) : new Response(JSON.stringify({ id: "dm77" }), { status: 200 });
    return new Response("{}", { status: 200 }); }
  return new Response("{}", { status: 200 }); };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const env = { HS_KV: KV, CI_MELD_CODE: "geheim-123", DISCORD_BOT_TOKEN: "x", DISCORD_OWNER_ID: "123456789", DISCORD_CHANNEL_ID: "999" }, ctx = { waitUntil() {} };
let fails = 0, n = 0; const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };
const post = async (b, e = env) => { const r = await W.fetch(new Request("https://x/?cimeld=1", { method: "POST", body: JSON.stringify(b) }), e, ctx); return Object.assign(await r.json(), { st: r.status }); };

let r = await post({ code: "fout", ok: true });
ok(r.st === 403 && r.error === "code" && SENT.length === 0, "verkeerde code: geweigerd, geen bericht");
r = await post({ ok: true }); ok(r.st === 403 && SENT.length === 0, "zonder code: geweigerd");
r = await post({ code: "geheim-123", ok: true }, Object.assign({}, env, { CI_MELD_CODE: "" })); ok(r.st === 503 && r.error === "uit", "zonder CI_MELD_CODE in Cloudflare: uit");
ok((await W.fetch(new Request("https://x/?cimeld=1"), env, ctx)).status === 405, "GET mag niet");

r = await post({ code: " geheim-123\n", ok: true, sha: "8f9ea6b57580f72b", run: "123456", msg: "Achtergronden: Dit scherm", wf: "Rooktest startpagina", dur: "11 min" });
const dm = SENT.find((x) => /channels\/dm77\/messages$/.test(x.u));
ok(r.ok && r.via === "dm" && SENT[0].b.recipient_id === "123456789" && dm, "geslaagd: persoonlijk bericht aan de eigenaar");
const e = dm.b.embeds[0];
ok(/✅ Rooktest geslaagd/.test(e.title) && e.color === 0x1fd38a && /8f9ea6b/.test(JSON.stringify(e.fields)) && /actions\/runs\/123456$/.test(e.url), "bericht: groen, commit en link naar de run");
ok(dm.b.allowed_mentions && dm.b.allowed_mentions.parse.length === 0, "geen @-vermeldingen");

SENT.length = 0;
r = await post({ code: "geheim-123", ok: false, run: "77", msg: "x", fails: ["Planning en bijsturing (TimeoutError)", "@everyone hoi"] });
const e2 = SENT.find((x) => /dm77\/messages$/.test(x.u)).b.embeds[0], fx = JSON.stringify(e2.fields);
ok(/❌ Rooktest mislukt/.test(e2.title) && e2.color === 0xff4136 && /Planning en bijsturing/.test(fx) && !/@everyone/.test(fx), "mislukt: rood, met de mislukte stap (zonder @everyone)");

SENT.length = 0;
r = await post({ code: "geheim-123", soort: "net", ok: false, n: 12, fails: ["IC 5: geen spoor tussen A en B.", "@everyone"] });
const e3 = SENT.find((x) => /dm77\/messages$/.test(x.u)).b.embeds[0];
ok(/HS-net: 12 fouten/.test(e3.title) && /geen spoor tussen A en B/.test(e3.description) && /nog 2/.test(e3.description) && !/@everyone/.test(e3.description), "nachtcontrole van het net: eigen bericht met de fouten");

SENT.length = 0; DMFAIL = true;
r = await post({ code: "geheim-123", ok: true });
ok(r.ok && r.via === "kanaal" && SENT.some((x) => /channels\/999\/messages$/.test(x.u)), "persoonlijk bericht lukt niet: dan in het systeemkanaal");

console.log("\n" + (n - fails) + " van " + n + " tests geslaagd"); process.exit(fails ? 1 : 0);
