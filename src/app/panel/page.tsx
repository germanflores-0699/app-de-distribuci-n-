import Link from "next/link";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { OPEN_STATUSES, TRIAL_STATUS, coverageLabel, offerSummary, shipsTo } from "@/lib/trials";

export default async function Panel({ searchParams }: { searchParams: Promise<{ bienvenida?: string; prueba?: string }> }) {
  const user = await requireUser();
  const org = user.organization;
  const sp = await searchParams;

  if (org.kind === "SHOP") {
    const [brands, trials] = await Promise.all([
      db.organization.findMany({
        where: { kind: "BRAND", products: { some: { published: true } } },
        include: {
          products: { where: { published: true }, include: { category: true } },
          trialOffer: true,
          inviteLinks: { where: { kind: "SHOP" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.trialRequest.findMany({ where: { shopId: org.id }, include: { brand: true }, orderBy: { createdAt: "desc" } }),
    ]);
    const openWith = new Set(trials.filter((t) => OPEN_STATUSES.includes(t.status)).map((t) => t.brandId));
    const invitedFirst = brands.sort((a, b) =>
      a.id === org.invitedById ? -1 : b.id === org.invitedById ? 1 : 0,
    );
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Hola, {org.name}</h1>
        {(sp.bienvenida || sp.prueba) && (
          <p className="card bg-emerald-50 text-emerald-900">
            {trials.length > 0
              ? "Listo, recibimos tu solicitud. La marca la revisa y te avisa cuando la envíe."
              : "Listo, ya tienes cuenta."}
          </p>
        )}

        {trials.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xl font-semibold">Tus pruebas</h2>
            {trials.map((t) => (
              <div key={t.id} className="card flex flex-wrap items-center gap-2">
                <span className="font-medium">{t.brand.name}</span>
                <span className="ml-auto text-sm">{TRIAL_STATUS[t.status]}</span>
              </div>
            ))}
          </section>
        )}

        <h2 className="text-xl font-semibold">Marcas del mercado</h2>
        {invitedFirst.map((b) => {
          const canAsk = b.trialOffer?.active && b.inviteLinks[0] && !openWith.has(b.id) && shipsTo(b, org.state);
          return (
            <div key={b.id} className="card space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-semibold">{b.name}</h3>
                {b.id === org.invitedById && (
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Te invitó</span>
                )}
                {canAsk && (
                  <Link href={`/registro/${b.inviteLinks[0].token}`} className="btn ml-auto">Pedir prueba</Link>
                )}
              </div>
              <p className="text-sm text-stone-500">{b.city}{b.state ? `, ${b.state}` : ""} · Envía a: {coverageLabel(b)}</p>
              {b.trialOffer?.active && (
                <p className="text-sm text-emerald-800">{b.trialOffer.title}{offerSummary(b.trialOffer) ? ` · ${offerSummary(b.trialOffer)}` : ""}</p>
              )}
              <ul className="list-disc pl-5">
                {b.products.map((p) => (
                  <li key={p.id}>
                    {p.name} <span className="text-stone-500">· {p.category?.name ?? "Sin categoría"}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    );
  }

  const [products, invite, shopsInvited, offer, trialCounts] = await Promise.all([
    db.product.findMany({
      where: { organizationId: org.id },
      include: { category: true },
      orderBy: { createdAt: "desc" },
    }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.organization.count({ where: { invitedById: org.id } }),
    db.trialOffer.findUnique({ where: { organizationId: org.id } }),
    db.trialRequest.groupBy({ by: ["status"], where: { brandId: org.id }, _count: true }),
  ]);
  const counts = Object.fromEntries(trialCounts.map((s) => [s.status, s._count]));
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold">{org.name}</h1>
        <Link href="/panel/directorio" className="btn-secondary ml-auto">Directorio</Link>
        <Link href="/panel/productos/nuevo" className="btn">Subir producto</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {invite && (
          <div className="card space-y-2">
            <h2 className="font-semibold">Tu link para que te pidan prueba</h2>
            <p className="text-sm text-stone-600">
              Compártelo por WhatsApp, correo o Instagram. El negocio se registra, deja su dirección y te pide la prueba.
            </p>
            <code className="block break-all rounded bg-stone-100 px-3 py-2">{`${base}/registro/${invite.token}`}</code>
            <p className="text-sm text-stone-500">Negocios registrados con tu link: {shopsInvited}</p>
          </div>
        )}
        <div className="card space-y-2">
          <div className="flex items-center">
            <h2 className="font-semibold">Oferta de prueba</h2>
            <Link href="/panel/oferta" className="ml-auto text-sm underline">Editar</Link>
          </div>
          {offer ? (
            <>
              <p>{offer.title} {offer.active ? "" : <span className="text-sm text-stone-500">(pausada)</span>}</p>
              {offerSummary(offer) && <p className="text-sm text-stone-600">{offerSummary(offer)}</p>}
            </>
          ) : (
            <p className="text-sm text-amber-800">Todavía no tienes oferta. Configúrala para que tu link pida la prueba.</p>
          )}
          <p className="text-sm text-stone-500">Envías a: {coverageLabel(org)}</p>
        </div>
      </div>

      <Link href="/panel/pruebas" className="card flex flex-wrap items-center gap-4 hover:border-emerald-600">
        <h2 className="font-semibold">Solicitudes de prueba</h2>
        {["REQUESTED", "APPROVED", "SHIPPED", "RECEIVED"].map((s) => (
          <span key={s} className="text-sm text-stone-600">
            {TRIAL_STATUS[s]}: <strong>{counts[s] ?? 0}</strong>
          </span>
        ))}
        <span className="ml-auto text-sm underline">Ver todas</span>
      </Link>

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
