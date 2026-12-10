"use client";

import { useActionState } from "react";
import { sendApprovedBatch } from "./actions";

type Row = { id: string; name: string; email: string; city: string };

export function SendForm({ rows, productId, emptyText }: { rows: Row[]; productId: string | null; emptyText: string }) {
  const [message, action, pending] = useActionState(sendApprovedBatch, null);
  if (rows.length === 0) {
    return (
      <div className="card space-y-2 text-center">
        {message && <p className="font-semibold" role="status">{message}</p>}
        <p className="text-muted">{emptyText}</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      {productId && <input type="hidden" name="productId" value={productId} />}
      <div className="card max-h-[28rem] divide-y divide-line overflow-y-auto p-0">
        {rows.map((r) => (
          <label key={r.id} className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-white/5">
            <input type="checkbox" name="placeId" value={r.id} defaultChecked className="h-4 w-4 accent-[#024FC0]" />
            <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
            <span className="hidden truncate text-muted sm:block">{r.email}</span>
            <span className="shrink-0 text-xs text-muted">{r.city}</span>
          </label>
        ))}
      </div>
      <label className="flex items-start gap-3 rounded-2xl bg-brand-700/15 p-4 text-sm">
        <input type="checkbox" name="aprobado" value="si" required className="mt-0.5 h-4 w-4 accent-[#024FC0]" />
        <span>Revisé el mensaje y apruebo que Mu9 lo mande desde mi correo a los comercios marcados.</span>
      </label>
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Enviando... no cierres esta página" : "Aprobar y enviar"}
      </button>
      {message && <p className="text-sm font-semibold" role="status">{message}</p>}
    </form>
  );
}
