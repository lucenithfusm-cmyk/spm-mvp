# SPM Vitality · Entrega técnica y revisión clínica

**Entrega inicial:** 12 de diciembre de 2026, Colombia.  
**Actualización:** 13 de diciembre de 2026, Colombia.  
**Estado:** bienvenida aprobada por la propietaria; evaluación inicial unificada en la práctica de Firmeza; recorrido de revisión de 28 días; esquema aislado aplicado y servicio de guardado desplegado y verificado. La revisión dispone de una dirección permanente. El acceso de pacientes requiere su derecho Vitality y la activación de la entrada de producción; no se han otorgado accesos reales con esta entrega.

## Fuente y alcance

La separación parte de `release/control-produccion-20261210`, commit `2e35361e867f5fd2aa35d8040203cb7bb89e618e`. Sus recursos clínicos compartidos corresponden a la versión de Control aprobada en `567b3309836bb55118cdd7dc2fa52c122cd45b50`.

Vitality incorpora entrada propia, bienvenida, navegación, evaluación inicial dentro de la práctica de Firmeza, seguimientos de los días 14 y 28, persistencia por programa y configuración de PWA. Reutiliza la ruta existente `erection-desire` de la agenda `spm-20261203-v4`; las lecciones, imágenes, audios y reproductores compartidos se cargan desde sus rutas aprobadas. No se generaron nuevos recursos audiovisuales.

La propietaria aprobó la bienvenida y valoró la presencia de Tienda y Compartir SPM. Esos elementos se conservan. Solicitó eliminar la tercera tarjeta del día 1, «Mi punto de partida», porque la práctica principal «Reconoce tu punto de partida» ya recoge la evaluación inicial. El día 1 utiliza ahora únicamente ese registro de Firmeza como punto de partida. La revisión clínica del resto del recorrido y la instalación física en teléfonos continúan pendientes.

El acceso «Mi evolución» de la biblioteca reúne el registro inicial real de la práctica de Firmeza del día 1 y los seguimientos de los días 14 y 28. No abre el panel heredado EHS 1–4 ni solicita una evaluación adicional. El acceso duplicado al tracker heredado se oculta únicamente dentro de Vitality; sus archivos permanecen en el central.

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
| Evaluación y seguimiento Vitality | Día 1: registro de «Reconoce tu punto de partida» en Firmeza. Días 14 y 28: revisión intermedia e informe final propios. |

El catálogo contiene **148 asignaciones** en los 28 días, incluyendo las oportunidades condicionales de fuerza. La agenda conserva la separación entre PF Lab y fuerza y un máximo de seis tarjetas por día. El día de origen del contenido se mantiene separado del día en que se programa; esto permite reutilizar las prácticas sin cambiar sus registros ni sus requisitos. No se incorporan ejercicios de la ruta de control eyaculatorio.

Los seguimientos de los días 14 y 28 incluyen firmeza —con las descripciones aprobadas de la escala SCPM 0–4—, deseo, confianza, comodidad, descanso y claridad para practicar. Distinguen una respuesta cero, «No evaluable» y la ausencia de registro. El campo técnico de control eyaculatorio permanece en `null` para compatibilidad del almacenamiento y no aparece en la evaluación.

La comparación con el día 1 utiliza exclusivamente la firmeza realmente registrada en la práctica principal. No se fabrican valores iniciales de deseo, confianza, comodidad, descanso ni claridad: esa práctica no evalúa esas dimensiones. La omisión, «No evaluable» y la falta de registro tampoco se convierten en cero. Un antiguo formulario independiente del día 1 que permanezca en una revisión previa no sustituye el registro de la práctica principal. El informe compara datos equivalentes y conserva el tono de continuidad aprobado, incluida la analogía con el entrenamiento físico.

## Dos entradas con finalidades diferentes

| Entrada | Uso y persistencia | Estado de esta entrega |
|---|---|---|
| `/premium-v2/vitality/review.html` | Revisión clínica de los 28 días; registros locales en el dispositivo. Permite cambiar de día y reiniciar únicamente esa revisión. | Dirección permanente accesible sin cookie ni token de revisión; selector de los 28 días desplegado por defecto. |
| `/premium-v2/vitality/index.html` | Pacientes autenticados, con derecho de acceso Vitality y progreso propio en servidor. | Esquema aplicado y servicio Edge activo y verificado. La entrada de pacientes conserva su activación de producción y comprobación de derechos. |

El selector «Revisión clínica · Recorrido de 28 días» se muestra abierto al terminar la bienvenida, con acceso directo a cada jornada y botones anterior/siguiente. La revisión local no crea una cuenta, una compra ni un derecho de acceso. La navegación por días no marca como realizadas las prácticas omitidas. Su selección de contenido y sus validadores provienen del mismo catálogo que el servicio para pacientes. La adaptación del calendario de revisión se aplica exclusivamente en el cliente; el servidor conserva la comprobación estricta de progresión real.

Para pacientes, cada escritura comprueba identidad, programa, día, versión de agenda y revisión del estado. La bienvenida se reconoce por usuario y plan. El cierre conserva la jornada completada hasta el siguiente día calendario, evitando avanzar varios días por cierres consecutivos. Los valores clínicos iniciales permanecen sin responder; no se rellenan respuestas de pacientes con los datos utilizados para generar el catálogo.

## PWA y límites de instalación

Las dos entradas disponen de manifiestos distintos, identidad de aplicación, iconos SPM aprobados, modo `standalone` y servicio de navegación limitado a `/premium-v2/vitality/`. La interfaz incluye instrucciones para Android/Chrome e iPhone/Safari, y presenta el botón de instalación cuando el navegador lo permite.

La aplicación requiere conexión para recuperar las prácticas y, en modo de pacientes, guardar el progreso. El servicio de navegación muestra una pantalla de reconexión; no almacena en caché información clínica ni acredita funcionamiento completo sin conexión.

**La instalación física en Android y iPhone todavía no está acreditada para Vitality.** Las validaciones locales y de DOM no sustituyen la comprobación de instalación, audio, reproducción y reapertura en esos dispositivos.

## Infraestructura de pacientes: aplicada y verificada

La propietaria autorizó explícitamente aplicar la estructura aislada, desplegar el servicio de guardado en SPM Premium y habilitar la dirección permanente de revisión. La migración de `supabase/vitality/install.sql` se aplicó con éxito al proyecto existente SPM Premium (`jogirmziqjlsttbbarcx`) y creó el esquema aislado `spm_vitality` con:

- `entitlements`: derechos de acceso exclusivos de Vitality.
- `training_progress`: estado y revisión del entrenamiento por usuario y plan.
- RLS habilitado y ausencia de acceso directo desde `PUBLIC`, `anon` o `authenticated`.
- RPC de lectura y escritura ejecutables exclusivamente por `service_role`, con comprobaciones de identidad, derecho activo, vencimiento y revisión concurrente.

El servicio `spm-vitality-training` está **ACTIVE, versión 1**, y obtiene la identidad con `auth.getUser(token)` en cada petición. Su despliegue utiliza `verify_jwt: false` porque valida la autenticación dentro del propio handler. El proxy `api/spm-vitality-training.mjs` utiliza cookies propias y conserva la activación explícita de la configuración de producción de Vitality; una URL de revisión no habilita el acceso de pacientes.

La verificación transaccional pasó **10 de 10 comprobaciones**: identidad sin derecho, estado inicial, separación entre usuarios, escritura propia, revisión concurrente, estado inválido, revocación, vencimiento y denegación efectiva a `anon` y `authenticated`. La transacción terminó con `ROLLBACK`. La consulta posterior confirmó RLS habilitado en ambas tablas, RPC restringidas a `service_role` y **cero cuentas, derechos o registros sintéticos restantes**.

La prueba HTTP del Edge pasó **3 de 3 casos**: POST sin identidad devuelve `401 sign_in_required`, un JWT sintético inválido devuelve `401 sign_in_required` y GET devuelve `405 method_not_allowed`. Las respuestas incluyen `no-store` y `nosniff`; no devuelven datos de cuentas.

No se crearon cuentas reales ni derechos de acceso de pacientes. No se cambiaron Wompi, precios, cobros ni entregas comerciales. La instalación del esquema y el servicio no otorgan acceso por sí solos.

## Verificación realizada

- Ejecución final combinada de **96 pruebas: 96 aprobadas**. Incluye la evaluación inicial real de Firmeza, los seguimientos 14/28, la política de guardado, la biblioteca y las regresiones de Control y de práctica diaria compartida.
- Resolución y ensamblaje de los 28 días con la agenda aprobada, incluyendo las ocho sesiones PF Lab y su separación de fuerza.
- Pruebas de políticas de entrenamiento, identidad del producto, registros, cierre diario y API.
- Cobertura de bienvenida y seguimiento: datos incompletos, cero frente a no evaluable, evolución comparable, texto del informe, aislamiento de Control/Elite y protección frente a respuestas asíncronas de una actividad anterior.
- Prueba DOM integrada con los scripts reales: inicio, bienvenida, evaluación inicial tomada de Firmeza, seguimientos 14/28, navegación de los 28 días, persistencia y restauración, entrada directa al día 14 y aislamiento de la entrada de pacientes. Resultado: aprobado.
- PF Lab con su iframe original y la política real: guardado de módulo y actividad diaria, regreso automático a Hoy sin segunda confirmación, persistencia al reabrir, pausa/reanudación del cronómetro, respuesta de preparación desconocida conservada y reintento ante fallos de ambas escrituras.
- Biblioteca propia: lectura de seguimientos existentes, cero frente a «No evaluable», etapas futuras sin respuestas inventadas y protección ante cambios de cuenta mientras se recupera el informe.
- Infraestructura remota: fixture transaccional 10/10 con rollback y cero restos sintéticos; prueba HTTP Edge 3/3.
- Dirección permanente: solicitud HTTP limpia, sin cookie ni token, devuelve **200** con Vitality, `cache-control: private, no-store` y sin redirección.

Los archivos de prueba están en `tests/vitality-assembly.test.cjs`, `tests/vitality-checkpoint.test.cjs`, `tests/vitality-training-policy.test.mjs`, `tests/vitality-training-api.test.mjs` y `tests/vitality-browser.cjs`. La instalación del navegador de pruebas local no estuvo disponible. Se utilizó después el navegador remoto sobre el despliegue publicado: bienvenida, Erección día 1 con guardado y vuelta a Hoy, apertura de Deseo, PF Lab con cronómetro/pausa/reanudación, Focalización I con guardado y regreso automático, y presentación del seguimiento del día 14.

El navegador remoto informó que la voz del dispositivo no estaba disponible. No se atribuye una comprobación audible ni una instalación física en iPhone/Android a estas pruebas.

## Revisión clínica y de experiencia

- [x] Bienvenida aprobada por la propietaria; Tienda y Compartir SPM conservados.
- [ ] Abrir Deseo y Erección/firmeza desde Hoy y comprobar que aparecen las pantallas aprobadas, sus audios y sus registros.
- [ ] Revisar las ocho sesiones PF Lab, los días de fuerza y la secuencia de las cinco sesiones de Focalización I antes de II.
- [ ] Revisar el día 1 con una sola evaluación dentro de «Reconoce tu punto de partida», más los seguimientos 14/28 y su informe comparativo.
- [ ] Comprobar que guardar una práctica devuelve al lugar previsto y conserva el dato al reabrir.
- [ ] Revisar respiración, confianza, historietas, conexión y biblioteca desde el teléfono.
- [ ] Instalar la revisión de Vitality en Android y iPhone; comprobar icono, apertura como app y conservación del avance local al cerrar y reabrir.

## Cierre pendiente y registro de publicación

La infraestructura autorizada quedó aplicada y verificada. El cierre de la experiencia de pacientes conserva la comprobación de la entrada de producción con una identidad controlada y la revisión clínica y móvil. La ruta permanente de revisión ya permite recorrer las 28 jornadas sin habilitar ventas ni otorgar derechos a pacientes.

- **Rama de trabajo:** `feat/spm-vitality-pwa-20261212`.
- **Primer commit publicado:** `82612d675be4c00ecb16f0a15497547c4497ca1e`.
- **PR:** [#94](https://github.com/lucenithfusm-cmyk/spm-mvp/pull/94), desde `feat/spm-vitality-pwa-20261212` hacia `release/control-produccion-20261210`.
- **Dirección permanente de revisión:** [SPM Vitality · 28 días](https://spm-premium-staging-git-feat-spm-vital-debaa6-lucenithfusm-cmyk.vercel.app/premium-v2/vitality/review.html).
- **Acceso al despliegue:** excepción de protección aplicada exclusivamente al alias de esta revisión; enlace sin token ni caducidad. No se cambió la protección global del proyecto.
- **Estado de base de datos:** migración aplicada, RLS y permisos verificados, fixture 10/10 con rollback.
- **Estado de función Edge:** `spm-vitality-training`, ACTIVE, versión 1; ID `b9adb3a8-26c2-44b1-8c1c-e1052714caab`; prueba HTTP 3/3.
- **SHA-256 del paquete Edge:** `9b3d21250da2ccbb15aca447fd7b2cb24853e676f234c95aeb19e665cd3d4f21`.
- **Bienvenida:** aprobada y conservada. **Revisión clínica restante e instalación móvil real:** pendientes.
