"use client";

import { useActionState } from "react";
import type { FormState } from "./actions";

type Values = {
  name: string; contactName: string | null; email: string | null; phone: string | null;
  city: string | null; state: string | null; notes: string; stage: string | null;
};

const STAGE_OPTIONS = [
  ["", "Automática (según sus pedidos)"],
  ["LEAD", "Interesado"],
  ["ACTIVE", "Activo (ya me compra)"],
  ["INACTIVE", "Inactivo"],
] as const;

/** Formulario de cliente: alta (con opción de guardar su tarjeta en Stripe) y edición. */
export function CustomerForm({
  action, values, states, isNew = false, stripeOn = false,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  values?: Values;
  states: string[];
  isNew?: boolean;
  stripeOn?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = values;
  return (
    <form action={formAction} className="card space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="label">Negocio o nombre del cliente *</span>
          <input name="name" required maxLength={120} defaultValue={v?.name} className="input" placeholder="Ej. Abarrotes Don Pepe" />
        </label>
        <label className="block">
          <span className="label">Persona de contacto</span>
          <input name="contactName" maxLength={120} defaultValue={v?.contactName ?? ""} className="input" />
        </label>
        <label className="block">
          <span className="label">Teléfono / WhatsApp</span>
          <input name="phone" type="tel" maxLength={30} defaultValue={v?.phone ?? ""} className="input" placeholder="871 123 4567" />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Correo</span>
          <input name="email" type="email" maxLength={120} defaultValue={v?.email ?? ""} className="input" />
        </label>
        <label className="block">
          <span className="label">Ciudad</span>
          <input name="city" maxLength={80} defaultValue={v?.city ?? ""} className="input" />
        </label>
        <label className="block">
          <span className="label">Estado</span>
          <select name="state" defaultValue={v?.state ?? ""} className="input">
            <option value="">—</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Etapa</span>
          <select name="stage" defaultValue={v ? (v.stage ?? "") : "LEAD"} className="input">
            {STAGE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="label">Notas</span>
          <textarea name="notes" rows={3} maxLength={2000} defaultValue={v?.notes ?? ""} className="input" placeholder="Qué le gusta, cada cuánto pide, quién decide la compra..." />
        </label>
      </div>
      {isNew && (
        <label className={`flex items-start gap-3 rounded-2xl bg-canvas p-3 ${stripeOn ? "" : "opacity-60"}`}>
          <input type="checkbox" name="withCard" disabled={!stripeOn} className="mt-1 h-4 w-4" />
          <span>
            <span className="block font-semibold">Guardar su tarjeta de crédito o débito ahora</span>
            <span className="block text-sm text-muted">
              {stripeOn
                ? "Al guardar te llevamos a la página segura de Stripe. Mu9 nunca ve el número de la tarjeta y no se cobra nada."
                : "Falta conectar Stripe a Mu9 para guardar tarjetas."}
            </span>
          </span>
        </label>
      )}
      {state?.error && <p className="rounded-2xl bg-red-500/10 p-3 text-sm text-red-300">{state.error}</p>}
      <button disabled={pending} className="btn-brand w-full justify-center sm:w-auto">
        {pending ? "Guardando..." : isNew ? "Agregar cliente" : "Guardar cambios"}
      </button>
    </form>
  );
}
