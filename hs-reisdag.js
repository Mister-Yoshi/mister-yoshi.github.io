/* HS – Reisdag van treinposities.nl (gedeeld door HS-Diensten → Planning en HS In dienst).
   treinposities.nl laat de Worker niet toe (403, Cloudflare-controle), dus een link kan niet worden opgehaald. Een bladwijzer leest de
   "ritten van"-pagina in je eigen browser: per rit nummer, lijn, vervoerder, stations, geplande tijden, perrons en materieel. De deelcode
   wordt nooit gebruikt. Twee soorten bladwijzer: "open" (opent HS-Diensten met #reisdag=…) en "copy" (kopieert een code HSRD1.… voor
   het plakveld van HS In dienst; lukt kopiëren niet, dan toont hij de code om zelf te kopiëren).
   HSReisdag.parse(tekst) leest een plakcode, een HS-Diensten-link met #reisdag= of de kale code; een treinposities-link geeft {err:"link"}. */
(function () {
  "use strict";
  var CORE = 'javascript:(function(){var m=location.pathname.match(/^\\/rittenvan\\/[^\\/]+\\/(\\d{4}-\\d\\d-\\d\\d)/);if(!/treinposities\\.nl$/.test(location.hostname)||!m){alert("Open eerst een ‘ritten van’-pagina op treinposities.nl.");return}var T=function(e){return(e?e.textContent:"").replace(/\\s+/g," ").trim()};var L=[].slice.call(document.querySelectorAll("div.mijnritten-item")).map(function(x){var i=x.querySelector(".mijnritten-intro"),s=i&&i.querySelector("span.d-sm-inline"),ln=s&&s.querySelector("span"),nt=T(i&&i.querySelector("a strong")),r=x.querySelector(".mijnritten-route"),g=[[]];[].slice.call(r?r.childNodes:[]).forEach(function(n){if(n.nodeName==="BR")g.push([]);else g[g.length-1].push(n)});var E=g.slice(0,2).map(function(a){var o={st:"",t:"",sp:""},w=function(n){if(n.nodeType===3){o.st+=" "+n.textContent;return}if(n.nodeName==="SPAN"&&/float-right/.test(n.className)){o.sp=T(n);return}if(n.nodeName==="STRONG"){o.t=o.t||T(n);return}if(n.nodeName==="SPAN"||n.nodeName==="IMG")return;[].slice.call(n.childNodes).forEach(w)};a.forEach(w);o.st=o.st.replace(/\\s+/g," ").trim();return o});var v=x.querySelector(".mijnritten-mat a[href*=\'/voertuig/\']"),vm=v&&v.getAttribute("href").match(/_([A-Za-z0-9]+)_(\\d+)/),mat=vm?vm[1]+" "+vm[2]:T(x.querySelector(".vts_matinfo a")),nr=nt,c=T(ln),mm=nt.match(/^([A-Za-z]{1,6}\\d{0,3})\\s+(\\d{1,6})$/);if(mm){c=c||mm[1];nr=mm[2]}var op=s?T(s).replace(T(ln),"").trim():"";return E.length<2||!E[0].t||!E[1].t||!E[0].st||!E[1].st?null:{nr:nr,c:c,op:op,an:E[0].st,t0:E[0].t,sp:E[0].sp,bn:E[1].st,t1:E[1].t,sp2:E[1].sp,mat:mat}}).filter(Boolean);if(!L.length){alert("Geen ritten gevonden op deze pagina.");return}var d=btoa(unescape(encodeURIComponent(JSON.stringify({v:1,d:m[1],list:L})))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"");';
  var END = {
    open: 'window.open("https://mister-yoshi.github.io/hs_diensten.html#reisdag="+d,"_blank")})()',
    copy: 'var c="HSRD1."+d,ok=function(){alert("Gekopieerd: plak de code in HS In dienst → Reisdag inladen.\\nCopié : colle le code dans CFH En service → Importer une journée.")},no=function(){prompt("Kopieer deze code en plak hem in HS In dienst / Copie ce code dans CFH En service:",c)};try{navigator.clipboard.writeText(c).then(ok,no)}catch(e){no()}})()' };
  function bm(k) { return CORE + (END[k] || END.open); }
  function take(j) {
    if (!j || !/^\d{4}-\d\d-\d\d$/.test(j.d || "") || !Array.isArray(j.list)) return null;
    var tx = function (x, n) { return String(x == null ? "" : x).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n); }, hm5 = /^\d\d:\d\d$/;
    var L = j.list.slice(0, 40).map(function (x) { return x && hm5.test(x.t0) && hm5.test(x.t1) ? { nr: tx(x.nr, 12), c: tx(x.c, 10), op: tx(x.op, 30), an: tx(x.an, 60), t0: x.t0, sp: tx(x.sp, 8), bn: tx(x.bn, 60), t1: x.t1, sp2: tx(x.sp2, 8), mat: tx(x.mat, 30) } : null; }).filter(function (x) { return x && x.an && x.bn; });
    return L.length ? { d: j.d, list: L } : null;
  }
  function dec(b) { b = b.replace(/-/g, "+").replace(/_/g, "/"); return JSON.parse(decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4))))); }
  function parse(s) {
    s = String(s || "").trim(); if (!s) return { err: "leeg" };
    var m = /HSRD1\.([A-Za-z0-9_-]+)/.exec(s) || /#reisdag=([A-Za-z0-9_-]+)/.exec(s) || /^([A-Za-z0-9_-]{24,})$/.exec(s);
    if (!m) return { err: /treinposities\.nl/i.test(s) ? "link" : "code" };
    var r = null; try { r = take(dec(m[1])); } catch (e) {}
    return r || { err: "code" };
  }
  /* tijden van de reisdag als ms, ook over middernacht */
  function times(R) {
    var at = function (h) { return new Date(R.d + "T" + h + ":00").getTime(); }, prev = 0;
    return R.list.map(function (x) { var t0 = at(x.t0), t1 = at(x.t1); if (t0 < prev) { t0 += 864e5; t1 += 864e5; } if (t1 < t0) t1 += 864e5; prev = t0; return Object.assign({}, x, { ms0: t0, ms1: t1 }); });
  }
  function label(x) { var c = String(x.c || "").trim(), n = String(x.nr || "").trim(); return c && n.indexOf(c) !== 0 ? (c + " " + n).trim() : n || c; }
  window.HSReisdag = { bm: bm, parse: parse, take: take, times: times, label: label };
})();
