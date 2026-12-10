import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Cifra datos sensibles (como la contraseña del correo de la marca) antes de guardarlos.
 * La llave sale de MU9_SECRET, que solo vive en Vercel. Sin ella no se guarda nada.
 */
function key(): Buffer {
  const secret = process.env.MU9_SECRET;
  if (!secret || secret.length < 16) throw new Error("Falta MU9_SECRET para guardar contraseñas de forma segura.");
  return createHash("sha256").update(secret).digest();
}

export function hasSecret(): boolean {
  return (process.env.MU9_SECRET ?? "").length >= 16;
}

export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

export function decrypt(payload: string): string {
  const [iv, tag, data] = payload.split(".").map((p) => Buffer.from(p, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
