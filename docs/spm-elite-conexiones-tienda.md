# SPM Elite: enlaces y conexión con la tienda

El botón público de SPM Elite debe decir **«Hacer mi evaluación gratuita»** y abrir la evaluación. El programa tiene un precio de **193.000 COP**; la evaluación inicial es gratuita. El recorrido comercial es: evaluación → informe inicial dentro de la landing → compra → bienvenida → informe completo → programa de 28 días.

## Enlaces permanentes

| Uso | Dirección |
| --- | --- |
| Evaluación para web, tienda y redes sociales | https://spm-premium-staging.vercel.app/premium-v2/elite/evaluacion.html |
| Landing conectada actual e informe inicial | https://spm-premium-staging.vercel.app/premium-v2/elite/landing.html |
| PWA instalable para clientes con acceso activo | https://spm-premium-staging.vercel.app/premium-v2/elite/index.html |
| Inicio de revisión: cuestionario y combinaciones de ejemplo | https://spm-premium-staging.vercel.app/premium-v2/elite/evaluacion-review.html |
| Programa de revisión de los 28 días, después de la evaluación de revisión | https://spm-premium-staging.vercel.app/premium-v2/elite/review.html |
| Entrada de compra y activación | https://spm-premium-staging.vercel.app/elite/ |
| Landing oficial que recibirá el componente | https://spmdigitalwellness.lovable.app/catalogo/elite |

La entrada `/elite/` comprueba que exista una evaluación antes de ofrecer la compra. La PWA solicita el acceso del cliente. Para revisar sin comprar, comienza en `evaluacion-review.html`: puedes responder el cuestionario o elegir un caso ficticio identificado como ejemplo, ver el informe inicial y abrir el programa de revisión. Mantén ese recorrido en la misma sesión del navegador; sus respuestas y registros son independientes del acceso comercial.

## Montar el informe en la landing oficial

Coloca el contenedor al principio del contenido de `/catalogo/elite`, antes de sus secciones comerciales. Carga el CSS y el SDK publicados y monta el componente una sola vez al entrar en esa página:

```html
<link
  rel="stylesheet"
  href="https://spm-premium-staging.vercel.app/premium-v2/elite/report.css"
/>

<div id="spm-elite-informe"></div>

<script src="https://spm-premium-staging.vercel.app/premium-v2/elite/store-embed.js"></script>
<script>
  (async function () {
    const container = document.getElementById('spm-elite-informe');
    try {
      await window.SPM_ELITE_STORE.mount(container);
    } catch {
      container.textContent =
        'No pudimos abrir tu informe. Recarga la página para volver a intentarlo.';
    }
  })();
</script>
```

El contenedor hereda la tipografía de la landing. En una aplicación React, usa un contenedor estable y monta el SDK una sola vez cuando exista ese nodo; evita remontajes durante las actualizaciones de la página. El resultado de `mount()` puede incluir `destroy()`, que retira sus escuchas al abandonar la ruta.

Al finalizar la evaluación, el servidor puede llevar al visitante a la landing oficial con un fragmento `#spm_elite=…`. El SDK lo retira de la dirección **antes** de enviar la solicitud al puente y canjea ese acceso de un solo uso por el informe inicial. Las respuestas del cuestionario no viajan en el enlace. Ejecuta el montaje antes de cualquier función que copie o registre la dirección completa.

El componente muestra **«Tu informe inicial SPM»** y su botón **«Comenzar mi programa SPM Elite»**. El botón usa la dirección de compra entregada por el servidor y vuelve a `/elite/`, donde se recupera la evaluación para continuar. No se deben crear esos fragmentos ni construir manualmente la dirección de compra. El informe inicial no incluye controles para guardar, descargar o imprimir; el informe completo aparece dentro del programa, después del acceso y la bienvenida.

Sin fragmento, el componente ofrece **«Hacer mi evaluación gratuita»** y **«Recuperar mi informe inicial»**. Si el enlace ya fue usado o venció, muestra una opción de recuperación. No repitas automáticamente el cuestionario ni sustituyas el informe por datos de ejemplo en la página comercial.

## Activar el destino oficial

**Por ahora se conserva la landing propia conectada.** Primero publica el componente en la dirección oficial exacta y comprueba allí la llegada desde una evaluación, el informe inicial y el botón de continuación. Después configura el destino `SPM_ELITE_LANDING_URL` con `https://spmdigitalwellness.lovable.app/catalogo/elite` en el servicio del programa. Esa configuración habilita el traslado desde la evaluación; no hace falta cambiar el enlace que se comparte en redes o en la tienda.

El puente está limitado al origen oficial indicado. Un dominio nuevo necesita actualizar esa conexión antes de activar el traslado. La implementación de la tienda no necesita credenciales del servicio ni acceso a la base de datos.
