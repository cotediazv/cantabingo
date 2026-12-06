/* PROGRAMA DEL EVENTO · Show 80s Kararock · Estadio Israeli · lunes 7 dic 2026 (Luces de Eventos KRB, Code 4).
   Lo lee el panel (panel/panel.html) y el simulador. Solo datos: el nombre del evento, la Previa, los bloques con sus
   canciones y las pistas que traen el click. Para otro evento: copiar esta carpeta y cambiar este archivo y luces.json.
   Cada cancion: t (titulo), quien, bpm, pal (colores de COL en el panel), estilo (calma, ola, golpe, fiesta), nivel (0-100),
   frente (0-100, blanco frontal), mov (0 quietas a 3 amplio), pos (techo, escenario o publico; si no, lo que elija el operador),
   verde:true (el verde solo se permite en esas canciones), nota. */
const EVENTO = {nombre:'Show 80s Kararock', lugar:'Estadio Israelí', fecha:'Lunes 7 de diciembre de 2026'};
/* Estilos: calma (cambia lento y suave), ola (el color corre de un lado a otro), golpe (al pulso se alternan el fondo y los costados),
   fiesta (cada equipo cambia al pulso). mov: 0 quietas, 1 suave, 2 medio, 3 amplio. nivel: intensidad del color (0-100).
   bpm: aproximado (no va sincronizado; solo da la velocidad). */
const PREVIA = {id:'previa', esp:true, grupo:'Previa', t:'Previa', quien:'Antes del show', nota:'Sin estrobo. Luz de sala bonita mientras entra la gente.', pal:['ambar','rosa','morado'], estilo:'calma', bpm:60, nivel:55, frente:35, mov:1};
const PAUSA  = {id:'pausa', esp:true, grupo:'Pausa', t:'Pausa · Presentación de la banda', quien:'Entre el bloque 3 y Kiss on My List', nota:'Frente arriba para que se vea a cada músico. Cabezas al público.', pal:['ambar','calido'], estilo:'calma', bpm:60, nivel:60, frente:100, mov:1, pos:'publico'};
const FINAL  = {id:'final', esp:true, grupo:'Final', t:'Final · Gracias', quien:'Después del súper bis', nota:'Dorado, todo arriba, saludo final.', pal:['ambar','amarillo','calido'], estilo:'calma', bpm:70, nivel:90, frente:100, mov:1, pos:'publico'};
const BLOQUES = [
  {t:'Bloque 1 · Mix 1', c:'var(--oro)', s:[
    {t:'Wake Me Up Before You Go-Go', quien:'Andrés', bpm:162, pal:['amarillo','rosa','cian'], estilo:'fiesta', nivel:90, frente:100, mov:2},
    {t:'Take On Me', quien:'Guillermo y Andrés', bpm:169, pal:['cian','azul','magenta'], estilo:'ola', nivel:90, frente:100, mov:2},
    {t:'Footloose', quien:'Andrés', bpm:174, pal:['rojo','amarillo','ambar'], estilo:'golpe', nivel:100, frente:100, mov:3},
    {t:'Una luna de miel en la mano', quien:'Andrés', bpm:150, pal:['rosa','amarillo','cian'], estilo:'fiesta', nivel:90, frente:100, mov:2},
    {t:'Persiana americana', quien:'Andrés', bpm:126, pal:['morado','rojo','azul'], estilo:'ola', nivel:85, frente:95, mov:2}]},
  {t:'Bloque 2 · Mix 3', c:'var(--cel)', s:[
    {t:'Need You Tonight', quien:'Guillermo', nota:'Guillermo se baja: las cabezas van solas al público. Al volver al escenario, toca «Escenario».', bpm:109, pal:['rojo','morado'], estilo:'golpe', nivel:80, frente:85, mov:1, pos:'publico'},
    {t:'I Want to Break Free', quien:'Andrés', bpm:109, pal:['rosa','azul','blanco'], estilo:'ola', nivel:85, frente:100, mov:2},
    {t:'Billie Jean', quien:'Loreto', bpm:117, pal:['blanco','morado','cian'], estilo:'golpe', nivel:90, frente:95, mov:1},
    {t:'Girls Just Want to Have Fun', quien:'Loreto', bpm:120, pal:['rosa','magenta','amarillo','cian'], estilo:'fiesta', nivel:95, frente:100, mov:2},
    {t:'Kiss', quien:'Cote', bpm:111, pal:['magenta','morado','rojo'], estilo:'golpe', nivel:90, frente:100, mov:2},
    {t:"Livin' on a Prayer", quien:'Andrés y Loreto', bpm:123, pal:['azul','rojo','blanco'], estilo:'ola', nivel:100, frente:100, mov:3}]},
  {t:'Bloque 3 · Mix 2 + pausa', c:'var(--rojo)', s:[
    {t:'Nada personal', quien:'Andrés', bpm:118, pal:['azul','morado','cian'], estilo:'ola', nivel:80, frente:95, mov:2},
    {t:'Prófugos', quien:'Andrés', bpm:130, pal:['rojo','ambar','morado'], estilo:'golpe', nivel:95, frente:100, mov:3},
    {t:'Es por amor', quien:'Andrés', bpm:100, pal:['rosa','morado','ambar'], estilo:'calma', nivel:70, frente:90, mov:1},
    {t:'Nos siguen pegando abajo', quien:'Andrés', bpm:140, pal:['rojo','blanco','azul'], estilo:'fiesta', nivel:100, frente:100, mov:3},
    PAUSA,
    {t:'Kiss on My List', quien:'Andrés y Loreto', bpm:128, pal:['rosa','cian','amarillo'], estilo:'ola', nivel:90, frente:100, mov:2}]},
  {t:'El quiebre · Enanitos Verdes', c:'var(--mag)', s:[
    {t:'Lamento boliviano', quien:'Guillermo', bpm:92, pal:['ambar','rojo','morado'], estilo:'calma', nivel:80, frente:95, mov:1},
    {t:'Te vi en un tren', quien:'Guillermo', bpm:140, pal:['cian','morado','amarillo'], estilo:'ola', nivel:90, frente:100, mov:2},
    {t:'El extraño de pelo largo', quien:'Guillermo', bpm:126, pal:['rojo','amarillo','azul'], estilo:'fiesta', nivel:95, frente:100, mov:3},
    {t:'La muralla verde', quien:'Guillermo', nota:'Guillermo se baja: las cabezas van solas al público. Va en verde (Cote: «Usa todos los colores»).', bpm:150, pal:['verde','verdeagua','verde'], verde:true, estilo:'golpe', nivel:95, frente:100, mov:2, pos:'publico'},
    {t:'Sexo', quien:'Primera despedida', bpm:132, pal:['rojo','magenta','morado'], estilo:'fiesta', nivel:100, frente:100, mov:3}]},
  {t:'Bis y súper bis', c:'var(--oro)', s:[
    {t:"Just Can't Get Enough", quien:'Guillermo · Dave Gahan', bpm:128, pal:['cian','magenta','blanco'], estilo:'golpe', nivel:100, frente:100, mov:3},
    {t:"Don't Stop Believin'", quien:'Todos · súper bis', bpm:119, pal:['ambar','azul','rosa','amarillo'], estilo:'ola', nivel:100, frente:100, mov:3},
    FINAL]}
];
// orden de «Siguiente»: Previa, las 23 canciones (con la pausa) y el final

/* Pistas que traen el click, en el orden del show. c: [segundo desde el primer golpe del click, cancion]. dur: largo de la pista.
   Mix 1: sacado del click del mp3 (canal L) y de la musica. Mix 2, 3 y 4: SUPUESTO, estimado por tempo y tono del mp3 (no traen
   click), contando desde el comienzo del archivo: confirmar en el ensayo. Las canciones sueltas parten con su primer golpe.
   Un tercer valor en un cambio ({parte, estilo, nivel, ...}) cambia la escena de la cancion en esa parte (estrofa, coro, final).
   audio y off: solo para el simulador (archivo en audio/ del evento, que NO va al repositorio, y segundo del archivo donde
   suena el primer golpe del click; el MIX 1 trae el click en el canal izquierdo y la musica en el derecho). */
const PISTAS = [
  {id:'mix1', t:'Mix 1', dur:772, audio:'mix1.mp3', off:0.56, c:[[0,1],[120.6,2],[227.8,3],[368.1,4],[487.9,5]]},
  {id:'mix3', t:'Mix 3', dur:969, audio:'mix3.mp3', c:[[0,6],[108,7],[218,8],[452,9],[643,10],[733,11]]},
  {id:'mix2', t:'Mix 2', dur:565, audio:'mix2.mp3', c:[[0,12],[119,13],[283,14],[438,15]]},
  {id:'koml', t:'Kiss on My List', dur:243, audio:'koml.mp3', c:[[0,16]]},
  {id:'mix4', t:'Mix 4 · Enanitos', dur:317, audio:'mix4.mp3', c:[[0,17],[89,18],[178,19],[225,20]]},
  // Sexo y Don't Stop Believin': se tocan a la velocidad de la grabacion original (Cote). Largo del disco: Sexo 4:54 (La voz de
  // los '80, 1984); Don't Stop Believin' 4:11 a 119 BPM (Escape, 1981; el coro "Don't stop believin'" entra recien a los 3:20).
  // Cambios internos (tercer valor: lo que cambia en esa parte): SUPUESTO, estimados por el largo y el tempo del disco, sin el audio.
  {id:'sexo', t:'Sexo', dur:294, c:[[0,21,{parte:'Intro', estilo:'golpe', nivel:85, mov:2}], [16,21,{parte:'Estrofas y coros'}], [262,21,{parte:'Final arriba', estilo:'golpe', nivel:100, frente:100}]]},
  {id:'jcge', t:"Just Can't Get Enough", dur:405, audio:'jcge.mp3', c:[[0,22]]},           // 405 s: el mp3 de la pista de Guille (SUPUESTO: el video dura lo mismo)
  {id:'dsb', t:"Don't Stop Believin'", dur:251, c:[[0,23,{parte:'Intro de piano', estilo:'calma', nivel:60, frente:70, mov:1}], [16,23,{parte:'Estrofas'}], [200,23,{parte:'Coro final', estilo:'fiesta', nivel:100, mov:3}], [238,23,{parte:'Cierre', estilo:'calma', nivel:100, frente:100, mov:1}]]}
];
