import Link from "next/link";
import { db } from "@/lib/db";
import { Avatar, CategoryArt, Icon, ProductVisual, ScoreRing, categoryStyle } from "@/components/ui";
import HeroMap from "@/components/HeroMapLoader";
import { HeroBuscador, HeroPasos } from "./portadas";

// Negocios de muestra para la ilustración de la portada (no son datos reales).
const PREVIEW = [
  { name: "Healthy market", city: "Roma Norte, CDMX", score: 92 },
  { name: "Café de especialidad", city: "Condesa, CDMX", score: 86 },
  { name: "Box de CrossFit", city: "Polanco, CDMX", score: 78 },
];

// Puntos de muestra en colonias reales de la Ciudad de México.
const MAP_POINTS = [
  { lat: 19.4194, lng: -99.1617 }, // Roma Norte
  { lat: 19.4118, lng: -99.1736 }, // Condesa
  { lat: 19.4330, lng: -99.1950 }, // Polanco
  { lat: 19.4260, lng: -99.1630 }, // Juárez
  { lat: 19.4020, lng: -99.1560 }, // Narvarte
  { lat: 19.4000, lng: -99.1750 }, // Escandón
];

export default async function Home({ searchParams }: { searchParams: Promise<{ diseno?: string }> }) {
  const { diseno } = await searchParams;
  const [categories, places, brands] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.count(),
    db.organization.count({ where: { kind: "BRAND" } }),
  ]);

  // Opciones de portada para escoger (?diseno=b o ?diseno=c). Se deja solo la elegida.
  if (diseno === "b" || diseno === "c") {
    const Hero = diseno === "b" ? HeroBuscador : HeroPasos;
    return (
      <div className="space-y-14 md:space-y-20">
        <Hero categories={categories} places={places} />
        {diseno === "c" && <Categorias categories={categories} />}
      </div>
    );
  }

  return (
    <div className="space-y-16 md:space-y-24">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[2rem] bg-night text-white">
        <div className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-brand-700/60 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-sky-accent/25 blur-3xl" />
        <div className="relative grid grid-cols-1 items-center gap-10 p-6 md:grid-cols-[1.1fr_1fr] md:p-14">
          <div className="min-w-0 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15">
              <span className="h-2 w-2 rounded-full bg-sky-accent" /> Para marcas nuevas
            </span>
            <h1 className="text-[2.4rem] leading-[1.05] font-extrabold tracking-tight md:text-6xl">
              Mueve tu producto.<br />
              <span className="text-sky-accent">Nosotros te decimos dónde.</span>
            </h1>
            <p className="max-w-lg text-base text-white/70 md:text-lg">
              Sube tu producto, ve qué negocios de todo México encajan y mándales una prueba.
            </p>
            <Link href="/registro/marcas"
              className="flex max-w-lg items-center gap-3 rounded-full bg-white p-2 pl-5 text-night shadow-lift transition hover:scale-[1.01]">
              <Icon name="search" className="h-5 w-5 text-muted" />
              <span className="min-w-0 flex-1 truncate text-sm text-muted md:text-base">¿Qué vendes? Ej. agua con electrolitos</span>
              <span className="btn-brand shrink-0 py-2.5">Empezar <Icon name="arrow" className="h-4 w-4" /></span>
            </Link>
            <div className="flex flex-wrap gap-x-8 gap-y-3 pt-2 text-sm text-white/60">
              <div><div className="text-2xl font-extrabold text-white">{places}</div>negocios en el directorio</div>
              <div><div className="text-2xl font-extrabold text-white">32</div>estados</div>
              {brands > 0 && <div><div className="text-2xl font-extrabold text-white">{brands}</div>marcas</div>}
            </div>
          </div>

          {/* Vista previa estilo app */}
          <div className="relative mx-auto mb-6 w-full max-w-sm">
            <div className="rounded-[2rem] bg-surface p-4 text-ink ring-1 ring-white/10 shadow-lift">
              <div className="flex items-center gap-3 p-2">
                <ProductVisual slug="bebidas-funcionales" className="h-14 w-14 [&_svg]:h-7 [&_svg]:w-7" />
                <div>
                  <div className="eyebrow">Bebidas funcionales</div>
                  <div className="font-bold">Agua con electrolitos</div>
                </div>
              </div>
              <div className="relative mt-2 mb-3 h-36 overflow-hidden rounded-2xl ring-1 ring-line">
                <HeroMap center={{ lat: 19.4195, lng: -99.1700 }} zoom={13} points={MAP_POINTS} />
                <span className="pointer-events-none absolute bottom-2 left-2 z-[500] rounded-full bg-night/80 px-2.5 py-1 text-[10px] font-semibold text-white/80 shadow-soft">
                  Ciudad de México
                </span>
                <span className="pointer-events-none absolute right-2 bottom-2 z-[500] text-[9px] text-muted/80">© OpenStreetMap © CARTO</span>
              </div>
              <div className="space-y-1">
                {PREVIEW.map((p) => (
                  <div key={p.name} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-canvas">
                    <Avatar name={p.name} className="h-10 w-10 text-sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{p.name}</div>
                      <div className="text-xs text-muted">{p.city}</div>
                    </div>
                    <ScoreRing score={p.score} size={40} />
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-9 -left-6 hidden items-center gap-2 rounded-2xl bg-surface px-4 py-3 text-sm font-semibold text-ink ring-1 ring-white/10 shadow-lift sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" className="h-4 w-4" /></span>
              Café de especialidad pidió prueba
            </div>
          </div>
        </div>
      </section>

      <Categorias categories={categories} />

      {/* Cómo funciona */}
      <section className="space-y-6">
        <div className="max-w-xl space-y-2">
          <div className="eyebrow">Cómo funciona</div>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">De tu cocina al anaquel</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["sparkle", "Sube tu producto", "Lo acomodamos en su categoría al instante."],
            ["pin", "Ve dónde encaja", "Los negocios de todo México que encajan, en un mapa."],
            ["link", "Comparte tu link", "Te piden la prueba y ves quién vuelve a pedir."],
          ].map(([icon, t, d], i) => (
            <div key={t} className="card card-hover space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-700/15 text-brand-400"><Icon name={icon} className="h-6 w-6" /></span>
                <span className="text-5xl font-black text-line">{i + 1}</span>
              </div>
              <h3 className="text-lg font-bold">{t}</h3>
              <p className="text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Para emprendedores con producto */}
      <section className="grid items-center gap-6 rounded-[2rem] bg-brand-700 p-7 text-white md:grid-cols-2 md:p-12">
        <div className="space-y-4">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">¿Tienes un producto local que quieres expandir?</h2>
          <p className="text-white/80">En tu ciudad y en toda la República.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/registro/marcas" className="btn bg-white text-night hover:bg-white/90">Registra tu producto</Link>
            <Link href="/mercado" className="btn bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20">Ver el mercado</Link>
          </div>
          <p className="text-sm text-white/70">
            ¿Tienes un café, gimnasio o tienda? <Link href="/mercado" className="font-semibold text-white underline underline-offset-4">Pide pruebas de marcas nuevas</Link>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ["pin", "En tu ciudad"],
              ["truck", "A toda la República"],
              ["chart", "Ves qué se vende"],
            ] as const
          ).map(([icon, label]) => (
            <div key={icon} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-3xl bg-white/10 p-2 text-center text-xs font-semibold ring-1 ring-white/15">
              <Icon name={icon} className="h-8 w-8" />
              {label}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Categorias({ categories }: { categories: { id: string; slug: string; name: string }[] }) {
  return (
  <section className="space-y-5">
    <div className="flex items-end justify-between gap-4">
      <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">Explora por categoría</h2>
      <Link href="/mercado" className="text-sm font-semibold underline-offset-4 hover:underline">Ver todo</Link>
    </div>
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-5 md:px-0 lg:grid-cols-9">
      {categories.map((c) => {
        const s = categoryStyle(c.slug);
        return (
          <Link key={c.id} href={`/mercado?categoria=${c.slug}`} className="group w-28 shrink-0 space-y-2 md:w-auto">
            <div className={`flex aspect-square items-center justify-center rounded-3xl bg-gradient-to-br ${s.bg} transition group-hover:scale-[1.03]`}>
              <CategoryArt slug={c.slug} className="h-3/5 w-3/5 transition group-hover:scale-110" />
            </div>
            <div className="text-center text-xs leading-tight font-semibold">{c.name}</div>
          </Link>
        );
      })}
    </div>
  </section>
  );
}
