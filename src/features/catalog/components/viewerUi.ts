"use client";

import { createContext, useContext } from "react";

/** Estado compartido entre la galería lateral del visor y los botones de la tarjeta de información. */
export interface ViewerUi {
  fichaOpen: boolean;
  setFichaOpen: (open: boolean) => void;
}
export const ViewerUiContext = createContext<ViewerUi>({ fichaOpen: false, setFichaOpen: () => {} });
export const useViewerUi = () => useContext(ViewerUiContext);
