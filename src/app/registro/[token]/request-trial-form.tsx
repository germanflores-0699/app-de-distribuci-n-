"use client";

import { useActionState, useState } from "react";
import { requestTrial } from "./actions";
import { CoverageNote, ShippingFields } from "./shipping-fields";
import { BusinessDocsFields } from "./business-docs-fields";

export function RequestTrialForm({
  brandId,
  states,
  cities,
  coverage,
  defaults,
  brandName,
  ask,
}: {
  brandId: string;
  states: string[];
  cities: Record<string, string[]>;
  coverage: string[] | null;
  defaults: Record<"state" | "city" | "address" | "neighborhood" | "postalCode" | "interior" | "phone" | "socials", string>;
  brandName: string;
  ask: { fiscal: boolean; photos: boolean };
}) {
  const [error, action, pending] = useActionState(requestTrial, null);
  const [state, setState] = useState(defaults.state);
  const blocked = Boolean(coverage && state && !coverage.includes(state));
  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="brandId" value={brandId} />
      <p className="text-muted">Confirma a dónde te enviamos la prueba.</p>
      <ShippingFields states={states} cities={cities} state={state} onStateChange={setState} defaults={defaults} />
      <BusinessDocsFields fiscal={ask.fiscal} photos={ask.photos} brand={brandName} />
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
