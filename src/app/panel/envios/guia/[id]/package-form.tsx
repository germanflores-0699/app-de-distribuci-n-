"use client";

import { useActionState } from "react";
import { preparePackage, type PackageState } from "../actions";

function Field({ name, label, values, className = "", ...rest }: { name: string; label: string; values: Record<string, string>; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} defaultValue={values[name] ?? ""} {...rest} />
    </div>
  );
}

function Place({ prefix, title, values, states }: { prefix: "o_" | "d_"; title: string; values: Record<string, string>; states: string[] }) {
  const f = (k: string) => ({ name: prefix + k, values });
  return (
    <fieldset className="card grid grid-cols-6 gap-3">
      <legend className="sr-only">{title}</legend>
      <h2 className="col-span-6 text-lg font-extrabold tracking-tight">{title}</h2>
      <Field {...f("name")} label="Nombre de contacto" className="col-span-6 sm:col-span-3" required />
      <Field {...f("phone")} label="Teléfono (10 dígitos)" className="col-span-6 sm:col-span-3" inputMode="tel" required />
      <Field {...f("street")} label="Calle" className="col-span-4" required />
      <Field {...f("number")} label="Número" className="col-span-2" placeholder="123 o S/N" required />
      <Field {...f("reference")} label="Interior o referencia" className="col-span-6 sm:col-span-3" />
      <Field {...f("neighborhood")} label="Colonia" className="col-span-6 sm:col-span-3" required />
      <Field {...f("postalCode")} label="Código postal" className="col-span-2" inputMode="numeric" pattern="\d{5}" maxLength={5} required />
      <Field {...f("city")} label="Ciudad" className="col-span-4 sm:col-span-2" required />
      <div className="col-span-6 sm:col-span-2">
        <label className="label" htmlFor={`${prefix}state`}>Estado</label>
        <select key={values[`${prefix}state`]} className="input" id={`${prefix}state`} name={`${prefix}state`} defaultValue={values[`${prefix}state`] ?? ""} required>
          <option value="">Elige</option>
          {states.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
    </fieldset>
  );
}

export function PackageForm({ trialId, initial, states }: { trialId: string; initial: Record<string, string>; states: string[] }) {
  const [state, action, pending] = useActionState<PackageState, FormData>(preparePackage.bind(null, trialId), { values: initial, error: null });
  const v = state.values;
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Place prefix="o_" title="Sale de" values={v} states={states} />
        <Place prefix="d_" title="Llega a" values={v} states={states} />
      </div>
      <fieldset className="card grid grid-cols-6 gap-3">
        <h2 className="col-span-6 text-lg font-extrabold tracking-tight">El paquete</h2>
        <Field name="p_content" values={v} label="Qué lleva" className="col-span-6 sm:col-span-2" required />
        <Field name="p_weight" values={v} label="Peso (kg)" className="col-span-3 sm:col-span-1" inputMode="decimal" required />
        <Field name="p_length" values={v} label="Largo (cm)" className="col-span-3 sm:col-span-1" inputMode="decimal" required />
        <Field name="p_width" values={v} label="Ancho (cm)" className="col-span-3 sm:col-span-1" inputMode="decimal" required />
        <Field name="p_height" values={v} label="Alto (cm)" className="col-span-3 sm:col-span-1" inputMode="decimal" required />
        <p className="col-span-6 text-xs text-muted">Pésalo y mídelo ya empacado: si pesa o mide más de lo que pones, la paquetería cobra la diferencia.</p>
      </fieldset>

      {state.error && <p role="alert" className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">{state.error}</p>}
      <button className="btn" disabled={pending}>{pending ? "Cotizando..." : "Dejar listo para que pague el negocio"}</button>
    </form>
  );
}
