import { db } from "@/lib/db";

/** Sirve la foto del producto. La URL lleva ?v=<fecha> para que el navegador la guarde mucho tiempo. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const img = await db.productImage.findUnique({ where: { productId: id } });
  if (!img) return new Response("Sin imagen", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: { "Content-Type": img.type, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
