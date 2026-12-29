"use client";

import { useActionState, useState } from "react";
import { adminResetLink } from "./reset-actions";

/** Botón del panel del dueño: crea un enlace de un solo uso (24 h) para que el usuario ponga contraseña nueva. */
export function ResetLinkButton({ userId }: { userId: string }) {
  const [link, action, pending] = useActionState(adminResetLink, null);
  const [copied, setCopied] = useState(false);
  if (link) {
    return (
      <div className="space-y-1">
        <input className="input text-xs" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
        >
          {copied ? "Copiado" : "Copiar enlace"}
        </button>
        <p className="text-xs text-muted">Sirve una vez y dura 24 horas.</p>
      </div>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={userId} />
      <button className="btn-secondary btn-sm" disabled={pending}>Enlace de contraseña nueva</button>
    </form>
  );
}
