export interface ColorVariant {
  id: string;
  name: string;
  hex: string;
  sku: string;
  imageFront: string;
  imageBack?: string | null;
  /** Ficha técnica (volante) de este color, subida desde el panel. */
  specImage?: string | null;
  specImageLarge?: string | null;
  unavailableSizes?: string[];
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  categoryId: string;
  tag?: string;
  description: string;
  price: number | null;
  /** Precio anterior (tachado) cuando hay descuento. */
  priceOriginal?: number | null;
  gender?: "mujer" | "varon" | "unisex" | "na";
  currency?: string;
  stockLabel?: string | null;
  images: string[];
  imageFront: string;
  imageBack?: string | null;
  showcaseImage: string;
  thumbnail?: string;
  sizes: string[];
  colors: string[];
  colorVariants?: ColorVariant[];
  specs?: ProductSpec[];
  careNotes?: string[];
  featured: boolean;
  active: boolean;
  showcase?: {
    headline: string;
    subtitle: string;
    background: string;
    mobileBackground?: string;
    accentColor: string;
  };
}
