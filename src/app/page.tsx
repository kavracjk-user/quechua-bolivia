import { Navbar } from "@/components/layout/Navbar/Navbar";
import { Showcase } from "@/features/showcase/components/Showcase";
import { Benefits } from "@/components/layout/Benefits";
import { Catalog } from "@/features/catalog/components/Catalog";
import { Activities } from "@/features/activities/Activities";
import { Company } from "@/features/company/Company";
import { Contact } from "@/features/contact/Contact";
import { Footer } from "@/components/layout/Footer/Footer";
import { StoreProvider } from "@/features/catalog/store/StoreProvider";
import { getActiveProducts } from "@/features/catalog/services/products";

export default function Home() {
  return <StoreProvider><Navbar /><main id="contenido"><Showcase /><Benefits /><Catalog products={getActiveProducts()} /><Activities /><Company /><Contact /></main><Footer /></StoreProvider>;
}
