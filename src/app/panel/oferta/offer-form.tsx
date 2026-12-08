"use client";

import { useActionState, useState } from "react";
import { saveOffer } from "./actions";

type Offer = { title: string; details: string; unit: string; packSize: number | null; freeUnits: number; consignmentUnits: number; active: boolean };

export function OfferForm({
  offer,
  states,
  shipsNationwide,
  shipStates,
}: {
  offer: Offer;
  states: string[];
  shipsNationwide: boolean;
  shipStates: string[];
}) {
  const [message, action, pending] = useActionState(saveOffer, null);
  const [unit, setUnit] = useState(offer.unit);
  const word = unit === "PACK" ? "Paquetes" : "Piezas";
  const [coverage, setCoverage] = useState(shipsNationwide ? "NATIONAL" : "STATES");

  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">Tu oferta de prueba</h2>
        <div>
          <label className="label" htmlFor="title">Título</label>
          <input className="input" id="title" name="title" defaultValue={offer.title} required
            placeholder="Ej. Prueba LYTO en tu negocio sin costo" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">¿Cómo mandas la prueba?</span>
            <div className="flex gap-4 py-2">
              <label className="flex items-center gap-2">
                <input type="radio" name="unit" value="PIECE" checked={unit === "PIECE"} onChange={() => setUnit("PIECE")} /> Por pieza
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="unit" value="PACK" checked={unit === "PACK"} onChange={() => setUnit("PACK")} /> Por paquete
              </label>
            </div>
          </div>
          {unit === "PACK" && (
            <div>
              <label className="label" htmlFor="packSize">Piezas por paquete</label>
              <input className="input" id="packSize" name="packSize" type="number" min={2} defaultValue={offer.packSize ?? 6} />
            </div>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="freeUnits">{word} de regalo</label>
            <input className="input" id="freeUnits" name="freeUnits" type="number" min={0} defaultValue={offer.freeUnits} />
          </div>
          <div>
            <label className="label" htmlFor="consignmentUnits">{word} a consignación</label>
            <input className="input" id="consignmentUnits" name="consignmentUnits" type="number" min={0} defaultValue={offer.consignmentUnits} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="details">Detalles y condiciones</label>
          <textarea className="input" id="details" name="details" rows={4} defaultValue={offer.details}
            placeholder="Qué incluye, cómo funciona la consignación, en cuánto tiempo llega, etc." />
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="active" defaultChecked={offer.active} />
          <span>Oferta activa (se muestra en tu link)</span>
        </label>
      </section>

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">¿A dónde envías?</h2>
        <label className="flex items-center gap-2">
          <input type="radio" name="coverage" value="NATIONAL" checked={coverage === "NATIONAL"} onChange={() => setCoverage("NATIONAL")} />
          <span>A toda la República</span>
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="coverage" value="STATES" checked={coverage === "STATES"} onChange={() => setCoverage("STATES")} />
          <span>Solo a algunos estados</span>
        </label>
        {coverage === "STATES" && (
          <div className="grid gap-1 sm:grid-cols-3">
            {states.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="states" value={s} defaultChecked={shipStates.includes(s)} />
                {s}
              </label>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Guardando..." : "Guardar"}</button>
        {message && <span className="text-sm">{message}</span>}
      </div>
    </form>
  );
}
