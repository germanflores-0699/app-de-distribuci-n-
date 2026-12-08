import Link from "next/link";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { STATE_NAMES } from "@/lib/geo";
import { splitList } from "@/lib/text";
import { OfferForm } from "./offer-form";

export default async function OfferPage({ searchParams }: { searchParams: Promise<{ nueva?: string }> }) {
  const user = await requireBrand();
  const org = user.organization;
  const offer = await db.trialOffer.findUnique({ where: { organizationId: org.id } });
  const isNew = (await searchParams).nueva === "1";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-muted hover:text-ink">← Tu panel</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Oferta de prueba y cobertura</h1>
        <p className="text-muted">
          {isNew ? "¡Bienvenido! " : ""}Esto es lo que ven los negocios cuando abren tu link. Ahí se registran,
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
