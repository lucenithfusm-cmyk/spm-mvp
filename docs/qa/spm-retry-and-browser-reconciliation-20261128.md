# Reintentos y conciliación de navegador · 28/11/2026

## Corrección de producto

Las pantallas táctiles de Erección y las técnicas de Control generan `date` al guardar. Si una respuesta de red se pierde, el adaptador conserva el intento incierto; la fecha recién generada hacía parecer que las respuestas habían cambiado y bloqueaba el segundo intento antes de llamar al servidor.

`recordIntent` omite únicamente las marcas temporales superiores de guardado (`completedAt`, `savedAt`, `at`, `date`) al comparar la intención. El payload original se conserva íntegro y se reutiliza junto con su revisión y UUID. Una modificación de respuestas sigue rechazada mientras falta confirmación; las fechas anidadas forman parte de la comparación.

La regresión en `tests/live-progress-postgres.test.cjs` pierde la respuesta **después** de ejecutar el guardado en PostgreSQL local. No lee entre intentos, porque esa lectura limpiaría el payload pendiente y escondería el defecto. Verifica rechazo de respuestas diferentes antes de un segundo RPC, igualdad de las dos solicitudes del reintento válido, una sola fila, revisión 1, fecha original y ausencia de cierre o avance. La suite local aprobó **13/13**, con log completo en `spm-retry-postgres-20261128.tap`.

## Contratos de los nueve smokes

Los smokes se contrastaron con los controladores y calendarios actuales. La navegación común espera restauración y sigue la entrada visible a Hoy, tanto desde el mapa explícito como desde la restauración directa. No cambia el día para evitar requisitos.

| Smoke | Contrato comprobado |
|---|---|
| Respiración | La inicialización vacía legítima del día 1 conserva sesiones, competencias y avance vacíos; no equivale a una práctica. |
| Entrada | El modo `welcome=1` mantiene la comprobación explícita de mapa, CTA, foco y geometría. |
| Práctica diaria | Pantallas táctiles vigentes, fallo y reintento sin lectura intermedia, actividades mixtas, cierre explícito y final del ciclo. |
| Seguridad y calendario | Restricciones, cero y No aplica, controles reales de hábitos y apoyo Conexión del calendario. |
| Erección | Diez lecciones, apoyos de Focalización, recursos, laboratorio semanal y avisos de seguridad. |
| Recursos | Seis rutas por 28 días, alternativas pélvicas separadas, video fallido/reintentado y ausencia de avance por consultar recursos. |
| Rutas integrales | Contexto del servidor y del cliente coherente; seguimientos 1/14/28 con respuestas y persistencia reales. |
| Cadencia | Conciencia semanal para el perfil no preparado; fuerza solo para el perfil preparado; alternancia con Control e historias disponibles. |
| Videos | Entradas táctiles actuales y colecciones históricas como fixtures de componente explícitos, conservando las verificaciones reales de reproducción y códec del CI. |

El workflow ejecuta los nueve comandos, acumula sus fallos y termina con error si falla cualquiera. Así se muestran también los fallos posteriores al primer smoke. Ningún comando de navegador se convierte en opcional.

Las comprobaciones locales de DOM usan el HTML real, sus scripts y datos sintéticos. No acreditan geometría, reproducción H.264, ejecución de iframes o sonido físico. La ejecución completa de navegador corresponde a GitHub Actions; su resultado exacto debe consultarse en las comprobaciones del [PR #85](https://github.com/lucenithfusm-cmyk/spm-mvp/pull/85), asociadas al commit que se esté revisando.

## Inventarios completos

Los dos inventarios se publican como JSON gzip sin pérdida. Sus tablas y explicaciones se mantienen en Markdown. No se recortan guiones ni filas para facilitar la transferencia.

| Inventario | JSON descomprimido | Archivo gzip | Contenido |
|---|---:|---:|---|
| `editorial-20261127/active-corpus.json.gz` | 12.146.599 bytes | 447.157 bytes | 171 paquetes; 6.948 referencias; 350 modificadas y 6.598 conservadas. |
| `spm-voice-20261127-inventory.json.gz` | 2.157.341 bytes | 148.693 bytes | 90 fuentes; 279 llamadas candidatas; 965 textos candidatos; 13 piezas narradas y 17 videos locales. |

Se verificaron los 171 hashes de fuente del corpus contra los archivos entregados, sin diferencias. Los conteos editoriales se conservan. La prueba de exclusión de fuentes internas del deployment aprobó **6/6**, incluyendo las rutas gzip.

SHA-256 del JSON editorial descomprimido: `44aafd1c3becd484dd96efbe9e8b6e635acdd567be585dbc5882b9dc8ab35d38`.

SHA-256 del JSON de voz descomprimido: `aa59f8b84612c27c9de2c6efce7c8ebcad03f78b927403acdc7f65b455933157`.

## Límites de entrega

La publicación de revisión conserva los pendientes ya documentados: prueba alojada de Supabase, guiones completos de doce videos, escucha en dispositivos físicos, arte de cuatro Insights y decisiones clínicas indicadas en la instrucción maestra. La comparación de texto fuente y las pruebas sintéticas no sustituyen esas verificaciones.
