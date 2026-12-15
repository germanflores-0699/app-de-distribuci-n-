"use client";

import Link from "next/link";
import { useActionState } from "react";
import { confirmSetup, type SetupState } from "../actions";

export function SetupForm() {
  const [state, action, pending] = useActionState<SetupState, FormData>(confirmSetup, null);
  if (state?.codes) {
    return (
      <div className="space-y-4">
        <p className="font-semibold">¡Listo! Tu panel ya pide el código de tu celular.</p>
        <div className="rounded-2xl bg-canvas p-4">
          <p className="text-sm">
            <strong>Códigos de respaldo.</strong> Si pierdes el celular, cada uno sirve <strong>una sola vez</strong> en lugar del código.
            Guárdalos en un lugar seguro (por ejemplo, impresos o en tu gestor de contraseñas). No se vuelven a mostrar.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
            {state.codes.map((c) => <span key={c}>{c}</span>)}
          </div>
        </div>
        <Link href="/admin" className="btn-brand w-full">Ya los guardé, ir a mi panel</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <label className="label" htmlFor="code">Código de 6 dígitos que muestra la app</label>
      <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="input text-center font-mono text-2xl tracking-[0.4em]" />
      <label className="label" htmlFor="password">Tu contraseña de Mu9</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
      {state?.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="btn-brand w-full">Activar</button>
    </form>
  );
}
