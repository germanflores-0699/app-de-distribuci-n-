import Link from "next/link";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export default async function Panel() {
  const user = await requireUser();
  const org = user.organization;

  if (org.kind === "SHOP") {
    const brands = await db.organization.findMany({
      where: { kind: "BRAND", products: { some: { published: true } } },
      include: { products: { where: { published: true }, include: { category: true } } },
      orderBy: { createdAt: "desc" },
    });
    const invitedFirst = brands.sort((a, b) =>
      a.id === org.invitedById ? -1 : b.id === org.invitedById ? 1 : 0,
    );
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Hola, {org.name}</h1>
        <p className="text-stone-600">
          Estas son las marcas del mercado. Los pedidos dentro de la app llegan en la siguiente etapa.
        </p>
        {invitedFirst.map((b) => (
          <div key={b.id} className="card">
            <h2 className="text-xl font-semibold">
              {b.name}
              {b.id === org.invitedById && (
                <span className="ml-2 rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Te invitó</span>
              )}
            </h2>
            <p className="text-sm text-stone-500">{b.city}</p>
            <ul className="mt-2 list-disc pl-5">
              {b.products.map((p) => (
                <li key={p.id}>
                  {p.name} <span className="text-stone-500">· {p.category?.name ?? "Sin categoría"}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  const [products, invite, shopsInvited] = await Promise.all([
    db.product.findMany({
      where: { organizationId: org.id },
      include: { category: true },
      orderBy: { createdAt: "desc" },
    }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.organization.count({ where: { invitedById: org.id } }),
  ]);
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-bold">{org.name}</h1>
        <Link href="/panel/directorio" className="btn-secondary ml-auto">Directorio</Link>
        <Link href="/panel/productos/nuevo" className="btn">Subir producto</Link>
      </div>

      {invite && (
        <div className="card space-y-2">
          <h2 className="font-semibold">Tu link para registrar comercios</h2>
          <p className="text-sm text-stone-600">
            Compártelo por WhatsApp, correo o Instagram. Los comercios que se registren con él quedan ligados a tu marca.
          </p>
          <code className="block break-all rounded bg-stone-100 px-3 py-2">{`${base}/registro/${invite.token}`}</code>
          <p className="text-sm text-stone-500">Comercios registrados con tu link: {shopsInvited}</p>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">Tus productos</h2>
        {products.length === 0 && (
          <p className="text-stone-600">Todavía no subes productos. Sube el primero para ver dónde venderlo.</p>
        )}
        {products.map((p) => (
          <Link key={p.id} href={`/panel/productos/${p.id}`} className="card block hover:border-emerald-600">
            <div className="font-semibold">{p.name}</div>
            <div className="text-sm text-stone-500">{p.category?.name ?? "Sin categoría"}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
