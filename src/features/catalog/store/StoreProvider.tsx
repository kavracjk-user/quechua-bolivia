"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { registerCategories } from "@/data/categories";
import type { Product } from "@/features/catalog/types/product";
import { fetchLiveDetail, loadStore, type StoreData, type StoreSettings } from "@/features/catalog/services/remote";

interface StoreValue {
  /** null = se usan los productos de ejemplo incluidos en el sitio. */
  products: Product[] | null;
  categories: { id: string; name: string }[] | null;
  settings: StoreSettings;
  loading: boolean;
  /** Pide la descripción y las tallas de un producto (solo hace falta con la API real). */
  ensureDetail: (id: string) => void;
}

const emptySettings: StoreSettings = { whatsapp: null, yape: { qrUrl: null, holder: null, validUntil: null } };
const StoreContext = createContext<StoreValue>({ products: null, categories: null, settings: emptySettings, loading: false, ensureDetail: () => {} });

export function useStore() {
  return useContext(StoreContext);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData | null>(null);
  const [loading, setLoading] = useState(true);
  const requested = useRef(new Set<string>());
  const detailed = useRef(false);

  useEffect(() => {
    let alive = true;
    loadStore().then((result) => {
      if (!alive) return;
      if (result) {
        result.categories = [...result.categories, { id: "otros", name: "Otros" }];
        registerCategories(result.categories);
        detailed.current = result.detailed;
        setData(result);
      }
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const ensureDetail = useCallback((id: string) => {
    if (detailed.current || requested.current.has(id)) return;
    requested.current.add(id);
    void fetchLiveDetail(id).then((full) => {
      if (!full) { requested.current.delete(id); return; }
      setData((current) => current && { ...current, products: current.products.map((p) => (p.id === full.id ? { ...p, description: full.description, sizes: full.sizes, colorVariants: full.colorVariants } : p)) });
    });
  }, []);

  const value = useMemo<StoreValue>(() => ({
    products: data?.products ?? null,
    categories: data?.categories ?? null,
    settings: data?.settings ?? emptySettings,
    loading,
    ensureDetail,
  }), [data, loading, ensureDetail]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
