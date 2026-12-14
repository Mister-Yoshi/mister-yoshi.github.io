/* Aztec-codegenerator (ISO/IEC 24778), zonder externe bibliotheek. Kopie uit HS Ticketing, voor de abonnementspagina. HSAztec.encode(bytes) -> {size, get(x,y)} */
var HSAztec=(function(){
 var WS=[4,6,6,8,8,8,8,8,8,10,10,10,10,10,10,10,10,10,10,10,10,10,10,12,12,12,12,12,12,12,12,12,12];
 var GFP={4:0x13,6:0x43,8:0x12D,10:0x409,12:0x1069};
 function Bits(){this.b=[]}
 Bits.prototype.add=function(v,n){for(var i=n-1;i>=0;i--)this.b.push((v>>>i)&1)};
 // Reed-Solomon over GF(2^m), generatorbasis 1
 function rs(words,ecCount,m){var size=1<<m,poly=GFP[m],exp=new Array(size*2),log=new Array(size),x=1;
  for(var i=0;i<size;i++){exp[i]=x;log[x]=i;x<<=1;if(x>=size)x^=poly}for(i=size;i<size*2;i++)exp[i]=exp[i-(size-1)];
  function mul(a,b){return a&&b?exp[log[a]+log[b]]:0}
  var gen=[1];for(i=1;i<=ecCount;i++){var ng=new Array(gen.length+1).fill(0),r=exp[i];for(var j=0;j<gen.length;j++){ng[j]^=gen[j];ng[j+1]^=mul(gen[j],r)}gen=ng}
  var rem=new Array(ecCount).fill(0);
  for(i=0;i<words.length;i++){var f=words[i]^rem[0];rem.shift();rem.push(0);if(f)for(j=0;j<ecCount;j++)rem[j]^=mul(gen[j+1],f)}
  return rem}
 function checkWords(bits,totalBits,ws){var n=bits.length/ws,total=Math.floor(totalBits/ws),w=[];
  for(var i=0;i<n;i++){var v=0;for(var j=0;j<ws;j++)v=(v<<1)|bits[i*ws+j];w.push(v)}
  var ec=rs(w,total-n,ws),out=new Bits();out.add(0,totalBits%ws);w.concat(ec).forEach(function(v){out.add(v,ws)});return out.b}
 function stuff(bits,ws){var out=new Bits(),n=bits.length,mask=(1<<ws)-2;
  for(var i=0;i<n;i+=ws){var word=0;for(var j=0;j<ws;j++)if(i+j>=n||bits[i+j])word|=1<<(ws-1-j);
   if((word&mask)===mask){out.add(word&mask,ws);i--}else if((word&mask)===0){out.add(word|1,ws);i--}else out.add(word,ws)}
  return out.b}
 function totalBitsInLayer(l,c){return((c?88:112)+16*l)*l}
 function encode(data){
  // tekst: UPPER-modus, B/S (31), lengte, daarna de bytes
  var b=new Bits(),n=data.length;if(n>2078)throw new Error("Aztec: te veel gegevens");
  if(n<=31){b.add(31,5);b.add(n,5);for(var i=0;i<n;i++)b.add(data[i],8)}
  else if(n<=62){b.add(31,5);b.add(31,5);for(i=0;i<31;i++)b.add(data[i],8);b.add(31,5);b.add(n-31,5);for(;i<n;i++)b.add(data[i],8)}
  else{b.add(31,5);b.add(0,5);b.add(n-31,11);for(i=0;i<n;i++)b.add(data[i],8)}
  var bits=b.b,ecc=Math.floor(bits.length*33/100)+11,need=bits.length+ecc,compact,layers,ws=0,st=null,tbl;
  for(i=0;;i++){if(i>32)throw new Error("Aztec: te veel gegevens");compact=i<=3;layers=compact?i+1:i;tbl=totalBitsInLayer(layers,compact);if(need>tbl)continue;
   if(!st||ws!==WS[layers]){ws=WS[layers];st=stuff(bits,ws)}
   var usable=tbl-tbl%ws;if(compact&&st.length>ws*64)continue;if(st.length+ecc<=usable)break}
  var msg=checkWords(st,tbl,ws),words=st.length/ws,mb=new Bits();
  if(compact){mb.add(layers-1,2);mb.add(words-1,6);mb=checkWords(mb.b,28,4)}else{mb.add(layers-1,5);mb.add(words-1,11);mb=checkWords(mb.b,40,4)}
  var base=(compact?11:14)+layers*4,map=new Array(base),size;
  if(compact){size=base;for(i=0;i<base;i++)map[i]=i}
  else{size=base+1+2*Math.floor((Math.floor(base/2)-1)/15);var oc=Math.floor(base/2),ce=Math.floor(size/2);
   for(i=0;i<oc;i++){var off=i+Math.floor(i/15);map[oc-i-1]=ce-off-1;map[oc+i]=ce+off+1}}
  var M=new Uint8Array(size*size);function set(x,y){M[y*size+x]=1}
  for(var L=0,ro=0;L<layers;L++){var rs_=(layers-L)*4+(compact?9:12);
   for(var j=0;j<rs_;j++){var co=j*2;for(var k=0;k<2;k++){
    if(msg[ro+co+k])set(map[L*2+k],map[L*2+j]);
    if(msg[ro+rs_*2+co+k])set(map[L*2+j],map[base-1-L*2-k]);
    if(msg[ro+rs_*4+co+k])set(map[base-1-L*2-k],map[base-1-L*2-j]);
    if(msg[ro+rs_*6+co+k])set(map[base-1-L*2-j],map[L*2+k])}}
   ro+=rs_*8}
  var c=Math.floor(size/2);
  if(compact){for(i=0;i<7;i++){var o=c-3+i;if(mb[i])set(o,c-5);if(mb[i+7])set(c+5,o);if(mb[20-i])set(o,c+5);if(mb[27-i])set(c-5,o)}}
  else{for(i=0;i<10;i++){o=c-5+i+Math.floor(i/5);if(mb[i])set(o,c-7);if(mb[i+10])set(c+7,o);if(mb[29-i])set(o,c+7);if(mb[39-i])set(c-7,o)}}
  var be=compact?5:7;
  for(i=0;i<be;i+=2)for(j=c-i;j<=c+i;j++){set(j,c-i);set(j,c+i);set(c-i,j);set(c+i,j)}
  set(c-be,c-be);set(c-be+1,c-be);set(c-be,c-be+1);set(c+be,c-be);set(c+be,c-be+1);set(c+be,c+be-1);
  if(!compact)for(i=0,j=0;i<Math.floor(base/2)-1;i+=15,j+=16)for(k=c&1;k<size;k+=2){set(c-j,k);set(c+j,k);set(k,c-j);set(k,c+j)}
  return{size:size,compact:compact,layers:layers,get:function(x,y){return M[y*size+x]===1}}}
 return{encode:encode}})();
window.HSAztec=HSAztec;
