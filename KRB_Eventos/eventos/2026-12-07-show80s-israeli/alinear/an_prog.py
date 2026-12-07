import json, re
G=json.load(open('an/gen.json')); f='wte/KRB_Eventos/eventos/2026-12-07-show80s-israeli/programa.js'; s=open(f).read()
CORO={"Wake Me Up Before You Go-Go":"['cian','magenta','amarillo']","Take On Me":"['amarillo','rosa','blanco']","Footloose":"['azul','cian','blanco']",
"Una luna de miel en la mano":"['morado','azul','rosa']","Persiana americana":"['ambar','rojo','amarillo','rosa','magenta']","Need You Tonight":"['ambar','amarillo']",
"I Want to Break Free":"['magenta','amarillo','cian']","Billie Jean":"['amarillo','magenta','azul']","Girls Just Want to Have Fun":"['cian','amarillo','rosa','blanco']",
"Kiss":"['blanco','cian','magenta']","Livin' on a Prayer":"['amarillo','rojo','blanco']","Nada personal":"['magenta','rosa','blanco']","Prófugos":"['azul','blanco','cian']",
"Es por amor":"['ambar','amarillo','rosa']","Nos siguen pegando abajo":"['amarillo','rojo','blanco']","Kiss on My List":"['magenta','amarillo','azul']",
"Lamento boliviano":"['cian','azul','blanco']","Te vi en un tren":"['rojo','amarillo','rosa']","El extraño de pelo largo":"['magenta','cian','blanco']",
"La muralla verde":"['verde','blanco','amarillo']","Sexo":"['blanco','rojo','amarillo']","Just Can't Get Enough":"['amarillo','rosa','azul']","Don't Stop Believin'":"['blanco','amarillo','cian','ambar']"}
TIT=list(CORO.keys())
# pistas finales con click (an_alinea.py, 7 dic): bpm de cada cancion = el del click (en la octava del que tenia), grilla del click
import os, numpy as np
NV={p:json.load(open('an/nuevo/%s.json'%p)) for p in G.get('nuevo',{}) if os.path.exists('an/nuevo/%s.json'%p)}
for p,N in NV.items():
    for g in N['grilla']:
        if len(g['b'])<8: continue
        bb=np.array(g['b']); nb=60/float(np.polyfit(np.arange(len(bb)),bb,1)[0]); ob=G['bpm'].get(str(g['n']),nb)
        while nb>ob*1.4: nb/=2
        while nb<ob/1.4: nb*=2
        G['bpm'][str(g['n'])]=nb
# Sexo (Code 0, 7 dic): pista final de Cote (video «SEXO - VIDEO KARAROCK STARS») que trae solo el click, sin musica. El click
# acelera por pasos: golpes 1-32 (cuenta y 6 compases) a 142, 33-64 a 150 y desde el 65 a 152 BPM. La cancion va a 152.
SX=json.load(open('an/nuevo/sexo_click.json')) if os.path.exists('an/nuevo/sexo_click.json') else None
if SX: G['bpm']['21']=152.0
n=0
def rep(m):
    global n
    line=m.group(0); t=m.group(1).replace("\\'","'")
    if t not in CORO: return line
    n+=1; num=TIT.index(t)+1
    if str(num) in G['bpm'] or num in G['bpm']:
        b=G['bpm'].get(str(num)); line=re.sub(r"bpm:[0-9.]+","bpm:%s"%(round(b,1)),line)
    if 'palCoro' not in line: line=re.sub(r"(pal:\[[^\]]*\])",r"\1, palCoro:%s"%CORO[t],line,count=1)
    return line
s=re.sub(r"\{t:['\"]((?:[^'\"\\]|\\.)*)['\"], quien:[^\n]*",rep,s)
print('canciones tocadas',n)
def cues(lst):
    def _x(par):
        r=(", e:%g"%par['e']) if par['p'] in ('intro','interludio') and 'e' in par else ''
        if 'cp' in par: r+=", cp:%d, tp:%d, ok:%d"%(par['cp'],par['tp'],1 if par['ok'] else 0)
        if par.get('fu'): r+=", fu:'%s'"%par['fu']
        if par.get('guit'): r+=", guit:true"
        if par.get('g'): r+=", g:%d"%par['g']
        return r
    parts=["[%s,%d,{p:'%s', parte:'%s'%s}]"%(('%g'%t),nn,par['p'],par['parte'],_x(par)) for t,nn,par in lst]
    lines=[]; 
    for i in range(0,len(parts),4): lines.append('    '+', '.join(parts[i:i+4]))
    return '[\n'+',\n'.join(lines)+']'
pistas={'mix1':('Mix 1',774.6,'mix1.mp3'),'mix3':('Mix 3',968.8,'mix3.mp3'),'mix2':('Mix 2',565.0,'mix2.mp3'),'koml':('Kiss on My List',243.6,'koml.mp3'),'mix4':('Mix 4 · Enanitos',316.6,'mix4.mp3'),'jcge':("Just Can't Get Enough",221.7,'jcge.mp3')}
first={'mix1':1,'mix3':6,'mix2':12,'koml':16,'mix4':17,'jcge':22}
def pista(id):
    t,d,a=pistas[id]; t0=G['t0'][id]; b=G['bpm'][str(first[id])]; dd=round(d-t0,1)
    if id in NV: b=NV[id]['bpm']; dd=round(NV[id]['dur'],1)   # bpm de la cuenta del click y largo de la pista final
    tt=t.replace("'","\\'")
    return "  {id:'%s', t:'%s', bpm:%s, cuenta:2, dur:%s, audio:'%s', off:%s, c:%s%s}"%(id,tt,round(b,2) if id in NV else round(b,1),dd,a,t0,cues(G['cues'][id]),", final:true" if id in NV else '')
SEXO="""  {id:'sexo', t:'Sexo', bpm:132, cuenta:2, dur:294, audio:'sexo.mp3', off:0, c:[
    [0,21,{p:'intro', parte:'Intro'}], [16,21,{p:'estrofa', parte:'Estrofa 1'}], [46,21,{p:'coro', parte:'Coro 1'}], [76,21,{p:'estrofa', parte:'Estrofa 2'}],
    [106,21,{p:'coro', parte:'Coro 2'}], [136,21,{p:'interludio', parte:'Interludio'}], [166,21,{p:'estrofa', parte:'Estrofa 3'}], [196,21,{p:'coro', parte:'Coro 3'}],
    [262,21,{p:'final', parte:'Final arriba'}]]}"""
if SX:
    # partes SUPUESTAS por compas (no hay musica para revisar): la intro dura lo que acelera el click (compases 1-14) y el resto
    # reparte las partes del disco en bloques de 8 compases; cada cambio va por numero de golpe (cuenta de 2 compases = golpes 1-8)
    PL=[(1,'intro','Intro'),(15,'estrofa','Estrofa 1'),(31,'coro','Coro 1'),(47,'estrofa','Estrofa 2'),(63,'coro','Coro 2'),
        (79,'interludio','Interludio'),(87,'estrofa','Estrofa 3'),(103,'coro','Coro 3'),(135,'final','Final arriba')]
    Dg=SX['golpes']; t0s=SX['t0']; lst=[]
    for cp,pp,nom in PL:
        g=9+4*(cp-1); seg=0 if cp==1 else round(Dg[g-1]-t0s-0.05,3)
        par={'p':pp,'parte':nom,'cp':cp,'tp':1,'ok':0,'fu':'SUPUESTO: parte estimada por compas (falta que Cote la marque)'}
        if cp>1: par['g']=g
        lst.append([seg,21,par])
    SEXO="  {id:'sexo', t:'Sexo', bpm:%s, cuenta:2, dur:%s, audio:'sexo.mp3', off:%s, c:%s, final:true}"%(SX['bpm_cuenta'],SX['dur'],t0s,cues(lst))
DSB="""  {id:'dsb', t:"Don't Stop Believin'", bpm:119, cuenta:2, dur:251, audio:'dsb.mp3', off:0, c:[
    [0,23,{p:'intro', parte:'Intro de piano'}], [16,23,{p:'estrofa', parte:'Estrofa 1'}], [49,23,{p:'interludio', parte:'Interludio 1'}], [65,23,{p:'estrofa', parte:'Estrofa 2'}],
    [81,23,{p:'precoro', parte:'Pre-coro 1 · Strangers waiting'}], [113,23,{p:'interludio', parte:'Interludio 2'}], [129,23,{p:'estrofa', parte:'Estrofa 3'}],
    [161,23,{p:'precoro', parte:'Pre-coro 2'}], [177,23,{p:'interludio', parte:'Solo de guitarra'}], [200,23,{p:'coro', parte:'Coro · Don\\'t stop believin\\''}],
    [238,23,{p:'final', parte:'Cierre'}]]}"""
a=s.index('const PISTAS = ['); b=s.index('];',a)+2
if '/* Grilla de pulsos' in s: b=s.index('};',s.index('const GRILLA'))+3
ini=s.find('/* Partes de las canciones'); ini=ini if 0<=ini<a else s.rfind('/* Pistas que traen',0,a); cab=s[ini:a]
nuevo='''/* Partes de las canciones (Cote, 6 dic: «que las canciones las fueras desmembrando en partes... que las estrofas tengan una
   iluminacion, el coro tenga otra, en los interludios haya estroboscopicas, pasen mas cosas»). Cada parte toma la cancion
   (sus colores pal, palCoro y su bpm) y cambia lo que dice aca. estilo: calma, ola, golpe, fiesta, pulso (acento en el primer
   tiempo: todo arriba en el 1) y persecucion (la luz corre al pulso de izquierda a derecha). estrobo: valor del canal de estrobo
   de los grupos de "estrobo_partes" de luces.json (solo en las partes instrumentales). corte: todo a negro salvo el frente
   bajo; golpe: todo blanco de una vez al volver del corte. fade 0: todo cambio de parte va SECO en el tiempo 1 (Code 0 y Cote, 6 dic);
   los fundidos quedan solo dentro de la parte. mov: 1 suave y lento (estrofas, puentes), 2 medio, 4 barridos grandes y rapidos (coros, finales).
   desc: lo que hace la luz, para la lista del simulador. */
const otro = (p, k) => p.slice(k).concat(p.slice(0, k));
/* Partes instrumentales (intro, interludios, solos; Code 0, 6 dic): estrobo en la bateria (laterales) y en las cabezas, que van
   al publico con zoom cerrado (rayos finos en el humo) alternando estrobo y movimiento al pulso; el frente deja el blanco fijo y
   hace su propio juego. Cada cancion tiene su juego (para que ninguna se vea igual): cabezas abanico / cruce / rayos segun el
   numero de la cancion, y frente golpes / color / estrobo. e: energia de la parte medida en el audio (0 = la mas fuerte de la
   cancion); con mas energia, estrobo mas rapido. Donde se canta (estrofa, pre-coro, coro, puente, final) el frente queda en
   blanco calido parejo y no hay estrobo. Puente y final: SUPUESTO con voz (confirmar en el ensayo). */
const JUEGO = ['abanico', 'cruce', 'rayos'], JUEGO_F = ['golpes', 'color', 'estrobo'];
const NOM_J = { abanico:'abanico en espejo', cruce:'cruce de haces (piso contra atriles)', rayos:'rayos que suben y bajan', golpes:'golpes en el 1', color:'color de la cancion', estrobo:'estrobo al pulso' };
const velEst = e => e == null ? 190 : e >= -0.5 ? 240 : e >= -1.5 ? 210 : e >= -3 ? 170 : 130;
const instr = (m, x, lento) => { const j = JUEGO[(m.n || 0) % 3], jf = JUEGO_F[Math.floor((m.n || 0) / 3) % 3], v = velEst(x && x.e) - (lento ? 40 : 0);
  return { instr:true, juego:j, juegoFrente:jf, estrobo:v, estroboCab:v, lento:!!lento, pos:'publico', zoom:230, mov:0,
    desc:' estrobo en la bateria y en las cabezas (' + (v >= 210 ? 'rapido' : v >= 170 ? 'medio' : 'lento') + '), cabezas al publico con rayos finos: ' + NOM_J[j] + ', alternando estrobo y movimiento al pulso; frente: ' + NOM_J[jf] }; };
const PARTES = {
  intro:      (m, x) => { const r = instr(m, x, true); return Object.assign(r, {estilo:'pulso', nivel:80, frente:90, fade:0, desc:'Intro (instrumental):' + r.desc}); },
  estrofa:    m => ({estilo:'ritmo', nivel:70, frente:100, mov:1, movPiso:3, pos:'techo', posFija:true, fade:0, desc:'Estrofa: frente blanco, la pared cambia de color al ritmo (cada 2 tiempos, acento en el 1), perimetrales y bateria lentos; cabezas al techo con figuras que cambian (gobos, prisma); las del escenario se mueven mas rapido'}),
  precoro:    m => ({estilo:'persecucion', pal:otro(m.pal, 1), nivel:90, frente:100, mov:2, pos:'escenario', fade:0, desc:'Pre-coro (sube): frente blanco, persecucion al pulso de izquierda a derecha, cabezas al escenario moviendose mas'}),
  coro:       m => ({estilo:'fiesta', pal:m.palCoro || otro(m.pal, 1), nivel:100, frente:100, mov:4, pos:'publico', zoom:200, fade:0, desc:'Coro (alto): frente blanco, todo arriba con los colores del coro cambiando al pulso, cabezas al publico con barridos grandes y rapidos en espejo (haces finos)'}),
  puente:     m => ({estilo:'calma', pal:otro(m.palCoro || m.pal, 1), nivel:60, frente:80, mov:1, movPiso:3, pos:'techo', fade:0, desc:'Puente: frente blanco, baja pero al ritmo: la pared marca cada tiempo y cambia de color cada compas; cabezas al techo con figuras, las del escenario mas rapido'}),
  interludio: (m, x) => { const r = instr(m, x, false); return Object.assign(r, {estilo:'golpe', pal:m.palCoro || m.pal, nivel:100, frente:100, fade:0, desc:'Interludio (instrumental): fondo y costados alternando al pulso,' + r.desc}); },
  final:      m => ({estilo:'pulso', pal:m.palCoro || m.pal, nivel:100, frente:100, mov:4, pos:'publico', fade:0, desc:'Final (alto): frente blanco, todo arriba con acento en el 1, cabezas al publico con barridos grandes y rapidos'}),
  riff:       m => ({full:true, instr:true, pos:'publico', desc:'Riff de teclado (instrumental): estrobo en la bateria (laterales y los 3 perimetrales de atras) y el frente, a velocidad media; pared y costados con color al pulso; cabezas moviendose con color y prisma por encima del publico (Cote, 6 dic)'}),
  corte:      m => ({corte:true, desc:'Corte: golpe blanco de un tiempo en todo el fondo y despues negro seco (el frente casi apagado) con haces blancos quietos sobre el publico'}),
  golpe:      m => ({golpe:true, desc:'Golpe: todo en blanco de una vez, con los haces quietos'}),
  // comienzo suave (Cote, 7 dic: «cada vez que antes de partir la cancion tiene que estar la luz bajita, en previa»): durante la cuenta
  // y entre canciones, hasta la primera marca de la cancion
  suave:      m => ({estilo:'calma', pal:['ambar','rosa','morado'], nivel:45, frente:35, mov:1, pos:'techo', posFija:true, fig:['gobo'], estrobo:0, piro:false, full:false, instr:false, golpe:false, corte:false, redoble:false, zoom:undefined, fade:1.5, desc:'Comienzo suave: luz bajita como la Previa, sin estrobo y con las cabezas suaves al techo, hasta que parte la cancion'}),
  // redoble (Code 0 / Cote, 7 dic: boton «Redoble» de la botonera): persecucion rapida al pulso en perimetrales y laterales que va
  // subiendo de intensidad; frente blanco; cabezas con un golpe por tiempo hacia arriba; remata en golpe al entrar la parte siguiente
  redoble:    m => ({redobleLuz:true, redoble:true, estrobo:0, full:false, instr:false, golpe:false, corte:false, piro:false, frente:100, fade:0, desc:'Redoble: persecucion rapida al pulso en los perimetrales y los laterales de la bateria, subiendo de intensidad; frente blanco; cabezas con un golpe por tiempo hacia arriba; remata con un golpe blanco al entrar la parte siguiente'})
};

/* Pistas que traen el click, en el orden del show. c: [segundo desde el primer tiempo de la musica, cancion, parte].
   cuenta: compases de click (a 4 tiempos, al bpm de la pista) ANTES de la musica (Cote, 6 dic: «2 compases de cuenta para empezar
   cada secuencia»). La cuenta no es parte de la cancion: las luces parten en el golpe siguiente a la cuenta.
   Partes: analisis automatico del audio del ensayo (pulso, energia, partes que se repiten y cortes); los nombres (estrofa, coro,
   interludio...) son la mejor estimacion y hay que confirmarlos en el ensayo. Donde empieza cada cancion en los Mix 2 y 3: medido
   comparando con las grabaciones sueltas del ensayo. Mix 1: el audio del ensayo (MIX 1 ENSAYO, 6 dic). Mix 4: estimado por el audio (SUPUESTO).
   Sexo: pista del show de Cote (SEXO - PISTA CLICK OK, solo click; acelera de 142 a
   152 BPM en los primeros 64 golpes): largo y golpes del click; en el simulador suena SEXO PARA LUCES (alineada al click). Partes
   SUPUESTAS por compas hasta que Cote las marque. Don't Stop Believin': no esta en el ensayo; largo del disco y
   partes SUPUESTAS.
   audio y off: solo para el simulador (archivo en audio/ del evento, que NO va al repositorio; off = segundo del archivo donde
   suena el primer tiempo de la musica). */
const PISTAS = [
'''
GR=json.load(open('an/grid.json'))
for p,N in NV.items(): GR[p]=[{'n':g['n'],'fase':g['f'],'beats':g['b']} for g in N['grilla']]
if SX: GR['sexo']=[{'n':21,'fase':0,'beats':[round(x-SX['t0'],3) for x in SX['golpes'][8:]]}]
grilla="""
/* Grilla de pulsos de cada cancion (audio del ensayo), en segundos desde el primer tiempo de la musica de la pista: n, f (cual
   pulso de la lista es el tiempo 1 del primer compas: 0 a 3) y b (los pulsos). La usa el simulador para cuadrar las marcas de
   Cote al tiempo 1 del compas mas cercano y para decir compas y tiempo de cada cambio. Sexo: del click (sin musica). Don't Stop: sin grabacion. */
const GRILLA = {
"""+',\n'.join("  %s:[%s]"%(k,','.join("{n:%d,f:%d,b:[%s]}"%(s['n'],s['fase'],','.join('%g'%round(x,2) for x in s['beats'])) for s in v)) for k,v in GR.items())+'\n};\n'
nuevo+=',\n'.join([pista('mix1'),pista('mix3'),pista('mix2'),pista('koml'),pista('mix4'),SEXO,pista('jcge'),DSB])+'\n];'
nuevo+=grilla
s=s[:a-len(cab)]+nuevo+s[b:]
open(f,'w').write(s)
