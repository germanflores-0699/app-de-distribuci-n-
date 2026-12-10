"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";

/**
 * "Usar mi ubicación": pide al celular o computadora dónde está la persona y muestra
 * los comercios alrededor. Con auto, lo pide solo al abrir la pantalla (una vez por visita).
 */
export function LocateMe({ keep, auto, active }: { keep: Record<string, string>; auto: boolean; active: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "asking" | "error">("idle");

  const locate = () => {
    if (!("geolocation" in navigator)) return setState("error");
    setState("asking");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const q = new URLSearchParams({ ...keep, lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) });
        q.delete("estado");
        q.delete("buscar");
        q.delete("ciudad");
        q.delete("p");
        router.push(`?${q}`);
        setState("idle");
      },
      () => setState("error"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  };

  useEffect(() => {
    if (!auto || sessionStorage.getItem("mu9-ubicacion-pedida")) return;
    sessionStorage.setItem("mu9-ubicacion-pedida", "1");
    locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={locate} disabled={state === "asking"}
        className={`btn btn-sm ${active ? "bg-white text-night hover:bg-white/90" : "bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20"}`}>
        <Icon name="pin" className="h-4 w-4" />
        {state === "asking" ? "Buscando dónde estás..." : active ? "Actualizar mi ubicación" : "Usar mi ubicación"}
      </button>
      {state === "error" && (
        <span className="text-xs text-white/70">No pudimos ver tu ubicación. Dale permiso en tu navegador o elige el estado abajo.</span>
      )}
    </div>
  );
}
