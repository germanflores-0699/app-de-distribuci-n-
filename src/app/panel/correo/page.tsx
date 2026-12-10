import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { SMTP_PRESETS } from "@/lib/mailer";
import { EmailForm } from "./email-form";
import { removeEmailAccount } from "./actions";

export default async function EmailSettings() {
  const user = await requireBrand();
  const account = await db.emailAccount.findUnique({ where: { organizationId: user.organizationId } });
  const preset = account ? Object.entries(SMTP_PRESETS).find(([, p]) => p.host === account.smtpHost)?.[0] ?? "otro" : "gmail";
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/panel/prospectos" className="text-sm text-muted hover:text-ink">← Comercios</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Conecta tu correo</h1>
        <p className="text-muted">
          Mu9 manda los correos a los comercios desde tu propia cuenta, con tu nombre. Las respuestas te llegan a ti. Nada sale hasta que apruebas cada lote.
        </p>
      </div>
      {account?.verifiedAt && (
        <div className="card flex flex-wrap items-center gap-3 p-4 text-sm">
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">Conectado</span>
          <span>{account.fromEmail} · hasta {account.dailyLimit} correos al día</span>
          <form action={removeEmailAccount} className="ml-auto">
            <button className="text-xs font-semibold text-muted underline hover:text-ink">Desconectar</button>
          </form>
        </div>
      )}
      <EmailForm
        presets={SMTP_PRESETS}
        initial={{
          fromName: account?.fromName ?? user.name,
          fromEmail: account?.fromEmail ?? user.email,
          smtpHost: account?.smtpHost ?? "",
          smtpPort: account?.smtpPort ?? 465,
          dailyLimit: account?.dailyLimit ?? 50,
          preset,
          connected: !!account,
        }}
      />
    </div>
  );
}
