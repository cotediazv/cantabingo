import json,sys,numpy as np
pid=sys.argv[1]; E=json.load(open(sys.argv[2]))['esperado']; N=json.load(open('an/nuevo/%s.json'%pid)); T0=N['t0']
got=sorted([m['segundo']+T0 for m in N['marcas']]); ex=sorted([e['archivo'] for e in E])
err=[min(abs(np.array(got)-x)) for x in ex]
print('marcas esperadas',len(ex),'nuevas',len(got),'error maximo %.1f ms'%(1000*max(err)),'sobre 30 ms:',sum(e>0.03 for e in err))
C=json.load(open(sys.argv[2]))['clicks']
bad=[m for m in N['marcas'] if m.get('golpe') and abs(C[m['golpe']-1]-(m['segundo']+T0))>0.002]
t1=[m for m in N['marcas'] if m.get('golpe') and m['parte'] not in ('corte','golpe') and m['tiempo']!=1]
M0=[d for d in json.load(open('an/marcas_cote_todas.json')) if d['pista']==pid][0]['marcas']
dk={}
for a,b in zip(sorted(M0,key=lambda m:m['segundo']),N['marcas']):
    if b.get('compas') and a['parte'] not in ('corte','golpe'): dk.setdefault(a['cancion'],set()).add(b['compas']-a['compas'])
print('golpe que no coincide con el click:',len(bad),'· marcas de compas fuera del tiempo 1:',len(t1),'· corrimiento de compases por cancion:',{k:sorted(v) for k,v in dk.items()})
