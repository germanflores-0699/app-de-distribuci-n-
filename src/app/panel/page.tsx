import { instagramUser, trialRequestText } from "@/lib/trial-notify";
import { productImageUrl } from "@/lib/images";
import Link from "next/link";
import { db } from "@/lib/db";
import { baseUrl } from "@/lib/share";
import { requireUser } from "@/lib/auth";
import { addReorder, reportSales } from "./desempeno/actions";
import { answerContact } from "./contactos/actions";
import { Avatar, Icon, ProductVisual, Stat } from "@/components/ui";
import { NextSteps } from "@/components/NextSteps";
import { CopyLink } from "@/components/CopyLink";
import { TrackingSteps } from "@/components/Tracking";
import { confirmReceived } from "./pruebas/actions";
import { currentStage } from "@/lib/tracking";
import { OPEN_STATUSES, TRIAL_STATUS, coverageLabel, offerSummary, shipsTo, whatsappLink } from "@/lib/trials";

export default async function Panel({ searchParams }: { searchParams: Promise<{ bienvenida?: string; prueba?: string }> }) {
  const user = await requireUser();
  const org = user.organization;
  const sp = await searchParams;

  if (org.kind === "SHOP") {
    const [brands, trials, contacts] = await Promise.all([
      db.organization.findMany({
        where: { kind: "BRAND", products: { some: { published: true } } },
        include: {
          products: { where: { published: true }, include: { category: true } },
          trialOffer: true,
          inviteLinks: { where: { kind: "SHOP" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.trialRequest.findMany({
        where: { shopId: org.id },
        include: { brand: { include: { shareCard: { select: { notifyWhatsApp: true, notifyInstagram: true } } } }, reorders: { orderBy: { createdAt: "desc" } }, events: true, labels: { where: { activeTrialId: { not: null }, status: "AWAITING" }, select: { id: true } } },
        orderBy: { createdAt: "desc" },
      }),
      org.placeId
        ? db.contactRequest.findMany({
            where: { placeId: org.placeId },
            include: { brand: { include: { inviteLinks: { where: { kind: "SHOP" }, take: 1 } } }, product: true },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
    ]);
    const openWith = new Set(trials.filter((t) => OPEN_STATUSES.includes(t.status)).map((t) => t.brandId));
    const invitedFirst = brands.sort((a, b) =>
      a.id === org.invitedById ? -1 : b.id === org.invitedById ? 1 : 0,
    );
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Hola, {org.name}</h1>
        <Link href="/descubre" className="card card-hover flex items-center gap-4 ring-1 ring-brand-600/40">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white"><Icon name="cards" className="h-6 w-6" /></span>
          <div>
            <h2 className="font-bold">Descubre productos nuevos</h2>
            <p className="text-sm text-muted">Desliza marcas de México y del mundo y pide la prueba de las que te gusten.</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        {(sp.bienvenida || sp.prueba) && (
          <div className="card space-y-3 bg-brand-700/15 text-brand-200">
            <p>
              {trials.length > 0
                ? `Listo, ${trials[0].brand.name} ya recibió tu solicitud en su panel. La revisa y te avisa cuando la envíe.`
                : "Listo, ya tienes cuenta."}
            </p>
            {trials[0] && <NotifyBrandButtons trial={trials[0]} shopName={org.name} />}
          </div>
        )}

        {contacts.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xl font-extrabold tracking-tight">Marcas que quieren entrar a tu negocio</h2>
            {contacts.map((c) => (
              <div key={c.id} className="card space-y-3">
                <div className="flex items-center gap-3">
                  <Avatar name={c.brand.name} />
                  <div className="min-w-0">
                    <p className="font-bold">{c.brand.name}</p>
                    {c.product && <p className="truncate text-sm text-muted">{c.product.name}</p>}
                  </div>
                </div>
                <p className="rounded-2xl bg-canvas p-3 text-sm break-words">{c.message}</p>
                {c.status === "SENT" ? (
                  <div className="flex flex-wrap gap-2">
                    {c.brand.inviteLinks[0] ? (
                      <form action={answerContact.bind(null, c.id, true)}>
                        <button className="btn-brand btn-sm">Me interesa</button>
                      </form>
                    ) : null}
                    <form action={answerContact.bind(null, c.id, false)}>
                      <button className="btn-secondary btn-sm">No por ahora</button>
                    </form>
                  </div>
                ) : c.status === "INTERESTED" && c.brand.inviteLinks[0] ? (
                  <Link href={`/registro/${c.brand.inviteLinks[0].token}`} className="btn btn-sm">Pedir mi prueba</Link>
                ) : (
                  <p className="text-sm text-muted">Respondiste: no por ahora.</p>
                )}
              </div>
            ))}
          </section>
        )}

        {trials.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xl font-extrabold tracking-tight">Tus pruebas</h2>
            {trials.map((t) => (
              <div key={t.id} className="card space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t.brand.name}</span>
                  <span className="ml-auto text-sm">{TRIAL_STATUS[t.status]}</span>
                </div>
                {["APPROVED", "SHIPPED"].includes(t.status) && (
                  <div className="space-y-3">
                    <TrackingSteps stage={currentStage(t.status, t.events)} />
                    {t.status === "APPROVED" && t.labels.length > 0 && <p className="text-sm text-muted">Tu prueba está lista. Elige la paquetería y paga tu envío para que salga.</p>}
                    <div className="flex flex-wrap gap-2">
                      {t.status === "APPROVED" && t.labels.length > 0 && <Link href={`/envio/${t.trackingCode}`} className="btn btn-sm">Pagar mi envío</Link>}
                      <Link href={`/rastreo/${t.trackingCode}`} className={t.status === "APPROVED" && t.labels.length > 0 ? "btn-secondary btn-sm" : "btn btn-sm"}>Rastrear mi envío</Link>
                      {t.status === "SHIPPED" && (
                        <form action={confirmReceived}>
                          <input type="hidden" name="id" value={t.id} />
                          <button className="btn-secondary btn-sm">Ya lo recibí</button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
                {t.status === "RECEIVED" && (
                  <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                    <form action={reportSales} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="trialId" value={t.id} />
                      <label htmlFor={`sold-${t.id}`} className="text-sm">
                        ¿Cuántas piezas has vendido{t.sentUnits ? ` de ${t.sentUnits}` : ""}?
                      </label>
                      <input id={`sold-${t.id}`} name="soldUnits" type="number" min={0} max={t.sentUnits || undefined}
                        defaultValue={t.soldUnits ?? ""} className="input w-24!" required />
                      <button className="btn-secondary">Guardar</button>
                    </form>
                    <form action={addReorder} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="trialId" value={t.id} />
                      <input name="units" type="number" min={1} placeholder="Piezas" className="input w-24!" required />
                      <button className="btn">Volver a pedir</button>
                    </form>
                  </div>
                )}
                {t.reorders.map((o) => (
                  <p key={o.id} className="text-sm text-muted">
                    Pediste {o.units} piezas el {o.createdAt.toLocaleDateString("es-MX")} ·{" "}
                    {o.status === "DELIVERED" ? "entregado" : "la marca lo está preparando"}
                  </p>
                ))}
              </div>
            ))}
          </section>
        )}

        <h2 className="text-xl font-extrabold tracking-tight">Marcas del mercado</h2>
        {invitedFirst.map((b) => {
          const canAsk = b.trialOffer?.active && b.inviteLinks[0] && !openWith.has(b.id) && shipsTo(b, org.state);
          return (
            <div key={b.id} className="card space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-extrabold tracking-tight">{b.name}</h3>
                {b.id === org.invitedById && (
                  <span className="rounded bg-brand-700/25 px-2 py-0.5 text-xs text-brand-200">Te invitó</span>
                )}
                {canAsk && (
                  <Link href={`/registro/${b.inviteLinks[0].token}`} className="btn ml-auto">Pedir prueba</Link>
                )}
              </div>
              <p className="text-sm text-muted">{b.city}{b.state ? `, ${b.state}` : ""} · Envía a: {coverageLabel(b)}</p>
              {b.trialOffer?.active && (
                <p className="text-sm text-brand-200">{b.trialOffer.title}{offerSummary(b.trialOffer) ? ` · ${offerSummary(b.trialOffer)}` : ""}</p>
              )}
              <ul className="list-disc pl-5">
                {b.products.map((p) => (
                  <li key={p.id}>
                    {p.name} <span className="text-muted">· {p.category?.name ?? "Sin categoría"}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    );
  }

  const [products, invite, shopsInvited, offer, trialCounts, contactCount, interested] = await Promise.all([
    db.product.findMany({
      where: { organizationId: org.id },
      include: { category: true },
      orderBy: { createdAt: "desc" },
    }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.organization.count({ where: { invitedById: org.id } }),
    db.trialOffer.findUnique({ where: { organizationId: org.id } }),
    db.trialRequest.groupBy({ by: ["status"], where: { brandId: org.id }, _count: true }),
    db.contactRequest.count({ where: { brandId: org.id } }),
    db.productSwipe.findMany({
      where: { product: { organizationId: org.id }, kind: { in: ["LIKE", "SAVE"] } },
      distinct: ["organizationId"],
      select: { organizationId: true },
    }),
  ]);
  const interestedCount = interested.length;
  const counts = Object.fromEntries(trialCounts.map((s) => [s.status, s._count]));
  const base = await baseUrl();

  const totalTrials = Object.values(counts).reduce((a: number, b) => a + Number(b), 0);
  const shareLink = invite ? `${base}/registro/${invite.token}` : null;
  const onboarding = !offer || products.length === 0 || shopsInvited === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={org.name} className="h-14 w-14 text-xl" />
        <div>
          <p className="text-sm font-medium text-muted">Hola de nuevo</p>
          <h1 className="text-3xl font-extrabold tracking-tight">{org.name}</h1>
        </div>
        <div className="ml-auto flex gap-2">
          <Link href="/panel/prospectos" className="btn-secondary btn-sm"><Icon name="search" className="h-4 w-4" /> Encontrar comercios</Link>
          <Link href="/panel/productos/nuevo" className="btn-brand btn-sm"><Icon name="plus" className="h-4 w-4" /> Subir producto</Link>
        </div>
      </div>

      {onboarding && (
        <NextSteps s={{ brandName: org.name, hasOffer: !!offer, firstProductId: products[0]?.id ?? null, shareLink, shopsInvited }} />
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Productos" value={products.length} icon="box" />
        <Stat label="Negocios con tu link" value={shopsInvited} icon="store" />
        <Stat label="Pruebas" value={totalTrials} icon="gift" />
        <Stat label="Enviadas" value={(counts.SHIPPED ?? 0) + (counts.RECEIVED ?? 0)} icon="truck" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {shareLink && (
          <div className="relative overflow-hidden rounded-3xl bg-night p-6 text-white">
            <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-brand-700/60 blur-2xl" />
            <div className="relative space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white/70"><Icon name="link" className="h-4 w-4" /> Tu link de prueba</div>
              <p className="text-lg font-bold">Compártelo y los negocios te piden la prueba solos.</p>
              <code className="block truncate rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-white/15">{shareLink}</code>
              <a href={`https://wa.me/?text=${encodeURIComponent(`Pide una prueba de ${org.name} aquí: ${shareLink}`)}`} target="_blank" rel="noreferrer"
                className="btn bg-white text-night hover:bg-white/90 btn-sm"><Icon name="whatsapp" className="h-4 w-4" /> Compartir por WhatsApp</a>
              <CopyLink url={shareLink} className="btn btn-sm ml-2 bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20" />
              <Link href="/panel/link" className="block text-sm font-semibold text-white/70 underline-offset-4 hover:text-white hover:underline">Diseñar mi link y mi propuesta</Link>
            </div>
          </div>
        )}
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-700/15 text-brand-400"><Icon name="gift" /></span>
            <h2 className="font-bold">Oferta de prueba</h2>
            <Link href="/panel/oferta" className="ml-auto text-sm font-semibold underline-offset-4 hover:underline">Editar</Link>
          </div>
          {offer ? (
            <>
              <p className="text-lg font-bold">{offer.title} {offer.active ? "" : <span className="text-sm font-medium text-muted">(pausada)</span>}</p>
              {offerSummary(offer) && <p className="text-sm text-muted">{offerSummary(offer)}</p>}
            </>
          ) : (
            <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">Todavía no tienes oferta. Configúrala para que tu link pida la prueba.</p>
          )}
          <p className="flex items-center gap-1.5 text-sm text-muted"><Icon name="truck" className="h-4 w-4" /> Envías a: {coverageLabel(org)}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Link href="/panel/pruebas" className="card card-hover space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="font-bold">Solicitudes de prueba</h2>
            <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {["REQUESTED", "APPROVED", "SHIPPED", "RECEIVED"].map((s) => (
              <div key={s} className="rounded-2xl bg-canvas p-3 text-center">
                <div className="text-2xl font-extrabold">{counts[s] ?? 0}</div>
                <div className="text-[11px] leading-tight font-medium text-muted">{TRIAL_STATUS[s]}</div>
              </div>
            ))}
          </div>
        </Link>
        <Link href="/panel/prospectos" className="card card-hover flex items-center gap-4 ring-1 ring-brand-600/40">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white"><Icon name="search" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">Encuentra miles de comercios</h2>
            <p className="text-sm text-muted">Negocios reales de todo México y mensajes listos por WhatsApp, correo y redes</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        <Link href="/panel/envios" className="card card-hover flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300"><Icon name="truck" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">Tus envíos en el mapa</h2>
            <p className="text-sm text-muted">Dónde va cada prueba, como rastreo de paquetería</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        <Link href="/panel/clientes" className="card card-hover flex items-center gap-4 ring-1 ring-emerald-400/30">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300"><Icon name="user" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">Tus clientes</h2>
            <p className="text-sm text-muted">Activos, nuevos e interesados, con su tarjeta guardada</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        <Link href="/panel/cobros" className="card card-hover flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300"><Icon name="coin" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">Ventas y comisión</h2>
            <p className="text-sm text-muted">Tus recompras del mes y lo que le toca a Mu9</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        <Link href="/panel/contactos" className="card card-hover flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-700/25 text-brand-200"><Icon name="sparkle" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">Comercios que contactaste</h2>
            <p className="text-sm text-muted">{contactCount} {contactCount === 1 ? "solicitud" : "solicitudes"} · quién respondió</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        <Link href="/panel/interesados" className="card card-hover flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-accent/15 text-sky-accent"><Icon name="cards" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">Seguidores e interesados</h2>
            <p className="text-sm text-muted">{interestedCount} {interestedCount === 1 ? "negocio marcó" : "negocios marcaron"} tu producto con “me interesa” o lo guardaron</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
        <Link href="/panel/desempeno" className="card card-hover flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white"><Icon name="chart" className="h-7 w-7" /></span>
          <div>
            <h2 className="font-bold">¿Dónde se mueve tu producto?</h2>
            <p className="text-sm text-muted">Ventas de cada prueba y quién volvió a pedir</p>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 text-muted" />
        </Link>
      </div>

      <div className="space-y-4">
        <h2 className="text-2xl font-extrabold tracking-tight">Tus productos</h2>
        {products.length === 0 && (
          <Link href="/panel/productos/nuevo" className="card card-hover flex flex-col items-center gap-3 border-2 border-dashed border-line py-12 text-center shadow-none">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700/15 text-brand-400"><Icon name="plus" className="h-7 w-7" /></span>
            <span className="font-bold">Sube tu primer producto</span>
            <span className="text-sm text-muted">Te mostramos en segundos dónde venderlo.</span>
          </Link>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <Link key={p.id} href={`/panel/productos/${p.id}`} className="group space-y-3">
              <ProductVisual slug={p.category?.slug} image={productImageUrl(p)} className="aspect-[4/3] transition group-hover:scale-[1.02]" />
              <div>
                <div className="font-bold">{p.name}</div>
                <div className="text-sm text-muted">{p.category?.name ?? "Sin categoría"}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Botones para que el comercio también le mande su solicitud a la marca por WhatsApp o Instagram. */
function NotifyBrandButtons({ trial, shopName }: {
  trial: Parameters<typeof trialRequestText>[2] & { brand: { name: string; shareCard: { notifyWhatsApp: string | null; notifyInstagram: string | null } | null } };
  shopName: string;
}) {
  const card = trial.brand.shareCard;
  const wa = card?.notifyWhatsApp ? whatsappLink(card.notifyWhatsApp, trialRequestText(trial.brand.name, shopName, trial)) : null;
  const ig = instagramUser(card?.notifyInstagram);
  if (!wa && !ig) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink">Avísale también:</span>
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" className="btn btn-sm bg-[#25D366] text-white hover:bg-[#1ebe5a]">
          <Icon name="whatsapp" className="h-4 w-4" /> Mandar por WhatsApp
        </a>
      )}
      {ig && (
        <a href={`https://ig.me/m/${ig}`} target="_blank" rel="noreferrer" className="btn btn-sm bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white">
          <Icon name="instagram" className="h-4 w-4" /> Mensaje en Instagram
        </a>
      )}
    </div>
  );
}
