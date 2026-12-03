import Link from "next/link";
import { db } from "@/lib/db";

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
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Mercado</h1>
      <div className="flex flex-wrap gap-2">
        <Link href="/mercado" className={`rounded-full px-3 py-1 text-sm ${!categoria ? "bg-emerald-700 text-white" : "bg-stone-200"}`}>
          Todo
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/mercado?categoria=${c.slug}`}
            className={`rounded-full px-3 py-1 text-sm ${categoria === c.slug ? "bg-emerald-700 text-white" : "bg-stone-200"}`}
          >
            {c.name} ({c._count.products})
          </Link>
        ))}
      </div>
      {products.length === 0 ? (
        <p className="text-stone-600">Todavía no hay productos aquí.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <div key={p.id} className="card space-y-1">
              <div className="text-xs uppercase tracking-wide text-emerald-700">{p.category?.name}</div>
              <div className="text-lg font-semibold">{p.name}</div>
              <div className="text-sm text-stone-500">{p.organization.name} · {p.organization.city}</div>
              <p className="line-clamp-3 text-sm text-stone-600">{p.description}</p>
              {p.priceMxn != null && <div className="font-medium">${p.priceMxn.toFixed(2)} MXN</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
