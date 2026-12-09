"use client";

import dynamic from "next/dynamic";

// Leaflet usa window, así que el mapa solo se carga en el navegador.
const HeroMap = dynamic(() => import("./HeroMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-line" />,
});

export default HeroMap;
