import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { CONTACT_STATUS } from "@/lib/contacts";
import { CHANNEL_LABEL } from "@/lib/outreach";
import { splitList } from "@/lib/text";
import { whatsappLink } from "@/lib/trials";
import { Avatar, Icon } from "@/components/ui";
import { CopyLink } from "@/components/CopyLink";

export default async function ContactsPage() {
  const user = await requireBrand();
  const contacts = await db.contactRequest.findMany({
    where: { brandId: user.organizationId },
    include: { place: { include: { claimedBy: true } }, product: true },
    orderBy: [{ lastContactAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take: 300,
  });
  const answered = contacts.filter((c) => c.status === "INTERESTED").length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Comercios que contactaste</h1>
        <p className="text-muted">
          {contacts.length} {contacts.length === 1 ? "solicitud" : "solicitudes"} · {answered} con interés.
          Si el comercio ya está en MU9, le llega a su panel. Si todavía no, le llega en cuanto se registre, y mientras puedes escribirle tú.
        </p>
      </div>

      {contacts.length === 0 && (
        <div className="card text-center text-muted">
          Aún no contactas a ningún comercio. Abre uno de tus productos y pica <strong className="text-ink">Contactar</strong> en los lugares que te proponemos.
        </div>
      )}

      <div className="space-y-3">
        {contacts.map((c) => {
          const inApp = !!c.place.claimedBy;
          const wa = !inApp ? whatsappLink(c.place.phone, c.message) : null;
          return (
            <div key={c.id} className="card space-y-3 p-5">
              <div className="flex items-center gap-3">
                <Avatar name={c.place.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{c.place.name}</p>
                  <p className="flex items-center gap-1 truncate text-sm text-muted"><Icon name="pin" className="h-3.5 w-3.5" />{c.place.city}{c.product ? ` · ${c.product.name}` : ""}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${c.status === "INTERESTED" ? "bg-emerald-500/15 text-emerald-300" : c.status === "DECLINED" || c.status === "OPTED_OUT" ? "bg-white/10 text-muted" : "bg-brand-700/25 text-brand-200"}`}>
                  {CONTACT_STATUS[c.status]}
                </span>
              </div>
              {c.channels && (
                <p className="text-xs text-muted">
                  Por {splitList(c.channels).map((ch) => CHANNEL_LABEL[ch] ?? ch).join(", ")}
                  {c.lastContactAt && ` · ${c.lastContactAt.toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`}
                </p>
              )}
              <p className="line-clamp-4 rounded-2xl bg-canvas p-3 text-sm break-words whitespace-pre-line text-muted">{c.message}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {c.status === "OPTED_OUT" ? (
                  <span className="text-muted">Pidió no recibir mensajes. No le escribas.</span>
                ) : inApp ? (
                  <span className="text-muted">Le llegó a su panel en MU9.</span>
                ) : (
                  <>
                    <span className="text-muted">Aún no está en MU9. Le llega cuando se registre.</span>
                    {wa && (
                      <a href={wa} target="_blank" rel="noreferrer" className="btn-sm btn bg-[#25D366] text-white hover:bg-[#1ebe5a]">
                        <Icon name="whatsapp" className="h-4 w-4" /> Escribirle
                      </a>
                    )}
                    <CopyLink url={c.message} label="Copiar mensaje" className="btn-secondary btn-sm" />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
