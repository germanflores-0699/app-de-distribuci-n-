import { LogoMark } from "./ui";

/** Mientras carga una sección, la camioneta de Mu9 va en camino. */
export function TruckLoading() {
  return (
    <div className="mu9-loading flex min-h-[55vh] flex-col items-center justify-center" role="status">
      <LogoMark spokes className="h-16 w-auto" />
      <div className="mu9-road-dash mt-2 h-[3px] w-40 [mask-image:linear-gradient(90deg,transparent,black_25%,black_75%,transparent)]" />
      <span className="sr-only">Cargando</span>
    </div>
  );
}
