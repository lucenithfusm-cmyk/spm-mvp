# Tarjetas visuales de Movimiento · 20 de noviembre de 2026

> Nota de archivo (2 dic 2026): los originales de diseño mencionados en este documento se conservan en `archive/spm-before-cleanup-20261202` (`98205fcdeb222aec05ee16d148a0d1b99cde305a`), no en el árbol de publicación. Las seis imágenes WebP aprobadas y su manifiesto permanecen sin cambios.

## Alcance autorizado

La propietaria aprobó las plantillas de Movimiento el 19 de noviembre y solicitó publicar el conjunto en el repositorio público `lucenithfusm-cmyk/spm-mvp` y en el proyecto Vercel `spm-premium-staging`. El 20 de noviembre pidió adaptar solamente la presentación de la primera tarjeta (día 2) al estilo de las demás conservando su imagen original. La adaptación fue mostrada y recibió aprobación expresa: «Quedó perfecta, publícala junto con las otras imágenes».

## Material recuperado y asignación

Se recuperaron la imagen original y ocho imágenes generadas; varias son variantes de un mismo tema. Los archivos de origen se conservan en `premium-v2/assets/movement-daily-cards/source/`. No se cuentan las variantes como nueve tarjetas diarias distintas.

| Día | Recurso publicado | Origen |
| --- | --- | --- |
| 2 | `day-02.webp` | Adaptación aprobada de la imagen original de circulación |
| 5 | `day-05.webp` | Plantilla horizontal de pausas del tiempo sentado |
| 8 | `day-08.webp` | Plantilla horizontal de movimiento cotidiano y escaleras |
| 11 | `day-11.webp` | Plantilla de movilidad corporal |
| 14 | `day-14.webp` | Plantilla cardiovascular; se corrigió únicamente la etiqueta gráfica de día 11 a día 14 para corresponder a la caminata con cambios de ritmo existente |
| 23 | `day-23.webp` | Plantilla de actividad en el agua |

No se recuperaron imágenes distintas aprobadas para los días 17 (fuerza funcional), 20 (movimiento después de una comida) y 26 (baile). Estas actividades conservan su presentación y funcionamiento existentes. La usuaria fue informada durante la publicación. No se inventaron diseños de reemplazo ni se eliminó ninguna actividad.

`asset-manifest.json` registra dimensiones, tamaño y SHA-256 de cada imagen servida. Todas conservan el encuadre completo; WebP cambia la codificación para su uso en la web, sin recortes de la composición.

## Comportamiento

- La vista Hoy presenta una tarjeta compacta para cada uno de los seis días con imagen recuperada.
- Al abrir la actividad se muestra la imagen completa, junto a la guía de voz existente, las indicaciones y las acciones de guardar, volver y abrir la biblioteca.
- Se conservan las nueve asignaciones de Movimiento, sus identificadores, instrucciones, restricciones, registros y destinos de biblioteca para natación y baile.
- Los bloqueos de práctica conservan su tratamiento existente; una imagen no habilita el audio ni la práctica cuando el perfil está restringido.
- Las referencias de los scripts se versionan para que la revisión cargue esta publicación.
- La pausa del acceso comercial y de pagos sigue vigente.

## Edición visual

Se utilizó la herramienta integrada de edición de imágenes con dos referencias: la imagen original de circulación y la plantilla horizontal aprobada de pausa del sedentarismo. La petición fue conservar protagonista, escena y superposición anatómica, adaptando la composición a tarjeta horizontal con fondo claro, azul petróleo y dorado. Texto del día 2: «Activa tu circulación», «Un hábito para cuidar tu circulación y tu bienestar sexual» y «Camina a un ritmo cómodo y observa cómo se siente tu cuerpo».

En la plantilla cardiovascular se solicitó únicamente sustituir «DÍA 11» por «DÍA 14», conservando el diseño y el resto del texto. Los originales previos quedan conservados junto a las versiones utilizadas.

## Revisión

Ruta estable: `/premium-v2/revision-programas-28-dias.html?programa=lifestyle&dia=2`.

La verificación enfocada cubre la asignación de imágenes, el mantenimiento del calendario, las restricciones, la navegación y el guardado por día. La publicación no certifica ni corrige validaciones históricas ajenas a este cambio.
