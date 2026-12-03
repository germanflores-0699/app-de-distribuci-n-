import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CITIES } from "@/lib/geo";
import { RegisterForm } from "./register-form";
import { SHOP_TYPES } from "@/lib/shop-types";

export default async function RegisterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await db.inviteLink.findUnique({ where: { token }, include: { organization: true } });
  if (!invite) notFound();

  const places =
    invite.kind === "SHOP"
      ? await db.place.findMany({
          where: { claimedBy: null },
          orderBy: [{ city: "asc" }, { name: "asc" }],
          select: { id: true, name: true, city: true },
        })
      : [];

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-3xl font-bold">
        {invite.kind === "BRAND" ? "Registra tu marca" : "Registra tu comercio"}
      </h1>
      {invite.organization && (
        <p className="text-stone-600">
          <strong>{invite.organization.name}</strong> te invitó para que puedas pedir sus productos.
        </p>
      )}
      <RegisterForm
        token={token}
        kind={invite.kind as "BRAND" | "SHOP"}
        cities={Object.keys(CITIES)}
        places={places}
        shopTypes={SHOP_TYPES}
      />
    </div>
  );
}
