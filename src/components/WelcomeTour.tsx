"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "./ui";

/**
 * Recorrido de bienvenida: la primera vez que alguien abre Mu9 le explicamos, en pocos pasos,
 * para qué sirve cada botón. Resalta el botón real de la pantalla (si está) y si no lo encuentra
 * muestra el paso al centro. Se puede saltar y volver a ver con el botón "?" del encabezado.
 */

type Kind = "VISITOR" | "BRAND" | "SHOP";

type Step = {
  icon: string;
  title: string;
  text: string;
  /** Selectores del botón a resaltar; se usa el primero que esté visible. */
  target?: string[];
  /** Si se da, se resalta el contenedor más cercano del botón encontrado. */
  closest?: string;
};

const TOURS: Record<Kind, { route: string; steps: Step[] }> = {
  VISITOR: {
    route: "/",
    steps: [
      { icon: "truck", title: "Bienvenido a Mu9", text: "Aquí las marcas nuevas encuentran negocios dónde vender en todo México." },
      { icon: "store", title: "Mercado", text: "Explora marcas y productos por categoría.", target: ['nav a[href="/mercado"]', 'a[href="/mercado"]'] },
      { icon: "plus", title: "Registra tu marca", text: "Sube tu producto y te decimos qué negocios encajan.", target: ['a[href="/registro/marcas"]'] },
    ],
  },
  BRAND: {
    route: "/panel",
    steps: [
      { icon: "truck", title: "Este es tu panel", text: "Te enseñamos para qué sirve cada botón. Son 5 pasos." },
      { icon: "plus", title: "Subir producto", text: "Lo acomodamos en su categoría y te mostramos dónde encaja.", target: ['a[href="/panel/productos/nuevo"]'] },
      { icon: "search", title: "Encontrar comercios", text: "Negocios reales de todo México. Escríbeles por WhatsApp, correo o redes.", target: ['a[href="/panel/prospectos"]'] },
      { icon: "link", title: "Tu link de prueba", text: "Compártelo. Los negocios se registran ahí y te piden la prueba.", target: ['a[href^="https://wa.me/"]'], closest: ".rounded-3xl" },
      { icon: "chart", title: "Pruebas y desempeño", text: "Aprueba las pruebas que te piden y ve quién vuelve a pedir.", target: ['a[href="/panel/desempeno"]', 'a[href="/panel/pruebas"]'] },
    ],
  },
  SHOP: {
    route: "/panel",
    steps: [
      { icon: "store", title: "Bienvenido a Mu9", text: "Aquí pides pruebas de marcas nuevas para tu negocio." },
      { icon: "gift", title: "Pedir prueba", text: "Elige una marca y pide tu prueba con un toque.", target: ['main a[href^="/registro/"]'] },
      { icon: "store", title: "Mercado", text: "Descubre más marcas por categoría.", target: ['nav a[href="/mercado"]', 'a[href="/mercado"]'] },
      { icon: "chart", title: "Tus pruebas", text: "Cuando te llegue, anota cuánto vendiste y vuelve a pedir desde tu panel." },
    ],
  },
};

const seenKey = (k: Kind) => `mu9-intro-visto-v1-${k}`;
const START_FLAG = "mu9-intro-iniciar";
export const TOUR_EVENT = "mu9:intro";

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const s = getComputedStyle(el);
  return s.visibility !== "hidden" && s.display !== "none";
}

function findTarget(step: Step): HTMLElement | null {
  for (const sel of step.target ?? []) {
    const el = Array.from(document.querySelectorAll<HTMLElement>(sel)).find(visible);
    if (el) return (step.closest ? el.closest<HTMLElement>(step.closest) : null) ?? el;
  }
  return null;
}

export function WelcomeTour({ kind }: { kind: Kind }) {
  const tour = TOURS[kind];
  const path = usePathname();
  const router = useRouter();
  const [i, setI] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vw, setVw] = useState({ w: 0, h: 0 });

  // Primera vez en la pantalla del recorrido (o si lo pidieron con el botón "?").
  useEffect(() => {
    if (path !== tour.route) return;
    const asked = sessionStorage.getItem(START_FLAG) === "1";
    if (asked || !localStorage.getItem(seenKey(kind))) {
      sessionStorage.removeItem(START_FLAG);
      const t = setTimeout(() => setI(0), asked ? 50 : 600);
      return () => clearTimeout(t);
    }
  }, [path, kind, tour.route]);

  // Botón "?" del encabezado.
  useEffect(() => {
    const open = () => {
      if (path === tour.route) setI(0);
      else {
        sessionStorage.setItem(START_FLAG, "1");
        router.push(tour.route);
      }
    };
    window.addEventListener(TOUR_EVENT, open);
    return () => window.removeEventListener(TOUR_EVENT, open);
  }, [path, router, tour.route]);

  const finish = useCallback(() => {
    localStorage.setItem(seenKey(kind), "1");
    setI(null);
    setRect(null);
  }, [kind]);

  const measure = useCallback(() => {
    setVw({ w: window.innerWidth, h: window.innerHeight });
    if (i === null) return;
    const el = findTarget(tour.steps[i]);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [i, tour.steps]);

  // Lleva el botón a la vista y lo mide.
  useLayoutEffect(() => {
    if (i === null) return;
    const el = findTarget(tour.steps[i]);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight - 220) el.scrollIntoView({ block: "center" });
    }
    measure();
  }, [i, tour.steps, measure]);

  useEffect(() => {
    if (i === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setI((n) => (n !== null && n < tour.steps.length - 1 ? n + 1 : n));
      if (e.key === "ArrowLeft") setI((n) => (n ? n - 1 : n));
    };
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [i, measure, finish, tour.steps.length]);

  if (i === null) return null;
  const step = tour.steps[i];
  const last = i === tour.steps.length - 1;

  // Posición de la tarjeta: debajo del botón si cabe, si no arriba; sin botón, al centro.
  const pad = 8;
  const cardW = Math.min(340, vw.w - 32);
  let cardStyle: React.CSSProperties = { width: cardW, left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const left = Math.max(16, Math.min(rect.left + rect.width / 2 - cardW / 2, vw.w - cardW - 16));
    const below = vw.h - rect.bottom;
    cardStyle = below > 230 || below > rect.top
      ? { width: cardW, left, top: rect.bottom + pad + 12 }
      : { width: cardW, left, bottom: vw.h - rect.top + pad + 12 };
  }

  return (
    <div className="fixed inset-0 z-[3000]" role="dialog" aria-modal="true" aria-label={`Intro de Mu9, paso ${i + 1} de ${tour.steps.length}`}>
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-2xl ring-2 ring-sky-accent transition-all duration-300"
          style={{
            left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(3, 4, 6, 0.78)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-[rgba(3,4,6,0.82)]" />
      )}

      <div className="fixed rounded-3xl bg-surface p-5 text-ink shadow-lift ring-1 ring-white/10" style={cardStyle}>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white">
            <Icon name={step.icon} className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg leading-tight font-extrabold tracking-tight">{step.title}</p>
            <p className="mt-1 text-sm text-muted">{step.text}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center gap-2">
          <div className="flex gap-1.5" aria-hidden>
            {tour.steps.map((_, n) => (
              <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-sky-accent" : "w-1.5 bg-line"}`} />
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            {!last && (
              <button onClick={finish} className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:text-ink">Saltar</button>
            )}
            {i > 0 && (
              <button onClick={() => setI(i - 1)} className="btn-secondary btn-sm" aria-label="Atrás">
                <Icon name="back" className="h-4 w-4" />
              </button>
            )}
            <button onClick={() => (last ? finish() : setI(i + 1))} className="btn-brand btn-sm">
              {last ? "Listo" : i === 0 ? "Empezar" : "Siguiente"}
            </button>
          </div>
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
      aria-label="Ver intro de la app"
      title="Ver intro"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14" />
        <path d="M12 17.2v.1" />
      </svg>
    </button>
  );
}
