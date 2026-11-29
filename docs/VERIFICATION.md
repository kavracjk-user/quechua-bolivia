# Verificación del visor de producto y los paisajes de Bolivia

Actualización: 28 de noviembre de 2026. Revisión en Windows con Edge/Chromium, Next.js 16.4.6, React 19.3.1 y Node.js 26.13.0. Las pruebas usan la exportación estática de producción en el puerto 3100; el servidor de desarrollo del usuario sigue disponible en el 3000.

## Resultado final

| Comprobación | Resultado |
| --- | --- |
| ESLint | Correcto, sin errores |
| TypeScript estricto | Correcto |
| Pruebas unitarias | 12 aprobadas |
| Playwright | 39 aprobadas, 0 fallidas, 2 omisiones condicionales; matriz táctil incluida |
| Compilación de producción | Correcta; exportación en out/ |
| Integridad de recursos originales | 8 hashes SHA-256 idénticos a la línea base inicial |
| axe WCAG A/AA | Sin infracciones detectadas en portada y visor, en escritorio y móvil |

Las omisiones corresponden al gesto táctil en el proyecto desktop y a la matriz responsive repetida en móvil. Ambas pruebas se ejecutan en el proyecto correspondiente.

## Comportamiento verificado

- La portada muestra cuatro destinos reales de Bolivia y no superpone productos sobre los paisajes.
- Flechas, indicadores, Inicio/Fin y teclado permiten cambiar de paisaje.
- «Ver detalles» abre un visor de pantalla completa con las fotografías originales optimizadas del producto.
- Los seis modelos se pueden recorrer con flechas, miniaturas, teclado y gestos horizontales.
- Zoom de fotografía y restauración de vista completa; las selecciones se reinician al cambiar de modelo.
- WhatsApp usa el producto que se está viendo, incluido su código. La demostración se cierra y permite regresar al mismo modelo con el foco correcto.
- Foco contenido en el diálogo, cierre con Escape o botón, restauración del foco y cierre visible al desplazar en móvil.
- Sin desbordamiento horizontal del visor a 320, 390, 768 y 1440 px; página revisada entre 320 y 1920 px.
- Categorías, filtros, Camping sin productos, navegación, menú móvil y movimiento reducido funcionan.
- No se detectaron errores de consola, hidratación o imágenes rotas.

Se detectó y corrigió un desbordamiento de las líneas decorativas del visor. Las líneas ahora tienen su propia capa recortada, sin recortar los controles ni la fotografía ampliada.

## Revisión visual

Se inspeccionaron las capturas de escritorio y móvil, las fotografías de los destinos y la referencia adjunta del usuario. El detalle tiene fondo oscuro bosque, iluminación ambiental discreta, producto al centro, información comercial lateral y selección de modelos inferior. En móvil la fotografía aparece primero y las miniaturas permanecen accesibles.

Capturas finales en artifacts/:

- desktop-product-viewer.png y mobile-product-viewer.png.
- desktop-hero.png y mobile-hero.png.
- desktop-full.png y mobile-full.png.

Las fotografías son del Parque Nacional Sajama, Huayna Potosí, Isla del Sol y Salar de Uyuni. Sus fuentes, autores y licencias están en docs/ASSETS.md y en el pie de la página. Se eliminaron del directorio público los paisajes provisionales y los candidatos descartados; resources/ y el logo original no se modificaron.

## Alcance de las mediciones

La auditoría Lighthouse conservada en artifacts/lighthouse-mobile.html y performance-summary.json es la medición histórica anterior a este rediseño (86 Performance, 100 Accessibility, 100 Best Practices, 66 SEO; LCP 4,2 s). No se presenta como una nueva medición del visor o de estas fotografías. El objetivo pendiente de rendimiento y LCP debe volver a medirse en el alojamiento definitivo. La indexación sigue desactivada intencionalmente durante la demostración.

No se usaron modelos 3D ni una rotación 360° simulada. El visor presenta y amplía fotografías reales. No se agregaron precios, tallas, stock ni condiciones comerciales ficticias. La emulación móvil de Chromium no sustituye una revisión en Safari/iOS físico.

## Revisión táctil ampliada

Se probaron mediante emulación de Chromium nueve tamaños con pantalla táctil: 320×568, 375×667, 390×844, 844×390, 360×800, 412×915, 800×360, 768×1024 y 1024×768. Corresponden a móviles compactos, proporciones de iPhone y Android y tablets en vertical y horizontal.

Se ampliaron los controles principales a un mínimo de 44×44 px, se mejoró la lectura de las descripciones y los nombres de productos, se adaptó la portada al contenido en pantallas pequeñas y se dio al visor una composición específica para orientación horizontal. Las consultas usan texto de 16 px en pantallas táctiles. Capturas en artifacts/devices/.

Las pruebas cubren taps reales del navegador sobre navegación, filtros, consulta y cambio de modelo; revisión de ancho, áreas táctiles y cierre al desplazarse. Son pruebas emuladas sobre Edge/Chromium, no una validación en Safari/iOS ni en dispositivos físicos.
