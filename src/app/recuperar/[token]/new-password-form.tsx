"use client";

import { useActionState } from "react";
import { resetPassword } from "../actions";

export function NewPasswordForm({ token, email }: { token: string; email: string }) {
  const [error, action, pending] = useActionState(resetPassword, null);
  return (
    <form action={action} className="card mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Pon tu contraseña nueva</h1>
      <p className="text-muted">Para la cuenta <strong className="text-ink">{email}</strong>.</p>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="email" value={email} autoComplete="username" />
      <div>
        <label className="label" htmlFor="password">Contraseña nueva</label>
        <input className="input" id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
        <p className="mt-1 text-xs text-muted">Mínimo 8 caracteres.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Escríbela otra vez</label>
        <input className="input" id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" />
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={pending}>Guardar y entrar</button>
    </form>
  );
}
