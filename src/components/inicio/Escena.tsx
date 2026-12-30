"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Sección que se mueve con el scroll. Pone en `--p` cuánto se ha recorrido (0 a 1) y el CSS hace lo
 * demás. "fija": mientras el contenido está pegado a la pantalla. "paso": desde que asoma por abajo
 * hasta que su final llega al centro. Un hijo con data-riel se desliza de lado lo que le sobra de ancho.
 */
export function Escena({ modo = "fija", className = "", style, children, onAvance }: {
  modo?: "fija" | "paso"; className?: string; style?: CSSProperties; children: ReactNode; onAvance?: (p: number) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const avance = useRef(onAvance);
  useEffect(() => { avance.current = onAvance; });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let actual = -1;
    let raf = 0;
    const meta = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = modo === "fija" ? -r.top / Math.max(1, r.height - vh) : (vh * 0.85 - r.top) / Math.max(1, r.height + vh * 0.35);
      return Math.min(1, Math.max(0, p));
    };
    const pintar = () => {
      const m = meta();
      // Suaviza el paso de la rueda del ratón; la primera vez se coloca directo.
      actual = actual < 0 || quieto || Math.abs(m - actual) < 0.0004 ? m : actual + (m - actual) * 0.16;
      el.style.setProperty("--p", actual.toFixed(4));
      avance.current?.(actual);
      raf = actual === m ? 0 : requestAnimationFrame(pintar);
    };
    const mover = () => { if (!raf) raf = requestAnimationFrame(pintar); };
    const medir = () => {
      const riel = el.querySelector<HTMLElement>("[data-riel]");
      if (riel) el.style.setProperty("--sobra", `${Math.max(0, riel.scrollWidth - document.documentElement.clientWidth)}px`);
      mover();
    };
    medir();
    window.addEventListener("scroll", mover, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", mover);
      window.removeEventListener("resize", medir);
    };
  }, [modo]);

  return <section ref={ref} className={className} style={style}>{children}</section>;
}
