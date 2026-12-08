import Link from "next/link";
import { db } from "@/lib/db";
import { Avatar, Icon, ProductVisual, ScoreRing, categoryStyle } from "@/components/ui";

// Negocios de muestra para la ilustración de la portada (no son datos reales).
const PREVIEW = [
  { name: "Healthy market", city: "Monterrey, N.L.", score: 92 },
  { name: "Café de especialidad", city: "Guadalajara, Jal.", score: 86 },
  { name: "Box de CrossFit", city: "Torreón, Coah.", score: 78 },
];

export default async function Home() {
  const [categories, places, brands] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.count(),
    db.organization.count({ where: { kind: "BRAND" } }),
  ]);

  return (
    <div className="space-y-16 md:space-y-24">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[2rem] bg-ink text-white">
        <div className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-brand-700/60 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-sky-accent/25 blur-3xl" />
        <div className="relative grid grid-cols-1 items-center gap-10 p-6 md:grid-cols-[1.1fr_1fr] md:p-14">
          <div className="min-w-0 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15">
              <span className="h-2 w-2 rounded-full bg-sky-accent" /> Para marcas nuevas de todo México
            </span>
            <h1 className="text-[2.4rem] leading-[1.05] font-extrabold tracking-tight md:text-6xl">
              Mueve tu producto.<br />
              <span className="text-sky-accent">Nosotros te decimos dónde.</span>
            </h1>
            <p className="max-w-lg text-base text-white/70 md:text-lg">
              Sube tu producto y en segundos ves los cafés, gimnasios, tiendas y mercados donde encaja.
              Ellos te piden una prueba con tu link y tú ves quién vuelve a pedir.
            </p>
            <Link href="/registro/marcas"
              className="flex max-w-lg items-center gap-3 rounded-full bg-white p-2 pl-5 text-ink shadow-lift transition hover:scale-[1.01]">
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
            <div className="rounded-[2rem] bg-white p-4 text-ink shadow-lift">
              <div className="flex items-center gap-3 p-2">
                <ProductVisual slug="bebidas-funcionales" className="h-14 w-14 [&_svg]:h-7 [&_svg]:w-7" />
                <div>
                  <div className="eyebrow">Bebidas funcionales</div>
                  <div className="font-bold">Agua con electrolitos</div>
                </div>
              </div>
              <div className="mt-2 mb-3 h-28 overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_30%_40%,#d9e8ff_0,transparent_35%),radial-gradient(circle_at_70%_65%,#d9e8ff_0,transparent_30%),linear-gradient(#f6f7f9,#eef1f5)]">
                <div className="relative h-full">
                  {[[22, 35], [48, 60], [70, 30], [82, 70], [35, 75]].map(([x, y], i) => (
                    <span key={i} className="absolute h-3.5 w-3.5 rounded-full bg-brand-700 ring-4 ring-brand-200" style={{ left: `${x}%`, top: `${y}%` }} />
                  ))}
                </div>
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
            <div className="absolute -bottom-9 -left-6 hidden items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-ink shadow-lift sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" className="h-4 w-4" /></span>
              Café de especialidad pidió prueba
            </div>
          </div>
        </div>
      </section>

      {/* Categorías tipo vitrina */}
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
                  <Icon name={s.icon} className={`h-9 w-9 ${s.fg}`} />
                </div>
                <div className="text-center text-xs leading-tight font-semibold">{c.name}</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Cómo funciona */}
      <section className="space-y-6">
        <div className="max-w-xl space-y-2">
          <div className="eyebrow">Cómo funciona</div>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">De tu cocina a los anaqueles en tres pasos</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["sparkle", "Sube tu producto", "Lo categorizamos al instante. Si no estás de acuerdo, lo cambias con un toque."],
            ["pin", "Ve dónde encaja", "Un mapa con los negocios de todo el país ordenados por afinidad con tu producto."],
            ["link", "Comparte tu link", "Los negocios se registran, dejan su dirección y te piden la prueba. Tú das seguimiento."],
          ].map(([icon, t, d], i) => (
            <div key={t} className="card card-hover space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Icon name={icon} className="h-6 w-6" /></span>
                <span className="text-5xl font-black text-line">{i + 1}</span>
              </div>
              <h3 className="text-lg font-bold">{t}</h3>
              <p className="text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Para negocios */}
      <section className="grid items-center gap-6 rounded-[2rem] bg-brand-700 p-7 text-white md:grid-cols-2 md:p-12">
        <div className="space-y-4">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">¿Tienes un café, gimnasio o tienda?</h2>
          <p className="text-white/80">Prueba productos nuevos sin arriesgar. Las marcas te mandan su prueba y tú decides si vuelves a pedir.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/mercado" className="btn bg-white text-ink hover:bg-white/90">Ver marcas</Link>
            <Link href="/registro/marcas" className="btn bg-white/10 ring-1 ring-white/30 hover:bg-white/20">Soy marca</Link>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {["gift", "truck", "chart"].map((icon, i) => (
            <div key={icon} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-3xl bg-white/10 text-center text-xs font-semibold ring-1 ring-white/15">
              <Icon name={icon} className="h-8 w-8" />
              {["Prueba gratis", "Llega a tu puerta", "Ves qué se vende"][i]}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
