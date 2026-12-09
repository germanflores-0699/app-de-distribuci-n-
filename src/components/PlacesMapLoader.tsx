"use client";

import dynamic from "next/dynamic";

// Leaflet usa window, así que el mapa solo se carga en el navegador.
const PlacesMap = dynamic(() => import("./PlacesMap"), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse bg-surface md:h-[34rem]" />,
});

export default PlacesMap;
