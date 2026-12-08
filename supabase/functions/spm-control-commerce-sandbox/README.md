# SPM Control en Central Sandbox

La función implementa las operaciones del contrato de Lovable para Sandbox.
El puerto servidor a servidor exige firma HMAC, audiencia y nonce persistido.
La identidad se resuelve en Supabase Auth usando una sesión del proyecto aislado.
La activación escribe únicamente en el esquema de Sandbox. El acceso y el progreso
clínico de producción quedan fuera de esta implementación.

## Instalación en un proyecto aislado

1. Identifica el proyecto Supabase de prueba con usuarios sintéticos. Aplica
   `setup-sandbox.sql` a ese proyecto. Este archivo se mantiene fuera del directorio
   de migraciones automáticas para evitar su aplicación en Premium.
2. Configura `SPM_CENTRAL_SANDBOX_PROJECT_REF` con la referencia de ese proyecto.
   Configura `SPM_CENTRAL_COMMERCE_SHARED_SECRET`,
   `SPM_CENTRAL_COMMERCE_AUDIENCE` y `SPM_CENTRAL_BUYER_NAMESPACE`
   con los mismos valores en el servidor de Lovable. Guarda el secreto compartido
   directamente en ambos gestores de secretos. La función rechaza los proyectos
   conocidos de Premium y SPM Admin. Supabase aporta `SUPABASE_URL` y
   `SUPABASE_SERVICE_ROLE_KEY` en el entorno.
3. Despliega esta función nueva solo en ese proyecto con comprobación JWT del
   gateway deshabilitada para esta función. Cada POST se autentica por HMAC y
   el token del comprador se comprueba en Supabase Auth de ese proyecto.
   Usa la URL HTTPS de la función desplegada como `SPM_CENTRAL_COMMERCE_URL`.
4. Configura el entorno Preview de Vercel para la ruta `/api/spm-control-sandbox-login`
   con `SPM_CENTRAL_SANDBOX_PROJECT_REF`, `SPM_CENTRAL_SANDBOX_SUPABASE_URL`,
   `SPM_CENTRAL_SANDBOX_PUBLISHABLE_KEY`, el mismo secreto compartido y audiencia.
   Registra la URL HTTPS comprobada de esa ruta como `SPM_CENTRAL_BUYER_HANDOFF_URL`
   en Lovable. El código opaco dura 60 segundos y su canje solo funciona una vez
   con el mismo state y audiencia. El servidor de Lovable conserva la sesión.
5. Antes de ofrecer el enlace de instalación, verifica la PWA de prueba con
   ese mismo origen de identidad y con un lector de acceso de Sandbox. La
   función por sí sola no instala ni publica una entrada PWA.

Pruebas locales del protocolo: `node --test handler.test.mjs`.
