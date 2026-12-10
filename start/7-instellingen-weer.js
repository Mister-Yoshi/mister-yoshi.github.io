/* HS Startpagina – Instellingen en weer bij aankomst.
   Wordt geladen door index.html, in volgorde 1 t/m 9 (zie start/README.md). */
/* ---------- Instellingen (per apparaat) ---------- */
var SET={ub:0,tv:0,rn:0,wx:1,rail:1};try{var s0=JSON.parse(localStorage.getItem("hs_set")||"{}");for(var k0 in s0)if(k0 in SET)SET[k0]=s0[k0]?1:0}catch(e){}
function setSave(){try{localStorage.setItem("hs_set",JSON.stringify(SET))}catch(e){}}
function setDraw(){[].forEach.call(document.querySelectorAll("[data-set]"),function(c){c.checked=!!SET[c.dataset.set]})}
document.addEventListener("change",function(e){var c=e.target;if(!c.dataset||!c.dataset.set)return;var k=c.dataset.set,on=c.checked;
 var done=function(){SET[k]=on?1:0;setSave();setDraw();if(k==="wx"){mtrDraw();brDraw()}if(k==="rail")railDraw();if(on&&(k==="tv"||k==="rn"))mtrUp(true)};
 if(on&&(k==="ub"||k==="tv"||k==="rn")){if(!("Notification"in window)){c.checked=false;$("setn").innerHTML=TX("Deze browser kan geen meldingen tonen.","Ce navigateur ne peut pas afficher de notifications.");return}
  Notification.requestPermission().then(function(p){if(p==="granted")done();else{c.checked=false;$("setn").innerHTML=TX("Meldingen zijn geblokkeerd. Sta ze toe in de instellingen van je browser.","Les notifications sont bloquées. Autorise-les dans les réglages du navigateur.")}});return}
 done()});
var NTS={};try{NTS=JSON.parse(localStorage.getItem("hs_nts")||"{}")||{}}catch(e){}
function ntSend(key,title,body){if(NTS[key])return;NTS[key]=Date.now();var n=Date.now();for(var k in NTS)if(n-NTS[k]>2*864e5)delete NTS[k];try{localStorage.setItem("hs_nts",JSON.stringify(NTS))}catch(e){}
 if(!("Notification"in window)||Notification.permission!=="granted")return;var o={body:body,tag:key,icon:"images/icon-192.png",badge:"images/icon-192.png"};
 if(navigator.serviceWorker&&navigator.serviceWorker.ready)navigator.serviceWorker.ready.then(function(g){return g.showNotification(title,o)}).catch(function(){try{new Notification(title,o)}catch(x){}});else try{new Notification(title,o)}catch(x){}}
/* ---------- Weer bij aankomst (Open-Meteo, verwachting per uur voor die plek) ---------- */
var WXC={},WXR={};
function wxAt(la,lo,ms){var k=la.toFixed(2)+","+lo.toFixed(2),c=WXC[k];
 var get=c&&Date.now()-c.t<18e5?Promise.resolve(c.d):fetch("https://api.open-meteo.com/v1/forecast?latitude="+la.toFixed(3)+"&longitude="+lo.toFixed(3)+"&hourly=temperature_2m,apparent_temperature,precipitation,weathercode,windspeed_10m&timeformat=unixtime&forecast_days=2").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){WXC[k]={t:Date.now(),d:d};return d});
 return get.then(function(d){var h=d.hourly,T=h.time,i=-1,b=1e18;for(var j=0;j<T.length;j++){var df=Math.abs(T[j]*1e3+18e5-ms);if(df<b){b=df;i=j}}if(i<0||b>3*36e5)throw 0;
  var wet=function(j){var c2=h.weathercode[j];return h.precipitation[j]>=.2||(c2>=51&&c2<70)||(c2>=80&&c2<100)},later=-1;if(!wet(i))for(var j2=i+1;j2<=i+3&&j2<T.length;j2++)if(wet(j2)){later=T[j2]*1e3;break}
  return{t:h.temperature_2m[i],f:h.apparent_temperature[i],c:h.weathercode[i],w:h.windspeed_10m[i],wet:wet(i),later:later}})}
function wxTxt(c){return c===0?TX("helder","dégagé"):c<3?TX("licht bewolkt","peu nuageux"):c===3?TX("bewolkt","couvert"):c<50?TX("mist","brouillard"):c<60?TX("motregen","bruine"):c<70?TX("regen","pluie"):c<80?TX("sneeuw","neige"):c<83?TX("buien","averses"):c<90?TX("sneeuwbuien","averses de neige"):TX("onweer","orage")}
function bft(k){var B=[1,6,12,20,29,39,50,62,75,89,103,118],n=0;while(n<12&&k>=B[n])n++;return n}
function wxHtml(w,place,ms){var later=w.later>0&&!w.wet;return '<span class="wxi">'+(typeof wi==="function"?wi(w.c):"")+'</span><span class="wxb"><b>'+Math.round(w.t)+'°</b> '+esc(wxTxt(w.c))+' '+TX("in ","à ")+esc(place)+'<small>'+TX("bij aankomst ","à l’arrivée ")+hm(new Date(ms).toISOString())+' · '+TX("wind ","vent ")+bft(w.w)+' Bft'+(Math.round(w.f)!==Math.round(w.t)?' · '+TX("voelt als ","ressenti ")+Math.round(w.f)+'°':'')+(later?' · '+TX("regen vanaf ","pluie dès ")+hm(new Date(w.later).toISOString()):'')+'</small></span>'+(w.wet?'<span class="wxu">☂ '+TX("paraplu","parapluie")+'</span>':'')}
function stCoord(code){var x=(typeof STN!=="undefined"&&STN||[]).filter(function(s){return s.c===code})[0];return x&&x.la?x:null}
function mtrWx(){if(!SET.wx&&!SET.rn)return;MTR.forEach(function(t,i){var k=t.a+">"+t.b,d=MTD[k],f=d&&d.trips&&d.trips[0];if(!f||!f.ar)return;
 stLoad(function(){var st=stCoord(t.b);if(!st)return;var ms=new Date(f.ar).getTime();wxAt(st.la,st.lo,ms).then(function(w){var h=wxHtml(w,t.bn,ms);
  if(WXR[k]!==h){WXR[k]=h;var E=document.querySelector('.mtw[data-wk="'+k.replace(/"/g,"")+'"]');if(E)E.innerHTML=h}
  var dep=new Date(f.at||f.pt).getTime();if(i===0&&SET.rn&&w.wet&&dep-Date.now()<30*6e4&&dep>Date.now())ntSend("rn-"+k+"-"+f.pt,TX("Regen bij aankomst","Pluie à l’arrivée"),TX(Math.round(w.t)+"° en "+wxTxt(w.c)+" in "+t.bn+" rond "+hm(f.ar)+". Neem een paraplu mee.",Math.round(w.t)+"° et "+wxTxt(w.c)+" à "+t.bn+" vers "+hm(f.ar)+". Prends un parapluie."))}).catch(function(){})})})}
/* trein vertrekt bijna (eerste traject) */
setInterval(function(){if(!SET.tv)return;var t=MTR[0],d=t&&MTD[t.a+">"+t.b],f=d&&d.trips&&d.trips[0];if(!f||f.x)return;var mn=(new Date(f.at||f.pt)-Date.now())/6e4;
 if(mn<=10.5&&mn>0)ntSend("tv-"+t.a+t.b+"-"+f.pt,TX((f.c||"Trein")+" naar "+t.bn+" over "+Math.round(mn)+" min",(f.c||"Train")+" vers "+t.bn+" dans "+Math.round(mn)+" min"),TX("Vertrek "+hm(f.at||f.pt)+" uit "+t.an+(f.tr?", spoor "+f.tr:"")+".","Départ "+hm(f.at||f.pt)+" de "+t.an+(f.tr?", voie "+f.tr:"")+"."))},3e4);
