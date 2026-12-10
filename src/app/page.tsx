import Link from "next/link";
import { db } from "@/lib/db";
import { CategoryArt, categoryStyle } from "@/components/ui";
import { HeroPasos } from "@/components/HeroPasos";

export default async function Home() {
  const [categories, places] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.count(),
  ]);

  return (
    <div className="space-y-14 md:space-y-20">
      <HeroPasos places={places} />
      <Categorias categories={categories} />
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
