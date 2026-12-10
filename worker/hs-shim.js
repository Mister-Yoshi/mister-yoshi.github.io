/* Wordt bij het uploaden vóór hs-net.js en ns-worker.js geplakt (zie .github/workflows/worker.yml):
   hs-net.js is geschreven voor de browser (window.HS.net); in de Worker is globalThis het window. */
globalThis.window = globalThis;
globalThis.HS = globalThis.HS || {};
