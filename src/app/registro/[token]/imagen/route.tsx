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
 * su oferta, la foto de su producto y el logo de Mu9.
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
  const photo = img ? await squarePhoto(Buffer.from(img.data)) : null;
  const logoSrc = `data:image/svg+xml;base64,${Buffer.from(LOGO_SVG).toString("base64")}`;

  let res: ImageResponse;
  if (brand && photo) {
    // Con foto del producto: la foto al centro (WhatsApp recorta la vista chica a un cuadro
    // del centro, así siempre se ve el producto), la marca a la izquierda y la oferta a la derecha.
    const custom = data?.preview?.customTitle ? data.preview.title : null;
    const nameSize = brand.name.length > 12 ? 54 : brand.name.length > 7 ? 72 : 96;
    res = new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(135deg, #0B1E45 0%, #15161A 55%, #024FC0 100%)", color: "white", fontFamily: "sans-serif" }}>
          <div style={{ width: 300, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 0 48px 48px" }}>
            {custom ? (
              <div style={{ fontSize: custom.length > 50 ? 34 : 42, fontWeight: 800, lineHeight: 1.1 }}>{custom}</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 40, fontWeight: 700, color: "#FFB020" }}>Únete a</div>
                <div style={{ fontSize: nameSize, fontWeight: 800, lineHeight: 1, letterSpacing: -2 }}>{brand.name}</div>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img src={logoSrc} width={63} height={45} alt="" />
              <div style={{ fontSize: 28, fontWeight: 800 }}>Mu9</div>
            </div>
          </div>
          <div style={{ width: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <img src={photo} width={560} height={560} alt="" style={{ borderRadius: 48, objectFit: "cover", boxShadow: "0 30px 80px rgba(0,0,0,0.5)" }} />
          </div>
          <div style={{ width: 300, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", padding: "0 44px 0 20px", gap: 18 }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 800, lineHeight: 1.05 }}>¡Pruébalo gratis!</div>
            {offer ? (
              <div style={{ display: "flex", fontSize: 26, fontWeight: 700, background: "#FFB020", color: "#15161A", borderRadius: 22, padding: "12px 18px", lineHeight: 1.2 }}>{offer}</div>
            ) : (
              <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.8)" }}>en tu negocio</div>
            )}
            <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.8)", lineHeight: 1.2 }}>El envío va por tu cuenta</div>
          </div>
        </div>
      ),
      size,
    );
  } else {
    let title: string;
    let subtitle: string | null;
    if (brand && data?.preview?.customTitle) {
      title = data.preview.title;
      subtitle = null;
    } else if (brand) {
      title = `Únete a ${brand.name}`;
      subtitle = "y pruébalo gratis en tu negocio";
    } else {
      title = data?.invite.kind === "BRAND" ? "Registra tu marca en Mu9" : "Regístrate en Mu9";
      subtitle = "Lleva tu producto a negocios de todo México";
    }
    const titleSize = title.length > 60 ? 50 : title.length > 36 ? 62 : 80;
    // Sin foto: todo centrado, para que la vista chica de WhatsApp (un cuadro del centro) se lea.
    res = new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", background: "linear-gradient(135deg, #0B1E45 0%, #15161A 55%, #024FC0 100%)", color: "white", fontFamily: "sans-serif", padding: "0 150px" }}>
          <img src={logoSrc} width={140} height={100} alt="" />
          <div style={{ display: "flex", fontSize: titleSize, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, marginTop: 28 }}>{title}</div>
          {subtitle && <div style={{ display: "flex", fontSize: 38, marginTop: 14, color: "rgba(255,255,255,0.85)" }}>{subtitle}</div>}
          {offer && (
            <div style={{ display: "flex", marginTop: 30, fontSize: 30, fontWeight: 700, background: "#FFB020", color: "#15161A", borderRadius: 24, padding: "14px 26px" }}>
              Gratis: {offer}
            </div>
          )}
          {brand && <div style={{ display: "flex", marginTop: 18, fontSize: 26, color: "rgba(255,255,255,0.8)" }}>El envío va por tu cuenta</div>}
        </div>
      ),
      size,
    );
  }
  res.headers.set("Cache-Control", CACHE);
  return res;
}

/** La foto del producto en cuadro y en PNG (la imagen del link no acepta WebP, que es como se guardan). */
async function squarePhoto(data: Buffer): Promise<string | null> {
  try {
    const sharp = (await import("sharp")).default;
    const png = await sharp(data).resize(560, 560, { fit: "cover" }).flatten({ background: "#ffffff" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch (e) {
    console.error("No se pudo preparar la foto del producto para el link", e);
    return null;
  }
}
