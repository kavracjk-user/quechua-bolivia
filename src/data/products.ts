import type { Product } from "@/features/catalog/types/product";

const productImage = (name: string) => `/images/products/${name}.webp`;

export const products: Product[] = [
  {
    id: "QB-001", slug: "chaqueta-acolchada-azul", name: "Chaqueta acolchada azul", brand: null,
    categoryId: "chaquetas", description: "Chaqueta acolchada azul con capucha y cierre frontal. Una nueva aventura empieza por elegir tu equipo. Consulta los detalles de este modelo con nuestro equipo.",
    price: null, images: [productImage("chaqueta-azul")], imageFront: productImage("chaqueta-azul"), imageBack: productImage("chaqueta-azul-back"), showcaseImage: productImage("chaqueta-azul"), thumbnail: productImage("chaqueta-azul-card"), sizes: [], colors: [], featured: true, active: true,
    showcase: { headline: "SUPERA\nLA ALTURA.", subtitle: "El camino te llama. Encuentra la chaqueta que te acompañará en tu próxima aventura.", background: "/images/bolivia/sajama-national-park.webp", mobileBackground: "/images/bolivia/sajama-national-park-mobile.webp", accentColor: "#b7c48b" },
  },
  {
    id: "QB-002", slug: "cortaviento-verde-oliva", name: "Cortaviento verde oliva", brand: null,
    categoryId: "cortavientos", description: "Cortaviento verde oliva con capucha y bolsillos. Descubre sus detalles y consulta las opciones disponibles para tu próxima salida.",
    price: null, images: [productImage("cortaviento-oliva")], imageFront: productImage("cortaviento-oliva"), imageBack: productImage("cortaviento-oliva-back"), showcaseImage: productImage("cortaviento-oliva"), thumbnail: productImage("cortaviento-oliva-card"), sizes: [], colors: [], featured: true, active: true,
    showcase: { headline: "SIGUE\nTU RUMBO.", subtitle: "Hay caminos que merecen ser descubiertos. Explora nuestra selección de cortavientos.", background: "/images/bolivia/sajama-national-park.webp", mobileBackground: "/images/bolivia/sajama-national-park-mobile.webp", accentColor: "#b7c48b" },
  },
  {
    id: "QB-003", slug: "pantalon-cargo-trekking", name: "Pantalón cargo trekking", brand: null,
    categoryId: "pantalones", description: "Pantalón de estilo cargo con bolsillos laterales. Consulta el precio y los detalles del modelo antes de elegir tu equipo.",
    price: null, images: [productImage("pantalon-cargo")], imageFront: productImage("pantalon-cargo"), imageBack: productImage("pantalon-cargo-back"), showcaseImage: productImage("pantalon-cargo"), thumbnail: productImage("pantalon-cargo-card"), sizes: [], colors: [], featured: true, active: true,
    showcase: { headline: "CADA PASO,\nUN DESTINO.", subtitle: "Sal de lo cotidiano. Encuentra el pantalón para tu siguiente camino.", background: "/images/bolivia/huayna-potosi-oeste.webp", mobileBackground: "/images/bolivia/huayna-potosi-oeste-mobile.webp", accentColor: "#d4c6ae" },
  },
  {
    id: "QB-004", slug: "mochila-trekking", name: "Mochila de trekking", brand: null,
    categoryId: "mochilas", description: "Mochila de trekking azul con bolsillos y correas ajustables visibles en la fotografía. Consulta las características y disponibilidad de este modelo.",
    price: null, images: [productImage("mochila-trekking")], imageFront: productImage("mochila-trekking"), imageBack: productImage("mochila-trekking-back"), showcaseImage: productImage("mochila-trekking"), thumbnail: productImage("mochila-trekking-card"), sizes: [], colors: [], featured: true, active: true,
    showcase: { headline: "LLEVA\nLA AVENTURA.", subtitle: "Lo esencial va contigo. Descubre nuestras mochilas y empieza a imaginar tu próxima ruta.", background: "/images/bolivia/sajama-national-park.webp", mobileBackground: "/images/bolivia/sajama-national-park-mobile.webp", accentColor: "#b7c48b" },
  },
  {
    id: "QB-005", slug: "zapatilla-senderismo-gris", name: "Zapatilla de senderismo gris", brand: null,
    categoryId: "calzados", description: "Zapatilla de senderismo gris con cordones. Acércate a los detalles del producto y consulta las tallas disponibles con nuestro equipo.",
    price: null, images: [productImage("zapatilla-gris")], imageFront: productImage("zapatilla-gris"), imageBack: productImage("zapatilla-gris-back"), showcaseImage: productImage("zapatilla-gris"), thumbnail: productImage("zapatilla-gris-card"), sizes: [], colors: [], featured: true, active: true,
    showcase: { headline: "ENCUENTRA\nTU CAMINO.", subtitle: "Cada aventura empieza con un paso. Explora nuestra selección de calzado de senderismo.", background: "/images/bolivia/isla-del-sol.webp", mobileBackground: "/images/bolivia/isla-del-sol-mobile.webp", accentColor: "#d4c6ae" },
  },
  {
    id: "QB-006", slug: "calzado-senderismo-oscuro", name: "Calzado de senderismo oscuro", brand: null,
    categoryId: "calzados", description: "Calzado de senderismo oscuro con detalles azules y cordones. Consulta el precio, las tallas y la disponibilidad del modelo.",
    price: null, images: [productImage("calzado-oscuro")], imageFront: productImage("calzado-oscuro"), imageBack: productImage("calzado-oscuro-back"), showcaseImage: productImage("calzado-oscuro"), thumbnail: productImage("calzado-oscuro-card"), sizes: [], colors: [], featured: true, active: true,
    showcase: { headline: "VE UN PASO\nMÁS ALLÁ.", subtitle: "Nuevos paisajes te esperan. Elige tu equipo y vuelve a conectar con la montaña.", background: "/images/bolivia/huayna-potosi-oeste.webp", mobileBackground: "/images/bolivia/huayna-potosi-oeste-mobile.webp", accentColor: "#b7c48b" },
  },
];
