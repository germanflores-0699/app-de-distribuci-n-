import Link from "next/link";
import { db } from "@/lib/db";
import { CategoryTile, Icon } from "@/components/ui";
import { HeroPasos } from "@/components/HeroPasos";
import { MapaMexico } from "@/components/MapaMexico";

export default async function Home() {
  const [categories, places] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.count(),
  ]);

  return (
    <div className="space-y-20 md:space-y-28">
      <HeroPasos places={places} />
      <Categorias categories={categories} />
      <Cobertura />
      <ParaQuien />
    </div>
  );
}

function Categorias({ categories }: { categories: { id: string; slug: string; name: string }[] }) {
  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight md:text-4xl">Explora por categoría</h2>
        <Link href="/mercado" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-400 hover:text-brand-200">Ver todo <Icon name="arrow" className="h-4 w-4" /></Link>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-5 md:px-0 lg:grid-cols-9">
        {categories.map((c) => (
          <Link key={c.id} href={`/mercado?categoria=${c.slug}`} className="group w-28 shrink-0 space-y-2.5 md:w-auto">
            <CategoryTile slug={c.slug} />
            <div className="text-center text-xs leading-tight font-semibold text-muted transition group-hover:text-ink">{c.name}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Cobertura() {
  return (
    <section className="grid items-center gap-8 md:grid-cols-[1fr_1.7fr] md:gap-12">
      <div className="space-y-4">
        <h2 className="text-3xl leading-[1.08] font-extrabold tracking-tight md:text-5xl">De tu ciudad a los 32 estados</h2>
        <p className="text-muted md:text-lg">Tú eliges a qué estados envías. Cada prueba lleva su rastreo, de tu puerta a la del negocio.</p>
      </div>
      <MapaMexico className="h-auto w-full" />
    </section>
  );
}

const LADOS = [
  {
    t: "Tienes una marca",
    items: [
      ["pin", "Ve qué negocios van con tu producto"],
      ["link", "Comparte tu link para que pidan la prueba"],
      ["chart", "Mira qué se vende y quién vuelve a pedir"],
    ],
    href: "/registro/marcas", cta: "Registra tu marca", btn: "btn-brand",
  },
  {
    t: "Tienes un negocio",
    items: [
      ["cards", "Descubre marcas nuevas de todo el país"],
      ["gift", "Pide una prueba antes de comprar"],
      ["truck", "Sigue tu envío hasta que llegue"],
    ],
    href: "/descubre", cta: "Descubre marcas", btn: "btn",
  },
];

function ParaQuien() {
  return (
    <section className="grid gap-10 border-t border-line pt-12 md:grid-cols-2 md:gap-0 md:divide-x md:divide-line md:pt-16">
      {LADOS.map((l, i) => (
        <div key={l.t} className={`space-y-7 ${i === 0 ? "md:pr-14" : "border-t border-line pt-10 md:border-t-0 md:pt-0 md:pl-14"}`}>
          <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">{l.t}</h2>
          <ul className="space-y-4">
            {l.items.map(([icon, text]) => (
              <li key={text} className="flex items-center gap-4 font-medium md:text-lg">
                <Icon name={icon} className="h-6 w-6 shrink-0 text-brand-400" /> {text}
              </li>
            ))}
          </ul>
          <Link href={l.href} className={l.btn}>{l.cta} <Icon name="arrow" className="h-4 w-4" /></Link>
        </div>
      ))}
    </section>
  );
}
