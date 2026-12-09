"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";

export type HeroPoint = { lat: number; lng: number };

/** Mapa real (OpenStreetMap con estilo CARTO, sin llave) para la vista previa de la portada. Solo decorativo: no se mueve. */
export default function HeroMap({ center, zoom, points }: { center: HeroPoint; zoom: number; points: HeroPoint[] }) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={zoom}
      className="h-full w-full"
      zoomControl={false}
      attributionControl={false}
      dragging={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      touchZoom={false}
      boxZoom={false}
      keyboard={false}
    >
      <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
      {points.map((p, i) => (
        <CircleMarker key={i} center={[p.lat, p.lng]} radius={7}
          pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#024FC0", fillOpacity: 1 }} />
      ))}
    </MapContainer>
  );
}
