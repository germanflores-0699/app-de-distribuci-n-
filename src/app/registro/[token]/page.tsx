import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CITIES, STATE_NAMES } from "@/lib/geo";
import { currentUser } from "@/lib/session";
import { SHOP_TYPES } from "@/lib/shop-types";
import { splitList } from "@/lib/text";
import { OPEN_STATUSES, TRIAL_STATUS, coverageLabel, offerSummary } from "@/lib/trials";
import { loadLinkData } from "@/lib/link-data";
import { askOf, missingDocs } from "@/lib/business-docs";
import { labelsAvailable } from "@/lib/shipping-labels";
import { RegisterForm } from "./register-form";
import { RequestTrialForm } from "./request-trial-form";

/** Título, descripción e imagen que se ven al compartir el link (WhatsApp, Facebook, correo). */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const data = await loadLinkData(token);
  if (!data?.brand) {
    const title = data?.invite.kind === "BRAND" ? "Registra tu marca en Mu9" : "Regístrate en Mu9";
    if (!data) return { title };
    return { title, openGraph: { title, siteName: "Mu9", images: [{ url: `/registro/${token}/imagen`, width: 1200, height: 630 }] } };
  }
  const { title, description } = data.preview;
  const image = { url: `/registro/${token}/imagen?v=${data.version}`, width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    openGraph: { title, description, siteName: "Mu9", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function RegisterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await db.inviteLink.findUnique({
    where: { token },
    include: { organization: { include: { trialOffer: true, shareCard: { select: { askFiscal: true, askPhotos: true } }, products: { where: { published: true }, take: 6 } } } },
  });
  if (!invite) notFound();

  const brand = invite.organization;
  const offer = brand?.trialOffer?.active ? brand.trialOffer : null;
  const coverage = brand ? (brand.shipsNationwide ? null : splitList(brand.shipStates)) : null;
  const user = await currentUser();
  const cities = Object.fromEntries(STATE_NAMES.map((s) => [s, Object.keys(CITIES).filter((c) => CITIES[c].state === s)]));

  const header = (
    <div className="space-y-3">
      <h1 className="text-3xl font-extrabold tracking-tight">
        {invite.kind === "BRAND" ? "Registra tu marca" : brand ? `Prueba ${brand.name} en tu negocio` : "Registra tu comercio"}
      </h1>
      {brand && (
        <div className="card space-y-2">
          {brand.description && <p className="text-muted">{brand.description}</p>}
          {brand.products.length > 0 && (
            <p className="text-sm text-muted">Productos: {brand.products.map((p) => p.name).join(", ")}</p>
          )}
          {offer ? (
            <div className="rounded-lg bg-brand-700/15 p-3 text-brand-200">
              <div className="font-semibold">{offer.title}</div>
              {offerSummary(offer) && <div className="text-sm">{offerSummary(offer)}</div>}
              {offer.details && <p className="mt-1 whitespace-pre-line text-sm">{offer.details}</p>}
            </div>
          ) : (
            <p className="text-sm text-muted">Regístrate para conocer y pedir sus productos.</p>
          )}
          <p className="text-xs text-muted">{brand.name} desde {brand.city}, {brand.state}. Envía a: {coverageLabel(brand)}.</p>
          <p className="text-sm text-muted">El envío lo paga tu negocio{labelsAvailable(false) && `: cuando ${brand.name} tenga lista tu prueba, eliges la paquetería y pagas en línea`}.</p>
        </div>
      )}
    </div>
  );

  // Comercio que ya tiene cuenta: no se registra otra vez, solo pide la prueba.
  if (invite.kind === "SHOP" && user) {
    if (user.organization.kind !== "SHOP") {
      return (
        <div className="mx-auto max-w-lg space-y-4">
          {header}
          <p className="text-muted">Este link es para comercios. Estás dentro con una cuenta de marca.</p>
        </div>
      );
    }
    const open = brand
      ? await db.trialRequest.findFirst({
          where: { brandId: brand.id, shopId: user.organizationId, status: { in: OPEN_STATUSES } },
        })
      : null;
    const o = user.organization;
    return (
      <div className="mx-auto max-w-lg space-y-4">
        {header}
        {open ? (
          <div className="card space-y-2">
            <p>Ya pediste esta prueba. Estado: <strong>{TRIAL_STATUS[open.status]}</strong>.</p>
            {open.status === "RECEIVED" && (
              <Link href="/panel" className="btn">Reportar ventas o volver a pedir</Link>
            )}
          </div>
        ) : offer && brand ? (
          <RequestTrialForm
            brandId={brand.id}
            brandName={brand.name}
            ask={await missingDocs(user.organizationId, askOf(brand.shareCard))}
            states={STATE_NAMES}
            cities={cities}
            coverage={coverage}
            defaults={{
              state: o.state ?? "",
              city: o.city ?? "",
              address: o.address ?? "",
              neighborhood: o.neighborhood ?? "",
              postalCode: o.postalCode ?? "",
              interior: o.interior ?? "",
              phone: o.phone ?? "",
              socials: o.instagram ?? "",
            }}
          />
        ) : (
          <Link href="/panel" className="btn">Ir a tu panel</Link>
        )}
      </div>
    );
  }

  const places =
    invite.kind === "SHOP"
      ? await db.place.findMany({
          where: { claimedBy: null, source: { not: "signup" } },
          orderBy: { name: "asc" },
          select: { id: true, name: true, state: true },
        })
      : [];

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {header}
      <RegisterForm
        token={token}
        kind={invite.kind as "BRAND" | "SHOP"}
        states={STATE_NAMES}
        cities={cities}
        places={places.map((p) => ({ id: p.id, name: p.name, state: p.state ?? "" }))}
        shopTypes={SHOP_TYPES}
        offerTitle={offer?.title ?? null}
        coverage={coverage}
        brandName={brand?.name ?? null}
        ask={askOf(brand?.shareCard)}
      />
      <p className="text-center text-sm text-muted">
        ¿Ya tienes cuenta? <Link href={`/entrar?next=/registro/${token}`} className="underline">Entra aquí</Link>
      </p>
    </div>
  );
}
