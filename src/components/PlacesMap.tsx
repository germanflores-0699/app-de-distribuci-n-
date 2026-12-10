"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, Popup } from "react-leaflet";

export type MapPoint = { id: string; name: string; city: string; lat: number; lng: number; score: number; distanceKm: number; detail?: string; label?: string };

export const DARK_TILES = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** Marcador tipo app de entregas: píldora azul con el lugar en el ranking. */
const pin = (label: string, top: boolean) =>
  L.divIcon({
    className: "",
    html: `<div class="mu9-pin${top ? " mu9-pin-top" : ""}">${label}</div>`,
    iconSize: [0, 0],
  });
const brandPin = L.divIcon({ className: "", html: `<div class="mu9-pin mu9-pin-brand">Tú</div>`, iconSize: [0, 0] });

/**
 * Mapa oscuro de puntos de venta, acercado a una ciudad a la vez (como Uber o Rappi).
 * Arriba hay botones por ciudad; "Todo" muestra el país completo.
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
  const rank = useMemo(() => new Map(points.map((p, i) => [p.id, i + 1])), [points]);
  const cities = useMemo(() => {
    const m = new Map<string, MapPoint[]>();
    for (const p of points) m.set(p.city, [...(m.get(p.city) ?? []), p]);
    return [...m.entries()];
  }, [points]);
  // Por defecto, la ciudad de la mejor opción.
  const [city, setCity] = useState<string | null>(radiusKm != null ? null : (points[0]?.city ?? null));

  const shown = city ? points.filter((p) => p.city === city) : points;
  const all = radiusKm != null || !city ? [center, ...shown] : shown;
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...all.map((p) => p.lat)) - 0.01, Math.min(...all.map((p) => p.lng)) - 0.01],
    [Math.max(...all.map((p) => p.lat)) + 0.01, Math.max(...all.map((p) => p.lng)) + 0.01],
  ];
  const view = radiusKm != null || shown.length === 0
    ? { center: [center.lat, center.lng] as [number, number], zoom: radiusKm == null ? 5 : radiusKm <= 10 ? 12 : radiusKm <= 25 ? 11 : 10 }
    : { bounds, boundsOptions: { padding: [40, 40] as [number, number], maxZoom: 14 } };

  return (
    <div className="relative">
      {radiusKm == null && cities.length > 1 && (
        <div className="no-scrollbar absolute inset-x-0 top-0 z-[500] flex gap-2 overflow-x-auto p-3">
          {cities.map(([c, ps]) => (
            <button key={c} type="button" onClick={() => setCity(c)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold shadow-lift backdrop-blur transition ${c === city ? "bg-white text-night" : "bg-night/80 text-white ring-1 ring-white/15 hover:bg-night"}`}>
              {c} · {ps.length}
            </button>
          ))}
          <button type="button" onClick={() => setCity(null)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold shadow-lift backdrop-blur transition ${city == null ? "bg-white text-night" : "bg-night/80 text-white ring-1 ring-white/15 hover:bg-night"}`}>
            Todo el país
          </button>
        </div>
      )}
      <MapContainer
        key={`${radiusKm}-${city}-${points.length}`}
        {...view}
        className="h-80 w-full md:h-[34rem]"
        scrollWheelZoom={false}
        zoomControl={false}
      >
        <TileLayer attribution={ATTRIBUTION} url={DARK_TILES} />
        {radiusKm != null && (
          <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#5b9bff", weight: 1.5, fillColor: "#024FC0", fillOpacity: 0.12, dashArray: "6 6" }} />
        )}
        <Marker position={[center.lat, center.lng]} icon={brandPin}>
          <Popup>Tu marca</Popup>
        </Marker>
        {shown.map((p) => {
          const n = rank.get(p.id) ?? 0;
          return (
            <Marker key={p.id} position={[p.lat, p.lng]} icon={pin(p.label ?? String(n), !p.label && n <= 3)}>
              <Popup>
                <strong>{p.name}</strong>
                <br />
                {p.detail ?? `${p.city} · Afinidad ${p.score}/100 · ${p.distanceKm < 10 ? p.distanceKm.toFixed(1) : Math.round(p.distanceKm)} km`}
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
