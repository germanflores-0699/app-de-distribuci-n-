import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/session";
import { toCsv } from "@/lib/trials";
import { SOURCES, STAGES, inTab, isTab, loadCustomers, matches } from "@/lib/customers";

/** Descarga la base de clientes en CSV (Excel), con el mismo filtro y búsqueda de la página. */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || user.organization.kind !== "BRAND") return new NextResponse("No autorizado", { status: 401 });
  const sp = req.nextUrl.searchParams;
  const tab = isTab(sp.get("ver")) ? (sp.get("ver") as Parameters<typeof inTab>[1]) : "todos";
  const q = sp.get("q") ?? "";
  const rows = (await loadCustomers(user.organizationId)).filter((r) => inTab(r, tab) && matches(r, q));
  const day = (d: Date | null) => d?.toISOString().slice(0, 10);
  const csv = toCsv(
    rows.map((r) => ({
      cliente: r.name, contacto: r.contactName, correo: r.email, telefono: r.phone, ciudad: r.city, estado: r.state,
      etapa: STAGES[r.stage], nuevo: r.isNew ? "Sí" : "", origen: SOURCES[r.source] ?? r.source,
      pedidos: r.orders, total: r.spentMxn, ultimo: day(r.lastOrderAt), desde: day(r.since), tarjeta: r.card,
    })),
    {
      cliente: "Cliente", contacto: "Contacto", correo: "Correo", telefono: "Teléfono", ciudad: "Ciudad", estado: "Estado",
      etapa: "Etapa", nuevo: "Nuevo", origen: "Origen", pedidos: "Pedidos", total: "Total MXN", ultimo: "Último pedido",
      desde: "Cliente desde", tarjeta: "Tarjeta",
    },
  );
  return new NextResponse("﻿" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="clientes.csv"` },
  });
}
