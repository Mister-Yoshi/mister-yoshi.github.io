// HS Startpagina – NS proxy Worker (vertrek Assen + materieel + reisplanner)
// Wordt automatisch naar Cloudflare gezet door .github/workflows/worker.yml bij elke push van dit bestand.
// (Handmatig kan ook nog: Edit code, alles vervangen, Deploy.)
// Secrets in de Worker-instellingen (nooit in de HTML):
//   NS_KEY         = je NS API-sleutel
//   DIENSTEN_CODE  = de code voor het tabblad Diensten (aanpassen = geldt meteen op elk apparaat)
// Binding (Settings → Bindings → KV namespace), alleen nodig voor passkeys:
//   HS_KV          = een KV-namespace, bijv. "hs-passkeys" (ook voor de ticket-sleutel van HS Ticketing)
// Discord-bot "HS Systeem" (interactions via HTTP op /discord, geen gateway):
//   DISCORD_APP_ID, DISCORD_PUBLIC_KEY, DISCORD_BOT_TOKEN (geheimen)
//   DISCORD_CHANNEL_ID (kanaal voor systeemberichten), DISCORD_OWNER_ID (wie /haltes mag gebruiken)
export default {
  // Snelle routes uit de Cloudflare-cache: storingen (60 s) en stationslijst (1 dag)
  async fetch(req, env, ctx) {
    env = kvWrap(env, new URL(req.url).search.split("&")[0]);
    if (ctx && ctx.waitUntil) ctx.waitUntil(new Promise((ok) => setTimeout(ok, 0)).then(() => gzFlush(env)).catch(() => {}));
    try { return await route(req, env, ctx); }
    catch (e) {
      // Vangnet: elke onverwachte fout wordt een net JSON-antwoord mét CORS, zodat de pagina "Geen live data" kan tonen
      // in plaats van een kale Cloudflare-foutpagina (1101) die de browser als CORS-fout weggooit.
      const b = e instanceof BronFout;
      try { console.error("HS-api", new URL(req.url).search.slice(0, 120), b ? e.src + ":" + e.why : (e && e.stack) || e); } catch (x) { /* log is bijzaak */ }
      return new Response(JSON.stringify(b ? { ok: false, error: "bron", src: e.src, why: e.why } : { ok: false, error: "intern" }), {
        status: b ? 502 : 500,
        headers: { "Access-Control-Allow-Origin": "https://mister-yoshi.github.io", "Content-Type": "application/json", "Cache-Control": "no-store" },
      });
    }
  },
  // elke nacht net na middernacht: gaat vandaag een nieuwe HS-dienstregeling in, dan een sein in Discord
  // elke minuut: herinneringen en terugvallen van de planning; elke nacht net na middernacht: dienstregelingswissel
  // Eén klok (elke minuut) zodat het gratis plan genoeg heeft aan één cron-trigger; 22:01 en 23:01 UTC = net na middernacht in winter- en zomertijd.
  async scheduled(ev, env, ctx) {
    env = kvWrap(env);
    const d = new Date((ev && ev.scheduledTime) || Date.now());
    if (!ev || ev.cron !== "* * * * *" || ((d.getUTCHours() === 22 || d.getUTCHours() === 23) && d.getUTCMinutes() === 1)) ctx.waitUntil(hsNxWissel(env).catch(() => {}));
    if (ev && ev.cron === "* * * * *") ctx.waitUntil(rsTick(env).catch(() => {}).then(() => mlTick(env)).catch(() => {}).then(() => gzFlush(env, "tick")).then(() => kernBackup(env)).catch(() => {}));
  },
};

/* KV-lijsten zonder KV.list: het gratis plan staat maar 1.000 lijst-opvragingen per dag toe, en HS-Diensten vroeg elke minuut
   de meldingen en UvB's op. Voor deze voorvoegsels houdt de Worker zelf een register bij in HsKern ("kvidx": sleutel → metadata),
   bijgewerkt bij elke put/delete. list() leest dat register; alleen de eerste keer per voorvoegsel wordt het één keer opgebouwd
   met een echte KV.list (met cursor). Mislukt dat (limiet op), dan gewoon de echte list en de volgende keer opnieuw proberen. */
const KV_IDX = ["hsmld:", "hsuvb:", "hsab:", "pk:"];
function kvWrap(env, q) {
  const K0 = env && env.HS_KV; if (!K0 || K0.__w || !env.KERN) return env;
  const cnt = (k, op, key, f) => async (...a) => { GZ[k]++; try { return await f(...a); } catch (e) { gzErr(op, key(a), e, q); throw e; } };
  const K = { get: cnt("r", "get", (a) => a[0], (...a) => K0.get(...a)), getWithMetadata: cnt("r", "get", (a) => a[0], (...a) => K0.getWithMetadata(...a)),
    put: cnt("w", "put", (a) => a[0], (...a) => K0.put(...a)), delete: cnt("d", "delete", (a) => a[0], (...a) => K0.delete(...a)), list: cnt("l", "list", (a) => a[0] && a[0].prefix, (...a) => K0.list(...a)) };
  const pre = (k) => KV_IDX.find((p) => String(k || "").startsWith(p)), e2 = Object.assign({}, env);
  const W = {
    __w: true,
    get: (...a) => K.get(...a),
    getWithMetadata: (...a) => K.getWithMetadata(...a),
    put: async (k, v, o) => { const r = await K.put(k, v, o); if (pre(k)) await kern(e2, { op: "mset", k: "kvidx", key: k, val: (o && o.metadata) || 1 }); return r; },
    delete: async (k) => { const r = await K.delete(k); if (pre(k)) await kern(e2, { op: "mset", k: "kvidx", key: k, val: null }); return r; },
    list: async (o) => {
      const p = o && o.prefix; if (!p || !KV_IDX.includes(p) || o.cursor) return K.list(o);
      const ix = (await kern(e2, { op: "get", k: "kvidx" })).v || {}, mk = (n) => ({ name: n, ...(ix[n] && ix[n] !== 1 ? { metadata: ix[n] } : {}) });
      if (!ix["~ok:" + p]) { // eenmalig opbouwen
        const keys = []; let cur = null;
        do { const r = await K.list({ prefix: p, ...(cur ? { cursor: cur } : {}) }); keys.push(...r.keys); cur = r.list_complete === false && r.cursor ? r.cursor : null; } while (cur);
        const add = { ["~ok:" + p]: 1 }; for (const k of keys) add[k.name] = k.metadata || 1;
        await kern(e2, { op: "mmerge", k: "kvidx", val: add });
        return { keys: keys.map((k) => ({ name: k.name, ...(k.metadata ? { metadata: k.metadata } : {}) })), list_complete: true };
      }
      return { keys: Object.keys(ix).filter((n) => n.startsWith(p)).sort().map(mk), list_complete: true };
    },
  };
  e2.HS_KV = W; return e2;
}

// Alle routes (aangeroepen vanuit het vangnet hierboven)
async function route(req, env, ctx) {
    if (new URL(req.url).pathname === "/discord") return discord(req, env, ctx);
    const sp = new URL(req.url).searchParams;
    const key = ["disruptions", "stations"].find((k) => sp.has(k));
    if (key && req.method === "GET") {
      const cache = /** @type {any} */ (caches).default, ck = new Request("https://hs-cache.invalid/" + key);
      const hit = await cache.match(ck);
      if (hit) return hit;
      const res = await handle(req, env, ctx);
      if (res.ok) ctx.waitUntil(cache.put(ck, res.clone()));
      return res;
    }
    if (req.method === "POST") return auditWrap(req, env, ctx);
    return handle(req, env, ctx);
}

/* ---------- Externe bronnen (NS, OV, GitHub, Discord, push): altijd met timeout ----------
   xf() is xf() met een tijdslimiet (standaard 6 s). Lukt het niet, dan gooit hij een BronFout met de bron en de reden
   (traag = timeout, net = geen verbinding); het vangnet maakt daar 502 {ok:false, error:"bron", src, why} van.
   bron() geeft hetzelfde antwoord als de bron wel antwoordt maar met een foutstatus (st), rjson() als er geen JSON komt. */
class BronFout extends Error { constructor(src, why, st) { super(src + ":" + why); this.src = src; this.why = why; this.st = st; } }
function bronNaam(u) {
  const h = (() => { try { return new URL(String(u)).hostname; } catch (e) { return ""; } })();
  return /fcm\.googleapis|push\.services\.mozilla|notify\.windows|push\.apple/.test(h) ? "push" : /ns\.nl$/.test(h) ? "ns" : /transitous|ovapi/.test(h) ? "ov" : /github/.test(h) ? "github" : /discord/.test(h) ? "discord" : h ? "extern" : "?";
}
async function xf(url, opts = {}, ms = 6000) {
  const t0 = Date.now(), src = bronNaam(url);
  try { const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(ms) }); gzSrc(src, r.status < 500 && r.status !== 429, Date.now() - t0, r.status < 500 && r.status !== 429 ? "" : "status " + r.status); return r; }
  catch (e) { const why = e && (e.name === "TimeoutError" || e.name === "AbortError") ? "traag" : "net"; gzSrc(src, false, Date.now() - t0, why); throw new BronFout(src, why); }
}
/* ---------- gezondheid (Systeemstatus in HS-Diensten): tellen in het geheugen, af en toe naar HsKern ("gz") ----------
   KV-acties per dag (Cloudflare geeft dat niet live door, dus een schatting), laatste resultaat per bron, KV-fouten, de minuutklok.
   Bij 25/50/75/100% van een daglimiet één Discord-bericht. Telt zelf geen KV: alles staat in HsKern (niet gekopieerd naar KV). */
const GZ_LIM = { r: 100000, w: 1000, l: 1000, d: 1000 }, GZ_TX = { r: "Lezen", w: "Schrijven", l: "Lijsten", d: "Verwijderen" };
const GZ = { r: 0, w: 0, l: 0, d: 0, err: [], src: {}, last: Date.now() };
function gzSrc(src, ok, ms, why) { if (src && src !== "?") GZ.src[src] = { t: Date.now(), ok: !!ok, ms: Math.round(ms || 0), why: why || "" }; }
function gzErr(op, key, e, q) { GZ.err.push({ t: Date.now(), op, k: String(key || "").split(":")[0].slice(0, 20), m: String((e && e.message) || e).slice(0, 120), q: String(q || "").slice(0, 40) }); if (GZ.err.length > 20) GZ.err.shift(); }
/* volgend nummer uit de teller, maar nooit een nummer dat al in KV staat (als de teller ooit uit een oudere reservekopie terugkomt) */
async function vrijNr(env, seqK, pre) {
  for (let i = 0; i < 25; i++) { const n = (await kern(env, { op: "seq", k: seqK })).v; if (!env.HS_KV || !(await env.HS_KV.get(pre + String(n).padStart(4, "0")))) return n; }
  return (await kern(env, { op: "seq", k: seqK })).v;
}
/* reservekopie van HsKern: elke nacht vanaf 03:00 Amsterdam, één keer per dag */
async function kernBackup(env, nu) {
  if (!env || !env.KERN) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  if (!nu && +p.hour < 3) return null;
  const r = await kern(env, { op: "backup", dag: p.year + "-" + p.month + "-" + p.day, nu: !!nu });
  if (r && !r.al) await dsbAll(env, Date.now()).catch(() => {}); // één keer per nacht: oude DSB-meldingen echt weg
  return r;
}
function gzDay(t) { return new Date(t || Date.now()).toISOString().slice(0, 10); } // Cloudflare telt per UTC-dag
async function gzFlush(env, force) {
  if (!env || !env.KERN) return;
  const n = GZ.r + GZ.w + GZ.l + GZ.d, has = n || GZ.err.length || Object.keys(GZ.src).length;
  if (!has && !force) return; if (!force && !GZ.err.length && Date.now() - GZ.last < 20000) return;
  const add = { r: GZ.r, w: GZ.w, l: GZ.l, d: GZ.d }, err = GZ.err.splice(0), src = GZ.src; GZ.r = GZ.w = GZ.l = GZ.d = 0; GZ.src = {}; GZ.last = Date.now();
  try {
    const r = await kern(env, { op: "gz", d: gzDay(), add, err, src, ...(force === "tick" ? { tick: Date.now() } : {}) });
    for (const x of (r && r.up) || []) { // nieuwe drempel gehaald: één bericht
      const rood = x.p >= 100, kleur = x.p >= 100 ? 0xff4136 : x.p >= 75 ? 0xff8a1f : x.p >= 50 ? 0xffb020 : 0xffc917;
      await dcDM(env, { embeds: [{ author: { name: "HS Systeem · Worker" }, title: (rood ? "Daglimiet op: " : x.p + "% van de daglimiet: ") + GZ_TX[x.k] + " (Cloudflare KV)", color: kleur,
        description: [x.n.toLocaleString("nl-NL") + " van " + GZ_LIM[x.k].toLocaleString("nl-NL") + " vandaag (geteld door de Worker).", rood ? "Wat KV nodig heeft, kan nu mislukken tot de nieuwe dag (00:00 UTC, 01:00 bij ons)." : "Nieuwe dag om 00:00 UTC (01:00 bij ons)."].join("\n"),
        url: "https://mister-yoshi.github.io/hs_diensten.html#status", footer: { text: "HS-Diensten → Systeemstatus" }, timestamp: new Date().toISOString() }] }).catch(() => false);
    }
  } catch (e) { /* volgende keer */ }
}
async function rjson(r) { try { return await r.json(); } catch (e) { throw new BronFout(bronNaam(r.url), "json"); } }
async function bron(out, r, detail) {
  const o = { ok: false, error: "bron", src: bronNaam(r.url), why: "status", st: r.status };
  if (detail) { try { o.detail = (await r.text()).slice(0, 300); } catch (e) { /* geen tekst */ } }
  return out(o, 502);
}

async function handle(req, env, ctx) {
    const okOrigin = "https://mister-yoshi.github.io";
    const cors = { "Access-Control-Allow-Origin": okOrigin, "Content-Type": "application/json" };
    const H = { headers: { "Ocp-Apim-Subscription-Key": env.NS_KEY } };
    const q = new URL(req.url).searchParams;
    const API = "https://gateway.apiportal.ns.nl/reisinformatie-api/api";
    const out = (o, s = 200, cache = 0) =>
      new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Cache-Control": "max-age=" + cache } });

    // Diensten-slot: inloggen met de code (?unlock=1, body {code, dur} of alleen de code) en sessie controleren (?check=1, POST {token}).
    // Elke login krijgt een eigen, willekeurige sessie met een vervaltijd (dienst 12 uur, of 30 dagen), bewaard in HsKern en intrekbaar.
    if (q.has("unlock") || q.has("check")) {
      const code = env.DIENSTEN_CODE;
      if (!code) return out({ ok: false, error: "nocode" }, 500);
      if (q.has("check")) {
        let t = q.get("check") || ""; if (req.method === "POST") { try { t = (JSON.parse(await req.text()) || {}).token || ""; } catch (e) { t = ""; } }
        const r = await staffSes(env, t); return out(r ? { ok: true, perm: await perms(env, r), exp: r.exp, dur: r.dur, id: r.id, role: r.role, pid: r.pid, nm: await persNm(env, r.pid) } : { ok: false });
      }
      if (req.method !== "POST") return out({ ok: false }, 405);
      // eigen login: personeelsnummer + pincode (6 cijfers), met eigen tellers; staat los van het slot op de hoofdcode
      const raw = (await req.text()).trim(); let given = raw, dur = "d";
      let J = null; try { const j = JSON.parse(raw); if (j && typeof j === "object") { J = j; given = String(j.code || ""); dur = j.dur === "m" ? "m" : "d"; } } catch (e) { /* alleen de code */ }
      if (J && J.pid) return pinLogin(env, ctx, req, J, dur, out);
      // slot op de hoofdcode: te veel foute codes in korte tijd (ook vanaf verschillende adressen); een apparaat waarop hij eerder werkte mag nog wel
      const LK = await kern(env, { op: "lkGet" });
      if (LK.until > Date.now() && !(await devKnown(env, "*", J && J.dev))) return out({ ok: false, error: "slot", wait: Math.ceil((LK.until - Date.now()) / 1000) }, 429);
      // te veel foute pogingen vanaf hetzelfde adres: even wachten (5 fout = 1 min, daarna telkens langer, max. 15 min)
      const ip = req.headers.get("CF-Connecting-IP") || "?";
      // de poging telt al vóór de controle (HsKern, één stap): twintig pogingen tegelijk zijn twintig pogingen
      const fk = "lkfail:" + (await rlIp(req)), f = await rlTake(env, fk, { max: 5, ttl: 36e5, w: 6e4, wx: 15 * 6e4 });
      if (!f.go) return out({ ok: false, error: "wait", wait: Math.ceil(f.wait / 1000) }, 429);
      if (given.length === String(code).length && await sesEq(given, String(code))) {
        await kern(env, { op: "rlDel", k: fk });
        const s = await kern(env, { op: "sesNew", via: "code", dur, ua: sesUA(req), role: "adm" });
        const D = await devKeep(env, "*", J && J.dev, sesUA(req));
        await audit(env, { pid: "", a: "auth.login", via: "code" });
        achter(ctx, dcDM(env, { embeds: [{ author: { name: "HS Systeem · Beveiliging" }, title: "Ingelogd met de hoofdcode", color: D.nieuw ? 0xff4136 : 0x4d7cff,
          description: sesUA(req) + (D.nieuw ? ", een **nieuw apparaat**" : "") + ".\nWas jij dit niet? Stop alle sessies in HS-Diensten → Instellingen en kies een nieuwe hoofdcode in Cloudflare.", timestamp: new Date().toISOString() }] }));
        return out({ ok: true, token: s.token, exp: s.exp, dur, id: s.id, role: "adm", pid: "", dev: D.dev, nieuw: D.nieuw });
      }
      await new Promise((r) => setTimeout(r, 1200)); // remt het raden van codes af
      const g = await kern(env, { op: "lkFail", ip: await sesHash(ip) });
      if (g.alert) { try { await dcPost(env, { embeds: [{ color: 0xff4136, title: "⚠️ Veel foute inlogpogingen bij HS-Diensten",
        description: "Inloggen met de dienstcode staat 15 minuten op slot. Passkeys werken nog.\nWas jij dit niet? Zet in HS-Diensten → Instellingen alle sessies stop en kies een nieuwe dienstcode in Cloudflare.",
        fields: [{ name: "Foute codes", value: g.n + " in 10 minuten", inline: true }, { name: "Vanaf", value: g.ips + " verschillende adressen", inline: true }, { name: "Slot tot", value: dcHM(g.until), inline: true }],
        footer: { text: "Adressen worden niet bewaard of getoond." } }] }); } catch (e) { /* Discord niet bereikbaar */ } }
      if (g.until > Date.now()) return out({ ok: false, error: "slot", wait: Math.ceil((g.until - Date.now()) / 1000) }, 429);
      return out({ ok: false, left: Math.max(0, 5 - f.n) }, 401);
    }

    // Diensten: ingelogde apparaten bekijken en stopzetten (?hssess=1, POST {token, op: list | del | all})
    if (q.has("hssess")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      if (me.via === "horloge") return out({ ok: false, error: "rol" }, 403);
      const adm = me.role !== "pers", nms = adm ? await persNames(env) : {};
      if (b.op === "list") { const r = await kern(env, { op: "sesList" }); return out({ ok: true, me: me.id, role: me.role, list: r.list.filter((x) => adm || (x.pid && x.pid === me.pid)).map((x) => Object.assign(x, { nm: x.pid ? nms[x.pid] || "" : "" })) }); }
      if (b.op === "del") { const id = String(b.id || "").slice(0, 20);
        if (!adm) { const r = await kern(env, { op: "sesList" }); if (!r.list.some((x) => x.id === id && x.pid === me.pid)) return out({ ok: false, error: "rol" }, 403); }
        await kern(env, { op: "sesDel", id }); return out({ ok: true }); }
      if (b.op === "all") { if (!adm) return out({ ok: false, error: "rol" }, 403); const r = await kern(env, { op: "sesAll" }); return out({ ok: true, n: r.n }); }
      return out({ ok: false, error: "op" }, 400);
    }

    // Dienstkaart delen (?dkshare=1 POST {card}) en bekijken (?dk=<code>&p=<nr>&d=<datum>), 1 dag geldig.
    // Geen login nodig: maximaal 12 links per uur per adres. Intrekken met het geheime 'del' dat alleen de maker krijgt (?dkdel=1 POST {code, del}).
    if (q.has("dkshare") || q.has("dk") || q.has("dkdel")) {
      const KV = env.HS_KV; if (!KV) return out({ ok: false, error: "kv" }, 500);
      const rnd = (n) => { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", b = crypto.getRandomValues(new Uint8Array(n)); let r = ""; for (const x of b) r += A[x % 62]; return r; };
      const okCode = (c) => /^[A-Za-z0-9]{32}$/.test(String(c || ""));
      if (q.has("dk")) {
        const c = q.get("dk"), gone = () => out({ ok: false, error: "gone" }, 404);
        if (!okCode(c)) return gone();
        const v = JSON.parse((await KV.get("dk:" + c)) || "null");
        if (!v || v.exp < Date.now() || v.p !== (q.get("p") || "") || v.d !== (q.get("d") || "")) return gone();
        return out({ ok: true, card: v.card, exp: v.exp, p: v.p, d: v.d });
      }
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      if (q.has("dkdel")) {
        if (!okCode(b.code)) return out({ ok: true });
        const v = JSON.parse((await KV.get("dk:" + b.code)) || "null");
        if (v && (await sesEq(String(b.del || ""), v.del))) await KV.delete("dk:" + b.code);
        return out({ ok: true });
      }
      const c0 = b.card || {}, str = (x, m) => String(x == null ? "" : x).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, m), num = (x) => (Number.isFinite(+x) ? Math.round(+x) : 0);
      const t = num(c0.t), end = num(c0.end), now = Date.now();
      if (!t || !end || end < t || end > now + 6e4 || end - t > 36 * 36e5 || now - end > 7 * 864e5) return out({ ok: false, error: "dienst" }, 400);
      const log = (Array.isArray(c0.log) ? c0.log : []).slice(0, 200).map((e) => e && e.pz ? { t: num(e.t), pz: Math.max(0, num(e.pz)) } : { t: num(e && e.t), s: str(e && e.s, 60), at: str(e && e.at, 60), off: str(e && e.off, 60) });
      const card = { nm: str(c0.nm, 40), nr: str(c0.nr, 12).toUpperCase(), fn: Math.max(0, Math.min(3, num(c0.fn))), s0: str(c0.s0, 60), tr: str(c0.tr, 60), troff: str(c0.troff, 60), t, end, pt: Math.max(0, num(c0.pt)), log };
      if (!card.nm) return out({ ok: false, error: "naam" }, 400);
      const pp = card.nr.replace(/[^A-Z0-9-]/g, "") || "HS", d = new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
      const rl = await rlTake(env, "dkrl:" + (await rlIp(req)) + ":" + Math.floor(now / 36e5), { max: 12, ttl: 36e5 });
      if (!rl.go) return out({ ok: false, error: "veel" }, 429);
      const code = rnd(32), del = rnd(24), exp = now + 864e5;
      await KV.put("dk:" + code, JSON.stringify({ p: pp, d, card, exp, del }), { expirationTtl: 86400 });
      return out({ ok: true, code, del, p: pp, d, exp });
    }

    // Eigen logins van HS-personeel (?hsauth=1, POST). Rollen: beheerder (hoofdcode of eigen account met adm) en personeel.
    //   inv {token, pid}          beheerder: eenmalige uitnodiging (48 uur) → {code, exp}
    //   redeem {code, pin, dur}   collega kiest zijn pincode → meteen ingelogd
    //   setpin {token, pid, pin}  beheerder zet een pincode; mypin {token, old, pin} je eigen pincode wijzigen
    //   off / on {token, pid}     login uit- of aanzetten (uit = ook alle sessies weg);  adm {token, pid, adm}
    //   log {token}               beheerder: logboek (wie deed wat)
    if (q.has("hsauth")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const KV = env.HS_KV; if (!KV) return out({ ok: false, error: "nokv" }, 500);
      const okPin = (v) => /^\d{6}$/.test(String(v || ""));
      const okPid = (v) => { v = String(v || "").trim().toUpperCase(); return /^[A-Z0-9-]{1,12}$/.test(v) ? v : ""; };
      const AU = async () => (await kern(env, { op: "get", k: "hsauth" })).v || {};
      if (b.op === "redeem") {
        const c = String(b.code || ""); if (!/^[A-Za-z0-9]{24}$/.test(c)) return out({ ok: false, error: "inv" }, 404);
        const k = "hsinv:" + (await sesHash(c)), v = JSON.parse((await KV.get(k)) || "null");
        if (!v || v.exp < Date.now()) return out({ ok: false, error: "inv" }, 404);
        if (!okPin(b.pin)) return out({ ok: false, error: "pin" }, 400);
        if (pinZwak(b.pin)) return out({ ok: false, error: "zwak" }, 400);
        const P = (await kern(env, { op: "get", k: "hspers" })).v || {}; if (!P[v.pid]) return out({ ok: false, error: "inv" }, 404);
        const A = await AU(), cur = A[v.pid] || {}, rec = Object.assign({}, cur, await pinRec(b.pin), { off: false, inv: 0, vg: 0 });
        await kern(env, { op: "sesDelPid", pid: v.pid }); await kern(env, { op: "mset", k: "hsdev", key: v.pid, val: null }); // nieuwe pincode: oude sessies en bekende apparaten weg
        await kern(env, { op: "mset", k: "hsauth", key: v.pid, val: rec }); await KV.delete(k);
        const dur = b.dur === "m" ? "m" : "d", sn = await kern(env, { op: "sesNew", via: "pin", dur, ua: sesUA(req), pid: v.pid, role: rec.adm ? "adm" : "pers" });
        const D = await devKeep(env, v.pid, b.dev, sesUA(req)); await audit(env, { pid: v.pid, a: "auth.redeem" });
        return out({ ok: true, dev: D.dev, token: sn.token, exp: sn.exp, id: sn.id, dur, role: rec.adm ? "adm" : "pers", pid: v.pid, nm: P[v.pid].nm });
      }
      // pincode vergeten (zonder login): de beheerder krijgt een bericht. Het antwoord is altijd hetzelfde, zodat je niet kunt zien welke nummers bestaan.
      if (b.op === "vergeten") {
        const pid = okPid(b.pid); if (!pid) return out({ ok: false, error: "pid" }, 400);
        const rl = await rlTake(env, "pinvg:" + (await rlIp(req)), { max: 3, ttl: 36e5 }); if (!rl.go) return out({ ok: false, error: "veel" }, 429);
        achter(ctx, (async () => {
          const r = (await AU())[pid], P = (await kern(env, { op: "get", k: "hspers" })).v || {}; if (!r || r.off || !P[pid]) return;
          if (!(await rlTake(env, "pinvgp:" + pid, { max: 1, ttl: 12 * 36e5 })).go) return;
          await kern(env, { op: "mset", k: "hsauth", key: pid, val: Object.assign({}, r, { vg: Date.now() }) });
          await dcDM(env, { embeds: [{ author: { name: "HS Systeem · Personeel" }, title: "Pincode vergeten: " + P[pid].nm, color: 0xffc917, description: pid + " vraagt een nieuwe pincode. Controleer bij de collega zelf of de aanvraag klopt en maak dan een nieuwe uitnodiging.",
            url: "https://mister-yoshi.github.io/hs_diensten.html#personeel", timestamp: new Date().toISOString() }] });
        })());
        return out({ ok: true });
      }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      if (b.op === "mypin") {
        if (!me.pid) return out({ ok: false, error: "rol" }, 403);
        const A = await AU(), r = A[me.pid]; if (!r || !okPin(b.pin)) return out({ ok: false, error: "pin" }, 400);
        if (pinZwak(b.pin)) return out({ ok: false, error: "zwak" }, 400);
        const mk = "mypin:" + me.pid, mf = await rlTake(env, mk, { max: 5, ttl: 15 * 6e4, w: 15 * 6e4 }); if (!mf.go) return out({ ok: false, error: "wait", wait: Math.ceil(mf.wait / 1000) }, 429);
        if (!(await pinOk(String(b.old || ""), r))) return out({ ok: false, error: "oud" }, 401);
        await kern(env, { op: "mset", k: "hsauth", key: me.pid, val: Object.assign({}, r, await pinRec(b.pin), { vg: 0 }) }); await kern(env, { op: "rlDel", k: mk });
        const weg = await kern(env, { op: "sesDelPid", pid: me.pid, keep: me.id }); // alle andere apparaten uitloggen
        return out({ ok: true, n: weg.n });
      }
      if (me.role === "pers") return out({ ok: false, error: "rol" }, 403);
      if (b.op === "log") return out({ ok: true, list: ((await kern(env, { op: "get", k: "audit" })).v || []).slice(-300).reverse(), names: await persNames(env) });
      const pid = okPid(b.pid), P = (await kern(env, { op: "get", k: "hspers" })).v || {};
      if (!pid || !P[pid]) return out({ ok: false, error: "pid" }, 404);
      const A = await AU(), cur = A[pid] || {};
      if (me.pid && me.pid === pid && (b.op === "off" || (b.op === "adm" && !b.adm))) return out({ ok: false, error: "self" }, 400);
      const save = async (v) => { await kern(env, { op: "mset", k: "hsauth", key: pid, val: v }); return out({ ok: true, auth: authPub(v) }); };
      if (b.op === "inv") {
        const code = b64u(crypto.getRandomValues(new Uint8Array(24))).replace(/[^A-Za-z0-9]/g, "").slice(0, 24).padEnd(24, "x"), exp = Date.now() + 48 * 36e5;
        await KV.put("hsinv:" + (await sesHash(code)), JSON.stringify({ pid, exp }), { expirationTtl: 48 * 3600 });
        await kern(env, { op: "mset", k: "hsauth", key: pid, val: Object.assign({}, cur, { inv: exp, vg: 0 }) });
        return out({ ok: true, code, exp, auth: authPub(Object.assign({}, cur, { inv: exp })) });
      }
      if (b.op === "setpin") { if (!okPin(b.pin)) return out({ ok: false, error: "pin" }, 400); if (pinZwak(b.pin)) return out({ ok: false, error: "zwak" }, 400);
        await kern(env, { op: "sesDelPid", pid, keep: me.pid === pid ? me.id : "" }); await kern(env, { op: "mset", k: "hsdev", key: pid, val: null }); return save(Object.assign({}, cur, await pinRec(b.pin), { off: false, vg: 0 })); }
      if (b.op === "off") { await kern(env, { op: "sesDelPid", pid }); return save(Object.assign({}, cur, { off: true })); }
      if (b.op === "on") return save(Object.assign({}, cur, { off: false }));
      if (b.op === "adm") { const v = Object.assign({}, cur, { adm: !!b.adm }); await kern(env, { op: "sesDelPid", pid }); return save(v); }
      return out({ ok: false, error: "op" }, 400);
    }

    // HS-personeel: eigen register (?hspers=1, POST {token, op: list | save | del | import}). Los van abonnementen.
    //   kern hspers = { <pid>: { nm, fn, tr, t } }   fn = mc | co | st | vl | kt | ov   tr = rijdt op de trein
    // Planning en bijsturing (?hsrooster=1, POST {token, op}): diensten per datum per collega, zie rooster() verderop.
    if (q.has("hsgezond")) { // Systeemstatus (alleen beheerder)
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const pm = await perms(env, me); if (!pm || !pm.adm) return out({ ok: false, error: "rol" }, 403);
      await gzFlush(env, true);
      const g = (await kern(env, { op: "get", k: "gz" })).v || {}, d = gzDay(), now = Date.now(), use = Object.assign({ r: 0, w: 0, l: 0, d: 0 }, ((g.days || {})[d]) || {});
      let net = null; if (b.full) { try { const n = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null"); net = n ? { st: (n.st || []).length, ln: (n.ln || []).length, rev: n.rev || "", t: n.t || 0, nx: n.nx ? n.nx.d || "" : "" } : { leeg: 1 }; } catch (e) { net = { fout: 1 }; } }
      return out({ ok: true, now, ver: String(env.HS_VERSIE || "").slice(0, 7), day: d, reset: Date.parse(d + "T00:00:00Z") + 864e5, use: { r: use.r, w: use.w, l: use.l, d: use.d }, lim: GZ_LIM,
        tick: g.tick || 0, bk: g.bk || null, src: g.src || {}, err: (g.err || []).filter((e) => now - e.t < 864e5).slice(-30).reverse(), kern: true, net });
    }
    if (q.has("hsrooster")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const [o, st] = await rooster(env, ctx, me, b);
      return out(o, st || 200);
    }
    if (q.has("hsdsb")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const [o, st] = await dsb(env, ctx, me, b); return out(o, st || 200);
    }
    if (q.has("hspers")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const adm = me.role !== "pers";
      if (b.op !== "list" && !adm) return out({ ok: false, error: "rol" }, 403);
      const AU = adm ? (await kern(env, { op: "get", k: "hsauth" })).v || {} : {};
      const pub = (o) => Object.keys(o).map((pid) => Object.assign({ pid, nm: o[pid].nm, fn: o[pid].fn, tr: !!o[pid].tr, sp: o[pid].sp || "", ik: !!o[pid].ik }, adm ? { auth: authPub(AU[pid]) } : {})).sort((a, c) => a.pid.localeCompare(c.pid, undefined, { numeric: true }));
      const all = async () => (await kern(env, { op: "get", k: "hspers" })).v || {};
      const okPid = (v) => { v = String(v || "").trim().toUpperCase(); return /^[A-Z0-9-]{1,12}$/.test(v) ? v : ""; };
      if (b.op === "list") return out({ ok: true, role: me.role, list: pub(await all()) });
      if (b.op === "save") {
        const pid = okPid(b.pid), old = b.old ? okPid(b.old) : "";
        const nm = String(b.nm || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40);
        if (!pid) return out({ ok: false, error: "pid" }, 400);
        if (!nm) return out({ ok: false, error: "naam" }, 400);
        const fn = PERS_FN.includes(b.fn) ? b.fn : "ov", A = await all();
        if (pid !== old && A[pid]) return out({ ok: false, error: "piddub" }, 409);
        if (old && old !== pid) { await kern(env, { op: "mset", k: "hspers", key: old, val: null }); if (AU[old]) { await kern(env, { op: "mset", k: "hsauth", key: pid, val: AU[old] }); await kern(env, { op: "mset", k: "hsauth", key: old, val: null }); AU[pid] = AU[old]; delete AU[old]; await kern(env, { op: "sesDelPid", pid: old }); } }
        const sp = String(b.sp || "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 60); // standplaats: standaard begin- en eindstation in de planning
        // ik: dit is het eigen nummer van de beheerder (accepteren met de hoofdcode); maar één nummer tegelijk
        if (b.ik) for (const x of Object.keys(A)) if (x !== pid && A[x] && A[x].ik) { const o = Object.assign({}, A[x]); delete o.ik; await kern(env, { op: "mset", k: "hspers", key: x, val: o }); }
        await kern(env, { op: "mset", k: "hspers", key: pid, val: { nm, fn, tr: !!b.tr, ...(sp ? { sp } : {}), ...(b.ik ? { ik: 1 } : {}), t: Date.now() } });
        return out({ ok: true, list: pub(await all()) });
      }
      if (b.op === "del") { const pid = okPid(b.pid); if (pid) { await kern(env, { op: "mset", k: "hspers", key: pid, val: null }); await kern(env, { op: "mset", k: "hsauth", key: pid, val: null }); await kern(env, { op: "sesDelPid", pid }); delete AU[pid]; } return out({ ok: true, list: pub(await all()) }); }
      // eenmalig overnemen: Personeel ID's uit de personeelsabonnementen die nog niet in het register staan
      if (b.op === "import") {
        const A = await all(), r = await env.HS_KV.list({ prefix: "hsab:" }); let n = 0;
        for (const k of r.keys) { const a = JSON.parse((await env.HS_KV.get(k.name)) || "null");
          if (!a || !a.pid || a.in || !(a.prod || []).includes("pers") || A[a.pid]) continue;
          A[a.pid] = 1; n++; await kern(env, { op: "mset", k: "hspers", key: a.pid, val: { nm: a.naam, fn: "ov", tr: true, t: Date.now() } }); }
        return out({ ok: true, n, list: pub(await all()) });
      }
      return out({ ok: false, error: "op" }, 400);
    }

    // OVapi: live passages per halte (?ov=<TimingPointCode>[,<code>...], max. 40). Hoofdbron voor bus/tram/metro.
    if (q.has("ov")) {
      const codes = (q.get("ov") || "").split(",").map((c) => c.trim()).filter((c) => /^[A-Za-z0-9:_-]{3,20}$/.test(c)).slice(0, 40);
      if (!codes.length) return out({ ok: false, error: "codes" }, 400);
      let r;
      try { r = await xf("http://v0.ovapi.nl/tpc/" + codes.join(","), { headers: { "User-Agent": "HS-Startpagina/1.0 (https://mister-yoshi.github.io)" }, cf: { cacheTtl: 15 } }); }
      catch (e) { return out({ ok: false, error: "fetch" }, 502); }
      if (!r.ok) return out({ ok: false, error: r.status }, 502);
      let j; try { j = await r.json(); } catch (e) { return out({ ok: false, error: "json" }, 502); }
      const st = {};
      for (const c of codes) {
        const v = j[c]; if (!v) continue;
        const S = v.Stop || {};
        st[c] = { n: S.TimingPointName || "", la: +S.Latitude || 0, lo: +S.Longitude || 0,
          p: Object.values(v.Passes || {}).map((x) => ({ jn: x.JourneyNumber, l: x.LinePublicNumber || "", lpn: x.LinePlanningNumber || "", dir: +x.LineDirection || 0, d: x.DestinationName50 || "",
            ta: x.TargetArrivalTime || null, ea: x.ExpectedArrivalTime || null, td: x.TargetDepartureTime || null, ed: x.ExpectedDepartureTime || null, s: x.TripStopStatus || "", n: +x.UserStopOrderNumber || 0, op: x.OperatorCode || x.DataOwnerCode || "" })) };
      }
      return out({ ok: true, st }, 200, 15);
    }

    // Systeembericht na een run van ov-btm.yml (?ovnotify=<run_id>&r=ok|same|fail&n=..&v=..).
    // Geen geheim nodig: de Worker controleert bij GitHub dat het een echte, recente run is en meldt elke run maar één keer.
    if (q.has("ovnotify")) {
      const id = (q.get("ovnotify") || "").replace(/\D/g, "").slice(0, 20);
      if (!id || !env.HS_KV) return out({ ok: false }, 400);
      if (await env.HS_KV.get("dcrun:" + id)) return out({ ok: true, dup: 1 });
      const gh = { "User-Agent": "hs-trein-worker", Accept: "application/vnd.github+json" };
      if (env.GH_TOKEN) gh.Authorization = "Bearer " + env.GH_TOKEN;
      const r = await xf("https://api.github.com/repos/Mister-Yoshi/mister-yoshi.github.io/actions/runs/" + id, { headers: gh });
      if (!r.ok) return out({ ok: false, error: "run" }, 404);
      const run = await r.json();
      if (!/ov-btm\.yml$/.test(run.path || "") || Date.now() - new Date(run.created_at).getTime() > 3 * 36e5) return out({ ok: false, error: "nee" }, 403);
      await env.HS_KV.put("dcrun:" + id, "1", { expirationTtl: 2592000 });
      const res = q.get("r"), n = (q.get("n") || "").replace(/\D/g, "").slice(0, 7), v = (q.get("v") || "").replace(/[^0-9-]/g, "").slice(0, 10);
      const dv = parseInt((q.get("d") || "").replace(/[^0-9-]/g, ""), 10) || 0, dn = dv ? (dv > 0 ? "+" : "") + dv : "", dur = Math.round((Date.now() - new Date(run.run_started_at || run.created_at).getTime()) / 1000);
      const how = run.event === "schedule" ? "Nachtelijke run" : "Handmatig gestart";
      const emb = res === "ok" ? { title: "✅ Haltegegevens vernieuwd", color: 0x23a55a, fields: [{ name: "Dienstregeling", value: v || "–", inline: true }, { name: "Lijnen", value: (n || "–") + (dn ? " (" + dn + ")" : ""), inline: true }] }
        : res === "same" ? { title: "⚪ Haltegegevens al actueel", color: 0x8b8d8f, description: "Geen wijzigingen sinds de vorige run." }
        : { title: "❌ Vernieuwen mislukt", color: 0xf23f43, description: "De oude haltegegevens blijven gebruikt. Bekijk de run voor de foutmelding." };
      emb.footer = { text: how + " · " + Math.floor(dur / 60) + " min " + (dur % 60) + " s · OVapi GTFS" };
      if (res === "same" && run.event === "schedule") return out({ ok: true, quiet: 1 }); // 's nachts geen melding als er niets veranderd is
      const ok = await dcPost(env, { embeds: [emb], components: [{ type: 1, components: [{ type: 2, style: 5, label: "Bekijk run", url: run.html_url }] }] }).catch(() => false);
      return out({ ok });
    }

    // Haltegegevens vernieuwen (GitHub Action ov-btm.yml): ?ovupd=status (GET) en ?ovupd=start (POST, met Diensten-token)
    if (q.has("ovupd")) {
      const GH = "https://api.github.com/repos/Mister-Yoshi/mister-yoshi.github.io/actions/workflows/ov-btm.yml";
      const gh = { "User-Agent": "hs-trein-worker", Accept: "application/vnd.github+json" };
      if (env.GH_TOKEN) gh.Authorization = "Bearer " + env.GH_TOKEN;
      const WAIT = 30 * 6e4, MAXDAY = 4;
      const kv = env.HS_KV;
      const day = new Date().toISOString().slice(0, 10);
      const state = kv ? JSON.parse((await kv.get("ovupd")) || "{}") : {};
      if (state.d !== day) { state.d = day; state.n = 0; }
      const runInfo = async () => {
        try {
          const r = await xf(GH + "/runs?per_page=1", { headers: gh });
          if (!r.ok) return { err: r.status };
          const x = ((await r.json()).workflow_runs || [])[0];
          return x ? { s: x.status, c: x.conclusion, t: x.run_started_at || x.created_at, u: x.updated_at, ev: x.event } : null;
        } catch (e) { return { err: "fetch" }; }
      };
      const info = async () => {
        let meta = null;
        try { const m = await xf("https://mister-yoshi.github.io/data/ovbtm/meta.json", { cf: { cacheTtl: 60 } }); if (m.ok) meta = await m.json(); } catch (e) {}
        return { run: await runInfo(), meta, last: state.t || 0, next: state.t ? state.t + WAIT : 0, left: Math.max(0, MAXDAY - (state.n || 0)), token: !!env.GH_TOKEN };
      };
      if (q.get("ovupd") !== "start") return out({ ok: true, ...(await info()) });
      if (req.method !== "POST") return out({ ok: false }, 405);
      const code = env.DIENSTEN_CODE;
      if (!code) return out({ ok: false, error: "nocode" }, 500);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); }
      if (!env.GH_TOKEN) return out({ ok: false, error: "notoken", ...(await info()) }, 500);
      if (!kv) return out({ ok: false, error: "nokv" }, 500);
      const now = Date.now();
      if (state.t && now < state.t + WAIT) return out({ ok: false, error: "wait", ...(await info()) }, 429);
      if ((state.n || 0) >= MAXDAY) return out({ ok: false, error: "day", ...(await info()) }, 429);
      const ri = await runInfo();
      if (ri && (ri.s === "queued" || ri.s === "in_progress")) return out({ ok: false, error: "busy", ...(await info()) }, 409);
      const r = await xf(GH + "/dispatches", { method: "POST", headers: { ...gh, "Content-Type": "application/json" }, body: JSON.stringify({ ref: "HS-Look" }) });
      if (r.status !== 204) return out({ ok: false, error: "gh", status: r.status, detail: (await r.text()).slice(0, 200) }, 502);
      state.t = now; state.n = (state.n || 0) + 1;
      await kv.put("ovupd", JSON.stringify(state));
      return out({ ok: true, started: now, ...(await info()) });
    }

    // Diensten-slot met passkey (?pk=opts|reg|auth|list|del). Publieke sleutels staan in KV (HS_KV).
    if (q.has("pk")) {
      const code = env.DIENSTEN_CODE;
      if (!code) return out({ ok: false, error: "nocode" }, 500);
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      return passkey(q.get("pk"), req, env, code, okOrigin, out, ctx);
    }

    // Mijn HS: pushmeldingen voor UvB's, meldingen en kaartjes aan- of afmelden (?hsdevp)
    if (q.has("hsdevp")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      return out(await rzDevPush(env, b));
    }

    // HS Ticketing: ingetrokken kaartjes (?tkrev). Lezen mag iedereen (id's, komma's ertussen); intrekken of terugzetten alleen met Diensten-toegang.
    if (q.has("tkrev")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      const idRe = /^[A-Za-z0-9-]{4,40}$/;
      if (req.method === "POST") {
        let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
        if (!env.DIENSTEN_CODE) return out({ ok: false, error: "token" }, 401); { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); } // intrekken: alleen de beheerder
        const id = String(b.id || ""); if (!idRe.test(id)) return out({ ok: false, error: "id" }, 400);
        // via HsKern: twee intrekkingen tegelijk kunnen elkaar niet meer wegschrijven; oude (> 400 dagen) worden opgeruimd
        const v = b.on === false ? null : Date.now();
        await kern(env, { op: "mset", k: "tkrev", key: id, val: v, prune: Date.now() - 400 * 864e5 });
        const tk = JSON.parse((await env.HS_KV.get("tks:" + id)) || "null");
        if (tk && tk.push) { const M = v ? { nl: ["Kaartje ingetrokken", "HS-Personeel heeft kaartje " + id + " ingetrokken. Het is niet meer geldig."], fr: ["Billet retiré", "Le personnel CFH a retiré le billet " + id + ". Il n’est plus valable."], de: ["Fahrkarte entzogen", "Das HE-Personal hat die Fahrkarte " + id + " entzogen. Sie ist nicht mehr gültig."] }
            : { nl: ["Kaartje weer geldig", "Kaartje " + id + " is weer geldig."], fr: ["Billet de nouveau valable", "Le billet " + id + " est de nouveau valable."], de: ["Fahrkarte wieder gültig", "Die Fahrkarte " + id + " ist wieder gültig."] };
          if (await rzPush(env, tk, M, "hstk-" + id, "hs_abonnement.html#tab=tk")) await env.HS_KV.put("tks:" + id, JSON.stringify(tk), { expirationTtl: 400 * 86400 }); }
        return out({ ok: true, id, rev: v || 0 });
      }
      const R = (await kern(env, { op: "get", k: "tkrev" })).v || {};
      const ids = String(q.get("tkrev") || "").split(",").filter((x) => idRe.test(x)).slice(0, 40), o = {}, cl = {};
      for (const id of ids) { if (R[id]) o[id] = R[id]; if (await env.HS_KV.get("tks:" + id)) cl[id] = 1; }
      return out({ ok: true, rev: o, cl });
    }

    /* Kaartje naar Mijn HS met een link die maar één keer werkt (?tkl maakt hem, alleen met Diensten-toegang; ?tkclaim opent hem).
       Wie de link als eerste opent, krijgt het kaartje plus een geheime toestelsleutel; Mijn HS toont daarmee een code die elke 30 s wisselt:
       HSTK1.<id>.<stap>.<mac>.<UIC-kaartje base64url>, mac = HMAC-SHA256(sleutel, "HSTK1.<id>.<stap>") eerste 12 bytes. Controle: ?hstk=<code>. */
    if (q.has("tkl") || q.has("tkclaim") || q.has("hstk")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      const KV = env.HS_KV;
      if (q.has("hstk")) {
        const m = /^HSTK1\.([A-Za-z0-9-]{4,40})\.(\d{1,12})\.([A-Za-z0-9_-]{16})/.exec(q.get("hstk") || "");
        if (!m) return out({ ok: false, error: "code" }, 400);
        const r = JSON.parse((await KV.get("tks:" + m[1])) || "null"), now = Date.now(), st = Math.floor(now / 30000), s0 = +m[2];
        if (!r || !r.sec) return out({ ok: false, error: "onbekend" });
        if (m[3] !== await abMac(r.sec, "HSTK1." + m[1] + "." + s0)) return out({ ok: false, error: "mac" });
        const R = (await kern(env, { op: "get", k: "tkrev" })).v || {};
        if (Math.abs(st - s0) > 2) return out({ ok: false, error: "oud", leeftijd: Math.round((now - s0 * 30000) / 1000), rev: R[m[1]] || 0 });
        return out({ ok: true, rev: R[m[1]] || 0 });
      }
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      if (q.has("tkl")) {
        if (!env.DIENSTEN_CODE) return out({ ok: false, error: "token" }, 401); { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); } // kaartjes maken: alleen de beheerder
        const o = await tkObj(b.o); if (!o) return out({ ok: false, error: "tk" }, 400);
        const c = abRand(18); await KV.put("tkc:" + c, JSON.stringify({ o: b.o, made: Date.now() }), { expirationTtl: 60 * 86400 });
        return out({ ok: true, c });
      }
      const c = String(b.c || ""); if (!/^[A-Za-z0-9_-]{20,40}$/.test(c)) return out({ ok: false, error: "code" }, 400);
      const rec = JSON.parse((await KV.get("tkc:" + c)) || "null");
      if (!rec) return out({ ok: false, error: "weg" });
      if (rec.cl) return out({ ok: false, error: "al" });
      const o = await tkObj(rec.o); if (!o) return out({ ok: false, error: "weg" });
      const sec = abRand(16); rec.cl = Date.now();
      await KV.put("tks:" + o.t.id, JSON.stringify({ sec, cl: rec.cl }), { expirationTtl: 400 * 86400 });
      await KV.put("tkc:" + c, JSON.stringify(rec), { expirationTtl: 60 * 86400 });
      return out({ ok: true, o: rec.o, sec });
    }

    // HS Ticketing: publieke sleutel (?tpub) en kaartje ondertekenen (?tsign, alleen met Diensten-toegang)
    if (q.has("tpub") || q.has("tsign")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      const k = await ticketKeys(env.HS_KV);
      if (q.has("tpub")) return out({ ok: true, kid: k.kid, num: keyNum(k.kid), jwk: k.pub }, 200, 3600);
      if (req.method !== "POST") return out({ ok: false }, 405);
      const code = env.DIENSTEN_CODE;
      if (!code) return out({ ok: false, error: "nocode" }, 500);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); } // ondertekenen = kaartjes maken: alleen de beheerder
      // QR-kaartjes zijn vervallen: alleen nog Aztec (UIC 918.9 / 918.3)
      if (b.p) return out({ ok: false, error: "qr" }, 410);
      const p = String(b.p || "");
      if (!/^[A-Za-z0-9_-]{10,900}$/.test(p)) return out({ ok: false, error: "payload" }, 400);
      try { const t = JSON.parse(new TextDecoder().decode(ub64u(p))); if (t.v !== 1 || !t.id || t.k !== k.kid) throw 0; }
      catch (e) { return out({ ok: false, error: "payload" }, 400); }
      const key = await crypto.subtle.importKey("jwk", k.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
      const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(p));
      return out({ ok: true, s: b64u(sig), kid: k.kid });
    }

    // HS-storingen: één gedeelde status voor iedereen (?hsstatus). Lezen mag iedereen, wijzigen alleen met Diensten-toegang.
    // HS-net (?hsnet): eigen HS-stations, spoor/HSL, lijnen en dienstregeling. Puur HS-data, nooit gemengd met NS.
    // Lezen mag iedereen, opslaan alleen met Diensten-toegang.
    if (q.has("hsnet")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method === "POST") {
        const code = env.DIENSTEN_CODE;
        if (!code) return out({ ok: false, error: "nocode" }, 500);
        const txt = await req.text();
        if (txt.length > 900000) return out({ ok: false, error: "size" }, 413);
        let b; try { b = JSON.parse(txt); } catch (e) { return out({ ok: false, error: "json" }, 400); }
        const meN = await staffSes(env, b.token); if (!meN) return out({ ok: false, error: "token" }, 401);
        if (meN.role === "pers" || meN.pid) return out({ ok: false, error: "rol" }, 403); // het net bewerken: alleen de eigenaar (hoofdcode of zijn eigen passkey), niet andere beheerders
        const n = b.net || {};
        if (!Array.isArray(n.st) || !Array.isArray(n.sp) || !Array.isArray(n.ln)) return out({ ok: false, error: "shape" }, 400);
        const prev = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null");
        if (prev && b.base && prev.rev && b.base !== prev.rev) return out({ ok: false, error: "conflict", rev: prev.rev }, 409);
        // bouwfouten: getallen en tijden als tekst worden hersteld, wat de rekenmotor niet aankan wordt geweigerd (het oude net blijft staan)
        const nk = globalThis.HS.net.fix(n);
        if (nk.err.length) return out({ ok: false, error: "fout", n: nk.err.length, fouten: nk.err.slice(0, 20) }, 422);
        // ineens meer dan de helft van de stations of lijnen weg: alleen als de eigenaar dat bevestigt
        if (prev && !b.krimp && [["st", 20], ["ln", 5]].some(([k, m]) => (prev[k] || []).length >= m && n[k].length < prev[k].length / 2))
          return out({ ok: false, error: "krimp", st: [(prev.st || []).length, n.st.length], ln: [(prev.ln || []).length, n.ln.length] }, 422);
        const cfg = {};
        if (n.cfg && typeof n.cfg === "object") {
          cfg.scale = Math.max(0.01, Math.min(20, +n.cfg.scale || 3));
          if (n.cfg.ppk != null && isFinite(+n.cfg.ppk)) cfg.ppk = Math.max(0, Math.min(5, +n.cfg.ppk)); // tarief per km (HS Ticketing)
          if (n.cfg.k1 != null && isFinite(+n.cfg.k1)) cfg.k1 = Math.max(1, Math.min(4, +n.cfg.k1)); // factor 1e klas
          if (n.cfg.ft && typeof n.cfg.ft === "object") { const ft = {}, hm = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || "") ? v : null); // eerste/laatste trein (standaard)
            ["wk", "we"].forEach((d) => { const x = n.cfg.ft[d]; if (x && hm(x.a) && hm(x.z)) ft[d] = { a: hm(x.a), z: hm(x.z) }; }); cfg.ft = ft; }
          if (n.cfg.max != null && isFinite(+n.cfg.max)) cfg.max = Math.round(Math.max(0, Math.min(999, +n.cfg.max)) * 100) / 100; // maximaal tarief 2e klas (0 = geen)
          // namen van de HSL's: nummer -> twee HS-stations of een eigen naam
          if (n.cfg.hsl && typeof n.cfg.hsl === "object") { const H = {}, sid2 = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,44}$/.test(v);
            Object.keys(n.cfg.hsl).slice(0, 60).forEach((k) => { const x = n.cfg.hsl[k]; if (!/^[A-Za-z0-9 _-]{1,10}$/.test(k) || !x) return; const o = {}, t = (v) => String(v || "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60);
              if (sid2(x.a) && sid2(x.b) && x.a !== x.b) { o.a = x.a; o.b = x.b; } if (t(x.nl)) o.nl = t(x.nl); if (t(x.fr)) o.fr = t(x.fr); if (Object.keys(o).length) H[k] = o; });
            if (Object.keys(H).length) cfg.hsl = H; }
          if (n.cfg.fla != null) cfg.fla = n.cfg.fla ? 1 : 0; // materieel: altijd genoeg treinstellen (automatisch aanvullen)
          if (n.cfg.flr != null && isFinite(+n.cfg.flr)) cfg.flr = Math.max(0, Math.min(30, Math.round(+n.cfg.flr))); // reserve in %
          if (typeof n.cfg.drn === "string") cfg.drn = n.cfg.drn.slice(0, 60); // naam van de geldende dienstregeling (bijv. DR 2027)
          if (typeof n.cfg.drnf === "string") cfg.drnf = n.cfg.drnf.slice(0, 60);
          if (/^\d{4}-\d{2}-\d{2}$/.test(n.cfg.drf || "")) cfg.drf = n.cfg.drf; // geldig vanaf
          // regionale dochter (merknaam): naam NL/FR, kleur, per gewest wie de regionale treinen rijdt ("hs" of "rm")
          if (n.cfg.rm && typeof n.cfg.rm === "object") { const r = n.cfg.rm, g = {};
            const gwOk = (k) => typeof k === "string" && k.length <= 40 && !/[\u0000-\u001f<>"]/.test(k); // gewestnamen komen uit de kaart (ook nieuwe, bv. na een hereniging)
            Object.keys(r.g && typeof r.g === "object" ? r.g : {}).slice(0, 16).forEach((k) => { if (gwOk(k) && (r.g[k] === "rm" || r.g[k] === "hs")) g[k] = r.g[k]; });
            cfg.rm = { n: String(r.n || "").slice(0, 24), nf: String(r.nf || "").slice(0, 24), col: /^#[0-9a-fA-F]{6}$/.test(r.col || "") ? r.col : "#2bb39a", g }; }
          // gewesten: taal op de borden per gewest ("nl" | "fr" | "de" | "" = taal van het bord)
          if (n.cfg.gwc && typeof n.cfg.gwc === "object") { const gc = {};
            Object.keys(n.cfg.gwc).slice(0, 16).forEach((k) => { const v = n.cfg.gwc[k]; if (typeof k !== "string" || k.length > 40 || /[\u0000-\u001f<>"]/.test(k) || !v || typeof v !== "object") return;
              gc[k] = { l: /^(nl|fr|de)$/.test(v.l) ? v.l : "" }; });
            cfg.gwc = gc; }
        }
        const poi = Array.isArray(n.poi) ? n.poi.filter((q) => q && typeof q.id === "string" && isFinite(+q.x) && isFinite(+q.y)).slice(0, 400) : []; // locaties: luchthaven, haven…
        // geplande werkzaamheden (HS Net → Planning): alleen bekende velden, oude (> 7 dagen voorbij) vallen weg
        const sid = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v), txt2 = (v, m) => String(v || "").slice(0, m);
        const plan = (Array.isArray(n.plan) ? n.plan : []).filter((p) => p && +p.until > +p.from && +p.until > Date.now() - 7 * 864e5 && ["storing", "werkzaamheden", "staking", "info"].includes(p.type)).slice(0, 100).map((p) => ({
          id: sid(p.id) ? p.id : "p" + Math.random().toString(36).slice(2, 9), type: p.type, from: Math.round(+p.from), until: Math.round(+p.until),
          w: ["tr", "st", "ln", "hsl"].includes(p.w) ? p.w : "tr", hsl: (Array.isArray(p.hsl) ? p.hsl : []).filter((h) => typeof h === "string" && /^[A-Za-z0-9 _-]{1,10}$/.test(h)).slice(0, 12), dis: (Array.isArray(p.dis) ? p.dis : []).filter((d) => d && sid(d.a) && sid(d.b)).slice(0, 20).map((d) => ({ a: d.a, b: d.b })),
          at: sid(p.at) ? p.at : "", ln: (Array.isArray(p.ln) ? p.ln : []).filter(sid).slice(0, 60), mode: ["", "vt", "ds", "ux"].includes(p.mode) ? p.mode : "",
          dl: Math.max(0, Math.min(180, Math.round(+p.dl || 0))), vr: p.vr ? 1 : 0, r: txt2(p.r, 30), nl: txt2(p.nl, 600), fr: txt2(p.fr, 600), de: txt2(p.de, 600) }));
        // bijzondere dagen: per datum werkdag-/weekenddienst of geen treinen, eventueel extra treinen
        const cal = (Array.isArray(n.cal) ? n.cal : []).filter((c) => c && /^\d{4}-\d{2}-\d{2}$/.test(c.d) && ["wk", "we", "x"].includes(c.t)).slice(0, 400).map((c) => ({
          d: c.d, t: c.t, n: txt2(c.n, 60), x2: c.x2 ? 1 : 0, ln: (Array.isArray(c.ln) ? c.ln : []).filter(sid).slice(0, 60),
          ...(/^\d{4}-\d{2}-\d{2}$/.test(c.d2 || "") && c.d2 > c.d && (Date.parse(c.d2) - Date.parse(c.d)) <= 14 * 864e5 ? { d2: c.d2 } : {}),
          ...(/^\d{1,2}:\d{2}$/.test(c.h0 || "") ? { h0: c.h0 } : {}), ...(/^\d{1,2}:\d{2}$/.test(c.h1 || "") ? { h1: c.h1 } : {}) }));
        // nachtonderbreking: van … tot … rijdt er niets, één keer (rp "") of elke week (rp "w", wd = dagen waarop hij begint); voorbije eenmalige regels vallen na 7 dagen weg
        const nbD = /^\d{4}-\d{2}-\d{2}$/, nbH = /^([01]\d|2[0-3]):[0-5]\d$/, nbOld = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
        const nb = (Array.isArray(n.nb) ? n.nb : []).filter((x) => x && sid(x.id) && nbH.test(x.h0 || "") && nbH.test(x.h1 || "") && (x.rp === "w" ? Array.isArray(x.wd) && x.wd.some((d) => Number.isInteger(d) && d >= 0 && d <= 6) : nbD.test(x.d || "") && (x.d2 || x.d) >= nbOld)).slice(0, 60).map((x) => ({
          id: x.id, n: txt2(x.n, 60), on: x.on === 0 ? 0 : 1, k: x.k === "n" || x.k === "o" ? x.k : x.rp === "w" ? "n" : "o", r: ["nj", "fd", "ev", "st", "eig"].includes(x.r) ? x.r : "", rt: x.r === "eig" ? txt2(x.rt, 80) : "", rf: x.r === "eig" ? txt2(x.rf, 80) : "", rp: x.rp === "w" ? "w" : "", d: nbD.test(x.d || "") ? x.d : "", d2: nbD.test(x.d2 || "") && (!x.d || x.d2 > x.d) ? x.d2 : "", h0: x.h0, h1: x.h1,
          wd: x.rp === "w" ? [...new Set(x.wd.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [], ln: (Array.isArray(x.ln) ? x.ln : []).filter(sid).slice(0, 60) }));
        // sneeuw op de borden: perioden (lokale tijd JJJJ-MM-DDTUU:MM), waar (overal, gewesten, stations), hoeveel (1-3), welke borden; voorbije perioden ouder dan 7 dagen vallen weg
        const snRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, snOld = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 16);
        const sn = (Array.isArray(n.sn) ? n.sn : []).filter((x) => x && snRe.test(x.a || "") && snRe.test(x.z || "") && x.z > x.a && x.z >= snOld && (Date.parse(x.z) - Date.parse(x.a)) <= 31 * 864e5).slice(0, 100).map((x) => ({
          id: txt2(x.id, 24) || "sn" + Math.random().toString(36).slice(2, 8), a: x.a, z: x.z, w: ["all", "gw", "st"].includes(x.w) ? x.w : "all",
          ids: x.w === "all" ? [] : (Array.isArray(x.ids) ? x.ids : []).map((i) => txt2(i, 40)).filter(Boolean).slice(0, 80), q: [1, 2, 3].includes(+x.q) ? +x.q : 2, b: ["both", "big", "dm"].includes(x.b) ? x.b : "both" }));
        // extra ritten (handmatig ingelegd): route met stoppen/doorrijden, materieel, datum(s) en vertrektijd; oude (> 7 dagen voorbij) vallen weg
        const old = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), dRe = /^\d{4}-\d{2}-\d{2}$/;
        const sx = (Array.isArray(n.sx) ? n.sx : []).filter((x) => x && dRe.test(x.d0) && /^\d{1,2}:\d{2}$/.test(x.t) && Array.isArray(x.stops) && x.stops.length > 1 && (x.d1 && dRe.test(x.d1) ? x.d1 : x.d0) >= old).slice(0, 200).map((x) => ({
          id: sid(x.id) ? x.id : "x" + Math.random().toString(36).slice(2, 9), cat: txt2(x.cat, 8), nr: txt2(x.nr, 12), name: txt2(x.name, 60), col: /^#[0-9a-fA-F]{6}$/.test(x.col) ? x.col : "#ffc917",
          mt: txt2(x.mt, 20), mat: txt2(x.mat, 40), np: x.np ? 1 : 0, npr: txt2(x.npr, 80), nprf: txt2(x.nprf, 80), ab: x.ab && dRe.test(x.ab.d) && +x.ab.t > 0 ? Object.assign({ d: x.ab.d, t: Math.round(+x.ab.t) }, +x.ab.w > 0 ? { w: Math.round(+x.ab.w) } : {}) : undefined, d0: x.d0, d1: x.d1 && dRe.test(x.d1) && x.d1 >= x.d0 ? x.d1 : "", t: x.t,
          stops: x.stops.filter((y) => y && sid(y.s)).slice(0, 60).map((y) => ({ s: y.s, p: y.p ? 1 : 0, tr: txt2(y.tr, 6) })) })).filter((x) => x.stops.length > 1);
        // treindienst: tijdelijke spoorwijzigingen (per rit of per dag) en sporen buiten dienst; verlopen regels vallen weg
        const yday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
        const td = (Array.isArray(n.td) ? n.td : []).filter((r) => r && sid(r.s) && (r.k === "r" ? dRe.test(r.d) && r.d >= yday && txt2(r.to, 6) : r.k === "x" ? +r.until > Date.now() - 864e5 && +r.until > +r.from : false)).slice(0, 500).map((r) => r.k === "r"
          ? { id: sid(r.id) ? r.id : "r" + Math.random().toString(36).slice(2, 9), k: "r", s: r.s, ln: /^[A-Za-z0-9_-]{1,44}$/.test(r.ln) ? r.ln : "", nr: txt2(r.nr, 12), d: r.d, to: txt2(r.to, 6), fr0: txt2(r.fr0, 6), t: Math.round(+r.t || 0), g: sid(r.g) ? r.g : "" }
          : { id: sid(r.id) ? r.id : "x" + Math.random().toString(36).slice(2, 9), k: "x", s: r.s, tr: txt2(r.tr, 6), from: Math.round(+r.from), until: Math.round(+r.until) }).filter((r) => r.k === "x" || r.ln);
        // S-netten: regionale netten van S-treinen (naam NL/FR en welke lijnen erbij horen)
        const snet = (Array.isArray(n.snet) ? n.snet : []).filter((q) => q && sid(q.id)).slice(0, 50).map((q) => ({ id: q.id, n: txt2(q.n, 60), nf: txt2(q.nf, 60), ln: (Array.isArray(q.ln) ? q.ln : []).filter(sid).slice(0, 40) }));
        // spoorpunten: knooppunten van het spoor zonder station (alleen id en plek)
        const wp = (Array.isArray(n.wp) ? n.wp : []).filter((w) => w && sid(w.id) && isFinite(+w.x) && isFinite(+w.y)).slice(0, 4000).map((w) => ({ id: w.id, x: Math.round(+w.x * 10) / 10, y: Math.round(+w.y * 10) / 10, ...(Number.isInteger(w.b) ? { b: w.b } : {}), ...(w.pn ? { pn: String(w.pn).slice(0, 60) } : {}) }));
        // materieel (licht): vlootlijst met treinstelnummer, soort en (optioneel) depotstation; nummers uniek
        const seenNr = {};
        const fl = (Array.isArray(n.fl) ? n.fl : []).filter((f) => f && /^[A-Za-z0-9 ._-]{1,12}$/.test(String(f.nr || "")) && /^[a-z0-9_]{1,20}$/.test(String(f.mt || "")) && !seenNr[f.nr] && (seenNr[f.nr] = 1)).slice(0, 2500).map((f) => ({ nr: String(f.nr), mt: f.mt, ...(sid(f.dp) ? { dp: f.dp } : {}) }));
        // concept-dienstregeling: andere lijnen vanaf een ingangsdatum; is die datum al begonnen, dan wordt het concept de echte dienstregeling
        // ook nieuwe sporen en stations in het concept (nx.dsp / nx.dst = {add, del}): die "liggen" er vanaf de ingangsdatum
        let ln = n.ln, st = n.st, sp = n.sp, nx = null;
        if (n.nx && /^\d{4}-\d{2}-\d{2}$/.test(n.nx.d || "") && Array.isArray(n.nx.ln) && n.nx.ln.length <= 400) {
          const today = new Date(Date.now() + 36e5).toISOString().slice(0, 10); // Europe/Amsterdam (wintertijd); een uur verschil is hier niet erg
          const df = (x) => (x && (Array.isArray(x.add) || Array.isArray(x.del)) ? { add: (x.add || []).filter((o) => o && typeof o.id === "string").slice(0, 2000), del: (x.del || []).filter((i) => typeof i === "string").slice(0, 2000) } : null);
          const dsp = df(n.nx.dsp), dst = df(n.nx.dst);
          if (n.nx.d <= today) { ln = n.nx.ln; if (dsp) sp = nxApplyW(sp, dsp); if (dst) st = nxApplyW(st, dst); cfg.drn = txt2(n.nx.n, 60); cfg.drnf = txt2(n.nx.nf, 60); cfg.drf = n.nx.d; }
          else nx = { d: n.nx.d, n: txt2(n.nx.n, 60), nf: txt2(n.nx.nf, 60), ln: n.nx.ln, ...(dsp ? { dsp } : {}), ...(dst ? { dst } : {}) };
        }
        // concept ingegaan (door dit opslaan, of de app had het al toegepast): de oude dienstregeling naar het archief
        if (prev && prev.nx && prev.nx.d <= hsToday() && !nx) { if (!cfg.drf) { cfg.drf = prev.nx.d; cfg.drn = txt2(prev.nx.n, 60); cfg.drnf = txt2(prev.nx.nf, 60); } await hsArchive(env, prev, prev.nx.d); }
        const net = { v: 1, rev: Date.now().toString(36), t: Date.now(), st, sp, ln, poi, wp, cfg, plan, cal, nb, sn, sx, td, snet, fl, ...(nx ? { nx } : {}) };
        await env.HS_KV.put("hsnet-v1", JSON.stringify(net)); await jaarPlan(env, plan); await nbBewaar(env, net);
        if (prev) await env.HS_KV.put("hsnet-prev", JSON.stringify(prev)); // één stap terug, voor de zekerheid
        // systeembericht in Discord: wat er in de huidige en de concept-dienstregeling veranderd is (en het sein als het concept nu ingaat)
        const job = (async () => { if (!(prev && prev.nx && prev.nx.d <= hsToday() && !nx && await hsNxSein(env, prev, net))) await dcHsNet(env, prev, net); /* concept is nu ingegaan: alleen het sein */ })().catch(() => {});
        if (ctx) ctx.waitUntil(job); else await job;
        return out({ ok: true, rev: net.rev, t: net.t, fix: nk.fix.length });
      }
      const net = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") || { v: 1, rev: "", t: 0, st: [], sp: [], ln: [], cfg: {} };
      if (ctx && net.nx && net.nx.d <= hsToday()) ctx.waitUntil(hsNxWissel(env).catch(() => {})); // vangnet als de nachtelijke wissel niet liep
      return out({ ok: true, net }, 200, 10);
    }
    // archief van oude dienstregelingen (?hsarch = lijst, ?hsarch=<id> = die dienstregeling). Lezen mag iedereen.
    if (q.has("hsarch")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      const id = q.get("hsarch");
      if (!id || id === "1" || id === "list") return out({ ok: true, list: JSON.parse((await env.HS_KV.get("hsarch")) || "[]") }, 200, 60);
      if (!/^[0-9a-z-]{1,40}$/.test(id)) return out({ ok: false, error: "id" }, 400);
      const a = JSON.parse((await env.HS_KV.get("hsarch:" + id)) || "null");
      return a ? out({ ok: true, arch: a }, 200, 300) : out({ ok: false, error: "notfound" }, 404);
    }

    // HS-abonnementen (persoonlijk, wisselende Aztec): beheer via HS-Diensten, koppelen en controleren openbaar
    if (q.has("hsab") || q.has("hsabk") || q.has("hsabs") || q.has("hsabc") || q.has("hsabp")) return hsAbo(req, env, q, out);
    if (q.has("hsuvb") || q.has("hsuvbk") || q.has("hsuvbs") || q.has("hsuvbm")) return hsUvb(req, env, q, out);
    if (q.has("hsmld") || q.has("hsmldn") || q.has("hsmlds") || q.has("hsmldm")) return hsMld(req, env, q, out);
    // taal van de Discord-berichten over de HS-status (één taal): lezen mag iedereen, wijzigen met de HS-Diensten-token
    if (q.has("hsdclang")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method === "POST") {
        let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
        if (!env.DIENSTEN_CODE) return out({ ok: false, error: "token" }, 401); { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); } // Discord-taal: alleen de beheerder
        if (!["nl", "fr", "de"].includes(b.lang)) return out({ ok: false, error: "lang" }, 400);
        await env.HS_KV.put("dc:lang", b.lang); return out({ ok: true, lang: b.lang });
      }
      return out({ ok: true, lang: (await env.HS_KV.get("dc:lang")) || "nl" });
    }
    // Jaaroverzicht: aantal storingen, werkzaamheden, stakingen en stationssluitingen in een jaar (+ uren hinder). Alleen tellingen, GET voor iedereen.
    if (q.has("hsjaar")) {
      if (req.method === "POST") { // beheerder vult een jaar aan met wat er vóór het tellen gebeurde: {op:"extra", y, n:{storing,…}, u}
        let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
        const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
        const pm = await perms(env, me); if (!pm || !pm.adm) return out({ ok: false, error: "rol" }, 403);
        const yy = +b.y; if (b.op !== "extra" || !(yy >= 2020 && yy <= 2100)) return out({ ok: false, error: "op" }, 400);
        const n = {}; JAAR_TY.forEach((t) => { n[t] = Math.max(0, Math.min(9999, Math.round(+((b.n || {})[t]) || 0))); });
        const u = Math.max(0, Math.min(99999, Math.round(+b.u || 0))), leeg = !u && !JAAR_TY.some((t) => n[t]);
        await kern(env, { op: "mset", k: "hsjaar", key: "m" + yy, val: leeg ? null : { n, u, a: Date.UTC(yy, 0, 1), z: Date.UTC(yy, 11, 31) } });
        await audit(env, { pid: me.pid || "", a: "hsjaar.extra", id: String(yy) });
        const v = (await kern(env, { op: "get", k: "hsjaar" })).v || {}, t = jaarTel(v, yy); return out({ ok: true, y: yy, n: t.n, u: t.u, m: t.m });
      }
      const y = +q.get("hsjaar"); if (!(y >= 2020 && y <= 2100)) return out({ ok: false, error: "jaar" }, 400);
      const v = (await kern(env, { op: "get", k: "hsjaar" })).v || {}, t = jaarTel(v, y), first = Object.keys(v).filter((k) => k[0] !== "m").reduce((m, k) => Math.min(m, (v[k] && v[k].a) || m), Infinity);
      return out({ ok: true, y, n: t.n, u: t.u, m: t.m, sinds: isFinite(first) ? first : null }, 200, 30);
    }
    if (q.has("hsstatus")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method === "POST") {
        if (!env.DIENSTEN_CODE) return out({ ok: false, error: "nocode" }, 500);
        let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
        const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
        if (!can(await perms(env, me), "stset")) return out({ ok: false, error: "rol" }, 403); // storingen zetten en plannen: beheerder en verkeersleiding
        const r = await mlApi(env, b, me); return out(r, r.ok ? 200 : r.error === "anders" || r.error === "weg" || r.error === "vol" ? 409 : 400);
      }
      const M = await mlStatus(env, true);
      return out({ ok: true, status: M.status, bv: M.bv }, 200, 15);
    }

    // Pushmeldingen bij HS-storingen (?push=key|sub|unsub|test). Abonnementen staan in KV.
    if (q.has("push")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      const a = q.get("push");
      if (a === "key") return out({ ok: true, k: (await vapidKeys(env.HS_KV)).pub }, 200, 3600);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const sub = b.sub || {}, ep = String(sub.endpoint || b.endpoint || "");
      if (!pushHostOk(ep)) return out({ ok: false, error: "endpoint" }, 400);
      if (a === "unsub") { await kern(env, { op: "del", k: "push-subs", by: "endpoint", ids: [ep] }); return out({ ok: true }); }
      if (a === "sub") {
        const k = sub.keys || {};
        if (!k.p256dh || !k.auth || ub64u(k.p256dh).length !== 65 || ub64u(k.auth).length !== 16) return out({ ok: false, error: "keys" }, 400);
        const r = await kern(env, { op: "push", k: "push-subs", uniq: "endpoint", full: 500, item: { endpoint: ep, p256dh: k.p256dh, auth: k.auth, lang: ["nl", "fr", "de", "both"].includes(b.lang) ? b.lang : "nl", t: Date.now() } });
        if (!r.ok) return out({ ok: false, error: r.error || "full" }, 507);
        return out({ ok: true, n: r.n });
      }
      if (a === "test") {
        const all = (await kern(env, { op: "get", k: "push-subs" })).v || [], me = all.find((x) => x.endpoint === ep);
        if (!me) return out({ ok: false, error: "nosub" }, 404);
        const v = await vapidKeys(env.HS_KV);
        const st = me.lang === "fr" ? { title: "CFH · Test", body: "Les notifications fonctionnent." }
          : me.lang === "de" ? { title: "HE · Test", body: "Benachrichtigungen funktionieren." }
          : me.lang === "both" ? { title: "HS · Test", body: "Meldingen werken. / Les notifications fonctionnent." }
          : { title: "HS · Test", body: "Meldingen werken." };
        const r = await pushOne(v, me, JSON.stringify({ ...st, tag: "hs-test" }));
        return out({ ok: r >= 200 && r < 300, status: r });
      }
      return out({ ok: false }, 400);
    }

    // HS Aztec: kaartje volgens UIC 918.9 (DOSIPAS U2 + FCB3), ondertekend met de HS-sleutel (?tuic, alleen met Diensten-toegang)
    if (q.has("tuic") || q.has("t9183")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method !== "POST") return out({ ok: false }, 405);
      const code = env.DIENSTEN_CODE;
      if (!code) return out({ ok: false, error: "nocode" }, 500);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); } // UIC-kaartjes maken: alleen de beheerder
      const t = b.t || {}, txt = (v, n) => typeof v === "string" && v.trim().length > 0 && v.length <= n;
      if (!txt(t.n, 40) || !txt(t.f, 40) || !txt(t.t, 40) || !/^\d{4}-\d{2}-\d{2}$/.test(t.d || "") || (t.tr && !txt(t.tr, 20)) || ![1, 2].includes(t.c))
        return out({ ok: false, error: "payload" }, 400);
      if (t.ab !== undefined && t.ab !== "" && t.ab !== "40" && t.ab !== "100") return out({ ok: false, error: "payload" }, 400);
      if (t.cat !== undefined && !["kind", "jong", "volw", "65"].includes(t.cat)) return out({ ok: false, error: "payload" }, 400);
      if (t.pr !== undefined && !/^\d{1,5}\.\d{2}$/.test(String(t.pr))) return out({ ok: false, error: "payload" }, 400);
      const days = (Date.parse(t.d + "T00:00:00Z") - Date.now()) / 864e5;
      if (!(days > -2 && days < 366)) return out({ ok: false, error: "date" }, 400);
      const k = await ticketKeys(env.HS_KV), rnd = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
      const id = "HS-" + new Date().getUTCFullYear() + "-" + String(rnd).padStart(6, "0");
      const key = await crypto.subtle.importKey("jwk", k.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
      const tt = { id, n: t.n.trim(), f: t.f.trim(), t: t.t.trim(), d: t.d, tr: (t.tr || "").trim(), c: t.c, ab: t.ab || "", pr: t.pr || "", cat: t.cat || "volw" };
      if (q.has("t9183")) {
        // internationaal kaartje: UIC 918.3 v2 (U_HEAD + U_TLAY/RCT2), tekst in NL, FR of EN
        const lg = ["nl", "fr", "en", "de"].includes(t.lg) ? t.lg : "nl";
        const recs = HSUIC.records9183(tt, lg);
        const comp = new Uint8Array(await new Response(new Blob([recs]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
        const raw9 = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, comp));
        return out({ ok: true, id, kid: k.kid, b: b64u(HSUIC.frame9183(keyNum(k.kid), raw9, comp)) });
      }
      const l1 = HSUIC.buildLevel1(Object.assign({ lg: t.lg === "fr" ? "fr" : "nl" }, tt), keyNum(k.kid));
      const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, HSUIC.level1Bytes(l1)));
      return out({ ok: true, id, kid: k.kid, b: b64u(HSUIC.frame(l1, HSUIC.rawToDer(raw))) });
    }

    // HS-tegoed: reizigersrekening, saldo in een Durable Object (HsTegoed), kopen, annuleren, compensatie aanvragen (?rk)
    if (q.has("rk")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const rr = await rkApi(env, b, req); return out(rr, rr && rr.error === "rol" ? 403 : rr && rr.error === "token" ? 401 : 200);
    }

    // Kaartjes van andere vervoerders: publieke sleutel uit het UIC-sleutelregister (?uickey=RICS:sleutel)
    /* HS In dienst op telefoon en horloge gelijk (?hsdsync, POST {op}). Zie dsMerge() voor hoe twee standen samengaan.
       kcode: telefoon maakt een koppelcode (6 cijfers, 5 min, één keer) · koppel: horloge ruilt de code voor een eigen login (90 dagen, alleen "dienst")
       get / put: de dienst van vandaag ophalen of samenvoegen · horloges / ontkoppel: gekoppelde horloges van jouw personeelsnummer. */
    if (q.has("hsdsync")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      if (b.op === "koppel") {
        const rl = await rlTake(env, "dwfail:" + (await rlIp(req)), { max: 5, ttl: 15 * 6e4, w: 15 * 6e4 });
        if (!rl.go) return out({ ok: false, error: "slot", wait: Math.ceil((rl.wait || 9e5) / 1000) }, 429);
        const code = String(b.code || "").replace(/\D/g, ""), C = (await kern(env, { op: "get", k: "dwcode" })).v || {}, c = /^\d{6}$/.test(code) ? C[code] : null;
        if (!c || !(c.exp > Date.now())) return out({ ok: false, error: "code" }, 403);
        await kern(env, { op: "mmerge", k: "dwcode", val: { [code]: null } });
        await kern(env, { op: "rlDel", k: "dwfail:" + (await rlIp(req)) }).catch(() => {});
        const nm = String(b.nm || "Horloge").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40) || "Horloge";
        const ses = await kern(env, { op: "sesNew", via: "horloge", dur: "w", pid: c.pid, role: "pers", ua: "⌚ " + nm });
        await audit(env, { wie: c.pid, wat: "horloge gekoppeld", nm });
        return out({ ok: true, token: ses.token, pid: c.pid, nm: await persNm(env, c.pid), exp: ses.exp });
      }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const pm = await perms(env, me); if (!can(pm, "dienst")) return out({ ok: false, error: "rol" }, 403);
      const pid = me.role === "pers" ? me.pid : String(b.pid || "").trim().toUpperCase();
      if (!/^[A-Z0-9-]{1,12}$/.test(pid)) return out({ ok: false, error: "pid" }, 400);
      const watches = async () => ((await kern(env, { op: "sesList" })).list || []).filter((x) => x.pid === pid && x.via === "horloge").map((x) => ({ id: x.id, nm: String(x.ua || "").replace(/^⌚\s*/, ""), t0: x.t0, last: x.last }));
      if (b.op === "kcode") {
        if (me.via === "horloge") return out({ ok: false, error: "rol" }, 403);
        const now = Date.now(), C = (await kern(env, { op: "get", k: "dwcode" })).v || {}, V = {};
        for (const c of Object.keys(C)) if (!(C[c].exp > now) || C[c].pid === pid) V[c] = null;
        let code = ""; for (let i = 0; i < 20 && (!code || C[code]); i++) code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        V[code] = { pid, exp: now + 5 * 6e4 }; await kern(env, { op: "mmerge", k: "dwcode", val: V });
        return out({ ok: true, code, exp: now + 5 * 6e4 });
      }
      if (b.op === "horloges") return out({ ok: true, list: await watches() });
      if (b.op === "los") { if (me.via !== "horloge") return out({ ok: false, error: "rol" }, 403); await kern(env, { op: "sesDel", id: me.id }); await audit(env, { wie: pid, wat: "horloge ontkoppeld (op het horloge)" }); return out({ ok: true }); }
      if (b.op === "ontkoppel") {
        if (me.via === "horloge") return out({ ok: false, error: "rol" }, 403);
        const id = String(b.id || "").slice(0, 20), L = await watches(); if (!L.some((x) => x.id === id)) return out({ ok: false, error: "onbekend" }, 404);
        await kern(env, { op: "sesDel", id }); await audit(env, { wie: pid, wat: "horloge ontkoppeld" }); return out({ ok: true, list: await watches() });
      }
      if (b.op === "get" || b.op === "put") {
        const src = me.via === "horloge" ? "w" : "p";
        for (let i = 0; i < 4; i++) {
          const cur = ((await kern(env, { op: "get", k: "dsync" })).v || {})[pid] || null;
          if (b.op === "get") return out({ ok: true, S: cur ? cur.S : null, rev: cur ? cur.rev : 0, nw: (await watches()).length, me: src });
          const inc = dsClean(b.S, src); if (!inc) return out({ ok: false, error: "S" }, 400);
          const S = cur && cur.S ? dsMerge(cur.S, inc) : inc;
          if (cur && JSON.stringify(S) === JSON.stringify(cur.S)) return out({ ok: true, S, rev: cur.rev, nw: (await watches()).length, me: src });
          const r = await kern(env, { op: "mcas", k: "dsync", key: pid, rev: cur ? cur.rev : 0, val: { S, at: Date.now(), [src]: Date.now() } });
          if (r.ok) return out({ ok: true, S, rev: (cur ? cur.rev : 0) + 1, nw: (await watches()).length, me: src });
        }
        return out({ ok: false, error: "druk" }, 409);
      }
      return out({ ok: false, error: "op" }, 400);
    }

    /* Uitslag van de rooktest op GitHub (?cimeld, POST): alleen met de geheime CI_MELD_CODE (Cloudflare-secret én GitHub-secret).
       HS Systeem stuurt de eigenaar (DISCORD_OWNER_ID) een persoonlijk bericht; lukt dat niet, dan in het systeemkanaal. */
    if (q.has("cimeld")) {
      if (req.method !== "POST") return out({ ok: false }, 405);
      if (!env.CI_MELD_CODE) return out({ ok: false, error: "uit" }, 503);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      if (!(await ciCodeOk(env.CI_MELD_CODE, b && b.code))) return out({ ok: false, error: "code" }, 403);
      const r = await ciMeld(env, b);
      return out({ ok: r.ok, via: r.via }, r.ok ? 200 : 502);
    }

    /* Bedrijfsgegevens van HS (naam, adres, contact, camerawet): één plek, gebruikt door o.a. Treinstickers.
       GET = voor iedereen (staat op stickers); POST = alleen beheerder slaat op (HsKern "hsorg"). */
    if (q.has("hsorg")) {
      if (req.method === "GET") return out({ ok: true, org: orgPub((await kern(env, { op: "get", k: "hsorg" })).v) }, 200, 60);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const pm = await perms(env, me); if (!pm || !pm.adm) return out({ ok: false, error: "rol" }, 403);
      const o = b.org && typeof b.org === "object" ? b.org : {}, v = {};
      for (const k of Object.keys(ORG_DEF)) { if (k === "wd") { if (/^\d{4}-\d{2}-\d{2}$/.test(o.wd || "") && !isNaN(Date.parse(o.wd))) v.wd = o.wd; continue; }
        if (typeof o[k] === "string") v[k] = o[k].replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, /^nm[fd]?$/.test(k) || k === "str" ? 60 : 80); }
      if (!v.nm || !v.str || !v.pl) return out({ ok: false, error: "leeg" }, 400);
      v.t = Date.now(); v.by = me.pid || "beheer";
      await kern(env, { op: "mmerge", k: "hsorg", val: v });
      await audit(env, { pid: me.pid || "", a: "hsorg.save" });
      return out({ ok: true, org: orgPub((await kern(env, { op: "get", k: "hsorg" })).v) });
    }
    /* Treinontwerp (HS-Diensten, alleen beheerder): eigen kleurstellingen als lagen op het getekende zijaanzicht.
       GET = iedereen leest de ontwerpen; POST {op:"save", d} of {op:"del", id} = alleen beheerder (HsKern "hsontwerp", hoogstens 40). */
    if (q.has("hsontwerp")) {
      const all = async () => { const v = (await kern(env, { op: "get", k: "hsontwerp" })).v || {}; return Object.keys(v).map((k) => v[k]).filter((x) => x && x.id).sort((a, b) => (b.t || 0) - (a.t || 0)); };
      if (req.method === "GET") return out({ ok: true, list: await all() }, 200, 30);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const pm = await perms(env, me); if (!pm || !pm.adm) return out({ ok: false, error: "rol" }, 403);
      if (b.op === "del") { const id = String(b.id || "").slice(0, 20); const v = (await kern(env, { op: "get", k: "hsontwerp" })).v || {};
        if (!v[id]) return out({ ok: false, error: "weg" }, 404); await kern(env, { op: "mset", k: "hsontwerp", key: id, val: null });
        await audit(env, { pid: me.pid || "", a: "hsontwerp.del", x: id }); return out({ ok: true, list: await all() }); }
      if (b.op !== "save") return out({ ok: false, error: "op" }, 400);
      const d = ontwerpClean(b.d); if (!d) return out({ ok: false, error: "ontwerp" }, 400);
      const v = (await kern(env, { op: "get", k: "hsontwerp" })).v || {};
      if (!v[d.id] && Object.keys(v).length >= 40) return out({ ok: false, error: "vol" }, 409);
      d.t = Date.now(); d.by = me.pid || "beheer"; await kern(env, { op: "mset", k: "hsontwerp", key: d.id, val: d });
      await audit(env, { pid: me.pid || "", a: "hsontwerp.save", x: d.id });
      return out({ ok: true, d, list: await all() });
    }
    /* HS Nieuws (hs_nieuws.html; schrijven in HS-Diensten, alleen beheerder): nieuwsberichten in NL/FR/DE.
       GET = iedereen leest; POST {op:"save", d} of {op:"del", id} = alleen beheerder (HsKern "hsnieuws", hoogstens 30, nieuwste eerst). */
    /* OV-verbod (?hsovb): verbod op naam (genormaliseerd: geen hoofdletters, accenten of dubbele spaties), facultatief nummer.
       GET ?hsovb=1&n=<naam> = actief verbod op die naam (iedereen: automaat, Mijn HS, scanner); POST op "claim" = reiziger dient een claim in (iedereen, max 5 per adres per dag);
       POST met beheerder-sessie: list, save, lift, ans (claim toekennen/afwijzen/verkorten), nr (volgend vrij OVB-nummer). HsKern ovban. */
    if (q.has("hsovb")) {
      const all = async () => { const v = (await kern(env, { op: "get", k: "ovban" })).v || {}; return Object.keys(v).map((k) => v[k]).filter((x) => x && x.id).sort((p, r2) => ovbOrd(r2) - ovbOrd(p)); };
      if (req.method === "GET") { const x = await ovbFind(env, q.get("n") || ""); return out({ ok: true, ban: x ? ovbPub(x) : null }, 200, 15); }
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const cl = (v, n) => String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, " ").trim().slice(0, n);
      if (b.op === "claim") {
        const x = await ovbFind(env, b.n || ""); if (!x) return out({ ok: false, error: "geen" }, 404);
        if (x.claim && x.claim.st === "open") return out({ ok: false, error: "open" }, 409);
        const txt = cl(b.txt, 600); if (txt.length < 5) return out({ ok: false, error: "tekst" }, 400);
        const rl = await rlTake(env, "ovbc:" + (await rlIp(req)) + ":" + hsToday(), { max: 5, ttl: 864e5 }); if (!rl.go) return out({ ok: false, error: "veel" }, 429);
        x.claim = { t: Date.now(), txt, ct: cl(b.ct, 80), st: "open" }; await kern(env, { op: "mset", k: "ovban", key: x.id, val: x });
        await audit(env, { pid: "", a: "ovban.claim", x: x.id });
        return out({ ok: true, ban: ovbPub(x) });
      }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const pm = await perms(env, me); if (!pm || !pm.adm) return out({ ok: false, error: "rol" }, 403);
      const nextNr = async () => { let m = 0; (await all()).forEach((x) => { const k = /^OVB-(\d+)$/.exec(x.nr || ""); if (k) m = Math.max(m, +k[1]); }); return "OVB-" + String(m + 1).padStart(4, "0"); };
      if (b.op === "list") return out({ ok: true, list: await all(), next: await nextNr() });
      if (b.op === "nr") return out({ ok: true, nr: await nextNr() });
      if (b.op === "save") {
        const nm = cl(b.nm, 60), key = ovbKey(nm); if (!key) return out({ ok: false, error: "naam" }, 400);
        const until = +b.until; if (!(until > Date.now())) return out({ ok: false, error: "tot" }, 400);
        const nr = cl(b.nr, 20); if (nr && !/^[A-Za-z0-9-]{1,20}$/.test(nr)) return out({ ok: false, error: "nr" }, 400);
        const L = await all(); if (L.some((x) => x.k === key && !x.lift && x.until > Date.now() && x.id !== b.id)) return out({ ok: false, error: "dubbel" }, 409);
        if (nr && L.some((x) => x.nr === nr && x.id !== b.id)) return out({ ok: false, error: "nrbezet" }, 409);
        const old = b.id ? L.filter((x) => x.id === b.id)[0] : null; if (b.id && !old) return out({ ok: false, error: "weg" }, 404);
        const x = Object.assign(old || { id: "ovb" + Date.now().toString(36) + abRand(3), t: Date.now(), by: me.pid || "beheer" }, { nm, k: key, nr, why: cl(b.why, 60), x: cl(b.x, 300), until });
        delete x.lift; await kern(env, { op: "mset", k: "ovban", key: x.id, val: x });
        await audit(env, { pid: me.pid || "", a: "ovban.save", x: x.id + " " + (nr || "") });
        return out({ ok: true, d: x, list: await all() });
      }
      const x = (await all()).filter((y) => y.id === b.id)[0]; if (!x) return out({ ok: false, error: "weg" }, 404);
      if (b.op === "lift") { x.lift = Date.now(); await kern(env, { op: "mset", k: "ovban", key: x.id, val: x }); await audit(env, { pid: me.pid || "", a: "ovban.lift", x: x.id }); return out({ ok: true, list: await all() }); }
      if (b.op === "ans") {
        if (!x.claim) return out({ ok: false, error: "geen" }, 404); const k = ["ok", "nee", "kort"].includes(b.st) ? b.st : ""; if (!k) return out({ ok: false, error: "st" }, 400);
        if (k === "kort") { const u = +b.until; if (!(u > Date.now() && u < x.until)) return out({ ok: false, error: "tot" }, 400); x.until = u; }
        x.claim.st = k; x.claim.ans = cl(b.ans, 300); x.claim.at = Date.now();
        if (k === "ok") x.lift = Date.now();
        await kern(env, { op: "mset", k: "ovban", key: x.id, val: x }); await audit(env, { pid: me.pid || "", a: "ovban.ans", x: x.id + " " + k });
        return out({ ok: true, list: await all() });
      }
      return out({ ok: false, error: "op" }, 400);
    }
    if (q.has("hsnieuws")) {
      const all = async () => { const v = (await kern(env, { op: "get", k: "hsnieuws" })).v || {}; return Object.keys(v).map((k) => v[k]).filter((x) => x && x.id).sort((a, b) => (b.d || "").localeCompare(a.d || "") || (b.t || 0) - (a.t || 0)); };
      if (req.method === "GET") return out({ ok: true, list: await all() }, 200, 30);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401);
      const pm = await perms(env, me); if (!pm || !pm.adm) return out({ ok: false, error: "rol" }, 403);
      if (b.op === "del") { const id = String(b.id || "").slice(0, 20); const v = (await kern(env, { op: "get", k: "hsnieuws" })).v || {};
        if (!v[id]) return out({ ok: false, error: "weg" }, 404); await kern(env, { op: "mset", k: "hsnieuws", key: id, val: null });
        await audit(env, { pid: me.pid || "", a: "hsnieuws.del", x: id }); return out({ ok: true, list: await all() }); }
      if (b.op !== "save") return out({ ok: false, error: "op" }, 400);
      const d = nieuwsClean(b.d); if (!d) return out({ ok: false, error: "bericht" }, 400);
      const v = (await kern(env, { op: "get", k: "hsnieuws" })).v || {};
      if (!v[d.id] && Object.keys(v).length >= 30) return out({ ok: false, error: "vol" }, 409);
      d.t = Date.now(); d.by = me.pid || "beheer"; await kern(env, { op: "mset", k: "hsnieuws", key: d.id, val: d });
      await audit(env, { pid: me.pid || "", a: "hsnieuws.save", x: d.id });
      return out({ ok: true, d, list: await all() });
    }
    /* HS Kaartjesautomaat (hs_automaat.html): kaartje "betalen" als simulatie (geen geld). Maakt echte HS-kaartjes (UIC 918.9, ondertekend)
       met een eenmalige link naar Mijn HS (zoals ?tkl). Betalen met HS-tegoed gaat via ?rk (op "buy"). Per adres maximaal 12 aankopen per dag. */
    if (q.has("hsauto")) {
      if (!env.HS_KV) return out({ ok: false, error: "nokv" }, 500);
      if (req.method !== "POST") return out({ ok: false }, 405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return out({ ok: false, error: "json" }, 400); }
      return out(await autoSim(env, b, req));
    }
    if (q.has("uickey")) {
      const m = /^([0-9A-Za-z]{1,5}):([0-9A-Za-z]{1,6})$/.exec(q.get("uickey") || "");
      if (!m) return out({ ok: false, error: "param" }, 400);
      let xml;
      try { xml = await uicRegistry(); } catch (e) { return out({ ok: false, error: "registry" }, 502); }
      const norm = (v) => /^\d+$/.test(v) ? String(+v) : v.trim().toUpperCase();
      const want = norm(m[1]), wantId = norm(m[2]);
      const tag = (b, n) => { const r = new RegExp("<" + n + ">([\\s\\S]*?)</" + n + ">").exec(b); return r ? r[1].trim() : ""; };
      let name = "", hit = null;
      for (const b of xml.match(/<key>[\s\S]*?<\/key>/g) || []) {
        if (norm(tag(b, "issuerCode")) !== want) continue;
        name = name || tag(b, "issuerName");
        if (norm(tag(b, "id")) === wantId) { hit = b; break; }
      }
      if (!hit) return out({ ok: true, found: false, name }, 200, 3600);
      return out({ ok: true, found: true, name: tag(hit, "issuerName") || name, k: tag(hit, "publicKey").replace(/\s+/g, ""),
        alg: tag(hit, "signatureAlgorithm"), from: tag(hit, "startDate"), until: tag(hit, "endDate"), forged: tag(hit, "keyForged") }, 200, 86400);
    }

    // Bus via Transitous (open data, o.a. OVapi/NDOV): halte zoeken (?bushalte=tekst) en vertrektijden (?bus=<stopId>)
    const TRX = "https://api.transitous.org/api";
    const TH = { headers: { "User-Agent": "HS-Startpagina/1.0 (https://mister-yoshi.github.io)" } };
    if (q.has("bushalte")) {
      const t = (q.get("bushalte") || "").trim();
      if (t.length < 2) return out({ stops: [] });
      const r = await xf(TRX + "/v1/geocode?type=STOP&place=52.993,6.562&text=" + encodeURIComponent(t), TH);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const stops = (Array.isArray(j) ? j : []).filter((x) => x.id).slice(0, 8).map((x) => ({
        id: x.id, n: x.name || "",
        a: ((x.areas || []).find((ar) => ar.default) || (x.areas || [])[0] || {}).name || "",
      }));
      return out({ stops }, 200, 3600);
    }
    if (q.has("bus")) {
      const id = q.get("bus") || "";
      const u = new URLSearchParams({ stopId: id, n: "14", mode: "BUS", radius: "80" });
      const r = await xf(TRX + "/v5/stoptimes?" + u, TH);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const deps = (j.stopTimes || []).map((s) => {
        const p = s.place || {};
        return {
          pt: p.scheduledDeparture || p.departure || null, at: p.departure || null, rt: !!s.realTime,
          la: p.lat ? Math.round(p.lat * 1e5) / 1e5 : 0, lo: p.lon ? Math.round(p.lon * 1e5) / 1e5 : 0, sn: p.name || "",
          line: s.routeShortName || s.displayName || "", dir: s.headsign || "",
          x: !!s.cancelled, tr: p.track || p.scheduledTrack || "", op: s.agencyName || "",
          col: s.routeColor || "", t: s.tripId || "", rit: s.tripShortName || "",
        };
      });
      return out({ deps }, 200, 20);
    }
    /* Bus, tram, metro en veer voor de Planning (?btmdep=<stopId>&time=<ISO>): geplande vertrekken op een gekozen dag en tijd (Transitous).
       Met &rail=1 juist alleen treinen: terugval voor ritten uit tekst als NS een trein niet kent (bijv. Duitse stations). */
    if (q.has("btmdep")) {
      const id = q.get("btmdep") || "", tm = q.get("time") || "", rail = q.get("rail") === "1";
      if (!id) return out({ deps: [] });
      const u = new URLSearchParams({ stopId: id, n: "30", mode: rail ? "RAIL" : "BUS,TRAM,SUBWAY,FERRY,COACH", radius: "120" });
      if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(tm)) u.set("time", new Date(tm).toISOString());
      const r = await xf(TRX + "/v5/stoptimes?" + u, TH);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const deps = (j.stopTimes || []).filter((s) => s.tripId && (rail ? /RAIL|TRAIN/i.test(s.mode || "") : !/RAIL|TRAIN/i.test(s.mode || ""))).map((s) => {
        const p = s.place || {};
        return { pt: p.scheduledDeparture || p.departure || null, sn: p.name || "", sid: p.stopId || "", line: s.routeShortName || s.displayName || "", dir: s.headsign || "",
          x: !!s.cancelled, tr: p.scheduledTrack || p.track || "", op: s.agencyName || "", col: s.routeColor || "", t: s.tripId, mode: s.mode || "BUS", nr: s.tripShortName || "", rt: !!s.realTime, at: p.departure || null };
      });
      return out({ deps }, 200, 60);
    }
    // Plaats (halte) ingekort
    const pl = (p) => p && {
      n: p.name || "", id: p.stopId || "",
      la: p.lat ? Math.round(p.lat * 1e5) / 1e5 : 0, lo: p.lon ? Math.round(p.lon * 1e5) / 1e5 : 0, // voor het weer bij de uitstaphalte
      pt: p.scheduledDeparture || p.scheduledArrival || null, at: p.departure || p.arrival || null,
      pa: p.scheduledArrival || null, aa: p.arrival || null, pd: p.scheduledDeparture || null, ad: p.departure || null,
      tr: p.track || p.scheduledTrack || "", ptr: p.scheduledTrack || "", x: !!p.cancelled,
    };
    // Tussenhaltes van een busrit (?bustrip=<tripId>)
    if (q.has("bustrip")) {
      const r = await xf(TRX + "/v5/trip?tripId=" + encodeURIComponent(q.get("bustrip") || ""), TH);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const leg = (j.legs || []).find((l) => l.mode !== "WALK") || {};
      const stops = [pl(leg.from)].concat((leg.intermediateStops || []).map(pl), [pl(leg.to)]).filter(Boolean);
      return out({ line: leg.routeShortName || leg.displayName || "", dir: leg.headsign || "", op: leg.agencyName || "", rit: leg.tripShortName || "", mode: leg.mode || "", stops }, 200, 30);
    }
    // OV-reisplanner (?ovplan=1&from=<stopId>&to=<stopId>&time=ISO&arr=1)
    if (q.has("ovplan")) {
      // Alleen bus, tram, metro en veer: treinen lopen via de NS-planner
      const u = new URLSearchParams({ fromPlace: q.get("from") || "", toPlace: q.get("to") || "", transitModes: "BUS,COACH,TRAM,SUBWAY,FERRY" });
      if (q.get("time")) u.set("time", q.get("time") || "");
      if (q.get("arr") === "1") u.set("arriveBy", "true");
      const r = await xf(TRX + "/v5/plan?" + u, TH);
      if (!r.ok) return bron(out, r, true);
      const j = await rjson(r);
      const its = (j.itineraries || []).map((it) => ({
        dur: it.duration, tf: it.transfers,
        legs: (it.legs || []).map((l) => ({
          m: l.mode || "", o: pl(l.from), d: pl(l.to), dur: l.duration,
          line: l.routeShortName || l.displayName || "", dir: l.headsign || "", op: l.agencyName || "",
          rt: !!l.realTime, x: !!l.cancelled, rit: l.tripShortName || "", trip: l.tripId || "",
          ns: (l.intermediateStops || []).length,
        })),
      }));
      return out({ its }, 200, 30);
    }

    // Live treinposities voor de kaart (?vehicles=1)
    if (q.has("vehicles")) {
      const r = await xf("https://gateway.apiportal.ns.nl/virtual-train-api/api/vehicle", H);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const list = ((j.payload && j.payload.treinen) || []).filter((t) => t.lat && t.lng).map((t) => ({
        nr: t.treinNummer, la: Math.round(t.lat * 1e5) / 1e5, lo: Math.round(t.lng * 1e5) / 1e5,
        v: Math.round(t.snelheid || 0), d: Math.round(t.richting || 0), ty: t.type || "",
      }));
      return out({ t: Date.now(), trains: list }, 200, 10);
    }

    // Treindelen met hun eigen bestemming (?units=3049, optioneel &st=UT): materieelnummer, type en eindbestemming per deel
    if (q.has("units")) {
      const nr = (q.get("units") || "").replace(/\D/g, ""), st = (q.get("st") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!nr) return out({ error: 400 }, 400);
      const r = await xf("https://gateway.apiportal.ns.nl/virtual-train-api/api/v1/trein/" + nr + (st ? "/" + st : ""), H);
      if (!r.ok) return bron(out, r);
      const t = await rjson(r);
      if (q.get("raw") === "1") return out(t, 200, 30);
      const md = t.materieeldelen || [];
      return out({ nr, st: t.station || st, units: md.map((m) => ({ nr: String(m.materieelnummer || ""), type: m.type || "", dest: (m.eindbestemming && (m.eindbestemming.naam || m.eindbestemming)) || m.bestemming || "" })) }, 200, 30);
    }

    // Tussenhaltes van een trein (?journey=1634): alle stops met tijden en sporen
    if (q.has("journey")) {
      const nr = (q.get("journey") || "").replace(/\D/g, "");
      if (!nr) return out({ error: 400 }, 400);
      const r = await xf(API + "/v2/journey?train=" + nr + nsDT(q), H); /* ?dateTime=: een trein op een andere dag (Planning) */
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      if (q.get("raw") === "1") return out(j, 200, 30);
      /* treindelen per halte (materieelnummers) en, bij splitsen, alle vertrekken met hun bestemming */
      const sk = (s) => { const k = s.actualStock || s.plannedStock || {}; return (k.trainParts || []).map((p) => String(p.stockIdentifier || "")).filter((x) => x && x !== "0"); };
      const stops = ((j.payload && j.payload.stops) || [])
        .filter((s) => s.status !== "PASSING")
        .map((s) => {
          const a = (s.arrivals || [])[0] || {}, d = (s.departures || [])[0] || {};
          const ds = (s.departures || []).length > 1 ? (s.departures || []).map((x) => ({ dest: (x.destination && x.destination.name) || "", nr: (x.product && x.product.number) || "" })) : undefined;
          return {
            parts: sk(s), ds, kind: s.kind || "",
            n: (s.stop && s.stop.name) || "", uic: (s.stop && s.stop.uicCode) || "", st: s.status || "",
            pa: a.plannedTime || null, aa: a.actualTime || null,
            pd: d.plannedTime || null, ad: d.actualTime || null,
            ptr: d.plannedTrack || a.plannedTrack || "", atr: d.actualTrack || a.actualTrack || "",
            x: !!(a.cancelled || d.cancelled),
          };
        });
      const all = (j.payload && j.payload.stops) || [];
      const fp = all.map((s) => ((s.departures || [])[0] || {}).product).find(Boolean) || {};
      const last = all[all.length - 1] || {};
      const fl = all.map((s) => ((s.departures || [])[0] || {}).product).find((p) => p && p.lineNumber) || {};
      return out({ stops, cat: fp.categoryCode || "", cl: fp.longCategoryName || "", ln: fl.lineNumber || "", nr: fp.number || nr, op: fp.operatorName || "", dest: (last.stop && last.stop.name) || "" }, 200, 30);
    }

    // Storingen en werkzaamheden (?disruptions=1): actieve meldingen, ingekort
    if (q.has("disruptions")) {
      const r = await xf("https://gateway.apiportal.ns.nl/disruptions/v3?isActive=true", H);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const arr = Array.isArray(j) ? j : (j.payload || []);
      const lab = (x) => (x && (x.label || x.description || x.shortLabel)) || "";
      const list = arr.map((d) => {
        const ts = (d.timespans || [])[0] || {};
        const st = new Set();
        (d.publicationSections || []).forEach((p) => ((p.section && p.section.stations) || []).forEach((s) => st.add(s.stationCode || s.code || "")));
        return {
          id: d.id, type: d.type, title: d.title || "", active: d.isActive !== false,
          start: d.start || ts.start || null, end: d.end || ts.end || null,
          impact: (d.impact && d.impact.value) || 0, phase: lab(d.phase),
          dur: lab(d.expectedDuration), period: ts.period || d.period || "",
          sit: lab(ts.situation), cause: lab(ts.cause),
          extra: lab(ts.additionalTravelTime) || lab(d.summaryAdditionalTravelTime),
          alt: lab(ts.alternativeTransport),
          advice: (ts.advices || []).slice(0, 3),
          desc: d.description || "", url: d.url || "",
          st: [...st].filter(Boolean),
        };
      });
      return out({ disruptions: list }, 200, 60);
    }

    // Grensstations (?border=1), 60 s in de cache. Rotterdam C. en Breda: alleen NS International; Arnhem C.: NS International en VIAS; Venlo: RE13; Hengelo: alle internationale treinen (IC Berlijn, eurobahn, GoVolta);
    // de andere grensstations: alle treinen naar of uit het buitenland.
    if (q.has("border")) {
      const ck = new Request("https://hs-cache.local/border-v6");
      const cache = /** @type {any} */ (caches).default;
      const hit = await cache.match(ck);
      if (hit) return new Response(hit.body, { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "max-age=30" } });
      // stationslijst (naam -> land), een dag gecachet
      const sk = new Request("https://hs-cache.local/stations-land-v1");
      /** @type {any} */ let land = null;
      const sh = await cache.match(sk);
      if (sh) land = await sh.json();
      else {
        const r = await xf(API + "/v2/stations", H);
        if (!r.ok) return bron(out, r);
        const j = await rjson(r);
        land = { names: {}, codes: {} };
        (j.payload || []).forEach((s) => {
          const l = s.land || "";
          const nm = s.namen || {};
          [nm.lang, nm.middel, nm.kort].concat(s.synoniemen || []).filter(Boolean).forEach((x) => { land.names[String(x).toLowerCase()] = l; });
          if (nm.lang) land.codes[String(nm.lang).toLowerCase()] = s.code;
        });
        await cache.put(sk, new Response(JSON.stringify(land), { headers: { "Cache-Control": "max-age=86400" } }));
      }
      const L = (n) => land.names[String(n || "").toLowerCase()] || "";
      const BORDER = ["Rotterdam Centraal", "Breda", "Roosendaal", "Eygelshoven Markt", "Eijsden", "Coevorden", "Bad Nieuweschans", "Hengelo", "Arnhem Centraal", "Venlo"];
      // Alleen NS International: vervoerder "NS Int(ernational)", of ICE / Eurostar (verkocht door NS International). Geen ICD, Arriva, NMBS, VIAS enz.
      const NSI = (p) => /NS\s*Int/i.test(p.operatorName || "") || /^(ICE|EST|EUR|THA)$/i.test(p.categoryCode || "");
      const ONLY_NSI = { "rotterdam centraal": 1, "breda": 1 };
      const GV = (p) => /go\s*volta/i.test(p.operatorName || "") || /^GV$/i.test(p.categoryCode || "");
      const FAST = /^(ICE|EC|ECD|ECC|EST|EUR|NJ|TGV|THA)$/i;
      const BIG = { RTD: 100, AH: 100, HGL: 60 };
      const base = "https://gateway.apiportal.ns.nl/reisinformatie-api/api/v2/";
      const st = await Promise.all(BORDER.map(async (name) => {
        const code = land.codes[name.toLowerCase()] || "";
        /** @type {any} */ const o = { n: name, c: code, dep: [], arr: [] };
        if (!code) return o;
        const [d, a] = await Promise.all(["departures", "arrivals"].map((k) =>
          xf(base + k + "?station=" + code + "&maxJourneys=" + (BIG[code] || 40), H, 4000).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
        const prod = (x) => x.product || {};
        const key = name.toLowerCase();
        const abroad = (n) => !!L(n) && L(n) !== "NL";
        const keep = (x, end) => {
          const p = prod(x);
          if (ONLY_NSI[key]) return NSI(p);
          const via = (x.routeStations || []).map((r) => r.mediumName || "");
          const intl = abroad(end) || via.some(abroad) || FAST.test(p.categoryCode || "");
          // Hengelo: alle treinen over de grens (IC Berlijn heet bij NS gewoon "IC", eurobahn naar Bielefeld), plus NS International en GoVolta
          if (key === "hengelo") return intl || NSI(p) || GV(p) || /eurobahn|^db\b|deutsche bahn/i.test(p.operatorName || "");
          // Venlo: de RE13 naar Mönchengladbach en Hamm (NS noemt de vervoerder DB of eurobahn), ook als NS het eindpunt niet kent
          if (key === "venlo") return intl || /^RE\s*13$/i.test(p.lineNumber || "") || /eurobahn|^db\b|deutsche bahn/i.test(p.operatorName || "");
          if (key === "arnhem centraal") return NSI(p) || (/vias/i.test(p.operatorName || "") && intl);
          return intl;
        };
        ((d && d.payload && d.payload.departures) || []).forEach((x) => {
          if (keep(x, x.direction) && o.dep.length < 3) o.dep.push({ t: x.plannedDateTime, at: x.actualDateTime, to: x.direction, l: L(x.direction), tr: x.actualTrack || x.plannedTrack || "", ch: !!(x.plannedTrack && x.actualTrack && x.plannedTrack !== x.actualTrack), cat: prod(x).categoryCode || "", nr: prod(x).number || "", ln: prod(x).lineNumber || "", cl: prod(x).longCategoryName || "", op: prod(x).operatorName || "", cx: !!x.cancelled });
        });
        ((a && a.payload && a.payload.arrivals) || []).forEach((x) => {
          if (keep(x, x.origin) && o.arr.length < 2) o.arr.push({ t: x.plannedDateTime, at: x.actualDateTime, from: x.origin, l: L(x.origin), tr: x.actualTrack || x.plannedTrack || "", cat: prod(x).categoryCode || "", nr: prod(x).number || "", ln: prod(x).lineNumber || "", cl: prod(x).longCategoryName || "", op: prod(x).operatorName || "", cx: !!x.cancelled });
        });
        return o;
      }));
      const body = JSON.stringify({ t: Date.now(), stations: st });
      await cache.put(ck, new Response(body, { headers: { "Cache-Control": "max-age=60" } }));
      return new Response(body, { headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "max-age=30" } });
    }

    // Reisplanner: stationslijst (?stations=1), compact en een dag te cachen
    if (q.has("stations")) {
      const r = await xf(API + "/v2/stations", H);
      if (!r.ok) return bron(out, r);
      const j = await rjson(r);
      const list = (j.payload || []).map((s) => ({
        c: s.code, n: (s.namen && s.namen.lang) || s.code, l: s.land || "", la: s.lat || 0, lo: s.lng || 0, u: s.UICCode || "",
        s: (s.synoniemen || []).join("|"),
      }));
      return out({ stations: list }, 200, 86400);
    }

    // Reisplanner: reisadvies (?from=ASN&to=UT&dateTime=...&arr=1)
    if (q.has("from") && q.has("to")) {
      const u = new URLSearchParams({ fromStation: q.get("from") || "", toStation: q.get("to") || "" });
      if (q.get("dateTime")) u.set("dateTime", q.get("dateTime") || "");
      if (q.get("arr") === "1") u.set("searchForArrival", "true");
      const r = await xf(API + "/v3/trips?" + u, H);
      if (!r.ok) return bron(out, r, true);
      const j = await rjson(r);
      const pt = (x) => x && {
        n: x.name, pt: x.plannedDateTime, at: x.actualDateTime,
        ptr: x.plannedTrack, atr: x.actualTrack, c: x.stationCode || "",
      };
      const trips = (j.trips || []).map((t) => ({
        pd: t.plannedDurationInMinutes, ad: t.actualDurationInMinutes,
        tf: t.transfers, st: t.status, cr: t.crowdForecast, ok: t.realtime !== false,
        legs: (t.legs || []).map((l) => ({
          o: pt(l.origin), d: pt(l.destination), dir: l.direction, x: !!l.cancelled,
          walk: l.travelType === "WALK",
          p: l.product ? { c: l.product.categoryCode, n: l.product.displayName || l.product.shortCategoryName || "", nr: l.product.number, op: l.product.operatorName || "" } : null,
          m: (l.messages || []).map((m) => m.text || m.message).filter(Boolean)[0] || "",
        })),
      }));
      return out({ trips }, 200, 30);
    }

    // Vertrektijden (standaard Assen, of ?station=CODE voor HS In dienst)
    const UIC = (q.get("uic") || "").replace(/\D/g, "").slice(0, 9);
    const ST = encodeURIComponent((q.get("station") || "ASN").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "ASN");
    // ?n=1..30: aantal vertrekken (reisinformatieborden). ?stock=0: geen materieel; ?stock=t:4 alleen materieel voor spoor 4 (max. 2 treinen)
    const NJ = Math.max(1, Math.min(30, parseInt(q.get("n") || "8", 10) || 8));
    const SK = q.get("stock");
    const r = await xf(
      "https://gateway.apiportal.ns.nl/reisinformatie-api/api/v2/departures?" + (UIC ? "uicCode=" + UIC + "&maxJourneys=14" : "station=" + ST + "&maxJourneys=" + NJ) + nsDT(q), /* ?dateTime=: vertrekken vanaf een gekozen tijd (Planning) */
      H
    );
    if (!r.ok) return bron(out, r);
    const j = await rjson(r);
    const deps = (j.payload && j.payload.departures) || [];

    // Dienst voorbij: lege lijst? Vraag de eerste trein van de ochtend op (vanaf 04:00 Nederlandse tijd).
    if (!deps.length && !UIC) {
      try {
        const now = new Date();
        const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset" });
        const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
        let day = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
        if (+p.hour >= 4) day = new Date(day.getTime() + 864e5);
        const off = (p.timeZoneName.replace("GMT", "") || "+0").replace(/^([+-])(\d)$/, "$10$2").replace(/^([+-]\d\d)$/, "$1:00");
        const dt = day.toISOString().slice(0, 10) + "T04:00:00" + off;
        const r2 = await xf(
          "https://gateway.apiportal.ns.nl/reisinformatie-api/api/v2/departures?station=" + ST + "&maxJourneys=1&dateTime=" + encodeURIComponent(dt),
          H
        );
        if (r2.ok) {
          const j2 = await r2.json();
          const d = j2.payload && j2.payload.departures && j2.payload.departures[0];
          if (d) j.first = d;
        }
      } catch (e) {}
    }

    // Materieel per trein (Virtual Train API). Mislukt dit, dan komen de vertrektijden gewoon door.
    let sdeps = deps.concat(j.first ? [j.first] : []);
    if (SK === "0") sdeps = [];
    else if (SK && SK.startsWith("t:")) {
      const nt = (x) => String(x || "").toUpperCase().replace(/\s+/g, "").replace(/[\/|]/g, "-");
      const tr = nt(SK.slice(2)), P = tr.split("-");
      // DVM-perron (bijv. Schiphol 1-2): treinen van beide sporen
      // zelfde regels als het bord: spoor 1 toont ook 1a en 1b
      const base = (x) => x.replace(/[A-Z]+$/, "");
      sdeps = deps.concat(j.first ? [j.first] : []).filter((d) => {
        if (d.cancelled) return false;
        const t = nt(d.actualTrack || d.plannedTrack);
        return t === tr || (P.length > 1 && t.split("-").some((x) => P.includes(x) || P.includes(base(x)))) || (/^\d+$/.test(tr) && base(t) === tr);
      }).slice(0, 2);
    }
    await Promise.all(sdeps.map(async (d) => {
      const nr = d.product && d.product.number;
      if (!nr || UIC) return;
      try {
        let v = await xf(
          `https://gateway.apiportal.ns.nl/virtual-train-api/api/v1/trein/${nr}/${ST}`, H
        );
        let t = v.ok ? await v.json() : null;
        // geen samenstelling voor dit station (bijv. trein nog niet onderweg): probeer de trein zonder station
        if (!t || !(t.materieeldelen || []).length) {
          v = await xf(`https://gateway.apiportal.ns.nl/virtual-train-api/api/v1/trein/${nr}`, H);
          if (v.ok) { const t2 = await v.json(); if ((t2.materieeldelen || []).length) t = t2; }
        }
        if (!t || !(t.materieeldelen || []).length) return;
        d.stock = {
          type: t.type || "",
          parts: (t.materieeldelen || []).map((m) => m.type).filter(Boolean),
          nrs: (t.materieeldelen || []).map((m) => m.materieelnummer).filter(Boolean),
          lengte: t.lengte || 0,
          meters: t.lengteInMeters || 0,
          ingekort: !!t.ingekort,
        };
      } catch (e) {}
    }));

    if (q.has("vol")) await volNamen(deps.concat(j.first ? [j.first] : []), H); /* borden: volledige stationsnamen */
    return new Response(JSON.stringify(j), {
      headers: { ...cors, "Cache-Control": "max-age=20" },
    });
}

/* ---------- volledige stationsnamen op de borden (?station=…&vol=1) ----------
   NS geeft tussenstations met de middellange naam ("Amersfoort C.", "Sloterdijk", "Alexander"); via de UIC-code uit de stationslijst
   wordt dat de lange naam. De paar afkortingen die NS ook in de lange naam heeft, schrijft volNm() uit. */
function volNm(n) { return String(n || "").replace(/^Den Haag HS$/, "Den Haag Hollands Spoor").replace(/\bLaan v NOI\b/, "Laan van NOI").replace(/ a\/d Zaan\b/, " aan de Zaan").replace(/ a\/d /, " aan den ").replace(/ C\.(?![A-Za-z])/g, " Centraal").replace(/ CS$/, " Centraal").replace(/ Flugh\.(?![A-Za-z])/, " Flughafen").replace("(M) Hbf", "(Main) Hbf"); }
async function volLijst(H) {
  const k = new Request("https://hs-cache.local/stations-vol-v1"), c = /** @type {any} */ (globalThis.caches || {}).default, hit = c && (await c.match(k)); if (hit) return hit.json();
  const r = await xf("https://gateway.apiportal.ns.nl/reisinformatie-api/api/v2/stations", H); if (!r.ok) return null;
  const V = { u: {}, m: {} }, L = ((await r.json()).payload || []).filter((s) => s.namen && s.namen.lang);
  L.forEach((s) => { if (s.UICCode) V.u[s.UICCode] = s.namen.lang; const k2 = String(s.namen.middel || "").toLowerCase(); if (k2 && s.land === "NL") V.m[k2] = V.m[k2] === undefined ? s.namen.lang : ""; /* dubbele korte naam: niet gokken */ });
  if (c && L.length) await c.put(k, new Response(JSON.stringify(V), { headers: { "Cache-Control": "max-age=86400" } })); return V;
}
async function volNamen(deps, H) {
  let V = null; try { V = await volLijst(H); } catch (e) { /* dan alleen de afkortingen uitschrijven */ }
  const u = (V && V.u) || {}, m = (V && V.m) || {}, een = (n) => volNm(m[String(n).toLowerCase()] || n);
  deps.forEach((d) => {
    if (d.direction) d.direction = volNm(d.direction);
    (d.routeStations || []).forEach((s) => { s.mediumName = volNm(u[s.uicCode] || s.mediumName); });
    (d.messages || []).forEach((x) => { if (x.message) x.message = volNm(String(x.message).replace(/^(Stopt (?:niet|ook|alleen) in )(.+)$/i, (a, b, c) => b + c.split(/(, | en )/).map((y, i) => (i % 2 ? y : een(y))).join(""))); });
  });
}

/* ---------- Diensten: code-token en passkeys (WebAuthn) ---------- */
/* ---------- sessies van HS-Personeel ----------
   Een sessie is een willekeurig bewijs (32 bytes); HsKern bewaart alleen de SHA-256 ervan, met vervaltijd, apparaat en manier van inloggen.
   dur: "d" = deze dienst (12 uur), "m" = 30 dagen, "k" = intern (2 minuten). */
const SES_MS = { d: 12 * 36e5, m: 30 * 864e5, k: 2 * 6e4, w: 90 * 864e5 }; /* w = gekoppeld horloge: 90 dagen na het laatste gebruik */
async function sesHash(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hs-ses:" + t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
async function sesEq(a, b) { const [x, y] = await Promise.all([sesHash(a), sesHash(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; }
function sesUA(req) { const u = req.headers.get("User-Agent") || "";
  const br = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Firefox\//.test(u) ? "Firefox" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "Browser";
  const os = /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Windows/.test(u) ? "Windows" : /Mac OS X/.test(u) ? "macOS" : /CrOS/.test(u) ? "ChromeOS" : /Linux/.test(u) ? "Linux" : "";
  return br + (os ? " op " + os : ""); }
/* ---------- Rechten per functie ----------
   Beheerder (hoofdcode, of een account met beheerrechten): alles. Personeel: alleen wat zijn functie uit het register nodig heeft.
   dienst = HS In dienst en jouw dienst · scan = kaartjes controleren · uvbw = UvB schrijven (en eigen UvB's zien) · uvbz = alle UvB's bekijken (alleen lezen) · mld = meldingen in je eigen trein/station
   stview = storingen bekijken · stset = storingen zetten · plview/plbij = planning bekijken/bijsturen · dmi · borden · lijn = lijnkaart live */
const FN_CAN = { mc: ["dienst", "dmi", "stview"], co: ["dienst", "scan", "uvbw", "uvbz", "mld", "stview"], st: ["dienst", "scan", "borden", "mld", "stview"], vl: ["dienst", "stview", "stset", "plview", "plbij", "lijn", "uvbz", "dsbz"], bv: ["dienst", "stview", "uvbz", "dsb", "dsbz"], kt: [], ov: [] }; // bv = Beveiliging (DSB-HS)
async function perms(env, me) {
  if (!me) return null;
  if (me.role !== "pers") return { adm: true, fn: "adm", can: ["*"], pid: me.pid || "" };
  const p = ((await kern(env, { op: "get", k: "hspers" })).v || {})[me.pid] || {}, fn = FN_CAN[p.fn] ? p.fn : "ov";
  if (me.via === "horloge") return { adm: false, fn, can: ["dienst"], pid: me.pid || "", w: true }; /* gekoppeld horloge: alleen de eigen dienst */
  return { adm: false, fn, can: FN_CAN[fn].slice(), pid: me.pid || "" };
}
const can = (pm, k) => !!pm && (pm.adm || pm.can.includes(k));
/* meldingen die personeel mag zien: in de treinen van zijn dienst van vandaag (of zijn huidige trein), of op de stations van zijn dienst */
async function mldScope(env, pm, b) {
  const R = (await kern(env, { op: "get", k: "hsrooster" })).v || {}, v = R[rsDay(0) + "|" + pm.pid], low = (x) => String(x || "").trim().toLowerCase();
  const tr = new Set((Array.isArray(b.tr) ? b.tr : []).slice(0, 3).map((x) => String(x).replace(/\D/g, "")).filter(Boolean)), st = new Set((Array.isArray(b.st) ? b.st : []).slice(0, 3).map(low).filter(Boolean));
  for (const i of ((v && v.items) || []).concat(v && v.beg ? [{ an: v.beg.an, anf: v.beg.anf }] : [], v && v.end ? [{ an: v.end.an, anf: v.end.anf }] : [])) { if (i.k === "rit" && i.nr) tr.add(String(i.nr).replace(/\D/g, "")); [i.an, i.anf, i.bn, i.bnf].forEach((x) => x && st.add(low(x))); }
  return (m) => { const w = (m && m.waar) || {}; return pm.fn === "co" ? w.t === "tr" && tr.has(String(w.tr || "").replace(/\D/g, "")) : pm.fn === "st" ? st.has(low(w.st)) : false; };
}
async function staffSes(env, token) { if (!token || typeof token !== "string" || token.length < 20 || token.length > 100) return null; const r = await kern(env, { op: "sesChk", token }); return r && r.ok ? r.s : null; }
/* eigen logins: pincode als PBKDF2-hash (100.000 rondes, eigen zout per persoon) */
async function pinHash(pin, salt) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("hs-pin:" + pin), "PBKDF2", false, ["deriveBits"]);
  return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: ub64u(salt), iterations: 100000, hash: "SHA-256" }, k, 256)); }
async function pinRec(pin) { const s = b64u(crypto.getRandomValues(new Uint8Array(16))); return { h: await pinHash(pin, s), s, t: Date.now() }; }
async function pinOk(pin, r) { if (!r || !r.h || !r.s || !/^\d{6}$/.test(pin)) return false; const h = await pinHash(pin, r.s); let d = h.length ^ r.h.length; for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ (r.h.charCodeAt(i) || 0); return d === 0; }
function authPub(r) { r = r || {}; return { st: r.off ? "uit" : r.h ? "actief" : r.inv > Date.now() ? "uitgenodigd" : "geen", adm: !!r.adm, inv: r.inv > Date.now() ? r.inv : 0, last: r.last || 0, vg: r.vg || 0 }; }
async function persNames(env) { const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, o = {}; for (const k in P) o[k] = P[k].nm; return o; }
async function persNm(env, pid) { return pid ? (await persNames(env))[pid] || "" : ""; }
async function audit(env, e) { try { await kern(env, { op: "push", k: "audit", max: 400, item: Object.assign({ t: Date.now() }, e) }); } catch (x) { /* logboek is bijzaak */ } }
/* makkelijk te raden: 111111, 123456, 987654, 121212, 123123, 112233 */
function pinZwak(p) { p = String(p); return /^(\d)\1{5}$/.test(p) || "01234567890".includes(p) || "09876543210".includes(p) || /^(\d\d)\1\1$/.test(p) || /^(\d{3})\1$/.test(p) || (/^(\d)\1(\d)\2(\d)\3$/.test(p) && Math.abs(p[0] - p[2]) === 1 && p[2] - p[0] === p[4] - p[2]); }
/* werk dat na het antwoord mag (meldingen) */
function achter(ctx, p) { const q = Promise.resolve(p).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(q); return q; }
/* Bekende apparaten in HsKern "hsdev" = { <pid of "*" voor de beheerder>: [{ h, t, l, ua }] }. Na een goede login krijgt het apparaat een eigen willekeurig kenmerk
   (localStorage hs_dev, via hs.js mee bij elke login); hier staat alleen de hash. Het kenmerk geeft geen toegang, het maakt alleen het apparaat herkenbaar. */
async function devKnown(env, key, dev) { if (!/^[A-Za-z0-9_-]{32,64}$/.test(String(dev || ""))) return ""; const h = (await sesHash(String(dev))).slice(0, 24), L = ((await kern(env, { op: "get", k: "hsdev" })).v || {})[key] || []; return L.some((x) => x.h === h) ? h : ""; }
async function devKeep(env, key, dev, ua) {
  const now = Date.now(), ok = /^[A-Za-z0-9_-]{32,64}$/.test(String(dev || "")), tok = ok ? String(dev) : b64u(crypto.getRandomValues(new Uint8Array(32))), h = (await sesHash(tok)).slice(0, 24);
  const L = ((await kern(env, { op: "get", k: "hsdev" })).v || {})[key] || [], x = L.find((y) => y.h === h);
  if (x && now - x.l < 36e5) return { dev: tok, nieuw: false };
  await kern(env, { op: "mset", k: "hsdev", key, val: [{ h, t: x ? x.t : now, l: now, ua }].concat(L.filter((y) => y.h !== h)).slice(0, 12) });
  return { dev: tok, nieuw: !x && L.length > 0 }; // het allereerste apparaat is geen nieuws
}
/* inlog op een nieuw apparaat: HS-melding naar de collega zelf; bij beheerrechten ook een Discord-bericht */
async function loginNieuw(env, pid, nm, role, ua) {
  const S = pid ? ((await kern(env, { op: "get", k: "rspush" })).v || {})[pid] || [] : [];
  if (S.length && env.HS_KV) { const key = await vapidKeys(env.HS_KV), T = { nl: ["HS · Ingelogd op een nieuw apparaat", ua + ". Was jij dit niet? Tik en log dat apparaat uit."], fr: ["CFH · Connexion sur un nouvel appareil", ua.replace(" op ", " sur ") + ". Ce n’était pas toi ? Touche ici et déconnecte cet appareil."], de: ["HE · Anmeldung auf einem neuen Gerät", ua.replace(" op ", " auf ") + ". Warst du das nicht? Tippe hier und melde das Gerät ab."] };
    await Promise.all(S.map((s) => pushOne(key, s, JSON.stringify({ title: (T[s.lang] || T.nl)[0], body: (T[s.lang] || T.nl)[1], tag: "hs-login", url: "hs_diensten.html#sessies" })).catch(() => 0))); }
  if (role === "adm") await dcDM(env, { embeds: [{ author: { name: "HS Systeem · Beveiliging" }, title: "Nieuw apparaat bij beheer", color: 0xff4136, description: (pid ? nm + " (" + pid + ")" : "Beheer, met een passkey") + " logde in op " + ua + ".\nKlopt dit niet? Stop de sessie in HS-Diensten → Instellingen.", timestamp: new Date().toISOString() }] });
}
/* Personeelsnummer + pincode. Tellers, allemaal vóór de controle:
   - per adres 20 foute pogingen per 15 min, over alle nummers samen (één pincode bij veel nummers proberen)
   - per account vanaf onbekende apparaten 30 per uur; een bekend apparaat merkt daar niets van
   - per account én apparaat (of adres) 5 per 15 min: wie jouw nummer kent, kan jou dus niet buitensluiten */
async function pinLogin(env, ctx, req, J, dur, out) {
  const pid = String(J.pid || "").trim().toUpperCase(), pin = String(J.pin || ""), Q = 15 * 6e4;
  if (!/^[A-Z0-9-]{1,12}$/.test(pid)) return out({ ok: false, error: "pid" }, 400);
  const ip = await rlIp(req), dh = await devKnown(env, pid, J.dev), kI = "pinip:" + ip, kA = "pinacc:" + pid, kD = "pinfail:" + pid + ":" + (dh ? "d" + dh : ip);
  const wacht = (f, soort) => out({ ok: false, error: "wait", soort, wait: Math.ceil(f.wait / 1000) }, 429);
  const fI = await rlTake(env, kI, { max: 20, ttl: Q, w: Q }); if (!fI.go) return wacht(fI, "adres");
  const f = await rlTake(env, kD, { max: 5, ttl: Q, w: Q }); if (!f.go) return wacht(f, "apparaat");
  if (!dh) { const fA = await rlTake(env, kA, { max: 30, ttl: 36e5, w: 36e5 }); if (!fA.go) return wacht(fA, "account");
    if (fA.n === 30) achter(ctx, dcDM(env, { embeds: [{ author: { name: "HS Systeem · Beveiliging" }, title: "Veel foute pincodes bij " + pid, color: 0xff4136, description: "30 pogingen in een uur vanaf onbekende apparaten. Die moeten nu een uur wachten; apparaten waarop de collega eerder inlogde en passkeys werken gewoon.", timestamp: new Date().toISOString() }] })); }
  const A = (await kern(env, { op: "get", k: "hsauth" })).v || {}, r = A[pid], P = (await kern(env, { op: "get", k: "hspers" })).v || {};
  const goed = r && r.h ? await pinOk(pin, r) : (await pinHash(pin, "AAAAAAAAAAAAAAAAAAAAAA"), false); // onbekend nummer kost evenveel tijd
  if (goed && !r.off && P[pid]) {
    await kern(env, { op: "rlDel", k: kD }); await kern(env, { op: "rlBack", k: kI, ttl: Q }); if (!dh) await kern(env, { op: "rlBack", k: kA });
    const role = r.adm ? "adm" : "pers", ua = sesUA(req), s = await kern(env, { op: "sesNew", via: "pin", dur, ua, pid, role }), D = await devKeep(env, pid, J.dev, ua);
    await kern(env, { op: "mset", k: "hsauth", key: pid, val: Object.assign({}, r, { last: Date.now(), vg: 0 }) });
    await audit(env, { pid, a: "auth.login", via: "pin" }); if (D.nieuw) achter(ctx, loginNieuw(env, pid, P[pid].nm, role, ua));
    return out({ ok: true, token: s.token, exp: s.exp, id: s.id, dur, role, pid, nm: P[pid].nm, dev: D.dev, nieuw: D.nieuw });
  }
  await new Promise((x) => setTimeout(x, 1000));
  if (f.n >= 5) return out({ ok: false, error: "wait", soort: "apparaat", wait: 900 }, 429);
  return out({ ok: false, left: 5 - f.n }, 401);
}
/* logboek: na elke geslaagde POST van een ingelogde collega één regel (route + op), behalve inloggen en alleen lezen */
const AUDIT_SKIP = ["unlock", "check", "pk", "hssess", "hsauth", "dkshare", "dkdel", "hsdevp", "push"];
async function auditWrap(req, env, ctx) {
  let tok = "", op = "", id = "";
  const q = new URL(req.url).searchParams, k = [...q.keys()][0] || "";
  if (!AUDIT_SKIP.includes(k)) { try { const j = JSON.parse(await req.clone().text()); if (j && typeof j === "object") { tok = typeof j.token === "string" ? j.token : ""; op = String(j.op || j.act || j.action || "").slice(0, 20); id = String(j.nr || j.id || j.pid || "").slice(0, 30); } } catch (e) { /* geen JSON */ } }
  const res = await handle(req, env, ctx);
  if (tok && res.status === 200 && (op ? !/^(lijst|list|mine|team|get|find|comps|recent|names|zoek|search|status|log)$/.test(op) : ["ovupd", "tkrev", "hsnet", "hsstatus", "hsdclang"].includes(k))) {
    ctx.waitUntil((async () => { try { const j = await res.clone().json(); if (!j || j.ok === false) return; const me = await staffSes(env, tok); if (me) await audit(env, { pid: me.pid || "", a: k + (op ? "." + op : ""), id }); } catch (e) { /* niets */ } })());
  }
  return res;
}
async function dienstTok(code) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hs-diensten:" + code));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const b64u = (buf) => {
  const a = new Uint8Array(buf); let t = "";
  for (let i = 0; i < a.length; i++) t += String.fromCharCode(a[i]);
  return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const ub64u = (s) => {
  s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
};
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
async function hmac(code, txt) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("hs-pk:" + code), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(txt)));
}
// ECDSA-handtekening van de authenticator (DER) naar r||s voor WebCrypto
function derToRaw(d) {
  let i = 2; if (d[1] & 0x80) i = 2 + (d[1] & 0x7f);
  const rl = d[i + 1], r = d.slice(i + 2, i + 2 + rl); i = i + 2 + rl;
  const sl = d[i + 1], s = d.slice(i + 2, i + 2 + sl);
  const fix = (x) => { while (x.length > 32 && x[0] === 0) x = x.slice(1); const o = new Uint8Array(32); o.set(x, 32 - x.length); return o; };
  const o = new Uint8Array(64); o.set(fix(r), 0); o.set(fix(s), 32); return o;
}
async function passkey(act, req, env, code, origin, out, ctx) {
  const KV = env.HS_KV, rpId = new URL(origin).hostname;
  const nope = (e, s = 400) => out({ ok: false, error: e }, s);

  // 1. Uitdaging: tijdstempel + toeval, ondertekend (geen opslag nodig), 3 minuten geldig
  if (act === "opts") {
    const p = Date.now() + "." + b64u(crypto.getRandomValues(new Uint8Array(16)));
    return out({ ok: true, challenge: p + "." + await hmac(code, p), rpId });
  }
  if (req.method !== "POST") return nope("method", 405);
  let b; try { b = JSON.parse(await req.text()); } catch (e) { return nope("json"); }

  // Lijst en verwijderen: alleen met geldige code-token
  if (act === "list" || act === "del") {
    const me = await staffSes(env, b.token); if (!me) return nope("token", 401);
    const mine = (m) => me.role !== "pers" || ((m || {}).pid && m.pid === me.pid);
    const l0 = await KV.list({ prefix: "pk:" });
    if (act === "del") { const k = l0.keys.find((x) => x.name === "pk:" + b.id); if (k && mine(k.metadata)) await KV.delete(k.name); }
    const l = act === "del" ? await KV.list({ prefix: "pk:" }) : l0;
    return out({ ok: true, keys: l.keys.filter((k) => mine(k.metadata)).map((k) => ({ id: k.name.slice(3), ...(k.metadata || {}) })) });
  }
  if (act !== "reg" && act !== "auth") return nope("act");

  // Gemeenschappelijke controles: clientData (type, origin, uitdaging) en authenticatorData (rpId, aanwezig + geverifieerd)
  const cdRaw = ub64u(b.clientDataJSON), ad = ub64u(b.authenticatorData);
  let cd; try { cd = JSON.parse(new TextDecoder().decode(cdRaw)); } catch (e) { return nope("cd"); }
  if (cd.type !== (act === "reg" ? "webauthn.create" : "webauthn.get")) return nope("type");
  if (cd.origin !== origin) return nope("origin");
  const ch = new TextDecoder().decode(ub64u(cd.challenge)).split(".");
  if (ch.length !== 3 || await hmac(code, ch[0] + "." + ch[1]) !== ch[2]) return nope("challenge");
  if (Date.now() - Number(ch[0]) > 180000) return nope("expired");
  if (await KV.get("ch:" + ch[2])) return nope("reused");
  const rpHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rpId)));
  if (ad.length < 37 || !eq(ad.slice(0, 32), rpHash)) return nope("rpid");
  if ((ad[32] & 0x05) !== 0x05) return nope("uv");
  await KV.put("ch:" + ch[2], "1", { expirationTtl: 300 });

  if (act === "reg") {
    const me = await staffSes(env, b.token); if (!me) return nope("token", 401);
    if (![-7, -257].includes(b.alg) || !b.publicKey || !b.id) return nope("key");
    const name = String(b.name || "Passkey").slice(0, 40), t = Date.now(), pid = me.pid || "";
    await KV.put("pk:" + b.id, JSON.stringify({ pk: b.publicKey, alg: b.alg, pid }), { metadata: { name, t, pid } });
    return out({ ok: true });
  }

  // Inloggen: handtekening over authenticatorData + SHA-256(clientDataJSON) met de bewaarde publieke sleutel
  const rec = await KV.get("pk:" + b.id, "json");
  if (!rec) { await new Promise((r) => setTimeout(r, 800)); return nope("unknown", 401); }
  const data = new Uint8Array(ad.length + 32);
  data.set(ad, 0); data.set(new Uint8Array(await crypto.subtle.digest("SHA-256", cdRaw)), ad.length);
  let ok = false;
  try {
    const spki = ub64u(rec.pk), sig = ub64u(b.signature);
    if (rec.alg === -7) {
      const k = await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, derToRaw(sig), data);
    } else {
      const k = await crypto.subtle.importKey("spki", spki, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, sig, data);
    }
  } catch (e) { ok = false; }
  if (!ok) return nope("signature", 401);
  // passkey van een persoon: alleen als zijn login aanstaat; passkeys zonder persoon horen bij de beheerder
  let role = "adm", nm = "";
  if (rec.pid) { const A = (await kern(env, { op: "get", k: "hsauth" })).v || {}, r = A[rec.pid], P = (await kern(env, { op: "get", k: "hspers" })).v || {};
    if (!r || r.off || !P[rec.pid]) return nope("off", 401); role = r.adm ? "adm" : "pers"; nm = P[rec.pid].nm;
    await kern(env, { op: "mset", k: "hsauth", key: rec.pid, val: Object.assign({}, r, { last: Date.now() }) }); }
  const dur = b.dur === "m" ? "m" : "d", sn = await kern(env, { op: "sesNew", via: "passkey", dur, ua: sesUA(req), pid: rec.pid || "", role });
  const D = await devKeep(env, rec.pid || "*", b.dev, sesUA(req)); if (D.nieuw) achter(ctx, loginNieuw(env, rec.pid || "", nm, role, sesUA(req)));
  await audit(env, { pid: rec.pid || "", a: "auth.login", via: "passkey" });
  return out({ ok: true, dev: D.dev, nieuw: D.nieuw, token: sn.token, exp: sn.exp, id: sn.id, dur, role, pid: rec.pid || "", nm });
}

/* ---------- HS Ticketing: sleutelpaar (ECDSA P-256), privé-sleutel blijft in KV ---------- */
/* kaartje-object uit Mijn HS-link (base64url JSON {v,k,t:{id,…},b}); alleen Aztec, geen QR */
async function tkObj(s) {
  try { s = String(s || ""); if (!/^[A-Za-z0-9_-]{20,8000}$/.test(s)) return null; const o = JSON.parse(new TextDecoder().decode(ub64u(s)));
    if (!o || !o.t || !/^[A-Za-z0-9-]{4,40}$/.test(String(o.t.id || "")) || !o.b || o.q) return null; return o; } catch (e) { return null; }
}
async function ticketKeys(KV) {
  let k = await KV.get("tk:keys", "json");
  if (k) return k;
  const kp = /** @type {CryptoKeyPair} */ (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]));
  const priv = /** @type {JsonWebKey} */ (await crypto.subtle.exportKey("jwk", kp.privateKey));
  const pub = /** @type {JsonWebKey} */ (await crypto.subtle.exportKey("jwk", kp.publicKey));
  k = { kid: b64u(crypto.getRandomValues(new Uint8Array(4))), priv, pub: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y } };
  await KV.put("tk:keys", JSON.stringify(k));
  return k;
}

/* Sleutelnummer (keyId 1..99999) voor UIC-kaartjes, afgeleid van de sleutel-id */
function keyNum(kid) { const b = ub64u(kid); return ((b[0] << 16 | b[1] << 8 | b[2]) % 99999) + 1; }

/* ---------- UIC 918.9-codering (gedeeld met hs_aztec.html) ---------- */
/* UIC 918.9 (DOSIPAS "U2" + FCB3) – compacte UPER-codering (ASN.1 unaligned PER), alleen wat HS nodig heeft.
   Schema volgt de officiële UIC-barcodebibliotheek (uicBarcodeHeader v2, uicRailTicketData v3). */
var HSUIC=(function(){
 function W(){this.b=[]}
 W.prototype.bits=function(v,n){for(var i=n-1;i>=0;i--)this.b.push(Math.floor(v/Math.pow(2,i))%2)};
 W.prototype.len=function(n){if(n<128)this.bits(n,8);else if(n<16384){this.bits(2,2);this.bits(n,14)}else throw new Error("te lang")};
 W.prototype.bytes=function(){var o=new Uint8Array(Math.ceil(this.b.length/8));for(var i=0;i<this.b.length;i++)if(this.b[i])o[i>>3]|=128>>(i&7);return o};
 function R(u8){this.u=u8;this.p=0}
 R.prototype.bit=function(){if(this.p>=this.u.length*8)throw new Error("einde");var v=(this.u[this.p>>3]>>(7-(this.p&7)))&1;this.p++;return v};
 R.prototype.bits=function(n){var v=0;for(var i=0;i<n;i++)v=v*2+this.bit();return v};
 R.prototype.len=function(){if(this.bit()===0)return this.bits(7);if(this.bit()===0)return this.bits(14);throw new Error("fragmentatie niet ondersteund")};
 function nb(r){return r<=1?0:Math.ceil(Math.log2(r))}
 var te=new TextEncoder(),td=new TextDecoder("utf-8",{fatal:true,ignoreBOM:false});

 /* typen */
 function seq(ext,f){return{t:"seq",ext:ext,f:f}}
 function int(lo,hi){return{t:"int",lo:lo,hi:hi}}
 var BOOL={t:"bool"},IA5={t:"ia5"},UTF8={t:"utf8"},OCT={t:"oct"},OID={t:"oid"},UINT={t:"int"},X={t:"x"};
 function ia5n(a,b){return{t:"ia5",min:a,max:b}}
 function seqof(o){return{t:"seqof",of:o}}
 function en(names,ext){return{t:"enum",names:names,ext:ext}}
 function choice(ext,alts){return{t:"choice",ext:ext,alts:alts}}
 var O={opt:1};

 function enc(w,ty,v){switch(ty.t){
  case "seq":
   if(ty.ext)w.bits(0,1);
   ty.f.forEach(function(f){var o=f[2];if(o&&(o.opt||"def"in o)){var has=v[f[0]]!==undefined&&!("def"in o&&v[f[0]]===o.def);w.bits(has?1:0,1)}});
   ty.f.forEach(function(f){var o=f[2],x=v[f[0]];if(o&&(x===undefined||("def"in o&&x===o.def)))return;if(x===undefined)throw new Error("ontbreekt: "+f[0]);enc(w,f[1],x)});return;
  case "int":
   if(ty.lo!==undefined){if(v<ty.lo||v>ty.hi)throw new Error("buiten bereik");w.bits(v-ty.lo,nb(ty.hi-ty.lo+1));return}
   var by=[],n=v;do{by.unshift(n&255);n=Math.floor(n/256)}while(n>0&&n!==-1);if(v>=0&&by[0]&128)by.unshift(0);w.len(by.length);by.forEach(function(b){w.bits(b,8)});return;
  case "bool":w.bits(v?1:0,1);return;
  case "ia5":
   if(!/^[\x00-\x7f]*$/.test(v))throw new Error("geen IA5");
   if(ty.min!==undefined){if(ty.min!==ty.max)w.bits(v.length-ty.min,nb(ty.max-ty.min+1))}else w.len(v.length);
   for(var i=0;i<v.length;i++)w.bits(v.charCodeAt(i),7);return;
  case "utf8":var u=te.encode(v);w.len(u.length);u.forEach(function(b){w.bits(b,8)});return;
  case "oct":w.len(v.length);v.forEach(function(b){w.bits(b,8)});return;
  case "oid":var p=v.split(".").map(Number),c=[40*p[0]+p[1]];p.slice(2).forEach(function(x){var t=[x&127];x=Math.floor(x/128);while(x>0){t.unshift(128|(x&127));x=Math.floor(x/128)}c=c.concat(t)});
   w.len(c.length);c.forEach(function(b){w.bits(b,8)});return;
  case "enum":var k=ty.names.indexOf(v);if(k<0)throw new Error("enum");if(ty.ext)w.bits(0,1);w.bits(k,nb(ty.names.length));return;
  case "seqof":w.len(v.length);v.forEach(function(x){enc(w,ty.of,x)});return;
  case "choice":var nm=Object.keys(v)[0],ix=ty.alts.findIndex(function(a){return a[0]===nm});if(ix<0)throw new Error("choice");if(ty.ext)w.bits(0,1);w.bits(ix,nb(ty.alts.length));enc(w,ty.alts[ix][1],v[nm]);return;
  default:throw new Error("niet ondersteund")}}
 function dec(r,ty){switch(ty.t){
  case "seq":
   if(ty.ext&&r.bit())throw new Error("uitbreiding niet ondersteund");
   var pres={};ty.f.forEach(function(f){var o=f[2];if(o&&(o.opt||"def"in o))pres[f[0]]=r.bit()});
   var v={};ty.f.forEach(function(f){var o=f[2];if(o&&(o.opt||"def"in o)&&!pres[f[0]]){if("def"in o)v[f[0]]=o.def;return}v[f[0]]=dec(r,f[1])});return v;
  case "int":
   if(ty.lo!==undefined)return ty.lo+r.bits(nb(ty.hi-ty.lo+1));
   var n=r.len(),x=0;for(var i=0;i<n;i++){var b=r.bits(8);x=i===0&&b&128?b-256:x*256+b}return x;
  case "bool":return r.bit()===1;
  case "ia5":var l=ty.min!==undefined?ty.min+(ty.min!==ty.max?r.bits(nb(ty.max-ty.min+1)):0):r.len(),s="";for(i=0;i<l;i++)s+=String.fromCharCode(r.bits(7));return s;
  case "utf8":n=r.len();var u=new Uint8Array(n);for(i=0;i<n;i++)u[i]=r.bits(8);return td.decode(u);
  case "oct":n=r.len();u=new Uint8Array(n);for(i=0;i<n;i++)u[i]=r.bits(8);return u;
  case "oid":n=r.len();var c=[];for(i=0;i<n;i++)c.push(r.bits(8));var out=[Math.floor(c[0]/40),c[0]%40],acc=0;for(i=1;i<n;i++){acc=acc*128+(c[i]&127);if(!(c[i]&128)){out.push(acc);acc=0}}return out.join(".");
  case "enum":if(ty.ext&&r.bit())throw new Error("uitbreiding niet ondersteund");return ty.names[r.bits(nb(ty.names.length))];
  case "seqof":n=r.len();var a=[];for(i=0;i<n;i++)a.push(dec(r,ty.of));return a;
  case "choice":if(ty.ext&&r.bit())throw new Error("uitbreiding niet ondersteund");var ix=r.bits(nb(ty.alts.length)),o={};o[ty.alts[ix][0]]=dec(r,ty.alts[ix][1]);return o;
  default:throw new Error("onbekend onderdeel in het kaartje")}}

 /* FCB3 (uicRailTicketData v3) – alleen de gebruikte delen zijn uitgewerkt, de rest is X (mag niet voorkomen) */
 var CLASS=en(["notApplicable","first","second","tourist","comfort","premium","business","all","premiumFirst","standardFirst","premiumSecond","standardSecond"],true);
 var CODETABLE=en(["stationUIC","stationUICReservation","stationERA","localCarrierStationCodeTable","proprietaryIssuerStationCodeTable"],false);
 var PAXTYPE=en(["adult","senior","child","youth","dog","bicycle","freeAddonPassenger","freeAddonChild"],true);
 var ISSUING=seq(true,[["securityProviderNum",int(1,32000),O],["securityProviderIA5",IA5,O],["issuerNum",int(1,32000),O],["issuerIA5",IA5,O],
  ["issuingYear",int(2016,2269)],["issuingDay",int(1,366)],["issuingTime",int(0,1439)],["issuerName",UTF8,O],["specimen",BOOL],["securePaperTicket",BOOL],["activated",BOOL],
  ["currency",ia5n(3,3),{def:"EUR"}],["currencyFract",int(1,3),{def:2}],["issuerPNR",IA5,O],["extension",X,O],["issuedOnTrainNum",UINT,O],["issuedOnTrainIA5",IA5,O],["issuedOnLine",UINT,O],["pointOfSale",X,O]]);
 var TRAVELER=seq(true,[["firstName",UTF8,O],["secondName",UTF8,O],["lastName",UTF8,O],["idCard",IA5,O],["passportId",IA5,O],["title",ia5n(1,3),O],["gender",X,O],["customerIdIA5",IA5,O],["customerIdNum",UINT,O],
  ["yearOfBirth",int(1901,2155),O],["monthOfBirth",int(1,12),O],["dayOfBirth",int(1,31),O],["ticketHolder",BOOL],["passengerType",PAXTYPE,O],["passengerWithReducedMobility",BOOL,O],
  ["countryOfResidence",int(1,999),O],["countryOfPassport",int(1,999),O],["countryOfIdCard",int(1,999),O],["status",X,O]]);
 var TRAVELERDATA=seq(true,[["traveler",seqof(TRAVELER),O],["preferedLanguage",ia5n(2,2),O],["groupName",UTF8,O]]);
 /* leeftijdscategorie (alleen de categorie gaat in het kaartje, niet de geboortedatum) */
 var CATS={kind:"child",jong:"youth",volw:"adult","65":"senior"},CATR={child:"kind",youth:"jong",adult:"volw",senior:"65"};
 var CARDREF=seq(true,[["cardIssuerNum",int(1,32000),O],["cardIssuerIA5",IA5,O],["cardIdNum",UINT,O],["cardIdIA5",IA5,O],["cardName",UTF8,O],["cardType",UINT,O],
  ["leadingCardIdNum",UINT,O],["leadingCardIdIA5",IA5,O],["trailingCardIdNum",UINT,O],["trailingCardIdIA5",IA5,O]]);
 var TARIFF=seq(true,[["numberOfPassengers",int(1,200),{def:1}],["passengerType",PAXTYPE,O],["ageBelow",int(1,64),O],["ageAbove",int(1,128),O],["travelerid",seqof(int(1,254)),O],
  ["restrictedToCountryOfResidence",BOOL],["restrictedToRouteSection",X,O],["seriesDataDetails",X,O],["tariffIdNum",UINT,O],["tariffIdIA5",IA5,O],["tariffDesc",UTF8,O],["reductionCard",seqof(CARDREF),O]]);
 var OPEN=seq(true,[["referenceNum",UINT,O],["referenceIA5",IA5,O],["productOwnerNum",int(1,32000),O],["productOwnerIA5",IA5,O],["productIdNum",int(0,65535),O],["productIdIA5",IA5,O],
  ["externalIssuerId",UINT,O],["issuerAutorizationId",UINT,O],["returnIncluded",BOOL],["stationCodeTable",CODETABLE,{def:"stationUIC"}],
  ["fromStationNum",int(1,9999999),O],["fromStationIA5",IA5,O],["toStationNum",int(1,9999999),O],["toStationIA5",IA5,O],["fromStationNameUTF8",UTF8,O],["toStationNameUTF8",UTF8,O],
  ["validRegionDesc",UTF8,O],["validRegion",X,O],["returnDescription",X,O],["validFromDay",int(-367,700),{def:0}],["validFromTime",int(0,1439),O],["validFromUTCOffset",int(-60,60),O],
  ["validUntilDay",int(-1,500),{def:0}],["validUntilTime",int(0,1439),O],["validUntilUTCOffset",int(-60,60),O],["activatedDay",seqof(int(0,500)),O],["classCode",CLASS,{def:"second"}],
  ["serviceLevel",ia5n(1,2),O],["carrierNum",seqof(int(1,32000)),O],["carrierIA5",seqof(IA5),O],["includedServiceBrands",X,O],["excludedServiceBrands",X,O],["tariffs",seqof(TARIFF),O],["price",UINT,O],
  ["vatDetails",X,O],["infoText",UTF8,O],["includedAddOns",X,O],["luggage",X,O],["includedTransportTypes",X,O],["excludedTransportTypes",X,O],["extension",X,O]]);
 var TICKET=choice(true,[["reservation",X],["carCarriageReservation",X],["openTicket",OPEN],["pass",X],["voucher",X],["customerCard",X],["counterMark",X],["parkingGround",X],["fipTicket",X],["stationPassage",X],["extension",X],["delayConfirmation",X]]);
 var DOC=seq(true,[["token",X,O],["ticket",TICKET]]);
 var FCB=seq(true,[["issuingDetail",ISSUING],["travelerDetail",TRAVELERDATA,O],["transportDocument",seqof(DOC),O],["controlDetail",X,O],["extension",X,O]]);
 /* DOSIPAS-header v2 ("U2") */
 var DATA=seq(false,[["format",IA5],["data",OCT]]);
 var L1=seq(false,[["securityProviderNum",int(1,32000),O],["securityProviderIA5",IA5,O],["keyId",int(0,99999),O],["data",seqof(DATA)],["level1KeyAlg",OID,O],["level2KeyAlg",OID,O],
  ["level1SigningAlg",OID,O],["level2SigningAlg",OID,O],["level2publicKey",OCT,O],["endOfValidityYear",int(2016,2269),O],["endOfValidityDay",int(1,366),O],["endOfValidityTime",int(0,1439),O],["validityDuration",int(1,3600),O]]);
 var L2=seq(false,[["level1Data",L1],["level1Signature",OCT,O],["level2Data",DATA,O]]);
 var FRAME=seq(false,[["format",IA5],["level2SignedData",L2],["level2Signature",OCT,O]]);
 function E(ty,v){var w=new W();enc(w,ty,v);return w.bytes()}
 function D(ty,u8){return dec(new R(u8),ty)}

 /* ECDSA-handtekening: DER <-> r||s (WebCrypto gebruikt r||s, de UIC-bibliotheek DER) */
 function derToRaw(d){var i=2;if(d[1]&128)i=2+(d[1]&127);var rl=d[i+1],r=d.slice(i+2,i+2+rl);i=i+2+rl;var sl=d[i+1],s=d.slice(i+2,i+2+sl);
  function fx(x){while(x.length>32&&x[0]===0)x=x.slice(1);var o=new Uint8Array(32);o.set(x,32-x.length);return o}var o=new Uint8Array(64);o.set(fx(r),0);o.set(fx(s),32);return o}
 function rawToDer(raw){function it(x){var i=0;while(i<31&&x[i]===0)i++;x=x.slice(i);if(x[0]&128){var y=new Uint8Array(x.length+1);y.set(x,1);x=y}return[2,x.length].concat(Array.from(x))}
  var r=it(raw.slice(0,32)),s=it(raw.slice(32,64)),b=r.concat(s);return new Uint8Array([48,b.length].concat(b))}

 /* datum-hulpjes (UTC) */
 function doy(dt){return Math.floor((Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth(),dt.getUTCDate())-Date.UTC(dt.getUTCFullYear(),0,1))/864e5)+1}
 function ymdToUTC(s){var p=s.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]))}
 function iso(dt){return dt.toISOString().slice(0,10)}

 var KEYALG="1.2.840.10045.3.1.7",SIGALG="1.2.840.10045.4.3.2";
 /* Kaartje -> te ondertekenen level1Data. t = {id,n,f,t,d,tr,c,lg,ab} */
 function buildLevel1(t,keyId,now){now=now||new Date();
  var name=String(t.n).trim().split(/\s+/),trv={ticketHolder:true,lastName:name.length>1?name.slice(1).join(" "):name[0]};if(name.length>1)trv.firstName=name[0];
  var trav=ymdToUTC(t.d),iss=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())),fromDay=Math.round((trav.getTime()-iss.getTime())/864e5);
  var open={referenceIA5:t.id,productOwnerIA5:"HS",returnIncluded:false,fromStationNameUTF8:t.f,toStationNameUTF8:t.t,validFromDay:fromDay,validUntilDay:0,validUntilTime:1439,classCode:t.c==1?"first":"second"};
  if(t.tr)open.infoText=t.tr;
  var pt=CATS[t.cat]||"adult";trv.passengerType=pt;
  /* abonnement van HS/CFH als kortingskaart (100% of 40%) */
  var tf={numberOfPassengers:1,passengerType:pt,restrictedToCountryOfResidence:false,tariffDesc:{child:"Kind (4-11)",youth:"Jongere (12-25)",adult:"Volwassene (26-64)",senior:"65+"}[pt]};
  if(t.ab==="100"||t.ab==="40")tf.reductionCard=[{cardIssuerIA5:"HS",cardName:"HS/CFH "+t.ab+"%"}];
  open.tariffs=[tf];
  var fcb={issuingDetail:{securityProviderIA5:"HS",issuerIA5:"HS",issuingYear:now.getUTCFullYear(),issuingDay:doy(now),issuingTime:now.getUTCHours()*60+now.getUTCMinutes(),
    issuerName:"Hoggynesische Spoorwegen",specimen:false,securePaperTicket:false,activated:true,issuerPNR:t.id},
   travelerDetail:{traveler:[trv],preferedLanguage:t.lg==="fr"?"fr":"nl"},transportDocument:[{ticket:{openTicket:open}}]};
  return{securityProviderIA5:"HS",keyId:keyId,data:[{format:"FCB3",data:E(FCB,fcb)}],level1KeyAlg:KEYALG,level1SigningAlg:SIGALG,
   endOfValidityYear:trav.getUTCFullYear(),endOfValidityDay:doy(trav),endOfValidityTime:1439}}
 function level1Bytes(l1){return E(L1,l1)}
 function frame(l1,derSig){return E(FRAME,{format:"U2",level2SignedData:{level1Data:l1,level1Signature:derSig}})}
 /* Barcode-bytes -> {l1, sig, ticket} (geen controle van de handtekening) */
 function read(bytes){var f=D(FRAME,bytes);if(f.format!=="U2")throw new Error("geen U2");var l1=f.level2SignedData.level1Data,sig=f.level2SignedData.level1Signature;
  var d=l1.data.filter(function(x){return x.format==="FCB3"})[0];if(!d)throw new Error("geen FCB3");var fc=D(FCB,d.data),is=fc.issuingDetail,doc=(fc.transportDocument||[])[0],op=doc&&doc.ticket.openTicket;
  if(!op)throw new Error("geen open ticket");var tr=((fc.travelerDetail||{}).traveler||[])[0]||{};
  var issD=new Date(Date.UTC(is.issuingYear,0,is.issuingDay)),dd=new Date(issD.getTime()+op.validFromDay*864e5);
  return{l1:l1,sig:sig,provider:l1.securityProviderIA5,keyId:l1.keyId,sigAlg:l1.level1SigningAlg,
   t:{id:op.referenceIA5||is.issuerPNR||"",n:[tr.firstName,tr.lastName].filter(Boolean).join(" "),f:op.fromStationNameUTF8||"",t:op.toStationNameUTF8||"",d:iso(dd),tr:op.infoText||"",c:op.classCode==="first"?1:2,issuer:is.issuerName||is.issuerIA5||"",ab:abOf(op),cat:CATR[tr.passengerType||((op.tariffs||[])[0]||{}).passengerType]||""}}}
 function abOf(op){var r="";(op.tariffs||[]).forEach(function(tf){(tf.reductionCard||[]).forEach(function(c){var m=/(100|40)\s*%/.exec(c.cardName||"");if(m&&c.cardIssuerIA5==="HS")r=m[1]})});return r}
 /* ---------- Internationaal kaartje: UIC 918.3 v2 met U_HEAD + U_TLAY (RCT2), zoals NS en NMBS International ---------- */
 var RICS9183="9999";
 var TX={
  nl:{title:"VERVOERBEWIJS",sub:"BILLET",pax:"01 VOLWASSENE",paxc:{kind:"01 KIND",jong:"01 JONGERE",volw:"01 VOLWASSENE","65":"01 SENIOR"},prodc:{kind:"STANDAARD KIND (4-11J)",jong:"STANDAARD JONGERE (12-25J)",volw:"STANDAARD VOLWASSENE (26-64J)","65":"STANDAARD SENIOR (65+)"},valid:"Geldig:",train:"TREIN",c1:"GELDIG IN ALLE TREINEN VAN HS OP DIT TRAJECT",c2:"ALLEEN GELDIG OP DE AANGEGEVEN DATUM",prod:"STANDAARD",nt:"NIET OVERDRAAGBAAR",disc:"KORTING HS",free:"VRIJ REIZEN",price:"Prijs"},
  fr:{title:"BILLET",sub:"VERVOERBEWIJS",pax:"01 ADULTE",paxc:{kind:"01 ENFANT",jong:"01 JEUNE",volw:"01 ADULTE","65":"01 SENIOR"},prodc:{kind:"STANDARD ENFANT (4-11 ANS)",jong:"STANDARD JEUNE (12-25 ANS)",volw:"STANDARD ADULTE (26-64 ANS)","65":"STANDARD SENIOR (65+)"},valid:"Valable:",train:"TRAIN",c1:"VALABLE DANS TOUS LES TRAINS CFH SUR CE TRAJET",c2:"VALABLE UNIQUEMENT A LA DATE INDIQUEE",prod:"STANDARD",nt:"NON CESSIBLE",disc:"RÉDUCTION CFH",free:"VOYAGE LIBRE",price:"Prix"},
  de:{title:"FAHRKARTE",sub:"BILLET",pax:"01 ERWACHSENER",paxc:{kind:"01 KIND",jong:"01 JUGENDLICHER",volw:"01 ERWACHSENER","65":"01 SENIOR"},prodc:{kind:"STANDARD KIND (4-11J)",jong:"STANDARD JUGENDLICHER (12-25J)",volw:"STANDARD ERWACHSENER (26-64J)","65":"STANDARD SENIOR (65+)"},valid:"Gültig:",train:"ZUG",c1:"GÜLTIG IN ALLEN ZÜGEN DER HE AUF DIESER STRECKE",c2:"NUR AM ANGEGEBENEN DATUM GÜLTIG",prod:"STANDARD",nt:"NICHT ÜBERTRAGBAR",disc:"ERMÄSSIGUNG HE",free:"FREIE FAHRT",price:"Preis"},
  en:{title:"TICKET",sub:"BILLET",pax:"01 ADULT",paxc:{kind:"01 CHILD",jong:"01 YOUTH",volw:"01 ADULT","65":"01 SENIOR"},prodc:{kind:"STANDARD CHILD (4-11Y)",jong:"STANDARD YOUTH (12-25Y)",volw:"STANDARD ADULT (26-64Y)","65":"STANDARD SENIOR (65+)"},valid:"Valid:",train:"TRAIN",c1:"VALID ON ALL HS TRAINS ON THIS ROUTE",c2:"ONLY VALID ON THE DATE SHOWN",prod:"STANDARD",nt:"NOT TRANSFERABLE",disc:"DISCOUNT HS",free:"FREE TRAVEL",price:"Price"}};
 function up(x){return String(x||"").toUpperCase()}
 function cut(x,n){x=String(x||"");return x.length>n?x.slice(0,n):x}
 /* velden van de gedrukte layout: [regel, kolom, breedte, tekst] */
 function rct2(t,lang){var L=TX[lang]||TX.nl,d=t.d.split("-"),dd=d[2]+"."+d[1]+"."+d[0],nm=String(t.n||"").trim().split(/\s+/),name=up(nm.length>1?nm.slice(1).join(" ")+", "+nm[0]:nm[0]);if(name.length>20&&nm.length>1)name=up(nm.slice(1).join(" ")+", "+nm[0].charAt(0)+".");
  var F=[[0,19,33,L.title],[0,52,20,cut(name,20)],[1,19,33,L.sub],[1,52,20,L.paxc[t.cat]||L.pax],[2,2,20,"CIV HS"],[3,2,40,L.valid+dd+" - "+dd],
   [6,14,18,cut(up(t.f),18)],[6,35,17,cut(up(t.t),17)],[6,68,2,t.c==1?"1":"2"],[7,14,5,"*****"],[7,35,5,"*****"]];
  if(t.tr)F.push([8,2,50,cut(L.train+" "+up(t.tr),50)]);
  F.push([9,2,60,L.c1],[10,2,60,L.c2],[11,2,40,L.prodc[t.cat]||L.prodc.volw],[12,2,28,L.nt]);
  if(t.ab==="100"||t.ab==="40")F.push([13,2,20,t.ab+"% "+L.disc]);
  if(t.ab==="100")F.push([13,23,28,L.free]);
  if(t.pr){var pr=String(t.pr);F.push([13,52,20,L.price+" EUR "+("****"+pr).slice(-Math.max(8,pr.length))])}
  return F}
 function utf8(x){return new TextEncoder().encode(x)}
 function asc(x){var o=new Uint8Array(x.length);for(var i=0;i<x.length;i++)o[i]=x.charCodeAt(i)&255;return o}
 function cat(a){var n=0;a.forEach(function(x){n+=x.length});var o=new Uint8Array(n),p=0;a.forEach(function(x){o.set(x,p);p+=x.length});return o}
 function pad(n,w){return String(n).padStart(w,"0")}
 function rec(tag,ver,content){return cat([asc(tag+ver+pad(content.length+12,4)),content])}
 /* records (nog niet gecomprimeerd) */
 function records9183(t,lang,now){now=now||new Date();var p2=function(x){return pad(x,2)};
  var created=p2(now.getUTCDate())+p2(now.getUTCMonth()+1)+now.getUTCFullYear()+p2(now.getUTCHours())+p2(now.getUTCMinutes());
  var lg=(lang||"nl").toUpperCase(),lg2=lg==="NL"?"FR":"NL";
  var head=asc(RICS9183+(String(t.id)+"                    ").slice(0,20)+created+"0"+lg+lg2);
  var F=rct2(t,lang),parts=[asc("RCT2"+pad(F.length,4))];
  F.forEach(function(f){var b=utf8(f[3]);parts.push(asc(pad(f[0],2)+pad(f[1],2)+"01"+pad(f[2],2)+"0"+pad(b.length,4)),b)});
  return cat([rec("U_HEAD","01",head),rec("U_TLAY","01",cat(parts))])}
 /* #UT 02 + RICS + sleutel + handtekening (64 bytes r||s) + lengte + gecomprimeerde data (de handtekening geldt voor die data) */
 function frame9183(keyId,raw64,compressed){return cat([asc("#UT02"+RICS9183+pad(keyId,5)),raw64,asc(pad(compressed.length,4)),compressed])}
 return{TX:TX,buildLevel1:buildLevel1,records9183:records9183,frame9183:frame9183,rct2:rct2,RICS9183:RICS9183,level1Bytes:level1Bytes,frame:frame,read:read,derToRaw:derToRaw,rawToDer:rawToDer,KEYALG:KEYALG,SIGALG:SIGALG};
})();

/* UIC-sleutelregister (railpublickey.uic.org), een dag bewaard in de Cloudflare-cache */
async function uicRegistry() {
  const cache = typeof caches !== "undefined" ? /** @type {any} */ (caches).default : null;
  const ck = new Request("https://hs-cache.invalid/uic-keys");
  if (cache) { const hit = await cache.match(ck); if (hit) return hit.text(); }
  const r = await xf("https://railpublickey.uic.org/download.php", { headers: { "User-Agent": "HS-Startpagina/1.0 (https://mister-yoshi.github.io)" } });
  if (!r.ok) throw new Error("registry " + r.status);
  const xml = await r.text();
  if (!/<key>/.test(xml)) throw new Error("geen sleutels");
  if (cache) await cache.put(ck, new Response(xml, { headers: { "Cache-Control": "max-age=86400" } }));
  return xml;
}

// ---------- Web Push (VAPID + aes128gcm, RFC 8291/8292), alleen WebCrypto ----------
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
function pushHostOk(ep) { try { const u = new URL(ep); return u.protocol === "https:" && PUSH_HOSTS.some((r) => r.test(u.hostname)); } catch (e) { return false; } }
async function vapidKeys(KV) {
  let k = JSON.parse((await KV.get("vapid-v1")) || "null");
  if (!k) {
    const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const pub = b64u(await crypto.subtle.exportKey("raw", p.publicKey));
    k = { pub, jwk: await crypto.subtle.exportKey("jwk", p.privateKey) };
    await KV.put("vapid-v1", JSON.stringify(k));
  }
  return k;
}
const PUSH_ST = {
  operationeel: ["Operationeel", "Opérationnel", "Geen actuele storingen op het netwerk", "Aucune perturbation sur le réseau", "In Betrieb", "Keine aktuellen Störungen im Netz"],
  storing: ["Storing", "Perturbation", "Vertragingen op het netwerk", "Retards sur le réseau", "Störung", "Verspätungen im HE-Netz"],
  werkzaamheden: ["Werkzaamheden", "Travaux", "Aangepaste dienstregeling", "Horaires adaptés", "Bauarbeiten", "Geänderter Fahrplan"],
  staking: ["Staking", "Grève", "Minder of geen treinen", "Trafic réduit ou interrompu", "Streik", "Weniger oder keine Züge"],
  nacht: ["Nachtonderbreking", "Interruption de nuit", "Vannacht rijden er geen treinen", "Pas de trains cette nuit", "Nachtunterbrechung", "In dieser Nacht fahren keine Züge"],
  stationssluiting: ["Stationssluiting", "Fermeture de gare", "Station tijdelijk gesloten", "Gare temporairement fermée", "Bahnhofsschließung", "Bahnhof vorübergehend geschlossen"],
  informatie: ["Informatie", "Information", "Reisinformatie voor HS-reizigers", "Information voyageurs CFH", "Information", "Reiseinformation für HE-Reisende"],
};
function pushText(st, lang) {
  const d = PUSH_ST[st.type] || PUSH_ST.operationeel;
  const nl = { title: "HS · " + d[0], body: st.nl || d[2] }, fr = { title: "CFH · " + d[1], body: st.fr || st.nl || d[3] };
  if (lang === "fr") return fr;
  if (lang === "de") return { title: "HE · " + d[4], body: st.de || d[5] };
  if (lang === "both") return { title: nl.title + " / " + d[1], body: nl.body + (fr.body && fr.body !== nl.body ? "\n" + fr.body : "") };
  return nl;
}
async function pushAll(KV, st, env) {
  env = env || { HS_KV: KV };
  const subs = (await kern(env, { op: "get", k: "push-subs" })).v || [];
  if (!subs.length) return { n: 0 };
  const v = await vapidKeys(KV), gone = [];
  let ok = 0;
  await Promise.all(subs.slice(0, 500).map(async (s) => {
    try {
      const r = await pushOne(v, s, JSON.stringify({ ...pushText(st, s.lang), tag: "hs-status" + (st.id ? "-" + st.id : "") }));
      if (r === 404 || r === 410) gone.push(s.endpoint); else if (r >= 200 && r < 300) ok++;
    } catch (e) { /* volgende */ }
  }));
  if (gone.length) await kern(env, { op: "del", k: "push-subs", by: "endpoint", ids: gone }); /* alleen de verdwenen eruit: nieuwe aanmeldingen tijdens het versturen blijven staan */
  return { n: subs.length, ok, gone: gone.length };
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function pushEncrypt(p256dh, auth, payload) {
  const te = new TextEncoder(), ua = ub64u(p256dh), au = ub64u(auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(au, ecdh, cat(te.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te.encode(payload), new Uint8Array([2]))));
  const hdr = new Uint8Array(21); hdr.set(salt, 0); new DataView(hdr.buffer).setUint32(16, 4096); hdr[20] = 65;
  return cat(hdr, asPub, ct);
}
async function vapidJwt(v, aud) {
  const te = new TextEncoder();
  const h = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://mister-yoshi.github.io" })));
  const key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(h + "." + c));
  return h + "." + c + "." + b64u(sig);
}
async function pushOne(v, s, payload) {
  const body = await pushEncrypt(s.p256dh, s.auth, payload);
  const r = await xf(s.endpoint, {
    method: "POST", body,
    headers: { Authorization: "vapid t=" + (await vapidJwt(v, new URL(s.endpoint).origin)) + ", k=" + v.pub, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
  });
  return r.status;
}

/* HS-storing afbouwen: na het einde rijden de treinen niet meteen weer normaal. Geannuleerde treinen blijven geannuleerd,
   de vertraging neemt af en rond "norm" is alles weer normaal. Duur: storing 30 min, werkzaamheden 20, staking 60,
   bij vertraging minstens 2× de vertraging. */
/* bedrijfsgegevens: standaard + wat de beheerder heeft opgeslagen */
const ORG_DEF = { nm: "HS N.V.", nmf: "CFH S.A.", nmd: "HE AG", str: "Republieksplein 10", pc: "", pl: "Adlersteen", mail: "privacy@hs.hg", web: "hs.hg/privacy", wd: "2019-05-14", tel: "+999 12 345 67 89", site: "hs.hg", sitef: "cfh.hg",
  toe: "Ministerie van Transport der HSR", toef: "Ministère des Transports de la RSH", toed: "Ministerium für Verkehr der HSR", toee: "Ministry of Transport of the HSR" };
function orgPub(v) { const o = Object.assign({}, ORG_DEF); if (v && typeof v === "object") for (const k of Object.keys(ORG_DEF)) if (typeof v[k] === "string" && (v[k] || k === "pc" || k === "mail" || k === "web")) o[k] = v[k]; if (v && v.t) o.t = v.t; return o; }
/* ================= Meldingen (Storingsbeheer): meer tegelijk, ook vooruit gepland =================
   HsKern "stml" = { id: melding } is de waarheid; KV "hs-meld" is de kopie die iedereen leest (één lijst), KV "hs-status" de belangrijkste melding (voor oude pagina's).
   Een melding = { id, type, nl, fr, de, dis, ln, hsl, at, ats, mode, dl, vr, r, pb, nopb, from, until, t, rec/end/norm, psh }. t = versie.
   ?hsstatus geeft de belangrijkste live melding, met alle andere (live en gepland) in meer: [...]. De rekenmotor (hs-net.js) rekent met allemaal. */
const ML_TY = ["operationeel", "storing", "werkzaamheden", "staking", "nacht", "informatie", "stationssluiting"], ML_MAX = 12; // informatie = alleen een bericht, treinen rijden gewoon; stationssluiting = station dicht, treinen rijden door, pendelbus; nacht = nachtonderbreking
const ML_RANG = { storing: 0, staking: 1, stationssluiting: 2, werkzaamheden: 3, nacht: 5, informatie: 6 };
const mlAf = (st) => !["nacht", "informatie", "stationssluiting", "operationeel"].includes(st.type); // bouwt af na het einde
function mlClean(b) {
  if (!ML_TY.includes(b.type)) return { error: "type" };
  const now = Date.now(), ver = now + 90 * 864e5, clean = (v) => String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 600), id = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
  const st = { type: b.type, nl: clean(b.nl), fr: clean(b.fr), t: now }; if (clean(b.de)) st.de = clean(b.de); // Duits (Hoch-Hoggynesisch), optioneel
  if (b.au) st.au = 1; // tekst is automatisch gemaakt: schrijft weer mee bij een wijziging
  if (b.type === "operationeel") return { st };
  const u = +b.until, f = +b.from; if (u && u > now && u < ver) st.until = Math.round(u);
  if (b.type === "nacht") { if (f && f > now - 864e5 && f < (st.until || now + 2 * 864e5)) st.from = Math.round(f); }
  else if (f && f > now && f < ver) { if (st.until && f >= st.until) return { error: "einde" }; if (!st.until && b.type !== "stationssluiting") return { error: "einde" }; st.from = Math.round(f); } // vooruit plannen: elke soort, altijd met een eindtijd
  if (b.type === "informatie") return { st };
  // HS-net: getroffen trajecten (station-ids), lijnen en einde
  if (Array.isArray(b.dis)) st.dis = b.dis.filter((d) => d && id(d.a) && id(d.b) && d.a !== d.b).slice(0, 12).map((d) => ({ a: d.a, b: d.b }));
  if (Array.isArray(b.ln)) st.ln = b.ln.filter(id).slice(0, 40);
  if (Array.isArray(b.hsl)) st.hsl = b.hsl.filter((h) => typeof h === "string" && /^[A-Za-z0-9 _-]{1,10}$/.test(h)).slice(0, 12); // afgesloten HSL/LGV-lijnen
  if (typeof b.r === "string" && /^[a-z]{1,10}$/.test(b.r)) st.r = b.r; // gekozen reden
  if (id(b.at)) st.at = b.at; // op één station
  if (Array.isArray(b.ats)) { const A = [...new Set(b.ats.filter(id))].slice(0, 12); if (A.length) { st.ats = A; st.at = A[0]; } } // of op meerdere (at = de eerste, voor oudere pagina's)
  if (b.type === "stationssluiting") { // altijd op station(s): treinen rijden door zonder te stoppen; pendelbus naar een open station
    if (b.pb && typeof b.pb === "object") { const P = {}; Object.keys(b.pb).slice(0, 12).forEach((k) => { if (id(k) && id(b.pb[k]) && k !== b.pb[k]) P[k] = b.pb[k]; }); if (Object.keys(P).length) st.pb = P; }
    if (b.nopb) st.nopb = 1;
    if (!st.at) return { error: "station" }; st.mode = "ds"; delete st.dis; delete st.hsl; delete st.ln;
  } else if ((b.mode === "ds" || b.mode === "ux") && st.at) st.mode = b.mode; // treinen rijden door zonder te stoppen / geen treinen
  else if (b.mode === "vt" && b.type !== "staking") { st.mode = "vt"; st.dl = Math.max(1, Math.min(180, Math.round(+b.dl || 10))); if (b.vr) st.vr = 1; } // vertraging i.p.v. uitval
  return { st };
}
/* stand van de meldingen op dit moment: wat voorbij is eruit, wat net klaar is bouwt af */
function mlNu(L, now) {
  const act = [], plan = [], weg = [];
  for (let st of L) {
    if (st.until && now > st.until && !st.rec) { if (!mlAf(st)) { weg.push(st); continue; } st = hsRecover(st, st.until); }
    if (st.rec && now > st.norm) { weg.push(st); continue; }
    (st.from && st.from > now ? plan : act).push(st);
  }
  const rang = (x) => (x.rec ? 4 : ML_RANG[x.type] ?? 4); act.sort((a, b) => rang(a) - rang(b) || (b.t || 0) - (a.t || 0)); plan.sort((a, b) => a.from - b.from);
  return { act, plan, weg };
}
const mlOud = (st) => (st && st.type && st.type !== "operationeel" ? [Object.assign({ id: "m0" }, st)] : []); // stand van vóór de lijst
async function mlKV(env) { const a = JSON.parse((await env.HS_KV.get("hs-meld")) || "null"); return a && Array.isArray(a.l) ? a.l : mlOud(JSON.parse((await env.HS_KV.get("hs-status")) || "null")); }
async function mlStatus(env, nacht) {
  const now = Date.now(), N = mlNu(await mlKV(env), now), act = N.act.slice();
  const ns = nacht ? await nbStatus(env).catch(() => null) : null; // onderbreking uit HS Net: een echte storing gaat voor; een onderbreking met reden gaat ook voor een met de hand gezette nacht
  if (ns) { const i = act.findIndex((x) => x.type === "nacht"); if (i < 0) { const k = act.findIndex((x) => x.type === "informatie"); act.splice(k < 0 ? act.length : k, 0, ns); } else if (ns.ond) act[i] = ns; }
  const pub = (x) => { const o = Object.assign({}, x); delete o.psh; delete o.beg; return o; };
  const status = act.length ? pub(act[0]) : { type: "operationeel", nl: "", fr: "", t: N.weg.reduce((m, x) => Math.max(m, x.norm || x.until || 0), 0) }, meer = act.slice(1).concat(N.plan).map(pub);
  if (meer.length) status.meer = meer;
  const e = N.act[0]; return { status, bv: e ? +e.t || 0 : 0 };
}
async function mlLees(env) {
  const v = (await kern(env, { op: "get", k: "stml" })).v || {}; if (v._) return Object.keys(v).filter((k) => k !== "_").map((k) => v[k]);
  /* eerste keer: de melding die nu live staat overnemen, met dezelfde telling in het jaaroverzicht */
  const L = mlOud(JSON.parse((await env.HS_KV.get("hs-status")) || "null")), J = (await kern(env, { op: "get", k: "hsjaar" })).v || {}, open = Object.keys(J).filter((k) => J[k] && J[k].o && k[0] === "s").pop();
  const val = { _: 1 }; L.forEach((x) => { if (open) x.id = open.slice(1); val[x.id] = x; }); await kern(env, { op: "mmerge", k: "stml", val }); return L;
}
/* opslaan: val = { id: melding of null }; daarna de kopieën in KV en de tellingen */
async function mlZet(env, val) {
  await kern(env, { op: "mmerge", k: "stml", val: Object.assign({ _: 1 }, val) }); const L = await mlLees(env), N = mlNu(L, Date.now());
  await env.HS_KV.put("hs-meld", JSON.stringify({ l: L })); await env.HS_KV.put("hs-status", JSON.stringify(N.act[0] || { type: "operationeel", nl: "", fr: "", t: Date.now() })); await jaarLive(env, L); return L;
}
const mlLog = (env, x, st) => kern(env, { op: "push", k: "stlog", max: 200, item: Object.assign({ t: Date.now() }, x, st && st.nl ? { s: String(st.nl).slice(0, 90) } : {}) }).catch(() => {});
const mlOudBij = (env, st) => (st.type === "nacht" || st.rec ? null : kern(env, { op: "push", k: "stoud", uniq: "id", max: 30, item: Object.assign({}, st, { oud: Date.now() }) }).catch(() => {})); // "Opnieuw gebruiken"
async function mlMeld(env, st, push) { const sent = push ? await pushAll(env.HS_KV, st, env).catch(() => null) : null; await dcHsStatus(env, st, { type: st.type === "operationeel" ? "storing" : "" }).catch(() => {}); return sent; }
async function mlApi(env, b, me) {
  const now = Date.now(), L = await mlLees(env), N = mlNu(L, now), wie = me.pid || "", nm = me.pid ? await persNm(env, me.pid) : "", push = b.push !== 0 && b.push !== false && !b.stil;
  const klaar = async (st, sent) => { const M = await mlStatus(env, true); return { ok: true, status: M.status, bv: M.bv, id: st && st.id, item: st || null, sent }; };
  const vind = () => N.act.concat(N.plan).find((x) => x.id === b.id), fout = (e, x) => ({ ok: false, error: e, status: x || null, bv: x ? +x.t || 0 : 0 });
  if (b.op === "lijst") {
    const log = (await kern(env, { op: "get", k: "stlog" })).v || [], oud = (await kern(env, { op: "get", k: "stoud" })).v || [];
    return { ok: true, nu: now, act: N.act, plan: N.plan, log: log.slice(0, 80), oud: oud.slice(0, 20), nb: await nbStatus(env).catch(() => null) };
  }
  if (b.op === "los" || b.op === "start") {
    const x = vind(); if (!x) return fout("weg"); if (b.bv != null && !b.force && +b.bv !== (+x.t || 0)) return fout("anders", x);
    if (b.op === "start") { if (!(x.from > now)) return fout("loopt", x); const y = Object.assign({}, x, { t: now, beg: 1 }); delete y.from; await mlZet(env, { [x.id]: y }); await mlLog(env, { id: x.id, w: "start", pid: wie, nm }, x); return klaar(y, await mlMeld(env, y, push)); }
    const gepland = x.from > now; await mlLog(env, { id: x.id, w: gepland ? "weg" : "los", now: b.now ? 1 : 0, pid: wie, nm, ty: x.type }, x); await mlOudBij(env, x);
    if (!gepland && !b.now && mlAf(x) && !x.rec) { const y = hsRecover(x, now); await mlZet(env, { [x.id]: y }); return klaar(y, await mlMeld(env, y, push)); }
    await mlZet(env, { [x.id]: null }); return klaar(null, gepland ? null : await mlMeld(env, { type: "operationeel", nl: "", fr: "", id: x.id }, push && !["nacht", "informatie"].includes(x.type)));
  }
  const c = mlClean(b); if (c.error) return fout(c.error); const st = c.st;
  /* oude aanroep zonder op (pagina van vóór de lijst): gaat over de belangrijkste melding */
  const kop = N.act[0] || null, zet = b.op === "zet";
  if (!zet && b.bv != null && !b.force && +b.bv !== (kop ? +kop.t || 0 : 0)) return fout("anders", kop);
  if (st.type === "operationeel") {
    if (!N.act.length) return klaar(null, null); const val = {}; let af = null;
    for (const x of N.act) { await mlLog(env, { id: x.id, w: "los", now: b.now ? 1 : 0, pid: wie, nm, ty: x.type }, x); await mlOudBij(env, x); if (!b.now && mlAf(x)) { val[x.id] = x.rec ? x : hsRecover(x, now); if (!x.rec) af = af || val[x.id]; } else val[x.id] = null; }
    await mlZet(env, val); return klaar(null, await mlMeld(env, af || Object.assign(st, { id: kop.id }), push && !!(af || !kop.rec)));
  }
  let x = null; if (zet ? b.id : kop && kop.type !== "nacht" && kop.type !== "informatie" || kop && kop.type === st.type) { x = zet ? vind() : kop; if (!x) return fout("weg"); if (zet && b.bv != null && !b.force && +b.bv !== (+x.t || 0)) return fout("anders", x); }
  if (!x && N.act.length + N.plan.length >= ML_MAX) return fout("vol");
  st.id = x ? x.id : "m" + now.toString(36) + Math.floor(Math.random() * 46656).toString(36); const gepland = st.from > now;
  if (x && !gepland && !(x.from > now) && x.type === st.type && !x.rec && st.type !== "nacht") st.from = x.from || x.t; // al begonnen: het begin blijft staan
  if (gepland) st.psh = push ? 1 : 0; else st.beg = 1;
  await mlZet(env, { [st.id]: st });
  const w = []; if (x) { if ((x.until || 0) !== (st.until || 0)) w.push("einde"); if ((x.from > now ? x.from : 0) !== (gepland ? st.from : 0)) w.push("begin"); if (x.type !== st.type) w.push("soort"); if (x.r !== st.r) w.push("reden"); if (JSON.stringify([x.dis, x.ats, x.at, x.hsl, x.ln]) !== JSON.stringify([st.dis, st.ats, st.at, st.hsl, st.ln])) w.push("plek"); if (x.mode !== st.mode || x.dl !== st.dl) w.push("gevolg"); if (!w.length || (x.nl !== st.nl && !w.length)) w.push("tekst"); }
  await mlLog(env, { id: st.id, w: x ? "wijzig" : gepland ? "plan" : "nieuw", pid: wie, nm, ty: st.type, v: w, z: st.until || 0, z0: x ? x.until || 0 : 0, stil: push ? 0 : 1 }, st);
  /* gepland: reizigers krijgen de melding als hij begint (mlTick). Zonder verschil geen nieuwe push */
  const anders = !x || x.type !== st.type || x.nl !== st.nl || x.fr !== st.fr || (x.de || "") !== (st.de || "") || JSON.stringify(x.dis || []) !== JSON.stringify(st.dis || []);
  return klaar(st, anders ? await mlMeld(env, st, push && !gepland) : null);
}
/* elke minuut: geplande meldingen die beginnen (push, logboek) en meldingen die voorbij zijn (opruimen, bewaren voor Opnieuw gebruiken) */
async function mlTick(env) {
  if (!env.HS_KV) return; const a = JSON.parse((await env.HS_KV.get("hs-meld")) || "null"); if (!a || !a.l || !a.l.length) return; const now = Date.now();
  if (!a.l.some((x) => (x.from && x.from <= now && !x.beg) || (x.until && now > x.until && !x.rec) || (x.rec && now > x.norm))) return;
  const L = await mlLees(env), N = mlNu(L, now), val = {}, P = [];
  for (const x of N.weg) { val[x.id] = null; await mlLog(env, { id: x.id, w: "voorbij", ty: x.type }, x); if (!x.rec) await mlOudBij(env, x); }
  for (const x of N.act) { const o = L.find((y) => y.id === x.id); if (x.rec && !o.rec) { val[x.id] = x; await mlLog(env, { id: x.id, w: "herstel", ty: x.type }, x); await mlOudBij(env, o); } else if (x.from && !x.beg && x.type !== "nacht") { const y = Object.assign({}, x, { beg: 1 }); val[x.id] = y; P.push(y); await mlLog(env, { id: x.id, w: "begon", ty: x.type }, x); } }
  if (Object.keys(val).length) await mlZet(env, val); for (const y of P) await mlMeld(env, y, !!y.psh);
}
function hsRecover(st, end) {
  if (st && st.type === "stationssluiting") return { type: "operationeel", nl: "", fr: "" }; // station weer open: geen afbouw, treinen stoppen meteen weer
  const base = { storing: 30, werkzaamheden: 20, staking: 60 }[st.type] || 30;
  const R = Math.max(base, st.mode === "vt" ? 2 * (+st.dl || 10) : 0);
  const norm = end + R * 6e4;
  const hm = (lang) => new Date(norm).toLocaleTimeString(lang, { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" });
  const nl = (st.type === "staking" ? "De staking is voorbij. De treinen komen weer op gang" : st.type === "werkzaamheden" ? "De werkzaamheden zijn klaar. De vertraging neemt af" : "De storing is voorbij. De vertraging neemt af") + "; de treinen rijden weer normaal rond " + hm("nl-NL") + ".";
  const fr = (st.type === "staking" ? "La grève est terminée. Les trains reprennent progressivement" : st.type === "werkzaamheden" ? "Les travaux sont terminés. Les retards diminuent" : "La perturbation est terminée. Les retards diminuent") + " ; retour à la normale vers " + hm("fr-BE").replace(":", "h") + ".";
  const de = (st.type === "staking" ? "Der Streik ist vorbei. Die Züge kommen wieder in Gang" : st.type === "werkzaamheden" ? "Die Bauarbeiten sind beendet. Die Verspätungen nehmen ab" : "Die Störung ist vorbei. Die Verspätungen nehmen ab") + "; die Züge fahren gegen " + hm("de-DE") + " wieder normal.";
  const o = Object.assign({}, st, { rec: 1, end, norm, nl, fr, de });
  delete o.until;
  return o;
}



// ======================= Discord-bot "HS Systeem" =======================
const DC_API = "https://discord.com/api/v10";
const HS_BLUE = 0x1f4e8c;
const DC_CMDV = "10"; // ophogen als de commando's veranderen: dan worden ze opnieuw aangemeld
const DC_CMDS = [
  { name: "vertrek", description: "Vertrektijden van NS-treinen", options: [{ type: 3, name: "station", description: "Station", required: true, autocomplete: true }] },
  { name: "reis", description: "NS-reisplanner: reizen van A naar B", options: [
    { type: 3, name: "van", description: "Vertrekstation", required: true, autocomplete: true },
    { type: 3, name: "naar", description: "Aankomststation", required: true, autocomplete: true },
    { type: 3, name: "tijd", description: "Tijd, bijv. 17:30 (leeg = nu)", required: false },
    { type: 5, name: "aankomst", description: "Tijd is de aankomsttijd", required: false }] },
  { name: "bus", description: "Vertrektijden van bus, tram en metro (OVapi)", options: [{ type: 3, name: "halte", description: "Halte, bijv. Assen Marsdijk", required: true, autocomplete: true }] },
  { name: "trein", description: "Waar rijdt een NS-trein nu: haltes, tijden en materieel", options: [{ type: 4, name: "nummer", description: "Treinnummer, bijv. 750", required: true, min_value: 1, max_value: 999999 }] },
  { name: "status", description: "Systeemstatus van de HS-startpagina" },
  { name: "hs", description: "Vertrektijden van een HS-station (HS-dienstregeling)", options: [{ type: 3, name: "station", description: "HS-station", required: true, autocomplete: true }] },
  { name: "vandaag", description: "Dagoverzicht van de HS: status, werkzaamheden, dienstregeling en treinen van vandaag" },
  { name: "wissel", description: "Dienstregelingswissel: wat geldt nu, wat komt eraan en is de wissel gelukt?", options: [{ type: 5, name: "proef", description: "Proefwissel: alles nalopen en het sein tonen, zonder iets te veranderen", required: false }] },
  { name: "controleer", description: "HS Net controleren: huidige en/of toekomstige dienstregeling", options: [{ type: 3, name: "versie", description: "Welke dienstregeling", required: false, choices: [{ name: "Beide", value: "beide" }, { name: "Huidig", value: "huidig" }, { name: "Concept (toekomstig)", value: "concept" }] }] },
  { name: "haltes", description: "Haltegegevens nu vernieuwen (alleen de eigenaar)" },
];

function hexBytes(h) { const b = new Uint8Array(h.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16); return b; }
async function dcVerify(req, env, body) {
  const sig = req.headers.get("X-Signature-Ed25519"), ts = req.headers.get("X-Signature-Timestamp");
  if (!sig || !ts || !env.DISCORD_PUBLIC_KEY) return false;
  const data = new TextEncoder().encode(ts + body);
  for (const alg of [{ name: "Ed25519" }, { name: "NODE-ED25519", namedCurve: "NODE-ED25519" }]) {
    try {
      const key = await crypto.subtle.importKey("raw", hexBytes(env.DISCORD_PUBLIC_KEY.trim()), alg, false, ["verify"]);
      return await crypto.subtle.verify(alg.name === "Ed25519" ? "Ed25519" : alg, key, hexBytes(sig), data);
    } catch (e) { /* volgende variant proberen */ }
  }
  return false;
}
const dcJson = (o) => new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } });
const dcBot = (env) => ({ Authorization: "Bot " + (env.DISCORD_BOT_TOKEN || "").trim(), "Content-Type": "application/json", "User-Agent": "DiscordBot (https://mister-yoshi.github.io, 1)" });
async function dcPost(env, msg) {
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_CHANNEL_ID) return false;
  const r = await xf(DC_API + "/channels/" + String(env.DISCORD_CHANNEL_ID).trim() + "/messages", { method: "POST", headers: dcBot(env), body: JSON.stringify({ allowed_mentions: { parse: [] }, ...msg }) });
  return r.ok;
}
/* ---------- dienst-sync (telefoon en horloge) ----------
   Stand S zoals HS In dienst: { on, t, nr, nm, fn, s0, log, p, pt, tr, troff, x, e, c, del }.
   c = per veld de tijd van de laatste wijziging (zet hs-dienst.js / het horloge), log-regels hebben een id i en wijzigtijd m, del = weggehaalde ids.
   Een dienst heet K = t (in dienst) of x (afgelopen dienst, met eindtijd e). Een nieuwere dienst wint; bij dezelfde dienst wint per veld de
   jongste wijziging en worden de logs samengevoegd (niets dubbel, weggehaalde regels blijven weg). Geen verzonnen gegevens: alleen wat de toestellen sturen. */
const DS_F = ["on", "t", "nr", "nm", "fn", "s0", "p", "tr", "troff", "x", "e", "nx"]; /* nx = volgende rit met zijn stand (alleen de telefoon schrijft hem, voor het horloge) */
const dsK = (S) => (S && (S.on ? +S.t : +S.x)) || 0;
function dsClean(S, src) {
  if (!S || typeof S !== "object") return null;
  const tx = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n), num = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
  const o = { on: !!S.on, t: num(S.t), nr: tx(S.nr, 12), nm: tx(S.nm, 60), fn: Math.max(0, Math.min(9, +S.fn || 0)), s0: tx(S.s0, 60), p: num(S.p), tr: tx(S.tr, 40), troff: tx(S.troff, 60), x: num(S.x), e: num(S.e), c: {}, del: [], log: [] };
  if (S.nx && typeof S.nx === "object") o.nx = { t: num(S.nx.t), l: tx(S.nx.l, 30), to: tx(S.nx.to, 60), k: /^(ok|dl|x|nd)$/.test(S.nx.k) ? S.nx.k : "", d: Math.max(0, Math.min(999, Math.round(+S.nx.d || 0))), sp: tx(S.nx.sp, 8), bus: tx(S.nx.bus, 5) }; else o.nx = null;
  const C = S.c && typeof S.c === "object" ? S.c : {}; for (const f of DS_F) if (num(C[f])) o.c[f] = num(C[f]);
  if (Array.isArray(S.del)) o.del = [...new Set(S.del.map((x) => tx(x, 16)).filter(Boolean))].slice(-300);
  if (Array.isArray(S.log)) for (const x of S.log.slice(-300)) { if (!x || typeof x !== "object" || !num(x.t)) continue;
    const e = { t: num(x.t), i: tx(x.i, 16) || "z" + num(x.t).toString(36), m: num(x.m) || num(x.t), w: x.w === "w" || (!x.w && src === "w") ? "w" : "p" };
    if (num(x.pz)) e.pz = num(x.pz); else { if (x.s) e.s = tx(x.s, 40); if (x.at) e.at = tx(x.at, 60); if (x.off) e.off = tx(x.off, 60); if (x.au) e.au = 1; }
    o.log.push(e); }
  return o;
}
function dsMerge(A, B) {
  const ka = dsK(A), kb = dsK(B);
  if (ka !== kb) return JSON.parse(JSON.stringify(kb > ka ? B : A));
  const o = { c: {}, del: [], log: [] };
  for (const f of DS_F) { const ca = (A.c || {})[f] || 0, cb = (B.c || {})[f] || 0; o[f] = cb >= ca ? B[f] : A[f]; if (Math.max(ca, cb)) o.c[f] = Math.max(ca, cb); }
  o.del = [...new Set([].concat(A.del || [], B.del || []))].slice(-300);
  const D = new Set(o.del), L = new Map();
  for (const e of [].concat(A.log || [], B.log || [])) { if (D.has(e.i)) continue; const y = L.get(e.i); if (!y || (e.m || 0) >= (y.m || 0)) L.set(e.i, e); }
  o.log = [...L.values()].sort((a, b) => a.t - b.t || (a.i < b.i ? -1 : 1));
  o.pt = o.log.reduce((s, e) => s + (e.pz || 0), 0);
  if (!o.on) o.p = 0;
  return o;
}
/* rooktest-melding: code vergelijken zonder tijdsverschil (beide gehasht) */
async function ciCodeOk(want, got) {
  if (typeof got !== "string" || !got || got.length > 200) return false;
  const h = async (x) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hs-ci:" + x.trim())));
  const [a, b] = await Promise.all([h(String(want)), h(got)]); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}
const ciTxt = (x, n) => String(x == null ? "" : x).replace(/[\u0000-\u001f]/g, " ").replace(/@/g, "@\u200b").trim().slice(0, n);
function ciEmbed(b) {
  /* nachtcontrole van het HS-net (scripts/net-nacht.js): alleen als de uitslag verandert */
  if (b.soort === "net") { const L = (Array.isArray(b.fails) ? b.fails : []).slice(0, 10).map((x) => "• " + ciTxt(x, 200)).join("\n"), n = Math.max(0, Math.round(+b.n || 0)), goed = b.ok === true;
    return { title: goed ? "✅ HS-net klopt weer" : "⛔ HS-net: " + (n === 1 ? "1 fout" : (n || "") + " fouten") + " gevonden", color: goed ? 0x1fd38a : 0xff4136, description: (goed ? "De dagelijkse controle vindt geen fouten meer." : (L || "Zie de run op GitHub.") + (n > 10 ? "\n… en nog " + (n - 10) : "")).slice(0, 2000), url: goed ? undefined : "https://mister-yoshi.github.io/hs_net.html", timestamp: new Date().toISOString(), footer: { text: "HS Systeem · Nachtcontrole" } }; }
  const ok = b.ok === true, sha = ciTxt(b.sha, 40).replace(/[^0-9a-f]/gi, "").slice(0, 7), run = String(b.run || "").replace(/\D/g, "").slice(0, 20);
  const url = run ? "https://github.com/Mister-Yoshi/mister-yoshi.github.io/actions/runs/" + run : undefined;
  const fails = (Array.isArray(b.fails) ? b.fails : []).slice(0, 8).map((x) => "• " + ciTxt(x, 120)).join("\n");
  const f = [];
  if (b.msg) f.push({ name: "Commit", value: (sha ? "`" + sha + "` " : "") + ciTxt(b.msg, 200) });
  if (!ok && fails) f.push({ name: "Mislukt", value: fails.slice(0, 1000) });
  if (b.dur) f.push({ name: "Duur", value: ciTxt(b.dur, 20), inline: true });
  return { title: (ok ? "✅ Rooktest geslaagd" : "❌ Rooktest mislukt") + (b.wf ? " · " + ciTxt(b.wf, 60) : ""), url, color: ok ? 0x1fd38a : 0xff4136, fields: f, timestamp: new Date().toISOString(), footer: { text: "HS Systeem · GitHub" } };
}
async function ciMeld(env, b) {
  if (!env.DISCORD_BOT_TOKEN) return { ok: false, via: "geen bot" };
  const msg = { allowed_mentions: { parse: [] }, embeds: [ciEmbed(b || {})] };
  const own = String(env.DISCORD_OWNER_ID || "").trim();
  if (/^\d{5,25}$/.test(own)) {
    try {
      const dm = await xf(DC_API + "/users/@me/channels", { method: "POST", headers: dcBot(env), body: JSON.stringify({ recipient_id: own }) });
      const j = dm.ok ? await dm.json() : null;
      if (j && j.id) { const r = await xf(DC_API + "/channels/" + j.id + "/messages", { method: "POST", headers: dcBot(env), body: JSON.stringify(msg) }); if (r.ok) return { ok: true, via: "dm" }; }
    } catch (e) { /* dan het kanaal */ }
  }
  try { if (await dcPost(env, msg)) return { ok: true, via: "kanaal" }; } catch (e) { /* geen Discord */ }
  return { ok: false, via: "mislukt" };
}
async function dcRegister(env, force) {
  if (!env.DISCORD_APP_ID || !env.DISCORD_BOT_TOKEN || !env.HS_KV) return "ontbreekt";
  if (!force && (await env.HS_KV.get("dc:cmdv")) === DC_CMDV) return "al gedaan";
  const r = await xf(DC_API + "/applications/" + String(env.DISCORD_APP_ID).trim() + "/commands", { method: "PUT", headers: dcBot(env), body: JSON.stringify(DC_CMDS) });
  if (r.ok) { await env.HS_KV.put("dc:cmdv", DC_CMDV); await env.HS_KV.delete("dc:err"); return "ok"; }
  const e = r.status + " " + (await r.text()).slice(0, 200);
  await env.HS_KV.put("dc:err", new Date().toISOString() + " " + e);
  return e;
}
async function dcEdit(env, token, msg) {
  await xf(DC_API + "/webhooks/" + String(env.DISCORD_APP_ID).trim() + "/" + token + "/messages/@original", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ allowed_mentions: { parse: [] }, ...msg }) });
}
const dcHM = (t) => t ? new Date(t).toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" }) : "--:--";
// OVapi-tijden zijn Nederlandse tijd zonder tijdzone: als tekst tonen
const dcHMl = (t) => (t && t.length >= 16 ? t.slice(11, 16) : "--:--");
const dcMin = (a, b) => (a && b ? Math.round((new Date(a + "Z") - new Date(b + "Z")) / 6e4) : 0);

let DC_ST = null, DC_HX = {};
async function dcStations(env) {
  if (DC_ST && Date.now() - DC_ST.t < 864e5) return DC_ST.l;
  const res = await handle(new Request("https://intern.invalid/?stations=1"), env);
  const j = await res.json();
  const l = (j.stations || []).filter((x) => x.l === "NL" || !x.l);
  DC_ST = { t: Date.now(), l };
  return l;
}
async function dcHaltes(q) {
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const w = norm(q).split(" ").filter(Boolean);
  if (!w.length) return [];
  const k = /^[a-z]/.test(w[0][0]) ? w[0][0] : "_";
  if (!DC_HX[k] || Date.now() - DC_HX[k].t > 6 * 36e5) {
    const r = await xf("https://mister-yoshi.github.io/data/ovbtm/haltes-" + k + ".json", { cf: { cacheTtl: 3600 } });
    if (!r.ok) return [];
    DC_HX[k] = { t: Date.now(), l: ((await r.json()).h || []).map((h) => [norm(h[0]), h]) };
  }
  const out = [];
  for (const [nn, h] of DC_HX[k].l) { if (w.every((x) => nn.includes(x))) out.push([nn.length + (nn.startsWith(w[0]) ? 0 : 100), h]); }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 25).map((x) => x[1]);
}

async function discord(req, env, ctx) {
  if (req.method !== "POST") {
    // Diagnose zonder geheimen prijs te geven: /discord?diag=1 (en ?diag=reg om de commando's opnieuw aan te melden)
    const q = new URL(req.url).searchParams;
    if (!q.has("diag")) return new Response("HS Systeem", { status: 200 });
    const reg = q.get("diag") === "reg" ? await dcRegister(env, true) : null;
    const kv = env.HS_KV;
    const pk = String(env.DISCORD_PUBLIC_KEY || "").trim();
    return dcJson({ app: !!env.DISCORD_APP_ID, appIdVorm: /^\d{15,22}$/.test(String(env.DISCORD_APP_ID || "").trim()), publicKey: !!pk, publicKeyVorm: /^[0-9a-f]{64}$/i.test(pk), botToken: !!env.DISCORD_BOT_TOKEN,
      kanaal: !!env.DISCORD_CHANNEL_ID, infokanaal: !!env.DISCORD_INFO_CHANNEL_ID, eigenaar: !!env.DISCORD_OWNER_ID,
      namen: Object.keys(env).filter((k) => /discord|channel|kanaal|info/i.test(k)), // alleen namen, nooit waarden kv: !!kv, cmdv: kv ? await kv.get("dc:cmdv") : null, fout: kv ? await kv.get("dc:err") : null,
      laatsteVerzoek: kv ? await kv.get("dc:last") : null, laatsteAfgewezen: kv ? await kv.get("dc:bad") : null, aanmelden: reg, ...(await dcCheck(env)) });
  }
  const body = await req.text();
  if (!(await dcVerify(req, env, body))) { if (env.HS_KV) ctx.waitUntil(env.HS_KV.put("dc:bad", new Date().toISOString())); return new Response("ongeldige handtekening", { status: 401 }); }
  const it = JSON.parse(body);
  if (env.HS_KV) ctx.waitUntil(env.HS_KV.put("dc:last", new Date().toISOString() + " type " + it.type + (it.data && it.data.name ? " /" + it.data.name : "")));
  ctx.waitUntil(dcRegister(env).catch(() => {}));
  if (it.type === 1) return dcJson({ type: 1 }); // PING

  const opt = (n) => ((it.data && it.data.options) || []).find((o) => o.name === n);
  const user = (it.member && it.member.user) || it.user || {};

  // Automatisch aanvullen
  if (it.type === 4) {
    const f = ((it.data.options || []).find((o) => o.focused) || {});
    const v = String(f.value || "").toLowerCase().trim();
    let ch = [];
    try {
      if (it.data.name === "vertrek" || it.data.name === "reis") {
        const l = await dcStations(env);
        ch = (v ? l.filter((x) => x.n.toLowerCase().includes(v)).sort((a, b) => (a.n.toLowerCase().startsWith(v) ? 0 : 1) - (b.n.toLowerCase().startsWith(v) ? 0 : 1) || a.n.length - b.n.length) : l.filter((x) => ["ASN", "GN", "ZL", "ASD", "UT"].includes(x.c))).slice(0, 25).map((x) => ({ name: x.n, value: x.c }));
      } else if (it.data.name === "hs") {
        const net = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") || { st: [] }, X = net.nx, today = hsToday();
        const S = (net.st || []).concat(X && X.d > today && X.dst ? (X.dst.add || []).filter((a) => !(net.st || []).some((s) => s.id === a.id)) : []).filter((s) => s && !s.wp && !s.ext && s.n);
        ch = S.filter((s) => !v || (s.n + " " + (s.nf || "") + " " + (s.c || "")).toLowerCase().includes(v)).sort((a, b) => (a.n.toLowerCase().startsWith(v) ? 0 : 1) - (b.n.toLowerCase().startsWith(v) ? 0 : 1) || a.n.localeCompare(b.n))
          .slice(0, 25).map((s) => ({ name: (s.n + (s.c ? " (" + s.c + ")" : "")).slice(0, 100), value: s.id.slice(0, 100) }));
      } else if (it.data.name === "bus" && v.length >= 2) {
        ch = (await dcHaltes(v)).map((h) => ({ name: h[0].slice(0, 100), value: (h[0] + "|" + h[3]).slice(0, 100) }));
      }
    } catch (e) { ch = []; }
    return dcJson({ type: 8, data: { choices: ch } });
  }
  // knoppen onder "Rit rijdt niet" (rv|id|versie|keuze): alleen voor de eigenaar
  if (it.type === 3 && /^rv\|/.test((it.data && it.data.custom_id) || "")) {
    if (!env.DISCORD_OWNER_ID || String(user.id) !== String(env.DISCORD_OWNER_ID).trim()) return dcJson({ type: 4, data: { content: "Alleen de eigenaar kan hier kiezen.", flags: 64 } });
    const [, id, qn, nn] = it.data.custom_id.split("|"), V = (await kern(env, { op: "get", k: "rsvr" })).v || {}, key = Object.keys(V).find((k) => V[k].id === id), r = key ? await rvKies(env, ctx, key, Math.floor(+nn), "bij", "Discord", qn) : { ok: false, error: "al" };
    const E = { al: "Deze vraag is al afgehandeld.", oud: "De keuzes zijn intussen veranderd. Kies in de Planning.", voorbij: "Die rit is al vertrokken. Kies in de Planning.", pend: "Er loopt al een bijsturing voor deze dienst.", anders: "De dienst is intussen aangepast. Kies in de Planning.", weg: "Deze rit staat niet meer in de dienst." };
    if (!r.ok) return dcJson({ type: 4, data: { content: E[r.error] || "Dat lukte niet. Kies in de Planning.", flags: 64 } });
    const e0 = (it.message && it.message.embeds && it.message.embeds[0]) || {}; return dcJson({ type: 7, data: { embeds: [{ ...e0, color: 0x1fd38a, description: ((e0.description || "") + "\n\n**Gekozen: " + rvOptTx(r.o) + "**" + (r.zelf ? "" : "\n" + V[key].nm + " krijgt een melding en bevestigt in HS In dienst.")).slice(0, 4000) }], components: [] } });
  }
  if (it.type !== 2) return dcJson({ type: 4, data: { content: "Onbekend verzoek.", flags: 64 } });

  const name = it.data.name, tok = it.token;
  const later = (fn, eph) => { ctx.waitUntil(fn().then((m) => dcEdit(env, tok, m)).catch((e) => dcEdit(env, tok, { content: "Er ging iets mis: " + String(e && e.message || e).slice(0, 150) }))); return dcJson({ type: 5, data: eph ? { flags: 64 } : {} }); };

  if (name === "vertrek") return later(async () => {
    let code = String((opt("station") || {}).value || "ASN").trim();
    const l = await dcStations(env);
    let st = l.find((x) => x.c === code.toUpperCase()) || l.find((x) => x.n.toLowerCase() === code.toLowerCase()) || l.find((x) => x.n.toLowerCase().includes(code.toLowerCase()));
    if (!st) return { content: "Station \"" + code + "\" niet gevonden." };
    const res = await handle(new Request("https://intern.invalid/?station=" + st.c + "&n=6"), env); // met materieel
    if (!res.ok) return { content: "De NS-gegevens zijn nu niet bereikbaar (" + res.status + ")." };
    const j = await res.json();
    const D = ((j.payload && j.payload.departures) || []).filter((x) => new Date(x.actualDateTime || x.plannedDateTime) > Date.now() - 3e4).slice(0, 6);
    const lines = D.map((x) => {
      const dl = Math.round((new Date(x.actualDateTime) - new Date(x.plannedDateTime)) / 6e4), tr = x.actualTrack || x.plannedTrack || "–", ch = x.actualTrack && x.actualTrack !== x.plannedTrack;
      const c = (x.product && (x.product.shortCategoryName || x.product.categoryCode)) || "", nr = (x.product && x.product.number) || "";
      // treinserie: het nummer zonder de laatste twee cijfers (750 → 700-serie)
      const ser = /^\d{3,6}$/.test(nr) ? Math.floor(+nr / 100) * 100 : null;
      let mat = "";
      if (x.stock && (x.stock.parts || []).length) {
        const cnt = {}; x.stock.parts.forEach((t) => (cnt[t] = (cnt[t] || 0) + 1));
        mat = Object.keys(cnt).map((t) => t + (cnt[t] > 1 ? " ×" + cnt[t] : "")).join(" + ") + ((x.stock.nrs || []).length ? " (" + x.stock.nrs.join(", ") + ")" : "") + (x.stock.ingekort ? " · ingekort" : "");
      }
      const sub = [ser ? ser + "-serie" : "", mat].filter(Boolean).join(" · ");
      return "`" + dcHM(x.plannedDateTime) + "`" + (dl > 0 ? " **+" + dl + "**" : "") + "  " + c + " " + nr + " **" + (x.direction || "") + "**  · spoor " + (ch ? "**" + tr + "** (gewijzigd)" : tr) + (x.cancelled ? "  ~~rijdt niet~~" : "") + (sub ? "\n　↳ *" + sub + "*" : "");
    });
    return { embeds: [{ title: "Vertrek · " + st.n, color: HS_BLUE, description: lines.join("\n") || "Geen treinen meer vandaag.", footer: { text: "NS · bijgewerkt " + dcHM(Date.now()) } }] };
  });

  if (name === "reis") return later(async () => {
    const l = await dcStations(env);
    const find = (v) => { v = String(v || "").trim(); const lv = v.toLowerCase(); return l.find((x) => x.c === v.toUpperCase()) || l.find((x) => x.n.toLowerCase() === lv) || l.find((x) => x.n.toLowerCase().startsWith(lv)) || l.find((x) => x.n.toLowerCase().includes(lv)); };
    const A = find((opt("van") || {}).value), B = find((opt("naar") || {}).value);
    if (!A || !B) return { content: "Station \"" + (!A ? (opt("van") || {}).value : (opt("naar") || {}).value) + "\" niet gevonden. Kies er een uit de lijst." };
    const tq = String((opt("tijd") || {}).value || "").trim(), arr = !!(opt("aankomst") || {}).value;
    const u = new URLSearchParams({ from: A.c, to: B.c });
    let when = "nu";
    const m = /^(\d{1,2})[:.u]?(\d{2})$/.exec(tq);
    if (tq && !m) return { content: "Tijd \"" + tq + "\" begrijp ik niet. Gebruik bijv. 17:30." };
    if (m) {
      const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset" });
      const P = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
      const off = (P.timeZoneName.replace("GMT", "") || "+0").replace(/^([+-])(\d)$/, "$10$2").replace(/^([+-]\d\d)$/, "$1:00");
      let day = new Date(Date.UTC(+P.year, +P.month - 1, +P.day));
      if (+m[1] * 60 + +m[2] < +P.hour * 60 + +P.minute - 60) day = new Date(day.getTime() + 864e5); // al ruim voorbij: morgen
      u.set("dateTime", day.toISOString().slice(0, 10) + "T" + String(m[1]).padStart(2, "0") + ":" + m[2] + ":00" + off);
      when = (arr ? "aankomst " : "vertrek ") + String(m[1]).padStart(2, "0") + ":" + m[2] + (day.getUTCDate() !== +P.day ? " (morgen)" : "");
      if (arr) u.set("arr", "1");
    }
    const res = await handle(new Request("https://intern.invalid/?" + u), env);
    if (!res.ok) return { content: "De NS-reisplanner is nu niet bereikbaar (" + res.status + ")." };
    const T = ((await res.json()).trips || []).filter((t) => t.legs && t.legs.length);
    if (!T.length) return { content: "Geen reizen gevonden van " + A.n + " naar " + B.n + "." };
    const now = Date.now();
    const pick = (m ? T : T.filter((t) => new Date(t.legs[0].o.at || t.legs[0].o.pt) > now - 6e4)).slice(0, 4);
    const fl = pick.map((t) => {
      const L = t.legs, o = L[0].o, d = L[L.length - 1].d;
      const dd = (p2, a2) => (p2 && a2 ? Math.round((new Date(a2) - new Date(p2)) / 6e4) : 0);
      const dep = dcHM(o.pt) + (dd(o.pt, o.at) > 0 ? " **+" + dd(o.pt, o.at) + "**" : ""), ar = dcHM(d.pt) + (dd(d.pt, d.at) > 0 ? " **+" + dd(d.pt, d.at) + "**" : "");
      const bad = t.st === "CANCELLED" || L.some((x) => x.x);
      const head = (bad ? "~~" : "") + dep + " → " + ar + (bad ? "~~ ❌" : "") + "  ·  " + (t.ad || t.pd) + " min  ·  " + (t.tf ? t.tf + "× overstappen" : "direct");
      const legs = L.filter((x) => !x.walk).map((x) => {
        const tr = (q2) => (q2.atr || q2.ptr ? " sp " + (q2.atr && q2.ptr && q2.atr !== q2.ptr ? "**" + q2.atr + "**" : q2.atr || q2.ptr) : "");
        return "　" + (x.p ? (x.p.n || x.p.c) + (x.p.nr ? " " + x.p.nr : "") : "Trein") + "  " + x.o.n + tr(x.o) + " → " + x.d.n + tr(x.d) + (x.x ? " ~~rijdt niet~~" : "");
      });
      const msg = L.map((x) => x.m).filter(Boolean)[0];
      return { name: "\u200b", value: (head + "\n" + legs.join("\n") + (msg ? "\n　⚠️ *" + msg.slice(0, 180) + "*" : "")).slice(0, 1024) };
    });
    return { embeds: [{ title: A.n + " → " + B.n, description: m ? "Reizen met " + when : "Vertrek vanaf nu", color: HS_BLUE, fields: fl, footer: { text: "NS-reisplanner · bijgewerkt " + dcHM(now) } }] };
  });

  if (name === "bus") return later(async () => {
    const raw = String((opt("halte") || {}).value || "");
    let nm = raw, codes = "";
    if (raw.includes("|")) [nm, codes] = raw.split("|");
    else { const h = (await dcHaltes(raw))[0]; if (h) { nm = h[0]; codes = h[3]; } }
    if (!codes) return { content: "Halte \"" + raw + "\" niet gevonden. Kies er een uit de lijst." };
    const r = await xf("http://v0.ovapi.nl/tpc/" + codes, { headers: { "User-Agent": "HS-Startpagina/1.0 (https://mister-yoshi.github.io)" }, cf: { cacheTtl: 15 } });
    if (!r.ok) return { content: "OVapi is nu niet bereikbaar (" + r.status + ")." };
    const j = await r.json(), P = [], seen = {};
    for (const c of codes.split(",")) for (const x of Object.values((j[c] || {}).Passes || {})) {
      if (x.TripStopStatus === "PASSED" || seen[x.JourneyNumber + x.LinePublicNumber]) continue;
      seen[x.JourneyNumber + x.LinePublicNumber] = 1; P.push(x);
    }
    P.sort((a, b) => String(a.TargetDepartureTime).localeCompare(String(b.TargetDepartureTime)));
    const lines = P.slice(0, 8).map((x) => { const dl = dcMin(x.ExpectedDepartureTime, x.TargetDepartureTime); return "`" + dcHMl(x.TargetDepartureTime) + "`" + (dl > 0 ? " **+" + dl + "**" : "") + "  `" + (x.LinePublicNumber || "?") + "` **" + (x.DestinationName50 || "") + "**" + (x.TripStopStatus === "CANCELLED" ? "  ~~rijdt niet~~" : ""); });
    return { embeds: [{ title: "Vertrek · " + nm, color: HS_BLUE, description: lines.join("\n") || "Geen vertrekken in de komende tijd.", footer: { text: "OVapi · bijgewerkt " + dcHM(Date.now()) } }] };
  });

  if (name === "trein") return later(async () => {
    const nr = String((opt("nummer") || {}).value || "").replace(/\D/g, "");
    const res = await handle(new Request("https://intern.invalid/?journey=" + nr), env);
    if (!res.ok) return { content: res.status === 404 ? "Trein " + nr + " rijdt vandaag niet (of is niet bekend bij de NS)." : "De NS-gegevens zijn nu niet bereikbaar (" + res.status + ")." };
    const j = await res.json(), S = j.stops || [];
    if (!S.length) return { content: "Geen haltes gevonden voor trein " + nr + "." };
    const now = Date.now(), t = (x) => new Date(x).getTime();
    // waar is de trein nu: laatste halte waarvan het (werkelijke) vertrek voorbij is
    let at = -1; S.forEach((x, i) => { const d = x.ad || x.pd || x.aa || x.pa; if (d && t(d) <= now) at = i; });
    const dl = (p, a) => (p && a ? Math.round((t(a) - t(p)) / 6e4) : 0);
    const lines = S.map((x, i) => {
      const tm = i === 0 ? x.pd : x.pa || x.pd, d = i === 0 ? dl(x.pd, x.ad) : dl(x.pa, x.aa) || dl(x.pd, x.ad);
      const tr = x.atr || x.ptr, ch = x.atr && x.ptr && x.atr !== x.ptr;
      const mark = i < at ? "▫️" : i === at ? "🚆" : "▪️";
      return mark + " `" + dcHM(tm) + "`" + (d > 0 ? " **+" + d + "**" : "") + "  " + (x.x ? "~~" + x.n + "~~ rijdt niet" : x.n) + (tr ? "  · spoor " + (ch ? "**" + tr + "**" : tr) : "");
    });
    // lange ritten inkorten rond de huidige positie (Discord: max. 4096 tekens)
    let shown = lines;
    if (lines.length > 22) { const a = Math.max(0, Math.min(at - 4, lines.length - 22)); shown = (a ? ["… " + a + " haltes eerder"] : []).concat(lines.slice(a, a + 22), a + 22 < lines.length ? ["… nog " + (lines.length - a - 22) + " haltes"] : []); }
    const parts = [...new Set(S.flatMap((x) => x.parts || []))];
    const pos = at < 0 ? "Nog niet vertrokken" : at >= S.length - 1 ? "Aangekomen in " + S[S.length - 1].n : "Tussen " + S[at].n + " en " + S[at + 1].n;
    const f = [{ name: "Nu", value: pos, inline: true }];
    if (parts.length) f.push({ name: "Materieel", value: parts.slice(0, 6).join(" + "), inline: true });
    if (j.op) f.push({ name: "Vervoerder", value: j.op, inline: true });
    return { embeds: [{ title: (j.cat || "Trein") + " " + (j.nr || nr) + " → " + (j.dest || S[S.length - 1].n), color: HS_BLUE, description: shown.join("\n").slice(0, 4000), fields: f, footer: { text: "NS · bijgewerkt " + dcHM(now) } }] };
  });

  if (name === "hs") return later(async () => ({ embeds: [await hsVertrekEmbed(env, (opt("station") || {}).value || "")] }));
  if (name === "vandaag") return later(async () => ({ embeds: [await hsVandaagEmbed(env)] }));
  if (name === "wissel") return later(async () => ({ embeds: (opt("proef") || {}).value ? await hsWisselProef(env) : [await hsWisselEmbed(env)] }));

  if (name === "controleer") return later(async () => {
    const net = env.HS_KV ? JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") : null;
    if (!net) return { content: "HS Net is niet beschikbaar." };
    const ver = (opt("versie") || {}).value || "beide";
    return { embeds: hsCheckEmbeds(net, ver) };
  }, true);

  if (name === "status") return later(async () => {
    const t = async (f) => { const a = Date.now(); try { const ok = await f(); return [ok, Date.now() - a]; } catch (e) { return [false, Date.now() - a]; } };
    const gh = { "User-Agent": "hs-trein-worker", Accept: "application/vnd.github+json" };
    if (env.GH_TOKEN) gh.Authorization = "Bearer " + env.GH_TOKEN;
    const lastRun = async (wf) => { try { const r = await xf("https://api.github.com/repos/Mister-Yoshi/mister-yoshi.github.io/actions/workflows/" + wf + "/runs?per_page=1", { headers: gh }); return ((await r.json()).workflow_runs || [])[0] || null; } catch (e) { return null; } };
    const [ns, ov, run, smoke] = await Promise.all([
      t(async () => (await handle(new Request("https://intern.invalid/?station=ASN&n=1&stock=0"), env)).ok),
      t(async () => (await xf("http://v0.ovapi.nl/tpc/15002851", { headers: { "User-Agent": "HS-Startpagina/1.0" } })).ok),
      lastRun("ov-btm.yml"), lastRun("start.yml"),
    ]);
    const st = (x) => (x[0] ? (x[1] > 3000 ? "🟡 traag (" + (x[1] / 1000).toFixed(1) + " s)" : "🟢 werkt") : "🔴 geen antwoord");
    const rs = (r) => !r ? "–" : r.status !== "completed" ? "⏳ bezig" : r.conclusion === "success" ? "🟢 geslaagd " + dcHM(r.updated_at) : "🔴 " + r.conclusion + " " + dcHM(r.updated_at);
    const bad = !ns[0] || !ov[0] || (run && run.conclusion && run.conclusion !== "success") || (smoke && smoke.conclusion && smoke.conclusion !== "success");
    return { embeds: [{ title: "Systeemstatus", color: bad ? 0xf23f43 : ns[1] > 3000 || ov[1] > 3000 ? 0xf0b232 : 0x23a55a, fields: [
      { name: "NS API", value: st(ns), inline: true }, { name: "OVapi", value: st(ov), inline: true }, { name: "Worker", value: "🟢 werkt", inline: true },
      { name: "Haltegegevens", value: rs(run), inline: true }, { name: "Rooktest", value: rs(smoke), inline: true }, { name: "Discord", value: env.DISCORD_CHANNEL_ID ? "🟢 kanaal ingesteld" : "🟡 DISCORD_CHANNEL_ID ontbreekt", inline: true },
    ], footer: { text: "HS Systeem · alleen zichtbaar voor jou" } }] };
  }, true);

  if (name === "haltes") {
    if (!env.DISCORD_OWNER_ID || String(user.id) !== String(env.DISCORD_OWNER_ID).trim()) return dcJson({ type: 4, data: { content: "Alleen de eigenaar mag de haltegegevens vernieuwen.", flags: 64 } });
    return later(async () => {
      if (!env.DIENSTEN_CODE) return { content: "DIENSTEN_CODE ontbreekt in de Worker." };
      const sn = await kern(env, { op: "sesNew", via: "discord", dur: "k", ua: "Discord /haltes" });
      const res = await handle(new Request("https://intern.invalid/?ovupd=start", { method: "POST", body: JSON.stringify({ token: sn.token }) }), env);
      await kern(env, { op: "sesDel", id: sn.id });
      const j = await res.json();
      const why = { wait: "Nog even wachten: weer mogelijk om " + dcHM(j.next) + ".", day: "Vandaag al 4 keer vernieuwd. Morgen weer.", busy: "Er loopt al een update.", notoken: "GH_TOKEN ontbreekt in de Worker.", gh: "GitHub weigerde de start." };
      return { content: j.ok ? "🔄 Vernieuwen gestart om " + dcHM(j.started) + ". Als het klaar is, verschijnt er een bericht in het systeemkanaal." : "⚠️ " + (why[j.error] || "Starten mislukt.") };
    }, true);
  }
  return dcJson({ type: 4, data: { content: "Dit commando ken ik (nog) niet.", flags: 64 } });
}

// Diagnose: wie is de bot en welke commando's staan er bij Discord (alleen namen en ID-staarten, geen geheimen)
async function dcCheck(env) {
  if (!env.DISCORD_BOT_TOKEN) return {};
  const o = {};
  try {
    const me = await xf(DC_API + "/users/@me", { headers: dcBot(env) });
    o.botToken_werkt = me.ok;
    if (me.ok) { const u = await me.json(); o.bot = u.username; o.botIdStaart = String(u.id).slice(-4); }
    else o.botFout = me.status;
    o.appIdStaart = String(env.DISCORD_APP_ID || "").trim().slice(-4);
    const c = await xf(DC_API + "/applications/" + String(env.DISCORD_APP_ID).trim() + "/commands", { headers: dcBot(env) });
    o.commandos = c.ok ? (await c.json()).map((x) => x.name + (x.contexts ? "[" + x.contexts + "]" : "") + (x.integration_types ? "{" + x.integration_types + "}" : "")) : "fout " + c.status;
  } catch (e) { o.err = String(e).slice(0, 100); }
  return o;
}

// HS-storing / werkzaamheden / staking / opgelost als bericht in Discord (kanaal DISCORD_INFO_CHANNEL_ID, anders het systeemkanaal)
const DC_HS = {
  storing: ["🔴 Storing", 0xf23f43, "🔴 Perturbation", "🔴 Störung"], werkzaamheden: ["🟠 Werkzaamheden", 0xf0b232, "🟠 Travaux", "🟠 Bauarbeiten"], staking: ["🟣 Staking", 0x9b59b6, "🟣 Grève", "🟣 Streik"],
  stationssluiting: ["🔒 Stationssluiting", 0xff8a3d, "🔒 Fermeture de gare", "🔒 Bahnhofsschließung"],
  nacht: ["🌙 Nachtonderbreking", 0x5865f2, "🌙 Interruption de nuit", "🌙 Nachtunterbrechung"], informatie: ["🔵 Informatie", 0x1f4e8c, "🔵 Information", "🔵 Information"], operationeel: ["🟢 Weer normaal", 0x23a55a, "🟢 Retour à la normale", "🟢 Wieder normal"],
};
/* Discord-berichten over de HS-status in één taal (nl | fr | de), in te stellen in HS-Diensten › Instellingen */
const DC_TX = {
  nl: { rec: "🟡 Opgelost · vertraging neemt af", vv: "⚪ Informatie vervallen", st: "Station", sts: "Stations", tr: "Traject", ln: "Lijnen", hsl: "HSL dicht", vt: "Vertraging", ds: "Treinen rijden door zonder te stoppen", van: "Vanaf", tot: "Verwacht tot", gt: "Geldt tot", wn: "Weer normaal", rond: "rond ", ok: "Geen actuele storingen op het HS-net.", net: "HS-net", loc: "nl-NL" },
  fr: { rec: "🟡 Résolu · les retards diminuent", vv: "⚪ Information expirée", st: "Gare", sts: "Gares", tr: "Tronçon", ln: "Lignes", hsl: "LGV fermée", vt: "Retard", ds: "Les trains passent sans s’arrêter", van: "À partir de", tot: "Prévu jusqu’à", gt: "Valable jusqu’à", wn: "Retour à la normale", rond: "vers ", ok: "Aucune perturbation sur le réseau CFH.", net: "Réseau CFH", loc: "fr-BE" },
  de: { rec: "🟡 Behoben · Verspätungen nehmen ab", vv: "⚪ Information abgelaufen", st: "Bahnhof", sts: "Bahnhöfe", tr: "Strecke", ln: "Linien", hsl: "SFS gesperrt", vt: "Verspätung", ds: "Die Züge fahren ohne Halt durch", van: "Ab", tot: "Voraussichtlich bis", gt: "Gilt bis", wn: "Wieder normal", rond: "gegen ", ok: "Keine aktuellen Störungen im HE-Netz.", net: "HE-Netz", loc: "de-DE" },
};
const DC_DEF = { storing: "Störung im HE-Netz.", werkzaamheden: "Bauarbeiten im HE-Netz.", staking: "Streik bei der HE: Es fahren weniger oder keine Züge.", nacht: "Nachtunterbrechung: In dieser Nacht fahren keine Züge.", informatie: "Information der HE.", stationssluiting: "Bahnhof vorübergehend geschlossen: Die Züge fahren ohne Halt durch, ein Pendelbus fährt zum nächsten HE-Bahnhof." };
async function dcHsStatus(env, st, prev) {
  const ch = String(env.DISCORD_INFO_CHANNEL_ID || env.DISCORD_CHANNEL_ID || "").trim();
  if (!env.DISCORD_BOT_TOKEN || !ch || !env.HS_KV) return;
  const net = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") || { st: [], ln: [] };
  const sn = (id) => ((net.st || []).find((x) => x.id === id) || {}).n || id;
  const lnm = (id) => { const l = (net.ln || []).find((x) => x.id === id); return l ? ((l.cat || "") + " " + (l.nr || l.n || "")).trim() : id; };
  const when = (ms) => { const d = new Date(ms), same = d.toDateString() === new Date().toDateString(); return (same ? "" : d.toLocaleDateString(X.loc, { timeZone: "Europe/Amsterdam", weekday: "short", day: "numeric", month: "short" }) + " ") + dcHM(ms); };
  const lg = ["nl", "fr", "de"].includes(await env.HS_KV.get("dc:lang")) ? await env.HS_KV.get("dc:lang") : "nl", X = DC_TX[lg];
  const hs = DC_HS[st.type] || DC_HS.storing; let title = lg === "fr" ? hs[2] : lg === "de" ? hs[3] : hs[0], color = hs[1];
  if (st.rec) { title = X.rec; color = 0xf0b232; }
  if (st.type === "operationeel" && prev && prev.type === "operationeel") return; // niets veranderd
  if (st.type === "operationeel" && prev && prev.type === "informatie") { title = X.vv; color = 0x8b8d8f; }
  const f = [];
  if ((st.ats || []).length > 1) f.push({ name: X.sts, value: st.ats.map(sn).join(", ").slice(0, 1000), inline: true });
  else if (st.at) f.push({ name: X.st, value: sn(st.at), inline: true });
  if ((st.dis || []).length) f.push({ name: X.tr, value: st.dis.map((d) => sn(d.a) + " ↔ " + sn(d.b)).join("\n").slice(0, 1000), inline: true });
  if ((st.ln || []).length) f.push({ name: X.ln, value: st.ln.map(lnm).join(", ").slice(0, 1000), inline: true });
  if ((st.hsl || []).length) f.push({ name: X.hsl, value: (() => { try { globalThis.HS.net.use(net); return st.hsl.map((h) => globalThis.HS.net.hslName(h, lg === "fr").replace(/^(HSL|LGV) /, "")).join("\n"); } catch (e) { return st.hsl.join(", "); } })().slice(0, 1000), inline: true });
  if (st.mode === "vt") f.push({ name: X.vt, value: "± " + st.dl + " min", inline: true });
  if (st.mode === "ds") f.push({ name: X.st, value: X.ds, inline: true });
  if (st.from) f.push({ name: X.van, value: when(st.from), inline: true });
  if (st.until) f.push({ name: st.type === "informatie" ? X.gt : X.tot, value: when(st.until), inline: true });
  if (st.rec && st.norm) f.push({ name: X.wn, value: X.rond + dcHM(st.norm), inline: true });
  const desc = lg === "fr" ? (st.fr || st.nl || "") : lg === "de" ? (st.de || (st.type === "operationeel" ? "" : DC_DEF[st.type] || "")) : (st.nl || "");
  const msg = { allowed_mentions: { parse: [] }, embeds: [{ title, color, description: desc.slice(0, 3000) || (st.type === "operationeel" ? X.ok : ""), fields: f, footer: { text: X.net + " · " + dcHM(Date.now()) }, timestamp: new Date().toISOString() }] };
  // opgelost / weer normaal: als antwoord op het bericht van de storing, zodat je de draad ziet
  let MS = {}; try { MS = JSON.parse((await env.HS_KV.get("dc:hsmsg")) || "{}"); if (!MS || typeof MS !== "object") MS = { oud: String(MS) }; } catch (e) { MS = {}; } // per melding het bericht in Discord
  const mid = st.id || "oud", last = MS[mid] || "";
  if (last && (st.rec || st.type === "operationeel")) msg.message_reference = { message_id: last, fail_if_not_exists: false };
  const r = await xf(DC_API + "/channels/" + ch + "/messages", { method: "POST", headers: dcBot(env), body: JSON.stringify(msg) });
  if (r.ok && !st.rec && st.type !== "operationeel" && st.type !== "informatie") { MS[mid] = (await r.json()).id; await env.HS_KV.put("dc:hsmsg", JSON.stringify(MS), { expirationTtl: 30 * 864e2 }); }
  if (st.type === "operationeel" && MS[mid]) { delete MS[mid]; await env.HS_KV.put("dc:hsmsg", JSON.stringify(MS), { expirationTtl: 30 * 864e2 }); }
}

// Concept-sporen/stations toepassen (zelfde regel als nxApply in hs-net.js)
function nxApplyW(base, df) {
  if (!df) return base;
  const del = new Set([...(df.del || []), ...(df.add || []).map((o) => o.id)]);
  return (base || []).filter((o) => !del.has(o.id)).concat(df.add || []);
}

/* ================= HS Net → Discord: systeemberichten bij wijzigingen en het sein bij een nieuwe dienstregeling ================= */
function hsToday() { return new Date(Date.now() + 36e5).toISOString().slice(0, 10); } // Europe/Amsterdam (wintertijd), zoals bij het opslaan
function hsDayTx(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }); }
function hsView(n, conc) { if (!n) return { st: [], sp: [], ln: [] }; if (!conc) return { st: n.st || [], sp: n.sp || [], ln: n.ln || [] }; const X = n.nx; if (!X) return null;
  return { st: nxApplyW(n.st || [], X.dst), sp: nxApplyW(n.sp || [], X.dsp), ln: X.ln || [] }; }
function hsDiff(a, b) { const m = (L) => { const o = {}; (L || []).forEach((x) => { if (x && x.id) o[x.id] = JSON.stringify(x); }); return o; };
  const d = (A, B) => { const x = m(A), y = m(B), r = { add: [], del: [], chg: [] }; for (const k in y) { if (!(k in x)) r.add.push(k); else if (x[k] !== y[k]) r.chg.push(k); } for (const k in x) if (!(k in y)) r.del.push(k); return r; };
  return { ln: d(a.ln, b.ln), st: d(a.st, b.st), sp: d(a.sp, b.sp) }; }
function hsEmpty(D) { return ["ln", "st", "sp"].every((k) => !D[k].add.length && !D[k].del.length && !D[k].chg.length); }
function hsFields(D, A, B) { const find = (L, id) => (L || []).find((x) => x && x.id === id);
  const stN = (id) => { const s = find(B.st, id) || find(A.st, id); return s ? s.n || s.nf || id : id; };
  const nm = { ln: (id) => { const l = find(B.ln, id) || find(A.ln, id); return l ? ((l.cat || "") + " " + (l.nr || "")).trim() + (l.n ? " " + l.n : "") : id; }, st: stN, sp: (id) => { const g = find(B.sp, id) || find(A.sp, id); return g ? stN(g.a) + " – " + stN(g.b) : id; } };
  const T = { ln: "Lijnen", st: "Stations", sp: "Spoor" }, F = [];
  ["ln", "st", "sp"].forEach((k) => { const r = D[k], rows = [].concat(r.add.map((i) => "➕ " + nm[k](i)), r.chg.map((i) => "✏️ " + nm[k](i)), r.del.map((i) => "➖ " + nm[k](i)));
    if (k === "sp" && rows.length > 6) { F.push({ name: T[k], value: [r.add.length && "➕ " + r.add.length + " stukken nieuw", r.chg.length && "✏️ " + r.chg.length + " gewijzigd", r.del.length && "➖ " + r.del.length + " weg"].filter(Boolean).join("\n"), inline: true }); return; }
    if (rows.length) F.push({ name: T[k], value: (rows.slice(0, 10).join("\n") + (rows.length > 10 ? "\n… en nog " + (rows.length - 10) : "")).slice(0, 1000), inline: true }); });
  return F; }
async function dcHsNet(env, prev, net) {
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_CHANNEL_ID || !env.HS_KV || !prev) return;
  // opslaan na opslaan binnen 15 minuten: hetzelfde bericht bijwerken (vanaf het net van vóór het eerste opslaan), zodat het kanaal niet volloopt
  const ch = String(env.DISCORD_CHANNEL_ID).trim(), now = Date.now();
  let M = null; try { M = JSON.parse((await env.HS_KV.get("dc:hsnetmsg")) || "null"); } catch (e) {}
  let base = prev;
  if (M && M.id && now - M.t < 15 * 6e4) { try { base = JSON.parse((await env.HS_KV.get("dc:hsnetbase")) || "null") || prev; } catch (e) { base = prev; } } else M = null;
  const cur0 = hsView(base), cur1 = hsView(net), Dc = hsDiff(cur0, cur1), emb = [];
  if (!hsEmpty(Dc)) emb.push({ title: "🛠️ Huidige dienstregeling gewijzigd", color: 0x4d7cff, fields: hsFields(Dc, cur0, cur1) });
  const c0 = hsView(base, 1), c1 = hsView(net, 1), X0 = base.nx, X1 = net.nx;
  if (X1 && !X0) emb.push({ title: "📝 Nieuwe concept-dienstregeling: " + (X1.n || "zonder naam"), color: 0xffc917, description: "Gaat in op " + hsDayTx(X1.d) + "." });
  else if (!X1 && X0 && !(X0.d <= hsToday())) emb.push({ title: "🗑️ Concept-dienstregeling verwijderd", color: 0x8b8d8f, description: (X0.n || "Het concept") + " (zou ingaan op " + hsDayTx(X0.d) + ") is weggehaald." });
  if (X1 && c1) { const Dn = hsDiff(c0 || cur0, c1), same = (k) => (i) => !(Dc[k].add.includes(i) || Dc[k].del.includes(i) || Dc[k].chg.includes(i));
    ["ln", "st", "sp"].forEach((k) => { ["add", "del", "chg"].forEach((t) => { Dn[k][t] = Dn[k][t].filter(same(k)); }); }); // wat al bij "huidige" staat niet dubbel
    const dateCh = X0 && X0.d !== X1.d, nameCh = X0 && (X0.n || "") !== (X1.n || "");
    if (X0 && (!hsEmpty(Dn) || dateCh || nameCh)) emb.push({ title: "📝 Concept " + (X1.n || "nieuwe dienstregeling") + " gewijzigd", color: 0xffc917,
      description: "Gaat in op " + hsDayTx(X1.d) + (dateCh ? " (was " + hsDayTx(X0.d) + ")" : "") + "." + (nameCh ? " Nieuwe naam (was " + (X0.n || "zonder naam") + ")." : ""), fields: hsFields(Dn, c0 || cur0, c1) }); }
  if (!emb.length) return;
  emb[emb.length - 1].footer = { text: "HS Net · opgeslagen" + (M ? " (bijgewerkt)" : "") };
  emb[emb.length - 1].timestamp = new Date().toISOString();
  const body = JSON.stringify({ allowed_mentions: { parse: [] }, embeds: emb.slice(0, 4) });
  if (M) { const r = await xf(DC_API + "/channels/" + ch + "/messages/" + M.id, { method: "PATCH", headers: dcBot(env), body }); if (r.ok) { await env.HS_KV.put("dc:hsnetmsg", JSON.stringify({ id: M.id, t: now })); return; } }
  const r = await xf(DC_API + "/channels/" + ch + "/messages", { method: "POST", headers: dcBot(env), body });
  if (r.ok) { const j = await r.json(); await env.HS_KV.put("dc:hsnetmsg", JSON.stringify({ id: j.id, t: now })); await env.HS_KV.put("dc:hsnetbase", JSON.stringify(prev)); } }
// het sein: vandaag gaat de nieuwe dienstregeling in (één keer per ingangsdatum)
async function hsNxSein(env, prevNet, newNet, check) {
  if (!env.HS_KV || !env.DISCORD_BOT_TOKEN) return;
  const net = prevNet || JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null"), X = net && net.nx;
  if (!X || !X.d || X.d > hsToday()) return;
  const k = "dc:nxsein:" + X.d; if (await env.HS_KV.get(k)) return;
  await env.HS_KV.put(k, "1", { expirationTtl: 400 * 864e2 });
  const emb = hsSeinEmbed(net, check), ch = String(env.DISCORD_INFO_CHANNEL_ID || env.DISCORD_CHANNEL_ID || "").trim();
  if (ch) await xf(DC_API + "/channels/" + ch + "/messages", { method: "POST", headers: dcBot(env), body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [emb] }) });
  return true;
}
function hsSeinEmbed(net, check) {
  const X = net.nx, cur = hsView(net), conc = hsView(net, 1), D = hsDiff(cur, conc);
  const sum = [D.ln.add.length && D.ln.add.length + " nieuwe lijn(en)", D.ln.chg.length && D.ln.chg.length + " lijn(en) met een andere dienstregeling", D.ln.del.length && D.ln.del.length + " lijn(en) vervallen", D.st.add.length && D.st.add.length + " nieuw(e) station(s)", D.st.del.length && D.st.del.length + " station(s) gesloten", D.sp.add.length && D.sp.add.length + " nieuw spoor"].filter(Boolean);
  const emb = { title: "🚦 Vandaag gaat de nieuwe dienstregeling in", color: 0x23a55a, description: "**" + (X.n || "Nieuwe dienstregeling") + "**" + (X.nf && X.nf !== X.n ? " · " + X.nf : "") + "\n" + hsDayTx(X.d) + "\n\n" + (sum.length ? sum.map((x) => "• " + x).join("\n") : "Geen verschillen met de vorige dienstregeling."), fields: (check ? [{ name: "Wissel", value: check }] : []).concat(hsFields(D, cur, conc).slice(0, 3)), footer: { text: "HS Net · CFH Net" }, timestamp: new Date().toISOString() };
  return emb;
}

/* proefwissel: alles nalopen wat vannacht nodig is, op een kopie; er wordt niets opgeslagen of gepost */
async function hsWisselProef(env) {
  const R = [], add = (ok, t) => R.push((ok === true ? "✅ " : ok === false ? "⛔ " : "⚠️ ") + t);
  const net = env.HS_KV ? JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") : null, X = net && net.nx, today = hsToday();
  if (!net) return [{ title: "🧪 Proefwissel", color: 0xf23f43, description: "⛔ HS Net kon niet gelezen worden." }];
  if (!X || !X.d) return [{ title: "🧪 Proefwissel", color: 0x8b8d8f, description: "Er staat geen concept-dienstregeling klaar, dus er is niets te wisselen." }];
  /* 1 planning */
  const at = Date.parse(X.d + "T00:01:00+01:00"), hrs = (at - Date.now()) / 36e5;
  add(true, "Concept **" + (X.n || "zonder naam") + "** staat klaar, ingangsdatum " + hsDayTx(X.d));
  add(X.d > today ? true : null, X.d > today ? "Wissel gepland om 00:01 (<t:" + Math.round(at / 1000) + ":R>)" : "De datum is al bereikt: de wissel gebeurt bij de volgende nachtelijke controle of het eerste bezoek");
  /* 2 opslag */
  let kvOk = false; try { const v = String(Date.now()); await env.HS_KV.put("hsproef", v, { expirationTtl: 300 }); kvOk = (await env.HS_KV.get("hsproef")) === v; } catch (e) {}
  add(kvOk, kvOk ? "Opslag (Cloudflare KV) schrijven en lezen werkt" : "Opslag kon niet beschreven of gelezen worden");
  add(!(await env.HS_KV.get("dc:nxsein:" + X.d)), (await env.HS_KV.get("dc:nxsein:" + X.d)) ? "Het sein voor deze datum is al eens verstuurd en komt niet nog een keer" : "Het sein voor deze datum is nog niet verstuurd");
  /* 3 de wissel zelf, op een kopie */
  let conc = null; try { conc = { st: nxApplyW(net.st || [], X.dst), sp: nxApplyW(net.sp || [], X.dsp), ln: X.ln || [], wp: net.wp }; add(true, "Concept toepassen lukt: " + conc.ln.length + " lijnen, " + conc.st.length + " stations, " + conc.sp.length + " spoorstukken"); } catch (e) { add(false, "Concept toepassen gaf een fout: " + String(e.message || e).slice(0, 150)); }
  const cfg = net.cfg || {}, yr = cfg.drf ? new Date(Date.parse(cfg.drf + "T12:00:00Z") + 30 * 864e5).getUTCFullYear() : new Date(Date.parse(X.d + "T12:00:00Z") - 864e5).getUTCFullYear();
  add(true, "Huidige dienstregeling gaat naar het archief als **" + (cfg.drn || "Dienstregeling " + yr) + "** (" + (net.ln || []).length + " lijnen)");
  /* 4 controle en rekenmotor op het nieuwe net */
  if (conc) { const C = hsCheck(conc, ""), e = C.filter((x) => x.lv === "err").length, w = C.filter((x) => x.lv === "warn").length; add(e ? null : true, "Netcontrole concept: " + e + " fout(en), " + w + " waarschuwing(en)" + (e ? " (zie `/controleer`)" : ""));
    const M = await hsMotor(env); if (M) { try { const N2 = Object.assign({}, net, { st: conc.st, sp: conc.sp, ln: conc.ln, nx: null }); M.net = N2; let n = 0, l = 0;
      hsAms(M, () => { const d = new Date(Date.parse(X.d + "T12:00:00Z")); M.H.lines().forEach((x) => { if (x.sx || x.bus) return; const k = M.H.trips(x, d).length; if (k) { n += k; l++; } }); });
      add(n > 0 ? true : false, "Rekenmotor: op " + hsDayTx(X.d) + " rijden " + n + " ritten op " + l + " lijnen"); } catch (e) { add(false, "Rekenmotor gaf een fout: " + String(e.message || e).slice(0, 150)); } } else add(null, "Rekenmotor niet geladen in de Worker"); }
  /* 5 Discord */
  const ch = String(env.DISCORD_INFO_CHANNEL_ID || env.DISCORD_CHANNEL_ID || "").trim();
  if (!env.DISCORD_BOT_TOKEN || !ch) add(false, "Discord-bot of kanaal niet ingesteld: het sein kan niet verstuurd worden");
  else { let ok = false; try { const r2 = await xf(DC_API + "/channels/" + ch, { headers: dcBot(env) }); ok = r2.ok; } catch (e) {} add(ok, ok ? "De bot kan het infokanaal bereiken voor het sein" : "De bot kan het infokanaal niet bereiken (rechten?)"); }
  const bad = R.some((x) => x.startsWith("⛔")), warn = R.some((x) => x.startsWith("⚠️"));
  const res = { title: "🧪 Proefwissel " + (bad ? "· er gaat iets mis" : warn ? "· werkt, met opmerkingen" : "· alles klaar"), color: bad ? 0xf23f43 : warn ? 0xf0b232 : 0x23a55a, description: R.join("\n") + "\n\nEr is niets veranderd of verstuurd: dit was een proef.", footer: { text: "Hieronder: zo ziet het sein eruit" } };
  const prev = hsSeinEmbed(net, "✅ Automatisch ingevoerd om 00:01\n✅ Vorige dienstregeling gearchiveerd\n✅ " + (conc ? conc.ln.length + " lijnen en " + conc.st.length + " stations actief" : "…"));
  prev.title = "🧪 PROEF · " + prev.title;
  return [res, prev];
}

/* ================= /controleer: HS Net nakijken (huidige en concept-dienstregeling, elk met hun eigen stations en spoor) =================
   Zelfde regels als de controle in HS Net, iets eenvoudiger: welk spoor de trein kiest, is hier de kortste route die hij mag rijden.
   Spanning en beveiliging per treinsoort: dezelfde waarden als HS.net.TYPES in hs-net.js (pas ze samen aan). */
const HS_TY = {
  icng: { e: ["25", "3"], p: ["hcts", "htc"] }, icng8: { e: ["25", "3"], p: ["hcts", "htc"] }, tgvr: { e: ["25", "3"], p: ["hcts", "htc"] }, tgvd: { e: ["25", "3"], p: ["hcts", "htc"] },
  nimbus: { e: ["25", "3"], p: ["hcts", "htc"] }, icmm: { e: ["3"], p: ["htc"] }, mr08: { e: ["25", "3"], p: ["hcts", "htc"] }, mr80: { e: ["3"], p: ["hcts", "htc"], nohsl: 1 },
  slt: { e: ["25", "3"], p: ["htc"], nohsl: 1 }, sng: { e: ["25", "3"], p: ["htc"], nohsl: 1 }, flirt: { e: ["25", "3"], p: ["htc"], nohsl: 1 },
  gtw26: { e: ["0", "25", "3"], p: ["htc"], nohsl: 1 }, gtw28: { e: ["0", "25", "3"], p: ["htc"], nohsl: 1 }, wink: { e: ["0", "25", "3"], p: ["htc"], nohsl: 1 },
};
function hsCheck(V, tag) {
  const R = [], add = (lv, t) => R.push({ lv, t });
  const st = {}; (V.st || []).forEach((s) => { if (s && s.id) st[s.id] = s; }); (V.wp || []).forEach((w) => { if (w && w.id) st[w.id] = Object.assign({ wp: 1 }, w); });
  const nm = (id) => (st[id] ? st[id].n || st[id].nf || (st[id].wp ? "spoorpunt" : id) : "“" + id + "”");
  const lnm = (l) => ((l.cat || "") + " " + (l.nr || "")).trim() + (l.n ? " " + l.n : "");
  const adj = {};
  (V.sp || []).forEach((g) => { if (!g) return; if (!st[g.a] || !st[g.b]) { add("err", "Spoorstuk " + nm(g.a) + " – " + nm(g.b) + ": eindpunt bestaat niet meer"); return; }
    const e = g.e || (g.t === "hsl" ? "25" : "3"), p = g.p || (g.t === "hsl" ? "hcts" : "htc"), x = { e, p, h: g.t === "hsl" };
    (adj[g.a] = adj[g.a] || []).push([g.b, x]); (adj[g.b] = adj[g.b] || []).push([g.a, x]); });
  /* is er een route van a naar b over spoor dat mag (ok(x) per spoorstuk)? */
  const path = (a, b, ok) => { if (a === b) return true; const seen = { [a]: 1 }, q = [a];
    while (q.length) { const c = q.shift(); for (const [n, x] of adj[c] || []) { if (seen[n] || !ok(x)) continue; if (n === b) return true; seen[n] = 1; if (!st[n] || st[n].wp || n === b) q.push(n); else q.push(n); } } return false; };
  const tyOf = (l, mt) => { const A = HS_TY[mt || l.mt], B = !mt && l.mt2 && HS_TY[l.mt2]; if (!A) return null; if (!B) return A;
    return { e: A.e.filter((v) => B.e.includes(v)), p: A.p.filter((v) => B.p.includes(v)), nohsl: A.nohsl || B.nohsl }; };
  const legs = (l, S, mt) => { const T = tyOf(l, mt), name = lnm(l);
    for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i];
      if (!path(a, b, () => true)) { add("err", name + tag + ": geen spoor tussen " + nm(a) + " en " + nm(b)); continue; }
      if (!T) continue;
      if (path(a, b, (x) => T.e.includes(x.e) && T.p.includes(x.p) && !(T.nohsl && x.h))) continue;
      if (T.nohsl && path(a, b, (x) => x.h || (T.e.includes(x.e) && T.p.includes(x.p)))) { add("warn", name + tag + ": mag niet op de HSL tussen " + nm(a) + " en " + nm(b) + "; de lijn wordt daar geknipt"); continue; }
      add("err", name + tag + ": de trein kan niet rijden tussen " + nm(a) + " en " + nm(b) + " (spanning of beveiliging past niet)"); } };
  const used = {};
  (V.ln || []).forEach((l) => { if (!l) return; const name = lnm(l), S = (l.stops || []).map((x) => x && x.s).filter(Boolean);
    if (S.length < 2) { add("err", name + tag + ": minder dan 2 haltes"); return; }
    const miss = S.filter((id) => !st[id]); if (miss.length) { add("err", name + tag + ": halte bestaat niet meer (" + miss.length + "×)"); return; }
    S.forEach((id) => { used[id] = 1; });
    legs(l, S);
    if (!l.tt || (!l.tt.wk && !l.tt.we)) add("warn", name + tag + ": geen dienstregeling (rijdt nooit)");
    [l.vl].concat(l.vlx || []).forEach((v, k) => { if (!v || !v.at || !v.stops || !v.stops.length) return; if (!S.slice(1, -1).includes(v.at)) { add("err", name + tag + ": tak " + (k + 1) + " splitst op een station dat niet op de lijn ligt"); return; }
      const W = [v.at].concat(v.stops.map((y) => y && y.s).filter(Boolean)); const m2 = W.filter((id) => !st[id]); if (m2.length) { add("err", name + tag + ": tak " + (k + 1) + ": halte bestaat niet meer"); return; }
      W.forEach((id) => { used[id] = 1; }); legs(l, W, k ? v.mt || l.mt2 || l.mt : l.mt2 || l.mt); }); });
  const codes = {}; (V.st || []).forEach((s) => { if (s && s.c) (codes[s.c.toUpperCase()] = codes[s.c.toUpperCase()] || []).push(s.n || s.id); });
  Object.keys(codes).forEach((c) => { if (codes[c].length > 1) add("warn", "Stationscode " + c + " komt " + codes[c].length + "× voor (" + codes[c].slice(0, 3).join(", ") + ")"); });
  const idle = (V.st || []).filter((s) => s && !s.ext && !used[s.id]); if (idle.length) add("info", idle.length + " station(s) zonder treinen" + tag + ": " + idle.slice(0, 6).map((s) => s.n).join(", ") + (idle.length > 6 ? "…" : ""));
  return R;
}
function hsCheckEmbeds(net, opt) {
  const out = [], X = net.nx, cur = { st: net.st, sp: net.sp, ln: net.ln, wp: net.wp };
  const conc = X ? { st: nxApplyW(net.st || [], X.dst), sp: nxApplyW(net.sp || [], X.dsp), ln: X.ln || [], wp: net.wp } : null;
  const one = (title, V, extra) => { const R = hsCheck(V, ""), e = R.filter((x) => x.lv === "err"), w = R.filter((x) => x.lv === "warn"), i = R.filter((x) => x.lv === "info");
    const list = (a, ic) => a.slice(0, 12).map((x) => ic + " " + x.t).join("\n") + (a.length > 12 ? "\n… en nog " + (a.length - 12) : "");
    const f = []; if (e.length) f.push({ name: "Fouten (" + e.length + ")", value: list(e, "⛔").slice(0, 1020) }); if (w.length) f.push({ name: "Waarschuwingen (" + w.length + ")", value: list(w, "⚠️").slice(0, 1020) }); if (i.length) f.push({ name: "Ter info", value: list(i, "ℹ️").slice(0, 1020) });
    return { title, color: e.length ? 0xf23f43 : w.length ? 0xf0b232 : 0x23a55a, description: (e.length || w.length ? e.length + " fout(en), " + w.length + " waarschuwing(en)." : "✅ Geen fouten of waarschuwingen.") + "\n" + (V.ln || []).length + " lijnen · " + (V.st || []).length + " stations · " + (V.sp || []).length + " spoorstukken" + (extra ? "\n" + extra : ""), fields: f }; };
  if (opt !== "concept") out.push(one("🩺 Huidige dienstregeling", cur));
  if (opt !== "huidig") { if (conc) out.push(one("🩺 Concept: " + (X.n || "nieuwe dienstregeling"), conc, "Gaat in op " + hsDayTx(X.d) + ".")); else if (opt === "concept") out.push({ title: "Geen concept-dienstregeling", color: 0x8b8d8f, description: "Er staat nu geen toekomstige dienstregeling klaar in HS Net." }); }
  /* materieel: depot moet in de huidige of in de concept-versie bestaan */
  const ids = {}; (net.st || []).concat(conc ? conc.st : []).forEach((s) => { if (s) ids[s.id] = 1; }); (net.wp || []).forEach((w) => { if (w) ids[w.id] = 1; });
  const badDp = (net.fl || []).filter((f) => f && f.dp && !ids[f.dp]); if (badDp.length && out.length) { const o = out[0]; o.fields = (o.fields || []).concat([{ name: "Materieel", value: "⚠️ " + badDp.length + " treinstel(len) met een depot dat niet meer bestaat: " + badDp.slice(0, 6).map((f) => f.nr).join(", ") }]); }
  out[out.length - 1].footer = { text: "HS Net · gecontroleerd " + new Date().toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) };
  return out;
}

/* ================= dienstregelingswissel: om middernacht het concept echt invoeren, de oude dienstregeling archiveren, sein geven ================= */
async function hsArchive(env, old, until) {
  if (!env.HS_KV || !old) return;
  const prevDay = new Date(Date.parse(until + "T12:00:00Z") - 864e5).toISOString().slice(0, 10), cfg = old.cfg || {};
  const id = ((cfg.drf || "") + "-" + prevDay).replace(/^-/, "tot-");
  let list = []; try { list = JSON.parse((await env.HS_KV.get("hsarch")) || "[]"); } catch (e) {}
  if (list.some((x) => x.id === id)) return;
  /* zonder eigen naam: "Dienstregeling 2026", naar het jaar waarin hij (grotendeels) gold */
  const yr = cfg.drf ? new Date(Date.parse(cfg.drf + "T12:00:00Z") + 30 * 864e5).getUTCFullYear() : prevDay.slice(0, 4);
  const a = { id, n: cfg.drn || "Dienstregeling " + yr, nf: cfg.drnf || (cfg.drn ? cfg.drn : "Horaire " + yr), from: cfg.drf || "", until: prevDay, t: Date.now(),
    st: old.st || [], sp: old.sp || [], ln: old.ln || [], wp: old.wp || [], poi: old.poi || [], cfg: { scale: cfg.scale } };
  await env.HS_KV.put("hsarch:" + id, JSON.stringify(a));
  list.unshift({ id, n: a.n, nf: a.nf, from: a.from, until: a.until, lijnen: a.ln.length, stations: a.st.length });
  await env.HS_KV.put("hsarch", JSON.stringify(list.slice(0, 50)));
}
async function hsNxWissel(env) {
  try { await hsNxWissel0(env); } catch (e) {
    /* mislukt: meteen melden in het systeemkanaal, zodat het niet onopgemerkt blijft (de volgende nacht of het eerste bezoek probeert opnieuw) */
    const ch = String(env.DISCORD_CHANNEL_ID || env.DISCORD_INFO_CHANNEL_ID || "").trim();
    if (ch && env.DISCORD_BOT_TOKEN) await xf(DC_API + "/channels/" + ch + "/messages", { method: "POST", headers: dcBot(env), body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title: "⛔ Dienstregelingswissel mislukt", color: 0xf23f43, description: "De automatische wissel gaf een fout: `" + String(e && e.message || e).slice(0, 300) + "`\nHij wordt opnieuw geprobeerd bij het volgende bezoek of de volgende nacht. Controleer met `/wissel`.", timestamp: new Date().toISOString() }] }) }).catch(() => {});
  }
}
async function hsNxWissel0(env) {
  if (!env.HS_KV) return;
  const old = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null"), X = old && old.nx;
  if (!X || !X.d || X.d > hsToday()) return;
  if (await env.HS_KV.get("hsnx-lock:" + X.d)) return; await env.HS_KV.put("hsnx-lock:" + X.d, "1", { expirationTtl: 120 }); // twee tegelijk (nacht en bezoek): één wint
  await hsArchive(env, old, X.d);
  const net = Object.assign({}, old, { rev: Date.now().toString(36), t: Date.now(), ln: X.ln || [], sp: nxApplyW(old.sp || [], X.dsp), st: nxApplyW(old.st || [], X.dst),
    cfg: Object.assign({}, old.cfg || {}, { drn: X.n || "Dienstregeling " + new Date(Date.parse(X.d + "T12:00:00Z") + 30 * 864e5).getUTCFullYear(), drnf: X.nf || (X.n ? "" : "Horaire " + new Date(Date.parse(X.d + "T12:00:00Z") + 30 * 864e5).getUTCFullYear()), drf: X.d }) });
  delete net.nx; try { globalThis.HS.net.fix(net); } catch (e) { /* de wissel gaat altijd door */ }
  await env.HS_KV.put("hsnet-prev", JSON.stringify(old));
  await env.HS_KV.put("hsnet-v1", JSON.stringify(net));
  await env.HS_KV.put("hswissel", JSON.stringify({ d: X.d, n: X.n || "", t: Date.now(), rev: net.rev }));
  /* nalopen wat er echt is opgeslagen, en dat meesturen met het sein */
  const chk = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") || {}, al = JSON.parse((await env.HS_KV.get("hsarch")) || "[]");
  const ok = [[!chk.nx && chk.cfg && chk.cfg.drf === X.d, "Automatisch ingevoerd om " + new Date(Date.now()).toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" })],
    [al.some((a) => a.until && a.until < X.d), "Vorige dienstregeling gearchiveerd" + (al[0] ? " (" + al[0].n + ")" : "")],
    [(chk.ln || []).length === (X.ln || []).length, (chk.ln || []).length + " lijnen en " + (chk.st || []).length + " stations actief"]];
  await hsNxSein(env, old, net, ok.map((x) => (x[0] ? "✅ " : "⚠️ ") + x[1]).join("\n"));
}
async function hsWisselEmbed(env) {
  const net = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null") || { st: [], ln: [], cfg: {} }, cfg = net.cfg || {}, X = net.nx, today = hsToday();
  let W = null, list = []; try { W = JSON.parse((await env.HS_KV.get("hswissel")) || "null"); list = JSON.parse((await env.HS_KV.get("hsarch")) || "[]"); } catch (e) {}
  const f = [{ name: "Geldt nu", value: (cfg.drn ? "**" + cfg.drn + "**" : "De huidige dienstregeling") + (cfg.drf ? "\nsinds " + hsDayTx(cfg.drf) : "") + "\n" + (net.ln || []).length + " lijnen · " + (net.st || []).length + " stations", inline: true }];
  let color = 0x23a55a, desc;
  if (X) {
    const days = Math.round((Date.parse(X.d + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 864e5);
    const D = hsDiff(hsView(net), hsView(net, 1));
    f.push({ name: "Komt eraan", value: "**" + (X.n || "Nieuwe dienstregeling") + "**\n" + hsDayTx(X.d) + "\n" + (days > 0 ? "over " + days + " dag" + (days === 1 ? "" : "en") : "vandaag"), inline: true });
    const ch = [D.ln.add.length && "➕ " + D.ln.add.length + " nieuwe lijn(en)", D.ln.chg.length && "✏️ " + D.ln.chg.length + " lijn(en) anders", D.ln.del.length && "➖ " + D.ln.del.length + " lijn(en) vervallen", D.st.add.length && "➕ " + D.st.add.length + " nieuw(e) station(s)", D.st.del.length && "➖ " + D.st.del.length + " station(s) gesloten", D.sp.add.length && "🛤️ " + D.sp.add.length + " nieuw spoor"].filter(Boolean);
    f.push({ name: "Wat verandert", value: ch.length ? ch.join("\n") : "Geen verschillen", inline: false });
    if (days <= 0) { color = 0xf23f43; desc = "⚠️ De ingangsdatum is bereikt, maar de wissel is nog niet doorgevoerd. Hij gebeurt bij de volgende nachtelijke controle of het eerste bezoek."; }
    else desc = "De wissel gebeurt vanzelf in de nacht van " + hsDayTx(X.d) + " om 00:01: het concept wordt de echte dienstregeling, de huidige gaat naar het archief en er komt een sein in Discord.";
  } else if (W && W.d) {
    const sein = !!(await env.HS_KV.get("dc:nxsein:" + W.d)), arch = list.some((a) => a.until && a.until < W.d);
    desc = "Laatste wissel: **" + (W.n || "nieuwe dienstregeling") + "** op " + hsDayTx(W.d) + ".";
    f.push({ name: "Gelukt?", value: [(cfg.drf === W.d ? "✅" : "⚠️") + " nieuwe dienstregeling geldt", (arch ? "✅" : "⚠️") + " oude dienstregeling gearchiveerd", (sein ? "✅" : "⚠️") + " sein in Discord"].join("\n"), inline: true });
    if (!(cfg.drf === W.d && arch && sein)) color = 0xf0b232;
  } else desc = "Er staat geen nieuwe dienstregeling klaar.";
  if (list.length) f.push({ name: "Archief", value: list.slice(0, 5).map((a) => "• " + a.n + (a.from ? " (" + a.from + " – " + a.until + ")" : " (tot " + a.until + ")")).join("\n").slice(0, 1000), inline: false });
  return { title: "🔁 Dienstregelingswissel", color, description: desc, fields: f, footer: { text: "HS Net · CFH" }, timestamp: new Date().toISOString() };
}

/* ================= HS-rekenmotor in de Worker (hs-net.js, meegebundeld): /hs en /ochtend =================
   De motor rekent met "lokale" tijd; de Worker draait in UTC. Daarom rekent hij hier in Amsterdamse kloktijd alsof het UTC is
   (Date.now even verschoven) en tonen we de uitkomst met getUTCHours. */
/* Nachtonderbreking uit HS Net (net.nb en bijzondere dagen "geen treinen" met een tijdvak): bij het opslaan los in KV "hsnb" (klein),
   en per Worker-proces 60 s onthouden, zodat ?hsstatus niet elke keer het hele net hoeft te lezen. */
let NBC = null;
async function nbBewaar(env, net) { const v = { nb: globalThis.HS.net.nbList(net) }; NBC = { t: Date.now(), v }; await env.HS_KV.put("hsnb", JSON.stringify(v)); }
async function nbStatus(env) {
  if (!NBC || Date.now() - NBC.t > 6e4) { let v = JSON.parse((await env.HS_KV.get("hsnb")) || "null");
    if (!v) { const n = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null"); if (!n) { NBC = { t: Date.now(), v: { nb: [] } }; return null; } await nbBewaar(env, n); } else NBC = { t: Date.now(), v }; }
  if (!NBC.v.nb.length) return null;
  const H = globalThis.HS.net, off = amsOff(Date.now()), now = Date.now() + off, w = H.nbNow(now, { nb: NBC.v.nb }); if (!w) return null; // kloktijd van Amsterdam, zie hsAms
  const ut = (x) => { const t = x - off; return x - amsOff(t); }, tx = (l) => H.nbHd(w, l) + ". " + H.nbTx(w, l, now);
  return { type: "nacht", nl: tx("nl"), fr: tx("fr"), de: tx("de"), ...(w.k === "o" ? { ond: 1 } : {}), dis: [], ln: [], hsl: [], from: ut(w.from), until: ut(w.to), t: ut(w.from), auto: 1 };
}
function amsOff(t) { const s = new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/Amsterdam" }); return Date.parse(s.replace(" ", "T") + "Z") - Math.floor(t / 1000) * 1000; }
async function hsMotor(env) {
  const H = globalThis.HS && globalThis.HS.net; if (!H || !env.HS_KV) return null;
  const net = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null"); if (!net) return null;
  let stat = null; try { stat = (await mlStatus(env)).status; } catch (e) {}
  return { H, net, stat };
}
function hsAms(M, fn) { const real = Date.now, off = amsOff(real()); Date.now = () => real() + off; try { M.H.setDis(M.stat && M.stat.type && (M.stat.type !== "operationeel" || M.stat.meer) ? M.stat : null); M.H.use(M.net); return fn(off); } finally { Date.now = real; } }
const hhmm = (t) => { const d = new Date(t); return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };
const HS_LOGO = "https://mister-yoshi.github.io/images/icon-192.png";
async function hsVertrekEmbed(env, sid) {
  const M = await hsMotor(env); if (!M) return { title: "HS Net niet beschikbaar", color: 0x8b8d8f, description: "De HS-rekenmotor of het net kon niet geladen worden." };
  return hsAms(M, (off) => {
    const H = M.H; let s = H.st(sid);
    if (!s) { const v = String(sid).toLowerCase(); s = (M.net.st || []).find((x) => x && ((x.n || "").toLowerCase() === v || (x.c || "").toLowerCase() === v)) || null; }
    if (!s) return { title: "Station niet gevonden", color: 0x8b8d8f, description: "Kies een HS-station uit de lijst." };
    const au = { name: "Hoggynesische Spoorwegen · Vertrek", icon_url: HS_LOGO };
    const q = H.nxSt ? H.nxSt(s.id) : null;
    if (q && q.kind === "new") return { author: au, title: "🚉 " + H.name(s, false), color: 0x8b8d8f, description: "🚧 Er rijden vanaf dit station nog geen treinen.\nPas vanaf **" + hsDayTx(q.d) + "**." };
    let D = []; try { D = H.departures(s.id, new Date(Date.now()), 24, {}); } catch (e) { D = []; }
    /* twee delen van één trein (takken) die samen vertrekken: één regel met beide bestemmingen */
    const G = [], seen = {}; D.forEach((e) => { const k = e.t + "|" + (e.line.of || e.line).id, ds = H.st(e.dest), nm = ds ? H.name(ds, false) : "?"; if (seen[k]) { if (!seen[k].names.includes(nm)) seen[k].names.push(nm); return; } e.names = [nm]; seen[k] = e; G.push(e); });
    D = G.slice(0, 9);
    const big = (id) => { const x = H.st(id); return x && (x.cap || x.intl || (x.sp || 0) >= 4); };
    const fields = D.map((e) => { const l = e.line.of || e.line, via = (e.via || []).filter(big).slice(0, 2).map((id) => H.name(H.st(id), false)), real = Math.round((e.t - off) / 1000);
      return { name: hhmm(e.pt || e.t) + (e.dl > 0 ? " +" + e.dl : "") + " · " + H.lab(l, false) + (e.bus ? " 🚌" : ""),
        value: (e.x ? "❌ ~~" + e.names.join(" / ") + "~~" : "→ **" + e.names.join(" / ") + "**") + (via.length ? "\n↳ via " + via.join(", ") : "") + "\n" + (e.tr ? "🛤️ spoor **" + e.tr + "** · " : "") + "<t:" + real + ":R>", inline: true }; });
    const stOn = M.stat && M.stat.type && M.stat.type !== "operationeel", L = DC_HS[stOn ? M.stat.type : "operationeel"] || ["⚠️ Storing", 0xf0b232];
    const info = [s.c ? "`" + s.c + "`" : "", (s.sp ? s.sp + " sporen" : ""), s.cap ? "hoofdstad" : "", s.intl ? "HS International" : ""].filter(Boolean).join(" · ");
    return { author: au, title: "🚉 " + H.name(s, false) + (s.nf && s.nf !== s.n ? " · " + s.nf : ""), color: stOn ? L[1] : 0x1f4e8c,
      description: (info ? info + "\n" : "") + (stOn ? "\n**" + L[0] + "**" + (M.stat.nl ? "\n" + String(M.stat.nl).slice(0, 300) : "") + "\n" : ""),
      fields: fields.length ? fields : [{ name: "Geen vertrekken", value: "Er vertrekken vandaag geen treinen meer van dit station." }],
      footer: { text: "HS-dienstregeling · geen live data" + (M.net.cfg && M.net.cfg.drn ? " · " + M.net.cfg.drn : ""), icon_url: HS_LOGO }, timestamp: new Date().toISOString() };
  });
}
async function hsVandaagEmbed(env) {
  const M = await hsMotor(env); if (!M) return { title: "HS Net niet beschikbaar", color: 0x8b8d8f };
  const now = Date.now(), today = hsToday(), net = M.net, cfg = net.cfg || {}, X = net.nx, f = [];
  const S = M.stat, sOk = !S || !S.type || S.type === "operationeel", L = DC_HS[sOk ? "operationeel" : S.type] || ["⚠️ Storing", 0xf0b232];
  const tm = (t) => "<t:" + Math.round(t / 1000) + ":t>";
  /* treinen van vandaag: aantal, eerste en laatste vertrek */
  let ritten = 0, lijnen = 0, first = null, last = null, off = 0;
  try { hsAms(M, (o) => { off = o; const d = new Date(Date.now()); M.H.lines().forEach((l) => { if (l.sx || l.bus) return; const T = M.H.trips(l, d); if (!T.length) return; ritten += T.length; lijnen++;
    T.forEach((t) => { const a = M.H.ms(t, t.stops[0].dep); if (first === null || a < first) first = a; if (last === null || a > last) last = a; }); }); }); } catch (e) {}
  f.push({ name: "🚦 Status", value: sOk ? "Alle treinen rijden volgens de dienstregeling." : "**" + L[0] + "**" + (S.nl ? "\n" + String(S.nl).slice(0, 300) : "") + (S.until ? "\nTot " + tm(S.until) : "") + ((S && S.meer) || []).filter((m) => !(m.from > now)).slice(0, 4).map((m) => "\n**" + (DC_HS[m.type] || L)[0] + "**" + (m.nl ? "\n" + String(m.nl).slice(0, 200) : "")).join(""), inline: false });
  f.push({ name: "🚆 Treinen vandaag", value: "**" + ritten + "** ritten op **" + lijnen + "** lijnen" + (first !== null ? "\nEerste trein " + tm(first - off) + " · laatste " + tm(last - off) : ""), inline: true });
  f.push({ name: "🗓️ Dienstregeling", value: "**" + (cfg.drn || "Huidige dienstregeling") + "**" + (cfg.drf ? "\nsinds " + hsDayTx(cfg.drf) : ""), inline: true });
  const end = Date.parse(today + "T23:59:59+01:00"), P = (net.plan || []).filter((p) => p && p.from < end && p.until > now).slice(0, 6);
  f.push({ name: "🚧 Gepland vandaag", value: P.length ? P.map((p) => ({ storing: "🔴", werkzaamheden: "🟠", staking: "🟣", info: "🔵" }[p.type] || "•") + " " + (p.nl || p.type).slice(0, 120) + "\n　" + tm(p.from) + " – " + tm(p.until)).join("\n").slice(0, 1000) : "Geen werkzaamheden of andere plannen.", inline: false });
  const C = (net.cal || []).find((c) => c && (c.d === today || (c.d2 && today > c.d && today <= c.d2)));
  if (C) f.push({ name: "🎉 Bijzondere dag", value: (C.n ? "**" + C.n + "**: " : "") + (C.t === "x" ? "er rijden geen treinen" : C.t === "we" ? "weekenddienst" : "werkdagdienst") + (C.x2 ? ", met extra treinen" : ""), inline: false });
  if (X && X.d) { const days = Math.round((Date.parse(X.d + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 864e5); if (days > 0) f.push({ name: "⏳ Volgende dienstregeling", value: "**" + (X.n || "Nieuwe dienstregeling") + "** over **" + days + "** dag" + (days === 1 ? "" : "en") + "\n" + hsDayTx(X.d), inline: false }); }
  const dag = new Date(now).toLocaleDateString("nl-NL", { timeZone: "Europe/Amsterdam", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const h = new Date(now + amsOff(now)).getUTCHours(), groet = h < 6 ? "🌙 Goedenacht" : h < 12 ? "☀️ Goedemorgen" : h < 18 ? "🌤️ Goedemiddag" : "🌆 Goedenavond";
  return { author: { name: "Hoggynesische Spoorwegen · Vandaag", icon_url: HS_LOGO }, title: groet, description: "Het HS-net op **" + dag + "**.", color: sOk ? 0x23a55a : L[1], fields: f, footer: { text: "HS · CFH", icon_url: HS_LOGO }, timestamp: new Date().toISOString() };
}

/* ================= HS-abonnementen =================
   KV: hsab:<nr> = { nr, naam, pid?, prod[], kl, van, tot, in, sec, t }   (pid = Personeel ID, alleen bij "pers")   (sec = toestelsleutel, alleen na koppelen)
       hsabk:<code> = nr (koppellink, 7 dagen, eenmalig)              hsab-seq = volgnummer
   Code in de Aztec: HSAB1.<nr>.<stap>.<mac>  (stap = 30 s, mac = HMAC-SHA256(sec, "HSAB1.<nr>.<stap>") eerste 12 bytes, base64url)
   Alleen een naam (of bijnaam): geen geboortedatum, foto of e-mail. */
const PERS_FN = ["mc", "co", "st", "vl", "bv", "kt", "ov"];
const ABPROD = ["pers", "vrij", "dalvrij", "wkvrij", "dal40", "wk40"];
const abB64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const abRand = (n) => abB64(crypto.getRandomValues(new Uint8Array(n)));
async function abMac(sec, msg) {
  const raw = Uint8Array.from(atob(sec.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return abB64(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg))).slice(0, 12));
}
/* daluren, weekend, feestdagen en geldigheid: dezelfde regels als de pagina's, uit hs-abo.js (meegebundeld als globalThis.HSABO).
   Bijzondere dagen uit HS Net (net.cal) tellen ook als dal. */
async function abCal(KV) { try { const n = JSON.parse((await KV.get("hsnet-v1")) || "null"); globalThis.HSABO.setCal((n && n.cal) || []); } catch (e) { globalThis.HSABO.setCal([]); } }
const abGeldig = (a, t) => globalThis.HSABO.geldig(a, t);
// pushmelding naar de telefoon(s) van de abonnementhouder; verlopen aanmeldingen gaan eruit
async function abPush(KV, a, soort, x) {
  const P = (a.push || []).slice(0, 3);
  if (!P.length) return 0;
  const tx = {
    in: ["Abonnement ingetrokken", "Abonnement retiré", "Je abonnement " + a.nr + " is ingetrokken. Neem contact op met HS-Personeel als dit niet klopt.", "Votre abonnement " + a.nr + " a été retiré. Contactez le personnel CFH en cas d’erreur.", "Abonnement entzogen", "Ihr Abonnement " + a.nr + " wurde entzogen. Wenden Sie sich an das HE-Personal, falls das nicht stimmt."],
    uit: ["Abonnement weer geldig", "Abonnement de nouveau valable", "Je abonnement " + a.nr + " is weer geldig.", "Votre abonnement " + a.nr + " est de nouveau valable.", "Abonnement wieder gültig", "Ihr Abonnement " + a.nr + " ist wieder gültig."],
    upd: ["Abonnement aangepast", "Abonnement modifié", "Je abonnement " + a.nr + " is bijgewerkt. Open Mijn HS voor de nieuwe gegevens.", "Votre abonnement " + a.nr + " a été mis à jour. Ouvrez Mon CFH pour les détails.", "Abonnement geändert", "Ihr Abonnement " + a.nr + " wurde aktualisiert. Öffnen Sie Meine HE für die neuen Angaben."],
    tk: ["Kaartje klaar", "Billet prêt", "Er staat een kaartje voor je klaar" + (x ? ": " + x : "") + ".", "Un billet vous attend" + (x ? " : " + x : "") + ".", "Fahrkarte bereit", "Eine Fahrkarte liegt für Sie bereit" + (x ? ": " + x : "") + "."],
  }[soort];
  const v = await vapidKeys(KV), gone = [];
  let ok = 0;
  await Promise.all(P.map(async (s) => {
    const nl = { title: "HS · " + tx[0], body: tx[2] }, fr = { title: "CFH · " + tx[1], body: tx[3] };
    const m = s.lang === "fr" ? fr : s.lang === "de" ? { title: "HE · " + tx[4], body: tx[5] } : s.lang === "both" ? { title: nl.title + " / " + tx[1], body: nl.body + "\n" + fr.body } : nl;
    try { const r = await pushOne(v, s, JSON.stringify({ ...m, tag: "hsab-" + soort + "-" + a.nr, url: "hs_abonnement.html" + (soort === "tk" ? "#tab=tk" : "") }));
      if (r === 404 || r === 410) gone.push(s.endpoint); else if (r >= 200 && r < 300) ok++; } catch (e) { /* volgende */ }
  }));
  if (gone.length) { a.push = (a.push || []).filter((s) => !gone.includes(s.endpoint)); await KV.put("hsab:" + a.nr, JSON.stringify(a)); }
  return ok;
}
/* ---------- meldingen aan de reiziger als HS-Personeel iets doet (tegoed, compensatie, UvB, melding, kaartje) ----------
   Elk ding van de reiziger (rekening, UvB, melding, Mijn HS-kaartje) bewaart zelf max. 3 pushadressen (o.push), net als abonnementen.
   Mijn HS meldt ze aan met het geheim dat alleen dat toestel heeft. M = { nl: [titel, tekst], fr: [...], de: [...] }. */
function rzPushSet(o, b) {
  const sub = b.sub || {}, ep = String(sub.endpoint || b.endpoint || "");
  if (!pushHostOk(ep)) return "endpoint";
  o.push = (o.push || []).filter((x) => x.endpoint !== ep);
  if (!b.uit) {
    const k = sub.keys || {};
    if (!k.p256dh || !k.auth || ub64u(k.p256dh).length !== 65 || ub64u(k.auth).length !== 16) return "keys";
    o.push.push({ endpoint: ep, p256dh: k.p256dh, auth: k.auth, lang: ["nl", "fr", "de", "both"].includes(b.lang) ? b.lang : "nl" });
    o.push = o.push.slice(-3);
  }
  if (!o.push.length) delete o.push;
  return "";
}
/* stuurt de melding; geeft true terug als o.push veranderd is (verlopen adressen weg), dan moet de aanroeper o opslaan */
async function rzPush(env, o, M, tag, url) {
  const P = (o && o.push || []).slice(0, 3); if (!P.length || !env.HS_KV) return false;
  let v; try { v = await vapidKeys(env.HS_KV); } catch (e) { return false; }
  const gone = [];
  await Promise.all(P.map(async (s) => {
    const nl = { title: "HS · " + M.nl[0], body: M.nl[1] }, fr = { title: "CFH · " + M.fr[0], body: M.fr[1] }, de = { title: "HE · " + M.de[0], body: M.de[1] };
    const m = s.lang === "fr" ? fr : s.lang === "de" ? de : s.lang === "both" ? { title: nl.title + " / " + M.fr[0], body: nl.body + "\n" + fr.body } : nl;
    try { const r = await pushOne(v, s, JSON.stringify({ ...m, tag, url })); if (r === 404 || r === 410) gone.push(s.endpoint); } catch (e) { /* volgende */ }
  }));
  if (!gone.length) return false;
  o.push = (o.push || []).filter((s) => !gone.includes(s.endpoint)); if (!o.push.length) delete o.push; return true;
}
const rzEur = (c) => "€ " + (c / 100).toFixed(2).replace(".", ","), rzKort = (t, n) => { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
/* Mijn HS: pushadres aan- of afmelden voor UvB's, meldingen en Mijn HS-kaartjes (elk met het eigen geheim van dat ding) */
async function rzDevPush(env, b) {
  const KV = env.HS_KV, res = [];
  for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 40)) {
    const k = it && it.k, id = String((it && (it.nr || it.id)) || ""), sec = String((it && it.sec) || "");
    const key = k === "uv" && /^HS-UVB-\d{4,6}$/.test(id) ? "hsuvb:" + id : k === "mld" && /^HS-MLD-\d{4,6}$/.test(id) ? "hsmld:" + id : k === "tk" && /^[A-Za-z0-9-]{4,40}$/.test(id) ? "tks:" + id : "";
    if (!key || !sec) { res.push({ k, id, ok: false }); continue; }
    const o = JSON.parse((await KV.get(key)) || "null");
    if (!o || o.sec !== sec) { res.push({ k, id, ok: false, error: "weg" }); continue; }
    const e = rzPushSet(o, b); if (e) return { ok: false, error: e };
    await KV.put(key, JSON.stringify(o), key.startsWith("tks:") ? { expirationTtl: 400 * 86400 } : undefined);
    res.push({ k, id, ok: true });
  }
  return { ok: true, items: res };
}
const abTkTx = (t) => { try { const o = JSON.parse(atob(t.replace(/-/g, "+").replace(/_/g, "/"))); const k = o.t || {}; return k.f && k.t ? String(k.f).slice(0, 30) + " → " + String(k.t).slice(0, 30) : ""; } catch (e) { return ""; } };
const abPub = (a) => ({ nr: a.nr, naam: a.naam, ...(a.pid ? { pid: a.pid } : {}), prod: a.prod, kl: a.kl, van: a.van, tot: a.tot, in: !!a.in, gekoppeld: !!a.sec, t: a.t });
async function hsAbo(req, env, q, out) {
  const KV = env.HS_KV;
  if (!KV) return out({ ok: false, error: "nokv" }, 500);
  const get = async (nr) => (/^HS-AB-\d{4,6}$/.test(nr || "") ? JSON.parse((await KV.get("hsab:" + nr)) || "null") : null);
  const body = async () => { try { return JSON.parse(await req.text()); } catch (e) { return null; } };
  await abCal(KV);
  // controleren met een gescande code (controleur): ?hsabc=<code>
  if (q.has("hsabc")) {
    const m = /^HSAB1\.(HS-AB-\d{4,6})\.(\d{1,12})\.([A-Za-z0-9_-]{16})$/.exec(q.get("hsabc") || "");
    if (!m) return out({ ok: false, error: "code" }, 400);
    const a = await get(m[1]), now = Date.now(), st = Math.floor(now / 30000), s0 = +m[2];
    if (!a || !a.sec) return out({ ok: false, error: "onbekend" });
    if (m[3] !== await abMac(a.sec, "HSAB1." + a.nr + "." + s0)) return out({ ok: false, error: "mac" });
    if (Math.abs(st - s0) > 2) return out({ ok: false, error: "oud", pass: abPub(a), leeftijd: Math.round((now - s0 * 30000) / 1000) });
    const ob = await ovbFind(env, a.naam); if (ob) return out({ ok: true, pass: abPub(a), nu: false, ovb: ovbPub(ob), code: s0 * 30000 });
    return out({ ok: true, pass: abPub(a), nu: abGeldig(a, now), code: s0 * 30000 });
  }
  if (req.method !== "POST") return out({ ok: false }, 405);
  const b = await body();
  if (!b) return out({ ok: false, error: "json" }, 400);
  // koppellink openen op het toestel van de houder: eenmalig, geeft de toestelsleutel
  if (q.has("hsabk")) {
    const code = String(b.k || "");
    if (!/^[A-Za-z0-9_-]{20,40}$/.test(code)) return out({ ok: false, error: "code" }, 400);
    const nr = await KV.get("hsabk:" + code), a = nr && (await get(nr));
    if (!a || a.kc !== code) return out({ ok: false, error: "verlopen" });
    a.sec = abRand(32); delete a.kc; a.tk = Date.now();
    await KV.put("hsab:" + a.nr, JSON.stringify(a)); await KV.delete("hsabk:" + code);
    return out({ ok: true, sec: a.sec, pass: abPub(a) });
  }
  // houder ververst zijn pas (bewijst met de toestelsleutel): nieuwe gegevens, ingetrokken of ontkoppeld
  if (q.has("hsabs")) {
    const a = await get(b.nr), st = +b.s;
    if (!a) return out({ ok: false, error: "weg" });
    if (!a.sec || Math.abs(Math.floor(Date.now() / 30000) - st) > 4 || b.m !== await abMac(a.sec, "HSAB1." + a.nr + "." + st)) return out({ ok: false, error: "ontkoppeld" });
    let cal = []; try { const n = JSON.parse((await KV.get("hsnet-v1")) || "null"); cal = ((n && n.cal) || []).map((c) => ({ d: c.d, d2: c.d2 || "", n: c.n || "" })); } catch (e) {}
    const tk = JSON.parse((await KV.get("hsabtk:" + a.nr)) || "[]").map((x) => (x.c ? { id: x.id, c: x.c } : { id: x.id, s: x.s }));
    const ob = await ovbFind(env, a.naam);
    return out({ ok: true, pass: abPub(a), nu: ob ? false : abGeldig(a, Date.now()), ovb: ob ? ovbPub(ob) : null, cal, tk, push: (a.push || []).map((x) => x.endpoint) });
  }
  // houder zet pushmeldingen aan of uit voor dit abonnement (zelfde bewijs als ?hsabs)
  if (q.has("hsabp")) {
    const a = await get(b.nr), st = +b.s;
    if (!a) return out({ ok: false, error: "weg" });
    if (!a.sec || Math.abs(Math.floor(Date.now() / 30000) - st) > 4 || b.m !== await abMac(a.sec, "HSAB1." + a.nr + "." + st)) return out({ ok: false, error: "ontkoppeld" });
    const sub = b.sub || {}, ep = String(sub.endpoint || b.endpoint || "");
    if (!pushHostOk(ep)) return out({ ok: false, error: "endpoint" }, 400);
    a.push = (a.push || []).filter((x) => x.endpoint !== ep);
    if (!b.uit) {
      const k = sub.keys || {};
      if (!k.p256dh || !k.auth || ub64u(k.p256dh).length !== 65 || ub64u(k.auth).length !== 16) return out({ ok: false, error: "keys" }, 400);
      a.push.push({ endpoint: ep, p256dh: k.p256dh, auth: k.auth, lang: ["nl", "fr", "de", "both"].includes(b.lang) ? b.lang : "nl" });
      a.push = a.push.slice(-3);
    }
    await KV.put("hsab:" + a.nr, JSON.stringify(a));
    return out({ ok: true, n: a.push.length });
  }
  // beheer: alleen met HS-Diensten-toegang
  const code = env.DIENSTEN_CODE;
  if (!code) return out({ ok: false, error: "nocode" }, 500);
  { const _m = await staffSes(env, b.token); if (!_m) return out({ ok: false, error: "token" }, 401); if (!can(await perms(env, _m), "*")) return out({ ok: false, error: "rol" }, 403); } // abonnementen: alleen de beheerder
  const list = async () => { const r = await KV.list({ prefix: "hsab:" }), A = []; for (const k of r.keys) { const a = JSON.parse((await KV.get(k.name)) || "null"); if (a) A.push(abPub(a)); } return A.sort((x, y) => x.nr.localeCompare(y.nr)); };
  const link = async (a) => { if (a.kc) await KV.delete("hsabk:" + a.kc); a.kc = abRand(18); delete a.sec; delete a.push; await KV.put("hsabk:" + a.kc, a.nr, { expirationTtl: 7 * 86400 }); return a.kc; };
  const ymd = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "");
  if (b.op === "list") return out({ ok: true, list: await list() });
  if (b.op === "save") {
    const naam = String(b.naam || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40);
    const prod = [...new Set((b.prod || []).filter((x) => ABPROD.includes(x)))];
    if (!naam) return out({ ok: false, error: "naam" }, 400);
    if (!prod.length) return out({ ok: false, error: "prod" }, 400);
    { const ob = await ovbFind(env, naam); if (ob) return out({ ok: false, error: "ovb", ovb: ovbPub(ob) }, 409); } // OV-verbod op deze naam
    const van = ymd(b.van), tot = ymd(b.tot);
    if (!van || !tot || tot < van) return out({ ok: false, error: "periode" }, 400);
    let a = b.nr ? await get(b.nr) : null, kc = "";
    if (b.nr && !a) return out({ ok: false, error: "weg" }, 404);
    if (!a) { const n = await vrijNr(env, "hsab-seq", "hsab:HS-AB-"); a = { nr: "HS-AB-" + String(n).padStart(4, "0"), t: Date.now() }; }
    const pid = String(b.pid || "").trim().toUpperCase();
    if (pid && !/^[A-Z0-9-]{1,12}$/.test(pid)) return out({ ok: false, error: "pid" }, 400);
    if (pid && prod.includes("pers")) { const r = await KV.list({ prefix: "hsab:" }); for (const k of r.keys) { const o = JSON.parse((await KV.get(k.name)) || "null"); if (o && o.pid === pid && o.nr !== a.nr) return out({ ok: false, error: "piddub" }, 409); } }
    Object.assign(a, { naam, prod, kl: b.kl === 1 ? 1 : 2, van, tot });
    if (pid && prod.includes("pers")) a.pid = pid; else delete a.pid;
    if (!a.sec && !a.kc) kc = await link(a);
    await KV.put("hsab:" + a.nr, JSON.stringify(a));
    if (b.nr && a.sec) await abPush(KV, a, "upd");
    return out({ ok: true, pass: abPub(a), k: kc });
  }
  const a = await get(b.nr);
  if (!a) return out({ ok: false, error: "weg" }, 404);
  if (b.op === "link") { const kc = await link(a); await KV.put("hsab:" + a.nr, JSON.stringify(a)); return out({ ok: true, k: kc, pass: abPub(a) }); }
  if (b.op === "intrek") { const was = !!a.in; a.in = !!b.in; await KV.put("hsab:" + a.nr, JSON.stringify(a)); if (was !== a.in && a.sec) await abPush(KV, a, a.in ? "in" : "uit"); return out({ ok: true, pass: abPub(a) }); }
  // kaartje naar de abonnementhouder: komt bij de volgende verversing vanzelf in zijn Mijn HS (max. 20, oudste eruit)
  if (b.op === "tk") { const t = String(b.t || ""); if (!/^[A-Za-z0-9_-]{20,8000}$/.test(t)) return out({ ok: false, error: "tk" }, 400);
    const c = abRand(18); if (!(await tkObj(t))) return out({ ok: false, error: "tk" }, 400);
    await KV.put("tkc:" + c, JSON.stringify({ o: t, made: Date.now() }), { expirationTtl: 60 * 86400 });
    const L = JSON.parse((await KV.get("hsabtk:" + a.nr)) || "[]"); L.push({ id: abRand(9), c, t: Date.now() }); await KV.put("hsabtk:" + a.nr, JSON.stringify(L.slice(-20)), { expirationTtl: 90 * 86400 });
    const ps = a.sec ? await abPush(KV, a, "tk", abTkTx(t)) : 0;
    return out({ ok: true, naam: a.naam, push: ps }); }
  if (b.op === "del") { if (a.kc) await KV.delete("hsabk:" + a.kc); await KV.delete("hsab:" + a.nr); await KV.delete("hsabtk:" + a.nr); return out({ ok: true }); }
  return out({ ok: false, error: "op" }, 400);
}

/* ================= UvB (Uitstel van Betaling) =================
   KV: hsuvb:<nr> = { nr, t, by:{pid,nm}, naam, ab?, rit:{van,naar,tr,kl}, red, rp, ts, herh, tot, st, sec?, kc?, msg:[{t,w,a?,x}] }
       hsuvbk:<code> = nr (code voor de reiziger, 30 dagen)     hsuvb-seq = volgnummer
   Bedragen in centen. Toeslag 50 euro, 70 euro bij een tweede UvB voor dezelfde persoon binnen 365 dagen (niet kwijtgescholden).
   Persoon: naam en eerste letter van de achternaam, of het abonnement van de reiziger. Geen adres, geboortedatum of e-mail.
   st: open | gemeld (reiziger heeft gereageerd) | betaald | kwijt (kwijtgescholden). Alleen personeel zet betaald/kwijt. */
const UVBRED = ["geen", "kl", "dal", "in", "anders"], UVBA = ["betaald", "bezwaar", "vraag"];
const uvbPub = (u) => ({ nr: u.nr, t: u.t, pid: (u.by && u.by.pid) || "", naam: u.naam, ab: u.ab || "", rit: u.rit, red: u.red, rx: u.rx || "", rp: u.rp, ts: u.ts, herh: !!u.herh, tot: u.tot, st: u.st, msg: u.msg || [] });
const uvbTxt = (x, n) => String(x || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const uvbEur = (c) => "€ " + (c / 100).toFixed(2).replace(".", ",");
async function hsUvb(req, env, q, out) {
  const KV = env.HS_KV;
  if (!KV) return out({ ok: false, error: "nokv" }, 500);
  if (req.method !== "POST") return out({ ok: false, error: "post" }, 405);
  let b = {}; try { b = await req.json(); } catch (e) {}
  const get = async (nr) => (/^HS-UVB-\d{4,6}$/.test(nr || "") ? JSON.parse((await KV.get("hsuvb:" + nr)) || "null") : null);
  const put = (u) => KV.put("hsuvb:" + u.nr, JSON.stringify(u));
  const all = async () => { const r = await KV.list({ prefix: "hsuvb:" }), A = []; for (const k of r.keys) { const u = JSON.parse((await KV.get(k.name)) || "null"); if (u) A.push(u); } return A; };
  const dc = (txt) => Promise.resolve().then(() => dcPost(env, { content: txt })).catch(() => null); // Discord onbereikbaar mag een UvB nooit tegenhouden
  // reiziger: code inwisselen voor een sleutel op dit toestel (werkt één keer)
  if (q.has("hsuvbk")) {
    const code = String(b.k || "");
    if (!/^[A-Za-z0-9_-]{16,40}$/.test(code)) return out({ ok: false, error: "code" }, 400);
    const nr = await KV.get("hsuvbk:" + code), u = nr && (await get(nr));
    if (!u || u.kc !== code) return out({ ok: false, error: "verlopen" });
    u.sec = u.sec || abRand(24); delete u.kc; await put(u); await KV.delete("hsuvbk:" + code);
    return out({ ok: true, sec: u.sec, uvb: uvbPub(u) });
  }
  // reiziger: eigen UvB's verversen (met sleutel), en die van het eigen abonnement (bewezen met de abonnementscode)
  if (q.has("hsuvbs")) {
    const R = [], seen = {};
    for (const x of (Array.isArray(b.list) ? b.list : []).slice(0, 20)) { const u = await get(x && x.nr); if (u && u.sec && u.sec === x.sec) { R.push({ sec: u.sec, uvb: uvbPub(u) }); seen[u.nr] = 1; } else R.push({ nr: x && x.nr, weg: 1 }); }
    const A = b.ab; if (A && /^HS-AB-\d{4,6}$/.test(A.nr || "")) {
      const a = JSON.parse((await KV.get("hsab:" + A.nr)) || "null"), st = +A.s;
      if (a && a.sec && Math.abs(Math.floor(Date.now() / 30000) - st) <= 4 && A.m === await abMac(a.sec, "HSAB1." + a.nr + "." + st))
        for (const u of await all()) if (u.ab === a.nr && !seen[u.nr]) { if (!u.sec) { u.sec = abRand(24); await put(u); } R.push({ sec: u.sec, uvb: uvbPub(u) }); }
    }
    return out({ ok: true, list: R });
  }
  // reiziger: seint naar HS-personeel (betaald, bezwaar of vraag) met een reden
  if (q.has("hsuvbm")) {
    const u = await get(b.nr);
    if (!u || !u.sec || u.sec !== b.sec) return out({ ok: false, error: "weg" }, 404);
    if (u.st === "betaald" || u.st === "kwijt") return out({ ok: false, error: "klaar" }, 409);
    const a = UVBA.includes(b.a) ? b.a : "", x = uvbTxt(b.x, 500);
    if (!a) return out({ ok: false, error: "a" }, 400);
    if (!x && a !== "betaald") return out({ ok: false, error: "x" }, 400);
    u.msg = (u.msg || []).concat([{ t: Date.now(), w: "r", a, x }]).slice(-30); u.st = "gemeld"; await put(u);
    await dc("🧾 Reactie op **" + u.nr + "**: " + ({ betaald: "reiziger meldt dat er betaald is", bezwaar: "bezwaar", vraag: "vraag" })[a] + ". Afhandelen in HS Diensten → UvB's.");
    return out({ ok: true, uvb: uvbPub(u) });
  }
  // personeel (HS-Diensten-toegang)
  const code = env.DIENSTEN_CODE;
  if (!code) return out({ ok: false, error: "nocode" }, 500);
  const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401); const pm = await perms(env, me);
  // conducteur: alleen UvB schrijven en zijn eigen UvB's zien; beoordelen, berichten en verwijderen alleen de beheerder
  if (!pm.adm && !(can(pm, "uvbw") && ["list", "herh", "save", "link"].includes(b.op)) && !(can(pm, "uvbz") && b.op === "list")) return out({ ok: false, error: "rol" }, 403);
  const staff = (u) => Object.assign(uvbPub(u), { by: u.by || {}, gekoppeld: !!u.sec, k: u.kc || "" });
  const link = async (u) => { if (u.kc) await KV.delete("hsuvbk:" + u.kc); u.kc = abRand(18); await KV.put("hsuvbk:" + u.kc, u.nr, { expirationTtl: 30 * 86400 }); return u.kc; };
  if (b.op === "list") { const mine = (u) => !!(u.by && u.by.pid && u.by.pid === pm.pid);
    /* collega's met uvbz zien alle UvB's, maar die van een ander alleen lezen: zonder koppelcode voor de reiziger */
    const A = (await all()).filter((u) => pm.adm || mine(u) || can(pm, "uvbz")).map((u) => { const o = staff(u); if (!pm.adm && !mine(u)) { o.ro = 1; o.k = ""; } return o; }).sort((x, y) => y.t - x.t); return out({ ok: true, list: A }); }
  if (b.op === "herh") { // vooraf: wordt het 50 of 70 euro?
    const ab = /^HS-AB-\d{4,6}$/.test(b.ab || "") ? b.ab : "", nm = uvbTxt(b.naam, 40).toLowerCase(), now = Date.now();
    const h = (await all()).some((u) => u.st !== "kwijt" && now - u.t < 365 * 864e5 && (ab ? u.ab === ab : !u.ab && u.naam.toLowerCase() === nm));
    return out({ ok: true, herh: h, ts: h ? 7000 : 5000 });
  }
  if (b.op === "save") {
    let naam = uvbTxt(b.naam, 40), ab = "";
    if (b.ab) { const a = JSON.parse((await KV.get("hsab:" + b.ab)) || "null"); if (!a) return out({ ok: false, error: "ab" }, 400); ab = a.nr; naam = a.naam; }
    if (!naam) return out({ ok: false, error: "naam" }, 400);
    const red = UVBRED.includes(b.red) ? b.red : "", rx = uvbTxt(b.rx, 140);
    if (!red || (red === "anders" && !rx)) return out({ ok: false, error: "red" }, 400);
    const rp = Math.round(+b.rp); if (!(rp >= 0 && rp <= 100000)) return out({ ok: false, error: "rp" }, 400);
    const rit = { van: uvbTxt(b.van, 60), naar: uvbTxt(b.naar, 60), tr: uvbTxt(b.tr, 20), kl: b.kl === 1 ? 1 : 2 };
    if (!rit.van || !rit.naar) return out({ ok: false, error: "rit" }, 400);
    const by = { pid: pm.adm ? uvbTxt(b.pid, 12).toUpperCase() : pm.pid, nm: uvbTxt(b.pnm, 40) }; // personeel schrijft altijd onder zijn eigen nummer
    if (!by.pid) return out({ ok: false, error: "pid" }, 400);
    const now = Date.now(), nm = naam.toLowerCase();
    const herh = (await all()).some((u) => u.st !== "kwijt" && now - u.t < 365 * 864e5 && (ab ? u.ab === ab : !u.ab && u.naam.toLowerCase() === nm));
    const n = await vrijNr(env, "hsuvb-seq", "hsuvb:HS-UVB-");
    const tot = new Date(Date.parse(hsToday() + "T12:00:00Z") + 14 * 864e5).toISOString().slice(0, 10);
    const u = { nr: "HS-UVB-" + String(n).padStart(4, "0"), t: now, by, naam, ...(ab ? { ab } : {}), rit, red, ...(rx ? { rx } : {}), rp, ts: herh ? 7000 : 5000, herh, tot, st: "open", msg: [] };
    const k = await link(u); await put(u);
    await dc("🧾 Nieuwe UvB **" + u.nr + "** geschreven door " + by.pid + ": " + rit.van + " → " + rit.naar + (rit.tr ? " (" + rit.tr + ")" : "") + ", " + uvbEur(rp + u.ts) + (herh ? " (herhaling)" : "") + ".");
    return out({ ok: true, uvb: staff(u), k });
  }
  const u = await get(b.nr);
  if (!u) return out({ ok: false, error: "weg" }, 404);
  if (!pm.adm && !(u.by && u.by.pid === pm.pid)) return out({ ok: false, error: "rol" }, 403);
  if (b.op === "st") { const st = ["open", "betaald", "kwijt"].includes(b.st) ? b.st : ""; if (!st) return out({ ok: false, error: "st" }, 400);
    const x = uvbTxt(b.x, 500), was = u.st; u.st = st; u.msg = (u.msg || []).concat([{ t: Date.now(), w: "p", a: st, x, pid: uvbTxt(b.pid, 12) }]).slice(-30); await put(u);
    if (was !== st || x) { const S = { open: ["open", "ouvert", "offen"], betaald: ["betaald", "payé", "bezahlt"], kwijt: ["kwijtgescholden", "annulé", "erlassen"] }[st];
      const M = { nl: ["Je UvB is bijgewerkt", u.nr + " staat nu op " + S[0] + "." + (x ? " " + rzKort(x, 120) : "")], fr: ["Votre report de paiement a changé", u.nr + " est maintenant " + S[1] + "." + (x ? " " + rzKort(x, 120) : "")], de: ["Ihr Zahlungsaufschub wurde aktualisiert", u.nr + " ist jetzt " + S[2] + "." + (x ? " " + rzKort(x, 120) : "")] };
      if (await rzPush(env, u, M, "hsuvb-" + u.nr, "hs_abonnement.html#tab=uv")) await put(u); }
    return out({ ok: true, uvb: staff(u) }); }
  if (b.op === "msg") { const x = uvbTxt(b.x, 500); if (!x) return out({ ok: false, error: "x" }, 400);
    u.msg = (u.msg || []).concat([{ t: Date.now(), w: "p", x, pid: uvbTxt(b.pid, 12) }]).slice(-30); await put(u);
    if (await rzPush(env, u, { nl: ["Bericht van HS-Personeel", u.nr + ": " + rzKort(x, 140)], fr: ["Message du personnel CFH", u.nr + " : " + rzKort(x, 140)], de: ["Nachricht vom HE-Personal", u.nr + ": " + rzKort(x, 140)] }, "hsuvb-" + u.nr, "hs_abonnement.html#tab=uv")) await put(u);
    return out({ ok: true, uvb: staff(u) }); }
  if (b.op === "link") { const k = await link(u); await put(u); return out({ ok: true, k, uvb: staff(u) }); }
  if (b.op === "del") { if (u.kc) await KV.delete("hsuvbk:" + u.kc); await KV.delete("hsuvb:" + u.nr); return out({ ok: true }); }
  return out({ ok: false, error: "op" }, 400);
}

/* ================= Meldingen van reizigers (overlast en problemen) =================
   KV: hsmld:<nr> = { nr, t, cat, waar:{t:"tr"|"st", tr, st, wg}, x, st, pid?, sec, msg:[{t,w,a?,x,pid?}] }   hsmld-seq = volgnummer
   st: open | opgepakt (door een Personeel ID) | opgelost. Geen naam, telefoon of e-mail: de melder volgt zijn melding met de sleutel op zijn toestel.
   Nieuwe melding: bericht in het Discord-systeemkanaal en een privébericht van de bot aan de eigenaar (DISCORD_OWNER_ID). */
const MLDCAT = { overlast: "Overlast", agressie: "Agressie of onveilige situatie", vies: "Vies of kapot in de trein", station: "Probleem op het station", info: "Reisinformatie klopt niet", anders: "Anders" };
/* ---------- DSB-HS: Dienst Spoorwegbeveiliging (FR SSF-CFH, DE BSD-HE) ----------
   Personeel met een dienst meldt (?hsdsb op new), ziet alleen zijn eigen meldingen (mine), stuurt berichten (msg) en trekt een nog niet opgepakte melding in (weg).
   De DSB (functie bv) en de beheerder handelen af (list, st); de verkeersleiding leest alles mee en mag berichten sturen, geen stand zetten.
   HsKern "dsb" = { nr: melding }, niet naar KV (KERN_NOKV): na 30 dagen afgehandeld (of 90 dagen oud) is hij echt weg. Kom nu = ook een privébericht op Discord; nooit in het kanaal. */
const DSB_CAT = { ag: ["Agressie of bedreiging", "Agression ou menace", "Aggression oder Bedrohung"], ka: ["Weigert te betalen of uit te stappen", "Refuse de payer ou de descendre", "Weigert sich zu zahlen oder auszusteigen"], ov: ["Iemand met een OV-verbod", "Personne interdite de transport", "Person mit Fahrverbot"], va: ["Vernieling of graffiti", "Vandalisme ou graffiti", "Vandalismus oder Graffiti"],
  sp: ["Mensen langs het spoor", "Personnes le long des voies", "Personen am Gleis"], ba: ["Onbeheerde bagage", "Bagage abandonné", "Herrenloses Gepäck"], di: ["Diefstal", "Vol", "Diebstahl"], an: ["Iets anders", "Autre chose", "Etwas anderes"] };
const DSB_U = { r: ["Kom nu", "Venez tout de suite", "Sofort kommen"], y: ["Volgende halte", "Prochain arrêt", "Nächster Halt"], g: ["Ter info", "Pour info", "Zur Info"] };
const DSB_NM = ["DSB-HS", "SSF-CFH", "BSD-HE"];
function dsbWaar(w, l) { const S = [["Station ", ", spoor ", ", rijtuig "], ["Gare ", ", voie ", ", voiture "], ["Bahnhof ", ", Gleis ", ", Wagen "]][l || 0]; return w.t === "st" ? S[0] + w.st + (w.sp ? S[1] + w.sp : "") : w.tr + (w.wg ? S[2] + w.wg : ""); }
async function dsbPush(env, pids, F, tag, url) {
  const A = (await kern(env, { op: "get", k: "rspush" })).v || {}, key = env.HS_KV && pids.some((p) => (A[p] || []).length) ? await vapidKeys(env.HS_KV) : null; if (!key) return 0; let n = 0;
  await Promise.all([...new Set(pids)].map(async (p) => { const L = A[p] || [], gone = [];
    await Promise.all(L.map(async (s) => { const l = s.lang === "fr" ? 1 : s.lang === "de" ? 2 : 0, [t, x] = F(l); try { const r = await pushOne(key, s, JSON.stringify({ title: DSB_NM[l] + " · " + t, body: x, tag, url })); if (r === 404 || r === 410) gone.push(s.endpoint); else if (r >= 200 && r < 300) n++; } catch (e) { /* volgende */ } }));
    if (gone.length) { const R = L.filter((x) => !gone.includes(x.endpoint)); await kern(env, { op: "mset", k: "rspush", key: p, val: R.length ? R : null }); } }));
  return n;
}
/* alle meldingen; wat te oud is, gaat meteen echt weg (ook elke nacht, zie kernBackup) */
async function dsbAll(env, now) {
  const ALL = (await kern(env, { op: "get", k: "dsb" })).v || {}, weg = {};
  for (const k of Object.keys(ALL)) { const m = ALL[k]; if (!m || (m.e && now - m.e > 30 * 864e5) || now - m.t > 90 * 864e5) { weg[k] = null; delete ALL[k]; } }
  if (Object.keys(weg).length) await kern(env, { op: "mmerge", k: "dsb", val: weg }); return ALL;
}
async function dsb(env, ctx, me, b) {
  const pm = await perms(env, me), now = Date.now(), adm = pm.adm, bv = can(pm, "dsb"), lees = bv || can(pm, "dsbz"), self = pm.pid || "";
  if (!adm && !can(pm, "dienst")) return [{ ok: false, error: "rol" }, 403];
  const tx = (x, n) => String(x || "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n);
  const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, ALL = await dsbAll(env, now);
  const team = Object.keys(P).filter((p) => P[p].fn === "bv"), nm = (p) => kopKort((P[p] || {}).nm) || p || "Beheer", put = (m) => kern(env, { op: "mset", k: "dsb", key: m.nr, val: m });
  const pub = (m) => ({ ...m, mij: !!self && m.pid === self ? 1 : 0 }), log = (m, w, a, x) => { m.l = (m.l || []).concat([{ t: now, w, a, n: nm(self), ...(x ? { x } : {}) }]).slice(-60); };
  const open = (m) => m.s === "open" || m.s === "weg" || m.s === "er";
  if (b.op === "list") { if (!lees) return [{ ok: false, error: "rol" }, 403];
    const SD = (await kern(env, { op: "get", k: "rsstand" })).v || {}, R = (await kern(env, { op: "get", k: "hsrooster" })).v || {}, td = rsDay(0);
    return [{ ok: true, now, mag: bv ? 1 : 0, list: Object.keys(ALL).map((k) => pub(ALL[k])).sort((p, q) => q.t - p.t).slice(0, 200), team: team.map((p) => { const s = SD[td + "|" + p], v = R[td + "|" + p]; return { pid: p, nm: nm(p), in: s && !(v && v.uit) ? 1 : 0, st: (s && (s.tr || s.st)) || "" }; }) }]; }
  if (b.op === "mine") { const R = (await kern(env, { op: "get", k: "hsrooster" })).v || {}, v = self && R[rsDay(0) + "|" + self], I = ((v && !v.uit && v.items) || []), i = I.find((x) => x.k !== "pz" && x.nr && x.t0 - 10 * 6e4 <= now && now < x.t1 + 5 * 6e4) || null, s = self && ((await kern(env, { op: "get", k: "rsstand" })).v || {})[rsDay(0) + "|" + self];
    return [{ ok: true, now, rit: i, st: s && s.k !== "rit" ? s.st || "" : !i && v && v.beg ? v.beg.an : "", list: Object.keys(ALL).map((k) => ALL[k]).filter((m) => self ? m.pid === self : adm && m.pid === "").filter((m) => open(m) || now - (m.e || m.t) < 864e5).sort((p, q) => q.t - p.t).slice(0, 10).map(pub) }]; }
  if (b.op === "new") {
    let c = DSB_CAT[b.c] ? b.c : ""; const u = DSB_U[b.u] ? b.u : "", w = b.w || {}; if (!c || !u) return [{ ok: false, error: "cat" }, 400];
    let waar = w.t === "st" ? { t: "st", st: tx(w.st, 60), sp: tx(w.sp, 6) } : { t: "tr", tr: tx(w.tr, 24), wg: tx(w.wg, 4), naar: tx(w.naar, 60), nx: tx(w.nx, 60), nxt: +w.nxt > now - 36e5 && +w.nxt < now + 864e5 ? Math.round(+w.nxt) : 0 }, x = tx(b.x, 600), mld = "";
    if (b.mld) { // melding van een reiziger doorsturen: alleen als je die zelf mag zien
      const M = /^HS-MLD-\d{4,6}$/.test(b.mld) && env.HS_KV ? JSON.parse((await env.HS_KV.get("hsmld:" + b.mld)) || "null") : null; if (!M) return [{ ok: false, error: "weg" }, 404];
      if (!adm && !(can(pm, "mld") && (await mldScope(env, pm, b.hint || {}))(M))) return [{ ok: false, error: "rol" }, 403];
      const al = Object.keys(ALL).find((k) => ALL[k].mld === M.nr); if (al) return [{ ok: true, al: 1, m: pub(ALL[al]) }];
      c = { agressie: "ag", vies: "va" }[M.cat] || "an"; mld = M.nr; x = tx(M.x, 600); waar = M.waar.t === "tr" ? { t: "tr", tr: tx(M.waar.tr, 24), wg: tx(M.waar.wg, 4), naar: "", nx: tx(M.waar.st, 60), nxt: 0 } : { t: "st", st: tx(M.waar.st, 60), sp: "" };
    }
    if (waar.t === "st" ? !waar.st : !waar.tr) return [{ ok: false, error: "waar" }, 400];
    const rl = await rlTake(env, "dsb:" + (self || "adm"), { max: 10, ttl: 36e5 }); if (!rl.go) return [{ ok: false, error: "veel", wait: rl.wait || 0 }, 429];
    const n = (await kern(env, { op: "seq", k: "dsb-seq" })).v, m = { nr: "DSB-" + String(n).padStart(4, "0"), t: now, c, u, w: waar, x, pid: self, nm: nm(self), fn: (P[self] || {}).fn || "", s: "open", l: [], ...(mld ? { mld } : {}) };
    log(m, "m", "new"); await put(m);
    if (mld) { const M = JSON.parse((await env.HS_KV.get("hsmld:" + mld)) || "null"); if (M) { M.dsb = m.nr; await env.HS_KV.put("hsmld:" + mld, JSON.stringify(M)); } }
    const R = (await kern(env, { op: "get", k: "rsstand" })).v || {}, vl = u === "r" ? Object.keys(P).filter((p) => P[p].fn === "vl" && R[rsDay(0) + "|" + p]) : [];
    await achter(ctx, dsbPush(env, team.concat(vl).filter((p) => p !== self), (l) => [DSB_U[u][l] + ": " + DSB_CAT[c][l].toLowerCase(), dsbWaar(waar, l) + (waar.nx ? " · " + waar.nx + (waar.nxt ? " " + dcHM(waar.nxt) : "") : "") + " · " + m.nm], "hs-dsb-" + m.nr, "hs_diensten.html#meldkamer"));
    if (u === "r" || !team.length) { const url = "https://mister-yoshi.github.io/hs_diensten.html#meldkamer";
      await achter(ctx, dcDM(env, { content: (u === "r" ? "🚨 " : "🛡️ ") + "DSB-HS: " + DSB_U[u][0].toLowerCase() + " · " + m.nr, embeds: [{ author: { name: "DSB-HS · Dienst Spoorwegbeveiliging" }, title: DSB_CAT[c][0], url, color: u === "r" ? 0xff4136 : u === "y" ? 0xffc917 : 0x4d7cff, description: x ? ">>> " + x.slice(0, 600) : undefined,
        fields: [{ name: "Waar", value: dsbWaar(waar), inline: true }, { name: "Dringend", value: DSB_U[u][0], inline: true }, { name: "Gemeld door", value: m.nm, inline: true }], footer: { text: "HS-Diensten → Meldkamer DSB-HS" }, timestamp: new Date(now).toISOString() }], components: [{ type: 1, components: [{ type: 2, style: 5, label: "Meldkamer openen", url }] }] })); }
    return [{ ok: true, m: pub(m) }];
  }
  const m = ALL[String(b.nr || "")]; if (!m) return [{ ok: false, error: "weg" }, 404]; const eigen = self ? m.pid === self : adm && !m.pid;
  if (!lees && !eigen) return [{ ok: false, error: "rol" }, 403];
  const naarMelder = (F) => m.pid && m.pid !== self ? achter(ctx, dsbPush(env, [m.pid], F, "hs-dsb-" + m.nr, "hs_diensten.html#dsb")) : null, naarDsb = (F) => achter(ctx, dsbPush(env, (m.wie && team.includes(m.wie) ? [m.wie] : team).filter((p) => p !== self), F, "hs-dsb-" + m.nr, "hs_diensten.html#meldkamer"));
  if (b.op === "msg") { const x = tx(b.x, 600); if (!x) return [{ ok: false, error: "x" }, 400]; if (!open(m)) return [{ ok: false, error: "dicht" }, 409];
    const w = b.als === "m" && eigen ? "m" : bv ? "d" : lees && !eigen ? "v" : "m"; log(m, w, "msg", x); await put(m); const F = (l) => [m.nr + " · " + (w === "d" ? ["bericht van de DSB", "message de la SSF", "Nachricht vom BSD"][l] : nm(self)), x.slice(0, 160)];
    if (w !== "m") await naarMelder(F); if (w !== "d") await naarDsb(F); return [{ ok: true, m: pub(m) }]; }
  if (b.op === "weg") { if (!eigen) return [{ ok: false, error: "rol" }, 403]; if (m.s !== "open") return [{ ok: false, error: "al", m: pub(m) }, 409]; await kern(env, { op: "mset", k: "dsb", key: m.nr, val: null });
    await naarDsb((l) => [["Melding ingetrokken", "Signalement retiré", "Meldung zurückgezogen"][l], m.nr + " · " + DSB_CAT[m.c][l]]); return [{ ok: true }]; }
  if (!bv) return [{ ok: false, error: "rol" }, 403]; // stand zetten: alleen de DSB en de beheerder
  if (b.op === "st") { const s = ["open", "weg", "er", "ok", "gez"].includes(b.s) ? b.s : ""; if (!s) return [{ ok: false, error: "st" }, 400];
    if (b.was && b.was !== m.s) return [{ ok: false, error: "al", m: pub(m) }, 409]; // een collega was net eerder
    if (s === "weg") { const w = String(b.wie || self); if (b.wie && !team.includes(w)) return [{ ok: false, error: "pers" }, 400]; m.wie = w; m.wn = nm(w); } if (s === "open") { delete m.wie; delete m.wn; }
    m.s = s; if (s === "ok" || s === "gez") m.e = now; else delete m.e; log(m, "d", s, s === "weg" ? m.wn : ""); await put(m);
    const T = { weg: [["DSB is onderweg", m.wn + " komt naar je toe."], ["La SSF est en route", m.wn + " vient vers toi."], ["Der BSD ist unterwegs", m.wn + " kommt zu dir."]], er: [["DSB is ter plaatse", "Je krijgt hulp."], ["La SSF est sur place", "Tu reçois de l’aide."], ["Der BSD ist vor Ort", "Du bekommst Hilfe."]],
      ok: [["Afgehandeld", "Bedankt voor je melding."], ["Traité", "Merci pour ton signalement."], ["Erledigt", "Danke für deine Meldung."]], gez: [["Gezien door de DSB", "Er komt niemand. Meld opnieuw als het erger wordt."], ["Vu par la SSF", "Personne ne vient. Signale à nouveau si cela empire."], ["Vom BSD gesehen", "Es kommt niemand. Melde dich erneut, wenn es schlimmer wird."]], open: [["Je melding staat weer open", "De DSB kijkt er opnieuw naar."], ["Ton signalement est rouvert", "La SSF l’examine à nouveau."], ["Deine Meldung ist wieder offen", "Der BSD sieht sie sich erneut an."]] }[s];
    await naarMelder((l) => [T[l][0], m.nr + " · " + T[l][1]]); if (s === "weg" && m.wie && m.wie !== self) await achter(ctx, dsbPush(env, [m.wie], (l) => [["Jij gaat erheen", "Tu y vas", "Du fährst hin"][l], DSB_CAT[m.c][l] + " · " + dsbWaar(m.w, l)], "hs-dsb-" + m.nr, "hs_diensten.html#meldkamer"));
    return [{ ok: true, m: pub(m) }]; }
  if (b.op === "del") { if (!adm) return [{ ok: false, error: "rol" }, 403]; await kern(env, { op: "mset", k: "dsb", key: m.nr, val: null }); return [{ ok: true }]; }
  return [{ ok: false, error: "op" }, 400];
}
const mldPub = (m) => ({ nr: m.nr, t: m.t, cat: m.cat, waar: m.waar, x: m.x, st: m.st, pid: m.pid || "", msg: m.msg || [] });
const mldPubP = (m) => (m.dsb ? { ...mldPub(m), dsb: m.dsb } : mldPub(m)); // voor personeel: ook het nummer bij de DSB; de reiziger ziet dat niet
async function dcDM(env, msg) {
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_OWNER_ID) return false;
  try {
    let ch = env.HS_KV ? await env.HS_KV.get("dc-dm") : null;
    if (!ch) { const r = await xf(DC_API + "/users/@me/channels", { method: "POST", headers: dcBot(env), body: JSON.stringify({ recipient_id: String(env.DISCORD_OWNER_ID).trim() }) }); if (!r.ok) return false; ch = (await r.json()).id; if (ch && env.HS_KV) await env.HS_KV.put("dc-dm", ch); }
    const r2 = await xf(DC_API + "/channels/" + ch + "/messages", { method: "POST", headers: dcBot(env), body: JSON.stringify({ allowed_mentions: { parse: [] }, ...msg }) });
    if (!r2.ok && env.HS_KV) await env.HS_KV.delete("dc-dm");
    return r2.ok;
  } catch (e) { return false; }
}
async function hsMld(req, env, q, out) {
  const KV = env.HS_KV;
  if (!KV) return out({ ok: false, error: "nokv" }, 500);
  if (req.method !== "POST") return out({ ok: false, error: "post" }, 405);
  let b = {}; try { b = await req.json(); } catch (e) {}
  const get = async (nr) => (/^HS-MLD-\d{4,6}$/.test(nr || "") ? JSON.parse((await KV.get("hsmld:" + nr)) || "null") : null);
  const put = (m) => KV.put("hsmld:" + m.nr, JSON.stringify(m));
  const txt = (x, n) => String(x || "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n);
  const waarTx = (w) => w ? (w.t === "tr" ? "Trein " + (w.tr || "?") + (w.wg ? " (rijtuig " + w.wg + ")" : "") + (w.st ? ", bij " + w.st : "") : "Station " + (w.st || "?")) : "?";
  // Discord: kort bericht in het systeemkanaal, en een net privébericht aan de eigenaar met begroeting, de melding, hoe je hem oppakt en een knop naar de melding
  const notify = async (m, kop, x, reactie) => {
    const url = "https://mister-yoshi.github.io/hs_diensten.html?na=meldingen&nr=" + m.nr, urgent = m.cat === "agressie";
    const e = { title: kop + " · " + m.nr, url, color: urgent ? 0xff4136 : 0xffc917, description: (x || "").slice(0, 400) || undefined,
      fields: [{ name: "Soort", value: MLDCAT[m.cat] || m.cat, inline: true }, { name: "Waar", value: waarTx(m.waar).slice(0, 200), inline: true }], footer: { text: "Afhandelen in HS Diensten → Meldingen" } };
    try { await dcPost(env, { embeds: [e] }); } catch (err) {}
    const u = Number(new Date().toLocaleString("en-GB", { timeZone: "Europe/Amsterdam", hour: "numeric", hour12: false })), groet = u < 6 ? "Goedenacht" : u < 12 ? "Goedemorgen" : u < 18 ? "Goedemiddag" : "Goedenavond";
    const tijd = new Date(reactie ? Date.now() : m.t).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    const stappen = m.st === "open"
      ? "1. Open de melding met de knop hieronder (HS Diensten, inloggen als personeel).\n2. Tik op **Oppakken**: je Personeel ID uit HS In dienst wordt erbij gezet en de melder ziet dat iemand ermee bezig is.\n3. Stuur de melder een bericht als je meer wilt weten of wilt laten weten wat er gebeurt.\n4. Klaar? Tik op **Opgelost**."
      : "Lees de reactie in HS Diensten en stuur de melder een bericht. " + (m.pid ? "De melding is opgepakt door **" + m.pid + "**." : "De melding is nog niet opgepakt.") + " Is het klaar, tik dan op **Opgelost**.";
    const fields = [{ name: "Soort", value: (urgent ? "🚨 " : "📣 ") + (MLDCAT[m.cat] || m.cat), inline: true }, { name: "Nummer", value: "`" + m.nr + "`", inline: true }, { name: "Wanneer", value: tijd, inline: true },
      { name: "📍 Waar", value: waarTx(m.waar).slice(0, 200), inline: false }, { name: reactie ? "💬 Reactie van de melder" : "💬 Melding", value: ">>> " + ((x || "").slice(0, 900) || "–"), inline: false }];
    if (urgent && !reactie) fields.push({ name: "⚠️ Eerst", value: "Waarschuw meteen de conducteur of de hulpdiensten als dat nodig is, en pak de melding daarna op.", inline: false });
    fields.push({ name: reactie ? "Wat nu?" : "Zo pak je hem op", value: stappen, inline: false });
    const emb = { author: { name: "HS Systeem · Meldingen" }, title: groet + "! 👋", url, color: urgent ? 0xff4136 : 0xffc917,
      description: reactie ? "De melder van **" + m.nr + "** heeft gereageerd." : "Er is een nieuwe melding binnengekomen bij HS.",
      fields, footer: { text: "Hoggynesische Spoorwegen · HS Diensten → Meldingen" }, timestamp: new Date(reactie ? Date.now() : m.t).toISOString() };
    await dcDM(env, { content: (urgent ? "🚨 " : "📣 ") + (reactie ? "Reactie op melding " : "Nieuwe melding ") + m.nr, embeds: [emb], components: [{ type: 1, components: [{ type: 2, style: 5, label: "Melding openen", url, emoji: { name: urgent ? "🚨" : "📣" } }] }] });
  };
  // reiziger: nieuwe melding (max. 5 per uur per adres)
  if (q.has("hsmldn")) {
    const cat = MLDCAT[b.cat] ? b.cat : "", x = txt(b.x, 1000), w = b.waar || {};
    if (!cat) return out({ ok: false, error: "cat" }, 400);
    if (x.length < 5) return out({ ok: false, error: "x" }, 400);
    const waar = w.t === "tr" ? { t: "tr", tr: txt(w.tr, 20), wg: txt(w.wg, 8), st: txt(w.st, 60) } : { t: "st", st: txt(w.st, 60) };
    if (waar.t === "tr" ? !waar.tr : !waar.st) return out({ ok: false, error: "waar" }, 400);
    const rl = await rlTake(env, "mldip:" + (await rlIp(req)), { max: 5, ttl: 36e5 });
    if (!rl.go) return out({ ok: false, error: "veel" }, 429);
    const n = await vrijNr(env, "hsmld-seq", "hsmld:HS-MLD-");
    const m = { nr: "HS-MLD-" + String(n).padStart(4, "0"), t: Date.now(), cat, waar, x, st: "open", sec: abRand(24), msg: [] };
    await put(m); await notify(m, "Nieuwe melding: " + MLDCAT[cat], x, false);
    return out({ ok: true, sec: m.sec, mld: mldPub(m) });
  }
  // reiziger: eigen meldingen verversen
  if (q.has("hsmlds")) { const R = []; for (const x of (Array.isArray(b.list) ? b.list : []).slice(0, 30)) { const m = await get(x && x.nr); R.push(m && m.sec === x.sec ? { mld: mldPub(m) } : { nr: x && x.nr, weg: 1 }); } return out({ ok: true, list: R }); }
  // reiziger: aanvulling of reactie
  if (q.has("hsmldm")) {
    const m = await get(b.nr); if (!m || m.sec !== b.sec) return out({ ok: false, error: "weg" }, 404);
    const x = txt(b.x, 1000); if (!x) return out({ ok: false, error: "x" }, 400);
    if (m.st === "opgelost") m.st = m.pid ? "opgepakt" : "open"; // reageren op een opgeloste melding opent hem weer
    m.msg = (m.msg || []).concat([{ t: Date.now(), w: "r", x }]).slice(-40); await put(m); await notify(m, "Reactie van de melder", x, true);
    return out({ ok: true, mld: mldPub(m) });
  }
  // personeel
  const code = env.DIENSTEN_CODE;
  if (!code) return out({ ok: false, error: "nocode" }, 500);
  const me = await staffSes(env, b.token); if (!me) return out({ ok: false, error: "token" }, 401); const pm = await perms(env, me);
  // personeel: alleen meldingen in zijn eigen trein of op zijn station; verwijderen alleen de beheerder
  if (!pm.adm && (!can(pm, "mld") || b.op === "del")) return out({ ok: false, error: "rol" }, 403);
  const inScope = pm.adm ? () => true : await mldScope(env, pm, b);
  if (b.op === "list") { const r = await KV.list({ prefix: "hsmld:" }), A = []; for (const k of r.keys) { const m = JSON.parse((await KV.get(k.name)) || "null"); if (m && inScope(m)) A.push(mldPubP(m)); } A.sort((a, c) => c.t - a.t); return out({ ok: true, list: A }); }
  const m = await get(b.nr); if (!m) return out({ ok: false, error: "weg" }, 404);
  if (!inScope(m)) return out({ ok: false, error: "rol" }, 403);
  const pid = pm.adm ? txt(b.pid, 12).toUpperCase() : pm.pid;
  const mldPush = async (m, wat, x) => {
    const T = { pak: ["Je melding is opgepakt", "Votre signalement est pris en charge", "Ihre Meldung wird bearbeitet"], opgepakt: ["Je melding is opgepakt", "Votre signalement est pris en charge", "Ihre Meldung wird bearbeitet"],
      opgelost: ["Je melding is afgehandeld", "Votre signalement est traité", "Ihre Meldung ist erledigt"], open: ["Je melding staat weer open", "Votre signalement est rouvert", "Ihre Meldung ist wieder offen"],
      msg: ["Bericht van HS-Personeel", "Message du personnel CFH", "Nachricht vom HE-Personal"] }[wat]; if (!T) return;
    const y = x ? ": " + rzKort(x, 140) : ".";
    if (await rzPush(env, m, { nl: [T[0], m.nr + y], fr: [T[1], m.nr + (x ? " : " + rzKort(x, 140) : ".")], de: [T[2], m.nr + y] }, "hsmld-" + m.nr, "hs_melden.html")) await put(m);
  };
  if (b.op === "pak") { if (!pid) return out({ ok: false, error: "pid" }, 400); m.pid = pid; if (m.st === "open") m.st = "opgepakt"; m.msg = (m.msg || []).concat([{ t: Date.now(), w: "p", a: "opgepakt", pid, x: txt(b.x, 1000) }]).slice(-40); await put(m); await mldPush(m, "pak", txt(b.x, 1000)); return out({ ok: true, mld: mldPubP(m) }); }
  if (b.op === "st") { const st = ["open", "opgepakt", "opgelost"].includes(b.st) ? b.st : ""; if (!st) return out({ ok: false, error: "st" }, 400);
    const was = m.st; m.st = st; if (st === "open") delete m.pid; m.msg = (m.msg || []).concat([{ t: Date.now(), w: "p", a: st, pid, x: txt(b.x, 1000) }]).slice(-40); await put(m); if (was !== st || txt(b.x, 1000)) await mldPush(m, st, txt(b.x, 1000)); return out({ ok: true, mld: mldPubP(m) }); }
  if (b.op === "msg") { const x = txt(b.x, 1000); if (!x) return out({ ok: false, error: "x" }, 400); m.msg = (m.msg || []).concat([{ t: Date.now(), w: "p", pid, x }]).slice(-40); await put(m); await mldPush(m, "msg", x); return out({ ok: true, mld: mldPubP(m) }); }
  if (b.op === "del") { await KV.delete("hsmld:" + m.nr); return out({ ok: true }); }
  return out({ ok: false, error: "op" }, 400);
}

/* ---------- HS-tegoed ----------
   Rekening:  rk:<nr> = {sec, t, nm}  (sec alleen op de telefoon en hier; nm = naam of bijnaam)   rk-seq = volgnummer   rkidx = {nr: nm} om op naam te zoeken
   Saldo en afschrift: Durable Object HsTegoed, één per rekening (idFromName(nr)): één verzoek tegelijk, dus nooit dubbel afschrijven.
   Gekocht kaartje: rktk:<id> = {nr, amt, d, f, t, cx?, cr?}       Compensatie: rkcomp = [{cid, nr, tid, …, st: open|ok|nee}]
   Telefoon ondertekent: mac = HMAC-SHA256(sec, "HSRK1.<nr>.<op>.<id>.<ts>") eerste 12 bytes, ts binnen 5 min. Bedragen in centen. */
const RK_MAX = 15000, RK_COMP_DAYS = 7;
const rkDO = async (env, nr, o) => {
  if (!env.TEGOED) return { ok: false, error: "nodo" };
  const st = env.TEGOED.get(env.TEGOED.idFromName(nr));
  return (await st.fetch("https://tegoed/", { method: "POST", body: JSON.stringify(o) })).json();
};
async function rkRecent(env, x) { await kern(env, { op: "push", k: "rkrecent", max: 40, item: Object.assign({ t: Date.now() }, x) }); }
function rkPrice(net, f, t, c) {
  if (!net || !globalThis.HS || !HS.net) return null; HS.net.use(net);
  const find = (v) => { v = String(v || "").trim().toLowerCase(); return net.st.filter((s) => s.n.toLowerCase() === v || (s.nf || "").toLowerCase() === v)[0] || null; };
  const a = find(f), z = find(t); if (!a || !z || a.id === z.id) return null;
  const r = HS.net.route(a.id, z.id), km = r ? r.km : HS.net.km(a, z) * 1.2, cf = net.cfg || {}, ppk = +cf.ppk || 0.2, k1 = +cf.k1 || 1.5,
    mx = cf.max != null && isFinite(+cf.max) ? +cf.max : 33.2, vol = mx > 0 ? Math.min(km * ppk, mx) : km * ppk;
  return { a, z, km: Math.round(km), amt: Math.round(vol * (c === 1 ? k1 : 1) * 100) };
}
async function rkTicket(env, tt) {
  const k = await ticketKeys(env.HS_KV), rnd = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  const id = "HS-" + new Date().getUTCFullYear() + "-" + String(rnd).padStart(6, "0");
  const key = await crypto.subtle.importKey("jwk", k.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const t = Object.assign({ id, tr: "", ab: "", pr: "", cat: "volw" }, tt);
  const l1 = HSUIC.buildLevel1(Object.assign({ lg: "nl" }, t), keyNum(k.kid));
  const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, HSUIC.level1Bytes(l1)));
  return { id, b: b64u(HSUIC.frame(l1, HSUIC.rawToDer(raw))), t };
}
/* Kaartjesautomaat, simulatie: b = {f, t, d, c, ret, p: [categorie per reiziger], n}. Geeft per kaartje een eenmalige code c (tkc:<c>, zoals ?tkl). */
/* OV-verbod: naam vergelijken zonder hoofdletters, accenten, leestekens en dubbele spaties */
function ovbKey(n) { return String(n || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
function ovbOrd(x) { return x ? (x.claim && x.claim.st === "open" ? 2e13 : 0) + (x.lift || x.until < Date.now() ? 0 : 1e13) + (x.t || 0) : 0; }
async function ovbFind(env, n) { const k = ovbKey(n); if (!k) return null; const v = (await kern(env, { op: "get", k: "ovban" })).v || {}, now = Date.now();
  for (const id in v) { const x = v[id]; if (x && x.k === k && !x.lift && x.until > now) return x; } return null; }
function ovbPub(x) { return { nr: x.nr || "", why: x.why || "", x: x.x || "", until: x.until, claim: x.claim ? { st: x.claim.st, t: x.claim.t, ans: x.claim.ans || "" } : null }; }
async function autoSim(env, b, req) {
  const cl = (v, n) => String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n);
  const d = String(b.d || ""), c = b.c === 1 ? 1 : 2, n = cl(b.n, 40) || "Reiziger", P = Array.isArray(b.p) ? b.p.slice(0, 5) : [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { ok: false, error: "payload" };
  if (!P.length || P.length > 4 || P.some((x) => !["kind", "jong", "volw", "65"].includes(x))) return { ok: false, error: "reizigers" };
  { const ob = await ovbFind(env, n); if (ob) return { ok: false, error: "ovb", ovb: ovbPub(ob) }; } // OV-verbod op deze naam
  const days = (Date.parse(d + "T00:00:00Z") - Date.parse(hsToday() + "T00:00:00Z")) / 864e5; if (!(days >= 0 && days <= 60)) return { ok: false, error: "date" };
  const net = JSON.parse((await env.HS_KV.get("hsnet-v1")) || "null"), heen = rkPrice(net, b.f, b.t, c); if (!heen) return { ok: false, error: "route" };
  const legs = b.ret ? [heen, rkPrice(net, b.t, b.f, c)] : [heen]; if (legs.some((x) => !x)) return { ok: false, error: "route" };
  const rl = await rlTake(env, "auto:" + (await rlIp(req)) + ":" + hsToday(), { max: 12, ttl: 864e5 }); if (!rl.go) return { ok: false, error: "veel" };
  const tk = []; let amt = 0;
  for (const cat of P) for (const p of legs) {
    const k = await rkTicket(env, { n, f: p.a.n, t: p.z.n, d, c, cat, pr: (p.amt / 100).toFixed(2) }), o = b64u(new TextEncoder().encode(JSON.stringify({ v: 1, k: "az", t: k.t, b: k.b })));
    const code = abRand(18); await env.HS_KV.put("tkc:" + code, JSON.stringify({ o, made: Date.now(), auto: 1 }), { expirationTtl: 60 * 86400 });
    tk.push({ c: code, t: k.t }); amt += p.amt;
  }
  await kern(env, { op: "push", k: "autolog", max: 200, item: { t: Date.now(), f: heen.a.n, to: heen.z.n, n: tk.length, amt, sim: 1 } });
  return { ok: true, tk, amt };
}
async function rkNotify(env, nr, M) { const a = JSON.parse((await env.HS_KV.get("rk:" + nr)) || "null"); if (a && a.push && await rzPush(env, a, M, "hsrk-" + nr, "hs_abonnement.html#tab=tk")) await env.HS_KV.put("rk:" + nr, JSON.stringify(a)); }
async function rkNames(env) { return (await kern(env, { op: "get", k: "rkidx" })).v || {}; }
async function rkSetName(env, nr, a, nm) { a.nm = nm; await env.HS_KV.put("rk:" + nr, JSON.stringify(a)); await kern(env, { op: "mset", k: "rkidx", key: nr, val: nm || null }); }
async function rkApi(env, b, req) {
  const KV = env.HS_KV, now = Date.now(), cl = (v, n) => String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, n);
  const staff = b.token !== undefined;
  if (staff) {
    if (!env.DIENSTEN_CODE) return { ok: false, error: "token" }; { const _m = await staffSes(env, b.token); if (!_m) return { ok: false, error: "token" }; if (!can(await perms(env, _m), "*")) return { ok: false, error: "rol" }; } // tegoed beheren: alleen de beheerder
    const L = (await kern(env, { op: "get", k: "rkcomp" })).v || [];
    if (b.op === "find") {
      let q = cl(b.nr || b.q, 40), nr = q.toUpperCase();
      if (/^\d{1,6}$/.test(nr)) nr = "HS-RK-" + nr.padStart(4, "0");
      else if (/^HS-RK-\d{1,6}$/.test(nr)) nr = "HS-RK-" + nr.slice(6).padStart(4, "0");
      else { // zoeken op naam of bijnaam
        if (q.length < 2) return { ok: false, error: "kort" };
        const I = await rkNames(env), lq = q.toLowerCase(), hit = Object.keys(I).filter((k) => I[k].toLowerCase().includes(lq)).sort();
        if (!hit.length) return { ok: false, error: "geennaam" };
        const ex = hit.filter((k) => I[k].toLowerCase() === lq);
        if (hit.length > 1 && ex.length !== 1) return { ok: false, error: "meer", list: hit.slice(0, 20).map((k) => ({ nr: k, nm: I[k] })) };
        nr = ex.length === 1 ? ex[0] : hit[0];
      }
      const a = JSON.parse((await KV.get("rk:" + nr)) || "null"); if (!a) return { ok: false, error: "onbekend" };
      const d = await rkDO(env, nr, { op: "get" }); return Object.assign({ nr, t: a.t, nm: a.nm || "" }, d); }
    if (b.op === "naam") { const nr = cl(b.nr, 20).toUpperCase(), a = JSON.parse((await KV.get("rk:" + nr)) || "null"); if (!a) return { ok: false, error: "onbekend" };
      await rkSetName(env, nr, a, cl(b.nm, 30)); return { ok: true, nm: a.nm }; }
    if (b.op === "add") { const nr = cl(b.nr, 20).toUpperCase(), amt = Math.round(+b.amt), why = cl(b.why, 80);
      if (!(await KV.get("rk:" + nr))) return { ok: false, error: "onbekend" };
      if (!(amt > 0 && amt <= RK_MAX)) return { ok: false, error: "amt" }; if (!why) return { ok: false, error: "why" };
      const r = await rkDO(env, nr, { op: "add", amt, max: RK_MAX, k: "op", x: why, id: b.id ? "op:" + cl(b.id, 40) : undefined });
      if (r.ok && !r.dup) { await rkRecent(env, { nr, a: amt, k: "op" }); await rkNotify(env, nr, { nl: ["Tegoed opgewaardeerd", "HS-Personeel heeft " + rzEur(amt) + " op je tegoed gezet. Nieuw saldo: " + rzEur(r.bal) + "."], fr: ["Crédit rechargé", "Le personnel CFH a ajouté " + rzEur(amt) + " à votre crédit. Nouveau solde : " + rzEur(r.bal) + "."], de: ["Guthaben aufgeladen", "Das HE-Personal hat " + rzEur(amt) + " auf Ihr Guthaben gebucht. Neuer Stand: " + rzEur(r.bal) + "."] }); }
      return r; }
    if (b.op === "comps") { const I = await rkNames(env); return { ok: true, list: L.slice(0, 100).map((c) => Object.assign({}, c, { nm: I[c.nr] || "" })) }; }
    if (b.op === "compok" || b.op === "compno") {
      const c = L.filter((x) => x.cid === b.cid)[0]; if (!c) return { ok: false, error: "onbekend" }; if (c.st !== "open") return { ok: false, error: "al" };
      if (b.op === "compno") { const u = await kern(env, { op: "upd", k: "rkcomp", by: "cid", id: c.cid, when: { st: "open" }, set: { st: "nee", why2: cl(b.why, 120), t2: now } });
        if (u.ok) await rkNotify(env, c.nr, { nl: ["Compensatie afgewezen", c.f + " → " + c.t + ": " + rzKort(cl(b.why, 120), 120)], fr: ["Compensation refusée", c.f + " → " + c.t + " : " + rzKort(cl(b.why, 120), 120)], de: ["Entschädigung abgelehnt", c.f + " → " + c.t + ": " + rzKort(cl(b.why, 120), 120)] });
        return u.ok ? { ok: true, c: u.item } : { ok: false, error: u.error }; }
      const amt = Math.round(+b.amt); if (!(amt > 0 && amt <= Math.max(c.amt, 100))) return { ok: false, error: "amt" };
      /* eerst de aanvraag claimen (alleen als hij nog open is), dan pas het geld: zo kan toekennen en afwijzen tegelijk nooit allebei lukken */
      const u = await kern(env, { op: "upd", k: "rkcomp", by: "cid", id: c.cid, when: { st: "open" }, set: { st: "ok", amt2: amt, t2: now } });
      if (!u.ok) return { ok: false, error: u.error };
      const r = await rkDO(env, c.nr, { op: "add", amt, k: "comp", x: c.f + " → " + c.t, id: "cp:" + c.cid });
      if (!r.ok) { await kern(env, { op: "upd", k: "rkcomp", by: "cid", id: c.cid, set: { st: "open", amt2: null, t2: null } }); return r; }
      await rkRecent(env, { nr: c.nr, a: amt, k: "comp" });
      await rkNotify(env, c.nr, { nl: ["Compensatie toegekend", rzEur(amt) + " voor " + c.f + " → " + c.t + " staat op je tegoed."], fr: ["Compensation accordée", rzEur(amt) + " pour " + c.f + " → " + c.t + " ajoutés à votre crédit."], de: ["Entschädigung gewährt", rzEur(amt) + " für " + c.f + " → " + c.t + " sind auf Ihrem Guthaben."] });
      return { ok: true, c: u.item, bal: r.bal };
    }
    if (b.op === "recent") { const I = await rkNames(env); return { ok: true, list: ((await kern(env, { op: "get", k: "rkrecent" })).v || []).map((x) => Object.assign({}, x, { nm: I[x.nr] || "" })) }; }
    return { ok: false, error: "op" };
  }
  if (b.op === "price") { const net = JSON.parse((await KV.get("hsnet-v1")) || "null"), p = rkPrice(net, b.f, b.t, b.c === 1 ? 1 : 2); return p ? { ok: true, amt: p.amt, km: p.km } : { ok: false, error: "route" }; }
  if (b.op === "new") {
    const rl = await rlTake(env, "rkip:" + (await rlIp(req)) + ":" + new Date().toISOString().slice(0, 10), { max: 5, ttl: 864e5 });
    if (!rl.go) return { ok: false, error: "veel" };
    const seq = (await kern(env, { op: "seq", k: "rk-seq" })).v;
    const nr = "HS-RK-" + String(seq).padStart(4, "0"), sec = abRand(16), nm = cl(b.nm, 30);
    await rkSetName(env, nr, { sec, t: now }, nm);
    return { ok: true, nr, sec, nm };
  }
  // vanaf hier: ondertekend door de telefoon
  const nr = cl(b.nr, 20), a = JSON.parse((await KV.get("rk:" + nr)) || "null"), op = cl(b.op, 10), id = cl(b.id, 40), ts = +b.ts;
  if (!a) return { ok: false, error: "onbekend" };
  if (!(Math.abs(now - ts) < 300000)) return { ok: false, error: "tijd" };
  if (b.sig !== await abMac(a.sec, "HSRK1." + nr + "." + op + "." + id + "." + ts)) return { ok: false, error: "sig" };
  if (op === "get") { const d = await rkDO(env, nr, { op: "get" }); const L = ((await kern(env, { op: "get", k: "rkcomp" })).v || []).filter((x) => x.nr === nr).slice(0, 30); return Object.assign({ comps: L, nm: a.nm || "" }, d); }
  if (op === "naam") { await rkSetName(env, nr, a, cl(b.nm, 30)); return { ok: true, nm: a.nm }; }
  if (op === "push") { const e = rzPushSet(a, b); if (e) return { ok: false, error: e }; await KV.put("rk:" + nr, JSON.stringify(a)); return { ok: true, n: (a.push || []).length }; }
  if (op === "buy") {
    const t = b.t || {}, c = t.c === 1 ? 1 : 2, n = cl(t.n, 40), d = String(t.d || ""), cat = ["kind", "jong", "volw", "65"].includes(t.cat) ? t.cat : "volw";
    if (!n || !/^[A-Za-z0-9_-]{8,40}$/.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { ok: false, error: "payload" };
    { const ob = await ovbFind(env, n); if (ob) return { ok: false, error: "ovb", ovb: ovbPub(ob) }; } // OV-verbod: niet kopen, niets afgeschreven
    const days = (Date.parse(d + "T00:00:00Z") - Date.parse(hsToday() + "T00:00:00Z")) / 864e5; if (!(days >= 0 && days <= 60)) return { ok: false, error: "date" };
    const prev = JSON.parse((await KV.get("rkbuy:" + nr + ":" + id)) || "null"); if (prev) return prev; // zelfde aankoop nogmaals: zelfde antwoord
    const net = JSON.parse((await KV.get("hsnet-v1")) || "null"), p = rkPrice(net, t.f, t.t, c); if (!p) return { ok: false, error: "route" };
    if (b.amt !== undefined && +b.amt !== p.amt) return { ok: false, error: "prijs", amt: p.amt };
    const r = await rkDO(env, nr, { op: "buy", amt: p.amt, k: "tk", x: p.a.n + " → " + p.z.n, id: "buy:" + id });
    if (!r.ok) return r;
    let tk; try { tk = await rkTicket(env, { n, f: p.a.n, t: p.z.n, d, c, cat, pr: (p.amt / 100).toFixed(2) }); }
    catch (e) { await rkDO(env, nr, { op: "add", amt: p.amt, k: "terug", x: "Kaartje maken mislukt", id: "fail:" + id }); return { ok: false, error: "tk" }; }
    const sec = abRand(16);
    await KV.put("tks:" + tk.id, JSON.stringify({ sec, cl: now, rk: nr }), { expirationTtl: 400 * 86400 });
    await KV.put("rktk:" + tk.id, JSON.stringify({ nr, amt: p.amt, d, f: p.a.n, t: p.z.n }), { expirationTtl: 400 * 86400 });
    await rkRecent(env, { nr, a: -p.amt, k: "tk" });
    const o = b64u(new TextEncoder().encode(JSON.stringify({ v: 1, k: "az", t: tk.t, b: tk.b })));
    const res = { ok: true, o, sec, bal: r.bal, amt: p.amt };
    await KV.put("rkbuy:" + nr + ":" + id, JSON.stringify(res), { expirationTtl: 86400 });
    return res;
  }
  if (op === "cancel" || op === "comp") {
    const tid = cl(b.tid, 40), x = JSON.parse((await KV.get("rktk:" + tid)) || "null");
    if (!x || x.nr !== nr) return { ok: false, error: "onbekend" };
    if (op === "cancel") {
      if (x.cx) return { ok: false, error: "al" }; if (x.d < hsToday()) return { ok: false, error: "date" };
      if (x.cr || ((await kern(env, { op: "get", k: "rkcomp" })).v || []).some((y) => y.tid === tid)) return { ok: false, error: "comp" };
      if (((await kern(env, { op: "get", k: "tkrev" })).v || {})[tid]) return { ok: false, error: "rev" };
      const r = await rkDO(env, nr, { op: "add", amt: x.amt, k: "annul", x: x.f + " → " + x.t, id: "cx:" + tid }); if (!r.ok) return r;
      x.cx = now; await KV.put("rktk:" + tid, JSON.stringify(x), { expirationTtl: 400 * 86400 });
      await kern(env, { op: "mset", k: "tkrev", key: tid, val: now }); await rkRecent(env, { nr, a: x.amt, k: "annul" });
      return { ok: true, bal: r.bal };
    }
    const why = ["vt", "ux", "st", "an"].includes(b.why) ? b.why : "an", txt = cl(b.txt, 300);
    if (x.cr) return { ok: false, error: "al" }; if (x.cx) return { ok: false, error: "annul" };
    const td = hsToday(), age = (Date.parse(td + "T00:00:00Z") - Date.parse(x.d + "T00:00:00Z")) / 864e5;
    if (!(age >= 0 && age <= RK_COMP_DAYS)) return { ok: false, error: "date" };
    const cid = "CP-" + abRand(6);
    const pr = await kern(env, { op: "push", k: "rkcomp", once: "tid", max: 300, item: { cid, nr, tid, f: x.f, t: x.t, d: x.d, amt: x.amt, why, txt, t0: now, st: "open" } });
    if (!pr.ok) return { ok: false, error: pr.error };
    x.cr = cid; await KV.put("rktk:" + tid, JSON.stringify(x), { expirationTtl: 400 * 86400 });
    return { ok: true, cid };
  }
  return { ok: false, error: "op" };
}

/* Durable Object: saldo en afschrift van één rekening. Eén verzoek tegelijk (input gates), dus een saldo kan nooit twee keer gebruikt worden.
   Verzoek: {op: get|add|buy, amt (centen), k (soort), x (tekst), id (uniek: tweede keer = zelfde antwoord), max} */
/* ---------- Planning en bijsturing (HS-Diensten → Planning, HS In dienst → Jouw dienst) ----------
   HsKern "hsrooster" = { "YYYY-MM-DD|PID": dienst }. dienst = { d, pid, nm, fn, items, pend, req, log, t, rev }.
   items: [{ k: rit|pz|res, t0, t1, a, an, anf, (rit:) nr, b, bn, bnf, sp, c }], gesorteerd, zonder overlap.
   - Plannen (een andere dag, of vandaag als er nog niets stond): items worden meteen de dienst.
   - Bijsturen (vandaag, er stond al een dienst): wat al gereden is blijft staan; de nieuwe dienst komt in pend en geldt pas na Akkoord.
     Niet akkoord: de oude dienst blijft gelden tot de beheerder opnieuw bijstuurt.
   - Aanvraag (collega): req { why, x, wh, st: open|done, fb } met fb = terugval (15 min, of 5 min voor de volgende rit als dat eerder is).
   Collega's zien alleen hun eigen dienst (vandaag en morgen); plannen en bijsturen alleen de beheerder. Alles komt in log. */
const RS_DAY = /^\d{4}-\d{2}-\d{2}$/, RS_WHY = ["rit", "pauze", "uitval", "mat", "stop", "tijd", "bevoegd", "anders"];
/* ?dateTime= voor NS (vertrekken en tussenhaltes op een gekozen dag): alleen een nette ISO-tijd, anders niets */
function nsDT(q) { const v = String(q.get("dateTime") || ""); return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?([+-]\d\d:?\d\d|Z)?$/.test(v) ? "&dateTime=" + encodeURIComponent(v) : ""; }
function rsTxt(x, m) { return String(x == null ? "" : x).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, m); }
function rsDay(off) { return new Date(Date.parse(hsToday() + "T12:00:00Z") + (off || 0) * 864e5).toISOString().slice(0, 10); }
function rsItems(a) {
  if (!Array.isArray(a) || a.length > 40) return "items";
  const o = [];
  for (const x of a) {
    if (!x || typeof x !== "object") return "items";
    const k = x.k === "pz" ? "pz" : x.k === "res" ? "res" : x.k === "ps" ? "ps" : x.k === "ns" ? "ns" : "rit", t0 = Math.round(+x.t0), t1 = Math.round(+x.t1); // ps = passagieren (meerijden als reiziger)
    if (!(t0 > 0 && t1 >= t0 && t1 - t0 <= 16 * 36e5)) return "items";
    const it = { k, t0, t1, a: rsTxt(x.a, 40), an: rsTxt(x.an, 60), anf: rsTxt(x.anf, 60) };
    if (k === "rit" || k === "ps") { Object.assign(it, { nr: rsTxt(x.nr, 12), b: rsTxt(x.b, 40), bn: rsTxt(x.bn, 60), bnf: rsTxt(x.bnf, 60), sp: rsTxt(x.sp, 8), c: rsTxt(x.c, 10) }); /* treinnummer mag leeg (lijnen zonder eerste treinnummer) */ if (!it.an || !it.bn) return "items"; }
    else if (k === "ns") { Object.assign(it, { nr: rsTxt(x.nr, 12), c: rsTxt(x.c, 10), op: rsTxt(x.op, 30), b: rsTxt(x.b, 40), bn: rsTxt(x.bn, 60), bnf: rsTxt(x.bnf || x.bn, 60), sp: rsTxt(x.sp, 8), sp2: rsTxt(x.sp2, 8), mat: rsTxt(x.mat, 30) }); if (x.pg) it.pg = 1; /* pg = meerijden als reiziger in een echte (NS-)trein */
      /* bt = bus, tram, metro of veer (echte OV-dienstregeling, altijd passagieren); col = lijnkleur */
      if (/^(bus|tram|metro|veer)$/.test(x.bt || "")) { it.bt = x.bt; it.pg = 1; it.dir = rsTxt(x.dir, 60); if (x.sid) it.sid = rsTxt(x.sid, 80); if (x.sid2) it.sid2 = rsTxt(x.sid2, 80); /* halte-codes van Transitous: rijdt de rit? */ if (/^#?[0-9a-f]{6}$/i.test(String(x.col || ""))) it.col = "#" + String(x.col).replace("#", "").toLowerCase(); }
      if (!it.an || !it.bn) return "items"; }
    else if (k === "pz") { /* pauze mag zonder station */ } // echte trein (reisdag van treinposities.nl via de bladwijzerknop in Planning), apart van HS
    else if (!it.an) return "items";
    o.push(it);
  }
  o.sort((p, q) => p.t0 - q.t0);
  for (let i = 1; i < o.length; i++) if (o[i].t0 < o[i - 1].t1) return "overlap";
  return o;
}
/* aanmelden (beg) en uit dienst (end): { a, an, anf, t }; zonder = afgeleid uit de eerste en laatste rit */
function rsEnd(x) { if (x == null || x === "") return null; if (typeof x !== "object") return "ends"; const t = Math.round(+x.t), o = { a: rsTxt(x.a, 40), an: rsTxt(x.an, 60), anf: rsTxt(x.anf, 60), t }; return t > 0 && o.an ? o : "ends"; }
const RS_VRIJ = ["vrij", "verlof"];
function rsDayTx(d) { const x = new Date(d + "T12:00:00Z"); return ["zo", "ma", "di", "wo", "do", "vr", "za"][x.getUTCDay()] + " " + x.getUTCDate() + " " + ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][x.getUTCMonth()]; }
function rsLog(v, a, x) { v.log = [{ t: Date.now(), a, x: rsTxt(x, 140) }].concat(v.log || []).slice(0, 60); }
function rsFb(v, now) { const nx = (v.items || []).find((i) => i.k === "rit" && i.t0 > now); return Math.min(now + 15 * 6e4, nx ? nx.t0 - 5 * 6e4 : Infinity); }
const RS_WTX = { rit: "haalt de volgende rit niet", pauze: "heeft pauze nodig (langere pauze of verschuiven)", uitval: "voertuig valt uit of rijdt niet verder", mat: "probleem met het materieel", stop: "moet eerder stoppen", tijd: "al over de diensttijd", bevoegd: "niet bevoegd voor dit materieel of deze lijn", anders: "anders" };
async function rsDM(env, ctx, title, v, lines, color) {
  const job = dcDM(env, { embeds: [{ author: { name: "HS Systeem · Planning" }, title, color: color || 0xffc917, description: lines.filter(Boolean).join("\n"),
    url: "https://mister-yoshi.github.io/hs_diensten.html#planning", footer: { text: "HS-Diensten → Planning" }, timestamp: new Date().toISOString() }] }).catch(() => false);
  if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
}
/* pushmeldingen over je dienst: één melding per dienst (tag), de nieuwste vervangt de vorige; tik opent HS In dienst bij #dienst */
const RS_PT = {
  plan: [["Nieuwe dienst", "{dag}: {van}–{tot}, begint in {st}"], ["Nouveau service", "{dag} : {van}–{tot}, début à {st}"], ["Neuer Dienst", "{dag}: {van}–{tot}, Beginn in {st}"]],
  wijz: [["Dienst gewijzigd", "{dag}: nu {van}–{tot}, begint in {st}"], ["Service modifié", "{dag} : désormais {van}–{tot}, début à {st}"], ["Dienst geändert", "{dag}: jetzt {van}–{tot}, Beginn in {st}"]],
  bij: [["Je dienst is gewijzigd", "{wat} Tik om akkoord te geven."], ["Ton service a été modifié", "{wat} Touche pour donner ton accord."], ["Dein Dienst wurde geändert", "{wat} Tippe, um zuzustimmen."]],
  rem: [["Bijsturing nog niet bevestigd", "{wat} Tik om akkoord te geven."], ["Régulation pas encore confirmée", "{wat} Touche pour donner ton accord."], ["Disposition noch nicht bestätigt", "{wat} Tippe, um zuzustimmen."]],
  del: [["Dienst vervallen", "Je dienst van {dag2} is vervallen."], ["Service annulé", "Ton service de {dag2} est annulé."], ["Dienst entfällt", "Dein Dienst am {dag2} entfällt."]],
  keep: [["Antwoord van de bijsturing", "Geen wijziging: volg je oorspronkelijke dienst."], ["Réponse de la régulation", "Pas de changement : suis ton service d’origine."], ["Antwort der Disposition", "Keine Änderung: Folge deinem ursprünglichen Dienst."]],
  fb: [["Geen reactie van de bijsturing", "Volg je oorspronkelijke dienst{nx}."], ["Pas de réponse de la régulation", "Suis ton service d’origine{nx}."], ["Keine Antwort der Disposition", "Folge deinem ursprünglichen Dienst{nx}."]],
  vrij: [["{vsoort}", "{dag}: {vtx}{vx}"], ["{vsoort}", "{dag} : {vtx}{vx}"], ["{vsoort}", "{dag}: {vtx}{vx}"]],
  vrijr: [["{vsoort}", "{vtx} van {van2} tot en met {tot2}.{vx}"], ["{vsoort}", "{vtx} du {van2} au {tot2}.{vx}"], ["{vsoort}", "{vtx} vom {van2} bis {tot2}.{vx}"]],
  kvnee: [["Koppelen niet goedgekeurd", "De bijsturing heeft je aanvraag om gekoppeld te worden afgewezen."], ["Association refusée", "La régulation a refusé ta demande d’association à un collègue."], ["Kopplung abgelehnt", "Die Disposition hat deine Anfrage zur Kopplung abgelehnt."]],
  haaknee: [["Aanhaken niet goedgekeurd", "De bijsturing heeft je aanvraag om aan te haken afgewezen."], ["Rejoindre : refusé", "La régulation a refusé ta demande pour rejoindre un collègue."], ["Einsteigen abgelehnt", "Die Disposition hat deine Anfrage zum Einsteigen abgelehnt."]],
  test: [["Meldingen over je dienst staan aan", "Je krijgt hier een seintje als je dienst verandert."], ["Notifications de service activées", "Tu recevras un signal ici si ton service change."], ["Dienst-Benachrichtigungen sind an", "Du bekommst hier ein Signal, wenn sich dein Dienst ändert."]],
};
function rsPtx(kind, v, lang) {
  const L = lang === "fr" ? 1 : lang === "de" ? 2 : 0, loc = ["nl-NL", "fr-BE", "de-DE"][L], tz = { timeZone: "Europe/Amsterdam" };
  const hm = (t) => new Date(t).toLocaleTimeString("nl-NL", { ...tz, hour: "2-digit", minute: "2-digit" });
  const nm = (i, end) => (end ? (L === 1 ? i.bnf || i.bn : i.bn) || (L === 1 ? i.anf : i.an) : L === 1 ? i.anf || i.an : i.an) || "";
  const dd = new Date(v.d + "T12:00:00Z"), td = rsDay(0), tm = rsDay(1);
  const wd = dd.toLocaleDateString(loc, { ...tz, weekday: "long", day: "numeric", month: "long" });
  const dag = v.d === td ? ["Vandaag", "Aujourd’hui", "Heute"][L] : v.d === tm ? ["Morgen", "Demain", "Morgen"][L] : wd.charAt(0).toUpperCase() + wd.slice(1);
  const P2 = (kind === "bij" || kind === "rem") && v.pend && v.pend.items, I = P2 ? v.pend.items : v.items || [], i0 = I[0], iN = I[I.length - 1];
  const B = P2 && "beg" in v.pend ? v.pend.beg : v.beg, E = P2 && "end" in v.pend ? v.pend.end : v.end;
  let wat = "";
  if (v.pend && v.pend.items) { const J = JSON.stringify, os = (v.items || []).map(J), n1 = v.pend.items.find((i) => os.indexOf(J(i)) < 0);
    if (n1) wat = n1.k === "rit" || (n1.k === "ns" && !n1.pg) ? ["Om {t} rij je {nr} naar {b}.", "À {t}, tu fais le {nr} vers {b}.", "Um {t} fährst du {nr} nach {b}."][L].replace("{t}", hm(n1.t0)).replace("{nr}", n1.nr).replace("{b}", nm(n1, true))
      : n1.k === "pz" ? (n1.an ? ["Vanaf {t}: pauze in {a}.", "À partir de {t} : pause à {a}.", "Ab {t}: Pause in {a}."][L] : ["Vanaf {t}: pauze.", "À partir de {t} : pause.", "Ab {t}: Pause."][L]).replace("{t}", hm(n1.t0)).replace("{a}", nm(n1))
      : n1.k === "ps" || n1.k === "ns" ? ["Om {t} rij je mee met {nr} naar {b}.", "À {t}, tu voyages avec le {nr} vers {b}.", "Um {t} fährst du mit {nr} nach {b} mit."][L].replace("{t}", hm(n1.t0)).replace("{nr}", (n1.bt ? ({ bus: ["bus", "bus", "dem Bus"], tram: ["tram", "tram", "der Tram"], metro: ["metro", "métro", "der U-Bahn"], veer: ["veer", "bateau", "der Fähre"] }[n1.bt] || ["bus", "bus", "dem Bus"])[L] + " " : "") + n1.nr).replace("{b}", nm(n1, true))
      : ["Vanaf {t}: reserve in {a}.", "À partir de {t} : réserve à {a}.", "Ab {t}: Reserve in {a}."][L].replace("{t}", hm(n1.t0)).replace("{a}", nm(n1));
    const e0 = v.end || null; if (E && (!e0 || e0.a !== E.a || e0.an !== E.an)) wat = (wat ? wat + " " : "") + ["Je dienst eindigt nu in {s} om {t}.", "Ton service se termine maintenant à {s} à {t}.", "Dein Dienst endet jetzt in {s} um {t}."][L].replace("{s}", L === 1 ? E.anf || E.an : E.an).replace("{t}", hm(E.t)); }
  const nx = (v.items || []).find((i) => i.k === "rit" && i.t0 > Date.now());
  const P = RS_PT[kind][L], o = { dag, dag2: L === 0 ? (v.d === td ? "vandaag" : v.d === tm ? "morgen" : wd) : L === 1 ? (v.d === td ? "aujourd’hui" : v.d === tm ? "demain" : wd) : (v.d === td ? "heute" : v.d === tm ? "morgen" : wd),
    vsoort: [{ vrij: "Je bent vrij", verlof: "Je hebt verlof" }, { vrij: "Tu es en repos", verlof: "Tu es en congé" }, { vrij: "Du hast frei", verlof: "Du hast Urlaub" }][L][v.vrij] || "",
    vtx: [{ vrij: "je bent vrij", verlof: "je hebt verlof" }, { vrij: "tu es en repos", verlof: "tu es en congé" }, { vrij: "du hast frei", verlof: "du hast Urlaub" }][L][v.vrij] || "",
    vx: v.vx ? " “" + v.vx + "”" : "", van2: v.van2 || "", tot2: v.tot2 || "",
    van: B ? hm(B.t) : i0 ? hm(i0.t0) : "", tot: E ? hm(E.t) : iN ? hm(iN.t1) : "", st: B ? (L === 1 ? B.anf || B.an : B.an) : i0 ? nm(i0) : "", wat, nx: nx ? [": {nr} om {t}", " : le {nr} à {t}", ": {nr} um {t}"][L].replace("{nr}", nx.nr).replace("{t}", hm(nx.t0)) : "" };
  const f = (x) => x.replace(/\{(\w+)\}/g, (m, k) => o[k] || "").replace(/\s+/g, " ").trim();
  if (kind === "vrijr") o.vtx = o.vtx.charAt(0).toUpperCase() + o.vtx.slice(1);
  return { title: ["HS · ", "CFH · ", "HE · "][L] + f(P[0]), body: f(P[1]) };
}
async function rsPush(env, ctx, kind, v) {
  const job = (async () => {
    if (!env.HS_KV || !v || !v.pid) return 0;
    const L = ((await kern(env, { op: "get", k: "rspush" })).v || {})[v.pid] || []; if (!L.length) return 0;
    const key = await vapidKeys(env.HS_KV), gone = []; let sent = 0;
    await Promise.all(L.map(async (s) => { try { const r = await pushOne(key, s, JSON.stringify({ ...rsPtx(kind, v, s.lang), tag: "hs-dienst-" + v.d, url: kind === "kvnee" ? "hs_diensten.html#bijsturing" : "hs_in_dienst.html#dienst" }));
      if (r === 404 || r === 410) gone.push(s.endpoint); else if (r >= 200 && r < 300) sent++; } catch (e) { /* volgende */ } }));
    if (gone.length) { const P = (await kern(env, { op: "get", k: "rspush" })).v || {}, R = (P[v.pid] || []).filter((x) => !gone.includes(x.endpoint)); await kern(env, { op: "mset", k: "rspush", key: v.pid, val: R.length ? R : null }); }
    return sent;
  })().catch(() => 0);
  if (ctx && ctx.waitUntil) { ctx.waitUntil(job); return 0; } return job;
}
/* ---------- Rijdt de rit? (echte ritten in de planning) ----------
   De minuutklok vraagt voor de diensten van vandaag bij NS (trein) en Transitous (bus, tram, metro, veer) of de rit rijdt. Stand in HsKern "rslive":
   sleutel rvKey(i) onder de dag → { k: ok|dl|x|nd, d: minuten, sp, t, sid }. Alleen echte ritten (k "ns"); HS-ritten blijven buiten beschouwing.
   Rijdt een rit niet, dan komt er één vraag in HsKern "rsvr" (sleutel dag|pid|id): eerst bij de collega (push + Discord), na 10 minuten ook bij de bijsturing. */
const RV_MAX = 6, RV_OV = 2 * 6e4, RV_ESC = 10 * 6e4;
function rvKey(i) { return [i.bt || "ns", i.nr || "", i.t0, i.an || "", i.bn || ""].join("|"); }
function rvNorm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); }
/* zelfde plek? trein en bus hebben andere haltenamen ("Groningen" en "Groningen, Hoofdstation"): dan telt alleen de plaatsnaam */
function rvPlek(a, b) { const p = (s) => rvNorm(String(s || "").split(/[\s,]/)[0]); return rvNorm(a.an) === rvNorm(b.an) || (!!a.bt !== !!b.bt && p(a.an) === p(b.an)); }
async function rvGet(env, qs) { try { const r = await route(new Request("https://hs/?" + qs), env, { waitUntil() {} }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
function rvIso(t) { const o = Math.round(amsOff(t) / 6e4), p = (n) => String(Math.abs(n)).padStart(2, "0"); return new Date(t + o * 6e4).toISOString().slice(0, 19) + (o < 0 ? "-" : "+") + p(Math.trunc(o / 60)) + ":" + p(o % 60); }
const RV_BT = { BUS: "bus", COACH: "bus", TRAM: "tram", SUBWAY: "metro", METRO: "metro", FERRY: "veer" }, RV_C = { bus: "Bus", tram: "Tram", metro: "Metro", veer: "Veer" };
/* stand van één rit; L = de vorige stand (onthoudt de halte-code) */
async function rvStand(env, i, L) {
  const t = Date.now(), nd = { k: "nd", t, sid: (L && L.sid) || "" };
  if (!i.bt) {
    const nr = String(i.nr || "").replace(/\D/g, ""); if (!nr) return nd;
    const j = await rvGet(env, "journey=" + nr + "&dateTime=" + encodeURIComponent(rvIso(i.t0 - 6e4))), S = (j && j.stops) || []; if (!S.length) return nd;
    const A = S.find((s) => rvNorm(s.n) === rvNorm(i.an)), B = S.find((s) => rvNorm(s.n) === rvNorm(i.bn)), alx = S.every((s) => s.x);
    if (!alx && (!A || !A.pd || Math.abs(Date.parse(A.pd) - i.t0) > 5 * 6e4)) return nd; // een andere trein met hetzelfde nummer telt niet
    if (alx || A.x || (B && B.x)) return { k: "x", t };
    const d = A.ad && A.pd ? Math.max(0, Math.round((Date.parse(A.ad) - Date.parse(A.pd)) / 6e4)) : 0;
    return { k: d ? "dl" : "ok", d, sp: A.atr && A.atr !== String(i.sp || A.ptr || "") ? A.atr : "", t };
  }
  let H = i.sid || (L && L.sid) ? [i.sid || L.sid] : [];
  if (!H.length) { const g = await rvGet(env, "bushalte=" + encodeURIComponent(i.an)); H = ((g && g.stops) || []).filter((x) => rvNorm(x.n) === rvNorm(i.an)).slice(0, 2).map((x) => x.id); }
  for (const id of H) {
    const j = await rvGet(env, "btmdep=" + encodeURIComponent(id) + "&time=" + encodeURIComponent(new Date(i.t0 - 3 * 6e4).toISOString()));
    const C = ((j && j.deps) || []).filter((d) => Math.abs(Date.parse(d.pt) - i.t0) < 6e4 && rvNorm(d.line) === rvNorm(i.nr) && (!i.dir || !d.dir || rvNorm(d.dir) === rvNorm(i.dir))), d = C.find((x) => !x.x) || C[0];
    if (!d) continue;
    if (d.x) return { k: "x", t, sid: id };
    if (!d.rt) return { k: "nd", t, sid: id }; // wel in de dienstregeling, nog geen live gegevens
    const m = d.at ? Math.max(0, Math.round((Date.parse(d.at) - Date.parse(d.pt)) / 6e4)) : 0; return { k: m ? "dl" : "ok", d: m, t, sid: id };
  }
  return nd;
}
/* een reis met de trein: 1 = eerste rechtstreekse trein, anders met overstap; alleen ritten die rijden */
async function rvTrein(env, a, b, t, direct, niet) {
  const ca = /^NS:/.test(a.a || "") ? a.a.slice(3) : "", cb = /^NS:/.test(b.b || "") ? b.b.slice(3) : ""; if (!ca || !cb || ca === cb) return null;
  const j = await rvGet(env, "from=" + encodeURIComponent(ca) + "&to=" + encodeURIComponent(cb) + "&dateTime=" + encodeURIComponent(rvIso(t))); let best = null;
  for (const T of (j && j.trips) || []) {
    const G = (T.legs || []).filter((l) => !l.walk && l.p); if (!G.length || T.st === "CANCELLED" || G.some((l) => l.x || String(l.p.nr) === String(niet)) || (direct ? G.length > 1 : G.length < 2)) continue;
    const I = G.map((l, k) => ({ k: "ns", nr: String(l.p.nr || ""), c: l.p.c || "", op: l.p.op || "", a: k ? (l.o.c ? "NS:" + l.o.c : "") : "NS:" + ca, an: k ? l.o.n : a.an, anf: k ? l.o.n : a.anf || a.an, b: k < G.length - 1 ? (l.d.c ? "NS:" + l.d.c : "") : "NS:" + cb, bn: k < G.length - 1 ? l.d.n : b.bn, bnf: k < G.length - 1 ? l.d.n : b.bnf || b.bn,
      t0: Date.parse(l.o.pt), t1: Date.parse(l.d.pt), sp: l.o.atr || l.o.ptr || "", sp2: l.d.ptr || "", pg: a.pg ? 1 : 0 }));
    if (I[0].t0 < t || I.some((x) => !(x.t1 >= x.t0))) continue;
    if (!best || I[I.length - 1].t1 < best[best.length - 1].t1) best = I;
  }
  return best;
}
/* volgende bus/tram/metro van dezelfde lijn naar dezelfde halte; geeft ook de halte-codes terug voor een andere route */
async function rvBus(env, i, t, sid) {
  if (!sid) return null;
  const j = await rvGet(env, "btmdep=" + encodeURIComponent(sid) + "&time=" + encodeURIComponent(new Date(t).toISOString()));
  const C = ((j && j.deps) || []).filter((d) => !d.x && Date.parse(d.pt) >= t && Date.parse(d.pt) !== i.t0 && rvNorm(d.line) === rvNorm(i.nr)).sort((p, q) => Date.parse(p.pt) - Date.parse(q.pt)).slice(0, 3);
  for (const d of C) { const r = await rvGet(env, "bustrip=" + encodeURIComponent(d.t)), S = (r && r.stops) || [], i0 = S.findIndex((s) => Date.parse(s.pd || s.pt || "") === Date.parse(d.pt)), h = i0 < 0 ? null : S.slice(i0 + 1).find((s) => !s.x && rvNorm(s.n) === rvNorm(i.bn));
    if (h) return { it: [{ ...i, t0: Date.parse(d.pt), t1: Date.parse(h.pa || h.pt), sp: d.tr || "", sp2: h.ptr || h.tr || "", dir: d.dir || i.dir || "", sid, sid2: h.id || i.sid2 || "" }], b: h.id || "" }; }
  return null;
}
async function rvBusRoute(env, i, t, a, b) {
  if (!a || !b) return null;
  const j = await rvGet(env, "ovplan=1&from=" + encodeURIComponent(a) + "&to=" + encodeURIComponent(b) + "&time=" + encodeURIComponent(new Date(t).toISOString())); let best = null;
  for (const T of (j && j.its) || []) { const G = (T.legs || []).filter((l) => l.m !== "WALK"); if (!G.length || G.some((l) => l.x || (l.o.pt && Date.parse(l.o.pt) === i.t0 && rvNorm(l.line) === rvNorm(i.nr)))) continue;
    const I = G.map((l) => ({ k: "ns", pg: 1, bt: RV_BT[l.m] || "bus", nr: String(l.line || "").slice(0, 12), c: RV_C[RV_BT[l.m] || "bus"], op: l.op || "", dir: l.dir || "", a: "", an: l.o.n, anf: l.o.n, b: "", bn: l.d.n, bnf: l.d.n, t0: Date.parse(l.o.pd || l.o.pt), t1: Date.parse(l.d.pa || l.d.pt), sp: l.o.ptr || l.o.tr || "", sp2: l.d.ptr || "", sid: l.o.id || "", sid2: l.d.id || "" }));
    if (I[0].t0 < t || I.some((x) => !(x.t1 >= x.t0) || !x.nr)) continue;
    if (!best || I[I.length - 1].t1 < best[best.length - 1].t1) best = I; }
  return best;
}
const rvLater = async (env, i, t, sid) => (i.bt ? ((await rvBus(env, i, t, sid || i.sid)) || {}).it : await rvTrein(env, i, i, t, true, i.nr)) || null;
/* de rest van de dienst na aankomst op t: wat nog past blijft, gemiste echte ritten schuiven door naar de volgende; ok = alles sluit aan */
async function rvRest(env, R, t) {
  const o = []; let ok = true;
  for (let k = 0; k < R.length; k++) { const n = R[k], rit = n.k === "ns" || n.k === "rit" || n.k === "ps";
    if (n.t0 >= t + (rit ? RV_OV : 0)) return { o: o.concat(R.slice(k)), ok };
    if (!rit) { if (n.t1 - t >= 5 * 6e4) o.push({ ...n, t0: t }); t = Math.max(t, n.t1); continue; }
    const w = n.k === "ns" ? await rvLater(env, n, t + RV_OV) : null;
    if (!w) { ok = false; continue; }
    o.push(...w); t = w[w.length - 1].t1; }
  return { o, ok };
}
/* de keuzes bij een geschrapte rit: volgende, andere route, reserve, laten vervallen */
async function rvOpties(env, v, c, sid) {
  const I = v.items, k = I.findIndex((i) => rvKey(i) === rvKey(c)); if (k < 0) return [];
  const na = I.slice(k + 1), L0 = I[I.length - 1].t1, O = [], now = Date.now(), t = Math.max(c.t0 + 1, now + RV_OV);
  const add = (s, it, ok) => { if (!it.length && !I.slice(0, k).length) return; const m = rsItems(I.slice(0, k).concat(it)); if (typeof m === "string") return; O.push({ s, it, ok: !!ok, d: Math.round(((it.length ? it[it.length - 1].t1 : c.t0) - L0) / 6e4) }); };
  let L = null, hb = "";
  if (c.bt) { const b = await rvBus(env, c, t, c.sid || sid); if (b) { L = b.it; hb = b.b; } } else L = await rvTrein(env, c, c, t, true, c.nr);
  if (L) { const r = await rvRest(env, na, L[L.length - 1].t1); add("later", L.concat(r.o), r.ok); }
  let A = c.bt ? await rvBusRoute(env, c, Math.max(now + RV_OV, c.t0 - 5 * 6e4), c.sid || sid, c.sid2 || hb) : await rvTrein(env, c, c, Math.max(now + RV_OV, c.t0 - 5 * 6e4), false, c.nr), R = na;
  if (!A && !c.bt && na[0] && na[0].k === "ns" && na[0].b && na[0].b !== c.a) { A = await rvTrein(env, c, na[0], Math.max(now + RV_OV, c.t0 - 5 * 6e4), true, c.nr) || await rvTrein(env, c, na[0], Math.max(now + RV_OV, c.t0 - 5 * 6e4), false, c.nr); R = na.slice(1); }
  if (A && !(L && A.length === 1 && A[0].t0 === L[0].t0)) { const r = await rvRest(env, R, A[A.length - 1].t1); add("route", A.concat(r.o), r.ok); }
  const th = na.findIndex((n) => rvPlek(n, c)); // reserve tot er weer een rit van hetzelfde station vertrekt, anders tot het einde
  add("reserve", [{ k: "res", a: c.a || "", an: c.an, anf: c.anf || c.an, t0: c.t0, t1: th >= 0 ? na[th].t0 : Math.max(L0, c.t1) }].concat(th >= 0 ? na.slice(th) : []), true);
  add("weg", na, !na.length || rvPlek(na[0], c));
  return O;
}
const RV_TX = { later: "volgende nemen", route: "andere route", reserve: "reserve", weg: "rit laten vervallen" }, RV_KN = { later: "Volgende nemen", route: "Andere route", reserve: "Reserve", weg: "Laten vervallen" };
function rvNm(i) { return i.bt ? (RV_C[i.bt] || "Bus") + " " + i.nr : ((i.c && !String(i.nr).startsWith(i.c) ? i.c + " " : "") + i.nr).trim(); }
function rvOptTx(o) { const r = o.it.find((i) => i.k === "ns"); return RV_KN[o.s] + (o.s === "later" || o.s === "route" ? r ? ": " + rvNm(r) + " om " + dcHM(r.t0) : "" : "") + (o.d > 0 ? " (" + o.d + " min later klaar)" : "") + (o.ok ? "" : " (sluit niet aan)"); }
/* Discord-bericht aan de eigenaar; met knoppen voor de keuzes (type 3 in discord()) */
async function rvDM(env, q, titel, regels, kleur, knop) {
  const B = [{ type: 2, style: 5, label: "Openen in Planning", url: "https://mister-yoshi.github.io/hs_diensten.html#planning" }];
  const K = knop ? q.opties.slice(0, 4).map((o, n) => ({ type: 2, style: n ? 2 : 1, label: RV_KN[o.s], custom_id: "rv|" + q.id + "|" + q.n + "|" + n })) : [];
  return dcDM(env, { embeds: [{ author: { name: "HS Systeem · Planning" }, title: titel, color: kleur, description: regels.filter(Boolean).join("\n"), footer: { text: "Bron: " + (q.i.bt ? "Transitous" : "NS") }, timestamp: new Date().toISOString() }], components: [{ type: 1, components: K.concat(B) }] }).catch(() => false);
}
function rvMag(q) { return q && (q.st === "open" || q.st === "gekozen"); }
/* keuze verwerken. wie: "col" (de collega zelf) = meteen de nieuwe dienst; "bij" = bijsturing, de collega bevestigt (behalve als het je eigen dienst is) */
async function rvKies(env, ctx, key, n, wie, by, qn) {
  const q = ((await kern(env, { op: "get", k: "rsvr" })).v || {})[key], now = Date.now(); if (!q || q.st !== "open") return { ok: false, error: "al" };
  if (qn != null && +qn !== q.n) return { ok: false, error: "oud" }; // de keuzes zijn intussen ververst
  const o = q.opties[n]; if (!o) return { ok: false, error: "keus" };
  const R1 = o.it.find((i) => i.k === "ns"); if ((o.s === "later" || o.s === "route") && R1 && R1.t0 < now - 6e4) return { ok: false, error: "voorbij" };
  const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, zelf = wie === "col" || !!(P[q.pid] || {}).ik, hk = q.d + "|" + q.pid;
  for (let p = 0; p < 4; p++) {
    const c = ((await kern(env, { op: "get", k: "hsrooster" })).v || {})[hk], k = c ? (c.items || []).findIndex((i) => rvKey(i) === rvKey(q.i)) : -1; if (k < 0) return { ok: false, error: "weg" };
    if (c.pend && c.pend.st === "open") return { ok: false, error: "pend" };
    if (JSON.stringify(c.items.slice(k + 1).map(rvKey)) !== JSON.stringify(q.na)) return { ok: false, error: "anders" }; // de dienst is intussen aangepast
    const items = rsItems(c.items.slice(0, k).concat(o.it)); if (typeof items === "string" || !items.length) return { ok: false, error: "keus" };
    const v = structuredClone(c), L0 = c.items[c.items.length - 1].t1, L1 = items[items.length - 1].t1, end = c.end ? { ...c.end, t: Math.max(L1 > L0 ? c.end.t + L1 - L0 : c.end.t, L1) } : null, x = rvNm(q.i) + " van " + dcHM(q.i.t0) + " rijdt niet: " + RV_TX[o.s];
    if (zelf) { v.items = items; v.end = end; v.pend = null; v.bev = { t: now }; } else { v.pend = { t: now, st: "open", items, beg: c.beg || null, end, old: c.items, x }; v.bev = null; }
    v.t = now; rsLog(v, zelf ? "wijz" : "bij", x + (wie === "col" ? " (zelf gekozen)" : ""));
    const r = await kern(env, { op: "mcas", k: "hsrooster", key: hk, rev: c.rev || 0, val: v }); if (!r.ok) continue;
    await kern(env, { op: "mmerge", k: "rsvr", val: { [key]: { ...q, st: "gekozen", keus: n, at: now, wie, by: by || "", gezien: wie === "bij" ? 1 : 0 } } });
    if (!zelf) rsPush(env, ctx, "bij", r.val); kopPush(env, ctx, "bij", r.val);
    await audit(env, { pid: by || "", a: "rijdtniet." + o.s, wie: q.pid });
    return { ok: true, dienst: r.val, o, zelf };
  }
  return { ok: false, error: "druk" };
}
async function rvOp(env, ctx, me, adm, b, X) {
  const V = (await kern(env, { op: "get", k: "rsvr" })).v || {}, key = Object.keys(V).find((k) => V[k].id === b.id), q = key && V[key]; if (!q) return [{ ok: false, error: "al" }, 404];
  const pm = adm ? null : await perms(env, me), bij = adm || can(pm, "plbij"), eigen = me.pid ? me.pid === q.pid : adm && !!(((await kern(env, { op: "get", k: "hspers" })).v || {})[q.pid] || {}).ik; // hoofdcode: alleen "Dit ben ik"
  if (b.op === "rvkies") { const col = !b.bij; if (col ? !eigen : !bij) return [{ ok: false, error: "rol" }, 403];
    const r = await rvKies(env, ctx, key, Math.floor(+b.n), col ? "col" : "bij", me.pid || "beheer", b.qn); if (!r.ok) return [{ ok: false, error: r.error }, 409];
    if (col) { const j = rvDM(env, q, (q.nm || q.pid) + " koos: " + RV_TX[r.o.s], [rvNm(q.i) + " van " + dcHM(q.i.t0) + " rijdt niet.", rvOptTx(r.o)], 0x1fd38a, 0); if (ctx && ctx.waitUntil) ctx.waitUntil(j); else await j; }
    return [{ ok: true, dienst: r.dienst, zelf: r.zelf }]; }
  if (!bij) return [{ ok: false, error: "rol" }, 403]; // rvgezien: de bijsturing vindt de keuze van de collega prima
  await kern(env, { op: "mmerge", k: "rsvr", val: { [key]: { ...q, gezien: 1 } } }); return [{ ok: true }];
}
/* voor de Planning en HS In dienst: stand per rit en de vragen van die dag (alleen wat nog speelt) */
async function rvLijst(env, d, pid) {
  const L = ((await kern(env, { op: "get", k: "rslive" })).v || {})[d] || {}, V = (await kern(env, { op: "get", k: "rsvr" })).v || {}, live = {};
  for (const k of Object.keys(L)) live[k] = { k: L[k].k, d: L[k].d || 0, sp: L[k].sp || "", t: L[k].t };
  const A = Object.keys(V).some((k) => V[k].d === d && rvMag(V[k])) ? (await kern(env, { op: "get", k: "hsrooster" })).v || {} : {};
  return { live, vr: Object.keys(V).map((k) => V[k]).filter((q) => q.d === d && (!pid || q.pid === pid) && rvMag(q) && (q.st === "open" || !q.gezien || (pid && Date.now() - q.at < 30 * 6e4))).sort((a, b) => a.i.t0 - b.i.t0).map((q) => ({ ...q, was: (A[d + "|" + q.pid] || {}).items || [] })) };
}
async function rvPush(env, kind, q, naar) {
  const S = ((await kern(env, { op: "get", k: "rspush" })).v || {})[naar || q.pid] || []; if (!S.length || !env.HS_KV) return 0;
  const key = await vapidKeys(env.HS_KV), t = dcHM(q.i.t0), nm = kopKort(q.nm) || q.pid; let n = 0;
  const T = { x: [["Je rit van {t} rijdt niet", "{r} naar {b} is geschrapt. Kies wat je doet."], ["Ton trajet de {t} est supprimé", "{r} vers {b} est supprimé. Choisis ce que tu fais."], ["Deine Fahrt um {t} fällt aus", "{r} nach {b} fällt aus. Wähle, was du machst."]],
    toch: [["Je rit van {t} rijdt toch", "{r} naar {b} rijdt weer. Je dienst blijft zoals hij was."], ["Ton trajet de {t} circule finalement", "{r} vers {b} circule à nouveau. Ton service reste inchangé."], ["Deine Fahrt um {t} fährt doch", "{r} nach {b} fährt wieder. Dein Dienst bleibt unverändert."]],
    esc: [["{n} heeft nog niet gekozen", "{r} van {t} rijdt niet. Kies in de Planning."], ["{n} n’a pas encore choisi", "{r} de {t} est supprimé. Choisis dans la planification."], ["{n} hat noch nicht gewählt", "{r} um {t} fällt aus. Wähle in der Planung."]] }[kind];
  for (const s of S) { const l = s.lang === "fr" ? 1 : s.lang === "de" ? 2 : 0, f = (x) => x.replace("{t}", t).replace("{r}", rvNm(q.i)).replace("{b}", l === 1 ? q.i.bnf || q.i.bn : q.i.bn).replace("{n}", nm);
    try { const r = await pushOne(key, s, JSON.stringify({ title: ["HS · ", "CFH · ", "HE · "][l] + f(T[l][0]), body: f(T[l][1]), tag: "hs-rv-" + q.id, url: kind === "esc" ? "hs_diensten.html#planning" : "hs_in_dienst.html#keuze" })); if (r >= 200 && r < 300) n++; } catch (e) { /* volgende */ } }
  return n;
}
/* elke minuut: de ritten die aan de beurt zijn nakijken (dicht bij vertrek vaker), vragen maken, doorzetten naar de bijsturing of intrekken */
async function rvTick(env, A) {
  const now = Date.now(), td = rsDay(0), D = Object.keys(A).map((k) => A[k]).filter((v) => v && v.d === td && !v.vrij && (v.items || []).length), LA = (await kern(env, { op: "get", k: "rslive" })).v || {}, VR = (await kern(env, { op: "get", k: "rsvr" })).v || {}, L = { ...(LA[td] || {}) }, W = {};
  for (const k of Object.keys(LA)) if (k < td) W[k] = null;
  const wacht = (i) => { const l = i.t0 - now; return l < 36e5 ? 2 * 6e4 : l < 4 * 36e5 ? 10 * 6e4 : 30 * 6e4; }, T = {};
  D.forEach((v) => ((v.pend && v.pend.st === "open" && v.pend.items) || v.items).concat(v.items).forEach((i) => { if (i.k === "ns" && i.t0 > now - 5 * 6e4) T[rvKey(i)] = i; }));
  const due = Object.keys(T).map((k) => ({ k, i: T[k], te: L[k] ? now - L[k].t - wacht(T[k]) : 1e12 - T[k].t0 + now })).filter((x) => x.te > -5e3).sort((p, q) => q.te - p.te).slice(0, RV_MAX);
  await Promise.all(due.map(async (x) => { L[x.k] = await rvStand(env, x.i, L[x.k]); }));
  if (due.length) { for (const k of Object.keys(L)) if (!T[k] && +k.split("|")[2] < now - 3 * 36e5) delete L[k]; W[td] = L; }
  if (Object.keys(W).length) await kern(env, { op: "mmerge", k: "rslive", val: W });
  let n = 0, zwaar = 0; const Q = {};
  for (const k of Object.keys(VR)) { const q = VR[k]; if (q.d < td) { Q[k] = null; continue; } if (q.st !== "open") continue;
    const v = A[q.d + "|" + q.pid], s = L[rvKey(q.i)], in0 = v && (v.items || []).findIndex((i) => rvKey(i) === rvKey(q.i));
    if (!v || in0 < 0 || (v.pend && v.pend.st === "open")) { Q[k] = { ...q, st: "weg", at: now }; continue; } // dienst is al aangepast
    if (q.i.t0 < now - 30 * 6e4) { Q[k] = { ...q, st: "weg", at: now }; continue; }
    if (s && (s.k === "ok" || s.k === "dl")) { Q[k] = { ...q, st: "toch", at: now }; await rvPush(env, "toch", q); await rvDM(env, q, "Rit rijdt toch: " + q.nm, [rvNm(q.i) + " van " + dcHM(q.i.t0) + " naar " + q.i.bn + " rijdt weer. De dienst blijft zoals hij was."], 0x1fd38a, 0); n++; continue; }
    let q2 = q; const na = v.items.slice(in0 + 1).map(rvKey), R1 = (q.opties[0].it || []).find((i) => i.k === "ns");
    if (!zwaar && (JSON.stringify(na) !== JSON.stringify(q.na) || now - q.ot > 10 * 6e4 || (R1 && R1.t0 < now + 6e4))) { zwaar++; const O = await rvOpties(env, v, q.i, s && s.sid); if (O.length) q2 = { ...q, opties: O, na, ot: now, n: JSON.stringify(O) === JSON.stringify(q.opties) ? q.n : q.n + 1 }; }
    if (!q2.esc && now >= q2.tot) { q2 = { ...q2, esc: now }; await rvDM(env, q2, "Nog geen keuze: " + q.nm, [rvNm(q.i) + " van " + dcHM(q.i.t0) + " naar " + q.i.bn + " rijdt niet. Kies jij?"].concat(q2.opties.map((o) => "• " + rvOptTx(o))), 0xffc917, 1);
      const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, ik = Object.keys(P).find((p) => P[p].ik); if (ik && ik !== q.pid) await rvPush(env, "esc", q2, ik); n++; }
    if (q2 !== q) Q[k] = q2; }
  for (const v of D) { if (zwaar > 1 || (v.pend && v.pend.st === "open")) continue;
    for (const i of v.items) { const key = td + "|" + v.pid + "|" + rvKey(i); if (i.k !== "ns" || i.t0 < now - 5 * 6e4 || !(L[rvKey(i)] && L[rvKey(i)].k === "x")) continue;
      if (VR[key] && VR[key].st !== "toch") continue; if (zwaar > 1) break; zwaar++;
      const k = v.items.indexOf(i), O = await rvOpties(env, v, i, L[rvKey(i)].sid); if (!O.length) continue;
      const q = { id: "r" + now.toString(36) + Math.random().toString(36).slice(2, 6), n: 0, d: td, pid: v.pid, nm: v.nm || v.pid, fn: v.fn || "", i, na: v.items.slice(k + 1).map(rvKey), t: now, ot: now, tot: Math.max(now, Math.min(now + RV_ESC, i.t0 - 10 * 6e4)), st: "open", opties: O };
      const gepusht = await rvPush(env, "x", q); if (!gepusht) q.tot = now; if (q.tot <= now) q.esc = now; // niet bereikbaar of te kort: meteen ook naar de bijsturing
      const g = v.items[k + 1] && O[0].s === "later" && !(O[0].it || []).some((x) => rvKey(x) === rvKey(v.items[k + 1])) && v.items[k + 1].k === "ns" ? "Gevolg: " + rvNm(v.items[k + 1]) + " van " + dcHM(v.items[k + 1].t0) + " wordt gemist." : "";
      await rvDM(env, q, "Rit rijdt niet: " + q.nm, [rvNm(i) + ", " + dcHM(i.t0) + " " + i.an + " naar " + i.bn, g, q.esc ? "Kies wat er met de dienst gebeurt." : "De collega heeft de vraag ook gekregen, tot " + dcHM(q.tot) + ".", ""].concat(O.map((o) => "• " + rvOptTx(o))), 0xff4136, 1);
      Q[key] = q; n++; break; } } // per dienst één vraag tegelijk: de rest hangt van die keuze af
  if (Object.keys(Q).length) { const nu = (await kern(env, { op: "get", k: "rsvr" })).v || {}; // intussen gekozen? dan niet overschrijven
    for (const k of Object.keys(Q)) if (Q[k] && nu[k] && VR[k] && nu[k].st !== VR[k].st) delete Q[k]; if (Object.keys(Q).length) await kern(env, { op: "mmerge", k: "rsvr", val: Q }); }
  return n;
}
/* minuutklok: bijsturing na 10 min (of 5 min voor de eerste gewijzigde rit) nog niet bevestigd → herinnering; terugval van een aanvraag verlopen → melding.
   Elke melding maar één keer: het merkje staat in KV (verandert de dienst zelf niet, zodat een open editor niet botst). */
async function rsTick(env) {
  if (!env.HS_KV) return 0;
  const A = (await kern(env, { op: "get", k: "hsrooster" })).v || {}, now = Date.now(), td = rsDay(0); let n = 0;
  for (const k of Object.keys(A)) {
    const v = A[k]; if (!v || v.d !== td) continue;
    const p = v.pend, q = v.req;
    if (p && p.st === "open" && p.items) {
      const J = JSON.stringify, os = (v.items || []).map(J), c1 = (p.items.find((i) => os.indexOf(J(i)) < 0) || {}).t0 || Infinity;
      if (now - p.t >= 10 * 6e4 || c1 - now <= 5 * 6e4) { const mk = "rsm:rem:" + k + ":" + p.t; if (!(await env.HS_KV.get(mk))) { await env.HS_KV.put(mk, "1", { expirationTtl: 2 * 86400 }); await rsPush(env, null, "rem", v); n++; } }
    }
    if (q && q.st === "open" && now >= q.fb) { const mk = "rsm:fb:" + k + ":" + q.t; if (!(await env.HS_KV.get(mk))) { await env.HS_KV.put(mk, "1", { expirationTtl: 2 * 86400 }); await rsPush(env, null, "fb", v); n++; } }
  }
  n += await rvTick(env, A).catch((e) => { try { console.error("rvTick", (e && e.stack) || e); } catch (x) { /* log */ } return 0; });
  return n;
}
/* Koppelingen per dag in HsKern "rskop": { "YYYY-MM-DD": [{ id, p: [pid…], src: "plan"|"code"|"ploeg", t, by }] }. Een collega zit per dag in ten hoogste één groep.
   Ploegen in "hsploeg": { id: { nm, leden: [pid…], t } }. Codes (zelf koppelen) in "rskcode": { code: { pid, d, exp } } (5 minuten, één keer). */
const KOP_SRC = ["plan", "code", "ploeg", "vraag"];
function kopKort(nm) { const w = String(nm || "").trim().split(/\s+/).filter(Boolean); return w.length > 1 ? w[0] + " " + w[w.length - 1].charAt(0).toUpperCase() + "." : w[0] || ""; }
async function kopAll(env) { return (await kern(env, { op: "get", k: "rskop" })).v || {}; }
async function kopDay(env, d) { return ((await kopAll(env))[d] || []).map((g) => ({ id: g.id, p: g.p, src: g.src, t: g.t })); }
/* pids in één groep zetten (groepen met een van hen worden samengevoegd); ontkoppelen haalt één pid uit zijn groep */
function kopMerge(G, pids, src, by, now) {
  const hit = G.filter((g) => g.p.some((x) => pids.includes(x))), rest = G.filter((g) => !hit.includes(g));
  const p = [...new Set(hit.flatMap((g) => g.p).concat(pids))].slice(0, 8);
  rest.push({ id: (hit[0] && hit[0].id) || "k" + now.toString(36) + Math.random().toString(36).slice(2, 6), p, src: hit.length && hit[0].src !== src ? hit[0].src : src, t: now, by });
  return rest;
}
function kopDrop(G, pid) { return G.map((g) => ({ ...g, p: g.p.filter((x) => x !== pid) })).filter((g) => g.p.length > 1); }
async function kopSave(env, d, G, today) {
  const A = await kopAll(env), V = {}; V[d] = G.length ? G : null;
  for (const x of Object.keys(A)) if (x < rsDay(-7)) V[x] = null; // oude dagen opruimen
  await kern(env, { op: "mmerge", k: "rskop", val: V });
}
/* voor Mijn planning en HS In dienst: per dag je gekoppelde collega's met naam, functie, ritten en (vandaag) stand */
async function kopMine(env, pid, D, A) {
  const K = await kopAll(env), P = (await kern(env, { op: "get", k: "hspers" })).v || {}, SD = (await kern(env, { op: "get", k: "rsstand" })).v || {}, td = rsDay(0), out = {};
  D.forEach((d) => { const g = (K[d] || []).find((x) => x.p.includes(pid)); if (!g) return;
    out[d] = { id: g.id, src: g.src, met: g.p.filter((x) => x !== pid).map((x) => { const v = A[d + "|" + x], st = d === td ? SD[d + "|" + x] : null;
      return { pid: x, nm: kopKort((P[x] || {}).nm) || x, fn: (P[x] || {}).fn || "", items: v && !v.vrij ? (v.items || []).map((i) => ({ k: i.k, nr: i.nr || "", t0: i.t0, t1: i.t1, an: i.an || "", bn: i.bn || "" })) : [], st: st ? { k: st.k || "", t: st.t || 0 } : null }; }) }; });
  return out;
}
/* melding aan gekoppelde collega's als de dienst van een van hen verandert */
async function kopPush(env, ctx, kind, v) {
  const job = (async () => {
    if (!env.HS_KV || !v || !v.pid) return 0;
    const g = ((await kopAll(env))[v.d] || []).find((x) => x.p.includes(v.pid)); if (!g) return 0;
    const S = (await kern(env, { op: "get", k: "rspush" })).v || {}, nm = kopKort(v.nm) || v.pid, key = await vapidKeys(env.HS_KV), dg = v.d === rsDay(0);
    const T = { bij: [["Collega bijgestuurd", "{n} is bijgestuurd{d}. Kijk of je nog samen rijdt."], ["Collègue régulé", "{n} a été régulé{d}. Vérifie si vous roulez encore ensemble."], ["Kollege umdisponiert", "{n} wurde umdisponiert{d}. Prüfe, ob ihr noch zusammen fahrt."]],
      del: [["Collega rijdt niet mee", "De dienst van {n} is geschrapt{d}."], ["Collègue absent", "Le service de {n} est supprimé{d}."], ["Kollege fährt nicht mit", "Der Dienst von {n} wurde gestrichen{d}."]],
      kop: [["Samen op dienst", "Je rijdt{d} samen met {n}."], ["Service en commun", "Tu roules{d} avec {n}."], ["Gemeinsamer Dienst", "Du fährst{d} zusammen mit {n}."]] }[kind];
    let n = 0;
    for (const x of g.p) { if (x === v.pid) continue;
      for (const s of S[x] || []) { const L = s.lang === "fr" ? 1 : s.lang === "de" ? 2 : 0, dd = dg ? ["", "", ""][L] : [" op " + rsDayTx(v.d), " le " + v.d, " am " + v.d][L];
        try { const r = await pushOne(key, s, JSON.stringify({ title: ["HS · ", "CFH · ", "HE · "][L] + T[L][0], body: T[L][1].replace("{n}", nm).replace("{d}", dd), tag: "hs-kop-" + v.d, url: "hs_in_dienst.html#dienst" })); if (r >= 200 && r < 300) n++; } catch (e) { /* volgende */ } } }
    return n;
  })().catch(() => 0);
  if (ctx && ctx.waitUntil) { ctx.waitUntil(job); return 0; } return job;
}
/* aanhaken: een nieuwe dienst voor pid met de ritten van src vanaf item van, hetzelfde einde; aanmelden 15 min voor de eerste rit op het opstapstation (vandaag niet eerder dan nu) */
function haakDienst(src, van, pid, pp, by, d, today, now) {
  const items = src.items.slice(van).map((i) => ({ ...i })), f = items[0], b0 = f.k === "pz" && src.beg && van === 0 ? src.beg : { a: f.a || "", an: f.an || "", anf: f.anf || f.an || "" };
  const beg = b0.an ? { a: b0.a || "", an: b0.an, anf: b0.anf || b0.an, t: Math.max(f.t0 - 15 * 6e4, d === today ? Math.ceil(now / 6e4) * 6e4 : 0) } : null;
  return { d, pid, nm: pp.nm, fn: pp.fn || "", t: now, by, items, beg: beg && beg.t ? beg : null, end: src.end ? { ...src.end } : null, pend: null, bev: null, haak: { pid: src.pid, van, nr: f.nr || "" }, log: [] };
}
/* ritten waar je bij kunt aanhaken: alleen ritten (geen pauze/reserve) die vandaag nog niet weg zijn */
function haakRitten(src, d, today, now) { return (src.items || []).map((i, k) => ({ i, k })).filter((o) => (o.i.k === "rit" || o.i.k === "ns" || o.i.k === "ps") && (d !== today || o.i.t0 >= now - 2 * 6e4)); }
async function kopOp(env, ctx, me, adm, b, X) {
  const { all, today, now, okPid } = X, op = b.op, pm = adm ? null : await perms(env, me);
  const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, dienstFn = (x) => P[x] && ["mc", "co", "st", "vl", "bv"].includes(P[x].fn);
  /* eigen nummer: personeel zelf, of de beheerder met "Dit ben ik" */
  const self = me.pid || (adm ? Object.keys(P).find((x) => P[x].ik) || "" : "");
  if (op === "kop") { // A: koppelen in de planning (beheerder; verkeersleiding alleen vandaag)
    const d = RS_DAY.test(b.d || "") ? b.d : ""; if (!d || d < today) return [{ ok: false, error: "dag" }, 400];
    if (!adm && !(can(pm, "plbij") && d === today)) return [{ ok: false, error: "rol" }, 403];
    const pids = [...new Set((Array.isArray(b.pids) ? b.pids : []).map(okPid).filter(Boolean))]; if (pids.length < 2 || pids.length > 8) return [{ ok: false, error: "pids" }, 400];
    if (!pids.every((x) => P[x])) return [{ ok: false, error: "pers" }, 400];
    const A = await all(); if (!pids.every((x) => A[d + "|" + x] && !A[d + "|" + x].vrij)) return [{ ok: false, error: "geendienst" }, 400];
    const G = kopMerge((await kopAll(env))[d] || [], pids, "plan", me.pid || "beheer", now); await kopSave(env, d, G, today);
    for (const x of pids) kopPush(env, ctx, "kop", A[d + "|" + x]);
    return [{ ok: true, kop: G.map((g) => ({ id: g.id, p: g.p, src: g.src, t: g.t })) }];
  }
  if (op === "ontkop") { // uit de groep halen: planner, of jezelf (vandaag)
    const d = RS_DAY.test(b.d || "") ? b.d : "", pid = okPid(b.pid); if (!d || !pid || d < today) return [{ ok: false, error: "pid" }, 400];
    if (!adm && !(can(pm, "plbij") && d === today) && !(pid === self && d === today)) return [{ ok: false, error: "rol" }, 403];
    const G = kopDrop((await kopAll(env))[d] || [], pid); await kopSave(env, d, G, today);
    return [{ ok: true, kop: G.map((g) => ({ id: g.id, p: g.p, src: g.src, t: g.t })) }];
  }
  if (op === "kcode") { // B: code tonen (vandaag, 5 minuten)
    if (!self || !dienstFn(self)) return [{ ok: false, error: "rol" }, 403];
    const C = (await kern(env, { op: "get", k: "rskcode" })).v || {}, V = {}; for (const c of Object.keys(C)) if (C[c].exp < now || C[c].pid === self) V[c] = null;
    let code = ""; for (let i = 0; i < 20 && (!code || (C[code] && C[code].exp >= now)); i++) code = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
    V[code] = { pid: self, d: today, exp: now + 5 * 6e4 }; await kern(env, { op: "mmerge", k: "rskcode", val: V });
    return [{ ok: true, code, exp: now + 5 * 6e4 }];
  }
  if (op === "kjoin") { // B: code van een collega invoeren
    if (!self || !dienstFn(self)) return [{ ok: false, error: "rol" }, 403];
    const rl = await rlTake(env, "kjoin:" + self, { max: 10, ttl: 6e5 }); if (!rl.go) return [{ ok: false, error: "veel" }, 429];
    const code = String(b.code || "").replace(/\D/g, ""), C = (await kern(env, { op: "get", k: "rskcode" })).v || {}, c = C[code];
    if (!c || c.exp < now || c.d !== today) return [{ ok: false, error: "code" }, 400];
    if (c.pid === self) return [{ ok: false, error: "zelf" }, 400];
    await kern(env, { op: "mmerge", k: "rskcode", val: { [code]: null } });
    const G = kopMerge((await kopAll(env))[today] || [], [c.pid, self], "code", self, now); await kopSave(env, today, G, today);
    const A = await all(); kopPush(env, ctx, "kop", A[today + "|" + self] || { d: today, pid: self, nm: (P[self] || {}).nm });
    return [{ ok: true, met: { pid: c.pid, nm: kopKort((P[c.pid] || {}).nm) || c.pid, fn: (P[c.pid] || {}).fn || "" } }];
  }
  /* D: zelf aanhaken bij een gekoppelde collega die vandaag dienst heeft: een aanvraag bij de bijsturing (HsKern "rshaak", key vandaag|pid) */
  if (op === "haak" || op === "haakweg") {
    if (!self || !dienstFn(self)) return [{ ok: false, error: "rol" }, 403];
    const key = today + "|" + self, H = (await kern(env, { op: "get", k: "rshaak" })).v || {}, mijn = H[key] || null;
    if (op === "haakweg") { if (!mijn || mijn.st !== "open") return [{ ok: false, error: "al" }, 409]; await kern(env, { op: "mmerge", k: "rshaak", val: { [key]: null } }); return [{ ok: true }]; }
    const A = await all(), eig = A[key]; if (eig && ((eig.items || []).length || eig.vrij)) return [{ ok: false, error: "heb" }, 409];
    const G = ((await kopAll(env))[today] || []).find((g) => g.p.includes(self)), opties = [];
    for (const x of G ? G.p : []) { if (x === self) continue; const v = A[today + "|" + x]; if (!v || v.vrij || !(v.items || []).length) continue;
      const R = haakRitten(v, today, today, now); if (R.length) opties.push({ pid: x, nm: kopKort((P[x] || {}).nm) || x, fn: (P[x] || {}).fn || "", ritten: R.map((o) => ({ van: o.k, t0: o.i.t0, t1: o.i.t1, nr: o.i.nr || "", c: o.i.c || "", k: o.i.k, an: o.i.an || "", anf: o.i.anf || o.i.an || "", bn: o.i.bn || "", bnf: o.i.bnf || o.i.bn || "" })) }); }
    if (!b.bron) return [{ ok: true, opties, vraag: mijn }];
    const o = opties.find((x) => x.pid === okPid(b.bron)); if (!o) return [{ ok: false, error: "bron" }, 400];
    const r = o.ritten.find((x) => x.van === Math.floor(+b.van)); if (!r) return [{ ok: false, error: "van" }, 400];
    if (mijn && mijn.st === "open" && now - mijn.t < 2000) return [{ ok: true, vraag: mijn }];
    const V = { [key]: { d: today, pid: self, nm: (P[self] || {}).nm || self, fn: (P[self] || {}).fn || "", bron: o.pid, bnm: o.nm, van: r.van, nr: r.nr, c: r.c, t0: r.t0, an: r.an, anf: r.anf, t: now, st: "open" } };
    for (const k of Object.keys(H)) if (k.slice(0, 10) < today) V[k] = null; // oude dagen opruimen
    await kern(env, { op: "mmerge", k: "rshaak", val: V });
    await rsDM(env, ctx, "Aanhaken gevraagd: " + V[key].nm, { d: today, pid: self }, ["Wil aanhaken bij " + o.nm + " vanaf " + ((r.c ? r.c + " " : "") + r.nr).trim() + " om " + dcHM(r.t0) + " in " + r.an + ".", "Goedkeuren of afwijzen in HS-Diensten → Planning."], 0xffc917);
    await audit(env, { pid: self, a: "haak.vraag", bron: o.pid, nr: r.nr });
    return [{ ok: true, vraag: V[key] }];
  }
  if (op === "haakok") { // bijsturing (beheerder of verkeersleiding): aanvraag goedkeuren of afwijzen
    if (!adm && !can(pm, "plbij")) return [{ ok: false, error: "rol" }, 403];
    const pid = okPid(b.pid), key = today + "|" + pid, H = (await kern(env, { op: "get", k: "rshaak" })).v || {}, q = H[key];
    if (!pid || !q || q.st !== "open") return [{ ok: false, error: "al" }, 409];
    const by = me.pid || "beheer", klaar = (st, x) => kern(env, { op: "mmerge", k: "rshaak", val: { [key]: Object.assign({}, q, { st, rsp: now, by }, x || {}) } });
    if (!b.ok) { await klaar("nee"); rsPush(env, ctx, "haaknee", { d: today, pid }); await audit(env, { pid: me.pid || "", a: "haak.nee", wie: pid }); return [{ ok: true, st: "nee" }]; }
    const A = await all(), src = A[today + "|" + q.bron], cur = A[key];
    if (cur && ((cur.items || []).length || cur.vrij)) { await klaar("nee", { why: "heb" }); return [{ ok: false, error: "heb" }, 409]; }
    if (!src || src.vrij || !haakRitten(src, today, today, now).some((o) => o.k === q.van && (o.i.nr || "") === q.nr)) return [{ ok: false, error: "voorbij" }, 409];
    const v = haakDienst(src, q.van, pid, P[pid] || { nm: q.nm, fn: q.fn }, by, today, today, now);
    rsLog(v, "plan", "aangehaakt bij " + q.bnm + (q.nr ? " vanaf " + q.nr : "") + " (aanvraag, goedgekeurd)");
    const r = await kern(env, { op: "mcas", k: "hsrooster", key, rev: cur ? cur.rev || 0 : 0, val: v, prune: rsDay(-14) });
    if (!r.ok) return [{ ok: false, error: "rev" }, 409];
    await klaar("ok"); rsPush(env, ctx, "plan", r.val);
    const G = kopMerge((await kopAll(env))[today] || [], [q.bron, pid], "code", by, now); await kopSave(env, today, G, today);
    await audit(env, { pid: me.pid || "", a: "haak.ok", wie: pid, bron: q.bron });
    return [{ ok: true, st: "ok", dienst: r.val }];
  }
  /* E: dienst "Bijsturing" (HS-Diensten): de bijsturing vragen je aan een collega te koppelen, vandaag of de komende 6 dagen (HsKern "rskv", key dag|pid).
     Heb je die dag zelf dienst: alleen koppelen. Geen dienst: aanhaken vanaf een rit van de collega. */
  if (op === "kv" || op === "kvweg") {
    if (!self || !dienstFn(self)) return [{ ok: false, error: "rol" }, 403];
    const Q = (await kern(env, { op: "get", k: "rskv" })).v || {}, d = RS_DAY.test(b.d || "") ? b.d : "";
    if (op === "kvweg") { const q = Q[d + "|" + self]; if (!q || q.st !== "open") return [{ ok: false, error: "al" }, 409]; await kern(env, { op: "mmerge", k: "rskv", val: { [d + "|" + self]: null } }); return [{ ok: true }]; }
    const A = await all(), K = await kopAll(env), heeft = (v) => !!v && !v.vrij && (v.items || []).length > 0, span = (v) => ({ t0: v.beg ? v.beg.t : v.items[0].t0, t1: v.end ? v.end.t : v.items[v.items.length - 1].t1 });
    const dag = (x) => { const eig = A[x + "|" + self], g = (K[x] || []).find((y) => y.p.includes(self)), col = [];
      for (const y of Object.keys(P)) { if (y === self || !dienstFn(y)) continue; const v = A[x + "|" + y]; if (!heeft(v)) continue; const s = span(v); if (x === today && s.t1 < now) continue;
        const L = v.items[v.items.length - 1], ritten = haakRitten(v, x, today, now).map((o) => ({ van: o.k, t0: o.i.t0, nr: o.i.nr || "", c: o.i.c || "", an: o.i.an || "", anf: o.i.anf || o.i.an || "", bn: o.i.bn || "", bnf: o.i.bnf || o.i.bn || "" }));
        col.push({ pid: y, nm: kopKort(P[y].nm) || y, fn: P[y].fn, ...s, an: v.beg ? v.beg.an : v.items[0].an || "", bn: v.end ? v.end.an : L.bn || L.an || "", kop: !!g && g.p.includes(y), ritten }); }
      col.sort((m, n) => m.t0 - n.t0); return { d: x, eigen: heeft(eig) ? span(eig) : null, vrij: (eig && eig.vrij) || "", col }; };
    if (!b.met) { const V = []; for (let k = 0; k < 7; k++) V.push(dag(rsDay(k))); return [{ ok: true, self, today, now, dagen: V, vragen: Object.keys(Q).filter((k) => Q[k].pid === self && k.slice(0, 10) >= today).map((k) => Q[k]).sort((m, n) => (m.d < n.d ? -1 : 1)) }]; }
    if (!d || d < today || d > rsDay(6)) return [{ ok: false, error: "dag" }, 400];
    const D = dag(d), c = D.col.find((y) => y.pid === okPid(b.met)); if (D.vrij) return [{ ok: false, error: "vrij" }, 409]; if (!c) return [{ ok: false, error: "geendienst" }, 400]; if (c.kop && D.eigen) return [{ ok: false, error: "alkop" }, 409];
    const r = D.eigen ? null : c.ritten.find((y) => y.van === Math.floor(+b.van)); if (!D.eigen && !r) return [{ ok: false, error: "van" }, 400];
    const rl = await rlTake(env, "kv:" + self, { max: 20, ttl: 36e5 }); if (!rl.go) return [{ ok: false, error: "veel" }, 429];
    const q = { d, pid: self, nm: P[self].nm || self, fn: P[self].fn || "", met: c.pid, mnm: c.nm, kind: r ? "haak" : "kop", ...(r ? { van: r.van, nr: r.nr, c: r.c, t0: r.t0, an: r.an, anf: r.anf } : {}), x: rsTxt(b.x, 140), t: now, st: "open" }, V = { [d + "|" + self]: q };
    for (const k of Object.keys(Q)) if (k.slice(0, 10) < today) V[k] = null; // oude dagen opruimen
    await kern(env, { op: "mmerge", k: "rskv", val: V });
    await rsDM(env, ctx, "Koppelen gevraagd: " + q.nm, { d, pid: self }, ["Wil op " + rsDayTx(d) + " gekoppeld worden aan " + c.nm + (r ? " en aanhaken vanaf " + ((r.c ? r.c + " " : "") + r.nr).trim() + " om " + dcHM(r.t0) + " in " + r.an : "") + ".", q.x ? "“" + q.x + "”" : "", "Goedkeuren of afwijzen in HS-Diensten → Planning."], 0xffc917);
    await audit(env, { pid: self, a: "kop.vraag", bron: c.pid, d });
    return [{ ok: true, vraag: q }];
  }
  if (op === "kvok") { // bijsturing: koppelvraag goedkeuren of afwijzen (verkeersleiding alleen vandaag)
    const d = RS_DAY.test(b.d || "") ? b.d : "", pid = okPid(b.pid), key = d + "|" + pid;
    if (!adm && !(can(pm, "plbij") && d === today)) return [{ ok: false, error: "rol" }, 403];
    const q = ((await kern(env, { op: "get", k: "rskv" })).v || {})[key]; if (!q || q.st !== "open" || d < today) return [{ ok: false, error: "al" }, 409];
    const by = me.pid || "beheer", klaar = (st) => kern(env, { op: "mmerge", k: "rskv", val: { [key]: Object.assign({}, q, { st, rsp: now, by }) } });
    if (!b.ok) { await klaar("nee"); rsPush(env, ctx, "kvnee", { d, pid }); await audit(env, { pid: me.pid || "", a: "kop.nee", wie: pid }); return [{ ok: true, st: "nee" }]; }
    const A = await all(), src = A[d + "|" + q.met], cur = A[key], heb = !!cur && (cur.items || []).length > 0; let dienst = null;
    if (cur && cur.vrij) return [{ ok: false, error: "heb" }, 409];
    if (!src || src.vrij || !(src.items || []).length) return [{ ok: false, error: "voorbij" }, 409];
    if (!heb) { // (nog) geen eigen dienst: aanhaken vanaf de gekozen rit
      if (q.kind !== "haak" || !haakRitten(src, d, today, now).some((o) => o.k === q.van && (o.i.nr || "") === q.nr)) return [{ ok: false, error: "voorbij" }, 409];
      const v = haakDienst(src, q.van, pid, P[pid] || { nm: q.nm, fn: q.fn }, by, d, today, now); rsLog(v, "plan", "aangehaakt bij " + q.mnm + (q.nr ? " vanaf " + q.nr : "") + " (aanvraag, goedgekeurd)");
      const r = await kern(env, { op: "mcas", k: "hsrooster", key, rev: cur ? cur.rev || 0 : 0, val: v, prune: rsDay(-14) }); if (!r.ok) return [{ ok: false, error: "rev" }, 409];
      dienst = r.val; rsPush(env, ctx, "plan", r.val); }
    await klaar("ok");
    const G = kopMerge((await kopAll(env))[d] || [], [q.met, pid], "vraag", by, now); await kopSave(env, d, G, today);
    kopPush(env, ctx, "kop", src); kopPush(env, ctx, "kop", dienst || cur);
    await audit(env, { pid: me.pid || "", a: "kop.ok", wie: pid, bron: q.met });
    return [{ ok: true, st: "ok", kind: dienst ? "haak" : "kop" }];
  }
  /* C: ploegen (alleen beheerder) */
  if (!adm) return [{ ok: false, error: "rol" }, 403];
  const PL = (await kern(env, { op: "get", k: "hsploeg" })).v || {};
  if (op === "plg") return [{ ok: true, ploegen: PL }];
  if (op === "plgsave") {
    const id = /^p[a-z0-9]{3,16}$/.test(b.id || "") ? b.id : "p" + now.toString(36), nm = rsTxt(b.nm, 40), leden = [...new Set((Array.isArray(b.leden) ? b.leden : []).map(okPid).filter((x) => x && P[x]))].slice(0, 12);
    if (!nm) return [{ ok: false, error: "naam" }, 400]; if (leden.length < 2) return [{ ok: false, error: "leden" }, 400];
    await kern(env, { op: "mset", k: "hsploeg", key: id, val: { nm, leden, t: now } }); await audit(env, { pid: me.pid || "", a: "ploeg.save", id });
    return [{ ok: true, id, ploeg: { nm, leden, t: now } }];
  }
  if (op === "plgdel") { if (!PL[b.id]) return [{ ok: false, error: "geen" }, 404]; await kern(env, { op: "mset", k: "hsploeg", key: b.id, val: null }); return [{ ok: true }]; }
  if (op === "plgplan") { // hele ploeg dezelfde ritten op een of meer dagen; bestaande diensten blijven staan (worden gemeld)
    const pl = PL[b.id]; if (!pl) return [{ ok: false, error: "geen" }, 404];
    const days = [...new Set((Array.isArray(b.days) ? b.days : []).filter((x) => RS_DAY.test(x) && x >= today))].slice(0, 14); if (!days.length) return [{ ok: false, error: "dag" }, 400];
    const items0 = rsItems(b.items); if (typeof items0 === "string") return [{ ok: false, error: items0 }, 400]; if (!items0.length) return [{ ok: false, error: "items" }, 400];
    const d0 = b.d || days[0], shift = (d) => (Date.parse(d + "T12:00:00Z") - Date.parse(d0 + "T12:00:00Z"));
    const beg0 = rsEnd(b.beg), end0 = rsEnd(b.end); if (beg0 === "ends" || end0 === "ends") return [{ ok: false, error: "ends" }, 400];
    const res = { gepland: [], bezet: [] };
    for (const d of days) {
      const sh = shift(d), it = items0.map((i) => ({ ...i, t0: i.t0 + sh, t1: i.t1 + sh })), beg = beg0 ? { ...beg0, t: beg0.t + sh } : null, end = end0 ? { ...end0, t: end0.t + sh } : null;
      if (d === today && it[0].t0 <= now) { res.bezet.push(...pl.leden.map((x) => d + "|" + x)); continue; }
      const ok = [];
      for (const x of pl.leden) { const key = d + "|" + x, A = await all(), cur = A[key];
        if (cur && ((cur.items || []).length || cur.vrij)) { res.bezet.push(key); continue; }
        const v = { d, pid: x, nm: P[x].nm, fn: P[x].fn || "", t: now, by: me.pid || "beheer", items: it, beg, end, pend: null, bev: null, ploeg: b.id, log: [] };
        rsLog(v, "plan", "dienst gepland (ploeg " + pl.nm + ")");
        const r = await kern(env, { op: "mcas", k: "hsrooster", key, rev: cur ? cur.rev || 0 : 0, val: v, prune: rsDay(-14) });
        if (r.ok) { ok.push(x); res.gepland.push(key); rsPush(env, ctx, "plan", r.val); } else res.bezet.push(key); }
      if (ok.length > 1) { const G = kopMerge((await kopAll(env))[d] || [], ok, "ploeg", me.pid || "beheer", now); await kopSave(env, d, G, today); }
    }
    return [{ ok: true, ...res }];
  }
  if (op === "plghaak") { // aanhaken: een lid van de ploeg heeft die dag al dienst (of is al in dienst); de anderen krijgen vanaf een rit dezelfde ritten en hetzelfde einde
    const pl = PL[b.id]; if (!pl) return [{ ok: false, error: "geen" }, 404];
    const d = RS_DAY.test(b.d || "") ? b.d : ""; if (!d || d < today) return [{ ok: false, error: "dag" }, 400];
    const bron = okPid(b.bron); if (!bron || !pl.leden.includes(bron)) return [{ ok: false, error: "bron" }, 400];
    const A = await all(), src = A[d + "|" + bron]; if (!src || src.vrij || !(src.items || []).length) return [{ ok: false, error: "geendienst" }, 400];
    const I = src.items, van = Math.floor(+b.van); if (!(van >= 0 && van < I.length)) return [{ ok: false, error: "van" }, 400];
    if (d === today && I[van].t0 < now - 2 * 6e4) return [{ ok: false, error: "voorbij" }, 400];
    const f = I[van];
    const want = Array.isArray(b.pids) && b.pids.length ? b.pids.map(okPid) : pl.leden, doel = [...new Set(want)].filter((x) => x && x !== bron && pl.leden.includes(x) && P[x]);
    const res = { gepland: [], bezet: [] }, ok = [], bnm = kopKort((P[bron] || {}).nm) || bron;
    for (const x of doel) { const key = d + "|" + x, cur = (await all())[key];
      if (cur && ((cur.items || []).length || cur.vrij)) { res.bezet.push(key); continue; }
      const v = haakDienst(src, van, x, P[x], me.pid || "beheer", d, today, now); v.ploeg = b.id;
      rsLog(v, "plan", "aangehaakt bij " + bnm + (f.nr ? " vanaf " + f.nr : "") + " (ploeg " + pl.nm + ")");
      const r = await kern(env, { op: "mcas", k: "hsrooster", key, rev: cur ? cur.rev || 0 : 0, val: v, prune: rsDay(-14) });
      if (r.ok) { ok.push(x); res.gepland.push(key); rsPush(env, ctx, "plan", r.val); } else res.bezet.push(key); }
    if (ok.length) { const G = kopMerge((await kopAll(env))[d] || [], [bron].concat(ok), "ploeg", me.pid || "beheer", now); await kopSave(env, d, G, today); kopPush(env, ctx, "kop", src); }
    await audit(env, { pid: me.pid || "", a: "ploeg.haak", id: b.id, bron, n: ok.length });
    return [{ ok: true, ...res }];
  }
  return [{ ok: false, error: "op" }, 400];
}
async function rooster(env, ctx, me, b) {
  const adm = me.role !== "pers", now = Date.now(), today = rsDay(0), op = String(b.op || "");
  const okPid = (x) => { x = String(x || "").trim().toUpperCase(); return /^[A-Z0-9-]{1,12}$/.test(x) ? x : ""; };
  const all = async () => (await kern(env, { op: "get", k: "hsrooster" })).v || {};
  const cas = (key, rev, val) => kern(env, { op: "mcas", k: "hsrooster", key, rev, val, prune: rsDay(-14) });
  // één dienst aanpassen met een paar nieuwe pogingen als iemand er net tussen kwam (alleen voor acties die op de laatste stand mogen werken)
  const upd = async (key, fn) => { for (let i = 0; i < 4; i++) { const c = (await all())[key]; if (!c) return [{ ok: false, error: "geen" }, 404]; const v = structuredClone(c), e = fn(v); if (e) return e;
    const r = await kern(env, { op: "mcas", k: "hsrooster", key, rev: c.rev || 0, val: v }); if (r.ok) return [{ ok: true, dienst: r.val }]; } return [{ ok: false, error: "druk" }, 409]; };
  if (op === "mine") {
    const pid = me.pid || (adm ? okPid(b.pid) : ""); if (!pid) return [{ ok: true, pid: "", list: [] }];
    const A = await all(), n = Math.max(2, Math.min(7, Math.round(+b.n) || 2)), D = []; for (let k = 0; k < n; k++) D.push(rsDay(k)); // HS In dienst: vandaag en morgen; Mijn planning: tot 7 dagen
    const list = D.map((d) => A[d + "|" + pid]).filter(Boolean), nm = (list[0] && list[0].nm) || (await persNm(env, pid)) || "";
    const stand = ((await kern(env, { op: "get", k: "rsstand" })).v || {})[today + "|" + pid] || null; // je laatste stand uit HS In dienst (ook van een ander toestel)
    const haak = ((await kern(env, { op: "get", k: "rshaak" })).v || {})[today + "|" + pid] || null;
    return [{ ok: true, pid, now, today, nm, list, stand, haak, kop: await kopMine(env, pid, D, A), ...(await rvLijst(env, today, pid)) }];
  }
  if (op === "team") { // planning van collega's (Mijn planning → Collega's): alleen lezen, alleen voor wie een dienstfunctie heeft
    const pm = await perms(env, me); if (!can(pm, "dienst")) return [{ ok: false, error: "rol" }, 403];
    const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, A = await all(), D = []; for (let k = 0; k < 7; k++) D.push(rsDay(k));
    const kort = (nm) => { const w = String(nm || "").trim().split(/\s+/).filter(Boolean); return w.length > 1 ? w[0] + " " + w[w.length - 1].charAt(0).toUpperCase() + "." : w[0] || ""; }; // voornaam + initiaal
    const st = (x) => x ? { an: rsTxt(x.an, 60), anf: rsTxt(x.anf || x.an, 60), t: +x.t || 0 } : null;
    const it = (i) => { const o = { k: i.k, an: i.an || "", anf: i.anf || i.an || "", t0: i.t0, t1: i.t1 };
      ["c", "nr", "op", "bn", "bnf", "sp", "sp2"].forEach((f) => { if (i[f]) o[f] = i[f]; }); if (i.pg) o.pg = 1; if (/^NS:/.test(i.a || "")) o.a = i.a; return o; };
    const ppl = Object.keys(P).filter((pid) => pid !== (me.pid || "") && ["mc", "co", "st", "vl", "bv"].includes(P[pid].fn)).map((pid) => ({ pid, nm: kort(P[pid].nm) || pid, fn: P[pid].fn }));
    const days = {}; D.forEach((d) => { days[d] = {}; ppl.forEach((x) => { const v = A[d + "|" + x.pid]; if (!v || v.vrij || !(v.items || []).length) return; // vrij en verlof = geen dienst (zonder reden)
      days[d][x.pid] = { beg: st(v.beg), end: st(v.end), items: v.items.map(it) }; }); }); // alleen de geldende dienst: geen akkoord, aanvragen, open bijsturing of logboek
    return [{ ok: true, today, now, ppl, days }];
  }
  if (op === "psub") { // meldingen over je dienst aan of uit (b.sub = PushSubscription, b.uit = uitzetten)
    const pid = me.pid || (adm ? okPid(b.pid) : ""); if (!pid) return [{ ok: false, error: "pid" }, 400];
    const sub = b.sub || {}, ep = String(sub.endpoint || b.endpoint || ""); if (!pushHostOk(ep)) return [{ ok: false, error: "endpoint" }, 400];
    const P = (await kern(env, { op: "get", k: "rspush" })).v || {}; let L = (P[pid] || []).filter((x) => x.endpoint !== ep);
    if (!b.uit) {
      const k = sub.keys || {}; if (!k.p256dh || !k.auth || ub64u(k.p256dh).length !== 65 || ub64u(k.auth).length !== 16) return [{ ok: false, error: "keys" }, 400];
      L = [{ endpoint: ep, p256dh: k.p256dh, auth: k.auth, lang: ["nl", "fr", "de"].includes(b.lang) ? b.lang : "nl", t: now }].concat(L).slice(0, 5);
    }
    await kern(env, { op: "mset", k: "rspush", key: pid, val: L.length ? L : null });
    if (!b.uit && b.test) await rsPush(env, null, "test", { pid, d: today, items: [] });
    return [{ ok: true, on: !b.uit, n: L.length }];
  }
  if (op === "pstat") { const pid = me.pid || (adm ? okPid(b.pid) : ""), ep = String(b.endpoint || ""); const L = ((await kern(env, { op: "get", k: "rspush" })).v || {})[pid] || []; return [{ ok: true, on: !!L.find((x) => x.endpoint === ep) }]; }
  if (op === "uit") { // collega gaat uit dienst: in het logboek, en een seintje als het niet op het geplande station is
    const pid = me.pid || (adm ? okPid(b.pid) : ""), key = today + "|" + pid, st = rsTxt(b.st, 60); if (!pid) return [{ ok: false, error: "pid" }, 400];
    let dm = null;
    const r = await upd(key, (v) => { const E = v.end, plan = E ? E.an : "", elders = !!(E && st && st.toLowerCase() !== String(E.an || "").toLowerCase() && st.toLowerCase() !== String(E.anf || "").toLowerCase());
      v.uit = { t: now, st, elders }; rsLog(v, "uit", "uit dienst" + (st ? " in " + st : "") + (elders ? " (gepland: " + plan + ")" : ""));
      if (elders) dm = ["Uit dienst op een ander station: " + (v.nm || pid), st + " in plaats van " + plan + " om " + dcHM(now) + "."]; return null; });
    if (r[0].ok && dm) await rsDM(env, ctx, dm[0], r[0].dienst, [dm[1]], 0xffb020);
    return r;
  }
  if (op === "stand") { // HS In dienst geeft door waar je bent (aangemeld, in de trein, pauze): voor "Wie is waar" in HS-Diensten. Geen locatie, alleen wat je zelf invult.
    const pid = me.pid || (adm ? okPid(b.pid) : ""); if (!pid) return [{ ok: false, error: "pid" }, 400];
    const k = ["in", "rit", "pz"].includes(b.k) ? b.k : "", key = today + "|" + pid; if (!k) return [{ ok: false, error: "k" }, 400];
    if (!(await all())[key]) return [{ ok: false, error: "geen" }, 404];
    // apart van de dienst (HsKern "rsstand"), zodat de rev van de dienst niet verandert terwijl de beheerder bijstuurt
    await kern(env, { op: "mset", k: "rsstand", key, pk: today, val: { t: now, k, st: rsTxt(b.st, 60), tr: rsTxt(b.tr, 20), off: rsTxt(b.off, 60) } }); // pk: oude dagen weg
    return [{ ok: true }];
  }
  if (op === "bev") { // planning accepteren (Mijn planning, HS In dienst): eigen dienst van vandaag tot 6 dagen vooruit
    const d = RS_DAY.test(b.d || "") ? b.d : today, pid = me.pid || (adm ? okPid(b.pid) : ""); if (!pid) return [{ ok: false, error: "pid" }, 400];
    // met de hoofdcode (geen personeelsnummer) alleen voor het eigen nummer van de beheerder ("Dit ben ik" in HS-personeel)
    if (!me.pid && !(((await kern(env, { op: "get", k: "hspers" })).v || {})[pid] || {}).ik) return [{ ok: false, error: "ik" }, 403];
    if (d < today || d > rsDay(6)) return [{ ok: false, error: "dag" }, 400];
    const r = await upd(d + "|" + pid, (v) => {
      if (v.pend && v.pend.st === "open") return [{ ok: false, error: "pend", dienst: v }, 409];
      if (v.vrij) return [{ ok: false, error: "vrij", dienst: v }, 409];
      if (v.bev) return [{ ok: false, error: "al", dienst: v }, 409];
      v.bev = { t: now }; rsLog(v, "bev", "planning geaccepteerd"); return null;
    });
    if (r[0].ok) { const v = r[0].dienst, I = v.items || [], B = v.beg, E = v.end;
      await rsDM(env, ctx, "Planning geaccepteerd: " + (v.nm || pid), v, [rsDayTx(d) + (I.length ? " · " + dcHM(B ? B.t : I[0].t0) + "–" + dcHM(E ? E.t : I[I.length - 1].t1) : ""), B || E ? "Aanmelden in " + ((B && B.an) || "?") + ", uit dienst in " + ((E && E.an) || "?") : ""], 0x1fd38a); }
    return r;
  }
  if (op === "ack" || op === "req") {
    const d = RS_DAY.test(b.d || "") ? b.d : today, pid = me.pid || (adm ? okPid(b.pid) : ""); if (!pid) return [{ ok: false, error: "pid" }, 400];
    if (d !== today) return [{ ok: false, error: "dag" }, 400];
    // met de hoofdcode alleen voor het eigen nummer van de beheerder ("Dit ben ik"), net als bij "bev"
    if (!me.pid && !(((await kern(env, { op: "get", k: "hspers" })).v || {})[pid] || {}).ik) return [{ ok: false, error: "ik" }, 403];
    const key = d + "|" + pid; let dm = null;
    const r = await upd(key, (v) => {
      if (op === "ack") {
        if (!v.pend || v.pend.st !== "open") return [{ ok: false, error: "al", dienst: v }, 409];
        if (b.ok) { v.items = v.pend.items; if ("beg" in v.pend) v.beg = v.pend.beg; if ("end" in v.pend) v.end = v.pend.end; v.pend = Object.assign({}, v.pend, { st: "ok", at: now, items: undefined, old: undefined, beg: undefined, end: undefined }); v.bev = { t: now }; rsLog(v, "ok", "akkoord"); dm = ["Bijsturing geaccepteerd: " + (v.nm || pid), "Akkoord met de bijgestuurde dienst van vandaag.", 0x1fd38a]; }
        else { const w = RS_WHY.includes(b.why) ? b.why : "anders"; v.pend.st = "nok"; v.pend.at = now; v.pend.why = w; v.pend.x = rsTxt(b.x, 140); rsLog(v, "nok", RS_WTX[w] + (v.pend.x ? ": " + v.pend.x : "")); dm = ["Niet akkoord: " + (v.nm || pid), RS_WTX[w] + (v.pend.x ? " · " + v.pend.x : ""), 0xff4136]; }
      } else {
        const w = RS_WHY.includes(b.why) ? b.why : "anders", wh = b.wh && typeof b.wh === "object" ? b.wh : {};
        v.req = { t: now, why: w, x: rsTxt(b.x, 140), wh: { st: rsTxt(wh.st, 60), tr: rsTxt(wh.tr, 20), nx: rsTxt(wh.nx, 60) }, st: "open", fb: rsFb(v, now) };
        rsLog(v, "req", RS_WTX[w] + (v.req.x ? ": " + v.req.x : ""));
        dm = ["Bijsturing gevraagd: " + (v.nm || pid), [RS_WTX[w] + (v.req.x ? " · " + v.req.x : ""), v.req.wh.st ? "Nu: " + v.req.wh.st + (v.req.wh.tr ? " · trein " + v.req.wh.tr : "") : "", v.req.wh.nx ? "Volgende rit: " + v.req.wh.nx : "", "Terugval om " + dcHM(v.req.fb) + " als er geen reactie is."].filter(Boolean).join("\n"), 0xff4136];
      }
      return null;
    });
    if (r[0].ok && dm) await rsDM(env, ctx, dm[0], r[0].dienst, [dm[1]], dm[2]);
    return r;
  }
  /* ---------- collega's koppelen: in de planning (A), zelf met een code (B), ploegen (C) ---------- */
  if (/^(kop|ontkop|kcode|kjoin|plg|plgsave|plgdel|plgplan|plghaak|haak|haakweg|haakok|kv|kvweg|kvok)$/.test(op)) return kopOp(env, ctx, me, adm, b, { all, today, now, okPid });
  if (op === "rvkies" || op === "rvgezien") return rvOp(env, ctx, me, adm, b);
  const pm = adm ? null : await perms(env, me);
  if (!adm && !(op === "list" && can(pm, "plview")) && !((op === "save" || op === "keep") && can(pm, "plbij"))) return [{ ok: false, error: "rol" }, 403];
  if (op === "list") {
    const d = RS_DAY.test(b.d || "") ? b.d : today, A = await all(), list = [], inbox = [];
    const SD = d === today ? (await kern(env, { op: "get", k: "rsstand" })).v || {} : {};
    for (const k of Object.keys(A)) { const v = A[k]; if (v.d === d) list.push(SD[k] ? Object.assign({}, v, { stand: SD[k] }) : v); if (v.d === today && ((v.pend && v.pend.st !== "ok") || (v.req && v.req.st === "open"))) inbox.push(v); }
    const HQ = (await kern(env, { op: "get", k: "rshaak" })).v || {}, haak = Object.keys(HQ).filter((k) => k.slice(0, 10) === today && HQ[k] && HQ[k].st === "open").map((k) => HQ[k]);
    const KQ = (await kern(env, { op: "get", k: "rskv" })).v || {}, kv = Object.keys(KQ).filter((k) => KQ[k] && KQ[k].st === "open" && (adm ? k.slice(0, 10) >= today : k.slice(0, 10) === today)).map((k) => KQ[k]).sort((m, n) => (m.d < n.d ? -1 : m.d > n.d ? 1 : m.t - n.t));
    return [{ ok: true, d, today, now, list, inbox, haak, kv, kop: await kopDay(env, d), ...(await rvLijst(env, d)), ...(d === today ? {} : { vr: (await rvLijst(env, today)).vr }) }];
  }
  if (op === "vrijreeks") { // vrij of verlof voor een reeks dagen (van–tot, max 31); bestaande diensten alleen met vervang
    if (!adm) return [{ ok: false, error: "rol" }, 403];
    const pid = okPid(b.pid), d0 = b.d0, d1 = b.d1, soort = RS_VRIJ.includes(b.vrij) ? b.vrij : "";
    if (!pid || !soort || !RS_DAY.test(d0 || "") || !RS_DAY.test(d1 || "") || d1 < d0) return [{ ok: false, error: "reeks" }, 400];
    if (d0 < today) return [{ ok: false, error: "voorbij" }, 400];
    const days = []; for (let t = Date.parse(d0 + "T12:00:00Z"); t <= Date.parse(d1 + "T12:00:00Z"); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
    if (days.length > 31) return [{ ok: false, error: "lang" }, 400];
    const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, pp = P[pid]; if (!pp) return [{ ok: false, error: "pers" }, 400];
    const A = await all(), conf = days.filter((x) => { const c = A[x + "|" + pid]; return c && c.items && c.items.length; }), loopt = days.filter((x) => { const c = A[x + "|" + pid]; return x === today && c && (c.items || []).some((i) => i.t0 <= now); });
    if (loopt.length) return [{ ok: false, error: "loopt", days: loopt }, 400];
    if (conf.length && !b.vervang) return [{ ok: false, error: "conflict", days: conf }, 409];
    const vx = rsTxt(b.x, 80); let n = 0;
    for (const x of days) { const key = x + "|" + pid; for (let i = 0; i < 4; i++) { const c = (await all())[key] || null;
      const v = { d: x, pid, nm: pp.nm, fn: pp.fn || "", t: now, by: me.pid || "beheer", vrij: soort, vx, van: d0, tot: d1, items: [], beg: null, end: null, pend: null, log: (c && c.log) || [] };
      rsLog(v, "vrij", (soort === "verlof" ? "verlof" : "vrij") + " " + d0 + " t/m " + d1 + (vx ? ": " + vx : ""));
      const r = await cas(key, c ? c.rev || 0 : 0, v); if (r.ok) { n++; break; } } }
    const nlD = (x) => rsDayTx(x); rsPush(env, ctx, "vrijr", { d: d0, pid, vrij: soort, vx, van2: nlD(d0), tot2: nlD(d1) });
    return [{ ok: true, n, days }];
  }
  const d = b.d, pid = okPid(b.pid);
  if (!RS_DAY.test(d || "") || !pid) return [{ ok: false, error: "pid" }, 400];
  if (d < today) return [{ ok: false, error: "voorbij" }, 400];
  const key = d + "|" + pid, A = await all(), cur = A[key] || null;
  if ((cur ? cur.rev || 0 : 0) !== (+b.rev || 0)) return [{ ok: false, error: "rev", cur }, 409];
  if (!adm && op === "save" && !(cur && cur.items && cur.items.length && d === today)) return [{ ok: false, error: "rol" }, 403]; // verkeersleiding: alleen bijsturen, niet plannen
  if (op === "del") {
    if (cur && d === today && cur.items.some((i) => i.t0 <= now)) return [{ ok: false, error: "loopt" }, 400];
    const r = await cas(key, b.rev, null); if (r.ok && cur) { rsPush(env, ctx, "del", cur); kopPush(env, ctx, "del", cur); }
    return r.ok ? [{ ok: true }] : [{ ok: false, error: "rev", cur: r.cur }, 409];
  }
  if (op === "keep") { // antwoord op een aanvraag zonder iets te veranderen
    if (!cur || !cur.req || cur.req.st !== "open") return [{ ok: false, error: "al" }, 409];
    const v = structuredClone(cur); v.req.st = "done"; v.req.rsp = now; v.req.keep = 1; rsLog(v, "keep", "geen wijziging, oorspronkelijke dienst");
    const r = await cas(key, b.rev, v); if (r.ok) rsPush(env, ctx, "keep", r.val);
    return r.ok ? [{ ok: true, dienst: r.val }] : [{ ok: false, error: "rev", cur: r.cur }, 409];
  }
  if (op === "save" && RS_VRIJ.includes(b.vrij)) { // vrije dag of verlof: één regel zonder ritten; geen akkoord nodig
    if (!adm) return [{ ok: false, error: "rol" }, 403];
    if (cur && d === today && (cur.items || []).some((i) => i.t0 <= now)) return [{ ok: false, error: "loopt" }, 400];
    const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, pp = P[pid]; if (!pp) return [{ ok: false, error: "pers" }, 400];
    const v = { d, pid, nm: pp.nm, fn: pp.fn || "", t: now, by: me.pid || "beheer", vrij: b.vrij, vx: rsTxt(b.x, 80), items: [], beg: null, end: null, pend: null, log: (cur && cur.log) || [] };
    rsLog(v, "vrij", (b.vrij === "verlof" ? "verlof" : "vrij") + (v.vx ? ": " + v.vx : ""));
    const r = await cas(key, b.rev, v); if (r.ok) rsPush(env, ctx, "vrij", r.val);
    return r.ok ? [{ ok: true, dienst: r.val }] : [{ ok: false, error: "rev", cur: r.cur }, 409];
  }
  if (op !== "save") return [{ ok: false, error: "op" }, 400];
  let items = rsItems(b.items); if (typeof items === "string") return [{ ok: false, error: items }, 400];
  if (!items.length) return [{ ok: false, error: "items" }, 400];
  let beg = rsEnd(b.beg), end = rsEnd(b.end); if (beg === "ends" || end === "ends") return [{ ok: false, error: "ends" }, 400];
  if ((beg && beg.t > items[0].t0) || (end && end.t < items[items.length - 1].t1)) return [{ ok: false, error: "ends" }, 400];
  if (!items.every((i) => i.t0 >= Date.parse(d + "T00:00:00Z") - 36e5 * 3 && i.t0 < Date.parse(d + "T00:00:00Z") + 30 * 36e5)) return [{ ok: false, error: "dag" }, 400];
  const P = (await kern(env, { op: "get", k: "hspers" })).v || {}, pp = P[pid]; if (!pp) return [{ ok: false, error: "pers" }, 400];
  const v = cur ? structuredClone(cur) : { d, pid, log: [] };
  delete v.vrij; delete v.vx; // was het een vrije dag, dan nu weer een dienst
  v.nm = pp.nm; v.fn = pp.fn || ""; v.t = now; v.by = me.pid || "beheer";
  const bij = !!(cur && cur.items && cur.items.length && d === today);
  if (bij) {
    // wat al gereden is (of loopt) blijft zoals het was; alleen het stuk vanaf nu verandert
    const keep = cur.items.filter((i) => i.t0 <= now), rest = items.filter((i) => i.t0 > now);
    const m = rsItems(keep.concat(rest)); if (typeof m === "string") return [{ ok: false, error: m }, 400];
    if (cur.beg && cur.beg.t <= now) beg = cur.beg; // al aangemeld: het begin ligt vast
    if (JSON.stringify([m, beg || null, end || null]) === JSON.stringify([cur.items, cur.beg || null, cur.end || null])) return [{ ok: false, error: "zelfde" }, 400];
    v.pend = { t: now, st: "open", items: m, beg: beg || null, end: end || null, old: cur.items, x: rsTxt(b.x, 140) };
    if (v.req && v.req.st === "open") { v.req.st = "done"; v.req.rsp = now; }
    v.bev = null; rsLog(v, "bij", b.x || "dienst bijgestuurd");
  } else { v.items = items; v.beg = beg || null; v.end = end || null; v.pend = null; v.bev = null; rsLog(v, cur ? "wijz" : "plan", cur ? "dienst aangepast" : "dienst gepland"); }
  const r = await cas(key, b.rev, v);
  if (r.ok) { rsPush(env, ctx, bij ? "bij" : cur ? "wijz" : "plan", r.val); if (bij || cur) kopPush(env, ctx, "bij", r.val); }
  return r.ok ? [{ ok: true, dienst: r.val, bij }] : [{ ok: false, error: "rev", cur: r.cur }, 409];
}

/* ---------- HsKern: tellers en gedeelde lijsten, één verzoek tegelijk ----------
   KV is niet atomair: lezen, aanpassen en terugschrijven door twee verzoeken tegelijk gaf dubbele nummers of verloren wijzigingen.
   Daarom gaan deze sleutels via één Durable Object (binding KERN, één exemplaar "kern"). Bij het eerste gebruik van een sleutel
   neemt HsKern de waarde uit KV over; na elke wijziging schrijft hij een kopie terug naar KV (reservekopie en voor de back-up).
   Zonder binding (lokaal testen, of als Cloudflare de koppeling mist) draait dezelfde logica direct op KV. */
/* Treinontwerp: alleen bekende lagen en eigenschappen, kleuren als #rrggbb, getallen binnen grenzen, tekst zonder tekens die HTML/SVG breken. */
const ONTWERP_TY = ["icng", "icng8", "tgvr", "tgvd", "nimbus", "icmm", "mr08", "mr80", "slt", "sng", "flirt", "gtw26", "gtw28", "wink"];
/* HS Nieuws: bericht opschonen. s = soort, d = datum (JJJJ-MM-DD), per taal k = kop (120) en x = tekst (1000, met witregels); minstens één kop. */
function nieuwsClean(d) {
  if (!d || typeof d !== "object") return null;
  const id = /^[a-z0-9]{4,20}$/.test(String(d.id || "")) ? String(d.id) : Math.random().toString(36).slice(2, 10);
  const one = (t, n) => String(t || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const lang = (o) => { if (!o || typeof o !== "object") return null; const k = one(o.k, 120); if (!k) return null;
    const x = String(o.x || "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f<>]/g, " ").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1000);
    return { k, x }; };
  const L = {}; ["nl", "fr", "de"].forEach((l) => { const v = lang(d[l]); if (v) L[l] = v; });
  if (!Object.keys(L).length) return null;
  const dd = /^\d{4}-\d{2}-\d{2}$/.test(String(d.d || "")) && !isNaN(Date.parse(d.d)) ? d.d : new Date().toISOString().slice(0, 10);
  return Object.assign({ id, s: ["pers", "net", "nieuw", "info"].indexOf(d.s) >= 0 ? d.s : "pers", d: dd, top: d.top ? 1 : 0 }, L);
}
function ontwerpClean(d) {
  if (!d || typeof d !== "object") return null;
  const col = (c, f) => (/^#[0-9a-f]{6}$/i.test(String(c || "")) ? String(c).toLowerCase() : f), num = (x, a, b, f) => { const n = Number(x); return isFinite(n) ? Math.max(a, Math.min(b, Math.round(n))) : f; };
  const txt = (t, n) => String(t || "").replace(/[\u0000-\u001f<>&"]/g, "").replace(/\s+/g, " ").trim().slice(0, n), one = (x, L, f) => (L.indexOf(x) >= 0 ? x : f);
  const id = /^[a-z0-9]{4,20}$/.test(String(d.id || "")) ? String(d.id) : Math.random().toString(36).slice(2, 10);
  const nm = txt(d.nm, 40); if (!nm) return null;
  const L = (Array.isArray(d.L) ? d.L : []).slice(0, 24).map((x) => {
    if (!x || typeof x !== "object") return null; const v = x.v === 0 ? 0 : 1;
    switch (x.k) {
      case "bak": case "ramen": case "deur": return { k: x.k, v, c: col(x.c, "#e9ecf2") };
      case "dak": case "onder": return { k: x.k, v, c: col(x.c, "#1e2436"), h: num(x.h, 4, 60, 22) };
      case "band": return { k: "band", v, cs: (Array.isArray(x.cs) ? x.cs : []).slice(0, 4).map((c) => col(c, "#ff4136")), y: num(x.y, 0, 100, 75), h: num(x.h, 4, 80, 24), vl: one(x.vl, ["recht", "schuin", "golf"], "recht"), w: one(x.w, ["heel", "kop", "midden"], "heel") };
      case "vlak": return { k: "vlak", v, c: col(x.c, "#4d7cff"), x0: num(x.x0, 0, 100, 60), x1: num(x.x1, 0, 100, 80), y0: num(x.y0, 0, 100, 0), y1: num(x.y1, 0, 100, 100), sk: num(x.sk, -60, 60, 20) };
      case "tekst": { const t = txt(x.t, 30); return t ? { k: "tekst", v, t, c: col(x.c, "#ffffff"), s: num(x.s, 12, 70, 30), x: num(x.x, 0, 100, 40), y: num(x.y, 0, 100, 60), it: x.it ? 1 : 0 } : null; }
      case "logo": return { k: "logo", v, at: one(x.at, ["onder", "neus"], "onder"), st: one(x.st, ["drie", "wit", "zwart"], "drie") };
      default: return null;
    }
  }).filter(Boolean);
  if (!L.length) return null;
  return { id, nm, ty: one(d.ty, ONTWERP_TY, "icng"), L };
}
/* ---------- Jaaroverzicht: storingen en werkzaamheden per jaar tellen (HsKern "hsjaar") ----------
   s<tijd> = live storing uit Beheer (?hsstatus), p<id> = gepland in HS Net (NET.plan). Waarde {ty, a: begin, z: einde (0 = nog open), o: 1 = live en nog open}.
   Een live storing telt één keer, ook als hij wordt aangepast; pas bij een andere soort of na operationeel telt een nieuwe. Ouder dan 3 jaar valt weg. */
const JAAR_TY = ["storing", "werkzaamheden", "staking", "stationssluiting"];
/* live meldingen: elke melding telt één keer, zolang hij van dezelfde soort blijft (sleutel "s<id>"); L = alle meldingen die er nu zijn */
async function jaarLive(env, L) {
  try {
    const now = Date.now(), v = (await kern(env, { op: "get", k: "hsjaar" })).v || {}, W = {}, set = (k, val) => { const e = v[k]; if (!e || e.a !== val.a || e.z !== val.z || e.ty !== val.ty || !!e.o !== !!val.o) W[k] = val; };
    const dicht = (e) => ({ ty: e.ty, a: e.a, z: Math.max(e.a, e.z && e.z < now ? e.z : now) }), nu = {};
    for (const st of L) { if (!JAAR_TY.includes(st.type) || st.rec || (st.from || 0) > now || (st.until && st.until <= now)) continue; const k = "s" + st.id, e = v[k]; nu[k] = 1;
      if (e && e.ty !== st.type) { set(k + "x" + now.toString(36), dicht(e)); set(k, { ty: st.type, a: now, z: st.until || 0, o: 1 }); } else set(k, { ty: st.type, a: e ? e.a : st.from || st.t || now, z: st.until || 0, o: 1 }); }
    for (const k of Object.keys(v)) if (v[k] && v[k].o && !nu[k]) set(k, dicht(v[k]));
    if (Object.keys(W).length) await kern(env, { op: "mmerge", k: "hsjaar", val: W });
  } catch (e) { /* tellen mag een storing nooit tegenhouden */ }
}
async function jaarPlan(env, plan) {
  try {
    const v = (await kern(env, { op: "get", k: "hsjaar" })).v || {}, old = Date.now() - 3 * 365 * 864e5;
    for (const p of plan || []) { if (!p.id || p.type === "info" || !JAAR_TY.includes(p.type)) continue; const k = "p" + String(p.id).slice(0, 30), e = v[k];
      if (!e || e.a !== +p.from || e.z !== +p.until || e.ty !== p.type) await kern(env, { op: "mset", k: "hsjaar", key: k, val: { ty: p.type, a: +p.from, z: +p.until } }); }
    for (const k of Object.keys(v)) if (v[k] && (v[k].z || v[k].a) < old) await kern(env, { op: "mset", k: "hsjaar", key: k, val: null });
  } catch (e) { /* idem */ }
}
function jaarTel(v, y) {
  const a0 = Date.UTC(y, 0, 1) - 36e5, a1 = Date.UTC(y + 1, 0, 1) - 36e5, now = Date.now(), n = { storing: 0, werkzaamheden: 0, staking: 0, stationssluiting: 0 }; let ms = 0;
  const m = (v || {})["m" + y]; if (m && m.n) { Object.keys(n).forEach((t) => { n[t] += Math.max(0, +m.n[t] || 0); }); ms += Math.max(0, +m.u || 0) * 36e5; }
  Object.keys(v || {}).forEach((k) => { const e = v[k]; if (!e || !(e.ty in n)) return; const z = e.z ? Math.min(e.z, e.o ? now : e.z) : now;
    if (e.a < a1 && z > a0) { if (e.a >= a0) n[e.ty]++; if (e.ty !== "werkzaamheden") ms += Math.max(0, Math.min(z, a1) - Math.max(e.a, a0)); } });
  return { n, u: Math.round(ms / 36e5), m: m && m.n ? { n: m.n, u: +m.u || 0 } : null };
}
const KERN_KEYS = { stml: "o", stlog: "a", stoud: "a", dsb: "o", "dsb-seq": "n", hsjaar: "o", ovban: "o", dsync: "o", dwcode: "o", hsontwerp: "o", hsnieuws: "o", rshaak: "o", rskv: "o", rslive: "o", rsvr: "o", hsdev: "o", rskop: "o", rskcode: "o", hsploeg: "o", hsorg: "o", autolog: "a", "hsab-seq": "n", "hsmld-seq": "n", "hsuvb-seq": "n", "rk-seq": "n", tkrev: "o", rkidx: "o", rkcomp: "a", rkrecent: "a", "push-subs": "a", hspers: "o", hsauth: "o", rsstand: "o", kvidx: "o", gz: "o", audit: "a", hsrooster: "o", rspush: "o" };
function kernParse(t) { if (t == null) return null; try { return JSON.parse(t); } catch (e) { return null; } }
async function kernRun(get, put, b, X) {
  if (/^(ses|lk|rl)/.test(b.op || "")) return sesRun(X, b);
  const k = b.k, ty = KERN_KEYS[k]; if (!ty) return { ok: false, error: "k" };
  let v = await get(k);
  if (ty === "n") v = +v || 0; else if (ty === "o") v = v && typeof v === "object" && !Array.isArray(v) ? v : {}; else v = Array.isArray(v) ? v : [];
  switch (b.op) {
    case "get": return { ok: true, v };
    case "seq": if (ty !== "n") break; v += 1; await put(k, v); return { ok: true, v };
    case "mmerge": if (ty !== "o" || !b.val || typeof b.val !== "object") break; // meerdere sleutels tegelijk (null = weg)
      for (const x of Object.keys(b.val)) { if (b.val[x] == null) delete v[x]; else v[x] = b.val[x]; } await put(k, v); return { ok: true };
    case "mset": if (ty !== "o") break;
      if (b.val == null) delete v[b.key]; else v[b.key] = b.val;
      if (b.prune) for (const x of Object.keys(v)) if (typeof v[x] === "number" && v[x] < b.prune) delete v[x];
      if (b.pk) for (const x of Object.keys(v)) if (x < b.pk) delete v[x]; // sleutels alfabetisch vóór pk weg (oude dagen)
      await put(k, v); return { ok: true };
    /* compare-and-set op één onderdeel van een object (planning): alleen als rev nog klopt; prune = sleutels die alfabetisch vóór deze waarde liggen weg */
    case "mcas": { if (ty !== "o") break; const c = v[b.key], cr = c ? +c.rev || 0 : 0;
      if (cr !== (+b.rev || 0)) return { ok: false, error: "rev", cur: c || null };
      if (b.val == null) delete v[b.key]; else v[b.key] = Object.assign({}, b.val, { rev: cr + 1 });
      if (b.prune) for (const x of Object.keys(v)) if (x < b.prune) delete v[x];
      await put(k, v); return { ok: true, val: v[b.key] || null }; }
    case "push": { if (ty !== "a") break; const it = b.item || {};
      if (b.once && v.some((x) => x[b.once] === it[b.once])) return { ok: false, error: "al" };
      if (b.uniq) v = v.filter((x) => x[b.uniq] !== it[b.uniq]);
      if (b.full && v.length >= b.full) return { ok: false, error: "full" };
      v.unshift(it); if (b.max) v = v.slice(0, b.max); await put(k, v); return { ok: true, n: v.length }; }
    case "upd": { if (ty !== "a") break; const x = v.find((y) => y[b.by] === b.id); if (!x) return { ok: false, error: "onbekend" };
      if (b.when) for (const f in b.when) if (x[f] !== b.when[f]) return { ok: false, error: "al", item: x };
      for (const f in b.set || {}) { if (b.set[f] == null) delete x[f]; else x[f] = b.set[f]; }
      await put(k, v); return { ok: true, item: x }; }
    case "del": { if (ty !== "a") break; const S = new Set(b.ids || []), n0 = v.length; v = v.filter((x) => !S.has(x[b.by])); if (v.length !== n0) await put(k, v); return { ok: true, n: v.length }; }
  }
  return { ok: false, error: "op" };
}
/* sessies en het slot: X = { get, put, del, list(prefix) → [[sleutel, waarde]] } */
async function sesRun(X, b) {
  const now = Date.now(), pub = (k, v) => ({ id: v.id, t0: v.t0, exp: v.exp, last: v.last, ua: v.ua, via: v.via, dur: v.dur, pid: v.pid || "", role: v.role === "pers" ? "pers" : "adm" });
  if (b.op === "sesNew") {
    const tok = b64u(crypto.getRandomValues(new Uint8Array(32))), h = await sesHash(tok), dur = SES_MS[b.dur] ? b.dur : "d";
    const v = { id: h.slice(0, 12), t0: now, exp: now + SES_MS[dur], last: now, ua: String(b.ua || "").slice(0, 60), via: b.via === "passkey" ? "passkey" : b.via === "discord" ? "discord" : b.via === "pin" ? "pin" : b.via === "horloge" ? "horloge" : "code", dur, pid: String(b.pid || "").slice(0, 12), role: b.role === "pers" ? "pers" : "adm" };
    await X.put("ses:" + h, v, SES_MS[dur]);
    const all = await X.list("ses:"); if (all.length > 60) for (const [k, x] of all.sort((a, c) => a[1].last - c[1].last).slice(0, all.length - 60)) await X.del(k);
    return { ok: true, token: tok, exp: v.exp, id: v.id };
  }
  if (b.op === "sesChk") {
    const h = await sesHash(String(b.token || "")), v = await X.get("ses:" + h);
    if (!v || !(v.exp > now)) { if (v) await X.del("ses:" + h); return { ok: false }; }
    if (now - v.last > 5 * 6e4) { v.last = now; if (v.dur === "w") v.exp = now + SES_MS.w; await X.put("ses:" + h, v, v.exp - now); }
    return { ok: true, s: pub(h, v) };
  }
  if (b.op === "sesList") { const L = [];
    for (const [k, v] of await X.list("ses:")) { if (!(v.exp > now)) { await X.del(k); continue; } if (v.via !== "discord") L.push(pub(k, v)); }
    return { ok: true, list: L.sort((a, c) => c.last - a.last) }; }
  if (b.op === "sesDelPid") { let n = 0; for (const [k, v] of await X.list("ses:")) if (v.pid && v.pid === b.pid && !(b.keep && v.id === b.keep)) { await X.del(k); n++; } return { ok: true, n }; }
  if (b.op === "sesDel") { for (const [k, v] of await X.list("ses:")) if (v.id === b.id) await X.del(k); return { ok: true }; }
  if (b.op === "sesAll") { const A = await X.list("ses:"); for (const [k] of A) await X.del(k); return { ok: true, n: A.length }; }
  /* rate limits (rlTake/rlDel): "mag het nog? zo ja, tel er één bij" in één stap, zodat gelijktijdige pogingen niet langs de teller glippen.
     b = { k, max, ttl, w, wx }: na ttl ms zonder poging begint de teller opnieuw; bij n >= max wacht je w ms na de laatste poging,
     met wx (max. wachttijd) verdubbelt w bij elke extra poging boven max. Antwoord: { ok, go, n, wait (ms) }. */
  if (b.op === "rlTake" || b.op === "rlDel" || b.op === "rlBack") {
    const k = "rl:" + String(b.k || "").slice(0, 120);
    if (b.op === "rlBack") { const v = await X.get(k); if (v && v.n > 0) { v.n -= 1; await X.put(k, v, Math.max(6e4, +b.ttl || 36e5)); } return { ok: true }; } // een goede poging telt niet mee
    if (b.op === "rlDel") { await X.del(k); return { ok: true }; }
    const max = Math.max(1, +b.max || 5), ttl = Math.max(6e4, +b.ttl || 36e5), w = Math.max(0, +b.w || ttl);
    let v = await X.get(k); if (!v || !(now - v.t < ttl)) v = { n: 0, t: 0 };
    const wt = b.wx ? Math.min(+b.wx, w * 2 ** Math.max(0, v.n - max)) : w;
    if (v.n >= max && now < v.t + wt) return { ok: true, go: false, n: v.n, wait: v.t + wt - now };
    v.n += 1; v.t = now; await X.put(k, v, ttl);
    if (Math.random() < 0.02) { for (const [x, y] of await X.list("rl:")) if (!(y && now - y.t < 6 * 36e5 && now - y.t < (y.ttl || 2 * 864e5))) await X.del(x); } // verlopen tellers opruimen
    return { ok: true, go: true, n: v.n, wait: 0 };
  }
  /* slot voor iedereen: 25 foute codes binnen 10 minuten → 15 minuten op slot; één waarschuwing per slot */
  const L = (await X.get("lk")) || { f: [], until: 0 };
  if (b.op === "lkGet") return { ok: true, until: L.until || 0 };
  if (b.op === "lkFail") {
    L.f = (L.f || []).filter((x) => now - x[0] < 10 * 6e4); L.f.push([now, String(b.ip || "").slice(0, 8)]); L.f = L.f.slice(-200);
    let alert = false; if (L.f.length >= 25 && !(L.until > now)) { L.until = now + 15 * 6e4; alert = true; }
    await X.put("lk", L, 864e5);
    return { ok: true, until: L.until || 0, alert, n: L.f.length, ips: new Set(L.f.map((x) => x[1])).size };
  }
  return { ok: false, error: "op" };
}
/* één poging tellen via HsKern (zie rlTake); de sleutel krijgt een gehasht adres in plaats van het IP zelf */
async function rlTake(env, k, o) { return kern(env, Object.assign({ op: "rlTake", k }, o)); }
async function rlIp(req) { return (await sesHash(req.headers.get("CF-Connecting-IP") || "?")).slice(0, 16); }
async function kern(env, b) {
  if (env.KERN) {
    const r = await env.KERN.get(env.KERN.idFromName("kern")).fetch("https://kern/", { method: "POST", body: JSON.stringify(b) });
    return r.json();
  }
  const KV = env.HS_KV;
  const X = { get: async (k) => kernParse(await KV.get("kern:" + k)), put: (k, v, ms) => KV.put("kern:" + k, JSON.stringify(v), ms ? { expirationTtl: Math.max(60, Math.ceil(ms / 1000)) } : undefined), del: (k) => KV.delete("kern:" + k),
    list: async (p) => { const r = await KV.list({ prefix: "kern:" + p }), o = []; for (const x of r.keys) { const v = kernParse(await KV.get(x.name)); if (v) o.push([x.name.slice(5), v]); } return o; } };
  return kernRun(async (k) => kernParse(await KV.get(k)), (k, v) => KV.put(k, JSON.stringify(v)), b, X);
}
/* geen reservekopie naar KV voor sleutels die vaak veranderen en af te leiden zijn (KV: 1.000 schrijfacties per dag op het gratis plan) */
const KERN_NOKV = ["rsstand", "kvidx", "gz", "rshaak", "rskv", "rslive", "rsvr", "dsync", "dwcode", "dsb"];
/* meteen naar KV (zelden veranderd, lastig opnieuw te maken); al het andere gaat 's nachts om 03:00 (Amsterdam) in de reservekopie */
const KERN_NU = ["hspers", "hsauth"];
export class HsKern {
  constructor(state, env) { this.s = state.storage; this.env = env; this.q = Promise.resolve(); }
  /* eigen wachtrij: ook het overnemen uit KV en de kopie naar KV horen bij hetzelfde verzoek */
  fetch(req) {
    const p = this.q.then(async () => this.run(await req.json()));
    this.q = p.catch(() => {});
    return p.then((r) => Response.json(r), (e) => Response.json({ ok: false, error: "kern", msg: String((e && e.message) || e) }, { status: 500 }));
  }
  async run(b) {
    const S = this.s, KV = this.env && this.env.HS_KV;
    const get = async (k) => { let v = await S.get("k:" + k); if (v === undefined) { v = KV ? kernParse(await KV.get(k)) : null; await S.put("k:" + k, v); } return v; };
    // reservekopie naar KV: register en logins meteen (zeldzaam en lastig te herstellen), de rest 's nachts in één keer (op "backup")
    const put = async (k, v) => { await S.put("k:" + k, v); if (!KV || KERN_NOKV.includes(k)) return;
      if (KERN_NU.includes(k)) { this.mw = (this.mw || 0) + 1; try { await KV.put(k, JSON.stringify(v)); } catch (e) { /* kopie mislukt: HsKern blijft leidend */ } }
      else await S.put("d:" + k, 1); };
    const X = { get: async (k) => (await S.get("x:" + k)) ?? null, put: (k, v) => S.put("x:" + k, v), del: (k) => S.delete("x:" + k),
      list: async (p) => [...(await S.list({ prefix: "x:" + p })).entries()].map(([k, v]) => [k.slice(2), v]) };
    if (b.op === "gz") return this.gz(b, get, put);
    if (b.op === "backup") return this.backup(b, get, put, KV);
    return kernRun(get, put, b, X);
  }
  /* nachtelijke reservekopie: alleen de onderdelen die sinds de vorige keer veranderd zijn, één KV-schrijfactie per onderdeel */
  async backup(b, get, put, KV) {
    const S = this.s, dag = String(b.dag || ""), g = (await get("gz")) || {};
    if (!b.nu && dag && g.bk && g.bk.dag === dag) return { ok: true, al: true, bk: g.bk };
    const keys = [...(await S.list({ prefix: "d:" })).keys()].map((k) => k.slice(2)); let n = 0, fout = 0;
    for (const k of keys) { const v = await S.get("k:" + k); try { if (KV) { await KV.put(k, JSON.stringify(v)); this.mw = (this.mw || 0) + 1; n++; } await S.delete("d:" + k); } catch (e) { fout++; } }
    g.bk = { t: Date.now(), dag, n, fout, keys: keys.slice(0, 20) }; await put("gz", g);
    return { ok: true, bk: g.bk };
  }
  /* gezondheid: tellers per UTC-dag (3 dagen), fouten (24 uur), bronnen, minuutklok; geeft nieuw gehaalde drempels terug */
  async gz(b, get, put) {
    const g = (await get("gz")) || {}, d = /^\d{4}-\d\d-\d\d$/.test(b.d || "") ? b.d : new Date().toISOString().slice(0, 10), now = Date.now();
    g.days = g.days || {}; const u = g.days[d] = g.days[d] || { r: 0, w: 0, l: 0, d: 0, lv: {} }, a = b.add || {};
    for (const k of ["r", "w", "l", "d"]) u[k] += Math.max(0, Math.round(+a[k] || 0));
    u.w += this.mw || 0; this.mw = 0; // reservekopieën van HsKern naar KV tellen ook als schrijven
    for (const x of Object.keys(g.days).sort().slice(0, -3)) delete g.days[x];
    const up = []; for (const k of ["r", "w", "l", "d"]) { const p = [100, 75, 50, 25].find((q) => u[k] >= GZ_LIM[k] * q / 100) || 0; if (p > (u.lv[k] || 0)) { u.lv[k] = p; up.push({ k, p, n: u[k] }); } }
    g.err = (g.err || []).concat(Array.isArray(b.err) ? b.err.slice(0, 20) : []).filter((e) => e && now - e.t < 864e5).slice(-50);
    g.src = Object.assign(g.src || {}, b.src && typeof b.src === "object" ? b.src : {});
    if (b.tick) g.tick = b.tick;
    await put("gz", g);
    return { ok: true, up };
  }
}

export class HsTegoed {
  constructor(state, env) { this.s = state.storage; }
  async fetch(req) {
    const b = await req.json(), S = this.s, m = await S.get(["bal", "log", "ops"]);
    let bal = m.get("bal") || 0, log = m.get("log") || [], ops = m.get("ops") || {};
    if (b.op === "get") return Response.json({ ok: true, bal, log: log.slice(0, 50) });
    if (b.id && ops[b.id]) return Response.json(Object.assign({}, ops[b.id], { dup: true }));
    const amt = Math.round(+b.amt); let r;
    if (!(amt > 0 && amt <= 1000000)) r = { ok: false, error: "amt" };
    else if (b.op === "add") r = b.max && bal + amt > b.max ? { ok: false, error: "max", bal } : (bal += amt, { ok: true, bal });
    else if (b.op === "buy") r = amt > bal ? { ok: false, error: "saldo", bal } : (bal -= amt, { ok: true, bal });
    else r = { ok: false, error: "op" };
    if (r.ok) { log.unshift({ t: Date.now(), a: b.op === "buy" ? -amt : amt, k: String(b.k || "").slice(0, 10), x: String(b.x || "").slice(0, 120) }); log = log.slice(0, 100); }
    if (b.id) { ops[b.id] = r; const ks = Object.keys(ops); if (ks.length > 300) ks.slice(0, ks.length - 300).forEach((k) => delete ops[k]); }
    await S.put({ bal, log, ops });
    return Response.json(r);
  }
}
