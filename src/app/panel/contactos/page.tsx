import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { CONTACT_STATUS } from "@/lib/contacts";
import { channelsSummary, describeEvent } from "@/lib/contact-history";
import { whatsappLink } from "@/lib/trials";
import { Avatar, Icon } from "@/components/ui";
import { CopyLink } from "@/components/CopyLink";
import { StatusButtons } from "./status-buttons";

const TZ = "America/Mexico_City";
const when = (d: Date) =>
  d.toLocaleString("es-MX", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const TONE: Record<string, string> = {
  sure: "bg-emerald-400",
  unsure: "bg-amber-400",
  bad: "bg-red-400",
  info: "bg-brand-400",
};

const FILTERS: [string, string][] = [
  ["", "Todos"],
  ["email", "Correo"],
  ["whatsapp", "WhatsApp"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["app", "Mu9"],
  ["respondieron", "Respondieron"],
];

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const user = await requireBrand();
  const brandId = user.organizationId;
  const ver = (await searchParams).ver ?? "";
  const where = {
    brandId,
    ...(ver === "respondieron"
      ? { status: { in: ["REPLIED", "INTERESTED", "DECLINED"] } }
      : ver
        ? { events: { some: { channel: ver } } }
        : {}),
  };

  const [contacts, total, stats, replied, interested, failedEmails] = await Promise.all([
    db.contactRequest.findMany({
      where,
      include: { place: { include: { claimedBy: true } }, product: true, events: { orderBy: { createdAt: "desc" } } },
      orderBy: [{ lastContactAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      take: 300,
    }),
    db.contactRequest.count({ where: { brandId } }),
    db.contactEvent.groupBy({ by: ["kind", "channel"], where: { contact: { brandId }, kind: { in: ["SENT", "OPENED", "IN_APP"] } }, _count: true }),
    db.contactRequest.count({ where: { brandId, status: { in: ["REPLIED", "INTERESTED", "DECLINED"] } } }),
    db.contactRequest.count({ where: { brandId, status: "INTERESTED" } }),
    // Correos que no salieron a comercios que nunca recibieron nada (siguen disponibles para otro envío)
    db.outboundEmail.findMany({
      where: { brandId, status: "FAILED", place: { contacts: { none: { brandId } } } },
      include: { place: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  const count = (kind: string, channel?: string) =>
    stats.filter((s) => s.kind === kind && (!channel || s.channel === channel)).reduce((a, s) => a + s._count, 0);

  const tiles = [
    { label: "Correos enviados", value: count("SENT", "email"), hint: "Confirmados por tu correo" },
    { label: "WhatsApp abiertos", value: count("OPENED", "whatsapp"), hint: "Confírmalos en tu WhatsApp" },
    { label: "DMs abiertos", value: count("OPENED", "instagram") + count("OPENED", "facebook"), hint: "Instagram y Facebook" },
    { label: "Respondieron", value: replied, hint: `${interested} con interés` },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Comercios que contactaste</h1>
        <p className="text-muted">
          {total} {total === 1 ? "comercio" : "comercios"}. Cada uno trae su historial: por dónde le escribiste, cuándo, el mensaje exacto y qué respondió.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4">
            <div className="text-2xl font-extrabold">{t.value}</div>
            <div className="text-sm font-semibold">{t.label}</div>
            <div className="text-xs text-muted">{t.hint}</div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-canvas p-4 text-sm text-muted">
        <p className="mb-1 font-semibold text-ink">¿Cómo sé si le llegó?</p>
        <p><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-400" />Verde: confirmado. El correo salió de tu cuenta o el mensaje llegó por Mu9.</p>
        <p><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-400" />Amarillo: Mu9 abrió WhatsApp, Instagram o Facebook con el mensaje listo. Mu9 no ve tus chats; las palomitas las ves en la app.</p>
        <p><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-400" />Rojo: el correo no salió.</p>
        <p className="mt-1">Cuando un comercio te conteste, márcalo con <strong className="text-ink">Respondió</strong> o <strong className="text-ink">Le interesa</strong>; las respuestas a tus correos te llegan a tu bandeja.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([v, label]) => (
          <Link key={v} href={v ? `/panel/contactos?ver=${v}` : "/panel/contactos"}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${ver === v ? "bg-white text-night ring-white" : "text-muted ring-line hover:text-ink"}`}>
            {label}
          </Link>
        ))}
      </div>

      {failedEmails.length > 0 && !ver && (
        <details className="card border border-red-400/30 p-5">
          <summary className="cursor-pointer font-bold text-red-300">
            {failedEmails.length} {failedEmails.length === 1 ? "correo no salió" : "correos no salieron"}
          </summary>
          <p className="mt-2 text-sm text-muted">Estos comercios no recibieron nada y siguen disponibles para tu siguiente envío.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {failedEmails.map((f) => (
              <li key={f.id} className="rounded-2xl bg-canvas p-3">
                <p className="font-semibold">{f.place.name} <span className="font-normal text-muted">· {f.to} · {when(f.createdAt)}</span></p>
                {f.error && <p className="text-xs text-red-300">{f.error}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {contacts.length === 0 && (
        <div className="card text-center text-muted">
          {ver ? "No hay comercios con este filtro." : <>Aún no contactas a ningún comercio. Entra a <Link href="/panel/prospectos" className="font-semibold text-ink underline">Encontrar comercios</Link> y escríbeles desde ahí.</>}
        </div>
      )}

      <div className="space-y-3">
        {contacts.map((c) => {
          const inApp = !!c.place.claimedBy;
          const wa = !inApp ? whatsappLink(c.place.phone, c.message) : null;
          const channels = channelsSummary(c.events);
          const [latest, ...older] = c.events;
          return (
            <div key={c.id} className="card space-y-3 p-5">
              <div className="flex items-center gap-3">
                <Avatar name={c.place.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{c.place.name}</p>
                  <p className="flex items-center gap-1 truncate text-sm text-muted">
                    <Icon name="pin" className="h-3.5 w-3.5" />{c.place.city}{c.product ? ` · ${c.product.name}` : ""}
                    {channels.length > 0 && ` · Por ${channels.join(", ")}`}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${c.status === "INTERESTED" || c.status === "REPLIED" ? "bg-emerald-500/15 text-emerald-300" : c.status === "DECLINED" || c.status === "OPTED_OUT" ? "bg-white/10 text-muted" : "bg-brand-700/25 text-brand-200"}`}>
                  {CONTACT_STATUS[c.status] ?? c.status}
                </span>
              </div>

              {latest ? (
                <ol className="space-y-2">
                  <EventRow e={latest} />
                  {older.length > 0 && (
                    <li>
                      <details>
                        <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Ver historial completo ({older.length} más)</summary>
                        <ol className="mt-2 space-y-2">{older.map((e) => <EventRow key={e.id} e={e} />)}</ol>
                      </details>
                    </li>
                  )}
                </ol>
              ) : (
                <p className="line-clamp-4 rounded-2xl bg-canvas p-3 text-sm break-words whitespace-pre-line text-muted">{c.message}</p>
              )}

              {c.status === "OPTED_OUT" ? (
                <p className="text-sm text-muted">Pidió no recibir mensajes. No le escribas.</p>
              ) : (
                <>
                  <StatusButtons placeId={c.placeId} status={c.status} />
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {inApp ? (
                      <span className="text-muted">Ya está en MU9: le llega a su panel.</span>
                    ) : (
                      <>
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer" className="btn-sm btn bg-[#25D366] text-white hover:bg-[#1ebe5a]">
                            <Icon name="whatsapp" className="h-4 w-4" /> Escribirle
                          </a>
                        )}
                        <CopyLink url={c.message} label="Copiar mensaje" className="btn-secondary btn-sm" />
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EventRow({ e }: { e: { kind: string; channel: string; status: string | null; by: string; subject: string | null; message: string; error: string | null; createdAt: Date } }) {
  const d = describeEvent(e);
  return (
    <li className="flex gap-3">
      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${TONE[d.tone]}`} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm"><span className="font-semibold">{d.title}</span> <span className="text-muted">· {when(e.createdAt)}</span></p>
        {d.note && <p className="text-xs text-muted">{d.note}</p>}
        {e.error && <p className="text-xs text-red-300">{e.error}</p>}
        {(e.subject || e.message) && (
          <details className="rounded-2xl bg-canvas px-3 py-2 text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Ver mensaje enviado</summary>
            {e.subject && <p className="mt-2 font-semibold">Asunto: {e.subject}</p>}
            <p className="mt-1 break-words whitespace-pre-line text-muted">{e.message}</p>
          </details>
        )}
      </div>
    </li>
  );
}
