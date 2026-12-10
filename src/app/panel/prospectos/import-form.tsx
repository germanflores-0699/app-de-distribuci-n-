"use client";

import { useActionState } from "react";
import { importFromDenue } from "./actions";

/** Botón para traer más comercios reales del INEGI al directorio. */
export function ImportForm({
  states,
  shopTypes,
  state,
  shopType,
  enabled,
}: {
  states: string[];
  shopTypes: Record<string, string>;
  state: string;
  shopType: string;
  enabled: boolean;
}) {
  const [message, action, pending] = useActionState(importFromDenue, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="min-w-40 flex-1">
        <label className="label" htmlFor="imp-estado">Estado</label>
        <select className="input" id="imp-estado" name="estado" defaultValue={state}>
          {states.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="min-w-40 flex-1">
        <label className="label" htmlFor="imp-tipo">Tipo de comercio</label>
        <select className="input" id="imp-tipo" name="tipo" defaultValue={shopType}>
          {Object.entries(shopTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <button className="btn" disabled={pending || !enabled}>{pending ? "Trayendo comercios..." : "Traer del INEGI"}</button>
      {!enabled && <p className="w-full text-sm text-muted">Se activa en cuanto se agregue la clave gratuita del INEGI.</p>}
      {message && <p className="w-full text-sm font-semibold" role="status">{message}</p>}
    </form>
  );
}
