import { describe, expect, it } from "vitest";
import { diff, keysOf, redact } from "../src/lib/audit";
import { accountWhere, isAdmin, maskRfc } from "../src/lib/admin";

describe("bitácora", () => {
  it("nunca guarda contraseñas ni archivos", () => {
    const r = redact({ email: "a@b.mx", passwordHash: "salt:hash", smtpPassword: "x", data: new Uint8Array([1, 2]), image: null });
    expect(r).toEqual({ email: "a@b.mx", passwordHash: "[oculto]", smtpPassword: "[oculto]", data: "[oculto]", image: null });
  });

  it("solo anota los campos que cambiaron", () => {
    const before = { id: "1", status: "REQUESTED", city: "Torreón", updatedAt: new Date(1) };
    const after = { id: "1", status: "SHIPPED", city: "Torreón", updatedAt: new Date(2) };
    expect(diff(before, after)).toEqual({ status: ["REQUESTED", "SHIPPED"] });
  });

  it("liga cada cambio con las cuentas a las que toca", () => {
    expect(keysOf("TrialRequest", { id: "t1", brandId: "b1", shopId: "s1" })).toEqual({ entityId: "t1", orgId: "b1", orgId2: "s1" });
    expect(keysOf("Organization", { id: "s1", invitedById: "b1" })).toEqual({ entityId: "s1", orgId: "s1", orgId2: "b1" });
    expect(keysOf("ShareCard", { organizationId: "b1" })).toEqual({ entityId: "b1", orgId: "b1", orgId2: null });
  });
});

describe("panel del dueño", () => {
  it("solo deja entrar a los correos de MU9_ADMIN_EMAILS", () => {
    process.env.MU9_ADMIN_EMAILS = "dueno@mu9.mx, Otro@Mu9.mx";
    expect(isAdmin("dueno@mu9.mx")).toBe(true);
    expect(isAdmin("otro@mu9.mx")).toBe(true);
    expect(isAdmin("marca@lyto.mx")).toBe(false);
    expect(isAdmin(null)).toBe(false);
    process.env.MU9_ADMIN_EMAILS = "";
    expect(isAdmin("dueno@mu9.mx")).toBe(false);
  });

  it("enmascara el RFC en las listas", () => {
    expect(maskRfc("GOMA800101AB1")).toBe("GOMA••••••AB1");
    expect(maskRfc(null)).toBe("");
  });

  it("busca comercios por correo, RFC o nombre", () => {
    const w = accountWhere({ tipo: "SHOP", q: "goma", fiscal: "si" });
    expect(w.kind).toBe("SHOP");
    expect(w.rfc).toEqual({ not: null });
    expect(w.OR?.length).toBeGreaterThan(5);
  });
});
