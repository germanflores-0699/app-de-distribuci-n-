import { cookies } from "next/headers";
import { decrypt, encrypt } from "./secret";

export const PENDING = "mu9_2fa_nuevo";

/** El secreto nuevo vive cifrado en una cookie hasta que confirmas con un código; así no se pierde el anterior. */
export async function pendingSecret(): Promise<string | null> {
  const v = (await cookies()).get(PENDING)?.value;
  if (!v) return null;
  try {
    return decrypt(v);
  } catch {
    return null;
  }
}

export async function savePendingSecret(secret: string) {
  (await cookies()).set(PENDING, encrypt(secret), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 15 * 60, path: "/acceso-dueno" });
}

