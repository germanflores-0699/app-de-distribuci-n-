import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { STATE_NAMES } from "@/lib/geo";
import { mxn } from "@/lib/commission";
import { whatsappLink } from "@/lib/trials";
import { baseUrl } from "@/lib/share";
import { enviaLive } from "@/lib/envia";
import { splitAddress, type ParcelData, type PlaceData } from "@/lib/shipping";
import { carrierName, labelsAvailable } from "@/lib/shipping-labels";
import { moveTrial } from "../../../pruebas/actions";
import { cancelTrialLabel, editPackage, refreshTrialLabel } from "../actions";
import { PackageForm } from "./package-form";

export const maxDuration = 60; // la paquetería puede tardar en contestar

const prefixed = (prefix: string, o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [prefix + k, String(v ?? "")]));

/** Envío de una prueba: la marca prepara el paquete, el comercio lo paga y aquí aparece la guía para imprimir. */
export default async function LabelPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string; cancelada?: string }> }) {
  const user = await requireBrand();
  const brand = user.organization;
  const [{ id }, { aviso, cancelada }] = await Promise.all([params, searchParams]);
  const trial = await db.trialRequest.findFirst({ where: { id, brandId: brand.id }, include: { shop: true, labels: { where: { activeTrialId: id } } } });
  if (!trial) notFound();
  const label = trial.labels[0];
  const available = labelsAvailable(isAdmin(user.email));
  const payUrl = `${await baseUrl()}/envio/${trial.trackingCode}`;
  const wa = whatsappLink(trial.phone, `Hola ${trial.contactName}, tu prueba de ${brand.name} está lista. Elige la paquetería y paga tu envío aquí: ${payUrl}`);

  // La siguiente guía empieza con el origen y el paquete de la última.
  const last = label ? null : await db.shippingLabel.findFirst({ where: { brandId: brand.id }, orderBy: { createdAt: "desc" } });
  const from: Partial<PlaceData> = (last?.origin as PlaceData | undefined) ?? {
    ...splitAddress(brand.address), name: user.name, phone: brand.phone ?? "", neighborhood: brand.neighborhood ?? "", postalCode: brand.postalCode ?? "", city: brand.city ?? "", state: brand.state ?? "",
  };
  const parcel: Partial<ParcelData> = (last?.parcel as ParcelData | undefined) ?? { content: "Muestras de producto" };
  const address = splitAddress(trial.address);
  const to: Partial<PlaceData> = {
    ...address, reference: address.reference || (trial.shop.interior ?? ""), name: trial.contactName, phone: trial.phone, neighborhood: trial.neighborhood, postalCode: trial.postalCode, city: trial.city, state: trial.state,
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel/pruebas" className="text-sm text-muted hover:text-ink">← Solicitudes de prueba</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Enviar a {trial.shop.name}</h1>
        <p className="text-muted">Pon de dónde sale y cuánto pesa. El negocio elige entre DHL, Estafeta, FedEx y Paquetexpress y paga su envío; a ti te llega la guía lista para imprimir.</p>
      </div>
      {aviso && <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">{aviso.slice(0, 160)}</p>}
      {cancelada && !label && <p className="rounded-2xl bg-emerald-400/10 p-3 text-sm text-emerald-200 ring-1 ring-emerald-400/20">Cancelaste la guía y el pago va de regreso al negocio. Puedes preparar otro envío.</p>}
      {(label ? !label.live : !enviaLive() && available) && (
        <p className="rounded-2xl bg-sky-400/10 p-3 text-sm text-sky-200 ring-1 ring-sky-400/20">Modo de prueba: los precios son simulados, no se cobra nada y la guía no sirve para enviar.</p>
      )}

      {label ? (
        <section className="card space-y-4">
          {label.status === "ACTIVE" ? (
            <>
              <div>
                <p className="font-semibold text-emerald-300">Guía pagada y lista</p>
                <h2 className="text-xl font-extrabold tracking-tight">{carrierName(label.carrier)} {label.trackingNumber}</h2>
                <p className="text-sm text-muted">{label.serviceName}{label.paidMxn != null && ` · ${trial.shop.name} pagó ${mxn(label.paidMxn)}`}</p>
              </div>
              {label.issue && <p className="rounded-2xl bg-amber-400/10 p-3 text-sm text-amber-200 ring-1 ring-amber-400/20">{label.issue}</p>}
              {trial.status === "APPROVED" && (
                <p className="text-sm">Imprime la guía, pégala en el paquete y déjalo en una sucursal de {carrierName(label.carrier)}. En cuanto lo escaneen, el rastreo cambia solo.</p>
              )}
              <div className="flex flex-wrap gap-2">
                {label.labelUrl ? (
                  <a href={label.labelUrl} target="_blank" rel="noreferrer" className="btn">Imprimir guía (PDF)</a>
                ) : (
                  <p className="text-sm text-amber-200">La paquetería no mandó el PDF. Escríbenos con el número de guía.</p>
                )}
                <Link href={`/rastreo/${trial.trackingCode}`} className="btn-secondary">Ver rastreo</Link>
                <form action={refreshTrialLabel}><input type="hidden" name="id" value={trial.id} /><button className="btn-secondary">Actualizar rastreo</button></form>
              </div>
              {trial.status === "APPROVED" && (
                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  <form action={moveTrial}><input type="hidden" name="id" value={trial.id} /><input type="hidden" name="to" value="SHIPPED" /><button className="btn-secondary btn-sm">Ya lo dejé en la paquetería</button></form>
                  <form action={cancelTrialLabel}><input type="hidden" name="id" value={label.id} /><button className="btn-secondary btn-sm">Cancelar guía</button></form>
                </div>
              )}
            </>
          ) : label.status === "AWAITING" ? (
            <>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Falta que {trial.shop.name} pague su envío</h2>
                <p className="text-sm text-muted">
                  {(label.parcel as ParcelData).content} · {(label.parcel as ParcelData).weight} kg. Ya lo ve en su panel; mándale también el link. En cuanto pague, aquí aparece la guía.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn">Mandar link por WhatsApp</a>}
                <Link href={`/envio/${trial.trackingCode}`} className="btn-secondary">Ver lo que ve el negocio</Link>
                <form action={editPackage}><input type="hidden" name="id" value={trial.id} /><button className="btn-secondary">Cambiar paquete</button></form>
              </div>
            </>
          ) : (
            <p>
              {label.status === "UNKNOWN" || label.createdAt < new Date(Date.now() - 5 * 60_000)
                ? "La paquetería no confirmó esta guía. Mu9 está revisando si se hizo; no la mandes por otro lado todavía."
                : "Estamos trabajando en esta guía. Actualiza la página en un minuto."}
            </p>
          )}
        </section>
      ) : trial.status !== "APPROVED" ? (
        <p className="card text-muted">{trial.status === "REQUESTED" ? "Primero aprueba la solicitud." : "Esta prueba ya no está por enviar."}</p>
      ) : !available ? (
        <div className="card space-y-3">
          <p>Los envíos desde Mu9 se activan muy pronto.</p>
          <p className="text-sm text-muted">Mientras, puedes enviarlo por tu cuenta y poner el número de guía en Solicitudes de prueba.</p>
        </div>
      ) : (
        <PackageForm trialId={trial.id} states={STATE_NAMES}
          initial={{ ...prefixed("o_", from), ...prefixed("d_", to), ...prefixed("p_", parcel) }} />
      )}
    </div>
  );
}
