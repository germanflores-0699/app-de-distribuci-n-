"use client";

import { useActionState, useState } from "react";
import { requestTrial } from "./actions";
import { CoverageNote, ShippingFields } from "./shipping-fields";

export function RequestTrialForm({
  brandId,
  states,
  cities,
  coverage,
  defaults,
}: {
  brandId: string;
  states: string[];
  cities: Record<string, string[]>;
  coverage: string[] | null;
  defaults: Record<"state" | "city" | "address" | "neighborhood" | "postalCode" | "phone" | "socials", string>;
}) {
  const [error, action, pending] = useActionState(requestTrial, null);
  const [state, setState] = useState(defaults.state);
  const blocked = Boolean(coverage && state && !coverage.includes(state));
  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="brandId" value={brandId} />
      <p className="text-stone-600">Confirma a dónde te enviamos la prueba.</p>
      <ShippingFields states={states} cities={cities} state={state} onStateChange={setState} defaults={defaults} />
      <div>
        <label className="label" htmlFor="comments">Comentarios (opcional)</label>
        <textarea className="input" id="comments" name="comments" rows={2} placeholder="Horario para recibir, referencias, etc." />
      </div>
      <CoverageNote coverage={coverage} state={state} />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={pending || blocked}>Pedir la prueba</button>
    </form>
  );
}
