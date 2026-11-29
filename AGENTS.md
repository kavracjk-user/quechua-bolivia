# QUECHUA BOLIVIA · Outdoor Essential

- Mantener Next.js App Router, React, TypeScript estricto y CSS Modules. Imports internos con `@/`.
- Arquitectura por funcionalidades en `src/features`; datos en `src/data`; información comercial en `src/config/site.ts`.
- Componentes de servidor por defecto. Aislar la interactividad en componentes cliente.
- No inventar precios, tallas, marcas, certificaciones, stock, envíos, teléfonos ni datos empresariales.
- Respetar logo, recursos originales, paleta outdoor y bandera boliviana. Nunca modificar `resources/`, `design-reference.png` o `logo-quechua-bolivia`; generar derivados en `public/`.
- Productos nuevos deben integrarse solo con datos e imágenes, sin editar componentes.
- Preservar accesibilidad: teclado, foco visible, diálogos con foco contenido, reduced-motion y controles táctiles.
- Priorizar rendimiento: recursos locales optimizados, dimensiones explícitas, lazy loading y animaciones de transform/opacity.
- Mantener exportación estática. Sin backend, autenticación, carrito, pagos, reservas ni funciones simuladas.
- Nombres: componentes PascalCase, funciones camelCase, slugs y archivos de imágenes kebab-case.
- Después de cambios importantes ejecutar `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y las pruebas de navegador relevantes.
- No habilitar indexación sin dominio y datos definitivos confirmados.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
