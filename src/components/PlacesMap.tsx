"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, CircleMarker, Circle, Popup } from "react-leaflet";

export type MapPoint = { id: string; name: string; city: string; lat: number; lng: number; score: number; distanceKm: number };

/**
 * Mapa de puntos de venta. Con radio muestra el círculo alrededor de la marca;
 * sin radio (estado o toda la República) encuadra todos los puntos.
 */
export default function PlacesMap({
  center,
  radiusKm,
  points,
}: {
  center: { lat: number; lng: number };
  radiusKm: number | null;
  points: MapPoint[];
}) {
  const all = [center, ...points];
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...all.map((p) => p.lat)), Math.min(...all.map((p) => p.lng))],
    [Math.max(...all.map((p) => p.lat)), Math.max(...all.map((p) => p.lng))],
  ];
  const view = radiusKm != null || points.length === 0
    ? { center: [center.lat, center.lng] as [number, number], zoom: radiusKm == null ? 5 : radiusKm <= 10 ? 11 : radiusKm <= 25 ? 10 : 9 }
    : { bounds, boundsOptions: { padding: [30, 30] as [number, number] } };

  return (
    <MapContainer
      key={`${radiusKm}-${points.length}-${bounds.flat().join(",")}`}
      {...view}
      className="h-96 w-full rounded-xl"
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {radiusKm != null && (
        <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#024FC0", fillOpacity: 0.05 }} />
      )}
      <CircleMarker center={[center.lat, center.lng]} radius={8} pathOptions={{ color: "#1c1917", fillOpacity: 1 }}>
        <Popup>Tu marca</Popup>
      </CircleMarker>
      {points.map((p) => (
        <CircleMarker
          key={p.id}
          center={[p.lat, p.lng]}
          radius={6 + p.score / 15}
          pathOptions={{ color: "#024FC0", fillColor: "#03BFFC", fillOpacity: 0.8 }}
        >
          <Popup>
            <strong>{p.name}</strong>
            <br />
            {p.city} · Afinidad {p.score}/100 · {p.distanceKm.toFixed(0)} km
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
