"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="card mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Entrar</h1>
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="email">Correo</label>
        <input className="input" id="email" name="email" type="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Contraseña</label>
        <input className="input" id="password" name="password" type="password" required />
        <Link href="/recuperar" className="mt-2 inline-block text-sm text-muted hover:underline">¿Olvidaste tu contraseña?</Link>
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button className="btn-brand w-full" disabled={pending}>Entrar</button>
    </form>
  );
}
