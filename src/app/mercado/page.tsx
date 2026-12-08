import Link from "next/link";
import { db } from "@/lib/db";
import { Icon, ProductVisual, categoryStyle } from "@/components/ui";

export default async function Market({ searchParams }: { searchParams: Promise<{ categoria?: string }> }) {
  const { categoria } = await searchParams;
  const categories = await db.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: { where: { published: true } } } } },
  });
  const products = await db.product.findMany({
    where: { published: true, ...(categoria ? { category: { slug: categoria } } : {}) },
    include: { organization: true, category: true },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Mercado</h1>
        <p className="text-muted">Marcas nuevas de todo México, listas para llegar a tu negocio.</p>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link href="/mercado" className={`chip ${!categoria ? "chip-active" : ""}`}>
          <Icon name="grid" className="h-4 w-4" /> Todo
        </Link>
        {categories.map((c) => {
          const st = categoryStyle(c.slug);
          return (
            <Link key={c.id} href={`/mercado?categoria=${c.slug}`} className={`chip ${categoria === c.slug ? "chip-active" : ""}`}>
              <Icon name={st.icon} className="h-4 w-4" /> {c.name}
              <span className="opacity-60">{c._count.products}</span>
            </Link>
          );
        })}
      </div>
      {products.length === 0 ? (
        <div className="card py-16 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Icon name="store" className="h-7 w-7" /></div>
          <p className="font-bold">Todavía no hay productos aquí</p>
          <p className="text-sm text-muted">Sé la primera marca de esta categoría.</p>
          <Link href="/registro/marcas" className="btn mt-5">Registra tu marca</Link>
        </div>
      ) : (
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <div key={p.id} className="group space-y-3">
              <div className="relative">
                <ProductVisual slug={p.category?.slug} className="aspect-square transition group-hover:scale-[1.02]" />
                <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold backdrop-blur">{p.category?.name}</span>
              </div>
              <div className="space-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold leading-snug">{p.name}</div>
                  {p.priceMxn != null && <div className="shrink-0 font-bold">${p.priceMxn.toFixed(0)}</div>}
                </div>
                <div className="text-sm text-muted">{p.organization.name} · {p.organization.city}</div>
                <p className="line-clamp-2 text-sm text-muted">{p.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
