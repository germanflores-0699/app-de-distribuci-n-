import { PrismaClient } from "@prisma/client";
import { CATEGORIES, PLACES } from "./seed-data";

const db = new PrismaClient();

async function main() {
  for (const c of CATEGORIES) {
    await db.category.upsert({ where: { slug: c.slug }, update: c, create: c });
  }
  for (const p of PLACES) {
    await db.place.upsert({ where: { externalId: p.externalId }, update: p, create: p });
  }
  // Link general para que nuevas marcas se registren
  await db.inviteLink.upsert({
    where: { token: "marcas" },
    update: {},
    create: { token: "marcas", kind: "BRAND" },
  });
  console.log(`Listo: ${CATEGORIES.length} categorías y ${PLACES.length} comercios de ejemplo.`);
  console.log("Registro de marcas: http://localhost:3000/registro/marcas");
}

main().finally(() => db.$disconnect());
