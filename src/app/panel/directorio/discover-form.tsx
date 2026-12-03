"use client";

import { useActionState } from "react";
import { discover } from "./actions";

export function DiscoverForm({ cities, shopTypes, enabled }: { cities: string[]; shopTypes: Record<string, string>; enabled: boolean }) {
  const [message, action, pending] = useActionState(discover, null);
  return (
    <form action={action} className="card flex flex-wrap items-end gap-3">
      <div>
        <label className="label" htmlFor="city">Ciudad</label>
        <select className="input" id="city" name="city">
          {cities.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="shopType">Tipo de comercio</label>
        <select className="input" id="shopType" name="shopType">
          {Object.entries(shopTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <button className="btn" disabled={pending || !enabled}>{pending ? "Buscando..." : "Descubrir con Google"}</button>
      {!enabled && <p className="w-full text-sm text-stone-500">Se activa al agregar la llave de Google Places.</p>}
      {message && <p className="w-full text-sm">{message}</p>}
    </form>
  );
}
