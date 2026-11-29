# QUECHUA BOLIVIA · Outdoor Essential 1.0.0

Landing comercial estática para una tienda de indumentaria y equipamiento outdoor. Identidad bosque/marfil, portada con fotografías reales de Bolivia y visor de producto inmersivo al abrir un detalle. La maqueta original está en `design-reference.png` en la raíz; los seis PNG están en `resources/products/` y el logo original, sin extensión, en `logo-quechua-bolivia`.

## Instalar y ejecutar

Recomendado: **Node.js 24 LTS** y npm. También se admite Node 26 LTS, usado en las verificaciones de este entorno. `.nvmrc` fija la rama 24; no es necesario cambiar la instalación global del equipo.

```sh
npm ci
npm run dev
```

Abrir `http://127.0.0.1:3000`. Los recursos derivados ya están incorporados; la instalación y compilación no descargan imágenes ni fuentes de terceros.

```sh
npm run lint        # ESLint
npm run typecheck   # TypeScript estricto
npm test            # Datos, reglas comerciales, enlaces y originales
npm run build       # Exportación estática en out/
npm run preview     # Servir la compilación en el puerto 3000
npm run test:e2e    # Playwright: escritorio y móvil
npm run audit       # Lighthouse móvil contra preview
```

Las pruebas de navegador usan Edge en Windows y Chromium en otros sistemas. Se puede establecer `PLAYWRIGHT_CHANNEL=chrome` para usar Chrome. En Linux/macOS instalar antes el navegador de Playwright con `npx playwright install chromium`. Las dimensiones móviles se emulan en Chromium; no sustituyen una revisión en un iPhone físico con Safari. `test:e2e` levanta el servidor de `out/` si no hay uno activo. Compilar antes de ejecutarlo y evitar otro proceso en el puerto 3100, reservado para las pruebas de producción. El servidor de desarrollo puede seguir activo en el 3000. En entornos con sandbox, el servidor y las pruebas deben tener acceso permitido a loopback.

## Stack y decisiones

Next.js 16.4.6 con App Router, React 19.3.1, TypeScript estricto, Motion, Lucide React, CSS Modules y npm. Versiones exactas y árbol reproducible en `package-lock.json`. Barlow Condensed y Manrope se sirven localmente mediante Fontsource. Sharp genera los derivados WebP.

El framework admite [exportación estática](https://nextjs.org/docs/app/guides/static-exports). `output: "export"`, `trailingSlash: true` e imágenes preoptimizadas con `unoptimized: true` permiten alojar `out/` sin servidor Node ni optimizador de imágenes. Página, actividades, Nosotros, contacto y footer son componentes de servidor. Solo navegación, visor, catálogo y diálogos llevan lógica cliente. No hay solicitudes ficticias ni capa de API innecesaria.

## Estructura

```text
src/
  app/                         Página, layout, estilos, robots y sitemap
  components/layout/           Navbar, beneficios y footer
  components/ui/Modal/         Diálogo nativo accesible reutilizable
  config/site.ts               Información empresarial, SEO y modo demo
  data/                        Productos, categorías y actividades
  features/
    showcase/components/       Portada de destinos bolivianos
    catalog/components/        Categorías, filtros y visor inmersivo
    catalog/services/          Acceso síncrono a datos locales
    catalog/types/             Modelo Product
    activities/                Inspiración outdoor y enlaces al catálogo
    company/                   Composición institucional
    contact/                   CTA, consulta y demostración
  lib/                         WhatsApp y moneda
  styles/tokens.css            Paleta, tipografías, espaciados y movimiento
public/
  branding/                    Logo derivado
  images/products/             Productos WebP y miniaturas opcionales
  images/bolivia/               Fotografías reales y licencias
scripts/                       Optimización, servidor estático y auditoría
tests/unit/                    Reglas y datos
tests/e2e/                     Flujos reales con Playwright y axe
artifacts/                     Capturas, informe y hashes de originales
resources/                     Recursos originales, intactos
```

Los servicios exponen `getActiveProducts`, `getFeaturedProducts`, `getProductsByCategory`, `getProductById` y `getProductBySlug`. Todos excluyen productos inactivos. Son el punto de sustitución para una futura API o CMS. No se crean directorios, servicios o hooks vacíos.

## Portada y visor de producto

La portada muestra exclusivamente fotografías reales de Sajama, Huayna Potosí, Isla del Sol y Salar de Uyuni, con nombre del destino, autor y licencia. Sus datos están en `src/data/destinations.ts`. Se mantienen navegación manual, indicadores, flechas, gestos y teclado; no hay reproducción automática ni productos superpuestos a los paisajes.

Al pulsar «Ver detalles» en una tarjeta se carga un visor de pantalla completa. Usa las fotografías originales optimizadas de los productos, fondo oscuro bosque, composición en tres columnas y luz ambiental mediante CSS. El producto ocupa el centro; la información y consulta quedan a la izquierda y los datos comerciales confirmados a la derecha. En móvil la fotografía aparece primero.

El visor incluye zoom real de la fotografía, paralaje suave en escritorio, navegación entre todos los productos activos mediante flechas, miniaturas, teclado y gestos horizontales. El desplazamiento vertical se conserva. No simula una rotación 360° ni usa modelos 3D. Las imágenes adicionales y las opciones comerciales se generan desde los datos de cada producto. Cambiar de producto reinicia el zoom y la selección.

El visor se importa dinámicamente al abrirlo y precarga la fotografía siguiente. El cierre queda visible al desplazar en móvil, el fondo es inerte, el foco permanece dentro del diálogo y regresa al elemento que lo abrió. `prefers-reduced-motion` desactiva desplazamientos animados y paralaje. Una consulta abre la demostración o el WhatsApp configurado del modelo que se está viendo.

## Añadir un producto

1. Incorporar imágenes optimizadas, preferentemente WebP transparentes, en `public/images/products/`. No editar ni sustituir recursos originales.
2. Añadir un objeto `Product` a `src/data/products.ts` con código y slug únicos. `price` y `brand` desconocidos son `null`; `sizes` y `colors` desconocidos son `[]`.
3. Indicar una categoría existente. Si es nueva, añadirla en `src/data/categories.ts`, con su imagen e icono. Los filtros se generan desde esa configuración.
4. Definir `active` y `featured`. El bloque `showcase` es opcional y se conserva como metadatos editoriales; los paisajes de la portada se administran independientemente en `src/data/destinations.ts`.
5. `images` admite varias fotografías para el detalle. `showcaseImage` es el recorte principal. `thumbnail` es opcional; si falta, las tarjetas usan `showcaseImage`. El visor principal del detalle usa `images` y su fotografía de respaldo `showcaseImage`. No hay requisitos implícitos de nombres de archivos derivados.
6. Ejecutar verificaciones y `npm run build`; volver a publicar `out/`.

No es necesario modificar componentes visuales. La ausencia de precio muestra «Consultar precio»; tallas, colores y marca solo aparecen cuando tienen datos confirmados. Una categoría sin productos presenta una consulta y una opción para volver a la colección.

## Actualizar imágenes

Los PNG originales conservan su contenido. `npm run assets` genera recortes ajustados al contenido, WebP de hasta 900 × 1100 y miniaturas de hasta 440 × 520, respetando proporciones y transparencia. El logo se recorta a su área útil y recibe transparencia en el fondo de una copia; el archivo original permanece intacto.

El script trabaja sobre recursos locales. La línea base SHA-256 en `artifacts/original-resources.sha256.json` verifica que no se hayan alterado los originales; tanto el script como las pruebas comprueban esa integridad. Para imágenes comerciales nuevas, usar otros nombres y rutas; no sobrescribir originales. Las fotografías de producto se sirven sin modificaciones generativas.

Las fotografías de paisaje son tomas reales de destinos de Bolivia, verificadas en Wikimedia Commons. Se sirven localmente con variantes para portada, móvil y tarjetas. Créditos, fuentes y licencias en `docs/ASSETS.md`, en `public/images/bolivia/credits.json` y visibles en la página. Los derivados fotográficos mantienen sus respectivas licencias Creative Commons. Los paisajes provisionales anteriores fueron retirados.

`npm run assets` regenera derivados localmente y no descarga los paisajes anteriores. Para recuperar las cuatro fotografías de origen y regenerar variantes, ejecutar `node scripts/download-bolivia.mjs` con acceso a Internet; utiliza las fuentes verificadas del manifiesto de créditos.

## Configurar la empresa y WhatsApp

Editar únicamente `src/config/site.ts` para nombre, eslogan, texto institucional, número internacional, correo, redes, dirección, horarios, dominio y SEO. Los campos vacíos se omiten en la interfaz.

La entrega tiene `demo: true`, teléfono y dominio `null`. Los botones abren una explicación de demostración con la consulta preparada y opción para copiarla. No se contacta ningún número y no se envían mensajes automáticamente.

Para activar la consulta real, confirmar el número comercial, configurarlo con código de país y cambiar `demo` a `false`. `buildWhatsAppUrl` normaliza espacios, paréntesis, `+` y guiones; rechaza teléfonos inválidos. `buildWhatsAppMessage` incluye nombre y código, y solo incluye talla o color cuando estén seleccionados y pertenezcan al producto. Los mensajes se codifican con `encodeURIComponent` y los enlaces externos usan `noopener noreferrer`.

Antes de habilitar la versión definitiva deben confirmarse:

- Teléfono comercial y dominio.
- Precios, marcas, características, tallas, colores y disponibilidad de cada producto.
- Redes sociales, correo, dirección y horarios, si se quieren mostrar.
- Fotografías institucionales y paisajes definitivos.

No se asume relación de distribución oficial con ninguna marca, ni se anuncian envíos, garantías o condiciones comerciales sin confirmación.

## SEO y publicación estática

Durante la demostración se emite `noindex, nofollow`, `robots.txt` bloquea rastreo y el sitemap está vacío. Para permitir indexación se requieren conjuntamente `demo: false` y `url` con el dominio confirmado. Solo entonces se publican canonical, sitemap y URLs absolutas de las imágenes sociales. Mantener el modo de demostración si se comparte una propuesta provisional.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

Subir **el contenido completo de `out/`** a un alojamiento estático con HTTPS, como Cloudflare Pages, Netlify o un servidor web. Comando de build: `npm run build`; directorio de publicación: `out`; Node recomendado: `24`. Habilitar compresión gzip/Brotli para HTML, CSS y JavaScript y caché prolongada para archivos versionados de `_next/static/`; el servidor de revisión incluido ya usa gzip. No subir `node_modules`, `.next`, los originales o el código fuente como directorio público. Conservar `_next/`, `images/`, `branding/`, `index.html`, `404.html`, `robots.txt` y `sitemap.xml`. No configurar todas las rutas hacia `index.html`; el sitio ya exporta sus páginas y su 404. Está preparado para la raíz de un dominio; un subdirectorio requiere configurar `basePath` y las rutas de recursos antes de recompilar.

Esta entrega prepara la publicación y contiene la compilación estática; no configura un dominio ni publica el sitio en un servicio externo.

## Verificación y límites

Playwright verifica navegación, menú móvil, cuatro paisajes de Bolivia, seis modelos en el visor de detalle, zoom, teclado, indicadores, gestos, filtros, estados vacíos, detalles, foco, consulta de demostración, actividades, recursos, consola, hidratación y movimiento reducido. La matriz responsive abarca 320, 375, 768, 1024, 1440 y 1920 px. axe comprueba reglas WCAG A/AA de la página y del modal.

Capturas de escritorio y móvil e informe Lighthouse en `artifacts/`. Esos archivos se generan localmente al ejecutar las pruebas y la auditoría; no se versionan. Se conservan en Git los hashes de los recursos originales y el resumen de rendimiento. Los resultados finales se documentan en `docs/VERIFICATION.md`. Son mediciones de laboratorio locales, no garantías de rendimiento sobre un hosting final. El INP requiere interacciones y datos reales; no se presenta el TBT de Lighthouse como INP. La puntuación SEO de la demostración está afectada intencionalmente por `noindex`.

La V1 no incluye backend, base de datos, login, carrito, pagos, inventario, panel, reservas, itinerarios ni chatbot. Próximas fases pueden incorporar páginas de producto, CMS, búsqueda ampliada y pedidos según el alcance que se confirme. No se han implementado funciones comerciales simuladas.

### Comprobaciones de móvil y tablet

La batería incluye nueve perfiles táctiles en tests/e2e/devices.spec.ts, desde 320 px, con proporciones de iPhone, Android y tablet en ambas orientaciones. Las capturas están en artifacts/devices/. Las reglas táctiles usan CSS según el tipo de puntero y el tamaño de pantalla, sin depender del sistema operativo. La revisión física en Safari/iOS sigue pendiente.
