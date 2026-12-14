"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Fragment } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Popup } from "react-leaflet";
import { DARK_TILES } from "./PlacesMap";

type LatLng = { lat: number; lng: number };
export type MapShipment = {
  id: string;
  name: string; // negocio
  city: string;
  stage: string;
  stageLabel: string;
  delivered: boolean;
  destination: LatLng;
  path: LatLng[]; // de la marca hasta donde va el paquete ahora
  href?: string;
};

const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** Curva suave entre dos puntos, como las rutas de avión, para que se vea el recorrido. */
function arc(a: LatLng, b: LatLng, steps = 24): [number, number][] {
  const dx = b.lng - a.lng, dy = b.lat - a.lat;
  const bend = 0.18;
  const c = { lat: (a.lat + b.lat) / 2 + dx * bend, lng: (a.lng + b.lng) / 2 - dy * bend };
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, u = 1 - t;
    return [u * u * a.lat + 2 * u * t * c.lat + t * t * b.lat, u * u * a.lng + 2 * u * t * c.lng + t * t * b.lng];
  });
}
const route = (pts: LatLng[]) => pts.slice(1).flatMap((p, i) => arc(pts[i], p));

const icon = (html: string) => L.divIcon({ className: "", html, iconSize: [0, 0] });
const truck = icon(`<div class="mu9-truck"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg></div>`);
const shopPin = (delivered: boolean) => icon(`<div class="mu9-dot${delivered ? " mu9-dot-done" : ""}"></div>`);

/**
 * Mapa de envíos tipo rastreo de paquetería: sale de la marca, la línea azul es lo que ya
 * recorrió el paquete, la punteada lo que le falta, y la camioneta es donde va ahora.
 */
export default function ShipmentsMap({ origin, originLabel = "Tú", shipments, tall = false }: {
  origin: LatLng;
  originLabel?: string;
  shipments: MapShipment[];
  tall?: boolean;
}) {
  const all = [origin, ...shipments.flatMap((s) => [s.destination, ...s.path])];
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...all.map((p) => p.lat)) - 0.05, Math.min(...all.map((p) => p.lng)) - 0.05],
    [Math.max(...all.map((p) => p.lat)) + 0.05, Math.max(...all.map((p) => p.lng)) + 0.05],
  ];
  return (
    <MapContainer bounds={bounds} boundsOptions={{ padding: [48, 48], maxZoom: 12 }}
      className={`w-full ${tall ? "h-96 md:h-[36rem]" : "h-80 md:h-[28rem]"}`} scrollWheelZoom={false} zoomControl={false}>
      <TileLayer attribution={ATTRIBUTION} url={DARK_TILES} />
      {shipments.map((s) => {
        const here = s.path.at(-1) ?? origin;
        return (
          <Fragment key={s.id}>
            {!s.delivered && (
              <Polyline positions={arc(here, s.destination)} pathOptions={{ color: "#9aa1ad", weight: 2, opacity: 0.6, dashArray: "4 8" }} />
            )}
            {s.path.length > 1 && (
              <Polyline positions={route(s.path)} pathOptions={{ color: s.delivered ? "#34d399" : "#3D86FF", weight: 4, opacity: 0.95 }} />
            )}
            <Marker position={[s.destination.lat, s.destination.lng]} icon={shopPin(s.delivered)}>
              <Popup>
                <strong>{s.name}</strong><br />{s.city} · {s.stageLabel}
                {s.href && <><br /><a href={s.href}>Ver rastreo</a></>}
              </Popup>
            </Marker>
            {!s.delivered && s.stage !== "PREPARING" && (
              <Marker position={[here.lat, here.lng]} icon={truck} zIndexOffset={1000}>
                <Popup><strong>{s.name}</strong><br />{s.stageLabel}</Popup>
              </Marker>
            )}
          </Fragment>
        );
      })}
      <Marker position={[origin.lat, origin.lng]} icon={icon(`<div class="mu9-pin mu9-pin-brand">${originLabel.replace(/[<>&"]/g, "")}</div>`)} zIndexOffset={500} />
    </MapContainer>
  );
}
