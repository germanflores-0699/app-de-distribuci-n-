"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestReset } from "./actions";

export function RequestForm() {
  const [state, action, pending] = useActionState(requestReset, null);
  if (state?.sent) {
    return (
      <div className="card mx-auto max-w-sm space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Revisa tu correo</h1>
        <p className="text-muted">Si ese correo tiene cuenta en Mu9, te llegó un enlace para poner una contraseña nueva. Dura 1 hora. Revisa también la carpeta de spam.</p>
        <Link href="/entrar" className="btn-secondary w-full">Volver a entrar</Link>
      </div>
    );
  }
  return (
    <form action={action} className="card mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">¿Olvidaste tu contraseña?</h1>
      <p className="text-muted">Escribe el correo con el que te registraste y te mandamos un enlace para poner una nueva.</p>
      <div>
        <label className="label" htmlFor="email">Correo</label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      {state?.error === "nomail" ? (
        <p className="text-sm text-red-700">Por ahora el correo automático no está activo. Escríbele al equipo de Mu9 y te mandamos tu enlace.</p>
      ) : (
        state?.error && <p className="text-sm text-red-700">{state.error}</p>
      )}
      <button className="btn w-full" disabled={pending}>Mandarme el enlace</button>
      <Link href="/entrar" className="block text-center text-sm text-muted hover:underline">Volver a entrar</Link>
    </form>
  );
}
