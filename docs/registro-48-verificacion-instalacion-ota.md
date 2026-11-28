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
