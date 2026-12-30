"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { Icon } from "@/components/ui";
import { Escena } from "./Escena";

/** Hoja de cuadros de la camioneta en 3D: cada columna gira las ruedas 10° y cada fila gira la cámara. */
const HOJA = { src: "/inicio/camioneta.webp", col: 6, fil: 6, w: 640, h: 452 };
/** Kilómetros aproximados por carretera de Torreón a la Ciudad de México. */
const KM = 1000;

/**
 * Portada: la camioneta de Mu9 entra a la carretera al amanecer y cruza la pantalla conforme bajas.
 */
export function Portada({ places }: { places: number }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const frase = useRef<HTMLDivElement>(null);
  const km = useRef<HTMLSpanElement>(null);
  const estado = useRef({ p: 0, entrada: 0, hoja: null as HTMLImageElement | null });

  const pintar = useCallback(() => {
    const c = lienzo.current;
    const { p, entrada, hoja } = estado.current;
    if (!c || !hoja) return;
    // x: centro de la camioneta como fracción del ancho de la pantalla.
    const parada = window.innerWidth < 768 ? 0.42 : 0.68;
    const x = -0.35 + entrada * (parada + 0.35) + p * ((window.innerWidth < 768 ? 1.4 : 1.22) - parada);
    c.style.transform = `translate3d(calc(${(x * 100).toFixed(2)}vw - 50%), 0, 0)`;
    const recorrido = (x * window.innerWidth) / Math.max(1, c.clientWidth);
    const col = ((Math.floor(recorrido * 60) % HOJA.col) + HOJA.col) % HOJA.col;
    const fil = Math.min(HOJA.fil - 1, Math.floor(p * HOJA.fil));
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, HOJA.w, HOJA.h);
      // Sombra en el asfalto.
      ctx.save();
      ctx.translate(HOJA.w * 0.5, HOJA.h * 0.9);
      ctx.scale(1, 0.13);
      const sombra = ctx.createRadialGradient(0, 0, 60, 0, 0, 300);
      sombra.addColorStop(0, "rgb(0 0 0 / 0.85)");
      sombra.addColorStop(1, "rgb(0 0 0 / 0)");
      ctx.fillStyle = sombra;
      ctx.fillRect(-320, -320, 640, 640);
      ctx.restore();
      // Las ruedas giran hacia adelante: las columnas van en sentido contrario al dibujo.
      ctx.drawImage(hoja, (HOJA.col - 1 - col) * HOJA.w, fil * HOJA.h, HOJA.w, HOJA.h, 0, 0, HOJA.w, HOJA.h);
    }
    if (km.current) km.current.textContent = Math.round(p * KM).toLocaleString("es-MX");
  }, []);

  useEffect(() => {
    const img = new window.Image();
    let raf = 0;
    img.onload = () => {
      estado.current.hoja = img;
      const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const t0 = performance.now() + 700;
      const llegar = (t: number) => {
        const k = quieto ? 1 : Math.min(1, Math.max(0, (t - t0) / 2200));
        estado.current.entrada = 1 - Math.pow(1 - k, 3);
        pintar();
        if (k < 1) raf = requestAnimationFrame(llegar);
      };
      raf = requestAnimationFrame(llegar);
    };
    img.src = HOJA.src;
    window.addEventListener("resize", pintar);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", pintar); };
  }, [pintar]);

  return (
    <Escena className="mu9-portada relative h-[260vh] bg-night text-white" onAvance={(p) => { estado.current.p = p; if (frase.current) frase.current.inert = p > 0.3; pintar(); }}>
      <div className="mu9-fijo sticky top-0 h-svh overflow-hidden">
        <div className="mu9-portada-foto absolute inset-0">
          <Image src="/inicio/carretera.jpg" alt="" fill priority sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="object-cover object-[60%_100%]" />
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(8_9_11/0.72),rgb(8_9_11/0.28)_45%,transparent_62%,rgb(8_9_11/0.55))]" />

        <div className="mu9-camioneta absolute left-0">
          <canvas ref={lienzo} width={HOJA.w} height={HOJA.h} className="relative block w-full will-change-transform" role="img" aria-label="Camioneta de Mu9 con una caja en la carretera" />
        </div>

        <div ref={frase} className="mu9-frase-1 absolute inset-x-0 top-[15svh] px-5 md:top-[17svh] md:px-12">
          <h1 className="display text-[clamp(3rem,min(8.2vw,14svh),8.5rem)] leading-[0.95]">
            Mueve tu producto<br /><em className="text-[#FFC25C]">a todo México.</em>
          </h1>
          <div className="mt-7 flex flex-wrap gap-3 md:mt-9">
            <Link href="/registro/marcas" className="btn">Registra tu marca <Icon name="arrow" className="h-4 w-4" /></Link>
            <Link href="/mercado" className="btn bg-night/40 text-white ring-1 ring-white/40 backdrop-blur hover:bg-night/70">Tengo un negocio</Link>
          </div>
        </div>
        <p className="mu9-frase-2 display absolute inset-x-0 top-[17svh] px-5 text-[clamp(2.75rem,min(7vw,12svh),7rem)] leading-[0.98] md:px-12 md:text-right">
          Nosotros te<br />decimos <em className="text-[#FFC25C]">dónde.</em>
        </p>

        <div className="absolute inset-x-0 bottom-[84px] flex items-center gap-4 px-5 text-xs font-medium text-white/80 md:bottom-12 md:px-12 md:text-sm">
          <span>Torreón</span>
          <span className="relative h-px flex-1 bg-white/25"><span className="mu9-tramo absolute inset-0 bg-[#FFC25C]" /></span>
          <span className="tabular-nums"><span ref={km}>0</span> km</span>
          <span className="hidden sm:inline">Ciudad de México</span>
          {places >= 500 && <span className="hidden border-l border-white/25 pl-4 md:inline">{places.toLocaleString("es-MX")} negocios en el directorio</span>}
        </div>
      </div>
    </Escena>
  );
}
