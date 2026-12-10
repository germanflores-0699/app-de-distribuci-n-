import Link from "next/link";
import { PAGE_SIZE, withParams } from "@/lib/admin";

/** Páginas de 50 en 50, conservando los filtros. */
export function Pager({ base, params, page, total }: { base: string; params: Record<string, string | undefined>; page: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return <p className="text-sm text-muted">{total} en total</p>;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted">{total} en total · página {page} de {pages}</span>
      {page > 1 && <Link href={withParams(base, params, { page: String(page - 1) })} className="btn-secondary btn-sm ml-auto">Anterior</Link>}
      {page < pages && <Link href={withParams(base, params, { page: String(page + 1) })} className={`btn-secondary btn-sm ${page > 1 ? "" : "ml-auto"}`}>Siguiente</Link>}
    </div>
  );
}

/** Encabezado de cada sección con su botón de Excel (mismos filtros que la página). */
export function Header({ title, subtitle, excel }: { title: string; subtitle?: string; excel?: string }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {excel && <a href={excel} className="btn-secondary ml-auto">Exportar a Excel</a>}
    </div>
  );
}

export function DateRange({ desde, hasta }: { desde?: string; hasta?: string }) {
  return (
    <>
      <label className="flex items-center gap-1 text-sm text-muted">Desde<input type="date" name="desde" defaultValue={desde} className="input w-40! py-2!" /></label>
      <label className="flex items-center gap-1 text-sm text-muted">Hasta<input type="date" name="hasta" defaultValue={hasta} className="input w-40! py-2!" /></label>
    </>
  );
}

export const th = "p-3 font-semibold whitespace-nowrap";
export const td = "p-3 align-top";
