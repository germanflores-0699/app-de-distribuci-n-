"use client";

import { useRef, useState } from "react";
import { resizeImage } from "@/lib/resize-image";
import { Icon } from "@/components/ui";

/** Campo de foto para un formulario: reduce la imagen en el navegador y muestra la vista previa. */
export function ImagePicker({ name = "image" }: { name?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <label className="group flex cursor-pointer items-center gap-4 rounded-3xl bg-canvas p-3 ring-1 ring-line transition hover:ring-brand-500">
      <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <Icon name="plus" className="h-8 w-8 text-muted" />
        )}
      </span>
      <span>
        <span className="block font-bold">{busy ? "Preparando foto..." : preview ? "Cambiar foto" : "Sube la foto de tu producto"}</span>
        <span className="block text-sm text-muted">JPG o PNG. Es lo primero que ven los negocios.</span>
      </span>
      <input ref={input} type="file" name={name} accept="image/*" className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            const small = await resizeImage(file);
            const dt = new DataTransfer();
            dt.items.add(small);
            e.target.files = dt.files;
            setPreview(URL.createObjectURL(small));
          } finally {
            setBusy(false);
          }
        }} />
    </label>
  );
}
