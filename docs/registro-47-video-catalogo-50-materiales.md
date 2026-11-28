# Revisión del video y encargos de hasta 50 materiales · 28 de noviembre de 2026

## Video

Se revisó la grabación aportada por el propietario (5:04). No se publica porque contiene información personal. En torno a 1:24, pulsar el corazón provoca `undefined is not a function`: al adaptador Firebase le faltaban las funciones de favoritos. La combinación Vidrio + Favoritos explica otros resultados vacíos. En torno a 4:10, la validación de acabado sí muestra el campo y un aviso comprensible. El video permite identificar comportamientos, pero no medir FPS ni acreditar fluidez en un teléfono físico.

## Catálogo y favoritos

`packages/mobile/src/offlineClient.js` agrega favoritos cifrados por cuenta y teléfono, deduplicación de lecturas simultáneas y reutilización durante 15 segundos de productos/categorías. Los favoritos todavía no se sincronizan entre teléfonos. `offlineStorage.js` evita volver a cifrar y escribir cuando el valor no cambió; una modificación real aún reescribe el almacén.

`BusinessApp.js` prepara el catálogo usando la carga inicial, conserva resultados al cambiar de pestaña y permite actualizar explícitamente. El corazón responde de forma optimista y revierte si falla. Buscar desde Inicio limpia filtros anteriores; el catálogo muestra filtros activos y un botón para quitarlos. Se conserva la paginación de tarjetas y las miniaturas. La consulta remota todavía descarga el catálogo completo: no se presenta esto como paginación de Firestore.

## Hasta 50 materiales, sin reducir validaciones

El propietario confirmó expresamente el máximo de 50. `packages/client/src/orderValidation.js` normaliza las filas y genera comprobantes internos dentro de la misma transacción que el pedido. No contienen una copia de los productos: solo versión, subtotal en centavos y fecha de servidor.

`firestore.rules` vuelve a validar cada bloque de cuatro filas contra el documento final del pedido y agrupa hasta cinco bloques. Así se distribuye la evaluación que excedía el límite de expresiones de Firebase al comprobar las 50 filas en un único documento. Un pedido pequeño requiere tres escrituras; 50 filas requieren 17. Esto consume más cuota gratuita de Firestore; no activa facturación. Las subcolecciones `_validaciones` y `_grupos` no ofrecen lectura pública ni borrado.

Las reglas comprueban estructura, cantidades positivas, medidas, importes, subtotal, impuesto y total. Impiden cambiar filas después de confirmar, borrar deuda, reemplazar pagos o entregar con saldo pendiente. `enterpriseFirebase.js` y `firebaseClient.js` escriben los comprobantes atómicamente: si una validación falla, no queda un pedido parcial.

## Accesos y pendientes

El administrador puede listar y desactivar/reactivar personal desde Usuarios y permisos; no puede desactivar su propia cuenta y un operador no puede administrar accesos. Si falla la asignación de rol al crear personal, se intenta eliminar la cuenta secundaria recién creada.

Los pedidos pendientes inválidos permanecen guardados, pero no bloquean el envío de los siguientes. Pueden retirarse del teléfono mediante confirmación cuando no hay un envío en curso. El ajuste Solo Wi-Fi limita el envío de pedidos: no garantiza cero tráfico móvil del resto de Firebase. La sincronización se intenta con la app abierta.

## Verificación y límites

Suite JavaScript: 145 pruebas aprobadas. Interfaz y catálogo con heap Node de 128 MB: seis pruebas aprobadas. Integración de reglas en emulador aislado: flujo de 50 productos distintos, cotización, aceptación, reserva, pago y entrega; rechazos de datos inválidos y permisos. No se insertaron pedidos ni usuarios de prueba en la base real.

No se afirma que la escritura manuscrita sea perfecta, que el asistente local sea un modelo conversacional general, ni que las notificaciones push tengan un emisor de producción. Tampoco se ha cerrado la verificación cruzada de todos los movimientos de inventario ni implementado toda la administración de Empresa sin conexión. Los precios reales siguen pendientes por decisión del propietario.

Las nuevas reglas requieren la actualización de ambas apps para crear/cotizar pedidos con comprobantes. Los pedidos existentes conservan su contenido; no se borra ni reinicia la base. Los cambios de esta revisión son JavaScript y reglas, sin cambios nativos: pueden distribuirse por OTA a los APK compatibles. La publicación y su verificación se registran por separado cuando terminan.
