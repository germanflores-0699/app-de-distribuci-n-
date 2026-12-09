import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La foto del producto se reduce en el navegador, pero dejamos margen para subirla.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
