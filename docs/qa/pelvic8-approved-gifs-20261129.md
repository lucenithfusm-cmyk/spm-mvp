# Integración de los 12 GIF aprobados de Pelvic Floor Lab

Se transfirieron los bytes originales de los 12 archivos animados mediante la API Git, validando el SHA de cada blob devuelto. Cada uno se incorpora tanto al directorio público de Vite como al directorio estático de despliegue; las 24 rutas referencian 12 blobs únicos y preservan la animación sin compresión ni conversión. Se añade un test de identidad de bytes y referencias. No modifica planes activos, base de datos, cobros ni voces originales. La validación del despliegue de Vercel y la revisión visual del recorrido permanecen como controles independientes.

| Archivo | Bytes | SHA Git |
|---|---:|---|
| spm-pf-prepare.gif | 659697 | 46e8b8dabcc16eff8866d2beebbb1a720ee87ea2 |
| spm-pf-check.gif | 603797 | 800a23ce7470b338578be90e72c2e560e5c65041 |
| spm-pf-stop.gif | 582837 | ced646d17c79d9bd539dc45fa2ae4d0ce32d2969 |
| spm-pf-day24-main.gif | 579388 | 65dce362edbae54c52b2f37b61582673a4acbb5e |
| spm-pf-day24-locate.gif | 539373 | 36e296bd40f3add5da2569d9a8e408305b8dc4a0 |
| spm-pf-day24-breathe.gif | 608318 | 9d57c88cbd716875a496481f7de98523eef86a8e |
| spm-pf-day24-release.gif | 569727 | e220371d5795dbec6d4c41f5c74866908dc72821 |
| spm-pf-day26-main.gif | 345614 | cb0121d42ab9de8deca420d6c32ad767d3aecd1b |
| spm-pf-day26-support.gif | 367277 | 6051f2ca3416d8da87266785a6223f4ac03c0e47 |
| spm-pf-day26-breathe.gif | 370468 | 19a0757ee4dda8ffd904d84a6379b14553bb8d27 |
| spm-pf-day26-tension.gif | 357168 | d00db9da3a5410ff4cf06f2a520c7e3123035c67 |
| spm-pf-day26-explore.gif | 245283 | 33a9361d86bab94cf02828534f7c4acfa59732ca |

## Reemplazo visual aprobado del día 26 (versión realista)

Se sustituyen exclusivamente los cinco GIF del día 26 por los nuevos originales del usuario. Cada archivo tiene seis fotogramas y conserva sus bytes; se mantienen las rutas lógicas, las siete imágenes restantes, narraciones, respuestas, controles y restricciones clínicas. Se actualiza el texto alternativo y la versión de caché. Los hashes anteriores de esos cinco archivos son históricos; los vigentes son los siguientes.

| Archivo | Bytes | SHA Git vigente |
|---|---:|---|
| spm-pf-day26-main.gif | 653793 | 8a9234fba199a851685667cbec3f7b98455dde09 |
| spm-pf-day26-support.gif | 656004 | 893e1b0aef16c1baffc83c54e4129708d3ddd74d |
| spm-pf-day26-breathe.gif | 684847 | f64385338a8bb5ffc3afe733c98e214079d232e1 |
| spm-pf-day26-tension.gif | 789296 | 76abf90ef9fbcb43bc48ae2f69221458813ea2c7 |
| spm-pf-day26-explore.gif | 684317 | b367b939f21961c72ea156222a9fc83faeb178dd |
