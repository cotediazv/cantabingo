# Flyers de diciembre (Code 2, 30 nov, orden de Cote por Code 0: «Empezar con los flyers»).
# Lee la cartelera de diciembre de Programación y arma jobs.json para flyer.html (plantilla de noviembre).
# Sin fotos todavía: el lugar de la foto lleva el ícono del tipo de show. Nombres tal como la cartelera, sin lo que va
# entre paréntesis; «Doble de» / «Tributo a» cuando corresponde. Horas: las de la cartelera de cada local.
import json, re, sys, unicodedata
D = json.load(open(sys.argv[1]))
MES = 'Diciembre'
DIA = {'Jue': 'Jueves', 'Vie': 'Viernes', 'Sáb': 'Sábado', 'Dom': 'Domingo'}
LUGAR = {'MK': '4.º piso · <span>Parque Arauco</span> · Edificio Oriente',
         'TOB': 'Espacio Gastronómico · <span>Mallplaza Tobalaba</span>',
         'FRIDA': 'Qinto · <span>Cenco Costanera</span>'  # nombre del lugar según Cote (30 nov): «QINTO», sin «piso»}
LOC = {'MK': 'kennedy', 'TOB': 'tobalaba', 'FRIDA': 'frida'}
SLUG = {'MK': 'mercado-kennedy', 'TOB': 'tobalaba', 'FRIDA': 'frida-kahlo'}
def slug(s): return re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip('-')
jobs = []
for L in D['locales']:
    k = L['local']; loc = LOC[k]
    for x in L['dias']:
        c = re.sub(r'\s*\([^)]*\)', '', x['cartelera']).strip()   # sin lo que va entre paréntesis
        dd = x['fecha'][8:]; dia = DIA[x['dia']]
        juegos = bool(re.match(r'(bingo|noche de juegos)\s*\+\s*', c, re.I))
        c2 = re.sub(r'^(bingo|noche de juegos)\s*\+\s*', '', c, flags=re.I)
        q = {'l': loc, 'fecha': f'{dia} <b>{dd}</b> · {MES}', 'tipo': '', 'lugar': LUGAR[k], 'ajuste': 'icono'}
        m = re.match(r'(banda tributo a|tributo a|doble de)\s+(.+)', c2, re.I)
        if m:
            q['antes'] = m.group(1).capitalize(); q['titulo'] = m.group(2)
            ico = 'banda' if 'tributo' in m.group(1).lower() else 'micro'
            palabra = 'Tributo' if 'tributo' in m.group(1).lower() else 'Doble'
        elif re.search(r'piano man', c2, re.I):
            q['antes'] = 'Karaoke Night Show'; q['titulo'] = 'Piano Man'; ico = 'piano'; palabra = 'Piano'
        elif re.match(r'tarde de juegos', c2, re.I):
            q['antes'] = ''; q['titulo'] = 'Tarde de juegos'; ico = 'juegos'; palabra = ''
        else:
            q['antes'] = ''; q['titulo'] = c2; ico = 'banda' if re.search(r'rock', c2, re.I) else 'micro'; palabra = 'Show'
        if k == 'MK':
            if dia == 'Jueves':
                q['mas'] = '+ Noche de juegos'
                q['horas'] = f'19:00=Música;20:00=Previa;20:15=Noche de|juegos;21:00={palabra};22:00=Karaoke'
            elif dia == 'Viernes':
                q['horas'] = '19:00=Música;20:30=Previa;21:00=Piano;22:00=Karaoke'
            else:
                q['mas'] = '+ Karaoke'; q['horas'] = f'19:00=Música;20:30=Previa;21:00={palabra};22:00=Karaoke'
            q['dest'] = palabra
        elif k == 'TOB':
            q['antes'] = 'Viernes entretenidos · Noche de juegos'; q['mas'] = '+ Karaoke'
            q['horas'] = '18:30=Música;19:00=Previa;19:30=Noche de|juegos;20:15=Show;21:15=Karaoke'; q['dest'] = 'Show'
        else:  # Frida
            if dia == 'Domingo':
                q['horas'] = '13:30=Música;14:00=Tarde de|juegos'; q['dest'] = 'Tarde de|juegos'
            else:
                q['horas'] = '19:00=Música;19:30=Previa|en vivo;20:00=Karaoke;21:00=Dobles;22:00=Karaoke|y fiesta'; q['dest'] = 'Dobles'
        q['foto'] = f'iconos/{ico}-{loc}.svg'
        if not q.get('mas'): q['mas'] = ''
        jobs.append({'name': f"{x['fecha']}_{SLUG[k]}_{slug((q['antes'] + ' ' + q['titulo']) if q['antes'] and ('Doble' in q['antes'] or 'ributo' in q['antes']) else q['titulo'])}", 'q': q})
json.dump(jobs, open('jobs.json', 'w'), ensure_ascii=False, indent=1)
for j in jobs: print(j['name'], '|', j['q']['antes'], '|', j['q']['titulo'], '|', j['q']['mas'], '|', j['q']['horas'])
