/* HS Startpagina – Basis: helpers, taal, status-soorten, tegels en links, NS-vertrekbord en grensstations, tabbladen.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
var $=function(i){return document.getElementById(i)},L={nl:true,fr:false},rm=matchMedia("(prefers-reduced-motion:reduce)").matches;
function both(a,b){return L.nl&&L.fr?a+" / "+b:L.nl?a:b}
/* tekst in één taal (voor kaarten en meldingen die een gewone tekst nodig hebben, geen NL/FR-spans) */
function TX(nl,fr){return L.fr&&!L.nl?fr:nl}
var s0=ls("hsstart4");if(s0&&(s0.nl||s0.fr))L=s0;
var ST={operationeel:{c:"#1fd38a",l:"Operationeel",lf:"Opérationnel",nl:"Operationeel — geen actuele storingen op het netwerk",fr:"Opérationnel — aucune perturbation sur le réseau"},
storing:{c:"#ff4136",l:"Storing",lf:"Perturbation",nl:"Storing — vertragingen op het netwerk",fr:"Perturbation — retards sur le réseau"},
werkzaamheden:{c:"#f5941f",l:"Werkzaamheden",lf:"Travaux",nl:"Werkzaamheden — aangepaste dienstregeling",fr:"Travaux — horaires adaptés"},
staking:{c:"#b980ff",l:"Staking",lf:"Grève",nl:"Staking — minder of geen treinen",fr:"Grève — trafic réduit ou interrompu"},
informatie:{c:"#4d7cff",l:"Informatie",lf:"Information",nl:"Informatie — reisinformatie voor HS-reizigers",fr:"Information — information voyageurs CFH"},
nacht:{c:"#5b7cff",l:"Nachtonderbreking",lf:"Interruption de nuit",nl:"Nachtonderbreking — vannacht rijden er geen treinen",fr:"Interruption de nuit — pas de trains cette nuit"}};
var cfg=ls("hs_status3")||{type:"operationeel",nl:"",fr:""};if(!ST[cfg.type])cfg={type:"operationeel",nl:"",fr:""};
/* ── data ── */
var TABS=[["home","🏠","Start","Accueil"],["vertrek","🚉","Vertrek","Départs"],["storingen","⚠️","Storingen","Perturbations"],["grens","🌐","Grens","Frontière"],["plan","🧭","Reisplanner","Itinéraire"],["lijnkaart","🗺️","Lijnkaart","Carte"],["live","🚆","Live","Direct"],["materieel","🚄","Materieel","Matériel"],["kaartjes","🎫","Kaartjes","Billets"],["diensten","🧰","Diensten","Services"],["instellingen","⚙️","Instellingen","Réglages"]];
var HOME=[
{n:"Mijn HS",nf:"Mon CFH",ic:"🪪",u:"hs_abonnement.html",c:"#4d82e0",nl:"Je abonnement, kaartjes en reisinformatie van HS",fr:"Votre abonnement, vos billets et infos trafic CFH"},
{n:"Melden",nf:"Signaler",ic:"📣",u:"hs_melden.html",c:"#ff4136",nl:"Overlast of een probleem in de trein of op het station melden",fr:"Signaler une nuisance ou un problème à bord ou en gare"},
{n:"Treinposities",nf:"Position des trains",ic:"📡",u:"https://treinposities.nl",c:"#ff4136",nl:"Alle treinen live op de kaart",fr:"Tous les trains en direct sur la carte",live:1},
{n:"NS",ic:"🇳🇱",u:"https://www.ns.nl",c:"#4d7cff",nl:"Reisplanner, storingen en tickets",fr:"Itinéraires, perturbations et billets"},
{n:"NMBS",nf:"SNCB",ic:"🇧🇪",u:"https://www.belgiantrain.be/nl",c:"#a5a8ab",nl:"Treinreizen in België",fr:"Voyages en train en Belgique",k:1},
{n:"SNCF Connect",ic:"🇫🇷",u:"https://www.sncf-connect.com",c:"#ff4136",nl:"Treinen en tickets in Frankrijk",fr:"Trains et billets en France"},
{n:"DB",ic:"🇩🇪",u:"https://www.bahn.de",c:"#4d7cff",nl:"Treinreizen in Duitsland",fr:"Voyages en train en Allemagne"},
{n:"Dienstregeling",nf:"Horaires",ic:"🗓️",u:"https://www.ns.nl/reisplanner",c:"#a5a8ab",nl:"Plan je reis bij NS",fr:"Planifier un trajet sur NS.nl"}];
var KAART=[
{n:"NS",ic:"🇳🇱",u:"https://www.ns.nl/kaartjes/bestellen/kaartjes-kopen",c:"#4d7cff",nl:"Kaartjes kopen via NS.nl",fr:"Acheter des billets sur NS.nl"},
{n:"NMBS",nf:"SNCB",ic:"🇧🇪",u:"https://www.belgiantrain.be/nl/buy/tickets/search",c:"#a5a8ab",nl:"Kaartjes kopen via NMBS",fr:"Acheter des billets à la SNCB",k:1},
{n:"DB",ic:"🇩🇪",u:"https://www.bahn.de",c:"#ff4136",nl:"Kaartjes binnen Duitsland",fr:"Billets en Allemagne"},
{n:"SNCF Connect",ic:"🇫🇷",u:"https://www.sncf-connect.com",c:"#4d7cff",nl:"Kaartjes binnen Frankrijk",fr:"Billets en France"}];
var INTL=[
{n:"NMBS / B-Europe",nf:"SNCB / B-Europe",ic:"🇧🇪",tip:"nmbs",c:"#a5a8ab",nl:"België & internationale verbindingen",fr:"Belgique et liaisons internationales"},
{n:"NS International",ic:"🇳🇱",u:"https://www.nsinternational.com/nl",c:"#4d7cff",nl:"Van Nederland naar het buitenland",fr:"Des Pays-Bas vers l’étranger"},
{n:"Eurostar",ic:"🚅",tip:"eurostar",c:"#ffc917",nl:"Londen, Parijs, Brussel & meer",fr:"Londres, Paris, Bruxelles et bien plus"},
{n:"GoVolta",ic:"⚡",u:"https://govolta.nl/nl/",c:"#1fd38a",nl:"Voordelig met de trein — Amsterdam → Berlijn/Parijs",fr:"Le train à petit prix — Amsterdam → Berlin/Paris"},
{n:"Ouigo",ic:"🟢",u:"https://www.ouigo.com/",c:"#ff4136",nl:"Goedkope hogesnelheidstreinen",fr:"La grande vitesse à petits prix"},
{n:"SNCF Connect",ic:"🇫🇷",u:"https://www.sncf-connect.com/",c:"#4d7cff",nl:"Franse spoorwegen & TGV",fr:"Chemins de fer français et TGV"}];
/* de tegels van HS-Diensten staan in hs_diensten.html */
var TIPS={nmbs:{u:"https://www.b-europe.com/",ic:"🇧🇪",t:["NMBS / B-Europe — Abonnementen","SNCB / B-Europe — Abonnements"],b:["Reizigers met een geldig abonnement bij de NS of de NMBS komen in aanmerking voor gereduceerd tarief op internationale treinen van en naar België. Let op: dit voordeel is niet van toepassing op Eurocity Direct-diensten.","Les voyageurs détenteurs d'un abonnement NS ou SNCB valide bénéficient d'un tarif réduit sur les trains internationaux à destination et en provenance de la Belgique. À noter : cet avantage ne s'applique pas aux services Eurocity Direct."]},
eurostar:{u:"https://www.eurostar.com/",ic:"🚅",t:["Eurostar — Tariefadvies","Eurostar — Conseil tarifaire"],b:["Eurostar hanteert een dynamisch prijsmodel waarbij tarieven stijgen naarmate de vertrekdatum nadert. Voor de laagste prijs wordt u geadviseerd uw reis zo vroeg mogelijk te reserveren.","Eurostar applique un système de tarification dynamique : les prix augmentent à mesure que la date de départ approche. Pour obtenir le meilleur tarif, il est conseillé de réserver votre voyage le plus tôt possible."]}};
var BOARDS={
bus:{nl:"Bus",fr:"Bus",items:[{label:"Busstation Marsdijk · Assen",url:"https://drgl.nl/stop/NL:S:15002851"},{label:"Noorderstaete · Assen",url:"https://drgl.nl/stop/NL:S:15001310"}]}};
var FLAG={"🇳🇱":'<rect width="30" height="20" fill="#21468b"/><rect width="30" height="13.33" fill="#fff"/><rect width="30" height="6.67" fill="#ae1c28"/>',"🇧🇪":'<rect width="30" height="20" fill="#ef3340"/><rect width="20" height="20" fill="#fdda24"/><rect width="10" height="20" fill="#000"/>',"🇫🇷":'<rect width="30" height="20" fill="#ef4135"/><rect width="20" height="20" fill="#fff"/><rect width="10" height="20" fill="#0055a4"/>',"🇩🇪":'<rect width="30" height="20" fill="#ffce00"/><rect width="30" height="13.33" fill="#dd0000"/><rect width="30" height="6.67" fill="#000"/>'};
function icn(c){return FLAG[c]?'<svg class="flg" viewBox="0 0 30 20" aria-hidden="true">'+FLAG[c]+'</svg>':c}
function tile(x){var t=x.tip?' data-tip="'+x.tip+'"':x.act?' data-act="'+x.act+'"':'';
 return '<a class="tile" style="--c:'+x.c+'" href="'+(x.u||"#")+'"'+(x.u&&/^http/.test(x.u)?' target="_blank" rel="noopener"':'')+t+(x.k?' data-nmbs="'+(x.u.indexOf("buy")>0?"buy":"home")+'"':'')+'><span class="ic">'+icn(x.ic)+'</span><span><span class="nm">'+(x.nf?T(x.n,x.nf):x.n)+(x.live?'<i class="lv"></i>':'')+'</span><span class="ds">'+T(x.nl,x.fr)+'</span></span><span class="ar">'+(x.u&&!/^http/.test(x.u)?'›':x.u?'↗':'›')+'</span></a>'}
$("g-home").innerHTML=HOME.map(tile).join("");try{lkApply()}catch(e){}$("g-kaartjes").innerHTML=KAART.map(tile).join("");$("g-intl").innerHTML=INTL.map(tile).join("");
document.addEventListener("click",function(e){var a=e.target.closest("[data-tip],[data-act],[data-go]");if(!a)return;
 if(a.dataset.go){if(a.dataset.vt){vtCur=a.dataset.vt;try{localStorage.setItem("hs_vt",a.dataset.vt)}catch(x){}}go(a.dataset.go);if(a.dataset.vt)try{vtSet(a.dataset.vt);document.querySelectorAll("#bd .vtab button").forEach(function(b){b.click&&b.dataset.v===a.dataset.vt&&b.click()})}catch(x){}}else if(a.dataset.act){e.preventDefault();openStatus()}else{e.preventDefault();tip(a.dataset.tip)}});
/* trein: live via eigen Worker (sleutel blijft geheim) */
var TRAIN_API="https://hs-trein.mitchell-middelbosch.workers.dev/",tdata=null,tfetched=0;
var hm=function(d){d=new Date(d);return("0"+d.getHours()).slice(-2)+":"+("0"+d.getMinutes()).slice(-2)};
var VST={c:"ASN",n:"Assen"},vstMsg="";try{var _v=JSON.parse(localStorage.getItem("hs_vst")||"null");if(_v&&_v.c)VST=_v}catch(e){}
/* grensstations: internationale vertrekken (→) en aankomsten (←), via de Worker (?border) */
var bdata=null,bErr=false,CTRY={D:"DE",B:"BE",F:"FR",GB:"GB",CH:"CH",A:"AT",L:"LU"};
function bdUp(){if(!$("p-grens").classList.contains("on")&&bdata&&Date.now()-bdata.t<5*6e4)return;fetch(TRAIN_API+"?border=1").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){bdata=j;bErr=false;bdDraw()}).catch(function(){bErr=true;bdDraw()})}
var BDG=[{k:"nsi",nl:"NS International",fr:"NS International",snl:"ICE, Eurostar en EuroCity (Arnhem ook VIAS; Hengelo alle treinen over de grens: IC Berlijn, eurobahn en GoVolta)",sfr:"ICE, Eurostar et EuroCity (Arnhem aussi VIAS ; Hengelo tous les trains transfrontaliers : IC Berlin, eurobahn et GoVolta)",s:["Rotterdam Centraal","Breda","Hengelo","Arnhem Centraal"]},
 {k:"reg",nl:"Regionaal over de grens",fr:"Régional transfrontalier",snl:"Stoptreinen naar België en Duitsland",sfr:"Trains régionaux vers la Belgique et l’Allemagne",s:[]}];
var BDC={"Rotterdam Centraal":"BE FR GB","Breda":"BE","Roosendaal":"BE","Eygelshoven Markt":"DE","Eijsden":"BE","Coevorden":"DE","Bad Nieuweschans":"DE","Hengelo":"DE","Arnhem Centraal":"DE"};
var BCAT={EST:"Eurostar",ECC:"EuroCity",ECD:"EuroCity Direct",ICE:"ICE",ST:"Stoptrein",S:"Stoptrein",SPR:"Sprinter",IC:"Intercity",GV:"GoVolta"};
function bdOp(o){return /^ns\s*int/i.test(o||"")?"NS International":(o||"")}
function bdDraw(){var el=$("bdl");if(!el)return;if($("bdt"))$("bdt").innerHTML=bdata?T("Bijgewerkt "+hm(bdata.t),"Mis à jour "+hm(bdata.t)):"";if(!bdata){el.innerHTML='<p class="bdm">'+(bErr?T("Geen live data","Pas de données en direct"):T("Laden…","Chargement…"))+'</p>';return}
 var now=Date.now(),live=function(x){return new Date(x.at||x.t).getTime()>now-3e4};
 function row(x,ar,nsi){var dl=x.at?Math.max(0,Math.round((new Date(x.at)-new Date(x.t))/6e4)):0,c=CTRY[x.l]||x.l||"",nm=ar?x.from:x.to,cat=BCAT[x.cat]||x.cat||"",op=bdOp(x.op);
  var pl=x.tr?'<span class="bpl'+(x.ch?" ch":"")+'" title="'+(x.ch?(L.fr&&!L.nl?"Voie modifiée":"Gewijzigd spoor"):(L.fr&&!L.nl?"Voie":"Spoor"))+'">'+esc(x.tr)+'</span>':'<span class="bpl no">–</span>';
  return '<div class="bdi'+(ar?" ar":"")+(x.cx?" cx":"")+'"><span class="t">'+hm(x.t)+(dl&&!x.cx?'<s>+'+dl+'</s>':"")+'</span>'+
  '<span class="d"><b>'+(ar?T("uit ","de "):"")+esc(String(nm||""))+(c&&c!=="NL"?'<span class="bcc c">'+esc(c)+'</span>':"")+'</b>'+
  '<small>'+esc((cat+" "+(x.nr||"")).trim())+(op&&!/^ns$/i.test(op)&&!(nsi&&op==="NS International")?" · "+esc(op):"")+(x.cx?' · <span class="x">'+T("vervalt","supprimé")+'</span>':"")+'</small></span>'+pl+'</div>'}
 function card(s,gi){var nsi=gi==="nsi";var d=s.dep.filter(live).slice(0,3),a=s.arr.filter(live).slice(0,2),ops={};
  d.concat(a).forEach(function(x){var o=bdOp(x.op);if(o&&!/^ns$/i.test(o))ops[o]=1});
  var h='<div class="bsh"><b>'+esc(s.n)+'</b>'+(BDC[s.n]||"").split(" ").filter(Boolean).map(function(c){return '<span class="bcc">'+c+'</span>'}).join("")+Object.keys(ops).map(function(o){return '<span class="bop">'+esc(o)+'</span>'}).join("")+'</div>';
  if(!d.length&&!a.length)return '<div class="bds">'+h+'<div class="bdn"><p class="bdm">'+T("Nu geen internationale treinen","Aucun train international pour le moment")+'</p></div></div>';
  return '<div class="bds">'+h+(d.length?'<div class="bsec"><p>'+T("Vertrek","Départs")+'</p>'+d.map(function(x){return row(x,0,nsi)}).join("")+'</div>':"")+(a.length?'<div class="bsec"><p>'+T("Aankomst","Arrivées")+'</p>'+a.map(function(x){return row(x,1,nsi)}).join("")+'</div>':"")+'</div>'}
 var used={};BDG[0].s.forEach(function(n){used[n]=1});
 var groups=BDG.map(function(g){var list=bdata.stations.filter(function(s){return g.k==="nsi"?used[s.n]:!used[s.n]});
  if(g.k==="nsi")list.sort(function(a,b){return g.s.indexOf(a.n)-g.s.indexOf(b.n)});
  return list.length?'<div class="bdg '+g.k+'"><h4>'+T(g.nl,g.fr)+'<small>'+T(g.snl,g.sfr)+'</small></h4><div class="bdw">'+list.map(function(s){return card(s,g.k)}).join("")+'</div></div>':""});
 el.innerHTML=groups.join("")+'<p class="bdq">'+T("Gele spoornummers zijn gepland, witte zijn gewijzigd. Rode tijd = vertraging in minuten.","Voie en jaune : prévue ; en blanc : modifiée. Chiffre rouge = retard en minutes.")+'</p>'}
function trainUp(){fetch(TRAIN_API+(VST.c!=="ASN"?"?station="+encodeURIComponent(VST.c):"")).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){tdata=j;tfetched=Date.now()}).catch(function(){tdata=null}).then(trainDraw)}
function setH(id,html){var e=$(id);if(e&&e.dataset.h!==html){e.dataset.h=html;e.innerHTML=html}}
function info(x){var dl=Math.max(0,Math.round((new Date(x.actualDateTime)-new Date(x.plannedDateTime))/6e4)),m=Math.round((new Date(x.actualDateTime)-Date.now())/6e4),tr=x.actualTrack||x.plannedTrack||"",o={dl:dl,tr:tr,chg:!!(x.plannedTrack&&x.actualTrack&&x.plannedTrack!==x.actualTrack),m:(x.messages||[])[0],
 eta:m<=0?T("nu","maintenant"):T("over "+m+" min","dans "+m+" min"),ty:(x.product&&x.product.categoryCode)||""};
 if(x.cancelled){o.cl="st";o.sx=T("Vervalt","Supprimé")}else if(dl>0){o.cl="bad";o.sx="+"+dl+" min"}else{o.cl="ok";o.sx=T("Op tijd","À l'heure")}return o}
function stk(x){var k=x.stock;if(!k)return"";var P=k.parts||[],N=k.nrs||[];if(!P.length&&!N.length)return k.type||"";
 if(N.length===P.length)return P.map(function(t,i){return t+" "+N[i]}).join(" + ");return(P.length?P.join(" + "):k.type||"")+(N.length?" · "+N.join(" + "):"")}
function tnr(x){return x.product&&x.product.number?String(x.product.number):""}
/* lijnnummers bij NS-treinen: sinds de dienstregeling 2027 (13-12-2026) geeft NS ze zelf mee (product.lineNumber, bijv. "S61").
   Eigen invoer per treinserie (honderdtallen van het treinnummer) vult aan: voor treinen zonder NS-nummer, of om het te vervangen. */
var NSL={};try{NSL=JSON.parse(localStorage.getItem("hs_nslijn")||"{}")||{}}catch(e){}
function nsSer(x){var n=+tnr(x);return n>0?Math.floor(n/100)*100:0}
function nsLine(x){return x&&x.product&&x.product.lineNumber?String(x.product.lineNumber).slice(0,8):""}
function nsLab(x){var s=nsSer(x),own=s&&NSL[s],ns=nsLine(x),v=own||ns;return v?'<span class="lnr'+(own?" own":"")+'" title="'+(own?both("Lijnnummer (zelf ingevoerd)","Numéro de ligne (saisi par vous)"):both("Lijnnummer (NS)","Numéro de ligne (NS)"))+'">'+esc(v)+'</span>':""}
function nslOpen(){var D=(tdata&&tdata.payload&&tdata.payload.departures)||[],G={};
 D.forEach(function(x){var s=nsSer(x);if(!s)return;var g=G[s]=G[s]||{s:s,c:{},d:{},l:{}};g.c[(x.product&&x.product.categoryCode)||""]=1;if(x.direction)g.d[x.direction]=1;if(nsLine(x))g.l[nsLine(x)]=1});
 Object.keys(NSL).forEach(function(s){if(!G[s])G[s]={s:+s,c:{},d:{},l:{},weg:1}});
 var L2=Object.keys(G).map(function(k){return G[k]}).sort(function(a,b){return a.s-b.s});
 $("jdt").innerHTML=T("Lijnnummers · "+esc(VST.n),"Numéros de ligne · "+esc(VST.n));$("jds").innerHTML=T("per treinserie","par série de trains");
 $("jdb").innerHTML=(L2.length?'<div class="nsl">'+L2.map(function(g){var c=Object.keys(g.c).filter(Boolean).join("/"),d=Object.keys(g.d),nl=Object.keys(g.l);
   return '<label class="nslr"><span class="nsls mono">'+esc(c?c+" ":"")+g.s+'</span><span class="nsld">'+(nl.length?'<span class="lnr">'+esc(nl.join("/"))+'</span>':'<span class="nsl0">'+T("geen NS-nummer","pas de n° NS")+'</span> ')+(g.weg?'<i>'+T("rijdt nu niet hier","ne circule pas ici maintenant")+'</i>':esc(d.slice(0,3).join(" · ")))+'</span><input data-s="'+g.s+'" maxlength="8" value="'+esc(NSL[g.s]||"")+'" placeholder="'+(nl.length?"NS":both("bijv. 5","p. ex. 5"))+'" aria-label="'+both("Lijnnummer serie ","Numéro de ligne série ")+g.s+'"></label>'}).join("")+'</div>':'<p class="jm">'+T("Nog geen treinen geladen.","Aucun train chargé.")+'</p>')+
  '<p class="jm small">'+T("Het blauwe nummer komt van NS. Vul alleen iets in voor treinen zonder NS-nummer, of om het te vervangen (dan wordt het label paars). De treinserie is het treinnummer in honderdtallen (trein 528 → serie 500). Bewaard op dit apparaat; leeg = het NS-nummer.","Le numéro bleu vient de NS. Ne remplissez que pour les trains sans numéro NS, ou pour le remplacer (l’étiquette devient violette). La série est le numéro de train arrondi à la centaine (train 528 → série 500). Enregistré sur cet appareil ; vide = numéro NS.")+'</p>'+
  '<div class="nslb"><button type="button" class="vgb" id="nslok">'+T("Opslaan","Enregistrer")+'</button></div>';
 $("nslok").onclick=function(){$("jdb").querySelectorAll("input[data-s]").forEach(function(i){var v=i.value.trim().slice(0,8);if(v)NSL[i.dataset.s]=v;else delete NSL[i.dataset.s]});try{localStorage.setItem("hs_nslijn",JSON.stringify(NSL))}catch(e){}$("jd").close();trainDraw()};
 $("jd").showModal()}
document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("[data-nsl]"))nslOpen()});
function over(list){if(!tdata)return null;var f=list.length?list[0]:tdata.first||null;if(list.length&&new Date(f.actualDateTime)-Date.now()<3*36e5)return null;return{f:f}}
function firstTxt(f){if(!f)return T("De eerste trein is nog niet bekend.","Le premier train n'est pas encore connu.");var tr=esc(f.actualTrack||f.plannedTrack||"–"),st=stk(f);
 return T("Eerste trein: "+hm(f.plannedDateTime)+" naar "+esc(f.direction)+", spoor "+tr+".","Premier train : "+hm(f.plannedDateTime)+" vers "+esc(f.direction)+", voie "+tr+".")}
/* soort + treinnummer + materieel, bv. "IC 512 · ICNG + ICNG" */
function nxMeta(n){var c=(n.product&&n.product.categoryCode)||"",nr=tnr(n),k=n.stock,m=k?((k.parts&&k.parts.length?(k.parts.every(function(x){return x===k.parts[0]})&&k.parts.length>1?k.parts.length+"× "+k.parts[0]:k.parts.join(" + ")):k.type)||""):"";
 var op=(n.product&&n.product.operatorName)||"",len=k&&k.lengte?T(k.lengte+(k.lengte>1?" bakken":" bak"),k.lengte+(k.lengte>1?" voitures":" voiture")):"";
 var a=[/^ns\b/i.test(op)||!op?"":esc(op),esc((c+" "+nr).trim()),esc(m),len].filter(Boolean).join(" · ");return a?'<span class="nxm mono">'+a+(k&&k.ingekort?' <i>'+T("kort","court")+'</i>':'')+'</span>':""}
/* via-stations en melding van NS */
function nxVia(n){var rs=(n.routeStations||[]).map(function(r){return r.mediumName||r.name||""}).filter(Boolean).slice(0,3);
 var h=rs.length?'<span class="nxv">'+T("via ","via ")+esc(rs.join(", "))+'</span>':"",mm=(n.messages||[])[0];
 if(mm&&mm.message)h+='<span class="nxw'+(mm.style==="WARNING"?" w":"")+'">'+(mm.style==="WARNING"?"⚠ ":"ℹ ")+esc(mm.message)+'</span>';return h}
/* spoor, met wijziging duidelijk */
function nxTr(n,i,m,ex,exf){var tr=esc(i.tr||"–"),was=esc(n.plannedTrack||""),c=function(x){return i.chg?'<em class="nxc">'+x+'</em>':x};
 return T(c("Spoor "+tr+(i.chg?" (was "+was+")":""))+" · "+(m<=0?"nu":"over "+m+" min")+(ex?" · "+ex:""),c("Voie "+tr+(i.chg?" (au lieu de "+was+")":""))+" · "+(m<=0?"maintenant":"dans "+m+" min")+(exf?" · "+exf:""))}
/* twee volgende treinen naast elkaar op de startpagina */
function nx2(a,b){function it(n){var i=info(n),m=Math.round((new Date(n.actualDateTime)-Date.now())/6e4),tr=esc(i.tr||"–"),ex=n.cancelled?"vervalt":i.dl?"+"+i.dl+" min":"",exf=n.cancelled?"supprimé":i.dl?"+"+i.dl+" min":"";
  return '<span class="nxi"><b class="mono nt">'+hm(n.plannedDateTime)+'</b><strong>'+nsLab(n)+'→ '+esc(n.direction)+'</strong>'+nxMeta(n)+nxVia(n)+'<span class="nxs">'+nxTr(n,i,m,ex,exf)+'</span></span>'}
 return '<span class="nx2"><small class="nxl mono">'+T("Volgende treinen\u00a0·\u00a0"+esc(VST.n),"Prochains trains\u00a0·\u00a0"+esc(VST.n))+'</small><span class="nxg">'+it(a)+it(b)+'</span></span>'}
function trainDraw(){try{sdepDraw();railDraw()}catch(e){}var u=tdata&&tdata.payload.departures.filter(function(x){return new Date(x.actualDateTime).getTime()>Date.now()-3e4}),n=u&&u[0],ov=u&&over(u);
 var lb='<small class="nxl mono">'+T("Volgende trein\u00a0·\u00a0"+esc(VST.n),"Prochain train\u00a0·\u00a0"+esc(VST.n))+'</small>';
 setH("nx",ov?'<b class="mono nt">'+(ov.f?hm(ov.f.plannedDateTime):"--:--")+'</b><span>'+lb+'<strong>'+T("Dienst voorbij","Service terminé")+'</strong><span>'+(ov.f?T("Eerste trein → "+esc(ov.f.direction)+" · spoor "+esc(ov.f.actualTrack||ov.f.plannedTrack||"–"),"Premier train → "+esc(ov.f.direction)+" · voie "+esc(ov.f.actualTrack||ov.f.plannedTrack||"–")):T("Geen treinen meer vannacht.","Plus aucun train cette nuit."))+'</span></span>':!u?'<b class="mono nt">--:--</b><span>'+lb+'<strong>'+T("Geen live data","Pas de données en direct")+'</strong><span>'+T("De NS-gegevens konden niet worden geladen.","Impossible de charger les données NS.")+'</span></span>':!n?'<b class="mono nt">--:--</b><span>'+lb+'<strong>'+T("Geen treinen","Aucun train")+'</strong><span>'+T("Op dit moment vertrekt er niets.","Aucun départ pour le moment.")+'</span></span>':
  u[1]?nx2(u[0],u[1]):
  (function(i){var m=Math.round((new Date(n.actualDateTime)-Date.now())/6e4),tr=esc(i.tr||"–"),ex=n.cancelled?"vervalt":i.dl?"+"+i.dl+" min":"",exf=n.cancelled?"supprimé":i.dl?"+"+i.dl+" min":"";
   return '<b class="mono nt">'+hm(n.plannedDateTime)+'</b><span>'+lb+'<strong>'+nsLab(n)+'→ '+esc(n.direction)+'</strong>'+nxMeta(n)+nxVia(n)+'<span>'+nxTr(n,i,m,ex,exf)+'</span></span>'})(info(n)));
 $("nx").classList.toggle("two",!!(u&&!ov&&u[1]));
 if(!$("vstaat"))return;var ROWS=8,h="";
 var head='<table><thead><tr><th class="c1">'+T("Tijd","Heure")+'</th><th class="c2">+</th><th class="c3">'+T("Naar","Destination")+'</th><th class="c4">'+T("Spoor","Voie")+'</th><th class="c5">'+T("Soort","Type")+'</th></tr></thead><tbody>';
 if(!tdata){setH("vstaat",'<div class="vh mono"><span class="vsn">'+T("Station "+esc(VST.n),"Gare de "+esc(VST.n))+'</span><span class="vgp"><button class="vgb" data-gps="1" title="'+both("Dichtstbijzijnde station via GPS","Gare la plus proche par GPS")+'">📍 GPS</button>'+(VST.c!=="ASN"?'<button class="vgb" data-asn="1">↺ Assen</button>':'')+'<button class="vgb" data-nsl="1" title="'+both("Lijnnummers invoeren","Saisir les numéros de ligne")+'">🏷 '+T("Lijnen","Lignes")+'</button>'+(vstMsg?'<small class="vgm">'+vstMsg+'</small>':'')+'</span></div>'+head+'</tbody></table><div class="em">'+T("Geen live data","Pas de données en direct")+'</div><div class="ft mono">'+T("Controleer de Worker (CORS)","Vérifiez le Worker (CORS)")+'</div>');return}
 var d=(tdata.meta&&tdata.meta.numberOfDisruptions)||0,ft=tfetched||Date.now();
 var v=tdata.payload.departures.filter(function(x){return new Date(x.actualDateTime).getTime()>ft-3e4}).slice(0,ROWS),ov2=over(v);
 h+='<div class="vh mono"><span class="vsn">'+T("Station "+esc(VST.n),"Gare de "+esc(VST.n))+'</span><span class="vgp"><button class="vgb" data-gps="1" title="'+both("Dichtstbijzijnde station via GPS","Gare la plus proche par GPS")+'">📍 GPS</button>'+(VST.c!=="ASN"?'<button class="vgb" data-asn="1">↺ Assen</button>':'')+'<button class="vgb" data-nsl="1" title="'+both("Lijnnummers invoeren","Saisir les numéros de ligne")+'">🏷 '+T("Lijnen","Lignes")+'</button>'+(vstMsg?'<small class="vgm">'+vstMsg+'</small>':'')+'</span><a class="'+(d?"warn":"")+'" href="https://www.ns.nl/storingen" target="_blank" rel="noopener">'+(d?"⚠ "+d+" ":"✓ ")+T(d?(d>1?"verstoringen":"verstoring"):"geen verstoringen",d?(d>1?"perturbations":"perturbation"):"aucune perturbation")+'</a></div>'+head;
 if(ov2){var F=ov2.f,fs=F?stk(F):"";h=h.replace(head,"")+'<div class="dv"><div class="dvi">🌙</div><div class="dvt">'+T("Dienst voorbij","Service terminé")+'</div><p>'+T("Er rijden vannacht geen treinen meer vanaf "+esc(VST.n)+".","Plus aucun train au départ de "+esc(VST.n)+" cette nuit.")+'</p>'+(F?'<div class="dvf"><span class="t">'+hm(F.plannedDateTime)+'</span><span class="d">'+esc(F.direction)+'</span>'+((F.actualTrack||F.plannedTrack)?'<span class="sp">'+esc(F.actualTrack||F.plannedTrack)+'</span>':'')+'<span class="ty">'+esc((F.product&&F.product.categoryCode)||"")+(tnr(F)?" "+esc(tnr(F)):"")+'</span>'+(fs?'<span class="mt">'+esc(fs)+'</span>':'')+'</div><p class="dvs">'+firstTxt(F)+'</p>':'<p class="dvs">'+firstTxt(null)+'</p>')+'</div><div class="ft mono">'+T("Bijgewerkt ","Mis à jour ")+hm(ft)+' · NS · '+T("ververst elke minuut","actualisé toutes les minutes")+'</div>';setH("vstaat",h);return}
 VROWS=v;for(var k=0;k<ROWS;k++){var x=v[k];
  if(!x){h+='<tr><td class="c1"></td><td class="c2"></td><td class="c3">'+(k===0?'<span class="n">'+T("Geen vertrekkende treinen","Aucun départ")+'</span>':'')+'</td><td class="c4"></td><td class="c5"></td></tr>';continue}
  var j=info(x);
  h+='<tr class="rw'+(x.cancelled?' cx':'')+'" tabindex="0" data-k="'+k+'" title="'+both("Tik voor tussenhaltes","Touchez pour les arrêts")+'"><td class="c1"><span class="t">'+hm(x.plannedDateTime)+'</span></td><td class="c2"><span class="dl '+(x.cancelled?"x":j.dl?"":"ok")+'">'+(x.cancelled?T("vervalt","supprimé"):j.dl?"+"+j.dl:"")+'</span></td><td class="c3"><span class="d">'+nsLab(x)+esc(x.direction)+'</span><span class="n'+(j.m&&j.m.style==="WARNING"||(!j.m&&x.stock&&x.stock.ingekort)?" w":"")+'">'+(j.m?esc(j.m.message):x.stock&&x.stock.ingekort?T("Kortere trein dan normaal","Train plus court que d'habitude"):"")+'</span></td><td class="c4">'+(j.tr?'<span class="sp'+(j.chg?" ch":"")+'">'+esc(j.tr)+'</span>':'')+'</td><td class="c5"><span class="ty">'+esc(j.ty)+'</span>'+(tnr(x)?'<b class="tn" title="'+both("Treinnummer","Numéro de train")+'">'+esc(tnr(x))+'</b>':'')+'<span class="mt" title="'+esc(stk(x))+'">'+esc(stk(x))+'</span></td></tr>'}
 h+='</tbody></table><div class="ft mono">'+T("Bijgewerkt ","Mis à jour ")+hm(ft)+' · NS · '+T("ververst elke minuut","actualisé toutes les minutes")+'</div>';setH("vstaat",h)}
/* tabs */
var NVI={materieel:'<path d="M4 15c0-5 3-8 9-8h3c3 0 5 3 5 6v2H4z"/><path d="M4 15h17M9 7v8M8 19h9M10 19l-1.5 2M15 19l1.5 2"/>',storingen:'<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".7"/>',live:'<rect x="6" y="3" width="12" height="14" rx="3"/><path d="M6 11h12M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9.5" cy="14" r=".6"/><circle cx="14.5" cy="14" r=".6"/><path d="M20 5.5a6 6 0 0 1 0 5M22 3.5a9 9 0 0 1 0 9"/>',lijnkaart:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',home:'<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',vertrek:'<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M6 9h7M6 13h5M16 9h2M16 13h2M8 21h8M12 17v4"/>',grens:'<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/><path d="M3 21h6"/>',plan:'<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H15a3 3 0 010 6H9a3 3 0 000 6h6.5"/>',kaartjes:'<path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',intl:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>',diensten:'<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>'};
var NVG={vertrek:1,lijnkaart:1,kaartjes:1,diensten:1,instellingen:1};NVI.instellingen='<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>';
$("nv").innerHTML=TABS.map(function(t,i){return (NVG[t[0]]?'<i class="nvd" aria-hidden="true"></i>':'')+'<button data-t="'+t[0]+'" title="'+(i+1)+'"><b>'+(NVI[t[0]]?'<svg viewBox="0 0 24 24">'+NVI[t[0]]+'</svg>':t[1])+'</b>'+T(t[2],t[3])+'<i class="ky">'+(i+1)+'</i>'+(t[0]==="storingen"?'<i class="nvc" id="nvc"></i>':'')+'</button>'}).join("");
/* teller op de tab Storingen: NS-storingen plus HS (status of lopende werkzaamheden) */
function nvBadge(){var e=$("nvc");if(!e)return;var a=+(($("vtn")||{}).textContent||0)||0,b=+(($("hsn")||{}).textContent||0)||0;if(!b&&typeof cfg!=="undefined"&&cfg.type!=="operationeel"&&cfg.type!=="informatie")b=1;var n=a+b;e.textContent=n?(n>9?"9+":n):"";e.title=n?n+"":""}
$("nv").onclick=function(e){var b=e.target.closest("button");if(b)go(b.dataset.t)};
var booted=0;
