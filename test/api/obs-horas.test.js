// Escena fija de OBS (krbstage-web/index.html): hora y fecha de cada GC de enero según la tabla de su flyer
const test=require('node:test');const assert=require('node:assert');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../../krbstage-web/index.html'),'utf8');
const plano=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const esc=s=>String(s);
const src=html.match(/function hrsGC\(d,n\)\{[\s\S]*?\n  \}/)[0];
const hrsGC=new Function('plano','esc',src+';return hrsGC')(plano,esc);
const fechaDe=new Function('plano','g','fecha',"return "+html.match(/fecha:(\/KARAOKE\/[^?]*\?'Jueves a sábado':fecha)/)[1])
const hrs=(l)=>({hours:l.map(([label,time])=>({label,time}))});
test('viernes 15 en Kennedy: Karaoke Night Show con la hora del Especial y la fecha real',()=>{
  const d=hrs([['Música','19:00'],['Previa','20:30'],['Especial','21:00'],['Karaoke','22:00'],['Fiesta','00:30']]);
  assert.strictEqual(hrsGC(d,'Karaoke Night Show · Salsa'),'Especial <em>21:00</em>');
  assert.strictEqual(fechaDe(plano,{n:'Karaoke Night Show · Salsa'},'Viernes 15 de enero'),'Viernes 15 de enero');
});
test('Karaoke Night genérico sigue igual',()=>{
  assert.strictEqual(hrsGC(hrs([['Karaoke','22:00']]),'Karaoke Night'),'Desde las <em>22:00</em>');
  assert.strictEqual(fechaDe(plano,{n:'Karaoke Night'},'x'),'Jueves a sábado');
});
test('Canta y Gana: hora de «Juegos y despecho»',()=>{
  const d=hrs([['Música','19:00'],['Previa en vivo','19:30'],['Juegos y despecho','20:00'],['Karaoke y fiesta','22:00']]);
  assert.strictEqual(hrsGC(d,'Canta y Gana'),'Desde las <em>20:00</em>');
});
test('Tarde de juegos: hora de «Juegos de Frida»',()=>{
  assert.strictEqual(hrsGC(hrs([['Música','13:30'],['Juegos de Frida','14:15']]),'Tarde de juegos'),'Desde las <em>14:15</em>');
});
test('Doble: hora del show',()=>{
  assert.strictEqual(hrsGC(hrs([['Música','19:00'],['Show','21:00']]),'Celia Cruz'),'Show <em>21:00</em>');
});
test('con las etiquetas de la GLOSA (SHOW, LOS JUEGOS DE FRIDA)',()=>{
  assert.strictEqual(hrsGC(hrs([['MÚSICA Y VIDEOS','19:00'],['SHOW','21:30']]),'Selena'),'Show <em>21:30</em>');
  assert.strictEqual(hrsGC(hrs([['MÚSICA Y VIDEOS','13:30'],['LOS JUEGOS DE FRIDA','14:15']]),'Tarde de juegos'),'Desde las <em>14:15</em>');
});
test('GLOSA: Karaoke Night Show toma la hora de SHOW, el tributo la de TRIBUTO',()=>{
  assert.strictEqual(hrsGC(hrs([['MÚSICA Y VIDEOS','19:00'],['SHOW','21:15'],['KARAOKE','22:00']]),'Karaoke Night Show · Salsa'),'Especial <em>21:15</em>');
  assert.strictEqual(hrsGC(hrs([['MÚSICA Y VIDEOS','19:00'],['TRIBUTO','21:30']]),'Creedence'),'Show <em>21:30</em>');
});
test('GLOSA: Noche de juegos de Tobalaba toma la hora real de LOS JUEGOS DE TOBALABA',()=>{
  assert.strictEqual(hrsGC(hrs([['MÚSICA Y VIDEOS','18:30'],['LOS JUEGOS DE TOBALABA','19:30']]),'Noche de juegos'),'Desde las <em>19:30</em>');
});
