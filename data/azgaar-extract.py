import json,sys,math,collections
d=json.load(open(sys.argv[1]))
p=d['pack'];C=p['cells'];V=p['vertices'];S=8
def P(v):x,y=V[v]['p'];return (round(x,1),round(y,1))
def loops(pred):
    E={}
    for c in C:
        if not pred(c):continue
        vs=c['v'];n=len(vs)
        for k in range(n):
            a,b=vs[k],vs[(k+1)%n]
            sa=set(V[a]['c']);sb=set(V[b]['c'])
            other=[x for x in (sa&sb) if x!=c['i']]
            o=other[0] if other else None
            if o is None or o>=len(C) or not pred(C[o]):
                E.setdefault(a,[]).append(b)
    out=[];used=set()
    for a in list(E):
        for b in E[a]:
            if (a,b) in used:continue
            loop=[a];used.add((a,b));cur=b
            while cur!=a and len(loop)<200000:
                loop.append(cur);nx=None
                for z in E.get(cur,[]):
                    if (cur,z) not in used:nx=z;break
                if nx is None:break
                used.add((cur,nx));cur=nx
            if len(loop)>3:out.append([P(v) for v in loop])
    return out
def rdp(pts,eps):
    if len(pts)<3:return pts
    a,b=pts[0],pts[-1];dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy) or 1e-9
    i,dm=0,0
    for k in range(1,len(pts)-1):
        x,y=pts[k];dd=abs(dy*x-dx*y+b[0]*a[1]-b[1]*a[0])/L if L>1e-9 else math.hypot(x-a[0],y-a[1])
        if dd>dm:i,dm=k,dd
    if dm>eps:return rdp(pts[:i+1],eps)[:-1]+rdp(pts[i:],eps)
    return [a,b]
def simp(L,eps=.7,minpts=6):
    r=[]
    for l in L:
        h=len(l)//2;s=rdp(l[:h+1],eps)[:-1]+rdp(l[h:],eps)
        if len(s)>=minpts:r.append(s)
    return r
def path(L):return " ".join("M"+" L".join("%g %g"%q for q in l)+"Z" for l in L)
sys.setrecursionlimit(100000)
land=lambda c:c.get('h',0)>=20
geo={"w":d['info']['width'],"h":d['info']['height'],"unit":d["settings"]["distanceUnit"],"scale":d['settings']['distanceScale']}
geo["land"]=path(simp(loops(land),.8))
geo["hsr"]=path(simp(loops(lambda c:c.get('state')==S and land(c)),.6))
geo["prov"]=[]
for pr in [x for x in p['provinces'] if x and isinstance(x,dict) and x.get('state')==S]:
    geo["prov"].append({"i":pr['i'],"n":pr['name'],"d":path(simp(loops(lambda c,pi=pr['i']:c.get('province')==pi and c.get('state')==S and land(c)),.6))})
geo["nb"]=[]
# buurlanden; na een hereniging (staat opgeheven of leeg) vallen ze vanzelf weg
for si in (46,47):
    s=p['states'][si]
    if not s or s.get('removed') or not any(c.get('state')==si for c in C):continue
    geo["nb"].append({"n":s['name'],"d":path(simp(loops(lambda c,si=si:c.get('state')==si and land(c)),.8))})
inS=set(c['i'] for c in C if c.get('state')==S)
rv=[]
for r in p['rivers']:
    if not r or not r.get('points') or not r.get('cells'):continue
    k=sum(1 for c in r['cells'] if c in inS)
    if k<len(r['cells'])*0.5:continue
    pts=[(round(a[0],1),round(a[1],1)) for a in r['points']]
    if len(pts)>=3:rv.append({"n":r.get('name',''),"w":round(min(3,0.6+r.get('discharge',0)/600),2),"d":"M"+" L".join("%g %g"%q for q in rdp(pts,.6))})
geo["rivers"]=rv
pn={x['i']:x.get('name','') for x in p['provinces'] if x and isinstance(x,dict) and 'i' in x}
B=[]
for b in p['burgs']:
    if not b or b.get('state')!=S or b.get('removed'):continue
    B.append({"i":b['i'],"n":b['name'].replace('\t','').strip(),"x":round(b['x'],1),"y":round(b['y'],1),"p":round(b['population'],1),"port":1 if b.get('port') else 0,"pr":pn.get(C[b['cell']].get('province'),""),"cap":1 if b.get('capital') else 0})
B.sort(key=lambda b:(-b['cap'],-b['p']))
caps=[]
for si,land in ((47,"Hoggynésie du Nord"),(46,"Hoggynésie du Sud")):
    s=p['states'][si]
    if not s or s.get('removed') or not s.get('capital'):continue
    cb=p['burgs'][s['capital']]
    if not cb or cb.get('removed') or cb.get('state')==S:continue
    caps.append({"i":cb['i'],"n":cb['name'],"x":round(cb['x'],1),"y":round(cb['y'],1),"land":land})
geo["nbcap"]=caps
geo["name"]="Hoggynesië/Hoggynésie"
geo["burgs"]=B
json.dump(geo,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)
print(len(B),'burgs',len(rv),'rivers',{k:len(v) if isinstance(v,(str,list)) else v for k,v in geo.items()})
