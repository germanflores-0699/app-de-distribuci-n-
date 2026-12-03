import { normalize } from "./text";

export type CategoryDef = {
  slug: string;
  name: string;
  keywords: string[];
};

export type CategoryGuess = {
  slug: string | null;
  confidence: number; // 0 a 1
  reason: string;
  matched: string[];
};

/**
 * Categoriza un producto por palabras clave. Es la opción por defecto, gratis y sin llaves.
 * Cada palabra clave encontrada suma; gana la categoría con más coincidencias.
 */
export function categorizeByRules(
  product: { name: string; description: string; tags?: string },
  categories: CategoryDef[],
): CategoryGuess {
  const name = ` ${normalize(product.name)} `;
  const text = ` ${normalize(`${product.name} ${product.description} ${product.tags ?? ""}`)} `;
  let best: CategoryGuess = { slug: null, confidence: 0, reason: "Sin coincidencias", matched: [] };
  let bestScore = 0;

  for (const cat of categories) {
    const matched: string[] = [];
    let score = 0;
    for (const raw of cat.keywords) {
      const kw = normalize(raw);
      if (!kw) continue;
      if (text.includes(` ${kw} `) || text.includes(` ${kw}s `)) {
        matched.push(raw);
        score += name.includes(` ${kw} `) ? 2 : 1; // pesa más si aparece en el nombre
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = {
        slug: cat.slug,
        confidence: Math.min(1, score / 4),
        reason: `Coincide con: ${matched.join(", ")}`,
        matched,
      };
    }
  }
  return best;
}
