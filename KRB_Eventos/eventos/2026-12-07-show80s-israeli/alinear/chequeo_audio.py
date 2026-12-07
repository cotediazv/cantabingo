# Chequeo automatico del programa contra el audio de cada pista (Code 0, 7 dic). Uso:
#   python3 chequeo_audio.py <carpeta> [pistas...]
# <carpeta> tiene mus2/<pista>.f32 (musica de la pista definitiva, 22050 Hz, golpe 1 del click cerca de 0,05 s: el audio del
# simulador), voz2/<pista>_voz.f32 (voz separada con spleeter) y, si esta, voz2/<pista>_pyin.npy (tono cantado). El audio NO va
# al repositorio. Escribe el informe en ../chequeo-audio.txt.
# Golpe a golpe (con la grilla del click del programa) mide cuanto cambia la musica entre los 8 tiempos de antes y los 8 de despues:
# timbre (MFCC), energia, armonia (croma) y voz (entra o sale). Un cambio musical «claro» es un pico de esa novedad; «grande», un pico
# muy alto. Revisa:
#   (a) cambios de luz (partes) que no tienen un cambio musical claro a menos de 1 compas;
#   (b) cambios musicales grandes sin cambio de luz a menos de 1 compas (cuenta tambien redoble, golpe y corte);
#   (c) partes «coro» sin voz, y partes sin canto (intro, interludio, solo, instrumental, riff) con voz principal.
import json, re, sys, os, subprocess, warnings, numpy as np
warnings.filterwarnings('ignore')
import librosa
AQUI = os.path.dirname(os.path.abspath(__file__)); EV = os.path.join(AQUI, '..')
DIRA = sys.argv[1]; PIDS = sys.argv[2:] or ['mix1', 'mix3', 'mix2', 'koml', 'mix4', 'sexo', 'jcge', 'dsb']
SR = 22050; W = 8                       # tiempos a cada lado para medir el cambio
P = json.loads(subprocess.run(['node', '-e', """const vm=require('vm'),fs=require('fs');const cx={};
vm.runInNewContext(fs.readFileSync(%r,'utf8')+';this.P=PISTAS;this.G=typeof GRILLA_CLICK!=="undefined"?GRILLA_CLICK:{};this.N=[].concat(...BLOQUES.map(b=>b.s)).filter(x=>!x.esp).map(x=>x.t);',cx);
console.log(JSON.stringify({P:cx.P.map(p=>({id:p.id,t:p.t,cuenta:p.cuenta||0,c:p.c})),G:cx.G,N:cx.N}))""" % os.path.join(EV, 'programa.js')], capture_output=True, text=True).stdout)
PIS = {p['id']: p for p in P['P']}
NOMBRES = {i + 1: x for i, x in enumerate(P['N'])}
SIN_CANTO = ('intro', 'interludio', 'riff')
def mmss(x): return '%d:%04.1f' % (int(x // 60), x % 60)
def alinea(y, g):
    oe = librosa.onset.onset_strength(y=y, sr=SR, hop_length=110); best = None
    for o in np.arange(-0.15, 0.25, 0.002):
        tt = o + g; tt = tt[(tt > 0) & (tt < len(y) / SR)]; v = oe[np.clip((tt * SR / 110).astype(int), 0, len(oe) - 1)].mean()
        if best is None or v > best[0]: best = (v, o)
    return best[1]
def z(x): x = np.asarray(x, float); s = x.std(); return (x - x.mean()) / (s if s > 1e-9 else 1)
out = []; resumen = []
for pid in PIDS:
    p = PIS[pid]; g = np.array(P['G'][pid]) / 1000.0
    y = np.fromfile(os.path.join(DIRA, 'mus2', pid + '.f32'), dtype='<f4'); v = np.fromfile(os.path.join(DIRA, 'voz2', pid + '_voz.f32'), dtype='<f4')
    n = min(len(y), len(v)); y = y[:n]; v = v[:n]; a = y - v
    o = alinea(y, g); T = o + g; nb = len(T)
    H = 256; ft = np.arange(1 + n // H) * H / SR
    S = np.abs(librosa.stft(y, n_fft=1024, hop_length=H)); m = S.shape[1]; ft = ft[:m]
    mf = librosa.feature.mfcc(S=librosa.power_to_db(librosa.feature.melspectrogram(S=S ** 2, sr=SR)), n_mfcc=13)
    ch = librosa.feature.chroma_stft(S=S ** 2, sr=SR)
    ry = librosa.feature.rms(S=S, frame_length=1024)[0]
    rv = librosa.feature.rms(y=v, frame_length=1024, hop_length=H)[0][:m]; ra = librosa.feature.rms(y=a, frame_length=1024, hop_length=H)[0][:m]
    rel = 20 * np.log10(rv + 1e-6) - 20 * np.log10(ra + 1e-6)
    py = os.path.join(DIRA, 'voz2', pid + '_pyin.npy')
    if os.path.exists(py):
        f0, vp = np.load(py); tp = np.arange(len(vp)) * 256 / 11025
        canto = np.interp(ft, tp, ((vp > 0.6) & (f0 > 0)).astype(float))
    else: canto = None
    # rasgos por tiempo (golpe)
    Fm, Fc, Fe, Fv = [], [], [], []
    for i in range(nb):
        t0 = T[i]; t1 = T[i + 1] if i + 1 < nb else T[i] + (T[i] - T[i - 1])
        k = (ft >= t0) & (ft < t1)
        if not k.any(): k = np.zeros(m, bool); k[min(m - 1, int(t0 * SR / H))] = True
        Fm.append(mf[:, k].mean(1)); c = ch[:, k].mean(1); Fc.append(c / (np.linalg.norm(c) + 1e-9)); Fe.append(20 * np.log10(ry[k].mean() + 1e-9))
        vz = float((rel[k] > -15).mean());
        if canto is not None: vz = 0.5 * vz + 0.5 * float(min(1, canto[k].mean() * 2.5))
        Fv.append(vz)
    Fm = np.array(Fm); Fm = (Fm - Fm.mean(0)) / (Fm.std(0) + 1e-9); Fc = np.array(Fc); Fe = np.array(Fe); Fv = np.array(Fv)
    nt, ne, nc, nv = np.zeros(nb), np.zeros(nb), np.zeros(nb), np.zeros(nb)
    for i in range(W, nb - W):
        nt[i] = np.linalg.norm(Fm[i:i + W].mean(0) - Fm[i - W:i].mean(0))
        ne[i] = abs(Fe[i:i + W].mean() - Fe[i - W:i].mean())
        c1 = Fc[i:i + W].mean(0); c0 = Fc[i - W:i].mean(0); nc[i] = 1 - float(c1 @ c0 / (np.linalg.norm(c1) * np.linalg.norm(c0) + 1e-9))
        nv[i] = abs(Fv[i:i + W].mean() - Fv[i - W:i].mean())
    hay_voz = float((Fv > 0.5).mean())
    Nn = np.clip(z(nt), 0, None) + np.clip(z(ne), 0, None) + 0.5 * np.clip(z(nc), 0, None)   # sin la voz
    N = Nn + (np.clip(z(nv), 0, None) if hay_voz > 0.08 else 0)   # sin voz principal en la pista, la voz separada no cuenta
    # la cuenta (sin musica) no cuenta: los picos empiezan 2 compases despues de que parte la musica
    pk = [i for i in range(4 * p['cuenta'] + W, nb - W) if N[i] == N[max(0, i - 4):i + 5].max() and N[i] > 0]
    CLARO, GRANDE = 1.8, 3.5
    # cambios de luz: golpe de cada cambio del programa
    g0 = 4 * p['cuenta']; luz = []
    for c in p['c']:
        d = c[2]; gi = (d['g'] - 1) if d.get('g') else int(np.argmin(np.abs(T - (o + g[g0] + c[0] + 0.05))))
        luz.append((gi, d.get('p'), d.get('parte', ''), c[1], d.get('cp'), d.get('fu', '')))
    princ = [x for x in luz if x[1] not in ('golpe', 'redoble', 'corte', 'suave')]
    cote = any('marca de Cote' in x[5] for x in luz)
    fa, fb, fc = [], [], []
    nomed = 0
    for k, (gi, pp, nom, can, cp, fu) in enumerate(princ):
        if gi < W or gi >= nb - W: continue
        # con partes de menos de 2 compases a un lado (cambios compas a compas) la novedad de 8 tiempos no alcanza a medir
        if (k > 0 and gi - princ[k - 1][0] < W) or (k + 1 < len(princ) and princ[k + 1][0] - gi < W): nomed += 1; continue
        # la misma parte que sigue despues de un golpe (acento de la banda) no es un cambio de luz
        prev = [x for x in luz if x[0] < gi]
        if k > 0 and pp == princ[k - 1][1] and prev and prev[-1][1] == 'golpe': continue
        best = max(N[max(0, gi - 4):gi + 5]); near = [j for j in pk if N[j] >= CLARO]
        if best < CLARO:
            dist = min((abs(j - gi) for j in near), default=999)
            fa.append((gi, can, cp, nom, best, dist))
    for j in pk:
        # grande y no solo una frase de la voz (una frase que entra o sale dentro de una estrofa no es un cambio de parte)
        if N[j] >= GRANDE and Nn[j] >= CLARO and not any(abs(gi - j) <= 4 for gi, *_ in luz):
            why = max((('timbre', z(nt)[j]), ('energía', z(ne)[j]), ('voz', z(nv)[j]), ('armonía', 0.5 * z(nc)[j])), key=lambda q: q[1])[0]
            # en que parte cae
            prev = [x for x in luz if x[0] <= j]; can = prev[-1][3] if prev else luz[0][3]; parte = prev[-1][2] if prev else ''
            dv = 'entra la voz' if Fv[j:j + W].mean() > Fv[j - W:j].mean() + 0.3 else ('sale la voz' if Fv[j - W:j].mean() > Fv[j:j + W].mean() + 0.3 else '')
            de = Fe[j:j + W].mean() - Fe[j - W:j].mean()
            fb.append((j, can, parte, N[j], why, dv, de))
    for k, (gi, pp, nom, can, cp, fu) in enumerate(princ):
        fin = princ[k + 1][0] if k + 1 < len(princ) else nb
        if fin - gi < 8 or hay_voz <= 0.08: continue
        vz = float(Fv[gi:fin].mean())
        lab = (nom or '').lower()
        if pp == 'coro' and vz < 0.15: fc.append((gi, can, cp, nom, vz, 'coro sin voz'))
        if (pp in SIN_CANTO or any(w in lab for w in ('solo', 'instrumental', 'riff'))) and vz > 0.5: fc.append((gi, can, cp, nom, vz, 'parte sin canto con voz principal'))
    # informe
    out.append('== %s (%s) · %s · golpe 1 en %.3f s del audio · %d cambios de luz revisados (%d a menos de 2 compases de otro: no se miden en (a))%s' % (pid, p['t'], 'marcas de Cote: solo se informa' if cote else 'programa de Code 4: se corrige', o, len(princ), nomed,
               '' if hay_voz > 0.08 else ' · OJO: en esta pista casi no hay voz principal (la banda canta en vivo): (c) no se puede revisar con este audio'))
    # minuto del reloj del simulador: desde que parte la musica (despues de la cuenta)
    def donde(gi, can): return 'canción %d%s, %s, golpe %d' % (can, (' ' + NOMBRES[can]) if can in NOMBRES else '', mmss(T[gi] - o - g[g0]), gi + 1)
    out.append('  (a) cambios de luz sin cambio musical claro a menos de 1 compás: %d' % len(fa))
    for gi, can, cp, nom, best, dist in fa: out.append('      - %s: «%s»%s (novedad %.1f; el cambio claro más cercano está a %s)' % (donde(gi, can), nom, (' compás %d' % cp) if cp else '', best, ('%d tiempos' % dist) if dist < 999 else '—'))
    out.append('  (b) cambios musicales grandes sin cambio de luz a menos de 1 compás: %d' % len(fb))
    for j, can, parte, nv_, why, dv, de in fb: out.append('      - %s, dentro de «%s»: cambia %s%s%s (novedad %.1f)' % (donde(j, can), parte, why, (', ' + dv) if dv else '', ', energía %+.0f dB' % de if abs(de) >= 3 else '', nv_))
    out.append('  (c) partes con el nombre cambiado (coro sin voz, o instrumental con voz): %d' % len(fc))
    for gi, can, cp, nom, vz, que in fc: out.append('      - %s: «%s»: %s (voz en el %.0f%% de la parte)' % (donde(gi, can), nom, que, 100 * vz))
    resumen.append((pid, len(princ), len(fa), len(fb), len(fc), cote))
    print('\n'.join(out[-(4 + len(fa) + len(fb) + len(fc)):]), flush=True)
cab = ['CHEQUEO DEL PROGRAMA CONTRA EL AUDIO (Code 4, 7 dic; alinear/chequeo_audio.py)',
       'Golpe a golpe con la grilla del click: cuánto cambia la música entre los 8 tiempos de antes y los 8 de después (timbre, energía,',
       'armonía y voz separada). Cambio claro: novedad >= 1,8; grande: >= 3,5 (y no solo una frase de la voz). En las pistas con marcas',
       'de Cote solo se informa. El minuto es el del reloj del simulador (desde que parte la música, después de la cuenta) y el golpe',
       'se cuenta desde el primer golpe del click (como el motor).', '',
       'RESUMEN: pista · cambios de luz revisados · (a) · (b) · (c)']
for pid, n_, a_, b_, c_, cote in resumen: cab.append('  %-5s %3d cambios · (a) %d · (b) %d · (c) %d%s' % (pid, n_, a_, b_, c_, '' if cote else '  (programa de Code 4)'))
NOTAS = ['', 'NOTAS DE CODE 4 (revisado a mano, 7 dic)',
  '- Sexo: lo que queda en (b) es dentro de una parte: la voz entra en el 18 (la estrofa parte con la banda en el 17), el bajo baja un',
  '  poco en el 80 dentro del solo y los acordes cambian cada 2 compases dentro de los coros 3 y final. No son cambios de parte.',
  '- DSB: la pista no trae la voz principal (la banda canta en vivo). El interludio del 25 va donde vuelve igual la figura del piano',
  '  de la intro (25-29 = 1-5); la estrofa 3 en el 61 va por el tema original (en la pista no cambia nada: la voz va en vivo); el',
  '  pre-coro 2 en el 77 repite el pre-coro 1 (77-92 = 41-56), aunque su cambio de energía es suave.',
  '- Pistas de Cote: (a) en Mix 1 y Mix 2 es esperable (no traen la voz principal y la banda pone lo que falta). En (c), un «solo»',
  '  o «riff» con voz puede ser un sintetizador o una guitarra con talkbox que la separación confunde con voz (Just Can\'t Get',
  '  Enough, Livin\' on a Prayer). Lo que más llama la atención: Mix 4, Te vi en un tren: la música sube 7 dB en el 1:23.7 y la luz',
  '  sigue en «Comienzo suave» hasta su primera marca («Pre-coro 1», 1:29.8); Lamento boliviano: «Coro 1» y «Coro 2» casi sin voz; Mix 3, Livin\' on a Prayer, 14:21.9: cambio muy',
  '  grande dentro de «Pre-coro 7»; Just Can\'t Get Enough, 2:09 a 2:17: tres cambios grandes dentro de «Puente 3».']
open(os.path.join(EV, 'chequeo-audio.txt'), 'w', encoding='utf8').write('\n'.join(cab + [''] + out + NOTAS) + '\n')
