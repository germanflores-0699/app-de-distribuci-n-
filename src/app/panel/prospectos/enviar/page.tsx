import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { MAX_BATCH, draftEmail } from "@/lib/outreach";
import { offerSummary } from "@/lib/trials";
import { type Search, emailableWhere, readFilters, toQuery } from "../filters";
import { SendForm } from "./send-form";

export const maxDuration = 300; // un lote de 50 correos tarda alrededor de un minuto

/** Revisión del lote antes de enviar: a quién le llega y qué dice el correo. */
export default async function ReviewBatch({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireBrand();
  const org = user.organization;
  const sp = await searchParams;
  const account = await db.emailAccount.findUnique({ where: { organizationId: org.id } });
  if (!account?.verifiedAt) redirect("/panel/correo");

  const products = await db.product.findMany({ where: { organizationId: org.id }, include: { category: true }, orderBy: { createdAt: "asc" } });
  const product = products.find((p) => p.id === sp.producto) ?? products[0] ?? null;
  const f = readFilters(sp, org.state, product, org.city);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [sentToday, offer, invite] = await Promise.all([
    db.outboundEmail.count({ where: { brandId: org.id, status: "SENT", createdAt: { gte: startOfDay } } }),
    db.trialOffer.findUnique({ where: { organizationId: org.id } }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
  ]);
  const left = Math.max(0, account.dailyLimit - sentToday);
  const rows = await db.place.findMany({
    where: emailableWhere(f, org.id),
    orderBy: { name: "asc" },
    take: Math.min(left, MAX_BATCH),
    select: { id: true, name: true, email: true, city: true },
  });

  const h = await headers();
  const link = invite ? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/registro/${invite.token}` : null;
  const sample = draftEmail({
    brand: org.name,
    sender: account.fromName,
    product: product?.name ?? null,
    place: rows[0]?.name ?? "Cafetería La Esquina",
    city: rows[0]?.city ?? f.city,
    offer: offer?.active ? offerSummary(offer) || null : null,
    link,
    unsubscribeUrl: "(link para darse de baja)",
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/panel/prospectos${toQuery(f, product?.id ?? null)}`} className="text-sm text-muted hover:text-ink">← Comercios</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Revisa y aprueba el envío</h1>
        <p className="text-muted">
          Sale desde <strong className="text-ink">{account.fromEmail}</strong>. Hoy puedes mandar {left} más (límite {account.dailyLimit}). Cada lote es de hasta {MAX_BATCH}.
        </p>
      </div>

      <div className="card space-y-2">
        <p className="label">Así le llega al primero · el nombre cambia en cada correo</p>
        <p className="font-bold">{sample.subject}</p>
        <p className="rounded-2xl bg-canvas p-4 text-sm whitespace-pre-line text-muted">{sample.body}</p>
        {product && products.length > 1 && <p className="text-xs text-muted">Producto: {product.name}. Cámbialo en la pantalla anterior.</p>}
      </div>

      <SendForm
        rows={rows.map((r) => ({ ...r, email: r.email ?? "" }))}
        productId={product?.id ?? null}
        emptyText={left === 0 ? "Ya llegaste a tu límite de hoy. Sigue mañana." : "No quedan comercios con correo sin contactar con estos filtros."}
      />
    </div>
  );
}
