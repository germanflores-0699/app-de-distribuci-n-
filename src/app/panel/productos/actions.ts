"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { categorizeByRules } from "@/lib/categorize";
import { categorizeWithClaude } from "@/lib/categorize-claude";
import { splitList } from "@/lib/text";

const schema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre del producto."),
  description: z.string().trim().min(10, "Describe el producto en al menos una frase."),
  tags: z.string().trim().optional(),
  price: z.string().optional(),
});

export async function createProduct(_: string | null, form: FormData): Promise<string | null> {
  const user = await requireBrand();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return parsed.error.issues[0].message;
  const d = parsed.data;

  const categories = (await db.category.findMany()).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    keywords: splitList(c.keywords),
  }));
  const input = { name: d.name, description: d.description, tags: d.tags };

  let guess = await categorizeWithClaude(input, categories);
  let source = "claude";
  if (guess) {
    await db.usageEvent.create({ data: { organizationId: user.organizationId, kind: "claude_call" } });
  } else {
    guess = categorizeByRules(input, categories);
    source = "rules";
  }
  const category = categories.find((c) => c.slug === guess.slug);
  const price = d.price ? Number(d.price) : null;

  const product = await db.product.create({
    data: {
      organizationId: user.organizationId,
      name: d.name,
      description: d.description,
      tags: d.tags ?? "",
      priceMxn: price && Number.isFinite(price) ? price : null,
      categoryId: category?.id ?? null,
      categorySource: source,
      categoryReason: guess.reason,
    },
  });
  redirect(`/panel/productos/${product.id}`);
}

export async function setCategory(form: FormData) {
  const user = await requireBrand();
  const productId = String(form.get("productId"));
  const categoryId = String(form.get("categoryId"));
  await db.product.updateMany({
    where: { id: productId, organizationId: user.organizationId },
    data: { categoryId, categorySource: "manual", categoryReason: "Elegida por la marca" },
  });
  revalidatePath(`/panel/productos/${productId}`);
}
