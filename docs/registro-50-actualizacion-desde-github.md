# Actualización desde GitHub · 30 de noviembre de 2026

Se integraron mediante avance directo de `main` los commits `a196ae6` y `dd6ba6e`, conservando el borrador local de Cloudflare sin publicarlo.

- Cliente y Empresa muestran el mismo texto para el precio del catálogo: `sin IVA`. La cotización agrega los impuestos. No cambia el valor guardado en Firebase ni inventa importes pendientes.
- Se añadió `packages/mobile/assets/fondo aluminiero.jpeg` como recurso. El commit no lo conecta a una pantalla; no se modifica el diseño para usarlo sin una decisión específica.
- Esta distribución también incorpora el almacenamiento cifrado por entrada de `00ef238`, que todavía no estaba en la OTA anterior. Su migración conserva las copias anteriores, evita reescribir el catálogo al editar otros datos y dispone de pruebas con AES-GCM.

La revisión visible será **30 nov · 1**. Antes de publicar se ejecuta la suite completa y las pruebas de interfaz y catálogo con heap Node de 128 MB. Después se verifican manifiestos y hashes OTA para las siete instalaciones existentes, y el arranque, aplicación y persistencia de la revisión con los APK firmados de Cliente y Empresa en Android remoto.

No se despliega el servicio Cloudflare, no se cambian reglas Firebase ni se modifican precios reales con esta actualización. No se compila un APK nuevo: se actualizan por OTA los instaladores compatibles existentes. Los resultados de publicación y pruebas se registran cuando terminan, sin presentar verificaciones pendientes como aprobadas.
