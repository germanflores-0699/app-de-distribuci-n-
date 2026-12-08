import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { TRIAL_STATUS, toCsv } from "@/lib/trials";
import { trialWhere } from "../filters";

/** Descarga las solicitudes en CSV (para la paquetería o Excel), con los mismos filtros de la página. */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || user.organization.kind !== "BRAND") return new NextResponse("No autorizado", { status: 401 });
  const sp = req.nextUrl.searchParams;
  const trials = await db.trialRequest.findMany({
    where: trialWhere(user.organizationId, { estatus: sp.get("estatus") ?? undefined, estado: sp.get("estado") ?? undefined }),
    include: { shop: true },
    orderBy: { createdAt: "desc" },
  });
  const csv = toCsv(
    trials.map((t) => ({
      negocio: t.shop.name,
      contacto: t.contactName,
      telefono: t.phone,
      correo: t.email,
      direccion: t.address,
      colonia: t.neighborhood,
      cp: t.postalCode,
      ciudad: t.city,
      estado: t.state,
      estatus: TRIAL_STATUS[t.status],
      pedida: t.createdAt.toISOString().slice(0, 10),
      enviada: t.shippedAt?.toISOString().slice(0, 10),
      recibida: t.receivedAt?.toISOString().slice(0, 10),
      nota: t.brandNote,
      comentarios: t.comments,
    })),
    {
      negocio: "Negocio", contacto: "Contacto", telefono: "Teléfono", correo: "Correo", direccion: "Dirección",
      colonia: "Colonia", cp: "CP", ciudad: "Ciudad", estado: "Estado", estatus: "Estatus", pedida: "Pedida",
      enviada: "Enviada", recibida: "Recibida", nota: "Nota", comentarios: "Comentarios",
    },
  );
  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="solicitudes-prueba.csv"`,
    },
  });
}
