"use client";

/** Botones de la lista de productos. Borrar pide confirmación porque no se puede deshacer. */
export function BulkBar() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" className="h-4 w-4" onChange={(e) => {
          e.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked));
        }} />
        Seleccionar todos
      </label>
      <button name="accion" value="ocultar" className="btn-secondary btn-sm ml-auto">Ocultar del mercado</button>
      <button name="accion" value="mostrar" className="btn-secondary btn-sm">Volver a mostrar</button>
      <button name="accion" value="borrar" className="btn-sm inline-flex items-center rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        onClick={(e) => {
          const n = e.currentTarget.form?.querySelectorAll('input[name="ids"]:checked').length ?? 0;
          if (n === 0 || !confirm(`¿Borrar ${n} producto${n === 1 ? "" : "s"}? No se puede deshacer (queda registro en la bitácora).`)) e.preventDefault();
        }}>
        Borrar
      </button>
    </div>
  );
}
