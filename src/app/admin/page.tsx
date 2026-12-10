import type { Metadata } from "next";
import { AdminApp } from "@/features/admin/components/AdminApp";

export const metadata: Metadata = {
  title: "Panel de administración · QUECHUA BOLIVIA",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminApp />;
}
