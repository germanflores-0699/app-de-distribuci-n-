import type { Metadata } from "next";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { productImageUrl } from "@/lib/images";
import { countryOf } from "@/lib/countries";
import { coverageLabel } from "@/lib/trials";
import { SwipeDeck, type DeckCard } from "@/components/SwipeDeck";

export const metadata: Metadata = {
  title: "Descubre · Mu9",
  description: "Desliza productos de marcas locales de México y del mundo, y pide la prueba de las que te gusten.",
};

export default async function Discover() {
  const user = await currentUser();
  const own = user?.organizationId;

  const [products, categories, swipes, follows] = await Promise.all([
    db.product.findMany({
      where: { published: true, ...(own ? { organizationId: { not: own } } : {}) },
      include: {
        category: true,
        organization: {
          include: { trialOffer: true, inviteLinks: { where: { kind: "SHOP" }, take: 1 }, _count: { select: { followers: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    own ? db.productSwipe.findMany({ where: { organizationId: own }, select: { productId: true, kind: true } }) : Promise.resolve([]),
    own ? db.brandFollow.findMany({ where: { followerId: own }, select: { brandId: true } }) : Promise.resolve([]),
  ]);

  const cards: DeckCard[] = products.map((p) => {
    const o = p.organization;
    const c = countryOf(o.country);
    const offer = o.trialOffer?.active ? o.trialOffer : null;
    const token = o.inviteLinks[0]?.token;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.priceMxn,
      image: productImageUrl(p),
      category: p.category ? { slug: p.category.slug, name: p.category.name } : null,
      brand: {
        id: o.id,
        followers: o._count.followers,
        name: o.name,
        place: [o.city, o.state].filter(Boolean).join(", ") || c.name,
        country: (o.country ?? "MX").toUpperCase(),
        countryName: c.name,
        flag: c.flag,
        ships: o.country === "MX" || !o.country ? coverageLabel(o) : null,
      },
      trial: offer ? offer.title : null,
      trialLink: token ? `/registro/${token}` : null,
      createdAt: p.createdAt.getTime(),
    };
  });

  return (
    <SwipeDeck
      cards={cards}
      categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
      account={user ? { kind: user.organization.kind as "BRAND" | "SHOP", name: user.organization.name } : null}
      initialSwipes={Object.fromEntries(swipes.map((s) => [s.productId, s.kind]))}
      initialFollowing={follows.map((f) => f.brandId)}
      seed={new Date().toISOString().slice(0, 10)}
    />
  );
}
