"use client";

import { useState, useTransition } from "react";
import { resizeImage } from "@/lib/resize-image";
import { removeProductImage, uploadProductImage } from "@/app/panel/productos/actions";

/** Botones para subir, cambiar o quitar la foto de un producto ya creado. */
export function ProductImageEditor({ productId, hasImage }: { productId: string; hasImage: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className={`btn btn-sm cursor-pointer bg-white text-night hover:bg-white/90 ${pending ? "opacity-60" : ""}`}>
        {pending ? "Subiendo..." : hasImage ? "Cambiar foto" : "Subir foto"}
        <input type="file" accept="image/*" className="sr-only" disabled={pending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            start(async () => {
              const form = new FormData();
              form.set("image", await resizeImage(file));
              setError(await uploadProductImage(productId, form));
            });
          }} />
      </label>
      {hasImage && !pending && (
        <button type="button" className="text-sm font-semibold text-white/60 hover:text-white"
          onClick={() => start(() => removeProductImage(productId))}>
          Quitar
        </button>
      )}
      {error && <span className="text-sm text-red-300">{error}</span>}
    </div>
  );
}
