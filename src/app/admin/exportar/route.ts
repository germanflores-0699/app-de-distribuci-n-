import type { NextRequest } from "next/server";
import { db, logEvent } from "@/lib/db";
import { accountWhere, auditWhere, contactAdminWhere, isAdmin, trialAdminWhere } from "@/lib/admin";
import { currentUser } from "@/lib/session";
import { type Sheet, workbook } from "@/lib/xlsx";
import { TRIAL_STATUS } from "@/lib/trials";
import { CONTACT_STATUS } from "@/lib/contacts";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const col = (key: string, header: string, width?: number) => ({ key, header, width });

async function accountsSheet(where: Prisma.OrganizationWhereInput, name = "Cuentas"): Promise<Sheet> {
  const rows = await db.organization.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: { users: { select: { email: true, name: true }, take: 1, orderBy: { createdAt: "asc" } }, invitedBy: { select: { name: true } }, files: { select: { kind: true } } },
  });
  return {
    name,
    columns: [
      col("id", "Id", 28), col("tipo", "Tipo", 10), col("nombre", "Nombre", 28), col("contacto", "Contacto", 24), col("correo", "Correo", 30),
      col("telefono", "Teléfono", 14), col("redes", "Redes", 20), col("web", "Sitio web", 24), col("direccion", "Dirección", 30), col("interior", "Interior", 10),
      col("colonia", "Colonia", 20), col("cp", "CP", 8), col("ciudad", "Ciudad", 18), col("estado", "Estado", 18), col("persona", "Tipo de persona", 12),
      col("rfc", "RFC", 16), col("razon", "Razón social", 28), col("regimen", "Régimen fiscal", 10), col("cfdi", "Uso CFDI", 10), col("cpFiscal", "CP fiscal", 10),
      col("archivos", "Archivos", 24), col("invito", "Llegó por el link de", 22), col("suscripcion", "Suscripción", 12), col("comision", "Comisión %", 10),
      col("cobertura", "Envía a", 24), col("alta", "Fecha de registro", 20),
    ],
    rows: rows.map((o) => ({
      id: o.id, tipo: o.kind === "BRAND" ? "Marca" : "Comercio", nombre: o.name, contacto: o.users[0]?.name, correo: o.users[0]?.email,
      telefono: o.phone, redes: o.instagram, web: o.website, direccion: o.address, interior: o.interior, colonia: o.neighborhood, cp: o.postalCode,
      ciudad: o.city, estado: o.state, persona: o.personType, rfc: o.rfc, razon: o.legalName, regimen: o.taxRegime, cfdi: o.cfdiUse,
      cpFiscal: o.taxPostalCode, archivos: o.files.map((f) => f.kind).join(", "), invito: o.invitedBy?.name, suscripcion: o.kind === "BRAND" ? o.subscriptionStatus : "",
      comision: o.commissionPct, cobertura: o.kind === "BRAND" ? (o.shipsNationwide ? "Toda la República" : o.shipStates) : "", alta: o.createdAt,
    })),
  };
}

async function trialsSheet(where: Prisma.TrialRequestWhereInput): Promise<Sheet> {
  const rows = await db.trialRequest.findMany({ where, orderBy: { createdAt: "asc" }, include: { brand: { select: { name: true } }, shop: { select: { name: true } } } });
  return {
    name: "Solicitudes y envíos",
    columns: [
      col("id", "Id", 28), col("marca", "Marca", 22), col("comercio", "Comercio", 26), col("estatus", "Estatus", 18), col("piezas", "Piezas de prueba", 10),
      col("vendidas", "Vendidas", 10), col("contacto", "Contacto", 22), col("telefono", "Teléfono", 14), col("correo", "Correo", 28), col("direccion", "Dirección", 30),
      col("colonia", "Colonia", 18), col("cp", "CP", 8), col("ciudad", "Ciudad", 16), col("estado", "Estado", 16), col("paqueteria", "Paquetería", 12),
      col("guia", "Guía", 20), col("rastreo", "Código de rastreo", 28), col("pedida", "Pedida", 20), col("enviada", "Enviada", 20), col("recibida", "Recibida", 20),
      col("comentarios", "Comentarios del comercio", 30), col("nota", "Nota de la marca", 30),
    ],
    rows: rows.map((t) => ({
      id: t.id, marca: t.brand.name, comercio: t.shop.name, estatus: TRIAL_STATUS[t.status] ?? t.status, piezas: t.sentUnits, vendidas: t.soldUnits,
      contacto: t.contactName, telefono: t.phone, correo: t.email, direccion: t.address, colonia: t.neighborhood, cp: t.postalCode, ciudad: t.city,
      estado: t.state, paqueteria: t.carrier, guia: t.trackingNumber, rastreo: t.trackingCode, pedida: t.createdAt, enviada: t.shippedAt, recibida: t.receivedAt,
      comentarios: t.comments, nota: t.brandNote,
    })),
  };
}

async function reordersSheet(where: Prisma.ReorderWhereInput = {}): Promise<Sheet> {
  const rows = await db.reorder.findMany({ where, orderBy: { createdAt: "asc" }, include: { trial: { select: { brand: { select: { name: true } }, shop: { select: { name: true } } } } } });
  return {
    name: "Recompras y comisión",
    columns: [
      col("id", "Id", 28), col("marca", "Marca", 22), col("comercio", "Comercio", 26), col("piezas", "Piezas", 8), col("estatus", "Estatus", 12),
      col("precio", "Precio por pieza", 12), col("total", "Venta total", 12), col("pct", "Comisión %", 10), col("comision", "Comisión Mu9", 12),
      col("pedida", "Pedida", 20), col("entregada", "Entregada", 20), col("nota", "Nota", 30),
    ],
    rows: rows.map((r) => ({
      id: r.id, marca: r.trial.brand.name, comercio: r.trial.shop.name, piezas: r.units, estatus: r.status === "DELIVERED" ? "Entregada" : "Pedida",
      precio: r.unitPriceMxn, total: r.totalMxn, pct: r.commissionPct, comision: r.commissionMxn, pedida: r.createdAt, entregada: r.deliveredAt, nota: r.note,
    })),
  };
}

async function contactsSheet(where: Prisma.ContactRequestWhereInput): Promise<Sheet> {
  const rows = await db.contactRequest.findMany({ where, orderBy: { createdAt: "asc" }, include: { brand: { select: { name: true } }, place: { select: { name: true, city: true, state: true, phone: true, email: true } } } });
  return {
    name: "Contactos",
    columns: [
      col("id", "Id", 28), col("marca", "Marca", 22), col("comercio", "Comercio", 26), col("ciudad", "Ciudad", 16), col("estado", "Estado", 16),
      col("telefono", "Teléfono", 14), col("correo", "Correo", 26), col("canales", "Canales", 20), col("estatus", "Estatus", 18), col("mensaje", "Mensaje", 50),
      col("primero", "Primer contacto", 20), col("ultimo", "Último contacto", 20), col("respondio", "Respondió", 20),
    ],
    rows: rows.map((c) => ({
      id: c.id, marca: c.brand.name, comercio: c.place.name, ciudad: c.place.city, estado: c.place.state, telefono: c.place.phone, correo: c.place.email,
      canales: c.channels, estatus: CONTACT_STATUS[c.status] ?? c.status, mensaje: c.message, primero: c.createdAt, ultimo: c.lastContactAt, respondio: c.answeredAt,
    })),
  };
}

async function auditSheet(where: Prisma.AuditLogWhereInput): Promise<Sheet> {
  const rows = await db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 50_000 });
  return {
    name: "Bitácora",
    columns: [col("fecha", "Fecha", 20), col("quien", "Quién", 28), col("ip", "IP", 16), col("accion", "Acción", 10), col("tabla", "Tabla", 16), col("id", "Id", 28), col("cuenta", "Cuenta", 28), col("resumen", "Resumen", 30), col("cambios", "Cambios", 80)],
    rows: rows.map((r) => ({ fecha: r.createdAt, quien: r.actorEmail ?? "sistema", ip: r.ip, accion: r.action, tabla: r.entity, id: r.entityId, cuenta: r.orgId, resumen: r.summary, cambios: r.changes ? JSON.stringify(r.changes) : "" })),
  };
}

async function customersSheet(where: Prisma.CustomerWhereInput = {}): Promise<Sheet> {
  const rows = await db.customer.findMany({ where, orderBy: { createdAt: "asc" }, include: { brand: { select: { name: true } } } });
  return {
    name: "Clientes de las marcas",
    columns: [
      col("id", "Id", 28), col("marca", "Marca", 22), col("cliente", "Cliente", 26), col("contacto", "Contacto", 22), col("correo", "Correo", 28),
      col("telefono", "Teléfono", 14), col("ciudad", "Ciudad", 16), col("estado", "Estado", 16), col("origen", "Cómo llegó", 12), col("etapa", "Etapa", 10),
      col("tarjeta", "Tarjeta guardada", 18), col("notas", "Notas", 30), col("alta", "Alta", 20),
    ],
    rows: rows.map((c) => ({
      id: c.id, marca: c.brand.name, cliente: c.name, contacto: c.contactName, correo: c.email, telefono: c.phone, ciudad: c.city, estado: c.state,
      origen: c.source, etapa: c.stage ?? "", tarjeta: c.cardLast4 ? `${c.cardBrand ?? ""} •••• ${c.cardLast4}` : "", notas: c.notes, alta: c.createdAt,
    })),
  };
}

async function usersSheet(where: Prisma.UserWhereInput = {}): Promise<Sheet> {
  const rows = await db.user.findMany({ where, orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, createdAt: true, organization: { select: { name: true, kind: true } } } });
  return {
    name: "Usuarios",
    columns: [col("id", "Id", 28), col("nombre", "Nombre", 24), col("correo", "Correo", 30), col("rol", "Rol", 10), col("cuenta", "Cuenta", 26), col("tipo", "Tipo", 10), col("alta", "Alta", 20)],
    rows: rows.map((u) => ({ id: u.id, nombre: u.name, correo: u.email, rol: u.role, cuenta: u.organization.name, tipo: u.organization.kind === "BRAND" ? "Marca" : "Comercio", alta: u.createdAt })),
  };
}

async function productsSheet(where: Prisma.ProductWhereInput = {}): Promise<Sheet> {
  const rows = await db.product.findMany({ where, orderBy: { createdAt: "asc" }, include: { organization: { select: { name: true } }, category: { select: { name: true } } } });
  return {
    name: "Productos",
    columns: [col("id", "Id", 28), col("marca", "Marca", 22), col("nombre", "Producto", 28), col("categoria", "Categoría", 20), col("precio", "Precio", 10), col("publicado", "Publicado", 10), col("descripcion", "Descripción", 50), col("alta", "Alta", 20)],
    rows: rows.map((p) => ({ id: p.id, marca: p.organization.name, nombre: p.name, categoria: p.category?.name, precio: p.priceMxn, publicado: p.published ? "Sí" : "No", descripcion: p.description, alta: p.createdAt })),
  };
}

/** Descarga en Excel lo que el dueño está viendo (mismos filtros) o toda la base como respaldo. */
export async function GET(req: NextRequest) {
  const user = await currentUser();
  if (!user || !isAdmin(user.email)) return new Response("No existe", { status: 404 });
  const sp = Object.fromEntries(req.nextUrl.searchParams) as Record<string, string>;
  const que = sp.que ?? "todo";

  let sheets: Sheet[];
  let file: string;
  switch (que) {
    case "cuentas":
      sheets = [await accountsSheet(accountWhere(sp), sp.tipo === "BRAND" ? "Marcas" : sp.tipo === "SHOP" ? "Comercios" : "Cuentas")];
      file = sp.tipo === "BRAND" ? "marcas" : sp.tipo === "SHOP" ? "comercios" : "cuentas";
      break;
    case "solicitudes":
      sheets = [await trialsSheet(trialAdminWhere(sp)), await reordersSheet({ trial: trialAdminWhere(sp) })];
      file = "solicitudes-y-envios";
      break;
    case "contactos":
      sheets = [await contactsSheet(contactAdminWhere(sp))];
      file = "contactos";
      break;
    case "bitacora":
      sheets = [await auditSheet(auditWhere(sp))];
      file = "bitacora";
      break;
    case "cuenta": {
      const id = sp.id ?? "";
      const org = await db.organization.findUnique({ where: { id }, select: { name: true, kind: true } });
      if (!org) return new Response("No existe", { status: 404 });
      const trialWhere = org.kind === "BRAND" ? { brandId: id } : { shopId: id };
      sheets = [
        await accountsSheet({ id }, "Cuenta"), await usersSheet({ organizationId: id }), await productsSheet({ organizationId: id }),
        await trialsSheet(trialWhere), await reordersSheet({ trial: trialWhere }), await contactsSheet({ brandId: id }),
        await customersSheet(org.kind === "BRAND" ? { brandId: id } : { shopId: id }),
        await auditSheet({ OR: [{ orgId: id }, { orgId2: id }] }),
      ];
      file = `cuenta-${org.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
      break;
    }
    default:
      sheets = [
        await accountsSheet({ kind: "BRAND" }, "Marcas"), await accountsSheet({ kind: "SHOP" }, "Comercios"), await usersSheet(), await productsSheet(),
        await trialsSheet({}), await reordersSheet(), await contactsSheet({}), await customersSheet(), await auditSheet({}),
      ];
      file = "mu9-respaldo";
  }

  const rows = sheets.reduce((n, s) => n + s.rows.length, 0);
  await logEvent({ action: "EXPORT", entity: "Export", entityId: sp.id ?? null, orgId: sp.id ?? null, summary: `Excel "${file}" · ${rows} renglones`, changes: { filtros: sp } });
  const stamp = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Mexico_City" });
  return new Response(new Uint8Array(await workbook(sheets)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${file}-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
