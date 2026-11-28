# Comprobación de instalación de actualizaciones · 28 de noviembre de 2026

El propietario reportó que Cliente y Empresa anuncian una versión, reinician y conservan el comportamiento anterior incluso después de cerrar y abrir. Una respuesta HTTP correcta del servidor OTA no acredita que Android haya arrancado ese paquete.

## Cambios en el actualizador

`packages/mobile/src/useAppUpdates.js` compara el identificador recibido con el que está ejecutándose. Un paquete ya instalado no debe volver a ofrecerse ni habilitar reinicios repetidos, aunque el servicio lo marque disponible o exista una señal pendiente antigua.

Antes de aplicar, guarda en SecureStore únicamente el identificador del paquete esperado (no contraseñas, formularios ni información de clientes). Al arrancar otra vez, confirma éxito solo si ese identificador corresponde al paquete en ejecución. Si arrancó otra versión o hubo un inicio de emergencia, muestra un aviso y conserva los datos de negocio.

Un temporizador permite recuperar la acción si el reinicio no se concreta en 15 segundos; resolver `reloadAsync` no equivale a haber arrancado la versión nueva. El estado pendiente ya no reemplaza el aviso de reinicio en curso. `UpdateStatus.js` muestra además el identificador corto de la instalación para distinguir APK compatibles.

## Verificación

Las 150 pruebas JavaScript pasan, incluyendo cinco casos nuevos de comprobación del identificador y rechazo del ciclo de actualización del mismo paquete. También se ejecutó la prueba de interfaz y catálogo con heap Node de 128 MB: seis casos aprobados.

`ProductionOtaTest.java`, `.github/workflows/ota-smoke.yml` y `scripts/probar-ota-android.sh` prueban el APK firmado existente contra una OTA real: descargan, aplican, verifican la revisión, fuerzan el cierre y vuelven a comprobarla. Validan SHA del instalador. No registran cuentas ni envían pedidos. Este es un ensayo de actualización del APK existente, no la entrega o prueba de un APK recién compilado.

Los primeros intentos del controlador no completaron el recorrido: los botones nativos se muestran en mayúsculas y el diálogo puede ocultar el login en el árbol accesible. Se corrigieron los selectores y la captura de registros. Esos intentos fallidos no acreditan por sí solos un fallo del actualizador.

La publicación y el resultado del recorrido Android se registrarán al completarlos. No se borran sesiones, pedidos, cachés ni la base de datos para resolver este problema.

## Resultado confirmado

Código del actualizador: `fb72172`. La revisión **28 nov · 2** se publicó en los siete runtimes Android existentes de Cliente y Empresa. Se comprobaron los siete manifiestos y paquetes públicos: HTTP 200, SHA-256 coincidente y revisión incorporada correcta. Los 299 recursos del paquete anterior también respondieron HTTP 200; no se encontró un recurso ausente que explicara el reporte.

La prueba de la revisión anterior [28 nov · 1 en Cliente](https://github.com/tstshwva/app-aluminero-/actions/runs/46189402030) logró descargar, aplicar y conservar esa versión. Por tanto, no se atribuye el caso del teléfono del propietario a una causa nativa específica sin obtener su revisión o registro.

Pruebas de la corrección publicada, completadas correctamente:

- [Cliente, APK de lectura del 26 de noviembre → OTA 28 nov · 2](https://github.com/tstshwva/app-aluminero-/actions/runs/46189949020).
- [Empresa, APK firmado del 24 de noviembre → OTA 28 nov · 2](https://github.com/tstshwva/app-aluminero-/actions/runs/46189951484).
- [Código, presupuesto de memoria, conexiones remotas y reglas Firebase](https://github.com/tstshwva/app-aluminero-/actions/runs/46189971618).

En Android remoto 11, x86_64, configurado con 2 GB y dos núcleos, ambas pruebas pulsaron Descargar y Aplicar, comprobaron la revisión, forzaron el cierre y volvieron a comprobarla. No se iniciaron sesiones reales ni se crearon cuentas o pedidos. Esto verifica esos instaladores y esa actualización en el emulador, no todos los modelos o redes de los teléfonos físicos.

No se compiló un APK nuevo: se verificó deliberadamente actualizar los instaladores existentes. Si un teléfono sigue mostrando otra revisión, hace falta identificar la revisión/instalación que muestra su pie de pantalla; no se recomienda borrar sus datos ni desinstalar para investigarlo.
