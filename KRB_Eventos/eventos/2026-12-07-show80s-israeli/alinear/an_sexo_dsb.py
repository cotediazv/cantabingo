# Programa de Sexo y Don't Stop Believin' hecho por Code 4 (orden de Code 0, 7 dic: Cote no alcanza a marcarlas).
# Sin cuenta (3.2): la intro de luces parte con la musica, en el golpe 1 del click. Cada cambio va en el tiempo 1 de su compas,
# con su numero de golpe (el motor lo pone en ese golpe) y adelantado 50 ms en segundos (igual que las marcas de Cote).
# Las mismas reglas de las marcas de Cote: «Redoble» el compas antes de un cambio grande (persecucion que sube), remata con un
# golpe blanco de un tiempo en el 1 del compas nuevo y la parte entra en el tiempo 2; «Corte» donde la musica para.
# Estudio (sin subir ni bajar audio): voz separada con spleeter (2 pistas) del audio de cada pista, tono cantado (pyin),
# timbre y armonia por compas (agrupados en bloques de 2 compases), energia por banda y el orden del tema original.
# Uso: python3 an_sexo_dsb.py <carpeta con mus2/<pista>.f32 (musica a 22050 Hz, golpe 1 cerca de 0,05 s)>
# Escribe las dos pistas en ../programa.js (reemplaza su lista de cambios) y deja Sexo con cuenta 0.
import json, re, sys, os, numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); PROG = os.path.join(AQUI, '..', 'programa.js')
AUD = sys.argv[1] if len(sys.argv) > 1 else None
txt = open(PROG, encoding='utf8').read()
def grilla(pid): return np.array([int(v) for v in re.search(pid + r":\[([\d,]+)\]", txt).group(1).split(',')]) / 1000.0
FU = 'Code 4 (7 dic): '
# (compas, parte, nombre, ok, segun, extra). 'R:' antes de la parte = redoble el compas anterior (remate en el 1 y la parte en el 2);
# 'G:' = golpe blanco en el 1 (golpe de la banda) y la parte en el 2.
SEXO = [
  (1,   'intro',      'Intro (batería, sin bajo)', 1, 'sin voz; los 2 primeros compases sin graves (sin bombo ni bajo: 6 dB menos bajo los 120 Hz)'),
  (3,   'intro',      'Intro · entra el bajo', 1, 'entran el bombo y el bajo (el cambio de timbre más grande del tema)'),
  (9,   'intro',      'Intro 2 (la banda sube el tempo)', 1, 'figura nueva de 4 compases (9-12 se repite en 13-16) y el click pasa de 142 a 150'),
  (17,  'estrofa',    'Estrofa 1', 1, 'textura de estrofa (17-36 se repite en 45-64; 35-36 = 63-64); la voz entra en el 18'),
  (37,  'R:coro',     'Coro 1', 1, 'coro de 8 compases (37-44 se repite igual en 65-72); el compás 36 es de paso: redoble'),
  (45,  'estrofa',    'Estrofa 2', 1, 'repite la estrofa 1 (45-64 = 17-36, 28 compases después)'),
  (65,  'R:coro',     'Coro 2', 1, 'repite el coro 1; voz fuerte en el 65'),
  (77,  'R:interludio', 'Solo', 1, 'sin voz, textura que no se repite en el tema (77-90); en el 76 entra fuerte el bajo (compás de paso: redoble)'),
  (91,  'riff',       'Instrumental · estrobo', 1, 'sin voz, figura de 4 compases que se repite (91-106)'),
  (108, 'R:intro',    'Vuelve la intro', 1, 'compás 107 de paso (no se parece a nada); la intro vuelve del 108 al 115, sin voz'),
  (116, 'estrofa',    'Estrofa 3', 1, 'cambio grande justo en el 116 (textura de estrofa, 116-131); voz desde el 117'),
  (133, 'R:coro',     'Coro 3', 1, 'compás 132 de paso; coro con la voz más fuerte del tema (133-140 se repite en 149-156)'),
  (141, 'puente',     'Puente (antes del coro final)', 1, 'cambio grande en el 141: textura nueva (141-148), bajan los graves, con voz'),
  (149, 'R:final',    'Coro final arriba', 1, 'repite el coro 3 hasta el final'),
  ('g625', 'corte',   'Corte final (último golpe)', 1, 'último golpe de la música y después silencio'),
]
DSB = [
  (1,   'puente',     'Intro de piano', 1, 'original: piano solo, sin batería ni voz (1-8 vuelve en 25-29)'),
  (9,   'estrofa',    'Estrofa 1 · Just a small town girl', 1, 'original: 16 compases, la voz va en vivo (9-16 se repite en 17-24)'),
  (25,  'puente',     'Interludio (vuelve la figura del piano)', 1, 'la figura de la intro se repite igual (25-29 = 1-5); energía baja'),
  (33,  'estrofa',    'Estrofa 2 · A singer in a smoky room', 1, 'original: 8 compases (33-38 = 9-14)'),
  (41,  'R:precoro',  'Pre-coro 1 · Strangers waiting', 1, 'golpes de banda de 2 compases cada 4 (41, 45, 49, 53) y 2 compases bajos entre medio'),
  (43,  'puente',     'Pre-coro 1 · baja', 1, 'se van los golpes de banda: -5 dB (como Cote alterna pre-coro y puente)'),
  (45,  'G:precoro',  'Pre-coro 1 · golpes de banda', 1, 'vuelven los golpes de banda: +5 dB'),
  (47,  'puente',     'Pre-coro 1 · baja', 1, 'se van los golpes de banda: -5 dB'),
  (49,  'G:precoro',  'Pre-coro 1 · golpes de banda', 1, 'vuelven los golpes de banda: +4 dB'),
  (51,  'puente',     'Pre-coro 1 · baja', 1, 'se van los golpes de banda: -6 dB'),
  (53,  'G:precoro',  'Pre-coro 1 · golpes de banda', 1, 'vuelven los golpes de banda: +6 dB; después suben los platillos (55-56)'),
  (57,  'R:interludio', 'Interludio de guitarra', 1, 'cambio grande de timbre en el 57; antes se va el bajo y suben los platillos (55-56)'),
  (61,  'estrofa',    'Estrofa 3 · Working hard to get my fill', 1, 'original: 16 compases hasta el pre-coro (61-76); en la pista no cambia nada (la voz va en vivo)'),
  (77,  'R:precoro',  'Pre-coro 2 · Strangers waiting', 1, 'repite el pre-coro 1 desde el 77 (77-92 = 41-56): golpes de banda en 77, 81, 85, 89 y suben los platillos en 91-92; aquí la banda no baja entre los golpes (energía pareja), por eso sin «baja»'),
  (81,  'G:precoro',  'Pre-coro 2 · golpes de banda', 1, 'vuelven los golpes de banda (81 = 45)'),
  (85,  'G:precoro',  'Pre-coro 2 · golpes de banda', 1, 'vuelven los golpes de banda (85 = 49)'),
  (89,  'G:precoro',  'Pre-coro 2 · golpes de banda', 1, 'vuelven los golpes de banda (89 = 53); después suben los platillos (91-92)'),
  (93,  'R:interludio', 'Solo de guitarra', 1, 'sin voz; antes suben los platillos (91-92) como al final del pre-coro 1; empieza igual que el interludio (93 = 57)', {'guit': True}),
  (101, 'R:coro',     "Coro · Don't stop believin'", 1, 'original: el coro recién al final, en el 3:20; frases de 4 compases (101-108 se repite en 109-116)'),
  (109, 'final',      'Coro final arriba (hasta el fade)', 1, 'el coro se repite más fuerte (+2 dB) hasta que termina la pista'),
]
def cues(pid, plan):
    g = grilla(pid); seg = lambda k: round(g[k - 1] - 0.05, 3) if k > 1 else 0
    out = []
    for fila in plan:
        cp, p, nom, ok, segun = fila[:5]; extra = fila[5] if len(fila) > 5 else {}
        gk = int(cp[1:]) if isinstance(cp, str) else 4 * (cp - 1) + 1
        base = {'fu': FU + segun}
        if p.startswith('G:'):   # golpe blanco en el 1 y la parte en el 2 (golpe de la banda, sin redoble)
            p = p[2:]
            out.append([seg(gk), {'p': 'golpe', 'parte': 'Golpe de banda', 'cp': (gk - 1) // 4 + 1, 'tp': 1, 'ok': ok, 'fu': FU + 'golpe de la banda en el 1 del compás', 'g': gk}])
            d = dict({'p': p, 'parte': nom, 'ok': ok}, **base); d.update(extra); d['g'] = gk + 1; out.append([seg(gk + 1), d])
        elif p.startswith('R:'):
            p = p[2:]; r = gk - 4
            out.append([seg(r), {'p': 'redoble', 'parte': 'Redoble', 'cp': (r - 1) // 4 + 1, 'tp': 1, 'ok': ok, 'fu': FU + 'redoble antes del cambio grande', 'g': r}])
            out.append([seg(gk), {'p': 'golpe', 'parte': 'Golpe (remate del redoble)', 'fu': FU + 'remate del redoble en el 1 del compás', 'g': gk}])
            d = dict({'p': p, 'parte': nom, 'ok': ok}, **base); d.update(extra); d['g'] = gk + 1; out.append([seg(gk + 1), d])
        else:
            d = dict({'p': p, 'parte': nom, 'cp': (gk - 1) // 4 + 1, 'tp': (gk - 1) % 4 + 1, 'ok': ok}, **base); d.update(extra); d['g'] = gk; out.append([seg(gk), d])
    # energia de intro e interludio (como an_marcas.py): dB de la parte contra la parte mas fuerte de la cancion
    if AUD:
        y = np.fromfile(os.path.join(AUD, 'mus2', pid + '.f32'), dtype='<f4'); o = 0.05; pw = []
        for i, (s, d) in enumerate(out):
            z = out[i + 1][0] if i + 1 < len(out) else len(y) / 22050 - o
            a = y[int((s + o) * 22050):int((z + o) * 22050)]; pw.append(float((a ** 2).mean()) if len(a) else 1e-12)
        for i, (s, d) in enumerate(out):
            if d['p'] in ('intro', 'interludio'): d['e'] = round(10 * np.log10(max(pw[i], 1e-12) / max(pw)), 1)
    return out
def js(v):
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, np.integer)): return str(int(v))
    if isinstance(v, float): return ('%.3f' % v).rstrip('0').rstrip('.') if v != int(v) else str(int(v))
    return "'" + str(v).replace('\\', '\\\\').replace("'", "\\'") + "'"
ORD = ['p', 'parte', 'e', 'cp', 'tp', 'ok', 'fu', 'guit', 'g']
def linea(n, c):
    s, d = c; ks = [k for k in ORD if k in d] + [k for k in d if k not in ORD]
    return '[%s,%d,{%s}]' % (js(float(s)) if s else '0', n, ', '.join('%s:%s' % (k, js(d[k])) for k in ks))
def poner(pid, n, plan):
    global txt
    L = [linea(n, c) for c in cues(pid, plan)]
    cuerpo = ',\n'.join('    ' + ', '.join(L[i:i + 4]) for i in range(0, len(L), 4))
    m = re.search(r"(\{id:'%s'[^\n]*?c:\[\n)(.*?)(\]\, final:true\})" % pid, txt, re.S)
    if not m: raise SystemExit('no se encontro la pista ' + pid)
    txt = txt[:m.start(2)] + cuerpo + txt[m.end(2):]
    print(pid, len(L), 'cambios')
poner('sexo', 21, SEXO); poner('dsb', 23, DSB)
# Sexo sin cuenta (3.2): la musica y las luces parten en el golpe 1; el largo total no cambia (la cuenta pasa a ser parte de la cancion)
gs = grilla('sexo')
m = re.search(r"\{id:'sexo', t:'Sexo', bpm:([\d.]+), cuenta:(\d), dur:([\d.]+), audio:'sexo.mp3', off:([\d.]+),", txt)
if m and m.group(2) != '0':
    cu = int(m.group(2)); bpm = float(m.group(1)); d0 = float(m.group(3))
    dur = round(d0 + cu * 4 * 60 / bpm, 1); off = round(float(m.group(4)) - (gs[4 * cu] - gs[0]), 3)
    txt = txt[:m.start()] + "{id:'sexo', t:'Sexo', bpm:%s, cuenta:0, dur:%s, audio:'sexo.mp3', off:%s," % (m.group(1), dur, off) + txt[m.end():]
    print('sexo: cuenta 0, dur', dur, 'off', off)
open(PROG, 'w', encoding='utf8').write(txt)
