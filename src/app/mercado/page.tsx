import { productImageUrl } from "@/lib/images";
import Link from "next/link";
import { db } from "@/lib/db";
import { Avatar, CategoryTile, Icon, ProductVisual } from "@/components/ui";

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

  const active = categories.find((c) => c.slug === categoria);
  const brands = new Set(products.map((p) => p.organizationId)).size;

  return (
    <div className="space-y-10">
      <section className="space-y-7">
        <div className="space-y-3">
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight md:text-5xl">{active ? active.name : "Mercado"}</h1>
          <p className="max-w-xl text-muted">
            Marcas nuevas de todo México. Pide una prueba y decide si vuelves a pedir.
          </p>
          {products.length > 0 && (
            <p className="text-sm font-semibold">
              {products.length} {products.length === 1 ? "producto" : "productos"} de {brands} {brands === 1 ? "marca" : "marcas"}
            </p>
          )}
        </div>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 py-1 md:mx-0 md:grid md:grid-cols-10 md:overflow-visible md:px-0">
          <Link href="/mercado" aria-current={!categoria ? "page" : undefined} className="group w-24 shrink-0 space-y-2 text-center md:w-auto">
            <div className={`flex aspect-square items-center justify-center rounded-2xl transition ${!categoria ? "bg-brand-700 text-white ring-2 ring-white" : "bg-surface text-muted ring-1 ring-white/[0.07] group-hover:bg-line"}`}>
              <Icon name="grid" className="h-8 w-8" />
            </div>
            <div className={`text-xs leading-tight font-semibold ${!categoria ? "text-ink" : "text-muted"}`}>Todo</div>
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/mercado?categoria=${c.slug}`} aria-current={categoria === c.slug ? "page" : undefined} className="group w-24 shrink-0 space-y-2 text-center md:w-auto">
              <CategoryTile slug={c.slug} active={categoria === c.slug} />
              <div className={`text-xs leading-tight font-semibold ${categoria === c.slug ? "text-ink" : "text-muted"}`}>
                {c.name}{c._count.products > 0 && ` (${c._count.products})`}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <Link href="/descubre" className="group flex items-center gap-4 rounded-3xl bg-surface p-4 ring-1 ring-brand-600/40 transition hover:-translate-y-0.5 hover:shadow-lift md:p-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white"><Icon name="cards" className="h-6 w-6" /></span>
        <div className="min-w-0">
          <div className="font-bold">Descubre marcas una por una</div>
          <div className="text-sm text-muted">Desliza: a la derecha lo que te interesa, a la izquierda lo que no.</div>
        </div>
        <Icon name="arrow" className="ml-auto h-5 w-5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-400" />
      </Link>

      {products.length === 0 ? (
        <div className="card py-16 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700/15 text-brand-400"><Icon name="store" className="h-7 w-7" /></div>
          <p className="font-bold">Todavía no hay productos aquí</p>
          <p className="text-sm text-muted">Sé la primera marca de esta categoría.</p>
          <Link href="/registro/marcas" className="btn-brand mt-5">Registra tu marca</Link>
        </div>
      ) : (
        <section className="space-y-5">
          <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">{active ? `Productos de ${active.name.toLowerCase()}` : "Lo más nuevo"}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => (
              <div key={p.id} className="group overflow-hidden rounded-3xl bg-surface shadow-soft ring-1 ring-white/5 transition hover:-translate-y-1 hover:shadow-lift">
                <div className="relative p-2 pb-0">
                  <ProductVisual slug={p.category?.slug} image={productImageUrl(p)} className="aspect-[4/3]" />
                  <span className="absolute top-5 left-5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-night backdrop-blur">{p.category?.name}</span>
                  {p.priceMxn != null && (
                    <span className="absolute right-5 bottom-3 rounded-full bg-night px-3 py-1.5 text-sm font-bold text-white">${p.priceMxn.toFixed(0)}</span>
                  )}
                </div>
                <div className="space-y-3 p-5">
                  <div>
                    <div className="text-lg leading-snug font-bold">{p.name}</div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>
                  </div>
                  <div className="flex items-center gap-2 border-t border-line pt-3">
                    <Avatar name={p.organization.name} className="h-8 w-8 rounded-full text-xs" />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate text-sm font-semibold">{p.organization.name}</div>
                      <div className="truncate text-xs text-muted">{p.organization.city}</div>
                    </div>
                    <Icon name="arrow" className="h-5 w-5 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-400" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
