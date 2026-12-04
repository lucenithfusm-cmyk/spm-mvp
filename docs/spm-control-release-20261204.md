# SPM Control · candidata independiente de revisión · 4 diciembre 2026

Control: producto independiente de 28 días, sin eliminar la ruta EP de Elite. Precio y pasarela se definen después en la tienda. Vitality queda fuera de este trabajo. Sin duplicar recursos multimedia.

## Recorrido
- `/premium-v2/spm-control-review.html?dia=1`: ruta exclusiva EP, días 1–28, datos sintéticos temporales; no acceso de paciente ni compras.
- Base: PR #90 (Focalización progresiva I → II, agenda v4 candidata). Se integran únicamente los archivos clínicos y puente PF Lab candidatos de #88. Ambos pendientes de aprobación visual y clínica; no se fusionan a main.
- La ruta y los registros de Elite permanecen sin cambios. No activar agenda v4 en pacientes reales sin validar persistencia, catálogo y reglas de seguridad en servidor.

## Pendientes de cierre
1. Aprobar Focalización y PF Lab; verificar navegación, audio, contenido, recursos, cápsulas EP y evaluación días 1, 14 y 28; ocho sesiones PF Lab sin coincidencia con fuerza. Fuerza solo con elegibilidad. Confirmar si el repaso de técnicas de semana 4 se conserva o si queda exclusivamente reevaluación.
2. Verificar que la biblioteca y navegación de Control no permitan entrar a rutas exclusivas de Elite/Vitality. La restricción visual de un selector no equivale a un permiso de acceso.
3. Entrada de comprador: evaluación EP + tamizaje clínico, mapa, asignación Control si procede, bienvenida, progreso y guardado. Validar persistencia, reapertura, cambio de dispositivo y cierre. No omitir señales de alerta ni consentimiento.
4. Definir producto/identificador, precio y checkout independientes en tienda. Derecho de acceso en servidor por producto, compatibilidad con pedidos anteriores, firma de Wompi, verificación importe, idempotencia, revocación, aislamiento de cuentas y recuperación de compra. Probar sandbox y retorno antes de reactivar venta.
5. Verificar privacidad, términos, soporte y manejo de cobros. No prometer curación. Mantener pausa de compras mientras se revisa. No ampliar alcance antes del lanzamiento.

Esta rama no modifica main, no elimina recursos y no autoriza compras reales.
