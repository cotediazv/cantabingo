# Pantalla de la tele de Cote (manual, 20 dic)

Cote pidió: «Que te dé el manual completo cómo se hace para que tú puedas seguir trabajando desde ahí. Conmigo». Manual entregado por Duet y comprobado por Code 0, que leyó la planilla.

- **Tele**: tiene abierta fija https://cantabingo.onrender.com/tv. La página la hizo Code 3 y está en el repositorio. Cote nunca toca la tele: nunca hay que pedirle que cambie un enlace ni que haga pasos en ella.
- **Planilla**: «Pantalla Cote», id 1I9ltYnygY_YmxmDlsONulFe7B3BEqQyWnYpvpGlyOZE (cuenta krbstage). Pestañas: Agenda, Zonas, Mostrar, Presentacion.
- **Qué se escribe**: conector Google Sheets, acción `update_values` en `Mostrar!A2:B2`.
  - A2 (izquierda): calendario / kennedy / frida / tobalaba / «<local> vertical» / «<local> gc» / sala / presentacion / «lamina N» / libre.
  - B2 (derecha): un enlace a una imagen, una página https o un HTML completo pegado en la celda. El HTML va dentro del marco de autoajuste de escala.
  - Para cambiar un trozo de un HTML largo: findReplace (batchUpdate) en Mostrar!B2, con un texto de búsqueda único para no tocar otras filas.
- **Actualización**: sola, en 1 a 4 s.
- **Imágenes**: en Drive krbstage, compartidas como «cualquiera con el enlace, lector». Se muestran con https://lh3.googleusercontent.com/d/ID=w1600 o con drive.google.com/thumbnail?id=ID&sz=w2000.
- **Estética**: la de KRB. Fondo de noche, dorado #f4bf5a, los colores de cada local, letras Big Shoulders, Manrope y JetBrains Mono. Nada «de jardín infantil».
- **Costumbre de Duet**: cuando Cote pedía «pon X», respondía solo «Ok» y lo ponía.
