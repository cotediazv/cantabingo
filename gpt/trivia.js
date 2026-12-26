// /gpt: las preguntas de la trivia de carreras (Cote, 26 dic: «trivia con preguntas y respuestas con cuatro alternativas y
// que tenga 4 segundos para responder»; «Trivia con cosas de carrera»).
// Cada pregunta: p (corta, para que se lea grande en el celular), ok (la correcta) y malas (las otras 3). Solo hechos que no
// cambian con el tiempo. El orden de las alternativas se baraja en cada pregunta (gpt/carrera.js) y en una misma partida
// no se repite una pregunta hasta que salieron todas.
const PREGUNTAS = [
  // Banderas y reglas
  { p: '¿Qué bandera indica el fin de la carrera?', ok: 'A cuadros', malas: ['Roja', 'Amarilla', 'Verde'] },
  { p: '¿Qué bandera avisa peligro en la pista?', ok: 'Amarilla', malas: ['Verde', 'Azul', 'A cuadros'] },
  { p: '¿Qué bandera pide dejar pasar a un auto más rápido?', ok: 'Azul', malas: ['Verde', 'Negra', 'Roja'] },
  { p: '¿Qué bandera detiene la carrera?', ok: 'Roja', malas: ['Azul', 'Verde', 'A cuadros'] },
  { p: '¿Qué indica la bandera verde?', ok: 'Pista libre', malas: ['Fin de carrera', 'Peligro', 'Última vuelta'] },
  { p: '¿Qué bandera descalifica a un piloto?', ok: 'Negra', malas: ['Azul', 'Verde', 'Amarilla'] },
  { p: '¿Cuántas luces rojas tiene la largada de la F1?', ok: '5', malas: ['3', '4', '7'] },
  { p: 'En la F1, ¿cuándo se larga?', ok: 'Al apagarse las luces', malas: ['Con luz verde', 'Con un disparo', 'Con una bandera'] },
  { p: '¿Qué es la «pole position»?', ok: 'Largar primero', malas: ['Ganar la carrera', 'Largar último', 'Parar en boxes'] },
  { p: '¿Qué es el «safety car»?', ok: 'Auto de seguridad', malas: ['Auto del ganador', 'Auto de reserva', 'Auto del jefe'] },
  { p: '¿Cuántos pilotos suben al podio?', ok: '3', malas: ['2', '4', '5'] },
  { p: '¿Qué significa F1?', ok: 'Fórmula 1', malas: ['Fuerza 1', 'Final 1', 'Fila 1'] },
  { p: '¿En qué año fue el primer Mundial de F1?', ok: '1950', malas: ['1930', '1965', '1977'] },
  // Pits y el auto
  { p: '¿Dónde cambian neumáticos los autos?', ok: 'En boxes', malas: ['En el podio', 'En la parrilla', 'En la chicana'] },
  { p: '¿Cuántos neumáticos se cambian en una parada de F1?', ok: '4', malas: ['1', '2', '3'] },
  { p: '¿Cómo se llama la formación de autos al largar?', ok: 'Parrilla', malas: ['Podio', 'Boxes', 'Chicana'] },
  { p: '¿Qué es una chicana?', ok: 'Curvas en zigzag', malas: ['Una bandera', 'Un neumático', 'Un trofeo'] },
  { p: '¿Qué neumáticos usa la F1 en pista seca?', ok: 'Lisos', malas: ['Con clavos', 'De nieve', 'Con cadenas'] },
  { p: '¿Para qué sirve el alerón?', ok: 'Pegar el auto al piso', malas: ['Frenar', 'Enfriar el motor', 'Llevar el número'] },
  { p: '¿Qué es un trompo?', ok: 'El auto gira en sí mismo', malas: ['Un adelantamiento', 'Una bandera', 'Una parada en boxes'] },
  // Pilotos famosos
  { p: '¿De qué país era Ayrton Senna?', ok: 'Brasil', malas: ['Argentina', 'Portugal', 'Italia'] },
  { p: '¿Cuántos títulos de F1 ganó Senna?', ok: '3', malas: ['1', '5', '7'] },
  { p: '¿Con qué equipo fue campeón Senna?', ok: 'McLaren', malas: ['Ferrari', 'Renault', 'Mercedes'] },
  { p: '¿De qué país es Michael Schumacher?', ok: 'Alemania', malas: ['Austria', 'Suiza', 'Francia'] },
  { p: '¿Cuántos títulos de F1 ganó Schumacher?', ok: '7', malas: ['3', '5', '9'] },
  { p: '¿Con qué equipo ganó Schumacher 5 títulos seguidos?', ok: 'Ferrari', malas: ['McLaren', 'Williams', 'Renault'] },
  { p: '¿De qué país es Lewis Hamilton?', ok: 'Inglaterra', malas: ['Australia', 'Canadá', 'Estados Unidos'] },
  { p: '¿Con qué equipo ganó Hamilton su primer título?', ok: 'McLaren', malas: ['Mercedes', 'Ferrari', 'Williams'] },
  { p: '¿Con qué bandera corre Max Verstappen?', ok: 'Países Bajos', malas: ['Alemania', 'Austria', 'Suiza'] },
  { p: '¿Con qué equipo ganó Verstappen su primer título?', ok: 'Red Bull', malas: ['Ferrari', 'Mercedes', 'McLaren'] },
  { p: '¿De qué país era Juan Manuel Fangio?', ok: 'Argentina', malas: ['Uruguay', 'Chile', 'España'] },
  { p: '¿Cuántos títulos de F1 ganó Fangio?', ok: '5', malas: ['2', '3', '7'] },
  // Escuderías y carreras famosas
  { p: '¿Qué animal está en el logo de Ferrari?', ok: 'Un caballo', malas: ['Un toro', 'Un león', 'Un águila'] },
  { p: '¿De qué país es la marca Mercedes?', ok: 'Alemania', malas: ['Italia', 'Francia', 'Japón'] },
  { p: '¿Cuántas horas dura la carrera de Le Mans?', ok: '24', malas: ['6', '12', '48'] },
  { p: '¿En qué país se corre Le Mans?', ok: 'Francia', malas: ['Italia', 'Bélgica', 'España'] },
  { p: '¿Qué carrera va por las calles de Montecarlo?', ok: 'GP de Mónaco', malas: ['Le Mans', 'Indy 500', 'El Dakar'] },
  { p: '¿En qué país se corren las 500 Millas de Indianápolis?', ok: 'Estados Unidos', malas: ['Canadá', 'México', 'Inglaterra'] },
  { p: '¿Qué toma el ganador de las 500 Millas de Indianápolis?', ok: 'Leche', malas: ['Agua', 'Jugo', 'Café'] },
  // Rally, el Dakar y Chile
  { p: '¿Quién va al lado del piloto en un rally?', ok: 'El copiloto', malas: ['El mecánico', 'El jefe de equipo', 'Nadie'] },
  { p: '¿El Dakar toma su nombre de una ciudad de qué país?', ok: 'Senegal', malas: ['Marruecos', 'Egipto', 'Kenia'] },
  { p: '¿En qué año pasó el Dakar por Chile por primera vez?', ok: '2009', malas: ['1999', '2003', '2015'] },
  { p: '¿Qué desierto chileno recorrió el Dakar?', ok: 'Atacama', malas: ['Sahara', 'Gobi', 'Mojave'] },
  { p: '¿Qué chileno corrió en la F1 entre 1981 y 1983?', ok: 'Eliseo Salazar', malas: ['Marcelo Ríos', 'Iván Zamorano', 'Chaleco López'] },
  { p: '¿Con quién se peleó Eliseo Salazar en Alemania 1982?', ok: 'Nelson Piquet', malas: ['Ayrton Senna', 'Alain Prost', 'Niki Lauda'] },
];

module.exports = { PREGUNTAS };
