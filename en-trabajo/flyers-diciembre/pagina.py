# Página para la media manager con los flyers de diciembre (Code 2, 30 nov, pedido de Cote por Code 0:
# «Necesito una carpeta que no sea zip… para que la media manager encuentre toda la info necesaria en un solo lugar»).
# Arma public/flyers/2026-12/: index.html, los 48 JPG completos y miniaturas livianas en mini/. Solo flyers terminados.
# Uso (desde esta carpeta): python3 pagina.py
import json, os, re, shutil, html, zipfile
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(AQUI, '..', '..', 'public', 'flyers', '2026-12')
os.makedirs(os.path.join(DEST, 'mini'), exist_ok=True)
J = json.load(open(os.path.join(AQUI, 'jobs-final.json')))
# flyers que no salen de flyer.html pero van en la página (Noche de juegos, 1 dic)
J += json.load(open(os.path.join(AQUI, 'jobs-pagina-extra.json')))
LOC = [('kennedy', 'mercado-kennedy', 'Mercado Kennedy', '#7350c8'), ('frida', 'frida-kahlo', 'Frida Kahlo', '#e0338f'), ('tobalaba', 'tobalaba', 'Tobalaba', '#e5413a')]
LUGAR = {'kennedy': '4.º piso · Parque Arauco · Edificio Oriente', 'frida': 'Qinto · Cenco Costanera', 'tobalaba': 'Espacio Gastronómico · Mallplaza Tobalaba'}
e = html.escape
def kb(p): return f'{os.path.getsize(p) / 1024 / 1024:.1f} MB' if os.path.getsize(p) > 1024 * 1024 else f'{os.path.getsize(p) // 1024} KB'
sec = []
for l, slug, nom, col in LOC:
    tarjetas = []
    # la cartelera del mes, arriba de todo (orden de Code 0, 1 dic: «mete las 3 carteleras en la página… arriba de cada local»)
    LOCF = {'kennedy': 'kennedy', 'frida': 'frida', 'tobalaba': 'tobalaba'}
    imgs = []
    for fmt, etiqueta, medida, ancho in (('post', 'Publicación', '2160 × 2700', 360), ('historia', 'Historia', '2160 × 3840', 300)):
        archivo = f'2026-12_{slug}_cartelera_{fmt}.jpg'
        shutil.copy(os.path.join(AQUI, 'cartelera-fotos', f'cartelera-{LOCF[l]}-{fmt}.jpg'), os.path.join(DEST, archivo))
        im = Image.open(os.path.join(DEST, archivo)); im.thumbnail((ancho, 10000))
        im.save(os.path.join(DEST, 'mini', archivo), quality=78, optimize=True, progressive=True)
        imgs.append(f'''<figure class="f-{fmt}"><a class="ver" href="{archivo}"><img src="mini/{archivo}" alt="{e(etiqueta)}: Cartelera de diciembre, {e(nom)}" loading="lazy" width="{im.width}" height="{im.height}"></a>
<figcaption><span>{etiqueta}<small>{medida} · {kb(os.path.join(DEST, archivo))}</small></span><a class="bajar" href="{archivo}" download="{archivo}">Descargar</a></figcaption></figure>''')
    cartelera = f'''<article class="show cartelera">
<header><p class="fecha">Todo diciembre</p><h3>Cartelera de diciembre</h3></header>
<div class="imgs">{''.join(imgs)}</div></article>'''
    # la «Tarde de juegos» entra con su diseño nuevo (tarde-de-juegos/cuatro-domingos/, aprobado por Code 0 el 1 dic)
    for j in sorted([j for j in J if j['q']['l'] == l], key=lambda j: (j['name'][:10], 'noche-de-juegos' in j['name'], j['name'])):
        q = j['q']; n = j['name']
        fecha = re.sub(r'</?b>', '', q['fecha']).replace(' · ', ' de ').lower()
        fecha = fecha[0].upper() + fecha[1:]
        fecha = re.sub(r' 0(\d) ', r' \1 ', fecha)
        if q.get('fechaPagina'): fecha = q['fechaPagina']  # un solo flyer para varias fechas (Piano Man, pedido de Cote)
        imgs = []
        for fmt, etiqueta, medida, ancho in (('post', 'Publicación', '2160 × 2700', 360), ('historia', 'Historia', '2160 × 3840', 300)):
            archivo = f'{n}_{fmt}.jpg'
            shutil.copy(os.path.join(AQUI, 'salida', archivo), os.path.join(DEST, archivo))
            im = Image.open(os.path.join(DEST, archivo)); im.thumbnail((ancho, 10000))
            im.save(os.path.join(DEST, 'mini', archivo), quality=78, optimize=True, progressive=True)
            imgs.append(f'''<figure class="f-{fmt}"><a class="ver" href="{archivo}"><img src="mini/{archivo}" alt="{e(etiqueta)}: {e(q['titulo'])}, {e(fecha)}" loading="lazy" width="{im.width}" height="{im.height}"></a>
<figcaption><span>{etiqueta}<small>{medida} · {kb(os.path.join(DEST, archivo))}</small></span><a class="bajar" href="{archivo}" download="{archivo}">Descargar</a></figcaption></figure>''')
        horas = ''.join(f'<li><b>{e(t)}</b>{e(k.replace("|", " "))}</li>' for t, k in (x.split('=') for x in q['horas'].split(';') if x))
        tarjetas.append(f'''<article class="show">
<header><p class="fecha">{e(fecha)}</p>{f'<p class="antes">{e(q["antes"])}</p>' if q.get('antes') else ''}<h3>{e(q['titulo'])}</h3>{f'<p class="mas">{e(q["mas"])}</p>' if q.get('mas') else ''}
<ul class="horas">{horas}</ul></header>
<div class="imgs">{''.join(imgs)}</div></article>''')
    # todos los flyers del local en un ZIP (pedido de Cote, 30 nov: «descargar todos sus flyers con un solo botón»)
    # solo las publicaciones (Cote, 1 dic: «al descargar, necesita solo los de publicacion»); las historias van una por una
    archivos = sorted(f for f in os.listdir(DEST) if f.endswith('_post.jpg') and f'_{slug}_' in f and '_cartelera_' not in f)
    archivos = [f'2026-12_{slug}_cartelera_post.jpg'] + archivos  # la cartelera primero
    zipn = f'flyers-diciembre-{slug}.zip'
    with zipfile.ZipFile(os.path.join(DEST, zipn), 'w', zipfile.ZIP_STORED) as z:
        for f in archivos: z.write(os.path.join(DEST, f), f)
    peso = f"{os.path.getsize(os.path.join(DEST, zipn)) / 1024 / 1024:.1f}".replace('.', ',')
    todo = (f'''<div class="todo" data-n="{len(archivos)}" data-local="{e(nom)}" data-archivos="{e(json.dumps(archivos))}">'''
            f'''<a class="bajar-todo" href="{zipn}" download="{zipn}">Descargar todo {e(nom)}</a><div class="partes"></div>'''
            f'''<p class="info">{len(archivos)} imágenes · {peso} MB</p>'''
            f'''<p class="ayuda">En el iPhone: toca el botón y elige «Guardar {len(archivos)} imágenes». En computador se descarga un archivo ZIP. Son solo las publicaciones; cada historia tiene su propio «Descargar».</p></div>''')
    sec.append(f'''<section id="{slug}" style="--c:{col}"><h2>{nom}<small>{e(LUGAR[l])} · cartelera y {len(tarjetas)} flyers</small></h2>{todo}{cartelera}{''.join(tarjetas)}</section>''')
# debajo de cada botón, quién los descarga (Cote, 1 dic: «Abajo le pones de los de publicacion LIZA y a los de historia Carla»)
# todas las publicaciones y todas las historias de los 3 locales de una vez (Cote, 1 dic: «Poner un boton para descargar
# todos los flyers de publicacion de los 3 locales de una y otro para historias de una»); mismo funcionamiento que «Descargar todo»
def caja_todos(fmt, rotulo, zipn, quien):
    archivos = []
    for _, slug, _, _ in LOC:
        archivos += [f'2026-12_{slug}_cartelera_{fmt}.jpg'] + sorted(f for f in os.listdir(DEST) if f.endswith(f'_{fmt}.jpg') and f'_{slug}_' in f and '_cartelera_' not in f)
    with zipfile.ZipFile(os.path.join(DEST, zipn), 'w', zipfile.ZIP_STORED) as z:
        for f in archivos: z.write(os.path.join(DEST, f), f)
    peso = f"{os.path.getsize(os.path.join(DEST, zipn)) / 1024 / 1024:.1f}".replace('.', ',')
    return (f'''<div class="todo" style="--c:#f4bf5a" data-n="{len(archivos)}" data-archivos="{e(json.dumps(archivos))}">'''
            f'''<a class="bajar-todo" href="{zipn}" download="{zipn}">{rotulo}</a><div class="partes"></div><p class="quien">{quien}</p>'''
            f'''<p class="info">{len(archivos)} imágenes · {peso} MB</p></div>''')
todos = (caja_todos('post', 'Descargar todas las publicaciones (3 locales)', 'flyers-diciembre-publicaciones.zip', 'LIZA')
         + caja_todos('historia', 'Descargar todas las historias (3 locales)', 'flyers-diciembre-historias.zip', 'Carla')
         + '<p class="ayuda-todos">En el iPhone: toca el botón y elige «Guardar N imágenes». En computador se descarga un archivo ZIP.</p>')
pagina = f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Flyers de diciembre 2026 · KRB Stage</title>
<style>
:root{{--noche:#0c0b12;--tarima:#15131e;--tarima2:#1c1828;--linea:#2a2636;--texto:#f3eee6;--tenue:#a59fb0;--foco:#f4bf5a;--tinta:#1a1407;
  --disp:"Big Shoulders Display",Impact,"Arial Narrow",sans-serif;--txt:Manrope,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;--mono:"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace}}
*{{box-sizing:border-box}}
html{{scroll-behavior:smooth}}
body{{margin:0;background:var(--noche);color:var(--texto);font-family:var(--txt);line-height:1.4;padding:28px 16px 64px}}
main{{max-width:1080px;margin:0 auto}}
h1{{font-family:var(--disp);font-weight:900;text-transform:uppercase;font-size:44px;line-height:1;margin:0;letter-spacing:.01em}}
h1 b{{color:var(--foco)}}
.intro{{color:var(--tenue);margin:10px 0 0;font-size:15px}}
nav{{position:sticky;top:0;z-index:2;display:flex;gap:8px;margin:20px -16px 0;padding:10px 16px;background:rgba(12,11,18,.94)}}
nav a{{flex:1;text-align:center;text-decoration:none;font-family:var(--mono);font-weight:700;font-size:13px;letter-spacing:.12em;text-transform:uppercase;padding:12px 6px;color:var(--tinta);background:var(--c)}}
#mercado-kennedy .bajar-todo,nav a[href="#mercado-kennedy"]{{color:#fff}} /* letra blanca sobre el morado de Kennedy (Cote por Code 0, 14 dic) */
nav a:focus-visible,.bajar:focus-visible,.ver:focus-visible{{outline:3px solid var(--foco);outline-offset:2px}}
section{{margin-top:34px;scroll-margin-top:72px}}
h2{{font-family:var(--disp);font-weight:900;text-transform:uppercase;font-size:34px;line-height:1;margin:0 0 14px;padding-bottom:10px;border-bottom:3px solid var(--c)}}
h2 small{{display:block;font-family:var(--mono);font-weight:500;font-size:13px;letter-spacing:.1em;color:var(--tenue);margin-top:8px}}
.show{{background:var(--tarima);border-top:4px solid var(--c);margin-top:16px;padding:18px}}
.cartelera{{border-top-color:#f4bf5a}}
.fecha{{margin:0;font-family:var(--mono);font-size:14px;letter-spacing:.12em;text-transform:uppercase;color:var(--foco)}}
.antes{{margin:10px 0 0;font-family:var(--mono);font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:var(--tenue)}}
h3{{margin:2px 0 0;font-family:var(--disp);font-weight:900;text-transform:uppercase;font-size:40px;line-height:.95}}
.mas{{margin:4px 0 0;font-family:var(--disp);font-weight:800;text-transform:uppercase;font-size:22px;color:var(--foco)}}
.horas{{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px}}
.horas li{{background:var(--tarima2);border-left:3px solid var(--linea);padding:6px 10px;font-size:13px;color:var(--tenue)}}
.horas b{{color:var(--texto);font-family:var(--mono);margin-right:8px}}
.imgs{{display:flex;gap:14px;margin-top:16px;align-items:flex-end}}
figure{{margin:0;min-width:0}}
.f-post{{flex:360}}.f-historia{{flex:253}}
.ver{{display:block}}
figure img{{display:block;width:100%;height:auto;background:#000}}
figcaption{{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap}}
figcaption span{{font-weight:700;font-size:14px}}
figcaption small{{display:block;font-weight:400;font-size:12px;color:var(--tenue);font-family:var(--mono)}}
.bajar{{display:inline-block;text-decoration:none;background:var(--foco);color:var(--tinta);font-weight:800;font-size:14px;padding:10px 14px}}
.todo{{margin-top:4px}}
.bajar-todo{{display:inline-block;text-decoration:none;background:var(--c);color:var(--tinta);font-family:var(--disp);font-weight:900;font-size:24px;letter-spacing:.03em;text-transform:uppercase;padding:14px 28px 12px}}
.bajar-todo:focus-visible{{outline:3px solid var(--foco);outline-offset:2px}}
.todo p{{margin:6px 0 0;font-family:var(--mono);font-size:13px;color:var(--tenue)}}
.todo .ayuda{{font-family:var(--txt);font-size:13px;margin-top:4px}}
.bajar-todo.cargando{{opacity:.8}}
.bajar-todo.listo{{background:#4fd08b}}
.partes{{display:flex;gap:8px}}
.partes a{{flex:1;margin-top:8px;text-align:center;text-decoration:none;background:#4fd08b;color:var(--tinta);font-weight:800;font-size:15px;padding:12px 8px}}
.todos{{margin:22px 0 6px;display:flex;flex-direction:column;gap:14px}}.todos .bajar-todo{{font-size:21px}}.todo .quien{{margin:8px 0 0;font-family:var(--disp);font-weight:900;font-size:24px;letter-spacing:.03em;color:var(--texto)}}.ayuda-todos{{margin:0;font-size:13px;color:var(--tenue)}}
.pie{{margin-top:40px;color:var(--tenue);font-size:13px;text-align:center}}
@media (min-width:900px){{.show{{display:flex;gap:28px;align-items:flex-start}}.show header{{flex:1;min-width:0}}.imgs{{flex:none;width:600px;margin-top:0}}}}
@media (max-width:520px){{h1{{font-size:34px}}h3{{font-size:32px}}.show{{padding:14px}}.imgs{{gap:10px}}nav a{{font-size:11px;letter-spacing:.06em}}.bajar-todo{{display:block;text-align:center;font-size:21px}}.bajar{{width:100%;text-align:center}}}}
</style></head><body><main>
<h1>Flyers de <b>diciembre</b> 2026 · KRB Stage</h1>
<p class="intro">Publicación (1080 × 1350) e historia (1080 × 1920) de cada show. Toca «Descargar», o abre la imagen y mantenla apretada para guardarla.</p>
<nav>{''.join(f'<a href="#{s}" style="--c:{c}">{n}</a>' for _, s, n, c in LOC)}</nav>
<div class="todos">{todos}</div>
{''.join(sec)}
<p class="pie">KRB Stage · diciembre 2026</p>
</main>
<script>
/* «Descargar todo»: en el iPhone (y donde se pueda) prepara las imágenes y abre la hoja de compartir para «Guardar N imágenes»
   en Fotos, en dos toques (Safari solo abre la hoja dentro de un toque). Donde no se puede, el botón baja el ZIP como siempre.
   Si esto falla, los botones «Descargar» de cada imagen siguen igual. Sintaxis de 2019, sin dependencias. */
(function () {{
  var prueba;
  try {{ prueba = new File([new Blob(['x'], {{ type: 'image/jpeg' }})], 'x.jpg', {{ type: 'image/jpeg' }}); }} catch (e) {{ return; }}
  if (!navigator.share || !navigator.canShare || !navigator.canShare({{ files: [prueba] }})) return;
  Array.prototype.forEach.call(document.querySelectorAll('.todo'), function (caja) {{
    var boton = caja.querySelector('.bajar-todo'), partes = caja.querySelector('.partes');
    var nombres = JSON.parse(caja.getAttribute('data-archivos')), n = nombres.length, archivos = null, cargando = false;
    var texto0 = boton.textContent;
    function compartir(lista, el, despues) {{
      navigator.share({{ files: lista }}).then(function () {{ el.textContent = despues; }}).catch(function (err) {{
        if (err && err.name === 'AbortError') return;                       // la persona cerró la hoja: no pasa nada
        if (lista.length === n) dividir();                                   // demasiadas de una vez: en dos mitades
      }});
    }}
    function dividir() {{
      if (partes.childNodes.length) return;
      var m = Math.ceil(archivos.length / 2);
      [['Parte 1', archivos.slice(0, m)], ['Parte 2', archivos.slice(m)]].forEach(function (par) {{
        var sub = par[1];
        var a = document.createElement('a'); a.href = '#'; a.textContent = 'Guardar ' + par[0].toLowerCase() + ' (' + sub.length + ')';
        a.addEventListener('click', function (ev) {{ ev.preventDefault(); compartir(sub, a, par[0] + ' guardada ✓'); }});
        partes.appendChild(a);
      }});
      boton.textContent = 'Guárdalas en dos partes:';
    }}
    boton.addEventListener('click', function (ev) {{
      ev.preventDefault();
      if (archivos) {{ compartir(archivos, boton, 'Listo ✓ · volver a guardar las ' + n + ' imágenes'); return; }}
      if (cargando) return;
      cargando = true; boton.classList.add('cargando');
      var hechas = 0; boton.textContent = 'Preparando ' + n + ' imágenes… 0/' + n;
      Promise.all(nombres.map(function (nom) {{
        return fetch(nom).then(function (r) {{ if (!r.ok) throw new Error(nom); return r.blob(); }}).then(function (b) {{
          hechas++; boton.textContent = 'Preparando ' + n + ' imágenes… ' + hechas + '/' + n;
          return new File([b], nom, {{ type: 'image/jpeg' }});
        }});
      }})).then(function (lista) {{
        archivos = lista; cargando = false; boton.classList.remove('cargando'); boton.classList.add('listo');
        boton.textContent = 'Guardar las ' + n + ' imágenes en el teléfono';
      }}).catch(function () {{
        cargando = false; boton.classList.remove('cargando'); boton.textContent = texto0;
        location.href = boton.getAttribute('href');                          // si algo falla, el ZIP de respaldo
      }});
    }});
  }});
}})();
</script>
</body></html>
'''
open(os.path.join(DEST, 'index.html'), 'w').write(pagina)
print('listo', len(os.listdir(DEST)) - 2, 'flyers;', sum(os.path.getsize(os.path.join(DEST, 'mini', f)) for f in os.listdir(os.path.join(DEST, 'mini'))) // 1024, 'KB en miniaturas')
