/* HS Startpagina – HS-status tonen, tijd/taal/weer en zoeken.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* Storingsbeheer staat in HS-Diensten (hs-storing.js). Oude links naar #beheer gaan daarheen; HS-Diensten regelt het inloggen. */
if(location.hash==="#beheer")location.replace("hs_diensten.html?na=beheer");
function openStatus(){location.href="hs_diensten.html?na=beheer"}
function go(id){if(id==="kaart")id="grens";if(id==="intl"){kSub("intl");id="kaartjes"}if(id==="diensten"){location.href="hs_diensten.html";return}if(id==="beheer")id="home";if(!document.getElementById("p-"+id))id="home";
 document.querySelectorAll(".panel").forEach(function(p){p.classList.toggle("on",p.id==="p-"+id)});
 document.querySelectorAll("#nv button").forEach(function(b){if(b.dataset.t===id)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 if(id==="vertrek"&&!booted){booted=1;if(vtCur==="sto")vtCur="trn";$("bd").innerHTML='<div class="vtab" role="tablist"><button id="vt-trn" data-v="trn" role="tab">🚆 '+T("Trein","Train")+'</button><button id="vt-bus" data-v="bus" role="tab">🚌 '+T("Bus","Bus")+'</button><button id="vt-hs" data-v="hs" role="tab">'+HS.logo(14)+' '+T("HS","CFH")+'</button></div><div class="bgrp trn"><div class="bh">🚆 '+T("Trein","Train")+'</div><div class="vs" id="vstaat"><div class="em">…</div></div></div>'+'<div class="bgrp bus" data-v="bus"><div class="bh">🚌 '+T("Bus","Bus")+'</div><div class="busg" id="busg"></div></div>'+'<div class="bgrp hsg" data-v="hs"><div class="bh">'+T("HS","CFH")+'</div><div id="hsv"></div></div>';busInit();vtSet(vtCur)}
 if(id==="materieel")matDraw();if(id==="lijnkaart"&&!$("lkf").src)$("lkf").src="hs_lijnkaart.html?embed=1";if(id==="live"&&!$("lvf").src)$("lvf").src="hs_lijnkaart.html?embed=1&live=1";if(id==="vertrek")trainDraw();if(id==="storingen"){stSub(stCur);stoUp();stoDraw();hsStoUp()}if(id==="plan"){planInit();psSet(psCur)}if(id==="grens"){bdDraw();bdUp()}try{history.replaceState(null,"","#"+id)}catch(e){}scrollTo({top:0,behavior:rm?"auto":"smooth"})}
/* Kaartjes: Nationaal of Internationaal (keuze per apparaat onthouden) */
function kSub(k){if(k!=="intl")k="nat";try{localStorage.setItem("hs_kaart",k)}catch(e){}$("g-kaartjes").hidden=k!=="nat";$("g-intl").hidden=k!=="intl";document.querySelectorAll("#ktab button").forEach(function(b){var on=b.dataset.k===k;b.classList.toggle("on",on);b.setAttribute("aria-selected",on)})}
$("ktab").addEventListener("click",function(e){var b=e.target.closest("button[data-k]");if(b)kSub(b.dataset.k)});
(function(){var k="nat";try{k=localStorage.getItem("hs_kaart")||"nat"}catch(e){}kSub(k)})();
addEventListener("hashchange",function(){go(location.hash.slice(1))});
/* tabblad Materieel: kaarten per treinsoort (gegevens uit hs-materieel.js; snelheden staan erbij), tik = hs_materieel.html */
var MATV={nimbus:450,tgvr:320,tgvd:320,icng:200,icng8:200,icmm:140,mr08:160,mr80:160,slt:160,sng:160,flirt:160,gtw26:140,gtw28:140,wink:140},MATN={nimbus:"Nimbus TGV",tgvr:"TGV Réseau",tgvd:"TGV Duplex",icng:"ICNG 5",icng8:"ICNG 8",icmm:"ICMm",mr08:"MR08 (Desiro ML)",mr80:"MR80 (Break)",slt:"SLT",sng:"SNG",flirt:"FLIRT 3",gtw26:"GTW 2/6",gtw28:"GTW 2/8",wink:"WINK"};
function matDraw(){var E=$("g-mat");if(!E||E.children.length||!window.HSMAT)return;var D=HSMAT,h="",g0="";
 D.order.forEach(function(k){var m=D.M[k];if(m.g!==g0){if(g0)h+='</div>';g0=m.g;h+='<h3 class="matg">'+T(D.G[g0][0],D.G[g0][1])+'</h3><div class="matl">'}
  h+='<a class="matc'+(m.img?" big":"")+'" href="hs_materieel.html#'+k+'" style="--mc:'+m.c+'">'+(m.img?'<img src="'+m.img+'" alt="" loading="lazy">':'<i class="mthumb" aria-hidden="true">'+D.svg(k,1)+'</i>')+'<span class="mt"><b>'+esc(MATN[k])+'</b><small>'+T(esc(m.s[0]),esc(m.s[1]))+'</small></span><span class="mv">'+MATV[k]+'<small>'+T("km/u","km/h")+'</small></span></a>'});
 E.innerHTML=h+'</div>'}
/* status */
var STI={operationeel:"✓",storing:"⚠",werkzaamheden:"🚧",staking:"✊",stationssluiting:"🔒",informatie:"ℹ"};
function applyStatus(){setTimeout(function(){if(window.nvBadge)nvBadge()},0);var c=ST[cfg.type],n=HS.deFree?HS.deFree(cfg.type,cfg.nl||c.nl,false,cfg.de):cfg.nl||c.nl,f=cfg.fr||cfg.nl||c.fr;document.documentElement.style.setProperty("--sc",c.c);var nb=document.querySelector('#nv button[data-t="lijnkaart"]');if(nb){nb.classList.toggle("hsd",cfg.type!=="operationeel");nb.style.setProperty("--dc",c.c)}
 var ex=HS.mld?HS.mld(cfg).nu.length-1:0,pl=ex>0?" (+"+ex+")":"";$("at").innerHTML=T("HS · "+esc(n)+pl,"CFH · "+esc(f)+pl);$("hsa").title="HS · "+n+(f&&f!==n?"\nCFH · "+f:"");$("sl").innerHTML=T(c.l,c.lf);$("sd").innerHTML=T("HS-storingen","Perturbations CFH")}

/* Status staat centraal in de Worker (KV): geldt voor iedereen, in elke browser. localStorage is alleen een snelle cache. */
function stSet(st){if(!st||!ST[st.type])return;cfg={type:st.type,nl:st.nl||"",fr:st.fr||"",de:st.de||"",dis:st.dis||[],hsl:st.hsl||[],ln:st.ln||[],until:st.until||0,r:st.r||"",at:st.at||"",mode:st.mode||"",dl:st.dl||0,vr:st.vr||0,ond:st.ond?1:0,from:st.from||0,meer:st.meer||[]};ls("hs_status3",cfg);applyStatus()}
function hsLoad(){fetch(TRAIN_API+"?hsstatus=1",{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){if(j.ok)stSet(j.status)}).catch(function(){})}
hsLoad();setInterval(function(){if(!document.hidden)hsLoad()},6e4);document.addEventListener("visibilitychange",function(){if(!document.hidden)hsLoad()});
/* tip-dialoog */
var tipUrl="";
function tip(k){var c=TIPS[k],i=L.fr&&!L.nl?1:0;tipUrl=c.u;$("tt").textContent=c.ic+" "+c.t[i];$("tb").textContent=c.b[i];$("tg2").textContent=both("Doorgaan naar website →","Accéder au site →");$("tc").textContent=both("Sluiten","Fermer");$("tp").showModal()}
$("tg2").onclick=function(){window.open(tipUrl,"_blank","noopener");$("tp").close()};$("tc").onclick=function(){$("tp").close()};
document.querySelectorAll("dialog").forEach(function(d){d.addEventListener("click",function(e){if(e.target===d)d.close()})});
/* tijd, taal, weer */
function tick(){var n=new Date(),h=n.getHours(),p=function(x){return(x<10?"0":"")+x},o={weekday:"long",day:"numeric",month:"long"},d=[];
 $("t").textContent=p(h)+":"+p(n.getMinutes())+":"+p(n.getSeconds());
 if(L.nl)d.push(n.toLocaleDateString("nl-NL",o));if(L.fr)d.push(n.toLocaleDateString("fr-FR",o));$("dt").textContent=d.join(" · ");
 $("g1").textContent=h<6?"Goedenacht.":h<12?"Goedemorgen.":h<18?"Goedemiddag.":"Goedenavond.";$("g1f").textContent=h<5||h>=18?"Bonsoir.":"Bonjour."}
function apply(){if(typeof nfRelang==="function")nfRelang();setTimeout(function(){try{mtrDraw();brDraw();sdepDraw();shsDraw();railDraw();for(var k in WXR)delete WXR[k];mtrWx();if(BR)brWx()}catch(e){}},0);var fr=L.fr&&!L.nl;document.body.className=L.nl&&L.fr?"":L.nl?"only-nl":"only-fr";document.documentElement.lang=fr?"fr":"nl";
 $("bnl").setAttribute("aria-pressed",L.nl);$("bfr").setAttribute("aria-pressed",L.fr);
 $("q").placeholder=L.nl&&L.fr?"Zoeken / Rechercher…":both("Zoeken met Google of in je links…","Rechercher avec Google ou vos liens…");$("hl").value=fr?"fr":"nl";
 document.querySelectorAll("[data-nmbs]").forEach(function(a){a.href=a.dataset.nmbs==="buy"?"https://www.belgiantrain.be/"+(fr?"fr":"nl")+"/buy/tickets/search":"https://www.belgiantrain.be/"+(fr?"fr":"nl")});
 tick();ls("hsstart4",L)}
function tog(k){var o=k==="nl"?"fr":"nl";if(L[k]&&!L[o])return;L[k]=!L[k];apply()}
$("bnl").onclick=function(){tog("nl")};$("bfr").onclick=function(){tog("fr")};
var wi=function(c){return c===0?"☀️":c<3?"🌤️":c===3?"☁️":c<50?"🌫️":c<70?"🌧️":c<80?"❄️":c<90?"🌦️":"⛈️"};
function weather(){if(!navigator.geolocation)return;navigator.geolocation.getCurrentPosition(function(p){var a=p.coords.latitude,b=p.coords.longitude,city="—";
 fetch("https://nominatim.openstreetmap.org/reverse?lat="+a+"&lon="+b+"&format=json").then(function(r){return r.json()}).then(function(g){city=g.address.city||g.address.town||g.address.village||"—"}).catch(function(){}).then(function(){return fetch("https://api.open-meteo.com/v1/forecast?latitude="+a+"&longitude="+b+"&current=temperature_2m,weathercode")}).then(function(r){return r.json()}).then(function(w){$("wx").textContent="📍 "+city+" · "+wi(w.current.weathercode)+" "+Math.round(w.current.temperature_2m)+"°C"}).catch(function(){})},function(){$("wx").textContent="📍 "+both("GPS uit","GPS désactivé")})}
/* zoeken */
var seen={},all=[].concat(HOME,KAART,INTL).filter(function(x){var k=x.u||x.tip;if(!k||seen[k])return false;seen[k]=1;return true}),sg=$("sg"),si=-1;
/* zoekbalk: links, HS-stations (HS Net) en NS-stations (echte NS-lijst) — elk in een eigen groep, nooit gemengd */
var SQ={hs:0,ns:0};document.body.appendChild(sg); /* buiten het begroetingsvak, zodat de lijst niet wordt afgesneden */
function sgPos(){var r=$("q").closest("form").getBoundingClientRect();sg.style.left=r.left+14+"px";sg.style.width=Math.max(260,r.width-28)+"px";sg.style.right="auto";sg.style.top=r.bottom+8+"px"}
addEventListener("resize",function(){if(sg.style.display==="block")sgPos()});addEventListener("scroll",function(){if(sg.style.display==="block")sgPos()},true);
function sgHS(v){if(!(window.HS&&HS.net&&SQ.hs===2))return[];var N=HS.net.get?HS.net.get():null;if(!N)return[];v=nrm(v);
 return N.st.filter(function(s){return !s.ext&&nrm(s.n+" "+(s.nf||"")).indexOf(v)>-1}).sort(function(a,b){var x=nrm(a.n).indexOf(v)===0?0:1,y=nrm(b.n).indexOf(v)===0?0:1;return x-y||(b.cap||0)-(a.cap||0)||a.n.localeCompare(b.n)}).slice(0,3)}
function sgLines(id){var o=[];try{HS.net.lines().forEach(function(l){if(l.sx)return;if((l.stops||[]).some(function(x){return x.s===id})){var t=HS.net.lab?HS.net.lab(l,false):(l.cat+(l.nr||""));if(o.indexOf(t)<0)o.push(t)}})}catch(e){}return o.slice(0,3).join(", ")}
function sugg(){var raw=$("q").value.trim(),v=raw.toLowerCase(),h="";si=-1;if(!v){sg.style.display="none";return}
 if(!SQ.hs){SQ.hs=1;hsvLoad(function(){HS.net.load().then(function(){SQ.hs=2;if($("q").value.trim())sugg()}).catch(function(){SQ.hs=3})})}
 if(!SQ.ns){SQ.ns=1;stLoad(function(){SQ.ns=2;if($("q").value.trim())sugg()})}
 var tri='<i><b style="background:var(--red)"></b><b style="background:var(--blue)"></b><b style="background:var(--grey)"></b></i>';
 /* treinnummer: "HS 9005" of "9005" (HS uit HS Net), "750" of "NS 750" (NS via de Worker) */
 var tm=raw.match(/^(hs|cfh|ns|ic|spr|sng|slt)?\s*(\d{2,6})$/i);if(tm){var pre=(tm[1]||"").toLowerCase(),num=tm[2],ht=pre==="ns"||pre==="ic"||pre==="spr"||pre==="sng"||pre==="slt"?null:hsTrainFind(num);
  h+='<div class="gh">🚆 '+TX("Trein opzoeken","Rechercher un train")+'</div>';
  if(ht)h+='<a href="#" data-trn="hs:'+num+'"><span><span class="ic hs" style="display:inline-grid;margin-right:6px">HS</span>'+esc(((ht.line.of||ht.line).cat||"HS")+" "+(ht.nr||""))+TX(" naar "," vers ")+esc(hsNm(ht.stops[ht.stops.length-1].s))+'</span><small>'+TX("rit in HS Net","trajet CFH Net")+'</small></a>';
  if(pre!=="hs"&&pre!=="cfh")h+='<a href="#" data-trn="ns:'+num+'"><span><span class="ic ns" style="display:inline-grid;margin-right:6px">NS</span>'+TX("NS-trein ","Train NS ")+esc(num)+'</span><small>'+TX("haltes, vertraging en materieel","arrêts, retard et matériel")+'</small></a>'}
 var H=sgHS(raw);if(H.length){h+='<div class="gh">'+tri+T("HS-stations","Gares CFH")+'</div>';H.forEach(function(s){var u="hs_reisinformatie.html?hs="+encodeURIComponent(s.id),sp=+s.sp||0,ln=sgLines(s.id),fr=L.fr&&!L.nl;
   h+='<div class="sr"><a class="m" href="'+u+'&m=ov"><span class="nm"><span class="ic hs">HS</span>'+esc(fr?(s.nf||s.n):s.n)+'<em>'+esc((s.nf&&s.nf!==s.n?" / "+(fr?s.n:s.nf):"")+(sp?" · "+sp+(fr?" voies":" sporen"):"")+(ln?" · "+ln:""))+'</em></span></a><span class="act"><a class="p" href="'+u+'&m=ov">'+T("Vertrekbord","Départs")+'</a><a href="'+u+'&m=pq&pick=1">'+T("Perronbord","Quai")+'</a><a href="#" data-lk="'+esc(s.id)+'">'+T("Lijnkaart","Carte")+'</a></span></div>'})}
 var NS=SQ.ns===2?stFind(raw).filter(function(x){return x.l==="NL"||!x.l}).slice(0,3):[];if(NS.length){h+='<div class="gh"><span class="nsb">NS</span>'+T("NS-stations · echte vertrektijden","Gares NS · horaires réels")+'</div>';NS.forEach(function(x){var u="hs_reisinformatie.html?s="+encodeURIComponent(x.c)+"&n="+encodeURIComponent(x.n);
   h+='<div class="sr"><a class="m" href="'+u+'&m=ov"><span class="nm"><span class="ic ns">NS</span>'+esc(x.n)+'<em>· '+esc(x.c)+'</em></span></a><span class="act"><a class="p" href="'+u+'&m=ov">'+T("Vertrektijden","Départs")+'</a><a href="'+u+'&n='+encodeURIComponent(x.n)+'&m=pq&pick=1">'+T("Perronbord","Quai")+'</a></span></div>'})}
 var LK=all.filter(function(x){return(x.n+" "+(x.nf||"")+" "+x.nl+" "+x.fr).toLowerCase().indexOf(v)>-1}).slice(0,4);
 if(LK.length&&(H.length||NS.length))h+='<div class="gh">'+T("Links","Liens")+'</div>';
 LK.forEach(function(x){h+='<a href="'+(x.u||"#")+'"'+(x.tip?' data-tip="'+x.tip+'"':'')+'><span>'+icn(x.ic)+" "+x.n+'</span><small>'+both(x.nl,x.fr)+'</small></a>'});
 h+='<a href="https://www.google.com/search?q='+encodeURIComponent(raw)+'&hl='+$("hl").value+'"><span>🔎 Google</span><small>'+esc(raw)+'</small></a>';sg.innerHTML=h;sgPos();sg.style.display="block"}
sg.addEventListener("click",function(e){var t=e.target.closest("[data-trn]");if(t){e.preventDefault();sg.style.display="none";var q=t.dataset.trn.split(":");if(q[0]==="hs")hsTrainStops(q[1]);else trainStops(q[1],"");return}});
sg.addEventListener("click",function(e){var a=e.target.closest("[data-lk]");if(!a)return;e.preventDefault();sg.style.display="none";go("lijnkaart");$("lkf").src="hs_lijnkaart.html?embed=1&t="+Date.now()+"#s="+encodeURIComponent(a.dataset.lk)});
function sgItems(){return [].filter.call(sg.querySelectorAll("a"),function(a){return !a.closest(".act")})}
$("q").addEventListener("input",sugg);
$("q").addEventListener("keydown",function(e){var a=sgItems();if(sg.style.display!=="block")return;
 if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();si=(si+(e.key==="ArrowDown"?1:-1)+a.length)%a.length;a.forEach(function(x,i){x.classList.toggle("on",i===si);var r=x.closest(".sr");if(r)r.classList.toggle("on",i===si)})}
 else if(e.key==="Enter"&&si>-1){e.preventDefault();a[si].click()}else if(e.key==="Escape")sg.style.display="none"});
document.addEventListener("click",function(e){if(!e.target.closest(".sw,#sg"))sg.style.display="none"});
addEventListener("keydown",function(e){if(e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==="INPUT"||document.querySelector("dialog[open]"))return;
 if(e.key==="/"){e.preventDefault();go("home");$("q").focus();return}var t=TABS[e.key==="0"?9:parseInt(e.key,10)-1];if(t)go(t[0])});
if(!rm)addEventListener("mousemove",function(e){var r=document.documentElement.style;r.setProperty("--mx",(e.clientX/innerWidth-.5)*-40);r.setProperty("--my",(e.clientY/innerHeight-.5)*-24)});
(function(){var K="hs_bg_list",R="Mister-Yoshi/mister-yoshi.github.io",F="achtergronden";
 function use(u){if(!u||!u.length)return;var c=u[Math.random()*u.length|0],im=new Image();im.onload=function(){document.body.style.backgroundImage="linear-gradient(160deg,rgba(0,6,22,.9),rgba(0,14,40,.86) 55%,rgba(0,8,25,.92)),url('"+c+"')";document.body.style.backgroundSize="auto,cover";document.body.style.backgroundAttachment=innerWidth>600?"fixed":"scroll"};im.src=c}
 var c=ls(K);if(c&&Date.now()-c.ts<36e5)return use(c.list);
 fetch("https://api.github.com/repos/"+R+"/contents/"+F).then(function(r){return r.json()}).then(function(f){var u=f.filter(function(x){return/\.(jpe?g|png|webp|avif)$/i.test(x.name)}).map(function(x){return x.download_url});ls(K,{list:u,ts:Date.now()});use(u)}).catch(function(){})})();
