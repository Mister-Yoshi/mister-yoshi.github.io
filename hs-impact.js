/* HS / CFH – gevolgen van een storing of werkzaamheid, uit de dienstregeling van HS Net.
   Gedeeld door de Insta-generator en het informatiebord. Laden na hs.js en hs-net.js. */
(function (w) {
"use strict";
var N=w.HS.net;
var TY={werkzaamheden:{c:"#ffc917",k:"#141a2b",i:"🚧",nl:"Werkzaamheden",fr:"Travaux",de:"Bauarbeiten"},storing:{c:"#ff4136",k:"#fff",i:"⚠️",nl:"Storing",fr:"Perturbation",de:"Störung"},
 staking:{c:"#b980ff",k:"#141a2b",i:"✊",nl:"Staking",fr:"Grève",de:"Streik"},stationssluiting:{c:"#ff8a3d",k:"#1a0d00",i:"🔒",nl:"Stationssluiting",fr:"Fermeture de gare",de:"Bahnhofsschließung"},nacht:{c:"#5b7cff",k:"#fff",i:"🌙",nl:"Nachtonderbreking",fr:"Interruption de nuit",de:"Nachtunterbrechung"},informatie:{c:"#4d7cff",k:"#fff",i:"ℹ",nl:"Informatie",fr:"Information",de:"Information"},
 info:{c:"#4d7cff",k:"#fff",i:"ℹ️",nl:"Reisinformatie",fr:"Info voyageurs",de:"Reiseinformation"}};
function blank(l){LG=l;var f=l==="fr";return{chip:TY.werkzaamheden[l],title:"",sub:"",foot:TX3(f,"Planifiez votre trajet avec le planificateur CFH","Plan je reis in de HS-reisplanner"),
 r:[{on:1,i:"🚆",h:"",t:""},{on:1,i:"🚌",h:"",t:""},{on:1,i:"💡",h:"",t:""}]}}
/* Duits (Hoch-Hoggynesisch) voor borden in een Duitstalig gewest: l = "de" */
var LG="nl",DEN={"Plan je reis in de HS-reisplanner": "Planen Sie Ihre Reise im HE-Reiseplaner", " en ": " und ", "Hele HS-net": "Gesamtes HE-Netz", "Minder of geen treinen": "Weniger oder keine Züge", "Geen treinverkeer": "Kein Zugverkehr", "Vannacht rijden er geen treinen": "Heute Nacht fahren keine Züge", "Vertraging tot ": "Verspätungen bis ", "Geen treinen via dit station": "Keine Züge über diesen Bahnhof", "Treinen stoppen hier niet": "Züge halten hier nicht", "Treinen rijden om of keren eerder": "Züge werden umgeleitet oder wenden früher", "Geen treinen op dit traject": "Keine Züge auf dieser Strecke", "Aangepaste dienstregeling": "Geänderter Fahrplan", "Vertraging: ": "Verspätung: ", "Treinen keren eerder": "Züge wenden früher", "Treinen rijden niet": "Züge fahren nicht", "Treinen rijden anders": "Züge fahren anders", "Vertraging": "Verspätung", "Treinen": "Züge", "Treinen rijden volgens een aangepaste dienstregeling.": "Die Züge fahren nach einem geänderten Fahrplan.", "Vervangende bussen": "Ersatzbusse", " en meer.": " und mehr.", "Tip": "Tipp", "De HS-reisplanner rekent al met deze aanpassingen. Kijk je reis na voordat je vertrekt.": "Der HE-Reiseplaner berücksichtigt diese Änderungen bereits. Prüfen Sie Ihre Reise vor der Abfahrt.", "Geen treinen via ": "Keine Züge über ", "Treinen stoppen niet in ": "Züge halten nicht in ", "Geen treinen tussen ": "Keine Züge zwischen ", " en tussen ": " und zwischen ", "Vervangende bussen: ": "Ersatzbusse: ", "; ": "; ", " of ": " oder "};
function TX3(f,fr,nl){return f?fr:LG==="de"&&DEN[nl]!=null?DEN[nl]:nl}
/* oorzaaktekst uit HS-net (whyText, alleen NL/FR) naar het Duits */
function deWhy(t){t=String(t||"");var M={"geplande werkzaamheden":"geplanter Bauarbeiten","staking":"eines Streiks","werkzaamheden":"Bauarbeiten","nachtonderbreking":"einer Nachtunterbrechung","storing":"einer Störung"};
 t=t.replace(/^Door (geplande werkzaamheden|staking|werkzaamheden|nachtonderbreking|storing)/,function(m,a){return "Wegen "+M[a]});
 return t.replace(/ tussen /g," zwischen ").replace(/ en /g," und ").replace(/ op /g," auf ").replace(/ treinseries/g," Zugserien").replace(/Vervangende bus/g,"Ersatzbus").replace(/Rijdt niet/g,"Fährt nicht").replace(/Niet verder dan /g,"Nicht weiter als ").replace(/Ingelegde trein/g,"Zusatzzug").replace(/[Ss]topt niet in /g,"Hält nicht in ").replace(/Rijdt om/g,"Umleitung")}
var DDE=["So.","Mo.","Di.","Mi.","Do.","Fr.","Sa."],MDE=["Jan.","Feb.","März","Apr.","Mai","Juni","Juli","Aug.","Sep.","Okt.","Nov.","Dez."];
var DNL=["zo","ma","di","wo","do","vr","za"],DFR=["dim.","lun.","mar.","mer.","jeu.","ven.","sam."],MNL=["jan","feb","mrt","apr","mei","jun","jul","aug","sep","okt","nov","dec"],MFR=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
function dayTx(t,l){var d=new Date(t);if(l==="de")return DDE[d.getDay()]+" "+d.getDate()+". "+MDE[d.getMonth()];return l==="fr"?DFR[d.getDay()]+" "+d.getDate()+" "+MFR[d.getMonth()]:DNL[d.getDay()]+" "+d.getDate()+" "+MNL[d.getMonth()]}
function hmTx(t,l){var d=new Date(t),h=("0"+d.getHours()).slice(-2),m=("0"+d.getMinutes()).slice(-2);return l==="fr"?h+"h"+m:h+":"+m}
function AT(D){return N.ats?N.ats(D):(D&&D.at?[D.at]:[])}
function atList(D,f){var a=AT(D).map(function(id){return N.name(N.st(id),f)});return a.length<2?a.join(""):a.slice(0,-1).join(", ")+(TX3(f," et "," en "))+a[a.length-1]}
function where(D,l){LG=l;var f=l==="fr";if(D.at)return atList(D,f);if(D.dis&&D.dis.length)return D.dis.map(function(x){return N.name(N.st(x.a),f)+" – "+N.name(N.st(x.b),f)}).join(", ");
 if(D.hsl&&D.hsl.length)return D.hsl.map(function(n){return N.hslName(n,f)}).join(", ");
 if(D.ln&&D.ln.length)return D.ln.map(function(id){var x=N.line(id);return x?N.lab(x,f):id}).join(", ");return TX3(f,"Tout le réseau CFH","Hele HS-net")}
/* ---------- wat gebeurt er? uit de dienstregeling van het HS-net ---------- */
function analyze(it){
 var D=it.D,w0=+(D.from||D.t)||Date.now(),w1=D.until?Math.min(+D.until,w0+864e5):w0+6*36e5,
  mine=function(tr){var k=tr&&tr.dk;if(!k)return false;return it.k==="plan"?k.plan===it.p.id:!k.plan},
  LN={},BUS={},RUN={},RC={},day=function(t){var d=new Date(t);d.setHours(0,0,0,0);return d};
 var path=function(l,a,b){var k=(l?N.tyOf(l)||"":"b")+"|"+a+"|"+b;if(RC[k])return RC[k];var r=null;try{r=l?N.routeFor(l,a,b):N.route(a,b)}catch(e){}return RC[k]=(r&&r.path)||[a,b]};
 for(var d=day(w0-864e5);d.getTime()<=w1;d.setDate(d.getDate()+1)){var D0=new Date(d);
  N.lines(D0).forEach(function(l){var tt;try{tt=N.trips(l,D0)}catch(e){return}
   tt.forEach(function(tr){if(tr.bus||!tr.stops||tr.stops.length<2)return;var t0=N.ms(tr,tr.stops[0].dep),t1=N.ms(tr,tr.stops[tr.stops.length-1].arr);if(t1<w0||t0>w1)return;
    if(!tr.cx)for(var j=1;j<tr.stops.length;j++){if(N.ms(tr,tr.stops[j-1].dep)<w0+15*6e4)continue;var p=path(tr.line||l,tr.stops[j-1].s,tr.stops[j].s);for(var q=1;q<p.length;q++)RUN[N.segKey(p[q-1],p[q])]=1}
    if(!mine(tr))return;var ln=tr.line||l,e=LN[ln.id]||(LN[ln.id]={l:ln,ok:0,cx:0,turn:{},om:0,ds:{},dl:0,n:0});e.n++;
    if(tr.cx){e.cx++;return}e.ok++;
    if(tr.cut){var z=tr.stops[tr.stops.length-1].s;if(AT(D).indexOf(z)<0)e.turn[z]=1}
    if(tr.ins){var a=tr.ins.from&&tr.ins.from!==tr.stops[0].s?tr.stops[0].s:tr.stops[0].s;if(AT(D).indexOf(a)<0)e.turn[a]=1}
    if(tr.om){if(tr.om.seg||(!tr.om.ds&&tr.om.d))e.om=Math.max(e.om,tr.om.d||1);(tr.om.sk||[]).concat(tr.om.ds||!tr.om.d?[tr.om.at]:[]).forEach(function(s){if(s)e.ds[s]=1})}
    if(tr.dl&&!tr.om)e.dl=Math.max(e.dl,tr.dl)})});
  var bt=[];try{bt=N.busTrips(D0)}catch(e){}
  bt.forEach(function(b){if(!b.of||!mine(b.of)||!b.stops||b.stops.length<2)return;var t=N.ms(b,b.stops[0].dep);if(t<w0-36e5||t>w1)return;
   var ids=b.stops.map(function(x){return x.s}),k=ids.join(">"),r=ids.slice().reverse().join(">");if(!BUS[k]&&!BUS[r])BUS[k]=ids})}
 /* dicht spoor nooit als "trein rijdt" tekenen */
 var CL={};if(D.at&&D.mode==="ux"){var A0=AT(D);N.get().sp.forEach(function(g){if(A0.indexOf(g.a)>=0||A0.indexOf(g.b)>=0)CL[N.segKey(g.a,g.b)]=1})}
 (D.dis||[]).forEach(function(x){var p=path(null,x.a,x.b);for(var q=1;q<p.length;q++)CL[N.segKey(p[q-1],p[q])]=1});
 if(D.hsl&&D.hsl.length)N.hslGroups().forEach(function(g){if(D.hsl.indexOf(g.n)<0)return;g.segs.forEach(function(id){var sg=N.get().sp.filter(function(x){return x.id===id})[0];if(sg)CL[N.segKey(sg.a,sg.b)]=1})});
 Object.keys(CL).forEach(function(k){delete RUN[k]});
 /* busroutes die helemaal in een langere route vallen weglaten */
 var BR=Object.keys(BUS).map(function(k){return BUS[k]}).sort(function(a,b){return b.length-a.length}),keep=[];
 BR.forEach(function(r){var s=r.join(">"),rv=r.slice().reverse().join(">");if(!keep.some(function(K){var J=">"+K.join(">")+">";return J.indexOf(">"+s+">")>=0||J.indexOf(">"+rv+">")>=0}))keep.push(r)});
 return{D:D,LN:LN,bus:keep,run:RUN,cl:CL,path:path,w0:w0,w1:w1}}

function andJ(a,l,or){if(a.length<2)return a[0]||"";LG=l;var w=l==="fr"?(or?" ou ":" et "):l==="de"?(or?" oder ":" und "):(or?" of ":" en ");return a.slice(0,-1).join(", ")+w+a[a.length-1]}
function texts(A,l){LG=l;var f=l==="fr",D=A?A.D:{},t=D.ond?Object.assign({},TY.nacht,{i:"⛔",nl:"Treindienst onderbroken",fr:"Service interrompu",de:"Zugverkehr unterbrochen"}):TY[D.type]||TY.werkzaamheden,o=blank(l);o.chip=t[l];
 if(!A)return o;
 o.title=where(D,l);
 var mode=D.mode||"",sub;
 if(D.type==="staking")sub=TX3(f,"Trafic réduit ou interrompu","Minder of geen treinen");
 else if(D.ond)sub=TX3(f,"Aucun train","Geen treinverkeer");
 else if(D.type==="nacht")sub=TX3(f,"Pas de trains cette nuit","Vannacht rijden er geen treinen");
 else if(mode==="vt")sub=(TX3(f,"Retards jusqu’à ","Vertraging tot "))+(+D.dl||10)+" min";
 else if(D.at)sub=mode==="ux"?(TX3(f,"Aucun train par cette gare","Geen treinen via dit station")):mode==="ds"?(TX3(f,"Les trains ne s’arrêtent pas ici","Treinen stoppen hier niet")):(TX3(f,"Trains déviés ou limités","Treinen rijden om of keren eerder"));
 else if((D.dis&&D.dis.length)||(D.hsl&&D.hsl.length))sub=TX3(f,"Aucun train sur ce tronçon","Geen treinen op dit traject");
 else sub=TX3(f,"Horaires adaptés","Aangepaste dienstregeling");
 o.sub=sub;
 /* treinen */
 var nm=function(id){return N.name(N.st(id),f)},G={},X=[],OM={},DS={},DL=[];
 Object.keys(A.LN).forEach(function(k){var e=A.LN[k],lb=N.lab(e.l,l!=="nl"); /* HST heet TGV in FR en DE */if(!e.ok){X.push(lb);return}
  var tk=Object.keys(e.turn).sort().join("|");if(tk)(G[tk]=G[tk]||[]).push(lb);
  if(e.om)(OM[e.om]=OM[e.om]||[]).push(lb);var dk=Object.keys(e.ds).sort().join("|");if(dk)(DS[dk]=DS[dk]||[]).push(lb);if(e.dl)DL.push(lb+" +"+e.dl+" min")});
 var P=[];
 Object.keys(G).forEach(function(tk){var ls=G[tk],sts=tk.split("|").map(nm);P.push(f?andJ(ls,l)+(ls.length>1?" font":" fait")+" demi-tour à "+andJ(sts,l,1)+".":andJ(ls,l)+(LG==="de"?(ls.length>1?" wenden":" wendet"):(ls.length>1?" keren":" keert"))+" in "+andJ(sts,l,1)+".")});
 if(X.length)P.push(f?(X.length>1?"Les "+andJ(X,l)+" ne circulent pas.":"Le "+X[0]+" ne circule pas."):andJ(X,l)+(LG==="de"?(X.length>1?" fahren nicht.":" fährt nicht."):(X.length>1?" rijden niet.":" rijdt niet.")));
 Object.keys(OM).forEach(function(m){var ls=OM[m];P.push(f?andJ(ls,l)+(ls.length>1?" sont déviés":" est dévié")+" (+"+m+" min).":andJ(ls,l)+(LG==="de"?(ls.length>1?" werden umgeleitet":" wird umgeleitet"):(ls.length>1?" rijden om":" rijdt om"))+" (+"+m+" min).")});
 Object.keys(DS).forEach(function(dk){var ls=DS[dk],sts=dk.split("|").map(nm);P.push(f?andJ(ls,l)+(ls.length>1?" ne s’arrêtent pas à ":" ne s’arrête pas à ")+andJ(sts,l)+".":andJ(ls,l)+(LG==="de"?(ls.length>1?" halten nicht in ":" hält nicht in "):(ls.length>1?" stoppen niet in ":" stopt niet in "))+andJ(sts,l)+".")});
 if(DL.length)P.push((TX3(f,"Retards : ","Vertraging: "))+andJ(DL,l)+".");
 var h0=Object.keys(G).length?(TX3(f,"Les trains font demi-tour","Treinen keren eerder")):X.length&&!Object.keys(OM).length?(TX3(f,"Trains supprimés","Treinen rijden niet")):Object.keys(OM).length||Object.keys(DS).length?(TX3(f,"Trains déviés","Treinen rijden anders")):DL.length?(TX3(f,"Retards","Vertraging")):(TX3(f,"Trains","Treinen"));
 o.r[0]={on:P.length?1:0,i:"🚆",h:h0,t:P.join(" ")||(TX3(f,"Les trains circulent selon un horaire adapté.","Treinen rijden volgens een aangepaste dienstregeling."))};
 if(!P.length)o.r[0].on=1;
 /* bussen */
 var B=A.bus.slice(0,3).map(function(r){return r.map(nm).join(" ↔ ")});
 o.r[1]={on:B.length?1:0,i:"🚌",h:TX3(f,"Bus de remplacement","Vervangende bussen"),t:B.join("\n")+(A.bus.length>3?(TX3(f," et d’autres."," en meer.")):"")};
 /* tip: een lijn die niet getroffen is en tussen twee haltes uit het gebied rijdt */
 var foc={},ord=[];Object.keys(A.LN).forEach(function(k){Object.keys(A.LN[k].turn).forEach(function(s){foc[s]=1})});A.bus.forEach(function(r){r.forEach(function(s){foc[s]=1})});AT(D).forEach(function(id){delete foc[id]});
 var tip="";
 N.lines().some(function(l){if(A.LN[l.id]||l.bus)return false;var ids=(l.stops||[]).map(function(x){return x.s}),hit=ids.filter(function(s){return foc[s]});if(hit.length<2||AT(D).some(function(id){return ids.indexOf(id)>=0}))return false;
  var a=hit[0],b=hit[hit.length-1],i0=ids.indexOf(a),i1=ids.indexOf(b),via=ids.slice(i0+1,i1).filter(function(s){return!foc[s]}).slice(0,1).map(nm);
  tip=f?"Entre "+nm(a)+" et "+nm(b)+", le "+N.lab(l,true)+" circule normalement"+(via.length?" via "+via[0]:"")+".":LG==="de"?"Zwischen "+nm(a)+" und "+nm(b)+" fährt der "+N.lab(l,true)+" normal"+(via.length?" über "+via[0]:"")+".":"Tussen "+nm(a)+" en "+nm(b)+" rijdt de "+N.lab(l,f)+" gewoon"+(via.length?" via "+via[0]:"")+".";return true});
 o.r[2]={on:1,i:"💡",h:TX3(f,"Conseil","Tip"),t:tip||(TX3(f,"Le planificateur CFH tient déjà compte de ces changements. Vérifiez votre trajet avant de partir.","De HS-reisplanner rekent al met deze aanpassingen. Kijk je reis na voordat je vertrekt."))};
 return o}

function focus(A){var F={},D=A.D;AT(D).forEach(function(id){F[id]=1});(D.dis||[]).forEach(function(x){F[x.a]=1;F[x.b]=1});
 Object.keys(A.LN).forEach(function(k){Object.keys(A.LN[k].turn).forEach(function(s){F[s]=1});Object.keys(A.LN[k].ds).forEach(function(s){F[s]=1})});A.bus.forEach(function(r){r.forEach(function(s){F[s]=1})});
 if(D.hsl&&D.hsl.length)N.hslGroups().forEach(function(g){if(D.hsl.indexOf(g.n)<0)return;g.segs.forEach(function(id){var sg=N.get().sp.filter(function(x){return x.id===id})[0];if(sg){F[sg.a]=1;F[sg.b]=1}})});
 return Object.keys(F).filter(function(id){return N.st(id)})}
/* één alinea voor een scherm: ondertitel, treinen en bussen achter elkaar */
function para(A,l){LG=l;if(A.D.ond)return""; /* de tekst van de status zegt alles al */var f=l==="fr",o=texts(A,l),D=A.D,p=[],nm=function(id){return N.name(N.st(id),f)},sub=o.sub;
 /* op een ander station dan het getroffen station: "dit station" en "dit traject" bij naam noemen */
 if(D.at&&D.mode!=="vt"&&D.type!=="staking"&&D.type!=="nacht")sub=D.mode==="ux"?(TX3(f,"Aucun train par ","Geen treinen via "))+atList(D,f):D.type==="stationssluiting"?(TX3(f,"Gare fermée : ","Station gesloten: "))+atList(D,f):D.mode==="ds"?(TX3(f,"Les trains ne s’arrêtent pas à ","Treinen stoppen niet in "))+atList(D,f):sub;
 else if(!D.at&&D.dis&&D.dis.length&&D.mode!=="vt"&&D.type!=="staking"&&D.type!=="nacht")sub=(TX3(f,"Aucun train entre ","Geen treinen tussen "))+D.dis.map(function(x){return nm(x.a)+(TX3(f," et "," en "))+nm(x.b)}).join(TX3(f," et entre "," en tussen "));
 if(sub)p.push(sub.replace(/\.?$/,"."));
 var r0=o.r[0],r1=o.r[1];if(r0&&r0.on&&r0.t)p.push(r0.t.replace(/\.?$/,"."));
 if(r1&&r1.on&&r1.t)p.push((TX3(f,"Bus de remplacement : ","Vervangende bussen: "))+r1.t.replace(/\n/g,TX3(f," ; ","; ")).replace(/\.?$/,"."));
 return p.join(" ")}
/* alle meldingen: actuele status en geplande werkzaamheden die nog niet voorbij zijn */
function items(STAT,now){now=now||Date.now();var out=[];
 if(STAT&&STAT.type&&STAT.type!=="operationeel"&&!(STAT.until&&now>STAT.until))out.push({k:"stat",D:STAT,id:"stat"});
 N.plans().filter(function(p){return +p.until>now}).forEach(function(p){out.push({k:"plan",p:p,D:N.planStat(p),id:"p:"+p.id})});
 return out}
w.HS.impact={deWhy:deWhy,TY:TY,blank:blank,dayTx:dayTx,hmTx:hmTx,where:where,analyze:analyze,andJ:andJ,texts:texts,focus:focus,para:para,items:items};
})(window);
