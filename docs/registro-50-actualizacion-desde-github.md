# Actualización desde GitHub · 30 de noviembre de 2026

Se integraron mediante avance directo de `main` los commits `a196ae6` y `dd6ba6e`, conservando el borrador local de Cloudflare sin publicarlo.

- Cliente y Empresa muestran el mismo texto para el precio del catálogo: `sin IVA`. La cotización agrega los impuestos. No cambia el valor guardado en Firebase ni inventa importes pendientes.
- Se añadió `packages/mobile/assets/fondo aluminiero.jpeg` como recurso. El commit no lo conecta a una pantalla; no se modifica el diseño para usarlo sin una decisión específica.
- Esta distribución también incorpora el almacenamiento cifrado por entrada de `00ef238`, que todavía no estaba en la OTA anterior. Su migración conserva las copias anteriores, evita reescribir el catálogo al editar otros datos y dispone de pruebas con AES-GCM.

La revisión visible será **30 nov · 1**. Antes de publicar se ejecuta la suite completa y las pruebas de interfaz y catálogo con heap Node de 128 MB. Después se verifican manifiestos y hashes OTA para las siete instalaciones existentes, y el arranque, aplicación y persistencia de la revisión con los APK firmados de Cliente y Empresa en Android remoto.

No se despliega el servicio Cloudflare, no se cambian reglas Firebase ni se modifican precios reales con esta actualización. No se compila un APK nuevo: se actualizan por OTA los instaladores compatibles existentes. Los resultados de publicación y pruebas se registran cuando terminan, sin presentar verificaciones pendientes como aprobadas.

## Publicación y pruebas confirmadas

Código publicado: `80c3829`, revisión **30 nov · 1**, en Cliente y Empresa para los siete runtimes Android existentes. Se comprobaron los siete manifiestos y paquetes: HTTP 200, revisión correcta y SHA-256 coincidente con el manifiesto. Se preservó el borrador `cloud/` sin incluirlo en los commits ni desplegarlo.

- Suite local: 156 pruebas aprobadas. Interfaz y catálogo con heap Node de 128 MB: siete pruebas aprobadas.
- [Conexiones, seguridad y reglas en GitHub](https://github.com/tstshwva/app-aluminero-/actions/runs/46460642233): aprobado.
- [Actualización real de Cliente](https://github.com/tstshwva/app-aluminero-/actions/runs/46460629923): aprobado.
- [Actualización real de Empresa](https://github.com/tstshwva/app-aluminero-/actions/runs/46460636120): aprobado.

Los ensayos Android instalaron los APK firmados anteriores verificados por SHA, descargaron la OTA, pulsaron Aplicar, comprobaron la revisión, forzaron el cierre y volvieron a verificarla. Usaron Android 11 x86_64 remoto configurado con 2 GB y dos núcleos. No crearon cuentas ni pedidos reales. La migración cifrada se cubrió con pruebas de AES-GCM en WebCrypto; el ensayo Android no constituye una compra completa ni una medición de fluidez de un teléfono físico.
