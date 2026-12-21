import Link from "next/link";
import { db } from "@/lib/db";
import { stripeEnabled } from "@/lib/stripe";
import { listStoreProducts, type StoreProduct } from "@/lib/store";
import { onboardingStatus } from "@/lib/connect";
import { productImageUrl } from "@/lib/images";
import { mxn } from "@/lib/commission";
import { Avatar, ProductVisual } from "@/components/ui";
import { buyProduct } from "./actions";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "sin-stripe": "La tienda todavía no está conectada a Stripe.",
  marca: "Esta marca todavía no termina de activar sus cobros. Intenta más tarde.",
  pago: "No se pudo abrir la página de pago. Intenta de nuevo.",
};

/**
 * Tienda de Mu9: todos los productos que las marcas pusieron a la venta (leídos de Stripe) y todas
 * las marcas con cuenta conectada. Cada compra se paga en el Checkout de Stripe; el dinero va a la
 * marca y Mu9 se queda su comisión.
 */
export default async function Store({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const on = stripeEnabled();
  let products: StoreProduct[] = [];
  let failed = false;
  if (on) products = await listStoreProducts().catch((e) => (console.error("Stripe: no se pudo leer la tienda", e), (failed = true), []));

  // Marcas con cuenta conectada, con su estado leído de Stripe en el momento.
  const brands = await db.organization.findMany({
    where: { kind: "BRAND", stripeAccountId: { not: null } },
    select: { id: true, name: true, city: true, state: true, stripeAccountId: true },
    orderBy: { name: "asc" },
    take: 60,
  });
  const ready = new Map<string, boolean>(
    on
      ? await Promise.all(brands.map(async (b) => [b.stripeAccountId!, await onboardingStatus(b.stripeAccountId!).then((s) => s.readyToReceivePayments).catch(() => false)] as const))
      : [],
  );
  const brandByAccount = new Map(brands.map((b) => [b.stripeAccountId!, b]));
  const mu9 = await db.product.findMany({
    where: { id: { in: products.map((p) => p.mu9ProductId).filter((x): x is string => !!x) } },
    select: { id: true, imageUpdatedAt: true, category: { select: { slug: true } } },
  });
  const mu9ById = new Map(mu9.map((p) => [p.id, p]));

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-[2rem] bg-night text-white">
        <div className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-brand-700/60 blur-3xl" />
        <div className="relative space-y-3 p-6 md:p-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15">
            <span className="h-2 w-2 rounded-full bg-sky-accent" /> {products.length} {products.length === 1 ? "producto" : "productos"} de {brands.length} {brands.length === 1 ? "marca" : "marcas"}
          </span>
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight md:text-6xl">
            Tienda <span className="text-sky-accent">Mu9</span>
          </h1>
          <p className="max-w-xl text-white/70">Compra directo a marcas nuevas de México. Pagas seguro con tarjeta en Stripe.</p>
        </div>
      </section>

      {error && ERRORS[error] && <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">{ERRORS[error]}</p>}
      {!on && <p className="card text-muted">La tienda abre en cuanto Mu9 termine de conectar Stripe.</p>}
      {failed && <p className="card text-red-300">No pudimos cargar los productos. Intenta de nuevo en un momento.</p>}

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold tracking-tight">Productos</h2>
        {on && !failed && products.length === 0 && <p className="card text-muted">Todavía no hay productos a la venta.</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const brand = brandByAccount.get(p.stripeAccountId);
            const local = p.mu9ProductId ? mu9ById.get(p.mu9ProductId) : undefined;
            const canBuy = ready.get(p.stripeAccountId) ?? false;
            return (
              <article key={p.stripeProductId} className="card flex flex-col gap-3">
                <ProductVisual slug={local?.category?.slug} image={local ? productImageUrl(local) : null} className="aspect-[4/3] w-full rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-muted">{brand?.name ?? "Marca en Mu9"}</div>
                  <h3 className="text-lg leading-tight font-bold">{p.name}</h3>
                  {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>}
                </div>
                <form action={buyProduct} className="flex items-center gap-2">
                  <input type="hidden" name="stripeProductId" value={p.stripeProductId} />
                  <span className="text-xl font-extrabold">{mxn(p.unitAmount / 100)}</span>
                  <input type="number" name="quantity" min={1} max={99} defaultValue={1} aria-label="Piezas" className="input ml-auto w-20 py-2 text-center" />
                  <button className="btn btn-sm" disabled={!canBuy}>{canBuy ? "Comprar" : "Pronto"}</button>
                </form>
              </article>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold tracking-tight">Marcas</h2>
        {brands.length === 0 ? (
          <p className="card text-muted">Todavía no hay marcas con cobros activos.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {brands.map((b) => (
              <div key={b.id} className="card flex items-center gap-3">
                <Avatar name={b.name} className="h-10 w-10 rounded-2xl" />
                <div className="min-w-0">
                  <div className="truncate font-bold">{b.name}</div>
                  <div className="text-xs text-muted">
                    {[b.city, b.state].filter(Boolean).join(", ") || "México"} · {ready.get(b.stripeAccountId!) ? "Recibe pagos" : "Activando cobros"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-sm text-muted">¿Tienes una marca? <Link href="/registro/marcas" className="underline">Súmate a Mu9</Link>.</p>
      </section>
    </div>
  );
}
