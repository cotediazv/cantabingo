// «La Hora de la Verdad» (sala mexicana de los sábados en Frida Kahlo; Cote, 31 dic: «El juego de escrúpulos que se llame
// La Hora De La Verdad»): dilemas picantes, como el juego de mesa Escrúpulos, para adultos y picarones sin ser groseros ni
// explícitos. El animador le hace una a cada persona que sube y, al final, el público vota a quién le cree más (1 ene).
// Para cambiar o agregar preguntas basta con editar esta lista (una por línea).
const RAW = `
Tu ex te escribe a las 3 de la mañana: «¿Estás despierto?». ¿Contestas?
¿Alguna vez revisaste el celular de tu pareja a escondidas?
Tu ex te invita a su matrimonio. ¿Vas… y bailas toda la noche?
¿Has mirado las redes de tu ex esta misma semana?
¿Le has dicho «te quiero» a alguien solo para que no se fuera?
Tu mejor amigo te confiesa que le gusta tu ex. ¿Le das la bendición?
¿Alguna vez dijiste que estabas en tu casa cuando estabas de fiesta?
¿Has llorado con una canción de despecho en el auto, a todo volumen?
Encuentras una foto antigua con tu ex. ¿La borras o la guardas «por si acaso»?
Si tu ex te pidiera volver hoy, aquí, delante de todos, ¿volverías?
¿Has dejado un mensaje en visto a propósito para hacerte el difícil?
¿Te has puesto celoso de alguien que tu pareja ni siquiera conocía?
¿Has mandado un audio de despecho del que te arrepentiste al otro día?
Por error le mandas un piropo a tu jefe en vez de a tu pareja. ¿Lo borras o lo asumes?
¿Has coqueteado con alguien solo para darle celos a otra persona?
¿Has dicho «es solo un amigo» de alguien que no era solo un amigo?
En una fiesta ves a tu ex con su nueva pareja. ¿Te vas o te quedas a lucirte en la pista?
¿Alguna vez inventaste una excusa para irte temprano de una cita aburrida?
¿Te quedaste con una polera de tu ex y todavía la usas?
Tu pareja te pregunta cuántas parejas has tenido. ¿Dices el número real?
¿Has dado un beso que no le contarías a nadie de tu mesa?
¿Has bloqueado y desbloqueado a la misma persona más de tres veces?
¿Le has mentido a tu pareja sobre cuánto gastaste en una noche de fiesta?
Te regalan un viaje con tu ex, «solo como amigos». ¿Aceptas?
¿Has dicho «voy saliendo» cuando recién te estabas metiendo a la ducha?
¿Te has enamorado de alguien en una sola noche de fiesta?
¿Alguna vez te pillaron llegando de madrugada y te inventaste una historia?
¿Has fingido que te encantaba un regalo de tu pareja?
Si pudieras leer el último chat de tu ex con su nueva pareja, ¿lo leerías?
¿Has cantado una canción de despecho pensando en alguien que está en este local?
¿Alguna vez le diste un número falso a alguien en una fiesta?
¿Tienes guardado el contacto de un ex con otro nombre?
¿Le has contado a alguien un secreto que juraste no contar?
Tu pareja baila muy apretado con otra persona. ¿Te pones celoso o te sumas al baile?
¿Has mirado el perfil de la nueva pareja de tu ex para compararte?
¿Has dicho «nunca más vuelvo a tomar» y al fin de semana siguiente estabas de nuevo en la fiesta?
`;

const BANK = RAW.trim().split('\n').map((q) => q.trim()).filter(Boolean);
module.exports = { BANK, NAME: 'La Hora de la Verdad' };
