"use client";

import { useActionState, useState } from "react";
import { register } from "./actions";

type Props = {
  token: string;
  kind: "BRAND" | "SHOP";
  cities: string[];
  places: { id: string; name: string; city: string }[];
  shopTypes: Record<string, string>;
};

export function RegisterForm({ token, kind, cities, places, shopTypes }: Props) {
  const [error, action, pending] = useActionState(register, null);
  const [city, setCity] = useState(cities[0]);
  const [placeId, setPlaceId] = useState("");
  const cityPlaces = places.filter((p) => p.city === city);

  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="label" htmlFor="city">Ciudad</label>
        <select className="input" id="city" name="city" value={city} onChange={(e) => setCity(e.target.value)}>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {kind === "SHOP" && (
        <div>
          <label className="label" htmlFor="placeId">¿Ya aparece tu comercio?</label>
          <select className="input" id="placeId" name="placeId" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
            <option value="">No aparece, es nuevo</option>
            {cityPlaces.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="label" htmlFor="orgName">
          {kind === "BRAND" ? "Nombre de tu marca" : "Nombre de tu comercio"}
        </label>
        <input className="input" id="orgName" name="orgName" required />
      </div>

      {kind === "SHOP" && !placeId && (
        <div>
          <label className="label" htmlFor="shopType">Tipo de comercio</label>
          <select className="input" id="shopType" name="shopType">
            {Object.entries(shopTypes).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      )}

      {kind === "BRAND" && (
        <div>
          <label className="label" htmlFor="description">¿Qué vende tu marca? (opcional)</label>
          <textarea className="input" id="description" name="description" rows={2} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Tu nombre</label>
          <input className="input" id="name" name="name" required />
        </div>
        <div>
          <label className="label" htmlFor="email">Correo</label>
          <input className="input" id="email" name="email" type="email" required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">Contraseña (mínimo 8 caracteres)</label>
        <input className="input" id="password" name="password" type="password" minLength={8} required />
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={pending}>Crear cuenta</button>
      <p className="text-xs text-stone-500">
        Al registrarte aceptas el aviso de privacidad. Solo usamos los datos de tu negocio para
        conectarte con marcas y comercios.
      </p>
    </form>
  );
}
