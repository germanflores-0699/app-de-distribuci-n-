"use client";

import { useActionState, useState } from "react";
import { register } from "./actions";
import { CoverageNote, ShippingFields } from "./shipping-fields";
import { BusinessDocsFields } from "./business-docs-fields";

type Props = {
  token: string;
  kind: "BRAND" | "SHOP";
  states: string[];
  cities: Record<string, string[]>;
  places: { id: string; name: string; state: string }[];
  shopTypes: Record<string, string>;
  offerTitle: string | null;
  coverage: string[] | null; // null = la marca envía a toda la República
  brandName: string | null;
  ask: { fiscal: boolean; photos: boolean };
};

export function RegisterForm({ token, kind, states, cities, places, shopTypes, offerTitle, coverage, brandName, ask }: Props) {
  const [error, action, pending] = useActionState(register, null);
  const [state, setState] = useState("");
  const [placeId, setPlaceId] = useState("");
  const statePlaces = places.filter((p) => p.state === state);
  const isShop = kind === "SHOP";
  const covered = !coverage || !state || coverage.includes(state);

  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="token" value={token} />

      <div>
        <label className="label" htmlFor="orgName">{isShop ? "Nombre de tu negocio" : "Nombre de tu marca"}</label>
        <input className="input" id="orgName" name="orgName" required />
      </div>

      <ShippingFields
        states={states}
        cities={cities}
        state={state}
        onStateChange={(s) => {
          setState(s);
          setPlaceId("");
        }}
        withAddress={isShop}
      />

      {isShop && statePlaces.length > 0 && (
        <div>
          <label className="label" htmlFor="placeId">¿Ya aparece tu negocio en el directorio?</label>
          <select className="input" id="placeId" name="placeId" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
            <option value="">No aparece, es nuevo</option>
            {statePlaces.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      {isShop && !placeId && (
        <div>
          <label className="label" htmlFor="shopType">Tipo de negocio</label>
          <select className="input" id="shopType" name="shopType">
            {Object.entries(shopTypes).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      )}

      {!isShop && (
        <>
          <div>
            <label className="label" htmlFor="description">¿Qué vende tu marca? (opcional)</label>
            <textarea className="input" id="description" name="description" rows={2} />
          </div>
          <div>
            <label className="label" htmlFor="phone">WhatsApp (opcional)</label>
            <input className="input" id="phone" name="phone" type="tel" placeholder="10 dígitos" />
          </div>
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">{isShop ? "Nombre" : "Tu nombre"}</label>
          <input className="input" id="name" name="name" required />
        </div>
        {isShop ? (
          <div>
            <label className="label" htmlFor="lastName">Apellido</label>
            <input className="input" id="lastName" name="lastName" required />
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="email">Correo</label>
            <input className="input" id="email" name="email" type="email" required />
          </div>
        )}
      </div>
      {isShop && (
        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input className="input" id="email" name="email" type="email" required />
        </div>
      )}
      <div>
        <label className="label" htmlFor="password">Contraseña (mínimo 8 caracteres)</label>
        <input className="input" id="password" name="password" type="password" minLength={8} required />
      </div>

      {isShop && brandName && <BusinessDocsFields fiscal={ask.fiscal} photos={ask.photos} brand={brandName} />}

      {isShop && (
        <div>
          <label className="label" htmlFor="comments">Comentarios (opcional)</label>
          <textarea className="input" id="comments" name="comments" rows={2} placeholder="Horario para recibir, referencias, etc." />
        </div>
      )}

      {isShop && offerTitle && covered && (
        <label className="flex items-start gap-2 rounded-lg bg-brand-700/15 p-3 text-brand-200">
          <input type="checkbox" name="wantsTrial" defaultChecked className="mt-1" />
          <span>Quiero recibir la prueba: <strong>{offerTitle}</strong></span>
        </label>
      )}
      {isShop && <CoverageNote coverage={coverage} state={state} />}

      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={pending}>
        {isShop && offerTitle && covered ? "Registrarme y pedir la prueba" : "Crear cuenta"}
      </button>
      <p className="text-xs text-muted">
        Al registrarte aceptas el aviso de privacidad{isShop && brandName ? ` y que ${brandName} se ponga en contacto contigo para trabajar juntos` : ""}.
        Solo usamos los datos de tu negocio para conectarte con marcas y enviarte producto.
      </p>
    </form>
  );
}
