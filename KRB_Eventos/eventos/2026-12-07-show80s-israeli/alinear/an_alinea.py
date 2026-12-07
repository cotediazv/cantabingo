# ALINEAR LAS PISTAS FINALES (con click) CON EL ENSAYO Y CORRER LAS MARCAS DE COTE (Code 4, 7 dic; pedido de Code 0).
# Uso: python3 an_alinea.py <pista> <archivo nuevo (wav/mp3, click en un canal y musica en el otro)> [marcas.json] [--click L|R]
#  1) Click: golpes del canal del click (el que tiene golpes mas parejos, o el que se diga). El golpe 1 es el primero de la cuenta;
#     la musica (segundo 0 de la pista) parte en el golpe cuenta*4+1. El bpm de la pista sale de la cuenta medida.
#  2) Cancion por cancion: compara la envolvente de golpes de la musica nueva con la del ensayo en 3 ventanas (comienzo, medio,
#     final) y ajusta una recta: segundo nuevo = a + r * segundo del ensayo (r distinto de 1: cambio el tempo).
#  3) Marcas: se corren con la recta de su cancion y se cuadran al tiempo 1 del compas mas cercano del click (corte y golpe, al
#     tiempo mas cercano). Cada marca guarda su numero de golpe desde la cuenta (golpe 1 = primer golpe del click).
#  4) Informe por cancion: desfase, cambio de tempo, seguridad (correlacion) y las marcas que quedaron entre dos compases.
# Salida: an/nuevo/<pista>.json (marcas nuevas, grilla del click, t0, bpm, dur, rectas por cancion), an/nuevo/<pista>.f32 (musica)
# y an/nuevo/<pista>.txt (informe).
import json, sys, os, numpy as np, librosa, warnings; warnings.filterwarnings('ignore')
SR=22050; HOP=256; FPS=SR/HOP; CUENTA=2
FILE={'mix1':'mix1e','mix3':'mix3','mix2':'mix2','koml':'koml','mix4':'mix4','jcge':'jcge'}
args=[a for a in sys.argv[1:] if not a.startswith('--')]; opt=dict(a[2:].split('=',1) if '=' in a else (a[2:],'1') for a in sys.argv[1:] if a.startswith('--'))
pid, nuevo = args[0], args[1]; marcas_f = args[2] if len(args)>2 else 'an/marcas_cote_todas.json'
G=json.load(open('an/gen_v9.json')); GR=json.load(open('an/grilla_prog.json'))
D=json.load(open(marcas_f)); D=D if isinstance(D,list) else list(D.values()); M=next((d['marcas'] for d in D if d.get('pista')==pid),[])
os.makedirs('an/nuevo',exist_ok=True)

# ---------- audio nuevo: canal del click y canal de la musica ----------
y2,_=librosa.load(nuevo,sr=SR,mono=False)
if y2.ndim==1: sys.exit('el archivo nuevo es mono: falta el canal del click')
def golpes_click(c):
    on=librosa.onset.onset_detect(y=c,sr=SR,hop_length=64,units='time',backtrack=False,delta=0.2)
    if len(on)<12: return np.array(on),9
    T=np.median(np.diff(on)); k=[on[0]]
    for x in on[1:]:
        if x-k[-1]>0.5*T: k.append(x)
    k=np.array(k); d=np.diff(k); return k, float(np.std(d/np.median(d)))   # parejo: desviacion chica
cand=[]
for ch in (0,1):
    if opt.get('click') and 'LR'.index(opt['click'])!=ch: continue
    k,irr=golpes_click(y2[ch]); cand.append((irr,ch,k))
irr,cc,clk=min(cand,key=lambda x:x[0]); musica=y2[1-cc]
# refina cada golpe al pico del canal del click (precision de muestra)
ref=[]
for t in clk:
    i=int(t*SR); w=np.abs(y2[cc][max(0,i-200):i+300]); ref.append((max(0,i-200)+int(np.argmax(w)))/SR if len(w) else t)
clk=np.array(ref)
g0=CUENTA*4                                     # indice del golpe donde parte la musica (golpe 9)
if len(clk)<=g0: sys.exit('muy pocos golpes en el click')
aviso_cuenta='' if clk[0]>0.05 else ' · OJO: el primer golpe esta pegado al comienzo del archivo, puede faltar un golpe de la cuenta (revisar)'
d0=np.diff(clk[:g0+1]); 
if np.max(np.abs(d0/np.median(d0)-1))>0.1: aviso_cuenta+=' · OJO: la cuenta no es pareja (revisar)'
T0=clk[g0]; cuenta_seg=T0-clk[0]; bpm=CUENTA*4*60/cuenta_seg
B=clk-T0                                        # golpes en segundos de la pista nueva
musica.astype('<f4').tofile('an/nuevo/%s.f32'%pid)

# ---------- envolventes ----------
def env(y): e=librosa.onset.onset_strength(y=y,sr=SR,hop_length=HOP); return (e-e.mean())/(e.std()+1e-9)
yo=np.fromfile('an/%s.f32'%FILE[pid],dtype='<f4'); t0o=G['t0'][pid]
Eo=env(yo); En=env(musica)
fo=lambda x:(x+t0o)*FPS                          # segundo del ensayo (pista) -> cuadro de la envolvente vieja
fn=lambda x:(x+T0)*FPS                           # segundo nuevo (pista) -> cuadro de la envolvente nueva
def busca(a,b,centro,rango,r=1.0):              # ventana [a,b] del ensayo (estirada por r) buscada alrededor de "centro" (segundo nuevo)
    i0,i1=int(fo(a)),int(fo(b)); w=Eo[max(0,i0):i1]
    if len(w)<FPS*4: return None
    if r!=1.0: w=np.interp(np.arange(0,len(w)-1,1/r),np.arange(len(w)),w)
    w=(w-w.mean())/(w.std()+1e-9); j0=max(0,int(fn(centro-rango))); j1=int(fn(centro+rango))+len(w); s=En[j0:j1]
    if len(s)<len(w)+2: return None
    c=np.correlate(s,w,'valid')/len(w); k=int(np.argmax(c))
    if 0<k<len(c)-1:                            # pico con parabola (fraccion de cuadro)
        y0,y1,y3=c[k-1],c[k],c[k+1]; den=y0-2*y1+y3; dk=0.5*(y0-y3)/den if den!=0 else 0
    else: dk=0
    return (j0+k+dk)/FPS-T0, float(c[k])         # segundo nuevo donde empieza la ventana y correlacion

songs=sorted({g['n'] for g in GR.get(pid,[])})
rect={}; prev=None; inf=[]
r0=busca(0,min(30,GR[pid][0]['b'][-1]),0,40)    # desfase inicial: el comienzo de la pista contra el comienzo nuevo
for n in songs:
    g=[x for x in GR[pid] if x['n']==n][0]; s0,s1=g['b'][g['f']],g['b'][-1]; L=s1-s0; To=float(np.median(np.diff(g['b'])))
    base=(prev[0]+prev[1]*s0) if prev else ((r0[0]-0) if r0 else s0)   # donde deberia empezar en la pista nueva
    # B) tempo primero: el click nuevo donde deberia ir la cancion contra la grilla del ensayo (el tempo es parejo en la cancion)
    def tempo(c):
        tn=[t for t in B if c+1<=t<=c+L-1]
        if len(tn)<=8: return 1.0
        rr=float(np.median(np.diff(tn)))/To
        return 1.0 if abs(rr-1)<0.002 or abs(rr-1)>0.1 else rr
    r=tempo(base)
    # A) comienzo de la cancion (16 s), estirado por ese tempo, buscado con holgura
    # (se busca cerca primero y se abre de a poco: una cancion que se repite calza tambien unos compases mas alla)
    ra=None
    for rg in (2.0,6.0,15.0,40.0):
        q=busca(s0,s0+min(16,L),base,rg,r)
        if q and q[1]>0.35: ra=q; break
        if q and (ra is None or q[1]>ra[1]+0.15): ra=q
    c0=ra[0] if ra and ra[1]>0.15 else base
    r2=tempo(c0)
    if r2!=r:                                   # el comienzo quedo en otro lado: se vuelve a medir el tempo y el comienzo
        r=r2; q=busca(s0,s0+min(16,L),c0,1.0,r); c0=q[0] if q and q[1]>0.15 else c0
    # C) 5 ventanas de 12 s por la cancion, estiradas por r, cerca de lo previsto
    W=min(12.0,L/3); pts=[]
    for k in range(5):
        a=s0+(L-W)*k/4; pr=c0+(a-s0)*r
        q=busca(a,a+W,pr,1.5,r)
        if q and q[1]>0.15: pts.append((a,q[0],q[1]))
    if not pts: rect[n]=(c0-r*s0,r,0.0,0.0); inf.append('cancion %d: SIN COINCIDENCIA en las ventanas: uso el comienzo (%.3f s)'%(n,c0)); prev=(c0-r*s0,r); continue
    cs=np.array([p[1]-r*(p[0]-s0) for p in pts]); med=float(np.median(cs)); ok=[i for i in range(len(pts)) if abs(cs[i]-med)<0.08]
    c=float(np.mean(cs[ok])); res=float(np.max(np.abs(cs[ok]-c))); cf=float(np.mean([pts[i][2] for i in ok]))
    if len(ok)<len(pts): inf.append('cancion %d: %d de %d ventanas no calzan con las demas (se descartan)'%(n,len(pts)-len(ok),len(pts)))
    rect[n]=(c-r*s0,r,cf,res); prev=(c-r*s0,r)
mapa=lambda n,x:rect[n][0]+rect[n][1]*x

# ---------- grilla del click por cancion y marcas ----------
CT=['corte','golpe','redoble']
def tramo(n):                                   # golpes del click que caen en la cancion (ya corrida)
    g=[x for x in GR[pid] if x['n']==n][0]; a=mapa(n,g['b'][0]); b=mapa(n,g['b'][-1]); T=np.median(np.diff(B))
    return [i for i,t in enumerate(B) if a-2*T<=t<=b+2*T]
grilla=[]; nuevas=[]; dudas={}
for n in songs:
    idx=tramo(n)
    if not idx: continue
    mm=[m for m in M if m['cancion']==n]; ts=np.array([B[i] for i in idx])
    # fase del compas: la que deja mas marcas (que no son corte ni golpe) en el tiempo 1
    sc=[]
    for ph in range(4):
        d=0
        for m in mm:
            if m['parte'] in CT: continue
            x=mapa(n,float(m['segundo'])); j=int(np.argmin(np.abs(ts-x))); k=(idx[j]-idx[0]-ph)%4
            d+=min(k,4-k)
        sc.append(d)
    ph=int(np.argmin(sc)) if mm else 0
    f=ph; grilla.append({'n':n,'f':f,'b':[round(float(t),3) for t in ts]})
    T=float(np.median(np.diff(ts))) if len(ts)>1 else 0.5
    for m in mm:
        x=mapa(n,float(m['segundo'])); al=m['parte'] in CT
        cand=[j for j in range(len(idx)) if al or (j-f)%4==0]
        if not cand: continue
        j=min(cand,key=lambda j:abs(ts[j]-x)); dist=ts[j]-x
        if abs(dist)>2.5*T:
            nuevas.append({'cancion':n,'segundo':round(float(x),3),'parte':m['parte']}); dudas.setdefault(n,[]).append('%s (antes %.2f s): FUERA DEL CLICK, queda en %.2f s sin cuadrar'%(m['parte'],float(m['segundo']),x)); continue
        nm={'cancion':n,'compas':(j-f)//4+1,'tiempo':(j-f)%4+1,'segundo':round(float(ts[j]),3),'parte':m['parte'],'golpe':int(idx[j])+1}
        nuevas.append(nm)
        if abs(dist)>1.0*T and not al: dudas.setdefault(n,[]).append('%s (antes %.2f s, quedó en %.2f s, se movió %.2f tiempos al cuadrar)'%(m['parte'],float(m['segundo']),ts[j],dist/T))
nuevas.sort(key=lambda m:m['segundo'])
# misma marca dos veces en el mismo golpe: queda la ultima
U=[]
for m in nuevas:
    if U and m.get('golpe') and U[-1].get('golpe')==m['golpe']: U[-1]=m
    else: U.append(m)
nuevas=U
dur=len(musica)/SR-T0
out={'pista':pid,'archivo':os.path.basename(nuevo),'canal_click':'LR'[cc],'t0':round(float(T0),3),'cuenta_desde':round(float(clk[0]),3),'bpm':round(bpm,2),'dur':round(dur,1),
     'golpes':[round(float(t),3) for t in B],'rectas':{str(n):{'a':round(v[0],4),'r':round(v[1],5),'seguridad':round(v[2],3),'residuo':round(v[3],3)} for n,v in rect.items()},
     'grilla':grilla,'marcas':nuevas}
json.dump(out,open('an/nuevo/%s.json'%pid,'w'))
lin=['PISTA %s · archivo %s · click en el canal %s (golpes parejos: desviacion %.3f) · %d golpes · la musica parte en el golpe %d (%.3f s del archivo) · bpm de la cuenta %.2f'%(pid,os.path.basename(nuevo),'LR'[cc],irr,len(clk),g0+1,T0,bpm)+aviso_cuenta]
for n in songs:
    a,r,cf,res=rect[n]; g=[x for x in GR[pid] if x['n']==n][0]; s0=g['b'][g['f']]; Tb=np.median(np.diff(g['b']))
    d0=mapa(n,s0)-s0
    seg='MUY SEGURO' if cf>0.5 else 'seguro' if cf>0.3 else 'DUDOSO: revisar a mano'
    lin.append('cancion %2d: desfase %+.3f s (%+.2f tiempos) · tempo %s · seguridad %.2f (%s) · residuo %.0f ms · %d marcas%s'%(n,d0,d0/Tb,'igual' if r==1 else 'cambia %.2f %%'%((1/r-1)*100),cf,seg,res*1000,len([m for m in nuevas if m['cancion']==n]),
        (' · ENTRE DOS COMPASES: '+'; '.join(dudas[n])) if n in dudas else ''))
lin+=inf
open('an/nuevo/%s.txt'%pid,'w').write('\n'.join(lin)+'\n'); print('\n'.join(lin))
