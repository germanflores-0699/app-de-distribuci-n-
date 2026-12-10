"use client";

import dynamic from "next/dynamic";

// Leaflet usa window, así que el mapa solo se carga en el navegador.
const ShipmentsMap = dynamic(() => import("./ShipmentsMap"), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse bg-surface md:h-[28rem]" />,
});

export default ShipmentsMap;
