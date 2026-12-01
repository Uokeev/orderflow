# OrderFlow · prototipo para la prueba de confirmación

Sitio estático (sin login, pensado para celular) con las 5 pantallas del journey crítico:

| # | Pantalla | Archivo | Quién la ve |
|---|---|---|---|
| 1 | Ficha del pedido con botón **"Enviar al cliente"** | `pastelera/index.html` | Pastelera |
| 2 | Mensaje de WhatsApp (saludo + pedido + link con vista previa + "¿Algo no calza?…") | Lo arma el botón de la pantalla 1 | Clienta |
| 3 | Página del pedido con **"Confirmar"** grande visible sin scroll | `p/1/` … `p/8/`, `p/piloto/`, `p/demo/` | Clienta |
| 4 | **¡Pedido confirmado!** | Misma página, después de tocar Confirmar | Clienta |
| 5 | Tabla de pedidos: **"Confirmado · hh:mm"**, **"Cliente dice que pagó (no verificado)"** + **"Marcar como verificado"** | `pastelera/pedidos.html` | Pastelera |

Links por participante: `p/1/` a `p/6/` para las 6 sesiones, `p/7/` y `p/8/` de reserva, `p/piloto/` para el ensayo.
`p/demo/` no registra nada: es el link para la profesora y para mostrar el prototipo.

## Qué queda registrado (Google Sheet)

Cada evento llega a la hoja `Eventos` con la hora del servidor de Google:

- `envio`: la pastelera tocó "Enviar al cliente" para ese participante (empieza el cronómetro).
- `abrio`: la clienta abrió su link.
- `confirmo`: la clienta tocó Confirmar (incluye milisegundos desde que abrió la página).

El menú **OrderFlow > Armar resumen** crea la hoja `Resumen` con una fila por participante: segundos entre el envío y Confirmar, y si fue dentro de 2 minutos. La tabla de pedidos (pantalla 5) muestra lo mismo en vivo.
No se guarda ningún nombre ni número de teléfono, solo el número de participante, la hora, el tamaño de pantalla y el navegador.

## Puesta en marcha (unos 15 minutos)

### 1. Publicación (GitHub Pages)
El sitio generado está en `docs/` y GitHub Pages lo publica desde la rama `main`, carpeta `/docs`, en `https://uokeev.github.io/orderflow/`.
Si cambias `config.json` o `plantillas/`, ejecuta `python3 construir.py` y sube los cambios de `docs/`.

### 2. Conectar el Google Sheet
1. Crea una hoja de cálculo nueva en Google Drive ("OrderFlow · registro prueba").
2. Extensiones > Apps Script. Borra lo que haya y pega `apps-script/Code.gs`. Guarda.
3. Implementar > Nueva implementación > tipo **Aplicación web**. Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier usuario**. Autoriza los permisos.
4. Copia la URL que termina en `/exec` y pégala en `config.json` como `sheet_url`.
5. Ejecuta `python3 construir.py` y sube el cambio (solo cambia `docs/assets/config.js`). También puedes pasarme la URL y lo hago yo.
6. Prueba: abre `.../p/piloto/`, toca Confirmar y revisa que aparezcan filas en la hoja `Eventos`.

### 3. Probar la vista previa en WhatsApp (antes de la primera sesión)
1. Abre `.../pastelera/?p=piloto` en el celular que va a enviar y toca **Enviar al cliente**.
2. Envíalo a un número de prueba. Revisa que aparezca la tarjeta "Confirmar pedido · Dulce Taller" con la imagen.
3. Si la tarjeta no aparece, espera unos segundos con el mensaje escrito antes de enviarlo (WhatsApp la arma mientras escribes). Si sigue sin aparecer, anótalo: es el riesgo 3 de HW12.

## Durante cada sesión
1. Abre `pastelera/?p=1` (o `?p=2`, … según la sesión), o elige el participante en **Ajustes**, el panel plegado al final de la página. El selector no aparece arriba, así que no sale en el video. Luego toca **Enviar al cliente**. Se abre WhatsApp con el mensaje listo; elige el chat de la participante y envía. Si se envía desde otro teléfono, usa **Copiar mensaje**.
2. Desde ese momento no ayudes. El registro guarda el envío y el Confirmar.
3. Si una participante abre el link en otro celular o lo abre dos veces, igual queda solo su primer Confirmar en el resumen.
4. Si necesitas repetir una sesión con la misma persona, usa un link de reserva (`p/7/`, `p/8/`) para no mezclar datos.

## Cambiar nombres o el pedido
Todo está en `config.json` (pastelera, negocio, producto, porciones, fecha, detalle, total). Si participa una pastelera real, pon su nombre y negocio, ejecuta `python3 construir.py` y sube los cambios de `docs/`. La imagen de la tarjeta está en `plantillas/og.png` y tiene escrito "Dulce Taller"; si cambias el negocio, avísame para regenerarla.

## Fuera del prototipo
Resumen diario (D), stock (E) y planes de precio. El precio se cobraría fuera de la interfaz, con un link de pago de Khipu al final del beta (nota de la lámina 8).

## Capturas
`capturas/` tiene las 5 pantallas tomadas en un celular simulado de 360 × 740 px. El botón Confirmar termina a 409 px de alto, es decir, visible sin scroll incluso en pantallas chicas. Para el apéndice conviene reemplazar la pantalla 2 por una captura real de WhatsApp.

## Versión 2 (concepto, sin probar): pedir un cambio
`v2/` muestra la siguiente iteración: además de Confirmar, la clienta puede tocar "Pedir un cambio", elegir qué cambiar (fecha u hora, sabor, tamaño, detalle, otro), escribirle una nota a la pastelera y ver "Cambio enviado". No registra datos y lleva la etiqueta "Versión 2 · concepto sin probar". En la lámina 8 va en "cambios posteriores / qué queda sin probar". No se usa en las sesiones: las participantes solo reciben links `p/1/`…`p/6/`.
Capturas: `capturas/6-v2-pedido.png`, `7-v2-pedir-cambio.png`, `8-v2-cambio-enviado.png`.

## Editar el pedido antes de enviarlo
En `pastelera/`, elige el participante y toca **Editar pedido**. Eliges la torta del catálogo, las personas, el diseño, la entrega y el detalle, y puedes guardar un nombre para la clienta. El total se calcula solo: personas × precio por persona + recargo por diseño, con IVA incluido (19%) y desglosado.
- El pedido editado viaja dentro del link (`p/3/?o=…`). La página de la clienta, el mensaje de WhatsApp y la tabla de pedidos muestran esos datos. Cada pedido editado recibe su propio número (#0148 + posición del participante).
- El **nombre de la clienta** solo se guarda en el navegador de quien envía. Sirve para que la tabla y los botones muestren un nombre en vez de P1, P2… No va en el link ni en el Google Sheet. En el video usa un nombre ficticio o la inicial, nunca el nombre real de la participante.
- **Restablecer** vuelve al escenario fijo de HW12 (torta de chocolate para 12, sábado 11:00, con nombre, $38.000). Con ese pedido el link queda limpio, sin `?o=`.
- El registro sigue siendo por número de participante. El evento `envio` lleva además `pedidoEditado: si/no`, aunque la hoja actual no guarda esa columna.
- La tarjeta de vista previa ahora es genérica ("Carla te envió tu pedido…"), para que no contradiga un pedido editado.

**Ojo con la prueba:** la regla keep/revise/stop se fijó para el pedido de la prueba. Si en alguna sesión usas un pedido editado, anótalo en la tabla de resultados.

## Precios (catálogo)
Los precios están en `config.json` (`catalogo`, `disenos`, `iva`) e incluyen IVA. El pedido de la prueba sale del catálogo: torta de chocolate a $2.500 por persona × 12 = $30.000, más diseño simple (nombre o mensaje) $8.000, total $38.000 (IVA $6.067). `construir.py` revisa que el catálogo siga dando los $38.000 del escenario de HW12.
La página de la clienta muestra el mismo desglose que la pastelera: torta, diseño, entrega, total e IVA incluido.
Los precios son de ejemplo, inventados para el prototipo. No son datos de mercado ni evidencia de precio.
