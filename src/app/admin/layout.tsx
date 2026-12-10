import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "./nav";

export const metadata: Metadata = { title: "Admin · Mu9", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Panel del dueño: todo lo que pasa en Mu9. Solo para los correos de MU9_ADMIN_EMAILS. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <AdminNav />
      {children}
    </div>
  );
}
