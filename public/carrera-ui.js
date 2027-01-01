// «El Gran Premio» (antes «La carrera de caballos») — VERSIÓN DE PRUEBA (pedido de Cote, 12 dic; reglas en carrera.js).
// Aquí: el panel del animador (#/carreractl), el tablero y la pantalla de pie, el GC de OBS y el celular.
// La pista (Cote, 12 dic): rectangular con las esquinas redondeadas, plana, pegada a todo el borde de la pantalla, con
// asfalto, pianos y meta a cuadros; 5 autos de Fórmula 1, uno por equipo (N°1 a N°5, cada uno con su color y su número),
// corren alrededor; al centro, en el GC, queda libre para la cámara del escenario con los 5 pilotos tocando su celular,
// y abajo de cada uno su información (toques por segundo, promedio de 5 s, y la barra). Los autos se dibujan en un lienzo
// que solo se redibuja mientras algo se mueve.
(() => {
  const nf = (n) => Math.round(n || 0).toLocaleString('es-CL');
  // Grand Prix (Cote por Code 0, 20 dic: «al momento de llamarlos al escenario y de mostrar… las tablas de posiciones, sí
  // [nombre completo], pero en los autos o en los GC, cuando ellos están participando, solamente su nombre»): sin apellidos.
  // 1 o 2 palabras: la primera; 3 o más: las dos primeras («JOSÉ MIGUEL DÍAZ» → «JOSÉ MIGUEL»)
  const soloNombre = (n) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return w[0] || ''; };
  const dec = (n) => String(Math.round((n || 0) * 10) / 10).replace('.', ',');
  // «Lo apoya 1», «Lo apoyan 5», «Nadie lo apoya aún» (consejo, 21 dic)
  const apoyaTxt = (n) => (!n ? 'Nadie lo apoya aún' : n === 1 ? 'Lo apoya 1' : `Lo apoyan ${nf(n)}`);
  const apoyaHTML = (n) => (!n ? 'Nadie lo apoya aún' : `${n === 1 ? 'Lo apoya' : 'Lo apoyan'} <b>${nf(n)}</b>`);
  const raceName = (st, n) => { const r = n || st.race; if (st.dsp) return 'Desempate del público'; if (st.races === 1) return 'La carrera'; return r && r === st.races ? 'La final' : `Carrera ${r} de ${st.races}`; }; // /gps: una sola carrera (22 dic)
  // Grand Prix: en la 1.ª carrera la grilla sale de la clasificación; antes de que termine no se muestra «Larga N.º» (consejo, 21 dic)
  const gridYa = (st) => !(st.cfg && st.cfg.modo === 'gp' && (st.race || 1) <= 1 && !(st.clas && st.clas.done) && !(st.gp && st.gp.clas)); // Grand Prix sin tap: la parrilla, después de la vuelta lanzada
  const VCOLOR = { kennedy: '#7350c8', frida: '#e0338f', tobalaba: '#e5413a' };
  const gridLat = {}; // Grand Prix: el lado de la grilla de dos filas de cada auto (-0,4 adentro, +0,4 afuera; Code 0, 20 dic)
  let lastModo = 'tap'; // el modo que corre: 'tap' (El Gran Premio, a toques) o 'gp' (Grand Prix, con volante: Cote por Duet, 19 dic)
  // El Grand Prix nuevo (26 dic, Cote: «Todos los arreglos que hemos hecho tienen que quedar puestos en el Grand Prix»): lo
  // que se mejoró en /gps vale también en vivo para todo el Grand Prix; `window.__gps` queda solo para lo propio de la página
  // de prueba (su tablero en un bloque, su podio, una sola carrera). El Gran Premio clásico (a toques) sigue como estaba
  const gpV = () => !!window.__gps || lastModo === 'gp';
  const nm = () => (lastModo === 'gp' ? 'Las 500 Millas' : 'El Gran Premio'); // (Cote, 27 dic: «Ya, las 500 millas. Pongámoslo así»; antes «Grand Prix»)
  const gpTit = () => (lastModo === 'gp' ? '<img class="gp-tcar" src="/gpsim/img/gp-auto-rojo-heroe.png" alt="">' : ''); // junto al título, el auto héroe (puntos 7 y 15 de Cote)
  // el Grand Prix nunca dice «Gran Premio» (Code 0 por Cote, 20 dic: no mezclar los nombres): también lo que manda el servidor
  const gpTxt = (t) => (lastModo === 'gp' && t ? String(t).replace(/el Gran Premio Final/g, 'la final de Las 500 Millas').replace(/Gran Premio Final/g, 'Final de Las 500 Millas').replace(/(del|el|El) Gran Premio/g, (m, a) => (a === 'del' ? 'de Las 500 Millas' : 'Las 500 Millas')) : t);
  const delNm = () => (lastModo === 'gp' ? 'de Las 500 Millas' : 'del Gran Premio');
  const spdOf = (h) => (lastModo === 'gp' ? String(h.kmh || 0) : dec(h.tps)); // la tarjeta de cada piloto: toques por segundo o, en el Grand Prix, km/h
  const spdPct = (h) => (lastModo === 'gp' ? ((h.kmh || 0) / 240) * 100 : (h.tps / TPS_MAX) * 100);
  // La lámina «Así se juega» (texto exacto que Cote aprobó en su tele, 13 dic, por Duet)
  const PILOTOS = [
    'Subimos <b>5 voluntarios del público</b>. Cada uno es el piloto de un equipo: <b>rojo, celeste, verde, amarillo y morado</b>.',
    'Aprietan la pantalla <b>lo más rápido posible</b> haciendo tap durante las <b>3 vueltas</b>.',
    'Son <b>3 carreras</b>. En las dos primeras <b>se elimina al último</b>: la final la corren <b>3 pilotos</b>.',
    'En la 1ª carrera <b>largan todos juntos</b>. Desde la 2ª, largan <b>en el orden en que llegaron</b>: mejor lugar, más adelante.',
    'Gana quien <b>gana la final</b>. El podio es el orden de llegada de la final.',
  ];
  // Con menos pilotos (Cote, 26 dic: con 4 parte desde la segunda carrera; con 3 o 2, una sola carrera) cambian solo las
  // líneas de cuántos suben, cuántas carreras son y cómo largan; con 5 (o antes de sortear) queda el texto aprobado
  const pocos = (n) => {
    const cols = ['rojo', 'celeste', 'verde', 'amarillo', 'morado'].slice(0, n); const yc = `${cols.slice(0, -1).join(', ')} y ${cols[n - 1]}`;
    const sube = `Subimos <b>${n} voluntarios del público</b>. Cada uno es el piloto de un equipo: <b>${yc}</b>.`;
    if (n === 4) return [sube, null, 'Con 4 pilotos partimos <b>desde la segunda carrera</b>: son <b>2 carreras</b>. En la primera <b>se elimina al último</b>: la final la corren <b>3 pilotos</b>.', 'En la primera <b>largan todos juntos</b>. En la final, largan <b>en el orden en que llegaron</b>: mejor lugar, más adelante.'];
    return [sube, null, `Es <b>una sola carrera</b>: la final, entre los <b>${n} pilotos</b>.`, 'Largan <b>todos juntos</b>.'];
  };
  // La lámina del Grand Prix en vivo, texto de Cote (26 dic), tal cual; con menos de 5 pilotos cambian como antes la línea de
  // cuántos suben y la de cuántas carreras son (pocos)
  const GP_PILOTOS = [
    'Suben <b>5 voluntarios del público</b> al escenario. Cada uno representa <b>un color de equipo</b>.',
    'Cada piloto maneja con su celular <b>como volante</b>, a pantalla completa. A 90 grados: <b>freno al 100 %</b>. A 67,5: <b>neutro</b>. A 45: <b>acelerador al 100 %</b>.',
    'Son <b>tres carreras</b>. En las dos primeras <b>se elimina el último</b>. La final la corren <b>tres pilotos</b>.',
    'Habrá <b>sesión de práctica</b> para aclimatarse, y una <b>clasificación</b> para determinar en qué posiciones van a largar.',
    PILOTOS[4],
  ];
  const pilotos = (n) => { const p = n >= 2 && n < 5 ? pocos(n) : []; if (lastModo === 'gp') return GP_PILOTOS.map((l, i) => ((i === 0 || i === 2) && p[i]) || l); return PILOTOS.map((l, i) => p[i] || l); };
  // Grand Prix: el público juega la trivia en su celular; texto de Cote, tal cual (Cote, 27 dic: «El mismo»; reemplaza a las dos
  // frases de los desafíos del 26 dic: «En tu celular salen desafíos cortos (4 segundos)…» y «Cada desafío vale 50 puntos…»)
  const GP_PUB = ['En tu celular salen <b>preguntas de carreras</b> (10 segundos para responder). Cada respuesta correcta vale <b>50 puntos</b> y carga la batería de tu equipo.'];
  const publico = () => (lastModo === 'gp' ? [PUBLICO[0], GP_PUB[0]] : PUBLICO);
  const PREMIO = 'Premio: una botella de vino o un postre.';
  // Inscripción de pilotos (Cote, 26 dic: «creo que la forma de inscripción para el Gran Premio sea igual que para el Festival de
  // Karaoke»). TODOS los textos de la inscripción van aquí, en un solo lugar, en el estilo del Festival (vote-ui.js). El texto del
  // celular es el que definió Cote (26 dic), el mismo de El Rosko y ¿Quién quiere ser ganador? (en la rama claude/inscripciones
  // queda en window.INSC_TXT de app.js). Al juntar las ramas (26 dic) el título, la pregunta y el botón salen de INSC_TXT, el
  // mismo lugar de El Rosko y ¿Quién quiere ser ganador?; lo de aquí queda solo de respaldo
  const IT = () => window.INSC_TXT || {};
  const GP_INSC = {
    titulo: () => { const n = /^(El|Las) /.test(nm()) ? nm() : `El ${nm()}`; return IT().big ? IT().big(n) : `¡Sube a jugar ${n}!`; }, // celular: el título grande, con el nombre que se ve del juego
    get pregunta() { return IT().ask || '¿Quieres participar en nuestro escenario?'; }, // celular: debajo del título
    get boton() { return IT().btn || 'Inscribirse'; },
    nombre: 'Te inscribes con el nombre con que entraste a la sala.',
    inscrito: '✔ Estás inscrito', que: '🏎️ Piloto de Las 500 Millas',
    sorteo: 'Se inscribieron más personas que los pilotos: haremos un sorteo. ¡Mira la pantalla!',
    atento: 'Atento al llamado del animador para subir al escenario.',
    cerradas: 'Las inscripciones para pilotos ya se cerraron.<br>¡Prepárate para apoyar a tu equipo!',
    pantalla: 'Inscríbete desde tu celular', // tablero y GC, bajo «Inscripciones abiertas»
  };
  const PUBLICO = [
    'La Sala te asigna <b>un equipo y su piloto</b>: los equipos quedan parejos.',
    'Cuando tu piloto corra, <b>haz tap en tu teléfono</b> lo más rápido posible: le das <b>potencia extra</b>.',
    'Si tu piloto queda en el podio de cada carrera, ganas puntos: <b>1º 400, 2º 250, 3º 100</b>.',
    'Gana quien junte <b>más puntos</b> por apoyar al piloto.',
    'Si hay empate, se corre la <b>final de desempate</b>: una carrera entre todos los empatados desde sus teléfonos, sin tope de personas.',
  ];
  // Las instrucciones del panel y del teléfono del animador: las mismas de la lámina, con sus dos títulos y su numeración
  // (Cote por Duet, 13 dic: «Las instrucciones de la pantalla tienen que ser las mismas que salen en el teléfono para el
  // animador»). Una sola lista, porque el modo animador copia la lista del recuadro en su aviso.
  const howtoPanel = (n) => `<details class="panel howto" open><summary>📢 Instrucciones · ${esc(nm())}</summary><ul class="cr-howp"><li class="h">Los pilotos</li>${pilotos(n).map((l, i) => `<li><i>${i + 1}.</i> ${l}</li>`).join('')}<li class="pr">${PREMIO}</li><li class="h">El público</li>${publico().map((l, i) => `<li><i>${i + 1}.</i> ${l}</li>`).join('')}</ul></details>`;
  // En qué vuelta va el primero (Cote por Duet, 13 dic: «Tiene que verse qué vuelta es… la vuelta 2 de 3»)
  // el nombre del circuito, en el cartel del juego (19 dic: ya no va pintado en la pista)
  const circTxt = (st) => { if (!st || (st.phase !== 'race' && st.phase !== 'bets') || !st.race) return ''; const P = PISTAS[pistaOf(st)]; return P && P.nombre ? gpTxt(P.nombre).replace(/ /g, '\u00a0') : ''; }; // el nombre del circuito entero en una línea (consejo, 20 dic)
  const lapTxt = (st) => {
    if (!st || st.phase !== 'race' || !st.run) return '';
    const nv = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 1)); const M = st.meta || 400;
    const lead = Math.max(0, ...st.horses.filter((h) => !h.out).map((h) => h.d || 0));
    const gp = lastModo === 'gp';
    if (gp && st.gp && st.gp.fase && st.gp.fase !== 'carrera') return gpFaseTxt(st); // Grand Prix sin tap: «Práctica libre · 0:48», «Clasificación · vuelta lanzada»
    if (lead >= M || st.run.fin) return gp ? '🏁 ¡Meta!' : '¡Meta!'; // Grand Prix: la bandera a cuadros al cruzar el 1.º (consejo, 21 dic)
    const n = gp && st.gp && st.gp.tab && st.gp.tab.length ? Math.min(nv, gpLeadLap(st)) : Math.min(nv, Math.floor((lead / M) * nv) + 1); // /gps (Code 0, 22 dic): la misma vuelta del líder que la torre y el GC (la tabla única)
    return gp && nv > 1 && n === nv && !gpV() ? `Última vuelta · ${nv} de ${nv}` : `Vuelta ${n} de ${nv}`; // /gps: «¡Última vuelta!» lo dice una sola vez el aviso (Code 0, 22 dic: sin información duplicada)
  };
  // La vuelta en que va cada auto (Cote por Duet, 19 dic: en la carrera 2 parecía que Gabriela había llegado y le faltaba una vuelta)
  const carLap = (st, h) => { if (st.gp && st.gp.fase && st.gp.fase !== 'carrera') return gpCardT(st, h); if (gpV() && st.gp && st.gp.fase === 'carrera') { const r = gpRowOf(st, h.horse); return !r || (st.run && st.run.start && snow() < st.run.start) ? '' : r.st === 'meta' ? 'Meta' : r.pos === 1 ? 'Líder' : gpGapTxt(r); } /* /gps (consejo, 22 dic): la vuelta va una sola vez (en el título); en la tarjeta, su diferencia */ const nv = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 1)); const M = st.meta || 400; return h.d >= M ? 'Meta' : `V${Math.max(1, Math.min(nv, Math.floor(((h.d || 0) / M) * nv) + 1))}/${nv}`; };
  const lamina = (n) => `<div class="cr-how cr-lam"><div><small>Los pilotos</small><ol>${pilotos(n).map((l) => `<li>${l}</li>`).join('')}</ol><p class="cr-premio">${PREMIO}</p></div><div><small>El público</small><ol>${publico().map((l) => `<li>${l}</li>`).join('')}</ol></div></div>`;
  // Los puntos por lugar de una carrera, en una línea: «300 · 200 · 100»
  const rowTxt = (row) => (row || []).map((p, i) => (p ? `${i + 1}.º ${nf(p)}` : '')).filter(Boolean).join(' · '); // las carreras que no dan puntos quedan vacías
  const ptsTxt = (n) => `${nf(n)} ${n === 1 ? 'punto' : 'puntos'}`;

  // ---------- Colores ----------
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // Aclara (f > 0) u oscurece (f < 0) un color
  const shade = (hex, f) => { const c = rgb(hex).map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))); return `rgb(${c[0]},${c[1]},${c[2]})`; };
  const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

  // ---------- El hipódromo: medidas y recorrido ----------
  // La pista ocupa los bordes; `mode`: 'full' (tablero, horizontal o de pie), 'gc' (OBS), 'phone' o 'mini' (la mini pista del GC liviano)
  // /gps (Cote, 22 dic): el ancho del asfalto, 1,4 veces el de antes (34,7 m → 48,58 m) y en la ronda 8 otro 15 % («aún un
  // poquito más ancha»): 1,61 veces (55,867 m, el plano de scripts/gp-plano/ensanchar.js); el auto no cambia (7,81 m de ancho)
  const GP_ANCHO_K = 1.61;
  const padK = (g) => (g.mode === 'gc' && g.gp5 ? 0.7 : 1.9); // el aire entre la pista y lo de adentro (GC de Las 500 Millas: lo justo, para dejar el centro a las personas)
  const geoFor = (W, H, mode) => {
    const portrait = H > W;
    let mx; let my; let T;
    if (mode === 'phone') { mx = 3; my = 3; T = Math.min(W, H) * 0.2; } else if (mode === 'mini') { mx = 2; my = 2; T = H * 0.36; } else if (mode === 'gc' && lastModo === 'gp' && W > H) { mx = W * 0.008; my = H * 0.012; T = H * 0.12; } /* GC de Las 500 Millas: la pista más delgada, para dejar el centro a las personas (Cote, 27 dic) */ else if (mode === 'gc' && H < 560 && W > H) { mx = W * 0.01; my = H * 0.03; T = H * 0.26; } else if (mode === 'gc') { mx = W * 0.012; my = H * 0.022; T = H * 0.138; } else if (portrait) { mx = W * 0.03; my = H * 0.012; T = W * 0.138; } else { mx = W * 0.014; my = H * 0.028; T = H * 0.142; } // la pista más ancha (Cote por Duet, 19 dic): 15 % en el GC; en el tablero 9 %, para que el QR no tape las tarjetas
    const R = Math.min(T * (mode === 'phone' || mode === 'mini' ? 1.7 : 2.6), (Math.min(W, H) - 2 * Math.max(mx, my)) / 2); // curvas más abiertas, «un poquito más ovaladas… tipo Daytona», sin quitarle mucho espacio a los participantes (Cote por Duet, 19 dic; antes 1,7)
    // los 5 carriles exactos de borde a borde en todas las pistas, también el Gran Premio de toques (Cote por Duet, 20 dic: «la pista sigue
    // teniendo las líneas malas»; el arreglo de las 03:43 había quedado solo en el Grand Prix); la mini pista del GC liviano queda como estaba
    // /gps (Cote, 22 dic: «Siento que la pista está un poco angosta»): el asfalto GP_ANCHO_K veces más ancho, con la misma
    // línea central (la misma forma del circuito y la misma vuelta); todo se achica parejo lo justo para caber en la pantalla
    // (GC de Las 500 Millas, Cote 27 dic: «me tenéis que dejar espacio» para las personas sentadas: en el GC el asfalto va como
    // en el GC en vivo que le gustó, sin el ensanche de /gps; el centro libre queda más grande. Solo el dibujo: la carrera es la misma)
    if (mode !== 'mini') { const k = mode === 'gc' && lastModo === 'gp' ? 1 : GP_ANCHO_K; const ax = W / 2 - mx - T / 2; const ay = H / 2 - my - T / 2; const rc = R - T / 2; const s = Math.min((W / 2 - mx) / (ax + (k * T) / 2), (H / 2 - my) / (ay + (k * T) / 2)); mx = W / 2 - s * (ax + (k * T) / 2); my = H / 2 - s * (ay + (k * T) / 2); const R1 = s * (rc + (k * T) / 2); T *= k * s; return { W, H, mx, my, T, R: R1, lw: T / 5, T0: T / k, mode, portrait, carr: true }; }
    return { W, H, mx, my, T, R, lw: T / 5, T0: T, mode, portrait, carr: mode !== 'mini' };
  };
  // El carril de cada auto: el N°1 va junto al borde de adentro
  const laneRect = (g, i) => {
    const inset = g.T - g.lw * (i + 0.5);
    return { x0: g.mx + inset, y0: g.my + inset, x1: g.W - g.mx - inset, y1: g.H - g.my - inset, r: Math.max(2, g.R - inset) };
  };
  // /gps (Cote, 23 dic: «el auto morado va montado sobre el borde interior de la pista antes de la meta»; «ningún auto puede ir
  // sobre el borde ni sobre el pasto: todo el auto dentro del asfalto, en recta y en curva»). El auto del 2D es un dibujo visto
  // desde arriba en ángulo (la hoja gp-auto-<color>-hoja.png): el conejo y sus orejas suben en la pantalla, así en la recta de
  // abajo (la de la meta) el auto en el carril de adentro asomaba sobre el borde. GPS_SIL: la silueta de cada uno de los 32
  // dibujos (rumbo h = i/32 de vuelta), [izquierda, arriba, derecha, abajo] desde el centro en largos del auto (lo más afuera de
  // los 5 colores, alfa > 40; lo revisa test/api/gps-fotos-cote.test.js contra las hojas). El lado de cada auto (lat del
  // servidor, de −GP_LAT_MURO a +GP_LAT_MURO) se reparte en el asfalto que queda libre para ESE dibujo, sin tocar las líneas de
  // los bordes: lat 0 al medio de lo libre y ±GP_LAT_MURO justo en cada borde (gpsLatOff). El orden de los carriles no cambia.
  const GPS_SIL = [[-0.49, -0.651, 0.49, 0.182], [-0.5, -0.661, 0.484, 0.198], [-0.505, -0.661, 0.474, 0.234], [-0.495, -0.661, 0.453, 0.266], [-0.469, -0.651, 0.422, 0.292], [-0.422, -0.641, 0.385, 0.312], [-0.354, -0.625, 0.344, 0.333], [-0.307, -0.604, 0.297, 0.339], [-0.276, -0.583, 0.276, 0.344], [-0.297, -0.604, 0.307, 0.339], [-0.344, -0.625, 0.359, 0.328], [-0.385, -0.641, 0.422, 0.318], [-0.422, -0.651, 0.469, 0.292], [-0.453, -0.661, 0.495, 0.266], [-0.474, -0.661, 0.505, 0.234], [-0.484, -0.661, 0.5, 0.198], [-0.49, -0.651, 0.49, 0.182], [-0.484, -0.635, 0.5, 0.203], [-0.474, -0.62, 0.505, 0.234], [-0.453, -0.599, 0.495, 0.255], [-0.422, -0.573, 0.469, 0.276], [-0.385, -0.547, 0.422, 0.286], [-0.344, -0.521, 0.354, 0.297], [-0.297, -0.495, 0.307, 0.302], [-0.276, -0.469, 0.276, 0.302], [-0.307, -0.495, 0.297, 0.302], [-0.359, -0.521, 0.344, 0.297], [-0.422, -0.547, 0.385, 0.286], [-0.469, -0.573, 0.422, 0.276], [-0.495, -0.599, 0.453, 0.255], [-0.505, -0.62, 0.474, 0.234], [-0.5, -0.635, 0.484, 0.203]];
  // la silueta para el rumbo h: lo más afuera de los dos dibujos vecinos (el que se dibuja es uno de ellos)
  const gpsSil = (h) => { const x = ((((h / (Math.PI * 2)) * 32) % 32) + 32) % 32; const a = GPS_SIL[Math.floor(x) % 32]; const b = GPS_SIL[Math.ceil(x) % 32]; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; };
  const gpsAuto2D = (g) => { const wpx = (g.T0 * 0.9 * 26) / (4 * 34); return { wpx, L: wpx * 2.5 }; }; // el mismo auto que dibuja paint (wpx y GP_LW)
  // cuánto se corre de la línea central (px, + hacia afuera) un auto con ese lat y el rumbo del dibujo th (th0: el de la pista)
  const gpsLatOff = (g, lat, th, LM, th0) => {
    const L = gpsAuto2D(g).L; const s = gpsSil(th); const t0 = th0 == null ? th : th0; const nx = -Math.sin(t0); const ny = Math.cos(t0);
    const ext = (k) => Math.max(s[0] * nx * k, s[2] * nx * k) * L + Math.max(s[1] * ny * k, s[3] * ny * k) * L; // lo que asoma hacia afuera (k 1) o hacia adentro (k −1)
    const tg = Math.max(Math.abs(s[0]), Math.abs(s[2]), Math.abs(s[1]), Math.abs(s[3])) * L; const ri = Math.max(1, g.R - g.T); // en la curva las puntas se abren: t²/2r
    const bi = Math.max(2, g.lw * 0.1) / 2 + 1; const bo = Math.max(2, g.lw * 0.18) / 2 + 1 + (tg * tg) / (2 * ri); // media línea del borde (drawTrack) y 1 px de aire
    const lo = -g.T / 2 + bi + ext(-1); const hi = g.T / 2 - bo - ext(1);
    const k = Math.max(-1, Math.min(1, (lat || 0) / (LM || 1)));
    return hi < lo ? (lo + hi) / 2 : (lo + hi) / 2 + (k * (hi - lo)) / 2;
  };
  const roundRect = (ctx, x0, y0, x1, y1, r) => {
    ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.arcTo(x1, y0, x1, y0 + r, r); ctx.lineTo(x1, y1 - r); ctx.arcTo(x1, y1, x1 - r, y1, r);
    ctx.lineTo(x0 + r, y1); ctx.arcTo(x0, y1, x0, y1 - r, r); ctx.lineTo(x0, y0 + r); ctx.arcTo(x0, y0, x0 + r, y0, r); ctx.closePath();
  };
  // Un punto del carril a la fracción f (0 a 1) de la vuelta: parte en la meta (abajo al medio) y corre hacia la derecha,
  // sube, va por arriba hacia la izquierda, baja y vuelve a la meta. Devuelve la posición y hacia dónde mira.
  // /gps ronda 7 (Code 0, 22 dic: «En un circuito real toda la parrilla está en la recta»): la fracción 0 es la línea de meta,
  // GP_META_M m más adelante del centro de la recta de abajo (de su media recta de GP_RECTA_MEDIA_M m), igual que en
  // gps/gp-fisica.js y en el plano (meta.aLoLargo): así los 5 cajones de la parrilla quedan en la recta
  const GP_META_M = 66; const GP_RECTA_MEDIA_M = 120.914;
  const pointAt = (q, f) => {
    const { x0, y0, x1, y1, r } = q; const cx = (x0 + x1) / 2;
    const hs = x1 - x0 - 2 * r; const vs = y1 - y0 - 2 * r; const arc = (Math.PI / 2) * r;
    const seg = [hs / 2, arc, vs, arc, hs, arc, vs, arc, hs / 2];
    const total = seg.reduce((a, b) => a + b, 0);
    let d = ((((f % 1) + 1) % 1) * total + (GP_META_M / GP_RECTA_MEDIA_M) * (hs / 2)) % total; let i = 0;
    while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const t = seg[i] ? d / seg[i] : 0;
    const corner = (ccx, ccy, a0) => { const a = a0 - t * (Math.PI / 2); return { x: ccx + r * Math.cos(a), y: ccy + r * Math.sin(a), h: a - Math.PI / 2 }; };
    switch (i) {
      case 0: return { x: cx + d, y: y1, h: 0 };
      case 1: return corner(x1 - r, y1 - r, Math.PI / 2);
      case 2: return { x: x1, y: y1 - r - d, h: -Math.PI / 2 };
      case 3: return corner(x1 - r, y0 + r, 0);
      case 4: return { x: x1 - r - d, y: y0, h: -Math.PI };
      case 5: return corner(x0 + r, y0 + r, -Math.PI / 2);
      case 6: return { x: x0, y: y0 + r + d, h: Math.PI / 2 };
      case 7: return corner(x0 + r, y1 - r, Math.PI);
      default: return { x: x0 + r + d, y: y1, h: 0 };
    }
  };

  // El largo de una vuelta del carril y la «forma de la curva» a la fracción f: en el vértice de cada curva -1 (adentro),
  // a la entrada y la salida +1 (afuera) y en la recta se apaga de a poco: es el lacito de la trazada (Cote, 13 dic)
  const lapLen = (q) => { const r = q.r; return 2 * (q.x1 - q.x0 - 2 * r) + 2 * (q.y1 - q.y0 - 2 * r) + 2 * Math.PI * r; };
  const curveShape = (q, f) => {
    const { x0, y0, x1, y1, r } = q; const hs = x1 - x0 - 2 * r; const vs = y1 - y0 - 2 * r; const arc = (Math.PI / 2) * r;
    const total = lapLen(q); const d = (((f % 1) + 1) % 1) * total; if (arc <= 0) return 0;
    const centers = [hs / 2 + arc / 2, hs / 2 + arc + vs + arc / 2, hs / 2 + 2 * arc + vs + hs + arc / 2, hs / 2 + 3 * arc + 2 * vs + hs + arc / 2];
    let best = Infinity; for (const c of centers) { const x = Math.min(Math.abs(d - c), total - Math.abs(d - c)); if (x < best) best = x; }
    const x = best / (arc / 2);
    if (x <= 1) return -Math.cos(Math.PI * x);
    if (x < 2.2) return 0.5 * (1 + Math.cos((Math.PI * (x - 1)) / 1.2));
    return 0;
  };

  // ---------- La pista dibujada (fija: solo al abrir y al cambiar el tamaño) ----------
  // Asfalto, pianos rojos y blancos en las curvas, los carriles y la meta a cuadros. Plana (Cote: sin perspectiva).
  // Cada carrera en otro lugar (Cote, 13 dic: «que cada carrera vaya cambiando un poco la estética de la pista… una de
  // tierra, otra de cemento más oscuro, otra más clarito, otra con hoyos, otra más callejera, otra más espectacular»):
  // 1.ª tierra, 2.ª calle oscura con hoyos, 3.ª cemento claro y la final (y su desempate) la más espectacular, en dorado
  const PISTAS = {
    base: { a: ['#44474f', '#383a41', '#2c2e34'], grano: ['rgba(255,255,255,.05)', 'rgba(0,0,0,.14)'], linea: 'rgba(255,255,255,.16)', piano: ['#f4f1ea', '#d8262d'], borde: '#f4f1ea' },
    tierra: { nombre: 'Circuito de tierra', a: ['#7a5233', '#684429', '#553620'], grano: ['rgba(255,226,180,.10)', 'rgba(40,22,8,.30)'], linea: 'rgba(255,236,200,.14)', piano: ['#e9dcc0', '#8a5a2b'], borde: '#d9c39a', huellas: true },
    calle: { nombre: 'Circuito callejero', a: ['#2a2b30', '#222327', '#1a1b1f'], grano: ['rgba(255,255,255,.04)', 'rgba(0,0,0,.25)'], linea: 'rgba(255,214,64,.55)', piano: ['#f4f1ea', '#d8262d'], borde: '#9a9ca3', hoyos: true },
    cemento: { nombre: 'Circuito de cemento', a: ['#a5a6a2', '#94958f', '#81827c'], grano: ['rgba(255,255,255,.12)', 'rgba(0,0,0,.10)'], linea: 'rgba(255,255,255,.55)', piano: ['#f4f1ea', '#2f6fd6'], borde: '#f4f1ea', losas: true },
    // Grand Prix (decisión 4 de Cote, 20 dic): carrera de noche, con luces, sombras y público, «como de la Fórmula 1 o como en
    // la Indy»; la pista no va clara
    noche: { nombre: 'Circuito nocturno', a: ['#1d1f25', '#17181d', '#111216'], grano: ['rgba(255,255,255,.04)', 'rgba(0,0,0,.30)'], linea: 'rgba(255,255,255,.7)', piano: ['#ffffff', '#ff1a1a'], borde: '#e8e9ee', noche: true },
    final: { nombre: 'Gran Premio Final', a: ['#1b1a22', '#141319', '#0d0c11'], grano: ['rgba(244,191,90,.10)', 'rgba(0,0,0,.30)'], linea: 'rgba(244,191,90,.45)', piano: ['#f4f1ea', '#f4bf5a'], borde: '#f4bf5a', brillo: true },
  };
  const pistaOf = (st) => {
    if (!st) return 'base';
    if (tbMode(st)) return 'final';
    const r = st.race || 0; const n = st.races || 0;
    if (!r) return 'base';
    if (n && r >= n) return 'final';
    if (st.cfg && st.cfg.modo === 'gp') return 'noche'; // Grand Prix: siempre de noche (decisión 4 de Cote)
    return ['tierra', 'calle', 'cemento'][Math.min(2, r - 1)];
  };
  // Las tribunas con público en las esquinas de la pantalla, alrededor de las curvas (Cote, 19 dic, con Allow: «en las
  // esquinas de la pantalla tiene que haber público, tribunas con gente alrededor de la pista»): gradas en arco que siguen
  // la curva, con una persona por asiento (polera de color y cabeza), algunas con los brazos arriba
  // La textura del asfalto (Cote, 19 dic: «la pista tiene que ser mucho más realista… parece Atari… necesito que parezca
  // PlayStation»): un mosaico de grano fino, piedrecitas claras y oscuras, que se repite sobre todo el piso
  let grainPat = null;
  const grainOf = (ctx) => {
    if (grainPat) return grainPat;
    const c = document.createElement('canvas'); c.width = 192; c.height = 192; const x = c.getContext('2d'); const im = x.createImageData(192, 192);
    let sd = 97; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < im.data.length; i += 4) { const v = rn(); const l = v < 0.5 ? 0 : 255; im.data[i] = l; im.data[i + 1] = l; im.data[i + 2] = l; im.data[i + 3] = Math.round(Math.pow(Math.abs(v - 0.5) * 2, 3) * 90); }
    x.putImageData(im, 0, 0);
    grainPat = ctx.createPattern(c, 'repeat'); return grainPat;
  };
  // Lo que da el realismo, encima del piso de cada pista: grano, la huella de goma de la trazada, marcas de frenada en las
  // curvas, luz que entra de arriba a la izquierda y sombra junto a los bordes
  const drawRealism = (ctx, g, P, rnd) => {
    const { W, H, mx, my, T, R } = g; const lw = g.lw; const ri = Math.max(2, R - T);
    const ringAt = (a, b) => { ctx.beginPath(); roundRect(ctx, mx + a, my + a, W - mx - a, H - my - a, Math.max(2, R - a)); roundRect(ctx, mx + b, my + b, W - mx - b, H - my - b, Math.max(2, R - b)); };
    // grano fino
    if (!g.gp) { ctx.save(); ctx.globalAlpha = P.brillo ? 0.35 : 0.8; ctx.fillStyle = grainOf(ctx); ctx.fillRect(0, 0, W, H); ctx.restore(); } /* Grand Prix: el grano ya viene en el asfalto */
    // la huella de goma: donde pasan los autos el piso es más oscuro y liso
    const rub = P.huellas ? 'rgba(40,22,8,' : 'rgba(10,10,12,';
    for (const [a, b, al] of g.carr ? [] : [[lw * 0.8, lw * 4.2, 0.10], [lw * 1.5, lw * 3.5, 0.10], [lw * 2.1, lw * 2.9, 0.08]]) { ringAt(a, b); ctx.fillStyle = `${rub}${al})`; ctx.fill('evenodd'); }
    // marcas de frenada: arcos finos y oscuros a la entrada y en el vértice de cada curva
    const corners = [[W - mx - R, H - my - R, 0], [W - mx - R, my + R, -Math.PI / 2], [mx + R, my + R, Math.PI], [mx + R, H - my - R, Math.PI / 2]];
    ctx.lineCap = 'round';
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i < (g.carr ? 0 : 16); i++) { // Grand Prix: sin marcas de frenada (parecían líneas chuecas entre los carriles)
        const rad = ri + lw * (0.5 + rnd() * 3.6); const st = a0 + rnd() * Math.PI * 0.35; const ln = 0.25 + rnd() * 0.6;
        ctx.lineWidth = Math.max(1, lw * (0.06 + rnd() * 0.08)); ctx.strokeStyle = `rgba(0,0,0,${(0.10 + rnd() * 0.16).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(cx, cy, rad, st, st + ln); ctx.stroke();
      }
    }
    // la luz: más clara arriba a la izquierda, más oscura abajo a la derecha, y un brillo suave al centro de las rectas
    const lg = ctx.createLinearGradient(0, 0, W, H); lg.addColorStop(0, 'rgba(255,255,255,.10)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,.22)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
    // sombra junto a los dos bordes (el muro de afuera y el borde de adentro)
    for (const [a, b] of [[0, lw * 0.5], [T - lw * 0.45, T]]) { ringAt(a, b); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill('evenodd'); }
    // las líneas blancas que marcan el límite de la pista, por dentro de cada borde
    ctx.lineWidth = Math.max(1.5, lw * 0.1); ctx.strokeStyle = P.huellas ? 'rgba(255,240,215,.55)' : 'rgba(255,255,255,.85)';
    const lb = Math.max(1.5, lw * 0.1) / 2; // Grand Prix: justo en cada borde, así los 5 carriles van de borde a borde (Cote por Duet, 20 dic: «de cada borde, las líneas tienen que ser exactas»)
    for (const a of g.carr ? [lb, T - lb] : [lw * 0.32, T - lw * 0.32]) { ctx.beginPath(); roundRect(ctx, mx + a, my + a, W - mx - a, H - my - a, Math.max(2, R - a)); ctx.stroke(); if (g.gp) gpGastar(ctx, () => { ctx.beginPath(); roundRect(ctx, mx + a, my + a, W - mx - a, H - my - a, Math.max(2, R - a)); }, ctx.lineWidth); }
  };
  // El pasto por fuera de la pista (debajo de las tribunas)
  const drawGrass = (ctx, g) => {
    const { W, H, mx, my, R } = g;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); roundRect(ctx, mx, my, W - mx, H - my, R); ctx.clip('evenodd');
    const gg = ctx.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, '#2f6a2c'); gg.addColorStop(1, '#24561f'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
    // franjas de corte, como en los circuitos de verdad
    ctx.fillStyle = 'rgba(255,255,255,.05)'; const sw = Math.max(10, g.lw * 1.2); for (let x = 0; x < W; x += sw * 2) ctx.fillRect(x, 0, sw, H);
    ctx.globalAlpha = 0.5; ctx.fillStyle = grainOf(ctx); ctx.fillRect(0, 0, W, H); ctx.restore();
  };
  const drawStands = (ctx, g) => {
    const { W, H, mx, my, R } = g; if (R < 40) return;
    let seed = 23; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const shirts = ['#e63946', '#f4bf5a', '#2a9df4', '#2ecc71', '#f2f2f2', '#9b59b6', '#ff8c42', '#f06292', '#1abc9c', '#ffd23f'];
    const skin = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
    const hair = ['#2b1d14', '#4a3222', '#111', '#7a5a3a', '#c9a25e'];
    const gap = g.gp ? g.lw * 2.75 : Math.max(6, g.lw * 0.5); const rowH = Math.max(8, R * 0.095); // Grand Prix: detrás del pasto, los neumáticos y el muro (21 dic)
    const fanL = g.gp && window.GPSPublico ? [] : null; // /gps ronda 8 (Cote, 22 dic: «destellos de luces… como que la gente se estuviera moviendo»): cada persona, una vez, para gp-publico.js
    const quads = [[mx + R, my + R, Math.PI, 0, 0, mx + R, my + R], [W - mx - R, my + R, -Math.PI / 2, W - mx - R, 0, W, my + R], [W - mx - R, H - my - R, 0, W - mx - R, H - my - R, W, H], [mx + R, H - my - R, Math.PI / 2, 0, H - my - R, mx + R, H]];
    for (const [cx, cy, a0, x0, y0, x1, y1] of quads) {
      const r0 = R + gap; const rmax = Math.max(Math.hypot(cx - x0, cy - y0), Math.hypot(cx - x1, cy - y1), Math.hypot(cx - x0, cy - y1), Math.hypot(cx - x1, cy - y0));
      if (rmax < r0 + rowH) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(cx, cy, r0, 0, Math.PI * 2); ctx.clip('evenodd'); // (consejo, 22 dic: con un solo recorte «rectángulo + círculo», el borde del rectángulo dejaba una línea de 1 px dentro del centro)
      // la grada de cemento, más clara arriba
      const gr = ctx.createRadialGradient(cx, cy, r0, cx, cy, rmax); gr.addColorStop(0, '#3a3540'); gr.addColorStop(1, '#1d1a22');
      ctx.fillStyle = gr; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // la baranda junto a la pista
      ctx.lineWidth = Math.max(2, rowH * 0.22); ctx.strokeStyle = '#cfcfd6'; ctx.beginPath(); ctx.arc(cx, cy, r0 + ctx.lineWidth / 2, a0, a0 + Math.PI / 2); ctx.stroke();
      for (let r = r0 + rowH * 0.8; r < rmax + rowH; r += rowH * 0.72) { // una gran multitud, apretada (Cote por Duet, 19 dic: «debería haber más público, como más apretado… como una gran multitud»)
        ctx.lineWidth = Math.max(1, rowH * 0.12); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(cx, cy, r + rowH * 0.42, a0, a0 + Math.PI / 2); ctx.stroke();
        const step = (rowH * 0.5) / r; const off = rnd() * step;
        for (let a = a0 + off; a < a0 + Math.PI / 2; a += step) {
          if (rnd() < 0.01) continue; // casi sin asientos vacíos
          const x = cx + Math.cos(a) * r; const y = cy + Math.sin(a) * r;
          if (x < x0 - rowH || x > x1 + rowH || y < y0 - rowH || y > y1 + rowH) continue;
          const ox = Math.cos(a); const oy = Math.sin(a); // hacia afuera: la espalda; la cara mira a la pista
          if (fanL) fanL.push(x, y, ox, oy);
          const sh = shirts[Math.floor(rnd() * shirts.length)];
          ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x + ox * rowH * 0.12, y + oy * rowH * 0.12, rowH * 0.36, rowH * 0.3, a, 0, Math.PI * 2); ctx.fill();
          if (rnd() < 0.3) { ctx.strokeStyle = sh; ctx.lineWidth = rowH * 0.13; ctx.lineCap = 'round'; const px = -oy; const py = ox; ctx.beginPath(); ctx.moveTo(x + px * rowH * 0.25, y + py * rowH * 0.25); ctx.lineTo(x + px * rowH * 0.38 - ox * rowH * 0.5, y + py * rowH * 0.38 - oy * rowH * 0.5); ctx.moveTo(x - px * rowH * 0.25, y - py * rowH * 0.25); ctx.lineTo(x - px * rowH * 0.38 - ox * rowH * 0.5, y - py * rowH * 0.38 - oy * rowH * 0.5); ctx.stroke(); }
          const hx = x - ox * rowH * 0.12; const hy = y - oy * rowH * 0.12; const hr = rowH * 0.2;
          ctx.fillStyle = skin[Math.floor(rnd() * skin.length)]; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = hair[Math.floor(rnd() * hair.length)]; ctx.beginPath(); ctx.arc(hx + ox * hr * 0.5, hy + oy * hr * 0.5, hr * 0.72, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
    if (fanL) window.GPSPublico.prep2D(g, fanL, rowH);
  };
  // Que parezca un estadio (Cote, 19 dic: «Que se vea más bonito, que parezca un estadio»): banderines de colores por fuera
  // de las rectas y una torre de focos en cada esquina, que ilumina la pista
  const towersOf = (g) => { const { W, H, mx, my, R } = g; return [[mx + R, my + R, 0, 0], [W - mx - R, my + R, W, 0], [W - mx - R, H - my - R, W, H], [mx + R, H - my - R, 0, H]].map(([cx, cy, ex, ey]) => [cx + (ex - cx) * 0.8, cy + (ey - cy) * 0.8]); };
  const drawFlags = (ctx, g) => {
    const { W, H, mx, my, R } = g; const cols = ['#e63946', '#f4f1ea', '#f4bf5a', '#2a9df4', '#2ecc71', '#9b59b6'];
    const run = (x0, y0, x1, y1, m, out) => { // una guirnalda de banderines a lo largo de un borde (out: hacia dónde cuelgan)
      const sz = Math.min(m * 0.75, g.lw * 0.7); if (sz < 4) return; const len = Math.hypot(x1 - x0, y1 - y0); const ux = (x1 - x0) / len; const uy = (y1 - y0) / len; const n = Math.floor(len / (sz * 1.3));
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      for (let i = 0; i < n; i++) { const d = (i + 0.5) * (len / n); const x = x0 + ux * d; const y = y0 + uy * d; ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.moveTo(x - ux * sz * 0.5, y - uy * sz * 0.5); ctx.lineTo(x + ux * sz * 0.5, y + uy * sz * 0.5); ctx.lineTo(x + out[0] * sz, y + out[1] * sz); ctx.closePath(); ctx.fill(); }
    };
    run(mx + R, my * 0.22, W - mx - R, my * 0.22, my, [0, 1]); run(mx + R, H - my * 0.22, W - mx - R, H - my * 0.22, my, [0, -1]);
    run(mx * 0.22, my + R, mx * 0.22, H - my - R, mx, [1, 0]); run(W - mx * 0.22, my + R, W - mx * 0.22, H - my - R, mx, [-1, 0]);
    // las torres de focos: un panel con 6 focos encendidos y su resplandor
    const u = Math.max(5, g.lw * 0.55);
    for (const [x, y] of towersOf(g)) {
      const gl = ctx.createRadialGradient(x, y, 0, x, y, u * 4); gl.addColorStop(0, 'rgba(255,250,225,.55)'); gl.addColorStop(1, 'rgba(255,250,225,0)'); ctx.fillStyle = gl; ctx.fillRect(x - u * 4, y - u * 4, u * 8, u * 8);
      ctx.fillStyle = '#2b2a31'; ctx.fillRect(x - u * 1.25, y - u * 0.85, u * 2.5, u * 1.7); ctx.strokeStyle = '#8d8b96'; ctx.lineWidth = Math.max(1, u * 0.1); ctx.strokeRect(x - u * 1.25, y - u * 0.85, u * 2.5, u * 1.7);
      ctx.fillStyle = '#fffbe8'; for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.arc(x - u * 0.8 + c * u * 0.8, y - u * 0.4 + r * u * 0.8, u * 0.28, 0, Math.PI * 2); ctx.fill(); }
    }
  };
  // La noche (decisión 4 de Cote, 20 dic): el estadio oscuro, la pista iluminada por los focos de las torres y el público
  // en penumbra, con luces de celulares y flashes en las tribunas
  const drawNight = (ctx, g) => {
    const { W, H, mx, my, R } = g;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); roundRect(ctx, mx, my, W - mx, H - my, R); ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(4,6,18,.62)'; ctx.fillRect(0, 0, W, H);
    let sd = 41; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 260; i++) { const x = rn() * W; const y = rn() * H; const r = Math.max(1, g.lw * (0.05 + rn() * 0.08)); ctx.fillStyle = rn() < 0.3 ? 'rgba(180,210,255,.85)' : 'rgba(255,244,210,.7)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // los focos de las torres, encendidos sobre la oscuridad
    const u = Math.max(5, g.lw * 0.55); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of towersOf(g)) { const gl = ctx.createRadialGradient(x, y, 0, x, y, u * 4.5); gl.addColorStop(0, 'rgba(255,250,225,.75)'); gl.addColorStop(1, 'rgba(255,250,225,0)'); ctx.fillStyle = gl; ctx.fillRect(x - u * 4.5, y - u * 4.5, u * 9, u * 9); }
    ctx.restore();
    // el asfalto, más oscuro lejos de los focos (al centro de las rectas)
    ctx.save(); ctx.beginPath(); roundRect(ctx, mx, my, W - mx, H - my, R); roundRect(ctx, mx + g.T, my + g.T, W - mx - g.T, H - my - g.T, Math.max(2, R - g.T)); ctx.clip('evenodd');
    const dk = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.62); dk.addColorStop(0, 'rgba(2,4,14,.55)'); dk.addColorStop(1, 'rgba(2,4,14,.12)');
    ctx.fillStyle = dk; ctx.fillRect(0, 0, W, H); ctx.restore();
  };
  // Grand Prix (Cote, 21 dic, con la imagen de referencia: «Me encanta que haya pasto, que haya borde»): por fuera del asfalto,
  // pasto verde vivo, en las curvas una barrera de neumáticos, el muro bajo rojo y blanco con su reja y, delante de las
  // tribunas, focos rojos y blancos con su luz. En las curvas hay más espacio (la escapatoria): todo se abre de a poco, sin
  // escalones. Va encima de la noche, para que los colores se vean vivos. Fuera del centro: no toca la pista ni el GC
  const drawGpBorde = (ctx, g) => {
    const { W, H, mx, my, R } = g; const lw = g.lw; const N = 48;
    const corners = [[W - mx - R, H - my - R, 0], [W - mx - R, my + R, -Math.PI / 2], [mx + R, my + R, Math.PI], [mx + R, H - my - R, Math.PI / 2]];
    const straights = [[mx + R, my, W - mx - R, my, 0, -1], [W - mx, my + R, W - mx, H - my - R, 1, 0], [W - mx - R, H - my, mx + R, H - my, 0, 1], [mx, H - my - R, mx, my + R, -1, 0]];
    const pr = (sv, cv) => (t) => sv + (cv - sv) * Math.sin(Math.PI * t); // de la recta (sv) a lo más ancho de la curva (cv)
    const at = (cx, cy, a0, f, t) => { const a = a0 + (t * Math.PI) / 2; const r = R + f(t); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const band = (s0, s1, c0, c1, fill) => { // una franja: en las rectas, de s0 a s1; en las curvas se abre hasta c0 a c1
      ctx.fillStyle = fill; ctx.beginPath();
      for (const [x0, y0, x1, y1, nx, ny] of straights) { ctx.moveTo(x0 + nx * s0, y0 + ny * s0); ctx.lineTo(x1 + nx * s0, y1 + ny * s0); ctx.lineTo(x1 + nx * s1, y1 + ny * s1); ctx.lineTo(x0 + nx * s1, y0 + ny * s1); ctx.closePath(); }
      for (const [cx, cy, a0] of corners) { const f0 = pr(s0, c0); const f1 = pr(s1, c1); for (let i = 0; i <= N; i++) { const p = at(cx, cy, a0, f0, i / N); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } for (let i = N; i >= 0; i--) { const p = at(cx, cy, a0, f1, i / N); ctx.lineTo(p[0], p[1]); } ctx.closePath(); }
      ctx.fill();
    };
    const line = (sv, cv, w, color, dash) => { // una línea a lo largo de todo el borde (el muro, la reja)
      ctx.lineWidth = w; ctx.strokeStyle = color; ctx.setLineDash(dash || []); ctx.beginPath();
      for (const [x0, y0, x1, y1, nx, ny] of straights) { ctx.moveTo(x0 + nx * sv, y0 + ny * sv); ctx.lineTo(x1 + nx * sv, y1 + ny * sv); }
      for (const [cx, cy, a0] of corners) { const f = pr(sv, cv); for (let i = 0; i <= N; i++) { const p = at(cx, cy, a0, f, i / N); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } }
      ctx.stroke(); ctx.setLineDash([]);
    };
    ctx.save();
    // el pasto, verde vivo y con franjas de corte
    band(0, lw * 0.5, 0, lw * 1.95, '#1d9e3a'); band(lw * 0.18, lw * 0.32, lw * 0.55, lw * 0.95, 'rgba(255,255,255,.08)');
    // la barrera de neumáticos en las curvas (dos filas, donde la escapatoria es ancha)
    const tr = lw * 0.2;
    for (const [cx, cy, a0] of corners) for (const [cv, ph] of [[lw * 1.5, 0], [lw * 1.78, 0.5]]) {
      const f = pr(lw * 0.3, cv); const n = Math.round(((R + cv) * Math.PI) / 2 / (tr * 2.05));
      for (let i = 0; i < n; i++) { const t = (i + ph) / n; if (Math.sin(Math.PI * t) < 0.42) continue; const p = at(cx, cy, a0, f, t);
        ctx.fillStyle = '#0d0d10'; ctx.beginPath(); ctx.arc(p[0], p[1], tr, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = Math.max(1, tr * 0.35); ctx.strokeStyle = i % 4 ? '#3c3d44' : '#e8e8ee'; ctx.beginPath(); ctx.arc(p[0], p[1], tr * 0.62, 0, Math.PI * 2); ctx.stroke(); }
    }
    // el muro bajo, rojo y blanco, con su sombra; detrás, la reja con sus postes
    line(lw * 0.66, lw * 2.12, lw * 0.32 + 2, 'rgba(0,0,0,.55)');
    line(lw * 0.64, lw * 2.1, lw * 0.3, '#f4f4f6'); line(lw * 0.64, lw * 2.1, lw * 0.3, '#e3121c', [lw * 0.9, lw * 0.9]);
    line(lw * 0.88, lw * 2.36, Math.max(1, lw * 0.07), 'rgba(205,210,222,.9)'); line(lw * 0.88, lw * 2.36, Math.max(2, lw * 0.16), 'rgba(205,210,222,.9)', [Math.max(1, lw * 0.08), lw * 0.7]);
    // los focos rojos y blancos delante de las tribunas, encendidos, con su luz sobre el público
    ctx.globalCompositeOperation = 'lighter';
    for (const [cx, cy, a0] of corners) {
      const f = pr(lw * 0.88, lw * 2.6); const n = 7;
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const p = at(cx, cy, a0, f, t); const red = i % 2 === 0; const rg = lw * 3.2;
        const gl = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rg); gl.addColorStop(0, red ? 'rgba(255,30,30,.95)' : 'rgba(255,255,255,.85)'); gl.addColorStop(0.3, red ? 'rgba(255,20,20,.4)' : 'rgba(255,250,235,.3)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl; ctx.fillRect(p[0] - rg, p[1] - rg, rg * 2, rg * 2);
        ctx.fillStyle = red ? '#ff4b4b' : '#ffffff'; ctx.beginPath(); ctx.arc(p[0], p[1], lw * 0.3, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  };
  // la luz de los focos sobre la pista (una mancha clara bajo cada torre)
  const drawFloodlight = (ctx, g) => {
    const { W, H } = g; const rr = Math.max(W, H) * 0.42;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of towersOf(g)) { const gl = ctx.createRadialGradient(x, y, 0, x, y, rr); gl.addColorStop(0, 'rgba(255,246,220,.13)'); gl.addColorStop(1, 'rgba(255,246,220,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H); }
    // Grand Prix de noche (imagen aprobada del estadio, 21 dic): el haz de cada torre de focos que baja sobre la pista.
    // Desde el 22 dic (Code 0) no va: en las curvas se veían como rayos que salían del centro; queda solo la luz suave de arriba
    if (false) for (const [x, y] of towersOf(g)) {
      const a = Math.atan2(H / 2 - y, W / 2 - x); const L = Math.hypot(W / 2 - x, H / 2 - y) * 1.1;
      for (const [da, k] of [[-0.3, 0.8], [0, 1], [0.3, 0.8]]) {
        const b = a + da; const sp = 0.09; const ex = x + Math.cos(b) * L; const ey = y + Math.sin(b) * L;
        const lg = ctx.createLinearGradient(x, y, ex, ey); lg.addColorStop(0, `rgba(255,248,228,${(0.16 * k).toFixed(3)})`); lg.addColorStop(0.55, `rgba(255,248,228,${(0.05 * k).toFixed(3)})`); lg.addColorStop(1, 'rgba(255,248,228,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b - sp) * L, y + Math.sin(b - sp) * L); ctx.lineTo(x + Math.cos(b + sp) * L, y + Math.sin(b + sp) * L); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  };
  // Grand Prix (imagen aprobada del estadio, 21 dic): papelitos de colores que caen sobre el estadio y la pista, livianos y sin
  // tapar el centro (la tabla y el QR); se dibujan debajo de los autos
  const GP_CF = ['#ff2a55', '#ffd23f', '#3fb8ff', '#2fe07a', '#b45cff', '#ffffff', '#ff8a3d'];
  let gpCfP = null;
  const gpConfeti = (ctx, g, now) => {
    const { W, H, mx, my, T } = g;
    if (!gpCfP) { let sd = 71; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; gpCfP = []; for (let i = 0; i < 120; i++) gpCfP.push({ x: rn(), y: rn(), v: 0.04 + rn() * 0.05, w: 0.6 + rn() * 1.4, ph: rn() * 6.3, r: rn() * 6.3, c: GP_CF[i % GP_CF.length] }); }
    const t = (now % 1000000) / 1000; const u = Math.max(4, g.lw * 0.34);
    ctx.save();
    for (const q of gpCfP) {
      const y = (((q.y + t * q.v) % 1) * (H + u * 4)) - u * 2; const x = q.x * W + Math.sin(t * q.w + q.ph) * u * 3;
      if (x > mx + T && x < W - mx - T && y > my + T && y < H - my - T) continue; // el centro, libre
      const fl = Math.cos(t * q.w * 3 + q.ph); // el papelito gira y brilla
      ctx.save(); ctx.translate(x, y); ctx.rotate(q.r + t * q.w); ctx.globalAlpha = 0.65 + 0.35 * Math.abs(fl); ctx.fillStyle = q.c;
      ctx.fillRect(-u * 0.5, (-u * 0.3) * Math.abs(fl), u, u * 0.6 * Math.max(0.15, Math.abs(fl))); ctx.restore();
    }
    ctx.restore();
  };
  // Grand Prix: la pista de asfalto de verdad (Cote, 22 dic: «la pista yo creo que tiene que ser como de asfalto»; la
  // referencia, el asfalto de su iRacing): grano fino de gris oscuro con piedrecitas claras y oscuras y manchas suaves de
  // otro tono, la goma oscura de la trazada, las líneas blancas gastadas y un leve brillo. El mosaico se arma una sola vez
  // en un canvas fuera de pantalla (y la pista entera solo al cambiar de tamaño, no en cada cuadro)
  let asfTile = null;
  const asfaltoTile = () => {
    if (asfTile) return asfTile;
    const S = 256; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
    let sd = 1931; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    x.fillStyle = '#34353a'; x.fillRect(0, 0, S, S);
    /* manchas suaves de otro tono (repetidas en los 4 lados, así el mosaico no muestra la unión) */
    for (let i = 0; i < 46; i++) {
      const cx = rn() * S; const cy = rn() * S; const r = 18 + rn() * 60; const lt = rn() < 0.5;
      const col = lt ? `rgba(130,132,140,${(0.08 + rn() * 0.1).toFixed(3)})` : `rgba(8,8,12,${(0.12 + rn() * 0.14).toFixed(3)})`;
      for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
        const gr = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2);
      }
    }
    /* el grano: cada pixel un poco más claro u oscuro, y piedrecitas sueltas */
    const im = x.getImageData(0, 0, S, S); const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = rn(); let k = (rn() + rn() + rn() - 1.5) * 13;
      if (v < 0.018) k += 26 + rn() * 26; else if (v < 0.04) k -= 20 + rn() * 12;
      d[i] = Math.max(0, Math.min(255, d[i] + k)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + k)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + k * 1.05));
    }
    x.putImageData(im, 0, 0);
    asfTile = c; return c;
  };
  /* el asfalto dentro de la pista (ya recortada), la goma de la trazada y el brillo */
  const drawGpAsfalto = (ctx, g) => {
    const { W, H, mx, my, T, R } = g; const ln = T / 4;
    ctx.fillStyle = ctx.createPattern(asfaltoTile(), 'repeat'); ctx.fillRect(0, 0, W, H);
    let sd = 577; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const loop = (inset) => { ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset)); };
    /* la goma de la trazada: una banda oscura y suave por carril, en tramos de largo distinto (no una raya pareja), más
       marcada en los 2 carriles del medio (los de la parrilla) */
    ctx.lineCap = 'round';
    for (let i = 0; i < 4 && !gpV(); i++) { /* (/gps, Cote 22 dic: el asfalto limpio, sin la goma por carril) */
      const mid = i === 1 || i === 2;
      for (let pss = 0; pss < 4; pss++) {
        const dash = []; for (let k = 0; k < 8; k++) dash.push(T * (1 + rn() * 4), T * (0.3 + rn() * 2));
        ctx.setLineDash(dash); ctx.lineDashOffset = rn() * T * 10;
        ctx.lineWidth = Math.max(2, ln * (0.3 + rn() * 0.3)); ctx.strokeStyle = `rgba(6,6,8,${((mid ? 0.1 : 0.06) + rn() * 0.04).toFixed(3)})`;
        loop(ln * (i + 0.5 + (rn() - 0.5) * 0.2)); ctx.stroke();
      }
    }
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
    /* en las curvas la goma se junta: una banda oscura y suave del vértice hacia afuera */
    const corners = [[W - mx - R, H - my - R, 0], [W - mx - R, my + R, -Math.PI / 2], [mx + R, my + R, Math.PI], [mx + R, H - my - R, Math.PI / 2]];
    for (const [cx, cy, a0] of corners) {
      for (let k = 0; k < 5; k++) {
        const rad = Math.max(2, R - T + ln * (0.6 + k * 0.55)); ctx.lineWidth = ln * (0.9 - k * 0.1); ctx.strokeStyle = `rgba(6,6,8,${(0.07 - k * 0.008).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(cx, cy, rad, a0 + 0.15, a0 + Math.PI / 2 - 0.15); ctx.stroke();
      }
    }
    /* el leve brillo: un degradé suave y continuo de arriba a la izquierda hacia abajo a la derecha */
    const sh = ctx.createLinearGradient(0, 0, W, H * 0.6); sh.addColorStop(0, 'rgba(225,232,255,.05)'); sh.addColorStop(0.5, 'rgba(225,232,255,.025)'); sh.addColorStop(1, 'rgba(225,232,255,0)'); /* un degradé amplio, sin bordes */
    ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
  };
  /* las líneas blancas gastadas: encima de la línea pintada, tramitos cortos del mismo asfalto */
  const gpGastar = (ctx, path, lw) => {
    let sd = 911; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const dash = []; for (let k = 0; k < 24; k++) dash.push(1 + rn() * 3, 2 + rn() * 9);
    ctx.save(); ctx.strokeStyle = ctx.createPattern(asfaltoTile(), 'repeat'); ctx.lineWidth = lw * 1.05; ctx.globalAlpha = 0.6; ctx.setLineDash(dash); path(); ctx.stroke();
    ctx.globalAlpha = 0.3; ctx.lineWidth = lw * 0.5; ctx.setLineDash(dash.slice(3).concat(dash.slice(0, 3))); path(); ctx.stroke(); ctx.restore();
  };
  const drawTrack = (ctx, g, venue, pista) => {
    const { W, H, mx, my, T, R } = g; const vc = VCOLOR[venue] || '#f4bf5a'; const P = PISTAS[pista] || PISTAS.base;
    const ri = Math.max(2, R - T);
    const ring = () => { ctx.beginPath(); roundRect(ctx, mx, my, W - mx, H - my, R); roundRect(ctx, mx + T, my + T, W - mx - T, H - my - T, ri); };
    ctx.clearRect(0, 0, W, H);
    if (g.mode !== 'phone' && g.mode !== 'mini') { drawGrass(ctx, g); drawStands(ctx, g); drawFlags(ctx, g); }
    // La final: un halo dorado alrededor de la pista
    if (P.brillo) { ctx.save(); ctx.shadowColor = 'rgba(244,191,90,.55)'; ctx.shadowBlur = T * 0.55; ring(); ctx.fillStyle = '#141319'; ctx.fill('evenodd'); ctx.restore(); }
    // El piso, con su sombra sobre el fondo
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = T * 0.3; ctx.shadowOffsetY = T * 0.06;
    ring(); const asf = ctx.createLinearGradient(0, 0, 0, H); asf.addColorStop(0, P.a[0]); asf.addColorStop(0.5, P.a[1]); asf.addColorStop(1, P.a[2]);
    ctx.fillStyle = asf; ctx.fill('evenodd'); ctx.restore();
    ctx.save(); ring(); ctx.clip('evenodd');
    // El grano del piso (puntitos fijos; en la tierra, más gruesos)
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const n = Math.round((W * H) / (P.huellas ? 1600 : 3200)); const gz = P.huellas ? 2.4 : 1.5;
    if (g.gp) drawGpAsfalto(ctx, g); /* Grand Prix: asfalto de verdad (Cote, 22 dic) en vez de los puntitos */
    else for (let i = 0; i < n; i++) { ctx.fillStyle = rnd() < 0.5 ? P.grano[0] : P.grano[1]; ctx.fillRect(rnd() * W, rnd() * H, gz, gz); }
    // Tierra: manchas más oscuras y huellas de neumáticos a lo largo de la pista
    if (P.huellas) {
      for (let i = 0; i < 26 && !g.carr; i++) { ctx.fillStyle = 'rgba(40,22,8,.16)'; ctx.beginPath(); ctx.ellipse(rnd() * W, rnd() * H, T * (0.4 + rnd() * 0.8), T * (0.15 + rnd() * 0.3), rnd() * Math.PI, 0, Math.PI * 2); ctx.fill(); }
      ctx.lineWidth = Math.max(1.5, g.lw * 0.16); ctx.strokeStyle = 'rgba(40,22,8,.28)';
      for (const f of g.carr ? [] : [0.55, 0.85, 2.35, 2.7, 3.6]) { const inset = g.lw * f; ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset)); ctx.stroke(); }
    }
    // Cemento claro: las losas, con sus juntas
    if (P.losas) {
      ctx.lineWidth = Math.max(1, g.lw * 0.05); ctx.strokeStyle = 'rgba(0,0,0,.16)';
      const step = T * 1.1; ctx.beginPath();
      for (let x = mx; x < W - mx; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = my; y < H - my; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      for (let i = 0; i < 18; i++) { ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.beginPath(); ctx.ellipse(rnd() * W, rnd() * H, T * (0.3 + rnd() * 0.6), T * (0.2 + rnd() * 0.3), rnd() * Math.PI, 0, Math.PI * 2); ctx.fill(); }
    }
    // Calle: grietas, tapas de alcantarilla y hoyos
    if (P.hoyos) {
      ctx.lineWidth = Math.max(1, g.lw * 0.05); ctx.strokeStyle = 'rgba(0,0,0,.45)';
      for (let i = 0; i < 22; i++) { let x = rnd() * W; let y = rnd() * H; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * T * 0.7; y += (rnd() - 0.5) * T * 0.7; ctx.lineTo(x, y); } ctx.stroke(); }
      const ptAt = (lane, f) => pointAt(laneRect(g, lane), f);
      for (let i = 0; i < 14; i++) {
        const p = ptAt(rnd() * 4.2, rnd()); const rx = g.lw * (0.22 + rnd() * 0.22); const ry = rx * (0.6 + rnd() * 0.3);
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = Math.max(1, rx * 0.18); ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const p = ptAt(rnd() * 4.2, rnd()); const r0 = g.lw * 0.34;
        ctx.fillStyle = '#3a3b40'; ctx.beginPath(); ctx.arc(p.x, p.y, r0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = Math.max(1, r0 * 0.12); ctx.stroke();
        ctx.beginPath(); for (let k = -2; k <= 2; k++) { ctx.moveTo(p.x - r0 * 0.7, p.y + k * r0 * 0.28); ctx.lineTo(p.x + r0 * 0.7, p.y + k * r0 * 0.28); } ctx.stroke();
      }
    }
    // La final: rayos de luz dorada que cruzan la pista y destellos sobre el negro
    if (P.brillo) {
      for (const [x0, ww] of [[0.18, 0.12], [0.52, 0.2], [0.8, 0.09]]) {
        const gx = ctx.createLinearGradient(W * x0 - W * ww, 0, W * x0 + W * ww, 0);
        gx.addColorStop(0, 'rgba(244,191,90,0)'); gx.addColorStop(0.5, 'rgba(244,191,90,.13)'); gx.addColorStop(1, 'rgba(244,191,90,0)');
        ctx.save(); ctx.translate(W * x0, H / 2); ctx.transform(1, 0, -0.45, 1, 0, 0); ctx.translate(-W * x0, -H / 2); ctx.fillStyle = gx; ctx.fillRect(W * x0 - W * ww, -H, W * ww * 2, H * 3); ctx.restore();
      }
      for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,214,120,${(0.2 + rnd() * 0.5).toFixed(2)})`; const z = 1 + rnd() * 2.2; ctx.fillRect(rnd() * W, rnd() * H, z, z); }
    }
    // El nombre del lugar, grande y pintado en el piso de la recta de arriba (como en los circuitos de verdad)
    if (false && P.nombre && g.mode !== 'mini') { // desde el 19 dic el nombre no va pintado en la pista (Cote: «que no lo diga ahí»): va en el cartel del juego, junto a la carrera
      const fs = Math.round(T * 0.62); ctx.font = `900 ${fs}px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = P.brillo ? 'rgba(244,191,90,.30)' : pista === 'cemento' ? 'rgba(20,22,28,.20)' : pista === 'tierra' ? 'rgba(255,236,200,.16)' : 'rgba(255,255,255,.13)';
      const txt = P.nombre.toUpperCase().split('').join('\u200a'); ctx.fillText(txt, W / 2, my + T / 2);
    }
    drawRealism(ctx, g, P, rnd);
    // Las líneas de los carriles: muy suaves (en una pista de verdad casi no se ven); en la calle, las del medio
    // Grand Prix (Cote por Duet, 20 dic: «las líneas deberían marcar por lo menos tres espacios… del ancho de los autos… de cada
    // borde, las líneas tienen que ser exactas»; «el auto tiene que pasar por esas líneas y le tiene que sobrar un poco de
    // espacio»): los 5 carriles de borde a borde, cada uno de un quinto exacto del ancho, con las 4 líneas que los separan
    // siempre a la misma distancia de los bordes (también en las curvas: el mismo centro que el borde) y bien visibles
    if (g.carr) {
      // las 2 líneas finas y discretas, sin cortes (Code 0 por Cote, 20 dic: «solo 2, delgadas y discretas», como la ilustración v8)
      ctx.setLineDash([]); ctx.lineWidth = Math.max(1, g.lw * 0.025); ctx.strokeStyle = pista === 'cemento' ? 'rgba(30,32,38,.3)' : pista === 'tierra' ? 'rgba(255,240,210,.25)' : 'rgba(255,255,255,.16)';
      // Grand Prix (decisión 2 de Cote, 20 dic): 3 espacios, con 2 líneas a la misma distancia de cada borde
      for (let i = 1; i < 4 && !gpV(); i++) { const inset = (T * i) / 4; /* (/gps, Cote 22 dic: «sin líneas de la pista. Como en la Fórmula 1»: el asfalto limpio) */ /* 4 carriles (Cote, 22 dic; antes 3 espacios) */ ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset)); ctx.stroke(); if (g.gp) gpGastar(ctx, () => { ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset)); }, ctx.lineWidth); }
    }
    ctx.setLineDash([g.lw * 0.9, g.lw * 0.7]); ctx.lineWidth = Math.max(1, g.lw * (P.hoyos ? 0.07 : 0.04)); ctx.strokeStyle = P.linea; ctx.globalAlpha = P.hoyos ? 1 : 0.35;
    for (let i = 1; i < 5 && !g.carr; i++) { if (P.hoyos && i !== 2 && i !== 3) continue; const inset = g.lw * (P.hoyos ? i * 1 + (i === 2 ? 0.1 : -0.1) : i); ctx.beginPath(); roundRect(ctx, mx + inset, my + inset, W - mx - inset, H - my - inset, Math.max(2, R - inset)); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    // Los pianos de las curvas, por fuera y por dentro, con relieve (sombra abajo y brillo arriba)
    const kw = Math.max(3, g.lw * 0.42);
    const pianos = () => { const corners = [[W - mx - R, H - my - R, 0], [W - mx - R, my + R, -Math.PI / 2], [mx + R, my + R, Math.PI], [mx + R, H - my - R, Math.PI / 2]];
    for (const [cx, cy, a0] of corners) {
      for (const rad of g.carr ? [R + kw / 2, ri - kw / 2] : [R - kw / 2, ri + kw / 2]) {
        if (rad <= kw) continue;
        ctx.lineWidth = kw * (g.carr ? 1 : 1.35); ctx.beginPath(); ctx.arc(cx, cy, rad, a0 - 0.08, a0 + Math.PI / 2 + 0.08); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
        ctx.lineWidth = kw; ctx.beginPath(); ctx.arc(cx, cy, rad, a0 - 0.08, a0 + Math.PI / 2 + 0.08); ctx.strokeStyle = P.piano[0]; ctx.stroke();
        ctx.setLineDash([kw * 1.3, kw * 1.3]); ctx.beginPath(); ctx.arc(cx, cy, rad, a0 - 0.08, a0 + Math.PI / 2 + 0.08); ctx.strokeStyle = P.piano[1]; ctx.stroke(); ctx.setLineDash([]);
        ctx.lineWidth = Math.max(1, kw * 0.18); ctx.beginPath(); ctx.arc(cx, cy, rad - kw * 0.32, a0 - 0.08, a0 + Math.PI / 2 + 0.08); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
      }
    } };
    if (!g.carr) pianos();
    if (g.mode !== 'phone' && g.mode !== 'mini') drawFloodlight(ctx, g); // dentro del recorte de la pista
    ctx.restore();
    if (P.noche && g.mode !== 'phone' && g.mode !== 'mini') drawNight(ctx, g);
    if (g.gp && g.mode !== 'phone' && g.mode !== 'mini') drawGpBorde(ctx, g); // Grand Prix: pasto, neumáticos, muro, reja y focos (21 dic)
    if (g.carr) pianos(); // Grand Prix: los pianos por fuera del asfalto, así los 5 carriles quedan enteros también en las curvas
    // Los bordes: por fuera el del lugar y el color del local por dentro
    ctx.lineWidth = Math.max(2, g.lw * (P.brillo ? 0.18 : 0.1));
    if (P.brillo) { ctx.save(); ctx.shadowColor = 'rgba(244,191,90,.9)'; ctx.shadowBlur = g.lw * 0.9; }
    ctx.beginPath(); roundRect(ctx, mx, my, W - mx, H - my, R); ctx.strokeStyle = P.borde; ctx.stroke();
    if (P.brillo) { ctx.restore(); ctx.lineWidth = Math.max(1, g.lw * 0.06); ctx.beginPath(); roundRect(ctx, mx + g.lw * 0.3, my + g.lw * 0.3, W - mx - g.lw * 0.3, H - my - g.lw * 0.3, Math.max(2, R - g.lw * 0.3)); ctx.strokeStyle = 'rgba(244,191,90,.55)'; ctx.stroke(); }
    ctx.lineWidth = Math.max(2, g.lw * 0.1);
    ctx.beginPath(); roundRect(ctx, mx + T, my + T, W - mx - T, H - my - T, ri); ctx.strokeStyle = rgba(vc, 0.95); ctx.stroke();
    // La meta: franja a cuadros que cruza la pista abajo al medio
    const cx = pointAt(laneRect(g, 2), 0).x; const sq = Math.max(3, g.lw / 3); const y0 = H - my - T; // (/gps ronda 7: en la línea, GP_META_M)
    const mcols = g.gp ? 3 : 2; // Grand Prix: la meta a cuadros más ancha, de 3 columnas (21 dic)
    for (let r = 0; r < Math.ceil(T / sq); r++) for (let c = 0; c < mcols; c++) { ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'; ctx.fillRect(cx - (sq * mcols) / 2 + c * sq, y0 + r * sq, sq, Math.min(sq, H - my - (y0 + r * sq))); }
    ctx.fillStyle = '#f4bf5a'; ctx.fillRect(cx - sq * 1.4, y0 - g.lw * 0.9, sq * 0.5, g.lw * 0.9);
    // META y el nombre del circuito, más grandes y con un borde oscuro para que se lean en la tele (Cote, 14 dic)
    ctx.font = `800 ${Math.round(g.lw * 0.82)}px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, g.lw * 0.16); ctx.strokeStyle = 'rgba(8,7,12,.85)';
    ctx.strokeText('META', cx - sq * 0.6, y0 - g.lw * 0.12); ctx.fillStyle = '#f4bf5a'; ctx.fillText('META', cx - sq * 0.6, y0 - g.lw * 0.12);
    // El nombre del circuito, abajo a la izquierda de la meta, sobre la pista
    if (false && P.nombre) { ctx.textAlign = 'right'; const tx = P.nombre.toUpperCase().split('').join('\u200a'); ctx.strokeText(tx, cx - sq * 2.2, y0 - g.lw * 0.12); ctx.fillStyle = '#f4f1ea'; ctx.fillText(tx, cx - sq * 2.2, y0 - g.lw * 0.12); }
  };

  // ---------- Un auto de Fórmula 1 visto desde arriba, mirando hacia +x ----------
  // Se dibuja una vez por color y tamaño en un lienzo aparte; en cada cuadro solo se copia girado (liviano para la tele).
  // El dibujo del auto, centrado en (0, 0), en unidades del dibujo (66 x 26)
  // Los autos un poco más gordos de cuerpo y con colores fuertes (Cote, 19 dic: «un poquito más gordos… colores mucho más
  // fuertes porque si no, no se distinguen bien»): carrocería más ancha, el color del equipo pleno (sin oscurecerlo a la
  // mitad) y un borde oscuro que lo despega de la pista
  const carShape = (x, color, n) => {
    const dark = shade(color, -0.3); const light = shade(color, 0.3);
    // sombra
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(2, 2.5, 32, 15, 0, 0, Math.PI * 2); x.fill();
    // Un contorno blanco con un halo del color del equipo, para que el auto resalte sobre el asfalto oscuro (Cote, 19 dic:
    // «los autos se vean un poquito más llamativos… falta contraste»)
    x.beginPath();
    for (const [tx, tw] of [[-26, 11], [12, 9]]) for (const ty of [-17, 10]) x.rect(tx, ty, tw, 7);
    x.rect(-32, -15, 6, 30); x.rect(24, -16, 6, 32);
    x.moveTo(-28, -6); x.lineTo(-13, -12.5); x.lineTo(5, -12.5); x.lineTo(10, -6); x.lineTo(26, -3.5); x.lineTo(31, 0); x.lineTo(26, 3.5); x.lineTo(10, 6); x.lineTo(5, 12.5); x.lineTo(-13, 12.5); x.lineTo(-28, 6); x.closePath();
    x.lineJoin = 'round'; x.globalAlpha = 0.55; x.strokeStyle = light; x.lineWidth = 9; x.stroke(); x.globalAlpha = 1;
    x.strokeStyle = '#fff'; x.lineWidth = 4.2; x.stroke(); x.fillStyle = '#fff'; x.fill();
    // neumáticos
    x.fillStyle = '#121214';
    for (const [tx, tw] of [[-26, 11], [12, 9]]) for (const ty of [-17, 10]) { x.fillRect(tx, ty, tw, 7); }
    x.fillStyle = 'rgba(255,255,255,.2)'; for (const [tx, tw] of [[-26, 11], [12, 9]]) for (const ty of [-17, 10]) x.fillRect(tx + 1, ty + 1, tw - 2, 1.2);
    // alerón de atrás y de adelante, del color del equipo
    x.fillStyle = color; x.fillRect(-32, -15, 6, 30); x.fillStyle = '#fff'; x.fillRect(-32, -15, 6, 3); x.fillRect(-32, 12, 6, 3);
    x.fillStyle = color; x.fillRect(24, -16, 6, 32); x.fillStyle = '#fff'; x.fillRect(24, -16, 6, 3); x.fillRect(24, 13, 6, 3);
    x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 1; x.strokeRect(-32, -15, 6, 30); x.strokeRect(24, -16, 6, 32);
    // la carrocería (pontones, motor y nariz), más ancha
    const body = x.createLinearGradient(0, -12, 0, 12); body.addColorStop(0, light); body.addColorStop(0.35, color); body.addColorStop(0.7, color); body.addColorStop(1, dark);
    x.fillStyle = body; x.beginPath();
    x.moveTo(-28, -6); x.lineTo(-19, -7.5); x.lineTo(-13, -12.5); x.lineTo(5, -12.5); x.lineTo(10, -6); x.lineTo(26, -3.5); x.lineTo(31, 0);
    x.lineTo(26, 3.5); x.lineTo(10, 6); x.lineTo(5, 12.5); x.lineTo(-13, 12.5); x.lineTo(-19, 7.5); x.lineTo(-28, 6); x.closePath(); x.fill();
    x.lineWidth = 1.6; x.strokeStyle = 'rgba(0,0,0,.7)'; x.stroke();
    // una franja blanca a lo largo, para que el color se lea todavía más
    x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(10, -1.2, 16, 2.4);
    // brazos de las ruedas
    x.strokeStyle = '#111'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(16, -4); x.lineTo(16, -10); x.moveTo(16, 4); x.lineTo(16, 10); x.moveTo(-21, -6); x.lineTo(-21, -10); x.moveTo(-21, 6); x.lineTo(-21, 10); x.stroke();
    // cabina y casco
    x.fillStyle = '#0c0b12'; x.beginPath(); x.ellipse(-1, 0, 8, 5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#f4f1ea'; x.beginPath(); x.arc(-2, 0, 3.6, 0, Math.PI * 2); x.fill(); x.fillStyle = color; x.fillRect(-0.6, -1.5, 2.8, 3);
    // el número, en un círculo blanco sobre el motor (solo en el desempate; los equipos van por color, sin número: Cote, 13 dic)
    if (n) {
      x.fillStyle = '#fff'; x.beginPath(); x.arc(-13, 0, 5.4, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#0c0b12'; x.font = '900 8.5px Manrope, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(n), -13, 0.6);
    }
  };
  // Grand Prix (decisión 3 de Cote, 20 dic): autitos chocadores, «no tan redondos… más competitivos»: un poco más largos,
  // el parachoques de goma alrededor, las ruedas salidas hacia afuera, alerón atrás y el color del equipo pleno
  // Los autos aprobados por Cote (Code 0, 20 dic: «Apruebo los autos»): los dibujos de public/gpsim/img/gp-auto-<color>.png, vistos
  // desde arriba y mirando a la derecha; cada uno según el color de su equipo (el dibujo propio de antes, fuera: «No parece un auto»)
  const GP_SPR = { '#e5413a': 'rojo', '#3fb8ea': 'celeste', '#2fb35a': 'verde', '#f2c12e': 'amarillo', '#9b5de5': 'morado' };
  // Los autos de la tele y el GC (punto 31 de Cote, 21 dic: «parecen fantasmas de Pac-Man»; consejo: sim racing + diseñador):
  // dibujados desde el modelo 3D aprobado (public/gp-auto3d.js) con la cámara inclinada a 57°, en 32 rumbos, como en Micro
  // Machines: el auto no se gira, se elige el dibujo según hacia dónde va. Una hoja por color, public/gpsim/img/gp-auto-<color>-hoja.png:
  // 8 x 4 cuadros de 320 px; el cuadro i mira al rumbo i * 360° / 32 (0 = a la derecha, en el sentido del reloj). El auto va
  // centrado en su cuadro; de punta a cola (con su borde claro) mide 192 px del cuadro. En alta definición (Cote, 21 dic: «tiene
  // que verse como el conejo real compitiendo. Con ese porte, pero con la imagen real de él. Y en alta definición»): cuadros
  // del doble que antes (160), dibujados al cuádruple y achicados, cámara de estadio a 42° y el conejo oficial grande, del
  // mismo porte en pantalla
  const GP_FR = 320; const GP_FRL = 192; const GP_LW = 2.5; // largo del auto = 2,5 veces wpx: 60 px en la tele de 720 de alto (wpx ≈ 24), crece con la pista
  const gpImgs = {};
  const gpImg = (color) => {
    const n = GP_SPR[String(color).toLowerCase()]; if (!n) return null;
    if (!gpImgs[n]) { const im = new Image(); im.src = `/gpsim/img/gp-auto-${n}-hoja.png`; gpImgs[n] = im; }
    return gpImgs[n].complete && gpImgs[n].naturalWidth ? gpImgs[n] : null;
  };
  // El dibujo del rumbo h (radianes, como el giro del lienzo), con el largo L en pantalla, centrado en (0, 0) y sin girar
  const carShapeGP = (x, color, h, L) => {
    const im = gpImg(color);
    if (!im) { x.save(); x.rotate(h); x.fillStyle = color; x.beginPath(); x.ellipse(0, 0, L * 0.5, L * 0.27, 0, 0, Math.PI * 2); x.fill(); x.restore(); return; } // mientras carga el dibujo
    let i = Math.round((h / (Math.PI * 2)) * 32) % 32; if (i < 0) i += 32;
    const sz = (GP_FR * L) / GP_FRL;
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; // al achicar el cuadro HD, sin serrucho
    x.drawImage(im, (i % 8) * GP_FR, Math.floor(i / 8) * GP_FR, GP_FR, GP_FR, -sz / 2, -sz / 2, sz, sz);
  };
  // El turbo del público, encendido sobre el dibujo (Cote por Code 0, 21 dic: «un turbo circular… le dirá la potencia de la
  // gente cuando hace tap»): la luz cian de la turbina de atrás, bajo el alerón, según la batería (0..1; 1 = llena o turbo).
  // Va donde está la turbina en el dibujo de ese rumbo (cámara a 50°, 43 px por unidad del modelo en el cuadro de 320): atrás y
  // a la altura del alerón, nunca debajo del auto. Se ve entera cuando el auto se aleja y de canto cuando va de lado; cuando
  // viene hacia la cámara la tapa la carrocería
  const gpTurboLuz = (x, h, L, lvl) => {
    const vis = Math.max(0, Math.min(1, 0.3 - Math.sin(h))); if (vis <= 0) return;
    const k = (43 * L) / GP_FRL; const d = 1.8; const yT = 1.02; const e = (50 * Math.PI) / 180;
    const tx = -d * Math.cos(h) * k; const ty = -(yT * Math.cos(e) + d * Math.sin(h) * Math.sin(e)) * k;
    const n = Math.max(0, Math.min(1, lvl)); const pu = n >= 1 ? 0.85 + 0.15 * Math.sin(Date.now() / 70) : 1;
    const r = 0.26 * k * (1 + 0.7 * n) * pu; const a = vis * (0.18 + 0.72 * n);
    x.save(); x.globalCompositeOperation = 'lighter';
    const gl = x.createRadialGradient(tx, ty, 0, tx, ty, r * 1.9); gl.addColorStop(0, `rgba(200,255,255,${a.toFixed(3)})`); gl.addColorStop(0.35, `rgba(63,240,255,${(a * 0.8).toFixed(3)})`); gl.addColorStop(1, 'rgba(63,240,255,0)');
    x.fillStyle = gl; x.beginPath(); x.arc(tx, ty, r * 1.9, 0, Math.PI * 2); x.fill();
    if (n > 0.05) { x.lineWidth = Math.max(1, k * 0.05); x.strokeStyle = `rgba(160,250,255,${(a * 0.9).toFixed(3)})`; x.beginPath(); x.arc(tx, ty, r * 0.75, 0, Math.PI * 2 * n); x.stroke(); } // el aro se llena con la batería
    x.restore();
  };
  // La llama azul del turbo (Cote, 1 ene: «hay que agregarle a los autos ese color azul que le sale eh, cuando el público les
  // carga el turbo»), la misma del tráiler y de la vista 3D (gp-auto3d.js): mientras el turbo del público está encendido, la
  // llama sale de la turbina hacia atrás (azul oscuro afuera, azul al medio, núcleo celeste, tiembla), con la luz azul en el
  // asfalto bajo la cola y la estela azul por el suelo. Con la misma cámara de 50° del dibujo (gpTurboLuz). suelo: la luz y
  // la estela (se dibujan antes que el auto); si no, la llama (encima del auto cuando se ve la turbina; si no, antes)
  const gpTurboLlama = (x, h, L, suelo) => {
    const k = (43 * L) / GP_FRL; const e = (50 * Math.PI) / 180; const se = Math.sin(e); const ce = Math.cos(e);
    const bx = -Math.cos(h); const by = -Math.sin(h) * se; // hacia atrás, en la pantalla
    const t = Date.now() / 1000; const fk = 0.5 + 0.5 * Math.sin(t * 53) * Math.sin(t * 31 + 1); const Lm = 4.3 * k; // el largo del auto
    x.save(); x.globalCompositeOperation = 'lighter';
    const blob = (cx, cy, r, col, a) => { if (a <= 0.01 || r <= 0.5) return; const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, `rgba(${col},${a.toFixed(3)})`); gr.addColorStop(0.3, `rgba(${col},${(a * 0.75).toFixed(3)})`); gr.addColorStop(0.65, `rgba(${col},${(a * 0.2).toFixed(3)})`); gr.addColorStop(1, `rgba(${col},0)`); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
    if (suelo) {
      const gx0 = bx * 0.9 * k; const gy0 = by * 0.9 * k; // la cola, en el suelo
      x.save(); x.translate(gx0, gy0); x.scale(1, 0.55 + 0.45 * ce); const gr = x.createRadialGradient(0, 0, 0, 0, 0, Lm * 0.5); gr.addColorStop(0, `rgba(26,92,255,${(0.55 + 0.15 * fk).toFixed(3)})`); gr.addColorStop(1, 'rgba(26,92,255,0)'); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, Lm * 0.5, 0, Math.PI * 2); x.fill(); x.restore();
      const ex = gx0 + bx * Lm * 1.6; const ey = gy0 + by * Lm * 1.6; const gl = x.createLinearGradient(gx0, gy0, ex, ey); gl.addColorStop(0, 'rgba(26,92,255,.5)'); gl.addColorStop(0.35, 'rgba(26,92,255,.28)'); gl.addColorStop(1, 'rgba(26,92,255,0)');
      x.strokeStyle = gl; x.lineCap = 'round'; x.lineWidth = Lm * 0.16; x.beginPath(); x.moveTo(gx0, gy0); x.lineTo(ex, ey); x.stroke();
      x.restore(); return;
    }
    const d = 1.8 + 0.12; const tx = bx * d * k; const ty = -1.02 * ce * k + by * d * k; // la boca de la turbina (gpTurboLuz)
    const len = Lm * (1.35 + 0.3 * fk);
    blob(tx, ty, Lm * (0.75 + 0.15 * fk) * 0.5, '42,116,255', 0.75); // el brillo que baña la cola
    const capa = (n, d0, d1, s0, s1, a0, a1, col, jit) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; const dd = (d0 + (d1 - d0) * u) * len; const j = jit ? Math.sin(t * 40 + i * 1.7) * jit * u * Lm * 0.04 : 0; blob(tx + bx * dd, ty + by * dd + j, (s0 + (s1 - s0) * u) * Lm * 0.5, col, a0 + (a1 - a0) * u); } };
    capa(11, 0.04, 1.0, 0.55, 0.24, 0.85, 0.0, '10,36,255', 1.2); // (más fuerte que en el tráiler, como en la 3D)
    capa(9, 0.02, 0.62, 0.36, 0.15, 0.9, 0.2, '26,132,255', 0.6);
    capa(5, 0, 0.28, 0.22, 0.09, 1, 0.5, '160,236,255', 0);
    capa(2, 0.02, 0.12, 0.12, 0.07, 0.9, 0.6, '235,252,255', 0); // el centro casi blanco
    x.restore();
  };
  const carSprites = {};
  const carSprite = (color, n, wpx, dpr, gp) => {
    if (gp) { const L = wpx * GP_LW; return { gp: true, color, L, Wd: L * 0.53, cw: L, ch: L }; } // Grand Prix: el dibujo sale de la hoja en cada cuadro
    const key = `${color}|${n}|${Math.round(wpx * 10)}|${dpr}`;
    if (carSprites[key]) return carSprites[key];
    const k = wpx / 26; const L = 68 * k; const Wd = 38 * k; // el dibujo mide 66 x 34 (más el margen de la sombra)
    const cw = 78 * k; const ch = 46 * k; // la imagen, con lugar para el contorno y el halo
    const c = document.createElement('canvas'); c.width = Math.ceil(cw * dpr); c.height = Math.ceil(ch * dpr);
    const x = c.getContext('2d'); x.scale(dpr * k, dpr * k); x.translate(39, 23);
    carShape(x, color, n);
    carSprites[key] = { c, L, Wd, cw, ch };
    return carSprites[key];
  };
  // ¡Trin! de la estrella del público: dos campanitas agudas (en las pantallas y en el celular de quien la manda)
  const trin = (ac, out, t) => {
    for (const [f, d] of [[1568, 0], [2093, 0.09]]) {
      const o = ac.createOscillator(); const gn = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
      gn.gain.setValueAtTime(0.0001, t + d); gn.gain.exponentialRampToValueAtTime(0.35, t + d + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.5);
      o.connect(gn); gn.connect(out); o.start(t + d); o.stop(t + d + 0.55);
    }
  };
  const drawCar = (ctx, px, py, h, sp, o) => {
    ctx.save(); ctx.translate(px, py); ctx.rotate(h);
    // con la barra, un brillo dorado debajo; con el turbo, el escape encendido (sin estela)
    // (Grand Prix: sin brillo, reflejo ni sombra debajo del auto: Cote, 21 dic, «ese reflejo abajo no tiene ningún sentido»)
    if (o.glow > 0.05 && !sp.gp) { ctx.beginPath(); ctx.ellipse(0, 0, sp.L * 0.55, sp.Wd * 0.62, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,196,64,${(0.45 * o.glow).toFixed(2)})`; ctx.fill(); }
    if (o.turbo && !o.star && !(sp.gp && o.tu)) { ctx.beginPath(); ctx.ellipse(-sp.L * (sp.gp ? 0.56 : 0.5), 0, sp.L * 0.12, sp.Wd * 0.18, 0, 0, Math.PI * 2); ctx.fillStyle = '#ffb020'; ctx.fill(); }
    // (Grand Prix: sin las rayas de «viento» del aspirado debajo de cada auto: Cote, 21 dic, punto 31)
    // con la estrella del público, fuego por el escape (Cote, 19 dic: «¡Trin! Y luego sale fuego y anda más rápido»)
    if (o.star) {
      const fl = 0.75 + 0.25 * Math.sin(Date.now() / 45); const fx = -sp.L * 0.48; const fw = sp.L * (0.55 + 0.2 * fl);
      for (const [len, wid, col] of [[1, 0.42, 'rgba(255,80,20,.85)'], [0.7, 0.28, 'rgba(255,170,30,.95)'], [0.4, 0.15, 'rgba(255,245,180,1)']]) {
        ctx.beginPath(); ctx.moveTo(fx, -sp.Wd * wid); ctx.quadraticCurveTo(fx - fw * len * 0.55, -sp.Wd * wid * 0.6, fx - fw * len, 0); ctx.quadraticCurveTo(fx - fw * len * 0.55, sp.Wd * wid * 0.6, fx, sp.Wd * wid); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      }
    }
    // En el GC el auto se dibuja directo, con sus bordes nítidos en cualquier ángulo (Cote, 14 dic: «los autos del GC se
    // ven un poco borrosos»): la imagen guardada, al girarla y achicarla en cada cuadro, quedaba suave. Son pocos trazos
    if (sp.gp) { ctx.rotate(-h); const llV = o.tu && Math.sin(h) < 0.3; if (o.tu) { gpTurboLlama(ctx, h, sp.L, true); if (!llV) gpTurboLlama(ctx, h, sp.L, false); } carShapeGP(ctx, sp.color, h, sp.L); gpTurboLuz(ctx, h, sp.L, o.glow >= 1 ? 1 : Math.min(1, (o.glow || 0) * 2)); if (llV) gpTurboLlama(ctx, h, sp.L, false); } // (o.tu: el turbo encendido, la llama azul: gpTurboLlama) // la batería (glow llega como % / 200; 1 = llena o turbo) // Grand Prix: el dibujo de su rumbo, sin girarlo (la luz y la cámara quedan fijas)
    else if (o.vec) { const k = sp.L / 66; ctx.scale(k, k); carShape(ctx, o.vec.color, o.vec.n); } else ctx.drawImage(sp.c, -sp.cw / 2, -sp.ch / 2, sp.cw, sp.ch);
    ctx.restore();
    if (o.star) { // y la estrella sobre el auto
      const R = sp.L * 0.26 * (1 + 0.08 * Math.sin(Date.now() / 90)); const cy = py - sp.L * 0.62;
      ctx.save(); ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? R * 0.45 : R; ctx.lineTo(px + rr * Math.cos(a), cy + rr * Math.sin(a)); } ctx.closePath();
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = Math.max(1.5, R * 0.14); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  };
  // El número de cada auto, siempre derecho, del lado de adentro de la pista
  // Cada etiqueta se dibuja una vez como imagen y después solo se copia (Code 0, 13 dic: era lo más pesado de cada cuadro)
  const tagSprites = {}; let tagN = 0;
  const tagSprite = (text, color, px, o, dpr) => {
    const key = `${text}|${color}|${Math.round(px * 10)}|${o.last ? 1 : 0}${o.lead ? 1 : 0}|${dpr}`;
    if (tagSprites[key]) return tagSprites[key];
    if (++tagN > 400) { for (const k of Object.keys(tagSprites)) delete tagSprites[k]; tagN = 1; } // no crece sin fin
    const font = `800 ${Math.round(px)}px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif`;
    const c = document.createElement('canvas'); const x = c.getContext('2d'); x.font = font;
    const w = x.measureText(text).width + px * 0.8; const hh = px * 1.25;
    c.width = Math.ceil((w + 3) * dpr); c.height = Math.ceil((hh + 3) * dpr);
    x.scale(dpr, dpr); x.font = font;
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(2, 2, w, hh);
    x.fillStyle = color; x.fillRect(0, 0, w, hh);
    if (o.last) { x.lineWidth = Math.max(2, px * 0.14); x.strokeStyle = '#ff3b30'; x.strokeRect(0, 0, w, hh); }
    if (o.lead) { x.fillStyle = '#f4bf5a'; x.fillRect(0, hh - px * 0.18, w, px * 0.18); }
    x.fillStyle = rgb(color).reduce((a, v, i) => a + v * [0.299, 0.587, 0.114][i], 0) > 160 ? '#0c0b12' : '#fff';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, hh / 2 + px * 0.05);
    return (tagSprites[key] = { c, w, hh });
  };
  // Nítidas (Cote, 14 dic): la imagen de la etiqueta se dibuja al doble y se copia en un píxel entero de la pantalla
  const tagDpr = (ctx) => Math.max(2, ctx.getTransform ? ctx.getTransform().a || 1 : 1);
  const drawTag = (ctx, x, y, text, color, px, o) => {
    const d = ctx.getTransform ? ctx.getTransform().a || 1 : 1; const dpr = tagDpr(ctx);
    const sp = tagSprite(text, color, px, o, dpr);
    ctx.drawImage(sp.c, Math.round((x - sp.w / 2) * d) / d, Math.round((y - sp.hh / 2) * d) / d, sp.c.width / dpr, sp.c.height / dpr);
  };

  // Los autos pequeños de la carrera de desempate del público: un color por auto (se repiten) y un carril de 9
  const TB_COLORS = ['#e5413a', '#3fb8ea', '#2fb35a', '#f2c12e', '#9b5de5', '#ff8a3d', '#e0338f', '#3fd1c5', '#c9c5dd', '#f4bf5a'];
  const tbColor = (n) => TB_COLORS[(n - 1) % TB_COLORS.length];
  const tbLaps = (st) => Math.max(3, Math.round((st && st.cfg && st.cfg.vueltas) || 3)); // el desempate: por lo menos 3 vueltas (Cote)
  const tbLapOf = (st, taps) => (taps >= st.tb.meta ? 0 : Math.min(tbLaps(st), Math.floor((taps / (st.tb.meta || 1)) * tbLaps(st)) + 1)); // en qué vuelta va (0 = llegó)
  const tbMode = (st) => !!(st && st.phase === 'done' && st.reveal === 'tb' && st.tb && st.tb.all);

  // ---------- Hora del servidor ----------
  // Reloj firme (Code 0, 13 dic: con 2 s de atraso la cuenta y la largada terminaban 2,9 s tarde): de las últimas lecturas
  // se queda con la de menor ida y vuelta (la más fiel); la hora del servidor es la del medio del viaje
  let skew = 0; let samples = []; // diferencia entre la hora del servidor y la de este equipo
  const snow = () => Date.now() + skew;
  const sync = (st, t0, t1) => {
    if (st && st.cfg && st.cfg.modo) lastModo = st.cfg.modo;
    if (st && Array.isArray(st.horses)) for (const h of st.horses) gridLat[h.horse] = h.grid && h.grid.lat != null ? h.grid.lat : null; // Grand Prix: su fila de la grilla
    if (!st || !st.now) return;
    const sv = st.srv || st.now; // la hora del servidor al responder (`now` es la de las posiciones, que se arman cada 250 ms)
    if (t0 == null) { if (!samples.length) skew = sv - Date.now(); return; } // sin la hora de la pregunta: solo al principio
    samples.push({ off: sv - (t0 + t1) / 2, rtt: t1 - t0, at: t1 });
    samples = samples.filter((x) => t1 - x.at < 60000).slice(-30);
    skew = samples.reduce((b, x) => (x.rtt < b.rtt ? x : b)).off;
  };

  // ---------- La pista en una pantalla: dos lienzos (la pista fija y los autos que se mueven) ----------
  // Movimiento parejo (Cote: «que avancen fluidamente… no a caballazos»): el servidor manda dónde va cada auto y a qué
  // velocidad; entre una lectura y la siguiente el auto sigue a esa velocidad y corrige de a poco la diferencia, sin
  // saltos ni retrocesos. Se dibuja a la velocidad de la pantalla mientras corren; fuera de la carrera, una vez y queda quieto.
  // la pista se ve también los 7 s después de la clasificación: los autos llegan a la grilla (Cote, 20 dic)
  const gpNoPista = (st) => st.pista === false && !(st.clas && st.clas.done && st.clas.fin && snow() - st.clas.fin < 7000);
  // el plano maestro del Grand Prix (window.GP_PLANO, public/gp-plano.js): sus medidas mandan en la vista 3D; si no carga, la
  // vista sigue con las de gp3d.js
  const gpPlanoAdd = (then) => { const el = document.createElement('script'); el.src = '/gp-plano.js'; el.async = true; el.onload = then; el.onerror = then; document.head.appendChild(el); };
  const hippodrome = (host, mode, onGeo) => {
    let gpClasSeen = ''; // la clasificación que se vio corriendo (para animar la llegada a la grilla al terminar)
    host.insertAdjacentHTML('afterbegin', '<canvas class="cr-bg"></canvas><canvas class="cr-fx"></canvas>');
    const bg = host.querySelector('.cr-bg'); const fx = host.querySelector('.cr-fx');
    const bctx = bg.getContext('2d'); const fctx = fx.getContext('2d');
    let g = null; let st = null; let venue = ''; let pista = 'base'; let raf = 0; let lastFrame = 0; let fdpr = 1; const cars = {}; const tbTag = {}; // de qué lado va el nombre de cada auto en el desempate
    host._crCars = cars; // para medir la fluidez en las pruebas
    const est = { st: 0, eng: null }; host._crEst = est; // el estadio en 3D (las pruebas revisan sus cámaras)
    const lite = document.documentElement.classList.contains('mon') || document.documentElement.classList.contains('lento');
    const gpOf = (x) => !!(x && x.cfg && x.cfg.modo === 'gp') && mode !== 'mini'; // Grand Prix: carriles marcados y cada auto donde va de verdad
    const tele = mode === 'gc' && !window.obsstudio && !lite && !!new URLSearchParams(location.search).get('fondo');
    // La tele del Grand Prix como la imagen aprobada del estadio (ronda 2, 22 dic: «TELE = el óvalo aprobado»): una toma de
    // estadio en 3D (gp3d.js con o.estadio), con cámara alta y en ángulo, pasto en el centro, pianos, tribunas con público
    // alrededor, torres de luz, confeti y cielo de noche. Los autos van exactamente donde los pone la tele de siempre (gpPlace:
    // lo que avanzó y su lado), solo que dibujados en 3D. Sin WebGL (o en un decodificador lento) queda la tele de siempre en 2D.
    const estOk = () => est.st === 2 && !!g && !!g.gp && !!st && !tbMode(st);
    const estLoad = () => {
      if (est.st || mode !== 'full' || lite) return; est.st = 1; // solo el tablero: la transmisión va dentro de la pista; el GC de OBS queda sin 3D (Cote, 23 dic: el centro es la cámara de OBS)
      const fail = () => { est.st = -1; est.why = 'no cargó'; };
      const add = (src, then) => { const el = document.createElement('script'); el.src = src; el.async = true; el.onload = then; el.onerror = fail; document.head.appendChild(el); };
      const make = () => {
        try {
          const q = laneRect(geoFor(1600, 900, 'full'), 2); const tv = tvBox(); const r = tvRect();
          est.eng = window.GP3D.create({ path: (f) => pointAt(q, f), curve: gpCurve, lane: GP_LANE, laneLat: gpLaneLat, trackM: GP_PISTA_M, estadio: true, sinLetrero: !!window.__gps, local: gpLocal(), w: r ? r.w : 1280, h: r ? r.h : 720 });
          est.eng.canvas.className = 'cr-3d'; tv.insertBefore(est.eng.canvas, tv.firstChild);
          est.eng.canvas.addEventListener('webglcontextlost', () => { tvOff('sin WebGL'); kick(); });
          est.st = 2; kick();
        } catch (e) { est.st = -1; est.why = `sin 3D: ${e.message}`; }
      };
      const g3 = () => (window.GP3D ? make() : add('/gp3d.js', make)); const gpv = () => { const pv = () => { window.GPPov.cargar(window.THREE, null, { todos: true }); g3(); }; if (window.GPPov) pv(); else { const el = document.createElement('script'); el.src = '/gp-pov.js'; el.async = true; el.onload = pv; el.onerror = () => { window.GPPov = { CAM: { expo: 0.8, llave: 3, env: 1 }, cargar() {}, pedir() {} }; g3(); }; document.head.appendChild(el); } }; /* (sin gp-pov.js, igual sin la cabina hecha a mano) (/gps v5: la tele se arma sin esperar los GLB; la toma a bordo, solo cuando llegan) */ const g3g = () => (window.GPAuto3D && window.GPAuto3D.cargarGLB ? window.GPAuto3D.cargarGLB(window.THREE, gpv) : gpv()); const gpl = () => (window.GP_PLANO ? g3g() : gpPlanoAdd(g3g)); const ga = () => (window.GPAuto3D ? gpl() : add('/gp-auto3d.js', gpl)); // el plano maestro antes del estadio (sus medidas) // los autos GLB (rama gp-glb) también en el estadio
      if (window.THREE) ga(); else add('/vendor/three.min.js', ga);
    };
    const gpLocal = () => ({ kennedy: 'Mercado Kennedy', frida: 'Frida Kahlo', tobalaba: 'Tobalaba' })[st && st.venue] || ''; // el local de la sala abierta, para los letreros del estadio
    // Los autos de la tele en 3D van sin el nombre encima (Cote, 22 dic: «que no salgan los nombres de los participantes en los
    // autos… que se vean los autos»): el auto se reconoce por su color; los nombres quedan en la columna de posiciones y en las
    // tarjetas. Antes de largar, cada auto en su puesto de la parrilla (pos); al final, el confeti del festejo. bajo: lo que tapa la franja del tablero (el dron encuadra el óvalo arriba de ella)
    // La transmisión del tablero como una televisión (Cote, 23 dic: «En el tablero quiero que se vea la pista completa. Desde
    // arriba. Y dentro de la pista quiero que se vea la transmisión como una televisión. Y en esa transmisión, también al lado
    // izquierdo, tiene que aparecer las posiciones como en la Fórmula 1, el número de vuelta, y la distancia en tiempo»): un
    // recuadro 16:9 al centro de la pista 2D (entre el logo del local y el QR, bajo el título), con el estadio en 3D, su
    // director de cámaras y la torre F1 a la izquierda. La pista 2D, la torre y el 3D muestran la misma carrera (los mismos
    // lugares de gpPlace). Respaldo: sin WebGL o a menos de 10 cuadros por segundo medidos durante 3 s, la transmisión se
    // apaga sola y el tablero queda como siempre (la pista 2D y la columna de posiciones con sus tiempos).
    let tvEl = null; const tvTs = [];
    const tvBox = () => {
      if (tvEl) return tvEl;
      tvEl = document.createElement('div'); tvEl.className = 'cr-tv';
      tvEl.innerHTML = '<div class="cr-tvt"><b class="cr-tvv" data-tvv></b><b data-tvlap></b><ol data-tvrows></ol></div><div class="cr-tvob" data-tvob hidden></div>' // (27 dic) el letrero «ON BOARD EQUIPO …» de la toma a bordo
        + '<div class="cr-tvr" data-tvr><div class="cr-tvlg" data-tvlg></div></div><div class="cr-tvq" data-tvq hidden></div><div class="cr-repe" data-repe hidden><i>R</i><b>Repetición</b><p data-repet></p></div>'; // la pantalla completa (Cote, 27 dic): arriba a la derecha los logos, la vuelta y «ON BOARD», uno bajo el otro; el GC de la trivia y el recuadro de la repetición
      host.appendChild(tvEl); return tvEl;
    };
    // La carrera en 3D a pantalla completa en el tablero (Cote, 27 dic: «En la pantalla del tablero, quisiera que en vez de que
    // se viera la pista, se viera a pantalla completa la transmisión»; «No la carrera en 3D, como carrera a pantalla completa, y
    // sobre eso un GC donde va apareciendo las preguntas de la trivia»; «Al lado izquierdo la lista con las distancias relativas
    // de cada piloto, como en la Fórmula 1. Arriba que diga las 500 millas y al lado derecho diga vuelta 2 de 3»; «Al lado derecho
    // arriba o al medio puede también decir on board de equipo rojo… Y al lado derecho arriba el logo de Frida y de KRB Stage»):
    // la transmisión ocupa todo el tablero (la pista 2D queda debajo, sin dibujar los autos). En vivo y en /gpp y /gpt; /gps
    // sigue con su bloque torre · transmisión · QR. Sin WebGL o lenta, el respaldo de siempre (la pista 2D).
    const tvFull = () => mode === 'full' && !window.__gps && gpV();
    const tvRectFull = () => {
      const hr = host.getBoundingClientRect(); if (!hr.width || !hr.height) return null;
      host.classList.remove('gps-comp'); host.classList.add('gp-tvfull'); document.body.classList.remove('gps-comp-on');
      const set = (k, v) => host.style.setProperty(k, `${Math.round(v)}px`);
      set('--gps-tx', hr.left); set('--gps-ty', hr.top); set('--gps-tw', hr.width); set('--gps-th', hr.height); // el semáforo, centrado en la pantalla
      return { x: 0, y: 0, w: Math.round(hr.width), h: Math.round(hr.height) };
    };
    // /gps (Code 0, 22 dic: «el título, la vuelta y el QR alineados con la transmisión, dentro de la pista y con márgenes
    // parejos, como una sola composición»; Cote: «los carteles dentro de la pista, todo ordenado»): en el pasto del centro, un
    // bloque centrado con márgenes iguales: arriba el título (a la izquierda, alineado con la transmisión) y el aviso («X pasa
    // a Y», desafíos; a la derecha, alineado con su borde), el aviso (entre el título y el borde derecho del QR, sin encimarse), abajo la transmisión y el QR a su lado, centrado en su alto. Las
    // posiciones van en variables CSS del tablero (gps.css), así sobreviven a cada redibujo de los carteles.
    const gpsComp = () => {
      const hr = host.getBoundingClientRect(); const pin = host.querySelector('.cr-in'); if (!pin || !hr.width) return null;
      const r = pin.getBoundingClientRect(); const hd = pin.querySelector('.gpt-hd'); const qr = pin.querySelector('.gpt-qr');
      const hdH = hd ? hd.getBoundingClientRect().height : 0; const tt = hd && hd.querySelector('.gpt-t'); const ttW = tt ? tt.getBoundingClientRect().width : 0; const qrW = qr ? qr.getBoundingClientRect().width : 0; const qrH = qr ? qr.getBoundingClientRect().height : 0;
      const m = Math.round(hr.height * 0.035); const gap = Math.round(hr.height * 0.025); // el margen con el borde del pasto y el espacio entre las piezas
      // ronda 4 (consejo, 22 dic: «la torre no tapa asfalto ni autos»): la torre va a la izquierda, fuera de la imagen; su ancho
      // es GPS_TORRE del alto de la transmisión (56em con 1em = alto/100, gp.css). Bloque: torre · transmisión · QR
      // En vivo (consejo, 26 dic: la letra de la torre, ~9 px, no se leía a 1080p en la sala): la torre va con letra 3,3 veces más
      // grande (gp-vivo.css, .cr-tvt 3.3em) y 58em de ancho: 0,58 × 3,3 del alto de la transmisión
      const GPS_TORRE = window.__gps ? 0.74 : 0.58 * 3.3;
      const aw = r.width - 2 * m - (qrW ? qrW + gap : 0) - gap; const ah = r.height - 2 * m - (hdH ? hdH + gap : 0);
      let w = aw / (1 + (GPS_TORRE * 9) / 16); let h = (w * 9) / 16; if (h > ah) { h = ah; w = (h * 16) / 9; }
      if (w < 160 || h < 90) return null;
      const tw = GPS_TORRE * h; const bw = tw + gap + w + (qrW ? gap + qrW : 0); const bh = (hdH ? hdH + gap : 0) + h;
      const x0 = r.left + (r.width - bw) / 2; const y0 = r.top + (r.height - bh) / 2; const ty = y0 + (hdH ? hdH + gap : 0); const tx = x0 + tw + gap;
      const set = (k, v) => host.style.setProperty(k, `${Math.round(v)}px`);
      set('--gps-x', x0); set('--gps-y', y0); set('--gps-r', hr.right - (x0 + bw)); set('--gps-hh', hdH); set('--gps-qx', tx + w + gap); set('--gps-sx', x0 + ttW + gap); set('--gps-gap', gap); // el aviso: entre el título y el borde derecho del bloque
      set('--gps-qy', ty + (h - qrH) / 2); set('--gps-tx', tx); set('--gps-ty', ty); set('--gps-tw', w); set('--gps-th', h); set('--gps-sth', Math.max(24, hdH * 0.62)); // la franja del aviso // la transmisión (el semáforo va centrado dentro de ella)
      host.classList.add('gps-comp'); host.classList.remove('gp-tvfull');
      const bs = document.body.style; bs.setProperty('--gps-kx', `${Math.round(x0)}px`); bs.setProperty('--gps-ky', `${Math.round(ty + h * 0.6)}px`); bs.setProperty('--gps-kw', `${Math.round(tw)}px`); document.body.classList.add('gps-comp-on'); // el aviso de KRB Kids, en el pasto bajo la torre (no tapa la recta)
      return { x: Math.round(tx - hr.left), y: Math.round(ty - hr.top), w: Math.round(w), h: Math.round(h) };
    };
    const tvRect = () => (tvFull() ? tvRectFull() : gpV() ? gpsComp() : tvRect0()); // (en vivo también desde el 26 dic: «tomas sin tapar»; desde el 27 dic, a pantalla completa)
    const tvRect0 = () => { // entre el título y el borde de abajo del centro, y entre el borde izquierdo y el QR (todo en px del tablero)
      const hr = host.getBoundingClientRect(); const pin = host.querySelector('.cr-in'); if (!pin || !hr.width) return null;
      const r = pin.getBoundingClientRect(); const vis = (sel) => { const e = pin.querySelector(sel); return e && e.getBoundingClientRect().width ? e.getBoundingClientRect() : null; }; const hd = vis('.gpt-hd') || vis('.cr-hd'); const qr = vis('.gpt-qr') || vis('.cr-qr');
      const m = hr.height * 0.012; const top = (hd ? hd.bottom : r.top) + m; const bot = r.bottom - m;
      const x0 = r.left + m; const x1 = (qr ? qr.left : r.right) - m; // el relato queda debajo de la transmisión (la torre y las cámaras cuentan la carrera)
      let w = x1 - x0; let h = (w * 9) / 16; if (h > bot - top) { h = bot - top; w = (h * 16) / 9; }
      if (w < 160 || h < 90) return null;
      return { x: Math.round((x0 + x1) / 2 - w / 2 - hr.left), y: Math.round(top - hr.top), w: Math.round(w), h: Math.round(h) };
    };
    const tvLayout = () => {
      const r = tvRect(); if (!r || !tvEl) return;
      const k = `${r.x},${r.y},${r.w},${r.h}`; if (tvEl.dataset.k === k) return; tvEl.dataset.k = k;
      Object.assign(tvEl.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, fontSize: `${(r.h / 100).toFixed(2)}px` });
      if (est.eng && est.eng.resize) est.eng.resize(r.w, r.h);
    };
    const tvOff = (why) => { est.st = -1; est.why = why || 'apagada'; host.classList.remove('gp3dtv', 'gp-tvfull'); document.body.classList.remove('gp-tvfull-on'); repeFin(); if (tvEl) { tvEl.remove(); tvEl = null; } if (est.eng) { try { est.eng.dispose(); } catch (e) { /* sigue */ } est.eng = null; } };
    const gpObTxt = (h) => (h ? `ON BOARD ${String(h.hname || '').toUpperCase()}` : ''); // «ON BOARD EQUIPO ROJO» (h.hname: «Equipo Rojo»)
    const tvTower = () => {
      const full = tvFull(); const lap = tvEl.querySelector('[data-tvlap]'); const ht = full ? 'LAS 500 MILLAS' : gpTvHead(st); if (lap.textContent !== ht) lap.textContent = ht; // a pantalla completa, arriba de la torre «LAS 500 MILLAS» y la vuelta a la derecha
      if (full) tvDer();
      const ol = tvEl.querySelector('[data-tvrows]'); const rows = gpTvRows(st);
      const key = rows.map((x) => `${x.h}|${x.gap}|${x.dif}`).join(';');
      if (ol.dataset.k !== key) { ol.dataset.k = key; ol.innerHTML = rows.map((x) => `<li style="--c:${x.color}"><i>${x.pos}</i><s>${x.num}</s><b>${esc(x.name)}</b>${x.dif ? `<q>${x.dif}</q>` : ''}${x.gap ? `<em>${x.gap}</em>` : ''}</li>`).join(''); }
      if (gpV()) gpsFitNombres(ol, key); // el nombre entero (nunca se corta ni se monta): también cuando cambia el tamaño de la torre o llega la letra
    };
    // Arriba a la derecha, uno bajo el otro (así nunca se tapan): los logos de KRB Stage y del local (los mismos del tablero,
    // #venue-mark de app.js; Tobalaba, solo KRB Stage), la etapa («VUELTA 2/3», «PARRILLA», «CLASIFICACIÓN»…) y «ON BOARD …»
    const tvDer = () => {
      const r = tvEl.querySelector('[data-tvr]'); const ob = tvEl.querySelector('[data-tvob]'); if (ob && ob.parentNode !== r) r.appendChild(ob);
      const vm = document.getElementById('venue-mark'); const lg = vm && vm.innerHTML ? vm.innerHTML : '<img src="krb-stage.svg" alt="">';
      const le = tvEl.querySelector('[data-tvlg]'); if (le.dataset.h !== lg) { le.dataset.h = lg; le.innerHTML = lg; }
      const v = tvEl.querySelector('[data-tvv]'); const vt = gpsEtapa(st).replace(/^CARRERA · /, ''); if (v.textContent !== vt) v.textContent = vt;
    };
    // El GC de la trivia sobre la transmisión (Cote, 27 dic: «Sobre la transmisión, que aparezca un GC donde se vea la pregunta y
    // las alternativas. El GC usando la estética que tenemos»): abajo al centro, mientras la pregunta está abierta en los
    // celulares (los 10 s), con las mismas letras A, B, C y D del celular y la cuenta. La correcta nunca llega a las pantallas.
    const tvFitTxt = (el, min) => { el.style.fontSize = ''; let f = parseFloat(getComputedStyle(el).fontSize) || 16; for (let i = 0; i < 24 && f > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1); i++) { f *= 0.93; el.style.fontSize = `${f.toFixed(1)}px`; } };
    const tvTriv = () => {
      const el = tvEl.querySelector('[data-tvq]'); const d = st.gp && st.gp.des; const now = snow();
      const on = !!(tvFull() && d && d.q && d.alts && d.alts.length && now >= d.at && now < d.at + d.dur);
      host.classList.toggle('gp-tvq-on', on); if (!on) { if (!el.hidden) el.hidden = true; return; }
      if (el.hidden) el.hidden = false;
      const k = `${st.gen}|${d.n}|${d.at}|${tvEl.dataset.k}`;
      if (el.dataset.k !== k) {
        el.dataset.k = k;
        el.innerHTML = `<div class="cr-tvq-hd"><b>Pregunta ${d.n}</b><span>La trivia de las 500 Millas · ¡Responde en tu celular!</span><em data-tvqs></em></div><p class="cr-tvq-p">${esc(d.q)}</p><ol class="cr-tvq-a">${d.alts.map((a, i) => `<li><s>${'ABCD'.charAt(i)}</s><b>${esc(a)}</b></li>`).join('')}</ol><i class="cr-tvq-t"><u data-tvqt></u></i>`;
        const px = tvEl.clientHeight / 100; tvFitTxt(el.querySelector('.cr-tvq-hd span'), px * 1.6); tvFitTxt(el.querySelector('.cr-tvq-p'), px * 2); el.querySelectorAll('.cr-tvq-a b').forEach((b) => tvFitTxt(b, px * 1.5)); // todo entero: si no cabe, se achica la letra
      }
      const left = Math.max(0, d.at + d.dur - now); const sg = String(Math.ceil(left / 1000));
      const se = el.querySelector('[data-tvqs]'); if (se && se.textContent !== sg) se.textContent = sg;
      const tb = el.querySelector('[data-tvqt]'); if (tb) tb.style.transform = `scaleX(${(left / d.dur).toFixed(3)})`;
    };
    // La repetición de cada choque (GP REPE, arriba): se guardan los últimos 6 s de la carrera tal como se dibujó y, con un choque
    // nuevo (run.roces), se vuelven a mostrar en cámara lenta, con una cámara cercana a los dos autos, en un recuadro sobre la
    // transmisión (gp3d.js, repe). La carrera sigue en vivo detrás.
    const REPE = { buf: [], seen: {}, last: -1e12, cur: null };
    const repeFin = () => { if (REPE.cur) { REPE.cur = null; host.classList.remove('gp-repe-on'); const e = tvEl && tvEl.querySelector('[data-repe]'); if (e) e.hidden = true; } };
    const tvRepe = (list, racing) => {
      const now = snow();
      if (racing) { REPE.buf.push({ t: now, l: list.map((q) => ({ horse: q.horse, f: q.f, lat: q.lat, yaw: q.yaw, rank: q.rank, lvl: q.lvl, tu: q.tu })) }); while (REPE.buf.length && now - REPE.buf[0].t > 6000) REPE.buf.shift(); } else REPE.buf.length = 0;
      for (const rc of (racing && st.run && st.run.roces) || []) {
        const key = `${st.gen}:${st.race}:${rc.a}-${rc.b}-${rc.at}`; if (REPE.seen[key]) continue; REPE.seen[key] = rc.at;
        if (!REPE.cur && tvFull() && est.eng.repe && gpRepeOk(st, rc, now, REPE.last)) {
          const A = st.horses.find((h) => h.horse === rc.a); const B = st.horses.find((h) => h.horse === rc.b); if (!A || !B) continue;
          REPE.cur = { a: rc.a, b: rc.b, at: rc.at, p0: performance.now() }; REPE.last = now;
          const e = tvEl.querySelector('[data-repe]'); e.querySelector('[data-repet]').innerHTML = `${esc(gpRepeTxt(A, B))}`; e.style.setProperty('--ca', A.color); e.style.setProperty('--cb', B.color); e.hidden = false; host.classList.add('gp-repe-on');
        }
      }
      for (const k of Object.keys(REPE.seen)) if (now - REPE.seen[k] > 20000) delete REPE.seen[k];
      if (!REPE.cur) return;
      host.classList.add('gp-repe-on'); // (la vista vuelve a escribir las clases del tablero con cada lectura)
      const el = performance.now() - REPE.cur.p0;
      if (el > (window.GP_REPE_MS || GP_REPE.ms) || !racing || !tvFull() || gpRepeMeta(st)) { repeFin(); return; } // (window.GP_REPE_MS: solo para las capturas de prueba) // nunca con un auto por llegar a la meta (si alguien se acerca, se corta)
      const l2 = gpRepeEn(REPE.buf, REPE.cur.at - GP_REPE.antes + el * GP_REPE.lento);
      const e = tvEl.querySelector('[data-repe]'); const r = { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight };
      let ok = false; try { ok = !!(l2 && est.eng.repe(l2, st.horses, snow(), { a: REPE.cur.a, b: REPE.cur.b, k: el / GP_REPE.ms, x: r.x, y: r.y, w: r.w, h: r.h })); } catch (er) { ok = false; }
      if (!ok) repeFin();
    };
    const paint3d = (drawn, racing, leadH) => {
      const t = performance.now(); if (!racing || (tvTs.length && t - tvTs[tvTs.length - 1] > 2000)) tvTs.length = 0; tvTs.push(t); while (tvTs.length && t - tvTs[0] > GP_TV_APAGA * 1000 + 500) tvTs.shift(); // fuera de la carrera (o tras una pausa del navegador) se vuelve a contar
      if (racing && !est.baja && gpTvLento(tvTs, t, GP_TV_BAJA)) { est.baja = true; if (est.eng.bajar) est.eng.bajar(); } // primero baja la calidad
      if (racing && !gpV() && gpTvLento(tvTs, t, GP_TV_APAGA)) { tvOff('lenta'); return; } // (/gps, nota del diseñador: en plena carrera no se apaga; solo baja la calidad) // y solo si sigue lenta 8 s seguidos, el respaldo 2D
      tvLayout(); tvTower(); if (gpV()) gpsFit(host.querySelector('[data-gtst]'));
      const P = Object.assign({}, PISTAS[pista] || PISTAS.base, { noche: true }); // el estadio, siempre de noche (como la imagen)
      const lapOf = {}; const posTab = {}; ((st.gp && st.gp.tab) || []).forEach((x) => { lapOf[x.h] = x.lap; posTab[x.h] = x.pos; }); /* (posTab: el lugar de la torre, el mismo en la pantallita del volante a bordo) */ // la vuelta de cada auto (la cabina a bordo la muestra: «V 2/3»)
      const choAt = {}; for (const rc of (racing && st.run && st.run.roces) || []) { choAt[rc.a] = Math.max(choAt[rc.a] || 0, rc.at); choAt[rc.b] = Math.max(choAt[rc.b] || 0, rc.at); } // (/gps: el último choque de cada auto: la toma a bordo se sacude)
      const list = drawn.map((d) => ({ horse: d.h.horse, f: d.f + (racing && lapOf[d.h.horse] ? Math.max(0, Math.min(laps(), lapOf[d.h.horse]) - 1) : 0), lat: (d.lane - 2) / 2.5, pos: null, cho: choAt[d.h.horse] || 0, rank: posTab[d.h.horse] || 0, lead: d.h.horse === leadH, yaw: (cars[d.h.horse] && cars[d.h.horse].yaw) || 0, lvl: st.phase === 'race' ? (d.h.batOn ? 1 : Math.max(0, Math.min(1, (d.h.bat || 0) / 100))) : 0.15, tu: st.phase === 'race' && !!d.h.batOn ? 1 : 0 })); // tu: el turbo encendido (la llama azul) // lat: el lado en la pista (-1 adentro, 1 afuera)
      if (est.eng.setLocal) est.eng.setLocal(gpLocal());
      let r3 = null; try { r3 = est.eng.estadio(list, st.horses, snow(), P, pista, 0, { racing, fiesta: (st.phase === 'result' || st.phase === 'done') && !!st.last, bajo: 0, vueltas: laps(), parr: !!gpV() && !racing && (st.phase === 'race' || gpsParr(st)) }); } catch (e) { tvOff(`error: ${e.message}`); }
      // A bordo: arriba, «ON BOARD EQUIPO <COLOR>» con el color del equipo del auto que se ve (Cote, 27 dic: «que arriba diga on
      // board equipo rojo»); est.cam y est.abordo también los lee el sonido del tablero (su motor, más fuerte)
      est.cam = r3 ? r3.cam : ''; est.abordo = r3 && r3.abordo != null ? r3.abordo : null;
      const ob = tvEl && tvEl.querySelector('[data-tvob]'); if (ob) { const oh = est.abordo != null ? st.horses.find((h) => h.horse === est.abordo) : null; const otx = gpObTxt(oh); if (ob.textContent !== otx) { ob.textContent = otx; ob.style.setProperty('--c', oh ? oh.color : '#fff'); } ob.hidden = !otx; }
      // A bordo de un auto con el turbo encendido, los bordes de la transmisión brillan azul, como en el celular del piloto
      // (la llama va detrás de la cámara; Cote, 1 ene: el azul del turbo en la transmisión de la carrera, en todas sus cámaras)
      if (tvEl) { const oh2 = est.abordo != null && st.phase === 'race' ? st.horses.find((h) => h.horse === est.abordo) : null; const tuOn = !!(oh2 && oh2.batOn); let tuEl = tvEl.querySelector('[data-tvturbo]');
        if (!tuEl && tuOn) { tuEl = document.createElement('div'); tuEl.className = 'cr-tvturbo'; tuEl.setAttribute('data-tvturbo', ''); tvEl.appendChild(tuEl); }
        if (tuEl && tuEl.hidden === tuOn) tuEl.hidden = !tuOn; }
      if (tvEl && est.eng) { tvTriv(); tvRepe(list, racing); } // a pantalla completa: el GC de la trivia y la repetición de los choques
    };
    const size = () => {
      const r = bg.getBoundingClientRect(); if (!r.width || !r.height) return; // el lienzo (en el GC del Grand Prix, la mini pista del tercio de abajo)
      // Al doble de pixeles se ve más fino pero la pantalla pierde fluidez (medido el 14 dic: de 60 a 20 cuadros en el GC):
      // la nitidez sale de autos y letras más grandes y con borde oscuro (Cote, 14 dic: «mucho mejor definición»)
      // La escena en una tele (?fondo=1, nunca en OBS; Cote, 14 dic: «los autos se ven borrosos en la tele»): con la
      // densidad de la pantalla, pista y autos; a 1 pixel por punto la tele la estiraba al doble
      const dpr = Math.min(window.devicePixelRatio || 1, tele ? 2 : mode === 'gc' || mode === 'mini' ? 1 : 2);
      fdpr = tele ? dpr : Math.min(dpr, mode === 'phone' || mode === 'full' ? 2 : 1.5); // los autos con todo el detalle de la pantalla en el tablero (Cote por Duet, 20 dic: «los autos se ven como borrosos… en HD»): dibujados directo, sin la imagen guardada que se suavizaba al girarla
      bg.width = Math.round(r.width * dpr); bg.height = Math.round(r.height * dpr);
      fx.width = Math.round(r.width * fdpr); fx.height = Math.round(r.height * fdpr);
      g = geoFor(r.width, r.height, mode); g.dpr = dpr; g.gp = gpOf(st); g.gp5 = lastModo === 'gp';
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.setTransform(fdpr, 0, 0, fdpr, 0, 0); fctx.imageSmoothingQuality = 'high'; // al achicar los autos, el filtro más fino
      drawTrack(bctx, g, venue, pista);
      if (est.eng && tvEl) tvEl.dataset.k = ''; // (/gps, la tele nítida: la transmisión vuelve a medir SU recuadro en el próximo cuadro, tvLayout; antes quedaba con el tamaño de todo el tablero)
      if (onGeo) onGeo(g);
      kick();
    };
    const meta = () => (st && st.meta) || 400;
    const laps = () => Math.max(1, Math.round((st && st.cfg && st.cfg.vueltas) || 1));
    // Hasta dónde llega cada auto, en toques (fuera de la carrera: la ventaja o el lugar de llegada)
    const goals = () => {
      const out = {}; if (!st) return out;
      if (tbMode(st)) { for (const x of st.tb.all) out[`t${x.n}`] = Math.min(meta(), (x.taps / (st.tb.meta || 1)) * meta()); return out; } // el desempate: todos los empatados
      if ((st.phase === 'result' || st.phase === 'done') && st.last) { for (const o of st.last.order) if (!st.horses.some((h) => h.horse === o.horse && h.out) && !(st.last.final && o.d < meta() - 0.5)) out[o.horse] = Math.min(meta(), o.d); return out; } // en la final, el que no cruzó la meta sale de la pista (Cote por Duet, 19 dic: quedaba parado durante el podio) // el eliminado ya no está en la pista (Cote)
      for (const h of st.horses) if (!h.out) out[h.horse] = Math.min(meta(), st.phase === 'race' ? h.d : h.adv || 0);
      return out;
    };
    const live = () => (tbMode(st) ? !st.tb.winner && !st.tb.wait && snow() >= st.tb.start : null) || st && st.phase === 'race' && st.run && !st.run.fin && snow() >= (st.run.early ? st.run.early.at : st.run.start); // el ganador de la anterior parte antes
    const frame = (t) => {
      raf = 0; if (!g || !st) return;
      if (t - lastFrame < (window.obsstudio || /tablero-v|vertical/.test(location.hash) || estOk() ? 24 : 12)) { raf = requestAnimationFrame(frame); return; } // 30 cuadros solo en OBS y en la pantalla de pie; el tablero y el celular, hasta 60 (Cote por Duet, 20 dic: «el juego se ve trabado»; consejo: un celular de 120 Hz no gasta el doble): a 30 cuadros (lo que transmite OBS; Code 0, 13 dic). Con 24 ms y no 30: el navegador de OBS va a 30 cuadros con pasos de 28 a 38 ms, y con 30 ms se saltaba uno de cada varios cuadros (el GC se veía cortado y el tablero no; Cote, 14 dic). A 60 cuadros sigue dibujando uno sí y uno no
      const dt = Math.min(0.5, Math.max(0, (t - (lastFrame || t)) / 1000)); lastFrame = t; // un cuadro atrasado no frena al auto
      const goal = goals(); const now = snow(); const run = live(); const M = meta(); let moving = false; const xSeg = g.gp ? gpExtraSeg(llega.g) : 1; // (GP FLUIDO)
      // Grand Prix, «¡Lista la grilla!» (Cote, 20 dic: «tienes que mostrarme una animación de cómo llegan… solamente a sus
      // lugares en la grilla de largada»): al terminar la clasificación, los autos entran manejando desde atrás y se estacionan
      // en su casilla, uno tras otro en el orden de la clasificación (la pole primero). Solo si se vio la clasificación corriendo.
      if (g.gp && st.phase === 'bets' && st.clas) {
        const ck = `${st.gen}:${st.clas.start}`;
        if (!st.clas.done) gpClasSeen = ck;
        else if (gpClasSeen === ck) {
          gpClasSeen = ''; const D = (M / laps()) * 0.14;
          (st.clas.order || []).forEach((hk, i) => { if (goal[hk] == null) return; const s = cars[hk] || (cars[hk] = { p: goal[hk], u: 0, sd: goal[hk], sv: 0, st: now }); s.ent = { t0: now + i * 500, from: goal[hk] - D, dur: 2600 }; s.p = goal[hk] - D; });
        }
      }
      for (const hk of Object.keys(goal)) {
        const s = cars[hk] || (cars[hk] = { p: goal[hk], u: 0, sd: goal[hk], sv: 0, st: now });
        if (s.ent) { // la entrada a la grilla: acelera y frena suave hasta su casilla
          if (run || st.phase !== 'bets') delete s.ent;
          else { const k = Math.max(0, Math.min(1, (now - s.ent.t0) / s.ent.dur)); const e = 1 - Math.pow(1 - k, 3); s.p = s.ent.from + (goal[hk] - s.ent.from) * e; s.u = 0; moving = true; if (k >= 1) { s.p = goal[hk]; delete s.ent; } continue; }
        }
        let est; let vel;
        // sin noticias, sigue a su velocidad solo 1 s y nunca se dibuja cruzando la meta antes de que el servidor diga que llegó (consejo, 20 dic: la carrera 2 de Cote)
        if (run && s.st) { est = Math.min(s.sd >= M ? (gpV() ? Infinity : M) /* /gps ronda 5 (A4): el que llegó sigue rodando */ : Math.max(s.sd, M - 0.5), s.sd + s.sv * Math.min(xSeg, Math.max(0, (now - s.st) / 1000))); vel = s.sv; } else { est = goal[hk]; vel = 0; } // Grand Prix: llegan 4 por segundo, sigue a su velocidad solo 0,6 s (sin pasarse de lo que de verdad avanzó)
        const err = est - s.p;
        // Nunca hacia atrás (Cote, 21 dic: «en ningún momento los autos van a andar para atrás»): si el servidor lo corrige hacia
        // atrás, se queda donde iba hasta que la lectura lo alcance; solo salta hacia adelante (más de media vuelta: se reconectó)
        // (Grand Prix, desde el 28 dic: no se queda quieto, frena de a poco hasta que la lectura lo alcanza; gpSigue, GP SUAVE)
        if (g.gp && run) { const ag = s.st ? Math.max(0, (now - s.st) / 1000) : 0; const vE = s.st && ag < xSeg && est >= s.sd + s.sv * ag - 1e-6 ? vel : 0; const p0 = s.p; gpSigue(s, est, vE, dt, M / laps(), gpTope(s, hk, M)); if (s.p !== p0) moving = true; if (!gpV()) s.p = Math.min(M, s.p); continue; } // (GP SUAVE) vE: lo rápido que avanza la estimación (0 si ya no se estira o llegó al tope) // Grand Prix: donde va de verdad (lo que manda el servidor, con su velocidad de ahora), sin adelantarse ni quedarse atrás
        if (Math.abs(err) > (M / laps()) * 0.5 && (err > 0 || !run)) { s.p = est; s.u = vel; moving = true; continue; } // más de media vuelta (se reconectó): salta, pero corriendo nunca hacia atrás (Cote, 19 dic)
        // la velocidad que se ve: la del servidor más una corrección suave de la diferencia; nunca hacia atrás, y corriendo,
        // entre la mitad y 1,5 veces su velocidad real (Code 0, 13 dic: pasaban de casi quietos a 3,5 veces la velocidad)
        let want = Math.max(0, vel + err * (run ? 0.8 : 3));
        if (run && vel > 0) want = err < 0 ? Math.min(vel * 1.5, want) : Math.max(vel * 0.5, Math.min(vel * 1.5, want)); // si la tele ya va adelante del servidor, frena de a poco (sin el piso de media velocidad y sin parar en seco: consejo, 20 dic)
        s.u += (want - s.u) * Math.min(1, dt * (run ? 2.2 : 6));
        // La tele nunca dibuja un auto más adelante de donde va de verdad (Cote, 20 dic: «Ellos venían en la curva y yo recién ahí pasé la
        // meta», y el servidor lo tenía 16 antes de la meta: la tele lo adelantaba): a lo más 2 toques por delante, y en la meta solo
        // cuando el servidor dice que llegó. Nunca hacia atrás.
        const capP = run ? (s.sd >= M ? M : Math.min(M - 0.5, est + (est >= M - 30 ? 2 : Math.max(2, vel * 0.3)))) : M; // estricto solo cerca de la meta; en el resto, 0,3 s de holgura para que no ande a tirones
        const np = Math.max(s.p, Math.min(capP, Math.min(M, s.p + Math.max(0, s.u) * dt)));
        if (!run && np >= est - 0.02) { if (s.p !== est && est >= s.p) { s.p = est; moving = true; } s.u = 0; continue; }
        if (np !== s.p) moving = true;
        s.p = np;
      }
      if (paint(goal, dt, run)) moving = true;
      if (moving || run || (st.phase === 'race' && !st.run.fin) || estOk()) raf = requestAnimationFrame(frame); // el estadio en 3D sigue vivo (público y confeti) también entre carreras
    };
    // Grand Prix (Cote por Duet, 20 dic: «lo que se está viendo desde arriba realmente sea lo que está pasando abajo»): cada
    // auto va donde va de verdad: lo que avanzó (como siempre) y, de lado, el `lat` del celular de su piloto (-1 adentro, +1
    // contra el muro; el centro del auto a GP_LANE del medio ancho), el mismo que ve el piloto en su cabina. Sin trazada ni
    // adelantamientos dibujados: si el piloto se cambia de carril, aquí se cambia; si se abre en la curva, aquí se abre.
    // Carril 0 junto al borde de adentro, 4 junto al de afuera; el piloto larga en el suyo (como `gpLaneLat`).
    // /gps ronda 5 (diseñador, punto 2): en la parrilla cada auto va exactamente sobre su cuadro pintado (el mismo lugar que el
    // cuadro) y toda la parrilla se corre hacia atrás lo justo para que el cuadro de la pole no toque la línea a cuadros
    const gpsGridF = (h, M, V) => {
      const fOf = (x) => { let f = ((x.grid.adv || 0) / M) * V; f -= Math.floor(f); return f; };
      if (!gpV()) return fOf(h);
      const p1 = st.horses.find((x) => !x.out && x.grid && x.grid.pos === 1); if (!p1) return fOf(h);
      const wpx = ((g.T0 / 4) * 0.9 * 32) / 34; const Lp = (66 / 26) * wpx; const sq = Math.max(3, g.lw / 3);
      const L = lapLen(laneRect(g, 2)) || 1; // (la línea central: gpsPt)
      const need = Lp * 0.56 + Math.max(2, g.lw * 0.06) + sq * 0.75 + g.lw * 0.25; // el frente del cuadro, su raya y media franja a cuadros, con aire
      const d0 = (((1 - fOf(p1)) % 1) + 1) % 1 * L; const back = Math.max(0, need - d0) / L;
      let f = fOf(h) - back; f -= Math.floor(f); return f;
    };
    // /gps (Cote, 22 dic: «la pista que se ve desde el auto no tiene mucha relación con la pista que se ve desde arriba»): un auto
    // a la fracción f de la vuelta y en el carril `lane` va sobre la línea central en f, corrido de lado por la normal: la misma
    // cuenta que la vista 3D (gp3d.js `at`) y el plano (GP_PLANO.punto). Antes cada carril era su propio óvalo (pointAt de su
    // rectángulo) y el mismo auto quedaba hasta 12 m más adelante o más atrás que en el 3D.
    const gpsPt = (lane, f) => { if (!gpV()) return pointAt(laneRect(g, lane), f); const c = pointAt(laneRect(g, 2), f); const o = (lane - 2) * g.lw; return { x: c.x - Math.sin(c.h) * o, y: c.y + Math.cos(c.h) * o, h: c.h }; };
    const gpsPtLat = (lat, f, yaw) => { const c = pointAt(laneRect(g, 2), f); const o = gpsLatOff(g, lat, c.h + (yaw || 0), gpMed(st).latMuro, c.h); return { x: c.x - Math.sin(c.h) * o, y: c.y + Math.cos(c.h) * o, h: c.h }; }; // /gps (Cote, 23 dic): el auto del 2D con lat del servidor, entero sobre el asfalto
    const gpsEnGrid = (h, racing) => !!(gpV() && !racing && h.grid && st && (st.phase === 'bets' || (st.phase === 'race' && !(st.run && st.run.kind === 'clas')))); // la clasificación parte desde la línea de meta, uno al lado del otro (Cote, 27 dic), no desde la parrilla
    // (revisión del consejo, 28 dic; regla del 20 dic) hasta dónde se puede dibujar el auto: M − 0,5 mientras el servidor no diga
    // que llegó, y si llegó en la misma lectura que otro que cruzó antes, hasta que ese otro se vea cruzar (mismo orden que el servidor)
    const gpTope = (s, hk, M) => { if (!s.st) return Infinity; if (s.sd < M) return Math.max(s.sd, M - 0.5); if (s.p < M && s.fin) for (const k of Object.keys(cars)) { const o = cars[k]; if (k !== hk && o.fin && o.fin < s.fin && o.p < M) return M - 0.5; } return Infinity; };
    const gpPlace = (a, M, V, racing, dt, ppt) => {
      const { h, s } = a; let dp = s.p + (s.gpo || 0);
      if (racing && s.gvd != null && dp < s.gvd && s.gvd - dp < (M / V) * 0.5) dp = s.gvd; // nunca hacia atrás (Cote, 21 dic): ni al quedar detrás de otro
      s.gvd = racing ? dp : null;
      let f = (dp / M) * V; f = f >= V && !gpV() ? 0 : f - Math.floor(f); // (/gps ronda 5, A4: el que llegó sigue más allá de la meta, no vuelve a dibujarse en ella)
      const grid0 = gpsEnGrid(h, racing); if (grid0) { f = gpsGridF(h, M, V); s.gl = h.grid.lat != null ? h.grid.lat : s.gl; } // (/gps: sobre su cuadro)
      const want = (racing || (st.phase === 'race' && st.run && st.run.kind === 'clas')) && s.glat != null ? s.glat : h.grid && h.grid.lat != null ? h.grid.lat : -0.75 + 0.5 * (h.horse % 4); // fuera de la carrera, en su fila de la grilla
      const before = s.gl == null ? want : s.gl; s.gl = before + (want - before) * Math.min(1, dt * 6); // suave entre una lectura y otra (4 por segundo)
      // con los autos grandes (3 lado a lado), lat ±1 deja el auto justo dentro de cada borde
      const LMx = gpV() ? gpMed(st).latMuro : 1.05; // /gps (Cote, 23 dic): nunca más afuera que el muro ni más adentro que el borde (el servidor tampoco)
      const lane = 2 + Math.max(-LMx, Math.min(LMx, s.gl)) * 2.5; // lat ±1 = los bordes (laneRect va en quintos del ancho; 4 carriles, Cote 22 dic)
      const p = gpV() ? gpsPtLat(s.gl, f, s.yaw || 0) : gpsPt(lane, f); // /gps: el dibujo entero sobre el asfalto (gpsLatOff); lane, para la tele en 3D
      const side = dt > 0 ? (((s.gl - before) * 2.5) / dt) * g.lw : 0; const fwd = Math.max(1, (s.u || 0) * ppt); // como la trazada: + = hacia afuera
      const yaw = racing ? Math.max(-0.5, Math.min(0.5, Math.atan2(side, fwd))) : 0; s.yaw = (s.yaw || 0) + (yaw - (s.yaw || 0)) * Math.min(1, dt * 8);
      return { h, p: { ...p, h: p.h + s.yaw }, f, lane }; // f y lane: para la tele en 3D
    };
    const paint = (goal, dt, run) => {
      dt = dt || 0;
      fctx.clearRect(0, 0, g.W, g.H);
      if (g.fans && window.GPSPublico) { window.GPSPublico.momentos(st, snow()); if (!(host.classList.contains('gp3dtv') && host.classList.contains('gp-tvfull'))) window.GPSPublico.draw2D(fctx, g); } // (a pantalla completa no se ve: no se dibuja) // /gps ronda 8: destellos y brazos en las tribunas (en lote), más en la largada, los adelantamientos y la llegada
      if (g.gp) estLoad(); const e3 = estOk() && (st.phase === 'race' || gpsParr(st)); if (e3 !== host.classList.contains('gp3dtv')) { host.classList.toggle('gp3dtv', e3); fitAll(host); } // la transmisión, solo durante la carrera
      const e3f = e3 && tvFull(); if (e3f !== document.body.classList.contains('gp-tvfull-on')) document.body.classList.toggle('gp-tvfull-on', e3f); // (a pantalla completa: los logos, el QR y el aviso de KRB Kids van en su lugar)
      if (tbMode(st)) return paintTb(goal, dt); // true mientras los autos se acomodan
      const list = st.horses.filter((h) => goal[h.horse] != null);
      const leadH = st.phase === 'race' && list.length ? list.slice().sort(byPos)[0].horse : null;
      const M = meta(); const V = laps();
      const wpx = (g.gp ? ((g.T0 / 4) * 0.9 * 32) / 34 /* (/gps: g.T0, el ancho de antes: el auto no crece con la pista) */ /* el auto del ancho del carril: 0,9 × un cuarto de la pista (Cote, 22 dic) */ /* más grandes (Code 0, 20 dic: «grandes, 3 lado a lado»; antes 0,8) */ /* Grand Prix: caben 3 lado a lado (decisión 3 de Cote, 20 dic); antes Math.min(g.lw * 0.8, ((1.5 * lapLen(laneRect(g, 2)) * V) / M) * (26 / 66)) */ : g.lw * (mode === 'phone' || mode === 'mini' ? 0.85 : 0.72)) * (26 / 32); // el dibujo mide 32 de ancho con las ruedas (no 26): así el auto real ocupa ~0,8 del carril y le sobra espacio a los dos lados (consejo, 20 dic) // el auto cabe en su carril y le sobra un poco (Cote por Duet, 20 dic) // Grand Prix: el auto, 8 décimos de su carril (le sobra un poco de cada lado; Cote por Duet, 20 dic) // 19 dic (Cote por Duet: «los autos deberían ser un pelito más chiquititos… y la pista un poquito más ancha», «pero se tienen que apreciar bien»): con la pista 15 % más ancha, el auto queda casi del mismo porte y con espacio para pasar por al lado // más grandes en el GC y el tablero (Cote, 14 dic: «los autos… no se están viendo claros»)
      const racing = !!run && st.phase === 'race'; // solo mientras corren (no en la cuenta regresiva)
      let settling = false;
      // La trazada (Cote, 13 dic: «que se crucen… que se peguen atrás y pasen por la derecha… el lacito en las curvas…
      // ponerle un poco de color»). Solo se ve: quién va adelante lo sigue diciendo el servidor. Cada auto tiene un carril
      // que se mueve de a poco: con espacio se cierra hacia adentro; si alcanza al de adelante en su carril, sale por la
      // derecha (hacia afuera; si no hay espacio, por la izquierda), lo pasa y vuelve a cerrarse delante de él; y solo, sin
      // nadie cerca, hace el lacito en cada curva (abierto a la entrada, adentro en el vértice, abierto a la salida).
      // Fuera de la carrera vuelven de a poco a su carril de siempre.
      const mid = laneRect(g, 2); const ppt = (lapLen(mid) * V) / M; const Lc = ((66 / 26) * wpx) / (ppt || 1); // largo de un auto, en toques
      host._crLc = Lc;
      const cs = list.map((h) => { const s = cars[h.horse]; if (s.ln == null) { s.ln = h.horse; s.cut = 0; s.yaw = 0; s.cool = 0; } return { h, s, dp: s.p + (s.off || 0) }; }); // dp: donde se ve
      const busy = (a, lane, win, skip) => cs.some((o) => o !== a && o !== skip && Math.abs(o.dp - a.dp) < win * Lc && Math.abs(o.s.ln - lane) < 1.05);
      for (const a of g.gp ? [] : cs) {
        const s = a.s; let tgt = s.tl != null ? s.tl : a.h.horse; s.cool = Math.max(0, (s.cool || 0) - dt);
        if (!racing) tgt = a.h.horse;
        else if (s.p > 0) {
          const ahead = cs.find((o) => o !== a && o.dp > a.dp && o.dp - a.dp < 1.7 * Lc && Math.abs(o.s.ln - s.ln) < 1.05);
          if (ahead) {
            // pasa por al lado (Cote, 14 dic: «no que se choquen o paren, sino que tienen que pasar por al lado, buscar el
            // espacio»): primero por la derecha, si no por la izquierda, y si no, un carril más allá
            const b = Math.round(ahead.s.ln);
            for (const d of [1, -1, 2, -2, 3, -3, 4, -4]) { const l = b + d; if (l >= 0 && l <= 4 && Math.abs(l - ahead.s.ln) > 0.5 && !busy(a, l, 1.3, ahead)) { tgt = l; break; } }
            s.cool = 0.9;
          } else if (!s.cool && Math.abs(s.ln - tgt) < 0.15 && Math.round(s.ln) > 0 && !busy(a, Math.round(s.ln) - 1, 1.8)) { tgt = Math.round(s.ln) - 1; s.cool = 1.2; }
        }
        s.tl = tgt;
        const before = s.ln; s.ln += (tgt - s.ln) * Math.min(1, dt * (racing ? 2.6 : 3.5));
        if (Math.abs(tgt - s.ln) > 0.01) settling = true; else s.ln = tgt;
        a.dl = dt > 0 ? (s.ln - before) / dt : 0;
      }
      // Nadie pasa por encima de otro (Cote, 14 dic): si alcanza al de adelante y no tiene por dónde pasar, se queda justo
      // detrás hasta que se abra un carril (solo se ve así; el orden lo dice el servidor)
      const held = [];
      for (const a of g.gp ? [] : cs.slice().sort((x, y) => y.dp - x.dp || y.s.p - x.s.p)) {
        const s = a.s; let p = s.p;
        for (let k = 0; k < 6; k++) { const q = held.find((o) => Math.abs(o.p - p) < Lc && Math.abs(o.ln - s.ln) < 0.95); if (!q) break; p = q.p - Lc * 1.001; }
        const want = p - s.p; if (s.off == null) s.off = want; else { s.off += (want - s.off) * Math.min(1, dt * 6); if (Math.abs(want - s.off) < 0.01) s.off = want; else settling = true; }
        let dp = s.p + s.off; // tope: nunca se ve encima de otro, ni mientras vuelve a su lugar
        for (let k = 0; k < 6; k++) { const q = held.find((o) => Math.abs(o.p - dp) < Lc && Math.abs(o.ln - s.ln) < 0.95); if (!q) break; dp = q.p - Lc * 1.001; }
        if (dp < s.p + s.off) { s.off = dp - s.p; settling = true; }
        // Nunca hacia atrás (Cote, 19 dic: «chocan y se van para atrás… Se pueden empujar, pero que como que se resbalen…
        // siguen andando»): si quedar detrás lo haría retroceder, se queda donde iba y se corre un poco de lado
        const show = s.p + s.off; s.slide = 0;
        if (racing && s.vd != null && show < s.vd && s.vd - show < M / V * 0.5) { s.off = s.vd - s.p; s.slide = g.carr ? 0 : s.ln >= 2 ? -0.45 : 0.45; }
        if (racing && s.vd != null && s.p + s.off < s.vd - 1e-6) host._crBack = (host._crBack || 0) + 1;
        s.vd = racing ? s.p + s.off : null;
        held.push({ p: s.p + s.off, ln: s.ln });
      }
      // Grand Prix: autitos chocadores, nunca uno encima del otro (Cote, 20 dic: «No se puede hacer eso. Son autitos
      // chocadores»). El auto dibujado mide varios toques (más que el largo con que choca el servidor): si al dibujarlo se
      // montaría sobre otro (se tocan de largo y de lado), queda justo detrás, pegado, hasta que se abra espacio. Solo se ve
      // así: el orden lo dice el servidor
      if (g.gp) {
        const Wl = ((wpx * 32) / 26 / (g.lw * (2.5 - (0.8 * 5) / 6 - 0.05))) * 0.97; const hg = [];
        for (const a of cs.slice().sort((x, y) => y.s.p - x.s.p || x.h.horse - y.h.horse)) {
          const s = a.s; const gl = s.gl == null ? 0 : s.gl; let p = s.p; let qh = null; let q0 = null;
          for (let k = 0; k < 6; k++) { const q = hg.find((o) => Math.abs(o.p - p) < Lc && Math.abs(o.gl - gl) < Wl); if (!q) break; p = q.p - Lc * 1.001; qh = q.hk; if (!q0) q0 = q; }
          const want = p - s.p;
          // (revisión del consejo, 28 dic) el de adelante en el mismo carril: empieza a ceder antes del contacto (desde 1,3 largos, más
          // lo que necesita para frenar con desaceleración limitada) y queda pegado detrás, como siempre
          const x0 = s.p + (s.gpo || 0); const ven = Lc * GP_SUAVE.margen + ((s.u || 0) * (s.u || 0)) / (2 * GP_SUAVE.frenaSuelta); let ld = null; for (const o of hg) if (Math.abs(o.gl - gl) < Wl && o.p >= x0 && o.p - x0 < ven && (!ld || o.p < ld.p)) ld = o;
          const room = ld ? ld.p - Lc * 1.001 - s.p : null; if (ld && qh == null) qh = ld.hk;
          const wv = room != null && s.gpl === ld.hk && s.gpr != null && dt > 0 ? Math.max(-30, Math.min(30, (room - s.gpr) / dt)) : 0; s.gpr = room; s.gpl = ld ? ld.hk : null;
          if (qh != null) s.gpq = qh; const pasa = !!q0 && (q0.p < x0 || (s.gpPasa === q0.hk && want < s.gpo)); s.gpPasa = pasa ? q0.hk : null; const fast = pasa || (qh == null && s.gpq != null && cars[s.gpq] && cars[s.gpq].p < s.p); if (qh == null && s.gpo != null && s.gpo > -0.01) s.gpq = null; // el retenido que ya quedó adelante en el orden se suelta rápido
          if (s.gpo == null || !racing) { s.gpo = want; s.gpv = 0; } else if (pasa && want < s.gpo && s.gvd != null) { const vd = Math.max(0, (s.u || 0) + (s.gpv || 0) - GP_SUAVE.frenaSuelta * dt); s.gpv = vd - (s.u || 0); s.gpo = s.gvd + vd * dt - s.p; } // lo pasan por el mismo carril (el otro ya va adelante en el orden y se dibuja detrás): frena de a poco, sin pararse en seco
          else { gpSuelta(s, want, dt, { room, wv, u: s.u || 0, fast }); if (s.gpo > want) s.gpo = want; } // (GP SUAVE: se suelta de a poco, sin tirón) // tope: nunca se ve encima, ni mientras vuelve a su lugar
          if (racing && s.gvd != null && s.gdv != null && dt > 0) { const tp2 = s.gvd + (s.gdv + GP_SUAVE.acelSuelta2 * dt) * dt - s.p; if (s.gpo > tp2) { s.gpo = tp2; s.gpv = Math.min(s.gpv || 0, (tp2 + s.p - s.gvd) / dt - (s.u || 0)); } } // el dibujo nunca acelera de golpe (ni al quedar detrás de otro que ya avanzó)
          if (racing && s.gvd != null && s.p + s.gpo < s.gvd && s.gvd - s.p - s.gpo < (M / V) * 0.5) { s.gpo = s.gvd - s.p; s.gpv = -(s.u || 0); } // nunca hacia atrás (como gpPlace): espera donde iba y desde ahí vuelve a andar con tope de aceleración
          s.gdv = racing && s.gvd != null && dt > 0 ? Math.max(0, (s.p + s.gpo - s.gvd) / dt) : null;
          if (Math.abs(want - s.gpo) > 0.01) settling = true;
          hg.push({ p: s.p + s.gpo, gl, hk: a.h.horse });
        }
      }
      const drawn = cs.map((a) => {
        const { h, s } = a;
        if (g.gp) return gpPlace(a, M, V, racing, dt, ppt); let f = ((s.p + (s.off || 0)) / M) * V; f = f >= V ? 0 : f - Math.floor(f);
        const alone = racing && !cs.some((o) => o !== a && Math.abs(o.s.p - s.p) < 1.5 * Lc && Math.abs(o.s.ln - s.ln) < 2.6);
        const cf = curveShape(mid, f); s.cf = racing ? cf : 0; // para los sonidos: el chirrido en las curvas
        const want = alone && !g.carr ? 1.1 * cf : 0; const prev = s.cut || 0; // con los carriles marcados, cada auto va por dentro de su carril, sin cortar las curvas (Cote por Duet, 20 dic: «el auto tiene que pasar por esas líneas»)
        s.cut = prev + (want - prev) * Math.min(1, dt * 5); if (Math.abs(s.cut) > 0.01) settling = true; else if (!racing) s.cut = 0;
        const lane = g.carr ? Math.max(0, Math.min(4, s.ln + s.cut + (s.slide || 0))) : Math.max(-0.3, Math.min(4.3, s.ln + s.cut + (s.slide || 0)));
        const p = pointAt(laneRect(g, lane), f);
        // el auto se inclina hacia donde va mientras cambia de carril
        const side = ((a.dl || 0) + (dt > 0 ? (s.cut - prev) / dt : 0)) * g.lw; const fwd = Math.max(1, (s.u || 0) * ppt);
        const yaw = racing ? Math.max(-0.5, Math.min(0.5, Math.atan2(side, fwd))) : 0; s.yaw = (s.yaw || 0) + (yaw - (s.yaw || 0)) * Math.min(1, dt * 8);
        return { h, p: { ...p, h: p.h + s.yaw } };
      });
      if (e3) paint3d(drawn, racing, leadH); // la transmisión: los mismos lugares, dibujados en el estadio (y la pista 2D sigue alrededor)
      if (e3f && est.st === 2) return settling; // a pantalla completa la pista 2D queda tapada: sin dibujar sus autos, nombres ni chispas (más fluido)
      // Roces: los dos autos se tocan (se acercan un poco de lado) y saltan chispas entre ellos, alrededor de 1 s
      const now = snow(); const sparks = [];
      for (const rc of (st.phase === 'race' && st.run && st.run.roces) || []) {
        const age = now - rc.at; if (age < 0 || age > 1100) continue;
        const A = drawn.find((x) => x.h.horse === rc.a); const B = drawn.find((x) => x.h.horse === rc.b); if (!A || !B) continue;
        const k = 0.2 * Math.sin((age / 1100) * Math.PI) * (1 + 0.25 * Math.sin(age / 35)); // un toque con temblor
        // solo de lado: el roce nunca los tira hacia atrás (Cote, 19 dic)
        const nx = -Math.sin(A.p.h); const ny = Math.cos(A.p.h); const side = (B.p.x - A.p.x) * nx + (B.p.y - A.p.y) * ny;
        const dx = nx * side; const dy = ny * side;
        if (!g.carr) { A.p = { ...A.p, x: A.p.x + dx * k, y: A.p.y + dy * k }; B.p = { ...B.p, x: B.p.x - dx * k, y: B.p.y - dy * k }; } // con los carriles marcados, el roce no los saca de su carril (dique 2, 20 dic): solo las chispas
        sparks.push({ x: (A.p.x + B.p.x) / 2, y: (A.p.y + B.p.y) / 2, age, seed: rc.at % 997 });
      }
      if (g.gp && mode !== 'phone' && mode !== 'mini' && st && (st.phase === 'result' || st.phase === 'done')) gpConfeti(fctx, g, now); /* el confeti del estadio (imagen aprobada, 21 dic): solo en el festejo del ganador, nunca en la práctica, la vuelta lanzada ni la carrera (Code 0, 22 dic) */
      // La grilla pintada en la pista, detrás de la meta (Code 0 por Cote, 20 dic: como la ilustración v8, «5 ] 3 ] POLE ]» y
      // «4 ] 2 ]»): cada lugar con su ángulo delante del auto y su número (el 1.º dice POLE); los autos la dejan al partir
      if (g.gp && (st.phase === 'bets' || st.phase === 'race')) {
        const Lp = (66 / 26) * wpx; const Wp = (34 / 26) * wpx;
        fctx.save(); fctx.lineCap = 'square';
        for (const h of st.horses) {
          if (h.out || !h.grid) continue;
          const f = gpsGridF(h, M, V);
          const lane = 2 + Math.max(-1.05, Math.min(1.05, h.grid.lat || 0)) * 2.5;
          const q = gpV() ? gpsPtLat(h.grid.lat || 0, f, 0) : gpsPt(lane, f); // (/gps: el cuadro, donde va su auto)
          fctx.save(); fctx.translate(q.x, q.y); fctx.rotate(q.h);
          const fx = Lp * 0.56; const hw = Wp * 0.5; const arm = Lp * 0.16;
          fctx.strokeStyle = 'rgba(255,255,255,.72)'; fctx.lineWidth = Math.max(2, g.lw * 0.06);
          fctx.beginPath(); fctx.moveTo(fx - arm, -hw); fctx.lineTo(fx, -hw); fctx.lineTo(fx, hw); fctx.lineTo(fx - arm, hw); fctx.stroke();
          const lbl = h.grid.pos === 1 ? 'POLE' : String(h.grid.pos);
          // (/gps, Cote 22 dic: los números de la parrilla se leen: al lado del cajón, hacia el carril vacío, no bajo el auto)
          const sdN = gpV() ? ((h.grid.lat || 0) < 0 ? -1 : 1) : 0;
          fctx.translate(gpV() ? fx - Lp * 0.3 : fx - arm - Lp * 0.08, sdN * (hw + Wp * 0.45)); if (Math.cos(q.h) < -0.1) fctx.rotate(Math.PI); // el texto siempre derecho
          fctx.fillStyle = gpV() ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.62)'; fctx.font = `800 ${Math.max(9, Math.round(Wp * (gpV() ? 0.6 : 0.34)))}px Manrope, Arial, sans-serif`;
          fctx.textAlign = gpV() ? 'center' : Math.cos(q.h) < -0.1 ? 'left' : 'right'; fctx.textBaseline = 'middle'; fctx.fillText(gpV() && h.grid.pos === 1 ? '1' : lbl, 0, 0);
          fctx.restore();
        }
        fctx.restore();
      }
      // los autos siempre sólidos, también en la práctica y la vuelta lanzada (Cote, 27 dic: «Los quiero sólidos»; antes, fantasmas al 55 %). Solo el aspecto: siguen sin chocarse
      for (const { h, p } of drawn.slice().sort((a, b) => cars[a.h.horse].p - cars[b.h.horse].p)) drawCar(fctx, p.x, p.y, p.h, carSprite(h.color, 0, wpx, Math.max(2, fdpr), g.gp), { glow: st.phase === 'race' ? (g.gp ? (h.batOn ? 1 : (h.bat || 0) / 200) : (h.barra || 0) / 25) : 0, turbo: h.turbo || (g.gp && !!h.batOn), tu: st.phase === 'race' && g.gp && !!h.batOn, star: st.phase === 'race' && !!h.starOn, vec: !g.gp && (mode === 'gc' || mode === 'full') ? { color: h.color, n: 0 } : null }); // el que va adelante, encima
      const drawSparks = () => { for (const sp of sparks) { // chispas: rayitas amarillas y blancas que salen del punto de contacto (encima de todo)
        const n = 9; const len = g.lw * (0.55 + 0.7 * (sp.age / 1100)); fctx.save(); fctx.lineCap = 'round'; fctx.lineWidth = Math.max(2, g.lw * 0.1);
        for (let i = 0; i < n; i++) {
          const a = ((sp.seed * 7 + i * 137 + Math.floor(sp.age / 90) * 53) % 360) * (Math.PI / 180); const l = len * (0.5 + ((i * 31 + sp.seed) % 10) / 20);
          fctx.strokeStyle = i % 3 ? '#ffd84d' : '#ffffff'; fctx.globalAlpha = 1 - sp.age / 1100;
          fctx.beginPath(); fctx.moveTo(sp.x + Math.cos(a) * l * 0.3, sp.y + Math.sin(a) * l * 0.3); fctx.lineTo(sp.x + Math.cos(a) * l, sp.y + Math.sin(a) * l); fctx.stroke();
        }
        fctx.restore();
      } };
      if (mode === 'phone' || mode === 'mini') { drawSparks(); return settling; } // en la mini pista, sin etiquetas: los nombres van en la franja
      paintTags(drawn, leadH, racing); drawSparks();
      return settling;
    };
    // La carrera de desempate: todos los empatados, autos pequeños repartidos en carriles finos, 3 vueltas hasta la meta
    // (Cote: «por lo menos tres vueltas, igual que las otras»); el que va adelante con brillo dorado y los primeros con su
    // nombre, sin que las etiquetas se tapen (Cote: «tiene que verse un poquito más claro todo»)
    const paintTb = (goal, dt) => {
      const M = meta(); const V = tbLaps(st); const all = st.tb.all; dt = dt || 0;
      const wpx = g.lw * (mode === 'phone' ? 0.6 : all.length > 40 ? 0.56 : all.length > 12 ? 0.75 : 0.88); // con la pista más ancha (19 dic), del mismo porte que antes // más grandes (Cote, 14 dic)
      // Cada auto encuentra su lugar (Cote, 14 dic: «no pueden pasar por arriba de otros»): 5 carriles; el que va adelante
      // elige primero; si su carril está ocupado a su altura, pasa al libre más cercano, y si los 5 están ocupados, espera
      // justo detrás (en la largada quedan en filas de a 5 detrás de la línea). Solo se ve así: el orden lo dice el servidor
      const ppt = (lapLen(laneRect(g, 2)) * V) / M; const Lc = ((66 / 26) * wpx) / (ppt || 1) * 1.08; // largo de un auto, en toques
      host._crLc = Lc;
      const vis = (c) => c.p + (c.off || 0); // donde se ve (con lo que lo retienen detrás de otro)
      const list = all.filter((x) => cars[`t${x.n}`]).map((x) => ({ x, c: cars[`t${x.n}`] })).sort((a, b) => vis(b.c) - vis(a.c) || b.c.p - a.c.p || a.x.n - b.x.n);
      const taken = []; const pos = {}; let settling = false; let held = 0;
      // ocupado: alguien a su altura en ese carril; con «mirar adelante», también alguien un poco más adelante, para
      // cambiarse de carril antes de alcanzarlo y pasar por al lado sin frenar (Cote, 14 dic: «tienen que pasar por al lado»)
      // y si quedó atrás de otro, el carril tiene que estar libre desde donde se ve hasta donde va de verdad
      const busy = (lane, from, to) => taken.some((q) => q.p > from - Lc && q.p < to + Lc && (Math.abs(q.lane - lane) < 0.95 || Math.abs(q.ln - lane) < 0.95));
      for (const { x, c } of list) {
        const fresh = c.tl == null; if (fresh) { c.tl = (x.n - 1) % 5; c.ln = c.tl; c.off = 0; }
        let p = c.p; let lane = null;
        for (let k = 0; k < 40 && lane == null; k++) {
          const cur = vis(c); const far = Math.max(cur, p); const look = !fresh && c.p > 0 && k === 0;
          const tries = look ? [[cur, far + Lc * 1.4], [cur, far], [p, p]] : [[p, p]];
          for (const [a0, a1] of tries) { for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) { const l = c.tl + d; if (l >= 0 && l <= 4 && !busy(l, a0, a1)) { lane = l; break; } } if (lane != null) break; }
          if (lane == null) { let back = Infinity; for (const q of taken) if (Math.abs(q.p - p) < Lc && q.p < back) back = q.p; p = back - Lc * 1.001; } // los 5 ocupados: detrás
        }
        if (lane == null) lane = c.tl;
        c.tl = lane; c.ln += (lane - c.ln) * Math.min(1, dt * 5); if (Math.abs(lane - c.ln) < 0.01) c.ln = lane;
        if (fresh) c.off = p - c.p; else { c.off += (p - c.p - c.off) * Math.min(1, dt * 6); if (Math.abs(p - c.p - c.off) < 0.01) c.off = p - c.p; }
        if (c.ln !== lane || c.off !== p - c.p) settling = true;
        // tope: mientras se cambia de carril o se acerca, nunca queda encima de otro (se queda justo detrás)
        let dp = c.p + c.off;
        for (let k = 0; k < 40; k++) { const q = taken.find((o) => Math.abs(o.p - dp) < Lc && Math.abs(o.ln - c.ln) < 0.95); if (!q) break; dp = q.p - Lc * 1.001; }
        if (dp < c.p + c.off) { c.off = dp - c.p; settling = true; held++; }
        // nunca hacia atrás (Cote, 19 dic, en el desempate de 38: «chocan y se van para atrás»): si quedar detrás lo haría
        // retroceder, sigue donde iba, un poco corrido de lado (se pueden empujar y rozar, pero siguen andando)
        const tbRun = !st.tb.wait && !!st.tb.start && snow() >= st.tb.start; let slide = 0;
        if (tbRun && c.vd != null && dp < c.vd && c.vd - dp < M / V * 0.5) { dp = c.vd; c.off = dp - c.p; slide = c.ln >= 2 ? -0.45 : 0.45; }
        if (tbRun && c.vd != null && dp < c.vd - 1e-6) host._crBack = (host._crBack || 0) + 1; // para las pruebas: nunca debería pasar
        c.vd = tbRun ? dp : null;
        taken.push({ p: dp, lane, ln: c.ln });
        let f = (dp / M) * V; f = f >= V ? 0 : f - Math.floor(f);
        pos[x.n] = pointAt(laneRect(g, Math.max(-0.3, Math.min(4.3, c.ln + slide))), f);
      }
      host._crHeld = held; // para las pruebas: cuántos autos quedaron retenidos detrás de otro en este cuadro
      // primero los de atrás, encima los que van adelante; el primero, con brillo
      const order = all.filter((x) => pos[x.n]).sort((a, b) => cars[`t${a.n}`].p - cars[`t${b.n}`].p);
      const lead = order.length && cars[`t${order[order.length - 1].n}`].p > 0 ? order[order.length - 1].n : 0;
      for (const x of order) { const p = pos[x.n]; drawCar(fctx, p.x, p.y, p.h, carSprite(tbColor(x.n), x.n, wpx, Math.max(2, fdpr)), { glow: x.n === lead ? 1 : 0, turbo: false, vec: mode === 'gc' || mode === 'full' ? { color: tbColor(x.n), n: x.n } : null }); }
      if (mode === 'phone' || mode === 'mini') return settling;
      // Los nombres siempre a la vista (Cote, 14 dic: «los letreros van y vuelven… Los nombres deberían mantenerse siempre»):
      // cada auto lleva su nombre; si su lugar choca con otro letrero, prueba al otro lado del auto o un poco más allá, y se
      // queda donde estaba mientras siga libre (no salta de lado en cada cuadro). Nunca va al centro de la pista (la cámara)
      const px = Math.max(12, g.lw * 0.72); const placed = []; const now = performance.now();
      const pad = g.lw * padK(g); const L = g.mx + g.T + pad; const R = g.W - L; const T = g.my + g.T + pad; const B = g.H - (g.my + g.T + pad * 0.7);
      const over = (r) => { let a = 0; for (const q of placed) { const ox = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x); const oy = Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y); if (ox > 0 && oy > 0) a += ox * oy; } return a; };
      const inMid = (r) => r.x + r.w > L && r.x < R && r.y + r.h > T && r.y < B;
      for (const x of order.slice().reverse()) { // primero los de adelante
        const p = pos[x.n]; const text = x.f || ''; if (!p || !text) continue;
        const sp = tagSprite(text, tbColor(x.n), px, { lead: x.n === lead }, tagDpr(fctx)); const tw = sp.w; const th = sp.hh;
        const nx = Math.sin(p.h); const ny = -Math.cos(p.h); const off = g.lw * 0.95;
        const tx = Math.cos(p.h); const ty = Math.sin(p.h); const sl = tw * 0.55 + g.lw * 0.2;
        const ks = []; for (const k of [off, -off, off + th * 1.1, -(off + th * 1.1), off + th * 2.2, -(off + th * 2.2)]) for (const a of [0, sl, -sl]) ks.push([k, a]); // a un lado, al otro, más allá, o corrido hacia adelante o atrás
        const rect = (k) => ({ x: p.x + nx * k[0] + tx * k[1] - tw / 2, y: p.y + ny * k[0] + ty * k[1] - th / 2, w: tw, h: th });
        const out = (r) => r.x < 2 || r.y < 2 || r.x + r.w > g.W - 2 || r.y + r.h > g.H - 2;
        const mem = tbTag[x.n] || (tbTag[x.n] = { i: 0, at: 0 });
        let pick = -1;
        const cur = rect(ks[mem.i]);
        if (!inMid(cur) && !out(cur) && !over(cur)) pick = mem.i;
        else if (now - mem.at < 600 && !inMid(cur) && !out(cur)) pick = mem.i; // recién cambió: espera un poco antes de volver a moverse
        if (pick < 0) { let best = Infinity; for (let i = 0; i < ks.length; i++) { const r = rect(ks[i]); const cost = (inMid(r) ? 1e9 : 0) + (out(r) ? 1e8 : 0) + over(r) + i; if (cost < best) { best = cost; pick = i; } } }
        if (pick !== mem.i) { mem.i = pick; mem.at = now; }
        const r = rect(ks[pick]); placed.push(r);
        drawTag(fctx, r.x + tw / 2, r.y + th / 2, text, tbColor(x.n), px, { lead: x.n === lead });
      }
      return settling;
    };
    // Las etiquetas (Cote, 14 dic: «los autos no se ven claros»; «No es necesario que digan morado»): solo el nombre del
    // piloto (el color ya dice el equipo), solo mientras corren (detenidos en la partida o en la meta se apilaban encima de
    // los autos y del nombre del circuito) y sin taparse entre ellas ni tapar otro auto: si no cabe adentro, va afuera
    const paintTags = (drawn, leadH, racing) => {
      if (!racing || g.gp) return; /* Grand Prix (Cote, 22 dic): «que no salgan los nombres de los participantes en los autos»; el auto se reconoce por su color y su número, y los nombres quedan en la tabla y las tarjetas */
      const px = Math.max(12, g.lw * 0.74); const off = g.lw * 1.15; const placed = [];
      const ins = mode === 'full' || mode === 'gc' ? g.T - g.lw * 0.15 : -1; // en la tele, el centro tiene las tarjetas encima: ahí la etiqueta quedaría tapada (consejo, 20 dic: «PAULA» se veía «AULA»)
      const hit = (r) => r.x < 2 || r.y < 2 || r.x + r.w > g.W - 2 || r.y + r.h > g.H - 2 // que no se salga de la pantalla
        || (ins > 0 && r.x + r.w > g.mx + ins && r.x < g.W - g.mx - ins && r.y + r.h > g.my + ins && r.y < g.H - g.my - ins)
        || placed.some((q) => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h)
        || (g.gp ? drawn.some((d) => r.x < d.p.x + gL * 0.5 && d.p.x - gL * 0.5 < r.x + r.w && r.y < d.p.y + gL * 0.36 && d.p.y - gL * 0.8 < r.y + r.h) // Grand Prix: ni sobre el auto ni sobre el conejo y sus orejas
          : drawn.some((d) => d.p.x > r.x - g.lw * 0.4 && d.p.x < r.x + r.w + g.lw * 0.4 && d.p.y > r.y - g.lw * 0.3 && d.p.y < r.y + r.h + g.lw * 0.3));
      const gL = g.gp ? (((g.T / 3) * 0.92 * 32) / 34) * (26 / 32) * GP_LW : 0; // Grand Prix: el largo del auto en pantalla
      const ov = (r, x0, y0, x1, y1) => Math.max(0, Math.min(r.x + r.w, x1) - Math.max(r.x, x0)) * Math.max(0, Math.min(r.y + r.h, y1) - Math.max(r.y, y0));
      const gpTagCost = (r) => { // lo que tapa una etiqueta: un auto o su conejo (lo peor), fuera de la pantalla, otra etiqueta, el centro
        let c = 0; for (const d of drawn) c += 100 * ov(r, d.p.x - gL * 0.5, d.p.y - gL * 0.8, d.p.x + gL * 0.5, d.p.y + gL * 0.36);
        c += 60 * (r.w * r.h - ov(r, 2, 2, g.W - 2, g.H - 2)); for (const q of placed) c += 10 * ov(r, q.x, q.y, q.x + q.w, q.y + q.h);
        if (ins > 0) c += ov(r, g.mx + ins, g.my + ins, g.W - g.mx - ins, g.H - g.my - ins);
        return c;
      };
      for (const { h, p } of drawn) {
        const nx = Math.sin(p.h); const ny = -Math.cos(p.h); // hacia adentro de la pista
        const text = soloNombre(h.name) || String(h.hname).replace(/^Equipo /, ''); // sin apellidos (Cote, 20 dic)
        const o = { last: st.run && st.run.last === h.horse, lead: leadH === h.horse };
        const sp = tagSprite(text, h.color, px, o, tagDpr(fctx)); const tw = sp.w; const th = sp.hh;
        let best = null;
        // Grand Prix (Cote, 21 dic: «tiene que verse como el conejo real compitiendo»): la etiqueta, debajo del auto en la pantalla
        // (o arriba, pasadas las orejas, o a un lado), nunca encima del conejo ni de otro auto
        const sx = gL * 0.5 + tw / 2 + g.lw * 0.15; const dn = gL * 0.36 + th * 0.62; const up = gL * 0.8 + th * 0.62;
        const ks = g.gp ? [[0, dn], [0, -up], [sx, 0], [-sx, 0], [0, dn + th * 1.15], [0, -(up + th * 1.15)], [sx, -gL * 0.3], [-sx, -gL * 0.3], [sx, gL * 0.3], [-sx, gL * 0.3]]
          : [off, -off, off + th * 1.15, -(off + th * 1.15), off + th * 2.3, -(off + th * 2.3), -(off + th * 3.45), -(off + th * 4.6)].map((k) => [nx * k, ny * k]);
        let bestS = Infinity;
        for (const [kx, ky] of ks) {
          const r = { x: p.x + kx - tw / 2, y: p.y + ky - th / 2, w: tw, h: th };
          if (g.gp) { const sc = gpTagCost(r); if (sc < bestS) { bestS = sc; best = r; } if (!sc) break; continue; } // Grand Prix: si ninguno queda libre, donde tape menos (primero, nunca un conejo)
          if (!best || (best.x < 2 || best.y < 2 || best.x + best.w > g.W - 2 || best.y + best.h > g.H - 2)) best = r; // si ninguno queda libre, por lo menos dentro de la pantalla
          if (!hit(r)) { best = r; break; }
        }
        placed.push(best);
        drawTag(fctx, best.x + tw / 2, best.y + th / 2, text, h.color, px, o);
      }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const llega = { t: 0, st: 0, g: [], at: [] }; // (GP FLUIDO) cada cuánto llegan de verdad las posiciones (los últimos 4 s); (GP SUAVE) y lo viejo que está el dato anterior al llegar el nuevo (el atraso de la red)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => size()) : null;
    if (ro) { ro.observe(host); ro.observe(bg); } else addEventListener('resize', size);
    if (document.fonts && document.fonts.load) document.fonts.load('800 20px "Big Shoulders Display"').then(() => { for (const k of Object.keys(tagSprites)) delete tagSprites[k]; if (g) { drawTrack(bctx, g, venue, pista); kick(); } }).catch(() => {});
    return {
      set(next) {
        const pz = pistaOf(next);
        if (g && mode === 'gc' && g.gp5 !== (lastModo === 'gp')) size(); // (el GC de Las 500 Millas tiene su propia pista: se vuelve a medir al cambiar de modo)
        if (next.venue !== venue || pz !== pista || (g && g.gp !== gpOf(next))) { venue = next.venue; pista = pz; if (g) { g.gp = gpOf(next); drawTrack(bctx, g, venue, pista); } }
        // Al pasar a otra carrera (o a otro juego) los autos vuelven de un salto a la partida, sin correr hacia atrás
        const cont = st && st.gen === next.gen && st.race === next.race && (next.phase === st.phase || (st.phase === 'race' && (next.phase === 'result' || next.phase === 'done')));
        if (!cont) { for (const k of Object.keys(cars)) delete cars[k]; for (const k of Object.keys(tbTag)) delete tbTag[k]; }
        if (tbMode(next)) { // el desempate: igual que en la carrera, dónde va cada auto y a qué velocidad (Cote: «se ve trabado»)
          const t = next.now || snow(); const M = next.meta || 400; const tm = next.tb.meta || 1;
          for (const x of next.tb.all) {
            const d = Math.min(M, (x.taps / tm) * M); const v = ((x.v || 0) / tm) * M;
            const s = cars[`t${x.n}`] || (cars[`t${x.n}`] = { p: d, u: 0 });
            s.sd = d; s.sv = s.sv == null ? v : s.sv + (v - s.sv) * 0.35; s.st = t;
          }
        }
        if (next.phase === 'race' && next.run) {
          { const tn = performance.now(); const sn = snow(); if (llega.t) { llega.g.push(Math.max(tn - llega.t, sn - llega.st)); llega.at.push(tn); } llega.t = tn; llega.st = next.now || sn; while (llega.at.length && tn - llega.at[0] > 4000) { llega.at.shift(); llega.g.shift(); } } // (GP FLUIDO)
          const t = next.now || snow(); const M = next.meta || 400;
          for (const h of next.horses) {
            if (h.out) continue;
            const Mx = gpV() ? Infinity : M; const s = cars[h.horse] || (cars[h.horse] = { p: Math.min(Mx, h.d), u: 0 }); // (/gps ronda 5, A4: sin cortar en la meta)
            // dónde va y a qué velocidad, a la hora del servidor (la velocidad, suavizada: los toques llegan a tirones)
            s.sd = Math.min(Mx, h.d); s.sv = s.sv == null || gpOf(next) ? h.v || 0 : s.sv + ((h.v || 0) - s.sv) * 0.35; s.st = t; // Grand Prix: la velocidad tal cual (la calcula el servidor, ya viene pareja): al frenar, el auto de arriba frena al mismo tiempo
            if (h.lat != null) s.glat = h.lat; // Grand Prix: dónde va de lado, lo que manda el celular del piloto
            s.fin = h.fin || 0; // (revisión del consejo, 28 dic) cuándo cruzó la meta según el servidor: gpTope
          }
        }
        st = next; if (!g) size(); kick();
      },
      geo: () => g,
      stop() { cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); else removeEventListener('resize', size); },
    };
  };
  // El QR nunca encima de la pista (Cote por Duet, 19 dic: «ojo que el QR todavía sigue saliéndose a la pista»): se mide
  // dónde quedó y, si una de sus esquinas pisa el borde de adentro (las esquinas de adentro son curvas), se corre hacia el
  // centro lo justo, en cualquier tamaño de pantalla. Lo revisa cada 0,7 s (cambian el relato, las tarjetas, el tamaño).
  const keepQR = (box, g) => {
    if (!box || !g) return;
    const br = box.getBoundingClientRect(); const ri = Math.max(0, g.R - g.T); const m = g.lw * 0.35;
    const x0 = g.mx + g.T; const y0 = g.my + g.T; const x1 = g.W - g.mx - g.T; const y1 = g.H - g.my - g.T;
    for (const q of document.querySelectorAll('.cr-qr')) {
      if (!q.offsetWidth) continue;
      if (window.__gps && getComputedStyle(q).position === 'fixed') { if (q.style.left) q.style.left = ''; continue; } // /gps ronda 5 (diseñador 3): el QR fijo (podio, bloque de la transmisión) ya tiene su lugar
      const abs = getComputedStyle(q).position === 'absolute'; const prop = abs ? 'marginLeft' : 'left';
      const old = parseFloat(q.style[prop]) || 0; const r = q.getBoundingClientRect();
      const L = r.left - br.left - old; const R2 = r.right - br.left - old; const T = r.top - br.top; const B = r.bottom - br.top;
      // lo que hay que correrlo: a la derecha si pisa por la izquierda, a la izquierda si pisa por la derecha
      const need = (px, py, side) => {
        const cy = py < y0 + ri ? y0 + ri : py > y1 - ri ? y1 - ri : null; const dy = cy == null ? 0 : Math.abs(py - cy);
        const half = cy == null ? Infinity : (ri - m > dy ? Math.sqrt((ri - m) * (ri - m) - dy * dy) : 0);
        if (side < 0) { const minX = cy == null ? x0 + m : x0 + ri - half; return Math.max(0, minX - px); }
        const maxX = cy == null ? x1 - m : x1 - ri + half; return Math.min(0, maxX - px);
      };
      const dx = box.classList.contains('gpm') ? 0 : Math.max(need(L, T, -1), need(L, B, -1)) || Math.min(need(R2, T, 1), need(R2, B, 1)); // GC del Grand Prix: la pista va en chico abajo, el QR no la pisa
      const v = `${Math.round(dx)}px`; if (q.style[prop] !== v) q.style[prop] = v;
    }
  };
  // El centro libre de la pista, para lo que va adentro (tarjetas, títulos, la cámara en el GC)
  const setInfield = (el, g) => {
    if (!el || !g) return;
    const pad = g.lw * padK(g); // deja ver los números de los autos que corren por dentro
    el.style.left = `${g.mx + g.T + pad}px`; el.style.right = `${g.mx + g.T + pad}px`; el.style.top = `${g.my + g.T + pad}px`; el.style.bottom = `${g.my + g.T + pad * 0.7}px`;
    // los logos del local, también adentro
    const b = document.body.style;
    b.setProperty('--cr-ib', `${g.my + g.T + pad * 0.7}px`); b.setProperty('--cr-il', `${g.mx + g.T + pad}px`); b.setProperty('--cr-it', `${g.my + g.T + pad}px`); b.setProperty('--cr-ir', `${g.mx + g.T + pad}px`); b.setProperty('--cr-up', `${Math.max(0, pad - g.lw * 0.8)}px`);
    // Con la pista más redonda, las esquinas de adentro son curvas: lo que va en las esquinas (QR, cartel, logos) se corre hacia
    // el centro lo justo para no pisar la pista (Cote, 19 dic: «el código QR está con una pata dentro de la pista… el Gran Premio también está salido»)
    const ri = Math.max(0, g.R - g.T); const cxOf = (e) => (e >= ri ? 0 : ri - Math.sqrt(Math.max(0, ri * ri - (ri - e) * (ri - e)))); // e: cuánto baja desde el borde de adentro
    const upPx = Math.max(0, pad - g.lw * 0.8); const m0 = g.lw * 0.25;
    const xt = Math.max(0, cxOf(pad - upPx) + m0 - pad); const xb = Math.max(0, cxOf(pad * 0.7) + m0 - pad);
    b.setProperty('--cr-cx', `${Math.round(xt)}px`); b.setProperty('--cr-cxb', `${Math.round(xb)}px`); // el GC de arriba, pegado a la pista (19 dic)
    fitNames(el);
  };

  // ---------- Lee el juego: rápido mientras corre una carrera, tranquilo el resto del tiempo ----------
  // Mientras corren, las pantallas reciben dónde va cada auto por el aviso inmediato (evento «carrera», 4 por segundo;
  // Code 0, 13 dic) y leen el estado completo cada 2,5 s, o al tiro si cambió el juego (`rev`), la carrera o el relato.
  // Si el empuje no llega (sin conexión en vivo, un monitor sin quien le pase el aviso), leen como antes, cada 0,3 s.
  const PUSH_OK = 1500;
  const merge = (st, p) => {
    if (p.k === 't') {
      if (!tbMode(st) || !st.tb.all || st.tb.all.length !== p.t.length) return null;
      const taps = (n) => (p.t[n - 1] ? p.t[n - 1][0] : 0);
      const top = st.tb.top.map((x) => ({ ...x, taps: taps(x.n) })).sort((a, b) => b.taps - a.taps);
      return { ...st, now: p.now, tb: { ...st.tb, live: true, all: st.tb.all.map((x, i) => (p.t[i] ? { ...x, taps: p.t[i][0], v: p.t[i][1] } : x)), top } };
    }
    if (st.phase !== 'race' || !st.run) return null;
    const by = {}; for (const x of p.h) by[x[0]] = x;
    const horses = st.horses.map((h) => { const x = by[h.horse]; return x ? (x.length > 5 ? { ...h, d: x[1], v: x[2], tps: x[3], barra: x[4], stars: x[5], starOn: !!x[6], turbo: !!x[6] || (h.turbo && !h.starOn), starBy: x[7] || '', lat: x.length > 8 ? x[8] : h.lat, bat: x.length > 9 ? x[9] : h.bat, batOn: x.length > 10 ? !!x[10] : h.batOn, dk: x.length > 11 ? x[11] : h.dk } : { ...h, d: x[1], v: x[2], tps: x[3], barra: x[4] }) : h; });
    if (p.o) horses.forEach((h, i) => { const k = p.o.indexOf(h.horse); if (k >= 0) horses[i] = { ...h, pos: k + 1, kmh: Math.round((h.v || 0) * GP_KMH) }; }); // Grand Prix: el lugar y los km/h del servidor (la misma cuenta en todas las vistas)
    const lead = p.h.reduce((m, x) => Math.max(m, x[1]), 0);
    const ro = p.ro ? { roces: p.ro } : {}; // Las 500 Millas: los choques también en el aviso (la repetición del tablero no espera la lectura completa)
    return { ...st, now: p.now, horses, run: { ...st.run, lead: Math.round(Math.min(lead, st.meta || lead) * 10) / 10, last: p.last, ...ro } };
  };
  const follow = (paint, url = '/api/carrera') => {
    let alive = true; let t = 0; let busy = false; let cur = null; let pushAt = 0; let pushNow = 0; let askAt = 0;
    const tick = async () => {
      if (busy) return; busy = true; askAt = Date.now();
      const t0 = Date.now(); const st = await api('GET', url).catch(() => null); const t1 = Date.now();
      busy = false;
      if (!alive) return;
      if (st) { sync(st, t0, t1); cur = st; paint(st); }
      clearTimeout(t);
      t = setTimeout(tick, quick(st) ? (Date.now() - pushAt < PUSH_OK ? 2500 : 300) : 1500);
    };
    const onPush = (e) => {
      const p = e.detail; if (!alive || !p || !p.now || p.now <= pushNow) return; // el mismo aviso puede llegar dos veces (propio y del marco de afuera)
      pushNow = p.now; pushAt = Date.now();
      if (!cur || cur.gen !== p.gen) { if (!busy && Date.now() - askAt > 700) tick(); return; }
      const sa = cur.run && cur.run.say ? cur.run.say.at : 0;
      const stale = cur.rev !== p.rev || (p.k === 'r' && (cur.phase !== 'race' || cur.race !== p.race || sa !== p.sa));
      if (stale && !busy && Date.now() - askAt > 700) tick();
      if (p.now < cur.now) return; // la lectura completa ya trae algo más nuevo
      const m = merge(cur, p); if (m) { cur = m; paint(m); }
    };
    window.addEventListener('krb-carrera', onPush);
    const stopFps = document.body.classList.contains('obs') && !window.__mon ? fpsMeter(() => cur) : () => {};
    tick();
    const off = window.onAviso ? window.onAviso(tick) : () => {};
    const stop = () => { alive = false; clearTimeout(t); off(); window.removeEventListener('krb-carrera', onPush); stopFps(); };
    stop.seen = (st) => { if (st) cur = st; }; // lo que la página pintó por su cuenta (la respuesta de una acción del panel)
    return stop;
  };
  // Cuadros por segundo del GC de OBS (Code 0, 13 dic: en Frida dibujaba unos 2 por segundo): cada 10 s cuenta durante
  // 3 s cuántos cuadros da de verdad la página y se lo avisa a la Sala (el panel lo muestra). No desde los monitores.
  const fpsMeter = (getSt) => {
    let on = true; let raf = 0; let n = 0; let t0 = 0;
    const page = (location.hash.replace(/^#\/?/, '').split('?')[0] || 'escena').slice(0, 40);
    const count = () => { n++; raf = requestAnimationFrame(count); };
    const sample = () => {
      if (!on || document.hidden) return;
      n = 0; t0 = performance.now(); raf = requestAnimationFrame(count);
      setTimeout(() => {
        cancelAnimationFrame(raf); raf = 0; if (!on) return;
        const fps = (n * 1000) / Math.max(1, performance.now() - t0); const st = getSt();
        api('POST', '/api/carrera/fps', { p: page, fps: Math.round(fps * 10) / 10, run: !!(st && (st.phase === 'race' || tbMode(st))) }).catch(() => {});
      }, 3000);
    };
    const t = setInterval(sample, 10000); setTimeout(sample, 2000);
    return () => { on = false; clearInterval(t); cancelAnimationFrame(raf); };
  };
  // Arriba a la derecha: cuántas personas juegan en equipos (en la carrera, las que alientan)
  const peopleOf = (st) => (st.phase === 'race' && st.run ? st.run.people : st.phase === 'result' && st.last ? st.last.people : st.inTeams) || 0;
  // La inscripción en el tablero y el GC: el subtítulo, y el reloj mientras está abierta (26 dic)
  const inscOn = (st) => !!(st && st.phase === 'lobby' && st.insc && (st.insc.open || !st.horses.length)); // (también al «Reabrir inscripción»)
  const inscSub = (st) => (!inscOn(st) ? '' : st.insc.open ? `Inscripciones abiertas · ${GP_INSC.pantalla}` : st.insc.n > 5 ? 'Inscripciones cerradas · Sorteamos a los 5 pilotos' : st.insc.n >= 2 ? `Inscripciones cerradas · Corren los ${st.insc.n} anotados` : 'Inscripciones cerradas');
  const inscLeft = (st) => (inscOn(st) && st.insc.open && st.insc.until ? secsLeft(st.insc.until) : null);
  // La tómbola del sorteo de pilotos entre los anotados: la misma capa, los mismos textos y el mismo ritmo que la de El Festival
  // (voteRoll en vote-ui.js, con sus estilos #vroll de styles.css; Cote, 24 nov: «que vaya sacando a los sorteados de a uno, pero rápido»)
  let crRollAt = 0;
  // Mientras gira la tómbola de los pilotos, las tarjetas de los equipos no dicen todavía quién salió (revisión 2, 2 ene: en el GC
  // ya mostraban los nombres antes del sorteo); al terminar, la llave de la escena cambia y las tarjetas se rehacen con los nombres
  const crRolling = (st) => !!(st && st.drawRoll && st.drawRoll.picks && st.drawRoll.picks.length && snow() < st.drawRoll.at + st.drawRoll.ms);
  // Abrir y cerrar las inscripciones de pilotos con sonido, en el tablero y en el GC (revisión 2, 2 ene: quedaban en silencio);
  // con los sonidos de sfx (no los de la carrera: la llegada y el podio no se tocan), nada con ?mudo=1
  let crInscVisto = null;
  const crInsc = (st) => {
    const on = !!(st && st.phase === 'lobby' && st.insc && st.insc.open); const was = crInscVisto; crInscVisto = on;
    if (was === null || on === was || typeof sfx === 'undefined' || /[?&]mudo=1/.test(location.search) || !sfx.aqui(document.body.classList.contains('full'))) return;
    const x = on ? 'abre' : 'cierra'; sfx.played.push(x); sfx.play(x);
  };
  const crRoll = (st) => {
    crInsc(st);
    const r = st && st.drawRoll; if (!r || crRollAt === r.at || !r.picks || !r.picks.length) return;
    const left = r.ms - (st.now - r.at); if (left < 400) return;
    crRollAt = r.at;
    const step = (r.ms - 900) / r.picks.length; const t0 = Date.now() - (r.ms - left);
    const full = document.body.classList.contains('full');
    const el = document.createElement('div'); el.id = 'vroll'; el.className = `th-${st.venue} ${full ? 'vr-full' : 'vr-gc'}`;
    el.innerHTML = `<div class="vr-card"><small>${esc(nm())} · ${esc(r.t || 'Sorteo de pilotos')}</small><b>${window.sinEmoji ? window.sinEmoji('🎲 ¿Quiénes corren?') : '🎲 ¿Quiénes corren?'}</b><ol>${r.picks.map(() => '<li>·</li>').join('')}</ol></div>`;
    document.body.appendChild(el); document.body.classList.add('vroll-on');
    if (!full && window.vrAbajo) window.vrAbajo(el); // en el GC, abajo, nunca sobre las cabezas (revisión de la noche, 2 ene)
    const snd = typeof sfx !== 'undefined' && sfx.aqui(full) && !/[?&]mudo=1/.test(location.search) && sfx.tombola; // el tablero y el GC (Cote, 1 ene)
    if (snd) { sfx.unlock(); sfx.tombola(true); } // sonido de tómbola (Cote, 27 dic: «Taca, taca, taca, taca»; antes el redoble)
    const lis = el.querySelectorAll('li');
    const spin = setInterval(() => {
      const t = Date.now() - t0; const k = Math.min(r.picks.length, Math.floor(t / step));
      // los nombres enteros: en el GC van los 5 en una fila abajo y se achican si no caben (revisión 2, 2 ene: salían cortados)
      lis.forEach((li, i) => { if (i < k) { if (!li.classList.contains('ok')) { li.classList.add('ok'); li.textContent = r.picks[i]; if (!full && window.fitOneLine) window.fitOneLine(li, 10); } } else if (i === k) { li.className = 'spin'; li.textContent = r.pool[Math.floor(Math.random() * r.pool.length)]; if (!full && window.fitOneLine) window.fitOneLine(li, 10); } });
      if (t >= r.ms) { clearInterval(spin); if (snd) { sfx.tombola(false); sfx.play('win'); } el.classList.add('vr-out'); document.body.classList.remove('vroll-on'); setTimeout(() => el.remove(), 450); }
    }, 70);
  };
  const secsLeft = (until) => Math.max(0, Math.ceil((until - snow()) / 1000));
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // El resultado de una carrera: quién queda fuera y los puntos que suma el PÚBLICO de cada piloto (Cote, 13 dic: «el
  // piloto no gana puntos»; el texto antiguo decía «3.º N°2: +100 puntos…» y «Queda fuera: N°2», y se leía como si el
  // piloto sumara y como si fueran dos personas distintas)
  const ptsOf = (st) => { const l = st.last; return !l ? [] : l.order.map((o, i) => ({ o, pos: i + 1 })).filter((x) => x.o.pts > 0); };
  // Las estrellas de la carrera (Cote, 19 dic: «al final… tiene que decir cuántas estrellas mandó cada persona»; «el equipo
  // que mande más estrellas también tiene que ganar 200 puntos. En cada carrera»)
  const starLines = (st) => {
    const S = st.last && st.last.stars; if (!S || !S.total) return [];
    const hn = (h) => (st.last.order.find((o) => o.horse === h) || { hname: '' }).hname;
    const out = [];
    if (S.bono && S.teams.length) out.push(`⭐ Más estrellas: ${typeof window.yJoin === 'function' ? window.yJoin(S.teams.map(hn)) : S.teams.map(hn).join(', ')} (${nf(S.n)}): +${nf(S.bono)} puntos para cada persona ${S.teams.length > 1 ? 'de esos equipos' : 'del equipo'}`);
    if (S.top.length) out.push(`⭐ Estrellas por persona: ${S.top.map((x) => `${String(x.name).trim().split(/\s+/)[0]} ${x.n}`).join(' · ')}`);
    return out;
  };
  const resultLines = (st) => {
    const l = st.last; if (!l) return [];
    const out = l.out != null ? l.order.find((o) => o.horse === l.out) : null;
    const who = (n) => (!n ? 'nadie (no tenía público)' : n === 1 ? 'la persona que lo apoyó' : `cada una de las ${nf(n)} personas que lo apoyaron`);
    const lines = [];
    if (out && !l.final) lines.push(`Queda fuera: ${out.hname} (${out.name})${ptsOf(st).some((x) => x.o === out) ? `: termina ${l.order.indexOf(out) + 1}.º ${delNm()}` : ''}`);
    ptsOf(st).forEach((x) => lines.push(`${x.o === out && !l.final ? 'Su público' : `Público del ${x.o.hname} (${x.pos}.º)`}: +${nf(x.o.pts)} puntos para ${who(x.o.team)}`));
    if (lines.length > (out && !l.final ? 1 : 0)) lines.push('El piloto no suma puntos');
    lines.push(...starLines(st));
    return lines;
  };
  // Para el GC: la línea corta de los puntos del público (o quién queda fuera)
  const resultShort = (st) => {
    const p = ptsOf(st);
    if (p.length) return `Público del ${p.map((x) => `${x.o.hname}: +${nf(x.o.pts)}`).join(' · ')} puntos por persona`;
    return resultLines(st).find((x) => x.startsWith('Queda fuera')) || '';
  };
  // En qué lugar va cada caballo ahora
  // El orden en carrera: los que ya cruzaron la meta, por orden de llegada; los demás, por distancia (consejo, 20 dic)
  const byPos = (a, b) => ((b.fin ? 1 : 0) - (a.fin ? 1 : 0)) || ((a.fin || 0) - (b.fin || 0)) || (b.d - a.d);
  const ranks = (st) => {
    const r = {};
    if (st.phase === 'race' && st.gp && st.gp.tab && st.gp.tab.length) { const f = gpF(st).fase; st.gp.tab.forEach((x) => { if (f === 'clas' ? x.st === 'listo' : f === 'practica' ? x.best > 0 : true) r[x.h] = x.pos; }); return r; } /* en la práctica y la vuelta lanzada, el lugar solo con tiempo hecho (Code 0, 22 dic) */ // Grand Prix sin tap: el lugar de gp.tab (igual que la tele)
    if (st.phase === 'race' && st.horses.some((h) => h.pos)) st.horses.filter((h) => !h.out).slice().sort((a, b) => (a.pos || 99) - (b.pos || 99)).forEach((h, i) => { r[h.horse] = i + 1; }); // Grand Prix: el orden del servidor
    else if (st.phase === 'race') st.horses.filter((h) => !h.out).slice().sort(byPos).forEach((h, i) => { r[h.horse] = i + 1; });
    else if ((st.phase === 'result' || st.phase === 'done') && st.last) st.last.order.forEach((o, i) => { r[o.horse] = i + 1; });
    return r;
  };

  // ---------- La tarjeta de cada jinete (al centro; en el GC, bajo cada persona) ----------
  // Con la carrera: toques por segundo en vivo y la barra; eligiendo equipo: cuántos lo eligieron
  const TPS_MAX = 10; // la barrita de los toques por segundo se llena con 10
  // Grand Prix (Cote, 20 dic: «cuando le llega una batería, anda más rápido»): en la tarjeta, la batería del público que se
  // va cargando y, llena, «⚡ 100 %»; en El Gran Premio, la potencia del público (+X %)
  const potTxt = (h) => (lastModo === 'gp' ? (h.batOn ? '⚡ 100 %' : `${h.bat || 0} %`) : `+${h.barra} %`);
  const potPct = (h) => (lastModo === 'gp' ? (h.batOn ? 100 : h.bat || 0) : (h.barra / 25) * 100);
  const gpsParrGap = (st, h) => { const c = st.gp && st.gp.clas; const o = c && c.order; if (!o || !o.length) return ''; if (o[0] === h.horse) return 'Pole'; const t0 = c.t && c.t[o[0]]; const t1 = c.t && c.t[h.horse]; return t0 && t1 ? `+${((t1 - t0) / 1000).toFixed(3)}` : '—'; };
  const cardHTML = (st, h, rk, small, gc5) => { // gc5: el GC de Las 500 Millas (cada equipo en su lugar fijo, también en el resultado)
    const run = st.phase === 'race';
    const won = (st.phase === 'result' || st.phase === 'done') && st.last && st.last.winner === h.horse;
    const last = run && st.run && st.run.last === h.horse;
    const pre = st.phase === 'bets' && st.last && st.last.winner === h.horse && !h.out && st.cfg && st.cfg.ventajaSeg > 0; // ganó la anterior: parte antes
    const lar = st.phase === 'bets' && !h.out && h.lar && !(st.clas && !st.clas.done) && gridYa(st); // en la clasificación, todavía no se sabe // Cote, 13 dic: desde la 2.ª carrera largan en el orden en que llegaron
    const tag = h.out ? '<i class="cr-tag out">Fuera</i>' : pre ? `<i class="cr-tag adv">Parte ${String(st.cfg.ventajaSeg).replace('.', ',')} s antes</i>` : lar ? `<i class="cr-tag ${h.lar === 1 ? 'adv' : 'lar'}">Larga ${h.lar}.º${h.grid && !gpV() /* /gps: «Larga N.º» entero en la tarjeta */ ? ` · por ${h.grid.fila === 'afuera' ? 'fuera' : 'dentro'}` : ''}</i>` : '';
    const cq = st.phase === 'bets' && !h.out && st.clas ? st.clas : null; // Grand Prix: la clasificación, la batería de cada equipo llenándose (Code 0, 20 dic)
    // /gps ronda 5 (diseñador 10): en la parrilla, la tarjeta del GC con el mismo diseño y alto que en la carrera (lugar de
    // largada arriba a la derecha y la diferencia de la clasificación donde va la de la carrera)
    const pp = !!(gpV() && lastModo === 'gp' && lar); const runL = run || pp;
    let body = '';
    if (runL && !h.out) {
      body = `<div class="cr-tps"><b data-tps="${h.horse}">${spdOf(h)}</b><small>${lastModo === 'gp' ? 'km/h' : 'toques<br>por seg.'}</small></div>
        <span class="cr-meter"><i data-tpsbar="${h.horse}" style="width:${Math.min(100, spdPct(h))}%"></i></span>
        <p class="cr-apoyo" data-sup="${h.horse}">${apoyaHTML(h.sup)}</p><div class="cr-barra"><small>${lastModo === 'gp' ? 'Batería del público' : 'Potencia del público'}</small><b data-barra="${h.horse}">${potTxt(h)}</b></div>
        <span class="cr-meter gold"><i data-barrabar="${h.horse}" style="width:${Math.min(100, potPct(h))}%"></i></span>`;
    } else if (cq) { const cp = cq.done ? cq.order.indexOf(h.horse) + 1 : 0; body = `<div class="cr-barra"><small>${cp ? `Clasificación · larga ${cp}.º` : 'Clasificación · toques'}</small><b data-cqb="${h.horse}">${nf(cqN(cq, h.horse))}</b></div><span class="cr-meter gold"><i data-cqbar="${h.horse}" style="width:${cqPct(cq, h.horse)}%"></i></span>`; }
    else if ((st.phase === 'bets' || st.phase === 'lobby') && !h.out) body = `<p class="cr-pool"><span>lo apoyan</span><b>${nf(h.nb)}</b></p>`; // Cote: «Piloto N°1 · lo apoyan 35» (desde el 13 dic, los equipos los reparte la Sala apenas hay pilotos)
    else if (rk && !h.out && (st.phase === 'result' || st.phase === 'done')) { const o = st.last && st.last.order[rk - 1]; body = `<p class="cr-pool"><b>${won ? '¡Ganó!' : `${rk}.º lugar`}</b>${o && o.pts ? `<span>+${nf(o.pts)} puntos</span>` : ''}</p>`; }
    return `<div class="cr-rc${lastModo === 'gp' ? ' gp' : ''}${runL && !h.out ? ' stv' : ''} ${h.out ? 'out' : ''} ${last ? 'last' : ''} ${won ? 'won' : ''} ${h.turbo ? 'turbo' : ''}" style="--c:${h.color}" data-card="${h.horse}">
      <div class="cr-rc-top"><b>${esc(h.hname)}</b>${pp ? `<i class="cr-lapc">${gpsParrGap(st, h)}</i><i class="cr-pos">${h.lar}.º</i>` : ''}${!h.out && run ? `<i class="cr-lapc" data-lapc="${h.horse}">${carLap(st, h)}</i>` : ''}${!h.out && run && (rk || gpPrev(st)) ? `<i class="cr-pos" data-pos="${h.horse}">${rk ? `${rk}.º` : ''}</i>` : ''}${pp ? '' : tag}</div>
      <p class="cr-rc-name">${crRolling(st) ? '<span class="cr-sortea">Sorteando…</span>' : `${esc(h.name)}${small ? '' : window.placeTag(h.place, 'cr-place')}`}</p>${body}${gc5 && won ? gpAutoImg(h, 'cr-wcar', 'frente') : ''}${run && !h.out ? `<em class="cr-star ${h.starBy ? 'on' : ''}" data-star="${h.horse}">${h.starBy ? `<small>⭐ Estrella por</small><b>${esc(h.starBy)}</b>` : ''}</em>` : ''}</div>`;
  };
  // Durante la carrera, solo se cambian los números y las barritas (sin rearmar las tarjetas)
  // El nombre del caballo va entero en una línea: si no cabe, se achica la letra (nunca se corta)
  const fitNames = (box) => {
    const gp = lastModo === 'gp'; if (gp && box.closest) { const rs = box.closest('.cr-riders'); if (rs) box = rs; } /* Grand Prix: las 5 tarjetas juntas */
    /* Grand Prix (Code 0, 22 dic): también el nombre del piloto, en 1 línea y los 5 del mismo tamaño */
    for (const sel of gp ? ['.cr-rc-top b', '.cr-rc.gp .cr-rc-name'] : ['.cr-rc-top b']) {
    const bs = box.querySelectorAll(sel);
    /* el nombre del piloto no baja de 14 px (diseñador, 26 dic: con 5 equipos quedaba en 9 px); si así no cabe, va en 2 líneas */
    const piso = gp && /cr-rc-name/.test(sel) ? 14 : 8;
    bs.forEach((b) => {
      b.style.fontSize = ''; b.classList.remove('cr-2l', 'cr-2h');
      if (b.clientWidth < 10) return;
      if (b.scrollWidth <= b.clientWidth + 1) return;
      for (let k = 0; k < 4 && b.scrollWidth > b.clientWidth + 1; k++) { /* hasta 4 pasadas: el ancho de la letra no baja parejo (Code 0, 22 dic: «EQUIPO CELESTE0:14,100») */
        const fs = parseFloat(getComputedStyle(b).fontSize);
        b.style.fontSize = `${Math.max(piso, Math.floor(fs * (b.clientWidth / b.scrollWidth)) - (k ? 1 : 0))}px`;
      }
      if (piso > 8 && b.scrollWidth > b.clientWidth + 1) b.classList.add('cr-2l');
    });
    // Grand Prix (Code 0, 22 dic): los 5 nombres de equipo siempre del mismo tamaño (el del que menos cabe)
    if (gp && piso > 8 && box.querySelector('.cr-rc-name.cr-2l')) bs.forEach((b) => b.classList.add('cr-2h')); // si uno va en 2 líneas, las 5 tarjetas quedan parejas
    if (gp) { let m = Infinity; bs.forEach((b) => { if (b.clientWidth >= 10) m = Math.min(m, parseFloat(getComputedStyle(b).fontSize)); }); if (m < Infinity) bs.forEach((b) => { if (b.clientWidth >= 10) b.style.fontSize = `${m}px`; }); }
    }
  };
  // El relato en la pantalla de pie va en una línea: si no cabe, se achica la letra (no se monta sobre las tarjetas)
  const fitSay = (el) => {
    if (!el) return;
    el.style.fontSize = '';
    if (getComputedStyle(el).whiteSpace !== 'nowrap' || el.clientWidth < 10) return;
    if (el.scrollWidth <= el.clientWidth + 1) return;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    el.style.fontSize = `${Math.max(8, Math.floor(fs * (el.clientWidth / el.scrollWidth)))}px`;
  };
  const patchCards = (box, st) => {
    const rk = ranks(st);
    for (const h of st.horses) {
      let refit = false;
      const set = (sel, v) => { const el = box.querySelector(sel); if (el && el.textContent !== v) el.textContent = v; };
      const w = (sel, v) => { const el = box.querySelector(sel); const s = `${Math.min(100, v).toFixed(1)}%`; if (el && el.style.width !== s) el.style.width = s; };
      if (st.clas) { set(`[data-cqb="${h.horse}"]`, nf(cqN(st.clas, h.horse))); w(`[data-cqbar="${h.horse}"]`, cqPct(st.clas, h.horse)); }
      set(`[data-tps="${h.horse}"]`, spdOf(h)); w(`[data-tpsbar="${h.horse}"]`, spdPct(h));
      set(`[data-barra="${h.horse}"]`, potTxt(h)); w(`[data-barrabar="${h.horse}"]`, potPct(h)); { const cd = box.querySelector(`[data-card="${h.horse}"]`); if (cd) cd.classList.toggle('bat-on', lastModo === 'gp' && !!h.batOn); }
      { const e = box.querySelector(`[data-sup="${h.horse}"]`); const t = apoyaHTML(h.sup); if (e && e.innerHTML !== t) e.innerHTML = t; } /* «Lo apoya 1», «Lo apoyan 5», «Nadie lo apoya aún» */ if (st.phase === 'race' && !h.out) { const lc = box.querySelector(`[data-lapc="${h.horse}"]`); const v = carLap(st, h); if (lc && lc.textContent !== v) { const n0 = lc.textContent.length; lc.textContent = v; if (v.length !== n0) refit = true; } } /* si el tiempo de la tarjeta cambia de largo («0:13,2» → «0:14,016»), el nombre del equipo se vuelve a achicar para no montarse (Code 0, 22 dic) */
      if (rk[h.horse] || gpPrev(st)) { const pe = box.querySelector(`[data-pos="${h.horse}"]`); const pv = rk[h.horse] ? `${rk[h.horse]}.º` : ''; if (pe && pe.textContent !== pv) { pe.textContent = pv; refit = true; } }
      if (refit) { const lc = box.querySelector(`[data-lapc="${h.horse}"]`); if (lc && lc.parentNode) fitNames(lc.parentNode); } /* el nombre se vuelve a achicar cuando cambia el largo del tiempo o del lugar: al menos 8 px entre el nombre y el tiempo */
      // «Estrella por <nombre>» sobre la tarjeta del piloto (Cote, 19 dic); el nombre entero, si no cabe se achica la letra
      const se = box.querySelector(`[data-star="${h.horse}"]`);
      if (se) {
        const t = h.starBy || ''; if (se.dataset.t !== t) { se.dataset.t = t; se.dataset.fit = ''; se.innerHTML = t ? `<small>⭐ Estrella por</small><b>${esc(t)}</b>` : ''; }
        const nb = se.querySelector('b'); if (nb && se.dataset.fit !== t && nb.clientWidth > 10) { nb.style.fontSize = ''; if (nb.scrollWidth > nb.clientWidth + 1) nb.style.fontSize = `${Math.max(7, Math.floor(parseFloat(getComputedStyle(nb).fontSize) * ((nb.clientWidth - 2) / nb.scrollWidth)))}px`; se.dataset.fit = t; }
        se.classList.toggle('on', !!h.starBy);
      }
    }
    // el más rápido del momento (mejor promedio de los últimos 5 s): toda su tarjeta con el borde amarillo
    const top = st.horses.filter((h) => !h.out && h.tps > 0).sort((a, b) => b.tps - a.tps)[0];
    for (const el of box.querySelectorAll('[data-card]')) el.classList.toggle('fast', !!top && Number(el.dataset.card) === top.horse);
  };

  // La cuenta regresiva 3, 2, 1, ¡YA! (con su sonido) y las patas que galopan
  // La largada con preferencia (Cote, 12 dic: «la largada tiene que contar claramente… quién tiene la preferencia por haber
  // ganado la carrera anterior»): mientras corre la cuenta, arriba un cartel con el auto que parte antes y, cuando sale, «¡Salió!»
  const countdown = (getSt, el, sound0) => {
    const snd0 = () => (typeof sound0 === 'function' ? sound0() : sound0); // (puede ser una función: el Grand Prix no suena en el tablero)
    let last = null; let started = 0; let shown = '';
    const t = setInterval(() => {
      const st = getSt(); if (!st || !el.isConnected) return;
      let txt = ''; let pref = '';
      const start = st.phase === 'race' && st.run ? st.run.start : st.phase === 'done' && st.reveal === 'tb' && st.tb ? st.tb.start : st.phase === 'bets' && st.clas && !st.clas.done ? st.clas.start : 0; // también la carrera de desempate y la clasificación del Grand Prix (Cote, 20 dic: «Tiene que haber un 3, 2, 1… igual que en la carrera»)
      const e = st.phase === 'race' && st.run && st.run.early; const h = e && st.horses.find((x) => x.horse === e.horse);
      // Con preferencia, dos cuentas (Cote, 12 dic: «tiene que haber una cuenta regresiva y luego una cuenta regresiva
      // también para las otras personas»): primero 3-2-1 hasta que sale el que ganó la anterior y después la de los demás
      const first = !!(h && snow() < e.at); const target = first ? e.at : start;
      if (start) {
        const ms = target - snow();
        if (ms > 0) txt = String(Math.min(3, Math.ceil(ms / 1000))); else if (ms > -900) txt = '¡YA!';
        if (lastModo === 'gp' && st.phase === 'race' && ms > 0) txt = `L${gpLucesN(ms)}`; // Grand Prix: las 5 luces rojas, las mismas del pórtico de la cabina (consejo, 21 dic)
        const n = txt === '¡YA!' ? 0 : txt.charAt(0) === 'L' ? Number(txt.slice(1)) : Number(txt);
        if (started !== target) { const salio = started && h && target === start; started = target; last = null; if (snd0() && salio) { sfx.play('largada'); last = n; } } // salió el de la preferencia
        if (snd0() && txt && n !== last) { last = n; sfx.play(n ? 'tick' : 'largada'); }
        if (h && snow() < start) {
          const seg = String(e.seg).replace('.', ',');
          pref = first ? `<div class="cr-pref" style="--c:${h.color}"><small>Preferencia de largada · ganó la carrera anterior</small><b>Parte ${esc(h.hname)} · ${esc(h.name)}</b><span>Sale primero, ${seg} ${e.seg === 1 ? 'segundo' : 'segundos'} antes que los demás</span></div>`
            : `<div class="cr-pref gone" style="--c:${h.color}"><small>¡Salió ${esc(h.hname)}!</small><b>Ahora, los demás</b><span>Cuenta regresiva para los otros pilotos</span></div>`;
        }
      }
      const luz = txt.charAt(0) === 'L';
      const html = luz ? `<div class="gp-luces" aria-label="Largada">${[0, 1, 2, 3, 4].map((i) => `<i${i < Number(txt.slice(1)) ? ' class="on"' : ''}></i>`).join('')}</div>` : txt ? `<em>${esc(txt)}</em>${pref}` : '';
      if (html !== shown) { shown = html; el.innerHTML = html; const c = `cr-count ${txt ? 'on' : ''}${luz ? ' luces' : ''}${txt && lastModo === 'gp' && st.phase === 'race' ? ' gp-cd' : ''}`; if (el.className !== c) el.className = c; }
    }, 50); // cada 50 ms: el número cambia a tiempo (Cote por Duet, 20 dic: «cuando cuenta 3, 2, 1… no es fluido»)
    return () => clearInterval(t);
  };
  // Los puntos del público: los primeros de la noche (con su lugar)
  const topHTML = (st, n, title) => (st.top.length ? `<div class="cr-top"><small>${esc(title)}</small><ol>${st.top.slice(0, n).map((p) => `<li><b>${esc(p.name)}</b>${p.place ? `<em>${esc(p.place)}</em>` : ''}<span>${nf(p.pts)}</span></li>`).join('')}</ol></div>` : '');
  // El cierre de la noche en la pantalla: el ganador del público (y por qué, si hubo empate; sin él, el piloto campeón),
  // los puntos de los pilotos y los 10 primeros del público
  // los resultados (cartel + tabla) caben siempre: si son más altos que el centro, se achican enteros
  const fitBox = (inf) => {
    const m = inf.querySelector('.cr-mid'); const f = m && m.querySelector('.cr-res, .cr-final, .cr-podio, .cr-tb'); if (!f) return;
    f.style.transform = '';
    const cs = getComputedStyle(m); const h = m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const k = h > 0 ? Math.min(1, h / f.offsetHeight) : 1;
    if (k < 0.995) f.style.transform = `scale(${k.toFixed(3)})`;
  };
  // «Así se juega» (antes de la primera carrera): si no cabe sobre el QR y el relato, se achica la letra (Cote, 13 dic:
  // «escanea el código QR con tu celular aparece sobre las instrucciones»)
  const fitHow = (inf) => {
    const m = inf.querySelector('.cr-mid'); const w = m && m.querySelector('.cr-how'); if (!w) return;
    const lis = w.querySelectorAll('li, small, .cr-premio'); lis.forEach((li) => { li.style.fontSize = ''; });
    // primero se agranda (consejo, 20 dic: sola en la presentación sobraba un tercio del recuadro) y después se achica hasta caber
    if (lis.length && !m.querySelector('.cr-riders') && m.scrollHeight <= m.clientHeight + 1) { const f0 = [...lis].map((li) => parseFloat(getComputedStyle(li).fontSize)); const set = (k) => lis.forEach((li, j) => { li.style.fontSize = `${f0[j] * k}px`; }); let k = 1; for (const t of [1.5, 1.4, 1.3, 1.2, 1.1]) { set(t); if (m.scrollHeight <= m.clientHeight + 1) { k = t; break; } } set(k); }
    for (let i = 0; i < 12 && m.scrollHeight > m.clientHeight + 1; i += 1) {
      const k = Math.max(0.8, m.clientHeight / m.scrollHeight);
      lis.forEach((li) => { li.style.fontSize = `${Math.max(Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.012), parseFloat(getComputedStyle(li).fontSize) * k * 0.98)}px`; });
    }
  };
  // Las tarjetas de los equipos no se meten debajo de los logos ni del QR de abajo (revisión del 19 dic: en la presentación,
  // con «Así se juega», los logos tapaban «lo apoyan» de los primeros equipos, y en la carrera el QR tapaba la tarjeta del
  // último): si no caben, se achican parejas (zoom) hasta caber en su espacio
  const fitRiders = (inf) => {
    const m = inf.querySelector('.cr-mid'); const r = m && m.querySelector('.cr-riders'); if (!r) return;
    const w = m.querySelector('.cr-how');
    r.style.zoom = ''; if (w) w.style.zoom = '';
    // primero «Así se juega» (hasta 0,75) y después las tarjetas (hasta 0,6), para que los nombres se sigan leyendo
    const shrink = (el, min) => {
      for (let i = 0; i < 6 && m.scrollHeight > m.clientHeight + 1; i += 1) {
        const z = parseFloat(el.style.zoom || '1'); const h = el.offsetHeight * z; if (h <= 0) return;
        const k = (h - (m.scrollHeight - m.clientHeight) - 2) / h;
        const nz = Math.max(min, z * k); if (nz >= z - 0.001) return;
        el.style.zoom = nz.toFixed(3);
      }
    };
    if (w) shrink(w, 0.75);
    shrink(r, 0.6);
  };
  const finalHTML = (st) => {
    const c = st.champion; const b = st.best;
    // con el ganador del público, el piloto campeón ya no sale (Cote, 14 dic: «ya le entregamos el premio y esa persona ya se
    // fue a su casa»): como en el GC, solo el ganador del público
    return `<div class="cr-final">${b || !c ? '' : `<div class="cr-card champ" style="--c:${c.color}"><small>Piloto campeón · ${esc(c.hname)}</small><b>${esc(c.name)}</b>${window.placeTag(c.place, 'cr-place')}</div>`}
      ${b ? `<div class="cr-card best"><small>Ganador del público</small><b>${esc(b.name)}</b>${window.placeTag(b.place, 'cr-place')}<span>${nf(b.pts)} puntos</span>${b.why ? `<p class="cr-why">${esc(b.why)}</p>` : ''}</div>` : ''}
      ${topHTML(st, 10, 'Puntos del público')}</div>`;
  };
  // El QR para entrar a la sala, dentro de la pista
  const qrBox = () => (window.__gps ? `<div class="cr-qr gps-qrt">${qr(joinUrl())}<p>Escanea el código QR <br>con tu celular</p></div>` : `<div class="cr-qr">${qr(joinUrl())}</div>`); // /gps (consejo, 22 dic): el QR siempre con su texto // sin «Escanea el código QR» (Cote, 13 dic: «ya jugó un bingo, ya jugó rosco… No es necesario decirle que escanee»)
  // ---------- Al terminar cada carrera: el eliminado a pantalla completa (Cote, 12 dic: «al terminar cada carrera tiene
  // que mostrar cuál es el piloto en pantalla completa que va a ser eliminado»); después desaparece de la pista y las tarjetas ----------
  // Antes del eliminado, el podio de la carrera (Cote por Duet, 13 dic: «Al momento de terminar la carrera, tenemos que
  // mostrar el podio en primer, segundo, tercer… y abajo el cuarto. Y luego de eso mostrar quién quedó eliminado»)
  const RPOD_MS = 9000; const ELIM_MS = 7000; // el podio de cada carrera, 9 s (Cote, 14 dic: «no alcanzamos a leer el primero, segundo y tercero… unos dos segundos más»; antes 7)
  const ageOf = (st) => { const l = st.last; if (st.phase !== 'result' || !l || l.final || !l.at) return null; return snow() - l.at; };
  const rpodOf = (st) => { const a = ageOf(st); return a != null && a >= 0 && a < RPOD_MS ? st.last : null; };
  const elimOf = (st) => {
    const l = st.last; const a = ageOf(st); if (a == null || l.out == null || a < RPOD_MS || a > RPOD_MS + ELIM_MS) return null;
    return l.order.find((o) => o.horse === l.out) || null;
  };
  // Lo que gana cada equipo en la carrera: «+400 puntos · ⭐ 2» y, al de más estrellas, su bono aparte (consejo, 20 dic)
  const ganaHTML = (st, l, x, i) => {
    const gp = !!(st.cfg && st.cfg.modo === 'gp'); const sb = l.stars || {}; const b = (sb.teams || []).indexOf(x.horse) >= 0 ? sb.bono || 0 : 0;
    return `<b>+${(l.row || [])[i] || 0} puntos</b>${gp ? '' : ` · ⭐ ${x.stars || 0}${b ? ` · <b>+${b}</b> al equipo por más estrellas` : ''}`}`;
  };
  const rpodHTML = (st, l) => {
    const o = l.order; const w = o[0] || {};
    // Los puntos que gana cada equipo en esta carrera y sus estrellas, en la tele (Cote por Duet, 20 dic: «lo que tampoco veo
    // son los puntos que gana cada equipo con cada carrera… ¿Dónde está?» y «no sale la cantidad de estrellas»)
    const ptsOf = (x, i) => `<i class="cr-gana">${ganaHTML(st, l, x, i)}</i>`;
    const step = (x, n) => (x ? `<div class="cr-step p${n}" style="--c:${x.color}"><div class="cr-who"><b>${esc(x.hname)}</b><span>${esc(x.name)}</span>${window.placeTag(x.place, 'cr-place')}${ptsOf(x, n - 1)}</div><div class="cr-blk"><b>${n}</b></div></div>` : '<div class="cr-step empty"></div>');
    const f = o[3]; const fourth = f ? `<div class="cr-4th" style="--c:${f.color}"><em>4.º</em><b>${esc(f.hname)}</b><span>${esc(f.name)}</span>${ptsOf(f, 3)}</div>` : '';
    return `<div class="cr-elim cr-rpod" style="--c:${w.color || '#f4bf5a'}"><small>${esc(raceName(st, l.race))} · Podio</small><div class="cr-podio"><div class="cr-steps">${step(o[1], 2)}${step(o[0], 1)}${step(o[2], 3)}</div></div>${fourth}</div>`;
  };
  const elimHTML = (st, o) => `<div class="cr-elim" style="--c:${o.color}"><small>${esc(raceName(st, st.last.race))} · llegó último</small><p>Queda eliminado</p><b>${esc(o.hname)}</b><span>${esc(o.name)}</span>${window.placeTag(o.place, 'cr-place')}<i class="cr-gana">${ganaHTML(st, st.last, o, st.last.order.indexOf(o))}</i></div>`; // también sus puntos y estrellas (dique 2, 20 dic)
  // ---------- El podio con la copa (Cote, 12 dic: «una escalerita con el primer lugar al medio, segundo lugar y tercer lugar») ----------
  const CUP = '<svg class="cr-cup" viewBox="0 0 120 140" aria-hidden="true"><defs><linearGradient id="crcupg" x1="0" x2="1"><stop offset="0" stop-color="#b8860b"/><stop offset=".45" stop-color="#ffe08a"/><stop offset=".55" stop-color="#f4bf5a"/><stop offset="1" stop-color="#9a6a08"/></linearGradient></defs>'
    + '<path d="M30 14h60v26c0 24-13 42-30 46-17-4-30-22-30-46z" fill="url(#crcupg)"/><path d="M30 22H12c0 22 10 34 24 36M90 22h18c0 22-10 34-24 36" fill="none" stroke="url(#crcupg)" stroke-width="7" stroke-linecap="round"/>'
    + '<path d="M54 86h12v18H54z" fill="url(#crcupg)"/><path d="M38 104h44l6 14H32z" fill="url(#crcupg)"/><rect x="26" y="118" width="68" height="12" fill="#7a5410"/><path d="M48 30l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff6d8" opacity=".85"/></svg>';
  const podioHTML = (st, sm) => {
    const p = st.podium || []; const by = (n) => p.find((x) => x.pos === n);
    const L0 = st.last && st.last.final ? st.last : null; // la final: los puntos y estrellas de cada equipo, como en cada carrera (dique 2, 20 dic)
    const gf = (x) => { const i = L0 ? L0.order.findIndex((o) => o.horse === x.horse) : -1; return i >= 0 && !sm ? `<i class="cr-gana">${ganaHTML(st, L0, L0.order[i], i)}</i>` : ''; };
    const step = (x) => (x ? `<div class="cr-step p${x.pos}" style="--c:${x.color}"><div class="cr-who"><b>${esc(x.hname)}</b><span>${esc(x.name)}</span>${sm ? '' : window.placeTag(x.place, 'cr-place')}${gf(x)}</div><div class="cr-blk"><b>${x.pos}</b></div></div>` : '<div class="cr-step empty"></div>');
    // si la final se ganó por muy poco, se dice (Cote, 13 dic: «que el final sea emocionante»)
    const L = st.last; const nose = L && L.final && (L.nose != null ? L.nose : L.order && L.order[1] && L.order[0].d - L.order[1].d < (st.meta || 400) * 0.02); // desde el 19 dic lo dice el servidor (la hora en que cruzó cada uno)
    return `<div class="cr-podio ${sm ? 'sm' : ''}">${CUP}<small>${nose ? '¡Por una nariz! · ' : ''}Campeón de ${nm()}</small><div class="cr-steps">${step(by(2))}${step(by(1))}${step(by(3))}</div></div>`;
  };
  // ---------- La carrera de desempate del público (Cote, 12 dic: «si hay un empate entre varios, se tiene que correr una
  // carrera entre las personas que quedaron finalistas»): las barras de los 10 que van adelante ----------
  // La pista del desempate en el celular, de pie y alrededor del botón (Cote, 19 dic: «A la persona le puede aparecer la pista.
  // Alrededor de su botón… en vertical… no que se vean autos, sino como puntos de colores… y marcado más fuerte dónde está él.
  // Para que sea fácil de saber en qué lugar va»): un punto por persona; el suyo, grande y con borde blanco; abajo, su lugar
  const tbSeen = { at: 0, all: [] };
  let lockMiss = 0; // la pantalla fija se suelta solo si el botón falta dos revisiones seguidas (no por un redibujo: carrera 2 de Cote, 20 dic)
  setInterval(() => { const h = document.documentElement; lockMiss = h.classList.contains('pcr-lock') && !document.querySelector('[data-tbtap],[data-cheer],[data-tap],[data-gp]') ? lockMiss + 1 : 0; if (lockMiss >= 2) { lockMiss = 0; h.classList.remove('pcr-lock'); h.classList.remove('pcr-team'); h.classList.remove('gp-on'); } if (h.classList.contains('pcr-busy')) { const pc = document.getElementById('pcarrera'); if (!pc || pc.hidden) h.classList.remove('pcr-busy'); } if (h.classList.contains('pcr-bat') && !document.querySelector('[data-cheer]')) h.classList.remove('pcr-bat'); }, 1000);
  // Toda la pantalla es el botón (Cote, 19 dic: «que toda la pantalla sea el botón de tap»): un toque fuera del botón, en
  // cualquier parte de la pantalla fija, cuenta igual que en el botón
  let crDown = null;
  document.addEventListener('pointerdown', (e) => {
    if (!crDown || !(document.documentElement.classList.contains('pcr-lock') || document.querySelector('#pcarrera [data-tap]'))) return; // el piloto: cuenta en toda la pantalla aunque se haya soltado la pantalla fija
    const box = document.getElementById('pcarrera'); if (!box || box.contains(e.target)) return; // dentro del juego ya lo toma su propio manejo
    if (e.target.closest && e.target.closest('a,input,select,textarea,iframe,video')) return;
    crDown(e);
  }, { passive: false });
  // Con la pantalla fija, ningún arrastre la mueve (Cote, 19 dic, de piloto: «Se sigue moviendo la pantalla»): en algunos
  // celulares el bloqueo con CSS no basta y el navegador igual desplaza o rebota la página
  document.addEventListener('touchmove', (e) => { if (document.documentElement.classList.contains('pcr-lock')) e.preventDefault(); }, { passive: false }); // al salir del desempate, la pantalla vuelve a moverse
  // Que el celular no se salga a mitad de carrera (Cote, 19 dic: «Se me salió la pantalla» / «le pasó a una niña hoy día, se le
  // cerró la pestaña»): con la pantalla fija, los enlaces y la transmisión no se abren con un toque, el botón «atrás» no saca
  // de la página y, si igual se intenta cerrar o recargar, el navegador pregunta antes
  const crLocked = () => document.documentElement.classList.contains('pcr-lock');
  // la pantalla quieta mientras se toca (Cote, 19 dic: «se sigue moviendo un poco la pantalla»): ni el arrastre ni el doble toque la mueven
  document.addEventListener('touchmove', (e) => { if (crLocked()) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => { if (crLocked()) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => { if (crLocked()) e.preventDefault(); }, { passive: false });
  window.addEventListener('scroll', () => { if (crLocked() && (window.scrollY || window.scrollX)) window.scrollTo(0, 0); });
  document.addEventListener('click', (e) => {
    if (!crLocked()) return; const a = e.target.closest && e.target.closest('a'); if (!a) return;
    const box = document.getElementById('pcarrera'); if (box && box.contains(a)) return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  window.addEventListener('beforeunload', (e) => { if (!crLocked()) return; e.preventDefault(); e.returnValue = ''; return ''; });
  let crHist = false;
  setInterval(() => { if (crLocked() && !crHist && window.history && history.pushState) { crHist = true; try { history.pushState({ crLock: 1 }, '', location.href); } catch (er) { crHist = false; } } }, 500);
  window.addEventListener('popstate', () => { if (!crHist) return; if (crLocked()) { try { history.pushState({ crLock: 1 }, '', location.href); } catch (er) { /* sin historial */ } } else crHist = false; });
  const paintTbTrack = (box, st, me, myTaps) => {
    const svg = box.querySelector('[data-tbtrack]'); if (!svg || !st || !st.tb) return;
    const W = svg.clientWidth; const H = svg.clientHeight; if (!W || !H) return;
    const laps = tbLaps(st); const meta = st.tb.meta || 1; const m = 10; const r = (W - 2 * m) / 2;
    if (svg.dataset.w !== `${W}x${H}`) {
      svg.dataset.w = `${W}x${H}`; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const d = `M ${W / 2} ${H - m} L ${m + r} ${H - m} A ${r} ${r} 0 0 1 ${m} ${H - m - r} L ${m} ${m + r} A ${r} ${r} 0 0 1 ${W - m} ${m + r} L ${W - m} ${H - m - r} A ${r} ${r} 0 0 1 ${m + r} ${H - m} Z`;
      svg.innerHTML = `<path class="pcr-tbroad" d="${d}"/><path class="pcr-tbline" d="${d}"/><g data-dots></g>`;
    }
    const path = svg.querySelector('.pcr-tbline'); const g = svg.querySelector('[data-dots]'); const len = path.getTotalLength();
    if (st.tb.all !== tbSeen.all) { tbSeen.all = st.tb.all; tbSeen.at = Date.now(); }
    const dt = Math.max(0, Math.min(3, (Date.now() - tbSeen.at) / 1000));
    const cars = (st.tb.all || []).map((x) => ({ n: x.n, t: x.n === me.n ? myTaps : st.tb.winner ? x.taps : Math.min(meta, x.taps + (x.v || 0) * dt) }));
    const pos = cars.filter((x) => x.t > myTaps).length + 1;
    const dot = (x, mine) => { const f = ((x.t / meta) * laps) % 1; const p = path.getPointAtLength(((1 - f) % 1) * len); return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${mine ? 9 : 4.5}" fill="${tbColor(x.n)}"${mine ? ' stroke="#fff" stroke-width="3"' : ''}/>`; };
    g.innerHTML = cars.filter((x) => x.n !== me.n).map((x) => dot(x, false)).join('') + cars.filter((x) => x.n === me.n).map((x) => dot(x, true)).join('');
    const pe = box.querySelector('[data-tbpos]'); const lap = Math.min(laps, Math.floor((myTaps / meta) * laps) + 1);
    const txt = `Vas ${pos}.º de ${cars.length} · vuelta ${lap} de ${laps}`; if (pe && pe.textContent !== txt) pe.textContent = txt;
  };
  // La pista del público durante la carrera (Cote, 19 dic): la misma pista vertical alrededor del botón, un punto de color por
  // auto y el de su equipo más grande, con borde blanco; abajo, en qué lugar va su equipo
  const crSeen = { at: 0, h: null };
  const paintCrTrack = (box, st, mine) => {
    const svg = box.querySelector('[data-crtrack]'); if (!svg || !st || !st.horses) return;
    const W = svg.clientWidth; const H = svg.clientHeight; if (!W || !H) return;
    const m = 10; const r = (W - 2 * m) / 2;
    if (svg.dataset.w !== `${W}x${H}`) {
      svg.dataset.w = `${W}x${H}`; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const d = `M ${W / 2} ${H - m} L ${m + r} ${H - m} A ${r} ${r} 0 0 1 ${m} ${H - m - r} L ${m} ${m + r} A ${r} ${r} 0 0 1 ${W - m} ${m + r} L ${W - m} ${H - m - r} A ${r} ${r} 0 0 1 ${m + r} ${H - m} Z`;
      svg.innerHTML = `<path class="pcr-tbroad" d="${d}"/><path class="pcr-tbline" d="${d}"/><g data-dots></g>`;
    }
    const path = svg.querySelector('.pcr-tbline'); const g = svg.querySelector('[data-dots]'); const len = path.getTotalLength();
    if (st.horses !== crSeen.h) { crSeen.h = st.horses; crSeen.at = Date.now(); }
    const M = st.meta || 400; const nv = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 1));
    const going = st.run && !st.run.fin && snow() >= st.run.start;
    const dt = going ? Math.max(0, Math.min(1, (Date.now() - crSeen.at) / 1000)) : 0; // los puntos siguen a lo más 1 s (antes 3 s: adelantaban al servidor; consejo, 21 dic)
    const cars = st.horses.filter((h) => !h.out).map((h) => ({ horse: h.horse, color: h.color, fin: h.fin || 0, d: Math.min(M, (h.d || 0) + Math.max(0, h.v || 0) * dt) }));
    const dot = (x, me) => { const f = ((x.d / M) * nv) % 1; const p = path.getPointAtLength(((1 - f) % 1) * len); return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${me ? 10 : 6}" fill="${x.color}"${me ? ' stroke="#fff" stroke-width="3.5"' : ''}/>`; };
    g.innerHTML = cars.filter((x) => x.horse !== mine).map((x) => dot(x, false)).join('') + cars.filter((x) => x.horse === mine).map((x) => dot(x, true)).join('');
    const me = cars.find((x) => x.horse === mine); const pe = box.querySelector('[data-crpos]');
    const gp = st.cfg && st.cfg.modo === 'gp'; const h0 = st.horses.find((x) => x.horse === mine);
    if (me && pe) {
      const pos = h0 && h0.pos ? h0.pos : cars.filter((x) => x !== me && byPos(x, me) < 0).length + 1; /* el lugar del servidor (consejo, 21 dic); si no viene, los que ya cruzaron por orden de llegada */
      const sd = (h0 && h0.d) || 0; const lap = Math.max(1, Math.min(nv, Math.floor((sd / M) * nv) + 1));
      const lapT = nv > 1 && lap === nv ? 'Última vuelta' : `Vuelta ${lap} de ${nv}`; // sin «de 3» suelto en otra línea: espacios que no se cortan
      const txt = (gp ? (me.fin ? '🏁 Ya cruzó la meta · mira la pantalla' : lapT) : `Tu equipo va ${pos}.º de ${cars.length} · vuelta ${lap} de ${nv}`).replace(/ de /g, '\u00a0de\u00a0');
      if (pe.textContent !== txt) pe.textContent = txt;
      const hd = box.querySelector('[data-gphead]'); const ht = gpPubHead(h0, pos); if (hd && hd.textContent !== ht) { hd.textContent = ht; hd.classList.toggle('turbo', !!gpBat.on); }
    }
  };
  // Grand Prix, el titular del celular del público habla de SU equipo (consejo, 21 dic): con turbo, que va con turbo; cruzó, que
  // mire la pantalla (sin adelantar el lugar); si no, en qué lugar va (el del servidor). Los avisos de otros equipos, abajo y chicos
  const gpPubHead = (h, pos) => (!h ? '¡Mira la pantalla!' : h.fin ? '🏁 ¡Tu equipo cruzó la meta!' : gpBat.on && gpBat.h === h.horse ? '⚡ ¡TU EQUIPO VA CON TURBO!' : `Tu equipo va ${pos}.º`);
  // Todos los que corren el desempate, no solo los 10 primeros (Cote, 19 dic: corría desde su celular y no se veía en la lista del panel)
  const tbAllList = (st) => {
    const all = (st.tb && Array.isArray(st.tb.all) ? st.tb.all : []).slice().sort((a, b) => (b.taps - a.taps) || a.nm.localeCompare(b.nm, 'es'));
    return all.length > 10 ? `<details class="more"><summary>Todos los que corren (${nf(all.length)})</summary><ol class="cr-top10">${all.map((x) => `<li><b>${esc(x.nm)}</b><span>${nf(x.taps)} de ${nf(st.tb.meta)}</span></li>`).join('')}</ol></details>` : '';
  };
  const tbRows = (st, n) => (st.tb ? st.tb.top.slice(0, n).map((x, i) => `<li class="${x.win ? 'win' : ''}"><u style="--c:${tbColor(x.n)}">${x.n}</u><b>${st.tb.wait ? '' : `${i + 1}.º `}${esc(x.name)}</b>${x.place ? `<em>${esc(x.place)}</em>` : ''}<span>${st.tb.wait ? 'En la partida' : tbLapOf(st, x.taps) ? `Vuelta ${tbLapOf(st, x.taps)} de ${tbLaps(st)}` : '¡Meta!'}</span></li>`).join('') : '');
  // la etapa del desempate: «Gran Premio Final», o con muchos empatados «Clasificación a la gran final · carrera N de K» y la «Gran final» (Cote, 19 dic)
  const yJoinCr = (l) => esc(typeof window.yJoin === 'function' ? window.yJoin(l) : l.join(', '));
  const tbStage = (st) => gpTxt((st.tb && st.tb.stage) || 'Gran Premio Final');
  const tbRule = (st) => (st.tb && st.tb.heat ? `pasan a la gran final los ${st.tb.adv} primeros que dan ${tbLaps(st)} vueltas` : `gana el primero que da ${tbLaps(st)} vueltas`);
  const tbHTML = (st, sm) => `<div class="cr-tb ${sm ? 'sm' : ''}"><small>${esc(tbStage(st))} · desempate del público</small><b>Empate en ${ptsTxt(st.tb.pts)} entre ${nf(st.tb.tied || st.tb.n)} personas</b><span>${st.tb.heat ? `Corren ${nf(st.tb.n)} en esta carrera. ` : st.tb.final ? `Corren los ${nf(st.tb.n)} clasificados. ` : st.tb.tied > st.tb.n ? `Corren las ${nf(st.tb.n)} conectadas. ` : ''}${st.tb.wait ? `Cada uno es un auto en la pista. Cuando demos la largada, toquen su celular lo más rápido que puedan: ${tbRule(st)}` : `Cada uno es un auto en la pista: tocan su celular y ${tbRule(st)}`}</span><small class="cr-tbl">${st.tb.wait ? 'Corren' : 'Van adelante'}</small><ol class="cr-tbbars" data-tbbars></ol></div>`;
  // los que van adelante, con su nombre (todos los autos se ven en la pista)
  const patchTb = (box, st, n) => { const el = box.querySelector('[data-tbbars]'); if (!el) return; const h = tbRows(st, n); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h;
    el.querySelectorAll('b').forEach((b) => { // el nombre entero: si no cabe, se achica la letra (nunca se corta)
      if (b.clientWidth < 10 || b.scrollWidth <= b.clientWidth + 1) return;
      b.style.fontSize = `${Math.max(7, Math.floor(parseFloat(getComputedStyle(b).fontSize) * (b.clientWidth / b.scrollWidth)))}px`;
    }); } };
  // Lo que va al centro al final: el podio, la carrera de desempate o el cierre con el ganador del público
  // ---------- La torre de tiempos de la final del público (Cote, 14 dic) ----------
  // «al lado izquierdo… el ranking… los 20 primeros… como lo hace la Fórmula Uno a cuántos segundos va»; «El mismo sistema
  // que ocupa la Fórmula Uno… IndyCar»; «Y los cambios en posiciones»: el centro de la pista queda libre para la cámara.
  // Como en la F1, el intervalo es el tiempo con el auto de adelante: cuánto hace que ese auto pasó por el punto donde va
  // este (cada pantalla anota cuándo llegó cada auto a cada toque). Las filas se reordenan con un deslizamiento y quien
  // sube o baja lleva su flecha unos segundos.
  const TW = { gen: null, hist: {}, pos: {}, mv: {}, last: 0, order: [], at: 0 };
  const towerOn = (st) => tbMode(st) && !st.tb.wait && !!st.tb.start;
  const twReach = (n, m) => { // a qué hora (del servidor) llegó el auto n al toque m
    const h = TW.hist[n]; if (!h || !h.length || h[h.length - 1][0] < m) return null;
    let i = 0; while (i < h.length && h[i][0] < m) i++;
    if (i === 0) return h[0][1];
    const [a0, t0] = h[i - 1]; const [a1, t1] = h[i];
    return t0 + ((m - a0) / ((a1 - a0) || 1)) * (t1 - t0);
  };
  // GP TV (lo prueba test/api/gp-tv.test.js): la torre F1 de la transmisión del tablero y el respaldo por lentitud
  // /gps (consejo, 22 dic: «el aviso en UNA línea, con letra grande y pareja»): la letra más grande que cabe en la franja
  // /gps (Cote, 23 dic, mirando su tele: «DESAFÍO 1: ATRAPA LA BANDERA A CUADROS · ¡A JUGA…» cortado y «…CLASIFICACIÓN» tocando
  // el borde): el cartel se lee siempre entero y con margen interior. Primero en una línea con la letra más grande que cabe; si
  // así quedaría chica (bajo GPS_CARTEL_MIN del alto), el cartel crece al alto del título y va en 2 líneas; y si ni así cabe,
  // la letra se sigue achicando (nunca se corta). El margen interior es fijo (no se achica con la letra).
  const gpsFit = (el) => {
    const GPS_CARTEL_MIN = 0.34;
    if (!el || !el.clientWidth) return; const k = `${el.innerHTML}|${el.clientWidth}|${el.parentNode ? el.parentNode.clientWidth : 0}|${gpsFit.letras || 0}`; if (el._fit === k) return; el._fit = k;
    const sobra = () => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    if (el.classList) el.classList.remove('gps-dos'); el.style.fontSize = '';
    const H = el.clientHeight; let f = Math.round(H * 0.56); el.style.fontSize = `${f}px`;
    while (f > H * GPS_CARTEL_MIN && sobra()) { f = Math.floor(f * 0.93); el.style.fontSize = `${f}px`; }
    if (!sobra() || !el.classList) return;
    el.classList.add('gps-dos'); const H2 = parseFloat(getComputedStyle(el).maxHeight) || el.clientHeight * 1.6; f = Math.round(H2 * 0.36); el.style.fontSize = `${f}px`; // el cartel crece: 2 líneas en el alto del título
    // en vivo (consejo, 26 dic: el cartel rosado «DESAFÍO 4…» se cortaba mal en 3 líneas): como mucho 2 líneas, parejas
    const cs = getComputedStyle(el); const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const tres = () => !window.__gps && el.scrollHeight - pad > f * 1.12 * 2.6;
    while (f > 6 && (sobra() || tres())) { f = Math.max(6, Math.floor(f * 0.94)); el.style.fontSize = `${f}px`; if (f === 6) break; }
  };
  const gpTvFmt = (ms) => `+${(Math.max(0, ms) / 1000).toFixed(3)}`; // la diferencia con el líder, con punto (Cote: «tiempos con punto»)
  // /gps (Cote, 23 dic, mirando su tele: «EQUIPO AMAR», «EQUIPO ROJ» tapados por los tiempos y en la parrilla «EQUIPO AMARIL»
  // tapado por POLE): los nombres de la torre de la tele siempre enteros. Los 5 del mismo tamaño (el del que menos cabe), en em
  // (así siguen a la torre si cambia su tamaño), y se vuelven a medir cuando cambian los textos, el ancho de la torre o llega la
  // letra de la página (con la letra de respaldo se medía otra cosa y no se volvía a medir). Si la tele no deja achicar más la
  // letra (letra mínima del navegador), el nombre se angosta (scaleX) en vez de cortarse.
  const GPS_NOMBRE_EM = 3.6; // = .cr-tvt li b de gp.css
  let gpsLetras = 0; if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { gpsLetras += 1; gpsFit.letras = gpsLetras; }); // (la letra llegó: el cartel y los nombres se vuelven a medir)
  const gpsFitNombres = (ol, key) => {
    if (!ol) return; const k = `${key}|${ol.clientWidth}|${gpsLetras}`; if (ol._fit === k) return; ol._fit = k;
    const bs = [].slice.call(ol.querySelectorAll('li b')); if (!bs.length) return;
    bs.forEach((b) => { b.style.fontSize = ''; b.style.transform = ''; b.style.overflow = ''; });
    const sobra = (b) => b.clientWidth > 0 && b.scrollWidth > b.clientWidth;
    let r = 1; bs.forEach((b) => { if (sobra(b)) r = Math.min(r, b.clientWidth / b.scrollWidth); });
    if (r >= 1) return;
    let em = GPS_NOMBRE_EM * r * 0.98;
    for (let n = 0; n < 8; n++) { const e = `${em.toFixed(3)}em`; bs.forEach((b) => { b.style.fontSize = e; }); if (!bs.some(sobra)) return; em *= 0.94; }
    bs.forEach((b) => { if (sobra(b)) { b.style.overflow = 'visible'; b.style.transformOrigin = 'left center'; b.style.transform = `scaleX(${(b.clientWidth / b.scrollWidth).toFixed(3)})`; } });
  };
  if (window.__gps) window.GPS_FIT = { cartel: (el) => { if (el) el._fit = ''; gpsFit(el); }, nombres: (ol) => { if (ol) ol._fit = ''; gpsFitNombres(ol, (ol && ol.dataset.k) || ''); } }; // (para las pruebas en el navegador: test/api/gps-fotos-cote.test.js)
  // La torre según la etapa (consejo, 22 dic): «PRÁCTICA» y «CLASIFICACIÓN» con el mejor tiempo de cada uno y la diferencia
  // con el primero (o con la pole); en la parrilla, el orden de largada sin diferencias; «VUELTA n/3» solo en la carrera.
  // En la carrera, «+N V» con vueltas de atraso y «—» si el intervalo no se pudo medir (nunca +0.000)
  const gpTvFase = (st) => {
    const g = (st && st.gp) || {};
    if (st && st.phase === 'race' && g.fase === 'carrera' && st.run && st.run.start && snow() < st.run.start) return 'parrilla'; // la cuenta antes de largar: todavía la parrilla (sin «VUELTA 1/3» ni «LÍDER»)
    if (st && st.phase === 'race' && g.fase) return g.fase;
    if (st && (st.phase === 'result' || st.phase === 'done')) return 'fin';
    return g.fase === 'parrilla' || (g.clas && g.clas.order) ? 'parrilla' : 'pilotos';
  };
  const gpTvRows = (st) => {
    const by = {}; ((st && st.horses) || []).forEach((h) => { by[h.horse] = h; });
    const row = (hn, pos, gap, dif) => { const h = by[hn] || {}; return { h: hn, pos, num: hn + 1, color: h.color || '#888', name: h.hname || `Equipo ${hn + 1}`, gap, dif: dif || '' }; };
    const f = gpTvFase(st); const g = (st && st.gp) || {};
    if (f === 'parrilla') { const ord = g.clas && g.clas.order ? g.clas.order.map((x) => (typeof x === 'object' ? x.horse : x)).filter((hn) => !(by[hn] && by[hn].out)) /* los equipos eliminados ya no aparecen en la parrilla (Cote, 27 dic: «Cuando van quedando eliminados los equipos ya no tienen que aparecer en la parrilla») */ : ((st && st.horses) || []).filter((h) => !h.out).sort((a, b) => ((a.grid && a.grid.pos) || 99) - ((b.grid && b.grid.pos) || 99)).map((h) => h.horse); const ct = (gpV() && g.clas && g.clas.t) || {}; const t0 = ct[ord[0]]; return ord.map((hn, i) => (gpV() ? row(hn, i + 1, i ? (ct[hn] > 0 && t0 > 0 ? `+${((ct[hn] - t0) / 1000).toFixed(3)}` : '—') : 'POLE', !i && t0 > 0 ? gpMs(t0) : '') : row(hn, i + 1, ''))); } // /gps ronda 5 (diseñador, punto 1): la pole va en la torre, con su tiempo
    if (f === 'pilotos') return ((st && st.horses) || []).filter((h) => !h.out).map((h, i) => row(h.horse, i + 1, ''));
    if (f === 'fin') return st.last && st.last.order ? st.last.order.map((o, i) => row(o.horse, i + 1, i ? gpGapCel(st.last, i) : 'Gana')) : [];
    const rows = (g.tab || []).slice().sort((a, b) => a.pos - b.pos);
    if (f === 'practica' || f === 'clas') {
      const tOf = (x) => (f === 'clas' ? (x.st === 'listo' && x.cur > 0 ? x.cur : null) : x.best > 0 ? x.best : null);
      const t0 = rows.length ? tOf(rows[0]) : null;
      return rows.map((x, i) => { const t = tOf(x); return row(x.h, x.pos, t == null ? '—' : gpMs(t), i && t != null && t0 != null ? `+${((t - t0) / 1000).toFixed(3)}` : ''); });
    }
    return rows.map((x, i) => {
      let gap;
      if (i === 0) gap = x.st === 'meta' ? 'Meta' : 'Líder';
      else if (x.lv >= 1) gap = gpV() ? (x.lv === 1 ? '+1 vuelta' : `+${x.lv} vueltas`) : `+${x.lv} V`;
      else gap = x.gap == null ? (x.det || !gpV() ? '—' : '') : gpTvFmt(x.gap); // (/gps ronda 6: la raya, solo detenido o sin partir; el servidor ya manda la última diferencia conocida)
      return row(x.h, x.pos, gap);
    });
  };
  // /gps (Cote, 23 dic: «Cuando sea una clasificación, arriba tiene que decir CLASIFICACIÓN»): la etapa real, la misma en el
  // título de la torre de la tele, la franja de la vuelta del tablero y la línea de arriba del GC: RECONOCIMIENTO (la práctica),
  // CLASIFICACIÓN (la vuelta lanzada), PARRILLA (también en la cuenta antes de largar), CARRERA · VUELTA X/3 y PODIO. Nunca
  // «La carrera» fuera de la carrera; en la espera antes de una etapa, ya dice la que viene (gp.next del servidor)
  // el desempate del público (Cote, 27 dic): «DESEMPATE · RECONOCIMIENTO», «DESEMPATE · CLASIFICACIÓN», «DESEMPATE · VUELTA 1/3»
  const gpsEtapa = (st) => { const e = gpsEtapa0(st); return st && st.dsp ? `DESEMPATE · ${e.replace(/^CARRERA · /, '').replace(/^LAS 500 MILLAS$/, 'DEL PÚBLICO')}` : e; };
  const gpsEtapa0 = (st) => {
    const f = gpTvFase(st); const g = (st && st.gp) || {};
    if (f === 'fin') return 'PODIO';
    if (f === 'practica') return 'RECONOCIMIENTO';
    if (f === 'clas') return 'CLASIFICACIÓN';
    if (f === 'parrilla') return 'PARRILLA';
    if (f === 'carrera') { const laps = g.laps || (st.cfg && st.cfg.vueltas) || 1; return `CARRERA · VUELTA ${Math.min(laps, gpLeadLap(st))}/${laps}`; }
    return g.next === 'clas' ? 'CLASIFICACIÓN' : g.next === 'practica' ? 'RECONOCIMIENTO' : g.next === 'carrera' ? 'PARRILLA' : 'LAS 500 MILLAS';
  };
  const gpsLapTxt = (st) => (gpV() && st && st.gp ? gpsEtapa(st) : lapTxt(st)); // la línea de la vuelta del tablero y el GC
  const gpTvHead = (st) => {
    if (gpV()) return gpsEtapa(st);
    const f = gpTvFase(st);
    if (f !== 'carrera') return { practica: 'PRÁCTICA', clas: 'CLASIFICACIÓN', parrilla: 'PARRILLA', pilotos: 'PILOTOS', fin: '¡META!' }[f] || 'LAS 500 MILLAS';
    const tab = (st && st.gp && st.gp.tab) || []; const laps = (st && st.gp && st.gp.laps) || (st && st.cfg && st.cfg.vueltas) || 1;
    const lead = tab.slice().sort((a, b) => a.pos - b.pos)[0];
    if (lead && lead.st === 'meta') return '¡META!';
    return `VUELTA ${Math.min(laps, gpLeadLap(st))}/${laps}`; // la misma vuelta que el GC (gpLeadLap)
  };
  // ts: las horas (ms) de los cuadros de la transmisión. true si en CADA uno de los últimos `seg` segundos dio menos de 10
  // cuadros (un bajón pasajero no cuenta: tienen que ser seguidos). El tablero corre en el equipo de la pantalla (Cote, 23
  // dic: «No tenemos decodificador»): la transmisión se ve siempre; a los 3 s seguidos lentos baja la calidad y solo a los
  // 8 s seguidos se apaga (el respaldo 2D).
  const GP_TV_BAJA = 3; const GP_TV_APAGA = 8;
  const gpTvLento = (ts, now, seg) => {
    if (!ts.length || now - ts[0] < seg * 1000) return false;
    for (let k = 0; k < seg; k++) { let n = 0; for (const t of ts) if (t <= now - k * 1000 && t > now - (k + 1) * 1000) n++; if (n >= 10) return false; }
    return true;
  };
  // FIN GP TV
  // GP REPE (lo prueba test/api/carrera-tablero-tv.test.js). La repetición de los choques en el tablero de Las 500 Millas
  // (Cote, 27 dic: «cuando haya un choque, una cámara cercana que muestre en cámara lenta, con una R en pantalla que diga
  // repetición, de 3-4 segundos, choque entre el verde y el amarillo»; decidió que va en un recuadro sobre la carrera, que
  // sigue corriendo detrás). Recomendación de Code 0 (sin respuesta de Cote todavía): como mucho una repetición cada 10 s y
  // ninguna cuando un auto está por llegar a la meta. ms: lo que dura en pantalla; lento: la velocidad de la cámara lenta
  // (0,45: 3,6 s muestran 1,6 s de carrera); antes: desde cuánto antes del choque parte; metaSeg: sin repetición si a algún
  // auto le faltan menos de esos segundos para la meta (o si alguien ya llegó)
  const GP_REPE = { ms: 3600, lento: 0.45, antes: 1300, cada: 10000, metaSeg: 8, vieja: 2500 };
  const gpRepeMeta = (st) => {
    if (!st) return true; const M = st.meta || 0; const tab = (st.gp && st.gp.tab) || [];
    if (tab.some((x) => x.st === 'meta')) return true;
    return (st.horses || []).some((h) => !h.out && M > 0 && (M - (h.d || 0)) / Math.max(0.5, h.v || 0) < GP_REPE.metaSeg);
  };
  const gpRepeOk = (st, rc, now, ultima) => {
    if (!st || !rc || st.phase !== 'race' || !st.run || !st.gp || st.gp.fase !== 'carrera') return false; // solo en la carrera (en la práctica y la clasificación no se chocan)
    if (now - ultima < GP_REPE.cada || now - rc.at > GP_REPE.vieja || rc.at < st.run.start) return false;
    return !gpRepeMeta(st);
  };
  const gpRepeNom = (h) => { const m = /^Equipo (.+)$/i.exec(String((h && h.hname) || '')); return m ? `el ${m[1].toLocaleLowerCase('es')}` : String((h && h.hname) || ''); }; // «el verde»; en el desempate, el nombre de la persona
  const gpRepeTxt = (a, b) => { const l = [gpRepeNom(a), gpRepeNom(b)]; return `Choque entre ${typeof window.yJoin === 'function' ? window.yJoin(l) : l.join(' y ')}`; };
  // el cuadro de la carrera a la hora t (entre dos cuadros guardados, sin saltar al cambiar de vuelta)
  const gpRepeEn = (buf, t) => {
    if (!buf.length) return null; if (t <= buf[0].t) return buf[0].l; const z = buf[buf.length - 1]; if (t >= z.t) return z.l;
    let i = 1; while (i < buf.length && buf[i].t < t) i++;
    const A = buf[i - 1]; const B = buf[i]; const k = (t - A.t) / Math.max(1, B.t - A.t);
    return A.l.map((a) => { const b = B.l.find((x) => x.horse === a.horse); if (!b) return a; let df = b.f - a.f; df -= Math.round(df); return { horse: a.horse, f: a.f + df * k, lat: (a.lat || 0) + ((b.lat || 0) - (a.lat || 0)) * k, yaw: (a.yaw || 0) + ((b.yaw || 0) - (a.yaw || 0)) * k, rank: a.rank, lvl: a.lvl, tu: a.tu }; });
  };
  // FIN GP REPE
  // GP FLUIDO (lo prueba test/api/carrera-tablero-tv.test.js). En el local los autos del tablero avanzaban a saltos (medido en
  // video el 27 dic: saltos de 50 a 100 px cada ~0,83 s, mientras en el GC iban fluidos, con el servidor tranquilo): en ese
  // equipo las posiciones llegaban de a tirones, cada ~0,8 s, y cada auto seguía a su velocidad solo 0,6 s después de la última
  // lectura; se quedaba quieto hasta la siguiente y saltaba. Ahora sigue a su velocidad hasta 1,3 veces el mayor espacio entre
  // lecturas de los últimos 4 s (entre 0,6 y 1,5 s): donde llegan 4 por segundo queda igual que antes (0,6 s)
  const gpExtraSeg = (gaps) => { let m = 0; for (const x of gaps || []) if (x > m) m = x; return Math.max(0.6, Math.min(1.5, (m * 1.3) / 1000)); };
  // FIN GP FLUIDO
  // GP SUAVE (lo prueba test/api/carrera-suave.test.js). Cote (llamada, 28 dic): la transmisión de Las 500 Millas «un poco más
  // fluida y más lineal. A ratos los autos se pegan "como unos caballazos extraños"». Medido en el tablero: el auto dibujado
  // perseguía la posición estimada con un filtro de primer orden (8 por segundo), así que cada dato nuevo del servidor le
  // cambiaba la velocidad de un cuadro a otro (hasta unos 500 km/h de golpe), y si el dato venía atrás quedaba quieto hasta que
  // la estimación lo alcanzaba; al soltarse de detrás de otro auto (autitos chocadores) salía disparado. Ahora lo sigue como un
  // resorte amortiguado: la velocidad que se ve cambia de a poco (a lo más GP_SUAVE.acel toques por segundo en cada segundo),
  // la diferencia se corrige en unos 0,3 s, nunca va hacia atrás y al soltarse acelera suave. Solo cambia el dibujo: dónde va
  // cada auto y quién gana lo sigue diciendo el servidor.
  // Revisión del consejo (28 dic): (1) en la meta, el auto dibujado nunca pasa el tope de la estimación (M − 0,5 mientras el
  // servidor no diga que llegó; regla del 20 dic), también en /gps: frena a tiempo (u² ≤ 2·freno·(tope − p)) y nunca queda por
  // delante del tope; (2) frena mucho más fuerte de lo que acelera (acel 40, freno 250 toques/s²) y nunca va más de un largo de
  // auto (`largo`, 0,662 toques) por delante de su estimación, así un golpe al muro o una detención no lo dibujan adelante;
  // (3) al alcanzar a otro por detrás empieza a ceder antes del contacto (desde `margen`, 1,3 largos, más lo que necesita para
  // frenar) con desaceleración limitada (`frenaSuelta`) y queda pegado detrás, como antes;
  // y el auto retenido que ya quedó adelante en el orden se suelta rápido (`wSuelta2`, `acelSuelta2`).
  const GP_SUAVE = { w: 5, wFreno: 12, acel: 40, freno: 250, piso: 0.5, largo: 0.662, wSuelta: 4, acelSuelta: 20, wSuelta2: 8, acelSuelta2: 60, frenaSuelta: 60, margen: 1.3, paso: 1 / 120 };
  const gpSigue = (s, est, vE, dt, vuelta, tope) => { // s.p: dónde se dibuja; s.u: a qué velocidad; est: dónde va (estimado), que avanza a vE; tope: de ahí no pasa (la meta, mientras el servidor no diga que llegó)
    if (!(est === est)) return; vE = vE > 0 ? vE : 0; const T = tope === tope && tope != null ? tope : Infinity;
    const err = est - s.p;
    if (Math.abs(err) > vuelta * 0.5) { if (err > 0) { s.p = Math.min(est, Math.max(s.p, T)); s.u = vE; } return; } // más de media vuelta (se reconectó): salta, nunca hacia atrás
    if (!(s.u >= 0)) s.u = vE;
    const W = GP_SUAVE.w; const A = GP_SUAVE.acel; const B = GP_SUAVE.freno; const L = GP_SUAVE.largo; let left = Math.max(0, Math.min(0.5, dt || 0));
    while (left > 1e-9) {
      const h = Math.min(GP_SUAVE.paso, left); left -= h;
      const e = est - vE * left - s.p; // la estimación en ese instante del cuadro
      let a = W * W * e + 2 * W * (vE - s.u); if (a < 0 || e < 0) { const Wf = GP_SUAVE.wFreno; a = Wf * Wf * e + 2 * Wf * (vE - s.u); } a = Math.max(-B, Math.min(A, a)); // acelera suave, frena fuerte (y antes)
      if (s.u + a * h < vE * GP_SUAVE.piso) a = Math.min(A, (vE * GP_SUAVE.piso - s.u) / h); // corriendo, nunca bajo la mitad de su velocidad (no se queda quieto esperando el dato)
      let u = Math.max(0, s.u + a * h);
      u = Math.min(u, Math.max(vE, vE + Math.sqrt(2 * B * Math.max(0, e + L))), Math.sqrt(2 * B * Math.max(0, T - s.p))); // frena a tiempo: ni más de un largo por delante de la estimación ni más allá del tope
      const techo = Math.min(est - vE * left + L, T); let p = s.p + u * h;
      if (p > techo) { p = Math.max(s.p, techo); u = Math.max(0, (p - s.p) / h); } // nunca por delante del techo (y nunca hacia atrás: si el techo quedó atrás, espera)
      s.u = u; s.p = p;
    }
  };
  // s.gpo: lo que se queda atrás para no montarse sobre otro (want <= 0); x.room: hasta dónde puede llegar sin entrar al margen
  // del auto de adelante (que avanza x.wv más rápido); x.u: su velocidad (nunca hacia atrás); x.fast: ya quedó adelante en el orden
  const gpSuelta = (s, want, dt, x) => {
    x = x || {}; const room = x.room == null ? Infinity : x.room; const wv = x.wv || 0; const u = x.u || 0;
    if (want < s.gpo) { s.gpo = want; s.gpv = Math.max(-u, Math.min(s.gpv || 0, wv)); return; } // se montaría (se cruzó de carril): queda detrás (el tope de siempre)
    const W = x.fast ? GP_SUAVE.wSuelta2 : GP_SUAVE.wSuelta; const A = x.fast ? GP_SUAVE.acelSuelta2 : GP_SUAVE.acelSuelta; const D = GP_SUAVE.frenaSuelta;
    let left = Math.max(0, Math.min(0.5, dt || 0)); let v = s.gpv || 0; const w = want; let r = room;
    while (left > 1e-9) {
      const h = Math.min(GP_SUAVE.paso, left); left -= h; r += wv * h;
      const tg = Math.min(w, r); const tv = r < w ? wv : 0;
      let a = Math.max(-D, Math.min(A, W * W * (tg - s.gpo) - 2 * W * (v - tv)));
      v += a * h; v = Math.min(v, wv + Math.sqrt(2 * D * Math.max(0, r - s.gpo))); // cede a tiempo, con desaceleración limitada
      if (r < w) v = Math.max(v, Math.min(wv, 0)); // el margen solo frena hasta la velocidad del de adelante: no lo detiene
      v = Math.max(v, -u); s.gpo += v * h; // nunca hacia atrás
    }
    if (s.gpo >= want) { s.gpo = want; v = Math.min(v, 0); } s.gpv = v;
  };
  // FIN GP SUAVE
  const towerRows = (st) => {
    const tb = st.tb; const now = st.now || snow(); const meta = tb.meta || 1;
    if (TW.gen !== `${st.gen}:${tb.start}`) { TW.gen = `${st.gen}:${tb.start}`; TW.hist = {}; TW.pos = {}; TW.mv = {}; TW.last = 0; TW.order = []; TW.at = 0; }
    if (now > TW.last) {
      TW.last = now;
      for (const x of tb.all) {
        const h = TW.hist[x.n] || (TW.hist[x.n] = [[0, tb.start]]);
        if (x.taps > h[h.length - 1][0]) h.push([x.taps, Math.max(h[h.length - 1][1], now)]);
      }
    }
    const tie = (x) => { const r = twReach(x.n, x.taps); return r == null ? Infinity : r; };
    // el orden se pone al día una vez por segundo, como las pasadas por los puntos de control (si no, con autos tan
    // parejos las filas saltaban cuatro veces por segundo); al llegar a la meta, al tiro
    const t = Date.now(); const by = {}; for (const x of tb.all) by[x.n] = x;
    if (t - TW.at >= 1000 || tb.winner || TW.order.length !== tb.all.length) { TW.at = t; TW.order = tb.all.slice().sort((a, b) => (b.taps - a.taps) || (tie(a) - tie(b)) || (a.n - b.n)).map((x) => x.n); }
    const order = TW.order.map((n) => by[n]).filter(Boolean);
    const lapLen = meta / tbLaps(st);
    return order.map((x, i) => { // todos los corredores (Cote, 14 dic: «debería mostrar en pantalla las posiciones de todos los corredores»)
      const prev = TW.pos[x.n]; if (prev != null && prev !== i) TW.mv[x.n] = { d: i < prev ? 'up' : 'dn', until: t + 3000 }; TW.pos[x.n] = i;
      let gap = '';
      if (i === 0) gap = x.taps >= meta ? (tb.winner ? 'Gana' : 'Meta') : 'Líder';
      else if (!x.taps) gap = '—';
      else {
        const a = order[i - 1]; const behind = a.taps - x.taps;
        if (behind >= lapLen) { const v = Math.floor(behind / lapLen); gap = `+${v} ${v === 1 ? 'vuelta' : 'vueltas'}`; } else {
          const tMe = x.taps >= meta ? twReach(x.n, meta) : now; let ta = twReach(a.n, x.taps);
          let ms = ta != null && tMe != null ? tMe - ta : (behind / Math.max(x.v || 0, a.v || 0, 1)) * 1000;
          if (!(ms >= 0)) ms = 0;
          gap = `+${(ms / 1000).toFixed(1).replace('.', ',')}`;
        }
      }
      const m = TW.mv[x.n]; const mv = m && m.until > t ? m.d : '';
      return { n: x.n, name: x.nm || x.f || '', gap, mv, win: !!(tb.winner && i === 0 && x.taps >= meta), fin: x.taps >= meta };
    });
  };
  const towerHead = (st) => { const lead = st.tb.all.reduce((m, x) => Math.max(m, x.taps), 0); const l = tbLapOf(st, lead); return l ? `Vuelta ${l} de ${tbLaps(st)}` : '¡Meta!'; };
  // La torre va fija en el lado izquierdo del centro de la pista; se dibuja y se pone al día sola
  const patchTower = (box, st) => {
    let el = box.querySelector(':scope > .cr-tower');
    const on = towerOn(st);
    document.body.classList.toggle('cr-tw', on);
    if (!on) { document.body.classList.remove('cr-tw2'); if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.className = 'cr-tower';
      el.innerHTML = '<div class="crt-h"><small data-twst>Gran Premio Final</small><b data-twlap></b><i>Interv.</i></div><ol data-tw></ol>';
      box.appendChild(el);
    }
    const lp = el.querySelector('[data-twlap]'); const lt = towerHead(st); if (lp.textContent !== lt) lp.textContent = lt;
    const tws = el.querySelector('[data-twst]'); if (tws && tws.textContent !== tbStage(st)) tws.textContent = tbStage(st);
    const ol = el.querySelector('[data-tw]'); const rows = towerRows(st);
    // con muchos corredores, en dos columnas (para que todos se lean)
    const cols = rows.length > 28 ? 2 : 1; const per = Math.ceil(rows.length / cols);
    el.classList.toggle('two', cols === 2); document.body.classList.toggle('cr-tw2', cols === 2);
    const rh = Math.min(ol.clientHeight / Math.max(1, per), window.innerHeight * 0.06);
    ol.style.setProperty('--rh', `${rh}px`);
    const at = (i) => `translate(${Math.floor(i / per) * 100}%, ${(i % per) * rh}px)`;
    const seen = {};
    rows.forEach((r, i) => {
      seen[r.n] = 1;
      let li = ol.querySelector(`:scope > li[data-n="${r.n}"]`);
      if (!li) {
        li = document.createElement('li'); li.dataset.n = r.n;
        li.innerHTML = `<i class="crt-p"></i><em class="crt-mv"></em><u style="--c:${tbColor(r.n)}">${r.n}</u><b></b><span class="crt-g"></span>`;
        li.style.transform = at(i); ol.appendChild(li);
        const b = li.querySelector('b'); b.textContent = r.name; fitLine(b);
      }
      const y = at(i); const col = String(Math.floor(i / per));
      if (li.dataset.col !== col) { li.style.transition = 'none'; li.style.transform = y; void li.offsetWidth; li.style.transition = ''; li.dataset.col = col; } // de una columna a la otra, sin cruzar la torre
      else if (li.style.transform !== y) li.style.transform = y;
      const p = li.querySelector('.crt-p'); if (p.textContent !== String(i + 1)) p.textContent = String(i + 1);
      const g = li.querySelector('.crt-g'); if (g.textContent !== r.gap) g.textContent = r.gap;
      const cls = `${r.mv}${r.win ? ' win' : ''}${r.fin ? ' fin' : ''}${i === 0 ? ' lead' : ''}`; if (li.className !== cls) li.className = cls;
      if (li.dataset.rh !== String(Math.round(rh))) { li.dataset.rh = String(Math.round(rh)); fitLine(li.querySelector('b')); }
    });
    for (const li of [...ol.children]) if (!seen[li.dataset.n]) li.remove();
  };
  const doneHTML = (st, sm) => (st.reveal === 'podio' ? podioHTML(st, sm) : st.reveal === 'tb' && st.tb ? tbHTML(st, sm) : sm ? '' : finalHTML(st));
  // El panel lee más seguido mientras corre la carrera o el desempate
  const quick = (st) => st && (st.phase === 'race' || st.reveal === 'tb' || !!(st.clas && st.clas.live)); // también en la clasificación: el conteo de toques en vivo
  // Desde la 2.ª carrera largan en el orden en que llegaron, no en el de la clasificación (revisión 2, 2 ene: el aviso de la parrilla
  // decía «orden de la clasificación» también en las carreras siguientes; el servidor ya lo decía bien al largar)
  const ordenLarga = (st) => (st && st.race > (st.first || 1) ? 'en el orden de llegada' : 'en el orden de la clasificación');
  // El empate del público se anuncia en la pantalla (revisión 2, 2 ene: pasaba directo al desempate sin decirlo): en la línea de aviso
  // del tablero y del GC mientras los empatados suben al escenario
  const dspSay = (st) => `¡Empate en el primer lugar del público! ${nf(st.dsp.tied)} personas con ${nf(st.dsp.pts)} ${st.dsp.pts === 1 ? 'punto' : 'puntos'}: corren el desempate`;
  // (revisión 3, 3 ene: con menos de 5 pilotos la primera carrera que se corre no es la 1 —con 2 o 3, la final—: ahí no hay llegada
  // anterior, así que «¡Largan en el orden en que llegaron!» y «quedó fuera» solo desde la segunda que se corre, st.first)
  const sayOf = (st) => (st.dsp && st.phase === 'lobby' ? dspSay(st) : gpV() && st.phase === 'bets' && st.gp && st.gp.clas && st.gp.clas.order ? `¡Parrilla! Largan ${ordenLarga(st)}` /* /gps (consejo, 22 dic): la parrilla con su aviso también en el GC */ : st.phase === 'race' && st.run ? (st.run.say ? gpTxt(st.run.say.text) : '') : st.phase === 'bets' && st.clas && !st.clas.done ? (st.clas.live ? `¡Clasificación! Los pilotos tocan: quedan ${cqLeft(st.clas)} s` : '¡Clasificación en segundos! 1 minuto: el piloto que más toca larga primero') : st.phase === 'bets' && st.clas && st.clas.fin && snow() - st.clas.fin < GP_POLE_MS && st.clas.order && st.clas.order.length ? `¡Pole para ${((st.horses || []).find((x) => x.horse === st.clas.order[0]) || {}).hname || ''}! Larga primero` : st.phase === 'bets' && st.clas ? '¡Lista la grilla! Así largan, en dos filas' : st.phase === 'bets' ? (st.race > (st.first || 1) && st.last && st.last.out != null ? gpTxt(`¡${((st.last.order || []).find((o) => o.horse === st.last.out) || {}).hname || 'Un equipo'} quedó fuera! Su gente ya tiene equipo nuevo: mira tu celular`) : st.race > (st.first || 1) ? '¡Largan en el orden en que llegaron!' : st.betsOpen ? '¡Cada uno ya tiene su equipo: mira tu celular!' : '¡Ya largan!') : '');

  // ---------- Sonidos de El Gran Premio ----------
  // Todo se arma en el navegador (WebAudio), sin archivos. Suena solo en el tablero con «Activar sonido» (nunca con ?mudo=1
  // ni en la pantalla de pie). La música son los temas originales que eligió Cote (por Duet, 13 dic, de 8 que escuchó):
  // carrera 1 «Kart feliz», carrera 2 «Pista neón», carrera 3 «Ruta synthwave», la final «Recta final» y, en TODAS, la
  // última vuelta con «Última vuelta». Más los autos (Cote: «sonidos de autos, de carrera, corriendo, frenando, las
  // curvas»): el motor de cada uno (sube con su velocidad y baja al frenar antes de cada curva), el chirrido en las curvas,
  // el paso de un auto que adelanta, el silbido del turbo, los roces y la frenada al llegar; y con cada ganador fanfarria,
  // aplausos y gritos (Cote: «cuando haya un ganador… un fanfare, aplauso, gritos»).
  const GP_TEMAS = { // nota en notación inglesa, «.» = silencio; r = los 4 compases del bajo; k/s/h = bombo, caja y platillo
    kart: { bpm: 150, w: 'square', v: 0.08, m: 'C5 . E5 . G5 . E5 . A5 . G5 . E5 . C5 . D5 . F5 . A5 . F5 . G5 . . . G4 . B4 . C5 . E5 . G5 . C6 . B5 . G5 . A5 . F5 . G5 . E5 . D5 . . . C5 . . . . . . .', r: ['C3', 'D3', 'A2', 'G2'], bm: 'bounce', k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
    neon: { bpm: 140, w: 'triangle', v: 0.16, e: 1, m: 'A4 . C5 E5 A5 . G5 E5 F5 . E5 C5 D5 . B4 . A4 . C5 E5 A5 . B5 C6 B5 . G5 E5 G5 . . . F5 . A5 C6 F6 . E6 C6 D6 . B5 G5 E5 . G5 . A5 . . . E5 . . . A4 . . . . . . .', r: ['A2', 'A2', 'F2', 'E2'], bm: 'oct', k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
    recta: { bpm: 174, w: 'square', v: 0.05, e: 1, m: 'A4 C5 E5 A5 E5 C5 A4 C5 E5 A5 C6 A5 E5 C5 A4 E5 F4 A4 C5 F5 C5 A4 F4 A4 C5 F5 A5 F5 C5 A4 F4 C5 G4 B4 D5 G5 D5 B4 G4 B4 D5 G5 B5 G5 D5 B4 G4 D5 E4 G#4 B4 E5 B4 G#4 E4 G#4 B4 E5 G#5 E5 B4 G#4 E4 B4', r: ['A1', 'F1', 'G1', 'E1'], bm: 'sub', k: 'x.........x.....', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
    synth: { bpm: 128, w: 'sawtooth', v: 0.05, e: 1, m: 'D5 . . . F5 . A5 . . . G5 . F5 . E5 . D5 . . . . . A4 . C5 . D5 . . . . . F5 . . . A5 . C6 . . . A5 . G5 . F5 . E5 . . . . . C5 . E5 . G5 . . . . .', r: ['D2', 'A#1', 'F2', 'C2'], bm: 'oct', k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.' },
    ultima: { bpm: 182, w: 'square', v: 0.07, m: 'E5 F5 E5 D#5 E5 . B4 . E5 F5 E5 D#5 E5 . G5 . F5 F#5 F5 E5 F5 . C5 . F5 F#5 F5 E5 F5 . A5 . G5 G#5 G5 F#5 G5 . D5 . G5 G#5 G5 F#5 G5 . B5 . B5 . A5 . G5 . F#5 . E5 . . . B4 . . .', r: ['E2', 'F2', 'G2', 'B1'], bm: 'pulse', k: 'x...x...x...x...', s: '....x.......x.xx', h: 'xxxxxxxxxxxxxxxx' },
  };
  const GP_ORDEN = ['kart', 'neon', 'synth']; // carreras 1, 2 y 3; la final siempre «recta»
  const midiOf = (x) => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(x); return m ? 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null; };
  const gpBar = (r, md) => {
    const a = new Array(16).fill(null); const R = midiOf(r);
    if (md === 'bounce') [0, 4, 8, 12].forEach((i) => { a[i] = R; a[i + 2] = R + 7; });
    else if (md === 'oct') for (let i = 0; i < 16; i += 2) a[i] = i % 4 ? R + 12 : R;
    else if (md === 'sub') { a[0] = R; a[10] = R; } else if (md === 'pulse') a.fill(R);
    return a;
  };
  for (const k of Object.keys(GP_TEMAS)) { const t = GP_TEMAS[k]; t.M = t.m.split(' ').map((x) => (x === '.' ? null : midiOf(x))); t.B = [].concat(...t.r.map((r) => gpBar(r, t.bm))); }
  const temaOf = (st, lastLap) => {
    if (!st) return null;
    if (st.phase === 'done' && st.reveal === 'tb' && st.tb && !st.tb.winner) return 'ultima'; // la carrera de desempate
    if (lastLap) return 'ultima';
    const r = st.race || 1;
    return r === st.races ? 'recta' : GP_ORDEN[Math.min(GP_ORDEN.length - 1, r - 1)];
  };
  const crSound = (getCars, getOnb) => { // getOnb: el auto de la toma a bordo de la transmisión (Las 500 Millas), o null
    const MUDO = new URLSearchParams(location.search).has('mudo');
    let ctx = null; let bus = null; let mus = null; let eng = null; let dl = null; let tick = 0; let step = 0; let nextAt = 0;
    const cars = {}; let roceSeen = 0; const turboSeen = {}; const starSeen = {}; let st = null; let musVol = 0; let tema = ''; let winKey = null; let lastOrder = ''; let brakeKey = null;
    const crv = {}; // por auto: en qué curva va (para chirriar y frenar una vez por curva)
    const get = () => {
      if (ctx) return ctx;
      if (MUDO || typeof sfx === 'undefined' || !sfx.ready()) return null;
      ctx = sfx.unlock(); if (!ctx) return null;
      // a la salida, un limitador: aunque se junten motores, público, latido y fanfarria, nunca distorsiona
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.25; lim.connect((sfx.dest && sfx.dest()) || ctx.destination); // por la salida general de sfx (el GC la apaga)
      bus = ctx.createGain(); bus.gain.value = 1.5; bus.connect(lim);
      mus = ctx.createGain(); mus.gain.value = 0; mus.connect(bus);
      eng = ctx.createGain(); eng.gain.value = 0; eng.connect(bus);
      // el eco de los temas que lo llevan
      dl = ctx.createDelay(); dl.delayTime.value = 0.27; const fb = ctx.createGain(); fb.gain.value = 0.3; const dw = ctx.createGain(); dw.gain.value = 0.35;
      dl.connect(fb); fb.connect(dl); dl.connect(dw); dw.connect(mus);
      setTimeout(() => { try { clapBuf(5.5); clapBuf(10); } catch (e) { /* sin audio */ } }, 1500); // los aplausos, listos de antemano
      return ctx;
    };
    const hz = (n) => 440 * Math.pow(2, (n - 69) / 12); // nota MIDI → Hz
    // Una nota (onda, nota MIDI, inicio, duración, volumen, con eco)
    const note = (type, n, t, d, v, echo, out) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(hz(n), t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      o.connect(g); g.connect(out || mus); if (echo) g.connect(dl); o.start(t); o.stop(t + d + 0.03);
    };
    let noiseBuf = null;
    const noise = (t, d, v, freq, out, q, type) => {
      if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const a = noiseBuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(f).connect(g).connect(out || mus); s.start(t); s.stop(t + d + 0.02);
      return { f, g };
    };
    const kick = (t, v) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(mus); o.start(t); o.stop(t + 0.22); };
    // El tema que suena, en semicorcheas (como lo escuchó Cote, un poco más bajo para que se oigan los autos)
    const K = 0.8;
    const schedule = () => {
      const T = GP_TEMAS[tema]; if (!T) return; const dt = 60 / T.bpm / 4;
      while (nextAt < ctx.currentTime + 0.15) {
        const t = nextAt; const i = step % 16; const m = T.M[step % T.M.length]; const b = T.B[step % T.B.length];
        if (m != null) note(T.w, m, t, dt * 1.8, T.v * K, T.e);
        if (b != null) note(T.bm === 'sub' ? 'sine' : 'triangle', b, t, T.bm === 'sub' ? dt * 9 : dt * 1.4, (T.bm === 'sub' ? 0.35 : 0.22) * K);
        if (T.k[i] === 'x') kick(t, 0.9 * K);
        if (T.s[i] === 'x') noise(t, 0.15, 0.5 * K, 1800, mus, 1);
        if (T.h[i] === 'x') noise(t, 0.035, 0.12 * K, 7000, mus, 0.7, 'highpass');
        nextAt += dt; step++;
      }
    };
    // Motor de un auto (Cote, 19 dic: «El sonido de los autos, más que una carrera, parece como que estuviera un panel de
    // abeja»): antes eran dos dientes de sierra agudos y desafinados entre sí por auto (5 a 10 a la vez, todos parecidos: un
    // enjambre). Ahora cada motor es grave y ronco: la explosión (diente de sierra) más medio tono abajo (cuadrada), saturado
    // como un escape, con el golpeteo de los cilindros (el volumen late al ritmo del motor) y un filtro que se abre al
    // acelerar; sube de revoluciones y cambia de marcha. Suenan solo los 3 que van adelante, cada uno en su tono
    const ENG_VOL = [0.06, 0.04, 0.03]; // el que va primero, más fuerte
    const ENG_ABORDO = 0.14; // Las 500 Millas: el motor del auto que muestra la toma a bordo, más del doble que el del líder (Cote, 27 dic)
    let wsCurve = null;
    const engine = (h) => {
      if (!wsCurve) { wsCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; wsCurve[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); } }
      const o1 = ctx.createOscillator(); const o2 = ctx.createOscillator(); const lfo = ctx.createOscillator();
      const g2 = ctx.createGain(); const ws = ctx.createWaveShaper(); const am = ctx.createGain(); const lg = ctx.createGain();
      const f = ctx.createBiquadFilter(); const pk = ctx.createBiquadFilter(); const g = ctx.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; lfo.type = 'sine'; g2.gain.value = 0.55; ws.curve = wsCurve;
      am.gain.value = 0.65; lg.gain.value = 0.35; // el golpeteo de los cilindros
      f.type = 'lowpass'; f.Q.value = 0.8; pk.type = 'peaking'; pk.frequency.value = 160; pk.Q.value = 1.2; pk.gain.value = 7; // el cuerpo del escape
      g.gain.value = 0;
      o1.connect(ws); o2.connect(g2).connect(ws); ws.connect(am); lfo.connect(lg).connect(am.gain); am.connect(f).connect(pk).connect(g).connect(eng);
      o1.start(); o2.start(); lfo.start();
      return { o1, o2, lfo, f, g, base: 34 + (h % 6) * 5.5, brakeUntil: 0, rpm: 0, at: 0 };
    };
    const setVol = (node, v, s) => { node.gain.cancelScheduledValues(ctx.currentTime); node.gain.setTargetAtTime(v, ctx.currentTime, s || 0.15); };
    // Chirrido de neumáticos (curva o frenada)
    const squeal = (t, d, v) => { const a = noise(t, d, v, 2700, bus, 9); a.f.frequency.linearRampToValueAtTime(2300, t + d); noise(t + 0.03, d * 0.8, v * 0.6, 3500, bus, 11); };
    // Un auto que pasa a otro: un soplido que sube y baja
    const whoosh = (t) => { const a = noise(t, 0.7, 0.22, 500, bus, 1.4); a.f.frequency.exponentialRampToValueAtTime(2200, t + 0.3); a.f.frequency.exponentialRampToValueAtTime(400, t + 0.7); };
    // El sonido del final (Cote, 19 dic: «El sonido final está horrible» / «Se queda pegado»): antes eran bronces de dientes de
    // sierra a 3-4 voces, dos fanfarrias seguidas, gritos sintéticos y fuegos artificiales (unos 80 sonidos a la vez, que en
    // un computador modesto trababan el audio). Ahora: una fanfarria suave (triángulo y seno, 2 voces), aplausos de la
    // grabación ya armada y todo por un canal propio que se apaga solo al terminar, así nada queda sonando
    const celBus = (dur) => {
      const g = ctx.createGain(); const t = ctx.currentTime; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, t + dur - 1.2); g.gain.linearRampToValueAtTime(0.0001, t + dur); g.connect(bus);
      setTimeout(() => { try { g.disconnect(); } catch (e) { /* ya cortado */ } }, (dur + 0.5) * 1000);
      return g;
    };
    const fanfare = (t0, out, last) => {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.connect(out);
      const horn = (n, t, d, v) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(hz(n), t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(lp); o.start(t); o.stop(t + d + 0.05); };
      const B = 60 / 132; // pulso
      [[67, 0, 0.5], [67, 0.5, 0.25], [67, 0.75, 0.25], [72, 1, 1.2], [76, 2.4, 0.5], [74, 2.9, 0.5], [79, 3.4, last || 2]].forEach(([n, at, du]) => { horn(n, t0 + at * B, du * B, 0.16); horn(n - 12, t0 + at * B, du * B, 0.1); });
      [72, 76].forEach((n) => horn(n, t0 + 3.4 * B, (last || 2) * B, 0.07)); // el acorde final
      kick(t0 + 3.4 * B, 0.5);
    };
    // Los aplausos (Cote, 14 dic: «el audio se queda como pegado»): antes eran 70 golpecitos sueltos por segundo, cada uno
    // con su filtro (700 a la vez con el campeón), y en un computador modesto el sonido se trababa. Ahora se arman una vez
    // en una sola grabación y suenan con un solo filtro
    const clapBufs = {};
    const clapBuf = (dur) => {
      const k = Math.round(dur * 10); if (clapBufs[k]) return clapBufs[k];
      const sr = ctx.sampleRate; const len = Math.ceil(dur * sr); const buf = ctx.createBuffer(1, len, sr); const a = buf.getChannelData(0);
      const n = Math.round(dur * 70);
      for (let i = 0; i < n; i++) {
        const t = Math.random() * dur; const fade = Math.max(0.1, 1 - Math.max(0, t / dur - 0.6) / 0.4); const v = (0.05 + Math.random() * 0.07) * fade * 2.2;
        const s0 = Math.floor(t * sr); const d = Math.floor((0.035 + Math.random() * 0.03) * sr); let lp = 0;
        for (let j = 0; j < d && s0 + j < len; j++) { lp += ((Math.random() * 2 - 1) - lp) * 0.55; a[s0 + j] += lp * v * Math.exp(-5 * (j / d)); }
      }
      return (clapBufs[k] = buf);
    };
    const applause = (t0, dur, out) => {
      const s = ctx.createBufferSource(); s.buffer = clapBuf(dur);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.5;
      s.connect(f).connect(out || bus); s.start(t0); s.stop(t0 + dur + 0.05);
    };
    // Al avanzar de etapa (el animador abre la elección de equipos, sortea a los pilotos o presenta el desempate; Cote,
    // 13 dic: «cuando va avanzando etapa, aprieta siguiente, eso sí tiene que tener sonido»): un barrido que sube y dos notas
    const stinger = () => {
      const t = ctx.currentTime + 0.02;
      const a = noise(t, 0.55, 0.16, 350, bus, 1.3); a.f.frequency.exponentialRampToValueAtTime(4200, t + 0.45);
      note('sawtooth', 79, t + 0.38, 0.22, 0.035, false, bus); note('triangle', 79, t + 0.38, 0.22, 0.08, false, bus);
      note('sawtooth', 84, t + 0.55, 0.6, 0.04, false, bus); note('triangle', 84, t + 0.55, 0.7, 0.1, false, bus); note('triangle', 72, t + 0.55, 0.7, 0.06, false, bus);
    };
    let stageKey = null;
    let celAt = -99; // nunca dos festejos encima (el desempate y el ganador del público pueden llegar seguidos)
    const celebrate = () => { const t = ctx.currentTime + 0.05; if (t - celAt < 6) return; celAt = t; const o = celBus(6.5); fanfare(t, o); applause(t + 1.2, 5, o); };
    // El campeón del Gran Premio (Cote, 13 dic: «que el final sea emocionante»): fanfarria dos veces, la segunda más alta,
    // fuegos artificiales, aplausos largos y dos oleadas de gritos
    const pop = (t, out) => { const b = noise(t, 0.8, 0.25, 900, out || bus, 0.5, 'lowpass'); b.f.frequency.exponentialRampToValueAtTime(200, t + 0.8); };
    const champion = () => {
      const t = ctx.currentTime + 0.05; celAt = t; const o = celBus(10.5);
      fanfare(t + 0.1, o, 4); applause(t + 1.5, 8.5, o);
      for (let i = 0; i < 3; i++) pop(t + 2.2 + i * 1.3, o);
    };
    // Redoble de tambor para la cuenta de la final y el público que ruge en su última vuelta, con un latido
    let roar = null; let beatAt = 0; let rollAt = 0; let wasCounting = false;
    let musPause = 0; // tras la fanfarria, la música espera un poco
    let wakeAt = 0; let tbOrd = ''; let tbWhoosh = 0;
    const loop = () => {
      if (!st || !get()) return;
      // Si el navegador dejó el sonido en pausa (la tele se apagó o cambió la salida de audio, otra pestaña, el sistema),
      // se vuelve a encender solo; antes quedaba mudo hasta que alguien tocara la pantalla (Cote, 14 dic: «el sonido
      // funciona cuando quiere»)
      if (ctx.state !== 'running') { if (sfx.callado && sfx.callado()) return; if (Date.now() >= wakeAt) { wakeAt = Date.now() + 1500; try { Promise.resolve(ctx.resume()).catch(() => {}); } catch (e) { /* sin audio */ } } return; }
      const now = snow(); const t = ctx.currentTime;
      // Las 500 Millas en el tablero (Cote, 27 dic: «Semáforo, motores y reforzar el audio que trae el onboard»; «ojo que este es
      // el que da el audio»): suenan los motores, y el del auto a bordo más fuerte (ENG_ABORDO); el semáforo lo toca la cuenta
      // (countdown). También suenan las frenadas (antes de las curvas y al llegar) y los choques (chirrido y golpe): Cote, 27 dic,
      // «No quiero música, quiero el audio. El sonido de los autos, los frenajes, los choques». Lo demás (fanfarria, aplausos,
      // soplidos, turbo) sigue sin sonar en Las 500 Millas. Antes (22 dic) el tablero no sonaba nada en el Grand Prix
      const gpT = gpV(); const onb = gpT && getOnb ? getOnb() : null;
      const racing = st.phase === 'race' && st.run && !st.run.fin && now >= st.run.start - ((st.run.early && st.run.early.seg) || 0) * 1000;
      const counting = st.phase === 'race' && st.run && now < st.run.start;
      const nv = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 1)); const M = st.meta || 400;
      const lead = Math.max(0, ...st.horses.filter((h) => !h.out).map((h) => h.d || 0));
      const lastLap = racing && nv > 1 && lead >= (M * (nv - 1)) / nv;
      const tbRun = tbMode(st) && !st.tb.winner;
      // Ganador: fanfarria, aplausos y gritos, una vez por carrera (y por el desempate y el ganador del público)
      const wk = st.phase === 'result' && st.last ? `r${st.gen}:${st.last.race}` : st.phase !== 'done' ? '' : st.reveal === 'tb' ? (st.tb && st.tb.winner ? `t${st.gen}` : '') : `${st.reveal}${st.gen}`;
      if (winKey === null) winKey = wk; else if (wk && wk !== winKey) { winKey = wk; if (gpT) { /* (Las 500 Millas: sin fanfarria) */ } else if (/^podio/.test(wk)) { champion(); musPause = t + 12; } else { celebrate(); musPause = t + 7; } } else if (!wk) winKey = '';
      const sk = st.phase === 'bets' ? `b${st.gen}:${st.race}` : st.phase === 'lobby' ? `l${st.gen}:${st.horses.length}` : tbMode(st) && st.tb.wait ? `w${st.gen}` : '';
      if (stageKey === null) stageKey = sk; else if (sk && sk !== stageKey) { stageKey = sk; if (!gpT) stinger(); } else if (!sk) stageKey = '';
      // La final: redoble durante la cuenta 3-2-1 (cada vez más rápido) y un golpe con platillo al largar
      const isFinal = st.race && st.race === st.races && st.phase === 'race' && !gpT;
      if (isFinal && counting) {
        const left = Math.max(0, (st.run.start - now) / 1000); const gap = Math.max(0.035, 0.03 + left * 0.04);
        if (t >= rollAt) { noise(t, 0.07, 0.05 + 0.09 * Math.max(0, 1 - left / 4), 1900, bus, 0.8); rollAt = t + gap; }
        wasCounting = true;
      } else if (wasCounting) { wasCounting = false; if (racing) noise(t, 1.6, 0.22, 6000, bus, 0.5, 'highpass'); }
      // Última vuelta de la final: el público ruge cada vez más fuerte y late un corazón, más rápido cerca de la meta
      const hot = isFinal && racing && lastLap;
      if (hot) {
        const k = Math.min(1, Math.max(0, (lead - (M * (nv - 1)) / nv) / (M / nv)));
        if (!roar) { roar = noise(t, 60, 0.02, 900, bus, 0.7); roar.g.gain.cancelScheduledValues(t); roar.g.gain.setValueAtTime(0.02, t); }
        roar.g.gain.setTargetAtTime(0.03 + 0.07 * k, t, 0.3);
        if (t >= beatAt) { const v = 0.28 + 0.14 * k; const o = (dt0) => { const x = ctx.createOscillator(); const g = ctx.createGain(); x.frequency.setValueAtTime(70, t + dt0); x.frequency.exponentialRampToValueAtTime(38, t + dt0 + 0.12); g.gain.setValueAtTime(v, t + dt0); g.gain.exponentialRampToValueAtTime(0.0001, t + dt0 + 0.16); x.connect(g).connect(bus); x.start(t + dt0); x.stop(t + dt0 + 0.18); }; o(0); o(0.18); beatAt = t + 0.75 - 0.35 * k; }
      } else if (roar) { roar.g.gain.cancelScheduledValues(t); roar.g.gain.setTargetAtTime(0.0001, t, 0.25); roar = null; }
      // Frenada al llegar: chirrido de todos
      const bk = st.phase === 'race' && st.run && st.run.fin ? `${st.gen}:${st.race}` : '';
      if (brakeKey === null) brakeKey = bk; else if (bk && bk !== brakeKey) { brakeKey = bk; squeal(t, 0.9, 0.12); } else if (!bk) brakeKey = '';
      // Música: el tema de la carrera; en la última vuelta, «Última vuelta»; se calla en la cuenta 3-2-1 y tras la fanfarria
      const want = temaOf(st, lastLap);
      if (want !== tema) { tema = want; step = 0; nextAt = 0; }
      const mv = 0; // sin música (Cote, 13 dic: «prefiero que la música se la saquen, le dejen los sonidos de auto»); los temas quedan guardados
      if (mv !== musVol) { musVol = mv; setVol(mus, mv, 0.4); }
      if (mv > 0) { if (nextAt < t) nextAt = t + 0.05; schedule(); } else nextAt = 0;
      // Motores, curvas y frenadas (también en la final del público, que antes corría en silencio: Cote, 14 dic)
      const tbOn = tbMode(st) && !st.tb.wait && !st.tb.winner && now >= (st.tb.start || 0);
      const engOn = racing || tbOn;
      if (eng.lv !== engOn) { eng.lv = engOn; setVol(eng, engOn ? 1 : 0, engOn ? 0.2 : 0.6); }
      const drive = (c, v, turbo, brake, vol) => {
        // las revoluciones suben mientras acelera y caen al cambiar de marcha (cada 2,5 s más o menos)
        const dt = c.at ? Math.min(0.3, t - c.at) : 0; c.at = t;
        if (v > 0.2) { c.rpm += dt / (2.2 + (c.base % 3) * 0.2); if (c.rpm > 1) c.rpm = 0.3; } else c.rpm = 0;
        const f0 = (c.base + v * 4 + (turbo ? 14 : 0)) * (0.8 + 0.45 * c.rpm) * brake;
        const ff = (420 + v * 70 + c.rpm * 300 + (turbo ? 500 : 0)) * brake; const gv = v > 0.2 ? vol : 0;
        if (c.lf == null || Math.abs(f0 - c.lf) > c.lf * 0.01) { c.lf = f0; c.o1.frequency.cancelScheduledValues(t); c.o2.frequency.cancelScheduledValues(t); c.lfo.frequency.cancelScheduledValues(t); const tc = c.rpm === 0.3 || brake < 1 ? 0.04 : 0.1; c.o1.frequency.setTargetAtTime(f0, t, tc); c.o2.frequency.setTargetAtTime(f0 / 2, t, tc); c.lfo.frequency.setTargetAtTime(f0 / 4, t, tc); }
        if (c.lff == null || Math.abs(ff - c.lff) > c.lff * 0.01) { c.lff = ff; c.f.frequency.cancelScheduledValues(t); c.f.frequency.setTargetAtTime(ff, t, 0.12); }
        if (c.lg !== gv) { c.lg = gv; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(gv, t, 0.2); }
      };
      // la final del público: suenan los motores de los 5 que van adelante y el soplido cuando uno pasa a otro
      const tops = tbOn ? st.tb.all.slice().sort((a, b) => (b.taps || 0) - (a.taps || 0) || a.n - b.n).slice(0, 5) : [];
      for (let i = 0; i < 5; i++) { const c = cars[`tb${i}`] || (cars[`tb${i}`] = engine(i)); drive(c, tops[i] ? Math.max(0, tops[i].v || 0) : 0, false, 1, ENG_VOL[i] || 0); } // suenan los 3 primeros
      const tord = tops.map((x) => x.n).join();
      if (tord && tbOrd && tord !== tbOrd && t >= tbWhoosh) { whoosh(t); tbWhoosh = t + 0.8; } tbOrd = tord;
      const vis = (getCars && getCars()) || {};
      const rk = st.horses.filter((h) => !h.out).slice().sort((a, b) => (b.d || 0) - (a.d || 0)).map((h) => h.horse); // los 3 que van adelante se oyen
      for (const h of st.horses) {
        const c = cars[h.horse] || (cars[h.horse] = engine(h.horse));
        const v = racing && !h.out ? Math.max(0, h.v || 0) : 0;
        const vc = vis[h.horse]; const cf = vc && racing ? vc.cf || 0 : 0;
        // antes de la curva frena (el motor baja) y en el vértice chirrían las ruedas, una vez por curva
        const k = crv[h.horse] || (crv[h.horse] = { in: false });
        if (racing && v > 1 && cf > 0.6 && !k.in) { k.in = true; c.brakeUntil = t + 0.45; if (Math.random() < 0.6) squeal(t + 0.25, 0.4, 0.05); }
        if (cf < 0.2 && cf > -0.2 && k.in) k.in = false;
        const brake = t < c.brakeUntil ? 0.72 : 1;
        drive(c, v, h.turbo, brake, gpT && onb === h.horse ? ENG_ABORDO : ENG_VOL[rk.indexOf(h.horse)] || 0); // solo cambia lo que cambió (antes se reprogramaba todo cada 0,1 s aunque el auto fuera igual)
        // Turbo: un silbido que sube
        const tk = `${st.race}:${h.turbos}`;
        if (h.turbos && turboSeen[h.horse] !== tk) { if (turboSeen[h.horse] != null && racing && !gpT) { const fl = noise(t, 1.2, 0.35, 600, bus, 2); fl.f.frequency.exponentialRampToValueAtTime(5000, t + 1.1); } turboSeen[h.horse] = tk; }
        if (!h.turbos) turboSeen[h.horse] = `${st.race}:0`;
        // La estrella del público: ¡trin! (dos campanitas)
        const sk = `${st.race}:${h.stars || 0}`; if (starSeen[h.horse] !== sk) { if (starSeen[h.horse] != null && racing && !gpT && h.stars) trin(ctx, bus, t); starSeen[h.horse] = sk; }
      }
      // Adelantamiento: cuando cambia el orden, el soplido de un auto que pasa
      const ord = racing ? st.horses.filter((h) => !h.out).slice().sort((a, b) => (b.d || 0) - (a.d || 0)).map((h) => h.horse).join() : '';
      if (!gpT && ord && lastOrder && ord !== lastOrder) whoosh(t); lastOrder = ord;
      // Roce: chirrido de neumáticos y golpe metálico
      for (const rc of (racing && st.run.roces) || []) if (rc.at > roceSeen) {
        roceSeen = rc.at;
        noise(t, 0.5, 0.3, 2600, bus, 6); noise(t + 0.05, 0.35, 0.2, 3400, bus, 8);
        const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
        g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.17);
      }
    };
    tick = setInterval(loop, 100);
    return {
      set: (s) => { st = s; },
      tema: () => tema, // para las pruebas
      motores: () => !!(eng && eng.lv), // para las pruebas
      stop: () => {
        clearInterval(tick);
        if (!ctx) return;
        setVol(mus, 0, 0.1); setVol(eng, 0, 0.1);
        setTimeout(() => { try { for (const k in cars) { cars[k].o1.stop(); cars[k].o2.stop(); cars[k].lfo.stop(); } bus.disconnect(); } catch (e) { /* ya cerrado */ } }, 500);
      },
    };
  };

  // El podio de la carrera y después el eliminado, a pantalla completa (tablero, pantalla de pie y GC); el sonido de error con el eliminado
  const elimShow = (box, st, sound) => {
    const el = box.querySelector('[data-elim]'); if (!el) return;
    const p = st.rstep ? null : rpodOf(st); const o = p || st.rstep ? null : elimOf(st); // Grand Prix: el podio queda fijo, sin cambiar solo (el eliminado sale en el marcador: «queda fuera»)
    const k = p ? `p${st.gen}:${p.race}` : o ? `e${st.gen}:${st.last.race}` : '';
    if (el.dataset.k === k) return;
    const fresh = k && el.dataset.k != null; el.dataset.k = k;
    el.innerHTML = p ? rpodHTML(st, p) : o ? elimHTML(st, o) : '';
    if (fresh && o && sound && typeof sfx !== 'undefined') sfx.play('miss');
  };
  // Mientras está el eliminado en pantalla, se revisa cada medio segundo para sacarlo justo a tiempo
  const elimTimer = (box, getSt) => { const t = setInterval(() => { const st = getSt(); if (st) elimShow(box, st, false); }, 500); return () => clearInterval(t); };

  // ---------- Tablero del local y pantalla de pie ----------
  // ---------- Grand Prix: el final de cada carrera (Cote, 20 dic) ----------
  // GP ASIENTOS: los equipos quedan siempre en el orden en que están sentados en el escenario (Rojo, Celeste, Verde,
  // Amarillo, Morado, de izquierda a derecha), nunca se reordenan; el eliminado sale y los demás se juntan. La altura de
  // cada barra va por el lugar: con 5, 1.º = 5 … 5.º = 1; con 4, 4…1; con 3, 3…1. order: el orden de llegada.
  const gpSeats = (order) => { const n = order.length; return order.map((o, i) => ({ horse: o.horse, pos: i + 1, h: n - i, o })).sort((a, b) => a.horse - b.horse); };
  // FIN GP ASIENTOS
  // El marcador de la carrera, una fila por lugar: «1.º lugar · Equipo Rojo · 400 puntos»
  // por pasos, como en TV (Cote, 20 dic: «después de mostrar el primer, segundo, tercer, cuarto lugar y quinto lugar eliminado,
  // tiene que… también mostrar los puntajes del primer, segundo, tercer lugar»): 1.º, 2.º… el eliminado al final; después
  // los puntajes del podio (sin el ranking de baterías desde el 22 dic, Code 0; desde el 26 dic el público suma 50 por desafío y los puntos de su equipo)
  const gpStep = (l, pos, horse) => (l.out === horse ? l.order.length - 1 : pos - 1);
  // la diferencia con el ganador al cruzar la meta: «+1.2 s»
  // la diferencia con el ganador con milésimas, como la torre (consejo, 22 dic: el 2.º decía «+0.0 s»); el que no llegó:
  // «+N V» si iba con vueltas de atraso, si no «No terminó»
  const gpGapCel = (l, i) => { const w = l.order[0]; const o = l.order[i]; if (!(i > 0) || !o || !w) return ''; if (o.t && w.t) return `+${((o.t - w.t) / 1000).toFixed(3)} s`; return !gpV() && o.lv >= 1 ? `+${o.lv} V` : gpV() && o.lv >= 1 ? `No terminó · ${o.lv === 1 ? '+1 vuelta' : `+${o.lv} vueltas`}` : 'No terminó'; }; // /gps ronda 6 (diseñador 1, Code 0): «No terminó · +1 vuelta» // /gps (Code 0, 22 dic): sin cruzar la meta, «No terminó» (no «+N V»)
  const gpGap = (l, i) => { const t = gpGapCel(l, i); return t ? `<i class="gp-gap">${t}</i>` : ''; };
  // Cote, 21 dic: el auto de cada equipo a la izquierda de su color, mirando hacia el borde de la tele (16); el nombre del
  // equipo en su color (38); el eliminado, con la fila de otro color y tachada, sin escribir «eliminado» (39)
  // Los autos fuera de la pista (punto 31 de Cote, 21 dic), del mismo modelo 3D: «frente» (de frente, como el afiche aprobado: podio),
  // «lado» (tres cuartos mirando a la izquierda: tabla de resultados) y «heroe» (tres cuartos de frente: piloto y título)
  const gpAutoImg = (o, cls, v) => { const n = GP_SPR[String(o.color).toLowerCase()]; return n ? `<img class="${cls}" src="/gpsim/img/gp-auto-${n}-${v || 'frente'}.png" alt="">` : ''; };
  const gpTeamC = (o) => `<span class="gp-tc" style="color:${o.color}">${esc(o.hname)}</span>`;
  // El color del equipo como letra sobre el fondo morado oscuro del celular (diseñador, 26 dic: «Rojo» no llegaba a 4,5:1):
  // se aclara hacia el blanco hasta llegar a 4,5:1; solo en el texto (la barra y los bordes siguen con el color del equipo)
  const gpTxtC = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return hex;
    const n = parseInt(m[1], 16); const c0 = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const fondo = lum([0x24, 0x1f, 0x38]); // el más claro de los fondos de la tarjeta del celular
    for (let t = 0; t <= 1.001; t += 0.05) { const c = c0.map((x) => Math.round(x + (255 - x) * t)); if ((lum(c) + 0.05) / (fondo + 0.05) >= 4.5) return `rgb(${c.join(',')})`; }
    return '#fff';
  };
  const gpRows = (l) => l.order.map((o, i) => `<li class="${l.out === o.horse ? 'gp-fuera' : ''}" style="--c:${o.color};--d:${gpStep(l, i + 1, o.horse)}">${gpAutoImg(o, 'gp-rcar', 'lado')}<b>${i + 1}.º lugar · ${gpTeamC(o)}</b>${l.out === o.horse ? `<em class="gp-fuera-tag">${GP_FUERA_TXT}</em>` : ''}<span data-fit>${esc(o.name)}${gpGap(l, i)}</span></li>`).join(''); /* sin «N puntos»: en el Grand Prix sin tap no hay puntos por el lugar */
  // El podio de carrera (Cote, 27 dic: el podio de 1.º, 2.º y 3.º tiene que verse como un podio de carrera): tres cajones,
  // el 2.º a la izquierda, el 1.º al medio y más alto, el 3.º a la derecha y más bajo; cada cajón del color de su equipo, con
  // su número grande al frente, el nombre del equipo y el del piloto, y su auto encima. Lo usan el tablero, el GC y el celular.
  // tres: el 1.º, el 2.º y el 3.º en ese orden (con {hname, name, color}).
  const gpPodioHTML = (tres, cls) => `<div class="gpq${cls ? ` ${cls}` : ''}">${[2, 1, 3].map((n) => { const o = tres[n - 1]; return o ? `<div class="gpq-col p${n}" style="--c:${o.color};--ct:${gpTxtC(o.color)}">${gpAutoImg(o, 'gpq-car', 'frente')}<div class="gpq-caj"><i class="gpq-n">${n}</i><div class="gpq-pl"><b data-fit>${esc(o.hname)}</b><span data-fit>${esc(o.name)}</span></div></div></div>` : '<div class="gpq-col vacio"></div>'; }).join('')}</div>`;
  const GP_FUERA_TXT = 'Queda fuera: llegó último'; /* por qué está tachado (Code 0, 22 dic); en las dos primeras carreras se elimina al último */
  // La pantalla grande: el podio, fijo hasta el paso del animador
  const gpResHTML = (st) => {
    const l = st.last; if (!l || !st.rstep) return '';
    if (window.__gps && l.final) { // /gps (consejo, 22 dic): «Podio» (el título ya dice Grand Prix), escalones bien distintos con la diferencia de cada uno y, abajo, solo del 4.º en adelante (sin repetir el podio)
      const st3 = [1, 0, 2].map((i) => { const o = l.order[i]; return o ? `<div class="gpr-st p${i + 1}" style="--c:${o.color}">${gpAutoImg(o, 'gp-pcar', 'frente')}<i>${i + 1}</i><b data-fit>${esc(o.hname)}</b><span data-fit>${esc(o.name)}</span><em class="gpr-dif">${i ? gpGapCel(l, i) : 'Gana'}</em></div>` : ''; }).join('');
      const resto = gpRows(l).split('</li>').slice(3).filter(Boolean).map((x) => `${x}</li>`).join('');
      return `<div class="gpr fin gps-pod"><small>Podio</small><div class="gpr-pod">${st3}</div>${resto ? `<ol>${resto}</ol>` : ''}</div>`;
    }
    if (l.final) return `<div class="gpr fin">${gpPodioHTML(l.order.slice(0, 3), 'tab')}</div>`; // la final en vivo: solo el podio con escalones, sin la lista que repetía a los tres ni el segundo «Podio» (Cote, 26 dic: «Sí»)
    return `<div class="gpr"><small>Resultado</small><ol>${gpRows(l)}</ol></div>`;
  };
  // El GC de OBS: un GC por piloto en su asiento, repartidos parejo y al centro (5, 4 o 3), cada uno con su escalón y su
  // lugar; el ganador con un rectángulo transparente del color de su equipo y el resto oscurecido (alto del rectángulo:
  // --gpf-hl en styles.css). En la final, el podio clásico: el 1.º al medio y más alto, el 2.º y el 3.º a los lados.
  const gpGcHTML = (st) => {
    const l = st.last; if (!l || !st.rstep) return '';
    // sin puntos por el lugar (sin tap, 22 dic: el público suma solo con sus 8 mejores desafíos; «0 puntos» al ganador era un error,
    // Code 0); el que queda fuera, tachado y con el rótulo de por qué, sin la palabra «eliminado» (Cote, 21 dic)
    const seats = l.final ? [1, 0, 2].filter((i) => l.order[i]).map((i) => ({ horse: l.order[i].horse, pos: i + 1, h: 3 - i, o: l.order[i] })) : gpSeats(l.order);
    const cols = seats.map((x) => {
      const o = x.o; const fuera = l.out === o.horse; const win = x.pos === 1;
      return `<div class="gpf-c${win ? ' win' : ''}${fuera ? ' fuera' : ''}" style="--c:${o.color};--h:${x.h};--d:${gpStep(l, x.pos, o.horse)}" data-capa-libre>${win ? '<div class="gpf-hl" data-capa-libre></div>' : ''}${win || (l.final && x.pos <= 3) ? gpAutoImg(o, `gp-gcar p${x.pos}`, 'frente') : ''}<div class="gpf-gc"><small data-fit>${gpTeamC(o)}</small><b data-fit>${esc(o.name)}</b>${fuera ? `<em class="gp-fuera-tag">${GP_FUERA_TXT}</em>` : ''}</div><div class="gpf-bar"><i>${x.pos}.º</i></div></div>`;
    }).join('');
    return `<div class="gpf n${seats.length}">${cols}</div>`;
  };
  // Fuegos artificiales, chaya y serpentinas en los colores de los equipos, en un solo lienzo liviano (Cote, 20 dic). No
  // tapa el rectángulo del ganador ni los textos: `keep()` da los rectángulos que se dejan libres.
  // /gps (Cote, 23 dic: «challa y serpentinas cayendo sobre la pista en la parrilla y con la carrera andando»): los fuegos, la
  // chaya y las serpentinas solo en la llegada y el podio (result o done). Antes el tablero no los borraba al pasar a otra
  // carrera: los 7 s del champán del podio (y lo que aún caía) seguían sobre la parrilla y la largada de la carrera siguiente
  const gpFxOk = (st) => !!st && (st.phase === 'result' || st.phase === 'done');
  const gpFx = (box, keep) => {
    const cv = document.createElement('canvas'); cv.className = 'gp-fx'; box.appendChild(cv);
    const ctx = cv.getContext('2d'); let W = 0; let H = 0; let P = []; let raf = 0; let until = 0; let cols = ['#f4bf5a']; let last = 0; let rate = 0;
    const size = () => { W = box.clientWidth; H = box.clientHeight; cv.width = W; cv.height = H; };
    const rnd = (a, b) => a + Math.random() * (b - a); const col = () => cols[Math.floor(Math.random() * cols.length)];
    const burst = () => { const x = rnd(W * 0.08, W * 0.92); const y = rnd(H * 0.08, H * 0.4); const c = col(); for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2; const sp = rnd(2, 5.5); P.push({ k: 0, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, t: 0, life: rnd(50, 80) }); } };
    const confeti = () => { P.push({ k: 1, x: rnd(0, W), y: -10, vx: rnd(-0.6, 0.6), vy: rnd(1.5, 3.2), c: col(), t: 0, life: 400, r: rnd(0, 6), s: rnd(5, 10) }); };
    const serp = () => { P.push({ k: 2, x: rnd(0, W), y: -40, vx: rnd(-0.4, 0.4), vy: rnd(1.6, 2.6), c: col(), t: 0, life: 420, ph: rnd(0, 6) }); };
    const free = (x, y) => { const r = keep(); for (let i = 0; i < r.length; i++) { const q = r[i]; if (x > q.left - 8 && x < q.right + 8 && y > q.top - 8 && y < q.bottom + 8) return false; } return true; };
    const frame = (now) => {
      raf = 0; if (!W) size(); ctx.clearRect(0, 0, W, H);
      if (now < until) { if (now - last > 700 / Math.max(1, rate)) { last = now; burst(); } for (let i = 0; i < rate * 2; i++) confeti(); if (Math.random() < 0.25 * rate) serp(); }
      if (P.length > 900) P = P.slice(P.length - 900);
      const live = [];
      for (let i = 0; i < P.length; i++) {
        const p = P[i]; p.t += 1; if (p.t > p.life || p.y > H + 60) continue; live.push(p);
        if (p.k === 0) { p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.06; } else p.vx += Math.sin((p.t + (p.ph || 0) * 10) / 12) * 0.05;
        p.x += p.vx; p.y += p.vy;
        if (!free(p.x, p.y)) continue;
        ctx.globalAlpha = p.k === 0 ? Math.max(0, 1 - p.t / p.life) : 1; ctx.fillStyle = p.c; ctx.strokeStyle = p.c;
        if (p.k === 0) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, 6.3); ctx.fill(); } else if (p.k === 1) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t / 9); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); } else { ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 7; k++) { const yy = p.y - k * 9; ctx.lineTo(p.x + Math.sin((yy + p.ph * 20) / 14) * 7, yy); } ctx.stroke(); }
      }
      ctx.globalAlpha = 1; P = live;
      if (P.length || now < until) raf = requestAnimationFrame(frame);
    };
    window.addEventListener('resize', size);
    return {
      run(ms, c, r) { cols = c && c.length ? c : cols; rate = r || 2; until = Math.max(until, performance.now() + ms); if (!raf) raf = requestAnimationFrame(frame); },
      clear() { if (!P.length && !until) return; until = 0; P = []; ctx.clearRect(0, 0, W, H); }, // al pasar a otra cosa (ranking, carrera siguiente): sin papeles que sigan cayendo (consejo, 21 dic)
      stop() { until = 0; P = []; if (raf) cancelAnimationFrame(raf); raf = 0; window.removeEventListener('resize', size); if (cv.parentNode) cv.parentNode.removeChild(cv); },
    };
  };
  // El champán a los ganadores (Cote por Duet, 20 dic): fuegos artificiales, serpentinas y chaya, todo junto, en el podio de cada carrera y en el final
  const FUEGOS = '<button class="big" data-cr="fuegos">🍾 Champán: fuegos artificiales, serpentinas y chaya</button>';
  // el relato con cada equipo en su color (Cote, punto 38: «siempre que se nombre un equipo… en el color de su equipo»)
  const sayHTML = (st, t) => { let h = esc(t || ''); for (const x of (st && st.horses) || []) if (x.hname) h = h.split(esc(x.hname)).join(`<span class="gp-tc" style="color:${x.color}">${esc(x.hname)}</span>`); return h; };
  const setSay = (el, st, t) => { if (!el || el.getAttribute('data-t') === t) return false; el.setAttribute('data-t', t); el.innerHTML = sayHTML(st, t); return true; };
  const gpTeamCols = (st) => (st.last ? st.last.order.map((o) => o.color) : []);
  // El tablero del Grand Prix como la ilustración v8 que aprobó Cote (Code 0, 20 dic): «GRAND PRIX» grande, la vuelta con sus
  // segmentos, los equipos en filas ordenadas (puesto, equipo, piloto, apoyan, batería), una sola franja y el QR
  // La clasificación del Grand Prix (Cote por Code 0, 20 dic): los toques de cada piloto en 1 minuto; la barra, contra el que más lleva
  const cqN = (cq, h) => (cq && cq.c[h]) || 0;
  const cqPct = (cq, h) => { let m = 1; Object.keys(cq.c).forEach((k) => { if (cq.c[k] > m) m = cq.c[k]; }); return Math.round((100 * cqN(cq, h)) / m); };
  const cqLeft = (cq) => Math.max(0, Math.ceil(((cq.end || 0) - Date.now()) / 1000));
  // /gps ronda 5 (diseñador, punto 1): la parrilla del tablero es el mismo bloque torre (PARRILLA) · transmisión · QR de la
  // carrera (no la lista de antes ni la tarjeta de la pole encima): desde que se sabe la pole hasta la largada
  const gpsParr = (st) => !!(gpV() && st && st.phase === 'bets' && st.gp && st.gp.clas && st.gp.clas.order && gpTvFase(st) === 'parrilla');
  const gpTabOn = (st) => lastModo === 'gp' && (st.phase === 'bets' || st.phase === 'race') && st.horses.some((h) => !h.out);
  const gpTabOrder = (st) => {
    const alive = st.horses.filter((h) => !h.out); const rk = ranks(st); const cq = st.phase === 'bets' && st.clas ? st.clas : null;
    const gt = st.gp && st.gp.tab; // Grand Prix sin tap: el orden de la tabla única del servidor (práctica, vuelta lanzada y carrera)
    const k = (h) => (gt && st.phase === 'race' ? (gpRowOf(st, h.horse) || {}).pos || 99 : st.phase === 'race' ? rk[h.horse] || 99 : cq && !cq.done ? 1e6 - cqN(cq, h.horse) * 10 + h.horse / 10 : h.grid ? h.grid.pos : h.lar || 50 + h.horse);
    return alive.slice().sort((a, b) => k(a) - k(b));
  };
  const gpTabBat = (st, h) => { if (st.gp) return gpBatOf(st, h.horse); const cq = st.phase === 'bets' && st.clas && !st.clas.done ? st.clas : null; return cq ? cqPct(cq, h.horse) : st.phase === 'race' ? potPct(h) : 0; };
  const gpTabVal = (st, h) => { if (st.gp) return gpTabCell(st, h, gpTabOrder(st).findIndex((x) => x.horse === h.horse)); const cq = st.phase === 'bets' && st.clas && !st.clas.done ? st.clas : null; if (cq) return `${nf(cqN(cq, h.horse))} toques`; if (st.phase === 'race') return h.batOn ? 'TURBO' : `${Math.round(h.bat || 0)}%`; return h.grid && gridYa(st) ? `Larga ${h.grid.pos}.º` : ''; };
  const gpTabSegs = (v) => Array.from({ length: 10 }, (_, i) => `<u${i < Math.round(v / 10) ? ' class="on"' : ''}></u>`).join('');
  const gpTabLap = (st) => {
    const nv = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 1));
    if (gpV() && st.gp) { const car = gpTvFase(st) === 'carrera'; return { t: gpsEtapa(st), n: car ? Math.min(nv, gpLeadLap(st)) : 1, of: car ? nv : 1 }; } // /gps (Cote, 23 dic): la etapa real
    if (st.gp && st.gp.fase && st.gp.fase !== 'carrera') return { t: gpFaseTxt(st), n: 1, of: 1 }; // Grand Prix sin tap: práctica, vuelta lanzada, parrilla
    if (st.gp && st.phase === 'race') { const n = gpLeadLap(st); return { t: /^🏁/.test(lapTxt(st)) ? '¡Meta!' : gpFaseTxt(st), n, of: nv }; } /* «Vuelta X de 3», de la tabla única; al cruzar el 1.º, la bandera a cuadros y «¡Meta!» (como el GC) */
    if (st.phase === 'race') { const t = lapTxt(st).replace(/^🏁 /, ''); const n = /^Vuelta (\d+)/.test(t) ? Number(RegExp.$1) : nv; return { t, n, of: nv }; }
    return { t: raceName(st), n: st.race || 1, of: st.races || 3 };
  };
  const gpTabLapH = (st) => { const l = gpTabLap(st); return `<small data-gtlap${/Última/.test(l.t) ? ' class="ult"' : ''}>${/Meta/.test(l.t) ? '<i class="gp-cuadros" aria-hidden="true"></i>' : ''}${esc(l.t)}</small><i class="gpt-ls" data-gtls>${Array.from({ length: l.of }, (_, i) => `<u class="${i < l.n - 1 ? 'on' : i === l.n - 1 ? 'cur' : ''}"></u>`).join('')}</i>`; };
  const gpTabStrip = (st) => gpDesStrip(st) || esc(sayOf(st)) || '<b>🎮</b> La trivia de las 500 Millas en tu celular: las correctas cargan la batería <em>= Turbo</em>'; // Grand Prix sin tap: la franja de los desafíos (antes, «Toca tu celular»)
  // El cierre de la clasificación (Cote, punto 2: «cuando se sabe la pole, cambiar de escena con más color, celebrar al que
  // gana la pole»): 8 s con el auto, el equipo en su color, el piloto y sus toques; se va solo (animación CSS, sin esperar al servidor)
  const GP_POLE_MS = 8000;
  const gpPole = (st) => {
    if (window.__gps && document.querySelector('#cr.gp3dtv')) return ''; // /gps: con la transmisión, la pole va en la torre
    const G = st.gp || {}; const q = st.phase === 'bets' && G.pole && G.fase === 'parrilla' ? G.pole : null; const t = q ? snow() - q.at : GP_POLE_MS; if (!q || t >= GP_POLE_MS) return ''; // Grand Prix sin tap: la pole de la vuelta lanzada, con su tiempo
    const h = st.horses.find((x) => x.horse === q.horse); if (!h) return '';
    return `<div class="gp-pole" style="--c:${h.color};animation-delay:-${Math.max(0, Math.round(t))}ms" data-capa-libre>${gpAutoImg(h, 'gp-pole-car')}<small>Pole position</small><b>${gpTeamC(h)}</b><span>${[h.name !== h.hname ? esc(h.name) : '', q.t ? gpMs(q.t) : ''].filter(Boolean).join(' · ')}</span></div>`;
  };
  /* el número grande de la fila (Code 0, 22 dic): en la práctica y la vuelta lanzada, solo con tiempo hecho; sin tiempo, «—» al final */
  const gpTabNum = (st, h, i) => { const f = gpF(st).fase; if (st.gp && (f === 'practica' || f === 'clas')) { const r = gpRowOf(st, h.horse); const ok = r && (f === 'clas' ? r.st === 'listo' : r.best > 0); return ok ? String(i + 1) : '—'; } return String(i + 1); };
  /* las barritas son la batería del público: en la vuelta lanzada y la parrilla no se usan (no significan nada), y donde salen llevan su rótulo */
  const gpNoBat = (st) => { const f = gpF(st).fase; return !!st.gp && (f === 'clas' || f === 'parrilla'); };
  const gpTabHTML = (st) => {
    const left = st.phase === 'bets' && st.betsUntil ? secsLeft(st.betsUntil) : null;
    const rows = gpTabOrder(st).map((h, i) => { const v = gpTabBat(st, h); return `<li class="gpt-r${h.batOn && st.phase === 'race' ? ' tb' : ''}" style="--c:${h.color}" data-card="${h.horse}"><i class="gpt-p">${gpTabNum(st, h, i)}</i><div class="gpt-n"><b data-fit>${esc(h.hname)}</b><small data-fit>${esc(h.name)} · <span data-gtsup="${h.horse}">${apoyaTxt(st.phase === 'race' ? h.sup : h.nb).toLowerCase()}</span></small></div><i class="gpt-b" data-gtb="${h.horse}">${gpTabSegs(v)}</i><em data-gtv="${h.horse}">${gpTabVal(st, h)}</em></li>`; }).join('');
    return `<div class="gpt${gpNoBat(st) ? ' nobat' : ''}"><div class="gpt-hd"><b class="gpt-t">Las 500 Millas</b><div class="gpt-lap">${gpTabLapH(st)}</div>${left != null ? `<p class="cr-clock" data-crclock>${mmss(left)}</p>` : ''}</div>
      <div class="gpt-bd"><ol class="gpt-rows n${gpTabOrder(st).length}">${rows}</ol><div class="gpt-qr">${qr(joinUrl())}<p>Escanea el código QR con tu celular</p></div></div>
      <p class="gpt-st" data-gtst>${gpTabStrip(st)}</p>${gpPole(st)}</div>`;
  };
  const gpTabPatch = (inf, st) => {
    for (const h of st.horses) {
      const b = inf.querySelector(`[data-gtb="${h.horse}"]`); if (b) { const s = gpTabSegs(gpTabBat(st, h)); if (b.dataset.s !== s) { b.dataset.s = s; b.innerHTML = s; } }
      const v = inf.querySelector(`[data-gtv="${h.horse}"]`); const vt = gpTabVal(st, h); if (v && v._vt !== vt) { v._vt = vt; v.innerHTML = vt; } // puede traer «en vuelta» con el reloj chico
      const sp = inf.querySelector(`[data-gtsup="${h.horse}"]`); const st2 = apoyaTxt(st.phase === 'race' ? h.sup : h.nb).toLowerCase(); if (sp && sp.textContent !== st2) sp.textContent = st2;
      const r = inf.querySelector(`[data-card="${h.horse}"]`); if (r) r.classList.toggle('tb', st.phase === 'race' && !!h.batOn);
    }
    const lp = inf.querySelector('.gpt-lap'); const lh = gpTabLapH(st); if (lp && lp.dataset.h !== lh) { lp.dataset.h = lh; lp.innerHTML = lh; }
    if (st.phase === 'race') gpTabMove(inf, st);
    gpTabOrder(st).forEach((h, i) => { const p = inf.querySelector(`[data-card="${h.horse}"] .gpt-p`); const t = gpTabNum(st, h, i); if (p && p.textContent !== t) p.textContent = t; });
    { const tb = inf.querySelector('.gpt'); if (tb) tb.classList.toggle('nobat', gpNoBat(st)); } // la lista sigue el orden real de la carrera, con animación y «X pasa a Y»
    const pasa = inf._gpPasa && Date.now() - inf._gpPasa.at < 2000 ? inf._gpPasa : null;
    const sr = inf.querySelector('[data-gtst]'); const sh = pasa ? pasa.h : gpTabStrip(st); if (sr && sr.dataset.h !== sh) { sr.dataset.h = sh; sr.innerHTML = sh; sr.classList.toggle('pasa', !!pasa); }
  };
  // El adelantamiento en la tele (consejo, 21 dic: «la tele reordena la lista en vivo por posición real con animación y
  // muestra "HUGO pasa a DANI" 2 s, en el mismo segundo que la cabina»): el orden es el del servidor (h.pos); las filas se
  // deslizan a su lugar nuevo (FLIP), la que sube con flecha verde y destello, y la franja dice quién pasó a quién
  // GP PASA (Code 0, 22 dic: «que no se repitan en ráfaga»): un aviso «X pasa a Y» como máximo cada GP_PASA_MS por cada par
  // de autos, aunque se pasen y se repasen varias veces seguidas (lo prueba test/api/gp-simulacion.test.js)
  const GP_PASA_MS = 5000;
  const gpPasaOk = (mem, a, b, now) => { const k = a < b ? `${a}-${b}` : `${b}-${a}`; if (mem[k] != null && now - mem[k] < GP_PASA_MS) return false; mem[k] = now; return true; };
  // FIN GP PASA
  const gpTabMove = (inf, st) => {
    const ol = inf.querySelector('.gpt-rows'); if (!ol) return;
    const ord = gpTabOrder(st).map((h) => h.horse); const prev = inf._gpOrd; inf._gpOrd = ord;
    const rows = ord.map((h) => ol.querySelector(`[data-card="${h}"]`)); if (rows.some((r) => !r)) return;
    const same = rows.every((r, i) => ol.children[i] === r); if (same) return;
    const r0 = new Map(rows.map((r) => [r, r.getBoundingClientRect().top]));
    rows.forEach((r) => ol.appendChild(r));
    rows.forEach((r) => { const dy = r0.get(r) - r.getBoundingClientRect().top; if (!dy) return; r.style.transition = 'none'; r.style.transform = `translateY(${dy}px)`; void r.offsetWidth; r.style.transition = 'transform .6s cubic-bezier(.2,.8,.2,1)'; r.style.transform = ''; });
    if (!prev || prev.length !== ord.length || gpF(st).fase !== 'carrera') return; // «X pasa a Y» solo en la carrera (en la práctica y la vuelta lanzada son fantasmas)
    const up = ord.find((h, i) => prev.indexOf(h) > i); if (up == null) return;
    const i1 = ord.indexOf(up); const passed = ord.slice(i1 + 1).find((h) => prev.indexOf(h) < prev.indexOf(up));
    const ru = ol.querySelector(`[data-card="${up}"]`); if (ru) { ru.classList.remove('sube'); void ru.offsetWidth; ru.classList.add('sube'); setTimeout(() => ru.classList.remove('sube'), 2000); }
    const a = st.horses.find((h) => h.horse === up); const b = st.horses.find((h) => h.horse === passed);
    if (a && b && gpPasaOk(inf._gpPasaMem || (inf._gpPasaMem = {}), up, passed, Date.now())) inf._gpPasa = { at: Date.now(), h: `<span class="gp-tc" style="color:${a.color}">${esc(soloNombre(a.name))}</span> pasa a <span class="gp-tc" style="color:${b.color}">${esc(soloNombre(b.name))}</span>` };
  };
  views.carreraFull = async () => {
    app.innerHTML = '<div id="cr"><div class="cr-in"></div><div class="cr-count" data-count></div><div data-elim></div></div>';
    document.body.classList.add('cr-on');
    const box = $('#cr'); const inf = box.querySelector('.cr-in');
    const hip = hippodrome(box, 'full', (g) => { setInfield(inf, g); fitBox(inf); keepQR(box, g); });
    const qrT = setInterval(() => keepQR(box, hip.geo()), 700);
    let shell = ''; let st0 = null; let saidAt = 0; let elimKey = '';
    const snd = crSound(() => box._crCars, () => (box._crEst && box._crEst.cam === 'abordo' ? box._crEst.abordo : null)); box._crSnd = snd;
    const gpo = { set() {}, stop() {} }; /* sin la ventana «A bordo» en la tele (Cote por Code 0, 20 dic: «Ya, dejémoslo sin onboard»); antes gpOnboard(box) */ const fx = gpFx(box, () => []); let fxAt = -1;
    const paint = (st) => {
      st0 = st; hip.set(st); snd.set(st); gpo.set(st);
      if (fxAt < 0) fxAt = st.fx || 0; else if ((st.fx || 0) > fxAt) { fxAt = st.fx; if (gpFxOk(st)) fx.run(7000, gpTeamCols(st), 3); } // «🎆 Fuegos artificiales» del animador
      if (!gpFxOk(st)) fx.clear(); // /gps (Cote, 23 dic: chaya y serpentinas sobre la pista en la parrilla y en carrera): solo en el podio; al pasar a otra carrera, se borran al tiro
      box.className = `th-${st.venue} ph-${st.phase}${gpNoPista(st) ? ' cr-nopista' : ''}${box.classList.contains('gp3dtv') ? ' gp3dtv' : ''}`; // Grand Prix: entre carreras la pista sale (decisión 8 de Cote)
      document.body.classList.toggle('cr-nopista-on', gpV() && gpNoPista(st)); document.body.classList.toggle('cr-lobby-on', st.phase === 'lobby'); // (en vivo, 26 dic: el logo del local, en la esquina mientras lo de adentro usa la pantalla)
      const rk = ranks(st);
      const left = st.phase === 'bets' && st.betsUntil ? secsLeft(st.betsUntil) : inscLeft(st); crRoll(st);
      const lobby = st.phase === 'lobby';
      const sub = inscSub(st) ? inscSub(st) : lobby ? 'Así se juega' : st.race ? `${raceName(st)}${(st.phase === 'bets' || st.phase === 'race') && rowTxt(st.row) ? ` · ${rowTxt(st.row)} puntos` : ''}` : 'Elegimos a los pilotos';
      const lapH = `${circTxt(st) ? ` · ${esc(circTxt(st))}` : ''}${st.phase === 'race' ? ` · <span data-lap>${esc(lapTxt(st))}</span>` : ''}`;
      const head = `<div class="cr-hd"><div class="cr-ttl"><b>${nm()}${gpTit()}</b><small>${gpV() && st.gp && st.phase !== 'lobby' /* (en vivo, 26 dic: antes de abrir, «Así se juega» / «Elegimos a los pilotos», no «GRAND PRIX» dos veces) */ ? `<span data-lap>${esc(gpsEtapa(st))}</span>` /* /gps (Cote, 23 dic): la etapa real, nunca «La carrera» en la clasificación */ : `${esc(sub)}${lapH}${inscLeft(st) != null ? ` · <span data-crclock>${mmss(inscLeft(st))}</span>` : ''}`}</small></div>
        ${st.horses.length && st.phase !== 'done' ? `<p class="cr-pot"><span><b data-pot>${nf(peopleOf(st))}</b> apoyando</span></p>` : ''}${left != null && !lobby ? `<p class="cr-clock" data-crclock>${mmss(left)}</p>` : ''}${lobby ? qrBox() : ''}</div>`; // en la lámina, el QR arriba a la derecha (Cote, 13 dic)
      let over = '';
      if (st.rstep && st.last && (st.phase === 'result' || st.reveal === 'podio')) over = gpResHTML(st); // Grand Prix: fijo hasta el paso del animador
      else if (st.phase === 'result' && st.last) { // solo quién gana y quién queda fuera, grande (Cote, 19 dic: «La gente está de lejos. O sea, no, eso no lo va a leer nadie»; antes, en letra chica, los puntos de cada público y los 5 primeros)
        const w = st.last.order[0]; const xo = st.last.out != null && !st.last.final ? st.last.order.find((o) => o.horse === st.last.out) : null;
        over = `<div class="cr-res cr-res2${xo ? '' : ' uno'}"><div class="cr-card win" style="--c:${w.color}"><small>Gana</small><b>${esc(w.hname)}</b><span>${esc(w.name)}</span></div>${xo ? `<div class="cr-card fuera" style="--c:${xo.color}"><small>Queda fuera</small><b>${esc(xo.hname)}</b><span>${esc(xo.name)}</span></div>` : ''}</div>`; } else if (st.phase === 'done' && st.champion) over = towerOn(st) ? '<div class="cr-twsp"></div>' : doneHTML(st, false); // la final del público corriendo: la torre a la izquierda y el centro libre
      if (window.__gps) document.body.classList.toggle('gps-podon', /gps-pod/.test(over || '')); // /gps (consejo, 22 dic): en el podio, el título alineado con su línea (ronda 5, sistemas Y1: después de toda la cadena if / else if)
      const alive = st.horses.filter((h) => !h.out); // el eliminado ya no sale (Cote: «hay que quitar al jugador que ya no está»)
      const cards = alive.length && !over && !lobby ? `<div class="cr-riders n${alive.length}">${alive.map((h) => cardHTML(st, h, rk[h.horse], false)).join('')}</div>` : '';
      const how = lobby ? lamina(st.horses.length) : ''; // en la presentación va sola, sin las tarjetas debajo: así se lee de lejos (consejo, 20 dic: con las tarjetas quedaba en unos 5 px)
      const gpt = !over && gpTabOn(st);
      box.classList.toggle('gpt-on', gpt); document.body.classList.toggle('gpt-on', gpt); // el logo del local no se monta sobre la franja
      const html = gpt ? gpTabHTML(st) : `${head}<div class="cr-mid">${how}${cards}${over}</div><div class="cr-ft"><p class="cr-say" data-say data-t="${esc(sayOf(st))}">${sayHTML(st, sayOf(st))}</p>${lobby ? '' : qrBox()}</div>`;
      const key = `${crRolling(st) ? 'roll:' : ''}${inscOn(st) ? `i${st.insc.open}${st.insc.n}` : ''}${gpt ? `gpt${st.phase === 'race' ? gpTabOrder(st).length : gpTabOrder(st).map((h) => h.horse).join('')}${left != null}${st.betsOpen}` : ''}${st.phase}:${st.race}:${left != null}:${st.horses.map((h) => `${h.name}${h.out}${h.turbo}${st.run && st.run.last === h.horse}${st.phase === 'bets' || st.phase === 'lobby' ? `${h.nb}${h.lar || ''}` : ''}`).join()}:${st.clas ? `${st.clas.done}${st.clas.order.join('')}` : ''}:${over}`;
      if (gpt) {
        if (key !== shell) { shell = key; inf.innerHTML = html; inf._gpOrd = null; fitAll(inf); }
        gpTabPatch(inf, st);
        const c = inf.querySelector('[data-crclock]'); if (c && left != null && c.textContent !== mmss(left)) c.textContent = mmss(left);
      } else if (key !== shell) { shell = key; inf.innerHTML = html; patchTb(inf, st, 5); fitNames(inf); fitSay(inf.querySelector('[data-say]')); fitAll(inf.querySelector('.gpq')); /* el podio de carrera: el nombre completo, más chico si no cabe */ fitBox(inf); fitHow(inf); fitRiders(inf); } else {
        patchCards(inf, st); patchTb(inf, st, 5);
        const s = inf.querySelector('[data-say]'); const sv = sayOf(st); if (setSay(s, st, sv)) fitSay(s);
        const c = inf.querySelector('[data-crclock]'); if (c && left != null && c.textContent !== mmss(left)) c.textContent = mmss(left);
        const p = inf.querySelector('[data-pot]'); if (p && p.textContent !== nf(peopleOf(st))) p.textContent = nf(peopleOf(st));
        const lp = inf.querySelector('[data-lap]'); if (lp && lp.textContent !== gpsLapTxt(st)) lp.textContent = gpsLapTxt(st);
      }
      { const pz = box.querySelector('.gp-pasos-tv'); const on = gpPasosOn(st); if (on && !pz) box.insertAdjacentHTML('beforeend', gpPasosHTML('gp-pasos-tv')); else if (!on && pz) pz.parentNode.removeChild(pz); } // los pasos del celular antes de la práctica (Cote, 27 dic)
      patchTower(box, st);
      if (st.phase === 'race' && st.run && st.run.say && st.run.say.at !== saidAt && snow() > st.run.start + 500) { saidAt = st.run.say.at; if (/Turbo|barra/.test(st.run.say.text) && !gpV()) sfx.play('chime'); } // (Las 500 Millas: el tablero toca el semáforo y los motores, Cote 27 dic; este aviso no, y el GC nunca)
      const wk = st.phase === 'result' || st.phase === 'done' ? `${st.gen}:${st.race}:${st.reveal === 'publico'}` : '';
      elimShow(box, st, !gpV());
    };
    const stopCount = countdown(() => st0, box.querySelector('[data-count]'), true); // el semáforo también suena en Las 500 Millas (Cote, 27 dic: «Semáforo, motores…»); mudo con ?mudo=1 o de pie (sfx no se activa)
    const stopElim = elimTimer(box, () => st0);
    // El «tururín» de cada pregunta de la trivia también en el tablero, por los parlantes (Cote por Duet, 27 dic: «No, eso tiene
    // que sonar en el tablero.» «Para que suene por los parlantes.»): la única excepción a «el tablero no suena» (22 dic).
    // Suena cuando sale la pregunta (gp-trivia.js, window.GPTururin); si el navegador no deja sonar, no pasa nada
    // (consejo, 27 dic) no con ?mudo=1 ni con la pantalla de pie (el tablero vertical), como el resto del sonido (app.js): así no suena doble
    const turMudo = new URLSearchParams(location.search).has('mudo') || innerHeight > innerWidth;
    let turN = ''; const turT = setInterval(() => {
      const d = st0 && st0.gp && st0.gp.des; if (turMudo || !d || d.tipo !== 'trivia' || !window.GPTururin) return;
      const k = `${st0.gen}:${d.n}:${d.at}`; const t = snow() - d.at; if (k === turN || t < 0) return;
      turN = k; if (t < 1500) window.GPTururin.play();
    }, 150);
    const stop = follow(paint);
    return () => { stop(); stopCount(); stopElim(); clearInterval(turT); hip.stop(); clearInterval(qrT); snd.stop(); gpo.stop(); fx.stop(); document.body.classList.remove('cr-on', 'cr-tw', 'cr-tw2', 'gpt-on', 'gp-tvfull-on'); };
  };

  // ---------- GC de OBS: la pista alrededor y el centro libre para la cámara ----------
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  // una línea: si no cabe, se achica la letra (los nombres nunca se cortan)
  const fitLine = (el) => {
    el.style.fontSize = '';
    if (el.dataset.lines) { // en 2 líneas como máximo: se achica hasta caber (el relato del GC; consejo, 20 dic: en una línea quedaba diminuto)
      const n = Number(el.dataset.lines) || 2;
      for (let i = 0; i < 14; i += 1) { const fs = parseFloat(getComputedStyle(el).fontSize); const lh = parseFloat(getComputedStyle(el).lineHeight) || fs * 1.05; if (el.scrollHeight <= lh * n + 2 || fs <= 12) break; el.style.fontSize = `${Math.max(12, fs * 0.92)}px`; }
      return;
    }
    if (el.clientWidth < 10 || el.scrollWidth <= el.clientWidth + 1) return;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    el.style.fontSize = `${Math.max(7, Math.floor(fs * (el.clientWidth / el.scrollWidth)))}px`;
  };
  // el rectángulo del ganador limpio (consejo, 20 dic): los logos y «apoyando» que queden dentro se ocultan mientras está
  const gpHlLibre = (box, card) => {
    const hl = card.querySelector('.gpf-hl'); const r = hl ? hl.getBoundingClientRect() : null;
    const els = [document.getElementById('venue-mark')].concat([].slice.call(box.querySelectorAll('.crg-pot, .crg-tag, .cr-qr')));
    els.forEach((el) => { if (el && el.dataset.gpfOff) { el.style.visibility = ''; delete el.dataset.gpfOff; } });
    if (r) els.forEach((el) => { if (!el) return; const q = el.getBoundingClientRect(); if (q.width > 0 && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) { el.style.visibility = 'hidden'; el.dataset.gpfOff = '1'; } });
  };
  const fitAll = (root) => { if (root) root.querySelectorAll('[data-fit]').forEach(fitLine); };
  // GC del Grand Prix con el diseño que aprobó Cote (escenas 1, 2 y 8 de su página, 20 dic): sin pista, rótulos abajo y
  // la cara del animador libre al centro
  const gpScene1 = (st) => `<div class="gps1"><p class="gps-k">${inscOn(st) && st.insc.open ? `Inscripciones abiertas · <span data-crclock>${mmss(inscLeft(st) || 0)}</span> · ${esc(GP_INSC.pantalla)}` : inscOn(st) ? esc(inscSub(st)) : 'Nuevo juego'}</p><b class="gps-t">Las 500 Millas<i class="gps-flag"></i></b><span>5 pilotos. <b>Gana el primero que cruza la meta.</b> El último queda fuera.</span></div>
    <div class="gps1-qr">${qr(joinUrl())}<p><b>Escanea el código QR con tu celular</b><small>La Sala te asigna un equipo: apoya a su piloto y suma puntos.</small></p></div>`;
  const gpScene2 = (st) => {
    const cq = st.phase === 'bets' && st.clas ? st.clas : null;
    const alive = gpTabOrder(st); // en orden: la clasificación o la grilla (Code 0, 20 dic)
    const sub = cq && !cq.done ? (cq.live ? `Clasificación · ${cqLeft(cq)} s` : 'Clasificación · 1 minuto') : st.race ? raceName(st) : 'La Sala te asigna equipo';
    return `${gpPole(st)}<div class="gps2">${qr(joinUrl())}<div class="gps2-t"><b>Las 500 Millas<i class="gps-flag"></i></b><small>${esc(sub)}</small></div><p class="gps2-n"><b data-pot>${nf(peopleOf(st))}</b><small>apoyando</small></p></div><p class="gps2-qrt">Escanea el código QR con tu celular</p>
      <div class="gps2-row n${alive.length}">${alive.map((h) => { const cp = cq && cq.done ? cq.order.indexOf(h.horse) + 1 : 0;
        return `<div class="gps2-c" style="--c:${h.color}"><small>${esc(h.hname)}</small><b data-fit>${esc(h.name)}</b>${cq ? `<span>${cp ? `Larga ${cp}.º · ` : ''}<b data-cqb="${h.horse}">${nf(cqN(cq, h.horse))}</b> toques</span><i class="gps2-bat"><i data-cqbar="${h.horse}" style="width:${cqPct(cq, h.horse)}%"></i></i>` : `<span>${apoyaTxt(h.nb)}${h.grid && !(st.clas && !st.clas.done) && gridYa(st) ? ` · larga ${h.grid.pos}.º por ${h.grid.fila === 'afuera' ? 'fuera' : 'dentro'}` : ''}</span>`}</div>`; }).join('')}</div>`;
  };
  const gpScene8 = (st) => `<div class="cgl-c gps8"><i class="gps8-cup" aria-hidden="true">🏆</i><div><small>Premio del público · Las 500 Millas</small><b data-fit>${esc(st.best.name)}</b><span data-fit><em>${nf(st.best.pts)} puntos</em>${st.best.place ? ` · ${esc(st.best.place)}` : ''}${st.best.why ? ` · ${esc(gpTxt(st.best.why))}` : ''}</span></div></div>`;
  const gc5 = (st) => !!(st && st.cfg && st.cfg.modo === 'gp'); // el GC de Las 500 Millas: la pista siempre, títulos arriba y los equipos fijos abajo (Cote, 27 dic)
  const inscN = (st) => `${nf(st.insc.n)} ${st.insc.n === 1 ? 'inscrito' : 'inscritos'}`; // «12 inscritos» del aviso del GC
  views.carreraGC = async () => {
    document.body.classList.add('obs', 'gc-screen', 'cr-on');
    app.innerHTML = '<div id="crg"><div class="cr-in"></div><div class="crg-low" data-cgl></div><div class="cr-count" data-count></div></div>';
    const box = $('#crg'); const inf = box.querySelector('.cr-in');
    const hip = hippodrome(box, 'gc', (g) => { setInfield(inf, g); keepQR(box, g); });
    const qrT = setInterval(() => keepQR(box, hip.geo()), 700);
    let shell = ''; let st0 = null; let cardKey = ''; const card = box.querySelector('[data-cgl]');
    // Los sonidos del tablero también en el GC (Cote, 1 ene: «Necesitamos que el GC también pueda tener el sonido de los juegos
    // que aparecen en el tablero»): motores, curvas, frenadas y choques (crSound), el semáforo (countdown), el error con el
    // eliminado, la campanita del turbo y el «tururín» de la trivia. Suenan si el GC tiene su sonido encendido (sfx, app.js)
    const snd = crSound(() => box._crCars, () => null); box._crSnd = snd;
    let elimK = null; let saidAt = 0;
    const gcSonidos = (st) => {
      const p = st.rstep ? null : rpodOf(st); const o = p || st.rstep ? null : elimOf(st); // como elimShow del tablero
      const k = p ? `p${st.gen}:${p.race}` : o ? `e${st.gen}:${st.last.race}` : '';
      if (k !== elimK) { const fresh = k && elimK !== null; elimK = k; if (fresh && o && !gpV()) sfx.play('miss'); }
      if (st.phase === 'race' && st.run && st.run.say && st.run.say.at !== saidAt && snow() > st.run.start + 500) { saidAt = st.run.say.at; if (/Turbo|barra/.test(st.run.say.text) && !gpV()) sfx.play('chime'); }
    };
    // Los letreros no tapan las caras (Cote, 14 dic): el podio de cada carrera, el eliminado, el podio final y los ganadores
    // van abajo, en el lugar de los mini GC de los pilotos (los mismos de la franja del 13 dic), nunca al centro
    const cardHTMLOf = (st) => {
      // GC de Las 500 Millas (Cote, 27 dic: «La pista tiene que estar todo el rato»; «En su GC tiene que aparecer esto, pero más
      // pequeño»): el resultado y el podio van en la tarjeta de cada equipo, en su lugar fijo de abajo; nada al centro
      if (gc5(st) && (st.phase === 'result' || (st.phase === 'done' && st.reveal === 'podio'))) return '';
      if (st.rstep && st.last && (st.phase === 'result' || st.reveal === 'podio')) return gpGcHTML(st); // Grand Prix: un GC por piloto en su asiento, fijo hasta el paso del animador
      const rp = rpodOf(st); const el = rp ? null : elimOf(st);
      const gn = (x, n) => (rp ? `<em class="cgl-gana" data-fit>${ganaHTML(st, rp, x, n - 1)}</em>` : ''); // puntos y estrellas de cada equipo, igual que en la tele (consejo, 20 dic)
      const who = (x, n) => (x ? `<div class="cgl-st p${n}" style="--c:${x.color}"><div class="cgl-who"><small data-fit>${esc(x.hname)}</small><b data-fit>${esc(x.name)}</b>${gn(x, n)}</div><i>${n}</i></div>` : '<div class="cgl-st empty"></div>');
      if (rp) {
        const o = rp.order; const f = o[3];
        return `<div class="cgl-c cgl-rpod" style="--c:${(o[0] || {}).color || '#f4bf5a'}"><small>${esc(raceName(st, rp.race))} · Podio</small><div class="cgl-steps">${who(o[1], 2)}${who(o[0], 1)}${who(o[2], 3)}${f ? `<div class="cgl-st p4" style="--c:${f.color}"><div class="cgl-who"><small data-fit>4.º · ${esc(f.hname)}</small><b data-fit>${esc(f.name)}</b>${gn(f, 4)}</div></div>` : ''}</div></div>`;
      }
      if (el) return `<div class="cgl-c cgl-elim" style="--c:${el.color}"><div class="cgl-lbl"><small>${esc(raceName(st, st.last.race))} · llegó último</small><p>Queda eliminado</p></div><div class="cgl-big"><small data-fit>${esc(el.hname)}</small><b data-fit>${esc(el.name)}</b>${el.place ? `<span data-fit>${esc(el.place)}</span>` : ''}<em class="cgl-gana" data-fit>${ganaHTML(st, st.last, el, st.last.order.indexOf(el))}</em></div></div>`;
      if (st.phase !== 'done' || (st.reveal === 'tb' && st.tb)) return '';
      if (st.reveal === 'podio' && (st.podium || []).length) {
        const by = (n) => (st.podium || []).find((x) => x.pos === n);
        const L = st.last; const nose = L && L.final && (L.nose != null ? L.nose : L.order && L.order[1] && L.order[0].d - L.order[1].d < (st.meta || 400) * 0.02); // desde el 19 dic lo dice el servidor (la hora en que cruzó cada uno)
        return `<div class="cgl-c cgl-podio">${CUP}<div class="cgl-pd"><small>${nose ? '¡Por una nariz! · ' : ''}Campeón de ${nm()}</small><div class="cgl-steps">${who(by(2), 2)}${who(by(1), 1)}${who(by(3), 3)}</div></div></div>`;
      }
      // el ganador del público con su propio GC (Cote, 13 dic): solo él; el campeón se retira
      if (st.best && lastModo === 'gp') return gpScene8(st);
      if (st.best) return `<div class="cgl-c crg-best"><small>Ganador del público · ${nm()}</small><b data-fit>${esc(st.best.name)}</b><span data-fit>${nf(st.best.pts)} puntos${st.best.place ? ` · ${esc(st.best.place)}` : ''}</span>${st.best.why ? `<p data-fit>${esc(gpTxt(st.best.why))}</p>` : ''}</div>`;
      if (st.champion) return `<div class="cgl-c crg-best" style="--c:${st.champion.color}"><small>Campeón ${delNm()} · ${esc(st.champion.hname)}</small><b data-fit>${esc(st.champion.name)}</b><span data-fit>${st.champion.place ? esc(st.champion.place) : `con ${esc(st.champion.hname)}`}</span></div>`;
      return '';
    };
    const fx = gpFx(box, () => { const r = []; card.querySelectorAll('.gpf-hl,.gpf-gc').forEach((e) => { const q = e.getBoundingClientRect(); if (q.width) r.push(q); }); if (gpV()) inf.querySelectorAll('.cr-qr,.crg-tag').forEach((e) => { const q = e.getBoundingClientRect(); if (q.width) r.push(q); }); return r; }); let fxAt = -1;
    const paintCard = (st) => {
      if (fxAt < 0) fxAt = st.fx || 0; else if ((st.fx || 0) > fxAt) { fxAt = st.fx; if (gpFxOk(st)) fx.run(7000, gpTeamCols(st), 4); } // «🎆 Fuegos artificiales» del animador
      if (!gpFxOk(st)) fx.clear(); // /gps (Cote, 23 dic): en la parrilla y en carrera, nada
      else if (st.rstep === 'podio' && st.last && (st.phase === 'result' || st.reveal === 'podio')) { const w = st.last.order[0]; fx.run(1500, [w.color, '#f4bf5a', '#ffffff'], 1.5); } else if (!(st.fx && Date.now() - st.fx < 7000)) fx.clear(); // mientras se ve el ganador: chaya, serpentinas y fuegos de su color
      const h = cardHTMLOf(st); if (h === cardKey) return;
      cardKey = h; card.innerHTML = h; box.classList.toggle('card-on', !!h); box.classList.toggle('gpf-on', h.indexOf('class="gpf') >= 0); fitAll(card); gpHlLibre(box, card);
    };
    const paint = (st) => {
      st0 = st; hip.set(st); snd.set(st); gcSonidos(st);
      box.className = `th-${st.venue} on ph-${st.phase}${cardKey ? ' card-on' : ''}${gpNoPista(st) && !gc5(st) ? ' cr-nopista' : ''}${gc5(st) ? ' gc5' : ''}${st.cfg && st.cfg.modo === 'gp' ? ' gpm' : ''}${box.classList.contains('gp3dtv') ? ' gp3dtv' : ''}`; // Grand Prix: entre carreras la pista sale y queda el GC (decisión 8 de Cote)
      const rk = ranks(st);
      let banner = '';
      if ((st.phase === 'done' || st.rstep) && cardHTMLOf(st)) banner = ''; // Grand Prix: el resultado va solo en los GC de los pilotos (sin información duplicada)
      else if (st.phase === 'result' && st.last) { const w = st.last.order[0]; banner = `<div class="crg-ban" style="--c:${w.color}"><small>${esc(raceName(st, st.last.race))} · gana</small><b>${esc(w.hname)} · ${esc(w.name)}</b><span>${esc(resultShort(st))}</span></div>`; } else if (st.phase === 'done' && st.champion && st.reveal !== 'publico') banner = towerOn(st) ? '' : doneHTML(st, true);
      // El ganador del público con su propio GC (Cote, 13 dic: en Frida seguía el campeón en grande y el ganador del público en
      // letra chica, tapando a la persona): solo él, en grande y abajo; el campeón se retira
      else if (st.phase === 'done' && st.best) banner = `<div class="crg-ban crg-best"><small>Ganador del público · ${nm()}</small><b>${esc(st.best.name)}</b><span>${nf(st.best.pts)} puntos${st.best.place ? ` · ${esc(st.best.place)}` : ''}</span>${st.best.why ? `<p>${esc(gpTxt(st.best.why))}</p>` : ''}</div>`;
      else if (st.phase === 'done' && st.champion) banner = `<div class="crg-ban crg-best" style="--c:${st.champion.color}"><small>Campeón ${delNm()} · ${esc(st.champion.hname)}</small><b>${esc(st.champion.name)}</b><span>${st.champion.place ? esc(st.champion.place) : `con ${esc(st.champion.hname)}`}</span></div>`;
      else if (inscOn(st) && st.insc.open) banner = `<div class="crg-ban"><small>Inscripciones abiertas · <span data-crclock>${mmss(inscLeft(st) || 0)}</span></small><b>${esc(GP_INSC.titulo())} ${esc(GP_INSC.pantalla)}</b><span data-crinsc>${inscN(st)}</span></div>`;
      else if (st.phase === 'lobby' && !st.horses.length) banner = '<div class="crg-ban"><small>Prepárate</small><b>Escanea el QR: elige a qué piloto apoyas y suma puntos</b><span>5 pilotos · gana el primero que llega a la meta · el último queda fuera</span></div>';
      if (gc5(st) && (st.phase === 'result' || (st.phase === 'done' && st.reveal === 'podio'))) banner = ''; // (Las 500 Millas: el resultado ya está en las tarjetas)
      const left = st.phase === 'bets' && st.betsUntil ? secsLeft(st.betsUntil) : inscLeft(st); crRoll(st);
      const top = `<div class="crg-top"><div class="crg-tag"><b>${nm()}${gpTit()}</b><small>${gpV() && st.gp && st.phase !== 'lobby' /* (en vivo, 26 dic: antes de abrir, «Así se juega» / «Elegimos a los pilotos», no «GRAND PRIX» dos veces) */ ? `<span data-lap>${esc(gpsEtapa(st))}</span>` /* /gps (Cote, 23 dic): la etapa real */ : `${gpPrev(st) ? '' : `${st.race ? esc(raceName(st)) : 'Nuevo juego'}${st.phase === 'race' ? ' · ' : ''}`}${st.phase === 'race' ? `<span data-lap>${esc(lapTxt(st))}</span>` : ''}`}</small></div>
        <p class="crg-say" data-say data-fit${window.__gps ? '' : ' data-lines="2"'} data-t="${esc(sayOf(st))}">${sayHTML(st, sayOf(st))}</p>${st.horses.length && st.phase !== 'done' ? `<p class="crg-pot"><b data-pot>${nf(peopleOf(st))}</b> apoyando${left != null ? ` · <span data-crclock>${mmss(left)}</span>` : ''}</p>` : ''}</div>`;
      const alive = st.horses.filter((h) => !h.out); // el eliminado ya no sale
      // Las 500 Millas (Cote, 27 dic: «los GC tienen que ser fijos siempre en el mismo lugar. Porque las personas van a estar sentadas y la
      // cámara está fija»): los 5 equipos siempre, en el orden de sus asientos y del mismo ancho; el que queda fuera, apagado en su lugar
      // (Cote, 27 dic, 12:14: «cuando vayan desapareciendo, simplemente tienen que salir… se mantiene el mismo ancho, pero los GCs quedan
      // un poquito más grandes»): el eliminado sale y los que quedan se estiran a todo el ancho, en el mismo orden de los asientos
      const seat = gc5(st) ? st.horses.filter((h) => !h.out) : alive;
      const podGc = gc5(st) && st.phase === 'done' && st.reveal === 'podio' && st.last && st.last.final && !window.__gps; // el podio final de Las 500 Millas: el podio de carrera, abajo en el lugar de las tarjetas (Cote, 27 dic)
      const cards = podGc ? gpPodioHTML(st.last.order.slice(0, 3), 'gc') : seat.length && (st.phase !== 'done' || gc5(st)) ? `<div class="cr-riders n${seat.length}">${seat.map((h) => cardHTML(st, h, rk[h.horse], true, gc5(st))).join('')}</div>` : '';
      const gpS = !gc5(st) && lastModo === 'gp' && (st.phase === 'lobby' || st.phase === 'bets') && !(window.__gps && st.horses.length); // /gps (consejo, 22 dic): la parrilla con el mismo título y las mismas tarjetas que la carrera // escenas 1 y 2 del GC aprobado; con la pista, dentro del cuadro de la cámara (Code 0, 20 dic: las tarjetas se salían sobre la pista)
      box.classList.toggle('gps-in', gpS && !gpNoPista(st) && st.phase === 'bets');
      document.body.classList.toggle('crg-nopista-on', gpNoPista(st) && !gc5(st)); // sin la pista, los logos del local en su esquina, como en el GC de los otros juegos (Cote, 27 dic: «el logo de Frida y de KR State… no están en una esquina»)
      const poleH = window.__gps && st.phase === 'bets' ? gpPole(st) : '';
      const html = gpS ? (st.horses.length ? gpScene2(st) : gpScene1(st)) : `${poleH}${top}${qrBox()}${banner}${cards}`;
      // El reloj y la cuenta de inscritos se cambian en su lugar, sin rehacer la escena (Cote, 27 dic: «Al abrir las inscripciones, el GC
      // se carga y se vuelve a cerrar. Se prende y se apaga»: con el reloj y la cuenta en la llave, la escena se rehacía cada segundo y
      // con cada inscrito, y su entrada animada partía de nuevo desde invisible)
      const key = `${podGc ? 'pod:' : ''}${crRolling(st) ? 'roll:' : ''}${inscOn(st) ? `i${st.insc.open}` : ''}${st.phase}:${st.race}:${left != null}:${st.horses.map((h) => `${h.name}${h.out}${h.turbo}${st.run && st.run.last === h.horse}${st.phase === 'bets' || st.phase === 'lobby' ? `${h.nb}${h.lar || ''}` : ''}`).join()}:${st.clas ? `${st.clas.done}${st.clas.order.join('')}` : ''}:${banner.replace(/(<span data-cr(?:clock|insc)>)[^<]*/g, '$1')}:${gpS}:${st.pista}:${poleH ? 'pole' : ''}`;
      { // en vivo (consejo, 26 dic: «N apoyando» tapaba el logo del local y el aviso tocaba el de KRB): la fila de arriba deja libre el ancho de los logos, con aire
        const vm = document.getElementById('venue-mark'); const vw = vm && vm.getClientRects().length ? Math.round(vm.getBoundingClientRect().width) : 0; const v = `${vw}px`;
        if (!window.__gps && box.style.getPropertyValue('--crg-vmw') !== v) { box.style.setProperty('--crg-vmw', v); shell = ''; }
      }
      if (key !== shell) { shell = key; inf.innerHTML = html; patchTb(inf, st, 3); fitNames(inf); fitAll(inf); } else {
        patchCards(inf, st); patchTb(inf, st, 3);
        const s = inf.querySelector('[data-say]'); const sv = sayOf(st); if (setSay(s, st, sv)) fitLine(s);
        inf.querySelectorAll('[data-crclock]').forEach((c) => { if (left != null && c.textContent !== mmss(left)) c.textContent = mmss(left); }); // (todos: el del aviso y el de arriba)
        const ni = inf.querySelector('[data-crinsc]'); if (ni && inscOn(st) && ni.textContent !== inscN(st)) ni.textContent = inscN(st);
        const p = inf.querySelector('[data-pot]'); if (p && p.textContent !== nf(peopleOf(st))) p.textContent = nf(peopleOf(st));
        const lp = inf.querySelector('[data-lap]'); if (lp && lp.textContent !== gpsLapTxt(st)) lp.textContent = gpsLapTxt(st);
      }
      patchTower(box, st);
      { // los logos del local en la misma línea del título y de «apoyando», centrados en su alto (Cote, 27 dic: «Los logos tienen que ir como en la misma línea de las otras informaciones»)
        const vm = document.getElementById('venue-mark'); const tg = gc5(st) && inf.querySelector('.crg-tag');
        if (vm) { const r = tg ? tg.getBoundingClientRect() : null; const v = r && r.height ? `${Math.round(r.top + r.height / 2 - vm.getBoundingClientRect().height / 2)}px` : ''; if (vm.style.top !== v) vm.style.top = v; }
      }
    };
    const stopCount = countdown(() => st0, box.querySelector('[data-count]'), () => sfx.aqui(false)); // el semáforo también en el GC (Cote, 1 ene)
    // el podio de la carrera y el eliminado salen solos a su hora: se revisa cada medio segundo
    const cardT = setInterval(() => { if (st0) { paintCard(st0); gcSonidos(st0); box.classList.toggle('card-on', !!cardKey); } }, 500);
    let turN = ''; const turT = setInterval(() => { // el «tururín» de cada pregunta de la trivia, como en el tablero (tiene su propio audio)
      const d = st0 && st0.gp && st0.gp.des; if (!sfx.gc() || !d || d.tipo !== 'trivia' || !window.GPTururin) return;
      const k = `${st0.gen}:${d.n}:${d.at}`; const t = snow() - d.at; if (k === turN || t < 0) return;
      turN = k; if (t < 1500) window.GPTururin.play();
    }, 150);
    const stop = follow((st) => { paint(st); paintCard(st); box.classList.toggle('card-on', !!cardKey); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitAll(card)).catch(() => {});
    return () => { stop(); stopCount(); clearInterval(cardT); clearInterval(turT); snd.stop(); fx.stop(); hip.stop(); clearInterval(qrT); document.body.classList.remove('obs', 'gc-screen', 'cr-on', 'cr-tw', 'cr-tw2', 'crg-nopista-on'); const vm0 = document.getElementById('venue-mark'); if (vm0) vm0.style.top = ''; };
  };

  // ---------- Panel del animador ----------
  const CFG_LABELS = [
    ['apuestaSeg', 'Reloj en pantalla antes de largar (segundos; 0 = sin reloj: larga el animador). Los equipos los reparte la Sala'], ['largadaToques', 'Largada desde la 2.ª carrera: ventaja por cada puesto mejor en la anterior (toques; 0 = todos juntos)'], ['ventajaSeg', 'Además, el que ganó la anterior parte antes (segundos; 0 = no)'], ['metaToques', 'Largo de la carrera (toques del piloto; 750 ≈ 55 s a 10 toques por segundo)'], ['topePiloto', 'Tope de toques por segundo del piloto (0 = sin tope propio)'], ['vueltas', 'Vueltas a la pista en cada carrera'], ['topeSeg', 'Tope de seguridad de cada carrera (segundos, contados desde que el primero cruza la meta: nunca decide al ganador; 0 = sin tope, y en Las 500 Millas 30 s). Las 500 Millas termina cuando cruzan la meta los 3 primeros'],
    ['barraPct', 'Potencia del público: máximo (%)'], ['barraToques', 'Potencia del público: toques por segundo por persona del equipo para el máximo'],
    // sin el golpe de turbo (Cote, 13 dic): ya no se ajusta desde el panel
    ['gpDesSeg', 'Las 500 Millas: segundos entre una pregunta de la trivia de las 500 Millas y la siguiente (10 a 30; 10 para responder y 5 de juego = 15)'],
  ];
  // El desempate del público de Las 500 Millas (Cote, 27 dic): lo que lee el animador y la lista de los que corren, cada uno con su
  // QR para prestarle otro celular (Cote: «yo a través de mi celular escaneo el QR y le presto mi teléfono»; el celular pide el
  // nombre y el apellido, y maneja ese auto)
  const dspHow = (st) => [`Empate en el primer lugar del público: ${nf(st.dsp.tied)} personas con ${nf(st.dsp.pts)} ${st.dsp.pts === 1 ? 'punto' : 'puntos'}.`,
    st.dsp.of > st.dsp.n ? `Un sorteo eligió a los ${nf(st.dsp.n)} que corren: ${yJoinCr(st.dsp.names)}.` : `Corren ${yJoinCr(st.dsp.names)}.`,
    'Que suban a nuestro escenario con su celular: manejan su auto igual que los pilotos, con una práctica, una clasificación y una carrera.',
    'Quien gane la carrera es el ganador del público.',
    'Si a alguien no le funciona el celular: toca «📱 Prestar celular» en su auto y escanea ese QR con otro teléfono. Quien no tiene el celular conectado ya sale con su QR abierto.'];
  const dspList = (st) => `<h2>Desempate del público · corren</h2><div class="cr-plist">${st.horses.map((h) => {
    const u = `${window.__pub ? `${window.__pub}/` : `${location.origin}/`}#/jugar?llave=${st.dsp.key}h${h.horse}`;
    return `<p style="--c:${h.color}"><b>${esc(h.name)}</b><span>${h.place ? ` · 📍 ${esc(h.place)}` : ''}</span>${h.bot || st.phase === 'race' || st.cfg.modo === 'gp' ? '' /* en Las 500 Millas el volante ya lo dicen el aviso rojo y la lista de la grilla; el virtual no tiene volante y, corriendo, el servidor no lo mide (revisión de Code 2 y del consejo, 28 dic) */ : `<i>${h.vol ? '✅ volante encendido' : '⚠ volante apagado'}</i>`}${dspOff(st, h) ? '<b class="cr-voloff1">📵 Sin celular conectado</b>' : `<button type="button" data-dspqr="${h.horse}">📱 Prestar celular</button>`}</p>${dspQrOpen === h.horse || dspOff(st, h) /* sin celular conectado: el QR ya abierto, para reemplazarlo (Cote, 27 dic) */ ? `<div class="cr-dspqr"><img class="qr" alt="Código QR para manejar el auto de ${esc(h.name)}" src="/api/qr?text=${encodeURIComponent(u)}" style="width:220px;height:220px;background:#fff;padding:8px;border-radius:8px"><p><b>Escanea el código QR con tu celular</b><br>Ese celular maneja el auto de ${esc(h.name)}</p></div>` : ''}`;
  }).join('')}</div>`;
  let dspQrOpen = -1;
  const dspOff = (st, h) => !!(st.dsp && st.dsp.on && !st.dsp.on[h.horse]);
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-dspqr]'); if (!b) return; const h = Number(b.dataset.dspqr); dspQrOpen = dspQrOpen === h ? -1 : h; if (views.carreractl.repaint) views.carreractl.repaint(); });
  views.carreractl = async () => {
    if (!(await isAdmin())) return viewLogin();
    app.innerHTML = `<p class="back"><a href="#/juegos">← Juegos</a></p><div class="panel"><h1>🏎️ ${nm()} <small class="ep-test">versión de prueba</small></h1><div id="cr-ctl"></div></div><div id="cr-nav"></div>
      <details class="more" id="cr-cfg"><summary>Configuración del juego</summary><div id="cr-cfgbox"></div></details>
      <details class="more"><summary>Más opciones</summary><button type="button" data-cr="new">Empezar un juego nuevo (borra este)</button></details>`;
    // La inscripción de pilotos en el panel, como en El Festival (Cote, 26 dic): «Abrir inscripciones» (90 s) → se anotan solos
    // desde el celular → «Sortear los 5 pilotos» entre los anotados (con la tómbola en pantalla); si se anotan menos, corren los
    // anotados (2 o más); con menos de 2, reabrir la inscripción (nunca el sorteo entre todos los de la sala; Cote, 1 ene)
    const inscPanel = (st) => {
      const I = st.insc; const n = I ? I.n : 0; const lib = I ? I.libres : 0; const hay = st.horses.length;
      if (I && I.open) return `<button class="primary big paso" data-cr="inscribir" data-on="0">⏹ Cerrar inscripciones · <span data-crclock>${mmss(inscLeft(st) || 0)}</span> · ${n === 1 ? '1 inscrito' : `${n} inscritos`}</button>`; // el botón verde de abajo, como en El Rosko (consejo, 26 dic)
      if (hay) { // con pilotos ya arriba: «Reabrir inscripción» mantiene a los que están y completa los lugares que faltan (Cote, 26 dic)
        if (hay >= 5) return '';
        // Alguien dijo «No, gracias» y no quedan inscritos (Cote, 26 dic: «con un botón reabrir la inscripción o comenzar el juego»):
        // las dos opciones juntas; con 1 piloto, solo reabrir (el verde)
        if (hay < 2) return `<p class="muted">No quedan inscritos: reabre la inscripción para completar los pilotos.</p><button class="primary big paso" data-cr="inscribir" data-on="1">📲 Reabrir inscripción</button>`;
        const nadie = I && !lib ? `<p class="muted">No quedan inscritos: reabre la inscripción o comienza con ${hay === 1 ? 'el piloto' : `los ${hay} pilotos`} que hay (botón verde).</p>` : '';
        return `${nadie}<button type="button" data-cr="inscribir" data-on="1">📲 Reabrir inscripción</button>`; // al cerrarse, los nuevos inscritos entran solos (Cote, 26 dic: «Es que eso tiene que ser automático»)
      }
      if (!I) return '<button class="primary big paso" data-cr="inscribir" data-on="1">📲 Abrir inscripciones</button>';
      if (n > 5) return `<button class="primary big paso" data-cr="riders">🎲 Sortear los 5 pilotos (${n} inscritos)</button>`;
      if (n >= 2) return `<button class="primary big paso" data-cr="riders">🏎️ Corren los ${n} inscritos</button><button type="button" data-cr="inscribir" data-on="1">📲 Reabrir inscripción</button>`;
      // con menos de 2 inscritos, solo reabrir la inscripción (Cote, 1 ene: «Saca ese sorteo»; antes también el sorteo entre toda la sala)
      return `<p class="muted">Se ${n === 1 ? 'inscribió 1 persona' : 'inscribieron menos de 2 personas'}: reabre la inscripción.</p><button class="primary big paso" data-cr="inscribir" data-on="1">📲 Reabrir inscripción</button>`;
    };
    // Si faltan pilotos (Cote, 1 ene: «estamos en las 500 millas. Y tenemos tres participantes, nos faltan dos.» «Tres
    // botones»): «🎲 Nuevo sorteo (solo entre los inscritos)», «📱 Inscribir a alguien con QR» y, verde, «▶ Comenzar el juego con
    // los que hay» (window.tresBotones en app.js). Con la inscripción ya cerrada y menos de 5 pilotos (o, sin pilotos, menos de 2
    // inscritos). El sorteo, entre los inscritos que no son pilotos; si no queda ninguno, reabre la inscripción y al cerrarla
    // los nuevos llenan los lugares (inscLlena). Comenzar necesita al menos 2 pilotos (la carrera no parte con menos).
    const tresGp = (st) => {
      const I = st.insc; if (!I || I.open || st.dsp || !window.tresBotones) return '';
      const hay = st.horses.length; const lib = I.libres || 0;
      if (hay >= 5 || (hay === 0 && I.n >= 2)) return '';
      const quedan = hay ? lib : 0; // sin pilotos, el sorteo necesita al menos 2 inscritos
      const wait = st.horses.filter((h) => !h.ok).length;
      const o = { fam: 'carrera', hay, total: 5, quedan, attrSorteo: quedan ? 'data-cr="riders"' : 'data-cr="inscribir" data-on="1"', attrComenzar: 'data-cr="open"',
        comenzarNo: hay < 2 ? 'Comenzar el juego con los que hay: Las 500 Millas necesita al menos 2 pilotos.' : wait ? `Comenzar el juego con los que hay: falta que ${wait === 1 ? 'confirme 1 piloto' : `confirmen ${wait} pilotos`}.` : '' };
      if ((hay || I.n) === 1) o.titulo = 'Falta al menos 1 persona más para empezar (hay 1)'; // mínimo 2 (Cote, 2 ene: «si es multijugador, no puede ser monojugador»)
      return window.tresBotones.verde(o) + window.tresBotones.barra(o);
    };
    const box = $('#cr-ctl'); let shown = ''; let cfgShown = ''; let lastSt = null;
    views.carreractl.repaint = () => { shown = ''; if (lastSt && $('#cr-ctl')) paint(lastSt); };
    const paint = (st) => {
      lastSt = st;
      let step = ''; let body = '';
      const alive = st.horses.filter((h) => !h.out);
      const list = (extra) => `<div class="cr-plist">${st.horses.map((h) => `<p class="${h.out ? 'out' : ''}" style="--c:${h.color}"><b>${esc(h.hname)}</b><span>${st.dsp ? '' : esc(h.name)}${h.place ? ` · 📍 ${esc(h.place)}` : ''}</span>${extra(h)}</p>`).join('')}</div>`;
      if (st.dsp && st.phase === 'lobby') { // el desempate del público de Las 500 Millas (Cote, 27 dic): los empatados suben al escenario
        step = '<button class="primary big paso" data-cr="open">▶ Abrir el desempate</button>';
        // «📣 Para anunciar» el empate (revisión 2, 2 ene: no se anunciaba)
        body = window.annHtml('🤝 ¡Empate en el primer lugar del público!', st.dsp.names || [], [`${nf(st.dsp.tied)} personas con ${nf(st.dsp.pts)} ${st.dsp.pts === 1 ? 'punto' : 'puntos'}`, 'Que suban a nuestro escenario con su celular: corren el desempate']) + window.readAloud('Desempate del público', dspHow(st)) + dspList(st);
      } else if (st.phase === 'lobby') {
        const vols = Array.isArray(st.vols) ? st.vols : [];
        const wait = st.horses.filter((h) => !h.ok).length;
        const insOn = st.cfg.modo === 'gp' && st.insc && st.insc.open;
        const tb = st.cfg.modo === 'gp' ? tresGp(st) : ''; // faltan pilotos: los tres botones (Cote, 1 ene)
        step = tb || (st.horses.length && !insOn && !(st.cfg.modo === 'gp' && st.horses.length < 2) ? `${wait ? `<button class="primary big paso" disabled>⏳ Esperando que confirmen ${wait === 1 ? '1 piloto' : `${wait} pilotos`}</button>` : `<button class="primary big paso" data-cr="open">▶ Abrir ${st.first === st.races ? 'la final' : `la carrera ${st.first || 1}`}</button>`}${st.cfg.modo === 'gp' ? inscPanel(st) : ''}` : st.cfg.modo === 'gp' ? inscPanel(st) : '<button class="primary big paso" data-cr="riders">🎲 Sortear a los 5 pilotos</button>');
        // Menos pilotos (Cote, 26 dic): con 4 parte desde la segunda carrera; con 3 o 2, una sola carrera (la final)
        // (los botones «🎲 4/3/2 pilotos» se quitaron, Cote 26 dic: la cantidad es la de pilotos que hay al abrir la carrera)
        // Las 500 Millas, ya sorteados los pilotos (Cote, 27 dic: «cuando ya está el sorteo, no es necesario que siga apareciendo la
        // instrucción»; «lo primero que tiene que aparecer es la lista de las personas que van a jugar. En primer lugar.»): sin el
        // recuadro de instrucciones y con la lista de los pilotos arriba de todo (el botón verde sigue fijo arriba)
        const gpPil = st.cfg.modo === 'gp' && st.horses.length > 0;
        const pilHTML = st.horses.length ? `<h2>Pilotos · que suban al escenario con su celular, en este orden de izquierda a derecha</h2><p class="muted">La Sala reparte sola al público en los equipos, parejo (también a quien llega tarde).</p>${list((h) => `<i>${h.ok ? '✅ Confirmó' : '⏳ Esperando que confirme'} · lo apoyan ${nf(h.nb)}</i>${h.ok ? '' : `<button type="button" data-cr="confirm" data-h="${h.horse}">✔ Confirmar a mano</button>`}<button type="button" data-cr="swap" data-h="${h.horse}">↻ Cambiar</button>${st.horses.length > 2 ? `<button type="button" class="small" data-cr="quitar" data-h="${h.horse}" data-nm="${esc(h.name)}" data-q="${st.horses.length - 1}">✖ Quitar</button>` : ''}`)}${st.insc ? '' : '<button type="button" data-cr="riders">🎲 Sortear de nuevo a los 5</button>'}` : '';
        if (gpPil) { body = `<div class="cr-pil1">${pilHTML}</div>${step}`; step = ''; }
        body = `${gpPil ? body : st.horses.length ? '' : howtoPanel(st.horses.length)}
          <p class="muted">${vols.length ? `${st.insc ? 'Inscritos' : 'Quieren ser pilotos'} (${vols.length}): ${vols.map(esc).join(', ')}` : (st.cfg.modo === 'gp' ? 'Los pilotos se inscriben desde el celular. Si se inscriben menos de 2, se reabre la inscripción.' : 'Desde el celular se puede pedir ser piloto. Si nadie lo pide, se sortea entre todos los de la sala.')}</p>
          ${st.horses.length && Array.isArray(st.volList) && st.volList.length ? `<div class="cr-pick"><p class="muted">Hacer piloto a alguien que lo pidió (toma el lugar de un piloto virtual o de uno que no ha confirmado):</p>${st.volList.map((v) => `<button type="button" data-cr="pick" data-tok="${esc(v.token)}">🏎️ ${esc(v.name)}</button>`).join(' ')}</div>` : ''}
          ${gpPil ? '' : pilHTML}`;
      } else if (st.phase === 'bets') {
        const left = st.betsUntil ? secsLeft(st.betsUntil) : null;
        // Grand Prix (decisión 8 de Cote, 20 dic): primero «Pista en pantalla» y después «Iniciar carrera»
        const cq = st.cfg.modo === 'gp' ? st.clas : null; // Grand Prix: la clasificación (1 minuto de toques de los pilotos), antes de la 1.ª carrera (Code 0, 20 dic)
        // Grand Prix sin tap (22 dic): Práctica (60 s) → Clasificación (vuelta lanzada) → Pista → Largar; con «📣 Para anunciar» la pole
        const G = st.gp || {};
        step = st.cfg.modo === 'gp' && G.next === 'practica' ? gpPasosHTML('cr-pasos') + '<button class="primary big paso" data-cr="practica">🏎️ Práctica · 1 minuto</button><button type="button" data-cr="clasif">Saltar la práctica: clasificación</button>'
          : st.cfg.modo === 'gp' && G.next === 'clas' ? '<button class="primary big paso" data-cr="clasif">⏱ Clasificación · vuelta lanzada</button>'
          : st.cfg.modo === 'gp' && !st.pista ? '<button class="primary big paso" data-cr="pista">🛣️ Pista en pantalla</button>'
          : st.cfg.modo === 'gp' ? '<button class="primary big paso" data-cr="go">🏁 Iniciar carrera</button>'
          : `<button class="primary big paso" data-cr="go">🏁 Largar ${st.race === st.races ? 'la final' : `la carrera ${st.race}`}</button>`;
        if (st.cfg.modo === 'gp' && G.pole && G.fase === 'parrilla' && st.race === (st.first || 1)) { const ph = st.horses.find((h) => h.horse === G.pole.horse); if (ph) step += window.annHtml('La pole', [`Pole position: ${[ph.hname, ph.name !== ph.hname ? ph.name : '', G.pole.t ? gpMs(G.pole.t) : ''].filter(Boolean).join(' · ')}`] /* sin tiempo, sin «· —»; en el desempate el nombre una sola vez (revisión de Code 2, 28 dic) */, (G.clas.order || []).map((hh, i) => { const o = st.horses.find((x) => x.horse === hh) || {}; const t = G.clas.t[hh]; return `${i + 1}.º ${o.hname} · ${t ? gpMs(t) : 'sin tiempo'}${G.clas.cuts[hh] ? ` (+${G.clas.cuts[hh]} s por cortar)` : ''}`; })); }
        body = `<div class="cr-now"><small>${esc(raceName(st))} · equipos repartidos por la Sala${left != null ? ` · <span data-crleft>${mmss(left)}</span>` : ''} · larga cuando quieras</small><b>${nf(st.inTeams)} ${st.inTeams === 1 ? 'persona apoyando' : 'personas apoyando'}</b><span>${rowTxt(st.row) ? `Puntos de esta carrera: ${esc(rowTxt(st.row))} para cada persona del equipo` : st.cfg.modo === 'gp' ? 'El público suma 50 por cada respuesta correcta de la trivia y los puntos de su equipo en cada carrera: 1.º 400 · 2.º 250 · 3.º 100' : 'Esta carrera no da puntos: el público gana puntos solo con el podio final (400 · 250 · 100)'}</span></div>
          ${st.cfg.modo === 'gp' ? (() => { const off = st.horses.filter((h) => !h.out && !h.vol && !h.bot); /* los virtuales de la sala simulada no tienen volante */ return off.length ? `<p class="cr-voloff">⚠ Volante apagado: ${off.map((h) => `${esc(h.hname)}${h.paso ? ` (${esc(GP_PASO_TXT[h.paso] || '')})` : ''}`).join(', ')}. Que toque «Toca aquí» en su celular hasta quedar a pantalla completa</p>` : '<p class="cr-volon">✅ Todos los volantes encendidos</p>'; })() : ''}
          ${cq ? `<p class="cr-clasp">${cq.done ? '⏱ Clasificación terminada: así largan' : cq.live ? `⏱ Clasificación: los pilotos tocan su celular · quedan <span data-cqleft>${cqLeft(cq)}</span> s` : '⏱ La clasificación parte en segundos (1 minuto)'}</p>` : ''}
          ${st.cfg.modo === 'gp' && !(cq && !cq.done) && st.horses.some((h) => h.grid) ? `<p class="muted">Grilla: ${alive.filter((h) => h.grid).sort((a, b) => a.grid.pos - b.grid.pos).map((h) => `${h.grid.pos}.º ${esc(h.hname)} (${h.grid.fila})`).join(' · ')}</p>` : ''}
          ${list((h) => (h.out ? '<i>Fuera</i>' : `<i>lo apoyan ${nf(h.nb)}${cq ? ` · ${nf(cqN(cq, h.horse))} toques` : ''}${h.lar && !(cq && !cq.done) ? ` · larga ${h.lar}.º` : ''}${st.cfg.modo === 'gp' ? (h.bot ? '' : h.vol ? ` · ✅ volante encendido${h.paso && h.paso !== 'listo' ? ` · ${GP_PASO_TXT[h.paso] || ''}` : h.paso === 'listo' ? ' · pantalla completa' : ''}` : ` · <b class="cr-voloff1">⚠ volante apagado${h.paso ? ` · ${GP_PASO_TXT[h.paso] || ''}` : ' · sin señal del celular'}</b>`) : ''}</i>`))}`;
      } else if (st.phase === 'race' && st.run && st.gp && st.gp.fase && st.gp.fase !== 'carrera') { // Grand Prix sin tap: la práctica o la vuelta lanzada
        const G = st.gp; const tb = G.tab || [];
        step = G.fase === 'practica' ? '<button class="primary big paso" data-cr="practicastop">⏹ Terminar la práctica</button>' : '<button class="primary big paso" data-cr="clasifstop">⏹ Terminar la clasificación</button>';
        body = `<div class="cr-now"><small>${esc(gpFaseTxt(st))}${G.fase === 'clas' ? ' · termina sola cuando todos completan su vuelta' : ' · termina sola al minuto'}</small><b>${G.fase === 'practica' ? 'Práctica libre' : 'Vuelta lanzada'}</b></div>
          <div class="cr-plist">${tb.map((r) => { const h = st.horses.find((x) => x.horse === r.h) || {}; return `<p style="--c:${h.color}"><em>${r.pos}.º</em><b>${esc(h.hname || '')}</b><span>${st.dsp ? '' : esc(h.name || '')}</span><i>${gpTabCell(st, h, r.pos - 1)}</i></p>`; }).join('')}</div>
          ${G.fase === 'practica' && !st.dsp ? `<p class="muted">La trivia de las 500 Millas: ${G.pausa ? 'en pausa' : 'en juego'}</p><button type="button" data-cr="despausa">${G.pausa ? '▶ Seguir con la trivia' : '⏸ Pausar la trivia'}</button>` : ''}
          ${G.fase === 'practica' && !st.dsp && G.des && G.des.q ? `<div class="cr-trivq"><small>📢 Pregunta de la trivia</small><b>${esc(G.des.q)}</b><ol>${(G.des.alts || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}`;
      } else if (st.phase === 'race' && st.run) {
        const order = alive.slice().sort(byPos);
        const ms = st.run.start - snow();
        const pct = Math.round((st.run.lead / (st.meta || 400)) * 100);
        const nv = Math.max(1, Math.round((st.cfg && st.cfg.vueltas) || 1));
        body = `<div class="cr-now"><small>${esc(raceName(st))} · ${ms > 0 ? `largan en <span data-crleft>${Math.ceil(ms / 1000)}</span> s` : (nv > 1 ? `el primero va en la vuelta ${Math.min(nv, Math.floor(pct * nv / 100) + 1)} de ${nv} (${pct} % de la carrera)` : `el primero lleva el ${pct} % de la carrera`)}</small><b>${esc(st.run.say ? st.run.say.text : '¡Corren!')}</b></div>
          <div class="cr-plist">${order.map((h, i) => `<p style="--c:${h.color}" class="${st.run.last === h.horse ? 'last' : ''}"><em>${i + 1}.º</em><b>${esc(h.hname)}</b><span>${st.dsp ? '' : esc(h.name)}</span><i>${lastModo === 'gp' ? `${h.kmh || 0} km/h · batería ${Math.round(h.bat || 0)} %${h.batOn ? ' · ⚡ turbo' : ''}` : `${dec(h.tps)} t/s · potencia del público +${h.barra} %${h.turbo ? ' 🔥' : ''}`}</i>${st.cfg.turbosPorCarrera && lastModo !== 'gp' ? `<small>${h.turbos >= st.cfg.turbosPorCarrera ? '🔥 Turbo usado' : `Turbo del público: ${h.tp} de ${h.need} toques`}</small>` : ''}</p>`).join('')}</div>
          ${st.gp && !st.dsp ? `<p class="muted">La trivia de las 500 Millas: ${st.gp.pausa ? 'en pausa' : `una pregunta cada ${st.gp.int} s`}${st.gp.des && st.gp.des.nombre && st.gp.des.nombre !== 'La trivia de las 500 Millas' ? ` · ahora: ${esc(st.gp.des.nombre)}` : ''}</p><button type="button" data-cr="despausa">${st.gp.pausa ? '▶ Seguir con la trivia' : '⏸ Pausar la trivia'}</button>` : ''}
          ${st.gp && !st.dsp && st.gp.des && st.gp.des.q ? `<div class="cr-trivq"><small>📢 Pregunta de la trivia</small><b>${esc(st.gp.des.q)}</b><ol>${(st.gp.des.alts || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
          <button type="button" data-cr="stop">⏹ Terminar la carrera ahora (con el orden de este momento)</button>`;
      } else if (st.rstep && st.last && (st.phase === 'result' || st.reveal === 'podio')) { // Grand Prix: el podio fijo → sigue (sin el ranking de baterías: Code 0, 22 dic; el público suma con sus 8 mejores desafíos)
        const l = st.last;
        const fuegos = l.final ? FUEGOS : ''; // Grand Prix: el champán, solo en el podio final (consejo, 21 dic)
        step = st.phase === 'done' ? `<button class="primary big paso" data-cr="publico">🎉 Mostrar al ganador del público</button>${fuegos}` : `<button class="primary big paso" data-cr="open">▶ Abrir ${st.race + 1 === st.races ? 'la final' : `la carrera ${st.race + 1}`}</button>`;
        body = window.annHtml(l.final ? `Podio · ${nm()}` : `${raceName(st, l.race)} · resultado`, [`Gana ${l.order[0].hname} · ${l.order[0].name}`], l.order.map((o, i) => `${i + 1}.º lugar · ${o.hname} · ${o.name}${l.out === o.horse ? ' · queda fuera: llegó último' : ''}`)); /* sin puntos por el lugar (sin tap) */
      } else if (st.phase === 'result' && st.last) {
        const w = st.last.order[0];
        step = `<button class="primary big paso" data-cr="open">▶ Abrir ${st.race + 1 === st.races ? 'la final' : `la carrera ${st.race + 1}`}</button>${FUEGOS}`;
        body = window.annHtml(`${raceName(st, st.last.race)} · gana`, [`${w.hname} · ${w.name}`], resultLines(st));
      } else if (st.phase === 'done' && st.reveal === 'podio') { // primero el podio; después, con este botón, el ganador del público
        step = `<button class="primary big paso" data-cr="publico">🎉 Mostrar al ganador del público</button>${FUEGOS}`;
        body = window.annHtml(`Podio · ${nm()}`, st.champion ? [`Piloto campeón: ${st.champion.name}`] : [], (st.podium || []).map((p) => `${p.pos}.º ${p.hname} · ${p.name}${p.place ? ` · 📍 ${p.place}` : ''}`))
          + (lastModo === 'gp' ? '<p class="muted">Si hay empate en el público, los empatados suben al escenario y corren el desempate con su celular, como los pilotos: práctica, clasificación y carrera (si son más de 5, un sorteo elige a los 5 que corren). Gana el primero que llega a la meta.</p>' : '<p class="muted">Si hay empate en el público, se corre el Gran Premio Final: una carrera entre todos los empatados desde sus teléfonos (gana el primero que llega a la meta).</p>');
      } else if (st.phase === 'done' && st.reveal === 'tb' && st.tb && st.tb.wait) {
        // Primero se explica (Cote, 13 dic: «falta un botón antes… para poder explicar») y larga con el botón (Cote, 14 dic: «Que parta con el botón»)
        const lbl = st.tb.heat ? `Largar la clasificación ${st.tb.heat} de ${st.tb.heats}` : st.tb.final ? 'Largar la gran final' : gpTxt('Largar el Gran Premio Final');
        step = `<button class="primary big paso" data-cr="tbgo">🏁 ${lbl}</button>`;
        body = window.annHtml(`${tbStage(st)} · desempate del público`, [`Empate en ${ptsTxt(st.tb.pts)} entre ${nf(st.tb.tied || st.tb.n)} personas`].concat(st.tb.heat === 1 ? [`Son muchos: ${st.tb.heats} carreras de clasificación de máximo 8, y pasan los ${st.tb.adv} primeros de cada una a la gran final`] : st.tb.final ? [`Clasificados a la gran final: ${yJoinCr(st.tb.qual)}`] : []), [`Corren ${st.tb.heat || st.tb.final ? `${nf(st.tb.n)}` : st.tb.tied > st.tb.n ? `las ${nf(st.tb.n)} conectadas` : `las ${nf(st.tb.n)}`}: cada una es un auto en la pista.`, `Cuando larguen, toquen su celular lo más rápido que puedan: ${tbRule(st)}.`, `Cuando estén listos, toca «${lbl}».`])
          + `<ol class="cr-top10">${st.tb.top.map((x) => `<li><b>${esc(x.name)}</b><span>${x.place ? `📍 ${esc(x.place)}` : ''}</span></li>`).join('')}</ol>`
          + tbAllList(st);
      } else if (st.phase === 'done' && st.reveal === 'tb' && st.tb) {
        const ms = st.tb.start - snow();
        body = `<div class="cr-now"><small>${esc(tbStage(st))} · desempate del público · ${ms > 0 ? `largan en <span data-crleft>${Math.ceil(ms / 1000)}</span> s` : 'corren'}</small><b>Empate en ${esc(ptsTxt(st.tb.pts))} entre ${nf(st.tb.tied || st.tb.n)} personas</b><span>${st.tb.tied > st.tb.n ? `Corren las ${nf(st.tb.n)} conectadas. ` : ''}Tocan su celular: ${st.tb.heat ? `pasan los ${st.tb.adv} primeros que llegan` : 'gana el primero que llega'} a ${nf(st.tb.meta)} toques${st.tb.heat && st.tb.fin ? ` · ya llegaron ${st.tb.fin}` : ''}</span></div>
          <ol class="cr-top10">${st.tb.top.map((x) => `<li><b>${esc(x.name)}</b><span>${nf(x.taps)} de ${nf(st.tb.meta)}</span></li>`).join('')}</ol>
          ${tbAllList(st)}
          <button type="button" data-cr="tbstop">⏹ Terminar el desempate ahora (gana quien tocó más)</button>`;
      } else if (st.phase === 'done') {
        body = window.annHtml(nm(), st.champion ? [`Piloto campeón: ${st.champion.name}`, st.best ? `Ganador del público: ${st.best.name}` : ''].filter(Boolean) : ['Fin del juego'], [st.champion ? `${st.champion.hname}${st.champion.place ? ` · 📍 ${st.champion.place}` : ''}` : '', st.best ? `${st.best.name}: ${nf(st.best.pts)} puntos${st.best.place ? ` · 📍 ${st.best.place}` : ''}` : '', st.best && st.best.why ? st.best.why : ''].filter(Boolean));
      }
      if (st.dsp && st.phase !== 'lobby') body += dspList(st); // el QR de cada auto, también durante la práctica, la clasificación y la carrera
      const top = st.top.length ? `<h2>Puntos del público</h2><ol class="cr-top10">${st.top.map((p) => `<li><b>${esc(p.name)}</b><span>${nf(p.pts)}</span></li>`).join('')}</ol>` : '';
      // Cuántos cuadros por segundo dibuja de verdad cada GC de OBS con El Gran Premio (Code 0, 13 dic); bajo 20, en rojo
      const fps = (st.gcFps || []).map((x) => `<p class="cr-fps${x.fps < 20 ? ' bajo' : ''}">GC de OBS${st.gcFps.length > 1 ? ` (${esc(x.p)})` : ''}: <b>${dec(x.fps)}</b> cuadros por segundo${x.fps < 20 ? ' · se ve a tirones: revisar el computador de OBS' : ''}</p>`).join('');
      const html = `${step}${body}${st.phase !== 'lobby' && !(st.phase === 'done' && st.reveal !== 'publico') ? top : ''}${fps}`; // los puntos del público, después de su ganador
      if (html !== shown) { shown = html; window.morph(box, html); }
      const cfgHtml = `<form id="cr-cfgf" class="cr-cfg"><label class="cr-tabla">Puntos por lugar de cada carrera (cada carrera separada por «/»; la última es la final)<input name="tabla" value="${esc(st.cfg.tabla || '')}"></label><label>Modo del juego<select name="modo"><option value="tap"${st.cfg.modo !== 'gp' ? ' selected' : ''}>El Gran Premio: los pilotos tocan su celular</option><option value="gp"${st.cfg.modo === 'gp' ? ' selected' : ''}>Las 500 Millas: el celular del piloto es un volante (acelera y frena)</option></select></label>${CFG_LABELS.filter(([k]) => !(st.cfg.modo === 'gp' && (k === 'barraPct' || k === 'barraToques'))).map(([k, l]) => `<label>${esc(l)}<input name="${k}" inputmode="decimal" value="${dec(st.cfg[k])}"></label>`).join('')}<button type="submit">Guardar la configuración</button></form>`;
      if (cfgHtml !== cfgShown && !($('#cr-cfg') || {}).open) { cfgShown = cfgHtml; $('#cr-cfgbox').innerHTML = cfgHtml; }
      const nav = $('#cr-nav'); const want = st.phase === 'done' && st.reveal === 'publico' ? '1' : '';
      if (nav && nav.dataset.on !== want) { nav.dataset.on = want; nav.innerHTML = want && typeof activitiesNav === 'function' ? activitiesNav('carrera') : ''; }
    };
    // El panel abre en el modo de la entrada que se tocó en Juegos: «El Gran Premio» (#/carreractl) o «Grand Prix»
    // (#/carreractl/gp); con una carrera ya en curso no se cambia
    const stop = follow(paint, '/api/carrera/host');
    const first = await api('GET', '/api/carrera/host').catch(() => null);
    // Al entrar: si no hay un juego a medias, parte uno nuevo y la pantalla pasa al juego
    // (con la inscripción de pilotos abierta o ya hecha no es un juego en blanco: no se borra; al juntar las ramas, 26 dic)
    if (first && ((first.phase === 'done' && first.reveal === 'publico') || (first.phase === 'lobby' && !first.horses.length && !first.insc))) { const st = await api('POST', '/api/carrera/host', { action: 'new' }).catch(fail); if (st) { sync(st); stop.seen(st); paint(st); } }
    const act = async (body, b) => {
      if (b) b.disabled = true;
      try { const st = await api('POST', '/api/carrera/host', body); sync(st); stop.seen(st); shown = ''; paint(st); } catch (err) { fail(err); if (b) b.disabled = false; }
    };
    // El panel abre en el modo de la entrada que se tocó en Juegos: «El Gran Premio» (#/carreractl) o «Grand Prix»
    // (#/carreractl/gp); con pilotos ya elegidos no se cambia
    // Desde el 20 dic el Grand Prix es el juego principal (Cote por Code 0: «reemplaza al Gran Premio»): #/carreractl abre el
    // Grand Prix y El Gran Premio clásico queda como prueba en #/carreractl/prueba
    { const want = /^#\/carreractl\/prueba/.test(location.hash) ? 'tap' : 'gp'; const cur = await api('GET', '/api/carrera/host').catch(() => null);
      if (cur && cur.cfg && (cur.cfg.modo === 'gp' ? 'gp' : 'tap') !== want && !cur.horses.length) await act({ action: 'cfg', cfg: { modo: want } });
      const h1 = app.querySelector('.panel h1'); if (h1) h1.innerHTML = `${lastModo === 'gp' ? '🏁' : '🧪'} ${nm()}${lastModo === 'gp' ? '' : ' <small class="ep-test">versión de prueba</small>'}`; }
    document.body.addEventListener('click', views.carreractl.onClick = (e) => {
      const b = e.target.closest('[data-cr]');
      if (!b || !$('#cr-ctl')) return;
      if (b.dataset.cr === 'new' && !confirm('¿Empezar un juego nuevo? Se borra el que está en curso.')) return;
      if (b.dataset.cr === 'tbstop' && !confirm('¿Terminar el desempate ahora? Gana quien tocó más (si van iguales, por sorteo).')) return;
      if (b.dataset.cr === 'quitar' && !confirm(`¿Quitar a ${b.dataset.nm}? ${lastModo === 'gp' ? 'Las 500 Millas' : 'El Gran Premio'} queda con ${b.dataset.q} pilotos.`)) return;
      if (b.dataset.cr === 'stop' && !confirm('¿Terminar la carrera ahora? Gana el que va primero y queda fuera el último.')) return;
      act({ action: b.dataset.cr, horse: b.dataset.h != null ? Number(b.dataset.h) : undefined, token: b.dataset.tok || undefined, n: b.dataset.n ? Number(b.dataset.n) : undefined, on: b.dataset.on != null ? b.dataset.on === '1' : undefined, todos: b.dataset.todos ? 1 : undefined }, b);
    });
    document.body.addEventListener('submit', views.carreractl.onSubmit = (e) => {
      if (e.target.id !== 'cr-cfgf') return;
      e.preventDefault();
      const cfg = Object.fromEntries(new FormData(e.target).entries());
      cfgShown = ''; act({ action: 'cfg', cfg }).then(() => { const d = $('#cr-cfg'); if (d) d.open = false; });
    });
    return () => { stop(); document.body.removeEventListener('click', views.carreractl.onClick); document.body.removeEventListener('submit', views.carreractl.onSubmit); };
  };

  // ---------- Celular ----------
  // El piloto: un botón grande «¡CORRE!» con sus toques por segundo. El público: la Sala le asigna un equipo (Cote, 13 dic:
  // ya no se elige) y, durante la carrera, toca para darle barra; los mismos toques juntan para el turbo de su piloto.
  let llegaT = 0;
  // Grand Prix: cuánto falta para que la pantalla termine de mostrar el resultado (las filas salen de a una cada 1,4 s); 0 si ya
  const gpLlegada = (st) => {
    if (!st || !st.cfg || st.cfg.modo !== 'gp' || !st.last || st.rstep !== 'podio' || !(st.phase === 'result' || (st.phase === 'done' && st.reveal === 'podio'))) return 0;
    const n = st.last.order.length; const ms = ((n + 1.2) * 1.4 + 0.8) * 1000 - (snow() - (st.last.at || 0));
    return ms > 0 ? Math.round(ms) : 0;
  };
  let drop = {}; let pShown = ''; let busy = false; let taps = 0; let sent = -1; let tapRace = ''; let tapTimer = 0; let pst = null; let fan = null;
  let lastPilot = 0; // la hora del último toque del piloto que contó
  const fingers = new Map(); // los dedos apoyados en la pantalla (el piloto, un dedo a la vez)
  let hits = []; let phip = null; let gpd = null; let fastT = 0; let lastSend = 0; let roceSeen = 0;
  let lastDraw = 0; // la hora de la última lectura del celular
  let tbHits = []; let tbTaps = 0; let tbSent = -1; let tbKey = '';
  // la carrera de desempate del público (solo los empatados)
  // mis toques por segundo: promedio de los últimos 5 s (Cote: «el promedio de los últimos cinco segundos»)
  // la largada de mi auto: el que ganó la carrera anterior (y su barra) parte antes
  const myStart = () => { if (!pst || !pst.run) return 0; const e = pst.run.early; const me = pst.me || {}; const h = me.rider && !me.rider.out ? me.rider.horse : me.team != null ? me.team : fan; return e && e.horse === h ? e.at : pst.run.start; };
  // ---------- Grand Prix: el celular del piloto es el volante ----------
  // (Cote por Duet, 19 dic: «que pudieran manejar como que su teléfono fuera un volante»; «con la derecha acelera y con la
  // izquierda frena… teléfono acostado… esquina inferior derecha… esquina inferior izquierda para frenar»; «como una carrera
  // de iRacing… guardar las proporciones por el tema de conexión»; «los autos… una especie de Fórmula 3»; «La pista, desde el
  // punto de vista del piloto, tiene que tener peralte. Como un óvalo»). Vista desde la cabina, dibujada a mano en un canvas
  // (sin 3D de verdad, para que ande en cualquier celular). La pantalla grande sigue con la pista vista desde arriba.
  // Se gira el celular como un volante (el sensor de movimiento); sin sensor, el auto dobla solo y el piloto maneja la
  // velocidad: si entra muy rápido a la curva, se abre y choca contra el muro.
  // Los pasos antes de largar (Cote, 19 dic: con el candado de rotación «Es necesario. Ahí no se sale… No se rota»): el candado,
  // con un dibujo de dónde está, y después entrar a pantalla completa con el celular quieto 1 segundo para centrar el volante
  // Las instrucciones cortas y grandes (Code 0 por Cote, 20 dic)
  // La pantalla del piloto, «menos es más» (Cote, 20 dic: nadie lee arriba de un escenario): antes de la clasificación, quién
  // es y la pantalla del toque ya armada, con lo que viene en letras grandes; antes de largar, solo en qué puesto larga, su
  // escudería (en su color) y el botón que guía paso a paso
  const gpTeam = (h) => `<b class="gp-tn" style="color:${h.color}">${esc(h.hname)}</b>`;
  const gpCarImg = (h) => { const n = GP_SPR[String(h.color).toLowerCase()]; return n ? `<img class="gp-yo-car" src="/gpsim/img/gp-auto-${n}-heroe.png" alt="">` : ''; }; // el auto héroe del afiche, en tres cuartos (punto 23)
  const gpPreLarga = (st, h) => { const g = (st.horses[h.horse] || {}).grid; const G = st.gp || {}; const lp = g && (st.race > (st.first || 1) || (G.clas && G.clas.order)) ? g.pos : st.race > (st.first || 1) ? h.lar : 0; // /gps (Code 0, 22 dic): antes de la clasificación, ninguna posición
    const t = G.clas && G.clas.t ? G.clas.t[h.horse] : 0; const nx = G.next === 'practica' ? (window.__gps ? '' : 'Primero, 1 minuto de práctica: prueba el volante') : G.next === 'clas' ? 'Ahora, la clasificación: una vuelta lanzada' : ''; // Grand Prix sin tap: qué sigue y su tiempo de la vuelta lanzada
    return `${lp ? `<div class="pvote-win gp-larg" style="--c:${h.color}">🏁 Largas ${lp}.º${t ? `<small>Tu vuelta: ${gpMs(t)}</small>` : ''}</div>` : ''}${nx ? `<p class="pvote-ask">${esc(nx)}</p>` : ''}${st.dsp ? '' : `<p class="gp-escu">Tu escudería es el ${gpTeam(h)}</p>`}${gpGuia()}`; }; // (el desempate del público: sin escudería)
  const GP_KMH = 15; const GP_GRIP = 0.74; const GP_STEER = 2.2; const GP_SEG = 0.45; const GP_N = 90;
  // (GP_GRIP y GP_STEER; 20 dic, consejo del Grand Prix: con 0,72 la curva se tomaba a fondo; con 0,44, doblando a fondo
  // aguanta un 65 % de la velocidad completa y sin perder el agarre un 62 %: al 70 % hay que soltar un poco en la curva y
  // con la batería, mucho)
  // /gps ronda 8 (Cote, 22 dic: «En las curvas el auto debería tener un poquito más de agarre. Como tiene peralte, uno no
  // debería frenar para las curvas»): GP_GRIP 0,74 (antes 0,44): a la máxima el empuje de la curva es 1,83 < 0,9 × GP_STEER,
  // así que a fondo y doblando por dentro no patina ni se sale; muy abierto, pegado al muro, sigue en el 52 %; con turbo, patina un poco
  // GP FISICA: la misma cuenta del servidor (gp-fisica.js, gpStep); test/api/carrera-gpfisica.test.js revisa que den lo mismo
  const gpStepL = (v, th, br, off, ms, c, m, sl) => {
    let d = 0; let left = Math.max(0, ms); const vm = c.gpVmax; const k = m == null ? 1 : m;
    while (left > 0) {
      const dt = Math.min(50, left) / 1000; left -= 50;
      const top = vm * k * (off ? 0.5 : 1);
      const t = Math.max(0, Math.min(1, +th || 0)); const f = Math.max(0, Math.min(1, +br || 0));
      const q = (v / vm) * (v / vm);
      let a = t ? c.gpAcel * t * (1 - v / (top * 1.08)) : 0;
      a -= (0.3 + 1.5 * q) * (c.gpRoce / 1.5) * (1 - t);
      if (f) a -= (4 + 4 * q) * (c.gpFreno / 12) * f;
      if (sl) a -= 2.5 * Math.min(1, +sl || 0);
      let v1 = Math.max(0, v + a * dt);
      if (v1 > top) v1 = Math.max(top, v - (off ? c.gpFreno : 3) * dt);
      d += ((v + v1) / 2) * dt; v = v1;
    }
    return { v, d };
  };
  const gpTrazadaL = (lat, kk) => 1 - 0.06 * Math.max(-1.1, Math.min(1.1, lat || 0)) * kk;
  // el muro sin rebote (sin tap, 22 dic): pierde del 12 al 35 % según el ángulo por la velocidad (gp-fisica.js, gpMuro)
  const gpMuroL = (vlat, v, vm) => {
    const ang = Math.max(0, Math.min(1, Math.abs(+vlat || 0) / 1.2)); const vel = Math.max(0, Math.min(1, (+v || 0) / (vm || 16)));
    const p = 0.12 + 0.23 * Math.min(1, ang * vel * 1.6);
    return Math.round(p * 1000) / 1000;
  };
  // FIN GP FISICA
  // La curva de la pista a la fracción f de la vuelta (0 en la recta, 1 en la curva), la misma pista de la pantalla grande
  let gpK = null;
  const gpCurve = (f) => {
    if (!gpK) {
      const q = laneRect(geoFor(1600, 900, 'full'), 2); const n = 2000; const raw = [];
      for (let i = 0; i < n; i++) { const a = pointAt(q, i / n); const b = pointAt(q, (i + 1) / n); let dh = b.h - a.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; raw.push(Math.abs(dh) > 1e-6 ? 1 : 0); }
      gpK = raw.map((_, i) => { let s0 = 0; for (let k = -12; k <= 12; k++) s0 += raw[(i + k + n) % n]; return s0 / 25; }); // la entrada a la curva, de a poco
    }
    const n = gpK.length; return gpK[Math.floor((((f % 1) + 1) % 1) * n) % n];
  };
  // El volante y el freno con el celular (Cote, 19 dic, probando /gp-video.html: «Está invertido», «está totalmente ladeado
  // hacia la derecha», «tengo que dar vuelta al teléfono para que gire», «calibra todo»; con el arreglo: «Sí, ahí funciona»).
  // El giro es cuánto sube un extremo del celular y baja el otro (la inclinación del lado largo), que no cambia si el celular
  // está más parado o más acostado, para los dos lados. El freno: inclinarlo hacia atrás unos 20° más que al centrarlo.
  // VOLANTE GP (lo prueba test/api/carrera-gpvideo.test.js)
  const gpVolLee = (g, st) => {
    const n = Math.sqrt(g.x * g.x + g.y * g.y + g.z * g.z); if (n < 4) return null; // sin datos buenos
    // hacia qué lado está acostado: se decide UNA vez (hasta centrar de nuevo). Antes se decidía en cada lectura y, al pasar
    // la vertical hacia atrás, la gravedad cambiaba de signo y el volante y la pantalla se daban vuelta (Cote, 20 dic: «si me
    // paso de 100 a 190, se invierte la pantalla horizontalmente hacia el otro lado»; con el candado de rotación puesto)
    if (!st.lk && Math.abs(g.x) > 1.5) { st.side = g.x > 0 ? 1 : -1; st.lk = 1; } else if (!st.side) st.side = st.ori === 270 ? -1 : 1;
    // hacia dónde mira la pantalla cuando apunta al techo: el promedio lento de las lecturas claras (más de ~18° de la vertical).
    // El piloto pasa casi todo el rato entre acostado y parado, así que ese promedio dice el lado «hacia arriba» del sensor,
    // sea iPhone o Android y con la rotación bloqueada o no. Antes se fijaba con la PRIMERA lectura y, si esa venía mal (el
    // celular dado vuelta al cambiar de pantalla), quedaba en freno a fondo toda la carrera (Cote, 20 dic: «no acelera, no frena»)
    // Desde el 22 dic el freno llega a fondo a −15° (pasado la vertical): solo cuentan las lecturas a más de 30° de la vertical
    // (antes, más de ~18°), así frenar un rato hacia atrás no da vuelta ese promedio
    if (Math.abs(g.z) > 0.5 * n) { const w = st.zn ? 0.02 : 1; st.ze = (st.ze || 0) + (g.z - (st.ze || 0)) * w; st.zn = (st.zn || 0) + 1; }
    st.zs = st.ze > 1 ? 1 : st.ze < -1 ? -1 : 0;
    const back = !!st.zs && g.z * st.zs < -0.5; // pasó la vertical hacia atrás: se queda en freno a fondo (parado del todo)
    // Cote, 22 dic, en /gps: «El volante gira al sentido contrario». El lado quedaba fijo con la PRIMERA lectura (con el
    // celular todavía en la mano, inclinado hacia el otro lado, al tocar «Activar volante») y, al acostarlo, el volante iba al
    // revés. Ahora se corrige cada vez que el celular está claramente de lado (|x| > 50 % de la gravedad) y con la pantalla
    // hacia el piloto; pasado de la vertical hacia atrás no cambia (lo de Cote, 20 dic).
    if (st.lk && !back && Math.abs(g.x) > 0.5 * n) st.side = g.x > 0 ? 1 : -1;
    const pa = Math.asin(Math.min(1, Math.abs(g.z) / n)); // pasado la vertical, p negativo y sin salto en la vertical (el freno sigue de 10° a −15°; Cote, 22 dic)
    return { r: Math.asin(Math.max(-1, Math.min(1, (st.side * g.y) / n))), p: st.zs && g.z * st.zs < 0 ? -pa : pa }; // r + = a la derecha; p = cuán acostado
  };
  const gpVolDe = (e, zero) => { const v = (e - zero) / (Math.PI / 9); let m = Math.abs(v); if (m < 0.12) return 0; m = Math.min(1, (m - 0.12) / 0.83); return v > 0 ? m : -m; }; // ±2° = recto; ±19° = a fondo
  const gpFrenoDe = (p, p0, on) => { const lim = Math.min(p0, 0.96) + 0.35; return on ? p > lim - 0.14 : p > lim; }; // (ya no se usa en el Grand Prix) 20° más atrás frena; suelta 8° antes
  // El acelerador y el freno por inclinación (Cote por Duet, 20 dic: «el celular tiene que estar, yo creo, en 45 grados para
  // estar en neutro. Y si lo pones hacia acostado, mirando hacia arriba 100%, está en la aceleración absoluta. Y si lo pones en
  // perpendicular al suelo, está el freno»). p = cuán acostado (0 = parado, π/2 = acostado). Hasta el 22 dic: de 40° a 50° neutro; de 50° a 65°
  // acelera de 0 a 100 %; de 40° a 10° frena de 0 a 100 %.
  // Cote, 22 dic: «A fondo con el celular a 45 grados, porque si no uno tiene que ponerlo demasiado inclinado y cuesta verlo».
  // Ahora (en grados desde parado; negativo = pasado la vertical hacia atrás): neutro de 10° a 20°; acelera de 20° a 45°
  // (100 % a 45° y más); frena con la misma escala hacia el otro lado, de 10° a −15° (100 % a −15° y más atrás).
  // En vivo (Cote, 26 dic: «90 freno al 100 / 67,5 neutro / 45 acelerador al 100», medido desde acostado; «justo en 67,5»):
  // en esta escala (0 = parado), a 0° freno al 100 %, a 22,5° neutro (sin margen: pasa por 0 justo ahí) y a 45° acelerador
  // al 100 %; lineal entre medio; pasado la vertical sigue el freno al 100 % y más allá de 45° el acelerador al 100 %.
  // (/gps sigue con lo de arriba: public/gpsim/carrera-ui.js)
  const GP_PEDAL = { frenoFondo: 0, neutroDesde: 22.5, neutroHasta: 22.5, aFondo: 45 };
  const gpPedalDe = (p) => {
    const g = Math.round((p * 1800) / Math.PI) / 10; const P = GP_PEDAL; // a la décima de grado: 45° es 100 %, no 99,99 %
    return { th: g > P.neutroHasta ? Math.min(1, (g - P.neutroHasta) / (P.aFondo - P.neutroHasta)) : 0,
      br: g < P.neutroDesde ? Math.min(1, (P.neutroDesde - g) / (P.neutroDesde - P.frenoFondo)) : 0 };
  };
  // Con el candado de rotación la página queda vertical (Cote, 19 dic, en el juego: «no queda en pantalla horizontal»): el
  // video sale vertical con la vista girada hacia el lado en que está acostado el celular, así en la mano se ve horizontal y a
  // pantalla completa (como en /gp-video.html). Con la página ya horizontal, no se gira.
  const gpVidGiro = (ori, side) => (ori === 90 || ori === 270 ? 0 : side < 0 ? 270 : 90);
  // FIN VOLANTE GP
  const gpOri = () => { let a = typeof window.orientation === 'number' ? window.orientation : screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : 0; a = ((a % 360) + 360) % 360; return a; };
  const gpTilt = { on: false, a: 0, p: 0, zero: 0, p0: 0.5, at: 0, br: false, st: { side: 0, ori: 0 }, cal: null, ok: '', conv: 0 };
  const gpMotion = (e) => {
    const gr = e.accelerationIncludingGravity; if (!gr || gr.x == null) return;
    if (!gpTilt.conv && Math.abs(gr.y) > 5) gpTilt.conv = gr.y > 0 ? 1 : -1; // el celular parado al tocar: si el sensor viene al revés (iPhone antiguo)
    gpTilt.st.ori = gpOri(); const v = gpVolLee({ x: +gr.x, y: +gr.y, z: +gr.z || 0 }, gpTilt.st); if (!v) return;
    gpTilt.a = gpTilt.on ? gpTilt.a + (v.r - gpTilt.a) * 0.35 : v.r; gpTilt.p = gpTilt.on ? gpTilt.p + (v.p - gpTilt.p) * 0.35 : v.p; gpTilt.at = Date.now(); gpTilt.on = true; // suave, sin saltos
    const c = gpTilt.cal; if (c) { c.s += v.r; c.ps += v.p; c.n++; if (Date.now() - c.t > 900 && c.n >= 5) { const m = c.s / c.n; gpTilt.zero = Math.abs(m) < Math.PI / 12 ? m : 0; gpTilt.p0 = c.ps / c.n; gpTilt.cal = null; gpTilt.ok = 'centrado ✅'; } } // el primer segundo: como lo tiene tomado es «derecho»
  };
  const gpCenter = () => { gpTilt.st.side = 0; gpTilt.st.lk = 0; gpTilt.st.zs = 0; gpTilt.st.ze = 0; gpTilt.st.zn = 0; gpTilt.br = false; gpTilt.cal = { t: Date.now(), s: 0, ps: 0, n: 0 }; gpTilt.ok = 'centrando… quédate quieto'; };
  let gpListen = false;
  let gpBeat = 0; // el latido del volante antes de largar
  // El volante no se apaga entre carreras (falla en vivo, Cote, 20 dic: en la carrera 2 quedó apagado y no avanzó). El iPhone
  // puede dejar de mandar el sensor al salir de la pantalla completa o al volver a la página: si había permiso y el sensor
  // calla más de 1,5 s, se vuelve a escuchar solo (sin pedir nada). Si el iPhone perdió el permiso (página recargada), el
  // botón «Activar volante» queda a la vista y, en la carrera, basta tocar la pantalla.
  let gpRevAt = 0;
  const gpRevive = () => {
    if (!gpListen || Date.now() - gpTilt.at < 1500 || Date.now() - gpRevAt < 2000) return; gpRevAt = Date.now();
    try { window.removeEventListener('devicemotion', gpMotion); window.addEventListener('devicemotion', gpMotion); } catch (e) { /* sigue */ }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { gpRevAt = 0; gpRevive(); if (gpListen) gpWakeOn(); } });
  // La pantalla no se apaga mientras juega (falla en vivo, Cote, 20 dic: entre la carrera 1 y la 2 el volante quedó apagado; el
  // celular se bloquea solo a los 30 s y, bloqueado, no manda el volante)
  let gpWake = null;
  const gpWakeOn = () => { try { if (navigator.wakeLock && !gpWake) navigator.wakeLock.request('screen').then((w) => { gpWake = w; w.addEventListener('release', () => { gpWake = null; }); }).catch(() => {}); } catch (e) { /* sigue */ } };
  // Android y los demás celulares (Cote, 24 dic: en un Xiaomi «no entraba a pantalla completa y se veía muy cortado»; «que
  // funcione igual en prácticamente todos los teléfonos»): la página misma va a pantalla completa y se dibuja directo, sin
  // pasar por un video (pasar cada cuadro de 1600 x 900 a video traba a los celulares medianos y algunos navegadores no dejan
  // poner el video a pantalla completa). El video queda solo para el iPhone, que no deja poner la página a pantalla completa.
  // Si el navegador no deja la pantalla completa, se juega igual dentro de la página (gpFsFalso); si no deja girar la pantalla
  // y la página queda vertical, la vista se gira hacia el lado en que está acostado el celular (como el video del iPhone).
  const gpPagFsOk = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const gpUsaVideo = () => !gpPagFsOk();
  let gpFsFalso = false;
  const gpFsPag = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const gpPagFs = () => {
    const de = document.documentElement; const lock = () => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e2) { /* sigue */ } };
    if (gpFsPag()) { lock(); return; }
    try {
      const rq = de.requestFullscreen || de.webkitRequestFullscreen; if (!rq) { gpFsFalso = true; return; }
      const p = rq.call(de); if (p && p.then) { p.then(() => { gpFsFalso = false; lock(); }).catch(() => { gpFsFalso = true; }); setTimeout(() => { if (!gpFsPag()) gpFsFalso = true; }, 1500); } else setTimeout(() => { if (gpFsPag()) lock(); else gpFsFalso = true; }, 600);
    } catch (e) { gpFsFalso = true; }
  };
  const gpWheelOn = (noFs) => { // al tocar «Entrar» (el iPhone pide permiso con un toque)
    const go = () => { if (!gpListen) { gpListen = true; window.addEventListener('devicemotion', gpMotion); } };
    try { if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then((r) => { if (r === 'granted') { gpPermNo = false; go(); } else { gpPermNo = true; gpGuiaSet(document.getElementById('pcarrera')); } }).catch(() => {}); else go(); } catch (e) { go(); }
    if (!noFs) gpPagFs();
    gpCenter(); gpWakeOn();
  };
  const gpSteerIn = () => (!gpTilt.on || Date.now() - gpTilt.at > 1500 ? null : gpVolDe(gpTilt.a, gpTilt.zero));
  // El iPhone en dos pasos (Code 0 por Cote, 20 dic: «te da medio segundo para poder aceptar el permiso»): el video a pantalla
  // completa tapaba el aviso del permiso. Primero «Activar volante» (solo el permiso, con calma); con el sensor encendido,
  // «Entrar a pantalla completa». El botón no se va hasta que el volante esté encendido. Sin permiso que pedir (Android), un solo toque.
  const gpAsk = () => !!(window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function');
  const gpNeedOn = () => gpAsk() && gpSteerIn() == null;
  // ¿está de verdad a pantalla completa? (el video del iPhone o la página): antes se creía que sí apenas partía el video y, si el
  // iPhone no lo dejaba entrar, el piloto quedaba sin vista y sin botón (fallas 28 y 29, Cote, 20 dic)
  const gpFsReal = () => !!(document.fullscreenElement || document.webkitFullscreenElement || (gpVid.v && gpVid.v.webkitDisplayingFullscreen) || gpFsFalso); // (gpFsFalso: el navegador no dejó la pantalla completa y se juega dentro de la página)
  // Un solo botón grande, siempre en el mismo lugar, que guía paso a paso (Cote, 20 dic: «menos es más»; «Activa» → permiso →
  // «Dale permiso» → cómo bloquear la rotación → «Toca aquí» → pantalla completa; si se sale, el mismo botón para volver)
  let gpPermAt = 0; let gpPermNo = false; // gpPermNo: el iPhone respondió «No permitir» (consejo, 21 dic: el piloto quedaba trabado sin salida)
  const gpMarca = () => { const u = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iphone' : /SM-|Samsung/i.test(u) ? 'samsung' : 'android'; };
  const gpPaso = () => (gpNeedOn() ? (gpPermNo ? 'nopermiso' : Date.now() - gpPermAt < 9000 ? 'dale' : 'activa') : gpFsReal() ? 'listo' : gpVid.was ? 'volver' : 'rota');
  const GP_ROTA = { iphone: ['la esquina de arriba a la derecha', 'Toca el candado 🔒'], samsung: ['arriba, con dos dedos', 'Toca «Rotación automática» hasta que diga «Vertical»'], android: ['arriba, con dos dedos', 'Apaga «Girar automáticamente»'] };
  // lo que el animador lee en el panel sobre cada piloto (consejo, 21 dic: «Eli: falta pantalla completa»)
  // Antes de la práctica (Cote, 27 dic: «Esos pasos tienen que aparecerle como instrucciones o como un pop-up al animador… importantísimo»):
  // los pasos para activar el celular del piloto, en el panel del animador y en la pantalla
  const GP_ACTIVA_PASOS = ['Aceptar el permiso: tocar «Toca aquí» y luego «Permitir»', 'Bloquear el giro de pantalla', 'Apretar el botón para quedar a pantalla completa'];
  const gpPasosHTML = (cls) => `<div class="${cls}"><b>📱 Pilotos: activen su celular</b><ol>${GP_ACTIVA_PASOS.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div>`;
  const gpPasosOn = (st) => !!(st && st.cfg && st.cfg.modo === 'gp' && st.phase === 'bets' && st.gp && st.gp.next === 'practica');
  const GP_PASO_TXT = { activa: 'falta tocar «Toca aquí»', dale: 'falta tocar «Permitir»', nopermiso: 'tocó «No permitir»: que cierre la pestaña y vuelva a escanear el QR', rota: 'falta la pantalla completa', volver: 'salió de la pantalla completa', listo: 'listo' };
  const gpPasoIn = (k) => {
    if (k === 'activa') return `<div class="gp-pic">${GP_VOLANTE}</div><p class="gp-pt">Activa el volante</p>`; // un volante, no un control de consola (consejo, 21 dic)
    if (k === 'dale') return '<div class="gp-pic">👇</div><p class="gp-pt">Dale permiso</p><p class="gp-ps">Toca «Permitir»</p>';
    if (k === 'nopermiso') return '<div class="gp-pic gp-pic-no">✋</div><p class="gp-pt">El permiso quedó en «No permitir»</p><p class="gp-ps">Cierra esta pestaña, vuelve a escanear el QR y esta vez toca «Permitir». Si no resulta, avísale al animador.</p>';
    if (k === 'volver') { const f0 = gpV() && pst && pst.gp ? pst.gp.fase : ''; return `<div class="gp-pic">↩️</div><p class="gp-pt">${f0 === 'practica' ? 'Vuelve a la práctica' : f0 === 'clas' ? 'Vuelve a la clasificación' : gpV() && !(pst && pst.run) ? 'Vuelve a la pantalla completa' : 'Vuelve a la carrera'}</p>`; } // /gps (consejo, 22 dic): en la práctica no dice «carrera»
    if (k === 'listo') return '<p class="gp-pt">✔ Listo</p>';
    const m = gpMarca(); const ip = m === 'iphone'; const r = ip && typeof screen !== 'undefined' && Math.max(screen.width, screen.height) <= 736 ? ['abajo', 'Toca el candado 🔒'] : GP_ROTA[m];
    // el dedo muestra dónde: baja desde la esquina (iPhone) o desde arriba (Android) y toca el botón de la rotación
    return `<svg class="gp-rota ${ip ? 'ip' : 'an'}" viewBox="0 0 120 200" aria-hidden="true"><rect x="10" y="4" width="100" height="192" rx="16" fill="#1d2246" stroke="#fff" stroke-width="4"/><g class="gp-rp"><rect x="16" y="10" width="88" height="80" rx="10" fill="#3a4170"/><rect x="${ip ? 26 : 28}" y="22" width="26" height="26" rx="7" fill="#555c8a"/><rect class="gp-rk" x="${ip ? 62 : 64}" y="22" width="26" height="26" rx="7" fill="#555c8a"/><path d="M${ip ? 70 : 72} 35 v-4 a5 5 0 0 1 10 0 v4" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="${ip ? 68 : 70}" y="35" width="14" height="10" rx="2" fill="#fff"/></g><circle class="gp-rf" cx="0" cy="0" r="9" fill="#f4bf5a" stroke="#111" stroke-width="2"/></svg><p class="gp-pt">Bloquea la rotación</p><p class="gp-ps">Desliza desde ${r[0]}. ${r[1]}</p>`;
  };
  const gpGuia = () => '<div class="gp-paso" data-gpstep></div><button type="button" class="primary big gp-toca" data-gpon>👆 Toca aquí</button>';
  const gpGuiaSet = (root) => { const e = root && root.querySelector('[data-gpstep]'); if (!e) return; const k = gpPaso(); if (e.getAttribute('data-k') !== k) { e.setAttribute('data-k', k); e.innerHTML = gpPasoIn(k); } };
  const gpGo = () => { gpsSonOn(); if (gpNeedOn()) { gpPermAt = Date.now(); gpWheelOn(true); gpVidPrep(); return false; } if (!gpVideoOn()) gpWheelOn(); return true; };
  const gpBrakeIn = () => { if (!gpTilt.on || Date.now() - gpTilt.at > 1500 || gpTilt.cal) return false; gpTilt.br = gpFrenoDe(gpTilt.p, gpTilt.p0, gpTilt.br); return gpTilt.br; };
  // los pedales: sin sensor (o mientras centra) el auto NO acelera (Cote por Duet, 20 dic: «sigue siendo automático»; «que de
  // verdad se compita y no gane quien no mueve el teléfono»). Antes, sin sensor, aceleraba solo a fondo y doblaba solo.
  const gpPedalIn = () => (!gpTilt.on || Date.now() - gpTilt.at > 1500 || gpTilt.cal ? { th: 0, br: 0 } : gpPedalDe(gpTilt.p));
  // El Grand Prix a pantalla completa en el iPhone (Cote, 19 dic: «Cuando gire el teléfono… que quede en pantalla completa y
  // bloqueado. Hasta que se acabe el juego»; con el candado de rotación «Es necesario. Ahí no se sale… No se rota»). Safari del
  // iPhone solo deja poner a pantalla completa un video: la vista del piloto se dibuja en un lienzo de 640x360 y se pasa a un
  // video en vivo, a 30 cuadros por segundo. Con el video a pantalla completa los toques no llegan («¿cómo vamos a apretar
  // botones?»): el auto acelera solo, se frena inclinando el celular hacia atrás y se dobla girándolo.
  // Nitidez (consejo, 21 dic, sim racing): el video del piloto se dibuja a 1600 x 900 (2,5 veces 640 x 360); si un cuadro tarda
  // más de 28 ms (promedio de 10 cuadros), baja solo a 1280 x 720 (2 veces); solo en el modo liviano (un celular muy lento, sin
  // espejo) baja a 640 x 360 (consejo, sistemas, 21 dic). La vista 3D va a la misma escala.
  // Fluidez (Cote, 27 dic: «tienen que hacer alguna mejora para que esto pueda funcionar fluidamente»): parte a 2 veces (1280 x 720)
  // y, si un cuadro pasa de 20 ms, baja a 1,5 veces; menos puntos por cuadro, el mismo diseño
  let VQ = 2;
  // La llegada del piloto: lo que dice /drive al cruzar la meta (fin, pl, win, final, out), de esta carrera
  let gpFin = null;
  // solo para las capturas de prueba (Playwright): el celular de un piloto virtual sigue a su auto sin manejar
  let gpEsp = null; const gpEspejo = () => { if (gpEsp == null) { try { gpEsp = localStorage.getItem('gpEspejo') === '1'; } catch (e) { gpEsp = false; } } return gpEsp; };
  const gpFinOf = () => (gpFin && pst && gpFin.key === `${pst.gen}:${pst.race}` && (pst.phase === 'race' || pst.phase === 'result' || pst.phase === 'done') ? gpFin : null);
  const gpVid = { on: false, cv: null, x: null, sc: null, v: null, drew: 0, tmo: 0, cost: 0, nc: 0 };
  // /gps (consejo, 22 dic): el video del ancho de la pantalla del celular (19,5:9 en un iPhone), sin bandas negras a los lados
  let GVW = 640;
  const gpVidAsp = () => { let a = 16 / 9; try { const sw = window.screen.width; const sh = window.screen.height; if (sw && sh) a = Math.max(sw, sh) / Math.min(sw, sh); } catch (e) { /* sigue */ } return gpV() ? Math.floor(360 * Math.min(2.4, Math.max(1.5, a))) : 640; }; // (ronda 8: hacia abajo y desde 3:2, así el video nunca es más ancho que la pantalla y no deja franja arriba; la vista 3D sigue de 640 como mínimo)
  if (gpV()) window.__gpsVid = gpVid; // /gps: el cuadro de la vista a bordo, para las capturas de prueba
  const gpVidQ = (q) => { if (q === VQ) return; VQ = q; if (gpVid.sc) { gpVid.sc.width = GVW * VQ; gpVid.sc.height = 360 * VQ; } };
  const gpVidCost = (ms) => { gpVid.cost = gpVid.nc ? gpVid.cost * 0.9 + ms * 0.1 : ms; gpVid.nc += 1; if (VQ > 1.5 && gpVid.nc >= 10 && gpVid.cost > 20) { gpVidQ(1.5); gpVid.nc = 0; } if (gp3dPerf.lite && VQ !== 1) gpVidQ(1); };
  // Fluidez (consejo, 21 dic): un ritmo parejo de 30 cuadros por segundo, sobre una grilla fija de 33,3 ms (sin ir quedándose
  // atrás). Usa requestAnimationFrame cuando llega (va con el refresco de la pantalla) y, de respaldo, setTimeout: detrás del
  // video a pantalla completa la página puede no recibir requestAnimationFrame
  const GP_P = 1000 / 30;
  const gpPacer = (fn) => {
    let raf = 0; let tmo = 0; let next = 0;
    const stop = () => { if (raf) cancelAnimationFrame(raf); if (tmo) clearTimeout(tmo); raf = 0; tmo = 0; };
    const run = () => { stop(); fn(); };
    const rf = () => { raf = 0; if (performance.now() >= next - 4) run(); else raf = requestAnimationFrame(rf); };
    return { stop, arm() {
      stop(); const t = performance.now();
      if (!next || t - next > GP_P) next = t + GP_P; else if (t >= next - GP_P / 2) next += GP_P; // atrasado más de un cuadro: parte de nuevo
      tmo = setTimeout(run, Math.max(0, next - t)); raf = requestAnimationFrame(rf);
    } };
  };
  const gpVidOut = () => { // del lienzo horizontal (sc) al del video (cv), girado si la página está vertical
    const rot = gpVidGiro(gpOri(), (gpTilt.st.side || 1) * (gpTilt.conv || 1)); const vert = rot === 90 || rot === 270;
    const cw = (vert ? 360 : GVW) * VQ; const ch = (vert ? GVW : 360) * VQ; const cv = gpVid.cv; if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const c2 = cv.getContext('2d'); c2.setTransform(1, 0, 0, 1, 0, 0); c2.translate(cw / 2, ch / 2); c2.rotate((rot * Math.PI) / 180); c2.drawImage(gpVid.sc, -gpVid.sc.width / 2, -gpVid.sc.height / 2); c2.setTransform(1, 0, 0, 1, 0, 0);
  };
  const gpVideoOff = () => { gpVid.on = false; gpsMotor(null, false); clearTimeout(gpVid.tmo); if (gpVid.pace) gpVid.pace.stop(); try { gpVid.v.pause(); gpVid.v.srcObject = null; } catch (e) { /* sigue */ } document.documentElement.classList.remove('gp-vid'); };
  const gpVidSalir = () => { try { if (gpVid.v && gpVid.v.webkitExitFullscreen) gpVid.v.webkitExitFullscreen(); else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* sigue */ } gpVideoOff(); };
  // El resultado del piloto a pantalla completa (video o cabina): ¡GANASTE! / ¡CAMPEÓN!, ¡PODIO! N.º del Grand Prix,
  // /gps (consejo, 22 dic): «a +X.XXX s de <ganador>» (o «a N vueltas de <ganador>») y su mejor vuelta, del resultado del
  // servidor (pst.last) o, mientras los demás siguen, de la tabla de la carrera
  // /gps ronda 5 (videojuegos, V3): en la pantalla normal del celular, cada piloto ve su resultado aunque no suba al podio:
  // puesto, diferencia o «No terminó» y su mejor vuelta; al ganador, «¡Ganaste!»
  const gpsMiRes = (st, me) => {
    const l = st && st.last; const h = me && me.rider ? me.rider.horse : -1; if (!l || !l.order || h < 0) return '';
    const i = l.order.findIndex((o) => o.horse === h); if (i < 0) return ''; const o = l.order[i];
    const gap = i ? gpGapCel(l, i) : ''; const best = o.best ? `Tu mejor vuelta: ${gpMs(o.best)}` : '';
    if (!i) return `<div class="pep-res ok gps-mires">🏆 ¡Ganaste!${best ? `<small>${best}</small>` : ''}</div>`;
    return `<div class="pep-res gps-mires">${/^No terminó/.test(gap) ? 'Quedaste' : 'Llegaste'} ${i + 1}.º · ${esc(gap)}${best ? `<small>${best}</small>` : ''}</div>`;
  };
  // /gps ronda 5 (diseñador, punto 6; simracing, S5): el brillo del turbo, un degradado suave desde los cuatro bordes hacia
  // adentro, sin ningún rectángulo de borde duro (col: 'rgba(r,g,b,'; a: la intensidad en el borde; d: hasta dónde llega)
  const gpsBordeSuave = (x, W, H, col, a, d) => {
    x.save();
    for (const [x0, y0, x1, y1] of [[0, 0, 0, d], [0, H, 0, H - d], [0, 0, d, 0], [W, 0, W - d, 0]]) { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `${col}${a.toFixed(2)})`); g.addColorStop(1, `${col}0)`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    x.restore();
  };
  const gpsNoMeta = () => { const f = gpFinOf(); return !!(f && f.meta === false); };
  const gpsDet = (pl) => {
    const h = pst && pst.me && pst.me.rider ? pst.me.rider.horse : -1; const l = pst && pst.last; const o = l && l.order ? l.order : null; const i = o ? o.findIndex((q) => q.horse === h) : -1;
    const tb = (pst && pst.gp && pst.gp.tab) || []; const r = tb.find((q) => q.h === h); const lead = tb.find((q) => q.pos === 1);
    const w = i > 0 ? o[0] : null; const wn = w ? w.hname : lead ? ((((pst && pst.horses) || []).find((q) => q.horse === lead.h)) || {}).hname : '';
    let a = '';
    if (i > 0) { const g = gpGapCel(l, i); a = /V$/.test(g) ? `a ${g.replace(/^\+| V$/g, '')} ${g === '+1 V' ? 'vuelta' : 'vueltas'} de ${wn}` : /^No terminó/.test(g) ? g : `a ${g} de ${wn}`; } else if (i < 0 && gpsNoMeta()) a = 'No terminó'; else if (i < 0 && pl > 1 && r && r.gap != null && wn) a = `a +${(r.gap / 1000).toFixed(3)} s de ${wn}`; // (ronda 5, V2: sin cruzar la meta, nunca la diferencia en vivo)
    const best = (i >= 0 && o[i].best) || (r && r.best) || 0;
    return [a, best ? `Tu mejor vuelta: ${gpMs(best)}` : ''];
  };
  // Llegaste N.º o Quedaste fuera (consejo, 21 dic). res = { pl, win, fin: la final, out: eliminado }
  // las dos barras de abajo, rotuladas (consejo, 21 dic): «FRENO» a la izquierda y «ACELERA» a la derecha, dentro de cada barra
  // el ícono del volante (SVG, sin imagen aparte)
  const GP_VOLANTE = '<svg class="gp-volsvg" viewBox="0 0 64 64" width="1em" height="1em" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" stroke-width="7"/><circle cx="32" cy="32" r="6" fill="currentColor"/><path d="M8 30 L26 30 M38 30 L56 30 M32 38 L32 57" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>';
  const gpPedRot = (x, bl, br, by, bw, bh) => { x.save(); x.font = '800 11px Manrope, Arial, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.85)'; x.fillStyle = '#fff'; x.strokeText('FRENO', bl + bw / 2, by + bh / 2 + 1); x.fillText('FRENO', bl + bw / 2, by + bh / 2 + 1); x.strokeText('ACELERA', br + bw / 2, by + bh / 2 + 1); x.fillText('ACELERA', br + bw / 2, by + bh / 2 + 1); x.restore(); };
  const gpResDraw = (x, W, H, res, col, now) => {
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const big = (t, y, px, fill) => { x.font = `900 ${px}px Manrope, Arial, sans-serif`; const w = x.measureText(t).width; if (w > W - 40) x.font = `900 ${Math.floor((px * (W - 40)) / w)}px Manrope, Arial, sans-serif`; x.lineWidth = px / 6; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText(t, W / 2, y); x.fillStyle = fill || '#fff'; x.fillText(t, W / 2, y); };
      const t = (now % 100000) / 1000;
      if (res.win) { // ¡GANASTE! / ¡CAMPEÓN!: destello del color del equipo, rayos que giran y papel picado
        const pu = 0.5 + 0.5 * Math.sin(t * 6); const g = x.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, W * 0.7);
        g.addColorStop(0, `rgba(255,255,255,${(0.35 + 0.3 * pu).toFixed(2)})`); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,.55)');
        x.save(); x.globalAlpha = 0.85; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 0.18; x.fillStyle = '#fff'; x.translate(W / 2, H * 0.45); x.rotate(t * 0.6);
        for (let k = 0; k < 12; k++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(W, -40); x.lineTo(W, 40); x.closePath(); x.fill(); } x.restore();
        const cc = [col, '#ffd84d', '#ffffff', '#ff5fa2', '#4fa3ff']; for (let k = 0; k < 60; k++) { const px = (k * 97.3) % W; const py = ((k * 53.1 + t * (60 + (k % 7) * 18)) % (H + 20)) - 10; x.save(); x.translate(px, py); x.rotate(t * 3 + k); x.fillStyle = cc[k % cc.length]; x.fillRect(-4, -2, 8, 4); x.restore(); }
        big(res.fin ? '¡CAMPEÓN!' : '¡GANASTE!', H * 0.4, 96 + 6 * pu, '#ffd84d');
        big(res.fin && !window.__gps ? 'Ganaste la final · 1.º' : 'Llegaste 1.º', H * 0.62, 30);
      } else if (res.fin && res.pl > 1 && res.pl <= 3) { // la final: el 2.º y el 3.º también suben al podio (no se le dice campeón)
        x.fillStyle = 'rgba(8,10,24,.6)'; x.fillRect(0, 0, W, H); x.fillStyle = col; x.fillRect(0, 0, W, 10);
        big('¡PODIO!', H * 0.36, 84, '#ffd84d'); big(`${res.pl}.º de Las 500 Millas`, H * 0.58, 44);
      } else if (res.out) { // eliminado: se lo dice y le da las gracias
        x.fillStyle = 'rgba(8,10,24,.72)'; x.fillRect(0, 0, W, H); x.fillStyle = col; x.fillRect(0, 0, W, 10);
        big('Quedaste fuera', H * 0.34, 64); big('¡Gracias por correr!', H * 0.54, 34, '#ffd84d');
      } else {
        x.fillStyle = 'rgba(8,10,24,.6)'; x.fillRect(0, 0, W, H); x.fillStyle = col; x.fillRect(0, 0, W, 10);
        big(`${gpV() && /^No terminó/.test(gpsDet(res.pl)[0]) ? 'Quedaste' : 'Llegaste'} ${res.pl}.º`, H * 0.42, 88); // /gps: sin cruzar la meta no «llegó»
      }
      if (gpV()) { const dt = gpsDet(res.pl); const y0 = res.win ? 0.73 : res.fin && res.pl > 1 && res.pl <= 3 ? 0.7 : 0.6; if (dt[0]) big(dt[0], H * y0, 26, '#ffd84d'); if (dt[1]) big(dt[1], H * (y0 + (dt[0] ? 0.09 : 0)), 22); } // /gps (consejo, 22 dic): a cuánto llegó del ganador y su mejor vuelta
      x.font = '800 20px Manrope, Arial, sans-serif'; const sb = res.run ? 'Los demás siguen corriendo: mira la pantalla' : res.fin ? 'Ya puedes salir de la pantalla completa' : res.out ? 'Tu gente pasa a los equipos que siguen' : 'Espera la próxima carrera';
      x.fillStyle = 'rgba(0,0,0,.6)'; const sw = x.measureText(sb).width + 36; x.fillRect((W - sw) / 2, H - 58, sw, 38); x.fillStyle = '#fff'; x.fillText(sb, W / 2, H - 39);
    x.restore();
  };
  // /gps ronda 5 (diseñador, punto 5): la pantallita del volante después de la meta: su lugar y «META» o «NO TERMINÓ»
  const gpsPantFin = (h0) => {
    const mh = h0 ? h0.horse : -1; const l = pst && pst.last;
    if (l && l.order && pst.phase !== 'race' && pst.phase !== 'bets') { const i = l.order.findIndex((o) => o.horse === mh); if (i >= 0) return [`P${i + 1}`, i && /^No terminó/.test(gpGapCel(l, i)) ? 'NO TERMINÓ' : 'META']; }
    const f = gpFinOf(); if (f && f.pl) return [`P${f.pl}`, f.meta === false ? 'NO TERMINÓ' : 'META'];
    return null;
  };
  const gpVidWait = () => { // mientras no corre: la cabina 3D desde su casilla, y encima lo que pasa (espera, resultado, final)
    gpsMotor(null, false); // /gps: sin carrera, el motor se apaga suave
    const x = gpVid.x; const W = GVW; const H = 360; const col = (pst && pst.me && pst.me.rider && pst.me.rider.color) || '#d8262d'; const now = Date.now();
    const t0 = performance.now(); gp3dQ = VQ; x.setTransform(VQ, 0, 0, VQ, 0, 0); x.fillStyle = '#0b1026'; x.fillRect(0, 0, W, H);
    { // de fondo, la cabina en 3D desde su casilla de largada: el escenario ya está cargado antes de largar (Cote, 20 dic: «que ya esté precargado»)
      const hs0 = (pst && pst.horses) || []; const mh = pst && pst.me && pst.me.rider ? pst.me.rider.horse : -1; const h0 = hs0.find((h) => h.horse === mh); const c0 = (pst && pst.cfg) || {};
      const S0 = { d: h0 ? h0.d || 0 : 0, lat: mh >= 0 ? gpLaneLat(mh) : 0, steer: gpSteerIn() || 0, v: 0, id: mh, luces: 0 };
      if (gpV()) S0.pant = gpsPantFin(h0) || (pst && pst.phase === 'bets' && h0 && h0.grid && h0.grid.pos ? [`P${h0.grid.pos}`, 'LARGA'] : ['—', 'LISTO']); // (ronda 5, diseñador 5: al final, el resultado real; nunca «LARGA») // /gps: esperando, sin «V 1/3» (en la parrilla, su lugar de largada)
      gp3dDraw(x, W, H, S0, hs0.filter((h) => !h.out && h.horse !== mh).map((h) => ({ horse: h.horse, d: h.d || 0 })), hs0, col, now, (pst && pst.meta) || 750, Math.max(1, Math.round(c0.vueltas || 3)), null, false);
    }
    const ms = pst && pst.run ? myStart() - snow() : 0;
    // al llegar, su resultado (consejo, 20 dic: el momento de más emoción a bordo); eliminado, se lo dice y sale del video
    const rdr = pst && pst.me && pst.me.rider; let tt = ms > 0 ? `Largan en ${Math.ceil(ms / 1000)}` : pst && pst.run && pst.run.fin ? '¡Llegaron!' : 'Esperando la largada'; let sub = gpTilt.ok || 'Gira el celular como volante'; // (sin «Espera el ¡YA!»: el acelerador está trabado hasta que se apagan las luces)
    let res = null; // el resultado: { pl: puesto, win, fin: la final, out: eliminado }
    if (rdr && pst.phase === 'bets') { const g1 = (pst.horses[rdr.horse] || {}).grid; const lp = g1 ? g1.pos : rdr.lar; if (lp && (pst.race > (pst.first || 1) || (pst.gp && pst.gp.clas))) { tt = `Largas ${lp}.º`; sub = 'Esperando la largada'; } }
    if (gpTilt.cal) sub = 'Quédate quieto'; // mientras centra el volante (consejo, sistemas, 21 dic)
    if (rdr && pst.last && pst.phase !== 'race' && pst.phase !== 'bets') { const i = pst.last.order.findIndex((o) => o.horse === rdr.horse); if (i >= 0) res = { pl: i + 1, win: i === 0, fin: !!pst.last.final }; }
    else if (gpFinOf()) { const f = gpFinOf(); res = { pl: f.pl, win: f.win, fin: f.final, out: f.out, run: !f.done }; } // cruzó la meta: lo sabe al tiro por /drive (consejo, 21 dic)
    if (rdr && rdr.out && !(res && res.fin)) { res = { pl: res ? res.pl : 0, out: 1 }; if (!gpVid.outAt) gpVid.outAt = now; else if (now - gpVid.outAt > 8000) { gpVid.outAt = 0; gpVidSalir(); return; } } else gpVid.outAt = 0;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const big = (t, y, px, fill) => { x.font = `900 ${px}px Manrope, Arial, sans-serif`; const w = x.measureText(t).width; if (w > W - 40) x.font = `900 ${Math.floor((px * (W - 40)) / w)}px Manrope, Arial, sans-serif`; x.lineWidth = px / 6; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText(t, W / 2, y); x.fillStyle = fill || '#fff'; x.fillText(t, W / 2, y); };
    if (res) { gpResDraw(x, W, H, res, col, now); // el resultado dentro del video, grande, sin volante ni pedales (consejo, 21 dic)
      gpVidOut(); gpVidCost(performance.now() - t0); return;
    }
    // la espera: arriba el lugar de largada; la cabina se ve (solo una franja oscura detrás del texto)
    { const g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, 'rgba(6,10,30,.8)'); g.addColorStop(1, 'rgba(6,10,30,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 120); }
    x.fillStyle = col; x.fillRect(0, 0, W, 8);
    big(tt, 46, 40); x.font = '800 20px Manrope, Arial, sans-serif'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.8)'; x.strokeText(sub, W / 2, 86); x.fillStyle = sub === 'Quédate quieto' ? '#ffd84d' : '#fff'; x.fillText(sub, W / 2, 86);
    if (gpSteerIn() == null && !(rdr && rdr.out)) { gpVolOff(x, W, H, 1); gpVidOut(); return; }
    { // el volante y los pedales en vivo, para practicar (sin textos que inviten a acelerar antes del ¡YA!)
      const s = gpSteerIn() || 0; x.save(); x.translate(W / 2, H - 62); x.rotate(s * 0.9); x.strokeStyle = 'rgba(233,233,242,.9)'; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 52, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); x.fillStyle = col; x.fillRect(-4, -58, 8, 16); x.restore();
      const pd = gpPedalIn(); const pq = gpPedX(W); const bw = pq.bw; const bh = 16; const by = H - 30; const bl = pq.bl; const br = pq.br; // los mismos pedales del centro que en la carrera
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(bl - 2, by - 2, bw + 4, bh + 4); x.fillRect(br - 2, by - 2, bw + 4, bh + 4); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(bl, by, bw, bh); x.fillRect(br, by, bw, bh);
      x.fillStyle = '#ff3b2f'; x.fillRect(bl + bw * (1 - (pd.br || 0)), by, bw * (pd.br || 0), bh); x.fillStyle = '#2fbf5b'; x.fillRect(br, by, bw * (pd.th || 0), bh); gpPedRot(x, bl, br, by, bw, bh);
    }
    gpVidOut(); gpVidCost(performance.now() - t0);
  };
  const gpVidLoop = () => { clearTimeout(gpVid.tmo); if (!gpVid.on) return; (gpVid.pace || (gpVid.pace = gpPacer(gpVidLoop))).arm(); const fs = gpFsReal(); if (fs) gpVid.was = 1; if (Date.now() - gpVid.drew > 600 && (fs || !gpVid.drew)) gpVidWait();
    if (fs && gpNeedOn()) { if (!gpVid.deadAt || (gpV() && gpTilt.at > gpVid.deadAt)) gpVid.deadAt = Date.now(); /* /gps: solo 15 s seguidos SIN sensor (una lectura entremedio vuelve a contar) */ else if (Date.now() - gpVid.deadAt > (gpV() ? 15000 : 4000)) { gpVid.deadAt = 0; try { if (gpVid.v.webkitExitFullscreen) gpVid.v.webkitExitFullscreen(); else if (document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* sigue */ } } } else gpVid.deadAt = 0; }; // (600 ms: un celular lento que dibuja la carrera no vuelve a la pantalla de espera)
  const gpVidMake = () => {
    if (!gpVid.cv) {
      GVW = gpVidAsp(); gpVid.cv = document.createElement('canvas'); gpVid.cv.width = GVW * VQ; gpVid.cv.height = 360 * VQ; gpVid.sc = document.createElement('canvas'); gpVid.sc.width = GVW * VQ; gpVid.sc.height = 360 * VQ; gpVid.x = gpVid.sc.getContext('2d'); // 1600 x 900: más nítido (Cote, 21 dic; consejo, 21 dic)
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.className = 'gp-video';
      document.body.appendChild(v); gpVid.v = v;
      v.addEventListener('webkitendfullscreen', () => { gpRevAt = 0; setTimeout(gpRevive, 1600); }); // al salir: el sensor sigue y el video también (para volver con un toque)
          }
    if (!gpVid.v.srcObject) { let stream = null; try { stream = gpVid.cv.captureStream ? gpVid.cv.captureStream(30) : null; } catch (e) { stream = null; } if (!stream) return false; gpVid.v.srcObject = stream; }
    return true;
  };
  // al primer toque en «Activa» (consejo, sistemas, 21 dic): el video ya parte (play) dentro de ese mismo toque, así en el
  // toque siguiente la pantalla completa entra de inmediato, dentro del gesto
  const gpVidPrep = () => { try { if (!gpUsaVideo() || !gpVidMake()) return; if (!gpVid.on) gpVidWait(); const pl = gpVid.v.play(); if (pl && pl.catch) pl.catch(() => {}); } catch (e) { /* sigue */ } };
  const gpVideoOn = () => {
    gpWheelOn(true); gpAudOn();
    if (!gpUsaVideo()) return false; // con pantalla completa de la página (Android y otros), sin video
    if (!gpVidMake()) return false;
    gpVid.on = true; gpVid.drew = 0; gpVidWait(); gpVidLoop(); document.documentElement.classList.add('gp-vid');
    const v = gpVid.v;
    const enter = () => { try { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); else if (v.requestFullscreen) v.requestFullscreen().then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e2) { /* sigue */ } }).catch(() => {}); } catch (e) { /* sigue */ } };
    // con el video ya andando, entra en el mismo toque (el iPhone solo deja la pantalla completa dentro del toque); la primera vez, al partir
    if (v.readyState >= 1 && !v.paused) enter(); else { const pl = v.play(); if (pl && pl.then) pl.then(enter).catch(() => {}); else enter(); }
    return true;
  };
  // Los otros autos en el celular del piloto (Cote, 19 dic: «no me aparecen los otros autos»): en la pista solo se ven los que
  // van poco adelante; el espejo muestra los que vienen atrás y el mapa chico, a todos en el óvalo (el propio, más grande)
  let gpMap = null;
  const gpExtras = (x, W, H, S, others, hs, color, M, V, sinEspejo) => {
    const ext = (h) => { const o = hs.find((q) => q.horse === h); return o ? o.color : '#ccc'; };
    // el espejo: arriba al medio, los que vienen hasta 25 metros atrás (con la vista 3D, el espejo es de verdad: gp3dDraw)
    if (!sinEspejo) {
    // (27 dic: en la vista 2D de respaldo del Grand Prix, donde va el retrovisor de la 3D: arriba al centro, pegado al borde, 8 a 1; gpsEspejoR)
    const er = gpV() ? gpsEspejoR(W, H) : null; const mw = er ? er.w : W * 0.25; const mh = er ? er.h : H * 0.11; const mx = (W - mw) / 2; const my = er ? 0 : H * 0.14;
    x.save(); x.fillStyle = 'rgba(20,24,40,.82)'; x.strokeStyle = '#111'; x.lineWidth = 3; x.beginPath(); x.rect(mx, my, mw, mh); x.fill(); x.stroke(); x.beginPath(); x.rect(mx, my, mw, mh); x.clip();
    others.map((o) => ({ o, z: S.d - o.d })).filter((q) => q.z > -1.1 && q.z < 25).sort((a, b) => b.z - a.z).forEach((q) => {
      const k = 1 - Math.max(0, q.z) / 25; const w = mw * (0.08 + 0.2 * k); const ln = -((q.o.horse % 5) - 2) * 0.22; // en el espejo, al revés
      const cx = mx + mw / 2 + ln * mw * (0.4 + 0.6 * k); const cy = my + mh * (0.45 + 0.35 * k);
      x.fillStyle = '#111'; x.fillRect(cx - w * 0.55, cy - w * 0.12, w * 0.2, w * 0.3); x.fillRect(cx + w * 0.35, cy - w * 0.12, w * 0.2, w * 0.3);
      x.fillStyle = ext(q.o.horse); x.fillRect(cx - w * 0.38, cy - w * 0.25, w * 0.76, w * 0.38); x.fillRect(cx - w * 0.5, cy + w * 0.1, w, w * 0.12);
    });
    x.restore();
    }
    // el mapa: abajo a la derecha, el óvalo con todos los autos
    if (!gpMap) { const q = laneRect(geoFor(1600, 900, 'full'), 2); gpMap = []; for (let i = 0; i <= 80; i++) gpMap.push(pointAt(q, i / 80)); }
    const bw = W * 0.2; const bh = bw * 0.5625; const bx = W - bw - W * 0.02; const by = H - bh - H * 0.04; const sc = bw / 1600;
    const at = (d) => { const f = ((((d / M) * V) % 1) + 1) % 1; const q = gpMap[Math.round(f * 80)]; return [bx + q.x * sc, by + q.y * sc]; };
    x.save(); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = Math.max(2, bw * 0.03); x.beginPath(); gpMap.forEach((q, i) => { const px = bx + q.x * sc; const py = by + q.y * sc; if (i) x.lineTo(px, py); else x.moveTo(px, py); }); x.stroke();
    const r = Math.max(3, bw * 0.035);
    others.forEach((o) => { const [px, py] = at(o.d); x.fillStyle = ext(o.horse); x.beginPath(); x.arc(px, py, r, 0, 2 * Math.PI); x.fill(); });
    const [mx2, my2] = at(S.d); x.fillStyle = color; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(mx2, my2, r * 1.7, 0, 2 * Math.PI); x.fill(); x.stroke();
    x.restore();
    gpHud(x, W, H, S);
  };
  // Lo que el piloto necesita saber, encima de la vista (consejo del Grand Prix, 20 dic): el acelerador (una barra con la
  // marca del neutro y el punto de ahora), la batería del público (y «⚡ ¡BATERÍA!» cuando le llega), cuánto le lleva al de
  // adelante y al de atrás (en segundos), «¡Pasaste a X!» / «¡Te pasó X!», el aspirado (líneas de viento) y el aviso del muro
  const gpHud = (x, W, H, S) => {
    const now = Date.now(); const u = H / 360;
    x.save(); x.textBaseline = 'middle';
    // (sin la barra de inclinación de la izquierda: repetía los pedales del centro; consejo, 21 dic)
    // la batería del público
    const on = S.batOn > 0; const cx = W - 62 * u; const cy = H * 0.64; const cw = 90 * u; const ch = 22 * u; // a la derecha (entre el espejo y el mapa) y azul: no se confunde con el acelerador verde, que va al centro (Cote, 21 dic)
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(cx - cw / 2 - 4 * u, cy - ch / 2 - 4 * u, cw + 8 * u, ch + 8 * u);
    x.strokeStyle = '#fff'; x.lineWidth = 2 * u; x.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch); x.fillStyle = '#fff'; x.fillRect(cx + cw / 2, cy - ch / 4, 4 * u, ch / 2);
    x.fillStyle = on ? '#ffd84d' : '#36b7ff'; x.fillRect(cx - cw / 2 + 2 * u, cy - ch / 2 + 2 * u, (cw - 4 * u) * (on ? 1 : Math.min(1, (S.bat || 0) / 100)), ch - 4 * u);
    // (sin el rótulo de turbo listo: el turbo sale solo al llenarse; Cote, 26 dic)
    { const bt0 = on ? '⚡ TURBO' : `${S.bat || 0} %`; x.font = `900 ${(gpV() && bt0.length > 6 ? 10.5 : 13) * u}px Manrope, Arial, sans-serif`; // (con margen dentro del marco)
      x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 4 * u; x.strokeStyle = 'rgba(0,0,0,.9)'; x.strokeText(bt0, cx, cy + 1); x.fillStyle = '#fff'; x.fillText(bt0, cx, cy + 1); } // en blanco con contorno: se lee también en 0 % (consejo, 21 dic)
    // con el turbo encendido, los bordes de la pantalla brillan del color del turbo y se achican a medida que se acaba
    if (S.tu && now < S.tu.to) { const left = Math.max(0, (S.tu.to - now) / (S.tu.ms || 3000)); const bw = (8 + 10 * left) * u; const col = S.tu.k === 'perdido' ? 'rgba(160,160,160,' : S.tu.k === 'perfecto' ? 'rgba(255,216,77,' : 'rgba(54,183,255,'; const a = 0.35 + 0.25 * Math.abs(Math.sin(now / 90));
      if (gpV()) gpsBordeSuave(x, W, H, col, a, bw * 4); else { x.fillStyle = `${col}${a})`; x.fillRect(0, 0, W, bw); x.fillRect(0, H - bw, W, bw); x.fillRect(0, 0, bw, H); x.fillRect(W - bw, 0, bw, H); } }
    // (el «⚡ ¡TURBO!» va como aviso en la franja de arriba, no sobre la calzada: gpAviso; consejo, 21 dic)
    // (al de adelante y al de atrás, y «¡Pasaste!»: una sola vez, con nombre y color, en gpBattle; consejo, 21 dic)
    // (el rebufo va escrito arriba a la izquierda, sin líneas de viento sobre las tribunas ni el pasto: gpBattle; consejo, 21 dic)
    // el muro o el pasto cerca: destello rojo en el borde de ese lado (/gps ronda 8, Cote: «Que no aparezcan esas barras rojas a los costados cuando estás derrapando»: en /gps no se dibujan; las ruedas forzándose se oyen y vibran, gp-sonido.js)
    if (!gpV() && now - (S.warn || 0) < 150 && Math.floor(now / 120) % 2) { x.fillStyle = 'rgba(255,40,20,.45)'; if (S.lat > 0) x.fillRect(W * 0.94, 0, W * 0.06, H); else x.fillRect(0, 0, W * 0.06, H); }
    gpVolOff(x, W, H, u);
    x.restore();
  };
  // Volante apagado (Cote por Duet, 20 dic: «No se mueve mi auto», «No toma ningún control de mi teléfono»): sin sensor el
  // auto no se mueve, así que se avisa en grande, encima de todo
  const gpVolOff = (x, W, H, u) => {
    if (gpSteerIn() != null || gpEspejo()) return; // (en el espejo de las capturas no hay sensor)
    x.save(); x.fillStyle = 'rgba(200,16,24,.92)'; x.fillRect(0, H * 0.3, W, H * 0.4);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `900 ${Math.round(34 * u)}px Manrope, Arial, sans-serif`; x.fillText('⚠ VOLANTE APAGADO', W / 2, H * 0.44);
    x.font = `800 ${Math.round(18 * u)}px Manrope, Arial, sans-serif`; x.fillText('En un momento vuelves a la pantalla para activarlo', W / 2, H * 0.57);
    x.restore();
  };
  // Las peleas del piloto, 4 veces por segundo: cuánto le lleva al de adelante y al de atrás (en segundos) y quién pasó a
  // quién (solo si la diferencia pasa de 0,3 toques y se mantiene 0,5 s)
  const gpRace = (S, now, M, V) => {
    void M; void V; if (now - (S.raceAt || 0) < 250) return; S.raceAt = now;
    const el = (now - S.oAt) / 1000; const hs = (pst && pst.horses) || [];
    const os = S.o.map((o) => ({ h: o[0], d: o[1] + o[2] * Math.min(1, el), v: o[2] }));
    const ahead = os.filter((o) => o.d > S.d).sort((a, b) => a.d - b.d)[0]; const behind = os.filter((o) => o.d <= S.d).sort((a, b) => b.d - a.d)[0];
    S.gaps = { a: ahead ? (ahead.d - S.d) / Math.max(1, S.v) : null, b: behind ? (S.d - behind.d) / Math.max(1, behind.v) : null };
    const pos = S.pos || (S.pos = {}); const place = 1 + os.filter((o) => o.d > S.d).length;
    for (const o of os) {
      const diff = S.d - o.d; if (Math.abs(diff) <= 0.3) continue;
      const side = diff > 0 ? 1 : -1; const p = pos[o.h] || (pos[o.h] = { side, cand: side, at: now });
      if (side !== p.cand) { p.cand = side; p.at = now; }
      if (p.cand !== p.side && now - p.at >= 500) { p.side = p.cand; const h = hs.find((q) => q.horse === o.h); const nm = h ? h.hname : ''; S.msg = { t: p.side > 0 ? `¡Pasaste a ${nm}! P${place + 1} → P${place}` : `¡Te pasó ${nm}!`, at: now, good: p.side > 0 }; }
    }
  };
  // /gps (consejo, 22 dic): la franja de arriba a todo el ancho; la velocidad nunca se monta con la etapa o el reloj (se mide
  // cada texto y, si no cabe, se achica la letra); con la vista 3D, el lugar y la vuelta van solo en la pantallita del volante
  // /gps (consejo, 22 dic): el movimiento de lado, como mucho v · tan(10°) (v en m/s; lat en medios anchos de pista)
  const GPS_MEDIO = (window.GP_PLANO && window.GP_PLANO.datos && window.GP_PLANO.datos.pista && window.GP_PLANO.datos.pista.medioAncho) || 17.35;
  // /gps ronda 8 (Cote, 22 dic: «que el auto siempre sea un estorbo, que uno tenga que pasar por el lado»): en el celular, el
  // auto propio contra los otros (os: { d, lat, v } ya adelantados a esta hora; md: largo y ancho del auto; Lv: la vuelta).
  // Si lat0 (el lado antes de doblar) ya estaba libre del otro y ahora lo toca de lado, se queda a SU lado, pegado (no lo
  // atraviesa de lado); si lo toca por detrás, queda a un largo detrás (hit: el de adelante). El de atrás lo resuelve el servidor.
  const gpsEstorbo = (d, lat, lat0, os, md, Lv) => {
    let hit = null;
    for (let i = 0; i < os.length; i++) {
      const o = os[i]; let gap = o.d - d; gap -= Math.round(gap / Lv) * Lv;
      if (Math.abs(gap) >= md.largo || Math.abs(o.lat - lat) >= md.ancho) continue;
      if (Math.abs(o.lat - lat0) >= md.ancho - 1e-6) lat = o.lat + (lat0 > o.lat ? 1 : -1) * md.ancho;
      else if (gap > 0) { d += gap - md.largo; hit = o; }
    }
    return { d, lat, hit };
  };
  const gpsLatTope = (vlat, vms) => { const tope = (Math.max(0, vms) * Math.tan((10 * Math.PI) / 180)) / GPS_MEDIO; return Math.max(-tope, Math.min(tope, vlat)); };
  // los pedales a los lados del volante (consejo, 22 dic: la barra del freno y el acelerador no tapan el volante ni su pantallita)
  const gpPedX = (W) => (gpV() ? { bw: 110, bl: Math.round(W * 0.37) - 110, br: Math.round(W * 0.63) } : { bw: 120, bl: W / 2 - 124, br: W / 2 + 4 });
  const gpsBarra = (x, W, txt, d3, esp) => {
    // ronda 5 (diseñador, punto 12): el km/h siempre en el mismo lugar, con cifras de ancho fijo (se mide con «888 km/h»)
    // ronda 7 (Cote, 22 dic: «No tiene que ir a la izquierda, tiene que ir al centro. Arriba al centro»): el retrovisor va arriba
    // al centro (esp: su rectángulo, gpsEspejoR; sin esp, el del video de 360 de alto) y los km/h pasan a la izquierda de la
    // franja (después del lugar, si lo hay), donde antes iba el espejo. Nada se cruza con la caja del espejo: si el texto de la
    // derecha («ÚLTIMA VUELTA», «Vuelta lanzada · ⏱ …») es largo, se achica su letra, no el espejo
    const left = d3 ? '' : txt.pos; const right = d3 && txt.fase === 'carrera' && !/Meta|ÚLTIMA/.test(txt.lap) ? '' : txt.lap; const mid = '888 km/h';
    const P = 14; const G = 22; const M = 12; const ew = (esp ? esp.w : Math.min(W * 0.2, 150)) + 6; const e0 = (W - ew) / 2; const e1 = e0 + ew;
    let f = 26; let wl = 0; let wr = 0; let wm = 0; let fr = 26;
    for (; f >= 12; f -= 1) { x.font = `900 ${f}px Manrope, Arial, sans-serif`; wl = left ? x.measureText(left).width : 0; wm = x.measureText(mid).width; if (P + wl + (wl ? G : 0) + wm <= e0 - M) break; }
    if (right) for (; fr >= 10; fr -= 1) { x.font = `900 ${fr}px Manrope, Arial, sans-serif`; wr = x.measureText(right).width; if (W - P - wr >= e1 + M) break; }
    const a = P + wl + (wl ? G : 0); const b = e0 - M; const cx = a + wm / 2;
    x.textAlign = 'right'; if (right) { const f0 = x.fillStyle; if (/ÚLTIMA/.test(right)) x.fillStyle = '#ffd84d'; x.fillText(right, W - P, 23); x.fillStyle = f0; } /* (ronda 7: la última vuelta, en amarillo y solo aquí) */
    x.font = `900 ${f}px Manrope, Arial, sans-serif`; x.textAlign = 'left'; if (left) x.fillText(left, P, 23);
    const dw = x.measureText('8').width; const n0 = cx - wm / 2 + 3 * dw; const ds = String(txt.kmh == null ? '' : txt.kmh).slice(-3);
    x.textAlign = 'center'; for (let k = 0; k < ds.length; k++) x.fillText(ds[ds.length - 1 - k], n0 - (k + 0.5) * dw, 23); x.textAlign = 'left'; x.fillText(' km/h', n0, 23);
    return { f, fr, a, b, cx, wm, wl, wr, n0, dw, e0, e1 };
  };
  window.__gpsBarra = gpsBarra; // (para la prueba: que no se monten)
  // /gps ronda 7, el retrovisor (Cote, 22 dic: «El retrovisor está muy abajo, tapa el campo visual; tiene que estar más arriba»
  // y después: «No tiene que ir a la izquierda, tiene que ir al centro. Arriba al centro»): arriba al centro, pegado al borde de
  // arriba como un retrovisor de verdad (su marco parte en y 0), al 20 % del ancho (como mucho 150 x 30 en el video de 360 de
  // alto). No baja al horizonte (con la cámara v5, y≈100-125 de 390). Los km/h van a la izquierda (gpsBarra; sin video, gps.css)
  // ronda 8 (Cote, 23 dic, jugando en su iPhone: «Un retrovisor que esté arriba, pero pegado al borde» y «Para que no tape el
  // campo visual»): la imagen del espejo parte en y 0, sin el marco de arriba (el marco de 3 px y la franja oscura dejaban un
  // espacio entre el borde de la pantalla y el espejo), y más delgado: 8 a 1 (antes 5 a 1), con el centro de lo que ve la
  // cámara de atrás (sin estirar). Su borde de abajo (con el marco) queda sobre el horizonte de la recta (window.__gpsHz)
  const gpsEspejoR = (W, H) => { const k = H / 360; const w = Math.min(W * 0.2, 150 * k); return { x: (W - w) / 2, y: 0, w, h: w / 8, m: 3 }; };
  const gpsEsp = { cv: null, q: 1, dom: false };
  const gpsEspDraw = (x, W, H) => {
    const e = gpsEsp; const cv = e.cv; e.cv = null; if (!cv) return; const r = gpsEspejoR(W, H); const q = e.q; const sh = (320 * r.h) / r.w;
    x.save(); x.fillStyle = '#0d0e12'; x.fillRect(r.x - r.m, 0, r.w + 2 * r.m, r.h + r.m); // el marco: a los lados y abajo (arriba, el borde de la pantalla)
    x.translate(r.x + r.w, r.y); x.scale(-1, 1); x.drawImage(cv, 0, (360 + (64 - sh) / 2) * q, 320 * q, sh * q, 0, 0, r.w, r.h); x.restore();
  };
  window.__gpsEspejoR = gpsEspejoR; // (para la prueba: fuera de la franja del horizonte)
  // La vista del piloto en el video: la pista, y encima el lugar, la velocidad, la vuelta, la cuenta y el freno
  let gpFrenoAt = 0; // desde cuándo el piloto está casi detenido con el pedal en freno (el aviso «Inclina hacia adelante para acelerar»)
  const gpVidDraw = (S, others, hs, color, now, M, V, txt) => {
    const t0 = performance.now(); gp3dQ = VQ;
    const x = gpVid.x; const W = GVW; const H = 360; x.setTransform(VQ, 0, 0, VQ, 0, 0);
    const d3 = gp3dDraw(x, W, H, S, others, hs, color, now, M, V, null, true); if (!d3) gpScene(x, W, H, S, others, hs, color, now, M, V); x.setTransform(VQ, 0, 0, VQ, 0, 0);
    if (gpV()) { if (d3) gpsVelFx(x, W, H, S, now); gpsMotor(S, !!(pst && pst.run) && !S.fin); } // /gps ronda 4b: encima de la imagen 3D, debajo del volante y del HUD
    gpExtras(x, W, H, S, others, hs, color, M, V, d3);
    if (now - S.flash < 350) { x.fillStyle = `rgba(255,60,40,${0.45 * (1 - (now - S.flash) / 350)})`; x.fillRect(0, 0, W, H); }
    if (gpV()) { const gr = x.createLinearGradient(0, 0, 0, 66); gr.addColorStop(0, 'rgba(0,0,0,.56)'); gr.addColorStop(0.45, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, W, 66); } else { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, W, 44); } // /gps ronda 7: la franja, en degradado (sin el corte a 44)
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = '900 26px Manrope, Arial, sans-serif';
    if (gpV()) { x.save(); x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 6; gpsBarra(x, W, txt, d3, gpsEspejoR(W, H)); x.restore(); gpsEspDraw(x, W, H); } else { x.textAlign = 'left'; x.fillText(txt.pos, 14, 23); x.textAlign = 'right'; x.fillText(txt.lap, W - 14, 23); x.textAlign = 'center'; x.fillText(`${txt.kmh} km/h`, W / 2, 23); }
    if (txt.cd) { const cy = /^[0-9]+$/.test(txt.cd) ? H * 0.58 : H * 0.42; x.font = '900 64px Manrope, Arial, sans-serif'; x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.6)'; x.strokeText(txt.cd, W / 2, cy); x.fillText(txt.cd, W / 2, cy); } // la cuenta, más abajo: deja ver las luces del pórtico
    if (gpTilt.cal) { x.save(); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(W / 2 - 150, H * 0.73 - 22, 300, 44); x.fillStyle = '#ffd84d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 26px Manrope, Arial, sans-serif'; x.fillText('Quédate quieto', W / 2, H * 0.73 + 1); x.restore(); } // mientras centra el volante
    // (Cote, 22 dic: sin «salida en falso» ni «Espera el ¡YA!»: durante el semáforo el acelerador está trabado y al apagarse las luces se destraba)
    // «Inclina hacia adelante para acelerar» (Cote, 27 dic, tras Frida: dos pilotos quedaron 15 a 25 s frenando con el celular
    // parado sin saber cómo partir; eligió el aviso, el freno y los puntos de inclinación quedan igual): sale con el auto casi
    // detenido y el pedal en la zona de freno por más de 1,5 s, ya sin cuenta regresiva ni centrado; se va al acelerar
    { const pb = gpPedalIn(); const lento = !txt.cd && !gpTilt.cal && (pb.br || 0) > 0.1 && (Number(S.v) || 0) * (S.k || 1) * GP_KMH < 15;
      if (!lento) gpFrenoAt = 0; else if (!gpFrenoAt) gpFrenoAt = now;
      if (gpFrenoAt && now - gpFrenoAt > 1500) { x.save(); x.font = '900 24px Manrope, Arial, sans-serif'; const t = 'Inclina hacia adelante para acelerar'; const tw = Math.min(W - 24, x.measureText(t).width + 32); x.fillStyle = 'rgba(0,0,0,.7)'; x.fillRect(W / 2 - tw / 2, H * 0.6 - 24, tw, 48); x.fillStyle = '#ffd84d'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (x.measureText(t).width > W - 40) x.font = `900 ${Math.floor(24 * (W - 40) / x.measureText(t).width)}px Manrope, Arial, sans-serif`; x.fillText(t, W / 2, H * 0.6 + 1); x.restore(); } }
    { // los dos pedales en vivo, sin texto (Code 0 por Cote, 20 dic): el freno rojo a la izquierda y el acelerador verde a la derecha, como en la calibración
      const pd = gpPedalIn(); const pq = gpPedX(W); const bw = pq.bw; const bh = 16; const by = H - 30; const bl = pq.bl; const br = pq.br; // al centro (Cote, 21 dic: «el acelerador al centro de la pantalla»)
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(bl - 2, by - 2, bw + 4, bh + 4); x.fillRect(br - 2, by - 2, bw + 4, bh + 4);
      x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(bl, by, bw, bh); x.fillRect(br, by, bw, bh);
      x.fillStyle = '#ff3b2f'; x.fillRect(bl + bw * (1 - Math.min(1, Math.max(pd.br || 0, Number(S.br) || 0))), by, bw * Math.min(1, Math.max(pd.br || 0, Number(S.br) || 0)), bh); x.fillStyle = '#2fbf5b'; x.fillRect(br, by, bw * (pd.th || 0), bh);
      gpPedRot(x, bl, br, by, bw, bh);
    }
    if (txt.post) txt.post(x, W, H);
    gpVidOut(); gpVid.drew = now; gpVidCost(performance.now() - t0);
  };
  // Un autito chocador visto desde atrás (los de adelante en la pista, en la vista 2D de respaldo), como en la 3D (Cote, 27
  // dic): la carrocería redonda del color del equipo, su goma negra gruesa abajo y el conejo con sus orejas (antes, un Fórmula 3)
  const gpCarBack = (ctx, x, y, w, col) => {
    const h = w * 0.5; ctx.save(); ctx.translate(x, y); ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(-w * 0.07, -h * 1.62, w * 0.045, w * 0.15, -0.15, 0, 2 * Math.PI); ctx.fill(); ctx.beginPath(); ctx.ellipse(w * 0.07, -h * 1.62, w * 0.045, w * 0.15, 0.15, 0, 2 * Math.PI); ctx.fill(); // las orejas
    ctx.beginPath(); ctx.arc(0, -h * 1.12, w * 0.15, 0, 2 * Math.PI); ctx.fill(); // la cabeza del conejo
    ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.47, h * 0.5, 0, Math.PI, 2 * Math.PI); ctx.fill(); // la carrocería
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(-w * 0.1, -h * 0.78, w * 0.2, h * 0.1, 0, 0, 2 * Math.PI); ctx.fill(); // el brillo
    ctx.fillStyle = '#0b0b0d'; ctx.fillRect(-w * 0.5, -h * 0.5, w, h * 0.42); // la goma
    ctx.restore();
  };
  // La vista desde la cabina (la del celular del piloto y el recuadro «a bordo» de la pantalla grande): S = { d, lat, steer },
  // others = los otros autos [{ horse, d }], hs = los caballos del estado (para el color), pk = la pista de esta carrera.
  // Como una cámara en el auto (Cote, 19 dic: «Tiene que ser como que hubiera una cámara. En el auto, desde el punto de vista
  // del piloto, él tiene que ver las ruedas… ver los autos pasar por al lado… el público que está pegado a la pista… como una
  // gradería… los colores, porque de lo contrario parece otro juego»; «no tiene sentido que la pista tenga tres… o cuatro
  // carriles y en la simulación no se vea eso»): la misma pista de la pantalla grande (sus colores, sus 5 carriles, los
  // pianos de las curvas, el pasto con banderines afuera y el centro morado), las graderías con gente pegadas a la pista en
  // las curvas, los otros autos en su carril (también los que van al lado) y, abajo, la nariz, las ruedas y el alerón.
  // La vista a bordo en 3D (public/gp3d.js con three.js en public/vendor/three.min.js). Cote, 20 dic, probando el Grand Prix:
  // «la vista tiene que ser mucho mejor. Desde el celular. Mucho mejor.» / «yo te pedí que fuera como parecido a iRacing. Y se
  // parece más a un juego de los años 70 o 80.» / «Pero prefiero aspirar más lejos.» Se carga solo con el modo Grand Prix (el
  // celular del piloto y el recuadro «a bordo» de la pantalla grande), y todo el escenario se arma de una vez antes de la
  // largada. Si el celular no tiene WebGL (o falla), queda la vista de antes (gpScene).
  // GP VISTA CEL
  // El celular del piloto (Code 0, 22 dic: «Cote la quiere como iRacing y la va a probar desde su celular»): la vista a
  // bordo 3D nueva (la cabina del FF1600) si el celular puede. Al cargar se mira si hay WebGL; después se miden los cuadros
  // por segundo en ventanas de 3 s (la primera no cuenta: ahí se arma la escena). Con menos de 24 cps primero pasa a la vista
  // liviana (a 1x, sin espejos) y, si sigue lento, a la vista a bordo 2D de siempre (gpScene), sin avisar y sin cortar nada:
  // el volante, la clasificación por toques y los botones siguen encima.
  // La vista mínima (Cote, 27 dic, tras ver en Frida varios Android del público caer a la versión antigua: «buscar una forma
  // de que el juego les ande más parecido a la realidad»): antes de rendirse, un paso más en 3D: 'minima' (a 0,6x, sin
  // espejos, sin efectos, sin sombras, sin los haces de luz y con menos público lejos; gp3d.js, S.minima). Un celular de gama
  // baja anda a unos 20 cps y se juega bien, así que la vista mínima solo cae a la 2D con menos de 17 cps (GP_CPS_2D). Con
  // menos de 17 cps en la 3D completa salta directo a la mínima. La ventana que sigue a cada cambio no cuenta (se acomoda la
  // escena), y 5 cuadros seguidos de más de 1/4 s (un celular a 1-4 cps) cuentan como una ventana lenta; una pausa de 1 s o
  // más (la pestaña oculta) no cuenta
  const GP_CPS_MIN = 24; const GP_CPS_VENTANA = 3000; const GP_CPS_2D = 17; const GP_Q_MINIMA = 0.6;
  const gpHayWebGL = (doc) => {
    try {
      const c = doc.createElement('canvas'); const g = c.getContext('webgl') || c.getContext('experimental-webgl'); if (!g) return false;
      const x = g.getExtension ? g.getExtension('WEBGL_lose_context') : null; if (x) x.loseContext(); return true;
    } catch (e) { return false; }
  };
  const gpCpsMide = (e, gap) => { // e: { w, k, n, paso }; paso: '3d', 'liviana', 'minima' o '2d'
    const juzga = (cps) => {
      e.ult = Math.round(cps * 10) / 10; e.n += 1; if (e.n === 1) return e.paso; // la primera ventana (al armar o tras un cambio) no cuenta
      const antes = e.paso;
      if (e.paso === '3d') { if (cps < GP_CPS_2D) e.paso = 'minima'; else if (cps < GP_CPS_MIN) e.paso = 'liviana'; }
      else if (e.paso === 'liviana') { if (cps < GP_CPS_MIN) e.paso = 'minima'; }
      else if (cps < GP_CPS_2D) e.paso = '2d';
      if (e.paso !== antes) e.n = 0; return e.paso;
    };
    if (e.paso === '2d' || !(gap > 0) || gap >= 1000) { e.lg = 0; return e.paso; }
    if (gap >= 250) { e.lg = (e.lg || 0) + 1; if (e.lg < 5) return e.paso; e.lg = 0; e.w = 0; e.k = 0; return juzga(1000 / gap); }
    e.lg = 0; e.w += gap; e.k += 1; if (e.w < GP_CPS_VENTANA) return e.paso;
    const cps = (e.k * 1000) / e.w; e.w = 0; e.k = 0; return juzga(cps);
  };
  // FIN GP VISTA CEL
  const gp3dCps = { w: 0, k: 0, n: 0, paso: '3d' };
  let gp3dEng = null; const gp3dPerf = { t: 0, a: 0, n: 0, lite: false, min: false }; let gp3dSt = 0; // 0 sin cargar, 1 cargando, 2 lista, -1 sin 3D
  const gpCelBajo = () => gp3dCps.paso === 'minima' || gp3dCps.paso === '2d'; // el celular del piloto ya bajó a la vista mínima (o a la 2D desde ella)
  let gp3dQ = 0; // la escala de la vista 3D que pide el video del piloto (la de su lienzo, VQ); 0 = la de siempre (1,5)
  const GP_PISTA_M = 1042; // el largo de la vuelta en la vista 3D: 1 unidad = 4,17 m con 250 por vuelta (750 en 3 vueltas), así la velocidad que se ve es la del indicador (GP_KMH 15; consejo, 20 dic: con 625 m se veía al 60 %)
  const gp3dLoad = () => {
    if (gp3dSt) return; gp3dSt = 1;
    if (!gpHayWebGL(document)) { gp3dSt = -1; return; } // sin WebGL: la vista a bordo 2D (gpScene)
    const add = (src, then) => { const el = document.createElement('script'); el.src = src; el.async = true; el.onload = then; el.onerror = () => { gp3dSt = -1; }; document.head.appendChild(el); };
    const make = () => {
      try {
        const q = laneRect(geoFor(1600, 900, 'full'), 2);
        gp3dEng = window.GP3D.create({ path: (f) => pointAt(q, f), curve: gpCurve, lane: GP_LANE, laneLat: gpLaneLat, trackM: GP_PISTA_M });
        gp3dEng.canvas.addEventListener('webglcontextlost', () => { gp3dSt = -1; });
        gp3dSt = 2;
      } catch (e) { gp3dSt = -1; }
    };
    // primero el autito chocador aprobado (Cote, 20 dic) y el rojo hecho en 3D (GLB; Cote, 22 dic): si no carga, sigue sin él;
    // el plano maestro (gp-plano.js) antes de la vista 3D
    const g5 = () => { if (window.GP3D) make(); else add('/gp3d.js', make); };
    // la vista a bordo v5 (Cote, 22 dic): antes de crear la vista 3D, el decodificador y los GLB livianos de SU color (gp-pov.js);
    // mientras bajan, o si la descarga se detiene, la vista 2D (gpScene); si llegan tarde, pasa a la v5 igual (consejo, 22 dic)
    const gpsPropio = () => { const mh = pst && pst.me && pst.me.rider ? pst.me.rider.horse : -1; const h = ((pst && pst.horses) || []).find((x) => x && x.horse === mh); return h ? h.color : null; };
    let gpsPovTarde = false;
    const gPov = () => { const pv = () => window.GPPov.cargar(window.THREE, (ok) => { if (ok) { if (gpsPovTarde && gp3dSt === -1) gp3dSt = 1; gpsPovTarde = false; g5(); } else if (gp3dSt !== 2) { gp3dSt = -1; gpsPovTarde = true; } }, { propio: gpsPropio }); if (window.GPPov) pv(); else add('/gp-pov.js', pv); };
    const g4 = () => gPov(); // (/gps v5: el celular ya no baja el GLB rojo de antes ni las manos: 1,3 MB menos; los autos son los GLB livianos)
    const then3 = () => { const g3 = () => (window.GP_PLANO ? g4() : gpPlanoAdd(g4)); if (window.GPAuto3D) g3(); else add('/gp-auto3d.js', g3); };
    if (window.THREE) then3(); else add('/vendor/three.min.js', then3);
  };
  // dibuja la vista 3D en ctx (cubriendo W x H) y, si se pide, el espejo de verdad arriba al medio; false si todavía no hay 3D
  // la misma hora y la misma luz en todas las vistas del Grand Prix (Code 0, 22 dic): a bordo siempre de noche, como el tablero
  const gpNoche = (P) => (P.noche ? P : Object.assign({}, P, { noche: true }));
  // /gps ronda 4b (Code 0, 22 dic, punto 28, opción 3: el plano y el encuadre aprobados NO se tocan): la sensación de
  // velocidad sube con efectos en la vista a bordo: la vibración y el lente del turbo en gp3d.js (S.velFx); aquí, encima de la
  // imagen 3D y debajo del volante dibujado y del HUD, las rayas del asfalto a los lados, las rayas de velocidad solo en los
  // bordes, la estela y el brillo del turbo, y el motor que sube de tono con la velocidad. En el modo liviano o bajo 24 cps se
  // apagan la vibración y las rayas de los bordes.
  const GPS_VEL = { cpsMin: 24, cpsVuelve: 28, vuelveMs: 3000, pruebaMs: 5000, borde: 0.42, motor: [110, 190], motorVol: 0.11 }; // (ronda 5, S7: el motor desde 110 Hz y más fuerte, para el parlante del celular)
  const gpsFx = { fps: 30, t: 0, ph: 0, liv: false, e: { on: true, desde: 0, ok: 0, bloq: false } };
  // ronda 5 (fiesta, F2 y F3): los efectos tienen margen, como los espejos: se apagan bajo 24 cps y vuelven solo con 28 o más
  // sostenidos 3 s; y nunca son lo que manda el celular a la vista liviana: si al estar encendidos (los primeros 5 s, al
  // empezar o al volver) el celular no llega a 28, se apagan y quedan apagados. e: { on, desde, ok, bloq }; fps: el promedio
  const gpsFxPaso = (e, fps, now, lite) => {
    if (!e.desde) e.desde = now;
    if (lite) { e.on = false; e.ok = 0; return e.on; }
    if (e.on) { if (fps < GPS_VEL.cpsMin) { e.on = false; e.ok = 0; } else if (now - e.desde < GPS_VEL.pruebaMs && fps < GPS_VEL.cpsVuelve) { e.on = false; e.ok = 0; e.bloq = true; } return e.on; }
    if (e.bloq || fps < GPS_VEL.cpsVuelve) { e.ok = 0; return e.on; }
    if (!e.ok) e.ok = now; if (now - e.ok >= GPS_VEL.vuelveMs) { e.on = true; e.desde = now; e.ok = 0; }
    return e.on;
  };
  const gpsTurbo = (S, now) => !!(S && S.tu && now < S.tu.to && S.tu.k !== 'perdido');
  const gpsU = (S) => Math.max(0, Math.min(1, ((S && S.v) || 0) * ((S && S.k) || 1) / 16)); // la misma u de gp3d.js (velocidad / tope)
  // ronda 5 (simracing S5, diseñador 6): sin rayas dibujadas encima (caían sobre el pasto y el muro, con un punto fijo al
  // centro): la textura del asfalto y los pianos de la vista 3D, más seguidos a bordo (gp3d.js, VEL_DET), dan la velocidad
  // anclada a la pista; aquí solo un oscurecido suave desde los bordes, más fuerte con la velocidad, y con el turbo el brillo
  // del turbo (gpExtras) en degradado. Nunca al centro, ni sobre el volante o el HUD (se dibuja antes que ellos)
  const gpsVelFx = (x, W, H, S, now) => {
    const u = gpsU(S); if (gpsFx.liv || u < 0.05) return;
    const a = GPS_VEL.borde * u * u; gpsBordeSuave(x, W, H, 'rgba(0,0,0,', a, Math.min(W, H) * 0.3);
  };
  // el motor del celular: sube de tono con la velocidad; solo si el audio ya está encendido (primer toque: gpAudOn) y sin ?mudo
  let gpsMot = null;
  const GPS_FIN_FRENA_S = 3; // /gps ronda 8b: tras la meta, de la máxima a 0 en 3 s (frena suave)
  const gpsMotor = (S, on) => {
    if (window.GPSonido && window.GPSonido.activo()) return; // (ronda 7: con gp-sonido.js suena su motor de karting; este queda de respaldo)
    if (!gpV() || !gpAC || /[?&]mudo/.test(location.search)) return;
    try {
      const ac = gpAC; const t = ac.currentTime;
      if (!gpsMot) { if (!on) return; const o1 = ac.createOscillator(); const o2 = ac.createOscillator(); const f = ac.createBiquadFilter(); const g = ac.createGain(); o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; o1.connect(f); o2.connect(f); f.connect(g); g.connect(ac.destination); o1.start(); o2.start(); gpsMot = { o1, o2, f, g }; }
      const hz = gpsMotorHz(gpsU(S), gpsTurbo(S, Date.now()));
      gpsMot.o1.frequency.setTargetAtTime(hz, t, 0.08); gpsMot.o2.frequency.setTargetAtTime(hz * 1.5, t, 0.08); gpsMot.f.frequency.setTargetAtTime(500 + hz * 6, t, 0.1);
      gpsMot.g.gain.setTargetAtTime(on ? GPS_VEL.motorVol : 0, t, on ? 0.12 : 0.25);
    } catch (e) { gpsMot = null; }
  };
  const gpsMotorHz = (u, tur) => GPS_VEL.motor[0] + (GPS_VEL.motor[1] - GPS_VEL.motor[0]) * Math.max(0, Math.min(1, u)) + (tur ? 14 : 0); // el tono sigue a v
  const gp3dDraw = (ctx, W, H, S, others, hs, color, now, M, V, pk, espejo, cel) => {
    if (gp3dSt !== 2) return false;
    const key = pk || pistaOf(pst); let cv = null;
    // un celular lento (consejo, 20 dic): si dibuja a menos de ~22 cuadros por segundo, sin espejos (ya no pasa a la vista sin 3D)
    const tn = performance.now(); const gap = gp3dPerf.t ? tn - gp3dPerf.t : 0; gp3dPerf.t = tn;
    if (gpV() && cel) { if (gap > 0 && gap < 1000) gpsFx.fps = gpsFx.fps * 0.9 + 100 / gap; const era = !gpsFx.liv; gpsFx.liv = !gpsFxPaso(gpsFx.e, gpsFx.fps, Date.now(), gp3dPerf.lite); if (era && gpsFx.liv) { gp3dCps.w = 0; gp3dCps.k = 0; } } // /gps (F3): primero se apagan los efectos; la ventana de 3 s cuenta desde ahí
    if (cel && !(gpV() && !gpsFx.liv)) { const paso = gpCpsMide(gp3dCps, gap); if (paso === '2d') { gp3dSt = -1; return false; } gp3dPerf.lite = paso !== '3d'; gp3dPerf.min = paso === 'minima'; } // el celular del piloto: 3D, liviana, mínima o 2D (GP VISTA CEL)
    else if (gap > 0 && gap < 250) { gp3dPerf.a = gp3dPerf.a ? gp3dPerf.a * 0.95 + gap * 0.05 : gap; gp3dPerf.n += 1; if (gp3dPerf.n > 90 && gp3dPerf.a > 45) { if (!gp3dPerf.lite) { gp3dPerf.lite = true; gp3dPerf.n = 0; gp3dPerf.a = 0; } } /* lento: sin espejos, pero siempre en 3D */ }
    if (gp3dEng.setW && gpV()) gp3dEng.setW(Math.max(640, Math.min(880, (360 * W) / H))); // /gps: la vista 3D del ancho de la pantalla
    if (gp3dEng.setQ) gp3dEng.setQ(gp3dPerf.min ? GP_Q_MINIMA : gp3dQ || (gp3dPerf.lite ? 1 : 1.5)); // en el video, a la escala del video (1280 x 720 o más; 640 x 360 solo en el modo liviano); si no, lento: a la resolución de antes
    try { cv = gp3dEng.render(Object.assign({}, S, gp3dPerf.lite ? { sinEspejos: true, sinLados: true } : {}, cel ? { pocaGente: true } : {}, gp3dPerf.min ? { minima: true } : {}, gpV() && espejo ? { velFx: { liv: gpsFx.liv, turbo: gpsTurbo(S, now) } } : {}), others, hs, color, now, M, V, gpNoche(PISTAS[key] || PISTAS.base), key); } catch (e) { gp3dSt = -1; return false; }
    const q = gp3dEng.q || 1; const sw = gp3dEng.gw || 640; const k = Math.max(W / sw, H / 360); const dw = sw * k; const dh = 360 * k;
    ctx.drawImage(cv, 0, 0, sw * q, 360 * q, (W - dw) / 2, (H - dh) / 2, dw, dh);
    if (espejo && gpV() && !gp3dPerf.lite) { gpsEsp.cv = cv; gpsEsp.q = q; gpsEsp.dom = !!cel; } // /gps ronda 7: el espejo va arriba a la izquierda, encima de la franja (gpsEspDraw)
    else if (espejo && !(gpV() && gp3dPerf.lite)) { // el espejo (/gps, F1: en el modo liviano no hay espejo, ni su marco): lo que ve una cámara hacia atrás, dado vuelta como un espejo
      // solo el del medio, al 25 % del ancho (consejo, 21 dic: sin los dos de los costados, que repetían lo mismo)
      const mw = W * 0.25; const mh = mw / 5; const mx = (W - mw) / 2; const my = Math.max(88, H * 0.245); // bajo la franja de avisos y luces (consejo, 21 dic)
      ctx.save(); ctx.fillStyle = '#0d0e12'; ctx.fillRect(mx - 3, my - 3, mw + 6, mh + 6);
      ctx.translate(mx + mw, my); ctx.scale(-1, 1); ctx.drawImage(cv, 0, 360 * q, 320 * q, 64 * q, 0, 0, mw, mh); ctx.restore();
    }
    return true;
  };
  // Adelantar se nota (Cote, 20 dic: «en la vista a bordo se tienen que ver los otros autos cerca, y adelantar a alguien tiene
  // que ser algo entretenido (ver al rival al lado, pasarlo, que se note)»): cuando un rival va al lado, una flecha con su color
  // y su nombre en ese costado; al pasarlo (o al ser pasado), un cartel grande «¡Pasaste a …!» / «Te pasó …», un zumbido y una
  // vibración corta.
  let gpAC = null;
  if (!window.GPSonido && document.head) { const el = document.createElement('script'); el.src = '/gp-sonido.js'; el.async = true; document.head.appendChild(el); } // /gps ronda 7: el sonido del celular del piloto (gp-sonido.js)
  const gpsSonOn = () => { if (!gpV()) return; gpAudOn(); if (window.GPSonido && gpAC) window.GPSonido.iniciar(gpAC); }; // dentro del toque de «Toca aquí» (la regla de audio del iPhone)
  const gpAudOn = () => { try { if (!gpAC) { const A = window.AudioContext || window.webkitAudioContext; if (A) gpAC = new A(); } if (gpAC && gpAC.state === 'suspended') gpAC.resume(); } catch (e) { gpAC = null; } };
  const gpWhoosh = (good) => {
    if (!gpAC) return;
    try {
      const ac = gpAC; const n = Math.floor(ac.sampleRate * 0.6); const b = ac.createBuffer(1, n, ac.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / n);
      const src = ac.createBufferSource(); src.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.3; const t = ac.currentTime;
      f.frequency.setValueAtTime(good ? 350 : 1900, t); f.frequency.exponentialRampToValueAtTime(good ? 1900 : 350, t + 0.55);
      const g = ac.createGain(); g.gain.value = 0.6; src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t);
    } catch (e) { /* sin sonido */ }
  };
  const gpBoostSnd = () => { // el empujón de la batería: un tono que sube
    if (!gpAC) return;
    try {
      const ac = gpAC; const t = ac.currentTime; const o = ac.createOscillator(); const g = ac.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(720, t + 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.65);
    } catch (e) { /* sin sonido */ }
  };
  // mpu: metros de la vista 3D por cada unidad de distancia. El spotter (experto en simracing, 20 dic): la marca del costado
  // mientras un auto va al lado (a menos de 5 m, en el carril vecino), «P3 → P2» durante 1,5 s y los segundos al de adelante
  // y al de atrás.
  // Los avisos de la cabina (consejo, 21 dic): uno solo a la vez, en la franja de arriba bajo los indicadores, 1,5 s como
  // máximo y nunca sobre la calzada; el nuevo reemplaza al anterior. kind: 'ok' (verde), 'mal' (rojo), 'turbo' (amarillo)
  const GP_AVISO_MS = 1500;
  const gpAviso = (bt, t, kind, c) => { bt.msg = { t, kind: kind || 'ok', c: c || '', at: Date.now() }; };
  // Las 5 luces rojas de la largada, la misma cuenta en la tele, el GC y la cabina (consejo, 21 dic): se encienden de a una
  // y se apagan todas juntas en el «¡YA!». ms = lo que falta para largar
  const gpLucesN = (ms) => (ms > 0 ? Math.min(5, Math.max(1, 5 - Math.floor((ms - 1) / 1000))) : 0); // las 5 luces rojas, una por segundo (5 s antes de la largada, con las luces de Kennedy: Code 4, 22 dic)
  const gpLuces2D = (x, W, y, n, u) => { // el panel de las luces, arriba al medio de la cabina
    const r = 11 * u; const gap = 30 * u; const w = gap * 5 + 10 * u; const x0 = W / 2 - w / 2;
    x.save(); x.fillStyle = 'rgba(8,8,12,.92)'; x.fillRect(x0, y, w, r * 2 + 12 * u);
    for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(x0 + 5 * u + gap * (i + 0.5), y + r + 6 * u, r, 0, 2 * Math.PI); x.fillStyle = i < n ? '#ff2a1f' : '#3a1414'; x.fill(); }
    x.restore();
  };
  const gpBattle = (bt, x, W, H, S, others, hs, now, go, place, mpu) => {
    void place;
    const nm = (h) => { const o = hs.find((q) => q.horse === h); return o ? { n: soloNombre(o.name) || o.hname || '', c: o.color || '#ccc' } : { n: '', c: '#ccc' }; };
    const fit = (t, max, px, w0) => { x.font = `${w0 || 900} ${px}px Manrope, Arial, sans-serif`; const w = x.measureText(t).width; if (w > max) { x.font = `${w0 || 900} ${Math.max(10, Math.floor((px * max) / w))}px Manrope, Arial, sans-serif`; } };
    const latOf = (o) => (o.lat != null ? o.lat : gpLaneLat(o.horse));
    const vms = Math.max(5, (S.v || 0) * (S.k || 1) * mpu); // mi velocidad en m/s, para pasar metros a segundos
    const top = Math.max(46, H * 0.128); // la franja de arriba, bajo los indicadores
    let ahead = null; let behind = null; const sides = [];
    others.forEach((o) => {
      const dz = (o.d - S.d) * mpu;
      if (dz > 0 && (!ahead || dz < ahead.dz)) ahead = { o, dz }; if (dz <= 0 && (!behind || dz > behind.dz)) behind = { o, dz };
      const dl = latOf(o) - S.lat;
      if (Math.abs(dz) < 5 && Math.abs(dl) < 0.75 && Math.abs(dl) > 0.05) sides.push({ o, left: dl < 0 });
    });
    const rows = [];
    const gpsF = gpV() ? ((pst && pst.gp && pst.gp.fase) || '') : null; // /gps (consejo, 22 dic): ▲/▼ solo en la carrera y solo con el intervalo medido
    if (go && (gpsF === null || gpsF === 'carrera')) { // a la izquierda, arriba (fuera de la calzada): los segundos al de adelante y al de atrás, el rebufo y quién va al lado
      const sec = (q) => (Math.abs(q.dz) / vms).toFixed(1); /* con punto, como todo el Grand Prix (Code 0, 22 dic) */
      // Grand Prix sin tap: en la carrera, los intervalos son los de gp.tab (los mismos de la tele); si no hay, la cuenta local
      const tb = S.gtab; const me0 = tb && tb.find((x) => x.h === S.gh);
      const t1 = me0 && tb.find((x) => x.pos === me0.pos - 1); const t2 = me0 && tb.find((x) => x.pos === me0.pos + 1);
      const ss = (ms) => (Math.abs(ms) / 1000).toFixed(1);
      if (me0 && gpsF !== null) { if (t1 && me0.int != null && me0.int > 0 && !me0.lv) rows.push([`▲ ${nm(t1.h).n}  +${(me0.int / 1000).toFixed(3)} s`, nm(t1.h).c]); if (t2 && t2.int != null && t2.int > 0 && !t2.lv) rows.push([`▼ ${nm(t2.h).n}  −${(t2.int / 1000).toFixed(3)} s`, nm(t2.h).c]); }
      else if (gpsF !== null) { /* sin la tabla, nada (nunca una cuenta a ojo) */ }
      else if (me0) { if (t1 && me0.int != null) rows.push([`▲ ${nm(t1.h).n}  +${ss(me0.int)} s`, nm(t1.h).c]); if (t2 && t2.int != null) rows.push([`▼ ${nm(t2.h).n}  −${ss(t2.int)} s`, nm(t2.h).c]); }
      else { if (ahead) rows.push([`▲ ${nm(ahead.o.horse).n}  +${sec(ahead)} s`, nm(ahead.o.horse).c]); if (behind) rows.push([`▼ ${nm(behind.o.horse).n}  −${sec(behind)} s`, nm(behind.o.horse).c]); }
      if (S.dk > 0.1 && S.v * (S.k || 1) * GP_KMH > 60) rows.push(['REBUFO · detrás de otro auto, vas más rápido', '#9fe3ff']);
      sides.forEach((q) => rows.push([`${q.left ? '◀' : '▶'} Al lado: ${nm(q.o.horse).n}`, nm(q.o.horse).c]));
      rows.forEach((r, i) => { const bw = W * 0.24; const by = (gpV() ? (window.__gps ? top : top + 28 /* en vivo (consejo, 26 dic): bajo el «km/h», sin montarse */) : top + 40) + i * 26; x.save(); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(8, by, bw, 22); x.fillStyle = r[1]; x.fillRect(8, by, 5, 22); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; fit(r[0], bw - 16, 14, 800); x.fillText(r[0], 16, by + 12); x.restore(); });
    }
    // las luces de la largada (las mismas del GC) y el «¡YA!»
    const ms = pst && pst.run && !pst.run.fin ? (S.ms0 != null ? S.ms0 : myStart() - snow()) : -9999; // (S.ms0: la misma hora del cuadro que el texto de la espera, así nunca salen juntos)
    if (ms > 0 && ms < 6000) { gpLuces2D(x, W, top, gpLucesN(ms), Math.max(0.8, H / 400)); return; }
    if (ms <= 0 && ms > -900) { x.save(); x.fillStyle = 'rgba(25,150,70,.94)'; x.fillRect(W * 0.3, top, W * 0.4, 36); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 28px Manrope, Arial, sans-serif'; x.fillText('¡YA!', W / 2, top + 19); x.restore(); return; }
    const m = bt.msg; if (m && now - m.at > GP_AVISO_MS) bt.msg = null;
    if (!bt.msg) return;
    const age = now - m.at; const fade = age > GP_AVISO_MS - 300 ? Math.max(0, (GP_AVISO_MS - age) / 300) : 1;
    x.save(); x.globalAlpha = fade;
    const bw = W * 0.5; const bh = 36; const bx = (W - bw) / 2;
    x.fillStyle = m.kind === 'ok' ? 'rgba(25,150,70,.94)' : m.kind === 'turbo' ? 'rgba(20,24,40,.94)' : 'rgba(200,40,45,.94)'; x.fillRect(bx, top, bw, bh);
    if (m.c) { x.fillStyle = m.c; x.fillRect(bx, top, 8, bh); }
    x.fillStyle = m.kind === 'turbo' ? '#ffd84d' : '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'; fit(m.t, bw - 24, 22); x.fillText(m.t, W / 2, top + bh / 2 + 1);
    x.restore();
  };
  const GP_CROWD = ['#e94a5a', '#f4bf5a', '#4fa3ff', '#2fb35a', '#9b5de5', '#ff8a3d', '#f2f2f2', '#ff5fa2'];
  // 4 carriles (Cote, 22 dic): lat ±1 son los bordes de la pista; el auto, del ancho del carril (0,9 × 8,675 m), va con su
  // centro hasta GP_LAT_MURO del medio ancho (gp-fisica.js; el servidor lo manda en st.gp.med). Antes, 5 carriles y 0,82.
  const GP_LANE = 1; const GP_CARR = 4;
  const gpCarrLat = (i) => -1 + (2 * (((i % GP_CARR) + GP_CARR) % GP_CARR) + 1) / GP_CARR; // el centro del carril i (0 = el de adentro)
  const gpLaneLat = (horse) => (gridLat[horse] != null ? gridLat[horse] : gpCarrLat(horse)); // el carril de cada auto, como en la pantalla grande (el 0 adentro)
  // el golpe del choque suena (gp-sonido.js escucha 'gp-choque'; fuerza de 0 a 1)
  const gpChoqueSuena = (fuerza) => { try { window.dispatchEvent(new CustomEvent('gp-choque', { detail: { fuerza } })); } catch (e) { /* sin sonido */ } };
  const gpMed = (st) => (st && st.gp && st.gp.med) || { carriles: 4, ancho: 0.45, largo: 3.27, latMuro: 0.775 };
  // La vista a bordo 2D de respaldo, parecida a la 3D (Cote, 27 dic, tras ver en Frida varios Android caer a la versión
  // antigua: «Por último, la versión vieja modificarla para que se parezca un poquito más a la versión que tenemos»): de noche
  // como la 3D (el cielo de gp3d.js), el asfalto gris iluminado por los focos (los colores de la pista de esta carrera,
  // aclarados como con GP_ASFALTO_NOCHE), los pianos rojos y blancos en toda la vuelta, la línea amarilla adentro, el pasto
  // verde a los dos lados, la barrera y el muro de bloques rojos y blancos, la tribuna gris con gente y las torres de luz; los
  // otros autos y el propio, autitos chocadores del color de su equipo (el de los otros con su conejo), y el volante redondo
  // con los guantes del equipo. Sin los banderines ni el centro morado de antes (no están en la 3D). Solo rellenos planos (sin
  // sombras ni filtros): corre rápido en un celular lento
  const GP2D = { cielo: ['#0b0f22', '#3a4670'], pasto: ['#2b8733', '#267a2e'], piano: ['#e3141c', '#f6f4ee'], muro: ['#f2f2f4', '#d9161e'], tribuna: ['#4a4e5e', '#434759'], fondo: '#2c3044', amarilla: '#e9c93a', torre: '#5b606b', foco: '#fffbe8', halo: 'rgba(255,250,225,.16)' };
  const gp2dAsf = {}; // el asfalto de cada pista, aclarado como con la luz de los focos
  const gpAclara = (hex, t) => { const n = parseInt(String(hex).slice(1), 16); const f = (c) => Math.round(c + (210 - c) * t); return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const gpScene = (ctx, W, H, S, others, hs, color, now, M, V, pk) => {
      const key = pk || pistaOf(pst); const P = PISTAS[key] || PISTAS.base;
      const asf = gp2dAsf[key] || (gp2dAsf[key] = [gpAclara(P.a[0], 0.2), gpAclara(P.a[1], 0.2)]);
      const f0 = (S.d / M) * V; const kHere = gpCurve(f0);
      ctx.save(); ctx.clearRect(0, 0, W, H);
      // el peralte: en la curva todo se inclina (el auto va apoyado en la pared del óvalo)
      const roll = kHere * 0.14 - S.steer * 0.02; ctx.translate(W / 2, H * 0.5); ctx.rotate(roll); ctx.translate(-W / 2, -H * 0.5);
      const hy = H * 0.4; const X = W * 0.6; // el horizonte y el ancho de la mirada
      const sky = ctx.createLinearGradient(0, -H * 0.3, 0, hy); sky.addColorStop(0, GP2D.cielo[0]); sky.addColorStop(1, GP2D.cielo[1]); ctx.fillStyle = sky; ctx.fillRect(-W, -H, W * 3, hy + H);
      ctx.fillStyle = GP2D.pasto[1]; ctx.fillRect(-W, hy, W * 3, H * 2); // el pasto (adentro y afuera, como en la 3D)
      // al fondo, la tribuna con gente y las torres de luz con su foco
      ctx.fillStyle = GP2D.fondo; ctx.fillRect(-W, hy - H * 0.1, W * 3, H * 0.1);
      for (let i = 0; i < 90; i++) { const x = ((i * 41 - f0 * 900) % (W * 2) + W * 2) % (W * 2) - W * 0.5; ctx.fillStyle = GP_CROWD[i % GP_CROWD.length]; ctx.fillRect(x, hy - H * 0.085 + (i % 4) * H * 0.018, 3, 3); }
      for (let i = 0; i < 4; i++) {
        const x = ((i * W * 0.55 - f0 * 500) % (W * 2) + W * 2) % (W * 2) - W * 0.5; ctx.fillStyle = GP2D.torre; ctx.fillRect(x, hy - H * 0.26, 3, H * 0.16);
        ctx.fillStyle = GP2D.halo; ctx.beginPath(); ctx.arc(x + 1.5, hy - H * 0.27, H * 0.07, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = GP2D.foco; ctx.fillRect(x - 9, hy - H * 0.28, 21, 6);
      }
      // la pista, de lejos hacia cerca
      let x = 0; let dx = 0; const pts = [];
      const camX = S.lat * GP_LANE * 1.05;
      for (let i = 0; i <= GP_N; i++) {
        const z = i * GP_SEG; const k = gpCurve(((S.d + z) / M) * V);
        const sc = 1.4 / (z + 1.4); const sy = hy + (H - hy) * sc * 1.05; const sx = W / 2 + (x - camX * (1 - i / GP_N * 0.2)) * sc * X;
        pts.push({ sx, sy, w: sc * X * 1.05, sc, z, k }); dx += k * 0.012; x -= dx; // la curva es a la izquierda: el óvalo gira siempre hacia adentro
      }
      const quad = (x1, x2, x3, x4, y1, y2, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y1); ctx.lineTo(x4, y2); ctx.lineTo(x3, y2); ctx.closePath(); ctx.fill(); };
      const band = (a, b, f1, f2, col) => quad(a.sx + a.w * f1, a.sx + a.w * f2, b.sx + b.w * f1, b.sx + b.w * f2, a.sy, b.sy, col); // una franja entre f1 y f2 (en medios anchos)
      const pared = (a, b, f, alto, col) => { const xa = a.sx + a.w * f; const xb = b.sx + b.w * f; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(xa, a.sy); ctx.lineTo(xb, b.sy); ctx.lineTo(xb, b.sy - b.w * alto); ctx.lineTo(xa, a.sy - a.w * alto); ctx.closePath(); ctx.fill(); }; // de pie en f, alto en medios anchos
      for (let i = GP_N; i > 0; i--) {
        const a = pts[i]; const b = pts[i - 1]; const seg = Math.floor((S.d + a.z) / GP_SEG); const odd = Math.floor((S.d + a.z) / 1.2) % 2;
        const pasto = odd ? GP2D.pasto[0] : GP2D.pasto[1];
        band(a, b, -1.75, -1.09, pasto); // el pasto de adentro
        band(a, b, -1, 1, odd ? asf[0] : asf[1]); // el asfalto, con los colores de esta carrera
        /* /gps (Cote, 22 dic: «sin líneas de la pista. Como en la Fórmula 1»): sin las rayas de los 4 carriles (siguen en la física) */
        const pc = GP2D.piano[seg % 2]; band(a, b, -1.09, -1, pc); band(a, b, 1, 1.09, pc); // los pianos rojos y blancos, en toda la vuelta
        band(a, b, -1, -0.975, GP2D.amarilla); band(a, b, 0.975, 1, P.borde); // las líneas del borde: amarilla adentro, la de la pista afuera
        band(a, b, 1.09, 1.3, pasto); // el pasto de afuera
        pared(a, b, -1.75, 0.05, GP2D.muro[(seg >> 1) % 2]); // la barrera de adentro, baja
        pared(a, b, 1.3, 0.14, GP2D.muro[(seg >> 1) % 2]); // el muro de afuera, de bloques rojos y blancos
        // encima del muro, la tribuna gris que sube hacia afuera, con gente cerca
        const wa = a.w * 0.14; const wb = b.w * 0.14; const xa = a.sx + a.w * 1.3; const xb = b.sx + b.w * 1.3; const ga = a.w * 0.95; const gb = b.w * 0.95;
        ctx.fillStyle = GP2D.tribuna[odd]; ctx.beginPath(); ctx.moveTo(xa, a.sy - wa); ctx.lineTo(xb, b.sy - wb); ctx.lineTo(xb + b.w * 0.9, b.sy - wb - gb); ctx.lineTo(xa + a.w * 0.9, a.sy - wa - ga); ctx.closePath(); ctx.fill();
        if (i > 6 && i < 40 && seg % 2 === 0) { // la gente: 3 filas, siempre la misma en cada lugar de la pista (no la que queda encima de la cámara)
          const p = a.w * 0.07;
          for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
            const t = (r + 0.5) / 3; const px = xa + a.w * 0.9 * t + c * a.w * 0.012 + (c - 1) * p * 0.2; const py = a.sy - wa - ga * t;
            const h0 = (seg * 7 + r * 3 + c * 5) % GP_CROWD.length; const jump = (seg + r + c + Math.floor(now / 260)) % 5 === 0 ? p * 0.35 : 0;
            ctx.fillStyle = GP_CROWD[h0]; ctx.fillRect(px - p * 0.32 + (c - 1) * p * 0.9, py - p * 1.1 - jump, p * 0.64, p * 0.8);
            ctx.fillStyle = '#f1c9a5'; ctx.fillRect(px - p * 0.2 + (c - 1) * p * 0.9, py - p * 1.5 - jump, p * 0.4, p * 0.38);
          }
        }
        const fin = Math.floor(((S.d + a.z) / M) * V) !== Math.floor(((S.d + b.z) / M) * V); // la meta a cuadros
        if (fin) { const n = 12; for (let j = 0; j < n; j++) { ctx.fillStyle = j % 2 ? '#111' : '#fff'; const xf = a.sx - a.w + (2 * a.w * j) / n; ctx.fillRect(xf, a.sy - 2, (2 * a.w) / n, Math.max(2, b.sy - a.sy + 2)); } }
      }
      // los otros autos, cada uno en su carril: los de adelante y también los que van al lado (se ven grandes, a un costado)
      const proj = (z) => {
        if (z >= 0) { const i = Math.min(GP_N - 1, Math.floor(z / GP_SEG)); const a = pts[i]; const b = pts[i + 1]; const t = z / GP_SEG - i; return { sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t, w: a.w + (b.w - a.w) * t }; }
        const sc = 1.4 / (z + 1.4); return { sx: W / 2 - camX * sc * X, sy: hy + (H - hy) * sc * 1.05, w: sc * X * 1.05 };
      };
      others.map((o) => ({ o, z: o.d - S.d })).filter((q) => q.z > -0.9 && q.z < GP_N * GP_SEG && (q.z > 0.6 || Math.abs(gpLaneLat(q.o.horse) - S.lat) > 0.35)).sort((a, b) => b.z - a.z).forEach((q) => {
        const p = proj(q.z); const h = hs.find((y) => y.horse === q.o.horse);
        gpCarBack(ctx, p.sx + gpLaneLat(q.o.horse) * GP_LANE * p.w, p.sy, p.w * 0.34, h ? h.color : '#ccc');
      });
      ctx.restore();
      // la cabina: el borde del autito y el volante (no se inclinan: van con el piloto)
      const col = color; const cw = Math.min(W * 0.34, H * 0.62);
      // el borde del autito chocador, no un fórmula (Cote, 20 dic: «no es un autochocador»): el capot redondeado del color del
      // equipo y su goma negra gruesa alrededor
      { const rx = cw * 1.25; const ry = cw * 0.5; const cy = H + ry * 0.35;
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(W / 2, cy, rx, ry, 0, Math.PI, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(W / 2 - rx * 0.15, cy - ry * 0.35, rx * 0.45, ry * 0.18, 0, Math.PI, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = '#0b0b0d'; ctx.lineWidth = Math.max(8, cw * 0.13); ctx.beginPath(); ctx.ellipse(W / 2, cy, rx, ry, 0, Math.PI, 2 * Math.PI); ctx.stroke(); }
      // el volante redondo, que gira con el celular, tomado a las 9 y a las 3 con los guantes del color del equipo y las
      // mangas blancas (como la cabina 3D); sin halo (decisión 5 de Cote, 20 dic)
      { const R = cw * 0.34; const cx = W / 2; const cy = H - R * 1.1; const ang = S.steer * 0.9; const co = Math.cos(ang); const si = Math.sin(ang);
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.lineCap = 'round';
        ctx.strokeStyle = '#141416'; ctx.lineWidth = R * 0.2; ctx.beginPath(); ctx.arc(0, 0, R, 0, 2 * Math.PI); ctx.stroke(); // el aro
        ctx.fillStyle = '#1c1c20'; ctx.fillRect(-R, -R * 0.07, 2 * R, R * 0.14); ctx.fillRect(-R * 0.07, 0, R * 0.14, R); ctx.beginPath(); ctx.arc(0, 0, R * 0.32, 0, 2 * Math.PI); ctx.fill(); // los rayos y el centro
        ctx.restore(); ctx.save(); ctx.lineCap = 'round';
        for (const s of [-1, 1]) { // las mangas blancas desde los hombros (abajo, fijos) hasta el guante, que va con el aro
          const lx = s * R * 0.98; const ly = -R * 0.1; const gx = cx + lx * co - ly * si; const gy = cy + lx * si + ly * co; const bx = cx + s * R * 2.4; const by = H + R * 0.9;
          ctx.strokeStyle = '#ececee'; ctx.lineWidth = R * 0.62; ctx.beginPath(); ctx.moveTo(gx, gy + R * 0.2); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = R * 0.5; ctx.beginPath(); ctx.moveTo(gx, gy + R * 0.15); ctx.lineTo(gx + (bx - gx) * 0.2, gy + (by - gy) * 0.2); ctx.stroke(); // el puño del guante
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(gx, gy, R * 0.3, R * 0.24, s * 0.5 + ang, 0, 2 * Math.PI); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(gx - s * R * 0.06, gy - R * 0.08, R * 0.14, R * 0.08, s * 0.5 + ang, 0, 2 * Math.PI); ctx.fill(); // el brillo del guante
        }
        ctx.lineCap = 'butt'; ctx.restore(); }
  };
  // GP DIRECTOR: a quién muestra el recuadro a bordo de la pantalla grande, como un director de transmisión (Cote, 20 dic).
  // Si dos autos van a menos de 1 s, la cámara del que ataca (el de atrás), primero las peleas por los primeros lugares; si
  // no hay pelea, el que va primero. Cada toma dura al menos 5,5 s, y 1 s más después de un adelantamiento. En la última
  // vuelta, la pelea más cerrada por el 1.º o por no quedar eliminado. cars: [{ horse, d, v }] de los que corren;
  // o: { last: última vuelta, elim: el último queda eliminado }; prev: la toma anterior (o null). Devuelve la toma nueva.
  const gpDirige = (cars, prev, now, o) => {
    const r = cars.slice().sort((a, b) => b.d - a.d); if (!r.length) return null;
    const gap = (i) => (r[i - 1].d - r[i].d) / Math.max(1, r[i].v || 0); // segundos del auto i al de adelante
    const posOf = (h) => { for (let i = 0; i < r.length; i++) if (r[i].horse === h) return i; return -1; };
    let pick = 0; let why = 'lider';
    if (o && o.last && r.length > 1) {
      pick = 1; why = 'pelea';
      const n = r.length - 1; if (o.elim && n > 1 && gap(n) < gap(1)) pick = n;
    } else { for (let i = 1; i < r.length; i++) if (gap(i) < 1) { pick = i; why = 'pelea'; break; } }
    const p0 = prev ? posOf(prev.horse) : -1;
    if (prev && p0 >= 0) {
      let until = prev.until;
      if (p0 < prev.pos) until = Math.max(until, now + 1000); // completó el adelantamiento: 1 s más para verlo
      const cut = o && o.last && !prev.last; // entra la última vuelta: se puede cortar a la pelea
      if (now < until && !cut) return { horse: prev.horse, pos: p0, at: prev.at, until, why: prev.why, last: prev.last };
      if (r[pick].horse === prev.horse) return { horse: prev.horse, pos: p0, at: prev.at, until: now, why, last: !!(o && o.last) };
    }
    return { horse: r[pick].horse, pos: pick, at: now, until: now + 5500, why, last: !!(o && o.last) };
  };
  // FIN GP DIRECTOR
  // La vista a bordo del que va primero, en un recuadro arriba a la derecha de la pantalla grande (Cote por Duet, 19 dic:
  // «¿Será posible que haya en algún lugar de la pantalla, arriba, a la derecha o algo así, que se vaya viendo el onboard del
  // primer lugar?»): la misma cabina del celular del piloto, que cambia sola al auto del nuevo líder, con su nombre y color.
  // Solo en el Grand Prix y mientras corren.
  const gpOnboard = (box) => {
    const el = document.createElement('div'); el.className = 'gp-ob'; el.hidden = true;
    el.innerHTML = '<canvas></canvas><p><i></i><b data-gpobn></b><small data-gpobk></small></p>'; box.appendChild(el);
    const cv = el.querySelector('canvas'); const ctx = cv.getContext('2d'); let W = 0; let H = 0; let raf = 0; let alive1 = true;
    let st = null; let at = 0; const sd = {}; let tk = null; let S = { d: 0, lat: 0, steer: 0, v: 0 };
    const size = () => { const r = el.getBoundingClientRect(); const k = Math.min(2, window.devicePixelRatio || 1); if (r.width < 2) return; W = r.width; H = r.height; cv.width = Math.round(W * k); cv.height = Math.round(H * k); ctx.setTransform(k, 0, 0, k, 0, 0); };
    const on = () => !!(st && st.cfg && st.cfg.modo === 'gp' && st.phase === 'race' && st.run);
    const est = (h, now) => h.d + (h.v || 0) * Math.min(1, (now - at) / 1000); // entre dos lecturas, sigue con su velocidad
    const frame = () => {
      if (!alive1) return; raf = requestAnimationFrame(frame);
      if (!on()) { if (!el.hidden) el.hidden = true; return; }
      if (el.hidden) { el.hidden = false; size(); }
      if (!W) size(); if (!W) return;
      const now = Date.now(); const hs = st.horses.filter((h) => !h.out);
      const c = st.cfg; const M = st.meta || c.metaToques || 750; const V = Math.max(1, Math.round(c.vueltas || 3));
      hs.forEach((h) => { const e = est(h, now); sd[h.horse] = sd[h.horse] == null || Math.abs(e - sd[h.horse]) > M / V / 2 ? e : Math.max(sd[h.horse], sd[h.horse] + (e - sd[h.horse]) * 0.25); }); // nunca hacia atrás (Cote, 21 dic)
      if (!hs.length) return;
      const lapN = Math.max(1, Math.floor((Math.max.apply(null, hs.map((h) => sd[h.horse])) / M) * V) + 1);
      tk = gpDirige(hs.map((h) => ({ horse: h.horse, d: sd[h.horse], v: h.v || 0 })), tk, now, { last: lapN >= V, elim: hs.length > 3 }); // el director elige la toma
      const L = hs.find((h) => h.horse === tk.horse) || hs[0]; el.setAttribute('data-horse', L.horse); box._gpObHorse = L.horse; // para la vista 3D: a quién se ve
      const k = gpCurve((sd[L.horse] / M) * V);
      S = { d: sd[L.horse], lat: L.lat != null ? L.lat : gpLaneLat(L.horse), steer: -Math.min(1, k * 0.6), v: L.v || 0, id: L.horse }; // id: al cambiar de piloto, un corte limpio
      const oth = hs.filter((h) => h.horse !== L.horse).map((h) => ({ horse: h.horse, d: sd[h.horse], lat: h.lat }));
      if (!gp3dDraw(ctx, W, H, S, oth, st.horses, L.color, now, M, V, pistaOf(st), false)) gpScene(ctx, W, H, S, oth, st.horses, L.color, now, M, V, pistaOf(st)); // la misma vista 3D del celular del piloto
      el.style.setProperty('--c', L.color);
      const n = el.querySelector('[data-gpobn]'); const t = L.name;
      if (n.textContent !== t) { n.textContent = t; n.style.fontSize = ''; const w = n.parentNode.clientWidth - 30; if (n.scrollWidth > w && w > 10) n.style.fontSize = `${Math.max(9, Math.floor(parseFloat(getComputedStyle(n).fontSize) * (w / n.scrollWidth)))}px`; } // el nombre completo, en una línea: si no cabe, se achica
      const kk = el.querySelector('[data-gpobk]'); const t2 = `A bordo del ${tk.pos + 1}.º · ${L.hname} · ${L.kmh || 0} km/h`; if (kk.textContent !== t2) kk.textContent = t2;
    };
    raf = requestAnimationFrame(frame); window.addEventListener('resize', size);
    // con el Grand Prix, la vista 3D se arma antes de que corran
    return { set(s0) { st = s0; at = Date.now(); if (s0 && s0.cfg && s0.cfg.modo === 'gp') gp3dLoad(); }, stop() { alive1 = false; cancelAnimationFrame(raf); window.removeEventListener('resize', size); if (el.parentNode) el.parentNode.removeChild(el); } };
  };
  const gpDriver = (host, sid, token, me0, color) => {
    const cv = host.querySelector('canvas'); const ctx = cv.getContext('2d'); let W = 0; let H = 0; let raf = 0; let tmo = 0; let alive1 = true;
    const S = { v: 0, d: 0, lat: 0, hit: 0, hl: 0, off: 0, th: 0, br: 0, k: 1, m: 1, sl: 0, dk: 0, bat: 0, batOn: 0, tok: 0, tu: null, tm: null, kind: 'race', steer: 0, o: [], oAt: Date.now(), flash: 0, lastT: 0, sentAt: 0, busy: false, wall: 0, msg: null, gaps: null };
    if (gpV()) window.__gpsS = S; // /gps: el estado del piloto, para las capturas de prueba (velocidad y turbo)
    if (gpV()) window.__gpsCps = gp3dCps; // y el paso de la vista (3d, liviana, minima o 2d) con sus últimos cps (GP VISTA CEL)
    if (me0 && me0.gp) { S.v = me0.gp.v || 0; S.hit = me0.gp.hit || 0; }
    { const h0 = ((pst && pst.horses) || []).find((h) => me0 && h.horse === me0.horse); if (h0) S.d = h0.d || 0; } // se recargó la página a mitad de carrera
    if (me0 && me0.horse != null) { const h1 = ((pst && pst.horses) || []).find((h) => h.horse === me0.horse); S.lat = h1 && h1.lat != null ? h1.lat : h1 && h1.grid && h1.grid.lat != null ? h1.grid.lat : gpLaneLat(me0.horse); S.id = me0.horse; } // larga donde lo pone el servidor, como en la pantalla grande: la práctica y la carrera en su cajón de la parrilla, la clasificación en la línea de meta (Cote, 27 dic); antes, siempre en su carril
    gp3dLoad(); // la vista 3D se arma ahora, antes de la largada
    const bt = { rel: {}, at: {}, msg: null }; // los adelantamientos
    const cfg = () => (pst && pst.cfg) || { gpVmax: 16, gpAcel: 4, gpFreno: 12, gpRoce: 1.5, vueltas: 3 };
    const myH = () => (pst && pst.me && pst.me.rider ? pst.me.rider.horse : -1);
    const size = () => { const r = host.getBoundingClientRect(); W = Math.max(1, host.offsetWidth || r.width); H = Math.max(1, host.offsetHeight || r.height); const k = Math.min(2, window.devicePixelRatio || 1, (gpCelBajo() ? 960 : 1280) / Math.max(W, H)); cv.width = Math.round(W * k); cv.height = Math.round(H * k); ctx.setTransform(k, 0, 0, k, 0, 0); }; // (hasta 1280 puntos de ancho: fluido también en celulares medianos; 960 en la vista mínima y en la 2D de un celular lento)
    size(); window.addEventListener('resize', size);
    // Sin pedales en la pantalla (Cote, 19 dic: «me apareció una versión en vertical… Donde tenía que apretar el acelerador desde
    // la pantalla»): el auto acelera solo y se frena inclinando el celular hacia atrás; sin pantalla completa, solo el botón para entrar
    host.onpointerdown = (e) => { if (!e.target.closest('[data-gpon]')) e.preventDefault(); };
    // (el turbo ya no se pide con los dos pulgares: es automático al llenarse la batería; Cote, 26 dic: «el piloto no tiene cómo apretar la pantalla»)
    host.addEventListener('click', (e) => { if (e.target.closest('[data-gpon]')) return; if (gpNeedOn()) { gpPermAt = Date.now(); gpWheelOn(true); } else gpRevive(); }); // en la carrera, con el volante apagado: tocar la pantalla lo vuelve a encender (el iPhone pide el permiso con un toque completo, no al apoyar el dedo)
    const guia = host.querySelector('.gp-enter');
    const send = (pre) => { gpRevive(); // en carrera también: si el sensor calla, se vuelve a escuchar
      if (S.busy || gpEspejo()) return; S.busy = true; S.sentAt = Date.now();
      api('POST', '/api/carrera/drive', { sid, token, th: pre ? gpPedalIn().th : S.th, br: S.br, hit: S.hit, hl: S.hl, off: S.off, sl: Math.round(S.sl * 100) / 100, lat: Math.round(S.lat * 100) / 100 }).then((r) => {
        S.busy = false; if (!r) return;
        if (r.fin && pst) { gpFin = { key: `${pst.gen}:${pst.race}`, pl: r.pl || 0, of: r.of || 0, win: !!r.win, final: !!r.final, out: !!r.out, done: !!r.done, meta: r.meta !== false }; S.fin = gpFin; S.th = 0; return; } // cruzó la meta: frena y ve su lugar al tiro (consejo, 21 dic)
        if (r.pos) { S.spos = r.pos; S.sof = r.of || 0; S.sposAt = Date.now(); } // su lugar, el del servidor (el mismo de la tele y el público)
        if (!r.ok) return;
        if (r.v != null) S.v += (r.v - S.v) * 0.6; if (r.m) S.m = r.m; if (r.dk != null) S.dk = r.dk; if (r.pb && !S.pbAt) S.pbAt = Date.now();
        // Grand Prix (Cote, 26 dic): la batería que llena el público; llena, el turbo sale solo (lo aplica el servidor)
        if (r.bat != null) { S.bat = r.bat; S.batOn = r.batOn || 0; }
        if (r.tu && (!S.tu || S.tu.to !== r.tu.to) && Date.now() < r.tu.to) { S.kick = Date.now(); gpAviso(bt, '⚡ ¡TURBO! Tu público llenó la batería', 'turbo'); gpBoostSnd(); if (navigator.vibrate) { try { navigator.vibrate([60, 40, 60]); } catch (e) { /* sigue */ } } }
        S.tu = r.tu || null; S.kind = r.kind || 'race'; if (r.tm) S.tm = r.tm;
        if (r.lp) S.lat = Math.max(0.01 - gpMed(pst).latMuro, Math.min(gpMed(pst).latMuro - 0.01, S.lat + r.lp)); // el empujón de lado de otro auto (el servidor lo calcula)
        if (r.cho != null) { if (S.choN != null && r.cho > S.choN && Date.now() - (S.choque || 0) > 300) { S.choque = Date.now(); gpChoqueSuena(r.chf || 0.5); if (navigator.vibrate) { try { navigator.vibrate(160); } catch (e) { /* sigue */ } } } S.choN = r.cho; } // un choque con otro auto: la cámara a bordo se sacude (gp3d.js sacude)
        if (S.tm && S.tm.laps > (S.lapsN || 0)) { S.lapsN = S.tm.laps; if (S.kind === 'prac' && S.tm.last) gpAviso(bt, `Vuelta: ${gpMs(S.tm.last)}${S.tm.best === S.tm.last ? ' · ¡tu mejor!' : ''}`, 'ok'); }
        if (r.ord) { // los adelantamientos, del orden del servidor: el mismo segundo en que la tele dice «X pasa a Y» (consejo, 21 dic)
          const me = myH(); const pv = S.ord; S.ord = r.ord; const hs1 = (pst && pst.horses) || [];
          if (pv && pv.indexOf(me) >= 0 && r.ord.indexOf(me) >= 0) {
            const nmOf = (h) => { const o = hs1.find((q) => q.horse === h); return o ? soloNombre(o.name) || o.hname : ''; }; const colOf = (h) => { const o = hs1.find((q) => q.horse === h); return o ? o.color : ''; };
            const won = r.ord.filter((h) => h !== me && pv.indexOf(h) >= 0 && pv.indexOf(h) < pv.indexOf(me) && r.ord.indexOf(h) > r.ord.indexOf(me));
            const lost = r.ord.filter((h) => h !== me && pv.indexOf(h) >= 0 && pv.indexOf(h) > pv.indexOf(me) && r.ord.indexOf(h) < r.ord.indexOf(me));
            const pm = S.pasaMem || (S.pasaMem = {}); const tnow = Date.now(); // sin ráfagas: un aviso por par de autos cada GP_PASA_MS (GP PASA)
            if (won.length && !gpPasaOk(pm, me, won[0], tnow)) won.length = 0; if (!won.length && lost.length && !gpPasaOk(pm, me, lost[0], tnow)) lost.length = 0;
            if (won.length) { gpAviso(bt, `¡Pasaste a ${nmOf(won[0])}! · ${r.ord.indexOf(me) + 1}.º`, 'ok', colOf(won[0])); gpWhoosh(true); if (navigator.vibrate) { try { navigator.vibrate([40, 40, 40]); } catch (e) { /* sigue */ } } } else if (lost.length) { gpAviso(bt, `Te pasó ${nmOf(lost[0])} · ${r.ord.indexOf(me) + 1}.º`, 'mal', colOf(lost[0])); gpWhoosh(false); if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) { /* sigue */ } } }
          }
        }
        if (r.k) S.k = r.k;
        if (r.d != null) { if (Math.abs(r.d - S.d) > 4) S.d = r.d; else S.d += (r.d - S.d) * 0.3; }
        if (r.o) { S.o = r.o; S.oAt = Date.now(); }
      }).catch(() => { S.busy = false; });
    };
    // El aviso antes del muro o del pasto (consejo del Grand Prix, 20 dic): un «rrrr» y vibración corta cada 120 ms; en el
    // iPhone (sin vibración) el sonido y un destello en el borde
    let rr = null; const rrrr = (on) => {
      try {
        if (on && !rr) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = gpDriver.ac || (gpDriver.ac = new AC()); const o = ac.createOscillator(); const g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 55; g.gain.value = 0.06; o.connect(g); g.connect(ac.destination); o.start(); rr = { o, g }; }
        if (!on && rr) { rr.o.stop(); rr = null; }
      } catch (e) { rr = null; }
    };
    const pace = gpPacer(() => frame()); // con el video: 30 cuadros parejos (requestAnimationFrame y, de respaldo, setTimeout)
    const frame = () => {
      if (!alive1) return; cancelAnimationFrame(raf); clearTimeout(tmo); pace.stop();
      if (gpVid.on && gpFsReal()) pace.arm(); else raf = requestAnimationFrame(frame); // detrás del video la página puede no recibir requestAnimationFrame
      const now = Date.now(); const dt = S.lastT ? Math.min(0.05, (now - S.lastT) / 1000) : 0; S.lastT = now;
      const c = cfg(); const run = pst && pst.run; const M = (pst && pst.meta) || 750; const V = Math.max(1, Math.round(c.vueltas || 3));
      if (!S.fin && gpFinOf()) S.fin = gpFinOf();
      const go = run && snow() >= myStart() && !run.fin && !S.fin; // ya cruzó la meta: no acelera más
      { const pd = gpPedalIn(); S.br = go ? pd.br : 0; S.th = go ? pd.th : 0; } // parado freno al 100 %, a 22,5° neutro, a 45° a fondo (GP_PEDAL; Cote, 26 dic)
      if (run && !go && !run.fin && myStart() - snow() < 1200 && now - S.sentAt >= 100) send(true); // la largada: el lado y, justo al «¡YA!», la salida perfecta (el acelerador está trabado hasta que se apagan las luces)
      S.gtab = pst && pst.gp && pst.gp.fase === 'carrera' ? pst.gp.tab : null; S.gh = myH(); // la tabla única del servidor, para los intervalos de la cabina
      if (gpEspejo() && run) { const h0 = ((pst && pst.horses) || []).find((h) => h.horse === myH()); if (h0) { S.d += ((h0.d || 0) - S.d) * 0.25; S.v = h0.v || 0; if (h0.lat != null) S.lat += (h0.lat - S.lat) * 0.25; S.bat = h0.bat || 0; S.batOn = h0.batOn ? 1 : 0; const r0 = gpRowOf(pst, myH()); if (r0) { S.spos = r0.pos; S.sposAt = now; S.tm = { cur: r0.cur, last: r0.last, best: r0.best, laps: r0.lap - 1 }; } } } // solo para las capturas de prueba: el auto de un piloto virtual
      else if (go) {
        const f = (S.d / M) * V; const kk = gpCurve(f);
        // aire sucio: pegado detrás de otro (a menos de 3 toques) en la curva, agarra menos
        const el = (now - S.oAt) / 1000; const dirty = kk > 0.5 && S.o.some((o) => { const z = o[1] + o[2] * Math.min(1, el) - S.d; return z > 0 && z < 3 && Math.abs((o[3] != null ? o[3] : 0) - S.lat) < 0.6; });
        const grip = GP_GRIP * (dirty ? 0.92 : 1);
        const push = kk * Math.pow((S.v * S.k) / (c.gpVmax * grip), 2); // la curva empuja hacia afuera (el peralte ya ayuda)
        S.kk = kk; S.push = push; S.MV = [M, V]; if (!window.__gpsCurva) window.__gpsCurva = gpCurve; // (/gps: para las pruebas del celular)
        S.sl = push > GP_STEER * 0.9 ? Math.min(1, (push - GP_STEER * 0.9) / 0.5) : 0; // pierde el agarre: patina, frena y se cruza
        const peg = gpV() && kk > 0.5 && S.lat >= gpMed(pst).latMuro - 0.03; // /gps: pegado al muro en la curva, no pasa del 52 % y el roce frena (GP_MURO_CURVA, gp-fisica.js)
        const st1 = gpStepL(S.v, S.th, S.br, S.off, dt * 1000, c, peg ? Math.min(S.m == null ? 1 : S.m, 0.52) : S.m, peg ? Math.max(1, S.sl) : S.sl); S.v = st1.v; S.d += st1.d * gpTrazadaL(S.lat, kk) * S.k;
        // autos chocadores (Cote, 22 dic: «uno pasa por encima»; ronda 8: «que el auto siempre sea un estorbo»): el auto propio nunca se monta sobre otro, tampoco entre dos avisos del servidor (el choque de verdad lo resuelve el servidor: gpChoques, continuo)
        const md = gpMed(pst); const el2 = Math.min(1, (now - S.oAt) / 1000); const Lv = M / V;
        const oss = (S.o || []).map((o) => ({ d: o[1] + o[2] * el2, lat: o[3] != null ? o[3] : 0, v: o[2] }));
        { const e = gpsEstorbo(S.d, S.lat, S.lat, oss, md, Lv); S.d = e.d; const o = e.hit; if (o && S.v > o.v + 0.3) { const f0 = Math.min(1, (S.v - o.v) / 6); S.v = o.v; if (now - (S.choque || 0) > 700) { S.choque = now; gpChoqueSuena(Math.max(0.2, f0)); if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e1) { /* sigue */ } } } } }
        const tilt = gpSteerIn(); const help = S.steer || 0; // sin sensor más de 1,5 s: mantiene el último giro, sin ayuda (consejo, 20 dic)
        S.steer = tilt == null ? help : tilt; // sin sensor no acelera (gpPedalIn) y no dobla solo: maneja solo el piloto (Cote, 19 y 20 dic: «se maneja solo… no tiene sentido poder jugar»)
        const lv = gpV() ? Math.min(1, Math.max(0, S.v) / c.gpVmax) : 0.25 + 0.75 * Math.min(1, S.v / c.gpVmax); // de lado se mueve según la velocidad (quieto casi no se corre; /gps, consejo 22 dic: quieto, nada)
        let vlat = (push + S.steer * GP_STEER) * 0.9 * lv;
        if (gpV()) vlat = gpsLatTope(vlat, S.v * S.k * (GP_PISTA_M / (M / V))); // /gps: nunca más de v · tan(10°) hacia el lado
        { const lat0 = S.lat; S.lat += vlat * dt; if (gpV()) S.lat = gpsEstorbo(S.d, S.lat, lat0, oss, md, Lv).lat; } S.yaw = S.sl ? Math.min(0.3, (S.yaw || 0) + 0.06 * (push - GP_STEER * 0.9) * dt * 10) : (S.yaw || 0) * 0.9;
        // el muro sin rebote (sim racing, 22 dic): se queda pegado al muro y pierde del 12 al 35 % según el ángulo y la velocidad
        const LM = gpMed(pst).latMuro; // el muro de afuera: la mitad del auto adentro de la pista
        if (S.lat > LM) { S.lat = LM - 0.01; if (now - (S.wall || 0) > 400) { S.hl = gpMuroL(vlat, S.v, c.gpVmax); S.hit++; S.v *= 1 - S.hl; S.flash = now; S.wall = now; gpAviso(bt, S.hl > 0.25 ? '¡Al muro!' : 'Rozaste el muro', 'mal'); if (navigator.vibrate) navigator.vibrate(S.hl > 0.25 ? 220 : 80); send(); } }
        if (S.lat < 0.01 - LM) S.lat = 0.01 - LM; // /gps (Cote, 23 dic: «ningún auto puede ir sobre el borde ni sobre el pasto»): por dentro tampoco sale del asfalto (antes −1,3)
        { const off0 = S.off; S.off = S.lat < -1.1 ? 1 : 0; if (S.off && !off0) gpAviso(bt, 'Fuera de la pista', 'mal'); } // el centro del óvalo (fuera de la pista, por adentro)
        const warn = S.lat > LM - 0.12 || S.lat < -0.95 || S.sl > 0; S.warn = warn ? now : S.warn || 0;
        rrrr(warn); if (!gpV() && warn && navigator.vibrate && now - (S.vibAt || 0) > 120) { S.vibAt = now; navigator.vibrate(15); }
        if (gpV() && window.GPSonido && window.GPSonido.vibrar) window.GPSonido.vibrar({ S, go, vmax: c.gpVmax, lim: GP_STEER * 0.9, muro: S.lat > LM - 0.12 || S.lat < -0.95 }); // /gps ronda 8: vibración leve, un pulso cada 250 ms como mucho
        if (now - S.sentAt >= 100) send();
      } else {
        rrrr(false); const h9 = gpV() && S.fin ? ((pst && pst.horses) || []).find((h) => h.horse === myH()) : null;
        if (h9 && h9.d != null) { // /gps: tras la meta el acelerador queda trabado y el auto frena suave hasta detenerse (ronda 8b, Cote, 22 dic:
          // «Después de que se acaba el juego, sigue acelerado, como al máximo»; antes rodaba al 30-45 % como en la tele); se abre a su carril como en la tele
          S.th = 0; S.br = 0; S.v = Math.max(0, S.v - (c.gpVmax / GPS_FIN_FRENA_S) * dt); S.d += S.v * dt * S.k; if (h9.lat != null) S.lat += (h9.lat - S.lat) * Math.min(1, dt * 2);
        } else if (run && (run.fin || S.fin) && S.v > 0) { S.v = Math.max(0, S.v - 8 * dt); if (S.fin) S.d += S.v * dt * 0.5; } // después de la meta frena de a poco
      }
      gpRace(S, now, M, V); draw(now, c, M, V, go);
      if (gpV() && window.GPSonido) window.GPSonido.cuadro({ S, on: !!run, go, vmax: c.gpVmax, freno: c.gpFreno, mpu: GP_PISTA_M / (M / V), vuelta: M / V, lim: GP_STEER * 0.9 }, gpAC); // /gps ronda 7: el sonido (gp-sonido.js)
    };
    const draw = (now, c, M, V, go) => {
      if (!!host._bajo !== gpCelBajo()) { host._bajo = gpCelBajo(); size(); } // la vista mínima o la 2D de un celular lento: el lienzo a 960 puntos
      const el = (Date.now() - S.oAt) / 1000; const mine = myH(); const hs = (pst && pst.horses) || [];
      const raw = S.o.length ? S.o.map((o) => ({ horse: o[0], d: o[1] + o[2] * Math.min(1, el), lat: o[3], v: o[2] })) : hs.filter((h) => !h.out && h.horse !== mine).map((h) => ({ horse: h.horse, d: h.d, lat: h.lat, v: h.v || 0 })); // lat: el carril, si la pista lo manda
      // sin tiritar (Cote, 21 dic: «el auto de adelante va tiritando cuando lo sigues de cerca»): cada lectura del servidor
      // movía al rival de golpe; ahora avanza con su velocidad y se acerca de a poco a la lectura
      const sm = S.osm || (S.osm = {}); const ddt = S.odt ? Math.min(0.1, (now - S.odt) / 1000) : 0; S.odt = now;
      const others = raw.map((o) => { const p = sm[o.horse]; let d = o.d; if (p != null && Math.abs(o.d - p) < 8) { d = p + (o.v || 0) * ddt; d += (o.d - d) * 0.12; d = Math.max(p, d); } sm[o.horse] = d; return { horse: o.horse, d, lat: o.lat }; });
      const fs = gpFsReal(); const vfs = gpVid.on && fs; host.classList.toggle('gp-fs', fs);
      { const gi = !vfs && fs && window.innerHeight > window.innerWidth ? gpVidGiro(gpOri(), (gpTilt.st.side || 1) * (gpTilt.conv || 1)) : 0; // la página quedó vertical: se gira la vista
        if ((host._gi || 0) !== gi) { host._gi = gi; host.classList.toggle('gp-g90', gi === 90); host.classList.toggle('gp-g270', gi === 270); size(); } }
      if (!fs) gpGuiaSet(guia); // sin pantalla completa no se maneja: el mismo botón «Toca aquí», paso a paso
      if (!vfs && fs) { const d3 = gp3dDraw(ctx, W, H, S, others, hs, color, now, M, V, null, true, true); if (!d3) gpScene(ctx, W, H, S, others, hs, color, now, M, V); gpExtras(ctx, W, H, S, others, hs, color, M, V, d3); if (gpV()) gpsEspDraw(ctx, W, H); }
      if (!vfs && fs && now - S.flash < 350) { ctx.fillStyle = `rgba(255,60,40,${0.45 * (1 - (now - S.flash) / 350)})`; ctx.fillRect(0, 0, W, H); }
      // los datos: lugar, velocidad y vuelta
      const kmh = Math.round(S.v * S.k * GP_KMH); const hsv = (pst && pst.horses) || []; const myd = S.d; // la misma cuenta de km/h que la tele y el GC (velocidad × 15)
      // el lugar: el del servidor (el mismo de la tele, el GC y el público; consejo, 21 dic); sin respuesta reciente, la cuenta propia
      const place = S.fin ? S.fin.pl : S.spos && now - S.sposAt < 1500 ? S.spos : 1 + others.filter((o) => o.d > myd).length; const nA = S.fin && S.fin.of ? S.fin.of : S.sof || 1 + others.length;
      const lap = Math.max(1, Math.min(V, Math.floor((myd / M) * V) + 1)); // la grilla queda antes de la meta: ahí todavía es la vuelta 1
      const fase = (pst && pst.gp && pst.gp.fase) || 'carrera'; // Grand Prix sin tap: práctica, vuelta lanzada o carrera
      if (go && fase === 'carrera' && V > 1 && lap === V && !S.ultima && !gpV()) { S.ultima = 1; gpAviso(bt, '🏁 ¡ÚLTIMA VUELTA!', 'turbo'); } // /gps ronda 7 (Code 0): «ÚLTIMA VUELTA» una sola vez, en la franja de arriba (gpsBarra), sin el cartel encima
      const cruzo = !!(gpV() && fase === 'carrera' && myd >= M); // (ronda 5: al cruzar la meta lo sabe al tiro, sin esperar la respuesta del servidor)
      const lapT = !run1() ? '' : S.fin || cruzo ? '🏁 Meta' : fase === 'practica' ? (S.tm && S.tm.best ? `Práctica · mejor ${gpMs(S.tm.best)}` : `Práctica · ⏱ ${gpMs(S.tm && S.tm.cur)}`) : fase === 'clas' ? `Vuelta lanzada · ⏱ ${gpMs(S.tm && S.tm.cur)}` : V > 1 && lap === V ? 'ÚLTIMA VUELTA' : `Vuelta ${lap}/${V}`; // las 3 vueltas, y la última se dice (consejo, 21 dic)
      if (gpV()) { // la pantallita del volante (consejo, 22 dic): en la carrera, lugar y vuelta; en la práctica y la clasificación, su lugar por tiempo y la diferencia
        const tb = S.gtab || (pst && pst.gp && pst.gp.tab) || []; const me1 = tb.find((x0) => x0.h === S.gh);
        if (!run1()) S.pant = ['—', 'LISTO']; // /gps: antes de una etapa (la configuración, «Otra carrera»), sin el lugar ni la vuelta de la carrera anterior
        else if (fase === 'clas') S.pant = me1 && me1.st === 'listo' ? [`P${me1.pos}`, me1.gap ? `+${(me1.gap / 1000).toFixed(3)}` : 'POLE'] : ['—', 'LANZADA'];
        else if (fase === 'practica') S.pant = me1 && me1.best ? [`P${me1.pos}`, me1.gap ? `+${(me1.gap / 1000).toFixed(3)}` : 'MEJOR'] : ['—', 'EN PISTA']; // (ronda 5, S3: «Práctica» una sola vez, arriba)
        else S.pant = S.fin ? [`P${place}`, S.fin.meta === false ? 'NO TERMINÓ' : 'META'] : cruzo ? [`P${me1 && me1.pos ? me1.pos : place}`, 'META'] : [`P${me1 && me1.pos ? me1.pos : place}`, `V ${lap}/${V}`]; // el lugar de la torre (el mismo que la tele y los ▲/▼)
      }
      const set = (sel, txt) => { const e = host.querySelector(sel); if (e && e.textContent !== txt) e.textContent = txt; };
      set('[data-gpkmh]', String(kmh)); set('[data-gppos]', `P${place}/${nA}`); set('[data-gplap]', lapT);
      if (gpV()) { const le = host.querySelector('[data-gplap]'); if (le && (le.textContent !== le.dataset.fit || W !== Number(le.dataset.fw))) { le.dataset.fit = le.textContent; le.dataset.fw = String(W); const r = gpsEspejoR(W, H); const mx = Math.max(40, W / 2 - r.w / 2 - 3 - 12 - 12); le.style.maxWidth = `${mx}px`; let fz = 26; le.style.fontSize = `${fz}px`; while (fz > 10 && le.scrollWidth > mx) { fz -= 1; le.style.fontSize = `${fz}px`; } } } // ronda 7: sin video, el texto de la derecha se achica antes de llegar al retrovisor del centro
      const ms = myStart() - snow(); set('[data-gpcd]', fs ? '' : pst && pst.run && pst.run.fin ? '¡Llegaron!' : ms > 0 ? `${Math.ceil(ms / 1000)}` : ''); // a pantalla completa, las luces y los avisos van en la franja de arriba
      if (!vfs && fs) { S.ms0 = null; gpBattle(bt, ctx, W, H, S, others, hs, now, go, place, GP_PISTA_M / (M / V)); if (S.fin) gpResDraw(ctx, W, H, { pl: S.fin.pl, win: S.fin.win, fin: S.fin.final, out: S.fin.out, run: !S.fin.done }, color, now); }
      { const ms3 = run1() && !pst.run.fin ? myStart() - snow() : 0; S.luces = gpLucesN(ms3); } // las 5 luces del pórtico: las mismas del GC y la tele, se apagan en el «¡ya!»
      gp3dQ = vfs ? VQ : 0;
      if (vfs && S.fin) { gpVidWait(); gpVid.drew = now; } // cruzó la meta: su resultado, al tiro
      else if (vfs) { const ms2 = myStart() - snow(); S.ms0 = ms2; gpVidDraw(S, others, hs, color, now, M, V, { post: (x2, W2, H2) => gpBattle(bt, x2, W2, H2, S, others, hs, now, go, place, GP_PISTA_M / (M / V)), pos: `P${place}/${nA}`, lap: lapT, kmh, cd: '', fase }); }
      void hsv; void go;
    };
    const run1 = () => !!(pst && pst.run);
    raf = requestAnimationFrame(frame);
    const dog = setInterval(() => { if (Date.now() - S.lastT > 250) frame(); }, 250); // el vigilante
    return { stop() { alive1 = false; cancelAnimationFrame(raf); clearTimeout(tmo); pace.stop(); clearInterval(dog); window.removeEventListener('resize', size); } };
  };
  // La estrella del público: una batería que llena toda la pantalla (Cote, 19 dic: «el celular completo ser una batería que
  // se va cargando… y cuando llega a lograrlo, sale una estrella grande»; «Del color del equipo»; «es como un generador… si
  // baja el ritmo, también baja la carga»). El celular la mueve con sus propios toques (la misma cuenta que el servidor) y
  // se iguala con el servidor en cada envío; la estrella la decide el servidor
  let charge = 0; let chargeAt = 0; let myStars = 0;
  const STAR_TAU = 5000; const STAR_K = 1.15;
  const starTps = () => (pst && pst.cfg && pst.cfg.estrellaTps) || 10;
  const chargeTick = () => {
    const now = Date.now(); const ms = chargeAt ? Math.min(1000, now - chargeAt) : 0; chargeAt = now;
    const rate = hits.filter((t) => now - t < 2000).length / 2;
    const target = Math.min(1.5, (rate / starTps()) * STAR_K); charge = Math.max(0, charge + (target - charge) * (1 - Math.exp(-ms / STAR_TAU)));
    return Math.min(0.99, charge); // el 100 % lo confirma el servidor, con la estrella
  };
  // Grand Prix (consejo, 21 dic: «una sola batería en el público»): el fondo y el número de la tarjeta son la batería del
  // EQUIPO que da el servidor (la misma de la tele, el GC y la cabina); el toque propio la sube al tiro un poquito (lo mismo
  // que suma en el servidor) y vuelve sola a la del servidor. Lleno: «⚡ TURBO» de otro color mientras dura.
  const gpBat = { v: 0, on: 0, h: null, at: 0, bump: 0, bAt: 0 };
  const gpSrvBat = (h, v, on) => {
    if (gpBat.h !== h) { gpBat.h = h; gpBat.on = 0; gpBat.bump = 0; }
    const was = gpBat.on; gpBat.v = Math.max(0, Math.min(1, v || 0)); gpBat.on = on ? 1 : 0; gpBat.at = Date.now(); gpBat.bump = 0;
    if (on && !was) starFx(); // ⚡ ¡TURBO! a toda la pantalla, al tiro (el de la tele y la cabina)
  };
  const gpTapBump = () => { const c = (pst && pst.cfg) || {}; const h = pst && pst.horses ? pst.horses.find((x) => x.horse === gpBat.h) : null; const n = Math.max(1, (h && h.sup) || 1); gpBat.bump = Math.min(0.08, gpBat.bump + 1 / ((c.barraToques || 10) * n * (c.gpBatCarga || 8))); gpBat.bAt = Date.now(); };
  const gpPubBat = () => { const ms = Date.now() - gpBat.bAt; const b = gpBat.bump * Math.exp(-Math.max(0, ms) / 1500); return gpBat.on ? 1 : Math.min(0.99, gpBat.v + b); };
  const paintBat = (on) => {
    const h = document.documentElement; let el = document.getElementById('pcr-bat');
    if (!on) { h.classList.remove('pcr-bat', 'pcr-bat-turbo'); return; }
    if (pst && pst.cfg && pst.cfg.modo === 'gp') {
      if (!el) { el = document.createElement('div'); el.id = 'pcr-bat'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><b></b>'; document.body.appendChild(el); }
      h.classList.add('pcr-bat'); h.classList.toggle('pcr-bat-turbo', !!gpBat.on);
      const v = gpPubBat(); const pc = `${Math.round(v * 100)}%`; const f = el.firstChild; if (f.style.height !== pc) f.style.height = pc;
      const t = gpBat.on ? '⚡ TURBO' : ''; if (el.lastChild.textContent !== t) el.lastChild.textContent = t;
      const mb = document.querySelector('#pcarrera [data-mybat]'); const mt = gpBat.on ? '⚡ TURBO' : `${Math.round(v * 100)} %`; if (mb && mb.textContent !== mt) mb.textContent = mt; // la tarjeta dice lo mismo que el fondo
      const ch = document.querySelector('#pcarrera [data-cheer]'); if (ch) ch.classList.toggle('gp-turbo-on', !!gpBat.on);
      return;
    }
    if (!el) { el = document.createElement('div'); el.id = 'pcr-bat'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><b></b>'; document.body.appendChild(el); }
    h.classList.add('pcr-bat');
    const v = chargeTick(); const pc = `${Math.round(v * 100)}%`; const f = el.firstChild; if (f.style.height !== pc) f.style.height = pc;
    const t = pst && pst.cfg && pst.cfg.modo === 'gp' ? '' : `⭐ ${Math.round(v * 100)} %${myStars ? ` · ${myStars} ${myStars === 1 ? 'estrella' : 'estrellas'}` : ''}`; if (el.lastChild.textContent !== t) el.lastChild.textContent = t; // Grand Prix: la batería va escrita en la tarjeta (dique 2, 20 dic), sin repetirla
  };
  setInterval(() => { // la cuenta 3, 2, 1 y «¡YA! TOCA» grande en el celular del público (consejo, 21 dic: es el momento en que todos parten a tocar)
    const el = document.querySelector('#pcarrera [data-cd3]'); if (!el) return;
    const ms = pst && pst.phase === 'race' && pst.run ? myStart() - snow() : -9999;
    const t = ms > 0 ? String(Math.min(3, Math.ceil(ms / 1000))) : ms > -1300 ? '¡YA! TOCA' : '';
    if (el.textContent !== t) { el.textContent = t; el.classList.toggle('on', !!t); el.classList.toggle('ya', ms <= 0 && !!t); }
  }, 100);
  const starFx = () => {
    try { const ac = sfx.unlock(); if (ac) trin(ac, ac.destination, ac.currentTime + 0.01); } catch (e) { /* sin sonido */ }
    charge = 0;
    const gp = pst && pst.cfg && pst.cfg.modo === 'gp'; if (gp) { try { if (navigator.vibrate) navigator.vibrate([60, 40, 120]); } catch (e) { /* sin vibración */ } }
    const fx = document.createElement('p'); fx.className = `pcr-starfx pcr-starfx-full${gp ? ' gp-turbo' : ''}`; fx.innerHTML = gp ? '<b>⚡</b><span>¡TURBO! Tu equipo llenó la batería</span>' : '<b>⭐</b><span>¡Estrella enviada a tu piloto!</span>';
    document.body.appendChild(fx); setTimeout(() => { if (fx.parentNode) fx.parentNode.removeChild(fx); }, 1800);
  };
  const myTps = () => { const now = Date.now(); hits = hits.filter((t) => now - t < 5000); const st0 = pst && pst.run ? myStart() - skew : 0; const span = Math.max(1, Math.min(5, (now - (st0 || now - 5000)) / 1000)); return hits.length / span; };
  const sendTaps = (sid, token, beat) => {
    if (taps === sent && !beat) return; // el piloto avisa aunque no toque (19 dic): así la Sala sabe si se cortó la señal y le da la inercia
    sent = taps; const n0 = taps;
    const dr = Object.keys(drop).length ? drop : undefined; drop = {}; // los toques que no se contaron y por qué, para la telemetría (consejo, 20 dic)
    api('POST', '/api/carrera/tap', { sid, token, n: taps, dr }).then((r) => {
      if (!r) return;
      // la estrella: la barrita sigue la cuenta del servidor (más lo tocado desde el envío); al llenarse, ¡trin! y la estrella
      if (r.sp != null && !r.star) charge = r.sp; // se iguala con la carga del servidor
      if (r.stars != null) myStars = r.stars;
      if (pst && pst.cfg && pst.cfg.modo === 'gp') { if (r.sp != null) gpSrvBat(r.horse, r.sp, r.batOn); } // Grand Prix: la batería del equipo, la del servidor
      else { const bt0 = $('#pcarrera [data-mybat]'); if (bt0 && r.sp != null) bt0.textContent = `${Math.round(r.sp * 100)} %`; }
      if (r.star) starFx();
      const bb = $('#pcarrera [data-mybarra]'); if (bb && r.barra != null) bb.textContent = `+${r.barra} %`;
      const bar = $('#pcarrera .pcr-turbo > i'); if (bar && r.tp != null) bar.style.width = `${Math.min(100, (r.tp / r.need) * 100)}%`;
    }).catch(() => {});
  };
  // «Eres del Equipo Rojo»: el equipo que le asignó la Sala, con su color y su piloto (Cote, 13 dic: ya no se elige)
  const myTeamHTML = (team) => (team ? `<div class="pcr-myteam" style="--c:${team.color}"><small>Eres del</small><b>${esc(team.hname)}</b><span>Piloto: ${esc(team.name)} · ${apoyaTxt(team.nb).toLowerCase()}</span></div>` : '<p class="pvote-wait">La Sala te está asignando un equipo…</p>');
  // GP SIN TAP
  // Grand Prix sin tap (22 dic; Cote por Code 0: «el TAP es algo que deberíamos quitar»; docs/gran-premio-sin-tap.md). Todo
  // lo que dibujan la tele, el GC, el piloto y el público sale de la tabla única del servidor (st.gp.tab) y de st.gp.
  const gpF = (st) => (st && st.gp) || {};
  const gpMs1 = (ms) => { const d = Math.floor(ms / 100); const m = Math.floor(d / 600); const s = (d - m * 600) / 10; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; }; /* «0:08.3», con décimas; con punto en todo el Grand Prix (Code 0, 22 dic: punto, como lo escribió Cote) */
  const gpMs = (ms) => { if (ms == null || !(ms > 0)) return '—'; const s = ms / 1000; const m = Math.floor(s / 60); const r = (s - m * 60).toFixed(3); return `${m}:${r.length < 6 ? `0${r}` : r}`; };
  const gpSeg = (ms, d) => `${(ms / 1000).toFixed(d == null ? 1 : d)}`;
  const gpGapTxt = (row) => (!row ? '' : row.lv ? (gpV() ? (row.lv === 1 ? '+1 vuelta' : `+${row.lv} vueltas`) : `+${row.lv} V`) : row.gap == null ? '—' : `+${gpSeg(row.gap, 3)}`); // (consejo, 22 dic) sin medir, «—» (nunca +0.0); siempre con milésimas
  const gpRowOf = (st, h) => { const t = gpF(st).tab; if (!t) return null; for (let i = 0; i < t.length; i++) if (t[i].h === h) return t[i]; return null; };
  const gpLeadLap = (st) => { const t = ((st && st.gp && st.gp.tab) || []).slice().sort((a, b) => a.pos - b.pos); return t.length ? Math.max(1, t[0].lap || 1) : 1; }; // la vuelta del líder: la misma fuente (st.gp.tab) para el tablero, la torre, el GC y el celular
  const gpUltima = (st) => { const g = gpF(st); return g.fase === 'carrera' && g.laps > 1 && gpLeadLap(st) >= g.laps; };
  // la fase, en palabras (arriba en la tele, en el GC y en los celulares)
  const gpFaseTxt = (st) => {
    const g = gpF(st);
    if (g.fase === 'practica') { const s = Math.max(0, Math.ceil(((g.fin || 0) - snow()) / 1000)); return snow() < (g.t0 || 0) ? 'Práctica libre' : `Práctica libre · ${mmss(s)}`; }
    if (g.fase === 'clas') return gpV() ? 'Clasificación' : 'Clasificación · vuelta lanzada'; // /gps (consejo, 22 dic): «vuelta lanzada» una sola vez (ya la dice el aviso)
    if (g.fase === 'parrilla') return 'Parrilla de largada';
    if (g.fase === 'carrera') { const n = gpLeadLap(st); return g.laps > 1 && n >= g.laps && !gpV() ? `Última vuelta · ${n} de ${g.laps}` : `Vuelta ${n} de ${g.laps}`; }
    return '';
  };
  // lo que sigue (el celular siempre dice qué hay y qué viene)
  const gpNextTxt = (st) => { const n = gpF(st).next; return n === 'practica' ? 'Ahora: práctica libre de 1 minuto' : n === 'clas' ? 'Después: la clasificación (vuelta lanzada)' : n === 'parrilla' ? 'Después: la parrilla de largada' : n === 'carrera' ? `Después: ${raceName(st)}` : ''; };
  // el valor de la fila en la tabla: la práctica, su mejor vuelta; la clasificación, su vuelta lanzada en vivo y la diferencia;
  // la parrilla, su tiempo; la carrera, la diferencia con el líder (o «+1 V»)
  const gpTabCell = (st, h, i) => {
    const g = gpF(st); const r = gpRowOf(st, h.horse);
    // una sola forma (Code 0, 22 dic): el tiempo final o la diferencia con el mejor; si todavía no cruza, «en vuelta» con el reloj chico
    const env = (t) => `<small class="gpt-env">${t ? gpMs1(t) : '—'}</small>`; /* el reloj de la vuelta en curso, en gris y chico (Code 0, 22 dic) */
    if (g.fase === 'practica') return r && r.best ? (r.gap ? `+${gpSeg(r.gap, 3)}` : gpMs(r.best)) : env(r && r.cur);
    if (g.fase === 'clas') return !r ? '' : r.st === 'listo' ? (r.gap ? `+${gpSeg(r.gap, 3)}` : gpMs(r.cur)) : env(r.st === 'lanza' ? 0 : r.cur);
    if (g.fase === 'parrilla' && g.clas && g.clas.t) { const t = g.clas.t[h.horse]; return t ? (i ? `+${gpSeg(t - g.clas.best, 3)}` : gpMs(t)) : 'Sin tiempo'; }
    if (g.fase === 'carrera') return !r ? '' : r.tur && r.tur.on ? 'TURBO' : i ? gpGapTxt(r) : 'Líder';
    return h.grid && gridYa(st) ? `Larga ${h.grid.pos}.º` : '';
  };
  // en el GC, la tarjeta de cada auto en la práctica y la vuelta lanzada: su tiempo (de gp.tab), no «V x/3»
  const gpCardT = (st, h) => { const g = gpF(st); const r = gpRowOf(st, h.horse); if (!r) return ''; /* en la tarjeta del GC va solo el tiempo (la palabra «en vuelta» no cabe junto al equipo): mejor vuelta, o el reloj de la vuelta en curso */ const m1 = gpV() ? gpMs : gpMs1; /* /gps ronda 5 (diseñador 11): siempre con milésimas */ if (g.fase === 'practica') return r.best ? gpMs(r.best) : r.cur ? m1(r.cur) : '—'; if (g.fase === 'clas') return r.st === 'listo' ? gpMs(r.cur) : r.cur ? m1(r.cur) : '—'; return ''; }; /* el tiempo hecho, con milésimas; la vuelta en curso, el reloj con décimas («0:00,9», nunca «0:00,899», que parecía una vuelta de menos de 1 s) */
  const gpPrev = (st) => { const f = gpF(st).fase; return f === 'practica' || f === 'clas'; };
  const gpBatOf = (st, h) => Math.round((gpF(st).bat || {})[h] || 0);
  // la franja de abajo de la tele y el GC: el desafío en juego, su resultado o el relato
  const gpDesStrip = (st) => {
    const g = gpF(st); const d = g.des; const r = g.desR; const now = snow();
    if (gpV() && st.phase === 'race' && g.fase === 'carrera' && st.run && st.run.start && now < st.run.start) return `<b>🚦</b> Parrilla · largan ${ordenLarga(st)}`; // /gps (consejo, 22 dic): en la cuenta, el aviso de la parrilla (no el del desafío)
    // (consejo, 27 dic) con una pregunta cada 30 s la siguiente se anuncia mucho antes: el resultado de la anterior va primero sus 6 s
    if (d && now < d.at + d.dur + 500 && !(r && now - r.at < 6000 && now < d.at)) return now < d.at ? `<b>🎮</b> ¡En tu celular! Pregunta ${d.n}: <em>${esc(d.nombre || '')}</em>` : `<b>🎮</b> Pregunta ${d.n}: <em>${esc(d.nombre || '')}</em> · ¡responde en tu celular!`;
    if (r && now - r.at < 6000) { const best = Object.keys(r.val || {}).map((k) => ({ h: Number(k), v: r.val[k] })).sort((a, b) => b.v - a.v)[0]; const hh = best && st.horses.find((x) => x.horse === best.h); return hh ? `<b>🔋</b> ${esc(r.nombre || '')}: ganó ${gpTeamC(hh)} · +${r.car && r.car[best.h] != null ? r.car[best.h] : Math.round((best.v / 100) * 25 * (r.raw ? 3 : 1))} % de batería` : ''; } // (27 dic) lo que cargó de verdad (1/3 = 33 %), no el 25 % de los desafíos de antes
    if (g.fase === 'clas') return '<b>⏱</b> Vuelta lanzada: el más rápido larga primero';
    if (gpV() && (g.fase === 'parrilla' || (st.phase === 'bets' && g.clas && g.clas.order) || (st.phase === 'race' && g.fase === 'carrera' && st.run && st.run.start && snow() < st.run.start))) return `<b>🚦</b> Parrilla · largan ${ordenLarga(st)}`; // (consejo, 22 dic: en la parrilla quedaba el aviso de la clasificación)
    if (gpUltima(st)) return '<b>🏁</b> ¡Última vuelta! ¡Mira la pantalla!';
    return '';
  };
  // el público: lo que muestra el celular entre un desafío y otro
  const gpPubIdle = (x, W, H, st, cheer) => {
    const g = gpF(st); const now = snow(); const col = cheer ? cheer.color : '#fff';
    if (window.GPDes && cheer) { const L = Math.min(W, H) * 0.42; window.GPDes.autoHoja(x, col, W / 2, H * 0.5, (now / 900) % (Math.PI * 2), L); }
    const tu = (g.tev || []).filter((e) => cheer && e.h === cheer.horse && (e.k === 'turbo' || e.k === 'perfecto') && !e.prueba && now - e.at < 4000)[0];
    if (tu) return { msg: `Batería llena: ¡turbo para ${cheer.hname.replace(/^Equipo\s+/i, '')}!`, sub: 'Lo cargaste con tus respuestas' };
    if (g.fase === 'clas') return { msg: '¡MIRA LA PANTALLA!', sub: 'La vuelta lanzada: el más rápido larga primero' };
    const r = g.desR; if (r && cheer && now - r.at < 6000 && r.val) { const v = r.car ? r.car[cheer.horse] || 0 : 0; return { msg: v > 0 ? `Tu equipo cargó +${v} %` : 'Tu equipo no acertó esta pregunta', sub: `Batería: ${gpBatOf(st, cheer.horse)} %` }; }
    if (gpUltima(st)) return { msg: '¡MIRA LA PANTALLA!', sub: 'Última vuelta' }; // ahora también hay preguntas en la última vuelta (Cote, 27 dic en la noche); el resultado va antes
    if (g.pausa) return { msg: '¡Mira la pantalla!', sub: 'Las preguntas vuelven en un momento' };
    return { msg: 'Viene una pregunta', sub: 'Cada respuesta correcta carga la batería: llena, ¡turbo para tu piloto!' };
  };
  // El conejo del equipo, arriba a la izquierda del puesto (Cote por Duet, 27 dic: «Arriba podrían siempre aparecer un monito en
  // ese espacio que hay. Un monito mirando a la izquierda… al lado donde dice primero… con su auto… si es el auto rojo, auto
  // rojo»): las 5 imágenes que mandó Cote (public/img/conejos/), la del color del equipo de esa persona
  const GP_CONEJO = { '#e5413a': 'rojo', '#3fb8ea': 'celeste', '#2fb35a': 'verde', '#f2c12e': 'amarillo', '#9b5de5': 'morado' };
  const gpConejo = (color) => { const n = GP_CONEJO[String(color || '').toLowerCase()]; return n ? `<img class="gpd-conejo" src="/img/conejos/conejo-${n}.png" alt="" width="160" height="202">` : ''; };
  const gpPubRaceHTML = (st, cheer, me) => `<div class="gpd gpd-triv" data-gpdes style="--c:${cheer.color}">
      <p class="gpd-top"><span>Tu equipo:</span> <span class="gp-tc gpd-tc" style="color:${gpTxtC(cheer.color)}">${esc(cheer.hname.replace(/^Equipo\s+/i, ''))}</span> ${gpConejo(cheer.color)}<b data-gpdpos></b></p><p class="gpd-fase" data-gpdfase>${esc(gpFaseTxt(st))}</p>
      <div class="gpd-cv"><canvas aria-hidden="true"></canvas></div>
      <p class="gpd-msg"><b data-gpdmsg></b><small data-gpdsub></small></p>
      <div class="gpd-bat"><i data-gpdbat style="width:${gpBatOf(st, cheer.horse)}%"></i><span data-gpdbatt>Batería ${gpBatOf(st, cheer.horse)} %</span></div>
      <p class="gpd-me">Tu puntaje: <b data-gpdpts>${nf(me.pts || 0)}</b> <small>· 50 por respuesta correcta + los puntos de tu equipo</small></p></div>`;
  let gpdes = null; const desOk = {}; const desNo = {}; let desUlt = null; // el resultado de cada desafío que confirmó el servidor (consejo, 26 dic)
  const gpDesMount = (box, sid, token) => {
    const el = box.querySelector('[data-gpdes]'); if (!el || !window.GPDes) return null;
    const cheerOf = () => { const me = (pst && pst.me) || {}; return pst && me.team != null ? pst.horses.find((h) => h.horse === me.team) : null; };
    const set = (sel, t) => { const e = el.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; };
    // (Cote, 26 dic: «la pantalla se mueve desde el momento que yo tengo que mover con el dedo») al arrastrar en el desafío,
    // la página no hace scroll mientras dure el desafío
    const cvb = el.querySelector('.gpd-cv'); if (cvb) cvb.addEventListener('touchmove', (e) => { if (pst && pst.gp && pst.gp.des && e.cancelable) e.preventDefault(); }, { passive: false });
    // la trivia ocupa casi toda la pantalla del celular (alternativas de 44 px o más, sin scroll en 360x640 ni 320x568):
    // html.gp-triv-on (gp-vivo.css) mientras está montada
    const H0 = document.documentElement; H0.classList.add('gp-triv-on');
    const pl = window.GPDes.mount(el, {
      now: snow, state: () => pst, color: () => { const c = cheerOf(); return c ? c.color : '#e5413a'; },
      // (consejo, 26 dic) el resultado se reintenta hasta que el servidor lo recibe, dentro del plazo del desafío (el servidor
      // guarda uno por persona: un reintento no se cuenta dos veces); «¡Listo!» solo con la confirmación del servidor
      // la trivia (Cote, 26 y 27 dic): lo que se manda es la alternativa elegida (alt 0 a 3, o -1 si se acabó el tiempo); el servidor dice si era la
      // correcta (pts 100 o 0) y cuál era (bien)
      post: (n, alt) => {
        const d0 = pst && pst.gp && pst.gp.des; const hasta = d0 && d0.n === n && d0.cierre ? d0.cierre : snow() + 5000; desUlt = n; delete desOk[n]; delete desNo[n]; // (n vuelve a 1 en un juego nuevo)
        const otra = () => { if (snow() < hasta - 300) setTimeout(manda, 700); else desNo[n] = 1; };
        // (fiesta, 26 dic) si ya llegó («recibida»), insiste hasta tener el resultado o hasta que salga la pregunta siguiente
        // (el servidor se lo da también después del cierre)
        const tope = hasta + 20000;
        const sigue = () => desUlt === n && !(pst && pst.gp && pst.gp.des && pst.gp.des.n > n) && snow() < tope;
        const insiste = () => { if (sigue()) setTimeout(manda, 700); else { delete desOk[n]; desNo[n] = 1; } };
        const recibida = () => !!(desOk[n] && desOk[n].enviada);
        const manda = () => api('POST', '/api/carrera/des', { sid, token, n, alt }).then((r) => {
          if (r && r.ok && r.bien != null) { desOk[n] = { pts: r.pts, bien: r.bien }; return; }
          // (fiesta, 26 dic) recibida, pero el resultado sale recién al terminar los 10 s: vuelve a preguntar en ese momento
          if (r && r.ok) { desOk[n] = { enviada: 1 }; setTimeout(manda, Math.max(0, (r.espera || snow()) - snow()) + 80); return; }
          if (recibida()) insiste(); else if (r && r.motivo === 'antes') otra(); else desNo[n] = 1; // tarde, otra pregunta o no le toca: no se reintenta
        }).catch(() => (recibida() ? insiste() : otra()));
        manda();
      },
      result: (n) => (desOk[n] != null ? desOk[n] : desNo[n] ? { no: 1 } : null),
      idle: (x, W, H) => gpPubIdle(x, W, H, pst, cheerOf()),
      text: (msg, sub) => {
        set('[data-gpdmsg]', msg); set('[data-gpdsub]', sub || ''); set('[data-gpdfase]', gpFaseTxt(pst));
        const c = cheerOf(); if (!c) return; const b = gpBatOf(pst, c.horse); const bi = el.querySelector('[data-gpdbat]'); if (bi && bi.style.width !== `${b}%`) bi.style.width = `${b}%`; set('[data-gpdbatt]', b >= 100 ? (gpF(pst).fase === 'carrera' ? '¡Batería llena = turbo!' : 'Batería llena para la carrera') : `Batería ${b} %`);
        const r = gpRowOf(pst, c.horse); set('[data-gpdpos]', r ? `${r.pos}.º` : ''); set('[data-gpdpts]', nf(((pst && pst.me) || {}).pts || 0));
      },
    });
    return { stop() { H0.classList.remove('gp-triv-on'); pl.stop(); }, juegos: pl.juegos };
  };
  // FIN GP SIN TAP
  window.phoneCarrera = {
    reset() { pShown = ''; },
    // la lectura de respaldo de cada 5 s (views.jugar): no si recién leyó (Code 0, 13 dic: el público lee cada 3 s)
    poll(sid, token) { if (Date.now() - lastDraw < 2500) return; window.phoneCarrera.draw(sid, token); },
    stop() { clearInterval(tapTimer); tapTimer = 0; clearTimeout(fastT); fastT = 0; if (phip) { phip.stop(); phip = null; } if (gpd) { gpd.stop(); gpd = null; } if (gpdes) { gpdes.stop(); gpdes = null; } },
    async draw(sid, token) {
      const box = $('#pcarrera'); lastDraw = Date.now();
      const st = await api('GET', `/api/carrera?token=${encodeURIComponent(token)}`).catch(() => null);
      if (!st || !box || box.hidden) return;
      sync(st); pst = st;
      const me = st.me || {};
      document.documentElement.classList.toggle('pcr-busy', !(st.phase === 'done' && st.reveal === 'publico') && st.phase !== 'lobby'); // el botón de KRB Kids, solo cuando el juego ya terminó (Cote, 19 dic: «me tiró a la sala Kids»)
      const rider = me.rider && !me.rider.out ? st.horses.find((h) => h.horse === me.rider.horse) : null;
      if (rider && st.run && st.run.roces) for (const rc of st.run.roces) if ((rc.a === rider.horse || rc.b === rider.horse) && rc.at > roceSeen) { roceSeen = rc.at; if (navigator.vibrate) navigator.vibrate(160); } // roce: vibra
      const raceKey = `${st.gen}:${st.race}`;
      if (raceKey !== tapRace) { tapRace = raceKey; taps = 0; sent = -1; hits = []; fan = null; charge = me.charge || 0; myStars = me.stars || 0;
        // si la página se recargó a mitad de carrera, sigue contando desde lo que ya mandó (Cote, 19 dic: «se le cerró la pestaña»): si no, el servidor no cuenta nada hasta llegar a esa cifra y el auto queda pegado
        if (st.phase === 'race') { taps = me.rider && !me.rider.out ? me.rider.sent || 0 : me.tsent || 0; sent = taps; } }
      const llega = gpLlegada(st); // Grand Prix: mientras la pantalla muestra la llegada y el resultado, el celular no lo adelanta
      if (llega) { clearTimeout(llegaT); llegaT = setTimeout(() => { pShown = ''; window.phoneCarrera.draw(sid, token); }, llega + 100); }
      const wallet = llega || rider || st.dsp || (me.rider && st.phase === 'done')
        ? '' // los pilotos no suman puntos (Cote, 13 dic: «simplemente van pasando etapas»)
        : st.phase === 'done' && st.reveal === 'publico' && me.played && !me.best ? '' // al final lo dice «Terminaste con…» (sin repetir)
          : `<p class="pcr-wallet"><b>${nf(me.pts)}</b><span>puntos${me.pos && me.of > 1 && me.pts > 0 ? ` · eres ${me.pos}.º del público (de ${nf(me.of)})` : ''}</span></p>`; /* con 0 puntos no dice «1.º del público» (revisión 2, 2 ene) */ // «del público»: no se confunde con el lugar del equipo (consejo, 21 dic)
      const team = me.team != null ? st.horses.find((h) => h.horse === me.team) : null;
      const cheer = team || (fan != null ? st.horses.find((h) => h.horse === fan) : null);
      const next = st.phase === 'result' ? (st.race + 1 === st.races ? 'la final' : `la carrera ${st.race + 1}`) : '';
      let body = ''; let track = false;
      if (st.dsp && !rider && !(me.rider && st.phase === 'lobby')) { // el desempate del público de Las 500 Millas (Cote, 27 dic): el resto mira la pantalla
        body = `<p class="pvote-ask">Desempate del público<b>¡Mira la pantalla!</b></p><p class="pvote-wait">${nf(st.dsp.tied)} personas empataron en el primer lugar con ${nf(st.dsp.pts)} ${st.dsp.pts === 1 ? 'punto' : 'puntos'}. ${st.dsp.of > st.dsp.n ? 'Un sorteo eligió a los que corren' : 'Corren'} en nuestro escenario: ${yJoinCr(st.dsp.names)}. Quien gane la carrera es el ganador del público.</p>`;
      } else if (st.phase === 'lobby') {
        body = me.rider && !me.rider.ok ? `<div class="pvote-win">🏎️ ¡Saliste sorteado para ser piloto!<small>Correrías con el ${esc(st.horses[me.rider.horse].hname)}. ¿Quieres subir a nuestro escenario con tu celular?</small></div><button type="button" class="primary big" data-crok="1">✅ Sí, quiero</button><button type="button" class="big" data-crok="0">🙅 No, gracias</button>`
          : me.rider && st.dsp ? `<div class="pvote-win">🏁 ¡Corres el desempate del público!<small>Empataste en el primer lugar: sube a nuestro escenario con tu celular. Quien gane la carrera es el ganador del público</small></div>${gpGuia()}`
          : me.rider ? `<div class="pvote-win">🏎️ ¡Eres piloto!<small>Corres con el ${esc(st.horses[me.rider.horse].hname)}. Sube a nuestro escenario con tu celular</small></div>${st.cfg.modo === 'gp' ? gpGuia() : ''}`
          : st.insc && (st.insc.open || !st.horses.length) ? (me.vol ? `<div class="pvote-in">${esc(GP_INSC.inscrito)}<b>${esc(GP_INSC.que)}</b><small>${!st.insc.open && st.insc.n > 5 ? esc(GP_INSC.sorteo) : esc(GP_INSC.atento)}</small></div>` // la inscripción, como en El Festival (26 dic)
            : st.insc.open ? `<div id="pv-join"><p class="pvote-ask"><b>${esc(GP_INSC.titulo())}</b>${esc(GP_INSC.pregunta)}</p><button type="button" class="primary big" style="margin-top:10px" data-vol="1">${esc(GP_INSC.boton)}</button><p class="pvote-clock">Quedan <b data-crclock>${mmss(inscLeft(st) || 0)}</b></p><p class="muted small" style="text-align:center;margin-top:8px">${esc(GP_INSC.nombre)}</p></div>`
              : `<p class="pvote-wait">${GP_INSC.cerradas}</p>`)
          : !st.horses.length ? `<p class="pvote-ask">¡Prepárate!<b>Te asignamos un equipo y sumas puntos con su piloto</b></p><ul class="pep-how">${(st.cfg.modo === 'gp' ? [PUBLICO[0], GP_PUB[0], PUBLICO[2], PUBLICO[3]] : PUBLICO).map((l) => `<li>${l}</li>`).join('')}</ul><button type="button" class="primary big pcr-vol ${me.vol ? 'on' : ''}" data-vol="${me.vol ? 0 : 1}">${me.vol ? '✔ Pediste ser piloto · tocar para quitar' : '🏎️ ¿Quieres ser piloto en nuestro escenario?'}</button>`
            : `<p class="pvote-ask">Los pilotos ya están elegidos<b>Ya suben al escenario</b></p>${myTeamHTML(team)}<p class="pep-hint">${st.cfg.modo === 'gp' ? 'En tu celular saldrán las preguntas de la trivia de las 500 Millas: cada correcta carga la batería de tu piloto.' : 'Cuando parta la carrera, toca tu celular para darle potencia a tu piloto.'}</p>`; // la Sala reparte los equipos (Cote, 13 dic)
      } else if ((st.phase === 'bets' || st.phase === 'result') && rider) {
        body = st.phase === 'result' && st.last ? `<div class="pvote-win" style="--c:${st.last.order[0].color}">🏆 Gana ${esc(st.last.order[0].hname)}<small>${esc(st.last.order[0].name)}</small></div>${(() => { const o = st.last.order.find((x) => x.horse === rider.horse); return o && st.last.out !== rider.horse ? `<div class="pep-res ok">🎉 ¡Pasaste a ${next}!</div>` : ''; })()}<p class="pvote-wait">Prepárate para ${next}</p>`
          : st.cfg.modo === 'gp' ? gpPreLarga(st, rider)
          : `<div class="pvote-win">🏎️ Eres el piloto del ${esc(rider.hname)}<small>Cuando parta la carrera, toca tu botón lo más rápido que puedas hasta llegar a la meta</small></div>${rider.lar ? `<p class="pep-hint">🏁 <b>Largas ${rider.lar}.º</b>, en el orden en que llegaron a la carrera anterior</p>` : ''}`;
      } else if (st.phase === 'bets' && st.cfg.modo === 'gp' && !gridYa(st)) { // Grand Prix, antes de la clasificación: lo que viene de verdad (consejo, 21 dic)
        body = `<p class="pvote-ask">${esc(gpNextTxt(st) || 'Primero, la práctica')}<b>${gpF(st).next === 'clas' ? 'Vuelta lanzada: el más rápido larga primero' : 'Los pilotos prueban la pista 1 minuto'}</b></p>${myTeamHTML(team)}<p class="pep-hint">${gpF(st).next === 'clas' ? '¡Mira la pantalla! En la vuelta lanzada no hay preguntas.' : 'En la práctica ya salen <b>las preguntas de la trivia</b> en tu celular: no dan puntos, pero lo que cargues pasa a la carrera (hasta 50 %).'}</p>`;
      } else if (st.phase === 'bets' && st.cfg.modo === 'gp') { // Grand Prix: dónde larga su equipo y, si cambió de equipo, que se note (consejo, 21 dic)
        const nuevo = !!me.nuevo && st.race > (st.first || 1);
        body = `${nuevo ? `<div class="pvote-win gp-nuevo" style="--c:${team ? team.color : '#fff'}">🔄 ¡Tienes nuevo equipo!<small>Tu equipo anterior quedó fuera: ahora apoyas al ${team ? gpTeamC(team) : 'equipo que te asigne la Sala'}</small></div>` : `<p class="pvote-ask">${esc(raceName(st))}<b>¡Prepárate!</b></p>`}
          ${team && team.grid ? `<p class="gp-larga" style="--c:${team.color}">Tu equipo larga <b>${team.grid.pos}.º</b></p>` : ''}${myTeamHTML(team)}
          <p class="pep-hint">Tu batería: <b>${team ? gpBatOf(st, team.horse) : 0} %</b>. En la carrera sale <b>la trivia de las 500 Millas</b> en tu celular: cada correcta carga la batería; llena, ¡<b>TURBO</b> para tu piloto!</p>`;
      } else if (st.phase === 'bets') {
        body = st.betsOpen ? `<p class="pvote-ask">${esc(raceName(st))}<b>¡Prepárate!</b></p>${myTeamHTML(team)}
          <p class="pep-hint">${rowTxt(st.row) ? `Puntos de esta carrera si tu piloto queda en el podio: <b>${esc(rowTxt(st.row))}</b>.` : 'Los puntos son solo para el podio final: <b>1º 400, 2º 250, 3º 100</b>.'} Si tu piloto pierde, no pierdes puntos.</p>
          <p class="pep-hint">Durante la carrera, toca tu celular para darle potencia a tu piloto: ¡hasta un 25 % más!</p>`
          : `<p class="pvote-ask">${esc(raceName(st))}<b>¡Ya largan!</b></p>${myTeamHTML(team)}`;
      } else if (st.phase === 'race' && rider && st.cfg.modo === 'gp') {
        body = `<div class="gp-drive" data-gp style="--c:${rider.color}"><canvas aria-hidden="true"></canvas><div class="gp-hud"><b data-gppos></b><p><b data-gpkmh>0</b><small>km/h</small></p><b data-gplap></b></div><p class="gp-cd" data-gpcd></p><div class="gp-enter">${gpGuia()}</div></div>`;
      } else if (st.phase === 'race' && rider) {
        const early = st.run && st.run.early && st.run.early.horse === rider.horse ? `<p class="pep-hint">🏁 <b>Sales ${String(st.run.early.seg).replace('.', ',')} s antes</b> por ganar la carrera anterior</p>` : '';
        body = `<div class="pcr-go" style="--c:${rider.color}"><p data-cd></p>${early}<button type="button" class="pcr-tap" data-tap><b>¡CORRE!</b><span>${esc(rider.hname)}</span><i><b data-mytps>0</b> toques por segundo</i></button><p class="pep-hint">Potencia del público: <b data-mybarra>+${rider.barra} %</b></p></div>`;
      } else if (st.phase === 'race') {
        track = true;
        const isLast = cheer && cheer.turbos < (st.cfg.turbosPorCarrera || 0); // todavía puede juntar su turbo (todos los equipos)
        // Con equipo: la pista vertical alrededor del botón y, en el botón, sus toques por segundo y la barrita de la estrella
        // (Cote, 19 dic: «una barrita que se llena con sus toques, sin decirle el número»)
        if (cheer) track = false;
        if (cheer && st.cfg.modo === 'gp') gpSrvBat(cheer.horse, (cheer.bat || 0) / 100, cheer.batOn);
        const gpq = st.cfg.modo === 'gp' && !!cheer;
        if (gpq) body = gpPubRaceHTML(st, cheer, me); // Grand Prix sin tap: los desafíos en el celular
        else body = `<p class="pvote-ask">${esc(raceName(st))}<b data-say data-t="${esc(st.run && st.run.say ? gpTxt(st.run.say.text) : '¡Mira la pantalla!')}">${sayHTML(st, st.run && st.run.say ? gpTxt(st.run.say.text) : '¡Mira la pantalla!')}</b></p>${cheer ? '' : '<div class="pcr-track"></div>'}
          ${cheer ? `<div class="pcr-tbwrap pcr-crwrap" style="--c:${cheer.color}"><svg class="pcr-tbtrack" data-crtrack aria-hidden="true"></svg><div class="pcr-tbin"><button type="button" class="pcr-cheer ${isLast ? 'pcr-turbo' : ''}" data-cheer style="--c:${cheer.color}"><b>${isLast ? `🔥 ¡Turbo para ${esc(cheer.hname)}!` : `📣 ¡Dale, ${esc(cheer.hname)}!`}</b><span>${isLast ? 'Toca rápido: tu equipo le da potencia y junta su turbo' : 'Toca rápido: le das potencia a tu piloto'}</span><small class="pcr-tps1"><b data-mytps>0</b> toques por seg.</small>${st.cfg.modo === 'gp' ? `<em>⚡ Batería de tu piloto <b data-mybat>${cheer.bat != null ? cheer.bat : 0} %</b></em>` : `<em>Potencia del público <b data-mybarra>+${cheer.barra} %</b></em>`}${isLast ? `<i style="width:${Math.min(100, (cheer.tp / (cheer.need || st.cfg.turboToques)) * 100)}%"></i>` : ''}</button><p class="pcr-tbpos" data-crpos></p></div></div><p class="pcr-cd3" data-cd3 aria-live="polite"></p>`
            : myTeamHTML(null)}`;
      } else if (me.rider && me.rider.out && st.phase === 'result' && st.last && st.last.out === me.rider.horse && st.cfg.modo === 'gp') { // el piloto eliminado (consejo, 21 dic)
        const oc = st.horses.find((h) => h.horse === me.rider.horse) || {};
        body = `<div class="pvote-win gp-fuera" style="--c:${oc.color || '#fff'}">Quedaste fuera<small>¡Gracias por correr! Tu gente pasa a los equipos que siguen y conserva sus puntos. En ${esc(next)} apoyas a un equipo desde aquí, con la trivia de las 500 Millas en tu celular</small></div>`;
      } else if (llega && !rider) { // la llegada: solo que mire la pantalla (consejo, 21 dic: sin ganador, eliminado ni puntos todavía)
        body = '<div class="pvote-win gp-llega">🏁 ¡Cruzaron la meta!<small>Mira la pantalla</small></div>';
      } else if (st.phase === 'result' && st.last) {
        const w = st.last.order[0]; const out = st.last.out != null ? st.last.order.find((o) => o.horse === st.last.out) : null;
        const mineWas = me.lastTeam != null ? st.last.order.findIndex((o) => o.horse === me.lastTeam) : -1;
        body = `<div class="pvote-win" style="--c:${w.color}">🏆 Gana ${gpTeamC(w)}<small>${esc(w.name)}</small></div>${window.__gps ? gpsMiRes(st, me) : ''}
          ${me.won - (me.starBono || 0) - (me.batBono || 0) > 0 ? `<div class="pep-res ok">🎉 ¡Tu equipo salió ${mineWas >= 0 ? `${mineWas + 1}.º` : 'en los puntos'}: +${nf(me.won - (me.starBono || 0) - (me.batBono || 0))} puntos!</div>` : me.played && !me.starBono ? (st.last.row && st.last.row.some((x) => x > 0) ? `<div class="pep-res no">Tu equipo no sumó ${me.batBono ? 'por el lugar' : 'en esta carrera'}: no pierdes puntos</div>` : '<div class="pep-res">Esta carrera no da puntos: se ganan con el podio final (1º 400, 2º 250, 3º 100)</div>') : ''}
          ${me.stars || me.starBono ? `<div class="pep-res ok">${me.stars ? `⭐ Mandaste ${nf(me.stars)} ${me.stars === 1 ? 'estrella' : 'estrellas'}` : ''}${me.starBono ? `${me.stars ? ' · ' : '⭐ '}Tu equipo fue el que mandó más estrellas: +${nf(me.starBono)} puntos para cada persona del equipo` : ''}</div>` : ''}
          ${out ? `<p class="pep-last">Queda fuera ${gpTeamC(out)} (${esc(out.name)})</p>` : ''}
          ${team && me.nuevo && st.cfg.modo === 'gp' ? `<div class="pvote-win gp-nuevo" style="--c:${team.color}">🔄 ¡Tienes nuevo equipo!<small>Tu equipo quedó fuera: ahora apoyas al ${gpTeamC(team)}. Conservas tus ${nf(me.pts)} puntos</small></div>${myTeamHTML(team)}`
    : team ? `<p class="pvote-ask">Para ${next}<b>Sigues en tu equipo</b></p>${myTeamHTML(team)}` : `<p class="pvote-wait">${me.lost ? `Tu equipo quedó fuera: al abrir ${next}, la Sala te asigna otro equipo` : `Al abrir ${next}, la Sala te asigna un equipo`}</p>`}`;
      } else if (st.phase === 'done' && st.reveal === 'podio') {
        const mine = me.rider && (st.podium || []).find((p) => p.horse === me.rider.horse);
        const podCel = st.cfg.modo === 'gp' && !window.__gps && (st.podium || []).length; // Las 500 Millas: el podio de carrera también en el celular (Cote, 27 dic), en vez del recuadro del campeón (sin repetirlo)
        body = `${podCel ? `<p class="gpq-tit">Podio</p>${gpPodioHTML([1, 2, 3].map((n) => (st.podium || []).find((x) => x.pos === n)), 'cel')}` : `<div class="pvote-win">🏆 ${st.champion ? esc(st.champion.name) : 'Fin del juego'}<small>${st.champion ? `Piloto campeón con el ${gpTeamC(st.champion)}` : ''}</small></div>`}
          ${window.__gps ? gpsMiRes(st, me) : mine ? `<div class="pep-res ok">🎉 ¡Quedaste en el ${mine.pos}.º lugar del podio!</div>` : ''}
          <p class="pvote-wait">¡Mira el podio en la pantalla!${window.__gps ? "" : " Ya viene el ganador del público"}</p>`;
      } else if (st.phase === 'done' && st.reveal === 'tb' && st.tb) {
        body = me.tb && st.tb.wait ? `<p class="pvote-ask">${st.tb.final ? '¡Clasificaste!' : '¡Empataste en el primer lugar!'}<b>${esc(tbStage(st))}</b></p><p class="pvote-wait">Eres el auto ${me.tb.n || ''}. Cuando el animador dé la largada, toca tu celular lo más rápido que puedas: ${st.tb.heat ? `pasan a la gran final los ${st.tb.adv} primeros que llegan a la meta` : 'gana el primero que llega a la meta'}</p>`
          : me.tbq ? `<p class="pvote-ask">Empate en el primer lugar del público<b>${esc(tbStage(st))}</b></p><p class="pvote-wait">${me.tbq === 'clasificado' ? '🎉 ¡Clasificaste a la gran final! Espera tu carrera' : me.tbq === 'espera' ? 'Todavía no es tu carrera de clasificación: espera, ya te toca' : 'Quedaste fuera de la gran final. ¡Gracias por correr!'}. ¡Mira la pantalla!</p>`
          : me.tb ? `<div class="pcr-tbwrap" style="--c:${tbColor(me.tb.n || 1)}"><svg class="pcr-tbtrack" data-tbtrack aria-hidden="true"></svg><div class="pcr-tbin"><p class="pcr-tbcd" data-cd></p><button type="button" class="pcr-tap pcr-tbtap" data-tbtap><b>¡TOCA!</b><span>Eres el punto ${me.tb.n || ''}</span><i><b data-mytb>0</b> toques por seg.</i></button><p class="pcr-tbpos" data-tbpos></p></div></div>`
          : `<p class="pvote-ask">Empate en el primer lugar del público<b>${esc(tbStage(st))}</b></p><p class="pvote-wait">${nf(st.tb.tied || st.tb.n)} personas empatadas en ${esc(ptsTxt(st.tb.pts))}: ${st.tb.tied > st.tb.n ? `corren las ${nf(st.tb.n)} conectadas` : 'corren'} desde su celular. ¡Mira la pantalla!</p>`;
      } else if (st.phase === 'done') {
        body = `<div class="pvote-win">🏆 ${st.champion ? esc(st.champion.name) : 'Fin del juego'}<small>${st.champion ? `Piloto campeón con el ${gpTeamC(st.champion)}` : ''}</small></div>
          ${me.best ? '<div class="pep-res ok">🎉 ¡Ganaste! Eres la persona del público con más puntos</div>' : me.played ? `<div class="pep-res">Terminaste con ${nf(me.pts)} puntos${me.pos && me.of > 1 ? ` · puesto ${me.pos} de ${me.of}` : ''}</div>` : ''}
          ${st.reveal === 'podio' && (me.stars || me.starBono) ? `<div class="pep-res ok">${me.stars ? `⭐ En la final mandaste ${nf(me.stars)} ${me.stars === 1 ? 'estrella' : 'estrellas'}` : ''}${me.starBono ? `${me.stars ? ' · ' : '⭐ '}Tu equipo fue el que mandó más estrellas: +${nf(me.starBono)} puntos para cada persona del equipo` : ''}</div>` : ''}
          ${st.best ? `<p class="pep-last">Ganador del público: <b>${esc(st.best.name)}</b> · ${nf(st.best.pts)} puntos${st.best.why ? `<br><small>${esc(gpTxt(st.best.why))}</small>` : ''}</p>` : ''}
          ${st.top.length ? `<h3 class="pep-h">Puntos del público</h3><ol class="cr-top10">${st.top.map((p) => `<li><b>${esc(p.name)}</b><span>${nf(p.pts)}</span></li>`).join('')}</ol>` : ''}`;
      }
      const yoH = me.rider && st.horses[me.rider.horse]; const hcar = window.__gps ? gpAutoImg(yoH || { color: '#e5413a' }, 'gps-hcar', 'heroe') || '🐰' : '🏎️'; // /gps (consejo, 22 dic): junto a «GRAND PRIX», el autito del monito, no el fórmula
      const html = `<div class="pvote-head"><b>${hcar} ${nm()}</b></div>${wallet}${body}`;
      const key = box && st.phase === 'done' && st.reveal === 'tb' ? `tb:${st.gen}:${!!me.tb}:${!!(st.tb && st.tb.wait)}` : st.phase === 'race' && rider && st.cfg.modo === 'gp' ? `gp:${raceKey}:${st.run ? st.run.start : 0}:${rider.horse}` : st.phase === 'race' && st.cfg.modo === 'gp' && cheer ? `gpd:${raceKey}:${st.run ? st.run.start : 0}:${cheer.horse}` : st.phase === 'race' ? `race:${raceKey}:${!!rider}:${(cheer || {}).horse}:${st.run && st.run.last}:${st.horses.map((h) => `${h.turbos}`).join()}` : html;
      if (key !== pShown) {
        pShown = key; if (phip) { phip.stop(); phip = null; } if (gpd) { gpd.stop(); gpd = null; } if (gpdes) { gpdes.stop(); gpdes = null; }
        box.innerHTML = html;
        // El desempate en el celular: la pantalla queda fija mientras se toca (Cote, 19 dic: «la pantalla debería ser fija. De repente se me empezó a mover»)
        const lk = !!box.querySelector('[data-tbtap],[data-cheer],[data-tap],[data-gp]'); document.documentElement.classList.toggle('pcr-lock', lk); if (lk) window.scrollTo(0, 0);
        // el fondo de toda la pantalla, del color de su equipo (Cote, 19 dic: «si es el equipo Rojo, fondo rojo… para piloto y público»)
        const tcol = lk ? (rider ? rider.color : cheer ? cheer.color : me.tb ? tbColor(me.tb.n || 1) : '') : '';
        document.documentElement.classList.toggle('pcr-team', !!tcol); if (tcol) document.documentElement.style.setProperty('--team', tcol); // también el público mientras corre (Cote, 19 dic)
        const tr = box.querySelector('.pcr-track'); if (tr && track) phip = hippodrome(tr, 'phone');
        gpGuiaSet(box);
        gpdes = gpDesMount(box, sid, token); // Grand Prix sin tap: el reproductor de los desafíos del público
        const gpe = box.querySelector('[data-gp]'); document.documentElement.classList.toggle('gp-on', !!gpe); if (gpe) gpd = gpDriver(gpe, sid, token, me.rider, rider.color);
      } else {
        const s = box.querySelector('[data-say]'); const t = st.run && st.run.say ? gpTxt(st.run.say.text) : ''; if (t) setSay(s, st, t);
        const mb = box.querySelector('[data-mybarra]'); const hb = rider || cheer; if (mb && hb && mb.textContent !== `+${hb.barra} %`) mb.textContent = `+${hb.barra} %`;
      }
      if (phip) phip.set(st);
      // Grand Prix, antes de largar: cada segundo el celular del piloto le dice al servidor si su volante anda (el panel avisa
      // «volante apagado») y lo muestra también aquí, en grande
      { const on1 = st.phase !== 'race' && st.cfg.modo === 'gp' && !!rider && !rider.out;
        if (on1) gp3dLoad(); // la vista 3D se carga al mostrar los pasos del volante: al entrar a pantalla completa ya se ve la cabina (consejo, 21 dic)
        if (on1 && !gpBeat) gpBeat = setInterval(() => { gpRevive(); const ok = gpSteerIn() != null; api('POST', '/api/carrera/drive', { sid, token, th: gpPedalIn().th, sen: ok ? 1 : 0, paso: gpPaso() }).catch(() => {}); gpGuiaSet(document.getElementById('pcarrera')); }, 1000);
        else if (!on1 && gpBeat) { clearInterval(gpBeat); gpBeat = 0; } }
      clearInterval(tapTimer); tapTimer = 0; clearTimeout(fastT); fastT = 0;
      // Durante la carrera el celular lee el juego más seguido (quién va último, el turbo, el relato): el piloto cada 2 s y
      // el público cada 3 s (Code 0, 13 dic: con 150 personas el servidor quedaba al límite; antes 1,5 s); los cambios del
      // juego le llegan además por el aviso de la sala
      if (st.phase === 'race') fastT = setTimeout(() => { fastT = 0; window.phoneCarrera.draw(sid, token); }, rider ? 2000 : st.cfg.modo === 'gp' ? 1500 : 3000); // Grand Prix sin tap: el público lee cada 1,5 s para no perder el aviso del desafío (sale 3 s antes)
      const tbOn = st.phase === 'done' && st.reveal === 'tb' && st.tb;
      if (tbOn) {
        if (tbKey !== `${st.gen}:${st.tb.heat || 0}:${!!st.tb.final}`) { tbKey = `${st.gen}:${st.tb.heat || 0}:${!!st.tb.final}`; tbTaps = me.tb ? me.tb.sent || me.tb.taps : 0; tbSent = tbTaps; }
        fastT = setTimeout(() => { fastT = 0; window.phoneCarrera.draw(sid, token); }, me.tb ? 1500 : 3000); // los empatados corren: leen más seguido
        if (me.tb) tapTimer = setInterval(() => { // los toques del desempate, juntos cada 0,3 s; la cuenta regresiva arriba del botón
          if (tbTaps !== tbSent && Date.now() - lastSend >= 300) { lastSend = Date.now(); tbSent = tbTaps; api('POST', '/api/carrera/tap', { sid, token, n: tbTaps }).then((r) => { if (r && r.winner) window.phoneCarrera.draw(sid, token); }).catch(() => {}); }
          const cd = box.querySelector('[data-cd]'); if (cd && pst && pst.tb) { const ms = pst.tb.start - snow(); const t = ms > 0 ? `Largan en ${Math.ceil(ms / 1000)}` : '¡Hasta la meta!'; if (cd.textContent !== t) cd.textContent = t; }
          // toques por segundo en vez de «X de 450» (Cote, 19 dic: «Pero que sí se vean los golpes… por segundo»)
          const now1 = Date.now(); tbHits = tbHits.filter((t) => now1 - t < 3000);
          const mt = box.querySelector('[data-mytb]'); if (mt) { const v = dec(tbHits.length / 3); if (mt.textContent !== v) mt.textContent = v; }
          paintTbTrack(box, pst, me.tb, tbTaps);
        }, 150);
      }
      // Mientras corre: los toques se mandan juntos cada cuarto de segundo; la cuenta regresiva en el botón del piloto
      if (st.phase === 'race') tapTimer = setInterval(() => {
        // los toques se juntan: el piloto los manda cada 0,3 s y el público cada 1,75 s (Code 0, 13 dic; antes 0,7 s: con 150
        // personas el servidor quedaba al límite; el servidor saca el ritmo de cada persona entre un envío y otro)
        if (st.cfg.modo !== 'gp' && (rider || cheer) && Date.now() - lastSend >= (rider ? 300 : 1750)) { lastSend = Date.now(); sendTaps(sid, token, !!rider && !!pst && !!pst.run && snow() >= myStart() && !pst.run.fin); } // Grand Prix sin tap: nadie manda toques
        const cd = box.querySelector('[data-cd]'); if (cd && pst && pst.run) { const ms = myStart() - snow(); const t = ms > 0 ? `Largas en ${Math.ceil(ms / 1000)}` : pst.run.fin ? '¡Llegaron!' : '¡Hasta la meta!'; if (cd.textContent !== t) cd.textContent = t; }
        const mt = box.querySelector('[data-mytps]'); if (mt) { const v = dec(myTps()); if (mt.textContent !== v) mt.textContent = v; }
        paintBat(!!cheer && !rider && !!box.querySelector('[data-cheer]')); // la batería de la estrella, a toda la pantalla
        if (cheer && pst) paintCrTrack(box, pst, cheer.horse);
      }, 250);
      // Los toques: al apoyar el dedo (más rápido que el clic) y sin agrandar la pantalla
      const tp1 = () => (pst && pst.cfg && pst.cfg.topePiloto) || 0; // con tope propio (si se vuelve a poner), también un dedo a la vez
      box.onpointerdown = crDown = (e) => {
        const lkd = document.documentElement.classList.contains('pcr-lock');
        const tbt = e.target.closest('[data-tbtap]') || (lkd ? box.querySelector('[data-tbtap]') : null);
        if (tbt) { e.preventDefault(); if (!pst || !pst.tb || pst.tb.winner || snow() < pst.tb.start) return; tbTaps++; tbHits.push(Date.now()); tbt.classList.remove('hit'); void tbt.offsetWidth; tbt.classList.add('hit'); return; }
        const pil = box.querySelector('[data-tap]');
        const tap = e.target.closest('[data-tap],[data-cheer]') || ((lkd || pil) && !e.target.closest('button,a') ? box.querySelector('[data-tap],[data-cheer]') : null);
        if (!tap) { if (pil) drop.btn = (drop.btn || 0) + 1; return; }
        e.preventDefault();
        // El piloto, un dedo a la vez (Code 0 por Cote, 13 dic: con dos dedos se llega a 13 por segundo): no cuenta el
        // toque si otro dedo sigue apoyado (un dedo «olvidado» se descarta a los 1,5 s)
        const now0 = Date.now(); for (const [id, at] of fingers) if (now0 - at > 1500) fingers.delete(id);
        const other = fingers.size > 0; fingers.set(e.pointerId, now0);
        // Desde el 19 dic cuenta aunque haya otro dedo apoyado (Cote por Duet: «libre»; él llega a 21 por segundo con las dos manos «como un redoble de tambores»): lo que no es humano lo frena el servidor (23 por segundo)
        if (tap.hasAttribute('data-tap') && other && tp1()) return;
        // y con su tope de toques por segundo (Code 0, 13 dic: con dos pulgares alternados igual se llegaba a 12-16): no cuenta un toque muy pegado al anterior
        const tp = tp1();
        if (tap.hasAttribute('data-tap') && tp > 0) { if (now0 - lastPilot < 1000 / tp - 3) return; lastPilot = now0; }
        if (!pst || !pst.run || snow() < myStart() || pst.run.fin) { if (tap.hasAttribute('data-tap')) { const k = !pst || !pst.run ? 'run' : pst.run.fin ? 'fin' : 'pre'; drop[k] = (drop[k] || 0) + 1; } return; }
        taps++; hits.push(Date.now()); if (pst.cfg && pst.cfg.modo === 'gp' && tap.hasAttribute('data-cheer')) gpTapBump();
        tap.classList.remove('hit'); void tap.offsetWidth; tap.classList.add('hit');
      };
      box.onpointerup = box.onpointercancel = (e) => { fingers.delete(e.pointerId); };
      box.onclick = async (e) => {
        if (e.target.closest('[data-gpon]')) { gpGo(); gpGuiaSet(box); return; }
        const b = e.target.closest('[data-vol],[data-crok]'); if (!b || busy) return;
        busy = true; b.disabled = true;
        try {
          if (b.dataset.crok != null) await api('POST', '/api/carrera/ok', { sid, token, yes: b.dataset.crok === '1' });
          else if (b.dataset.vol != null) await api('POST', '/api/carrera/vol', { sid, token, on: b.dataset.vol === '1' });
        } catch (err) { fail(err); }
        busy = false; pShown = ''; window.phoneCarrera.draw(sid, token);
      };
    },
  };
})();
