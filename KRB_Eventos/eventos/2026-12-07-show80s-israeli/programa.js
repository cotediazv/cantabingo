/* PROGRAMA DEL EVENTO · Show 80s Kararock · Estadio Israeli · lunes 7 dic 2026 (Luces de Eventos KRB, Code 4).
   Lo lee el panel (panel/panel.html) y el simulador. Solo datos: el nombre del evento, la Previa, los bloques con sus
   canciones y las pistas que traen el click. Para otro evento: copiar esta carpeta y cambiar este archivo y luces.json.
   Cada cancion: t (titulo), quien, bpm, pal (colores de COL en el panel), estilo (calma, ola, golpe, fiesta), nivel (0-100),
   frente (0-100, blanco frontal), mov (0 quietas a 3 amplio), pos (techo, escenario o publico; si no, lo que elija el operador),
   verde:true (el verde solo se permite en esas canciones), nota. */
const EVENTO = {nombre:'Show 80s Kararock', lugar:'Estadio Israelí', fecha:'Lunes 7 de diciembre de 2026'};
/* Estilos: calma (cambia lento y suave), ola (el color corre de un lado a otro), golpe (al pulso se alternan el fondo y los costados),
   fiesta (cada equipo cambia al pulso). mov: 0 quietas, 1 suave, 2 medio, 3 amplio. nivel: intensidad del color (0-100).
   bpm: el tempo medido en el audio del ensayo (lo usan las persecuciones y los acentos al pulso; cada parte vuelve a partir
   en su golpe). palCoro: colores del coro, que contrastan con los de la estrofa (pal). */
const PREVIA = {id:'previa', esp:true, grupo:'Previa', t:'Previa', quien:'Antes del show', nota:'Sin estrobo. Luz de sala bonita mientras entra la gente.', pal:['ambar','rosa','morado'], estilo:'calma', bpm:60, nivel:55, frente:35, mov:1};
const PAUSA  = {id:'pausa', esp:true, grupo:'Pausa', t:'Pausa · Presentación de la banda', quien:'Entre el bloque 3 y Kiss on My List', nota:'Frente arriba para que se vea a cada músico. Cabezas al público.', pal:['ambar','calido'], estilo:'calma', bpm:60, nivel:60, frente:100, mov:1, pos:'publico'};
const FINAL  = {id:'final', esp:true, grupo:'Final', t:'Final · Gracias', quien:'Después del súper bis', nota:'Dorado, todo arriba, saludo final.', pal:['ambar','amarillo','calido'], estilo:'calma', bpm:70, nivel:90, frente:100, mov:1, pos:'publico'};
const BLOQUES = [
  {t:'Bloque 1 · Mix 1', c:'var(--oro)', s:[
    {t:'Wake Me Up Before You Go-Go', quien:'Andrés', bpm:162.7, pal:['amarillo','rosa','cian'], palCoro:['cian','magenta','amarillo'], estilo:'fiesta', nivel:90, frente:100, mov:2},
    {t:'Take On Me', quien:'Guillermo y Andrés', bpm:170.0, pal:['cian','azul','magenta'], palCoro:['amarillo','rosa','blanco'], estilo:'ola', nivel:90, frente:100, mov:2},
    {t:'Footloose', quien:'Andrés', bpm:174.1, pal:['rojo','amarillo','ambar'], palCoro:['azul','cian','blanco'], estilo:'golpe', nivel:100, frente:100, mov:3},
    {t:'Una luna de miel en la mano', quien:'Andrés', bpm:177.3, pal:['rosa','amarillo','cian'], palCoro:['morado','azul','rosa'], estilo:'fiesta', nivel:90, frente:100, mov:2},
    {t:'Persiana americana', quien:'Andrés', bpm:101.2, pal:['morado','rojo','azul'], palCoro:['ambar','amarillo','rosa'], estilo:'ola', nivel:85, frente:95, mov:2}]},
  {t:'Bloque 2 · Mix 3', c:'var(--cel)', s:[
    {t:'Need You Tonight', quien:'Guillermo', nota:'Guillermo se baja: las cabezas van solas al público. Al volver al escenario, toca «Escenario».', bpm:108.7, pal:['rojo','morado'], palCoro:['ambar','amarillo'], estilo:'golpe', nivel:80, frente:85, mov:1, pos:'publico'},
    {t:'I Want to Break Free', quien:'Andrés', bpm:108.7, pal:['rosa','azul','blanco'], palCoro:['magenta','amarillo','cian'], estilo:'ola', nivel:85, frente:100, mov:2},
    {t:'Billie Jean', quien:'Loreto', bpm:117.7, pal:['blanco','morado','cian'], palCoro:['amarillo','magenta','azul'], estilo:'golpe', nivel:90, frente:95, mov:1},
    {t:'Girls Just Want to Have Fun', quien:'Loreto', bpm:120.4, pal:['rosa','magenta','amarillo','cian'], palCoro:['cian','amarillo','rosa','blanco'], estilo:'fiesta', nivel:95, frente:100, mov:2},
    {t:'Kiss', quien:'Cote', bpm:124.0, pal:['magenta','morado','rojo'], palCoro:['blanco','cian','magenta'], estilo:'golpe', nivel:90, frente:100, mov:2},
    {t:"Livin' on a Prayer", quien:'Andrés y Loreto', bpm:122.8, pal:['azul','rojo','blanco'], palCoro:['amarillo','rojo','blanco'], estilo:'ola', nivel:100, frente:100, mov:3}]},
  {t:'Bloque 3 · Mix 2 + pausa', c:'var(--rojo)', s:[
    {t:'Nada personal', quien:'Andrés', bpm:124.4, pal:['azul','morado','cian'], palCoro:['magenta','rosa','blanco'], estilo:'ola', nivel:80, frente:95, mov:2},
    {t:'Prófugos', quien:'Andrés', bpm:127.3, pal:['rojo','ambar','morado'], palCoro:['azul','blanco','cian'], estilo:'golpe', nivel:95, frente:100, mov:3},
    {t:'Es por amor', quien:'Andrés', bpm:66.5, pal:['rosa','morado','ambar'], palCoro:['ambar','amarillo','rosa'], estilo:'calma', nivel:70, frente:90, mov:1},
    {t:'Nos siguen pegando abajo', quien:'Andrés', bpm:150.3, pal:['rojo','blanco','azul'], palCoro:['amarillo','rojo','blanco'], estilo:'fiesta', nivel:100, frente:100, mov:3},
    PAUSA,
    {t:'Kiss on My List', quien:'Andrés y Loreto', bpm:121.9, pal:['rosa','cian','amarillo'], palCoro:['magenta','amarillo','azul'], estilo:'ola', nivel:90, frente:100, mov:2}]},
  {t:'El quiebre · Enanitos Verdes', c:'var(--mag)', s:[
    {t:'Lamento boliviano', quien:'Guillermo', bpm:123.5, pal:['ambar','rojo','morado'], palCoro:['cian','azul','blanco'], estilo:'calma', nivel:80, frente:95, mov:1},
    {t:'Te vi en un tren', quien:'Guillermo', bpm:136.9, pal:['cian','morado','amarillo'], palCoro:['rojo','amarillo','rosa'], estilo:'ola', nivel:90, frente:100, mov:2},
    {t:'El extraño de pelo largo', quien:'Guillermo', bpm:137.9, pal:['rojo','amarillo','azul'], palCoro:['magenta','cian','blanco'], estilo:'fiesta', nivel:95, frente:100, mov:3},
    {t:'La muralla verde', quien:'Guillermo', nota:'Guillermo se baja: las cabezas van solas al público. Va en verde (Cote: «Usa todos los colores»).', bpm:133.4, pal:['verde','verdeagua','verde'], palCoro:['verde','blanco','amarillo'], verde:true, estilo:'golpe', nivel:95, frente:100, mov:2, pos:'publico'},
    {t:'Sexo', quien:'Primera despedida', bpm:132, pal:['rojo','magenta','morado'], palCoro:['blanco','rojo','amarillo'], estilo:'fiesta', nivel:100, frente:100, mov:3}]},
  {t:'Bis y súper bis', c:'var(--oro)', s:[
    {t:"Just Can't Get Enough", quien:'Guillermo · Dave Gahan', bpm:126, pal:['cian','magenta','blanco'], palCoro:['amarillo','rosa','azul'], estilo:'golpe', nivel:100, frente:100, mov:3},
    {t:"Don't Stop Believin'", quien:'Todos · súper bis', bpm:119, pal:['ambar','azul','rosa','amarillo'], palCoro:['blanco','amarillo','cian','ambar'], estilo:'ola', nivel:100, frente:100, mov:3},
    FINAL]}
];
// orden de «Siguiente»: Previa, las 23 canciones (con la pausa) y el final

/* Partes de las canciones (Cote, 6 dic: «que las canciones las fueras desmembrando en partes... que las estrofas tengan una
   iluminacion, el coro tenga otra, en los interludios haya estroboscopicas, pasen mas cosas»). Cada parte toma la cancion
   (sus colores pal, palCoro y su bpm) y cambia lo que dice aca. estilo: calma, ola, golpe, fiesta, pulso (acento en el primer
   tiempo: todo arriba en el 1) y persecucion (la luz corre al pulso de izquierda a derecha). estrobo: valor del canal de estrobo
   de los grupos de "estrobo_partes" de luces.json (solo en las partes instrumentales). corte: todo a negro salvo el frente
   bajo; golpe: todo blanco de una vez al volver del corte. fade: segundos del cambio (0,1 = en seco, justo en el golpe).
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
  intro:      (m, x) => { const r = instr(m, x, true); return Object.assign(r, {estilo:'pulso', nivel:80, frente:90, fade:0.3, desc:'Intro (instrumental):' + r.desc}); },
  estrofa:    m => ({estilo:'pulso', nivel:75, frente:100, mov:1, pos:'techo', posFija:true, fade:0.8, desc:'Estrofa: frente blanco, colores de la cancion con acento en el primer tiempo, cabezas al techo (figuras en el techo, movimiento suave; nunca al publico)'}),
  precoro:    m => ({estilo:'persecucion', pal:otro(m.pal, 1), nivel:90, frente:100, mov:2, pos:'escenario', fade:0.3, desc:'Pre-coro: frente blanco, persecucion al pulso de izquierda a derecha, va subiendo'}),
  coro:       m => ({estilo:'fiesta', pal:m.palCoro || otro(m.pal, 1), nivel:100, frente:100, mov:3, pos:'publico', zoom:200, fade:0.1, desc:'Coro: frente blanco, todo arriba con los colores del coro, abanico de haces finos barriendo al publico en espejo'}),
  puente:     m => ({estilo:'calma', pal:otro(m.palCoro || m.pal, 1), nivel:55, frente:80, mov:1, pos:'techo', fade:1.5, desc:'Puente: frente blanco, baja, colores lentos, cabezas al techo'}),
  interludio: (m, x) => { const r = instr(m, x, false); return Object.assign(r, {estilo:'golpe', pal:m.palCoro || m.pal, nivel:100, frente:100, fade:0.1, desc:'Interludio (instrumental): fondo y costados alternando al pulso,' + r.desc}); },
  final:      m => ({estilo:'pulso', pal:m.palCoro || m.pal, nivel:100, frente:100, mov:2, pos:'publico', fade:0.2, desc:'Final: frente blanco, todo arriba con acento en el 1, cabezas al publico'}),
  riff:       m => ({full:true, instr:true, pos:'publico', desc:'Riff de teclado (instrumental): ESTROBO FULL en la bateria, las cabezas y el frente, en blanco y a maxima velocidad; cabezas quietas al publico con rayos finos; lo demas apagado (pedido de Cote)'}),
  corte:      m => ({corte:true, desc:'Corte: negro de golpe (el frente queda bajo) y haces blancos finos quietos sobre el publico'}),
  golpe:      m => ({golpe:true, desc:'Golpe: todo en blanco de una vez, con los haces quietos'})
};

/* Pistas que traen el click, en el orden del show. c: [segundo desde el primer tiempo de la musica, cancion, parte].
   cuenta: compases de click (a 4 tiempos, al bpm de la pista) ANTES de la musica (Cote, 6 dic: «2 compases de cuenta para empezar
   cada secuencia»). La cuenta no es parte de la cancion: las luces parten en el golpe siguiente a la cuenta.
   Partes: analisis automatico del audio del ensayo (pulso, energia, partes que se repiten y cortes); los nombres (estrofa, coro,
   interludio...) son la mejor estimacion y hay que confirmarlos en el ensayo. Donde empieza cada cancion en los Mix 2 y 3: medido
   comparando con las grabaciones sueltas del ensayo. Mix 1: el audio del ensayo (MIX 1 ENSAYO, 6 dic). Mix 4: estimado por el audio (SUPUESTO).
   Sexo y Don't Stop Believin': no estan en las grabaciones del ensayo; van con el largo del disco y partes SUPUESTAS.
   audio y off: solo para el simulador (archivo en audio/ del evento, que NO va al repositorio; off = segundo del archivo donde
   suena el primer tiempo de la musica). */
const PISTAS = [
  {id:'mix1', t:'Mix 1', bpm:162.7, cuenta:2, dur:774.4, audio:'mix1.mp3', off:0.163, c:[
    [0,1,{p:'intro', parte:'Intro', e:-5.7}], [13.77,1,{p:'coro', parte:'Coro 1'}], [25.61,1,{p:'precoro', parte:'Pre-coro 1'}], [35.9,1,{p:'coro', parte:'Coro 2'}],
    [61.02,1,{p:'precoro', parte:'Pre-coro 2'}], [69.85,1,{p:'coro', parte:'Coro 3'}], [118.51,1,{p:'final', parte:'Final'}], [125.68,2,{p:'intro', parte:'Intro (bateria)', e:-2.2}],
    [128.74,2,{p:'riff', parte:'Riff de teclado · estrobo full'}], [146.44,2,{p:'estrofa', parte:'Estrofa 1'}], [173.66,2,{p:'precoro', parte:'Pre-coro 1'}], [182.13,2,{p:'coro', parte:'Coro 1'}],
    [204.72,2,{p:'precoro', parte:'Pre-coro 2'}], [213.18,2,{p:'coro', parte:'Coro 2'}], [225.88,3,{p:'estrofa', parte:'Estrofa 1'}], [268.61,3,{p:'coro', parte:'Coro 1'}],
    [300.33,3,{p:'estrofa', parte:'Estrofa 2'}], [311.38,3,{p:'precoro', parte:'Pre-coro'}], [322.39,3,{p:'coro', parte:'Coro 2'}], [347.21,3,{p:'interludio', parte:'Interludio', e:0.4}],
    [356.82,3,{p:'final', parte:'Final'}], [367.64,4,{p:'estrofa', parte:'Estrofa 1'}], [402.84,4,{p:'precoro', parte:'Pre-coro 1'}], [410.97,4,{p:'coro', parte:'Coro 1'}],
    [421.79,4,{p:'estrofa', parte:'Estrofa 2'}], [454.29,4,{p:'interludio', parte:'Interludio', e:-0.4}], [465.04,4,{p:'precoro', parte:'Pre-coro 2'}], [475.91,4,{p:'coro', parte:'Coro 2'}],
    [487.65,5,{p:'estrofa', parte:'Estrofa 1'}], [516.63,5,{p:'precoro', parte:'Pre-coro 1'}], [535.58,5,{p:'coro', parte:'Coro 1'}], [549.81,5,{p:'precoro', parte:'Pre-coro 2'}],
    [561.68,5,{p:'coro', parte:'Coro 2'}], [573.54,5,{p:'precoro', parte:'Pre-coro 3'}], [592.51,5,{p:'coro', parte:'Coro 3'}], [606.72,5,{p:'precoro', parte:'Pre-coro 4'}],
    [618.59,5,{p:'coro', parte:'Coro 4'}], [630.43,5,{p:'estrofa', parte:'Estrofa 2'}], [649.45,5,{p:'precoro', parte:'Pre-coro 5'}], [666.03,5,{p:'coro', parte:'Coro 5'}],
    [682.63,5,{p:'interludio', parte:'Interludio 1', e:-0.7}], [725.35,5,{p:'estrofa', parte:'Estrofa 3'}], [734.85,5,{p:'interludio', parte:'Interludio 2', e:-0.5}], [746.65,5,{p:'final', parte:'Final'}]]},
  {id:'mix3', t:'Mix 3', bpm:108.7, cuenta:2, dur:967.5, audio:'mix3.mp3', off:1.25, c:[
    [0,6,{p:'intro', parte:'Intro', e:-7.5}], [11.06,6,{p:'estrofa', parte:'Estrofa 1'}], [28.7,6,{p:'interludio', parte:'Interludio', e:-1.6}], [41.99,6,{p:'estrofa', parte:'Estrofa 2'}],
    [61.86,6,{p:'precoro', parte:'Pre-coro'}], [79.51,6,{p:'coro', parte:'Coro'}], [110.43,7,{p:'estrofa', parte:'Estrofa'}], [132.49,7,{p:'puente', parte:'Puente'}],
    [150.18,7,{p:'precoro', parte:'Pre-coro'}], [165.6,7,{p:'coro', parte:'Coro'}], [192.12,7,{p:'final', parte:'Final'}], [217.5,8,{p:'intro', parte:'Intro', e:-5.5}],
    [240.16,8,{p:'estrofa', parte:'Estrofa 1'}], [289.13,8,{p:'precoro', parte:'Pre-coro 1'}], [303.39,8,{p:'coro', parte:'Coro 1'}], [321.76,8,{p:'estrofa', parte:'Estrofa 2'}],
    [370.68,8,{p:'precoro', parte:'Pre-coro 2'}], [382.94,8,{p:'coro', parte:'Coro 2'}], [415.57,8,{p:'estrofa', parte:'Estrofa 3'}], [449.15,9,{p:'estrofa', parte:'Estrofa 1'}],
    [481.03,9,{p:'coro', parte:'Coro 1'}], [489.02,9,{p:'estrofa', parte:'Estrofa 2'}], [496.98,9,{p:'precoro', parte:'Pre-coro 1'}], [506.97,9,{p:'coro', parte:'Coro 2'}],
    [514.93,9,{p:'estrofa', parte:'Estrofa 3'}], [536.85,9,{p:'precoro', parte:'Pre-coro 2'}], [552.83,9,{p:'coro', parte:'Coro 3'}], [592.67,9,{p:'estrofa', parte:'Estrofa 4'}],
    [600.66,9,{p:'final', parte:'Final'}], [621.45,10,{p:'intro', parte:'Intro', e:-2.1}], [648.69,10,{p:'estrofa', parte:'Estrofa 1'}], [656.42,10,{p:'precoro', parte:'Pre-coro 1'}],
    [668.03,10,{p:'coro', parte:'Coro 1'}], [675.78,10,{p:'estrofa', parte:'Estrofa 2'}], [676.74,10,{p:'corte', parte:'Corte'}], [677.69,10,{p:'golpe', parte:'Golpe'}],
    [678.17,10,{p:'estrofa', parte:'Estrofa 2'}], [685.47,10,{p:'puente', parte:'Puente'}], [700.96,10,{p:'precoro', parte:'Pre-coro 2'}], [712.54,10,{p:'coro', parte:'Coro 2'}],
    [735.78,11,{p:'intro', parte:'Intro', e:-1.6}], [759.3,11,{p:'estrofa', parte:'Estrofa 1'}], [767.15,11,{p:'interludio', parte:'Interludio 1', e:-1.2}], [775,11,{p:'estrofa', parte:'Estrofa 2'}],
    [782.89,11,{p:'interludio', parte:'Interludio 2', e:-1.1}], [790.72,11,{p:'estrofa', parte:'Estrofa 3'}], [849.05,11,{p:'interludio', parte:'Interludio 3', e:-1.2}], [856.8,11,{p:'precoro', parte:'Pre-coro'}],
    [868.55,11,{p:'coro', parte:'Coro 1'}], [887.94,11,{p:'interludio', parte:'Interludio 4', e:-0.4}], [905.7,11,{p:'coro', parte:'Coro 2'}], [946.99,11,{p:'interludio', parte:'Interludio 5', e:0.4}],
    [956.97,11,{p:'final', parte:'Final'}]]},
  {id:'mix2', t:'Mix 2', bpm:124.4, cuenta:2, dur:563.8, audio:'mix2.mp3', off:1.25, c:[
    [0,12,{p:'estrofa', parte:'Estrofa'}], [57.94,12,{p:'interludio', parte:'Interludio', e:-0.5}], [81.09,12,{p:'precoro', parte:'Pre-coro'}], [90.72,12,{p:'coro', parte:'Coro'}],
    [123.56,12,{p:'final', parte:'Final'}], [141.63,13,{p:'intro', parte:'Intro', e:-1.4}], [175.56,13,{p:'interludio', parte:'Interludio 1', e:-0.7}], [183.12,13,{p:'estrofa', parte:'Estrofa 1'}],
    [194.43,13,{p:'coro', parte:'Coro 1'}], [201.96,13,{p:'interludio', parte:'Interludio 2', e:0.1}], [217.05,13,{p:'estrofa', parte:'Estrofa 2'}], [224.6,13,{p:'interludio', parte:'Interludio 3', e:-0.8}],
    [232.14,13,{p:'precoro', parte:'Pre-coro'}], [239.69,13,{p:'coro', parte:'Coro 2'}], [247.21,13,{p:'final', parte:'Final'}], [271.6,14,{p:'coro', parte:'Coro 1'}],
    [353.08,14,{p:'interludio', parte:'Interludio', e:0.2}], [367.64,14,{p:'precoro', parte:'Pre-coro'}], [382.13,14,{p:'coro', parte:'Coro 2'}], [437.45,15,{p:'estrofa', parte:'Estrofa 1'}],
    [466.2,15,{p:'coro', parte:'Coro 1'}], [475.76,15,{p:'estrofa', parte:'Estrofa 2'}], [486.98,15,{p:'coro', parte:'Coro 2'}], [512.47,15,{p:'estrofa', parte:'Estrofa 3'}],
    [523.67,15,{p:'puente', parte:'Puente'}], [541.22,15,{p:'coro', parte:'Coro 3'}], [550.83,15,{p:'estrofa', parte:'Estrofa 4'}]]},
  {id:'koml', t:'Kiss on My List', bpm:121.9, cuenta:2, dur:242.4, audio:'koml.mp3', off:1.16, c:[
    [0,16,{p:'intro', parte:'Intro', e:-6.7}], [17.74,16,{p:'estrofa', parte:'Estrofa 1'}], [45.33,16,{p:'interludio', parte:'Interludio 1', e:-1}], [68.96,16,{p:'coro', parte:'Coro 1'}],
    [102.47,16,{p:'estrofa', parte:'Estrofa 2'}], [128.04,16,{p:'coro', parte:'Coro 2'}], [175.24,16,{p:'estrofa', parte:'Estrofa 3'}], [187.01,16,{p:'interludio', parte:'Interludio 2', e:-1}],
    [198.83,16,{p:'precoro', parte:'Pre-coro'}], [210.65,16,{p:'coro', parte:'Coro 3'}]]},
  {id:'mix4', t:'Mix 4 · Enanitos', bpm:123.5, cuenta:2, dur:315.1, audio:'mix4.mp3', off:1.51, c:[
    [0,17,{p:'estrofa', parte:'Estrofa 1'}], [36.94,17,{p:'coro', parte:'Coro 1'}], [48.58,17,{p:'puente', parte:'Puente'}], [56.35,17,{p:'estrofa', parte:'Estrofa 2'}],
    [64.13,17,{p:'coro', parte:'Coro 2'}], [71.91,17,{p:'estrofa', parte:'Estrofa 3'}], [83.54,17,{p:'coro', parte:'Coro 3'}], [91.07,18,{p:'intro', parte:'Intro', e:-2.3}],
    [101.56,18,{p:'estrofa', parte:'Estrofa 1'}], [119.07,18,{p:'coro', parte:'Coro'}], [143.64,18,{p:'estrofa', parte:'Estrofa 2'}], [154.16,18,{p:'final', parte:'Final'}],
    [167.23,19,{p:'coro', parte:'Coro'}], [200.18,19,{p:'final', parte:'Final'}], [220.19,20,{p:'coro', parte:'Coro 1'}], [244.76,20,{p:'precoro', parte:'Pre-coro'}],
    [251.98,20,{p:'coro', parte:'Coro 2'}], [308.17,20,{p:'final', parte:'Final'}]]},
  {id:'sexo', t:'Sexo', bpm:132, cuenta:2, dur:294, audio:'sexo.mp3', off:0, c:[
    [0,21,{p:'intro', parte:'Intro'}], [16,21,{p:'estrofa', parte:'Estrofa 1'}], [46,21,{p:'coro', parte:'Coro 1'}], [76,21,{p:'estrofa', parte:'Estrofa 2'}],
    [106,21,{p:'coro', parte:'Coro 2'}], [136,21,{p:'interludio', parte:'Interludio'}], [166,21,{p:'estrofa', parte:'Estrofa 3'}], [196,21,{p:'coro', parte:'Coro 3'}],
    [262,21,{p:'final', parte:'Final arriba'}]]},
  {id:'jcge', t:'Just Can\'t Get Enough', bpm:126.0, cuenta:2, dur:220.1, audio:'jcge.mp3', off:1.56, c:[
    [0,22,{p:'estrofa', parte:'Estrofa 1'}], [9.52,22,{p:'puente', parte:'Puente'}], [24.77,22,{p:'estrofa', parte:'Estrofa 2'}], [40,22,{p:'interludio', parte:'Interludio 1', e:-0.3}],
    [47.62,22,{p:'estrofa', parte:'Estrofa 3'}], [62.85,22,{p:'interludio', parte:'Interludio 2', e:-0.7}], [85.72,22,{p:'estrofa', parte:'Estrofa 4'}], [100.96,22,{p:'interludio', parte:'Interludio 3', e:-0.5}],
    [108.57,22,{p:'estrofa', parte:'Estrofa 5'}], [154.27,22,{p:'interludio', parte:'Interludio 4', e:-0.2}], [161.89,22,{p:'estrofa', parte:'Estrofa 6'}], [177.14,22,{p:'precoro', parte:'Pre-coro'}],
    [184.76,22,{p:'coro', parte:'Coro 1'}], [192.37,22,{p:'estrofa', parte:'Estrofa 7'}], [199.99,22,{p:'coro', parte:'Coro 2'}], [207.61,22,{p:'final', parte:'Final'}]]},
  {id:'dsb', t:"Don't Stop Believin'", bpm:119, cuenta:2, dur:251, audio:'dsb.mp3', off:0, c:[
    [0,23,{p:'intro', parte:'Intro de piano'}], [16,23,{p:'estrofa', parte:'Estrofa 1'}], [49,23,{p:'interludio', parte:'Interludio 1'}], [65,23,{p:'estrofa', parte:'Estrofa 2'}],
    [81,23,{p:'precoro', parte:'Pre-coro 1 · Strangers waiting'}], [113,23,{p:'interludio', parte:'Interludio 2'}], [129,23,{p:'estrofa', parte:'Estrofa 3'}],
    [161,23,{p:'precoro', parte:'Pre-coro 2'}], [177,23,{p:'interludio', parte:'Solo de guitarra'}], [200,23,{p:'coro', parte:'Coro · Don\'t stop believin\''}],
    [238,23,{p:'final', parte:'Cierre'}]]}
];
