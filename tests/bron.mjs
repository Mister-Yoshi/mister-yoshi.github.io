// Worker-test: vangnet en timeouts. Een trage, kapotte of onbereikbare bron (NS, OV) en een fout in de HS-code zelf
// moeten altijd een net JSON-antwoord mét CORS geven, nooit een kale foutpagina of een verzoek dat blijft hangen.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/bron.mjs
const mod = await import(process.env.WORKER || "/tmp/worker.mjs"), W = mod.default;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (c) console.log("✓ " + m); else { fails++; console.log("✗ " + m); } };

// timeouts kort maken voor de test (de Worker zelf gebruikt 6 s, grensstations 4 s)
const realTimeout = AbortSignal.timeout.bind(AbortSignal), SEEN = [];
AbortSignal.timeout = (ms) => { SEEN.push(ms); const c = new AbortController(); setTimeout(() => c.abort(new DOMException("timeout", "TimeoutError")), 60); return c.signal; };

// nep-bronnen: per test kiezen wat "NS" doet
let MODE = "ok";
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (!/ns\.nl|transitous|ovapi/.test(u)) return realFetch(u, o);
  const resp = (body, status, type) => Object.defineProperty(new Response(body, { status, headers: { "Content-Type": type } }), "url", { value: u });
  if (MODE === "traag") return new Promise((_, rej) => o.signal.addEventListener("abort", () => rej(o.signal.reason)));
  if (MODE === "net") throw new TypeError("fetch failed");
  if (MODE === "500") return resp("<html>Storing</html>", 500, "text/html");
  if (MODE === "html") return resp("<html>Onderhoud</html>", 200, "text/html");
  return resp(JSON.stringify({ payload: { treinen: [{ treinNummer: 1, lat: 53, lng: 6.5 }] } }), 200, "application/json");
};

const env = { NS_KEY: "x", DIENSTEN_CODE: "geheim" }, ctx = { waitUntil() {} };
const get = async (qs, e = env) => {
  const t0 = Date.now(), r = await W.fetch(new Request("https://x/?" + qs), e, ctx);
  let j = null; try { j = await r.json(); } catch (x) { /* geen JSON */ }
  return { s: r.status, j, cors: r.headers.get("Access-Control-Allow-Origin"), ms: Date.now() - t0 };
};
const CORS = "https://mister-yoshi.github.io";

MODE = "ok";
let r = await get("vehicles=1");
ok(r.s === 200 && r.j && r.j.trains.length === 1, "NS werkt: treinposities komen gewoon door");
ok(SEEN.includes(6000), "externe verzoeken krijgen een timeout van 6 s");

MODE = "traag";
r = await get("vehicles=1");
ok(r.s === 502 && r.j && r.j.error === "bron" && r.j.src === "ns" && r.j.why === "traag" && r.cors === CORS, "NS te traag: 502 {error:bron, src:ns, why:traag} mét CORS");
ok(r.ms < 2000, "een trage bron houdt de pagina niet op (" + r.ms + " ms)");

MODE = "net";
r = await get("journey=1234");
ok(r.s === 502 && r.j && r.j.why === "net" && r.cors === CORS, "NS onbereikbaar: 502 {why:net} mét CORS");

MODE = "500";
r = await get("units=1234");
ok(r.s === 502 && r.j && r.j.why === "status" && r.j.st === 500 && r.cors === CORS, "NS geeft 500: 502 {why:status, st:500}");
r = await get("from=ASN&to=GN");
ok(r.s === 502 && r.j && r.j.st === 500 && typeof r.j.detail === "string", "reisplanner: foutstatus van NS en detail komen mee");
r = await get("station=ASN");
ok(r.s === 502 && r.j && r.j.error === "bron" && r.cors === CORS, "vertrekstaat: geen kale HTML-foutpagina van NS meer, maar JSON");

MODE = "html";
r = await get("vehicles=1");
ok(r.s === 502 && r.j && r.j.why === "json" && r.cors === CORS, "NS stuurt HTML in plaats van JSON: 502 {why:json}");
r = await get("bus=stop1");
ok(r.s === 502 && r.j && r.j.src === "ov" && r.j.why === "json", "Transitous stuurt HTML: 502 {src:ov, why:json}");

MODE = "500";
r = await get("bushalte=Assen");
ok(r.s === 502 && r.j && r.j.src === "ov" && r.j.st === 500, "Transitous geeft 500: 502 {src:ov, st:500}");

// fout in de HS-code zelf: een KV die stukgaat
const kapot = { get: async () => { throw new Error("KV kapot"); }, put: async () => { throw new Error("KV kapot"); } };
const errLog = console.error; console.error = () => {};
r = await get("hsnet=1", { ...env, HS_KV: kapot });
console.error = errLog;
ok(r.s === 500 && r.j && r.j.ok === false && r.j.error === "intern" && r.cors === CORS, "fout in de Worker zelf: 500 {error:intern} mét CORS in plaats van een Cloudflare-foutpagina");

// HS-eigen fouten blijven zoals ze waren
r = await get("hsnet=1", { NS_KEY: "x" });
ok(r.s === 500 && r.j && r.j.error === "nokv", "eigen HS-meldingen (zoals nokv) blijven ongewijzigd");

globalThis.fetch = realFetch; AbortSignal.timeout = realTimeout;
console.log("\n" + (n - fails) + " van " + n + " tests geslaagd");
if (fails) process.exit(1);
