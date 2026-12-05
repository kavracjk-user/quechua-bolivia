export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  categoryId: string;
  description: string;
  price: number | null;
  images: string[];
  imageFront: string;
  imageBack?: string | null;
  showcaseImage: string;
  thumbnail?: string;
  sizes: string[];
  colors: string[];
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
