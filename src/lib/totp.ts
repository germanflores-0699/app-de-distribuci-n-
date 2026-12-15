import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Códigos de 6 dígitos que cambian cada 30 segundos (TOTP, RFC 6238), los mismos que dan
 * Google Authenticator, Authy o Microsoft Authenticator.
 */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const c of clean) {
    const i = B32.indexOf(c);
    if (i < 0) throw new Error("Base32 no válido");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function newTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpAt(secret: string, time = Date.now(), step = 30): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 1000 / step)));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = h[h.length - 1] & 15;
  const code = (h.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}

/** Acepta el código de ahora y el de 30 segundos antes o después (relojes un poco desfasados). */
export function verifyTotp(secret: string, code: string, time = Date.now()): boolean {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  return [-1, 0, 1].some((w) => {
    const expected = Buffer.from(totpAt(secret, time + w * 30_000));
    return timingSafeEqual(expected, Buffer.from(c));
  });
}

export function otpauthUrl(email: string, secret: string): string {
  const label = encodeURIComponent(`Mu9:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=Mu9&algorithm=SHA1&digits=6&period=30`;
}

// ── Códigos de respaldo (por si pierdes el celular) ──────────────────────────
const hash = (c: string) => createHash("sha256").update(c.replace(/[\s-]/g, "").toUpperCase()).digest("hex");

export function newRecoveryCodes(n = 8): { codes: string[]; hashes: string[] } {
  const codes = Array.from({ length: n }, () => {
    const raw = base32Encode(randomBytes(7)).slice(0, 10);
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  return { codes, hashes: codes.map(hash) };
}

/** Si el código es uno de respaldo sin usar, devuelve la lista sin él; si no, null. */
export function spendRecoveryCode(stored: string | null, code: string): string[] | null {
  if (!stored) return null;
  const list = JSON.parse(stored) as string[];
  const h = hash(code);
  const i = list.indexOf(h);
  if (i < 0) return null;
  return list.filter((_, j) => j !== i);
}
