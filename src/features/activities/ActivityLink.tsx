"use client";

import type { ReactNode } from "react";
import { useStore } from "@/features/catalog/store/StoreProvider";

/** Lleva a la colección sin recargar la página. Con datos del panel muestra todos los productos si la categoría no existe. */
export function ActivityLink({ categoryId, className, children }: { categoryId: string; className?: string; children: ReactNode }) {
  const { categories } = useStore();
  const valid = !categories || categories.some((item) => item.id === categoryId);
  function go(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const url = new URL(window.location.href);
    url.searchParams.delete("producto");
    if (valid) url.searchParams.set("categoria", categoryId); else url.searchParams.delete("categoria");
    url.hash = "coleccion";
    window.history.pushState(null, "", url);
    window.dispatchEvent(new PopStateEvent("popstate"));
    document.getElementById("coleccion")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <a href={`?categoria=${categoryId}#coleccion`} className={className} onClick={go}>{children}</a>;
}
