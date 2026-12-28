import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { loadLinkData } from "@/lib/link-data";

// Logo de Mu9 (public/marca/2-con-carga-icono-oscuro.svg) dentro del código: en Vercel la
// función no puede leer archivos de public/.
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100"><defs><mask id="m2o" maskUnits="userSpaceOnUse"><rect x="-20" y="-20" width="200" height="140" fill="white"/><circle cx="40" cy="86" r="17" fill="black"/><circle cx="110" cy="86" r="17" fill="black"/></mask><mask id="h2o40" maskUnits="userSpaceOnUse"><rect x="-20" y="-20" width="200" height="140" fill="white"/><circle cx="40" cy="86" r="5" fill="black"/></mask><mask id="h2o110" maskUnits="userSpaceOnUse"><rect x="-20" y="-20" width="200" height="140" fill="white"/><circle cx="110" cy="86" r="5" fill="black"/></mask></defs><g><rect x="74" y="40" width="32" height="28" rx="4" fill="#FFB020"/><path d="M90,40 V51" stroke="#15161A" stroke-width="3" stroke-linecap="round" opacity=".35"/></g><g mask="url(#m2o)" fill="none" stroke="#3D86FF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"><circle cx="40" cy="48" r="22"/><path d="M40,26 H104 Q122,26 122,62"/></g><circle cx="40" cy="86" r="13" fill="#FFFFFF" mask="url(#h2o40)"/><circle cx="110" cy="86" r="13" fill="#FFFFFF" mask="url(#h2o110)"/></svg>`;

const size = { width: 1200, height: 630 };
const CACHE = "public, max-age=31536000, immutable"; // la URL lleva ?v= y cambia con cada cambio

/**
 * Imagen que sale al pegar el link de registro en WhatsApp, Facebook, etc.
 * Si la marca subió su propia imagen, se manda tal cual. Si no, se arma una con su título,
 * su oferta, la foto de su producto (si es JPG o PNG) y el logo de Mu9.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await loadLinkData(token);
  const brand = data?.brand ?? null;

  // ?generada=1: la imagen de Mu9 aunque la marca tenga la suya (para la vista previa del panel)
  if (brand && data?.preview?.customImage && !new URL(req.url).searchParams.has("generada")) {
    const card = await db.shareCard.findUnique({ where: { organizationId: brand.id }, select: { image: true, imageType: true } });
    if (card?.image && card.imageType) {
      return new Response(new Uint8Array(card.image), { headers: { "Content-Type": card.imageType, "Cache-Control": CACHE } });
    }
  }

  const offer = brand ? data!.offer : "";
  const img = data?.productId ? await db.productImage.findUnique({ where: { productId: data.productId } }) : null;
  const photo = img && (img.type === "image/jpeg" || img.type === "image/png")
    ? `data:${img.type};base64,${Buffer.from(img.data).toString("base64")}`
    : null;
  const logoSrc = `data:image/svg+xml;base64,${Buffer.from(LOGO_SVG).toString("base64")}`;

  let title: string;
  let subtitle: string | null;
  if (brand && data?.preview?.customTitle) {
    title = data.preview.title;
    subtitle = null;
  } else if (brand) {
    title = `Regístrate en ${brand.name}`;
    subtitle = "y prueba nuestro producto en tu negocio";
  } else {
    title = data?.invite.kind === "BRAND" ? "Registra tu marca en Mu9" : "Regístrate en Mu9";
    subtitle = "Lleva tu producto a negocios de todo México";
  }
  const titleSize = title.length > 60 ? 50 : title.length > 36 ? 62 : 76;

  const res = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#15161A", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ position: "absolute", top: -200, right: -120, width: 620, height: 620, borderRadius: 620, background: "#024FC0", opacity: 0.55, display: "flex" }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: titleSize, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
            {subtitle && <div style={{ fontSize: 40, marginTop: 18, color: "rgba(255,255,255,0.8)" }}>{subtitle}</div>}
            {offer && (
              <div style={{ display: "flex", marginTop: 36, fontSize: 30, fontWeight: 700, background: "rgba(255,255,255,0.12)", borderRadius: 24, padding: "16px 26px", alignSelf: "flex-start" }}>
                Prueba: {offer}. El envío va por tu cuenta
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
  res.headers.set("Cache-Control", CACHE);
  return res;
}
