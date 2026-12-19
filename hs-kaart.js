/* HS – dienstkaart: gedeeld door HS In dienst en de deelpagina hs_dienstkaart.html.
   HSKaart.png(D, t, lang) tekent het deelplaatje; HSKaart.legs(D) geeft de treinen van een dienst. */
(function(){"use strict";
const hm=(x,lang)=>new Date(x).toLocaleTimeString(lang==="fr"?"fr-BE":"nl-NL",{hour:"2-digit",minute:"2-digit"});
const dur=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s%60).padStart(2,"0")};
function legParts(s){s=String(s||"");const k=s.indexOf("→");return k<0?{ty:s.trim(),to:""}:{ty:s.slice(0,k).trim(),to:s.slice(k+1).trim()}}
function legs(D){return (D.tr?[{t:D.t,s:D.tr,at:D.s0,off:D.troff}]:[]).concat((D.log||[]).slice().sort((a,b)=>a.t-b.t).filter(e=>!e.pz&&e.s))}
function png(D,t,lang){/* deelplaatje: de dienstkaart uit de printer (ontwerp A, 1080 × 1350). t = teksten (brand, sub, live, bye, card, fn, wt, ovs, pzt) in de gekozen taal */
 const HM=x=>hm(x,lang),DEc=!!(window.HS&&HS.isDE&&HS.isDE()&&HS.de),L=DEc?"de-DE":lang==="fr"?"fr-BE":"nl-NL",X=s=>DEc?HS.de(s):s,
  W3=(nl,fr,de)=>DEc?de:lang==="fr"?fr:nl,live=!D.end,end=D.end||Date.now(),W=1080,H=1350;
 const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
 const F=(w,z,m)=>w+" "+z+"px "+(m?"'IBM Plex Mono', ui-monospace, monospace":"Outfit, 'Helvetica Neue', Arial, sans-serif");
 const R="#e8213f",B="#4d82e0",G="#9aa2ad",NV="#0b1630";
 const fit=(s,mx)=>{s=String(s);if(g.measureText(s).width<=mx)return s;while(s.length>2&&g.measureText(s+"…").width>mx)s=s.slice(0,-1);return s+"…"};
 const logo=(x,y,z)=>[R,B,G].forEach((col,i)=>{const o=i*z*1.15;g.fillStyle=col;g.beginPath();g.moveTo(x+o+z*.42,y);g.lineTo(x+o+z*1.12,y);g.lineTo(x+o+z*.7,y+z*1.1);g.lineTo(x+o,y+z*1.1);g.fill()});
 /* achtergrond */
 let gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,"#0d1d45");gr.addColorStop(1,"#040814");g.fillStyle=gr;g.fillRect(0,0,W,H);
 gr=g.createRadialGradient(W*.9,0,0,W*.9,0,760);gr.addColorStop(0,"rgba(77,130,224,.32)");gr.addColorStop(1,"rgba(77,130,224,0)");g.fillStyle=gr;g.fillRect(0,0,W,H);
 g.save();g.globalAlpha=.18;g.translate(760,-40);g.transform(1,0,-.32,1,0,0);[R,B,G].forEach((col,i)=>{g.fillStyle=col;g.fillRect(i*80,0,62,520)});g.restore();
 logo(72,70,40);g.fillStyle="#fff";g.font=F(800,40);const BR=X(t.brand);g.fillText(BR,230,110);const bw0=g.measureText(BR).width;g.fillStyle="#a9bbe2";g.font=F(500,24);g.fillText(fit(X(t.sub),W-300-bw0-72),244+bw0,108);
 g.fillStyle="#a9bbe2";g.font=F(600,28);g.fillText(X(live?t.live:t.bye),72,200);
 /* printer met sleuf */
 g.fillStyle="#0b1530";g.beginPath();g.roundRect(48,236,W-96,H-330,36);g.fill();g.strokeStyle="#23407c";g.lineWidth=2;g.stroke();
 g.fillStyle="#02050d";g.beginPath();g.roundRect(72,262,W-144,14,7);g.fill();
 const x=96,w=W-192,y0=276,h=H-420,ix=x+44,iw=w-88;
 g.save();g.beginPath();g.rect(x,y0,w,h+20);g.clip();
 g.fillStyle="#f4f1ea";g.beginPath();g.roundRect(x,y0-30,w,h+30,[0,0,28,28]);g.fill();
 g.fillStyle="#0b1530";g.beginPath();g.arc(x,y0+330,16,0,7);g.fill();g.beginPath();g.arc(x+w,y0+330,16,0,7);g.fill();
 g.fillStyle=NV;g.beginPath();g.roundRect(ix,y0+40,120,44,10);g.fill();logo(ix+16,y0+50,22);
 g.textAlign="right";g.font=F(700,24,1);g.fillText(X(t.card).toUpperCase(),x+w-44,y0+72);g.textAlign="left";
 g.fillStyle=NV;g.font=F(900,62);g.fillText(fit(D.nm||"",iw),ix,y0+170);
 const day=new Date(D.t).toLocaleDateString(L,{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 g.fillStyle="#4b5875";g.font=F(500,28);g.fillText(fit([X(t.fn[D.fn]||""),D.nr||"",day].filter(Boolean).join(" · "),iw),ix,y0+214);
 g.setLineDash([10,9]);g.strokeStyle="#c9c3b6";g.lineWidth=3;g.beginPath();g.moveTo(ix,y0+260);g.lineTo(ix+iw,y0+260);g.moveTo(ix,y0+400);g.lineTo(ix+iw,y0+400);g.stroke();g.setLineDash([]);
 const items=(D.log||[]).slice().sort((p,q)=>p.t-q.t),work=Math.max(0,end-D.t-(D.pt||0)),nOv=items.filter(e=>!e.pz).length;
 const cw=iw/3;[[X(t.wt),dur(work).slice(0,5)],[DEc?"Umstiege":t.ovs,String(nOv)],[X(t.pzt),Math.round((D.pt||0)/60000)+"m"]].forEach((col,i)=>{const cx=ix+i*cw;g.fillStyle="#6a7690";g.font=F(600,24);g.fillText(fit(col[0],cw-12),cx,y0+306);g.fillStyle=NV;g.font=F(700,64,1);g.fillText(col[1],cx,y0+376)});
 /* je treinen */
 const LG=legs(D);
 let y=y0+460;g.fillStyle="#6a7690";g.font=F(600,24);g.fillText(W3("Je treinen","Tes trains","Deine Züge"),ix,y);y+=20;
 const max=LG.length>5?4:LG.length;
 if(!LG.length){y+=62;g.fillStyle="#2b3956";g.font=F(600,28);g.fillText(fit(D.s0+" · "+HM(D.t)+" → "+(live?"…":HM(end)),iw),ix,y)}
 LG.slice(0,max).forEach(l=>{y+=62;const pp=legParts(l.s),ty=pp.ty||l.s,hst=/^(HST|TGV)\b/.test(ty);
  g.fillStyle=NV;g.font=F(700,30,1);g.fillText(HM(l.t),ix,y);
  g.font=F(800,22);const bw=Math.min(260,g.measureText(ty).width+26);g.fillStyle=hst?"#8e1f33":NV;g.beginPath();g.roundRect(ix+116,y-30,bw,40,8);g.fill();g.fillStyle="#fff";g.fillText(fit(ty,bw-26),ix+129,y-3);
  const rt=l.at||l.off?(l.at||"…")+" → "+(l.off||pp.to||"…"):(pp.to?"→ "+pp.to:"");g.fillStyle="#2b3956";g.font=F(600,28);g.fillText(fit(rt,iw-bw-140),ix+116+bw+18,y)});
 if(LG.length>max){y+=48;g.fillStyle="#6a7690";g.font=F(500,24);g.fillText(W3("+ "+(LG.length-max)+" treinen meer","+ "+(LG.length-max)+" trains de plus","+ "+(LG.length-max)+" weitere Züge"),ix,y)}
 /* streepjescode (versiering, geen echte code) */
 const by=y0+h-110;let bx=ix,k=0;const sd=[2,1,3,1,1,2,4,1,2,1,1,3,2,2,1,1,3,1,2,4,1,1,2,1,3,2,1,1,2,3];g.fillStyle=NV;
 while(bx<ix+iw-12){const bw=sd[(k+(D.t%7))%sd.length]*3;if(k%2===0)g.fillRect(bx,by,bw,62);bx+=bw+(k%2?2:0);k++}
 g.fillStyle="#4b5875";g.font=F(600,20,1);g.fillText(HM(D.t)+" → "+(live?"…":HM(end)),ix,by+92);g.textAlign="right";g.fillText(X(t.brand)+(D.nr?" · "+D.nr:""),ix+iw,by+92);g.textAlign="left";
 g.restore();
 g.fillStyle="#6f7ea3";g.font=F(500,24);g.textAlign="center";g.fillText(X(t.sub)+" · "+new Date().toLocaleString(L,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}),W/2,H-46);g.textAlign="left";
 [R,B,G].forEach((col,i)=>{g.fillStyle=col;g.fillRect(i*W/3,H-16,W/3+1,16)});
 return new Promise(r=>c.toBlob(r,"image/png"))}

window.HSKaart={png:png,legs:legs,legParts:legParts,dur:dur};
})();
