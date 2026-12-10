import { productImageUrl } from "@/lib/images";
import { ProductImageEditor } from "@/components/ProductImageEditor";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { matchPlaces } from "@/lib/match";
import { splitList } from "@/lib/text";
import PlacesMap from "@/components/PlacesMapLoader";
import { setCategory } from "../actions";
import { SHOP_TYPES } from "@/lib/shop-types";
import { STATE_NAMES } from "@/lib/geo";
import { TRIAL_STATUS, whatsappLink } from "@/lib/trials";
import { CONTACT_STATUS } from "@/lib/contacts";
import { contactPlace } from "../../contactos/actions";
import { headers } from "next/headers";
import { Avatar, Icon, ProductVisual, ScoreRing } from "@/components/ui";

const RADII = [5, 10, 25, 50];
type Scope = "nacional" | "estado" | "cerca";

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ alcance?: string; estado?: string; radio?: string }>;
}) {
  const user = await requireBrand();
  const { id } = await params;
  const sp = await searchParams;
  const scope: Scope = sp.alcance === "estado" || sp.alcance === "cerca" ? sp.alcance : "nacional";
  const radiusKm = scope === "cerca" ? (RADII.includes(Number(sp.radio)) ? Number(sp.radio) : 10) : null;

  const product = await db.product.findFirst({
    where: { id, organizationId: user.organizationId },
    include: { category: true },
  });
  if (!product) notFound();
  const org = user.organization;
  const origin = { lat: org.lat ?? 19.4326, lng: org.lng ?? -99.1332 };
  // Estados a los que envía la marca; el alcance "estado" solo ofrece esos.
  const coveredStates = org.shipsNationwide ? STATE_NAMES : splitList(org.shipStates);
  const selectedState =
    scope === "estado"
      ? coveredStates.find((s) => s === sp.estado) ?? coveredStates.find((s) => s === org.state) ?? coveredStates[0]
      : null;

  const placeWhere =
    scope === "estado"
      ? { state: selectedState ?? "" }
      : org.shipsNationwide || scope === "cerca"
        ? {}
        : { state: { in: coveredStates } };

  const [categories, places, similar, invite, trials, contacts] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.place.findMany({
      where: {
        ...placeWhere,
        OR: (product.category ? splitList(product.category.shopTypes) : []).map((t) => ({ types: { contains: t } })),
      },
      include: { claimedBy: true },
      // Con miles de comercios del INEGI, aquí solo se muestran los primeros; la lista completa está en Comercios.
      orderBy: [{ rating: { sort: "desc", nulls: "last" } }, { email: { sort: "asc", nulls: "last" } }],
      take: 2000,
    }),
    product.categoryId
      ? db.product.findMany({
          where: { categoryId: product.categoryId, published: true, NOT: { organizationId: org.id } },
          include: { organization: true },
          take: 12,
        })
      : Promise.resolve([]),
    db.inviteLink.findFirst({ where: { organizationId: org.id, kind: "SHOP" } }),
    db.trialRequest.findMany({ where: { brandId: org.id }, orderBy: { createdAt: "asc" }, select: { shopId: true, status: true } }),
    db.contactRequest.findMany({ where: { brandId: org.id }, select: { placeId: true, status: true } }),
  ]);
  const contactByPlace = new Map(contacts.map((c) => [c.placeId, c.status]));

  const matches = product.category
    ? matchPlaces(origin, splitList(product.category.shopTypes), places, radiusKm)
    : [];
  const trialByShop = new Map(trials.map((t) => [t.shopId, t.status])); // la más reciente gana
  const h = await headers();
  const link = invite ? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/registro/${invite.token}` : null;
  const statesInResults = new Set(matches.map((m) => m.state)).size;
  const where =
    scope === "cerca" ? `en ${radiusKm} km alrededor de ${org.city}` : scope === "estado" ? `en ${selectedState}` : org.shipsNationwide ? "en toda la República" : "en los estados a los que envías";
  const href = (q: Record<string, string>) => `?${new URLSearchParams(q)}`;

  const sourceLabel =
    product.categorySource === "claude" ? "Sugerida por IA" : product.categorySource === "manual" ? "Elegida por ti" : "Sugerida automáticamente";
  const best = matches[0]?.score ?? 0;

  return (
    <div className="space-y-8">
      {/* Encabezado oscuro, mismo estilo que la portada */}
      <section className="relative overflow-hidden rounded-[2rem] bg-night text-white">
        <div className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-brand-700/60 blur-3xl" />
        <div className="absolute -bottom-40 left-1/4 h-80 w-80 rounded-full bg-sky-accent/20 blur-3xl" />
        <div className="relative space-y-7 p-6 md:p-10">
          <Link href="/panel" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/15 hover:bg-white/20">
            <Icon name="back" className="h-4 w-4" /> Tus productos
          </Link>
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[auto_1fr_auto]">
            <div className="shrink-0 space-y-3">
              <ProductVisual slug={product.category?.slug} image={productImageUrl(product)} className="h-28 w-28 rounded-3xl md:h-36 md:w-36" />
              <ProductImageEditor productId={product.id} hasImage={!!product.imageUpdatedAt} />
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sky-accent/15 px-3 py-1 text-xs font-bold text-sky-accent ring-1 ring-sky-accent/30">{product.category?.name ?? "Sin categoría"}</span>
                <span className="text-xs font-medium text-white/50">{sourceLabel}</span>
              </div>
              <h1 className="text-3xl leading-tight font-extrabold tracking-tight md:text-5xl">{product.name}</h1>
              <p className="max-w-2xl text-white/70">{product.description}</p>
            </div>
            <form action={setCategory} className="flex gap-2 md:w-60 md:flex-col">
              <input type="hidden" name="productId" value={product.id} />
              <select name="categoryId" defaultValue={product.categoryId ?? ""} className="input bg-white/10 text-sm text-white ring-white/20 focus:bg-white/15 [&_option]:text-night" aria-label="Categoría">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <button className="btn btn-sm shrink-0 bg-white text-night hover:bg-white/90">Cambiar categoría</button>
            </form>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
            {[
              [matches.length, "negocios donde encaja"],
              [scope === "cerca" ? `${radiusKm} km` : statesInResults, scope === "cerca" ? "de radio" : "estados"],
              [best, "mejor afinidad"],
            ].map(([v, l]) => (
              <div key={String(l)}>
                <div className="text-3xl font-extrabold md:text-4xl">{v}</div>
                <div className="text-xs text-white/60 md:text-sm">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Puntos de venta */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">Dónde vender</h2>
            <p className="text-sm text-muted">
              Ordenados por afinidad: {scope === "cerca" ? "tipo de negocio, cercanía y reputación." : "tipo de negocio y reputación."}
            </p>
          </div>
          <div className="no-scrollbar ml-auto flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1 shadow-soft ring-1 ring-line">
            {([
              ["nacional", org.shipsNationwide ? "Toda la República" : "Donde envío"],
              ["estado", "Por estado"],
              ["cerca", "Cerca de mí"],
            ] as const).map(([k, label]) => (
              <Link key={k} href={href({ alcance: k })}
                className={`rounded-full px-3 py-2 text-sm font-semibold whitespace-nowrap transition md:px-4 ${k === scope ? "bg-brand-700 text-white" : "text-muted hover:text-ink"}`}>
                {label}
              </Link>
            ))}
          </div>
        </div>

        {scope === "estado" && (
          <form className="flex max-w-md gap-2">
            <input type="hidden" name="alcance" value="estado" />
            <select name="estado" defaultValue={selectedState ?? ""} className="input" aria-label="Estado">
              {coveredStates.map((s) => <option key={s}>{s}</option>)}
            </select>
            <button className="btn btn-sm">Ver</button>
          </form>
        )}
        {scope === "cerca" && (
          <div className="flex gap-2">
            {RADII.map((r) => (
              <Link key={r} href={href({ alcance: "cerca", radio: String(r) })} className={`chip ${r === radiusKm ? "chip-active" : ""}`}>
                {r} km
              </Link>
            ))}
          </div>
        )}

        {/* Las 3 mejores, destacadas como en una vitrina */}
        {matches.length > 0 && (
          <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:px-0">
            {matches.slice(0, 3).map((m, i) => (
              <div key={m.id} className={`relative w-72 shrink-0 snap-start overflow-hidden rounded-3xl p-5 text-white shadow-lift md:w-auto ${["bg-brand-700", "bg-night", "bg-gradient-to-br from-brand-800 to-sky-accent"][i]}`}>
                <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/10" />
                <div className="relative flex items-start justify-between gap-3">
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">#{i + 1} mejor opción</span>
                  <div className="text-right">
                    <div className="text-3xl leading-none font-extrabold">{m.score}</div>
                    <div className="text-[11px] text-white/60">afinidad</div>
                  </div>
                </div>
                <div className="relative mt-6 space-y-1">
                  <div className="truncate text-lg font-bold">{m.name}</div>
                  <div className="truncate text-sm text-white/70">{m.fitTypes.map((t) => SHOP_TYPES[t] ?? t).join(", ")}</div>
                  <div className="flex items-center gap-1 text-sm text-white/70"><Icon name="pin" className="h-4 w-4" />{m.city}</div>
                </div>
                <div className="relative mt-4 text-sm [&_.contact]:bg-white [&_.contact]:text-night [&_.pill]:bg-white/15 [&_.pill]:text-white">
                  <Relation place={m} trialStatus={m.claimedBy ? trialByShop.get(m.claimedBy.id) : undefined} contactStatus={contactByPlace.get(m.id)} productId={product.id} brandId={org.id} brandName={org.name} link={link} />
                </div>
              </div>
            ))}
          </div>
        )}

        <Link href={`/panel/prospectos?producto=${product.id}${scope === "estado" && selectedState ? `&estado=${encodeURIComponent(selectedState)}` : ""}`}
          className="card card-hover flex items-center gap-4 p-4 ring-1 ring-brand-600/40">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white"><Icon name="search" className="h-6 w-6" /></span>
          <div className="min-w-0">
            <div className="font-bold">Ver todos los comercios reales y escribirles</div>
            <div className="text-sm text-muted">Miles de negocios del INEGI por estado y ciudad, con WhatsApp, correo y envío automático.</div>
          </div>
          <Icon name="arrow" className="ml-auto h-5 w-5 shrink-0 text-muted" />
        </Link>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="no-scrollbar order-2 grid grid-cols-1 content-start gap-3 sm:grid-cols-2 lg:order-1 lg:max-h-[34rem] lg:grid-cols-1 lg:overflow-y-auto lg:pr-1">
            {matches.length === 0 && (
              <div className="card text-center text-muted">No encontramos negocios {where}. Prueba con otro alcance.</div>
            )}
            {matches.slice(3, 60).map((m) => (
              <div key={m.id} className="card flex items-center gap-4 p-4 transition hover:shadow-lift">
                <Avatar name={m.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{m.name}</div>
                  <div className="truncate text-sm text-muted">
                    {m.fitTypes.map((t) => SHOP_TYPES[t] ?? t).join(", ")}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><Icon name="pin" className="h-3.5 w-3.5" />{m.city}{m.state && m.state !== m.city ? `, ${m.state}` : ""}</span>
                    <span>{m.distanceKm < 10 ? m.distanceKm.toFixed(1) : Math.round(m.distanceKm)} km</span>
                  </div>
                  <div className="mt-2 text-sm empty:hidden">
                    <Relation place={m} trialStatus={m.claimedBy ? trialByShop.get(m.claimedBy.id) : undefined} contactStatus={contactByPlace.get(m.id)} productId={product.id} brandId={org.id} brandName={org.name} link={link} />
                  </div>
                </div>
                <ScoreRing score={m.score} />
              </div>
            ))}
          </div>
          <div className="order-1 lg:order-2">
            <div className="overflow-hidden rounded-3xl shadow-soft">
              <PlacesMap center={origin} radiusKm={radiusKm} points={matches.slice(0, 300).map((m) => ({ id: m.id, name: m.name, city: m.city, lat: m.lat, lng: m.lng, score: m.score, distanceKm: m.distanceKm }))} />
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold tracking-tight">Productos similares en el mercado</h2>
        {similar.length === 0 ? (
          <div className="card text-muted">Todavía no hay otras marcas en esta categoría. Eres de las primeras.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((s) => (
              <div key={s.id} className="space-y-2">
                <ProductVisual slug={product.category?.slug} image={productImageUrl(s)} />
                <div className="font-bold">{s.name}</div>
                <div className="text-sm text-muted">{s.organization.name} · {s.organization.city}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Qué relación tiene el negocio con la marca: prueba en curso, registrado o por invitar. */
function Relation({
  place,
  trialStatus,
  contactStatus,
  productId,
  brandId,
  brandName,
  link,
}: {
  place: { id: string; phone: string | null; claimedBy: { invitedById: string | null } | null };
  trialStatus?: string;
  contactStatus?: string;
  productId: string;
  brandId: string;
  brandName: string;
  link: string | null;
}) {
  const pill = "pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold";
  if (trialStatus) return <span className={`${pill} bg-brand-700/25 text-brand-200`}>Prueba: {TRIAL_STATUS[trialStatus]}</span>;
  if (place.claimedBy?.invitedById === brandId && !contactStatus) {
    return <span className={`${pill} bg-emerald-500/15 text-emerald-300`}>Registrado con tu link</span>;
  }
  const wa = link
    ? whatsappLink(place.phone, `Hola, somos ${brandName}. Nos gustaría que prueben nuestro producto en su negocio. Pueden pedir su prueba aquí: ${link}`)
    : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {contactStatus ? (
        <span className={`${pill} ${contactStatus === "INTERESTED" ? "bg-emerald-500/15 text-emerald-300" : contactStatus === "DECLINED" ? "bg-white/10 text-muted" : "bg-brand-700/25 text-brand-200"}`}>
          <Icon name="check" className="h-3.5 w-3.5" /> {CONTACT_STATUS[contactStatus]}
        </span>
      ) : (
        <form action={contactPlace.bind(null, productId, place.id)}>
          <button className="contact inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-brand-600 active:scale-[0.98]">
            <Icon name="sparkle" className="h-4 w-4" /> Contactar
          </button>
        </form>
      )}
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-white hover:brightness-95">
          <Icon name="whatsapp" className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}
