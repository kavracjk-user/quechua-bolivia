import { products } from "@/data/products";
import type { Product } from "@/features/catalog/types/product";

export const getActiveProducts = (source: Product[] = products) => source.filter((product) => product.active);
export const getFeaturedProducts = (source: Product[] = products) => getActiveProducts(source).filter((product) => product.featured);
export const getProductsByCategory = (categoryId: string, source: Product[] = products) => getActiveProducts(source).filter((product) => product.categoryId === categoryId);
export const getProductById = (id: string, source: Product[] = products) => getActiveProducts(source).find((product) => product.id === id);
export const getProductBySlug = (slug: string, source: Product[] = products) => getActiveProducts(source).find((product) => product.slug === slug);
