import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fotos (se reducen en el navegador) y la constancia fiscal en PDF; Vercel acepta hasta 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
