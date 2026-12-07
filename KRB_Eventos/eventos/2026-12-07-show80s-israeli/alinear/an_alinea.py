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
# limpieza del click (pistas reales, 7 dic): en el canal del click hay tambien avisos o voces. Un golpe pegado a otro (menos de 0,6
# del pulso) es falso: queda el mas fuerte; un hueco de 2, 3 o 4 pulsos justos es un golpe que no se detecto: se completa. Los
# huecos que no son pulsos justos (pausas o cambio de tempo) quedan como estan.
amp=lambda t:float(np.max(np.abs(y2[cc][max(0,int(t*SR)-60):int(t*SR)+60])) if int(t*SR)<len(y2[cc]) else 0)
AMED=float(np.median([amp(t) for t in clk]))
# (7 dic, MIX 3) un "golpe" sin pico en el canal del click es ruido de la musica que se cuela: no cuenta
clk=np.array([t for t in clk if amp(t)>=0.3*AMED])
def pico(c0):                  # golpe real cerca de c0 (+-40 ms) en el canal del click, o None
    i0=int((c0-0.04)*SR); w=np.abs(y2[cc][max(0,i0):i0+int(0.08*SR)])
    return (max(0,i0)+int(np.argmax(w)))/SR if len(w) and w.max()>=0.3*AMED else None
L_=[clk[0]]; quitados=0; puestos=0
raw=list(clk)
for ii,t in enumerate(clk[1:],1):
    T=float(np.median(np.diff(L_[-9:]))) if len(L_)>2 else (t-L_[-1])
    d=t-L_[-1]
    sig_=np.diff(raw[ii:ii+4])                   # si los intervalos que siguen son igual de largos, es un cambio de tempo
    cambio_tempo=len(sig_)>=2 and np.all(np.abs(sig_/d-1)<0.07)
    if d<0.6*T and not cambio_tempo:
        quitados+=1
        if amp(t)>amp(L_[-1]): L_[-1]=t
        continue
    k=round(d/T)
    if 2<=k<=4 and abs(d/k-T)<0.07*T and not cambio_tempo:
        a_=L_[-1]
        for q in range(1,k): c0=a_+d*q/k; pk_=pico(c0); L_.append(pk_ if pk_ else c0)   # al pico real si lo hay
        puestos+=k-1
    elif 5<=k<=16 and abs(d/k-T)<0.07*T and not cambio_tempo:
        # hueco largo (7 dic, mix 2 corregido: 10 golpes mas suaves que el detector no vio): se completa solo si en el canal
        # del click hay un golpe en cada pulso que falta (se toma el pico real); si falta alguno, es una pausa y queda como esta
        pk=[]
        for q in range(1,k):
            pk_=pico(L_[-1]+d*q/k)
            if pk_: pk.append(pk_)
            else: pk=None; break
        if pk:
            L_.extend(pk); puestos+=len(pk)
    L_.append(t)
clk=np.array(L_)
limpieza=' · click: %d golpes falsos quitados y %d golpes que faltaban completados'%(quitados,puestos) if quitados or puestos else ''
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
    # B) tempo: el click nuevo contra la grilla del ensayo da un candidato (la grilla del ensayo salio de la musica y puede venir
    # corrida unos %, o al doble o la mitad); se prueban "igual" y ese candidato, y gana el que mejor calza en las ventanas
    def tempo(c):
        tn=[t for t in B if c+1<=t<=c+L-1]
        if len(tn)<=8: return 1.0
        rr=float(np.median(np.diff(tn)))/To
        while rr<0.75: rr*=2
        while rr>1.5: rr/=2
        return 1.0 if abs(rr-1)<0.002 or abs(rr-1)>0.1 else rr
    def prueba(r):
        # A) comienzo de la cancion (16 s), estirado por r, buscado de cerca hacia lejos
        ra=None
        for rg in (2.0,6.0,15.0,40.0):
            q=busca(s0,s0+min(16,L),base,rg,r)
            if q and q[1]>0.35: ra=q; break
            if q and (ra is None or q[1]>ra[1]+0.15): ra=q
        c0=ra[0] if ra and ra[1]>0.15 else base
        # C) 5 ventanas de 12 s por la cancion, estiradas por r, cerca de lo previsto
        W=min(12.0,L/3); pts=[]
        for k in range(5):
            a=s0+(L-W)*k/4; pr=c0+(a-s0)*r
            q=busca(a,a+W,pr,1.5,r)
            if q and q[1]>0.15: pts.append((a,q[0],q[1]))
        if not pts: return None
        cs=np.array([p[1]-r*(p[0]-s0) for p in pts])
        ok=max(([j for j in range(len(pts)) if abs(cs[j]-cs[i])<0.08] for i in range(len(pts))),key=lambda o:(len(o),sum(pts[j][2] for j in o)))
        c=float(np.mean(cs[ok])); res=float(np.max(np.abs(cs[ok]-c))); cf=float(np.mean([pts[i][2] for i in ok]))
        return dict(r=r,c=c,res=res,cf=cf,ok=len(ok),n=len(pts),c0=c0,score=len(ok)*cf)
    cands=[1.0]; rc=tempo(base)
    if rc!=1.0: cands.append(rc)
    res_=[x for x in (prueba(r) for r in cands) if x]
    if not res_: rect[n]=(base-s0,1.0,0.0,0.0); inf.append('cancion %d: SIN COINCIDENCIA: queda donde deberia ir (%.3f s), revisar a mano'%(n,base)); prev=(base-s0,1.0); continue
    b_=max(res_,key=lambda x:x['score']); r=b_['r']; c=b_['c']
    if b_['ok']<b_['n']: inf.append('cancion %d: %d de %d ventanas no calzan con las demas (se descartan)'%(n,b_['n']-b_['ok'],b_['n']))
    rect[n]=(c-r*s0,r,b_['cf'],b_['res']); prev=(c-r*s0,r)
mapa_recta=lambda n,x:rect[n][0]+rect[n][1]*x
# ---------- alineacion tramo por tramo (pistas reales, 7 dic) ----------
# Las pistas finales traen solo la pista (sin la banda del ensayo) y pueden tener partes recortadas o alargadas: una recta por cancion
# no alcanza. Cada 2 s del ensayo se busca su ventana de 8 s en toda la pista nueva (correlacion de la envolvente de golpes) y se
# elige el camino de desfases mas parejo (Viterbi: mantener el desfase es gratis, saltar cuesta), asi solo hay saltos donde la
# musica lo pide con claridad. Despues cada punto se afina +-0,15 s.
from scipy.signal import fftconvolve
PASO,VW,RES=2.0,8.0,0.05
CROMA=opt.get('rasgo')=='croma'   # --rasgo=croma: compara armonia y timbre (croma+mfcc) en vez de golpes; sirve cuando la pista
                                  # nueva repite o recorta partes (MIX 2, 7 dic): los golpes solos se confunden entre coros parecidos
if CROMA:
    H2=2048; FP2=SR/H2; RES=H2/SR
    def rasgos(y):
        c=librosa.feature.chroma_cqt(y=y,sr=SR,hop_length=H2); c=(c-c.mean(1,keepdims=True))/(c.std(1,keepdims=True)+1e-6)
        m=librosa.feature.mfcc(y=y,sr=SR,hop_length=H2,n_mfcc=13)[1:]; m=(m-m.mean(1,keepdims=True))/(m.std(1,keepdims=True)+1e-6)
        F=np.vstack([c,m*0.8]); return F/(np.linalg.norm(F,axis=0,keepdims=True)+1e-6)
    Fo,Fn=rasgos(yo),rasgos(musica)
xs_v=np.arange(GR[pid][0]['b'][0],min(len(yo)/SR-t0o-VW,GR[pid][-1]['b'][-1]),PASO)
LMIN,LMAX=-90.0,150.0; nL=int((LMAX-LMIN)/RES)+1; lags=LMIN+RES*np.arange(nL)
S=np.full((len(xs_v),nL),-1.0)
for k,x in enumerate(xs_v):
    if CROMA:
        i0=int((x+t0o)*FP2); w=Fo[:,i0:i0+int(VW*FP2)]
        if w.shape[1]<FP2*VW*0.9: continue
        c=sum(fftconvolve(Fn[d],w[d][::-1],'valid') for d in range(w.shape[0]))/w.shape[1]
        jj=np.arange(len(c)); dl=(jj/FP2-T0)-x
    else:
        w=Eo[int(fo(x)):int(fo(x+VW))]
        if len(w)<FPS*VW*0.9 or w.std()<1e-6: continue
        w=(w-w.mean())/(w.std()+1e-9); c=fftconvolve(En,w[::-1],'valid')/len(w)   # c[j]: ventana empezando en el cuadro j de la nueva
        jj=np.arange(len(c)); dl=(jj/FPS-T0)-x                                        # desfase en segundos de pista
    q=np.round((dl-LMIN)/RES).astype(int); m_=(q>=0)&(q<nL)
    np.maximum.at(S[k],q[m_],c[m_])
SALTO=float(opt.get('salto','15')); SMAX=float(opt.get('salto_max','0'))
V=S[0].copy(); BK=np.zeros(S.shape,dtype=np.int32)
for k in range(1,len(xs_v)):
    near=np.maximum(np.maximum(V,np.roll(V,1)),np.roll(V,-1)); arg_near=np.where(V>=np.maximum(np.roll(V,1),np.roll(V,-1)),np.arange(nL),np.where(np.roll(V,1)>=np.roll(V,-1),np.arange(nL)-1,np.arange(nL)+1))
    if SMAX:   # salto con tope: solo a desfases a menos de SMAX segundos del actual (evita calzar con un coro repetido lejos)
        Wn=int(SMAX/RES); Vp=np.concatenate([np.full(Wn,-1e9),V,np.full(Wn,-1e9)])
        win=np.lib.stride_tricks.sliding_window_view(Vp,2*Wn+1); ga=np.argmax(win,axis=1); jump=win[np.arange(nL),ga]-SALTO; g=ga+np.arange(nL)-Wn
    else:
        g=int(np.argmax(V)); jump=V[g]-SALTO
    use=jump>near; V=np.where(use,jump,near)+S[k]; BK[k]=np.where(use,g,np.clip(arg_near,0,nL-1))
path=np.zeros(len(xs_v),dtype=int); path[-1]=int(np.argmax(V))
for k in range(len(xs_v)-1,0,-1): path[k-1]=BK[k][path[k]]
lag_v=lags[path]; cor_v=S[np.arange(len(xs_v)),path]
if CROMA: cor_v=cor_v*2           # croma+mfcc da la mitad que los golpes: misma escala para la seguridad del informe
# donde termina la musica de la pista nueva. Si el ensayo sigue despues de ese punto, el camino no tiene donde calzar y salta a
# cualquier lado (7 dic, MIX 3: Livin' on a Prayer parecia recortado 65 s en el medio y era su final, mas corto): desde la ventana
# que ya cae despues del fin de la musica, el desfase queda como estaba y las marcas que caen despues del fin se quitan.
dur_m=len(musica)/SR-T0
sil=np.sqrt(np.convolve(musica**2,np.ones(SR)/SR,'same')[::SR//4]); son=np.where(sil>1e-3)[0]; fin_son=(son[-1]/4-T0) if len(son) else dur_m
fin_corto=None
for k in range(1,len(xs_v)):
    if xs_v[k]+VW/2+lag_v[k-1]>fin_son:
        if np.any(np.abs(np.diff(lag_v[k-1:]))>3.0): fin_corto=float(xs_v[k]+VW/2)
        lag_v[k:]=lag_v[k-1]; cor_v[k:]=0.0; break
SALTA=3.0                         # salto del camino mayor que esto = parte repetida o recortada en la pista nueva
def aprox(x):                     # desfase del camino; en un salto grande va en escalon (sin mezclar los dos desfases)
    i=int(np.searchsorted(xs_v,x,'right'))
    if 0<i<len(xs_v) and abs(lag_v[i]-lag_v[i-1])>SALTA: return float(x+lag_v[i-1])
    return float(x+np.interp(x+VW/2,xs_v+VW/2,lag_v))
seguro_de={}
def mapaT(x):
    u=aprox(x); w0,w1=int(fo(x-2)),int(fo(x+2)); w=Eo[max(0,w0):w1]
    if len(w)<FPS*2: return u
    w=(w-w.mean())/(w.std()+1e-9); j0=max(0,int(fn(u-2-0.15))); s_=En[j0:j0+len(w)+int(0.3*FPS)]
    if len(s_)<len(w)+2: return u
    c=np.correlate(s_,w,'valid')/len(w); k=int(np.argmax(c))
    if 0<k<len(c)-1:
        y0,y1,y3=c[k-1],c[k],c[k+1]; den=y0-2*y1+y3; dk=0.5*(y0-y3)/den if den!=0 else 0
    else: dk=0
    seguro_de[round(x,3)]=float(np.interp(x,xs_v+VW/2,cor_v))
    return (j0+k+dk)/FPS-T0+2 if c[k]>0.3 else u
mapa=lambda n,x:mapaT(x)
# cambios dentro de cada cancion (partes recortadas o alargadas en la pista nueva): saltos del camino de desfases
cambios={}
for k in range(1,len(xs_v)):
    d=lag_v[k]-lag_v[k-1]
    if abs(d)>0.3:
        x=xs_v[k]+VW/2; n=[g['n'] for g in GR[pid] if g['b'][0]-PASO<=x<=g['b'][-1]+PASO]
        cambios.setdefault(n[0] if n else songs[0],[]).append('cerca del %.0f s del ensayo la pista nueva tiene %+.1f s'%(x,d))
# ---------- grilla del click por cancion y marcas ----------
CT=['corte','golpe','redoble']
def tramo(n):                                   # golpes del click que caen en la cancion (ya corrida)
    g=[x for x in GR[pid] if x['n']==n][0]; T=np.median(np.diff(B))
    xm=[float(m['segundo']) for m in M if m['cancion']==n]   # tambien las marcas que caen antes o despues de la grilla del ensayo
    a=min([mapa(n,g['b'][0])]+[mapa(n,x) for x in xm]); b=max([mapa(n,g['b'][-1])]+[mapa(n,x) for x in xm])
    return [i for i,t in enumerate(B) if a-2*T<=t<=b+2*T]
grilla=[]; nuevas=[]; dudas={}; IDX={}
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
    f=ph; grilla.append({'n':n,'f':f,'b':[round(float(t),3) for t in ts]}); IDX[n]=(idx,f)
    T=float(np.median(np.diff(ts))) if len(ts)>1 else 0.5
    for m in mm:
        x=mapa(n,float(m['segundo'])); al=m['parte'] in CT
        cand=list(range(len(idx)))     # al golpe mas cercano: el click puede ir a la mitad o al doble del tempo del ensayo (7 dic)
        if not cand: continue
        j=min(cand,key=lambda j:abs(ts[j]-x)); dist=ts[j]-x
        # (7 dic, MIX 4) si la marca cae casi entre dos golpes, gana el que deja la marca en el mismo tiempo del compas que en el
        # ensayo (la grilla del ensayo era estimada y puede correr la marca medio pulso)
        tq=m.get('tiempo')
        if tq and (j-f)%4+1!=tq:
            for k_ in (j-1,j+1):
                if 0<=k_<len(ts) and (k_-f)%4+1==tq and abs(ts[k_]-x)<0.6*T: j=k_; dist=ts[j]-x; break
        if abs(dist)>2.5*T:
            nuevas.append({'cancion':n,'segundo':round(float(x),3),'parte':m['parte'],'_x':float(m['segundo'])})
            if x>fin_son-0.25: continue      # cae despues del fin de la musica: va en FINAL MAS CORTO
            dudas.setdefault(n,[]).append('%s (antes %.2f s): FUERA DEL CLICK, queda en %.2f s sin cuadrar'%(m['parte'],float(m['segundo']),x)); continue
        nm={'cancion':n,'compas':(j-f)//4+1,'tiempo':(j-f)%4+1,'segundo':round(float(ts[j]),3),'parte':m['parte'],'golpe':int(idx[j])+1,'_x':float(m['segundo'])}
        nuevas.append(nm)
        sg=seguro_de.get(round(float(m['segundo']),3),1.0)
        if sg<0.3: dudas.setdefault(n,[]).append('%s (antes %.2f s, quedó en %.2f s): la música calza poco ahí (%.2f), escuchar'%(m['parte'],float(m['segundo']),ts[j],sg))
# partes repetidas o recortadas en la pista nueva (saltos grandes del camino, 7 dic, MIX 2):
#  repetida (+): el hueco que queda en la pista nueva es la misma musica de los segundos de antes del salto -> se copian ahi esas marcas
#  recortada (-): dos tramos del ensayo caen en el mismo lugar de la pista nueva -> se quitan las marcas del primero (queda el final)
saltos=[]
for k in range(1,len(xs_v)):
    d=float(lag_v[k]-lag_v[k-1])
    if abs(d)<=SALTA: continue
    J=float(xs_v[k]); l2=float(lag_v[k]); n=[g['n'] for g in GR[pid] if g['b'][0]-PASO<=J<=g['b'][-1]+PASO]; n=n[0] if n else songs[0]
    def activa(x): a=[m for m in M if float(m['segundo'])<x-0.05 and m['parte'] not in CT]; return a[-1] if a else None
    if d>0:
        src=[m for m in M if J-d<=float(m['segundo'])<J]; puestas=0
        ac=activa(J-d)   # la parte que estaba sonando donde empieza lo repetido tambien se repite (desde el comienzo del tramo)
        if ac: src=[dict(ac,segundo=J-d)]+src
        for m in src:
            x=float(m['segundo'])+l2; jg=int(np.argmin(np.abs(B-x))); nc=m['cancion']
            nm={'cancion':nc,'segundo':round(float(B[jg]),3),'parte':m['parte'],'golpe':jg+1,'copia':True,'_x':-1}
            if nc in IDX and jg in IDX[nc][0]:
                j=IDX[nc][0].index(jg); f=IDX[nc][1]; nm['compas']=(j-f)//4+1; nm['tiempo']=(j-f)%4+1
            nuevas.append(nm); puestas+=1
        saltos.append('PARTE REPETIDA: la pista nueva tiene %.1f s más desde el %.0f s de la pista nueva (%.0f-%.0f s): es la misma música del %.0f al %.0f s del ensayo, así que se copiaron ahí sus %d marcas (revisar en el simulador)'%(d,J+l2-d,J+l2-d,J+l2,J-d,J,puestas))
    else:
        fuera=[m for m in nuevas if J+d<=m.get('_x',-1)<J]
        nuevas=[m for m in nuevas if m not in fuera]
        ac=activa(J)     # despues del recorte sigue la parte que sonaba en el ensayo en ese punto
        if ac and not any(J-0.3<float(m['segundo'])<J+2 for m in M):
            jg=int(np.argmin(np.abs(B-(J+l2)))); nm={'cancion':ac['cancion'],'segundo':round(float(B[jg]),3),'parte':ac['parte'],'golpe':jg+1,'copia':True}
            if ac['cancion'] in IDX and jg in IDX[ac['cancion']][0]:
                j=IDX[ac['cancion']][0].index(jg); f_=IDX[ac['cancion']][1]; nm['compas']=(j-f_)//4+1; nm['tiempo']=(j-f_)%4+1
            nuevas.append(nm)
        saltos.append('PARTE RECORTADA: la pista nueva tiene %.1f s menos cerca del %.0f s de la pista nueva: el tramo %.0f-%.0f s del ensayo no está, se quitaron sus %d marcas (%s) (revisar en el simulador)'%(-d,J+l2,J+d,J,len(fuera),', '.join('%s %.1f'%(m['parte'],m['_x']) for m in fuera)))
    dudas.setdefault(n,[]).append(saltos[-1])
# el ensayo sigue despues de que termina la musica de la pista nueva (final mas corto): se quitan las marcas que caen despues
tras=[m for m in nuevas if m['segundo']>fin_son-0.25]
if tras:
    nuevas=[m for m in nuevas if m not in tras]
    ens_fin=fin_son-float(lag_v[-1])
    dudas.setdefault(songs[-1],[]).append('FINAL MÁS CORTO: la música de la pista nueva termina en el %.1f s (en el ensayo seguía hasta el %.0f s, %.0f s más): se quitaron las %d marcas que caían después (%s) (revisar en el simulador)'%(fin_son,float(GR[pid][-1]['b'][-1]),float(GR[pid][-1]['b'][-1])-ens_fin,len(tras),', '.join('%s %.1f'%(m['parte'],m['_x'] if m.get('_x',-1)>=0 else m['segundo']) for m in tras)))
# la pista nueva sigue despues de la ultima marca mapeada (final alargado)
ult=max(aprox(float(GR[pid][-1]['b'][-1])),max([m['segundo'] for m in nuevas] or [0]))
if fin_son-ult>10: dudas.setdefault(songs[-1],[]).append('FINAL MÁS LARGO: la música de la pista nueva sigue %.0f s más después de lo que había en el ensayo (del %.0f al %.0f s): ahí sigue la última parte marcada; marcar en el simulador si cambia'%(fin_son-ult,ult,fin_son))
for m in nuevas: m.pop('_x',None)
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
     'grilla':grilla,'marcas':nuevas,'camino':[[round(float(x+VW/2),2),round(float(l),3),round(float(c_),2)] for x,l,c_ in zip(xs_v,lag_v,cor_v)]}
json.dump(out,open('an/nuevo/%s.json'%pid,'w'))
lin=['PISTA %s · archivo %s · click en el canal %s (golpes parejos: desviacion %.3f) · %d golpes · la musica parte en el golpe %d (%.3f s del archivo) · bpm de la cuenta %.2f'%(pid,os.path.basename(nuevo),'LR'[cc],irr,len(clk),g0+1,T0,bpm)+aviso_cuenta+limpieza]
for n in songs:
    a,r,cf,res=rect[n]; g=[x for x in GR[pid] if x['n']==n][0]; s0=g['b'][g['f']]; Tb=np.median(np.diff(g['b']))
    d0=aprox(s0)-s0; d1=aprox(g['b'][-1])-g['b'][-1]; cf=float(np.median([v for k_,v in seguro_de.items() if g['b'][0]-1<=k_<=g['b'][-1]+1] or [cf]))
    seg='MUY SEGURO' if cf>0.5 else 'seguro' if cf>0.3 else 'DUDOSO: revisar a mano'
    lin.append('cancion %2d: desfase al comenzar %+.3f s (%+.2f tiempos), al terminar %+.3f s · seguridad %.2f (%s) · %d marcas%s%s'%(n,d0,d0/Tb,d1,cf,seg,len([m for m in nuevas if m['cancion']==n]),(' · CAMBIOS: '+'; '.join(cambios[n])) if n in cambios else '',
        (' · REVISAR: '+'; '.join(dudas[n])) if n in dudas else ''))
lin+=inf
open('an/nuevo/%s.txt'%pid,'w').write('\n'.join(lin)+'\n'); print('\n'.join(lin))
