"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, LogoMark } from "@/components/ui";

const PASOS = [
  { icon: "plus", t: "Sube", d: "tu producto" },
  { icon: "pin", t: "Encuentra", d: "dónde encaja" },
  { icon: "store", t: "Vende", d: "en todo México" },
];

/**
 * Portada: frase corta y tres pasos. La camioneta de Mu9 recorre los pasos: recoge la caja en el
 * primero y la entrega en el último. El viaje está en globals.css (.mu9-route).
 */
export function HeroPasos({ places }: { places: number }) {
  const [paused, setPaused] = useState(false);
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-night text-white ring-1 ring-white/[0.07]">
      <div className="grid gap-6 p-6 pb-10 md:grid-cols-[1.5fr_1fr] md:items-end md:gap-10 md:p-14 md:pb-14">
        <h1 className="text-[2.9rem] leading-[1] font-extrabold tracking-[-0.035em] md:text-[5.25rem]">
          Mueve tu<br />producto.
        </h1>
        <div className="space-y-6 md:pb-2">
          <p className="text-lg text-white/70 md:text-xl">
            Nosotros te decimos dónde.
            {/* Con pocos negocios en el directorio el número no dice nada. */}
            {places >= 500 && <> <span className="font-semibold text-white">{places.toLocaleString("es-MX")}</span> negocios en todo México.</>}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/registro/marcas" className="btn-brand">Registra tu marca <Icon name="arrow" className="h-4 w-4" /></Link>
            <Link href="/mercado" className="btn bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20">Tengo un negocio</Link>
          </div>
        </div>
      </div>

      <div className={`mu9-route relative border-t border-white/[0.07] bg-[#0c0e12] [--truck:84px] md:[--truck:150px] [--r1:808deg] [--r2:1681deg] [--r3:2554deg] [--r4:3300deg] md:[--r1:1130deg] md:[--r2:2660deg] md:[--r3:4190deg] md:[--r4:5500deg] ${paused ? "mu9-paused" : ""}`}>
        <ol className="grid grid-cols-3">
          {PASOS.map((p, i) => (
            <li key={p.t} className="relative flex flex-col items-center gap-3 px-2 pt-7 pb-4 text-center md:pt-10">
              <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.07] text-white/70 md:h-14 md:w-14">
                <span className={`mu9-stop mu9-stop-${i + 1} absolute inset-0 flex items-center justify-center rounded-2xl text-white ${i === 2 ? "bg-[#FFB020] !text-night" : "bg-brand-700"}`}>
                  <Icon name={p.icon} className="h-6 w-6 md:h-7 md:w-7" />
                </span>
                <Icon name={p.icon} className="h-6 w-6 md:h-7 md:w-7" />
              </span>
              <span>
                <span className="block text-base font-extrabold tracking-tight md:text-2xl">{p.t}</span>
                <span className="block text-xs text-white/60 md:text-base">{p.d}</span>
              </span>
            </li>
          ))}
        </ol>
        {/* Carretera */}
        <div className="relative h-28 overflow-hidden md:h-52" aria-hidden>
          <div className="absolute inset-x-0 bottom-9 h-px bg-white/20 md:bottom-12" />
          <div className="mu9-route-done absolute inset-x-0 bottom-9 h-[3px] bg-[#3D86FF] md:bottom-12" />
          {PASOS.map((p, i) => (
            <span key={p.t} className="absolute bottom-9 h-3 w-3 -translate-x-1/2 translate-y-[5px] rounded-full border-2 border-white/50 bg-[#0c0e12] md:bottom-12"
              style={{ left: `${(i * 2 + 1) * 16.667}%` }} />
          ))}
          <div className="absolute inset-x-0 bottom-9 md:bottom-12">
            <div className="mu9-route-truck"><LogoMark spokes className="block h-auto w-full text-white" /></div>
          </div>
          <div className="mu9-road-dash absolute inset-x-0 bottom-4 h-[3px] opacity-30 md:bottom-5" />
        </div>
      </div>
      <button type="button" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Reanudar animación" : "Pausar animación"}
        className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white motion-reduce:hidden">
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
          {paused ? <path d="M8 5v14l11-7Z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
        </svg>
      </button>
    </section>
  );
}
