"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { importFromDenue } from "./actions";

/**
 * Si cerca de la persona hay pocos comercios en Mu9, los trae solos del INEGI
 * (una vez por estado y tipo en cada visita) para que nunca se quede sin opciones.
 */
export function AutoImport({ state, types, where }: { state: string; types: string[]; where: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const key = `mu9-auto-${state}-${types.join(",")}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    setMsg(`Buscando en el INEGI comercios ${where}...`);
    const form = new FormData();
    form.set("estado", state);
    form.set("tipos", types.join(","));
    importFromDenue(null, form)
      .then((m) => {
        setMsg(m);
        router.refresh();
      })
      .catch(() => setMsg("No se pudo consultar al INEGI. Intenta con el botón Traer del INEGI."));
  }, [state, types, where, router]);
  if (!msg) return null;
  return <p className="rounded-2xl bg-brand-700/20 px-4 py-3 text-sm font-semibold text-brand-200" role="status">{msg}</p>;
}
