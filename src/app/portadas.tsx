import Link from "next/link";
import { CategoryArt, Icon, LogoMark, categoryStyle } from "@/components/ui";

type Cat = { id: string; slug: string; name: string };

/** Opción B: buscador al centro y las categorías como accesos, estilo app de entregas. */
export function HeroBuscador({ categories, places }: { categories: Cat[]; places: number }) {
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-night px-5 py-12 text-white md:px-14 md:py-20">
      <div className="absolute -top-40 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-brand-700/50 blur-3xl" />
      <div className="relative mx-auto max-w-3xl space-y-7 text-center">
        <LogoMark className="mx-auto h-16 w-auto text-white md:h-20" />
        <h1 className="text-[2.5rem] leading-[1.05] font-extrabold tracking-tight md:text-6xl">
          Tu producto,<br /><span className="text-sky-accent">en más tiendas.</span>
        </h1>
        <p className="text-base text-white/60 md:text-lg">{places} negocios en los 32 estados esperan marcas nuevas.</p>
        <Link href="/registro/marcas"
          className="mx-auto flex max-w-xl items-center gap-3 rounded-full bg-white p-2 pl-5 text-night shadow-lift transition hover:scale-[1.01]">
          <Icon name="search" className="h-5 w-5 text-muted" />
          <span className="min-w-0 flex-1 truncate text-left text-sm text-muted md:text-base">¿Qué vendes?</span>
          <span className="btn-brand shrink-0 py-2.5">Empezar <Icon name="arrow" className="h-4 w-4" /></span>
        </Link>
        <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pt-4 md:mx-0 md:grid md:grid-cols-9 md:px-0">
          {categories.map((c) => (
            <Link key={c.id} href={`/mercado?categoria=${c.slug}`} className="group w-20 shrink-0 space-y-2 md:w-auto">
              <div className={`flex aspect-square items-center justify-center rounded-2xl bg-gradient-to-br ${categoryStyle(c.slug).bg} transition group-hover:scale-105`}>
                <CategoryArt slug={c.slug} className="h-3/5 w-3/5" />
              </div>
              <div className="text-[11px] leading-tight font-semibold text-white/80">{c.name}</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Opción C: frase corta y tres pasos con íconos grandes, casi sin texto. */
export function HeroPasos({ places }: { categories: Cat[]; places: number }) {
  const pasos = [
    { icon: "plus", t: "Sube", d: "tu producto" },
    { icon: "pin", t: "Encuentra", d: "dónde encaja" },
    { icon: "truck", t: "Vende", d: "en todo México" },
  ];
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-night p-6 text-white md:p-14">
      <div className="absolute -right-24 -bottom-32 h-96 w-96 rounded-full bg-brand-700/50 blur-3xl" />
      <div className="absolute -top-24 -left-16 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="relative grid items-center gap-10 md:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6">
          <h1 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-tight md:text-7xl">
            Mueve tu<br />producto.
          </h1>
          <p className="text-lg text-white/60">Nosotros te decimos dónde.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/registro/marcas" className="btn-brand">Registra tu marca <Icon name="arrow" className="h-4 w-4" /></Link>
            <Link href="/mercado" className="btn bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20">Tengo un negocio</Link>
          </div>
          <p className="text-sm text-white/50"><span className="font-bold text-white">{places}</span> negocios · 32 estados</p>
        </div>
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          {pasos.map((p, i) => (
            <div key={p.t} className="relative flex flex-col justify-between gap-3 rounded-3xl md:aspect-[3/4] bg-white/[0.06] p-3 ring-1 ring-white/10 md:p-5">
              <span className="hidden text-5xl font-black text-white/15 md:block">{i + 1}</span>
              <span className={`flex h-10 w-10 items-center justify-center rounded-2xl md:h-16 md:w-16 ${i === 2 ? "bg-amber-400 text-night" : "bg-brand-700 text-white"}`}>
                <Icon name={p.icon} className="h-5 w-5 md:h-8 md:w-8" />
              </span>
              <div>
                <div className="text-sm font-extrabold md:text-xl">{p.t}</div>
                <div className="text-[11px] text-white/60 md:text-sm">{p.d}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
