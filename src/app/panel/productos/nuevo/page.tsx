"use client";

import { useActionState } from "react";
import { createProduct } from "../actions";
import { ImagePicker } from "@/components/ImagePicker";

export default function NewProduct() {
  const [error, action, pending] = useActionState(createProduct, null);
  return (
    <form action={action} className="card mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Sube tu producto</h1>
      <p className="text-muted">Lo acomodamos en su categoría y te mostramos dónde venderlo.</p>
      <ImagePicker />
      <div>
        <label className="label" htmlFor="name">Nombre del producto</label>
        <input className="input" id="name" name="name" required placeholder="Ej. Agua con electrolitos sabor limón" />
      </div>
      <div>
        <label className="label" htmlFor="description">Descripción</label>
        <textarea className="input" id="description" name="description" rows={4} required
          placeholder="Qué es, de qué está hecho, para quién es." />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="tags">Etiquetas (separadas por coma)</label>
          <input className="input" id="tags" name="tags" placeholder="sin azúcar, vegano" />
        </div>
        <div>
          <label className="label" htmlFor="price">Precio al comercio (MXN)</label>
          <input className="input" id="price" name="price" type="number" step="0.01" min="0" />
        </div>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Categorizando..." : "Guardar y categorizar"}</button>
    </form>
  );
}
