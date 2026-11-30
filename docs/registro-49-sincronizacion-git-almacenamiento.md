# Revisión de Git y almacenamiento · 30 de noviembre de 2026

Al consultar `origin/main`, la copia local coincidía con GitHub en `2ac3efc`: no había commits remotos nuevos que descargar. Había cambios locales pendientes de la etapa de almacenamiento y un borrador del servicio Cloudflare.

## Cambios revisados

`packages/mobile/src/entryStore.js` guarda cada clave en dos copias independientes. Editar un perfil o la cola de pedidos ya no cifra y escribe también el catálogo. La memoria de entradas tiene un límite de 32 claves. Las escrituras se serializan y una escritura fallida no reemplaza la última copia válida. El borrado guarda una marca para no recuperar esa clave de las copias del formato anterior.

`offlineStorage.js` conecta ese almacén a AES y archivos del teléfono. Usa nombres derivados de SHA-256, clave en SecureStore y valida el nombre de la entrada al recuperarla. Lee las copias anteriores sin modificarlas y migra cada entrada cuando se escribe. Si falta la clave de una copia antigua, muestra un error y no genera otra que impida recuperarla. Las copias antiguas permanecen en el dispositivo.

Las versiones antiguas de la app no conocen los archivos nuevos. Antes de distribuir este cambio por OTA debe comprobarse en Android la migración y el comportamiento al aplicar y reabrir; no se debe usar una versión antigua como procedimiento de recuperación de la cola migrada. Este commit actualiza el código de Git, no publica una OTA ni genera un APK.

`packages/client/src/orderItems.js` separa la validación pura de materiales del SDK de Firestore. `orderValidation.js` conserva las exportaciones existentes para no romper los consumidores. Esto permitirá reutilizar la misma validación en el servicio de confianza, manteniendo hasta 50 materiales.

## Comprobaciones

Cinco pruebas nuevas cubren independencia de archivos, escritura interrumpida, copias corruptas, aislamiento del nombre de entrada, borrado sin recuperación desde el formato anterior y migración usando AES-GCM con WebCrypto. Resultado: 155 pruebas de código aprobadas y seis pruebas de interfaz/catálogo con heap Node limitado de 128 MB aprobadas.

El directorio `cloud/` continúa como borrador local, sin desplegar ni incluirlo en esta publicación. No existe todavía un servicio Cloudflare de producción y no se declara cerrado el pendiente de inventario o push. No se incluyen credenciales, datos de clientes ni bases de datos reales en Git.
