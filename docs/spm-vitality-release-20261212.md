# SPM Vitality · Entrega técnica y revisión clínica

**Entrega inicial:** 12 de diciembre de 2026, Colombia.

**Actualización:** 13 de diciembre de 2026, Colombia.

**Estado:** la propietaria aprobó el resto de SPM Vitality y solicitó los ajustes finales de movimiento, botones de Firmeza e informes que se documentan aquí. Esos ajustes están implementados y verificados; la validación técnica final se registra abajo. La PWA de revisión conserva su dirección permanente. La publicación comercial y la entrada autenticada de pacientes son una etapa de despliegue distinta; no se activaron ventas con estos cambios.

## Fuente y alcance

La separación parte de `release/control-produccion-20261210`, commit `2e35361e867f5fd2aa35d8040203cb7bb89e618e`. Sus recursos clínicos compartidos corresponden a la versión de Control aprobada en `567b3309836bb55118cdd7dc2fa52c122cd45b50`.

Vitality incorpora entrada propia, bienvenida, navegación, evaluación inicial dentro de la práctica de Firmeza, seguimientos de los días 14 y 28, persistencia por programa y configuración de PWA. Reutiliza la ruta existente `erection-desire` de la agenda `spm-20261203-v4`; las lecciones, imágenes, audios y reproductores compartidos se cargan desde sus rutas aprobadas. No se generaron nuevos recursos audiovisuales.

La propietaria aprobó la bienvenida, Tienda y Compartir SPM y, en su revisión posterior, confirmó que el resto del programa estaba aprobado con las correcciones finales solicitadas. No se abre otra ronda genérica de aprobación clínica. El día 1 conserva una sola evaluación inicial: el registro de Firmeza de «Reconoce tu punto de partida». La instalación física en teléfonos continúa siendo una comprobación distinta de las pruebas de código y navegador.

El acceso «Mi evolución» de la biblioteca reúne el registro inicial real de la práctica de Firmeza del día 1 y los seguimientos de los días 14 y 28. No abre el panel heredado EHS 1–4 ni solicita una evaluación adicional. El acceso duplicado al tracker heredado se oculta únicamente dentro de Vitality; sus archivos permanecen en el central.

El programa central se conserva completo para Elite, junto con su evaluación. Control mantiene su recorrido y sus identificadores. No se eliminan ni trasladan módulos del central. El ajuste del archivo compartido `daily-practice-v1.js` incorpora Vitality a la regla existente de cierre diario y reapertura por calendario; la selección de recursos y contenidos de los otros productos se mantiene.

## Correcciones finales solicitadas

| Ajuste | Resultado implementado en Vitality |
|---|---|
| Movimiento de los días 18 y 26 | Se recuperan las fotografías aprobadas de caminar y bailar, tanto en la tarjeta de Hoy como al abrir la actividad. Un recorte de presentación mediante CSS muestra la fotografía sin trasladar las dosis impresas de la tarjeta de biblioteca; se conservan las indicaciones propias de cada jornada. No se generaron ni modificaron archivos audiovisuales. |
| Entrada a Erección y firmeza | Las diez sesiones utilizan el botón «Iniciar mi práctica». Se conservan sus pantallas, instrucciones, registros y contenido aprobados. |
| Firmeza 2 en los informes | La tabla presenta «Rigidez parcial». Una sección explica que se reconoce respuesta eréctil con rigidez que todavía no permite penetrar y ofrece un foco de continuidad con las prácticas de la ruta. |
| Firmeza 3 en los informes | La tabla presenta «Firmeza que permite penetrar». La explicación reconoce la capacidad funcional descrita por la respuesta y orienta la continuidad hacia las sensaciones y la comodidad. No se afirma que haya ocurrido penetración. |
| Evaluaciones semanales | Las tarjetas independientes de los días 7, 14, 21 y 28 se integran en una sola evaluación intermedia del día 14 y una final del día 28. Las preguntas de reflexión de cada hito recogen lo observado, los retos y los ajustes que la persona quiere mantener. |

La presentación de los informes conserva el significado funcional de los niveles de firmeza sin convertir una escala ordinal en porcentajes de rigidez. La descripción de la pregunta y sus valores clínicos permanecen sin cambios. Referencia de la interpretación funcional: [estudio EHS, PMID 18624971](https://pubmed.ncbi.nlm.nih.gov/18624971/).

## Recorrido de 28 días

| Componente | Distribución existente reutilizada |
|---|---|
| Deseo | Los 28 días de contenido |
| Erección y firmeza | 10 sesiones: días 1, 3, 6, 9, 12, 15, 18, 21, 24 y 27 |
| Confianza | Prácticas en los días 11 y 25; el día 11 utiliza el contenido de Confianza 13. Las revisiones semanales se integran en los informes 14/28. |
| Pelvic Floor Lab | 8 sesiones: días 3, 5, 10, 12, 17, 21, 24 y 26 |
| Piso pélvico: fuerza | Días 2, 6, 9, 13, 16, 20, 23 y 27, según preparación registrada |
| Focalización I | Sesiones 1–5: días 4, 8, 12, 15 y 17 |
| Focalización II | Día 19, mediante la actividad aprobada de Deseo; conserva los requisitos de progresión |
| Respiración | 9 prácticas distribuidas en el ciclo |
| Recursos complementarios | 7 historietas, 3 actividades de conexión, videos y biblioteca de nutrición, sueño y movimiento |
| Evaluación y seguimiento Vitality | Día 1: registro de «Reconoce tu punto de partida» en Firmeza. Días 14 y 28: revisión intermedia e informe final propios. |

El catálogo contiene **144 asignaciones** en los 28 días, incluyendo las oportunidades condicionales de fuerza. La reducción corresponde exclusivamente a las cuatro evaluaciones semanales integradas en los hitos. La agenda conserva la separación entre PF Lab y fuerza y un máximo de seis tarjetas por día. El día de origen del contenido se mantiene separado del día en que se programa; esto permite reutilizar las prácticas sin cambiar sus registros ni sus requisitos. No se incorporan ejercicios de la ruta de control eyaculatorio.

Los seguimientos de los días 14 y 28 incluyen firmeza —con las descripciones aprobadas de la escala SCPM 0–4—, deseo, confianza, comodidad, descanso y claridad para practicar. Distinguen una respuesta cero, «No evaluable» y la ausencia de registro. El campo técnico de control eyaculatorio permanece en `null` para compatibilidad del almacenamiento y no aparece en la evaluación.

La comparación con el día 1 utiliza exclusivamente la firmeza realmente registrada en la práctica principal. No se fabrican valores iniciales de deseo, confianza, comodidad, descanso ni claridad: esa práctica no evalúa esas dimensiones. La omisión, «No evaluable» y la falta de registro tampoco se convierten en cero. Un antiguo formulario independiente del día 1 que permanezca en una revisión previa no sustituye el registro de la práctica principal. El informe compara datos equivalentes y conserva el tono de continuidad aprobado, incluida la analogía con el entrenamiento físico.

Los registros semanales que ya existan permanecen almacenados. El informe recupera únicamente los históricos válidos y disponibles para su etapa: la selección y percepción de progreso del día 7, las notas del día 21 y las reflexiones de los días 14/28. Se muestran con su semana de origen. No se convierten sus textos ni la escala de progreso semanal en nuevas medidas de firmeza o confianza; el campo libre `measure` tampoco se interpreta como una puntuación. Las prácticas de confianza de los días 11 y 25 se conservan.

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

El servicio `spm-vitality-training` está **ACTIVE, versión 2**, con el catálogo final de 144 asignaciones, y obtiene la identidad con `auth.getUser(token)` en cada petición. Su despliegue utiliza `verify_jwt: false` porque valida la autenticación dentro del propio handler. El proxy `api/spm-vitality-training.mjs` utiliza cookies propias y conserva la activación explícita de la configuración de producción de Vitality; una URL de revisión no habilita el acceso de pacientes.

La verificación transaccional pasó **10 de 10 comprobaciones**: identidad sin derecho, estado inicial, separación entre usuarios, escritura propia, revisión concurrente, estado inválido, revocación, vencimiento y denegación efectiva a `anon` y `authenticated`. La transacción terminó con `ROLLBACK`. La consulta posterior confirmó RLS habilitado en ambas tablas, RPC restringidas a `service_role` y **cero cuentas, derechos o registros sintéticos restantes**.

La prueba HTTP de la **versión 2** del Edge pasó **3 de 3 casos**: POST sin identidad devuelve `401 sign_in_required`, un JWT sintético inválido devuelve `401 sign_in_required` y GET devuelve `405 method_not_allowed`. Las respuestas incluyen `no-store` y `nosniff`; no devuelven datos de cuentas.

No se crearon cuentas reales ni derechos de acceso de pacientes. No se cambiaron Wompi, precios, cobros ni entregas comerciales. La instalación del esquema y el servicio no otorgan acceso por sí solos.

## Verificación realizada

- **113 comprobaciones aprobadas:** 112 pasaron en la ejecución combinada y la comprobación restante de sueño pasó al repetirse después de corregir el enlace local de `jsdom`. No quedaron fallos funcionales. Este resultado corresponde a la ejecución combinada más el reintento específico, no a una única ejecución de 113 pruebas.
- Resolución y ensamblaje de los 28 días con la agenda aprobada, incluyendo las ocho sesiones PF Lab y su separación de fuerza.
- Ensamblaje actualizado: **6/6 pruebas aprobadas**, incluidas las prácticas de confianza 11/25, la integración de las cuatro revisiones semanales y la comparación de las agendas de Control y del central antes y después del adaptador de Vitality.
- Pruebas de políticas de entrenamiento, identidad del producto, registros, cierre diario y API.
- Cobertura de bienvenida y seguimiento: datos incompletos, cero frente a no evaluable, evolución comparable, explicación funcional de los niveles 2/3, históricos semanales válidos, aislamiento de Control/Elite y protección frente a respuestas asíncronas de una actividad anterior.
- Prueba DOM integrada con los scripts reales y los ajustes finales: inicio, bienvenida, evaluación inicial tomada de Firmeza, seguimientos 14/28, navegación de los 28 días, persistencia y restauración, presentación de movimiento y entradas de práctica, y aislamiento de la entrada de pacientes. Resultado: aprobado.
- PF Lab con su iframe original y la política real: guardado de módulo y actividad diaria, regreso automático a Hoy sin segunda confirmación, persistencia al reabrir, pausa/reanudación del cronómetro, respuesta de preparación desconocida conservada y reintento ante fallos de ambas escrituras.
- Biblioteca propia: lectura de seguimientos existentes, cero frente a «No evaluable», etapas futuras sin respuestas inventadas y protección ante cambios de cuenta mientras se recupera el informe.
- Infraestructura remota: fixture transaccional 10/10 con rollback y cero restos sintéticos; prueba HTTP Edge 3/3.
- Dirección permanente: solicitud HTTP limpia, sin cookie ni token, devuelve **200** con Vitality, `cache-control: private, no-store` y sin redirección.
- Recursos de instalación publicados: página de revisión, manifiesto, service worker y tres iconos respondieron **200**, con MIME y alcance correctos y sin redirecciones.

Los archivos de prueba están en `tests/vitality-assembly.test.cjs`, `tests/vitality-checkpoint.test.cjs`, `tests/vitality-training-policy.test.mjs`, `tests/vitality-training-api.test.mjs` y `tests/vitality-browser.cjs`. La instalación del navegador de pruebas local no estuvo disponible. Se utilizó después el navegador remoto sobre el despliegue publicado: bienvenida, Erección día 1 con guardado y vuelta a Hoy, apertura de Deseo, PF Lab con cronómetro/pausa/reanudación, Focalización I con guardado y regreso automático, y presentación del seguimiento del día 14.

El navegador remoto informó que la voz del dispositivo no estaba disponible. No se atribuye una comprobación audible ni una instalación física en iPhone/Android a estas pruebas.

## Aprobación y alcance de la entrega

La propietaria aprobó el resto del programa y pidió estas correcciones como cierre de Vitality. La bienvenida, Tienda, Compartir SPM y los recursos transversales aprobados quedan conservados. Esta actualización concentra la verificación en las correcciones finales; no vuelve a condicionar la entrega a una aprobación clínica genérica de lo ya revisado.

La PWA de revisión utiliza la misma dirección permanente y puede instalarse mediante las opciones del navegador. Las comprobaciones técnicas de manifiesto, recursos y navegación no equivalen a una instalación física en Android/iPhone ni a una prueba audible de la voz del dispositivo.

## Publicación comercial y registro técnico

La estructura aislada y el servicio de guardado están desplegados en SPM Premium. La publicación comercial requiere el despliegue y activación de la entrada de pacientes en su origen de producción y su comprobación con una cuenta habilitada. Esa entrada todavía no está publicada: el dominio canónico devolvió 404 de Vercel para el proxy Vitality. En preview, el proxy sí está construido y devuelve su respuesta JSON de bloqueo previsto. El catálogo de la tienda mantiene Vitality como «Próximamente».

Estas correcciones dejan preparado el programa y su PWA para esa publicación; no cambian pagos, ventas, derechos de compradores ni el lanzamiento de Control. La dirección permanente conserva el recorrido completo de revisión y sus registros locales.

- **Rama de trabajo:** `feat/spm-vitality-pwa-20261212`.
- **Primer commit publicado:** `82612d675be4c00ecb16f0a15497547c4497ca1e`.
- **PR:** [#94](https://github.com/lucenithfusm-cmyk/spm-mvp/pull/94), desde `feat/spm-vitality-pwa-20261212` hacia `release/control-produccion-20261210`.
- **Dirección permanente de revisión:** [SPM Vitality · 28 días](https://spm-premium-staging-git-feat-spm-vital-debaa6-lucenithfusm-cmyk.vercel.app/premium-v2/vitality/review.html).
- **Acceso al despliegue:** excepción de protección aplicada exclusivamente al alias de esta revisión; enlace sin token ni caducidad. No se cambió la protección global del proyecto.
- **Estado de base de datos:** migración aplicada, RLS y permisos verificados, fixture 10/10 con rollback.
- **Servicio Edge verificado:** `spm-vitality-training`, ACTIVE, versión 2; ID `b9adb3a8-26c2-44b1-8c1c-e1052714caab`; prueba HTTP 3/3.
- **SHA-256 del paquete Edge verificado:** `d926a8fc63c797ad1fd62c30f326d7a170d6e2e9305023adde76f21b8a83f9ec`.
- **Aprobación clínica de la propietaria:** resto del programa aprobado con los ajustes finales solicitados. **Instalación móvil física:** no acreditada por las pruebas automatizadas.
