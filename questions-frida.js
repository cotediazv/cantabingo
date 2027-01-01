// Banco de preguntas de «El Rosko de Frida» (sala mexicana de los sábados en Frida Kahlo; Cote, 31 dic: «el rosco de
// Frida, que tenga que ver con preguntas relacionadas con la vida y obra de Frida Kahlo. Como para darle un guiño a la
// corporación» y «un rosco de 5 palabras que en el rosco se viera la palabra Frida»).
// Solo datos comprobables de la vida y obra de Frida Kahlo (obras, lugares, personas, fechas). El Rosko normal no usa este
// banco (questions-bank.js no cambia).
// Formato por línea:  LETRA | e o c | definición | respuesta | alternativa falsa | alternativa falsa
//   e = la respuesta empieza con la letra («Con la F:»), c = la contiene («Contiene la I:»)
// Las dos alternativas falsas son para la Trivia del público (3 alternativas por pregunta). Para ampliar, agregar líneas.
const RAW = `
F|e|Película de 2002, dirigida por Julie Taymor, en que Salma Hayek interpretó a la pintora|Frida|Fuego|Fantasía
F|e|Oficio de su padre, Guillermo Kahlo, que retrataba edificios y monumentos de México|Fotógrafo|Farmacéutico|Florista
F|e|País cuyo museo del Louvre compró en 1939 su autorretrato «El marco»|Francia|Finlandia|Filipinas
F|e|Nombre de su mono araña, que aparece con ella en el cuadro de 1937 «___ y yo»|Fulang-Chang|Felipe|Fidel
F|e|Adorno natural que Frida solía llevar en el pelo trenzado|Flores|Fajas|Flecos
R|e|Apellido del muralista Diego, con quien Frida se casó en 1929|Rivera|Ramírez|Robles
R|e|Frida decía haber nacido en 1910, el año en que empezó la ___ Mexicana (en realidad nació en 1907)|Revolución|Reforma|República
R|e|Cuadro de 1943 en que Frida se pintó recostada sobre la tierra, con plantas que brotan de su cuerpo|Raíces|Ramas|Rocas
R|e|Pinturas religiosas populares sobre lámina, también llamadas exvotos, que Frida coleccionaba|Retablos|Relicarios|Rosarios
R|e|Chal tradicional mexicano que Frida usaba con sus vestidos de tehuana|Rebozo|Ruana|Rodete
I|e|Nombre náhuatl del perro mexicano sin pelo de su cuadro «Autorretrato con perro ___» (1938)|Itzcuintli|Iguana|Ibis
I|e|El traje de tehuana que vestía Frida viene del ___ de Tehuantepec, en Oaxaca|Istmo|Isla|Interior
I|e|Nombre del escultor estadounidense ___ Noguchi, con quien Frida tuvo un romance a mediados de los años 30|Isamu|Ichiro|Isao
I|c|Enfermedad que Frida tuvo a los seis años y que le dejó la pierna derecha más delgada|Poliomielitis|Difteria|Viruela
I|c|Escuela de Ciudad de México donde Frida estudió desde 1922 y vio por primera vez a Diego Rivera|Escuela Nacional Preparatoria|Colegio Militar|Instituto Politécnico
D|e|Nombre del muralista que fue dos veces su esposo|Diego|David|Daniel
D|e|«Las ___ Fridas», su gran cuadro de 1939 con dos autorretratos tomados de la mano|Dos|Diez|Doce
D|e|Libro íntimo, con textos y dibujos, que Frida llevó en sus últimos diez años|Diario|Diccionario|Directorio
D|e|Lo que firmaron Frida y Diego en 1939, antes de volver a casarse en San Francisco en 1940|Divorcio|Decreto|Duelo
D|e|Ciudad de Michigan donde Frida vivió con Diego en 1932 y pintó «Henry Ford Hospital»|Detroit|Dallas|Denver
A|e|Tipo de cuadro que más pintó: unas 55 de sus obras la muestran a ella misma|Autorretratos|Acuarelas|Abstractos
A|e|En 1925, a los 18 años, sufrió un grave ___ cuando un tranvía chocó el autobús en que viajaba|Accidente|Asalto|Ataque
A|e|Color de la casa de Coyoacán donde nació y murió, hoy su museo|Azul|Amarillo|Anaranjado
A|e|País donde nació su padre, Guillermo Kahlo|Alemania|Austria|Albania
A|e|Nombre de su novio de juventud, ___ Gómez Arias, que iba con ella en el accidente de 1925|Alejandro|Alberto|Andrés
A|e|«___ de la esperanza, mantente firme», cuadro de 1946 pintado después de una operación de columna|Árbol|Alma|Ancla
`;

// Cultura general de lo más conocido de México (Cote, 1 ene: «también quisiera que le incorporaras preguntas de cultura
// general de lo más conocido de México»): comida, geografía, historia, música y tradiciones. Mismo formato. Se suman a las de
// Frida (que se quedan todas): cada rueda mezcla los dos grupos (pickQuestions en wheel.js).
const RAW_MX = `
F|e|Legumbre que en México se come refrita y acompaña casi cualquier plato (en Chile, porotos)|Frijoles|Fideos|Fresas
F|e|Nombre que se abrevia «Pancho»: así se hacía llamar ___ Villa, caudillo de la Revolución Mexicana|Francisco|Fernando|Felipe
F|e|Taco de tortilla enrollada, larga y frita, que lleva el nombre de un instrumento musical|Flauta|Fajita|Fritanga
F|c|Mar al este de México, entre la península de Yucatán y Florida: el ___ de México|Golfo|Canal|Estrecho
R|e|Género de canción popular mexicana, como «El Rey» de José Alfredo Jiménez|Ranchera|Rumba|Reguetón
R|e|Río que marca gran parte de la frontera entre México y Estados Unidos, al que allá llaman río Grande|Río Bravo|Río Lerma|Río Balsas
R|c|Conjunto musical mexicano de trompetas, violines y guitarras, vestido de charro|Mariachi|Norteño|Banda
R|c|Prenda de ala muy ancha que se lleva en la cabeza, típica del charro mexicano|Sombrero|Poncho|Pañuelo
I|e|Lo que México celebra cada 16 de septiembre con el «Grito de Dolores»|Independencia|Igualdad|Identidad
I|c|Ciudad maya de Yucatán con la pirámide de Kukulkán, una de las siete nuevas maravillas del mundo|Chichén Itzá|Teotihuacán|Palenque
I|c|Bebida destilada típica de Jalisco que lleva el nombre de un pueblo de ese estado|Tequila|Mezcal|Pulque
I|c|Figura de papel y cartón rellena de dulces que se rompe con un palo en las fiestas|Piñata|Globo|Serpentina
D|e|Fiesta del 1 y 2 de noviembre, con altares, flores de cempasúchil y calaveritas de azúcar|Día de Muertos|Día de Reyes|Día del Niño
D|e|Antiguo nombre oficial de la Ciudad de México, que se abreviaba «D. F.»|Distrito Federal|Distrito Capital|Distrito Central
D|e|Pueblo donde el cura Miguel Hidalgo dio en 1810 el grito que inició la independencia de México|Dolores|Durango|Delicias
D|c|Capital del estado de Jalisco, tierra del mariachi y del tequila|Guadalajara|Monterrey|Puebla
A|e|Pueblo indígena, también llamado mexica, que fundó Tenochtitlan, donde hoy está la Ciudad de México|Aztecas|Mayas|Incas
A|e|Nombre que en México tiene la palta, con la que se prepara el guacamole|Aguacate|Ajonjolí|Alcachofa
A|e|Puerto y balneario del Pacífico, en Guerrero, famoso por los clavadistas de La Quebrada|Acapulco|Mazatlán|Puerto Vallarta
A|e|Planta de cuyo corazón se destilan el tequila y el mezcal|Agave|Aloe|Algodón
`;

const LETTERS = 'FRIDA';
const parse = (raw, cat) => raw.trim().split('\n').map((line) => {
  const [letter, how, q, a, x1, x2] = line.split('|').map((x) => x.trim());
  return { key: `frida:${letter}:${a}`, letter, contains: how === 'c', cat, level: 'f', q, a, alts: [x1, x2] };
});
// cat 'f' = vida y obra de Frida Kahlo; cat 'mx' = cultura general de México
const BANK = [...parse(RAW, 'f'), ...parse(RAW_MX, 'mx')];
const ALTS = Object.fromEntries(BANK.map((b) => [b.a, b.alts]));

module.exports = { BANK, ALTS, LETTERS, NAME: 'El Rosko de Frida' };
