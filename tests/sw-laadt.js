// Controle: sw.js laadt zonder fouten en heeft een CACHE-naam (een kapotte service worker breekt op de echte site alle pagina's die hij bewaakt).
// Lokaal: node tests/sw-laadt.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8"), ev = {};
const ctx = { self: { addEventListener: (n, f) => { ev[n] = f; }, skipWaiting() {}, clients: { claim() {} } }, caches: {}, fetch() {}, URL, Response: function () {}, console };
try { vm.runInNewContext(src + "\n;this.__CACHE = typeof CACHE === 'string' ? CACHE : null;", ctx); } catch (e) { console.log("✗ sw.js laadt niet: " + e.message); process.exit(1); }
const ok = typeof ctx.__CACHE === "string" && /^hs-v\d+$/.test(ctx.__CACHE) && ev.install && ev.fetch;
console.log((ok ? "✓" : "✗") + " sw.js laadt, CACHE = " + ctx.__CACHE + ", install- en fetch-handlers aanwezig");
process.exit(ok ? 0 : 1);
