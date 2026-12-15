import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { cleanPath, deviceOf, isBot, refHost } from "@/lib/visits";

/** Anota una visita (la manda el navegador al cambiar de página). Anónima: sin IP. */
export async function POST(req: Request) {
  const h = await headers();
  const ua = h.get("user-agent");
  if (isBot(ua) || h.get("dnt") === "1") return new Response(null, { status: 204 });
  const body = (await req.json().catch(() => null)) as { path?: unknown; ref?: unknown } | null;
  const path = cleanPath(body?.path);
  if (!path) return new Response(null, { status: 204 });

  const jar = await cookies();
  let visitorId = jar.get("mu9_vid")?.value;
  if (!visitorId || !/^[a-f0-9]{24}$/.test(visitorId)) {
    visitorId = randomBytes(12).toString("hex");
    jar.set("mu9_vid", visitorId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 365 * 86400, path: "/" });
  }
  const user = await currentUser();
  const decode = (v: string | null) => (v ? decodeURIComponent(v).slice(0, 80) : null);
  try {
    await db.pageView.create({
      data: {
        visitorId,
        path,
        referrer: refHost(typeof body?.ref === "string" ? body.ref : null, h.get("host")),
        device: deviceOf(ua ?? ""),
        country: decode(h.get("x-vercel-ip-country")),
        region: decode(h.get("x-vercel-ip-country-region")),
        city: decode(h.get("x-vercel-ip-city")),
        orgKind: user?.organization.kind ?? null,
      },
    });
  } catch (e) {
    console.error("No se pudo anotar la visita", e);
  }
  return new Response(null, { status: 204 });
}
