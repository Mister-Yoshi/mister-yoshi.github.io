/* HS Startpagina – NS-reisplanner en passkeys.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* ---------- Reisplanner ---------- */
var STN=null,pArr=false,pLast=null,pBoot=0;
function nrm(x){return(x||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim()}
function stLoad(cb){if(STN)return cb();try{var c=JSON.parse(localStorage.getItem("hs_st")||"null");if(c&&Date.now()-c.t<7*864e5&&c.d&&c.d.length){STN=c.d;return cb()}}catch(e){}
 fetch(TRAIN_API+"?stations=1").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){STN=(j.stations||[]).map(function(x){x.q=nrm(x.n+" "+x.s+" "+x.c);x.nn=nrm(x.n);return x});try{localStorage.setItem("hs_st",JSON.stringify({t:Date.now(),d:STN}))}catch(e){}cb()}).catch(function(){cb(1)})}
function stFind(v){v=nrm(v);if(!v||!STN)return[];var a=[];STN.forEach(function(x){var sc=x.c.toLowerCase()===v?0:x.nn.indexOf(v)===0?1:x.q.indexOf(" "+v)>-1||x.q.indexOf(v)===0?2:x.q.indexOf(v)>-1?3:9;if(sc<9)a.push([sc+(x.l==="NL"?0:.5),x])});
 return a.sort(function(p,q){return p[0]-q[0]||p[1].n.localeCompare(q[1].n)}).slice(0,6).map(function(p){return p[1]})}
function acSet(inp,box){var sel=-1,list=[];
 function show(){list=stFind(inp.value);sel=list.length?0:-1;box.innerHTML=list.map(function(x,i){return '<div data-i="'+i+'"'+(i===sel?' class="a"':'')+'><span>'+esc(x.n)+'</span><small>'+(x.ov?esc(x.l||""):esc(x.c)+(x.l&&x.l!=="NL"?" · "+esc(x.l):""))+'</small></div>'}).join("");box.classList.toggle("on",!!list.length)}
 var ovT=0;function ovShow(){clearTimeout(ovT);var q=inp.value.trim();if(q.length<2){box.classList.remove("on");return}ovT=setTimeout(function(){fetch(TRAIN_API+"?bushalte="+encodeURIComponent(q)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){if(inp.value.trim()!==q)return;list=(j.stops||[]).map(function(x){return{n:x.n,c:x.id,l:x.a,ov:1}});sel=list.length?0:-1;box.innerHTML=list.map(function(x,i){return '<div data-i="'+i+'"'+(i===sel?' class="a"':'')+'><span>'+esc(x.n)+'</span><small>'+esc(x.l||"")+'</small></div>'}).join("");box.classList.toggle("on",!!list.length)}).catch(function(){})},280)}
 function pick(i){var x=list[i];if(!x)return;inp.value=x.n;inp.dataset.c=x.c;box.classList.remove("on");pSave()}
 inp.addEventListener("input",function(){inp.dataset.c="";if(pM==="ov")ovShow();else stLoad(show)});
 inp.addEventListener("focus",function(){stLoad(function(){})});
 inp.addEventListener("keydown",function(e){if(!box.classList.contains("on"))return;if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();sel=(sel+(e.key==="ArrowDown"?1:-1)+list.length)%list.length;[].forEach.call(box.children,function(d,i){d.className=i===sel?"a":""})}else if(e.key==="Enter"&&sel>-1){e.preventDefault();pick(sel)}else if(e.key==="Escape")box.classList.remove("on")});
 box.addEventListener("mousedown",function(e){var d=e.target.closest("[data-i]");if(d){e.preventDefault();pick(+d.dataset.i)}});
 inp.addEventListener("blur",function(){setTimeout(function(){box.classList.remove("on")},120)})}
function pSave(){try{localStorage.setItem(pM==="ov"?"hs_plan_ov":"hs_plan",JSON.stringify({f:[$("pfi").value,$("pfi").dataset.c||""],t:[$("pti").value,$("pti").dataset.c||""]}))}catch(e){}}
function p2(n){return("0"+n).slice(-2)}
function pNow(){var d=new Date();$("pdt").value=d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());$("ptm").value=p2(d.getHours())+":"+p2(d.getMinutes())}
function pMode(a){pArr=a;$("pdp").setAttribute("aria-pressed",!a);$("par").setAttribute("aria-pressed",a)}
var pM="ns";
function pLoad(){var sv={};try{sv=JSON.parse(localStorage.getItem(pM==="ov"?"hs_plan_ov":"hs_plan")||"{}")}catch(e){}
 $("pfi").value=sv.f?sv.f[0]:(pM==="ov"?"":"Assen");$("pfi").dataset.c=sv.f?sv.f[1]:(pM==="ov"?"":"ASN");$("pti").value=sv.t?sv.t[0]:"";$("pti").dataset.c=sv.t?sv.t[1]:"";
 $("pfi").placeholder=$("pti").placeholder=pM==="ov"?both("Halte","Arrêt"):"Station"}
function pSetM(m){if(pM===m)return;pM=m;$("pmn").setAttribute("aria-pressed",m==="ns");$("pmo").setAttribute("aria-pressed",m==="ov");pLoad();
 $("pr").innerHTML='<div class="card pms">'+(m==="ov"?T("Plan een reis met bus, tram en metro. Voor de trein gebruik je Trein. Gegevens via Transitous (open data).","Planifiez un trajet en bus, tram et métro. Pour le train, utilisez Train. Données via Transitous (open data)."):T("Kies een vertrek- en aankomststation en tik op Plan reis.","Choisissez une gare de départ et d’arrivée, puis appuyez sur Planifier."))+'</div>'}
function planInit(){if(pBoot)return;pBoot=1;$("pmn").onclick=function(){pSetM("ns")};$("pmo").onclick=function(){pSetM("ov")};
 var sv={};try{sv=JSON.parse(localStorage.getItem("hs_plan")||"{}")}catch(e){}
 $("pfi").value=sv.f?sv.f[0]:"Assen";$("pfi").dataset.c=sv.f?sv.f[1]:"ASN";if(sv.t){$("pti").value=sv.t[0];$("pti").dataset.c=sv.t[1]}
 acSet($("pfi"),$("pfs"));acSet($("pti"),$("pts"));pNow();
 $("pnw").onclick=function(){pNow()};$("pdp").onclick=function(){pMode(false)};$("par").onclick=function(){pMode(true)};
 $("psw").onclick=function(){var a=$("pfi"),b=$("pti"),v=a.value,c=a.dataset.c;a.value=b.value;a.dataset.c=b.dataset.c||"";b.value=v;b.dataset.c=c||"";pSave()};
 $("pfm").onsubmit=function(e){e.preventDefault();var d=new Date($("pdt").value+"T"+($("ptm").value||"00:00"));pPlan(isNaN(d)?new Date():d,pArr)};
 $("pr").innerHTML='<div class="card pms">'+T("Kies een vertrek- en aankomststation en tik op Plan reis.","Choisissez une gare de départ et d’arrivée, puis appuyez sur Planifier.")+'</div>'}
function pPlan(d,arr){if(pM==="ov")return ovPlan(d,arr);var f=$("pfi").dataset.c||$("pfi").value.trim(),t=$("pti").dataset.c||$("pti").value.trim();
 if(!f||!t){$("pr").innerHTML='<div class="card pms">'+T("Vul zowel Van als Naar in.","Indiquez une gare de départ et une gare d’arrivée.")+'</div>';return}
 pLast={f:f,t:t};$("pr").innerHTML='<div class="card pms">'+T("Reisadvies ophalen…","Recherche de l'itinéraire…")+'</div>';
 fetch(TRAIN_API+"?from="+encodeURIComponent(f)+"&to="+encodeURIComponent(t)+"&dateTime="+encodeURIComponent(d.toISOString())+(arr?"&arr=1":"")).then(function(r){return r.json().then(function(j){if(!r.ok)throw j;return j})})
 .then(function(j){pDraw(j.trips||[])}).catch(function(e){var fc=e&&(e.st||(typeof e.error=="number"?e.error:0));$("pr").innerHTML='<div class="card pms">'+(fc?T("NS kon geen reisadvies geven (fout "+fc+"). Controleer de stations.","NS n'a pas pu calculer d'itinéraire (erreur "+fc+"). Vérifiez les gares."):T("Geen live data. Is de Worker bijgewerkt met de reisplanner?","Pas de données. Le Worker est-il à jour avec le planificateur ?"))+'</div>'})}
function dl(a,b){return a&&b?Math.round((new Date(a)-new Date(b))/6e4):0}
function tmS(x){var l=dl(x.at,x.pt);return hm(x.pt)+(l>0?'<s>+'+l+'</s>':'')}
function dur(m){return m==null?"":Math.floor(m/60)+":"+p2(m%60)}
function pDraw(tr){if(!tr.length){$("pr").innerHTML='<div class="card pms">'+T("Geen reizen gevonden.","Aucun trajet trouvé.")+'</div>';return}
 var CR={LOW:T("rustig","faible affluence"),MEDIUM:T("gemiddeld druk","affluence moyenne"),HIGH:T("druk","forte affluence")},h='<div class="pmr"><button class="pbt" id="pea">← '+T("Eerder","Plus tôt")+'</button><button class="pbt" id="pla">'+T("Later","Plus tard")+' →</button></div>';
 tr.forEach(function(t){var L0=t.legs[0],L1=t.legs[t.legs.length-1],rides=t.legs.filter(function(l){return!l.walk&&l.p}),x=t.st==="CANCELLED"||t.legs.some(function(l){return l.x}),w=!x&&t.st&&t.st!=="NORMAL";
  h+='<details class="trp"><summary><div class="tm2">'+tmS(L0.o)+'<i>→</i>'+tmS(L1.d)+'</div><div class="ti2"><b>'+dur(t.ad||t.pd)+'</b><span>'+(t.tf?T(t.tf+(t.tf>1?" overstappen":" overstap"),t.tf+(t.tf>1?" correspondances":" correspondance")):T("direct","direct"))+'</span><span class="pch">'+rides.map(function(l){return '<span>'+esc(l.p.c||"")+'</span>'}).join("")+'</span>'+(t.cr&&CR[t.cr]?'<span class="crd">👤 '+CR[t.cr]+'</span>':'')+'</div>'+(x?'<span class="pst2 x">'+T("Vervalt","Supprimé")+'</span>':w?'<span class="pst2 w">'+T("Gewijzigd","Modifié")+'</span>':'<span></span>')+'</summary><div class="lgs">';
  t.legs.forEach(function(l,i){if(i){var pv=t.legs[i-1],m=dl(l.o.at||l.o.pt,pv.d.at||pv.d.pt);h+='<div class="xf">'+T("Overstap","Correspondance")+" · "+m+" min</div>"}
   var tr0=l.o.atr||l.o.ptr,tr1=l.d.atr||l.d.ptr;
   h+='<div class="lg"><div class="t">'+tmS(l.o)+'</div><div class="n">'+esc(l.o.n||"")+'</div>'+(tr0?'<span class="k'+(l.o.atr&&l.o.atr!==l.o.ptr?" ch":"")+'">'+esc(tr0)+'</span>':'<span></span>')
    +'<div class="lr'+(l.x?" x":"")+(l.walk?" w":"")+'">'+(l.walk?T("Lopen","À pied"):'<span class="ty">'+esc(l.p?l.p.c||"":"")+'</span>'+(l.p&&l.p.nr?'<b class="tn">'+esc(String(l.p.nr))+'</b>':'')+esc(l.p?l.p.n||"":"")+(l.dir?" → "+esc(l.dir):""))+'</div>'+(l.m?'<div class="lm">'+esc(l.m)+'</div>':'')+(l.trip?'<div class="lm2"><button type="button" class="pbt jbt" data-trip="'+esc(l.trip)+'" data-tt="'+esc((l.p?l.p.c:"")+(l.dir?" → "+l.dir:""))+'" data-pt="'+esc(l.o.pt||"")+'">'+T("Tussenhaltes","Arrêts")+(l.ns?" ("+l.ns+")":"")+'</button></div>':'')
    +'<div class="t">'+tmS(l.d)+'</div><div class="n">'+esc(l.d.n||"")+'</div>'+(tr1?'<span class="k'+(l.d.atr&&l.d.atr!==l.d.ptr?" ch":"")+'">'+esc(tr1)+'</span>':'<span></span>')+'</div>'});
  h+='</div></details>'});
 $("pr").innerHTML=h+'<div class="ft mono" style="color:var(--dim);font-size:11.5px;padding:4px 6px">'+(pM==="ov"?T("Bron: Transitous (open data) · tijden zijn actueel op het moment van zoeken","Source : Transitous (open data) · horaires à jour au moment de la recherche")+' · <a href="https://transitous.org/sources/" target="_blank" rel="noopener" style="color:inherit">transitous.org/sources</a>':T("Bron: NS · tijden zijn actueel op het moment van zoeken","Source : NS · horaires à jour au moment de la recherche"))+'</div>';
 $("pea").onclick=function(){pPlan(new Date(new Date(tr[0].legs[0].o.pt)-30*6e4),false)};
 $("pla").onclick=function(){var z=tr[tr.length-1].legs[0].o.pt;pPlan(new Date(new Date(z).getTime()+6e4),false)}}
(function(){var g=document.getElementById("ctk"),h="";for(var i=0;i<60;i++){var a=i*6,big=i%5===0;h+='<line class="'+(big?"tb":"ts")+'" y1="'+(big?-90:-90)+'" y2="'+(big?-72:-84)+'" transform="rotate('+a+')"/>'}g.innerHTML=h})();
function aclk(){var n=new Date(),s=n.getSeconds(),m=n.getMinutes()+s/60,h=n.getHours()%12+m/60;
 document.getElementById("hs").setAttribute("transform","rotate("+s*6+")");document.getElementById("hm").setAttribute("transform","rotate("+m*6+")");document.getElementById("hh").setAttribute("transform","rotate("+h*30+")")}
aclk();setInterval(aclk,1000);
/* Diensten-slot, inlogscherm en passkeys staan nu in hs_diensten.html */
