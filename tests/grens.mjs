// Worker-test: grensstations (?border=1). Venlo toont alleen de RE13 over de grens (met lijnnaam), niet de treinen naar Nijmegen, Roermond of Dordrecht.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/grens.mjs
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default; let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) fails++; console.log((c ? "✓ " : "✗ ") + m); };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const S = (code, lang, land) => ({ code, land, namen: { lang }, synoniemen: [] }), ST = [S("VL", "Venlo", "NL"), S("NM", "Nijmegen", "NL"), S("HAMM", "Hamm (Westf.)", "D"), S("HGL", "Hengelo", "NL")];
const tr = (k, naam, nr, ln, op, cat) => ({ [k]: naam, plannedDateTime: "2027-01-01T12:05:00+0100", actualDateTime: "2027-01-01T12:05:00+0100", plannedTrack: "1a", actualTrack: "1a", product: { number: nr, lineNumber: ln, categoryCode: cat, longCategoryName: cat === "S" ? "Sneltrein" : "Stoptrein", operatorName: op }, routeStations: [] });
globalThis.fetch = async (u) => { u = String(u); const k = u.includes("arrivals") ? "origin" : "direction", A = u.includes("station=VL") ? [tr(k, "Nijmegen", "32238", "RS11", "Arriva", "ST"), tr(k, "Hamm (Westf.)", "20075", "RE13", "DB", "S"), tr(k, "Onbekend Hbf", "20077", "RE13", "eurobahn", "S")] : [];
  return new Response(JSON.stringify({ payload: u.includes("/stations") ? ST : { departures: A, arrivals: A } }), { status: 200, headers: { "content-type": "application/json" } }); };
const j = await (await W.fetch(new Request("https://x/?border=1"), { NS_KEY: "x" }, { waitUntil() {} })).json(), v = (j.stations || []).find((s) => s.n === "Venlo");
ok(v && v.c === "VL", "Venlo staat bij de grensstations");
ok(v && v.dep.map((x) => x.nr).join() === "20075,20077", "alleen de RE13, ook als NS het eindpunt niet kent: " + (v && v.dep.map((x) => x.nr)));
ok(v && v.dep[0].ln === "RE13" && v.dep[0].cl === "Sneltrein" && v.arr.length === 2, "lijnnaam en soort mee, ook aankomsten");
console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
