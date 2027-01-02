/* HS Startpagina – NS-storingen, tab Storingen, tussenhaltes van een trein.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* ---------- NS-storingen en werkzaamheden ---------- */
var sdata=null,sAll=false;
/* storingen: snel tonen uit de laatste bekende stand, met time-out en automatisch opnieuw proberen */
var sT=0,sBusy=0,sTry=0,sRetry=0,sErr=0;
try{var _sc=JSON.parse(localStorage.getItem("hs_sto")||"null");if(_sc&&Date.now()-_sc.t<36e5){sdata=_sc.d;sT=_sc.t}}catch(e){}
function stoUp(force){if(sBusy)return;if(!force&&sT&&Date.now()-sT<6e4)return;sBusy=1;clearTimeout(sRetry);
 var ac=window.AbortController?new AbortController():null,to=setTimeout(function(){if(ac)ac.abort()},12e3);
 fetch(TRAIN_API+"?disruptions=1",ac?{signal:ac.signal}:{}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
  sdata=j.disruptions||[];sT=Date.now();sTry=0;sErr=0;try{localStorage.setItem("hs_sto",JSON.stringify({t:sT,d:sdata}))}catch(e){}})
 .catch(function(){sErr=1;sTry++;sRetry=setTimeout(function(){stoUp(true)},Math.min(6e4,3e3*Math.pow(2,sTry-1)))})
 .then(function(){clearTimeout(to);sBusy=0;stoDraw();nsAlert()})}
document.addEventListener("visibilitychange",function(){if(!document.hidden)stoUp()});
addEventListener("online",function(){stoUp(true)});
function nsAlert(){var el=$("nst"),bx=$("nsa");if(!el)return;var c,t;
 if(!sdata){c="#a5a8ab";t=sErr?T("NS · storingen laden lukt nog niet, nieuwe poging…","NS · chargement impossible, nouvel essai…"):T("NS · storingen laden…","NS · chargement des perturbations…")}
 else{var A=sdata.filter(function(d){return d.type!=="MAINTENANCE"}),W=sdata.length-A.length,K=A.filter(function(d){return d.type==="CALAMITY"}),near=A.filter(function(d){return d.st.indexOf("ASN")>-1});
  var top=K[0]||near[0]||A.slice().sort(function(a,b){return(b.impact||0)-(a.impact||0)})[0];
  c=K.length?"#ff4136":A.length?"#f5941f":"#1fd38a";
  var wN=W?" · "+W+" "+(W>1?"werkzaamheden":"werkzaamheid"):"",wF=W?" · "+W+" "+(W>1?"chantiers":"chantier"):"";
  t=!A.length?T("NS · geen actuele storingen"+wN,"NS · aucune perturbation en cours"+wF):T("NS · "+A.length+(A.length>1?" storingen":" storing")+" · <span class=\"notr\">"+esc(top.title||"")+(top.sit?" · "+esc(top.sit):"")+"</span>","NS · "+A.length+(A.length>1?" perturbations":" perturbation")+" · <span class=\"notr\">"+esc(top.title||"")+(top.sit?" · "+esc(top.sit):"")+"</span>")}
 bx.style.setProperty("--nc",c);el.innerHTML=t}
$("hsa").onclick=function(){stCur="hs";go("storingen")};
$("nsa").onclick=function(){stCur="ns";go("storingen")};
function dt(x){if(!x)return"";var d=new Date(x);return isNaN(d)?"":d.toLocaleDateString(L.nl?"nl-NL":"fr-FR",{day:"numeric",month:"short"})+" "+hm(x)}
function stoItem(d){var w=d.type==="MAINTENANCE",near=d.st.indexOf("ASN")>-1,when=d.period||(d.start||d.end?(dt(d.start)+(d.end?" – "+dt(d.end):"")):"");
 var meta=[d.cause,d.dur||(!w?"":"")].filter(Boolean).join(" · ");
 var det=[d.extra?'<p><b>'+T("Extra reistijd","Temps de trajet supplémentaire")+'</b> '+esc(d.extra)+'</p>':"",d.alt?'<p><b>'+T("Vervangend vervoer","Transport de remplacement")+'</b> '+esc(d.alt)+'</p>':"",when?'<p><b>'+T("Wanneer","Quand")+'</b> '+esc(when)+'</p>':"",d.desc?'<p>'+esc(d.desc)+'</p>':"",(d.advice||[]).length?'<ul>'+d.advice.map(function(a){return '<li>'+esc(a)+'</li>'}).join("")+'</ul>':""].join("");
 return '<details class="si '+(w?"w":d.type==="CALAMITY"?"c":"x")+(near?" near":"")+'"><summary><span class="sti"><span class="sty" aria-hidden="true">'+(w?"🚧":d.type==="CALAMITY"?"⛔":"⚠️")+'</span><span class="notr">'+esc(d.title||"")+'</span>'+(d.title?"":T("Melding","Avis"))+(near?'<i class="asn">Assen</i>':'')+(d.type==="CALAMITY"?'<i class="cal">'+T("Landelijk","National")+'</i>':'')+'</span>'+(d.sit?'<span class="sts">'+esc(d.sit)+'</span>':'')+(meta?'<span class="stm">'+esc(meta)+'</span>':'')+'</summary><div class="sdd">'+(det||'<p>'+T("Geen extra informatie.","Pas d’informations supplémentaires.")+'</p>')+(d.url?'<p><a href="'+esc(d.url)+'" target="_blank" rel="noopener">ns.nl ↗</a></p>':'')+'</div></details>'}
function stoDraw(err){if(!$("sto"))return;if(!sdata){setH("sto",'<div class="card pms">'+(sErr?T("Storingsinformatie laden lukt nog niet. Ik probeer het automatisch opnieuw…","Chargement des perturbations impossible pour l’instant. Nouvel essai automatique…"):T("Storingen ophalen…","Chargement des perturbations…"))+' <button class="pbt" data-sto="1">'+T("Nu opnieuw","Réessayer")+'</button></div>');return}
 var srt=function(a,b){return(b.type==="CALAMITY")-(a.type==="CALAMITY")||(b.st.indexOf("ASN")>-1)-(a.st.indexOf("ASN")>-1)||(b.impact||0)-(a.impact||0)};
 var A=sdata.filter(function(d){return d.type!=="MAINTENANCE"}).sort(srt),W=sdata.filter(function(d){return d.type==="MAINTENANCE"}).sort(srt),MAX=8;
 var col=function(t,l,emp,more,k,ic){return '<div class="stc '+k+'"><div class="sth"><span class="chi" aria-hidden="true">'+ic+'</span><b>'+t+'</b><span class="stn">'+l.length+'</span></div>'+(l.length?l.slice(0,more?l.length:MAX).map(stoItem).join(""):'<p class="ste">'+emp+'</p>')+(!more&&l.length>MAX?'<button class="pbt stx" id="stx">'+T("Toon alle "+l.length,"Afficher les "+l.length)+'</button>':'')+'</div>'};
 var K=A.filter(function(d){return d.type==="CALAMITY"}),NR=A.filter(function(d){return d.st.indexOf("ASN")>-1}),top=K[0]||NR[0]||A[0],sc=K.length?"#ff4136":A.length?"#f5941f":"#1fd38a";
 var sum='<div class="sts-sum" style="--sc:'+sc+'"><div class="ic" aria-hidden="true">'+(K.length?"⛔":A.length?"⚠️":"✓")+'</div><div class="tx"><b class="s1">'+T((A.length?A.length+(A.length>1?" storingen":" storing")+" bij NS":"Geen storingen bij NS")+(W.length?" · "+W.length+" werkzaamheden":""),(A.length?A.length+(A.length>1?" perturbations":" perturbation")+" chez NS":"Aucune perturbation chez NS")+(W.length?" · "+W.length+" travaux":""))+'</b><span class="s2">'+(top?esc((top.title||"")+(top.sit?" · "+top.sit:"")):T("Alle NS-treinen rijden volgens de dienstregeling.","Tous les trains NS circulent selon l’horaire."))+'</span></div><div class="rt"><i>'+T("bijgewerkt "+hm(sT),"mis à jour "+hm(sT))+'</i><button class="pbt" data-sto="1">'+T("Vernieuwen","Actualiser")+'</button></div></div>';
 setH("sto",sum+'<div class="stw">'+col(T("Storingen","Perturbations"),A,T("✓ Geen actuele storingen.","✓ Aucune perturbation en cours."),true,"k-red","⚠️")+col(T("Werkzaamheden","Travaux"),W,T("Geen werkzaamheden op dit moment.","Aucuns travaux en ce moment."),sAll,"k-or","🚧")+'</div><p class="stf">'+T("Bron: NS"+(sErr?" · verversen mislukt, nieuwe poging volgt":"")+" · meldingen rond Assen staan bovenaan","Source : NS"+(sErr?" · échec, nouvel essai en cours":"")+" · les avis autour d’Assen sont en tête")+'</p>');
 var b=$("stx");if(b)b.onclick=function(){sAll=true;stoDraw()}
 var n=$("vtn");if(n)n.textContent=A.length?A.length:"";nvBadge();
 var near=A.filter(function(d){return d.st.indexOf("ASN")>-1||d.type==="CALAMITY"}),al=$("vtal");
 if(al){al.hidden=!near.length;al.innerHTML=near.length?'<button data-v="sto">⚠️ <b class="notr">'+esc(near[0].title||"")+'</b><span class="notr">'+(near[0].sit?' · '+esc(near[0].sit):'')+'</span>'+(near.length>1?' <span>+'+(near.length-1)+'</span>':'')+'<i>'+T("Bekijk storingen","Voir les perturbations")+' ›</i></button>':''}}

/* ---------- tab Storingen: NS en HS gescheiden; HS ook met geplande werkzaamheden ---------- */
var stCur="ns";try{stCur=localStorage.getItem("hs_stab")||"ns"}catch(e){}
function stSub(v){stCur=v==="hs"?"hs":"ns";try{localStorage.setItem("hs_stab",stCur)}catch(e){}document.querySelectorAll("#stab button").forEach(function(b){var on=b.dataset.s===stCur;b.classList.toggle("on",on);b.setAttribute("aria-selected",on)});
 $("sp-ns").hidden=stCur!=="ns";$("sp-hs").hidden=stCur!=="hs";if(stCur==="hs")hsStoDraw()}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#stab button");if(b){stSub(b.dataset.s);if(b.dataset.s==="ns")stoUp();else hsStoUp()}});
var hsStoT=0,hsStoBusy=0;
function hsNetLoad(cb){if(window.HS&&HS.net)return cb();var sc=document.createElement("script");sc.src="hs-net.js?v=20270102a";sc.onload=cb;sc.onerror=function(){hsStoBusy=0};document.head.appendChild(sc)}
function hsStoUp(){if(hsStoBusy)return;hsStoBusy=1;hsNetLoad(function(){hsStoGo()})}
function hsStoGo(){Promise.resolve(HS.net.load(true)).catch(function(){}).then(function(){hsStoBusy=0;hsStoT=Date.now();hsStoDraw()})}
setInterval(function(){var p=$("p-storingen");if(p&&p.classList.contains("on")&&!document.hidden){if(stCur==="hs")hsStoUp();else stoUp()}},6e4);
/* eindtijd van een planning of een tweede melding uit Storingsbeheer (die kan nog geen einde hebben) */
function hsTot(p){return p.raw?+p.raw.until||+p.raw.norm||0:p.until}
function hsPer(a,b){return dt(a)+(b?" – "+dt(b):"")}
function hsIn(t){var m=Math.round((t-Date.now())/6e4);if(m<60)return T("over "+Math.max(1,m)+" min","dans "+Math.max(1,m)+" min");var h=Math.round(m/60);if(h<48)return T("over "+h+" uur","dans "+h+" h");var d=Math.round(h/24);return T("over "+d+" dagen","dans "+d+" jours")}
function hsStoDraw(){var E=$("hssto");if(!E)return;var N=window.HS&&HS.net,now=Date.now(),fr=!L.nl&&L.fr;
 var c=cfg.ond?{c:"#5b7cff",l:"Treindienst onderbroken",lf:"Service interrompu"}:ST[cfg.type]||ST.operationeel,act=cfg.type!=="operationeel";
 var isI=function(p){return p.type==="info"},PN=(N&&N.planNow?N.planNow(now):[]).filter(function(p){return !isI(p)}),PL=(N&&N.plans?N.plans().filter(function(p){return p.from>now}):[]).filter(function(p){return !isI(p)});
 /* informatie: berichten uit HS Net (soort Informatie) en bijzondere dagen, vanaf twee weken van tevoren tot ze voorbij zijn */
 var IN=(N&&N.plans?N.plans().filter(function(p){return isI(p)&&p.until>now&&p.from<now+14*864e5}):[]).map(function(p){return{a:p.from,z:p.until,t:esc(fr?(p.fr||p.nl||""):HS.deFree(p.type||"werkzaamheden",p.nl||p.fr||"",false,p.de)),h:T("Informatie","Information"),per:hsPer(p.from,hsTot(p))}});
 ((N&&N.get&&N.get()||{}).cal||[]).forEach(function(c){if(!c||!c.d)return;var d0=new Date(c.d+"T00:00").getTime(),d1=new Date((c.d2||c.d)+"T00:00").getTime(),hm2=function(x){return x?(+x.slice(0,2)*60+ +x.slice(3))*6e4:0},a=d0+hm2(c.h0),z=c.h1?d1+hm2(c.h1)+(!c.d2&&c.h0&&c.h1<=c.h0?864e5:0):d1+864e5;if(z<=now||a>now+14*864e5)return;
  var ls=(c.ln||[]).map(function(id){var l=N.line(id);return l?N.lab(l,fr):""}).filter(Boolean),svc=c.t==="x"?(fr?"Pas de trains":"Geen treinen"):c.t==="we"?(fr?"Horaire du week-end":"Weekenddienst"):(fr?"Horaire de semaine":"Doordeweekse dienst");if(c.x2&&c.t!=="x")svc+=fr?", avec trains supplémentaires":", met extra treinen";svc=esc(svc);
  IN.push({a:a,z:z,h:c.n?esc(c.n):T("Bijzondere dag","Jour particulier"),per:hsPer(a,z),t:svc+(ls.length?" · "+esc(ls.join(", ")):"")+"."})});
 IN.sort(function(x,y){return x.a-y.a});
 var cnt=(act?1:0)+PN.length,hn=$("hsn");if(hn)hn.textContent=cnt||"";nvBadge();
 var card=function(type,title,per,txt,badge,live){var cc=ST[type]||ST.storing;return '<div class="hsc'+(live?" live":"")+'" style="--hc:'+cc.c+'"><div class="hsch"><span class="hsci">'+(STI[type]||"⚠")+'</span><b>'+title+'</b>'+(badge?'<span class="hscb">'+badge+'</span>':'')+'</div>'+(per?'<div class="hscp">'+per+'</div>':'')+(txt?'<p>'+txt+'</p>':'')+'</div>'};
 var top=act?{h:T(c.l,c.lf),t:esc((fr?(cfg.fr||cfg.nl||c.fr):HS.deFree(cfg.type,cfg.nl||c.nl,false,cfg.de)))}:PN[0]?{h:T((ST[PN[0].type]||ST.werkzaamheden).l,(ST[PN[0].type]||ST.werkzaamheden).lf),t:esc(fr?(PN[0].fr||PN[0].nl||""):(PN[0].nl||PN[0].fr||""))}:null,sc=act?c.c:PN.length?(ST[PN[0].type]||ST.werkzaamheden).c:"#1fd38a";
 var h='<div class="sts-sum" style="--sc:'+sc+'"><div class="ic" aria-hidden="true">'+(act?(STI[cfg.type]||"⚠"):PN.length?(STI[PN[0].type]||"🚧"):"✓")+'</div><div class="tx"><b class="s1">'+(top?top.h+(cnt>1?' <span class="stn">+'+(cnt-1)+'</span>':""):T("HS-net rijdt normaal","Le réseau CFH circule normalement"))+'</b><span class="s2">'+(top?top.t:T("Alle HS-treinen rijden volgens de dienstregeling.","Tous les trains CFH circulent selon l’horaire."))+'</span></div><div class="rt">'+(PL.length||IN.length?'<i>'+T([PL.length?PL.length+" gepland":"",IN.length?IN.length+" informatie":""].filter(Boolean).join(" · "),[PL.length?PL.length+" à venir":"",IN.length?IN.length+" info":""].filter(Boolean).join(" · "))+'</i>':'')+(hsStoT?'<i>'+T("bijgewerkt "+hm(hsStoT),"mis à jour "+hm(hsStoT))+'</i>':'')+'</div></div>';
 h+='<div class="stw hsw"><div class="stc k-red"><div class="sth"><span class="chi" aria-hidden="true">⚠️</span><b>'+T("Nu","Maintenant")+'</b><span class="stn">'+cnt+'</span></div>';
 if(act)h+=card(cfg.type,T(c.l,c.lf),cfg.until?T("Verwacht tot ","Prévu jusqu’à ")+dt(cfg.until):"",esc((fr?(cfg.fr||cfg.nl||c.fr):HS.deFree(cfg.type,cfg.nl||c.nl,false,cfg.de))),T("actueel","en cours"),1);
 PN.forEach(function(p){var t=ST[p.type]||ST.werkzaamheden;h+=card(p.type,T(t.l,t.lf),hsPer(p.from,hsTot(p)),esc(fr?(p.fr||p.nl||""):HS.deFree(p.type||"werkzaamheden",p.nl||p.fr||"",false,p.de)),p.raw?T("actueel","en cours"):T("gepland, nu bezig","planifié, en cours"),1)});
 if(!cnt)h+='<div class="hsok">✓ '+T("Geen storingen op het HS-net. Alle treinen rijden volgens de dienstregeling.","Aucune perturbation sur le réseau CFH. Tous les trains circulent selon l’horaire.")+'</div>';
 h+='</div><div class="stc k-or"><div class="sth"><span class="chi" aria-hidden="true">🚧</span><b>'+T("Gepland","À venir")+'</b><span class="stn">'+PL.length+'</span></div>';
 h+=PL.length?PL.slice(0,40).map(function(p){var t=ST[p.type]||ST.werkzaamheden;return card(p.type,T(t.l,t.lf),hsPer(p.from,hsTot(p)),esc(fr?(p.fr||p.nl||""):HS.deFree(p.type||"werkzaamheden",p.nl||p.fr||"",false,p.de)),hsIn(p.from),0)}).join(""):'<p class="ste">'+T("Geen geplande werkzaamheden.","Aucun travaux planifiés.")+'</p>';
 h+='</div><div class="stc k-bl"><div class="sth"><span class="chi" aria-hidden="true">ℹ</span><b>'+T("Informatie","Information")+'</b><span class="stn">'+IN.length+'</span></div>';
  h+=IN.length?IN.map(function(x){var nw=x.a<=now;return '<div class="hsc'+(nw?" live":"")+'" style="--hc:#4d7cff"><div class="hsch"><span class="hsci">ℹ</span><b>'+x.h+'</b><span class="hscb">'+(nw?T("nu","en cours"):hsIn(x.a))+'</span></div><div class="hscp">'+x.per+'</div>'+(x.t?'<p>'+x.t+'</p>':'')+'</div>'}).join(""):'<p class="ste">'+T("Geen bijzonderheden.","Rien de particulier.")+'</p>';
  h+='</div></div><p class="stf">'+T("Bron: HS · geplande werkzaamheden gaan vanzelf in en uit op de borden en in de reisplanner","Source : CFH · les travaux planifiés s’activent d’eux-mêmes sur les écrans et dans le planificateur")+'</p>';
 setH("hssto",h)}

/* reisplanner: echte OV-gegevens en het HS-net strikt gescheiden, elk in een eigen sub-tab */
var psCur="ov";try{psCur=localStorage.getItem("hs_psrc")||"ov"}catch(e){}
function psSet(v){psCur=v==="hs"?"hs":"ov";try{localStorage.setItem("hs_psrc",psCur)}catch(e){}document.querySelectorAll("#psrc button").forEach(function(b){var on=b.dataset.ps===psCur;b.classList.toggle("on",on);b.setAttribute("aria-selected",on)});
 $("pov").hidden=psCur!=="ov";$("phs").hidden=psCur!=="hs";if(psCur==="hs"&&!$("phf").src)$("phf").src="hs_reisplanner.html?embed=1"}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#psrc button");if(b)psSet(b.dataset.ps)});
/* ---------- tussenhaltes (klik op een trein) ---------- */
var VROWS=[];
/* kop van het ritvenster: lijnnummer (NS) of soort + treinnummer, bestemming groot; daaronder één regel uitleg in de gekozen taal */
function jHead(o){var chip=o.ln?'<span class="jln" title="'+both("Lijnnummer (NS)","Numéro de ligne (NS)")+'">'+esc(o.ln)+'</span>':'<span class="jln tn">'+esc((o.cat?o.cat+" ":"")+(o.nr||""))+'</span>';
 $("jdt").innerHTML=chip+'<span class="jto"><i>→</i> '+esc(o.dest||"")+'</span>';
 var a=[o.cl||(o.cat==="SPR"?"Sprinter":o.cat==="IC"?"Intercity":o.cat),o.ln&&o.nr?TX("trein ","train ")+o.nr:"",o.op&&o.op!=="NS"?o.op:"",o.parts&&o.parts.length?(o.parts.length>1?TX("treinstellen ","rames "):TX("treinstel ","rame "))+o.parts.join(" + "):""].filter(Boolean);
 $("jds").innerHTML='<span class="jsub">'+esc(a.join(" · "))+'</span>'+(o.dep?'<span class="jdep">'+o.dep+'</span>':'')}
/* tijdlijn; hi = de halte waar je bent (of de eerstvolgende). Haltes ervoor zijn ingeklapt. */
function jList(S,hi,here){var past=hi>0?hi:0,P=function(s){return s.pd||s.pa},A=function(s){return s.ad||s.aa},dl=function(s){var p=P(s),a=A(s);return p&&a?Math.round((new Date(a)-new Date(p))/6e4):0};
 var last=S[S.length-1],h0=S[hi>-1?hi:0],t0=h0&&(h0.ad||h0.pd),t1=last&&(last.aa||last.pa),min=t0&&t1?Math.round((new Date(t1)-new Date(t0))/6e4):null,nst=S.length-1-(hi>-1?hi:0);
 var sum=h0&&last&&h0!==last?'<div class="jsum"><span><b>'+esc(h0.n)+'</b> '+hm(h0.pd||h0.pa)+'</span><span class="jar">→</span><span><b>'+esc(last.n)+'</b> '+hm(last.pa||last.pd)+'</span><span class="jmn">'+(min!=null?min+" min":"")+(nst>1?" · "+(nst-1)+(nst===2?TX(" tussenhalte"," arrêt intermédiaire"):TX(" tussenhaltes"," arrêts intermédiaires")):nst===1?TX(" · zonder stops"," · sans arrêt"):"")+'</span></div>':'';
 var row=function(s,i){var p=P(s),l=dl(s),k=s.atr||s.ptr,ch=s.atr&&s.ptr&&s.atr!==s.ptr,end=i===S.length-1,t=end?(s.pa||s.pd):(s.pd||s.pa);
  return '<li class="js'+(i<hi?" past":"")+(i===hi?" here":"")+(end?" end":"")+(i===0?" first":"")+(s.x?" x":"")+'"><span class="jt">'+(t?hm(t):"")+(l>0?'<s>+'+l+'</s>':'')+'</span><span class="jd"></span><span class="jn">'+esc(s.n)+(i===hi&&here?'<small class="jhere">'+here+'</small>':'')+(s.x?' <em>'+TX("vervalt","supprimé")+'</em>':'')+'</span>'+(k?'<span class="jk'+(ch?" ch":"")+'" title="'+(ch?esc(TX("Ander spoor (was "+s.ptr+")","Autre voie (était "+s.ptr+")")):TX("Spoor","Voie"))+'">'+esc(k)+'</span>':'<span></span>')+'</li>'};
 return sum+(past>0?'<button type="button" class="jfold" data-jfold="1">'+TX(past+(past>1?" eerdere haltes tonen":" eerdere halte tonen"),"Afficher "+past+(past>1?" arrêts précédents":" arrêt précédent"))+'</button>':'')+'<ol class="jl'+(past>0?" fold":"")+'">'+S.map(row).join("")+'</ol><p class="jm small">'+TX("Bron: NS","Source : NS")+'</p>'}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-jfold]");if(!b)return;var L2=b.nextElementSibling;L2.classList.toggle("fold");b.hidden=true});
function jOpen(x){var nr=tnr(x),ty=(x.product&&x.product.categoryCode)||"",tr=x.actualTrack||x.plannedTrack||"",ln=nsLine(x),dlx=info(x).dl;
 var dep=TX("Vertrek "+esc(VST.n)+" "+hm(x.plannedDateTime),"Départ de "+esc(VST.n)+" "+hm(x.plannedDateTime))+(dlx>0?' <s class="jdl">+'+dlx+'</s>':'')+(tr?TX(" · spoor "," · voie ")+'<span class="jk">'+esc(tr)+'</span>':'');
 jHead({ln:ln,cat:ty,cl:x.product&&x.product.longCategoryName,nr:nr,dest:x.direction,dep:dep});
 $("jdb").innerHTML='<p class="jm">'+TX("Tussenhaltes ophalen…","Chargement des arrêts…")+'</p>';$("jd").showModal();
 var fb=function(){var rs=(x.routeStations||[]).map(function(r){return r.mediumName||r.name||""}).filter(Boolean);
  $("jdb").innerHTML=rs.length?'<p class="jm">'+TX("Alleen de belangrijkste stations zijn beschikbaar:","Seules les gares principales sont disponibles :")+'</p>'+jList([{n:VST.n,pd:x.plannedDateTime,ptr:tr}].concat(rs.map(function(n){return{n:n}})).concat([{n:x.direction||""}]),0,""):'<p class="jm">'+TX("De tussenhaltes zijn nu niet beschikbaar.","Les arrêts ne sont pas disponibles pour le moment.")+'</p>'};
 if(!nr)return fb();
 fetch(TRAIN_API+"?journey="+encodeURIComponent(nr)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var S=j.stops||[];if(!S.length)return fb();
  var hi=-1;S.forEach(function(s,i){if(hi<0&&nrm(s.n)===nrm(VST.n))hi=i});
  if(!ln&&j.ln)jHead({ln:j.ln,cat:ty,cl:j.cl,nr:nr,dest:x.direction,dep:dep});
  $("jdb").innerHTML=jList(S,hi,TX("hier vertrek je","vous partez d’ici"))}).catch(fb)}
document.addEventListener("click",function(e){var r=e.target.closest&&e.target.closest("#vstaat .rw");if(r&&VROWS[+r.dataset.k])jOpen(VROWS[+r.dataset.k])});
document.addEventListener("keydown",function(e){if(e.key!=="Enter")return;var r=e.target.closest&&e.target.closest("#vstaat .rw");if(r&&VROWS[+r.dataset.k])jOpen(VROWS[+r.dataset.k])});
$("jdx").onclick=function(){$("jd").close()};$("jd").addEventListener("click",function(e){if(e.target.id==="jd")$("jd").close()});
