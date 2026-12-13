# SPM: publicación única y almacenamiento · 2 de diciembre de 2026

## Respaldo y alcance
- Punto de recuperación previo: `98205fcdeb222aec05ee16d148a0d1b99cde305a` (rama `archive/spm-before-cleanup-20261202`).
- PR #85 y #86 forman parte de su historial de ancestros. No implica una nueva aprobación clínica.
- PR #88 (recuperación de Pelvic Floor Lab) sigue en revisión independiente; no se fusiona ni altera aquí.
- No se cambia la pausa comercial, los datos clínicos, Supabase, los audios, los GIF, los videos ni la navegación.

## Lote 1: tarjetas de Movimiento
Los 11 originales/variantes de diseño se retiran de la rama de publicación (20.364.709 bytes). Se conservan en la rama de archivo y en el historial Git; no se reescribe la historia. La lista de recursos activos y sus hashes no cambia. Fuente: docs/MOVEMENT_CARDS_RELEASE_2026-11-20.md y asset-manifest.json.

- `premium-v2/assets/movement-daily-cards/source/day-02-restyled.png`
- `premium-v2/assets/movement-daily-cards/source/day-14-corrected-label.png`
- `premium-v2/assets/movement-daily-cards/source/heart-original-day-label.png`
- `premium-v2/assets/movement-daily-cards/source/mobility-approved.png`
- `premium-v2/assets/movement-daily-cards/source/original-circulation.jpg`
- `premium-v2/assets/movement-daily-cards/source/stairs-approved.png`
- `premium-v2/assets/movement-daily-cards/source/stairs-portrait-variant.png`
- `premium-v2/assets/movement-daily-cards/source/standing-break-variant.png`
- `premium-v2/assets/movement-daily-cards/source/standing-up-approved.png`
- `premium-v2/assets/movement-daily-cards/source/swimming-approved.png`
- `premium-v2/assets/movement-daily-cards/source/walking-variant.png`

Las seis imágenes vigentes WebP (días 2, 5, 8, 11, 14, 23) se conservan byte a byte. El manifiesto conserva los nombres de origen por trazabilidad; no son URLs de publicación. Se excluye y bloquea el directorio source/ para impedir que vuelva a desplegarse accidentalmente.

## Política permanente
1. Un único recurso/módulo aprobado para cada actividad; eliminar del árbol de publicación solo lo sustituido y probado.
2. Conservar historial recuperable en Git, no mantener varias versiones en Vercel.
3. Antes de retirar módulos antiguos, comprobar dependencias directas, dinámicas, puente de Hoy, revisión de 28 días, bibliotecas y seguridad. No inferir obsolescencia por sufijos v1/v2.
4. No fusionar cambios de almacenamiento mientras fallen las pruebas relevantes. No eliminar despliegues históricos sin confirmar su respaldo y su falta de uso.
5. Agrupar cambios de publicación y omitir builds de documentación/pruebas exclusivamente. La comparación debe realizarse respecto al último despliegue exitoso; ante falta de SHA o error, compilar.
6. Medir el consumo posterior en Vercel; el tamaño del árbol Git no equivale a la cuota facturada.

## Validación
`node --test tests/deployment-source-boundary.test.cjs tests/deployment-storage-movement.test.cjs`
y QA de Movimiento / paridad de módulos.
