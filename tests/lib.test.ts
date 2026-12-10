import { describe, expect, it } from "vitest";
import { categorizeByRules } from "../src/lib/categorize";
import { contactMessage } from "../src/lib/contacts";
import { MX_STATES, STATE_NAMES, distanceKm, locate } from "../src/lib/geo";
import { classify, offerPieces, summarize, summarizeBy } from "../src/lib/performance";
import { canMove, offerSentence, offerSummary, shipsTo, toCsv, whatsappLink } from "../src/lib/trials";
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

describe("matchPlaces sin radio (toda la República)", () => {
  const origin = { lat: 25.54, lng: -103.41 }; // Torreón
  const places = [
    { id: "cdmx", name: "Market CDMX", lat: 19.43, lng: -99.13, types: "healthy_market,cafe", rating: 4.8, reviews: 600 },
    { id: "trc", name: "Café Torreón", lat: 25.55, lng: -103.4, types: "cafe", rating: 4.0, reviews: 50 },
    { id: "bar", name: "Bar", lat: 25.55, lng: -103.4, types: "bar", rating: 5, reviews: 900 },
  ];

  it("incluye negocios lejanos y la distancia no pesa", () => {
    const m = matchPlaces(origin, ["cafe", "healthy_market"], places, null);
    expect(m.map((p) => p.id)).toEqual(["cdmx", "trc"]);
    expect(m[0].distanceKm).toBeGreaterThan(700);
    expect(m.every((p) => p.score >= 0 && p.score <= 100)).toBe(true);
  });

  it("un negocio ideal llega a 100", () => {
    const ideal = [{ id: "x", name: "X", lat: 0, lng: 0, types: "cafe,healthy_market", rating: 5, reviews: 1000 }];
    expect(matchPlaces(origin, ["cafe", "healthy_market"], ideal, null)[0].score).toBe(100);
  });
});

describe("locate", () => {
  it("usa la ciudad si la conoce y si no la capital del estado", () => {
    expect(locate("torreon", "Coahuila")).toEqual({ lat: 25.5428, lng: -103.4068 });
    expect(locate("Monclova", "Coahuila")).toEqual({ lat: MX_STATES.Coahuila.lat, lng: MX_STATES.Coahuila.lng });
    expect(STATE_NAMES).toHaveLength(32);
  });
});

describe("pruebas", () => {
  it("avanza en orden y no se salta pasos", () => {
    expect(canMove("REQUESTED", "APPROVED")).toBe(true);
    expect(canMove("REQUESTED", "SHIPPED")).toBe(false);
    expect(canMove("APPROVED", "SHIPPED")).toBe(true);
    expect(canMove("SHIPPED", "RECEIVED")).toBe(true);
    expect(canMove("RECEIVED", "REJECTED")).toBe(false);
  });

  it("respeta la cobertura de la marca", () => {
    expect(shipsTo({ shipsNationwide: true, shipStates: "" }, "Yucatán")).toBe(true);
    expect(shipsTo({ shipsNationwide: false, shipStates: "Coahuila,Durango" }, "Durango")).toBe(true);
    expect(shipsTo({ shipsNationwide: false, shipStates: "Coahuila,Durango" }, "Jalisco")).toBe(false);
    expect(shipsTo({ shipsNationwide: false, shipStates: "Coahuila" }, null)).toBe(false);
  });

  it("resume la oferta", () => {
    expect(offerSummary({ freeUnits: 12, consignmentUnits: 12 })).toBe("12 piezas de regalo + 12 piezas a consignación");
    expect(offerSummary({ unit: "PACK", packSize: 6, freeUnits: 1, consignmentUnits: 2 })).toBe(
      "1 paquete de 6 piezas de regalo + 2 paquetes de 6 piezas a consignación",
    );
    expect(offerSummary({ unit: "PACK", freeUnits: 0, consignmentUnits: 1 })).toBe("1 paquete a consignación");
  });

  it("explica la oferta en una frase", () => {
    expect(offerSentence({ unit: "PIECE", freeUnits: 6, consignmentUnits: 6 })).toBe(
      "Cada negocio recibe 12 piezas: 6 de regalo y 6 a consignación.",
    );
    expect(offerSentence({ unit: "PACK", packSize: 6, freeUnits: 1, consignmentUnits: 1 })).toBe(
      "Cada negocio recibe 2 paquetes de 6 piezas (12 piezas en total): 1 de regalo y 1 a consignación.",
    );
  });

  it("arma CSV con comas, comillas y sin fórmulas", () => {
    const csv = toCsv([{ a: 'Café "La 1", Centro', b: "=HYPERLINK()" }], { a: "Negocio", b: "Nota" });
    expect(csv).toBe('Negocio,Nota\n"Café ""La 1"", Centro",\'=HYPERLINK()');
  });

  it("arma el link de WhatsApp solo con números válidos", () => {
    expect(whatsappLink("871 212 2465", "Hola")).toBe("https://wa.me/528712122465?text=Hola");
    expect(whatsappLink("+52 1 871 212 2465", "x")).toBe("https://wa.me/528712122465?text=x");
    expect(whatsappLink("123", "x")).toBeNull();
    expect(whatsappLink(null, "x")).toBeNull();
  });
});

describe("desempeño", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000);

  it("cuenta las piezas de la prueba, también por paquete", () => {
    expect(offerPieces({ freeUnits: 12, consignmentUnits: 12 })).toBe(24);
    expect(offerPieces({ unit: "PACK", packSize: 12, freeUnits: 1, consignmentUnits: 1 })).toBe(24);
  });

  it("clasifica cada prueba", () => {
    const base = { sentUnits: 24, receivedAt: daysAgo(20), reorders: 0 };
    expect(classify({ ...base, soldUnits: 3, reorders: 1 }, now)).toBe("REORDERED");
    expect(classify({ ...base, soldUnits: 12 }, now)).toBe("MOVING");
    expect(classify({ ...base, soldUnits: 4 }, now)).toBe("SLOW");
    expect(classify({ ...base, soldUnits: 0 }, now)).toBe("SLOW");
    expect(classify({ ...base, soldUnits: 0, receivedAt: daysAgo(40) }, now)).toBe("NOT_MOVING");
    expect(classify({ ...base, soldUnits: null }, now)).toBe("ASK");
    expect(classify({ ...base, soldUnits: null, receivedAt: daysAgo(3) }, now)).toBe("NEW");
  });

  it("resume ventas y recompras, y agrupa por estado", () => {
    const trials = [
      { sentUnits: 24, soldUnits: 24, receivedAt: daysAgo(20), reorders: 2, state: "Jalisco" },
      { sentUnits: 24, soldUnits: 6, receivedAt: daysAgo(20), reorders: 0, state: "Coahuila" },
      { sentUnits: 24, soldUnits: null, receivedAt: daysAgo(5), reorders: 0, state: "Coahuila" },
    ];
    const s = summarize(trials);
    expect(s).toMatchObject({ received: 3, reported: 2, sent: 48, sold: 30, sellThrough: 63, reordered: 1, reorderRate: 33 });
    const byState = summarizeBy(trials, (t) => t.state);
    expect(byState.map((g) => g.name)).toEqual(["Jalisco", "Coahuila"]);
    expect(byState[1]).toMatchObject({ received: 2, sellThrough: 25, reorderRate: 0 });
  });
});

describe("contactar comercios", () => {
  it("arma el mensaje con producto y link", () => {
    expect(contactMessage("LYTO", "LYTO Limón", "Café Origen", "https://mu9.mx/registro/abc")).toBe(
      "Hola, Café Origen. Nos gustaría ver cómo meter LYTO Limón de LYTO en su negocio. Pueden pedir su prueba sin costo aquí: https://mu9.mx/registro/abc",
    );
    expect(contactMessage("LYTO", null, "Gym Uno", null)).toBe("Hola, Gym Uno. Nos gustaría ver cómo meter los productos de LYTO en su negocio.");
  });
});

import { currentStage, routeOf, stageProgress, carrierLink, trackingLabel } from "../src/lib/tracking";
import { saleOf, statement, parsePrice, monthKey, monthRange } from "../src/lib/commission";

describe("rastreo de envíos", () => {
  const ev = (stage: string, lat?: number, lng?: number) => ({ stage, createdAt: new Date(), lat, lng });
  it("la etapa sale del estado de la prueba y de la última actualización", () => {
    expect(currentStage("REQUESTED", [])).toBeNull();
    expect(currentStage("APPROVED", [])).toBe("PREPARING");
    expect(currentStage("SHIPPED", [])).toBe("SHIPPED");
    expect(currentStage("SHIPPED", [ev("IN_TRANSIT"), ev("OUT_FOR_DELIVERY")])).toBe("OUT_FOR_DELIVERY");
    expect(currentStage("RECEIVED", [])).toBe("DELIVERED");
    expect(stageProgress("DELIVERED")).toBe(100);
  });
  it("el recorrido pasa por cada actualización y termina en el negocio al entregarse", () => {
    const o = { lat: 25.54, lng: -103.4 }, d = { lat: 19.43, lng: -99.13 };
    expect(routeOf(o, d, "SHIPPED", [ev("SHIPPED", o.lat, o.lng)])).toEqual([o]);
    expect(routeOf(o, d, "IN_TRANSIT", [ev("IN_TRANSIT", 22.15, -100.98)])).toEqual([o, { lat: 22.15, lng: -100.98 }]);
    expect(routeOf(o, d, "DELIVERED", [ev("IN_TRANSIT", 22.15, -100.98)]).at(-1)).toEqual(d);
  });
  it("link de la paquetería y número corto", () => {
    expect(carrierLink("DHL", "123")).toContain("tracking-id=123");
    expect(carrierLink("ESTAFETA", "123")).toBeNull();
    expect(trackingLabel("clx9abcdefgh12345678")).toBe("MU9-12345678");
  });
});

describe("comisión por recompra", () => {
  it("saca el 8% de cada pieza", () => {
    expect(saleOf(5, 40, 8)).toEqual({ unitPriceMxn: 40, totalMxn: 200, commissionPct: 8, commissionMxn: 16 });
  });
  it("calcula venta y comisión", () => {
    expect(saleOf(24, 35, 8)).toEqual({ unitPriceMxn: 35, totalMxn: 840, commissionPct: 8, commissionMxn: 67.2 });
  });
  it("suma el mes con la suscripción", () => {
    expect(statement([{ totalMxn: 840, commissionMxn: 67.2 }, { totalMxn: 100, commissionMxn: 8 }], 499))
      .toEqual({ orders: 2, salesMxn: 940, commissionMxn: 75.2, subscriptionMxn: 499, totalMxn: 574.2 });
  });
  it("lee precios y meses", () => {
    expect(parsePrice("$1,250.5")).toBe(1250.5);
    expect(parsePrice("0")).toBeNull();
    expect(monthKey(new Date(2026, 11, 9))).toBe("2026-12");
    expect(monthRange("2026-12").end).toEqual(new Date(2027, 0, 1));
  });
});
