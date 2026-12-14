"use server";

import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { isSwipeKind } from "@/lib/swipes";

/** Guarda la reacción de un negocio a un producto. kind = null la borra (botón deshacer). */
export async function recordSwipe(productId: string, kind: string | null): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false }; // los visitantes guardan en su navegador
  const product = await db.product.findUnique({ where: { id: productId }, select: { organizationId: true, published: true } });
  if (!product || !product.published || product.organizationId === user.organizationId) return { ok: false };
  if (kind === null) {
    await db.productSwipe.deleteMany({ where: { productId, organizationId: user.organizationId } });
    return { ok: true };
  }
  if (!isSwipeKind(kind)) return { ok: false };
  await db.productSwipe.upsert({
    where: { productId_organizationId: { productId, organizationId: user.organizationId } },
    create: { productId, organizationId: user.organizationId, kind },
    update: { kind },
  });
  return { ok: true };
}

/** Seguir o dejar de seguir a una marca. Sin cuenta, pide entrar. */
export async function toggleFollow(brandId: string): Promise<{ ok: boolean; following?: boolean; login?: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false, login: true };
  if (brandId === user.organizationId) return { ok: false };
  const brand = await db.organization.findUnique({ where: { id: brandId }, select: { kind: true } });
  if (brand?.kind !== "BRAND") return { ok: false };
  const key = { followerId_brandId: { followerId: user.organizationId, brandId } };
  const existing = await db.brandFollow.findUnique({ where: key });
  if (existing) {
    await db.brandFollow.delete({ where: key });
    return { ok: true, following: false };
  }
  await db.brandFollow.create({ data: { followerId: user.organizationId, brandId } });
  return { ok: true, following: true };
}
