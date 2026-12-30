"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/** Encabezado: transparente sobre la foto de la portada y con fondo en cuanto se baja o en otra página. */
export function HeaderShell({ children }: { children: ReactNode }) {
  const inicio = usePathname() === "/";
  const [arriba, setArriba] = useState(true);
  useEffect(() => {
    const ver = () => setArriba(window.scrollY < 40);
    ver();
    window.addEventListener("scroll", ver, { passive: true });
    return () => window.removeEventListener("scroll", ver);
  }, []);
  const claro = inicio && arriba;
  return (
    <header className={`top-0 z-[1000] w-full border-b text-ink transition-colors duration-300 ${inicio ? "fixed" : "sticky"} ${claro ? "border-transparent" : "border-line bg-canvas/90 backdrop-blur"}`}>
      {children}
    </header>
  );
}
