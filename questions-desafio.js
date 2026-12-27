// Banco de preguntas de «¿Quién quiere ser ganador?» (antes «billonario»).
// Formato por línea:  nivel | categoría | pregunta | respuesta correcta | incorrecta | incorrecta | incorrecta
//   nivel: f = fácil (preguntas 1 a 4), m = medio (5 a 8), d = difícil (9 a 12)
//   categoría: g = cultura general, m = música, a = arte
// Las alternativas se barajan solas al repartir la pregunta. Para ampliar el banco basta con agregar líneas.
// 25 nov: de 116 a 484 preguntas (unas 47 partidas antes de que se repita una), con más temas de Chile, música y
// karaoke. Las escribió Claude: conviene que Cote las revise y borre o corrija las que no le gusten.
// 27 dic (Cote: «las preguntas… son demasiado fáciles… que tengan un poco de picardía, pues. Que la gente lo dude»):
// revisadas todas. Fuera las regaladas («¿Cuántos minutos tiene una hora?»); las fáciles ahora tienen una trampa o una duda
// (pero se pueden responder), las medias y difíciles subieron un escalón. Se mantienen 175 fáciles, 221 medias y 168 difíciles.
const RAW = `
f|g|¿Cuántas patas tiene una araña?|8|6|10|4
f|g|¿Cuánto es 7 por 8?|56|54|48|64
f|g|¿Qué animal aparece junto al cóndor en el escudo de Chile?|Huemul|Puma|Pudú|Guanaco
f|g|¿Cuál es la montaña más alta de América?|Aconcagua|Ojos del Salado|Chimborazo|Huascarán
f|g|¿En qué año llegó el ser humano a la Luna?|1969|1959|1972|1965
f|g|¿Qué poeta chilena ganó el Premio Nobel de Literatura en 1945?|Gabriela Mistral|Violeta Parra|Isabel Allende|Marcela Paz
f|g|¿Quién escribió «Veinte poemas de amor y una canción desesperada»?|Pablo Neruda|Nicanor Parra|Vicente Huidobro|Gonzalo Rojas
f|g|¿En qué continente está Egipto?|África|Asia|Europa|Oceanía
f|m|¿De qué país es el grupo ABBA?|Suecia|Noruega|Dinamarca|Inglaterra
f|m|¿Qué cantante es conocido como «el Rey del Rock and Roll»?|Elvis Presley|Chuck Berry|Little Richard|Michael Jackson
f|m|¿Qué cantante colombiana canta «Hips Don't Lie»?|Shakira|Karol G|Thalía|Jennifer Lopez
f|m|¿Cómo se llama el premio más famoso del Festival de Viña del Mar?|Gaviota de Plata|Cóndor de Oro|Estrella de Plata|Copihue de Oro
f|a|¿Qué pintor holandés se cortó parte de una oreja?|Vincent van Gogh|Rembrandt|Vermeer|Rubens
f|g|¿Cuál es el planeta más grande del sistema solar?|Júpiter|Saturno|Neptuno|Urano
f|g|¿Qué país le regaló a Estados Unidos la Estatua de la Libertad?|Francia|Inglaterra|España|Italia
f|g|¿Cuál es el animal terrestre más rápido del mundo?|Guepardo|León|Caballo|Gacela
f|g|¿Qué país tiene más habitantes en Sudamérica?|Brasil|Argentina|Colombia|Perú
f|g|¿Cuál es el planeta más cercano al Sol?|Mercurio|Venus|Marte|Tierra
f|m|¿Qué cantante chilena es conocida por «Tu falta de querer»?|Mon Laferte|Denise Rosenthal|Francisca Valenzuela|Javiera Mena
f|g|¿Qué representa el color blanco de la bandera de Chile?|La nieve de la cordillera|Las nubes|La paz del mar|La sal del desierto
f|g|¿Cuál es el animal más grande del planeta?|Ballena azul|Tiburón blanco|Elefante africano|Calamar gigante
f|g|¿Qué estadio de Santiago está en la comuna de Ñuñoa?|Estadio Nacional|Estadio Monumental|Estadio Santa Laura|Estadio Sausalito
f|m|¿Quién canta «Despacito» junto a Daddy Yankee?|Luis Fonsi|Ricky Martin|J Balvin|Bad Bunny
f|m|¿Qué cantante es conocida como «la Reina del Pop»?|Madonna|Britney Spears|Lady Gaga|Beyoncé
f|m|¿Qué cantante mexicano es conocido como «el Sol de México»?|Luis Miguel|Juan Gabriel|Alejandro Fernández|Vicente Fernández
f|m|¿De qué país es el cantante Bad Bunny?|Puerto Rico|México|Colombia|República Dominicana
f|m|¿De qué país es la cantante Karol G?|Colombia|México|Puerto Rico|Argentina
f|g|¿Qué cerro de Santiago tiene una gran estatua de la Virgen en su cumbre?|San Cristóbal|Santa Lucía|Manquehue|Renca
f|g|¿Cuántas regiones tiene Chile?|16|12|15|14
f|g|¿Quién es conocido como el «Padre de la Patria» en Chile?|Bernardo O'Higgins|José Miguel Carrera|Manuel Rodríguez|Arturo Prat
f|g|¿Cómo se llamaba el barco de Arturo Prat en el combate naval de Iquique?|Esmeralda|Covadonga|Huáscar|Independencia
f|g|¿Qué día se celebra el Día de las Glorias Navales en Chile?|21 de mayo|18 de septiembre|12 de octubre|1 de mayo
f|g|¿Cuál es la capital de Brasil?|Brasilia|Río de Janeiro|São Paulo|Salvador
f|g|¿Cuál es la capital de Uruguay?|Montevideo|Punta del Este|Colonia|Salto
f|g|¿Cuál es la capital de Estados Unidos?|Washington D. C.|Nueva York|Los Ángeles|Chicago
f|g|¿Cuántos planetas tiene el sistema solar?|8|9|7|10
f|g|¿Cuál es la estrella más cercana a la Tierra?|El Sol|Sirio|Alfa Centauri|La Estrella Polar
f|g|¿Cuál es el órgano más grande del cuerpo humano?|La piel|El hígado|El cerebro|Los pulmones
f|g|¿Cuántos dientes tiene un adulto con todas sus muelas?|32|28|30|36
f|g|¿Cuántas patas tiene un insecto?|6|8|4|10
f|g|¿Cuántos jugadores tiene un equipo de vóleibol en la cancha?|6|5|7|9
f|g|¿Qué tenista chileno llegó a ser número 1 del mundo en 1998?|Marcelo Ríos|Fernando González|Nicolás Massú|Nicolás Jarry
f|g|¿En qué año se jugó el Mundial de fútbol en Chile?|1962|1950|1970|1978
f|g|¿Quién escribió «El Principito»?|Antoine de Saint-Exupéry|Julio Verne|Victor Hugo|Hans Christian Andersen
f|g|¿Quién fundó la ciudad de Santiago?|Pedro de Valdivia|Diego de Almagro|Francisco Pizarro|Hernán Cortés
f|g|¿Cuántos segundos tiene una hora?|3.600|360|6.000|1.200
f|g|¿Cuál es el ave más grande del mundo?|Avestruz|Cóndor|Águila|Albatros
f|g|¿Qué fruta se usa en el pisco sour además del pisco?|Limón|Naranja|Piña|Maracuyá
f|m|¿Qué banda chilena canta «Tren al sur»?|Los Prisioneros|Los Tres|Lucybell|La Ley
f|m|¿Qué banda británica canta «Wonderwall»?|Oasis|Blur|Radiohead|Coldplay
f|m|¿Qué banda canta «Smells Like Teen Spirit»?|Nirvana|Pearl Jam|Foo Fighters|Green Day
f|m|¿Qué banda argentina canta «De música ligera»?|Soda Stereo|Los Fabulosos Cadillacs|Enanitos Verdes|Los Pericos
f|m|¿Cuántas notas tiene la escala musical básica (do, re, mi…)?|7|5|8|12
f|m|¿Qué nota musical va después de «sol»?|La|Fa|Si|Do
f|m|¿En qué mes se realiza normalmente el Festival de Viña del Mar?|Febrero|Diciembre|Septiembre|Mayo
f|m|¿Cómo se llama el vocalista de The Rolling Stones?|Mick Jagger|Keith Richards|Roger Daltrey|Robert Plant
f|a|¿Qué muralista mexicano fue esposo de Frida Kahlo?|Diego Rivera|David Alfaro Siqueiros|José Clemente Orozco|Rufino Tamayo
f|a|¿Qué pueblo chileno, cerca de Melipilla, es famoso por sus ollas de greda?|Pomaire|Rari|Chimbarongo|Isla Negra
f|m|¿Qué cantante mexicano de rancheras era conocido como «Chente»?|Vicente Fernández|Pedro Infante|Javier Solís|Jorge Negrete
f|m|¿Qué cantante canta «Vivir mi vida»?|Marc Anthony|Romeo Santos|Prince Royce|Ricky Martin
f|g|¿Cuántos jugadores tiene en la cancha un equipo de básquetbol (baloncesto)?|5|6|7|4
f|m|¿Qué cantante colombiano grabó «La bicicleta» junto a Shakira?|Carlos Vives|Juanes|Maluma|J Balvin
f|a|¿En qué ciudad se entregan los premios Óscar?|Los Ángeles|Nueva York|Las Vegas|San Francisco
f|g|¿Qué río atraviesa París?|Sena|Támesis|Danubio|Rin
f|a|¿Qué director hizo las películas «Jurassic Park» y «E.T.»?|Steven Spielberg|George Lucas|James Cameron|Martin Scorsese
f|m|¿Qué cantante dominicano canta «Burbujas de amor»?|Juan Luis Guerra|Romeo Santos|Prince Royce|Johnny Ventura
f|m|¿Qué instrumento tocaba el español Paco de Lucía?|Guitarra|Piano|Violín|Trompeta
f|g|¿Cuántos meses del año tienen 28 días?|Todos|Uno|Dos|Ninguno
f|g|Si un avión se estrella justo en la frontera entre Chile y Argentina, ¿dónde entierran a los sobrevivientes?|En ninguna parte: a los sobrevivientes no se les entierra|En Chile|En Argentina|Donde diga la familia
f|g|¿Qué pesa más: un kilo de plumas o un kilo de fierro?|Pesan lo mismo|El kilo de fierro|El kilo de plumas|Depende del viento
f|g|¿De qué color era el caballo blanco de Napoleón?|Blanco|Café|Negro|Gris
f|g|¿Cuántos animales de cada especie subió Moisés al arca?|Ninguno: el del arca fue Noé|Dos|Siete|Uno
f|g|Un gallo pone un huevo en la punta de un techo. ¿Hacia qué lado cae?|Hacia ningún lado: los gallos no ponen huevos|Hacia la izquierda|Hacia la derecha|Hacia donde sople el viento
f|g|¿Qué número sigue: 1, 1, 2, 3, 5, 8…?|13|11|12|10
f|g|¿Cuánto es 2 + 2 × 2?|6|8|4|10
f|g|En una carrera adelantas al que va segundo. ¿En qué lugar quedas?|Segundo|Primero|Tercero|Depende de la vuelta
f|g|Si mañana es domingo, ¿qué día fue ayer?|Viernes|Sábado|Jueves|Lunes
f|g|¿Cuántos huevos hay en una docena y media?|18|15|16|24
f|g|¿De qué color es la «caja negra» de los aviones?|Naranja|Negra|Roja|Plateada
f|g|Según la botánica, ¿qué es el tomate?|Un fruto|Una verdura|Un tubérculo|Una legumbre
f|g|¿Cuál de estos animales NO es un mamífero?|El pingüino|El delfín|El murciélago|La ballena
f|g|¿Cuántas patas tiene una mosca?|6|4|8|2
f|g|¿Qué animal es el pudú?|Un ciervo|Un roedor|Un marsupial|Un perro salvaje
f|g|¿Qué se celebra en Chile cada 18 de septiembre?|La Primera Junta Nacional de Gobierno|La firma del Acta de Independencia|La batalla de Maipú|El fin de la Guerra del Pacífico
f|g|¿Qué país tiene hoy más habitantes?|India|China|Estados Unidos|Indonesia
f|g|¿Cuántos jugadores hay en la cancha al empezar un partido de fútbol, sumando los dos equipos?|22|11|20|24
f|g|¿Cuántos minutos dura cada tiempo de un partido de fútbol?|45|90|40|30
f|g|¿Cuántas cuerdas tiene un violín?|4|5|6|3
f|g|En una tormenta, ¿qué llega primero?|La luz del relámpago|El sonido del trueno|Llegan juntos|Depende del viento
f|g|¿Qué animal puede dormir de pie?|El caballo|El perro|El gato|El cerdo
f|g|¿Cuál es el único mamífero capaz de volar de verdad?|El murciélago|La ardilla voladora|El colugo|El petauro del azúcar
f|g|¿Qué pesa más: un litro de agua o un litro de aceite?|El litro de agua|El litro de aceite|Pesan lo mismo|Depende de la marca
f|g|¿En qué país está el Polo Norte?|En ninguno: es océano congelado|Canadá|Rusia|Noruega
f|g|¿Cuál es el desierto más seco del mundo, sin contar los polos?|Atacama|Sahara|Gobi|Kalahari
f|g|¿Con cuántos países limita Chile?|3|2|4|5
f|g|¿Cuál de estos países NO limita con Chile?|Paraguay|Bolivia|Perú|Argentina
f|g|¿Cuál es la región más austral de Chile?|Magallanes y de la Antártica Chilena|Aysén|Los Lagos|Los Ríos
f|g|¿Cuál de estas ciudades chilenas está más al norte?|Arica|Iquique|Antofagasta|Calama
f|g|¿Cuál es la capital de la Región de Valparaíso?|Valparaíso|Viña del Mar|Quillota|San Antonio
f|g|¿En qué ciudad funciona el Congreso Nacional de Chile?|Valparaíso|Santiago|Viña del Mar|Rancagua
f|g|¿Cada cuántos años se elige presidente en Chile?|4|6|5|8
f|g|¿Qué día celebra Estados Unidos su independencia?|4 de julio|14 de julio|1 de julio|25 de mayo
f|g|¿Cuántos años son un lustro?|5|10|4|3
f|g|¿Cuántos años de matrimonio se celebran en las bodas de oro?|50|25|40|60
f|g|¿Cuántos años de matrimonio se celebran en las bodas de plata?|25|50|10|30
f|g|Si sumas todos los números de un dado común, ¿cuánto da?|21|36|18|24
f|g|¿Cuántos ceros tiene un millón?|6|5|7|9
f|g|¿Cuál es el número primo más pequeño?|2|1|3|0
f|g|¿Qué número romano representa el 100?|C|M|L|D
f|g|¿Qué número romano representa el 500?|D|L|C|M
f|g|¿De qué planta se obtiene el chocolate?|Cacao|Café|Vainilla|Coco
f|g|¿De qué planta se hace el tequila?|Agave|Caña de azúcar|Maíz|Cactus nopal
f|g|¿Qué cereal es la base de la cerveza tradicional?|Cebada|Arroz|Maíz|Avena
f|g|¿Qué lleva el «terremoto», el trago chileno, además de pipeño?|Helado de piña|Helado de frutilla|Crema chantilly|Jugo de limón
f|g|¿Con qué se preparan las sopaipillas «pasadas»?|Chancaca|Manjar|Pebre|Miel
f|g|¿Qué lleva el pebre chileno?|Tomate, cebolla, cilantro y ají|Palta, mayonesa y tomate|Choclo y albahaca|Pepino y yogur
f|g|¿Qué trago chileno se prepara con vino tinto y frutillas picadas?|Borgoña|Clery|Ponche|Navegado
f|g|¿Qué lleva el sándwich chacarero, además de la carne?|Porotos verdes, tomate y ají verde|Palta y mayonesa|Huevo y queso|Choclo y tomate
f|g|¿Qué es un «Barros Luco»?|Un sándwich de carne con queso|Un sándwich de pollo con palta|Un trago|Una empanada frita
f|g|¿Qué es un «Barros Jarpa»?|Un sándwich de jamón con queso|Un sándwich de carne con queso|Un postre|Un trago
f|g|¿Cuál de estos NO es un plato típico chileno?|Arepa|Pastel de choclo|Charquicán|Porotos granados
f|m|¿Quién canta «Tusa» junto a Nicki Minaj?|Karol G|Becky G|Anitta|Natti Natasha
f|m|¿Quién canta «Gasolina»?|Daddy Yankee|Don Omar|Wisin & Yandel|Tego Calderón
f|m|¿Cuál de estas bandas NO es chilena?|Soda Stereo|Los Bunkers|La Ley|Los Tres
f|m|¿Cuál de estos cantantes NO es colombiano?|Bad Bunny|Maluma|J Balvin|Karol G
f|m|¿Qué banda canta «Cuando pase el temblor»?|Soda Stereo|Los Prisioneros|La Ley|Los Jaivas
f|m|¿Qué banda grabó «Corazón espinado» junto a Carlos Santana?|Maná|Café Tacvba|Jaguares|Los Lobos
f|m|¿A qué cantante le dicen «Queen B», la abeja reina?|Beyoncé|Rihanna|Lady Gaga|Madonna
f|m|¿Cuál de estos instrumentos NO es de cuerda?|Clarinete|Arpa|Contrabajo|Charango
f|m|¿Quién canta «Corazón partío»?|Alejandro Sanz|David Bisbal|Enrique Iglesias|Pablo Alborán
f|m|¿Qué cantante español canta «Bulería»?|David Bisbal|Alejandro Sanz|Enrique Iglesias|David Bustamante
f|a|¿En qué ciudad viven Los Simpson?|Springfield|Shelbyville|Quahog|South Park
f|a|¿Cómo se llama Spider-Man cuando no está disfrazado?|Peter Parker|Clark Kent|Bruce Wayne|Tony Stark
f|a|¿De qué planeta viene Superman?|Krypton|Asgard|Tatooine|Vulcano
f|a|¿Qué famoso detective vive en el 221B de Baker Street?|Sherlock Holmes|Hércules Poirot|Columbo|Tintín
f|a|¿Cómo se llama la película de Pixar de un robot que limpia la Tierra abandonada?|WALL-E|Robots|Big Hero 6|El gigante de hierro
f|a|¿Qué actor interpretó a Jack en «Titanic»?|Leonardo DiCaprio|Brad Pitt|Matt Damon|Johnny Depp
f|a|¿En qué saga aparecen Frodo y el Anillo Único?|«El Señor de los Anillos»|«Harry Potter»|«Las crónicas de Narnia»|«Juego de tronos»
f|a|¿Qué programa animó Don Francisco durante 53 años?|Sábados Gigantes|Música Libre|Mekano|Venga conmigo
f|g|¿Qué campaña solidaria chilena anima Don Francisco desde 1978?|La Teletón|Un Techo para Chile|Hogar de Cristo|Coaniquem
f|g|¿Quién es la patrona de Chile?|La Virgen del Carmen|La Virgen de Andacollo|Santa Rosa de Lima|La Virgen de Guadalupe
f|g|¿A qué región de Chile pertenece Rapa Nui (Isla de Pascua)?|Valparaíso|Magallanes|Los Lagos|Atacama
f|g|¿Contra qué selección jugó Chile la final de la Copa América 2015?|Argentina|Brasil|México|Uruguay
f|g|¿Cómo se definió la final de la Copa América 2015 entre Chile y Argentina?|En penales|En los 90 minutos|Con gol de oro en el alargue|En un partido de desempate
f|g|¿Quién pateó el penal que le dio a Chile la Copa América 2015?|Alexis Sánchez|Arturo Vidal|Gary Medel|Charles Aránguiz
f|g|¿Qué club chileno ganó la Copa Libertadores en 1991?|Colo-Colo|Universidad de Chile|Universidad Católica|Cobreloa
f|g|¿Cómo se llama el partido entre Colo-Colo y Universidad de Chile?|El Superclásico|El Clásico Universitario|El Clásico Porteño|El Derbi del Sur
f|g|¿Cuántos brazos tiene un pulpo?|8|10|6|12
f|g|¿Cuál de estos animales es un reptil?|La tortuga|La rana|La salamandra|El ajolote
f|g|¿De qué color es la piel de un oso polar, bajo el pelo?|Negra|Blanca|Rosada|Gris
f|g|¿Cuántas jorobas tiene un dromedario?|1|2|3|Ninguna
f|g|¿Qué animal es un quirquincho?|Un armadillo|Un erizo|Un roedor|Un oso hormiguero
f|g|¿Qué órgano filtra la sangre y produce la orina?|Los riñones|El hígado|El páncreas|La vejiga
f|g|¿Qué es Plutón, según los astrónomos de hoy?|Un planeta enano|Un planeta|Una estrella|Una luna de Neptuno
f|g|¿Qué pasa cuando la Luna tapa al Sol?|Un eclipse solar|Un eclipse lunar|Una superluna|Un solsticio
f|g|¿En qué mes empieza el invierno en Chile?|Junio|Julio|Diciembre|Mayo
f|g|¿Cuál es el día más corto del año en Chile?|Alrededor del 21 de junio|Alrededor del 21 de diciembre|El 1 de enero|Alrededor del 21 de marzo
f|g|Cuando en Chile es verano, ¿qué estación es en España?|Invierno|Verano|Otoño|Primavera
f|g|¿Por qué punto cardinal se pone el sol?|Por el oeste|Por el este|Por el norte|Por el sur
f|g|Desde Santiago, ¿hacia qué punto cardinal está la cordillera de los Andes?|Al este|Al oeste|Al norte|Al sur
f|g|¿Qué metal se usa más en los cables eléctricos?|Cobre|Oro|Hierro|Plomo
f|g|¿De qué continente es originario el tomate?|América|Europa|Asia|África
f|g|¿Cuál es el continente más grande?|Asia|América|África|Europa
f|g|¿En qué continente está Australia?|Oceanía|Asia|África|América
f|g|¿Qué moneda se usa hoy en España?|Euro|Peseta|Peso|Dólar
f|g|¿Qué personaje aparece en el billete chileno de $10.000?|Arturo Prat|Bernardo O'Higgins|Manuel Rodríguez|Andrés Bello
f|g|¿Qué personaje aparece en el billete chileno de $5.000?|Gabriela Mistral|Arturo Prat|Bernardo O'Higgins|Violeta Parra
f|g|¿A qué número se llama a Carabineros en Chile?|133|131|132|134
f|g|¿A qué número se llama a Bomberos en Chile?|132|133|131|134
f|g|¿Cuál es el edificio más alto de Sudamérica?|Gran Torre Santiago (Costanera Center)|Torre Entel|Edificio Titanium|Torre Telefónica
f|g|¿Cuál es la línea más antigua del Metro de Santiago?|Línea 1|Línea 2|Línea 5|Línea 4
f|g|¿De qué color es la Línea 1 del Metro de Santiago?|Roja|Amarilla|Verde|Azul
f|g|¿Qué ciudad chilena es conocida como «la Ciudad Jardín»?|Viña del Mar|La Serena|Valdivia|Temuco
f|g|¿Qué ciudad chilena es conocida como «la ciudad de la eterna primavera»?|Arica|Iquique|La Serena|Copiapó
f|g|¿En qué ciudad está el Faro Monumental, frente a la Avenida del Mar?|La Serena|Valparaíso|Antofagasta|Viña del Mar
m|m|¿Quién compuso la canción «Gracias a la vida»?|Violeta Parra|Víctor Jara|Mercedes Sosa|Los Jaivas
m|g|¿Cuántos huesos tiene el cuerpo humano adulto?|206|180|250|312
m|g|¿En qué año comenzó la Primera Guerra Mundial?|1914|1918|1939|1905
m|g|¿Qué tenista chileno ganó dos medallas de oro en Atenas 2004?|Nicolás Massú|Marcelo Ríos|Fernando González|Nicolás Jarry
m|m|¿Quién compuso «Te recuerdo Amanda»?|Víctor Jara|Patricio Manns|Ángel Parra|Rolando Alarcón
m|g|¿Qué navegante dio nombre al estrecho del extremo sur de Chile?|Fernando de Magallanes|Francis Drake|Cristóbal Colón|Américo Vespucio
m|g|¿Cuál es la capital de Australia?|Canberra|Sídney|Melbourne|Perth
m|g|¿Cuál es la capital de Canadá?|Ottawa|Toronto|Montreal|Vancouver
m|g|¿En qué año se proclamó la independencia de Chile?|1818|1810|1817|1821
m|g|¿Qué elemento químico tiene el símbolo «Au»?|Oro|Plata|Aluminio|Argón
m|g|¿Qué elemento químico tiene el símbolo «Fe»?|Hierro|Flúor|Fósforo|Fermio
m|g|¿En qué año cayó el Muro de Berlín?|1989|1991|1985|1979
m|g|¿Cuál es el país más pequeño del mundo?|Ciudad del Vaticano|Mónaco|San Marino|Liechtenstein
m|g|¿Cuál es el hueso más largo del cuerpo humano?|Fémur|Tibia|Húmero|Peroné
m|g|¿Qué científico descubrió la penicilina?|Alexander Fleming|Louis Pasteur|Marie Curie|Robert Koch
m|g|¿Qué país tiene la mayor superficie del mundo?|Rusia|Canadá|China|Estados Unidos
m|g|¿Cuántos corazones tiene un pulpo?|3|1|2|4
m|g|¿Qué escritor creó al detective Sherlock Holmes?|Arthur Conan Doyle|Agatha Christie|Edgar Allan Poe|Charles Dickens
m|g|¿Quién escribió «Cien años de soledad»?|Gabriel García Márquez|Mario Vargas Llosa|Julio Cortázar|Isabel Allende
m|g|¿Qué escritor chileno ganó el Premio Nobel de Literatura en 1971?|Pablo Neruda|Nicanor Parra|José Donoso|Vicente Huidobro
m|m|¿De qué país era el compositor Frédéric Chopin?|Polonia|Francia|Austria|Alemania
m|m|¿Qué compositor escribió «Las cuatro estaciones»?|Antonio Vivaldi|Johann Sebastian Bach|Wolfgang Amadeus Mozart|Georg Friedrich Händel
m|m|¿Cuántas teclas tiene un piano estándar?|88|76|92|64
m|a|¿Quién pintó «La persistencia de la memoria», con relojes derretidos?|Salvador Dalí|René Magritte|Joan Miró|Pablo Picasso
m|a|¿Quién esculpió el «David» de mármol de Florencia?|Miguel Ángel|Donatello|Bernini|Rodin
m|a|¿Qué pintor español pintó el «Guernica»?|Pablo Picasso|Salvador Dalí|Joan Miró|Francisco de Goya
m|g|¿Cuál es la capital de Nueva Zelanda?|Wellington|Auckland|Christchurch|Queenstown
m|g|¿Cuál es la fórmula química de la sal común?|NaCl|KCl|NaOH|CaCO3
m|g|¿En qué año ocurrió el terremoto de Valdivia, el más fuerte jamás registrado?|1960|1939|1985|2010
m|g|¿Qué mamífero pone huevos y tiene pico de pato?|Ornitorrinco|Equidna|Nutria|Castor
m|g|¿Cuál es la capital de la Región de Magallanes?|Punta Arenas|Puerto Natales|Puerto Williams|Coyhaique
m|g|¿Cuál es la capital de la Región del Biobío?|Concepción|Los Ángeles|Chillán|Talcahuano
m|g|¿Cuál es la capital de la Región de Ñuble?|Chillán|Concepción|Talca|Linares
m|g|¿Cuál es la capital de la Región de La Araucanía?|Temuco|Angol|Villarrica|Pucón
m|g|¿Cuál es la capital de la Región de Coquimbo?|La Serena|Coquimbo|Ovalle|Vallenar
m|g|¿En qué región está el Parque Nacional Torres del Paine?|Magallanes|Aysén|Los Lagos|Atacama
m|g|¿Cuál es el río más largo de Chile?|Loa|Biobío|Maipo|Baker
m|g|¿Cuál es el río más caudaloso de Chile?|Baker|Loa|Mapocho|Maipo
m|g|¿Qué volcán se ve desde Pucón?|Villarrica|Osorno|Calbuco|Llaima
m|g|¿En qué archipiélago chileno vivió el marinero que inspiró «Robinson Crusoe»?|Juan Fernández|Chiloé|Isla de Pascua|Isla Navarino
m|g|¿Cuál es el río más caudaloso del mundo?|Amazonas|Nilo|Misisipi|Yangtsé
m|g|¿En qué ciudad boliviana está la sede del gobierno?|La Paz|Sucre|Santa Cruz|Cochabamba
m|g|¿Cuántos dientes de leche tiene un niño?|20|32|16|24
m|g|¿Qué vitamina produce el cuerpo con la luz del sol?|Vitamina D|Vitamina C|Vitamina A|Vitamina K
m|g|¿Qué órgano produce la insulina?|Páncreas|Hígado|Riñón|Estómago
m|g|¿Qué futbolista es el máximo goleador histórico de la selección chilena?|Alexis Sánchez|Marcelo Salas|Iván Zamorano|Eduardo Vargas
m|g|¿Qué lugar obtuvo Chile en el Mundial de 1962?|Tercero|Primero|Segundo|Cuarto
m|g|¿Qué famosa mina de cobre está junto a Calama?|Chuquicamata|El Teniente|Los Bronces|Andina
m|g|¿Qué ciudad chilena fue declarada Patrimonio de la Humanidad en 2003?|Valparaíso|Santiago|La Serena|Valdivia
m|g|¿Qué escritora chilena escribió «La casa de los espíritus»?|Isabel Allende|Marcela Paz|Gabriela Mistral|María Luisa Bombal
m|g|¿Qué escritora chilena creó a «Papelucho»?|Marcela Paz|Isabel Allende|Gabriela Mistral|Violeta Parra
m|g|¿Cómo se llama el año nuevo mapuche?|We Tripantu|Inti Raymi|Tapati|Nguillatún
m|g|¿En qué región de Chile está el valle del Elqui?|Coquimbo|Atacama|Valparaíso|O'Higgins
m|m|¿De qué país es la banda Enanitos Verdes, de «Lamento boliviano»?|Argentina|Chile|Bolivia|México
m|m|¿Qué banda chilena canta «El duelo»?|La Ley|Los Tres|Los Bunkers|Lucybell
m|m|¿Quién era el vocalista de La Ley?|Beto Cuevas|Jorge González|Álvaro Henríquez|Jorge Coulón
m|m|¿Quién era el vocalista de Los Prisioneros?|Jorge González|Beto Cuevas|Álvaro Henríquez|Claudio Narea
m|m|¿Qué banda chilena canta «Llueve sobre la ciudad»?|Los Bunkers|Los Prisioneros|La Ley|Los Jaivas
m|m|¿Qué banda chilena canta «Mira niñita»?|Los Jaivas|Los Bunkers|Inti-Illimani|Congreso
m|m|¿Qué cantante chilena canta «Amor completo»?|Mon Laferte|Javiera Mena|Francisca Valenzuela|Denise Rosenthal
m|m|¿Qué banda canta «Hotel California»?|Eagles|The Doors|Fleetwood Mac|Bon Jovi
m|m|¿Qué banda irlandesa canta «With or Without You»?|U2|The Cranberries|Coldplay|Oasis
m|m|¿Qué banda irlandesa canta «Zombie»?|The Cranberries|U2|The Corrs|Westlife
m|m|¿Qué cantante español canta «Bailando» junto a Gente de Zona?|Enrique Iglesias|Alejandro Sanz|David Bisbal|Pablo Alborán
m|m|¿Qué cantante mexicano es conocido como «el Divo de Juárez»?|Juan Gabriel|Luis Miguel|José José|Vicente Fernández
m|m|¿Qué cantante mexicano era conocido como «el Príncipe de la Canción»?|José José|Juan Gabriel|Luis Miguel|Marco Antonio Solís
m|m|¿Qué cantante cubana era conocida como «la Reina de la Salsa»?|Celia Cruz|Gloria Estefan|La India|Olga Tañón
m|m|¿Quién fue el vocalista de Soda Stereo?|Gustavo Cerati|Charly García|Fito Páez|Andrés Calamaro
m|m|¿Qué cantante argentino canta «Flaca»?|Andrés Calamaro|Fito Páez|Charly García|Gustavo Cerati
m|m|¿En qué ciudad nació el jazz?|Nueva Orleans|Nueva York|Chicago|Memphis
m|m|¿En qué ciudad se formaron The Beatles?|Liverpool|Londres|Mánchester|Birmingham
m|m|¿Quién canta «La Bamba» en su versión de 1958?|Ritchie Valens|Elvis Presley|Carlos Santana|Chuck Berry
m|m|¿Qué compositor alemán quedó sordo y aun así compuso la Novena Sinfonía?|Ludwig van Beethoven|Johannes Brahms|Richard Wagner|Felix Mendelssohn
m|m|¿Qué instrumento andino es una flauta de cañas de distintos largos?|Zampoña|Quena|Charango|Bombo
m|m|¿De qué país es originaria la cumbia?|Colombia|México|Perú|Argentina
m|a|¿Qué pintor francés es famoso por sus «Nenúfares»?|Claude Monet|Édouard Manet|Edgar Degas|Paul Gauguin
m|a|¿Qué pintor noruego pintó «El grito»?|Edvard Munch|Gustav Klimt|Egon Schiele|Wassily Kandinsky
m|a|¿Qué pintor austriaco pintó «El beso», lleno de dorado?|Gustav Klimt|Edvard Munch|Egon Schiele|Marc Chagall
m|a|¿Qué técnica de pintura usa pigmentos disueltos en agua?|Acuarela|Óleo|Carboncillo|Pastel
m|a|¿Cómo se llama la casa de Pablo Neruda en Valparaíso?|La Sebastiana|La Chascona|Isla Negra|La Moneda
m|a|¿En qué país está la Alhambra?|España|Marruecos|Portugal|Turquía
m|a|¿Qué movimiento artístico encabezó Salvador Dalí?|Surrealismo|Cubismo|Impresionismo|Expresionismo
m|g|¿Cuál es la capital de Turquía?|Ankara|Estambul|Esmirna|Antalya
m|g|¿Cuál es la capital de Suiza?|Berna|Zúrich|Ginebra|Basilea
m|g|¿Cuál es la capital de Escocia?|Edimburgo|Glasgow|Aberdeen|Dublín
m|g|¿Cuál es el lago navegable más alto del mundo?|Titicaca|Chungará|Victoria|Tahoe
m|g|¿Qué batalla de 1818 selló la independencia de Chile?|Batalla de Maipú|Batalla de Chacabuco|Batalla de Rancagua|Batalla de Yungay
m|g|¿En qué ciudad se celebraron los primeros Juegos Olímpicos modernos, en 1896?|Atenas|París|Londres|Roma
m|g|¿Cuánto mide una maratón?|42,195 km|40 km|21,097 km|50 km
m|g|¿Qué elemento químico tiene el símbolo «Ag»?|Plata|Oro|Argón|Aluminio
m|g|¿Cuál es el gas más abundante en el aire?|Nitrógeno|Oxígeno|Dióxido de carbono|Argón
m|g|¿Cuál es el planeta más caliente del sistema solar?|Venus|Mercurio|Marte|Júpiter
m|g|¿Qué científica fue la primera persona en ganar dos premios Nobel?|Marie Curie|Rosalind Franklin|Ada Lovelace|Lise Meitner
m|g|¿Cuál es el animal más rápido del mundo, cuando se lanza en picada?|Halcón peregrino|Guepardo|Águila real|Pez vela
m|g|¿En qué año se hundió el Titanic?|1912|1905|1920|1898
m|g|¿En qué año comenzó la Revolución Francesa?|1789|1776|1810|1804
m|g|¿Quién fue el primer ser humano en viajar al espacio?|Yuri Gagarin|Neil Armstrong|Buzz Aldrin|John Glenn
m|g|¿Cómo se llamaba la misión que llevó al ser humano a la Luna en 1969?|Apolo 11|Apolo 13|Géminis 4|Vostok 1
m|g|¿Qué emperador francés fue derrotado en Waterloo?|Napoleón Bonaparte|Luis XIV|Carlomagno|Luis XVI
m|g|¿Qué civilización construyó Chichén Itzá?|Maya|Inca|Azteca|Olmeca
m|g|¿Cuál era la capital del imperio inca?|Cusco|Lima|Quito|Machu Picchu
m|g|¿Qué pueblo originario construyó los moáis?|Rapanui|Mapuche|Aimara|Diaguita
m|g|¿Quién escribió «La Odisea»?|Homero|Virgilio|Sófocles|Platón
m|g|¿Quién escribió la novela «1984»?|George Orwell|Aldous Huxley|Ray Bradbury|H. G. Wells
m|g|¿Qué poeta chileno creó la «antipoesía»?|Nicanor Parra|Pablo Neruda|Vicente Huidobro|Gonzalo Rojas
m|m|¿Qué compositor ruso escribió «El lago de los cisnes»?|Piotr Ilich Chaikovski|Serguéi Rajmáninov|Ígor Stravinski|Nikolái Rimski-Kórsakov
m|m|¿Qué banda británica lanzó el disco «The Dark Side of the Moon»?|Pink Floyd|Led Zeppelin|The Who|Genesis
m|m|¿Qué banda canta «Stairway to Heaven»?|Led Zeppelin|Deep Purple|Black Sabbath|The Rolling Stones
m|m|¿En qué año murió Michael Jackson?|2009|2005|2012|2001
m|m|¿Quién compuso «Volver a los 17»?|Violeta Parra|Isabel Parra|Margot Loyola|Gabriela Pizarro
m|m|¿Quién compuso «El derecho de vivir en paz»?|Víctor Jara|Violeta Parra|Patricio Manns|Rolando Alarcón
m|a|¿Qué pintor neerlandés pintó «La joven de la perla»?|Johannes Vermeer|Rembrandt|Frans Hals|Jan van Eyck
m|a|¿Quién pintó «El nacimiento de Venus»?|Sandro Botticelli|Tiziano|Rafael|Leonardo da Vinci
m|a|¿Qué arquitecto diseñó el Parque Güell de Barcelona?|Antoni Gaudí|Le Corbusier|Santiago Calatrava|Frank Gehry
m|a|¿Qué escultor francés creó «El pensador»?|Auguste Rodin|Camille Claudel|Edgar Degas|Aristide Maillol
m|a|¿Qué artista estadounidense pintó las latas de sopa Campbell?|Andy Warhol|Roy Lichtenstein|Jackson Pollock|Keith Haring
m|a|¿En qué ciudad chilena está el Museo a Cielo Abierto, con murales en los cerros?|Valparaíso|Santiago|Antofagasta|Valdivia
m|m|¿Qué instrumento de metal se toca con tres pistones?|Trompeta|Saxofón|Clarinete|Oboe
m|g|¿Qué metal es líquido a temperatura ambiente?|Mercurio|Plomo|Estaño|Zinc
m|g|¿Cuántos meses del año tienen 31 días?|7|6|8|5
m|m|¿Qué grupo español canta «Hijo de la Luna»?|Mecano|Hombres G|La Oreja de Van Gogh|Presuntos Implicados
m|m|¿Qué cantante estadounidense de country canta «Jolene»?|Dolly Parton|Shania Twain|Taylor Swift|Reba McEntire
m|m|¿Qué cantante canadiense canta «Blinding Lights»?|The Weeknd|Drake|Bruno Mars|Harry Styles
m|m|¿Qué cantante hizo famoso el himno disco «I Will Survive»?|Gloria Gaynor|Donna Summer|Diana Ross|Tina Turner
m|a|¿Qué escritor creó al vampiro Drácula?|Bram Stoker|Mary Shelley|Edgar Allan Poe|Robert L. Stevenson
m|g|¿Qué grupo sanguíneo es conocido como «donante universal»?|O negativo|AB positivo|A negativo|B positivo
m|g|¿Qué piloto británico igualó los siete títulos de Michael Schumacher en la Fórmula 1?|Lewis Hamilton|Jenson Button|Nigel Mansell|Damon Hill
m|g|¿Qué ciudad romana quedó sepultada por la erupción del Vesubio?|Pompeya|Ostia|Rávena|Nápoles
m|m|¿Quién era el vocalista de Héroes del Silencio?|Enrique Bunbury|Fito Cabrales|Manolo García|Santiago Auserón
m|m|¿Qué cantante de tango compuso «Mi Buenos Aires querido» y «Por una cabeza»?|Carlos Gardel|Julio Sosa|Roberto Goyeneche|Edmundo Rivero
m|a|¿Qué actor interpretó al Guasón (Joker) en «Batman: El caballero de la noche» (2008)?|Heath Ledger|Joaquin Phoenix|Jared Leto|Jack Nicholson
m|g|¿Qué proteína le da el color rojo a la sangre?|Hemoglobina|Melanina|Queratina|Insulina
m|g|¿Qué boxeador se llamaba Cassius Clay antes de cambiar su nombre?|Muhammad Ali|Mike Tyson|Joe Frazier|George Foreman
m|g|¿Qué especia, la más cara del mundo, se obtiene de los estigmas de una flor?|Azafrán|Vainilla|Canela|Cardamomo
m|m|¿Qué cantante venezolano es conocido como «el Puma»?|José Luis Rodríguez|Ricardo Montaner|Franco de Vita|Oscar D'León
m|m|¿Qué banda británica grabó «Every Breath You Take»?|The Police|Duran Duran|Dire Straits|The Cure
m|m|¿Qué cantante grabó los éxitos «Mi tierra» y «Conga»?|Gloria Estefan|Celia Cruz|Olga Tañón|Thalía
m|a|¿Qué dibujante argentino creó a Mafalda?|Quino|Roberto Fontanarrosa|Liniers|Caloi
m|a|¿Qué actriz protagonizó «Vacaciones en Roma» (1953) junto a Gregory Peck?|Audrey Hepburn|Marilyn Monroe|Grace Kelly|Elizabeth Taylor
m|g|¿En qué deporte se disputa la Copa Davis?|Tenis|Golf|Polo|Vela
m|g|¿En qué unidad se mide la intensidad de la corriente eléctrica?|Amperio|Voltio|Vatio|Ohmio
m|g|¿Qué metal se mezcla con estaño para obtener bronce?|Cobre|Hierro|Plata|Aluminio
m|g|¿De qué país es capital Budapest?|Hungría|Rumanía|Austria|República Checa
m|a|¿Quién escribió la novela «Rayuela»?|Julio Cortázar|Jorge Luis Borges|Mario Vargas Llosa|Juan Carlos Onetti
m|a|¿Quién dirigió la película «El padrino» (1972)?|Francis Ford Coppola|Martin Scorsese|Brian De Palma|Sergio Leone
m|g|¿De qué color es la sangre de un pulpo?|Azul|Roja|Verde|Transparente
m|g|¿Cuántos parches tiene la pelota de fútbol clásica, de pentágonos y hexágonos?|32|24|36|20
m|g|¿Qué país ganó el primer Mundial de fútbol, en 1930?|Uruguay|Brasil|Argentina|Italia
m|m|¿Cuántas cuerdas tiene un charango tradicional?|10|6|8|12
m|g|¿Cuál es el desierto más grande del mundo?|La Antártica|El Sahara|Atacama|Gobi
m|g|¿Cuántos ceros tiene un billón, como se cuenta en Chile?|12|9|6|15
m|m|¿En qué país nació Luis Miguel?|Puerto Rico|México|España|Argentina
m|m|¿Qué cantante se llama en realidad Stefani Germanotta?|Lady Gaga|Madonna|Katy Perry|Gwen Stefani
m|m|¿A qué familia de instrumentos pertenece el saxofón, aunque sea de metal?|Viento madera|Viento metal|Percusión|Cuerda
m|g|¿En qué deporte ganó Francisca Crovetto la medalla de oro en París 2024?|Tiro (skeet)|Tenis|Atletismo|Ciclismo
m|g|¿Cuántos sets hay que ganar en un partido masculino de Grand Slam de tenis?|3|2|4|5
m|g|¿Cuál es la capital de Bolivia según su Constitución?|Sucre|La Paz|Santa Cruz|Cochabamba
m|g|¿Qué personaje aparece en el billete chileno de $20.000?|Andrés Bello|Arturo Prat|Manuel Rodríguez|Pablo Neruda
m|g|¿Qué cerro de Santiago se llamaba Huelén antes de la llegada de los españoles?|Santa Lucía|San Cristóbal|Manquehue|Renca
m|g|¿Cuál es el lago más grande de Chile?|General Carrera|Llanquihue|Villarrica|Ranco
m|g|¿Qué presidente chileno nacionalizó la gran minería del cobre en 1971?|Salvador Allende|Eduardo Frei Montalva|Jorge Alessandri|Patricio Aylwin
m|g|¿En qué año volvió la democracia a Chile, con la asunción de Patricio Aylwin?|1990|1988|1989|1993
m|g|¿En qué año fue el plebiscito del «Sí» y el «No» en Chile?|1988|1989|1990|1986
m|g|¿Qué país administra las islas Malvinas?|Reino Unido|Argentina|Chile|Francia
m|g|¿Cuál es la capital de la Región de Los Ríos?|Valdivia|Osorno|La Unión|Puerto Montt
m|g|¿Cuál es la capital de la Región de Aysén?|Coyhaique|Puerto Aysén|Chile Chico|Cochrane
m|g|¿Cuál es la capital de la Región de O'Higgins?|Rancagua|San Fernando|Rengo|Santa Cruz
m|g|¿Cuál es la capital de la Región del Maule?|Talca|Curicó|Linares|Constitución
m|g|¿Qué país tiene más lagos en el mundo?|Canadá|Finlandia|Rusia|Estados Unidos
m|g|¿Cuántos estados tiene Estados Unidos?|50|52|48|51
m|g|¿En qué año declaró su independencia Estados Unidos?|1776|1789|1810|1492
m|g|¿En qué ciudad fue asesinado el presidente John F. Kennedy?|Dallas|Washington|Nueva York|Houston
m|g|¿Cuánto vale aproximadamente el número pi?|3,1416|3,1614|2,7182|1,6180
m|g|¿Cuántos grados suman los ángulos interiores de un triángulo?|180|360|90|270
m|g|¿Cuánto es el 10 % del 10 % de 1.000?|10|100|1|20
m|g|Un ladrillo pesa un kilo más medio ladrillo. ¿Cuánto pesa el ladrillo?|2 kilos|1,5 kilos|1 kilo|3 kilos
m|g|Un bate y una pelota cuestan $1.100 en total, y el bate cuesta $1.000 más que la pelota. ¿Cuánto cuesta la pelota?|$50|$100|$10|$110
m|g|Si 5 máquinas hacen 5 tornillos en 5 minutos, ¿cuánto tardan 100 máquinas en hacer 100 tornillos?|5 minutos|100 minutos|20 minutos|50 minutos
m|g|¿Cuántos minutos tiene un día?|1.440|1.200|2.400|1.000
m|g|¿Qué animal tiene huellas digitales casi iguales a las humanas?|El koala|El chimpancé|El gorila|El orangután
m|g|¿Cuántos ojos tiene una abeja?|5|2|4|8
m|g|¿Qué animal tiene los ojos más grandes que su cerebro?|El avestruz|La lechuza|El cóndor|El búho
m|g|¿Cuál de estos «frutos secos» es en realidad una legumbre?|El maní|La almendra|La nuez|La castaña
m|g|¿Qué fruta tiene las semillas por fuera?|La frutilla|La frambuesa|El kiwi|La mora
m|g|¿Cuántas cavidades tiene el corazón humano?|4|2|3|6
m|g|¿Cuál es el elemento químico más abundante en el universo?|Hidrógeno|Helio|Oxígeno|Carbono
m|g|¿Cuál es el elemento químico más abundante en la corteza terrestre?|Oxígeno|Silicio|Hierro|Aluminio
m|m|¿Qué integrante de The Beatles fue asesinado en Nueva York en 1980?|John Lennon|Paul McCartney|George Harrison|Ringo Starr
m|m|¿Quién grabó «Purple Rain»?|Prince|Michael Jackson|Stevie Wonder|Lionel Richie
m|m|¿Qué grupo español canta «Un año más», el clásico de Año Nuevo?|Mecano|Hombres G|Los Secretos|Duncan Dhu
m|m|¿Quién canta «Mi gran noche»?|Raphael|Sandro|Camilo Sesto|Julio Iglesias
m|m|¿Quién canta «Vivir así es morir de amor»?|Camilo Sesto|Raphael|José Luis Perales|Nino Bravo
m|m|¿Qué cantante español grabó «Me olvidé de vivir»?|Julio Iglesias|Raphael|Camilo Sesto|Miguel Bosé
m|m|¿Quién canta «Amante bandido»?|Miguel Bosé|Raphael|Camilo Sesto|Alejandro Sanz
m|m|¿Qué banda grabó «Persiana americana»?|Soda Stereo|Los Prisioneros|Virus|Enanitos Verdes
m|m|¿Qué cantante grabó «Rata de dos patas»?|Paquita la del Barrio|Jenni Rivera|Rocío Dúrcal|Ana Gabriel
m|m|¿Qué cantante hizo famosa «Costumbres», de Juan Gabriel?|Rocío Dúrcal|Ana Gabriel|Paquita la del Barrio|Lupita D'Alessio
m|m|¿Qué grupo español canta «Mujer contra mujer»?|Mecano|Hombres G|Alaska y Dinarama|Presuntos Implicados
m|m|¿Qué banda grabó «Sweet Child O' Mine»?|Guns N' Roses|Bon Jovi|Aerosmith|Def Leppard
m|m|¿Qué banda grabó «Livin' on a Prayer»?|Bon Jovi|Guns N' Roses|Europe|Journey
m|m|¿Qué banda sueca grabó «The Final Countdown»?|Europe|ABBA|Roxette|The Cardigans
m|m|¿De qué país es el dúo Roxette?|Suecia|Noruega|Dinamarca|Alemania
m|a|¿Cuántas películas tiene la saga original de «Harry Potter»?|8|7|6|9
m|a|¿Qué actor interpretó a Forrest Gump?|Tom Hanks|Robin Williams|Kevin Costner|Jim Carrey
m|a|¿Qué película chilena ganó el Óscar a mejor película extranjera en 2018?|Una mujer fantástica|No|Machuca|El club
m|a|¿Qué cortometraje chileno ganó el Óscar a mejor corto animado en 2016?|Historia de un oso|Bestia|El niño y el mar|Ocho patas
m|g|¿Cómo se llama el principal paso fronterizo entre Chile y Argentina, en la ruta Los Andes–Mendoza?|Los Libertadores|Pehuenche|Pino Hachado|Jama
m|g|¿Qué papa visitó Chile en 1987?|Juan Pablo II|Pablo VI|Benedicto XVI|Francisco
m|g|¿Qué órgano del cuerpo puede regenerarse aunque se pierda gran parte de él?|El hígado|El riñón|El corazón|El páncreas
m|g|¿Cuántos litros de sangre tiene, más o menos, una persona adulta?|5|2|8|10
m|g|¿Qué parte del ojo le da su color?|El iris|La pupila|La córnea|La retina
m|g|¿Qué partícula del átomo tiene carga negativa?|El electrón|El protón|El neutrón|El fotón
m|m|¿Cuántas cuerdas tiene un bajo eléctrico estándar?|4|5|6|8
m|m|¿A qué cantante le dicen «The Boss»?|Bruce Springsteen|Jon Bon Jovi|Bob Dylan|Tom Petty
m|m|¿Qué banda chilena grabó «La voz de los '80»?|Los Prisioneros|Los Tres|Upa!|Aparato Raro
m|m|¿Qué banda chilena grabó «Déjate caer»?|Los Tres|Los Bunkers|La Ley|Lucybell
m|m|¿Qué banda grabó «Ella usó mi cabeza como un revólver»?|Soda Stereo|Los Prisioneros|La Ley|Los Tres
m|g|¿Contra qué selección ganó Chile la final de la Copa América Centenario 2016?|Argentina|Colombia|México|Perú
m|g|¿Por cuánto le ganó Chile a México en la Copa América Centenario 2016?|7 a 0|5 a 0|4 a 1|3 a 0
m|g|¿Cuántos hoyos tiene un campo de golf completo?|18|9|12|21
m|g|¿Cuánto dura un round de boxeo profesional masculino?|3 minutos|2 minutos|5 minutos|4 minutos
d|g|¿Quién fue el primero en gobernar Chile con el título de Presidente?|Manuel Blanco Encalada|Bernardo O'Higgins|Ramón Freire|Manuel Bulnes
d|g|¿A qué velocidad aproximada viaja la luz?|300.000 km por segundo|30.000 km por segundo|3.000 km por segundo|3 millones de km por segundo
d|g|¿Cuántos años duró la llamada Guerra de los Cien Años?|116|100|99|120
d|m|¿Cuántas sinfonías completó Beethoven?|9|5|7|12
d|m|¿En qué año se separó el grupo The Beatles?|1970|1965|1975|1980
d|m|¿Qué grupo chileno grabó el disco «Alturas de Machu Picchu» en 1981?|Los Jaivas|Inti-Illimani|Quilapayún|Illapu
d|a|¿Qué movimiento artístico fundaron Picasso y Braque?|Cubismo|Surrealismo|Impresionismo|Fauvismo
d|a|¿Cuál es el apellido del pintor chileno Roberto, figura del surrealismo?|Matta|Bravo|Zañartu|Mac-Clure
d|g|¿Cuántos países forman la Unión Europea?|27|25|28|30
d|g|¿Qué país tiene más pirámides en el mundo?|Sudán|Egipto|México|Perú
d|g|¿Cuál es la capital de Marruecos?|Rabat|Casablanca|Marrakech|Fez
d|g|¿Cuál es la capital de Nigeria?|Abuya|Lagos|Kano|Ibadán
d|g|¿Cuál es la capital de Vietnam?|Hanói|Ciudad Ho Chi Minh|Da Nang|Hue
d|g|¿Cuál es la capital de Islandia?|Reikiavik|Oslo|Helsinki|Copenhague
d|g|¿Cuál es la capital de Finlandia?|Helsinki|Estocolmo|Oslo|Tallin
d|g|¿Cuál es la capital de Kazajistán?|Astaná|Almaty|Taskent|Biskek
d|g|¿Qué país tiene más husos horarios, contando sus territorios?|Francia|Rusia|Estados Unidos|China
d|g|¿Cuál es el océano más pequeño?|Ártico|Índico|Atlántico|Antártico
d|g|¿Cuál es la montaña más alta de Chile?|Ojos del Salado|Aconcagua|Llullaillaco|Tupungato
d|g|¿Cuánto mide aproximadamente Chile continental de norte a sur?|4.300 km|2.000 km|6.500 km|1.500 km
d|g|¿En qué año se fundó Santiago?|1541|1536|1550|1520
d|g|¿Qué conquistador español fue el primero en llegar a Chile, en 1536?|Diego de Almagro|Pedro de Valdivia|Francisco Pizarro|Hernando de Magallanes
d|g|¿Qué toqui mapuche venció a Pedro de Valdivia en Tucapel?|Lautaro|Caupolicán|Galvarino|Colo Colo
d|g|¿Qué batalla de 1814 se conoce como «el Desastre»?|Rancagua|Maipú|Chacabuco|Cancha Rayada
d|g|¿En qué año comenzó la Guerra del Pacífico?|1879|1866|1891|1838
d|g|¿Qué país no participó en la Guerra del Pacífico?|Argentina|Perú|Bolivia|Chile
d|g|¿Cuántos jugadores tiene un equipo de rugby en la cancha?|15|11|13|12
d|g|¿Qué elemento químico tiene el símbolo «Na»?|Sodio|Nitrógeno|Neón|Níquel
d|g|¿Qué elemento químico tiene el símbolo «K»?|Potasio|Calcio|Kriptón|Carbono
d|g|¿Qué elemento químico tiene el símbolo «Cu»?|Cobre|Curio|Cesio|Cobalto
d|g|¿Qué elemento químico tiene el número atómico 1?|Hidrógeno|Helio|Oxígeno|Litio
d|g|¿Cuántos minutos tarda aproximadamente la luz del Sol en llegar a la Tierra?|8|1|30|60
d|g|¿Cuál es el hueso más pequeño del cuerpo humano?|Estribo|Yunque|Martillo|Falange
d|g|¿Cuántos cromosomas tiene una célula humana normal?|46|23|44|48
d|g|¿Cuál es el músculo más grande del cuerpo humano?|Glúteo mayor|Bíceps|Cuádriceps|Pectoral mayor
d|g|¿Qué mamífero terrestre tiene la gestación más larga?|Elefante|Jirafa|Rinoceronte|Camello
d|g|¿Cuántas cavidades tiene el estómago de una vaca?|4|2|3|1
d|g|¿Cuál era la capital del imperio azteca?|Tenochtitlan|Cusco|Teotihuacán|Tikal
d|g|¿Qué pueblo originario navegaba en canoas por los canales del extremo sur de Chile?|Kawésqar|Diaguita|Aimara|Atacameño
d|g|¿Cómo se llama la fiesta tradicional de Rapa Nui que se celebra en febrero?|Tapati|We Tripantu|La Tirana|Cuasimodo
d|g|¿En qué región se celebra la Fiesta de La Tirana?|Tarapacá|Antofagasta|Arica y Parinacota|Atacama
d|g|¿Qué día se celebra la Fiesta de La Tirana?|16 de julio|18 de septiembre|8 de diciembre|25 de julio
d|g|¿Qué idioma tiene más hablantes nativos en el mundo?|Chino mandarín|Inglés|Español|Hindi
d|g|¿Cuántos países hay en Sudamérica?|12|10|13|15
d|g|¿Qué país sudamericano no tiene salida al mar, además de Bolivia?|Paraguay|Uruguay|Ecuador|Venezuela
d|g|¿Cuál es el país más pequeño de Sudamérica?|Surinam|Uruguay|Guyana|Ecuador
d|g|¿Qué estrecho separa Europa de África?|Gibraltar|Bósforo|Magallanes|Ormuz
d|g|¿Cuál es el punto más profundo de los océanos?|Fosa de las Marianas|Fosa de Atacama|Fosa de Puerto Rico|Fosa de Java
d|g|¿Quién escribió «La metamorfosis», donde un hombre despierta convertido en insecto?|Franz Kafka|Albert Camus|Fiódor Dostoievski|Thomas Mann
d|g|¿Quién escribió «El túnel»?|Ernesto Sabato|Jorge Luis Borges|Julio Cortázar|Adolfo Bioy Casares
d|g|¿Qué escritor argentino escribió «El Aleph»?|Jorge Luis Borges|Ernesto Sabato|Julio Cortázar|Manuel Puig
d|g|¿Qué escritor chileno escribió «Hijo de ladrón»?|Manuel Rojas|José Donoso|Alberto Blest Gana|Francisco Coloane
d|g|¿Qué escritor chileno escribió «Martín Rivas»?|Alberto Blest Gana|Manuel Rojas|Baldomero Lillo|José Donoso
d|g|¿Qué escritor chileno escribió «Sub terra», sobre los mineros del carbón?|Baldomero Lillo|Manuel Rojas|Pablo de Rokha|Alberto Blest Gana
d|g|¿Qué poeta chileno escribió «Altazor»?|Vicente Huidobro|Pablo Neruda|Nicanor Parra|Raúl Zurita
d|g|¿Qué poeta chileno ganó el Premio Cervantes en 2003?|Gonzalo Rojas|Nicanor Parra|Jorge Edwards|Raúl Zurita
d|g|¿Qué escritor chileno escribió «Los detectives salvajes»?|Roberto Bolaño|José Donoso|Alejandro Zambra|Pedro Lemebel
d|g|¿Cuál era el nombre real de Gabriela Mistral?|Lucila Godoy Alcayaga|Ester Huneeus Salas|María Luisa Bombal|Isabel Allende Llona
d|g|¿Cuál era el nombre real de Pablo Neruda?|Neftalí Reyes Basoalto|Vicente García-Huidobro|Nicanor Parra Sandoval|Manuel Rojas Sepúlveda
d|m|¿Qué compositor austriaco escribió la ópera «La flauta mágica»?|Wolfgang Amadeus Mozart|Joseph Haydn|Franz Schubert|Johann Strauss
d|m|¿Qué compositor francés escribió el «Bolero»?|Maurice Ravel|Claude Debussy|Erik Satie|Georges Bizet
d|m|¿Qué compositor escribió la ópera «Carmen»?|Georges Bizet|Giuseppe Verdi|Giacomo Puccini|Gioachino Rossini
d|m|¿Qué compositor italiano escribió «La traviata» y «Aida»?|Giuseppe Verdi|Giacomo Puccini|Gioachino Rossini|Antonio Vivaldi
d|m|¿Qué pianista chileno fue uno de los grandes intérpretes de Beethoven del siglo XX?|Claudio Arrau|Roberto Bravo|Vicente Bianchi|Luis Advis
d|m|¿Cuántas cuerdas tiene un arpa de concierto?|47|36|52|24
d|m|¿Qué instrumento andino se fabricaba con el caparazón de un quirquincho?|Charango|Quena|Zampoña|Cuatro
d|m|¿Qué cantante se presentaba como Ziggy Stardust?|David Bowie|Elton John|Freddie Mercury|Prince
d|m|¿En qué año murió Elvis Presley?|1977|1969|1981|1985
d|m|¿En qué año se realizó el festival de Woodstock?|1969|1965|1972|1975
d|m|¿Quién compuso «Arriba en la cordillera»?|Patricio Manns|Víctor Jara|Violeta Parra|Ángel Parra
d|m|¿Qué banda chilena lanzó el disco «Corazones» en 1990?|Los Prisioneros|Los Tres|La Ley|Upa!
d|m|¿Qué banda chilena grabó su famoso «MTV Unplugged» en 1995?|Los Tres|La Ley|Los Prisioneros|Los Bunkers
d|m|¿De qué país es el grupo de cumbia Los Mirlos?|Perú|Chile|Colombia|México
d|a|¿Quién pintó «Las Meninas»?|Diego Velázquez|Francisco de Goya|El Greco|Bartolomé Murillo
d|a|¿Qué arquitecto diseñó el Museo Guggenheim de Bilbao?|Frank Gehry|Norman Foster|Renzo Piano|Zaha Hadid
d|a|¿Qué pintor francés es famoso por sus cuadros de bailarinas de ballet?|Edgar Degas|Claude Monet|Pierre-Auguste Renoir|Paul Cézanne
d|a|¿Qué pintor ruso es considerado uno de los pioneros del arte abstracto?|Wassily Kandinsky|Marc Chagall|Iliá Repin|Iván Aivazovski
d|a|¿Qué pintor chileno es famoso por sus cuadros hiperrealistas de paquetes envueltos?|Claudio Bravo|Roberto Matta|Nemesio Antúnez|José Balmes
d|a|¿De qué país era el autor del mural «Presencia de América Latina», en Concepción?|México|Chile|Argentina|Perú
d|a|¿Qué pintor chileno pintó el cuadro «Fundación de Santiago»?|Pedro Lira|Claudio Bravo|Roberto Matta|Alfredo Valenzuela Puelma
d|a|¿En qué pueblo chileno es famosa la artesanía de greda negra?|Quinchamalí|Pomaire|Rari|Chimbarongo
d|g|¿En qué país está Petra, la ciudad tallada en la roca?|Jordania|Egipto|Turquía|Marruecos
d|a|¿Qué director mexicano ganó el Óscar a mejor director por «Gravity» (2013)?|Alfonso Cuarón|Guillermo del Toro|Alejandro G. Iñárritu|Carlos Reygadas
d|g|¿Dónde se producen los glóbulos rojos en un adulto?|En la médula ósea|En el bazo|En el hígado|En el páncreas
d|m|¿Quién compuso el bolero «Bésame mucho»?|Consuelo Velázquez|Agustín Lara|Armando Manzanero|María Grever
d|m|¿De qué país es el grupo a-ha, de «Take On Me»?|Noruega|Suecia|Dinamarca|Finlandia
d|m|¿Qué banda canta «Don't Stop Believin'»?|Journey|Toto|Foreigner|Boston
d|a|¿Qué pintor neerlandés pintó «La ronda de noche»?|Rembrandt|Johannes Vermeer|Frans Hals|Vincent van Gogh
d|g|¿Qué científico publicó en 1869 la tabla periódica de los elementos que sirve de base hasta hoy?|Dmitri Mendeléyev|Antoine Lavoisier|John Dalton|Niels Bohr
d|g|¿Cuál de las siete maravillas del mundo antiguo estaba en Alejandría?|El Faro|El Coloso|Los Jardines Colgantes|El Mausoleo
d|g|¿Qué navegante portugués fue el primero en llegar por mar de Europa a la India?|Vasco da Gama|Bartolomé Díaz|Pedro Álvares Cabral|Fernando de Magallanes
d|m|¿Qué salsero compuso y cantó «Pedro Navaja»?|Rubén Blades|Héctor Lavoe|Gilberto Santa Rosa|Oscar D'León
d|m|¿Qué compositor argentino escribió «Libertango» y «Adiós Nonino»?|Astor Piazzolla|Aníbal Troilo|Osvaldo Pugliese|Mariano Mores
d|m|¿Qué integrante de Queen compuso «We Will Rock You»?|Brian May|Freddie Mercury|Roger Taylor|John Deacon
d|m|¿Quién compuso y grabó por primera vez la canción «Hallelujah», en 1984?|Leonard Cohen|Jeff Buckley|Bob Dylan|Bruce Springsteen
d|m|¿Qué compositor escribió «La cabalgata de las valquirias»?|Richard Wagner|Johann Strauss|Johannes Brahms|Georg F. Händel
d|a|¿Quién escribió la novela «Pedro Páramo»?|Juan Rulfo|Carlos Fuentes|Octavio Paz|Alejo Carpentier
d|a|¿Quién pintó el tríptico «El jardín de las delicias»?|El Bosco|Pieter Brueghel el Viejo|Jan van Eyck|Alberto Durero
d|a|¿Quién escribió la novela «Cumbres borrascosas»?|Emily Brontë|Charlotte Brontë|Jane Austen|Mary Shelley
d|a|¿Qué pintor español pintó «La familia de Carlos IV» y las «Pinturas negras»?|Francisco de Goya|Diego Velázquez|El Greco|Bartolomé E. Murillo
d|g|¿Cuál es el río más largo de Europa?|Volga|Danubio|Rin|Dniéper
d|g|¿Qué tratado de 1494 repartió entre España y Portugal las tierras por descubrir?|Tratado de Tordesillas|Tratado de Versalles|Paz de Westfalia|Tratado de Utrecht
d|g|¿Qué cordillera marca tradicionalmente el límite entre Europa y Asia?|Montes Urales|Montes Cárpatos|Alpes|Apeninos
d|g|¿Qué imperio conquistó Constantinopla en 1453?|El Imperio otomano|El Imperio persa|El Imperio mongol|El Imperio ruso
d|g|¿Qué astrónomo planteó en un libro de 1543 que la Tierra y los planetas giran alrededor del Sol?|Nicolás Copérnico|Galileo Galilei|Tycho Brahe|Claudio Ptolomeo
d|g|¿Cuál es la capital de Kenia?|Nairobi|Adís Abeba|Kampala|Dar es-Salam
d|g|¿Qué país ganó el Mundial de fútbol de 1966, jugado en su propio territorio?|Inglaterra|Alemania Federal|Portugal|Brasil
d|g|¿Qué buque chileno rescató en 1916 a los hombres de Shackleton en la isla Elefante?|La Yelcho|La Esmeralda|El Huáscar|La Covadonga
d|g|¿Qué planeta gira «acostado», con su eje casi horizontal?|Urano|Neptuno|Saturno|Venus
d|g|¿En qué planeta un día dura más que un año?|Venus|Mercurio|Marte|Júpiter
d|m|¿Cuál era el nombre real de Freddie Mercury?|Farrokh Bulsara|Frederick Morrison|Fred Jackson|Freddie Mercer
d|m|¿Qué cantante peruano popularizó el vals «La joya del Pacífico», dedicado a Valparaíso?|Lucho Barrios|Chabuca Granda|Arturo «Zambo» Cavero|Pedro Infante
d|m|¿Qué banda argentina grabó «Rasguña las piedras»?|Sui Generis|Soda Stereo|Los Abuelos de la Nada|Virus
d|a|¿Quién pintó «El hijo del hombre», con una manzana tapando la cara?|René Magritte|Salvador Dalí|Joan Miró|Max Ernst
d|g|¿Cuántos kilómetros mide, aproximadamente, la línea del ecuador?|40.000|20.000|60.000|12.700
d|g|¿Qué país tiene una bandera que no tiene cuatro lados?|Nepal|Suiza|Bután|Sri Lanka
d|g|¿Qué país tiene la bandera nacional más antigua en uso continuo?|Dinamarca|Suiza|Austria|Escocia
d|g|¿Cuál es la capital de Mongolia?|Ulán Bator|Astaná|Biskek|Taskent
d|g|¿Cuál es la capital de Filipinas?|Manila|Quezón|Cebú|Davao
d|g|¿En qué ciudad de Sudáfrica funciona el Poder Ejecutivo?|Pretoria|Ciudad del Cabo|Johannesburgo|Durban
d|g|¿Cuál es la capital de Pakistán?|Islamabad|Karachi|Lahore|Peshawar
d|g|¿Cuál es la capital de Myanmar (Birmania)?|Naipyidó|Rangún|Mandalay|Bagan
d|g|¿De qué país es capital Tiflis?|Georgia|Armenia|Azerbaiyán|Moldavia
d|g|¿Qué dos países sudamericanos no limitan con Brasil?|Chile y Ecuador|Chile y Uruguay|Ecuador y Bolivia|Perú y Chile
d|g|¿En qué país está el Salto Ángel, la caída de agua más alta del mundo?|Venezuela|Brasil|Guyana|Colombia
d|g|¿En qué región está la laguna San Rafael, con su glaciar?|Aysén|Magallanes|Los Lagos|Los Ríos
d|g|¿Qué volcán hizo erupción en 2008 y obligó a evacuar el pueblo del mismo nombre?|Chaitén|Calbuco|Puyehue|Villarrica
d|g|¿Qué presidente chileno se quitó la vida al terminar la Guerra Civil de 1891?|José Manuel Balmaceda|Domingo Santa María|Aníbal Pinto|Federico Errázuriz Zañartu
d|g|¿Qué presidente chileno asumió en 1920 y volvió a asumir en 1932?|Arturo Alessandri Palma|Carlos Ibáñez del Campo|Juan Antonio Ríos|Pedro Aguirre Cerda
d|g|¿Qué presidente chileno, de lema «Gobernar es educar», creó la Corfo en 1939?|Pedro Aguirre Cerda|Arturo Alessandri Palma|Juan Antonio Ríos|Gabriel González Videla
d|g|¿En qué año votaron las mujeres por primera vez en una elección presidencial chilena?|1952|1949|1934|1964
d|g|¿En qué año llegó el primer ser humano a la cima del Everest?|1953|1938|1961|1972
d|g|¿Quién llegó primero al Polo Sur, en 1911?|Roald Amundsen|Robert Scott|Ernest Shackleton|Richard Byrd
d|g|¿Cuántos años duró la Guerra de los Treinta Años?|30|31|28|33
d|g|¿En qué país están las ruinas de Angkor Wat?|Camboya|Tailandia|Vietnam|Laos
d|g|¿Cuál era la capital del Imperio bizantino?|Constantinopla|Roma|Atenas|Alejandría
d|g|¿Qué rey de Francia murió en la guillotina en 1793?|Luis XVI|Luis XIV|Luis XV|Carlos X
d|g|¿Cuál es el grupo sanguíneo más común en Chile?|O positivo|A positivo|B positivo|AB positivo
d|g|¿Qué astrónomo formuló las tres leyes del movimiento de los planetas?|Johannes Kepler|Galileo Galilei|Nicolás Copérnico|Tycho Brahe
d|g|¿A cuántos grados Celsius está el cero absoluto?|−273,15 °C|−100 °C|−459,67 °C|−196 °C
d|g|¿Cuál es el símbolo químico del plomo?|Pb|Pl|Po|Pm
d|g|¿Cuál es el símbolo químico del estaño?|Sn|St|Es|Ta
d|g|¿Qué gas da la luz rojo anaranjada de los letreros luminosos clásicos?|Neón|Argón|Xenón|Helio
d|g|¿A qué velocidad viaja el sonido en el aire, aproximadamente?|343 metros por segundo|1.000 metros por segundo|150 metros por segundo|3.000 metros por segundo
d|g|¿Cuál de estos observatorios del norte de Chile es un radiotelescopio?|ALMA|Paranal|La Silla|Cerro Tololo
d|m|¿Quién compuso y grabó «Run Run se fue pa'l norte»?|Violeta Parra|Margot Loyola|Isabel Parra|Gabriela Pizarro
d|m|¿Qué grupo chileno grabó «Todos juntos» en 1972?|Los Jaivas|Inti-Illimani|Quilapayún|Illapu
d|m|¿Quién compuso la sonata para piano «Claro de luna»?|Ludwig van Beethoven|Claude Debussy|Frédéric Chopin|Franz Liszt
d|m|¿Qué compositor escribió «El Mesías», con su famoso «Aleluya»?|Georg Friedrich Händel|Johann Sebastian Bach|Joseph Haydn|Wolfgang Amadeus Mozart
d|m|¿Qué guitarrista es conocido como «Slowhand»?|Eric Clapton|Jimmy Page|Jeff Beck|Keith Richards
d|a|¿Quién escribió «La ciudad y los perros»?|Mario Vargas Llosa|Gabriel García Márquez|Julio Cortázar|Juan Carlos Onetti
d|a|¿Qué escritora chilena escribió «La amortajada»?|María Luisa Bombal|Marta Brunet|Isabel Allende|Gabriela Mistral
d|a|¿Qué escritor chileno escribió «El obsceno pájaro de la noche»?|José Donoso|Jorge Edwards|Manuel Rojas|Roberto Bolaño
d|a|¿Qué escritor chileno escribió «Tengo miedo torero»?|Pedro Lemebel|Roberto Bolaño|Alejandro Zambra|Hernán Rivera Letelier
d|a|¿Qué escritor chileno escribió «La reina Isabel cantaba rancheras»?|Hernán Rivera Letelier|Pedro Lemebel|Luis Sepúlveda|Marcela Serrano
d|a|¿Qué escritor chileno escribió «Un viejo que leía novelas de amor»?|Luis Sepúlveda|Hernán Rivera Letelier|José Donoso|Antonio Skármeta
d|a|¿Qué escritor chileno escribió «Ardiente paciencia», que inspiró la película «El cartero»?|Antonio Skármeta|Luis Sepúlveda|José Donoso|Jorge Edwards
d|a|¿Quién pintó «El 3 de mayo de 1808»?|Francisco de Goya|Diego Velázquez|El Greco|Bartolomé E. Murillo
d|a|¿Quién pintó «El caminante sobre el mar de nubes»?|Caspar David Friedrich|William Turner|John Constable|Eugène Delacroix
d|a|¿Quién pintó «La libertad guiando al pueblo»?|Eugène Delacroix|Jacques-Louis David|Théodore Géricault|Gustave Courbet
d|a|¿Qué arquitecto chileno ganó el Premio Pritzker en 2016?|Alejandro Aravena|Mathias Klotz|Smiljan Radić|Juan Grimm
d|a|¿Quién dirigió la película chilena «No» (2012), con Gael García Bernal?|Pablo Larraín|Andrés Wood|Sebastián Lelio|Alejandro Jodorowsky
d|a|¿Quién dirigió la película chilena «Machuca» (2004)?|Andrés Wood|Pablo Larraín|Sebastián Lelio|Silvio Caiozzi
d|a|¿Qué película ganó el primer Óscar a mejor película, en 1929?|Alas|Casablanca|Lo que el viento se llevó|El cantante de jazz
d|a|¿Cuántos premios Óscar ganó «Titanic»?|11|9|14|7
d|g|¿Qué chileno fue uno de los goleadores del Mundial de 1962?|Leonel Sánchez|Jorge Toro|Honorino Landa|Eladio Rojas
d|g|¿Qué tenista chilena ganó el campeonato de Estados Unidos (hoy US Open) en 1937?|Anita Lizana|Daniela Seguel|Alexa Guarachi|Bárbara Castro
d|g|¿Cuántos jugadores tiene en el agua un equipo de waterpolo?|7|6|5|8
`;

const BANK = RAW.trim().split("\n").map((line) => {
  const [level, cat, q, a, ...wrong] = line.split('|').map((x) => x.trim());
  return { key: q, level, cat, q, a, wrong };
}).filter((b) => b.q && b.a && b.wrong.length === 3);

module.exports = { BANK };
