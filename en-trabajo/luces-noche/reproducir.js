// Reproduce contra un Dell (o un Dell de prueba) la secuencia real de una noche en Mercado Kennedy, exactamente como la
// manda la Sala: GET /api/momento?nombre=…&sala=kennedy[&datos]&id=…&t=… con «Authorization: Bearer <clave>».
// Con --tablero manda además, 80 ms después, el mismo aviso como lo manda el tablero del local (sin clave, con
// &desde=sonido&firma=…), para probar que el Dell usa el primero y descarta el repetido.
//
//   DELL_URL=http://localhost:8080 DELL_CLAVE=… node reproducir.js [--rapido] [--tablero] [--archivo secuencia.json]
//
// Sin --rapido usa pausas de una noche real (unos 4 minutos en total, ver PAUSA); con --rapido, 300 ms entre avisos.
// La clave va solo en la variable de entorno: nunca en este repositorio.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const args = process.argv.slice(2);
const opt = (n) => args.includes(n);
const archivo = args.includes('--archivo') ? args[args.indexOf('--archivo') + 1] : path.join(__dirname, 'secuencia.json');
const url = String(process.env.DELL_URL || '').replace(/\/$/, '');
const clave = process.env.DELL_CLAVE || '';
if (!url || !clave) { console.error('Faltan DELL_URL y DELL_CLAVE'); process.exit(1); }

// Pausas de una noche real antes de cada aviso (segundos), por nombre; lo que no está, 5 s
const PAUSA = { sala_abierta: 0, bingo_numero: 12, bingo_ganador_aparece: 1, bingo_ganador_confirmado: 15, premio_entrega: 9, juego_fin: 20, rosko_pantalla: 10, rosko_pregunta: 3, rosko_correcta: 6, rosko_incorrecta: 6, rosko_pasa: 6, rosko_ganador: 1, sala_cerrada: 20 };
const firma = (id, nombre) => crypto.createHmac('sha256', clave).update(`${id}|${nombre}`).digest('hex').slice(0, 32);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const { avisos } = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  let id = Math.floor(Date.now() / 1000); // ids nuevos en cada corrida (el Dell descarta los repetidos)
  for (const a of avisos) {
    await sleep(opt('--rapido') ? 300 : (PAUSA[a.nombre] != null ? PAUSA[a.nombre] : 5) * 1000);
    id += 1;
    const more = Object.entries(a.datos || {}).map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('');
    const q = `/api/momento?nombre=${encodeURIComponent(a.nombre)}&sala=kennedy${more}&id=${id}&t=${Date.now()}`;
    const r = await fetch(url + q, { headers: { Authorization: `Bearer ${clave}` }, signal: AbortSignal.timeout(2000) }).then((x) => x.status, (e) => e.message);
    let r2 = '';
    if (opt('--tablero')) {
      await sleep(80);
      r2 = await fetch(`${url}/api/momento?nombre=${encodeURIComponent(a.nombre)}&sala=kennedy${more}&id=${id}&t=${Date.now()}&desde=sonido&firma=${firma(id, a.nombre)}`).then((x) => ` · tablero ${x.status}`, (e) => ` · tablero ${e.message}`);
    }
    console.log(`${new Date().toISOString().slice(11, 19)}  ${a.nombre}${more}  → ${r}${r2}`);
  }
})();
