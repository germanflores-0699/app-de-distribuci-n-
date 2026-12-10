"use client";

type Defaults = Partial<Record<"state" | "city" | "address" | "neighborhood" | "postalCode" | "interior" | "phone" | "socials", string>>;

/** Estado, ciudad y datos de envío. Los usan el registro de comercio y el formulario de pedir prueba. */
export function ShippingFields({
  states,
  cities,
  state,
  onStateChange,
  defaults = {},
  withAddress = true,
}: {
  states: string[];
  cities: Record<string, string[]>;
  state: string;
  onStateChange: (s: string) => void;
  defaults?: Defaults;
  withAddress?: boolean;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="state">Estado</label>
          <select className="input" id="state" name="state" value={state} onChange={(e) => onStateChange(e.target.value)} required>
            <option value="" disabled>Elige tu estado</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="city">Ciudad o municipio</label>
          <input className="input" id="city" name="city" list="city-options" defaultValue={defaults.city} required />
          <datalist id="city-options">
            {(cities[state] ?? []).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      {withAddress && (
        <>
          <div>
            <label className="label" htmlFor="address">Calle y número (para enviarte el producto)</label>
            <input className="input" id="address" name="address" defaultValue={defaults.address} required />
          </div>
          <div>
            <label className="label" htmlFor="interior">Apartamento, local, etc. (opcional)</label>
            <input className="input" id="interior" name="interior" defaultValue={defaults.interior} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="neighborhood">Colonia</label>
              <input className="input" id="neighborhood" name="neighborhood" defaultValue={defaults.neighborhood} required />
            </div>
            <div>
              <label className="label" htmlFor="postalCode">Código postal</label>
              <input className="input" id="postalCode" name="postalCode" inputMode="numeric" pattern="\d{5}" maxLength={5} defaultValue={defaults.postalCode} required />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="phone">WhatsApp o teléfono</label>
              <input className="input" id="phone" name="phone" type="tel" placeholder="10 dígitos" defaultValue={defaults.phone} required />
            </div>
            <div>
              <label className="label" htmlFor="socials">Instagram o redes (opcional)</label>
              <input className="input" id="socials" name="socials" placeholder="@tu_negocio" defaultValue={defaults.socials} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** Aviso si la marca no envía al estado elegido. */
export function CoverageNote({ coverage, state }: { coverage: string[] | null; state: string }) {
  if (!coverage || !state || coverage.includes(state)) return null;
  return (
    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      Esta marca todavía no envía a {state}. Puedes registrarte y te avisamos cuando llegue.
    </p>
  );
}
