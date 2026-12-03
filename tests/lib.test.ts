import { describe, expect, it } from "vitest";
import { categorizeByRules } from "../src/lib/categorize";
import { distanceKm } from "../src/lib/geo";
import { matchPlaces } from "../src/lib/match";
import { normalize, slugify } from "../src/lib/text";
import { CATEGORIES } from "../prisma/seed-data";

const cats = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, keywords: c.keywords.split(",") }));

describe("normalize", () => {
  it("quita acentos y signos", () => {
    expect(normalize("¡Café Orgánico, SIN Azúcar!")).toBe("cafe organico sin azucar");
    expect(slugify("Panadería Doña Ñeca")).toBe("panaderia-dona-neca");
  });
});

describe("categorizeByRules", () => {
  it("categoriza una bebida hidratante", () => {
    const g = categorizeByRules(
      { name: "LYTO Limonada", description: "Agua premium con electrolitos y vitaminas, 0 azúcar" },
      cats,
    );
    expect(g.slug).toBe("bebidas-funcionales");
    expect(g.matched).toContain("electrolitos");
  });

  it("categoriza un mezcal", () => {
    expect(categorizeByRules({ name: "Mezcal espadín joven", description: "Destilado artesanal de Oaxaca" }, cats).slug).toBe(
      "bebidas-alcoholicas",
    );
  });

  it("reconoce frases de varias palabras", () => {
    expect(categorizeByRules({ name: "Bites", description: "Barras de avena sin azúcar" }, cats).slug).toBe(
      "snacks-saludables",
    );
  });

  it("devuelve null si no hay coincidencias", () => {
    expect(categorizeByRules({ name: "Xyz", description: "Algo raro" }, cats).slug).toBeNull();
  });
});

describe("distanceKm", () => {
  it("CDMX a Torreón está a unos 750 km en línea recta", () => {
    const d = distanceKm({ lat: 19.4326, lng: -99.1332 }, { lat: 25.5428, lng: -103.4068 });
    expect(d).toBeGreaterThan(700);
    expect(d).toBeLessThan(820);
  });
});

describe("matchPlaces", () => {
  const origin = { lat: 19.43, lng: -99.13 };
  const places = [
    { id: "a", name: "Gym cerca", lat: 19.44, lng: -99.13, types: "gym", rating: 4.8, reviews: 300 },
    { id: "b", name: "Bar cerca", lat: 19.43, lng: -99.14, types: "bar", rating: 5, reviews: 900 },
    { id: "c", name: "Café lejos", lat: 20.5, lng: -99.13, types: "cafe", rating: 5, reviews: 900 },
    { id: "d", name: "Market medio", lat: 19.4, lng: -99.18, types: "healthy_market,cafe", rating: 4.2, reviews: 50 },
  ];

  it("filtra por tipo compatible y radio, y ordena por score", () => {
    const m = matchPlaces(origin, ["gym", "cafe", "healthy_market"], places, 10);
    expect(m.map((p) => p.id).sort()).toEqual(["a", "d"]);
    expect(m.find((p) => p.id === "b")).toBeUndefined();
    expect(m.find((p) => p.id === "c")).toBeUndefined();
    expect(m.every((p) => p.score >= 0 && p.score <= 100)).toBe(true);
    expect(m[0].score).toBeGreaterThanOrEqual(m[m.length - 1].score);
  });
});
