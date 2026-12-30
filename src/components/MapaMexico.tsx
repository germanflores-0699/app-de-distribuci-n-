import { CITIES, MX_STATES } from "@/lib/geo";
import { MAP_H, MAP_W, MEXICO_DOTS, project } from "@/lib/mexico-map";

const ORIGEN = project(CITIES["Torreón"]);
const DESTINOS = ["Baja California", "Sonora", "Nuevo León", "Jalisco", "Ciudad de México", "Oaxaca", "Yucatán"];

/** México en puntos: los 32 estados encendidos y rutas que salen de una sola ciudad. */
export function MapaMexico({ className = "" }: { className?: string }) {
  return (
    <svg viewBox={`-10 -10 ${MAP_W + 20} ${MAP_H + 20}`} className={className} role="img" aria-label="Mapa de México con rutas de Torreón a varios estados">
      <path d={MEXICO_DOTS} stroke="#353b46" strokeWidth="5.5" strokeLinecap="round" />
      {DESTINOS.map((name, i) => {
        const b = project(MX_STATES[name]);
        const mx = (ORIGEN.x + b.x) / 2;
        const my = (ORIGEN.y + b.y) / 2 - Math.hypot(b.x - ORIGEN.x, b.y - ORIGEN.y) * 0.22;
        return (
          <path key={name} className="mu9-map-route" pathLength={1} style={{ "--d": `${i * 0.12}s` } as React.CSSProperties}
            d={`M${ORIGEN.x} ${ORIGEN.y}Q${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke="#3D86FF" strokeWidth="3" strokeLinecap="round" />
        );
      })}
      {Object.entries(MX_STATES).map(([name, s]) => {
        const p = project(s);
        return <circle key={name} cx={p.x} cy={p.y} r="6" fill="#fff" stroke="#111317" strokeWidth="3" />;
      })}
      <circle cx={ORIGEN.x} cy={ORIGEN.y} r="20" fill="#FFB020" opacity=".25" />
      <circle cx={ORIGEN.x} cy={ORIGEN.y} r="10" fill="#FFB020" />
    </svg>
  );
}
