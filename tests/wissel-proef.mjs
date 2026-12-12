/* Generale repetitie van de dienstregelingswissel, met het echte HS Net maar zonder iets te veranderen.
   Gebruik: node tests/wissel-proef.mjs <gebundelde-worker.mjs>   (zie .github/workflows/wissel-proef.yml)
   Haalt het net op bij de Worker, zet een nep-opslag en nep-Discord klaar, en speelt de nacht af:
   23:01 (er mag niets gebeuren), 00:01 (wissel + archief + één sein) en 06:00 (geen tweede sein). */
import fs from "fs";
import { pathToFileURL } from "url";
const API = "https://hs-trein.mitchell-middelbosch.workers.dev/";
const real = (await (await fetch(API + "?hsnet")).json()).net;
const out = [], say = (t) => { out.push(t); console.log(t); };
let fout = 0; const ok = (c, t) => { say((c ? "✅ " : "⛔ ") + t); if (!c) fout++; };
if (!real || !real.nx || !real.nx.d) { say("Er staat geen concept-dienstregeling klaar: niets te testen."); process.exit(0); }
const X = real.nx, KV = new Map([["hsnet-v1", JSON.stringify(real)]]), posts = [];
const env = { HS_KV: { get: async (k) => (KV.has(k) ? KV.get(k) : null), put: async (k, v) => { KV.set(k, v); }, delete: async (k) => KV.delete(k) }, DISCORD_BOT_TOKEN: "proef", DISCORD_CHANNEL_ID: "systeem", DISCORD_INFO_CHANNEL_ID: "info" };
globalThis.fetch = async (u, o) => { if (o && o.method === "POST") posts.push({ to: String(u).replace(/.*channels\//, ""), body: JSON.parse(o.body) }); return new Response(JSON.stringify({ id: "m" }), { status: 200 }); };
const W = (await import(pathToFileURL(process.argv[2]).href)).default, ctx = { waitUntil: (p) => { ctx.p = p; } }, real0 = Date.now;
const at = async (iso) => { const t = Date.parse(iso); Date.now = () => t; await W.scheduled({}, env, ctx); await ctx.p; Date.now = real0; };
const day = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
say("## Proefwissel: " + (X.n || "concept") + " op " + X.d + "\n");
await at(day(X.d, -1) + "T22:01:00Z");
ok(!!JSON.parse(KV.get("hsnet-v1")).nx && posts.length === 0, "23:01 de avond ervoor: nog niets gewisseld, geen bericht");
await at(day(X.d, -1) + "T23:01:00Z");
const n = JSON.parse(KV.get("hsnet-v1")), arch = JSON.parse(KV.get("hsarch") || "[]");
ok(!n.nx, "00:01: concept is ingevoerd");
ok(n.ln.length === (X.ln || []).length, "lijnen: " + n.ln.length + " (verwacht " + (X.ln || []).length + ")");
ok(n.st.length >= real.st.length, "stations: " + n.st.length + " (was " + real.st.length + ")");
ok(n.cfg && n.cfg.drf === X.d, "naam en ingangsdatum bewaard: " + (n.cfg && n.cfg.drn) + " sinds " + (n.cfg && n.cfg.drf));
ok(arch.length === 1, "archief: " + (arch[0] ? arch[0].n + " (" + arch[0].lijnen + " lijnen)" : "leeg"));
const sein = posts.filter((p) => p.to.startsWith("info"));
ok(sein.length === 1, "precies één sein naar het infokanaal");
if (sein[0]) { const e = sein[0].body.embeds[0]; say("\n> **" + e.title + "**\n> " + e.description.replace(/\n/g, "\n> ")); (e.fields || []).slice(0, 1).forEach((f) => say("> **" + f.name + "**\n> " + f.value.replace(/\n/g, "\n> "))); say(""); }
ok(!posts.some((p) => (p.body.embeds || [])[0] && /mislukt/.test(p.body.embeds[0].title)), "geen foutmelding");
posts.length = 0; await at(X.d + "T05:00:00Z");
ok(posts.length === 0, "06:00: geen tweede sein of tweede wissel");
say("\n" + (fout ? "⛔ " + fout + " controle(s) mislukt" : "✅ Alles in orde: de wissel van vannacht zou zo verlopen. Er is niets veranderd."));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join("\n") + "\n");
process.exit(fout ? 1 : 0);
