import Link from "next/link";
import { findValidReset } from "@/lib/password-reset";
import { NewPasswordForm } from "./new-password-form";

export const metadata = { title: "Contraseña nueva · Mu9" };

export default async function NewPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const reset = await findValidReset(token);
  if (!reset) {
    return (
      <div className="card mx-auto max-w-sm space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Este enlace ya no sirve</h1>
        <p className="text-muted">Ya se usó o venció. Pide uno nuevo.</p>
        <Link href="/recuperar" className="btn w-full">Pedir otro enlace</Link>
      </div>
    );
  }
  return <NewPasswordForm token={token} email={reset.user.email} />;
}
