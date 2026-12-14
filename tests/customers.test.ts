import { describe, expect, it } from "vitest";
import { cardExpired, cardLabel, customerFields, inTab, isNew, matches, stageOf, summarize, type CustomerRow } from "../src/lib/customers";

const now = new Date("2026-12-14T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000);

describe("etapa del cliente", () => {
  it("activo si compró en los últimos 90 días", () => {
    expect(stageOf({ lastOrderAt: daysAgo(10) }, now)).toBe("ACTIVE");
    expect(stageOf({ lastOrderAt: daysAgo(120) }, now)).toBe("INACTIVE");
  });
  it("activo si recibió su prueba hace poco; interesado si no ha recibido nada", () => {
    expect(stageOf({ trialReceivedAt: daysAgo(20) }, now)).toBe("ACTIVE");
    expect(stageOf({ trialReceivedAt: daysAgo(60) }, now)).toBe("INACTIVE");
    expect(stageOf({}, now)).toBe("LEAD");
  });
  it("la marca puede fijarla a mano", () => {
    expect(stageOf({ stage: "INACTIVE", lastOrderAt: daysAgo(1) }, now)).toBe("INACTIVE");
    expect(stageOf({ stage: "algo", lastOrderAt: daysAgo(1) }, now)).toBe("ACTIVE");
  });
  it("nuevo = llegó en los últimos 30 días", () => {
    expect(isNew(daysAgo(29), now)).toBe(true);
    expect(isNew(daysAgo(31), now)).toBe(false);
  });
});

describe("tarjeta", () => {
  it("vence al terminar su mes", () => {
    expect(cardExpired(12, 2026, now)).toBe(false);
    expect(cardExpired(11, 2026, now)).toBe(true);
    expect(cardExpired(null, null, now)).toBe(false);
  });
  it("solo muestra marca y últimos 4", () => {
    expect(cardLabel({ cardBrand: "visa", cardLast4: "4242" })).toBe("Visa •••• 4242");
    expect(cardLabel({ cardBrand: null, cardLast4: null })).toBeNull();
  });
});

const row = (o: Partial<CustomerRow>): CustomerRow => ({
  id: "1", name: "Abarrotes Don Pepe", contactName: null, email: null, phone: null, city: "Torreón", state: "Coahuila",
  source: "MANUAL", since: now, stage: "LEAD", isNew: false, orders: 0, spentMxn: 0, lastOrderAt: null,
  trialStatus: null, card: null, cardExpired: false, ...o,
});

describe("lista", () => {
  it("pestañas y totales", () => {
    const rows = [row({ stage: "ACTIVE", spentMxn: 480, card: "Visa •••• 4242" }), row({ isNew: true }), row({ stage: "INACTIVE", spentMxn: 100.5 })];
    expect(rows.filter((r) => inTab(r, "tarjeta"))).toHaveLength(1);
    expect(summarize(rows)).toMatchObject({ todos: 3, activos: 1, nuevos: 1, interesados: 1, inactivos: 1, tarjeta: 1, spentMxn: 580.5 });
  });
  it("busca sin acentos ni mayúsculas", () => {
    expect(matches(row({}), "torreon")).toBe(true);
    expect(matches(row({}), "PEPE")).toBe(true);
    expect(matches(row({}), "monterrey")).toBe(false);
  });
});

describe("formulario", () => {
  const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
  it("pide nombre y revisa el correo", () => {
    expect(customerFields(fd({ name: " " })).error).toBeTruthy();
    expect(customerFields(fd({ name: "X", email: "no-es-correo" })).error).toBeTruthy();
    expect(customerFields(fd({ name: "X", email: "Ana@Tienda.MX" })).data?.email).toBe("ana@tienda.mx");
  });
});
