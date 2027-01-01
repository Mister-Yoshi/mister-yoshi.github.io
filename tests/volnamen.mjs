// Worker-test: NS-stationsnamen voluit op de borden (?station=…&vol=1); zonder vol blijft alles zoals NS het geeft.
// Draaien: cat worker/hs-shim.js hs-net.js hs-abo.js worker/ns-worker.js > /tmp/worker.mjs && node tests/volnamen.mjs
const W = (await import(process.env.WORKER || "/tmp/worker.mjs")).default; let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) fails++; console.log((c ? "✓ " : "✗ ") + m); };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } }; let STOK = true;
const S = (u, lang, middel) => ({ code: u, UICCode: u, land: "NL", namen: { lang, middel } }), ST = [S("1", "Amersfoort Centraal", "Amersfoort C."), S("2", "Amsterdam Sloterdijk", "Sloterdijk"), S("3", "Den Haag HS", "Den Haag HS"), S("4", "Amsterdam Holendrecht", "Holendrecht"), S("5", "Arnhem Zuid", "Zuid"), S("6", "Amsterdam Zuid", "Zuid"), S("7", "Duivendrecht", "Duivendrecht")];
const dep = () => ({ direction: "Alphen a/d Rijn", plannedDateTime: new Date().toISOString(), product: { number: "1" }, routeStations: [["1", "Amersfoort C."], ["2", "Sloterdijk"], ["3", "Den Haag HS"], ["9", "Leiden C."]].map((x) => ({ uicCode: x[0], mediumName: x[1] })), messages: [{ message: "Stopt niet in Holendrecht, Duivendrecht en Zuid", style: "INFO" }, { message: "11:54 IC27 Alkmaar spoor 7 eerder in Amsterdam C.", style: "INFO" }] });
globalThis.fetch = async (u) => { u = String(u); if (/\/stations/.test(u)) return STOK ? new Response(JSON.stringify({ payload: ST })) : new Response("x", { status: 500 }); return new Response(JSON.stringify({ payload: { departures: [dep()] } })); };
const get = async (q) => (await (await W.fetch(new Request("https://x/?station=UT&stock=0" + q), { NS_KEY: "x" }, { waitUntil() {} })).json()).payload.departures[0], via = (d) => d.routeStations.map((x) => x.mediumName).join(" | ");
let d = await get("&vol=1");
ok(via(d) === "Amersfoort Centraal | Amsterdam Sloterdijk | Den Haag Hollands Spoor | Leiden Centraal", "tussenstations voluit: " + via(d));
ok(d.direction === "Alphen aan den Rijn", "eindbestemming voluit");
ok(d.messages[0].message === "Stopt niet in Amsterdam Holendrecht, Duivendrecht en Zuid" && /Amsterdam Centraal$/.test(d.messages[1].message), "ook in de meldingen; een dubbele korte naam (Zuid) wordt niet gegokt");
STOK = false; d = await get("&vol=1"); ok(/^Amersfoort Centraal \| Sloterdijk/.test(via(d)), "geen stationslijst: het bord blijft werken");
STOK = true; d = await get(""); ok(/^Amersfoort C\. \| Sloterdijk/.test(via(d)) && d.direction === "Alphen a/d Rijn", "zonder vol=1 niets veranderd (andere schermen)");
console.log("\n" + (n - fails) + " van " + n + " controles geslaagd"); process.exit(fails ? 1 : 0);
