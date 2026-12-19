export type Slot = "front" | "back" | "left" | "right" | "spec";
export type Size = "thumb" | "medium" | "large";
export type Gender = "mujer" | "varon" | "unisex" | "na";

export const GENDER_LABELS: Record<Gender, string> = { mujer: "Mujer", varon: "Varón", unisex: "Unisex", na: "No aplica" };
export const SLOT_LABELS: Record<Slot, string> = { front: "Parte delantera", back: "Parte trasera", left: "Lateral izquierdo", right: "Lateral derecho", spec: "Ficha técnica" };

export interface AdminColor {
  id: number;
  name: string;
  hex: string | null;
  sizes: string[];
  front: string | null;
  back: string | null;
  left: string | null;
  right: string | null;
  spec: string | null;
  blur: string | null;
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string | null;
  gender: Gender;
  price: number | null;
  priceOriginal: number | null;
  featured: boolean;
  active: boolean;
  colors: AdminColor[];
}

export type ListItem = Omit<AdminProduct, "description"> & { description?: string };
export interface ListQuery { q?: string; category?: string; status?: "active" | "draft" | ""; page?: number; pageSize?: number }
export interface ListResult { items: ListItem[]; total: number; page: number; pageSize: number }

export interface ProductInput {
  id?: string;
  name: string;
  description?: string;
  categoryId?: string | null;
  gender?: Gender;
  price?: number | null;
  priceOriginal?: number | null;
  active?: boolean;
  featured?: boolean;
}
export interface ColorInput { name: string; hex?: string | null; sizes?: string }
export interface Category { id: string; name: string }
export interface Settings {
  whatsapp: string | null;
  email: string | null;
  yape: { qr: string | null; holder: string | null; validUntil: string | null };
}
export interface SettingsInput { whatsapp?: string | null; email?: string | null; yapeHolder?: string | null; yapeValidUntil?: string | null }

/** Archivos ya comprimidos que se envían al servidor. La ficha no lleva miniatura. */
export interface SlotFiles { thumb?: Blob; medium: Blob; large: Blob; blur: string | null }

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AdminApi {
  mode: "demo" | "live";
  imageUrl(token: string, size: Size): string;
  qrUrl(path: string | null): string | null;
  me(): Promise<boolean>;
  login(password: string): Promise<void>;
  logout(): Promise<void>;
  listProducts(query: ListQuery): Promise<ListResult>;
  getProduct(id: string): Promise<AdminProduct>;
  createProduct(input: ProductInput): Promise<AdminProduct>;
  updateProduct(id: string, input: Partial<ProductInput>): Promise<AdminProduct>;
  deleteProduct(id: string): Promise<void>;
  addColor(productId: string, input: ColorInput): Promise<AdminColor>;
  updateColor(id: number, input: Partial<ColorInput>): Promise<AdminColor>;
  deleteColor(id: number): Promise<void>;
  putImage(colorId: number, slot: Slot, files: SlotFiles): Promise<string>;
  deleteImage(colorId: number, slot: Slot): Promise<void>;
  listCategories(): Promise<Category[]>;
  createCategory(name: string): Promise<Category>;
  renameCategory(id: string, name: string): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  getSettings(): Promise<Settings>;
  updateSettings(input: SettingsInput): Promise<Settings>;
  putYapeQr(file: File): Promise<string>;
  publish(): Promise<{ products: number }>;
}
