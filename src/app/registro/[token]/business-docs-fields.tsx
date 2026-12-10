"use client";

import { useState } from "react";
import { resizeImage } from "@/lib/resize-image";
import { CFDI_USES, FILE_KINDS, PERSON_TYPES, PHOTO_KINDS, TAX_REGIMES } from "@/lib/fiscal";

/** Foto que se reduce en el navegador antes de subirla (las del celular pesan mucho). */
function PhotoInput({ kind }: { kind: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const info = FILE_KINDS[kind];
  return (
    <label className="block cursor-pointer space-y-1.5">
      <span className="label">{info.label}</span>
      <span className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-canvas text-center text-sm text-muted ring-1 ring-line hover:ring-brand-500">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="px-3">{busy ? "Preparando..." : `Toca para subir · ${info.hint}`}</span>}
      </span>
      <input type="file" name={`file_${kind}`} accept="image/*" className="sr-only" required
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            const small = await resizeImage(file);
            const dt = new DataTransfer();
            dt.items.add(small);
            input.files = dt.files;
            setPreview(URL.createObjectURL(small));
          } catch {
            setPreview(URL.createObjectURL(file)); // si no se pudo reducir, se manda la original
          } finally {
            setBusy(false);
          }
        }} />
    </label>
  );
}

/** Datos fiscales (SAT), constancia y fotos del negocio, como el formulario de LYTO. */
export function BusinessDocsFields({ fiscal, photos, brand }: { fiscal: boolean; photos: boolean; brand: string }) {
  const [personType, setPersonType] = useState("");
  if (!fiscal && !photos) return null;
  return (
    <>
      {fiscal && (
        <fieldset className="space-y-4 rounded-2xl bg-canvas/50 p-4 ring-1 ring-line">
          <legend className="px-1 font-bold">Datos fiscales (SAT)</legend>
          <p className="text-sm text-muted">{brand} los necesita para facturarte. Deben coincidir con tu Constancia de Situación Fiscal.</p>
          <div>
            <label className="label" htmlFor="personType">Tipo de persona</label>
            <select className="input" id="personType" name="personType" value={personType} onChange={(e) => setPersonType(e.target.value)} required>
              <option value="" disabled>Selecciona el tipo de persona</option>
              {Object.entries(PERSON_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="rfc">RFC</label>
              <input className="input uppercase" id="rfc" name="rfc" maxLength={13} required autoCapitalize="characters" />
            </div>
            <div>
              <label className="label" htmlFor="taxPostalCode">Código postal fiscal</label>
              <input className="input" id="taxPostalCode" name="taxPostalCode" inputMode="numeric" pattern="\d{5}" maxLength={5} required />
              <span className="mt-1 block text-xs text-muted">El de tu domicilio fiscal (puede ser distinto al de envío).</span>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="legalName">Razón social</label>
            <input className="input uppercase" id="legalName" name="legalName" required />
            <span className="mt-1 block text-xs text-muted">Sin el tipo de sociedad (sin S.A. de C.V., S. de R.L., etc.).</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="taxRegime">Régimen fiscal</label>
              <select className="input" id="taxRegime" name="taxRegime" required disabled={!personType} defaultValue="">
                <option value="" disabled>{personType ? "Elige tu régimen" : "Primero el tipo de persona"}</option>
                {(TAX_REGIMES[personType] ?? []).map(([c, l]) => <option key={c} value={c}>{c} · {l}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="cfdiUse">Uso de CFDI</label>
              <select className="input" id="cfdiUse" name="cfdiUse" required defaultValue="G01">
                {CFDI_USES.map(([c, l]) => <option key={c} value={c}>{c} · {l}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="file_CSF">{FILE_KINDS.CSF.label}</label>
            <input className="input file:mr-3 file:rounded-full file:border-0 file:bg-surface file:px-3 file:py-1 file:text-ink" id="file_CSF" name="file_CSF" type="file" accept="application/pdf" required />
            <span className="mt-1 block text-xs text-muted">{FILE_KINDS.CSF.hint}</span>
          </div>
        </fieldset>
      )}
      {photos && (
        <fieldset className="space-y-3 rounded-2xl bg-canvas/50 p-4 ring-1 ring-line">
          <legend className="px-1 font-bold">Fotos del negocio</legend>
          <p className="text-sm text-muted">Fotos claras para que {brand} conozca tu negocio. Se reducen solas antes de enviarse.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {PHOTO_KINDS.map((k) => <PhotoInput key={k} kind={k} />)}
          </div>
        </fieldset>
      )}
    </>
  );
}
