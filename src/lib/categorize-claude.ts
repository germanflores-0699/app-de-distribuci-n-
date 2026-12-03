import Anthropic from "@anthropic-ai/sdk";
import type { CategoryDef, CategoryGuess } from "./categorize";

/**
 * Categoriza un producto con Claude. Solo se usa si hay ANTHROPIC_API_KEY;
 * si falla o Claude no responde, quien llama regresa a las reglas por palabras clave.
 */
export async function categorizeWithClaude(
  product: { name: string; description: string; tags?: string },
  categories: CategoryDef[],
): Promise<CategoryGuess | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const client = new Anthropic();
  const slugs = categories.map((c) => c.slug);

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1024,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: {
              slug: { type: "string", enum: slugs },
              confidence: { type: "number" },
              reason: { type: "string" },
            },
            required: ["slug", "confidence", "reason"],
            additionalProperties: false,
          },
        },
      },
      system:
        "Eres el catalogador de un mercado mayorista mexicano para marcas nuevas. " +
        "Elige la categoría que mejor describe el producto. La razón va en español, en una frase.",
      messages: [
        {
          role: "user",
          content:
            `Categorías disponibles:\n${categories.map((c) => `- ${c.slug}: ${c.name}`).join("\n")}\n\n` +
            `Producto: ${product.name}\nDescripción: ${product.description}\nEtiquetas: ${product.tags ?? ""}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") return null;
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return null;
    const parsed = JSON.parse(text.text) as { slug: string; confidence: number; reason: string };
    if (!slugs.includes(parsed.slug)) return null;
    return {
      slug: parsed.slug,
      confidence: Math.max(0, Math.min(1, parsed.confidence)),
      reason: parsed.reason,
      matched: [],
    };
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.error(`Claude no pudo categorizar (${error.status}):`, error.message);
      return null;
    }
    throw error;
  }
}
