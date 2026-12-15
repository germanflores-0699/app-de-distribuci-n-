import Link from "next/link";
import { db } from "@/lib/db";
import { PAGE_SIZE, fmtDate, pageOf, withParams, requireAdmin } from "@/lib/admin";
import { productImageUrl } from "@/lib/images";
import { mxn } from "@/lib/commission";
import { ProductVisual } from "@/components/ui";
import { Header, Pager, td, th } from "../ui";
import { bulkProducts } from "./actions";
import { BulkBar } from "./bulk-bar";
import type { Prisma } from "@prisma/client";

type Filters = { q?: string; marca?: string; estado?: string; page?: string };

/** Todos los productos de todas las marcas: buscar, ocultar del mercado o borrar los de prueba. */
export default async function AdminProducts({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireAdmin();
  const f = await searchParams;
  const page = pageOf(f.page);
  const q = (f.q ?? "").trim();
  const where: Prisma.ProductWhereInput = {
    ...(f.marca ? { organizationId: f.marca } : {}),
    ...(f.estado === "visibles" ? { published: true } : f.estado === "ocultos" ? { published: false } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }, { organization: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };
  const [rows, total, brands] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { organization: { select: { id: true, name: true } }, category: { select: { name: true, slug: true } }, _count: { select: { swipes: true, contacts: true } } },
    }),
    db.product.count({ where }),
    db.organization.findMany({ where: { kind: "BRAND" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const params = { ...f, page: undefined };

  return (
    <div className="space-y-5">
      <Header title="Productos" subtitle="Todos los productos de todas las marcas. Oculta o borra los de prueba." />
      <form className="card flex flex-wrap items-center gap-2 p-4!">
        <input name="q" defaultValue={f.q} placeholder="Producto o marca…" className="input min-w-64 flex-1 py-2!" />
        <select name="marca" defaultValue={f.marca ?? ""} className="input w-48! py-2!">
          <option value="">Todas las marcas</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <select name="estado" defaultValue={f.estado ?? ""} className="input w-44! py-2!">
          <option value="">Visibles y ocultos</option>
          <option value="visibles">Solo visibles</option>
          <option value="ocultos">Solo ocultos</option>
        </select>
        <button className="btn btn-sm">Buscar</button>
      </form>

      <form action={bulkProducts} className="space-y-3">
        <BulkBar />
        <div className="card overflow-x-auto p-0!">
          <table className="w-full text-left text-sm">
            <thead className="text-muted"><tr><th className="w-10 p-3" /><th className={th}>Producto</th><th className={th}>Marca</th><th className={th}>Categoría</th><th className={th}>Precio</th><th className={th}>En el mercado</th><th className={th}>Me gusta · Contactos</th><th className={th}>Alta</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-line hover:bg-canvas">
                  <td className="p-3 align-middle"><input type="checkbox" name="ids" value={p.id} className="h-4 w-4" aria-label={`Seleccionar ${p.name}`} /></td>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <ProductVisual slug={p.category?.slug} image={productImageUrl(p)} className="h-12 w-12 shrink-0" />
                      <div className="min-w-0"><div className="font-semibold">{p.name}</div><div className="max-w-72 truncate text-xs text-muted">{p.description}</div></div>
                    </div>
                  </td>
                  <td className={td}><Link href={`/admin/cuentas/${p.organization.id}`} className="hover:underline">{p.organization.name}</Link></td>
                  <td className={td}>{p.category?.name ?? <span className="text-muted">Sin categoría</span>}</td>
                  <td className={td}>{p.priceMxn != null ? mxn(p.priceMxn) : "—"}</td>
                  <td className={td}>{p.published ? "Visible" : <span className="text-muted">Oculto</span>}</td>
                  <td className={td}>{p._count.swipes} · {p._count.contacts}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(p.createdAt)}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted">No hay productos con esos filtros.</td></tr>}
            </tbody>
          </table>
        </div>
      </form>
      <Pager base="/admin/productos" params={params} page={page} total={total} />
      {total > 0 && <p className="text-xs text-muted">Lo borrado queda en la <Link href={withParams("/admin/bitacora", { tabla: "Product", accion: "DELETE" })} className="underline">bitácora</Link> con todos sus datos.</p>}
    </div>
  );
}
