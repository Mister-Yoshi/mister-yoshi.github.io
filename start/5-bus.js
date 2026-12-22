/* HS Startpagina – Bus via Transitous, OV-reisplanner, tussenhaltes van een busrit.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* ---------- Bus: live via Transitous (open data) ---------- */
var BV=[],BUSDEF=[{q:"Busstation Marsdijk Assen",n:"Busstation Marsdijk"},{q:"Noorderstaete Assen",n:"Noorderstaete"}],BUS=[],bdata=[];
function busSave(){try{localStorage.setItem("hs_bus",JSON.stringify(BUS.map(function(b){return{id:b.id||"",ov:b.ov||"",n:b.n,a:b.a,la:b.la||0,lo:b.lo||0}})))}catch(e){}}
function busInit(){try{BUS=JSON.parse(localStorage.getItem("hs_bus")||"[]")}catch(e){BUS=[]}
 BUSDEF.forEach(function(d,i){if(!BUS[i])BUS[i]={id:"",n:d.n,a:"Assen",q:d.q}});
 $("busg").innerHTML=BUS.map(function(b,i){return '<div class="vs bvs" id="bb'+i+'"></div>'}).join("");
 BUS.forEach(function(b,i){busDraw(i);if(b.ov)busUp(i);else ovMigrate(i)});
 setInterval(function(){BUS.forEach(function(b,i){if((b.ov||b.id)&&!b.edit)busUp(i)})},6e4)}
/* bestaande haltes (Transitous) omzetten naar OVapi-codes; lukt dat niet, dan blijft Transitous */
function ovMigrate(i){var b=BUS[i],nm=b.n||b.q||"",q=(b.a&&ovNorm(nm).indexOf(ovNorm(b.a))<0?b.a+" ":"")+nm;ovFindStops(q).then(function(L){var w=ovNorm(q),n1=ovNorm(nm),a1=ovNorm(b.a||"");
  var x=L.filter(function(y){var f=ovNorm(y.full);return f===w||f===n1||(ovNorm(y.n)===n1&&(!a1||ovNorm(y.a)===a1))})[0]||(b.id?null:L[0]);
  if(!x)throw 0;BUS[i]={ov:x.ov,n:x.n,a:x.a,la:x.la,lo:x.lo,id:b.id||""};busSave();busUp(i)}).catch(function(){if(b.id)busUp(i);else busFind(i,b.q||b.n)})}
function busFind(i,q){ovFindStops(q).then(function(L){if(!L[0])throw 0;var x=L[0];BUS[i]={ov:x.ov,n:x.n,a:x.a,la:x.la,lo:x.lo};busSave();busUp(i)}).catch(function(){busFindT(i,q)})}
function busFindT(i,q){fetch(TRAIN_API+"?bushalte="+encodeURIComponent(q)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var x=(j.stops||[])[0];if(!x)throw 0;BUS[i]={id:x.id,n:x.n,a:x.a};busSave();busUp(i)}).catch(function(){bdata[i]={err:1};busDraw(i)})}
function busUp(i){var b=BUS[i];if(b.ov){ovDeps(b).then(function(D){bdata[i]={deps:D,t:Date.now(),src:"ov"};busDraw(i)}).catch(function(){if(b.id)busUpT(i);else if(!bdata[i]||!bdata[i].deps){bdata[i]={err:1};busDraw(i)}});return}busUpT(i)}
function busUpT(i){var b=BUS[i];fetch(TRAIN_API+"?bus="+encodeURIComponent(b.id)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){bdata[i]={deps:j.deps||[],t:Date.now(),src:"tr"};busDraw(i)}).catch(function(){if(!bdata[i]||!bdata[i].deps){bdata[i]={err:1};busDraw(i)}})}
function busDraw(i){var b=BUS[i],d=bdata[i]||{},R=8,el=$("bb"+i);if(!el||b.edit)return;
 var h='<div class="vh mono"><span class="bnm">'+esc(b.n)+(b.a&&b.n.indexOf(b.a)<0?' · '+esc(b.a):'')+'</span><button class="bset" data-i="'+i+'">'+T("Wijzig halte","Changer d’arrêt")+'</button></div>';
 h+='<table><thead><tr><th class="b1">'+T("Tijd","Heure")+'</th><th class="b2">+</th><th class="b3">'+T("Lijn","Ligne")+'</th><th>'+T("Richting","Direction")+'</th></tr></thead><tbody>';
 if(d.err){h+='</tbody></table><div class="em">'+T("Geen live data","Pas de données en direct")+'</div><div class="ft mono">'+T("Controleer of de Worker is bijgewerkt","Vérifiez que le Worker est à jour")+'</div>';setH("bb"+i,h);return}
 if(!d.deps){h+='</tbody></table><div class="em">'+T("Laden…","Chargement…")+'</div>';setH("bb"+i,h);return}
 var now=d.t,v=d.deps.filter(function(x){return new Date(x.at||x.pt).getTime()>now-3e4}).slice(0,R);BV[i]=v;
 for(var k=0;k<R;k++){var x=v[k];if(!x){h+='<tr><td class="b1"></td><td class="b2"></td><td class="b3"></td><td>'+(k===0?'<span class="n">'+T("Geen vertrekkende bussen","Aucun départ de bus")+'</span>':'')+'</td></tr>';continue}
  var l=x.pt&&x.at?Math.round((new Date(x.at)-new Date(x.pt))/6e4):0;
  var ck=x.t||x.jn;h+='<tr class="'+(ck?"rw":"")+(x.x?" cx":"")+'"'+(ck?' tabindex="0" data-b="'+i+'" data-k="'+k+'"':'')+'><td class="b1"><span class="t">'+hm(x.pt||x.at)+'</span></td><td class="b2"><span class="dl '+(x.x?"x":l>0?"":"ok")+'">'+(x.x?T("vervalt","supprimé"):l>0?"+"+l:(x.rt?"":"<i class=\"pl\">"+T("gepland","prévu")+"</i>"))+'</span></td><td class="b3"><span class="ln">'+esc(x.line)+'</span>'+(x.rit?'<span class="rn">'+esc(x.rit)+'</span>':'')+'</td><td><span class="d">'+esc(x.dir)+'</span>'+(x.op?'<span class="n">'+esc(x.op)+'</span>':'<span class="n"></span>')+'</td></tr>'}
 h+='</tbody></table><div class="ft mono">'+T("Bijgewerkt ","Mis à jour ")+hm(d.t)+' · '+(d.src==="ov"?'<a href="https://ovapi.nl" target="_blank" rel="noopener">OVapi</a>':'<a href="https://transitous.org/sources/" target="_blank" rel="noopener">Transitous</a>')+' · '+T("ververst elke minuut","actualisé toutes les minutes")+'</div>';setH("bb"+i,h)}
function busEdit(i){var b=BUS[i];b.edit=1;var el=$("bb"+i);el.dataset.h="";
 el.innerHTML='<div class="vh mono"><span>'+T("Kies een bushalte","Choisissez un arrêt de bus")+'</span><button class="bset" data-x="'+i+'">'+T("Annuleer","Annuler")+'</button></div><div class="bse"><input class="pin" id="bsi'+i+'" placeholder="'+both("Zoek halte, bijv. Assen Station","Chercher un arrêt, ex. Assen Station")+'" autocomplete="off" spellcheck="false"><div class="bsl" id="bsl'+i+'"></div></div>';
 var inp=$("bsi"+i),lst=$("bsl"+i),tm=0,res=[];inp.focus();
 inp.oninput=function(){clearTimeout(tm);var q=inp.value.trim();if(q.length<2){lst.innerHTML="";return}tm=setTimeout(function(){lst.innerHTML='<p class="jm">'+T("Zoeken…","Recherche…")+'</p>';
  ovFindStops(q).then(function(L){if(!L.length)throw 0;return{stops:L}}).catch(function(){return fetch(TRAIN_API+"?bushalte="+encodeURIComponent(q)).then(function(r){if(!r.ok)throw 0;return r.json()})}).then(function(j){res=j.stops||[];lst.innerHTML=res.length?res.map(function(x,k){return '<button class="bso" data-k="'+k+'"><b>'+esc(x.n)+'</b>'+(x.a?'<small>'+esc(x.a)+'</small>':'')+'</button>'}).join(""):'<p class="jm">'+T("Geen haltes gevonden.","Aucun arrêt trouvé.")+'</p>'}).catch(function(){lst.innerHTML='<p class="jm">'+T("Zoeken lukt nu niet.","La recherche ne fonctionne pas.")+'</p>'})},300)};
 lst.onclick=function(e){var o=e.target.closest(".bso");if(!o)return;var x=res[+o.dataset.k];BUS[i]=x.ov?{ov:x.ov,n:x.n,a:x.a,la:x.la,lo:x.lo}:{id:x.id,n:x.n,a:x.a};bdata[i]=null;busSave();$("bb"+i).dataset.h="";busDraw(i);busUp(i)}}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".bset");if(!b)return;if(b.dataset.x!=null){var i=+b.dataset.x;delete BUS[i].edit;$("bb"+i).dataset.h="";busDraw(i)}else busEdit(+b.dataset.i)});
/* ---------- OV-reisplanner (Transitous) ---------- */
function mLbl(m){var M={BUS:["Bus","Bus"],COACH:["Bus","Car"],TRAM:["Tram","Tram"],SUBWAY:["Metro","Métro"],METRO:["Metro","Métro"],FERRY:["Veer","Ferry"],AIRPLANE:["Vlucht","Vol"]},v=M[m]||(/RAIL|SUBURBAN/.test(m)?["Trein","Train"]:[m,m]);return L.nl?v[0]:v[1]}
function ovRes(inp){if(inp.dataset.c)return Promise.resolve(inp.dataset.c);var q=inp.value.trim();if(!q)return Promise.reject(1);
 return fetch(TRAIN_API+"?bushalte="+encodeURIComponent(q)).then(function(r){return r.json()}).then(function(j){var x=(j.stops||[])[0];if(!x)throw 2;inp.value=x.n;inp.dataset.c=x.id;pSave();return x.id})}
function ovPlan(d,arr){if(!$("pfi").value.trim()||!$("pti").value.trim()){$("pr").innerHTML='<div class="card pms">'+T("Vul zowel Van als Naar in.","Indiquez un départ et une arrivée.")+'</div>';return}
 $("pr").innerHTML='<div class="card pms">'+T("Reisadvies ophalen…","Recherche de l'itinéraire…")+'</div>';
 Promise.all([ovRes($("pfi")),ovRes($("pti"))]).then(function(ids){return fetch(TRAIN_API+"?ovplan=1&from="+encodeURIComponent(ids[0])+"&to="+encodeURIComponent(ids[1])+"&time="+encodeURIComponent(d.toISOString())+(arr?"&arr=1":""))})
 .then(function(r){return r.json().then(function(j){if(!r.ok)throw j;return j})}).then(function(j){
  var trips=(j.its||[]).map(function(it){var legs=it.legs.map(function(l){var wk=l.m==="WALK";return{o:{n:l.o.n,pt:l.o.pt,at:l.o.at,ptr:l.o.ptr,atr:l.o.tr},d:{n:l.d.n,pt:l.d.pa||l.d.pt,at:l.d.aa||l.d.at,ptr:l.d.ptr,atr:l.d.tr},dir:l.dir,x:l.x,walk:wk,p:wk?null:{c:mLbl(l.m)+(l.line?" "+l.line:""),n:l.op?" "+l.op:"",nr:l.rit},m:"",trip:wk?"":l.trip,ns:l.ns}});
   return{pd:Math.round((it.dur||0)/60),ad:null,tf:it.tf||0,st:"NORMAL",cr:null,legs:legs}}).filter(function(t){return t.legs.length});
  pDraw(trips)}).catch(function(e){var fc=e&&(e.st||(typeof e.error=="number"?e.error:0));$("pr").innerHTML='<div class="card pms">'+(e===2?T("Halte niet gevonden. Kies er een uit de lijst.","Arrêt introuvable. Choisissez-en un dans la liste."):fc?T("Er kon geen reis worden gevonden (fout "+fc+").","Aucun trajet trouvé (erreur "+fc+")."):T("Geen live data. Is de Worker bijgewerkt?","Pas de données. Le Worker est-il à jour ?"))+'</div>'})}
/* ---------- tussenhaltes van een busrit / OV-rit ---------- */
function jOpenTrip(trip,title,sub,pt){$("jdt").innerHTML=esc(title);$("jds").innerHTML=sub||"";$("jdb").innerHTML='<p class="jm">'+T("Tussenhaltes ophalen…","Chargement des arrêts…")+'</p>';$("jd").showModal();
 fetch(TRAIN_API+"?bustrip="+encodeURIComponent(trip)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var S=j.stops||[];if(!S.length)throw 0;
  if(j.rit&&sub.indexOf(j.rit)<0)$("jds").innerHTML=(sub?sub+" · ":"")+T("Rit "+esc(j.rit),"Course "+esc(j.rit));
  var hi=-1;if(pt){var tp=new Date(pt).getTime();S.forEach(function(s,i){if(hi<0&&s.pd&&Math.abs(new Date(s.pd).getTime()-tp)<6e4)hi=i})}
  $("jdb").innerHTML='<ol class="jl">'+S.map(function(s,i){var p=s.pd||s.pa,a=s.ad||s.aa,l=p&&a?Math.round((new Date(a)-new Date(p))/6e4):0;
   return '<li class="js'+(hi>-1&&i<hi?" past":"")+(i===hi?" here":"")+(i===S.length-1?" end":"")+(s.x?" x":"")+'"><span class="jt">'+(p?hm(p):"")+(l>0?'<s>+'+l+'</s>':'')+'</span><span class="jd"></span><span class="jn">'+esc(s.n)+(s.x?' <em>'+T("vervalt","supprimé")+'</em>':'')+'</span>'+(s.tr?'<span class="jk">'+esc(s.tr)+'</span>':'<span></span>')+'</li>'}).join("")+'</ol><p class="jm small">'+T("Bron: Transitous (open data)","Source : Transitous (open data)")+(hi>-1?T(" · grijze haltes liggen vóór jouw halte"," · les arrêts en gris sont avant votre arrêt"):"")+'</p>'})
 .catch(function(){$("jdb").innerHTML='<p class="jm">'+T("De tussenhaltes zijn nu niet beschikbaar.","Les arrêts ne sont pas disponibles pour le moment.")+'</p>'})}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".jbt");if(b){e.preventDefault();e.stopPropagation();jOpenTrip(b.dataset.trip,b.dataset.tt,"",b.dataset.pt);return}
 var r=e.target.closest&&e.target.closest(".bvs tr.rw");if(r){var i=+r.dataset.b,x=(BV[i]||[])[+r.dataset.k];if(x&&!x.t&&x.jn){jOpenOv(x,BUS[i].n);return}if(x&&x.t)jOpenTrip(x.t,"Bus "+x.line+" → "+x.dir,T("Vertrek "+esc(BUS[i].n)+" "+hm(x.pt||x.at)+(x.rit?" · rit "+esc(x.rit):""),"Départ "+esc(BUS[i].n)+" "+hm(x.pt||x.at)+(x.rit?" · course "+esc(x.rit):"")),x.pt)}},true);
document.addEventListener("keydown",function(e){if(e.key!=="Enter")return;var r=e.target.closest&&e.target.closest(".bvs tr.rw");if(r)r.click()});
