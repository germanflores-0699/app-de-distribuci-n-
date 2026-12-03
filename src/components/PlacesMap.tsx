"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, CircleMarker, Circle, Popup } from "react-leaflet";

export type MapPoint = { id: string; name: string; lat: number; lng: number; score: number; distanceKm: number };

export default function PlacesMap({
  center,
  radiusKm,
  points,
}: {
  center: { lat: number; lng: number };
  radiusKm: number;
  points: MapPoint[];
}) {
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={11} className="h-96 w-full rounded-xl" scrollWheelZoom={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#047857", fillOpacity: 0.05 }} />
      <CircleMarker center={[center.lat, center.lng]} radius={8} pathOptions={{ color: "#1c1917", fillOpacity: 1 }}>
        <Popup>Tu marca</Popup>
      </CircleMarker>
      {points.map((p) => (
        <CircleMarker
          key={p.id}
          center={[p.lat, p.lng]}
          radius={6 + p.score / 15}
          pathOptions={{ color: "#047857", fillColor: "#10b981", fillOpacity: 0.8 }}
        >
          <Popup>
            <strong>{p.name}</strong>
            <br />
            Afinidad {p.score}/100 · {p.distanceKm.toFixed(1)} km
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
