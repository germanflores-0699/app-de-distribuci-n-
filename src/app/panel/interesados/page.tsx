import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { productImageUrl } from "@/lib/images";
import { baseUrl } from "@/lib/share";
import { Avatar, Icon, ProductVisual, Stat } from "@/components/ui";

const KIND: Record<string, { label: string; cls: string }> = {
  LIKE: { label: "Me interesa", cls: "bg-brand-700 text-white" },
  SAVE: { label: "Lo guardó", cls: "bg-sky-accent/15 text-sky-accent" },
};

/** Negocios que marcaron "Me interesa" o guardaron un producto de la marca en Descubre. */
export default async function Interested() {
  const user = await requireBrand();
  const org = user.organization;
  const [swipes, passes, invite, followers] = await Promise.all([
    db.productSwipe.findMany({
      where: { product: { organizationId: org.id }, kind: { in: ["LIKE", "SAVE"] } },
      include: { product: { include: { category: true } }, organization: true },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
    db.productSwipe.count({ where: { product: { organizationId: org.id }, kind: "PASS" } }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.brandFollow.findMany({ where: { brandId: org.id }, include: { follower: true }, orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  const trialLink = invite ? `${await baseUrl()}/registro/${invite.token}` : null;
  const likes = swipes.filter((s) => s.kind === "LIKE").length;
  const seen = swipes.length + passes;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Seguidores e interesados</h1>
        <p className="text-muted">Negocios que vieron tu producto en Descubre y lo marcaron con “me interesa” o lo guardaron. Escríbeles o mándales tu link de prueba.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Seguidores" value={followers.length} icon="user" />
        <Stat label="Me interesa" value={likes} icon="check" />
        <Stat label="Guardado" value={swipes.length - likes} icon="bookmark" />
        <Stat label="Tasa de interés" value={seen ? `${Math.round((swipes.length / seen) * 100)}%` : "—"} icon="chart" />
      </div>

      {followers.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight">Te siguen</h2>
          <div className="no-scrollbar flex gap-4 overflow-x-auto">
            {followers.map((f) => (
              <div key={f.id} className="w-20 shrink-0 space-y-1 text-center" title={[f.follower.city, f.follower.state].filter(Boolean).join(", ")}>
                <Avatar name={f.follower.name} className="mx-auto h-14 w-14 rounded-full text-lg" />
                <div className="truncate text-xs font-semibold">{f.follower.name}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {swipes.length === 0 ? (
        <div className="card py-14 text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-accent/15 text-sky-accent"><Icon name="cards" className="h-7 w-7" /></span>
          <p className="font-bold">Todavía nadie marca tus productos</p>
          <p className="text-sm text-muted">Tus productos ya aparecen en Descubre. Una buena foto y una oferta de prueba ayudan mucho.</p>
          <div className="mt-5 flex justify-center gap-2">
            <Link href="/panel/oferta" className="btn-secondary btn-sm">Oferta de prueba</Link>
            <Link href="/descubre" className="btn btn-sm">Ver Descubre</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {swipes.map((s) => {
            const o = s.organization;
            const contact = o.phone
              ? `https://wa.me/${o.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola ${o.name}, vi que te interesó ${s.product.name} en Mu9.${trialLink ? ` Pide tu prueba aquí: ${trialLink}` : ""}`)}`
              : null;
            return (
              <div key={s.id} className="flex flex-wrap items-center gap-4 rounded-3xl bg-surface p-4 ring-1 ring-white/5">
                <Avatar name={o.name} className="h-12 w-12 text-lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{o.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${KIND[s.kind]?.cls}`}>{KIND[s.kind]?.label}</span>
                    {o.kind === "BRAND" && <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-bold text-muted">Marca</span>}
                  </div>
                  <div className="text-sm text-muted">{[o.city, o.state].filter(Boolean).join(", ") || "Sin ciudad"} · {s.updatedAt.toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</div>
                </div>
                <div className="flex items-center gap-2">
                  <ProductVisual slug={s.product.category?.slug} image={productImageUrl(s.product)} className="h-10 w-10 !rounded-xl" />
                  <span className="max-w-40 truncate text-sm">{s.product.name}</span>
                </div>
                {contact && (
                  <a href={contact} target="_blank" rel="noreferrer" className="btn btn-sm bg-[#25D366] text-white hover:bg-[#1ebe5a]">
                    <Icon name="whatsapp" className="h-4 w-4" /> Escribir
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
