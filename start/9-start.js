/* HS Startpagina – Start-tab, treinnummer zoeken, Mijn trajecten, station via GPS, updatemelding, pushmeldingen.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* ---------- Start: vertrek, HS-net vandaag, volgende HS-trein, snelle links aanpassen, treintje dat aftelt ---------- */
function sdepDraw(){var E=$("sdep");if(!E)return;$("sdepn").textContent=VST.n||"Assen";
 if(!tdata){setH("sdep",'<p class="sbm">'+TX("Geen live data","Pas de données en direct")+'</p>');return}
 var u=(tdata.payload&&tdata.payload.departures||[]).filter(function(x){return new Date(x.actualDateTime).getTime()>Date.now()-3e4}).slice(0,3);
 if(!u.length){var f=tdata.first;setH("sdep",'<p class="sbm">'+(f?TX("Dienst voorbij. Eerste trein "+hm(f.plannedDateTime)+" naar "+esc(f.direction)+".","Service terminé. Premier train "+hm(f.plannedDateTime)+" vers "+esc(f.direction)+"."):TX("Geen treinen meer.","Plus de trains."))+'</p>');return}
 setH("sdep",u.map(function(x){var i=info(x);return '<div class="sdr'+(x.cancelled?" x":"")+'"><span class="tm">'+hm(x.plannedDateTime)+(i.dl>0?'<s>+'+i.dl+'</s>':'')+'</span>'+(function(){var l=nsLine(x),n=tnr(x);return l?'<span class="ty ln" title="'+both("Lijnnummer (NS)","Numéro de ligne (NS)")+'">'+esc(l)+'</span>':'<span class="ty tn2" title="'+both("Treinnummer (geen lijnnummer)","Numéro de train (pas de numéro de ligne)")+'">'+esc(n?((i.ty?i.ty+" ":"")+n):i.ty)+'</span>'})()+'<span class="dn">'+esc(x.direction)+(x.cancelled?' <em>'+TX("vervalt","supprimé")+'</em>':'')+'</span><span class="pl'+(i.chg?" ch":"")+'">'+esc(i.tr||"–")+'</span></div>'}).join(""))}
var SHS=0;
function shsLoad(){if(SHS)return;SHS=1;hsvLoad(function(){HS.net.load().then(function(){SHS=2;shsDraw()}).catch(function(){SHS=3;shsDraw()})})}
function shsDraw(){var A=$("shs"),B2=$("shn");if(!A||!B2)return;if(SHS!==2){var m='<p class="sbm">'+(SHS===3?TX("HS-net niet geladen.","Réseau CFH non chargé."):TX("Laden…","Chargement…"))+'</p>';setH("shs",m);setH("shn",m);return}
 var N=HS.net,n=N.get(),F=!!(L.fr&&!L.nl),now=Date.now(),d=new Date(),rit=0,cx=0,bus=0;
 try{N.lines(d).forEach(function(l){if(l.bus)return;N.trips(l,d).forEach(function(t){if(t.bus)return;rit++;if(t.cx)cx++})});bus=(N.busTrips(d)||[]).length}catch(e){}
 var it=[];it.push('🚆 '+TX('<b>'+rit+'</b> ritten vandaag'+(cx?' · <b class="bad">'+cx+'</b> rijden niet':' · alles rijdt'),'<b>'+rit+'</b> trajets aujourd’hui'+(cx?' · <b class="bad">'+cx+'</b> supprimés':' · tout circule'))+(bus?' · 🚌 '+bus:''));
 var P=(n.plan||[]).filter(function(p){return p.type!=="info"&&+p.until>now&&+p.from<now+14*864e5}).sort(function(a,b){return a.from-b.from})[0];
 if(P){var dd=new Date(+P.from),wd=dd.toLocaleDateString(F?"fr-BE":"nl-NL",{weekday:"short",day:"numeric",month:"short"});it.push('🚧 '+(+P.from<=now?TX("Nu: ","Maintenant : "):wd+" "+hm(+P.from)+": ")+esc(F?(P.fr||P.nl||""):HS.deFree(P.type||"werkzaamheden",P.nl||P.fr||"",false,P.de)).slice(0,90))}
 var C=(n.cal||[]).filter(function(c){return c.d>=N.ymd(d)&&new Date(c.d+"T00:00")<now+14*864e5}).sort(function(a,b){return a.d<b.d?-1:1})[0];
 if(C)it.push('🗓️ '+esc(C.n||TX("Bijzondere dag","Jour particulier"))+' · '+new Date(C.d+"T12:00").toLocaleDateString(F?"fr-BE":"nl-NL",{weekday:"short",day:"numeric",month:"short"}));
 if(n.nx&&n.nx.d&&new Date(n.nx.d+"T00:00")<now+45*864e5)it.push('📅 '+esc((F?(n.nx.nf||n.nx.n):(n.nx.n||n.nx.nf))||TX("Nieuwe dienstregeling","Nouvel horaire"))+' · '+TX("vanaf ","à partir du ")+new Date(n.nx.d+"T12:00").toLocaleDateString(F?"fr-BE":"nl-NL",{day:"numeric",month:"long"}));
 setH("shs",'<div class="shl">'+it.map(function(x){return '<div>'+x+'</div>'}).join("")+'</div>');
 var sid="";try{sid=localStorage.getItem("hs_hsv")||""}catch(e){}if(!N.st(sid)){var c0=n.st.filter(function(x){return x.cap})[0]||n.st[0];sid=c0?c0.id:""}
 var D=[];try{D=N.departures(sid,new Date(),8).filter(function(x){return !x.pass&&!x.np})}catch(e){}var x=D[0];
 if(!x){setH("shn",'<p class="sbm">'+TX("Geen HS-treinen meer vandaag.","Plus de trains CFH aujourd’hui.")+'</p>');return}
 var l=x.line.of||x.line,dn=N.st(x.dest),st=N.st(sid),nm2=function(o){return o?(F?(o.nf||o.n):o.n):""};
 setH("shn",'<div class="shn"><b class="tm">'+hm(x.t)+'</b><span><b>'+esc((x.bus?"Bus":N.catTx(l.cat||"HS",F))+(x.nr&&!x.bus?" "+x.nr:""))+' → '+esc(nm2(dn))+'</b><small>'+TX("vanaf ",/^[aeiouyhâéèêîôûAEIOUYHÂÉÈÊÎÔÛ]/.test(nm2(st))?"au départ d’":"au départ de ")+esc(nm2(st))+(x.tr?TX(" · spoor "," · voie ")+esc(x.tr):"")+(x.x?' · <em class="bad">'+TX("rijdt niet","supprimé")+'</em>':x.dl?' · <em class="bad">+'+x.dl+' min</em>':'')+'</small></span></div>')}
/* snelle links: zelf kiezen welke je ziet (per apparaat) */
var LKH={};try{LKH=JSON.parse(localStorage.getItem("hs_lkhide")||"{}")||{}}catch(e){LKH={}}var LKE=false;
function lkApply(){var G=$("g-home");if(!G)return;[].forEach.call(G.children,function(a,i){var x=HOME[i];if(!x)return;var k=x.u||x.tip||x.n,off=!!LKH[k];a.classList.toggle("lkoff",off);a.hidden=off&&!LKE;a.classList.toggle("lked",LKE)});G.classList.toggle("lkedit",LKE);$("lked").innerHTML=LKE?TX("Klaar","Terminé"):TX("Aanpassen","Personnaliser")}
document.addEventListener("click",function(e){var G=$("g-home");if(!LKE||!G)return;var a=e.target.closest&&e.target.closest("#g-home .tile");if(!a)return;e.preventDefault();e.stopPropagation();var i=[].indexOf.call(G.children,a),x=HOME[i];if(!x)return;var k=x.u||x.tip||x.n;if(LKH[k])delete LKH[k];else LKH[k]=1;try{localStorage.setItem("hs_lkhide",JSON.stringify(LKH))}catch(x2){}lkApply()},true);
$("lked").onclick=function(){LKE=!LKE;lkApply()};try{lkApply()}catch(e){} /* tegels zijn al getekend (1-kern.js) */
/* treintje onder de kopbalk: telt af naar je trein (eerste van mijn trajecten, anders de volgende uit het gekozen station); staat stil, schuift per update een stukje op */
function railDraw(){var R=document.querySelector(".rail");if(!R)return;R.style.display=SET.rail?"":"none";if(!SET.rail)return;var tr=R.querySelector(".train"),lb=R.querySelector(".rlb"),sg=R.querySelector(".rsig");
 if(!lb){lb=document.createElement("div");lb.className="rlb mono";R.appendChild(lb);sg=document.createElement("i");sg.className="rsig";R.appendChild(sg)}
 var dep=null,txt="";var m0=MTR&&MTR[0]&&MTD[MTR[0].a+">"+MTR[0].b];
 if(m0&&m0.trips&&m0.trips[0]){var f=m0.trips[0];dep={t:new Date(f.at||f.pt).getTime(),pt:f.pt,lab:(f.c||"")+" "+MTR[0].an+" → "+MTR[0].bn+(f.tr?" · "+TX("spoor ","voie ")+f.tr:"")}}
 else if(tdata){var u=(tdata.payload&&tdata.payload.departures||[]).filter(function(x){return !x.cancelled&&new Date(x.actualDateTime).getTime()>Date.now()-3e4})[0];if(u){var i=info(u);dep={t:new Date(u.actualDateTime).getTime(),pt:u.plannedDateTime,lab:i.ty+" "+u.direction+(i.tr?" · "+TX("spoor ","voie ")+i.tr:"")}}}
 if(!dep){tr.style.left="0px";lb.innerHTML='<span>'+TX("Geen live data","Pas de données en direct")+'</span><span></span>';sg.className="rsig";return}
 tr.style.transition=$("p-vertrek").classList.contains("on")?"none":""; /* op Vertrek beweegt niets */
 var mn=Math.round((dep.t-Date.now())/6e4),f2=Math.max(0,Math.min(1,1-mn/30)),W=R.clientWidth-200;tr.style.left=Math.round(Math.max(0,W)*f2)+"px";sg.className="rsig"+(mn<=0?" go":"");
 lb.innerHTML='<span>'+esc(dep.lab)+'</span><span>'+(mn<=0?TX("vertrekt nu","part maintenant"):TX("vertrekt over "+mn+" min","part dans "+mn+" min"))+" · "+hm(dep.pt)+'</span>'}
setInterval(function(){if(!document.hidden)railDraw()},15e3);addEventListener("resize",function(){railDraw()});
/* ---------- treinnummer opzoeken: HS-ritten uit HS Net (geen live data), NS-ritten via de Worker ---------- */
function hsNm(id){var x=HS.net.st(id);return x?(L.fr&&!L.nl?(x.nf||x.n):x.n):id}
function hsTrainFind(nr){if(!(window.HS&&HS.net&&SQ.hs===2))return null;var now=Date.now(),best=null,bs=1e18;
 [-1,0,1].forEach(function(dd){var d=new Date();d.setDate(d.getDate()+dd);var LN;try{LN=HS.net.lines(d)}catch(e){return}
  LN.forEach(function(l){if(l.bus)return;var T0;try{T0=HS.net.trips(l,d)}catch(e){return}T0.forEach(function(tr){if(String(tr.nr)!==String(nr)||tr.bus||!tr.stops||tr.stops.length<2)return;
   var a=HS.net.ms(tr,tr.stops[0].dep),z=HS.net.ms(tr,tr.stops[tr.stops.length-1].arr),sc=now<a?a-now:now>z?(now-z)*3:0;if(sc<bs){bs=sc;best=tr}})})});
 return best}
function hsTrainStops(nr){var tr=hsTrainFind(nr);$("jds").innerHTML="";
 if(!tr){$("jdt").innerHTML=esc("HS "+nr);$("jdb").innerHTML='<p class="jm">'+TX("Deze trein rijdt vandaag niet op het HS-net.","Ce train ne circule pas aujourd’hui sur le réseau CFH.")+'</p>';$("jd").showModal();return}
 var fr=L.fr&&!L.nl,l=tr.line.of||tr.line,S=tr.stops.filter(function(x){return !x.ps}),now=Date.now(),hi=-1;
 S.forEach(function(x,i){var t=HS.net.ms(tr,x.dep);if(hi<0&&t>=now-3e4)hi=i});
 var ty=HS.net.tyOf?HS.net.tyOf(tr.line):null,U=HS.net.stock?HS.net.stock(tr):null,nx=U&&U.length&&HS.net.stockNext?HS.net.stockNext(tr,U[0].nr):null,nxS=nx?nx.stops.filter(function(x){return !x.cx&&!x.ps}):[];
 /* gesplitste trein: alle delen rijden onder dit nummer */
 var PT=HS.net.wingParts?HS.net.wingParts(tr):[],ptH=PT.map(function(p){var Q=p.tr.stops,k=Q.findIndex(function(x){return x.s===p.at}),bk=tr.dir===-1,R=bk?Q.slice(0,k+1):Q.slice(k);
  return '<p class="jm">✂️ '+(bk?TX("Deel uit "+esc(hsNm(Q[0].s))+", gekoppeld in "+esc(hsNm(p.at)),"Partie de "+esc(hsNm(Q[0].s))+", attelée à "+esc(hsNm(p.at))):TX("Splitst in "+esc(hsNm(p.at))+", deel naar "+esc(hsNm(Q[Q.length-1].s)),"Se divise à "+esc(hsNm(p.at))+", partie vers "+esc(hsNm(Q[Q.length-1].s))))+': '+R.map(function(x,i){return hm(new Date(HS.net.ms(p.tr,i===R.length-1?x.arr:x.dep)).toISOString())+" "+esc(hsNm(x.s))}).join(" · ")+'</p>'}).join("");
 $("jdt").innerHTML=esc((l.cat||"HS")+" "+(tr.nr||""))+" → "+esc(PT.length&&tr.dir!==-1?[hsNm(S[S.length-1].s)].concat(PT.map(function(p){return hsNm(p.tr.stops[p.tr.stops.length-1].s)})).join(" / "):hsNm(S[S.length-1].s));
 $("jds").innerHTML=[ty?esc(ty.n):"",U&&U.length?TX((U.length>1?"treinstellen ":"treinstel ")+esc(U.map(function(f){return f.nr}).join(" + ")),(U.length>1?"rames ":"rame ")+esc(U.map(function(f){return f.nr}).join(" + "))):"",nx&&nxS.length?TX("daarna ","ensuite ")+esc(((nx.line.of||nx.line).cat||"")+" "+(nx.nr||"")):"",tr.cx?'<span style="color:#ff8a80;font-weight:600">'+TX("rijdt vandaag niet","ne circule pas aujourd’hui")+'</span>':""].filter(Boolean).join(" · ");
 $("jdb").innerHTML=ptH+'<ol class="jl">'+S.map(function(x,i){var p=HS.net.ms(tr,x.pd!=null?x.pd:x.dep),dl=+x.dl||0,k=x.tr||"";
   return '<li class="js'+(hi>-1&&i<hi?" past":"")+(i===hi?" here":"")+(i===S.length-1?" end":"")+(x.cx||tr.cx?" x":"")+'"><span class="jt">'+hm(new Date(i===S.length-1?HS.net.ms(tr,x.pa!=null?x.pa:x.arr):p).toISOString())+(dl>0?'<s>+'+dl+'</s>':'')+'</span><span class="jd"></span><span class="jn">'+esc(hsNm(x.s))+(x.cx?' <em>'+TX("vervalt","supprimé")+'</em>':'')+'</span>'+(k?'<span class="jk">'+esc(k)+'</span>':'<span></span>')+'</li>'}).join("")+'</ol>'+
  '<p class="jm small">'+TX("Bron: HS Net (dienstregeling en storingen, geen live data) · gele halte = volgende halte","Source : CFH Net (horaire et perturbations, pas de données en direct) · arrêt jaune = prochain arrêt")+' · <a href="#live" data-golive="1" style="color:#a9c0ff">'+TX("Op Live bekijken","Voir sur Live")+'</a></p>';
 $("jd").showModal()}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-golive]");if(!a)return;e.preventDefault();$("jd").close();go("live")});
/* ---------- Mijn trajecten (alleen NS): vaste reizen op Start met de eerstvolgende treinen en of er iets aan de hand is ---------- */
var MTR=[],MTD={},MTT=0,MTF=false;try{MTR=JSON.parse(localStorage.getItem("hs_mtr")||"[]")||[]}catch(e){MTR=[]}
function mtrSave(){try{localStorage.setItem("hs_mtr",JSON.stringify(MTR))}catch(e){}}
function mtrDur(m){return m>=60?Math.floor(m/60)+":"+String(m%60).padStart(2,"0")+" u":m+" min"}
function mtrDraw(){var E=$("mtr");if(!E)return;var h="";
 MTR.forEach(function(t,i){var d=MTD[t.a+">"+t.b],cl="ok",chip=TX("Rijdt normaal","Circule normalement"),body="",msg="";
  if(!d)body='<div class="mtm">'+TX("Laden…","Chargement…")+'</div>';
  else if(d.err)body='<div class="mtm">'+TX("Geen reisinformatie (geen verbinding)","Pas d’info voyageurs (pas de connexion)")+'</div>',chip="",cl="";
  else{var L=d.trips;if(!L.length){chip="";body='<div class="mtm">'+TX("Vandaag geen treinen meer","Plus de trains aujourd’hui")+'</div>'}
   else{var f=L[0],bad=L.filter(function(x){return x.st!=="NORMAL"||x.x}),xx=L.filter(function(x){return x.st==="CANCELLED"||x.x});
    if(xx.length&&xx[0]===f){cl="x";chip="✕ "+TX("Rit vervalt","Trajet supprimé")}else if(bad.length){cl="w";chip="⚠ "+TX("Verstoring","Perturbation")}
    msg=(L.map(function(x){return x.m}).filter(Boolean)[0])||"";
    var lt=f.at&&f.pt?Math.round((new Date(f.at)-new Date(f.pt))/6e4):0,mn=Math.max(0,Math.round((new Date(f.at||f.pt)-Date.now())/6e4));
    body='<div class="mtn"><span class="mtt">'+hm(f.pt)+'</span>'+(lt>0?'<s>+'+lt+'</s>':'')+'<small>'+esc(f.c||"")+(f.tr?" · "+TX("spoor ","voie ")+esc(f.tr):"")+" · "+(mn<1?TX("nu","maintenant"):TX("over "+mn+" min","dans "+mn+" min"))+'</small></div>'+
     '<div class="mtm">'+TX((f.tf?f.tf+"× overstappen · ":"direct · ")+mtrDur(f.d),(f.tf?f.tf+" corresp. · ":"direct · ")+mtrDur(f.d))+(L.length>1?" · "+TX("daarna ","ensuite ")+L.slice(1,3).map(function(x){return hm(x.pt)+(x.c?" "+esc(x.c):"")}).join(", "):"")+'</div>'+
     (msg?'<div class="mtm w">'+esc(msg)+'</div>':'')+(SET.wx&&f.ar?'<div class="mtw" data-wk="'+esc(t.a+">"+t.b)+'">'+(WXR[t.a+">"+t.b]||"")+'</div>':'')}}
  h+='<div class="mtc" role="button" tabindex="0" data-mt="'+i+'" style="--mc:'+(cl==="x"?"#ff4136":cl==="w"?"#f5941f":cl?"#1fd38a":"#5c6b8f")+'"><div class="mth"><b>'+esc(t.an)+' → '+esc(t.bn)+'</b>'+(chip?'<span class="mtch '+cl+'">'+chip+'</span>':'')+'</div>'+body+'<button type="button" class="mtx" data-mx="'+i+'" aria-label="'+esc(TX("Traject verwijderen","Supprimer le trajet"))+'">✕</button></div>'});
 if(!MTR.length&&!MTF)h+='<p class="sbm mtnone">'+TX("Zet je vaste NS-reizen hier, dan zie je meteen de eerstvolgende trein, vertraging en het weer bij aankomst.","Ajoute tes trajets NS habituels : prochain train, retard et météo à l’arrivée d’un coup d’œil.")+'</p>';
 if(MTR.length<4&&!MTF)h+='<button type="button" class="mtplus" id="mtp">＋ '+TX("Traject toevoegen","Ajouter un trajet")+'</button>';
 if(MTR.length<4&&MTF)h+='<form class="mtadd" id="mtf" autocomplete="off"><b>'+TX("＋ Traject toevoegen","＋ Ajouter un trajet")+'</b><div class="mti"><input id="mta" placeholder="'+esc(TX("Van (NS-station)","De (gare NS)"))+'"><div class="psg" id="mtas"></div></div><div class="mti"><input id="mtb" placeholder="'+esc(TX("Naar","Vers"))+'"><div class="psg" id="mtbs"></div></div><div class="mte" id="mte"></div><div class="mtb"><button class="pbt" type="submit">'+TX("Toevoegen","Ajouter")+'</button><button class="mtcn" type="button" id="mtcn">'+TX("Annuleren","Annuler")+'</button></div></form>';
 E.innerHTML=h;mtrBind();try{mtrWx()}catch(e){}}
function mtrAc(inp,box){var list=[],sel=-1;function show(){list=stFind(inp.value).slice(0,6);sel=list.length?0:-1;box.innerHTML=list.map(function(x,i){return '<div data-i="'+i+'"'+(i===sel?' class="a"':'')+'><span>'+esc(x.n)+'</span><small>'+esc(x.c)+'</small></div>'}).join("");box.classList.toggle("on",!!list.length)}
 function pick(i){var x=list[i];if(!x)return;inp.value=x.n;inp.dataset.c=x.c;box.classList.remove("on")}
 inp.addEventListener("input",function(){inp.dataset.c="";stLoad(show)});inp.addEventListener("focus",function(){stLoad(function(){})});
 inp.addEventListener("keydown",function(e){if(!box.classList.contains("on"))return;if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();sel=(sel+(e.key==="ArrowDown"?1:-1)+list.length)%list.length;[].forEach.call(box.children,function(d,i){d.className=i===sel?"a":""})}else if(e.key==="Enter"&&sel>-1){e.preventDefault();pick(sel)}else if(e.key==="Escape")box.classList.remove("on")});
 box.addEventListener("mousedown",function(e){var d=e.target.closest("[data-i]");if(d){e.preventDefault();pick(+d.dataset.i)}});inp.addEventListener("blur",function(){setTimeout(function(){box.classList.remove("on")},120)})}
function mtrBind(){var pl=$("mtp");if(pl)pl.onclick=function(){MTF=true;mtrDraw();try{$("mta").focus()}catch(e){}};var cn=$("mtcn");if(cn)cn.onclick=function(){MTF=false;mtrDraw()};var f=$("mtf");if(f){mtrAc($("mta"),$("mtas"));mtrAc($("mtb"),$("mtbs"));
  f.onsubmit=function(e){e.preventDefault();var a=$("mta"),b=$("mtb");stLoad(function(){[a,b].forEach(function(x){if(!x.dataset.c){var m=stFind(x.value)[0];if(m&&nrm(m.n)===nrm(x.value)){x.dataset.c=m.c;x.value=m.n}}});
   if(!a.dataset.c||!b.dataset.c){$("mte").textContent=TX("Kies beide stations uit de lijst.","Choisissez les deux gares dans la liste.");return}
   if(a.dataset.c===b.dataset.c){$("mte").textContent=TX("Kies twee verschillende stations.","Choisissez deux gares différentes.");return}
   MTR.push({a:a.dataset.c,an:a.value,b:b.dataset.c,bn:b.value});MTF=false;mtrSave();mtrDraw();mtrUp(true)})}}
 [].forEach.call(document.querySelectorAll("[data-mx]"),function(b){b.onclick=function(e){e.stopPropagation();MTR.splice(+b.dataset.mx,1);mtrSave();mtrDraw()}});
 [].forEach.call(document.querySelectorAll("[data-mt]"),function(c){var go2=function(){var t=MTR[+c.dataset.mt];if(!t)return;mtrPlan(t)};c.onclick=go2;c.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();go2()}}})}
/* tik op een traject: de reisplanner (echt OV) met van en naar ingevuld */
function mtrPlan(t){go("plan");try{psSet("ov");pSetM("ns")}catch(e){}var a=$("pfi"),b=$("pti");if(a&&b){a.value=t.an;a.dataset.c=t.a;b.value=t.bn;b.dataset.c=t.b;var g=$("pgo");if(g)setTimeout(function(){g.click()},50)}}
function mtrUp(force){if(!MTR.length)return;if(!force&&!(SET.tv||SET.rn)&&(document.hidden||!$("p-home").classList.contains("on")))return;
 MTR.forEach(function(t){var k=t.a+">"+t.b;fetch(TRAIN_API+"?from="+encodeURIComponent(t.a)+"&to="+encodeURIComponent(t.b)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var now=Date.now();
   var L=(j.trips||[]).map(function(x){var lg=(x.legs||[]).filter(function(l){return !l.walk}),f=lg[0]||{},o=f.o||{};var ll=lg[lg.length-1]||{},dd=ll.d||{};return{pt:o.pt,at:o.at,ar:dd.at||dd.pt||"",tr:o.atr||o.ptr||"",c:f.p?f.p.c:"",tf:x.tf||0,d:x.ad||x.pd||0,st:x.st||"NORMAL",x:lg.some(function(l){return l.x}),m:lg.map(function(l){return l.m}).filter(Boolean)[0]||""}})
    .filter(function(x){return x.pt&&new Date(x.at||x.pt).getTime()>=now-6e4});MTD[k]={trips:L.slice(0,4),t:now};mtrDraw();try{railDraw()}catch(e){}}).catch(function(){MTD[k]={err:1};mtrDraw()})})}
mtrDraw();mtrUp(true);setInterval(mtrUp,12e4);shsLoad();setInterval(function(){if(SHS===2&&!document.hidden&&$("p-home").classList.contains("on"))HS.net.loadDis().then(shsDraw).catch(function(){})},6e4);
/* ---------- Vertrek: station via GPS ---------- */
function vstSet(st){VST=st;vstMsg="";try{localStorage.setItem("hs_vst",JSON.stringify(st))}catch(e){}tdata=null;tfetched=0;trainDraw();trainUp()}
function vstStations(){return fetch(TRAIN_API+"?stations=1").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){return(j.stations||[]).filter(function(x){return x.la&&x.lo})})}
function vstGps(){if(!navigator.geolocation){vstMsg=T("GPS niet beschikbaar","GPS indisponible");trainDraw();return}
 vstMsg=T("Locatie bepalen…","Localisation…");trainDraw();
 navigator.geolocation.getCurrentPosition(function(p){var la=p.coords.latitude,lo=p.coords.longitude;
  vstStations().then(function(L){var b=null,bd=1e9;L.forEach(function(x){var r=Math.PI/180,dx=(x.lo-lo)*Math.cos(la*r),dy=x.la-la,d=Math.sqrt(dx*dx+dy*dy)*111.2;if(d<bd){bd=d;b=x}});
   if(!b)throw 0;vstSet({c:b.c,n:b.n});vstMsg=T("Dichtstbij: ","Le plus proche : ")+(bd<1?Math.round(bd*1000)+" m":bd.toFixed(1).replace(".",",")+" km");trainDraw()})
  .catch(function(){vstMsg=T("Stationslijst niet beschikbaar","Liste des gares indisponible");trainDraw()})},
 function(){vstMsg=T("Geen toestemming voor locatie","Accès à la position refusé");trainDraw()},{enableHighAccuracy:true,timeout:12000,maximumAge:60000})}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#vstaat [data-gps],#vstaat [data-asn]");if(!b)return;if(b.dataset.gps)vstGps();else vstSet({c:"ASN",n:"Assen"})});
setInterval(tick,1000);trainUp();setInterval(trainUp,6e4);bdUp();setInterval(bdUp,6e4);setInterval(function(){if(!$("p-vertrek").classList.contains("on"))trainDraw()},3e4);applyStatus();apply();stoDraw();nsAlert();stoUp(true);setInterval(function(){if(!document.hidden)stoUp(true)},12e4);weather();setInterval(weather,6e5);go(location.hash.slice(1)||"home");

/* ---------- Updatemelding: nieuwe versie van de pagina op GitHub ---------- */
(function(){if(location.protocol==="file:")return;var tag="",last=0,shown=0;
 function cur(){return fetch(location.pathname,{method:"HEAD",cache:"no-store"}).then(function(r){return r.ok?(r.headers.get("ETag")||r.headers.get("Last-Modified")||""):""}).catch(function(){return""})}
 function show(){if(shown)return;shown=1;var d=document.createElement("div");d.className="upd";d.setAttribute("role","status");
  d.innerHTML='<span>'+T("Nieuwe versie beschikbaar","Nouvelle version disponible")+'</span><button class="ur">'+T("Verversen","Actualiser")+'</button><button class="ux" aria-label="Sluiten">✕</button>';
  document.body.appendChild(d);requestAnimationFrame(function(){d.classList.add("on")});
  d.querySelector(".ur").onclick=function(){var go2=function(){location.reload()};if(navigator.serviceWorker&&navigator.serviceWorker.getRegistration)navigator.serviceWorker.getRegistration().then(function(g){return g&&g.update()}).then(go2,go2);else go2()};
  d.querySelector(".ux").onclick=function(){d.classList.remove("on")}}
 function check(){if(document.hidden||Date.now()-last<12e4)return;last=Date.now();cur().then(function(t){if(!t)return;if(!tag)tag=t;else if(t!==tag)show()})}
 check();setInterval(check,9e5);document.addEventListener("visibilitychange",check)})();
/* ---------- Pushmeldingen bij HS-storingen ---------- */
var NF={sub:null};
function nfLang(){return HS.nfLang?HS.nfLang():L.fr?"fr":"nl"}
(function(){var e=document.getElementById("nfls");if(e&&HS.nfSeg)e.appendChild(HS.nfSeg(function(){nfRelang()}))})();
function nfB64(s){s=s.replace(/-/g,"+").replace(/_/g,"/");var b=atob(s+"===".slice((s.length+3)%4)),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
function nfPost(a,o){return fetch(TRAIN_API+"?push="+a,{method:"POST",body:JSON.stringify(o)}).then(function(r){return r.json()})}
function nfMsg(h,bad){var m=$("nfm");m.style.color=bad?"#ff8a80":"";m.innerHTML=h||""}
function nfDraw(){var b=$("nfb");if(!b)return;b.hidden=false;var on=!!NF.sub;b.setAttribute("aria-pressed",on);
 b.innerHTML=on?"🔔 "+T("Meldingen aan","Notifications activées"):"🔕 "+T("Meld storingen","Alerter des perturbations")}
function nfInit(){var b=$("nfb");if(!b||!isSecureContext||!("serviceWorker"in navigator))return;
 var ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
 if(!("PushManager"in window)||!("Notification"in window)){if(ios&&!standalone){b.hidden=false;b.innerHTML="🔕 "+T("Meld storingen","Alerter des perturbations");b.onclick=function(){nfMsg(T("Op iPhone: tik op Delen › Zet op beginscherm en open de HS-app vanaf daar.","Sur iPhone : touchez Partager › Sur l’écran d’accueil, puis ouvrez l’app depuis là."))}}return}
 navigator.serviceWorker.ready.then(function(g){return g.pushManager.getSubscription()}).then(function(s){NF.sub=s;nfDraw()}).catch(function(){});
 b.onclick=function(){b.disabled=true;nfMsg("");(NF.sub?nfOff():nfOn()).then(function(){b.disabled=false;nfDraw()},function(e){b.disabled=false;nfDraw();
  nfMsg(e==="denied"?T("Meldingen zijn geblokkeerd. Sta ze toe in de instellingen van je browser.","Les notifications sont bloquées. Autorise-les dans les réglages du navigateur."):T("Aanzetten mislukt. Is de Worker bijgewerkt?","Échec de l’activation. Le Worker est-il à jour ?"),1)})}}
function nfOn(){return Notification.requestPermission().then(function(p){if(p!=="granted")throw"denied";return fetch(TRAIN_API+"?push=key").then(function(r){return r.json()})}).then(function(j){if(!j.ok)throw 0;
  return navigator.serviceWorker.ready.then(function(g){return g.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:nfB64(j.k)})})}).then(function(s){NF.sub=s;
  return nfPost("sub",{sub:s.toJSON(),lang:nfLang()})}).then(function(j){if(!j.ok)throw 0;nfMsg(T("Je krijgt nu een melding als de HS-status verandert.","Tu recevras une notification quand le statut CFH change."));nfPost("test",{endpoint:NF.sub.endpoint}).catch(function(){})})}
function nfOff(){var s=NF.sub;NF.sub=null;return nfPost("unsub",{endpoint:s.endpoint}).catch(function(){}).then(function(){return s.unsubscribe()}).then(function(){nfMsg(T("Meldingen staan uit.","Notifications désactivées."))})}
var nfLT=0;function nfRelang(){if(!NF||!NF.sub)return;clearTimeout(nfLT);nfLT=setTimeout(function(){nfPost("sub",{sub:NF.sub.toJSON(),lang:nfLang()}).catch(function(){})},1500)}
if('serviceWorker'in navigator&&isSecureContext)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
nfInit();setDraw();
