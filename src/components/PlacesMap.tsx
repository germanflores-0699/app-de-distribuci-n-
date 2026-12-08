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
      className="h-72 w-full md:h-[34rem]"
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
      />
      {radiusKm != null && (
        <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#024FC0", weight: 1.5, fillOpacity: 0.06, dashArray: "6 6" }} />
      )}
      <CircleMarker center={[center.lat, center.lng]} radius={9} pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#0b0d12", fillOpacity: 1 }}>
        <Popup>Tu marca</Popup>
      </CircleMarker>
      {points.map((p) => (
        <CircleMarker
          key={p.id}
          center={[p.lat, p.lng]}
          radius={6 + p.score / 20}
          pathOptions={{ color: "#ffffff", weight: 2.5, fillColor: "#024FC0", fillOpacity: 0.95 }}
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
