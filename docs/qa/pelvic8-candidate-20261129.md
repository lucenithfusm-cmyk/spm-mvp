# Etapa 1 · Pelvic Floor Lab · candidato 29/11/2026

Versión candidata `spm-20261129-v3`, derivada de la agenda equilibrada v2. Mantiene las versiones anteriores y no cambia el valor por defecto de planes nuevos, los cobros, ni las voces de videos o historias. El visor usa `?agenda=pelvic8`. El programa real carga la misma función de agenda si recibe la versión v3 de un plan autorizado. El exportador de SQL se entrega para revisión y pruebas aisladas; **no se ha aplicado**.

## Ocho encuentros

El fuente React tiene 16 pantallas; se añade la segmentación de dos acciones existentes (PracticeFlow y el check-in de progreso), para 18 unidades, no 18 pantallas originales. Los guiones breves y la correspondencia de los nuevos controles necesitan revisión de navegador y clínica antes de publicar. Los recursos históricos y los videos quedan intactos.

| Sesión | Contenido |
|---|---|
| 1 · Conoce tu piso pélvico | welcome, map, awareness |
| 2 · Postura, respiración y reposo | technique, breath |
| 3 · Reconoce señales y practica a tu ritmo | relax-first, guided |
| 4 · Coordinación con el diafragma | coordination, guided-practice |
| 5 · Atención y aplicación en tu día | fine-control, transfer |
| 6 · Comodidad y autocuidado | overload, safety |
| 7 · Elige y adapta tu práctica | library, progression |
| 8 · Registra y consolida tu aprendizaje | progress, checkin, close |

| Ruta | Días S1–S8 |
|---|---|
| erection | 3, 7, 10, 12, 18, 21, 24, 26 |
| ejaculation | 3, 7, 10, 12, 18, 21, 24, 26 |
| desire | 3, 7, 10, 12, 17, 21, 24, 26 |
| confidence | 4, 7, 10, 12, 17, 21, 24, 26 |
| wellbeing | 4, 7, 10, 12, 17, 19, 24, 26 |
| lifestyle | 4, 7, 10, 12, 18, 21, 24, 26 |
| erection-desire | 3, 5, 10, 12, 17, 19, 24, 26 |
| ejaculation-desire | 3, 7, 10, 12, 18, 21, 24, 26 |
| confidence-desire | 3, 7, 10, 12, 17, 21, 24, 26 |
| wellbeing-desire | 4, 7, 10, 12, 18, 21, 24, 26 |
| lifestyle-desire | 4, 7, 10, 12, 17, 19, 24, 26 |

## Validación inicial

Se ejecutaron comprobaciones de datos sobre 168 jornadas base y 140 jornadas de variantes: ocho citas voluntarias, dos semanales, 18 identificadores distintos, ninguna coincidencia con las sesiones de fuerza, ninguna pérdida de actividades ajenas al Lab y ninguna duplicación por jornada. La prueba Node se entrega junto al cambio. No acredita reproducción real, dimensiones de dispositivos, persistencia alojada, acceso de compradores ni los demás módulos. La recuperación de borradores y registros clínicos requiere la etapa de persistencia. No se ha cambiado el esquema ni activado la versión en producción.

## Ajustes visuales aprobados · 29/11

Se fijan sesión 3 en día 10 y sesión 6 en día 21. La imagen de preparación corresponde a la primera pantalla de sesión 2, cuyo día de calendario puede variar; no se superpone con fuerza. Se añaden rutas de assets para los tres GIF aportados, **pendientes de transferencia de los archivos binarios originales**. Mientras falten, la pantalla mantiene las instrucciones y no muestra un recurso roto. No se declara validación de imagen en Vercel hasta completar la transferencia.

| Ruta | Días S1–S8 actualizados |
|---|---|
| erection | 3, 7, 10, 12, 18, 21, 24, 26 |
| ejaculation | 3, 7, 10, 12, 18, 21, 24, 26 |
| desire | 3, 7, 10, 12, 17, 21, 24, 26 |
| confidence | 4, 7, 10, 12, 17, 21, 24, 26 |
| wellbeing | 4, 7, 10, 12, 18, 21, 24, 26 |
| lifestyle | 4, 7, 10, 12, 18, 21, 24, 26 |
| erection-desire | 3, 5, 10, 12, 17, 21, 24, 26 |
| ejaculation-desire | 3, 7, 10, 12, 18, 21, 24, 26 |
| confidence-desire | 3, 7, 10, 12, 17, 21, 24, 26 |
| wellbeing-desire | 4, 7, 10, 12, 18, 21, 24, 26 |
| lifestyle-desire | 4, 7, 10, 12, 18, 21, 24, 26 |

## Día 24 · opciones visuales aprobadas

La sesión 7 comienza el día 24 en las seis rutas y cinco variantes. La portada se asocia a `spm-pf-day24-main.gif`; las opciones abren guías distintas de ubicación (`spm-pf-day24-locate.gif`), respiración (`spm-pf-day24-breathe.gif`) y liberación (`spm-pf-day24-release.gif`). Las opciones permiten regresar sin registrar cumplimiento, usan voz del dispositivo y cancelan el audio al navegar. No incrementan las 18 unidades del calendario. Los binarios originales siguen pendientes de transferencia al repositorio; los paths y pruebas de navegación están preparados, no constituyen evidencia de reproducción alojada.

## Día 26 · reconocimiento del aprendizaje

Cinco GIF revisados por fotogramas. Orden de envío corregido: 5 portada (`spm-pf-day26-main.gif`), 2 apoyo (`spm-pf-day26-support.gif`), 1 respiración (`spm-pf-day26-breathe.gif`), 3 tensión (`spm-pf-day26-tension.gif`), 4 sigo explorando (`spm-pf-day26-explore.gif`). Se fija la sesión 8 el día 26 en todos los dominios y variantes; cada opción conserva una respuesta de percepción en memoria y abre su guía específica, sin marcar la práctica como completada. Se usa la voz estándar y se cancela al salir. La persistencia definitiva de borradores no se amplía en este cambio. La subida de los 12 binarios originales sigue pendiente. No activar en producción hasta validar imágenes y pruebas.
