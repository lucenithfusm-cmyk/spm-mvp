# SPM Vitality · Entrega técnica y revisión clínica

**Fecha:** 12 de diciembre de 2026, Colombia.  
**Estado:** implementación publicada en una rama independiente y despliegue de revisión. El acceso autenticado de pacientes todavía no está habilitado.

## Fuente y alcance

La separación parte de `release/control-produccion-20261210`, commit `2e35361e867f5fd2aa35d8040203cb7bb89e618e`. Sus recursos clínicos compartidos corresponden a la versión de Control aprobada en `567b3309836bb55118cdd7dc2fa52c122cd45b50`.

Vitality incorpora entrada propia, bienvenida, navegación, seguimiento de los días 1, 14 y 28, persistencia por programa y configuración de PWA. Reutiliza la ruta existente `erection-desire` de la agenda `spm-20261203-v4`; las lecciones, imágenes, audios y reproductores compartidos se cargan desde sus rutas aprobadas. No se generaron nuevos recursos audiovisuales.

La nueva bienvenida y los seguimientos específicos de Vitality forman parte de esta entrega para revisión. La aprobación previa de los recursos compartidos no equivale a una aprobación clínica de esta nueva integración.

El acceso «Mi evolución» de la biblioteca muestra los seguimientos propios de Vitality, con las respuestas disponibles de los días 1, 14 y 28. No abre el panel heredado EHS 1–4 ni solicita una evaluación adicional. El acceso duplicado al tracker heredado se oculta únicamente dentro de Vitality; sus archivos permanecen en el central.

El programa central se conserva completo para Elite, junto con su evaluación. Control mantiene su recorrido y sus identificadores. No se eliminan ni trasladan módulos del central. El ajuste del archivo compartido `daily-practice-v1.js` incorpora Vitality a la regla existente de cierre diario y reapertura por calendario; la selección de recursos y contenidos de los otros productos se mantiene.

## Recorrido de 28 días

| Componente | Distribución existente reutilizada |
|---|---|
| Deseo | Los 28 días de contenido |
| Erección y firmeza | 10 sesiones: días 1, 3, 6, 9, 12, 15, 18, 21, 24 y 27 |
| Confianza | Días 7, 11, 14, 21, 25 y 28; el día 11 utiliza el contenido de Confianza 13 |
| Pelvic Floor Lab | 8 sesiones: días 3, 5, 10, 12, 17, 21, 24 y 26 |
| Piso pélvico: fuerza | Días 2, 6, 9, 13, 16, 20, 23 y 27, según preparación registrada |
| Focalización I | Sesiones 1–5: días 4, 8, 12, 15 y 17 |
| Focalización II | Día 19, mediante la actividad aprobada de Deseo; conserva los requisitos de progresión |
| Respiración | 9 prácticas distribuidas en el ciclo |
| Recursos complementarios | 7 historietas, 3 actividades de conexión, videos y biblioteca de nutrición, sueño y movimiento |
| Seguimiento Vitality | Punto de partida, revisión intermedia e informe final: días 1, 14 y 28 |

La agenda conserva la separación entre PF Lab y fuerza y un máximo de seis tarjetas por día. El día de origen del contenido se mantiene separado del día en que se programa; esto permite reutilizar las prácticas sin cambiar sus registros ni sus requisitos. No se incorporan ejercicios de la ruta de control eyaculatorio.

Los seguimientos de Vitality incluyen firmeza —con las descripciones aprobadas de la escala SCPM 0–4—, deseo, confianza, comodidad, descanso y claridad para practicar. Distinguen una respuesta cero, «No evaluable» y la ausencia de registro. El campo técnico de control eyaculatorio permanece en `null` para compatibilidad del almacenamiento y no aparece en la evaluación. El informe compara dimensiones equivalentes, presenta los registros disponibles y conserva el tono de continuidad aprobado, incluida la analogía con el entrenamiento físico.

## Dos entradas con finalidades diferentes

| Entrada | Uso y persistencia | Estado de esta entrega |
|---|---|---|
| `/premium-v2/vitality/review.html` | Revisión clínica de los 28 días; registros locales en el dispositivo. Permite cambiar de día y reiniciar únicamente esa revisión. | Implementada, publicada y comprobada en DOM y navegador. |
| `/premium-v2/vitality/index.html` | Pacientes autenticados, con derecho de acceso Vitality y progreso propio en servidor. | Interfaz, API y servicio preparados; infraestructura remota pendiente. |

La revisión local no crea una cuenta, una compra ni un derecho de acceso. La navegación por días no marca como realizadas las prácticas omitidas. Su selección de contenido y sus validadores provienen del mismo catálogo que el servicio preparado para pacientes. La adaptación del calendario de revisión se aplica exclusivamente en el cliente; el servidor conserva la comprobación estricta de progresión real.

Para pacientes, cada escritura comprueba identidad, programa, día, versión de agenda y revisión del estado. La bienvenida se reconoce por usuario y plan. El cierre conserva la jornada completada hasta el siguiente día calendario, evitando avanzar varios días por cierres consecutivos. Los valores clínicos iniciales permanecen sin responder; no se rellenan respuestas de pacientes con los datos utilizados para generar el catálogo.

## PWA y límites de instalación

Las dos entradas disponen de manifiestos distintos, identidad de aplicación, iconos SPM aprobados, modo `standalone` y servicio de navegación limitado a `/premium-v2/vitality/`. La interfaz incluye instrucciones para Android/Chrome e iPhone/Safari, y presenta el botón de instalación cuando el navegador lo permite.

La aplicación requiere conexión para recuperar las prácticas y, en modo de pacientes, guardar el progreso. El servicio de navegación muestra una pantalla de reconexión; no almacena en caché información clínica ni acredita funcionamiento completo sin conexión.

**La instalación física en Android y iPhone todavía no está acreditada para Vitality.** Las validaciones locales y de DOM no sustituyen la comprobación de instalación, audio, reproducción y reapertura en esos dispositivos.

## Infraestructura de pacientes: preparada, sin aplicar

La migración propuesta está en `supabase/vitality/install.sql` y prepara en el proyecto existente un esquema aislado `spm_vitality` con:

- `entitlements`: derechos de acceso exclusivos de Vitality.
- `training_progress`: estado y revisión del entrenamiento por usuario y plan.
- RLS habilitado y ausencia de acceso directo desde `PUBLIC`, `anon` o `authenticated`.
- RPC de lectura y escritura ejecutables exclusivamente por `service_role`, con comprobaciones de identidad, derecho activo, vencimiento y revisión concurrente.

El servicio preparado en `supabase/functions/spm-vitality-training/` obtiene la identidad desde la sesión autenticada. El proxy `api/spm-vitality-training.mjs` utiliza cookies propias y requiere activación explícita de la configuración de Vitality; una URL de revisión no habilita el acceso de pacientes.

**La revisión automática rechazó la aplicación de esta migración porque faltaba autorización explícita para cambiar la base de datos remota compartida. La migración no se aplicó y la función Edge no se desplegó.** Esta limitación impide declarar operativo el acceso de pacientes y su persistencia remota.

No se crearon cuentas reales ni derechos de acceso. No se cambiaron Wompi, precios, cobros ni entregas comerciales. La instalación del esquema, por sí sola, tampoco otorgaría acceso a ningún paciente.

## Verificación realizada

- Ejecución final combinada de 93 pruebas: 93 aprobadas, cero fallos, cero omitidas. Incluye 39 comprobaciones de Vitality, 9 de bienvenida/seguimientos Control y 45 de práctica diaria compartida. La biblioteca se prueba con el listener original de recursos compartidos.
- Resolución y ensamblaje de los 28 días con la agenda aprobada, incluyendo las ocho sesiones PF Lab y su separación de fuerza.
- Pruebas de políticas de entrenamiento, identidad del producto, registros, cierre diario y API.
- Siete pruebas de bienvenida y seguimiento: datos incompletos, cero frente a no evaluable, evolución comparable, texto del informe, aislamiento de Control/Elite y protección frente a respuestas asíncronas de una actividad anterior.
- Prueba DOM con los scripts reales: inicio, bienvenida, navegación de los 28 días, guardado de los seguimientos 1/14/28, restauración y entrada directa al día 14.
- PF Lab con su iframe original y la política real: guardado de módulo y actividad diaria, regreso automático a Hoy sin segunda confirmación, persistencia al reabrir, pausa/reanudación del cronómetro, respuesta de preparación desconocida conservada y reintento ante fallos de ambas escrituras.
- Biblioteca propia: lectura de seguimientos existentes, cero frente a «No evaluable», etapas futuras sin respuestas inventadas y protección ante cambios de cuenta mientras se recupera el informe.

Los archivos de prueba están en `tests/vitality-assembly.test.cjs`, `tests/vitality-checkpoint.test.cjs`, `tests/vitality-training-policy.test.mjs`, `tests/vitality-training-api.test.mjs` y `tests/vitality-browser.cjs`. La instalación del navegador de pruebas local no estuvo disponible. Se utilizó después el navegador remoto sobre el despliegue publicado: bienvenida, Erección día 1 con guardado y vuelta a Hoy, apertura de Deseo, PF Lab con cronómetro/pausa/reanudación, Focalización I con guardado y regreso automático, y presentación del seguimiento del día 14.

El navegador remoto informó que la voz del dispositivo no estaba disponible. No se atribuye una comprobación audible ni una instalación física en iPhone/Android a estas pruebas.

## Revisión clínica y de experiencia

- [ ] Confirmar que la bienvenida describe correctamente Vitality y que «Ver bienvenida» permite repetirla.
- [ ] Abrir Deseo y Erección/firmeza desde Hoy y comprobar que aparecen las pantallas aprobadas, sus audios y sus registros.
- [ ] Revisar las ocho sesiones PF Lab, los días de fuerza y la secuencia de las cinco sesiones de Focalización I antes de II.
- [ ] Revisar los seguimientos 1, 14 y 28: dimensiones, escala de firmeza, «No evaluable», mensajes e informe comparativo.
- [ ] Comprobar que guardar una práctica devuelve al lugar previsto y conserva el dato al reabrir.
- [ ] Revisar respiración, confianza, historietas, conexión y biblioteca desde el teléfono.
- [ ] Instalar la revisión de Vitality en Android y iPhone; comprobar icono, apertura como app y conservación del avance local al cerrar y reabrir.

## Cierre pendiente y registro de publicación

La entrega para pacientes requiere aplicar la infraestructura remota preparada, desplegar el servicio, verificar derechos de acceso y persistencia con una identidad de prueba controlada, y completar la revisión clínica y móvil. La ruta de revisión puede entregarse antes de habilitar ventas o pacientes.

- **Rama de trabajo:** `feat/spm-vitality-pwa-20261212`.
- **Primer commit publicado:** `82612d675be4c00ecb16f0a15497547c4497ca1e`.
- **PR:** revisión de la rama `feat/spm-vitality-pwa-20261212` hacia `release/control-produccion-20261210`; no fusionar antes de completar el cierre pendiente.
- **Primer despliegue de revisión:** `https://spm-premium-staging-mgisr87tb-lucenithfusm-cmyk.vercel.app/premium-v2/vitality/review.html` (requiere acceso de revisión).
- **Dirección de la rama de revisión:** `https://spm-premium-staging-git-feat-spm-vital-debaa6-lucenithfusm-cmyk.vercel.app/premium-v2/vitality/review.html` (requiere acceso de revisión).
- **Acceso al despliegue:** se obtuvo un enlace temporal de 23 horas. La revisión automática rechazó un enlace sin vencimiento por tratarse de un cambio persistente de acceso; no se desactivó la protección del proyecto.
- **Estado de base de datos:** migración rechazada por revisión automática; no aplicada.
- **Estado de función Edge:** no desplegada.
- **Aprobación clínica específica de Vitality e instalación móvil real:** pendientes.
