import { db } from "@/lib/db";
import { Portada } from "@/components/inicio/Portada";
import { DelTaller, EnTuTienda, Franja, Manifiesto, Telon, TresPasos, Vitrina } from "@/components/inicio/secciones";

export default async function Home() {
  const [categories, places] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: { where: { published: true } } } } } }),
    db.place.count(),
  ]);

  return (
    <div className="mu9-inicio">
      <Telon />
      <Portada places={places} />
      <Manifiesto categorias={categories.length} />
      <DelTaller />
      <Vitrina categorias={categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name, productos: c._count.products }))} />
      <TresPasos />
      <EnTuTienda />
      <Franja nombres={categories.map((c) => c.name)} />
    </div>
  );
}
