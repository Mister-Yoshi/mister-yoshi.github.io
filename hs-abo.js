/* HS-abonnementen: gedeelde gegevens voor de abonnementspagina, HS-Diensten en de controle in HS Ticketing.
   Dezelfde regels staan in de Worker (abNu / abGeldig); pas ze daar ook aan als je hier iets verandert. */
(function (w) {
  "use strict";
  var PROD = {
    pers: { c: "#4d82e0", nl: "Personeel", fr: "Personnel", snl: "Vrij reizen op het hele net, korting in de winkels op HS-stations", sfr: "Voyages libres sur tout le réseau, réduction dans les boutiques des gares CFH" },
    vrij: { c: "#e8213f", nl: "HS 100%", fr: "CFH 100 %", snl: "Altijd vrij reizen op het hele net, ook HSL en TGV", sfr: "Voyages libres sur tout le réseau, LGV et TGV compris" },
    dalvrij: { c: "#e8213f", nl: "HS 100% Dal Vrij", fr: "CFH 100 % Libre Heures creuses", snl: "Vrij reizen in de daluren, het hele weekend en op feestdagen", sfr: "Voyages libres aux heures creuses, tout le week-end et les jours fériés" },
    wkvrij: { c: "#e8213f", nl: "HS 100% Weekend Vrij", fr: "CFH 100 % Libre Week-end", snl: "Vrij reizen van vrijdag 18:00 tot maandag 04:00", sfr: "Voyages libres du vendredi 18h00 au lundi 04h00" },
    dal40: { c: "#8a919b", nl: "HS 40% Dal Voordeel", fr: "CFH 40 % Avantage Heures creuses", snl: "40% korting in de daluren, het hele weekend en op feestdagen", sfr: "40 % de réduction aux heures creuses, tout le week-end et les jours fériés" },
    wk40: { c: "#8a919b", nl: "HS 40% Weekend Voordeel", fr: "CFH 40 % Avantage Week-end", snl: "40% korting van vrijdag 18:00 tot maandag 04:00", sfr: "40 % de réduction du vendredi 18h00 au lundi 04h00" }
  };
  var ORDER = ["pers", "vrij", "dalvrij", "wkvrij", "dal40", "wk40"];
  /* tijd in Amsterdam, ook als het toestel in een andere tijdzone staat */
  function ams(t) {
    var p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; });
    return { ymd: p.year + "-" + p.month + "-" + p.day, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), m: (+p.hour % 24) * 60 + +p.minute };
  }
  /* Nederlandse feestdagen zonder de koninklijke (Koningsdag telt niet): Nieuwjaar, Goede Vrijdag, Pasen, Bevrijdingsdag, Hemelvaart, Pinksteren, Kerst */
  function pasen(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return Date.UTC(y, mo - 1, da); }
  function feestNL(ymd) {
    var y = +ymd.slice(0, 4), md = ymd.slice(5), P = pasen(y), dd = function (n) { return new Date(P + n * 864e5).toISOString().slice(5, 10); };
    var F = { "01-01": ["Nieuwjaarsdag", "Jour de l’an"], "05-05": ["Bevrijdingsdag", "Jour de la Libération"], "12-25": ["Eerste Kerstdag", "Noël"], "12-26": ["Tweede Kerstdag", "Lendemain de Noël"] };
    F[dd(-2)] = ["Goede Vrijdag", "Vendredi saint"]; F[dd(0)] = ["Eerste Paasdag", "Pâques"]; F[dd(1)] = ["Tweede Paasdag", "Lundi de Pâques"]; F[dd(39)] = ["Hemelvaartsdag", "Ascension"]; F[dd(49)] = ["Eerste Pinksterdag", "Pentecôte"]; F[dd(50)] = ["Tweede Pinksterdag", "Lundi de Pentecôte"];
    return F[md] || null;
  }
  /* bijzondere dagen uit HS Net: [{d, d2, n}] (van de Worker of uit HS.net); ook die tellen de hele dag als dal */
  var CAL = [];
  function setCal(c) { CAL = (c || []).filter(function (x) { return x && /^\d{4}-\d{2}-\d{2}$/.test(x.d || ""); }).map(function (x) { return { d: x.d, d2: x.d2 && x.d2 > x.d ? x.d2 : "", n: String(x.n || "") }; }); }
  function feest(ymd) { var f = feestNL(ymd); if (f) return f; for (var i = 0; i < CAL.length; i++) { var c = CAL[i]; if (ymd === c.d || (c.d2 && ymd > c.d && ymd <= c.d2)) return [c.n || "Bijzondere dag", c.n || "Jour particulier"]; } return null; }
  /* daluren: ma–vr voor 06:30, 09:00–16:00 en vanaf 18:30, weekend en feestdagen de hele dag; weekend: vrijdag 18:00 tot maandag 04:00 */
  function nu(t) { var a = ams(t), we = a.wd === 6 || a.wd === 0, fd = feest(a.ymd); return { dal: we || !!fd || a.m < 390 || (a.m >= 540 && a.m < 960) || a.m >= 1110, wk: we || (a.wd === 5 && a.m >= 1080) || (a.wd === 1 && a.m < 240), ymd: a.ymd, fd: fd }; }
  function geldig(p, t) {
    var z = nu(t), P = p.prod || [];
    if (p.in) return { ok: false, w: "in" };
    if (p.van && z.ymd < p.van) return { ok: false, w: "nog" };
    if (p.tot && z.ymd > p.tot) return { ok: false, w: "af" };
    var vrij = P.indexOf("pers") >= 0 || P.indexOf("vrij") >= 0 || (P.indexOf("dalvrij") >= 0 && z.dal) || (P.indexOf("wkvrij") >= 0 && z.wk);
    var k40 = !vrij && ((P.indexOf("dal40") >= 0 && z.dal) || (P.indexOf("wk40") >= 0 && z.wk));
    return { ok: true, w: vrij ? "vrij" : k40 ? "k40" : "geen", dal: z.dal, wk: z.wk, fd: z.fd };
  }
  /* korte uitleg van de uitkomst, als [nl, fr] */
  function uitleg(g, kl) {
    var k = kl === 1 ? ["1e klas", "1re classe"] : ["2e klas", "2e classe"];
    if (!g.ok) return g.w === "in" ? ["Ingetrokken", "Retiré"] : g.w === "nog" ? ["Nog niet geldig", "Pas encore valable"] : ["Verlopen", "Expiré"];
    var f = g.fd && g.w !== "geen" ? [" (" + g.fd[0] + ")", " (" + g.fd[1] + ")"] : ["", ""];
    if (g.w === "vrij") return ["Nu vrij reizen, " + k[0] + f[0], "Voyages libres maintenant, " + k[1] + f[1]];
    if (g.w === "k40") return ["Nu 40% korting, " + k[0] + f[0], "40 % de réduction maintenant, " + k[1] + f[1]];
    return ["Nu geen voordeel (spits): koop een kaartje", "Pas d’avantage maintenant (heure de pointe) : achetez un billet"];
  }
  function fdate(d, fr) { if (!d) return ""; var x = new Date(d + "T12:00:00"); return x.toLocaleDateString(fr ? "fr-BE" : "nl-NL", { day: "numeric", month: "short", year: "numeric" }); }
  /* code in de Aztec: HSAB1.<nr>.<stap>.<mac>, stap = 30 s */
  function b64(u) { var s = ""; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function code(nr, sec, st) {
    var raw = Uint8Array.from(atob(sec.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); }), msg = "HSAB1." + nr + "." + st;
    return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      .then(function (k) { return crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)); })
      .then(function (s) { return { txt: msg + "." + b64(new Uint8Array(s).slice(0, 12)), mac: b64(new Uint8Array(s).slice(0, 12)) }; });
  }
  w.HSABO = { PROD: PROD, ORDER: ORDER, nu: nu, feest: feest, setCal: setCal, geldig: geldig, uitleg: uitleg, fdate: fdate, code: code, API: "https://hs-trein.mitchell-middelbosch.workers.dev/" };
})(window);
