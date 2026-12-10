# QUECHUA BOLIVIA · Outdoor Essential

- Mantener Next.js App Router, React, TypeScript estricto y CSS Modules. Imports internos con `@/`.
- Arquitectura por funcionalidades en `src/features`; datos en `src/data`; información comercial en `src/config/site.ts`.
- Componentes de servidor por defecto. Aislar la interactividad en componentes cliente.
- No inventar precios, tallas, marcas, certificaciones, stock, envíos, teléfonos ni datos empresariales.
- Respetar logo, recursos originales, paleta outdoor y bandera boliviana. Nunca modificar `resources/`, `design-reference.png` o `logo-quechua-bolivia`; generar derivados en `public/`.
- Productos nuevos deben integrarse solo con datos e imágenes, sin editar componentes.
- Preservar accesibilidad: teclado, foco visible, diálogos con foco contenido, reduced-motion y controles táctiles.
- Priorizar rendimiento: recursos locales optimizados, dimensiones explícitas, lazy loading y animaciones de transform/opacity.
- El frontend se mantiene como exportación estática (`output: "export"`). El backend vive aparte en `api/` (Cloudflare Worker + D1 + R2) y el panel en `/admin` (solo el administrador maestro; el público únicamente lee). Ver `docs/PLAN-CATALOGO-ADMIN.md`.
- Sin carrito, pasarela de pagos ni reservas. El pago es por QR de Yape subido por el cliente y el contacto por WhatsApp. Sin funciones simuladas en producción: el modo demostración del panel (`NEXT_PUBLIC_ADMIN_MODE` distinto de `live`) debe mostrar siempre su aviso.
- Reglas del backend: imágenes solo en R2 (en la base solo tokens/URLs), contraseñas con PBKDF2, rutas públicas solo GET/HEAD, escrituras solo con sesión de administrador y cabecera anti-CSRF. Probar con `npm run test:api`.
- Nombres: componentes PascalCase, funciones camelCase, slugs y archivos de imágenes kebab-case.
- Después de cambios importantes ejecutar `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y las pruebas de navegador relevantes.
- No habilitar indexación sin dominio y datos definitivos confirmados.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
