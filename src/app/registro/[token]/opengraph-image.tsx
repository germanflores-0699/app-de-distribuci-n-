import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { offerSummary } from "@/lib/trials";

export const alt = "Regístrate y prueba el producto en tu negocio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Imagen que sale al pegar el link de registro en WhatsApp, Facebook, etc.
 * Lleva el nombre de la marca, su oferta, la foto de su producto (si es JPG o PNG) y el logo de Mu9.
 */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await db.inviteLink.findUnique({
    where: { token },
    include: {
      organization: {
        include: {
          trialOffer: true,
          products: { where: { published: true, imageUpdatedAt: { not: null } }, take: 1, include: { image: true } },
        },
      },
    },
  });
  const brand = invite?.organization ?? null;
  const offer = brand?.trialOffer?.active ? offerSummary(brand.trialOffer) : "";
  const img = brand?.products[0]?.image;
  const photo = img && (img.type === "image/jpeg" || img.type === "image/png")
    ? `data:${img.type};base64,${Buffer.from(img.data).toString("base64")}`
    : null;
  const logo = await readFile(path.join(process.cwd(), "public/marca/2-con-carga-icono-oscuro.svg"));
  const logoSrc = `data:image/svg+xml;base64,${logo.toString("base64")}`;

  const title = brand ? `Regístrate en ${brand.name}` : invite?.kind === "BRAND" ? "Registra tu marca en Mu9" : "Regístrate en Mu9";
  const subtitle = brand ? "y prueba nuestro producto en tu negocio" : "Lleva tu producto a negocios de todo México";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#15161A", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ position: "absolute", top: -200, right: -120, width: 620, height: 620, borderRadius: 620, background: "#024FC0", opacity: 0.55, display: "flex" }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
            <div style={{ fontSize: 40, marginTop: 18, color: "rgba(255,255,255,0.8)" }}>{subtitle}</div>
            {offer && (
              <div style={{ display: "flex", marginTop: 36, fontSize: 30, fontWeight: 700, background: "rgba(255,255,255,0.12)", borderRadius: 24, padding: "16px 26px", alignSelf: "flex-start" }}>
                Prueba sin costo: {offer}
              </div>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <img src={logoSrc} width={98} height={70} alt="" />
            <div style={{ fontSize: 40, fontWeight: 800 }}>Mu9</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", paddingRight: 72 }}>
          {photo ? (
            <img src={photo} width={380} height={380} alt="" style={{ objectFit: "cover", borderRadius: 40 }} />
          ) : (
            <img src={logoSrc} width={340} height={243} alt="" />
          )}
        </div>
      </div>
    ),
    size,
  );
}
