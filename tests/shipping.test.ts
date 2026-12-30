import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validSignature } from "../src/lib/envia";
import { STATE_NAMES } from "../src/lib/geo";
import { STATE_CODES, buildShipment, cityIn, parseShipment, readStatus, splitAddress } from "../src/lib/shipping";

describe("splitAddress", () => {
  it("separa calle, número e interior", () => {
    expect(splitAddress("Av. Juárez 123")).toEqual({ street: "Av. Juárez", number: "123", reference: "" });
    expect(splitAddress("Calle 5 de Mayo #45-B int 4")).toEqual({ street: "Calle 5 de Mayo", number: "45-B", reference: "int 4" });
    expect(splitAddress("Blvd. Independencia No. 1200, Local 3")).toEqual({ street: "Blvd. Independencia", number: "1200", reference: "Local 3" });
  });
  it("no inventa número si no viene", () => {
    expect(splitAddress("Calle 16 de Septiembre")).toEqual({ street: "Calle 16 de Septiembre", number: "", reference: "" });
    expect(splitAddress(null).street).toBe("");
  });
});

const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  const p = { name: "Ana López", phone: "+52 871 123 4567", street: "Av. Juárez", number: "1", neighborhood: "Centro", postalCode: "27000", city: "Torreón", state: "Coahuila" };
  for (const [k, v] of Object.entries(p)) for (const x of ["o_", "d_"]) f.set(x + k, v);
  for (const [k, v] of Object.entries({ p_content: "Bebidas", p_weight: "2,5", p_length: "30", p_width: "20", p_height: "20", ...extra })) f.set(k, v);
  return f;
};

describe("parseShipment", () => {
  it("todos los estados tienen código de dos letras, sin repetir", () => {
    expect(STATE_NAMES.filter((s) => !/^[A-Z]{2}$/.test(STATE_CODES[s] ?? ""))).toEqual([]);
    expect(new Set(Object.values(STATE_CODES)).size).toBe(32);
  });
  it("arma el envío para la paquetería", () => {
    const d = parseShipment(form());
    if (!d.ok) throw new Error(d.error);
    const s = buildShipment(d, { name: "LYTO", email: "a@a.mx" }, { name: "Café", email: "b@b.mx" });
    expect(s.origin).toMatchObject({ phone: "8711234567", state: "CO", district: "Centro", country: "MX", company: "LYTO" });
    expect(s.packages[0]).toMatchObject({ weight: 2.5, weightUnit: "KG" });
  });
  it("explica qué falta", () => {
    expect(parseShipment(form({ p_weight: "" }))).toEqual({ ok: false, error: "Escribe el peso en kilos." });
    expect(parseShipment(form({ d_postalCode: "27" }))).toMatchObject({ ok: false });
    expect(parseShipment(form({ p_weight: "900" }))).toMatchObject({ ok: false });
  });
});

describe("readStatus", () => {
  it("traduce los estados de la paquetería", () => {
    expect(readStatus("Created").stage).toBeNull();
    expect(readStatus("Picked Up").stage).toBe("SHIPPED");
    expect(readStatus("Out for Delivery").stage).toBe("OUT_FOR_DELIVERY");
    expect(readStatus("Delivered")).toEqual({ stage: "DELIVERED" });
    expect(readStatus("2 delivery attempts").issue).toBeTruthy();
    expect(readStatus("Canceled").canceled).toBe(true);
  });
  it("regresar al origen no cuenta como entregado", () => {
    expect(readStatus("Delivered at Origin")).toMatchObject({ stage: "IN_TRANSIT" });
    expect(readStatus("Delivered at Origin").issue).toBeTruthy();
  });
});

describe("avisos de Envia", () => {
  const secret = "a".repeat(64);
  const body = '{"type":"tracking.simple"}';
  const h = (ts: number) => ({ timestamp: String(ts), event: "tracking.simple", signature: `v1=${createHmac("sha256", secret).update(`${ts}.tracking.simple.${body}`).digest("hex")}` });
  it("solo acepta la firma correcta y reciente", () => {
    const now = Date.now();
    expect(validSignature(secret, h(now), body)).toBe(true);
    expect(validSignature(secret, h(now), `${body} `)).toBe(false);
    expect(validSignature("otro", h(now), body)).toBe(false);
    expect(validSignature(secret, h(now - 2 * 3600_000), body)).toBe(false);
    expect(validSignature(secret, { ...h(now), signature: "" }, body)).toBe(false);
  });
  it("ubica la ciudad del movimiento", () => {
    expect(cityIn("TORREON, COAH")?.state).toBe("Coahuila");
    expect(cityIn("ZACATECAS, ZAC")?.city).toBe("Zacatecas");
    expect(cityIn("CENTRO DE DISTRIBUCION")).toBeNull();
  });
});
