# Plan: catálogo grande, panel de administración y pago con QR

Estado de partida (revisado el 2026-12-10): landing estática con 6 productos de muestra en `src/data/products.ts`,
visor de producto, WhatsApp en modo demostración. No hay base de datos, ni panel, ni subida de imágenes.

## Decisión de arquitectura: todo en Cloudflare
| Pieza | Servicio | Costo para el cliente |
|---|---|---|
| Sitio público (export estático actual) | Cloudflare Workers Static Assets | Gratis |
| API + panel admin | 1 Cloudflare Worker (TypeScript) | Gratis (plan Free) |
| Base de datos | Cloudflare D1 (SQLite) | Gratis hasta 5 M filas leídas/día y 5 GB |
| Imágenes | Cloudflare R2 + dominio `img.` | Gratis hasta 10 GB, sin cobro por transferencia |
| Dominio | Registrador a elección | ~1 pago por año |

Por qué no Vercel + Supabase: Vercel Hobby no permite uso comercial (hace falta plan de pago) y Supabase Free se pausa
tras una semana sin actividad (Pro: 25 USD/mes). Cloudflare deja el costo mensual en 0 y no obliga a ejecutar Next.js en
un servidor: el sitio sigue siendo estático y solo el Worker corre código.

## Por qué no será lento
- El catálogo se publica como `catalog.json` liviano (id, slug, nombre, género, categoría, precio, colores, miniaturas).
  Se regenera cada vez que el admin guarda. Filtrar es instantáneo en el navegador, sin consultar la base en cada clic.
- Cada foto se guarda en 3 tamaños WebP (thumb ~400 px, medium ~900 px, large ~1600 px) + un placeholder borroso (~30 B).
  La cuadrícula solo descarga thumbs (~15-25 KB c/u), 24 productos por página, `loading="lazy"`, proporción fija.
- Imágenes con caché inmutable (1 año) y nombres versionados.
- La base de datos solo guarda texto y URLs. Nunca se guardan imágenes en ella.
- Presupuesto: primera pantalla ≤ ~600 KB de imágenes, `catalog.json` ≤ 150 KB comprimido, Lighthouse móvil ≥ 90
  (ya existe `npm run audit`).

## Modelo de datos (D1)
- `categories(id, slug, name, sort_order)`
- `products(id, code UNIQUE, slug UNIQUE, name, description, gender['mujer'|'varon'|'unisex'], category_id,
  price NULL, price_original NULL, spec_sheet_url NULL, active, featured, updated_at)`
- `product_colors(id, product_id, name, hex, sort_order)`
- (Implementado así) `product_colors` guarda directamente los slots `front`, `back`, `spec` como "tokens"; las URLs
  son `/img/<token>-thumb|medium|large.webp`. Cada subida crea un token nuevo, por eso la caché puede ser inmutable.
- `price_history(product_id, price, changed_at)`
- `settings(key, value)`: whatsapp, yape_qr_url, yape_holder, yape_valid_until, email
- Índices: (active, gender, category_id), (code), (product_id) en colores.

## Subida de imágenes (lo más importante para el cliente)
1. Arrastra una carpeta con nombres `CODIGO_color_frente.jpg` / `CODIGO_color_espalda.jpg`.
2. El navegador reduce y convierte cada foto a WebP (3 tamaños + blur) antes de enviarla.
3. Cola con 3 subidas en paralelo, barra de progreso, reintento de las fallidas y reanudación si se corta internet.
4. Las fotos nuevas crean productos en borrador; luego se completan nombre, categoría, género y precio en una tabla editable.
5. Ficha técnica opcional por producto: misma compresión pero tamaño 2000 px y calidad alta (tiene texto).

## Pago con QR y WhatsApp (visor de producto)
- Botón "Pagar con Yape": ventana con el QR de Yape del negocio, nombre del titular, producto, código y precio.
  Debajo: "Enviar comprobante por WhatsApp" con mensaje prellenado (producto, código, color).
- Botón "Consultar por WhatsApp" siempre visible.
- El QR de Yape lo sube el cliente en Ajustes (no se puede generar uno cobrable desde la web: es de Yape).
  Se guarda su fecha de vencimiento (2029) y el panel avisa antes de que caduque.
- Extra: QR por producto que abre la página del producto, para imprimir en la tienda.

## Panel de administración
Inicio de sesión de una cuenta maestra (contraseña con hash, cookie HttpOnly, límite de intentos).
Secciones: Subir imágenes · Productos (tabla editable, filtros, búsqueda) · Precios (individual, por categoría,
descuento en %) · Categorías · Ajustes (WhatsApp, correo, QR de Yape).

## Fases (en orden)
0. Cuentas y datos: Cloudflare (correo del negocio), dominio, número de WhatsApp, QR de Yape, categorías, 20 fotos de prueba.
1. Esquema D1 + Worker con API + entorno local (wrangler) + 1.500 productos falsos + `catalog.json`.
2. Catálogo público: cuadrícula, filtros (género, categoría, color), búsqueda, paginación, frente/espalda.
3. Visor: colores, precio/descuento, QR de Yape, WhatsApp real (se quita el modo demo), ficha técnica.
4. Panel admin completo + subida masiva.
5. Pruebas con carga real, Lighthouse, accesibilidad, e2e.
6. Despliegue en la cuenta del cliente, dominio, guía de uso de 1 página.

## Riesgos
- Cloudflare Free tiene límites diarios en D1 (se evitan sirviendo `catalog.json` desde caché).
- Yape: el QR puede vencer; el panel debe avisar.
- Verificar los términos de uso comercial del plan Free de Cloudflare antes de la entrega.

## Estado (2026-12-10)
Hecho y probado (`npm run test:api`, 9 pruebas): esquema D1, API pública de solo lectura, API de administración con
sesión (PBKDF2 + cookie HttpOnly/SameSite=Strict, bloqueo tras 8 intentos, protección CSRF), productos, colores,
imágenes frente/espalda/ficha, precios con historial, ajustes (WhatsApp, QR de Yape), publicación de `catalog.json`.
Medido con 1.500 productos × 3 colores: 651 KB sin comprimir, 79 KB gzip, publicación en ~30 ms.
Decisiones del cliente: tiene frente, espalda y ficha por producto; el precio del panel manda sobre el dibujado en la
ficha; plataforma Cloudflare.
Pendiente: panel web (login, subida con compresión en el navegador, tabla de productos), conectar el catálogo y el visor
a `/api/catalog`, modal de pago con QR, despliegue en la cuenta del cliente.
