import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar, CategoryArt, Icon, LogoMark, ScoreRing } from "./ui";

/** Contenido de la intro: diapositivas grandes con un dibujo de la pantalla real y qué tocar. */

export type Kind = "VISITOR" | "BRAND" | "SHOP";

export type Slide = {
  title: string;
  text: string;
  /** Qué tocar, en pasos cortos. */
  how?: string[];
  art: ReactNode;
};

export type Spot = { title: string; text: string; target: string[]; closest?: string };

/* ---------- Piezas de los dibujos ---------- */

function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[17rem] rounded-[2rem] bg-surface p-3 shadow-lift ring-1 ring-white/10">
      {children}
    </div>
  );
}

function FakeButton({ icon, label, tone = "brand" }: { icon?: string; label: string; tone?: "brand" | "light" | "green" | "ghost" }) {
  const cls = {
    brand: "bg-brand-700 text-white",
    light: "bg-white text-night",
    green: "bg-[#25D366] text-white",
    ghost: "bg-white/10 text-white ring-1 ring-white/20",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold ${cls}`}>
      {icon && <Icon name={icon} className="h-4 w-4" />} {label}
    </span>
  );
}

function Tap() {
  return (
    <span className="pointer-events-none absolute -right-3 -bottom-3 flex h-9 w-9 items-center justify-center">
      <span className="absolute h-9 w-9 animate-ping rounded-full bg-sky-accent/50" />
      <span className="relative h-4 w-4 rounded-full bg-sky-accent ring-4 ring-sky-accent/30" />
    </span>
  );
}

function Tapped({ children }: { children: ReactNode }) {
  return <span className="relative inline-flex">{children}<Tap /></span>;
}

const SHOPS = [
  { name: "Healthy market", city: "Roma Norte, CDMX", score: 92 },
  { name: "Café de especialidad", city: "Torreón, Coah.", score: 86 },
  { name: "Gimnasio Box", city: "Monterrey, NL", score: 78 },
];

function ShopRows() {
  return (
    <div className="space-y-1.5">
      {SHOPS.map((s) => (
        <div key={s.name} className="flex items-center gap-3 rounded-2xl bg-canvas p-2">
          <Avatar name={s.name} className="h-9 w-9 text-sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold">{s.name}</div>
            <div className="text-[10px] text-muted">{s.city}</div>
          </div>
          <ScoreRing score={s.score} size={34} />
        </div>
      ))}
    </div>
  );
}

/* ---------- Dibujos ---------- */

const ArtWelcome = (
  <div className="relative flex h-56 w-full max-w-sm items-center justify-center">
    <CategoryArt slug="bebidas-funcionales" className="absolute top-[8%] left-[10%] h-16 w-16 -rotate-12 md:h-20 md:w-20" />
    <CategoryArt slug="cafe-y-te" className="absolute top-[12%] right-[10%] h-14 w-14 rotate-12 md:h-20 md:w-20" />
    <CategoryArt slug="panaderia-reposteria" className="absolute bottom-[10%] left-[16%] h-14 w-14 rotate-6 md:h-20 md:w-20" />
    <CategoryArt slug="snacks-saludables" className="absolute right-[14%] bottom-[8%] h-16 w-16 -rotate-6 md:h-20 md:w-20" />
    <LogoMark className="h-24 w-auto text-white md:h-32" />
  </div>
);

const ArtTabs = (
  <div className="flex w-full max-w-sm flex-col justify-center gap-2 md:scale-[0.85]">
    {[
      ["home", "Inicio", "La portada"],
      ["store", "Mercado", "Productos por categoría"],
      ["cards", "Descubre", "Desliza marcas nuevas"],
      ["grid", "Panel", "Todo lo tuyo"],
      ["user", "Entrar", "Tu cuenta"],
    ].map(([icon, label, hint]) => (
      <div key={label} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-3 py-1.5 ring-1 ring-white/10">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white"><Icon name={icon} className="h-5 w-5" /></span>
        <span className="text-sm font-bold">{label}</span>
        <span className="ml-auto text-xs text-white/60">{hint}</span>
      </div>
    ))}
  </div>
);

const ArtUpload = (
  <Phone>
    <div className="flex items-center gap-3 p-1">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 to-blue-200">
        <CategoryArt slug="bebidas-funcionales" className="h-8 w-8" />
      </span>
      <div>
        <div className="text-[10px] font-bold tracking-wide text-brand-400 uppercase">Bebidas funcionales</div>
        <div className="text-sm font-bold">Agua con electrolitos</div>
      </div>
    </div>
    <div className="mt-2 space-y-1.5 text-[11px] text-muted">
      <div className="rounded-xl bg-canvas px-3 py-2">Foto · Precio · Descripción</div>
      <div className="rounded-xl bg-emerald-500/15 px-3 py-2 font-semibold text-emerald-300">✓ Categoría puesta sola</div>
    </div>
    <div className="mt-3 flex justify-center"><Tapped><FakeButton icon="plus" label="Subir producto" /></Tapped></div>
  </Phone>
);

const ArtFind = (
  <Phone>
    <div className="mb-2 flex justify-center"><Tapped><FakeButton icon="search" label="Encontrar comercios" tone="light" /></Tapped></div>
    <ShopRows />
    <div className="mt-2 flex justify-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-white"><Icon name="whatsapp" className="h-4 w-4" /></span>
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-white"><Icon name="mail" className="h-4 w-4" /></span>
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-600 text-white"><Icon name="instagram" className="h-4 w-4" /></span>
    </div>
  </Phone>
);

const ArtLink = (
  <Phone>
    <div className="space-y-3 rounded-2xl bg-night p-4 text-white">
      <div className="flex items-center gap-2 text-xs font-semibold text-white/70"><Icon name="link" className="h-4 w-4" /> Tu link de prueba</div>
      <div className="truncate rounded-xl bg-white/10 px-3 py-2 text-xs ring-1 ring-white/15">mu9.mx/registro/tu-marca</div>
      <Tapped><FakeButton icon="whatsapp" label="Compartir" tone="green" /></Tapped>
    </div>
    <div className="mt-3 flex items-center gap-2 rounded-2xl bg-canvas p-2 text-xs">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" className="h-4 w-4" /></span>
      Café de especialidad pidió prueba
    </div>
  </Phone>
);

const STATUS = ["Solicitada", "Aprobada", "Enviada", "Recibida"];
const ArtTrials = (
  <Phone>
    <div className="text-sm font-bold">Solicitudes de prueba</div>
    <div className="mt-3 space-y-2">
      {STATUS.map((s, i) => (
        <div key={s} className="flex items-center gap-3">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${i < 3 ? "bg-brand-700 text-white" : "bg-canvas text-muted ring-1 ring-line"}`}>
            {i < 3 ? <Icon name="check" className="h-4 w-4" /> : i + 1}
          </span>
          <span className={`text-sm font-semibold ${i < 3 ? "" : "text-muted"}`}>{s}</span>
          {i === 2 && <span className="ml-auto rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">En camino</span>}
        </div>
      ))}
    </div>
    <div className="mt-3 flex justify-center"><Tapped><FakeButton icon="truck" label="Marcar enviada" /></Tapped></div>
  </Phone>
);

const ArtSales = (
  <Phone>
    <div className="text-sm font-bold">¿Dónde se mueve tu producto?</div>
    <div className="mt-3 flex h-28 items-end gap-2">
      {[40, 75, 55, 95, 65].map((h, i) => (
        <div key={i} className={`flex-1 rounded-t-lg ${i === 3 ? "bg-sky-accent" : "bg-brand-700"}`} style={{ height: `${h}%` }} />
      ))}
    </div>
    <div className="mt-3 flex items-center gap-2 rounded-2xl bg-canvas p-2 text-xs">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-white"><Icon name="gift" className="h-4 w-4" /></span>
      Healthy market volvió a pedir 24 piezas
    </div>
  </Phone>
);

const ArtSwipe = (
  <div className="relative mx-auto h-64 w-full max-w-[13rem]">
    <div className="absolute inset-x-6 top-6 bottom-10 rotate-6 rounded-3xl bg-gradient-to-br from-amber-100 to-orange-200 opacity-60" />
    <div className="absolute inset-x-3 top-3 bottom-8 -rotate-3 rounded-3xl bg-gradient-to-br from-pink-100 to-rose-200 opacity-80" />
    <div className="absolute inset-0 bottom-6 flex flex-col overflow-hidden rounded-3xl bg-surface shadow-lift ring-1 ring-white/10">
      <div className="flex flex-1 items-center justify-center bg-gradient-to-br from-sky-100 to-blue-200">
        <CategoryArt slug="bebidas-funcionales" className="h-24 w-24" />
      </div>
      <div className="p-3">
        <div className="text-sm font-bold">Agua con electrolitos</div>
        <div className="text-[11px] text-muted">Marca de Torreón · Envía a todo México</div>
      </div>
    </div>
    <div className="absolute inset-x-0 -bottom-1 flex justify-center gap-3">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-lg font-black text-muted shadow-lift ring-1 ring-line">✕</span>
      <Tapped><span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-white shadow-lift"><Icon name="check" className="h-5 w-5" /></span></Tapped>
    </div>
  </div>
);

const ArtAsk = (
  <Phone>
    <div className="flex items-center gap-3">
      <Avatar name="Agua Norte" className="h-10 w-10" />
      <div>
        <div className="text-sm font-bold">Agua Norte</div>
        <div className="text-[11px] text-muted">12 de regalo + 12 a consignación</div>
      </div>
    </div>
    <div className="mt-3 rounded-2xl bg-canvas p-3 text-[11px] text-muted">Deja tu dirección y la marca te manda la prueba.</div>
    <div className="mt-3 flex justify-center"><Tapped><FakeButton icon="gift" label="Pedir prueba" /></Tapped></div>
  </Phone>
);

const ArtReorder = (
  <Phone>
    <div className="text-sm font-bold">Tus pruebas</div>
    <div className="mt-2 rounded-2xl bg-canvas p-3 text-xs">
      <div className="flex"><span className="font-semibold">Agua Norte</span><span className="ml-auto text-emerald-300">Recibida</span></div>
      <div className="mt-2 text-muted">¿Cuántas piezas vendiste?</div>
      <div className="mt-1 rounded-xl bg-surface px-3 py-2 font-bold ring-1 ring-line">18 de 24</div>
    </div>
    <div className="mt-3 flex justify-center"><Tapped><FakeButton label="Volver a pedir" tone="light" /></Tapped></div>
  </Phone>
);

const ArtStart = (kind: Kind) => (
  <div className="flex flex-col items-center justify-center gap-4">
    <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/30">
      <Icon name="check" className="h-10 w-10" />
    </span>
    {kind === "VISITOR" ? (
      <div className="flex flex-col items-center gap-2">
        <Link href="/registro/marcas"><FakeButton icon="plus" label="Registra tu marca" /></Link>
        <Link href="/descubre"><FakeButton icon="store" label="Tengo un negocio" tone="ghost" /></Link>
      </div>
    ) : null}
  </div>
);

/* ---------- Guiones ---------- */

export const TOURS: Record<Kind, { route: string; slides: Slide[]; spots: Spot[] }> = {
  VISITOR: {
    route: "/",
    slides: [
      { title: "Bienvenido a Mu9", text: "La app para que tu marca llegue a más tiendas, en tu ciudad y en todo México. Te enseñamos a usarla en 5 pasos.", art: ArtWelcome },
      { title: "Si tienes una marca", text: "Sube tu producto y te mostramos los negocios donde encaja. Les mandas una prueba y ves quién vuelve a pedir.", how: ["Toca Registra tu marca", "Sube tu producto", "Comparte tu link"], art: ArtFind },
      { title: "Si tienes un negocio", text: "Descubre marcas nuevas y pide producto de prueba para tu café, tienda o gimnasio. El envío va por tu cuenta.", how: ["Abre Descubre", "Toca ✓ en lo que te guste", "Pide tu prueba"], art: ArtSwipe },
      { title: "Cómo moverte en la app", text: "Abajo en tu celular (o arriba en la computadora) tienes estos botones.", art: ArtTabs },
      { title: "¡Listo para empezar!", text: "Elige lo que eres. Puedes volver a ver esta guía cuando quieras con el botón ? de arriba.", art: ArtStart("VISITOR") },
    ],
    spots: [],
  },
  BRAND: {
    route: "/panel",
    slides: [
      { title: "Tu panel en 1 minuto", text: "Aquí manejas todo tu negocio con Mu9. Te enseñamos los 5 botones más importantes.", art: ArtWelcome },
      { title: "1. Sube tu producto", text: "Pon foto, precio y descripción. Mu9 lo acomoda solo en su categoría.", how: ["Toca + Subir producto", "Llena los datos", "Guarda"], art: ArtUpload },
      { title: "2. Encuentra comercios", text: "Ves negocios reales de todo México donde encaja tu producto, con su calificación.", how: ["Toca Encontrar comercios", "Elige ciudad o todo México", "Escríbeles por WhatsApp o correo"], art: ArtFind },
      { title: "3. Comparte tu link", text: "Cada marca tiene su link. Los negocios se registran ahí, dejan su dirección y te piden la prueba.", how: ["Copia tu link o toca WhatsApp", "Cámbialo en Diseña tu link"], art: ArtLink },
      { title: "4. Aprueba y envía", text: "Las pruebas que te piden llegan a Solicitudes. El negocio rastrea su envío.", how: ["Abre Solicitudes de prueba", "Aprueba y marca enviada"], art: ArtTrials },
      { title: "5. Ve qué se vende", text: "En Desempeño ves cuánto vendió cada negocio y quién volvió a pedir.", how: ["Abre Desempeño (abajo en el celular)"], art: ArtSales },
    ],
    spots: [
      { title: "Subir producto", text: "Empieza aquí: sube tu primer producto.", target: ['a[href="/panel/productos/nuevo"]'] },
      { title: "Encontrar comercios", text: "Negocios reales donde encaja tu producto.", target: ['a[href="/panel/prospectos"]'] },
      { title: "Tu link de prueba", text: "Compártelo por WhatsApp para que te pidan la prueba.", target: ['a[href^="https://wa.me/"]', 'a[href="/panel/link"]'] },
      { title: "Solicitudes de prueba", text: "Aquí apruebas y envías las pruebas.", target: ['a[href="/panel/pruebas"]'] },
      { title: "Desempeño", text: "Qué se vende y quién vuelve a pedir.", target: ['nav a[href="/panel/desempeno"]', 'a[href="/panel/desempeno"]'] },
    ],
  },
  SHOP: {
    route: "/panel",
    slides: [
      { title: "Bienvenido a Mu9", text: "Aquí recibes pruebas de marcas nuevas para tu negocio. Te enseñamos cómo en 3 pasos.", art: ArtWelcome },
      { title: "1. Descubre marcas", text: "Desliza productos de marcas nuevas. Toca ✓ en los que te gusten y la marca se entera.", how: ["Abre Descubre", "Desliza", "Toca ✓"], art: ArtSwipe },
      { title: "2. Pide tu prueba", text: "Elige una marca y pide su prueba. Solo dejas tu dirección.", how: ["Toca Pedir prueba", "Confirma tu dirección"], art: ArtAsk },
      { title: "3. Vende y vuelve a pedir", text: "Cuando te llegue, anota cuánto vendiste. Si se vende, vuelves a pedir con un toque.", how: ["Abre tu Panel", "Anota lo vendido", "Toca Volver a pedir"], art: ArtReorder },
    ],
    spots: [
      { title: "Pedir prueba", text: "Pide la prueba de una marca con un toque.", target: ['main a[href^="/registro/"]'] },
      { title: "Descubre", text: "Desliza marcas nuevas.", target: ['nav a[href="/descubre"]', 'a[href="/descubre"]'] },
    ],
  },
};
