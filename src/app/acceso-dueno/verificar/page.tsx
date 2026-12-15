import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { currentSession } from "@/lib/session";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Código del dueño · Mu9", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Pide el código de 6 dígitos del celular antes de abrir el panel del dueño. */
export default async function Verify({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await currentSession();
  if (!session) redirect("/entrar?next=/admin");
  if (!isAdmin(session.user.email)) notFound();
  if (!session.user.totpEnabledAt) redirect("/acceso-dueno/configurar");
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-6 pt-6">
      <div className="text-center">
        <p className="eyebrow">Cuenta maestra</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Tu código</h1>
        <p className="mt-2 text-muted">Abre Google Authenticator en tu celular y escribe el código de Mu9.</p>
      </div>
      <VerifyForm next={next ?? "/admin"} />
    </div>
  );
}
