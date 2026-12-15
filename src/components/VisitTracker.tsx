"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Avisa al servidor cada vez que alguien abre una página, para las estadísticas del dueño. */
export function VisitTracker() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    // De dónde llegó solo cuenta en la primera página; después es navegación dentro de Mu9.
    const ref = first.current ? document.referrer : "";
    first.current = false;
    const body = JSON.stringify({ path, ref });
    if (!navigator.sendBeacon?.("/api/visita", new Blob([body], { type: "application/json" }))) {
      fetch("/api/visita", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [path]);
  return null;
}
