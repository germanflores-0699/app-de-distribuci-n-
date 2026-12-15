import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { adminVerified, isAdmin } from "@/lib/admin";
import { currentSession } from "@/lib/session";
import { otpauthUrl } from "@/lib/totp";
import { pendingSecret } from "@/lib/twofa";
import { startSetup } from "../actions";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Seguridad del dueño · Mu9", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Activar (o cambiar de celular) la verificación en dos pasos del dueño. */
export default async function Configure({ searchParams }: { searchParams: Promise<{ cambiar?: string }> }) {
  const session = await currentSession();
  if (!session) redirect("/entrar?next=/admin");
  if (!isAdmin(session.user.email)) notFound();
  const { cambiar } = await searchParams;
  const enabled = Boolean(session.user.totpEnabledAt);
  if (enabled && !adminVerified(session)) redirect("/acceso-dueno/verificar");
  const secret = await pendingSecret();
  // Justo después de activarlo la cookie sigue 15 minutos: así se queda en pantalla la lista de códigos de respaldo.
  if (enabled && !cambiar && !secret) redirect("/admin");
  const qr = secret ? await QRCode.toString(otpauthUrl(session.user.email, secret), { type: "svg", margin: 1, width: 220 }) : null;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <p className="eyebrow">Cuenta maestra</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{enabled ? "Cambiar de celular" : "Protege tu panel de dueño"}</h1>
        <p className="mt-2 text-muted">
          Además de tu contraseña, el panel te pedirá un código de 6 dígitos que cambia cada 30 segundos en tu celular. Aunque alguien
          robe tu contraseña, sin tu celular no puede entrar.
        </p>
      </div>
      {!qr ? (
        <form action={startSetup} className="card space-y-4">
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>Instala en tu celular <strong>Google Authenticator</strong> (o Microsoft Authenticator, o Authy). Es gratis.</li>
            <li>Pica el botón de abajo y escanea el código QR con esa app.</li>
          </ol>
          <button className="btn-brand w-full">Mostrar mi código QR</button>
        </form>
      ) : (
        <div className="card space-y-5">
          <div className="flex flex-col items-center gap-3">
            <div className="rounded-2xl bg-white p-3" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="text-center text-xs text-muted">¿No puedes escanear? Escribe esta clave en la app:<br /><span className="font-mono text-sm break-all text-ink">{secret!.match(/.{1,4}/g)!.join(" ")}</span></p>
          </div>
          <SetupForm />
        </div>
      )}
    </div>
  );
}
