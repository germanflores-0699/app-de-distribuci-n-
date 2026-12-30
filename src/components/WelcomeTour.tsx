"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "./ui";
import { TOURS, type Kind, type Spot } from "./tour-slides";

/**
 * Intro de bienvenida, como las de las apps: la primera vez que alguien abre Mu9 ve diapositivas
 * grandes que le enseñan a usarla, con "Siguiente" y "Paso X de Y". Al final, en el panel, puede
 * pedir "Muéstrame los botones" y le resaltamos cada botón real de la pantalla.
 * Se puede saltar y volver a ver con el botón "?" del encabezado.
 */

const seenKey = (k: Kind) => `mu9-intro-visto-v2-${k}`;
const START_FLAG = "mu9-intro-iniciar";
export const TOUR_EVENT = "mu9:intro";

type Mode = { kind: "slides"; i: number } | { kind: "spots"; i: number } | null;

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const s = getComputedStyle(el);
  return s.visibility !== "hidden" && s.display !== "none";
}

function findTarget(spot: Spot): HTMLElement | null {
  for (const sel of spot.target) {
    const el = Array.from(document.querySelectorAll<HTMLElement>(sel)).find(visible);
    if (el) return (spot.closest ? el.closest<HTMLElement>(spot.closest) : null) ?? el;
  }
  return null;
}

export function WelcomeTour({ kind }: { kind: Kind }) {
  const tour = TOURS[kind];
  const path = usePathname();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);

  // Primera vez en la pantalla de la intro (o si la pidieron con el botón "?"). En la portada espera a
  // que se abra el telón y llegue la camioneta.
  useEffect(() => {
    if (path !== tour.route) return;
    const asked = sessionStorage.getItem(START_FLAG) === "1";
    if (asked || !localStorage.getItem(seenKey(kind))) {
      sessionStorage.removeItem(START_FLAG);
      const t = setTimeout(() => setMode({ kind: "slides", i: 0 }), asked ? 50 : path === "/" ? 3200 : 500);
      return () => clearTimeout(t);
    }
  }, [path, kind, tour.route]);

  useEffect(() => {
    const open = () => {
      if (path === tour.route) setMode({ kind: "slides", i: 0 });
      else {
        sessionStorage.setItem(START_FLAG, "1");
        router.push(tour.route);
      }
    };
    window.addEventListener(TOUR_EVENT, open);
    return () => window.removeEventListener(TOUR_EVENT, open);
  }, [path, router, tour.route]);

  // Sin scroll de fondo mientras se ven las diapositivas.
  useEffect(() => {
    if (mode?.kind !== "slides") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [mode?.kind]);

  const finish = useCallback(() => {
    localStorage.setItem(seenKey(kind), "1");
    setMode(null);
  }, [kind]);

  if (!mode) return null;
  if (mode.kind === "slides")
    return (
      <Slides
        kind={kind}
        i={mode.i}
        go={(i) => setMode({ kind: "slides", i })}
        finish={finish}
        showButtons={tour.spots.length > 0 ? () => setMode({ kind: "spots", i: 0 }) : null}
      />
    );
  return <Spots spots={tour.spots} i={mode.i} go={(i) => setMode({ kind: "spots", i })} finish={finish} />;
}

/* ---------- Diapositivas grandes ---------- */

function Slides({ kind, i, go, finish, showButtons }: {
  kind: Kind; i: number; go: (i: number) => void; finish: () => void; showButtons: (() => void) | null;
}) {
  const slides = TOURS[kind].slides;
  const s = slides[i];
  const last = i === slides.length - 1;
  const next = useCallback(() => (last ? finish() : go(i + 1)), [last, finish, go, i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft" && i > 0) go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish, next, go, i]);

  return (
    <div className="fixed inset-0 z-[3000] flex items-stretch justify-center bg-[rgba(3,4,6,0.85)] backdrop-blur-sm md:items-center md:p-6"
      role="dialog" aria-modal="true" aria-label={`Cómo usar Mu9, paso ${i + 1} de ${slides.length}`}>
      <div className="flex w-full max-w-5xl flex-col overflow-hidden bg-surface text-ink ring-1 ring-white/10 md:grid md:h-[min(40rem,90vh)] md:grid-cols-[1.05fr_1fr] md:rounded-[2rem] md:shadow-lift">
        {/* Dibujo */}
        <div className="relative flex h-[37vh] shrink-0 items-center justify-center overflow-hidden bg-night px-6 pt-12 pb-2 text-white md:h-auto md:p-10">
          <div className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-brand-700/50 blur-3xl" />
          <div className="absolute -right-16 -bottom-24 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
          <button onClick={finish} className="absolute top-4 right-4 z-10 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/15 hover:bg-white/20 md:hidden">
            Saltar
          </button>
          <div key={i} className="relative flex h-full w-full origin-center animate-[tourIn_.35s_ease-out] items-center justify-center scale-[0.8] md:scale-125">{s.art}</div>
        </div>

        {/* Texto y botones */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:gap-5 md:p-10">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-brand-700/20 px-3 py-1 text-sm font-bold text-brand-200">Paso {i + 1} de {slides.length}</span>
            <button onClick={finish} className="ml-auto hidden text-sm font-semibold text-muted hover:text-ink md:block">Saltar intro</button>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-sky-accent transition-all duration-300" style={{ width: `${((i + 1) / slides.length) * 100}%` }} />
          </div>
          <div key={i} className="min-h-0 flex-1 animate-[tourIn_.35s_ease-out] space-y-4 overflow-y-auto">
            <h2 className="text-[1.75rem] leading-tight font-extrabold tracking-tight md:text-4xl">{s.title}</h2>
            <p className="text-base text-muted md:text-lg">{s.text}</p>
            {s.how && (
              <ol className="space-y-2">
                {s.how.map((h, n) => (
                  <li key={h} className="flex items-center gap-3 text-base font-semibold">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm text-white">{n + 1}</span>
                    {h}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="flex items-center gap-3">
            {i > 0 && (
              <button onClick={() => go(i - 1)} className="btn-secondary px-5 py-4 text-base" aria-label="Anterior">
                <Icon name="back" className="h-5 w-5" /> <span className="hidden sm:inline">Anterior</span>
              </button>
            )}
            {last && showButtons ? (
              <>
                <button onClick={finish} className="btn-secondary flex-1 py-4 text-base">Listo</button>
                <button onClick={showButtons} className="btn-brand flex-[1.4] whitespace-nowrap py-4 text-base"><span className="sm:hidden">Ver botones</span><span className="hidden sm:inline">Muéstrame los botones</span> <Icon name="arrow" className="h-5 w-5" /></button>
              </>
            ) : (
              <button onClick={next} className="btn-brand flex-1 py-4 text-lg">
                {last ? "Empezar" : "Siguiente"} <Icon name="arrow" className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Resaltar los botones reales ---------- */

function Spots({ spots, i, go, finish }: { spots: Spot[]; i: number; go: (i: number) => void; finish: () => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vw, setVw] = useState({ w: 0, h: 0 });
  const spot = spots[i];
  const last = i === spots.length - 1;

  const measure = useCallback(() => {
    setVw({ w: window.innerWidth, h: window.innerHeight });
    const el = findTarget(spot);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [spot]);

  useLayoutEffect(() => {
    const el = findTarget(spot);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight - 280) el.scrollIntoView({ block: "center" });
    }
    measure();
  }, [spot, measure]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") {
        if (last) finish();
        else go(i + 1);
      }
      if (e.key === "ArrowLeft" && i > 0) go(i - 1);
    };
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [measure, finish, go, i, last]);

  const pad = 10;
  const cardW = Math.min(420, vw.w - 24);
  let cardStyle: React.CSSProperties = { width: cardW, left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - cardW / 2, vw.w - cardW - 12));
    const below = vw.h - rect.bottom;
    cardStyle = below > 280 || below > rect.top
      ? { width: cardW, left, top: rect.bottom + pad + 14 }
      : { width: cardW, left, bottom: vw.h - rect.top + pad + 14 };
  }

  return (
    <div className="fixed inset-0 z-[3000]" role="dialog" aria-modal="true" aria-label={`Botones de Mu9, ${i + 1} de ${spots.length}`}>
      {rect ? (
        <div className="pointer-events-none fixed rounded-2xl ring-4 ring-sky-accent transition-all duration-300"
          style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(3, 4, 6, 0.8)" }} />
      ) : (
        <div className="fixed inset-0 bg-[rgba(3,4,6,0.85)]" />
      )}
      <div className="fixed rounded-3xl bg-surface p-6 text-ink shadow-lift ring-1 ring-white/10" style={cardStyle}>
        <span className="rounded-full bg-brand-700/20 px-3 py-1 text-sm font-bold text-brand-200">Botón {i + 1} de {spots.length}</span>
        <p className="mt-3 text-2xl leading-tight font-extrabold tracking-tight">{spot.title}</p>
        <p className="mt-1 text-base text-muted">{spot.text}</p>
        <div className="mt-5 flex items-center gap-2">
          <button onClick={finish} className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:text-ink">Cerrar</button>
          {i > 0 && (
            <button onClick={() => go(i - 1)} className="btn-secondary ml-auto px-4 py-3" aria-label="Anterior"><Icon name="back" className="h-5 w-5" /></button>
          )}
          <button onClick={() => (last ? finish() : go(i + 1))} className={`btn-brand px-6 py-3 text-base ${i > 0 ? "" : "ml-auto"}`}>
            {last ? "Listo" : "Siguiente"} <Icon name="arrow" className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** Botón "?" para volver a ver la intro. */
export function TourButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))}
      className="flex h-9 w-9 items-center justify-center rounded-full text-muted ring-1 ring-line hover:text-ink hover:shadow-soft"
      aria-label="Cómo usar Mu9"
      title="Cómo usar Mu9"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14" />
        <path d="M12 17.2v.1" />
      </svg>
    </button>
  );
}
