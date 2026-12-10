import Link from "next/link";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { STATE_NAMES } from "@/lib/geo";
import { type Search, areaWhere, emailableWhere, listWhere, readFilters, toQuery } from "./filters";
import { SHOP_TYPES } from "@/lib/shop-types";
import { DENUE_SHOP_TYPES, SCIAN_BY_SHOP_TYPE } from "@/lib/denue";
import { CHANNEL_LABEL, draftEmail, draftWhatsApp, outreachFor } from "@/lib/outreach";
import { CONTACT_STATUS } from "@/lib/contacts";
import { offerSummary } from "@/lib/trials";
import { splitList } from "@/lib/text";
import { Avatar, Icon } from "@/components/ui";
import PlacesMap from "@/components/PlacesMapLoader";
import { CITIES } from "@/lib/geo";
import { DiscoverForm } from "../directorio/discover-form";
import { ImportForm } from "./import-form";
import { ContactButtons } from "./contact-buttons";

const PER_PAGE = 30;
const fmt = (n: number) => n.toLocaleString("es-MX");

/**
 * Prospectos: miles de comercios reales (DENUE del INEGI) donde puede entrar el producto de la marca,
 * con botones para escribirles por WhatsApp, correo, Instagram o Facebook con el mensaje ya redactado.
 */
export default async function ProspectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireBrand();
  const org = user.organization;
  const sp = await searchParams;

  const [products, offer, invite] = await Promise.all([
    db.product.findMany({ where: { organizationId: org.id }, include: { category: true }, orderBy: { createdAt: "asc" } }),
    db.trialOffer.findUnique({ where: { organizationId: org.id } }),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
  ]);
  const product = products.find((p) => p.id === sp.producto) ?? products[0] ?? null;
  const f = readFilters(sp, org.state, product);
  const { state, city, shopType, types, fitTypes, reach, view, page } = f;
  const where = listWhere(f, org.id);
  const inArea = areaWhere(f);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [total, inAreaCount, withPhone, withEmail, contacted, cities, places, imports, emailable, account, sentToday] = await Promise.all([
    db.place.count({ where }),
    db.place.count({ where: inArea }),
    db.place.count({ where: { ...inArea, phone: { not: null } } }),
    db.place.count({ where: { ...inArea, email: { not: null } } }),
    db.place.count({ where: { ...inArea, contacts: { some: { brandId: org.id } } } }),
    db.place.groupBy({ by: ["city"], where: areaWhere({ ...f, city: "" }), _count: { _all: true }, orderBy: { _count: { city: "desc" } }, take: 150 }),
    db.place.findMany({
      where,
      orderBy: [{ email: { sort: "asc", nulls: "last" } }, { name: "asc" }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { contacts: { where: { brandId: org.id } } },
    }),
    db.directoryImport.findMany({ where: { state } }),
    db.place.count({ where: emailableWhere(f, org.id) }),
    db.emailAccount.findUnique({ where: { organizationId: org.id } }),
    db.outboundEmail.count({ where: { brandId: org.id, status: "SENT", createdAt: { gte: startOfDay } } }),
  ]);
  const leftToday = account ? Math.max(0, account.dailyLimit - sentToday) : 0;

  // Cuántos hay en el INEGI para lo que se está viendo (se sabe al traerlos por primera vez).
  const wantedScian = new Set(types.flatMap((t) => SCIAN_BY_SHOP_TYPE[t] ?? []));
  const inegiTotal = imports.filter((i) => wantedScian.has(i.scian)).reduce((s, i) => s + (i.total ?? 0), 0);

  const h = await headers();
  const link = invite ? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/registro/${invite.token}` : null;
  const offerText = offer?.active ? offerSummary(offer) || null : null;
  const draftBase = { brand: org.name, sender: user.name, product: product?.name ?? null, offer: offerText, link };
  const sample = { ...draftBase, place: places[0]?.name ?? "Cafetería La Esquina", city: places[0]?.city ?? city };
  const sampleMail = draftEmail(sample);

  const q = (patch: Partial<Search>) => toQuery(f, product?.id ?? null, patch);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const importTypes = Object.fromEntries(DENUE_SHOP_TYPES.map((t) => [t, SHOP_TYPES[t]]));

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] bg-night text-white">
        <div className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-brand-700/60 blur-3xl" />
        <div className="absolute -bottom-40 left-1/4 h-80 w-80 rounded-full bg-sky-accent/20 blur-3xl" />
        <div className="relative space-y-6 p-6 md:p-10">
          <Link href="/panel" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/15 hover:bg-white/20">
            <Icon name="back" className="h-4 w-4" /> Tu panel
          </Link>
          <div className="max-w-3xl space-y-2">
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight md:text-5xl">Encuentra dónde meter tu producto</h1>
            <p className="text-white/70">
              Comercios reales de toda la República, del directorio oficial del INEGI. Escríbeles por WhatsApp, correo o redes con un mensaje que Mu9 redacta por ti. Tú revisas y le das Enviar.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-6 md:grid-cols-4">
            {[
              [fmt(inAreaCount), `comercios en ${city || state}`],
              [fmt(withPhone), "con teléfono"],
              [fmt(withEmail), "con correo"],
              [fmt(contacted), "ya contactaste"],
            ].map(([v, l]) => (
              <div key={l}>
                <div className="text-3xl font-extrabold md:text-4xl">{v}</div>
                <div className="text-xs text-white/60 md:text-sm">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <form className="card grid grid-cols-1 gap-3 sm:grid-cols-2" aria-label="Filtros">
          <input type="hidden" name="ver" value={view} />
          <div>
            <label className="label" htmlFor="producto">Tu producto</label>
            <select className="input" id="producto" name="producto" defaultValue={product?.id ?? ""}>
              {products.length === 0 && <option value="">Todavía no subes productos</option>}
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="tipo">Tipo de comercio</label>
            <select className="input" id="tipo" name="tipo" defaultValue={shopType}>
              <option value="">{product?.category ? "Todos donde encaja tu producto" : "Todos"}</option>
              {Object.entries(SHOP_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="estado">Estado</label>
            <select className="input" id="estado" name="estado" defaultValue={state}>
              {STATE_NAMES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ciudad">Ciudad o municipio</label>
            <select className="input" id="ciudad" name="ciudad" defaultValue={city}>
              <option value="">Todo el estado</option>
              {city && !cities.some((c) => c.city === city) && <option>{city}</option>}
              {cities.map((c) => <option key={c.city} value={c.city}>{c.city} ({fmt(c._count._all)})</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="con">Cómo contactarlos</label>
            <select className="input" id="con" name="con" defaultValue={reach}>
              <option value="alguno">Con teléfono o correo</option>
              <option value="whatsapp">Con teléfono (WhatsApp)</option>
              <option value="correo">Con correo</option>
              <option value="todos">Todos, aunque no tengan datos</option>
            </select>
          </div>
          <div className="flex items-end">
            <button className="btn w-full">Buscar</button>
          </div>
        </form>

        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-700/25 text-brand-200"><Icon name="search" /></span>
            <div>
              <h2 className="font-bold">Traer más comercios</h2>
              <p className="text-xs text-muted">
                {inegiTotal > 0 ? `El INEGI tiene ${fmt(inegiTotal)} de este tipo en ${state}. ` : ""}Cada clic trae hasta 3,000 más. Es gratis.
              </p>
            </div>
          </div>
          <ImportForm states={STATE_NAMES} shopTypes={importTypes} state={state} shopType={shopType || fitTypes.find((t) => importTypes[t]) || "cafe"} enabled={Boolean(process.env.INEGI_DENUE_TOKEN)} />
          <details className="border-t border-line pt-3 text-sm">
            <summary className="cursor-pointer font-semibold text-muted hover:text-ink">Extra: buscar también en Google Maps (con calificaciones)</summary>
            <p className="mt-2 mb-3 text-xs text-muted">Google trae calificaciones y reseñas, pero cuesta unos US$35 por cada 1,000 búsquedas después de las primeras 1,000 de cada mes. Cada búsqueda trae hasta 20 lugares de una ciudad.</p>
            <DiscoverForm cities={Object.keys(CITIES)} shopTypes={SHOP_TYPES} enabled={Boolean(process.env.GOOGLE_PLACES_API_KEY)} />
          </details>
        </div>
      </div>

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-bold">
          <Icon name="sparkle" className="h-5 w-5 text-brand-300" /> Así se ven los mensajes que Mu9 redacta
          <Icon name="arrow" className="ml-auto h-4 w-4 text-muted transition group-open:rotate-90" />
        </summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="label">WhatsApp</p>
            <p className="rounded-2xl bg-canvas p-3 text-sm whitespace-pre-line text-muted">{draftWhatsApp(sample)}</p>
          </div>
          <div>
            <p className="label">Correo · {sampleMail.subject}</p>
            <p className="rounded-2xl bg-canvas p-3 text-sm whitespace-pre-line text-muted">{sampleMail.body}</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          Cada mensaje lleva el nombre del negocio. Antes de enviarlo lo puedes cambiar en WhatsApp o en tu correo. En Instagram y Facebook se copia para que lo pegues tú.
          {!offerText && <> <Link href="/panel/oferta" className="font-semibold text-ink underline">Configura tu oferta de prueba</Link> para que el mensaje diga qué les mandas.</>}
        </p>
      </details>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 to-brand-700 p-6 text-white">
        <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><Icon name="mail" className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold">Envío automático por correo</h2>
            <p className="text-sm text-white/75">
              {account?.verifiedAt
                ? `${fmt(emailable)} comercios con correo que aún no contactas. Hoy puedes mandar ${fmt(leftToday)} más desde ${account.fromEmail}.`
                : `${fmt(emailable)} comercios con correo que aún no contactas. Conecta tu correo y Mu9 les escribe por ti, después de que apruebes el lote.`}
            </p>
          </div>
          {account?.verifiedAt ? (
            <Link href={`/panel/prospectos/enviar${q({})}`} className={`btn bg-white text-night hover:bg-white/90 ${emailable === 0 || leftToday === 0 ? "pointer-events-none opacity-50" : ""}`}>
              Revisar y enviar
            </Link>
          ) : (
            <Link href="/panel/correo" className="btn bg-white text-night hover:bg-white/90">Conectar mi correo</Link>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">{fmt(total)} {total === 1 ? "comercio" : "comercios"}</h2>
            <p className="text-sm text-muted">{types.map((t) => SHOP_TYPES[t]).join(", ")} · {city || state}</p>
          </div>
          <div className="no-scrollbar ml-auto flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1 shadow-soft ring-1 ring-line">
            {([
              ["pendientes", "Sin contactar"],
              ["contactados", "Contactados"],
              ["todos", "Todos"],
            ] as const).map(([k, label]) => (
              <Link key={k} href={q({ ver: k })}
                className={`rounded-full px-3 py-2 text-sm font-semibold whitespace-nowrap transition md:px-4 ${k === view ? "bg-brand-700 text-white" : "text-muted hover:text-ink"}`}>
                {label}
              </Link>
            ))}
          </div>
        </div>

        {places.length === 0 && (
          <div className="card space-y-2 text-center text-muted">
            <p>No hay comercios con estos filtros todavía.</p>
            <p className="text-sm">Usa <strong className="text-ink">Traer del INEGI</strong> para sumar los de {state}, o cambia los filtros.</p>
          </div>
        )}

        {places.length > 0 && (
          <div className="overflow-hidden rounded-3xl shadow-soft">
            <PlacesMap
              center={{ lat: org.lat ?? places[0].lat, lng: org.lng ?? places[0].lng }}
              radiusKm={null}
              points={places.map((p, i) => ({
                id: p.id,
                name: p.name,
                city: p.city,
                lat: p.lat,
                lng: p.lng,
                score: 0,
                distanceKm: 0,
                label: String((page - 1) * PER_PAGE + i + 1),
                detail: [p.address, p.neighborhood, p.city].filter(Boolean).join(", "),
              }))}
            />
          </div>
        )}

        <div className="grid gap-3 lg:grid-cols-2">
          {places.map((p, i) => {
            const contact = p.contacts[0] ?? null;
            const links = outreachFor({ ...draftBase, place: p.name, city: p.city }, p);
            const kinds = splitList(p.types).filter((t) => SHOP_TYPES[t]).map((t) => SHOP_TYPES[t]);
            return (
              <div key={p.id} className="card space-y-3 p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold"><span className="mr-1.5 text-xs font-bold text-brand-300">#{(page - 1) * PER_PAGE + i + 1}</span>{p.name}</p>
                    <p className="truncate text-sm text-muted">{kinds.join(", ") || p.activity}</p>
                    <p className="mt-1 flex items-start gap-1 text-xs text-muted">
                      <Icon name="pin" className="mt-px h-3.5 w-3.5 shrink-0" />
                      <span>{[p.address, p.neighborhood, p.city].filter(Boolean).join(", ")}</span>
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                      {p.phone && <span>☎ {p.phone}</span>}
                      {p.email && <span className="break-all">✉ {p.email}</span>}
                      {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="underline hover:text-ink">Página web</a>}
                      {p.size && <span>{p.size}</span>}
                    </div>
                  </div>
                  {contact && (
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${contact.status === "INTERESTED" ? "bg-emerald-500/15 text-emerald-300" : contact.status === "SENT" ? "bg-brand-700/25 text-brand-200" : "bg-white/10 text-muted"}`}>
                      {contact.status === "SENT" ? "Contactado" : CONTACT_STATUS[contact.status]}
                    </span>
                  )}
                </div>
                {contact?.channels && (
                  <p className="text-xs text-muted">
                    Le escribiste por {splitList(contact.channels).map((c) => CHANNEL_LABEL[c] ?? c).join(", ")}
                    {contact.lastContactAt && ` · ${contact.lastContactAt.toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`}
                  </p>
                )}
                <ContactButtons placeId={p.id} productId={product?.id ?? null} links={links} status={contact?.status ?? null} />
              </div>
            );
          })}
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm">
            {page > 1 && <Link href={q({ p: String(page - 1) })} className="btn-secondary btn-sm">← Anteriores</Link>}
            <span className="text-muted">Página {fmt(page)} de {fmt(pages)}</span>
            {page < pages && <Link href={q({ p: String(page + 1) })} className="btn-secondary btn-sm">Siguientes →</Link>}
          </div>
        )}
      </section>

      <p className="text-xs text-muted">
        Datos: Directorio Estadístico Nacional de Unidades Económicas (DENUE), INEGI. Son datos públicos de contacto de negocios; úsalos solo para ofrecer tu producto, preséntate siempre y respeta a quien pida no recibir mensajes.
      </p>
    </div>
  );
}
