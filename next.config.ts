import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fotos (se reducen en el navegador) y la constancia fiscal en PDF; Vercel acepta hasta 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  poweredByHeader: false,
  // Encabezados de seguridad: siempre HTTPS, nadie puede meter Mu9 en un marco (clickjacking), el navegador
  // no adivina tipos de archivo y no se comparte la dirección completa al salir a otros sitios.
  async headers() {
    const base = [
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
    ];
    const ownerOnly = [
      { key: "Cache-Control", value: "no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ];
    return [
      { source: "/(.*)", headers: base },
      { source: "/admin/:path*", headers: ownerOnly },
      { source: "/admin", headers: ownerOnly },
      { source: "/acceso-dueno/:path*", headers: ownerOnly },
    ];
  },
};

export default nextConfig;
