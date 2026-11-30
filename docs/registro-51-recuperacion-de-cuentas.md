# Recuperación de cuentas · 30 de noviembre de 2026

Se reportó que no llega el correo de recuperación. La configuración real de Firebase tiene correo/contraseña habilitado, envío por el proveedor predeterminado y plantilla con enlace. Los endpoints de Cliente y Empresa aceptan solicitudes. Está activa la protección contra enumeración de correos: una respuesta 200 no acredita que exista una cuenta ni que haya llegado un mensaje.

No se ha identificado el correo afectado ni se ha verificado una entrega a una bandeja real. No se afirma que ese incidente concreto esté resuelto por una prueba con una cuenta inexistente. No se envían mensajes de prueba a personas ni se modifican sus contraseñas.

## Correcciones compartidas

`packages/client/src/passwordRecovery.js` usa `sendPasswordResetEmail` oficial, normaliza y valida el correo y establece el idioma español. Evita duplicar pulsaciones simultáneas y limita reintentos inmediatos. Conserva respuestas que no revelan si una cuenta está registrada y explica errores de conexión, exceso de solicitudes y cuota.

`RecoveryStatus.js` y `App.js` mantienen visible el correo al que se solicitó el enlace, ofrecen corregirlo, indican revisar Spam/Correo no deseado y explican cómo usar el enlace más reciente y volver al acceso. El correo escrito en login se conserva al abrir recuperación; no se conserva la contraseña. El reenvío tiene una espera visible y no se presenta la solicitud como confirmación de entrega.

## Verificación

Cuatro pruebas de lógica y dos de interfaz cubren validación, idioma, errores, privacidad, deduplicación, espera, corrección del correo y regreso al acceso. `tests/firebase/recovery.test.mjs` recorre con el SDK real la generación del enlace, comprobación del código, cambio de contraseña, rechazo de la anterior y rechazo de reutilizar el enlace. Se ejecutó contra Firebase Auth Emulator con dos cuentas efímeras del proyecto `demo-aluformix`, sin correos reales ni cambios de cuentas de producción.

El archivo `firebase.auth.test.json` y el workflow `recovery.yml` pertenecen únicamente a las pruebas aisladas. Las apps no se conectan a ese emulador. Firebase sigue siendo quien envía el correo real; no se activa SMTP de terceros ni facturación. Se conserva la plantilla y la protección de privacidad de producción.

Revisión final a distribuir: **30 nov · 3**. Los resultados completos de pruebas y publicación se registran al finalizar. Para comprobar el incidente de una cuenta particular aún hace falta la dirección registrada, nunca su contraseña ni su enlace de recuperación.

La consulta de métricas de cuota de producción no estuvo disponible (respuesta 500); no se concluye que la cuota esté agotada ni disponible. No se activaron servicios ni se cambió facturación. La prueba Android de esta revisión incluye solicitar recuperación con una dirección del dominio reservado inexistente `example.invalid`: verifica la respuesta neutra y la pantalla de corrección, sin crear usuarios ni entregar correos a personas.

El primer ensayo Android de `30 nov · 2` recibió la respuesta de Firebase y mostró el correo, pero no completó la corrección: el botón quedaba debajo del área visible en la pantalla de 320 × 640. Se reordenó para dejarlo inmediatamente después del correo y se movieron las instrucciones largas al final. El temporizador deja de actualizar la pantalla al terminar la espera. La corrección se publica con una revisión distinta, `30 nov · 3`; no se presenta el primer ensayo fallido como aprobado.

## Publicación y verificación final

Código final: `c6af58d`, revisión **30 nov · 3**, publicada en Cliente y Empresa para los siete runtimes Android existentes. Se comprobaron los siete manifiestos y paquetes: HTTP 200, revisión incorporada correcta y SHA-256 coincidente. No se compiló un APK nuevo: se verificó la actualización de los instaladores firmados existentes.

- 162 pruebas JavaScript aprobadas y nueve pruebas de interfaz/catálogo con heap Node de 128 MB aprobadas.
- [Recuperación completa en Auth Emulator remoto](https://github.com/tstshwva/app-aluminero-/actions/runs/46464140349): dos casos aprobados, incluido cambio de contraseña, rechazo de la anterior y de reutilización del código.
- [Conexiones y seguridad de la revisión final](https://github.com/tstshwva/app-aluminero-/actions/runs/46465933076): aprobado.
- [Cliente: aplicar OTA, reabrir y usar recuperación](https://github.com/tstshwva/app-aluminero-/actions/runs/46465919480): aprobado.
- [Empresa: aplicar OTA, reabrir y usar recuperación](https://github.com/tstshwva/app-aluminero-/actions/runs/46465926757): aprobado.

Los ensayos Android usaron Android 11 x86_64 remoto configurado con 2 GB y dos núcleos. Verificaron la revisión después del reinicio y el cierre forzado, abrieron Olvidé mi contraseña, solicitaron instrucciones para un correo reservado inexistente y comprobaron el botón Corregir correo y la conservación de lo escrito. No se crearon usuarios ni se cambiaron contraseñas de producción. No se confirma una entrega SMTP real: la comprobación del buzón afectado sigue pendiente de conocer su dirección.
