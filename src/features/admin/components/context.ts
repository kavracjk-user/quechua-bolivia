import type { AdminApi, Category } from "../types";

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Acción destructiva: el botón de confirmar va en rojo y el foco empieza en "Cancelar". */
  danger?: boolean;
}

export interface AdminContext {
  api: AdminApi;
  categories: Category[];
  notify: (text: string, kind?: "ok" | "error") => void;
  reloadCategories: () => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ocurrió un error inesperado";
}
