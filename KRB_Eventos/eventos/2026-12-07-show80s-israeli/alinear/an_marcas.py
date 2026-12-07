# Carga las marcas de Cote (coleccion "marcas" del simulador) al programa. Uso: python3 an_marcas.py marcas.json
# marcas.json: lista de documentos {pista, marcas:[{cancion, compas, tiempo, segundo, parte}]}. Las marcas mandan:
# en cada cancion con marcas, sus cambios se reemplazan por las marcas (se conserva el comienzo de la cancion y los cortes medidos).
import json, sys, os, numpy as np
raw=open(sys.argv[1]).read()
try:
    D=json.loads(raw); D=D if isinstance(D,list) else list(D.values())
except ValueError:   # texto de "Copiar mis marcas": pista segundo parte cN kN
    import re; by={}
    for ln in raw.splitlines():
        m=re.match(r'\s*(\w+)\s+([\d.]+)\s+(\w+)\s+c(\d+)\s+k(\d+)(?:\s+t(\d))?',ln)
        if m: by.setdefault(m[1],[]).append({'segundo':float(m[2]),'parte':m[3],'cancion':int(m[4]),'compas':int(m[5]),'tiempo':int(m[6] or 1)})
    D=[{'pista':k,'marcas':v} for k,v in by.items()]
G=json.load(open(sys.argv[2] if len(sys.argv)>2 else 'an/gen_v9.json')); SR=22050; ADEL=0.05; VW=8.0   # VW: ventana del camino de desfases de an_alinea.py
FILE={'mix1':'mix1e','mix3':'mix3','mix2':'mix2','koml':'koml','mix4':'mix4','jcge':'jcge'}
TIPO={'instrumental':'interludio','golpe':'golpe','intro':'intro','estrofa':'estrofa','precoro':'precoro','coro':'coro','riff':'riff','interludio':'interludio','puente':'puente','solo':'interludio','corte':'corte','final':'final','redoble':'redoble','suave':'suave','guitarrista':'guitarrista'}
NOM={'instrumental':'Instrumental','golpe':'Golpe','intro':'Intro','estrofa':'Estrofa','precoro':'Pre-coro','coro':'Coro','riff':'Riff · estrobo full','interludio':'Interludio','puente':'Puente','solo':'Solo','corte':'Corte','final':'Final','redoble':'Redoble','suave':'Intro suave','guitarrista':'Cabezas a los músicos'}
NUM={'estrofa','precoro','coro','interludio','instrumental','puente','solo'}
GR=json.load(open('an/grilla_prog.json'))
SOLO1={'sexo'}   # una sola marca: sigue con las partes estimadas (Code 0, 7 dic)
SUAVE_MIN=1.5    # comienzo suave entre canciones solo si falta al menos esto para la primera marca
def grilla(pid,n):
    g=[x for x in GR.get(pid,[]) if x['n']==n]; return g[0] if g else None
def beat_en(pid,t):
    for g in GR.get(pid,[]):
        b=g['b']
        for i in range(1,len(b)):
            if b[i]>=t: return b[i]-b[i-1]
    return 0.5
rep=[]
G.setdefault('nuevo',{})
for d in D:
    pid=d.get('pista'); M=sorted([m for m in (d.get('marcas') or []) if m.get('parte') in TIPO],key=lambda m:float(m['segundo']))
    if pid not in G['cues'] or not M or pid in SOLO1: continue
    raros=[]
    # pista final con click (an_alinea.py, 7 dic): marcas ya corridas al click real, grilla del click, audio nuevo y el programa
    # de base corrido por el camino de desfases; cada cambio que cae en un golpe del click lleva su numero de golpe (g)
    NV=json.load(open('an/nuevo/%s.json'%pid)) if os.path.exists('an/nuevo/%s.json'%pid) else None
    if NV:
        # marcas ya en la pista final (guardadas en el simulador con el audio nuevo): se usan tal cual; si no, las corridas por an_alinea
        if not (d.get('marco')=='final' or any('golpe' in m for m in M)):
            M=sorted([m for m in NV['marcas'] if m.get('parte') in TIPO],key=lambda m:float(m['segundo']))
        GR[pid]=NV['grilla']; cx=np.array([c[0] for c in NV['camino']]); cl=np.array([c[1] for c in NV['camino']])
        def lag_en(x):   # igual que aprox() de an_alinea.py: en un salto grande del camino va en escalon
            i=int(np.searchsorted(cx-VW/2,x,'right'))
            if 0<i<len(cx) and abs(cl[i]-cl[i-1])>3.0: return float(cl[i-1])
            return float(np.interp(x+VW/2,cx,cl))
        G['cues'][pid]=[[round(c[0]+lag_en(c[0]),3),c[1],dict(c[2])] for c in G['cues'][pid]]
        G['t0'][pid]=NV['t0']; G['nuevo'][pid]={'bpm':NV['bpm'],'dur':NV['dur']}
    # mix3: la cancion parte con «final» en 0 y «corte» en 0,56: es el comienzo suave mal marcado (Code 0, 7 dic)
    b0=float(NV['camino'][0][1]) if NV else 0.0   # en la pista final esas dos marcas quedan corridas por el desfase del comienzo
    if pid=='mix3' and len(M)>1 and M[0]['parte']=='final' and float(M[0]['segundo'])<b0+0.1 and M[1]['parte']=='corte' and float(M[1]['segundo'])<b0+1:
        M=M[2:]; raros.append('final en 0 y corte en 0,56 -> comienzo suave')
    # marcas en el mismo segundo: queda la ultima
    U=[]
    for m in M:
        if U and abs(float(m['segundo'])-float(U[-1]['segundo']))<0.05: U[-1]=m
        else: U.append(m)
    M=U
    cues=G['cues'][pid]; t0=G['t0'][pid]; y=(np.fromfile('an/nuevo/%s.f32'%pid,dtype='<f4') if NV else np.fromfile('an/%s.f32'%FILE[pid],dtype='<f4')) if pid in FILE else None
    canciones=sorted({m['cancion'] for m in M}); primera=min(c[1] for c in cues if c[0]<=0.01) if any(c[0]<=0.01 for c in cues) else None
    for n in canciones:
        mm=[m for m in M if m['cancion']==n]
        old=[c for c in cues if c[1]==n]
        if not old: raros.append('cancion %d sin partes en el programa: marcas no cargadas'%n); continue
        g=grilla(pid,n); start=old[0][0]
        cnt={}
        for m in mm: cnt[m['parte']]=cnt.get(m['parte'],0)+1
        k={}; nc=[]; sincp=0
        for m in mm:
            p=m['parte']; k[p]=k.get(p,0)+1
            nom=NOM[p]+((' %d'%k[p]) if p in NUM and cnt[p]>1 else '')
            t=round(float(m['segundo'])-ADEL,3)
            par={'p':TIPO[p],'parte':nom,'cp':int(m.get('compas') or 0) or None,'tp':int(m.get('tiempo') or 1),'ok':True,'fu':'marca de Cote'}
            # el compas vale solo si cae en la grilla en ese segundo (si no, manda el segundo)
            j=(g['f']+4*(par['cp']-1)+par['tp']-1) if (g and par['cp']) else -1
            if not (g and 0<=j<len(g['b']) and abs(g['b'][j]-float(m['segundo']))<0.1):
                if par['cp']: sincp+=1
                del par['cp'],par['tp']
            nc.append([max(0.0,t) if t>-0.2 else t,n,par])
        if sincp: raros.append('cancion %d: %d marcas con el compas fuera de la grilla (va por el segundo)'%(n,sincp))
        # comienzo suave: desde que empieza la cancion hasta su primera marca (la cuenta de la pista la pone el panel)
        new=[]
        if n!=primera and nc[0][0]-start>=SUAVE_MIN: new.append([start,n,{'p':'suave','parte':'Comienzo suave','fu':'regla de Cote: antes de partir la cancion, luz bajita'}])
        # el golpe dura un tiempo y vuelve la parte de antes (igual que la botonera del simulador)
        antes=new[-1] if new else ([c for c in cues if c[0]<start-0.01 and c[1]!=n][-1:] or [None])[0]
        # redoble (Code 0, 7 dic): hasta la marca siguiente o un compas, remata con un golpe de un tiempo y despues entra la parte
        # siguiente (o vuelve la de antes); cabezas al guitarrista: la parte de antes sigue con las cabezas al guitarrista
        corre=0
        for i,c in enumerate(nc):
            if corre and c[0]<corre: c[0]=corre; c[2].pop('cp',None); c[2].pop('tp',None)
            corre=0
            sig=nc[i+1][0] if i+1<len(nc) else None; bt=beat_en(pid,c[0]+ADEL)
            if c[2]['p']=='guitarrista':
                b=dict(antes[2]) if antes is not None else {'p':'estrofa','parte':'Estrofa'}
                b.update({'guit':True,'redoble':False,'parte':b.get('parte','Parte')+' · cabezas a los músicos','fu':'marca de Cote'}); b.pop('e',None)
                for k in ('cp','tp'):
                    if k in c[2]: b[k]=c[2][k]
                    else: b.pop(k,None)
                c[2]=b; new.append(c); continue
            new.append(c)
            if c[2]['p']=='golpe':
                fin=round(c[0]+bt,3)
                if antes is not None and (sig is None or sig>fin+0.05):
                    r=dict(antes[2]); r.pop('cp',None); r.pop('tp',None); r['redoble']=False; new.append([fin,antes[1] if antes[1]==n else n,r])
            elif c[2]['p']=='redoble':
                fin=round(min(sig if sig is not None else 1e9,c[0]+4*bt),3); vuelta=round(fin+bt,3)
                new.append([fin,n,{'p':'golpe','parte':'Golpe (remate del redoble)','fu':'marca de Cote'}])
                if sig is not None and sig<=fin+0.05: corre=vuelta
                elif antes is not None:
                    r=dict(antes[2]); r.pop('cp',None); r.pop('tp',None); r['redoble']=False; new.append([vuelta,n,r])
            else: antes=c
        new.sort(key=lambda c:c[0])
        # energia de intro/interludio
        if y is not None:
            nxt=[c[0] for c in cues if c[0]>new[-1][0] and c[1]!=n]; tend=nxt[0] if nxt else len(y)/SR-t0
            pw=[]
            for i,c in enumerate(new):
                z=new[i+1][0] if i+1<len(new) else tend; seg=y[int(max(0,(c[0]+t0))*SR):int((z+t0)*SR)]; pw.append(float((seg**2).mean()) if len(seg) else 1e-9)
            for i,c in enumerate(new):
                if c[2]['p'] in ('intro','interludio'): c[2]['e']=round(10*np.log10(max(pw[i],1e-12)/max(pw)),1)
        cues=[c for c in cues if c[1]!=n]+new; cues.sort(key=lambda c:c[0])
        rep.append('%s cancion %d: %d marcas -> %d partes%s'%(pid,n,len(mm),len(new),' (con comienzo suave)' if new[0][2]['p']=='suave' else ''))
    if raros: rep.append('  %s raros: %s'%(pid,'; '.join(raros)))
    if NV:
        # numero de golpe = el que va a contar el motor (an_golpes_motor.py: su mismo detector sobre el click de la pista final);
        # desde un punto dudoso del click (golpes muy juntos o un hueco) los cambios siguen por segundo, que no depende del conteo
        Bk=np.array(NV.get('motor') or []); dud=min(NV.get('motor_dudoso') or [1e9]); T0n=NV['t0']; ng=0
        for c in cues:
            c[2].pop('g',None); tf=c[0]+ADEL+T0n
            if not len(Bk) or tf>=dud-0.03: continue
            j=int(np.argmin(np.abs(Bk-tf)))
            if abs(Bk[j]-tf)<0.03: c[2]['g']=j+1; ng+=1
        rep.append('  %s: pista final con click (el motor cuenta %d golpes); %d de %d cambios van por numero de golpe%s'%(pid,len(Bk),ng,len(cues),
            (' (desde el %.1f s de la pista van por segundo: el click tiene golpes dudosos ahi)'%(dud-T0n)) if dud<1e9 else ''))
    G['cues'][pid]=cues
json.dump(G,open('an/gen.json','w'),indent=0)
print('\n'.join(rep) if rep else 'sin marcas que cargar')
