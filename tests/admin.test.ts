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

import { cleanPath, deviceOf, isBot, pageLabel, refHost } from "../src/lib/visits";

describe("visitas", () => {
  it("no cuenta robots ni el panel del dueño", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148")).toBe(false);
    expect(cleanPath("/admin/visitas")).toBeNull();
    expect(cleanPath("//evil.com")).toBeNull();
    expect(cleanPath("/registro/abc?token=secreto")).toBe("/registro/abc");
  });

  it("solo guarda el dominio de donde llegó", () => {
    expect(refHost("https://l.instagram.com/?u=x", "mu9.mx")).toBe("instagram.com");
    expect(refHost("https://www.google.com/search?q=mu9", "mu9.mx")).toBe("google.com");
    expect(refHost("https://mu9.mx/mercado", "mu9.mx")).toBeNull();
  });

  it("distingue celular, tableta y computadora y nombra las páginas", () => {
    expect(deviceOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile")).toBe("MOBILE");
    expect(deviceOf("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("TABLET");
    expect(deviceOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)")).toBe("DESKTOP");
    expect(pageLabel("/")).toBe("Inicio");
    expect(pageLabel("/registro/lyto123")).toBe("Link de registro de una marca");
  });
});

import { base32Decode, base32Encode, newRecoveryCodes, totpAt, spendRecoveryCode, verifyTotp } from "../src/lib/totp";

describe("verificación en dos pasos", () => {
  it("da los códigos del estándar (RFC 6238)", () => {
    // Secreto de prueba del RFC: "12345678901234567890"
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(totpAt(secret, 59_000)).toBe("287082");
    expect(totpAt(secret, 1111111109_000)).toBe("081804");
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
  });

  it("acepta el código de ahora y uno de margen, no otros", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    const now = 1_800_000_000_000;
    expect(verifyTotp(secret, totpAt(secret, now), now)).toBe(true);
    expect(verifyTotp(secret, totpAt(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, totpAt(secret, now - 120_000), now)).toBe(false);
    expect(verifyTotp(secret, "abc123", now)).toBe(false);
  });

  it("cada código de respaldo sirve una sola vez", () => {
    const { codes, hashes } = newRecoveryCodes();
    const left = spendRecoveryCode(JSON.stringify(hashes), codes[0].toLowerCase());
    expect(left).toHaveLength(7);
    expect(spendRecoveryCode(JSON.stringify(left), codes[0])).toBeNull();
  });
});
