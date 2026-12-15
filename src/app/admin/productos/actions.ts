"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

/**
 * Ocultar, mostrar o borrar productos desde el panel del dueño. Al borrar se van también su foto y
 * los "me gusta" de Descubre; los contactos que lo mencionaban se quedan, sin el producto.
 * Cada producto borrado queda completo en la bitácora.
 */
export async function bulkProducts(form: FormData) {
  await requireAdmin();
  const ids = form.getAll("ids").map(String).filter(Boolean).slice(0, 200);
  const action = String(form.get("accion") ?? "");
  if (ids.length === 0) return;
  if (action === "borrar") {
    for (const id of ids) await db.product.delete({ where: { id } }).catch(() => null);
  } else if (action === "ocultar" || action === "mostrar") {
    for (const id of ids) await db.product.update({ where: { id }, data: { published: action === "mostrar" } }).catch(() => null);
  }
  revalidatePath("/admin/productos");
  revalidatePath("/mercado");
}
