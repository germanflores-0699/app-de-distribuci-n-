"use client";

import { useActionState, useState } from "react";
import { verifyAdmin } from "../actions";

export function VerifyForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(verifyAdmin, null);
  const [recovery, setRecovery] = useState(false);
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="next" value={next} />
      {recovery ? (
        <input name="code" required autoComplete="off" placeholder="XXXXX-XXXXX" className="input text-center font-mono text-xl tracking-widest uppercase" />
      ) : (
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus
          className="input text-center font-mono text-3xl tracking-[0.4em]" aria-label="Código de 6 dígitos" />
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button disabled={pending} className="btn-brand w-full">Entrar al panel</button>
      <button type="button" onClick={() => setRecovery(!recovery)} className="w-full text-sm text-muted underline">
        {recovery ? "Usar el código de la app" : "Perdí mi celular: usar un código de respaldo"}
      </button>
    </form>
  );
}
