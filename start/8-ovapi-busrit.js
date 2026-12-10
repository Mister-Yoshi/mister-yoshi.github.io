/* HS Startpagina – OVapi (bus/tram/metro), knop haltegegevens, Busrit.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* ---------- OVapi (hoofdbron bus/tram/metro): haltelijst uit data/ovbtm (elke nacht uit de GTFS), live tijden via de Worker (?ov=) ---------- */
var OVSH={};
function ovShard(l){var h=0;for(var i=0;i<l.length;i++)h=(h*31+l.charCodeAt(i))%65536;return("0"+(h%64).toString(16)).slice(-2)}
function ovData(l){var k=ovShard(l);if(OVSH[k])return OVSH[k];return OVSH[k]=fetch("data/ovbtm/"+k+".json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw 0;return r.json()}).catch(function(e){delete OVSH[k];throw e})}
function ovKm(a,b,c,d){var x=(d-b)*Math.cos((a+c)*Math.PI/360),y=c-a;return Math.sqrt(x*x+y*y)*111.2}
function ovNorm(t){return String(t||"").toLowerCase().replace(/[^a-z0-9à-ÿ ]/g," ").replace(/\s+/g," ").trim()}
function ovRide(x){var line=String(x.line||"").trim();if(!line||(!x.la&&!x.code))return Promise.reject(0);
 return ovData(line).then(function(D){var best=null,dn=ovNorm(x.dir),dw=dn.split(" ")[0];
  for(var k in D.routes){var R=D.routes[k];if(R.l!==line)continue;R.p.forEach(function(p){p.h.forEach(function(c,i){if(i>=p.h.length-1)return;var s=D.stops[c];if(!s)return;var km=x.code?(c===x.code?0:9):ovKm(x.la,x.lo,s[1],s[2]);if(km>.3)return;
    var bn=ovNorm(p.b),sc=km+(dn&&(bn.indexOf(dn)>-1||dn.indexOf(bn)>-1)?0:dw&&bn.indexOf(dw)>-1?.15:.6);if(!best||sc<best.sc)best={sc:sc,p:p,i:i}})})}
  if(!best)throw 0;var codes=best.p.h.slice(best.i,best.i+40);
  var stops=codes.map(function(c){var s=D.stops[c]||["?",0,0];return{n:s[0],la:s[1],lo:s[2],code:c}});
  var ov={l:line,codes:codes,v:D.v,jn:null};
  return fetch(TRAIN_API+"?ov="+codes.join(",")).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var b=(j.st||{})[codes[0]],pt=new Date(x.pt).getTime(),m=null,md=1e18;
   (b&&b.p||[]).forEach(function(q){if(q.l!==line)return;if(x.jn!=null&&q.jn==x.jn){m=q;md=0;return}var t=new Date(q.td||q.ta).getTime(),df=Math.abs(t-pt);if(df<md){md=df;m=q}});
   if(!m||md>5*6e4)throw 0; /* rit niet gevonden bij OVapi: Transitous neemt het over */
   ov.jn=m.jn;ov.lpn=m.lpn;ovApply(stops,ov,j.st);return{stops:stops,ov:ov}})})}
function ovApply(stops,ov,st){stops.forEach(function(s){var q=((st[s.code]||{}).p||[]).filter(function(p){return p.jn==ov.jn&&p.l===ov.l})[0];if(!q)return;s.pa=q.ta||q.td;s.aa=q.ea||q.ed;s.ps=q.s==="PASSED"||q.s==="ARRIVED"&&s!==stops[0]?1:0;if(q.s==="CANCELLED")s.x=1})}
function ovLive(stops,ov,from,sel){var cs=stops.slice(from,sel+1).map(function(s){return s.code});return fetch(TRAIN_API+"?ov="+cs.join(",")).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){ovApply(stops,ov,j.st||{})})}

/* OVapi-haltes zoeken (data/ovbtm/haltes.json, elke nacht uit de GTFS) en vertrekken per halte */
var OVIX=null,OVOP={QBUZZ:"Qbuzz",ARR:"Arriva",ARRIVA:"Arriva",CXX:"Connexxion",EBS:"EBS",GVB:"GVB",HTM:"HTM",RET:"RET",KEOLIS:"Keolis",SYNTUS:"Keolis",TESO:"TESO",UOV:"U-OV","U-OV":"U-OV",RRREIS:"RRReis",HERMES:"Hermes",TRANSDEV:"Transdev",BRAVO:"Bravo",DELIJN:"De Lijn",OVERAL:"Overal",WSF:"Westerschelde Ferry",DOEKSEN:"Doeksen",WPD:"Wagenborg"};
function ovOp(c){c=String(c||"").toUpperCase();return OVOP[c]||(c&&c!=="NL"?c.charAt(0)+c.slice(1).toLowerCase():"")}
function ovIdx(){if(OVIX)return OVIX;return OVIX=fetch("data/ovbtm/haltes.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){return(j.h||[]).map(function(h){return{full:h[0],nn:ovNorm(h[0]),la:h[1],lo:h[2],ov:h[3]}})}).catch(function(e){OVIX=null;throw e})}
function ovFindStops(q){var t=ovNorm(q).split(" ").filter(Boolean);if(!t.length)return Promise.resolve([]);return ovIdx().then(function(L){var R=[];
 L.forEach(function(h){if(!h.ov)return;for(var i=0;i<t.length;i++)if(h.nn.indexOf(t[i])<0)return;var sc=h.nn.length/40+(h.nn.indexOf(t[0])===0?0:1)+(h.nn.split(", ")[1]&&h.nn.split(", ")[1].indexOf(t[t.length-1])===0?-.5:0);R.push([sc,h])});
 R.sort(function(a,b){return a[0]-b[0]});return R.slice(0,8).map(function(r){var h=r[1],k=h.full.indexOf(", ");return{ov:h.ov,full:h.full,n:k>0?h.full.slice(k+2):h.full,a:k>0?h.full.slice(0,k):"",la:h.la,lo:h.lo}})})}
function ovDeps(b){return fetch(TRAIN_API+"?ov="+encodeURIComponent(b.ov)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){if(!j.ok)throw 0;var D=[],seen={};
 for(var c in j.st||{}){var S=j.st[c];(S.p||[]).forEach(function(q){if(q.s==="PASSED")return;var k=q.jn+"|"+q.l;if(seen[k])return;seen[k]=1;
  if(ovNorm(q.d)&&ovNorm(S.n).indexOf(ovNorm(q.d))===0&&!q.td)return; /* eindpunt: alleen aankomst */
  D.push({pt:q.td||q.ta,at:q.ed||q.ea,rt:q.s==="DRIVING"||q.s==="ARRIVED",line:q.l,dir:q.d,x:q.s==="CANCELLED",jn:q.jn,code:c,la:S.la||b.la,lo:S.lo||b.lo,op:ovOp(q.op)})})}
 D.sort(function(a,b){return new Date(a.pt||a.at)-new Date(b.pt||b.at)});return D.slice(0,20)})}
/* ritdetails van een OVapi-rit (Vertrek-tabblad) */
function jOpenOv(x,stopName){$("jdt").innerHTML=esc("Bus "+x.line+" → "+x.dir);$("jds").innerHTML=esc(TX("Vertrek "+stopName+" "+hm(x.pt||x.at),"Départ "+stopName+" "+hm(x.pt||x.at)));$("jdb").innerHTML='<p class="jm">'+TX("Haltes ophalen…","Chargement des arrêts…")+'</p>';$("jd").showModal();
 ovRide(x).then(function(o){var S=o.stops;$("jdb").innerHTML='<ol class="jl">'+S.map(function(s,i){var p=s.pa,a=s.aa,l=p&&a?Math.round((new Date(a)-new Date(p))/6e4):0;
   return '<li class="js'+(i===0?" here":"")+(i===S.length-1?" end":"")+(s.x?" x":"")+'"><span class="jt">'+(p?hm(p):"")+(l>0?'<s>+'+l+'</s>':'')+'</span><span class="jd"></span><span class="jn">'+esc(s.n)+'</span><span></span></li>'}).join("")+'</ol><p class="jm small">'+TX("Bron: OVapi (haltelijst van ","Source : OVapi (liste d’arrêts du ")+esc(o.ov.v||"")+TX("; tijden alleen waar OVapi ze al heeft)","; horaires seulement si OVapi les a déjà)")+'</p>'})
 .catch(function(){$("jdb").innerHTML='<p class="jm">'+TX("De haltes van deze rit zijn nu niet beschikbaar.","Les arrêts de ce trajet ne sont pas disponibles pour le moment.")+'</p>'})}
/* ---------- Diensten: haltegegevens vernieuwen (start de GitHub Action via de Worker; wachttijd en max. per dag bewaakt de Worker) ---------- */
var OVU={poll:0,t0:0};
function ovuDraw(j){var E=$("ovus");if(!E)return;var b=$("ovub"),now=Date.now(),run=j&&j.run,m=j&&j.meta,busy=run&&(run.s==="queued"||run.s==="in_progress"),h="";
 h+='<div>'+TX("Haltegegevens: ","Données des arrêts : ")+(m?'<b>'+esc(m.v)+'</b> · '+m.n+' '+TX("lijnen","lignes")+' · '+TX("gemaakt ","générées ")+new Date(m.t).toLocaleString(L.fr&&!L.nl?"fr-BE":"nl-NL",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):TX("nog niet gemaakt","pas encore générées"))+'</div>';
 if(run&&!run.err)h+='<div>'+TX("Laatste run: ","Dernière exécution : ")+(busy?'⏳ '+TX("bezig","en cours"):run.c==="success"?'✓ '+TX("gelukt","réussie"):'✕ '+esc(run.c||run.s))+' · '+new Date(run.t).toLocaleString(L.fr&&!L.nl?"fr-BE":"nl-NL",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+(run.ev==="schedule"?' ('+TX("nacht","nuit")+')':'')+'</div>';
 var why="";if(j&&!j.token)why=TX("De Worker mist nog GH_TOKEN (zie README).","Le Worker n’a pas encore de GH_TOKEN (voir README).");else if(busy)why=TX("Er loopt al een update.","Une mise à jour est déjà en cours.");else if(j&&j.next>now)why=TX("Weer mogelijk om ","De nouveau possible à ")+hm(j.next);else if(j&&j.left<=0)why=TX("Maximaal 4 keer per dag. Morgen weer.","Maximum 4 fois par jour. Demain à nouveau.");
 if(OVU.msg)h+='<div class="ovum">'+OVU.msg+'</div>';if(why)h+='<div class="ovum">'+why+'</div>';E.innerHTML=h;b.disabled=!!why;
 clearTimeout(OVU.poll);if(busy||(OVU.t0&&now-OVU.t0<9e4)){if(OVU.t0&&now-OVU.t0>25*6e4){OVU.msg=TX("Duurt te lang, probeer het later opnieuw.","Trop long, réessaie plus tard.");OVU.t0=0;return}OVU.poll=setTimeout(ovuInfo,2e4)}else if(OVU.t0){OVU.t0=0;OVU.msg=run&&run.c==="success"?TX("✓ Klaar. Nieuwe haltegegevens staan binnen een paar minuten online.","✓ Terminé. Les nouvelles données seront en ligne d’ici quelques minutes."):OVU.msg;OVSH={}}}
function ovuInfo(){fetch(TRAIN_API+"?ovupd=status").then(function(r){return r.json()}).then(ovuDraw).catch(function(){var E=$("ovus");if(E)E.innerHTML=TX("Status niet bereikbaar.","Statut indisponible.")})}
document.addEventListener("click",function(e){if(!e.target.closest||!e.target.closest("#ovub"))return;var b=$("ovub");b.disabled=true;OVU.msg=TX("Starten…","Démarrage…");
 fetch(TRAIN_API+"?ovupd=start",{method:"POST",body:JSON.stringify({token:TOK})}).then(function(r){return r.json()}).then(function(j){
  OVU.msg=j.ok?TX("Gestart om ","Démarré à ")+hm(j.started)+TX(". Dit duurt een paar minuten.",". Cela prend quelques minutes."):({wait:"",day:"",busy:"",notoken:"",token:TX("Toegang verlopen. Ontgrendel Diensten opnieuw.","Accès expiré. Déverrouille à nouveau les services."),gh:TX("GitHub weigerde de start (token of rechten?).","GitHub a refusé (jeton ou droits ?).")}[j.error]||TX("Starten mislukt.","Échec du démarrage."));
  if(j.ok)OVU.t0=Date.now();ovuDraw(j)}).catch(function(){OVU.msg=TX("Starten mislukt.","Échec du démarrage.");ovuInfo()})});
/* ---------- Busrit: halte waar je instapte, je bus, en waar je uitstapt ---------- */
var BR=null,BRS={step:0};try{BR=JSON.parse(localStorage.getItem("hs_bride")||"null")}catch(e){BR=null}
function brSave(){try{BR?localStorage.setItem("hs_bride",JSON.stringify(BR)):localStorage.removeItem("hs_bride")}catch(e){}}
function brTime(x){return x&&(x.aa||x.pa||x.at||x.pt)}
function brDraw(){var E=$("brd");if(!E)return;$("brx").hidden=!BR&&!BRS.step;
 if(BR&&BR.stops){var S=BR.stops,a=S[BR.sel];if(!a){BR=null;brSave();return brDraw()}var ms=brTime(a)?new Date(brTime(a)).getTime():0,now=Date.now(),left=S.slice(BR.from+1,BR.sel+1).filter(function(x){return !x.ps&&(!brTime(x)||new Date(brTime(x)).getTime()>now-3e4)}).length;
  var lt=a.aa&&a.pa?Math.round((new Date(a.aa)-new Date(a.pa))/6e4):0,mn=Math.max(0,Math.round((ms-now)/6e4));
  E.innerHTML='<div class="brl"><span class="brn">'+esc(BR.line||"bus")+'</span><span>'+TX("richting ","direction ")+esc(BR.dir||"")+'</span></div>'+
   '<div class="brs"><span>'+TX("Uitstappen bij","Descendre à")+' <b>'+esc(a.n)+'</b></span><button type="button" class="sbl" id="brc">'+TX("wijzig","modifier")+' ›</button></div>'+
   '<div class="mtn"><span class="mtt">'+(ms?hm(brTime(a)):"--:--")+'</span>'+(lt>0?'<s>+'+lt+'</s>':'')+'<small>'+(!ms?TX("aankomsttijd nog onbekend","heure d’arrivée encore inconnue"):(a.aa?TX("verwacht","prévu"):TX("gepland","horaire"))+' · '+(mn<1?TX("nu","maintenant"):TX("over "+mn+" min","dans "+mn+" min")))+' · '+(left===1?TX("volgende halte","prochain arrêt"):TX("nog "+left+" haltes","encore "+left+" arrêts"))+'</small></div>'+
   (SET.wx&&a.la?'<div class="mtw" id="brw">'+(BR.wx||"")+'</div>':'')+'<p class="brsrc">'+(BR.ov?TX("Live via OVapi","En direct via OVapi"):TX("Via Transitous","Via Transitous"))+'</p>';
  $("brc").onclick=function(){BRS={step:3,stops:S,from:BR.from,line:BR.line,dir:BR.dir,trip:BR.trip,ov:BR.ov};BR=null;brSave();brDraw()};return}
 if(!BRS.step){E.innerHTML='<p class="sbm">'+TX("Zit je in de bus? Kies je bus en waar je uitstapt, dan zie je hoe laat je er bent en welk weer je daar krijgt.","Tu es dans le bus ? Choisis ton bus et ton arrêt : tu verras l’heure d’arrivée et la météo sur place.")+'</p><button type="button" class="pbt brgo" id="brgo">🚌 '+TX("Ik zit in de bus","Je suis dans le bus")+'</button>';$("brgo").onclick=function(){BRS={step:1};brDraw()};return}
 if(BRS.step===1){var bl=typeof BUS!=="undefined"&&BUS.length?BUS:[];if(!bl.length)try{bl=JSON.parse(localStorage.getItem("hs_bus")||"[]")||[]}catch(e){bl=[]} /* ook als Vertrek nog niet geopend is */
  var q=bl.filter(function(b){return b&&(b.id||b.ov)});
  E.innerHTML='<p class="sbm">'+TX("Waar stapte je in?","Où es-tu monté ?")+'</p><div class="brq">'+q.map(function(b,i){return '<button type="button" class="bro" data-bq="'+i+'">'+esc(b.n)+'</button>'}).join("")+'</div><div class="mti"><input id="brh" placeholder="'+esc(TX("Andere halte zoeken","Chercher un autre arrêt"))+'" autocomplete="off"><div class="psg" id="brhs"></div></div>';
  [].forEach.call(E.querySelectorAll("[data-bq]"),function(b){b.onclick=function(){var x=q[+b.dataset.bq];brDeps(x.ov?x:x.id,x.n)}});
  var inp=$("brh"),box=$("brhs"),tm=0,res=[];inp.oninput=function(){clearTimeout(tm);var v=inp.value.trim();if(v.length<2){box.classList.remove("on");return}
   tm=setTimeout(function(){ovFindStops(v).then(function(L){if(!L.length)throw 0;return{stops:L}}).catch(function(){return fetch(TRAIN_API+"?bushalte="+encodeURIComponent(v)).then(function(r){return r.json()})}).then(function(j){res=j.stops||[];box.innerHTML=res.map(function(x,i){return '<div data-i="'+i+'"><span>'+esc(x.n)+'</span><small>'+esc(x.a||"")+'</small></div>'}).join("");box.classList.toggle("on",!!res.length)}).catch(function(){})},250)};
  inp.onblur=function(){setTimeout(function(){box.classList.remove("on")},150)};box.onmousedown=function(e){var d=e.target.closest("[data-i]");if(!d)return;e.preventDefault();var x=res[+d.dataset.i];box.classList.remove("on");brDeps(x.ov?x:x.id,x.n)};return}
 if(BRS.step===2){var D=BRS.deps;if(!D){E.innerHTML='<p class="sbm">'+TX("Bussen ophalen…","Chargement des bus…")+'</p>';return}
  E.innerHTML='<p class="sbm">'+TX("Welke bus? (vanaf ","Quel bus ? (depuis ")+esc(BRS.hn)+')</p>'+(D.length?'<div class="brq col">'+D.map(function(x,i){return '<button type="button" class="bro" data-bd="'+i+'"><span class="brn">'+esc(x.line)+'</span> '+esc(x.dir)+' <small>'+hm(x.at||x.pt)+'</small></button>'}).join("")+'</div>':'<p class="sbm">'+TX("Geen bussen rond nu gevonden.","Aucun bus trouvé autour de maintenant.")+'</p>');
  [].forEach.call(E.querySelectorAll("[data-bd]"),function(b){b.onclick=function(){var x=D[+b.dataset.bd];BRS={step:3,line:x.line,dir:x.dir,trip:x.t,hn:BRS.hn};brDraw();
   ovRide(x).then(function(o){BRS.stops=o.stops;BRS.from=0;BRS.ov=o.ov;brDraw()}).catch(function(){if(!x.t){BRS.err=1;brDraw();return}
   fetch(TRAIN_API+"?bustrip="+encodeURIComponent(x.t)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var S=j.stops||[],n=BRS.hn.toLowerCase(),f=0;S.forEach(function(s,i){if(s.n&&s.n.toLowerCase()===n)f=i});BRS.stops=S;BRS.from=f;brDraw()}).catch(function(){BRS.err=1;brDraw()})})}});return}
 if(BRS.step===3){if(BRS.err){E.innerHTML='<p class="sbm">'+TX("Haltes van deze rit niet gevonden.","Arrêts de ce trajet introuvables.")+'</p>';return}if(!BRS.stops){E.innerHTML='<p class="sbm">'+TX("Haltes ophalen…","Chargement des arrêts…")+'</p>';return}
  var S2=BRS.stops.map(function(x,i){return[x,i]}).slice(BRS.from+1);
  E.innerHTML='<p class="sbm">'+TX("Waar stap je uit?","Où descends-tu ?")+' <span class="brn">'+esc(BRS.line)+'</span></p><div class="brq col">'+S2.map(function(p){return '<button type="button" class="bro" data-bs="'+p[1]+'">'+esc(p[0].n)+' <small>'+(brTime(p[0])?hm(brTime(p[0])):"–")+'</small></button>'}).join("")+'</div>';
  [].forEach.call(E.querySelectorAll("[data-bs]"),function(b){b.onclick=function(){var sel=+b.dataset.bs,st=BRS.stops[sel],keep=BRS;
   var set=function(o){BR=o;BRS={step:0};brSave();brDraw();brWx()};
   if(!keep.ov||brTime(st)||!keep.trip)return set({trip:keep.trip,line:keep.line,dir:keep.dir,stops:keep.stops,from:keep.from,sel:sel,t:Date.now(),ov:keep.ov||null});
   /* OVapi heeft (nog) geen tijd voor deze halte: tijden van Transitous voor dezelfde rit */
   E.innerHTML='<p class="sbm">'+TX("Aankomsttijd ophalen…","Recherche de l’heure d’arrivée…")+'</p>';
   fetch(TRAIN_API+"?bustrip="+encodeURIComponent(keep.trip)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var S=j.stops||[],bi=-1,bd=.3,fi=0,fd=.3;
    S.forEach(function(x,i){if(!x.la)return;var d=ovKm(st.la,st.lo,x.la,x.lo);if(d<bd){bd=d;bi=i}var d2=ovKm(keep.stops[0].la,keep.stops[0].lo,x.la,x.lo);if(d2<fd){fd=d2;fi=i}});
    if(bi<=fi)throw 0;set({trip:keep.trip,line:keep.line,dir:keep.dir,stops:S,from:fi,sel:bi,t:Date.now(),ov:null})})
   .catch(function(){set({trip:keep.trip,line:keep.line,dir:keep.dir,stops:keep.stops,from:keep.from,sel:sel,t:Date.now(),ov:keep.ov})})}})}}
function brDeps(id,n){BRS={step:2,hn:n};brDraw();if(id&&id.ov){ovDeps(id).then(function(D){var now=Date.now();BRS.deps=D.filter(function(x){var t=new Date(x.at||x.pt).getTime();return !x.x&&t>now-30*6e4&&t<now+10*6e4});if(!BRS.deps.length&&id.id)throw 0;brDraw()}).catch(function(){if(id.id)brDeps(id.id,n);else{BRS.deps=[];brDraw()}});return}fetch(TRAIN_API+"?bus="+encodeURIComponent(id)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var now=Date.now();
 BRS.deps=(j.deps||[]).filter(function(x){var t=new Date(x.at||x.pt).getTime();return x.t&&!x.x&&t>now-30*6e4&&t<now+10*6e4});brDraw()}).catch(function(){BRS.deps=[];brDraw()})}
function brWx(){if(!BR||!BR.stops)return;var a=BR.stops[BR.sel];if(!a||!a.la||!brTime(a))return;var ms=new Date(brTime(a)).getTime();wxAt(a.la,a.lo,ms).then(function(w){BR.wx=wxHtml(w,a.n,ms);brSave();var E=$("brw");if(E)E.innerHTML=BR.wx;
  if(SET.rn&&w.wet)ntSend("rn-bus-"+BR.trip,TX("Regen bij aankomst","Pluie à l’arrivée"),TX(Math.round(w.t)+"° en "+wxTxt(w.c)+" bij "+a.n+" rond "+hm(brTime(a))+".",Math.round(w.t)+"° et "+wxTxt(w.c)+" à "+a.n+" vers "+hm(brTime(a))+"."))}).catch(function(){})}
function brUp(){if(!BR||(!BR.trip&&!BR.ov))return;var a=BR.stops[BR.sel],ms=a&&brTime(a)?new Date(brTime(a)).getTime():0;
 if(!a||(ms&&Date.now()>ms+4*6e4)||Date.now()-BR.t>4*36e5){BR=null;brSave();brDraw();return} /* aangekomen: kaart weg */
 if(SET.ub&&ms-Date.now()<=2.2*6e4&&ms>Date.now()-3e4)ntSend("ub-"+BR.trip+"-"+BR.sel,TX("Bijna uitstappen","Bientôt descendre"),TX("Volgende halte: "+a.n+" ("+hm(brTime(a))+"). Druk op de stopknop.","Prochain arrêt : "+a.n+" ("+hm(brTime(a))+"). Appuie sur le bouton d’arrêt."));
 if(BR.ov){ovLive(BR.stops,BR.ov,BR.from,BR.sel).then(function(){brSave();brDraw();brWx()}).catch(function(){});return}
 fetch(TRAIN_API+"?bustrip="+encodeURIComponent(BR.trip)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){var S=j.stops||[];if(!BR||!S.length)return;var nm=BR.stops[BR.sel].n,k=-1;S.forEach(function(s,i){if(s.n===nm&&i>BR.from)k=i});if(k<0)return;BR.stops=S;BR.sel=k;brSave();brDraw();brWx()}).catch(function(){})}
$("brx").onclick=function(){BR=null;BRS={step:0};brSave();brDraw()};
brDraw();brWx();setInterval(brUp,3e4);
