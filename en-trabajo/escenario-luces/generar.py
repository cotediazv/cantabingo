# Escenario base de Mercado Kennedy para la suite de luces de Code 4 (Code 2, 29 nov).
# Dibujo «a plena luz» (colores y volumen reales): el motor de Code 4 lo multiplica por su mapa de luz.
# Lienzo 1472x632, proporciones de en-trabajo/referencia-escenario/LEEME.md (rama code0/referencia-escenario).
# Uso: python3 generar.py > escenario.svg
import random
R = random.Random(7)
W, H = 1472, 632
F = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
o = []
p = o.append

p(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
p('''<defs>
<linearGradient id="gFondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2733"/><stop offset=".7" stop-color="#3a3440"/><stop offset="1" stop-color="#2a2530"/></linearGradient>
<linearGradient id="gMuro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3c33"/><stop offset="1" stop-color="#5a4a3e"/></linearGradient>
<linearGradient id="gListA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d2a476"/><stop offset=".5" stop-color="#b8875a"/><stop offset="1" stop-color="#8f6640"/></linearGradient>
<linearGradient id="gListB" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c79a6c"/><stop offset=".5" stop-color="#a87a4f"/><stop offset="1" stop-color="#7f5a38"/></linearGradient>
<linearGradient id="gCol" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5fb0d1"/><stop offset=".45" stop-color="#9ad6ec"/><stop offset="1" stop-color="#4a98bb"/></linearGradient>
<linearGradient id="gColFondo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6f8c"/><stop offset="1" stop-color="#245a72"/></linearGradient>
<linearGradient id="gCuerda" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cdbb98"/><stop offset=".5" stop-color="#efe3c8"/><stop offset="1" stop-color="#b9a582"/></linearGradient>
<linearGradient id="gPiso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3f3a"/><stop offset="1" stop-color="#2e2724"/></linearGradient>
<linearGradient id="gLed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d3a7a"/><stop offset=".55" stop-color="#3b2370"/><stop offset="1" stop-color="#5a1f5e"/></linearGradient>
<linearGradient id="gTv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#173560"/><stop offset="1" stop-color="#2d1d55"/></linearGradient>
<linearGradient id="gVert" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16244a"/><stop offset="1" stop-color="#301a48"/></linearGradient>
<linearGradient id="gBrillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="gCaja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2c31"/><stop offset="1" stop-color="#17171a"/></linearGradient>
<linearGradient id="gTambor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a1f2a"/><stop offset=".5" stop-color="#c2384a"/><stop offset="1" stop-color="#7a1a24"/></linearGradient>
<radialGradient id="gPlatillo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f2d58a"/><stop offset="1" stop-color="#a97f2e"/></radialGradient>
<linearGradient id="gPersona" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6e0d8"/><stop offset="1" stop-color="#bdb5ab"/></linearGradient>
<linearGradient id="gTecho" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff6fb4" stop-opacity="0"/><stop offset=".1" stop-color="#ff6fb4"/><stop offset=".9" stop-color="#ff6fb4"/><stop offset="1" stop-color="#ff6fb4" stop-opacity="0"/></linearGradient>
<radialGradient id="gTechoHalo" cx=".5" cy="0" r=".7"><stop offset="0" stop-color="#ff6fb4" stop-opacity=".45"/><stop offset="1" stop-color="#ff6fb4" stop-opacity="0"/></radialGradient>
<clipPath id="cMuro"><rect x="330" y="50" width="920" height="452"/></clipPath>
</defs>''')

# fondo del local (detrás de todo)
p(f'<rect id="fondo" width="{W}" height="{H}" fill="url(#gFondo)"/>')

# pared de listones en diagonal (rombos / X)
p('<g id="pared"><rect x="330" y="50" width="920" height="452" fill="url(#gMuro)"/></g>')
p('<g id="listones" clip-path="url(#cMuro)">')
step = 58
for k in range(-12, 26):
    x0 = 330 + k * step
    # bajan a la derecha
    p(f'<path d="M{x0} 50 l460 460 l-13 0 l-460 -460z" fill="url(#gListA)"/>')
for k in range(-12, 26):
    x0 = 330 + k * step
    p(f'<path d="M{x0} 50 l-460 460 l13 0 l460 -460z" fill="url(#gListB)" opacity=".92"/>')
p('<rect x="330" y="50" width="920" height="452" fill="#000" opacity=".08"/></g>')

# línea rosada fija bajo el techo (luz del local)
p('<g id="linea-techo"><rect x="470" y="0" width="560" height="60" fill="url(#gTechoHalo)"/><rect x="500" y="14" width="500" height="5" rx="2" fill="url(#gTecho)"/></g>')

# cuerdas con nudos colgando del techo
p('<g id="cuerdas">')
x = 296
while x < 1180:
    largo = R.uniform(95, 190)
    dx = R.uniform(-6, 6)
    p(f'<path d="M{F(x)} 0 Q{F(x+dx)} {F(largo*.55)} {F(x+dx*.6)} {F(largo)}" stroke="url(#gCuerda)" stroke-width="3" fill="none"/>')
    p(f'<ellipse cx="{F(x+dx*.6)}" cy="{F(largo+5)}" rx="5" ry="6.5" fill="#e6d7b8"/><path d="M{F(x+dx*.6-2)} {F(largo+10)} l-1 9 M{F(x+dx*.6+2)} {F(largo+10)} l2 8" stroke="#d8c7a4" stroke-width="2"/>')
    x += R.uniform(18, 30)
p('</g>')

# pantalla LED apaisada (centro-izquierda), con contenido propio leve
p('''<g id="pantalla"><rect x="549" y="234" width="327" height="192" fill="#111114"/>
<rect x="555" y="240" width="315" height="180" fill="url(#gLed)"/>
<circle cx="640" cy="300" r="70" fill="#4fb0e6" opacity=".18"/><circle cx="800" cy="370" r="80" fill="#f4bf5a" opacity=".12"/>
<path d="M555 395 Q680 360 870 380 L870 420 L555 420z" fill="#f4bf5a" opacity=".1"/>
<rect x="555" y="240" width="315" height="180" fill="url(#gBrillo)"/></g>''')

def columna(idg, x0, x1):
    s = [f'<g id="{idg}"><rect x="{x0}" y="100" width="{x1-x0}" height="402" fill="url(#gColFondo)"/>']
    n = 9; w = (x1 - x0) / n
    for i in range(n):
        s.append(f'<rect x="{F(x0+i*w+2)}" y="100" width="{F(w-4)}" height="402" fill="url(#gCol)"/>')
    s.append(f'<rect x="{x0}" y="100" width="{x1-x0}" height="6" fill="#bfe6f4"/></g>')
    return ''.join(s)
p(columna('columna-izq', 130, 290))
p(columna('columna-der', 1230, 1410))

def vertical(idg, x0, y0, x1, y1):
    return (f'<g id="{idg}"><rect x="{x0-5}" y="{y0-5}" width="{x1-x0+10}" height="{y1-y0+10}" fill="#101013"/>'
            f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="url(#gVert)"/>'
            f'<rect x="{x0+12}" y="{y0+18}" width="{(x1-x0)*.6:.0f}" height="10" fill="#f4bf5a" opacity=".35"/>'
            f'<rect x="{x0+12}" y="{y0+36}" width="{(x1-x0)*.75:.0f}" height="6" fill="#e6e0d8" opacity=".22"/>'
            f'<rect x="{x0+12}" y="{y0+(y1-y0)*.45:.0f}" width="{(x1-x0)*.5:.0f}" height="{(y1-y0)*.25:.0f}" fill="#47b8e6" opacity=".2"/>'
            f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="url(#gBrillo)"/></g>')
p(vertical('pantalla-v-izq', 120, 170, 230, 380))
p(vertical('pantalla-v-der', 1235, 155, 1355, 370))

def tv(idg, x0, y0, x1, y1):
    return (f'<g id="{idg}"><rect x="{x0-4}" y="{y0-4}" width="{x1-x0+8}" height="{y1-y0+8}" fill="#0d0d10"/>'
            f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="url(#gTv)"/>'
            f'<circle cx="{x0+(x1-x0)*.3:.0f}" cy="{y0+(y1-y0)*.55:.0f}" r="{(y1-y0)*.35:.0f}" fill="#f4bf5a" opacity=".16"/>'
            f'<rect x="{x0+(x1-x0)*.55:.0f}" y="{y0+12}" width="{(x1-x0)*.35:.0f}" height="8" fill="#e6e0d8" opacity=".2"/>'
            f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="url(#gBrillo)"/></g>')
p(tv('tv-izq', 105, 385, 245, 470))
p(tv('tv-der', 1190, 380, 1410, 470))

# piso del escenario
p('<g id="piso"><rect x="0" y="470" width="1472" height="42" fill="url(#gPiso)"/><rect x="0" y="502" width="1472" height="10" fill="#1d1916"/><rect x="0" y="470" width="1472" height="2" fill="#6a5d55" opacity=".6"/></g>')

# teclados: atril en X y teclado con teclas
keys = ''.join(f'<rect x="{F(396+i*5.2)}" y="392" width="4.2" height="13" fill="#f1ede6"/>' for i in range(32))
blacks = ''.join(f'<rect x="{F(399+i*5.2)}" y="392" width="2.6" height="8" fill="#141414"/>' for i in range(31) if i % 7 not in (2, 6))
p(f'<g id="teclados"><path d="M410 500 L470 405 M470 500 L410 405 M500 500 L560 405 M560 500 L500 405" stroke="#2a2a2e" stroke-width="6"/>'
  f'<rect x="390" y="384" width="180" height="26" fill="#1c1c20"/>{keys}{blacks}<rect x="390" y="384" width="180" height="6" fill="#36363c"/>'
  f'<rect x="392" y="412" width="176" height="14" fill="#202024"/><path d="M398 418h164" stroke="#47b8e6" stroke-width="2" opacity=".5"/></g>')

# batería (atrás, al centro, un poco a la derecha de quien canta)
p('<g id="bateria">'
  '<ellipse cx="878" cy="444" rx="44" ry="44" fill="url(#gTambor)"/><ellipse cx="878" cy="444" rx="30" ry="30" fill="#e9e2d6"/><ellipse cx="878" cy="444" rx="44" ry="44" fill="none" stroke="#c9c9cf" stroke-width="3"/>'
  '<rect x="836" y="398" width="36" height="22" rx="4" fill="url(#gTambor)"/><ellipse cx="854" cy="398" rx="18" ry="5" fill="#ece6dc"/>'
  '<rect x="884" y="396" width="40" height="24" rx="4" fill="url(#gTambor)"/><ellipse cx="904" cy="396" rx="20" ry="5" fill="#ece6dc"/>'
  '<rect x="924" y="440" width="38" height="44" rx="4" fill="url(#gTambor)"/><ellipse cx="943" cy="440" rx="19" ry="6" fill="#ece6dc"/>'
  '<path d="M810 500 V392 M948 500 V380 M920 500 L940 488" stroke="#b9b9c0" stroke-width="3"/>'
  '<ellipse cx="810" cy="390" rx="26" ry="5" fill="url(#gPlatillo)"/><ellipse cx="948" cy="378" rx="30" ry="6" fill="url(#gPlatillo)"/><ellipse cx="822" cy="420" rx="18" ry="4" fill="url(#gPlatillo)"/>'
  '</g>')

# puesto del DJ: persona de pie (silueta genérica) tras cajones negros
p('<g id="dj"><ellipse cx="1046" cy="330" rx="17" ry="20" fill="url(#gPersona)"/><path d="M1028 330 Q1028 306 1046 306 Q1064 306 1064 330" stroke="#2a2a30" stroke-width="4" fill="none"/><rect x="1024" y="324" width="8" height="14" rx="3" fill="#2a2a30"/><rect x="1060" y="324" width="8" height="14" rx="3" fill="#2a2a30"/>'
  '<path d="M1012 400 Q1014 356 1046 352 Q1078 356 1080 400z" fill="url(#gPersona)"/>'
  '<rect x="992" y="388" width="112" height="16" fill="#3a3a40"/><rect x="1000" y="380" width="44" height="9" fill="#55555c"/><rect x="1050" y="380" width="44" height="9" fill="#55555c"/>'
  '<rect x="990" y="404" width="116" height="96" fill="url(#gCaja)"/>'
  '<path d="M990 404h116M990 452h116M1048 404v96" stroke="#7d7d84" stroke-width="3"/>'
  '<rect x="996" y="410" width="10" height="10" fill="#9a9aa2"/><rect x="1090" y="410" width="10" height="10" fill="#9a9aa2"/><rect x="996" y="484" width="10" height="10" fill="#9a9aa2"/><rect x="1090" y="484" width="10" height="10" fill="#9a9aa2"/></g>')

# quien canta: silueta genérica clara (grupo aparte, va encima): de pie, micrófono en la mano
p('<g id="cantante">'
  '<path d="M717 492 L708 632 L730 632 L734 500z M747 492 L740 500 L742 632 L764 632z" fill="#b3aba1"/>'
  '<path d="M732 368 Q706 370 698 384 Q692 398 696 430 L706 470 Q704 486 710 500 L758 500 Q764 486 760 470 L770 430 Q774 398 768 384 Q760 370 732 368z" fill="url(#gPersona)"/>'
  '<path d="M766 388 Q782 420 780 462" stroke="#d6cfc6" stroke-width="15" stroke-linecap="round" fill="none"/>'
  '<path d="M700 390 Q684 418 692 440 Q702 428 718 380" stroke="#d6cfc6" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
  '<rect x="725" y="356" width="14" height="16" fill="#d9d2c9"/>'
  '<ellipse cx="732" cy="338" rx="21" ry="25" fill="url(#gPersona)"/>'
  '<path d="M712 330 Q716 308 734 310 Q752 310 754 332 Q744 318 732 318 Q718 318 712 330z" fill="#9c948a"/>'
  '<path d="M717 377 L726 360" stroke="#2a2a2e" stroke-width="5" stroke-linecap="round"/><ellipse cx="727" cy="357" rx="5" ry="6" fill="#3a3a40"/>'
  '</g>')

# público sentado (siluetas), grupo aparte, encima
p('<g id="publico" fill="#141218">')
for fila, (y, esc, n) in enumerate([(548, .85, 26), (590, 1.0, 21)]):
    xs = [ (i + R.uniform(-.25, .25)) * W / n + W / n / 2 for i in range(n)]
    for x0 in xs:
        s = esc * R.uniform(.9, 1.1)
        p(f'<ellipse cx="{F(x0)}" cy="{F(y)}" rx="{F(17*s)}" ry="{F(21*s)}"/>'
          f'<path d="M{F(x0-44*s)} {H} Q{F(x0-40*s)} {F(y+24*s)} {F(x0)} {F(y+22*s)} Q{F(x0+40*s)} {F(y+24*s)} {F(x0+44*s)} {H}z"/>')
p('</g>')
p('</svg>')
print(''.join(o))
