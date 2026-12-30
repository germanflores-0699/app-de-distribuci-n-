import { describe, expect, it } from "vitest";
import { categorizeByRules } from "../src/lib/categorize";
import { contactMessage } from "../src/lib/contacts";
import { MX_STATES, STATE_NAMES, distanceKm, locate } from "../src/lib/geo";
import { classify, offerPieces, summarize, summarizeBy } from "../src/lib/performance";
import { canMove, offerSentence, offerSummary, shipsTo, toCsv, whatsappLink } from "../src/lib/trials";
import { matchPlaces } from "../src/lib/match";
import { normalize, slugify } from "../src/lib/text";
import { CATEGORIES } from "../prisma/seed-data";
import { deckOrder, isKept, isSwipeKind } from "../src/lib/swipes";
import { countryOf, parseOrigin } from "../src/lib/countries";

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
      "Hola, Café Origen. Nos gustaría ver cómo meter LYTO Limón de LYTO en su negocio. Pueden pedir su prueba aquí (el envío va por su cuenta): https://mu9.mx/registro/abc",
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

import { parseDenueRow, shopTypesForScian, titleCase, STATE_CODES, SCIAN_BY_SHOP_TYPE } from "../src/lib/denue";
import { addChannel, draftDM, draftEmail, draftWhatsApp, mailtoLink, outreachFor, OPT_OUT_LINE } from "../src/lib/outreach";

describe("DENUE del INEGI", () => {
  const row = {
    Id: "6402215",
    Nombre: "CAFETERIA LA ESQUINA DEL BARRIO",
    Razon_social: "",
    Clase_actividad: "Cafeterías, fuentes de sodas, neverías, refresquerías y similares",
    Estrato: "0 a 5 personas",
    Tipo_vialidad: "CALLE",
    Calle: "MORELOS",
    Num_Exterior: "1250",
    Colonia: "CENTRO",
    CP: "27000",
    Ubicacion: "TORREÓN, Torreón, COAHUILA DE ZARAGOZA",
    Telefono: "871 712 3456",
    Correo_e: "HOLA@CAFELAESQUINA.MX",
    Sitio_internet: "WWW.CAFELAESQUINA.MX",
    Latitud: "25.54123",
    Longitud: "-103.41234",
  };

  it("convierte un registro en comercio", () => {
    const p = parseDenueRow(row)!;
    expect(p.externalId).toBe("denue:6402215");
    expect(p.name).toBe("Cafeteria la Esquina del Barrio");
    expect(p.city).toBe("Torreón");
    expect(p.address).toBe("Calle Morelos 1250");
    expect(p.neighborhood).toBe("Centro");
    expect(p.phone).toBe("8717123456");
    expect(p.email).toBe("hola@cafelaesquina.mx");
    expect(p.website).toBe("https://www.cafelaesquina.mx");
    expect(p.lat).toBeCloseTo(25.54123);
  });

  it("descarta registros sin ubicación y limpia datos vacíos", () => {
    expect(parseDenueRow({ ...row, Latitud: "" })).toBeNull();
    const p = parseDenueRow({ ...row, Telefono: "", Correo_e: "sin correo", Sitio_internet: "" })!;
    expect(p.phone).toBeUndefined();
    expect(p.email).toBeUndefined();
    expect(p.website).toBeUndefined();
  });

  it("lee campos en minúsculas", () => {
    const lower = Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]));
    expect(parseDenueRow(lower)?.name).toBe("Cafeteria la Esquina del Barrio");
  });

  it("respeta nombres que ya traen minúsculas y siglas", () => {
    expect(titleCase("Gym Power")).toBe("Gym Power");
    expect(titleCase("OXXO")).toBe("Oxxo");
    expect(titleCase("FARMACIAS GDL")).toBe("Farmacias GDL");
  });

  it("tiene los 32 estados y clases para cada tipo de comercio", () => {
    expect(Object.keys(STATE_CODES)).toEqual(expect.arrayContaining(STATE_NAMES));
    expect(Object.keys(STATE_CODES)).toHaveLength(32);
    expect(STATE_CODES.Coahuila).toBe("05");
    expect(STATE_CODES["Ciudad de México"]).toBe("09");
    for (const list of Object.values(SCIAN_BY_SHOP_TYPE)) for (const c of list) expect(c).toMatch(/^\d{6}$/);
    expect(shopTypesForScian("722515")).toEqual(["cafe", "juice_bar"]);
  });
});

describe("mensajes para contactar comercios", () => {
  const d = { brand: "LYTO", sender: "Germán", product: "LYTO Limonada", place: "Gym Fit", city: "Torreón", offer: "12 piezas de regalo + 12 piezas a consignación", link: "https://mu9.mx/registro/abc" };

  it("WhatsApp dice quién escribe, la oferta, el link y cómo pedir que no le escriban", () => {
    const t = draftWhatsApp(d);
    expect(t).toContain("Gym Fit");
    expect(t).toContain("Germán, de LYTO");
    expect(t).toContain("12 piezas de regalo");
    expect(t).toContain("https://mu9.mx/registro/abc");
    expect(t).toContain(OPT_OUT_LINE);
  });

  it("DM y correo también llevan la salida", () => {
    expect(draftDM(d)).toContain(OPT_OUT_LINE);
    const m = draftEmail({ ...d, unsubscribeUrl: "https://mu9.mx/baja/xyz" });
    expect(m.subject).toBe("Producto de prueba de LYTO Limonada para Gym Fit");
    expect(m.body).toContain("https://mu9.mx/baja/xyz");
    expect(draftEmail(d).body).toContain("respondan NO");
  });

  it("arma los enlaces listos para enviar", () => {
    const l = outreachFor(d, { phone: "8717123456", email: "hola@gymfit.mx" });
    expect(l.whatsapp).toMatch(/^https:\/\/wa\.me\/528717123456\?text=/);
    expect(l.email).toMatch(/^mailto:hola@gymfit\.mx\?subject=/);
    expect(l.tel).toBe("tel:+528717123456");
    expect(l.instagram).toContain("site%3Ainstagram.com");
    expect(outreachFor(d, { phone: null, email: null }).whatsapp).toBeNull();
    expect(mailtoLink(null, "a", "b")).toBeNull();
  });

  it("anota canales sin repetir", () => {
    expect(addChannel("", "whatsapp")).toBe("whatsapp");
    expect(addChannel("whatsapp,email", "whatsapp")).toBe("whatsapp,email");
  });
});

import { decrypt, encrypt, hasSecret } from "../src/lib/secret";

describe("cifrado de contraseñas de correo", () => {
  it("cifra y descifra con MU9_SECRET, sin guardar el texto visible", () => {
    process.env.MU9_SECRET = "una-llave-de-prueba-bastante-larga";
    expect(hasSecret()).toBe(true);
    const box = encrypt("abcd efgh ijkl mnop");
    expect(box).not.toContain("abcd");
    expect(decrypt(box)).toBe("abcd efgh ijkl mnop");
    expect(encrypt("x")).not.toBe(encrypt("x")); // cada vez distinto
  });

  it("no deja cifrar sin llave", () => {
    delete process.env.MU9_SECRET;
    expect(hasSecret()).toBe(false);
    expect(() => encrypt("x")).toThrow(/MU9_SECRET/);
  });
});

import { findCity, MX_CITIES } from "../src/lib/mx-cities";
import { nearestState, boundingBox } from "../src/lib/geo";

describe("buscar por ciudad", () => {
  it("encuentra la ciudad aunque se escriba sin acentos o a medias", () => {
    expect(findCity("monterrey")?.state).toBe("Nuevo León");
    expect(findCity("TORREON")?.name).toBe("Torreón");
    expect(findCity("ciudad de mex")?.name).toBe("Ciudad de México");
    expect(findCity("gomez palacio")?.state).toBe("Durango");
    expect(findCity("ciudad que no existe")).toBeNull();
    expect(findCity("")).toBeNull();
  });

  it("todas las ciudades están en un estado válido", () => {
    for (const c of MX_CITIES) expect(STATE_NAMES).toContain(c.state);
  });

  it("adivina el estado por coordenadas", () => {
    expect(nearestState({ lat: 25.67, lng: -100.31 })).toBe("Nuevo León");
    expect(nearestState({ lat: 25.54, lng: -103.41 })).toBe("Coahuila");
    expect(nearestState({ lat: 19.43, lng: -99.13 })).toBe("Ciudad de México");
  });

  it("la caja cubre el radio", () => {
    const b = boundingBox({ lat: 25.68, lng: -100.31 }, 10);
    expect(distanceKm({ lat: 25.68, lng: -100.31 }, { lat: b.maxLat, lng: -100.31 })).toBeCloseTo(10, 0);
  });
});

import { defaultLinkTitle, linkPreview } from "../src/lib/link-preview";
import { linkImageVersion } from "../src/lib/link-version";

describe("link de registro diseñado por la marca", () => {
  it("usa lo de Mu9 cuando la marca deja todo vacío", () => {
    const p = linkPreview({ name: "LYTO" }, "1 pieza de regalo", null);
    expect(p.title).toBe(defaultLinkTitle({ name: "LYTO" }));
    expect(p.description).toBe("Te mandamos 1 pieza de regalo para que veas cómo se vende en tu negocio. El envío va por tu cuenta. Regístrate en un minuto.");
    expect(p.customTitle).toBe(false);
    expect(p.customImage).toBe(false);
  });
  it("usa el título, la descripción y la imagen de la marca", () => {
    const p = linkPreview({ name: "LYTO" }, "", { title: " Hidrátate con LYTO ", description: "Bebida mexicana", imageType: "image/jpeg" });
    expect(p.title).toBe("Hidrátate con LYTO");
    expect(p.description).toBe("Bebida mexicana");
    expect(p.customImage).toBe(true);
  });
  it("cambia la versión de la imagen cuando cambia algo", () => {
    expect(linkImageVersion(["LYTO", "a"])).not.toBe(linkImageVersion(["LYTO", "b"]));
    expect(linkImageVersion(["LYTO", "a"])).toBe(linkImageVersion(["LYTO", "a"]));
  });
});

import { validRfc } from "../src/lib/fiscal";

describe("datos fiscales del comercio", () => {
  it("valida el RFC según el tipo de persona", () => {
    expect(validRfc("GOMA800101AB1", "FISICA")).toBe(true);
    expect(validRfc("lyt200101ab1", "MORAL")).toBe(true);
    expect(validRfc("LYT200101AB1", "FISICA")).toBe(false);
    expect(validRfc("GOMA80010", "FISICA")).toBe(false);
  });
});


describe("Descubre", () => {
  it("pone primero lo que tiene prueba y foto, y es estable para el mismo día", () => {
    const items = [
      { id: "a", hasTrial: false, image: null, createdAt: 1 },
      { id: "b", hasTrial: true, image: null, createdAt: 2 },
      { id: "c", hasTrial: true, image: "/x.webp", createdAt: 3 },
      { id: "d", hasTrial: false, image: "/y.webp", createdAt: 4 },
    ];
    const one = deckOrder(items, "2026-12-14").map((i) => i.id);
    expect(one.slice(0, 2)).toEqual(["c", "b"]);
    expect(one[2]).toBe("d");
    expect(deckOrder(items, "2026-12-14").map((i) => i.id)).toEqual(one);
  });

  it("guardados = me interesa + guardar", () => {
    expect(isKept("LIKE")).toBe(true);
    expect(isKept("SAVE")).toBe(true);
    expect(isKept("PASS")).toBe(false);
    expect(isSwipeKind("LIKE")).toBe(true);
    expect(isSwipeKind("SUPER")).toBe(false);
  });

  it("países y filtro de origen", () => {
    expect(countryOf("mx").name).toBe("México");
    expect(countryOf(null).flag).toBe("🇲🇽");
    expect(countryOf("JP").flag).toBe("🌎");
    expect(parseOrigin("mundo")).toBe("mundo");
    expect(parseOrigin("x")).toBe("todo");
  });
});
