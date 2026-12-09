"use client";

import { useActionState, useState } from "react";
import { saveOffer } from "./actions";
import { offerSentence } from "@/lib/trials";

type Offer = { title: string; details: string; unit: string; packSize: number | null; freeUnits: number; consignmentUnits: number; active: boolean };

function Segmented({ name, value, onChange, options }: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; hint: string }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-canvas p-1.5">
      <input type="hidden" name={name} value={value} />
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={`rounded-xl px-3 py-2.5 text-left transition ${value === o.value ? "bg-surface shadow-soft ring-2 ring-brand-500" : "hover:bg-surface/60"}`}>
          <span className="block font-bold">{o.label}</span>
          <span className="block text-xs text-muted">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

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
  const [packSize, setPackSize] = useState(String(offer.packSize ?? 6));
  const [free, setFree] = useState(String(offer.freeUnits));
  const [consignment, setConsignment] = useState(String(offer.consignmentUnits));
  const [coverage, setCoverage] = useState(shipsNationwide ? "NATIONAL" : "STATES");
  const isPack = unit === "PACK";
  const word = isPack ? "Paquetes" : "Piezas";
  const sentence = offerSentence({ unit, packSize: isPack ? num(packSize) : null, freeUnits: num(free), consignmentUnits: num(consignment) });

  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-5">
        <h2 className="text-lg font-bold">1. Tu oferta de prueba</h2>
        <div>
          <label className="label" htmlFor="title">Título</label>
          <input className="input" id="title" name="title" defaultValue={offer.title} required
            placeholder="Ej. Prueba LYTO en tu negocio sin costo" />
        </div>

        <div className="space-y-2">
          <span className="label">¿Cómo cuentas lo que mandas?</span>
          <Segmented name="unit" value={unit} onChange={setUnit} options={[
            { value: "PIECE", label: "Por pieza", hint: "Ej. 12 botellas sueltas" },
            { value: "PACK", label: "Por paquete", hint: "Ej. 2 paquetes de 6" },
          ]} />
        </div>

        {isPack && (
          <div className="sm:w-1/2">
            <label className="label" htmlFor="packSize">¿Cuántas piezas trae cada paquete?</label>
            <input className="input" id="packSize" name="packSize" type="number" min={2} value={packSize} onChange={(e) => setPackSize(e.target.value)} />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="freeUnits">{word} de regalo</label>
            <input className="input" id="freeUnits" name="freeUnits" type="number" min={0} value={free} onChange={(e) => setFree(e.target.value)} />
            <p className="mt-1 text-xs text-muted">Van por tu cuenta, el negocio no las paga.</p>
          </div>
          <div>
            <label className="label" htmlFor="consignmentUnits">{word} a consignación</label>
            <input className="input" id="consignmentUnits" name="consignmentUnits" type="number" min={0} value={consignment} onChange={(e) => setConsignment(e.target.value)} />
            <p className="mt-1 text-xs text-muted">El negocio las paga solo si las vende.</p>
          </div>
        </div>

        <div className="rounded-2xl bg-brand-700/15 p-4 text-brand-200">
          <p className="text-xs font-semibold tracking-wide text-brand-400 uppercase">Así lo verá el negocio</p>
          <p className="mt-1 font-bold">{sentence}</p>
        </div>

        <div>
          <label className="label" htmlFor="details">Detalles y condiciones (opcional)</label>
          <textarea className="input" id="details" name="details" rows={4} defaultValue={offer.details}
            placeholder="Cómo funciona la consignación, en cuánto tiempo llega, etc." />
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="active" defaultChecked={offer.active} />
          <span>Oferta activa (se muestra en tu link)</span>
        </label>
      </section>

      <section className="card space-y-4">
        <h2 className="text-lg font-bold">2. ¿A dónde envías?</h2>
        <Segmented name="coverage" value={coverage} onChange={setCoverage} options={[
          { value: "NATIONAL", label: "Toda la República", hint: "Los 32 estados" },
          { value: "STATES", label: "Algunos estados", hint: "Tú eliges cuáles" },
        ]} />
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

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-brand" disabled={pending}>{pending ? "Guardando..." : "Guardar y seguir"}</button>
        {message && <span className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{message}</span>}
      </div>
    </form>
  );
}
