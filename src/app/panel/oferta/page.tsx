import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { STATE_NAMES } from "@/lib/geo";
import { splitList } from "@/lib/text";
import { offerSentence } from "@/lib/trials";
import { stepsState } from "@/lib/share";
import { Icon } from "@/components/ui";
import { NextSteps } from "@/components/NextSteps";
import { OfferForm } from "./offer-form";

export default async function OfferPage({ searchParams }: { searchParams: Promise<{ nueva?: string; listo?: string }> }) {
  const user = await requireBrand();
  const org = user.organization;
  const offer = await db.trialOffer.findUnique({ where: { organizationId: org.id } });
  const sp = await searchParams;

  if (sp.listo === "1" && offer) {
    const steps = await stepsState(org);
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="relative overflow-hidden rounded-3xl bg-night p-6 text-white">
          <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-brand-700/60 blur-2xl" />
          <div className="relative space-y-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500"><Icon name="check" className="h-6 w-6" /></span>
            <h1 className="text-2xl font-extrabold tracking-tight">¡Listo! Tu oferta quedó guardada</h1>
            <p className="text-white/80">{offerSentence(offer)}</p>
            <Link href="/panel/oferta" className="inline-block text-sm font-semibold text-white/70 underline-offset-4 hover:underline">Cambiar la oferta</Link>
          </div>
        </div>
        <NextSteps s={steps} title="Ahora sigue esto" />
        <Link href="/panel" className="btn-secondary w-full justify-center">Ir a mi panel</Link>
      </div>
    );
  }

  const isNew = sp.nueva === "1";
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        {isNew && <p className="mt-3 text-sm font-semibold text-brand-400">Paso 1 de 4</p>}
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{isNew ? "¡Bienvenido! Arma tu oferta de prueba" : "Oferta de prueba y cobertura"}</h1>
        <p className="text-muted">
          Esto es lo que ven los negocios cuando abren tu link. Ahí se registran,
          dejan su dirección y te piden la prueba. Tú decides a quién se la mandas.
        </p>
      </div>
      <OfferForm
        offer={offer ?? { title: "", details: "", unit: "PIECE", packSize: null, freeUnits: 12, consignmentUnits: 12, active: true }}
        states={STATE_NAMES}
        shipsNationwide={org.shipsNationwide}
        shipStates={splitList(org.shipStates)}
      />
    </div>
  );
}
