"use client";

import dynamic from "next/dynamic";

// Leaflet usa window, así que el mapa solo se carga en el navegador.
const PlacesMap = dynamic(() => import("./PlacesMap"), {
  ssr: false,
  loading: () => <div className="h-96 w-full animate-pulse rounded-xl bg-stone-200" />,
});

export default PlacesMap;
