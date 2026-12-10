import type { AdminApi, Category } from "../types";

export interface AdminContext {
  api: AdminApi;
  categories: Category[];
  notify: (text: string, kind?: "ok" | "error") => void;
  reloadCategories: () => void;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado";
}
