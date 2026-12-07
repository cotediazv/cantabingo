# Arma una "pista final" de prueba con el audio del ensayo: corre cada cancion (2 tiempos + 37 ms; la 3 con 1,3 s mas de hueco;
# la 4 un 1 % mas lenta), le pone click en el canal L (cuenta de 2 compases + los pulsos de la grilla corridos) y la musica en el R.
import json, sys, numpy as np, librosa, soundfile as sf
SR=22050; pid=sys.argv[1]; out=sys.argv[2]
FILE={'mix1':'mix1e','mix3':'mix3','mix2':'mix2','koml':'koml','mix4':'mix4','jcge':'jcge'}
G=json.load(open('an/gen_v9.json')); GR=json.load(open('an/grilla_prog.json'))[pid]
yo=np.fromfile('an/%s.f32'%FILE[pid],dtype='<f4'); t0=G['t0'][pid]
T1=np.median(np.diff(GR[0]['b'])); Z=6.0
songs=[g['n'] for g in GR]; starts=[min(c[0] for c in G['cues'][pid] if c[1]==n) for n in songs]
D={}; R={}; extra=0
for k,n in enumerate(songs):
    if k==2: extra+=1.3
    D[n]=2*T1+0.037+extra; R[n]=1.01 if k==3 else 1.0
    if R[n]!=1.0:   # lo que se alarga esta cancion corre a las siguientes
        nxt=starts[k+1] if k+1<len(starts) else len(yo)/SR-t0; extra+=(nxt-starts[k])*(R[n]-1)
L=int((len(yo)/SR+Z+20)*SR); mus=np.zeros(L,dtype=np.float32)
mapa=lambda n,x,k:D[n]+starts[k]+(x-starts[k])*R[n]
for k,n in enumerate(songs):
    a=starts[k]; b=starts[k+1] if k+1<len(starts) else len(yo)/SR-t0
    seg=yo[int(max(0,(a+t0))*SR):int((b+t0)*SR)]
    if R[n]!=1.0: seg=librosa.resample(seg,orig_sr=SR,target_sr=int(round(SR*R[n])))
    i=int((mapa(n,a,k)+Z)*SR); mus[i:i+len(seg)]+=seg[:max(0,L-i)]
clk=[]
for k,g in enumerate(GR): clk+= [mapa(g['n'],x,k)+Z for x in g['b']]
clk=sorted(clk); clk=[clk[0]-T1*(8-i) for i in range(8)]+clk
c=np.zeros(L,dtype=np.float32); tick=(np.sin(2*np.pi*1500*np.arange(int(0.02*SR))/SR)*np.exp(-np.arange(int(0.02*SR))/(0.004*SR))).astype(np.float32)
for t in clk:
    i=int(t*SR); c[i:i+len(tick)]+=0.8*tick[:max(0,L-i)]
sf.write(out,np.stack([c,mus],1),SR)
# lo esperado: segundo del archivo nuevo de cada marca del ensayo
M=[d for d in json.load(open('an/marcas_cote_todas.json')) if d['pista']==pid][0]['marcas']
exp=[]
for m in M:
    k=songs.index(m['cancion']); exp.append({'parte':m['parte'],'cancion':m['cancion'],'archivo':round(mapa(m['cancion'],float(m['segundo']),k)+Z,4)})
json.dump({'esperado':exp,'clicks':clk,'D':D,'R':R},open(out+'.esperado.json','w'))
print('listo',out,'desfases',{n:round(v,3) for n,v in D.items()},'tempo',R)
